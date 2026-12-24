/* Live Chromis school. Metres, seconds, Z up, local +X points through the nose.
   Each row is an initial position, length / 0.1 m and yaw from garden.py.
   Steering weights are illustration parameters, not measured biological constants. */
(function () {
  'use strict'
  // Share an angular budget based on travel over the reef in body lengths.
  // A small fin-assisted adjustment remains available at a feeding station.
  // These are animation parameters, not measured species turning limits.
  window.reefTurnLimit=function(f,dt,rate,length,water){
    const v=f.velocity
    // Chromis carries a water-relative velocity. Resident velocity already
    // includes drift. Use a mean of the two frames to keep a turning radius
    // while still letting an individual swim to hold position in a current.
    const sign=f.d?-1:1
    const other=Math.hypot(v.x+sign*water.x,v.y+sign*water.y,v.z+sign*water.z)
    const world=(f.d?v.length():other)/length
    const local=(f.d?other:v.length())/length
    f.turnTravel=Math.max(world,local)
    f.worldSpeed=world
    const travel=.65*world+.35*local
    if(f.id==='09'||f.id==='10'||f.id==='19')
      return dt*Math.min(rate,1.78*Math.max(0,(world+local)*.5-.02))
    return dt*Math.min(rate,.72+4.2*world,1.58*Math.max(0,travel-.036))
  }
  // Angular momentum belongs to the animal, independent of the camera. Ease
  // into steering and brake *before* the chosen bearing. Budget yaw and pitch
  // together so a diving turn cannot spend the allowance twice. Values below
  // are tuning parameters for the simulation, not measured species traits.
  window.reefSwimTurn=function(f,dt,goal,rate,length,low,high,water){
    const d=f.d||f.heading
    const yaw=Math.atan2(d.y,d.x), pitch=Math.asin(Math.max(-1,Math.min(1,d.z)))
    const lateral=Math.hypot(goal.x,goal.y)
    const angle=lateral>1e-6?Math.atan2(goal.y,goal.x)-yaw:0
    const target=Math.max(low,Math.min(high,Math.atan2(goal.z,lateral)))
    let turn=Math.atan2(Math.sin(angle),Math.cos(angle))
    // When food is directly behind a turning fish, small fluctuations in
    // position must not flip the chosen side of a U-turn each frame.
    const old=f.yawSpeed||0, incline=f.pitchSpeed||0
    if(Math.abs(turn)>2.78&&Math.abs(old)>.45&&old*turn<0)turn-=Math.sign(turn)*2*Math.PI
    const limit=reefTurnLimit(f,1,rate,length,water)
    const response=!f.d?7.6*f.response:f.id==='02'?13:f.id==='18'?12:9
    const active=goal.lengthSq()>1e-7
    const tx=active?clamp(turn*response,limit):0,ty=active?clamp((target-pitch)*response,Math.min(rate,.48+2.2*limit)):0
    // Even in moving water, a fish almost stationary against its home
    // should ease its nose down by sculling rather than snapping upright.
    const weight=Math.min(1,Math.min(rate,.24+3.24*f.worldSpeed)/Math.max(.0001,Math.hypot(tx,ty)))
    const dx=tx*weight-old,dy=ty*weight-incline
    const acceleration=f.id==='02'?49:f.id==='18'?47:rate>5?37:24
    const gain=Math.min(1-Math.exp(-dt*response*2.5),dt*acceleration/Math.max(.0001,Math.hypot(dx,dy)))
    f.yawSpeed=old+dx*gain
    if(f.turnTravel<(f.id==='10'?.096:.066))f.yawSpeed=0
    f.pitchSpeed=incline+dy*gain
    f.yaw=yaw+f.yawSpeed*dt
    // Limit the request, but allow a little inertial overshoot. A second
    // hard clamp at the requested pitch would stop the head in one tick.
    f.pitch=Math.max(-1.32,Math.min(1.32,pitch+f.pitchSpeed*dt))
    d.set(Math.cos(f.yaw)*Math.cos(f.pitch),Math.sin(f.yaw)*Math.cos(f.pitch),Math.sin(f.pitch))
    f.turn+=(clamp(f.yawSpeed/rate,1)-f.turn)*(1-Math.exp(-dt*10))
  }
  // Sculling can hold a station or edge backwards, but the paired fins
  // cannot impart the full swimming speed perpendicular to the body.
  window.reefScull=function(v,d,length,slip,reverse){
    const forward=v.dot(d)
    v.addScaledVector(d,-forward).clampLength(0,length*slip)
     .addScaledVector(d,Math.max(-length*reverse,forward))
  }
  // Turn around a point behind the centre, then let the real centre arrive
  // at its contact point as the head lines up. No precomputed path.
  const arcTarget=new THREE.Vector3()
  window.reefTurnArc=function(f,aim,facing,length){
    if(facing.lengthSq()<1e-10)return
    const weight=Math.max(0,1-aim.distanceTo(f.p)/(.55*length))
    if(weight)aim.addScaledVector(arcTarget.copy(facing).normalize().sub(f.d),-.24*length*weight)
  }
  const starts = [
    [.036,-.306,.283,.981,-.17],[-.130,-.157,.333,.86,-.3],
    [.255,-.036,.345,.75,.06],[.145,-.093,.161,.74,-.57],
    [-.236,.016,.337,.73,-.51],[.017,.079,.393,.76,-.47],
    [-.224,.086,.418,.7,-.13],[.288,.164,.259,.70,.57],
    [.128,.198,.416,.68,-.79],[-.333,.177,.346,.68,.26],
    [-.308,.277,.279,.62,-.17],[-.082,.376,.435,.7,.69],
    [-.45,.452,.455,.65,-.19],[-.282,.499,.446,.56,-.24],
    [-.336,.564,.349,.57,.85],[-.084,.654,.385,.6,-.17],
    [-.066,.693,.43,.56,-.31],[-.207,.763,.39,.64,.11],
    [.477,.83,.19,.53,.45],[.267,.796,.456,.6,.15]
  ]
  const sat = x => Math.max(0,Math.min(1,x))
  const clamp = (x,v) => Math.max(-v,Math.min(v,x))
  const wrap = (x,lo,hi) => x < lo ? x+(hi-lo) : x > hi ? x-(hi-lo) : x

  window.makeSchool = function makeSchool(obstacles = [],variant=0) {
    const V = THREE.Vector3
    let seed = (385^variant)>>>0, seconds = 0, stream, flowGoal
    function random() {
      seed = (Math.imul(seed,1664525)+1013904223) >>> 0
      return seed / 4294967296
    }
    const fish = starts.map(([x,y,z,scale,yaw],id) => {
      const position = new V(x,y,z), heading = new V(Math.cos(yaw),Math.sin(yaw),0)
      return { id, position, heading, scale, speed:.083, turn:0, bite:0, alert:0,
        catches:0, mouth:position.clone().addScaledVector(heading,.05*scale),
        refuge:position.clone(), radius:.051*scale, yaw, pitch:0,
        velocity:heading.clone().multiplyScalar(.083), steering:heading.clone().multiplyScalar(.083), water:new V(), desired:new V(),
        attention:new V(), interest:new V(), notice:0, cooldown:0, pursuit:0,
        decision:random()*.32, response:.82+.36*random() }
    })
    const food = Array.from({length:340},()=>new V(1.2*random()-.6,1.45*random()-.45,.085+.485*random()))
    food.push(new V(.22,-.278,.301),new V(.395,-.296,.282),new V(.31,-.154,.344),new V(.08,-.148,.317))
    const claimed=[]
    const school = {fish, food, step, current, flowX:-.082, appetite:1, catches:0, disturbance:new V(2,2,2)}
    const offset=new V(), lead=new V(), normal=new V(), direction=new V(), drift=new V()
    // Shared Eulerian velocity field for both swimmers and suspended food.
    function current(p,out) {
      return out.set((flowGoal===school.flowX?stream:school.flowX)+.013*Math.sin(7*p.y+4*p.z+seconds*.83),
        .009+.012*Math.sin(8*p.x-5*p.z-seconds*.69),.008*Math.sin(5*p.y+6*p.x+seconds*.93))
    }
    // Tangent-plane distance to an ellipsoid bounds clearance conservatively
    // along its surface normal. Use it both for lookahead and for final contact.
    function avoid(p,f,project) {
      const margin = f.radius+(project?0:.035)
      for (const rock of obstacles) {
        const x=p.x-rock[0], y=p.y-rock[1], z=p.z-rock[2]
        const a=rock[3], b=rock[4], c=rock[5]
        if (Math.abs(x)>a+margin || Math.abs(y)>b+margin || Math.abs(z)>c+margin) continue
        normal.set(x/(a*a),y/(b*b),z/(c*c))
        const norm=normal.length(), r=Math.sqrt(x*normal.x+y*normal.y+z*normal.z)
        const gap = norm>1e-9 ? r*(r-1)/norm : -c
        if (gap >= margin) continue
        if (norm>1e-9) normal.multiplyScalar(1/norm)
        else normal.set(0,0,1)
        if (project) p.addScaledVector(normal,margin-gap)
        else f.desired.addScaledVector(normal,.31*sat((margin-gap)/.04))
      }
    }
    function sense(f,dt) {
      const p=f.position, d=f.desired, h=f.heading
      current(p,f.water)
      // A restoring force around habitat, with independent, persistent exploration.
      d.subVectors(f.refuge,p)
      d.set(.87*d.x,1.12*d.y,1.55*d.z).clampLength(0,.16)
      f.decision-=dt
      if(f.decision<=0) {
        f.decision=.22+random()*.57
        f.interest.set((random()-.5)*.17,(random()-.5)*.115,(random()-.5)*.076)
      }
      f.attention.lerp(f.interest,dt*3.7)
      d.add(f.attention)
      offset.subVectors(p,school.disturbance)
      f.notice=Math.max(0,f.alert-.76*dt,sat((.25-offset.length())/.13))
      let nearest=.30, neighbour=null
      for (const o of fish) if (o!==f) {
        const distance=offset.subVectors(p,o.position).length()
        if(distance>.30) continue
        if(distance<nearest){nearest=distance;neighbour=o}
        const space=f.radius+o.radius
        const strength=sat((space+.045-distance)/.045)
        d.addScaledVector(offset,.26*strength*strength/Math.max(.00001,distance))
        f.notice=Math.max(f.notice,.78*o.alert*sat((.20-distance)/.11))
      }
      if (neighbour) {
        d.addScaledVector(offset.subVectors(neighbour.velocity,f.velocity),.29*sat((.235-nearest)/.16))
        d.addScaledVector(offset.subVectors(neighbour.position,p),.035*sat((nearest-.14)/.15)/Math.max(.001,nearest))
      }
      if (f.notice>0) {
        d.multiplyScalar(1-.75*f.notice)
        d.addScaledVector(offset.subVectors(p,school.disturbance).normalize(),.24*f.notice)
        d.addScaledVector(offset.subVectors(f.refuge,p).normalize(),.085*f.notice)
      }
      f.cooldown=Math.max(0,f.cooldown-dt)
      f.pursuit=0
      if (school.appetite>0 && !f.cooldown && f.notice<.1) {
        let choice=null, score=.101
        for (const particle of food) {
          const d2=offset.subVectors(particle,f.mouth).lengthSq()
          if(d2>.0102) continue
          const dist=Math.sqrt(d2), ahead=h.dot(offset)
          if (ahead<-.12*dist) continue
          const cost=dist+.30*(dist-ahead)
          if(cost<score){score=cost;choice=particle}
        }
        if(choice) {
          f.pursuit=sat(school.appetite*(.11-score)/.09)
          d.addScaledVector(direction.subVectors(choice,f.mouth).normalize(),.18*f.pursuit)
        }
      }
      lead.copy(p).addScaledVector(f.velocity,.15).addScaledVector(f.water,.15)
      avoid(lead,f,false)
      d.sub(f.water).clampLength(0,.35)
    }
    function swim(f,dt) {
      f.alert=f.notice
      const v=f.steering, h=f.heading
      v.lerp(f.desired,sat(dt*f.response*(6.1+8*f.pursuit+10*f.alert)))
      reefSwimTurn(f,dt,v,5.2+2.3*f.alert,.1*f.scale,-.92,.92,f.water)
      // A change in flow turns the body before it can generate full thrust in
      // the new direction. Preserve steering intent even at a complete reversal.
      const length=.1*f.scale
      f.velocity.copy(v).clampLength(0,length*(3.15+1.05*f.alert))
      reefScull(f.velocity,h,length,.58+.15*f.alert,.36)
      f.speed=f.velocity.length()
      f.position.addScaledVector(f.velocity,dt).addScaledVector(f.water,dt)
    }
    function contacts() {
      for(let i=0;i<fish.length;i++) {
        const f=fish[i]
        for(let j=0;j<i;j++) {
          const o=fish[j], gap=f.radius+o.radius
          const distance=offset.subVectors(f.position,o.position).length()
          if(distance>=gap) continue
          if(distance<1e-8) offset.set(1,0,0)
          else offset.multiplyScalar(1/distance)
          f.position.addScaledVector(offset,(gap-distance)*.5)
          o.position.addScaledVector(offset,(distance-gap)*.5)
        }
      }
      for(const f of fish) avoid(f.position,f,true)
    }
    function feed(f,dt) {
      f.mouth.copy(f.position).addScaledVector(f.heading,.05*f.scale)
      f.bite=Math.max(0,f.bite-dt*7.5)
      if(!(school.appetite>0) || f.cooldown>0 || f.alert>=.1) return
      let target=null, nearest=(.0065*f.scale)**2
      for(const particle of food) {
        const d2=offset.subVectors(particle,f.mouth).lengthSq()
        if(d2<nearest && offset.dot(f.heading)>=-.0015*f.scale && !claimed.includes(particle)) {
          nearest=d2
          target=particle
        }
      }
      if(!target) return
      // One accepted contact drives jaw motion, recovery, count and depletion.
      // Replenish at the inflow only after every fish has checked its mouth.
      claimed.push(target)
      f.bite=1
      f.cooldown=.55
      f.catches++
      school.catches++
    }
    function step(dt=1/60) {
      if(!(dt>0)) return
      seconds+=dt
      // A reversing water mass has momentum too. Food and all fish see the
      // same changing current, including on the first frame after reversal.
      flowGoal=school.flowX
      stream=stream==null?flowGoal:stream+(flowGoal-stream)*(1-Math.exp(-dt*4.3))
      for(const f of fish) sense(f,dt)
      for(const f of fish) swim(f,dt)
      contacts()
      contacts()
      for(const p of food) {
        p.addScaledVector(current(p,drift),dt)
        p.set(wrap(p.x,-.60,.60),wrap(p.y,-.45,1),wrap(p.z,.085,.57))
      }
      claimed.length=0
      for(const f of fish) feed(f,dt)
      for(const target of claimed)
        target.set(school.flowX>0?-.599:.599,1.45*random()-.45,.085+.485*random())
    }
    return school
  }
})()
