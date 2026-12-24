(()=>{
'use strict'
const $=id=>document.getElementById(id),T=THREE,V=T.Vector3
const data={
 '01':['Branching coral','Acropora nasuta','Each little skeletal cup holds one tiny animal, a coral polyp. Compare the single cup at a growing tip with the cups along its sides.','Double-click a branch to focus on it. Stronger flow moves soft tissue while the skeleton stays still.',[['Corals of the World','https://www.coralsoftheworld.org/species_factsheets/species_factsheet_images/acropora-nasuta/'],['Great Barrier Reef photograph · Ed Lovell','https://www.coralsoftheworld.org/image/0051_C01_03/']]],
 '02':['Māori coralgoby','Gobiodon histrio','This small fish shelters between coral branches. Look for the red bars that rise above the eye and a dark spot on the gill cover.','Compare the tail and side fins when the fish rests. What might help it hold its position?',[['Fishes of Australia','https://fishesofaustralia.net.au/home/species/133'],['Reef Life Survey · Tom Davis photograph','https://images.reeflifesurvey.com/0/species_9a_5983bdd0c08cc.w1000.h666.JPG']]],
 '07':['Blackback anemonefish','Amphiprion melanopus','An adult usually has a white head bar edged in black. It shelters among anemone tentacles. A young fish can have extra white bars.','Turn the fish and watch the side fins from the front. Which parts are still moving between strong tail beats?',[['Fishes of Australia','https://fishesofaustralia.net.au/Home/species/1274'],['Reef Life Survey','https://reeflife.org/species/amphiprion-melanopus/']]]
}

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
   $('name').textContent=data[id][0];$('latin').textContent=data[id][1]
   document.title=data[id][0]+' · Reef study'
   $('learn').textContent=data[id][2];$('exercise').textContent=data[id][3]
   $('sources').replaceChildren(...data[id][4].map(([label,link])=>{const a=document.createElement('a');a.textContent=label+' ↗';a.href=link;a.target='_blank';a.rel='noopener';return a}))
   $('info').textContent='Isolated model · Local tissue and fin movements only. Observe travel and habitat interactions in the dive.'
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
$('light').onclick=()=>{light=!light;set('light',light);document.body.classList.toggle('day',light);send('light',light)}
$('flow').onclick=()=>{strong=!strong;set('flow',strong);send('flow',strong)}
$('pause').onclick=()=>{halted=!halted;set('pause',halted);$('pause').textContent=halted?'Resume':'Pause';send('pause',halted)}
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
 const cmd={r:'full',i:'light',c:'flow',p:'pause',m:'macro',f:'facts'}[e.key.toLowerCase()]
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
 load(requested||(data[location.hash.slice(1)]?location.hash.slice(1):'01'))
}
window.onresize=()=>send('resize',viewport())
document.addEventListener('visibilitychange',()=>send('hide',document.hidden))
start(!new URLSearchParams(location.search).has('direct'))
})()
