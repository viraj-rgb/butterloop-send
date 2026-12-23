// Design preview: the real interface with a pretend session, so any screen can be opened directly.
// Run npm run scenes, then open http://127.0.0.1:4195/?scene=connected (add &theme=dark for dark).
import http from 'node:http'
import {readFile,readdir,stat} from 'node:fs/promises'
import {extname} from 'node:path'
import {build} from 'esbuild'

const PORT=Number(process.env.PORT||4195)
const TYPES={'.svg':'image/svg+xml','.woff2':'font/woff2','.js':'application/javascript','.css':'text/css','.html':'text/html'}
const STORE='scripts/scenes-store.txt'
const mock={name:'scenes',setup(b){b.onLoad({filter:/src[\\/]store\.js$/},async()=>({contents:await readFile(STORE,'utf8'),loader:'js',resolveDir:process.cwd()+'/src'}))}}

// Rebuild only after a source file changes, so many tabs can load at once.
const cache=new Map()
async function bundle(path){
 const files=(await readdir('src',{recursive:true})).map(name=>'src/'+name).concat(STORE)
 const stamp=Math.max(...(await Promise.all(files.map(file=>stat(file)))).map(s=>s.mtimeMs))
 if(cache.get(path)?.stamp!==stamp)cache.set(path,{stamp,body:compile(path)})
 return cache.get(path).body
}
async function compile(path){
 const css=path==='/screen.css'
 const result=await build({entryPoints:[css?'src/styles/screen.css':'src/main.jsx'],bundle:true,write:false,jsx:'automatic',format:css?undefined:'esm',external:['/*.woff2'],plugins:css?[]:[mock],define:{'process.env.NODE_ENV':'"production"'}})
 return result.outputFiles[0].contents
}
http.createServer(async(req,res)=>{
 const path=new URL(req.url,'http://localhost').pathname
 try{
  const body=path==='/app.js'||path==='/screen.css'?await bundle(path):path==='/'?await readFile('public/index.html'):/^\/[\w-]+\.\w+$/.test(path)?await readFile('public'+path):null
  if(!body){res.writeHead(404);res.end();return}
  res.writeHead(200,{'content-type':TYPES[path==='/'?'.html':extname(path)]||'application/octet-stream','cache-control':'no-store'})
  res.end(body)
 }catch(error){console.error(error.message);res.writeHead(500);res.end(error.message)}
}).listen(PORT,'127.0.0.1',()=>console.log('Scenes: http://127.0.0.1:'+PORT+'/?scene=connected'))
