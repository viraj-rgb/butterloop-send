// Make an offline UI review. Only the transport and the wording about it differ from the hosted app.
import {readFile,writeFile,mkdir} from 'node:fs/promises'
import {build} from 'esbuild'

const [html,theme,transport,copy]=await Promise.all(['public/index.html','public/theme.js','scripts/review-transport.txt','scripts/review-copy.txt'].map(path=>readFile(path,'utf8')))
const store=`import {useSyncExternalStore} from 'react'
import {Session} from './session.js'
${transport}
export const session=s
export const useSession=()=>useSyncExternalStore(session.subscribe,session.snapshot)`
const offline={name:'offline',setup(b){
 b.onLoad({filter:/src[\\/]store\.js$/},()=>({contents:store,loader:'js',resolveDir:process.cwd()+'/src'}))
 b.onLoad({filter:/src[\\/]copy\.js$/},()=>({contents:copy,loader:'js'}))
}}
const app=await build({entryPoints:['src/main.jsx'],platform:'browser',bundle:true,jsx:'automatic',format:'iife',write:false,minify:true,plugins:[offline],define:{'process.env.NODE_ENV':'"production"'}})
const styles=await build({entryPoints:['src/styles/screen.css'],bundle:true,write:false,minify:true,external:['/*.woff2']})
const inline=code=>'<script>'+code.replace(/<\/script/gi,'<\\/script')+'</script>'

// Every replacement must find its target, so a change to index.html cannot silently produce a broken preview.
function swap(page,from,to){
 if(!page.includes(from))throw Error('index.html no longer contains '+from)
 return page.replace(from,()=>to)
}
let page=html.replace(/<link rel="preload"[^>]*>\n/g,'')
page=swap(page,'<link rel="stylesheet" href="/screen.css">','<style>'+styles.outputFiles[0].text+'</style>')
page=swap(page,'<script src="/theme.js"></script>',inline(theme))
page=swap(page,'<script type="module" src="/app.js"></script>',inline(app.outputFiles[0].text))
for(const [name,mime] of Object.entries({'loop.svg':'image/svg+xml','geist.woff2':'font/woff2','display.woff2':'font/woff2','serif.woff2':'font/woff2'})){
 page=page.replaceAll('/'+name,'data:'+mime+';base64,'+(await readFile('public/'+name)).toString('base64'))
}
const output='<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Butterloop Send | Offline review</title>'+`
<style>*{box-sizing:border-box}body{margin:0;background:#f1efe7;font:14px system-ui}header{padding:8px 16px;background:#21211d;color:#fcfbf6;display:flex;align-items:center;justify-content:center;gap:1.1rem;min-height:54px}header span{color:#c9c6b9}button{min-height:38px;padding:8px 14px;border:none;border-radius:10px;background:#ffda52;color:#21211d;cursor:pointer;font:600 14px system-ui}main{display:flex;gap:2px;height:calc(100dvh - 54px)}iframe{flex:1;width:100%;height:100%;border:0;min-width:0;background:#f1efe7}iframe+iframe{flex:none;width:clamp(375px,33vw,520px)}@media(max-width:1050px){main.double iframe{flex:1}}@media(max-width:780px){header{gap:8px;padding:6px}header span{display:none}main.double{display:block;height:auto}main.double iframe{height:90dvh;width:100%}}</style></head><body>
<header><b>Offline preview</b><span id="desc">Test a transfer between two views on this screen.</span><button id="toggle">Open second view</button></header>
<main></main><script>
const html=new TextDecoder().decode(Uint8Array.from(atob('${Buffer.from(page).toString('base64')}'),c=>c.charCodeAt(0)))
const main=document.querySelector('main')
const toggle=document.querySelector('#toggle')
const desc=document.querySelector('#desc')
window.sessions=new Map()
function add(name){const f=document.createElement('iframe');f.name=name;f.title=name;f.srcdoc=html;main.append(f)}
window.showPeer=()=>{if(main.children.length===1){add('Second view');main.classList.add('double');toggle.textContent='Close second view';desc.textContent='Enter the first view’s code in the second view, then confirm both.'}}
toggle.onclick=()=>{if(main.children.length===1)showPeer();else{const w=main.lastChild.contentWindow;const entry=sessions.get(w);entry?.s.say({op:'bye'});entry?.s.stop();sessions.delete(w);main.lastChild.remove();main.classList.remove('double');toggle.textContent='Open second view';desc.textContent='Test a transfer between two views on this screen.'}}
add('First view')
</script></body></html>`
await mkdir('outputs',{recursive:true})
await writeFile('outputs/Butterloop-Send.html',output)
console.log('Built outputs/Butterloop-Send.html')
