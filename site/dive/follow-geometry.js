/* Build camera-only obstacles from the actual dive meshes. The swimming
   simulation keeps its own coarser habitat map. Bounds in world metres. */
window.followGeometry=function(reef,garden){
  const T=THREE,V=T.Vector3,boxes=[],seen=new WeakSet()
  const m=new T.Matrix4(),point=new V(),extent=new V(),centre=new V()
  function add(box,pad){
    if(box.isEmpty()||box.max.z<-.25)return
    box.getCenter(centre)
    box.getSize(extent).multiplyScalar(.5).addScalar(pad)
    boxes.push([...centre.toArray(),...extent.toArray()])
  }
  // Partition merged shelves and branching hosts. A single enclosing box
  // would also block the open water between rocks and adjacent branches.
  function partition(g,matrix,cell,pad){
    const pos=g.attributes.position,index=g.index?.array
    const coords=new Float32Array(pos.count*3)
    for(let i=0;i<pos.count;i++)
      point.fromBufferAttribute(pos,i).applyMatrix4(matrix).toArray(coords,i*3)
    const bins=new Map(),n=index?index.length:pos.count
    for(let j=0;j+2<n;j+=3){
      const a=3*(index?index[j]:j),b=3*(index?index[j+1]:j+1),c=3*(index?index[j+2]:j+2)
      const key=Math.floor(coords[a]/cell)+4096*Math.floor(coords[a+1]/cell)+16777216*Math.floor(coords[a+2]/cell)
      let box=bins.get(key)
      if(!box){box=new T.Box3();bins.set(key,box)}
      box.expandByPoint(point.fromArray(coords,a))
      box.expandByPoint(point.fromArray(coords,b))
      box.expandByPoint(point.fromArray(coords,c))
    }
    for(const box of bins.values())add(box,pad)
  }
  function scan(mesh){
    if(!mesh.isMesh||mesh.userData.fishIndex!=null||seen.has(mesh))return
    seen.add(mesh)
    const g=mesh.geometry
    if(!g.attributes.position)return
    mesh.updateWorldMatrix(true,false)
    if(mesh.userData.skipInspect){
      partition(g,mesh.matrixWorld,.009,.0011)
      return
    }
    if(!g.boundingBox)g.computeBoundingBox()
    if(mesh.isInstancedMesh){
      for(let j=0;j<mesh.count;j++){
        mesh.getMatrixAt(j,m)
        add(g.boundingBox.clone().applyMatrix4(m.premultiply(mesh.matrixWorld)),.012)
      }
    }else if(mesh.userData.reefId==='rock'||mesh.userData.reefId==='01'){
      partition(g,mesh.matrixWorld,.155,.005)
    }else add(g.boundingBox.clone().applyMatrix4(mesh.matrixWorld),.008)
  }
  // Shoal weed tiles group many flexible blades for rendering. The water
  // between them is traversable, including while following a low swimmer.
  for(const group of [reef.rocks,reef.corals,garden.meshes,garden.beds?.meshes])
    group?.forEach(scan)
  // Cache the outline of nearby rocks for low-angle goby views. The
  // individual rocks still govern camera movement through real gaps.
  if(garden.sand?.gobies){
    for(const f of garden.sand.gobies)f.sightlines=[]
    for(const rock of reef.rocks){
      const box=new T.Box3().setFromObject(rock)
      const {min,max}=box
      for(const f of garden.sand.gobies){
        if(box.distanceToPoint(f.home)>.55)continue
        f.sightlines.push({min,max,shelter:f.burrowStones?.includes(rock)})
      }
    }
  }
  // Both seahorse habitats stream in asynchronously. Only the fixed sea
  // fan and sponges belong here. The animals themselves move each frame.
  const hosts=garden.allFish.filter(f=>f.id==='51'||f.id==='52')
  for(const f of hosts)add(new T.Box3().setFromObject(f.spur),.002)
  return function(){
    for(const f of hosts)f.root.traverse(o=>{if(o.userData.skipInspect)scan(o)})
    return boxes
  }
}
