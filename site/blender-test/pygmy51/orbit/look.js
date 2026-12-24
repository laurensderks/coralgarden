// Fine pigment is evaluated in resting millimetres so it travels with the skin.
window.pygmySurface=`
uniform float typ,clockTime,glaze,quality,focusDist;
uniform vec3 keyDir;
uniform sampler2D shadeMap;
uniform mat4 lightPV;
float visibility(vec3 p,float nl){
 if(quality<.5)return 1.;
 vec3 proj=(lightPV*vec4(p,1.)).xyz*.5+.5;
 if(max(abs(proj.x-.5),abs(proj.y-.5))>.497)return 1.;
 float depth=proj.z-.0005-.00093*(1.-max(nl,0.));
 float occ=0.;
 for(int i=-1;i<=1;i++)for(int j=-1;j<=1;j++){
  occ+=smoothstep(.0,.0016,depth-texture2D(shadeMap,proj.xy+vec2(float(i),float(j))*.00095).r);
 }
 return 1.-.72*occ/9.;
}
varying vec3 vNormalW, vRest, vColor, vWorld;
varying float vMask;
vec3 hash33(vec3 p){
 p=fract(p*vec3(.1031,.103,.0973));
 p+=dot(p,p.yxz+33.33);
 return fract((p.xxy+p.yxx)*p.zyx);
}
float hash(vec3 v){return hash33(v).x;}
float cloud(vec3 p){
 vec3 i=floor(p),s=fract(p);s=s*s*(3.-2.*s);
 float low=mix(mix(hash(i),hash(i+vec3(1,0,0)),s.x),mix(hash(i+vec3(0,1,0)),hash(i+vec3(1,1,0)),s.x),s.y);
 float hi=mix(mix(hash(i+vec3(0,0,1)),hash(i+vec3(1,0,1)),s.x),mix(hash(i+vec3(0,1,1)),hash(i+vec3(1,1,1)),s.x),s.y);
 return mix(low,hi,s.z);
}
float net(vec3 p){
 vec3 i=floor(p),u=p-i;
 float a=4.,b=4.;
 for(int j=0;j<8;j++){
  vec3 k=mod(floor(float(j)*vec3(1.,.5,.25)),2.);
  vec3 d=u-k-.52*(hash33(i+k)-.5);
  float r=dot(d,d);
  b=min(b,max(a,r)); a=min(a,r);
 }
 return 1.-smoothstep(.0,.083,b-a);
}
void main(){
 vec3 V=normalize(cameraPosition-vWorld);
 vec3 n=normalize(vNormalW)*(gl_FrontFacing?1.:-1.);
 vec3 L=keyDir;
 vec3 c=vColor;
 bool fish=typ==1., branch=typ==2.||typ==3., eye=typ==4.||typ==5.;
 float m=cloud(vRest*3.1),g=cloud(vRest*21.+m),veil=1.;
 if(fish||branch){
   if(branch){
     float red=smoothstep(.23,.53,c.r-c.g);
     c*=mix(vec3(.37,.26,.34),vec3(1.23,1.25,1.26),smoothstep(.14,.85,m+.42*(g-.5)));
     c*=mix(vec3(.93,.98,1.04),vec3(1.3,.68,.72),red);
     veil=.38;
   }else veil=clamp(vMask,0.,1.);
   float vein=net(8.5*vRest+.24*sin(14.*vRest.yzx)+.17*sin(22.*vRest.zxy)+.39*g);
   float grain=cloud(vRest*65.);
   float pigment=clamp((.04+grain*.72)*(.08+vein),.0,1.);
   c*=.60+.54*g+.24*(grain-.5);
   c=mix(c,vec3(.92,.79,.83),veil*pigment);
   vec3 noiseN=hash33(floor(vRest*43.+m))-.5;
   n=normalize(n+.077*noiseN);
 }
 float ndv=clamp(dot(n,V),0.,1.);
 float rim=pow(1.-ndv,2.4);
 float vis=visibility(vWorld,dot(n,L));
 float key=max(0.,(dot(n,L)+.23)/1.23)*vis;
 vec3 H=normalize(V+L);
 float spec=pow(max(dot(n,H),0.),eye?235.:29.);
 float up=.5+.5*n.z;
 float down=max(0.,-dot(n,L));
 vec3 rimL=normalize(vec3(.2,.81,.54));
 float back=max(0.,dot(rimL,n));
 float shaft=sin(vRest.x*1.29+vRest.y*.5+vRest.z*1.8+clockTime*.78)+cos(vRest.y*1.14-vRest.z*1.4+clockTime*.55);
 float wave=.99+.15*exp(-6.*shaft*shaft);
 vec3 warm=vec3(1.,.879,.79)*key*1.54*wave;
 vec3 scatter=(.107+.28*up)*vec3(.77,.87,1.07)+.44*back*vec3(.52,.83,1.);
 vec3 rgb=c*(warm+scatter*(.67+.33*vis)+.103*ndv+vec3(.095,.031,.028)*down);
 rgb+=spec*(eye?vec3(1.6):vec3(.082,.077,.07))*key;
 if(eye){
   rgb+=vec3(.71,.90,1.)*pow(max(0.,dot(n,normalize(V+rimL))),320.);
   rgb+=vec3(.045,.079,.113)*rim;
 }else{
   rgb+=rim*(.024+.51*back*back)*vec3(.57,.76,1.);
   rgb+=pow(back,4.)*.105*vec3(.58,.74,1.);
 }
 if(typ>=6.)rgb=mix(rgb,vec3(.52,.38,.38),.24);
 float depth=-(viewMatrix*vec4(vWorld,1.)).z;
 // This is an offscreen RGBA target. Depth marks opaque coverage, leaving
 // its alpha channel available to distinguish the fan from the animal.
 // Keep the grip and adjacent polyps with the animal in every pose.
 float tag=glaze;
 if(branch){
   // Rest-space twig centreline from long_tail.anchored_tip, in mm.
   vec3 centre=vec3(2.05,.10,clamp(vRest.z,-7.59,-5.09));
   float outsideGrip=typ==2.?smoothstep(1.42,2.65,distance(vRest,centre)):1.;
   tag=outsideGrip>0.?mix(.21,.125,outsideGrip):1.;
   float water=outsideGrip*smoothstep(1.2,10.,depth-focusDist);
   rgb=mix(rgb,vec3(.002,.019,.044)+rgb*vec3(.26,.33,.42),water*.91);
 }
 rgb=rgb*(1.37+.39*rgb)/(1.02+rgb);
 rgb=pow(max(vec3(0.),rgb),vec3(1.095));
 gl_FragColor=vec4(clamp(rgb,0.,1.),tag);
}`;
// Reconstruct object distances in mm for near-contact shade and macro focus.
window.pygmyFinish=`
uniform sampler2D bufferTex,depthTex;
uniform vec2 pixel;
uniform float quality,focusDist,viewSpan;
uniform bool inspectFan;
 // The clear target is zero. Opaque animal fragments write 1 and a
 // translucent fin contributes at least .27 with source-over blending.
float branchWeight(float a){
 return step(.12,a)*(1.-smoothstep(.126,.21,a));
}
varying vec2 uvAt;
float depthAt(vec2 p){float d=texture2D(depthTex,p).r;return 20.*100./(100.-d*80.);}
float rnd(vec2 p){return fract(52.982*fract(dot(p,vec2(.06711056,.00583715))));}
void main(){
 vec2 u=uvAt;
 vec4 col=texture2D(bufferTex,u);
 float z=depthAt(u);
 float seed=rnd(gl_FragCoord.xy);
 float angle=seed*6.2831853;
 vec2 dir=vec2(cos(angle),sin(angle));
 float focusBand=mix(1.04,2.46,smoothstep(7.5,16.,viewSpan));
 // Distance controls only the background. A long snout-to-tail depth
 // range during an orbit must never defocus the animal.
 float coverage=z<99.99?1.:col.a;
 float allowBlur=inspectFan?0.:branchWeight(col.a);
 float blurSize=allowBlur*clamp((abs(z-focusDist)-focusBand)*.0038,0.,.018);
 float ao=0.,sum=1.;
 if(quality>.5){
   for(int i=0;i<12;i++){
     dir=mat2(-.7374,-.6755,.6755,-.7374)*dir;
     float r=(float(i)+.6)/12.;
     vec2 off=dir*pixel/pixel.y;
     float gap=z-depthAt(u+off*(r*.34/viewSpan));
     ao+=smoothstep(.017,.105,gap)*(1.-smoothstep(.17,.84,gap));
     if(blurSize>.0008 && z<98.){
       // Match each colour tap to exactly one depth and surface tag.
       // Reject the animal even at the edge of a blurred background branch.
       vec2 q=(floor((u+off*(sqrt(r)*blurSize))/pixel)+.5)*pixel;
       vec4 tap=texture2D(bufferTex,q);
       float s=depthAt(q);
       float w=branchWeight(tap.a)*smoothstep(focusBand-.41,focusBand+.14,abs(s-focusDist));
       col.rgb+=tap.rgb*w; sum+=w;
     }
   }
   col.rgb/=sum;
 }
 col.rgb*=1.-.053*ao;
 vec3 water=mix(vec3(.00005,.00054,.0026),vec3(.00125,.041,.081),pow(u.y,1.72));
 float rays=sin(6.*u.x+2.*u.y)+.55*cos(15.*u.x+6.1*u.y);
 water+=vec3(.001,.011,.014)*max(0.,rays)*u.y;
 vec3 c=col.rgb+(1.-coverage)*water;
 c*=1.06-.45*dot(u-.5,u-.5);
 gl_FragColor=vec4(pow(max(c,vec3(0.)),vec3(.454545))+(seed-.5)*.009,1.);
}`;
