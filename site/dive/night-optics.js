/* Linear-light exposure with a depth-tested second pass for biological
   emission. Forward scatter attenuates the torch twice along its path. */
window.nightOptics=function(T,reef,branches,cups,skin,state,garden){
 const stage=new T.Scene(),fx=new T.Scene(),ortho=new T.OrthographicCamera(-1,1,1,-1,0,1)
 const u={base:{value:null},zMap:{value:null},px:{value:new T.Vector2()},clipD:{value:new T.Vector2()},fovScale:{value:new T.Vector2()},principal:{value:new T.Vector2()},lamp:{value:0},gain:{value:0},dark:reef.ledge.dark,moon:{value:0},morning:{value:0},now:{value:0}}
 const depth=`uniform sampler2D zMap;
   uniform vec2 px,clipD,fovScale,principal;
   uniform float lamp,dark,moon,gain,morning,now;
   float metres(float d){return clipD.x*clipD.y/(clipD.y-d*(clipD.y-clipD.x));}
   float sceneZ(){return metres(texture2D(zMap,gl_FragCoord.xy*px).x);}
   float beam(vec2 p,float z){
     vec2 a=(p-.5)*2.*fovScale;
     float r=length(a-vec2(.014,-.015));
     if(lamp==2.){
       // Blue excitation is tightly focussed, with a softer shoulder.
       // The long-pass viewing filter suppresses most reflected blue.
       float profile=.84*exp(-r*r*55.)+.16*exp(-r*r*24.);
       return profile*(1.-smoothstep(.25,.49,r))*exp(-.47*z)/(1.+.43*z*z);
     }
     float spot=exp(-r*r*16.)*.75+.25*exp(-r*r*5.);
     return spot*exp(-.25*z)/(1.+.27*z*z);
   }`
 // The recessed organs are much smaller than the reef. Rasterize a
 // bounded volume per exposed face and evaluate only the nearest real
 // surface in each pixel. Distances and the effective source size are in m.
 const bounced=new T.Scene()
 bounced.background=new T.Color(0)
 const volumes=new T.InstancedBufferGeometry().copy(new T.SphereGeometry(.085,12,8))
 const source=new T.InstancedBufferAttribute(new Float32Array(30*4),4)
 const direction=new T.InstancedBufferAttribute(new Float32Array(30*3),3)
 const extent=new T.InstancedBufferAttribute(new Float32Array(30*3),3)
 volumes.setAttribute('source',source);volumes.setAttribute('direction',direction);volumes.setAttribute('extent',extent)
 volumes.instanceCount=0
 const pool=new T.Mesh(volumes,new T.ShaderMaterial({
   side:T.BackSide,transparent:true,blending:T.AdditiveBlending,depthTest:false,depthWrite:false,uniforms:u,
   vertexShader:`
     attribute vec4 source;attribute vec3 direction,extent;
     varying vec3 centre,forward,halfAxis;varying float power;
     void main(){
       centre=(viewMatrix*vec4(source.xyz,1.)).xyz;
       forward=mat3(viewMatrix)*direction;
       halfAxis=mat3(viewMatrix)*extent;
       power=source.w;
       gl_Position=projectionMatrix*vec4(centre+position,1.);
     }`,
   fragmentShader:depth+`
     varying vec3 centre,forward,halfAxis;varying float power;
     // Check a short path back to the organ for intervening geometry.
     float clearPath(vec3 p,vec3 toLight,float bias,float distanceToLamp){
       // A fin in front of both endpoints is not necessarily between
       // them. Only accept nearby depth crossings. Soften the last
       // few millimetres of the path across the width of the organ.
       float thickness=clamp(.3*distanceToLamp,.0025,.016);
       float clear=1.;
       for(int i=1;i<=4;i++){
         float t=float(i)*.2;
         vec3 q=p+toLight*t;
         vec2 uv=principal-.5*q.xy/(q.z*fovScale);
         if(any(lessThan(uv,vec2(0.)))||any(greaterThan(uv,vec2(1.))))continue;
         float gap=-q.z-metres(texture2D(zMap,uv).x);
         float crossing=smoothstep(bias,bias*2.5,gap)*(1.-smoothstep(thickness,2.*thickness,gap));
         clear=min(clear,1.-crossing*smoothstep(.001,.007,distanceToLamp*(1.-t)));
       }
       return clear;
     }
     void main(){
       float z=sceneZ();
       vec3 p=vec3((gl_FragCoord.xy*px-principal)*2.*fovScale,-1.)*z;
       vec3 dx=dFdx(p),dy=dFdy(p);
       vec3 offset=p-centre;
       float r2=dot(offset,offset);
       if(z>=clipD.y*.999||r2>=.0064)discard;
       // Treat the luminous patch as a short line. Nearby skin sees its
       // edge even when the centre of the organ points past the skin.
       float s=clamp(dot(offset,halfAxis)/dot(halfAxis,halfAxis),-1.,1.);
       vec3 ray=offset-s*halfAxis;
       float d2=dot(ray,ray);
       float d=sqrt(max(1.e-10,d2));
       vec3 l=ray/d;
       float side=dot(forward,l);
       float rim=(1.-smoothstep(.003,.016,d))*.40;
       float cone=smoothstep(-.14,.82,side)+rim*(1.-smoothstep(.0,.55,side));
       if(cone<=0.)discard;
       // Don't derive a spurious normal at a silhouette or subpixel prey.
       float footprint=2.*px.y*fovScale.y*z;
       float edge=smoothstep(2.,6.,(abs(dx.z)+abs(dy.z))/footprint);
       float cosine=max(0.,dot(-l,normalize(cross(dx,dy))));
       float incident=mix(.13+.87*cosine,.42,edge);
       float falloff=(1.-smoothstep(.042,.080,sqrt(r2)))/(1.+d2/.000169);
       float flux=power*incident*cone*falloff;
       if(flux<.002)discard;
       float bias=.00032+min(.0012,footprint*.55);
       flux*=clearPath(p,-ray,bias,d);
       gl_FragColor=vec4(flux,0.,0.,1.);
     }`
 }))
 pool.frustumCulled=false
 bounced.add(pool)
 const spill={
   reset(){volumes.instanceCount=0},
   add(p,normal,axis,halfLength,power){
     if(power<=.001||volumes.instanceCount>=source.count)return
     const i=volumes.instanceCount++
     source.setXYZW(i,p.x,p.y,p.z,power)
     direction.setXYZ(i,normal.x,normal.y,normal.z)
     extent.setXYZ(i,halfLength*axis.x,halfLength*axis.y,halfLength*axis.z)
   }
 }
 const fluorescence=coralFluorescence(T,u,depth,reef,garden,branches,cups,skin)
 const bounce={value:null},hasBounce={value:false}
 const vert='varying vec2 st; void main(){st=uv;gl_Position=vec4(position.xy,0.,1.);}'
 stage.add(new T.Mesh(new T.PlaneGeometry(2,2),new T.ShaderMaterial({uniforms:{...u,bounce,hasBounce,filtered:fluorescence.light},depthTest:false,depthWrite:false,vertexShader:vert,fragmentShader:depth+`
   varying vec2 st;uniform sampler2D base,bounce,filtered;uniform bool hasBounce;
   void main(){
     float z=sceneZ();
     vec3 c=texture2D(base,st).rgb;
     float lum=dot(c,vec3(.21,.72,.07));
     float a=smoothstep(0.,1.,dark);
     float dusk=4.*a*(1.-a);
     vec3 twilight=mix(vec3(1.17,.72,.57),vec3(.72,.88,1.13),morning);
     vec3 colour=c*mix(vec3(1.),twilight,dusk)*(1.-a)*(1.-a);
     float farSea=smoothstep(.7,4.,z);
     vec3 dim=mix(c,vec3(lum),.72)*vec3(.018,.048,.087);
     dim+=vec3(.00028,.0026,.0062)*(.42+farSea);
     colour+=dim*a*(.41+moon*.92);
     if(gain>.5){
       float n=fract(52.982*fract(dot(floor(gl_FragCoord.xy)+floor(now*8.),vec2(.06711,.005837))))-.5;
       colour=mix(colour,(vec3(.39,.82,.88)*sqrt(max(.0,lum))*.42+vec3(.001,.003,.006))*(1.+n*.12),a);
     }
     if(hasBounce){
       // Convert the reflected blue-green signal to linear output before
       // display transfer. Use the scene colour as a reflectance estimate.
       float light=texture2D(bounce,st).r;
       float reflectance=.32+.68*sqrt(clamp(lum*2.,0.,1.));
       vec3 response=vec3(.00042,.010,.0087)*reflectance;
       colour+=light*response*smoothstep(.42,.94,dark)*exp(-.46*z)*(1.+1.4*gain);
     }
     if(lamp>.5){
       float k=beam(st,z);
       if(lamp<1.5)colour+=(c*vec3(3.6,2.83,2.63)/(1.+lum*1.84)+vec3(.005,.009,.014))*k*a;
       else if(lamp==2.){
         colour+=vec3(.003,.018,.075)*k*(.023+lum)*a;
         if(dark>.2&&k>.00006){
           // A narrow optical footprint smooths subpixel polyps. Keep
           // the raw signal at the centre and combine in linear light.
           vec2 d=px*.70;
           vec3 signal=texture2D(filtered,st).rgb*.60;
           signal+=.10*(texture2D(filtered,st+d).rgb+texture2D(filtered,st-d).rgb+
                    texture2D(filtered,st+vec2(d.x,-d.y)).rgb+texture2D(filtered,st+vec2(-d.x,d.y)).rgb);
           colour+=signal*smoothstep(.20,.95,dark);
         }
       }
       else colour+=vec3(.022,.045,.12)*k*(.06+lum)*a;
     }
     gl_FragColor=vec4(colour,1.);
     #include <colorspace_fragment>
     float edge=clamp((length(st-.5)*1.414214-.51)/.49,0.,1.);
     gl_FragColor.rgb=mix(gl_FragColor.rgb,vec3(0.,3.,11.)/255.,edge*101./255.);
   }`})))
 let rt,reflected
 function render(renderer,scene,camera,level,size){
   const samples=level===2?2:0
   if(!rt||rt.width!==size.x||rt.height!==size.y||rt.samples!==samples){
     disposeTarget()
     rt=new T.WebGLRenderTarget(size.x,size.y,{samples,colorSpace:T.SRGBColorSpace,depthTexture:new T.DepthTexture(size.x,size.y)})
     u.base.value=rt.texture;u.zMap.value=rt.depthTexture
   }
   // gl_FragCoord is in target pixels for the depth and coral passes.
   u.px.value.set(1/size.x,1/size.y)
   u.clipD.value.set(camera.near,camera.far)
   const proj=camera.projectionMatrix.elements
   u.fovScale.value.set(1/proj[0],1/proj[5])
   // The field notes shift the projection away from the middle of the screen.
   u.principal.value.set(.5-.5*proj[8],.5-.5*proj[9])
   u.lamp.value=state.lamp;u.gain.value=+(state.lamp===3);u.now.value=state.clock
   u.morning.value=state.morning||0
   u.moon.value=state.moon
   renderer.setRenderTarget(rt);renderer.render(scene,camera)
   hasBounce.value=volumes.instanceCount>0
   if(hasBounce.value){
     if(!reflected){
       // A saturating single-channel target limits overlapping lights
       // before exposure. No light is added to the water background.
       reflected=new T.WebGLRenderTarget(size.x,size.y,{format:T.RedFormat,
         minFilter:T.NearestFilter,magFilter:T.NearestFilter,depthBuffer:false})
     }
     source.needsUpdate=direction.needsUpdate=extent.needsUpdate=true
     renderer.setRenderTarget(reflected)
     renderer.render(bounced,camera)
     bounce.value=reflected.texture
   }
   fluorescence.render(renderer,camera,rt)
   renderer.setRenderTarget(null);renderer.info.autoReset=false
   // The final exposure and light organs use display pixels.
   u.px.value.set(1/renderer.domElement.width,1/renderer.domElement.height)
   renderer.render(stage,ortho)
   renderer.autoClear=false
   try{renderer.render(fx,camera)}
   finally{renderer.autoClear=true;renderer.info.autoReset=true}
 }
 function disposeTarget(){
   fluorescence.dispose();rt?.dispose();reflected?.dispose();rt=reflected=null
   u.zMap.value=u.base.value=bounce.value=null
 }
 // Link the night passes before they are requested. No texture allocation
 // at dive resolution, light emission or change to the current frame.
 let warmed=false,filtered=false
 function prepare(renderer,camera,includeCorals=false){
   if(warmed&&(!includeCorals||filtered))return
   if(!renderer.compileAsync||!renderer.extensions.has('KHR_parallel_shader_compile'))return
   const previous=renderer.getRenderTarget()
   const tile=new T.WebGLRenderTarget(1,1,{colorSpace:T.SRGBColorSpace})
   const link=(scene,view)=>renderer.compileAsync(scene,view).catch(error=>console.warn('Preparing night pass on first use',error))
   try{
     if(!warmed){
       warmed=true
       renderer.setRenderTarget(null)
       link(stage,ortho)
       link(fx,camera)
       renderer.setRenderTarget(tile)
       link(bounced,camera)
     }
     if(includeCorals&&!filtered){
       filtered=true
       renderer.setRenderTarget(tile)
       link(fluorescence.prepare(),camera)
     }
   }finally{renderer.setRenderTarget(previous);tile.dispose()}
 }
 return {fx,u,depth,spill,render,prepare,disposeTarget,get active(){return reef.ledge.dark.value>.002}}
}
