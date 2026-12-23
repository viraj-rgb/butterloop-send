import {Download,Moon,Sun} from 'lucide-react'
import {session,useSession} from '../store.js'
import {howItTravels,howToPair} from '../copy.js'
import {save} from '../lib/save.js'
import {Dialog} from './Dialog.jsx'
import {unsavedIn} from './Received.jsx'

export function Help({close,narrow,dark,setDark}){
 return <Dialog title="How it works" close={close} wide>{dismiss=><>
  <ol className="steps">
   <li><strong>Connect two devices.</strong> {howToPair}</li>
   <li><strong>Compare three words.</strong> Both screens show the same three. If they differ, stop: someone else may have used your code.</li>
   <li><strong>Send, either way.</strong> The other device accepts files first. Text arrives straight away. Save what you receive before you leave.</li>
  </ol>
  <div className="answers">
   <details name="help"><summary>It won’t connect</summary><p>Check that both devices are online and keep this page open on each, then get a new code. If one network blocks everything but websites, try a phone hotspot.</p></details>
   <details name="help"><summary>Will my photos lose quality?</summary><p>Nothing is compressed here, and every file is checked against the original when it lands. An iPhone may convert a photo before handing it over. For the exact original, export the unmodified photo to Files and send that.</p></details>
   <details name="help"><summary>Where do my files go?</summary><p>{howItTravels}</p><p>A direct connection can show your network address to the other device, so pair only with devices you trust.</p></details>
   <details name="help"><summary>Why keep the page open?</summary><p>The two pages are the connection. Closing one, or locking the phone, stops anything still moving.</p></details>
  </div>
  {narrow&&<button className="button" onClick={()=>setDark(!dark)}>{dark?<Sun/>:<Moon/>}{dark?'Use light colours':'Use dark colours'}</button>}
  <div className="dialog-foot"><button className="button solid" onClick={()=>dismiss()}>Done</button></div>
 </>}</Dialog>
}

export function Disconnect({close}){
 const {inbox,peer,outgoing,incoming}=useSession()
 const unsaved=unsavedIn(inbox)
 const files=unsaved.filter(item=>item.blob)
 const moving=!!(outgoing||incoming?.accepted)
 const saveAll=async()=>{if(await save(files))session.markSaved(files.map(item=>item.id))}
 return <Dialog title={`Disconnect from ${peer||'this device'}?`} close={close}>{dismiss=><>
  <p>{moving&&'The transfer in progress will stop. '}{unsaved.length>0?`${unsaved.length===1?'1 item isn’t':unsaved.length+' items aren’t'} saved or copied yet, and disconnecting removes ${unsaved.length===1?'it':'them'}.`:!moving&&'You can pair again with a new code.'}</p>
  {files.length>0&&<button className="button" onClick={saveAll}><Download/>{files.length===1?'Save the file first':`Save ${files.length} files first`}</button>}
  <div className="dialog-actions"><button className="button" data-first onClick={()=>dismiss()}>Stay connected</button><button className="button solid" onClick={()=>dismiss(session.disconnect)}>Disconnect</button></div>
 </>}</Dialog>
}
