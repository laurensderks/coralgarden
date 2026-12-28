/* Feeding by attached hydranths. Every patch has a continuous sample of
   drifting zooplankton near one exposed crown, with intermittent encounters
   elsewhere on each shoot. Time and supply are illustrative. The camera
   changes only the detail drawn. Positions below use the polyp's own mm frame. */
window.reefHydroidFeeding=function({T,scene,school,patches,anatomy,magnified,builder,material,pose,seed}){
 const V=(...p)=>new T.Vector3(...p),Q=()=>new T.Quaternion()
 const {clamp,smoothstep:ramp}=T.MathUtils,turn=2*Math.PI,z=V(0,0,1),y=V(0,1,0)
 let key=seed^0x6db9e157
 const rand=()=>((key=Math.imul(key,1664525)+1013904223>>>0)/4294967296)
 const lanes=[],trials={passes:0,caught:0,swallowed:0}
 const water=V(),inverse=Q(),origin=V(),rotation=Q(),drift=V(),aim=V(),across=V(),normal=V()
 let time=0
 // The near-field hydrodynamics are unresolved. Represent drift relative
 // to the swaying colony and slow the millimetre crossing for observation.
 function sample(lane){
   pose(lane.c,lane.b,lane.p,lane.q)
   school.current(lane.p,water)
   lane.flow.copy(water).applyQuaternion(inverse.copy(lane.q).invert())
 }
 function lane(patch,c,b,primary){
   const f={patch,c,b,primary,p:V(),q:Q(),flow:V(),food:[],meal:null,rest:0,
     next:primary?(patch===patches[0] ? .1 : rand()*6):rand()*18,count:0,passes:0,phase:rand()*turn}
   lanes.push(f);b.lane=f
   return f
 }
 for(const patch of patches){
   const {c,b}=patch.subject
   const main=lane(patch,c,b,true)
   patch.feeder=main
   for(const shoot of patch.shoots){
     const choices=shoot.heads.filter(h=>h!==b&&h.type!==2)
     if(choices.length)lane(patch,shoot,choices[Math.floor(rand()*choices.length)],false)
   }
   const view=patch.views.polyp.userData
   view.feeding={
     get label(){
       const m=main.meal
       if(!m)return main.rest>0?'Digesting':'Tentacles extended'
       if(m.age<.38)return 'Prey caught'
       if(m.age<2.22)return 'Drawing prey in'
       if(!m.swallowed)return 'Swallowing'
       return 'Digesting'
     },
     get count(){return main.count},
     release(){
       sample(main)
       // Do not reset a capture or the refractory period when food is added.
       for(let i=0;i<3&&main.food.length<6;i++)spawn(main,i===2,1.65+.51*i)
     }
   }
 }
 // The same rest axes and water displacement are used for centreline tests
 // and the visible meshes. Only the exposed section beyond the cup can catch.
 function rest(f,p,out){
   const flex=ramp(Math.hypot(p.x,p.y),.246,.855)
   const wave=Math.sin(time*2.7+p.x*4+p.y*6+f.p.z*937)
   return out.copy(p).addScaledVector(f.flow,.77*flex).addScaledVector(drift.set(.013,.008,.046),wave*flex)
 }
 function flowDir(f,out){
   // Keep a cross-flow component at the feeding surface.
   out.copy(f.flow);out.z*=.54
   if(out.lengthSq()<1e-12)out.set(1,0,0)
   return out.normalize()
 }
 function spawn(f,wide,upstream){
   const arms=anatomy[f.b.type],direction=flowDir(f,V())
   // Sample the upstream cross-section more often than the surrounding
   // water. After release trajectories depend only on flow and swimming.
   let j=0,best=Infinity
   for(let i=0;i<arms.length;i++){
     const s=arms[i][12][0]
     const d=s.dot(direction)-direction.z*.61+rand()*.42
     if(d<best){best=d;j=i}
   }
   const a=arms[j][8+Math.floor(rand()*8)][0]
   rest(f,a,aim)
   across.crossVectors(direction,Math.abs(direction.z)<.9?z:y).normalize()
   normal.crossVectors(direction,across)
   const band=wide?1.97:.111
   const p=aim.clone().addScaledVector(across,(rand()-.5)*band).addScaledVector(normal,(rand()-.5)*band)
     .addScaledVector(direction,-upstream)
   const size=.86+.20*rand()
   f.food.push({p,dir:direction,age:0,speed:.89+.38*rand(),size,
     phase:rand()*turn,roll:rand()*turn,fold:0,orientation:Q(),radius:.061*size})
 }
 const a=V(),b=V(),ab=V(),ap=V(),close=V(),gap=V()
 function contact(f,prey){
   const arms=anatomy[f.b.type],p=prey.p
   if(p.z<.09||p.z>1.66||p.x*p.x+p.y*p.y>1.14)return
   let found=null,best=Infinity
   for(let i=0;i<arms.length;i++){
     const path=arms[i]
     rest(f,path[0][0],a)
     for(let j=1;j<path.length;j++){
       rest(f,path[j][0],b)
       ab.subVectors(b,a)
       const k=clamp(ap.subVectors(p,a).dot(ab)/ab.lengthSq(),0,1)
       close.copy(a).addScaledVector(ab,k)
       const d=p.distanceToSquared(close)
       if(j>=4&&d<best&&d<(prey.radius+path[j][1])**2){
         best=d;found={arm:i,s:(j-1+k)/(path.length-1),gap:gap.subVectors(p,close).clone(),age:0,
           prey,angle:Math.atan2(close.y,close.x),initial:prey.orientation.clone(),distance:Math.sqrt(d)}
       }
       a.copy(b)
     }
   }
   if(!found)return
   f.meal=found;trials.caught++
   return true
 }
 // First shorten and curl the contacting arm. Two beside it fold in with
 // a delay. The opposite side remains open. The captured animal stays at
 // the contact parameter on the bending arm until the lips take its weight.
 const goal=V(),tangent=V(),side=V(),fixed=V(),tip=V(),arc=V()
 const cradleAngle=-.5,reach=Math.cos(cradleAngle),lift=-Math.sin(cradleAngle)
 const from=V(),to=V(),roll=Q(),turnIn=Q()
 function armPoint(f,i,j,out){
   const path=anatomy[f.b.type][i],s=j/(path.length-1)
   rest(f,path[j][0],out)
   const m=f.meal
   if(!m)return out
   const n=anatomy[f.b.type].length,offset=(i-m.arm+n+n/2)%n-n/2
   const d=Math.abs(offset),t=m.age
   const fold=ramp(t,.18+.14*d,2.19+.08*d)*(1-ramp(t,2.85+.13*d,4.93+.065*d))
   if(!fold)return out
   const rad=m.angle+offset*turn/n
   tangent.set(Math.cos(rad),Math.sin(rad),0)
   side.set(-tangent.y,tangent.x,0)
   if(d>1){
     const amount=fold*(d===2 ? .49 : .16+.085*Math.sin(1.53*i))
     return out.lerp(goal.copy(path[0][0]).addScaledVector(tangent,.23*s).addScaledVector(z,.49*s),amount)
   }
   const at=d===0?Math.max(.04,m.s):.81
   const v=Math.min(1,s/at),tail=Math.max(0,s-at)
   // Beyond the point of contact the tip wraps up and over the larva.
   // A catch right at the tip leaves no spare length to curl around it.
   const wrap=cradleAngle+Math.min(tail*3.95,2.58),radius=m.prey.radius+.004
   goal.copy(path[0][0]).multiplyScalar(1-v)
     .addScaledVector(tangent,(.088+radius*Math.cos(wrap))*v+.098*Math.sin(Math.PI*v))
     .addScaledVector(side,.023*offset*v+.035*Math.sin(Math.PI*v))
   goal.z=.61+(.348+radius*Math.sin(wrap))*v
   out.lerp(goal,fold)
   out.z+=.126*4*fold*(1-fold)*s
   return out
 }
 function attached(f,m){
   const last=anatomy[f.b.type][m.arm].length-1
   const prey=m.prey,t=m.age,k=m.s*last,j=Math.min(last-1,Math.floor(k))
   armPoint(f,m.arm,j,fixed)
   armPoint(f,m.arm,j+1,tip)
   fixed.lerp(tip,k-j)
   const gather=ramp(t,.34,2.16)
   arc.set(Math.cos(m.angle),Math.sin(m.angle),0)
   // Roll the captured body around the strand as it curls. Interpolating
   // offsets in a straight line would pull the larva through the strand.
   to.copy(arc).multiplyScalar(-reach).setZ(lift)
   if(m.distance>1e-7)from.copy(m.gap).divideScalar(m.distance)
   else from.copy(to)
   turnIn.setFromUnitVectors(from,to)
   from.applyQuaternion(roll.identity().slerp(turnIn,gather))
   prey.p.copy(fixed).addScaledVector(from,m.distance+(prey.radius+.004-m.distance)*gather)
   // Let go only as the hypostome opens around the leading end.
   const swallow=ramp(t,2.23,3.64)
   prey.p.lerp(goal.copy(arc).multiplyScalar(.046).setZ(.883),ramp(t,2.13,2.83))
   prey.p.lerp(goal.set(0,0,.382),swallow)
   prey.fold=ramp(t,1.7,2.71)
   prey.orientation.copy(m.initial).slerp(rotation.setFromAxisAngle(z,prey.roll),ramp(t,.69,2.21))
   if(!m.swallowed&&t>=3.64){
     m.swallowed=true;trials.swallowed++;f.count++
     f.rest=4.5+rand()*2.4
   }
 }
 function step(dt,t){
   time=t
   for(const f of lanes){
     f.rest=Math.max(0,f.rest-dt)
     f.next-=dt
     if(f.next>0&&!f.food.length&&!f.meal)continue
     sample(f)
     if(f.next<=0){
       if(!f.primary&&!f.meal&&!f.food.length){
         const next=f.c.heads[Math.floor(rand()*f.c.heads.length)]
         if(!next.lane&&next.type!==2){
           f.b.lane=null;f.b=next;next.lane=f;sample(f)
         }
       }
       // Keep the handoff readable in the default current. A manual pulse
       // can still pass the feeding tentacles while they are occupied.
       if(f.meal&&f.meal.age<2.4)f.next=2.5-f.meal.age
       else{
         if(f.food.length<(f.primary?4:1))spawn(f,!!f.meal||f.rest>1.7||rand()<.17,2.65+rand()*.51)
         f.next=(f.primary?3.14+rand()*.82:9+rand()*14)*(1+.08*Math.sin(f.phase+t*.83))
       }
     }
     if(f.meal){
       f.meal.age+=dt
       attached(f,f.meal)
       if(f.meal.age>=5.6)f.meal=null
     }
     for(let i=f.food.length-1;i>=0;i--){
       const prey=f.food[i]
       prey.age+=dt
       const vel=clamp(f.flow.length()*13,.28,1.32)*prey.speed
       prey.dir.lerp(flowDir(f,aim),1-Math.exp(-dt*2.7))
       prey.p.addScaledVector(prey.dir,dt*vel)
       const beat=prey.phase+prey.age*13
       prey.p.z+=.046*Math.cos(beat)*dt
       // Slip around the cup, including during a post-meal pass.
       const radius=Math.hypot(prey.p.x,prey.p.y)
       if(radius<.32&&prey.p.z<.88){
         const wall=.31-.21*ramp(prey.p.z,.54,.88)
         if(radius<wall){
           const push=wall-radius
           prey.p.x+=push*prey.p.x/Math.max(.001,radius)
           prey.p.y+=push*prey.p.y/Math.max(.001,radius)
           prey.p.z+=.32*push
         }
       }
       prey.roll+=dt*(.82+.4*Math.sin(beat))
       prey.orientation.setFromUnitVectors(z,tip.copy(prey.dir).addScaledVector(z,.09*Math.sin(beat)).normalize())
         .multiply(rotation.setFromAxisAngle(z,prey.roll))
       if(!f.meal&&!f.rest&&contact(f,prey)){f.food.splice(i,1);continue}
       if(prey.p.lengthSq()>24||prey.age>11){
         f.food.splice(i,1);trials.passes++;f.passes++
       }
     }
   }
 }
 // A nauplius has one median eye and three pairs of swimming appendages.
 // Its body, paired setae and limbs fold behind the lip as a single mesh.
 function nauplius(){
   const body=builder(),gold=new T.Color(0xffa339),honey=new T.Color(0xd65c18)
   const edge=new T.Color(0xffefb6),ochre=new T.Color(0xf6b856),eye=new T.Color(0x641c10)
   body.profile(origin,z,[[-.106,.001,edge],[-.086,.026,ochre],[-.051,.048,gold],[.016,.064,honey],
     [.058,.056,gold],[.087,.035,ochre],[.098,.009,edge],[.098,.001,edge]],12)
   body.profile(V(0,-.046,.058),z,[[-.015,.004,honey],[0,.019,eye],[.014,.014,eye],[.024,.002,honey]],9)
   for(const sign of [-1,1]){
     for(let j=0;j<3;j++){
       const start=V(sign*.028,-.013,.061-.037*j),knee=V(sign*(.091+.019*(j%2)),0,.076-.052*j)
       const end=V(sign*(.143-.012*j),.008,.125-.093*j)
       body.tube([[start,.009,honey],[knee,.006,gold],[end,.004,edge]],5)
       for(let k=-1;k<=1;k++){
         const hair=end.clone().add(V(sign*(.034+.009*(1-Math.abs(k))),.018*k,.024*(1-j)+k*.025))
         body.rod(end,hair,.003,.0013,edge,edge,4)
       }
     }
     body.rod(V(.014*sign,0,-.078),V(.048*sign,0,-.164),.005,.001,ochre,edge,4)
   }
   return body.geometry()
 }
 const larva=nauplius(),beat=new T.InstancedBufferAttribute(new Float32Array(2*lanes.length*7),2)
 larva.setAttribute('swim',beat)
 const cuticle=material.clone()
 cuticle.onBeforeCompile=shader=>{
   shader.vertexShader='attribute vec2 swim;\n'+shader.vertexShader.replace('#include <begin_vertex>',`
     #include <begin_vertex>
     float limb=smoothstep(.057,.166,abs(position.x));
     float flick=sin(swim.x+position.z*22.)*(1.-swim.y);
     transformed.y+=limb*.052*flick;
     transformed.z+=limb*(.032*flick-.049*swim.y);
     transformed.x*=1.-limb*.73*swim.y;
   `)
 }
 const plankton=new T.InstancedMesh(larva,cuticle,beat.count)
 plankton.name='Drifting nauplii';plankton.frustumCulled=false;plankton.visible=false
 plankton.instanceMatrix.setUsage(T.DynamicDrawUsage)
 scene.add(plankton)
 const where=V(),scale=V(),orient=Q(),instance=new T.Matrix4()
 function showPrey(f,prey){
   where.copy(prey.p).multiplyScalar(.001*f.b.scale).applyQuaternion(f.q).add(f.p)
   orient.copy(f.q).multiply(prey.orientation)
   instance.compose(where,orient,scale.setScalar(.001*f.b.scale*prey.size))
   const j=plankton.count++
   plankton.setMatrixAt(j,instance)
   const twitch=prey===f.meal?.prey?Math.min(.24,f.meal.age):0
   beat.setXY(j,prey.phase+(prey.age+twitch)*18,prey.fold)
 }
 // Each feeding crown borrows a mesh until it has unfolded. The original
 // glass cup is left rigid and all inactive crowns can still be instanced.
 const pool=magnified.map(()=>[]),used=[0,0,0]
 const points=Array.from({length:17},()=>V()),dir=V(),u=V(),v=V(),pt=V()
 const tint=new T.Color(0xff8022),col=new T.Color()
 const mouth=[
   [.631,.098,0],[.682,.096,.17],[.767,.115,.55],[.884,.099,1],[.9,.085,1],
   [.884,.079,1],[.778,.083,.54],[.636,.068,.02],[.53,.056,0],[.44,.001,0]]
 function animate(f,obj){
   const m=f.meal,t=m.age
   const attr=obj.geometry.attributes,base=magnified[f.b.type].attributes
   const open=ramp(t,1.50,2.49)*(1-ramp(t,3.24,4.28))
   const lean=.086*open*(1-ramp(t,2.34,3.2))
   const fill=ramp(t,2.88,3.57)*(1-ramp(t,4.31,5.6))
   arc.set(Math.cos(m.angle),Math.sin(m.angle),0)
   for(let k=0;k<mouth.length;k++){
     const [height,radius,weight]=mouth[k]
     for(let j=0;j<24;j++){
       const index=(9+k)*24+j
       pt.fromBufferAttribute(base.position,index)
       const ripple=Math.sin(3*j*turn/24+t*2.6)
       const r=1+open*(radius*(1+.052*weight*ripple)/Math.hypot(pt.x,pt.y)-1)
       attr.position.setXYZ(index,pt.x*r+arc.x*weight*lean,pt.y*r+arc.y*weight*lean,pt.z+(height+.01*weight*ripple-pt.z)*open)
     }
   }
   for(let i=5*24;i<9*24;i++){
     const amount=fill*(i>=6*24&&i<8*24 ? 1 : .29)
     pt.fromBufferAttribute(base.position,i)
     const swell=1+.145*amount
     attr.position.setXYZ(i,pt.x*swell,pt.y*swell,pt.z)
     col.fromBufferAttribute(base.color,i).lerp(tint,amount)
     attr.color.setXYZ(i,col.r,col.g,col.b)
   }
   // Match the lathed body and the fixed outer rim in hydroids.js.
   let index=19*24+4*28
   const arms=anatomy[f.b.type]
   for(let i=0;i<arms.length;i++){
     for(let j=0;j<=16;j++)armPoint(f,i,j,points[j])
     for(let j=0;j<=16;j++){
       dir.subVectors(points[Math.min(j+1,16)],points[Math.max(0,j-1)]).normalize()
       if(!j)u.crossVectors(dir,Math.abs(dir.y)<.92?y:z).normalize()
       else u.addScaledVector(dir,-u.dot(dir)).normalize()
       v.crossVectors(dir,u)
       const r=arms[i][j][1]
       for(let k=0;k<6;k++){
         pt.copy(points[j]).addScaledVector(u,r*Math.cos(k*turn/6)).addScaledVector(v,r*Math.sin(k*turn/6))
         attr.position.setXYZ(index++,pt.x,pt.y,pt.z)
       }
     }
   }
   attr.position.needsUpdate=attr.color.needsUpdate=true
   obj.geometry.computeVertexNormals()
 }
 function drawCrown(b,matrix){
   const f=b.lane
   if(!f?.meal)return false
   const type=b.type,j=used[type]++
   let mesh=pool[type][j]
   if(!mesh){
     mesh=new T.Mesh(magnified[type].clone(),material)
     mesh.name='Feeding hydranth';mesh.frustumCulled=false;mesh.matrixAutoUpdate=false
     mesh.geometry.attributes.position.setUsage(T.DynamicDrawUsage)
     pool[type].push(mesh);scene.add(mesh)
   }
   mesh.visible=true;mesh.matrix.copy(matrix);mesh.matrixWorldNeedsUpdate=true
   animate(f,mesh)
   return true
 }
 function prepare(patch,camera){
   for(const list of pool)for(const mesh of list)mesh.visible=false
   used.fill(0)
   plankton.count=0
   if(patch)for(const f of lanes){
     if(f.patch!==patch||camera.position.distanceToSquared(f.p)>.207**2)continue
     for(const prey of f.food)showPrey(f,prey)
     if(f.meal&&!f.meal.swallowed)showPrey(f,f.meal.prey)
   }
   plankton.visible=plankton.count>0
   if(plankton.visible)plankton.instanceMatrix.needsUpdate=beat.needsUpdate=true
 }
 return {step,drawCrown,prepare,trials}
}
