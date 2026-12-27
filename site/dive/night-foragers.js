/* Sand-flat residents. Fractional body length, snout to tail, with +X
   forward and +Z up. The planted parts of the fins use the same piecewise
   linear seabed as the sand mesh. Distances and simulation time are SI. */
window.createNightForagers=function({THREE:T,reef,ocean,scene}){
 const V=(...v)=>new T.Vector3(...v),{sin,cos,PI,hypot,abs,max,min}=Math,tau=PI*2
 const {smoothstep:ss,lerp:mix,clamp}=T.MathUtils
 function seeded(s){return ()=>((s=Math.imul(s,1664525)+1013904223>>>0)/4294967296)}
 // The two sides get separate spot fields. Project the flank in anatomical
 // coordinates so the shoulder ring stays round where the back curves away.
 function skin(shark){
   const c=document.createElement('canvas'),w=c.width=1536,h=c.height=512
   const g=c.getContext('2d',{willReadFrequently:true}),rnd=seeded(shark?620:360)
   for(const side of [0,1]){
     g.save();g.translate(0,128+256*side);g.scale(w,-w)
     const gradient=g.createLinearGradient(0,-.082,0,.082)
     const palette=shark?['#ddcda6','#dac291','#bc925f','#95724c','#765139']:['#ebece2','#d2dbdc','#a4b8bc','#7a949e','#58737d']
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
     }else{
       // A single stripe, two fine blue margins, an oval under dorsal one.
       g.fillStyle='#d9f3ffb8';g.fillRect(0,.004,.87,.035)
       g.fillStyle='#bd881f';g.fillRect(0,.009,.87,.024)
       g.fillStyle='#e8b426';g.fillRect(0,.011,.87,.019)
       for(let i=0;i<4;i++){
         g.fillStyle='rgba(215,175,79,.57)'
         g.fillRect(.029+i*.052,-.012-.016*i,.706-i*.076,.0033)
       }
       spot(.36,.02,.033,.022,'#59462b')
       spot(.36,.02,.031,.020,'#262423')
       for(let j=0;j<15;j++)for(let i=0;i<35;i++){
         const x=.236+(i+.5*(j%2))*.0179,z=(j-7)*.012
         g.beginPath();g.moveTo(x,z-.007);g.quadraticCurveTo(x+.015,z,x,z+.007)
         g.lineWidth=.0016;g.strokeStyle='rgba(36,42,48,.16)';g.stroke()
         g.lineWidth=.0013;g.strokeStyle='rgba(255,253,228,.31)';g.translate(-.0013,0);g.stroke();g.translate(.0013,0)
       }
       for(const d of [0,.007]){
         g.beginPath();g.moveTo(.172+d,.07);g.bezierCurveTo(.274+d,.036,.244+d,-.074,.165+d,-.066)
         g.lineWidth=.0021;g.strokeStyle=d?'#e5e6cd94':'#526065b3';g.stroke()
       }
     }
     // Fine mottling across the tissue and uneven pigment boundaries.
     for(let j=0;j<9000;j++){
       const r=.00036+.0012*rnd()
       spot(rnd(),.16*rnd()-.08,r,r*.73,j%3?'#ffffef35':'#3722153b')
     }
     g.restore()
   }
   g.filter='blur(1.15px)';g.drawImage(c,0,0)
   const pix=g.getImageData(0,0,w,h)
   for(let i=0;i<pix.data.length;i+=4){
     const k=(rnd()+rnd()-1)*43
     for(let j=0;j<3;j++)pix.data[i+j]+=k
   }
   g.putImageData(pix,0,0)
   const t=new T.CanvasTexture(c);t.colorSpace=T.SRGBColorSpace;t.anisotropy=4;return t
 }
 function actor(shark){
   const id=shark?'62':'36',length=shark?.30:.22,root=new T.Group()
   const f={id,length,root,position:root.position,heading:V(1,0,0),scale:1,update,getFocus}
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
    [[0,.001,.002,-.029],[.02,.02,.019,-.022],[.067,.033,.043,-.009],[.13,.048,.063,.001],
     [.205,.058,.083,.003],[.29,.062,.094,.005],[.4,.059,.093,.004],[.52,.05,.081,0],
     [.67,.031,.051,-.003],[.752,.019,.032,-.002],[.81,.014,.029,.001],[.845,.002,.02,.001],[.85,0,0,.001]]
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
   const iris=material(shark?0x928458:0xc4ac73),lip=material(shark?0xcba77f:0xc7b7a8)
   const bone=material(0xe4e5d2),rim=material(shark?0x987147:0x8d9e9d)
   function tube(name,points,r,mat){
     return mesh(name,new T.TubeGeometry(new T.CatmullRomCurve3(points.map(p=>V(...p))),16,r,7,false),mat)
   }
   for(const s of [-1,1]){
     const x=shark?.428:.354,z=shark?.021:.025,y=shark?.042:.047,r=shark?.014:.026
     for(const [offset,a,b,d,mat] of [[-.12,1.24,.5,1.19,rim],[.07,1.07,.48,1.05,dark],[.18,.97,.42,.98,iris],[.37,.70,.32,shark?.39:.70,black]]){
       oval('Eye',x,s*(y+r*offset),z,r*a,r*b,r*d,mat)
     }
     oval('Nostril',shark?.487:.454,s*(shark?.0235:.024),shark?-.010:.002,.005,.002,.0027,dark)
     if(shark){
       oval('Spiracle',.397,s*.049,.017,.01,.0044,.008,rim)
       oval('Spiracle aperture',.397,s*.052,.018,.007,.0032,.005,dark)
       tube('Nasal barbel',[[.481,s*.024,-.012],[.484,s*.023,-.024],[.49,s*.022,-.029]],.0026,lip)
       tube('Jaw',[[.469,0,-.024],[.463,s*.022,-.023],[.448,s*.041,-.016]],.002,dark)
     }else{
       tube('Mouth',[[.503,0,-.032],[.487,s*.017,-.035],[.453,s*.028,-.031]],.0026,dark)
       tube('Lower lip',[[.5,0,-.037],[.486,s*.017,-.04],[.456,s*.027,-.035]],.0039,lip)
       const barbel=surface('Sensory barbel',22,8,()=>[0,0,0],bone)
       barbel.side=s;feelers.push(barbel)
     }
   }
   // Fin rays run from the embedded base to a swept, cambered margin.
   const sail=material(shark?0xb68b5c:0xe9be55,{vertexColors:true,transparent:!shark,opacity:shark?1:.79,forceSinglePass:true})
   const pale=material(0xded6bd,{vertexColors:true,transparent:true,opacity:.62,forceSinglePass:true})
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
     fin('Spiny dorsal',v=>[.265+.195*v,0,.07],[[.26,0,.086],[.321,0,.187],[.352,0,.161],[.405,0,.133],[.469,0,.078]],8)
     fin('Soft dorsal',v=>[.545+.148*v,0,.039],[[.542,0,.068],[.585,0,.137],[.637,0,.114],[.71,0,.081],[.689,0,.041]],9)
     fin('Anal fin',v=>[.56+.132*v,0,-.038],[[.55,0,-.06],[.6,0,-.12],[.686,0,-.074],[.718,0,-.062],[.671,0,-.038]],8,pale)
     for(const s of [-1,1]){
       fin('Caudal lobe',v=>[.789+.038*v,0,s*(.024-.024*v)],[[.78,0,s*.021],[.893,0,s*.086],[1,0,s*.135],[.941,0,s*.048],[.901,0,0]],10)
       fin('Pectoral fin',v=>[.236+.024*v,s*.054,-v*.031],[[.235,s*.054,.001],[.307,s*.088,.006],[.426,s*.095,-.019],[.336,s*.084,-.046],[.251,s*.052,-.03]],16,pale,s)
       fin('Pelvic fin',v=>[.273+.067*v,s*.022,-.073],[[.27,s*.025,-.067],[.349,s*.038,-.13],[.415,s*.041,-.128],[.347,s*.022,-.071]],6,pale,s)
     }
   }
   // Arc-length sampling keeps speed independent of the radius of a turn.
   // Both loops lie on exposed sand, outside the central coral garden.
   const route=new T.CatmullRomCurve3((shark?
     [[2.21,-.651],[2.45,-.637],[2.62,-.83],[2.52,-1.06],[2.29,-1.11],[2.062,-.987],[2.042,-.794]]:
     [[-2.17,-2.17],[-1.92,-2.14],[-1.714,-2.32],[-1.691,-2.59],[-1.88,-2.806],[-2.176,-2.785],[-2.324,-2.45]]).map(([x,y])=>V(x,y,0)),true)
   route.arcLengthDivisions=1024
   const perimeter=route.getLength(),at=(d,p)=>route.getPointAt((1+d%perimeter/perimeter)%1,p)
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
   function probeSand(o){
     const s=o.side,a=age*4.36+.82*s
     const spread=.042+.035*sin(a)+.013*cos(a*.7)
     const start=V(.431,s*.019,-.046),end=V(.278,s*.021,-.085)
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
     mid.z-=.014-.004*reach;mid.x+=.005*reach
     const curve=new T.QuadraticBezierCurve3(start,mid,end)
     for(let i=0;i<=o.rows;i++){
       const u=i/o.rows,point=curve.getPoint(u),dir=curve.getTangent(u)
       const b=V(0,1,0).cross(dir).normalize(),d=dir.cross(b).normalize()
       const r=.0047*(1-.84*u)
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
   function deform(o){
     const {p,rest,flap,cols,rows}=o
     const fan=flap?.018*sin(age*6.45+flap*.4):0
     for(let k=0;k<p.count;k++){
       const x=rest[3*k],y=rest[3*k+1],z=rest[3*k+2]
       const t=.5-x,n=clamp(t*stations,0,stations-.0001),i=Math.floor(n)
       const amp=1+breath*max(0,1-abs(t-.16)*17)
       const shift=mix(bend[i],bend[i+1],n-i)
       const offset=flap?flap*fan*Math.floor(k/(cols+1))/rows:0
       p.setXYZ(k,x,y*amp+shift+offset,z+mix(lift[i],lift[i+1],n-i))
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
     if(part==='whole')return center
     if(part==='feet')focus.set(.184,0,-.012)
     else if(part==='barbels')focus.set(probe>.4?.456:.39,0,-.096)
     else focus.set(shark?.387:.371,0,shark?.003:-.012)
     return focus.multiplyScalar(length).applyQuaternion(root.quaternion).add(center)
   }
   function advance(dt){
     age+=dt
     const dark=reef.ledge?.dark?.value||0
     energy+=(ss(dark,shark?.29:.18,shark?.84:.79)-energy)*(1-Math.exp(-dt*1.22))
     const searching=.5+.37*sin(1.15*age)+.13*sin(2.62*age+.45)
     probe=energy*ss(searching,.055,.47)
     const speed=shark?.0333*energy*ss(.59+.38*cos(age*.496)+.22*sin(age*.81),.036,.31):
       mix(.043+.009*sin(age*.76),mix(.081,.026,probe),energy)
     distance+=dt*speed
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
     pitch=shark?0:.017+.377*probe
     center.z=sample(0,0)+(shark?length*.046:mix(.128+.008*sin(.91*age),.059,probe))
     root.position.copy(center)
     root.rotation.set(0,pitch,Math.atan2(cy,cx))
     f.state=shark?(energy<.12?'Resting on sand':energy<.73?'Shifting weight':.59+.38*cos(age*.496)+.22*sin(age*.81)<.04?'Pausing':'Walking on paired fins'):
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
         (.014+.066*flex)*sin(phase-6*t)*ss(t,.20,.8)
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
 const frustum=new T.Frustum(),projection=new T.Matrix4()
 reef.prepareForagers=(camera,macro)=>{
   frustum.setFromProjectionMatrix(projection.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse))
   for(const f of reef.foragers)f.prepare(frustum,macro)
 }
 return reef.foragers
}
