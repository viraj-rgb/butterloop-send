import test from 'node:test'
import assert from 'node:assert/strict'
import {DatabaseSync} from 'node:sqlite'
import {readFileSync} from 'node:fs'
import {signal} from '../worker/pairing.js'
import api from '../worker/api.js'
const database=()=>{
 const sql=new DatabaseSync(':memory:')
 sql.exec(readFileSync('drizzle/0000_pair.sql','utf8'))
 const db={prepare(query){return{bind(...p){const stmt=sql.prepare(query);return{first:()=>stmt.get(...p),run:()=>stmt.run(...p)}}}},batch:qs=>qs.map(q=>q.run())}
 const call=async(action,data={},site='same-origin')=>{
   const res=await signal(new Request('https://local/api/pair',{method:'POST',headers:{'Content-Type':'application/json','Sec-Fetch-Site':site},body:JSON.stringify({...data,action})}),db)
   return {...await res.json(),status:res.status}
 }
 return {sql,call}
}
const offer='v=0\r\nm=application test\r\na=fingerprint:sha-256 AA\r\n'
test('one guest per code, only paired roles can exchange descriptions',async()=>{
 const {call}=database()
 const {code,key}=await call('create')
 assert.match(code,/^[1-9][0-9]{5}$/)
 assert.equal((await call('poll',{code,key})).sdp,null)
 const guest=await call('join',{code,sdp:offer})
 assert.equal(guest.status,200)
 assert.equal((await call('join',{code,sdp:offer})).status,410)
 assert.equal((await call('poll',{code,key:crypto.randomUUID()})).status,410)
 assert.equal((await call('poll',{code,key})).sdp,offer)
 assert.equal((await call('answer',{code,key:guest.key,sdp:offer})).status,410)
 const answer=offer.replace('AA','BB')
 assert.equal((await call('answer',{code,key,sdp:answer})).status,200)
 assert.equal((await call('poll',{code,key:guest.key})).sdp,answer)
 await call('close',{code,key})
 assert.equal((await call('poll',{code,key:guest.key})).status,410)
})
test('invalid, expired and cross-site requests never get a room',async()=>{
 const {call,sql}=database()
 const {code,key}=await call('create')
 assert.equal((await call('create',{},'cross-site')).status,403)
 assert.equal((await call('join',{code,sdp:'invalid'})).status,400)
 sql.exec('UPDATE rooms SET expires=0')
 assert.equal((await call('join',{code,sdp:offer})).status,410)
 assert.equal((await call('poll',{code,key})).status,410)
 await call('create')
 assert.equal(sql.prepare('SELECT count(*) AS n FROM rooms').get().n,1)
})
test('attempts are capped even for incorrect codes',async()=>{
 const {call}=database()
 let res
 for(let i=0;i<26;i++)res=await call('join',{code:'100000',sdp:offer})
 assert.equal(res.status,429)
})
test('the hosted service only answers its own site and limits each visitor separately',async()=>{
 const {sql}=database()
 const db={prepare(query){return{bind(...p){const stmt=sql.prepare(query);return{first:()=>stmt.get(...p),run:()=>stmt.run(...p)}}}},batch:qs=>qs.map(q=>q.run())}
 const ask=async(headers,env={DB:db,PROXY_KEY:'shared'},path='/api/pair')=>(await api.fetch(new Request('https://api.test'+path,{method:'POST',headers:{'Content-Type':'application/json',...headers},body:JSON.stringify({action:'join',code:'100000',sdp:offer})}),env)).status
 const from=address=>({'x-butterloop-proxy':'shared','x-vercel-forwarded-for':address,'x-real-ip':'192.0.2.'+Math.floor(Math.random()*250)})
 assert.equal(await ask({'x-vercel-forwarded-for':'198.51.100.1'}),403)
 assert.equal(await ask({'x-butterloop-proxy':'guess'}),403)
 assert.equal(await ask({'x-butterloop-proxy':''},{DB:db}),403)
 assert.equal(await ask(from('198.51.100.1'),undefined,'/other'),404)
 let last
 for(let i=0;i<13;i++)last=await ask(from('198.51.100.1'))
 assert.equal(last,429)
 assert.equal(await ask(from('198.51.100.2')),410)
})
