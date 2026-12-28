/* One GLB active per animal. Pose lives in the simulation, never in a
   mesh or an animation mixer. The source GLBs also carry preview clips. */
window.drawLedge=function(T,habitat,life,ocean,notify,prepareSubject){
 const {group,states,dark}=habitat
 const creatures=Object.values(states)
 for(const s of creatures)if(s.food){
   const item=new T.Mesh(new T.SphereGeometry(s.id==='34'?.0035:.0046,10,7),
    new T.MeshStandardMaterial({color:0xffd28b,emissive:0xb76325}))
   item.scale.set(s.id==='34'?1.22:1.85,.77,.78)
   item.visible=false;group.add(item);s.item=item
 }
 ocean.bind(group)
 async function load(s,tier){
   if(s.pending.has(tier))return
   s.pending.add(tier)
   const name=s.id+['-far','-mid',''][tier]
   try{
     const glb=await loadReefGLB(name)
     let obj
     glb.scene.traverse(m=>{if(m.isMesh)obj=m})
     if(!obj?.morphTargetInfluences)throw Error('Missing motion controls')
     // Recreate the material with the garden renderer, which is a different
     // build of Three from the glTF reader used by the offline gallery.
     const mat=obj.material=new T.MeshStandardMaterial().copy(obj.material)
     mat.side=T.DoubleSide
     mat.roughness=s.id==='32'?.68:.44
     const ledgeFish=(s.id==='34'||s.id==='35')&&mat.transparent
     if(ledgeFish){
       // The opaque body is first in the index buffer. Depth is also used
       // by the study lens, so even a translucent fin must record its range.
       mat.depthWrite=true
       mat.forceSinglePass=true
     }
     if(mat.map)mat.map.anisotropy=4
     const shelter={value:1}
     mat.customProgramCacheKey=()=>'ledge-motion-'+s.id
     mat.onBeforeCompile=shader=>{
       shader.uniforms.shelter=shelter
       shader.fragmentShader='uniform float shelter; varying vec3 tissue;\n'+shader.fragmentShader.replace('#include <color_fragment>',[
        '#include <color_fragment>',
        'float grain=fract(52.982*fract(dot(floor(tissue.xy*5300.+tissue.z*2500.),vec2(.0671,.00584))));',
        'diffuseColor.rgb*=shelter*(.91+.17*grain);'
       ].join('\n'))
       shader.vertexShader='varying vec3 tissue;\n'+shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\ntissue=position;')
       if(ledgeFish){
         // The lower strip of the Blender atlas holds the cornea and fins.
         // Read the glTF coordinates after their vertical flip on export.
         shader.fragmentShader=shader.fragmentShader
           .replace('#include <roughnessmap_fragment>',`
             #include <roughnessmap_fragment>
             float strip=step(.72,vMapUv.y);
             float lens=strip*(1.-step(.182,vMapUv.x));
             float plates=(1.-strip)*smoothstep(.26,.38,vMapUv.x);
             float nacre=smoothstep(.09,.86,sampledDiffuseColor.g);
             roughnessFactor=mix(.5-.107*plates*nacre,.65,strip);
             roughnessFactor=mix(roughnessFactor,.25,lens);
           `)
           .replace('#include <normal_fragment_maps>',`
             #include <normal_fragment_maps>
             // Convert the pearly centres to a shallow relief, fading its
             // slope out as a scale falls below a few pixels on screen.
             vec2 grad=vec2(dFdx(nacre),dFdy(nacre));
             float stepMM=1000.*max(length(dFdx(tissue)),length(dFdy(tissue)));
             normal=normalize(normal-vec3(grad,0.)*(.086*plates/max(.17,stepMM)));
           `)
           .replace('#include <opaque_fragment>',`
             vec3 ray=reflect(-normalize(vViewPosition),normal)*mat3(viewMatrix);
             float gleam=smoothstep(.52,.83,ray.z);
             float ripple=.68+.24*sin(29.*ray.x+7.*sin(5.*ray.y))+.08*sin(76.*ray.y);
             float glint=pow(max(0.,dot(ray,normalize(vec3(-.38,-.34,1.)))),158.);
             vec3 skySheen=vec3(.55,.83,1.)*gleam*ripple;
             outgoingLight+=shelter*((.064*skySheen+.36*glint)*lens
                             +plates*nacre*(.084*skySheen+.103*glint));
             // Warm diffuse return from the thin membranes and the pale belly.
             float underside=1.-smoothstep(-.024,.012,tissue.y);
             outgoingLight+=diffuseColor.rgb*vec3(.092,.045,.026)
                            *(.41+underside+.43*(strip-lens));
             #include <opaque_fragment>
           `)
       }
       // Conform the arm undersides to the same relief as the terrace. The
       // glTF reader has Y up, and its -Z is the garden's +Y.
       if(s.id==='32')shader.vertexShader=shader.vertexShader.replace('#include <project_vertex>',[
        'vec2 q=vec2(position.x,-position.z);',
        'vec2 r=(modelMatrix*vec4(transformed,1.)).xy-vec2(3.813,2.435);',
        'float a=.0044*sin(47.*q.x+.6)*cos(39.*q.y)+.0021*sin(76.*q.y-40.*q.x);',
        'float b=.0044*sin(47.*r.x+.6)*cos(39.*r.y)+.0021*sin(76.*r.y-40.*r.x);',
        'transformed.y=mix(b,max(b,transformed.y+b-a),smoothstep(-.0005,.002,position.y-a));',
        '#include <project_vertex>'
       ].join('\n'))
       if(s.id==='31')shader.vertexShader=shader.vertexShader.replace('#include <project_vertex>',[
        'vec3 q=(modelMatrix*vec4(transformed,1.)).xyz;',
        'float h=.069+.00055*sin(52.*(q.x+1.64))*cos(63.*(q.y-2.733));',
        'transformed.y+=h-modelMatrix[3].z;',
        '#include <project_vertex>'
       ].join('\n'))
     }
     obj.userData.reefId=s.id
     obj.rotation.x=Math.PI/2
     ocean.bind(obj)
     try{await prepareSubject?.(obj)}
     catch(error){console.warn('Preparing ledge detail on first view',error)}
     obj.visible=false
     s.root.add(obj);s.models[tier]={obj,shelter}
   }catch(error){
     console.warn('Ledge asset unavailable',name,error)
     if(tier===0)load(s,1)
     if(tier===1&&!s.models[0])notify('Unable to load '+s.id+' · Open the field guide for this observation.')
   }
 }
 return {pick(list){for(const s of creatures)if(s.root.visible&&s.tier>=0)list.push(s.models[s.tier].obj)},
   update(camera,level,macro,id,wide){
     for(const s of creatures){
       const dist=camera.position.distanceTo(s.p),selected=id===s.id||wide&&s.item
       const size=s.target.userData.size,pixels=size/Math.max(.02,dist)*camera.projectionMatrix.elements[5]*innerHeight*.5
       const want=selected&&!wide||dist<Math.max(.36,2.25*size)||pixels>355?2:selected||pixels>(level?102:172)?1:0
       s.root.visible=!macro&&(selected||dist<4.4)
       if(s.item){
         s.item.visible=s.available&&s.root.visible
         s.item.position.copy(s.food)
       }
       if(!s.root.visible)continue
       if(!s.models[0]&&s.tier<0)load(s,0)
       if(want>s.tier)load(s,want)
       const tier=[2,1,0].find(i=>s.models[i])
       if(tier==null)continue
       if(tier!==s.tier&&s.tier>=0)s.models[s.tier].obj.visible=false
       s.tier=tier
       const {shelter,obj}=s.models[tier]
       obj.visible=true
       shelter.value=(s.item?1-.41*T.MathUtils.smoothstep(s.p.y,2.22,2.57):s.id==='33'?1-.63*habitat.shade.value.z:1)*(1+.69*dark.value)
       for(let i=0;i<s.weights.length;i++)obj.morphTargetInfluences[i]=s.weights[i]
     }
   }}
}
