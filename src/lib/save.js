import {thisDevice} from '../session.js'
import {mimeOf} from './files.js'

const onApple=()=>['iPhone','iPad'].includes(thisDevice())
const pause=ms=>new Promise(resolve=>setTimeout(resolve,ms))
const typed=item=>new File([item.blob],item.name,{type:mimeOf(item.name)})

function download(item){
 const url=URL.createObjectURL(item.blob)
 const link=document.createElement('a')
 link.href=url
 link.download=item.name
 document.body.append(link)
 link.click()
 link.remove()
 setTimeout(()=>URL.revokeObjectURL(url),60000)
}

// iPhone and iPad save photos to the library only through the share sheet. Everything else downloads.
// Resolves to false when the person closes the share sheet without saving.
export async function save(items){
 if(onApple()){
  const files=items.map(typed)
  if(navigator.canShare?.({files})){
   try{await navigator.share({files});return true}
   catch(error){if(error.name==='AbortError')return false}
  }
 }
 for(const [index,item] of items.entries()){
  if(index)await pause(300)
  download(item)
 }
 return true
}
