import {useRef,useState} from 'react'
import {digitsFrom} from '../lib/files.js'

export const CODE_LENGTH=6

// One real input sits over six drawn cells, so paste, autofill, backspace and screen readers behave normally.
export function CodeInput({id,value,onChange,onComplete,invalid,describedBy}){
 const input=useRef(null)
 const [focused,setFocused]=useState(false)
 const change=e=>{
  const next=digitsFrom(e.target.value)
  onChange(next)
  if(next.length===CODE_LENGTH&&value.length<CODE_LENGTH)onComplete(next)
 }
 // The cells only show a caret at the end, so keep the real one there too.
 const pinCaret=()=>{const el=input.current;if(el.selectionStart===el.selectionEnd&&el.selectionEnd!==el.value.length)el.setSelectionRange(el.value.length,el.value.length)}
 return <div className="code-input" data-focused={focused||undefined} data-invalid={invalid||undefined}>
  <div className="cells" aria-hidden="true">{Array.from({length:CODE_LENGTH},(_,i)=><span key={i} data-active={focused&&i===Math.min(value.length,CODE_LENGTH-1)||undefined} data-filled={i<value.length||undefined}>{value[i]||''}</span>)}</div>
  <input ref={input} id={id} type="text" inputMode="numeric" autoComplete="off" autoCorrect="off" spellCheck="false" enterKeyHint="go" value={value}
   aria-invalid={invalid||undefined} aria-describedby={describedBy} onChange={change} onSelect={pinCaret} onFocus={()=>setFocused(true)} onBlur={()=>setFocused(false)}/>
 </div>
}
