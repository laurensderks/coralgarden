/* Live Chromis school. Metres, seconds, Z up, local +X points through the nose.
   Each row is an initial position, length / 0.1 m and yaw from garden.py.
   Steering weights are illustration parameters, not measured biological constants. */
(function () {
  'use strict'
  // Fractions of the simulated light gradient, not clock times or measured
  // thresholds. Evening loss of feeding light precedes nocturnal emergence.
  // Stable individual offsets keep neighbours from all departing together.
  const phases={
    '01':[.34,.81],'02':[.32,.65],'03':[.24,.64],'04':[.48,.88],
    '07':[.29,.62],'08':[.32,.8],'09':[.25,.56],'10':[.18,.51],
    '11':[.37,.85],'13':[.62,.92],'14':[.27,.63],'17':[.36,.78],
    '18':[.19,.46],'19':[.32,.66],'21':[.35,.83],'22':[.53,.89],
    '23':[.44,.81],'26':[.25,.59],'27':[.17,.52],'28':[.29,.56],
    '29':[.34,.77],'30':[.06,.65],'32':[.35,.93],'33':[.56,.88],
    '34':[.59,.85],'35':[.49,.74],'40':[.29,.69],'48':[.29,.78],
    '50':[.21,.63],'51':[.31,.62],'52':[.28,.66],'56':[.32,.76],
    '59':[.14,.53],'60':[.69,.94]
  }
  window.reefRhythm=function(school,id,phase=0){
    const range=phases[id]
    if(!range||!school.dark)return 0
    const x=Math.max(0,Math.min(1,(school.dark-range[0]+.051*Math.sin(phase))/(range[1]-range[0])))
    return x*x*(3-2*x)
  }
  // Limit curvature from the displacement after drift, contact corrections
  // and terrain constraints. Fin movement against a current earns no yaw.
  window.reefTurnLimit=function(f,dt,rate,length){
    const p=f.p||f.position
    const last=f.lastCentre??=p.clone()
    const travelled=Math.hypot(p.x-last.x,p.y-last.y)/length
    f.worldSpeed=last.distanceTo(p)/(length*dt)
    last.copy(p)
    const radius=f.turnRadius??(f.dir?.55:f.id==='10'||f.id==='19'||f.id==='27'?.46:.36)
    const brake=f.id==='27' ? .065 : f.turnRadius ? .038 : .008
    return Math.min(rate,Math.max(0,travelled/dt-brake)/radius)
  }
  // Angular momentum belongs to the animal, independent of the camera. Ease
  // into steering and brake *before* the chosen bearing. Budget yaw and pitch
  // together so a diving turn cannot spend the allowance twice. Values below
  // are tuning parameters for the simulation, not measured species traits.
  window.reefSwimTurn=function(f,dt,goal,rate,length,low,high){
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
    const limit=reefTurnLimit(f,dt,rate,length)
    const response=!f.d?7.6*f.response:f.id==='02'?13:f.id==='18'?12:9
    const active=goal.lengthSq()>1e-7
    const tx=active?clamp(turn*response,limit):0,ty=active?clamp((target-pitch)*response,Math.min(rate,.32+2.45*f.worldSpeed)):0
    // Even in moving water, a fish almost stationary against its home
    // should ease its nose down by sculling rather than snapping upright.
    const weight=Math.min(1,Math.min(rate,.24+3.24*f.worldSpeed)/Math.max(.0001,Math.hypot(tx,ty)))
    const dx=tx*weight-old,dy=ty*weight-incline
    const acceleration=f.id==='02'?49:f.id==='18'?47:rate>5?37:24
    const gain=Math.min(1-Math.exp(-dt*response*2.5),dt*acceleration/Math.max(.0001,Math.hypot(dx,dy)))
    // The last stroke into a feeding stop can lose speed very quickly.
    // Brake the heading smoothly over the last few degrees of that turn.
    f.yawSpeed=clamp(old+dx*gain,f.turnRadius?Math.max(limit,Math.abs(old)-dt*39):limit)
    const nod=.24+2.35*f.worldSpeed
    f.pitchSpeed=clamp(incline+dy*gain,f.turnRadius?Math.max(nod,Math.abs(incline)-dt*39):nod)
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
    if(!weight){f.trimming=false;return}
    arcTarget.copy(facing).normalize()
    const yaw=Math.atan2(f.d.y,f.d.x)
    const diff=Math.atan2(arcTarget.y,arcTarget.x)-yaw
    const angle=Math.atan2(Math.sin(diff),Math.cos(diff))
    // Finish alignment with a lateral fin stroke, then coast back to
    // the requested contact point. A fixed offset alone has a second
    // equilibrium where a fish stops a few mm short of its food.
    const error=Math.abs(angle)
    const contact=f.site||f.spot||f.socket||f.mode==='forage'||f.mode==='approach'
    if(contact&&error>(f.id==='09'?.034:.021)){
      if(weight>.67||f.trimming&&weight>.14){
        f.trimming=true
        const stroke=length*Math.min(.16,.49*error)*Math.sign(angle)
        const forward=length*Math.min(.15,error*error*.15)
        aim.x=f.p.x+Math.cos(yaw)*forward-Math.sin(yaw)*stroke
        aim.y=f.p.y+Math.sin(yaw)*forward+Math.cos(yaw)*stroke
        return
      }
    }
    f.trimming=false
    if(!contact)
      aim.addScaledVector(arcTarget.sub(f.d),-.24*length*weight)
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
    // Find a separate patch beside a branching head for each puller.
    // Search around the flanks below the crown. Keep the whole body
    // outside the collision envelope and away from reserved neighbours.
    function chooseShelter(f){
      let best=Infinity,choice
      for(const [x,y,z,a,b,c] of obstacles.slice(0,11)){
        if(Math.hypot(f.refuge.x-x,f.refuge.y-y)>.83)continue
        for(let j=0;j<24;j++)for(const h of [.08,.43,.69]){
          const u=j*Math.PI/12,k=Math.sqrt(1-h*h)
          const spot=new V(x+(a+f.radius+.01)*k*Math.cos(u),y+(b+f.radius+.01)*k*Math.sin(u),z+(c+f.radius+.01)*h)
          if(spot.z<.055||fish.some(o=>o.shelterSpot&&spot.distanceTo(o.shelterSpot)<f.radius+o.radius+.027))continue
          const cost=spot.distanceTo(f.refuge)+h*.068
          if(cost>=best)continue
          if(obstacles.some(([x,y,z,a,b,c])=>Math.hypot((spot.x-x)/(a+f.radius),(spot.y-y)/(b+f.radius),(spot.z-z)/(c+f.radius))<1))continue
          best=cost;choice=spot
        }
      }
      return choice||f.refuge.clone().add(new V(0,0,-.14))
    }
    const school = {fish, food, step, current, flowX:-.082, appetite:1, catches:0, disturbance:new V(2,2,2)}
    // The larger garden has more feeding grounds than the introductory dive.
    // Plankton drifts through each patch even when nobody is feeding there.
    const banks=[],shoals=[],homes=new Map()
    let releasedUntil=0
    function replenish(p,initial=false){
      const bank=homes.get(p)
      if(!bank)return p.set(school.flowX>0?-.599:.599,1.45*random()-.45,.085+.485*random())
      const x=initial?random()*2-1:school.flowX>0?-.99:.99
      return p.set(bank.x+x*.28,bank.y+(random()-.5)*.34,bank.z+(random()-.5)*.216)
    }
    school.openGarden=(perch,neighbours)=>{
      school.neighbours=neighbours
      school.replenish=replenish
      // Borrow part of the ambient cloud for the observation. No new
      // particles or guaranteed catches when the control is used repeatedly.
      school.releasePlankton=f=>{
        const bank=f.mouth.clone()
        const upstream=school.flowX>0?-1:1
        releasedUntil=seconds+3.6
        for(let i=0;i<16;i++){
          const p=food[i]
          homes.set(p,bank)
          p.set(bank.x+upstream*(.036+random()*.114),bank.y+(random()-.5)*.109,bank.z+(random()-.4)*.085)
        }
      }
      banks.push(new V(-.82,.13,.42),new V(-.42,1.17,.53),new V(.29,1.23,.49),
        new V(.69,.53,.42),new V(.28,-.57,.35),new V(-.51,-.49,.37))
      for(let i=0;i<4;i++){
        const pod={next:2+i*3.3,bank:null}
        shoals.push(pod)
        for(let j=0;j<5;j++){
          const f=fish[i*5+j]
          f.pod=pod
          f.lane=new V(.115*Math.sin(2.4*j),.108*Math.cos(2.4*j),.036*(j%3-1))
        }
      }
      // The cauliflower colony sits beyond the original particle volume.
      const terrace=perch.clone().add(new V(0,-.064,.106))
      for(const bank of [...banks,terrace]){
        for(let i=0;i<(bank===terrace?56:22);i++){
          const p=new V()
          homes.set(p,bank)
          food.push(replenish(p,true))
        }
      }
    }
    function range(dt){
      if(releasedUntil&&seconds>=releasedUntil){
        releasedUntil=0
        for(let i=0;i<16;i++){
          homes.delete(food[i])
          replenish(food[i])
        }
      }
      for(const pod of shoals){
        // Finish the opening pass first. At dusk give up the patch and
        // return to individual refuges. Stagger departures again at dawn.
        if(arrival||school.dark>.29||!(school.appetite>0)){
          pod.bank=null
          continue
        }
        pod.next-=dt
        if(pod.next>0)continue
        if(pod.bank){
          pod.last=pod.bank
          pod.bank=null
          pod.next=8+random()*6
        }else{
          const choices=banks.filter(b=>b!==pod.last&&!shoals.some(other=>other.bank===b))
          pod.bank=choices[Math.floor(random()*choices.length)]
          pod.next=14+random()*6
        }
      }
    }
    // A one-off feeding excursion above the front coral heads. Relative to
    // the reef, never the moving viewer. The normal steering, current,
    // collision and mouth-contact solvers remain in charge of every fish.
    const opening=school.opening=!!window.reefStream?.tour&&!matchMedia('(prefers-reduced-motion: reduce)').matches
    let arrival=opening?1:0
    if(opening)for(const f of fish){
      f.steering.set(.068,0,0)
      f.velocity.copy(f.steering)
      f.heading.set(1,0,0)
      f.mouth.copy(f.position).addScaledVector(f.heading,.05*f.scale)
    }
    function forage(f,d){
      const i=f.id,group=i<3?0:i<7?1:i<12?2:3
      const t=seconds-[.8,4.2,7.8,10.5][group]-.72*(.5+.5*Math.sin(i*5.1))
      const smooth=THREE.MathUtils.smoothstep
      const go=smooth(t,0,1.35),back=smooth(t,4.5,7.9)
      const reach=go*(1-back)
      // Wait near shelter with a small fin correction against the flow.
      // Each loose group rises and spreads, then follows the current home.
      offset.copy(f.refuge).sub(f.position)
      offset.x+=reach*(.11*Math.sin(1.93*i+t*.64)+.04)
      offset.y-=reach*[.92,.77,.54,.24][group]
      offset.z+=reach*(.17+.064*Math.sin(i*4.2))
      offset.multiplyScalar(1.52).clampLength(0,.205).addScaledVector(f.attention,.18)
      d.lerp(offset,arrival*(1-back))
    }
    const offset=new V(), lead=new V(), normal=new V(), direction=new V(), drift=new V()
    // Shared Eulerian velocity field for both swimmers and suspended food.
    function current(p,out) {
      return out.set((flowGoal===school.flowX?stream:school.flowX)+.013*Math.sin(7*p.y+4*p.z+seconds*.83),
        .009+.012*Math.sin(8*p.x-5*p.z-seconds*.69),.008*Math.sin(5*p.y+6*p.x+seconds*.93))
    }
    // Tangent-plane distance to an ellipsoid bounds clearance conservatively
    // along its surface normal. Use it both for lookahead and for final contact.
    function avoid(p,f,project) {
      const margin = f.radius+(project?0:.035-.028*f.shelter)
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
      const bank=f.pod?.bank
      d.subVectors(bank||f.refuge,p)
      if(bank){
        d.add(f.lane)
        d.z+=.11*sat((Math.hypot(d.x,d.y)-.15)*2)
      }
      d.set(.87*d.x,1.12*d.y,1.55*d.z).clampLength(0,.16)
      f.decision-=dt
      if(f.decision<=0) {
        f.decision=.22+random()*.57
        f.interest.set((random()-.5)*.17,(random()-.5)*.115,(random()-.5)*.076)
      }
      f.attention.lerp(f.interest,dt*3.7)
      const rest=f.shelter=reefRhythm(school,'03',f.id*2.39)
      d.addScaledVector(f.attention,1-.93*rest)
      if(arrival>0)forage(f,d)
      // Return to the individual refuge and shelter lower beside the branches.
      if(rest){
        f.shelterSpot??=chooseShelter(f)
        d.lerp(offset.subVectors(f.shelterSpot,p).multiplyScalar(2.6).clampLength(0,.21),rest)
        const lee=1-sat((p.distanceTo(f.shelterSpot)-.035)/.14)
        f.water.multiplyScalar(1-.77*lee*rest)
      }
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
      if(school.neighbours)for(const o of school.neighbours){
        if(!o.length||o.loaded===false||o.id==='59')continue
        const distance=offset.subVectors(p,o.position).length()
        const margin=f.radius+.38*o.length
        if(distance<margin+.065)d.addScaledVector(offset,.32*sat((margin+.065-distance)/.065)/Math.max(distance,.001))
      }
      if (f.notice>0) {
        d.multiplyScalar(1-.75*f.notice)
        d.addScaledVector(offset.subVectors(p,school.disturbance).normalize(),.24*f.notice)
        d.addScaledVector(offset.subVectors(f.refuge,p).normalize(),.085*f.notice)
      }
      f.cooldown=Math.max(0,f.cooldown-dt)
      f.pursuit=0
      if (rest<.54 && school.appetite>0 && !f.cooldown && f.notice<.1) {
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
      if(f.pod){
        // A following current adds to ground speed, particularly for the
        // smallest pullers. Coast with it before the school overshoots.
        f.velocity.add(f.water).clampLength(0,3.74*length).sub(f.water)
        f.speed=f.velocity.length()
      }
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
      f.state=f.shelter>=.54?'Sheltering beside the branches':f.alert>=.1?'Darting back to cover':
        f.bite>0?'Taking plankton':f.pursuit?'Tracking a drifting speck':
        f.pod?.bank?'Foraging with the group':'Holding near the coral'
      if(f.shelter>=.54 || !(school.appetite>0) || f.cooldown>0 || f.alert>=.1) return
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
      f.state='Taking plankton'
      f.bite=1
      f.cooldown=.55
      f.catches++
      school.catches++
    }
    function step(dt=1/60) {
      if(!(dt>0)) return
      seconds+=dt
      if(arrival&&(!school.opening||school.dark>.002||seconds>19))arrival=Math.max(0,arrival-dt*1.6)
      // A reversing water mass has momentum too. Food and all fish see the
      // same changing current, including on the first frame after reversal.
      flowGoal=school.flowX
      stream=stream==null?flowGoal:stream+(flowGoal-stream)*(1-Math.exp(-dt*4.3))
      if(shoals.length)range(dt)
      for(const f of fish) sense(f,dt)
      for(const f of fish) swim(f,dt)
      contacts()
      contacts()
      for(const p of food) {
        p.addScaledVector(current(p,drift),dt)
        const b=homes.get(p)
        if(b)p.set(wrap(p.x,b.x-.28,b.x+.28),wrap(p.y,b.y-.17,b.y+.17),wrap(p.z,b.z-.108,b.z+.108))
        else p.set(wrap(p.x,-.60,.60),wrap(p.y,-.45,1),wrap(p.z,.085,.57))
      }
      claimed.length=0
      for(const f of fish) feed(f,dt)
      for(const target of claimed)replenish(target)
    }
    return school
  }
})()
