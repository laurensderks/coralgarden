/* Mechanically stimulated dinoflagellates. Metres and seconds, Z up.
   Small moving volumes stand in for the many unresolved cells. The shear
   proxy, encounter rates and mixing times are illustrative, not a survey.
   Timing and stimulation: doi:10.3390/microorganisms1010003 and
   doi:10.3389/fmars.2023.1299602. No dependency on the view or fish RNG. */
window.planktonWater=function(T,current,seed){
 const V=T.Vector3,{clamp,smoothstep}=T.MathUtils
 function sequence(s){
   return ()=>((s=Math.imul(s,1664525)+1013904223>>>0)/4294967296)
 }
 // Changes in the number of luminous cells must not redirect a wake.
 const field=sequence(seed^0x92d703),stir=sequence(seed^0xb78412),cell=sequence(seed^0xfa72c8)
 const water=new V(),slip=new V(),site=new V(),side=new V(),normal=new V()
 const patches=[],spent=[],wakes=[],pulses=[],counts={}
 let total=0
 // Overlapping patches of different sizes and concentrations. Only distant
 // inflow boundaries wrap. The local current carries the centres, the
 // recently disturbed water, and the actual flashes between strokes.
 for(let i=0;i<270;i++){
   const p=new V(8*field()-4,8*field()-4,3*field()-.7)
   const radius=.32+.68*field()
   patches.push({p,rx:1/radius,ry:1/(radius*(.48+.81*field())),rz:1/(.16+.49*field()),weight:.55+1.3*field()})
 }
 function advect(p,dt){p.addScaledVector(current(p,water),dt)}
 function concentration(p,wrap=false){
   let sum=0
   for(const a of patches){
     let dx=p.x-a.p.x
     if(wrap&&Math.abs(dx)>4)dx-=8*Math.sign(dx)
     const x=dx*a.rx
     if(Math.abs(x)>=1)continue
     const y=(p.y-a.p.y)*a.ry,z=(p.z-a.p.z)*a.rz
     const q=1-x*x-y*y-z*z
     if(q>0)sum+=a.weight*q*q
   }
   return .12+1.25*(1-Math.exp(-1.65*sum))
 }
 // A second pass through the same parcel finds fewer responsive cells.
 // Small marks spread and weaken as fresh water mixes in. This represents
 // turnover of water, not synthesis of fresh luciferin within seconds.
 function available(p){
   let used=0
   for(const a of spent){
     const q=1-a.p.distanceToSquared(p)/(a.r*a.r)
     if(q>0)used+=q*q*a.cost
   }
   return Math.exp(-used)
 }
 function deplete(p,r,dose){
   for(let i=spent.length-1;i>=0;i--){
     const a=spent[i]
     if(a.p.distanceToSquared(p)<.09*r*r){
       a.cost=Math.min(4,a.cost+dose);return
     }
   }
   if(spent.length>=384)spent.shift()
   spent.push({p:p.clone(),r,cost:dose})
 }
 // Sample the moving fin relative to its water. Cross-flow sheds a
 // stronger disturbance than the same speed along the swimming axis.
 function disturb(s,p,axis,dt){
   if(!s.last){s.last=p.clone();return}
   slip.subVectors(p,s.last).multiplyScalar(1/dt).sub(current(p,water))
   s.last.copy(p)
   const speed2=slip.lengthSq()
   if(speed2>16||speed2<.0049)return  // discontinuous placement or gentle drift
   const axial=slip.dot(axis)
   const sweep=Math.sqrt(Math.max(0,speed2-.59*axial*axial))
   // Saturation keeps a large animal's vigorous stroke from becoming
   // a continuous ribbon. Size changes swept volume and wake lifetime.
   const shear=smoothstep(sweep,.075,.345)
   if(shear===0)return
   const width=clamp(s.width,.009,.066)
   const load=(sweep-.075)*shear/(1+1.42*sweep)
   const probability=dt*load*66
   if(stir()>=probability)return
   const r=width*(.8+.45*stir())
   const centre=p.clone().addScaledVector(axis,-r*.48).addScaledVector(slip,-dt*stir())
   const v=slip.clone().multiplyScalar(.125).addScaledVector(axis,-.046*shear)
   const duration=.055+.9*r+.042*stir()
   wakes.push({p:centre,v,axis:axis.clone(),r,duration,age:0,
     weight:(.75+8*r)*(.65+.5*shear),kind:s.kind})
 }
 function flash(w,age,strength){
   const angle=cell()*Math.PI*2,r=w.r*(.32+age)*Math.sqrt(cell())
   side.set(-w.axis.y,w.axis.x,0)
   if(side.lengthSq()<.0001)side.set(1,0,0)
   side.normalize()
   normal.crossVectors(w.axis,side)
   site.copy(w.p).addScaledVector(side,r*Math.cos(angle)).addScaledVector(normal,r*Math.sin(angle))
     .addScaledVector(w.axis,(cell()-.62)*w.r)
   const delay=.015+.007*cell()
   pulses.push({p:site.clone(),age:-delay,delay,end:.104+cell()*.092,
     rise:.013+.013*cell(),brightness:(.43+.46*cell())*(.72+.28*strength),
     size:.005+.0045*cell(),v:w.v.clone().multiplyScalar(.28),kind:w.kind})
   total++
   counts[w.kind]=(counts[w.kind]||0)+1
 }
 function step(dt,density,sources){
   for(const a of patches){
     advect(a.p,dt)
     if(a.p.x< -4)a.p.x+=8
     if(a.p.x>4)a.p.x-=8
     if(a.p.y< -4)a.p.y+=8
     if(a.p.y>4)a.p.y-=8
     if(a.p.z<-.7)a.p.z+=3
     if(a.p.z>2.3)a.p.z-=3
   }
   for(let i=spent.length-1;i>=0;i--){
     const a=spent[i]
     advect(a.p,dt)
     a.r+=dt*.005
     a.cost*=Math.exp(-dt*.66)
     if(a.cost<.019)spent.splice(i,1)
   }
   if(!density){clear(sources);return}
   // Compact in one pass when a whole band of canopy flashes subsides.
   let keep=0
   const drag=Math.exp(-dt*28)
   for(const a of pulses){
     a.age+=dt
     if(a.age>=a.end)continue
     advect(a.p,dt)
     a.p.addScaledVector(a.v,dt);a.v.multiplyScalar(drag)
     pulses[keep++]=a
   }
   pulses.length=keep
   for(const s of sources){
     if(s.sample()===false){s.last=null;continue}
     disturb(s,s.p,s.axis,dt)
   }
   for(let i=wakes.length-1;i>=0;i--){
     const w=wakes[i],f=w.age/w.duration
     if(f>=1){wakes.splice(i,1);continue}
     advect(w.p,dt)
     w.p.addScaledVector(w.v,dt);w.v.multiplyScalar(Math.exp(-dt*12))
     const strength=(1-f)**2
     const dose=w.weight*strength*dt*3/w.duration
     const availableNow=available(w.p)
     // Sample independent encounters, including the possibility of none.
     const mean=density*concentration(w.p)*availableNow*dose
     for(let remaining=mean;remaining>0;){
       remaining+=Math.log(1-cell())
       if(remaining>0)flash(w,f,availableNow)
     }
     deplete(w.p,.044+.96*w.r,.29*dose)
     w.age+=dt
   }
 }
 function clear(sources){
   pulses.length=wakes.length=0
   for(const s of sources)s.last=null
 }
 // The half-sine rise and fading tail join smoothly at the peak. A cell
 // activated between ticks has a short non-luminous latency.
 function intensity(a){
   if(a.age<=0||a.age>=a.end)return 0
   if(a.age<a.rise)return a.brightness*Math.sin(1.5707963*a.age/a.rise)**2
   const u=(a.age-a.rise)/(a.end-a.rise)
   return a.brightness*Math.exp(-4.3*u*u)*(1-smoothstep(u,.76,1))
 }
 // Leaf wakes share the same water, latency, finite emission and drift.
 // Use separate random draws so adding a meadow never retimes a fish wake.
 function leafFlash(p,impulse,brightness,size,random){
   const delay=.015+.007*random()
   pulses.push({p,age:-delay,delay,end:.104+.092*random(),rise:.013+.013*random(),
     brightness,size,v:impulse,kind:'seagrass'})
   total++
   counts.seagrass=(counts.seagrass||0)+1
 }
 return {step,clear,pulses,intensity,counts,concentration,leafFlash,get total(){return total}}
}
