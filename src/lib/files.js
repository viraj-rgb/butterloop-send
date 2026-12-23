// Pure helpers for describing files and text. Nothing here touches the DOM, so it runs under node --test.
const KINDS={
 image:/^(jpeg|jpg|heif|heic|png|gif|webp|tiff|tif|svg|raw|dng|avif|bmp)$/,
 video:/^(mov|mp4|m4v|avi|webm|mkv)$/,
 audio:/^(m4a|mp3|wav|flac|aac|ogg|opus)$/,
 archive:/^(zip|tar|gz|rar|7z)$/,
 doc:/^(txt|md|rtf|doc|docx|odt|pdf|csv|xls|xlsx|ppt|pptx|pages|key|numbers)$/
}
const MIME={
 jpg:'image/jpeg',jpeg:'image/jpeg',png:'image/png',gif:'image/gif',webp:'image/webp',avif:'image/avif',bmp:'image/bmp',
 heic:'image/heic',heif:'image/heif',mov:'video/quicktime',mp4:'video/mp4',m4v:'video/mp4',webm:'video/webm',
 mp3:'audio/mpeg',m4a:'audio/mp4',wav:'audio/wav',pdf:'application/pdf',txt:'text/plain',csv:'text/csv',zip:'application/zip'
}
const PREVIEW=/^(jpeg|jpg|png|gif|webp|avif|bmp|heic|heif)$/
const PREVIEW_LIMIT=25*1024*1024

export const extension=name=>name.includes('.')?name.split('.').pop().toLowerCase():''
export const kindOf=name=>Object.keys(KINDS).find(kind=>KINDS[kind].test(extension(name)))||'file'
export const mimeOf=name=>MIME[extension(name)]||'application/octet-stream'
export const canPreview=({name,size})=>PREVIEW.test(extension(name))&&size>0&&size<=PREVIEW_LIMIT
export const count=n=>n+(n===1?' file':' files')
export const sizeOf=files=>files.reduce((total,file)=>total+file.size,0)

// Splits a name so the end stays visible when the start is shortened: "Lake at Pawna, second" + " evening.jpg".
// The end starts at a word when one begins close by, otherwise it is only the extension.
const TAIL_LIMIT=14
export function splitName(name){
 if(name.length<=TAIL_LIMIT+4)return [name,'']
 const word=name.slice(-TAIL_LIMIT).search(/[ _-]/)
 const dot=name.lastIndexOf('.')
 const at=word>=0?name.length-TAIL_LIMIT+word:dot>name.length-TAIL_LIMIT?dot:name.length
 return [name.slice(0,at),name.slice(at)]
}

// A message that is only a web address gets an Open button. Anything else stays plain text.
export function linkIn(text){
 const value=text.trim()
 if(!/^https?:\/\/\S+$/i.test(value))return ''
 try{return new URL(value).href}catch{return ''}
}

// Pieces of a web address that may wrap onto a new line between them.
export const linkParts=text=>text.split(/(?<=[/?&])(?![/?&])/)

// Accepts typed digits, "843 337", or a whole pairing link.
export function digitsFrom(text){
 const linked=text.match(/#pair=(\d{6})/)
 return linked?linked[1]:text.replace(/\D/g,'').slice(0,6)
}

export function timeLeft(seconds){
 if(!Number.isFinite(seconds)||seconds<0)return ''
 if(seconds<5)return 'A few seconds left'
 if(seconds<=55)return 'About '+Math.ceil(seconds/5)*5+' seconds left'
 const minutes=Math.ceil(seconds/60)
 if(minutes<60)return 'About '+minutes+(minutes===1?' minute left':' minutes left')
 const hours=Math.round(minutes/60)
 return 'About '+hours+(hours===1?' hour left':' hours left')
}

export function since(at,now){
 const minutes=Math.floor((now-at)/60000)
 if(minutes<1)return 'Just now'
 if(minutes<60)return minutes+' min ago'
 return new Date(at).toLocaleTimeString([],{hour:'numeric',minute:'2-digit'})
}

const readEntry=entry=>new Promise((resolve,reject)=>entry.file(resolve,reject))
const readBatch=reader=>new Promise((resolve,reject)=>reader.readEntries(resolve,reject))
async function walk(entry,limit,found){
 if(found.length>limit)return
 if(entry.isFile){found.push(await readEntry(entry));return}
 const reader=entry.createReader()
 for(let batch=await readBatch(reader);batch.length&&found.length<=limit;batch=await readBatch(reader)){
  for(const child of batch)await walk(child,limit,found)
 }
}
// Dropped folders arrive as unreadable entries, so open them and collect the files inside.
// Stops just past the limit: the caller only needs to know that it was exceeded.
export async function filesFromDrop(transfer,limit=100){
 const plain=[...transfer.files]
 const entries=[...transfer.items||[]].map(item=>item.webkitGetAsEntry?.()).filter(Boolean)
 if(!entries.some(entry=>entry.isDirectory))return plain
 const found=[]
 for(const entry of entries)await walk(entry,limit,found)
 return found
}
