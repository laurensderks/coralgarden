/* All observations stay on the device. Read the canvas in the render tick,
   before WebGL releases the frame. Keep the student's screen free of labels. */
window.nightKit=function({api,state,sites,lamps,animals}){
 const {canvas,camera,diver,T,notify,resetInput}=api,$=id=>document.getElementById(id)
 const book=document.createElement('dialog'),lens=document.createElement('dialog')
 book.className=lens.className='nightDialog'
 document.body.append(book,lens)
 book.innerHTML=`<div class="nightHead"><h2>Observation notebook</h2><button id="endBook">Back to dive</button></div>
 <p id="storeState"></p><div class="pair"></div>
 <details><summary>Things to investigate</summary>
 <p>Watch dusk from a fixed station. Which animal changes first? Hold the light level and record a second observation. Try the same comparison at dawn.</p>
 <p>Which animals would a daytime count miss? Return to one station after dark and repeat the count with the same camera light.</p>
 <p>How could you tell a light coming from an animal from a colour revealed by the torch? Try all three light settings without moving.</p>
 <p>Choose one fish in the north passage. Count the times its light disappears over ten seconds. Repeat with drifting prey. What else could hide the light?</p>
 <p>Look at one branch under the white torch. Compare the position of a polyp’s tentacles by day and after dark. What could they reach?</p>
 <p>Compare two lunar dates at the branching garden in November. Does the timing alone explain what you see?</p>
 <p>At the outer channel, compare moving water with and without luminous plankton. Which direction did the disturbance travel?</p></details>
 <details><summary>Evidence and model limits</summary>
 <p>The garden combines GBR habitats. Timing, density, pigment patterns and encounter rates are illustrative. Watch dusk and Watch dawn compress twilight into 45 seconds at normal speed. An animal’s Compare after dark note identifies evidence from related species and estimated behaviour. Lights and the camera do not affect the animals. Darkness can hide a present animal. Observation speed changes the entire simulation.</p>
 <p><a target="_blank" rel="noopener" href="https://isbc-2018.sciencesconf.org/183091.html">Heron Island field survey</a>
 <a target="_blank" rel="noopener" href="https://latzlab.ucsd.edu/bioluminescence/dinoflagellates/dinoflagellate-bioluminescence/">Plankton flashes</a>
 <a target="_blank" rel="noopener" href="https://www.uts.edu.au/news/2024/08/coral-fluorescence-and-reef-survival">Coral fluorescence</a>
 <a target="_blank" rel="noopener" href="https://www.gbrmpa.gov.au/learn/coral-spawning-101">Spawning dates</a>
 <a target="_blank" rel="noopener" href="https://www.aims.gov.au/research-topics/marine-life/corals">Coral feeding</a></p></details>`
 const key='reef-photos-v1'
 let photos=[],pending=false,persistent=true
 try{photos=JSON.parse(localStorage.getItem(key)||'[]')}catch{persistent=false}
 function save(){
   try{localStorage.setItem(key,JSON.stringify(photos));persistent=true}catch{persistent=false}
 }
 function caption(){
   let location='Free camera'
   if(api.macro.active)location='Coral macro'
   else if(diver.mode==='observe'&&diver.observationMesh?.userData.reefId==='60')location='Passage · fish '+(diver.observationMesh.userData.individual+1)
   else for(const [name,p,q] of Object.values(sites)){
     const d=new T.Vector3(...q).sub(new T.Vector3(...p)).normalize()
     if(camera.position.distanceTo(new T.Vector3(...p))<.002&&camera.getWorldDirection(new T.Vector3()).dot(d)>.9999)location=name
   }
   const text=[location,state.time,lamps[state.lamp],$('ageLabel').textContent,
     state.event==='spawn'?'November · warm water':$('occasion').value==='warm'?'November':'Open water',
     'plankton '+$('patch').selectedOptions[0].text.toLowerCase(),
     state.prey?'prey added':'no added prey',state.speed+'×',state.clock.toFixed(1)+' s']
   return text.join(' · ')
 }
 function capture(){
   pending=false
   const snap=document.createElement('canvas'),ratio=Math.min(1,960/Math.max(canvas.width,canvas.height))
   snap.width=canvas.width*ratio;snap.height=canvas.height*ratio
   snap.getContext('2d').drawImage(canvas,0,0,snap.width,snap.height)
   photos.push({data:snap.toDataURL('image/jpeg',.9),label:caption(),note:''});save()
   notify('Photo '+photos.length+' saved · Open Notebook to compare')
   $('notebook').textContent='Notebook · '+photos.length
 }
 function request(){
   if(photos.length>=12){show();$('storeState').textContent='Your notebook holds 12 photos. Download and remove one to make room.';return}
   pending=true
 }
 $('quickPhoto').onclick=$('takeNote').onclick=request
 function show(){
   resetInput()
   if(!book.open)book.showModal()
   $('storeState').textContent=!photos.length?'Take two photos to compare the same place at different times.':persistent?'Saved in this browser. Choose a photo on each side and record your evidence.':'Photos are in memory only. Download before leaving this page.'
   const pair=book.querySelector('.pair')
   pair.replaceChildren()
   for(let j=0;j<2;j++){
     const col=document.createElement('figure')
     pair.append(col)
     if(photos.length<=j){col.textContent='Waiting for photo '+(j+1);continue}
     const select=document.createElement('select')
     select.setAttribute('aria-label',j?'Right photo':'Left photo')
     photos.forEach((s,i)=>select.add(new Option((i+1)+' · '+s.label,i)))
     select.value=Math.max(0,photos.length-2+j)
     const box=document.createElement('div')
     col.append(select,box)
     select.onchange=()=>{
       const i=+select.value,a=photos[i]
       box.innerHTML='<img alt="Underwater observation"><figcaption></figcaption><textarea maxlength="1200" rows="3" placeholder="What did you notice?" aria-label="Observation notes"></textarea><div class="nightLine"><a>Download</a><button>Remove</button></div>'
       box.querySelector('img').src=a.data;box.querySelector('figcaption').textContent=a.label
       const notes=box.querySelector('textarea')
       notes.value=a.note
       notes.oninput=()=>{a.note=notes.value;save()}
       const link=box.querySelector('a')
       link.download='Reef observation '+(i+1)+'.html'
       link.href=a.data
       link.onclick=e=>{
         e.preventDefault()
         const out=document.createElement('article')
         out.innerHTML='<img style="max-width:100%"><p></p><pre style="white-space:pre-wrap"></pre>'
         out.firstChild.src=a.data;out.children[1].textContent=a.label;out.lastChild.textContent=a.note
         const url=URL.createObjectURL(new Blob(['<!doctype html><meta charset="utf-8"><title>Reef observation</title>',out.outerHTML],{type:'text/html'}))
         const dl=document.createElement('a');dl.href=url;dl.download=link.download;dl.click();setTimeout(()=>URL.revokeObjectURL(url),3000)
       }
       box.querySelector('button').onclick=e=>{
         if(e.currentTarget.textContent==='Remove'){e.currentTarget.textContent='Confirm removal';return}
         photos.splice(i,1);save();$('notebook').textContent='Notebook · '+photos.length;show()
       }
     }
     select.onchange()
   }
 }
 $('notebook').onclick=show
 $('endBook').onclick=()=>book.close()
 if(photos.length)$('notebook').textContent='Notebook · '+photos.length
 // A synthetic acoustic example, distinct from music and field recordings.
 // Short noise impulses and low damped pulses vary with phase and habitat.
 let context,bus,timer
 function silence(){
   clearInterval(timer)
   if(context){context.close().catch(()=>{});context=null}
   $('hydro').setAttribute('aria-pressed','false')
 }
 $('hydro').onclick=async()=>{
   if(context)return silence()
   context=new AudioContext()
   await context.resume();bus=context.createGain();bus.gain.value=.21;bus.connect(context.destination)
   $('hydro').setAttribute('aria-pressed','true')
   function loop(){
     if(document.hidden||$('pause').getAttribute('aria-pressed')==='true')return
     const night=state.time==='Night',twilight=['Dusk','Dawn'].includes(state.time)
     const rocky=camera.position.y>1||camera.position.y< -2
     const count=(rocky?1.1:.61)*(twilight?3.4:night?2.45:1.25)
     bus.gain.setTargetAtTime(.21*(+$('reefVolume').value/100),context.currentTime,.015)
     for(let j=0;j<count;j++){
       if(j+Math.random()>count)continue
       const pop=Math.random()<(twilight?.13:.046),sr=context.sampleRate
       const sample=context.createBuffer(1,Math.floor(sr*(pop?.19:.029)),sr),arr=sample.getChannelData(0)
       const f=95+Math.random()*120
       let prev=0
       for(let k=0;k<arr.length;k++){
         const t=k/sr,r=Math.random()-.5
         arr[k]=pop?.33*Math.sin(6.283*f*t*(1-.44*t))*Math.exp(-31*t)*Math.min(t*1400,1):
           (r-.81*prev)*(.7*Math.exp(-810*t)+.13*Math.exp(-190*t))
         prev=r
       }
       const source=context.createBufferSource(),v=context.createGain(),pan=context.createStereoPanner()
       pan.pan.value=Math.random()*2-1;v.gain.value=.12+.83*Math.random()**3
       source.buffer=sample;source.connect(v).connect(pan).connect(bus);source.start(context.currentTime+Math.random()*.145)
     }
   }
   timer=setInterval(loop,150);loop()
 }
 window.addEventListener('pagehide',silence)
 // The cell view has its own optical scale and clock. A pressure pulse
 // produces a single transient, with diminishing output on repeated trials.
 lens.innerHTML=`<div class="nightHead"><h2>One drifting cell</h2><button id="endLens">Back to dive</button></div>
 <p>A magnified spindle-shaped dinoflagellate · about 1 mm long. Drag to rotate.</p>
 <canvas aria-label="Rotatable model of Pyrocystis fusiformis"></canvas><div class="nightLine">
 <button id="sideLight">Microscope light</button><button id="pulse">Disturb water</button><button id="repeatCell">Fresh cell</button></div>
 <p>Try a disturbance in darkness. Repeat several times. This example uses the form and longer flash of <em>Pyrocystis fusiformis</em>. Flashes in the open reef represent a mixture of smaller plankton.</p>
 <a target="_blank" rel="noopener" href="https://www.mdpi.com/2076-2607/1/1/3">Compare flash durations ↗</a>`
 let instrument
 function microscope(){
   const el=lens.querySelector('canvas'),renderer=new T.WebGLRenderer({canvas:el,antialias:true})
   renderer.setSize(1050,600,false)
   const scene=new T.Scene(),cam=new T.PerspectiveCamera(32,1.75,.01,15),cell=new T.Group()
   cam.position.z=2.54;scene.background=new T.Color(0x01050c);scene.add(cell)
   const path=[],granules=new T.BufferGeometry(),pts=[],pigments=[],lit={value:1},energy={value:0}
   for(let i=0;i<=96;i++){
     const x=i/48-1,r=.174*(1-x*x)**1.53
     path.push(new T.Vector2(r,x))
     for(let j=0;j<45*r/.174;j++){
       const a=Math.random()*Math.PI*2,rho=r*(.87+Math.random()*.119)
       pts.push(Math.cos(a)*rho,x+.018*(Math.random()-.5),Math.sin(a)*rho)
       pigments.push(.3+.7*Math.random(),.4+.5*Math.random(),.19)
     }
   }
   const shell=new T.Mesh(new T.LatheGeometry(path,72),new T.ShaderMaterial({uniforms:{lit,energy},transparent:true,side:T.DoubleSide,depthWrite:false,
     vertexShader:'varying vec3 N;void main(){N=normalMatrix*normal;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
     fragmentShader:`uniform float lit,energy;varying vec3 N;void main(){
       float edge=pow(1.-abs(normalize(N).z),2.);
       gl_FragColor=vec4(vec3(.22,.39,.38)*lit+vec3(.09,.62,1.)*energy,.12+.8*edge+energy*.16);}`}))
   cell.add(shell)
   granules.setAttribute('position',new T.Float32BufferAttribute(pts,3));granules.setAttribute('color',new T.Float32BufferAttribute(pigments,3))
   cell.add(new T.Points(granules,new T.ShaderMaterial({uniforms:{lit,energy},vertexColors:true,transparent:true,depthWrite:false,blending:T.AdditiveBlending,
     vertexShader:'varying vec3 C;uniform float energy;void main(){C=color;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);gl_PointSize=1.5+color.r*4.+energy*5.;}',
     fragmentShader:`uniform float lit,energy;varying vec3 C;void main(){
       float r=length(gl_PointCoord-.5);
       gl_FragColor=vec4(C*lit*.32+energy*vec3(.14,.57,.98),1.-smoothstep(.0,.5,r));}`})))
   cell.rotation.z=-1.19
   let last=-2000,strength=0,reserve=1
   el.onpointerdown=e=>el.setPointerCapture(e.pointerId)
   el.onpointermove=e=>{if(el.hasPointerCapture(e.pointerId)){cell.rotation.y+=e.movementX*.012;cell.rotation.z-=e.movementY*.01}}
   $('sideLight').onclick=()=>{lit.value=1-lit.value;$('sideLight').setAttribute('aria-pressed',!!lit.value)}
   $('pulse').onclick=()=>{if(performance.now()-last>560){last=performance.now();strength=reserve;reserve*=.68}}
   $('repeatCell').onclick=()=>{reserve=1;last=-2000}
   function frame(now){
     if(!lens.open)return
     const age=Math.max(0,(now-last)/500)
     energy.value=age>1?0:strength*Math.min(1,age*22)*Math.exp(-age*4)
     renderer.render(scene,cam);requestAnimationFrame(frame)
   }
   return ()=>{lit.value=1;$('sideLight').setAttribute('aria-pressed','true');$('repeatCell').click();requestAnimationFrame(frame)}
 }
 $('cellLens').onclick=()=>{resetInput();lens.showModal();instrument??=microscope();instrument()}
 $('endLens').onclick=()=>lens.close()
 return {silence,afterRender(){if(pending)capture()}}
}
