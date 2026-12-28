// Local behaviour for reef residents. World units are metres, +Z up, +X along the fish.
// Habitat resources stay live. Move a point or set active=false to close a patch or perch.
(function () {
  'use strict'
  const V = THREE.Vector3
  const clamp=(x,a,b)=>Math.max(a,Math.min(b,x))
  const point=s=>s.point || s
  const open=s=>s && s.active!==false && !s.blocked
  const edible=(s,id)=>open(s) && !s.depleted && s.live!==false &&
    (!s.kind || s.kind===(id==='09'?'polyp':'turf'))
  const traits={
    '02':{length:.031,drop:.00036,radius:.004,swim:.069,turn:4.9,home:'02',act:'perch'},
    '07':{length:.095,drop:.00081,radius:.018,swim:.19,turn:4.5,home:'06',act:'guard'},
    '09':{length:.128,nose:.064,drop:.02037,radius:.032,swim:.175,turn:3.55,home:'09',act:'peck'},
    '10':{length:.230,nose:.115,drop:.01416,side:-.00079,radius:.041,swim:.205,turn:2.85,home:'10',act:'graze'}
  }

  window.createResidents=function(reef,school,homes,variant=0) {
    let seed=(7307^variant)>>>0, seconds=0
    function random(){seed=(Math.imul(seed,1664525)+1013904223)>>>0; return seed/4294967296}
    const fish=[], obstacles=reef.obstacles || []
    const offset=new V(), n=new V(), water=new V(), avoid=new V(), desired=new V(), gaze=new V()
    const tmp=new V(), aim=new V(), next=new V(), drift=new V()
    const patches=f=>f.ground?.food||homes['patches'+f.id]||[homes[f.id]]
    const feedingColony=reef.corals && reef.corals[3]
    const snoutRay=new THREE.Raycaster()
    const waits=new WeakMap()
    const behaviours={perch,guard,peck:feed,graze:feed}

    // Sample resting sites by actual stem contact, inside the host's coarse collision shell.
    // A short swept-body clearance test filters unsupported and obstructed perches.
    const stems=[], host=reef.corals && reef.corals[0]
    function findSites(){
      if(homes.perches02) return homes.perches02
      if(host && host.geometry) {
        host.updateMatrixWorld()
        const a=host.geometry.attributes.position
        for(let i=0;i<a.count;i++){
          tmp.fromBufferAttribute(a,i).applyMatrix4(host.matrixWorld)
          if(tmp.distanceToSquared(homes['02'])<.105*.105) stems.push(tmp.clone())
        }
      }
      const sites=[]
      for(let i=0;i<800 && sites.length<58 && stems.length;i++){
        const p=homes['02'].clone().add(tmp.set((random()-.5)*.12,(random()-.5)*.104,(random()-.45)*.056))
        const d=new V(random()-.5,-.45,random()*.28-.08).normalize()
        let dist=.008*.008
        for(const v of stems){
          offset.subVectors(v,p)
          offset.addScaledVector(d,-clamp(offset.dot(d),-.009,.009))
          dist=Math.min(dist,offset.lengthSq())
          if(dist<.004*.004) break
        }
        if(dist>=.004*.004 && dist<.006*.006) sites.push({point:p,d})
      }
      return sites.length>=2 ? sites : [-1,1].map(j=>homes['02'].clone().add(new V(j*.016,0,0)))
    }
    const sites=findSites()
    // Transform the segment into the rock's unit sphere. The closest point
    // includes both ends, so even a target buried just inside a rock is rejected.
    function clearSegment(a,b,pad=0,host=null){
      for(const rock of obstacles){
        if(rock===host)continue
        const rx=rock[3]+pad, ry=rock[4]+pad, rz=rock[5]+pad
        if(rock[0]+rx<Math.min(a.x,b.x)||rock[0]-rx>Math.max(a.x,b.x)||
           rock[1]+ry<Math.min(a.y,b.y)||rock[1]-ry>Math.max(a.y,b.y)||
           rock[2]+rz<Math.min(a.z,b.z)||rock[2]-rz>Math.max(a.z,b.z))continue
        const x=(a.x-rock[0])/rx, y=(a.y-rock[1])/ry, z=(a.z-rock[2])/rz
        const u=(b.x-a.x)/rx, v=(b.y-a.y)/ry, w=(b.z-a.z)/rz
        const t=clamp(-(x*u+y*v+z*w)/Math.max(1e-15,u*u+v*v+w*w),0,1)
        if((x+t*u)**2+(y+t*v)**2+(z+t*w)**2<=1)return false
      }
      return true
    }
    // The host is a coarse envelope around the entire coral. Its branch
    // surfaces are sampled below. Test all other rocks, including new ones.
    const openPerch=(f,s)=>open(s)&&clearSegment(f.p,point(s),f.r,obstacles[0])
    function reachable(f,s){
      const length=f.p.distanceTo(point(s))
      if(length>.055) return false
      const steps=Math.max(3,Math.ceil(length/.003))
      for(let i=0;i<=steps;i++){
        tmp.lerpVectors(f.p,point(s),i/steps)
        aim.lerpVectors(f.d,s.d || f.d,i/steps).normalize()
        for(const v of stems){
          offset.subVectors(v,tmp)
          if(offset.lengthSq()>.0002) continue
          offset.addScaledVector(aim,-clamp(offset.dot(aim),-.009,.009))
          if(offset.lengthSq()<.00395*.00395) return false
        }
      }
      return true
    }
    function add(id,scale,x,y,z,dx,dy,dz){
      const t=traits[id], home=homes[t.home], d=new V(dx,dy,dz).normalize()
      const p=home.clone().add(new V(x,y,z))
      const f={id,scale,p,d,home,t,r:t.radius*scale,nose:(t.nose || .5*t.length)*scale,
        drop:(t.drop || 0)*scale,
        phase:random()*6.28,state:'Settling near shelter',turn:0,speed:0,bite:0,catches:0,
        mouth:p.clone().addScaledVector(d,.5*t.length*scale),lastBite:new V(),
        velocity:new V(),goal:p.clone(),bearing:d.clone(),spot:null,until:0,rest:0,alarm:0,
        previous:null,close:false,mode:'',age:0}
      if(id==='02'){
        const partner=fish[0]
        let best=Infinity
        for(const s of sites){
          if(!open(s) || (partner && point(s).distanceTo(partner.p)<.023)) continue
          const score=p.distanceTo(point(s))
          if(score<best){best=score; f.spot=s}
        }
        if(f.spot){p.copy(point(f.spot)); if(f.spot.d) d.copy(f.spot.d)}
        f.until=1+random()*4
      }
      fish.push(f)
    }
    add('02',1,-.015,0,0,.35,-1,.1)
    add('02',.88,.019,0,0,-.6,-1,.12)
    add('07',1,-.043,-.013,.024,-1,-.25,.15)
    add('07',.78,.041,.006,.009,1,-.3,.1)
    add('09',1,-.107,-.033,.111,1,-.12,-.1)
    add('10',1,.175,.012,.16,-1,-.1,-.16)
    fish.find(f=>f.id==='10').rest=1.4+random()

    function alarmFrom(f,p,r,threat) {
      const dist=offset.subVectors(f.p,p).length()
      if(dist>r*1.8) return
      if(dist<r && threat) f.alarm=.65
      if(dist<r*1.5) avoid.addScaledVector(offset.normalize(),clamp((1.5-dist/r)*1.4,0,1))
      if(dist<r*.8) f.close=true
    }
    function sense(f,dt){
      f.close=false
      f.alarm=Math.max(0,f.alarm-dt)
      avoid.set(0,0,0)
      for(const other of fish) if(other!==f)
        alarmFrom(f,other.p,f.r+other.r+.017,other.id!==f.id && other.r>f.r)
      for(const other of school.fish)
        alarmFrom(f,other.position,f.r+.041*(other.scale || 1),f.id==='02')
      if(school.disturbance) alarmFrom(f,school.disturbance,.21,true)
      if(school.current) school.current(f.p,water)
      else water.set(school.flowX || 0,0,0)
      f.age+=dt
      f.bite=Math.max(0,f.bite-dt*4)
    }

    // Inspect a nearby branch without leaving the refuge. Only commit to
    // a short peck if the belly and the return path both clear the stems.
    function inspectBranch(f,partner){
      const candidate={point:new V(),d:f.d.clone()}
      const contact=snout(f,f.d,new V())
      let best=.56*f.t.length*f.scale,chosen
      for(const stem of stems){
        const gap=stem.distanceTo(f.mouth)
        if(gap>=best||offset.subVectors(stem,f.mouth).dot(f.d)<-.01)continue
        candidate.point.copy(stem).sub(contact)
        if(candidate.point.distanceTo(partner.p)<.022||!openPerch(f,candidate)||!reachable(f,candidate))continue
        chosen=stem;best=gap
      }
      if(chosen){
        f.pick=chosen
        f.reachUntil=seconds+1.1
      }
      f.rest=seconds+2.8+random()*3.4
    }
    function perch(f){
      const partner=fish[0]===f ? fish[1] : fish[0]
      const crowded=f.alarm>0 || f.close
      const arrived=f.spot && f.p.distanceToSquared(point(f.spot))<.002*.002
      if(!openPerch(f,f.spot) || (seconds>f.until&&(f.shelter<.54||f.until===-1)) || (crowded && arrived && f.age>1.5)){
        let best=Infinity, chosen=null
        const partnerGoal=partner.spot ? point(partner.spot) : partner.p
        for(const s of sites) {
          if(s===f.spot || !open(s)) continue
          const p=point(s), dist=f.p.distanceTo(p)
          if(dist<.009 || p.distanceTo(partnerGoal)<.021) continue
          const score=dist+random()*.02+f.shelter*2*(p.z-f.p.z)+(crowded ? p.z-f.p.z-offset.subVectors(p,f.p).dot(avoid) : 0)
          if(score<best && openPerch(f,s) && reachable(f,s)){best=score; chosen=s}
        }
        if(chosen){
          f.spot=chosen
          f.hop=f.p.distanceTo(point(chosen))
          f.bearing.copy(f.d)
        }
        // Count the longer, careful lateral shuffle as travel before the perch.
        f.until=seconds+4+random()*9+(f.hop||0)/(.64*f.t.length*f.scale)
        f.age=0
      }
      desired.copy(openPerch(f,f.spot) ? point(f.spot) : f.p)
      const feeding=school.neighbours&&!crowded&&f.shelter<.35&&school.appetite>0
      if(!feeding||seconds>f.reachUntil)f.pick=null
      if(feeding&&!f.pick&&arrived&&seconds>f.rest&&seconds+1<f.until)inspectBranch(f,partner)
      if(f.pick){
        gaze.copy(f.d)
        desired.copy(f.pick).sub(snout(f,f.d,tmp))
        f.state='Inspecting the surface of a branch'
        if(f.mouth.distanceTo(f.pick)<.00085){
          f.lastBite.copy(f.pick)
          f.catches++;f.bite=1;f.pick=null
          f.pickedUntil=seconds+.075
          f.state='Picking at the branch'
        }
        return
      }
      if(desired.distanceTo(f.p)>.003){
        f.state=f.bite>0?'Backing into the coral gap':'Hopping to a gap between branches'
        gaze.lerpVectors(f.bearing,f.spot.d || f.d,clamp(1-desired.distanceTo(f.p)/(f.hop || .01),0,1))
      }else{
        f.state=f.bite>0?'Picking at the branch':'Braced between branches, fanning fins'
        gaze.copy(f.spot && f.spot.d || f.d)
      }
    }

    function bite(f,s){
      f.catches++
      f.bite=1
      f.pickedUntil=seconds+(f.id==='07' ? .038 : .084)
      f.lastBite.copy(point(s))
      f.previous=s
      f.spot=null
      if(homes.onBite) homes.onBite(f,s)
    }
    function availablePlankton(f,p){
      return open(p)&&p.live!==false&&!p.depleted&&clearSegment(f.mouth,p)
    }
    function guard(f){
      const range=school.neighbours?1.42:1
      const danger=f.alarm>0 || f.p.distanceTo(f.home)>.168*range
      const canHunt=f.shelter<.34&&!danger && school.appetite>0 && seconds>f.rest
      if(!canHunt || (f.spot && (f.spot.distanceTo(f.home)>.153*range || seconds>f.until ||
          !school.food?.includes(f.spot) || !availablePlankton(f,f.spot)))){
        if(f.spot) f.rest=seconds+.8
        f.spot=null
      }
      if(!f.spot && canHunt && seconds>f.rest){
        let best=.125*range
        for(const food of school.food || []){
          if(food.z<f.home.z+.018 || food.distanceToSquared(f.home)>(.135*range)**2) continue
          const score=food.distanceTo(f.mouth)+.035*(1-offset.subVectors(food,f.p).normalize().dot(f.d))
          if(score<best && availablePlankton(f,food) && !fish.some(other=>other.spot===food)){best=score;f.spot=food}
        }
        if(f.spot){f.until=seconds+1.15*range;f.age=0}
      }
      if(f.spot){
        f.state='Making a short trip for plankton'
        const food=f.spot, gap=f.mouth.distanceTo(food)
        if(gap<.0035 && offset.subVectors(food,f.mouth).dot(f.d)>-.0015){
          bite(f,food)
          if(school.replenish)school.replenish(food)
          else food.set(school.flowX>0?-.599:.599,1.45*random()-.45,.085+.485*random())
          f.rest=seconds+1.3+random()*1.9
        }else{
          if(school.current) school.current(food,drift)
          else drift.copy(water)
          // Intercept a drifting grain a fraction of a swim ahead. As the
          // mouth closes in, converge on the particle's actual location.
          aim.copy(food).addScaledVector(drift,Math.min(.205,.78*gap/f.t.swim))
          gaze.subVectors(aim,f.p).normalize()
          desired.copy(aim).addScaledVector(gaze,-f.nose)
          f.mode='hunt'
          return
        }
      }
      if(f.shelter>.34&&!danger){
        f.mode='host'
        const side=f.scale<1?1:-1
        desired.copy(f.home).add(tmp.set(side*(.042+.005*Math.sin(seconds*1.3)),.008*Math.cos(seconds*.97+side),.007+.004*Math.sin(seconds*2.03)))
        gaze.copy(f.d).setZ(.025)
        if(desired.distanceTo(f.p)>.063)gaze.subVectors(desired,f.p)
        f.state='Fanning close to the anemone'
        return
      }
      const mode=danger || f.mode==='hunt' || f.p.distanceTo(f.home)>(f.mode==='return' ? .059 : .09) ? 'return' : 'scull'
      if(mode!==f.mode || seconds>f.until){
        f.mode=mode
        const side=f.scale<1?1:-1
        f.goal.set(side*(.017+.035*random()),(random()-.5)*.058,random()*(danger ? .018 : .044))
        f.bearing.set(side*.68-water.x*4,random()*1.7-1.1,random()*.48-.16).normalize()
        f.until=seconds+.7+random()*1.2
      }
      desired.copy(f.home).add(f.goal)
      gaze.copy(f.bearing)
      if(mode==='return' && f.p.distanceTo(desired)>.04) gaze.subVectors(desired,f.p)
      f.state=f.bite>0?'Taking a drifting speck':mode==='return'?'Returning to the anemone':'Sculling among the tentacles'
    }

    // Local +X points forwards and +Z is dorsal. Keep mouth registration while pitching.
    function snout(f,d,out){
      const h=Math.hypot(d.x,d.y)
      out.copy(d).multiplyScalar(f.nose+f.drop*d.z/h).setZ(f.nose*d.z-f.drop*h)
      // The leading edge of the parrotfish beak is slightly off-centre.
      if(f.t.side){
        out.x-=d.y*f.t.side*f.scale/h
        out.y+=d.x*f.t.side*f.scale/h
      }
      return out
    }
    function terrain(f,p,buffer,push){
      const r=f.r+buffer
      for(const b of obstacles){
        if(f.id==='02' && b===obstacles[0]) continue
        const x=p.x-b[0], y=p.y-b[1], z=p.z-b[2]
        if(Math.abs(x)>b[3]+r || Math.abs(y)>b[4]+r || Math.abs(z)>b[5]+r) continue
        const q=Math.hypot(x/b[3],y/b[4],z/b[5])
        n.set(x/(b[3]*b[3]),y/(b[4]*b[4]),z/(b[5]*b[5]))
        const gap=q*(q-1)/Math.max(1e-8,n.length())
        if(gap>=r) continue
        if(!push) return false
        n.normalize()
        p.addScaledVector(n,r-gap)
        f.velocity.addScaledVector(n,-Math.min(0,n.dot(f.velocity)))
      }
      return true
    }
    function selectFood(f){
      let best=Infinity
      const grazer=f.id==='10'
      const colony=f.ground?.mesh||feedingColony
      for(const s of patches(f)){
        if(!edible(s,f.id) || waits.get(s)>seconds) continue
        const p=point(s)
        if(grazer&&school.turf){
          const site=school.turf.get(p)
          if(!site?.open||site.ready>seconds||school.occupied(f,p))continue
        }
        const dist=p.distanceTo(f.p)
        if(dist>(grazer ? .65 : .44)) continue
        const cost=dist+random()*.11+(s===f.previous ? .19 : 0)
        if(cost>=best) continue
        // Aim from the free side of this particular patch, testing room to lower the head.
        const yaw=Math.atan2(p.y-f.p.y,p.x-f.p.x)
        // Test a near-forward peck first when a patch lies under the
        // body. A fish can dip and back up without reversing its nose.
        const now=Math.atan2(f.d.y,f.d.x)
        const turn=Math.atan2(Math.sin(yaw-now),Math.cos(yaw-now))
        const lead=now+turn*clamp((dist-.051)/.204,0,1)
        for(let j=0;j<6;j++){
          const a=j===0?lead:j===1?yaw:yaw+random()*6.28
          tmp.set(Math.cos(a),Math.sin(a),-(grazer ? .66 : .93)-random()*.49).normalize()
          next.copy(p).sub(snout(f,tmp,aim))
          if(!terrain(f,next,.0005,false)) continue
          if(!grazer && colony?.isMesh){
            snoutRay.far=aim.length()-.002
            snoutRay.set(next,aim.normalize())
            if(snoutRay.intersectObject(colony,false).length) continue
          }
          best=cost
          f.spot=s
          f.bearing.copy(tmp)
          // A larger grazer needs extra room and time for a second,
          // shallower approach before abandoning an otherwise open patch.
          f.until=seconds+dist/f.t.swim+(grazer?6.1:4.6)
          break
        }
      }
    }
    function feed(f){
      const grazer=f.id==='10', danger=f.alarm>0
      const retreat=f.shelter>.46&&!(seconds<f.pickedUntil)
      if(f.grounds){
        f.ground??=f.grounds[0]
        f.leaveAfter??=grazer?2:3
        f.moveBy??=seconds+17
        if(retreat&&f.ground!==f.grounds[0]){
          f.ground=f.grounds[0];f.travelling=true
        }else if(!retreat&&!danger&&!f.travelling&&!f.spot&&school.appetite>0&&f.bite===0&&
          (f.catches>=f.leaveAfter||seconds>f.moveBy)){
          const i=f.grounds.indexOf(f.ground)
          f.ground=f.grounds[(i+1)%f.grounds.length]
          f.travelling=true
        }
        if(f.travelling){
          f.spot=null;f.mode='cross'
          const target=f.ground.food[0]||f.home
          if(school.crossReef(f,target,desired,gaze)){
            f.state=retreat?'Heading back to shelter':grazer?'Crossing the reef to fresh turf':'Swimming to another coral head'
            return
          }
          f.travelling=false
          f.leaveAfter=f.catches+2+Math.floor(2*random())
          f.moveBy=seconds+17
          f.rest=seconds
        }
        if(retreat)f.moveBy=seconds+15
      }
      const centre=f.ground?.food[0]||f.home
      if(retreat){
        f.spot=null
        f.mode='cover'
        desired.copy(f.home).add(grazer?tmp.set(-.144,.085,.047):tmp.set(.081,.032,.039))
        const away=desired.distanceTo(f.p)>.051
        gaze.copy(f.d).setZ(.01)
        if(away)gaze.subVectors(desired,f.p)
        f.state=away?'Leaving the feeding patch':grazer?'Resting beside the limestone':'Sheltering beside the coral'
        return
      }
      if(f.spot && (!edible(f.spot,f.id) || !patches(f).includes(f.spot) ||
          danger || !(school.appetite>0) || seconds>f.until||school.turf?.get(f.spot)?.open===false)){
        f.spot=null
        f.rest=seconds+.8
        f.mode=''
      }
      if(!f.spot && !danger && seconds>=f.rest && school.appetite>0){
        selectFood(f)
        if(!f.spot) f.rest=seconds+.35
      }
      if(f.spot){
        const s=f.spot, p=point(s)
        f.mode='feed'
        desired.copy(p).sub(snout(f,f.bearing,tmp))
        // Stay above neighbouring branches until the snout is over an open approach.
        const lateral=Math.hypot(desired.x-f.p.x,desired.y-f.p.y)
        desired.z+=clamp((lateral-.006)*1.45,0,.084)
        const dist=f.p.distanceTo(desired)
        gaze.copy(f.bearing)
        if(dist>.073) gaze.lerp(offset.subVectors(desired,f.p).normalize(),clamp((dist-.073)*7,0,.85))
        f.state=grazer?'Tilting down towards algal turf':'Turning to peck a living polyp'
        if(f.mouth.distanceTo(p)>(grazer ? .003 : .002) || f.d.dot(f.bearing)<.99) return
        waits.set(s,seconds+(grazer?14:4.5))
        if(grazer&&school.turf)school.turf.get(p).ready=seconds+14
        bite(f,s)
        f.rest=seconds+(grazer?2.7:1.5)+random()*1.55
      }
      if(f.mode==='feed'){
        f.mode='lift'
        f.until=seconds+.85
        f.goal.copy(f.p).addScaledVector(f.d,-f.nose*.31)
        f.goal.z+=f.r*1.55
      }
      if(f.mode==='lift' && seconds<f.until && f.p.distanceTo(f.goal)>.009){
        desired.copy(f.goal)
        gaze.copy(f.bearing).setZ(.1)
      } else {
        // Row forward while searching. Habitat pressure turns the fish back towards
        // feeding ground, and a changing lateral lean keeps successive turns distinct.
        if(f.mode!=='search' || seconds>f.until){
          f.mode='search'
          const lean=(random()<.5 ? -1 : 1)*(.37+random()*.66)
          f.bearing.set(f.d.x-lean*f.d.y,f.d.y+lean*f.d.x,0).normalize()
          f.until=seconds+.65+random()*1.2
          f.height=(grazer ? .135 : .094)+random()*.085
        }
        const radius=grazer ? .23 : .148
        offset.subVectors(centre,f.p).setZ(0)
        const boundary=offset.length()/radius
        gaze.copy(f.bearing)
          .addScaledVector(offset,1.8*boundary/radius)
          .addScaledVector(avoid,1.1).normalize()
        gaze.z=clamp((f.height+centre.z-f.p.z)*6,-.43,.51)
        desired.copy(f.p).addScaledVector(gaze,grazer ? .024 : .018)
      }
      f.state=f.bite>0 ? (grazer?'Scraping turf with the beak':'Pecking a coral polyp')
        : (grazer?'Lifting off and searching for fresh turf':'Looking for exposed living polyps')
    }

    function integrate(f,dt){
      // Keep the actual contact pose through at least one 30 Hz presentation frame.
      // The client may run several simulation steps between visible frames.
      if(seconds<f.pickedUntil && !f.alarm){
        // Let the rear of the body finish its stroke while the mouth stays
        // on the particle, polyp or turf. Freezing a turning fish here gave
        // one frame with an abrupt change of angular velocity at each bite.
        reefSwimTurn(f,dt,f.d,f.t.turn,f.t.length*f.scale,-.99,.89,water)
        next.copy(f.mouth).sub(snout(f,f.d,tmp))
        f.velocity.subVectors(next,f.p).multiplyScalar(1/dt)
        f.p.copy(next)
        f.speed=tmp.subVectors(f.velocity,water).length()
        f.phase=(f.phase+dt*5)%6.283185
        return
      }
      const perched=f.id==='02' && desired.distanceToSquared(f.p)<.002*.002
      const k=f.t, closeToFood=f.spot && f.id!=='02' && desired.distanceToSquared(f.p)<.055*.055
      if(f.id!=='02'){
        avoid.clampLength(0,1)
        desired.addScaledVector(avoid,closeToFood && !f.close ? .003 : .093)
        if(!f.spot && !f.close) desired.addScaledVector(water,.068)
      }
      if(gaze.lengthSq()<1e-9) gaze.copy(f.d)
      if(f.id!=='02')reefTurnArc(f,desired,gaze,k.length*f.scale)
      reefSwimTurn(f,dt,gaze,f.mode==='hunt'?5.4:k.turn,k.length*f.scale,-.99,.89,water)
      offset.subVectors(desired,f.p)
      const cap=k.swim*(f.alarm>0?1.35:1-.43*f.shelter)
      const rate=f.id==='02'?16:f.id==='07'?11:5.3
      offset.multiplyScalar(rate).clampLength(0,cap)
      if(f.mode==='feed' || f.mode==='search'||f.mode==='cross'){
        // Brake on the approach. Pectoral sculling still allows small alignment corrections.
        const alignment=f.d.dot(tmp.copy(offset).normalize())
        offset.multiplyScalar(clamp(.3+.82*alignment,f.trimming?.64:.24,1))
      }
      f.velocity.lerp(offset,1-Math.exp(-dt*rate*2.8))
      // Slow a sideways hop without redirecting its swept, branch-tested path.
      // Other residents can scull gently while lining up for forward thrust.
      const thrust=f.velocity.dot(f.d), length=k.length*f.scale
      if(f.id==='02'){
        const slide=tmp.copy(f.velocity).addScaledVector(f.d,-thrust).length()
        f.velocity.multiplyScalar(Math.min(1,length*.77/Math.max(slide,-1.45*thrust,1e-8)))
      }else{
        reefScull(f.velocity,f.d,length,f.mode==='hunt'?.66:.53,f.mode==='hunt'?.41:.35)
      }
      f.p.addScaledVector(f.velocity,dt)
      terrain(f,f.p,0,true)
      f.mouth.copy(f.p).add(snout(f,f.d,tmp))
      f.speed=perched ? 0 : offset.subVectors(f.velocity,water).length()
      f.phase=(f.phase+dt*6.283185*(.75+f.speed/(f.nose*1.55)))%6.283185
    }
    function step(dt,time) {
      if(!(dt>0)) return
      seconds+=dt
      for(const f of fish){
        const last=f.shelter||0
        f.shelter=reefRhythm(school,f.id,13*f.scale)
        if(f.id==='02'&&last<.54&&f.shelter>=.54)f.until=-1
        sense(f,dt)
        behaviours[f.t.act](f)
        integrate(f,dt)
      }
    }
    for(const f of fish) f.mouth.copy(f.p).add(snout(f,f.d,tmp))
    return {fish,step,stems}
  }
})()
