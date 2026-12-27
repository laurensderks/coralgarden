/* Blue excitation seen through a viewing filter. Values are display
   approximations, not calibrated emission spectra. See the species and
   footage notes in Publish/night-review/Fluorescence.md. */
window.coralFluorescence=function(T,u,depth,reef,garden,branches,cups,skin){
 const fx=new T.Scene()
 fx.background=new T.Color(0)
 const types=new Set(['01','04','11','12','16','17','21','22','23'])
 const studies=garden.meshes.filter(m=>types.has(m.userData.reefId))
 const plots=(garden.beds?.meshes||[]).filter(m=>types.has(m.userData.reefId))
 const masks=new Map(),materials=new WeakMap()
 const fields=`varying vec3 flRest,flNormal,flView;
 varying vec4 flTint;
 varying vec2 flMark;`
 // Pigment varies on several spatial scales, but never moves or pulses
 // independently of the tissue. Fade the finest scale before it aliases.
 const output=fields+depth+`
 #if SPECIES == 1
 uniform sampler2D flPores;
 #endif
 float cell(vec3 x){
   vec3 p=fract(x*.1031);
   p+=dot(p,p.zyx+31.32);
   return fract((p.x+p.y)*p.z);
 }
 float clump(vec3 p){
   vec3 i=floor(p),f=fract(p);
   f=f*f*(3.-2.*f);
   vec3 x=vec3(1,0,0),y=x.zxy,z=x.yzx;
   return mix(mix(mix(cell(i),cell(i+x),f.x),mix(cell(i+y),cell(i+y+x),f.x),f.y),
              mix(mix(cell(i+z),cell(i+z+x),f.x),mix(cell(i+z+y),cell(i+z+y+x),f.x),f.y),f.z);
 }
 void main(){
   float z=-flView.z;
   vec2 uv=gl_FragCoord.xy*px;
   float flux=beam(uv,z);
   float footprint=length(fwidth(flRest));
   // Depth from the original, fully animated dive includes passing fish,
   // sediment, neighbouring branches and the rims of coral cups.
   // At an oblique surface the resolved MSAA sample can be displaced
   // by a fraction of a pixel. Keep the tolerance below a cup diameter.
   float bias=.00004+.000055*z*z+min(.0011,.68*fwidth(z)+.00031*z);
   if(flux<.00012||z>sceneZ()+bias)discard;
   float cosine=abs(dot(normalize(flNormal),normalize(flView)));
   float incidence=.085+.915*pow(cosine,.79);
   float flex=clamp(flTint.a,0.,1.);
   float variant=flMark.x;
   float crown=flMark.y;
   float coarse=clump(flRest*26.75);
   float stipple=mix(.5,clump(flRest*191.),1.-smoothstep(.002,.009,footprint));
   vec3 tilted=(2.*(flRest.yzx+flRest.zxy)-flRest)/3.;
   float fine=mix(.5,clump(tilted*1280.),1.-smoothstep(.00019,.0012,footprint));
   float mottling=(.36+1.15*coarse)*(.60+.76*stipple)*(.78+.40*fine);
   vec3 dye=flTint.rgb;
   float value=dot(dye,vec3(.33,.55,.12));
   // A weak deep-red contribution from algal chlorophyll is distinct
   // from host fluorescence. Most of it is lost to water and the eye.
   vec3 chlorophyll=vec3(.023,.00024,.00013)*exp(-.91*z);
   vec3 cyan=vec3(.029,.86,1.);
   vec3 jade=vec3(.013,1.,.127);
   vec3 lime=vec3(.265,1.,.011);
   vec3 response=vec3(0.);
   #if SPECIES == 1
     // The pore map is the one used by daylight inspection. Sample it
     // in the same frame so that even a stationary macro shot resolves
     // fused ridges instead of revealing the lattice of the pigment noise.
     vec3 n=normalize((vec4(flNormal,0.)*viewMatrix).xyz);
     vec3 p=flRest*1000.;
     vec3 q=p+.084*sin(p.yzx*2.37+.73*cos(p.zxy*2.));
     vec3 samplePores=vec3(texture2D(flPores,q.yz*.118).g,
                           texture2D(flPores,q.xz*.118).r,
                           texture2D(flPores,q.xy*.118).b);
     float pores=dot(n*n,samplePores)-.817;
     mottling*=clamp(1.+2.2*pores,.38,1.39);
     // A. nasuta. Cool short-wavelength emission. The tips, hood rims
     // and soft parts have independent masks in the original 3D rig.
     float tip=smoothstep(.53,2.45,dye.b/max(.018,dye.r));
     float edge=.14*smoothstep(.28,.68,value);
     #ifdef HOOD
       edge=flex*.73*smoothstep(.42,.95,dye.r);
       tip=.27;
     #elif defined(JOINED)
       tip=dye.r;
       edge=.76*dye.g*(1.-.91*dye.b);
     #elif defined(POLYP)
       edge=.51*smoothstep(.40,.82,value);
       tip=.27;
     #elif defined(NURSERY)
       edge+=.62*flex;
     #endif
     float pigment=.065+.43*tip+edge+.093*crown;
     #ifdef SATELLITE
       // Where cups grow out of the branch the tissue is continuous.
       // Keep the recessed floor dark even on blue axial growth.
       pigment*=mix(.14,1.,smoothstep(0.,.51,flex))+.52*smoothstep(.6,.97,flex);
     #elif defined(JOINED)
       pigment*=1.-.82*dye.b;
     #elif defined(HOOD)
       pigment*=.20+.80*smoothstep(.43,.99,dye.r);
     #endif
     response=mix(cyan,jade,.06+.34*variant)*pigment*(.25+.85*variant);
     chlorophyll*=.24;
   #elif SPECIES == 4
     // Porites lobata. Small, irregularly spaced raised cup lips. Leave
     // the calices dark. Injury-associated red rings are not modelled.
     float lip=smoothstep(.55,.81,value);
     float polyp=max(.78*flex,lip*lip);
     response=mix(cyan,jade,.33+.56*variant)*(.025+.67*polyp)*(.21+.93*variant);
     chlorophyll*=.63;
   #elif SPECIES == 11
     // A quiet table colony. The genus-level estimate is strongest
     // along the growing rim and short upward branchlets.
     float rim=smoothstep(.46,.74,value);
     float growth=smoothstep(.47,.95,crown);
     response=mix(cyan,jade,.48)*(.028+.12*growth*rim+.66*flex+.11*rim*rim);
     chlorophyll*=.59;
   #elif SPECIES == 12
     // Green phenotype of P. damicornis. Polyps retain their real
     // retraction response to passing fish and water movement.
     float polyp=max(flex,smoothstep(.63,.83,value)*.54);
     float bright=.016+.038*crown+1.36*polyp*polyp;
     response=mix(jade,lime,.21+.58*variant)*bright*(.1+.92*variant);
     chlorophyll*=1.64-1.47*polyp;
   #elif SPECIES == 16
     // Goniopora. Highlight the ends of individual tentacles while
     // allowing the columns and the central mouths to stay in shadow.
     float tip=max(flex*flex,smoothstep(.64,.94,value)*.57);
     response=mix(lime,jade,.24)*(.002+.016*crown+.62*tip)*smoothstep(.25,.65,crown);
     chlorophyll*=.75-.44*tip;
   #elif SPECIES == 17
     // Sarcophyton. Folded capitulum with scattered feathery polyps.
     float cap=smoothstep(.38,.82,crown);
     response=mix(jade,lime,.32)*cap*(.002+.012*cap+.84*flex*flex);
     chlorophyll*=.33*cap;
   #elif SPECIES == 21
     // A. muricata. Green tissue on the long branches, graded towards
     // axial growth and around exposed radial cups.
     float lip=smoothstep(.57,.88,value);
     response=mix(jade,lime,.015+.12*variant)*(.039+.105*crown+.57*lip*lip+.76*flex)*(.19+.88*variant);
     chlorophyll*=.35;
   #elif SPECIES == 22
     // P. daedalea. Daylight pigment separates the winding oral valleys
     // from the high walls. The blue signal is subdued by the filter.
     float valley=smoothstep(-.04,.095,dye.g-dye.r);
     float disc=valley*smoothstep(.19,.49,dye.g)*(.33+1.53*stipple*stipple);
     response=mix(cyan,jade,.085)*(.003+.19*disc+.17*flex);
     chlorophyll*=1.-.88*valley;
   #elif SPECIES == 23
     // Fungia. Follow the actual radial septa and tentacles. Keep
     // the deep central mouth and underside of the disc dark.
     float rib=smoothstep(.29,.54,value);
     float oral=smoothstep(.004,.016,length(vec2(flRest.x,flRest.y)));
     response=mix(jade,lime,.43*stipple)*(.006+.27*rib*rib+.70*flex)*oral;
     chlorophyll*=oral*(1.-.61*rib);
   #endif
   // The narrow bright centre falls away much faster than the
   // blue fringe. Preserve the large areas outside the spot.
   float energy=flux*(1.38+2.45*smoothstep(.025,.70,flux));
   vec3 radiance=(response+chlorophyll)*incidence*energy*mottling;
   // Smooth shoulder in linear light, without a screen-space glow.
   radiance/=1.+.94*max(radiance.r,max(radiance.g,radiance.b));
   gl_FragColor=vec4(radiance,1.);
   #include <colorspace_fragment>
 }`
 // Use the source vertex shader, including its live current, feeding,
 // visitor and withdrawal uniforms. A flat copy misses the tentacles
 // whenever the original vertex shader moves them.
 function pigment(o,id){
   const original=o.material
   if(materials.has(original))return materials.get(original)
   const attr=o.geometry.attributes
   const nursery=o.userData.bed!=null,hood=o.isInstancedMesh&&!nursery
   const joined=o.userData.joined,polyp=o.userData.polyps||o.name==='Living polyps'
   const marked=attr.pigment&&original.customProgramCacheKey().includes('discovery')
   const satellite=o.userData.satellite
   const flags=(nursery?'NURSERY':hood?'HOOD':joined?'JOINED':polyp?'POLYP':satellite?'SATELLITE':'')
   const mat=original.clone()
   mat.name='Fluorescence '+id
   mat.transparent=false;mat.depthWrite=true;mat.depthTest=true
   mat.customProgramCacheKey=()=>['fluorescent',id,flags,original.customProgramCacheKey()].join('/')
   mat.onBeforeCompile=(s,renderer)=>{
     original.onBeforeCompile(s,renderer)
     Object.assign(s.uniforms,u)
     if(id==='01')s.uniforms.flPores={value:branches.mesh.material.map}
     if(satellite)s.vertexShader='attribute float flCup;\n'+s.vertexShader
     const h=({ '04':.214,'11':.075,'12':.162,'16':.134,'17':.165,'21':.329,'22':.13,'23':.032 })[id]||.21
     const colony=o.userData.colony
     let variant=.78
     if(id==='04')variant=o.scale.x<.8?.18:.83
     if(id==='12')variant=o===garden.station.grove?.19:.92
     // Different colonies can share a compiled program. Store the
     // individual pigment strength in the material's uniforms.
     s.uniforms.flVariant={value:variant}
     // Shared material across satellite colonies. Choose a stable morph
     // from the holdfast, never from instance order or camera distance.
     const fixed=nursery?'fract(dot(instanceMatrix[3].xy,vec2(7.13,3.47)))':
       colony>0?'fract(dot(modelMatrix[3].xy,vec2(2.17,5.91)))':'flVariant'
     const flex=satellite?'flCup':marked?'1.-pigment.a':nursery?'smoothstep(.00005,.003,length(response))':
       hood?'clamp(position.z*.65+.18*position.y,0.,1.)':'0.'
     const height=nursery?'position.y':hood||polyp?'.72':'position.z/'+h.toFixed(4)
     s.vertexShader=fields+'\nuniform float flVariant;\n'+s.vertexShader.replace('#include <project_vertex>',`
       #include <project_vertex>
       flView=mvPosition.xyz;
       flNormal=transformedNormal;
       flTint=vec4(${marked?'pigment.rgb':'color.rgb'},${flex});
       flMark=vec2(${fixed},clamp(${height},0.,1.));
       vec4 rest=vec4(position,1.);
       #ifdef USE_INSTANCING
         rest=instanceMatrix*rest;
       #endif
       flRest=${id==='23'?'rest.xyz':'(modelMatrix*rest).xyz'};
     `)
     s.fragmentShader='#define SPECIES '+Number(id)+'\n'+(flags?'#define '+flags+'\n':'')+output
   }
   materials.set(original,mat)
   return mat
 }
 function cover(o,prepare=false){
   if((!prepare&&!o.visible)||!o.isMesh||!o.geometry.attributes.normal||!(o.geometry.attributes.color||o.geometry.attributes.pigment))return
   const id=o.userData.reefId
   if(!types.has(id))return
   let copy=masks.get(o)
   if(!copy){
     const m=pigment(o,id)
     copy=o.isInstancedMesh?new T.InstancedMesh(o.geometry,m,0):new T.Mesh(o.geometry,m)
     copy.matrixAutoUpdate=false
     copy.frustumCulled=o.frustumCulled
     masks.set(o,copy);fx.add(copy)
   }
   copy.visible=!prepare
   copy.geometry=o.geometry
   copy.matrix.copy(o.matrixWorld)
   if(o.isInstancedMesh){
     copy.instanceMatrix=o.instanceMatrix
     copy.instanceColor=o.instanceColor
     copy.boundingSphere=o.boundingSphere
     copy.count=o.count
   }
 }
 // Resolve the illuminated tissue once per sample using its own depth
 // buffer. Several overlapping tentacles must not add their colours.
 const light={value:null}
 let target
 function dispose(){
   target?.dispose();target=null;light.value=null
 }
 function surfaces(prepare){
   for(const m of reef.corals)cover(m,prepare)
   cover(branches.mesh,prepare)
   for(const m of cups.meshes)cover(m,prepare)
   if(prepare||skin.group.visible)for(const m of skin.group.children)cover(m,prepare)
   for(const m of studies)cover(m,prepare)
   for(const m of plots)cover(m,prepare)
 }
 function render(renderer,camera,rt){
   for(const [o,copy] of masks){
     copy.visible=false
     if(!o.parent){fx.remove(copy);masks.delete(o)}
   }
   if(u.lamp.value!==2||u.dark.value<=.2){dispose();return}
   if(!target){
     target=new T.WebGLRenderTarget(rt.width,rt.height,{samples:rt.samples,colorSpace:T.SRGBColorSpace})
     light.value=target.texture
   }
   surfaces(false)
   renderer.setRenderTarget(target)
   renderer.render(fx,camera)
 }
 return {render,light,dispose,prepare(){surfaces(true);return fx}}
}
