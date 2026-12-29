/* Diver position and point of view are independent of the school state.
   All lengths are in metres. The water surface lies above +Z. */
window.createDiver=function(camera,school,obstacles,notify){
  const V=THREE.Vector3, clamp=THREE.MathUtils.clamp
  const garden=school.sand&&new URLSearchParams(location.search).has('garden')
  // The full dive includes a southern patch of open sand for the ray's
  // gliding turns. Keep the compact garden and station bounds elsewhere.
  const south=school.sand?-3.2:-1.55,east=school.sand?5.25:2.5,north=school.sand?3.3:2.45
  // Look just above the seagrass, between the Sargassum and the sponge.
  // Home shares this pose with the first frame of the full garden.
  const start=garden?new V(-.95,-1.925,-.092):school.sand?new V(-1.51,-1.38,.315):school.station?new V(1.31,-.956,.347):new V(0,-1.015,.278), up=new V(0,0,1)
  const initialYaw=garden?.664:0, initialPitch=garden?.107:school.sand?-.27:-.03
  const position=camera.position, velocity=new V(), move=new V(), direction=new V()
  const gaze=new V(),destination=new V(),delta=new V(),old=new V(),normal=new V()
  const current=new V(),buoy=new V(),carry=new V()
  const route=createFollowPath(camera,school.fish,obstacles,school.geometry),goal=new V()
  const lensLag=new V(),subjectStep=new V(),detailFocus=new V()
  let riseSpeed=0
  let elapsed=0,sweep=0,sense=1,arc=0,heave=0,surge=0,clearance=0,resume=0
  const keys=new Set()
  let perch=null,opening=-1.14,tiltUp=.79
  let fixed=null,near=.117,far=.71
  let mounted=false
  let yaw=initialYaw,pitch=initialPitch,orbit=0,elevation=.18,range=.235,zoom=0,manual=false,sideTravel=0
  const wrap=a=>Math.atan2(Math.sin(a),Math.cos(a))
  camera.up.copy(up)
  position.copy(start)
  const ctrl={keys,focusDistance:0,subjectSize:0,mode:'swim',index:-1,reduced:false,home,place,swim,drift,follow,detail,observe,look,dolly,scroll,stopScroll,step,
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
    mounted=false
    route.reset()
    if(fixed?.mesh?.userData.pocket)fixed.mesh.userData.pocket.visible=true
    if(special||fixed?.hydroid){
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
  function place(p,target){
    swim();keys.clear()
    position.copy(p);mounted=true
    direction.subVectors(target,p).normalize()
    yaw=Math.atan2(direction.x,direction.y);pitch=Math.asin(direction.z)
    aimCamera()
  }
  function drift(){swim();ctrl.mode='drift'}
  function follow(index,overview=false){
    swim()
    ctrl.mode='follow';ctrl.index=index
    const f=school.fish[index]
    gaze.copy(f.position)
    if(f.id==='19'||f.id==='36'&&!f.juvenile||Number(f.id)>=50||f.id==='48'||f.id==='40'){
      special=true
      detail(overview&&f.id==='59'?'school':'whole')
      return
    }
    if(+f.id>=11)ctrl.subjectSize=f.length
    orbit=Math.atan2(position.y-gaze.y,position.x-gaze.x)
    // Look over neighbours during a close pass or cleaning interaction.
    const group=['07','14','18'].includes(f.id)
    elevation=+f.id>=28?f.id==='30'?.615:.58:['26','27'].includes(f.id)?.62:group?.48:.26
    // Leave enough room for the glidergoby's snout as it tips down to sift.
    range=f.length?f.length*(f.id==='28'?2.51:2.15):clamp(f.scale*.252,.172,.29)
    if(f.juvenile){orbit=-Math.PI*.5;elevation=.58;range=3.47*f.length;ctrl.subjectSize=f.length}
    near=f.length?Math.max(.037,f.length*.91):.117;far=Math.max(.71,range*2)
    // Approach on the current side of the animal. Once underway the diver
    // keeps their momentum, even when a fish suddenly doubles back.
    const bearing=Math.atan2(f.heading.y,f.heading.x)
    sense=wrap(orbit-bearing)>0?1:-1
    if(f.id==='02'){chooseGap(f);elevation=tiltUp;orbit=opening}
    if(f.id==='28'&&f.inlet){orbit=burrowView(f);elevation=.34}
    buoy.copy(position)
    manual=false
  }
  // Bearing from the nose, elevation, and height in body lengths.
  const sharkViews={whole:[1.36,.41,.89],face:[.97,.112,.236],gills:[1.43,.093,.154],
    mouth:[.12,-.087,.156],feet:[1.43,.93,.48],above:[1.57,1.25,.79]}
  function foragerAngle(f){
    if(f.id==='62')return (sharkViews[part]||sharkViews.whole)[0]
    return part==='face'?.84:part==='barbels'?.47:1.46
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
    if(f.id==='19'){
      orbit=part==='above'?-Math.PI/2:bearing-(part==='face'?1.12:1.43)
      elevation=part==='above'?1.25:part==='face'?.135:.205
      range=f.length*(part==='face'?.425:part==='above'?1.42:.874)
    }
    if(f.id==='36'||f.id==='62'||f.id==='63'){
      orbit=bearing+foragerAngle(f)
      if(f.id==='62'){
        const view=sharkViews[part]||sharkViews.whole
        elevation=view[1];range=f.length*view[2]
      }else{
        elevation=part==='barbels'?.22:.24
        range=f.length*({whole:.84,face:.32,barbels:.36}[part]||.88)
      }
    }
    if(f.id==='52'&&part==='sponge'){
      range=.144;orbit=-1.74;elevation=.25
    }
    if(f.id==='56'){range=f.length*(part==='whole'?1.29:.62);elevation=part==='whole'?.56:.41;orbit=bearing+1.44}
    if(f.id==='48'){range=f.length*(part==='whole'?.91:.37);orbit=bearing+1.29}
    if(f.id==='40'){
      range=f.length*({whole:1.23,skin:.49,arms:.58,above:2.45}[part]||1.17)
      orbit=part==='above'?-1.57:bearing+1.28
      elevation=part==='above'?1.23:part==='skin'?.33:.51
    }
    near=f.length*(turtle?.17:f.id==='62'?.115:.22)
    far=f.length*4.2
    ctrl.subjectSize=part==='sponge'?.173:f.length*(part==='whole'?1:turtle?.52:.4)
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
  function observe(m,point){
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
      // Keep the selected fork in the centre and approach from the side
      // the diver clicked. A preset bed overview can hide it behind a neighbour.
      if(point&&m.userData.bedCoral){
        fixed.position=point
        gaze.copy(point)
        delta.subVectors(position,point)
        orbit=Math.atan2(delta.y,delta.x)
        elevation=Math.atan2(delta.z,Math.hypot(delta.x,delta.y))
        range=clamp(delta.length()*.59,near,s*.86)
      }
    }
    if(m.userData.tilt!=null){
      elevation=m.userData.tilt;orbit=m.userData.angle
      // Adjust the working distance on resize as well as on selection.
      // Enter the cave along its clear approach, below the overhang.
      fixed.ledge=true
      if(id==='31'&&m.userData.part){
        fixed.headAngle=m.userData.angle
        fixed.crawl=m.userData.part==='crawl'
      }
      fixed.chamber=id==='34'||id==='35'
      if(position.distanceTo(gaze)>.92){
        if(fixed.chamber)position.set(1.8,1.36,.76)
        else position.set(gaze.x,gaze.y-.25,.88)
      }
      range=s*1.51
      far=range*2.4;near=s*.54
    }
    if(id==='61'){range=.296;orbit=-1.74;elevation=.25}
    if(id==='58'){
      fixed.bubble=m.userData.part==='bubble'
      if(m.userData.part==='paddle')orbit=-Math.PI
      elevation=fixed.bubble?.53:m.userData.part==='paddle'?.73:s>.4?1.13:.49
      if(m.userData.part==='nursery')elevation=.71
      range=s*1.60;near=.067;far=2.2
    }
    if(id==='64'){
      // These subjects are smaller than the normal swimming clearance.
      // Orbit the living tip itself, keeping its motion relative to the rock.
      fixed.hydroid=true
      range=s*1.66;near=s*.64;far=s*3.1
      camera.near=.0003;camera.updateProjectionMatrix()
    }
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
    dolly(vertical*gain*(special||fixed?.hydroid?range*4:1))
  }
  // Conservative ellipsoid contact. Short substeps prevent a fast dolly crossing a ledge.
  const before=new V()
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
      const gap=f.length?.018+f.length*.46:.029+.05*f.scale
      if(p.distanceToSquared(f.position)<gap*gap){
        normal.subVectors(p,f.position)
        // The ray glides under the opening camera. Its long tail sets
        // the horizontal clearance, but the disc and fin stroke are low.
        if(f.id==='30'){
          const height=.078
          normal.z*=gap/height
          if(normal.lengthSq()>=gap*gap)continue
          normal.setLength(gap)
          normal.z*=height/gap
          p.copy(f.position).add(normal)
        }else p.copy(f.position).addScaledVector(normal.normalize(),gap)
      }
    }
    const shellView=ctrl.mode==='observe'&&fixed?.mesh?.userData.reefId==='08'
    // Leaving Follow offshore must not snap the camera back onto the reef.
    // Allow the diver to swim back from the current position.
    p.x=clamp(p.x,Math.min(-2.5,before.x),Math.max(east,before.x))
    p.y=clamp(p.y,Math.min(south,before.y),Math.max(north,before.y))
    p.z=clamp(p.z,shellView?reefSandHeight(p.x,p.y)+.015:Math.min(-.18,before.z),Math.max(fixed?.bubble?1.805:1.12,before.z))
    return p
  }
  function slide(to){
    delta.subVectors(to,position)
    const n=Math.max(1,Math.ceil(delta.length()/.015))
    delta.divideScalar(n)
    for(let i=0;i<n;i++){before.copy(position);position.add(delta);legal(position)}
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
  // Look into the opening while the goby backs under cover. Orbiting
  // behind a solid roof would leave just a tail in the frame.
  function burrowView(f){
    const outward=f.throat>f.burrow.x?0:Math.PI
    return outward+Math.sign(wrap(orbit-outward)||1)*.92
  }
  // The burrows are hollow, so they aren't solid swimming obstacles.
  // Check the projected view of the snout, body and tail against their
  // footprints. Ease up before the rock crosses the frame. This uses
  // only nearby cached bounds, including when detail meshes stream in.
  function gobyAltitude(f,angle,alt,dist){
    const eye=viewpoint(angle,alt,dist)
    let lift=alt
    for(let k=-1;k<=1;k++){
      const along=k*.5*f.length
      const x=gaze.x+along*f.heading.x,y=gaze.y+along*f.heading.y
      const dx=eye.x-x,dy=eye.y-y,len=Math.max(.001,Math.hypot(dx,dy))
      for(const {min,max,shelter} of f.sightlines){
        if(shelter&&f.inlet)continue
        // Separate the segment from the rectangle on X, Y and the
        // sightline normal, so a shelf behind the fish cannot lift us.
        const endGap=Math.max(min.x-Math.max(x,eye.x),Math.min(x,eye.x)-max.x,
          min.y-Math.max(y,eye.y),Math.min(y,eye.y)-max.y)
        if(endGap>.10)continue
        const cross=Math.abs(dx*(min.y+max.y-2*y)-dy*(min.x+max.x-2*x))
        const width=Math.abs(dx)*(max.y-min.y)+Math.abs(dy)*(max.x-min.x)
        const gap=Math.max(endGap,(cross-width)/(2*len))
        if(gap>.10)continue
        const run=Math.max(.03,min.x-x,x-max.x,min.y-y,y-max.y)
        const slope=Math.atan2(max.z+.035-gaze.z-along*f.heading.z,run)
        lift=Math.max(lift,alt+(slope-alt)*(1-THREE.MathUtils.smoothstep(gap,0,.10)))
      }
    }
    return Math.min(1.22,lift)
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
    const wrasse=f.id==='19'
    const point=wrasse&&part==='face'?detailFocus.copy(f.position).addScaledVector(f.heading,f.length*.324):
      part==='whole'&&!f.cleaning?f.position:f.getFocus?.(part)||f.position
    if(advance)dolly(-advance*dt*range*1.35)
    if(!paused&&!ctrl.reduced){
      elapsed+=dt
      resume=Math.max(0,resume-dt)
      if(!resume)manual=false
    }
    const fusilier=f.id==='59'
    const forager=f.id==='36'||f.id==='62'||f.id==='63'
    // Keep the overhead view aligned with the reef through a U-turn.
    if(!manual&&wrasse&&part!=='above'){
      const bearing=Math.atan2(f.heading.y,f.heading.x)-(part==='face'?1.12:1.43)
      orbit=wrap(orbit+clamp(wrap(bearing-orbit),-1.45,1.45)*(1-Math.exp(-dt*2.24)))
    }
    if(!manual&&(forager||turtle||(f.id==='40'&&part!=='above'&&!ctrl.reduced)||(fusilier&&part==='whole'))){
      const bearing=Math.atan2(f.heading.y,f.heading.x)+(forager?foragerAngle(f):fusilier?1.42:f.id==='40'?1.28:f.id==='56'?1.44:f.id==='48'?1.29:part==='face'?.32:1.03)
      const lead=part==='whole'&&f.id==='36'?.26*f.cleaning:0
      orbit=wrap(orbit+clamp(wrap(bearing+lead-orbit),-1.6,1.6)*(1-Math.exp(-dt*(f.id==='40'?4.5:2.1))))
    }
    const turn=manual||ctrl.reduced||wrasse&&part==='above'?0:Math.sin(elapsed*.41)*(turtle?.19:.12)
    arc+=(turn-arc)*(1-Math.exp(-dt*2))
    // In daylight Above shows the whole rock and the fringing grass.
    // Follow the emerging shark down from the roof to the sand.
    const roof=f.id==='62'&&part==='above'&&!manual?f.sheltered:0
    const target=roof?detailFocus.copy(point):point
    if(roof)target.z+=.09*roof
    carry.subVectors(target,gaze).clampLength(0,fusilier?dt*.94:f.length*dt*2)
    gaze.copy(target)
    // A sand dive puts the fish almost vertical. Give the jaw and tail room
    // at both ends of the frame, then ease back in during the ascent.
    const allowance=roof?1.39*roof:wrasse&&part==='whole'&&!manual?.435*Math.abs(f.heading.z):
      part==='whole'&&!manual&&f.cleaning?(f.id==='63'?.64:.18)*f.cleaning:0
    const dist=range*(1+allowance)/(2*Math.tan(camera.fov*Math.PI/360))*Math.max(1,(part==='sponge'?1.65:wrasse&&part==='whole'?1.35:fusilier||turtle||forager||wrasse?1.20:f.id==='40'?1.18:.70)/camera.aspect)
    const lift=manual||ctrl.reduced?0:.028*Math.sin(elapsed*.71)
    // Stay submerged. Tilt the sightline towards the surface along a
    // constant-radius arc, so a high angle doesn't squash the framing.
    const waterLine=f.surfaceZ??1.86
    const ceiling=fusilier?waterLine-.11:turtle?waterLine-(part==='whole'?.29:.075):Infinity
    const upper=Math.asin(clamp((ceiling-gaze.z)/dist,-1,1))
    // Follow a feeding wrasse over the low branches that surround the
    // sand. Leave the diver's chosen angle alone during a manual orbit.
    const reefLift=wrasse&&!manual&&part!=='above'?
      .59*(1-THREE.MathUtils.smoothstep(gaze.z,-.12,.215)):0
    // Enter the open side of the shelf at sand level. Raise the lens
    // smoothly once the tail is clear of the overhang.
    const den=f.id==='62'&&!manual&&part!=='above'?f.sheltered:0
    const angle=elevation+lift+reefLift-.44*roof
    const low=part==='mouth'?-.085:part==='feet'?.26:.102
    viewpoint(orbit+arc,Math.min(upper,clamp(angle+(Math.min(low,angle)-angle)*den,-.75,1.25)),dist)
    const floor=forager?reefSandHeight(destination.x,destination.y)+(f.id==='62'?.003:.018):-.21
    destination.z=Math.max(floor,destination.z)
    const blend=1-Math.exp(-dt*(ctrl.reduced?18:turtle?6:9))
    delta.copy(position).add(carry).lerp(destination,blend)
    route.move(position,delta,destination,floor,waterLine-.055)
    ctrl.focusDistance=position.distanceTo(gaze)
    direction.subVectors(gaze,position).normalize()
    const aim=Math.atan2(direction.x,direction.y),tilt=Math.asin(clamp(direction.z,-1,1))
    yaw=wrap(yaw+wrap(aim-yaw)*(1-Math.exp(-dt*44)))
    pitch=clamp(pitch+(tilt-pitch)*(1-Math.exp(-dt*44)),-1.50,1.50)
  }
  function track(dt,advance,strafe,lift,paused){
    const f=fixed||school.fish[ctrl.index]
    if(strafe||lift)look(strafe*dt*1.4,lift*dt)
    if(fixed?.hydroid){
      if(advance)dolly(-advance*dt*range*1.35)
      gaze.copy(fixed.position)
      const fit=Math.max(1,.27/(Math.min(1,camera.aspect)*Math.tan(camera.fov*Math.PI/360)))
      viewpoint(orbit,elevation,1)
      direction.subVectors(destination,gaze)
      const n=fixed.mesh.userData.normal
      // Keep the lens on the water side even at a steep cave face.
      const dot=direction.dot(n)
      if(dot<.12)direction.addScaledVector(n,.12-dot).normalize()
      position.copy(gaze).addScaledVector(direction,range*fit)
      ctrl.focusDistance=range*fit
      yaw=Math.atan2(-direction.x,-direction.y)
      pitch=-Math.asin(clamp(direction.z,-1,1))
      return
    }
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
    // A stationary youngster must not appear to pivot because the
    // follow lens orbits it. Keep the diver's chosen bearing instead.
    if(!fixed&&!manual&&!paused&&!ctrl.reduced&&!f.juvenile){
      elapsed+=dt
      if(sheltered){
        // A small inspection arc keeps the lens in the selected coral gap.
        if(perch!==f.spot)chooseGap(f)
        orbit+=clamp(wrap(opening-orbit),-.55,.55)*dt
        elevation+=(tiltUp-elevation)*(1-Math.exp(-dt*2))
        arc=.065*Math.sin(.46*elapsed)
      }else if(f.id==='28'&&(f.inlet||f.shelter>.52)){
        orbit=wrap(orbit+clamp(wrap(burrowView(f)-orbit)*2,-1.1,1.1)*dt)
        sweep=0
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
    // Keep both rhinophores in view through a turn while preserving any
    // orbit offset selected by the diver.
    if(fixed?.headAngle!=null){
      const next=fixed.mesh.userData.angle
      orbit=wrap(orbit+wrap(next-fixed.headAngle))
      fixed.headAngle=next
    }
    const host=fixed?.mesh?.userData.reefId==='61'
    const aspect=fixed?.mesh?.userData.pocket ? .49 : fixed ? .58 : .9
    const fit=host?Math.max(1,.48/(camera.aspect*Math.tan(camera.fov*Math.PI/360))):Math.max(1,aspect/camera.aspect)
    // In portrait orientation frame the sockets, not the full body width.
    // Retain enough clearance for the fully extended tips at maximum zoom.
    const dist=fixed?.headAngle!=null&&!fixed.crawl
      ?Math.max(.023,range*clamp(camera.aspect/.86,.53,1))
      :range*(1+surge)*Math.min(host?1.26:1.9,fit)
    const riseView=fixed?.bubble?1.17*THREE.MathUtils.smoothstep(gaze.z,.78,1.83):0
    const angle=orbit+arc,requested=clamp(elevation+heave-riseView,-.7,1.22)
    const alt=fixed?.macro?Math.max(.44,requested):fixed?.table||fixed?.cauliflower?tableAltitude(angle,requested,dist):
      f.sightlines?gobyAltitude(f,angle,requested,dist):requested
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
    if(fixed?.chamber){
      // On a narrow screen widen the lens before retreating through coral.
      if(destination.y<.96)destination.lerp(gaze,(.96-destination.y)/(gaze.y-destination.y))
      destination.y=Math.min(2.65,destination.y)
      if(destination.y>2.13){
        destination.z=clamp(destination.z,.529,.742)
        destination.x=clamp(destination.x,1.38,2.24)
      }
    }
    if(fixed){before.copy(position);legal(destination)}
    else{
      destination.x=clamp(destination.x,-2.5,east)
      destination.y=clamp(destination.y,south,north)
      destination.z=clamp(destination.z,-.18,1.12)
      goal.copy(destination)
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
    if(!fixed)route.move(position,destination,goal,-.18,1.12)
    if(fixed){
      slide(destination)
      const closer=clamp(position.distanceTo(gaze)/dist,fixed?.ledge?.28:1,fixed.macro?2.4:4.4)
      // A close wide-angle view keeps the sponge clear of foreground
      // grass on portrait phones, even with the outlying branches framed.
      const lens=host?Math.min(1,1.26/fit):1
      const z=camera.zoom+(closer*lens-camera.zoom)*(1-Math.exp(-dt*10))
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
      if(mounted&&move.lengthSq()+travel*travel+sideStep*sideStep>1e-11)mounted=false
      if(!mounted)slide(destination)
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

/* Follow navigation. A camera move is a segment, even on a slow frame.
   Fish centres move along that same time interval. Work in their relative
   frame so a passing animal can intercept a stationary camera. */
window.createFollowPath=function(camera,fish,obstacles,geometry){
  const V=THREE.Vector3,clamp=THREE.MathUtils.clamp
  const fixed=[],bodies=[],nearby=[],dir=new V(),side=new V(),vertical=new V()
  const step=new V(),via=new V(),best=new V(),probe=new V(),off=new V(),aim=new V()
  const last=new V(),waypoint=new V(),relative=new V()
  const corner=new V(),exitPoint=new V()
  let ready=false,turning=false,margin=0,low,high,first,entry
  // A string of overlapping spheres follows the length of each animal.
  // Include outstretched fins, but allow macro views beside the head.
  for(const f of fish){
    const length=f.length||.10*f.scale
    const shape=f.id==='50'?[[.04,.39],[-.24,.24],[.36,.16]]:
      f.id==='48'?[[-.39,.19],[-.18,.16],[.03,.24],[.22,.18],[.41,.135]]:
      f.id==='30'?[[0,.42],[.32,.2],[-.34,.18]]:
      [[-.36,.21],[0,.25],[.33,.20]]
    for(const [at,r] of shape)bodies.push({f,at:at*length,r:r*length,c:new V(),delta:new V()})
  }
  function update(a,b){
    const boxes=geometry?geometry():obstacles
    for(let i=fixed.length;i<boxes.length;i++){
      const [x,y,z,w,d,h]=boxes[i]
      fixed.push({c:new V(x,y,z),w,d,h,r:Math.max(w,d,h)})
    }
    nearby.length=0
    const x0=Math.min(a.x,b.x,step.x)-1,x1=Math.max(a.x,b.x,step.x)+1
    const y0=Math.min(a.y,b.y,step.y)-1,y1=Math.max(a.y,b.y,step.y)+1
    for(const o of fixed){
      const c=o.c
      if(c.x+o.w>x0&&c.x-o.w<x1&&c.y+o.d>y0&&c.y-o.d<y1)nearby.push(o)
    }
    for(const o of bodies){
      const f=o.f
      o.delta.copy(o.c)
      o.c.copy(f.position)
      if(f.id==='51'||f.id==='52')o.c.z+=o.at
      else o.c.addScaledVector(f.heading,o.at)
      if(ready)o.delta.subVectors(o.c,o.delta)
      else o.delta.set(0,0,0)
      nearby.push(o)
    }
    ready=true
  }
  // Return first time of impact. Test all three slabs for a habitat box
  // and the exact quadratic for a moving sphere. From an already embedded
  // observation view only allow motion towards the nearest exit.
  function hit(a,b,swept){
    let t=1,which=null
    const dx=b.x-a.x,dy=b.y-a.y,dz=b.z-a.z
    for(const o of nearby){
      const c=o.c
      let x=a.x-c.x,y=a.y-c.y,z=a.z-c.z
      if(o.f){
        const v=o.delta,r=o.r+margin
        if(swept){x+=v.x;y+=v.y;z+=v.z}
        const i=dx-(swept?v.x:0),j=dy-(swept?v.y:0),k=dz-(swept?v.z:0)
        const dot=x*i+y*j+z*k
        if(dot>=0)continue
        const len=i*i+j*j+k*k,gap=x*x+y*y+z*z-r*r
        const disc=dot*dot-len*gap
        if(disc<=0)continue
        const u=Math.max(0,(-dot-Math.sqrt(disc))/len)
        if(u<t){t=u;which=o}
      }else{
        const w=o.w+margin,d=o.d+margin,h=o.h+margin
        if(Math.abs(x)>w+Math.abs(dx)||Math.abs(y)>d+Math.abs(dy)||Math.abs(z)>h+Math.abs(dz))continue
        if(Math.abs(x)<w&&Math.abs(y)<d&&Math.abs(z)<h){
          const gap=Math.min(w-Math.abs(x),d-Math.abs(y),h-Math.abs(z))
          if((w-Math.abs(x)===gap&&x*dx>=0)||(d-Math.abs(y)===gap&&y*dy>=0)||(h-Math.abs(z)===gap&&z*dz>=0))continue
          t=0;which=o;break
        }
        const ix=1/(dx||1e-20),iy=1/(dy||1e-20),iz=1/(dz||1e-20)
        const u=Math.max(0,((dx<0?w:-w)-x)*ix,((dy<0?d:-d)-y)*iy,((dz<0?h:-h)-z)*iz)
        if(u>=t)continue
        if(u<Math.min(((dx<0?-w:w)-x)*ix,((dy<0?-d:d)-y)*iy,((dz<0?-h:h)-z)*iz)){t=u;which=o}
      }
    }
    entry=t;first=which
    return which
  }
  function basis(v){
    side.set(-v.y,v.x,0)
    if(side.lengthSq()<1e-10)side.set(1,0,0)
    side.normalize()
    vertical.crossVectors(v,side).normalize()
  }
  function ray(i){
    return off.copy(side).multiplyScalar(Math.cos(i*Math.PI/4)).addScaledVector(vertical,Math.sin(i*Math.PI/4))
  }
  function inside(p,o){
    relative.subVectors(p,o.c)
    return o.f?relative.lengthSq()<(o.r+margin)**2:
      Math.abs(relative.x)<o.w+margin&&Math.abs(relative.y)<o.d+margin&&Math.abs(relative.z)<o.h+margin
  }
  // If the requested orbit itself is occupied, find the nearest free
  // endpoint. Preserve the original orbit so it returns when space opens.
  function freeGoal(p,a){
    if(!nearby.some(o=>inside(p,o)))return
    let distance=Infinity
    for(let i=0;i<7;i++){
      off.set(0,0,0)
      if(i===6)off.subVectors(a,p).normalize()
      else off.setComponent(i>>1,i%2?1:-1)
      probe.copy(p)
      for(let j=0;j<16;j++){
        const o=nearby.find(q=>inside(probe,q))
        if(!o)break
        let reach
        if(o.f){
          const d=relative.dot(off)
          reach=Math.sqrt(d*d+(o.r+margin)**2-relative.lengthSq())-d
        }else{
          const exit=(x,d,r)=>d?((d>0?1:-1)*(r+margin)-x)/d:Infinity
          reach=Math.min(exit(relative.x,off.x,o.w),exit(relative.y,off.y,o.d),exit(relative.z,off.z,o.h))
        }
        probe.addScaledVector(off,reach+.002)
      }
      const cost=probe.distanceTo(p)+.08*probe.distanceTo(a)
      if(cost<distance&&probe.z>=low&&probe.z<=high&&!nearby.some(o=>inside(probe,o))){
        distance=cost;best.copy(probe)
      }
    }
    p.copy(Number.isFinite(distance)?best:a)
  }
  function plan(a,b,block){
    const length=dir.subVectors(b,a).length()
    if(length<1e-6)return false
    dir.divideScalar(length);basis(dir)
    const at=clamp(relative.subVectors(block.c,a).dot(dir),0,length)
    const radius=block.r+margin
    // Wide shelves need two corners. Start the parallel leg just before
    // the near face and end it beyond the far face of the projection.
    const span=block.f?radius*.52:Math.abs(dir.x)*(block.w+margin)+
      Math.abs(dir.y)*(block.d+margin)+Math.abs(dir.z)*(block.h+margin)
    const legs=[[at,at],[Math.max(0,at-span-.001),Math.min(length,at+span+.001)]]
    let score=Infinity
    // Try both sides, above, below and four diagonals. Refine each clear
    // path by pulling its bend back towards the original line of travel.
    for(let i=0;i<8;i++){
      ray(i)
      for(const [start,end] of legs){
        const clear=r=>{
          via.copy(a).addScaledVector(dir,start).addScaledVector(off,r)
          corner.copy(via).addScaledVector(dir,end-start)
          return via.z>=low&&via.z<=high&&corner.z>=low&&corner.z<=high&&
            !hit(a,via,false)&&(start===end||!hit(via,corner,false))&&!hit(corner,b,false)
        }
        let lo=0,hi=clamp(radius*.32,.006,.11)
        while(hi<.96&&!clear(hi)){lo=hi;hi*=1.62}
        if(hi>=.96)continue
        for(let j=0;j<6;j++){
          const mid=(lo+hi)*.5
          if(clear(mid))hi=mid
          else lo=mid
        }
        clear(hi)
        const cost=a.distanceTo(via)+(end-start)+corner.distanceTo(b)
        if(cost<score){score=cost;waypoint.copy(via);exitPoint.copy(corner)}
      }
    }
    return Number.isFinite(score)
  }
  function move(a,requested,goal,minZ=-.21,maxZ=1.80){
    low=minZ;high=maxZ
    margin=Math.max(.00025,camera.near*Math.hypot(1,Math.tan(camera.fov*Math.PI/360)*Math.hypot(1,camera.aspect))+.0002)
    aim.copy(goal);aim.z=clamp(aim.z,low,high)
    step.copy(requested);step.z=clamp(step.z,low,high)
    const budget=a.distanceTo(step)
    update(a,aim)
    freeGoal(aim,a)
    const block=hit(a,aim,false)
    if(!block)turning=false
    else{
      if(turning&&a.distanceToSquared(waypoint)<1e-12)waypoint.copy(exitPoint)
      if(!turning||a.distanceToSquared(waypoint)<1e-12||hit(a,waypoint,false)||
          hit(waypoint,exitPoint,false)||hit(exitPoint,aim,false))
        turning=plan(a,aim,block)
    }
    if(turning||aim.distanceToSquared(goal)>1e-10){
      step.subVectors(turning?waypoint:aim,a).clampLength(0,budget).add(a)
    }
    if(!hit(a,step,true)){a.copy(step);return}
    // Even the damped step or a held camera may be intercepted by an
    // animal. Search in relative motion space, validating the entire
    // escape segment against every other body before accepting it.
    const blocker=first,stop=entry
    last.lerpVectors(a,step,Math.max(0,stop-.001/Math.max(.001,budget)))
    let score=hit(a,last,true)?Infinity:last.distanceTo(aim)
    if(blocker.f){
      dir.subVectors(step,a).sub(blocker.delta)
      basis(dir)
      for(let i=0;i<8;i++){
        ray(i)
        for(let r=.002;r<1;r*=1.75){
          probe.copy(step).addScaledVector(off,r)
          if(probe.z<low||probe.z>high||hit(a,probe,true))continue
          const cost=probe.distanceTo(aim)+.12*r
          if(cost<score){score=cost;last.copy(probe)}
          break
        }
      }
      probe.copy(a).add(blocker.delta)
      if(probe.z>=low&&probe.z<=high&&probe.distanceTo(aim)<score&&!hit(a,probe,true)){
        score=probe.distanceTo(aim);last.copy(probe)
      }
    }
    if(Number.isFinite(score))a.copy(last)
  }
  return {move,reset(){ready=turning=false}}
}
