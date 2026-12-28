/* Whitetip and sharksucker share the dive clock and the original turtle.
   The crossing times describe a teaching sequence, not a wild activity budget. */
window.createRiders=function({THREE:T,scene,garden,school,reef,prepareSubject,notify}){
 const V=(...p)=>new T.Vector3(...p),up=V(0,0,1),M=()=>new T.Matrix4(),Q=()=>new T.Quaternion()
 const {clamp,smoothstep}=T.MathUtils
 const turn=2*Math.PI,normal=V(0,1,0)
 const turtle=garden.allFish.find(f=>f.id==='50')
 function actor(id,length,label){
   const root=new T.Group();root.name=label;root.visible=false;scene.add(root)
   const f={id,root,position:V(0,-1,.6),heading:V(1,0,0),length,scale:1,state:'Loading '+label,update(){},
     getFocus(){return id==='56'?root.position.clone():root.position.clone().addScaledVector(f.heading,.425)}}
   f.ready=window.loadReefGLB(id).then(async file=>{
     const model=file.scene
     f.bones=[]
     model.traverse(m=>{
       if(m.isMesh){
         m.receiveShadow=false;m.castShadow=false
         m.boundingSphere=new T.Sphere(V(),length*.87)
         m.frustumCulled=true
         m.material=new T.MeshStandardMaterial().copy(m.material)
         if(m.name.startsWith('01'))f.body=m
         m.material.roughness=.79
       }
       if(m.isBone)f.bones.push({b:m,rest:m.quaternion.clone(),last:m.quaternion.clone()})
     })
     root.add(model)
     const mixer=new T.AnimationMixer(model)
     mixer.clipAction(file.animations[0]).play()
     // Sampling a fresh pose before post-animation steering avoids accumulating twists.
     f.pose=(t,adjust)=>{
       for(const a of f.bones)a.b.quaternion.copy(a.last)
       mixer.setTime(t%file.animations[0].duration)
       for(const a of f.bones){a.last.copy(a.b.quaternion);adjust(a.b,a.rest)}
       root.updateMatrixWorld(true)
     }
     if(!f.body)throw Error('Missing body mesh')
     try{await prepareSubject(model)}catch(e){console.warn('Using first draw for '+label)}
     f.loaded=true
   }).catch(e=>{f.state=label+' unavailable';console.error(label,e);notify(f.state)})
   return f
 }
 const shark=actor('48',1.5,'Whitetip reef shark'),guest=actor('56',.36,'Sharksucker')
 // Same material landmarks as the Changing hosts study. Offsets are in the
 // actual local coordinates of each GLB and the result is in world coordinates.
 function probe(m,x,y,z,flip){
   const a=m.geometry.attributes.position,sign=flip?-1:1,p=V()
   const ids=[[0,0],[-.032,0],[.032,0],[0,-.012],[0,.012]].map(([dx,dz])=>{
     let best=Infinity,k=0
     for(let i=0;i<a.count;i++){
       p.fromBufferAttribute(a,i)
       const d=(p.x-x-dx*sign)**2+(p.z-z-dz*sign)**2+(p.y-y)**2*(flip?.014:.055)
       if(d<best){best=d;k=i}
     }
     return k
   })
   return ()=>{
     const [p,front,back,lo,hi]=ids.map(i=>m.getVertexPosition(i,V()).applyMatrix4(m.matrixWorld))
     const a=back.sub(front).normalize(),b=a.clone().cross(hi.sub(lo)).normalize()
     return {p,q:Q().setFromRotationMatrix(M().makeBasis(a,b,a.clone().cross(b).normalize())),out:b.negate()}
   }
 }
 let shell,flank
 turtle?.ready?.then(()=>{if(turtle.shell)shell=probe(turtle.shell,.081,.18,-.074,true)})
 const lags=[0,.082,.175,.267,.36,.455,.546,.628,.704,.771,.834,.900,.98,1.068,1.147]
 // Arc-length sampling keeps the shark's pace steady around both ends.
 const loop=new T.CatmullRomCurve3([
   V(-1.65,-.43,.50),V(-.48,.25,.52),V(.98,.21,.545),V(1.92,-.55,.54),
   V(2.03,-1.79,.465),V(1.29,-2.59,.44),V(-.32,-2.76,.446),V(-1.77,-2.56,.48),
   // The patrol continues across the western sand apron. The head and
   // each axial joint use this same route, even beyond the diver's view.
   V(-3.2,-3.43,.34),V(-4.82,-4.38,.22),V(-5.92,-3.73,.21),
   V(-6.12,-2.12,.35),V(-5.27,-.91,.44),V(-3.46,-1.06,.56),V(-2.34,-.96,.57)
 ],true)
 loop.arcLengthDivisions=1440
 const length=loop.getLength(),u=s=>((s/length)%1+1)%1
 const tangent=s=>loop.getTangentAt(u(s)),angle=s=>{const d=tangent(s);return Math.atan2(d.y,d.x)}
 function upright(d){
   const a=d.clone().negate(),b=a.clone().cross(up).normalize()
   return Q().setFromRotationMatrix(M().makeBasis(a,b.clone().cross(a),b))
 }
 const wrap=a=>Math.atan2(Math.sin(a),Math.cos(a))
 // The sandy stretch just west of the seagrass is wide enough for
 // the whole animal. Slow before the bed, then lift off along the tangent.
 let berth=0,best=Infinity
 const mark=V(-.61,-2.74,.445)
 for(let i=0;i<480;i++){
   const d=loop.getPointAt(i/480).distanceToSquared(mark)
   if(d<best){best=d;berth=i*length/480}
 }
 let travel=.18,tailJoint=null,layover=0,depth=0,strokeClock=0,leaving=false
 shark.wake=V()
 shark.update=(dt,time,current,level,following,macro)=>{
   if(!shark.loaded)return
   shark.root.visible=!macro
   const hunt=reefRhythm(school,48)
   const left=(berth-travel%length+length)%length
   if(layover>0){
     layover=Math.max(0,layover-dt*(1+6*hunt))
     if(hunt>.54||!layover){layover=0;leaving=true}
   }
   if(leaving&&left<length-1.2&&left>1.4)leaving=false
   const approach=!leaving&&left<1.1&&hunt<.4
   const down=layover>0?1:approach?(1-smoothstep(left,0,1.1))*(1-smoothstep(hunt,.12,.4)):0
   depth+=(down-depth)*(1-Math.exp(-dt*(down>depth?3:1.6)))
   // Hunt lower over the exposed western sand, well away from the reef
   // crowns. Ease into a slower pass before resuming the offshore patrol.
   const patrol=loop.getPointAt(u(travel))
   const lowPass=hunt*smoothstep(-patrol.x,3.38,5.02)
   const speed=(.427+.114*hunt-.175*lowPass)*(1-.8*depth)
   if(!layover){
     if(approach&&left<=speed*dt){travel+=left;layover=24+9*Math.sin(travel*1.75)}
     else travel+=speed*dt
   }
   strokeClock+=dt*(1-.91*depth)*(1+.18*hunt-.31*lowPass)
   const s=travel,dir=tangent(s)
   shark.root.position.copy(loop.getPointAt(u(s)))
   const p=shark.root.position
   if(lowPass){
     const height=garden.sand.floor(p.x,p.y)+.249
     const x=clamp((-p.x-3.38)/1.64,0,1)
     dir.z=dir.z*(1-lowPass)-(height-p.z)*hunt*dir.x*6*x*(1-x)/1.64
     dir.normalize()
     p.z+=(height-p.z)*lowPass
   }
   p.z+=(garden.sand.floor(p.x,p.y)+.157-p.z)*depth
   shark.root.quaternion.copy(upright(dir))
   shark.heading.copy(dir)
   shark.position.copy(shark.root.position).addScaledVector(dir,-.137)
   shark.state=layover?'Resting on the sand':depth>.28?(leaving?'Lifting off the sand':'Descending to the sand'):
     lowPass>.42?'Searching low over the western sand':hunt>.53?'Searching the garden edge after sunset':'Patrolling the garden edge'
   shark.pose(strokeClock,(bone,bind)=>{
     if(depth)bone.quaternion.slerp(bind,depth*.91)
     if(!bone.name.startsWith('Axial'))return
     const i=Number(bone.name.slice(5))
     if(i>0&&i<lags.length)bone.rotateZ(clamp(wrap(angle(s-lags[i])-angle(s-lags[i-1])),-.15,.15)*.84)
   })
   tailJoint??=shark.bones.find(a=>a.b.name==='Axial14')?.b
   if(tailJoint)shark.wake.setFromMatrixPosition(tailJoint.matrixWorld)
   if(!flank)flank=probe(shark.body,-.157,.074,.033,false)
 }
 let host=0,leg=null,wait=6,freeHeading=V(),prev=V(),started=false
 const ease=x=>{x=clamp(x,0,1);return x*x*x*(10-15*x+6*x*x)}
 const command=()=>{
   if(leg)return notify('Watch the fish approach the new host.')
   if(!shell||!guest.loaded||!shark.loaded)return notify('Waiting for both hosts to load.')
   if(!host&&turtle.position.z>1.22)return notify('Watch for the turtle to dive first.')
   wait=0
   if(shark.position.distanceTo(turtle.position)>3.6)notify('Waiting for the hosts to pass closer together.')
 }
 guest.transfer=shark.transfer=command
 function roll(a,b,k){
   // Maintain the same quaternion hemisphere through an upside-down release.
   const q=b.clone()
   if(a.dot(q)<0)q.set(-q.x,-q.y,-q.z,-q.w)
   return a.clone().slerp(q,k)
 }
 guest.update=(dt,time,current,level,following,macro)=>{
   if(!guest.loaded||!flank)return
   guest.root.visible=!macro
   const pads=[flank(),shell?.()]
   if(!started){started=true;prev.copy(pads[0].p)}
   if(!leg&&shell&&dt){
     wait-=dt*(1-reefRhythm(school,56))
     // A remora can travel with a host offshore. Wait for a nearby
     // encounter instead of racing between opposite sides of the garden.
     if(pads[0].p.distanceToSquared(pads[1].p)<3.6**2&&
        ((host&&turtle.position.z>1.06)||wait<=0&&(host||turtle.position.z<1.18))){
       const src=pads[host],dst=pads[1-host]
       const dist=src.p.distanceTo(dst.p)
       leg={t:0,duration:clamp(dist*1.18+2.45,4.7,9.8),start:src.p.clone(),out:src.out.clone(),
          cross:up.clone().cross(dst.p.clone().sub(src.p)).normalize().multiplyScalar(.32*Math.sin(time*.91)),
          launch:V(-1,0,0).applyQuaternion(src.q),to:1-host}
       freeHeading.copy(leg.launch)
     }
   }
   let p=pads[host].p.clone(),q=pads[host].q.clone(),swim=0
   if(leg){
     leg.t+=dt
     const target=pads[leg.to],age=leg.t,left=leg.duration-age,k=clamp(age/leg.duration,0,1)
     const launch=ease(age/1.18),land=ease(left/1.32)
     const a=leg.start.clone().addScaledVector(leg.launch,.29*age).addScaledVector(leg.out,.19)
     const fwd=V(-1,0,0).applyQuaternion(target.q)
     const b=target.p.clone().addScaledVector(fwd,-.21*left).addScaledVector(target.out,.23)
     const pos=a.lerp(b,k*k*(3-2*k))
     const midwater=Math.sin(Math.PI*k)**2
     pos.addScaledVector(leg.cross,midwater)
     pos.z+=(1.36-pos.z)*midwater
     pos.z=Math.min(1.70,pos.z)
     p.lerp(pos,launch).lerp(target.p,1-land)
     const d=p.clone().sub(prev)
     if(d.lengthSq()>.0000001&&dt){
       d.normalize();d.z=clamp(d.z,-.86,.86);d.normalize()
       freeHeading.lerp(d,1-Math.exp(-dt*8)).normalize()
     }
     swim=ease(age/.84)*ease(left/.84)
     const mid=upright(freeHeading)
     q=roll(roll(q,mid,ease((age-.16)/1.17)),target.q,1-ease((left-.19)/1.18))
     if(left<=0){host=leg.to;leg=null;wait=host?6:14}
   }
   const label=['shark','turtle']
   guest.state=!leg?'Riding the '+label[host]:leg.t<1?'Releasing the head disc':
     leg.duration-leg.t<1?'Lining up with the '+label[leg.to]:'Swimming to the '+label[leg.to]
   guest.host=leg?null:host?'50':'48'
   guest.contactError=leg?null:p.distanceTo(pads[host].p)
   prev.copy(p);guest.root.position.copy(p);guest.root.quaternion.copy(q)
   guest.heading.set(-1,0,0).applyQuaternion(q)
   guest.position.copy(p).addScaledVector(guest.heading,-.124)
   guest.pose(time,(bone,bind)=>bone.quaternion.slerp(bind,.86*(1-swim)))
 }
 return [shark,guest]
}
