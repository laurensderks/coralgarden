/* Into the Current | camera-only reef study. No player geometry. */
(() => {
'use strict'
const $=id=>document.getElementById(id), canvas=$('ocean'), panel=$('panel')
const paths={
  lens:'M18 10a8 8 0 1 1-16 0 8 8 0 1 1 16 0M16 16l6 6M7 10h6M10 7v6',
  larger:'M4 12h16M12 4v16',smaller:'M4 12h16',
  home:'M3 10 12 3l9 7v10h-6v-7H9v7H3z',
  swim:'M20 3 3 10l7 3 3 7z',
  help:'M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0M9 9a3 3 0 1 1 4.5 2.6Q12 12.5 12 14m0 3v.1',
  muted:'M11 4L5 9H2v6h3l6 5zM16 9l6 6m0-6-6 6',
  sound:'M11 4L5 9H2v6h3l6 5zM15 8q4 4 0 8m3-11q7 7 0 14',
  sliders:'M3 6h7m4 0h7M3 12h11m4 0h3M3 18h3m4 0h11M10 4v4m8 2v4M6 16v4',
  guide:'M12 6Q7 3 2 5v14q5-2 10 1 5-3 10-1V5q-5-2-10 1v14',
  fish:'M2 6l4 4q8-8 16 2-8 10-16 2l-4 4 1.4-6zM17 11h.1',
  waves:'M2 7q3-3 6 0t6 0 8 0M2 12q3-3 6 0t6 0 8 0M2 17q3-3 6 0t6 0 8 0',
  left:'M15 5l-7 7 7 7',right:'M9 5l7 7-7 7',up:'M5 15l7-7 7 7',down:'M5 9l7 7 7-7',
  x:'M6 6l12 12M6 18 18 6',pause:'M8 5v14M16 5v14',play:'M6 4l14 8-14 8z'
}
function icon(el,k){el.innerHTML='<svg aria-hidden="true" viewBox="0 0 24 24" width="21" height="21" stroke="currentColor" stroke-width="'+(k==='pause'?3:1.8)+'" fill="none" stroke-linecap="round" stroke-linejoin="round"><path d="'+paths[k]+'"/></svg>'}
document.querySelectorAll('[data-icon]').forEach(i=>icon(i,i.dataset.icon))
function failure(e){
 window.reefArrival?.fail()
 console.error(e)
 $('waiting').hidden=false
 $('waiting').innerHTML='The live 3D view could not start here. <a href="reef-guide.html">Watch the film and inspect the reef</a>.'
 $('bottom').hidden=true
 $('world').classList.remove('pads')
}
function startDive(){
 try{initialise()}catch(e){failure(e)}
}
// Give the illustration one paint before constructing the scene on a warm cache.
// The timeout also covers background tabs where animation frames are suspended.
if(window.reefArrival&&!window.reefArrival.begin())return
if(window.reefArrival&&!document.hidden){
 let pending=true
 const start=()=>{if(pending){pending=false;startDive()}}
 requestAnimationFrame(()=>requestAnimationFrame(start))
 setTimeout(start,90)
}else startDive()
function initialise(){
 const T=THREE,V=T.Vector3
 const stream=window.reefStream
 if(stream){
   const read=window.loadReefGLB
   window.loadReefGLB=id=>stream.animal(id,()=>read(id))
 }
 // Multisample the 3D target only. The final canvas receives a flat image.
 const context=canvas.getContext('webgl2',{antialias:false,alpha:false,powerPreference:'high-performance'})
 if(!context)throw Error('This view uses WebGL 2.')
 const renderer=new T.WebGLRenderer({canvas,context})
 renderer.outputColorSpace=T.SRGBColorSpace
 const scene=new T.Scene(), camera=new T.PerspectiveCamera(33,1,.006,17)
 const reef=makeReef(scene)
 extendGarden(scene,reef)
 const requestedSeed=new URLSearchParams(location.search).get('seed')
 const seed=Number(requestedSeed)>>>0
 const school=makeSchool(reef.obstacles,seed)
 const garden=buildGarden(scene,reef,school,seed)
 const records=new Map(reefRecords.map(o=>[o.id,o]))
 const fishId=i=>i<school.fish.length?"03":garden.allFish[i].id
 function named(i){
   if(i<school.fish.length)return 'Puller '+number(i)
   const id=fishId(i)
   if(garden.allFish[i].juvenile)return 'Young '+records.get(id).commonName.toLowerCase()+' '+number(garden.allFish[i].number-1)
   if(id==='59')return 'Fusilier '+number(garden.allFish[i].number-1)
   return records.get(id).commonName+(id==='36'||+id>=40?'':' '+number(garden.allFish.slice(0,i).filter(f=>f.id===id).length))
 }
 garden.animals.forEach((m,j)=>m.userData.fishIndex=school.fish.length+j)

 const polyps=makePolypDetail(reef,scene)
 reef.corals.push(polyps.mesh)
 const ledge=reef.ledge=garden.sand&&window.buildLedgeHabitat?.(T,scene,reef,garden.sites)
 if(garden.sand)window.addSharkShelter?.(T,scene,reef)
 const ocean=addWater(scene,school,reef,renderer)
 const meadow=garden.sand&&window.plantShoalWeed?.(T,scene,reef,garden,school,ocean.bottom)
 const swimmers=school.fish.map((f,i)=>{
   const o=makePuller(i)
   o.userData.reefId='03'
   o.userData.fishIndex=i
   o.scale.setScalar(f.scale)
   scene.add(o)
   $('choose').add(new Option('Puller '+number(i),i))
   return o
 })
 const updateCloseFish=window.attachReefStudy?.(garden.animals.concat(swimmers),camera)
 ocean.bind(scene)
 function number(index){return String(index+1).padStart(2,'0')}
 let noticeTimer
 function notify(text){
   clearTimeout(noticeTimer)
   $('notice').textContent=text
   noticeTimer=setTimeout(()=>{$('notice').textContent=''},2900)
 }
 garden.animals.forEach(o=>$('choose').add(new Option(named(o.userData.fishIndex),o.userData.fishIndex)))
 // Prepare a new material against the same lights and colour space as
 // the lens. Keep rendering the existing geometry while shaders link.
 async function prepareSubject(object){
   ocean.bind(object)
   if(!renderer.compileAsync||!renderer.extensions.has('KHR_parallel_shader_compile'))return
   let pending
   const previous=renderer.getRenderTarget()
   const sample=new T.WebGLRenderTarget(8,8,{colorSpace:T.SRGBColorSpace})
   try{
     renderer.setRenderTarget(sample)
     pending=renderer.compileAsync(object,camera,scene)
   }finally{renderer.setRenderTarget(previous);sample.dispose()}
   await pending
   // The bundled Three renderer discovers shader inputs lazily. Avoid
   // doing that for every part of the turtle on one diving frame.
   const programs=new Map(),textures=new Set()
   object.traverse(o=>{
     if(!o.material)return
     const program=renderer.properties?.get(o.material)?.currentProgram
     if(o.visible&&program)programs.set(program,o)
     for(const value of Object.values(o.material))if(value?.isTexture&&!value.isRenderTargetTexture)textures.add(value)
   })
   for(const program of programs.keys()){
     if(!program?.getUniforms)continue
     program.getUniforms()
     if(programs.size>1)await new Promise(done=>setTimeout(done,34))
   }
   for(const texture of textures){
     renderer.initTexture(texture)
     await new Promise(done=>setTimeout(done,34))
   }
   if(programs.size<2||level===0)return
   // Some drivers finish each skinned pipeline on the first draw.
   // Render one example per shader to a tiny target between frames.
   // Borrow world matrices and lights without reparenting the live rig.
   const trial=new T.Scene(),tile=new T.WebGLRenderTarget(8,8,{samples:2,colorSpace:T.SRGBColorSpace})
   trial.matrixWorldAutoUpdate=false
   trial.fog=scene.fog
   scene.traverseVisible(o=>{if(o.isLight)trial.children.push(o)})
   try{
     for(const mesh of programs.values()){
       if(renderer.getContext().isContextLost())break
       const rt=renderer.getRenderTarget(),shadow=renderer.shadowMap.needsUpdate,cull=mesh.frustumCulled
       trial.children.push(mesh)
       try{
         mesh.frustumCulled=false
         renderer.shadowMap.needsUpdate=false
         renderer.setRenderTarget(tile)
         renderer.render(trial,camera)
       }finally{
         renderer.setRenderTarget(rt)
         renderer.shadowMap.needsUpdate=shadow
         mesh.frustumCulled=cull
         trial.children.pop()
       }
       await new Promise(done=>setTimeout(done,34))
     }
   }finally{tile.dispose()}
 }
 const additions=[]
 if(garden.sand){
   const api={THREE,scene,camera,reef,school,garden,ocean,renderer,notify,prepareSubject,meadow}
   for(const build of [window.createGreenTurtle,window.createSeahorses,window.createRiders,window.createCuttlefish,window.createNightForagers]){
     if(!build)continue
     for(const f of build(api)){
       const i=garden.allFish.push(f)-1
       f.root.userData.fishIndex=i
       f.root.userData.reefId=f.id
       additions.push(f)
       $('choose').add(new Option(named(i),i))
     }
   }
 }
 const life=ledge&&ledgeLife(T,ledge,school,additions.find(f=>f.id==='48'),seed)
 const ledgeView=ledge&&drawLedge(T,ledge,life,ocean,notify,prepareSubject)
 const fusiliers=garden.sand&&window.makeFusiliers?.(T,reef,school,garden,requestedSeed===null?null:seed)
 const shoal=fusiliers&&drawFusiliers(T,scene,ocean,fusiliers)
 if(fusiliers)for(const f of fusiliers.fish){
   f.index=garden.allFish.push(f)-1
   $('choose').add(new Option(named(f.index),f.index))
 }
 const nursery=meadow&&window.createGrassNursery?.(T,scene,ocean,school,garden,meadow)
 if(nursery)for(const f of nursery.fish){
   const i=garden.allFish.push(f)-1
   f.root.userData.fishIndex=i
   f.root.userData.reefId=f.id
   additions.push(f)
   $('choose').add(new Option(named(i),i))
 }
 const diver=createDiver(camera,{fish:garden.allFish,current:school.current,station:garden.station.client,sand:garden.sand,
   geometry:window.followGeometry?.(reef,garden)},reef.obstacles,notify)
 let observing=null,selectedId=null
 const macro=createMacroCamera(camera,reef,swimmers.concat(garden.animals))
 const branches=makeBranchDetail(reef,scene)
 reef.finishCoralSkin(branches.mesh.material.map)
 if(garden.beds)garden.beds.pores.value=branches.mesh.material.map
 const updateHabitat=window.attachHabitatStudy?.(garden,camera,renderer,branches.mesh.material.map,prepareSubject)
 let rockVisible=garden.sites['08'].userData.pocket.visible
 const cups=makeCupDetail(reef,scene)
 const renderSize=new T.Vector2()
 const renderView=macroLens(renderer,renderSize)
 const skin=makeLivingSkin(scene,branches,cups,macro)
 const warm=makeMacroLight(renderer,branches,cups,reef,skin)
 const wakeSwimmers=additions.filter(f=>f.id==='48'||f.id==='50')
 const night=life&&window.makeNightDive?.({T,scene,reef,school,garden,life,polyps,seed,swimmers,meadow,branches,cups,skin,diver,camera,canvas,macro,ocean,shark:additions.find(f=>f.id==='48'),
   resetInput,hideCard,leaveMacro,labels,setLight,see,release,notify,startMacro,
   resume(){if(paused)$('pause').click()}})
 if(night)renderView.night=night.optic
 const keys=diver.keys
 let pickedPart,branchPoint,contactRaised
 function startMacro(point,polypView=false){
   resetInput();hideCard()
   macro.reduced=diver.reduced
   if(!macro.enter(point,polypView))notify('A fish is too close. Try another branch.')
   labels();canvas.focus()
 }
 function leaveMacro(){
   if(macro.active){resetInput();macro.leave();hideCard();labels();canvas.focus()}
 }
 function scrollView(x,y){
   if(macro.active){macro.look(x*4.6,0);macro.dolly(y)}
   else diver.scroll(x,y)
 }
 function view(){return macro.active?macro:diver}
 function nearSubject(){return !macro.active&&diver.subjectSize>0}
 function moveCloser(sign){
   if(macro.active)macro.dolly(sign*.049)
   else if(nearSubject())diver.dolly(sign*diver.subjectSize*.19)
 }
 $('inspectTip').onclick=()=>{
   if(macro.active)return leaveMacro()
   if(!$('card').hidden&&selected<0)return $('track').click()
   if(nearSubject())moveCloser(-1)
   else startMacro()
 }
 $('showPolyp').onclick=()=>startMacro(null,!macro.polyps)
 $('zoomIn').onclick=()=>moveCloser(-1)
 $('zoomOut').onclick=()=>moveCloser(1)
 const up=new V(0,0,1), lateral=new V(), dorsal=new V(), basis=new T.Matrix4()
 let selected=-1, paused=false, time=0, frames=0, accumulator=0, previous=0, level=1
 const ray=new T.Raycaster(),pointer=new T.Vector2()
 const clickable=swimmers.concat(shoal?.meshes||[],garden.meshes,meadow?.meshes||[],garden.beds?.meshes||[],reef.corals,reef.rocks,ocean.bottom,branches.mesh,cups.meshes)
 function pick(x,y){
   const r=canvas.getBoundingClientRect()
   pointer.set(2*(x-r.left)/r.width-1,1-2*(y-r.top)/r.height)
   ray.setFromCamera(pointer,camera)
   const candidates=clickable.concat(skin.group.children).filter(m=>m.visible)
   for(const animal of additions)if(animal.spur?.visible)candidates.push(animal.spur)
   ledgeView?.pick(candidates)
   night?.pick(candidates)
   for(const animal of additions)animal.root.traverseVisible(m=>{
     if(m.isMesh&&m.userData.reefId==='61'){candidates.push(m);return}
     if(!m.isMesh||m.userData.skipInspect)return
     m.userData.fishIndex=animal.root.userData.fishIndex
     candidates.push(m)
   })
   const contact=ray.intersectObjects(candidates,false)[0],hit=contact?.object
   pickedPart=hit?.userData.reefId==='58'?(hit.userData.paddle?meadow.paddleAt:meadow.targetAt)(contact.point.x,contact.point.y):hit?.userData.anchors?.[contact.instanceId]||hit
   if(hit?.userData.reefId==='61'||ledge?.states[hit?.userData.reefId])pickedPart=garden.sites[hit.userData.reefId]
   contactRaised=hit?.userData.joined&&hit.geometry.attributes.color.getY(contact.face.a)>.28
   branchPoint=hit?.userData.colony===0||pickedPart?.userData.bedCoral?contact.point:undefined
   if(hit?.userData.satellite)hit.userData.lensPoint=contact.point.clone()
   if(hit?.userData.reefId==='59')inspect(hit.userData.indices[contact.instanceId],x)
   else if(hit && hit.userData.fishIndex!==undefined)inspect(hit.userData.fishIndex,x)
   else if(records.has(hit?.userData.reefId))inspect(-1,x,hit.userData.reefId)
   else if(!$('card').hidden)hideCard()
   else notify('Select the body of a fish or a coral branch')
 }
 function hideCard(){
   $('questionBox').hidden=true
   $('card').hidden=true
   $('world').classList.remove('inspecting')
   selected=-1
 }
 function hydroidViews(data,button){
   for(const [key,label] of [['colony','Colony'],['polyp','Feeding polyp'],['runners','Runners']]){
     const btn=button(label,()=>see('64',data.views[key]))
     btn.setAttribute('aria-pressed',String(diver.observationMesh===data.views[key]))
   }
 }
 function inspect(index,x=innerWidth/2,id="01"){
   $('questionBox').hidden=true
   selected=index
   const fish=index>=0
   selectedId=fish?fishId(index):id
   const record=records.get(selectedId),young=fish&&garden.allFish[index].juvenile
   const inNursery=selectedId==='58'&&diver.observationMesh?.userData.part==='nursery'
   const s=young||inNursery?nursery.notes:record.inspector
   const card=$('card')
   card.classList.toggle('left',x>innerWidth*.62)
   $('world').classList.add('inspecting')
   const file=fish?'Blue-green puller':'Branching coral'
   card.insertBefore($('track'),$('references'))
   $('details').innerHTML='<h2>'+record.commonName+'</h2><em>'+record.scientificName+'</em>'+
   (fish&&(+selectedId<40||selectedId==='59')?'<small>'+named(index)+'</small>':'')+
   '<img src="Into the Current/'+file+'.png" alt="Blender close-up of '+record.commonName+'"><p>'+s.fact+'</p><p class="question">'+s.question+'</p>'
   const image=$('details').querySelector('img')
   image.before($('track'))
   if(!fish&&pickedPart?.userData.bedCoral&&selectedId==='01')image.remove()
   if(fish&&selectedId==='03'){
     const info=document.createElement('div')
     info.id='behaviour'
     info.textContent=garden.allFish[index].state||'Holding near the coral'
     image.after(info)
   }else if(selectedId!=='01'){
     const info=document.createElement('div')
     info.id='behaviour'
     if(fish)info.textContent=garden.allFish[index].state
     else if(selectedId==='64'){
       const patch=pickedPart?.userData.reefId==='64'?pickedPart:garden.sites['64']
       const current=diver.observationMesh?.userData
       const part=current?.views===patch.userData.views?current.part:'colony'
       info.textContent=({polyp:'Follow a golden larva from the first touch to the mouth at the centre.',runners:'Runners · Follow the fine amber tubes across the limestone.',colony:'Colony · Small feeding cups line the side branches.'})[part]
       const views=document.createElement('div')
       views.className='hydroidViews'
       hydroidViews(patch.userData,(label,open)=>{
         const button=document.createElement('button')
         button.textContent=label;button.onclick=open
         views.append(button)
         return button
       })
       info.append(views)
     }
     else if(ledge?.states[selectedId])info.textContent=ledge.states[selectedId].status
     image.replaceWith(info)
   }
   if(!fish&&macro.active&&selectedId==='01'){
     const info=document.createElement('p')
     const what=pickedPart===polyps.mesh?'Those fine arms are a polyp’s tentacles.':(cups.meshes.includes(pickedPart)||pickedPart?.userData.joined&&contactRaised)?'You picked a side cup. Its raised rim looks like a tiny nostril.':'Look for the tube at the tip and the smaller cups along the sides.'
     info.textContent=what+' The detailed study shows cream branches and pink tips like those in a Great Barrier Reef photograph.'
     image.replaceWith(info)
   }
   $('track').hidden=false
   $('track').textContent=!fish?(macro.active?'Back to dive':branchPoint?'Inspect a nearby tip':'Inspect the central colony'):index===diver.index?'Stop following':'Follow fish '+number(index)
   if((selectedId!=='01'||pickedPart?.userData.bed!=null||pickedPart?.userData.satellite)&&!fish)$('track').textContent=observingPick()?'Return to swim':'Look closer'
   if(fish&&selectedId!=='03')$('track').textContent=index===diver.index&&!diver.schoolView?'Stop following':'Follow this fish'
   if(selectedId==='40'&&index!==diver.index)$('track').textContent='Follow the cuttlefish'
   if(selectedId==='50'&&index!==diver.index)$('track').textContent='Follow the turtle'
   const studyText=document.createElement('p')
   studyText.className='watchFor'
   const nightPrompt=!young&&life&&life.mode.time!=='Day'&&window.reefNightNotes?.[selectedId]?.question
   if(nightPrompt)$('details').querySelector('.question').textContent=nightPrompt
   studyText.textContent=nightPrompt?'Repeat the observation at another time from the same spot.':'Watch for · '+s.lookFor
   $('details').append(studyText)
   if(record.zone){
     const place=document.createElement('small')
     place.textContent=young?'Juvenile · Seagrass · '+(100*garden.allFish[index].length).toFixed(1)+' cm in this model':
       [record.group,record.zone,record.scale].filter(Boolean).join(' · ')
     $('details').querySelector('em').after(place)
   }
   if(s.discovery){
     const reveal=document.createElement('details')
     reveal.innerHTML='<summary>'+s.discovery.label+'</summary><p>'+s.discovery.answer+'</p><p>'+s.discovery.followUp+'</p>'
     $('details').append(reveal)
   }
   if(!young)window.addNightNote?.($('details'),selectedId)
   if(garden.sand&&s.compare){
     const compare=document.createElement('button')
     compare.className='compareReef'
     compare.textContent='Compare with '+records.get(s.compare).commonName+' →'
     compare.onclick=()=>openObservation(s.compare)
     $('details').append(compare)
   }
   $('references').innerHTML='<div class="caps">References</div>'+s.references.map(r=>'<a href="'+r.url+'" target="_blank" rel="noopener noreferrer">'+r.title+' ↗</a>').join('')
   let study=$('studyLink')
   if(!study){
     study=document.createElement('a')
     study.id='studyLink';study.target='_blank';study.rel='noopener'
     study.textContent='Inspect fine detail in 3D ↗'
     study.style.cssText='color:#87f0dc;font-size:14px;line-height:2.5;font-weight:600'
     card.insertBefore(study,$('references'))
   }
   study.hidden=!(selectedId in (window.reefMasters||{}))
   study.href='unreal-reef/'+(['01','02','07'].includes(selectedId)?'Trio':'Discovery')+'/Study/index.html#'+selectedId
   const sideStudy=({'50':['blender-test/turtle50/Explore the green turtle.html','Inspect the turtle in 3D'],'51':['blender-test/pygmy51/Explore the sea fan.html','Explore the sea fan'],'52':['https://fishesofaustralia.net.au/home/species/2696','Thorny seahorse · Fishes of Australia']})[selectedId]
   if(sideStudy){study.hidden=false;study.href=sideStudy[0]}
   study.textContent=(sideStudy?.[1]||'Inspect fine detail in 3D')+' ↗'
   if(!fish&&pickedPart?.userData.bed!=null)study.textContent='Compare the study specimen in 3D ↗'
   card.hidden=false;card.scrollTop=0
   if(fish)$('choose').value=index
 }
 function labels(){
   if(additions.length)showAnimalTools()
   $('world').classList.toggle('macro',macro.active)
   $('inspectTip').setAttribute('aria-pressed',String(macro.active))
   $('inspectTip').title=macro.active?'Return to the dive':nearSubject()?'Move closer to this organism':'Inspect the central coral up close'
   $('inspectTip').querySelector('span').textContent=macro.active?'Back to dive':'Close-up'
   icon($('inspectTip').querySelector('i'),macro.active?'left':'lens')
   $('showPolyp').hidden=!macro.active
   $('zoomIn').hidden=$('zoomOut').hidden=!macro.active&&!nearSubject()
   $('inspectTip').hidden=nearSubject()
   $('showPolyp').querySelector('span').textContent=macro.polyps?'Tips':'Polyps'
   $('showPolyp').title=macro.polyps?'Return to the growing tips':'Look at exposed polyps'
   if(macro.active){
     $('subject').hidden=true;$('tip').hidden=false
     $('tip').textContent='Acropora nasuta  ·  Drag to turn  ·  Scroll or pinch to zoom'
     return
   }
   for(const mode of ['swim','drift','follow'])$(mode).setAttribute('aria-pressed',String(diver.mode===mode))
   const fixed=diver.mode==='observe'
   $('next').hidden=$('prev').hidden=fixed
   $('who').setAttribute('aria-label',fixed?'Inspect this organism':'Inspect followed fish')
   $('release').setAttribute('aria-label',fixed?'Return to swim':'Stop following')
   $('subject').hidden=diver.mode!=='follow'&&!fixed
   $('tip').hidden=diver.mode==='follow'
   if(diver.mode==='follow'){
     $('who').textContent=diver.schoolView?'30 yellowtail fusiliers':named(diver.index)
     $('choose').value=diver.index
   }
   if(fixed){
     $('who').textContent=observing==='58'&&diver.observationMesh.userData.part==='paddle'?'Paddle weed · Halophila ovalis':observing==='60'?'Twofin flashlightfish · '+(diver.observationMesh.userData.individual+1):observing==='sand'?'Feeding on sand':observing==='station'?'Cleaning station':records.get(observing).commonName
     if(observing==='58'&&diver.observationMesh.userData.part==='nursery')
       $('who').textContent=diver.observationMesh===nursery.view?'Seagrass nursery · Sand flat':'Seagrass nursery · East channel'
     $('tip').hidden=true
   }
   $('tip').textContent=diver.mode==='drift'?'Drifting with the water · Choose Swim to stop':$('showPad').checked?'Drag to look · Tap a fish or coral to inspect':'Drag to look · Two-finger scroll or WASD to swim · Click to inspect'
 }
 function release(){
   leaveMacro();diver.swim();hideCard();labels()
 }
 function follow(i,overview=false){
   leaveMacro()
   $('notice').textContent=''
   hideCard()
   diver.follow((i+garden.allFish.length)%garden.allFish.length,overview)
   labels()
 }
 function nearestVisible(){
   let best=-1,min=Infinity
   const p=new V()
   for(const [i,f] of garden.allFish.entries()){
     p.copy(f.position).project(camera)
     if(Math.abs(p.x)>.98||Math.abs(p.y)>.98||Math.abs(p.z)>1)continue
     const score=p.x*p.x+p.y*p.y+.16*f.position.distanceToSquared(camera.position)
     if(score>=min)continue
     ray.set(camera.position,p.subVectors(f.position,camera.position).normalize())
     ray.far=f.position.distanceTo(camera.position)-.005
     if(!ray.intersectObjects(reef.rocks.concat(reef.corals,branches.mesh).filter(m=>m.visible),false).length){
       min=score;best=i
     }
     ray.far=Infinity
   }
   return best
 }
 $('follow').onclick=()=>{
   leaveMacro()
   if(selected>=0)follow(selected)
   else if(diver.index>=0)release()
   else{
     const index=nearestVisible()
     if(index>=0)follow(index)
     else notify('No fish in view. Choose Home to find the school.')
   }
 }
 function see(id,mesh=garden.sites[id],point){
   clearTimeout(noticeTimer);$('notice').textContent=''
   leaveMacro();hideCard()
   observing=id
   diver.observe(mesh,point)
   labels();canvas.focus()
 }
 function bladeClose(id,bed=garden.beds.choices.get(id).userData.bed){
   const fan=id==='20'
   pickedPart=garden.beds.patches[bed].anchors[1]
   see(id,pickedPart)
   // Look across the rolled fan or into the two rings of spines.
   diver.look(fan?-.63:-.41,fan?-.13:.12)
   diver.dolly(-pickedPart.userData.size*(fan?.32:.19))
 }
 function observingPick(){
   if(pickedPart?.userData.bed!=null||diver.observationMesh?.userData.bed!=null)
     return diver.mode==='observe'&&diver.observationMesh===pickedPart&&!branchPoint
   if(selectedId==='64'&&observing==='64'&&diver.mode==='observe')
     return !pickedPart||diver.observationMesh.userData.views===pickedPart.userData.views
   return diver.mode==='observe'&&observing===selectedId&&(!['01','12','60'].includes(selectedId)||!pickedPart||diver.observationMesh===pickedPart)
 }
 $('track').onclick=()=>{
   if(selected>=0)return selected===diver.index&&!diver.schoolView?release():follow(selected)
   if(selectedId==='01'&&pickedPart?.userData.bed==null&&!pickedPart?.userData.satellite)return macro.active?leaveMacro():startMacro(branchPoint)
   if(observingPick())return release()
   see(selectedId,pickedPart?.userData.reefId===selectedId?pickedPart:garden.sites[selectedId],pickedPart?.userData.bedCoral?branchPoint:undefined)
   branchPoint=undefined
 }
 function neighbour(step){
   const f=garden.allFish[diver.index]
   if(f?.id!=='59')return follow(diver.index+step)
   const fish=fusiliers.fish
   follow(fish[(f.number-1+step+fish.length)%fish.length].index)
 }
 $('next').onclick=()=>neighbour(1)
 $('prev').onclick=()=>neighbour(-1)
 $('who').onclick=()=>{branchPoint=undefined;pickedPart=diver.observationMesh;return diver.mode==='observe'&&observing==='sand'?inspect(garden.allFish.indexOf(garden.sand.gobies[0])):diver.mode==='observe'&&observing==='station'?inspect(garden.allFish.indexOf(garden.station.attendant)):inspect(diver.index,innerWidth/2,observing)}
 $('release').onclick=$('swim').onclick=release
 $('closeCard').onclick=()=>{hideCard();canvas.focus()}
 $('drift').onclick=()=>{
   if(diver.mode==='drift')return release()
   hideCard();diver.drift();labels()
   if(paused)notify('Resume reef life to drift with the current')
 }
 $('home').onclick=()=>{stream?.finish();leaveMacro();hideCard();if(life){setLight('Day');if(paused)ledge.dark.value=0}night?.home();diver.home();labels()}
 // The short ambience runs in a continuous audio buffer so repeating it
 // never waits for a media element to seek. Stream the longer alternatives.
 async function loadAmbience(){
   if(location.protocol!=='file:'){
     const response=await fetch('dive/garden-ambience.mp3')
     if(!response.ok)throw Error('Could not load garden ambience')
     return response.arrayBuffer()
   }
   // File URLs disallow fetch. Use the same local-script approach as the models.
   const script=document.createElement('script')
   try{
     await new Promise((resolve,reject)=>{
       script.onload=resolve
       script.onerror=reject
       script.src='dive/garden-ambience-local.js'
       document.head.appendChild(script)
     })
     return Uint8Array.from(atob(script.reefAudio),c=>c.charCodeAt(0)).buffer
   }finally{script.remove()}
 }
 const sound=$('sound'),volume=$('reefVolume'),soundtrack=$('reefTrack')
 let syncPlayback
 if(sound){
   const track=new Audio()
   track.preload='none'
   track.loop=true
   let enabled=sound.getAttribute('aria-pressed')==='true',request=0,context,gain,decoded,loop
   // A browser can leave resume() pending until a real interaction.
   // Listen only while waiting, and let the mute and pause controls win.
   const gestures=['pointerdown','pointerup','keydown','click']
   function retrySound(event){
     if(!event.isTrusted||sound.contains(event.target)||$('pause').contains(event.target))return
     syncSound()
   }
   function waitForGesture(wait){
     for(const type of gestures){
       if(wait)document.addEventListener(type,retrySound,true)
       else document.removeEventListener(type,retrySound,true)
     }
   }
   async function playAmbience(id){
     if(!context){
       context=new AudioContext()
       gain=context.createGain()
       gain.gain.value=Number(volume.value)/100
       gain.connect(context.destination)
     }
     if(context.state!=='running')waitForGesture(true)
     await context.resume()
     if(id!==request)return
     waitForGesture(false)
     if(loop)return
     decoded??=loadAmbience().then(data=>context.decodeAudioData(data))
     const buffer=await decoded
     if(id!==request)return
     loop=context.createBufferSource()
     loop.buffer=buffer
     loop.loop=true
     loop.connect(gain)
     loop.start()
   }
   async function syncSound(){
     const id=++request
     waitForGesture(false)
     sound.setAttribute('aria-pressed',String(enabled))
     sound.title=enabled?'Mute reef soundtrack':'Play reef soundtrack'
     icon(sound.querySelector('i'),enabled?'sound':'muted')
     const playing=enabled&&!document.hidden&&!paused
     const ambient=soundtrack.value==='garden-ambience'
     if(!playing||!ambient)context?.suspend()
     if(!playing||ambient)track.pause()
     if(!playing)return
     try{
       if(ambient)await playAmbience(id)
       else{
         if(!track.src)track.src=soundtrack.value==='blue-current'?'dive/blue-current.mp3':'dive/reef-drift.mp3'
         await track.play()
       }
     }catch(error){
       if(id!==request)return
       if(error.name==='NotAllowedError'){
         waitForGesture(true)
         return
       }
       enabled=false
       decoded=null
       syncSound()
       track.removeAttribute('src')
       notify('Soundtrack unavailable · Tap the speaker to try again')
     }
   }
   soundtrack.onchange=()=>{
     track.pause()
     track.removeAttribute('src')
     track.load()
     syncSound()
   }
   volume.oninput=()=>{
     const level=Number(volume.value)/100
     track.volume=level
     if(gain)gain.gain.setTargetAtTime(level,context.currentTime,.015)
   }
   volume.oninput()
   sound.onclick=()=>{
     enabled=!enabled
     if(enabled&&!Number(volume.value)){volume.value=volume.defaultValue;volume.oninput()}
     syncSound()
     if(enabled&&paused)notify('Resume reef life to hear the soundtrack')
   }
   document.addEventListener('visibilitychange',syncSound)
   syncPlayback=syncSound
 }
 $('pause').onclick=()=>{
   paused=!paused
   syncPlayback?.()
   icon($('pause').querySelector('i'),paused?'play':'pause')
   $('pause').querySelector('span').textContent=paused?'Resume':'Pause'
   $('pause').setAttribute('aria-pressed',String(paused))
   $('pause').title=paused?'Resume reef life':'Pause reef life'
   notify(paused?'Reef paused · You can still move':'Reef life resumed')
   resetStats()
 }
 function openObservation(id){
   $('lookFirst').checked=true
   document.querySelector('#encounters [data-id="'+id+'"]')?.click()
 }
 const initialWatch=new URLSearchParams(location.search).get('watch')
 let grassView=initialWatch==='58'&&new URLSearchParams(location.search).get('part')
 let wrasseView=initialWatch==='19'&&new URLSearchParams(location.search).get('part')==='swim'
 let startBlade=new URLSearchParams(location.search).get('part')==='blade'
 let startFeeding=initialWatch==='64'&&new URLSearchParams(location.search).get('part')==='polyp'
 let slugView=initialWatch==='31'&&new URLSearchParams(location.search).get('part')
 $('lookFirst').checked=!!initialWatch
 const nearStation=!!garden.station.client
 const subjects=garden.sand?[...reefRecords.slice(30),...reefRecords.slice(20,30),...reefRecords.slice(10,20),...reefRecords.slice(0,10)]:nearStation?[...reefRecords.slice(10,20),...reefRecords.slice(0,10)]:reefRecords.slice(0,10)
 for(const o of subjects){
   const id=o.id, i=garden.allFish.findIndex((f,k)=>fishId(k)===id)
   if(id!=='01'&&i<0&&!garden.sites[id])continue
   if(id==='01'||id==='11'||id==='21'||id==='50'||id==='48'||id==='31'||id==='36'||id==='61'){
     const h=document.createElement('h3')
     h.textContent=id==='36'?'Foraging on the reef flat':id==='61'?'Living habitat':id==='31'?'Rock terraces and the night ledge':id==='48'?'Shark, remora and east channel':id==='50'?'Turtle and seahorses':id==='21'?'03  ·  Where the sand comes from':id==='01'?'01  ·  Sheltered garden':'02  ·  Cleaning station'
     $('encounters').append(h)
   }
   const b=document.createElement('button')
   b.dataset.id=id
   b.innerHTML='<b>'+id+'</b>'+o.commonName+'<small>'+(i<0?'Inspect':'Follow')+'</small>'
   b.onclick=()=>{
     panel.close();resetInput();pickedPart=branchPoint=null
     const watching=$('lookFirst').checked
     if(watching&&nearStation&&(id==='18'||id==='19'&&!wrasseView))$('stationView').click()
     else if(i>=0){
       follow(i,id==='59')
       if(watching&&id!=='40')diver.dolly(({'03':.18,'07':.105,'09':.145,'10':.15,'14':.105,'28':.059})[id]||0)
     }
     else if(id==='58'&&nursery&&grassView==='nursery'){
       see(id,nursery.view)
       grassView=null
     }
     else if(id==='58'&&meadow&&(grassView==='bubble'||grassView==='paddle')){
       const root=garden.sites[id].userData.focus
       see(id,grassView==='bubble'?meadow.followBubble(root):meadow.paddleStand)
       grassView=null
     }
     else if(garden.beds&&startBlade&&id===initialWatch&&(id==='20'||id==='24')){
       startBlade=false;bladeClose(id)
     }
     else if(garden.beds?.choices.has(id)&&(id==='57'||new URLSearchParams(location.search).get('bed')===id)){
       pickedPart=garden.beds.choices.get(id);see(id,pickedPart)
     }
     else if(id==='31'&&ledge&&(slugView==='horns'||slugView==='crawl')){
       see(id,ledge.states[31][slugView]);slugView=null
     }
     else if(id==='64'&&startFeeding){
       startFeeding=false;see(id,garden.sites[id].userData.views.polyp)
     }
     else if(id==='60'){setLight('Night');night.resume();see(id)}
     else if(id==='01')startMacro()
     else see(id)
     if($('lookFirst').checked){
       $('question').textContent=(life&&life.mode.time!=='Day'&&window.reefNightNotes?.[id]?.question)||window.reefObservations?.[id]?.observe||o.inspector.question
       if(id==='19'&&wrasseView){
         wrasseView=false
         $('question').textContent='Watch the fins just behind the gills. How do they change when the wrasse slows for a cleaning visit?'
       }
       if(id==='62'&&life?.mode.time==='Day')
         $('question').textContent='Can you spot the shark under the rock? Choose Night walk to watch him step out, then Above to follow the bend along his back.'
       if(id==='31'&&diver.observationMesh?.userData.part==='horns')
         $('question').textContent='Watch the two yellow horns. Do they dip equally far? Which one rises first?'
       if(id==='58'&&diver.observationMesh?.userData.part==='paddle')
         $('question').textContent='Find two oval leaves that share a base. Can you trace the fine veins from the centre to the edge?'
       if(id==='58'&&diver.observationMesh?.userData.part==='bubble')
         $('question').textContent='Watch the bubble grow on the blade. Which way does the current carry it once it breaks free?'
       if(id==='58'&&diver.observationMesh?.userData.part==='nursery')
         $('question').textContent=nursery.notes.question
       if(id==='31'&&diver.observationMesh?.userData.part==='crawl')
         $('question').textContent='Follow the grey foot over the rock. Where is the tail when the head starts down the other side?'
       $('questionBox').hidden=false
       $('notesNow').onclick=()=>inspect(i,innerWidth/2,id)
       $('dismissQuestion').onclick=()=>{$('questionBox').hidden=true}
       canvas.focus()
     }else if(innerWidth>680)inspect(i,innerWidth/2,id)
   }
   $('encounters').append(b)
 }
 $('explore').onclick=()=>showPanel('list')
 function showAnimalTools(){
   const table=!macro.active&&diver.mode==='observe'&&observing==='11'
   const bed=diver.mode==='observe'&&!macro.active?diver.observationMesh?.userData.bed:undefined
   const cauliflower=bed==null&&!macro.active&&diver.mode==='observe'&&observing==='12'
   const meadowView=observing==='58'&&diver.mode==='observe'&&!macro.active
   const stationView=observing==='station'&&diver.mode==='observe'&&!macro.active
   const clam=observing==='08'&&diver.mode==='observe'&&!macro.active
   const atLantern=diver.mode==='observe'&&!macro.active&&observing==='60'
   const atRock=diver.mode==='observe'&&!macro.active&&ledge?.states[observing]
   const atSponge=!macro.active&&diver.mode==='observe'&&observing==='61'
   const atHydroid=!macro.active&&diver.mode==='observe'&&observing==='64'
   const atBlades=!!garden.beds&&!macro.active&&diver.mode==='observe'&&(observing==='20'||observing==='24')
   const id=atHydroid||atSponge||atRock||table||cauliflower||meadowView||clam?observing:diver.index>=0&&!macro.active?fishId(diver.index):null
   const host=$('animalTools')
   const plankton=['03','07','14'].includes(id)
   const grazing=['09','10','26','27'].includes(id)
   host.hidden=!stationView&&!plankton&&!grazing&&!atBlades&&!atLantern&&!atRock&&bed==null&&!table&&!cauliflower&&!clam&&id!=='36'&&id!=='19'&&id!=='28'&&+id<40
   $('findAnimals').hidden=macro.active||diver.mode==='follow'||diver.mode==='observe'
   if(host.hidden)return
   const animal=garden.allFish[diver.index]
   host.replaceChildren()
   function action(text,run){
     const btn=document.createElement('button')
     btn.textContent=text;btn.onclick=()=>{run();canvas.focus()}
     host.append(btn)
     return btn
   }
   if(stationView){
     action('Follow wrasse',()=>{
       $('questionBox').hidden=true
       follow(garden.allFish.indexOf(garden.station.client))
     })
     return
   }
   function shelterCue(run){
     action('Shelter',()=>{
       if(school.dark>.52)return notify('Watch them emerge in daylight.')
       if(paused)$('pause').click()
       run()
     }).title='Give the fish a brief alarm cue and watch for their return.'
   }
   if(id==='28'){
     shelterCue(()=>animal.seekCover())
     if(nursery)action('Nursery',()=>see('58',nursery.view))
     return
   }
   if(animal?.juvenile){
     shelterCue(()=>{animal.bed.cue=.85})
     action('Nursery',()=>see('58',animal.bed.view))
     action('Follow adult',()=>follow(garden.allFish.findIndex(a=>a.id===id)))
     return
   }
   if(plankton||grazing){
     action(plankton?'Add plankton':'Next feeding patch',()=>{
       if(animal.shelter>.34)return notify('Try again in daylight when this fish is feeding.')
       if(paused)$('pause').click()
       if(plankton){
         school.releasePlankton(animal)
         notify('Watch for a short dart towards a drifting speck.')
       }else{
         const leader=id==='26'?garden.sand.foxes[0]:animal
         if(!leader.travelling)leader.moveBy=0
         notify(leader.travelling?'Follow the crossing to the next patch.':'Watch for the fish to lift away and cross the reef.')
       }
     })
     if(id==='14')action('Shelter',()=>{night.resume();garden.station.shelterCue()})
     action('Reverse flow',reverseFlow)
     return
   }
   if(atHydroid){
     hydroidViews(diver.observationMesh.userData,action)
     const feeding=diver.observationMesh.userData.feeding
     if(feeding)action('Add plankton',()=>{
       feeding.release();night.resume()
       notify('Zooplankton released upstream')
     })
     action('Reverse flow',reverseFlow)
     action('Field notes',()=>{pickedPart=diver.observationMesh;inspect(-1,innerWidth/2,'64')}).dataset.hydroidNotes=''
     return
   }
   if(atSponge){
     action('Thorny seahorse',()=>follow(garden.allFish.findIndex(a=>a.id==='52')))
     action('Sponge notes',()=>{pickedPart=garden.sites['61'];inspect(-1,innerWidth/2,'61')})
     return
   }
   if(atLantern){
     action('Wider view',()=>night.place('ledge'))
     action('Next fish',()=>night.next(diver.observationMesh))
     action('Time 10 s',()=>night.timeTrial(diver.observationMesh))
     action(night.state.prey?'Remove prey':'Add prey',()=>{night.prey(!night.state.prey);showAnimalTools()})
     return
   }
   if(clam){
     const animal=garden.sites['08'].userData
     for(const [key,label] of [['shell','Shell'],['reef','In reef']]){
       const button=action(label,()=>{diver.detail(key);showAnimalTools()})
       button.setAttribute('aria-pressed',String(animal.pocket.visible===(key==='reef')))
     }
     action('Pass shadow',()=>{
       if(paused)$('pause').click()
       animal.passShadow()
     })
     return
   }
   if(atRock){
     const live=run=>{if(paused)$('pause').click();run()}
     if(id==='31'){
       const horns=diver.observationMesh===atRock.horns,crawl=diver.observationMesh===atRock.crawl
       action(crawl?'Whole slug':'Crawl',()=>see(id,crawl?atRock.target:atRock.crawl))
       action('Ridges',()=>see(id,{userData:{...atRock.target.userData,tilt:1.21,size:.068}}))
       action(horns?'Whole slug':'Horns',()=>see(id,horns?atRock.target:atRock.horns))
     }
     if(id==='32')action('Move biofilm',()=>live(()=>{life.moveFilm();notify('Track an arm against the green patch. Motion is sped up.')}))
     if(id==='33')action('Pass shadow',()=>live(()=>life.shadow()))
     if(+id>=34){
       const wide=diver.observationMesh===ledge.cave
       action(wide?'Close view':'Both fish',()=>see(id,wide?atRock.target:ledge.cave))
       action(life.mode.prey?'Hide prey':'Add prey',()=>live(()=>{
         life.mode.prey=!life.mode.prey;showAnimalTools()
         notify(life.mode.prey?'Prey will appear at night':'Prey removed · Watch the cave entrance')
       }))
     }
     if(+id<34){
       const wide=diver.observationMesh?.userData.size>atRock.target.userData.size
       action(wide?'Close view':'Wider view',()=>see(id,wide?atRock.target:{userData:{...atRock.target.userData,size:id==='31'?.326:.57}}))
     }
     for(const light of ['Day','Dusk','Night','Dawn']){
       const b=action(light,()=>live(()=>setLight(light)))
       b.dataset.light=light;b.setAttribute('aria-pressed',String(life.mode.time===light))
     }
     return
   }
   const setPart=key=>{
     if(cauliflower&&key==='shelter'){
       if(paused)$('pause').click()
       if(diver.observationMesh!==garden.station.shelter)diver.observe(garden.station.shelter)
       garden.station.shelterCue()
     }
     diver.detail(key)
     for(const b of host.querySelectorAll('[data-part]'))b.setAttribute('aria-pressed',String(b.dataset.part===key))
   }
   if(atBlades){
     const patch=garden.beds.patches[bed??garden.beds.choices.get(observing).userData.bed]
     const close=bed!=null&&diver.observationMesh!==patch.target
     action(close?'Whole bed':observing==='20'?'Fan close-up':'Crown close-up',()=>{
       if(close){pickedPart=patch.target;see(patch.id,pickedPart)}
       else bladeClose(patch.id,bed)
     })
     if(bed==null)return
   }
   if(bed!=null){
     const list=garden.beds.patches
     const go=n=>{
       const b=list[(bed+n+list.length)%list.length]
       pickedPart=b.target
       see(b.id,b.target)
       notify((b.target.userData.bed+1)+' of '+list.length+' · '+records.get(b.id).commonName)
     }
     action('Previous bed',()=>go(-1))
     action('Next bed',()=>go(1))
     if(observing!=='57')action('Study specimen',()=>{pickedPart=null;if(observing==='01')startMacro();else see(observing)})
     return
   }
   if(id==='19'){
     for(const [key,text] of [['whole','Whole fish'],['face','Face'],['above','Fins from above']]){
       const button=action(text,()=>setPart(key))
       button.dataset.part=key
       button.setAttribute('aria-pressed',String(key==='whole'))
     }
     action('Station',()=>$('stationView').click())
     return
   }
   if(id==='59'){
     const switchTo=part=>{diver.detail(part);labels()}
     action('School',()=>switchTo('school')).setAttribute('aria-pressed',String(diver.schoolView))
     action('Fish '+number(animal.number-1),()=>switchTo('whole')).setAttribute('aria-pressed',String(!diver.schoolView))
     action('Plankton',()=>{
       if(paused)$('pause').click()
       fusiliers.feed()
       notify('Watch for a quick bite as a fish reaches a drifting speck.')
     })
     action('Reverse flow',reverseFlow)
     return
   }
   if(id==='58'){
     const view=diver.observationMesh.userData
     const point=view.origin||view.focus
     const home=garden.sites['58'].userData.focus
     const local=point.distanceToSquared(home)<.066
     if(view.part==='nursery'){
       const bed=view.nursery
       shelterCue(()=>{bed.cue=.85})
       action('Next nursery',()=>see('58',meadow.nurseries.find(b=>b!==bed).view))
       action('Glidergoby',()=>follow(garden.allFish.indexOf(garden.sand.gobies[0])))
       action('Goatfish',()=>follow(garden.allFish.findIndex(f=>f.id==='36')))
       action('Meadow',()=>see('58',meadow.targetAt(point.x,point.y,.84)))
       return
     }
     action('Blades',()=>see('58',local?garden.sites['58']:meadow.targetAt(point.x,point.y,.15)))
     action('Paddle weed',()=>see('58',local?meadow.paddleStand:meadow.paddleAt(point.x,point.y)))
       .setAttribute('aria-pressed',String(view.part==='paddle'))
     action('Meadow',()=>see('58',meadow.targetAt(point.x,point.y,.84)))
     if(nursery)action('Nursery',()=>see('58',nursery.view))
     action('Follow bubble',()=>{
       if(life&&life.mode.time!=='Day')setLight('Day')
       if(paused)$('pause').click()
       see('58',meadow.followBubble(point))
     }).setAttribute('aria-pressed',String(view.part==='bubble'))
     action('Reverse flow',reverseFlow)
     action('Cuttlefish',()=>follow(garden.allFish.findIndex(a=>a.id==='40')))
     return
   }
   if(id==='40'){
     for(const [key,text] of [['whole','Whole'],['above','Above'],['skin','Skin'],['arms','Arms']])action(text,()=>setPart(key)).dataset.part=key
     host.firstElementChild.setAttribute('aria-pressed','true')
     const toggle=action('Flatten skin',()=>{animal.flat=!animal.flat;sync()})
     function sync(){
       toggle.textContent=animal.flat?'Restore skin':'Flatten skin'
       toggle.setAttribute('aria-pressed',String(animal.flat))
     }
     toggle.title='Pause over coral to compare the same pattern with the skin raised or flattened.'
     sync()
     return
   }
   if(id==='36'||id==='62'||id==='63'){
     const views=[['whole','Whole'],['face','Face']]
     if(id==='36')views.push(['barbels','Barbels'])
     if(id==='62')views.push(['gills','Eye & gills'],['mouth','Mouth'],['feet','Walking fins'],['above','Above'])
     for(const [key,text] of views)action(text,()=>setPart(key)).dataset.part=key
     if(id==='62'){
       action('Night walk',()=>{
         if(paused)$('pause').click()
         if(night)night.state.lamp=1
         setLight('Night')
       })
       action('Day',()=>{if(paused)$('pause').click();setLight('Day')})
     }
     if(id==='36'&&nursery)action('Nursery',()=>see('58',nursery.view))
     host.firstElementChild.setAttribute('aria-pressed','true')
     return
   }
   if(id==='48'||id==='56'){
     for(const [key,text] of [['whole','Whole'],['face',id==='56'?'Head disc':'Face']])action(text,()=>setPart(key)).dataset.part=key
     host.firstElementChild.setAttribute('aria-pressed','true')
     if(id==='48')action('Follow remora',()=>follow(garden.allFish.findIndex(a=>a.id==='56')))
     else action('Change host',()=>{if(paused)$('pause').click();animal.transfer()})
     return
   }
   const parts=table?[['whole','Whole'],['polyps','Polyps'],['below','Below']]:
     cauliflower?[['whole','Whole'],['polyps','Polyps'],['shelter','Shelter']]:
     [['whole','Whole'],['face','Face'],['grip','Tail grip']]
   if(id==='52')parts.push(['sponge','Sponge'])
   for(const [key,text] of parts){
     if(key==='grip'&&id==='50')continue
     action(text,()=>setPart(key)).dataset.part=key
   }
   host.firstElementChild.setAttribute('aria-pressed','true')
   if(cauliflower){
     host.querySelector('[data-part="shelter"]').title='Give the humbugs a brief alarm cue. Where do they go?'
     action('Guard crab',()=>see('13')).title='Find the crab on a different colony'
   }
   if(id==='50'){
     action('Grazing patch',()=>{
       if(paused)$('pause').click()
       setPart('whole');animal.cueFood()
     })
     const air=action('Surface for air',()=>{
       if(paused)$('pause').click()
       hideCard()
       setPart('whole')
       animal.cueAir()
       notify('Which part of the turtle reaches the air first?')
     })
     air.id='cueAir'
     air.title='Watch the turtle surface for air (J)'
     air.setAttribute('aria-keyshortcuts','J')
     action('Wink',()=>{
       if(paused)$('pause').click()
       setPart('face');animal.cueWink()
       notify('A playful animation · not a natural signal')
     }).title='A playful animation for the class'
   }
   if(id==='52')action('Change perch',()=>{
     if(paused)$('pause').click()
     if(!animal.changePerch())notify('Watch the tail as the seahorse changes its grip.')
   })
   if(id!=='50')action('Reverse flow',reverseFlow)
 }
 function setLight(value){
   life.mode.time=value
   night?.change(value)
   if(frames&&value!=='Day')night?.optic.prepare(renderer,camera,true)
   $('ledgeLight').value=value
   for(const b of document.querySelectorAll('[data-light]'))b.setAttribute('aria-pressed',String(b.dataset.light===value))
   $('lightLabel').hidden=!!night||value==='Day'
   $('lightLabel').textContent=value+' · Observation light'
 }
 if(life){
   $('ledgeLight').onchange=()=>{setLight($('ledgeLight').value);night?.resume()}
   for(const b of document.querySelectorAll('[data-stop]'))b.onclick=()=>openObservation(b.dataset.stop)
   $('reefSearch').oninput=()=>{
     const query=$('reefSearch').value.toLowerCase().trim()
     let count=0
     for(const b of $('encounters').querySelectorAll('[data-id]')){
       const r=records.get(b.dataset.id)
       b.hidden=![r.id,r.commonName,r.scientificName,r.group,r.zone,r.inspector.fact,r.inspector.question].join(' ').toLowerCase().includes(query)
       if(!b.hidden)count++
     }
     for(const h of $('encounters').querySelectorAll('h3'))h.hidden=!!query
     $('noResults').hidden=count!==0
   }
 }
 function reverseFlow(){
     $('current').value=school.flowX>0?'-.082':'.10'
     $('current').onchange()
     if(paused)$('pause').click()
     notify('Current flowing '+(school.flowX>0?'right':'left'))
 }
 if(additions.length)for(const button of $('findAnimals').querySelectorAll('button')){
   button.onclick=()=>{
     const id=button.dataset.follow
     const index=garden.allFish.findIndex(f=>f.id===id)
     if(ledge?.states[id])openObservation(id)
     else if(index>=0)follow(index,id==='59')
   }
 }
 function showPanel(settings){
   resetInput()
   $('directory').hidden=settings!=='list'
   $('guidePanel').hidden=settings!==false
   $('settingsPanel').hidden=settings!==true
   panel.showModal()
   panel.scrollTop=0
 }
 $('showHelp').onclick=()=>{$('settingsPanel').hidden=true;$('guidePanel').hidden=false;panel.scrollTop=0}
 if(garden.sand){
   $('sandView').onclick=()=>{panel.close();leaveMacro();hideCard();observing='sand';diver.observe({userData:{size:.56,focus:garden.sand.focus,reefId:'sand'}});labels();canvas.focus()}
 }
 if(nearStation){
   $('stationView').onclick=()=>{
     panel.close();leaveMacro();hideCard()
     const spot={userData:{size:.295,focus:garden.homes['18'],reefId:'station'}}
     observing='station'
     diver.observe(spot);labels();canvas.focus()
   }
 }
 const aboutDialog=$('aboutDialog')
 $('about')?.addEventListener('click',resetInput)
 aboutDialog?.addEventListener('close',resetStats)
 $('settings').onclick=()=>showPanel(true)
 $('help').onclick=()=>showPanel(false)
 $('chooseGo').onclick=()=>{panel.close();follow(Number($('choose').value))}
 $('current').onchange=()=>{school.flowX=Number($('current').value)}
 $('closePanel').onclick=()=>panel.close()
 document.querySelectorAll('.done').forEach(b=>b.onclick=()=>panel.close())
 panel.onclose=()=>{canvas.focus();resetStats()}
 $('showPad').checked=matchMedia('(any-pointer:coarse)').matches
 $('showPad').onchange=()=>{$('world').classList.toggle('pads',$('showPad').checked);labels()}
 $('showPad').onchange()
 $('reduce').checked=matchMedia('(prefers-reduced-motion: reduce)').matches
 $('reduce').onchange=()=>{macro.reduced=diver.reduced=$('reduce').checked}
 $('reduce').onchange()
 const motionKeys=['ArrowUp','ArrowDown','ArrowLeft','ArrowRight','KeyW','KeyA','KeyS','KeyD','KeyE','KeyQ','KeyI','KeyJ','KeyK','KeyL','ShiftLeft','ShiftRight']
 addEventListener('keydown',event=>{
   if(event.target.closest('textarea,select,input,#nightKit,dialog')||document.querySelector('dialog[open]'))return
   if($('world').inert||panel.open||event.metaKey||event.ctrlKey||event.altKey)return
   if(event.code==='KeyJ'&&!macro.active&&garden.allFish[diver.index]?.id==='50'){
     event.preventDefault()
     if(!event.repeat)$('cueAir').click()
     return
   }
   if(motionKeys.includes(event.code)){keys.add(event.code);event.preventDefault();return}
   if(event.repeat)return
   if(additions.length&&/^(Digit|Numpad)[789]$/.test(event.code)){
     event.preventDefault()
     document.querySelector('[data-follow="'+(43+Number(event.code.slice(-1)))+'"]').click()
   }
   if(event.code==='Space'&&!event.target.closest('button,a,input,select')){event.preventDefault();$('pause').click()}
   if(event.code==='Escape'){if(!$('card').hidden)hideCard();else if(macro.active)leaveMacro();else release()}
   if(event.code==='Home'){event.preventDefault();$('home').click()}
   if(event.code==='KeyF')$('follow').click()
   if(event.code==='Equal'||event.code==='NumpadAdd')nearSubject()?moveCloser(-1):view().dolly(-.055)
   if(event.code==='Minus'||event.code==='NumpadSubtract')nearSubject()?moveCloser(1):view().dolly(.055)
 })
 addEventListener('keyup',e=>keys.delete(e.code))
 for(const button of document.querySelectorAll('[data-key]')){
   button.onpointerdown=e=>{
     e.preventDefault()
     button.setPointerCapture(e.pointerId);keys.add(button.dataset.key)
   }
   button.onlostpointercapture=button.onpointercancel=button.onpointerup=()=>keys.delete(button.dataset.key)
   button.oncontextmenu=e=>e.preventDefault()
 }
 const pointers=new Map()
 const heldCtrl=new Set()
 let pinchScale=0, ignoreWheelUntil=0
 function resetInput(){
   keys.clear();pointers.clear();heldCtrl.clear()
   pinchScale=ignoreWheelUntil=0
   diver.stopScroll()
 }
 addEventListener('blur',resetInput)
 addEventListener('keydown',e=>{if(e.key==='Control')heldCtrl.add(e.code)})
 addEventListener('keyup',e=>{if(e.key==='Control')heldCtrl.delete(e.code)})
 const span=()=>{const [a,b]=pointers.values();return Math.hypot(a.x-b.x,a.y-b.y)}
 canvas.onpointerdown=e=>{
   if(e.button!==0)return
   canvas.focus();canvas.setPointerCapture(e.pointerId)
   pointers.set(e.pointerId,{x:e.clientX,y:e.clientY,ox:e.clientX,oy:e.clientY,moved:false})
   if(pointers.size>1)for(const pt of pointers.values())pt.moved=true
 }
 canvas.onpointermove=e=>{
   const pt=pointers.get(e.pointerId)
   if(!pt)return
   const multi=pointers.size===2, dist=multi?span():0
   const dx=e.clientX-pt.x,dy=e.clientY-pt.y
   pt.x=e.clientX;pt.y=e.clientY
   if(multi)scrollView(0,(dist-span())*.0015)
   if(Math.hypot(pt.x-pt.ox,pt.y-pt.oy)>5)pt.moved=true
   if(!multi&&pt.moved)view().look(dx*.0042,dy*.0042)
 }
 canvas.onpointerup=e=>{
   const pt=pointers.get(e.pointerId)
   pointers.delete(e.pointerId)
   if(pt&&!pt.moved)pick(pt.x,pt.y)
 }
 canvas.onpointercancel=canvas.onlostpointercapture=e=>pointers.delete(e.pointerId)
 // Use gesture deltas over the water only. Preserve keyboard zoom and panel scrolling.
 const limit=(n,max)=>T.MathUtils.clamp(n,-max,max)
 canvas.addEventListener('wheel',e=>{
   if(panel.open||e.metaKey||e.altKey||(e.ctrlKey&&heldCtrl.size))return
   if(e.cancelable)e.preventDefault()
   if(pointers.size>1||pinchScale||performance.now()<ignoreWheelUntil)return
   const mode=e.deltaMode
   const unit=mode===1?16:mode===2?canvas.clientHeight:1
   if(e.ctrlKey){
     // A trackpad pinch can arrive as a wheel event with the control flag.
     scrollView(0,limit(e.deltaY*unit*.0021,.11))
     return
   }
   const dx=e.deltaX*unit,dy=e.deltaY*unit
   // Ignore small cross-axis noise while preserving deliberate diagonals.
   const across=Math.abs(dx)<.12*Math.abs(dy)?0:limit(dx*.00086,.11)
   const along=Math.abs(dy)<.12*Math.abs(dx)?0:limit(dy*.00067,.16)
   scrollView(across,along)
 },{passive:false})
 // WebKit reports cumulative scale. Use the ratio since the last event so
 // the distance is independent of event frequency. Touch already has pointers.
 function onGesture(e){
   if(panel.open)return
   if(e.cancelable)e.preventDefault()
   if(e.type==='gestureend'){
     pinchScale=0
     ignoreWheelUntil=performance.now()+75
     return
   }
   const scale=Number.isFinite(e.scale)&&e.scale>0?e.scale:1
   if(e.type==='gesturechange'&&pinchScale&&pointers.size<2){
     scrollView(0,limit(-.21*Math.log(scale/pinchScale),.11))
   }
   pinchScale=scale
 }
 for(const name of ['gesturestart','gesturechange','gestureend'])canvas.addEventListener(name,onGesture,{passive:false})
 const windows=[],performanceLog=[]
 let low=0,high=0,hold=0,liftAfter=0,trialUntil=0,elapsedWindow=0,steadyThirty=0,goal=60,fastSixty=0
 let checkFrom=0,samples=0,late=0,aligned=false,overBudget=false
 function resetStats(){
   windows.length=0;low=high=steadyThirty=elapsedWindow=fastSixty=0;hold=performance.now()+6000
   checkFrom=hold-5400;samples=late=0
 }
 function resize(){
   camera.aspect=innerWidth/innerHeight
   camera.fov=T.MathUtils.clamp(THREE.MathUtils.radToDeg(2*Math.atan(.39/camera.aspect)),30,71)
   camera.updateProjectionMatrix()
   const ratio=Math.min(devicePixelRatio,[1,1.25,1.75][level],Math.sqrt(3200000/(innerWidth*innerHeight)))
   // Keep the display surface stable on compact Retina screens. Resizing
   // a live WebGL canvas on quality changes can blank the WebKit layer.
   // Vary the reef targets instead, using the existing lens to present them.
   const retina=devicePixelRatio>=2&&Number.isInteger(devicePixelRatio)&&innerWidth*innerHeight<=1100000
   aligned=retina&&level===0&&!overBudget
   const density=aligned?1:ratio*[.68,.91,1][level]
   renderSize.set(Math.max(1,Math.floor(innerWidth*density)),Math.max(1,Math.floor(innerHeight*density)))
   $('world').classList.toggle('lightView',level===0)
   canvas.classList.toggle('aligned',aligned)
   const output=retina?1:density
   if(canvas.width!==Math.floor(innerWidth*output)||canvas.height!==Math.floor(innerHeight*output))
     renderer.setDrawingBufferSize(innerWidth,innerHeight,output)
   resetStats()
 }
 function measure(now,ms){
   if(document.hidden||panel.open||paused||$('quality').value!=='auto'||ms<=0)return
   // Catch sustained overload early, including after a quality change.
   // Leave a steady 30 Hz display and isolated decode spikes alone.
   if((level>0||aligned)&&now>=checkFrom){
     samples++
     if(ms>40)late++
     if(now-checkFrom>=1100&&samples>=8){
       if(late>=.6*samples){
         if(aligned)overBudget=true
         else level--
         liftAfter=now+60000;resize();return
       }
       checkFrom=now;samples=late=0
     }
   }
   if(now<hold)return
   windows.push(ms); elapsedWindow+=ms
   if(elapsedWindow<2000)return
   const fps=1000*windows.length/elapsedWindow
   const p90=windows.sort((a,b)=>a-b)[Math.ceil(windows.length*.9)-1]
   if(location.hash==='#check'){
     if(performanceLog.length>80)performanceLog.shift()
     performanceLog.push({level,subject:diver.index>=0?fishId(diver.index):null,fps:+fps.toFixed(1),p90:+p90.toFixed(1)})
   }
   const seconds=elapsedWindow/1000
   elapsedWindow=windows.length=0
   // A display paced at a steady 30 Hz cannot report 60 Hz on a faster GPU.
   // Retain detail when stable, try one extra tier after 30 s and roll back on a slow trial.
   const paced=Math.abs(30-fps)<.75 && p90<35.2
   steadyThirty=paced?steadyThirty+seconds:0
   if(steadyThirty>=4)goal=30
   const fast=fps>=57&&p90<=18.5
   fastSixty=fast?fastSixty+1:0
   if(fastSixty>=5)goal=60
   low=(goal===60?(fps<50||p90>23):(fps<27||p90>41))?low+1:0
   high=(goal===60?fast:(fps>=38&&p90<=29))?high+1:0
   if(low>=2){
     if(level>0){
       if(now<trialUntil)liftAfter=now+60000
       level--;resize()
     }else if(goal===60){goal=30;resetStats()}
   }else if((high>=5||steadyThirty>=30)&&level<2&&now>liftAfter){
     level++;resize();trialUntil=now+14000
   }
 }
 $('quality').onchange=()=>{level=$('quality').value==='auto'?1:Number($('quality').value);resize()}
 addEventListener('resize',resize)
 document.addEventListener('visibilitychange',()=>{resetInput();previous=0;accumulator=0;resetStats()})
 canvas.addEventListener('webglcontextlost',e=>{
   e.preventDefault()
   $('waiting').hidden=false
   $('waiting').innerHTML='The 3D view was interrupted. <a href="reef-guide.html">Open the film instead</a>.'
 })
 canvas.addEventListener('webglcontextrestored',()=>{
   renderer.shadowMap.needsUpdate=true
   $('waiting').hidden=true
   resetStats()
 })
 function draw(now){
   const elapsed=previous?(now-previous):0
   const dt=Math.max(0,Math.min(.15,elapsed*.001))
   previous=now
   if(document.hidden||aboutDialog?.open){requestAnimationFrame(draw);return}
   measure(now,elapsed)
   if(school.opening&&(!stream.revealing||diver.reduced||macro.active||diver.mode!=='swim'||keys.size||
       selected>=0||life?.mode.time!=='Day'||time>19))school.opening=false
   let simulated=0
   if(!paused&&!panel.open){
     accumulator+=dt*(night?.rate()||1)
     while(accumulator>=1/60){
       if(nursery)garden.sand.diverAt=diver.mode==='swim'&&!macro.active?camera.position:null
       school.step(1/60)
       garden.step(1/60,time)
       fusiliers?.step(1/60)
       life?.step(1/60)
       // Sample the actual armatures before water is disturbed. Grouping
       // several simulation ticks in a frame must not change the wake.
       if(night){
         for(const f of wakeSwimmers)f.update(1/60,time+1/60,school.current,level,
           !macro.active&&diver.index===f.root.userData.fishIndex,macro.active,accumulator<2/60)
         school.fish.forEach((f,i)=>swimmers[i].userData.swim(time+1/60,f.speed,f.turn,f.bite))
         night.step(1/60)
       }
       nursery?.step(1/60)
       meadow?.step(time+1/60,1/60,!life||life.mode.time==='Day')
       time+=1/60
       simulated+=1/60
       accumulator-=1/60
     }
   }
   for(const f of additions){
     if(night&&simulated&&wakeSwimmers.includes(f))continue
     const following=!macro.active&&diver.index===f.root.userData.fishIndex
     if(f.id==='40'&&!following)f.flat=false
     f.update(simulated,time,school.current,level,following,macro.active)
   }
   if(simulated||frames===0){
     school.fish.forEach((f,i)=>{
       const o=swimmers[i]
       o.position.copy(f.position)
       lateral.crossVectors(up,f.heading).normalize()
       dorsal.crossVectors(f.heading,lateral)
       basis.makeBasis(f.heading,lateral,dorsal)
       o.quaternion.setFromRotationMatrix(basis)
       if(!night||!simulated)o.userData.swim(time,f.speed,f.turn,f.bite)
     })
     garden.update(time,simulated)
     garden.beds?.update(time,simulated,!life||life.mode.time==='Day')
     if(selected>=0&&$('behaviour')){
       const animal=garden.allFish[selected]
       const status=animal.state||''
       if($('behaviour').textContent!==status)$('behaviour').textContent=status
     }
     if(ledge?.states[selectedId]&&$('behaviour')){
       const line=ledge.states[selectedId].status
       if($('behaviour').textContent!==line)$('behaviour').textContent=line
     }
     reef.update(time,garden.allFish)
   }
   if(!panel.open){
     if(macro.active){
       const held=(a,b,c)=>Number(keys.has(a)||keys.has(b)||keys.has(c))
       macro.look(dt*(held('KeyL','KeyD','ArrowRight')-held('KeyJ','KeyA','ArrowLeft')),
                  dt*(held('KeyK','KeyQ')-held('KeyI','KeyE')))
       macro.dolly(dt*.18*(held('KeyS','ArrowDown')-held('KeyW','ArrowUp')))
       macro.step(dt)
       if(!macro.active)labels()
     }else diver.step(dt,paused)
   }
   if(rockVisible!==garden.sites['08'].userData.pocket.visible){
     rockVisible=!rockVisible
     renderer.shadowMap.needsUpdate=true
   }
   // Keep the student's subject in the exposed area without moving any animal.
   const card=$('card'),inFocus=macro.active||diver.mode==='follow'||diver.mode==='observe'
   if(!card.hidden&&inFocus){
     const box=card.getBoundingClientRect()
     const portrait=innerWidth<=680&&innerHeight>530
     const fx=portrait?.5:card.classList.contains('left')?(innerWidth+box.right)/(2*innerWidth):box.left/(2*innerWidth)
     const fy=portrait?(box.top+57)/(2*innerHeight):.5
     const slack=portrait?Math.min(2.7,Math.max(1.29,.68*innerHeight/Math.max(1,box.top-68))):Math.min(1.67,1+(box.width+24)/innerWidth*(innerWidth<1080?1.32:.96))
     camera.setViewOffset(innerWidth,innerHeight,innerWidth*(.5-fx*slack),innerHeight*(.5-fy*slack),innerWidth*slack,innerHeight*slack)
   }else if(camera.view?.enabled)camera.clearViewOffset()
   if(!macro.active&&diver.mode==='follow'&&fishId(diver.index)==='59'){
     const count=diver.schoolView?fusiliers.bites:garden.allFish[diver.index].catches
     const subject=diver.schoolView?'30 fusiliers':named(diver.index)
     const label=subject+' · '+count+(count===1?' bite':' bites')+(fusiliers.feeding&&diver.schoolView?' · Feeding':'')
     if($('who').textContent!==label)$('who').textContent=label
   }
   if(!macro.active&&diver.mode==='observe'&&observing==='64'){
     const feeding=diver.observationMesh.userData.feeding
     if(feeding){
       const text='Hydroid · '+feeding.label+' · '+feeding.count+' eaten'
       if($('who').textContent!==text)$('who').textContent=text
     }
   }
   if(garden.sand&&!macro.active&&diver.mode==='observe'&&observing==='sand'){
     const count=garden.sand.stats.sifts
     const label='Sand sifts  ·  '+count
     if($('who').textContent!==label)$('who').textContent=label
   }
   if(nearStation&&!macro.active&&diver.mode==='observe'&&observing==='station'){
     const client=garden.station.client
     const line=!$('questionBox').hidden?'Observe the pair':client.mode==='hold'?'Cleaning visit  ·  '+client.cleaned+' contacts':client.state
     if($('who').textContent!==line)$('who').textContent=line
   }
   warm(camera,macro)
   branches.update(camera)
   reef.updateColonies(camera,level,!$('card').hidden&&selectedId==='01'?pickedPart:diver.observationMesh)
   skin.update(level,camera,diver.mode==='follow'?diver.focusDistance:0)
   cups.update(camera,renderSize.y,level,'adaptive',macro.active?macro.distance-.0035:0)
   polyps.update(time,garden.allFish,camera,undefined,school.food,school)
   const focalLength=innerHeight*.5*camera.projectionMatrix.elements[5]
   for(let i=0;i<swimmers.length;i++){
     const mesh=swimmers[i]
     const pixels=focalLength*.10*mesh.scale.x/Math.max(.04,mesh.position.distanceTo(camera.position))
     mesh.userData.detail(pixels,level,diver.index===i||selected===i||pixels>146)
   }
   const inspecting=!$('card').hidden&&selected<0
   const subject=inspecting?selectedId:diver.mode==='observe'?observing:diver.mode==='follow'?fishId(diver.index):null
   const specimen=inspecting&&pickedPart?.userData.reefId===subject?pickedPart:diver.observationMesh
   camera.updateMatrixWorld()
   if(!macro.active)garden.beds?.approach(camera,specimen)
   else garden.beds?.observe(null)
   reef.prepareForagers?.(camera,macro.active)
   stream?.advance(simulated,selected>=0?fishId(selected):subject,school.opening,ocean.sight.value,
       diver.reduced||macro.active||life?.mode.time!=='Day'||diver.mode==='observe'||diver.mode==='follow',dt)
   updateHabitat?.(macro.active||specimen?.userData.bed!=null?null:subject,level,specimen)
   if(nearStation)window.studyDetail?.(garden,camera,level,diver.mode==='observe'&&!macro.active?observing:null)
   updateCloseFish?.(macro.active?-1:selected>=0?selected:diver.index,level,!macro.active&&diver.mode==='observe'&&observing==='station')
   const focusIndex=selected>=0?selected:diver.index
   garden.stream?.(camera,level,macro.active?null:focusIndex>=0?garden.animals[focusIndex-school.fish.length]:specimen)
   ledgeView?.update(camera,level,macro.active,subject,diver.observationMesh===ledge?.cave)
   if(life&&!macro.active&&diver.mode==='observe'&&ledge.states[observing]){
     const s=ledge.states[observing],wide=diver.observationMesh===ledge.cave
     const text=wide?'Night ledge · Both fish':records.get(observing).commonName+(+observing<34?' · Time-lapse':' · '+s.catches+(s.catches===1?' catch':' catches'))
     if($('who').textContent!==text)$('who').textContent=text
   }
   ocean.update(simulated,time,camera,level)
   meadow?.update(camera,level,time,macro.active)
   shoal?.update(camera,level,macro.active,diver.schoolView?-1:diver.index)
   night?.prepare(camera,level,macro.active)
   renderView(scene,camera,macro,level,diver)
   night?.afterRender()
   if(!frames++){
     // Scene compilation is loading time, not missed simulation ticks.
     previous=0
     if(night){
       const optics=()=>night.optic.prepare(renderer,camera,true)
       $('nightToggle').addEventListener('pointerdown',optics,{once:true})
       setTimeout(()=>night.optic.prepare(renderer,camera,life.mode.time!=='Day'),1600)
     }
     $('waiting').hidden=true
     window.reefArrival?.finish()
     syncPlayback?.()
   }
   requestAnimationFrame(draw)
 }
 // Opt-in read-only inspection aids for local QA.
 if(location.hash==='#check'){
   window.diveStatus=()=>{
     const assets=swimmers.concat(garden.animals).map(o=>{
       const p=o.position.clone().project(camera)
       return [+(innerWidth*(1+p.x)*.5).toFixed(2),+(innerHeight*(1-p.y)*.5).toFixed(2)]
     })
     const subjects=additions.map(f=>{
       const p=f.position.clone().project(camera)
       let meshes=0;f.root.traverseVisible(o=>{if(o.isMesh)meshes++})
       return {id:f.id,state:f.state,camouflage:f.camouflage,host:f.host,contactError:f.contactError,position:f.position.toArray(),screen:[innerWidth*(1+p.x)*.5,innerHeight*(1-p.y)*.5],meshes,index:f.root.userData.fishIndex,detail:f.detail,perch:f.perch,release:f.release,air:f.air,surfaceZ:f.surfaceZ,nostrilClearance:f.nostrilClearance,breaths:f.breaths}
     })
     const clam=garden.sites['08'].userData
     return {night:night?.stats(),clam:{embedded:clam.pocket.visible,withdrawal:clam.response.value},ledge:life?.snapshot(),subjects,meadow:meadow?.stats,bedDetail:garden.beds?.detailed,beds:garden.beds?.patches.map(b=>[b.type,b.count,b.triangles]),bed:diver.observationMesh?.userData.bed,fine:swimmers.concat(garden.meshes).filter(o=>o.userData.inspectionDetail&&o.geometry?.userData.master).map(o=>[o.userData.reefId,o.userData.fishIndex,o.geometry.userData.master]),frames,time,level,sand:garden.sand?.stats,assets,seed,visits:garden.station.visits,contacts:garden.station.attendant?.catches,life:garden.fish.map(f=>[f.id,f.state,f.catches,f.p.toArray()]),observing,selectedId,macro:macro.active,joined:skin.count,zoom:camera.zoom,cups:cups.stats,tips:branches.mesh.visible,polyps:polyps.mesh.visible,position:camera.position.toArray(),yaw:camera.rotation.z,
       mode:diver.mode,index:diver.index,selected,paused,draws:renderer.info.render.calls,performanceLog,resolution:renderSize.toArray(),focusDistance:diver.focusDistance,
       fusiliers:fusiliers&&{...fusiliers.stats(),overview:diver.schoolView,drawn:shoal.meshes.map(m=>m.count),fish:fusiliers.fish.map(f=>{
         const p=f.position.clone().project(camera)
         return {index:f.index,position:f.position.toArray(),heading:f.heading.toArray(),state:f.state,catches:f.catches,screen:[innerWidth*(1+p.x)*.5,innerHeight*(1-p.y)*.5,p.z]}
       })},
       catches:school.catches,flow:school.flowX,triangles:renderer.info.render.triangles}
   }
 }
 resize()
 labels()
 night?.begin()
 renderView.prepare?.(scene,camera)
 draw(performance.now())
 if(initialWatch&&/^\d\d$/.test(initialWatch)){
   requestAnimationFrame(()=>document.querySelector('#encounters [data-id="'+initialWatch+'"]')?.click())
 }
}
})()
