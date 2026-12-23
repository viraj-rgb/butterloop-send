import test from 'node:test'
import assert from 'node:assert/strict'
import {DatabaseSync} from 'node:sqlite'
import {readFileSync} from 'node:fs'
import {signal} from '../worker/pairing.js'
import {relayFrom} from '../worker/relay.js'
const offer='v=0\r\nm=application test\r\na=fingerprint:sha-256 AA\r\n'
const SERVERS=[{urls:['turn:relay.test:3478']}]
function service(relay=async()=>SERVERS){
 const sql=new DatabaseSync(':memory:')
 sql.exec(readFileSync('drizzle/0000_pair.sql','utf8'))
 const db={prepare(query){return{bind(...p){const stmt=sql.prepare(query);return{first:()=>stmt.get(...p),run:()=>stmt.run(...p)}}}},batch:qs=>qs.map(q=>q.run())}
 return async(action,data={})=>{
  const res=await signal(new Request('https://local/api/pair',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({...data,action})}),db,'',relay)
  return {...await res.json(),status:res.status}
 }
}
test('relay access needs a code that is open right now',async()=>{
 const call=service()
 const {code,key}=await call('create')
 assert.equal((await call('relay',{code:code==='100000'?'100001':'100000'})).status,410)
 assert.deepEqual((await call('relay',{code})).servers,SERVERS)
 assert.equal((await call('poll',{code,key})).servers,undefined)
 const guest=await call('join',{code,sdp:offer})
 assert.equal((await call('relay',{code})).status,410)
 assert.deepEqual((await call('poll',{code,key})).servers,SERVERS)
 await call('answer',{code,key,sdp:offer})
 assert.equal((await call('poll',{code,key:guest.key})).servers,undefined)
})
test('pairing goes on without a relay when none can be had',async()=>{
 for(const relay of [undefined,async()=>{throw Error('down')}]){
  const call=service(relay??(async()=>null))
  const {code,key}=await call('create')
  assert.deepEqual(await call('relay',{code}),{servers:null,status:200})
  await call('join',{code,sdp:offer})
  assert.equal((await call('poll',{code,key})).sdp,offer)
 }
})
test('asking for relay access is limited like guessing codes',async()=>{
 const call=service()
 let last
 for(let i=0;i<13;i++)last=await call('relay',{code:'100000'})
 assert.equal(last.status,429)
})
test('the relay key stays on the server and only useful addresses are passed on',async()=>{
 let asked
 const answer={iceServers:[{urls:['stun:stun.cloudflare.com:3478']},{urls:['turn:turn.cloudflare.com:3478?transport=udp','turn:turn.cloudflare.com:53?transport=udp','turns:turn.cloudflare.com:443?transport=tcp'],username:'u',credential:'c'}]}
 const relay=relayFrom({TURN_KEY_ID:'id',TURN_KEY_API_TOKEN:'secret'},async(url,options)=>{asked={url,options};return Response.json(answer,{status:201})})
 const servers=await relay()
 assert.match(asked.url,/keys\/id\/credentials/)
 assert.equal(asked.options.headers.Authorization,'Bearer secret')
 assert.deepEqual(servers,[{urls:['turn:turn.cloudflare.com:3478?transport=udp','turns:turn.cloudflare.com:443?transport=tcp'],username:'u',credential:'c'}])
 assert.ok(!JSON.stringify(servers).includes('secret'))
 assert.equal(await relayFrom({})(),null)
})
