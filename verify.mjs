// Validate the exact release on Render before changing the live site.
import fs from 'node:fs'
import path from 'node:path'
import {fileURLToPath} from 'node:url'
import {createHash} from 'node:crypto'
import assert from 'node:assert/strict'
const root=path.dirname(fileURLToPath(import.meta.url))
const files=JSON.parse(fs.readFileSync(path.join(root,'files.json'),'utf8'))
const site=path.join(root,'site')
function walk(dir){
 return fs.readdirSync(dir,{withFileTypes:true}).flatMap(d=>{
   assert(!d.isSymbolicLink())
   const f=path.join(dir,d.name)
   return d.isDirectory()?walk(f):[path.relative(site,f).split(path.sep).join('/')]
 })
}
assert.deepEqual(walk(site).sort(),Object.keys(files).sort(),'Check release file list')
assert.equal(Object.keys(files).filter(x=>x.endsWith('.mesh')).length,30)
for(const [f,hash] of Object.entries(files)){
 const data=fs.readFileSync(path.join(site,f))
 assert.equal(createHash('sha256').update(data).digest('hex'),hash,f)
 assert(data.length<100*1024*1024 && data.length>0,f)
 assert(/\.(js|css|html|mesh|glb|jpg|png|mp3|mp4|txt)$/.test(f),f)
 for(const s of ['C:\\Users\\','C:/Users/','file:///C:', 'C:\\\\Users\\\\'])assert(!data.includes(s),'Local path in '+f)
 if(!f.endsWith('.html'))continue
 for(const m of data.toString('utf8').matchAll(/<(?:link|script|video|a|img)\b[^>]{0,450}?\b(?:href|poster|src)="([^"]{1,300})"/gi)){
   const u=new URL(m[1],new URL(f,'https://reef.invalid/'))
   if(u.hostname!=='reef.invalid')continue
   const file=decodeURIComponent(u.pathname.slice(1))
   assert(Object.hasOwn(files,file),f+' links to '+file)
 }
}
console.log('Verified '+Object.keys(files).length+' files and local links.')

