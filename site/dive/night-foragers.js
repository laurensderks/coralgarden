/* Sand-flat residents. Fractional body length, snout to tail, with +X
   forward and +Z up. The planted parts of the fins use the same piecewise
   linear seabed as the sand mesh. Distances and simulation time are SI. */
window.createNightForagers=function({THREE:T,reef,ocean,scene}){
 const V=(...v)=>new T.Vector3(...v),{sin,cos,PI,hypot,abs,max,min}=Math,tau=PI*2
 const {smoothstep:ss,lerp:mix,clamp}=T.MathUtils
 function seeded(s){return ()=>((s=Math.imul(s,1664525)+1013904223>>>0)/4294967296)}
 // Paint the goatfish in body coordinates once. The scale rows follow
 // the narrowing peduncle. The silvery cheek and gill plate stay smooth.
 function goatfishSkin(g,rnd,side){
   g.save()
   g.scale(1,.803)
   function wash(x,z,w,h,c){
     g.save();g.translate(x,z);g.scale(w,h)
     const q=g.createRadialGradient(0,0,0,0,0,1)
     q.addColorStop(0,c);q.addColorStop(1,c.slice(0,7)+'00')
     g.fillStyle=q;g.fillRect(-1,-1,2,2);g.restore()
   }
   function stroke(start,curve,width,color){
     g.beginPath();g.moveTo(...start);g.bezierCurveTo(...curve)
     g.strokeStyle=color;g.lineWidth=width;g.stroke()
   }
   wash(.47,-.041,.385,.063,'#ffe8ee8a')
   wash(.33,.036,.33,.048,'#ecfff993')
   wash(.116,-.019,.12,.062,'#fcf2edb5')
   wash(.154,-.016,.061,.056,'#e6c6e06f')
   wash(.04,-.026,.053,.023,'#aebcca90')
   wash(.206,.012,.053,.059,'#eee7c563')
   wash(.825,.003,.062,.032,'#d5cf5799')
   // Rows share their junctions. Each curved rear rim ends exactly on
   // the next row, even as the plates narrow towards the tail.
   const step=.609/35,grid=[]
   for(let j=0;j<=14;j++){
     const row=grid[j]=[]
     for(let i=0;i<=37;i++){
       const x=.203+step*(i+.5*(j%2))+.012*((j-7)/6)**2+(rnd()-.5)*.0012
       const size=1-.69*ss(x,.37,.86)
       const z=.006+size*((j-7)*.018+.0018*sin(13*x+side)+.0013*(rnd()-.5))
       row.push([x,z])
     }
   }
   function rim(a,b){
     // The tangent rounds off on the tailward side of a scale.
     const d=b[0]-a[0],dz=b[1]-a[1]
     g.bezierCurveTo(a[0]+d*(d>0?.45:.02),a[1]+dz*.32,
       b[0]-d*(d>0?.02:.45),b[1]-dz*.32,...b)
   }
   for(let j=1;j<14;j++)for(let i=36;i>0;i--){
     const [x,z]=grid[j][i],k=i-1+j%2
     const top=grid[j+1][k],back=grid[j][i],bottom=grid[j-1][k],front=grid[j][i-1]
     const strength=(.16+.69*ss(z,-.017,.045))*(.40+.60*rnd())*ss(x,.21,.262)*(1-.63*ss(z,.061,.097))
     const grad=g.createLinearGradient(front[0],0,x,0)
     const tint=rnd()>.51?'255,243,215':'221,238,255'
     grad.addColorStop(0,'rgba(101,99,68,'+strength*.19+')')
     grad.addColorStop(.60,'rgba('+tint+','+(.076+strength*.47)+')')
     grad.addColorStop(1,'rgba(100,105,67,'+strength*.34+')')
     g.beginPath();g.moveTo(...top);rim(top,back);rim(back,bottom);rim(bottom,front);rim(front,top)
     g.fillStyle=grad;g.fill()
     g.beginPath();g.moveTo(...top);rim(top,back);rim(back,bottom)
     g.lineWidth=.0027;g.strokeStyle='rgba(121,112,69,'+strength*.28+')';g.stroke()
     g.lineWidth=.0012;g.strokeStyle='rgba(98,91,58,'+strength*.44+')';g.stroke()
   }
   // The stripe gains colour just behind the operculum. Individual
   // scales break up its aureate edges and the ends of the dark patch.
   const stripe=g.createLinearGradient(.116,0,.849,0)
   for(const [p,c] of [[0,'#e9d98700'],[.13,'#e6d47860'],[.29,'#ecc33cb0'],[.45,'#f2c52bdc'],[.85,'#efc332e8'],[1,'#e8cc5090']])stripe.addColorStop(p,c)
   const band=(x)=>.007+.001*sin(11*x)-.006*ss(x,.62,.85)
   for(const [width,col] of [[.029,'#e7ffff62'],[.022,stripe]]){
     g.beginPath()
     for(let i=0;i<=96;i++){
       const x=.116+.720*i/96
       g.lineTo(x,band(x)+(rnd()-.5)*.0016)
     }
     g.strokeStyle=col;g.lineWidth=width;g.stroke()
   }
   for(let i=2;i<=35;i++){
     const [x,z]=grid[7][i]
     g.beginPath();g.moveTo(...grid[8][i]);rim(grid[8][i],grid[7][i]);rim(grid[7][i],grid[6][i])
     g.lineWidth=.0014;g.strokeStyle='#9268243c';g.stroke()
     wash(x,z,.008,.012,rnd()>.44?'#ffe47369':'#b8921d36')
   }
   for(let j=0;j<3;j++)stroke([.214,-.018-j*.016],[.35,-.016-j*.015,.5,-.019-j*.013,.693-j*.045,-.012-j*.012],.0016,'#cfa95829')
   wash(.368,.006,.035,.017,'#655640ca')
   g.beginPath()
   for(let i=0;i<72;i++){
     const a=i*tau/72,irregular=1+.092*(rnd()-.5)+.037*sin(8*a)
     const round=q=>Math.sign(q)*Math.pow(abs(q),.65)
     g.lineTo(.368+.023*round(cos(a))*irregular,.006+.0122*round(sin(a))*irregular)
   }
   g.closePath();g.fillStyle='#201d1bee';g.fill()
   wash(.366,.006,.025,.012,'#0b1014e6')
   // A pearly bevel around the operculum, cheek, nostrils and orbit.
   g.lineCap='round'
   for(const [d,w,c] of [[.002,.009,'#dcc9c660'],[0,.004,'#65585d9b'],[-.001,.0016,'#795658c2'],[-.004,.004,'#fffdf2dc'],[.005,.002,'#fff5edc0']])
     stroke([.19+d,.027],[.231+d,.015,.224+d,-.058,.189+d,-.082],w,c)
   stroke([.135,-.008],[.149,-.017,.163,-.014,.198,-.006],.003,'#fffbee9b')
   stroke([.167,-.012],[.164,-.032,.168,-.047,.171,-.053],.0035,'#d8bb6480')
   stroke([.055,-.052],[.083,-.061,.148,-.059,.192,-.07],.003,'#fdf9ed83')
   wash(.112,.013,.044,.038,'#807f689c')
   wash(.11,.006,.033,.025,'#efe3ffe3')
   for(const x of [.051,.066]){
     const z=-.015+(x-.051)*.48
     wash(x,z,.006,.004,'#fcfff2d8')
     wash(x,z+.0016,.0039,.0026,'#4c5254ef')
   }
   g.restore()
 }
 // The two sides get separate spot fields. Project the flank in anatomical
 // coordinates so the shoulder ring stays round where the back curves away.
 function skin(shark){
   const c=document.createElement('canvas'),w=c.width=1536,h=c.height=512
   const g=c.getContext('2d',{willReadFrequently:true}),rnd=seeded(shark?620:360)
   for(const side of [0,1]){
     g.save();g.translate(0,128+256*side);g.scale(w,-w)
     const gradient=g.createLinearGradient(0,-.082,0,.082)
     const palette=shark?['#ddcda6','#dac291','#bc925f','#95724c','#765139']:['#fff6f0','#fbe3e2','#efdad6','#d4cabb','#928e79']
     palette.forEach((col,i)=>gradient.addColorStop(i*.25,col))
     g.fillStyle=gradient;g.fillRect(0,-.084,1,.168)
     function spot(x,y,a,b,colour){
       g.beginPath();g.ellipse(x,y,a,b,0,0,tau);g.fillStyle=colour;g.fill()
     }
     if(shark){
       // Saddles are strongest along the dorsal midline of this young fish.
       for(const [x,r] of [[.142,.032],[.33,.053],[.475,.045],[.61,.035],[.732,.037],[.846,.03],[.938,.021]]){
         for(let j=0;j<13;j++){
           const z=.062-j*.0022
           spot(x,z,r*(1-.036*j),.08-j*.003,'rgba(55,28,18,.061)')
         }
       }
       for(let i=0;i<155;i++){
         const x=rnd(),y=rnd()*.07-.021,r=(.0022+rnd()*.0056)*(x<.11?.48:x>.7?.73:1)
         if(hypot(x-.239,y-.016)<.041)continue
         spot(x,y,r*1.19,r,'#52342190');spot(x,y,r,r*(.72+.43*rnd()),'#332116ce')
       }
       for(let i=0;i<150;i++)spot(rnd(),rnd()*.086-.04,.0008+rnd()*.0014,.0016,'#ffe9b770')
       spot(.237,.015,.040,.036,'#7c532f')
       spot(.237,.015,.035,.031,'#eddaa9')
       spot(.237,.015,.029,.0265,'#211916')
       spot(.236,.015,.026,.025,'#100f0e')
       for(const [x,y,r] of [[.287,.019,.009],[.27,-.012,.006],[.201,-.009,.006],[.283,.034,.006]])
         spot(x,y,r,r*.92,'#281915')
       for(let j=0;j<5;j++){
         g.beginPath();g.moveTo(.124+j*.0104,.011-j*.001)
         g.quadraticCurveTo(.13+j*.0104,-.002,.124+j*.0104,-.019+j*.001)
         g.lineWidth=.0023;g.strokeStyle='#3e251b';g.stroke()
       }
     }else goatfishSkin(g,rnd,side)
     // Fine mottling across the tissue and uneven pigment boundaries.
     for(let j=0;j<(shark?9000:2400);j++){
       const r=.00036+.0012*rnd()
       spot(rnd(),.16*rnd()-.08,r,r*.73,j%3?'#ffffef35':'#3722153b')
     }
     g.restore()
   }
   g.filter=shark?'blur(1.15px)':'blur(.58px)';g.drawImage(c,0,0)
   const pix=g.getImageData(0,0,w,h)
   for(let i=0;i<pix.data.length;i+=4){
     const k=(rnd()+rnd()-1)*(shark?43:11)
     for(let j=0;j<3;j++)pix.data[i+j]+=k
   }
   g.putImageData(pix,0,0)
   const t=new T.CanvasTexture(c);t.colorSpace=T.SRGBColorSpace;t.anisotropy=4;return t
 }
 let cleaner
 function actor(shark){
   const id=shark?'62':'36',length=shark?.30:.22,root=new T.Group()
   const f={id,length,root,position:root.position,heading:V(1,0,0),scale:1,update,getFocus,cleaning:0}
   root.name=shark?'Epaulette shark':'Yellowstripe goatfish'
   root.scale.setScalar(length);root.rotation.order='ZYX';scene.add(root)
   const anim=[],feet=[],feelers=[],rnd=seeded(+id)
   // These are tightly packed, indexed Float32 grids. Accumulate area-weighted
   // normals directly, without converting six BufferAttribute vectors per face.
   function normals(part){
     const g=part.m.geometry,idx=g.index.array,p=part.p.array,n=g.attributes.normal.array
     n.fill(0)
     for(let k=0;k<idx.length;k+=3){
       const a=idx[k]*3,b=idx[k+1]*3,c=idx[k+2]*3
       const x=p[c]-p[b],y=p[c+1]-p[b+1],z=p[c+2]-p[b+2]
       const u=p[a]-p[b],v=p[a+1]-p[b+1],w=p[a+2]-p[b+2]
       const nx=y*w-z*v,ny=z*u-x*w,nz=x*v-y*u
       n[a]+=nx;n[b]+=nx;n[c]+=nx
       n[a+1]+=ny;n[b+1]+=ny;n[c+1]+=ny
       n[a+2]+=nz;n[b+2]+=nz;n[c+2]+=nz
     }
     for(let i=0;i<n.length;i+=3){
       const x=n[i],y=n[i+1],z=n[i+2],s=1/(Math.sqrt(x*x+y*y+z*z)||1)
       n[i]=x*s;n[i+1]=y*s;n[i+2]=z*s
     }
     g.attributes.normal.needsUpdate=true
     part.p.needsUpdate=true
   }
   const material=(color,extra)=>new T.MeshPhongMaterial({color,specular:0x171919,shininess:25,side:T.DoubleSide,...extra})
   const bodyMat=material(0xffffff,{map:skin(shark),specular:shark?0x0f0d0c:0x383c3c,shininess:shark?16:45})
   function mesh(name,geometry,mat){
     const o=new T.Mesh(geometry,mat)
     o.name=name;root.add(o);o.receiveShadow=true
     return o
   }
   // Every multi-section surface has a rest mesh. Positional deformation
   // applies to the pick geometry too, including the two contacting barbels.
   function surface(name,rows,cols,point,mat){
     const pos=[],uv=[],idx=[],colors=[],g=new T.BufferGeometry()
     for(let i=0;i<=rows;i++)for(let j=0;j<=cols;j++){
       const [x,y,z,u,v,tint]=point(i/rows,j/cols)
       pos.push(x,y,z);uv.push(u||0,v||0)
       if(tint!==undefined)colors.push(tint,tint,tint)
       if(i<rows&&j<cols){
         const a=i*(cols+1)+j,b=a+cols+1
         idx.push(a,b,a+1,b,b+1,a+1)
       }
     }
     g.setIndex(idx);g.setAttribute('position',new T.Float32BufferAttribute(pos,3))
     g.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
     if(colors.length)g.setAttribute('color',new T.Float32BufferAttribute(colors,3))
     g.computeVertexNormals()
     const m=mesh(name,g,mat)
     const part={m,p:g.attributes.position,rest:new Float32Array(pos),rows,cols}
     m.frustumCulled=false
     g.boundingSphere=new T.Sphere(V(),.75)
     return part
   }
   const profile=shark?[
    [0,.0001,.001,-.004],[.012,.029,.014,-.004],[.035,.047,.025,-.001],[.076,.054,.034,.003],
    [.141,.053,.042,.003],[.216,.056,.050,.005],[.29,.047,.046,.003],[.394,.038,.036,0],
    [.5,.032,.032,0],[.62,.023,.027,0],[.72,.016,.021,0],[.79,.012,.019,.001],
    [.86,.009,.026,-.001],[.91,.007,.021,.006],[.94,.005,.012,.013],[.978,.0028,.009,.024],[1,.0002,.001,.033]]:
    [[0,.001,.002,-.049],[.004,.011,.012,-.048],[.017,.021,.025,-.044],[.044,.032,.041,-.034],
     [.080,.041,.057,-.024],[.115,.048,.069,-.016],[.155,.053,.079,-.011],[.214,.059,.086,-.006],
     [.302,.062,.094,-.002],[.39,.059,.092,-.001],[.52,.049,.078,-.002],[.66,.031,.050,-.002],
     [.752,.019,.033,0],[.805,.013,.028,0],[.824,.009,.026,0],[.84,.003,.014,0],[.85,0,0,0]]
   function sizes(x){
     let i=0
     while(i+2<profile.length&&profile[i+1][0]<x)i++
     const a=profile[i],b=profile[i+1],p=profile[max(0,i-1)],q=profile[min(i+2,profile.length-1)]
     const h=b[0]-a[0],u=(x-a[0])/h
     return [1,2,3].map(j=>mix(a[j],b[j],u*u*(3-2*u))+h*u*(1-u)*((1-u)*(b[j]-p[j])/(b[0]-p[0])-u*(q[j]-a[j])/(q[0]-a[0])))
   }
   // Keep the two UV islands independent along the centreline.
   const flanks=[]
   for(const s of [1,-1]){
     const trunk=surface('Skin',108,24,(u,v)=>{
       const t=u*(shark?1:.85),[w,h,c]=sizes(t),a=(v-.5)*PI*s,y=cos(a)*w*s,z=sin(a)*h+c
       return [.5-t,y,z,t,(s>0?.75:.25)+clamp((shark?z:z*.803)*3,-.24,.24)]
     },bodyMat)
     anim.push(trunk);flanks.push(trunk)
   }
   function oval(name,x,y,z,rx,ry,rz,mat){
     const o=mesh(name,new T.SphereGeometry(1,24,16),mat)
     o.position.set(x,y,z);o.scale.set(rx,ry,rz);return o
   }
   const dark=material(0x201a17),black=material(0x070a0f,{specular:0x445358,shininess:105})
   const iris=material(0x928458),lip=material(0xcba77f)
   const bone=material(0xe4e5d2),rim=material(0x987147)
   function tube(name,points,r,mat){
     return mesh(name,new T.TubeGeometry(new T.CatmullRomCurve3(points.map(p=>V(...p))),16,r,7,false),mat)
   }
   function flank(t,z){
     const [w,h,c]=sizes(t)
     return w*Math.sqrt(max(0,1-((z-c)/h)**2))
   }
   // Build the cornea and the fleshy edges of the mouth directly on
   // the curved head, so they read correctly even from in front.
   function relief(name,rows,cols,shape,gloss){
     const rgb=[]
     const o=surface(name,rows,cols,(u,v)=>{
       const [x,y,z,hex,light=1]=shape(u,v),c=new T.Color(hex)
       rgb.push(c.r*light,c.g*light,c.b*light)
       return [x,y,z]
     },material(0xffffff,{vertexColors:true,...gloss}))
     o.m.geometry.setAttribute('color',new T.Float32BufferAttribute(rgb,3))
     anim.push(o)
   }
   if(!shark){
     const lips=[[-.010,-.002,0xd6cdcc],[-.006,.002,0xbba3a1],[-.004,.004,0xe2cdc1],
       [-.002,.004,0xa78a7c],[-.0009,.002,0x604844],[0,.0017,0x382826],[.0009,.002,0x674b44],
       [.002,.0044,0xc4aca1],[.004,.0042,0xe0d5c9],[.006,.002,0xc7b5ac],[.009,-.002,0xb7b3af]]
     relief('Mouth',48,lips.length-1,(u,v)=>{
       const [dz,d,c]=lips[Math.round(v*(lips.length-1))]
       const k=u*2-1,r=abs(k),w=1-r**3,t=.002+.036*r*r
       const z=-.049-.005*r+.002*r**5+dz*w
       const step=d*w-.001*r**7
       return [.5-t+step*(1-r),Math.sign(k)*(flank(t,z)*min(1,r*5)+step*r),z,c]
     })
   }
   for(const s of [-1,1]){
     if(shark){
       for(const [offset,a,b,d,mat] of [[-.12,1.24,.5,1.19,rim],[.07,1.07,.48,1.05,dark],[.18,.97,.42,.98,iris],[.37,.70,.32,.39,black]])
         oval('Eye',.428,s*(.042+.014*offset),.021,.014*a,.014*b,.014*d,mat)
       oval('Nostril',.487,s*.0235,-.010,.005,.002,.0027,dark)
       oval('Spiracle',.397,s*.049,.017,.01,.0044,.008,rim)
       oval('Spiracle aperture',.397,s*.052,.018,.007,.0032,.005,dark)
       tube('Nasal barbel',[[.481,s*.024,-.012],[.484,s*.023,-.024],[.49,s*.022,-.029]],.0026,lip)
       tube('Jaw',[[.469,0,-.024],[.463,s*.022,-.023],[.448,s*.041,-.016]],.002,dark)
     }else{
       const bands=[[0,0x070c14],[.05,0x070c14],[.18,0x070c14],[.29,0x070c14],[.36,0x070c14],[.485,0x080e16],[.5,0x414245],[.538,0xc99660],
         [.59,0xf6ddaa],[.73,0xb6a698],[.79,0x776b5f],[.86,0x656b66],[.91,0xc4c4af],[.96,0xd6d7ce],[1.09,0xaaafa8]]
       relief('Eye',bands.length-1,64,(u,v)=>{
         const [r,col]=bands[Math.round(u*(bands.length-1))],a=tau*v
         const t=.112-.022*r*cos(a),z=.013+.021*r*sin(a)
         const y=flank(t,z)+.008*(1-r*r)+.0013*ss(r,.79,.9)
         const glint=r>.27&&r<.38&&a>1.96&&a<2.16
         const tint=r>.51&&r<.79?.92+.23*sin(a)+.23*sin(23*a)+.28*rnd():1
         return [.5-t,y*s,z,glint?0x8da7bb:col,tint]
       },{shininess:84,specular:0x495860})
       const barbel=surface('Sensory barbel',22,8,()=>[0,0,0],bone)
       barbel.side=s;feelers.push(barbel)
     }
   }
   // Each pectoral ray pivots on the goatfish's curved shoulder. Only
   // the seam sits just below the triangulated skin. Store the blade
   // flat here and set the opening angle in the stroke below.
   function pectoral(side){
     const edge=new T.CatmullRomCurve3([
       [.311,.008],[.375,.006],[.418,-.004],[.433,-.014],
       [.397,-.032],[.349,-.045],[.309,-.044]
     ].map(([t,z])=>V(.5-t,0,z)))
     const rgba=[]
     const part=surface('Pectoral fin',12,64,(u,v)=>{
       const t=.239+.017*v,z=.001-.032*v
       const [w,h,c]=sizes(t)
       const y=w*Math.sqrt(1-((z-c)/h)**2)-.00032
       const tip=edge.getPoint(v),ridge=.5+.5*cos(tau*16*v)
       const camber=sin(PI*u)*(.0014+.0006*ridge)
       const ray=ridge**4
       rgba.push(.79+.14*ray,.66+.20*ray,.62+.21*ray,.62-.31*u+.31*ray)
       return [mix(.5-t,tip.x,u),side*y,mix(z,tip.z,u)+camber]
     },pale)
     part.m.geometry.setAttribute('color',new T.Float32BufferAttribute(rgba,4))
     part.pectoral=side
     anim.push(part)
   }
   // Fin rays run from the embedded base to a swept, cambered margin.
   const sail=material(0xb68b5c,{vertexColors:true,forceSinglePass:true})
   const pale=material(0xfffcf5,{vertexColors:true,transparent:true,opacity:.78,forceSinglePass:true})
   function fin(name,base,edge,rays,mat=sail,s=0,rear=false){
     const path=new T.CatmullRomCurve3(edge.map(([t,y,z])=>V(.5-t,y,z)))
     const part=surface(name,12,rays*4,(u,v)=>{
       const p=path.getPoint(v),start=base(v)
       const x=mix(.5-start[0],p.x,u),y=mix(start[1],p.y,u),z=mix(start[2],p.z,u)
       const ridge=.5+.5*cos(tau*v*rays),fold=sin(PI*u)*(.003+.002*ridge)
       const a=shark?(.62+.23*sin(PI*u)+.08*ridge+.21*rnd()):(.73+.39*ridge+.12*rnd())
       return [x,y+(s?0:fold),z+(s?fold:0),0,0,a]
     },mat)
     if(shark&&s){
       part.s=s;part.rear=rear
       part.offset=(s===1?0:.5)+(rear?.46:0)
       feet.push(part)
     }else{part.flap=s;anim.push(part)}
   }
   if(shark){
     for(const [t,z] of [[.445,.026],[.615,.021]]){
       fin('Dorsal fin',v=>[t+.108*v,0,z-.012],[[t,0,z-.003],[t+.043,0,z+.039],[t+.087,0,z+.049],[t+.091,0,z+.024],[t+.128,0,z+.002],[t+.105,0,z-.007]],9)
     }
     fin('Anal fin',v=>[.739+.064*v,0,-.014],[[.738,0,-.015],[.779,0,-.036],[.812,0,-.035],[.802,0,-.017]],6)
     fin('Subterminal lobe',v=>[.816+.129*v,0,0],[[.811,0,-.015],[.863,0,-.04],[.916,0,-.032],[.945,0,.007]],9)
     for(const s of [-1,1]){
       fin('Pectoral fin',v=>[.175+.072*v,s*.04,-.018],[[.18,s*.042,-.017],[.18,s*.078,-.025],[.211,s*.108,-.04],[.253,s*.107,-.045],[.278,s*.08,-.042],[.266,s*.058,-.036],[.238,s*.037,-.018]],11,sail,s)
       fin('Pelvic fin',v=>[.378+.058*v,s*.026,-.017],[[.377,s*.027,-.017],[.384,s*.06,-.03],[.412,s*.085,-.033],[.454,s*.077,-.033],[.462,s*.05,-.027],[.44,s*.021,-.014]],10,sail,s,true)
     }
   }else{
     // Each control point is a ray tip. Fan the rays out from a narrow
     // buried seam and leave a shallow scallop in the web between them.
     const veil=material(0xffffff,{vertexColors:true,transparent:true,opacity:.92,forceSinglePass:true})
     const pelvic=material(0xffe9d7,{vertexColors:true,transparent:true,opacity:.43,forceSinglePass:true})
     function fanFin(name,side,from,to,tips,tail=false){
       const path=new T.CatmullRomCurve3(tips.map(([t,h])=>V(t,0,h)))
       const gaps=tips.length-1,rgba=[]
       const part=surface(name,9,gaps*6,(u,v)=>{
         const a=mix(from,to,v),[,h,c]=sizes(a),tip=path.getPoint(v)
         const rib=(.5+.5*cos(tau*gaps*v))**9
         const wave=sin(PI*u),edge=sin(PI*gaps*v)**2
         const reach=u-.014*edge*u**4
         const t=mix(a,tip.x,reach)-(tail?0:.0038)*wave*(1-v)
         const z0=tail?c+side*.023*(1-v):c+side*(h-.006)
         const z=mix(z0,side*tip.z,reach)+side*wave*(tail?-.005*(1-v):.002)
         const y=wave*(.00085+.00035*rib)*sin(PI*v)
         // Pale silver rays, a clear free margin and a soft yellow wash
         // towards the leading edges of the fork. Colours are linear RGB.
         const gold=tail?(.35+.63*(1-v)**2)*(.72+.28*u):.045
         const light=.82+.22*rib+.08*(1-u)
         const alpha=(tail?.61:.32)+.31*rib+.10*(1-u)-.10*u**3
         rgba.push(light*(.70+.19*gold),light*(.79-.06*gold),light*(.74-.69*gold),alpha)
         return [.5-t,y,z]
       },veil)
       part.m.geometry.setAttribute('color',new T.Float32BufferAttribute(rgba,4))
       anim.push(part)
     }
     fanFin('Spiny dorsal',1,.277,.434,[
       [.407,.161],[.426,.164],[.431,.154],[.434,.141],[.437,.128],[.440,.115],[.444,.102],[.449,.090]])
     fanFin('Soft dorsal',1,.527,.645,[
       [.615,.117],[.625,.117],[.629,.109],[.633,.100],[.638,.092],[.645,.083],[.652,.075],[.659,.067],[.666,.059]])
     fanFin('Anal fin',-1,.547,.646,[
       [.605,.115],[.620,.117],[.628,.113],[.634,.106],[.638,.095],[.644,.085],[.652,.075],[.660,.064]])
     for(const s of [-1,1]){
       const reach=s>0?1:.994,depth=s>0?.123:.117
       fanFin('Caudal lobe',s,.788,.823,[
         [reach,depth],[reach-.006,depth-.010],[.965,.087],[.941,.066],[.920,.047],
         [.901,.031],[.886,.017],[.879,.007],[.877,0]],true)
       pectoral(s)
       fin('Pelvic fin',v=>[.273+.067*v,s*.022,-.073],[[.27,s*.025,-.067],[.349,s*.038,-.13],[.415,s*.041,-.128],[.347,s*.022,-.071]],6,pelvic,s)
     }
   }
   // Arc-length sampling keeps speed independent of the radius of a turn.
   // Both loops lie on exposed sand, outside the central coral garden.
   const route=new T.CatmullRomCurve3((shark?
     [[2.21,-.651],[2.45,-.637],[2.68,-.83],[2.64,-1.13],[2.39,-1.36],[2.14,-1.21],[2.042,-.907]]:
     [[-2.17,-2.17],[-1.92,-2.14],[-1.671,-2.32],[-1.561,-2.62],[-1.88,-2.927],[-2.22,-2.84],[-2.367,-2.45]]).map(([x,y])=>V(x,y,0)),true)
   route.arcLengthDivisions=1024
   const perimeter=route.getLength(),at=(d,p)=>route.getPointAt((1+d%perimeter/perimeter)%1,p)
   if(!shark){
     f.flank=(t,z)=>flank(t,z)*expansion(t,z)
     cleaner=createCleaningVisit(T,scene,ocean,f,at,perimeter)
   }
   const center=V(),ahead=V(),up=V(),focus=V(),test=V(),world=V()
   const sample=(x,y)=>reefSandHeight(center.x+length*(cx*x-cy*y),center.y+length*(cy*x+cx*y))
   let age=0,distance=0,phase=0,energy=0,cx=1,cy=0,probe=0,pitch=0,breath=0,arch=0
   const stations=96,bend=new Float32Array(stations+1),lift=new Float32Array(stations+1)
   const sediment=[],sand=shark?null:new T.BufferGeometry()
   let grains
   if(sand){
     for(let i=0;i<30;i++)sediment.push({p:V(),v:V(),age:1})
     sand.setAttribute('position',new T.Float32BufferAttribute(new Float32Array(sediment.length*3),3))
     grains=new T.Points(sand,new T.PointsMaterial({color:0xc6b895,size:.0013,transparent:true,opacity:.54,depthWrite:false}))
     grains.frustumCulled=false;scene.add(grains);ocean.bind(grains)
   }
   function particles(dt){
     const p=sand.attributes.position
     let i=0,active=false
     for(const grain of sediment){
       if(grain.age<.65){
         grain.p.addScaledVector(grain.v,dt);grain.v.z-=dt*.103;grain.age+=dt
         if(grain.p.z<reefSandHeight(grain.p.x,grain.p.y))grain.age=1
       }
       if(grain.age<.65){p.setXYZ(i,...grain.p.toArray());active=true}
       else p.setXYZ(i,0,0,-8)
       i++
     }
     grains.visible=active;p.needsUpdate=true
   }
   let grainIndex=0,lastPuff=-2
   let strike=0,meal=0,searchAt=0
   f.catches=0
   function probeSand(o){
     const s=o.side,a=age*4.36+.82*s
     const spread=.042+.035*sin(a)+.013*cos(a*.7)
     const start=V(.465,s*.011,-.067),end=V(.288,s*.021,-.101)
     const reach=ss(probe,.04,.96)
     end.lerp(V(.485+.034*cos(a),s*(.039+spread),-.185),reach)
     // In body coordinates a pitched-down nose has z' = z cos - x sin.
     test.copy(end).multiplyScalar(length).applyQuaternion(root.quaternion).add(center)
     const gap=test.z-reefSandHeight(test.x,test.y)
     if(gap<.0008){
       test.z+=.0008-gap
       end.copy(test).sub(center).applyQuaternion(upQuat.copy(root.quaternion).invert()).divideScalar(length)
       if(age-lastPuff>.36&&sin(a)>.56&&reach>.9){
         lastPuff=age
         for(let i=0;i<7;i++){
           const b=sediment[grainIndex++%sediment.length]
           b.p.copy(test);b.age=0;b.v.set((rnd()-.5)*.032,(rnd()-.5)*.032,.009+.024*rnd())
         }
       }
     }
     o.gap=max(gap,.0008)
     const mid=start.clone().lerp(end,.49)
     mid.z-=.025-.016*reach;mid.x+=.005*reach
     const curve=new T.QuadraticBezierCurve3(start,mid,end)
     for(let i=0;i<=o.rows;i++){
       const u=i/o.rows,point=curve.getPoint(u),dir=curve.getTangent(u)
       const b=V(0,1,0).cross(dir).normalize(),d=dir.cross(b).normalize()
       const r=.0056*(1-.84*u)
       for(let j=0;j<=o.cols;j++){
         const v=j*tau/o.cols
         world.copy(point).addScaledVector(b,r*cos(v)).addScaledVector(d,r*sin(v))
         if(reach>.56){
           test.copy(world).multiplyScalar(length).applyQuaternion(root.quaternion).add(center)
           const dz=reefSandHeight(test.x,test.y)+.00022-test.z
           if(dz>0){world.x-=sin(pitch)*dz/length;world.z+=cos(pitch)*dz/length}
         }
         o.p.setXYZ(i*(o.cols+1)+j,world.x,world.y,world.z)
       }
     }
     o.tip=end
   }
   const upQuat=new T.Quaternion()
   // Each step is indexed by distance travelled. Juvenile slow-walk means
   // from Porter et al. (2022), table 3. Diagonal pairs overlap briefly.
   const stride=.0333/.754
   function pose(foot){
     const {rest,p,s,rear,rows,cols}=foot
     const gait=(distance/stride+foot.offset)%1,duty=rear?.5942:.5056
     const recovery=ss(gait,duty,1),raise=sin(PI*recovery)
     // During stance the contact point remains stationary in world space.
     // In recovery the advancing margin passes over the next footprint.
     const anchor=distance+stride*(duty*.5-gait+recovery)
     at(anchor,world);at(anchor+.002,ahead).sub(world).normalize()
     const x0=(world.x-center.x)*cx+(world.y-center.y)*cy
     const y0=(world.y-center.y)*cx-(world.x-center.x)*cy
     const c=cx*ahead.x+cy*ahead.y,b=cx*ahead.y-cy*ahead.x
     foot.contact=gait<=duty
     for(let k=0;k<p.count;k++){
       const u=Math.floor(k/(cols+1))/rows,edge=(k%(cols+1))/cols
       const x=rest[3*k],y=rest[3*k+1],z=rest[3*k+2],j=Math.round((.5-x)*stations)
       const ext=ss(u,.02,.96)*ss(edge,0,.27)*(1-ss(edge,.71,1))
       const load=ext*energy
       const px=mix(x,x0/length+c*x-b*y,load)
       const py=mix(y+bend[j],y0/length+b*x+c*y,load)+s*raise*load*.009
       const floor=(sample(px,py)-center.z)/length
       const pz=mix(max(floor+.001,z+lift[j]),floor+.00065+raise*energy*.028,ext)
       p.setXYZ(k,px,py,pz)
     }
   }
   function scull({p,rest,rows,cols,pectoral:side}){
     // Rotate out from the body even on recovery. The soft margin trails
     // the shoulder, and the blade pitches as it sweeps back. Use the
     // same centreline as the skin at each ray's new fore-aft position.
     for(let i=0;i<=rows;i++){
       const beat=.94*phase+.22*side-.54*i/rows
       const spread=mix(.35+.16*sin(beat)+.12*probe,.207+.025*sin(beat),f.cleaning)
       const tilt=-.146+.075*cos(beat)-.13*probe-.127*f.cleaning
       const back=cos(spread),out=sin(spread),rise=sin(tilt),flat=cos(tilt)
       for(let j=0;j<=cols;j++){
         const k=i*(cols+1)+j,a=3*j,b=3*k
         const dx=rest[a]-rest[b],dz=rest[b+2]-rest[a+2]
         const reach=dx*flat-dz*rise
         const x=rest[a]-reach*back,y=rest[a+1]+side*reach*out
         const z=rest[a+2]+dx*rise+dz*flat
         const n=(.5-x)*stations,l=Math.floor(n)
         p.setXYZ(k,x,y+mix(bend[l],bend[l+1],n-l),z)
       }
     }
   }
   function expansion(t,z){
     const ventilation=breath*max(0,1-abs(t-.16)*17)
     if(!f.cleaning||t<.14||t>.24)return 1+ventilation
     // Open the posterior edge of the operculum for the inspection.
     // The cleaner uses the same moving surface for its lip target.
     const edge=.216-8*(z+.024)**2
     const flare=ss(t,edge-.055,edge)*(1-ss(t,edge,edge+.013))
     return 1+ventilation+.17*f.cleaning*flare*ss(z,-.078,-.045)*(1-ss(z,.006,.025))
   }
   function deform(o){
     if(o.pectoral)return scull(o)
     const {p,rest,flap,cols,rows}=o
     const fan=flap?.018*sin(age*6.45+flap*.4):0
     for(let k=0;k<p.count;k++){
       const x=rest[3*k],y=rest[3*k+1],z=rest[3*k+2]
       const t=.5-x,n=clamp(t*stations,0,stations-.0001),i=Math.floor(n)
       const amp=expansion(t,z)
       const shift=mix(bend[i],bend[i+1],n-i)
       const offset=flap?flap*fan*Math.floor(k/(cols+1))/rows:0
       const jaw=o.m.name==='Mouth'?strike*(1-ss(t,0,.038)):0
       p.setXYZ(k,x+.012*jaw,y*amp+shift+offset,z+mix(lift[i],lift[i+1],n-i)+jaw*(z+.049)*.94)
     }
   }
   function weld(){
     const a=flanks[0].m.geometry.attributes.normal,b=flanks[1].m.geometry.attributes.normal
     for(let j=0;j<a.count;j+=25)for(const k of [0,24]){
       const i=j+k,l=j+24-k
       up.fromBufferAttribute(a,i).add(test.fromBufferAttribute(b,l)).normalize()
       a.setXYZ(i,up.x,up.y,up.z);b.setXYZ(l,up.x,up.y,up.z)
     }
   }
   function getFocus(part){
     if(part==='whole'){
       if(!f.cleaning)return center
       // Keep the cleaner's trailing fin above the follow controls.
       focus.set(0,.09*f.cleaning,-.076*f.cleaning)
     }else if(part==='feet')focus.set(.184,0,-.012)
     else if(part==='barbels')focus.set(probe>.4?.456:.39,0,-.096)
     else focus.set(shark?.387:.371,0,shark?.003:-.012)
     return focus.multiplyScalar(length).applyQuaternion(root.quaternion).add(center)
   }
   function advance(dt){
     age+=dt
     const dark=reef.ledge?.dark?.value||0
     energy+=(ss(dark,shark?.29:.18,shark?.84:.79)-energy)*(1-Math.exp(-dt*1.22))
     if(!shark)cleaner.advance(dt,dark,distance)
     const searching=.5+.37*sin(1.15*age)+.13*sin(2.62*age+.45)
     probe=energy*ss(searching,.055,.47)*(1-f.cleaning)
     // A barbel brushing the sand can prompt a second, slower inspection.
     // Keep the nose down through the short scoop, then resume sweeping.
     if(!shark&&probe>.86&&age>searchAt&&age-lastPuff<.3){
       meal=age
       searchAt=age+3.9+1.7*sin(3.7*distance)
     }
     if(meal){
       const t=age-meal
       strike=energy*ss(t,.08,.33)*(1-ss(t,.47,.83))
       probe=max(probe,strike)
       if(t>.83)meal=0
     }
     const speed=shark?.0333*energy*ss(.59+.38*cos(age*.496)+.22*sin(age*.81),.036,.31):
       mix(mix(.043+.009*sin(age*.76),mix(.081,.026,probe),energy),.0015,f.cleaning)
     distance+=dt*speed*(1-.92*strike)
     phase+=dt*(shark?0:tau*(.67+speed*11))
     if(sand)particles(dt)
   }
   let dirty=false
   const bounds=new T.Sphere(center,.75*length)
   f.prepare=(frustum,macro)=>{
     root.visible=!macro&&frustum.intersectsSphere(bounds)
     if(!root.visible||!dirty)return
     for(const o of anim){deform(o);normals(o)}
     weld()
     for(const foot of feet)normals(foot)
     for(const o of feelers)normals(o)
     dirty=false
   }
   function update(dt,time,current,level,following,macro){
     root.visible=!macro
     // Substep in time-lapse as well as for normally paced observations.
     for(let left=dt;left>1e-8;left-=1/60)advance(min(left,1/60))
     if(grains&&macro)grains.visible=false
     if(!dt&&f.state)return
     at(distance,center)
     at(distance+.011,ahead);at(distance-.011,test)
     f.heading.subVectors(ahead,test).normalize()
     cx=f.heading.x;cy=f.heading.y
     pitch=shark?0:.017+.377*probe-.128*f.cleaning
     center.z=sample(0,0)+(shark?length*.046:mix(.128+.008*sin(.91*age),.059,probe))
     if(!shark&&probe>.4){
       const x=.5*cos(pitch)-.049*sin(pitch)
       const lip=sample(x,0)+length*(.5*sin(pitch)+.049*cos(pitch))
       center.z=max(lip+.003,mix(center.z,lip+.003,strike))
       if(strike>.85&&center.z-lip<.004&&f.lastMeal!==meal){
         f.catches++
         f.lastMeal=meal
       }
     }
     root.position.copy(center)
     root.rotation.set(0,pitch,Math.atan2(cy,cx))
     f.state=shark?(energy<.12?'Resting on sand':energy<.73?'Shifting weight':.59+.38*cos(age*.496)+.22*sin(age*.81)<.04?'Pausing':'Walking on paired fins'):
         f.cleaning>.74?'Holding still for inspection':strike>.32?'Scooping where the barbels touched':
         probe>.84?'Sweeping the sand':energy>.5?'Searching above the sand':'Cruising above the flat'
     // Keep the snout rigid. Move the trunk, both sets of fins and tail
     // together, with progressively delayed flex towards the caudal tip.
     const yaw=distance*tau/stride
     breath=.023*sin(age*4.38)
     arch=sin(yaw*2)*energy
     const turn=at(distance+.075,test).sub(center)
     const curvature=clamp((cx*turn.y-cy*turn.x)*2/(.075*.075),-6,6)
     if(shark){
       // Align the head and eyes as one unit, accounting for relief
       // under the chin as well as the paired fin girdle.
       const head=max(sample(.48,0)+.033*length,sample(.387,0)+.043*length,sample(.32,0)+.048*length)
       center.z=max(center.z,head)+.0006*energy*(1+arch)
       root.position.z=center.z
     }
     for(let i=0;i<=stations;i++){
       const t=i/stations,x=.5-t,flex=ss(t,.12,.86)
       bend[i]=shark?energy*(.012*sin(yaw-8*t)*ss(t,.09,.22)+.036*sin(yaw-6.8*t)*flex):
         (.014+.066*flex)*sin(phase-6*t)*ss(t,.20,.8)*(1-.76*f.cleaning)
       bend[i]+=curvature*length*.5*x*x*ss(t,.46,1)
       if(shark){
         const clearance=t<.25?.048:mix(.047,.024,ss(t,.25,.77))+.018*ss(t,.685,.844)
         lift[i]=ss(t,.13,.31)*((sample(x,bend[i])-center.z)/length+clearance+.003*energy*(1+arch))
       }
     }
     // Contact and sediment continue even when the camera is looking away.
     dirty=true
     for(const foot of feet)pose(foot)
     for(const o of feelers)probeSand(o)
     f.activity=energy
   }
   f.feet=feet;f.barbels=feelers
   ocean.bind(root)
   update(0)
   return f
 }
 reef.foragers=[actor(false),actor(true)]
 // The sand shader has two fixed contact shadows. The cleaner swims
 // higher and shares only the visibility pass with the bottom pair.
 const residents=[...reef.foragers,cleaner]
 const frustum=new T.Frustum(),projection=new T.Matrix4()
 reef.prepareForagers=(camera,macro)=>{
   frustum.setFromProjectionMatrix(projection.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse))
   for(const f of residents)f.prepare(frustum,macro)
 }
 return residents
}
