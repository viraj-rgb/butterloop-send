import test from 'node:test'
import assert from 'node:assert/strict'
import {Session,fmt} from '../src/session.js'

globalThis.window??=globalThis
const MB=1024*1024
const item=(id,size=0)=>({id,kind:'file',name:id,size,blob:{size},saved:false})
// A session with an open channel that only records what it sends.
function connected(phase='connected',inbox=[]){
 const session=new Session(),out=[]
 session.start=()=>{session.stop();session.emit({phase:'waiting',sendingText:''})}
 session.dc={readyState:'open',send:text=>out.push(JSON.parse(text)),close(){}}
 session.emit({phase,peer:'iPhone',inbox})
 const hear=message=>session.read(JSON.stringify(message),session.epoch)
 return {session,out,hear}
}
const ids=session=>session.state.inbox.map(i=>i.id)

test('backing out of a new pairing keeps what arrived earlier',t=>{
 for(const leave of ['mismatch','disconnect']){
  const {session,out}=connected('verify',[item('a'),item('b')])
  session[leave]()
  t.after(()=>session.stop())
  assert.deepEqual(ids(session),['a','b'],leave)
  assert.equal(out.at(-1).op,'bye')
 }
})
test('leaving a live session clears the list',()=>{
 const {session}=connected('connected',[item('a')])
 session.disconnect()
 assert.deepEqual(ids(session),[])
})
test('a text counts as sending until the other device confirms it',async t=>{
 const {session,hear}=connected()
 t.after(()=>session.stop())
 assert.equal(session.sendText('hello'),true)
 assert.equal(session.state.sendingText,'hello')
 assert.equal(session.sendText('again'),false)
 await hear({op:'gotText'})
 assert.equal(session.state.sendingText,'')
 assert.equal(session.state.delivered,'hello')
})
test('a refused or interrupted text is never reported as delivered',async t=>{
 const full=connected(),lost=connected()
 t.after(()=>{full.session.stop();lost.session.stop()})
 full.session.sendText('hello')
 await full.hear({op:'full'})
 assert.equal(full.session.state.delivered,'')
 lost.session.sendText('hello')
 lost.session.lose('Gone')
 assert.equal(lost.session.state.delivered,'')
 assert.match(lost.session.state.notice,/wasn’t delivered/)
})
test('clearing space unblocks an offer that was too big',async()=>{
 const {session,out,hear}=connected('connected',[item('big',400*MB)])
 await hear({op:'offer',id:'1',files:[{name:'x',size:100*MB},{name:'y',size:100*MB}]})
 assert.equal(session.state.incoming.blocked,true)
 await session.accept()
 assert.equal(out.length,0)
 session.clear()
 assert.equal(session.state.incoming.blocked,false)
 await session.accept()
 assert.equal(out.at(-1).op,'accept')
})
test('sizes keep one decimal until they reach three digits',()=>{
 assert.equal(fmt(0),'0 B')
 assert.equal(fmt(900),'900 B')
 assert.equal(fmt(2*MB),'2.0 MB')
 assert.equal(fmt(3.8*MB),'3.8 MB')
 assert.equal(fmt(148.4*MB),'148 MB')
})
test('pairing survives a channel that opens before the other description is applied',async t=>{
 const session=new Session(),dc={readyState:'open',send(){},close(){}}
 t.after(()=>session.stop())
 let apply
 session.pc={localDescription:{sdp:'a=fingerprint:sha-256 AA:11'},remoteDescription:null,close(){}}
 session.described=new Promise(resolve=>{apply=()=>{session.pc.remoteDescription={sdp:'a=fingerprint:sha-256 BB:22'};resolve()}})
 session.bind(dc,session.epoch)
 const opening=dc.onopen()
 dc.onmessage({data:JSON.stringify({op:'hello',device:'iPhone'})})
 apply()
 await opening
 await new Promise(resolve=>setTimeout(resolve))
 assert.equal(session.state.phase,'verify')
 assert.equal(session.state.words.split(/\s+/).length,3)
 assert.equal(session.state.peer,'iPhone')
})
