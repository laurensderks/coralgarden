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
     s.x+=Math.cos(s.angle)*pace*dt;s.y+=Math.sin(s.angle)*pace*dt
   }
   s.root.rotation.z=s.angle
   place(s,.008)
   s.weights=[(turning?.95:.32)*Math.sin(clock*1.7),turning?.87:.26+.21*Math.sin(2.2*clock)]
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
