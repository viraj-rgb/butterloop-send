import {useEffect,useRef} from 'react'

const LOOP='M21 21C17.4 16.4 14.9 14.6 12 14.6a6.4 6.4 0 0 0 0 12.8C14.9 27.4 17.4 25.6 21 21C24.6 16.4 27.1 14.6 30 14.6a6.4 6.4 0 0 1 0 12.8C27.1 27.4 24.6 25.6 21 21Z'

export function Mark(){
 return <svg className="mark" viewBox="0 0 42 42" aria-hidden="true"><rect width="42" height="42" rx="12.5"/><path d={LOOP} transform="translate(21 21) scale(.89 1.04) translate(-21 -21)"/></svg>
}

// The logo doubles as the loading indicator: a bead of ink runs around the loop.
export function LoopLoader(){
 return <svg className="loop-loader" viewBox="3 11 36 20" aria-hidden="true"><path d={LOOP}/><path className="run" pathLength="100" d={LOOP}/></svg>
}

const spark=(x,y,w,h)=>`M${x} ${y-h}Q${x+w*.16} ${y-h*.16} ${x+w} ${y}Q${x+w*.16} ${y+h*.16} ${x} ${y+h}Q${x-w*.16} ${y+h*.16} ${x-w} ${y}Q${x-w*.16} ${y-h*.16} ${x} ${y-h}Z`

const EYE_REACH=1.7
// Eyes lean toward the pointer. CSS smooths the movement, so this only sets a target.
function useGaze(ref){
 useEffect(()=>{
  if(!matchMedia('(hover:hover) and (pointer:fine) and (prefers-reduced-motion:no-preference)').matches)return
  let frame=0
  const look=event=>{
   if(frame)return
   frame=requestAnimationFrame(()=>{
    frame=0
    const eyes=ref.current
    if(!eyes)return
    const box=eyes.getBoundingClientRect()
    const dx=event.clientX-(box.left+box.width/2),dy=event.clientY-(box.top+box.height/2)
    const reach=Math.min(1,Math.hypot(dx,dy)/160)*EYE_REACH,angle=Math.atan2(dy,dx)
    eyes.style.transform=`translate(${(Math.cos(angle)*reach).toFixed(2)}px,${(Math.sin(angle)*reach).toFixed(2)}px)`
   })
  }
  window.addEventListener('pointermove',look,{passive:true})
  return()=>{window.removeEventListener('pointermove',look);cancelAnimationFrame(frame)}
 },[])
}

const MOUTHS={
 happy:'M73.8 82.6Q79.8 90.4 85.6 81.6',
 done:'M71.8 81.8Q79.9 94.6 87.4 80.4',
 sad:'M74.2 87.6Q79.6 81.2 85.4 86.6',
 wait:'M75.6 85.2Q79.8 87 84 84.4'
}
// mood: happy, open (files hovering above), wait, done, sad
export function Folder({mood='happy'}){
 const eyes=useRef(null)
 useGaze(eyes)
 return <svg className={'folder is-'+mood} viewBox="8 8 142 102" aria-hidden="true">
  <path className="back" d="M34.6 64 31.1 38.6Q30.7 34.9 34.4 34.5L57 32.3Q59.6 32 61.2 34L63.6 36.6 114.6 34.6Q119.4 34.6 120.4 39.2L125.6 66Z"/>
  <g className="photo"><path className="paper" d="M88 62 70.4 30.5 71.6 24.2Q72.8 19.2 77.8 20.2L111.6 28.2Q115.4 29.3 114.5 33L108.6 62Z"/>
   <path className="mint" d="M88 60 74.8 30.2 75.2 28Q75.9 25.4 78.6 25.9L107.6 32.2Q110.2 32.9 109.7 35.4L104.6 60Z"/>
   <path className="pine" d="M84 42.6 90.4 51.4 98 48.2 106 55.6 104.8 62H86Z"/><circle className="sun" cx="98.6" cy="38.4" r="4.1"/></g>
  <g className="note"><path className="paper" d="M44.4 64 38.6 43.2Q37.8 40.8 40.2 39.9L77.2 28.9Q79.7 28.2 80.7 30.6L91 60Z"/><path d="M46.7 47.3 70.4 39.6M48.8 51.8 68.8 45.1M50.6 56.4 67.4 50.6"/></g>
  <g className="front"><path className="flap" d="M29.4 66.1Q28.4 62.2 32.6 61.4L115.2 53.2Q119.6 52.9 120.8 57L128 91.6Q128.6 95 125 95.7L44.6 104.3Q40.2 104.6 38.8 100.8Z"/>
   <g className="eyes" ref={eyes}>{mood==='done'
    ?<path d="M67.2 78.2Q70 74.2 72.8 77.6M83.8 76.6Q86.6 72.6 89.4 76"/>
    :<g className="blink"><circle cx="70" cy="77" r="2.05"/><circle cx="86.7" cy="75.3" r="2.05"/></g>}</g>
   {mood==='open'?<ellipse className="gasp" cx="79.7" cy="86" rx="4.2" ry="5"/>:<path className="mouth" d={MOUTHS[mood]||MOUTHS.happy}/>}</g>
  <g className="sparks"><path className="ink" d={spark(133,28,6,8)}/><path d={spark(143.5,40.5,4.6,5.6)}/><path d={spark(17.5,87,5.2,6.2)}/></g>
 </svg>
}

// A letterbox for the received side. The flag goes up while something is on its way.
export function Letterbox({raised=false}){
 return <svg className={'letterbox'+(raised?' is-raised':'')} viewBox="0 0 96 84" aria-hidden="true">
  <path className="post" d="M43 58h11v22H43z"/>
  <path className="body" d="M27 16H68Q85 16 85 33V56Q85 59 82 59H27Z"/>
  <path className="mouthpiece" d="M10 33Q10 16 27 16T44 33V56Q44 59 41 59H13Q10 59 10 56Z"/>
  <path className="slot" d="M18.5 35.5h17"/>
  <g className="flag"><path d="M64 38V13"/><path className="cloth" d="M64 13h13.5v9.5H64z"/></g>
  <circle className="pin" cx="64" cy="38" r="2.3"/>
 </svg>
}

// Two devices on one string. state: searching, facing, joined, apart
export function Pairing({state='searching'}){
 const faces={
  searching:['M37 34.5h5M52 34.5h5','M172.5 39h4M183.5 39h4'],
  facing:null,joined:null,apart:null
 }[state]
 const smile=state==='apart'
 return <svg className={'pairing-art is-'+state} viewBox="0 0 210 92" aria-hidden="true">
  <path className="string" pathLength="100" d={state==='apart'?'M84 50C95 50 97 36 105 30M127 66C135 62 141 52 157 52':'M84 50C104 50 124 44 124 28C124 15 106 15 106 28C106 46 132 52 157 52'}/>
  {state!=='apart'&&<path className="pulse" pathLength="100" d="M84 50C104 50 124 44 124 28C124 15 106 15 106 28C106 46 132 52 157 52"/>}
  <g className="laptop"><path className="screen" d="M20 15Q20 10 25 10H69Q74 10 74 15V56H20Z"/><path className="base" d="M9 56H85V60Q85 67 78 67H16Q9 67 9 60Z"/>
   {faces?<path className="lids" d={faces[0]}/>:<g className="look-right"><circle cx="40" cy="31" r="2.1"/><circle cx="54" cy="31" r="2.1"/></g>}
   <path className="smile" d={smile?'M43 43.5Q47.5 38.5 52 43.5':faces?'M44.5 41.5h6':'M42 38.5Q47.5 45 53 38.5'}/></g>
  <g className="handset"><rect className="screen" x="157" y="17" width="42" height="66" rx="8"/><path className="ear" d="M174 24h8"/>
   {faces?<path className="lids" d={faces[1]}/>:<g className="look-left"><circle cx="171" cy="43" r="2.1"/><circle cx="183" cy="43" r="2.1"/></g>}
   <path className="smile" d={smile?'M172.5 56.5Q177 51.5 181.5 56.5':faces?'M175 53h5':'M171.5 51.5Q177 58 182.5 51.5'}/></g>
 </svg>
}
