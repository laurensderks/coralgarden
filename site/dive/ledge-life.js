/* Stepped by the garden clock at 60 Hz, even when a resident is out of view.
   Distances and rates are teaching choices. Nothing reads the diver's pose. */
window.ledgeLife=function(T,habitat,school,shark,seed){
 const {states:S,geometry,surface,film,dark,shade,lift,offset}=habitat
 const V=(...p)=>new T.Vector3(...p),{clamp,lerp,smoothstep}=T.MathUtils
 const slug=S[31],star=S[32],urchin=S[33],pair=[S[34],S[35]]
 const mode={time:'Day',prey:true,shadow:0,patch:1,night:false}
 const phase=(seed%853)*.007
 let clock=0,alert=0,stepPhase=0,grazing=null
 const home=(s,x,y)=>{s.x=x;s.y=y}
 home(slug,-.053,-.037);slug.angle=-.17;slug.turn=0;slug.bends=0
 slug.horns={userData:{...slug.target.userData,focus:V(),size:.038,tilt:.71,angle:.51,part:'horns'}}
 slug.crawl={userData:{...slug.target.userData,focus:V(),size:.072,tilt:.095,angle:1.4,part:'crawl'}}
 // Signed distances across the foot, in 2 mm steps. Each sample holds
 // projected run, contact height, and the two slopes for the upper tissue.
 const cols=41,rows=23,dx=.002,mid=20,centre=11
 const bed=new Float32Array(cols*rows*4),run=new Float64Array(cols)
 const at=(i,j)=>4*(j*cols+i)
 const point=V()
 let travel=0
 slug.bed={data:bed,cols,rows,dx,version:0}
 function drape(s){
   const c=Math.cos(s.angle),a=Math.sin(s.angle)
   function height(u,v){
     const h=surface('31',s.x+c*u-a*v,s.y+a*u+c*v)
     return h<0?-.012:h-s.p.z
   }
   // Walk equal arc lengths over the crown from the middle in both
   // directions. The ends move closer in plan as the body arches.
   for(const dir of [-1,1]){
     let u=0,h=0
     for(let n=1;n<=mid;n++){
       const grade=(height(u+dir*dx,0)-h)/dx
       u+=dir*dx/Math.sqrt(1+grade*grade)
       h=height(u,0)
       run[mid+n*dir]=u
     }
   }
   for(let j=0;j<rows;j++)for(let i=0;i<cols;i++){
     const k=at(i,j)
     bed[k]=run[i]
     bed[k+1]=height(run[i],(j-centre)*dx)
   }
   // Span the smaller pits when tilting a cross section. The sole itself
   // still contacts the fine relief beneath both edges of the foot.
   for(let j=0;j<rows;j++)for(let i=0;i<cols;i++){
     const k=at(i,j),l=Math.max(0,i-3),r=Math.min(cols-1,i+3)
     const b=Math.max(0,j-3),t=Math.min(rows-1,j+3)
     bed[k+2]=(bed[at(r,j)+1]-bed[at(l,j)+1])/(run[r]-run[l])
     bed[k+3]=(bed[at(i,t)+1]-bed[at(i,b)+1])/((t-b)*dx)
   }
   s.bed.version++
   // Frame the silhouette including the lower end on either side of the crest.
   let lo=0,hi=.018
   for(let i=-16;i<=16;i++){
     const h=bed[at(mid+i,centre)+1]
     lo=Math.min(lo,h)
     hi=Math.max(hi,h+.018-.010*(i/16)**2)
   }
   s.crawl.userData.focus.copy(s.p)
   s.crawl.userData.focus.z+=(lo+hi)/2
   s.crawl.userData.angle=s.angle+1.47
   s.focus.z+=.52*(lo+hi-.018)
 }
 // Same bilinear map as the vertex shader, in glTF coordinates (Y up).
 // Ray picking and the rhinophore camera need the deformed positions too.
 slug.conform=p=>{
   const u=clamp(mid+p.x/dx,0,cols-1.00001),v=clamp(centre-p.z/dx,0,rows-1.00001)
   const i=Math.floor(u),j=Math.floor(v),k=at(i,j),d=4*cols
   const sample=n=>lerp(lerp(bed[k+n],bed[k+n+4],u-i),lerp(bed[k+n+d],bed[k+n+d+4],u-i),v-j)
   const x=-.73*sample(2),z=.58*sample(3),y=p.y/Math.sqrt(1+x*x+z*z)
   return p.set(sample(0)+x*y,sample(1)+y,p.z+z*y)
 }
 // The two rhinophores sample independently between occasional paired dips.
 // Drive this from simulation time, so pausing and changing detail preserve
 // the exact pose. The camera follows the sockets, never the moving tips.
 let reflexSeed=(seed^0x31a7)>>>0
 const sample=()=>((reflexSeed=Math.imul(reflexSeed,1664525)+1013904223>>>0)/4294967296)
 const reflex={at:3.18,left:.74,right:.98,delay:.053,release:.89,paired:true}
 let bend=0
 function feelers(sweep,compression){
   const e=reflex
   if(clock>e.at+2){
     e.at+=3.6+3.9*sample()
     e.paired=!e.paired&&sample()<.57
     e.release=.5+.36*sample()+(e.paired?.27:0)
     e.delay=(sample()-.5)*.17
     const a=e.paired?.69+.31*sample():.19+.24*sample()
     const b=e.paired?a*(.58+.29*sample()):.07*sample()
     const leading=sample()>.5
     e.left=leading?a:b;e.right=leading?b:a
   }
   const t=clock-e.at
   function dip(x,release){
     return smoothstep(x,0,.185)*(1-smoothstep(x,.286,.286+release))
   }
   const l=e.left*dip(t-e.delay,e.release*1.17),r=e.right*dip(t,e.release)
   const drift=.25*Math.sin(.86*clock+phase)+.14*Math.sin(.51*clock-.7)
   const left=drift+.17*Math.sin(1.86*clock+.35)-.46*l
   const right=drift+.135*Math.sin(1.59*clock+1.13)-.53*r
   const pulse=travel*963
   slug.weights=[sweep,compression,l,r,left,right,Math.cos(pulse),Math.sin(pulse)]
   const x=.0237*(1-.061*compression),y=.0003+.0026*sweep
   const c=Math.cos(slug.angle),a=Math.sin(slug.angle)
   slug.conform(point.set(x,.0151,-y))
   slug.horns.userData.focus.set(slug.p.x+c*point.x+a*point.z,slug.p.y+a*point.x-c*point.z,slug.p.z+point.y)
   slug.horns.userData.angle=slug.angle+.68
 }
 home(star,-.045,.012);home(urchin,-.082,-.012)
 function patch(){
   const [x,y]=geometry[32],dx=.125*mode.patch,dy=-.046*mode.patch
   film.value.set(x+dx,y+dy,surface('32',dx,dy))
 }
 patch()
 // Require a continuous strip of support across the leading foot.
 function footing(s,a,length,width){
   for(const u of [length*.52,length])for(const v of [-width,0,width]){
     const x=s.x+u*Math.cos(a)-v*Math.sin(a),y=s.y+u*Math.sin(a)+v*Math.cos(a)
     // The star's feet span the full 6.5 mm crown relief.
     if(surface(s.id,x,y)<geometry[s.id][2]-(s.id==='32'?.008:.005))return false
   }
   return true
 }
 function place(s,height){
   const [x,y,z]=geometry[s.id]
   s.p.set(x+s.x,y+s.y,s.id==='32'?z:surface(s.id,s.x,s.y))
   s.focus.copy(s.p);s.focus.z+=height
 }
 function crawl(dt){
   const s=slug
   if(!s.turn&&!footing(s,s.angle,.045,.014)){
     const l=footing(s,s.angle+1.14,.048,.015),r=footing(s,s.angle-1.14,.048,.015)
     s.turn=l?1:r?-1:1;s.bends++
   }
   const turning=s.turn!==0
   if(turning){
     s.angle+=dt*s.turn*.69
     if(footing(s,s.angle,.065,.018))s.turn=0
   }else{
     const pace=.00325*(.8+.2*Math.sin(clock*2.2))
     s.angle+=.047*Math.sin(clock*.71+phase)*dt
     const c=Math.cos(s.angle),a=Math.sin(s.angle)
     const grade=(surface('31',s.x+c*dx,s.y+a*dx)-surface('31',s.x-c*dx,s.y-a*dx))/(2*dx)
     const distance=pace*dt/Math.sqrt(1+grade*grade)
     travel+=pace*dt
     s.x+=c*distance;s.y+=a*distance
   }
   s.root.rotation.z=s.angle
   place(s,.009)
   drape(s)
   bend=lerp(bend,+turning,1-Math.exp(-dt*3.9))
   const sweep=.218*Math.sin(.96*clock)+.079*Math.sin(1.61*clock+phase)
   feelers(lerp(sweep,.91*Math.sin(clock*1.7),bend),lerp(.245+.108*Math.sin(1.58*clock),.87,bend))
   s.status=turning?'Pausing and turning at the rim':'Crawling over the limestone'
 }
 function walk(dt){
   const s=star
   const dx=film.value.x-geometry[32][0]-s.x,dy=film.value.y-geometry[32][1]-s.y
   const a=Math.atan2(dy,dx),dist=Math.hypot(dx,dy)
   const search=reefRhythm(school,32)
   const moving=dist>.017&&Math.cos(.71*clock+phase)>-.48-.42*search&&footing(s,a,.126,.055)
   const d=Math.min(dist,.0026*dt*(.91+.32*search))
   if(moving){
     s.x+=d*Math.cos(a);s.y+=d*Math.sin(a);stepPhase+=d*745
   }
   s.weights=[Math.sin(stepPhase)*.69,Math.cos(stepPhase)*.69]
   place(s,.015)
   s.status=moving?'Tube feet moving in groups':'Holding on to the rock'
 }
 // The turf on the crown is finite. Prefer nearby ungrazed portions,
 // allowing a depleted tuft to recover on the accelerated lesson clock.
 const turf=Array.from({length:32},(_,i)=>{
   const a=i*2.39996+phase,r=Math.sqrt((i+.5)/32)
   return {x:.118*r*Math.cos(a),y:.084*r*Math.sin(a)-.018,ready:0}
 })
 urchin.patches=0;urchin.checkIn=0;urchin.crowded=false
 function graze(s,dt){
   s.checkIn-=dt
   if(s.checkIn<=0){
     s.crowded=!habitat.fits(s.x,s.y)
     s.checkIn=.5
     if(s.crowded)grazing=null
   }
   if(s.crowded)return
   if(!grazing){
     let nearest=Infinity
     for(const q of turf){
       if(q.ready>clock)continue
       const dx=q.x-s.x,dy=q.y-s.y,d=Math.hypot(dx,dy)
       if(d<nearest&&footing(s,Math.atan2(dy,dx),d+.029,.027)&&habitat.fits(q.x,q.y)){
         nearest=d;grazing=q
       }
     }
     if(!grazing)return
   }
   const dx=grazing.x-s.x,dy=grazing.y-s.y,d=Math.hypot(dx,dy)
   if(d<.003){
     grazing.ready=clock+480;grazing=null;s.patches++
   }else{
     const amount=Math.min(1,dt*.0018/d)
     s.x+=dx*amount;s.y+=dy*amount
   }
 }
 function grazer(dt){
   const s=urchin
   const pass=shark?.position
   const overhead=pass&&pass.z>s.p.z+.14?1-smoothstep(Math.hypot(pass.x-s.p.x,pass.y-s.p.y),.115,.49):0
   mode.shadow=Math.max(0,mode.shadow-dt)
   const test=mode.shadow>0?1-smoothstep(Math.abs(mode.shadow-1.35),.47,1.35):0
   const target=Math.max(test,overhead*(1-dark.value))
   alert+=(target-alert)*(1-Math.exp(-dt*(target>alert?8:1.72)))
   const outing=reefRhythm(school,33)
   const eating=outing>.04&&alert<.25&&Math.sin(clock*.83+phase)>1-1.75*outing
   const returning=!outing&&Math.hypot(s.x+.082,s.y+.012)>.002&&alert<.25
   if(eating)graze(s,dt*outing)
   else if(returning){
     grazing=null
     const a=Math.atan2(-.012-s.y,-.082-s.x)
     if(footing(s,a,.029,.027)&&habitat.fits(s.x+.005*Math.cos(a),s.y+.005*Math.sin(a))){
       s.x+=dt*.0018*Math.cos(a);s.y+=dt*.0018*Math.sin(a)
     }
   }
   place(s,.026)
   shade.value.set(s.p.x+.18*(mode.shadow>0?1.35-mode.shadow:0),s.p.y,target)
   const strength=.089+alert*.89
   s.weights=[strength*Math.sin(clock*5.28),strength*Math.cos(clock*5.28)]
   s.status=alert>.28?'Spines waving under a passing shadow':returning?'Moving back towards the rock edge':eating&&s.crowded?'Holding still between rocks':eating&&grazing?'Moving along the algal patch':'Spines making small adjustments'
 }
 for(const [j,s] of pair.entries()){
   s.home=V(offset+(j?1.518:.979),j?2.57:2.49,lift+(j?-.028:.069))
   s.p.copy(s.home);s.yaw=j?-1.78:-1.34
   s.target.userData.focus=s.focus
   s.mouth=V();s.food=V();s.timer=.75+j*1.2;s.catches=0;s.attempts=0;s.chew=0;s.swim=phase+j
   s.onHunt=false;s.available=false;s.blocked=false;s.checkIn=0
   s.gate=V(offset+(j?1.47:1.04),2.26,lift+(j?-.047:.074))
   s.goal=V();s.direction=V()
 }
 function spawn(s,j){
   s.available=true;s.timer=0;s.checkIn=0
   // Alternate prey at the lip and farther out over the apron. Stay in
   // separate lanes, with the squirrelfish working the lower rock face.
   const n=s.catches+s.attempts*.67+phase
   const reach=.5+.5*Math.sin(1.28*n)
   s.food.set(offset+(j?1.497:1.052)+.125*Math.sin(n),
     (j?2.15:2.18)-(j?.29:.38)*reach,
     lift+(j?-.062+.019*Math.sin(2.04*n):.105+.046*Math.cos(n)))
 }
 function fish(s,j,dt){
   const t=clock+j*1.38
   s.chew=Math.max(0,s.chew-dt)
   const hunting=reefRhythm(school,j?35:34)>.47
   if(!hunting||!mode.prey){
     s.available=false;s.timer=.47+j*.32;s.blocked=false
   }else if(!s.available){
     s.timer-=dt
     if(s.timer<=0)spawn(s,j)
   }
   if(s.available){
     s.timer+=dt
     s.food.x+=dt*(j?.019*Math.cos(t*3.46):school.flowX*.245)
     s.food.z+=dt*(j?.009*Math.cos(t*3.04):.011*Math.sin(t*1.86))
     s.checkIn-=dt
     if(s.checkIn<=0){
       s.blocked=habitat.blocked(s.p,s.food)
       s.checkIn=.18
     }
     if(s.timer>8){s.available=false;s.timer=1.2;s.blocked=false}
   }
   const chasing=s.available&&hunting&&!s.blocked
   if(!s.onHunt&&chasing)s.attempts++
   s.onHunt=chasing
   const goal=s.goal
   // Short hunting runs with deliberate pauses for the bottom searcher.
   const stop=j&&chasing&&Math.sin(s.timer*6.1)<-.49
   if(chasing)goal.copy(s.food)
   else if(hunting&&mode.prey&&!s.blocked)goal.copy(s.gate)
   else goal.copy(s.home)
   if(!chasing){
     goal.x+=.011*Math.sin(1.57*t);goal.z+=.0045*Math.sin(t*1.9)
   }
   const d=s.direction.subVectors(goal,s.p),len=d.length()
   // Short retreats use the pectoral fins. Stay facing out between
   // strikes instead of reversing twice in a fraction of a body length.
   const range=Math.hypot(d.x,d.y)
   const outward=j?-1.78:-1.34
   const cruise=len>.14&&!chasing
   const aim=chasing||cruise?Math.atan2(d.y,d.x):outward
   const diff=Math.atan2(Math.sin(aim-s.yaw),Math.cos(aim-s.yaw))
   const limit=dt?reefTurnLimit(s,dt,3.02,j?.171:.161):0
   s.rate=clamp(lerp(s.rate||0,clamp(6*diff,-3.02,3.02),1-Math.exp(-dt*12)),-limit,limit)
   s.yaw+=dt*s.rate
   const pitch=clamp(Math.atan2(d.z,Math.max(range,.042)),-.28,.28)
   s.pitch=lerp(s.pitch||0,pitch,1-Math.exp(-dt*7))
   s.root.rotation.set(0,-s.pitch,s.yaw,'ZYX')
   if(chasing){
     // Approach the actual lip contact, retaining room to steer on the
     // way in. Back out a little if the prey passes the leading shoulder.
     const reach=j?.0837:.0793
     d.x-=reach*Math.cos(s.yaw)*Math.cos(s.pitch)
     d.y-=reach*Math.sin(s.yaw)*Math.cos(s.pitch)
     d.z-=reach*Math.sin(s.pitch)
     if(Math.abs(diff)>.68)d.y+=.042
   }
   const speedGoal=stop?0:Math.min(chasing?(j?.247:.168):.136,d.length()*6)
   const v=s.velocity??=V()
   d.setLength(speedGoal)
   if(!stop&&cruise&&Math.abs(diff)>.64){
     d.x+=.07*Math.cos(s.yaw);d.y+=.07*Math.sin(s.yaw)
   }
   v.lerp(d,1-Math.exp(-dt*15))
   const speed=v.length()
   s.p.addScaledVector(v,dt)
   s.focus.copy(s.p)
   // Use the same offset and transform as the outer lip of the Blender mesh.
   s.mouth.set(j?.0837:.0793,0,j?-.002:.0005).applyQuaternion(s.root.quaternion).add(s.p)
   const gap=s.food.distanceTo(s.mouth)
   if(chasing&&gap<.010){
     s.catches++;s.chew=.33;s.available=false
     s.timer=(j?1.95:1.43)+.74*Math.sin(s.catches*2.4+phase)
   }
   s.swim+=dt*(5.6+speed*51)
   const power=clamp(.14+speed*3.78+Math.abs(diff)*.18,0,1)
   s.weights=[power*Math.sin(s.swim),power*Math.cos(s.swim),(.53+.44*Math.sin(7.9*t))*(1-speed*2),s.chew>0||chasing&&gap<.03?.96:.21+.18*Math.sin(6*t)]
   s.status=s.chew>0?'Prey reached the mouth':!hunting||!mode.prey||s.blocked?len>.07?'Returning to cover':'Hovering beneath the overhang':stop?'Pausing over the bottom':chasing?j?'Searching just above the rock':'Following drifting prey':'Waiting near the entrance'
 }
 function step(dt){
   clock+=dt
   const target=mode.gradient??({Day:0,Dusk:.57,Night:1,Dawn:.42})[mode.time]
   dark.value=lerp(dark.value,target,1-Math.exp(-2.15*dt))
   school.dark=dark.value
   mode.morning=lerp(mode.morning||0,+(mode.time==='Dawn'),1-Math.exp(-dt*1.24))
   // Hysteresis keeps both animals from repeatedly crossing the threshold.
   if(dark.value>.72)mode.night=true
   if(dark.value<.53||mode.time==='Dusk'&&dark.value<.65)mode.night=false
   crawl(dt);walk(dt);grazer(dt)
   pair.forEach((s,j)=>fish(s,j,dt))
 }
 step(0)
 return {step,mode,moveFilm(){mode.patch*=-1;patch()},shadow(){mode.shadow=2.7},
   snapshot(){return {clock,alert,light:dark.value,...mode,animals:Object.values(S).map(s=>({
     id:s.id,state:s.status,tier:s.tier,xyz:s.p.toArray(),weights:s.weights,bends:s.bends,patches:s.patches,crowded:s.crowded,blocked:s.blocked,
     attempts:s.attempts,catches:s.catches,prey:s.available?s.food.toArray():null,mouth:s.mouth?.toArray()
   }))}}}
}
