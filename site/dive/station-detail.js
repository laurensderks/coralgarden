/* Extra geometry is derived from the local Blender mesh only when it is needed.
   The original buffers remain available to the automatic quality controller. */
;(function(){
 const T=THREE
 function smooth(g){
   const p=g.attributes.position.array,c=g.attributes.color.array,f=g.index.array
   const vertices=p.length/3, out=new Uint32Array(f.length*4)
   const xyz=new Float32Array(p.length+6*f.length),tone=new Uint8Array(xyz.length)
   const sums=new Float32Array(p.length),valence=new Int16Array(vertices),seen=new Map()
   let n=vertices,j=0
   function edge(a,b){
     const key=a<b?a*vertices+b:b*vertices+a
     let k=seen.get(key)
     if(k!==undefined)return k
     k=n++
     seen.set(key,k)
     valence[a]++;valence[b]++
     for(let t=0;t<3;t++){
       const u=3*a+t,v=3*b+t
       xyz[k*3+t]=(p[u]+p[v])*.5
       tone[k*3+t]=(c[u]+c[v])*.5
       sums[u]+=p[v];sums[v]+=p[u]
     }
     return k
   }
   for(let i=0;i<f.length;i+=3){
     const a=f[i],b=f[i+1],c=f[i+2],ab=edge(a,b),bc=edge(b,c),ca=edge(c,a)
     out[j++]=a;out[j++]=ab;out[j++]=ca
     out[j++]=b;out[j++]=bc;out[j++]=ab
     out[j++]=c;out[j++]=ca;out[j++]=bc
     out[j++]=ab;out[j++]=bc;out[j++]=ca
   }
   for(let i=0;i<p.length;i++){
     const m=valence[Math.floor(i/3)]||1
     xyz[i]=.71*p[i]+.29*sums[i]/m
     tone[i]=c[i]
   }
   const geo=new T.BufferGeometry()
   geo.setAttribute('position',new T.BufferAttribute(xyz.slice(0,3*n),3))
   geo.setAttribute('color',new T.BufferAttribute(tone.slice(0,3*n),3,true))
   geo.setIndex(new T.BufferAttribute(out,1))
   geo.computeVertexNormals()
   return geo
 }
 // Flesh out each four-point tentacle from the roots and curved middle of
 // the distant mesh. Keep attachment coordinates so both use the same motion.
 function roundArms(g){
   const {position:p,anchor:a}=g.attributes
   const pos=[],idx=[],attach=[],pig=[]
   const v=()=>new T.Vector3(),q=v(),root=v(),end=v(),mid=v(),side=v(),d=v(),k=v(),tip=v()
   for(let i=0;i<p.count;i+=4){
     root.fromBufferAttribute(p,i)
     end.fromBufferAttribute(p,i+3)
     mid.fromBufferAttribute(p,i+1)
     side.fromBufferAttribute(p,i+2).sub(mid)
     mid.addScaledVector(side,.5)
     const r=side.length()*.52
     side.normalize()
     d.subVectors(end,root).normalize()
     k.crossVectors(side,d).normalize()
     const first=pos.length/3
     for(const [t,w] of [[0,.68],[.56,1.08],[.91,.81],[.986,.43],[1,.015]]){
       tip.lerpVectors(root,end,t).addScaledVector(k,.81*r*Math.sin(t*Math.PI))
       for(let j=0;j<5;j++){
         const theta=2*Math.PI*j/5
         q.copy(tip).addScaledVector(side,r*w*Math.cos(theta)).addScaledVector(k,r*w*Math.sin(theta))
         pos.push(q.x,q.y,q.z)
         attach.push(a.getX(i),a.getY(i),a.getZ(i),t)
         const light=.78+.15*Math.cos(theta)+.07*Math.sin(theta)
         pig.push(light*(.38+.56*t),light*(.23+.61*t),light*(.16+.62*t))
         if(t){
           const b=pos.length/3-1,o=b+(j===4?-4:1)
           idx.push(b-5,o-5,b,b,o-5,o)
         }
       }
     }
   }
   const geo=new T.BufferGeometry()
   for(const [key,data,num] of [['position',pos,3],['anchor',attach,4],['color',pig,3]])geo.setAttribute(key,new T.Float32BufferAttribute(data,num))
   geo.setIndex(idx)
   return geo
 }
 const entries=new Map()
 const ray=new T.Raycaster()
 function nearestPatch(m,camera){
   const centre=m.userData.focus
   const from=camera.position.clone()
   // Use the standard inspection direction while the camera is travelling to
   // the colony, then allow a manual orbit to select another patch.
   if(from.distanceTo(centre)>m.userData.size*2.1){
     from.copy(centre).add(new T.Vector3(0,-.54,.267))
   }
   ray.set(from,centre.clone().sub(from).normalize())
   const hit=ray.intersectObject(m,false)[0]
   return m.worldToLocal(hit ? hit.point : centre.clone())
 }
 function detailed(m,active,builder){
    let e=entries.get(m)
    if(active&&!e){
      const high=builder(m.geometry)
      e={high,base:m.geometry}
      entries.set(m,e)
    }
    if(e)m.geometry=active?e.high:e.base
 }
 window.studyDetail=function(garden,camera,level,observing){
   for(const id of ['11','12','16','17']){
     const m=garden.sites[id]
     if(!m||m.userData.inspectionDetail||m.geometry.attributes.pigment)continue
     const edge=m.userData.size*camera.zoom/camera.position.distanceTo(m.userData.focus)
     // Model 12 streams its own full geometry. Avoid building a temporary
     // subdivision for it or the adjacent table during the macro zoom.
     const active=level>0&&!(observing==='12'&&+id<13)&&(observing===id||edge>1.35)
     if(+id<13){
        detailed(m,active,smooth)
        if(m.children.length)detailed(m.children[0],active,roundArms)
     }else if(window.crownDetail){
        detailed(m,active,g=>{
          const patch=nearestPatch(m,camera)
          m.userData.detailCentre=patch
          return window.crownDetail(id,g,patch)
        })
        if(active&&id==='17'&&edge>1.45&&m.userData.detailCentre){
          const view=camera.position.clone().sub(m.userData.focus).normalize()
          const old=m.userData.detailBearing
          if(!old||old.dot(view)<.96){
            m.userData.detailBearing=view
            m.userData.readyAt=performance.now()+260
          }else if(m.userData.readyAt&&performance.now()>m.userData.readyAt){
            m.userData.readyAt=0
            const c=nearestPatch(m,camera)
            if(c.distanceTo(m.userData.detailCentre)>.04){
              const e=entries.get(m)
              const next=window.crownDetail(id,e.base,c)
              if(e.high!==e.base)e.high.dispose()
              m.userData.detailCentre=c
              m.geometry=e.high=next
            }
          }
        }
     }
   }
 }
})()
