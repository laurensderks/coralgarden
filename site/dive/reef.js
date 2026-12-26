/* Living reef. The offline geometry pack comes from blender-test/export_reef.py. */
(() => {
  'use strict';
  const T = window.THREE;

  function bytes(text, Type = Uint8Array) {
    const b = atob(text), a = new Uint8Array(b.length);
    for (let i = 0; i < b.length; ++i) a[i] = b.charCodeAt(i);
    return new Type(a.buffer);
  }

  function unpack(data, cup = false) {
    const g = new T.BufferGeometry(), src = bytes(data.p, Uint16Array);
    const pigment = bytes(data.c), xyz = new Float32Array(src.length), c = new Float32Array(src.length);
    for (let i = 0; i < src.length; i++) {
      const axis = i % 3;
      xyz[i] = src[i] * data.scale[axis] + data.lo[axis];
      // The shaped openings share three colours each. Decode pigments to linear space.
      const k = cup ? Math.floor(i / 27) * 9 + (i % 27 < 12 ? 0 : i % 27 < 24 ? 3 : 6) + axis : i;
      c[i] = (pigment[k] / 255) ** 2;
    }
    g.setAttribute('position', new T.BufferAttribute(xyz, 3));
    g.setAttribute('color', new T.BufferAttribute(c, 3));
    if (cup) {
      const f = new Uint32Array(src.length / 27 * 36);
      let k = 0;
      for (let v = 0; v < src.length / 3; v += 9) {
        for (let j = 0; j < 4; j++) {
          const a = v + j, b = v + (j + 1) % 4;
          f[k++] = a; f[k++] = b; f[k++] = b + 4;
          f[k++] = a; f[k++] = b + 4; f[k++] = a + 4;
          f[k++] = a + 4; f[k++] = b + 4; f[k++] = v + 8;
        }
      }
      g.setIndex(new T.BufferAttribute(f, 1));
    } else {
      const uv = Float32Array.from(bytes(data.uv, Int16Array), v => v / 2048);
      g.setAttribute('uv', new T.BufferAttribute(uv, 2));
      g.setIndex(new T.BufferAttribute(bytes(data.f, data.wide ? Uint32Array : Uint16Array), 1));
    }
    if (data.n) g.setAttribute('normal', new T.BufferAttribute(bytes(data.n, Int8Array), 3, true));
    else g.computeVertexNormals();
    g.computeBoundingSphere();
    return g;
  }

  // Small, seamless mipmapped colour and relief maps. The six staggered rows
  // on branchlets retain a fine calice pattern into the distance.
  function surface(rock) {
    const size = 256, pixels = new Uint8Array(size * size * 4);
    let state = 9241;
    const rand = () => ((state = Math.imul(1664525, state) + 1013904223 >>> 0) / 4294967296);
    const levels = Array.from({ length: 7 }, (_, i) => {
      const n = 1 << (i + 2);
      return { n, a: Float32Array.from({ length: n * n }, rand) };
    });
    function noise(level, u, v) {
      const { n, a } = levels[level], x = u * n, y = v * n;
      const i = Math.floor(x), j = Math.floor(y), s = x - i, t = y - j;
      const p = i & (n - 1), q = (i + 1) & (n - 1);
      const h = (j & (n - 1)) * n, k = ((j + 1) & (n - 1)) * n;
      return (1 - t) * (a[h+p]*(1-s)+a[h+q]*s) + t * (a[k+p]*(1-s)+a[k+q]*s);
    }
    function byte(x) { return Math.round(255 * Math.max(0, Math.min(1, x))); }
    for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
      const u = x / size, v = y / size, k = 4 * (y * size + x);
      const grain = noise(4,u,v)*.31 + noise(5,u,v)*.25 + noise(6,u,v)*.44;
      const broad = noise(0,u,v)*.38 + noise(1,u,v)*.34 + noise(2,u,v)*.28;
      if (rock) {
        const m = .70 + (broad-.5)*.72 + (grain-.5)*.96 + (noise(3,u,v)-.5)*.43;
        const crust = Math.max(0, (.37-broad)*1.35);
        pixels[k] = byte(m + crust*.55);
        pixels[k+1] = byte(m - crust*.56);
        pixels[k+2] = byte(m + crust*.36);
      } else {
        const row = Math.floor(v*6);
        const du = (u*6 + (row%2)*.5 + (noise(1,u,v)-.5)*.42 + 1) % 1 - .5;
        const dv = (v*6)%1 - .5;
        const r = Math.hypot(du,dv*.8);
        const lip = Math.exp(-((r-.232)**2)/.0065);
        const pit = Math.exp(-(r*r)/.018);
        const m = .82 + (grain-.5)*.37 + (broad-.5)*.26 + lip*.19 - pit*.47;
        pixels[k] = pixels[k+1] = pixels[k+2] = byte(m);
      }
      pixels[k+3] = 255;
    }
    const tex = new T.DataTexture(pixels, size, size);
    tex.name = rock ? 'Coralline crust and fine grit' : 'Branchlet calices and tissue';
    tex.wrapS = tex.wrapT = T.RepeatWrapping;
    tex.generateMipmaps = true;
    tex.minFilter = T.LinearMipmapLinearFilter;
    tex.magFilter = T.LinearFilter;
    tex.needsUpdate = true;
    return tex;
  }

  function polypLayer(pack, matrix) {
    // Each record contains one anchored cup and the 12 original tentacle ends.
    // Their exposed lengths change together. The limestone is entirely rigid.
    const samples = bytes(pack.xyz, Float32Array), tint = bytes(pack.c);
    const count = samples.length / 39;
    const centres = [], amounts = new Float32Array(count);
    const v = new T.Vector3(), root = new T.Vector3(), side = new T.Vector3();
    const a = new T.Vector3(), b = new T.Vector3(), normal = new T.Vector3();
    const original = new Float32Array(count * 108), rgb = new Float32Array(original.length);
    for (let i=0; i<count; i++) {
      const base = i * 39;
      root.fromArray(samples,base).applyMatrix4(matrix);
      centres.push(root.clone());
      for (let j=0; j<12; j++) {
        const k = i*108 + j*9;
        v.fromArray(samples,base+3+3*j).applyMatrix4(matrix);
        a.fromArray(samples,base+3+3*((j+1)%12)).applyMatrix4(matrix);
        b.fromArray(samples,base+3+3*((j+11)%12)).applyMatrix4(matrix);
        side.subVectors(a,b).normalize().multiplyScalar(.00015);
        normal.copy(root).lerp(v,.08).toArray(original,k);
        normal.copy(v).sub(side).toArray(original,k+3);
        normal.copy(v).add(side).toArray(original,k+6);
        for (let h=0; h<9; h++) rgb[k+h] = tint[3*i+h%3]/255 * (h<3 ? .46 : 1.24);
      }
    }
    const g = new T.BufferGeometry();
    const pos = new T.BufferAttribute(original.slice(),3).setUsage(T.DynamicDrawUsage);
    g.setAttribute('position',pos);
    g.setAttribute('color',new T.BufferAttribute(rgb,3));
    g.computeVertexNormals();
    g.computeBoundingSphere();
    let last = -10, sharedPose = false;
    // Once a detailed tissue layer is present, both representations use its
    // filtered state, including particle contacts, even outside macro range.
    // A stand-alone reef (including the benchmark) still runs update below.
    function bindPolypPose() {
      sharedPose = true;
      return function placeCup(i,f,dx,dy,dz) {
        const c=centres[i];
        for(let k=i*108; k<(i+1)*108; k+=3) {
          const w=(k%9===0 ? 0 : 1);
          pos.array[k]=c.x+(original[k]-c.x)*f+dx*w;
          pos.array[k+1]=c.y+(original[k+1]-c.y)*f+dy*w;
          pos.array[k+2]=c.z+(original[k+2]-c.z)*f+dz*w;
        }
        if(i===count-1) pos.needsUpdate=true;
      };
    }
    function update(time, fish) {
      if (sharedPose || !fish || (time>=last && time-last<1/30)) return;
      const blend = 1-Math.exp(-Math.min(.1,Math.max(0,time-last))*11);
      last = time;
      let changed = false;
      for (let i=0; i<count; i++) {
        let nearest = .105**2;
        const c = centres[i];
        for (let j=0; j<fish.length; j++) nearest = Math.min(nearest,c.distanceToSquared(fish[j].position));
        const x = Math.min(1,Math.max(0,(.105-Math.sqrt(nearest))/.07));
        const target = .53*x*x*x*(x*(x*6-15)+10);
        if (Math.abs(amounts[i]-target)<.0002) continue;
        amounts[i] += (target-amounts[i])*blend;
        const f = 1-amounts[i];
        for (let k=i*108; k<(i+1)*108; k+=3) {
          pos.array[k]=c.x+(original[k]-c.x)*f;
          pos.array[k+1]=c.y+(original[k+1]-c.y)*f;
          pos.array[k+2]=c.z+(original[k+2]-c.z)*f;
        }
        changed=true;
      }
      if (changed) pos.needsUpdate=true;
    }
    return { geometry:g, update, bindPolypPose };
  }

  window.makeReef = function makeReef(scene) {
    const data = window.reefAssets, rocks = [], corals = [];
    const limestone = window.makeLimestone?.(T,bytes), skin = surface(false);
    const material = (name, map, bumpScale, gain) => {
      const m = new T.MeshPhongMaterial({
        name, vertexColors:true, specular:0x1e2524, shininess:10,
        color:new T.Color(gain,gain,gain), map, bumpMap:map, bumpScale
      });
      return m;
    };
    // The stand-alone coral study also uses this file without the dive assets.
    const stone = limestone?.material || material('Encrusted limestone',surface(true),.0021,1.18);
    const tissue = material('Living Acropora',skin,.00068,1.23);
    const cups = material('Protruding radial corallites',null,0,1.06);
    const fringe = material('Partially exposed polyps',null,0,1.12);
    fringe.side = T.DoubleSide;
    function attach(name,g,m,transform,isCoral) {
      const mesh = new T.Mesh(g,m);
      mesh.name = name;
      mesh.userData.reefId = isCoral ? '01' : 'rock';
      mesh.userData.kind = isCoral ? 'coral' : 'rock';
      mesh.castShadow = mesh.receiveShadow = true;
      if (transform) mesh.applyMatrix4(transform);
      mesh.updateMatrixWorld();
      scene.add(mesh);
      (isCoral ? corals : rocks).push(mesh);
      return mesh;
    }
    const forms = {};
    for (const seed in data.branches) forms[seed] = unpack(data.branches[seed]);
    data.placements.forEach(([seed,trs],i) => {
      const mesh = attach(i===0?'Blue-tipped branching coral':'Acropora '+i,forms[seed],tissue,new T.Matrix4().fromArray(trs),true);
      mesh.userData.colony = i;
    });
    const main = corals[0].matrixWorld.clone();
    const aperture = attach('Radial corallites',unpack(data.cups,true),cups,main,true);
    const living = polypLayer(data.polyps,main);
    const polyp = attach('Living polyps',living.geometry,fringe,null,true);
    aperture.userData.colony = polyp.userData.colony = 0;
    polyp.castShadow = false;
    data.stones.forEach((d,i)=>attach('Limestone shelf '+(i+1),unpack(d),stone,null,false));
    return {corals,rocks,limestone,obstacles:data.obstacles,update:living.update,bindPolypPose:living.bindPolypPose};
  };
})();
