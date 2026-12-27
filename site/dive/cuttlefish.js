/* Broadclub cuttlefish • east channel. Garden axes are XY with Z up.
   The GLBs use -X forward and Y up. Length includes the folded arms. */
window.createCuttlefish=function({THREE:T,garden,scene,camera,reef,school,ocean,notify,prepareSubject}){
 const V=(...xyz)=>new T.Vector3(...xyz),up=V(0,0,1),tau=Math.PI*2
 const {clamp,smoothstep,lerp}=T.MathUtils
 const root=new T.Group(),pigment={value:0},seconds={value:0}
 root.name='Broadclub cuttlefish';scene.add(root)
 const f={id:'40',root,length:.301,scale:1,heading:V(1,0,0),position:V(),state:'Entering the east channel',
   flat:false,detail:'loading',getFocus(part){
     const point=part==='arms'?V(-.159,-.009,0):V(-.016,.037,0)
     return point.applyQuaternion(root.quaternion).add(root.position)
   }}
 reef.cuttleShade={body:f.position,axis:f.heading}
 // Record the real planted geometry once, with every per-instance rotation
 // and scale applied. A 12 mm grid keeps thin branches in the cover signal.
 // Limestone raises the safe height but does not count as living coral.
 const cell=.012,x0=2.30,y0=-1.14,width=244,rows=190
 const high=new Float32Array(width*rows).fill(-.30),coral=new Uint8Array(width*rows)
 const gridX=x=>Math.floor((x-x0)/cell),gridY=y=>Math.floor((y-y0)/cell)
 const v=V(),world=new T.Matrix4()
 function register(m,plant){
   const a=m.geometry.attributes.position
   m.updateMatrixWorld()
   for(let j=0;j<(m.isInstancedMesh?m.count:1);j++){
     if(m.isInstancedMesh){m.getMatrixAt(j,world);world.premultiply(m.matrixWorld)}
     else world.copy(m.matrixWorld)
     for(let i=0;i<a.count;i++){
       v.fromBufferAttribute(a,i).applyMatrix4(world)
       const x=gridX(v.x),y=gridY(v.y)
       if(x<0||x>=width||y<0||y>=rows)continue
       const k=x+y*width
       if(plant)coral[k]=1
       if(v.z>high[k])high[k]=v.z
     }
   }
 }
 for(const bed of garden.beds.patches){
   const p=bed.target.userData.focus
   if(p.x<2.32||Math.abs(p.y)>1.36)continue
   register(bed.base,false)
   for(const mesh of bed.plants)register(mesh,!window.gardenNursery.species[bed.type].flex)
 }
 function bottomAt(p){
   const x=gridX(p.x),y=gridY(p.y)
   let total=0,filled=0,z=reefSandHeight(p.x,p.y)
   for(let a=-18;a<=18;a++)for(let b=-18;b<=18;b++){
     const d=a*a+b*b
     if(d>324)continue
     const k=(y+b)*width+x+a
     z=Math.max(z,high[k])
     const w=Math.max(0,1-d/144)
     total+=w;filled+=w*coral[k]
   }
   return {z,cover:smoothstep(filled/total,.018,.29)}
 }
 // Broad turns and straight sandy crossings. Sampling by distance keeps
 // steering independent of the clipping and animation frame rates.
 const track=new T.CatmullRomCurve3([
  V(3.86,-.49,0),V(4.35,-.46,0),V(4.65,-.285,0),V(4.735,.03,0),
  V(4.58,.342,0),V(4.23,.493,0),V(3.68,.455,0),V(3.13,.47,0),
  V(2.85,.275,0),V(2.792,-.046,0),V(2.94,-.36,0),V(3.31,-.53,0)
 ],true)
 track.arcLengthDivisions=620
 const length=track.getLength(),N=320,ds=length/N
 const samples=Array.from({length:N},(_,i)=>bottomAt(track.getPointAt(i/N)))
 const at=i=>samples[(i%N+N)%N]
 // Anticipate high branches on either side of the mantle. Limit climb
 // gradient first, then round the peaks while retaining a safety margin.
 for(const [i,s] of samples.entries()){
   s.safe=-.30
   for(let j=-54;j<=54;j++)s.safe=Math.max(s.safe,at(i+j).z+.158-.51*Math.abs(j)*ds)
 }
 for(const [i,s] of samples.entries()){
   s.height=0
   for(let j=-6;j<=6;j++)s.height+=at(i+j).safe*(7-Math.abs(j))/49
 }
 const field=(u,key)=>{const x=u*N,i=Math.floor(x);return lerp(at(i)[key],at(i+1)[key],x-i)}
 const loop=u=>u-Math.floor(u)
 const levels=[],pending=new Map(),names=['40-far','40-mid','40']
 function request(tier){
   if(pending.has(tier))return pending.get(tier)
   const job=loadReefGLB(names[tier]).then(async file=>{
     const mesh=file.scene,controls=[]
     mesh.traverse(m=>{
       if(!m.isMesh)return
       m.castShadow=false;m.receiveShadow=false
       if(m.morphTargetInfluences)controls.push(m)
       const skin=m.material.name.includes('Living')
       const mat=m.material=new T.MeshStandardMaterial().copy(m.material)
       if(mat.transparent){mat.depthWrite=false;m.renderOrder=3}
       if(mat.map)mat.map.anisotropy=4
       if(skin){
         mat.customProgramCacheKey=()=>'broadclub-pigment'
         mat.onBeforeCompile=s=>{
           Object.assign(s.uniforms,{pigment,seconds})
           s.vertexShader='varying vec3 tissue;\n'+s.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\ntissue=position;')
           s.fragmentShader='varying vec3 tissue; uniform float pigment,seconds;\n'+s.fragmentShader.replace('#include <color_fragment>',[
             '#include <color_fragment>',
             'vec3 base=diffuseColor.rgb;',
             'float y=dot(base,vec3(.24,.64,.12));',
             'float patchiness=sin(tissue.x*124.+sin(tissue.z*157.))*sin(tissue.y*241.+tissue.z*103.);',
             'float contrast=smoothstep(.0,.98,pigment+.138*patchiness);',
             'vec3 pale=vec3(.59,.481,.314)*(.71+.38*y)+.135*base;',
             'vec3 marked=base*vec3(.96,.979,1.03);',
             'float caustic=sin(92.*tissue.x+seconds+sin(83.*tissue.z-seconds*.58));',
             'diffuseColor.rgb=mix(pale,marked,contrast)*(.95+.12*pow(abs(caustic),8.));'
           ].join('\n'))
         }
       }
     })
     if(controls.length!==5)throw Error('Missing adaptive surfaces for '+names[tier])
     if(tier===0)ocean.bind(mesh)
     else try{await prepareSubject(mesh)}catch(e){console.warn('Compiling cuttlefish on first view',e)}
     mesh.visible=false;root.add(mesh);levels[tier]={mesh,controls}
   }).catch(error=>{
     console.warn('Cuttlefish detail unavailable',tier,error)
     if(!tier)request(1)
     if(tier===1&&!levels[0])notify('The cuttlefish could not load. Please reopen the dive.')
   })
   pending.set(tier,job);return job
 }
 let distance=0,phase=0,relief=0,fan=0,rest=0
 const matrix=new T.Matrix4(),right=V(),back=V(),rise=V(),dir=V()
 const towards=(value,end,rate,dt)=>lerp(value,end,1-Math.exp(-rate*dt))
 function update(dt,time,current,quality,following,macro){
   // Settle over an open patch. Maintain ventilation, skin response
   // and a low fin ripple without steering into a coral head.
   const shade=reefRhythm(school,40),local=distance/length
   const bottom=field(local,'z'),clearance=field(local,'height')-bottom
   const secure=field(local,'cover')<.15&&clearance<.197&&bottom<-.135
   rest=towards(rest,shade*(secure||rest>.52?1:0),shade>.4?1.85:.86,dt)
   const speed=(.248-.094*field(local,'cover'))*(1-rest)*(1-.34*shade)
   distance=(distance+dt*speed)%length
   const u=distance/length,cover=field(u,'cover'),height=field(u,'height')
   pigment.value=towards(pigment.value,cover,3.72,dt)
   relief=towards(relief,smoothstep(pigment.value,.12,.93),3.35,dt)
   fan=towards(fan,relief,3.28,dt)
   const p=track.getPointAt(u)
   p.z=lerp(height+.007*Math.sin(time*1.87)-.012*relief,field(u,'z')+.079+.0018*Math.sin(time*1.87),rest)
   track.getTangentAt(u,dir)
   dir.z=(field(loop(u+.019),'height')-field(loop(u-.019),'height'))/(length*.038)*.57+.022*Math.sin(time*1.51)
   dir.z*=1-.93*rest
   dir.normalize();f.heading.copy(dir)
   root.position.copy(p)
   back.copy(dir).negate();right.crossVectors(back,up).normalize();rise.crossVectors(right,back)
   root.quaternion.setFromRotationMatrix(matrix.makeBasis(back,rise,right))
   root.rotateX(.033*Math.sin(time*.99))
   f.position.copy(p).addScaledVector(dir,.046);f.position.z-=.003
   seconds.value=time
   phase=(phase+dt*(.84-.62*rest+speed*1.49+Math.abs(school.flowX)*.5))%4
   const dist=camera.position.distanceTo(f.position)
   const wanted=following||dist<.72?(quality>0?2:1):dist<1.66?1:0
   if(!macro)request(wanted)
   const tier=levels[wanted]?wanted:levels[1]?1:levels[0]?0:2
   root.visible=!macro&&dist<5.2
   f.detail=['far','medium','full'][tier]
   f.state=rest>.73?'Resting low over sand':cover>.52?'Over branching coral':cover<.04?'Over sand':'Crossing the coral edge'
   f.state+=' · '+(f.flat?'Skin held smooth':relief>.76?'Raised papillae':relief<.15?'Smooth skin':pigment.value>relief?'Papillae rising':'Papillae flattening')
   f.camouflage={cover,pigment:pigment.value,relief:f.flat?0:relief,fan,clearance:p.z-field(u,'z'),u,phase,flat:f.flat}
   levels.forEach(({mesh,controls},i)=>{
     mesh.visible=tier===i
     if(!mesh.visible||!root.visible)return
     // The exported positive wave phases and adaptive targets share the
     // same vertices. Drive only the former from the fin and arm clocks.
     for(const part of controls){
       const weights=part.morphTargetInfluences,index=part.morphTargetDictionary
       if(index.Papillae!==undefined)weights[index.Papillae]=f.flat?0:relief
       else{
         const angle=tau*phase*(part.name.startsWith('04')?1:.5)
         for(let k=0;k<4;k++)weights[k]=Math.max(0,Math.sin(angle+Math.PI*.5*k))
         if(index.Fan!==undefined)weights[index.Fan]=fan
       }
     }
   })
 }
 f.update=update
 f.ready=request(0)
 update(0,0,null,1,false,false)
 return [f]
}
