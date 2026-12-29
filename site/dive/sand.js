/* Sandy channel, metres, Z up. Local feeding sites are resources, never
   coordinates on an animation track. Only a successful contact releases grains. */
window.sandBend=function(id,g,meta,previous){
 if(id==='30')return `
   // Head is +X. The crests advance towards -X. Hold the spine still
   // and ease both fins down near the bottom. Outer fin drives a turn.
   float fin=smoothstep(.017,.090,abs(position.y));
   float loading=clamp(pace*5.53,0.,1.);
   float activity=smoothstep(.008,.052,modelMatrix[3].z+.26);
   float spread=fin*(1.-.26*smoothstep(.055,.109,abs(position.x)));
   // Softly taper from the disc into the paired pelvic fins. Keep their
   // trailing edges in phase with the stroke as the animal settles.
   float pelvic=smoothstep(.0953,.116,-position.x)*smoothstep(.01156,.03419,abs(position.y));
   float travel=flap+position.x*39.5-.18*pelvic;
   float outside=1.-.30*drift.x*sign(position.y);
   float lift=activity*(.005+.012*sqrt(loading))*spread*outside;
   lift=mix(lift,.00173*activity*loading,pelvic);
   float wave=sin(travel)+.105*sin(2.*travel+.47);
   transformed.z+=lift*wave-activity*drift.x*position.y*.084;
   transformed.y-=sign(position.y)*lift*lift*wave*wave*6.;
   // Integrate two tangent-continuous circular arcs. Each is evaluated
   // by its chord so even a sharp change in yaw leaves no hinge or stretch.
   float back=max(0.,-.097-position.x);
   vec2 lengths=vec2(min(.127,back),max(0.,back-.127));
   vec2 halfTurn=.5*lengths*vec2(6.1*drift.x,5.5*drift.y+.34*sin(.5*flap));
   vec2 half2=halfTurn*halfTurn;
   vec2 chord=lengths*(1.-half2*(.16666667-.00833333*half2));
   vec2 direction=halfTurn+vec2(0.,2.*halfTurn.x);
   transformed.x+=back-dot(chord,cos(direction));
   transformed.y+=dot(chord,sin(direction));
   filmLight=1.;`
 if(id==='29')return `
   float head=smoothstep(.094,.104,position.x);
   float tide=sin(flap+position.x*44.);
   float weight=smoothstep(.001,.009,position.z);
   transformed.x+=.0015*tide*weight+.002*head*openJaw;
   transformed.y*=1.+.04*tide-.27*head*openJaw;
   transformed.z+=.001*tide*weight-.0031*head*openJaw;
   filmLight=1.;`
 if(id==='22'||id==='23'){
   const start=g.attributes.position.count-10*meta.arms
   return `
    if(gl_VertexID>=${start}){
      float reach=smoothstep(2.,8.,mod(float(gl_VertexID-${start}),10.));
      float pull=retreat*(1.-smoothstep(.015,.046,distance(position.xy,shade.xy)));
      transformed.xy+=reach*(1.-pull)*vec2(current*.006,.00039*sin(sea*1.6+position.x*290.));
      transformed.z+=reach*(.0024*nightExtension-.0024*pull)*(1.-.68*pull);
      transformed.xy+=reach*nightExtension*vec2(.00035*sin(sea*1.3+position.y*238.),.00022*cos(sea*1.7+position.x*274.));
    }`
 }
 if(id==='25'&&meta.parents){
   const p=g.attributes.position,roots=new Float32Array(p.count*4)
   for(let i=0;i<meta.parents.length;i++){
     const b=i*74+8
     let depth=0
     for(let k=meta.parents[i];k>=0;k=meta.parents[k])depth++
     for(let j=0;j<74;j++)roots.set([p.getX(b),p.getY(b),p.getZ(b),depth],4*(i*74+j))
   }
   g.setAttribute('rootPart',new THREE.BufferAttribute(roots,4))
   return `
     float rank=smoothstep(0.,11.,rootPart.w);
     float sweep=.79+.18*cos(rootPart.y*56.-sea*1.53);
     float deflect=smoothstep(.013,height,rootPart.z)*rootPart.z;
     vec3 rel=position-rootPart.xyz;
     transformed.xy+=drift*(sweep*deflect+rank*rel.z*1.38);
     transformed.z-=dot(drift,rel.xy)*rank*1.38;
   `
 }
 if(id==='24'||id==='25')return `
   float h=smoothstep(.007,height,position.z);
   float flex=${id==='24'?'.35':'.93'}*h;
   float phase=sea*1.52+position.y*35.-position.z*19.;
   transformed.xy+=flex*position.z*(drift+.24*length(drift)*vec2(cos(phase),sin(phase)));
   transformed.z-=.5*position.z*flex*flex*dot(drift,drift);`
 return previous
}
// Same triangle split as the Three.js seabed. Adjust the body only near
// the bottom so the ray can glide independently when it is higher up.
window.sandConform=function(id){
 if(!['29','30'].includes(id))return ''
 return `
   vec3 xyz=(modelMatrix*vec4(transformed,1.)).xyz;
   vec2 grid=(vec2(xyz.x,-xyz.y)+8.)*11.25;
   vec2 cell=floor(grid),frac=fract(grid);
   float z[4];
   for(int k=0;k<4;k++){
     vec2 p=((cell+vec2(mod(float(k),2.),float(k/2)))/11.25-8.)*vec2(1.,-1.);
     z[k]=-.26+.008*cos(p.x*38.+1.7*sin(p.y*3.1))+.004*sin(p.y*14.+p.x*2.2);
   }
   float bed=frac.x+frac.y<=1.?z[0]*(1.-frac.x-frac.y)+z[1]*frac.x+z[2]*frac.y:
     z[3]*(frac.x+frac.y-1.)+z[1]*(1.-frac.y)+z[2]*(1.-frac.x);
   ${id==='29'?'transformed.z+=bed-modelMatrix[3].z;':
     'float nearBed=1.-smoothstep(.003,.052,modelMatrix[3].z-bed);transformed.z+=nearBed*(bed-modelMatrix[3].z+.001);transformed.z=max(bed-modelMatrix[3].z+.0003,transformed.z);'}
 `
}
window.buildSand=function({create,ledge,spots,reef,school,sites,models,scene,variant,slab,homes}){
 const T=THREE,V=T.Vector3,vec=(x=0,y=0,z=0)=>new V(x,y,z),clamp=T.MathUtils.clamp
 let seed=9471+variant,elapsed=0
 const rand=()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296}
 // Use the actual piecewise planar height of the rendered sand.
 function height(i,j){
   const x=i*16/180-8,y=8-j*16/180
   return -.26+.008*Math.cos(x*38+1.7*Math.sin(y*3.1))+.004*Math.sin(y*14+x*2.2)
 }
 function floor(x,y){
   const u=(x+8)*180/16,v=(8-y)*180/16,i=Math.floor(u),j=Math.floor(v),a=u-i,b=v-j
   const h=height(i+1,j)*a+height(i,j+1)*b
   return a+b<=1?h+height(i,j)*(1-a-b):height(i+1,j+1)*(a+b-1)+height(i+1,j)*(1-b)+height(i,j+1)*(1-a)
 }
 function bed(x,y){return vec(x,y,floor(x,y))}
 function host(id,x,y,z,rx,ry,s,seat=false){
   ledge(x,y,z,rx,ry,s,false,seat)
   const m=create(id,vec(x,y,z-.008))
   const [w,d,h]=models[id].span
   reef.obstacles.push([x,y,z+.43*h,.48*w,.48*d,.54*h])
   return m
 }
 const branches=host('21',-1.69,.26,-.014,.259,.222,44)
 host('22',-1.215,.169,-.069,.178,.161,45,'mound')
 const plate=bed(-.986,-.408)
 plate.z-=.001
 create('23',plate,1,.43)
 const blade=host('24',-1.043,-.091,-.051,.119,.112,46)
 host('25',-1.928,-.123,-.122,.104,.108,47)
 create('25',vec(-1.97,-.104,-.149),.72,.8)
 create('24',vec(-1.088,-.057,-.072),.8,-.66)
 const turf=ledge(-1.568,-.081,-.077,.178,.119,12,true)
 // Project triangles of this one solid grazing ledge into a small XY grid.
 // Query only nearby facets when testing a snout against the irregular rock.
 // The final hit uses barycentric interpolation of the rendered mesh.
 function surfaceLookup(mesh){
   const g=mesh.geometry,v=g.attributes.position,indices=g.index.array
   const bins=new Map(), key=(x,y)=>x*65536+y
   const cell=x=>Math.floor(x*96)
   const a=vec(),b=vec(),c=vec()
   for(let i=0;i<indices.length;i+=3){
     a.fromBufferAttribute(v,indices[i]).applyMatrix4(mesh.matrixWorld)
     b.fromBufferAttribute(v,indices[i+1]).applyMatrix4(mesh.matrixWorld)
     c.fromBufferAttribute(v,indices[i+2]).applyMatrix4(mesh.matrixWorld)
     const x0=cell(Math.min(a.x,b.x,c.x)),x1=cell(Math.max(a.x,b.x,c.x))
     const y0=cell(Math.min(a.y,b.y,c.y)),y1=cell(Math.max(a.y,b.y,c.y))
     b.sub(a);c.sub(a)
     const determinant=b.x*c.y-c.x*b.y
     if(Math.abs(determinant)<1e-12)continue
     const tri=[a.x,a.y,a.z,c.y/determinant,-c.x/determinant,-b.y/determinant,b.x/determinant,b.z,c.z]
     for(let x=x0;x<=x1;x++)for(let y=y0;y<=y1;y++){
       const k=key(x,y)
       if(!bins.has(k))bins.set(k,[])
       bins.get(k).push(tri)
     }
   }
   return p=>{
     let z=-Infinity
     const list=bins.get(key(cell(p.x),cell(p.y)))
     if(list)for(const t of list){
       const x=p.x-t[0],y=p.y-t[1],u=t[3]*x+t[4]*y,v=t[5]*x+t[6]*y
       if(u>=0&&v>=0&&u+v<=1)z=Math.max(z,t[2]+t[7]*u+t[8]*v)
     }
     return z
   }
 }
 const westHeight=surfaceLookup(turf),centralHeight=surfaceLookup(slab)
 const ledgeHeight=p=>p.x<-.8?westHeight(p):centralHeight(p)
 const algae=spots(turf,-1.56,-.099,.135,.063)
 const bladeTips=spots(blade,-1.051,-.094,.039,.035).slice(0,5)
 const reefFood=algae.slice(0,10).map((p,i)=>({p,ready:0,open:true,i}))
 const green=bladeTips.map(p=>({p,ready:0,open:true}))
 const sand=[]
 const sediment=[bed(-1.37,-.68),bed(-1.68,-.58),bed(-1.43,-.54)]
 // A wider bend needs room for the 37 cm trailing reach. Keep the sandy
 // foraging area offshore from the gobies and projecting limestone.
 const offshore=.86
 const prey=[bed(-.831,-.925-offshore),bed(-1.275,-.891-offshore),bed(-1.079,-1.157-offshore),
   bed(-.26,-2.16),bed(.17,-1.91),bed(-.58,-2.47)].map((p,i)=>({p,limit:[.48,.61,.36,.45,.58,.52][i],ready:0,open:true}))
 const stats={bites:0,tugs:0,sifts:0,collections:0,dives:0,worstGap:0}
 const fish=[],gobies=[]
 function swimmer(id,p,d,scale=1){
   const f={id,p,d:d.normalize(),scale,phase:rand()*6.28,turn:0,velocity:vec(),speed:0,active:true,
     mouth:vec(),rest:0,aim:p.clone(),want:d.clone(),bite:0,catches:0,state:'Looking for food',home:p.clone()}
   fish.push(f);return f
 }
 const foxes=[swimmer('26',vec(-1.778,-.216,.071),vec(1,.14,0),.81),swimmer('26',vec(-1.549,-.214,.109),vec(1,.14,0),.71)]
 const tang=swimmer('27',vec(-1.325,-.244,.166),vec(1,.18,-.23))
 // Keep the whole turning circle, including a flexing tail, on open
 // sand. Both shelters face into the channel, outside the feeding area.
 // Lowest point on the rounded lower lip at the feeding angle.
 const gobyLip=[.06412,-.00521],dip=.79
 // Widen the channel to the west. The eastern roof already borders the
 // mushroom coral. Recentre both feeding territories in the open sand.
 gobies.push(swimmer('28',vec(-1.95,-.475,-.177),vec(1,0,0)),swimmer('28',vec(-1.536,-.473,-.183),vec(-1,0,0),.92))
 for(const [j,f] of gobies.entries()){
   const side=j?1:-1
   const mouth=bed(j?-1.196:-2.32,f.home.y)
   f.gate=f.home.clone()
   f.burrow=mouth.clone().add(vec(-side*.063,0,.026))
   f.gate.z=f.burrow.z
   // The outer row needs a longer tangent at the burrow mouth. This
   // keeps the return bend above half a body length even from the edge.
   f.throat=f.burrow.x-side*.091
   f.centre=f.home.x-side*.032
   f.radius=.071*f.scale
   f.bearing=j?Math.PI:0
   f.pitch=0
   f.checkAfter=j?5:3
   f.seekCover=()=>{
     f.alarmed=true
     f.coverUntil=elapsed+2.1+.55*f.scale
   }
   // Real, independently available patches. Cache the approaches that
   // leave space for another forward turn after the mouthful.
   f.patches=[]
   for(let row=-2;row<=1;row++)for(let col=-1;col<=1;col++){
     const p=bed(f.centre+col*.081+(rand()-.5)*.026,f.home.y+row*.074+(rand()-.5)*.022)
     const reach=f.scale*(gobyLip[0]*Math.cos(dip)+gobyLip[1]*Math.sin(dip))
     const approaches=[]
     for(let k=0;k<24;k++){
       const a=k*Math.PI/12
       const choices=turns(f,p.x-reach*Math.cos(a),p.y-reach*Math.sin(a),a)
       if(approachBurrow(f,choices))approaches.push(...choices)
     }
     if(!approaches.length)continue
     const patch={p,ready:0,open:true,approaches}
     sand.push(patch);f.patches.push(patch)
   }
   const stone=reef.limestone
   const rock=new T.Mesh(stone.ledge(.077,.074,.027,221+j,false,false),reef.rocks[0].material)
   rock.rotation.z=side*.18
   // Leave room for the extended first dorsal even if daylight returns
   // before the fish clears the lip. Raise the supports from the same base.
   // Extend the lip over the shoulders while leaving clearance for the tail.
   rock.position.copy(mouth);rock.position.x-=side*.021;rock.position.z+=.090
   rock.castShadow=true;rock.receiveShadow=true
   rock.name='Rubble at the sand burrow'
   scene.add(rock);reef.rocks.push(rock)
   f.burrowStones=[rock]
   let shape=232+j*3
   for(const [x,y,w,d] of [[.073,0,.035,.058],[.004,.061,.051,.025],[.017,-.061,.044,.026]]){
     const foot=new T.Mesh(stone.ledge(w,d,.0615,shape++,false,false),rock.material)
     foot.castShadow=foot.receiveShadow=true
     foot.rotation.y=side*.19
     foot.position.copy(mouth).add(vec(x*side,y,.0295))
     foot.name='Burrow side stone'
     scene.add(foot);reef.rocks.push(foot)
     f.burrowStones.push(foot)
   }
 }
 const cuke=swimmer('29',bed(-1.69,-.693),vec(1,.16,0))
 // Start in open sand. The 37 cm trailing reach must clear the western
 // limestone shelf even while the ray first turns towards available prey.
 const ray=swimmer('30',vec(-1.293,-1.037-offshore,-.182),vec(1,.14,0))
 reef.spill={ray,cuke,gobies}
 const state={fish,gobies,foxes,ray,cuke,tang,stats,reefFood,green,sand,prey,sediment,depth:.64,step,floor,connect,focus:vec(-1.61,-.47,-.149)}
 // Both rabbitfish share each grazing ground, with separate approaches
 // and patch reservations. The larger browser seeks only brown algae.
 let grazers=foxes
 function connect(beds,parrot){
   grazers=[...foxes,parrot]
   const central=homes.patches10.map(p=>({p,ready:0,open:true}))
   for(const [i,f] of foxes.entries()){
     f.grounds=[{food:reefFood,rest:f.home},{food:central,rest:vec(i?.102:-.078,-.605,.168)}]
     f.ground=f.grounds[0]
   }
   const bed=beds?.patches.find(b=>b.type==='turbinaria'&&b.target.userData.focus.x<0)
   if(bed){
     const tips=beds.crowns(bed)
     const rest=bed.target.userData.focus.clone().add(vec(.19,-.21,.245))
     tang.grounds=[{food:green,rest:tang.home},{food:tips,rest}]
     tang.ground=tang.grounds[0]
   }
 }
 const water=vec(),diff=vec(),up=vec(),front=vec()
 const cloudGeo=new T.BufferGeometry(), points=new Float32Array(3*360), dust=[]
 points.fill(-12)
 cloudGeo.setAttribute('position',new T.BufferAttribute(points,3))
 const grainColour=new Float32Array(points.length)
 cloudGeo.setAttribute('color',new T.BufferAttribute(grainColour,3))
 const sandMaterial=new T.PointsMaterial({vertexColors:true,size:.00245,transparent:true,opacity:.92,depthWrite:false})
 sandMaterial.onBeforeCompile=shader=>{
   shader.fragmentShader=shader.fragmentShader.replace('#include <color_fragment>',`
     #include <color_fragment>
     float r=length(gl_PointCoord-.5);
     diffuseColor.a*=1.-smoothstep(.27,.51,r);
   `)
 }
 const cloud=new T.Points(cloudGeo,sandMaterial)
 cloud.frustumCulled=false;scene.add(cloud)
 let slot=0
 function grains(p,n,scale,lateral=null,side=0){
   for(let i=0;i<n;i++){
     dust[slot]={p:p.clone(),v:vec(rand()-.5,rand()-.5,.51+rand()).multiplyScalar(scale),time:.52+rand()*.7}
     // Push ejected grains out past the operculum before they settle.
     if(lateral)dust[slot].v.addScaledVector(lateral,side*(.021+.013*(i%5)/4))
     const luminance=[.21,.41,.66,.95,.27,.58,.84][i%7]
     grainColour.set([luminance,.83*luminance,.53*luminance],3*slot)
     slot=(slot+1)%360
   }
   cloudGeo.attributes.color.needsUpdate=true
 }
 function settle(dt){
   let visible=false
   for(let i=0;i<dust.length;i++){
     const s=dust[i]
     if(!s)continue
     s.v.z-=dt*.32
     s.p.addScaledVector(s.v,dt);s.p.x+=school.flowX*dt*.28
     if((s.time-=dt)<=0||s.p.z<floor(s.p.x,s.p.y)){
       points[i*3+2]=-12;dust[i]=null;continue
     }
     s.p.toArray(points,i*3);visible=true
   }
   cloud.geometry.attributes.position.needsUpdate=true;cloud.visible=visible
 }
 const corridor=vec()
 function giveWay(f,others){
   for(const other of others)if(f!==other){
     const span=.29*(f.length+other.length)
     const gap=diff.subVectors(f.p,other.p).length()
     if(gap>span+.09)continue
     // Look a short fin stroke ahead. Leave a feeding neighbour on its
     // patch and pass above it when returning to open water.
     corridor.copy(diff).addScaledVector(f.velocity,.20).addScaledVector(other.velocity,-.20)
     const closing=corridor.length()
     if(closing>=span&&gap>=span*.75)continue
     const yieldToOther=!f.site&&(other.site||other.spot)
     const strength=clamp(Math.max(span-closing,.75*span-gap)/span,0,1)
     const weight=yieldToOther?1.48:f.site&&!other.site?.18:.84
     if(yieldToOther&&diff.z>=-.005)diff.z+=span*.93
     diff.normalize()
     f.aim.addScaledVector(diff,span*strength*weight)
     if(!f.site)f.want.normalize().addScaledVector(diff,strength*weight*.75)
   }
 }
 function steer(f,dt,v,rate){
   if(f.id==='26')giveWay(f,grazers)
   const target=f.want, yaw=Math.atan2(f.d.y,f.d.x), pitch=Math.asin(clamp(f.d.z,-1,1))
   if(f!==cuke&&!(f.shelter>.52))reefTurnArc(f,f.aim,target,f.length)
   const diffYaw=Math.atan2(target.y,target.x)-yaw
   if(f===cuke){
     const limit=rate*dt
     const da=clamp(Math.atan2(Math.sin(diffYaw),Math.cos(diffYaw)),-limit,limit)
     const a=yaw+da,b=pitch+clamp(Math.atan2(target.z,Math.hypot(target.x,target.y))-pitch,-limit,limit)
     f.d.set(Math.cos(a)*Math.cos(b),Math.sin(a)*Math.cos(b),Math.sin(b))
     f.turn+=(da/(dt*rate)-f.turn)*(1-Math.exp(-8*dt))
   }else reefSwimTurn(f,dt,target,rate,f.length,-1.12,1.03,water)
   diff.subVectors(f.aim,f.p)
   const stride=clamp(diff.dot(f.d)/Math.max(.00001,diff.length()),0,1)
   diff.multiplyScalar(8).clampLength(0,v*(.27+.73*stride))
   f.velocity.lerp(diff,1-Math.exp(-dt*18))
   if(f.id==='26'){
     // Keep two animals approaching neighbouring feeding sites from
     // crossing each other's centre. Remove only closing velocity.
     for(const other of grazers)if(f!==other){
       const gap=corridor.subVectors(f.p,other.p).length()
       const clearance=.175*(f.length+other.length)
       if(gap>clearance+.044||gap<1e-7)continue
       corridor.divideScalar(gap)
       const inward=diff.subVectors(other.velocity,f.velocity).dot(corridor)
       const allowed=Math.max(0,(gap-clearance)*8)
       if(inward>allowed)f.velocity.addScaledVector(corridor,inward-allowed)
     }
   }
   if(f===tang&&Math.hypot(f.velocity.x,f.velocity.y)<.035*f.length){
     // At the end of a glide only pitch can change until the next stroke.
     f.d.set(Math.cos(yaw)*Math.cos(f.pitch),Math.sin(yaw)*Math.cos(f.pitch),Math.sin(f.pitch))
     f.yawSpeed=0
   }
   f.p.addScaledVector(f.velocity,dt)
   school.current(f.p,water)
   f.speed=f.velocity.length()
   f.phase=(f.phase+dt*6.28318*(f===cuke?.24:.82+f.speed/(f.length||.15)))%(2*Math.PI)
   f.bite=Math.max(0,f.bite-dt*2.6)
 }
 function release(f){
   if(f.site?.owner===f)f.site.owner=null
   f.site=null
 }
 function choose(f,list,minDepth=0){
   let score=-Infinity,best
   for(const s of list){
     if(!s.open||s.owner||s.ready>elapsed||(s.limit||0)>minDepth)continue
     if(f.id==='26'&&school.occupied?.(f,s.p))continue
     const value=.26*rand()-s.p.distanceTo(f.p)-.4*Number(s===f.last)
     if(value>score){score=value;best=s}
   }
   if(best){best.owner=f;f.site=best;f.deadline=elapsed+6.2}
 }
 function frame(d){
   front.set(-d.y,d.x,0).normalize()
   return up.crossVectors(d,front)
 }
 function alignSnout(f,socket){
   f.mouth.copy(f.p).addScaledVector(f.d,socket[0]*f.scale).addScaledVector(frame(f.d),socket[1]*f.scale)
   if(f===tang)return
   const bottom=f.id==='28'?floor(f.mouth.x,f.mouth.y):ledgeHeight(f.mouth)
   const lift=bottom+.00016-f.mouth.z
   if(lift>0){
     f.p.z+=lift
     f.mouth.z+=lift
     f.velocity.z=Math.max(0,f.velocity.z)
   }
 }
 // Join two clear turning circles by their common tangent. Choose a new
 // approach only when a patch becomes available. During a swim, distance
 // travelled determines both position and yaw, including the last stroke.
 function turns(f,x,y,a){
   const list=[]
   for(const r of [-f.radius,f.radius]){
     const cx=x-r*Math.sin(a),cy=y+r*Math.cos(a)
     if(Math.abs(cx-f.centre)<=.081&&cy>=f.home.y-.157&&cy<=f.home.y+.091)
       list.push({x:cx,y:cy,a,r})
   }
   return list
 }
 function arcLength(angle,r){
   const sweep=angle*Math.sign(r)
   return Math.max(0,sweep-2*Math.PI*Math.floor((sweep+1e-8)/(2*Math.PI)))*Math.abs(r)
 }
 // Finish the outward turn tangent to a clear approach to the burrow.
 // The quadratic below straightens out before the shoulders reach stone.
 function approachBurrow(f,choices){
   let best
   for(const a of choices){
     const x=a.x-f.throat,y=a.y-f.burrow.y
     const distance=Math.hypot(x,y)
     if(distance<Math.hypot(a.r,.052))continue
     const angle=Math.atan2(y,x)-Math.asin(a.r/distance)
     const length=arcLength(angle-a.a,a.r)
     if(length>4.25*f.radius||Math.abs(Math.sin(angle))>.86||best&&length>=best.length)continue
     best={a,b:{...a,a:angle},angle,length,s:0,first:length,line:0}
   }
   return best
 }
 function crossing(f,a,b,maxSweep=4.25){
   const x=b.x-a.x,y=b.y-a.y,offset=b.r-a.r
   const span=x*x+y*y-offset*offset
   if(span<1e-10)return
   const line=Math.sqrt(span),angle=Math.atan2(y,x)-Math.atan2(offset,line)
   const first=arcLength(angle-a.a,a.r),last=arcLength(b.a-angle,b.r)
   if(first+last>maxSweep*f.radius)return
   return {a,b,angle,first,line,length:first+line+last,s:0}
 }
 function routeGoby(f,retire){
   const from=turns(f,f.p.x,f.p.y,f.bearing)
   if(retire){f.trip=approachBurrow(f,from);return}
   let best=Infinity
   const available=f.patches.filter(site=>site.open&&site.ready<=elapsed&&!site.owner)
   for(const site of available){
     const bias=rand()*.14+(site===f.last?.28:0)
     for(const a of from)for(const b of site.approaches){
       const t=crossing(f,a,b)
       if(!t)continue
       const score=t.length+bias+.38*(t.length-t.line)
       if(score>=best)continue
       best=score
       t.site=site;f.trip=t
     }
   }
   // If only a patch behind the fish is free, swim past it in open
   // water. Recheck availability at the end of the pass before diving.
   if(!f.trip&&available.length)for(const patch of f.patches)for(const a of from)for(const b of patch.approaches){
     // At the edge the only open patch can lie inside the current
     // turning circle. Allow the full bend on this non-feeding pass.
     const pass=crossing(f,a,b,2*Math.PI)
     if(!pass||pass.length>=best)continue
     for(const site of available)for(const c of site.approaches){
       const next=crossing(f,b,c)
       if(next&&pass.length+next.length<best){
         best=pass.length+next.length
         pass.transit=true;f.trip=pass
       }
     }
   }
   // Near the channel edge every short turn can point back at the
   // rock. Continue around the same clear circle instead of stalling
   // there or pivoting. Only extend the sweep, never the footprint.
   if(!f.trip)for(const site of available)for(const a of from)for(const b of site.approaches){
     const t=crossing(f,a,b,2*Math.PI)
     if(!t||t.length>=best)continue
     best=t.length
     t.site=site;f.trip=t
   }
   if(f.trip?.site){f.site=f.trip.site;f.site.owner=f}
   else if(!f.trip)f.rest=elapsed+.38
 }
 function glide(f,t,dt){
   // Finish the last arc in this stroke if the remainder would leave
   // the fish turning in place on the first frame of its sand scoop.
   const ds=dt*f.cruise
   t.s=t.length-t.s-ds<.04*f.length*dt?t.length:t.s+ds
   const u=t.s-t.first
   const c=u<t.line?t.a:t.b
   const a=f.bearing=u<0?c.a+t.s/c.r:u<t.line?t.angle:c.a+(t.s-t.length)/c.r
   f.p.x=c.x+c.r*Math.sin(a)
   f.p.y=c.y-c.r*Math.cos(a)
   if(u>0&&u<t.line){
     f.p.x+=Math.cos(a)*u
     f.p.y+=Math.sin(a)*u
   }
 }
 function sift(f,dt){
   const dusk=reefRhythm(school,f.id,13*f.scale)
   if(f.p.distanceToSquared(school.disturbance)<.27**2||state.nearPass?.(f.p,.176))f.seekCover()
   // A disturbed fish completes the retreat even if the shadow has passed.
   // Between bouts of sifting the pair also check their own entrances.
   if(f.catches>=f.checkAfter&&!f.sift)f.checking=true
   const alarm=f.alarmed,retire=dusk>.52||alarm||f.checking
   f.shelter=Math.max(dusk,f.inlet?1-T.MathUtils.smoothstep(f.exit,0,.42):0)
   const old=f.bearing
   f.velocity.copy(f.p)
   f.bite=Math.max(0,f.bite-2.6*dt)
   if(f.site&&(retire||!f.site.open))release(f)
   if(alarm&&f.trip&&(f.trip.site||f.trip.transit)){
     // Break off a feeding arc only where a tangent to the inlet exists.
     const shortcut=approachBurrow(f,turns(f,f.p.x,f.p.y,f.bearing))
     if(shortcut)f.trip=shortcut
   }
   if(!f.trip&&!f.sift&&!f.inlet){
     if(retire&&Math.hypot(f.p.x-f.gate.x,f.p.y-f.gate.y)<1e-6){f.inlet=true;f.exit=1;f.arrived=false}
     else if(retire||elapsed>=f.rest)routeGoby(f,retire)
   }
   let pitch=0,z=f.home.z,contact=false
   if(f.inlet){
     // Face outwards before descending. Reverse tail first under the
     // overhang and leave along the same clear slit before turning.
     const level=Math.abs(f.p.z-f.gate.z)<.001
     const dx=f.throat-f.burrow.x,ex=f.gate.x-f.throat,ey=f.gate.y-f.burrow.y
     const reach=Math.hypot(dx*(1-f.exit)+ex*f.exit,ey*f.exit)
     // Brake around the bend, then accelerate along the straight throat.
     const curvature=Math.abs(dx*ey)/(2*reach**3)
     const rate=dt*Math.min(alarm?.355:retire?.156:.127,2.13/curvature)/(2*reach)
     if(level){
       f.exit=clamp(f.exit+(retire?-rate:rate),0,1)
       if(f.exit<.0002)f.exit=0
       if(f.exit>.9998)f.exit=1
     }
     if(!f.exit&&level){
       if(!f.arrived){
         f.arrived=true
         f.coverUntil=Math.max(f.coverUntil||0,elapsed+(alarm?1.85:1.12))
         f.checkAfter=f.catches+7+Math.floor(4*rand())
       }
       if(elapsed>=f.coverUntil&&dusk<=.52&&(alarm||f.checking)){
         f.alarmed=f.checking=false
         f.peekUntil=elapsed+1.7+.96*rand()
       }
     }
     // Edge out and wait with the eyes clear of the rubble.
     const peek=!retire&&elapsed<f.peekUntil
     if(peek)f.exit=Math.min(f.exit,.165)
     const t=f.exit
     f.p.x=f.burrow.x+t*(2*dx+t*(ex-dx))
     f.p.y=f.burrow.y+t*t*ey
     f.bearing=Math.atan2(ey*t,dx*(1-t)+ex*t)
     z=f.gate.z+(peek&&t>=.165?.0035:0)
     if(peek&&t>=.165)pitch=.048+.042*Math.sin(elapsed*3.1+f.scale)
     if(!retire&&t===1)f.inlet=false
     f.state=peek?'Peering between the blades':!retire?'Leaving the burrow':
       !t?'Sheltering at the burrow mouth':alarm?'Darting back under the rubble':'Returning to the sand burrow'
   }else if(f.trip){
     const t=f.trip
     const remaining=t.length-t.s
     // Brake slightly where the curved approach meets its tangent.
     // The path remains exact, but the fish no longer hits a straight
     // section at full turning speed in a single simulation tick.
     const join=Math.min(Math.abs(t.s-t.first),Math.abs(t.s-t.first-t.line))
     const onLine=t.s>t.first&&t.s<t.first+t.line
     const speed=alarm?Math.min(onLine?.35:.151*f.scale,Math.sqrt(.151**2*f.scale**2+2.1*join)):
       Math.min(.151*f.scale,Math.sqrt(.43*remaining),Math.sqrt(.052**2+.72*join))
     f.cruise=Math.min(speed,(f.cruise||0)+(alarm?1.62:.34)*dt)
     glide(f,t,dt)
     f.state=alarm?'Turning for cover':retire?'Returning to the sand burrow':
       t.transit?'Gliding past the patch for another approach':remaining<.068?'Dipping to scoop sand':'Choosing an open sand patch'
     if(f.site){
       const close=1-T.MathUtils.smoothstep(t.length-t.s,0,Math.min(.102,t.length))
       pitch=-dip*close
       z+=close*(f.site.p.z+.0003+f.scale*(gobyLip[0]*Math.sin(dip)-gobyLip[1]*Math.cos(dip))-z)
     }
     if(t.s===t.length){
       if(f.site)contact=true
       else {
         if(!t.site&&!t.transit)f.gate.set(f.p.x,f.p.y,f.burrow.z)
         f.trip=null;f.cruise=0
       }
     }
   }else f.state='Rising above the sediment'
   const nod=clamp((pitch-f.pitch)*11,-1.32,1.32)
   f.nod=(f.nod||0)+clamp(nod-(f.nod||0),-dt*24,dt*24)
   f.pitch+=dt*f.nod
   f.p.z+=clamp((z-f.p.z)*(1-Math.exp(-dt*12)),-dt*(alarm?.22:.082),dt*.082)
   const h=Math.cos(f.pitch)
   f.d.set(h*Math.cos(f.bearing),h*Math.sin(f.bearing),Math.sin(f.pitch))
   alignSnout(f,gobyLip)
   f.velocity.sub(f.p).multiplyScalar(-1/dt)
   f.speed=f.velocity.length()
   const da=f.bearing-old
   f.turn+=(clamp(Math.atan2(Math.sin(da),Math.cos(da))/(dt*2.1),-1,1)-f.turn)*(1-Math.exp(-dt*10))
   f.phase=(f.phase+dt*2*Math.PI*(.82+f.speed/f.length))%(2*Math.PI)
   if(contact){
     const gap=f.mouth.distanceTo(f.site.p)
     if(gap<.0024){
       stats.worstGap=Math.max(stats.worstGap,gap)
       stats.sifts++;f.bite=1;f.catches++;f.sift=elapsed+.42
       f.last=f.site;f.last.ready=elapsed+4+rand()*5
       f.rest=elapsed+1.1+rand()*2.8
       release(f);f.trip=null;f.cruise=0
     }
   }
   if(f.sift){
     f.state='Sifting grains through the gills'
     if(elapsed>f.sift){
       for(const sign of [-1,1]){
         const outlet=f.p.clone().addScaledVector(f.d,.034*f.scale).addScaledVector(frame(f.d),-.0075*f.scale).addScaledVector(front,.008*f.scale*sign)
         grains(outlet,19,.036,front,sign)
       }
       f.sift=0
     }
   }
 }
 function changeGround(f,retire){
   if(!f.grounds)return false
   const pair=f!==tang,leader=pair?foxes[0]:f
   leader.moveBy??=elapsed+(pair?10:9)
   let next=leader.ground
   if(retire)next=f.grounds[0]
   else if(leader===f&&!f.travelling&&elapsed>leader.moveBy&&!f.bite){
     next=f.grounds[1-f.grounds.indexOf(f.ground)]
     if(!next.food.some(s=>s.open))next=f.ground
   }else if(leader!==f)next=f.grounds[leader.grounds.indexOf(leader.ground)]
   if(retire)leader.moveBy=elapsed+9
   if(next!==f.ground&&!f.bite){
     release(f)
     f.ground=next
     f.travelling=true
   }
   if(!f.travelling)return false
   if(!school.crossReef(f,f.ground.rest,f.aim,f.want)){
     f.travelling=false
     f.moveBy=elapsed+10+rand()*5
     f.rest=elapsed
     return false
   }
   f.state=retire?'Returning to the reef edge':pair?'Swimming to the next grazing ledge':'Crossing the reef to another seaweed bed'
   return true
 }
 function graze(f,dt){
   const unicorn=f===tang
   const group=unicorn?[]:foxes
   const socket=unicorn?[.2,-.04107]:[.095,-.00838]
   school.current(f.p,water)
   f.shelter=reefRhythm(school,f.id,13*f.scale)
   if(changeGround(f,f.shelter>.52)){
     steer(f,dt,unicorn?.32:.208,unicorn?2.35:3.25)
     alignSnout(f,socket)
     return
   }
   if(f.shelter>.52){
     release(f)
     if(unicorn)f.aim.set(-1.37,.025,.116)
     else f.aim.set(f===foxes[0]?-1.814:-1.635,.015,.058)
     const distance=f.aim.distanceTo(f.p)
     const settled=distance<f.length*.18
     if(settled||distance<f.length*.52)f.want.copy(f.d).setZ(.003)
     else f.want.subVectors(f.aim,f.p).setZ(clamp(f.aim.z-f.p.z,-.031,.026))
     f.state=settled?'Resting at the reef edge':'Leaving the feeding ground'
     steer(f,dt,unicorn?.155:.109,2.45)
     alignSnout(f,socket)
     return
   }
   const nearDanger=f.p.distanceTo(school.disturbance)<.27
   if(f.site&&(!f.site.open||elapsed>f.deadline||nearDanger||unicorn&&!f.site.track&&f.site.p.distanceTo(blade.position)>.214)){
     f.rest=elapsed+1.16;release(f)
   }
   const food=f.ground?.food||(unicorn?green:reefFood)
   if(!f.site&&f.rest<=elapsed&&!nearDanger&&school.appetite>0)choose(f,food)
   if(f.site){
     f.site.track?.(elapsed)
     if(!f.axis||f.previous!==f.site){
       f.previous=f.site
       f.axis=vec().subVectors(f.site.p,f.p).setZ(0)
       if(unicorn)f.axis.set(f.site.track?-.68:.9,f.site.track?.73:.43,0)
       else f.axis.y=Math.max(.08,f.axis.y)
       f.axis.normalize().setZ(unicorn?-.34:-.85).normalize()
     }
     const reach=f.site.p.clone()
     if(unicorn&&!f.site.track){
       const drift=blade.userData.drift.value
       reach.x+=drift.x*.35*(reach.z-blade.position.z)
       reach.y+=drift.y*.35*(reach.z-blade.position.z)
     }
     f.aim.copy(reach).addScaledVector(f.axis,-socket[0]*f.scale).addScaledVector(frame(f.axis),-socket[1]*f.scale)
     f.want.copy(f.axis)
     // Lead into the feeding pose instead of snapping over a hard threshold.
     const approach=T.MathUtils.smoothstep(f.aim.distanceTo(f.p),.072,.187)
     if(approach)f.want.lerp(diff.subVectors(f.aim,f.p).normalize(),approach)
     if(!unicorn){
       // Get the mouth over the patch before descending. A sideways sweep
       // through turf is not a bite, including while the animal is turning.
       const horizontal=Math.hypot(f.aim.x-f.p.x,f.aim.y-f.p.y)
       f.aim.z+=Math.min(.063,Math.max(0,horizontal-.002)*.53+.024*(1-f.d.dot(f.axis)))
     }
     f.state=unicorn?'Lining up with a brown blade':'Approaching turf on dead limestone'
     steer(f,dt,unicorn?.223:.18,unicorn?2.2:3.66)
     alignSnout(f,socket)
     const gap=f.mouth.distanceTo(reach)
     if(gap<.0024&&f.d.dot(f.axis)>.998){
       stats.worstGap=Math.max(stats.worstGap,gap)
       f.lastBite??=vec()
       f.lastBite.copy(reach)
       f.bite=1;f.catches++;f.last=f.site;f.last.ready=elapsed+4+rand()*5
       f.rest=elapsed+1.1+rand()*2.8
       if(unicorn)stats.tugs++
       else stats.bites++
       release(f)
     }
   }else{
     f.aim.copy(f.ground?.rest||f.home).addScaledVector(water,.25)
     if(!f.nextChoice||elapsed>f.nextChoice){f.nextChoice=elapsed+.9+rand();f.explore=(rand()-.5)*.087}
     f.aim.x+=f.explore
     f.want.copy(f.d)
     if(nearDanger)f.aim.addScaledVector(diff.subVectors(f.p,school.disturbance).normalize(),.112)
     for(const other of group)if(f!==other){
       const space=other.p.distanceTo(f.p)
       if(space<.155)f.aim.addScaledVector(diff.subVectors(f.p,other.p).normalize(),.155-space)
       f.want.lerp(other.d,.21)
     }
     if(f.p.distanceTo(f.aim)>.06&&f.bite<.32)f.want.subVectors(f.aim,f.p)
     else f.want.set(-water.x,.012,0).normalize()
     f.state=f.bite>0?(unicorn?'Tugging at a brown blade':'Nipping at algal turf'):
       nearDanger?'Keeping clear':unicorn?'Turning towards open water':'Regrouping above the reef'
     steer(f,dt,unicorn?.205:.136,3.7)
     alignSnout(f,socket)
   }
 }
 function crawl(dt){
   const f=cuke
   f.mouth.copy(f.p).addScaledVector(f.d,.099)
   f.site=sediment.reduce((best,v)=>v.distanceTo(f.mouth)<best.distanceTo(f.mouth)?v:best)
   f.want.subVectors(f.site,f.p).setZ(0)
   f.aim.copy(f.site).setZ(f.p.z)
   f.state='Creeping towards feeding sediment'
   steer(f,dt,.003*(1-.31*reefRhythm(school,29)),.26)
   f.p.z=floor(f.p.x,f.p.y)-.001
   if(f.mouth.distanceTo(f.site)<.019&&f.rest<elapsed){
     f.bite=1;stats.collections++;f.rest=elapsed+2.6
     f.site.x=-1.76+rand()*.39;f.site.y=-.72+rand()*.153;f.site.z=floor(f.site.x,f.site.y)
   }
   if(f.bite>0)f.state='Collecting particles with the mouth tentacles'
 }
 // The disc swims where it points. Never drag it sideways towards a target
 // while it turns. Its tail lags changes in yaw, rather than propelling it.
 let tailLag=0, settleUntil=0, cruiseUntil=0, roamYaw=0, yawRate=0, climb=0
 let rayActor
 function forage(dt){
   const active=reefRhythm(school,30)
   const f=ray, yaw=Math.atan2(f.d.y,f.d.x)
   if(!rayActor)rayActor=scene.children.find(m=>m.userData.reefId==='30')
   if(f.site&&(!f.site.open||f.site.limit>state.depth||elapsed>f.deadline))release(f)
   if(!f.site&&elapsed>f.rest){
     let best, score=Infinity
     for(const patch of prey){
       if(!patch.open||patch.owner||patch.limit>state.depth||patch.ready>elapsed)continue
       const dx=patch.p.x-f.p.x,dy=patch.p.y-f.p.y,r=Math.hypot(dx,dy)
       const projection=(dx*f.d.x+dy*f.d.y)/Math.max(r,.001)
       const cost=r+.31*(1-projection)+(r<.135?.31:0)+(patch===f.last?.48:0)
       if(cost<score){score=cost;best=patch}
     }
     if(best){
       f.site=best;best.owner=f;f.deadline=elapsed+15
       // A target inside the current turning circle cannot be approached
       // from that side. Keep the other shoulder leading until aligned.
       const x=best.p.x-f.p.x,y=best.p.y-f.p.y,cross=y*f.d.x-x*f.d.y
       f.lead=(x*x+y*y<.65*Math.abs(cross)?-1:1)*Math.sign(cross)
     }
   }
   let heading=yaw, speed=.134+.023*active, altitude=.071
   const feeding=elapsed<settleUntil
   if(feeding){
     f.state='Foraging on the sand'
     speed=0;altitude=.001
   }else if(f.site){
     const dx=f.site.p.x-f.p.x,dy=f.site.p.y-f.p.y
     const range=Math.hypot(dx,dy)
     heading=Math.atan2(dy,dx)
     const error=Math.max(0,range-.07356)
     speed=clamp(error*2.3,0,.174+.024*active)
     altitude=.001+Math.min(.072,error*.47)
     if(range<.071){release(f);f.rest=elapsed+1.35;cruiseUntil=0}
     f.state='Searching the sand for buried prey'
   }else{
     // Only distant edges affect heading. Heading changes have inertia.
     if(elapsed>=cruiseUntil){
       const x=-.62-f.p.x,y=-2.12-f.p.y
       const offset=Math.atan2(y,x)-yaw
       const urge=clamp((Math.hypot(x,y)-.055)*4.6,0,1)
       roamYaw=yaw+Math.atan2(Math.sin(offset),Math.cos(offset))*urge+.38*Math.sin(f.phase*.5)
       cruiseUntil=elapsed+.72
     }
     heading=roamYaw
     f.state=state.depth<.36?'Waiting for deeper water':'Gliding above the sand'
   }
   let error=Math.atan2(Math.sin(heading-yaw),Math.cos(heading-yaw))
   if(f.site&&f.lead){
     if(Math.abs(error)<.34)f.lead=0
     else if(f.lead*error<0)error+=2*Math.PI*f.lead
   }
   // Maintain a moving arc on a close approach and settle without yawing.
   const thrust=Math.hypot(f.velocity.x,f.velocity.y)
   // Reserve a radius of over half the total length including the tail,
   // and brake the turn as the disc settles onto the bottom.
   const rate=Math.min(1.07,3.68*Math.max(0,thrust-.004))
   const targetRate=clamp(3.8*error,-rate,rate)
   yawRate+=(targetRate-yawRate)*(1-Math.exp(-dt*8))
   if(thrust<.016)yawRate=0
   const a=yaw+yawRate*dt
   f.d.set(Math.cos(a),Math.sin(a),0)
   speed*=.42+.58*Math.max(0,Math.cos(error))
   if(!feeding)speed=Math.max(speed,.206*Math.min(1,Math.abs(error)*1.6))
   const swim=thrust+(speed-thrust)*(1-Math.exp(-dt*(speed>thrust?3.2:8.6)))
   const bottom=floor(f.p.x+dt*f.d.x*swim,f.p.y+dt*f.d.y*swim)
   climb+=(clamp((bottom+altitude-f.p.z)*6,-.104,.068)-climb)*(1-Math.exp(-dt*9))
   f.velocity.set(swim*f.d.x,swim*f.d.y,climb)
   f.p.addScaledVector(f.velocity,dt)
   f.p.z=Math.max(f.p.z,bottom+.001)
   const effort=clamp(swim/.174,0,1)
   f.speed=swim
   f.turn+=(yawRate/1.14-f.turn)*(1-Math.exp(-dt*4.3))
   tailLag+=(f.turn-tailLag)*(1-Math.exp(-dt*2.6))
   if(rayActor)rayActor.userData.drift.value.set(f.turn,tailLag)
   f.phase=(f.phase+dt*2*Math.PI*(.42+1.08*effort+.39*Math.abs(f.turn)))%(Math.PI*4)
   f.bite=Math.max(0,f.bite-dt*1.05)
   f.mouth.copy(f.p).addScaledVector(f.d,.07356)
   f.mouth.z=floor(f.mouth.x,f.mouth.y)+Math.max(.0014,f.p.z-bottom)
   if(f.site&&f.mouth.distanceTo(f.site.p)<.0055){
     f.catches++
     f.lastBite=f.site.p
     grains(f.site.p,62,.116);stats.dives++;f.last=f.site;f.site.ready=elapsed+13+rand()*4
     settleUntil=elapsed+.91+rand()*.45
     f.rest=settleUntil+3.0-1.92*active+rand()*1.8;f.bite=1;release(f);cruiseUntil=0
   }
 }
 function step(dt,t){
   if(!(dt>0))return
   elapsed+=dt
   for(const f of foxes)graze(f,dt)
   graze(tang,dt)
   for(const f of gobies)sift(f,dt)
   crawl(dt);forage(dt);settle(dt)
 }
 return state
}
