/* The fish and cell populations are stepped at 60 Hz. None of the
   behavioural inputs come from the camera, torch or selected subject. */
window.nightLife=function({T,scene,reef,school,garden,life,polyps,seed,optic,state,shark,swimmers,meadow,ocean}){
 const {fx,depth,u,spill}=optic,V=T.Vector3,{clamp,smoothstep}=T.MathUtils,pi=Math.PI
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
 const group=[],longAxis=new V(),delta=new V(),flow=new V(),look=new V(),aim=new V(),mouth=new V()
 const root=new T.Group(),shine=new T.Group()
 scene.add(root);fx.add(shine)
 for(let i=0;i<15;i++){
   const params={beat:{value:rand()*6},steer:{value:0}}
   const body=new T.Mesh(far,lanternMaterial(T,params))
   const lamp=new T.Group(),cups=mountCups(body,lamp)
   root.add(body);shine.add(lamp)
   const length=.114+.029*rand()
   body.scale.setScalar(length);lamp.scale.copy(body.scale)
   const home=new V(1.55+.123*(i%5),2.38+.099*Math.floor(i/5),.586+.055*Math.floor(i/5))
   const p=body.position.copy(home)
   const f={i,body,lamp,cups,p,home,length,params,yaw:-pi/2+.48*(rand()-.5),pitch:0,rate:0,pace:.09,
     v:new V(),dir:new V(),timer:rand()*.168,on:rand()>.45,opens:0,light:0,phase:rand()*2*pi,chew:0,
     feeding:false,course:new V(),focus:new V(),eaten:0,travel:0}
   body.userData={reefId:'60',individual:i,focus:f.focus,size:.267,tilt:.076,angle:-1.57}
   group.push(f)
 }
 // The school is created after the reef's initial water pass. Apply
 // scatter to the skin and rotating covers. The luminous caps in shine
 // already attenuate their own light in the separate emission pass.
 ocean.bind(root)
 garden.sites['60']=group[0].body
 // The feeding markers need a shaded surface to catch the organ light.
 // Keep the same capture points and length, with a tapered rear profile.
 const food=Array.from({length:56},(_,i)=>({p:new V(),life:0,phase:i*2.39996}))
 const preyShape=new T.SphereGeometry(.0016,12,8)
 const vertex=preyShape.attributes.position
 for(let i=0;i<vertex.count;i++){
   const x=vertex.getX(i)/.0016,taper=.79+.29*x
   vertex.setY(i,vertex.getY(i)*taper)
   vertex.setZ(i,vertex.getZ(i)*taper+.00019*x*x)
 }
 preyShape.computeVertexNormals()
 const preyMesh=new T.InstancedMesh(preyShape,new T.MeshStandardMaterial({color:0xdac29f,roughness:.59}),food.length)
 const temp=new T.Object3D()
 preyMesh.frustumCulled=false;scene.add(preyMesh);ocean.bind(preyMesh)
 const centre=new V(1.8,1.70,.693)
 function movePrey(dt){
   for(const b of food){
     b.life-=dt
     if(!state.prey||!life.mode.night){b.life=0;continue}
     if(b.life<=0){
       b.p.set(centre.x+(rand()-.5)*.86,centre.y+(rand()-.5)*.55,.679+(rand()-.5)*.247)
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
   if(p.y<1.13)course.y+=.31
   const spread=.20*(1-smoothstep(p.y,1.62,2.02))
   course.x+=3.2*(clamp(p.x,1.459-spread,2.141+spread)-p.x)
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
 }
 // Soft emission kernels, depth tested at each point. Plankton are not
 // animated stars. A short impulse is advected and decays in its own water.
 function emitters(count){
   const g=new T.BufferGeometry(),xyz=new T.BufferAttribute(new Float32Array(count*3),3),power=new T.BufferAttribute(new Float32Array(count*3),3)
   g.setAttribute('position',xyz);g.setAttribute('pulse',power)
   const points=new T.Points(g,new T.ShaderMaterial({uniforms:u,transparent:true,depthWrite:false,blending:T.AdditiveBlending,
    vertexShader:`uniform vec2 px;attribute vec3 pulse;varying vec4 flash;
     void main(){
       vec4 p=modelViewMatrix*vec4(position,1.);
       float size=abs(pulse.y)*projectionMatrix[1][1]/(-p.z*px.y);
       // Keep a sub-pixel photocyte visible as a fine optical point.
       // Cap near-field scatter, especially when passing between blades.
       if(pulse.z>0.)size=clamp(size,6.5,28.);
       if(pulse.z<0.)size=clamp(size,8.,43.);
       gl_PointSize=clamp(size,4.,140.);
       flash=vec4(pulse.x,pulse.y,-p.z,pulse.z);gl_Position=projectionMatrix*p;
     }`,
    fragmentShader:depth+`varying vec4 flash;
      void main(){
       if(flash.z>sceneZ()+(flash.w>0.?.00037:.00025))discard;
       vec2 v=gl_PointCoord-.5;
       float r=dot(v,v),d=flash.z;
       if(r>.25)discard;
       float halo=exp(-r*22.);
       float bright=flash.y<0.?halo*.042:halo*.27+1.03*exp(-r*122.);
       vec3 hue=vec3(.115,.65,1.);
       if(flash.w>0.){
         hue=vec3(.175,1.,.635);
         bright=halo*.24+1.12*exp(-r*95.);
       }else if(flash.w<0.){
         float core=exp(-r*124.);
         hue=mix(vec3(.036,.37,1.),vec3(.40,.96,1.),clamp(core*.56+flash.x*.32,0.,1.));
         bright=.32*halo+1.10*core;
       }
       gl_FragColor=vec4(hue,flash.x*bright*exp(-.20*d*d)*smoothstep(.66,.95,dark));
      }`}))
   points.frustumCulled=false;fx.add(points)
   let i=0
   return {add(p,f,size,kind=0){if(i<count){xyz.setXYZ(i,p.x,p.y,p.z);power.setXYZ(i++,f,size,kind)}},
     finish(){g.setDrawRange(0,i);xyz.needsUpdate=power.needsUpdate=true;i=0}}
 }
 const flashes=emitters(4096)
 const plankton=planktonWater(T,school.current,seed)
 const {pulses}=plankton,sources=[]
 const ripple=meadow&&nightMeadow(T,meadow,plankton,school.current,seed)
 const hydroids=reefHydroids({T,scene,reef,school,garden,group,seed})
 function source(kind,width,sample){
   sources.push({kind,width,sample,p:new V(),axis:new V()})
 }
 // Sample the same caudal flex and turn as the rendered body after spacing
 // corrections. Keep lighting and the viewer's choice of subject out of it.
 for(const f of group)source('flashlightfish',.13*f.length,function(){
   const wave=Math.sin(f.params.beat.value-6.3)
   this.p.set(-.489+.011*wave*wave,.087*wave+.102*f.params.steer.value,0)
     .multiplyScalar(f.length).applyQuaternion(f.body.quaternion).add(f.p)
   this.axis.copy(f.dir)
 })
 for(const id of [34,35]){
   const f=reef.ledge.states[id]
   source('ledge',.019,function(){
     this.p.set(id===34?-.078:-.084,.014*f.weights[0],0).applyQuaternion(f.root.quaternion).add(f.p)
     this.axis.set(1,0,0).applyQuaternion(f.root.quaternion)
   })
 }
 function sampleTail(kind,f,len,offset){
   source(kind,.12*len,function(){
     this.axis.copy(f.heading)
     this.p.copy(f.position).addScaledVector(this.axis,-len*.49)
     const y=offset()
     this.p.x-=this.axis.y*y
     this.p.y+=this.axis.x*y
   })
 }
 school.fish.forEach((f,i)=>sampleTail('pullers',f,.1*f.scale,swimmers[i].userData.tailOffset))
 for(const f of garden.fish){
   if(f.id==='29')continue // benthic sea cucumber
   if(f.id==='30'){
     for(const sign of [-1,1])source('ray',.022,function(){
       const travel=f.phase-.05*39.5,activity=smoothstep(f.p.z+.26,.008,.052)
       const lift=activity*(.005+.012*Math.sqrt(clamp(2.765*f.speed/f.length,0,1)))*(1-.30*f.turn*sign)
       this.axis.copy(f.d)
       this.p.copy(f.p).addScaledVector(f.d,-.05)
       this.p.x-=f.d.y*.09*sign;this.p.y+=f.d.x*.09*sign
       this.p.z+=lift*(Math.sin(travel)+.105*Math.sin(2*travel+.47))
     })
   }else sampleTail('garden',f,f.length,()=>{
     const effort=clamp(f.speed/(2*f.length),0,1)
     const flex=(.021+.04*effort)*Math.sin(f.phase-2.107)
     return f.length*((f.id==='02'?flex*(.04+.96*effort):flex)+(f.turn||0)*(f.id==='02'?.015:.043))
   })
 }
 for(const f of garden.allFish)if(f.id==='59'){
   sampleTail('fusiliers',f,f.length,()=>f.length*(.096*f.turn+.084*f.drive*Math.sin(f.beat-7.8)))
 }
 const turtle=garden.allFish.find(f=>f.id==='50')
 if(turtle)for(const i of [0,1])source('turtle',.046,function(){
   const joint=turtle.wrists?.[i]
   if(!joint)return false
   this.p.setFromMatrixPosition(joint.matrixWorld)
   this.axis.copy(turtle.heading)
 })
 if(shark)source('shark',.062,function(){
   if(!shark.loaded)return false
   this.p.copy(shark.wake)
   this.axis.copy(shark.heading)
 })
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
   // The mouth of the cave stays narrow. Spread out on the open-water
   // side, sweeping a little farther out when the prey cloud is present.
   centre.x=1.8+.205*Math.sin(t*.31)
   centre.y=1.76-(state.prey?.36:.22)*(.5+.5*Math.sin(t*.39))
   movePrey(dt)
   for(const f of group)sense(f,t)
   for(const f of group)swim(f,dt,t)
   separate()
   const density=life.mode.night?state.density:0
   plankton.step(dt,density,sources)
   ripple?.(t,density)
   hydroids.step(dt,t,life.mode.night)
   spawn(dt)
 }
 function prepare(camera,level,macro){
   spill.reset()
   root.visible=shine.visible=!macro&&camera.position.distanceTo(centre)<3.8
   for(const f of group){
     const distance=f.p.distanceTo(camera.position)
     f.body.geometry=distance<(level?.69:.38)?form:far
     f.lamp.position.copy(f.p);f.lamp.quaternion.copy(f.body.quaternion)
     f.lamp.visible=f.body.visible&&reef.ledge.dark.value>.4
     if(!root.visible)continue
     const roll=lanternRoll(f.light)
     // Projected luminous area from the side-on roll study. At half
     // travel about a quarter of the patch clears the lower socket.
     const exposed=1-smoothstep(roll,0,.75)
     for(const {cup,face,rig,far:low} of f.cups){
       const shape=f.body.geometry===form?rig:low
       cup.geometry=shape.shell;face.geometry=shape.cap
       cup.position.copy(rig.pivot).addScaledVector(rig.slide,roll)
       cup.quaternion.setFromAxisAngle(rig.axis,rig.angle*roll)
       face.position.copy(cup.position);face.quaternion.copy(cup.quaternion)
       if(!f.lamp.visible)continue
       // Both optical effects share the moving cap. Only lens scatter
       // depends on whether the observer can see the luminous face.
       const p=look.copy(rig.tip).applyQuaternion(cup.quaternion).add(cup.position)
         .multiplyScalar(f.length).applyQuaternion(f.body.quaternion).add(f.p)
       const normal=delta.set(0,rig.side,0).applyQuaternion(cup.quaternion).applyQuaternion(f.body.quaternion)
       longAxis.copy(rig.axis).applyQuaternion(f.body.quaternion)
       spill.add(p,normal,longAxis,port.half*f.length,exposed)
       const toward=aim.subVectors(camera.position,p).normalize().dot(normal)
       const power=clamp(toward+.12,0,1)*exposed
       if(power>.001)flashes.add(p,power,-.022)
     }
   }
   hydroids.prepare(camera,state.clock,macro,flashes)
   for(const a of pulses){
     const grass=a.kind==='seagrass'
     if(grass&&(macro||a.p.distanceToSquared(camera.position)>13))continue
     const power=plankton.intensity(a)
     if(power>0)flashes.add(a.p,power,a.size,grass?-1:0)
   }
   flashes.finish()
   let i=0
   for(const b of food)if(b.life>0){
     temp.position.copy(b.p);temp.scale.set(1,.62,.59)
     temp.rotation.set(0,.32*Math.sin(b.phase+state.clock*1.37),b.phase+.28*Math.sin(state.clock+b.phase))
     temp.updateMatrix()
     preyMesh.setMatrixAt(i++,temp.matrix)
   }
   temp.rotation.set(0,0,0)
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
 return {step,prepare,group,clearFlashes(){plankton.clear(sources)},restart(){age=0;released=0;for(const b of seeds)b.p.copy(b.base)},
   pick(list){hydroids.pick(list);if(root.visible)for(const f of group)list.push(f.body)},
   stats(){return {age,hydroidFeeding:{...hydroids.feeding.trials},hydroidBursts:hydroids.bursts,hydroidCount:hydroids.colonies.length,sharkFlashes:plankton.counts.shark||0,flashSources:{...plankton.counts},released,
     bundles:eggs.count,pulses:pulses.filter(a=>a.age>0).length,total:plankton.total,food:preyMesh.count,
     school:group.map(f=>({id:f.i,p:f.p.toArray(),dir:f.dir.toArray(),on:f.light,opens:f.opens,feeding:f.feeding,eaten:f.eaten}))}}}
}
