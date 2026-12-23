import {useEffect,useRef} from 'react'
import {useSession} from '../store.js'
import {cn} from './Bits.jsx'

// A manual popover, so messages stay visible above an open dialog.
export function Toast({quiet,action}){
 const {notice,noticeKind}=useSession()
 const ref=useRef(null),last=useRef('')
 if(notice)last.current=notice
 useEffect(()=>{
  const el=ref.current
  if(!notice||!el.showPopover)return
  if(el.matches(':popover-open'))el.hidePopover()
  el.showPopover()
 },[notice])
 const received=noticeKind==='received'
 return <div ref={ref} popover="manual" className={cn('toast',notice&&!(received&&quiet)&&'is-visible')}>
  <span role="status">{notice}</span>{!notice&&<span aria-hidden="true">{last.current}</span>}
  {received&&notice&&action&&<button onClick={action}>View</button>}
 </div>
}
