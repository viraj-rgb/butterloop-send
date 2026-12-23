import {signal} from './pairing.js'
import assets from 'butterloop:assets'
export default {
 async fetch(request,env){
   const path=new URL(request.url).pathname
   if(path==='/api/pair'){
     try{return await signal(request,env.DB)}
     catch{return Response.json({error:'Pairing is temporarily unavailable. Please retry later.'},{status:503,headers:{'Cache-Control':'no-store'}})}
   }
   if(!Object.hasOwn(assets,path))return new Response('Page not found',{status:404})
   const [mime,data]=assets[path]
   return new Response(request.method==='HEAD'?null:Uint8Array.from(atob(data),c=>c.charCodeAt(0)),{headers:{
     'content-type':mime,'cache-control':path==='/'?'no-store':'no-cache','referrer-policy':'no-referrer',
     'x-content-type-options':'nosniff','permissions-policy':'microphone=(), camera=(), geolocation=()',
     'content-security-policy':"default-src 'self'; script-src 'self'; connect-src 'self'; style-src 'self' 'unsafe-inline'; font-src 'self'; img-src 'self' blob: data:; object-src 'none'; base-uri 'none'; form-action 'self'"
   }})
 }
}
