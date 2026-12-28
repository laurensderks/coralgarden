/* Obelia is an anatomical reference, not a species identification for
   Heron Island. See Publish/hydroid-review for the photographic references.
   The stem, its pickable centreline and its light sites use the same bend.
   Coordinates are metres, except for the reusable millimetre polyp models. */
window.reefHydroids=function({T,scene,reef,school,garden,group,seed}){
 const V=(...p)=>new T.Vector3(...p),z=V(0,0,1),y=V(0,1,0)
 const pi=Math.PI,{clamp,smoothstep}=T.MathUtils
 let key=0x471891
 const rand=()=>((key=Math.imul(key,1664525)+1013904223>>>0)/4294967296)
 const colonies=[],patches=[],water=V(),point=V(),delta=V()
 const pigment=hex=>new T.Color(hex)
 const bark=pigment(0x966b3c),amber=pigment(0xc9985b),straw=pigment(0xe1c898)
 const ivory=pigment(0xf1ead6),pearl=pigment(0xfff7de),filament=pigment(0xe5f1e9)
 const material=new T.MeshPhongMaterial({vertexColors:true,specular:0x282b23,shininess:24,side:T.DoubleSide})
 const slide=V(),axis=V(),u=V(),v=V(),vertex=V()
 // Lathe a series of rings along any axis. Each row is distance, radius, colour.
 function builder(){
   const pos=[],colors=[],index=[]
   function profile(p,d,rows,n){
     u.crossVectors(d,Math.abs(d.y)<.92?y:z).normalize()
     v.crossVectors(d,u)
     for(let j=0;j<rows.length;j++){
       const [s,r,c]=rows[j],base=pos.length/3
       for(let i=0;i<n;i++){
         const a=i*2*pi/n
         vertex.copy(p).addScaledVector(d,s).addScaledVector(u,r*Math.cos(a)).addScaledVector(v,r*Math.sin(a))
         pos.push(vertex.x,vertex.y,vertex.z);colors.push(c.r,c.g,c.b)
         if(j){
           const k=base+i,l=base+(i+1)%n
           index.push(k-n,l-n,k,k,l-n,l)
         }
       }
     }
   }
   function rod(a,b,r,s,c,tip=c,n=5){
     axis.subVectors(b,a)
     const length=axis.length()
     if(length>0)profile(a,axis.normalize(),[[0,r,c],[length,s,tip]],n)
   }
   // Carry the cross-section down one unbroken tube, including at bends.
   function tube(path,n){
     for(let j=0;j<path.length;j++){
       const [p,r,c]=path[j],base=pos.length/3
       axis.subVectors(path[Math.min(j+1,path.length-1)][0],path[Math.max(j-1,0)][0]).normalize()
       if(!j)u.crossVectors(axis,Math.abs(axis.y)<.92?y:z).normalize()
       else u.addScaledVector(axis,-u.dot(axis)).normalize()
       v.crossVectors(axis,u)
       for(let i=0;i<n;i++){
         const a=i*2*pi/n
         vertex.copy(p).addScaledVector(u,r*Math.cos(a)).addScaledVector(v,r*Math.sin(a))
         pos.push(vertex.x,vertex.y,vertex.z);colors.push(c.r,c.g,c.b)
         if(j){
           const k=base+i,l=base+(i+1)%n
           index.push(k-n,l-n,k,k,l-n,l)
         }
       }
     }
   }
   function geometry(height){
     const g=new T.BufferGeometry()
     g.setAttribute('position',new T.Float32BufferAttribute(pos,3))
     g.setAttribute('color',new T.Float32BufferAttribute(colors,3))
     g.setIndex(index);g.computeVertexNormals()
     if(height){
       // Quadratic flexure keeps the foot stationary. Rendering, picking and
       // the flash propagation use these same offsets in shoot-local space.
       const x=new Float32Array(pos.length),y=new Float32Array(pos.length)
       for(let i=0;i<pos.length;i+=3)x[i]=y[i+1]=pos[i+2]**2/height
       g.morphTargetsRelative=true
       g.morphAttributes.position=[x,y].map(a=>new T.BufferAttribute(a,3))
     }
     return g
   }
   return {profile,rod,tube,geometry,index}
 }
 // Thin glassy hydrotheca with a thickened lip, annulated neck and a
 // separate warm-toned hydranth. The tentacles arise around the mouth.
 const origin=V()
 function cup(sides){
   const body=builder()
   body.profile(origin,z,[[.03,.056,amber],[.11,.105,straw],[.19,.157,ivory],[.42,.196,ivory],
     [.55,.225,filament],[.58,.24,pearl],[.592,.224,pearl],[.528,.209,filament]],sides)
   return body.geometry()
 }
 const shell=new T.MeshPhongMaterial({vertexColors:true,transparent:true,opacity:.34,depthWrite:true,
   specular:0xadbab9,shininess:42,side:T.DoubleSide})
 shell.forceSinglePass=true
 shell.onBeforeCompile=shader=>{
   shader.fragmentShader=shader.fragmentShader.replace('#include <opaque_fragment>',`
     diffuseColor.a=.21+.56*pow(1.-abs(dot(normalize(vViewPosition),normal)),2.);
     #include <opaque_fragment>`)
 }
 const anatomy=[]
 function crown(n,fold,fine=false){
   const core=builder(),arms=[]
   core.profile(origin,z,[[-.052,.044,amber],[.01,.068,straw],[.04,.049,amber],[.077,.074,ivory],
     [.108,.055,amber],[.16,.09,straw],[.28,.116,straw],[.42,.127,ivory],[.56,.088,ivory],
     [.631,.098,pearl],[.675,.073,ivory],[.717,.048,straw],[.75,.037,pearl],[.76,.013,amber],
     [.757,.0004,bark],[.70,.012,bark],[.63,.016,bark],[.53,.02,bark],[.44,.001,bark]],fine?24:9)
   core.profile(origin,z,[[.567,.232,straw],[.579,.238,ivory],[.587,.232,filament],[.581,.219,ivory]],fine?28:12)
   for(let i=0;i<n;i++){
     const a=(i+.22*rand())*2*pi/n,ray=V(Math.cos(a),Math.sin(a),0),side=V(-ray.y,ray.x,0)
     const len=.56+rand()*.33,curl=rand()*.26-.13,reach=rand()*.9-.49+fold
     const path=[],segments=fine?16:4
     for(let j=0;j<=segments;j++){
       const t=j/segments,arc=(1-t)*t
       const b=V(0,0,.61+len*(t*reach+arc*(.86-.45*fold)+.035*Math.sin(6*t+a)*t))
         .addScaledVector(ray,.07+len*(t-.16*t*t)*(1-.38*fold)).addScaledVector(side,curl*t*t+.038*Math.sin(a+5*t)*t)
       const end=(.018-.009*t)*(j===segments?.48:1)*(fine?1+.075*Math.sin(t*47+a):1)
       path.push([b,end,t<.2?ivory:t>.85?pearl:filament])
     }
     if(fine)arms.push(path)
     core.tube(path,fine?6:3)
   }
   if(fine)anatomy.push(arms)
   return core.geometry()
 }
 // Pool the close views. Distant shoots retain small opaque silhouettes.
 const startKey=key,variants=[crown(16,0),crown(19,.22),crown(15,.83)]
 key=startKey
 const magnified=[crown(16,0,true),crown(19,.22,true),crown(15,.83,true)]
 // Use the local current at the magnified crown. The base of each
 // tentacle stays fixed, and neighbouring tips flex out of phase.
 const tissue=material.clone(),clock={value:0},flow={value:V()}
 tissue.onBeforeCompile=shader=>{
   shader.uniforms.hydroidTime=clock;shader.uniforms.hydroidFlow=flow
   shader.vertexShader='uniform float hydroidTime; uniform vec3 hydroidFlow;\n'+shader.vertexShader.replace(
     '#include <begin_vertex>',`
     #include <begin_vertex>
     float reach=smoothstep(.246,.855,length(position.xy));
     vec3 localFlow=hydroidFlow*mat3(instanceMatrix)/length(instanceMatrix[0].xyz);
     float wave=sin(hydroidTime*2.7+position.x*4.+position.y*6.+instanceMatrix[3].z*937.);
     transformed+=reach*(localFlow*.77+vec3(.013*wave,.008*wave,.046*wave));
   `)
 }
 function batch(g,m,count){
   const o=new T.InstancedMesh(g,m,count)
   o.count=0;o.frustumCulled=false;o.visible=false
   o.instanceMatrix.setUsage(T.DynamicDrawUsage)
   scene.add(o);return o
 }
 const matrix=new T.Matrix4(),rotation=new T.Quaternion(),spin=new T.Quaternion(),size=V()
 const instanced=[]
 function upright(root,normal,height,patch,lean){
   const g=builder(),lights=[],heads=[],segments=[]
   const maturity=clamp((height-.01)/.042,0,1)
   function stalk(a,b,base,path,branch,r,s,c,tip){
     g.rod(a,b,r,s,c,tip)
     segments.push([a,b,r])
     const length=a.distanceTo(b)
     for(let t=.00019+rand()*.0015;t<length;t+=.0007+rand()*.00165){
       lights.push({p:V().lerpVectors(a,b,t/length),height:base+(branch?0:t),
         path:branch?path+t:0,branch,k:.26+.72*rand(),size:.0016+.001*rand()})
     }
     return length
   }
   function head(p,dir){
     heads.push({p,dir:dir.clone(),scale:.78+.33*rand(),spin:rand()*pi*2,
       type:rand()<.12?2:rand()<.5?0:1})
   }
   const angle=rand()*pi*2,turn=(rand()-.5)*1.9,phase=rand()*pi*2
   const count=Math.max(4,Math.floor(height/(.00215+.00078*rand())))
   const spacing=height/count
   let p=V(),run=0
   for(let i=0;i<count;i++){
     const h=(i+1)/count,a=angle+turn*h+.29*Math.sin(h*6+phase)+(i%2)*pi
     const radial=V(Math.cos(a),Math.sin(a),0),side=V(-radial.y,radial.x,0)
     const q=p.clone().addScaledVector(lean,spacing*(.55+h*.85)).addScaledVector(radial,spacing*(.096+.145*rand()))
     q.z+=spacing*(.83+rand()*.34)
     const tint=t=>bark.clone().lerp(straw,clamp(t+.34*(1-maturity),0,1))
     const width=t=>(.000132+.000042*maturity)*(1-.64*t)
     run+=stalk(p,q,run,0,0,width(i/count),width(h),tint(i/count),tint(h));p=q
     if(h<.135)continue
     // Alternate pinnae, with the longest in the middle of a mature fan.
     // Vary the plane and the turn at each node to break up regular ladders.
     const length=Math.sin(h*pi)*(.41+.71*rand())*(.21+.79*maturity)
     const steps=1+Math.floor(length*7)
     const dir=radial.clone().addScaledVector(side,rand()*.55-.275).addScaledVector(z,.33+rand()*.83).normalize()
     let start=p,path=0
     if(i>2&&h<.72&&rand()<.17*maturity){
       const capsule=dir.clone().lerp(z,.57).normalize()
       g.profile(p,capsule,[[0,.000065,amber],[.00032,.000081,straw],[.00066,.00028,straw],
         [.0013,.00036,ivory],[.00168,.00028,straw],[.00176,.00011,amber],[.0018,.000025,ivory]],7)
       segments.push([p,p.clone().addScaledVector(capsule,.0018),.00032])
     }
     for(let j=0;j<steps;j++){
       const sign=j%2?1:-1
       const end=start.clone().addScaledVector(dir,.0012+.00115*rand()).addScaledVector(side,sign*.00019)
       const tone=tint(h*.63+.11+.17*j)
       path+=stalk(start,end,run,path,i+1,.000092-.000045*j/steps,.000064-.000020*j/steps,tone,straw)
       if(j===steps-1)head(end,dir)
       else{
         // Several short polyp stalks project along each side branch.
         const off=dir.clone().multiplyScalar(.25).addScaledVector(side,sign*(.27+.67*rand())).addScaledVector(z,.71).normalize()
         const tip=end.clone().addScaledVector(off,.00055+.00086*rand())
         stalk(end,tip,run,path,i+1,.000056,.000042,straw,ivory)
         head(tip,off)
       }
       dir.addScaledVector(z,.075).addScaledVector(side,.24*(rand()-.5)).normalize()
       start=end
     }
   }
   head(p,z)
   const base=g.index.length
   for(const b of heads){
     const tip=b.p.clone().addScaledVector(b.dir,.00064*b.scale)
     g.rod(b.p,tip,.000073,.000235*b.scale,straw,pearl,4)
     segments.push([b.p,tip,.00032*b.scale])
   }
   const mesh=new T.Mesh(g.geometry(height),material)
   mesh.name='Hydroid upright';mesh.position.copy(root)
   mesh.quaternion.setFromUnitVectors(z,normal)
   mesh.userData.reefId='64'
   scene.add(mesh)
   const shoot={mesh,base,lights,segments,heads,height,phase,patch,events:[],last:-10,contact:false,
     threshold:.64+.25*rand(),inverse:mesh.quaternion.clone().invert()}
   patch.shoots.push(shoot)
   colonies.push(shoot)
   return shoot
 }
 // Deliver a close view of the same patch that was picked. Choose a feeding
 // crown exposed on the near side so neighbouring stems do not fill the lens.
 function targets(patch,view){
   const {shoots,normal}=patch,centre=V()
   let height=0,best=-Infinity
   for(const c of shoots){
     const {mesh}=c
     centre.add(mesh.position);height=Math.max(height,c.height)
     for(const b of c.heads){
       if(b.type===2)continue
       const q=b.p.clone().applyQuaternion(mesh.quaternion).add(mesh.position)
       const score=slide.subVectors(q,patch.root).dot(view)+.42*b.p.z
       if(score>best){best=score;patch.subject={c,b}}
     }
   }
   centre.divideScalar(shoots.length).addScaledVector(normal,height*.50)
   const angle=Math.atan2(view.y,view.x),tilt=Math.asin(view.z)
   const {c,b}=patch.subject
   const headAxis=b.dir.clone().applyQuaternion(c.mesh.quaternion)
   const eye=view.clone().addScaledVector(headAxis,Math.max(.08,.58-headAxis.dot(view))).normalize()
   if(!patches.length)eye.set(-.81,.57,.13).normalize()
   patch.views={}
   for(const [part,focus,span,pitch] of [
     ['colony',centre,height*1.49,tilt],
     ['polyp',V(),.00260,Math.asin(eye.z)],
     ['runners',patch.root.clone().addScaledVector(normal,.00008),.018,Math.min(1.22,tilt+.78)]]){
     patch.views[part]={userData:{reefId:'64',part,focus,size:span,angle,tilt:pitch,normal,views:patch.views}}
   }
   patch.views.polyp.userData.angle=Math.atan2(eye.y,eye.x)
   focusPolyp(patch)
 }
 const ray=new T.Raycaster()
 function settle(name,from,count,centre,radius,look){
   const rock=reef.rocks.find(m=>m.name===name)
   if(!rock)return
   rock.updateWorldMatrix(true,false)
   const out=V(...from).normalize(),view=V(...look).normalize()
   const along=V().crossVectors(out,Math.abs(out.z)>.9?y:z).normalize(),across=V().crossVectors(out,along)
   ray.ray.direction.copy(out).negate()
   function surface(p){
     ray.ray.origin.copy(p).addScaledVector(out,.54)
     const hit=ray.intersectObject(rock,false)[0]
     if(!hit||hit.point.z<reefSandHeight(hit.point.x,hit.point.y)+.011)return null
     const n=hit.face.normal.clone().transformDirection(rock.matrixWorld)
     if(n.dot(out)<0)n.negate()
     return {p:hit.point,n}
   }
   const anchor=surface(centre?V(...centre):rock.position)
   if(!anchor)return
   const normal=anchor.n.clone().lerp(out,.48).normalize()
   const patch={shoots:[],root:anchor.p,normal,segments:[]},runners=builder()
   const roots=[]
   // Trace each stolon back to the nearest older shoot. Reject discontinuities
   // instead of bridging a crevice with a straight line through open water.
   function runner(a,b,terminal=false){
     const length=a.distanceTo(b),n=Math.max(6,Math.ceil(length/.00065)),path=[a]
     const dir=V().crossVectors(out,V().subVectors(b,a)).normalize()
     const phase=17*a.x+232*a.y+310*b.x
     for(let j=1;j<n;j++){
       const t=j/n
       const wave=Math.sin(t*pi)*(.11*Math.sin(phase+3*t)+.043*Math.sin(phase+9*t))
       const p=surface(V().lerpVectors(a,b,t).addScaledVector(dir,length*wave))?.p
       if(!p||p.distanceTo(path[j-1])>.0023)return false
       path.push(p)
     }
     if(b.distanceTo(path[n-1])>.0023)return false
     path.push(b)
     const tube=path.map((p,j)=>{
       const t=j/n,r=.000118*(1+.13*Math.cos(phase+t*11)+.26*Math.cos(t*2*pi))
       const q=p.clone().addScaledVector(out,.000047)
       return [q,r*(terminal?1-.95*t**3:1),amber.clone().lerp(straw,terminal?t:.30+.18*Math.cos(phase+5*t))]
     })
     runners.tube(tube,8)
     for(let j=1;j<tube.length;j++)patch.segments.push([tube[j-1][0],tube[j][0],.00015])
     return true
   }
   for(let i=0;i<count*4&&roots.length<count;i++){
     const a=2.4*i+.58*rand(),r=i?radius*Math.sqrt(Math.min(1,(roots.length+rand())/count))*(.69+.47*rand()):0
     const offset=along.clone().multiplyScalar(r*Math.cos(a)).addScaledVector(across,r*.61*Math.sin(a))
     const hit=i?surface(offset.clone().add(anchor.p)):anchor
     if(!hit||hit.p.distanceTo(anchor.p)>radius*1.55||hit.n.dot(out)<.19)continue
     if(i){
       const nearest=roots.reduce((a,b)=>a.distanceToSquared(hit.p)<b.distanceToSquared(hit.p)?a:b)
       if(nearest.distanceTo(hit.p)<.00285||!runner(nearest,hit.p))continue
     }
     roots.push(hit.p)
     const n=hit.n.clone().lerp(normal,.52).lerp(z,.20).normalize()
     const height=i?.010+.052*(.45+.55*rand())*(1-.30*r/radius)*(i%5===0?.29:.79+.21*rand()):.049+rand()*.010
     const lean=offset.clone().applyQuaternion(new T.Quaternion().setFromUnitVectors(n,z)).multiplyScalar(.32/radius)
     lean.z=0;lean.x+=.33*(rand()-.5);lean.y+=.35*(rand()-.5)
     upright(hit.p,n,height,patch,lean)
   }
   if(!roots.length)return
   for(const root of roots){
     const a=rand()*2*pi
     const tip=surface(root.clone().addScaledVector(along,.0038*Math.cos(a)).addScaledVector(across,.0038*Math.sin(a)))
     if(tip)runner(root,tip.p,true)
   }
   const base=patch.base=new T.Mesh(runners.geometry(),material)
   base.name='Hydroid stolons';base.userData.reefId='64'
   scene.add(base)
   targets(patch,view);patches.push(patch)
 }
 settle('Grazing shelf 33',[0,0,1],22,[1.404,-2.357,-.053],.026,[-.45,1,.14])
 settle('Limestone 13',[-.58,-.4,1],13,null,.023,[-.61,-1,.63])
 settle('Limestone 30',[.11,-1,-.14],12,null,.022,[.1,-1,.06])
 settle('Limestone 31',[-.15,-1,-.08],4,null,.015,[-.12,-1,.11])
 settle('Limestone 33',[.67,-1,.54],1,null,.006,[.52,-1,.38])
 settle('Limestone 11',[-.25,-.5,1],11,null,.023,[-.32,-1,.56])
 settle('Limestone 9',[.48,-.75,.45],10,null,.021,[.5,-1,.41])
 if(patches.length)garden.sites['64']=patches[0].views.colony
 const maxHeads=colonies.reduce((n,c)=>n+c.heads.length,0)
 // Several previously visited patches can share the same view.
 for(const g of variants)instanced.push(batch(g,material,maxHeads))
 for(const g of magnified)instanced.push(batch(g,tissue,maxHeads))
 const cups=batch(cup(8),shell,maxHeads),glass=batch(cup(28),shell,maxHeads)
 instanced.push(cups,glass)
 const visible=new T.Frustum(),projection=new T.Matrix4(),bounds=new T.Sphere(V(),.0017)
 function world(c,p,q){
   const flex=p.z*p.z/c.height,bend=c.mesh.morphTargetInfluences
   return q.set(p.x+flex*bend[0],p.y+flex*bend[1],p.z).applyQuaternion(c.mesh.quaternion).add(c.mesh.position)
 }
 function direction(c,b){
   const slope=2*b.p.z/c.height,bend=c.mesh.morphTargetInfluences
   axis.copy(b.dir)
   axis.x+=slope*axis.z*bend[0];axis.y+=slope*axis.z*bend[1]
   return axis.normalize().applyQuaternion(c.mesh.quaternion)
 }
 function focusPolyp(patch){
   const {c,b}=patch.subject
   world(c,b.p,patch.views.polyp.userData.focus).addScaledVector(direction(c,b),.00068*b.scale)
 }
 function pose(c,b,p,q){
   world(c,b.p,p)
   q.setFromUnitVectors(z,direction(c,b)).multiply(spin.setFromAxisAngle(z,b.spin))
 }
 const feeding=reefHydroidFeeding({T,scene,school,patches,anatomy,magnified,builder,material,pose,seed})
 function detail(c,camera){
   for(const b of c.heads){
     world(c,b.p,point)
     bounds.center.copy(point)
     if(!visible.intersectsSphere(bounds))continue
     rotation.setFromUnitVectors(z,direction(c,b)).multiply(spin.setFromAxisAngle(z,b.spin))
     matrix.compose(point,rotation,size.setScalar(.001*b.scale))
     const macro=instanced[3+b.type]
     if(point.distanceToSquared(camera.position)<.013**2)b.magnified=true
     const tentacles=b.magnified?macro:instanced[b.type]
     if(!feeding.drawCrown(b,matrix))tentacles.setMatrixAt(tentacles.count++,matrix)
     const wall=tentacles===macro?glass:cups
     wall.setMatrixAt(wall.count++,matrix)
   }
 }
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
     // A shared surge carries the group, with more phase lag on tall shoots.
     water.applyQuaternion(c.inverse)
     const bend=c.mesh.morphTargetInfluences
     const follow=1-Math.exp(-dt/(.12+2.9*c.height))
     bend[0]+=(1.48*water.x+.066*strain-bend[0])*follow
     bend[1]+=(1.48*water.y+.044*Math.sin(.79*beat+c.phase)-bend[1])*follow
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

   for(const p of patches)focusPolyp(p)
   feeding.step(dt,t)
 }
 function prepare(camera,t,macro,flashes){
   let closest=null,distance=.207
   for(const p of patches){
     const d=camera.position.distanceTo(p.views.colony.userData.focus)
     p.base.visible=!macro&&d<.61
     if(!macro&&d<.207)p.fine=true
     if(!macro&&d<distance){closest=p;distance=d}
   }
   feeding.prepare(closest,camera)
   for(const o of instanced)o.count=0
   if(!macro){
     clock.value=t
     if(closest)school.current(closest.root,flow.value)
     visible.setFromProjectionMatrix(projection.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse))
   }
   for(const c of colonies){
     const mesh=c.mesh,d=camera.position.distanceTo(mesh.position)
     mesh.visible=!macro&&d<2.6
     if(!mesh.visible)continue
     const fine=c.patch.fine
     mesh.geometry.setDrawRange(0,fine?c.base:Infinity)
     if(fine)detail(c,camera)
     for(const {b,at,gain} of c.events){
       const age=t-at
       if(age<=0||age>=.205)continue
       const glow=smoothstep(age,0,.024)*Math.exp(-Math.max(0,age-.024)*17)*(1-smoothstep(age,.13,.205))
       flashes.add(world(c,b.p,point),.60*gain*glow,b.size,1)
     }
   }
   for(const o of instanced){
     o.visible=!!o.count
     if(o.visible)o.instanceMatrix.needsUpdate=true
   }
 }
 // Pick along the moving centreline with a screen-space tolerance. A real
 // foreground surface still wins the usual depth-sorted reef raycast.
 const a=V(),b=V(),nearRay=V(),nearStem=V()
 function pick(list){
   for(const patch of patches)if(patch.shoots.some(c=>c.mesh.visible))list.push(patch.picker)
 }
 for(const patch of patches){
   patch.picker=new T.Object3D()
   patch.picker.raycast=(caster,hits)=>{
     const ray=caster.ray
     const scale=2/Math.max(1,innerHeight*caster.camera.projectionMatrix.elements[5])
     const pad=scale*(matchMedia('(pointer:coarse)').matches?9:5)
     let best=Infinity,where
     function segment(p,q,r){
       const squared=ray.distanceSqToSegment(p,q,nearRay,nearStem)
       const d=nearRay.distanceTo(ray.origin)
       if(d<best&&squared<(r+Math.min(.005,pad*d))**2){
         best=d;where=nearRay.clone()
       }
     }
     if(patch.base.visible)for(const s of patch.segments)segment(...s)
     for(const c of patch.shoots){
       if(!c.mesh.visible||ray.distanceSqToPoint(c.mesh.position)>(1.6*c.height+.006)**2)continue
       for(const [p,q,r] of c.segments)segment(world(c,p,a),world(c,q,b),r)
       // At macro scale even an individual tentacle is a visible target.
       if(ray.origin.distanceToSquared(c.mesh.position)<.12**2){
         for(const head of c.heads){
           world(c,head.p,a).addScaledVector(direction(c,head),.00063*head.scale)
           const d=ray.origin.distanceTo(a)
           if(d<best&&ray.distanceSqToPoint(a)<(.00088*head.scale+pad*d)**2){
             best=d;where=ray.at(d,V())
           }
         }
       }
     }
     if(where)hits.push({distance:best,point:where,object:patch.views.colony})
   }
 }
 return {step,prepare,pick,patches,feeding,get bursts(){return bursts},colonies}
}
