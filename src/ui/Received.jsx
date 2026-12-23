import {Fragment,useEffect,useRef,useState} from 'react'
import {ArrowUpRight,Check,Download,ShieldCheck,Trash2} from 'lucide-react'
import {session,useSession} from '../store.js'
import {canPreview,count,linkIn,linkParts,mimeOf,since,sizeOf} from '../lib/files.js'
import {useNow} from '../lib/hooks.js'
import {save} from '../lib/save.js'
import {fmt} from '../session.js'
import {cn,CopyButton,Dot,FileName,Tile} from './Bits.jsx'
import {Meter,Pace} from './Composer.jsx'
import {Dialog} from './Dialog.jsx'
import {Letterbox} from './Drawings.jsx'

const NAMES_SHOWN=3
const LONG_TEXT=260

export const unsavedIn=inbox=>inbox.filter(item=>!item.saved)
const saveItems=async items=>{if(await save(items))session.markSaved(items.map(item=>item.id))}

function SaveButton({item}){
 return <button className={cn('button',item.saved&&'is-done')} onClick={()=>saveItems([item])} aria-label={(item.saved?'Saved. Save again: ':'Save ')+item.name}>{item.saved?<Check/>:<Download/>}{item.saved?'Saved':'Save'}</button>
}

function Offer({task,peer}){
 const {files,total,blocked,cap,disk}=task
 const extra=files.length-NAMES_SHOWN
 return <div className="offer">
  <h3>{peer} wants to send {files.length===1?'a file':count(files.length)}</h3>
  <ul>{files.slice(0,NAMES_SHOWN).map((file,i)=><li key={i}><Tile name={file.name}/><FileName name={file.name}/><small>{fmt(file.size)}</small></li>)}</ul>
  {extra>0&&<p>and {extra} more, {fmt(total)} in total</p>}
  {blocked&&<p className="problem">{total>cap?`This browser can take ${fmt(cap)} at once. Decline, and ask for fewer files at a time.`:'Not enough room. Save what you have, then clear it to accept.'}</p>}
  <div className="offer-actions"><button className="button" onClick={session.decline}>Decline</button>{!blocked&&<button className="button send" onClick={session.accept}>{disk?'Choose where to save':'Accept'}</button>}</div>
 </div>
}

function Arriving({task,peer}){
 const {files,index,done,total}=task
 return <div className="offer">
  <div className="offer-head"><h3>{done===total?'Checking the last file':'Receiving from '+peer}</h3><button className="text-button" onClick={session.decline}>Stop</button></div>
  <Meter done={done} total={total} label={'Receiving from '+peer}/>
  <p className="arriving-name"><FileName name={files[index]?.name||''}/></p>
  <p>{files.length>1&&<>{index+1} of {files.length}<Dot/></>}<Pace task={task}/></p>
 </div>
}

function TextItem({item,now}){
 const [open,setOpen]=useState(false)
 const link=linkIn(item.text)
 const long=item.text.length>LONG_TEXT||item.text.split('\n').length>6
 const done=()=>session.markSaved([item.id])
 return <li className="item is-text">
  <div className="item-row"><Tile kind="text"/><div className="file-text"><strong>{link?'Link':'Text'} from {item.from||'the other device'}</strong><small>{since(item.at,now)}</small></div>
   <CopyButton value={item.text} onCopied={done}/></div>
  <div className="bubble"><p className={cn(long&&!open&&'is-clamped')}>{link?linkParts(item.text).map((part,i)=><Fragment key={i}>{part}<wbr/></Fragment>):item.text}</p>
   {long&&<button className="text-button" onClick={()=>setOpen(!open)} aria-expanded={open}>{open?'Show less':'Show all'}</button>}
   {link&&<a className="text-button" href={link} target="_blank" rel="noopener noreferrer" onClick={done}>Open link<ArrowUpRight/></a>}</div>
 </li>
}

function FileItem({item,open}){
 return <li className="item"><div className="item-row">
  <button className="item-open" onClick={open} aria-label={'Details for '+item.name}><Tile name={item.name} source={item.blob}/>
   <span className="file-text"><FileName name={item.name}/><small>{fmt(item.size)}<Dot/>{item.disk?'Saved to disk':'Verified'}</small></span></button>
  {item.disk?<span className="on-disk"><Check/>Saved</span>:<SaveButton item={item}/>}
 </div></li>
}

function Preview({item}){
 const [url,setUrl]=useState('')
 const [failed,setFailed]=useState(false)
 useEffect(()=>{
  const next=URL.createObjectURL(new Blob([item.blob],{type:mimeOf(item.name)}))
  setUrl(next)
  return()=>URL.revokeObjectURL(next)
 },[item.blob,item.name])
 return failed||!url?null:<img className="preview" src={url} alt={item.name} onError={()=>setFailed(true)}/>
}

function Details({item,close}){
 return <Dialog title="Received file" close={close}>{dismiss=><>
  {item.blob&&canPreview(item)&&<Preview item={item}/>}
  <div className="details"><strong>{item.name}</strong><p>{fmt(item.size)}. The checksum matches the original.</p></div>
  <div className="dialog-actions"><button className="button" onClick={()=>dismiss(()=>session.remove(item.id))}><Trash2/>Remove</button>{item.blob&&<SaveButton item={item}/>}</div>
 </>}</Dialog>
}

function Clear({inbox}){
 const [asking,setAsking]=useState(false)
 const unsaved=unsavedIn(inbox).length
 const clear=()=>{session.clear();setAsking(false)}
 if(!asking)return <div className="received-foot"><p className="assurance"><ShieldCheck/>Files and text stay on your devices.</p>{inbox.length>0&&<button className="text-button" onClick={()=>unsaved?setAsking(true):clear()}>Clear</button>}</div>
 return <div className="received-foot is-asking" role="alert"><p>{unsaved===1?'1 item isn’t saved yet.':unsaved+' items aren’t saved yet.'}</p><button className="text-button" onClick={()=>setAsking(false)}>Keep</button><button className="text-button is-danger" onClick={clear}>Clear anyway</button></div>
}

export function Received({bare=false}){
 const {inbox,incoming,peer,phase}=useSession()
 const now=useNow(30000)
 const [detail,setDetail]=useState(null)
 const from=peer||'The other device'
 const waiting=unsavedIn(inbox).filter(item=>item.blob)
 const list=useRef(null)
 // The question sits at the top, so bring it into view if the list was scrolled.
 useEffect(()=>{if(incoming)list.current.scrollTo({top:0})},[!incoming])
 return <div className="received">
  {!bare&&<div className="card-head"><h2>Received</h2><span className="meta">This session</span></div>}
  <div className="received-list" ref={list}>
  {incoming&&(incoming.accepted?<Arriving task={incoming} peer={from}/>:<Offer task={incoming} peer={from}/>)}
  {waiting.length>1&&<div className="save-all"><span>{count(waiting.length)} to save, {fmt(sizeOf(waiting))}</span><button className="button solid" onClick={()=>saveItems(waiting)}><Download/>Save all</button></div>}
  {inbox.length?<ul className="items">{inbox.map(item=>item.kind==='text'?<TextItem key={item.id} item={item} now={now}/>:<FileItem key={item.id} item={item} open={()=>setDetail(item.id)}/>)}</ul>
   :!incoming&&<div className="empty"><Letterbox/><h3>Nothing yet</h3><p>{phase==='connected'?`Anything the ${from} sends lands here.`:'Connect a device to receive files.'}</p></div>}
  </div>
  {(!incoming||incoming.accepted||incoming.blocked)&&<Clear inbox={inbox}/>}
  {detail&&inbox.some(item=>item.id===detail)&&<Details item={inbox.find(item=>item.id===detail)} close={()=>setDetail(null)}/>}
 </div>
}
