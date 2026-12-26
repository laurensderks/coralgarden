/* Yellowtail fusiliers. Positions in metres, time in seconds.
   A moving feeding ground guides the school. Each fish steers, samples
   the current, avoids obstacles and takes its own mouthfuls at 60 Hz.
   Spacing, alert distances and circuit timing are illustrative. */
window.makeFusiliers=function(T,reef,school,garden,seed){
  const V=(...a)=>new T.Vector3(...a), {clamp,smoothstep}=T.MathUtils
  let state=(seed^0xefe57)>>>0
  function random(){state=(Math.imul(state,1664525)+1013904223)>>>0;return state/4294967296}
  const shark=garden.allFish.find(f=>f.id==='48'),turtle=garden.allFish.find(f=>f.id==='50')
  const route=new T.CatmullRomCurve3([
    V(.93,-.31,.57),V(.04,.018,.53),V(-.93,.79,.38),V(-1.63,1.78,.60),
    V(-2.0,.67,.64),V(-1.91,-.87,.59),V(-1.25,-1.89,.75),V(-.06,-1.72,.81),
    V(1.41,-2.04,.62),V(3.24,-2.43,.51),V(4.70,-1.61,.60),V(4.81,.36,.45),
    V(4.03,1.78,.58),V(2.84,1.87,.58),V(2.04,.40,.31),V(1.49,-.22,.49)
  ],true)
  // Sample once at roughly 2 cm intervals. Offsets along the arc propagate
  // the turn from the front to the back, even across the end of the circuit.
  const n=1024
  route.arcLengthDivisions=n
  const distances=route.getLengths(n),length=route.getLength(),path=route.getSpacedPoints(n)
  function sample(s,out){
    const u=((s/length)%1+1)%1*n,i=Math.floor(u)
    return out.lerpVectors(path[i],path[i+1],u-i)
  }
  // Fork upstream of the two projecting crowns. Lanes overlap again
  // downstream. The obstacle solver still handles other colonies and rocks.
  const forks=[distances[2*n/16],distances[14*n/16]]
  const obstacles=reef.obstacles.filter(b=>b[2]+b[5]>.045)
  const centre=V(),axis=V(),front=V(),edge=V(),offset=V(),normal=V(),flow=V(),lead=V(),avoid=V()
  const escape=V(),sharkPoint=V(),shellPoint=V(),groupShift=V()
  let travel=0,clock=0,alarm=0,split=0,catches=0,nextBloom=8
  const fish=Array.from({length:30},(_,i)=>{
    const row=(i*7)%30
    const lane=((row%5)-2)*.12+(random()-.5)*.084
    const along=(2.5-Math.floor(row/5))*.215+(random()-.5)*.13
    const height=(((i*11)%7)-3)*.036+(random()-.5)*.04
    const size=.144+random()*.041
    return {id:'59',number:i+1,centre,length:size,scale:size/.1,lane,along,height,
      side:lane<0?-1:1,phase:random()*6.28,beat:random()*6.28,
      position:V(),heading:V(),velocity:V(),desired:V(),water:V(),target:V(),
      turn:0,bank:0,speed:.40,response:.84+.28*random(),bite:0,cooldown:0,catches:0,
      state:'Cruising in midwater',getFocus(part){return part==='school'?centre:this.position}}
  })
  function formation(f,advance){
    const s=(travel+f.along*(1-.34*alarm)+advance+length)%length
    let fork=0
    for(const crossing of forks){
      const delta=Math.abs(s-crossing)
      const distance=Math.min(delta,length-delta)
      fork=Math.max(fork,1-smoothstep(distance,.19,1.19))
    }
    // If escaping over the crest, keep the school together above the coral.
    fork*=1-smoothstep(groupShift.z,.10,.28)
    split=Math.max(split,fork)
    const pulse=clock*.82+f.phase
    const width=1-.48*alarm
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
  function sense(f){
    const p=f.position,d=f.desired,h=f.heading
    school.current(p,f.water)
    formation(f,.18)
    // A heading correction, not a translation of a rigid formation.
    d.subVectors(f.target,p).multiplyScalar(2.18).addScaledVector(edge,.035)
    d.addScaledVector(f.water,-.74)
    const forward=lead.copy(h).multiplyScalar(.13).add(p)
    avoid.set(0,0,0)
    let nearby=0
    for(const o of fish){
      if(o===f)continue
      const dist=offset.subVectors(p,o.position).length()
      if(dist>.38)continue
      const spacing=.46*(f.length+o.length)+.025-.035*alarm
      if(dist<spacing)d.addScaledVector(offset,3.6*(spacing-dist)/Math.max(.001,dist))
      avoid.add(o.heading)
      nearby++
    }
    if(nearby)d.lerp(avoid.multiplyScalar(.42/nearby),.15+.07*alarm)
    // Pursue particles in front of the head. Abort the feeding run when
    // the shark comes close or a crown divides the school.
    let prey=null,range=.27
    if(f.cooldown<=0&&alarm<.42&&f.fork<.42&&school.appetite>0){
      for(const particle of food){
        if(particle.life<=0)continue
        const dist=offset.subVectors(particle.p,p).length()
        if(dist<range&&offset.dot(h)>.77*dist){range=dist;prey=particle}
      }
    }
    if(prey){
      offset.subVectors(prey.p,p).normalize().multiplyScalar(.37)
      d.lerp(offset,.58)
    }
    if(shark?.loaded&&predator(p)<.68)nearBody(f,sharkPoint,.255)
    if(turtle)nearBody(f,shell(p),.41)
    // A low pass near the Chromis should leave them room above the reef.
    for(const o of school.fish)nearBody(f,o.position,.107)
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
    reefSwimTurn(f,dt,d,4.2,f.length,-.82,.82,f.water)
    const target=clamp(d.dot(h),.16,.61+alarm*.14)
    f.speed+=(target-f.speed)*(1-Math.exp(-dt*6))
    f.velocity.copy(h).multiplyScalar(f.speed)
    p.addScaledVector(f.velocity,dt).addScaledVector(f.water,dt)
    f.beat+=dt*(1.18+f.speed/f.length*.66+Math.abs(f.turn)*.91)*Math.PI*2
    f.bank+=(clamp(-f.yawSpeed*.19,-.55,.55)-f.bank)*(1-Math.exp(-dt*6))
    f.cooldown=Math.max(0,f.cooldown-dt)
    f.bite=Math.max(0,f.bite-6.5*dt)
    if(f.prey?.life>0&&offset.copy(p).addScaledVector(h,.49*f.length).distanceToSquared(f.prey.p)<.023**2){
      f.prey.life=0
      f.bite=1;f.cooldown=.26;f.catches++;catches++
    }
    f.state=alarm>.45?'Closing ranks near the shark':f.fork>.46?'Passing around coral':
      f.bite>0?'Taking plankton':f.prey?'Tracking plankton':f.water.dot(h)<-.04?'Swimming into the current':'Cruising in midwater'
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
    const speed=.39+.035*Math.sin(clock*.76)+.10*alarm+.62*axis.dot(flow)
    travel=(travel+speed*dt)%length
    if(clock>=nextBloom){bloom();nextBloom=clock+8+3*random()}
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
  return {fish,centre,food,step,feed:()=>bloom(true),get bites(){return catches},
    stats(){return {alarm,split,catches,travel,length,centre:centre.toArray()}}}
}
