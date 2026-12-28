/* Blue-green puller. Load three.js, fish-data.js and this script in that order.
 * The mesh, reflectance, relief and deformers are shared by the whole school.
 * Three's native relative morphs also deform the triangles tested by Raycaster.
 */
(function (T) {
  'use strict';
  let shared;
  const tau = Math.PI * 2;
  const clamp = T.MathUtils.clamp;

  function unpack(str, Type) {
    const raw = atob(str), bytes = new Uint8Array(raw.length);
    for (let k=0; k<raw.length; ++k) bytes[k] = raw.charCodeAt(k);
    return new Type(bytes.buffer);
  }

  function surface(scales, isFin) {
    const mat = new T.MeshPhongMaterial({
      name: isFin ? 'Chromis | fin rays and membrane' : 'Chromis | living scales',
      vertexColors: true, color: 0xffffff, fog: true, side: T.DoubleSide,
      transparent: isFin, depthWrite: !isFin, toneMapped: false,
      specular: isFin ? 0x23343c : 0x35474a,
      shininess: isFin ? 20 : 33
    });
    mat.forceSinglePass = true;
    if (isFin) return mat;
    mat.customProgramCacheKey = () => 'reef-puller-reflectors-1';
    mat.onBeforeCompile = function(shader) {
      shader.uniforms.reefLivery = {value: scales};
      shader.vertexShader = shader.vertexShader.replace('#include <common>', `
        #include <common>
        attribute float region;
        varying vec3 vScaleMap;
      `).replace('#include <begin_vertex>', `
        #include <begin_vertex>
        // Coordinates in undistorted rest space stay on the moving scales.
        vScaleMap = vec3(position.x / 0.078 + 0.346153846, position.z / 0.039 + 0.5, region);
      `);
      shader.fragmentShader = shader.fragmentShader.replace('#include <common>', `
        #include <common>
        uniform sampler2D reefLivery;
        varying vec3 vScaleMap;
      `).replace('#include <color_fragment>', `
        #include <color_fragment>
        vec4 reflectiveTile = texture2D(reefLivery,vScaleMap.xy);
        float scaleArea = 1.0-step(0.5,vScaleMap.z);
        float eye = step(2.5,vScaleMap.z);
        float sparkle = step(4.5,vScaleMap.z);
        diffuseColor.rgb *= mix(vec3(1.),reflectiveTile.rgb,scaleArea);
      `).replace('#include <normal_fragment_maps>', `
        #include <normal_fragment_maps>
        #if __VERSION__ >= 300
          // Screen differentials of the packed scale-relief channel.
          vec3 reliefDx = dFdx(-vViewPosition);
          vec3 reliefDy = dFdy(-vViewPosition);
          vec3 across = cross(reliefDy, normal);
          vec3 along = cross(normal, reliefDx);
          float det = dot(reliefDx, across);
          vec3 slope = (across*dFdx(reflectiveTile.a)+along*dFdy(reflectiveTile.a));
          normal = normalize(normal - 0.000049*scaleArea*slope*sign(det)/max(abs(det),1.e-12));
        #endif
      `).replace('#include <opaque_fragment>', `
        // Iridophores shift the reflected colour towards blue at glancing angles.
        float incidence = clamp(dot(normal,normalize(vViewPosition)),0.,1.);
        float glancing = pow(1.-incidence,2.);
        float flare = pow(max(0.,1.-abs(incidence-.68)),6.);
        float plate = smoothstep(.30,.72,reflectiveTile.a);
        outgoingLight *= mix(vec3(1.),vec3(.87,1.09,1.1),scaleArea);
        outgoingLight += scaleArea*(.125*diffuseColor.rgb + vec3(.015,.13,.23)*glancing
                         + vec3(.06,.26,.21)*plate*flare);
        outgoingLight += diffuseColor.rgb*eye*.24 + vec3(.54,.85,.93)*sparkle;
        #include <opaque_fragment>
      `);
    };
    return mat;
  }

  function build(d) {
    if (!d) throw new Error('Load fish-data.js before creating the first blue-green puller.');
    const g = new T.BufferGeometry();
    g.name = d.source;
    const pos = Float32Array.from(unpack(d.position,Int16Array),v=>v*0.000002);
    const tris = unpack(d.indices,Uint16Array);
    g.setAttribute('position',new T.BufferAttribute(pos,3));
    g.setAttribute('color',new T.BufferAttribute(unpack(d.color,Uint8Array),4,true));
    g.setAttribute('region',new T.BufferAttribute(unpack(d.region,Uint8Array),1));
    g.setIndex(new T.BufferAttribute(tris,1));
    g.addGroup(0,d.solid,0);
    g.addGroup(d.solid,tris.length-d.solid,1);
    g.computeVertexNormals();
    g.morphTargetsRelative = true;
    g.morphAttributes.position = [];
    g.morphAttributes.normal = [];
    // Build normal deltas once. Each stroke rotates the glints as well as
    // moving the fins. No per-frame geometry copies or CPU vertex updates.
    const tmp = new T.BufferGeometry();
    const p = new Float32Array(pos.length);
    tmp.setAttribute('position',new T.BufferAttribute(p,3));
    tmp.setIndex(g.index);
    for (const [name,data] of d.shapes) {
      const pairs = unpack(data,Int16Array);
      const off = new Float32Array(pos.length);
      for (let i=0; i<pairs.length; i+=4) {
        const j = (pairs[i]&65535)*3;
        off[j] = pairs[i+1]*1e-6;
        off[j+1] = pairs[i+2]*1e-6;
        off[j+2] = pairs[i+3]*1e-6;
      }
      const a = new T.BufferAttribute(off,3);
      a.name = name;
      g.morphAttributes.position.push(a);
      for (let i=0; i<p.length; ++i) p[i] = pos[i]+off[i];
      tmp.computeVertexNormals();
      const normals = tmp.attributes.normal.array;
      const delta = Float32Array.from(normals,(v,i)=>v-g.attributes.normal.array[i]);
      g.morphAttributes.normal.push(new T.BufferAttribute(delta,3));
    }
    g.boundingSphere = new T.Sphere(new T.Vector3(),.071);
    const tex = new T.TextureLoader().load('data:image/png;base64,'+d.livery);
    tex.name = 'Chromis | linear reflectance and relief';
    tex.colorSpace = T.NoColorSpace;
    tex.anisotropy = 4;
    return {geo:g,lods:[reduced(g,true),reduced(g,false),g],mats:[surface(tex,false),surface(tex,true)]};
  }

  // The Blender master is a series of surface grids. Resample their rings,
  // keeping the fork, lip crease, gill margins and iris bands in every mesh.
  // Copy original normals and all seven deformation fields at retained points.
  function reduced(source, distant) {
    if (source.attributes.position.count !== 14778) return source;
    const solid=[], fin=[], retained=[], ids=new Map(), rayPairs=[];
    let base=0;
    function id(i) {
      if (!ids.has(i)) { ids.set(i,retained.length); retained.push(i); }
      return ids.get(i);
    }
    function samples(n,step,wrap=false) {
      const out=[];
      for(let i=0;i<n;i+=step)out.push(i);
      if (!wrap && out[out.length-1]!==n-1) out.push(n-1);
      return out;
    }
    function grid(n,m,rows,cols,wrap=false,reverse=false,dest=solid) {
      if (typeof rows === 'number') rows=samples(n,rows);
      if (typeof cols === 'number') cols=samples(m,cols,wrap);
      let prev;
      for (const x of rows) {
        const ring=cols.map(y=>id(base+x*m+y));
        if(prev)for(let j=wrap?0:1;j<ring.length;++j){
          const k=(j+ring.length-1)%ring.length;
          const a=prev[k], b=prev[j], c=ring[j], d=ring[k];
          if(reverse)dest.push(a,d,b,b,d,c);
          else dest.push(a,b,d,b,c,d);
        }
        prev=ring;
      }
      base+=n*m;
    }
    function fan(rays) {
      const rows=[];
      for (let i=0;i<rays;i+=distant?2:1) {
        rows.push(i*5, i*5+(distant?3:2));
        // The full mesh has narrow, bright ribs at each 5th strip.
        // After decimation their linear footprint widens. Prefilter the
        // retained ribs with membrane colour and opacity, except the rim.
        if(i>0) for(let j=0;j<=8;j+=distant?4:2) {
          const a=base+i*45+j;
          rayPairs.push([a,a+18]);
        }
      }
      rows.push(rays*5);
      grid(rays*5+1,9,rows,distant?4:2,false,false,fin);
    }
    const rings=samples(102,distant?6:3);
    const meridians=samples(60,distant?5:3,true);
    grid(102,60,rings,meridians,true);
    for(let j=2;j<meridians.length;j++) {
      solid.push(id(0),id(meridians[j]),id(meridians[j-1]));
      solid.push(id(6060),id(6060+meridians[j-1]),id(6060+meridians[j]));
    }
    fan(18); fan(23); fan(13);
    const lips=distant?[0,3,4,6,8]:[0,2,3,4,5,6,8];
    for (let side=0;side<2;++side) {
      const flip=side===0;
      fan(7); fan(16);
      grid(25,9,distant?4:2,[0,1,3,6,8],false,flip);
      grid(15,80,distant?[0,3,5,7,9,11,14]:[0,3,4,5,7,9,10,11,13,14],distant?8:4,true,flip);
      for(let k=0;k<3;++k) {
        if(distant && k>0)base+=96;
        else grid(8,12,distant?4:3,distant?4:2,true,flip);
      }
      grid(17,3,distant?8:4,1);
      grid(21,9,distant?5:3,lips,false,flip);
    }
    grid(21,9,distant?5:3,lips,false,true);
    if (base!==source.attributes.position.count) return source;
    function remap(attr) {
      const k=attr.itemSize, buffer=new attr.array.constructor(retained.length*k);
      for(let j=0;j<retained.length;j++) {
        const off=retained[j]*k;
        for(let p=0;p<k;p++)buffer[j*k+p]=attr.array[off+p];
      }
      const out=new T.BufferAttribute(buffer,k,attr.normalized);
      out.name=attr.name;
      return out;
    }
    const g=new T.BufferGeometry();
    g.name=source.name+(distant?' / far':' / mid');
    for(const [k,a] of Object.entries(source.attributes))g.setAttribute(k,remap(a));
    const rgba=g.attributes.color.array, src=source.attributes.color.array;
    for (const [a,b] of rayPairs) {
      const dst=4*ids.get(a);
      for (let c=0;c<4;++c) rgba[dst+c]=Math.round(.59*src[4*a+c]+.41*src[4*b+c]);
    }
    for(const [k,list] of Object.entries(source.morphAttributes))g.morphAttributes[k]=list.map(remap);
    g.morphTargetsRelative=true;
    g.setIndex(new T.BufferAttribute(Uint16Array.from(solid.concat(fin)),1));
    g.addGroup(0,solid.length,0);
    g.addGroup(solid.length,fin.length,1);
    g.boundingSphere=source.boundingSphere.clone();
    return g;
  }

  const cutoffs=[[130,285],[94,215],[74,170]];
  window.makePuller = function makePuller(index=0) {
    if (!shared) shared = build(window.PULLER_DATA);
    const mesh = new T.Mesh(shared.geo,shared.mats);
    mesh.name = 'Blue-green puller '+(index+1);
    mesh.userData.scientificName = 'Chromis viridis';
    let lod=-1;
    mesh.userData.detail = function detail(projectedLengthInCssPixels,level=1,pinned=false) {
      const threshold=cutoffs[level] || cutoffs[1];
      const px=projectedLengthInCssPixels;
      const upper=threshold[1]*(lod===2 ? .90 : lod<0 ? 1 : 1.10);
      const lower=threshold[0]*(lod===0 ? 1.10 : lod<0 ? 1 : .90);
      const next=Math.max(lod,pinned||!Number.isFinite(px)||px>=upper?2:px>=lower?1:0);
      if(mesh.userData.inspectionDetail){lod=-1;return 2}
      if (next!==lod) {mesh.geometry=shared.lods[next]; lod=next;}
      return lod;
    };
    const a=mesh.morphTargetInfluences;
    // Follow one caudal tip on a fixed geometry so camera LOD switches
    // cannot inject a spurious displacement into the water.
    const tail=shared.lods[0],pos=tail.attributes.position;
    let tip=0;
    for(let i=1;i<pos.count;i++)if(pos.getX(i)<pos.getX(tip))tip=i;
    const dy=tail.morphAttributes.position.map(attr=>attr.getY(tip));
    mesh.userData.tailOffset=()=>{
      let y=pos.getY(tip);
      for(let j=0;j<dy.length;j++)y+=a[j]*dy[j];
      return mesh.scale.x*y;
    };
    const seed=(index+.618)*2.39996322972865;
    const pace=.99+.095*Math.sin(2.84*seed);
    let last=NaN, phase=seed, thrust=1.86*seed;
    mesh.userData.swim = function swim(time,speed=.1,turn=0,bite=0) {
      const dt=time-last;
      const effort=clamp((speed-.018)/.29,0,1);
      if (Number.isFinite(dt) && dt>=0 && dt<.5) {
        // Integrate frequency rather than multiplying time by current speed.
        phase=(phase+dt*tau*pace*(1.12+2.93*effort+.18*Math.cos(2.1*time+seed)))%tau;
        thrust=(thrust+dt*tau*(1.23+.42*effort+.19*Math.cos(time+seed)))%tau;
      } else {
        phase=seed+time*tau*pace*1.92;
        thrust=1.86*seed+time*tau*1.44;
      }
      last=time;
      const strength=(.31+.72*effort)*(.9+.12*Math.sin(3.13*time+seed));
      const paddle=.95-.45*effort;
      a[0]=strength*Math.cos(phase);
      a[1]=strength*Math.sin(phase);
      a[2]=.5+.47*Math.sin(6.72*time*pace+seed);
      a[3]=paddle*Math.sin(thrust);
      a[4]=paddle*Math.cos(thrust);
      a[5]=clamp(bite,0,1);
      a[6]=clamp(turn,-1,1)*.77;
    };
    mesh.userData.swim(0,.1,0,0);
    return mesh;
  };
})(window.THREE);
