// Midpoint-to-midpoint intervals (seconds). Gruber et al. 2019, Fig 9:
// 166 ms exposed, 168 ms concealed in one free-swimming school. Use
// the cave observations of Jaegers et al. 2021 and the feeding trials of
// Hellinger et al. 2017 for the slower modes. Scatter is illustrative.
window.lanternInterval=(feeding,on,draw,sheltered=false)=>{
 const r=2*draw-1
 const duration=feeding ? (on ? 1.60+.34*r : .150+.042*r)
   : sheltered ? (on ? .230+.040*r : .347+.109*r)
   : (on ? .166+.032*r : .168+.046*r)
 // The orbital rim masks more than half of the patch at mid-roll.
 // Shift one step from concealed to exposed so the rendered half-area
 // crossings match the measured durations without changing cycle length.
 return duration+(on?1:-1)/60
}
// Travel takes four 60 Hz steps. The joint eases at both stops.
// Neither the luminous tissue nor its pigment changes during a blink.
window.lanternExposure=(value,on,dt)=>Math.max(0,Math.min(1,value+(on?1:-1)*dt*15))
window.lanternRoll=value=>1-value*value*(3-2*value)

/* Anomalops katoptron. The longitudinal station is a fraction of TL,
   measured from the lip. X forward, Z dorsal. Blender uses this mesh too. */
window.lanternOrgan={station:.137,y:.0705,z:-.047,half:.052,depth:.017}
window.flashlightForm=function(T,detail=true){
 const V=T.Vector3,pi=Math.PI,s=Math.sin,c=Math.cos,parts=[]
 const point=(u,y,z)=>new V(.5-u,y,z)
 const smooth=T.MathUtils.smoothstep
 const mix=(a,b,k)=>a.map((v,i)=>v+(b[i]-v)*k)
 function surface(name,m,n,fn,kind=0,reverse=false,seam=false){
   const p=[],col=[],type=[],uv=[],ix=[]
   for(let i=0;i<=m;i++)for(let j=0;j<=n;j++){
     const u=i/m,v=j/n,[a,b]=fn(u,v)
     p.push(a.x,a.y,a.z);col.push(...b);type.push(kind);uv.push(u,v)
     if(i*j){
       const k=i*(n+1)+j
       if(reverse)ix.push(k-n-2,k,k-1,k-n-2,k-n-1,k)
       else ix.push(k-n-2,k-1,k,k-n-2,k,k-n-1)
     }
   }
   parts.push({name,p,col,type,uv,ix,seam:seam?n+1:0})
 }
 // Lip, sloping nasal bridge, nape, back, caudal peduncle. The widest
 // section is at the operculum. Round the forehead into the body.
 const sections=[
   [.002,-.046,-.048,.003],[.009,-.013,-.066,.022],[.019,.015,-.081,.034],
   [.039,.041,-.099,.047],[.071,.062,-.116,.058],[.108,.077,-.133,.066],
   [.165,.096,-.147,.075],[.226,.11,-.148,.082],[.315,.123,-.142,.084],
   [.397,.128,-.135,.077],[.482,.126,-.124,.068],[.566,.106,-.108,.056],
   [.664,.071,-.074,.041],[.749,.046,-.044,.027],[.799,.042,-.039,.02],
   [.838,.035,-.032,.009],[.855,.009,-.009,.001]]
 const curve=new T.CatmullRomCurve3(sections.map(a=>new V(...a.slice(0,3))))
 const width=new T.CatmullRomCurve3(sections.map(a=>new V(a[3],a[0],0)))
 const ink=[.003,.003,.005],bronze=[.122,.104,.084]
 function section(t){
   const {x,y:hi,z:lo}=curve.getPoint(t),w=width.getPoint(t).x
   return {x,hi,lo,w}
 }
 function girth({x,w},z,k){
   const shape=Math.pow(Math.max(0,4*k*(1-k)),.48-.13*(1-smooth(x,.165,.37)))
   const socket=Math.exp(-(((x-.13)/.069)**2+((z-.002)/.072)**2))
   const keel=1-.32*smooth(k,.78,1)-.18*(1-smooth(k,0,.17))
   return w*shape*keel*(1-.18*socket)
 }
 function skin(x,z){
   let lo=0,hi=1
   for(let i=0;i<14;i++){
     const t=.5*(lo+hi)
     if(curve.getPoint(t).x<x)lo=t
     else hi=t
   }
   const sec=section(.5*(lo+hi))
   return girth(sec,z,(z-sec.lo)/(sec.hi-sec.lo))
 }
 surface('01 • Trunk',detail?112:46,detail?68:26,(u,v)=>{
   const sec=section(u),{x,hi,lo}=sec,k=(1+c(2*pi*v))*.5,z=lo+(hi-lo)*k
   const y=girth(sec,z,k)*(v<.5?1:-1)
   const flank=.43+.44*s(pi*k)+.21*(1-k)
   const edge=.255+.022*s(z*20+.87)-.037*Math.pow(z/.128,2)
   const scale=smooth(x,edge-.02,edge+.048)*(1-.42*smooth(x,.65,.84))
   const b=.0085+.125*flank*scale
   const hue=mix([.45,.54,.72],[1.06,.96,.994],scale)
   const f=1-.62*smooth(k,.65,.99)
   return [point(x,y,z),hue.map(v=>v*b*f)]
 },0,true,true)
 function bead(name,x,y,z,rx,ry,rz,colour,angle=0,kind=1,skew=0){
   const tiny=rx<.01
   surface(name,tiny?5:detail?22:11,tiny?9:detail?42:20,(u,v)=>{
     const a=2*pi*v,h=pi*u,dx=rx*s(h)*c(a),dz=rz*c(h),dy=ry*s(h)*s(a)
     return [point(x+dx*c(angle)-dz*s(angle),y+dy+skew*dx,z+dz*c(angle)+dx*s(angle)),typeof colour==='function'?colour(dx/rx,dz/rz,dy/ry):colour]
   },kind,true,true)
 }
 function line(name,coords,r,colour){
   const path=new T.CatmullRomCurve3(coords.map(a=>point(...a))),steps=detail?25:10
   const frame=path.computeFrenetFrames(steps,false)
   surface(name,steps,detail?7:4,(u,v)=>{
     const a=v*2*pi,i=Math.round(u*steps),rad=r*(.14+.86*s(pi*u)**.55)
     return [path.getPointAt(u).addScaledVector(frame.normals[i],rad*c(a)).addScaledVector(frame.binormals[i],rad*s(a)),colour]
   },1,true,true)
 }
 line('Lip edge',[[.012,-.026,-.046],[.004,-.014,-.045],[.002,0,-.044],[.004,.014,-.045],[.012,.026,-.046]],.005,[.019,.019,.022])
 line('Oral cleft',[[.015,-.031,-.054],[.004,-.017,-.053],[.001,0,-.052],[.004,.017,-.053],[.015,.031,-.054]],.004,ink)
 line('Chin',[[.018,-.03,-.063],[.007,-.016,-.059],[.004,0,-.059],[.007,.016,-.059],[.018,.03,-.063]],.007,bronze.map(v=>v*.23))
 const organ=window.lanternOrgan
 for(const side of [-1,1]){
   const y=k=>k*side,N=side===1?'Port ':'Starboard '
   const path=(name,pts,r,b)=>line(N+name,pts.map(([a,h,d=0])=>[a,y(skin(a,h)+d),h]),r,b)
   const eye=(name,x,z,plane,w,d,h,tone,kind=1)=>bead(N+name,x,y(plane),z,w,d,h,tone,0,kind,.101*side)
   eye('orbital cushion',.131,.014,.055,.066,.021,.063,ink)
   eye('scleral rim',.131,.015,.066,.056,.016,.054,(x,z)=>{
     const silver=.34+.4*smooth(z,-.33,.77)+.17*s(x*12.+z*2.)
     return [.162*silver,.185*silver,.227*silver]
   })
   eye('iris',.131,.016,.073,.049,.012,.048,(x,z)=>{
     const a=Math.atan2(z,x),r=Math.hypot(x,z)
     const spoke=.9+.17*c(32*a)+.09*s(17*a)
     const band=.4+.6*smooth(r,.66,.87)
     return mix([.242,.188,.135],[.164,.192,.249],smooth(z,-.38,.87)).map(v=>v*spoke*band)
   })
   eye('cornea and pupil',.13,.016,.078,.038,.011,.037,[.001,.0017,.005],2)
   // The luminous window follows the orbit. The broad end sits higher
   // towards the gill cover and the front tip dips towards the snout.
   // Fixed recess and lower support. The cup rolls down onto this pad
   // around its long, inclined axis (Johnson & Rosenblatt, 1988, figs 7–9).
   // The precise angle and travel on the pad are geometric estimates.
   const socket=(x,h)=>organ.z+.0125*x*x+.0105*x+h
   surface(N+'suborbital recess',detail?38:19,detail?24:14,(u,v)=>{
     const a=2*pi*v,x=-c(pi*u),span=s(pi*u)
     return [point(organ.station+x*organ.half*1.24,y(organ.y-.011+.004*x+.018*span*c(a)),
       socket(x,.022*span*(1+.185*x)*s(a))),[.003,.005,.008]]
   },1,side<0,true)
   surface(N+'orbital floor',detail?33:16,detail?18:10,(u,v)=>{
     const a=2*pi*v,x=-1.22*c(pi*u),span=s(pi*u)**.58
     const lower=.014+.004*(1-x*x)+.002*x,thickness=.007+.006*x*x
     return [point(organ.station+x*organ.half,y(organ.y-.007+.004*x+.018*span*c(a)),
       socket(x,-lower+thickness*span*s(a))),[.006,.007,.011]]
   },1,side<0,true)
   // One continuous, opaque capsule. The same faces are always luminous.
   // Index those triangles once so both renderers can attach the emitter.
   const m=detail?36:18,n=detail?32:16
   surface(N+'rotating light organ',m,n,(u,v)=>{
     const a=2*pi*(v-.5),x=-c(pi*u),span=s(pi*u)
     const z=socket(x,.0188*span*(1+.185*x)*s(a))
     const out=organ.y+.004*x+span*c(a)*(c(a)>0?.017:.015)
     const tone=.007+.008*s(a)**2+.003*c(13*u+a)
     return [point(organ.station+x*organ.half,y(out),z),[.69*tone,.85*tone,tone]]
   },4,side<0,true)
   const cup=parts[parts.length-1]
   cup.hinge={side,axis:new V(organ.half,-.004*side,-.0105).normalize().toArray(),
     pivot:[.5-organ.station,y(organ.y),organ.z+.004],
     slide:[0,-.007*side,-.001],angle:-side*2.12}
   cup.lit=[]
   for(let i=0;i<cup.ix.length;i+=3){
     const v=(cup.uv[2*cup.ix[i]+1]+cup.uv[2*cup.ix[i+1]+1]+cup.uv[2*cup.ix[i+2]+1])/3
     if(Math.abs(v-.5)<.16)cup.lit.push(i/3)
   }
   eye('nasal opening',.048,.011,skin(.048,.011),.007,.003,.0045,ink)
   // Branchiostegal edge and the joint supporting the paired fin.
   path('pectoral hinge',[[.297,-.027],[.302,-.04],[.313,-.055],[.322,-.066]],.0057,[.022,.018,.024])
   path('gill cleft',[[.241,.09],[.28,.054],[.287,.006],[.274,-.062],[.246,-.102],[.17,-.134]],.0042,ink)
   path('opercular fold',[[.241,.091],[.269,.054],[.278,.012],[.266,-.058],[.238,-.101],[.174,-.134]],.0054,[.036,.036,.046])
   path('upper lip',[[.002,-.046,-.003],[.014,-.048],[.035,-.061],[.079,-.077],[.119,-.092]],.004,[.021,.018,.023])
   path('mouth',[[.003,-.052],[.014,-.054],[.035,-.066],[.079,-.082],[.12,-.094]],.003,ink)
   path('mandible',[[.004,-.056],[.021,-.065],[.044,-.077],[.092,-.094],[.129,-.098]],.0052,[.032,.031,.039])
   if(detail){
     path('preopercle',[[.198,.067],[.224,.042],[.23,-.022],[.209,-.077],[.157,-.112],[.097,-.109]],.0036,[.031,.029,.037])
     path('brow',[[.054,.027],[.08,.057],[.119,.071],[.153,.077],[.202,.071],[.234,.053]],.0047,[.061,.056,.058])
     path('maxilla',[[.036,-.065],[.068,-.078],[.127,-.088],[.151,-.097],[.141,-.107]],.004,[.035,.037,.045])
     path('branchiostegal margin',[[.101,-.118],[.159,-.137],[.219,-.127],[.255,-.099]],.0046,[.079,.076,.075])
     for(let i=0;i<8;i++){
       const a=(i-3)*.244,x=.131+.064*c(a),z=.014+.060*s(a)
       bead(N+'orbital papilla '+(i+1),x,y(.066+.002*c(i*2.6)),z,.0034,.004,.0035,[.044,.043,.055])
     }
     path('lateral canal',[[.267,.047],[.387,.042],[.55,.032],[.72,.009],[.806,.003]],.00095,[.111,.116,.137])
     for(let i=0;i<12;i++){
       const x=.247+.0101*i,z=.049-.005*i/12+.001*s(2.47*i)
       const d=.003-.00014*i
       bead(N+'sensory pore '+(i+1),x,y(skin(x,z)),z,d*1.35,d*.75,d,[.216,.219,.3])
     }
   }
 }
 // Fin rays fan from a small base. A swept leading ray and progressively
 // shorter soft rays give each fin its outline. Keep the thin pale edges.
 function fin(name,base,edge,rays,tint=.9,kind=3){
   const rail=pts=>new T.CatmullRomCurve3(pts.map(a=>point(...a)))
   const from=rail(base),to=rail(edge)
   surface(name,detail?rays*6:rays*2,detail?12:5,(u,v)=>{
     const root=from.getPoint(u),end=to.getPoint(u)
     const ray=.5+.5*c(2*pi*rays*u+.52*v*s(pi*u))
     const border=v**24+(1-u)**(rays*2)*.68+u**(rays*2)*.41
     const p=root.lerp(end,v*(1-.016*v*(1-ray)))
     const fan=s(pi*v)
     p.y+=fan*(.00066*ray**2+.003*s(u*3.4+v*.92))
     if(kind===5)p.y+=Math.sign(p.y)*.012*fan
     const f=tint*(.01+.023*v+.036*ray**5+.181*border)
     return [p,[f*.85,f*.92,f*1.04]]
   },kind)
 }
 fin('Spinous dorsal',[[.327,0,.111],[.404,0,.119],[.469,0,.108]],
     [[.329,0,.118],[.372,0,.137],[.432,0,.149],[.487,0,.136],[.495,0,.12]],6,.42)
 fin('Soft dorsal',[[.487,0,.119],[.559,0,.095],[.656,0,.062],[.725,0,.039]],
     [[.493,0,.122],[.545,0,.169],[.571,0,.184],[.598,0,.191],[.639,0,.117],[.685,0,.086],[.73,0,.046]],15,.81)
 fin('Anal',[[.512,0,-.103],[.578,0,-.096],[.665,0,-.066],[.738,0,-.037]],
     [[.527,0,-.12],[.59,0,-.16],[.65,0,-.16],[.672,0,-.12],[.728,0,-.048]],12,.73)
 fin('Forked caudal',[[.775,0,.042],[.79,0,.026],[.817,0,0],[.79,0,-.028],[.775,0,-.04]],
     [[.794,0,.042],[.879,0,.085],[.99,0,.143],[.976,0,.095],[.908,0,.022],[.898,0,.001],[.91,0,-.021],[.991,0,-.119],[.989,0,-.124],[.887,0,-.083],[.797,0,-.04]],22,1.01)
 for(const k of [-1,1]){
   fin('Pelvic '+k,[[.301,k*.028,-.116],[.359,k*.026,-.114],[.392,k*.023,-.114]],
       [[.323,k*.033,-.132],[.366,k*.043,-.162],[.46,k*.054,-.2],[.443,k*.041,-.16],[.419,k*.031,-.132]],6,.75)
   const joint=[[.297,-.027],[.302,-.04],[.313,-.055],[.322,-.066]]
   fin('Pectoral '+k,joint.map(([x,z])=>[x,k*(skin(x,z)+.002),z]),
       [[.314,k*.092,-.007],[.372,k*.105,.059],[.422,k*.112,.076],[.409,k*.113,.035],[.367,k*.111,-.034],[.33,k*.083,-.071]],18,.3,5)
 }
 return parts
}
window.buildLanternGeometry=function(T,detail,parts=flashlightForm(T,detail)){
 const positions=[],indices=[],colour=[],part=[],uv=[],seams=[]
 for(const d of parts){
   if(d.hinge)continue
   const offset=positions.length/3
   for(const i of d.ix)indices.push(offset+i)
   positions.push(...d.p);colour.push(...d.col);part.push(...d.type);uv.push(...d.uv)
   if(d.seam)for(let j=0;j<d.type.length;j+=d.seam)seams.push([offset+j,offset+j+d.seam-1])
 }
 const g=new T.BufferGeometry()
 for(const [name,data,size] of [['position',positions,3],['color',colour,3],['tissue',part,1],['uv',uv,2]])g.setAttribute(name,new T.Float32BufferAttribute(data,size))
 g.setIndex(indices);g.computeVertexNormals()
 const a=new T.Vector3(),b=new T.Vector3(),normals=g.attributes.normal
 for(const [l,r] of seams){
   a.fromBufferAttribute(normals,l).add(b.fromBufferAttribute(normals,r)).normalize()
   for(const i of [l,r])normals.setXYZ(i,a.x,a.y,a.z)
 }
 return g
}
window.lanternMaterial=function(T,props){
 const m=new T.MeshStandardMaterial({side:T.DoubleSide,vertexColors:true,roughness:.49,metalness:.17})
 m.onBeforeCompile=shader=>{
   Object.assign(shader.uniforms,props)
   const header='varying vec3 anatomy; varying float layer; varying vec2 tissueUV; uniform float beat,steer,opened;\n'
   shader.vertexShader=header+shader.vertexShader.replace('#include <begin_vertex>',`
     #include <begin_vertex>
     anatomy=position;layer=tissue;tissueUV=uv;
     float t=clamp(.5-position.x,0.,1.);
     float flex=smoothstep(.28,1.,t);
     float angle=beat-6.3*t;
     transformed.y+=flex*(.087*sin(angle)+.102*steer);
     transformed.x+=flex*(.011+.011*pow(sin(angle),2.));
     if(tissue>4.5){
       float stroke=sin(beat*.69-.86*uv.y);
       transformed.y+=sign(position.y)*stroke*uv.y*.018;
       transformed.z+=uv.y*.013*cos(beat*.69-.86*uv.y);
     }
   `)
   shader.vertexShader='attribute float tissue;\n'+shader.vertexShader
   shader.fragmentShader=header+`
     float seedOf(vec2 xy){
       vec3 p=fract(vec3(xy.xyx)*vec3(.1031,.1030,.0973));
       p+=dot(p,p.yzx+33.33);
       return fract((p.x+p.y)*p.z);
     }
   `+shader.fragmentShader.replace('#include <color_fragment>',`
     #include <color_fragment>
     float t=.5-anatomy.x;
     vec2 skin=vec2(t,anatomy.z);
     vec2 speckle=skin+anatomy.y*vec2(.68,.51);
     float grain=seedOf(floor(speckle*866.));
     float fine=1.-smoothstep(.0012,.008,length(fwidth(anatomy)));
     grain=mix(.5,grain,fine);
     float glint=0.;
     float face=1.-smoothstep(.215,.302,t-.027*sin(skin.y*23.+.7));
     if(layer<.5){
       vec2 cell=vec2(t*134.,(skin.y+.085*t*t-.063*t)*175.);
       cell+=.19*vec2(sin(cell.y*1.4+.32*cell.x),sin(cell.x*.45+.31*cell.y));
       cell.x+=.5*mod(floor(cell.y),2.);
       vec2 q=fract(cell)-.5;
       float scaleTone=seedOf(floor(cell));
       float curve=q.x+.92*q.y*q.y;
       float border=smoothstep(.21,.49,curve)*(1.-smoothstep(.29,.49,abs(q.y)));
       float flank=(1.-face)*fine;
       glint=flank*scaleTone*grain*exp(-92.*(curve-.265)*(curve-.265))*(1.-smoothstep(.22,.49,abs(q.y)));
       diffuseColor.rgb*=1.+flank*((scaleTone-.5)*.47-.2*border);
       diffuseColor.rgb*=.75+.50*grain;
       float ridge=exp(-pow(abs((skin.y-.079+.075*t)*19.),2.))*(1.-face);
       diffuseColor.rgb+=vec3(.018,.015,.017)*ridge;
       // Broken pearly patches follow the cheek and crown. Keep the
       // gill edge interrupted where the black opercular plate overlaps.
       float marble=sin(t*213.+1.45*sin(130.*skin.y))*cos(149.*skin.y+1.8*sin(t*81.));
       float op=abs(t-.245+.073*pow(abs(skin.y/.114),2.)+.013*sin(43.*skin.y));
       float flash=(1.-smoothstep(.008,.033,op))*(.46+.54*marble);
       float cap=exp(-34.*distance(skin,vec2(.126,.079)));
       diffuseColor.rgb+=vec3(.146,.158,.172)*(flash*flash+cap*max(0.,marble+.09))*(.41+1.18*grain);
       diffuseColor.rgb*=1.+.16*marble*face;
       float white=exp(-pow(abs((t-.261-.029*sin(21.*skin.y-.68))*61.),2.));
       diffuseColor.rgb+=vec3(.18,.159,.155)*white*(.48+.52*marble)*smoothstep(.035,.115,abs(skin.y))*(.72+.56*grain);
     }else if(abs(layer-3.)<.1||layer>4.5){
       float lip=smoothstep(.965,1.,tissueUV.y);
       diffuseColor.rgb+=vec3(.044,.058,.078)*lip*grain;
     }
   `).replace('#include <roughnessmap_fragment>',`
     #include <roughnessmap_fragment>
     if(abs(layer-2.)<.1)roughnessFactor=.17;
     else if(layer<1.5)roughnessFactor=mix(.52,.31,face)+.14*(grain-.5);
   `).replace('#include <opaque_fragment>',`
     vec3 viewDir=normalize(vViewPosition);
     float rim=max(0.,1.-abs(dot(normal,viewDir)));
     vec3 reflectDir=reflect(-viewDir,normal);
     float catchLight=max(dot(reflectDir,normalize(vec3(-.29,.46,.86))),0.);
     float fleck=max(dot(reflectDir,normalize(vec3(.42,.62,.69))),0.);
     if(abs(layer-2.)<.1){
       outgoingLight*=.32;
       outgoingLight+=vec3(.52,.74,.98)*(.45*pow(catchLight,157.)+.043*pow(catchLight,24.)+.28*pow(fleck,350.));
       outgoingLight+=vec3(.003,.009,.025)*max(0.,normal.y);
     }else{
       outgoingLight+=vec3(.014,.021,.031)*pow(rim,3.);
       outgoingLight+=vec3(.027,.028,.031)*pow(catchLight,10.)*(.32+.87*grain);
       outgoingLight+=vec3(.018,.021,.027)*glint;
       if(layer<1.5){
         vec2 orbit=(skin-vec2(.131,.016))/.049;
         float band=1.-smoothstep(.025,.099,abs(length(orbit)-.875));
         outgoingLight+=vec3(.096,.115,.15)*band*(.22+.78*smoothstep(-.42,.46,orbit.y))*(.52+.65*grain+.21*sin(46.*atan(orbit.y,orbit.x)));
         outgoingLight+=face*vec3(.036,.04,.048)*pow(fleck,21.)*(.54+.67*grain);
         outgoingLight+=vec3(.003,.012,.02)*opened*exp(-39.*length(skin-vec2(.137,-.047)));
       }
     }
     #include <opaque_fragment>
   `)
 }
 return m
}
