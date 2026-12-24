(()=>{
'use strict'
const $=id=>document.getElementById(id),T=THREE,V=T.Vector3
const data={},ids=Object.keys(window.reefMasters).sort(),select=$('species')
for(const key of ids){
 const rec=window.reefObservations[key]
 data[key]=[rec.name,rec.latin,rec.fact,rec.observe+' '+rec.look,[[rec.source,rec.url]]]
 select.add(new Option(key+'   '+rec.name,key))
}
select.onchange=()=>load(select.value)
function switchBy(delta){load(ids[(ids.indexOf(requested)+delta+ids.length)%ids.length])}
$('prev').onclick=()=>switchBy(-1);$('next').onclick=()=>switchBy(1)

let stamp=0,abort,canvas,worker,post,id,requested,drag,metrics,light=false,strong=false,halted=false
const viewport=()=>[innerWidth,innerHeight,devicePixelRatio]
function set(k,b){$(k).setAttribute('aria-pressed',String(!!b))}
function notes(show){$('guide').hidden=!show;set('facts',show)}
function send(type,a,b){post({type,a,b})}
window.reefFrames=()=>new Promise(resolve=>{metrics=resolve;send('measure')})
function receive(m){
 if(m.type==='measure'){metrics?.(m);return}
 if(m.type==='toggle'){set(m.key,m.value);return}
 if(m.type==='fps'){
   if(!window.reefTest||id!==m.id)return
   window.reefTest.scale=m.scale
   $('stats').textContent=window.reefTest.triangles.toLocaleString('en-AU')+' triangles · '+m.fps+' fps'
 }
 if(m.type==='ready'&&m.token===stamp){
   window.reefTest={...m.stat,scale:1,thread:worker?'worker':'direct'}
   id=m.stat.id
   $('pelvic').hidden=$('belly').hidden=id!=='30'
   $('stimulus').hidden=!['06','08','12','13','15','16','17','23'].includes(id)
   select.value=id;$('action').href='../../../reef-sand.html?watch='+id
   $('name').textContent=data[id][0];$('latin').textContent=data[id][1]
   document.title=data[id][0]+' · Reef study'
   $('learn').textContent=data[id][2];$('exercise').textContent=data[id][3]
   $('sources').replaceChildren(...data[id][4].map(([label,link])=>{const a=document.createElement('a');a.textContent=label+' ↗';a.href=link;a.target='_blank';a.rel='noopener';return a}))
   if(id==='12'){
      $('action').href='../../../reef-sand.html?garden=1&watch=12'
      $('exercise').textContent='Choose Close-up, then Disturb water. Watch one polyp near the centre and one near the edge. Which tentacles tuck away? Double-click a different branch and try again.'
      const a=document.createElement('a')
      a.href='https://lifg.australian.museum/Group.html?groupId=LjPSJRHO&hierarchyId=PVWrQCLG'
      a.textContent='Australian Museum · Pink and brown colonies at Lizard Island ↗'
      a.target='_blank';a.rel='noopener';$('sources').append(a)
   }
   if(id==='30'){
      $('exercise').textContent='Choose Rear fins. Follow the edge of one large wing towards the tail. Where does it end? Watch the smaller fin underneath as the wave passes. Select Underside and count the gill openings on each side.'
      const a=document.createElement('a')
      a.href='https://zenodo.org/records/15058483'
      a.textContent='Ray anatomy · Cabebe-Barnuevo and colleagues ↗'
      a.target='_blank';a.rel='noopener';$('sources').append(a)
   }
   $('info').textContent=id==='12'?'The disturbance is a simulation. Look for the crab and banded humbugs in the reef.':'This study shows structure and local movement. Watch interactions in the reef.'
   for(const btn of document.querySelectorAll('[data-id]'))btn.setAttribute('aria-pressed',String(btn.dataset.id===id))
   history.replaceState(null,'','#'+id)

   $('status').hidden=true
 }
}
async function load(which){
 if(!data[which])return
 requested=which
 const token=++stamp
 abort?.abort()
 abort=new AbortController()
 $('status').hidden=false;$('status').textContent='Loading '+data[which][0].toLowerCase()+'…'
 try{
   const {g,meta,decode}=await getReefDetail(which,abort.signal)
   if(token!==stamp){g.dispose();return}
   const attrs=Object.entries(g.attributes).map(([key,a])=>[key,a.array,a.itemSize,a.normalized])
   const idx=g.index.array
   post({type:'mesh',which,token,meta,decode,idx,attrs},[idx.buffer,...attrs.map(a=>a[1].buffer)])
 }catch(e){if(token===stamp){$('status').textContent='Could not load this specimen. Select another to retry.';console.error(e)}}
}
$('full').onclick=()=>send('full');$('macro').onclick=()=>send('macro')
for(const view of ['pelvic','belly'])$(view).onclick=()=>{if(id==='30'){notes(false);send(view)}}
$('light').onclick=()=>{light=!light;set('light',light);document.body.classList.toggle('day',light);send('light',light)}
$('stimulus').onclick=()=>{if(!halted&&!$('stimulus').hidden)send('stimulus')}
$('flow').onclick=()=>{strong=!strong;set('flow',strong);send('flow',strong)}
$('pause').onclick=()=>{halted=!halted;$('stimulus').disabled=halted;set('pause',halted);$('pause').textContent=halted?'Resume':'Pause';send('pause',halted)}
$('facts').onclick=()=>notes($('guide').hidden);$('close').onclick=()=>notes(false)
for(const b of document.querySelectorAll('[data-id]'))b.onclick=()=>{if(b.dataset.id!==id||!$('status').hidden)load(b.dataset.id)}
function orbit(a,b){send('orbit',a,b)}
function zoom(a){send('zoom',a)}
function bind(){
let down,showNotes
canvas.onpointerdown=e=>{down=[e.clientX,e.clientY];canvas.setPointerCapture(e.pointerId);drag=[e.clientX,e.clientY]}
canvas.onpointermove=e=>{if(drag){orbit((e.clientX-drag[0])*.006,(e.clientY-drag[1])*.006);drag=[e.clientX,e.clientY]}}
canvas.onlostpointercapture=canvas.onpointerup=canvas.onpointercancel=()=>{drag=null}
canvas.onwheel=e=>{e.preventDefault();zoom(T.MathUtils.clamp(e.deltaY*(e.deltaMode?.06:.0017),-.28,.28))}
canvas.ondblclick=e=>{clearTimeout(showNotes);send('focus',e.clientX,e.clientY)}
canvas.onclick=e=>{
 if(!id||!down||Math.hypot(e.clientX-down[0],e.clientY-down[1])>4)return
 clearTimeout(showNotes)
 showNotes=setTimeout(()=>notes(true),290)
}
window.onkeydown=e=>{
 if(e.ctrlKey||e.metaKey||e.altKey)return
 const h={ArrowUp:[0,.06],ArrowDown:[0,-.06],ArrowLeft:[.06,0],ArrowRight:[-.06,0]}
 if(h[e.key]){e.preventDefault();orbit(...h[e.key])}
 if(['+','='].includes(e.key))zoom(-.12)
 if(e.key==='-')zoom(.12)
 if(e.key==='Escape')notes(false)
 const cmd={r:'full',i:'light',c:'flow',t:'stimulus',p:'pause',m:'macro',f:'facts'}[e.key.toLowerCase()]
 if(cmd)$(cmd).click()
}

}
function start(offthread){
 canvas=document.createElement('canvas')
 $('pool').replaceChildren(canvas);bind()
 if(offthread&&canvas.transferControlToOffscreen&&typeof Worker==='function'){
   try{
     const code=window.reefWorkerEngine+'\n;const setup='+reefRenderEngine.toString()+';let run;self.onmessage=({data:m})=>{if(m.type==="init")run=setup(m.canvas,d=>self.postMessage(d),m.viewport);else run(m)}'
     const url=URL.createObjectURL(new Blob([code],{type:'application/javascript'}))
     worker=new Worker(url);URL.revokeObjectURL(url)
     worker.onmessage=({data:m})=>receive(m)
     worker.onerror=e=>{e.preventDefault();console.warn('Using direct rendering',e.message);start(false)}
     const surface=canvas.transferControlToOffscreen()
     post=(m,transfers)=>worker.postMessage(m,transfers||[])
     post({type:'init',canvas:surface,viewport:viewport()},[surface])
   }catch(e){return start(false)}
 }else{
   worker?.terminate();worker=null
   try{post=reefRenderEngine(canvas,receive,viewport())}
   catch(e){$('status').hidden=false;$('status').textContent='This 3D study needs WebGL 2.';return}
 }
 send('light',light);send('flow',strong);send('pause',halted)
 load(requested||(data[location.hash.slice(1)]?location.hash.slice(1):ids[0]))
}
window.onresize=()=>send('resize',viewport())
document.addEventListener('visibilitychange',()=>send('hide',document.hidden))
start(!new URLSearchParams(location.search).has('direct'))
})()
