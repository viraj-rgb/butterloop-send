import {useEffect,useMemo,useRef,useState} from 'react'
import {create as makeQR} from 'qrcode/lib/core/qrcode'
import {Check,Maximize2,QrCode,RefreshCw,X} from 'lucide-react'
import {session,useSession} from '../store.js'
import {pairLink,scanHint,siteName} from '../copy.js'
import {count,sizeOf} from '../lib/files.js'
import {useNow} from '../lib/hooks.js'
import {fmt} from '../session.js'
import {CopyButton} from './Bits.jsx'
import {CODE_LENGTH,CodeInput} from './CodeInput.jsx'
import {Dialog} from './Dialog.jsx'
import {LoopLoader,Pairing} from './Drawings.jsx'

const QUIET=4
const FINDER=7
const spaced=code=>code.slice(0,3)+' '+code.slice(3)

// Joins neighbouring modules into runs so no hairlines show between them.
// The finder outlines stay square: rounding them made weaker scanners miss the code.
function qrShape(code){
 const {size,get,data}=makeQR(pairLink(code),{errorCorrectionLevel:'M'}).modules
 const modules={size,data,get}
 const inFinder=(x,y)=>(x<FINDER&&y<FINDER)||(x>=size-FINDER&&y<FINDER)||(x<FINDER&&y>=size-FINDER)
 let path=''
 for(let y=0;y<size;y++)for(let x=0;x<size;x++){
  if(inFinder(x,y)||!modules.get(y,x))continue
  let end=x
  while(end+1<size&&!inFinder(end+1,y)&&modules.get(y,end+1))end++
  path+=`M${x} ${y}h${end-x+1}v1h-${end-x+1}z`
  x=end
 }
 return {path,size,corners:[[0,0],[size-FINDER,0],[0,size-FINDER]]}
}

function QR({code}){
 const {path,size,corners}=useMemo(()=>qrShape(code),[code])
 return <svg className="qr-code" viewBox={`${-QUIET} ${-QUIET} ${size+QUIET*2} ${size+QUIET*2}`} role="img" aria-label="QR code that opens this page and connects">
  <path d={path} shapeRendering="crispEdges"/>
  {corners.map(([x,y])=><g key={x+'-'+y}><rect className="ring" x={x+.5} y={y+.5} width="6" height="6"/><rect x={x+2} y={y+2} width="3" height="3" rx=".8"/></g>)}
 </svg>
}

// Stays out of the way until the last minute, when the digits are about to change.
function Expiry({end}){
 const left=Math.max(0,Math.ceil((end-useNow(1000))/1000))
 return left<60?<span className="meta timer">New code in 0:{String(left).padStart(2,'0')}</span>:null
}

function BigQR({code,end,close}){
 return <Dialog title="Scan to connect" close={close}>
  <div className="qr-frame is-large"><QR code={code}/></div>
  <p className="big-code"><strong className="code-digits">{spaced(code)}</strong><Expiry end={end}/></p>
 </Dialog>
}

function useJoin(){
 const {code,phase,reason,error}=useSession()
 const [digits,setDigits]=useState('')
 const [own,setOwn]=useState(false)
 const rejected=phase==='error'&&reason==='code'
 const join=value=>{
  if(value.length!==CODE_LENGTH)return
  if(value===code){setOwn(true);return}
  session.start(value)
 }
 return {
  digits,join,
  change:value=>{setDigits(value);setOwn(false)},
  problem:own?'That’s this device’s code. Type the other one.':rejected&&!digits?error:''
 }
}

function JoinForm({label,hint,big}){
 const {digits,join,change,problem}=useJoin()
 return <form className={'join'+(big?' is-big':'')} onSubmit={e=>{e.preventDefault();join(digits)}}>
  <label htmlFor="pair-code">{label}</label>
  {hint}
  <CodeInput id="pair-code" value={digits} onChange={change} onComplete={join} invalid={!!problem} describedBy={problem?'pair-problem':'pair-note'}/>
  {problem?<p className="problem" id="pair-problem" role="alert">{problem}</p>:<small id="pair-note">Connects on the last digit.</small>}
 </form>
}

function RenewCode({expired}){
 return <button className="qr-renew" onClick={()=>session.start()}><RefreshCw/><strong>Get a new code</strong>{expired&&<span>The last one ran out</span>}</button>
}

function WidePair(){
 const {code,end,phase,reason}=useSession()
 const [large,setLarge]=useState(false)
 const stopped=phase==='error'
 return <div className="pair">
  <div className="card-head"><h2 tabIndex="-1" data-focus>Connect a device</h2>{code&&<Expiry end={end}/>}</div>
  <div className="pair-show">
   {code?<button className="qr-frame" onClick={()=>setLarge(true)} aria-label="Show a larger QR code"><QR code={code}/><span className="zoom" aria-hidden="true"><Maximize2/></span></button>
    :<div className="qr-frame">{stopped?<RenewCode expired={reason==='expired'}/>:<LoopLoader/>}</div>}
   <div className="ways">
    <div><h3>With a phone</h3><p>{scanHint}</p></div>
    <div><h3>With a computer</h3><p>Open <b>{siteName}</b> and type:</p>
     <div className="code"><strong className="code-digits">{code?spaced(code):<span aria-hidden="true">––– –––</span>}</strong>
      {code&&<CopyButton compact value={code} label="Copy code"/>}</div></div>
   </div>
  </div>
  <JoinForm label="Or type the code from the other device"/>
  {large&&code&&<BigQR code={code} end={end} close={()=>setLarge(false)}/>}
 </div>
}

function StagedFiles({choose}){
 const {queue=[]}=useSession()
 if(!queue.length)return <button className="text-button staged-start" onClick={choose}>Choose files first, connect after</button>
 return <div className="staged"><span><strong>{count(queue.length)} ready</strong><small>{fmt(sizeOf(queue))}. Tap Send after you connect.</small></span>
  <button className="text-button" onClick={choose}>Add</button><button className="icon-button" onClick={()=>session.setQueue([])} aria-label="Remove the chosen files"><X/></button></div>
}

function NarrowPair({choose}){
 const {code,end,phase,reason}=useSession()
 const [large,setLarge]=useState(false)
 return <div className="pair is-narrow">
  <Pairing state="facing"/>
  <h1 tabIndex="-1" data-focus>Connect a device</h1>
  <JoinForm big label="Type the code from the other device" hint={<p>Open <b>{siteName}</b> there to see it.</p>}/>
  <div className="or"><span>or type this code on the other device</span></div>
  <div className="own-code">
   {code?<><div><strong className="code-digits">{spaced(code)}</strong><Expiry end={end}/></div>
     <CopyButton compact value={code} label="Copy code"/><button className="button" onClick={()=>setLarge(true)}><QrCode/>Show QR</button></>
    :phase==='error'?<><div><strong>{reason==='expired'?'That code ran out':'No code right now'}</strong><small>Codes last five minutes</small></div><button className="button" onClick={()=>session.start()}><RefreshCw/>New code</button></>
    :<LoopLoader/>}
  </div>
  <StagedFiles choose={choose}/>
  {large&&code&&<BigQR code={code} end={end} close={()=>setLarge(false)}/>}
 </div>
}

// One word per line in the same order on every screen, so the two lists can be read side by side.
function Verify({Title}){
 const {words,peer,confirmed}=useSession()
 const other=peer||'other device'
 const title=useRef(null)
 useEffect(()=>{if(confirmed)title.current.focus({preventScroll:true})},[confirmed])
 return <div className="moment is-verify">
  <Pairing state={confirmed?'joined':'facing'}/>
  <Title ref={title} tabIndex="-1" data-focus>{confirmed?<>Now choose <span className="nowrap">“They match”</span> on the {other}</>:'Same three words on both screens?'}</Title>
  <ol className="words">{words.split(/\s+/).map((word,i)=><li key={i}>{word}</li>)}</ol>
  {/* Separate keys, so a second Enter on “They match” can't land on Cancel. */}
  {confirmed?<div key="waiting" className="moment-actions is-single"><LoopLoader/><button className="text-button" onClick={session.disconnect}>Cancel</button></div>
   :<div key="choose" className="moment-actions is-pair"><button className="button" onClick={session.mismatch}><X/>They’re different</button><button className="button solid" onClick={session.approve}><Check/>They match</button></div>}
 </div>
}

function Connecting({Title}){
 return <div className="moment">
  <Pairing state="searching"/>
  <Title tabIndex="-1" data-focus>Finding each other</Title>
  <p>This takes a few seconds. Keep this page open on both devices.</p>
  <div className="moment-actions"><button className="button" onClick={()=>session.start()}>Cancel</button></div>
 </div>
}

function Ended({Title}){
 const {error,reason,queue=[],inbox}=useSession()
 return <div className="moment">
  <Pairing state="apart"/>
  <Title tabIndex="-1" data-focus>{reason==='failed'?'Couldn’t connect':'Connection ended'}</Title>
  <p role="alert">{error}</p>
  {queue.length>0&&<p className="kept">{queue.length===1?'Your file is':`Your ${queue.length} files are`} still lined up to send.</p>}
  {inbox.length>0&&<p className="kept">What you received is still here.</p>}
  <div className="moment-actions"><button className="button solid" onClick={()=>session.start()}>Connect again</button></div>
 </div>
}

export function PairCard({narrow,choose}){
 const {phase,reason}=useSession()
 // On a phone this is the whole screen, so its title is the page heading.
 const Title=narrow?'h1':'h2'
 if(phase==='connecting')return <Connecting Title={Title}/>
 if(phase==='verify')return <Verify Title={Title}/>
 if(phase==='error'&&(reason==='ended'||reason==='failed'))return <Ended Title={Title}/>
 return narrow?<NarrowPair choose={choose}/>:<WidePair/>
}
