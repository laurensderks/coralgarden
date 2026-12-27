/* Linear-light exposure with a depth-tested second pass for biological
   emission. Forward scatter attenuates the torch twice along its path. */
window.nightOptics=function(T,reef,branches,cups,polyps,skin,state){
 const stage=new T.Scene(),fx=new T.Scene(),ortho=new T.OrthographicCamera(-1,1,1,-1,0,1),size=new T.Vector2()
 const u={base:{value:null},zMap:{value:null},px:{value:new T.Vector2()},clipD:{value:new T.Vector2()},fovScale:{value:new T.Vector2()},lamp:{value:0},gain:{value:0},dark:reef.ledge.dark,moon:{value:0},morning:{value:0},now:{value:0}}
 const depth=`uniform sampler2D zMap;
   uniform vec2 px,clipD,fovScale;
   uniform float lamp,dark,moon,gain,morning,now;
   float metres(float d){return clipD.x*clipD.y/(clipD.y-d*(clipD.y-clipD.x));}
   float sceneZ(){return metres(texture2D(zMap,gl_FragCoord.xy*px).x);}
   float beam(vec2 p,float z){
     vec2 a=(p-.5)*2.*fovScale;
     float r=length(a-vec2(.014,-.015));
     float spot=exp(-r*r*16.)*.75+.25*exp(-r*r*5.);
     return spot*exp(-.25*z)/(1.+.27*z*z);
   }`
 const vert='varying vec2 st; void main(){st=uv;gl_Position=vec4(position.xy,0.,1.);}'
 stage.add(new T.Mesh(new T.PlaneGeometry(2,2),new T.ShaderMaterial({uniforms:u,depthTest:false,depthWrite:false,vertexShader:vert,fragmentShader:depth+`
   varying vec2 st;uniform sampler2D base;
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
     if(lamp>.5){
       float k=beam(st,z);
       if(lamp<1.5)colour+=(c*vec3(3.6,2.83,2.63)/(1.+lum*1.84)+vec3(.005,.009,.014))*k*a;
       else colour+=vec3(.022,.045,.12)*k*(.06+lum)*a;
     }
     gl_FragColor=vec4(colour,1.);
     #include <colorspace_fragment>
   }`})))
 // Overlay only actual living surfaces. Compare the second draw to the
 // recorded depth to keep near fish, overlapping branches and rock opaque.
 const tissue=new T.ShaderMaterial({uniforms:u,side:T.DoubleSide,transparent:true,depthWrite:false,blending:T.AdditiveBlending,
  vertexShader:`varying vec3 worldP;varying vec3 norm;
   void main(){worldP=(modelMatrix*vec4(position,1.)).xyz;norm=normalMatrix*normal;
   gl_Position=projectionMatrix*viewMatrix*vec4(worldP,1.);}`,
  fragmentShader:depth+`varying vec3 worldP;varying vec3 norm;
   void main(){
    float z=metres(gl_FragCoord.z);if(abs(z-sceneZ())>.00043+z*.0003)discard;
    vec2 pos=gl_FragCoord.xy*px;
    float k=beam(pos,z);
    vec3 p=worldP*73.;
    float band=sin(p.x+sin(p.z*1.6))+cos(p.y+sin(p.x*.75))+sin(p.z);
    float facing=abs(normalize(norm).z);
    vec3 pigment=mix(vec3(.006,.66,.205),vec3(.87,.117,.028),smoothstep(.42,.86,sin(p.x*.063+p.y*.099)));
    float intensity=.12+.88*smoothstep(-1.,2.,band);
    gl_FragColor=vec4(pigment*intensity*k*dark*(.15+.85*facing),.81);
    #include <colorspace_fragment>
   }`})
 const masks=new Map()
 function fluorescence(){
   for(const copy of masks.values())copy.visible=false
   if(u.lamp.value!==2)return
   for(const obj of [...reef.corals,branches.mesh,...cups.meshes,polyps.mesh,...skin.group.children]){
     if(!obj?.isMesh||obj.isInstancedMesh||!obj.visible||!obj.geometry.attributes.normal)continue
     let copy=masks.get(obj)
     if(!copy){
       copy=new T.Mesh(obj.geometry,tissue);copy.matrixAutoUpdate=false
       masks.set(obj,copy);fx.add(copy)
     }
     copy.visible=true;copy.geometry=obj.geometry;copy.matrix.copy(obj.matrixWorld)
   }
 }
 let rt
 function render(renderer,scene,camera,level){
   renderer.getDrawingBufferSize(size)
   if(!rt||rt.width!==size.x||rt.height!==size.y){
     rt?.dispose()
     rt=new T.WebGLRenderTarget(size.x,size.y,{samples:level===2?2:0,colorSpace:T.SRGBColorSpace,depthTexture:new T.DepthTexture(size.x,size.y)})
     u.base.value=rt.texture;u.zMap.value=rt.depthTexture;u.px.value.set(1/size.x,1/size.y)
   }
   u.clipD.value.set(camera.near,camera.far)
   u.fovScale.value.set(1/camera.projectionMatrix.elements[0],1/camera.projectionMatrix.elements[5])
   u.lamp.value=state.lamp;u.gain.value=+(state.lamp===3);u.now.value=state.clock
   u.morning.value=state.morning||0
   u.moon.value=state.moon
   renderer.setRenderTarget(rt);renderer.render(scene,camera)
   renderer.setRenderTarget(null);renderer.info.autoReset=false
   renderer.render(stage,ortho)
   fluorescence()
   renderer.autoClear=false
   try{renderer.render(fx,camera)}
   finally{renderer.autoClear=true;renderer.info.autoReset=true}
 }
 function disposeTarget(){if(rt){rt.dispose();rt=null;u.zMap.value=u.base.value=null}}
 return {fx,u,depth,render,disposeTarget,get active(){return reef.ledge.dark.value>.002}}
}
