import {sha256} from '@noble/hashes/sha256'
import {bytesToHex} from '@noble/hashes/utils'
const MiB=1024*1024
// Codes replace themselves while the page is visible, but not forever: each open code polls the server.
const RENEWALS=3
const RECONNECT_MS=25000
// Networks that block most ports need a few seconds to reach the relay.
const GATHER_MS=4000
const smallDevice=()=>/iPhone|iPad|Android/i.test(navigator.userAgent)||navigator.maxTouchPoints>1
export function thisDevice(){
 const ua=navigator.userAgent
 if(/iPhone/.test(ua))return 'iPhone'
 if(/iPad/.test(ua)||(/Mac/.test(ua)&&navigator.maxTouchPoints>1))return 'iPad'
 if(/Android/.test(ua))return 'Android'
 if(/Windows/.test(ua))return 'Windows PC'
 if(/Mac/.test(ua))return 'Mac'
 if(/Linux/.test(ua))return 'Linux PC'
 return 'Browser'
}
const wait=ms=>new Promise(r=>setTimeout(r,ms))
const trusted=new Set(['iPhone','iPad','Android','Windows PC','Mac','Linux PC','Browser'])
const errorMsg='Couldn’t connect the two devices. Check that both are online, then try again.'
const words='acorn apple apricot arrow atlas autumn badge bamboo beach berry birch bloom boat breeze brook cactus canyon cedar cherry cloud coral crane creek dawn denim dune echo elm ember fern field finch flame forest frost garden glass gold grape grass harbor hazel hill honey iris island ivy jade kite kiwi lake leaf lemon lilac lily lime lotus maple mint moon moss oak ocean olive orbit orchid otter palm peach pear pebble pine plum pond poppy quartz rain reef river robin rose sage sail sand shell sky snow solar sparrow spring star stone sun tea tide tiger tulip valley wave willow wind winter wolf wood'.split(' ')
const clean=name=>name.replace(/[/\\\x00-\x1f\x7f\u202a-\u202e\u2066-\u2069]/g,'_').replace(/^\.+$/,'file')||'file'
// One fixed decimal below 100, so a running counter keeps its width: 7.9 MB, 8.0 MB, 148 MB.
export function fmt(n){
 const i=Math.min(4,Math.max(0,Math.floor(Math.log(Math.max(1,n))/Math.log(1024))))
 const value=n/1024**i
 return value.toFixed(i&&value<99.95?1:0)+' '+['B','KB','MB','GB','TB'][i]
}
const initial={phase:'starting',code:'',end:0,error:'',peer:'',words:'',confirmed:false,inbox:[],incoming:null,outgoing:null,notice:'',noticeKind:'',reason:'',sent:null,sendingText:'',delivered:'',weak:false}
async function rpc(action,params,signal){
 const res=await fetch('/api/pair',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({...params,action}),cache:'no-store',signal,keepalive:action==='close'})
 const data=await res.json()
 if(!res.ok){const err=new Error(data.error||'Pairing failed. Try again.');err.public=true;throw err}
 return data
}
async function gather(pc,description){
 await pc.setLocalDescription(description)
 if(pc.iceGatheringState!=='complete')await new Promise(resolve=>{
  const done=()=>{clearTimeout(timer);pc.removeEventListener('icegatheringstatechange',check);resolve()}
  const timer=setTimeout(done,GATHER_MS)
  const check=()=>{if(pc.iceGatheringState==='complete')done()}
  pc.addEventListener('icegatheringstatechange',check)
 })
 return pc.localDescription.sdp
}
export class Session {
 state=initial;listeners=new Set();epoch=0;toSend=[];rx=null;tx=null
 emit=(updates)=>{this.state={...this.state,...updates};this.listeners.forEach(l=>l())}
 subscribe=fn=>{this.listeners.add(fn);return()=>this.listeners.delete(fn)}
 snapshot=()=>this.state
 notice=(text,kind='')=>{this.emit({notice:text,noticeKind:kind});clearTimeout(this.toast);this.toast=setTimeout(()=>this.emit({notice:''}),kind?6500:4200)}
 closeRoom(){
  if(this.room)rpc('close',this.room).catch(()=>{})
  this.room=null
 }
 stop(){
  this.epoch++
  this.abort?.abort();this.closeRoom()
  clearTimeout(this.deadline);clearTimeout(this.grace);clearTimeout(this.ack);clearTimeout(this.toast)
  this.rx?.stream?.abort().catch(()=>{})
  this.rx=this.tx=null
  if(this.pc){this.pc.onconnectionstatechange=null;this.pc.close()}
  if(this.dc){this.dc.onclose=null;this.dc.onmessage=null;this.dc.close()}
  this.pc=this.dc=null
 }
 // reason tells the interface which recovery to offer: ended, failed, code or expired.
 lose(message,reason='ended'){
  const undelivered=!!this.state.sendingText
  this.stop()
  this.emit({...initial,inbox:this.state.inbox,error:message,phase:'error',reason})
  if(undelivered)this.notice('Your last text wasn’t delivered. It’s still in the box.')
 }
 reset=()=>{this.emit({inbox:[]});this.start()}
 start=async (joinCode='',renewal=false)=>{
  this.stop()
  this.renewals=renewal?this.renewals+1:0
  const id=this.epoch,abort=this.abort=new AbortController()
  const valid=()=>this.epoch===id
  this.emit({...initial,inbox:this.state.inbox,phase:joinCode?'connecting':'starting'})
  if(!window.RTCPeerConnection||!crypto.subtle){this.lose('Use a current browser with a secure HTTPS connection.','failed');return}
  const bound=(t)=>{clearTimeout(this.deadline);this.deadline=setTimeout(()=>{if(valid())this.lose(errorMsg,'failed')},t)}
  bound(joinCode?31000:13500)
  try{
   if(!joinCode){
    const room=await rpc('create',{},abort.signal)
    if(!valid())return
    this.room={code:room.code,key:room.key}
    clearTimeout(this.deadline)
    this.emit({phase:'waiting',code:room.code,end:Date.now()+room.ttl*1000})
   }else{
    const {servers}=await rpc('relay',{code:joinCode},abort.signal)
    if(!valid())return
    const pc=this.peer(id,servers)
    this.bind(pc.createDataChannel('send-v1',{ordered:true}),id)
    const sdp=await gather(pc,await pc.createOffer())
    if(!valid())return
    const join=await rpc('join',{code:joinCode,sdp},abort.signal)
    if(!valid())return
    this.room={code:joinCode,key:join.key}
   }
   let errors=0
   while(valid()){
    await wait(joinCode?700:document.hidden?4500:2100)
    if(!valid())return
    if(!joinCode&&this.state.end<Date.now()){
     if(!document.hidden&&this.renewals<RENEWALS){this.start('',true);return}
     this.lose('Codes last five minutes. Get a new one to connect.','expired');return}
    let reply
    try{reply=await rpc('poll',this.room,abort.signal);errors=0}catch(err){if(!valid())return;if(err.public||++errors>=3)throw err;continue}
    if(!valid())return
    if(!reply.sdp)continue
    if(joinCode){
      await (this.described=this.pc.setRemoteDescription({type:'answer',sdp:reply.sdp}))
    }else{
      bound(27000)
      this.emit({phase:'connecting',code:''})
      const pc=this.peer(id,reply.servers)
      pc.ondatachannel=e=>{if(valid())this.bind(e.channel,id)}
      await (this.described=pc.setRemoteDescription({type:'offer',sdp:reply.sdp}))
      const sdp=await gather(pc,await pc.createAnswer())
      if(valid())await rpc('answer',{...this.room,sdp},abort.signal)
    }
    return
   }
  }catch(e){if(valid())this.lose(e.public?e.message:errorMsg,e.public&&joinCode?'code':'failed')}
 }
 // The browser prefers a direct path and falls back to the relay servers by itself.
 peer(id,relay){
  const pc=this.pc=new RTCPeerConnection({iceServers:[{urls:'stun:stun.cloudflare.com:3478'},...relay||[]]})
  pc.onconnectionstatechange=()=>{
   if(id!==this.epoch)return
   clearTimeout(this.grace)
   if(['failed','closed'].includes(pc.connectionState))this.lose(errorMsg,this.state.phase==='connected'?'ended':'failed')
   const weak=pc.connectionState==='disconnected'
   if(weak!==this.state.weak)this.emit({weak})
   if(weak)this.grace=setTimeout(()=>{if(id===this.epoch)this.lose('The other device went quiet. Open this page there and pair again.')},RECONNECT_MS)
  }
  return pc
 }
 bind(dc,id){
  if(this.dc){dc.close();return}
  this.dc=dc;dc.binaryType='arraybuffer'
  // Messages wait until the three words are ready, or an early hello would be missed.
  let opened
  let chain=new Promise(resolve=>{opened=resolve})
  dc.onmessage=e=>{
   chain=chain.then(()=>{if(this.epoch===id)return this.read(e.data,id)}).catch(()=>{if(id===this.epoch)this.lose('Transfer interrupted. Check available space and reconnect.')})
  }
  dc.onclose=()=>{if(this.epoch===id)this.lose('The other device closed the page or lost its connection.')}
  dc.onopen=async()=>{
   // On a fast network the channel opens before the browser has finished applying the other description.
   await this.described?.catch(()=>{})
   if(id!==this.epoch)return
   clearTimeout(this.deadline);this.closeRoom()
   const prints=[this.pc.localDescription,this.pc.remoteDescription].map(d=>d?.sdp.match(/a=fingerprint:sha-256 ([\dA-F:]+)/i)?.[1]).sort()
   if(!prints[0]||!prints[1]){this.lose('Could not verify the other device.','failed');return}
   const hash=sha256(new TextEncoder().encode(prints.join('|')))
   this.otherReady=false
   this.emit({phase:'verify',words:[0,2,4].map(i=>words[(hash[i]*256+hash[i+1])%words.length]).join('  ')})
   this.say({op:'hello',device:thisDevice()})
   opened()
  }
 }
 say(obj){if(this.dc?.readyState==='open'){this.dc.send(JSON.stringify(obj));return true}return false}
 approve=()=>{if(this.state.phase==='verify'&&this.say({op:'ready'})){this.emit({confirmed:true});this.ready()}}
 ready(){if(this.otherReady&&this.state.confirmed)this.emit({phase:'connected'})}
 receive(item){
  const inbox=[item,...this.state.inbox]
  this.emit({inbox})
 }
 markSaved=ids=>this.emit({inbox:this.state.inbox.map(i=>ids.includes(i.id)?{...i,saved:true}:i)})
 remove=id=>this.keepOnly(i=>i.id!==id)
 clear=()=>this.keepOnly(()=>false)
 // Making room can unblock an offer that was too big when it arrived.
 keepOnly(test){
  this.emit({inbox:this.state.inbox.filter(test)})
  const r=this.rx
  if(!r||r.accepted||!r.blocked)return
  Object.assign(r,this.fits(r))
  this.emit({incoming:{...this.state.incoming,blocked:r.blocked,disk:r.disk}})
 }
 fits({total,files}){
  const cap=(smallDevice()?180:512)*MiB
  const used=this.state.inbox.reduce((sum,i)=>sum+(i.blob?.size||0),0)
  const full=total+used>cap
  const disk=full&&!!window.showSaveFilePicker&&files.length===1
  return {cap,disk,blocked:(full&&!disk)||this.state.inbox.length+files.length>150}
 }
 async read(raw,id){
  if(raw instanceof ArrayBuffer){
   const r=this.rx
   if(!r||!r.accepted||r.canceled)return
   const file=r.files[r.index]
   if(!file||raw.byteLength>16384||r.offset+raw.byteLength>file.size)throw Error()
   r.hash.update(new Uint8Array(raw))
   if(r.stream)await r.stream.write(new Uint8Array(raw))
   else r.parts.push(raw)
   if(this.epoch!==id||this.rx!==r)return
   r.offset+=raw.byteLength;r.done+=raw.byteLength
   this.tick(r,'incoming')
   return
  }
  if(typeof raw!=='string'||raw.length>60000)throw Error()
  const m=JSON.parse(raw)
  if(m.op==='hello'&&this.state.phase==='verify'){this.emit({peer:trusted.has(m.device)?m.device:'Browser'});return}
  if(m.op==='ready'&&this.state.phase==='verify'){this.otherReady=true;this.ready();return}
  if(m.op==='bye'){this.lose('The other device ended this session.');return}
  if(this.state.phase!=='connected')return
  if(m.op==='text'&&typeof m.text==='string'&&m.text.length<=8000){
    if(this.state.inbox.length>=150){this.say({op:'full'});return}
    this.receive({id:crypto.randomUUID(),kind:'text',text:m.text,from:this.state.peer,at:Date.now()})
    this.say({op:'gotText'});this.notice('Text received','received');return
  }
  if(m.op==='full'){this.emit({sendingText:''});this.notice('The other inbox is full. Clear received items there, then send again.');return}
  if(m.op==='gotText'){this.emit({sendingText:'',delivered:this.state.sendingText});this.notice('Text delivered');return}
  if(m.op==='offer'){
   if(this.rx||!Array.isArray(m.files)||!m.files.length||m.files.length>100||typeof m.id!=='string'||m.id.length>40)throw Error()
   const files=m.files.map(f=>{
     if(typeof f.name!=='string'||f.name.length>300||!Number.isSafeInteger(f.size)||f.size<0||f.size>2**43)throw Error()
     return {name:clean(f.name),size:f.size}
   })
   const total=files.reduce((n,f)=>n+f.size,0)
   this.rx={files,id:m.id,total,done:0,index:0,offset:0,...this.fits({total,files})}
   this.emit({incoming:{...this.rx}});return
  }
  if(m.op==='cancel'&&this.rx?.id===m.id){this.abortRx();this.notice('Sender canceled the transfer.');return}
  if(m.op==='reject'&&this.tx?.id===m.id){
    this.clearTx();this.notice('The other device declined or canceled the transfer.');return
  }
  if(m.op==='accept'&&this.tx?.id===m.id&&!this.tx.accepted){this.tx.accepted=true;this.sendFile(this.tx);return}
  if(m.op==='end'&&this.rx?.id===m.id&&this.rx.accepted){
   const r=this.rx,f=r.files[r.index]
   if(m.index!==r.index||f.size!==r.offset||bytesToHex(r.hash.digest())!==m.sum){
     this.decline();this.notice('File check failed. Please resend this file.');return
   }
   if(r.stream)await r.stream.close()
   if(this.rx!==r||this.epoch!==id)return
   this.receive({id:crypto.randomUUID(),kind:'file',name:f.name,size:f.size,blob:r.stream?null:new Blob(r.parts,{type:'application/octet-stream'}),disk:!!r.stream,saved:!!r.stream,at:Date.now()})
   this.say({op:'ack',id:r.id,index:r.index})
   this.rx.index++
   if(r.index===r.files.length){this.rx=null;this.emit({incoming:null});this.notice(r.stream?'Saved to disk and verified.':r.files.length===1?'File received and verified.':r.files.length+' files received and verified.','received')}
   else{r.hash=sha256.create();r.parts=[];r.offset=0;this.tick(r,'incoming',true)}
   return
  }
  if(m.op==='ack'&&this.tx?.id===m.id&&this.tx.index===m.index&&this.tx.awaiting){
    clearTimeout(this.ack)
    this.tx.awaiting=false
    const done=this.tx.files[this.tx.index]
    this.emit({queue:(this.state.queue||[]).filter(x=>x!==done)})
    if(++this.tx.index===this.tx.files.length){const {files,total}=this.tx;this.clearTx();this.emit({sent:{count:files.length,total}})}
    else this.sendFile(this.tx)
  }
 }
 tick(task,dir,force=false){
   const now=performance.now()
   if(force||!task.last||now-task.last>145){
    task.last=now
    const {index,done,total,files,accepted,start}=task
    this.emit({[dir]:{index,done,total,files,accepted,elapsed:now-start,rate:done/Math.max(.25,(now-start)/1000)}})
   }
 }
 offer=files=>{
  if(this.tx||!files.length||this.state.phase!=='connected')return
  const id=crypto.randomUUID()
  const packet={op:'offer',id,files:files.map(({name,size})=>({name:clean(name),size}))}
  if(files.length>100||new TextEncoder().encode(JSON.stringify(packet)).length>45000){this.notice('Choose fewer files for this batch.');return}
  if(!this.say(packet))return
  this.tx={files,total:files.reduce((n,f)=>n+f.size,0),index:0,done:0,id}
  this.emit({outgoing:{...this.tx},queue:files,sent:null})
 }
 async sendFile(t){
  try{
   const f=t.files[t.index],hash=sha256.create()
   t.start ||= performance.now()
   this.tick(t,'outgoing',true)
   const chan=this.dc
   const block=Math.max(1,Math.min(16384,this.pc.sctp?.maxMessageSize||16384))
   for(let offset=0;offset<f.size;offset+=512*1024){
    const bytes=new Uint8Array(await f.slice(offset,offset+512*1024).arrayBuffer())
    if(this.tx!==t)return
    hash.update(bytes)
    for(let i=0;i<bytes.length;i+=block){
     while(this.tx===t&&chan.bufferedAmount>512*1024)await wait(15)
     if(this.tx!==t)return
     const b=bytes.subarray(i,i+block)
     chan.send(b);t.done+=b.length
     this.tick(t,'outgoing')
    }
   }
   if(this.tx!==t)return
   this.tick(t,'outgoing',true)
   t.awaiting=true
   this.say({op:'end',index:t.index,id:t.id,sum:bytesToHex(hash.digest())})
   this.ack=setTimeout(()=>{if(this.tx===t){this.cancel();this.notice('No confirmation received. Check the other device before retrying.')}},90000)
  }catch{if(this.tx===t){this.cancel();this.notice('Could not read or send that file. Select it again.')}} 
 }
 setQueue=queue=>{if(!this.tx)this.emit({queue,sent:null})}
 clearTx(){clearTimeout(this.ack);this.tx=null;this.emit({outgoing:null})}
 cancel=()=>{if(this.tx)this.say({op:'cancel',id:this.tx.id});this.clearTx()}
 accept=async()=>{
   const r=this.rx
   if(!r||r.blocked||r.accepted||r.busy)return
   if(r.disk){
    r.busy=true
    try{
     const handle=await window.showSaveFilePicker({suggestedName:r.files[0].name})
     r.stream=await handle.createWritable()
     if(this.rx!==r){await r.stream.abort();return}
    }catch{r.busy=false;this.notice('Choose a save location to accept the file.');return}
   }
   Object.assign(r,{accepted:true,start:performance.now(),parts:[],hash:sha256.create()})
   this.tick(r,'incoming',true)
   this.say({op:'accept',id:r.id})
 }
 abortRx(){this.rx?.stream?.abort().catch(()=>{});this.rx=null;this.emit({incoming:null})}
 decline=()=>{if(this.rx)this.say({op:'reject',id:this.rx.id});this.abortRx()}
 // sendingText stays set until the other device confirms, so the interface can keep the draft until then.
 sendText=text=>{
  if(this.state.phase!=='connected'||this.state.sendingText||!text.trim()||text.length>8000||!this.say({op:'text',text}))return false
  this.emit({sendingText:text,delivered:''})
  return true
 }
 mismatch=()=>{this.say({op:'bye'});this.start();this.notice('Stopped. Nothing was sent. Use the new code to try again.')}
 // Only leaving a live session clears what arrived. Cancelling a new pairing keeps earlier items.
 disconnect=()=>{
  const live=this.state.phase==='connected'
  this.say({op:'bye'})
  if(live)this.reset()
  else this.start()
 }
}
