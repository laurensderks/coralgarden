/* A small colonial hydroid study, modelled on Obelia. The Heron Island
   survey establishes luminous hydroids, without identifying these species.
   Morin & Reynolds (1974), Fig. 1: discrete sites in the coenosarc along
   stems and pedicels. The pale feeding crowns do not make the light. */
window.reefHydroids=function({T,scene,reef,school,garden,group,seed}){
 const V=(...p)=>new T.Vector3(...p),z=V(0,0,1),y=V(0,1,0)
 const pi=Math.PI,{clamp,smoothstep}=T.MathUtils
 let key=0x471891
 const rand=()=>((key=Math.imul(key,1664525)+1013904223>>>0)/4294967296)
 const colonies=[],water=V(),point=V(),delta=V()
 const material=new T.MeshStandardMaterial({vertexColors:true,roughness:.68,side:T.DoubleSide})
 // Build a single indexed mesh per upright. Living tissue and emission
 // share the same local coordinate frame, including the sway under load.
 function upright(root,normal,height){
   const verts=[],colours=[],indices=[],lights=[],heads=[]
   const stem=new T.Color(0x997d47),bell=new T.Color(0xc9c2a5),tentacle=new T.Color(0xc9d3c5)
   function taper(a,b,r,s,colour,n=5){
     const d=b.clone().sub(a).normalize()
     const u=V().crossVectors(d,Math.abs(d.y)<.92?y:z).normalize(),v=V().crossVectors(d,u)
     const base=verts.length/3
     for(let i=0;i<n;i++){
       const angle=i*2*pi/n
       const q=u.clone().multiplyScalar(Math.cos(angle)).addScaledVector(v,Math.sin(angle))
       for(const j of [0,1]){
         const p=(j?b:a).clone().addScaledVector(q,j?s:r)
         verts.push(p.x,p.y,p.z)
         colours.push(colour.r,colour.g,colour.b)
       }
       const k=base+2*i,l=base+2*((i+1)%n)
       indices.push(k,l,k+1,k+1,l,l+1)
     }
   }
   function stalk(a,b,base,path,branch,thickness){
     taper(a,b,thickness,thickness*.78,stem)
     const length=a.distanceTo(b)
     for(let s=.00025+rand()*.0016;s<length;s+=.00045+rand()*.0016){
       lights.push({p:V().lerpVectors(a,b,s/length),height:base+(branch?0:s),
         path:branch?path+s:0,branch,k:.26+.72*rand(),size:.0018+.0011*rand()})
     }
     return length
   }
   function capsule(p,dir){
     // Non-luminous reproductive cases, set back from the feeding cups.
     let q=p
     for(const [s,r,w] of [[.00053,.00014,.00039],[.00116,.00039,.00069],[.00185,.00069,.00061],[.00237,.00061,.00025]]){
       const next=p.clone().addScaledVector(dir,s)
       taper(q,next,r,w,bell,8);q=next
     }
   }
   function polyp(p,dir){
     const q=p.clone().addScaledVector(dir,.00095)
     taper(p,q,.00016,.00041,bell,7)
     const head=q.clone().addScaledVector(dir,.00051)
     taper(q,head,.00034,.00012,tentacle,6)
     heads.push({p:q,dir})
   }
   const angle=rand()*2*pi,lean=.12+.25*rand(),shift=rand()*2*pi
   const count=8+Math.floor(rand()*5),spacing=height/count
   let p=V(),run=0
   for(let i=0;i<count;i++){
     const h=(i+1)/count,a=angle+Math.sin(h*3+shift)*.45+(i%2)*pi
     const q=p.clone().add(V(spacing*(lean+.145*Math.cos(a)),spacing*.16*Math.sin(a),spacing))
     run+=stalk(p,q,run,0,0,.00024-.00011*h)
     p=q
     const axis=V(Math.cos(a),Math.sin(a),.61+rand()*.86).normalize()
     const steps=i>0&&h<.84&&rand()<.70?2+Math.floor(rand()*3):1
     let side=p,path=0
     for(let j=0;j<steps;j++){
       const end=side.clone().addScaledVector(axis,(.0021+rand()*.0025)*(1.12-.28*h))
       path+=stalk(side,end,run,path,i+1,.000135)
       side=end
       if(j===steps-1)polyp(side,axis)
       else{
         const off=axis.clone().multiplyScalar(.65).add(V(.37*Math.sin(a),-.37*Math.cos(a),.75)).normalize()
         const tip=side.clone().addScaledVector(off,.0016+.0012*rand())
         stalk(side,tip,run,path,i+1,.000095)
         polyp(tip,off)
       }
       axis.z+=.085;axis.normalize()
     }
   }
   polyp(p,z)
   if(count>9)for(const j of [1,3]){
     const a=angle+j*2.04
     capsule(heads[j].p.clone().addScaledVector(heads[j].dir,-.00165),
       V(Math.cos(a),Math.sin(a),.55).normalize())
   }
   const coarse=indices.length
   // Slightly curled radial tentacles are resolved only at close range.
   for(const {p,dir} of heads){
     const u=V().crossVectors(dir,Math.abs(dir.y)<.90?y:z).normalize(),v=V().crossVectors(dir,u)
     const n=12+Math.floor(rand()*7)
     for(let j=0;j<n;j++){
       const angle=(j+rand()*.28)*2*pi/n
       const ray=u.clone().multiplyScalar(Math.cos(angle)).addScaledVector(v,Math.sin(angle))
       const l=.00084+rand()*.00073
       const mid=p.clone().addScaledVector(dir,.00044).addScaledVector(ray,l*.56)
       const tip=p.clone().addScaledVector(dir,(rand()-.33)*l).addScaledVector(ray,l)
       taper(p,mid,.000041,.000030,tentacle,3);taper(mid,tip,.000030,.000011,tentacle,3)
     }
   }
   const g=new T.BufferGeometry()
   g.setAttribute('position',new T.Float32BufferAttribute(verts,3))
   g.setAttribute('color',new T.Float32BufferAttribute(colours,3))
   g.setIndex(indices);g.computeVertexNormals()
   const mesh=new T.Mesh(g,material)
   mesh.position.copy(root).addScaledVector(normal,-.00025)
   mesh.name='Hydroid colony'
   scene.add(mesh)
   colonies.push({mesh,coarse,lights,normal:normal.clone().lerp(z,.26).normalize(),height,
     phase:rand()*pi*2,events:[],last:-10,contact:false,threshold:.6+.24*rand()})
 }
 // Fix holdfasts to the actual limestone faces. A low ridge or the steep
 // lip of the cave may intercept the ray before the nominal centre.
 const ray=new T.Raycaster()
 function settle(id,from,count,centre){
   const rock=reef.rocks.find(m=>m.name===(centre?'Grazing shelf ':'Limestone ')+id)
   if(!rock)return
   rock.updateWorldMatrix(true,false)
   for(let j=0;j<count;j++){
     const axis=V(...from).normalize()
     const target=(centre?V(...centre):rock.position.clone()).add(V(.053*(rand()-.5),.046*(rand()-.5),.032*(rand()-.5)))
     ray.set(target.addScaledVector(axis,.54),axis.clone().negate())
     const hit=ray.intersectObject(rock,false)[0]
     if(!hit||hit.point.z<reefSandHeight(hit.point.x,hit.point.y)+.011)continue
     const normal=hit.face.normal.clone().transformDirection(rock.matrixWorld)
     if(normal.dot(axis)<0)normal.negate()
     upright(hit.point,normal,.030+.031*rand())
   }
 }
 // The lip of the urchin terrace overlaps limestone 14. Use the upper
 // face and keep the runners outside the central grazing area.
 settle(33,[0,0,1],4,[1.404,-2.357,-.053])
 settle(13,[-.58,-.4,1],3)
 settle(30,[.11,-1,-.14],3)
 settle(31,[-.15,-1,-.08],2)
 settle(33,[.67,-1,.54],2)
 settle(11,[-.25,-.5,1],2)
 settle(9,[.48,-.75,.45],2)
 key=seed^0x39bb25
 const swimmers=garden.allFish.concat(group)
 let bursts=0
 function conduct(c,t,strength){
   const start=c.lights[Math.floor(rand()*c.lights.length)]
   const velocity=.145+.12*rand(),reach=c.height*(.34+.51*strength)
   const again=rand()<.31?.13+.09*rand():0
   for(const b of c.lights){
     const distance=b.branch===start.branch?
       Math.abs(b.height-start.height)+Math.abs(b.path-start.path):
       Math.abs(b.height-start.height)+b.path+start.path
     if(distance>reach||rand()<.14)continue
     const at=t+distance/velocity+rand()*.015
     const gain=b.k*(1-.68*distance/reach)*strength
     c.events.push({b,at,gain})
     if(again&&rand()<.74)c.events.push({b,at:at+again,gain:gain*.60})
   }
   c.last=t;bursts++
 }
 function step(dt,t,night){
   for(const c of colonies){
     const p=c.mesh.position
     school.current(p,water)
     const beat=1.74*t-p.x*5.7+p.y*4.2
     const strain=.64*Math.sin(beat)+.36*Math.sin(2.47*t+c.phase)
     point.copy(c.normal).addScaledVector(water,1.34)
     point.x+=.082*strain;point.y+=.053*Math.sin(beat*.79+c.phase)
     c.mesh.quaternion.setFromUnitVectors(z,point.normalize())
     if(!night){c.events.length=0;continue}
     for(let i=c.events.length-1;i>=0;i--)if(t-c.events[i].at>.205)c.events.splice(i,1)
     if(t-c.last<1.7)continue
     let near=false
     for(const f of swimmers){
       const r=.068+Math.min(.34,(f.length||.10)*.39)
       if(delta.subVectors(f.position||f.p,p).lengthSq()<r*r){near=true;break}
     }
     // Passing animals and intermittent surges are proxies for local
     // mechanical stimulation. Avoid a constantly illuminated colony.
     const impact=near&&!c.contact
     c.contact=near
     const force=Math.abs(strain)+1.1*water.length()
     if(impact||force>c.threshold&&rand()<dt*(force-c.threshold)*4.55)
       conduct(c,t,impact?1:.58+.39*rand())
   }
 }
 function prepare(camera,t,macro,flashes){
   for(const c of colonies){
     const mesh=c.mesh,d=camera.position.distanceTo(mesh.position)
     mesh.visible=!macro&&d<2.6
     if(!mesh.visible)continue
     mesh.geometry.setDrawRange(0,d<.37?Infinity:c.coarse)
     for(const {b,at,gain} of c.events){
       const age=t-at
       if(age<=0||age>=.205)continue
       const glow=smoothstep(age,0,.024)*Math.exp(-Math.max(0,age-.024)*17)*(1-smoothstep(age,.13,.205))
       point.copy(b.p).applyQuaternion(mesh.quaternion).add(mesh.position)
       flashes.add(point,.63*gain*glow,b.size,1)
     }
   }
 }
 return {step,prepare,get bursts(){return bursts},colonies}
}
