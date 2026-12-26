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
const uniforms={eye:{value:new T.Vector4(4.,4.,1.,1.)},lens:{value:0},clock:{value:0},flow:{value:1},study:{value:0},size:{value:1},key:{value:1},focus:{value:0},effort:{value:0},pulse:{value:-9},rayCycle:{value:0}}
uniforms.finCycle={value:0}
uniforms.response={value:0}
uniforms.rippleAt={value:new V()}
let isFish=false,extent=new V(),next=0,vigour=.36,goal=.4,pulseStart=0
const shader=new T.ShaderMaterial({uniforms,side:T.DoubleSide,transparent:true,depthWrite:true,
vertexShader:`attribute vec4 pigment,illum;
uniform float key,clock,size,flow,effort,pulse,rayCycle,finCycle,response;
uniform vec3 rippleAt;
varying vec3 N,P,C,rest;varying vec2 V;varying float A;
void main(){
 vec3 q=position/size,p=position;
 float x=q.x,y=q.y,z=q.z;
 float tick=clock*(key==2.?14.5:10.5)+x*6.5;
 float mem=smoothstep(.002,.095,1.-pigment.a);
 bool bony=key==3.||key==9.||key==10.||key==14.||key==18.||key==19.||key==26.||key==27.||key==28.;
 float startle=response;
 float lag=clock*1.62+2.1*x+1.5*y;
 vec3 drift=vec3(.87,.31,0.)*sin(lag-1.6*z)+vec3(-.18,.49,.05)*sin(2.1*lag+4.*y);
 if(!bony){
   float base=smoothstep(.018,.43,z);
   if(key==5.||key==20.||key==24.||key==25.){
     float amp=key==5.?.009:(key==25.?.015:.028);
     vec3 sw=amp*base*base*flow*(drift+vec3(.28*cos(8.*z-lag),.22*sin(5.*y+lag),0.));
     p+=size*(sw-vec3(0.,0.,.48*dot(sw,sw)/max(.04,z)));
   }else if(key==6.){
     float crown=base*base;
     p+=size*crown*(.037*flow*drift+vec3(.009*sin(10.*y+lag),.011*cos(12.*x+lag),-.016*startle));
   }else if(key==8.){
     if(illum.z<.5){
       float angle=.041*startle*(2.*illum.w-1.);
       vec2 arm=p.yz-vec2(0.,.004);
       p.yz=mat2(cos(angle),sin(angle),-sin(angle),cos(angle))*arm+vec2(0.,.004);
     }else{
       float soft=smoothstep(.031,.047,p.z);
       p-=soft*startle*vec3(.067*p.x,.243*p.y,.0073+.0015*smoothstep(.055,.063,p.z));
       p.z+=soft*(1.-startle)*.00028*flow*sin(lag+10.*x+7.*y);
     }
   }else if(key==11.){
     // A hard table stays fixed. Each pliant tentacle inherits its
     // exposure to the surge from the shape of the surrounding cups.
     if(pigment.a<1.){
       float flex=1.-pigment.a;
       float phase=lag+1.1*sin(39.*x-24.*y)-.36*flex;
       vec2 surge=vec2(.92,.31)*sin(phase)+vec2(-.13,.29)*cos(1.73*phase+5.*y);
       vec2 bend=surge*(.00037*mix(.27,1.,illum.z)*flow*flex);
       p.xy+=bend;
       p.z-=dot(bend,bend)*460.;
     }
   }else if(key==12.){
     // Approximate local flow and withdrawal along the actual extension
     // of each tentacle. Rings nearest its cup stay fixed.
     if(pigment.a<1.){
       float code=floor(illum.w*255.+.5);
       float az=mod(code,16.)*.39269908,el=(floor(code/16.)-7.5)*.20943951;
       vec3 axis=vec3(cos(az)*cos(el),sin(az)*cos(el),sin(el));
       float flex=(1.-pigment.a)/.9;
       float reach=mod(floor(illum.g*255.+.5),16.)*.0001;
       float phase=lag-.34*flex+1.16*sin(36.*x+26.*z-13.*y);
       vec3 surge=vec3(.94,.26,.06)*sin(phase)+vec3(-.14,.31,.18)*cos(1.93*phase+y*11.);
       float exposed=mix(.27,1.,illum.z);
       float dist=distance(p,rippleAt);
       float delay=.5+.5*sin(343.*p.z+180.*p.x+cos(244.*p.y));
       float zone=1.-smoothstep(.0029+.001*delay,.0085+.0008*delay,dist);
       float age=clock-pulse;
       float ripple=zone*startle*smoothstep(0.,.13,age-dist*18.-.074*delay);
       float load=exposed*flow*flex*.319*(1.-ripple);
       vec3 bend=(surge-.84*axis*dot(axis,surge))*load;
       p+=reach*(bend-axis*(flex*.67*ripple+.35*dot(bend,bend)));
     }
   }else if(key==13.){
     float claw=smoothstep(.120,.215,x)*smoothstep(.09,.151,z)*smoothstep(.12,.20,abs(y));
     float open=.5+.5*sin(1.5*clock+1.41*sign(y));
     float turn=claw*(.113*pow(open,3.)-.070*startle);
     vec2 joint=vec2(.135,.217);
     p.xz=size*(joint+mat2(cos(turn),-sin(turn),sin(turn),cos(turn))*(q.xz-joint));
   }else if(key==15.){
     float crown=smoothstep(.065,.54,z)*illum.w;
     p+=size*crown*flow*(.021*drift+vec3(.003*cos(24.*z+2.8*clock),0.,.004*sin(lag)));
     // Both radioles fold inside one tube. Retain a small volume inside
     // the aperture and leave the entire calcareous tube motionless.
     float tuck=smoothstep(0.,1.,startle+startle*(1.-startle)*(.42-1.4*z));
     vec3 inside=size*vec3(.074*x,.076*y,.019+.038*z);
     p=mix(p,inside,tuck*illum.w*smoothstep(.026,.068,z));
   }else if(key==16.||key==17.){
     float foldResponse=.5+.5*sin(lag+x*11.+cos(7.*y))*sin(7.*y-clock*.39);
     float stem=key==16.?illum.w:base;
     float move=key==16.?.019:.006;
     float contraction=max(startle,smoothstep(.67,.99,foldResponse));
     p+=size*stem*(move*flow*drift+vec3(.002*cos(11.*x+lag),0.,-(key==16.?.018:.004)*contraction));
     p+=size*(1.-pigment.a)*(.003*flow*drift-vec3(0.,0.,.004*contraction));
   }else if(key==23.){
     float rad=length(q.xy*vec2(1.,1.087));
     float flesh=smoothstep(.2,.27,rad)*(1.-smoothstep(.455,.503,rad))*smoothstep(.038,.066,z)*smoothstep(.18,.47,pigment.g);
     p+=size*flesh*vec3(.003*sin(2.*clock+6.*x),.002*cos(lag),-.0035*startle);
   }else if(key==29.){
     float oral=smoothstep(.43,.49,x);
     float taste=.5+.5*sin(3.18*clock+32.*y);
     float pump=sin(clock*1.2+10.8*x);
     p+=size*vec3(.004*pump*smoothstep(.003,.04,z)+.01*oral*taste,-y*(.032*pump+.218*oral*taste),.024*z*pump-.011*oral*taste);
   }else if(key==30.){
     // A travelling deformation of the margins. X follows the body axis.
     float u=(x+.007)*4.07;
     float outer=abs(y)/(.187*sqrt(max(.11,1.-u*u)));
     float w=smoothstep(.27,1.,outer)*smoothstep(-.251,-.152,x)*(1.-smoothstep(.186,.232,x));
     float strength=smoothstep(.035,.66,effort);
     // Pelvic tips carry a small delayed version of the same stroke.
     float pelvic=smoothstep(.198,.241,-x)*smoothstep(.024,.071,abs(y));
     float waveAngle=rayCycle+(21.3-2.5*effort)*x-2.1*abs(y)-.18*pelvic;
     float wave=sin(waveAngle)+.105*sin(2.*waveAngle-.69);
     float mantle=w*(.79+.21*smoothstep(.09,.46,(.230-x)/.46));
     float lift=mantle*(.0028+(.004+.027*strength)*wave);
     p.z+=size*mix(lift,.0036*strength*wave,pelvic);
     p.y-=size*.0048*w*sign(y)*strength*wave*wave;
     float tail=smoothstep(.224,.763,-x);
     p.y+=size*tail*.0036*(sin(clock*1.04+5.1*x)+.41*(flow-1.));
   }else {
     p+=size*(1.-pigment.a)*(.0022*flow*drift-vec3(0.,0.,.0029*startle));
   }
 }else if(key==1.){
   float alert=clock-pulse,hold=smoothstep(0.,.2,alert)*(1.-smoothstep(.7,3.2,alert));
   float tissueZone=1.-smoothstep(.025,.135,length(q.xy-vec2(.07,-.24)));
   float scale=.00045*(1.-pigment.a);
   p+=scale*(vec3(.72*sin(1.37*clock+position.y*177.),.53*cos(1.31*clock+position.x*211.),.13)*flow*(1.-hold*tissueZone)-vec3(0,0,.66*hold*tissueZone));
 }else{
   tick=finCycle+6.6*x;
   float tail=pow(clamp(.43-x,0.,1.),2.65);
   float scull=mem*(key==18.?smoothstep(.041,.073,abs(y)):smoothstep(.056,.142,abs(y)))*smoothstep(-.24,-.06,x)*(1.-smoothstep(.14,.31,x));
   float flap=sin(tick*1.15+1.8*sign(y));
   p.y+=size*(tail*(.009+.092*effort)*sin(tick)+sign(y)*scull*(.011+.019*flap)*flow);
   p.x+=size*scull*.009*cos(tick);
   p.z+=size*.013*scull*cos(1.05*tick);
   float breathe=sin(clock*(key==2.?8.13:6.83));
   p.y+=size*.0047*sign(y)*smoothstep(.018,.055,abs(y))*(1.-smoothstep(.076,.16,abs(z)))*smoothstep(.049,.143,x)*(1.-smoothstep(.21,.31,x))*(1.-mem)*breathe;
   p.z-=size*.0031*(breathe+1.)*smoothstep(.36,.48,x)*(1.-smoothstep(.006,.066,abs(z+.02)));
 }
 N=normal;P=p;rest=position;C=pigment.rgb;V=illum.xy;A=pigment.a;
 if(key==12.&&pigment.a<1.)V.y=floor((illum.g*255.+.5)/16.)/15.;
 gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);
}`,
fragmentShader:`varying vec3 N,P,C,rest;varying vec2 V;varying float A;uniform vec4 eye;uniform float key,clock,size,study,focus,lens;
float noise(vec3 p){p=fract(p*.1031);p+=dot(p,p.yzx+33.33);return fract((p.x+p.y)*p.z);}
void main(){
 vec3 n=normalize(N)*(gl_FrontFacing?1.:-1.);
 if(key==30.){
   vec3 face=cross(dFdx(P),dFdy(P));
   if(dot(face,face)>1.e-23)n=normalize(mix(n,normalize(face),.72));
 }
 vec3 d=normalize(cameraPosition-P),sun=normalize(vec3(-.44,-.4,.89));
 float rim=pow(1.-clamp(dot(n,d),0.,1.),2.3);
 float grain=noise(floor(rest*4100.))-.5;
 float shine=max(dot(n,normalize(d+sun)),0.);
 float caustics=1.+(1.-study)*(.125*exp(-9.*pow(abs(sin(P.y*51.+P.x*38.+clock*.57)+.6*sin(P.z*96.+P.x*61.-clock*.61)),2.))-.053);
 vec3 base=pow(clamp(C,.001,1.),vec3(2.16));
 vec3 col;
 float a=1.;
 bool fish=key==3.||key==9.||key==10.||key==14.||key==18.||key==19.||key==26.||key==27.||key==28.;
 if(key==11.){
   // Scatter warm light along exposed tissue. Only the illuminated
   // side receives moving sun patterns. The shaded shelf sees bounce.
   float sky=V.x,keyLight=V.y*smoothstep(-.08,.42,dot(n,sun));
   float bounce=max(0.,-n.z);
   float scale=length(fwidth(rest));
   float detail=1.-smoothstep(.00013,.00036,scale);
   float fleck=noise(floor(rest*8420.+.77*sin(5370.*rest.zxy)))-.5;
   float mottle=sin(rest.x*830.+cos(rest.y*695.))*cos(rest.z*542.+rest.y*373.);
   float soft=smoothstep(.015,.38,1.-A);
   base*=1.+(.19*fleck+.085*grain)*detail+.057*mottle;
   vec3 ambient=mix(vec3(.79,.98,1.13),vec3(1.01,1.,.99),study);
   vec3 direct=vec3(1.09,1.026,.917);
   col=base*(ambient*(.078+.48*sky+.125*bounce)+direct*(.76*keyLight*caustics+.17*sky*max(n.z,0.)));
   col+=sqrt(base)*vec3(1.,.87,.69)*(.024+.12*rim+.145*soft)*sky;
   col+=vec3(.12,.143,.15)*pow(shine,26.)*keyLight;
   col+=vec3(.029,.065,.075)*rim*rim*(.25+.75*sky);
   float farSide=smoothstep(1.738,1.91,length(cameraPosition-P)/size);
   col*=1.-.44*focus*farSide*(1.-study);
   col/=1.+.31*col+.11*col*col;
 }else if(key==12.){
   // Shallow open cups with warm inner tissue and cool water fill.
   float sky=V.x;
   float keyLight=V.y*smoothstep(-.12,.35,dot(n,sun));
   float scatter=1.-smoothstep(.00010,.00032,length(fwidth(rest)));
   float fleck=noise(floor(rest*10821.+.65*sin(7306.*rest.zxy)))-.5;
   float mottled=sin(931.*rest.y+sin(795.*rest.x))*cos(875.*rest.z-726.*rest.x);
   float soft=smoothstep(.025,.46,1.-A);
   float detail=noise(floor(rest*19300.+.84*sin(rest.yzx*7342.)))-.5;
   base*=1.+scatter*(.17*fleck+.09*grain+.13*detail)+.081*mottled;
   float clump=sin(rest.y*411.+1.93*sin(rest.z*292.))+sin(rest.x*415.+rest.z*257.);
   base*=mix(vec3(.89,.735,.673),vec3(1.02,.996,1.03),smoothstep(.1,.92,2.*sky-.21+.22*clump));
   base=mix(base,base*vec3(.91,.75,.65)*(.89+.20*sky),soft);
   vec3 fill=mix(vec3(.69,.92,1.13),vec3(.94,.96,1.),study);
   vec3 lit=vec3(1.12,.985,.945);
   float bounce=clamp(-n.z,0.,1.);
   col=base*(fill*(.068+.52*sky+.125*bounce)+lit*(.70*keyLight*caustics+.16*sky*max(n.z,0.)));
   col+=sqrt(base)*(.024+.16*rim+.29*soft*rim)*(.12+.88*sky)*vec3(1.,.83,.77);
   col+=vec3(.14,.12,.16)*pow(shine,22.)*keyLight;
   col+=vec3(.043,.065,.085)*rim*rim*(.13+.87*sky);
   float farSide=smoothstep(1.76,1.91,length(cameraPosition-P)/size);
   col*=1.-.53*focus*farSide*(1.-study);
   col+=vec3(.017,.034,.048)*focus*farSide*(1.-study);
   col/=1.+.31*col+.10*col*col;
 }else if(!fish){
   float soft=(key==6.||key==16.||key==17.||key==15.)?1.:.5;
   vec3 light=mix(vec3(.88,1.02,1.09),vec3(1.075,1.034,.95),study);
   float access=.18+.82*V.x;
   float sky=.12+.61*V.x+.54*V.y+.23*max(dot(n,sun),0.)*access;
   if(key==5.||key==8.||key==20.||key==24.||key==25.)sky+=.14+.21*max(-dot(n,sun),0.);
   float layer=(1.-smoothstep(.00012,.00042,length(fwidth(P))));
   float fine=noise(floor(rest*10200.+.6*sin(rest.yzx*7400.)))-.5;
   float cloud=sin(660.*rest.z+sin(924.*rest.x))*cos(641.*rest.y+sin(rest.z*441.));
   base*=1.+layer*(fine*.15+.061*cloud);
   col=light*base*sky*caustics*(1.+grain*.09)+sqrt(base)*access*(rim*(.17+.11*soft)+.046)*vec3(.84,.92,.97);
   col+=pow(shine,23.)*V.y*vec3(.061,.08,.084);
   if(key==8.)col+=vec3(.017,.038,.068)*rim;
   if(key==29.)col+=sqrt(base)*.055;
   if(key==30.)col+=base*(.10+.13*study)*max(-n.z,0.);
   col=col/(1.+.15*col);
 }else if(key==1.){
   float pink=smoothstep(.1,.44,C.r-C.g)*smoothstep(.24,.61,C.b);
   float sky=.22+.78*V.x;
   float l=.065+.50*V.x+.61*V.y+.29*max(dot(n,sun),0.)*sky;
   float dist=1.-.82*focus*smoothstep(1.698,1.93,length(cameraPosition-P)/size);
   base*=mix(vec3(1.09,1.035,.96),vec3(.97,1.08,1.12),pink);
   col=base*l*caustics*(1.+grain*.19)+sqrt(base)*sky*(.19*rim+.037+.082*pink)*vec3(1.,.93,.87);
   col+=vec3(.14,.15,.16)*pow(shine,19.)*V.y;
   float facet=1.-smoothstep(.00018,.00047,length(fwidth(P)));
   float fleck=noise(floor(P*6190.+.47*sin(P.yzx*4150.)));
   float stain=sin(P.x*617.+P.y*518.+1.1*sin(P.z*141.))*sin(P.z*303.+cos(P.x*430.));
   col*=dist*(1.+.053*stain+.24*facet*(fleck-.5));
   col=mix(col,col*vec3(.993,1.024,.944)+vec3(.018,.01,.009)*rim,1.-pink);
   col=mix(col,col*vec3(.942,.964,1.013)+sqrt(col)*vec3(.026,.045,.02),pink);
   col+=vec3(.19,.26,.36)*pow(rim,2.)*sky*sqrt(V.x);
   col=col/(1.+.23*col);
   if(lens>.5)a=clamp(.445+4.8*(length(cameraPosition-P)/size-1.72),.008,.998);
 }else{
   float web=smoothstep(.002,.085,1.-A);
   float irr=.41+.42*V.x+.27*V.y+.28*max(dot(n,sun),0.);
   if(key==2.){
     // Pigment sits under smooth, scaleless skin. Preserve the amber iris.
     vec3 tex=P*vec3(23600.,24000.,22700.);
     grain=noise(floor(tex+.41*sin(tex.yzx*1.67)))-.5;
     float gap=C.r-C.g;
     float band=(1.-smoothstep(.08,.42,abs(gap)))*(1.-web)*smoothstep(.40,.66,C.g+C.r)*(1.-smoothstep(.37,.406,P.x/size))*smoothstep(.16,.36,C.b);
     float border=smoothstep(-.15,.15,gap);
     base=mix(base,mix(vec3(.061,.29,.15),vec3(.63,.016,.035),border),band*.36);
     irr*=1.+.021*grain;
   }
   float gleam=pow(shine,42.);
   vec3 under=mix(vec3(.92,1.04,1.11),vec3(1.),study);
   col=base*irr*caustics*under*(1.+.09*grain);
   col+=vec3(.025,.054,.072)*rim+(.19+.06*web)*gleam*V.x+vec3(.019,.034,.04)*pow(shine,5.);
   if(key!=18.&&key!=28.){
     vec2 cell=rest.xz/size*vec2(73.,68.);
     cell+=.18*vec2(sin(12.*rest.z/size+7.*rest.x/size),cos(16.*rest.x/size));
     cell.x+=.5*floor(cell.y);
     float visible=(1.-web)*(1.-smoothstep(.34,.76,length(fwidth(cell))))*smoothstep(-.34,-.13,rest.x/size)*(1.-smoothstep(.19,.38,rest.x/size));
     vec2 arc=fract(cell)-.5;
     float lip=arc.x-.18+1.03*arc.y*arc.y;
     col=col*(1.-.083*visible*exp(-113.*lip*lip))+visible*(vec3(.007,.015,.021)+.045*gleam)*exp(-93.*(lip+.12)*(lip+.12));
   }
   if(key>0.){
     vec2 iris=(rest.xz/size-eye.xy)/eye.zw;
     vec2 ref=iris-vec2(-.25+.28*d.x,.33+.27*d.z);
     col+=(1.-smoothstep(.84,1.04,length(iris)))*(vec3(1.,.95,.86)*exp(-105.*dot(ref,ref))+vec3(.07,.14,.17)*pow(shine,14.));
   }
   a=mix(1.,clamp(.32+.67*A,.44,.97),web);
 }
 col+=vec3(.001,.005,.009);
 col=mix(col,col*.75+.30*base,study);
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
   if(mid.a<.001){gl_FragColor=vec4(0.);return;}
   float amount=smoothstep(.104,.526,abs(mid.a-.445));
   if(amount<.02){gl_FragColor=vec4(mid.rgb,1.);return;}
   vec2 dp=vec2(.94,.342);
   vec3 acc=mid.rgb;
   float total=1.;
   for(int i=1;i<=16;i++){
     vec4 tap=texture2D(source,at+span*dp*sqrt(float(i)*.0625)*amount);
     float w=smoothstep(-.14,-.043,tap.a-mid.a)*step(.001,tap.a);
     acc+=w*tap.rgb;total+=w;
     dp=mat2(-.73737,.67549,-.67549,-.73737)*dp;
   }
   gl_FragColor=vec4(acc/total,1.);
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
function target(v,zoom,isMacro,mode=isMacro?'macro':'full'){
 pivot.copy(v);angle=zoom
 for(const view of ['full','macro','pelvic','belly'])set(view,mode===view)
}
function wide(){
 if(id==='12'){
   yaw=.26;pitch=.59
   target(origin,35.4,false)
   return
 }
 if(id==='11'){
   yaw=-.16;pitch=.82
   target(origin,34.5,false)
   return
 }
 yaw=isFish?.09:(id==='13'?1.13:.26)
 pitch=isFish?.07:(id==='30'?.52:['05','08','13','22','23','29'].includes(id)?.87:.44)
 target(origin,({'09':35,'14':34,'21':41,'24':42,'25':42,'04':42,'12':41,'20':39,'22':45,'23':42,'16':38,'08':31,'30':27})[id]||(isFish?26:34),false)
}
function macro(){
 if(id==='12'){
   yaw=.26;pitch=.63
   target(tip,3.9,true)
   return
 }
 if(id==='11'){
   yaw=-.56;pitch=.78
   target(tip,3.7,true)
   return
 }
 yaw=isFish?.38:(id==='13'?1.21:.53);pitch=isFish?.09:(['08','22','23','30'].includes(id)?1.:.58);target(tip,({'04':5.1,'12':8,'21':9,'18':7.6,'17':9,'30':7})[id]||(isFish?10:12),true)}
// The worm's tube and plumes overlap vertically. Find their connected
// surfaces once on load. illum.w is
// reserved here for local flexibility, leaving light and pigment intact.
function flexMask(g,idx){
 const pos=g.attributes.position.array,light=g.attributes.illum.array,n=pos.length/3
 const parent=new Uint32Array(n),count=new Uint32Array(n)
 const lo=new Float32Array(n),hi=new Float32Array(n)
 lo.fill(Infinity);hi.fill(-Infinity)
 for(let i=0;i<n;i++)parent[i]=i
 function find(i){
   while(parent[i]!==i){parent[i]=parent[parent[i]];i=parent[i]}
   return i
 }
 for(let i=0;i<idx.length;i+=3){
   const a=find(idx[i])
   parent[find(idx[i+1])]=a;parent[find(idx[i+2])]=a
 }
 for(let i=0;i<n;i++){
   const r=find(i),z=pos[3*i+2]
   count[r]++;lo[r]=Math.min(lo[r],z);hi[r]=Math.max(hi[r],z)
 }
 for(let i=0;i<n;i++){
   const r=parent[i]
   let flex=1
   if(id==='15')flex=lo[r]<.012*L?0:1
   if(id==='16'){
     // The rock is one surface. Stalks flex from their lowest ring,
     // while the small individual tentacles ride with the mouth.
     if(count[r]>1000)flex=0
     else if(count[r]>100)flex=T.MathUtils.smoothstep(pos[3*i+2],lo[r],hi[r]-.12*(hi[r]-lo[r]))
   }
   light[4*i+3]=Math.round(flex*255)
 }
}
function install({which,meta,decode,token,attrs,idx}){
   const g=new T.BufferGeometry()
   for (const [key,array,dim,normalized] of attrs)g.setAttribute(key,new T.BufferAttribute(array,dim,normalized))
   g.setIndex(new T.BufferAttribute(idx,1))
   const bounds=new V().fromArray(meta.extent)
   g.boundingSphere=new T.Sphere(new V().fromArray(meta.low).addScaledVector(bounds,.5),.5*bounds.length()+.003)
   const old=model
   if(which!=='01')film.setSize(1,1)
   id=which;isFish=['03','09','10','14','18','19','26','27','28'].includes(id)
   extent.fromArray(meta.extent)
   L=Math.max(...meta.extent)
   // The close-set skin and pigment need sufficient depth precision at
   // oblique angles. The orbit radius is fixed even during a lens zoom.
   camera.near=(id==='30'||id==='11'||id==='12')?.13*L:.0005
   if(['15','16'].includes(id))flexMask(g,idx)
   uniforms.eye.value.fromArray(meta.eye||[3,3,1,1])
   origin.fromArray(meta.low).addScaledVector(extent,.5)
   tip.copy(origin)
   if(isFish){
      tip.x=L*Math.min(.337,meta.eye?.[0]??.33)
      tip.z=L*(meta.eye?.[1]??.02)
   }else if(id==='12'){
     tip.fromArray(meta.macroPoint||[.01,-.05,.135])
     uniforms.rippleAt.value.copy(tip)
   }else if(id==='11'){
     tip.fromArray(meta.macroPoint||[.004,-.167,.056]);tip.y+=.007
   }else{
     const point=({'13':[.19,0,.07],'15':[-.195,0,.11],'29':[.31,0,0],'30':[.38,0,.25],'20':[.07,-.06,.06],'23':[0,0,.03],'08':[.06,0,.2]})[id]||[.031,-.073,.16]
     tip.add(new V(...point).multiply(extent))
   }
   model=new T.Mesh(g,shader);scene.add(model)
   if(old){scene.remove(old);old.geometry.dispose()}
   uniforms.size.value=L;uniforms.key.value=Number(id);uniforms.pulse.value=-20
   uniforms.response.value=0;pulseStart=0
   stat={id,triangles:meta.triangles,decode,sha:meta.sha256,vertices:meta.vertices}
   wide();ready={type:'ready',token,stat};n=0;start=performance.now();lastDraw=0;frames=[]
}
let renderScale=1,healthy=0,slow=0,pendingScale=false
function size(){
 const w=innerWidth,h=innerHeight
 renderer.setPixelRatio(renderScale*Math.min(devicePixelRatio,1.75,Math.sqrt(2600000/(w*h))))
 renderer.setSize(w,h,false);camera.aspect=w/h
}
function orbit(dx,dy){yaw-=dx;pitch=T.MathUtils.clamp(pitch+dy,id==='30'?-1.48:-1.28,1.47)}
function zoom(d){angle=T.MathUtils.clamp(angle*Math.exp(d),2.1,50)}
function command(m){
 const {type,a,b}=m
 switch(type){
 case 'mesh':install(m);break
 case 'resize':[innerWidth,innerHeight,devicePixelRatio]=a;size();break
 case 'hide':hidden=a;break
 case 'full':if(model)wide();break
 case 'macro':if(model)macro();break
 case 'pelvic':
   if(id==='30'){
     yaw=-1.99;pitch=.48
     target(new V(-.088,0,.006),8.5,true,'pelvic')
   }
   break
 case 'belly':
   if(id==='30'){
     yaw=1.57;pitch=-1.42
     target(new V(-.005,0,.002),22.5,true,'belly')
   }
   break
 case 'light':light=a;uniforms.study.value=Number(a);break
 case 'flow':strong=a;next=clock;break
 case 'stimulus':
   if(!halted){
     pulseStart=uniforms.response.value;uniforms.pulse.value=clock
     if(id==='12'){
       if(pivot.equals(origin))macro()
       uniforms.rippleAt.value.copy(pivot)
     }
   }
   break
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
   const age=clock-uniforms.pulse.value
   uniforms.response.value=(pulseStart+(1-pulseStart)*T.MathUtils.smoothstep(age,0,.19))*(1-T.MathUtils.smoothstep(age,.8,4.7))
   if(clock>=next){
      goal=id==='02'?(strong?.42:Math.random()<.78?.01:.37):.28+Math.random()*.55
      next=clock+(id==='02'&&goal<.1?2.5:1)+1.5*Math.random()
   }
   vigour+=(goal-vigour)*(1-Math.exp(-dt*3.2))
   if(id==='30'){
     const speed=Math.min(1.18,vigour+.28*(uniforms.flow.value-1))
     uniforms.rayCycle.value=(uniforms.rayCycle.value+dt*(2.3+5.65*speed))%(Math.PI*2)
     uniforms.effort.value=speed
   }else if(isFish){
     const speed=Math.min(1,vigour+.18*(uniforms.flow.value-1))
     const rate=({'03':12.3,'09':9.3,'10':8.2,'14':13.2,'18':15.1,'19':8.9,'26':9.8,'27':7.5,'28':10.1})[id]
     // Integrate frequency. A change in effort never resets the beat.
     uniforms.finCycle.value+=dt*rate*(.58+.76*speed)
     uniforms.effort.value=speed
   }else uniforms.effort.value=vigour
   uniforms.clock.value=clock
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
