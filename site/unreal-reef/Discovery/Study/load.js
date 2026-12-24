// One transport for both the classroom dive and the isolated study.
// Data for a new subject is requested only on demand. Local file URLs use JS wrappers.
(function(){
 const base=new URL('.',document.currentScript.src), T=THREE
 const locate=(id,file)=>['01','02','07'].includes(id.slice(0,2))?new URL('../../Trio/Study/data/'+file,base).href:url('data/'+file)
 const wait=new Map(),url=name=>new URL(name,base).href
 window.detailBytes=(id,data)=>{const accept=wait.get(id); if(accept){wait.delete(id);accept(data)}}
 function workerMain(){
  self.onmessage=async({data:{source,meta}})=>{
   try{
    await MeshoptDecoder.ready
    const t=performance.now()
    const src=typeof source==='string'?(Uint8Array.fromBase64?Uint8Array.fromBase64(source):Uint8Array.from(atob(source),x=>x.charCodeAt(0))):new Uint8Array(source)
    let offset=0
    const [bytes,light,idx]=meta.chunks.map(({n,stride,bytes,mode})=>{
      const decoded=new Uint8Array(n*stride)
      MeshoptDecoder.decodeGltfBuffer(decoded,n,stride,src.subarray(offset,offset+bytes),mode)
      offset+=bytes;return decoded
    })
    if(offset!==src.length)throw Error('Incomplete model')
    const v=new DataView(bytes.buffer),N=meta.vertices,p=new Float32Array(3*N),n=new Int16Array(3*N),c=new Uint8Array(4*N)
    for(let i=0;i<N;i++){
      for(let j=0;j<3;j++){
        p[i*3+j]=meta.low[j]+v.getUint16(i*16+j*2,true)/65535*meta.extent[j]
        n[i*3+j]=v.getInt16(i*16+6+j*2,true)
      }
      for(let j=0;j<4;j++)c[4*i+j]=bytes[i*16+12+j]
    }
    const indices=new Uint32Array(idx.buffer)
    let fish,transfers=[p.buffer,n.buffer,c.buffer,light.buffer,idx.buffer]
    if(['02','03','07','09','10','14','18','19','26','27','28'].includes(meta.id)){
      const film=new Float32Array(N),color=new Uint8Array(3*N)
      let nr=0
      for(let j=0;j<N;j++){film[j]=c[4*j+3]/255;for(let k=0;k<3;k++)color[j*3+k]=c[j*4+k]}
      for(let j=0;j<indices.length;j+=3)if(film[indices[j]]<.998)nr+=3
      const fins=new Uint32Array(nr),skin=new Uint32Array(indices.length-nr)
      for(let j=0,f=0,b=0;j<indices.length;j+=3){
        let web=film[indices[j]]<.998
        for(let k=0;k<3;k++)if(web)fins[f++]=indices[j+k];else skin[b++]=indices[j+k]
      }
      fish={color,film,fins,skin}
      if(meta.id==='03'){
        // Preserve all seven rule-driven puller controls when inspecting one
        // school member. Construct relative offsets once, away from the UI.
        const channels=Array.from({length:7},()=>new Float32Array(p.length))
        const rgba=new Uint8Array(4*N),region=new Uint8Array(N)
        const smooth=(a,b,x)=>{const s=Math.max(0,Math.min(1,(x-a)/(b-a)));return s*s*(3-2*s)}
        for(let j=0;j<N;j++){
          const k=3*j,L=meta.extent[0],x=p[k]/L,y=p[k+1]/L,z=p[k+2]/L
          const tail=(1-smooth(-.53,.09,x)),a=tail*tail*.108*L
          channels[0][k+1]=a*Math.sin(5.2*x)
          channels[1][k+1]=a*Math.cos(5.2*x)
          channels[6][k+1]=tail*tail*.132*L
          const skin=film[j]>.998,h=Math.sign(y)
          const paddle=skin?0:smooth(.056,.119,Math.abs(y))*smooth(-.21,-.075,x)*(1-smooth(.15,.24,x))
          channels[2][k+1]=h*.0068*L*smooth(.052,.095,Math.abs(y))*smooth(.08,.18,x)*(1-smooth(.22,.30,x))
          channels[3][k+1]=h*L*.023*paddle
          channels[4][k]=L*.012*paddle
          channels[4][k+2]=L*.014*paddle
          channels[5][k+2]=-.021*L*smooth(.392,.488,x)*(1-smooth(-.028,.002,z))
          const eye=((x-.4095)/.035)**2+((z-.0247)/.034)**2<1.26
          region[j]=eye?3:1
          for(let d=0;d<3;d++)rgba[4*j+d]=Math.round(255*(c[4*j+d]/255)**2.15)
          rgba[4*j+3]=film[j]>.998?255:Math.round(255*Math.max(.26,film[j]))
        }
        Object.assign(fish,{channels,rgba,region})
        transfers.push(...channels.map(a=>a.buffer),rgba.buffer,region.buffer)
      }
      transfers.push(color.buffer,film.buffer,fins.buffer,skin.buffer)
    }
    self.postMessage({p,n,c,light,idx:indices,fish,decode:performance.now()-t},transfers)
   }catch(e){self.postMessage({error:e.message})}
  }
 }
 function unpack(source,meta,signal){
   return new Promise((resolve,reject)=>{
     const u=URL.createObjectURL(new Blob([decoderSource,'\n('+workerMain.toString()+')()'],{type:'application/javascript'}))
     const w=new Worker(u);URL.revokeObjectURL(u)
     function done(e,result){w.terminate();signal.removeEventListener('abort',cancel);e?reject(e):resolve(result)}
     function cancel(){done(new DOMException('Cancelled','AbortError'))}
     signal.addEventListener('abort',cancel,{once:true})
     w.onmessage=({data})=>done(data.error?new Error(data.error):null,data)
     w.onerror=e=>done(new Error(e.message))
     w.postMessage({source,meta},typeof source==='string'?[]:[source])
   })
 }
 async function read(id,signal){
   if(location.protocol!=='file:'){
     const r=await fetch(locate(id,id+'.mesh'),{signal})
     if(!r.ok)throw Error('Missing mesh '+id)
     return r.arrayBuffer()
   }
   const parts=window.reefMasters[id].offline
   if(!parts)return readPart(id,signal)
   const bytes=new Uint8Array(window.reefMasters[id].compressed)
   let offset=0
   for (const name of parts){
     signal.throwIfAborted()
     const src=await readPart(name,signal)
     const data=Uint8Array.fromBase64?Uint8Array.fromBase64(src):Uint8Array.from(atob(src),c=>c.charCodeAt(0))
     bytes.set(data,offset);offset+=data.byteLength
   }
   if(offset!==bytes.length)throw Error('Incomplete offline file')
   return bytes.buffer
 }
 function readPart(id,signal){
   return new Promise((resolve,reject)=>{
    const script=document.createElement('script')
    function finish(err,result){wait.delete(id);signal.removeEventListener('abort',cancel);script.remove();err?reject(err):resolve(result)}
    function cancel(){finish(new DOMException('Cancelled','AbortError'))}
    wait.set(id,v=>finish(null,v))
    signal.addEventListener('abort',cancel,{once:true})
    script.onerror=()=>finish(new Error('Missing local geometry '+id))
    script.src=locate(id,id+'.js')
    document.head.appendChild(script)
   })
 }
 window.getReefDetail=async(id,signal)=>{
   const meta=window.reefMasters[id],source=await read(id,signal)
   signal.throwIfAborted()
   const a=await unpack(source,meta,signal)
   const g=new T.BufferGeometry()
   g.setAttribute('position',new T.BufferAttribute(a.p,3))
   g.setAttribute('normal',new T.BufferAttribute(a.n,3,true))
   g.setAttribute('pigment',new T.BufferAttribute(a.c,4,true))
   g.setAttribute('illum',new T.BufferAttribute(a.light,4,true))
   g.setIndex(new T.BufferAttribute(a.idx,1))
   const bounds=new T.Vector3().fromArray(meta.extent)
   g.boundingSphere=new T.Sphere(new T.Vector3().fromArray(meta.low).addScaledVector(bounds,.5),.5*bounds.length()+.003)
   return {g,meta,fish:a.fish,decode:a.decode}
 }
})()
