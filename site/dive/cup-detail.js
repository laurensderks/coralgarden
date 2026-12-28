/* A little oval hood, its lip and the floor of the calice. Lengths in units
   of the individual cup radius. The shared prototype faces up the branch. */
(function(T){
'use strict'
function hood(n){
  const g=new T.BufferGeometry(), points=[], colours=[], indices=[]
  // radii, offset along shoot, projection, tilt, luminosity
  const profile=[
    [1.92,2.96,-1.18,-1.13,0,.70],
    [1.62,2.55,-.69,-.07,.26,.80],
    [1.29,1.96,-.21,.52,.54,.89],
    [1.01,1.29,.31,.88,.79,1.03],
    [.87,.98,.69,.95,.90,1.11],
    [.68,.74,.88,.96,.93,1.16],
    [.42,.46,.92,.95,.91,1.09],
    [.305,.35,.47,.807,.88,.56]
  ]
  const rings=n===5?[profile[0],profile[3],profile[5]]:n<=8?[profile[0],profile[3],profile[5],profile[7]]:n===12?[profile[0],profile[2],profile[3],profile[4],profile[6],profile[7]]:profile
  for(const [r,row] of rings.entries()){
    const [rx,ry,y,z,d,k]=row
    for(let j=0;j<n;j++){
      const angle=j*2*Math.PI/n, a=Math.cos(angle),b=Math.sin(angle)
      const seam=Math.sin(angle*3+.24)*.023
      points.push(rx*a*(1-.126*b*d),y+ry*b*Math.sqrt(1-.87*d*d)+.24*d*Math.max(0,-b)**2+.052*d*a,z-ry*b*d+seam)
      colours.push(k,k*(.92+.08*k),k*(.81+.19*k))
      if(r){
        const u=(r-1)*n+j,v=(r-1)*n+(j+1)%n
        indices.push(u,v,v+n,u,v+n,u+n)
      }
    }
  }
  const end=n*rings.length
  points.push(0,.235,.69);colours.push(.49,.41,.36)
  for(let i=0;i<n;i++)indices.push(end-n+i,end-n+(i+1)%n,end)
  g.setAttribute('position',new T.Float32BufferAttribute(points,3))
  g.setAttribute('color',new T.Float32BufferAttribute(colours,3))
  g.setIndex(indices);g.computeVertexNormals();g.computeBoundingSphere()
  // The skirt fades into the branch. Tilt its normals towards the trunk.
  const normals=g.getAttribute('normal'),v=new T.Vector3()
  for(let j=0;j<2*n;j++){
    v.fromBufferAttribute(normals,j)
    v.z+=j<n?2.4:n<=8?.28:.7
    v.normalize();normals.setXYZ(j,v.x,v.y,v.z)
  }
  return g
}
function bytes(s,Type){
  const b=atob(s),a=new Uint8Array(b.length)
  for(let i=0;i<b.length;i++)a[i]=b.charCodeAt(i)
  return new Type(a.buffer)
}
// Fill the sparse upper faces of the large supporting stems. Interleave
// budding rows with the authored sockets, leaving room for every polyp.
function basalGrowth(data,units){
  if(!window.reefSweeps)return [] // The standalone triangle benchmark has no branch cache.
  const d=window.reefSweeps[0],n=d.sides,src=bytes(d.positions,Uint16Array)
  const p=Float32Array.from(src,(q,i)=>d.lo[i%3]+q*d.step[i%3])
  const bins=new Map(),cells=.0032
  const key=(i,j,k)=>i+512*j+262144*k
  function occupy(x,y,z,r,check){
    const i=Math.floor(x/cells),j=Math.floor(y/cells),k=Math.floor(z/cells)
    if(check)for(let u=i-1;u<=i+1;u++)for(let v=j-1;v<=j+1;v++)for(let w=k-1;w<=k+1;w++){
      const row=bins.get(key(u,v,w))
      if(row)for(const h of row)if((h[0]-x)**2+(h[1]-y)**2+(h[2]-z)**2<(1.29*(h[3]+r))**2)return false
    }
    const index=key(i,j,k)
    if(!bins.has(index))bins.set(index,[])
    bins.get(index).push([x,y,z,r]);return true
  }
  for(let i=0;i<data.length;i+=10){
    const at=j=>data[i+j]*units[j]/32767
    if(at(2)>.062)occupy(at(0),at(1),at(2),at(3),false)
  }
  const result=[],a=new T.Vector3(),b=a.clone(),pos=a.clone(),side=a.clone(),out=a.clone(),up=a.clone()
  let first=0
  for(const rows of d.lengths){
    for(let j=0;j<rows-1;j++)for(let i=0;i<n;i++){
      const ix=3*((first+j)*n+i),right=3*((first+j)*n+(i+1)%n)
      const seed=ix*7.162
      a.fromArray(p,ix);b.fromArray(p,ix+3*n)
      pos.lerpVectors(a,b,.5+.10*Math.sin(seed))
      if(pos.z<.068)continue
      up.subVectors(b,a).normalize()
      side.fromArray(p,right).sub(a)
      pos.addScaledVector(side,.43+.32*Math.cos(seed*2.13))
      out.crossVectors(side,up).normalize()
      if(out.z<-.62)continue
      pos.addScaledVector(out,.00033)
      const r=.00104+.00018*Math.sin(seed*.68)
      if(!occupy(pos.x,pos.y,pos.z,r,true))continue
      side.crossVectors(up,out).normalize()
      result.push([pos.x,pos.y,pos.z,r,side.x,side.y,side.z,up.x,up.y,up.z])
    }
    first+=rows
  }
  return result
}
window.makeCupDetail=function(reef,scene){
  const pack=window.cupStudy, data=bytes(pack.axes,Int16Array), pigment=bytes(pack.colours,Uint8Array)
  const extra=basalGrowth(data,pack.units),nativeCount=data.length/10
  const root=reef.corals[0].matrixWorld, total=nativeCount+extra.length
  const original=reef.corals.find(o=>o.name==='Radial corallites')
  const matrices=new Float32Array(total*16), colours=new Float32Array(total*3)
  const size=new Float32Array(total), prior=new Int8Array(total).fill(-1)
  const x=new T.Vector3(),y=x.clone(),z=x.clone(),mat=new T.Matrix4()
  for(let i=0;i<total;i++){
    const bud=extra[i-nativeCount]
    const read=k=>bud?bud[k]:data[10*i+k]*pack.units[k]/32767
    const r=read(3)
    size[i]=r*root.getMaxScaleOnAxis()
    x.set(read(4),read(5),read(6)).normalize()
    y.set(read(7),read(8),read(9)).normalize()
    z.crossVectors(x,y).normalize();y.crossVectors(z,x)
    // Vary width and projection around the fixed polyp seat.
    // A slight roll around the branch normal changes the lip direction.
    // Compensate the anchor so the tentacles still emerge from the recess.
    const twist=.155*Math.sin(i*2.347),s=Math.sin(twist),c=Math.cos(twist)
    const width=.981+.092*Math.sin(i*34.7),height=1+.137*Math.cos(i*42.35)
    const offset=.77*r*(1-height)
    const seat=j=>read(j)+offset*z.getComponent(j)+.36*r*(s*x.getComponent(j)+(1-c)*y.getComponent(j))
    const px=seat(0),py=seat(1),pz=seat(2)
    x.multiplyScalar(c).addScaledVector(y,s);y.crossVectors(z,x)
    mat.makeBasis(x,y,z).setPosition(px,py,pz)
       .scale(z.set(r*width,r,r*height)).premultiply(root)
    mat.toArray(matrices,16*i)
    if(bud)colours.set([.524,.314,.125],3*i)
    else for(let j=3*i;j<3*i+3;j++)colours[j]=(pigment[j]/255)**2
  }
  const material=original.material.clone()
  material.onBeforeCompile=(s,r)=>{
    original.material.onBeforeCompile(s,r)
    s.vertexShader=s.vertexShader.replace('modelMatrix*vec4(transformed','modelMatrix*instanceMatrix*vec4(transformed')
  }
  material.customProgramCacheKey=()=>'travel-water-cups'
  const batches=[],stats={count:0,triangles:0}
  function get(n){
    if(!batches[n]){
      const b=new T.InstancedMesh(hood(n),material,total)
      b.name='Acropora | corallites · '+n
      b.userData={...original.userData}
      b.receiveShadow=true;b.frustumCulled=false;b.visible=false
      b.instanceMatrix.setUsage(T.DynamicDrawUsage)
      b.instanceColor=new T.InstancedBufferAttribute(new Float32Array(3*total),3).setUsage(T.DynamicDrawUsage)
      b.count=0;batches[n]=b;scene.add(b)
    }
    return batches[n]
  }
  const adaptive=[get(5),get(8),get(12),get(20)]
  const m=new T.Matrix4(),last=new T.Matrix4()
  let key=''
  let owner=null,fused=null
  function exclude(ids,set){
    owner=ids;fused=set;key=''
  }
  function update(camera,pixels,quality=1,mode='adaptive',focus=0){
    camera.updateMatrixWorld()
    m.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse)
    const state=mode+'/'+quality+'/'+pixels
    if(state===key && m.equals(last))return
    last.copy(m);key=state
    stats.triangles=stats.count=0
    for(const b of batches)if(b){b.visible=false;b.count=0}
    original.visible=mode==='current'
    if(original.visible){
      stats.count=pack.audit.exportedCups;stats.triangles=original.geometry.index.count/3
      return
    }
    if(mode!=='adaptive'){
      const b=get(+mode)
      b.count=total;b.instanceMatrix.array.set(matrices);b.instanceColor.array.set(colours)
    }else{
      const a=m.elements,f=camera.projectionMatrix.elements[5]
      const scale=pixels*1.1*f*[.64,.94,1.18][quality]
      // Project a conservative bounding box. Keep a margin for the longest
      // tilted skirt. The same instances reappear as the diver turns back.
      const pad=4*Math.max(1,f,camera.projectionMatrix.elements[0])
      for(let i=0;i<total;i++){
        if(fused&&fused.has(owner[i]))continue
        const k=i*16,x=matrices[k+12],y=matrices[k+13],z=matrices[k+14],r=size[i]
        const w=a[3]*x+a[7]*y+a[11]*z+a[15],bound=w+pad*r
        if(w+4*r<camera.near||Math.abs(a[0]*x+a[4]*y+a[8]*z+a[12])>bound||
           Math.abs(a[1]*x+a[5]*y+a[9]*z+a[13])>bound)continue
        const blur=focus?Math.min(1,Math.max(0,(Math.abs(w-focus)-.016)/.034)):0
        const d=r*scale/(Math.max(.001,w)*(1+blur*4.3)),old=prior[i]
        // Keep the same seats, orientation and pigment. At one or two
        // pixels a recessed centre and lip suffice for the whole cup.
        const small=d>(old>=1?1.9:2.3)?1:0
        const requested=i>=nativeCount?(d>6?2:d>1.6?small:-1)
          :(quality>0||d>26)&&d>(old===3?9:11)?3:d>(old>=2?3.4:4.1)?2:d>(old>=0?.54:.68)?small:-1
        const id=Math.max(requested,old)
        prior[i]=id
        if(id<0)continue
        const b=adaptive[id],o=b.count++,dest=b.instanceMatrix.array,tint=b.instanceColor.array
        for(let j=0;j<16;j++)dest[o*16+j]=matrices[k+j]
        for(let j=0;j<3;j++)tint[o*3+j]=colours[i*3+j]
      }
    }
    for(const b of batches)if(b&&b.count){
      b.visible=true;b.boundingSphere=null
      for(const a of [b.instanceMatrix,b.instanceColor]){
        a.clearUpdateRanges();a.addUpdateRange(0,b.count*a.itemSize);a.needsUpdate=true
      }
      stats.count+=b.count;stats.triangles+=b.count*b.geometry.index.count/3
    }
  }
  return {update,exclude,stats,meshes:adaptive,material}
}
})(THREE)
