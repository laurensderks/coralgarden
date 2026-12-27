/* Tevy's CC0 reef limestone, packed by blender-test/limestone/pack.cjs.
   Each ledge remains one indexed mesh for culling, picking and animal contact. */
window.makeLimestone = function (T, bytes) {
  const {diffuse, relief, forms} = window.reefStoneAssets;
  const shapes = forms.map(f => ({
    p: Float32Array.from(bytes(f.p, Int16Array), v => v / 32767),
    faces: bytes(f.f, Uint16Array)
  }));
  function texture(source, color) {
    if (typeof document==='undefined') return null; // Node contact tests
    const t = new T.TextureLoader().load('data:image/webp;base64,' + source);
    t.wrapS = t.wrapT = T.RepeatWrapping;
    if (color) t.colorSpace = T.SRGBColorSpace;
    t.name = color ? 'Coralline limestone' : 'Limestone normal XY and cavity';
    return t;
  }
  const crust = texture(diffuse, true), pores = texture(relief, false);
  const material = new T.MeshPhongMaterial({
    name:'Reef limestone', vertexColors:true, specular:0x131716, shininess:9
  });
  material.defines = {REEF_LIMESTONE:1};

  // Project along three axes in metres. The old oblique UVs stretch on cliffs
  // and the fitted burrow, where several slopes can meet at a single point.
  function shade(shader) {
    shader.uniforms.crust = {value:crust};
    shader.uniforms.pores = {value:pores};
    shader.fragmentShader = 'uniform sampler2D crust, pores;\n' + shader.fragmentShader
      .replace('#include <color_fragment>', `
        vec3 rockN = inverseTransformDirection(normalize(vNormal), viewMatrix);
        // Bias the projection away from edge-on facets on chipped rims.
        vec3 planeN = normalize(cross(dFdx(marineP), dFdy(marineP)));
        vec3 weight = mix(rockN * rockN, planeN * planeN, .31);
        weight = weight * weight * weight;
        weight /= max(dot(weight, vec3(1.)), .00001);
        vec3 qRock = marineP * 1.87;
        vec2 uvX = qRock.yz + vec2(.49,.37);
        vec2 uvY = qRock.xz + vec2(.82,.06);
        vec2 uvZ = qRock.xy;
        vec3 stone = texture2D(crust, uvX).rgb * weight.x
                    + texture2D(crust, uvY).rgb * weight.y
                    + texture2D(crust, uvZ).rgb * weight.z;
        vec3 xp = texture2D(pores, uvX).rgb;
        vec3 yp = texture2D(pores, uvY).rgb;
        vec3 zp = texture2D(pores, uvZ).rgb;
        float cavity = dot(weight, vec3(xp.b, yp.b, zp.b));
        vec3 relief = vec3(0., xp.rg * 2. - 1.) * weight.x
                    + vec3(yp.r * 2. - 1., 0., yp.g * 2. - 1.) * weight.y
                    + vec3(zp.rg * 2. - 1., 0.) * weight.z;
        // Keep the animal contact shadows and green grazing caps painted
        // into the geometry, without the broad magenta vertex bands.
        float turfMask = smoothstep(.03, .087, vColor.g - vColor.r);
        vec3 rockTint = mix(vec3(1.04,1.01,.95), vec3(.52,1.02,.36), turfMask);
        float sunward = .78 + .22 * rockN.z;
        float bed = smoothstep(-.265,-.195,marineP.z);
        float occlusion = .52 + 1.67 * dot(vColor.rgb, vec3(.32,.50,.18));
        // A second, finer repeat breaks up the larger pits at macro range.
        vec3 scaleDetail = texture2D(crust, (qRock.xy + vec2(.41,-.72)*qRock.z) * 4.7).rgb;
        stone *= clamp(.51 + 2.15*scaleDetail, .41, 1.42);
        diffuseColor.rgb = stone * rockTint * sunward * occlusion * (.57+.43*bed) * (.22+.78*cavity);
      `)
      .replace('#include <normal_fragment_maps>', `
        vec3 grainN = normalize(rockN + 1.28 * (relief - rockN * dot(rockN, relief)));
        normal = normalize(mat3(viewMatrix) * grainN);
      `);
  }

  // Seed-dependent shoulders and broken plates interrupt the regular row
  // of coral bases. All parts share the parent geometry and its draw call.
  function ledge(rx, ry, rz, seed, turf, flat) {
    const xyz = [], color = [], faces = [];
    const {smoothstep} = T.MathUtils;
    let state = Math.imul(seed, 16777619) >>> 0;
    const rand = () => (state = (Math.imul(state,1664525)+1013904223) >>> 0) / 4294967296;
    function add(shape, angle, x, y, z, w, d, h, primary) {
      const {p, faces:idx} = shapes[shape];
      const start = xyz.length / 3, c = Math.cos(angle), s = Math.sin(angle);
      const grade = .78 + rand()*.22, tilt = (rand()-.5)*.36;
      for (let i=0; i<p.length; i+=3) {
        const a = p[i], b = p[i+1], u = p[i+2];
        const r = Math.hypot(a,b);
        let high = u, spread = 1;
        if (primary) {
          // Soften the crown into a seat of the original height. The
          // planting and grazing raycasts use the resulting triangles.
          high += (1-u) * smoothstep(u,.04,.88) * (flat ? .82 : .36);
          high += (1-high) * (1-smoothstep(r,.08,.36)) * smoothstep(u,0,.38);
          spread += .13 * smoothstep(u,-.22,.5) - .16 * smoothstep(u,.63,1);
          // A massive coral encrusts a broad seat. Redistribute the crown
          // by polar angle so even short facets carry the outer growth rim.
          // Keep the chipped flanks and the existing indexed stone.
          if (flat==='mound' && u>0) {
            const t=Math.atan2(r,u)*2/Math.PI, blend=1-smoothstep(t,.61,.98);
            const rough=Math.sin(14*a+5*b)*Math.cos(11*b-3*a);
            const lip=1.01*Math.sin(Math.min(1,t/.84)*Math.PI/2);
            spread+=blend*(lip*(1+.044*rough)/Math.max(r,.00001)-spread);
            high+=blend*(1.014+.047*rough*smoothstep(t,.19,.53)-high);
            high-=.14*smoothstep(t,.60,.81)*(1-smoothstep(t,.81,1));
          }
        } else high += tilt*a;
        const px = x + spread*(w*a*c-d*b*s), py = y + spread*(w*a*s+d*b*c);
        const pz = z + high*h;
        xyz.push(px*rx, py*ry, pz*rz);
        const cap = turf ? smoothstep(pz,.51,.94) : 0;
        const contact = flat==='mound' ? 1-.53*smoothstep(pz,.71,.99)*(1-smoothstep(r,.53,.89)) : 1;
        const shade = contact * grade * (.53 + .47*smoothstep(pz,-.57,.85)) *
          (seed===5 ? 1-.68*Math.exp(-2.6*(px*px+py*py)) : 1);
        color.push((.25-.16*cap)*shade,(.173+.10*cap)*shade,(.109-.072*cap)*shade);
      }
      for (const v of idx) faces.push(start+v);
    }
    const angle = rand()*Math.PI*2;
    add(seed%3===0 || seed>100 || rx<.18 ? 1 : 0,angle,0,0,0,1,1,1,true);
    const count = 3+Math.floor(3*rand());
    for (let i=0; i<count; i++) {
      const a = angle+i*2.39996, side = .69+rand()*.16;
      const h = .24+.3*rand(), z = Math.min(.75-h, .42-rand()*.96);
      add(i===0 ? 2 : 3+i%2, a+1.32, side*Math.cos(a),side*Math.sin(a),z,
          .33+.31*rand(),.19+.22*rand(),h,false);
    }
    const g = new T.BufferGeometry();
    g.setAttribute('position',new T.Float32BufferAttribute(xyz,3));
    g.setAttribute('color',new T.Float32BufferAttribute(color,3));
    g.setIndex(faces);
    g.computeVertexNormals();
    return g;
  }

  // Each crevice is an actual gap. Scale and rotate the underlying stone
  // before the cave is sampled for feeding lanes and the urchin's spines.
  function outcrop(w, h, depth, key) {
    const plate = key>17;
    const shape = shapes[plate ? 2+key%2 : w>.6 ? 0 : 1];
    const g = new T.BufferGeometry(), xyz = new Float32Array(shape.p.length);
    const a = key*2.39996, c = Math.cos(a), s = Math.sin(a);
    for (let i=0; i<xyz.length; i+=3) {
      const x = shape.p[i], y = shape.p[i+1], z = shape.p[i+2];
      const u = x*c-y*s, v = x*s+y*c;
      const shift = .065*Math.sin(7*u+key+4*z)*Math.cos(8*v-3*z);
      const spread = 1+shift+.12*(1-u*u-v*v);
      xyz[i] = w*u*spread;
      xyz[i+1] = h*v*spread;
      xyz[i+2] = depth*(z+shift+.13*z*(1-z*z)+(plate ? .27*c*u : 0));
    }
    g.setAttribute('position',new T.BufferAttribute(xyz,3));
    g.setIndex(new T.BufferAttribute(shape.faces,1));
    return g;
  }
  return {material, shade, ledge, outcrop};
};
