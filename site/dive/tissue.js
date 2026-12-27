/* Replace an entire shoot and its old cup instances together. A small cache
   keeps repeat visits fast. The Blender colony remains available throughout. */
window.makeLivingSkin=function(scene,branches,cups,macro){
  const T=THREE,stem=branches.mesh,geometry=stem.geometry
  const material=stem.material.clone()
  material.name='Acropora | joined growing tissue'
  material.map=material.bumpMap=null
  const source=geometry.index.array.slice()
  const prefix=reefSweeps[0].lengths.reduce((f,n)=>f+n*6*reefSweeps[0].sides*2,0)
  let layout,worker,busy=false,disabled=false,lastCount=-1,lastFocus='',active=false
  let targets=[],available=new Map(),fused=new Set()
  const group=new T.Group()
  group.name='Acropora | continuous corallites';scene.add(group)
  group.position.copy(stem.position);group.scale.copy(stem.scale);group.quaternion.copy(stem.quaternion)
  const local=new T.Vector3()
  function apply(){
    const ready=new Set()
    if(active)for(const id of targets)if(available.has(id))ready.add(id)
    if(ready.size===fused.size&&[...ready].every(id=>fused.has(id)))return
    fused=ready
    for(const [id,mesh] of available)mesh.visible=fused.has(id)
    // Strip the replaced branch spans from the original indexed geometry.
    const array=geometry.index.array
    let end=prefix,offset=prefix
    reefSweeps[1].lengths.forEach((n,id)=>{
      const count=(n+4)*reefSweeps[1].sides*12
      if(!fused.has(id)){
        array.set(source.subarray(offset,offset+count),end)
        end+=count
      }
      offset+=count
    })
    geometry.setDrawRange(0,end)
    geometry.index.needsUpdate=true
    cups.exclude(layout.owners,fused.size?fused:null)
  }
  function upload(data){
    const g=new T.BufferGeometry()
    for(const key of ['position','normal','color'])g.setAttribute(key,new T.BufferAttribute(data[key],3))
    g.setAttribute("aperture",new T.BufferAttribute(data.shade,1))
    g.setIndex(new T.BufferAttribute(data.index,1))
    g.computeBoundingSphere()
    const mesh=new T.Mesh(g,material)
    mesh.userData={...stem.userData,joined:true,shoot:data.id}
    mesh.name='Acropora | connected shoot '+data.id
    mesh.visible=false;mesh.receiveShadow=true
    group.add(mesh);available.set(data.id,mesh)
    apply()
    for(const [id,m] of available){
      if(available.size<=12)break
      if(targets.includes(id))continue
      group.remove(m);m.geometry.dispose();available.delete(id)
    }
  }
  function queue(){
    if(busy||disabled||!worker)return
    const id=targets.find(id=>!available.has(id))
    if(id===undefined)return
    busy=true;worker.postMessage(layout.shoots[id])
  }
  function init(){
    try{
      layout=coralLayout()
      const code=growShoot.toString()+'\nself.onmessage=({data})=>{const m=growShoot(data,.192);self.postMessage(m,[m.position.buffer,m.normal.buffer,m.index.buffer,m.color.buffer])}'
      const url=URL.createObjectURL(new Blob([code],{type:'text/javascript'}))
      worker=new Worker(url)
      // WebKit may still be reading the source when the constructor returns.
      const release=()=>URL.revokeObjectURL(url)
      worker.addEventListener('message',release,{once:true})
      worker.addEventListener('error',release,{once:true})
      worker.onmessage=e=>{busy=false;upload(e.data);queue()}
      worker.onerror=()=>{worker.terminate();disabled=true;active=false;apply()}
    }catch(error){console.warn('Using instanced corallites',error);disabled=true}
  }
  const inverse=stem.matrixWorld.clone().invert(),eye=new T.Vector3(),look=new T.Vector3()
  const near=new T.Vector3(),lastEye=new T.Vector3(Infinity,0,0),lastLook=new T.Vector3()
  const centre=geometry.boundingSphere.center.clone().applyMatrix4(stem.matrixWorld)
  const edge=geometry.boundingSphere.radius*stem.matrixWorld.getMaxScaleOnAxis()
  let watching=false
  function update(level,camera,subject){
    if(disabled)return
    if(!layout&&!macro.active&&camera.position.distanceTo(centre)>edge+.78)return
    const watch=!!(camera&&!macro.active&&stem.visible&&camera.position.distanceTo(centre)<edge+(watching?.19:.15))
    const count=macro.active?[3,6,9][level]:watch?[1,3,5][level]:3
    let focus=macro.active?macro.origin:macro.reference
    if(watch){
      // Track the nearest visible shoots when a diver or fish approaches.
      // Keep the working set stable through small follow-camera movements.
      camera.getWorldDirection(look)
      eye.copy(camera.position)
      if(watching&&count===lastCount&&lastEye.distanceToSquared(eye)<.000144&&lastLook.dot(look)>.994)return
      lastEye.copy(eye);lastLook.copy(look)
      focus=near.copy(eye).addScaledVector(look,subject?T.MathUtils.clamp(subject,.035,.21):.098)
      eye.applyMatrix4(inverse).multiplyScalar(1000)
      look.transformDirection(inverse)
    }
    const key=focus.x+','+focus.y+','+focus.z
    if(!watch&&!watching&&active===macro.active&&lastCount===count&&lastFocus===key)return
    if(!layout)init()
    if(disabled)return
    watching=watch;active=macro.active||watch;lastCount=count;lastFocus=key
    local.copy(focus).applyMatrix4(inverse).multiplyScalar(1000)
    const ranking=[]
    for(const shoot of layout.shoots){
      let d=Infinity
      for(const p of shoot.rings){
        let score=(p[0]-local.x)**2+(p[1]-local.y)**2+(p[2]-local.z)**2
        if(watch){
          const x=p[0]-eye.x,y=p[1]-eye.y,z=p[2]-eye.z
          const depth=x*look.x+y*look.y+z*look.z
          if(depth<6||depth>226)continue
          const off=x*x+y*y+z*z-depth*depth
          if(off>(.63*depth+10)**2)continue
          score=off+.16*score+.021*depth*depth
        }
        d=Math.min(d,score)
      }
      if(d<Infinity)ranking.push({id:shoot.id,d:watch&&fused.has(shoot.id)?.65*d:d})
    }
    targets=ranking.sort((a,b)=>a.d-b.d).slice(0,count).map(v=>v.id)
    if(!active){
      local.copy(macro.polypCentre).applyMatrix4(inverse).multiplyScalar(1000)
      let best=Infinity,next
      for(const shoot of layout.shoots)for(const p of shoot.rings){
        const d=(p[0]-local.x)**2+(p[1]-local.y)**2+(p[2]-local.z)**2
        if(d<best){best=d;next=shoot.id}
      }
      targets.push(next)
    }
    apply();queue()
  }
  return {material,update,group,get count(){return fused.size}}
}
