/* Recover cup ownership from the measured Blender rings. All lengths below
   are local millimetres. The scene transform belongs to the final surface. */
(() => {
  'use strict'
  function unpack(src,Type) {
    const s=atob(src), b=new Uint8Array(s.length)
    for(let i=0;i<s.length;i++)b[i]=s.charCodeAt(i)
    return new Type(b.buffer)
  }
  function cross(a,b) {
    return [a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]]
  }
  function unit(v) {
    const s=1/Math.sqrt(v[0]**2+v[1]**2+v[2]**2)
    return [v[0]*s,v[1]*s,v[2]*s]
  }
  function decodeSweeps(data,apical,bins,shoots) {
    const src=unpack(data.positions,Uint16Array), n=data.sides
    const ct=[],st=[],p=new Float64Array(3*n)
    for(let i=0;i<n;i++) {
      ct.push(Math.cos(i*2*Math.PI/n))
      st.push(Math.sin(i*2*Math.PI/n))
    }
    let start=0
    for(let id=0;id<data.lengths.length;id++) {
      const rows=data.lengths[id], rings=[]
      const shoot=apical ? {id,rings,cups:[]} : null
      if(apical)shoots.push(shoot)
      for(let j=0;j<rows;j++) {
        const c=[0,0,0], a=[0,0,0], b=[0,0,0]
        for(let i=0;i<n;i++)for(let k=0;k<3;k++){
          const q=1000*(data.lo[k]+src[start++]*data.step[k])
          p[3*i+k]=q
          c[k]+=q/n
          a[k]+=q*ct[i]
          b[k]+=q*st[i]
        }
        // Each spoke has a different length, but their angles are uniform.
        // First harmonics give the plane normal. B + normal cross A cancels
        // the elliptical distortion, recovering the second basis vector.
        const axis=unit(cross(a,b)), t=cross(axis,a)
        const v=unit([b[0]+t[0],b[1]+t[1],b[2]+t[2]]), u=cross(v,axis)
        // Solve for the intersection of all spoke lines in this plane.
        let du=0,dv=0
        for(let i=0;i<n;i++) {
          let residual=0
          for(let k=0;k<3;k++)residual+=(p[3*i+k]-c[k])*(v[k]*ct[i]-u[k]*st[i])
          du-=residual*st[i]
          dv+=residual*ct[i]
        }
        for(let k=0;k<3;k++)c[k]+=2*(du*u[k]+dv*v[k])/n
        let radius=0
        for(let i=0;i<n;i++)radius+=Math.sqrt((p[3*i]-c[0])**2+(p[3*i+1]-c[1])**2+(p[3*i+2]-c[2])**2)
        c.push(radius/n)
        rings.push(c)
        // No radial cups are generated on either end ring or on the four
        // extra rings of the apical cavity. Include basal bodies in the fit.
        if(!j||j>=rows-(apical?5:1)||c[2]<26.99)continue
        const key=Math.floor(axis[0]*100)+256*Math.floor(axis[1]*100)
        let list=bins.get(key)
        if(!list)bins.set(key,list=[])
        list.push({shoot,c,axis,stride:apical?3.8:rings[0][3]>15.5?6.7:5.7})
      }
    }
  }

  let cache
  window.coralLayout=function coralLayout() {
    if(cache)return cache
    const bins=new Map(), shoots=[]
    window.reefSweeps.forEach((data,i)=>decodeSweeps(data,i===1,bins,shoots))
    const pack=window.cupStudy, src=unpack(pack.axes,Int16Array)
    const units=pack.units.map((v,k)=>v*(k<4?1000:1)/32767)
    const owners=new Int16Array(src.length/10).fill(-1)
    const polypData=window.reefAssets?.polyps?.xyz
    const polyps=polypData ? unpack(polypData,Float32Array) : new Float32Array()
    let next=0
    for(let index=0;index<owners.length;index++) {
      const i=index*10, px=src[i]*units[0], py=src[i+1]*units[1], pz=src[i+2]*units[2], r=src[i+3]*units[3]
      const x=unit([src[i+4]*units[4],src[i+5]*units[5],src[i+6]*units[6]])
      const z=unit(cross(x,[src[i+7]*units[7],src[i+8]*units[8],src[i+9]*units[9]]))
      const y=cross(z,x)
      const key=Math.floor(y[0]*100)+256*Math.floor(y[1]*100)
      let owner=null
      // The cup shares its generating ring's tangent. Its centre lies along
      // the outward normal, with up to 0.43 row spacings of axial stagger.
      for(let row=-256;row<=256;row+=256)for(let col=-1;col<=1;col++) {
        const list=bins.get(key+row+col)
        if(!list)continue
        for(const item of list) {
          const {axis,c,stride}=item
          const tilt=(axis[0]-y[0])**2+(axis[1]-y[1])**2+(axis[2]-y[2])**2
          if(tilt>.002**2)continue
          const dx=px-c[0],dy=py-c[1],dz=pz-c[2]
          const along=dx*y[0]+dy*y[1]+dz*y[2]
          if(Math.abs(along)>.43*stride+.015)continue
          const across=dx*x[0]+dy*x[1]+dz*x[2]
          if(Math.abs(across)>.014)continue
          const radial=(dx*z[0]+dy*z[1]+dz*z[2])/c[3]-.972
          if(Math.abs(radial)>.36)continue
          if(owner)throw Error('Ambiguous Blender cup '+index)
          owner=item
        }
      }
      if(!owner)throw Error('Unmatched Blender cup '+index)
      // Both exports follow Blender creation order. Each exposed fringe is
      // rooted at the floor of its cup, 0.77 r out and 0.36 r up the shoot.
      let occupied=0
      if(next<polyps.length) {
        const dx=px+r*(.77*z[0]+.36*y[0])-1000*polyps[next]
        const dy=py+r*(.77*z[1]+.36*y[1])-1000*polyps[next+1]
        const dz=pz+r*(.77*z[2]+.36*y[2])-1000*polyps[next+2]
        if(dx*dx+dy*dy+dz*dz<.015**2){occupied=1;next+=39}
      }
      if(owner.shoot) {
        owners[index]=owner.shoot.id
        owner.shoot.cups.push([px,py,pz,r,x[0],x[1],x[2],y[0],y[1],y[2],index,occupied])
      }
    }
    if(next!==polyps.length)throw Error('Unmatched Blender polyp '+next/39)
    return cache={shoots,owners}
  }
})()
