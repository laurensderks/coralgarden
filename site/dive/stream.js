/* The first view uses complete, lighter versions of the garden models.
   No fetch is needed to start swimming or to pick a fish. */
window.reefStream=(()=>{
 const query=new URLSearchParams(location.search)
 const tour=query.has('garden')&&!query.has('watch')&&!query.has('night')
 const jobs=new Map()
 let opened=false,age=0,subject=query.get('watch'),busy=0
 // Wait for an actual reef frame before competing with the opening assets.
 // These three large rigs start on the far side of their swimming routes.
 const delay={'48':8,'56':9,'50':14,'40-far':3.2}
 let revealing=tour,visibility=1,range=Infinity
 function finish(){revealing=false}
 const canvas=document.getElementById('ocean')
 for(const type of ['pointerdown','wheel'])canvas.addEventListener(type,finish,{once:true,passive:true})
 function wanted(id){
   return id.split('-')[0]===subject||subject==='56'&&id==='48'
 }
 function start(job){
   jobs.delete(job.id)
   busy++
   job.load().then(job.resolve,job.reject).finally(()=>busy--)
 }
 function pump(){
   for(const job of jobs.values())if(wanted(job.id))start(job)
   if(!opened||busy||document.hidden)return
   let best
   for(const job of jobs.values())if(age>=job.at&&(!best||job.at<best.at))best=job
   if(best)start(best)
 }
 function animal(id,load){
   if(!(id in delay))return load()
   return new Promise((resolve,reject)=>{
     jobs.set(id,{id,load,resolve,reject,at:tour?delay[id]:0})
     pump()
   })
 }
 function advance(dt,id,opening,sight,clear,frameTime){
   subject=id
   if(!opened)opened=!document.getElementById('world').inert
   if(opened)age+=dt
   if(!opening||id||clear||age>=17)finish()
   // Keep the nearest ledge and grazers in clear water. The back of the
   // garden gradually returns to the normal directional scattering curve.
   // A jump to a station, a study lens or night lighting needs clear optics
   // on that same frame. Manual swimming eases the last bit of haze away.
   if(!revealing)visibility=(!age||id||clear)?0:Math.max(0,visibility-frameTime*2.8)
   const t=Math.min(1,Math.max(0,(age-1.5)/15.5)),s=t*t*(3-2*t)
   const near=1.93+2.4*s,far=3.06+2.7*s
   sight.set(near*near,far*far,visibility*(1-s))
   range=visibility===1?far:Infinity
   pump()
 }
 // Classic scripts also work when the teacher opens the project from disk.
 function fetchModel(id){
   return new Promise((resolve,reject)=>{
     const script=document.createElement('script')
     script.src='dive/swim/'+id+'.js'
     script.reefModel=resolve
     script.onload=script.onerror=()=>{
       script.remove();delete script.reefModel
       reject(Error('Missing garden model '+id))
     }
     document.head.appendChild(script)
   })
 }
 function habitat(T,live,base,unpack){
   const actors=live.filter(({id})=>window.reefMeshes[id].stream)
   const frustum=new T.Frustum(),matrix=new T.Matrix4(),sphere=new T.Sphere()
   const cache=new Map(),retry=new Map()
   let pending,urgent,tick=0,nextPrefetch=.4
   function request(id,priority){
     if(pending===id||urgent===id||retry.get(id)>performance.now())return
     if(priority?urgent:pending||urgent)return
     if(priority)urgent=id
     else pending=id
     fetchModel(id).then(data=>{
       const g=unpack(id,data)
       const bytes=g.index.array.byteLength+(g.userData.membrane?.index.array.byteLength||0)+
         Object.values(g.attributes).reduce((total,a)=>total+a.array.byteLength,0)
       cache.set(id,{g,bytes,used:tick})
     }).catch(error=>{
       retry.set(id,performance.now()+20000)
       console.warn('Keeping the opening model',id,error)
     }).finally(()=>{if(priority)urgent=null;else pending=null})
   }
   return (camera,level,focus)=>{
     if(!opened&&!focus)return
     tick++
     frustum.setFromProjectionMatrix(matrix.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse))
     const focal=innerHeight*.5*camera.projectionMatrix.elements[5]
     let next,score=0
     for(const a of actors){
       const {id,m,fish}=a,d=m.userData
       if(d.inspectionDetail)continue // The original study mesh always wins.
       const entry=cache.get(id),chosen=focus===m
       sphere.center.copy(fish?m.position:d.focus)
       sphere.radius=d.size*.7
       const dist=Math.max(.01,camera.position.distanceTo(sphere.center))
       const inView=frustum.intersectsSphere(sphere)
       const px=focal*d.size/dist
       // Prefetch just ahead of a swimmer. A wide view keeps lightweight
       // geometry even while another instance is under close observation.
       const threshold=(fish?105:260)*[1.45,1,.82][level]
       const use=chosen||inView&&(px>threshold*(a.near?.73:1)||dist<.52)
       a.near=use
       const g=use&&entry?entry.g:base[id]
       if(use&&entry)entry.used=tick
       if(m.geometry!==g){
         m.geometry=g
         d.refreshFringe?.()
         if(g.userData.membrane)m.children[0].geometry=g.userData.membrane
       }
       if(entry||retry.get(id)>performance.now())continue
       if(chosen){request(id,true);continue}
       if(!inView||dist-sphere.radius>range+.24||dist>Math.max(1.1,d.size*4.5)&&px<threshold*.85)continue
       const weight=(use?10:0)+1/dist+Math.min(2,px/threshold)
       if(weight>score){score=weight;next=id}
     }
     if(next&&!pending&&!urgent&&!document.hidden&&(!revealing||age>=nextPrefetch)){
       request(next,false)
       nextPrefetch=age+.45
     }
     let bytes=0
     for(const item of cache.values())bytes+=item.bytes
     const budget=[16,26,40][level]*1048576
     if(bytes>budget)for(const [id,item] of [...cache].sort((a,b)=>a[1].used-b[1].used)){
       if(item.used===tick)continue
       cache.delete(id)
       item.g.userData.membrane?.dispose()
       item.g.dispose()
       bytes-=item.bytes
       if(bytes<=budget)break
     }
   }
 }
 return {tour,animal,advance,finish,habitat,get revealing(){return revealing}}
})()
