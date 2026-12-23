import {useEffect,useRef,useState} from 'react'
import {createRoot} from 'react-dom/client'
import {CircleHelp,Clock3,Download,LockKeyhole,Moon,ShieldCheck,Sun,Unlink} from 'lucide-react'
import {thisDevice} from './session.js'
import {session,useSession} from './store.js'
import {onNeedsDevice,privacyNote} from './copy.js'
import {count,filesFromDrop} from './lib/files.js'
import {useMedia,useTitle,useWakeLock,useWarnBeforeLeaving} from './lib/hooks.js'
import {cn,DeviceIcon} from './ui/Bits.jsx'
import {Composer,TEXT_LIMIT} from './ui/Composer.jsx'
import {Dialog} from './ui/Dialog.jsx'
import {Disconnect,Help} from './ui/Dialogs.jsx'
import {Mark} from './ui/Drawings.jsx'
import {PairCard} from './ui/PairCard.jsx'
import {Received,unsavedIn} from './ui/Received.jsx'
import {Toast} from './ui/Toast.jsx'

const BATCH_LIMIT=100
const THEME_KEY='butterloop-theme'
const PAPER={light:'#fcfbf6',dark:'#1a1916'}

function useTheme(){
 const [dark,setDark]=useState(()=>document.documentElement.dataset.theme==='dark')
 const change=next=>{
  setDark(next)
  const theme=next?'dark':'light'
  document.documentElement.dataset.theme=theme
  document.querySelector('meta[name=theme-color]')?.setAttribute('content',PAPER[theme])
  try{localStorage.setItem(THEME_KEY,theme)}catch{/* Private browsing: the choice lasts for this visit. */}
 }
 return [dark,change]
}

function addFiles(files){
 if(!files.length)return false
 if(session.tx){session.notice('Wait for this batch to finish, then add more.');return false}
 const queue=[...session.state.queue||[],...files]
 if(queue.length>BATCH_LIMIT){session.notice(`Send up to ${BATCH_LIMIT} files at a time.`);return false}
 session.setQueue(queue)
 return true
}

// Joins from a scanned link, and restarts cleanly when the page is restored from the back/forward cache.
function useConnectionLifecycle(){
 useEffect(()=>{
  const join=()=>{
   const code=location.hash.match(/^#pair=(\d{6})$/)?.[1]
   if(code)history.replaceState({},'',location.pathname)
   const {phase}=session.state
   if(!['starting','waiting','error'].includes(phase))return
   if(code||phase==='starting')session.start(code)
  }
  const leave=()=>session.stop()
  const back=event=>{if(event.persisted)session.start()}
  join()
  window.addEventListener('hashchange',join)
  window.addEventListener('pagehide',leave)
  window.addEventListener('pageshow',back)
  return()=>{
   session.stop()
   window.removeEventListener('hashchange',join)
   window.removeEventListener('pagehide',leave)
   window.removeEventListener('pageshow',back)
  }
 },[])
}

// The whole window accepts dropped files and pasted content, not just the panel.
function useDropAndPaste({add,setTab,draft,setDraft}){
 const [dragging,setDragging]=useState(false)
 const draftNow=useRef(draft)
 useEffect(()=>{draftNow.current=draft},[draft])
 useEffect(()=>{
  const hasFiles=event=>event.dataTransfer?.types.includes('Files')
  const over=event=>{
   if(!hasFiles(event))return
   event.preventDefault()
   event.dataTransfer.dropEffect=session.tx?'none':'copy'
   if(!session.tx)setDragging(true)
  }
  const out=event=>{if(!event.relatedTarget)setDragging(false)}
  const drop=async event=>{
   if(!hasFiles(event))return
   event.preventDefault()
   setDragging(false)
   try{add(await filesFromDrop(event.dataTransfer,BATCH_LIMIT))}
   catch{session.notice('That folder couldn’t be read. Try choosing the files instead.')}
  }
  const paste=event=>{
   if(document.querySelector('dialog[open]')||event.target.tagName==='INPUT')return
   // Spreadsheets and word processors copy a picture next to the text, so text wins.
   const text=event.clipboardData.getData('text/plain')
   if(text&&event.target.tagName==='TEXTAREA')return
   const {files}=event.clipboardData
   if(!text&&!files.length)return
   event.preventDefault()
   if(!text){add([...files]);return}
   const next=draftNow.current?draftNow.current+'\n'+text:text
   if(next.length>TEXT_LIMIT){session.notice('That’s too long. Send up to 8,000 characters at a time.');return}
   setTab('text')
   setDraft(next)
  }
  window.addEventListener('dragover',over)
  window.addEventListener('dragleave',out)
  window.addEventListener('drop',drop)
  window.addEventListener('paste',paste)
  return()=>{
   window.removeEventListener('dragover',over)
   window.removeEventListener('dragleave',out)
   window.removeEventListener('drop',drop)
   window.removeEventListener('paste',paste)
  }
 },[])
 return dragging
}

const percentOf=task=>task.total?Math.floor(task.done/task.total*100):100

function titleFor({phase,peer,incoming,outgoing},unsaved){
 if(incoming&&!incoming.accepted)return `(1) ${peer} wants to send ${count(incoming.files.length)}`
 if(incoming)return `${percentOf(incoming)}% receiving`
 if(outgoing?.accepted)return `${percentOf(outgoing)}% sending`
 if(phase==='verify')return 'Compare the words'
 // The first screen is what search engines read, so its title says what the page is for.
 if(!unsaved&&(phase==='starting'||phase==='waiting'))return 'Butterloop Send: move files between phone and computer'
 return (unsaved?`(${unsaved}) `:'')+'Butterloop Send'
}

// React only listens for cancel on dialogs, and older Safari never sends it for a file input,
// so returning to the page also ends the waiting state.
const PICKER_GRACE_MS=15000
function usePickerDismissed(picker,picking,stop){
 useEffect(()=>{
  if(!picking)return
  const input=picker.current
  let timer
  const back=()=>{clearTimeout(timer);timer=setTimeout(()=>{if(!input.files.length)stop()},PICKER_GRACE_MS)}
  input.addEventListener('cancel',stop)
  window.addEventListener('focus',back)
  return()=>{clearTimeout(timer);input.removeEventListener('cancel',stop);window.removeEventListener('focus',back)}
 },[picking])
}

// Spoken updates for screen readers: phase changes and quarter marks, never every percent.
function announcementFor({phase,peer,words,confirmed,incoming,outgoing,sent}){
 const quarter=task=>Math.floor(task.done/Math.max(1,task.total)*4)*25
 if(phase==='connecting')return 'Connecting'
 if(phase==='verify')return confirmed?`Waiting for the ${peer||'other device'}`:`Compare these words on both screens: ${words.split(/\s+/).join(', ')}`
 if(phase!=='connected')return ''
 if(incoming&&!incoming.accepted)return `${peer} wants to send ${count(incoming.files.length)}`
 const task=incoming||outgoing
 if(task?.accepted)return `${incoming?'Receiving':'Sending'}, ${quarter(task)} percent`
 if(outgoing)return `Waiting for ${peer} to accept`
 if(sent)return `${count(sent.count)} delivered to ${peer}`
 return `Connected to ${peer}`
}

function Header({connected,narrow,unsaved,asking,showInbox,openInbox,askDisconnect,openHelp,dark,setDark}){
 return <header className="top">
  <div className="brand"><Mark/><span>Butterloop <em>Send</em></span></div>
  <div className="top-actions">
   {narrow&&showInbox&&<button className="icon-button" onClick={openInbox} aria-label={(asking?'Files waiting for your answer. ':'')+(unsaved?`Received, ${unsaved} not saved`:'Received')}><Download/>{(asking||unsaved>0)&&<b className="badge">{asking?'!':unsaved>9?'9+':unsaved}</b>}</button>}
   {connected&&(narrow?<button className="icon-button" onClick={askDisconnect} aria-label="Disconnect"><Unlink/></button>:<button className="button is-round" onClick={askDisconnect}><Unlink/>Disconnect</button>)}
   {!(narrow&&connected)&&<button className="icon-button" onClick={()=>setDark(!dark)} aria-label={dark?'Use light colours':'Use dark colours'} title={dark?'Light':'Dark'}>{dark?<Sun/>:<Moon/>}</button>}
   <button className="icon-button" onClick={openHelp} aria-label="How it works" title="How it works"><CircleHelp/></button>
  </div>
 </header>
}

function Peer({narrow}){
 const {phase,peer,weak}=useSession()
 const connected=phase==='connected'
 const status=<span className={cn('status',weak&&'is-weak')}>{!narrow&&<i/>}{weak?'Reconnecting…':'Connected'}</span>
 if(narrow)return connected&&<div className="peer is-narrow"><i className={cn('halo',weak&&'is-weak')}/><h1 tabIndex="-1" data-focus>{peer}</h1>{status}</div>
 return <div className="peer">
  {connected?<><span className="peer-icon"><DeviceIcon name={peer}/></span><h1 tabIndex="-1" data-focus>{peer}</h1>{status}</>:<h1>Send files between your devices</h1>}
  <span className="peer-note"><LockKeyhole/>{privacyNote}</span>
 </div>
}

// On a phone incoming files live in a sheet. While that is closed, this row keeps them on the page.
function IncomingRow({peer,task,open}){
 const {accepted,files,done,total}=task
 return <button className="incoming-row" onClick={open}>
  <span><strong>{accepted?`Receiving ${count(files.length)}`:`${peer} wants to send ${files.length===1?'a file':count(files.length)}`}</strong>
   <small>{accepted?percentOf({done,total})+'% so far. Keep this page open.':'Waiting for your answer'}</small></span>
  <span className={cn('button',!accepted&&'send')}>{accepted?'View':'Review'}</span></button>
}

const receivedList=()=>document.querySelector('.received-list')
const listAtTop=()=>(receivedList()?.scrollTop||0)<8

function App(){
 const state=useSession()
 const {phase,inbox,incoming,outgoing}=state
 const narrow=useMedia('(max-width: 899px)')
 const roomy=useMedia('(min-width: 600px) and (max-width: 899px) and (min-height: 800px)')
 const [dark,setDark]=useTheme()
 const [dialog,setDialog]=useState('')
 const [tab,setTab]=useState('files')
 const [draft,setDraft]=useState('')
 const [picking,setPicking]=useState(false)
 const picker=useRef(null),pairing=useRef(null)
 const connected=phase==='connected'
 const unsaved=unsavedIn(inbox).length
 const asking=!!incoming&&!incoming.accepted
 const moving=!!(outgoing?.accepted||incoming?.accepted)

 const add=files=>{if(addFiles(files))setTab('files')}
 const choose=()=>{picker.current.value='';setPicking(true);picker.current.click()}
 const needDevice=()=>{
  onNeedsDevice()
  const target=pairing.current
  target?.scrollIntoView({block:'nearest',behavior:'smooth'})
  target?.focus({preventScroll:true})
  target?.animate([{outlineOffset:'0px'},{outlineOffset:'8px'},{outlineOffset:'3px'}],{duration:420,easing:'cubic-bezier(.23,1,.32,1)'})
 }
 const askDisconnect=()=>unsaved||outgoing||incoming?setDialog('disconnect'):session.disconnect()
 // A dialog that is already on its way out must not close the one that replaced it.
 const closeOnly=name=>()=>setDialog(open=>open===name?'':open)
 // A tablet held upright has room to show received items under the composer.
 const inboxOnPage=!narrow||(roomy&&connected)

 useConnectionLifecycle()
 usePickerDismissed(picker,picking,()=>setPicking(false))
 const dragging=useDropAndPaste({add,setTab,draft,setDraft})
 useTitle(titleFor(state,unsaved))
 useWakeLock(moving)
 useWarnBeforeLeaving(!!(outgoing||incoming||unsaved))

 useEffect(()=>{
  // The control that had focus often disappears with the old step, so hand focus to the new heading.
  const active=document.activeElement
  const lost=!active||active===document.body
  const next=phase==='error'&&state.reason==='code'?'#pair-code':'main [data-focus]'
  if(phase!=='waiting'&&phase!=='starting'&&lost)document.querySelector(next)?.focus({preventScroll:true})
  if(phase==='verify')setDialog('')
  else if(phase!=='connected')setDialog(open=>open==='disconnect'?'':open)
  if(phase==='verify'||phase==='connected')window.scrollTo({top:0})
 },[phase])
 useEffect(()=>{
  if(inboxOnPage){setDialog(open=>open==='inbox'?'':open);return}
  if(asking)setDialog('inbox')
  else if(!incoming&&!inbox.length)setDialog(open=>open==='inbox'?'':open)
 },[asking,!incoming,!inbox.length,inboxOnPage])

 const pairCard=<PairCard narrow={narrow} choose={choose}/>
 const composer=<Composer {...{tab,setTab,draft,setDraft,choose,picking,dragging,narrow,needDevice}}/>
 return <div className="desk">
  <div className="sheet">
   <Header {...{connected,narrow,unsaved,asking,dark,setDark,askDisconnect}} showInbox={!inboxOnPage&&(connected||inbox.length>0)} openInbox={()=>setDialog('inbox')} openHelp={()=>setDialog('help')}/>
   <main data-phase={phase}>
    <Peer narrow={narrow}/>
    {incoming&&!inboxOnPage&&dialog!=='inbox'&&<IncomingRow peer={state.peer} task={incoming} open={()=>setDialog('inbox')}/>}
    {narrow?(connected?composer:pairCard):<div className="columns">
     {composer}
     <section className="card side" ref={pairing} tabIndex="-1" aria-label={connected?'Received':'Connection'}>
      {connected?<Received/>:pairCard}
     </section>
    </div>}
    {roomy&&connected&&<section className="card leftovers" aria-label="Received"><Received/></section>}
    {!narrow&&!connected&&inbox.length>0&&<section className="card leftovers" aria-label="Received earlier"><Received/></section>}
   </main>
   {!narrow&&<footer className="foot"><span>{connected?<Clock3/>:<ShieldCheck/>}{connected?'Keep both tabs open while sending.':'No account needed, and nothing is stored.'}</span><span>{connected?'Session ends when you disconnect.':'This device shows up as '+thisDevice()+'.'}</span></footer>}
  </div>
  <input ref={picker} type="file" multiple hidden onChange={e=>{setPicking(false);add([...e.target.files])}}/>
  {dialog==='help'&&<Help close={closeOnly('help')} narrow={narrow&&connected} dark={dark} setDark={setDark}/>}
  {dialog==='disconnect'&&<Disconnect close={closeOnly('disconnect')}/>}
  {dialog==='inbox'&&!inboxOnPage&&<Dialog title="Received" close={closeOnly('inbox')} aside={<span className="meta">This session</span>}><Received bare/></Dialog>}
  <Toast quiet={dialog==='inbox'||(inboxOnPage&&listAtTop())} action={inboxOnPage?()=>receivedList()?.scrollTo({top:0,behavior:'smooth'}):()=>setDialog('inbox')}/>
  <div className="sr-only" role="status">{announcementFor(state)}</div>
 </div>
}

createRoot(document.getElementById('root')).render(<App/>)
