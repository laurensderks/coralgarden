// Keep the original actors, uniforms and pick targets. Selection requests a
// mesh; projected size decides when to retire it. Idle entries cost no draws.
function detailPool(camera,fish,load,swap){
 const cache=new Map(), seen=new Map(), active=new Map(), failed=new Map()
 let pending, serial=0
 function destroy(g){g.userData.membrane?.dispose();g.dispose()}
 function bytes(g){
   const arrays=new Set()
   for(const part of [g,g.userData.membrane])if(part){
     for(const a of [part.index,...Object.values(part.attributes),...Object.values(part.morphAttributes).flat()])
       if(a)arrays.add(a.array.buffer)
   }
   let n=0;for(const a of arrays)n+=a.byteLength
   return n
 }
 function proximity(m){
   const d=m.userData
   const moving=fish||d.fishIndex!==undefined
   const scale=d.size||.1*m.scale.x
   return scale*camera.zoom/Math.max(.001,camera.position.distanceTo(moving?m.position:d.focus))
 }
 function request(key,m){
   if(pending?.key===key)return
   pending?.controller.abort()
   const controller=new AbortController()
   pending={key,controller}
   const {signal}=controller
   load(m,key,signal).then(g=>{
     if(signal.aborted){destroy(g);return}
     cache.set(key,{g,size:bytes(g),last:serial,triangles:(g.index.count+(g.userData.membrane?.index.count||0))/3})
   }).catch(e=>{
     if(signal.aborted)return
     failed.set(key,performance.now()+15000)
     console.warn('Keeping the garden mesh',key,e)
   }).finally(()=>{if(pending?.controller===controller)pending=null})
 }
 return function(m,key,level,partner){
   serial++
   if(m){
     const item=seen.get(m)
     if(item?.key!==key)seen.set(m,{key,stamp:serial})
     else item.stamp=serial
     if(!cache.has(key)&&!(performance.now()<failed.get(key)))request(key,m)
   }
   if(partner){
     const id=partner.userData.reefId
     seen.set(partner,{key:id,stamp:serial})
     if(!pending&&!cache.has(id)&&!(performance.now()<failed.get(id)))request(id,partner)
   }
   const ranked=[]
   for(const [actor,item] of seen){
     const entry=cache.get(item.key), current=active.get(actor)
     const ratio=proximity(actor)
     if(!entry&&pending?.key!==item.key&&actor!==m&&!current){seen.delete(actor);continue}
     // Two thresholds prevent chatter as the diver or a fish moves back and forth.
     const near=ratio>=(current?.10:.17)
     if(actor===m||actor===partner||near){
       const candidate=entry||current
       if(candidate)ranked.push({actor,candidate,score:actor===m?Infinity:actor===partner?100:ratio+(current?.12:0)+.08/(1+(serial-item.stamp)/80)})
     }
   }
   if(pending&&!m&&![...seen].some(([a,s])=>s.key===pending.key&&proximity(a)>.10))pending.controller.abort()
   ranked.sort((a,b)=>b.score-a.score)
   const use=new Map(), pinned=new Set()
   let budget=(fish?[400000,950000,1600000]:[710000,3200000,4800000])[level]
   for(const {actor,candidate} of ranked){
     if(candidate.triangles>budget&&actor!==m)continue
     use.set(actor,candidate);pinned.add(candidate)
     budget-=candidate.triangles
     candidate.last=serial
   }
   for(const [actor,entry] of active)if(!use.has(actor)){
     swap(actor,null);active.delete(actor)
   }
   for(const [actor,entry] of use)if(active.get(actor)!==entry){
     swap(actor,entry.g);active.set(actor,entry)
   }
   // Account for shared fin buffers only once. Evict only detached meshes.
   const limit=(fish?[14,30,46]:[34,104,154])[level]*1048576
   let size=0
   for(const entry of cache.values())size+=entry.size
   if(size>limit)for(const [k,entry] of [...cache].sort((a,b)=>a[1].last-b[1].last)){
     if(pinned.has(entry))continue
     cache.delete(k);destroy(entry.g);size-=entry.size
     if(size<=limit)break
   }
 }
}
window.attachReefStudy=function(animals,camera){
 const T=THREE, low=new WeakMap()
 function apply(actor,g){
   if(g&&!low.has(actor))low.set(actor,actor.geometry)
   actor.geometry=g||low.get(actor)
   if(actor.children[0]&&actor.geometry.userData.membrane)actor.children[0].geometry=actor.geometry.userData.membrane
   actor.userData.inspectionDetail=!!g
   if(!g)low.delete(actor)
 }
 async function load(actor,id,signal){
     const {g,meta,fish}=await getReefDetail(id,signal)
     const span=id==='03'?[.1]:window.reefMeshes[id].span
     if(Math.abs(span[0]/meta.extent[0]-1)>.16)throw Error('Check the Blender export scale')
     g.deleteAttribute('illum');g.deleteAttribute('pigment')
     if(id==='03'){
       const index=new Uint32Array(fish.skin.length+fish.fins.length)
       index.set(fish.skin);index.set(fish.fins,fish.skin.length)
       g.setAttribute('color',new T.BufferAttribute(fish.rgba,4,true))
       g.setAttribute('region',new T.BufferAttribute(fish.region,1))
       g.morphTargetsRelative=true
       g.morphAttributes.position=fish.channels.map(a=>new T.BufferAttribute(a,3))
       g.setIndex(new T.BufferAttribute(index,1))
       g.addGroup(0,fish.skin.length,0);g.addGroup(fish.skin.length,fish.fins.length,1)
       g.boundingSphere.radius=.073
     }else{
     g.setAttribute('film',new T.BufferAttribute(fish.film,1))
     g.setAttribute('color',new T.BufferAttribute(fish.color,3,true))
     g.setIndex(new T.BufferAttribute(fish.skin,1))
     const rim=new T.BufferGeometry()
     for(const key in g.attributes)rim.setAttribute(key,g.attributes[key])
     rim.setIndex(new T.BufferAttribute(fish.fins,1))
     g.userData.membrane=rim
     }
     g.userData.master=meta.sha256
     return g
 }
 const update=detailPool(camera,true,load,apply)
 const byIndex=new Map(animals.filter(a=>['02','03','07','09','10','14','18','19','26','27','28'].includes(a.userData.reefId)).map(a=>[a.userData.fishIndex,a]))
 const cleaner=animals.find(a=>a.userData.reefId==='18')
 const client=animals.find(a=>a.userData.reefId==='19')
 return function(index,level,station){
   const actor=byIndex.get(index)||(station?cleaner:null)
   update(actor,actor?.userData.reefId,level,station?(actor===client?cleaner:client):null)
 }
}
window.attachHabitatStudy=function(garden,camera,renderer,pores,prepareSubject){
 const T=THREE, supported=['04','05','06','08','11','12','15','16','17','20','21','22','23','24','25','29','30']
 let target=null
 const patchLoads=new Map()
 const table=garden.sites['11'],bearing=new T.Vector3(),ahead=new T.Vector3()
 // Distances in metres. No downloads on the starting view or for a table
 // behind the lens. A wider exit band avoids thrashing as the diver drifts.
 function nearTable(){
   if(!camera||!table)return false
   bearing.subVectors(table.userData.focus,camera.position)
   const active=target===table
   const d=bearing.length()
   if(d>(active?.91:.65))return false
   camera.getWorldDirection(ahead)
   const along=bearing.dot(ahead)
   const radius=.28
   return along>-radius&&(active||d*d-along*along<(.55*Math.max(0,along)+radius)**2)
 }
 function nearColony(){
   if(!camera||!garden.station?.shelter)return
   camera.getWorldDirection(ahead)
   for(const m of [garden.station.shelter,garden.station.grove]){
     const active=target===m
     bearing.subVectors(m.userData.focus,camera.position)
     const d=bearing.length(),along=bearing.dot(ahead)
     if(d<(active?.454:.326)&&along>-.075&&(active||d*d-along*along<(.58*Math.max(0,along)+.1)**2))return m
   }
 }
 function refreshShadow(m){
   // The garden caches shadows. Update once so the perforations in the
   // visible plate and the light reaching the substrate agree.
   if(m.castShadow&&renderer?.shadowMap)renderer.shadowMap.needsUpdate=true
 }
 // The Light tier needs actual tentacles only when a student asks for
 // Polyps. The optional asset preserves the observed rim at full density
 // with a coarser background, without requesting the complete master.
 async function lightPatch(meta,signal){
   const id=meta.id
   if(!patchLoads.has(id))patchLoads.set(id,new Promise((resolve,reject)=>{
     const script=document.createElement('script')
     script.src=id==='12'?'dive/cauliflower-light.js':'dive/table-light.js'
     script.onload=()=>{script.remove();resolve(id==='12'?window.reefCauliflowerPatch:window.reefTablePatch)}
     script.onerror=()=>{script.remove();patchLoads.delete(id);reject(Error('Missing coral patch'))}
     document.head.appendChild(script)
   }))
   const pack=await patchLoads.get(id)
   if(pack.sha256!==meta.sha256)throw Error('Outdated coral patch')
   signal.throwIfAborted()
   const bytes=Uint8Array.fromBase64?Uint8Array.fromBase64(pack.bytes):Uint8Array.from(atob(pack.bytes),x=>x.charCodeAt(0))
   const stream=new Blob([bytes]).stream().pipeThrough(new DecompressionStream('gzip'))
   const buf=await new Response(stream).arrayBuffer(),n=pack.vertices
   signal.throwIfAborted()
   const g=new T.BufferGeometry()
   const p=Float32Array.from(new Uint16Array(buf,0,n*3),(v,i)=>meta.low[i%3]+meta.extent[i%3]*v/65535)
   g.setAttribute('position',new T.BufferAttribute(p,3))
   g.setAttribute('normal',new T.BufferAttribute(new Int16Array(buf,n*6,n*3),3,true))
   g.setAttribute('pigment',new T.BufferAttribute(new Uint8Array(buf,n*12,n*4),4,true))
   g.setAttribute('illum',new T.BufferAttribute(new Uint8Array(buf,n*16,n*4),4,true))
   g.setIndex(new T.BufferAttribute(new Uint32Array(buf,n*20),1))
   g.computeBoundingSphere()
   return {g}
 }
 function tableSkin(s,m){
   // Reuse the existing mipmapped Acropora pore texture. Project it in
   // rest space with two differently oriented coordinate frames so tissue
   // never swims across a rim. The shadowed underside gets diffuse bounce.
   s.uniforms.tableFlow=m.userData.exposure||{value:new T.Vector2(1,1)}
   s.uniforms.tablePores={value:pores}
   if(m.userData.reefId==='12'){
     s.uniforms.visitors=m.userData.visitors
     s.uniforms.guardColony={value:m===garden.station.grove?1:0}
     s.fragmentShader='#define INTEGRATED_CUPS\n'+s.fragmentShader
   }
   s.fragmentShader=`uniform sampler2D tablePores;
     varying vec2 tissueLight;
     float tableTexture(vec3 p,vec3 w){
       return texture2D(tablePores,p.xy).g*w.z+texture2D(tablePores,p.yz).b*w.x+
              texture2D(tablePores,p.zx).r*w.y-.817;
     }\n`+s.fragmentShader.replace('#include <normal_fragment_maps>',`
       #include <normal_fragment_maps>
       vec3 N=inverseTransformDirection(normal,viewMatrix);
       vec3 p=localP*1000.;
       vec3 w=N*N;
       float thin=tissueLight.y;
       float detailed=1.-smoothstep(.077,.32,length(fwidth(p)));
       vec3 warp=p+.076*sin(p.yzx*2.7+.83*cos(p.zxy))+.027*cos(p.zxy*5.7);
       vec3 spun=(warp+2.*warp.zxy-2.*warp.yzx)/3.;
       vec3 axis=(N+2.*N.zxy-2.*N.yzx)/3.;
       float ridge=tableTexture(spun*.245,axis*axis);
       float fine=tableTexture(warp*.448,w);
       float haze=tableTexture(warp*.039,w);
       vec3 dx=dFdx(p),dy=dFdy(p),u=cross(dy,N),v=cross(N,dx);
       float det=dot(dx,u);
       float bump=(.042*ridge+.019*fine)*(1.-.88*thin);
       vec3 grad=sign(det)*(dFdx(bump)*u+dFdy(bump)*v);
       vec3 frost=normalize(max(.0000001,abs(det))*N-detailed*grad);
       normal=normalize(mat3(viewMatrix)*frost);
       float pattern=(ridge*1.09+fine*.97)*detailed*(1.-.71*thin)+.46*haze;
       diffuseColor.rgb*=clamp(1.+pattern,.44,1.41);
     `).replace('float rim=pow(',`
       float openSky=tissueLight.x;
       #ifdef INTEGRATED_CUPS
         // The rosy tissue keeps some pigment in shadow. Thin tentacles
         // pick up the same warm colour near the more saturated bases.
         outgoingLight*=vec3(1.015,.94,.962);
         outgoingLight+=sqrt(diffuseColor.rgb)*vec3(.105,.042,.039)*thin*(1.-.55*openSky);
       #endif
       float scatter=.031+.065*thin+.034*pow(1.-abs(dot(normalize(vViewPosition),normal)),2.);
       outgoingLight+=sqrt(diffuseColor.rgb)*
         (vec3(1.,.79,.5)*scatter*openSky+vec3(.092,.126,.136)*max(0.,-N.z));
       // Retain the ivory rim and pore detail under a passing caustic.
       outgoingLight/=1.+.31*max(vec3(0.),outgoingLight-.29);
       float rim=pow(`)
 }
 // Each staghorn tentacle has a fixed ring of four vertices, two moving
 // rings and a tip. Store the displacement from that ring's centre in
 // 20 micrometre steps. This keeps the stalk fixed on sideways branches.
 function anchorStaghorn(g){
   const {position:p,pigment}=g.attributes
   const delta=new Int8Array(3*p.count)
   for(let tip=12;tip<p.count;tip++){
     if(pigment.array[4*tip+3]!==26)continue
     const first=3*(tip-12),a=p.array
     for(let k=first;k<first+3;k++){
       const centre=(a[k]+a[k+3]+a[k+6]+a[k+9])*.25
       for(let j=k+12;j<=k+36;j+=3)
         delta[j]=T.MathUtils.clamp(Math.round((a[j]-centre)*50000),-127,127)
     }
   }
   g.setAttribute('rootPart',new T.BufferAttribute(delta,3))
 }
 function response(id){
   // Per-species deformations in the current host frame.
   if(id==='29'||id==='30')return window.sandBend(id,null,null,'')+window.sandConform(id)
   const common=`
     float flex=smoothstep(.025,.91,w);
     float phase=sea*1.66+q.x*2.7+q.y*2.4;
     float shadow=1.-smoothstep(.008,.091,length(shade-position));
     vec2 ripple=vec2(sin(phase-1.6*w),.37*cos(1.49*phase+w));
     vec2 surge=vec2(current,0.)+drift;
   `
   if(id==='21')return `
     if(pigment.a<.99){
       vec3 stalk=rootPart.xyz*.00002;
       vec3 base=position-stalk;
       float tip=1.-smoothstep(.10,1.,pigment.a);
       float pass=retreat*(1.-smoothstep(.019,.072,distance(base,shade)));
       float pull=max(pass,smoothstep(.125,.23,length(drift)));
       float flick=sin(sea*2.4+base.x*515.+base.y*419.);
       transformed=base+stalk*(1.-.98*pull)*(1.+.32*nightExtension);
       transformed.xy+=tip*tip*(1.-pull)*(.0018*drift+vec2(.000079*flick,0.));
     }`
   if(id==='12')return `
     // Illum.a indexes 256 tilt directions from each polyp's own cup.
     float tip=1.-smoothstep(.10,1.,pigment.a);
     tissueLight=vec2(illum.x,tip);
     if(tip>0.){
       float code=floor(illum.w*255.+.5);
       float yaw=mod(code,16.)*.39269908;
       float elev=(floor(code/16.)-7.5)*.20943951;
       vec3 axis=vec3(cos(yaw)*cos(elev),sin(yaw)*cos(elev),sin(elev));
       float reaction=0.;
       for(int i=0;i<10;i++){
         float d=distance(visitors[i].xyz,position);
         float close=1.-smoothstep(mix(.011,.002,guardColony),mix(.041,.015,guardColony),d);
         reaction=max(reaction,close*visitors[i].w);
       }
       vec3 flow=vec3(drift,0.)*mix(.24,1.,illum.z);
       float phase=sea*2.24+position.x*66.+position.y*93.+position.z*77.-.55*tip;
       float pulse=max(reaction,.57*smoothstep(.086,.142,length(flow)));
       vec3 drag=flow-axis*dot(axis,flow)*.75;
       float reach=mod(floor(illum.y*255.+.5),16.)*.0001;
       transformed+=drag*reach*(3.9+.67*sin(phase))*tip*tip*(1.-pulse);
       transformed-=axis*tip*reach*(.66*pulse+.33*length(flow));
     }`
   if(id==='11')return `
     // Blender paints a rigid skeleton and a graded flex mask on the
     // separate thread rings. The cup lip and attachment never translate.
     float tip=1.-smoothstep(.10,1.,pigment.a);
     tissueLight=vec2(illum.x,tip);
     if(tip>0.){
       float exposed=mix(.27,1.,illum.z);
       float shelter=mix(tableFlow.x,tableFlow.y,smoothstep(-.08,.08,position.x));
       vec2 flowHere=drift*exposed*shelter;
       float phase=sea*2.13+position.x*87.+position.y*71.;
       float stress=smoothstep(.125,.205,length(flowHere));
       float pass=retreat*(1.-smoothstep(.021,.092,distance(shade.xy,position.xy)));
       float retract=max(stress,pass);
       vec2 bend=flowHere*(.0038+.00066*sin(phase));
       transformed.xy+=tip*tip*(1.-retract)*bend;
       transformed.z-=tip*(.00046*retract+52.*dot(bend,bend)-.00026*nightExtension*(1.-retract));
     }`
   if(id==='06')return common+`
     float tip=flex*flex;
     transformed.xy+=tip*(.042*surge+.0038*ripple);
     for(int j=0;j<2;j++){
       vec3 delta=position-(j==0?hostA:hostB);
       float touch=1.-smoothstep(.012,.06,length(delta));
       transformed.xy+=.004*tip*touch*normalize(delta.xy+vec2(.00001));
       transformed.z-=.003*tip*touch;
     }
     transformed.z-=.011*retreat*tip;`
   if(id==='08')return window.clamMotion
   if(id==='15')return common+`
     float fan=smoothstep(.04,.23,w);
     transformed.xy+=len*flex*(.32*surge+.009*ripple);
     transformed=mix(transformed,vec3(0.,0.,low+.027*height),smoothstep(.05,.99,retreat)*fan);`
   if(id==='16'||id==='17')return common+`
     transformed.xy+=len*flex*(.135*surge+.0036*ripple)*${id==='16'?'1.0':'.48'};
     transformed.z-=height*flex*(.079*shadow+.126*retreat-.027*nightExtension*(1.-retreat));`
   if(['05','20','24','25'].includes(id))return common+`
     vec2 shift=flex*flex*(.34*surge+.009*ripple)*${id==='20'||id==='24'?'1.0':'.48'};
     transformed.xy+=height*shift;
     transformed.z-=height*dot(shift,shift)*.41;`
   return common+`
     float softPart=1.-smoothstep(.985,.999,pigment.a);
     transformed.xy+=.001*softPart*(ripple+surge*7.);
     transformed.z-=.0016*softPart*(shadow+retreat-nightExtension*(1.-retreat)*${id==='22'||id==='23'?'1.5':'.38'});`
 }
 // Both resolutions share a material, a rest frame and live current/animal inputs.
 const originals=new WeakMap()
 for(const m of garden.meshes){
     const id=m.userData.reefId
     if(!supported.includes(id)||!m.geometry.attributes.pigment)continue
     const coral=id==='11'||id==='12'
     originals.set(m,m.geometry)
     const old=m.material,mat=old.clone()
     mat.customProgramCacheKey=()=>id+'-discovery'+(m.userData.crownPalette?'Tint':'')
     mat.onBeforeCompile=s=>{
       old.onBeforeCompile(s)
       const i=s.vertexShader.indexOf('vec3 q=position/len;'),j=s.vertexShader.indexOf('habitat=(modelMatrix',i)
       if(i<0||j<0)throw Error('Missing live reef shader')
       if(coral)tableSkin(s,m)
       s.vertexShader=(id==='12'?'uniform vec4 visitors[10]; uniform float guardColony;':'')+
         (coral?'uniform vec2 tableFlow; varying vec2 tissueLight;':'')+(id==='08'?'':'attribute vec4 illum;')+'attribute vec4 pigment; varying vec3 form;\n'+s.vertexShader.slice(0,i)+
         'vec3 q=position/len;form=pigment.rgb*'+(coral?'(.59+.31*illum.x+.19*illum.y);':'(.76+.156*illum.x+.145*illum.y);')+(id==='08'?'form*=mix(1.045,1.13,illum.z);':'')+
         response(id)+s.vertexShader.slice(j)
       if(m.userData.crownPalette){
         s.uniforms.crownPalette={value:m.userData.crownPalette}
         s.vertexShader='uniform vec3 crownPalette[4];\n'+s.vertexShader.replace('float fan=smoothstep',`
           float tint=clamp((pigment.g-.1)*3.25,0.,2.999);
           int band=int(tint);
           form=mix(form,mix(crownPalette[band],crownPalette[band+1],fract(tint)),smoothstep(.04,.23,w));
           float fan=smoothstep`)
       }
       s.fragmentShader='varying vec3 form;\n'+s.fragmentShader.replace('diffuseColor.rgb=pow(diffuseColor.rgb,','diffuseColor.rgb=pow(form,')
     }
     m.material=mat
 }
 function apply(m,g){
   m.geometry=g||originals.get(m)
   m.userData.refreshFringe?.()
   m.userData.inspectionDetail=!!g
   refreshShadow(m)
 }
 async function load(m,key,signal){
   const id=m.userData.reefId,meta=window.reefMasters[id],patch=key.endsWith('-patch')
   const {g}=await (patch?lightPatch(meta,signal):getReefDetail(id,signal))
   if(signal.aborted)return g
   const base=window.reefMeshes[id]
   // Translation only. Avoid scanning normals and rebuilding large bounds.
   const offset=base.lo.map((v,k)=>v-meta.low[k])
   const p=g.attributes.position.array,[x,y,z]=offset
   if(x||y||z){
     for(let j=0;j<p.length;j+=3){p[j]+=x;p[j+1]+=y;p[j+2]+=z}
     g.boundingSphere.center.add(new T.Vector3(x,y,z))
   }
   g.userData.master=meta.sha256+(patch?'-patch':'')
   if(id==='21')anchorStaghorn(g)
   if(id==='12'&&prepareSubject){
     const preview=new T.Mesh(g,m.material)
     preview.receiveShadow=m.receiveShadow
     try{await prepareSubject(preview)}
     catch(e){console.warn('Coral will compile on first draw',e)}
   }
   return g
 }
 const update=detailPool(camera,false,load,apply)
 return function(id,level,swimming,polypView,observed){
   let colony=id==='12'?observed||garden.sites['12']:id==='13'?garden.station.grove:id==='14'&&level>0?garden.station.shelter:null
   if(!id&&swimming&&level>0)colony=nearColony()
   if(colony)id='12'
   if(!id&&swimming&&level>0&&nearTable())id='11'
   const patch=(id==='11'||id==='12')&&level===0&&!!polypView
   const meta=window.reefMasters?.[id]
   const want=colony||(observed?.userData.reefId===id?observed:null)||garden.sites[id]||garden.animals.find(m=>m.userData.reefId===id)
   target=meta&&want&&originals.has(want)&&(level>0||patch||meta.triangles<=650000)?want:null
   update(target,patch?id+'-patch':id,level)
 }
}
