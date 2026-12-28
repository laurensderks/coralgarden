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
 <p>Make a prediction. Take two photos from the same viewpoint, explain what changed and repeat your test. Which observations support your prediction?</p>
 <p><strong>1 · The changing shift</strong><br>Count the animals you can see from one station by day and at night. Keep your camera light the same. Watch dusk and dawn. What could you miss in a daytime count?</p>
 <p><strong>2 · Who turned on the lights?</strong><br>Compare lights off, white torch and blue light with a filter. Which lights depend on your torch? Follow one fish in the north passage for ten seconds. Repeat your blink count with drifting prey.</p>
 <p><strong>3 · The invisible hunter</strong><br>At the outer channel, can you tell which way an animal travelled from the flashes alone? Try again with luminous plankton set to Absent. What else could move the water?</p>
 <p><strong>4 · The midnight garden</strong><br>Choose one branch. Compare the reach of a polyp’s tentacles by day and after dark under the white torch. What would you need to see to conclude it caught food?</p>
 <p><strong>5 · A night of synchrony</strong><br>Compare two lunar dates at the branching garden in November. Try the same moon phase in a different season. Which cues might help corals spawn together? Can a simulation show what causes this in the wild?</p></details>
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
   else if(diver.mode==='observe'&&diver.observationMesh?.userData.reefId==='64'){
     location='Hydroids · '+({colony:'colony',polyp:'feeding polyp',runners:'runners'})[diver.observationMesh.userData.part]
   }
   else for(const [name,p,q] of Object.values(sites)){
     if(!p||!q)continue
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
 // The lens shows a night-phase specimen on its own clock. The microscope
 // lamp changes what is visible, not the animal's circadian state.
 lens.innerHTML=`<div class="nightHead"><h2>One drifting cell</h2><button id="endLens">Back to dive</button></div>
 <p>A night-phase dinoflagellate · about 1 mm long. Drag to rotate.</p>
 <canvas aria-label="Rotatable model of Pyrocystis fusiformis"></canvas><div class="nightLine">
 <button id="sideLight">Microscope light</button><button id="pulse">Disturb water</button><button id="repeatCell">Fresh cell</button></div>
 <label class="nightCheck"><input id="slowCell" type="checkbox"> Slow motion · ¼ speed</label>
 <p>Try a disturbance in darkness. What changes when you repeat it? This cell is <em>Pyrocystis fusiformis</em>. The open reef represents a mixture of smaller plankton.</p>
 <a target="_blank" rel="noopener" href="https://www.mdpi.com/2076-2607/1/1/3">Compare flash durations ↗</a>`
 let instrument
 function microscope(){
   const el=lens.querySelector('canvas'),renderer=new T.WebGLRenderer({canvas:el,antialias:true})
   renderer.setSize(1050,600,false)
   const scene=new T.Scene(),cam=new T.PerspectiveCamera(32,1.75,.01,15),cell=new T.Group()
   cam.position.z=2.54;scene.background=new T.Color(0x01050c);scene.add(cell)
   let key=api.seed^0x89367
   const random=()=>((key=Math.imul(key,1664525)+1013904223>>>0)/4294967296)
   const lit={value:1},elapsed={value:2},repeat={value:0},trial={value:0}
   const path=[],pts=[],traits=[],cortex=new T.BufferGeometry()
   const radius=x=>.171*Math.pow(Math.max(0,1-x*x),.72)
   for(let i=0;i<=128;i++){
     const x=i/64-1,r=radius(x)
     path.push(new T.Vector2(r,x))
     // Thin peripheral cytoplasm around a clear vacuole. Vary the spatial
     // concentration of scintillons. A brighter patch stays on the same
     // part of the 3D specimen as it rotates.
     const n=Math.round(65*r/.174)
     for(let j=0;j<n;j++){
       const a=6.283*random(),y=x+.015*(random()-.5)
       const rho=radius(y)*(.914+.077*random())
       pts.push(Math.cos(a)*rho,y,Math.sin(a)*rho)
       const grain=.52+.24*Math.sin(13*y+2*a)+.18*Math.cos(27*y-3*a)+.12*Math.sin(41*y+8*a)
       const band=(1-.74*Math.exp(-((y-.035)**2)/.009))*(.75+.32*Math.sin(9*y+1.4)+.21*Math.sin(23*y-1.6))
       const strength=(.12+random()**2*1.5)*(.13+Math.max(0,grain))*band
       traits.push(strength,random(),random())
     }
   }
   // A colourless wall reflects the microscope light only. In darkness
   // there is no painted blue rim, even at peak emission.
   const shell=new T.Mesh(new T.LatheGeometry(path,96),new T.ShaderMaterial({uniforms:{lit},transparent:true,side:T.DoubleSide,depthWrite:false,
     vertexShader:'varying vec3 N;void main(){N=normalMatrix*normal;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
     fragmentShader:`uniform float lit;varying vec3 N;void main(){
       vec3 n=normalize(N);
       float edge=pow(1.-abs(n.z),4.5);
       float side=.6+.4*abs(dot(n,vec3(.67,.74,.0)));
       gl_FragColor=vec4(vec3(.78,.86,.93)*side*lit,(.033+1.1*edge)*lit);}`}))
   cell.add(shell)
   // At night the yellow-brown chloroplasts gather near the nucleus.
   // The nucleus masks light from the far side of the cell.
   const core=new T.Group()
   cell.add(core)
   const sphere=new T.SphereGeometry(1,14,10)
   const nucleus=new T.Mesh(sphere,new T.MeshBasicMaterial({color:0x927641}))
   nucleus.scale.set(.056,.067,.056);core.add(nucleus)
   const plastids=new T.InstancedMesh(sphere,new T.ShaderMaterial({
     vertexShader:`varying vec3 pigment; varying vec3 N;
     void main(){
       N=normalMatrix*mat3(instanceMatrix)*normal;
       pigment=instanceColor;
       gl_Position=projectionMatrix*modelViewMatrix*instanceMatrix*vec4(position,1.);
     }`,
     fragmentShader:`varying vec3 pigment; varying vec3 N;
     void main(){
       float focus=abs(normalize(N).z);
       gl_FragColor=vec4(pigment*(.66+.53*focus),.42+.38*focus);
     }`,transparent:true,depthWrite:false}),460)
   const matrix=new T.Object3D(),colour=new T.Color()
   for(let i=0;i<plastids.count;i++){
     const a=random()*6.283,z=2*random()-1,r=.055+.023*random()
     matrix.position.set(Math.cos(a)*Math.sqrt(1-z*z),z*1.23,Math.sin(a)*Math.sqrt(1-z*z)).multiplyScalar(r)
     matrix.scale.set(.003+.006*random(),.008+.008*random(),.003+.007*random())
     matrix.rotation.set(random()*3,random()*3,random()*3);matrix.updateMatrix()
     plastids.setMatrixAt(i,matrix.matrix)
     plastids.setColorAt(i,colour.setRGB(.76+.28*random(),.46+.31*random(),.03+.081*random()))
   }
   core.add(plastids)
   // Sparse cytoplasmic strands span the vacuole under transmitted light.
   const threads=[]
   for(let i=0;i<25;i++){
     const angle=6.283*random(),y=(random()-.5)*1.41,r=radius(y)*.96
     for(let k=0;k<=115;k++){
       const f=k/115,a=angle+.25*Math.sin(f*5+i)
       const x=r*f+.004*(random()-.5)
       threads.push(x*Math.cos(a),y*f+.013*Math.sin(f*9+i)+.006*random(),x*Math.sin(a))
     }
   }
   const strands=new T.BufferGeometry()
   strands.setAttribute('position',new T.Float32BufferAttribute(threads,3))
   const threadMesh=new T.Points(strands,new T.ShaderMaterial({transparent:true,depthWrite:false,
     vertexShader:`void main(){
       gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
       gl_PointSize=8.;
     }`,
     fragmentShader:`void main(){
       vec2 v=gl_PointCoord-.5;
       gl_FragColor=vec4(.88,.87,.75,.115*exp(-dot(v,v)*16.));
     }`}))
   cell.add(threadMesh)
   cortex.setAttribute('position',new T.Float32BufferAttribute(pts,3))
   cortex.setAttribute('trait',new T.Float32BufferAttribute(traits,3))
   // Widder & Case measured a rapid synchronous first flash with two
   // decay components. Repeated excitation recruits weaker, staggered
   // microflashes. Timing spread and local depletion are approximations.
   cell.add(new T.Points(cortex,new T.ShaderMaterial({uniforms:{lit,elapsed,repeat,trial},transparent:true,depthWrite:false,blending:T.AdditiveBlending,
     vertexShader:`attribute vec3 trait;uniform float lit,elapsed,repeat,trial;
       varying vec2 light;varying float focus;
       void main(){
         vec4 v=modelViewMatrix*vec4(position,1.);
         gl_Position=projectionMatrix*v;
         float later=min(1.,repeat);
         float offset=fract(trait.y+trial*.38197);
         float age=elapsed-.017-later*.150*offset*offset;
         float rise=.010+later*(.015+.042*trait.z);
         float tail=max(0.,age-rise);
         float on=smoothstep(0.,rise,age);
         float decay=.44*exp(-tail/(.029+.027*later))+.56*exp(-tail/(.112+.04*later));
         float reserve=exp(-repeat*(.18+.53*trait.y));
         float energy=on*decay*reserve*trait.x*(1.-smoothstep(.40+.21*later,.50+.21*later,age));
         focus=clamp(abs(v.z+2.54)*4.8,0.,1.);
         light=vec2(lit*(.04+.105*trait.y),energy);
         gl_PointSize=10.+8.*focus+5.*trait.z;
       }`,
     fragmentShader:`varying vec2 light;varying float focus;
       void main(){
         vec2 uv=gl_PointCoord-.5;
         float r=dot(uv,uv);
         if(r>.25)discard;
         float core=exp(-r*(140.-63.*focus));
         float halo=exp(-r*25.);
         vec3 reflected=light.x*vec3(.7,.78,.89)*(core+.13*halo);
         vec3 blue=vec3(.235,.63,1.)*core+vec3(.054,.18,.36)*halo;
         gl_FragColor=vec4((reflected+blue*light.y)/(1.+focus*focus),1.);
       }`})))
   cell.rotation.order='ZXY'
   cell.rotation.z=-1.19
   el.onpointerdown=e=>el.setPointerCapture(e.pointerId)
   el.onpointermove=e=>{
     if(!el.hasPointerCapture(e.pointerId))return
     cell.rotation.y+=e.movementX*.012
     cell.rotation.z-=e.movementY*.01
     // Keep both ends within the field of view when rotating upright.
     const a=cell.rotation.z
     cell.scale.setScalar(Math.min(1,.61/Math.hypot(Math.cos(a),.20*Math.sin(a))))
   }
   function lamp(value){
     lit.value=value
     scene.background.setHex(value?0x01050c:0)
     el.style.backgroundColor=value?'#01050c':'#000'
     nucleus.material.color.setHex(value?0xc38526:0)
     plastids.visible=!!value
     threadMesh.visible=!!value
     $('sideLight').setAttribute('aria-pressed',!!value)
   }
   let last,rate=1,raf
   function tick(now){
     elapsed.value+=Math.max(0,now-last)*rate*.001
     last=Math.max(now,last)
   }
   $('slowCell').onchange=()=>{tick(performance.now());rate=$('slowCell').checked?.25:1}
   $('sideLight').onclick=()=>lamp(1-lit.value)
   $('pulse').onclick=()=>{
     if($('pulse').disabled)return
     repeat.value=trial.value++
     last=performance.now();elapsed.value=0
     $('pulse').disabled=true
   }
   $('repeatCell').onclick=()=>{trial.value=0;elapsed.value=2;$('pulse').disabled=false}
   function frame(now){
     if(!lens.open)return
     tick(now)
     if(elapsed.value>(repeat.value?.89:.53))$('pulse').disabled=false
     renderer.render(scene,cam);raf=requestAnimationFrame(frame)
   }
   lens.addEventListener('close',()=>cancelAnimationFrame(raf))
   return ()=>{
     lamp(1);$('repeatCell').click()
     last=performance.now();rate=state.speed===.25?.25:1;$('slowCell').checked=rate===.25
     raf=requestAnimationFrame(frame)
   }
 }
 $('cellLens').onclick=()=>{resetInput();lens.showModal();instrument??=microscope();instrument()}
 $('endLens').onclick=()=>lens.close()
 return {silence,afterRender(){if(pending)capture()}}
}
