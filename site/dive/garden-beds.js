/* Real nursery geometries, in metres. Keep each bed grouped for culling.
   The original observation models remain at their own study stations. */
// Build one seed at a time. Send only the render buffers back to the dive.
function gardenDetail(cfg){
 const g=window.gardenNursery.createPatch(cfg).forms[0].geo
 const attrs={}
 for(const [key,a] of Object.entries(g.attributes)){
   let array=a.array
   if(key==='color')array=Uint8Array.from(array,v=>Math.round(255*Math.min(1,Math.max(0,v))))
   const compact=key==='normal'||key==='response'&&!window.gardenNursery.species[cfg.type].flex
   if(compact)array=Int16Array.from(array,v=>Math.round(32767*v))
   attrs[key]={array,size:a.itemSize,normalized:key==='color'||compact||a.normalized}
 }
 return {attrs,index:g.index.array}
}
if(typeof window==='undefined'){
 self.window=self
 importScripts('three.js','nursery.js')
 self.onmessage=({data})=>{
   const result=gardenDetail(data)
   self.postMessage(result,[result.index.buffer,...Object.values(result.attrs).map(a=>a.array.buffer)])
 }
}
window.plantGarden=function(T,scene,reef,school,sites,ledge,live=[],stationFlow){
 const {initial,createPatch,species,random,fanMotion,fanSurface}=window.gardenNursery
 const V=T.Vector3,up=new V(0,0,1),tip=new T.Quaternion().setFromAxisAngle(new V(1,0,0),Math.PI/2)
 const patches=[],meshes=[],clock={value:0},flow={value:0},pores={value:null}
 const groups=[
  // Seed, height (cm), number of shoots, nodes, number of copies, footprint radius.
  ['sargassum',-.89,-1.10,-.096,2831,32,6,9,6,.26],
  ['opuntia',-.56,-1.22,-.158,9301,10,7,5,6,.151],
  ['padina',-1.18,-.91,-.115,7129,11,7,4,4,.158],
  ['nasuta',-1.68,2.01,-.01,3367,19,7,5,2,.29],
  ['damicornis',-.262,2.585,-.013,2994,15,7,4,3,.228],
  // Leave the lower forks clear of the grazing terrace to the west.
  ['muricata',-.956,2.623,-.062,3661,27,5,4,2,.268],
  ['turbinaria',-2.125,2.454,-.061,3442,17,6,5,4,.16],
  ['cylindracea',-.041,2.217,-.122,5128,13,6,5,5,.154],
  // East channel. Low branching corals flank two open ribbons of sand.
  ['muricata',2.88,-.215,-.157,8155,16,5,4,3,.262],
  ['damicornis',2.89,.256,-.139,1422,16,5,4,3,.25],
  ['opuntia',3.09,.751,-.147,3463,14,6,5,5,.207],
  ['sargassum',3.154,2.546,-.081,2913,38,5,8,5,.254],
  // The old western holdfast was inside the neighbouring buttress.
  ['nasuta',4.729,2.788,-.058,6971,26,5,4,2,.316],
  ['padina',4.752,1.055,-.145,1602,13,6,5,5,.186],
  ['muricata',4.71,.245,-.152,9495,17,5,4,3,.25],
  ['nasuta',4.69,-.235,-.141,2598,17,5,4,3,.267],
  ['turbinaria',4.57,-.943,-.111,1782,21,6,5,4,.201],
  ['damicornis',3.155,-1.451,-.039,8321,23,6,4,3,.297]
 ]
 const choices=new Map()
 const studyAlga=type=>type==='padina'||type==='turbinaria'
 function bladeMaterial(flex,type){
   const fan=type==='padina'
   const mat=new T.MeshPhongMaterial({vertexColors:true,side:T.DoubleSide,shininess:23,specular:0x191c17})
   mat.customProgramCacheKey=()=>type+'-1'
   mat.onBeforeCompile=s=>{
     Object.assign(s.uniforms,{seconds:clock,current:flow,flex:{value:flex}})
     s.vertexShader=fanMotion+`
       uniform float seconds,current,flex;
       attribute vec3 response;
       ${fan?'attribute vec4 fan;':''}
       varying vec4 blade;
     `+s.vertexShader.replace('#include <begin_vertex>',`
       blade=${fan?'fan':'vec4(position,0.)'};
       // The beds stand on +Z. Resolve flow against the rotated blade,
       // then transform the deflection back into the instance's rest frame.
       mat3 basis=mat3(normalize(instanceMatrix[0].xyz),normalize(instanceMatrix[1].xyz),normalize(instanceMatrix[2].xyz));
       float phase=seconds*1.35+dot(instanceMatrix[3].xy,vec2(5.3,3.9));
       ${fan?`
         float facing=basis[0].x*cos(response.y)+basis[2].x*sin(response.y);
         vec3 bend=fanBend(response,phase,current,facing);
       `:'vec3 bend=stemBend(response.x,phase,current);'}
       vec3 transformed=position+transpose(basis)*bend.xzy*(flex*current);
     `)
     s.fragmentShader=fanSurface+'\n'+s.fragmentShader
       .replace('#include <color_fragment>',`
         #include <color_fragment>
         diffuseColor.rgb=${fan?'fanColour(diffuseColor.rgb)':'crownColour(diffuseColor.rgb,blade.xyz)'};
       `)
       .replace('#include <opaque_fragment>',`
         // Thin blades transmit warm light. Keep the underside and rolled
         // edge legible without transparent sorting through nested fans.
         vec3 N=inverseTransformDirection(normal,viewMatrix);
         float glint=pow(1.-abs(dot(normalize(vViewPosition),normal)),3.);
         float through=max(0.,-N.z);
         float thin=${fan?'smoothstep(.2,6.,blade.y)':'.19'};
         outgoingLight+=thin*(through*.30+.054+glint*.092)*diffuseColor.rgb*vec3(1.24,.94,.70);
         outgoingLight/=1.+.42*max(vec3(0.),outgoingLight-.29);
         #include <opaque_fragment>
       `)
   }
   return mat
 }
 function material(flex){
   const mat=new T.MeshPhongMaterial({vertexColors:true,side:T.DoubleSide,shininess:11,specular:0x142122})
   mat.customProgramCacheKey=()=>flex?'algae-1':'coral-1'
   mat.onBeforeCompile=s=>{
     Object.assign(s.uniforms,{seconds:clock,current:flow,flex:{value:flex}})
     s.vertexShader='uniform float seconds,current,flex;attribute vec3 response;\n'+s.vertexShader.replace('#include <begin_vertex>',[
       'vec3 transformed=position;',
       'float h=clamp(position.y,0.,1.);',
       'float a=seconds*1.35+dot(instanceMatrix[3].xy,vec2(5.3,3.9));',
       'float wave=sin(a-2.1*h)+.34*sin(a*1.61-h*3.2);',
       'if(flex>0.){',
       ' vec3 bend=vec3(wave,.33*sin(.84*a-h),-.13*wave*wave*current);',
       ' transformed+=transpose(mat3(instanceMatrix))*bend*(flex*current*h*h/max(.001,length(instanceMatrix[1].xyz)));',
       '}else{transformed-=response*clamp(abs(current)*(.46+.43*h+.08*sin(a)),0.,.95);}'
     ].join('\n'))
     s.vertexShader=s.vertexShader.replace('#include <color_vertex>','#include <color_vertex>\nvColor.rgb*=.65+.4*clamp(position.y,0.,1.);')
     if(!flex&&pores.value){
       // Use the same pore texture as the main reef, in millimetres.
       // Anchor it to the skeleton so a moving polyp never drags the surface.
       s.uniforms.bedPores=pores
       s.vertexShader='varying vec3 skeleton;\n'+s.vertexShader.replace('#include <project_vertex>',`
         skeleton=1000.*(mat3(instanceMatrix)*position);
         #include <project_vertex>
       `)
       s.fragmentShader='varying vec3 skeleton; uniform sampler2D bedPores;\n'+s.fragmentShader.replace('#include <normal_fragment_maps>',`
         #include <normal_fragment_maps>
         vec3 N=inverseTransformDirection(normal,viewMatrix);
         vec3 q=(skeleton+.10*sin(skeleton.yzx*2.1))*.116;
         vec3 grain=vec3(texture2D(bedPores,q.yz).g,texture2D(bedPores,q.zx).b,texture2D(bedPores,q.xy).r);
         float relief=dot(grain,N*N)-.817;
         float sharp=1.-smoothstep(.16,.86,length(fwidth(skeleton)));
         vec3 dx=dFdx(skeleton),dy=dFdy(skeleton),u=cross(dy,N),v=cross(N,dx);
         float det=dot(dx,u);
         vec3 grad=sign(det)*(dFdx(relief)*u+dFdy(relief)*v);
         vec3 surface=normalize(max(.0000001,abs(det))*N-.072*sharp*grad);
         normal=normalize(mat3(viewMatrix)*surface);
         diffuseColor.rgb*=clamp(1.+1.26*sharp*relief,.53,1.33);
       `)
     }
   }
   return mat
 }
 for(const [type,x,y,z,seed,height,density,nodes,count,radius] of groups){
   const sp=species[type],id=sp.id||'57',rng=random(seed+73),base=ledge(x,y,z,radius*1.47,radius*1.14,seed,false,!sp.flex)
   // Low Acropora arms need room for a real encrusting base on these
   // uneven shelves. Use the same proportions at inspection distance.
   const bedRise=type==='nasuta'?.125:type==='muricata'?.08:0
   const cfg={...initial(type),detail:0,seed,height,density,nodes,count,bank:4,extension:78,bedRise}
   const patch=createPatch({...cfg,count:Math.min(count,2)})
   const anchors=[],mat=studyAlga(type)?bladeMaterial(sp.flex,type):material(sp.flex),forms=patch.forms,plants=[]
   const patchIndex=patches.length
   let triangles=0
   for(const [j,f] of forms.entries()){
     const mesh=new T.InstancedMesh(f.geo,mat,Math.ceil((count-j)/forms.length))
     mesh.castShadow=mesh.receiveShadow=true
     mesh.name=sp.name+' · '+(j+1)
     mesh.userData={reefId:id,bed:patchIndex,anchors:[]}
     for(let k=0;k<mesh.count;k++){
       const i=k*forms.length+j,az=(i*2.39996+.33),r=count===2&&bedRise?.56:count===2?.69:count===3?.62:i?Math.sqrt(i/(count-1))*.83:0
       // The paired shelves have broad shoulders above the surrounding
       // rubble. Keep the western staghorn clear of the notch at the edge.
       const angle=count===2&&bedRise?(type==='muricata'&&i?-.10:.34):.19
       const a=count<=3?Math.PI*2*i/count+angle:az
       const p=new V(x+radius*r*Math.cos(a),y+.86*radius*r*Math.sin(a),1)
       const hit=new T.Raycaster(p,new V(0,0,-1)).intersectObject(base,false)[0]
       if(!hit)throw Error('Missing growth surface '+type)
       p.copy(hit.point);p.z-=bedRise?.006:type==='padina'?.0065:.004
       const h=height*.01*(i?rng(.69,.99):1)
       const q=new T.Quaternion().setFromAxisAngle(up,rng(0,6.283)).multiply(tip)
       const m=new T.Matrix4().compose(p,q,new V(h*rng(.84,1.12),h,h*rng(.87,1.08)))
       mesh.setMatrixAt(k,m)
       mesh.setColorAt(k,new T.Color(rng(.86,1.09),rng(.89,1.08),rng(.9,1.03)))
       const box=f.geo.boundingBox.clone().applyMatrix4(m),extent=box.getSize(new V())
       const seat={userData:{reefId:id,bed:patchIndex,bedCoral:!sp.flex,focus:box.getCenter(new V()),size:Math.max(h,extent.x,extent.y)*1.07}}
       mesh.userData.anchors.push(seat);anchors.push(seat)
     }
     mesh.computeBoundingSphere?.()
     if(mesh.boundingSphere)mesh.boundingSphere.radius+=height*.003
     triangles+=mesh.count*f.geo.index.count/3
     scene.add(mesh);meshes.push(mesh);plants.push(mesh)
   }
   const target={userData:{reefId:id,bed:patchIndex,focus:new V(x,y,z+height*.0037),size:Math.max(radius*2.1,height*.0152)}}
   patches.push({type,id,count,triangles,target,anchors,forms,plants,cfg,base})
   if(!choices.has(id))choices.set(id,target)
   if(!sites[id])sites[id]=target
   reef.obstacles.push([x,y,z+height*.003,radius*1.06,radius*.86,height*.0052])
 }
 // Every bed has two unique seed variants. Upgrade each mesh in place once,
 // preserving its instance transforms, colours, picking anchors and motion.
 const queue=new Map()
 let active,priority,worker,busy=false,idle,local=!window.Worker||location.protocol==='file:'
 function build(){
   if(busy||!queue.size)return
   busy=true
   const mesh=queue.has(priority)?priority:queue.keys().next().value
   const {bed,j}=queue.get(mesh)
   const cfg={...bed.cfg,count:1,seed:bed.cfg.seed+32491*j,detail:2}
   function install({attrs,index}){
     const g=new T.BufferGeometry()
     for(const [name,a] of Object.entries(attrs))g.setAttribute(name,new T.BufferAttribute(a.array,a.size,a.normalized))
     g.setIndex(new T.BufferAttribute(index,1))
     g.computeBoundingBox();g.computeBoundingSphere()
     mesh.geometry.dispose()
     bed.forms[j].geo=mesh.geometry=g
     mesh.userData.inspectionDetail=true
     queue.delete(mesh);busy=false
     if(queue.size)requestAnimationFrame(build)
     else if(worker)idle=setTimeout(()=>{worker.terminate();worker=null},8000)
   }
   function fallback(){
     worker?.terminate();worker=null;local=true
     requestAnimationFrame(()=>install(gardenDetail(cfg)))
   }
   if(local)return fallback()
   try{
     clearTimeout(idle)
     worker??=new Worker('dive/garden-beds.js')
     worker.onmessage=e=>install(e.data)
     worker.onerror=worker.onmessageerror=fallback
     worker.postMessage(cfg)
   }catch{fallback()}
 }
 function observe(index,seat){
   active=patches[index]
   if(!active)return
   function enqueue(mesh,j){
     if(!mesh.userData.inspectionDetail&&!queue.has(mesh))queue.set(mesh,{bed:active,j})
   }
   const first=active.plants.findIndex(m=>m.userData.anchors.includes(seat))
   if(first>=0)priority=active.plants[first]
   active.plants.forEach(enqueue)
   build()
 }
 function approach(camera,seat){
   const index=seat?.userData.bed
   if(index!=null)observe(index,seat)
   let best=Infinity,nearest
   for(const bed of patches){
     let distance=Infinity
     for(const {userData:m} of bed.anchors)
       distance=Math.min(distance,camera.position.distanceToSquared(m.focus)/Math.max(.34,2.5*m.size)**2)
     if(distance>1)continue
     observe(bed.target.userData.bed)
     if(distance<best){best=distance;nearest=bed}
   }
   active=patches[index]||nearest
 }
 // Track one exposed cup on each plant. Re-sample when the inspection
 // geometry replaces the distant mesh. Reproduce stemBend in world space.
 function crowns(bed){
   const tips=[]
   for(const mesh of bed.plants){
     let geometry,vertex
     for(let k=0;k<mesh.count;k++){
       const m=new T.Matrix4()
       mesh.getMatrixAt(k,m)
       const rotation=new T.Matrix4().extractRotation(m).transpose()
       const base=new V().setFromMatrixPosition(m)
       const rest=new V(),bend=new V()
       const site={p:new V(),ready:0,open:true,track(t){
         const g=mesh.geometry
         if(geometry!==g){
           geometry=g
           const a=g.attributes.position
           vertex=0
           for(let i=1;i<a.count;i++)if(a.getY(i)>a.getY(vertex))vertex=i
         }
         rest.fromBufferAttribute(g.attributes.position,vertex)
         const h=Math.max(0,g.attributes.response.getX(vertex)-.052)
         const phase=t*1.35+base.x*5.3+base.y*3.9
         const current=T.MathUtils.clamp(school.flowX*7,-1,1)
         const push=Math.sin(phase-1.25*h)+.26*Math.sin(phase*1.72-1.61*h)
         bend.set(push,.28*Math.sin(phase*.81-h),-.065*current*push*push).applyMatrix4(rotation)
         this.p.copy(rest).addScaledVector(bend,h*h*species[bed.type].flex*current).applyMatrix4(m)
       }}
       site.track(0)
       tips.push(site)
     }
   }
   return tips
 }
 // A few small oxygen bubbles detach from sunlit blades. Use a separate
 // random stream so their timing cannot affect feeding or plant growth.
 const rng=random(3992),pick=list=>list[Math.floor(rng()*list.length)]
 const sources=patches.filter(b=>species[b.type].group==='Seaweed').map(b=>({bed:b,plants:b.plants}))
 for(const id of ['05','20','24','25']){
   const plants=live.filter(a=>a.id===id).map(a=>a.m)
   if(plants.length)sources.push({id,plants})
 }
 for(const s of sources)s.wait=rng(2,18)
 const matrix=new T.Matrix4(),basis=new T.Matrix4(),bend=new V(),water=new V()
 function releasePoint(source,t){
   const mesh=pick(source.plants),{position:a,response}=mesh.geometry.attributes
   const {bed,id}=source
   // Sample the current geometry, including any newly loaded close-up.
   let i=Math.floor(rng()*a.count)
   const height=j=>bed?a.getY(j):a.getZ(j)
   for(let n=0;n<16;n++){
     const j=Math.floor(rng()*a.count)
     if(height(j)>height(i))i=j
   }
   const p=new V().fromBufferAttribute(a,i)
   if(!bed){
     // Match the study seaweed's local displacement in nearby.js.
     const {lo,span}=window.reefMeshes[id],drift=mesh.userData.drift.value
     const w=T.MathUtils.clamp((p.z-lo[2])/span[2],0,1)
     const flex=T.MathUtils.smoothstep(w,.025,.91)**2*(id==='20'||id==='24'?1:.48)
     const phase=t*1.66+(p.x*2.7+p.y*2.4)/span[0]
     const x=flex*(.34*(stationFlow.value+drift.x)+.009*Math.sin(phase-1.6*w))
     const y=flex*(.34*drift.y+.009*.37*Math.cos(1.49*phase+w))
     return p.addScaledVector(bend.set(x,y,-.41*(x*x+y*y)),span[2]).applyMatrix4(mesh.matrixWorld)
   }
   mesh.getMatrixAt(Math.floor(rng()*mesh.count),matrix)
   const phase=t*1.35+matrix.elements[12]*5.3+matrix.elements[13]*3.9
   const current=flow.value,flex=species[bed.type].flex*current
   // Match the nursery shaders at the instant of separation. After that
   // the surrounding water carries the bubble independently of the stem.
   if(studyAlga(bed.type)){
     basis.extractRotation(matrix)
     if(bed.type==='padina'){
       const load=response.getX(i),angle=response.getY(i),z=response.getZ(i)
       const facing=basis.elements[0]*Math.cos(angle)+basis.elements[8]*Math.sin(angle)
       const lag=phase-1.38*Math.sqrt(Math.max(0,load))+.28*Math.sin(z)
       const surge=Math.sin(lag)+.31*Math.sin(1.61*lag+.41)
       bend.set(surge+.059*load*Math.sin(lag*2.32+z),.29*Math.sin(lag*.86+.4*z),-.16*surge*surge*current)
         .multiplyScalar(current*load*(.37+.63*Math.abs(facing)))
     }else{
       const h=Math.max(0,response.getX(i)-.052)
       const push=Math.sin(phase-1.25*h)+.26*Math.sin(phase*1.72-1.61*h)
       bend.set(push,.28*Math.sin(phase*.81-h),-.065*current*push*push).multiplyScalar(h*h)
     }
     p.addScaledVector(bend.applyMatrix4(basis.transpose()),flex)
   }else{
     const h=T.MathUtils.clamp(p.y,0,1),wave=Math.sin(phase-2.1*h)+.34*Math.sin(phase*1.61-h*3.2)
     const scale=bend.setFromMatrixColumn(matrix,1).length()
     bend.set(wave,.33*Math.sin(.84*phase-h),-.13*wave*wave*current)
     p.addScaledVector(bend.applyMatrix4(basis.copy(matrix).setPosition(0,0,0).transpose()),flex*h*h/scale)
   }
   return p.applyMatrix4(matrix)
 }
 const limit=4,drifting=[],quad=new T.PlaneGeometry(2,2)
 const fade=new T.InstancedBufferAttribute(new Float32Array(limit),1)
 quad.setAttribute('fade',fade)
 const bubbles=new T.InstancedMesh(quad,new T.ShaderMaterial({
   transparent:true,depthWrite:false,
   vertexShader:`attribute float fade;
     varying vec2 xy; varying float alpha;
     void main(){
       vec4 p=modelViewMatrix*instanceMatrix*vec4(0.,0.,0.,1.);
       xy=position.xy;
       p.xy+=xy*instanceMatrix[0].x;
       alpha=fade*smoothstep(.018,.055,-p.z)*(1.-smoothstep(.53,1.4,-p.z));
       gl_Position=projectionMatrix*p;
     }`,
   fragmentShader:`varying vec2 xy; varying float alpha;
     void main(){
       float d=length(xy),aa=max(.055,fwidth(d)*.5);
       float rim=1.-smoothstep(.04,.15+aa,abs(d-.79));
       float glint=1.-smoothstep(.06,.25+aa,length(xy-vec2(-.35,.46)));
       float edge=1.-smoothstep(.96-aa,1.,d);
       vec3 light=mix(vec3(.29,.63,.68),vec3(.94,1.,1.),clamp(.52+xy.y*.6+glint,0.,1.));
       gl_FragColor=vec4(light,alpha*edge*(.045+.33*rim+.54*glint));
     }`
 }),limit)
 bubbles.name='Seaweed oxygen bubbles'
 bubbles.frustumCulled=false;bubbles.count=0;bubbles.visible=false
 scene.add(bubbles)
 function update(t,dt=0,day=true){
   clock.value=t;flow.value=T.MathUtils.clamp(school.flowX*7,-1,1)
   if(!dt)return
   const light=day&&(school.dark||0)<.1
   if(light)for(const source of sources){
     source.wait-=dt
     if(source.wait>0)continue
     source.wait=rng(13,31)
     if(drifting.length===limit){source.wait=rng(.65,1.8);continue}
     const r=rng(.00058,.00112)
     drifting.push({p:releasePoint(source,t),r,speed:.047+69*r,age:0,life:rng(1.8,3.2)})
   }
   for(let i=drifting.length-1;i>=0;i--){
     const b=drifting[i]
     if(!light)b.life=Math.min(b.life,b.age+.4)
     b.age+=dt
     if(b.age>=b.life){drifting.splice(i,1);continue}
     b.p.addScaledVector(school.current(b.p,water),dt)
     b.p.z+=dt*b.speed*(1-Math.exp(-b.age*14))
   }
   bubbles.count=drifting.length;bubbles.visible=!!bubbles.count
   if(!bubbles.visible)return
   drifting.forEach(({p,r,age,life},i)=>{
     bubbles.setMatrixAt(i,matrix.makeScale(r,r,r).setPosition(p))
     fade.setX(i,T.MathUtils.smoothstep(age,0,.14)*T.MathUtils.smoothstep(life-age,0,.62))
   })
   fade.needsUpdate=bubbles.instanceMatrix.needsUpdate=true
 }
 return {patches,meshes,choices,observe,approach,crowns,update,pores,get detailed(){return active?.plants.filter(m=>m.userData.inspectionDetail).length||0}}
}
