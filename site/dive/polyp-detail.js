/* Close-range Acropora tissue. Each cup and all twelve tentacle endpoints
   come from the Blender model. Extension, thickness, timing and response strengths are illustrative. */
(function () {
  'use strict';
  const T = window.THREE, V = T.Vector3, tau = 2*Math.PI;
  const clamp = x => Math.max(0, Math.min(1, x));

  window.makePolypDetail = function makePolypDetail(reef, scene) {
    const coarse = reef.corals.find(m => m.name === 'Living polyps');
    if (!coarse) throw Error('Expected the foreground living tissue layer');
    const colony = reef.corals[0];
    colony.updateWorldMatrix(true,false);
    const world = colony.matrixWorld;
    const pack = window.reefAssets.polyps;
    const decode = s => Uint8Array.from(atob(s),ch=>ch.charCodeAt(0));
    const samples = new Float32Array(decode(pack.xyz).buffer), colours = decode(pack.c);
    const count = samples.length / 39;
    const perCup = 25 + 12*17; // oral disc, then four smooth rings and an end cap per tentacle
    const n = count * perCup;
    const relative = new Float32Array(3*n), normals = new Float32Array(3*n);
    const pigment = new Float32Array(3*n), positions = new Float32Array(3*n);
    const flex = new Float32Array(n), indices = new Uint32Array(count*372*3);
    const centres = [], pulses = new Float32Array(count);
    const scale = new Float32Array(count), adjust = new Float32Array(count);
    const u = new V(), v = new V(), axis = new V(), tangent = new V();
    const radial = new V(), side = new V(), edge = new V(), stem = new V();
    const base = new V(), bend = new V(), end = new V(), temp = new V(), norm = new V();
    const tips = Array.from({length:12},()=>new V());
    const red = [0,0,0], tipTint = [1,.9,.78];
    let vertex = 0, cursor = 0;
    const face = (a,b,c) => {
      indices[cursor++]=a; indices[cursor++]=b; indices[cursor++]=c;
    };
    function put(point, normal, light, pearl, sway) {
      const j = vertex*3;
      point.toArray(relative,j);
      normal.toArray(normals,j);
      for(let k=0;k<3;k++) pigment[j+k] = light*(red[k]*(1-pearl)+tipTint[k]*pearl);
      flex[vertex++] = sway;
    }
    for(let i=0;i<count;i++) {
      const start = i*39, first = vertex;
      const centre = new V().fromArray(samples,start).applyMatrix4(world);
      centres.push(centre);
      for(let j=0;j<3;j++) red[j]=colours[i*3+j]/255;
      // Recover the local frame from the first angular harmonic. Opposing
      // tentacles cancel the original current's lean and individual lengths.
      u.set(0,0,0); v.set(0,0,0);
      for(let j=0;j<12;j++) {
        const theta=tau*j/12;
        tips[j].fromArray(samples,start+3+j*3).applyMatrix4(world).sub(centre);
        u.addScaledVector(tips[j],Math.cos(theta)/6);
        v.addScaledVector(tips[j],Math.sin(theta)/6);
      }
      const r=scale[i]=(u.length()+v.length())*.5;
      axis.crossVectors(u,v).normalize();
      u.normalize(); v.crossVectors(axis,u).normalize();
      // A low, domed oral disc with a small central depression, rim folds
      // and a continuous attachment for the tentacle bases.
      put(temp.copy(axis).multiplyScalar(.046*r),axis,.22,.02,0);
      for(let ring=0;ring<2;ring++) for(let j=0;j<12;j++) {
        const theta=tau*j/12;
        radial.copy(u).multiplyScalar(Math.cos(theta)).addScaledVector(v,Math.sin(theta));
        temp.copy(axis).multiplyScalar((ring?.105:.171)*r).addScaledVector(radial,(ring?.43:.125)*r);
        norm.copy(axis).addScaledVector(radial,ring?.29:-.32).normalize();
        put(temp,norm,(ring?.77:.50)*(j%2?.91:1.09),.09,.008);
        if(!ring) {
          const a=first+1+j,b=first+1+(j+1)%12;
          face(first,a,b); face(a,a+12,b+12);face(a,b+12,b);
        }
      }
      for(let j=0;j<12;j++) {
        const theta=tau*j/12, root=vertex;
        radial.copy(u).multiplyScalar(Math.cos(theta)).addScaledVector(v,Math.sin(theta));
        side.crossVectors(axis,radial).normalize();
        base.copy(radial).multiplyScalar(.337*r).addScaledVector(axis,.080*r);
        // Respect the original azimuth and different lengths. The quadratic
        // centreline rises steeply out of the cup, then opens towards the light.
        end.copy(tips[j]).addScaledVector(axis,.30*r).addScaledVector(side,.134*r*Math.sin(i*.74+theta*3.0));
        bend.copy(base).addScaledVector(axis,.81*end.dot(axis))
          .addScaledVector(radial,.096*r).addScaledVector(side,.137*r*Math.cos(i*2.35+j*1.82));
        const thickness=r*(.141+.016*Math.sin(i*2.66+j*1.74));
        const lean=1+.093*Math.sin(1.3*i+theta);
        for(let ring=0;ring<4;ring++) {
          const t=[0,.36,.71,.936][ring], w=1-t;
          stem.copy(base).multiplyScalar(w*w).addScaledVector(bend,2*t*w).addScaledVector(end,t*t);
          tangent.copy(bend).sub(base).multiplyScalar(w)
            .addScaledVector(temp.copy(end).sub(bend),t).normalize();
          edge.crossVectors(tangent,side).normalize();
          const radius=thickness*[1,.89,.78,.68][ring];
          for(let k=0;k<4;k++) {
            const a=k*Math.PI*.5+theta*.5;
            norm.copy(side).multiplyScalar(Math.cos(a)).addScaledVector(edge,Math.sin(a));
            temp.copy(stem).addScaledVector(norm,radius);
            norm.addScaledVector(tangent,ring===3?.44:.036).normalize();
            put(temp,norm,.68+.40*t,.06+.53*t*t,t*t*lean);
            if(ring) {
              const p=root+4*(ring-1)+k, q=root+4*(ring-1)+(k+1)%4;
              face(p,q,q+4);face(p,q+4,p+4);
            }
          }
        }
        put(end,tangent,1.13,.74,lean);
        for(let k=0;k<4;k++) face(root+12+k,root+12+(k+1)%4,root+16);
      }
      for(let k=first;k<vertex;k++) {
        const j=k*3;
        positions[j]=centre.x+relative[j];
        positions[j+1]=centre.y+relative[j+1];
        positions[j+2]=centre.z+relative[j+2];
      }
      adjust[i]=.87+.23*Math.sin(i*2.947);
    }
    const g=new T.BufferGeometry();
    const pos=new T.BufferAttribute(positions,3).setUsage(T.DynamicDrawUsage);
    g.setAttribute('position',pos);
    g.setAttribute('normal',new T.BufferAttribute(normals,3));
    g.setAttribute('color',new T.BufferAttribute(pigment,3));
    g.setIndex(new T.BufferAttribute(indices,1));
    g.computeBoundingSphere();
    g.boundingSphere.radius+=.001;
    const material=new T.MeshPhongMaterial({
      name:'Living tissue | translucent tips', vertexColors:true,
      specular:0x323637, shininess:24, emissive:0x100c09, emissiveIntensity:.56,
      transparent:true, opacity:.78, depthWrite:true, side:T.FrontSide
    });
    const mesh=new T.Mesh(g,material);
    mesh.name='Acropora | tentacles and oral discs';
    mesh.userData={reefId:'01',kind:'coral',colony:0,polyps:count};
    mesh.visible=false;
    mesh.receiveShadow=true;
    mesh.castShadow=false;
    mesh.raycast=function(raycaster,hits) {
      if(this.visible) T.Mesh.prototype.raycast.call(this,raycaster,hits);
    };
    scene.add(mesh);

    const eye=new V(), gaze=new V(), delta=new V();
    const bounds=new T.Box3().setFromPoints(centres);
    const reach=bounds.clone().expandByScalar(.105),touch=bounds.clone().expandByScalar(.0032);
    const closeFish=[],closeFood=[];
    const setWide=reef.bindPolypPose?.(), water=new V();
    const flowX=new Float32Array(count).fill(-.082);
    const flowY=new Float32Array(count), flowZ=new Float32Array(count);
    let last=-1, lastPose=-1, driftX=-.082, driftY=0;
    function inRange(camera) {
      camera.getWorldPosition(eye);
      camera.getWorldDirection(gaze);
      const range=(mesh.visible?.335:.270)*Math.max(.75,Math.min(1.4,camera.zoom||1));
      if(g.boundingSphere.distanceToPoint(eye)>range) return false;
      const half=Math.tan(.5*T.MathUtils.degToRad(camera.fov||32))*Math.hypot(1,camera.aspect||1);
      const limit=1/Math.sqrt(1+(half+.23)**2);
      for(const centre of centres) {
        delta.subVectors(centre,eye);
        const d2=delta.lengthSq();
        if(d2<range*range && delta.dot(gaze)>limit*Math.sqrt(d2)) return true;
      }
      return false;
    }
    // Only the live environment supplies temporal inputs. An optional fourth
    // argument lets a shared detail controller explicitly select the tier.
    function update(time,fish,camera,enabled,particles=[],school) {
      const wasNear=mesh.visible;
      const active=typeof enabled==='boolean' ? enabled : wasNear||inRange(camera);
      mesh.visible=active;
      coarse.visible=!active;
      if(time===last && wasNear===active) return;
      const dt=last<0 ? 1/30 : Math.min(.15,Math.max(0,time-last));
      last=time;
      const local=typeof school?.current==='function', mix=1-Math.exp(-dt*3.8);
      if(!local) {
        let fx=0,fy=0,num=0;
        for(const f of fish) if(f.water) {fx+=f.water.x;fy+=f.water.y;num++;}
        if(num) {
          driftX+=(fx/num-driftX)*mix;driftY+=(fy/num-driftY)*mix;
        }
      }
      // Keep the response history even while using the distant representation.
      // Approach is brisk. Recovery takes longer and varies from cup to cup.
      const renderPose=(active || setWide) && (wasNear!==active || time-lastPose>=.022 || time<lastPose);
      // The per-cup tests are unchanged. Exclude swimmers and particles
      // beyond the reach of even the outermost tentacle once per frame.
      closeFish.length=closeFood.length=0;
      for(const f of fish)if(reach.containsPoint(f.position))closeFish.push(f.position);
      for(const p of particles)if(touch.containsPoint(p))closeFood.push(p);
      for(let i=0;i<count;i++) {
        const c=centres[i];
        if(local) {
          // Sample in world metres, independently of fish locations or camera.
          school.current(c,water);
          flowX[i]+=(water.x-flowX[i])*mix;
          flowY[i]+=(water.y-flowY[i])*mix;
          flowZ[i]+=(water.z-flowZ[i])*mix;
        }
        let d2=.105**2;
        for(const p of closeFish) d2=Math.min(d2,c.distanceToSquared(p));
        const x=clamp((.105-Math.sqrt(d2))/.070);
        // Only particles reaching this cup trigger a small local response.
        // They keep drifting. This is not counted as a confirmed meal.
        let contact=0;
        for(const p of closeFood){
          if(Math.abs(p.x-c.x)>.0032||Math.abs(p.y-c.y)>.0032)continue;
          if(c.distanceToSquared(p)<.0032**2){contact=.31;break}
        }
        const target=Math.max(contact,.53*x*x*x*(10+x*(6*x-15)));
        const rate=target>pulses[i]?10.8:1.38;
        pulses[i]+=(target-pulses[i])*(1-Math.exp(-rate*adjust[i]*dt));
        if(!renderPose) continue;
        const f=(1-pulses[i])*(.79+.21*(school&&window.reefRhythm?reefRhythm(school,'01',c.x*9):reef.ledge?.dark.value||0)), amp=scale[i]*f*f;
        const a=43*c.y+23*c.x-17*c.z, b=57*c.x-27*c.y+36*c.z;
        // Coherent travelling swells plus small local eddies. The attached
        // foot stays fixed. Flex increases quadratically towards the tip.
        const sway=Math.sin(1.47*time+a+.33*Math.sin(.61*time+b));
        const eddy=Math.cos(2.09*time+b+.24*Math.cos(.93*time+a));
        const dx=amp*(1.13*(local?flowX[i]:driftX)+.078*sway+.022*eddy);
        const dy=amp*(1.13*(local?flowY[i]:driftY)+.063*eddy+.020*Math.sin(time*1.16+a+b));
        const dz=amp*(1.13*(local?flowZ[i]:0)+.017*sway-.012*eddy);
        if(!active) {
          setWide(i,f,dx,dy,dz);
          continue;
        }
        for(let k=i*perCup;k<(i+1)*perCup;k++) {
          const j=k*3, w=flex[k];
          positions[j]=c.x+relative[j]*f+dx*w;
          positions[j+1]=c.y+relative[j+1]*f+dy*w;
          positions[j+2]=c.z+relative[j+2]*f+dz*w;
        }
      }
      if(renderPose) { if(active) pos.needsUpdate=true; lastPose=time; }
    }
    return {mesh,update,centres,pulses};
  };
})();
