// A room can be claimed only once. Possession of a code does not authorize a transfer.
const reply=(value,status=200)=>Response.json(value,{status,headers:{'Cache-Control':'no-store','X-Content-Type-Options':'nosniff'}})
const fail=(error,status=400)=>reply({error},status)
const gone=()=>fail('That code didn’t work. Check the other device.',410)
const randomCode=()=>String(100000+Math.floor(crypto.getRandomValues(new Uint32Array(1))[0]/4294967296*900000))
const DAY=86400000,RELAYS_PER_DAY=4000
const digest=async input=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(input))),x=>x.toString(16).padStart(2,'0')).join('')
// address identifies the visitor for rate limits when a trusted host forwards the request.
// relay returns the servers a blocked network needs, or null. Pairing never depends on it.
export async function signal(req,db,address='',relay=async()=>null){
 if(req.method!=='POST'||!req.headers.get('content-type')?.startsWith('application/json')||req.headers.get('sec-fetch-site')==='cross-site') return fail('Invalid request.',403)
 if(!db)return fail('Pairing is not available right now. Try again later.',503)
 const length=Number(req.headers.get('content-length'))
 if(length>24000)return fail('Request too large.',413)
 const raw=await req.text()
 if(raw.length>24000)return fail('Request too large.',413)
 let body
 try{body=JSON.parse(raw)}catch{return fail('Invalid request.')}
 const {action,code,key,sdp}=body||{}
 const now=Date.now()
 const run=(sql,...p)=>db.prepare(sql).bind(...p)
 if(!['create','relay','join','poll','answer','close'].includes(action))return fail('Unknown request.')
 if(action!=='create'&&(typeof code!=='string'||!/^[1-9]\d{5}$/.test(code))) return gone()
 if(['create','relay','join'].includes(action)){
   const bucket=Math.floor(now/60000)
   const id=await digest([bucket,action,address||req.headers.get('cf-connecting-ip')||'local'].join('/'))
   const limit=await run('INSERT INTO attempts(bucket,count,until_time) VALUES (?,1,?) ON CONFLICT(bucket) DO UPDATE SET count=count+1 RETURNING count',id,now+120000).first()
   if(limit.count>(action==='create'?40:12))return fail('Too many pairing attempts. Try again in a minute.',429)
 }
 // A day's ceiling, so nobody can run up the relay bill by opening rooms in a loop.
 const servers=async()=>{
   try{
     const today=await run('INSERT INTO attempts(bucket,count,until_time) VALUES (?,1,?) ON CONFLICT(bucket) DO UPDATE SET count=count+1 RETURNING count','relay/'+Math.floor(now/DAY),now+DAY).first()
     return today.count>RELAYS_PER_DAY?null:await relay()
   }catch(error){console.error(error);return null}
 }
 if(action==='relay'){
   const open=await run('SELECT code FROM rooms WHERE code=? AND guest IS NULL AND expires>?',code,now).first()
   return open?reply({servers:await servers()}):gone()
 }
 if(action==='create'){
   await db.batch([run('DELETE FROM rooms WHERE expires <= ?',now),run('DELETE FROM attempts WHERE until_time <= ?',now)])
   const owner=crypto.randomUUID()
   const proof=await digest(owner)
   for(let n=0;n<7;n++){
     const next=randomCode()
     const created=await run('INSERT OR IGNORE INTO rooms(code,owner,expires) VALUES(?,?,?) RETURNING code',next,proof,now+300000).first()
     if(created)return reply({code:next,key:owner,ttl:300})
   }
   return fail('Please refresh for a new pairing code.',503)
 }
 if(['join','answer'].includes(action)&&(typeof sdp!=='string'||!sdp.startsWith('v=0')||!sdp.includes('m=application')||!sdp.includes('a=fingerprint:sha-256 ')||sdp.length>20000))return fail('Your browser could not prepare a direct connection.')
 if(action==='join'){
   const guest=crypto.randomUUID()
   const ok=await run('UPDATE rooms SET guest=?,offer=?,expires=? WHERE code=? AND guest IS NULL AND expires>? RETURNING code',await digest(guest),sdp,now+45000,code,now).first()
   return ok?reply({key:guest}):gone()
 }
 if(typeof key!=='string'||key.length!==36)return gone()
 const proof=await digest(key)
 if(action==='close'){
   await run('DELETE FROM rooms WHERE code=? AND (owner=? OR guest=?)',code,proof,proof).run()
   return reply({ok:true})
 }
 if(action==='answer'){
   const ok=await run('UPDATE rooms SET answer=?,offer=NULL WHERE code=? AND owner=? AND guest IS NOT NULL AND answer IS NULL AND expires>? RETURNING code',sdp,code,proof,now).first()
   return ok?reply({ok:true}):gone()
 }
 const row=await run('SELECT CASE WHEN owner=? THEN offer ELSE answer END AS sdp, owner=? AND offer IS NOT NULL AS offered FROM rooms WHERE code=? AND (owner=? OR guest=?) AND expires>?',proof,proof,code,proof,proof,now).first()
 if(!row)return gone()
 // The owner needs relay access at the moment an offer arrives.
 return reply(row.offered?{sdp:row.sdp,servers:await servers()}:{sdp:row.sdp})
}
