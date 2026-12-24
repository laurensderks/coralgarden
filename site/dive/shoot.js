/* Generate connected close-up surfaces from the original Blender branch
   centrelines and polyp seats. This pure function also runs in a Web Worker.
   The sampling grid follows the long axis of a shoot. All lengths here are mm. */
function growShoot(shoot,step){
  const rings=shoot.rings, last=rings.length-5
  const start=rings[0],top=rings[last],id=shoot.id
  const sub=(a,b)=>[a[0]-b[0],a[1]-b[1],a[2]-b[2]]
  const plus=(a,b,k)=>[a[0]+k*b[0],a[1]+k*b[1],a[2]+k*b[2]]
  const unit=a=>a.map(x=>x/Math.hypot(...a))
  const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]]
  const dot=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2]
  const ez=unit(sub(top,start)),ex=unit(cross(ez,Math.abs(ez[0])>.9?[0,1,0]:[1,0,0])),ey=cross(ez,ex)
  const local=p=>[dot(ex,p),dot(ey,p),dot(ez,p)]
  const point=p=>local(sub(p,start))
  const centres=rings.slice(0,last+1).map(point)
  const lo=[0,0,0],hi=[0,0,0]
  centres.forEach((p,j)=>{
    for(let i=0;i<3;i++){
      const pad=rings[j][3]*1.19+4.8+3*step
      lo[i]=Math.min(lo[i],p[i]-pad);hi[i]=Math.max(hi[i],p[i]+pad)
    }
  })
  const [nx,ny,nz]=hi.map((x,i)=>Math.ceil((x-lo[i])/step)+1)
  const plane=nx*ny,N=plane*nz
  const field=new Float32Array(N).fill(50),pit=new Uint8Array(N)
  const min=Math.min,max=Math.max,sqrt=Math.sqrt
  const alpha=t=>max(0,min(1,t))
  // Rounded unions between the shoot and tapered side hoods. A second
  // pass carves tilted recesses inside them, preserving a continuous lip.
  function sweep(p,q,r,s,blend,subtract=false,side=null,flatten=0){
    const dir=sub(q,p),inv=1/max(.00001,dot(dir,dir)),dr=s-r
    const pad=max(r,s)+blend+step*3
    const a=p.map((v,i)=>max(0,Math.floor((min(v,q[i])-pad-lo[i])/step)))
    const b=p.map((v,i)=>Math.ceil((max(v,q[i])+pad-lo[i])/step)+1)
    const x1=min(b[0],nx),y1=min(b[1],ny),z1=min(b[2],nz)
    const x0=lo[0]-p[0],y0=lo[1]-p[1],z0=lo[2]-p[2]
    const [vx,vy,vz]=dir, ib=blend>0?.25/blend:0
    for(let k=a[2];k<z1;k++){
      const z=z0+k*step
      for(let j=a[1];j<y1;j++){
        const y=y0+j*step,dotYZ=y*vy+z*vz
        let index=k*plane+j*nx+a[0]
        for(let i=a[0];i<x1;i++,index++){
          const x=x0+i*step,t=max(0,min(1,(x*vx+dotYZ)*inv))
          const dx=x-t*vx,dy=y-t*vy,dz=z-t*vz
          const lateral=side?dx*side[0]+dy*side[1]+dz*side[2]:0
          const d=sqrt(dx*dx+dy*dy+dz*dz+flatten*lateral*lateral)-r-t*dr
          const prev=subtract?-field[index]:field[index]
          if(d>prev+blend)continue
          const h=max(0,blend-Math.abs(d-prev)),f=min(prev,d)-h*h*ib
          if(subtract){
            field[index]=-f
            pit[index]=max(pit[index],min(255,128+Math.round((prev-d)*120/blend)))
          }else field[index]=f
        }
      }
    }
  }
  const tip=centres[last],ax=unit(sub(point(rings[last+1]),tip)),tr=top[3]
  for(let j=0;j<last;j++){
    sweep(centres[j],centres[j+1],rings[j][3]*.93,rings[j+1][3]*.93,0)
  }
  const trunk=field.slice()
  const hollows=[],sin=Math.sin,cos=Math.cos
  // Cut the recess only in the short hood that owns it. In a crowded
  // file a long drill would nick the next cup or leave a tiny tunnel.
  function calice(centre,axis,across,r,size,floor,seed){
    const skew=sin(seed*5.823)*.072
    const mouth=plus(centre,across,r*skew)
    const low=plus(mouth,axis,r*floor),high=plus(mouth,axis,r*(floor+.485))
    hollows.push([low,high,size*r,size*r*1.24,.163*r,true,across,-.23+.13*cos(seed*1.32)])
  }
  for(const cup of shoot.cups){
    const p=point(cup),r=cup[3],seed=cup[10],occupied=cup[11]
    const tangent=local(cup.slice(7,10)),across=local(cup.slice(4,7)),out=cross(across,tangent)
    const at=(u,v,w)=>plus(plus(plus(p,across,r*u),tangent,r*v),out,r*w)
    const twist=sin(34.8*seed)*.21
    const fat=.861+.086*cos(seed*12.3)+.047*sin(seed*.377)
    const rise=.95+sin(seed*11.1)*.21
    const lift=1.00+cos(seed*7.211)*.18
    const centre=occupied?at(0,.39,.77):at(twist,rise,lift)
    // Broader, curved root. The outward lip leads the inner edge slightly.
    const lower=at(-.45*twist,-1.37,-.78),elbow=at(.44*twist,-.18,occupied?.25:.48)
    sweep(lower,elbow,r*1.42,r*1.024,r*.72)
    sweep(elbow,centre,r*.99,r*fat,r*.47,false,across,.07+.06*sin(seed*2.3))
    const angle=.29+sin(seed*13.86)*.182
    const axis=unit(plus(plus(tangent,out,angle),across,twist*.54))
    const inner=occupied?.43:.326+.065*sin(seed*13.93)
    calice(centre,axis,across,r,inner,occupied?.218:fat-.104+.054*cos(seed*.97),seed)
  }
  // Additional small, developing cups in open gaps. Their axes are based
  // on the branch frame. Never cover a measured polyp or grow into its seat.
  const seats=shoot.cups.map(c=>point(c).concat(c[3]))
  function bud(base,up,angle,radius,r,lift){
    const u=unit(cross(up,Math.abs(up[0])>.9?[0,1,0]:[1,0,0])),v=cross(up,u)
    const out=plus(u.map(x=>x*cos(angle)),v,sin(angle))
    const seat=plus(base,out,radius)
    for(const old of seats){
      const d=sub(old,seat)
      if(dot(d,d)<(1.0*(old[3]+r))**2)return
    }
    seats.push([...seat,r])
    const p=plus(plus(seat,out,r*lift),up,.56*r)
    const axis=unit(plus(up,out,.28))
    sweep(plus(plus(seat,out,-r*.59),up,-1.46*r),p,r*1.37,r*.93,r*.63)
    calice(p,axis,cross(out,up),r,.307,.824,angle*11.)
  }
  const number=Math.round(3.6*tr)
  for(let h=0;h<number;h++){
    const a=6.283185*h/number+id*.71
    bud(plus(tip,ax,-.43+.21*sin(4.3*a)),ax,a,tr*.914,.74+.092*cos(a*3.8+id),.91)
  }
  for(let j=last-1;j>0;j--){
    const axis=unit(sub(centres[j+1],centres[j]))
    for(let i=0;i<16;i++){
      const a=2.399963*i+j*.733
      const r=.746+.136*sin(3.34*i+5.12*j+id)
      bud(plus(centres[j],axis,(i%2?1.45:-.53)+.44*sin(i)),axis,a,rings[j][3]*.979,r,1.166)
    }
  }
  for(const h of hollows){
    const [x,y,z]=h[1].map((v,i)=>Math.round((v-lo[i])/step))
    if(field[x+nx*y+plane*z]>-.025)sweep(...h)
  }
  sweep(plus(tip,ax,tr*.877),plus(tip,ax,tr*1.67),.271*tr,.407*tr,.16*tr,true)
  const positions=[],pigment=[],shade=[],indices=[],normals=[],cell=new Uint32Array(N)
  const from=[0,2,4,6,0,1,4,5,0,1,2,3],to=[1,3,5,7,2,3,6,7,4,5,6,7]
  const offsets=[0,1,nx,nx+1,plane,plane+1,plane+nx,plane+nx+1]
  const values=new Float32Array(8)
  function quad(index,u,v,inside){
    const a=cell[index],b=cell[index-u],c=cell[index-u-v],d=cell[index-v]
    if(inside)indices.push(a,b,c,a,c,d)
    else indices.push(a,c,b,a,d,c)
  }
  const tone=.856+.117*cos(id*12.641),band=10.4+2.65*cos(id*13.11)
  for(let k=1;k<nz-2;k++)for(let j=1;j<ny-2;j++){
    let m=k*plane+j*nx+1
    for(let i=1;i<nx-2;i++,m++){
      const first=field[m]
      if(first>step*2.25||first< -step*2.25)continue
      let mask=0
      for(let h=0;h<8;h++){
        const d=values[h]=field[m+offsets[h]]
        if(d<0)mask|=1<<h
      }
      if(!mask||mask===255)continue
      let x=0,y=0,z=0,count=0
      for(let h=0;h<12;h++){
        const a=from[h],b=to[h],s=values[a],t=values[b]
        if((s<0)===(t<0))continue
        const f=s/(s-t)
        x+=h<4?f:(a&1);y+=h>=4&&h<8?f:((a>>1)&1);z+=h>=8?f:(a>>2)
        count++
      }
      x/=count;y/=count;z/=count
      let dx=0,dy=0,dz=0,raised=0,dent=0
      for(let h=0;h<8;h++){
        const w=(h&1?x:1-x)*(h&2?y:1-y)*(h&4?z:1-z),index=m+offsets[h]
        dx+=w*(field[index+1]-field[index-1])
        dy+=w*(field[index+nx]-field[index-nx])
        dz+=w*(field[index+plane]-field[index-plane])
        raised+=trunk[index]*w;dent+=pit[index]*w
      }
      const len=1/max(.000001,sqrt(dx*dx+dy*dy+dz*dz))
      const X=lo[0]+(i+x)*step,Y=lo[1]+(j+y)*step,Z=lo[2]+(k+z)*step
      // A probe along the normal is unobstructed if the distance to the
      // neighbouring surface increases at the same rate. Ridges shield
      // the living tissue in hollows, even when a branch is out of view.
      let obscured=0
      const ax=i+x,ay=j+y,az=k+z
      for(let sample=0;sample<4;sample++){
        const reach=.45*(1<<sample),dist=len*reach/step
        const gx=ax+dx*dist,gy=ay+dy*dist,gz=az+dz*dist
        const u=Math.floor(gx),v=Math.floor(gy),w=Math.floor(gz)
        if(u<0||u>=nx-1||v<0||v>=ny-1||w<0||w>=nz-1)continue
        const base=u+nx*v+plane*w,fx=gx-u,fy=gy-v,fz=gz-w
        let probe=0
        for(let h=0;h<8;h++)
          probe+=min(reach*1.15,field[base+offsets[h]])*(h&1?fx:1-fx)*(h&2?fy:1-fy)*(h&4?fz:1-fz)
        obscured+=alpha(1.-probe/reach)*(.18+sample*.042)
      }
      shade.push(1.-obscured)
      const rim=alpha((raised+.06)/1.84)
      const w=alpha((Z-tip[2]+band+.79*sin(X*.9+Y*.68)+1.57*rim)/band)
      pigment.push(w*w*(3-2*w)*tone,rim,dent/255)
      cell[m]=positions.length/3
      const ripples=.019*sin(3.1*X+Y*2.9)*cos(3.24*Z-1.9*X)+.031*sin(.85*X-Y*1.37+Z*1.41)
      for(let axis=0;axis<3;axis++){
        const n=(dx*ex[axis]+dy*ey[axis]+dz*ez[axis])*len
        positions.push(.001*(start[axis]+ex[axis]*X+ey[axis]*Y+ez[axis]*Z+n*ripples))
        normals.push(n)
      }
      const inside=first<0
      if(inside!==(values[1]<0))quad(m,nx,plane,inside)
      if(inside!==(values[2]<0))quad(m,plane,1,inside)
      if(inside!==(values[4]<0))quad(m,1,nx,inside)
    }
  }
  return {id,shade:new Float32Array(shade),position:new Float32Array(positions),normal:new Float32Array(normals),
          color:new Float32Array(pigment),index:new Uint32Array(indices)}
}
