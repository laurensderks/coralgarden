/* Labroides bicolor. Measure t back from the upper lip in total lengths.
   All motion stays in model space. The cleaning visit aims the lip at the client. */
window.createBicolourWrasse=function(T){
 const root=new T.Group(),{sin,cos,PI,sqrt,abs,min,max}=Math,tau=2*PI
 const {smoothstep:ss,lerp:mix}=T.MathUtils
 root.name='Bicolour cleaner wrasse'
 let seed=695
 const random=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296)
 // Half breadth, dorsal and ventral silhouettes. The thin caudal stalk
 // flares into a rounded fan. The lower jaw has its own moving surface.
 const shape=[
   [0,0,0,0],[.004,.009,.008,-.005],[.016,.014,.014,-.008],[.036,.019,.020,-.013],
   [.057,.025,.028,-.024],[.09,.033,.041,-.035],[.136,.044,.059,-.054],
   [.22,.055,.09,-.080],[.30,.06,.111,-.100],[.4,.059,.117,-.108],
   [.5,.052,.107,-.109],[.612,.041,.086,-.090],[.698,.031,.064,-.076],
   [.784,.018,.044,-.059],[.814,.013,.042,-.054],[.842,.007,.029,-.044],[.861,0,-.006,-.006]]
 function profile(t){
   let i=0
   while(i+2<shape.length&&shape[i+1][0]<t)i++
   const a=shape[i],b=shape[i+1],p=shape[max(0,i-1)],q=shape[min(i+2,shape.length-1)]
   const h=b[0]-a[0],u=(t-a[0])/h
   return [1,2,3].map(j=>mix(a[j],b[j],u*u*(3-2*u))+h*u*(1-u)*
     ((1-u)*(b[j]-p[j])/(b[0]-p[0])-u*(q[j]-a[j])/(q[0]-a[0])))
 }
 function skin(){
   const c=document.createElement('canvas'),w=c.width=1024,h=c.height=320
   const g=c.getContext('2d')
   g.translate(0,h/2);g.scale(w,-w);g.lineCap='round'
   function wash(x,z,a,b,col){
     g.save();g.translate(x,z);g.scale(a,b)
     const f=g.createRadialGradient(0,0,0,0,0,1)
     f.addColorStop(0,col);f.addColorStop(1,col.slice(0,7)+'00')
     g.fillStyle=f;g.fillRect(-1,-1,2,2);g.restore()
   }
   const grad=g.createLinearGradient(0,-.115,0,.115)
   ;['#282739','#12122a','#0c1125','#151733','#29304c'].forEach((v,i)=>grad.addColorStop(i/4,v))
   g.fillStyle=grad;g.fillRect(0,-.2,1,.4)
   wash(.146,-.074,.263,.092,'#9fa8a1');wash(.154,-.026,.176,.071,'#2274a0')
   wash(.048,.003,.165,.062,'#215597')
   function stroke(x,z,curve,width,col){
     g.beginPath();g.moveTo(x,z);g.bezierCurveTo(...curve)
     g.strokeStyle=col;g.lineWidth=width;g.stroke()
   }
   // The black mask passes through the eye. A separate cool stripe
   // follows the forehead and diffuses into the scales over the shoulder.
   const streak=g.createLinearGradient(0,0,.59,0)
   for(const [p,c] of [[0,'#78bcff08'],[.18,'#88d5ff44'],[.4,'#8ed9ff4a'],[.81,'#93bcff29'],[1,'#6e9de100']])streak.addColorStop(p,c)
   for(let i=0;i<10;i++){
     stroke(.027,.001,[.134,.019,.19,.032,.32,.008],.066-i*.004,'#050c203e')
     stroke(.011,.011,[.19,.075,.315,.095,.567,.066],.050-i*.004,streak)
   }
   wash(.172,.049,.104,.013,'#97ddff80')
   wash(.166,-.03,.095,.031,'#30869ac5')
   wash(.087,-.047,.084,.023,'#4e757e')
   wash(.513,.074,.157,.048,'#19203ace')
   g.beginPath();g.moveTo(.568,.060)
   g.bezierCurveTo(.63,.107,.734,.061,.81,.064)
   g.lineTo(1,.07);g.lineTo(1,-.08);g.lineTo(.66,-.08)
   g.quadraticCurveTo(.568,-.077,.606,.035);g.closePath()
   const gold=g.createLinearGradient(0,-.1,0,.085)
   gold.addColorStop(0,'#c79a14');gold.addColorStop(.5,'#ffe309');gold.addColorStop(1,'#fff438')
   g.fillStyle=gold;g.fill()
   for(let j=-5;j<=5;j++){
     const x=.591-.020*ss(j,1,4)+.008*random(),z=j*.015
     wash(x,z,.024,.017,'#ffde0ccb');wash(x-.016,z,.015,.014,'#120e1ed9')
   }
   // Stagger the small scales. Each edge joins the node in the
   // adjacent row, with broken pigmentation along the yellow boundary.
   const nodes=[]
   for(let j=0;j<=14;j++){
     const row=nodes[j]=[]
     for(let i=0;i<=32;i++){
       const x=.854-.019*(i+.5*(j%2))+.0018*random()
       const z=(j-7)*(.015-.007*ss(x,.52,.8))-.006*ss(x,.6,.79)+.002*random()
       row.push([x,z])
     }
   }
   for(let i=0;i<32;i++)for(let j=1;j<14;j++){
     const [x,z]=nodes[j][i],k=i+1-j%2
     const boundary=.59-.029*ss(z,.01,.06)+.036*ss(-z,.03,.08)
     if(abs(x-boundary)<.032){
       const yellow=x>boundary+.024*(random()-.5)
       wash(x,z,.024,.019,yellow?'#ffef14':'#0d1021')
       wash(x,z,.011,.012,yellow?'#ffec0d':'#261b16c2')
     }
     const [a,b]=nodes[j+1][k],[d,e]=nodes[j-1][k]
     g.beginPath();g.moveTo(a,b)
     g.bezierCurveTo(mix(x,a,.53),mix(b,z,.33),x,mix(b,z,.68),x,z)
     g.bezierCurveTo(x,mix(z,e,.32),mix(x,d,.53),mix(z,e,.67),d,e)
     g.globalAlpha=(.31+.45*random())*(1-ss(x,.67,.82))*ss(x,.24,.31)
     g.lineWidth=.0013;g.strokeStyle='#01051b24';g.stroke()
     g.lineTo(...nodes[j][i+1])
     g.fillStyle=random()<.42?'#02031610':'#fbfff910';g.fill()
     stroke(a,b,[mix(x,a,.59),mix(b,z,.33),x-.0008,mix(b,z,.68),x-.0008,z],.0014,'#e6eff419')
     g.globalAlpha=1
   }
   wash(.842,-.008,.104,.106,'#ffed16ee')
   for(let i=0;i<47;i++){
     const x=.581+.027*(random()-.5),z=.112*random()-.058
     wash(x-.021*ss(z,.02,.056),z,.008,.009,i%2?'#513c158d':'#ffdf0e89')
   }
   for(const [d,col] of [[.002,'#86bad477'],[0,'#06091bc9'],[-.003,'#6ab9dc53']])
     stroke(.289+d,.04,[.251+d,.018,.287+d,-.035,.205+d,-.079],.0029,col)
   wash(.129,.014,.034,.031,'#070513')
   wash(.068,.013,.004,.003,'#021224')
   wash(.293,-.039,.04,.04,'#010211')
   for(let i=0;i<3800;i++){
     g.fillStyle=i%2?'#fffadd17':'#0003161e'
     g.fillRect(random()*.86,random()*.22-.11,.0014,.0010)
   }
   const tex=new T.CanvasTexture(c);tex.colorSpace=T.SRGBColorSpace;tex.anisotropy=4
   return tex
 }
 // Only three draws. Keep the deforming mesh and raycast surface identical.
 const parts=[]
 function batch(name,options){
   const pos=[],uv=[],col=[],index=[],weights=[],folded=[]
   function patch(rows,cols,vertex){
     for(let i=0;i<=rows;i++)for(let j=0;j<=cols;j++){
       const a=pos.length/3,b=a+cols+1
       const [t,y,z,colour,alpha=1,weight=0,reach=0,tucked]=vertex(i/rows,j/cols)
       pos.push(.5-t,y,z);weights.push(weight,reach)
       if(tucked)folded.push(...tucked)
       if(colour)col.push(colour.r,colour.g,colour.b,alpha)
       else uv.push(t,.5+z*3.2)
       if(i<rows&&j<cols)index.push(a,b,a+1,b,b+1,a+1)
     }
   }
   function finish(){
     const geo=new T.BufferGeometry()
     geo.setIndex(index)
     geo.setAttribute('position',new T.Float32BufferAttribute(pos,3))
     if(uv.length)geo.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
     if(col.length)geo.setAttribute('color',new T.Float32BufferAttribute(col,4))
     geo.computeVertexNormals()
     geo.boundingSphere=new T.Sphere(new T.Vector3(),.58)
     const mat=new T.MeshPhongMaterial({side:T.DoubleSide,specular:0x121825,shininess:40,...options})
     const m=new T.Mesh(geo,mat);m.name=name;m.receiveShadow=true;root.add(m)
     const {position:p,normal:n}=geo.attributes
     p.setUsage(T.DynamicDrawUsage);n.setUsage(T.DynamicDrawUsage)
     const part={p,n,rest:p.array.slice(),normals:n.array.slice(),weights:new Float32Array(weights)}
     if(folded.length){
       // Bake the change in surface normals once, including the creases.
       p.array.set(folded)
       geo.computeVertexNormals()
       part.closed=new Float32Array(folded)
       part.closedNormals=n.array.slice()
       p.array.set(part.rest);n.array.set(part.normals)
     }
     parts.push(part)
   }
   return {patch,finish}
 }
 const trunk=batch('Wrasse skin',{map:skin()})
 // Close each ring on the underside. Concentrate sections near the lips.
 trunk.patch(76,32,(u,v)=>{
   const t=.861*u**1.48,[w,top,bottom]=profile(t),a=tau*v-PI*.5
   return [t,w*cos(a),mix(bottom,top,.5+.5*sin(a))]
 })
 trunk.finish()
 const face=batch('Eyes and lower jaw',{vertexColors:true,shininess:85,specular:0x272832})
 const colour=hex=>new T.Color(hex)
 for(const s of [-1,1]){
   const rings=[[0,.009,0x020412],[.009,.008,0x050816],[.010,.0075,0xcf9978],
      [.012,.007,0x633427],[.016,.006,0x392329],[.018,.005,0x100d18],[.022,-.001,0x283543],[.024,-.008,0x1b2a38]]
   face.patch(rings.length-1,28,(u,v)=>{
     const [r,d,tint]=rings[Math.round(u*(rings.length-1))]
     const dt=r*cos(v*tau),dz=r*sin(v*tau)
     return [.129+dt,s*(.042+d+dt*.23-dz*.13),.014+dz,colour(tint).multiplyScalar(.95+.29*sin(v*tau)+.22*random())]
   })
   face.patch(3,12,(u,v)=>[.125+.0019*u*cos(v*tau),s*(.050-.001*u),.018+.0016*u*sin(v*tau),colour(0xb0ccde)])
 }
 face.patch(14,16,(u,v)=>{
   const t=.009+.071*u,r=sqrt(1-(1-u)**4)*(1-ss(u,.59,1)),a=v*tau
   return [t,.020*r*cos(a),-.013-.009*u+.009*r*sin(a)+.009*ss(u,.54,1),colour(sin(a)>.52?0x070a13:0x36516a),1,1-u]
 })
 face.finish()
 const fins=batch('Ray fins',{vertexColors:true,transparent:true,forceSinglePass:true})
 // The flexible outer membrane bows between rays. Sweep the crests
 // rearwards and carry the blue edging around the outside of each fin.
 function arc(points){
   return new T.CatmullRomCurve3(points.map(([t,z])=>new T.Vector3(t,0,z)))
 }
 function web(rays,edge,base,type,s=0){
   const curve=arc(edge)
   fins.patch(12,rays*4,(u,v)=>{
     const a=base(v),b=curve.getPoint(v),ridge=.5+.5*cos(v*tau*rays)
     const t=mix(a[0],b.x,u),z=mix(a[1],b.z,u),bow=sin(u*PI)*(.002+.001*ridge)
     let y=bow,c=colour(0x0c1430),opacity=.94,weight=0
     if(type==='tail'){
       c=colour(0xffed16).lerp(colour(0xb8e119),ss(u,.36,.75))
       c.lerp(colour(0x090e22),ss(u,.69,.85))
       c.lerp(colour(0x90c5f8),ss(u,.88,1)*ss(abs(v-.5),.15,.37))
       opacity=mix(.91+.075*ridge,.997,ss(u,.65,.85))
     }else if(type==='fan'){
       y=s*(a[2]+.016*u+bow)
       weight=s*u
       opacity=.13+.45*ridge**3+.12*(1-u)
       c=colour(0x263950).lerp(colour(0x84a6c8),ridge**3)
     }else{
       if(type==='pelvic')y=s*(.019+.013*u+bow)
       c.lerp(colour(0x638ed5),ss(u,.78,1))
       // Dark pigment screens the background. Only the narrow blue
       // margin transmits much light, unlike the clear pectoral fans.
       opacity=.996+.004*ridge-.069*ss(u,.88,1)
     }
     c.multiplyScalar(.8+.22*ridge+.07*random())
     // A depressed ray lies aft along the local body contour. Each
     // base is fixed. The tail gathers towards the middle of its fan,
     // while the paired ventral fins trail close under the belly.
     let tx=t,ty=y,tz=z+u*.0015*ridge
     const run=b.x-a[0],rise=b.z-a[1],span=Math.hypot(run,rise)
     if(type==='dorsal'||type==='anal'){
       tx=mix(a[0],min(.809,a[0]+span),u)
       const up=type==='dorsal',side=up?1:-1,contour=profile(tx)[up?1:2]
       tz=contour+side*mix(-.008,.006+.007*sin(PI*v)+.001*ridge,u)
       ty*=.48
     }else if(type==='pelvic'){
       tx=mix(a[0],a[0]+span,u)
       tz=profile(tx)[2]+mix(a[1]-profile(a[0])[2],-.010,u)
       ty=s*(.019+.005*u+bow)
     }else if(type==='tail'){
       tx=mix(a[0],min(1,a[0]+span),u)
       tz=mix(a[1],-.018+.54*(b.z+.018),u)
     }
     return [t,y,z+u*.0015*ridge,c,opacity,weight,weight?t-a[0]:0,[.5-tx,ty,tz]]
   })
 }
 web(20,[[.28,.101],[.346,.148],[.5,.158],[.639,.152],[.755,.107],[.801,.065],[.739,.049]],
     v=>{const t=.28+.46*v;return [t,profile(t)[1]-.008]},'dorsal')
 web(13,[[.5,-.098],[.561,-.15],[.657,-.154],[.753,-.129],[.80,-.106],[.73,-.074]],
     v=>{const t=.5+.23*v;return [t,profile(t)[2]+.008]},'anal')
 web(14,[[.949,.05],[.988,.041],[.998,.005],[1,-.052],[.986,-.111],[.947,-.155],[.905,-.148]],
     v=>[.782,.042-.099*v],'tail')
 for(const side of [-1,1]){
   web(6,[[.304,-.103],[.347,-.149],[.417,-.195],[.393,-.154],[.379,-.108]],
     v=>[.279+.082*v,-.086],'pelvic',side)
   web(13,[[.371,.027],[.40,.012],[.415,-.025],[.404,-.065],[.365,-.084],[.335,-.082]],
     v=>{
       const t=.277+.018*v,z=-.023-.037*v,[w,top,bottom]=profile(t)
       return [t,z,w*sqrt(1-((2*z-top-bottom)/(top-bottom))**2)-.0006]
     },'fan',side)
 }
 fins.finish()
 // Integrate a lateral wave at constant segment length. A stationary
 // head keeps the tip planted through a peck. Turn-induced curvature
 // builds towards the tail without stretching the lateral pattern.
 const count=112,X=new Float32Array(count+1),Y=X.slice(),C=X.slice(),S=X.slice()
 let last=0,phase=0,spread=.64
 function animate(time,speed=0,turn=0,peck=0,fold=0,inspection=0){
   const dt=max(0,min(.1,time-last));last=time
   phase=(phase+dt*(10+5*speed)*(1-.74*fold))%tau
   // More surface for a turn or a check in forward travel, less for
   // gliding. The amount and timing are inferred, not species measurements.
   const manoeuvre=ss(abs(turn),.10,.33)
   const trim=.07+.18*ss(speed,1.2,2.15)+.69*manoeuvre
   const demand=mix(trim,.88-.51*peck,inspection)*(1-fold)
   spread=mix(spread,demand,1-Math.exp(-dt*(demand>spread?8:4.6)))
   const strength=(.08+.14*speed)*(1-.79*fold)
   X[0]=.5;C[0]=1
   for(let i=1;i<=count;i++){
     const t=i/count
     const angle=ss(t,.30,.98)*(strength*sin(phase-6*t)+.78*turn)
     C[i]=cos(angle);S[i]=sin(angle)
     X[i]=X[i-1]-C[i]/count;Y[i]=Y[i-1]+S[i]/count
   }
   const gape=.014*peck+.001*(1+sin(9*time))
   for(const {p,n,rest,normals,weights,closed,closedNormals} of parts){
     const pos=p.array,normal=n.array
     let lastWeight=0,ca=1,sa=0,lift=0,narrow=0
     for(let i=0,j=0;i<rest.length;i+=3,j+=2){
       let x=rest[i],y=rest[i+1],z=rest[i+2],nx=normals[i],ny=normals[i+1]
       let nz=normals[i+2]
       if(closed){
         const tuck=1-spread
         x=mix(x,closed[i],tuck);y=mix(y,closed[i+1],tuck);z=mix(z,closed[i+2],tuck)
         nx=mix(nx,closedNormals[i],tuck);ny=mix(ny,closedNormals[i+1],tuck);nz=mix(nz,closedNormals[i+2],tuck)
       }
       const w=weights[j],reach=weights[j+1]
       if(reach){
         // Each pectoral row shares one stroke phase. Hinge each ray
         // independently at its own shoulder coordinate, clear of the skin.
         if(lastWeight!==w){
           const u=abs(w),side=Math.sign(w),q=phase*1.6-u*.64+side*.23
           // The client lies to the cleaner’s right at the gill.
           const stroke=(1-fold)*(side<0?1-.81*inspection:1)
           const a=max(0,.54+.43*sin(q)+.18*turn*side)*stroke
           narrow=u*.67*(1-ss(a,.10,.64))
           ca=cos(a);sa=side*sin(a);lift=u*(.008*sin(q-.95)-.006*fold)
           lastWeight=w
         }
         y+=reach*sa;x+=reach*(1-ca);z+=lift-narrow*(z+.047)
         const r=nx*ca+ny*sa
         ny=ny*ca-nx*sa;nx=r
       }else if(w)z-=gape*w
       const at=(.5-x)*count,k=min(count-1,Math.floor(at)),f=at-k
       const c=mix(C[k],C[k+1],f),s=mix(S[k],S[k+1],f)
       pos[i]=mix(X[k],X[k+1],f)+s*y
       pos[i+1]=mix(Y[k],Y[k+1],f)+c*y
       pos[i+2]=z
       normal[i]=nx*c+ny*s;normal[i+1]=ny*c-nx*s;normal[i+2]=nz
     }
     p.needsUpdate=true;n.needsUpdate=true
   }
 }
 animate(0)
 return {root,animate}
}
