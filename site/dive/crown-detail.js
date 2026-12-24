/* Upgrade only the selected colony. Reconstruct each polyp from the exported
   stem, rim and arm landmarks so its position and response to flow are unchanged. */
window.crownDetail=function(id,g,focus){
  const large=id==='16'
  if(!large && id!=='17')return g
  const T=THREE,V=T.Vector3
  const pos=g.getAttribute('position'),col=g.getAttribute('color')
  const base=large ? 2354 : 11354, stride=large ? 263 : 66
  const count=(pos.count-base)/stride
  if(!Number.isInteger(count) || count<1 || count>1000 || !g.index)return g
  const P=new Float32Array(3*(base+count*(large?1250:476)))
  const C=new Uint8Array(P.length),F=new Uint32Array(3*(base*2+count*(large?2050:660)))
  const unit=new V(),u=new V(),v=new V(),axis=new V(),work=new V()
  let vertices=0,indices=0
  const point=i=>new V().fromBufferAttribute(pos,i)
  const pigment=i=>new V().fromBufferAttribute(col,i)
  function vertex(p,c,k=1){
    const j=vertices*3
    P[j]=p.x;P[j+1]=p.y;P[j+2]=p.z
    C[j]=Math.min(255,Math.round(c.x*k*255))
    C[j+1]=Math.min(255,Math.round(c.y*k*255))
    C[j+2]=Math.min(255,Math.round(c.z*k*255))
    return vertices++
  }
  function face(a,b,c){
    F[indices++]=a;F[indices++]=b;F[indices++]=c
  }
  // Keep the original skeleton, attachment and cap exactly in place.
  P.set(pos.array.subarray(0,3*base))
  if(col.normalized && col.array instanceof Uint8Array)C.set(col.array.subarray(0,3*base))
  else for(let i=0;i<base;i++){
    C[i*3]=Math.round(col.getX(i)*255)
    C[i*3+1]=Math.round(col.getY(i)*255)
    C[i*3+2]=Math.round(col.getZ(i)*255)
  }
  vertices=base
  const idx=g.index.array
  for(let i=0;i<idx.length;i+=3)if(idx[i]<base)face(idx[i],idx[i+1],idx[i+2])
  // Spend the extra vertices on the polyps under the inspection lens. Rank
  // their crowns in model space, independent of camera orientation.
  const quality=new Uint8Array(count)
  if(!large){
    const hit=focus || new V(0,0,.125)
    const ordered=Array.from({length:count},(_,j)=>[j,point(base+j*stride+9).distanceToSquared(hit)])
    ordered.sort((a,b)=>a[1]-b[1])
    for(let j=0;j<Math.min(count,290);j++)quality[ordered[j][0]]=j<80?2:1
  }
  const circles={}
  function ring(p,d,left,n,r,c,shade=1,ridges=0){
    let circle=circles[n]
    if(!circle){
      circle=circles[n]=[]
      for(let j=0;j<n;j++){
        const a=j*2*Math.PI/n
        circle.push([Math.cos(a),Math.sin(a)])
      }
    }
    v.crossVectors(d,left).normalize()
    u.crossVectors(v,d).normalize()
    const start=vertices
    for(let i=0;i<n;i++){
      const w=ridges*(i%2 ? 1 : -1)
      const [x,y]=circle[i]
      work.copy(p).addScaledVector(u,r*x).addScaledVector(v,r*y).addScaledVector(d,r*w*.37)
      vertex(work,c,shade*(1+w+.029*y))
    }
    return start
  }
  function join(a,b,n){
    for(let i=0;i<n;i++){
      const j=(i+1)%n
      face(a+i,a+j,b+j)
      face(a+i,b+j,b+i)
    }
  }
  function close(a,n,k){
    for(let i=0;i<n;i++)face(a+i,a+(i+1)%n,k)
  }
  function average(first,n){
    const p=new V()
    for(let i=0;i<n;i++)p.add(unit.fromBufferAttribute(pos,first+i))
    return p.multiplyScalar(1/n)
  }
  function section(first,n){
    const p=average(first,n)
    return [p,p.distanceTo(point(first)),pigment(first)]
  }
  function strip(rows,d,left,n){
    let last
    for(const [p,r,c,k,ridges] of rows){
      const a=ring(p,d,left,n,r,c,k,ridges)
      if(last!==undefined)join(last,a,n)
      last=a
    }
    return last
  }
  function along(p,d,x){return p.clone().addScaledVector(d,x)}
  const shapes=[
    [4,[0,.51,.94],[1,.87,.41]],
    [5,[0,.37,.75,.97],[1,.95,.69,.37]],
    [9,[0,.18,.37,.56,.76,.915,.99],[1,.98,.90,.80,.68,.56,.32]],
    [7,[0,.33,.65,.9,1],[.82,1.05,.96,.84,.54]],
    [5,[0,.42,.79,.967],[1,.89,.68,.37]],
    [3,[0,.9],[1,.59]]
  ]
  function finger(a,b,c,side,r,dark,light,mode){
    // Quadratic centreline. Curved side walls finish in a rounded pad.
    const [n,samples,radii]=shapes[mode]
    let previous
    const p=new V(),hue=new V()
    for(let j=0;j<radii.length;j++){
      const t=samples[j],s=1-t
      p.copy(a).multiplyScalar(s*s).addScaledVector(b,2*s*t).addScaledVector(c,t*t)
      axis.subVectors(c,b).multiplyScalar(t).addScaledVector(unit.subVectors(b,a),s).normalize()
      hue.lerpVectors(dark,light,t)
      const k=ring(p,axis,side,n,r*radii[j],hue,.83+.18*t)
      if(j)join(previous,k,n)
      previous=k
    }
    close(previous,n,vertex(p.addScaledVector(axis,r*(mode===3?.22:.34)),light,1.03))
  }
  function goniopora(i){
    const stem=[i,i+8,i+15,i+22].map(k=>section(k,7))
    const mid=average(i+40,10),r=mid.distanceTo(point(i+40))
    const d=mid.clone().sub(average(i+30,10)).normalize()
    const left=point(i+40).sub(mid).normalize()
    const disc=pigment(i+40), green=pigment(i+50),shade=pigment(i+70)
    // The stem flares directly into the oral disc. Shared rings remove the
    // open seam between the flower and the end of its supporting column.
    const rows=[...stem,
      [along(mid,d,-r*.28),r*1.08,disc,.86],
      [along(mid,d,-r*.07),r*1.1,disc,.96,.047],
      [along(mid,d,r*.04),r*.95,green,1,.09],
      [along(mid,d,r*.064),r*.57,green,1.04,.086],
      [along(mid,d,r*.081),r*.37,green,.89,.048],
      [along(mid,d,r*.02),r*.257,shade,1.25],
      [along(mid,d,-r*.096),r*.17,shade,.84]]
    const rim=strip(rows,d,left,24)
    close(rim,24,vertex(along(mid,d,-r*.12),shade,.72))
    for(let j=0;j<24;j++){
      const s=i+71+j*8,a=average(s,2),b=point(s+2).lerp(point(s+4),.5)
      const c=average(s+5,2).lerp(point(s+7),.72)
      const width=point(s+4).sub(point(s+2))
      const size=width.length()*.485
      // Recover a control point from the low-detail mid-finger landmark.
      b.multiplyScalar(2).addScaledVector(a,-.5).addScaledVector(c,-.5)
      finger(a,b,c,width.normalize(),size,pigment(s),pigment(s+7),3)
    }
  }
  function leather(i){
    const level=quality[(i-base)/stride]
    const a=section(i,4), b=section(i+5,4)
    const d=b[0].clone().sub(a[0]).normalize(),left=point(i+5).sub(b[0]).normalize()
    const baseTone=a[2],hue=b[2],p=b[0],r=b[1]
    const n=level===2?16:level===1?10:6
    const rows=[a,[a[0].clone().lerp(p,.56),r*1.07,hue,.82],b,
                [along(p,d,r*.24),r*.93,hue,1.03],
                [along(p,d,r*.28),r*.44,baseTone,.88]]
    if(!level)rows.splice(1,1)
    if(level===2){
      rows.splice(1,0,[a[0].clone().lerp(p,.19),r*1.37,baseTone,.88,.04])
      rows.splice(3,0,[a[0].clone().lerp(p,.83),r*1.04,hue,.92,.05])
      rows.push([along(p,d,r*.15),r*.24,baseTone,.58])
    }
    const rim=strip(rows,d,left,n)
    close(rim,n,vertex(along(p,d,r*.06),baseTone,.63))
    for(let j=0;j<8;j++){
      const s=i+10+j*7, root=point(s),tip=point(s+4)
      const mid=point(s+1).lerp(point(s+3),.5)
      const bend=mid.multiplyScalar(2).addScaledVector(root,-.5).addScaledVector(tip,-.5)
      const side=point(s+3).sub(point(s+1))
      const radius=side.length()*.254
      side.normalize()
      bend.addScaledVector(side,radius*.42*Math.sin(.647*s))
      tip.addScaledVector(side,radius*.53*Math.cos(.71*s))
      const light=pigment(s+4)
      finger(root,bend,tip,side,radius,hue,light,level)
      if(!level)continue
      // Paired, gently recurved pinnules. The two sides grow at slightly
      // different angles and end in small rounded tips.
      const foot=new V(),direct=new V(),outward=new V()
      for(const t of (level===2?[.23,.419,.611,.786]:[.36,.69])){
        const h=1-t
        foot.copy(root).multiplyScalar(h*h).addScaledVector(bend,2*t*h).addScaledVector(tip,t*t)
        direct.subVectors(tip,bend).multiplyScalar(t).addScaledVector(unit.subVectors(bend,root),h).normalize()
        for(const sign of [-1,1]){
          const wave=Math.sin(s*.52+sign*5.1+t*6.6)
          outward.copy(side).multiplyScalar(sign).addScaledVector(direct,.46+t*.55+wave*.12).normalize()
          const len=radius*(2.91-t*.77+.21*wave)
          const from=along(foot,outward,radius*(.77-.33*t))
          const via=along(foot,outward,len*.67).addScaledVector(direct,-radius*.23)
          const to=along(foot,outward,len).addScaledVector(direct,radius*.41)
          finger(from,via,to,direct,radius*(.373-.069*t),hue,light,level===2?4:5)
        }
      }
    }
  }
  for(let i=base;i<pos.count;i+=stride)large?goniopora(i):leather(i)
  if(vertices*3>P.length || indices>F.length)throw Error('Coral detail capacity exceeded')
  const out=new T.BufferGeometry()
  out.setAttribute('position',new T.BufferAttribute(P.subarray(0,vertices*3),3))
  out.setAttribute('color',new T.BufferAttribute(C.subarray(0,vertices*3),3,true))
  out.setIndex(new T.BufferAttribute(F.subarray(0,indices),1))
  out.computeVertexNormals()
  out.computeBoundingSphere()
  return out
}
