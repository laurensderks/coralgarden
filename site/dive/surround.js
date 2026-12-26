/* Outer shelves of the 5 × 4 metre dive. Reuse the original Blender garden's
   rock islands, colony growth axes, pigments and material instances. */
(function () {
  'use strict';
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

  // Each source branch is a series of rings ending with an axial cap.
  // Retain the base, bend and coloured growth tip. Use original normals at
  // the reduced ring samples so adjacent faces still shade continuously.
  function outerColony(g) {
    const a = g.attributes, idx = g.index.array;
    const p=[], n=[], c=[], uv=[], faces=[];
    for (let i=0; i<idx.length;) {
      const base=idx[i], stride=idx[i+2]-base-1;
      if (![6,7,9,11].includes(stride)) throw Error('Unexpected coral sweep');
      let rows=1;
      while (idx[i+2]-idx[i]-1===stride) {
        rows++;
        i+=6*(stride-1);
      }
      i+=3*(stride-3);
      const tip=stride===6 || stride===9;
      const last=rows-1-(stride===9 ? 2 : 0);
      const sides=tip ? 4 : 5;
      const near = new V().fromBufferAttribute(a.position,base);
      const end = new V().fromBufferAttribute(a.position,base+last*stride);
      const rowList = tip && near.distanceTo(end)<.044 ?
        [0,Math.round(last*.58),last] : [0,Math.round(last*.36),Math.round(last*.71),last];
      const cap = p.length/3 + (sides+1)*(rowList.length-1);
      for (const r of rowList) {
        const origin=p.length/3;
        for (let j=0; j<=sides; j++) {
          const k=base+r*stride+Math.round(j*(stride-1)/sides);
          p.push(a.position.getX(k),a.position.getY(k),a.position.getZ(k));
          n.push(a.normal.getX(k),a.normal.getY(k),a.normal.getZ(k));
          c.push(a.color.getX(k),a.color.getY(k),a.color.getZ(k));
          uv.push(a.uv.getX(k),a.uv.getY(k));
          if (r && j<sides) {
            const b=origin+j, prev=b-sides-1;
            faces.push(prev,prev+1,b+1,prev,b+1,b);
          }
        }
      }
      for (let k=1;k<sides-1;k++) faces.push(cap,cap+k,cap+k+1);
    }
    return geometry(p,n,c,uv,faces);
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
    const colonies=reef.corals.slice(0,3).map(o=>outerColony(o.geometry));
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
        const body=new T.Mesh(colonies[form],reef.corals[0].material);
        body.position.copy(hit.point);
        body.position.z-=.031*scale;
        body.scale.set(scale,scale*(.93+.19*rand()),scale*(.84+.24*rand()));
        body.rotation.set((rand()-.5)*.22,(rand()-.5)*.26,rand()*Math.PI*2);
        body.name='Outer Acropora '+(colony+1);
        body.userData={reefId:'01',kind:'coral',outer:true,colony:colony++};
        body.castShadow=body.receiveShadow=true;
        scene.add(body); body.updateMatrixWorld(); reef.corals.push(body);
        const box=new T.Box3().setFromObject(body,true);
        const centre=box.getCenter(new V()), radius=box.getSize(new V()).multiplyScalar(.56);
        reef.obstacles.push([...centre.toArray(),...radius.toArray()]);
      }
    }
    reef.outerShelves=clusters.length;
    return reef;
  };
})();
