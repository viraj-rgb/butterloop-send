import {build} from 'esbuild'
import {existsSync} from 'node:fs'
import {mkdir,readFile,writeFile,copyFile,readdir} from 'node:fs/promises'
const assets={}
for(const f of await readdir('public')){
 const mime={woff2:'font/woff2',css:'text/css',svg:'image/svg+xml',html:'text/html',txt:'text/plain',js:'application/javascript',png:'image/png',xml:'application/xml'}[f.split('.').pop()]
 assets[f==='index.html'?'/':'/'+f]=[mime+(mime.startsWith('text/')?'; charset=utf-8':''),(await readFile('public/'+f)).toString('base64')]
}
const result=await build({entryPoints:['src/main.jsx'],jsx:'automatic',bundle:true,write:false,minify:true,define:{'process.env.NODE_ENV':'"production"'},target:['es2021','safari16'],format:'esm'})
assets['/app.js']=['application/javascript; charset=utf-8',Buffer.from(result.outputFiles[0].contents).toString('base64')]
const styles=await build({entryPoints:['src/styles/screen.css'],bundle:true,write:false,minify:true,external:['/*.woff2'],target:['es2021','safari16']})
assets['/screen.css']=['text/css; charset=utf-8',Buffer.from(styles.outputFiles[0].contents).toString('base64')]
// Only present in the original workspace. A fresh clone builds without it.
if(existsSync('.openai/hosting.json')){
 await mkdir('dist/.openai',{recursive:true})
 await copyFile('.openai/hosting.json','dist/.openai/hosting.json')
}
await build({entryPoints:['worker/index.js'],format:'esm',platform:'browser',bundle:true,outfile:'dist/server/index.js',plugins:[{name:'bundle',setup(b){
 b.onResolve({filter:/^butterloop:assets$/},args=>({path:args.path,namespace:'bundle'}))
 b.onLoad({filter:/.*/,namespace:'bundle'},()=>({contents:JSON.stringify(assets),loader:'json'}))
}}]})
console.log('Built Butterloop Send')
