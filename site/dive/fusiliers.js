/* Yellowtail fusiliers. Positions in metres, time in seconds.
   A moving feeding ground guides the school. Each fish steers, samples
   the current, avoids obstacles and takes its own mouthfuls at 60 Hz.
   Spacing, alert distances and circuit timing are illustrative. */
window.makeFusiliers=function(T,reef,school,garden,seed){
  const V=(...a)=>new T.Vector3(...a), {clamp,smoothstep}=T.MathUtils
  let state=(seed^0xefe57)>>>0
  function random(){state=(Math.imul(state,1664525)+1013904223)>>>0;return state/4294967296}
  const shark=garden.allFish.find(f=>f.id==='48'),turtle=garden.allFish.find(f=>f.id==='50')
  const grazers=garden.allFish.filter(f=>['09','10','26','27'].includes(f.id))
  const route=new T.CatmullRomCurve3([
    // Pass north of the resident pullers, above the outer coral heads.
    V(.84,.80,.63),V(-.14,1.15,.65),V(-.93,1.18,.58),V(-1.22,1.39,.55),
    V(-1.63,1.66,.62),V(-2.06,1.36,.64),V(-2.10,.67,.64),V(-1.91,-.87,.59),V(-1.25,-1.89,.75),V(-.06,-1.72,.81),
    V(1.41,-2.04,.62),V(3.24,-2.43,.51),V(4.70,-1.61,.60),V(4.81,.36,.45),
    V(4.03,1.78,.58),V(2.84,1.87,.58),V(2.04,.40,.31),V(1.49,-.22,.49)
  ],true)
  // Sample once at roughly 2 cm intervals. Offsets along the arc propagate
  // the turn from the front to the back, even across the end of the circuit.
  const n=route.points.length*64
  route.arcLengthDivisions=n
  const distances=route.getLengths(n),length=route.getLength(),path=route.getSpacedPoints(n)
  function sample(s,out){
    const u=((s/length)%1+1)%1*n,i=Math.floor(u)
    return out.lerpVectors(path[i],path[i+1],u-i)
  }
  // Fork upstream of the two projecting crowns. Lanes overlap again
  // downstream. The obstacle solver still handles other colonies and rocks.
  const forks=[distances[2*64],distances[n-2*64]].map(at=>({at,over:false}))
  const incoming=V(),outgoing=V()
  let bend=0
  const obstacles=reef.obstacles.filter(b=>b[2]+b[5]>.045)
  const centre=V(),axis=V(),front=V(),edge=V(),offset=V(),normal=V(),flow=V(),lead=V(),avoid=V()
  const escape=V(),sharkPoint=V(),shellPoint=V(),groupShift=V()
  // Start around the eastern bend for a daytime garden arrival. The school
  // swims into the vista at its normal pace after the smaller residents.
  let travel=school.opening?length-6.1:0,clock=0,alarm=0,split=0,catches=0,nextBloom=8
  const fish=Array.from({length:30},(_,i)=>{
    const row=(i*7)%30
    const lane=((row%5)-2)*.12+(random()-.5)*.084
    const along=(2.5-Math.floor(row/5))*.215+(random()-.5)*.13
    const height=(((i*11)%7)-3)*.036+(random()-.5)*.04
    const size=.144+random()*.041
    return {id:'59',number:i+1,centre,length:size,scale:size/.1,lane,along,height,
      side:lane<0?-1:1,phase:random()*6.28,beat:random()*6.28,
      position:V(),heading:V(),velocity:V(),desired:V(),steering:V(),drive:1,water:V(),target:V(),
      turn:0,bank:0,speed:.40,response:.84+.28*random(),bite:0,cooldown:0,catches:0,
      state:'Cruising in midwater',getFocus(part){return part==='school'?centre:this.position}}
  })
  function formation(f,advance){
    // Let neighbours trade places a little. Compress across the stream on
    // bends so inside fish can swim forward through the whole turn.
    const pulse=clock*(.67+.18*f.response)+f.phase
    const drift=.074*Math.sin(.78*pulse)+.034*Math.sin(clock*.53-f.phase)
    const s=(travel+(f.along+drift)*(1-.23*alarm-.16*bend)+advance+length)%length
    let fork=0
    for(const crossing of forks){
      if(crossing.over)continue
      const delta=Math.abs(s-crossing.at)
      const distance=Math.min(delta,length-delta)
      fork=Math.max(fork,1-smoothstep(distance,.19,1.19))
    }
    // If escaping over the crest, keep the school together above the coral.
    fork*=1-smoothstep(groupShift.z,.10,.28)
    split=Math.max(split,fork)
    const width=(1-.48*alarm)*(1-.45*bend)
    const across=(f.lane+.055*Math.sin(pulse))*width+f.side*fork*(.50-.47*Math.abs(f.lane))
    sample(s,f.target)
    sample(s+.09,edge).sub(f.target).normalize()
    f.target.x-=edge.y*across
    f.target.y+=edge.x*across
    f.target.z+=width*(f.height+.035*Math.sin(pulse*1.32))
    f.target.add(groupShift)
    f.fork=fork
  }
  for(const f of fish){
    formation(f,0)
    f.position.copy(f.target)
    f.heading.copy(edge)
    f.steering.copy(edge).multiplyScalar(f.speed)
    f.velocity.copy(f.heading).multiplyScalar(f.speed)
    centre.add(f.position)
  }
  centre.multiplyScalar(1/fish.length)
  // These particles occupy open water beyond the pullers' sheltered patch.
  // They are carried by exactly the same current as the plankton over coral.
  const food=Array.from({length:132},()=>({p:V(),life:0}))
  let cursor=0
  function bloom(manual=false){
    if(manual){
      // Keep the patch within reach when a feeding cue coincides with
      // a burst of escape swimming. The fish still prioritise the shark.
      sample(travel+.58+alarm*.98,front).addScaledVector(groupShift,.42)
    }else sample(travel+1.37,front)
    for(let i=0;i<66;i++){
      const particle=food[cursor++%food.length]
      const r=.48*Math.sqrt(random()),a=random()*Math.PI*2
      particle.p.set(front.x+r*Math.cos(a),front.y+r*Math.sin(a),
        Math.max(.32,front.z)+.32*(random()-.5))
      particle.life=6+random()*3
    }
  }
  bloom()
  // A dense patch occasionally brings the school nearly to a standstill.
  // Use a separate schedule so spontaneous stops vary between visits and
  // seeded recordings remain repeatable without changing the fish layout.
  let schedule=seed>>>0
  function chance(){
    if(seed==null)return Math.random()
    schedule=(Math.imul(schedule,22695477)+1)>>>0
    return schedule/4294967296
  }
  let nextStop=18+30*chance(),feeding=0,duration=0,hold=0,wave=0
  function scatter(){
    // Let drifting prey reach individual snouts. A speck is still only
    // taken if the animated mouth reaches it before another fish does.
    for(const f of fish){
      if(random()<.22)continue
      for(let j=0;j<2;j++){
        const q=food[cursor++%food.length]
        q.p.copy(f.position).addScaledVector(f.heading,f.length*(.79+.85*random()))
        q.p.x+=.092*(random()-.5)
        q.p.y+=.092*(random()-.5)
        q.p.z+=.11*(random()-.5)
        q.life=2.1+random()*1.8
      }
    }
  }
  function feedingStop(dt,threat){
    if(!feeding&&clock<nextStop)return
    const danger=threat>.08||alarm>.14||school.appetite<=0||
      shark?.loaded&&fish.some(f=>predator(f.position)<.86)
    if(!feeding){
      if(danger||split>.02||bend>.24||turtle&&centre.distanceTo(turtle.position)<1.4){
        nextStop=clock+3+chance()*5
        return
      }
      duration=2.8+chance()*1.2
      wave=0
    }
    feeding+=dt
    if(danger||feeding>=duration){
      feeding=hold=0
      nextStop=clock+55+55*chance()
      return
    }
    if(feeding>=.32+wave*1.02&&feeding<duration-.69){scatter();wave++}
    hold=smoothstep(feeding,0,.8)*smoothstep(duration-feeding,0,.86)
  }
  function predator(p){
    // Closest point along the moving shark's trunk, with a little lead
    // towards its snout. The reaction depends on proximity, not the clock.
    const d=offset.subVectors(p,shark.position).dot(shark.heading)
    sharkPoint.copy(shark.position).addScaledVector(shark.heading,clamp(d,-.58,.88))
    return p.distanceTo(sharkPoint)
  }
  function shell(p){
    const d=offset.subVectors(p,turtle.position).dot(turtle.heading)
    return shellPoint.copy(turtle.position).addScaledVector(turtle.heading,clamp(d,-.36,.42))
  }
  function nearBody(f,point,radius){
    const d=offset.subVectors(f.position,point).length()
    if(d<radius+.19)f.desired.addScaledVector(offset,(radius+.19-d)*3.2/Math.max(.001,d))
  }
  // Select the nearest margin when the school comes in. Retain it
  // until morning so the resting school cannot orbit a moving target.
  const margins=[V(-1.64,.17,.31),V(-.21,.54,.34),V(1.38,.06,.33),V(3.62,.08,.31)]
  let margin=null
  function roost(){
    if(!margin){
      margin=margins.reduce((best,v)=>v.distanceToSquared(centre)<best.distanceToSquared(centre)?v:best)
      for(const f of fish){
        f.bed=margin.clone().add(V(f.along*.91,f.lane*.85,f.height+.024*Math.sin(f.phase)))
      }
    }
  }
  function sense(f){
    const p=f.position,d=f.desired,h=f.heading
    school.current(p,f.water)
    const rest=f.shelter=reefRhythm(school,59,f.phase)
    const delay=.16-.22*f.along+.05*Math.sin(f.phase)
    const linger=feeding?smoothstep(feeding-delay,0,.62)*smoothstep(duration-feeding+delay,.24,.92):0
    f.linger=linger
    formation(f,.18-.13*linger)
    // A heading correction, not a translation of a rigid formation.
    d.subVectors(f.target,p).multiplyScalar(1.76).addScaledVector(edge,.103+.09*alarm)
    d.addScaledVector(f.water,-.74)
    // Small fin-driven corrections preserve spacing while the fish hover.
    d.lerp(offset.copy(h).multiplyScalar(.065).addScaledVector(f.water,-.72),.69*linger)
    if(rest)d.lerp(offset.subVectors(f.bed,p).multiplyScalar(1.67).clampLength(0,.34).sub(f.water),rest)
    const forward=lead.copy(h).multiplyScalar(.13).add(p)
    avoid.set(0,0,0)
    let nearby=0
    for(const o of fish){
      if(o===f)continue
      const dist=offset.subVectors(p,o.position).length()
      if(dist>.43)continue
      const spacing=.46*(f.length+o.length)+.025-.035*alarm
      if(dist<spacing)d.addScaledVector(offset,3.6*(spacing-dist)/Math.max(.001,dist))
      const weight=(1-dist/.43)*(offset.dot(h)<0?1:.42)
      avoid.addScaledVector(o.heading,weight)
      nearby+=weight
    }
    if(nearby)d.lerp(avoid.multiplyScalar((.42-.34*linger)/nearby),(.23+.10*alarm)*(1-rest))
    // Pursue particles in front of the head. Abort the feeding run when
    // the shark comes close or a crown divides the school.
    let prey=null,range=.27
    if(rest<.35&&f.cooldown<=0&&alarm<.42&&f.fork<.42&&school.appetite>0){
      for(const particle of food){
        if(particle.life<=0)continue
        const dist=offset.subVectors(particle.p,p).length()
        if(dist<range&&offset.dot(h)>.77*dist){range=dist;prey=particle}
      }
    }
    if(prey){
      offset.subVectors(prey.p,p).normalize().multiplyScalar(.37-.19*linger)
      d.lerp(offset,.58+.21*linger)
    }
    if(shark?.loaded){
      const gap=predator(forward)
      if(gap<.72)d.z+=.32*(1-smoothstep(gap,.29,.72))
      if(predator(p)<.68)nearBody(f,sharkPoint,.255)
    }
    if(turtle)nearBody(f,shell(p),.41)
    // A low pass near the Chromis should leave them room above the reef.
    for(const o of school.fish)nearBody(f,o.position,.107)
    for(const o of grazers)if(o.travelling)nearBody(f,o.position,.084+.38*o.length)
    for(const b of obstacles){
      const x=forward.x-b[0],y=forward.y-b[1],z=forward.z-b[2]
      const a=b[3]+.146,c=b[4]+.146,e=b[5]+.14
      if(Math.abs(x)>a||Math.abs(y)>c||Math.abs(z)>e)continue
      const r=Math.hypot(x/a,y/c,z/e)
      if(r<1)d.addScaledVector(normal.set(x/(a*a),y/(c*c),z/(e*e)).normalize(),(1-r)*1.48)
    }
    f.prey=prey
  }
  function swim(f,dt){
    const h=f.heading,p=f.position,d=f.desired
    const urgency=Math.max(alarm,Math.abs(f.turn),f.prey?.life>0?.7:0)
    f.steering.lerp(d,1-Math.exp(-dt*(10+11*urgency)*f.response))
    const settle=f.shelter*(1-smoothstep(f.bed?.distanceTo(p)||0,.045,.31))
    const aim=settle>.84?offset.copy(h).setZ(.008):f.steering
    reefSwimTurn(f,dt,aim,2.75+1.45*alarm,f.length,-.82,.82,f.water)
    // Cruise strokes trail off between efforts, except during evasive turns.
    const kick=.5+.5*Math.sin(clock*4.1*f.response+f.phase+.55*Math.sin(clock*1.8))
    f.drive=.36+.64*Math.max(urgency,smoothstep(kick,.04,.54))
    f.drive*=1-f.linger*(f.prey?.22:.61)
    const target=clamp(f.steering.dot(h)+.066*(f.drive-.8),.17-.155*f.linger,.61+alarm*.14)
    f.speed+=(target-f.speed)*(1-Math.exp(-dt*6))
    f.velocity.copy(h).multiplyScalar(f.speed)
    if(settle){
      f.velocity.lerp(f.steering,settle)
      f.drive*=1-.82*settle
    }
    p.addScaledVector(f.velocity,dt).addScaledVector(f.water,dt)
    f.beat+=dt*((.97+f.speed/f.length*.68+Math.abs(f.turn)*.78)*(.65+.35*f.drive))*Math.PI*2
    f.bank+=(clamp(-f.yawSpeed*.126,-.39,.39)-f.bank)*(1-Math.exp(-dt*6))
    f.cooldown=Math.max(0,f.cooldown-dt)
    f.bite=Math.max(0,f.bite-6.5*dt)
    if(f.prey?.life>0&&offset.copy(p).addScaledVector(h,.49*f.length).distanceToSquared(f.prey.p)<.023**2){
      f.prey.life=0
      f.bite=1;f.cooldown=.26;f.catches++;catches++
    }
    f.state=settle>.79?'Holding close to the reef':f.shelter>.44?'Returning to the reef':alarm>.45?'Closing ranks near the shark':f.fork>.46?'Passing around coral':
      f.bite>0?'Taking plankton':f.prey?'Tracking plankton':f.linger>.35?'Hovering to feed':f.water.dot(h)<-.04?'Swimming into the current':'Cruising in midwater'
  }
  function contacts(){
    // Longitudinal room for the tail, with closer lateral spacing.
    for(let i=0;i<fish.length;i++){
      const f=fish[i],p=f.position
      for(let j=0;j<i;j++){
        const other=fish[j],q=other.position
        const gap=offset.subVectors(p,q).length()
        if(gap>.19||gap<1e-7)continue
        offset.multiplyScalar(1/gap)
        const r=.5*(f.length+other.length)*(.37+.66*Math.max(Math.abs(offset.dot(f.heading)),Math.abs(offset.dot(other.heading)))**3)
        if(gap<r){p.addScaledVector(offset,(r-gap)*.5);q.addScaledVector(offset,(gap-r)*.5)}
      }
      if(shark?.loaded&&predator(p)<.235)p.copy(offset.subVectors(p,sharkPoint).setLength(.235)).add(sharkPoint)
      if(turtle&&p.distanceToSquared(shell(p))<.34**2)p.copy(offset.subVectors(p,shellPoint).setLength(.34)).add(shellPoint)
      for(const b of obstacles){
        const x=p.x-b[0],y=p.y-b[1],z=p.z-b[2]
        const a=b[3]+.094,c=b[4]+.094,e=b[5]+.084
        if(Math.abs(x)>a||Math.abs(y)>c||Math.abs(z)>e)continue
        const r=Math.hypot(x/a,y/c,z/e)
        if(r<1&&r>0)p.set(b[0]+x/r,b[1]+y/r,b[2]+z/r)
      }
    }
  }
  function step(dt){
    clock+=dt
    const rest=reefRhythm(school,59)
    if(school.dark>.085)roost()
    if(margin&&school.dark<.085){
      let best=Infinity
      path.forEach((v,i)=>{
        const d=v.distanceToSquared(centre)
        if(d<best){best=d;travel=i/n*length}
      })
      margin=null
    }
    sample(travel,front)
    sample(travel+.1,axis).sub(front).normalize()
    school.current(front,flow)
    const threat=shark?.loaded?1-smoothstep(predator(front),.42,1.42):0
    alarm+=(threat-alarm)*(1-Math.exp(-dt*(threat>alarm?5:1.75)))
    escape.set(0,0,0)
    if(threat){
      escape.subVectors(front,sharkPoint)
      escape.z=Math.max(.34,escape.z)
      escape.setLength(.435*threat)
    }
    groupShift.lerp(escape,1-Math.exp(-dt*3.6))
    // Commit to going over a crown for the whole pass if the shark
    // displaces the school upwards. Don't reopen a fork behind the fish.
    for(const crossing of forks){
      const dist=Math.abs(travel-crossing.at)
      if(Math.min(dist,length-dist)>2)crossing.over=false
      else if(groupShift.z>.105||threat>.52)crossing.over=true
    }
    sample(travel-.32,incoming).sub(front).normalize()
    sample(travel+.32,outgoing).sub(front).normalize()
    const curve=smoothstep(1+incoming.dot(outgoing),.025,.23)
    bend+=(curve-bend)*(1-Math.exp(-dt*3.5))
    const speed=(.39+.035*Math.sin(clock*.76)+.10*alarm+.62*axis.dot(flow))*(1-rest)
    if(rest>.35)feeding=hold=0
    else feedingStop(dt,threat)
    travel=(travel+speed*(1-hold)*dt)%length
    if(rest<.35&&!feeding&&clock>=nextBloom){bloom();nextBloom=clock+8+3*random()}
    for(const particle of food)if(particle.life>0){
      particle.p.addScaledVector(school.current(particle.p,flow),dt)
      particle.life-=dt
    }
    split=0
    for(const f of fish)sense(f)
    for(const f of fish)swim(f,dt)
    contacts()
    centre.set(0,0,0)
    for(const f of fish)centre.add(f.position)
    centre.multiplyScalar(1/fish.length)
  }
  return {fish,centre,food,step,feed:()=>bloom(true),get bites(){return catches},get feeding(){return hold>.4},
    stats(){return {alarm,split,catches,travel,length,feeding:hold>.4,centre:centre.toArray()}}}
}
