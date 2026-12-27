/* Green turtle. The GLB's single clip is a local stroke cycle. All navigation,
   depth changes, feeding and looks at the diver are resolved here in metres. */
window.createGreenTurtle=function({THREE:T,scene,camera,reef,school,renderer,notify,prepareSubject}) {
 const V=(x=0,y=0,z=0)=>new T.Vector3(x,y,z)
 const {clamp,damp,smoothstep}=T.MathUtils
 const ease=(a,b,x)=>smoothstep(x,a,b),tau=Math.PI*2
 const patch=V(-.47,2.12,.572),root=new T.Group()
 root.name="Green turtle"
 root.position.set(-2.73,2.05,.93)
 scene.add(root)
 const f={id:'50',position:root.position.clone(),heading:V(1),root,length:1.39,scale:1,
   state:'Loading turtle',bites:0,winks:0,update,
   air:1,breaths:0,surfaceZ:1.86,nose:V(),nostrilClearance:-1,
   cueAir(){if(mode!=='rise'&&mode!=='breath')requestAir=true},
   cueWink(){wink.cue=true},
   cueFood(){hunger=1;gate=-1},
   getFocus(view){return view==='face'&&face.parent?face.getWorldPosition(V()):f.position.clone()}
 }
 const bones={},lids=[],rest=[],water=V(),snip=V(),face=new T.Object3D()
 const mouth={value:0}
 let animal,mixer,stroke,beak,tipIndex=0,effort=.53,lean=0,neck=0,bank=0,clock=0,inMacro=false
 let speed=.3,yaw=0,pitch=0,mode='seek',hunger=1,biteTime=0,bitten=false,nibbles=0
 let wander=0,vertical=0,turn=0,depart=0
 // Broad gates give the swimmer room to choose its own line. These are
 // steering targets only. Keep the original propulsion and yaw limits.
 const offshore=[V(1.42,.90),V(3.05,.36),V(4.8,.62),V(5.92,1.66),
   V(5.94,3.12),V(4.68,4.16),V(2.87,4.59),V(.73,4.18),V(-1.62,3.65),V(-2.59,2.72),V(-2.29,1.67)]
 let gate=-1,trip=0
 // The unobstructed southern sand is beyond the last coral heads.
 const bed=V(-.04,-1.65,0)
 let settling=0
 let requestAir=false,breathHeld=0,diveRate=0
 const nares=[],noseSamples=[V(),V()],reflectionParts=[],reflectionFade={value:0}
 // Keep the optics, surface elevation and contact sensors in the same world
 // coordinates as water.js. The clock is local so pausing freezes the ripples.
 const seaTime={value:0},heightUniform={value:f.surfaceZ}
 const seaField=`
   uniform float turtleTime,waterHeight;
   float skinOfWater(vec2 p){
     return waterHeight+.0025*sin(5.1*p.x+2.6*p.y-1.34*turtleTime)
                        +.0018*cos(6.7*p.y-2.32*p.x+1.97*turtleTime);
   }`
 function monitorNose(){
   let lower=Infinity
   for(let i=0;i<2;i++){
     const m=nares[i],s=noseSamples[i]
     m.getVertexPosition(0,s).applyMatrix4(m.matrixWorld)
     const level=f.surfaceZ+.0025*Math.sin(5.1*s.x+2.6*s.y-1.34*clock)
                           +.0018*Math.cos(6.7*s.y-2.32*s.x+1.97*clock)
     lower=Math.min(lower,s.z-level)
   }
   f.nose.copy(noseSamples[0]).lerp(noseSamples[1],.5)
   f.nostrilClearance=lower
   seaTime.value=clock
   film.position.set(f.nose.x,f.nose.y,f.surfaceZ)
   film.visible=!inMacro&&lower>-.40
   reflectionFade.value=ease(-.19,-.018,lower)
   for(const m of reflectionParts)m.visible=reflectionFade.value>0
 }
 // Reuse the exact posed head, shell and eyes. Mirroring only these meshes
 // during the breath avoids a second camera pass over the entire reef.
 function addReflection(source){
   const m=source.clone(false),s=source.material
   const mat=m.material=new T.MeshBasicMaterial({
     map:s.map,color:s.color.clone().multiplyScalar(.65),vertexColors:s.vertexColors,
     side:T.BackSide,transparent:true,depthWrite:false
   })
   trackMap(mat,'map')
   mat.onBeforeCompile=shader=>{
     shader.uniforms.waterHeight=heightUniform
     shader.uniforms.turtleTime=seaTime
     shader.uniforms.reflectivity=reflectionFade
     shader.vertexShader=seaField+'varying float mirrorDepth; varying vec2 mirrorXY;\n'+shader.vertexShader.replace('#include <project_vertex>',`
       vec4 mirrored=modelMatrix*vec4(transformed,1.);
       float waterZ=skinOfWater(mirrored.xy);
       mirrorDepth=waterZ-mirrored.z;
       mirrorXY=mirrored.xy;
       mirrored.z=waterZ+mirrorDepth;
       vec2 wobble=sin(mirrorDepth*vec2(154.,127.)-6.2*turtleTime+19.*mirrored.xy)
                 +.41*cos(mirrorDepth*vec2(283.,309.)+29.*mirrored.yx+4.7*turtleTime);
       mirrored.xy+=.009*wobble*smoothstep(.0,.095,mirrorDepth);
       vec4 mvPosition=viewMatrix*mirrored;
       gl_Position=projectionMatrix*mvPosition;`)
     shader.fragmentShader='uniform float reflectivity,turtleTime; varying float mirrorDepth; varying vec2 mirrorXY;\n'+shader.fragmentShader.replace('#include <color_fragment>',`
       #include <color_fragment>
       if(mirrorDepth<.0)discard;
       diffuseColor.rgb*=vec3(.78,1.,1.08);
       float band=cos(mirrorDepth*365.+sin(dot(mirrorXY,vec2(53.,82.))-.9*turtleTime)-7.5*turtleTime);
       diffuseColor.a*=reflectivity*(.70-.62*smoothstep(.02,.39,mirrorDepth))
                     *(.46+.54*smoothstep(-.92,.22,band));
     `)
   }
   m.visible=false
   m.name='Water reflection'
   m.userData={skipInspect:true}
   m.renderOrder=2
   source.parent.add(m)
   reflectionParts.push(m)
 }
 // A local patch of the underside of the water. A Fresnel highlight and the
 // reflection of the head break up along short ripples at the contact point.
 const film=new T.Mesh(new T.PlaneGeometry(5,5,88,88),new T.ShaderMaterial({
   side:T.DoubleSide,transparent:true,depthWrite:false,
   uniforms:{turtleTime:seaTime,waterHeight:heightUniform,nostrils:{value:f.nose}},
   vertexShader:seaField+`
     varying vec3 waterPoint;
     void main(){
       waterPoint=(modelMatrix*vec4(position,1.)).xyz;
       waterPoint.z=skinOfWater(waterPoint.xy);
       gl_Position=projectionMatrix*viewMatrix*vec4(waterPoint,1.);
     }`,
   fragmentShader:seaField+`
     varying vec3 waterPoint;
     uniform vec3 nostrils;
     void main(){
       vec2 p=waterPoint.xy;
       vec2 d=p-nostrils.xy;
       float r=length(d);
       float fade=smoothstep(-.395,-.09,nostrils.z-waterHeight)*(1.-smoothstep(1.22,2.45,r));
       float touch=smoothstep(-.055,.012,nostrils.z-waterHeight);
       float t=turtleTime;
       vec2 n=vec2(.026*cos(5.1*p.x+2.6*p.y-1.34*t),.024*sin(6.7*p.y-2.32*p.x+1.97*t));
       n+=.015*sin(p.yx*28.+sin(p*13.)+vec2(-3.,2.)*t)+.012*cos(52.*p+vec2(t,1.8*t));
       float ripple=sin(98.*r-9.5*t+.54*sin(p.x*49.-t)+.34*sin(p.y*63.+2.*t));
       n+=d/max(.004,r)*ripple*.096*touch*exp(-5.*r);
       vec3 normal=normalize(vec3(n,-1.));
       vec3 ray=normalize(waterPoint-cameraPosition);
       float incidence=clamp(-dot(normal,ray),0.,1.);
       vec3 reflected=reflect(ray,normal);
       float sheen=smoothstep(.66,.96,1.-incidence);
       float spec=pow(max(0.,dot(reflected,normalize(vec3(.66,.68,-.34)))),62.);
       float glitter=pow(.5+.5*cos(23.*n.y+16.*n.x+13.*p.y-7.*p.x),6.);
       float rim=exp(-300.*abs(r-.036))*touch;
       vec3 colour=mix(vec3(.071,.54,.68),vec3(.009,.15,.21),sheen);
       colour+=vec3(.72,.96,1.)*(.77*spec+.29*glitter+.65*rim);
       float alpha=fade*clamp(.145+.21*sheen+.18*glitter+.21*rim,.0,.91);
       gl_FragColor=vec4(colour,alpha);
       #include <colorspace_fragment>
     }`
 }))
 film.name='Waterline at the nostrils'
 film.renderOrder=3
 film.userData.skipInspect=true
 film.visible=false
 scene.add(film)
 // The feeding surface and blade positions share a height function. The
 // nearest tuft springs away and shortens only if the animated jaw meets it.
 const pasture=new T.Group()
 scene.add(pasture)
 pasture.position.copy(patch)
 pasture.name='Algal turf on a limestone outcrop'
 reef.obstacles.push([patch.x,patch.y,.18,.32,.32,.346])
 let seed=72723
 function random(){seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296}
 function surface(x,y){
   return -.058-.11*(x*x+y*y)*14+.009*Math.sin(37*x-12*y)*Math.sin(39*y+7*x)+.002*Math.cos(120*x+84*y)
 }
 function mesh(name,positions,colors,indices,side=T.FrontSide){
   const geo=new T.BufferGeometry()
   geo.setAttribute('position',new T.Float32BufferAttribute(positions,3))
   geo.setAttribute('color',new T.Float32BufferAttribute(colors,3))
   geo.setIndex(indices)
   geo.computeVertexNormals()
   const m=new T.Mesh(geo,new T.MeshStandardMaterial({vertexColors:true,side,roughness:.93}))
   m.material.onBeforeCompile=reef.waterLighting
   m.userData.skipInspect=true
   m.name=name
   m.receiveShadow=true
   pasture.add(m)
   return m
 }
 {
   const p=[],c=[],i=[],N=84
   for(let row=0;row<39;row++)for(let col=0;col<N;col++){
     const a=tau*col/N,t=row/38,r=Math.min(1,row/17)
     const wobble=.014*Math.sin(8*a+7*t)+.018*Math.sin(5*a-8*t)+.008*(random()-.5)
     const radius=r*(.255+wobble+.1*t*t+.025*Math.sin(15*t))
     const x=Math.cos(a)*radius,y=Math.sin(a)*radius*.94
     const z=surface(x,y)-Math.max(0,row-17)*.028+(.017*random()-.009)*r
     const tint=(.65+.45*random()+.13*Math.sin(a*7-5*t))*(1-.5*t)
     const moss=ease(-.28,-.12,z)*(.58+.32*Math.cos(11*a+t*25))
     p.push(x,y,z)
     c.push((.39-.24*moss)*tint,(.33-.12*moss)*tint,(.25-.19*moss)*tint)
     const k=row*N+col,n=row*N+(col+1)%N
     if(row)i.push(k-N,k,n,n,n-N,k-N)
   }
   const stone=mesh('Limestone',p,c,i)
   if(reef.limestone)stone.material=reef.limestone.material
 }
 const shoots=[]
 let turf
 {
   const p=[],c=[],i=[]
   for(let j=0;j<1550;j++){
     const a=random()*tau,r=.208*Math.sqrt(random()),x=r*Math.cos(a),y=r*Math.sin(a),z=surface(x,y)-.004
     const cluster=.5+.25*Math.sin(x*96+y*27)+.25*Math.sin(y*103-x*62)
     const height=.023+.034*random()+.021*cluster,w=.00085+.0021*random(),phi=random()*tau
     const tone=.46+random()*.66
     shoots.push({x,y,z,height,phi,cut:0})
     const k=p.length/3
     for(let row=0;row<=3;row++){
       const s=row/3,width=w*(row===3?.23:1)
       for(const sign of [-1,1]){
         p.push(x+sign*width*Math.cos(phi+s),y+sign*width*Math.sin(phi+s),z+height*s)
         c.push((.017+(.083+.19*cluster)*s*s)*tone,(.018+.265*s)*tone,(.011+.052*s)*tone)
       }
       if(row){const v=k+row*2;i.push(v-2,v-1,v,v,v-1,v+1)}
     }
   }
   turf=mesh('Grazing turf',p,c,i,T.DoubleSide)
 }
 const blades=turf.geometry.attributes.position,still=blades.array.slice()
 let lastTurf=-1
 function fronds(contact,level){
   if(!contact&&clock-lastTurf<(level===0?.12:.05))return
   const dt=clock-lastTurf
   lastTurf=clock
   let hits=0
   const mx=snip.x-patch.x,my=snip.y-patch.y,mz=snip.z-patch.z
   const drift=.006*Math.sin(clock*1.85)+.07*water.x
   for(let j=0;j<shoots.length;j++){
     const b=shoots[j],dx=b.x-mx,dy=b.y-my,d2=dx*dx+dy*dy
     const push=mode==='feed'?(1-ease(.00012,.0025,d2))*(1-ease(.0,.04,mz)):0
     b.cut=Math.max(0,b.cut-dt*.007)
     if(contact&&d2<.0014&&b.z+b.height*(1-b.cut)>=mz-.002){
       b.cut=Math.max(b.cut,.18+.19*push);hits++
     }
     const arc=drift+.011*Math.sin(b.phi+clock*2+b.x*18)+push*dx*.6
     for(let row=1;row<=3;row++)for(let index=0;index<2;index++){
       const k=24*j+row*6+index*3,s=row/3
       blades.array[k]=still[k]+arc*s*s
       blades.array[k+1]=still[k+1]+(.014*Math.cos(b.phi)+push*dy*.75)*s*s
       blades.array[k+2]=b.z+s*b.height*(1-b.cut-.18*push)
     }
   }
   blades.needsUpdate=true
   if(hits){f.bites++;bitten=true}
 }
 function offset(name,x,y,z){
   const b=bones[name]
   if(b)b.quaternion.multiply(new T.Quaternion().setFromEuler(new T.Euler(x,y,z,'XYZ')))
 }
function makeLid(part){
 const geo=part.geometry,{position,normal,color}=geo.attributes
 const side=Math.sign(position.getZ(0)),pivot=V(.699264,.021775,side*.060663)
 const across=V(.897927,-.106992,-side*.426942),up=V(0,.970005,-side*.243086),out=V(.440144,.218273,side*.870994)
 const rest=position.array.slice(),normals=normal.array.slice()
 const sweep=new Float32Array(rest.length),arch=new Float32Array(rest.length)
 const count=position.count/5
 const pigments=[]
 for(let i=0;i<count*4;i++){
   pigments.push(V().fromBufferAttribute(color,i))
   const k=Math.floor(i/count),p=V().fromBufferAttribute(position,i).sub(pivot)
   const x=p.dot(across),y=p.dot(up),z=p.dot(out),q=x/.012
   const seam=.165*x-.00074+.00048*q+.00147*(1-q*q)
   const dy=(seam-y)*[1,.84,.49,.15][k]
   // Fill out the folded skin during closure, avoiding contact with the lens.
   const surface=.0102-31*x*x-30*(y+dy)**2
   const dz=(surface-z+[-.00053,.00027,0,-.0001][k])*[1,1,.84,.35][k]
   up.clone().multiplyScalar(dy).addScaledVector(out,dz).toArray(sweep,i*3)
   out.clone().multiplyScalar(31*dy*dy).toArray(arch,i*3)
 }
 let previous=0
 return {side,set(f){
   if(f===previous)return
   previous=f
   for(let i=0;i<count*4*3;i++){
     position.array[i]=rest[i]+f*(sweep[i]+(1-f)*arch[i])
   }
   // Expose the lighter skin of the inner lid, keeping a dark closing seam.
   for(let i=0;i<pigments.length;i++){
     const p=pigments[i],k=1+f*(i<count?-.72:1.08)
     color.setXYZ(i,Math.min(1,p.x*k),Math.min(1,p.y*k),Math.min(1,p.z*k))
   }
   if(f)geo.computeVertexNormals()
   else {normal.array.set(normals);normal.needsUpdate=true}
   position.needsUpdate=color.needsUpdate=true
 }}
}
const winkDelay=()=>60+60*Math.random()
const wink={wait:winkDelay(),cue:false,time:0,lid:null,release:0,target:V()}
function glance(dt){
 const {Neck,Head}=bones
 if(!Neck||!Head||lids.length!==2||!dt)return
 wink.wait=Math.max(0,wink.wait-dt)
 if(!wink.lid&&!wink.cue&&wink.wait>0)return
 const available=mode==="cruise" && camera.position.distanceToSquared(root.position)<13 && !inMacro
 if(!wink.lid&&!available)return
 // Only engage a diver already in front of the turtle. The default Whole
 // lens sits ~55 degrees off the beak, accounting for the length of the neck.
 const local=animal.worldToLocal(camera.position.clone())
 const bearing=local.clone().sub(V(.565,-.009,0)).normalize()
 if(!wink.lid){
   if(bearing.x<.40||Math.abs(bearing.y)>.64)return
   const projected=Head.getWorldPosition(V()).project(camera)
   if(Math.max(Math.abs(projected.x),Math.abs(projected.y))>.9)return
   wink.lid=lids.find(l=>l.side===(bearing.z>=0?1:-1))
 }
 // If attention moves elsewhere, finish at the last safe angle and gently
 // yield to the steering controller. Never chase the lens behind the shell.
 if(wink.release||!available||bearing.x<.25||Math.abs(bearing.y)>.74)wink.release+=dt
 else {wink.time+=dt;wink.target.copy(local)}
 const target=animal.localToWorld(wink.target.clone())
 const t=wink.time,fade=1-ease(0,.35,wink.release),lookAt=ease(0,.8,t)*(1-ease(1.72,2.52,t))*fade
 // The same swim pose is sampled afresh each frame, so no offsets accumulate.
 // Share the turn across the two joints, then solve again from the new skull.
 function turn(joint,forward,fraction,limit){
   const aim=joint.worldToLocal(target.clone()).normalize()
   const delta=new T.Quaternion().setFromUnitVectors(forward,aim)
   const angle=delta.angleTo(new T.Quaternion())
   joint.quaternion.multiply(new T.Quaternion().slerp(delta,Math.min(fraction,limit/Math.max(.001,angle))*lookAt))
   joint.updateMatrixWorld(true)
 }
 turn(Neck,V(1).applyQuaternion(Head.quaternion),.47,.59)
 // The eyes sit high on either side of the beak. Aim just above the
 // head's forward axis and a few degrees towards the nearer pupil.
 const side=wink.lid.side
 turn(Head,V(1,-.078*side,.12).normalize(),1,.69)
 // In the Blender head frame +X is forward, +Y is the turtle's left,
 // and +Z is up. Drop the winking side and glance the other way, then
 // settle back into eye contact before returning to the swimming pose.
 const lean=side*fade*ease(.89,1.17,t)*(1-ease(1.29,1.72,t))
 if(lean){
   offset('Head',lean*6*Math.PI/180,0,lean*4*Math.PI/180)
   Head.updateMatrixWorld(true)
 }
 wink.lid.set(ease(1,1.17,t)*(1-ease(1.29,1.53,t))*fade)
 if(t>=2.52||!fade){f.winks++;wink.lid=null;wink.time=wink.release=0;wink.cue=false;wink.wait=winkDelay()}
}

 const delta=q=>Math.atan2(Math.sin(q),Math.cos(q))
 function swim(dt,current){
   clock+=dt
   const p=root.position
   const night=reefRhythm(school,50)
   const returning=night>.52
   if(returning)gate=-1
   if(returning&&(mode==='seek'||mode==='feed'&&biteTime>1.55))mode='cruise'
   current(p,water)
   // Time-compressed observation model. This reserve is for scheduling,
   // not a measurement of a wild turtle's oxygen use or dive duration.
   f.air=Math.max(0,f.air-dt*(.006-.0035*settling+.005*effort+.003*Math.abs(vertical)+.014*water.length()))
   if(mode!=='rise'&&mode!=='breath'&&mode!=='dive'&&(requestAir||f.air<.22)){
     requestAir=false;breathHeld=0;mode='rise'
   }
   const up=mode==='rise'||mode==='breath'
   const comeHome=returning&&mode==='cruise'
   const range=Math.hypot(bed.x-p.x,bed.y-p.y)
   const inPlace=comeHome&&range<.34
   settling=damp(settling,+inPlace,inPlace?.94:2.7,dt)
   const nearAir=up||mode==='dive'?ease(-.36,-.025,f.nostrilClearance):0
   const dx=patch.x-p.x,dy=patch.y-p.y,dist=Math.hypot(dx,dy)
   const bearing=Math.atan2(dy,dx),angle=delta(bearing-yaw)
   let food=mode==='seek'||mode==='feed'
   if(mode==='cruise'&&!returning){
     if(gate>=0&&Math.hypot(p.x-offshore[gate].x,p.y-offshore[gate].y)<.88){
       if(++gate===offshore.length)gate=-1
     }
     hunger+=dt/36
     if(gate<0&&hunger>=1&&!wink.lid&&depart<=0&&dist>1.45&&Math.abs(angle)<.68){
       mode='seek';food=true
     }
   }
   const close=food?1-ease(.78,1.71,dist):0
   if(mode==='seek'&&dist<.76&&Math.abs(angle)<.085){
     mode='feed';biteTime=0;nibbles=0;bitten=false
   }
   if(mode==='feed'){
     biteTime+=dt
     if(biteTime>1.83){
       biteTime-=1.83;nibbles++;bitten=false
       if(nibbles===3){
         mode='cruise';depart=3.5;food=false;hunger=0
         if(!returning&&trip++%2===0)gate=0
       }
     }
   }
   const feeding=mode==='feed'
   const bite=feeding?ease(.23,.77,biteTime)*(1-ease(.97,1.54,biteTime)):0
   mouth.value=feeding?ease(.18,.60,biteTime)*(1-ease(.73,.93,biteTime)):0
   // Seek the food only when the turn is feasible. Between meals, sense the
   // reef edge ahead, and favour open water and the prevailing flow.
   wander=damp(wander,(Math.random()-.5)*4,.6,dt)
   let steer=0
   if(comeHome)steer=inPlace?0:delta(Math.atan2(bed.y-p.y,bed.x-p.x)-yaw)
   else if(food)steer=angle
   else if(gate>=0){
     const next=offshore[gate]
     steer=delta(Math.atan2(next.y-p.y,next.x-p.x)-yaw)+.07*Math.sin(clock*.51)
   }
   else{
     const aheadX=p.x+1.28*Math.cos(yaw),aheadY=p.y+1.28*Math.sin(yaw)
     const edge=Math.max(Math.abs(aheadX)/2.48,Math.abs(aheadY-.35)/1.97)
     const home=Math.atan2(.3-p.y,-p.x)
     const hungry=mode==='cruise'&&hunger>=1&&dist>1.55
     const desire=hungry?bearing:home
     const seek=hungry?1:ease(.68,1,edge)
     steer=delta(desire-yaw)*seek+(wander+.12*Math.sin(clock*.71))*(1-seek)
   }
   const beat=(stroke.time/stroke.getClip().duration*2+.215)%1
   const drive=Math.exp(-(((beat-.34)/.16)**2)),glide=Math.exp(-(((beat-.804)/.09)**2))
   const demand=clamp(.22+water.length()*3.1+.15*Math.abs(steer),.18,.89)
   const cruise=.213+.161*demand+.134*drive
   const v=up?.316-.254*nearAir:comeHome?(inPlace?0:cruise):feeding?0:food?clamp((dist-.715)*.86,.035,.312):depart>2.25?.108:cruise
   speed=damp(speed,v,food?4.5:2.3,dt)
   const turnMax=1.32*speed
   turn=clamp(damp(turn,steer*1.53,3,dt),-turnMax,turnMax)
   yaw+=turn*dt
   lean=damp(lean,clamp(turn*2.1,-1,1),3.9,dt)
   const forwardSpeed=Math.max(0,speed+(food||comeHome?0:.16*(Math.cos(yaw)*water.x+Math.sin(yaw)*water.y)))
   p.x+=forwardSpeed*Math.cos(yaw)*dt
   p.y+=forwardSpeed*Math.sin(yaw)*dt
   // Look under the flipper sweep and climb over obstructing heads of coral.
   let floor=-.24
   for(const rock of reef.obstacles){
     if(rock[0]===patch.x&&rock[1]===patch.y)continue
     const ex=Math.max(0,Math.abs(p.x+.24*Math.cos(yaw)-rock[0])-rock[3])
     const ey=Math.max(0,Math.abs(p.y+.24*Math.sin(yaw)-rock[1])-rock[4])
     if(ex*ex+ey*ey<.9)floor=Math.max(floor,rock[2]+rock[5])
   }
   const height=food?patch.z+.205+.141*ease(.82,2.3,dist):.934+.075*Math.sin(.63*clock)
   const cruiseZ=Math.max(height,floor+.325-.10*close)
   const bedZ=reefSandHeight(p.x,p.y)+.211
   const z=cruiseZ+(bedZ-cruiseZ)*settling
   const climb=up?clamp((.013-f.nostrilClearance)*4.5,-.115,.207):clamp(1.88*(z-p.z),-.18,.193)
   vertical=damp(vertical,climb,up?10:5.2,dt)
   p.z+=vertical*dt
   depart-=dt
   const pitchGoal=up?.369-.02*nearAir:food?-.134*close+vertical*.59:clamp(vertical*1.75,-.22,.28)
   // Keep the turtle's momentum at the waterline. Ease into the same
   // 27-degree-per-second pitch limit as the Unreal turtle.
   if(mode==='dive'){
     const limit=27*Math.PI/180
     diveRate=damp(diveRate,clamp((pitchGoal-pitch)*3.1,-limit,limit),7,dt)
     pitch+=diveRate*dt
   }else{
     diveRate=0
     pitch=damp(pitch,pitchGoal,3.1,dt)
   }
   bank=damp(bank,-lean*.118*(1-nearAir),2.7,dt)
   const room=clamp((p.z-floor-.14)*1.43,.13,.95)
   const ceiling=clamp((f.surfaceZ-p.z-.23)*1.36,.12,.95)
   effort=damp(effort,(1-.89*settling)*Math.min(.46+.40*demand-.39*close,room,ceiling),2.9,dt)
   const rate=(.80+.54*demand)*(1-.51*glide)*(1-.54*close-.49*nearAir)
   // Restore the sampled pose before applying additive adjustments. Three
   // skips unchanged tracks on a held frame, so offsets must never compound.
   for(const item of rest)item.bone.quaternion.copy(item.q)
   stroke.setEffectiveWeight(effort)
   mixer.update(dt*rate*(1-.83*settling))
   for(const item of rest)item.q.copy(item.bone.quaternion)
   // Release the extended neck as the shell levels out after a breath.
   const extension=mode==='dive'?ease(-.055,.36,pitch):0
   const nod=.116*close+.21*bite-.032*Math.sin(clock*.97)*(1-close)
   neck=damp(neck,up?-.225-.058*nearAir:nod*(1-extension)-.283*extension,up||mode==='dive'?4.5:9,dt)
   const look=.19*lean+.037*Math.sin(.72*clock)*(1-close)+.044*Math.sin(nibbles*2.6)*bite
   offset('Neck',0,.57*neck,.55*look)
   offset('Head',0,.43*neck,.45*look)
   for(const sign of [1,-1]){
     const side=sign===1?'L':'R',inside=sign*lean
     const fold=close*.098+inside*.074
     offset('Fore'+side,lean*.037,close*.135+inside*.082,sign*fold)
     offset('Elbow'+side,sign*close*.044,close*.091,sign*fold*.54)
     offset('Wrist'+side,-sign*close*.083,close*.149+inside*.061,0)
     offset('Hind'+side,.071*lean,.115*inside,.135*lean-sign*close*.08)
   }
   offset('Tail',0,0,-.063*lean)
   root.rotation.set(bank+.011*Math.sin(.76*clock),-pitch-.017*Math.sin(tau*beat)*(1-close-nearAir),yaw,'ZYX')
   root.updateMatrixWorld(true)
   glance(dt)
   beak.getVertexPosition(tipIndex,snip).applyMatrix4(beak.matrixWorld)
   // A closed-loop trim keeps the beak brushing the tips despite small
   // variations in the stroke and the projected position of the neck.
   if(feeding){
     const penetration=patch.z+.035-.051*bite-snip.z
     const trim=clamp(penetration*dt*9,-.103*dt,.103*dt)
     p.z+=trim
     snip.z+=trim
     root.updateMatrixWorld(true)
   }
   monitorNose()
   if(up){
     // Any interruption, even a single submerged nostril, resets the hold.
     if(f.nostrilClearance>=.002){
       mode='breath'
       breathHeld+=dt
       if(breathHeld>=1.27){f.air=1;f.breaths++;mode='dive'}
     }else{mode='rise';breathHeld=0}
   }else if(mode==='dive'&&p.z<=1.07){mode='cruise';depart=1.8}
   f.heading.set(1,0,0).applyQuaternion(root.quaternion).normalize()
   f.position.copy(p).addScaledVector(f.heading,.078)
   f.state=mode==='rise'?'Surfacing for air':mode==='breath'?'Breathing at the surface':mode==='dive'?'Diving':
     comeHome?(inPlace?(p.z<bedZ+.05?'Resting on the sand':'Settling towards the sand'):'Swimming to the resting area'):wink.lid?'Looking at the diver':feeding?'Grazing on algae':food?'Approaching algae':depart>1.8?'Leaving the ledge':'Cruising'
   return feeding&&!bitten&&bite>.64
 }
 // Bring in the full-resolution pigment and relief only at study distance.
 // One map in flight at a time, shared by all body parts that reference it.
 // Decoding happens outside the animation loop. The swim maps are the fallback.
 const detail=new Map(),direction=V(),toTurtle=V()
 let refining=false,prepared=false,after=0
 function trackMap(material,key){
   const texture=material[key],match=/^swim-50-(\d+)$/.exec(texture?.name)
   if(!match)return
   const id=Number(match[1])
   if(!detail.has(id))detail.set(id,[])
   detail.get(id).push({material,key,texture})
 }
 function mapUrl(id){
   const path='dive/swim/50-'+id+'.png'
   if(location.protocol!=='file:')return path
   return new Promise((resolve,reject)=>{
     const script=document.createElement('script')
     script.src=path+'.js'
     script.reefMap=resolve
     script.onload=script.onerror=()=>{
       script.remove();delete script.reefMap
       reject(Error('Missing local turtle texture '+id))
     }
     document.head.appendChild(script)
   })
 }
 async function refine(){
   refining=true
   const id=[3,1,2,0,5,4,11,10,9,8,7,6].find(n=>detail.has(n))
   const group=detail.get(id)
   detail.delete(id)
   try{
     const img=new Image()
     img.decoding='async'
     img.src=await mapUrl(id)
     await img.decode()
     const map=new T.Texture().copy(group[0].texture)
     map.source=new T.Source(img)
     map.needsUpdate=true
     await new Promise(requestAnimationFrame)
     renderer.initTexture(map)
     for(const {material,key} of group)material[key]=map
     for(const old of new Set(group.map(p=>p.texture)))old.dispose()
   }catch(e){console.warn('Using the swimming texture for turtle map',id,e)}
   finally{after=performance.now()+80;refining=false}
 }
 function update(dt,time,current,level,following,macro,lastStep=true){
   inMacro=macro
   root.visible=!!animal&&!macro
   pasture.visible=!macro
   film.visible=!!animal&&!macro&&f.nostrilClearance>-.40
   if(prepared&&detail.size&&!refining&&!macro&&lastStep&&performance.now()>=after){
     const near=camera.position.distanceToSquared(root.position)<(level===2?3.24:1.96)
     if(following||near&&camera.getWorldDirection(direction).dot(toTurtle.subVectors(root.position,camera.position))>0)refine()
   }
   if(!animal||!dt)return
   const steps=Math.max(1,Math.ceil(dt*30))
   let contact=false
   for(let i=0;i<steps;i++)if(swim(dt/steps,current))contact=true
   if(contact||(lastStep&&!macro&&camera.position.distanceToSquared(patch)<7))fronds(contact,level)
 }
 // The upper rings of the belly plates just break through the mantle on
 // either side. Inset those hidden rims in the browser copy only. Leave
 // the visible underside and the shoulder openings at the authored size.
 function seatPlastron(geo){
   const a=geo.attributes.position
   for(let i=0;i<a.count;i++){
     const inset=.023*ease(-.113,-.078,a.getY(i))
     a.setX(i,a.getX(i)*(1-inset))
     a.setZ(i,a.getZ(i)*(1-inset))
   }
   geo.computeVertexNormals()
 }
 const sun=scene.children.find(o=>o.isDirectionalLight&&o.castShadow)
 const sunward={value:(sun?sun.position.clone().sub(sun.target.position):V(1.65,-1.15,3.1)).normalize()}
 const solarLighting=T.ShaderChunk.lights_fragment_begin.replace(
   'getDirectionalLightInfo( directionalLight, directLight );',`
     getDirectionalLightInfo( directionalLight, directLight );
     if(dot(directLight.direction,mat3(viewMatrix)*turtleSun)>.999)
       directLight.color*=1.+turtleFocus;`)
 function sunOnSkin(shader,zone){
   shader.uniforms.turtleSun=sunward
   shader.uniforms.turtleZone={value:zone}
   // Y is dorsal in the rest mesh. The second normal is evaluated after
   // skinning, so rolling and swimming move the boundary of the light.
   shader.vertexShader='uniform vec3 turtleSun; uniform float turtleZone; varying float directSky;\n'+shader.vertexShader.replace('#include <project_vertex>',`
     float dorsal=smoothstep(.02,.48,normal.y);
     if(turtleZone==0.)dorsal=0.;
     if(turtleZone==2.)dorsal*=smoothstep(-.017,.018,position.y);
     if(turtleZone>1.){
       // Shadow of the carapace cast on the neck and the moving flippers.
       vec3 ellipsoid=vec3(.49,.134,.381);
       vec3 q=(transformed-vec3(-.007,.053,0.))/ellipsoid;
       vec3 ray=normalize(inverseTransformDirection(turtleSun,modelMatrix)/ellipsoid);
       float miss=length(q-ray*min(0.,dot(q,ray)));
       dorsal*=smoothstep(.92,1.08,miss);
     }
     vec3 skinN=inverseTransformDirection(transformedNormal,viewMatrix);
     directSky=dorsal*smoothstep(.01,.38,skinN.z)*smoothstep(.03,.59,dot(skinN,turtleSun));
     #include <project_vertex>`)
   // Reuse the dive's wave field and water colour. Moving bands modulate
   // only direct sun, never the pigment, diffuse skylight or backlight.
   // The sky's own surface pattern belongs behind the animal, outside
   // the short column of water between its skin and the camera.
   shader.fragmentShader='uniform vec3 turtleSun; uniform float turtleZone; varying float directSky;\n'+shader.fragmentShader
     .replace('waveLight(wavesAt*.41)','0.')
     .replace(/#include <color_fragment>[\s\S]*?(?=#include <alphamap_fragment>)/,`
       #include <color_fragment>
       diffuseColor.rgb*=.925*vec3(.85,1.,1.18);
       float turtleFocus=0.;
       if(directSky>.001&&gl_FrontFacing){
         vec2 footprint=marineP.xy-marineP.z*turtleSun.xy/max(.1,turtleSun.z);
         float lightA=waveLight(footprint);
         float lightB=waveLight(footprint.yx*.76);
         turtleFocus=directSky*(.74*lightA+.55*lightA*lightB+.22*lightB);
       }
       `)
     .replace('#include <lights_fragment_begin>',solarLighting)
     .replace('#include <lights_fragment_end>',`
       #include <lights_fragment_end>
       // Scuffed keratin scatters the sun across the narrow curved rim.
       // Compress that reflection separately so the scutes stay legible.
       if(turtleZone==1.){
         vec3 glint=reflectedLight.directSpecular;
         float peakSpec=max(glint.r,max(glint.g,glint.b));
         reflectedLight.directSpecular/=1.+max(0.,peakSpec-.08)*2.4;
       }`)
     .replace('#include <opaque_fragment>',`
       // Roll off bright glints in linear light before output conversion.
       // Scale RGB together so the shell keeps its colour at grazing angles.
       float peak=max(outgoingLight.r,max(outgoingLight.g,outgoingLight.b));
       if(peak>.67)outgoingLight*=(1.-.33*exp(-((peak-.67)/.33)))/peak;
       #include <opaque_fragment>`)
 }
 f.ready=window.loadReefGLB('50').then(async gltf=>{
   animal=gltf.scene
   animal.rotation.x=Math.PI/2
   const anisotropy=Math.min(8,renderer.capabilities.getMaxAnisotropy())
   const reflect=[]
   animal.traverse(m=>{
     if(m.isBone){bones[m.name]=m;rest.push({bone:m,q:m.quaternion.clone()})}
     if(!m.isMesh)return
     if(/^Carapace/i.test(m.name))f.shell=m
     m.userData.reefId='50'
     m.userData.fishIndex=root.userData.fishIndex
     if(/inner.*eyelid/i.test(m.name)){
       // The offline loader uses a newer three.js build. Use the renderer's
       // own dynamic attribute API for the buffers changed by winking.
       for(const kind of ['position','normal','color']){
         const a=m.geometry.attributes[kind]
         m.geometry.setAttribute(kind,new T.BufferAttribute(a.array,a.itemSize,a.normalized))
       }
       lids.push(makeLid(m))
     }
     if(/^beak/i.test(m.name))beak=m
     if(/^plastron/i.test(m.name))seatPlastron(m.geometry)
     if(/^naris.*opening/i.test(m.name))nares.push(m)
     if(/^(head|carapace|eye|beak|naris)/i.test(m.name))reflect.push(m)
     // The shared animated envelope is conservative enough for a full
     // downstroke. Avoid re-computing skinned vertex bounds per submesh.
     m.boundingSphere=new T.Sphere(V(),1.10)
     m.frustumCulled=true
     m.receiveShadow=false
     m.material=new T.MeshStandardMaterial().copy(m.material)
     const kind=/^beak/i.test(m.name)?2:/^head/i.test(m.name)?1:0
     const zone=/^carapace/i.test(m.name)?1:/flipper/i.test(m.name)?3:kind===1?2:0
     m.material.customProgramCacheKey=()=> 'turtle-water-'+kind
     m.material.onBeforeCompile=shader=>{
       reef.waterLighting(shader)
       sunOnSkin(shader,zone)
       if(!kind)return
       shader.uniforms.turtleTime=seaTime
       shader.uniforms.waterHeight=heightUniform
       shader.fragmentShader=seaField+shader.fragmentShader.replace('#include <color_fragment>',`
         #include <color_fragment>
         float immersion=marineP.z-skinOfWater(marineP.xy);
         diffuseColor.rgb*=1.-.34*smoothstep(-.001,.002,immersion);
         diffuseColor.rgb+=vec3(.42,.64,.63)*exp(-680.*abs(immersion));
       `)
       shader.uniforms.beakOpening=mouth
       // Match the head sections in build50.py. The shadow mesh widens
       // along the cutting edge as the mandible descends.
       shader.vertexShader='uniform float beakOpening;\n'+shader.vertexShader.replace('#include <begin_vertex>',`
         #include <begin_vertex>
         float hinge=smoothstep(.64,.765,position.x);
         float seam=-.036+.005*smoothstep(.644,.708,position.x)+.029*smoothstep(.698,.772,position.x);
         float lower=${kind===1?'1.-smoothstep(seam-.009,seam+.001,position.y)':'1.-smoothstep(seam-.0007,seam+.0007,position.y)'};
         transformed.y-=.0065*beakOpening*hinge*lower;
       `)
     }
     if(m.material.map)m.material.map.anisotropy=anisotropy
     if(m.material.normalMap)m.material.normalScale.set(.49,.49)
     trackMap(m.material,'map')
     trackMap(m.material,'normalMap')
   })
   reflect.forEach(addReflection)
   // GLTFLoader creates the armature in its native forward-facing basis.
   const attr=beak.geometry.attributes.position
   let best=-Infinity
   for(let i=0;i<attr.count;i++){
     const score=attr.getX(i)-.5*attr.getY(i)
     if(score>best){tipIndex=i;best=score}
   }
   root.add(animal)
   root.updateMatrixWorld(true)
   face.position.set(.686,.005,0)
   animal.localToWorld(face.position)
   bones.Head.worldToLocal(face.position)
   bones.Head.add(face)
   mixer=new T.AnimationMixer(animal)
   stroke=mixer.clipAction(gltf.animations[0]).play()
   swim(0,school.current)
   f.wrists=[bones.WristL,bones.WristR]
   // First draw of the shell and eyes can otherwise block an unrelated
   // classroom inspection. Run the swimming controller during preparation.
   animal.visible=false
   try{await prepareSubject?.(animal)}
   catch(e){console.warn('Turtle will compile on first draw',e)}
   finally{animal.visible=true;prepared=true}
   root.visible=!inMacro
   return f
 }).catch(e=>{
   animal=null
   root.visible=false
   f.state='Turtle unavailable'
   console.error('Green turtle',e)
   notify('Green turtle could not load. Check the local model files.')
 })
 return [f]
}
