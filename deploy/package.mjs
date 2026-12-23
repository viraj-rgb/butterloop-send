// Puts everything Vercel serves into one folder: the built page and the routing rules.
// Usage: node deploy/package.mjs OUTPUT_FOLDER API_ADDRESS
// Run npm run build first. OUTPUT_FOLDER has to be outside any git repository.
// PROXY_KEY is read from .env.deploy and has to match the secret of the pairing Worker.
import {mkdir,readFile,rm,writeFile} from 'node:fs/promises'
import {join} from 'node:path'
import {parseEnv} from 'node:util'

const SITE='https://send.butterloop.com'
const [folder,api]=process.argv.slice(2)
if(!folder||!api?.startsWith('https://'))throw Error('Usage: node deploy/package.mjs OUTPUT_FOLDER API_ADDRESS')
const {PROXY_KEY}=parseEnv(await readFile('.env.deploy','utf8'))
if(!PROXY_KEY||PROXY_KEY.length<32)throw Error('PROXY_KEY is missing from .env.deploy')

const headers={
 'Content-Security-Policy':"default-src 'self'; script-src 'self'; connect-src 'self'; style-src 'self' 'unsafe-inline'; font-src 'self'; img-src 'self' blob: data:; object-src 'none'; base-uri 'none'; form-action 'self'; frame-ancestors 'none'",
 'Strict-Transport-Security':'max-age=31536000',
 'X-Content-Type-Options':'nosniff',
 'X-Frame-Options':'DENY',
 'Referrer-Policy':'no-referrer',
 'Permissions-Policy':'camera=(), microphone=(), geolocation=()'
}
const routes=[
 // One address only, so a code made on one is never typed into the other.
 {src:'/(.*)',has:[{type:'host',value:'butterloop-send.vercel.app'}],status:308,headers:{Location:SITE+'/$1'}},
 {src:'/.*',headers,continue:true},
 {src:'/.*\\.woff2',headers:{'Cache-Control':'public, max-age=2592000'},continue:true},
 {src:'/api/pair',dest:api.replace(/\/$/,'')+'/api/pair',transforms:[{type:'request.headers',op:'set',target:{key:'x-butterloop-proxy'},args:PROXY_KEY}]},
 {handle:'filesystem'},
 {src:'/.*',status:404}
]

const server=(await import('../dist/server/index.js')).default
const names=['/','/app.js','/screen.css','/theme.js','/loop.svg','/display.woff2','/geist.woff2','/serif.woff2','/font-license.txt','/og.png','/robots.txt','/sitemap.xml']
const output=join(folder,'.vercel','output')
await rm(output,{recursive:true,force:true})
await mkdir(join(output,'static'),{recursive:true})
for(const name of names){
 const response=await server.fetch(new Request('https://local'+name),{})
 if(!response.ok)throw Error('The build has no '+name)
 await writeFile(join(output,'static',name==='/'?'index.html':name),new Uint8Array(await response.arrayBuffer()))
}
await writeFile(join(output,'config.json'),JSON.stringify({version:3,routes},null,2))
console.log(names.length+' files in '+output)
