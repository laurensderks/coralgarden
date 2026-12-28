/* Shoal weed • Halodule uninervis. Coverage denotes planted area in a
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
 const burrows=garden.sand?.gobies.map(f=>f.burrow)||[]
 const nearBurrow=(x,y)=>{
   for(const p of burrows)if((x-p.x)**2+(y-p.y)**2<.19*.19)return true
   return false
 }
 let available=0
 for(let i=0;i<n;i++){
   if(rock[i])continue
   available++
   const x=px(i),y=py(i)
   if(openSand(x,y))continue
   const a=x+.12*Math.sin(4.7*y)+.062*Math.sin(x*7+y*5),b=y+.14*Math.sin(3*x)
   score[i]=.49*field(a*1.59,b*2.1)+.31*field(a*3.3,b*5.4)+.16*field(10*a,11*b)+.04*random()
   score[i]+=.66*(1-smoothstep(Math.hypot(x-3.83,y+.014),.11,.338))
   // Leave the approaches bare where gobies maintain their burrows.
   // Rank the remaining cells as usual to keep meadow coverage constant.
   if(nearBurrow(x,y))continue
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
 const mat=new T.MeshPhongMaterial({vertexColors:true,side:T.DoubleSide,shininess:16,specular:0x25341d})
 mat.onBeforeCompile=s=>{
   Object.assign(s.uniforms,{seconds,flow})
   s.vertexShader='uniform float seconds,flow; attribute float along;\n'+s.vertexShader.replace('#include <project_vertex>',[
     'vec4 shoot=instanceMatrix*vec4(transformed,1.);',
     'vec2 root=instanceMatrix[3].xy;',
     'float beat=seconds*1.74-root.x*5.7+root.y*4.2;',
     'float variety=.5+.5*sin(dot(root,vec2(87.344,314.04)));',
     'shoot.xy+=(shoot.xy-root)*(.57*variety-.24)*along;',
     'float ripple=sin(beat-along*2.2)+.33*sin(1.63*beat+root.x*12.7);',
     'float drag=flow*.32+.114*ripple+.048*sin(seconds*2.29+dot(root,vec2(24.,9.))-along);',
     'float reach=length(instanceMatrix[2].xyz)*along*along;',
     'shoot.xyz+=reach*vec3(drag+.092*(variety-.5),.078*sin(beat*.79+root.x*3.-along),-.42*drag*drag);',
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
 const shapes=[0,1,2].map(shoot),tiles=new Map(),meshes=[]
 for(let i=0;i<n;i++)if(planted[i]){
   const x=px(i)+(random()-.5)*.021,y=py(i)+(random()-.5)*.021
   const key=Math.floor((x-x0)/.60)+100*Math.floor((y-y0)/.60)
   if(!tiles.has(key))tiles.set(key,[])
   tiles.get(key).push({x,y,h:(.07+.055*field(x*4,y*4)+.024*random())*(.72+.28*density(x,y))})
 }
 const rot=new T.Quaternion(),scl=V(),axis=V(0,0,1),matrix=new T.Matrix4(),place=V()
 for(const shoots of tiles.values()){
   const mesh=new T.InstancedMesh(shapes[2],mat,shoots.length)
   mesh.name='Shoal weed';mesh.userData.reefId='58'
   mesh.userData.size=.195
   let j=0
   for(const p of shoots){
     rootShadow(p.x,p.y,p.h)
     place.set(p.x,p.y,reefSandHeight(p.x,p.y)-.0028)
     rot.setFromAxisAngle(axis,random()*Math.PI*2)
     const spread=p.h*(.81+random()*.37)
     matrix.compose(place,rot,scl.set(spread,spread,p.h))
     mesh.setMatrixAt(j,matrix)
     mesh.setColorAt(j++,new T.Color(.56+random()*.52,.74+random()*.36,.60+random()*.46))
   }
   mesh.computeBoundingSphere()
   mesh.boundingSphere.radius+=.09
   mesh.computeBoundingBox()
   mesh.userData.focus=mesh.boundingBox.getCenter(V())
   meshes.push(mesh);scene.add(mesh)
 }
 litter.needsUpdate=true
 const targetAt=(x,y,size=.18)=>({userData:{reefId:'58',size,focus:V(x,y,reefSandHeight(x,y)+.063)}})
 garden.sites['58']=targetAt(3.83,-.014)
 const stats={sandCells:available,meadowCells:target,sandM2:available*dx*dx,meadowM2:target*dx*dx,coverage:target/available,tiles:meshes.length}
 function advance(time){
   const dt=Math.max(0,time-seconds.value)
   flow.value+=(clamp(school.flowX*7,-1,1)-flow.value)*(1-Math.exp(-3.8*dt))
   seconds.value=time
 }
 // The tallest leaf, evaluated in world coordinates using the same curve,
 // tip flex and phase as the GPU. Sampling stays independent of render LOD.
 function blade(a,k,t,u,out){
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
 return {stats,meshes,targetAt,advance,blade,density,update(camera,level,time,macro){
   advance(time)
   for(const m of meshes){
     const dist=m.boundingBox.distanceToPoint(camera.position)
     m.visible=!macro&&dist<4.9
     if(m.visible){
       const tier=dist<.45?2:dist<(level ? 1.78 : .90)?1:0
       m.userData.detail=Math.max(m.userData.detail||0,tier)
       m.geometry=shapes[m.userData.detail]
     }
   }
 }}
}
