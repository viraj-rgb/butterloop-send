import {useEffect,useState,useSyncExternalStore} from 'react'

export function useMedia(query){
 return useSyncExternalStore(
  notify=>{const list=matchMedia(query);list.addEventListener('change',notify);return()=>list.removeEventListener('change',notify)},
  ()=>matchMedia(query).matches
 )
}

export function useNow(interval){
 const [now,setNow]=useState(Date.now)
 useEffect(()=>{const timer=setInterval(()=>setNow(Date.now()),interval);return()=>clearInterval(timer)},[interval])
 return now
}

export function useTitle(title){
 useEffect(()=>{document.title=title},[title])
}

// A phone that dims mid-transfer drops the connection, so hold the screen on while bytes are moving.
export function useWakeLock(active){
 useEffect(()=>{
  if(!active||!navigator.wakeLock)return
  let lock,ended=false
  const hold=async()=>{
   if(document.hidden)return
   try{lock=await navigator.wakeLock.request('screen');if(ended)lock.release()}catch{/* Low battery or denied: the transfer still runs. */}
  }
  hold()
  document.addEventListener('visibilitychange',hold)
  return()=>{ended=true;document.removeEventListener('visibilitychange',hold);lock?.release().catch(()=>{})}
 },[active])
}

export function useWarnBeforeLeaving(active){
 useEffect(()=>{
  if(!active)return
  const warn=event=>{event.preventDefault();event.returnValue=true}
  window.addEventListener('beforeunload',warn)
  return()=>window.removeEventListener('beforeunload',warn)
 },[active])
}
