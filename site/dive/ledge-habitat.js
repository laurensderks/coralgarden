/* Metres, Z up. The high strip is 85 cm beyond the original north limit.
   The three rock surfaces and the cave are part of the collision and
   meadow surveys before any animals are loaded. */
window.buildLedgeHabitat=function(T,scene,reef,sites){
 const V=T.Vector3,{smoothstep,clamp}=T.MathUtils
 const states={},group=new T.Group(),limestone=[],rim=[]
 // Test the actual rock surfaces along the finite path to a prey item.
 const ray=new T.Raycaster(),hits=[]
 function blocked(from,to,meshes=limestone){
   ray.ray.origin.copy(from)
   const d=ray.ray.direction.subVectors(to,from)
   ray.far=d.length()
   if(ray.far<.001)return false
   d.normalize()
   for(const mesh of meshes){
     hits.length=0
     mesh.raycast(ray,hits)
     if(hits.length)return true
   }
   return false
 }
 scene.add(group)
 const dark={value:0},shade={value:new V(0,0,0)},film={value:new V(0,0,0)}
 const grit=(x,y)=>.0044*Math.sin(47*x+.6)*Math.cos(39*y)+.0021*Math.sin(76*y-40*x)
 const geometry={
   '31':[-1.64,2.733,.069,.226,.17],
   '32':[3.813,2.435,.036,.383,.308],
   '33':[1.275,-2.55,-.053,.405,.326]
 }
 // The slug's terrace has a bite taken out of its eastern rim.
 function radius(id,a){
   const nick=id==='31'?.42*Math.exp(-Math.pow(Math.atan2(Math.sin(a+.2),Math.cos(a+.2))/.25,2)):0
   return 1+.047*Math.sin(7*a+Number(id))+.035*Math.sin(11*a+1.4)+.018*Math.sin(19*a)-nick
 }
 // An oblique limestone crest on the opening route, with lower shoulders
 // along the rest of the circuit. Coordinates and relief are in metres.
 function limestoneRelief(x,y){
   const across=y+.044
   const u=(x+.028+.11*across+1.5*across*across)/.0158
   const top=.024*Math.exp(-.5*(u*u+(across/.030)**2))
   const shoulders=.012*Math.exp(-(((x-.051-.33*y)/.027)**2+((y+.045)/.046)**2))
                 +.014*Math.exp(-(((x+.48*y-.052)/.051)**2+((y-.056)/.023)**2))
                 +.009*Math.exp(-(((x+.095)/.033)**2+((y-.028)/.041)**2))
   const rough=.00126*Math.sin(95*x+37*y)*Math.cos(124*y-27*x)
               +.00055*Math.cos(194*y+83*x)*Math.sin(187*x-47*y)
               +.00021*Math.cos(327*x+263*y)*Math.sin(311*y-103*x)
   return top+shoulders+rough
 }
 function surface(id,x,y){
   const [, ,z,w,h]=geometry[id]
   const r=Math.hypot(x/w,y/h)/radius(id,Math.atan2(y/h,x/w))
   if(r>1)return -1
   return z+(id==='32'?grit(x,y):id==='31'?limestoneRelief(x,y)*(1-smoothstep(r,.58,.78)):.0019*Math.sin(35*x-35*y))-.042*smoothstep(r,.77,1)
 }
 function install(g,name,x,y,z,w,h,depth){
   const mesh=new T.Mesh(g,reef.rocks[0].material)
   mesh.position.set(x,y,z);mesh.name=name;mesh.castShadow=mesh.receiveShadow=true
   mesh.userData={reefId:'rock',kind:'rock'};scene.add(mesh);mesh.updateMatrixWorld()
   if(name.startsWith('Limestone'))limestone.push(mesh)
   if(name==='Limestone 13'||name==='Limestone 14')rim.push(mesh)
   reef.rocks.push(mesh);reef.obstacles.push([x,y,z,w,h,depth])
 }
 function patina(g,paint){
   const p=g.attributes.position,colors=[]
   for(let i=0;i<p.count;i++){
     const x=p.getX(i),y=p.getY(i),z=p.getZ(i)
     const light=paint(x,y,z)*(.95+.1*Math.sin(x*32+y*23+z*42))
     colors.push(.287*light,.215*light,.136*light)
   }
   g.setAttribute('color',new T.Float32BufferAttribute(colors,3));g.computeVertexNormals()
 }
 function terrace(id){
   const [x,y,z,w,h]=geometry[id],mid=(z-.31)/2,depth=z-mid
   const g=new T.BufferGeometry(),p=[],ix=[],N=id==='31'?244:106,M=id==='31'?92:29
   for(let i=0;i<=M+6;i++)for(let j=0;j<N;j++){
     const a=j*Math.PI*2/N,r=radius(id,a)*Math.min(1,i/M)
     const u=r*w*Math.cos(a),v=r*h*Math.sin(a),b=Math.max(0,i-M)/6
     const f=1+b*(.1*Math.sin(5*a+b*3)+.052*Math.cos(14*a)-.06)
     const top=surface(id,u*.99999,v*.99999)
     p.push(u*f,v*f,top-mid-b*(top+.32))
     const k=i*N+j,l=i*N+(j+1)%N
     if(i)ix.push(k-N,k,l,l,l-N,k-N)
   }
   g.setAttribute('position',new T.Float32BufferAttribute(p,3));g.setIndex(ix)
   patina(g,(x,y,z)=>.48+.48*smoothstep(z,0,depth)+(id==='31'?
     .077*Math.sin(262*x+51*y)*Math.cos(344*y-66*x)+.1*Math.sin(94*x+177*y+126*z):0))
   install(g,'Grazing shelf '+id,x,y,mid,w,h,depth)
 }
 // Separate roof, buttresses, rear wall and apron keep the exit genuinely open.
 function outcrop(x,y,z,w,h,d,key){
   const g=reef.limestone.outcrop(w,h,d,key)
   patina(g,(u,v,s)=>.26+.54*smoothstep(s,-d,d)+.22*smoothstep(-v,0,h))
   install(g,'Limestone '+key,x,y,z,w,h,d)
 }
 for(const id in geometry)terrace(id)
 // Raise the chamber onto the original reef spur. Anchor the back and
 // sides below the sand so the overhang also reads from a low side view.
 const lift=.605,offset=.56
 outcrop(1.24+offset,2.583,.031,.94,.613,.4,15)
 outcrop(.56+offset,2.49,.008,.28,.409,.434,16)
 outcrop(1.893+offset,2.556,.014,.308,.426,.468,17)
 const rocks=[
  [1.241,2.716,.323,.87,.509,.128,1],[1.285,3.013,.007,.83,.195,.364,2],
  [.55,2.625,-.01,.173,.36,.36,3],[1.947,2.636,-.019,.192,.343,.32,4],
  [1.226,2.483,-.23,.85,.68,.106,5],[.416,2.257,-.143,.221,.319,.185,6],
  [2.09,2.432,-.141,.224,.31,.207,7],[.845,2.951,.398,.368,.266,.145,8],
  [-1.917,2.794,-.052,.198,.24,.229,9],[-1.489,2.974,-.091,.277,.162,.235,10],
  [3.498,2.695,-.074,.205,.232,.212,11],[4.159,2.513,-.108,.165,.284,.174,12],
  [1.625,-2.336,-.15,.178,.164,.165,13],[1.041,-2.697,-.195,.166,.156,.158,14]
 ]
 for(const row of rocks){if(row[6]<=8){row[2]+=lift;row[0]+=offset}outcrop(...row)}
 // Broken plates on the rear face and a ragged lip leave two clear
 // feeding lanes. Keep all projections behind or outside those lanes.
 const plates=[
  [1.42,2.825,.513,.257,.104,.079],[1.64,2.89,.556,.268,.139,.073],
  [1.816,2.844,.62,.157,.087,.164],[2.16,2.82,.667,.279,.103,.068],
  [1.934,2.875,.765,.239,.114,.056],[1.641,2.89,.745,.178,.12,.087],
  [1.224,2.524,.744,.195,.267,.126],[1.15,2.411,.522,.174,.225,.158],
  [2.398,2.485,.576,.154,.221,.132],[2.296,2.656,.759,.203,.25,.092],
  [1.79,2.501,.451,.17,.21,.077],[1.714,2.71,.49,.132,.143,.071],
  [1.518,2.285,.844,.18,.135,.074],[2.071,2.291,.824,.232,.145,.092],
  [2.284,2.33,.484,.136,.197,.069],[1.29,2.267,.5,.094,.105,.068]
 ]
 plates.forEach((p,i)=>outcrop(...p,18+i))
 for(const [id,size,tilt,angle] of [['31',.094,.94,-1.38],['32',.467,1.14,-1.56],['33',.381,.92,-1.29],['34',.244,.085,-1.57],['35',.248,.14,-1.57]]){
   const root=new T.Group(),focus=new V()
   const target=sites[id]={userData:{reefId:id,focus,size,tilt,angle}}
   group.add(root)
   states[id]={id,root,target,focus,models:[],pending:new Set(),tier:-1,status:'',p:root.position}
 }
 const cave={userData:{reefId:'34',focus:new V(1.24+offset,2.38,.037+lift),size:.918,tilt:.164,angle:-Math.PI/2,wide:true}}
 // Approximate the horizontal spine envelope with 16 finite probes.
 const tip=new V(),centre=new V()
 function fits(x,y){
   centre.set(geometry[33][0]+x,geometry[33][1]+y,surface('33',x,y)+.028)
   for(let i=0;i<16;i++){
     const a=i*Math.PI/8
     tip.set(.17*Math.cos(a),.17*Math.sin(a),0).add(centre)
     if(blocked(centre,tip,rim))return false
   }
   return true
 }
 return {states,blocked,fits,group,dark,shade,film,geometry,surface,cave,lift,offset}
}
