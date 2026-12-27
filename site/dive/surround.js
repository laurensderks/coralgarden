/* Outer shelves of the 5 × 4 metre dive. Reuse the original Blender garden's
   rock islands, colony growth axes, pigments and material instances. */
(function () {
  'use strict';
  const background=typeof importScripts==='function'&&typeof document==='undefined';
  if(background){
    self.window=self;
    importScripts('three.js','fork-data.js');
  }
  const T = window.THREE, V = T.Vector3;

  function geometry(p, n, c, uv, tri) {
    const g = new T.BufferGeometry();
    for (const [key, a, size] of [['position',p,3], ['normal',n,3], ['color',c,3], ['uv',uv,2]])
      g.setAttribute(key, new T.Float32BufferAttribute(a, size));
    g.setIndex(tri);
    g.computeBoundingBox();
    g.computeBoundingSphere();
    return g;
  }

  // Use the original Blender growth axes and ring radii on every satellite
  // colony. Rebuild the missing terminal cavities and add radial corallites
  // along the same axes. Every instance of a form shares its vertex buffers.
  function livingColony(source,seed,form) {
    const a=source.attributes,idx=source.index.array,stems=[],seats=[];
    const rand=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
    const tau=Math.PI*2, S=T.MathUtils.smoothstep;
    for(let i=0;i<idx.length;){
      const base=idx[i],stride=idx[i+2]-base-1,tip=stride===6||stride===9;
      let rows=1;
      if(stride<3)throw Error('Invalid branching coral ring');
      while(idx[i+2]-idx[i]-1===stride){rows++;i+=6*(stride-1)}
      i+=3*(stride-3);
      const last=rows-1-(tip?stride===9?3:1:0),nodes=[],radii=[];
      for(let r=0;r<=last;r++){
        // Fit the centre despite uneven spacing of the sampled spokes.
        const ring=[],centre=new V(),unit=new V();
        for(let j=0;j<stride-1;j++){
          const v=new V().fromBufferAttribute(a.position,base+r*stride+j);
          ring.push(v);centre.add(v);
        }
        centre.divideScalar(ring.length);
        for(let k=0;k<3;k++){
          const bias=new V(),rad=ring.reduce((s,v)=>s+v.distanceTo(centre),0)/ring.length;
          for(const v of ring)bias.addScaledVector(unit.subVectors(v,centre).normalize(),v.distanceTo(centre)-rad);
          centre.addScaledVector(bias,1.8/ring.length);
        }
        nodes.push(centre);
        radii.push(ring.reduce((s,v)=>s+v.distanceTo(centre),0)/ring.length);
      }
      const line=new T.CatmullRomCurve3(nodes),length=line.getLength();
      const tint=.65+rand()*.35,phase=rand()*tau;
      const radius=t=>{
        const k=t*last,j=Math.min(last-1,Math.floor(k));
        return (radii[j]+(radii[j+1]-radii[j])*(k-j))*(tip?1.03:1.04);
      };
      const stem={line,radius,tip,phase,tint,length};
      stems.push(stem);
      if(!tip)continue;
      const count=Math.max(6,Math.round(length/.00148));
      for(let j=0;j<count;j++){
        const t=.15+.838*(j+.18*rand())/count;
        if(t<.55&&rand()<.29)continue;
        seats.push({stem,t,angle:phase+2.39996*j+.28*(rand()-.5),
          span:(.00117+.00058*rand())*(1-.25*t),reach:.00132+.00151*rand(),tone:.85+.22*rand()});
      }
    }
    // Smaller, more widely spaced corallites on the older growth below forks.
    for(const stem of stems){
      if(stem.tip)continue;
      const count=Math.min(25,Math.max(9,Math.round(stem.length/.0036)));
      for(let j=0;j<count;j++){
        seats.push({stem,t:.37+.62*(j+.3*rand())/count,angle:stem.phase+2.39996*j+.43*rand(),
          span:.00118+.00047*rand(),reach:.00114+.00078*rand(),tone:.75+.14*rand()});
      }
    }
    // The supporting limbs form one continuous skin, with no cut ends at
    // the forks. Restore its field normals after computing the cup normals.
    let skeleton;
    function fusedBase(){
      if(skeleton)return skeleton;
      const packed=window.reefForks[form],src=atob(packed.p),indices=atob(packed.f);
      const bytes=Uint8Array.from(src,c=>c.charCodeAt(0));
      const data=new DataView(bytes.buffer),count=src.length/9;
      const p=new Float32Array(count*3),normal=new Float32Array(count*3);
      const faces=new Uint16Array(packed.count);
      for(let i=0;i<count;i++)for(let j=0;j<3;j++){
        p[3*i+j]=data.getInt16(9*i+2*j,true)/128000;
        normal[3*i+j]=data.getInt8(9*i+6+j)/127;
      }
      let offset=0,last=0;
      for(let i=0;i<faces.length;i++){
        let code=0,shift=0,b;
        do{
          b=indices.charCodeAt(offset++);
          code|=(b&127)<<shift;shift+=7;
        }while(b&128);
        last+=(code>>>1)^-(code&1);
        faces[i]=last;
      }
      const offsets=Int8Array.from(atob(packed.seats),c=>c.charCodeAt(0));
      // Some terminal shoots grow back into the older, fused skeleton.
      // A buried apex can otherwise poke a bright disc through the far
      // side of a fork. Require two interior samples along its axis.
      function clearance(point){
        const {x,y,z}=point;
        let best=Infinity,k=0;
        for(let j=0;j<p.length;j+=3){
          const dx=x-p[j],dy=y-p[j+1],dz=z-p[j+2],d=dx*dx+dy*dy+dz*dz;
          if(d<best){best=d;k=j}
        }
        return (x-p[k])*normal[k]+(y-p[k+1])*normal[k+1]+(z-p[k+2])*normal[k+2];
      }
      for(const stem of stems)if(stem.tip){
        stem.buried=clearance(stem.line.getPoint(1))<-.64*stem.radius(1)&&
          clearance(stem.line.getPoint(.85))<-.47*stem.radius(.85);
      }
      skeleton={p,normal,faces,count,offsets};
      return skeleton;
    }
    function build(quality){
      const base=quality&&window.reefForks?fusedBase():null;
      const sides=quality===2?18:quality?9:5,petals=quality===2?12:6;
      const capacity=stems.length*(sides*22+1)+(quality?seats.length*(petals*6+1):0)+(base?.count||0);
      const xyz=new Float32Array(capacity*3),rgb=new Uint8Array(capacity*3),tri=new Uint32Array(capacity*6);
      // A continuous pigment mask from the floor of a cup to its rim.
      // Ordinary branch tissue sits midway between the two.
      const aperture=new Uint8Array(capacity).fill(128);
      const roots=[];
      const axis=new V(),u=new V(),v=new V(),up=new V(0,0,1),across=new V(1,0,0);
      const x=new V(),y=new V(),d=new V(),p=new V(),c=new V();
      let n=0,f=0,prev=-1;
      function frame(tangent){
        axis.copy(tangent);
        u.crossVectors(axis,Math.abs(axis.z)>.94?across:up).normalize();
        v.crossVectors(axis,u);
      }
      function vertex(pt,blue,light){
        pt.toArray(xyz,3*n);
        rgb[3*n]=Math.min(255,light*(183-138*blue));
        rgb[3*n+1]=Math.min(255,light*(127-61*blue));
        rgb[3*n+2]=Math.min(255,light*(68+132*blue));n++;
      }
      function face(i,j,k){tri[f++]=i;tri[f++]=j;tri[f++]=k}
      function ring(m,r,z,blue,l,irregular=0,lip=128){
        const row=n;
        for(let j=0;j<m;j++){
          const theta=tau*j/m,co=Math.cos(theta),si=Math.sin(theta);
          const w=r*(1+irregular*(.45*Math.sin(3*theta)+.28*si));
          p.copy(c).addScaledVector(x,co*w).addScaledVector(y,si*w).addScaledVector(d,z+irregular*r*co);
          aperture[n]=lip;
          vertex(p,blue,l*(1+.044*si+.024*Math.cos(3*theta)));
          if(prev>=0){
            const b=(j+1)%m;
            face(prev+j,prev+b,row+b);face(prev+j,row+b,row+j);
          }
        }
        prev=row;
      }
      function close(m,z,b,l,lip=128){
        aperture[n]=lip;
        const end=n;vertex(p.copy(c).addScaledVector(d,z),b,l);
        for(let j=0;j<m;j++)face(prev+j,prev+(j+1)%m,end);
        prev=-1;
      }
      if(base){
        for(let i=0;i<base.count;i++){
          p.fromArray(base.p,3*i);
          const tone=.31+.34*S(p.z,.022,.16)+.024*Math.sin(53*p.x+41*p.y+18*p.z);
          vertex(p,0,tone);
        }
        tri.set(base.faces);f=base.faces.length;
      }
      for(const {line,radius,tip,phase,tint,buried} of stems){
        if(base&&!tip)continue;
        const steps=quality===2?12:quality?7:3;
        for(let j=0;j<=steps;j++){
          const t=j/steps;
          line.getPoint(t,c);line.getTangent(t,d);
          if(!j){frame(d);x.copy(u)}
          else x.addScaledVector(d,-x.dot(d)).normalize();
          y.crossVectors(d,x);
          // Start each new shoot inside the older tissue. The measured
          // radius resumes before the first exposed row of side cups.
          const root=line===stems[0].line?1:.26+.74*S(t,0,.145);
          const r=radius(t)*root*(buried?1-.89*S(t,.65,.96):tip?1:1-.23*S(t,.73,1));
          ring(sides,r,0,tip&&!buried?tint*S(t,.50,.96):0,(tip&&!buried ? .48+.53*t : .31+.34*t)*(.93+.07*Math.sin(phase+t*6)),.042);
        }
        if(buried){close(sides,0,0,.56);continue;}
        const r=radius(1)*(tip?1:.77);
        // At swimming distance the cavity covers less than a pixel. Keep
        // the colour and height of the lip without drawing its inside wall.
        if(!quality){
          if(tip)ring(sides,r*.76,r*.76,tint,1.18);
          close(sides,.77*r,tip?tint:0,tip ? .63 : .64);
        }else if(tip){
          ring(sides,r*.97,r*.48,tint,1.04);
          ring(sides,r*.75,r*.79,tint,1.26,0,238);
          ring(sides,r*.46,r*.76,tint,1.06,0,214);
          ring(sides,r*.38,r*.31,tint,.36,0,45);
          close(sides,.12*r,tint,.13,8);
        }else{
          ring(sides,r*.82,r*.39,0,.63);
          ring(sides,r*.41,r*.65,0,.65);
          close(sides,.77*r,0,.64);
        }
      }
      const radial=new V();
      if(quality)for(let j=0;j<seats.length;j++){
        // Signed offsets are in 1/64 mm. A buried socket has no exposed rim.
        const offset=base?base.offsets[j]:0;
        if(offset===-128)continue;
        const {stem,t,angle,span:r,reach:h,tone}=seats[j];
        if(stem.buried&&t>.65)continue;
        stem.line.getPoint(t,c);frame(stem.line.getTangent(t));
        radial.copy(u).multiplyScalar(Math.cos(angle)).addScaledVector(v,Math.sin(angle));
        const taper=stem.tip ? .91 : .98*(1-.23*S(t,.73,1));
        c.addScaledVector(radial,stem.radius(t)*taper+offset/64000);
        d.copy(radial).multiplyScalar(.75).addScaledVector(axis,.66).normalize();
        y.crossVectors(axis,radial).normalize();x.crossVectors(y,d);
        const b=stem.tip&&!stem.buried?stem.tint*S(t,.48,.93):0,l=tone*(.64+.44*t);
        // Sink the foot of the tilted cup into the branch, including
        // the low side of its skirt. Leave the lip and seat in place.
        roots.push(n,radial.x,radial.y,radial.z);
        ring(petals,r*1.53,-r*1.19,b,l*.52);
        for(let k=n-petals;k<n;k++){
          const o=k*3;
          const over=(xyz[o]-c.x)*radial.x+(xyz[o+1]-c.y)*radial.y+(xyz[o+2]-c.z)*radial.z+.35*r;
          if(over>0){xyz[o]-=over*radial.x;xyz[o+1]-=over*radial.y;xyz[o+2]-=over*radial.z;}
        }
        if(quality===2)ring(petals,r*1.25,h*.38,b,l*.76,.2);
        ring(petals,r*1.04,h*.79,b,l*1.08,.27,187);
        if(quality===2)ring(petals,r*.82,h,b,l*1.35,.32,247);
        ring(petals,r*.45,h*.98,b,l*1.18,.28,218);
        if(quality===2)ring(petals,r*.43,h*.64,b,l*.51,.12,58);
        close(petals,h*.37,b,l*.18,8);
      }
      if(n>capacity||f>tri.length)throw Error('Coral surface capacity exceeded');
      const g=new T.BufferGeometry();
      g.setAttribute('position',new T.BufferAttribute(xyz.slice(0,3*n),3));
      g.setAttribute('color',new T.BufferAttribute(rgb.slice(0,3*n),3,true));
      g.setAttribute('flCup',new T.BufferAttribute(aperture.slice(0,n),1,true));
      g.setIndex(new T.BufferAttribute(n<65536?Uint16Array.from(tri.subarray(0,f)):tri.slice(0,f),1));
      g.computeVertexNormals();
      if(base)g.attributes.normal.array.set(base.normal);
      // Match the growth direction at the seat instead of outlining a
      // polygon around it. The rim and the hollow retain their own normals.
      const norm=g.attributes.normal;
      for(let i=0;i<roots.length;i+=4){
        radial.fromArray(roots,i+1);
        for(let j=0;j<(quality===2?2:1)*petals;j++){
          const k=roots[i]+j;
          p.fromBufferAttribute(norm,k).lerp(radial,j<petals?.94:.35).normalize();
          norm.setXYZ(k,p.x,p.y,p.z);
        }
      }
      g.computeBoundingSphere();
      return g;
    }
    const levels=[build(0)];
    return k=>levels[k]||(levels[k]=build(k));
  }

  // Build the same Blender-derived surface in a worker. Only the small
  // skeleton travels out. Transfer the completed buffers back without a copy.
  if(background){
    self.onmessage=({data:{form,tier,positions,faces}})=>{
      const source=new T.BufferGeometry();
      source.setAttribute('position',new T.BufferAttribute(positions,3));
      source.setIndex(new T.BufferAttribute(faces,1));
      const g=livingColony(source,781+173*form,form)(tier);
      const attributes=Object.entries(g.attributes).map(([key,a])=>[key,a.array,a.itemSize,a.normalized]);
      const index=g.index.array;
      self.postMessage({form,tier,attributes,index,bounds:[...g.boundingSphere.center.toArray(),g.boundingSphere.radius]},
        [index.buffer,...attributes.map(a=>a[1].buffer)]);
    };
    return;
  }

  function streamColonies(originals){
    const sources=originals.map(o=>o.geometry);
    const build=sources.map((g,i)=>livingColony(g,781+173*i,i));
    const levels=build.map(make=>[make(0)]);
    const pending=new Set();
    let worker,idle,local=location.protocol==='file:'||!window.Worker||!window.reefForks;
    function close(){
      clearTimeout(idle);
      worker?.terminate();worker=null;
      pending.clear();
    }
    function fallback(){close();local=true}
    function receive({data:{form,tier,attributes,index,bounds}}){
      const g=new T.BufferGeometry();
      for(const [key,a,n,normal] of attributes)g.setAttribute(key,new T.BufferAttribute(a,n,normal));
      g.setIndex(new T.BufferAttribute(index,1));
      g.boundingSphere=new T.Sphere(new V().fromArray(bounds),bounds[3]);
      levels[form][tier]=g;
      pending.delete(form+'/'+tier);
      if(!pending.size)idle=setTimeout(close,8000);
    }
    return sources.map((source,form)=>tier=>{
      if(levels[form][tier])return levels[form][tier];
      if(local)return build[form](tier);
      const key=form+'/'+tier;
      if(pending.has(key))return null;
      try{
        if(!worker){
          worker=new Worker('dive/surround.js');
          worker.onmessage=receive;
          worker.onerror=worker.onmessageerror=fallback;
        }
        clearTimeout(idle);
        pending.add(key);
        worker.postMessage({form,tier,positions:source.attributes.position.array,faces:source.index.array});
      }catch{fallback()}
      return null;
    });
  }

  // The packed reef combines boulders into batches. Extract connected islands
  // once and reuse their sculpted profiles in compact peripheral groups.
  function islands(g) {
    const a=g.attributes.position, idx=g.index.array;
    const parent=Int32Array.from({length:a.count},(_,i)=>i);
    function find(i) {
      while (i!==parent[i]) i=parent[i]=parent[parent[i]];
      return i;
    }
    for (let i=0;i<idx.length;i+=3) {
      const root=find(idx[i]);
      parent[find(idx[i+1])]=root;
      parent[find(idx[i+2])]=root;
    }
    const pieces=new Map();
    for (let i=0; i<a.count; i++) {
      const root=find(i);
      if (!pieces.has(root)) pieces.set(root,{source:g, verts:[], tri:[], box:new T.Box3()});
      const part=pieces.get(root);
      part.verts.push(i);
      part.box.expandByPoint(new V().fromBufferAttribute(a,i));
    }
    for (let i=0;i<idx.length;i++) pieces.get(find(idx[i])).tri.push(idx[i]);
    return Array.from(pieces.values()).filter(x=>x.verts.length>12);
  }

  function shelf(group, bodies, fragments, obstacles, rand) {
    const p=[], n=[], c=[], uv=[], tri=[];
    function place(part,x,y,base,w,d,h,rot,collide) {
      const mid=part.box.getCenter(new V()), size=part.box.getSize(new V());
      const scale=new V(2*w,2*d,2*h).divide(size);
      const q=new T.Quaternion().setFromAxisAngle(new V(0,0,1),rot);
      const v=new V(), normal=new V(), a=part.source.attributes;
      const offset=new Map(), tint=.86+.34*rand();
      for (const k of part.verts) {
        offset.set(k,p.length/3);
        v.fromBufferAttribute(a.position,k).sub(mid).multiply(scale).applyQuaternion(q);
        normal.fromBufferAttribute(a.normal,k).divide(scale).normalize().applyQuaternion(q);
        p.push(x+v.x,y+v.y,base+v.z);
        n.push(normal.x,normal.y,normal.z);
        const light=tint*(.78+.22*(v.z/h));
        c.push(light*a.color.getX(k),light*a.color.getY(k),light*a.color.getZ(k));
        uv.push((v.x-.57*v.y+.49*v.z)*9,(v.y+.24*v.x+.76*v.z)*9);
      }
      for (const i of part.tri) tri.push(offset.get(i));
      if (collide) {
        const cos=Math.cos(rot), sin=Math.sin(rot);
        obstacles.push([x,y,base,1.16*Math.hypot(w*cos,d*sin),1.16*Math.hypot(d*cos,w*sin),h*1.1]);
      }
    }
    const [x,y,w,d,h,turn,shape]=group;
    const boulder=bodies[shape%bodies.length];
    place(boulder,x,y,-.277,w,d,h,turn,true);
    // Uneven aprons of chipped rock at the foot of each outcrop. Their
    // buried halves sink through the shallow ripples in the sand.
    for (let j=0; j<7; j++) {
      const a=turn+j*2.39996, large=j<3;
      const dist=large ? .73+rand()*.26 : .96+rand()*.59;
      const span=large ? .074+rand()*.093 : .009+rand()*.034;
      const dx=Math.cos(a)*w*dist, dy=Math.sin(a)*d*dist;
      const px=x+dx*Math.cos(turn)-dy*Math.sin(turn);
      const py=y+dx*Math.sin(turn)+dy*Math.cos(turn);
      const height=span*(.59+rand()*.48);
      place(fragments[Math.floor(rand()*fragments.length)],px,py,-.262,
            span,span*(.52+.47*rand()),height,a,large);
    }
    return geometry(p,n,c,uv,tri);
  }

  window.extendGarden = function extendGarden(scene,reef) {
    if (reef.outerShelves) return reef;
    let seed=2718;
    const rand=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);
    const colonies=streamColonies(reef.corals.slice(0,3));
    const skin=new T.MeshPhongMaterial({vertexColors:true,shininess:18,specular:0x1b2832});
    skin.defines={REEF_BRANCH:1};
    // Reuse the fine pore map from the inspection colony in world space.
    // Wrap the underwater shader after the common water lighting is installed.
    reef.finishCoralSkin=texture=>{
      const water=skin.onBeforeCompile;
      skin.customProgramCacheKey=()=>'nasuta-satellite-2';
      skin.onBeforeCompile=function(s,r){
        water.call(skin,s,r);
        s.uniforms.poreAtlas={value:texture};
        s.fragmentShader='uniform sampler2D poreAtlas;\n'+s.fragmentShader.replace('#include <normal_fragment_maps>',`
          #include <normal_fragment_maps>
          vec3 worldN=inverseTransformDirection(normal,viewMatrix);
          vec3 coords=marineP*1000.;
          vec3 q=coords+.084*sin(coords.yzx*2.37+.73*cos(coords.zxy*2.));
          vec3 weights=worldN*worldN;
          vec3 samples=vec3(texture2D(poreAtlas,q.yz*.118).g,
                             texture2D(poreAtlas,q.xz*.118).r,
                             texture2D(poreAtlas,q.xy*.118).b);
          float grainA=dot(samples,weights)-.817;
          float grainB=texture2D(poreAtlas,(q.xy+vec2(.67,-.77)*q.z)*.041).r-.817;
          float relief=.173*grainA+.096*grainB;
          vec3 dx=dFdx(coords),dy=dFdy(coords);
          vec3 u=cross(dy,worldN),v=cross(worldN,dx);
          float det=dot(dx,u);
          vec3 grad=sign(det)*(dFdx(relief)*u+dFdy(relief)*v);
          vec3 perturbed=normalize(max(.0000001,abs(det))*worldN-grad);
          normal=normalize(mat3(viewMatrix)*perturbed);
          diffuseColor.rgb*=clamp(1.+1.6*grainA+.92*grainB,.46,1.42);
        `).replace('#include <opaque_fragment>',`
          float fresnel=pow(1.-clamp(dot(normal,normalize(vViewPosition)),0.,1.),2.);
          float blue=smoothstep(.32,.67,vColor.b);
          outgoingLight+=sqrt(diffuseColor.rgb)*(.045+.11*fresnel+.038*blue)*vec3(1.,.84,.78);
          outgoingLight/=1.+.37*max(vec3(0.),outgoingLight-.48);
          #include <opaque_fragment>
        `);
      };
    };
    const plants=[];
    function register(m,form){
      const g=colonies[form](0);
      m.material=skin;m.geometry=g;
      const sphere=g.boundingSphere.clone().applyMatrix4(m.matrixWorld);
      const focus=sphere.center.clone().add(new V(0,0,sphere.radius*.41));
      Object.assign(m.userData,{satellite:true,focus,size:sphere.radius*1.48,detail:0});
      plants.push({m,form,sphere});
    }
    const second=reef.corals[1].geometry;
    for(const m of reef.corals){
      if(m.userData.colony>0)register(m,m.geometry===second?1:2);
    }
    const frustum=new T.Frustum(),matrix=new T.Matrix4();
    reef.updateColonies=(camera,level,subject)=>{
      camera.updateMatrixWorld();
      frustum.setFromProjectionMatrix(matrix.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse));
      const ranked=[];
      for(const item of plants){
        const {m,sphere}=item;
        const ratio=sphere.radius*camera.zoom/Math.max(.01,camera.position.distanceTo(sphere.center));
        item.score=m===subject?100:frustum.intersectsSphere(sphere)?ratio:0;
        if(m.userData.detail===2)item.score*=1.22;
        else if(m.userData.detail)item.score*=1.09;
        ranked.push(item);
      }
      ranked.sort((a,b)=>b.score-a.score);
      for(let i=0;i<ranked.length;i++){
        const {m,form,score}=ranked[i];
        const fine=i<(level===2?2:1)&&score>(level===0 ? .55 : .31);
        const k=fine?2:i<[2,4,6][level]&&score>.117?1:0;
        if(k!==m.userData.detail){
          const next=colonies[form](k);
          if(!next)continue;
          m.geometry=next;
          m.userData.detail=k;
        }
      }
    };
    const bodies=islands(reef.rocks[1].geometry), chips=islands(reef.rocks[3].geometry);
    const clusters=[
      // x, y, half-widths, relief, heading, rock form, crown offsets / colour / scale
      [window.buildSand?-2.29:-1.51,window.buildSand?-1.25:-.83,.404,.29,.34,.21,0,[[-.027,.012,0,1.02],[.236,.03,2,.48]]],
      [1.54,-.896,.31,.24,.238,-.47,2,[[.019,-.01,2,.78]]],
      [2.04,.402,.347,.299,.425,.98,3,[[-.027,.018,1,1.12]]],
      [-2.08,.397,.294,.388,.306,-.16,4,[[.022,-.03,1,.81]]],
      [-2.136,1.568,.338,.265,.414,-.52,1,[[-.006,.02,2,1.01]]]
    ];
    if(window.buildSand)clusters.push(
      [2.642,1.636,.39,.32,.42,.37,2,[[.062,.04,1,.96],[-.183,.01,0,.64]]],
      [4.985,1.85,.46,.326,.43,.19,3,[[.04,-.04,0,1.15],[-.24,.012,2,.64]]],
      [3.932,-2.40,.5,.42,.338,.63,4,[[.054,.03,1,1.21],[-.245,.04,2,.8]]],
      [2.717,-1.854,.405,.307,.302,-.34,1,[[.012,.028,2,.98]]],
      [5.06,-1.781,.312,.38,.419,.08,0,[[.012,.021,0,1.07]]]
    );
    const down=new V(0,0,-1), ray=new T.Raycaster();
    let colony=11;
    for (const [index,group] of clusters.entries()) {
      const g=shelf(group,bodies,chips,reef.obstacles,rand);
      const rock=new T.Mesh(g,reef.rocks[0].material);
      rock.name='Outer limestone shelf '+(index+1);
      rock.userData={reefId:'rock',kind:'rock',outer:true};
      rock.castShadow=rock.receiveShadow=true;
      scene.add(rock); rock.updateMatrixWorld(); reef.rocks.push(rock);
      for (const [ox,oy,form,scale] of group[7]) {
        // Find the real exposed rock beneath the colony foot, even after
        // rotating and stretching the source boulder.
        let hit;
        for (const [dx,dy] of [[0,0],[.053,.012],[-.053,.012],[.008,-.053],[-.008,.053]]) {
          ray.set(new V(group[0]+ox+dx,group[1]+oy+dy,1),down);
          const h=ray.intersectObject(rock,false)[0];
          if (h && (!hit || h.point.z>hit.point.z)) hit=h;
        }
        if (!hit) throw Error('Outer colony has no supporting reef');
        const body=new T.Mesh(colonies[form](0),skin);
        body.position.copy(hit.point);
        body.position.z-=.031*scale;
        body.scale.set(scale,scale*(.93+.19*rand()),scale*(.84+.24*rand()));
        body.rotation.set((rand()-.5)*.22,(rand()-.5)*.26,rand()*Math.PI*2);
        body.name='Outer Acropora '+(colony+1);
        body.userData={reefId:'01',kind:'coral',outer:true,colony:colony++};
        body.castShadow=body.receiveShadow=true;
        scene.add(body); body.updateMatrixWorld(); reef.corals.push(body);register(body,form);
        const box=new T.Box3().setFromObject(body,true);
        const centre=box.getCenter(new V()), radius=box.getSize(new V()).multiplyScalar(.56);
        reef.obstacles.push([...centre.toArray(),...radius.toArray()]);
      }
    }
    reef.outerShelves=clusters.length;
    return reef;
  };
})();
