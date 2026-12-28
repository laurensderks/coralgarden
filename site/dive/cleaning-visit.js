/* Labroides bicolor roves over the flat. A visit starts only when the
   faster cleaner catches the goatfish from behind in daylight. Speeds,
   individual pecks and the length of the visit are illustrative. */
window.createCleaningVisit=function(T,scene,ocean,client,at,perimeter){
 const {sin,cos,min,max,atan2,hypot}=Math,{smoothstep:ss,lerp:mix,clamp}=T.MathUtils
 const {root,animate}=createBicolourWrasse(T)
 const V=()=>new T.Vector3(),length=.10,heading=V(),position=root.position
 const fish={id:'63',root,length,position,heading,scale:1,advance,update,prepare,getFocus}
 const bounds=new T.Sphere(position,.072)
 const way=V(),ahead=V(),axis=V(),target=V(),aim=V(),focus=V()
 const wrap=x=>x-perimeter*Math.floor(x/perimeter)
 root.scale.setScalar(length);root.rotation.order='ZYX'
 scene.add(root);ocean.bind(root)
 let age=0,d=-.91,elapsed=-1,hold=0,weight=0,release=0,choice=0,lastEnd=-20
 let previousGap=wrap(-d),shelter=null,fold=0,turn=0,speed=1,peck=0,dirty=true
 // Called from the client's fixed steps. Both fish must agree on the
 // same point in the visit even across a pause or a time-lapse frame.
 function advance(dt,dark,distance){
   age+=dt
   const gap=wrap(distance-d)
   // Crossing the approach point matters. Dawn can find these fish
   // already abreast and should never pull the cleaner back behind.
   if(elapsed<0&&dark<.19&&fold===0&&age-lastEnd>12&&previousGap>=.17&&gap<.17){
     elapsed=0;choice=sin(age*7.52);release=8.6+choice*.84
   }
   previousGap=gap
   if(elapsed>=0){
     elapsed+=dt
     // Exit through the same curved departure if dusk interrupts a visit.
     if(dark>.25)release=min(release,elapsed)
     const departing=max(0,elapsed-release)
     d=distance+.068*(min(0,min(elapsed,release)-2.5)+departing)
     hold=ss(min(elapsed,release),.38,2.10)*(1-ss(departing,.64,2.45))
     weight=ss(min(elapsed,release),0,2.5)*(1-ss(departing,0,2.5))
     if(departing>=2.5){elapsed=-1;lastEnd=age}
   }else{
     // A patch of cover just beyond the north-west edge of the hollow.
     // Approach it on the current lap. Ease back onto the loop at dawn.
     if(dark>.32&&shelter===null){
       const remaining=wrap(-.075-d)
       shelter=d+remaining+(remaining<.34?perimeter:0)
     }else if(dark<.18)shelter=null
     if(shelter!==null){
       const gap=max(0,shelter-d)
       d+=min(gap,dt*min(.198,Math.sqrt(.24*gap)))
       fold=max(fold-dt*.37,1-ss(shelter-d,0,.34))
     }else{
       fold=max(0,fold-dt*.37)
       d+=dt*(.114+.016*sin(age*.91)+.012*cos(age*.42))*(1-.89*fold)
     }
   }
   client.cleaning=hold
   fish.cleaning=weight
 }
 function update(dt){
   if(!dt&&fish.state)return
   // A second, wandering track outside the client's loop, higher in
   // the water. No animation work on the mesh until it enters the view.
   const offset=mix(.116+.036*sin(1.11*age)+.024*cos(.67*age),.309,fold)
   at(d,way);at(d+.009,ahead);at(d-.009,axis)
   axis.subVectors(ahead,axis).normalize()
   way.x-=offset*axis.y;way.y+=offset*axis.x
   way.z=reefSandHeight(way.x,way.y)+mix(.175+.028*sin(.81*age),.032,fold)
   const wave=(1-fold)*(.22*cos(1.11*age)-.16*sin(.67*age))
   aim.set(axis.x-wave*axis.y,axis.y+wave*axis.x,(1-fold)*.12*cos(.81*age)).normalize()
   peck=0
   if(weight>0){
     // The upper lip, not the centre of the fish, lands at the gill
     // margin. Draw back between short inspections and vary the depth.
     const t=elapsed-2.5
     const phase=t*6.04+.46*sin(t*3.55)+choice*.31
     const tap=ss(cos(phase),-.36,.99)*ss(t,-.08,.27)*(1-ss(elapsed,release-.4,release))
     const z=-.026+.014*sin(2.03*t+choice)-.006*cos(.91*t)
     const u=.202+.005*sin(1.21*t)+.006*cos(.85*t+choice)
     const yaw=-.648+.065*sin(t*2.23)-.283*tap,pitch=.239+.107*cos(1.91*t)-.13*tap
     axis.set(cos(pitch)*cos(yaw),cos(pitch)*sin(yaw),sin(pitch))
     const y=client.flank(u,z)*client.length+.00072+.0064*(1-tap)
     target.set((.5-u)*client.length,y,z*client.length).addScaledVector(axis,-length*.5)
     target.applyQuaternion(client.root.quaternion).add(client.position)
     axis.applyQuaternion(client.root.quaternion)
     way.lerp(target,weight)
     aim.lerp(axis,weight).normalize()
     peck=tap*weight
   }
   if(dt){
     const rate=1-Math.exp(-dt*8)
     const yaw=heading.x*aim.y-heading.y*aim.x
     turn=mix(turn,clamp(.36*yaw/dt,-1,1),rate)
     speed=mix(speed,min(2.6,position.distanceTo(way)/dt/length),rate)
   }
   position.copy(way);heading.copy(aim)
   root.rotation.set(0,-atan2(aim.z,hypot(aim.x,aim.y)),atan2(aim.y,aim.x))
   fish.state=fold>.97?'Resting in cover':shelter!==null?'Returning to cover':
     weight>.99?'Inspecting the gill cover':weight>0?(elapsed>=release?'Leaving the goatfish':'Approaching the goatfish'):'Roving over the sand'
   dirty=true
 }
 function prepare(frustum,macro){
   root.visible=!macro&&frustum.intersectsSphere(bounds)
   if(root.visible&&dirty){
     animate(age,speed,turn,peck,fold,weight)
     dirty=false
   }
 }
 function getFocus(part){
   return part==='face'?focus.copy(position).addScaledVector(heading,.031):position
 }
 update(0)
 return fish
}
