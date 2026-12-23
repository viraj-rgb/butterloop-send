import {useEffect,useRef,useState} from 'react'
import {Check,Copy,File,FileArchive,FileText,Image,Laptop,Music2,Smartphone,Tablet,Type,Video} from 'lucide-react'
import {canPreview,kindOf,mimeOf,splitName} from '../lib/files.js'
import {session} from '../store.js'

export const cn=(...names)=>names.filter(Boolean).join(' ')
export const Dot=()=><span className="dot"> · </span>

export function DeviceIcon({name}){
 if(/Phone|Android/.test(name))return <Smartphone/>
 return name==='iPad'?<Tablet/>:<Laptop/>
}

const ICONS={image:Image,video:Video,audio:Music2,archive:FileArchive,doc:FileText,file:File,text:Type}

// Shows the picture itself when the browser can decode it, otherwise an icon for the file kind.
export function Tile({kind,name='',source}){
 const type=kind||kindOf(name)
 const [url,setUrl]=useState('')
 const showable=!!source&&canPreview({name,size:source.size})
 useEffect(()=>{
  if(!showable)return
  const next=URL.createObjectURL(new Blob([source],{type:mimeOf(name)}))
  setUrl(next)
  return()=>{URL.revokeObjectURL(next);setUrl('')}
 },[source,showable])
 const Icon=ICONS[type]
 return <span className={'tile tile-'+type}><Icon/>{url&&<img src={url} alt="" loading="lazy" decoding="async" draggable="false" onError={()=>setUrl('')}/>}</span>
}

// The extension stays readable when a long name has to be shortened.
export function FileName({name}){
 const [start,end]=splitName(name)
 return <strong className="file-name" title={name}><span>{start}</span>{end&&<span>{end}</span>}</strong>
}

const COPIED_MS=1800
export function CopyButton({value,label='Copy',compact=false,className,onCopied}){
 const [copied,setCopied]=useState(false)
 const timer=useRef(0)
 useEffect(()=>()=>clearTimeout(timer.current),[])
 const copy=async()=>{
  try{await navigator.clipboard.writeText(value)}
  catch{session.notice('Copying is blocked here. Select it and copy by hand.');return}
  setCopied(true)
  onCopied?.()
  clearTimeout(timer.current)
  timer.current=setTimeout(()=>setCopied(false),COPIED_MS)
 }
 return <button className={cn(compact?'icon-button':'button',copied&&'is-done',className)} onClick={copy} aria-label={compact?(copied?'Copied':label):undefined} title={compact?label:undefined}>
  {copied?<Check/>:<Copy/>}{!compact&&(copied?'Copied':'Copy')}
 </button>
}
