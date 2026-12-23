import {spawn} from 'node:child_process'
import {setTimeout as delay} from 'node:timers/promises'

const url = 'http://127.0.0.1:4189/'
async function ready(){
  try {
    const page = await fetch(url, {redirect:'error', signal:AbortSignal.timeout(1000)})
    return page.ok && (await page.text()).includes('<title>Butterloop Send')
  } catch { return false }
}
if (!(await ready())) {
  process.env.PORT = '4189'
  await import('./dev.mjs')
  for (let i=0; i<30 && !(await ready()); i++) await delay(100)
}
if (!(await ready())) throw Error('Butterloop Send could not start on port 4189.')
console.log('Ready at '+url)
if (!process.argv.includes('--check')) {
  const open=spawn('rundll32.exe',['url.dll,FileProtocolHandler',url],{windowsHide:true,stdio:'ignore'})
  open.on('error',()=>console.log('Open '+url+' in your browser.'))
  open.unref()
}
