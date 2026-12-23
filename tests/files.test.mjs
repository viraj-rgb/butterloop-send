import test from 'node:test'
import assert from 'node:assert/strict'
import {kindOf,canPreview,count,sizeOf,splitName,linkIn,linkParts,digitsFrom,timeLeft,since,filesFromDrop} from '../src/lib/files.js'

test('recognises file kinds from the extension, ignoring case',()=>{
 assert.equal(kindOf('IMG_0421.HEIC'),'image')
 assert.equal(kindOf('Project notes.pdf'),'doc')
 assert.equal(kindOf('clip.MOV'),'video')
 assert.equal(kindOf('archive.tar.gz'),'archive')
 assert.equal(kindOf('zip'),'file')
 assert.equal(kindOf('README'),'file')
})
test('previews only images of a sensible size',()=>{
 assert.equal(canPreview({name:'a.png',size:900}),true)
 assert.equal(canPreview({name:'a.png',size:0}),false)
 assert.equal(canPreview({name:'a.png',size:26*1024*1024}),false)
 assert.equal(canPreview({name:'a.svg',size:900}),false)
})
test('counts and sums files',()=>{
 assert.equal(count(1),'1 file')
 assert.equal(count(2),'2 files')
 assert.equal(sizeOf([{size:2},{size:5}]),7)
})
test('keeps the end of a long name and rejoins to the original',()=>{
 const name='A very long holiday photo name.HEIC'
 const [start,end]=splitName(name)
 assert.equal(start+end,name)
 assert.ok(end.endsWith('.HEIC'))
 assert.deepEqual(splitName('short.txt'),['short.txt',''])
 assert.deepEqual(splitName('Lake at Pawna, second evening.jpg'),['Lake at Pawna, second',' evening.jpg'])
 assert.deepEqual(splitName('a'.repeat(30)+'.jpg'),['a'.repeat(30),'.jpg'])
 assert.equal(splitName('b'.repeat(40)).join(''),'b'.repeat(40))
})
test('only a lone http address counts as a link',()=>{
 assert.equal(linkIn(' https://example.com/a?b=1 '),'https://example.com/a?b=1')
 assert.equal(linkIn('see https://example.com'),'')
 assert.equal(linkIn('javascript:alert(1)'),'')
 assert.equal(linkIn('https://'),'')
 const address='https://maps.example.com/place/library?q=1&z=2'
 assert.equal(linkParts(address).join(''),address)
 assert.ok(linkParts(address).includes('library?'))
})
test('reads a code from digits, spaced digits or a pairing link',()=>{
 assert.equal(digitsFrom('843 337'),'843337')
 assert.equal(digitsFrom('http://127.0.0.1:4189/#pair=843337'),'843337')
 assert.equal(digitsFrom('12ab'),'12')
 assert.equal(digitsFrom('12345678'),'123456')
})
test('describes remaining time in plain words',()=>{
 assert.equal(timeLeft(2),'A few seconds left')
 assert.equal(timeLeft(41),'About 45 seconds left')
 assert.equal(timeLeft(58),'About 1 minute left')
 assert.equal(timeLeft(61),'About 2 minutes left')
 assert.equal(timeLeft(60),'About 1 minute left')
 assert.equal(timeLeft(7200),'About 2 hours left')
 assert.equal(timeLeft(Infinity),'')
})
test('describes when something arrived',()=>{
 assert.equal(since(0,59000),'Just now')
 assert.equal(since(0,180000),'3 min ago')
})
const file=name=>({isFile:true,isDirectory:false,file:done=>done({name,size:1})})
const folder=(...children)=>({isFile:false,isDirectory:true,createReader(){const batches=[children,[]];return {readEntries:done=>done(batches.shift())}}})
const drop=(...entries)=>({files:[{name:'fallback',size:1}],items:entries.map(entry=>({webkitGetAsEntry:()=>entry}))})
test('opens dropped folders, including nested ones',async()=>{
 const found=await filesFromDrop(drop(file('a'),folder(file('b'),folder(file('c')))))
 assert.deepEqual(found.map(f=>f.name),['a','b','c'])
})
test('uses the plain file list when no folder was dropped',async()=>{
 assert.deepEqual((await filesFromDrop(drop(file('a')))).map(f=>f.name),['fallback'])
})
test('stops reading a huge folder just past the limit',async()=>{
 const found=await filesFromDrop(drop(folder(...Array.from({length:50},(_,i)=>file('f'+i)))),10)
 assert.equal(found.length,11)
})
