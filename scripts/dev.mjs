import {DatabaseSync} from 'node:sqlite'
import http from 'node:http'
import fs from 'node:fs'
const conn=new DatabaseSync(':memory:')
conn.exec(fs.readFileSync('drizzle/0000_pair.sql','utf8'))
const DB={prepare(sql){return {bind(...p){const query=conn.prepare(sql);return {run:()=>query.run(...p),first:()=>query.get(...p)}}}},async batch(a){return a.map(s=>s.run())}}
let stamp,worker
http.createServer(async (req,res)=>{
 try{
 const url='http://127.0.0.1:'+port+req.url
 const incoming=[]
 for await(const c of req)incoming.push(c)
 const request=new Request(url,{method:req.method,headers:req.headers,body:incoming.length?Buffer.concat(incoming):undefined})
 const rev=fs.statSync('dist/server/index.js').mtimeMs
 if(rev!==stamp){worker=(await import('../dist/server/index.js?rev='+rev)).default;stamp=rev}
 const response=await worker.fetch(request,{DB})
 res.writeHead(response.status,Object.fromEntries(response.headers));res.end(Buffer.from(await response.arrayBuffer()))
 }catch(e){console.error(e);res.writeHead(500);res.end()}
}).listen(Number(process.env.PORT||4189),'127.0.0.1',()=>console.log('Local: http://127.0.0.1:'+port))
const port=Number(process.env.PORT||4189)
