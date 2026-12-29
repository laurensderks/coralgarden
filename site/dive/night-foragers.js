// A chipped shelf over an open-ended sand passage. Build it before
// planting the meadow so neither the roof nor its buttresses sprout grass.
window.addSharkShelter=function(T,scene,reef){
 const home=reef.sharkHome=new T.Vector3(2.23,-.65,-.26)
 function stone(x,y,z,rx,ry,rz,key,roof=false){
   const g=reef.limestone.ledge(rx,ry,rz,key,true,roof)
   const p=g.attributes.position
   for(let i=0;i<p.count;i++){
     if(roof){
       const low=-.193+.003*Math.sin(44*p.getX(i))+.002*Math.cos(63*p.getY(i))
       p.setZ(i,Math.max(low-z,p.getZ(i)+.09*p.getY(i)))
     }else p.setY(i,Math.min(-.727-y,p.getY(i)))
   }
   g.computeVertexNormals()
   const m=new T.Mesh(g,reef.rocks[0].material)
   m.name=roof?'Epaulette shelter roof':'Epaulette shelter rock'
   m.position.set(x,y,z);m.userData.reefId='rock'
   m.userData.skipInspect=true
   m.castShadow=m.receiveShadow=true;m.updateMatrixWorld()
   scene.add(m);reef.rocks.push(m);reef.obstacles.push([x,y,z,rx,ry,rz])
 }
 stone(2.222,-.828,-.236,.162,.089,.105,102)
 stone(2.125,-.786,-.24,.076,.061,.087,95)
 stone(2.337,-.812,-.247,.082,.064,.077,88)
 stone(home.x,-.706,-.14,.226,.161,.062,91,true)
}

/* Sand-flat residents. Fractional body length, snout to tail, with +X
   forward and +Z up. The planted parts of the fins use the same piecewise
   linear seabed as the sand mesh. Distances and simulation time are SI. */
window.createNightForagers=function({THREE:T,reef,ocean,scene,meadow}){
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
 // One continuous wrap from belly to belly. This keeps the markings
 // round on the shoulder and carries the saddles across the spine.
 function epauletteSkin(){
   const c=document.createElement('canvas'),w=c.width=3072,h=c.height=1024
   const g=c.getContext('2d',{willReadFrequently:true}),rnd=seeded(620)
   g.scale(w,h/tau);g.translate(0,PI)
   const base=g.createLinearGradient(0,-PI,0,PI)
   for(const [a,col] of [[0,'#9a7760'],[.72,'#b58d70'],[1.35,'#cba985'],[1.87,'#d6b695'],[2.32,'#eee0c6'],[PI,'#f5ebd6']]){
     base.addColorStop(.5+a/tau,col);base.addColorStop(.5-a/tau,col)
   }
   g.fillStyle=base;g.fillRect(0,-PI,1,tau)
   function stain(t,a,x,y,col,phase=0){
     g.beginPath()
     for(let k=0;k<48;k++){
       const b=tau*k/48,r=1+.046*cos(3*b+phase)+.027*sin(5*b-phase)+.014*sin(12*b+phase)
       g.lineTo(t+x*cos(b)*r,a+y*sin(b)*r)
     }
     g.fillStyle=col;g.fill()
   }
   for(const [t,r] of [[.095,.01],[.155,.017],[.312,.036],[.463,.032],[.595,.031],[.711,.028],[.818,.025],[.906,.022],[.969,.017]]){
     for(let j=0;j<14;j++)stain(t+.001*sin(j),0,r*(1.15-.04*j),(.98-.026*j)*(t<.2?.66:1.64),t<.45?'#3927380a':'#35233313',t*27)
   }
   for(let j=0;j<3900;j++){
     const r=.001+.009*rnd()
     g.beginPath();g.ellipse(rnd(),(rnd()-.5)*4.6,r,r*22,0,0,tau)
     g.fillStyle=j%3?'#ffe9c712':'#492e2c13';g.fill()
   }
   // Unequal fields of brown flecks around a larger, black ocellus.
   const marks=[]
   for(let j=0;j<630;j++){
     const t=.027+.957*rnd(),a=(rnd()-.5)*4.12
     const r=(.0026+.0057*rnd()**1.6)*(.55+.55*ss(t,.04,.2)-.39*ss(t,.44,.86))
     const scale=.046-.027*ss(t,.32,.82)
     if(hypot(t-.221,(abs(a)-1.2)*.047)<.043+r||hypot(t-.263,(abs(a)-1.34)*.047)<.016+r)continue
     if(t<.18&&abs(a)>1.38||hypot(t-.078,(abs(a)-1.05)*scale)<.018+r)continue
     if(marks.some(([x,y,d])=>hypot(t-x,(a-y)*scale)<1.52*(d+r)))continue
     marks.push([t,a,r])
     const y=r*(.68+.5*rnd())/scale
     stain(t,a,r*1.37,y*1.32,'#482c294d',j)
     stain(t,a,r,y,rnd()<.28?'#372123b8':'#23171ae0',j)
     stain(t,a,r*.76,y*.78,'#160e183e',j)
   }
   for(const s of [-1,1]){
     for(const [x,a,r,d] of [[.22,1.2,.029,.575],[.262,1.34,.009,.217]]){
       const phase=s*.83+x*21
       for(const [k,col] of [[1.39,'#ffecd965'],[1.23,'#faefe2cc'],[1.13,'#fffaf1'],[1,'#302322'],[.945,'#130f15']])
         stain(x,s*a,k*r,k*d,col,phase)
     }
     for(let j=0;j<115;j++){
       const t=.003+rnd()*.051,a=s*(.35+1.77*rnd())
       stain(t,a,.00038+rnd()*.00038,.018,'#37211da4')
     }
   }
   // Fade the pores before the tiny cap at the end of the muzzle.
   const cap=g.createLinearGradient(0,0,.006,0)
   cap.addColorStop(0,'#cbad92');cap.addColorStop(1,'#cbad9200')
   g.fillStyle=cap;g.fillRect(0,-PI,.006,tau)
   return finishSkin(c,g,rnd,1.55,41,true)
 }
 function skin(shark){
   if(shark)return epauletteSkin()
   const c=document.createElement('canvas'),w=c.width=1536,h=c.height=512
   const g=c.getContext('2d',{willReadFrequently:true}),rnd=seeded(360)
   for(const side of [0,1]){
     g.save();g.translate(0,128+256*side);g.scale(w,-w)
     const gradient=g.createLinearGradient(0,-.082,0,.082)
     const palette=['#fff6f0','#fbe3e2','#efdad6','#d4cabb','#928e79']
     palette.forEach((col,i)=>gradient.addColorStop(i*.25,col))
     g.fillStyle=gradient;g.fillRect(0,-.084,1,.168)
     function spot(x,y,a,b,colour){
       g.beginPath();g.ellipse(x,y,a,b,0,0,tau);g.fillStyle=colour;g.fill()
     }
     goatfishSkin(g,rnd,side)
     // Fine mottling across the tissue and uneven pigment boundaries.
     for(let j=0;j<2400;j++){
       const r=.00036+.0012*rnd()
       spot(rnd(),.16*rnd()-.08,r,r*.73,j%3?'#ffffef35':'#3722153b')
     }
     g.restore()
   }
   return finishSkin(c,g,rnd,.58,11)
 }
 function finishSkin(c,g,rnd,blur,grain,muzzle=false){
   const {width:w,height:h}=c
   g.resetTransform();g.filter='blur('+blur+'px)';g.drawImage(c,0,0)
   const pix=g.getImageData(0,0,w,h)
   for(let i=0;i<pix.data.length;i+=4){
     const k=(rnd()+rnd()-1)*grain*(muzzle?ss((i/4)%w,3,w*.019):1)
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
     if(part.closed){
       for(let i=0;i<=part.rows;i++){
         const a=3*i*(part.cols+1),b=a+3*part.cols
         for(let d=0;d<3;d++)n[a+d]=n[b+d]=(n[a+d]+n[b+d])*.5
       }
     }
     g.attributes.normal.needsUpdate=true
     part.p.needsUpdate=true
   }
   function material(color,extra){
     const mat=new T.MeshPhongMaterial({color,specular:0x171919,shininess:25,side:T.DoubleSide,...extra})
     if(shark&&reef.sharkHome)mat.onBeforeCompile=shader=>{
       shader.uniforms.sharkHome={value:reef.sharkHome}
       shader.vertexShader='varying float roofLight; uniform vec3 sharkHome;\n'+shader.vertexShader.replace('#include <project_vertex>',`
         #include <project_vertex>
         vec2 rel=(modelMatrix*vec4(transformed,1.)).xy-sharkHome.xy;
         roofLight=.35+.65*smoothstep(.58,1.14,length((rel+vec2(0.,.05))/vec2(.233,.158)));
       `)
       shader.fragmentShader='varying float roofLight;\n'+shader.fragmentShader.replace('#include <opaque_fragment>',
         'outgoingLight*=roofLight;\n#include <opaque_fragment>')
     }
     return mat
   }
   const bodyMat=material(0xffffff,{map:skin(shark),vertexColors:shark,specular:shark?0x262321:0x383c3c,shininess:shark?37:45})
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
    [0,0,0,-.005],[.0003,.007,.003,-.005],[.001,.012,.006,-.005],[.004,.023,.011,-.005],[.012,.034,.017,-.005],
    [.028,.044,.025,-.004],[.052,.051,.031,-.002],[.082,.055,.037,.001],[.105,.056,.04,.002],
    [.15,.055,.044,.002],[.212,.056,.048,.003],[.29,.049,.046,.002],[.394,.039,.038,.001],
    [.5,.032,.033,0],[.62,.024,.027,0],[.72,.017,.021,0],[.785,.012,.017,.001],
    [.832,.01,.019,.001],[.888,.007,.019,.008],[.934,.005,.016,.016],
    [.971,.003,.013,.024],[.993,.002,.009,.028],[1,0,0,.031]]:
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
   // Anatomical angle starts at the crown. The sockets, mouth and
   // spiracles all use this same surface, including the flattened chin.
   function section(t,a,d=0){
     const [w,h,c]=sizes(t),y=sin(a),z=cos(a)
     const face=1-ss(t,.06,.23)
     return [.5-t,(w*(1+.2*z*z*face)+d)*y,c+(h*(1+(z<0?.27:.07)*y*y*face)+d)*z]
   }
   const bell=x=>Math.exp(-x*x)
   function flankSkin(s){
     const pump=[]
     // Spend the small longitudinal intervals on the soft folds just
     // in front of the pectoral base. The shoulder is a continuous mesh.
     const trunk=surface('Skin',260,54,(u,v)=>{
       const i=u*260,t=i<52?.112*(i/52)**1.55:i<148?.112+.072*(i-52)/96:.184+.816*(i-148)/112
       const a=PI*(s>0?1-v:v),orb=hypot((t-.075)/.013,(a-1.012)/.296)
       let d=.004*bell(orb*.87),shade=1-.31*bell(orb*.85),pulse=0
       // Recess for the inhalant opening, with a fleshy shelf below it.
       const hole=hypot((t-.089)/.009,(a-1.393)/.129)
       d-=.0034*bell(hole);shade-=.44*bell(hole)
       if(t>.11&&t<.185&&a>1.35){
         for(let n=0;n<5;n++){
           const r=(a-1.43+.026*n)/(.67+.052*n)
           if(r<=0||r>=1)continue
           const taper=ss(r,0,.19)*(1-ss(r,.79,1))
           const mid=.122+n*.0109+.0032*sin(PI*r)+.0034*r+.0019*sin(tau*r*1.2+n*.27)
           const q=(t-mid)/.00135,cut=bell(q),lip=bell((q+1.82)*.71)
           d+=taper*(.0021*lip-.00265*cut)
           shade+=taper*(.18*lip-.84*bell(q*.99))
           pulse+=taper*(lip-.52*cut)
         }
       }
       pump.push(pulse)
       return [...section(t,s*a,d),t,.5-s*a/tau,shade]
     },bodyMat)
     trunk.pump=new Float32Array(pump);trunk.side=s
     return trunk
   }
   const flanks=[]
   for(const s of [1,-1]){
     const trunk=shark?flankSkin(s):surface('Skin',108,24,(u,v)=>{
       const t=u*.85,[w,h,c]=sizes(t),a=(v-.5)*PI*s,y=cos(a)*w*s,z=sin(a)*h+c
       return [.5-t,y,z,t,(s>0?.75:.25)+clamp(z*.803*3,-.24,.24)]
     },bodyMat)
     anim.push(trunk);flanks.push(trunk)
   }
   const bone=material(0xe4e5d2)
   function flank(t,z){
     const [w,h,c]=sizes(t)
     return w*Math.sqrt(max(0,1-((z-c)/h)**2))
   }
   // Build the cornea and the fleshy edges of the mouth directly on
   // the curved head, so they read correctly even from in front.
   let grain
   if(shark){
     const c=document.createElement('canvas')
     c.width=c.height=128
     const g=c.getContext('2d',{willReadFrequently:true})
     g.fillStyle='#eeeae6';g.fillRect(0,0,128,128)
     grain=finishSkin(c,g,seeded(165),0,37)
     grain.wrapS=grain.wrapT=T.RepeatWrapping
   }
   function relief(name,rows,cols,shape,gloss){
     const rgb=[]
     const o=surface(name,rows,cols,(u,v)=>{
       const [x,y,z,hex,light=1]=shape(u,v),c=new T.Color(hex)
       rgb.push(c.r*light,c.g*light,c.b*light)
       return shark?[x,y,z,34*(x+y),34*(z+.31*y)]:[x,y,z]
     },material(0xffffff,{vertexColors:true,map:grain||null,...gloss}))
     o.m.geometry.setAttribute('color',new T.Float32BufferAttribute(rgb,3))
     anim.push(o)
     return o
   }
   function sharkFace(s){
     // A low hood and a dark limbus surround a convex bronze iris.
     // Interpolate from the narrow pupil to the round outside of the iris.
     const lids=[[.99,.006,0x211918],[1.05,.0064,0x5b4434],[1.19,.0057,0xb89169],
       [1.4,.0036,0xd4b496],[1.62,.0013,0xcdab8a],[1.85,-.001,0xbc967b]]
     relief('Orbit',lids.length-1,60,(u,v)=>{
       const [r,d,col]=lids[Math.round(u*(lids.length-1))],b=v*tau
       const t=.075-.0105*r*cos(b),a=1.012-.208*r*sin(b)
       return [...section(t,s*a,d+.0019*sin(b)*sin(PI*u)),col,.87-.25*sin(b)+.19*rnd()]
     })
     relief('Eye',24,96,(u,v)=>{
       const b=tau*v,dx=cos(b),dy=sin(b),k=ss(u,.125,.96)
       const x=mix(.178*dx*(1-.45*dy*dy)+.18*dy,dx,k)*min(1,u*8)
       const y=dy*mix(.615,1,k)*min(1,u*8),r=hypot(x,y)
       const fire=.64+.25*dy+.175*cos(46*b+8*u)+.30*rnd()
       const edge=ss(u,.79,.96)
       const col=u<=.125?0x07080a:u>.95?0x161419:u>.88?0x5d5035:u<.25?0xb09653:0x908253
       const glint=bell((x-.33)/.26)*bell((y-.54)/.11)
       return [...section(.075-.0105*x,s*(1.012-.208*y),.00645+.00315*(1-r*r)),
         glint>.37?0xdaedee:col,u<=.125?.9:fire*(1-.47*edge)]
     },{map:null,specular:0x4a5055,shininess:121})
     const vent=[[0,-.0024,0x241616],[.46,-.0013,0x2a1916],[.8,.00053,0x47271c],
       [.96,.0019,0x6d4838],[1.12,.00225,0xb59170],[1.39,.0013,0xcfac85],[1.7,-.001,0xc09f7c]]
     const spiracle=relief('Spiracle',vent.length-1,44,(u,v)=>{
       const [r,d,col]=vent[Math.round(u*(vent.length-1))],b=tau*v
       const t=.089+r*.0084*cos(b),a=1.393+r*(.113*sin(b)*(1-.23*cos(b))-.026*cos(b)+.016*cos(2*b))
       return [...section(t,s*a,d-.0008*sin(b)*sin(PI*u)),col,1+.33*sin(b)]
     })
     spiracle.vent=true
     // Nasal flaps cup the inlet and continue into short tapered barbels.
     const nose=[[0,.0003,0x593827],[.33,.0012,0x86583d],[.55,.0036,0xc09377],
       [.73,.004,0xf1dab9],[.95,.0023,0xe6c6a3],[1.24,-.0015,0xd5b28e]]
     relief('Nostril',nose.length-1,44,(u,v)=>{
       const [r,d,col]=nose[Math.round(u*(nose.length-1))],b=v*tau
       const t=.009+.0052*r*cos(b),a=2.264+.225*r*sin(b)
       const [x,y,z]=section(t,s*a,d)
       return [x+d*.56,y,z,col]
     })
     const [x,y,z]=section(.009,s*2.437,.002)
     const barbel=relief('Nasal barbel',14,16,(u,v)=>{
       const a=tau*v,r=.00315*(1-u)**.68
       return [x+.002+.0047*u*u+r*cos(a),y+s*(.0025*u+r*sin(a)),z+.002-.015*u,0xf1dec2,.94+.15*u]
     })
     barbel.whisker=true
   }
   if(shark){
     const lips=[[-.005,-.002,0xd2aa87],[-.003,.001,0xe2c4a4],[-.0018,.0026,0xf5dbb7],
       [-.0006,.0015,0xbd866c],[0,.0007,0x5b352b],[.0014,.0008,0x452220],
       [.0022,.001,0x95554b],[.0036,.0031,0xe4b598],[.006,.0033,0xf4dec1],
       [.009,.0015,0xead4b5],[.014,-.0024,0xe1c8ab]]
     const mouth=relief('Mouth',52,lips.length-1,(u,v)=>{
       const [back,d,col]=lips[Math.round(v*(lips.length-1))],k=u*2-1
       const r=abs(k),w=1-r**4,t=.0085+.015*r*r+.00028*cos(3*PI*k)+back*w
       const [x,y,z]=section(t,PI-.79*k,d*w-.001*r**6)
       return [x-.001*r**6+.52*d*w,y,z,col,1-.23*r*r]
     })
     mouth.jaw=true
   }else{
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
       sharkFace(s)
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
   // Oval cross sections let a planted blade flatten at the edge
   // without losing the muscle between the shoulder and the sand.
   function sharkFins(){
     const c=document.createElement('canvas'),w=c.width=512,h=c.height=512
     const g=c.getContext('2d',{willReadFrequently:true})
     g.fillStyle='#f6ede6';g.fillRect(0,0,w,h)
     for(let i=0;i<92;i++){
       const r=4+14*rnd()**3,x=rnd()*w,y=rnd()*h
       const spot=g.createRadialGradient(x,y,0,x,y,r)
       spot.addColorStop(0,i%3?'#452834d9':'#321d23ee');spot.addColorStop(.64,'#532c36a7');spot.addColorStop(1,'#65343300')
       g.fillStyle=spot;g.fillRect(x-r,y-r,2*r,2*r)
     }
     const mat=material(0xffffff,{map:finishSkin(c,g,rnd,1,47),vertexColors:true,shininess:31})
     function blade(name,sections,side=0,rear=false){
       // Per section: centre along body, span, half chord, half thickness.
       const path=new T.CatmullRomCurve3(sections.map(([t,r,b])=>V(t,r,b)),false,'catmullrom',.44)
       const colors=[],sole=[],hues=new T.Color(),ivory=new T.Color(0xfff8e6)
       const start=rnd()*.23,rows=30,cols=36
       const o=surface(name,rows,cols,(u,v)=>{
         const p=path.getPoint(u),i=u*(sections.length-1),j=min(sections.length-2,Math.floor(i))
         const depth=mix(sections[j][3],sections[j+1][3],i-j)
         const angle=tau*v,across=cos(angle),thick=sin(angle),t=p.x+p.z*across
         const pale=max(ss(abs(across),.91,1),ss(u,.86,1))
         const fan=.5+.5*cos(51*across+2.3*u)
         hues.set(side?0xc89f80:0xbd9273).lerp(ivory,.84*pale+(1-pale)*(side&&thick<0?.41:0))
         hues.multiplyScalar((.57+.39*ss(u,.08,.54))*(1+.098*fan*u+.075*rnd()))
         colors.push(hues.r,hues.g,hues.b)
         const uv=[start+.33+(t-sections[0][0])*4.65*(side<0?-1:1),.05+u*.9]
         if(!side)return [.5-t,depth*thick,p.y,...uv]
         const shell=depth*(1+thick)+.0011*across**2*sin(PI*u)
         sole.push(shell)
         const base=rear?-.025:-.029
         return [.5-t,side*p.y,base+shell,...uv]
       },mat)
       o.m.geometry.setAttribute('color',new T.Float32BufferAttribute(colors,3))
       o.closed=true
       if(side){
         o.s=side;o.rear=rear;o.sole=new Float32Array(sole)
         o.offset=(side===1?0:.5)+(rear?.46:0)
         feet.push(o)
       }else anim.push(o)
     }
     for(const side of [-1,1]){
       blade('Pectoral fin',[[.181,.030,.026,.013],[.181,.049,.023,.0105],
         [.19,.068,.026,.0074],[.205,.088,.037,.0047],[.217,.11,.042,.0035],
         [.226,.13,.032,.0024],[.229,.141,.017,.0015],[.23,.144,0,0]],side)
       blade('Pelvic fin',[[.386,.021,.023,.009],[.393,.036,.022,.007],
         [.407,.058,.03,.005],[.42,.078,.034,.003],[.43,.093,.024,.002],
         [.432,.098,.012,.0014],[.434,.1,0,0]],side,true)
     }
     for(const [t,z,k] of [[.41,.034,1],[.582,.027,.9]]){
       blade('Dorsal fin',[[.051,-.016,.054,.011],[.057,-.004,.056,.007],[.059,.006,.043,.005],
         [.065,.024,.029,.0035],[.074,.046,.018,.0028],[.081,.059,.009,.0019],[.084,.062,0,0]]
         .map(([x,h,b,d])=>[t+x*k,z+h*k,b*k,d*k]))
     }
     blade('Anal fin',[[.746,-.008,.047,.006],[.754,-.018,.044,.004],[.76,-.026,.033,.003],[.78,-.036,.014,.0015],[.785,-.038,0,0]])
     // The long upper lobe is part of the tail itself. Leave a notch
     // before its terminal flap, and a low keel ahead of that notch.
     blade('Subterminal lobe',[[.87,.008,.075,.004],[.866,-.008,.079,.005],
       [.866,-.017,.063,.004],[.867,-.032,.041,.0025],[.876,-.037,.018,.0014],[.881,-.038,0,0]])
     blade('Caudal tip',[[.962,.026,.03,.003],[.964,.016,.026,.0025],[.967,.009,.02,.002],
       [.972,.003,.013,.0015],[.977,.001,0,0]])
   }
   const pale=material(0xfffcf5,{vertexColors:true,transparent:true,opacity:.78,forceSinglePass:true})
   if(shark)sharkFins()
   else{
     function fin(name,base,edge,rays,mat,s){
       const path=new T.CatmullRomCurve3(edge.map(([t,y,z])=>V(.5-t,y,z)))
       const part=surface(name,12,rays*4,(u,v)=>{
         const p=path.getPoint(v),start=base(v)
         const x=mix(.5-start[0],p.x,u),y=mix(start[1],p.y,u),z=mix(start[2],p.z,u)
         const ridge=.5+.5*cos(tau*v*rays),fold=sin(PI*u)*(.003+.002*ridge)
         return [x,y,z+fold,0,0,.73+.39*ridge+.12*rnd()]
       },mat)
       part.flap=s;anim.push(part)
     }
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
   // The goatfish crosses several grassy tongues on the lip of the flat.
   const route=new T.CatmullRomCurve3((shark?
     [[2.23,-.65],[2.43,-.65],[2.646,-.777],[2.64,-1.096],[2.39,-1.266],[2.055,-1.15],[1.91,-.868],[2.027,-.65]]:
     [[-2.17,-2.17],[-1.92,-2.14],[-1.671,-2.32],[-1.561,-2.62],[-1.88,-2.927],[-2.22,-2.84],[-2.367,-2.45]]).map(([x,y])=>V(x,y,0)),true)
   route.arcLengthDivisions=1024
   const perimeter=route.getLength(),at=(d,p)=>route.getPointAt((1+d%perimeter/perimeter)%1,p)
   if(!shark){
     f.flank=(t,z)=>flank(t,z)*expansion(t,z)
     cleaner=createCleaningVisit(T,scene,ocean,f,at,perimeter)
   }
   const center=V(),ahead=V(),up=V(),focus=V(),test=V(),world=V()
   const sample=(x,y)=>reefSandHeight(center.x+length*(cx*x-cy*y),center.y+length*(cy*x+cx*y))
   let age=0,distance=0,phase=0,energy=0,cx=1,cy=0,probe=0,pitch=0,breath=0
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
   let strike=0,meal=0,searchAt=0,grass=0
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
   // Integrate unit tangents along the back, out from the mid-body.
   // The skull holds its shape. The shoulders and hips twist in opposite
   // directions, then the bend travels out through the two dorsal fins.
   const series=()=>new Float32Array(stations+1)
   const axis=series(),sn=series(),cs=series(),roll=series()
   if(shark)f.shade=Array.from({length:11},()=>V())
   function shadowPoint(index,x,y,z){
     f.shade[index].set(center.x+length*(cx*x-cy*y),center.y+length*(cy*x+cx*y),center.z+length*z)
   }
   let pace=0,returnAt=0,foraging=false
   function spine(yaw,curvature){
     const half=stations/2,weight=sin(yaw),walk=energy*(.46+.54*pace)
     const push=energy*pace
     for(let i=0;i<=stations;i++){
       const t=i/stations,x=.5-t
       const head=-.168*sin(yaw+.48),shoulder=.335*sin(yaw-.27)
       const hip=-.315*sin(yaw-.82),tail=.51*sin(yaw-1.45-9.2*(t-.53))
       const angle=walk*mix(mix(head,shoulder,ss(t,.11,.265)),
          mix(hip,tail,ss(t,.47,.69)),ss(t,.27,.461))+curvature*length*x
       sn[i]=sin(angle);cs[i]=cos(angle)
       roll[i]=push*weight*(-.112+.22*ss(t,.21,.405))*(1-ss(t,.43,.73))
     }
     axis[half]=0;bend[half]=-.009*walk*sin(yaw-.9)
     for(const dir of [-1,1])for(let i=half+dir;i>=0&&i<=stations;i+=dir){
       const j=i-dir
       axis[i]=axis[j]-dir*(cs[i]+cs[j])/(2*stations)
       bend[i]=bend[j]-dir*(sn[i]+sn[j])/(2*stations)
     }
     // Follow the actual terrain along the curved spine. The chin stays
     // low as the shoulder rises over the supporting pectoral.
     for(let i=0;i<=stations;i++){
       const t=i/stations
       // The anal fin and long caudal keel sit lower than the narrowing
       // belly. Carry enough height through both before dropping the tip.
       const depth=.049-.024*ss(t,.27,.74)+.018*ss(t,.666,.79)-.029*ss(t,.87,1)
       const heave=.5-.5*cos(2*yaw-.85)
       const shoulder=bell((t-.18)/.148)*(.009+.013*heave)
       const hip=bell((t-.395)/.114)*(.004+.006*(1-heave))
       const relief=(sample(axis[i],bend[i])-center.z)/length
       lift[i]=relief+depth+push*(shoulder+hip)-.004*(1-ss(t,0,.12))
     }
     // Bridge the joints between sand triangles. Set the chin and eyes
     // on a common slope, leaving space under the barbels.
     const jaw=lift[0],slope=(lift[13]-jaw)/13
     for(let i=0;i<13;i++)lift[i]=mix(jaw+slope*i,lift[i],ss(i,8,13))
     for(let i=1;i<stations;i++)lift[i]=.25*(lift[i-1]+2*lift[i]+lift[i+1])
     for(let i=0;i<7;i++){
       const j=4+i*15
       shadowPoint(i,axis[j],bend[j],lift[j])
     }
   }
   function pose(foot){
     const {rest,p,s,rear,rows,cols}=foot
     const gait=(distance/stride+foot.offset)%1,duty=rear?.5942:.5056
     const recovery=ss(gait,duty,1),raise=sin(PI*recovery)*pace*energy
     // During stance the pad remains stationary in world space.
     // On recovery the leading edge rotates up and the tip folds in.
     // Place the track under its own girdle. Through a turn each pair
     // reaches a different point and tangent on the route.
     const girdle=rear?.105:.317
     const anchor=distance+stride*(duty*.5-gait+recovery)+girdle*length
     at(anchor,world);at(anchor+.002,ahead).sub(world).normalize()
     const x0=((world.x-center.x)*cx+(world.y-center.y)*cy)/length
     const y0=((world.y-center.y)*cx-(world.x-center.x)*cy)/length
     const c=cx*ahead.x+cy*ahead.y,b=cx*ahead.y-cy*ahead.x
     foot.contact=gait<=duty||energy===0
     for(let i=0;i<=rows;i++){
       const u=i/rows,ext=ss(u,.07,.77),load=ext*energy
       for(let l=0;l<=cols;l++){
         const k=i*(cols+1)+l,x=rest[3*k],y=rest[3*k+1],z=rest[3*k+2]
         const n=(.5-x)*stations,j=Math.floor(n),q=n-j
         const a=mix(sn[j],sn[j+1],q),d=mix(cs[j],cs[j+1],q)
         const baseX=mix(axis[j],axis[j+1],q)-a*y,baseY=mix(bend[j],bend[j+1],q)+d*y
         const baseZ=z+mix(lift[j]+roll[j]*y,lift[j+1]+roll[j+1]*y,q)
         const padX=x-girdle-(rear?.002:.009),padY=y*(rear?.84:.82)
         const px=mix(baseX,x0+c*padX-b*padY,load)+.011*raise*ext
         const py=mix(baseY,y0+b*padX+c*padY,load)-s*raise*(rear?.006:.011)*ss(u,.14,.74)
         const floor=(sample(px,py)-center.z)/length
         const curl=.014*u*u+.009*(1-cos(tau*l/cols)*ss(1-u,0,.23))
         const rise=raise*((rear?.012:.02)+curl)
         const pad=floor+.00055+foot.sole[k]+rise
         const pz=max(floor+.00042,mix(baseZ,pad,ext))
         p.setXYZ(k,px,py,pz)
         if(i===20&&l===cols*.75)shadowPoint(7+(s===1?2:0)+(rear?1:0),px,py,pz)
       }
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
   function flexShark(o){
     const {p,rest,cols,pump}=o
     const air=sin(age*4.38-.67),pulse=.5-.5*air
     for(let k=0;k<p.count;k++){
       const x=rest[3*k],t=.5-x,n=clamp(t*stations,0,stations-.0001),i=Math.floor(n),u=n-i
       let y=rest[3*k+1]*(1+breath*max(0,1-abs(t-.16)*17)),z=rest[3*k+2]
       if(pump)y+=o.side*pump[k]*air*.00115
       if(o.jaw)z-=.0023*pulse*ss(k%(cols+1),3,6)*(1-ss(abs(y),.007,.032))
       if(o.whisker)z+=.0013*pulse*Math.floor(k/(cols+1))/o.rows
       if(o.vent)z+=.0012*pulse*sin(tau*(k%(cols+1))/cols)*sin(PI*Math.floor(k/(cols+1))/o.rows)
       const tilt=mix(roll[i],roll[i+1],u),lateral=y-z*tilt
       const px=mix(axis[i],axis[i+1],u)-lateral*mix(sn[i],sn[i+1],u)
       const py=mix(bend[i],bend[i+1],u)+lateral*mix(cs[i],cs[i+1],u)
       p.setXYZ(k,px,py,z+y*tilt+mix(lift[i],lift[i+1],u))
     }
   }
   function deform(o){
     if(shark)return flexShark(o)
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
     const cols=flanks[0].cols
     for(let j=0;j<a.count;j+=cols+1)for(const k of [0,cols]){
       const i=j+k,l=j+cols-k
       up.fromBufferAttribute(a,i).add(test.fromBufferAttribute(b,l)).normalize()
       a.setXYZ(i,up.x,up.y,up.z);b.setXYZ(l,up.x,up.y,up.z)
     }
   }
   function getFocus(part){
     if(part==='whole'||part==='above'){
       if(!f.cleaning)return center
       // Keep the cleaner's trailing fin above the follow controls.
       focus.set(0,.09*f.cleaning,-.076*f.cleaning)
     }else if(shark){
       const t=part==='feet'?.306:part==='gills'?.117:part==='mouth'?.021:.115
       const i=Math.round(t*stations),side=part==='gills'?.044:0
       focus.set(axis[i]-sn[i]*side,bend[i]+cs[i]*side,lift[i]+(part==='feet'?-.014:part==='mouth'?-.012:.004))
     }
     else if(part==='barbels')focus.set(probe>.4?.456:.39,0,-.096)
     else focus.set(.371,0,-.012)
     return focus.multiplyScalar(length).applyQuaternion(root.quaternion).add(center)
   }
   function advance(dt){
     age+=dt
     const dark=reef.ledge?.dark?.value||0
     if(shark){
       if(dark>.51&&!foraging){foraging=true;returnAt=0}
       if(dark<.47&&foraging){
         foraging=false
         returnAt=Math.ceil(distance/perimeter)*perimeter
       }
     }
     const target=shark?Number(foraging||distance<returnAt):ss(dark,.18,.79)
     energy+=(target-energy)*(1-Math.exp(-dt*1.22))
     if(shark&&target===0&&energy<.0001)energy=0
     if(!shark){
       cleaner.advance(dt,dark,distance)
       if(meadow){
         // Search where the chin is going, not at the centre of the fish.
         // The head stays down through small breaks between rooted shoots.
         at(distance+.106,ahead)
         const edge=ss(meadow.density(ahead.x,ahead.y),.085,.56)
         grass+=(edge-grass)*(1-Math.exp(-dt*(edge>grass?3.1:1.35)))
       }
     }
     const searching=.5+.37*sin(1.15*age)+.13*sin(2.62*age+.45)
     const effort=max(energy,grass*.98)
     probe=effort*ss(searching,.055,.47)*(1-f.cleaning)
     // A barbel brushing the sand can prompt a second, slower inspection.
     // Keep the nose down through the short scoop, then resume sweeping.
     if(!shark&&probe>.86&&age>searchAt&&age-lastPuff<.3){
       meal=age
       searchAt=age+3.9+1.7*sin(3.7*distance)
     }
     if(meal){
       const t=age-meal
       strike=effort*(1-f.cleaning)*ss(t,.08,.33)*(1-ss(t,.47,.83))
       probe=max(probe,strike)
       if(t>.83)meal=0
     }
     const returning=distance<returnAt
     if(shark)pace=returning?clamp((returnAt-distance)*15,.15,1):
       foraging?ss(.59+.38*cos(age*.496)+.22*sin(age*.81),.036,.31):0
     // The body advances most rapidly over the loaded blade. Normalise
     // the two pushes so that a full stride still takes the same time.
     const drive=shark?(1-.26*cos(2*tau*distance/stride-.64))/Math.sqrt(1-.26**2):1
     const speed=shark?(returning?.059:.0333)*energy*pace*drive:
       mix(mix(.043+.009*sin(age*.76),mix(.081,.026,probe),effort),.0015,f.cleaning)
     distance+=dt*speed*(1-.92*strike)
     if(returning)distance=min(distance,returnAt)
     phase+=dt*(shark?0:tau*(.67+speed*11))
     if(sand)particles(dt)
   }
   let dirty=false,settled=false
   const bounds=new T.Sphere(center,.75*length)
   f.prepare=(frustum,macro)=>{
     root.visible=!macro&&frustum.intersectsSphere(bounds)
     if(!root.visible||!dirty)return
     for(const o of anim){deform(o);normals(o)}
     weld()
     for(const foot of feet)if(foot.changed){normals(foot);foot.changed=false}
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
     if(shark)f.sheltered=1-ss(hypot(center.x-route.points[0].x,center.y-route.points[0].y),.16,.394)
     f.state=shark?(distance<returnAt?'Returning to shelter':!foraging?'Resting under limestone':energy<.73?'Shifting weight':pace<.04?'Pausing':'Walking on paired fins'):
         f.cleaning>.74?'Holding still for inspection':strike>.32?'Scooping where the barbels touched':
         grass>.38&&probe>.63?'Probing between seagrass roots':grass>.38?'Gliding through the blades':
         probe>.84?'Sweeping the sand':energy>.5?'Searching above the sand':'Cruising above the flat'
     // Keep the snout rigid. Move the trunk, both sets of fins and tail
     // together, with progressively delayed flex towards the caudal tip.
     const yaw=distance*tau/stride
     breath=.023*sin(age*4.38)
     const turn=at(distance+.075,test).sub(center)
     const curvature=clamp((cx*turn.y-cy*turn.x)*2/(.075*.075),-6,6)
     if(shark)spine(yaw,curvature)
     else for(let i=0;i<=stations;i++){
       const t=i/stations,x=.5-t,flex=ss(t,.12,.86)
       bend[i]=(.014+.066*flex)*sin(phase-6*t)*ss(t,.20,.8)*(1-.76*f.cleaning)
       bend[i]+=curvature*length*.5*x*x*ss(t,.46,1)
     }
     // Contact and sediment continue even when the camera is looking away.
     dirty=true
     // A resting shark still ventilates. Its static fins need no new
     // sand samples until the next step.
     if(shark&&(!settled||energy)){
       for(const foot of feet){pose(foot);foot.changed=true}
       settled=energy===0
     }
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
