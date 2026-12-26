/* Diver position and point of view are independent of the school state.
   All lengths are in metres. The water surface lies above +Z. */
window.createDiver=function(camera,school,obstacles,notify){
  const V=THREE.Vector3, clamp=THREE.MathUtils.clamp
  const garden=school.sand&&new URLSearchParams(location.search).has('garden')
  // The full dive includes a southern patch of open sand for the ray's
  // gliding turns. Keep the compact garden and station bounds elsewhere.
  const south=school.sand?-3.2:-1.55,east=school.sand?5.25:2.5
  // Look down across the main coral beds from the top of the swimming range.
  const start=garden?new V(-.21,-2.65,1.12):school.sand?new V(-1.51,-1.38,.315):school.station?new V(1.31,-.956,.347):new V(0,-1.015,.278), up=new V(0,0,1)
  const initialYaw=garden?.16:0, initialPitch=garden?-.352:school.sand?-.27:-.03
  const position=camera.position, velocity=new V(), move=new V(), direction=new V()
  const gaze=new V(),destination=new V(),delta=new V(),old=new V(),normal=new V()
  const current=new V(),buoy=new V(),carry=new V()
  const lensLag=new V(),subjectStep=new V()
  let riseSpeed=0
  let elapsed=0,sweep=0,sense=1,arc=0,heave=0,surge=0,clearance=0,resume=0
  const keys=new Set()
  let perch=null,opening=-1.14,tiltUp=.79
  let fixed=null,near=.117,far=.71
  let yaw=initialYaw,pitch=initialPitch,orbit=0,elevation=.18,range=.235,zoom=0,manual=false,sideTravel=0
  const wrap=a=>Math.atan2(Math.sin(a),Math.cos(a))
  camera.up.copy(up)
  position.copy(start)
  const ctrl={keys,focusDistance:0,subjectSize:0,mode:'swim',index:-1,reduced:false,home,swim,drift,follow,detail,observe,look,dolly,scroll,stopScroll,step,
    get schoolView(){return special&&part==='school'},
    get tablePatch(){return !!fixed?.macro&&range<.068},
    get observationMesh(){return fixed?.mesh},
    get lensSpan(){return special&&school.fish[ctrl.index]?.id==='40'?(part==='above'?1.25:part==='whole'?.74:.155):ctrl.subjectSize}}
  let part='whole',special=false
  const oldNear=camera.near
  function home(){
    swim()
    yaw=initialYaw; pitch=initialPitch
    position.copy(start)
    keys.clear()
    aimCamera()
    notify(garden?'Back at the coral garden':school.sand?'Back over the sand':school.station?'Back at the cleaning station':'Back at the coral garden')
  }
  function swim(){
    if(fixed?.mesh?.userData.pocket)fixed.mesh.userData.pocket.visible=true
    if(special){
      camera.near=oldNear;camera.updateProjectionMatrix()
      special=false
    }
    if(ctrl.mode==='observe'&&camera.zoom!==1){camera.zoom=1;camera.updateProjectionMatrix()}
    ctrl.mode='swim';ctrl.index=-1;fixed=null;ctrl.subjectSize=0
    elapsed=sweep=arc=heave=surge=clearance=hidden=resume=0
    lensLag.set(0,0,0);riseSpeed=0
    velocity.set(0,0,0)
    stopScroll()
  }
  function drift(){swim();ctrl.mode='drift'}
  function follow(index,overview=false){
    swim()
    ctrl.mode='follow';ctrl.index=index
    const f=school.fish[index]
    gaze.copy(f.position)
    if(Number(f.id)>=50||f.id==='48'||f.id==='40'){
      special=true
      detail(overview&&f.id==='59'?'school':'whole')
      return
    }
    if(+f.id>=11)ctrl.subjectSize=f.length
    orbit=Math.atan2(position.y-gaze.y,position.x-gaze.x)
    // Look over neighbours during a close pass or cleaning interaction.
    const group=['07','14','18'].includes(f.id)
    elevation=+f.id>=28?f.id==='30'?.615:.58:['26','27'].includes(f.id)?.62:f.id==='19'?.46:group?.48:.26
    // Leave enough room for the glidergoby's snout as it tips down to sift.
    range=f.length?f.length*(f.id==='19'?2.34:f.id==='28'?2.51:2.15):clamp(f.scale*.252,.172,.29)
    near=f.length?Math.max(.037,f.length*.91):.117;far=Math.max(.71,range*2)
    // Approach on the current side of the animal. Once underway the diver
    // keeps their momentum, even when a fish suddenly doubles back.
    const bearing=Math.atan2(f.heading.y,f.heading.x)
    sense=wrap(orbit-bearing)>0?1:-1
    if(f.id==='02'){chooseGap(f);elevation=tiltUp;orbit=opening}
    buoy.copy(position)
    manual=false
  }
  function detail(which){
    if(fixed?.mesh?.userData.pocket){
      const reef=which==='reef',m=fixed.mesh,s=m.userData.size
      m.userData.pocket.visible=reef
      fixed.position=m.userData.focus.clone()
      if(reef)fixed.position.z=m.position.z+.054
      orbit=-Math.PI*.5+(reef?.02:-.36)
      elevation=reef?1.22:.49
      near=s*.77;range=s*(reef?1.78:1.86);far=s*3.6
      stopScroll()
      return
    }
    if(fixed?.cauliflower){
      const patch=which==='polyps',gap=which==='shelter'
      fixed.position=patch?fixed.patch:gap?fixed.entrance:fixed.centre
      fixed.macro=patch
      orbit=-Math.PI*.5+(patch?.26:gap?-.19:0)
      elevation=patch?.63:gap?.2:.46
      near=patch?.015:fixed.size*.64
      far=patch?.25:fixed.size*2.7
      range=patch?.029:fixed.size*(gap?1.44:1.81)
      ctrl.subjectSize=patch?.043:fixed.size
      stopScroll()
      return
    }
    if(fixed?.table){
      const patch=which==='polyps',under=which==='below'
      fixed.position=patch?fixed.patch:fixed.centre
      fixed.macro=patch
      orbit=-Math.PI*.5+(under?.147:0)
      elevation=patch?.98:under?-.58:1.13
      const s=fixed.size
      near=patch?.018:s*.14
      far=patch?.28:s*2.7
      range=patch?.045:under?s*1.05:s*1.81
      ctrl.subjectSize=patch?.051:s
      stopScroll()
      return
    }
    if(!special)return
    const f=school.fish[ctrl.index], turtle=f.id==='50'||f.id==='48'||f.id==='56'
    part=which
    const bearing=Math.atan2(f.heading.y,f.heading.x)
    orbit=turtle?bearing+(part==='face'?.32:1.03):-1.92
    elevation=turtle?(part==='face'?.10:.36):.10
    range=f.length*(turtle?(part==='whole'?1.03:.29):part==='whole'?1.71:part==='face'?.52:.48)
    if(f.id==='56'){range=f.length*(part==='whole'?1.29:.62);elevation=part==='whole'?.56:.41;orbit=bearing+1.44}
    if(f.id==='48'){range=f.length*(part==='whole'?.91:.37);orbit=bearing+1.29}
    if(f.id==='40'){
      range=f.length*({whole:1.23,skin:.49,arms:.58,above:2.45}[part]||1.17)
      orbit=part==='above'?-1.57:bearing+1.28
      elevation=part==='above'?1.23:part==='skin'?.33:.51
    }
    near=f.length*(turtle?.17:.22)
    far=f.length*4.2
    ctrl.subjectSize=f.length*(part==='whole'?1:turtle?.52:.4)
    if(f.id==='59'){
      const group=part==='school'
      orbit=group?-1.46:bearing+1.42
      elevation=group?.43:.22
      range=group?1.28:f.length*1.48
      near=group?.76:f.length*.69
      far=group?2.45:f.length*4.2
      ctrl.subjectSize=group?1.45:f.length
      camera.near=oldNear
    }
    else camera.near=turtle?oldNear:f.id==='51'?.00010:.00035
    camera.updateProjectionMatrix()
    manual=false;resume=0;arc=0;sweep=0;elapsed=0
  }
  // Score lines of sight to the fish's eye, shoulder and tail against the
  // mapped colony. Re-evaluate on a new perch, never move the fish to match.
  function chooseGap(f){
    perch=f.spot
    const source=f.spot?.point||f.position,heading=f.spot?.d||f.heading
    const look=new V(),v=new V(),to=new V()
    let best=-Infinity
    for(const bearing of [-1.45,-.85,-2.13,-.24,-2.72,.37,-3.31]){
      for(const alt of [.55,.82,1.08,1.22]){
        look.set(Math.cos(alt)*Math.cos(bearing),Math.cos(alt)*Math.sin(bearing),Math.sin(alt))
        let score=1-Math.abs(look.dot(heading))*.8-.18*alt
        for(const at of [-.009,0,.009]){
          to.copy(source).addScaledVector(heading,at*f.scale)
          let distance=.013**2
          for(const vertex of f.shelter||[]){
            v.subVectors(vertex,to)
            const t=v.dot(look)
            if(t<.0025||t>.093)continue
            distance=Math.min(distance,v.addScaledVector(look,-t).lengthSq())
          }
          score+=(at>0?2:1)*Math.min(1,Math.sqrt(distance)/.008)
        }
        if(score>best){best=score;opening=bearing;tiltUp=alt}
      }
    }
  }
  function observe(m){
    swim();ctrl.mode='observe'
    const s=m.userData.size,id=m.userData.reefId
    if(m.userData.bed!=null||+id>=11||['04','05','06','08','station','sand'].includes(id))ctrl.subjectSize=s
    fixed={position:m.userData.focus,heading:new V(1,0,0),scale:0,table:id==='11',cauliflower:id==='12'&&m.userData.bed==null,mesh:m}
    if(fixed.cauliflower){
      const source=window.reefMasters?.['12'],base=window.reefMeshes?.['12']
      const p=source?.macroPoint&&base?
        source.macroPoint.map((v,i)=>v+base.lo[i]-source.low[i]):[0,-.045,.143]
      fixed.patch=m.localToWorld(new V(...p))
      fixed.centre=fixed.position
      fixed.entrance=fixed.centre.clone().add(new V(0,-.044,.073))
      fixed.size=s
    }
    if(fixed.table){
      fixed.centre=fixed.position
      // Concentration of extended polyps on the outward rim of this
      // particular Blender colony, relative to its side attachment.
      const source=window.reefMasters?.['11'],base=window.reefMeshes?.['11']
      const patch=source?.macroPoint&&base?
        source.macroPoint.map((v,i)=>v+base.lo[i]-source.low[i]):[-.00563,-.34636,.06383]
      fixed.patch=m.localToWorld(new V(...patch))
      fixed.size=s
    }
    gaze.copy(fixed.position)
    near=Math.max(.026,s*.14);far=Math.max(.45,s*2.7)
    if(fixed.cauliflower)near=s*.64
    range=Math.max(id==='15'?.051:id==='13'?.062:.07,s*(id==='20'?1.94:id==='13'?2.09:id==='16'?1.62:['21','22','24','25'].includes(id)?2.09:1.81))
    orbit=id==='station'?-1.67:id==='13'?-1.39:-Math.PI*.5
    elevation=({'04':.51,'05':.54,'06':.57,'08':1.1,'11':1.13,'13':.91,'15':.39,'16':.43,'17':.46,'20':.8,'21':.62,'22':.92,'23':1.04,'24':.56,'25':.42,'sand':.64})[id]||.46
    if(m.userData.bed!=null){
      range=s*(id==='01'||id==='21'?2.36:2.03);elevation=.65;near=s*.18;far=s*3.6
      if([3,4,5,7].includes(m.userData.bed)){orbit=1.57;elevation=1.04}
    }
    if(id==='58'){elevation=s>.4?1.13:.49;range=s*1.60;near=.067;far=2.2}
    if(m.userData.satellite){
      if(m.userData.lensPoint){
        fixed.position=m.userData.lensPoint.clone()
        gaze.copy(fixed.position)
      }
      ctrl.subjectSize=s
      orbit=Math.atan2(camera.position.y-gaze.y,camera.position.x-gaze.x)
      range=s*(m.userData.lensPoint ? .76 : 1.36);near=s*.26;far=s*3.4;elevation=.58
    }
    if(id==='08')detail('shell')
    manual=true
  }
  function look(dx,dy){
    if(ctrl.mode==='follow'||fixed){
      orbit+=dx; elevation=clamp(elevation+dy,-.7,1.22); manual=true
      resume=1.65;sweep=0
      if(!fixed&&school.fish[ctrl.index].id==='02'){opening=orbit;tiltUp=elevation}
    }else{
      yaw=wrap(yaw+dx)
      pitch=clamp(pitch-dy,-1.35,1.22)
    }
  }
  function dolly(factor){
    if(ctrl.mode==='follow'||fixed){
      range=clamp(range+factor,near,far)
      if(!fixed){manual=true;resume=1.65;sweep=0}
    }
    else zoom=clamp(zoom-factor,-.45,.45)
  }
  function stopScroll(){sideTravel=zoom=0}
  function scroll(horizontal,vertical){
    const gain=ctrl.reduced?.58:1
    sideTravel=clamp(sideTravel+horizontal*gain,-.24,.24)
    dolly(vertical*gain*(special?range*4:1))
  }
  // Conservative ellipsoid contact. Short substeps prevent a fast dolly crossing a ledge.
  function legal(p){
    for(let pass=0;pass<3;pass++){
      let active=false
      for(const item of obstacles){
        const [x,y,z,w,d,h]=item, a=w+.039,b=d+.039,c=h+.039
        const i=p.x-x,j=p.y-y,k=p.z-z
        if(Math.abs(i)>a||Math.abs(j)>b||Math.abs(k)>c)continue
        const rr=(i/a)**2+(j/b)**2+(k/c)**2
        if(rr>=1)continue
        normal.set(i/(a*a),j/(b*b),k/(c*c))
        if(rr<.000001){p.z=z+c;continue}
        p.addScaledVector(normal,(1-Math.sqrt(rr))*Math.sqrt(rr)/normal.lengthSq()+.00001)
        active=true
      }
      if(!active)break
    }
    for(const f of school.fish){
      const desired=f.length?.018+f.length*.46:.029+.05*f.scale
      // Prefer generous room for the target camera, but don't let two
      // passing neighbours shove the moving lens back and forth between
      // their overlapping safety margins. Keep the near plane outside both.
      const gap=p===position&&ctrl.mode==='follow'
        ?Math.min(desired,.5*(f.length||.1*f.scale)+camera.near+.005):desired
      if(p.distanceToSquared(f.position)<gap*gap){
        normal.subVectors(p,f.position).normalize()
        p.copy(f.position).addScaledVector(normal,gap)
      }
    }
    const shellView=ctrl.mode==='observe'&&fixed?.mesh?.userData.reefId==='08'
    p.x=clamp(p.x,-2.5,east);p.y=clamp(p.y,south,2.45);p.z=clamp(p.z,shellView?reefSandHeight(p.x,p.y)+.015:-.18,1.12)
    return p
  }
  function slide(to){
    delta.subVectors(to,position)
    const n=Math.max(1,Math.ceil(delta.length()/.015))
    delta.divideScalar(n)
    for(let i=0;i<n;i++){position.add(delta);legal(position)}
  }
  function clearLine(a,b){
    for(const item of obstacles){
      const [x,y,z,w,d,h]=item
      const ix=(a.x-x)/w,iy=(a.y-y)/d,iz=(a.z-z)/h
      const dx=(b.x-a.x)/w,dy=(b.y-a.y)/d,dz=(b.z-a.z)/h
      const t=clamp(-(ix*dx+iy*dy+iz*dz)/(dx*dx+dy*dy+dz*dz+.00001),0,1)
      if((ix+dx*t)**2+(iy+dy*t)**2+(iz+dz*t)**2<1.04)return false
    }
    return true
  }
  const side=new V(), sight=new V(), obstacle=new V(), crossing=new V()
  function freeView(from,eye,followed){
    sight.subVectors(eye,from)
    const d2=sight.lengthSq()
    if(d2<1e-8)return true
    for(const o of school.fish){
      if(o===followed)continue
      const reach=(o.length||o.scale*.10)
      obstacle.subVectors(o.position,from)
      // See approaching neighbours before they pass between the diver and
      // the subject. The school velocities are relative to the local water.
      if(o.velocity&&followed.velocity){
        crossing.subVectors(o.velocity,followed.velocity)
        if(o.water)crossing.add(o.water)
        if(followed.water)crossing.sub(followed.water)
        const depth=obstacle.dot(sight)/d2
        const t=clamp((depth*crossing.dot(sight)-obstacle.dot(crossing))/
          Math.max(1e-7,crossing.lengthSq()-crossing.dot(sight)**2/d2),0,.43)
        obstacle.addScaledVector(crossing,t)
      }
      const u=obstacle.dot(sight)/d2
      if(u<=.07)continue
      // An approaching body can miss the centre line but still touch the
      // lens. Leave extra swimming room at the camera end of the segment.
      const size=followed.length||.1*followed.scale
      const viewMargin=.32*reach+.04*size
      const lensMargin=.036+.52*Math.min(reach,size*1.25)
      const margin=viewMargin+Math.max(0,lensMargin-viewMargin)*clamp((u-.58)*3.5,0,1)
      if(obstacle.addScaledVector(sight,-Math.min(1,u)).lengthSq()<margin*margin)return false
    }
    return true
  }
  function viewpoint(angle,height,radius){
    return destination.set(Math.cos(angle)*Math.cos(height),Math.sin(angle)*Math.cos(height),Math.sin(height)).multiplyScalar(radius).add(gaze)
  }
  // A neighbouring soft coral can fill the entire lens on a side orbit.
  // Raise the orbit only where the sightline crosses a neighbouring crown.
  // The outer face towards open water stays free to dive under the plate.
  function tableAltitude(angle,alt,dist){
    const dx=Math.cos(angle),dy=Math.sin(angle)
    let lift=alt
    for(const [x,y,z,w,d,h] of obstacles){
      const u=x-gaze.x,v=y-gaze.y
      const along=u*dx+v*dy,r=Math.max(w,d)+.045
      if(along<r||along>dist+r||z+h<gaze.z-.065)continue
      const across=Math.abs(u*dy-v*dx)
      if(across>=r)continue
      const reach=Math.sqrt(r*r-across*across)
      if(along-reach>dist)continue
      const safe=Math.atan2(z+h+.065-gaze.z,Math.max(.08,along-.54*reach))
      const weight=taper((r-across)/.058)*taper((dist+reach-along)/.09)
      lift=Math.max(lift,alt+(safe-alt)*weight)
    }
    return lift
    function taper(x){const t=clamp(x,0,1);return t*t*(3-2*t)}
  }
  let hidden=0
  // Tiny residents have real-world millimetre-scale hosts. Give their
  // inspection camera the clearance of a macro lens instead of a diver.
  function trackResident(f,dt,advance,paused){
    const turtle=f.id==='50'||f.id==='48'||f.id==='56'
    const point=part==='whole'?f.position:f.getFocus?.(part)||f.position
    if(advance)dolly(-advance*dt*range*1.35)
    if(!paused&&!ctrl.reduced){
      elapsed+=dt
      resume=Math.max(0,resume-dt)
      if(!resume)manual=false
    }
    const fusilier=f.id==='59'
    if(!manual&&(turtle||(f.id==='40'&&part!=='above'&&!ctrl.reduced)||(fusilier&&part==='whole'))){
      const bearing=Math.atan2(f.heading.y,f.heading.x)+(fusilier?1.42:f.id==='40'?1.28:f.id==='56'?1.44:f.id==='48'?1.29:part==='face'?.32:1.03)
      orbit=wrap(orbit+clamp(wrap(bearing-orbit),-1.6,1.6)*(1-Math.exp(-dt*(f.id==='40'?4.5:2.1))))
    }
    const turn=manual||ctrl.reduced?0:Math.sin(elapsed*.41)*(turtle?.19:.12)
    arc+=(turn-arc)*(1-Math.exp(-dt*2))
    carry.subVectors(point,gaze).clampLength(0,fusilier?dt*.94:f.length*dt*2)
    gaze.copy(point)
    const dist=range/(2*Math.tan(camera.fov*Math.PI/360))*Math.max(1,(fusilier||turtle?1.20:f.id==='40'?1.18:.70)/camera.aspect)
    const lift=manual||ctrl.reduced?0:.028*Math.sin(elapsed*.71)
    // Stay submerged. Tilt the sightline towards the surface along a
    // constant-radius arc, so a high angle doesn't squash the framing.
    const waterLine=f.surfaceZ??1.86
    const ceiling=fusilier?waterLine-.11:turtle?waterLine-(part==='whole'?.29:.075):Infinity
    const upper=Math.asin(clamp((ceiling-gaze.z)/dist,-1,1))
    viewpoint(orbit+arc,Math.min(upper,clamp(elevation+lift,-.75,1.25)),dist)
    destination.z=Math.max(-.21,destination.z)
    const blend=1-Math.exp(-dt*(ctrl.reduced?18:turtle?6:9))
    position.add(carry).lerp(destination,blend)
    if(turtle)position.z=Math.min(waterLine-.055,position.z)
    ctrl.focusDistance=position.distanceTo(gaze)
    direction.subVectors(gaze,position).normalize()
    const aim=Math.atan2(direction.x,direction.y),tilt=Math.asin(clamp(direction.z,-1,1))
    yaw=wrap(yaw+wrap(aim-yaw)*(1-Math.exp(-dt*44)))
    pitch=clamp(pitch+(tilt-pitch)*(1-Math.exp(-dt*44)),-1.50,1.50)
  }
  function track(dt,advance,strafe,lift,paused){
    const f=fixed||school.fish[ctrl.index]
    if(strafe||lift)look(strafe*dt*1.4,lift*dt)
    if(special)return trackResident(f,dt,advance,paused)
    if(advance)dolly(-advance*dt*.16)
    // Share part of the subject's displacement immediately. The rest reaches
    // the diver through the damped glide, so quick darts do not whip the view.
    subjectStep.subVectors(f.position,gaze)
    carry.copy(subjectStep).multiplyScalar(.55).clampLength(0,.22*dt)
    gaze.copy(f.position)
    const sheltered=f.id==='02'
    // Resume from the student's chosen angle, without seeking the old course.
    if(manual&&!fixed&&!paused&&!ctrl.reduced){
      resume=Math.max(0,resume-dt)
      if(!resume)manual=false
    }
    if(!fixed&&!manual&&!paused&&!ctrl.reduced){
      elapsed+=dt
      if(sheltered){
        // A small inspection arc keeps the lens in the selected coral gap.
        if(perch!==f.spot)chooseGap(f)
        orbit+=clamp(wrap(opening-orbit),-.55,.55)*dt
        elevation+=(tiltUp-elevation)*(1-Math.exp(-dt*2))
        arc=.065*Math.sin(.46*elapsed)
      }else{
        school.current(gaze,current)
        const cross=current.y*Math.cos(orbit)-current.x*Math.sin(orbit)
        const pace=clamp(.052/Math.max(.1,range),.10,.21)
        const drift=sense*pace*(1+.13*Math.sin(.54*elapsed))+clamp(cross*.37,-.04,.04)
        sweep+=(drift-sweep)*(1-Math.exp(-dt*1.4))
        orbit=wrap(orbit+sweep*dt)
      }
      // Slow buoyancy corrections, measured relative to the observation range.
      heave=(sheltered?.012:.037)*Math.sin(.89*elapsed)
      surge=(sheltered?.011:.027)*Math.sin(.56*elapsed)
    }
    const aspect=fixed?.mesh?.userData.pocket ? .49 : fixed ? .58 : .9
    const dist=range*(1+surge)*(camera.aspect<aspect?Math.min(1.9,aspect/camera.aspect):1)
    const angle=orbit+arc,requested=clamp(elevation+heave,-.7,1.22)
    const alt=fixed?.macro?Math.max(.44,requested):fixed?.table||fixed?.cauliflower?tableAltitude(angle,requested,dist):requested
    // Preflight the next half second of the arc to start lifting before a ledge.
    const ahead=!fixed&&!manual&&!sheltered&&!paused&&!ctrl.reduced&&
      !clearLine(gaze,viewpoint(angle+sweep*.55,alt,dist))
    viewpoint(angle,alt,dist)
    let rise=0
    if(!fixed&&!sheltered&&(ahead||!clearLine(gaze,destination)||!manual&&!freeView(gaze,destination,f))){
      for(const trial of [.48,.74,1.05,1.24]){
        if(trial<=alt)continue
        rise=trial-alt
        viewpoint(angle,trial,dist)
        if(clearLine(gaze,destination)&&freeView(gaze,destination,f))break
      }
    }
    if(!fixed){
      // A passing fish must not throw the camera to a new elevation in one tick.
      // Ease the vertical speed into and out of an obstruction. A fin that
      // crosses the sightline for one frame should barely affect the lens.
      // A dense school can have several neighbours cross in succession.
      // Limit the response to fish while preserving early lift over rock.
      const schooling=typeof f.id==='number'
      const liftSpeed=clamp((rise-clearance)*4,schooling?-.22:-.27,ahead?.72:schooling?.30:.42)
      riseSpeed+=(liftSpeed-riseSpeed)*(1-Math.exp(-dt*(ahead?14:8)))
      clearance=clamp(clearance+riseSpeed*dt,0,1.24)
      viewpoint(angle,Math.min(1.24,alt+clearance),dist)
    }
    legal(destination)
    if(!fixed){
      buoy.add(carry).lerp(destination,1-Math.exp(-dt*(ctrl.reduced?26:10)))
      destination.copy(buoy)
    }
    const blend=1-Math.exp(-dt*(ctrl.reduced?18:fixed?7:11))
    destination.lerpVectors(position,destination,blend)
    if(!fixed)destination.addScaledVector(carry,1-blend)
    // A small change of perch can switch the nearest legal point from one
    // side of a colony to the other. Ease around the branch after acquisition.
    if(sheltered&&!manual&&!ctrl.reduced&&elapsed>1.2){
      const pace=.039+Math.max(0,position.distanceTo(gaze)-dist*2.4)*4
      delta.subVectors(destination,position).clampLength(0,pace*dt)
      // At macro range a puller can fill the gap in a few ticks. Allow an
      // extra margin where there is room to move around the colony.
      const cushion=clamp(dist-.041,.028,.055)
      for(const o of school.fish){
        if(typeof o.id!=='number')continue
        normal.subVectors(position,o.position)
        const space=.029+.05*o.scale+cushion-normal.length()
        if(space>0)delta.addScaledVector(normal.normalize(),Math.min(.095,space*4)*dt)
      }
      destination.copy(position).add(delta)
    }
    slide(destination)
    if(fixed){
      const closer=clamp(position.distanceTo(gaze)/dist,1,fixed.macro?2.4:4.4)
      const z=camera.zoom+(closer-camera.zoom)*(1-Math.exp(-dt*10))
      if(Math.abs(z-camera.zoom)>.0001){camera.zoom=z;camera.updateProjectionMatrix()}
    }
    ctrl.focusDistance=position.distanceTo(gaze)
    const ok=fixed||f.id==='02'||clearLine(gaze,position)
    if(!ok&&hidden<.8&&hidden+dt>=.8)notify('Behind the reef · still following the same fish')
    hidden=ok?0:hidden+dt
    direction.subVectors(gaze,position)
    // An exactly locked centre can make a swimming turn read as a pivot.
    // Let the subject cross a little of the image before the diver catches
    // up. Integrate world displacement, never heading, so a resting animal
    // stays centred and a small fin or eye movement cannot steer the camera.
    if(!fixed&&dt>0){
      const lag=sheltered?.043:.085
      const decay=Math.exp(-dt/lag)
      lensLag.multiplyScalar(decay)
      if(!manual&&!paused&&!ctrl.reduced)
        lensLag.addScaledVector(subjectStep,-(1-decay)*lag/dt)
      // Constrain the offset at close range and on narrow devices. The
      // subject stays within the central 10% of the shorter dimension.
      const frame=Math.min(1,camera.aspect)*Math.tan(camera.fov*Math.PI/360)
      lensLag.clampLength(0,ctrl.focusDistance*frame*.092)
      direction.add(lensLag)
    }
    direction.normalize()
    const aim=Math.atan2(direction.x,direction.y),tilt=Math.asin(clamp(direction.z,-1,1))
    const smooth=1-Math.exp(-dt*(fixed?(ctrl.reduced?35:21):55))
    yaw=wrap(yaw+wrap(aim-yaw)*smooth)
    pitch=clamp(pitch+(tilt-pitch)*smooth,-1.45,1.45)
  }
  function key(...options){return Number(options.some(k=>keys.has(k)))}
  function step(dt,paused){
    const forward=key('KeyW','ArrowUp')-key('KeyS','ArrowDown')
    const sideways=key('KeyD','ArrowRight')-key('KeyA','ArrowLeft')
    const lift=key('KeyE')-key('KeyQ')
    const dx=key('KeyL')-key('KeyJ'),dy=key('KeyK')-key('KeyI')
    if(dx||dy)look(dx*dt*1.35,dy*dt)
    const sideStep=sideTravel*(1-Math.exp(-14*dt))
    sideTravel-=sideStep
    if(ctrl.mode==='follow'||fixed){
      if(Math.abs(sideStep)>1e-6)look(sideStep*4.6,0)
      track(dt,forward,sideways,lift,paused)
    }
    else{
      direction.set(Math.sin(yaw)*Math.cos(pitch),Math.cos(yaw)*Math.cos(pitch),Math.sin(pitch))
      move.set(Math.cos(yaw)*sideways,-Math.sin(yaw)*sideways,lift).addScaledVector(direction,forward)
      move.clampLength(0,1).multiplyScalar(key('ShiftLeft','ShiftRight')?.20:.385)
      if(ctrl.mode==='drift'&&!paused){
        const water=school.current(position,side)
        move.addScaledVector(water,ctrl.reduced?.4:.84)
      }
      velocity.lerp(move,ctrl.reduced?1:1-Math.exp(-10*dt))
      const travel=zoom*(1-Math.exp(-11*dt))
      zoom-=travel
      destination.copy(position).addScaledVector(velocity,dt).addScaledVector(direction,travel)
      destination.x+=sideStep*Math.cos(yaw)
      destination.y-=sideStep*Math.sin(yaw)
      slide(destination)
    }
    aimCamera()
  }
  function aimCamera(){
    direction.set(Math.sin(yaw)*Math.cos(pitch),Math.cos(yaw)*Math.cos(pitch),Math.sin(pitch))
    camera.lookAt(old.copy(position).add(direction))
    camera.updateMatrixWorld()
  }
  step(0,false)
  return ctrl
}
