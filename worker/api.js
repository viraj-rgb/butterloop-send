// The hosted pairing service. The page itself is static and sits on another host, which forwards /api/pair here.
// PROXY_KEY proves a request came through that host, so the visitor address it reports can be trusted for rate limits.
import {signal} from './pairing.js'
import {relayFrom} from './relay.js'

const refuse=(error,status)=>Response.json({error},{status,headers:{'Cache-Control':'no-store'}})

async function same(a,b){
 const [x,y]=await Promise.all([a,b].map(async text=>new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(text)))))
 return x.reduce((difference,byte,i)=>difference|(byte^y[i]),0)===0
}

// Vercel sets this itself and drops any value a visitor sends. x-real-ip is no use here: Cloudflare replaces it with
// the address of the Vercel server, which would put unrelated visitors under one limit.
const VISITOR='x-vercel-forwarded-for'

export default {
 async fetch(request,env){
  if(new URL(request.url).pathname!=='/api/pair')return new Response('Not found',{status:404})
  if(!env.PROXY_KEY||!await same(request.headers.get('x-butterloop-proxy')||'',env.PROXY_KEY))return refuse('Open send.butterloop.com to pair your devices.',403)
  try{return await signal(request,env.DB,request.headers.get(VISITOR)||'',relayFrom(env))}
  catch(error){
   console.error(error)
   return refuse('Pairing is temporarily unavailable. Please retry later.',503)
  }
 }
}
