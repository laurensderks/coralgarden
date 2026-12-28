// Local lengths in metres, +Z dorsal. The client and cleaner share
// a station landmark, but each fish decides independently whether to participate.
window.buildStation=function({create,ledge,spots,reef,school,sites,models,homes,scene,variant=0}){
  const V=THREE.Vector3, vec=(x,y,z)=>new V(x,y,z), clamp=THREE.MathUtils.clamp
  const water=new V(), tmp=new V(), aim=new V(), facing=new V(), rel=new V(), side=new V(), up=new V()
  let seed=(30887^variant)>>>0, seconds=0
  const rand=()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296}

  // Separate colonies support the two kinds of branch resident. The projecting
  // table grows out towards open water from the rear face of the terrace.
  function base(id,x,y,z,rx,ry,salt,scale=1,angle=0){
    ledge(x,y,z,rx,ry,salt)
    const p=vec(x,y,z-.007)
    const m=create(id,p,scale,angle)
    if(id!=='11'){
      const h=models[id].span[2]*scale
      reef.obstacles.push([x,y,p.z+h*.46,models[id].span[0]*scale*.47,models[id].span[1]*scale*.47,h*.52])
    }
    return m
  }
  base('11',1.064,.498,.177,.295,.181,22,1,-.09)
  reef.obstacles.push([1.046,.319,.219,.25,.187,.052])
  const shelter=base('12',.89,-.088,.054,.178,.162,32)
  const shell=reef.obstacles[reef.obstacles.length-1]
  const grove=base('12',1.618,-.157,.054,.167,.153,71,.93)
  base('16',1.298,-.030,.033,.168,.136,27)
  base('17',1.582,.251,.116,.236,.195,72,1.12,.47)
  const mound=base('04',.782,-.391,.003,.164,.138,5,.63)
  const fans=ledge(1.451,.101,.034,.151,.114,64)
  const anchors=spots(fans,1.45,.101,.115,.068)
  for(const [i,scale,angle] of [[1,1.08,-.7],[8,.84,.32],[13,.72,.96]])
    if(anchors[i])create('20',anchors[i].clone().add(vec(0,0,-.003)),scale,angle)
  const tubes=spots(mound,.78,-.43,.082,.071), occupied=[]
  for(const p of tubes){
    if(occupied.some(o=>o.distanceTo(p)<.049)) continue
    const worm=create('15',p.clone().add(vec(0,0,-.001)),.84+rand()*.19,(rand()-.5)*.64)
    // Preserve the calcareous tube and vary pigment on the feeding crowns only.
    if(occupied.length){
      const cold=occupied.length===1
      const palette=(cold?[0x101c43,0x206cc3,0x98dcf1,0xfeffff]:[0x47132a,0xad3616,0xfe8646,0xfff5ca])
        .map(c=>new THREE.Color(c).convertLinearToSRGB())
      worm.userData.crownPalette=palette
    }
    occupied.push(p)
    if(occupied.length===3) break
  }

  // All foothold and sightline rays lie in planes of constant world X.
  // Index the real triangles by those planes once, including both sides of
  // bin boundaries. Keep the original order for coincident intersections.
  function footholdSurface(){
    const g=grove.geometry,index=g.index.array,p=g.attributes.position
    const bin=x=>Math.floor(x*125),bins=new Map()
    const x=new Float64Array(p.count)
    for(let i=0;i<p.count;i++)x[i]=tmp.fromBufferAttribute(p,i).applyMatrix4(grove.matrixWorld).x
    for(let j=0;j<index.length;j+=3){
      const a=index[j],b=index[j+1],c=index[j+2]
      const lo=bin(Math.min(x[a],x[b],x[c])-1e-8),hi=bin(Math.max(x[a],x[b],x[c])+1e-8)
      for(let k=lo;k<=hi;k++){
        if(!bins.has(k))bins.set(k,[])
        bins.get(k).push(a,b,c)
      }
    }
    const probe=new THREE.Mesh(new THREE.BufferGeometry(),grove.material)
    probe.matrixWorld.copy(grove.matrixWorld)
    probe.geometry.setAttribute('position',p)
    probe.geometry.boundingSphere=g.boundingSphere
    probe.raycast=function(ray,hits){
      const k=bin(ray.ray.origin.x)
      let ids=bins.get(k)
      if(!ids)return
      if(Array.isArray(ids)){
        ids=new THREE.Uint32BufferAttribute(ids,1)
        bins.set(k,ids)
      }
      probe.geometry.setIndex(ids)
      THREE.Mesh.prototype.raycast.call(this,ray,hits)
    }
    return probe
  }
  const surface=footholdSurface()
  const branches=spots(surface,1.617,-.213,.072,.038)
    .concat(spots(surface,1.62,-.198,.053,.052)).sort((p,q)=>q.z-p.z)
  const contactRay=new THREE.Raycaster()
  // Probe real support on either side, once. A crab cannot take a step where
  // there is no branch underneath its feet or where the ledge is too steep.
  function foothold(p){
    const anchors=[p]
    for(const direction of [-1,1]){
      let v=p
      for(let i=1;i<=7;i++){
        contactRay.set(tmp.copy(v).setZ(1).add(rel.set(direction*.001,0,0)),up.set(0,0,-1))
        const hit=contactRay.intersectObject(surface,false)[0]
        if(!hit || Math.abs(hit.point.z-v.z)>.0016)break
        v=hit.point
        if(direction<0)anchors.unshift(v)
        else anchors.push(v)
      }
    }
    return anchors
  }
  let feet=[],best=-Infinity
  // Prefer accessible, well-supported ledges with an unobstructed view of the carapace.
  const sightline=vec(0,-.53,.848).normalize()
  for(const v of branches.slice(0,10)){
    let free=0
    for(const dx of [-.012,-.005,0,.005,.012]){
      contactRay.set(tmp.copy(v).add(rel.set(dx,0,.004)),sightline)
      if(!contactRay.intersectObject(surface,false).length)free++
    }
    const support=foothold(v)
    const score=free*3.8+Math.min(10,support.length)+v.z*260-v.y*22
    if(score>best){feet=support;best=score}
  }
  if(!feet.length)feet.push(grove.userData.focus)
  // Grow short lobes from the host under the walking legs. The outer
  // shoulder of each lobe forms a narrow terrace for lateral movement.
  const middle=3, origin=feet[Math.floor(feet.length/2)].clone()
  const perchGeo=grove.geometry, vp=perchGeo.attributes.position
  const local=grove.worldToLocal(origin.clone()), scale=grove.scale.x
  let height=0
  for(let n=0;n<vp.count;n++){
    tmp.fromBufferAttribute(vp,n).sub(local).multiplyScalar(scale)
    if(Math.abs(tmp.x)<.022&&Math.abs(tmp.y)<.014)height=Math.max(height,tmp.z)
  }
  const grip=origin.clone().add(vec(0,0,height+.001))
  const anchor=grove.worldToLocal(grip.clone())
  const pos=[],colors=[],tri=[]
  const mm=.001/scale
  function lobe(x,y,rx,ry,phase){
    const offset=pos.length/3, sides=24
    for(let j=0;j<=10;j++)for(let k=0;k<sides;k++){
      const t=j/10,a=k*2*Math.PI/sides
      const radius=Math.pow(Math.max(0,1-t**6),.4)*(1+.048*Math.cos(5*a+phase)+.041*Math.sin(3*a))
      const u=x*(.1+.9*Math.sin(t*1.72))+rx*radius*Math.cos(a)
      const v=y*(.05+.95*Math.sin(t*1.8))+ry*radius*Math.sin(a)
      const h=-1000*(height+.013)*(1-t)**3+ .14*Math.sin(u*1.3+v*.9)-.88*radius**4+.075*Math.cos(2.4*v-u+phase)
      pos.push(anchor.x+u*mm,anchor.y+v*mm,anchor.z+h*mm)
      const c=t*(.87+.065*Math.cos(k*2+phase)+.08*Math.sin(v*1.7))-.51*Math.exp(-(u*u+v*v)*.006)*t
      colors.push(Math.round(162+c*84),Math.round(86+c*95),Math.round(69+c*97))
      if(j){const r=offset+j*sides+k,b=offset+j*sides+(k+1)%sides
        tri.push(r-sides,b-sides,r,r,b-sides,b)}
    }
  }
  lobe(0,1,5,4.8,.2)
  for(const sign of [-1,1]){
    lobe(sign*16,-5.55,5.7+.24*sign,3.68+.39*sign,1.3*sign)
    lobe(sign*16,2.3,6.1-.45*sign,4.32,sign*.46)
    lobe(sign*12.7,9.18,7.91+.55*sign,4.84,sign*2.98)
  }
  // The seven lobes belong to the colony from its first frame. Only the
  // main mesh changes on zoom, so the feet keep the same support.
  const saddle=grove.userData.saddle=new THREE.BufferGeometry()
  saddle.setAttribute('position',new THREE.Float32BufferAttribute(pos,3))
  saddle.setAttribute('color',new THREE.Uint8BufferAttribute(colors,3,true))
  saddle.setIndex(tri);saddle.computeVertexNormals();saddle.computeBoundingSphere()
  const footing=new THREE.Mesh(saddle,grove.material)
  footing.name='Coral crab foothold'
  footing.userData.reefId='12'
  footing.castShadow=footing.receiveShadow=true
  grove.add(footing)
  footing.updateMatrixWorld()
  feet=Array.from({length:7},(_,i)=>grip.clone().add(vec((i-middle)*.001,0,0)))
  // Centre the eight low points on the support rather than burying the
  // toes. See the ray-tested foot distances in the colony review.
  const seat=.000205
  const crab=create('13',grip.clone().add(vec(0,0,-seat)),1,0)
  crab.userData.walk={value:0}
  const crabCentre=crab.userData.focus.clone().sub(crab.position)
  // Probe whether the shell clears the branches at each end of its perch.
  const shellWidth=.0135
  const clearances=feet.map(site=>{
    let gap=.036
    for(let n=0;n<vp.count;n++){
      tmp.fromBufferAttribute(vp,n).applyMatrix4(grove.matrixWorld).sub(site)
      if(Math.abs(tmp.y)<.006&&tmp.z>.0024&&tmp.z<.01)gap=Math.min(gap,2*Math.abs(tmp.x))
    }
    return gap
  })
  let foot=middle
  function cling(dt,fish){
    const patrol=reefRhythm(school,13)
    const swimmer=fish.find(f=>f.active&&(!f.gap||!patrol) && f.p.distanceTo(grip)<.251)
    const cue=startled(grip,.17) ? school.disturbance : swimmer && swimmer.p
    let goal=middle
    if(!cue&&patrol){
      const site=Math.round(middle+patrol*middle*Math.sin(.7*seconds)*(.76+.24*Math.cos(seconds*.33)))
      if(clearances[site]>=shellWidth)goal=site
    }
    if(cue){
      let score=-Infinity
      for(const [i,spot] of feet.entries()){
        if(clearances[i]<shellWidth)continue
        const value=spot.distanceTo(cue)+.025*clearances[i]
        if(value>score){goal=i;score=value}
      }
    }
    foot+=clamp(goal-foot,-dt*8,dt*8)
    crab.userData.walk.value=foot-middle
    const k=Math.floor(foot)
    crab.position.lerpVectors(feet[k],feet[Math.min(k+1,feet.length-1)],foot-k)
    crab.position.z-=seat
    crab.userData.focus.copy(crab.position).add(crabCentre)
  }

  const fish=[], group=[]
  const snouts={}
  function add(id,scale,p,d){
    if(!snouts[id]){
      const model=models[id], bin=atob(model.p)
      // Read the most forward point from the exported mesh, in metres.
      const xyz=new Uint16Array(Uint8Array.from(bin,c=>c.charCodeAt(0)).buffer)
      let tip=0
      for(let k=3;k<xyz.length;k+=3)if(xyz[k]>xyz[tip])tip=k
      snouts[id]={x:model.lo[0]+model.span[0],z:model.lo[2]+model.span[2]*xyz[tip+2]/65535}
    }
    const f={id,scale,p,d:d.normalize(),velocity:new V(),mouth:new V(),speed:0,phase:rand()*6.28,
      active:true,turn:0,bite:0,catches:0,state:'Holding in the current',rest:0,
      nose:snouts[id].x*scale,drop:-snouts[id].z*scale}
    fish.push(f)
    return f
  }
  const landmark=homes['18']=vec(1.31,-.12,.289)
  const perch=homes['14']=shelter.position.clone().add(vec(0,-.047,models['12'].span[2]+.075))
  const sand=homes['19']=vec(1.145,-.486,-.26)
  const attendant=add('18',1,landmark.clone().add(vec(.094,-.08,.052)),vec(1,.2,.08))
  const client=add('19',1,landmark.clone().add(vec(-.3,-.25,-.025)),vec(1,.53,.12))
  const refuges=homes.refuges14=[]
  for(let i=0;i<5;i++){
    const x=(i-2)*.048
    const p=perch.clone().add(vec(x,-.014-rand()*.083,rand()*.092))
    const f=add('14',.75+rand()*.25,p,vec(1,-.23,.06))
    f.flock=p.clone().sub(perch)
    f.fear=.216+rand()*.122
    f.recover=.43+rand()*1.8
    f.choice=new V()
    f.scan=f.recoverAt=.48+i*.32
    group.push(f)
  }
  for(let i=0;i<7;i++){
    // Spread the refuge sectors around the outer branch ends. The old
    // horizontal row placed every resident in open water above the crown.
    const a=(i-3)*.55, r=i%2===0?.112:.076
    const x=shelter.position.x+r*Math.sin(a), y=shelter.position.y-r*Math.cos(a)
    const vertices=shelter.geometry.attributes.position
    let z=perch.z-.141
    for(let j=0;j<vertices.count;j++){
      tmp.fromBufferAttribute(vertices,j).applyMatrix4(shelter.matrixWorld)
      const dx=tmp.x-x,dy=tmp.y-y
      // A dome around real branch vertices allows a deeper pocket at
      // the edge while keeping the fish's abdomen clear of each top.
      const t=1-(dx/.036)**2-(dy/.027)**2
      if(t>0)z=Math.max(z,tmp.z+.003+.022*Math.sqrt(t))
    }
    const profile=1-((x-shell[0])/(shell[3]+.014))**2-((y-shell[1])/(shell[4]+.014))**2
    z=Math.max(z,shell[2]+(shell[5]+.014)*Math.sqrt(Math.max(0,profile)))
    refuges.push({p:vec(x,y,z),owner:null,blocked:false})
  }

  // Local coordinates in the swimmer's moving frame.
  function frame(d){
    side.set(-d.y,d.x,0).normalize()
    up.crossVectors(d,side)
  }
  function socket(f,out){
    frame(f.d)
    return out.copy(f.p).addScaledVector(f.d,f.nose).addScaledVector(up,-f.drop)
  }
  function steer(f,dt,v,angular,brake=8){
    if(facing.lengthSq()<1e-10) facing.copy(f.d)
    const length=models[f.id].span[0]*f.scale
    if(!f.gap)reefTurnArc(f,aim,facing,length)
    school.current(f.p,water)
    reefSwimTurn(f,dt,facing,angular,length,-1.02,.92,water)
    tmp.subVectors(aim,f.p).multiplyScalar(brake).clampLength(0,v)
    f.velocity.lerp(tmp,1-Math.exp(-dt*brake*2.6))
    // Hold position or back off with the paired fins. Reserve fast swimming
    // for the direction the fish actually faces, including shelter dashes.
    reefScull(f.velocity,f.d,length,f.gap?.68:.49,f.gap?.49:.32)
    if(f.id==='14'&&school.neighbours){
      for(const other of group)if(f!==other){
        const gap=rel.subVectors(f.p,other.p).length()
        if(gap>.084||gap<.0001)continue
        rel.divideScalar(gap)
        const closing=tmp.subVectors(other.velocity,f.velocity).dot(rel)
        const room=Math.max(0,gap-.31*(length+other.length))*9
        if(closing>room)f.velocity.addScaledVector(rel,closing-room)
      }
    }
    if(f===attendant){
      // A cleaner changing sites can cross the flank faster than it can
      // back away. Brake the inward component before the mouth reaches the
      // client, preserving movement along the flank and the client's drift.
      frame(client.d)
      rel.subVectors(f.p,client.p)
      const gap=-rel.dot(side)
      if(gap>0&&gap<.085&&Math.abs(rel.dot(client.d))<.126&&Math.abs(rel.dot(up))<.07){
        const reserve=f.socket?.043:.045
        const inward=tmp.subVectors(f.velocity,client.velocity).dot(side)
        const limit=Math.max(-.028,12*(gap-reserve))
        if(inward>limit)f.velocity.addScaledVector(side,limit-inward)
      }
    }
    f.p.addScaledVector(f.velocity,dt)
    const radius=f===attendant ? .011 : .013
    for(const b of reef.obstacles){
      const x=f.p.x-b[0],y=f.p.y-b[1],z=f.p.z-b[2]
      if(Math.abs(x)>b[3]+radius || Math.abs(y)>b[4]+radius || Math.abs(z)>b[5]+radius)continue
      const q=Math.hypot(x/b[3],y/b[4],z/b[5])
      tmp.set(x/b[3]**2,y/b[4]**2,z/b[5]**2)
      const gap=q*(q-1)/Math.max(1e-7,tmp.length())
      if(gap<radius){
        tmp.normalize()
        f.p.addScaledVector(tmp,radius-gap)
        f.velocity.addScaledVector(tmp,-Math.min(0,tmp.dot(f.velocity)))
      }
    }
    finishStroke(f,dt)
  }
  function finishStroke(f,dt){
    socket(f,f.mouth)
    if(f===client){
      const pitch=Math.asin(f.d.z)
      const rate=(pitch-(f.lastPitch??pitch))/dt
      f.lift=(f.lift||0)+(clamp(rate/1.5,-1,1)-(f.lift||0))*(1-Math.exp(-dt*9))
      f.lastPitch=pitch
    }
    school.current(f.p,water)
    f.speed=tmp.subVectors(f.velocity,water).length()
    f.phase=(f.phase+dt*6.283185*(.9+f.speed/(1.41*f.nose)))%6.283185
    f.bite=Math.max(0,f.bite-dt*5)
  }

  function startled(p,r){
    return !!school.disturbance && p.distanceToSquared(school.disturbance)<r*r
  }
  let shadowUntil=-1
  // Each humbug chooses an unclaimed speck upstream. A lost or wrapped
  // particle ends the chase, and only a lip contact consumes the speck.
  const intercept=vec(),toFood=vec()
  function pluck(f){
    const hungry=school.appetite>0&&f.shelter<.36&&seconds>=f.recoverAt
    if(f.prey&&(!hungry||seconds>f.chaseUntil||!school.food.includes(f.prey)||
        f.prey.distanceTo(perch)>.315||f.prey.distanceTo(f.p)>.166))f.prey=null
    if(hungry&&!f.prey&&seconds>=f.scan){
      f.scan=seconds+.16+rand()*.21
      let best=.139
      for(const p of school.food){
        if(p.z<perch.z+.026||p.distanceToSquared(f.mouth)>.125**2||p.distanceToSquared(perch)>.285**2)continue
        const dist=toFood.subVectors(p,f.mouth).length()
        const ahead=toFood.dot(f.d)
        const cost=dist+.39*(dist-ahead)
        if(ahead<-.15*dist||cost>=best||group.some(o=>o.prey===p))continue
        best=cost;f.prey=p
      }
      if(f.prey)f.chaseUntil=seconds+1.48
    }
    if(!f.prey)return false
    const p=f.prey
    const gap=p.distanceTo(f.mouth)
    school.current(p,intercept)
    aim.copy(p).addScaledVector(intercept,Math.min(.29,.091+gap*2))
    facing.subVectors(aim,f.p).normalize()
    aim.addScaledVector(facing,-f.nose)
    aim.z+=f.drop
    f.state='Darting after drifting plankton'
    return true
  }
  function humbug(f,dt){
    const risk=client.p.distanceTo(f.p)<f.fear || startled(f.p,f.fear) ||
      (seconds<shadowUntil&&f.p.distanceTo(perch)<(school.neighbours?.42:f.fear))
    f.shelter=reefRhythm(school,14,f.flock.x*55)
    if(risk) f.rest=seconds+f.recover
    else if(f.shelter>.46)f.rest=Math.max(f.rest,seconds+.44)
    if(f.gap && (seconds>f.rest || f.gap.blocked || f.gap.owner!==f)){
      if(f.gap.owner===f) f.gap.owner=null
      f.gap=null
    }
    if(!f.gap && seconds<f.rest){
      let best=Infinity
      for(const gap of refuges){
        if(gap.blocked || gap.owner)continue
        const cost=gap.p.distanceTo(f.p)
        if(cost<best){best=cost;f.gap=gap}
      }
      if(f.gap)f.gap.owner=f
    }
    school.current(f.p,water)
    facing.copy(water).negate().normalize()
    if(f.gap||seconds<f.rest)f.prey=null
    if(f.gap){
      aim.copy(f.gap.p)
      const closing=f.p.distanceTo(aim)>.023
      if(closing)facing.subVectors(aim,f.p)
      else if(f.shelter>.46)facing.copy(f.d).setZ(.015)
      f.state=closing ? 'Darting towards a vacant coral gap' : 'Sheltering among coral branches'
    }else if(!(school.replenish&&seconds>=f.rest&&pluck(f))){
      if(!f.until || f.until<seconds){
        f.choice.set(rand()*.09-.045,rand()*.074-.037,rand()*.074-.037)
        f.until=seconds+.62+rand()*1.75
      }
      aim.copy(perch).add(f.flock).add(f.choice).addScaledVector(water,.24)
      if(school.replenish){
        const rise=(1-f.shelter)*(.5+.5*Math.sin(seconds*.65+f.flock.x*21))
        aim.z+=.095*rise
        aim.x+=.088*rise*facing.x
        aim.y-=.072*rise
      }
      for(const other of group)if(f!==other){
        const dist=tmp.subVectors(f.p,other.p).length()
        if(dist<.079)aim.addScaledVector(tmp.normalize(),(.079-dist)*1.55)
      }
      f.state=f.bite>0?'Snapping up plankton':f.recoverAt>seconds?'Returning to the group':
        'Facing into the current above cauliflower coral'
    }
    steer(f,dt,f.gap ? .194 : f.prey?.177:.083,f.gap||f.prey?5.6:4.1,f.prey?15:9)
    if(f.prey&&toFood.subVectors(f.prey,f.mouth).length()<.0045&&toFood.dot(f.d)>-.0015){
      f.lastBite??=vec()
      f.lastBite.copy(f.prey)
      f.bite=1;f.catches++
      school.replenish(f.prey)
      f.prey=null;f.recoverAt=seconds+1.15+rand()*2
      f.state='Snapping up plankton'
    }
  }

  // Resample the client when its displayed mesh changes. These sites move and turn
  // with the client's flank, even when the water displaces both animals.
  const sockets=[]
  let sampledBody,source
  function sampleFlank(){
    if(!source)source=scene.children.find(m=>m.userData.reefId==='19')
    if(sampledBody===source?.geometry&&sockets.length)return
    sampledBody=source?.geometry
    sockets.length=0
    attendant.socket=null
    // Test all five sites against the current flank in one pass. A ray
    // parallel to Y can only hit triangles spanning its X and Z.
    const rays=[[.043,.009],[.005,.014],[-.031,.002],[.057,-.008],[.018,-.006]]
      .map(([x,z])=>new THREE.Ray(vec(x,-.09,z),vec(0,1,0)))
    const near=new Float64Array(rays.length).fill(Infinity)
    if(sampledBody){
      const p=sampledBody.attributes.position.array,ix=sampledBody.index.array
      const a=vec(),b=vec(),c=vec(),hit=vec()
      for(let k=0;k<ix.length;k+=3){
        const i=3*ix[k],j=3*ix[k+1],l=3*ix[k+2]
        const left=Math.min(p[i],p[j],p[l]),right=Math.max(p[i],p[j],p[l])
        if(left>.057||right<-.031)continue
        for(let n=0;n<rays.length;n++){
          const ray=rays[n],{x,z}=ray.origin
          if(x<left||x>right||z<Math.min(p[i+2],p[j+2],p[l+2])||z>Math.max(p[i+2],p[j+2],p[l+2]))continue
          if(ray.intersectTriangle(a.fromArray(p,i),b.fromArray(p,j),c.fromArray(p,l),false,hit))
            near[n]=Math.min(near[n],hit.y)
        }
      }
    }
    for(const [n,ray] of rays.entries()){
      const {x,z}=ray.origin
      const width=(x<0 ? .018 : .022)*Math.sqrt(1-(z/.043)**2)
      sockets.push(vec(x,near[n]<-.01?near[n]:-width,z))
    }
  }
  const target=new V(), axis=new V(), pose=vec(1,0,.08).normalize()
  const station={fish,step,clearances,client,attendant,refuges,visits:0,scoops:0,declines:0}
  // A short alarm cue. Each fish still chooses an open refuge and a
  // recovery time via the same rules it uses when a larger fish passes.
  station.shelter=shelter;station.grove=grove;station.crab=crab
  station.shelterCue=()=>{shadowUntil=seconds+2.35}
  client.mode='approach'
  client.need=1
  const patch=new V(),diveAxis=new V()
  const sandRay=new THREE.Raycaster()
  function sandPatch(){
    // Use the open strip north of the shelf. Allow room for the tail
    // behind the descending snout and the rising arc after the bite.
    patch.copy(sand).add(tmp.set(rand()*.038-.019,rand()*.032-.016,0))
    const across=(station.visits+station.declines)%3
    patch.x+=[.067,.113,.092][across]
    patch.y-=[.136,.067,.107][across]
    const floor=scene.children.find(m=>m.geometry && m.geometry.type==='PlaneGeometry' && m.userData.reefId==='rock')
    if(!floor)return
    sandRay.set(tmp.copy(patch).setZ(0),rel.set(0,0,-1))
    const hit=sandRay.intersectObject(floor,false)[0]
    if(hit)patch.copy(hit.point)
  }
  const grains=new THREE.BufferGeometry(), dust=new Float32Array(30*3), grainsV=[]
  grains.setAttribute('position',new THREE.BufferAttribute(dust,3))
  const cloud=new THREE.Points(grains,new THREE.PointsMaterial({size:.0019,color:0xddca95,transparent:true,opacity:.79,depthWrite:false}))
  cloud.visible=false
  cloud.frustumCulled=false
  scene.add(cloud)
  station.grains=cloud
  function scoop(){
    station.scoops++
    client.bite=1
    client.lastBite=patch.clone()
    client.catches++
    client.velocity.set(0,0,0)
    grainsV.length=0
    for(let i=0;i<dust.length/3;i++){
      client.mouth.toArray(dust,3*i)
      grainsV.push(vec((rand()-.5)*.08,(rand()-.5)*.055,.052+.115*rand()))
    }
    cloud.visible=true
  }
  function settle(dt){
    let active=false
    const a=grains.attributes.position
    for(let i=0;i<grainsV.length;i++){
      const v=grainsV[i]
      v.z-=dt*.27
      tmp.fromBufferAttribute(a,i).addScaledVector(v,dt)
      tmp.x+=dt*school.flowX*.24
      if(tmp.z>patch.z)active=true
      tmp.z=Math.max(tmp.z,patch.z)
      tmp.toArray(dust,3*i)
    }
    a.needsUpdate=true
    cloud.visible=active
  }
  function leave(){
    client.mode='leave'
    client.rest=seconds+1.2+rand()*1.1
    client.need=.06+rand()*.12
    client.demand=.45+rand()*.24
    attendant.rest=seconds+.83+rand()*.71
    attendant.socket=null
  }
  // A wrasse leaves the station facing across the route to the sand.
  // Join the actual poses with a curve tangent to both headings. Advance
  // by distance along the curve, so speed never carries it broadside.
  const course={a:vec(),b:vec(),c:vec(),d:vec(),t:0,speed:0,active:false}
  const ab=vec(),bc=vec(),cd=vec(),tangent=vec(),previous=vec(),bend=vec()
  function lineUp(end,exit,lead,run){
    const r=course
    r.a.copy(client.p)
    r.b.copy(r.a).addScaledVector(client.d,lead)
    r.c.copy(end).addScaledVector(exit,-run)
    r.d.copy(end)
    ab.subVectors(r.b,r.a);bc.subVectors(r.c,r.b);cd.subVectors(r.d,r.c)
    r.t=0
    r.active=true
    r.speed=Math.max(0,client.velocity.dot(client.d))
  }
  function slope(t){
    const a=1-t
    return tangent.copy(ab).multiplyScalar(3*a*a).addScaledVector(bc,6*a*t).addScaledVector(cd,3*t*t)
  }
  function swimCourse(dt,limit){
    const f=client,r=course
    previous.copy(f.p)
    const oldX=f.d.x,oldY=f.d.y
    // At dusk finish the current bend into the lee of the colony.
    // At dawn swim out along the same tangent without reversing.
    if(f.shelter>.51&&r.t<.46)r.restAt=.59
    if(f.shelter<=.51)r.restAt=null
    const stop=r.restAt||1
    const remaining=r.restAt?(stop-r.t)*slope(r.t).length():f.p.distanceTo(r.d)
    // Ease off ahead of a tight bend. The derivative of the tangent
    // gives the angular travel per metre, including the climb.
    const ahead=Math.min(1,r.t+.048)
    const d=slope(ahead)
    bend.copy(ab).multiplyScalar(ahead-1).addScaledVector(bc,1-2*ahead).addScaledVector(cd,ahead)
    const curvature=6*bend.cross(d).length()/Math.max(.00001,d.length()**3)
    // The paired fins trim across-flow. A head current slows progress,
    // and a following current helps the fish coast on the same heading.
    school.current(f.p,water)
    // Short strokes near the substrate give the fish time to line up
    // a bite, then build up speed gradually as it clears the bottom.
    const open=THREE.MathUtils.smoothstep(f.p.z,-.14,.12)
    const cruise=clamp(limit+.62*water.dot(f.d),.17,.306)*(.48+.52*open)
    const speed=Math.min(cruise,1.56/Math.max(1,curvature),Math.sqrt(1.18*remaining),remaining*7.4)
    r.speed+=clamp(speed-r.speed,-.83*dt,.68*dt)
    const step=r.speed*dt
    // Midpoint integration also keeps the first stroke smooth on tight arcs.
    const mid=r.t+.5*step/Math.max(.001,slope(r.t).length())
    const t=r.t=remaining<.00012?stop:Math.min(stop,r.t+step/Math.max(.001,slope(mid).length()))
    const a=1-t
    f.p.copy(r.a).multiplyScalar(a*a*a).addScaledVector(r.b,3*t*a*a)
      .addScaledVector(r.c,3*a*t*t).addScaledVector(r.d,t*t*t)
    f.d.copy(slope(t)).normalize()
    f.velocity.subVectors(f.p,previous).multiplyScalar(1/dt)
    const yaw=Math.atan2(oldX*f.d.y-oldY*f.d.x,oldX*f.d.x+oldY*f.d.y)/dt
    f.turn+=(clamp(yaw/2.12,-1,1)-f.turn)*(1-Math.exp(-dt*11))
    if(r.restAt&&t===stop){
      f.resumeMode=f.mode
      f.mode='rest'
      r.speed=0
    }
    r.active=t<1
    return !r.active
  }
  // At a scoop the snout is against the bottom. Lift it with a slow
  // change of pitch and one short reverse stroke before swimming away.
  function liftFromSand(dt){
    const f=client
    previous.copy(f.p)
    const t=clamp((seconds-f.liftStart-.075)/1.29,0,1)
    const ease=t*t*(3-2*t)
    const pitch=f.dip+(-.04-f.dip)*ease
    f.d.copy(diveAxis).setZ(0).normalize().multiplyScalar(Math.cos(pitch)).setZ(Math.sin(pitch))
    if(t<.69)f.p.addScaledVector(f.d,-.020*Math.sin(Math.PI*t/.69)**2*dt)
    else f.p.addScaledVector(f.d,.046*((t-.69)/.31)**2*dt)
    f.velocity.subVectors(f.p,previous).multiplyScalar(1/dt)
    f.turn*=Math.exp(-dt*8)
    return t>=1
  }
  function wrasse(dt,available){
    const f=client
    f.need=Math.min(1,f.need+dt*.104)
    f.shelter=reefRhythm(school,19)
    if(f.mode==='rest'){
      if(f.shelter>.51){
        f.velocity.set(0,0,0)
        f.turn*=Math.exp(-dt*9)
        f.state='Resting beside the reef'
        finishStroke(f,dt)
        return
      }
      f.mode=f.resumeMode
    }
    const willing=f.shelter<=.51&&available && !startled(f.p,.28) && !f.decline && f.active && fish.includes(f)
    if(f.mode==='hold' && (!willing || f.d.dot(pose)<.94 || f.p.distanceTo(landmark)>.052 ||
       f.until<seconds || f.cleaned>=f.quota))leave()
    if(f.mode==='approach'){
      if(!course.active){
        const returning=f.p.z<.04
        f.bypass=!willing||returning&&!f.bypass&&(f.need<f.demand||rand()<.12)
        aim.copy(landmark)
        if(f.bypass)aim.add(tmp.set(-.024,-.068,-.049))
        lineUp(aim,pose,returning?.325:.166,returning?.309:.172)
      }
      f.state=f.bypass?'Passing the cleaning station':'Approaching the cleaner station'
      if(swimCourse(dt,.275)){
        if(!willing||f.bypass){
          station.declines++
          leave()
        }else{
          f.mode='hold';f.cleaned=0
          f.until=seconds+5+rand()*3
          f.quota=3+Math.floor(4*rand())
          station.visits++
        }
      }
    }else if(f.mode==='hold'||f.mode==='leave'&&!course.active&&seconds<f.rest&&attendant.p.distanceTo(f.p)<.105){
      f.velocity.set(0,0,0)
      f.turn*=Math.exp(-dt*9)
      f.state=f.mode==='hold'?'Holding still to present a flank':'Waiting for the cleaner to clear the flank'
    }else if(f.mode==='leave'||f.mode==='forage'){
      if(!course.active){
        sandPatch()
        // Approach the bite from open water, with room beyond the patch
        // for the head to swing up and the tail to follow it round.
        const bearing=.13+1.4*(patch.x-1.19)
        diveAxis.set(-Math.cos(bearing),-Math.sin(bearing),-1.36).normalize()
        frame(diveAxis)
        aim.copy(patch).addScaledVector(diveAxis,-f.nose).addScaledVector(up,f.drop)
        lineUp(aim,diveAxis,.306,.382)
      }
      if(course.t>.38)f.mode='forage'
      f.state=f.mode==='leave'?'Leaving the cleaning station':'Dipping towards sand to feed'
      if(swimCourse(dt,.274)){
        socket(f,f.mouth)
        if(f.mouth.distanceTo(patch)<.0014)scoop()
        f.mode='rise';f.liftStart=seconds;f.dip=Math.asin(f.d.z)
      }
    }else{
      f.state=f.bite>.64?'Scooping sand and releasing grains':'Rising from the sand'
      if(liftFromSand(dt))f.mode='approach'
    }
    if(f.shelter>.51)f.state='Moving to cover'
    finishStroke(f,dt)
  }
  function clean(dt,willing){
    const f=attendant
    const held=willing && client.mode==='hold' && client.d.dot(pose)>.94 && client.velocity.length()<.042
    if(!held){
      f.socket=null
      f.bite=0
    }
    if(held && seconds>f.rest){
      if(!f.socket){
        let index=Math.floor(rand()*sockets.length)
        if(index===f.last)index=(index+1)%sockets.length
        f.last=index
        f.socket=sockets[index]
      }
      const s=f.socket
      frame(client.d)
      target.copy(client.p).addScaledVector(client.d,s.x).addScaledVector(side,s.y).addScaledVector(up,s.z)
      axis.copy(client.d).multiplyScalar(.8).addScaledVector(side,.74).addScaledVector(up,-.24).normalize()
      aim.copy(target).addScaledVector(axis,-f.nose)
      facing.copy(axis)
      f.state='Lining up with the wrasse’s flank'
      if(f.mouth.distanceTo(target)<.002 && f.d.dot(axis)>.989){
        f.bite=1
        f.catches++
        client.cleaned++
        f.lastBite=target.clone()
        f.error=f.mouth.distanceTo(target)
        f.rest=seconds+.29+rand()*.37
        f.socket=null
      }
    }else if(held){
      aim.copy(f.lastBite || landmark).addScaledVector(axis,-f.nose-.017)
      facing.copy(axis)
      f.state='Picking at the flank, then backing away'
    }else{
      if(!f.until || f.until<seconds){
        f.until=seconds+.45+rand()*.73
        f.lean=(rand()-.5)*.116
        f.height=(rand()-.35)*.061
      }
      if(client.mode==='leave'){
        aim.copy(landmark).add(tmp.set(-.093+f.lean*.22,-.089,.123+f.height*.3))
      }else if(client.mode==='approach'||client.mode==='rise'){
        aim.copy(landmark).add(tmp.set(.11+f.lean*.35,-.092,.067+f.height*.45))
      }else{
        aim.copy(landmark).add(tmp.set(f.lean,-.103,f.height))
        if(school.neighbours){
          aim.x+=.138*Math.sin(seconds*1.04)
          aim.y-=.068*(1+Math.cos(seconds*1.04))
          aim.z+=.058*Math.sin(seconds*1.69)
        }
      }
      facing.subVectors(aim,f.p)
      if(facing.length()<.014)facing.set(.94,.32,.15)
      f.state=seconds<f.rest ? 'Returning to the station' : client.mode==='forage'&&school.neighbours?
        'Circling above the cleaning station':'Signalling above the station'
    }
    steer(f,dt,.18,5.15,12)
  }
  function step(dt,time){
    if(!(dt>0))return
    seconds+=dt
    sampleFlank()
    attendant.shelter=reefRhythm(school,18)
    const available=attendant.shelter<.62&&attendant.active && fish.includes(attendant) && !startled(landmark,.28)
    wrasse(dt,available)
    if(available)clean(dt,client.active && fish.includes(client))
    else{
      attendant.socket=null
      attendant.bite=0
      aim.copy(landmark).add(tmp.set(-.1,-.014,-.081))
      facing.set(-1,.1,.03)
      if(attendant.shelter>.6&&aim.distanceTo(attendant.p)<.025)facing.copy(attendant.d).setZ(0)
      attendant.state=attendant.shelter>.6?'Resting under cover':'Taking cover near the station'
      steer(attendant,dt,.17,5.15)
    }
    for(const f of group)humbug(f,dt)
    cling(dt,fish)
    if(cloud.visible)settle(dt)
  }
  return station
}

// Rim centres and axes come from the Blender cup rings. Each tentacle
// bends from its own attachment. The supporting skeleton stays fixed.
window.openFringe=function(colony,id,count,seconds,flow,shade,retreat){
  const T=THREE
  const n=id!=='12'?6:5, stride=n*3+1
  const mesh=new T.Mesh(makeFringe(colony.geometry),new T.MeshBasicMaterial({vertexColors:true,side:T.DoubleSide}))
  const material=mesh.material
  function makeFringe(g){
    const pts=g.attributes.position
    const pos=[],attach=[],idx=[],pigment=[]
    const vec=()=>new T.Vector3(),root=vec(),axis=vec(),u=vec(),v=vec(),point=vec(),offset=vec(),radial=vec()
    let seed=+id
    const rand=()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296}
    // The reduced staghorn meshes retain surface normals but lose the
    // ordered rim rings and tentacles. Place a crown on an actual exposed
    // vertex in each sampled area. The study mesh has its own 225 crowns.
    const occupied=new Set()
    const first=count ? pts.count-count*stride : 0
    for(let i=first;i<pts.count;i+=count?stride:1){
      if(count){
        if(rand()>Math.min(.77,390/count))continue
        axis.set(0,0,0)
        for(let j=0;j<n;j++)axis.add(point.fromBufferAttribute(pts,i+n+j)).sub(point.fromBufferAttribute(pts,i+j))
        axis.normalize()
        if(axis.z<-.14)continue
        root.fromBufferAttribute(pts,i+3*n)
      }else{
        if(occupied.size>=225)break
        const index=Math.floor(rand()*pts.count)
        root.fromBufferAttribute(pts,index)
        axis.fromBufferAttribute(g.attributes.normal,index).normalize()
        if(root.z<.03||axis.z<-.14||axis.lengthSq()<.99)continue
        const cell=Math.floor(root.x*100)+64*Math.floor(root.y*100)+4096*Math.floor(root.z*100)
        if(occupied.has(cell))continue
        occupied.add(cell)
      }
      u.set(1,0,0)
      if(Math.abs(axis.x)>.9)u.set(0,1,0)
      u.cross(axis).normalize()
      v.crossVectors(axis,u)
      const r=(id==='11' ? .0006 : id==='21' ? .00071 : .00043)*(.79+rand()*.55)
      const start=rand()*6.28
      for(let k=0;k<12;k++){
        const a=start+k*Math.PI/6
        radial.copy(u).multiplyScalar(Math.cos(a)).addScaledVector(v,Math.sin(a))
        offset.crossVectors(radial,axis)
        const j=pos.length/3
        const reach=1.66+rand()*.49
        for(const [h,w,side] of [[0,.36,0],[.57,.81,-.166],[.59,.87,.166],[1,1.26,0]]){
          point.copy(root).addScaledVector(axis,r*reach*h).addScaledVector(offset,r*side).addScaledVector(radial,!count&&h===0?0:r*w)
          pos.push(point.x,point.y,point.z)
          attach.push(root.x,root.y,root.z,h)
          pigment.push(.55+.37*h,.35+.46*h,.25+.38*h)
        }
        idx.push(j,j+1,j+2,j+1,j+2,j+3)
      }
    }
    const fringe=new T.BufferGeometry()
    fringe.setAttribute('position',new T.Float32BufferAttribute(pos,3))
    fringe.setAttribute('anchor',new T.Float32BufferAttribute(attach,4))
    fringe.setAttribute('color',new T.Float32BufferAttribute(pigment,3))
    fringe.setIndex(idx)
    return fringe
  }
  const exposure={value:new T.Vector2(1,1)}
  colony.userData.exposure=exposure
  material.onBeforeCompile=shader=>{
    Object.assign(shader.uniforms,{seconds,flow,shade,retreat,exposure,nightExtension:colony.userData.nightExtension})
    shader.vertexShader='attribute vec4 anchor;uniform vec3 shade;uniform vec2 exposure;uniform float seconds,flow,retreat,nightExtension;\n'+shader.vertexShader.replace('#include <begin_vertex>',[
       'float retract=retreat*(1.-smoothstep(.019,.072,distance(anchor.xyz,shade)));',
       'float flowAtCup=flow*mix(exposure.x,exposure.y,smoothstep(-.08,.08,anchor.x));',
       'retract=max(retract,smoothstep(.125,.23,abs(flowAtCup)));',
       'float flick=sin(2.4*seconds+anchor.x*515.+anchor.y*419.);',
       'vec3 transformed=mix(anchor.xyz,position,(1.-retract*.98)*(1.+.32*nightExtension));',
       'transformed.x+=anchor.w*anchor.w*(.000079*flick+.0018*flowAtCup)*(1.-retract);'
    ].join('\n'))
  }
  mesh.name='Coral polyps'
  mesh.userData=colony.userData
  colony.add(mesh)
  if(id==='21'){
    const cache=new WeakMap([[colony.geometry,mesh.geometry]])
    colony.userData.refreshFringe=()=>{
      const g=colony.geometry
      mesh.visible=!g.userData.master
      if(!mesh.visible)return
      if(!cache.has(g)){
        const fringe=makeFringe(g)
        cache.set(g,fringe)
        g.addEventListener('dispose',()=>fringe.dispose())
      }
      mesh.geometry=cache.get(g)
    }
  }
}
