/* The fish and cell populations are stepped at 60 Hz. None of the
   behavioural inputs come from the camera, torch or selected subject. */
window.nightLife=function({T,scene,reef,school,garden,life,polyps,seed,optic,state,shark}){
 const {fx,depth,u}=optic,V=T.Vector3,{clamp,smoothstep}=T.MathUtils,pi=Math.PI
 let key=seed^93771
 const rand=()=>((key=Math.imul(key,1664525)+1013904223>>>0)/4294967296)
 const closeParts=flashlightForm(T,true),distantParts=flashlightForm(T,false)
 const form=buildLanternGeometry(T,true,closeParts),far=buildLanternGeometry(T,false,distantParts)
 const port=window.lanternOrgan
 // Only the cap triangles participate in the light pass. Their brightness
 // is constant. As the actual cup rolls, its back and the floor of the
 // socket write depth in the main pass, hiding the light from view.
 const coat=new T.MeshStandardMaterial({vertexColors:true,roughness:.38,metalness:.12})
 const tissue=new T.ShaderMaterial({uniforms:u,depthWrite:false,
   vertexShader:`varying vec2 arc;
   void main(){
     arc=vec2(cos(6.2831853*(uv.y-.5)),sin(3.14159265*uv.x));
     gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
   }`,
   fragmentShader:depth+`varying vec2 arc;
   void main(){
     float z=metres(gl_FragCoord.z);
     if(z>sceneZ()+.000024+.00003*z)discard;
     float falloff=exp(-.27*z*z)*smoothstep(.42,.94,dark);
     float core=smoothstep(.26,.82,arc.x)*smoothstep(.0,.51,arc.y);
     vec3 light=mix(vec3(.022,.28,.52),vec3(.28,.85,.96),core);
     light=mix(light,vec3(.91,.956,.785)*(.51+.49*core),.74*(1.-smoothstep(.0,.55,abs(lamp-1.))));
     gl_FragColor=vec4(light*falloff*(.82+.18*arc.x),1.);
     #include <colorspace_fragment>
   }`})
 function jointGeometry(d){
   const {pivot,axis,slide,angle,side}=d.hinge
   const shell=new T.BufferGeometry(),cap=new T.BufferGeometry()
   const coords=d.p.map((x,i)=>x-pivot[i%3])
   const position=new T.Float32BufferAttribute(coords,3)
   shell.setAttribute('position',position)
   shell.setAttribute('color',new T.Float32BufferAttribute(d.col,3))
   shell.setIndex(d.ix);shell.computeVertexNormals()
   cap.setAttribute('position',position)
   cap.setAttribute('uv',new T.Float32BufferAttribute(d.uv,2))
   cap.setIndex(d.lit.flatMap(j=>d.ix.slice(3*j,3*j+3)))
   const centre=new V(.5-port.station,(port.y+port.depth)*side,port.z)
   return {shell,cap,pivot:new V(...pivot),axis:new V(...axis),slide:new V(...slide),
     tip:centre.sub(new V(...pivot)),angle,side}
 }
 const nearCups=closeParts.filter(d=>d.hinge).map(jointGeometry)
 const farCups=distantParts.filter(d=>d.hinge).map(jointGeometry)
 function mountCups(body,lamp){
   return nearCups.map((rig,index)=>{
     const cup=new T.Mesh(rig.shell,coat),face=new T.Mesh(rig.cap,tissue)
     body.add(cup);lamp.add(face)
     return {cup,face,rig,far:farCups[index]}
   })
 }
 const group=[],delta=new V(),flow=new V(),look=new V(),aim=new V(),mouth=new V()
 const root=new T.Group(),shine=new T.Group()
 scene.add(root);fx.add(shine)
 for(let i=0;i<15;i++){
   const params={beat:{value:rand()*6},steer:{value:0},opened:{value:0}}
   const body=new T.Mesh(far,lanternMaterial(T,params))
   const lamp=new T.Group(),cups=mountCups(body,lamp)
   root.add(body);shine.add(lamp)
   const length=.114+.029*rand()
   body.scale.setScalar(length);lamp.scale.copy(body.scale)
   const home=new V(1.55+.123*(i%5),2.38+.099*Math.floor(i/5),.586+.055*Math.floor(i/5))
   const p=body.position.copy(home)
   const f={i,body,lamp,cups,p,home,length,params,yaw:-pi/2+.48*(rand()-.5),pitch:0,rate:0,pace:.09,
     v:new V(),dir:new V(),tail:new V(),timer:rand()*.168,on:rand()>.45,opens:0,light:0,phase:rand()*2*pi,chew:0,
     feeding:false,course:new V(),focus:new V(),eaten:0,travel:0}
   body.userData={reefId:'60',individual:i,focus:f.focus,size:.267,tilt:.076,angle:-1.57}
   group.push(f)
 }
 garden.sites['60']=group[0].body
 const food=Array.from({length:56},()=>({p:new V(),life:0}))
 const preyMesh=new T.InstancedMesh(new T.SphereGeometry(.0016,6,4),new T.MeshBasicMaterial({color:0xffdfad}),food.length)
 const temp=new T.Object3D()
 preyMesh.frustumCulled=false;scene.add(preyMesh)
 const centre=new V(1.8,1.70,.693)
 function movePrey(dt){
   for(const b of food){
     b.life-=dt
     if(!state.prey||!life.mode.night){b.life=0;continue}
     if(b.life<=0){
       b.p.set(1.8+(rand()-.5)*.96,1.72+(rand()-.5)*.46,.679+(rand()-.5)*.247)
       b.life=1+rand()*6
     }
     b.p.addScaledVector(school.current(b.p,flow),dt)
     b.p.z+=.005*dt
   }
 }
 function sense(f,t){
   const {p,course}=f
   const outside=f.outside=reefRhythm(school,60,f.phase)>.48
   const target=outside?centre:f.home
   course.subVectors(target,p)
   if(outside){
     course.x+=.18*Math.sin(.53*t)+.185*Math.cos(f.phase+.51*t)
     course.y+=.154*Math.sin(f.phase+t*.54);course.z+=.096*Math.cos(t*.39+f.phase)
     course.z*=2.5;course.y*=1.55
     course.clampLength(0,.245)
     course.addScaledVector(f.v,.38)
   }else course.multiplyScalar(2).clampLength(0,.245)
   // Capture is measured from the mouth. A detection can lengthen the
   // next exposure without a capture. A hidden neighbour has less influence.
   let snack=null,best=.18
   mouth.copy(p).addScaledVector(f.dir,.49*f.length)
   if(outside&&state.prey&&f.chew<=0){
     for(const b of food){
       const d=delta.subVectors(b.p,mouth).length()
       if(b.life>0&&d<best&&delta.dot(f.dir)>-.1*d){snack=b;best=d}
     }
   }
   f.feeding=!!snack||f.chew>0
   if(snack){
     course.lerp(delta.subVectors(snack.p,mouth).setLength(.174),.76)
     if(best<.008){snack.life=0;f.chew=.38;f.eaten++}
   }
   for(const o of group)if(o!==f){
     const d=delta.subVectors(p,o.p).length()
     if(d<.28&&outside)course.addScaledVector(o.v,o.light>.5?.041:.009)
     if(d<.21)course.addScaledVector(delta,.45*(1-d/.21)/Math.max(.001,d))
   }
   // Keep the high side lanes clear of the buttresses, turn before the roof.
   if(p.y>2.02){
     course.x+=clamp((clamp(p.x,1.58,2.04)-p.x)*4.2,-.45,.45)
     course.z+=clamp((.649-p.z)*3.8,-.36,.36)
   }
   for(const id of [34,35]){
     const dist=delta.subVectors(p,reef.ledge.states[id].p).length()
     if(dist<.24)course.addScaledVector(delta,(.24-dist)*3/Math.max(.01,dist))
   }
   if(p.y>2.31&&outside)course.y-=.2
   if(p.y<1.37)course.y+=.31
   course.x+=3.2*(clamp(p.x,1.459,2.141)-p.x)
   if(p.z<.546)course.z+=.22
   if(p.z>.86)course.z-=.22
 }
 function swim(f,dt,t){
   const {course,p,params}=f
   f.chew=Math.max(0,f.chew-dt)
   const da=Math.atan2(course.y,course.x)-f.yaw
   const diff=Math.atan2(Math.sin(da),Math.cos(da))
   const limit=reefTurnLimit(f,dt,3.5,f.length)
   // When a target crosses behind the shoal, finish the turn and
   // glide ahead before picking another. Avoid repeatedly circling it.
   if(f.coast>0)f.coast-=dt
   if(f.rate*(f.arc||0)<0)f.arc=0
   f.arc=(f.arc||0)+f.rate*dt
   if(Math.abs(f.arc)>3.75){
     f.coast=.38
     f.arc=0
   }
   const glide=f.coast>0&&!f.feeding&&p.x>1.54&&p.x<2.06&&p.y>1.48&&p.y<1.97
   const request=glide?0:clamp(diff*4.3,-limit,limit)
   f.rate=clamp(f.rate+(request-f.rate)*(1-Math.exp(-dt*9)),-limit,limit)
   f.yaw+=dt*f.rate
   const incl=clamp(Math.atan2(course.z,Math.max(.028,Math.hypot(course.x,course.y))),-.54,.54)
   const trim=dt*Math.min(1.52,.16+2.33*f.worldSpeed)
   f.pitch+=clamp((incl-f.pitch)*(1-Math.exp(-dt*6)),-trim,trim)
   f.dir.set(Math.cos(f.yaw)*Math.cos(f.pitch),Math.sin(f.yaw)*Math.cos(f.pitch),Math.sin(f.pitch))
   // Use a forward stroke to round a corner. At the refuge the animal
   // can trim its position with paired fins without chasing its own tail.
   const cruising=f.outside||p.distanceTo(f.home)>.134
   const wanted=cruising?Math.max(Math.min(.221,course.length()),.108*Math.min(1,Math.abs(diff))):0
   f.pace+=(wanted-f.pace)*(1-Math.exp(-dt*6))
   f.v.copy(f.dir).multiplyScalar(f.pace).addScaledVector(school.current(p,flow),.15)
   if(!cruising)f.v.lerp(delta.subVectors(f.home,p).multiplyScalar(2.4).clampLength(0,.072),1-clamp(f.pace*8,0,1))
   p.addScaledVector(f.v,dt)
   // Bank into a turn, with tail flex lagging the head.
   f.body.rotation.set(-.037*f.rate,-f.pitch,f.yaw,'ZYX')
   params.beat.value+=dt*(6.2+72*f.pace)
   params.steer.value=-f.rate*.25
   // Keep each fish's oscillator continuous at a change of behaviour.
   // A change of state affects the next interval, without resetting phase.
   f.timer-=dt
   if(f.timer<=0){
     f.on=!f.on
     if(f.on)f.opens++
     f.timer+=lanternInterval(f.feeding,f.on,rand(),!f.outside)
   }
   f.light=lanternExposure(f.light,f.on,dt)
   f.focus.copy(p)
   f.tail.copy(p).addScaledVector(f.dir,-.455*f.length)
   f.tail.x-=Math.sin(f.yaw)*.013*Math.sin(params.beat.value-6.1)
   f.tail.y+=Math.cos(f.yaw)*.013*Math.sin(params.beat.value-6.1)
 }
 // Soft emission kernels, depth tested at each point. Plankton are not
 // animated stars. A short impulse is advected and decays in its own water.
 function emitters(count){
   const g=new T.BufferGeometry(),xyz=new T.BufferAttribute(new Float32Array(count*3),3),power=new T.BufferAttribute(new Float32Array(count*2),2)
   g.setAttribute('position',xyz);g.setAttribute('pulse',power)
   const points=new T.Points(g,new T.ShaderMaterial({uniforms:u,transparent:true,depthWrite:false,blending:T.AdditiveBlending,
    vertexShader:`uniform vec2 px;attribute vec2 pulse;varying vec3 flash;
     void main(){
       vec4 p=modelViewMatrix*vec4(position,1.);
       float size=abs(pulse.y)*projectionMatrix[1][1]/(-p.z*px.y);
       gl_PointSize=clamp(size,4.,140.);
       flash=vec3(pulse.x,pulse.y,-p.z);gl_Position=projectionMatrix*p;
     }`,
    fragmentShader:depth+`varying vec3 flash;
      void main(){
       if(flash.z>sceneZ()+.00025)discard;
       vec2 v=gl_PointCoord-.5;
       float r=dot(v,v),d=flash.z;
       if(r>.25)discard;
       float halo=exp(-r*22.);
       float bright=flash.y<0.?halo*.22:halo*.42+1.17*exp(-r*105.);
       gl_FragColor=vec4(.115,.65,1.,flash.x*bright*exp(-.20*d*d)*smoothstep(.66,.95,dark));
      }`}))
   points.frustumCulled=false;fx.add(points)
   let i=0
   return {add(p,f,size){if(i<count){xyz.setXYZ(i,p.x,p.y,p.z);power.setXY(i++,f,size)}},
     finish(){g.setDrawRange(0,i);xyz.needsUpdate=power.needsUpdate=true;i=0}}
 }
 const flashes=emitters(950)
 const pulses=[]
 const sources=group.map(f=>({f})).concat([{ledge:34},{ledge:35},...school.fish.slice(0,8).map(fish=>({fish}))])
 let total=0
 function stir(dt,t){
   for(let j=pulses.length-1;j>=0;j--){
     const a=pulses[j]
     a.p.addScaledVector(school.current(a.p,flow),dt)
     a.age+=dt
     if(a.age>a.end)pulses.splice(j,1)
   }
   if(!life.mode.night||!state.density)return
   for(const src of sources){
     const f=src.f
     const p=f?f.tail:src.fish?look.copy(src.fish.position).addScaledVector(src.fish.heading,-.043):reef.ledge.states[src.ledge].p
     if(!src.last){src.last=p.clone();continue}
     const speed=src.last.distanceTo(p)/dt
     src.last.copy(p)
     if(speed<.055||speed>2.3)continue
     excite(p,t,speed,dt,f?20:27,.017)
   }
 }
 function excite(p,t,speed,dt,weight,radiusLimit,age=0){
     const patch=.5+.26*Math.sin(p.x*6.9-t*.48+p.z*7.5)+.24*Math.cos(5*p.y+t*.19)
     const density=state.density*(.027+smoothstep(patch,.33,.91))
     const prob=density*(speed-.045)*dt*weight
     for(let q=prob;q>0;q--){
       if(q<1&&rand()>q)break
       const radius=radiusLimit*Math.sqrt(rand()),theta=rand()*pi*2
       pulses.push({age,p:p.clone().add(new V(Math.cos(theta)*radius,Math.sin(theta)*radius,(rand()-.5)*2*radius)),
         end:.104+rand()*.092,brightness:.53+.46*rand(),size:.006+rand()*.005})
       total++
     }
 }
 // The shark rig is sampled once per display frame. Distribute triggers
 // over the actual swept interval even in time-lapse and on slow devices.
 const prior=new V()
 let lastWake=-1,sharkFlashes=0
 function wake(){
   if(!shark?.loaded||lastWake===state.clock)return
   const dt=state.clock-lastWake,tail=shark.wake
   if(lastWake>=0&&dt>0&&life.mode.night&&state.density){
     const speed=prior.distanceTo(tail)/dt
     const intervals=Math.ceil(dt*60)
     if(speed>.055&&speed<4){
       const n=total
       for(let i=1;i<=intervals;i++){
         const age=dt*(1-i/intervals)
         if(age<.196)excite(look.lerpVectors(prior,tail,i/intervals),state.clock-age,speed,dt/intervals,275,.056,age)
       }
       sharkFlashes+=total-n
     }
   }
   prior.copy(tail);lastWake=state.clock
 }
 // Choose real polyp bases from upward-facing parts of the master colony.
 // A neighbouring colony uses its own transformed branch vertices.
 const seeds=[]
 for(let j=0;j<3;j++){
   const o=reef.corals[j],g=o.geometry,attr=g.attributes.position
   o.updateMatrixWorld()
   const n=j?1040:2050
   for(let i=0;i<n;i++){
     const k=Math.floor(rand()*attr.count)
     const p=j?new V().fromBufferAttribute(attr,k).applyMatrix4(o.matrixWorld):polyps.centres[Math.floor(rand()*polyps.centres.length)].clone()
     if(p.z<.095||j&&g.attributes.normal.getZ(k)<.25)continue
     seeds.push({base:p,p:p.clone(),start:1.8+3.9*j+rand()*21,rate:.009+.005*rand(),size:.00085+rand()*.00065})
   }
 }
 const eggs=new T.InstancedMesh(new T.SphereGeometry(1,7,5),new T.MeshPhongMaterial({color:0xffab94,specular:0xe3a48b,emissive:0x000000}),seeds.length)
 eggs.frustumCulled=false;scene.add(eggs)
 for(let i=0;i<seeds.length;i++)eggs.setColorAt(i,new T.Color().setRGB(1,.75+.24*rand(),.79+.2*rand()))
 let age=0,released=0
 function spawn(dt){
   if(state.event!=='spawn'||!life.mode.night){age=0;released=0;return}
   age+=dt;released=0
   for(const b of seeds){
     if(age<b.start){b.p.copy(b.base);continue}
     const p=b.p
     if(p.z>1.7)continue
     p.addScaledVector(school.current(p,flow),dt*.14*smoothstep(age-b.start,0,3));p.z+=dt*b.rate;released++
   }
 }
 // A capsule from the gill region to the caudal peduncle. Use a small
 // symmetric positional correction if neighbouring turning envelopes meet.
 function separate(){
   for(let pass=0;pass<2;pass++)for(const f of group){
     for(let j=0;j<f.i;j++){
       const o=group[j]
       if(o.p.distanceToSquared(f.p)>.024)continue
       for(const k of [-.28,0,.28]){
         delta.subVectors(f.p,o.p).addScaledVector(f.dir,k*f.length)
         delta.addScaledVector(o.dir,-clamp(delta.dot(o.dir),-.29*o.length,.29*o.length))
         const d=delta.length(),gap=.155*(f.length+o.length)
         if(d<gap&&d>1e-7){
           delta.multiplyScalar((gap-d)*.5/d)
           f.p.add(delta);o.p.sub(delta)
         }
       }
     }
     if(f.p.y>2.15){
       f.p.x=clamp(f.p.x,1.49,2.13)
       f.p.z=clamp(f.p.z,.558,.714)
       f.p.y=Math.min(2.69,f.p.y)
     }
     f.focus.copy(f.p)
   }
 }
 function step(dt){
   const t=state.clock+=dt
   movePrey(dt)
   for(const f of group)sense(f,t)
   for(const f of group)swim(f,dt,t)
   separate()
   stir(dt,t);spawn(dt)
 }
 function prepare(camera,level,macro){
   wake()
   root.visible=shine.visible=!macro&&camera.position.distanceTo(centre)<3.8
   for(const f of group){
     const distance=f.p.distanceTo(camera.position)
     f.body.geometry=distance<(level?.69:.38)?form:far
     f.lamp.position.copy(f.p);f.lamp.quaternion.copy(f.body.quaternion)
     f.lamp.visible=f.body.visible&&reef.ledge.dark.value>.4
     if(!root.visible)continue
     const roll=lanternRoll(f.light)
     f.params.opened.value=Math.max(0,Math.cos(f.cups[0].rig.angle*roll))
     for(const {cup,face,rig,far:low} of f.cups){
       const shape=f.body.geometry===form?rig:low
       cup.geometry=shape.shell;face.geometry=shape.cap
       cup.position.copy(rig.pivot).addScaledVector(rig.slide,roll)
       cup.quaternion.setFromAxisAngle(rig.axis,rig.angle*roll)
       face.position.copy(cup.position);face.quaternion.copy(cup.quaternion)
       if(!f.lamp.visible)continue
       // Place the diffuse halo at the moving centre of the exposed cap.
       const p=look.copy(rig.tip).applyQuaternion(cup.quaternion).add(cup.position)
         .multiplyScalar(f.length).applyQuaternion(f.body.quaternion).add(f.p)
       const normal=delta.set(0,rig.side,0).applyQuaternion(cup.quaternion).applyQuaternion(f.body.quaternion)
       const toward=aim.subVectors(camera.position,p).normalize().dot(normal)
       const power=clamp(toward+.12,0,1)*f.params.opened.value
       if(power>.001)flashes.add(p,power,-.030)
     }
   }
   for(const a of pulses){
     const f=a.age/a.end
     flashes.add(a.p,a.brightness*Math.min(1,.3+f*16)*Math.exp(-2.42*f),a.size)
   }
   flashes.finish()
   let i=0
   for(const b of food)if(b.life>0){
     temp.position.copy(b.p);temp.scale.set(1,.62,.59);temp.updateMatrix()
     preyMesh.setMatrixAt(i++,temp.matrix)
   }
   preyMesh.count=i;preyMesh.visible=i>0;preyMesh.instanceMatrix.needsUpdate=true
   eggs.visible=age>0;eggs.count=0
   if(eggs.visible){
     for(const b of seeds)if(b.p.z<=1.7&&age>b.start-2){
       temp.position.copy(b.p);temp.scale.setScalar(b.size)
       temp.updateMatrix();eggs.setMatrixAt(eggs.count++,temp.matrix)
     }
     eggs.instanceMatrix.needsUpdate=true
   }
 }
 return {step,prepare,group,restart(){age=0;released=0;for(const b of seeds)b.p.copy(b.base)},
   pick(list){if(root.visible)for(const f of group)list.push(f.body)},
   stats(){return {age,sharkFlashes,released,bundles:eggs.count,pulses:pulses.length,total,food:preyMesh.count,
     school:group.map(f=>({id:f.i,p:f.p.toArray(),dir:f.dir.toArray(),on:f.light,opens:f.opens,feeding:f.feeding,eaten:f.eaten}))}}}
}
