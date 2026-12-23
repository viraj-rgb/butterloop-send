import {useLayoutEffect,useRef,useId} from 'react'
import {X} from 'lucide-react'

const EXIT_MS=170
const DISMISS_DISTANCE=110
const DISMISS_SPEED=.5

// A native modal dialog. On narrow screens the stylesheet turns it into a bottom sheet that can be flicked away.
// children may be a function that receives dismiss(after), which plays the exit before calling after().
export function Dialog({title,close,children,wide=false,aside}){
 const ref=useRef(null),drag=useRef(null),closing=useRef(false)
 const titleId=useId()
 useLayoutEffect(()=>{
  const el=ref.current
  // Hiding the page scrollbar would nudge everything sideways, so its width is kept as padding.
  if(!document.querySelector('dialog[open]'))document.documentElement.style.setProperty('--scrollbar',innerWidth-document.documentElement.clientWidth+'px')
  el.showModal()
  const first=el.querySelector('[data-first]')||el.querySelector('h2')
  first.focus()
  return()=>el.close()
 },[])
 const dismiss=after=>{
  if(closing.current)return
  closing.current=true
  ref.current.dataset.closing=''
  setTimeout(()=>{close();if(typeof after==='function')after()},EXIT_MS)
 }
 const isSheet=()=>getComputedStyle(ref.current).getPropertyValue('--sheet').trim()==='1'
 const grab=e=>{
  if(drag.current||!e.isPrimary||e.target.closest('button')||!isSheet())return
  drag.current={y:e.clientY,at:performance.now(),by:0}
  e.currentTarget.setPointerCapture(e.pointerId)
  ref.current.dataset.dragging=''
 }
 const move=e=>{
  if(!drag.current)return
  const by=e.clientY-drag.current.y
  drag.current.by=by
  ref.current.style.transform=`translateY(${by>0?by:by/6}px)`
 }
 const release=()=>{
  if(!drag.current)return
  const {by,at}=drag.current
  drag.current=null
  delete ref.current.dataset.dragging
  if(by>DISMISS_DISTANCE||(by>20&&by/(performance.now()-at)>DISMISS_SPEED)){dismiss()}
  ref.current.style.transform=''
 }
 return <dialog ref={ref} className={wide?'wide':undefined} aria-labelledby={titleId}
  onCancel={e=>{if(e.target!==ref.current)return;e.preventDefault();dismiss()}} onClick={e=>{if(e.target===ref.current)dismiss()}}>
  <div className="dialog-body">
   <div className="dialog-head" onPointerDown={grab} onPointerMove={move} onPointerUp={release} onPointerCancel={release}>
    <h2 id={titleId} tabIndex="-1" data-focus>{title}</h2>{aside}
    <button className="icon-button" onClick={()=>dismiss()} aria-label="Close"><X/></button>
   </div>
   {typeof children==='function'?children(dismiss):children}
  </div>
 </dialog>
}
