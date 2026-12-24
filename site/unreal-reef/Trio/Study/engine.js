// Shared render loop for a dedicated worker and the direct WebGL fallback.
function reefRenderEngine(canvas,send,viewport){
'use strict'
const T=THREE,V=T.Vector3
let [innerWidth,innerHeight,devicePixelRatio]=viewport,hidden=false,ready=null,stat,frames=[],lastDraw=0
const gl=canvas.getContext('webgl2',{alpha:true,antialias:true,premultipliedAlpha:false})
if(!gl)throw Error('WebGL 2 unavailable')
const renderer=new T.WebGLRenderer({canvas,context:gl,alpha:true,antialias:true,premultipliedAlpha:false})

const scene=new T.Scene(),camera=new T.PerspectiveCamera(35,1,.0005,6)
camera.up.set(0,0,1)
let id,model,abort,yaw=.16,pitch=.1,angle=34,L=1,tip=new V(),origin=new V(),pivot=new V(),drag
let halted=false,light=false,strong=false,clock=0,last=performance.now(),n=0,start=last
const uniforms={lens:{value:0},clock:{value:0},flow:{value:1},study:{value:0},size:{value:1},key:{value:1},focus:{value:0},effort:{value:0},pulse:{value:-9}}
let next=0,vigour=.36,goal=.4,queuedPulse=false
const shader=new T.ShaderMaterial({uniforms,side:T.DoubleSide,transparent:true,depthWrite:true,
vertexShader:`attribute vec4 pigment,illum;
uniform float key,clock,size,flow,effort,pulse;
varying vec3 N,P,C,rest;varying vec2 V;varying float A;
void main(){
 vec3 q=position/size,p=position;
 float x=q.x,y=q.y,z=q.z;
 float tick=clock*(key==2.?14.5:10.5)+x*6.5;
 float mem=smoothstep(.002,.095,1.-pigment.a);
 if(key==1.){
   float alert=clock-pulse,hold=smoothstep(0.,.2,alert)*(1.-smoothstep(.7,3.2,alert));
   float tissueZone=1.-smoothstep(.025,.135,length(q.xy-vec2(-.029,-.421)));
   float scale=.00045*(1.-pigment.a);
   p+=scale*(vec3(.72*sin(1.37*clock+position.y*177.),.53*cos(1.31*clock+position.x*211.),.13)*flow*(1.-hold*tissueZone)-vec3(0,0,.66*hold*tissueZone));
 }else{
   float tail=pow(clamp(.43-x,0.,1.),2.65);
   float scull=mem*smoothstep(.093,key==2.?.143:.166,abs(y))*smoothstep(-.24,-.06,x)*(1.-smoothstep(.14,.31,x));
   float flap=sin(tick*1.15+1.8*sign(y));
   p.y+=size*(tail*(.009+.092*effort)*sin(tick)+sign(y)*scull*(.011+.019*flap)*flow);
   p.x+=size*scull*.009*cos(tick);
   p.z+=size*.013*scull*cos(1.05*tick);
   float breathe=sin(clock*(key==2.?8.13:6.83));
   p.y+=size*.0047*sign(y)*smoothstep(.049,.143,x)*(1.-smoothstep(.21,.31,x))*(1.-mem)*breathe;
   p.z-=size*.0031*(breathe+1.)*smoothstep(.36,.48,x)*(1.-smoothstep(.006,.066,abs(z+.02)));
 }
 N=normal;P=p;rest=position;C=pigment.rgb;V=illum.xy;A=pigment.a;
 gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);
}`,
fragmentShader:`varying vec3 N,P,C,rest;varying vec2 V;varying float A;uniform float key,clock,size,study,focus,lens;
float noise(vec3 p){p=fract(p*.1031);p+=dot(p,p.yzx+33.33);return fract((p.x+p.y)*p.z);}
void main(){
 vec3 n=normalize(N)*(gl_FrontFacing?1.:-1.);
 vec3 d=normalize(cameraPosition-P),sun=normalize(vec3(-.44,-.4,.89));
 float rim=pow(1.-clamp(dot(n,d),0.,1.),2.3);
 float grain=noise(floor(rest*4100.))-.5;
 float shine=max(dot(n,normalize(d+sun)),0.);
 float caustics=1.+(1.-study)*(.125*exp(-9.*pow(abs(sin(P.y*51.+P.x*38.+clock*.57)+.6*sin(P.z*96.+P.x*61.-clock*.61)),2.))-.053);
 vec3 base=pow(clamp(C,.001,1.),vec3(2.16));
 vec3 col;
 float a=1.;
 if(key==1.){
   float pink=smoothstep(.1,.44,C.r-C.g)*smoothstep(.24,.61,C.b);
   // Pores in tissue space. Fade to the averaged colour once a ridge
   // is smaller than a pixel. Short-range relief stays fixed during orbit.
   float footprint=length(fwidth(rest));
   float fine=1.-smoothstep(.000054,.00019,footprint);
   vec3 p=rest*1000.;
   vec3 warped=p+.041*sin(p.yzx*7.+.52*cos(p.zxy*3.));
   vec3 micro=warped*vec3(11.1,9.8,10.7);
   float pore=noise(floor(micro+.4*sin(micro.yzx*2.)))-.5;
   float facet=noise(floor(warped.yzx*17.3))-.5;
   float mottling=sin(dot(warped,vec3(1.23,-1.3,.55))+.7*sin(warped.y*.7))*cos(2.9*warped.z+.54*warped.y);
   float grainCell=(.209*pore+.143*facet)*fine+.037*mottling;
   float sky=smoothstep(.161,.96,V.x);
   float direct=max(dot(n,sun),0.);
   vec3 skyDir=normalize(vec3(.64,.38,.71));
   float side=max(dot(n,skyDir),0.);
   float l=.015+.141*sky+.61*V.y+(.49*direct+.21*side)*sky;
   float dist=1.-.83*focus*smoothstep(1.76,2.06,length(cameraPosition-P)/size);
   base*=mix(vec3(1.127,1.033,.916),vec3(.966,.884,.981),pink);
   vec3 transmission=mix(vec3(1.,.80,.68),vec3(1.,.54,.86),pink);
   float thin=sky*(.78+.22*pink);
   vec3 soft=sqrt(base)*transmission*(.003+thin*(.091+.157*rim));
   vec3 wet=vec3(.97,.923,.846)*(.183*pow(shine,26.)+.227*pow(shine,84.))*sky;
   wet+=vec3(.75,.83,1.)*.278*pow(max(dot(n,normalize(d+skyDir)),0.),49.)*thin;
   col=(base*l*mix(1.,caustics,V.y)+soft)*(1.+grainCell)+wet*(1.+1.7*grainCell);
   col+=vec3(.31,.51,.63)*pow(rim,1.48)*sky*.58;
   col=col*dist/(1.+.33*col);
   if(lens>.5)a=clamp(.445+4.8*(length(cameraPosition-P)/size-1.72),.008,.998);
 }else{
   float web=smoothstep(.002,.085,1.-A);
   float irr=.41+.42*V.x+.27*V.y+.28*max(dot(n,sun),0.);
   if(key==2.){
     // Pigment sits under smooth, scaleless skin. Preserve the amber iris.
     vec3 tex=rest*vec3(23600.,24000.,22700.);
     grain=noise(floor(tex+.41*sin(tex.yzx*1.67)))-.5;
     float gap=C.r-C.g;
     float band=(1.-smoothstep(.08,.42,abs(gap)))*(1.-web)*smoothstep(.40,.66,C.g+C.r)*(1.-smoothstep(.37,.406,rest.x/size))*smoothstep(.16,.36,C.b);
     float border=smoothstep(-.15,.15,gap);
     base=mix(base,mix(vec3(.061,.29,.15),vec3(.63,.016,.035),border),band*.36);
     irr*=1.+.021*grain;
   }
   float gleam=pow(shine,42.);
   vec3 under=mix(vec3(.92,1.04,1.11),vec3(1.),study);
   col=base*irr*caustics*under*(1.+.09*grain);
   col+=vec3(.025,.054,.072)*rim+(.19+.06*web)*gleam*V.x+vec3(.019,.034,.04)*pow(shine,5.);
   if(key==7.){
     vec2 cell=rest.xz/size*vec2(73.,68.);
     cell+=.18*vec2(sin(12.*rest.z/size+7.*rest.x/size),cos(16.*rest.x/size));
     cell.x+=.5*floor(cell.y);
     float visible=(1.-web)*(1.-smoothstep(.34,.76,length(fwidth(cell))))*smoothstep(-.34,-.13,rest.x/size)*(1.-smoothstep(.19,.38,rest.x/size));
     vec2 arc=fract(cell)-.5;
     float lip=arc.x-.18+1.03*arc.y*arc.y;
     col=col*(1.-.083*visible*exp(-113.*lip*lip))+visible*(vec3(.007,.015,.021)+.045*gleam)*exp(-93.*(lip+.12)*(lip+.12));
     vec2 iris=(rest.xz/size-vec2(.40406,.03994))/vec2(.02968,.03013);
     vec2 ref=iris-vec2(-.25+.28*d.x,.33+.27*d.z);
     col+=(1.-smoothstep(.84,1.04,length(iris)))*(vec3(1.,.95,.86)*exp(-105.*dot(ref,ref))+vec3(.07,.14,.17)*pow(shine,14.));
   }
   a=mix(1.,clamp(.32+.67*A,.44,.97),web);
 }
 col+=vec3(.001,.005,.009);
 col=mix(col,key==1.?col*.97+.064*base:col*.75+.30*base,study);
 gl_FragColor=vec4(pow(max(col,vec3(0.)),vec3(.4545)),a);
}`})
// The alpha channel holds the distance from the focal plane only on the
// opaque macro pass. Reject nearer taps to keep in-focus rims distinct.
const film=new T.WebGLRenderTarget(1,1,{depthBuffer:true,stencilBuffer:false})
const lens=new T.Scene(),ortho=new T.OrthographicCamera(-1,1,1,-1,0,1)
const aperture=new T.ShaderMaterial({
 uniforms:{source:{value:film.texture},span:{value:new T.Vector2()}},
 depthWrite:false,depthTest:false,
 vertexShader:`varying vec2 at;void main(){at=uv;gl_Position=vec4(position.xy,0.,1.);}`,
 fragmentShader:`varying vec2 at;uniform sampler2D source;uniform vec2 span;
 void main(){
   vec4 mid=texture2D(source,at);
   // Include the clear background in the defocused silhouette. Never
   // spread a sharp cup across a nearer rim or a gap behind the colony.
   float present=step(.001,mid.a);
   float amount=mix(1.,smoothstep(.208,.526,abs(mid.a-.445)),present);
   if(amount<.02){gl_FragColor=vec4(mid.rgb,1.);return;}
   vec2 dp=vec2(.94,.342);
   vec3 acc=mid.rgb;
   float total=present,sky=1.-present;
   for(int i=1;i<=16;i++){
     vec4 tap=texture2D(source,at+span*dp*sqrt(float(i)*.0625)*amount);
     float w=smoothstep(-.14,-.043,tap.a-mid.a)*step(.001,tap.a);
     float farSample=smoothstep(.26,.46,abs(tap.a-.445));
     w*=mix(farSample,1.,present);
     acc+=w*tap.rgb;total+=w;
     sky+=1.-step(.001,tap.a);
     dp=mat2(-.73737,.67549,-.67549,-.73737)*dp;
   }
   gl_FragColor=vec4(acc/max(.001,total),total/max(.001,total+sky));
 }`})
lens.add(new T.Mesh(new T.PlaneGeometry(2,2),aperture))
function paint(){
 const dof=id==='01'&&angle<10&&!light&&renderScale>.74
 if(shader.uniforms.lens.value!==Number(dof)){
    shader.uniforms.lens.value=Number(dof)
    shader.blending=dof?T.NoBlending:T.NormalBlending
 }
 if(!dof){renderer.render(scene,camera);return}
 film.setSize(canvas.width,canvas.height)
 aperture.uniforms.span.value.set(5.9*canvas.height/810/canvas.width,5.9/810)
 renderer.setRenderTarget(film)
 renderer.render(scene,camera)
 renderer.setRenderTarget(null)
 renderer.render(lens,ortho)
}
function set(key,value){send({type:'toggle',key,value})}
function target(v,zoom,isMacro){pivot.copy(v);angle=zoom;set('full',!isMacro);set('macro',isMacro)}
function wide(){yaw=id==='01'?.17:.06;pitch=id==='01'?.61:.055;target(origin,id==='01'?35:26,false)}
function macro(){yaw=id==='01'?.714:.36;pitch=id==='01'?.503:.1;target(tip,id==='01'?3.08:10,true)}
function install({which,meta,decode,token,attrs,idx}){
   const g=new T.BufferGeometry()
   for (const [key,array,dim,normalized] of attrs)g.setAttribute(key,new T.BufferAttribute(array,dim,normalized))
   g.setIndex(new T.BufferAttribute(idx,1))
   const bounds=new V().fromArray(meta.extent)
   g.boundingSphere=new T.Sphere(new V().fromArray(meta.low).addScaledVector(bounds,.5),.5*bounds.length()+.003)
   const old=model
   if(which!=='01')film.setSize(1,1)
   id=which;L=meta.extent[0]
   origin.fromArray(meta.low).addScaledVector(new V().fromArray(meta.extent),.5)
   tip.copy(origin)
   if(id==='01'){
    // Use the open side of the foreground shoot, in colony-local metres.
    tip.set(-.0107,-.154,.1769)
   }else{tip.x+=L*.332;tip.z+=L*.043}
   model=new T.Mesh(g,shader);scene.add(model)
   if(old){scene.remove(old);old.geometry.dispose()}
   uniforms.size.value=L;uniforms.key.value=Number(id);uniforms.pulse.value=-20
   stat={id,triangles:meta.triangles,decode,sha:meta.sha256,vertices:meta.vertices}
   wide();ready={type:'ready',token,stat};n=0;start=performance.now();lastDraw=0;frames=[]
}
let renderScale=1,healthy=0,slow=0,pendingScale=false
function size(){
 const w=innerWidth,h=innerHeight
 renderer.setPixelRatio(renderScale*Math.min(devicePixelRatio,1.75,Math.sqrt(2600000/(w*h))))
 renderer.setSize(w,h,false);camera.aspect=w/h
}
function orbit(dx,dy){yaw-=dx;pitch=T.MathUtils.clamp(pitch+dy,-1.28,1.47)}
function zoom(d){angle=T.MathUtils.clamp(angle*Math.exp(d),2.1,50)}
function command(m){
 const {type,a,b}=m
 switch(type){
 case 'mesh':install(m);break
 case 'resize':[innerWidth,innerHeight,devicePixelRatio]=a;size();break
 case 'hide':hidden=a;break
 case 'full':if(model)wide();break
 case 'macro':if(model)macro();break
 case 'light':light=a;uniforms.study.value=Number(a);break
 case 'flow':strong=a;queuedPulse=true;next=clock;break
 case 'pause':halted=a;break
 case 'orbit':orbit(a,b);break
 case 'zoom':zoom(a);break
 case 'focus':{
   if(!model)return
   const picker=new T.Raycaster()
   picker.setFromCamera(new T.Vector2(a/innerWidth*2-1,1-b/innerHeight*2),camera)
   const hit=picker.intersectObject(model,false)[0]
   if(hit)target(hit.point,Math.max(2.1,Math.min(10,angle*.6)),true)
   break
 }
 case 'measure':send({type:'measure',frames:frames.slice(),width:canvas.width,height:canvas.height});break
 }
}
size()
function draw(now){
 requestAnimationFrame(draw)
 const dt=Math.min(.08,(now-last)*.001);last=now
 if(!model||hidden)return
 if(!halted){
   clock+=dt
   uniforms.flow.value+=((strong?1.67:1)-uniforms.flow.value)*(1-Math.exp(-dt*2.8))
   if(queuedPulse){uniforms.pulse.value=clock;queuedPulse=false}
   if(clock>=next){
      goal=id==='02'?(strong?.42:Math.random()<.78?.01:.37):.28+Math.random()*.55
      next=clock+(id==='02'&&goal<.1?2.5:1)+1.5*Math.random()
   }
   vigour+=(goal-vigour)*(1-Math.exp(-dt*3.2))
   uniforms.effort.value=vigour;uniforms.clock.value=clock
 }
 // Resizing clears WebGL. Do this before painting, never after presentation.
 if(pendingScale){size();pendingScale=false}
 const r=1.72*L
 camera.position.set(Math.sin(yaw)*Math.cos(pitch)*r,-Math.cos(yaw)*Math.cos(pitch)*r,Math.sin(pitch)*r).add(pivot)
 camera.fov=Math.min(102,angle*Math.max(1,1.25/camera.aspect));camera.lookAt(pivot);camera.updateProjectionMatrix()
 uniforms.focus.value=T.MathUtils.clamp((21-angle)/14,0,1)
 paint()
 if(ready){send(ready);ready=null}
 frames.push([performance.timeOrigin+now,performance.timeOrigin+performance.now()])
 if(frames.length>480)frames.shift()
 n++
 if(now-start>950){
  const fps=1000*n/(now-start)
  slow=fps<26?slow+1:0;healthy=fps>48?healthy+1:0
  if(!hidden && (slow>=2||healthy>=4)){
    const target=T.MathUtils.clamp(renderScale+(slow>=2?-.1:.05),.65,1)
    if(target!==renderScale){renderScale=target;pendingScale=true}
    healthy=slow=0
  }
  send({type:'fps',id,scale:renderScale,fps:Math.round(fps)})
  n=0;start=now
 }
}
// Start driver work while the offline chunks are arriving.
if(renderer.compileAsync){
 const stage=new T.Scene(),sample=new T.BufferGeometry()
 for(const key of ['position','normal','pigment','illum']){
   const dims=key==='pigment'||key==='illum'?4:3
   sample.setAttribute(key,new T.BufferAttribute(new Float32Array(3*dims),dims))
 }
 stage.add(new T.Mesh(sample,shader))
 Promise.all([renderer.compileAsync(stage,camera),renderer.compileAsync(lens,ortho)]).catch(()=>{}).finally(()=>sample.dispose())
}
requestAnimationFrame(draw)
return command
}
