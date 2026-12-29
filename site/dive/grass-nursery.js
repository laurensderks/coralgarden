/* Sand flat and east channel. The young fish use the same metre grid as
   the grass. Sizes and markings represent juvenile stages. The spacing,
   reaction distances and duration of each retreat are illustrative. */
window.createGrassNursery=function(T,scene,ocean,school,garden,meadow){
 const V=(...p)=>new T.Vector3(...p),{sin,cos,atan2,hypot,PI}=Math
 const {clamp,smoothstep:ss,lerp}=T.MathUtils
 const fish=[],shape={},offset=V(),aim=V(),water=V(),relative=V()
 // The bow of a large fish can reach the margin well before its centre.
 // Use the same finite body axis at the goby burrows and both nurseries.
 const visitors=garden.allFish.filter(f=>f.length>=.14&&!['28','29','51','52'].includes(f.id))
 function nearPass(p,r){
   if(school.disturbance.distanceToSquared(p)<r*r)return true
   if(garden.sand.diverAt?.distanceToSquared(p)<r*r)return true
   for(const f of visitors){
     if(f.loaded===false)continue
     const reach=.44*f.length,radius=r+Math.min(.056,.14*f.length)
     offset.subVectors(p,f.position)
     if(offset.lengthSq()>(reach+radius)**2)continue
     offset.addScaledVector(f.heading,-clamp(offset.dot(f.heading),-reach,reach))
     if(offset.lengthSq()<radius*radius)return true
   }
   return false
 }
 garden.sand.nearPass=nearPass
 // A single indexed skin per species, including fluted fins, eyes and
 // chin. Distances are fractions of total length measured from the nose.
 function build(goat){
   const pos=[],col=[],indices=[],fan=[]
   const ink=c=>new T.Color(c)
   function grid(rows,cols,point){
     const base=pos.length/3
     for(let i=0;i<=rows;i++)for(let j=0;j<=cols;j++){
       const [t,y,z,c,flap=0]=point(i/rows,j/cols)
       pos.push(.5-t,y,z);col.push(c.r,c.g,c.b);fan.push(flap)
       const k=base+i*(cols+1)+j
       if(i*j)indices.push(k-cols-2,k-1,k,k-cols-2,k,k-cols-1)
     }
   }
   const profile=goat?
     [[0,.006,.008,-.041],[.075,.036,.055,-.013],[.20,.064,.094,.006],[.33,.069,.105,.011],[.48,.058,.089,.008],[.66,.039,.055,.007],[.79,.017,.026,.005],[.85,.008,.021,.004]]:
     [[0,.012,.016,-.021],[.05,.042,.061,-.002],[.14,.072,.111,.009],[.27,.082,.139,.012],[.45,.074,.128,.006],[.62,.052,.098,.002],[.78,.025,.054,.001],[.85,.013,.047,0]]
   function section(t){
     const i=profile.findIndex(p=>p[0]>=t)
     if(i<=0)return profile[i<0?profile.length-1:0]
     const a=profile[i-1],b=profile[i],u=(t-a[0])/(b[0]-a[0])
     return a.map((x,j)=>lerp(x,b[j],u))
   }
   grid(96,48,(u,v)=>{
     const t=.85*u,[,w,h,m]=section(t),q=2*PI*v
     const y=w*sin(q),z=m+h*cos(q)
     const c=ink(goat?0xf7f2db:0xede0b9).lerp(ink(goat?0x778784:0x767146),ss(cos(q),-.85,.94))
     if(goat){
       c.lerp(ink(0xffcc33),ss(t,.11,.17)*(1-ss(Math.abs(z-.013),.012,.019)))
       c.lerp(ink(0x473c30),1-ss(hypot((t-.341)/.044,(z-.014)/.023),.65,1.1))
     }else{
       // Olive juvenile phase with darker scale margins and pale dashes.
       const row=Math.round(32*z)
       const edge=cos(186*t+PI*row+1.8*(32*z-row)**2)
       c.multiplyScalar(1+.23*edge*ss(t,.17,.27)+.11*cos(26*t))
       c.lerp(ink(0xf4d186),.4*ss(t,.7,.85))
     }
     if(Math.abs(t-.218+.19*z)<.006)c.multiplyScalar(.61)
     if(t<.062&&Math.abs(z-m)<.005)c.multiplyScalar(.28)
     return [t,y,z,c]
   })
   for(const side of [-1,1]){
     const eye=goat?.146:.128
     grid(10,18,(u,v)=>{
       const a=PI*u,b=PI*2*v
       const c=ink(a<.73?0x091319:a<1.06?0xedc862:0x524933)
       if(a<.67&&a>.27&&sin(b)>.63&&cos(b)>.17)c.set(0xfafbef)
       return [eye+.032*sin(a)*cos(b),side*((goat?.046:.061)+.017*cos(a)),.035+.032*sin(a)*sin(b),c]
     })
     if(goat)grid(7,5,(u,v)=>[.046+.135*u,side*(.01+.024*u)+.004*cos(v*2*PI)*(1-.8*u),
       -.062-.036*sin(1.8*u)+.003*sin(v*2*PI)*(1-.8*u),ink(0xefdaac)])
     grid(6,12,(u,v)=>[.244+.158*u+.051*v,side*((goat?.061:.076)+.057*u*(1-.45*v)),
       .019-.046*v-.031*u,ink(0xb9b68a).multiplyScalar(.72+.2*cos(31*v)),side*u])
   }
   function fin(a,b,span,lean){
     grid(24,4,(u,v)=>{
       const t=lerp(a,b,u),[,w,h,m]=section(t)
       return [t+v*lean,0,m+Math.sign(span)*h*.89+span*v*(.35+.65*sin(PI*u)**.65),
         ink(goat?0xd6c58d:0xbba560).multiplyScalar(.71+.21*cos(69*u))]
     })
   }
   if(goat){fin(.25,.414,.084,.048);fin(.535,.665,.061,.042)}
   else fin(.229,.732,.053,.06)
   fin(.495,.678,-.056,.068)
   grid(26,7,(u,v)=>{
     const h=2*u-1
     const t=.794+v*(.206-(goat?.104:.022)*(1-Math.abs(h)**1.46))
     return [t,0,.004+h*lerp(goat?.024:.052,.123,v),
       ink(goat?0xe2d5aa:0xe3ba53).multiplyScalar(.83+.17*cos(92*u))]
   })
   const g=new T.BufferGeometry()
   g.setAttribute('position',new T.Float32BufferAttribute(pos,3))
   g.setAttribute('color',new T.Float32BufferAttribute(col,3))
   g.setAttribute('fan',new T.Float32BufferAttribute(fan,1))
   g.setIndex(indices);g.computeVertexNormals()
   g.boundingSphere=new T.Sphere(V(),.54)
   return g
 }
 function makeFish(bed,j,id,length){
   const stroke={value:V()},mat=new T.MeshPhongMaterial({vertexColors:true,side:T.DoubleSide,shininess:32,specular:0x444238})
   mat.onBeforeCompile=s=>{
     s.uniforms.swim=stroke
     s.vertexShader='uniform vec3 swim; attribute float fan;\n'+s.vertexShader.replace('#include <begin_vertex>',`
       #include <begin_vertex>
       float t=.5-position.x;
       float back=smoothstep(.18,1.,t);
       float wave=sin(swim.x-6.4*t);
       transformed.y+=back*(swim.y*wave+.108*swim.z);
       transformed.y+=fan*.036*sin(swim.x*.93-abs(fan));
       transformed.x+=back*.016*wave*wave;
       transformed.z+=.009*abs(fan)*cos(swim.x*.93);
     `)
   }
   const root=new T.Mesh(shape[id]??=build(id==='36'),mat)
   root.rotation.order='ZYX';root.scale.setScalar(length)
   root.name=id==='36'?'Young yellowstripe goatfish':'Young surf parrotfish'
   scene.add(root);ocean.bind(root)
   const x=bed.x+(j-2)*.075,y=bed.y-.071-.052*(j%2)
   const p=root.position.set(x,y,reefSandHeight(x,y)+.055+.043*(j%2))
   const phase=2.27*j+bed.x,heading=V(1,0,0),home=p.clone()
   const refuge=V(x+.009*cos(phase),bed.y+.084+.044*(j%2),0)
   refuge.z=reefSandHeight(refuge.x,refuge.y)+.025+.026*(j%2)
   const f={root,id,length,juvenile:true,number:1+fish.filter(o=>o.id===id).length,position:p,
     heading,scale:1,bed,home,refuge,phase,offset:phase,stroke,angle:0,pitch:0,speed:.026,hold:0,delay:0,turn:0,yawRate:0,
     caution:.98+.34*((j*3)%5),
     state:'Swimming along the seagrass edge',update(dt,t,current,level,following,macro){root.visible=!macro}}
   fish.push(f)
 }
 for(const bed of meadow.nurseries){
   bed.view=meadow.targetAt(bed.x,bed.y-.014,.31)
   bed.view.userData.part='nursery'
   bed.view.userData.nursery=bed
   bed.cue=0
   for(let j=0;j<5;j++)makeFish(bed,j,j%2?'10':'36',[.052,.054,.061,.048,.056][j])
 }
 let age=0
 function step(dt){
   age+=dt
   for(const bed of meadow.nurseries)bed.cue=Math.max(0,bed.cue-dt)
   for(const f of fish){
     const {position:p,heading,home,refuge,bed}=f
     const dark=school.dark>.52
     const threat=bed.cue>0||nearPass(home,.153)||nearPass(p,.135)
     if(threat||dark){
       if(f.hold<=0){
         f.delay=.034+.077*(.5+.5*sin(f.phase*7))
         f.pause=f.caution+.35*(.5+.5*sin(f.phase*4))
       }
       f.hold=f.pause
     }else f.hold-=dt
     f.delay-=dt
     const hiding=f.hold>0&&f.delay<=0
     const q=age*1.31+f.offset
     school.current(p,water)
     if(hiding){
       aim.copy(refuge)
       aim.x+=.006*sin(q)
       aim.z+=.003*cos(q)
     }else{
       // Neighbours cross the edge in loose formation. Body lengths and
       // independent pauses keep the schools from moving as a rigid sheet.
       aim.copy(home)
       aim.x+=.039*sin(age*1.22+bed.y)+.011*cos(q)+.14*water.x
       aim.y+=.019*sin(.78*q)+.10*water.y
       aim.z+=.012*sin(1.57*q)
     }
     for(const other of fish)if(other!==f&&other.bed===bed){
       offset.subVectors(p,other.position)
       const gap=offset.length()
       if(gap<.054)aim.addScaledVector(offset,1.12*(.054-gap)/Math.max(.002,gap))
       if(gap>.155)continue
       // Anticipate a crossing. Stagger the depths before the two
       // trajectories meet, while both fish still have space to turn.
       relative.copy(heading).multiplyScalar(f.speed).addScaledVector(other.heading,-other.speed)
       const meet=-offset.dot(relative)/Math.max(.0001,relative.lengthSq())
       if(meet<0||meet>.64)continue
       const miss=offset.addScaledVector(relative,meet).length()
       const avoid=(1-ss(miss,.033,.062))*(1-ss(meet,.27,.64))
       const above=home.z>other.home.z
       aim.z+=avoid*(above?.038:-.029)
       // For a head-on approach, both fish break to their own right.
       if(heading.dot(other.heading)<-.35){
         aim.x+=avoid*.17*heading.y
         aim.y-=avoid*.17*heading.x
       }else aim.x+=avoid*(home.x>other.home.x?.038:-.038)
     }
     aim.z=Math.max(aim.z,reefSandHeight(p.x,p.y)+.022)
     const dx=aim.x-p.x,dy=aim.y-p.y,dz=aim.z-p.z
     const range=hypot(dx,dy)
     // Hold station once inside the blades. A small change in the
     // current should not demand a U-turn around a point under the chin.
     if(range<.029)f.resting=true
     else if(range>.062)f.resting=false
     const dart=hiding&&!f.resting&&range>.035
     const error=atan2(dy,dx)-f.angle
     let diff=atan2(sin(error),cos(error))
     // When the destination lies behind the fish, turn out from the
     // school. Hold that choice through the first strokes of the U-turn.
     if(Math.abs(diff)>2.34){
       const side=Math.abs(f.yawRate)>.48?f.yawRate:(home.x<bed.x?heading.y:-heading.y)
       if(diff*side<0)diff-=Math.sign(diff)*2*PI
     }
     // If the target lies inside the turning circle, swim ahead to
     // clear it first. Commit to the side with room for a forward arc.
     const radius=f.length*(dart?.58:.7)
     if(!f.resting&&!(f.clearance>0)&&range<2*radius*Math.abs(sin(diff))&&Math.abs(diff)<1.86&&Math.abs(f.yawRate)<.5)
       f.clearance=radius
     const straight=f.clearance>0&&range<2.7*radius
     const cruise=p.y>bed.y?.158:.104
     let speed=f.resting?0:Math.min(dart?.39:cruise,range*(dart?9:4.6))*(.72+.28*Math.max(0,cos(diff)))
     // Give a crossing neighbour room without translating sideways.
     for(const other of fish)if(other!==f&&other.bed===bed){
       offset.subVectors(other.position,p)
       const forward=offset.dot(heading)
       if(forward<=0||forward>.052)continue
       const across=offset.lengthSq()-forward*forward
       if(across<.019**2)speed*=.12+.88*ss(forward,.019,.052)
     }
     f.speed+=(speed-f.speed)*(1-Math.exp(-dt*(dart||f.resting?21:13)))
     if(f.speed<.0003)f.speed=0
     const ds=dt*f.speed
     if(f.clearance>0)f.clearance-=ds
     // Share one curvature limit between pitch and yaw. Integrate the
     // centre on the mid-stroke tangent. No forward travel means no turn.
     const limit=Math.min(dart?10:3.1,f.speed/radius)
     const request=f.resting||straight?0:clamp(diff*(dart?18:8),-limit,limit)
     f.yawRate+=(request-f.yawRate)*(1-Math.exp(-dt*(dart?25:16)))
     // Begin the descent early, then ease level before the final glide.
     const slope=clamp(atan2(dz*(hiding?1.42:1.16),Math.max(.053,range)),-.49,.43)*ss(range,.027,.071)
     const nod=clamp((slope-f.pitch)*11,-3.6,3.6)
     const gain=Math.min(1,limit/Math.max(.0001,hypot(f.yawRate,nod)))
     const yaw=f.yawRate*gain*dt,rise=nod*gain*dt
     const mid=f.angle+yaw*.5,tilt=f.pitch+rise*.5
     p.x+=ds*cos(mid)*cos(tilt);p.y+=ds*sin(mid)*cos(tilt)
     p.z=Math.max(p.z+ds*sin(tilt),reefSandHeight(p.x,p.y)+.014)
     f.angle+=yaw
     const pitch=f.pitch+=rise
     f.turn+=(yaw/(dt*(dart?10:3.1))-f.turn)*(1-Math.exp(-dt*14))
     heading.set(cos(f.angle)*cos(pitch),sin(f.angle)*cos(pitch),sin(pitch))
     f.root.rotation.set(-.18*f.turn*ss(f.speed,.008,.08),-pitch,f.angle)
     f.phase=(f.phase+dt*PI*2*(1.34+1.35*f.speed/f.length+Math.abs(f.turn)))%(2*PI)
     f.stroke.value.set(f.phase,.026+.072*ss(f.speed,0,.21),f.turn)
     f.state=dart?'Darting between the blades':hiding?'Sheltering in seagrass':
       p.y>bed.y?'Edging out of cover':'Swimming along the seagrass edge'
   }
 }
 const notes={
   fact:'The little silver fish with a yellow stripe are young goatfish. The deeper-bodied olive fish are young surf parrotfish. The blades break up their outlines when they take cover.',
   question:'Which fish disappears first when a larger animal swims past? Which one comes back out first?',
   lookFor:'Choose Shelter to repeat the alarm. Follow one fish from the sand into the blades and back. These groups and their reaction times are simulated.',
   discovery:null,compare:null,references:reefRecords.find(o=>o.id==='58').inspector.references
 }
 return {fish,step,view:meadow.nurseries[0].view,notes}
}
