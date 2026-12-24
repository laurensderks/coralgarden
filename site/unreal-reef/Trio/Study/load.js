// One transport for both the classroom dive and the isolated study.
// Data for a new subject is requested only on demand. Local file URLs use JS wrappers.
(function(){
 const base=new URL('.',document.currentScript.src), T=THREE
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
    if(meta.id!=='01'){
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
     const r=await fetch(url('data/'+id+'.mesh'),{signal})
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
    script.src=url('data/'+id+'.js')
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
