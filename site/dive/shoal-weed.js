/* Shoal weed and paddle weed • Halodule uninervis and Halophila ovalis. Coverage denotes planted area in a
   plan view, irrespective of blade spacing, animation or drawing detail. */
window.plantShoalWeed=function(T,scene,reef,garden,school,bottom){
 const V=(...v)=>new T.Vector3(...v),{smoothstep,clamp}=T.MathUtils
 const dx=.025,x0=-2.5,y0=-3.2,nx=310,ny=260,n=nx*ny
 const sand=new Float32Array(n),rock=new Uint8Array(n),planted=new Uint8Array(n)
 const px=i=>x0+(i%nx+.5)*dx,py=i=>y0+(Math.floor(i/nx)+.5)*dx
 for(let i=0;i<n;i++)sand[i]=reefSandHeight(px(i),py(i))
 // Project the actual static reef faces onto the same 2.5 cm survey grid
 // as the water floor. Ignore rock faces buried below the rippled sand.
 const v=V()
 function mask(mesh){
   mesh.updateWorldMatrix(true,false)
   const g=mesh.geometry,a=g.attributes.position,ix=g.index?.array
   const p=new Float32Array(a.count*3)
   for(let j=0;j<a.count;j++){
     v.fromBufferAttribute(a,j).applyMatrix4(mesh.matrixWorld)
     p[3*j]=(v.x-x0)/dx-.5;p[3*j+1]=(v.y-y0)/dx-.5;p[3*j+2]=v.z
   }
   for(let j=0;j<(ix?ix.length:a.count);j+=3){
     const A=3*(ix?ix[j]:j),B=3*(ix?ix[j+1]:j+1),C=3*(ix?ix[j+2]:j+2)
     const x=p[A],y=p[A+1],z=p[A+2],x1=p[B],y1=p[B+1],x2=p[C],y2=p[C+1]
     const l=Math.max(0,Math.ceil(Math.min(x,x1,x2))),r=Math.min(nx-1,Math.floor(Math.max(x,x1,x2)))
     if(l>r)continue
     const b=Math.max(0,Math.ceil(Math.min(y,y1,y2))),t=Math.min(ny-1,Math.floor(Math.max(y,y1,y2)))
     if(b>t)continue
     const ux=x1-x,uy=y1-y,vx=x2-x,vy=y2-y,det=ux*vy-uy*vx
     if(Math.abs(det)<1e-9)continue
     for(let h=b;h<=t;h++)for(let w=l;w<=r;w++){
       const i=w+h*nx
       if(rock[i])continue
       const u=((w-x)*vy-(h-y)*vx)/det,k=((h-y)*ux-(w-x)*uy)/det
       if(u>=0&&k>=0&&u+k<=1&&z+(p[B+2]-z)*u+(p[C+2]-z)*k>sand[i])rock[i]=1
     }
   }
 }
 for(const m of [...reef.rocks,...reef.corals])mask(m)
 for(const m of garden.meshes)if(!m.userData.fish&&['08','11','12','21','22','23','24','25'].includes(m.userData.reefId))mask(m)
 let seed=5807
 const random=()=>((seed=(Math.imul(1664525,seed)+1013904223)>>>0)/4294967296)
 const noise=new Float32Array(128*128)
 for(let i=0;i<noise.length;i++)noise[i]=random()
 function field(a,b){
   const i=Math.floor(a),j=Math.floor(b),k=(i&127)+128*(j&127)
   const u=smoothstep(a-i,0,1),v=smoothstep(b-j,0,1)
   return (noise[k]*(1-u)+noise[(k+1)&16383]*u)*(1-v)+(noise[(k+128)&16383]*(1-u)+noise[(k+129)&16383]*u)*v
 }
 // Leave clear feeding and transit corridors. The bare cells count in
 // the denominator. Rank the other cells to hit the requested fraction.
 const score=new Float32Array(n),order=[]
 function openSand(x,y){
   // Leave a sandy approach to the cave and a break between the two
   // northern rock gardens. Count both in the exposed sand survey.
   if(((x-1.81)/.91)**2+((y-2.07)/.81)**2<1)return true
   if(y>2.12&&Math.abs(x-.18*Math.sin(5*y)+.67)<.19)return true
   if(((x+1.50)/.71)**2+((y+.51)/.50)**2<1)return true
   if(((x+1.10)/1.13)**2+((y+1.93)/1.13)**2<1)return true
   if((x+.445)**2+(y+.692)**2<.044)return true
   if(x>2.77&&x<4.75&&Math.abs(Math.abs(y)-.477)<.186+.037*Math.sin(x*12))return true
   return false
 }
 // Local axes point from the sandy feeding margin into tall cover.
 // The two edges border the goatfish and cuttlefish tracks.
 const nurseries=[{x:-1.858,y:-2.032},{x:3.52,y:-.339}]
 const burrows=garden.sand?.gobies||[]
 const fringe=new Uint8Array(n)
 function margin(x,y){
   if(reef.sharkHome){
     // Leave both ends of the limestone passage and the viewing gap
     // bare. Small tongues of grass grow around the sides of its roof.
     const opening=.249+.065*smoothstep(y,-.405,-.24)+.018*Math.sin(22*y)
     if(y>-.732&&y<.006&&Math.abs(x-reef.sharkHome.x)<opening)return -1
     if(((x-1.958)/.09)**2+((y+.497)/.095)**2<1||
       ((x-2.488)/.122)**2+((y+.466)/.112)**2<1||
       ((x-2.226)/.18)**2+((y+.937)/.081)**2<1)return 1
   }
   for(const f of burrows){
     const u=(x-f.burrow.x)*Math.sign(f.throat-f.burrow.x),v=y-f.burrow.y
     if(u*u+v*v>.19**2)continue
     // Keep a slit all the way to the roof for the tail-first retreat.
     if(u<-.03||Math.abs(v)<.045+.044*Math.abs(u-.066)/.15)return -1
     return ((u-.059)/.104)**2+((Math.abs(v)-.089)/.054)**2<1?1:-1
   }
   for(const bed of nurseries){
     const u=x-bed.x,v=y-bed.y
     if((u/.249)**2+((v-.092)/.119)**2<1+.074*Math.sin(71*x+16*y))return 1
   }
   // Irregular tongues of weed reach the goatfish's circuit. Roots
   // alternate with clear sand for the two searching barbels.
   if(((x+2.107)/.135)**2+((y+2.113)/.08)**2<1||
      ((x+1.535)/.127)**2+((y+2.508)/.184)**2<1||
      ((x+2.325)/.158)**2+((y+2.696)/.126)**2<1)return 1
   // Let the meadow extend into the ray's first wide turn. Leave its
   // individual feeding pits and the gobies' channel on exposed sand.
   if(((x+1.291)/.367)**2+((y+1.315+.062*Math.sin(11*x))/.196)**2<1+.088*Math.sin(37*x+22*y))return 2
   return 0
 }
 let available=0
 for(let i=0;i<n;i++){
   if(rock[i])continue
   available++
   const x=px(i),y=py(i)
   const rim=margin(x,y)
   if(rim<0)continue
   if(rim){
     fringe[i]=rim
     score[i]=2
     order.push(i)
     continue
   }
   if(openSand(x,y))continue
   const a=x+.12*Math.sin(4.7*y)+.062*Math.sin(x*7+y*5),b=y+.14*Math.sin(3*x)
   score[i]=.49*field(a*1.59,b*2.1)+.31*field(a*3.3,b*5.4)+.16*field(10*a,11*b)+.04*random()
   score[i]+=.66*(1-smoothstep(Math.hypot(x-3.83,y+.014),.11,.338))
   // Leave feeding hollows in the meadow, separate from the ray's
   // feeding sites and both larger animals’ resting places. Preserve the
   // same total planted area and noise field outside the two hollows.
   if(((x-2.32)/.542)**2+((y+.87)/.477)**2<1+.06*Math.sin(19*x+12*y))continue
   if(((x+2.01)/.52)**2+((y+2.47)/.53)**2<1+.1*Math.sin(13*x-9*y))continue
   order.push(i)
 }
 order.sort((a,b)=>score[b]-score[a])
 const target=Math.round(.60*available)
 if(order.length<target)throw Error('Insufficient planting space')
 for(let j=0;j<target;j++)planted[order[j]]=1
 // A little ambient shading in the fine leaf litter around the roots.
 function density(x,y){
   const u=Math.floor((x-x0)/dx),v=Math.floor((y-y0)/dx)
   let total=0
   for(let i=-2;i<=2;i++)for(let j=-2;j<=2;j++)
     if(u+i>=0&&v+j>=0&&u+i<nx&&v+j<ny)total+=planted[u+i+(v+j)*nx]
   return total/25
 }
 const floor=bottom.geometry.attributes.position,tint=[]
 for(let j=0;j<floor.count;j++){
   const q=density(floor.getX(j),floor.getY(j))
   tint.push(1-.65*q,1-.55*q,1-.70*q)
 }
 bottom.geometry.setAttribute('color',new T.Float32BufferAttribute(tint,3))
 bottom.material.vertexColors=true;bottom.material.needsUpdate=true
 // Bake soft contact shadows for the static roots once. Shadows are
 // attached to the sediment and cost one texture read per floor pixel.
 const sw=nx*5,sh=ny*5,shade=new Uint8Array(sw*sh)
 function rootShadow(x,y,h){
   const cx=Math.floor((x-x0)*200),cy=Math.floor((y-y0)*200)
   for(let j=-2;j<=6;j++)for(let k=-7;k<=2;k++){
     if(cx+k<0||cy+j<0||cx+k>=sw||cy+j>=sh)continue
     const i=cx+k+(cy+j)*sw
     const soft=Math.exp(-.31*(k*k+j*j))
     const tail=Math.exp(-.32*(j+k*.63)**2-.055*(k+2.4)**2)
     shade[i]=Math.min(195,shade[i]+96*soft+55*tail*h/.11)
   }
 }
 const litter=new T.DataTexture(shade,sw,sh,T.RedFormat)
 litter.magFilter=T.LinearFilter;litter.minFilter=T.LinearMipmapLinearFilter;litter.generateMipmaps=true
 const sandLight=bottom.material.onBeforeCompile
 bottom.material.customProgramCacheKey=()=>'sand-with-meadow'
 bottom.material.onBeforeCompile=shader=>{
   sandLight(shader)
   shader.uniforms.rootShade={value:litter}
   shader.fragmentShader='uniform sampler2D rootShade;\n'+shader.fragmentShader.replace(
     'vec3 albedo=diffuseColor.rgb;',[
      'vec3 albedo=diffuseColor.rgb;',
      'vec2 tile=(marineP.xy+vec2(2.5,3.2))/vec2(7.75,6.5);',
      'if(all(greaterThanEqual(tile,vec2(0.)))&&all(lessThan(tile,vec2(1.))))albedo*=1.-texture2D(rootShade,tile).r;'
     ].join('\n'))
 }
 const seconds={value:0},flow={value:0}
 // A soft contact zone along the goatfish's flank parts the higher
 // portions of the leaves. Keep the root fixed, even at a low scoop.
 const flank={value:V(0,0,10)},axisFish={value:V(1,0,0)}
 const mat=new T.MeshPhongMaterial({vertexColors:true,side:T.DoubleSide,shininess:16,specular:0x25341d})
 mat.onBeforeCompile=s=>{
   Object.assign(s.uniforms,{seconds,flow,flank,axisFish})
   s.vertexShader='attribute vec3 rayWake; uniform vec3 flank,axisFish; uniform float seconds,flow; attribute float along;\n'+s.vertexShader.replace('#include <project_vertex>',[
     'vec4 shoot=instanceMatrix*vec4(transformed,1.);',
     'vec2 root=instanceMatrix[3].xy;',
     'float beat=seconds*1.74-root.x*5.7+root.y*4.2;',
     'float variety=.5+.5*sin(dot(root,vec2(87.344,314.04)));',
     'shoot.xy+=(shoot.xy-root)*(.57*variety-.24)*along;',
     'float ripple=sin(beat-along*2.2)+.33*sin(1.63*beat+root.x*12.7);',
     'float drag=flow*.32+.114*ripple+.048*sin(seconds*2.29+dot(root,vec2(24.,9.))-along);',
     'float reach=length(instanceMatrix[2].xyz)*along*along;',
     'shoot.xyz+=reach*vec3(drag+.092*(variety-.5),.078*sin(beat*.79+root.x*3.-along),-.42*drag*drag);',
     'vec3 delta=shoot.xyz-flank;',
     'delta-=axisFish*clamp(dot(delta,axisFish),-.081,.087);',
     'float gap=length(delta);',
     'shoot.xyz+=delta*(.032*smoothstep(.0,.39,along)*(1.-smoothstep(.0,.057,gap))/max(.002,gap));',
     // Roll the vertical part of each leaf down into the displaced water.
     // The lower part resists bending and the embedded root never moves.
     'if(rayWake.z>0.){',
     '  float load=rayWake.z*(.69+.31*smoothstep(.0,.61,along));',
     '  float height=shoot.z-instanceMatrix[3].z;',
     '  shoot.xy-=.58*load*(shoot.xy-root);',
     '  shoot.xy+=rayWake.xy*height*sin(1.39*load);',
     '  shoot.z-=height*(1.-cos(1.39*load));',
     '}',
     'vec4 mvPosition=modelViewMatrix*shoot;',
     'gl_Position=projectionMatrix*mvPosition;'
   ].join('\n'))
 }
 // Geometry is in blade lengths. The near view has a folded midrib,
 // three tip teeth and three leaves emerging from a common rooted shoot.
 function shoot(detail){
   const pos=[],color=[],bend=[],index=[]
   function point(x,y,z,t,vein){
     pos.push(x,y,z);bend.push(t)
     const top=smoothstep(t,0,.82),tip=smoothstep(t,.93,1)
     const c=new T.Color(0x29321b).lerp(new T.Color(0x8ba643),top).lerp(new T.Color(0xb3c26c),tip)
     if(vein)c.lerp(new T.Color(0xcad376),.29)
     color.push(c.r,c.g,c.b)
   }
   for(let j=0;j<(detail?3:2);j++){
     const a=[.1,3.14,1.57][j],u=Math.cos(a),v=Math.sin(a)
     const height=[1,.84,.54][j],angle=[.86,1.32,.42][j]
     const steps=[3,5,8][detail],cols=detail===2?5:2
     const base=pos.length/3
     for(let k=0;k<=steps;k++){
       const t=k/steps,ang=a+t*(j===1?-.86:.69)
       const w=[.020,.015,.0126][detail]*(.87+.13*Math.sin(Math.PI*t))*(j===2?.75:1)
       const arc=height*(1-Math.cos(angle*t))/angle
       for(let b=0;b<cols;b++){
         const side=2*b/(cols-1)-1,mid=side===0
         const tooth=detail===2&&k===steps?([.004,-.011,.011,-.011,.004][b]):0
         const rib=mid?.0027:0
         point(arc*u-Math.sin(ang)*w*side+rib*u,arc*v+Math.cos(ang)*w*side+rib*v,
            height*Math.sin(angle*t)/angle+tooth,t*height,mid)
         if(k&&b){
           const m=base+k*cols+b
           index.push(m-cols-1,m-cols,m,m-cols-1,m,m-1)
         }
       }
     }
   }
   const g=new T.BufferGeometry()
   g.setAttribute('position',new T.Float32BufferAttribute(pos,3))
   g.setAttribute('color',new T.Float32BufferAttribute(color,3))
   g.setAttribute('along',new T.Float32BufferAttribute(bend,1))
   g.setIndex(index);g.computeVertexNormals();g.computeBoundingSphere()
   return g
 }
 // Halophila ovalis. Each short shoot has two petioles rising from the
 // same node. Use a folded, cupped lamina with smooth, rounded margins.
 const paddleMat=mat.clone()
 paddleMat.customProgramCacheKey=()=>'halophila-ovalis'
 paddleMat.onBeforeCompile=s=>{
   mat.onBeforeCompile(s)
   s.vertexShader='attribute vec2 leafUV; varying vec2 leaf; varying float tint;\n'+s.vertexShader.replace(
     '#include <begin_vertex>',`#include <begin_vertex>
       leaf=leafUV;
       tint=fract(dot(instanceMatrix[3].xy,vec2(36.81,19.17)));
     `)
   s.fragmentShader='varying vec2 leaf; varying float tint;\n'+s.fragmentShader.replace('#include <color_fragment>',`
     #include <color_fragment>
     if(leaf.y>=0.){
       float u=leaf.y,side=abs(leaf.x);
       float w=sqrt(max(.0001,4.*u*(1.-u)));
       float width=side*w;
       float phase=(u-(.12+.054*tint)*width-.042*width*width)*(11.+floor(3.*tint))
                    +.087*sin(14.*u+18.*tint)+.046*leaf.x*sin(26.*u);
       float aa=fwidth(phase);
       float crossVein=1.-smoothstep(.011,.055+.44*aa,abs(fract(phase+.5)-.5));
       crossVein*=1.-smoothstep(.21,.89,aa);
       float fw=max(.001,fwidth(width));
       float mid=1.-smoothstep(.013,.052+fw,width);
       float edge=1.-smoothstep(.006,.024+fw,abs(.898-side)*w);
       float veins=max(.8*mid,.48*max(edge,crossVein*(1.-smoothstep(.88,.926,side))));
       float grain=fract(52.982*fract(dot(floor(leaf*vec2(86.,311.)),vec2(.0671,.00584))));
       float surface=sin(23.*u+3.*sin(7.*leaf.x+tint*31.))*cos(10.*leaf.x+16.*u+12.*tint);
       float scuff=smoothstep(.69,1.25,surface+.43*grain)*(.25+.75*tint);
       diffuseColor.rgb*=.69+.23*grain+.091*surface+.061*sin(phase*6.283)*crossVein;
       diffuseColor.rgb*=mix(vec3(.78,1.,1.08),vec3(1.13,.83,.68),tint);
       diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.41,.52,.12),veins*.51*(1.-smoothstep(.13,.48,fw)));
       diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.19,.134,.053),.52*scuff);
       diffuseColor.rgb+=smoothstep(.97,.999,grain)*scuff*vec3(.42,.35,.15);
       diffuseColor.rgb+=vec3(.043,.021,.003)*smoothstep(.935,1.,side);
     }
   `).replace('#include <opaque_fragment>',`
     if(leaf.y>=0.){
       float transmit=pow(1.-abs(dot(normal,normalize(vViewPosition))),2.);
       outgoingLight+=diffuseColor.rgb*(.17+.13*transmit);
       outgoingLight/=1.+.42*max(vec3(0.),outgoingLight-.52);
     }
     #include <opaque_fragment>
   `)
 }
 function paddle(detail){
   const pos=[],color=[],bend=[],uv=[],index=[]
   function sheet(n,m,fn){
     for(let i=0;i<=n;i++)for(let j=0;j<=m;j++){
       const k=pos.length/3
       fn(i/n,j/m)
       if(i&&j)index.push(k-m-2,k-m-1,k,k-m-2,k,k-1)
     }
   }
   for(const leaf of [0,1]){
     const s=leaf?.87:1,a=leaf?3.62:.1,c=Math.cos(a),d=Math.sin(a)
     function emit(x,y,z,u,side,t,rgb){
       pos.push(s*(x*c-y*d),s*(x*d+y*c),s*z)
       bend.push(.78*u*s);uv.push(side,t);color.push(rgb.r,rgb.g,rgb.b)
     }
     sheet([1,2,4][detail],[2,3,6][detail],(t,v)=>{
       const r=(.016-.008*t)*(detail?1:1.45)
       const x=.12*t*t+r*Math.cos(v*2*Math.PI)
       emit(x,r*Math.sin(v*2*Math.PI),.504*t,.52*t,0,-1,
             new T.Color(0x696331).lerp(new T.Color(0x9ab054),t))
     })
     sheet([4,7,14][detail],[1,2,6][detail],(v,w)=>{
       const t=.5-.49996*Math.cos(Math.PI*v),side=w*2-1
       const width=Math.sin(Math.PI*v)*(.116+.017*t)+.0008
       const fold=width*(.24*side*side+.34*side*(t-.34)+.022*Math.cos(3*side))
       const x=.12+.235*t+.106*t*t-.7*fold
       const y=width*side+.016*Math.sin(Math.PI*t)
       const z=.5+.393*t-.105*t*t+fold
       const rgb=new T.Color(leaf?0x468736:0x49833a).lerp(new T.Color(0x89af49),.26+.43*t+.14*side*side)
       emit(x,y,z,.52+.48*t,side,t,rgb)
     })
   }
   const g=new T.BufferGeometry()
   g.setAttribute('position',new T.Float32BufferAttribute(pos,3))
   g.setAttribute('color',new T.Float32BufferAttribute(color,3))
   g.setAttribute('along',new T.Float32BufferAttribute(bend,1))
   g.setAttribute('leafUV',new T.Float32BufferAttribute(uv,2))
   g.setIndex(index);g.computeVertexNormals();g.computeBoundingSphere()
   return g
 }
 // Rank only planted cells, keeping the existing sand gaps, burrows and
 // 60% total footprint. Sample a broad neighbourhood to favour open margins.
 const paddleMask=new Uint8Array(n),affinity=new Float32Array(n),paddleCount=Math.round(target*.12)
 const plantOrder=order.slice(0,target)
 for(const i of plantOrder){
   const x=px(i),y=py(i)
   let sandEdge=0
   for(let h=-5;h<=5;h+=2)for(let w=-5;w<=5;w+=2){
     const j=i+w+h*nx
     if(j>=0&&j<n&&Math.abs(px(j)-x)<.16&&!rock[j]&&!planted[j])sandEdge++
   }
   const patch=field(x*4.1+.5*Math.sin(5*y)+47,y*4.7+.23*Math.sin(9*x)+64)
   // A mixed stand near the east-channel viewing point.
   const trial=Math.exp(-(((x-3.92)/.091)**2+((y+.132)/.076)**2))
   affinity[i]=fringe[i]===1?0:patch+.012*sandEdge+.093*field(12*x,17*y)+.99*trial
 }
 plantOrder.sort((a,b)=>affinity[b]-affinity[a])
 for(let j=0;j<paddleCount;j++)paddleMask[plantOrder[j]]=1
 const paddles=[0,1,2].map(paddle),paddleMatrices=new WeakSet(),stands=[],patches=[]
 const shapes=[0,1,2].map(shoot),tiles=new Map(),meshes=[]
 // Share all static vertex/index buffers across tiles. Each shoot has
 // just one changing bend vector, also shared across its detail levels.
 const wakes=new WeakMap()
 function makeTile(levels,count){
   const wake=new T.InstancedBufferAttribute(new Float32Array(count*3),3).setUsage(T.DynamicDrawUsage)
   const detail=levels.map(base=>{
     const g=new T.BufferGeometry()
     g.setIndex(base.index)
     for(const [key,value] of Object.entries(base.attributes))g.setAttribute(key,value)
     g.setAttribute('rayWake',wake)
     g.boundingSphere=base.boundingSphere
     return g
   })
   const mesh=new T.InstancedMesh(detail[2],levels===shapes?mat:paddleMat,count)
   wakes.set(mesh.instanceMatrix.array,{wake,detail,recovering:false})
   return mesh
 }
 for(let i=0;i<n;i++)if(planted[i]){
   const x=px(i)+(random()-.5)*.021,y=py(i)+(random()-.5)*.021
   const key=Math.floor((x-x0)/.60)+100*Math.floor((y-y0)/.60)
   if(!tiles.has(key))tiles.set(key,[])
   const h=(.07+.055*field(x*4,y*4)+.024*random())*(.72+.28*density(x,y))
   tiles.get(key).push({x,y,paddle:paddleMask[i],h:fringe[i]?.056+.65*h:h})
 }
 const rot=new T.Quaternion(),scl=V(),axis=V(0,0,1),matrix=new T.Matrix4(),place=V()
 for(const shoots of tiles.values()){
   const count=shoots.reduce((n,p)=>n+p.paddle,0),patch=[]
   const narrow=shoots.length>count?makeTile(shapes,shoots.length-count):null
   const oval=count?makeTile(paddles,count):null
   let i=0,j=0
   for(const p of shoots){
     const mesh=p.paddle?oval:narrow,k=p.paddle?j++:i++
     const h=p.paddle?.037+.019*field(18*p.x,21*p.y):p.h
     rootShadow(p.x,p.y,h)
     place.set(p.x,p.y,reefSandHeight(p.x,p.y)-.0028)
     rot.setFromAxisAngle(axis,random()*Math.PI*2)
     const spread=h*(.81+random()*.37)
     matrix.compose(place,rot,scl.set(spread,spread,h))
     mesh.setMatrixAt(k,matrix)
     mesh.setColorAt(k,new T.Color(.56+random()*.52,.74+random()*.36,.60+random()*.46))
     if(p.paddle){
       stands.push({x:p.x,y:p.y,z:place.z+.58*h})
       // Soft leaf shade around the base of each pair on the sediment.
       const m=matrix.elements
       for(const sign of [-1,1]){
         const cx=Math.floor((p.x+.27*sign*m[0]-x0)*200)
         const cy=Math.floor((p.y+.27*sign*m[1]-y0)*200)
         for(let row=-4;row<=4;row++)for(let col=-4;col<=4;col++){
           if(cx+col<0||cx+col>=sw||cy+row<0||cy+row>=sh)continue
           const a=cx+col+(cy+row)*sw
           shade[a]=Math.min(196,shade[a]+51*Math.exp(-.17*(col*col+row*row)))
         }
       }
     }
   }
   for(const mesh of [narrow,oval]){
     if(!mesh)continue
     const isPaddle=mesh===oval
     if(isPaddle)paddleMatrices.add(mesh.instanceMatrix.array)
     mesh.name=isPaddle?'Paddle weed':'Shoal weed'
     mesh.userData={reefId:'58',paddle:isPaddle,size:isPaddle?.093:.195}
     mesh.computeBoundingSphere()
     mesh.boundingSphere.radius+=isPaddle?.06:.16
     mesh.computeBoundingBox()
     mesh.userData.focus=mesh.boundingBox.getCenter(V())
     meshes.push(mesh);patch.push(mesh);scene.add(mesh)
   }
   patches.push(patch)
 }
 function paddleAt(x,y){
   let best=Infinity,nearest
   for(const p of stands){
     const d=(x-p.x)**2+(y-p.y)**2
     if(d<best){best=d;nearest=p}
   }
   return {userData:{reefId:'58',part:'paddle',size:.083,focus:V(nearest.x,nearest.y,nearest.z)}}
 }
 function paddlePoint(a,k,t,u,out){
   const x=a[k+12],y=a[k+13],h=a[k+10],v=clamp((u-.52)/.48,0,1)
   const along=.78*u,beat=t*1.74-x*5.7+y*4.2
   const variety=.5+.5*Math.sin(87.344*x+314.04*y)
   const arc=(.12+.235*v+.106*v*v)*(1+(.57*variety-.24)*along)
   const side=.016*Math.sin(Math.PI*v)*(1+(.57*variety-.24)*along)
   const localX=arc*Math.cos(.1)-side*Math.sin(.1),localY=arc*Math.sin(.1)+side*Math.cos(.1)
   const ripple=Math.sin(beat-along*2.2)+.33*Math.sin(1.63*beat+x*12.7)
   const drag=flow.value*.32+.114*ripple+.048*Math.sin(t*2.29+x*24+y*9-along)
   const reach=h*along*along
   return out.set(x+a[k]*localX+a[k+4]*localY+reach*(drag+.092*(variety-.5)),
     y+a[k+1]*localX+a[k+5]*localY+reach*.078*Math.sin(beat*.79+x*3-along),
     a[k+14]+h*(.5+.393*v-.105*v*v)-.42*reach*drag*drag)
 }
 litter.needsUpdate=true
 const targetAt=(x,y,size=.18)=>({userData:{reefId:'58',size,focus:V(x,y,reefSandHeight(x,y)+.063)}})
 garden.sites['58']=targetAt(3.83,-.014)
 const paddleStand=paddleAt(3.88,-.175)
 const stats={sandCells:available,meadowCells:target,sandM2:available*dx*dx,meadowM2:target*dx*dx,coverage:target/available,tiles:patches.length,shoalCells:target-paddleCount,paddleCells:paddleCount}
 // The pressure footprint follows the disc, not the long trailing tail.
 // A low pass and the downstroke move more water. The resulting bend
 // stays with each shoot on a turn and relaxes after the ray has gone.
 function rayWash(dt){
   const ray=garden.sand.ray
   const {p,d}=ray
   const speed=smoothstep(ray.speed,0,.18)
   const press=1-Math.exp(-dt*20),relax=1-Math.exp(-dt*2.54)
   for(const mesh of meshes){
     const a=mesh.instanceMatrix.array,slot=wakes.get(a)
     if(!slot.recovering&&mesh.boundingBox.distanceToPoint(p)>.31)continue
     const data=slot.wake.array
     let changed=false,active=false
     for(let i=0,k=0;i<a.length;i+=16,k+=3){
       const x=a[i+12]-p.x,y=a[i+13]-p.y,old=data[k+2]
       let pressure=0
       if(x*x+y*y<.29*.29){
         const u=x*d.x+y*d.y,v=y*d.x-x*d.y
         const altitude=p.z-a[i+14]
         const heave=Math.cos(ray.phase+39.5*clamp(u,-.093,.093))
         const flow=speed*(.86-.14*heave)
         const span=.165+.046*flow
         const radius=((u-.012)/(.185+.06*flow))**2+(v/span)**2
         const water=(1-smoothstep(radius,.29,1))*flow*(1-smoothstep(altitude,.069,.18))
         // Keep taller blades below the belly, even when the ray settles.
         const contact=(1-smoothstep(radius,.38,.71))*(1-smoothstep(altitude,.62*a[i+10],a[i+10]+.022))
         pressure=Math.max(contact,water)
         if(pressure>.001){
           const spread=clamp(v/.087,-1,1)*1.46
           const dx=-d.x-spread*d.y,dy=-d.y+spread*d.x
           const mix=old===0?1:press
           const rx=data[k]*(1-mix)+mix*dx,ry=data[k+1]*(1-mix)+mix*dy
           const norm=Math.max(.001,Math.hypot(rx,ry))
           data[k]=rx/norm;data[k+1]=ry/norm
         }
       }
       if(!old&&!pressure)continue
       const load=old+(pressure-old)*(pressure>old?press:relax)
       data[k+2]=load<.001?0:load
       active||=load>=.001
       changed=true
     }
     slot.recovering=active
     if(changed)slot.wake.needsUpdate=true
   }
 }
 function advance(time){
   const client=reef.foragers?.[0]
   if(client){
     flank.value.copy(client.position)
     axisFish.value.set(1,0,0).applyQuaternion(client.root.quaternion)
   }
   const dt=Math.max(0,time-seconds.value)
   if(dt)rayWash(dt)
   flow.value+=(clamp(school.flowX*7,-1,1)-flow.value)*(1-Math.exp(-3.8*dt))
   seconds.value=time
 }
 // The tallest leaf, evaluated in world coordinates using the same curve,
 // tip flex and phase as the GPU. Sampling stays independent of render LOD.
 const delta=V()
 function blade(a,k,t,u,out){
   freeBlade(a,k,t,u,out)
   const along=paddleMatrices.has(a)?.78*u:u
   delta.subVectors(out,flank.value)
   if(delta.lengthSq()<.15**2){
     delta.addScaledVector(axisFish.value,-clamp(delta.dot(axisFish.value),-.081,.087))
     const gap=delta.length()
     out.addScaledVector(delta,.032*smoothstep(along,0,.39)*(1-smoothstep(gap,0,.057))/Math.max(.002,gap))
   }
   const data=wakes.get(a).wake.array,j=3*k/16
   if(data[j+2]){
     const load=data[j+2]*(.69+.31*smoothstep(along,0,.61)),h=out.z-a[k+14]
     const reach=h*Math.sin(1.39*load)
     out.x+=data[j]*reach-.58*load*(out.x-a[k+12])
     out.y+=data[j+1]*reach-.58*load*(out.y-a[k+13])
     out.z-=h*(1-Math.cos(1.39*load))
   }
   return out
 }
 function freeBlade(a,k,t,u,out){
   if(paddleMatrices.has(a))return paddlePoint(a,k,t,u,out)
   const x=a[k+12],y=a[k+13],z=a[k+14],h=a[k+10]
   const beat=t*1.74-x*5.7+y*4.2
   const variety=.5+.5*Math.sin(87.344*x+314.04*y)
   const arc=(1-Math.cos(.86*u))/.86*(1+(.57*variety-.24)*u)
   const ripple=Math.sin(beat-u*2.2)+.33*Math.sin(1.63*beat+x*12.7)
   const drag=flow.value*.32+.114*ripple+.048*Math.sin(t*2.29+x*24+y*9-u)
   const reach=h*u*u
   return out.set(
     x+arc*(a[k]*Math.cos(.1)+a[k+4]*Math.sin(.1))+reach*(drag+.092*(variety-.5)),
     y+arc*(a[k+1]*Math.cos(.1)+a[k+5]*Math.sin(.1))+reach*.078*Math.sin(beat*.79+x*3-u),
     z+h*Math.sin(.86*u)/.86-.42*reach*drag*drag)
 }
 // One independent source per planted 60 cm tile. A short list of exposed
 // leaves lets the next bead start on a different shoot in the same patch.
 const tangent=V(),side=V(),normal=V(),stream=V()
 const waterline=1.86,beads=[],home=garden.sites['58'].userData.focus
 const bubbleStats=stats.bubbles={patches:patches.length,growing:0,rising:0,released:0,surfaced:0,deflected:0}
 for(const patch of patches){
   const first=patch[0].instanceMatrix.array
   const main=Math.floor((first[12]-x0)/.6)===Math.floor((home.x-x0)/.6)&&
              Math.floor((first[13]-y0)/.6)===Math.floor((home.y-y0)/.6)
   const options=[]
   for(const mesh of patch){
     const a=mesh.instanceMatrix.array,centre=main?home:mesh.userData.focus
     for(let k=0;k<a.length;k+=16){
       const distance=Math.hypot(a[k+12]-centre.x,a[k+13]-centre.y)
       options.push({a,k,rank:distance-1.6*a[k+10]})
     }
   }
   options.sort((l,r)=>l.rank-r.rank)
   // Keep the opening blade near the study lens. Other mixed patches
   // can release beads from either species, including the lower paddles.
   if(!main&&patch.length===2){
     const oval=options.find(o=>paddleMatrices.has(o.a))
     if(options.indexOf(oval)>=6)options[5]=oval
   }
   const b={choices:options.slice(0,6),p:V(),anchor:V(),flow:V(),kick:V(),
     phase:random()*6.28,wait:main?.55:random()*12,state:'waiting',age:0}
   beads.push(b)
   nextLeaf(b)
   locate(b,0,0)
 }
 function nextLeaf(b){
   const {choices}=b
   const leaf=choices[Math.floor(random()*choices.length)]
   b.k=leaf.k;b.a=leaf.a
   b.u=.866+random()*.064
   b.radius=(paddleMatrices.has(b.a)?.00168:.00205)+.00055*random()
   b.growth=2.1+random()*.53
   b.speed=.31+.026*random()
 }
 function locate(b,t,r){
   const {a,k,u,anchor}=b
   blade(a,k,t,u,anchor)
   blade(a,k,t,u-.03,tangent).sub(anchor)
   const az=paddleMatrices.has(a)?.1:.1+.69*u
   side.set(-Math.sin(az)*a[k]+Math.cos(az)*a[k+4],-Math.sin(az)*a[k+1]+Math.cos(az)*a[k+5],0)
   normal.crossVectors(side,tangent).normalize()
   if(normal.z<0)normal.negate()
   b.p.copy(anchor).addScaledVector(normal,.88*r)
 }
 // Estimate the local displacement from the actual motion of each swimmer.
 // Project onto a finite body axis so a passing tail can still displace water.
 const swimmers=[],motions=new WeakMap(),push=V(),offset=V(),axisOfFish=V()
 function movingWater(dt){
   let i=0
   function measure(f,p,d,length){
     if(!p||!d||!length||f.id==='29'||f.loaded===false)return
     let w=motions.get(f)
     if(!w){w={last:p.clone(),velocity:V(),axis:V()};motions.set(f,w)}
     swimmers[i++]=w
     w.velocity.subVectors(p,w.last).divideScalar(dt)
     w.speed=w.velocity.length()
     w.last.copy(p)
     if(w.speed>2.5||w.speed<.005)w.speed=0
     w.axis.copy(d).normalize()
     w.half=length*.47
     w.radius=clamp(.044+length*.39,.066,.29)
   }
   for(const f of garden.allFish)measure(f,f.position||f.p,f.heading||f.d||f.dir,f.length||.10*f.scale)
   if(reef.ledge)for(const id of [34,35]){
     const f=reef.ledge.states[id]
     measure(f,f.p,axisOfFish.set(1,0,0).applyQuaternion(f.root.quaternion),.17)
   }
   swimmers.length=i
 }
 function swish(b,dt){
   push.set(0,0,0)
   for(const w of swimmers){
     if(!w.speed||b.p.distanceToSquared(w.last)>(w.half+w.radius)**2)continue
     offset.subVectors(b.p,w.last)
     const along=clamp(offset.dot(w.axis),-w.half,w.half)
     offset.addScaledVector(w.axis,-along)
     const d=offset.length()/w.radius
     if(d>=1)continue
     const amount=(1-smoothstep(d,.12,1))*Math.min(.118,.39*w.speed)
     // Deflect sideways, with a little entrainment in the direction of travel.
     if(Math.abs(offset.x)+Math.abs(offset.y)<.001)offset.set(-w.axis.y,w.axis.x,0)
     offset.z=0
     push.addScaledVector(offset.normalize(),amount).addScaledVector(w.velocity,.23*amount/w.speed)
   }
   push.z=0
   push.clampLength(0,.16)
   b.kick.lerp(push,1-Math.exp(-dt*(push.lengthSq()>0?17:5.8)))
   if(!b.swished&&b.kick.lengthSq()>.0001){b.swished=true;bubbleStats.deflected++}
 }
 function step(t,dt,day){
   advance(t)
   const light=day&&(school.dark||0)<.1
   movingWater(dt)
   bubbleStats.growing=bubbleStats.rising=0
   for(const b of beads){
     b.age+=dt
     if(light)b.wait-=dt
     if(b.state==='waiting'){
       locate(b,t,0)
       if(b.wait>0||!light)continue
       b.wait+=10.6+random()*3.8
       b.state='forming';b.age=0;b.r=0
     }
     if(b.state==='forming'){
       if(!light){b.state='waiting';b.wait=random()*5;continue}
       b.r=b.radius*Math.sqrt(smoothstep(b.age,0,b.growth))
       locate(b,t,b.r)
       if(b.age<b.growth){bubbleStats.growing++;continue}
       b.state='rising';b.age=0;b.swished=false
       b.flow.set(0,0,0);b.kick.set(0,0,0)
       bubbleStats.released++
     }
     if(b.state==='rising'){
       // Ease out of the thin slow layer on the leaf. Keep buoyancy and
       // background drift separate from the short-lived lateral impulse.
       school.current(b.p,stream)
       b.flow.lerp(stream,1-Math.exp(-dt*9))
       swish(b,dt)
       const flutter=.019*(1-Math.exp(-b.age*6))
       b.p.addScaledVector(b.flow,dt).addScaledVector(b.kick,dt)
       b.p.x+=dt*flutter*Math.cos(13*b.age+b.phase)
       b.p.y+=dt*flutter*Math.sin(17*b.age+b.phase)
       b.p.z+=dt*b.speed*(1-Math.exp(-b.age*14))
       b.r=b.radius*(1+.047*clamp(b.age/7,0,1))
       if(b.p.z+b.r<waterline){bubbleStats.rising++;continue}
       b.p.z=waterline;b.state='burst';b.age=0
       bubbleStats.surfaced++
     }
     if(b.state==='burst'&&b.age>.48){
       b.state='waiting';b.age=0
       nextLeaf(b)
     }
   }
   if(follow){
     const {bead:b,focus}=follow.userData
     if(b.state==='waiting'){
       // Ease back down to the next leaf after the surface ring disperses.
       if(!follow.returning){follow.returning=focus.clone();follow.elapsed=0}
       focus.lerpVectors(follow.returning,b.p,smoothstep(follow.elapsed+=dt,0,1.52))
     }else{
       follow.returning=null
       if(b.state==='rising'){
         // Preserve short sideways deviations inside the frame.
         focus.lerp(b.p,1-Math.exp(-dt*11))
         focus.z=b.p.z
       }else focus.copy(b.p)
     }
   }
 }
 let follow
 function followBubble(point){
   let bead=beads[0],best=Infinity
   for(const b of beads){
     const distance=(point.x-b.anchor.x)**2+(point.y-b.anchor.y)**2
     if(distance<best){best=distance;bead=b}
   }
   return follow={userData:{reefId:'58',part:'bubble',size:.071,bead,focus:bead.p.clone(),origin:point.clone()}}
 }
 // Transparent centres, a reflected sky rim and a small lower caustic.
 // Each bead faces the lens until it becomes a horizontal surface ripple.
 const quad=new T.PlaneGeometry(2,2)
 const phase=new T.InstancedBufferAttribute(new Float32Array(beads.length),1)
 quad.setAttribute('burst',phase)
 const gas=new T.InstancedMesh(quad,new T.ShaderMaterial({
   // The study lens reads depth after this pass, including the clear centre.
   transparent:true,depthWrite:true,side:T.DoubleSide,forceSinglePass:true,
   uniforms:{clock:seconds},
   vertexShader:`
     uniform float clock;
     attribute float burst;
     varying vec2 uvB;
     varying float fade,ring;
     void main(){
       vec4 p=modelViewMatrix*instanceMatrix*vec4(0.,0.,0.,1.);
       uvB=position.xy;
       ring=burst;
       fade=(1.-smoothstep(2.6,5.8,-p.z))*smoothstep(.01,.044,-p.z);
       if(ring>0.)p=modelViewMatrix*instanceMatrix*vec4(position,1.);
       else{
         float phase=clock*15.+instanceMatrix[3].x*27.;
         float wobble=smoothstep(-.15,.05,instanceMatrix[3].z);
         float wide=1.+wobble*(.066+.034*sin(phase));
         vec2 ellipse=uvB*vec2(wide,1./wide);
         ellipse.y+=.056*wobble*cos(.73*phase)*uvB.x;
         p.xy+=ellipse*instanceMatrix[0].x;
       }
       gl_Position=projectionMatrix*p;
     }`,
   fragmentShader:`
     varying vec2 uvB;
     varying float fade,ring;
     void main(){
       float d=length(uvB),aa=max(.018,fwidth(d)*.57);
       if(d>1.)discard;
       if(ring>0.){
         float r=1.-smoothstep(.008,.05+aa,abs(d-.85));
         if(r<.02)discard;
         gl_FragColor=vec4(.73,.96,1.,fade*.72*r*(1.-ring));
         return;
       }
       float skin=smoothstep(.49,.76,d)*(1.-smoothstep(.88,.99,d));
       float lens=smoothstep(.02,.18,uvB.y+.22*uvB.x-.23*d*d);
       float horizon=1.-smoothstep(.025,.22,abs(uvB.y+.27*uvB.x-.23*d*d));
       float crest=1.-smoothstep(.012,.085+aa,abs(d-.684));
       float crescent=crest*smoothstep(.36,.69,-uvB.x*.49+uvB.y*.81);
       float rim=1.-smoothstep(.006,.049+aa,abs(d-.865));
       float shine=1.-smoothstep(.065,.215+aa,length(uvB-vec2(-.32,.48)));
       float arc=(1.-smoothstep(.025,.107+aa,abs(d-.675)))*smoothstep(.26,.71,-uvB.y);
       float sky=smoothstep(.05,.87,uvB.y);
       vec3 colour=mix(vec3(.018,.075,.115),vec3(.41,.78,.89),.45*sky+.33*lens);
       colour=mix(colour,vec3(.007,.029,.055),min(1.,skin*.84+horizon*.34));
       colour=mix(colour,vec3(.93,1.,1.),min(1.,shine+rim*(.23+.67*sky)+.81*arc+crescent));
       float alpha=.11+.59*skin+.24*rim+.94*shine+.62*arc+.54*crescent+.15*horizon;
       gl_FragColor=vec4(colour,fade*min(1.,alpha)*(1.-smoothstep(.96-aa,1.,d)));
     }`
 }),beads.length)
 gas.name='Seagrass · photosynthesis'
 gas.frustumCulled=false;gas.count=0
 scene.add(gas)
 function drawBeads(macro){
   gas.count=0
   if(!macro)for(const b of beads){
     if(b.state==='waiting')continue
     const ring=b.state==='burst'?.001+.999*b.age/.48:0
     const r=ring?.002+.032*Math.sqrt(ring):b.r
     phase.setX(gas.count,ring)
     gas.setMatrixAt(gas.count++,matrix.makeScale(r,r,r).setPosition(b.p))
   }
   gas.visible=gas.count>0
   if(gas.visible)gas.instanceMatrix.needsUpdate=phase.needsUpdate=true
 }
 return {stats,meshes,nurseries,targetAt,paddleAt,paddleStand,advance,blade,density,step,followBubble,update(camera,level,time,macro){
   drawBeads(macro)
   advance(time)
   for(const m of meshes){
     const dist=m.boundingBox.distanceToPoint(camera.position)
     m.visible=!macro&&dist<4.9
     if(m.visible){
       const tier=dist<.45?2:dist<(level ? 1.78 : .90)?1:0
       m.userData.detail=Math.max(m.userData.detail||0,tier)
       m.geometry=wakes.get(m.instanceMatrix.array).detail[m.userData.detail]
     }
   }
 }}
}
