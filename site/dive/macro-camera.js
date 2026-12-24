/* Inspect a real Acropora branch without moving the colony or any swimmers.
   Z is up. All lengths are metres. Construct before swapping in the fine mesh. */
window.createMacroCamera = function createMacroCamera(camera,reef,swimmers) {
  'use strict'
  const V=THREE.Vector3, clamp=THREE.MathUtils.clamp
  const specimen=reef.corals[0], geo=specimen.geometry
  const pos=geo.attributes.position, indices=geo.index.array
  // The reference view sits between two shoots. The second centres exposed polyps.
  const poses=[[-0.191006,-0.136491,0.2151,-1.949,0.958,0.041,0.139],[-0.114,-0.084,0.243,0.146,0.421,0.033,0.04]]
  const reference=new V(...poses[0]),offset=new V(.048,-.14,.061)
  const arm=offset.length(), bearing=Math.atan2(offset.x,-offset.y)
  const inclination=Math.asin(offset.z/arm)
  const tips=[], stems=[], v=new V()
  specimen.updateWorldMatrix(true,false)

  // export_reef.py builds the original upper shoots as eight-sided rings with
  // a duplicate UV seam and a six-triangle fan at the bottom of the axial cup.
  // Read these once. Ring centres provide cheap clearance tests while orbiting.
  function ring(first) {
    const centre=new V()
    for(let j=0;j<8;j++) centre.add(v.fromBufferAttribute(pos,first+j))
    return centre.multiplyScalar(.125).applyMatrix4(specimen.matrixWorld)
  }
  for(let i=0;i+17<indices.length;i+=3) {
    const n=indices[i]
    if(n<45 || n+8>=pos.count || indices[i+1]!==n+1 || indices[i+2]!==n+2 ||
       indices[i+15]!==n || indices[i+17]!==n+7)continue
    const lip=ring(n)
    if(lip.z<.196 || lip.distanceTo(v.fromBufferAttribute(pos,n).applyMatrix4(specimen.matrixWorld))>.0025)continue
    const focus=ring(n-45)
    if(focus.z>=.212 && lip.z>focus.z)tips.push({lip,focus})
    // Includes radial cups and a small safety margin between successive rings.
    let prev=lip
    for(let j=0;j<=9 && n>=9*j;j++) {
      const index=n-j*9, at=ring(index)
      if(at.z<.193 || at.distanceToSquared(prev)>.00055)break
      const radius=at.distanceTo(v.fromBufferAttribute(pos,index).applyMatrix4(specimen.matrixWorld))+.0038
      stems.push({lip,at,radius})
      if(at.distanceToSquared(prev)>.000025)
        stems.push({lip,at:at.clone().lerp(prev,.5),radius})
      prev=at
    }
  }
  const savedPosition=new V(), savedRotation=new THREE.Quaternion(), savedUp=new V()
  const direction=new V(), origin=new V(), aim=new V(), right=new V(), delta=new V()
  let savedZoom=1,savedNear=.006,tip=null,obstructions=[]
  let composition=null,centreYaw=0,roll=0
  let yaw=0, pitch=0, goalYaw=0, goalPitch=0, range=arm, span=.045, goalSpan=.041
  const macro={origin,reference,polypCentre:new V(...poses[1]),enter,leave,look,dolly,step,active:false,reduced:false}

  function sight(yaw,pitch) {
    direction.set(Math.sin(yaw)*Math.cos(pitch),-Math.cos(yaw)*Math.cos(pitch),Math.sin(pitch))
  }
  function open(angle,tilt) {
    sight(angle,tilt)
    for(const stem of obstructions) {
      delta.subVectors(stem.at,origin)
      const along=delta.dot(direction)
      if(along<.002 || along>arm+.01)continue
      if(delta.lengthSq()-along*along < stem.radius*stem.radius)return false
    }
    return true
  }

  // Shorten the arm in front of a passing body, then ease it back out.
  // Keep the width at the focal plane constant throughout this correction.
  function clearRange() {
    let limit=arm
    for(const f of swimmers) {
      delta.subVectors(f.position,origin)
      const along=delta.dot(direction)
      const radius=.052*(f.scale.x ?? f.scale)+.007
      if(along<=0 || along>arm+radius+.022)continue
      const radial=Math.sqrt(Math.max(0,delta.lengthSq()-along*along))
      if(radial>radius+.022)continue
      const safe=along-Math.sqrt(Math.max(0,radius*radius-radial*radial))
      const weight=clamp((radius+.022-radial)/.022,0,1)
      limit=Math.min(limit,arm+(safe-arm)*weight)
    }
    return limit
  }
  function enter(worldHitPoint,polypView=false) {
    const hit=worldHitPoint || reference
    if(!macro.active) {
      savedPosition.copy(camera.position)
      savedRotation.copy(camera.quaternion)
      savedUp.copy(camera.up)
      savedZoom=camera.zoom
      savedNear=camera.near
    }
    composition=worldHitPoint?null:poses[Number(polypView)]
    macro.polyps=polypView
    centreYaw=bearing;roll=0
    if(composition){
      origin.fromArray(composition)
      yaw=goalYaw=centreYaw=composition[3]
      pitch=goalPitch=composition[4]
      roll=composition[6]
      obstructions=stems.filter(s=>origin.distanceToSquared(s.at)<.031&&s.at.distanceToSquared(origin)>.0001)
      sight(yaw,pitch)
      if(clearRange()<.034){composition=null;centreYaw=bearing;roll=0}
    }
    if(!composition){
      // Search from the clicked branch outward, never across neighbouring colonies.
      tips.sort((a,b)=>a.focus.distanceToSquared(hit)-b.focus.distanceToSquared(hit))
      tip=null
      for(const candidate of tips) {
        origin.copy(candidate.focus)
        obstructions=stems.filter(s=>s.lip!==candidate.lip && origin.distanceToSquared(s.at)<.031)
        for(const tilt of [inclination,.59,.79,1.02]) {
          const preferred=bearing
          if(open(preferred,tilt) && clearRange()>.055) {
            tip=candidate
            yaw=goalYaw=preferred
            pitch=goalPitch=tilt
            break
          }
        }
        if(tip)break
      }
      if(!tip) {
        leave()
        return false
      }
    }
    camera.up.set(0,0,1)
    camera.near=.002
    macro.active=true
    range=clearRange()
    // Cut to a clear viewing position, then magnify optically. A straight
    // flight from an arbitrary diver position could pass through the reef.
    goalSpan=composition?composition[5]:.045
    span=macro.reduced?goalSpan:.088
    step(0)
    return true
  }
  function leave() {
    if(!macro.active)return
    macro.active=false
    camera.position.copy(savedPosition)
    camera.quaternion.copy(savedRotation)
    camera.up.copy(savedUp)
    camera.zoom=savedZoom
    camera.near=savedNear
    camera.updateProjectionMatrix()
    camera.updateMatrixWorld()
  }
  function look(dx,dy) {
    if(!macro.active)return
    goalYaw=clamp(goalYaw+dx,centreYaw-.71,centreYaw+.71)
    goalPitch=clamp(goalPitch+dy,.27,1.1)
  }
  function dolly(factor) {
    if(macro.active)goalSpan=clamp(goalSpan*Math.exp(factor*5),.024,.105)
  }
  function step(dt) {
    if(!macro.active)return
    const smooth=macro.reduced?1:1-Math.exp(-10*dt)
    const nextYaw=yaw+(goalYaw-yaw)*smooth, nextPitch=pitch+(goalPitch-pitch)*smooth
    if(nextYaw!==yaw || nextPitch!==pitch) {
      if(open(nextYaw,nextPitch)) { yaw=nextYaw; pitch=nextPitch }
      else if(open(nextYaw,pitch)) {yaw=nextYaw;goalPitch=pitch}
      else if(open(yaw,nextPitch)) {pitch=nextPitch;goalYaw=yaw}
      else {goalYaw=yaw;goalPitch=pitch}
    }
    sight(yaw,pitch)
    const safe=clearRange()
    range=Math.min(safe,range+(arm-range)*(1-Math.exp(-3*dt)))
    if(range<.026) {
      // Keep a usable working distance even if a fish comes very close.
      for(const alt of [1.07,.84,.62,.34]) {
        if(open(yaw,alt) && clearRange()>.035) {
          pitch=goalPitch=alt
          range=clearRange()
          break
        }
      }
      if(range<.026){leave();return}
    }
    span+=(goalSpan-span)*(macro.reduced?1:1-Math.exp(-6.5*dt))
    macro.distance=range
    camera.position.copy(origin).addScaledVector(direction,range)
    // Zoom, rather than fov, leaves the diver's resize policy intact.
    const height=span/Math.min(1,camera.aspect)
    camera.zoom=2*range*Math.tan(camera.fov*Math.PI/360)/height
    camera.updateProjectionMatrix()
    right.set(Math.cos(yaw),Math.sin(yaw),0)
    if(composition)aim.copy(origin)
    else aim.copy(origin).lerp(tip.lip,.32*clamp((.043-span)/.019,0,1))
    if(!composition&&camera.aspect>1.2)aim.addScaledVector(right,.043*span*camera.aspect)
    camera.lookAt(aim)
    if(roll)camera.rotateZ(roll)
    camera.updateMatrixWorld()
  }
  return macro
}
