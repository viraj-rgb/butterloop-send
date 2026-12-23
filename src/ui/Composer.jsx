import {useEffect,useRef} from 'react'
import {Check,ClipboardPaste,Clock3,Folder as FolderIcon,LockKeyhole,Plus,Send,Type,X} from 'lucide-react'
import {session,useSession} from '../store.js'
import {count,sizeOf,timeLeft} from '../lib/files.js'
import {fmt} from '../session.js'
import {cn,Dot,FileName,Tile} from './Bits.jsx'
import {Folder,LoopLoader} from './Drawings.jsx'

export const TEXT_LIMIT=8000
const COUNTER_FROM=7000

function Switch({tab,setTab,queued}){
 const option=(name,Icon,label)=><button aria-pressed={tab===name} onClick={()=>setTab(name)}><Icon/>{label}{name==='files'&&tab!=='files'&&queued>0&&<b>{queued}</b>}</button>
 return <div className="switch" data-at={tab} role="group" aria-label="What to send">{option('files',FolderIcon,'Files')}{option('text',Type,'Text')}</div>
}

export function Meter({done,total,label}){
 const percent=total?Math.min(100,Math.floor(done/total*100)):100
 return <div className="meter"><div className="track" role="progressbar" aria-label={label} aria-valuemin={0} aria-valuemax={100} aria-valuenow={percent}><span style={{transform:`translateX(${percent-100}%)`}}/></div><strong>{percent}%</strong></div>
}

// Early readings swing wildly, so hold the estimate until there is enough data to trust.
const ESTIMATE_AFTER_MS=2000
export function Pace({task}){
 const {done,total,rate,elapsed}=task
 const left=elapsed>ESTIMATE_AFTER_MS&&rate>0&&done<total?timeLeft((total-done)/rate):''
 return <>{fmt(done)} of {fmt(total)}{left&&<><Dot/>{left}</>}</>
}

function DropZone({choose,dragging,narrow,peer,picking}){
 const {sent}=useSession()
 const mood=dragging?'open':sent?'done':'happy'
 const [title,detail,action]=dragging?['Let go to add them','Folders work too.','Choose files']
  :sent?['Delivered'+(peer?' to '+peer:''),`${count(sent.count)}, ${fmt(sent.total)}. Checked and complete.`,'Send more files']
  :[narrow?'Pick something to send':'Drop files here','Send any file type without compression.','Choose files']
 return <button className="drop" data-dragging={dragging||undefined} onClick={choose}>
  <Folder mood={mood}/>
  <span className="drop-title">{title}</span><span className="drop-detail">{detail}</span>
  <span className="button solid">{picking&&narrow?<><LoopLoader/>Getting them ready</>:<><Plus/>{action}</>}</span>
 </button>
}

function FileRow({file,state,remove}){
 return <li className="file" data-state={state}>
  <Tile name={file.name} source={file}/>
  <div className="file-text"><FileName name={file.name}/><small>{fmt(file.size)}</small></div>
  {remove&&<button className="icon-button" onClick={remove} aria-label={'Remove '+file.name} title="Remove"><X/></button>}
  {state==='sent'&&<Check className="file-check" aria-label="Delivered"/>}
  {state==='active'&&<LoopLoader/>}
 </li>
}

function Queue({queue,choose,send,peer}){
 return <div className="queue">
  <div className="pane-head"><div><h2>{peer?'Send to '+peer:'Ready to send'}</h2><p>{count(queue.length)}<Dot/>{fmt(sizeOf(queue))}</p></div>
   <button className="button add-top" onClick={choose}><Plus/>Add files</button></div>
  <ul className="files">{queue.map((file,i)=><FileRow key={file.name+file.size+file.lastModified+i} file={file} remove={()=>session.setQueue(queue.filter((_,k)=>k!==i))}/>)}</ul>
  <button className="button add-bottom" onClick={choose}><Plus/>Add files</button>
  <div className="actions"><p className="assurance"><LockKeyhole/>Original files, encrypted on the way.</p>
   {peer?<button className="button send" onClick={send}><Send/>Send {count(queue.length)}</button>:<button className="button solid" onClick={send}>Connect a device to send</button>}</div>
 </div>
}

function Sending({task,peer,narrow}){
 const {files,index,accepted,done,total}=task
 const checking=accepted&&done===total
 const list=useRef(null)
 // Keep the file on its way in view when the list scrolls inside its card.
 useEffect(()=>{
  const row=list.current.children[Math.max(0,index-1)]
  if(row)list.current.scrollTo({top:row.offsetTop-list.current.firstElementChild.offsetTop})
 },[index])
 return <div className="queue">
  <div className="pane-head"><div><h2>{!accepted?`Waiting for ${peer}`:checking?'Checking the last file':'Sending to '+peer}</h2>
   <p>{accepted?<Pace task={task}/>:`Accept ${count(files.length)} on the other device to start.`}</p></div></div>
  {accepted?<Meter done={done} total={total} label={'Sending to '+peer}/>:<div className="meter is-waiting"><div className="track"><span/></div></div>}
  <ul className="files" ref={list} tabIndex={0} aria-label="Files being sent">{files.map((file,i)=><FileRow key={i} file={file} state={i<index?'sent':i===index&&accepted?'active':'waiting'}/>)}</ul>
  <div className="actions"><p className="assurance">{narrow?<><Clock3/>Keep both tabs open until this finishes.</>:<><LockKeyhole/>Original files, encrypted on the way.</>}</p>
   <button className="button" onClick={session.cancel}>{accepted?'Stop sending':'Cancel'}</button></div>
 </div>
}

function TextPane({draft,setDraft,send,peer,busy,weak}){
 const field=useRef(null)
 const over=draft.length-TEXT_LIMIT
 const paste=async()=>{
  try{
   const value=await navigator.clipboard.readText()
   if(value.length+draft.length>TEXT_LIMIT)session.notice('That’s too long. Send up to 8,000 characters at a time.')
   else setDraft(draft+value)
  }catch{session.notice('Pasting is blocked here. Press and hold, or use your keyboard.')}
  field.current?.focus()
 }
 return <form className="write" onSubmit={e=>{e.preventDefault();send()}}>
  <h2 className="narrow-only">{peer?'Send to '+peer:'Ready to send'}</h2>
  <div className="paper"><textarea ref={field} aria-label="Text to send" placeholder="Write a message or paste a link" value={draft} aria-invalid={over>0||undefined} onChange={e=>setDraft(e.target.value)}
    onKeyDown={e=>{if((e.ctrlKey||e.metaKey)&&e.key==='Enter'){e.preventDefault();send()}}}/>
   <div className="paper-foot">{navigator.clipboard?.readText&&<button type="button" className="text-button" onClick={paste}><ClipboardPaste/>Paste</button>}
    {draft&&<button type="button" className="text-button" onClick={()=>{setDraft('');field.current.focus()}}>Clear</button>}
    {over>0?<small className="is-over" role="alert">{over.toLocaleString()} characters too long</small>:draft.length>=COUNTER_FROM&&<small>{(-over).toLocaleString()} characters left</small>}</div></div>
  <div className="actions"><p className="assurance"><LockKeyhole/>Encrypted on the way to the other device.</p>
   <button className={peer?'button send':'button solid'} disabled={busy||over>0||!draft.trim()}>{peer?<><Send/>{busy&&!weak?'Sending…':'Send text'}</>:'Connect a device to send'}</button></div>
 </form>
}

export function Composer({tab,setTab,draft,setDraft,choose,picking,dragging,narrow,needDevice}){
 const {queue=[],phase,peer,outgoing,sendingText,delivered,weak}=useSession()
 const target=phase==='connected'?peer||'the other device':''
 const sendFiles=()=>target?session.offer(queue):needDevice()
 const sendText=()=>{
  if(!draft.trim()||draft.length>TEXT_LIMIT)return
  if(!target)needDevice()
  else session.sendText(draft)
 }
 // Clear the box once the text has arrived, so a dropped connection never swallows it.
 const sending=useRef('')
 useEffect(()=>{
  const sent=sending.current
  sending.current=sendingText
  if(sent&&!sendingText&&delivered===sent)setDraft(now=>now===sent?'':now)
 },[sendingText])
 return <section className={cn('composer',!narrow&&'card')} aria-label="Send">
  <Switch tab={tab} setTab={setTab} queued={outgoing?0:queue.length}/>
  {dragging&&!outgoing?<DropZone dragging choose={choose} narrow={narrow}/>
   :tab==='text'?<TextPane draft={draft} setDraft={setDraft} send={sendText} peer={target} busy={!!sendingText||weak} weak={weak}/>
   :outgoing?<Sending task={outgoing} peer={target} narrow={narrow}/>
   :queue.length?<Queue queue={queue} choose={choose} send={sendFiles} peer={target}/>
   :<DropZone choose={choose} picking={picking} narrow={narrow} peer={target}/>}
 </section>
}
