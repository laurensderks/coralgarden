/* Macro view of the main blue-tipped colony. Ring stacks are sampled from
   the original Blender colony, including its tapered axial cavities. */
(function (T) {
  'use strict';
  function bytes(value, Type) {
    const src=atob(value), dst=new Uint8Array(src.length);
    for(let i=0;i<src.length;i++)dst[i]=src.charCodeAt(i);
    return new Type(dst.buffer);
  }

  // A tile of irregular skeletal pores with pale fused ridges, smaller
  // grains and ochre inclusions. Texel spacing is about 31 micrometres.
  function coenosteum() {
    const size=384, n=24, rgb=new Uint8Array(size*size*4);
    let seed=708642;
    function rnd(){seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296}
    const points=Float32Array.from({length:n*n*4},rnd);
    const clamp=x=>Math.max(0,Math.min(1,x));
    const gauss=x=>Math.exp(-x*x);
    for(let y=0;y<size;y++)for(let x=0;x<size;x++){
      const s=x/size*Math.PI*2,t=y/size*Math.PI*2;
      const u=x*n/size+.19*Math.sin(4*t+.55*Math.cos(5*s))+.038*Math.sin(15*t+7*s);
      const v=y*n/size+.17*Math.cos(6*s-.69*Math.sin(3*t))+.031*Math.cos(13*s+8*t);
      const i=Math.floor(u),j=Math.floor(v);
      let d=20, d2=22, seedId=0;
      for(let h=j-1;h<=j+1;++h)for(let w=i-1;w<=i+1;++w){
        const id=4*((h+n)%n*n+(w+n)%n);
        const dx=u-w-.09-.82*points[id],dy=(v-h-.09-.82*points[id+1])*.92;
        const dist=dx*dx+dy*dy;
        if(dist<d){d2=d;d=dist;seedId=id;}
        else if(dist<d2)d2=dist;
      }
      d=Math.sqrt(d);
      const grain=(rnd()-.5)*.123;
      const island=.045*Math.cos(s*3-t*2)+.032*Math.sin(t*4+Math.cos(3*s))+.034*Math.sin(7*s-4*t);
      const pit=gauss(d/(.13+.17*points[seedId+2]));
      const ridge=gauss((Math.sqrt(d2)-d)/.137);
      const stain=points[seedId+3]-.5;
      const tone=.819+grain+1.14*island+.091*stain-(.286+.128*stain)*pit+.084*ridge;
      const p=(y*size+x)*4;
      rgb[p]=Math.round(255*clamp(tone));
      rgb[p+1]=Math.round(255*clamp(tone+.06*stain));
      rgb[p+2]=Math.round(255*clamp(tone+.083*stain+.05*island));
      rgb[p+3]=255;
    }
    const texture=new T.DataTexture(rgb,size,size);
    texture.name='Submillimetre coenosteum pores';
    texture.wrapS=texture.wrapT=T.RepeatWrapping;
    texture.generateMipmaps=true;
    texture.magFilter=T.LinearFilter;
    texture.minFilter=T.LinearMipmapLinearFilter;
    texture.anisotropy=4;
    texture.needsUpdate=true;
    return texture;
  }

  function colony(data){
    // Reserve space once. Each new ring has twice the native angular
    // resolution plus a duplicate for the UV seam. Interpolate the apical
    // ridges more densely so they roll smoothly into the hollow centre.
    let count=0,faces=0;
    data.forEach((d,k)=>d.lengths.forEach(length=>{
      const stacks=length+(k?4:0), n=d.sides*2;
      count+=stacks*(n+1)+2;
      faces+=stacks*2*n;
    }));
    const xyz=new Float32Array(3*count), rgb=new Float32Array(3*count);
    const uv=new Float32Array(2*count), indices=new Uint32Array(3*faces);
    const seams=[];
    let v=0,f=0;
    const tau=Math.PI*2;
    function add(a,b,c){indices[f++]=a; indices[f++]=b; indices[f++]=c;}
    function midpoint(a,b,c,d){
      return (9*(b+c)-a-d)*.0625;
    }
    for(let type=0;type<data.length;++type){
      const d=data[type], sides=d.sides,n=sides*2;
      const src=bytes(d.positions,Uint16Array), pigment=bytes(d.pigment,Uint8Array);
      const p=Float32Array.from(src,(x,i)=>d.lo[i%3]+x*d.step[i%3]);
      const paint=Float32Array.from(pigment,x=>(x/255)**2);
      let start=0;
      for(const rows of d.lengths){
        const last=rows-1, shoulder=last-4;
        const phase=start*1.37183;
        const sample=new Float32Array(n*3);
        const next=new T.Vector3(), before=new T.Vector3(), delta=new T.Vector3();
        const point=new T.Vector3(), first=new T.Vector3();
        let old=-1, length=0, texLength=0, lastRadius=0, tiles=1, bottom;
        for(let ri=0;ri<rows;ri++){
          const steps=type && ri>=shoulder && ri<last?2:1;
          for(let sub=0;sub<steps;sub++){
            const row=start+ri;
            // Interpolate around each ring without reducing the radius. Retain
            // every measured axial position, including the interior floor.
            for(let j=0;j<sides;j++)for(let k=0;k<3;k++){
              const idx=3*(row*sides+j)+k;
              sample[6*j+k]=sub?midpoint(p[idx-3*sides],p[idx],p[idx+3*sides],
                    p[idx+(ri+2<=last?6:3)*sides]):p[idx];
            }
            next.set(0,0,0);
            for(let j=0;j<sides;j++){
              for(let k=0;k<3;k++){
                const b=sample[j*6+k],c=sample[(j+1)%sides*6+k];
                sample[j*6+k+3]=midpoint(sample[(j+sides-1)%sides*6+k],b,c,sample[(j+2)%sides*6+k]);
              }
              next.add(point.fromArray(sample,6*j));
            }
            next.multiplyScalar(1/sides);
            const radius=point.fromArray(sample).distanceTo(next);
            if(old<0){
              tiles=Math.max(1,Math.round(radius*tau/.014));
              first.copy(next);
              bottom=v;
            }else{
              delta.subVectors(next,before);
              length+=delta.length();
              // Integrate distance around the rim and down the tapered inner
              // wall. A constant axial UV rate would stretch pores into lines.
              const arc=Math.hypot(delta.length(),radius-lastRadius);
              texLength+=arc*Math.min(255,tiles/(Math.PI*(radius+lastRadius)));
            }
            lastRadius=radius;
            const a=v;
            const inner=type && ri>=last-1;
            const rim=type && ri>=last-3;
            const uvZ=texLength+phase%1;
            for(let j=0;j<=n;j++){
              const angle=j*tau/n;
              const ii=3*(j%n);
              const groove=.5+.5*Math.cos(6*angle+.45*Math.sin(3*angle+phase)+phase);
              let shade=.979+.033*Math.cos(3*angle+phase+length*410)+.023*Math.sin(5*angle-phase+length*174);
              let width=1;
              if(rim){
                shade*=.958+.079*groove;
                width+=.022*(groove-.5);
              }
              if(inner){
                // Six low ridges converge inside the shadowed calice.
                width*=1-.114*groove;
                shade*=.91+.14*groove;
                if(sub)shade*=.63;
                if(ri===last)shade*=.58;
              }
              for(let k=0;k<3;k++){
                const c=k===0?next.x:k===1?next.y:next.z;
                xyz[3*v+k]=c+width*(sample[ii+k]-c);
                const base=paint[3*row+k];
                rgb[3*v+k]=shade*(sub ? .5*(base+paint[3*row+k+3]) : base);
              }
              uv[v*2]=j*tiles/n;
              uv[v*2+1]=uvZ;
              if(j && old>=0){
                const b=old+j;
                add(b-1,b,v);
                add(b-1,v,v-1);
              }
              v++;
            }
            seams.push(a,a+n);
            before.copy(next);
            old=a;
          }
        }
        // Only the base of the recess is sealed. Its upper lip has a true
        // circular opening, with continuous geometry down the inside wall.
        for(const top of [false,true]){
          const base=top?old:bottom;
          if(top&&type)next.addScaledVector(delta,.43);
          (top?next:first).toArray(xyz,v*3);
          for(let k=0;k<3;k++)rgb[3*v+k]=rgb[3*base+k]*(top&&type ? .48 : .92);
          uv[v*2]=.5*tiles;
          uv[v*2+1]=uv[2*base+1]+(top ? .08 : -.08);
          for(let j=0;j<n;j++)top?add(base+j,base+j+1,v):add(base+j+1,base+j,v);
          v++;
        }
        start+=rows;
      }
    }
    const geo=new T.BufferGeometry();
    geo.setAttribute('position',new T.BufferAttribute(xyz,3));
    geo.setAttribute('color',new T.BufferAttribute(rgb,3));
    geo.setAttribute('uv',new T.BufferAttribute(uv,2));
    geo.setIndex(new T.BufferAttribute(indices,1));
    geo.computeVertexNormals();
    const normals=geo.attributes.normal.array, joint=new T.Vector3(), end=new T.Vector3();
    for(let k=0;k<seams.length;k+=2){
      const a=3*seams[k],b=3*seams[k+1];
      joint.fromArray(normals,a).add(end.fromArray(normals,b)).normalize();
      joint.toArray(normals,a);
      joint.toArray(normals,b);
    }
    geo.computeBoundingBox();
    geo.computeBoundingSphere();
    return geo;
  }

  window.makeBranchDetail=function makeBranchDetail(reef,scene){
    const base=reef.corals[0], parent=base.material;
    const geo=colony(window.reefSweeps);
    const mat=parent.clone();
    mat.name='Acropora | living branches and hollow growth tips';
    mat.map=mat.bumpMap=coenosteum();
    mat.bumpScale=.000157;
    mat.shininess=15;
    mat.onBeforeCompile=function(shader,renderer){
      parent.onBeforeCompile.call(this,shader,renderer);
    };
    mat.customProgramCacheKey=()=>parent.customProgramCacheKey()+'|macro-branch-1';
    const mesh=new T.Mesh(geo,mat);
    mesh.name='Acropora | macro view';
    mesh.userData={...base.userData};
    // Raycaster does not consult Object3D.visible. Avoid testing the macro
    // triangles outside the active range, even in a shared pick list.
    mesh.raycast=function(ray,results){
      if(this.visible) T.Mesh.prototype.raycast.call(this,ray,results);
    };
    mesh.position.copy(base.position);
    mesh.quaternion.copy(base.quaternion);
    mesh.scale.copy(base.scale);
    mesh.receiveShadow=base.receiveShadow;
    mesh.castShadow=base.castShadow;
    mesh.visible=false;
    scene.add(mesh);
    mesh.updateMatrixWorld(true);
    const centre=geo.boundingSphere.center.clone().applyMatrix4(mesh.matrixWorld);
    const radius=geo.boundingSphere.radius*mesh.matrixWorld.getMaxScaleOnAxis();
    function update(camera){
      const near=camera.position.distanceTo(centre)-radius<(mesh.visible ? .39 : .33);
      mesh.visible=near;
      base.visible=!near;
    }
    return {mesh,update};
  };
})(window.THREE);
