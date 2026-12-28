/* A pair of scale-accurate reef residents. The mesh transfer uses the same
   grip, binocular offsets and morph channels as the Blender anatomical rigs.
   All coordinates below the scaled root are in the original millimetres.
   #52 equations follow unreal-reef/Thorny/current.hlsl and skin.hlsl. */
(function(){
'use strict'
const thornyVertex=`
attribute vec3 pigment;
attribute vec2 C,D,E,F;
varying vec3 vNormalW,vRest,vColor,vWorld;
varying vec2 uvWeb;
uniform float watchfulness,typ,clockTime,Uncurl,Swim,Lean,FrameSeconds,breathing,particle,cue,strike;
uniform vec3 response;
float hsClamp(float x){return clamp(x,0.,1.);}
mat2 rotation(float a){return mat2(cos(a),sin(a),-sin(a),cos(a));}
vec3 deform(vec3 p,inout vec3 n){
if(typ==12.){
    // Millimetre-scale flex at the growing ends. The basal tissue and
    // the three fitted tail seats remain fixed in the substrate.
    float height=smoothstep(-23.,67.,p.z);
    p.x+=height*(1.26*response.y+.31*sin(.93*clockTime+.043*p.y));
    p.y+=height*.37*sin(.75*clockTime+.048*p.x);
    return p;
}
if(typ==2.){
    return p;
}
if(p.z<=-18.5){
    // C.y is continuous along the mesh even on overlapping turns.
    // Same moving tangent and normal as thorny52/grasp.py.
    float startU=1.04*(1.-hsClamp(Uncurl));
    float u=C.y;
    if(typ!=1. || Uncurl<=0. || u<=startU)return p;
    vec2 a=.14+7.06858347*vec2(startU,u);
    vec2 sn=sin(a),cs=cos(a);
    vec3 start=vec3(-sn.x,-cs.x,0.),tangent=vec3(-cs.x,sn.x,0.);
    vec3 rad=vec3(-sn.y,-cs.y,0.),tng=vec3(-cs.y,sn.y,0.);
    vec3 up=vec3(0.,0.,1.), pivot=vec3(2.4,1.84,-23.);
    vec3 normalPlane=cos(1.94)*start+sin(1.94)*up;
    float du=u-startU;
    float radiansBend=du*7.06858347*.436;
    float bendC=cos(radiansBend)-1.,bendS=sin(radiansBend);
    float r=2.75-.58*u,baseR=2.75-.58*startU;
    vec3 delta=p-pivot-r*rad+2.32*u*up;
    float forwardDist=dot(delta,tng);
    vec3 localDelta=start*dot(delta,rad)+tangent*forwardDist+up*delta.z;
    vec3 pivotAt=pivot+baseR*start-2.32*startU*up;
    vec3 turn=bendS*tangent+bendC*normalPlane;
    vec3 centre=pivotAt+turn*((r+baseR)*.5/.436)+start*(.1*(1.-exp(-6.*du)));
    vec3 pt=centre+localDelta+turn*dot(localDelta,normalPlane)+(bendC*tangent-bendS*normalPlane)*forwardDist;
    vec3 nu=start*dot(n,rad)+tangent*dot(n,tng)+up*n.z;
    n=nu+turn*dot(nu,normalPlane)+(bendC*tangent-bendS*normalPlane)*dot(nu,tangent);
    return pt;
}
float t=clockTime;

vec3 flow=response;
float f=flow.x,lag=flow.y,load=flow.z;
float pump=3.24*t+.13*sin(1.8*t)+.09*f;
float cheek=breathing*(.5+.5*cos(pump-1.41));
float nearlook=watchfulness*atan(5.8*sin(1.74*t+.92*sin(2.05*t)-.45));
float farlook=watchfulness*atan(5.1*sin(1.32*t+.65*cos(1.83*t)+1.72));
vec3 q=p;
if(typ==1.||typ==3.||typ==11.){
    // UVs store the actual morph deltas for each corresponding vertex.
    float aperture=.5+.5*cos(pump);
    float outflow=.5+.5*cos(pump-3.09);
    float lip=max(strike,breathing*(.04+.90*aperture*aperture));
    float gate=breathing*outflow*outflow;
    if(typ==11.)q+=vec3(C.y,D.xy)*gate;
    else q.xz+=D.xy*(1.-lip);
    q.yz+=E.xy*cheek;
    q.y+=F.x*gate;
}else if(typ==4.||typ==5.){
    float side=typ==4.?-1.:1.;
    vec3 centre=vec3(-6.924037,side*2.064002,25.89443);
    float yaw=mix(.171*side*(typ==4.?nearlook:farlook),-.14*cue,particle);
    float elevation=.096*side*atan(4.1*cos((1.49+side*.34)*t+1.1*f+side));
    vec3 d=q-centre;
    d.yz=vec2(d.y*cos(elevation)-d.z*sin(elevation),d.z*cos(elevation)+d.y*sin(elevation));
    d.xy=vec2(d.x*cos(yaw)-d.y*sin(yaw),d.y*cos(yaw)+d.x*sin(yaw));
    q=centre+d;
    n.yz=rotation(elevation)*n.yz; n.xy=rotation(yaw)*n.xy;
}else{
    // Integrate the real simulated frame interval, including slow playback.
    // Reduce unresolved motion beyond Nyquist, avoiding false reverse waves.
    float hz=typ==6.?34.2:(typ==7.?24.3:(typ==8.?22.7:14.));
    float wave=6.2831853*hz*t+.95*f;
    float cycles=hz*clamp(FrameSeconds>0.?FrameSeconds:1./60.,.0001,.10);
    float exposure=3.14159265*cycles;
    float effort=max(.96*Swim,hsClamp(1.4*abs(f-lag)+.52*abs(f)+.06));
    float amp=(.09+.88*effort)*sin(exposure)/exposure*(1.-smoothstep(.38,.71,cycles));
    q+=amp*(vec3(D.xy,E.x)*sin(wave)+vec3(E.y,F.xy)*cos(wave));
    // A low-frequency fin adjustment remains visible when a frame averages
    // over many rapid beats. Rays and membranes share their rest coordinates.
    float brace=.29*f+.2*(f-lag)+.16*Swim*sin(4.4*t+typ);
    q+=brace*(vec3(D.xy,E.x)*cos(2.4*C.y)+vec3(E.y,F.xy)*sin(2.4*C.y));
}
// Apply the local response of face, neck, trunk and tail, tip to root.
float ahead=1.-smoothstep(-4.2,1.3,p.x);
float neck=max(smoothstep(12.,22.,p.z),ahead*smoothstep(11.,14.,p.z));
float head=max(smoothstep(21.,28.,p.z)*(1.-smoothstep(2.,7.3,p.x)),ahead*smoothstep(11.,14.,p.z));
vec3 d=q-vec3(1.7,0.,26.);
float a=head*(-.038*load+.014*nearlook+.006*cheek+.099*strike);
n.xz=rotation(-a)*n.xz;
q.xz+=vec2(d.x*cos(a)+d.z*sin(a),d.z*cos(a)-d.x*sin(a))-d.xz;
a=head*(mix(.036*(nearlook-farlook),-.052*cue,particle)-.048*load);
d.xy=q.xy-vec2(1.7,0.);
n.xy=rotation(a)*n.xy;
q.xy+=vec2(d.x*cos(a)-d.y*sin(a),d.y*cos(a)+d.x*sin(a))-d.xy;
a=neck*(.044*load-.018*lag);
d=q-vec3(5.2,0.,17.3);
n.xz=rotation(-a)*n.xz;
q.xz+=vec2(d.x*cos(a)+d.z*sin(a),d.z*cos(a)-d.x*sin(a))-d.xz;
q.y-=d.z*.029*load*neck;
float trunk=smoothstep(-13.,-5.,p.z);
d=q-vec3(7.3,.39,-9.4);
a=-.048*load*trunk;
n.xz=rotation(-a)*n.xz;
q.xz+=vec2(d.x*cos(a)+d.z*sin(a),d.z*cos(a)-d.x*sin(a))-d.xz;
a=.108*load*trunk;
d.xy=q.xy-vec2(7.3,.39);
n.xy=rotation(a)*n.xy;
q.xy+=vec2(d.x*cos(a)-d.y*sin(a),d.y*cos(a)+d.x*sin(a))-d.xy;
float tail=smoothstep(-18.5,-12.,p.z);
a=(.109*lag+.114*Lean+.014*Swim*sin(4.21*t))*tail;
d=q-vec3(8.9,0.,-18.5);
n.xz=rotation(-a)*n.xz;
q.xz+=vec2(d.x*cos(a)+d.z*sin(a),d.z*cos(a)-d.x*sin(a))-d.xz;
q.y+=d.z*.024*lag*tail;
return q;
}
void main(){
    vec3 n=normal;
    vec3 posed=deform(position,n);
    vec4 wc=modelMatrix*vec4(posed,1.);
    vWorld=wc.xyz; vRest=position; vColor=pigment;
    uvWeb=C; vNormalW=normalize(mat3(modelMatrix)*n);
    gl_Position=projectionMatrix*viewMatrix*wc;
}`
const thornyFragment=`
varying vec3 vNormalW,vRest,vColor,vWorld;
varying vec2 uvWeb;
uniform vec3 keyDir;
uniform float typ,clockTime,glaze;
float hsClamp(float x){return clamp(x,0.,1.);}
vec3 hsClamp(vec3 x){return clamp(x,0.,1.);}
vec3 tissue(vec3 p,vec3 c,vec3 N,vec3 Ray,vec2 C){
if(typ==4.||typ==5.){
    // Keep the black pupil. Amber bars taper into the pale outer iris.
    float iris=smoothstep(.008,.06,c.r);
    float amber=smoothstep(.04,.46,c.r-c.b);
    return c*mix(vec3(1.,1.,1.),vec3(.91,.87,.81)+vec3(.025,.045,.015)*amber,iris);
}
if(typ>=6.&&typ<=9.){
    // Subpixel physical supports are backed by filtered stripes on the membrane.
    // Their highlights soften towards the free end, reducing bright broken lines.
    return c*mix(vec3(.63,.62,.61),vec3(.34,.37,.46),C.x);
}
float grazing=1.-hsClamp(abs(dot(N,Ray)));
if(typ==2.||typ==12.){
    // Both the older branches and the attached shallow forks share a
    // world-space pigment field. The depth of the red varies between
    // shaded inner folds and the younger, rose-coloured distal tissue.
    float host=typ==12.?1.:0.;
    float shade=mix(clamp(.68+.99*c.r,.66,1.12),c.r,host);
    vec3 mm=p+(1.-host)*(vWorld*1000.-p-vec3(836.,-782.,-49.));
    float growth=smoothstep(-43.,32.,mm.z);
    float wash=.5+.25*sin(.136*mm.x+.19*mm.z+1.1*sin(.22*mm.y))+.25*cos(.27*mm.y-.12*mm.z+.15*mm.x);
    float colour=clamp(.05+.57*growth+.47*wash-.08*host,0.,1.);
    vec3 pigment=mix(vec3(.125,.011,.009),vec3(.39,.066,.059),colour);
    pigment=mix(pigment,vec3(.57,.173,.106),.38*wash*wash+.24*smoothstep(26.,65.,mm.z));
    float width=max(length(dFdx(mm)),length(dFdy(mm)));
    // Smaller inlet pores disappear below pixel size. Larger excurrent
    // openings have irregular, raised rims and much darker floors.
    vec3 micro=mm+.027*sin(21.2*mm.yzx)+.016*cos(36.1*mm.zxy);
    vec3 ridges=sin(34.7*micro+2.63*cos(22.*micro.yzx))+cos(63.*micro.zxy+2.1*sin(38.*micro));
    float grain=dot(ridges,vec3(.38,.34,.28));
    float filtered=1.-smoothstep(.046,.235,width);
    vec3 q=mm*.466+.071*sin(1.62*mm.zxy+.56*sin(mm.yzx));
    vec3 hash=fract(floor(q)*vec3(.1031,.0973,.11369));
    hash+=dot(hash,hash.yxz+33.33);
    hash=fract((hash.xxy+hash.yxx)*hash.zyx);
    float d=length(fract(q)-.26-.48*hash);
    float aa=clamp(.3*width,.008,.09);
    float size=.123+.093*hash.y;
    float present=smoothstep(.32,.69,hash.z)*(1.-smoothstep(.32,.88,width));
    float pit=(1.-smoothstep(size*.58-aa,size*.58+aa,d))*present;
    float rim=(1.-smoothstep(.01,.043+aa,abs(d-size*.75)))*present;
    pigment*=1.+filtered*(.17*grain-.39*smoothstep(.68,1.4,grain))+.24*rim-.75*pit;
    vec3 flecks=sin(3.83*mm+1.51*cos(2.14*mm.yzx+sin(mm.zxy)));
    pigment*=.95+.047*dot(flecks,vec3(1.))+.19*smoothstep(1.9,2.9,dot(flecks,vec3(1.)));
    return pigment*shade*(.79+.25*growth);
}
if(typ==1.){
    vec3 dx=dFdx(p),dy=dFdy(p);
    float footprint2=dot(dx,dx)+dot(dy,dy);
    float grainFilter=1.-smoothstep(.001,.014,footprint2);
    vec3 g=p+.034*sin(21.2*p.yzx)+.016*cos(36.1*p.zxy);
    vec3 lobes=sin(34.7*g+2.63*cos(22.*g.yzx))+cos(63.*g.zxy+2.1*sin(38.*g));
    float grain=dot(lobes,vec3(.38,.34,.28));
    float pits=smoothstep(.66,1.44,grain);
    float detail=.35*grainFilter;
    c*=1.+detail*(.155*grain-.36*pits);
    c+=detail*.12*smoothstep(.68,1.52,-grain)*vec3(.69,.56,.32);
    {
        // The same animal photographed from two angles in references 1500/1501
        // has pale points over the operculum and rust-red ones on cream saddles.
        vec3 r=p-vec3(-6.85,0.,25.8);
        float along=dot(r.xz,vec2(.787,.617));
        float high=dot(r.xz,vec2(-.617,.787));
        float cheek=(1.-smoothstep(1.22,2.63,length(vec2(along-4.32,high+.72))))*smoothstep(1.4,2.9,abs(p.y));
        float lum=dot(c,vec3(.21,.72,.07));
        float ivory=smoothstep(.35,.57,lum)*(1.-cheek);
        vec3 warm=c*vec3(.80,.71,.72);
        vec3 pearl=c*vec3(.89,.962,.98);
        c=mix(warm,pearl,ivory);
        c*=1.-.29*cheek;
        // Fine mottling over the bony plates. Keep the tube free of extra marks.
        vec3 drift=sin(4.67*p+1.94*cos(2.13*p.yzx))+cos(8.21*p.zxy+1.71*sin(3.42*p));
        c*=1.+.052*dot(drift,vec3(.44,.31,.25));
        vec3 g3=p*3.71+.074*sin(5.13*p.zxy);
        vec3 cell=floor(g3);
        vec3 rnd=fract(cell*vec3(.1031,.1030,.0973));
        rnd+=dot(rnd,rnd.yxz+33.33);
        rnd=fract((rnd.xxy+rnd.yxx)*rnd.zyx);
        float dist=length(fract(g3)-.227-.546*rnd);
        float radius=mix(.151,.221,rnd.y);
        float aa=clamp(.54*fwidth(dist),.043,.169);
        float strength=hsClamp(C.x*1.16+.14*cheek)*(1.-smoothstep(.018,.14,footprint2));
        float dots=(1.-smoothstep(radius-aa,radius+aa,dist))*strength;
        vec3 dotCol=mix(vec3(1.12,1.09,1.04),vec3(.55,.058,.012),ivory);
        c=mix(c,dotCol,dots);
    }
}
float lightField=sin(.40*p.x+.24*p.z+clockTime*.52+1.83*sin(.28*p.z-clockTime*.29))+
    cos(.24*p.z+.49*p.y-.43*clockTime+1.26*sin(.39*p.x+.47*clockTime));
return hsClamp(c*(.97+.13*smoothstep(.83,1.88,lightField)+.046*grazing*grazing));
}
void main(){
   vec3 n=normalize(vNormalW)*(gl_FrontFacing?1.:-1.);
   vec3 V=normalize(cameraPosition-vWorld);
   vec3 c=tissue(vRest,vColor,n,V,uvWeb);
   bool eye=typ==4.||typ==5.;
   float fin=step(6.,typ)*step(typ,9.);
   float diffuse=max(0.,(dot(n,keyDir)+.28)/1.28);
   float rim=pow(1.-clamp(dot(n,V),0.,1.),2.6);
   vec3 back=normalize(vec3(.4,.74,.54));
   float glint=max(0.,dot(n,normalize(V+keyDir)));
   float blue=max(0.,dot(n,back));
   float ambient=.24+.22*(n.z+.5);
   vec3 rgb=c*(vec3(1.,.906,.81)*1.3*diffuse+vec3(.61,.87,1.18)*ambient+vec3(.38,.51,.67)*blue);
   rgb+=pow(glint,eye?184.:29.)*(eye?1.6:.053)*vec3(.91,.98,1.);
   rgb+=rim*(.042+.42*blue*blue)*vec3(.54,.83,1.);
   if(eye){
      rgb+=vec3(.68,.87,1.)*pow(max(0.,dot(n,normalize(V+back))),300.);
      vec3 reflection=normalize(V+vec3(-.085,0.,.145));
      rgb+=vec3(.55,.84,1.)*pow(max(0.,dot(n,reflection)),460.);
   }
   float membrane=glaze;
   if(fin>.5){
      float rows=typ==6.?15.:(typ==9.?3.:17.);
      float band=abs(fract(uvWeb.y*rows+.5)-.5);
      membrane*=mix(1.,.73,uvWeb.x)+.28*(1.-smoothstep(.01,.12,band));
      rgb+=vec3(.09,.1,.096);
   }
   gl_FragColor=vec4(max(vec3(0.),rgb*1.12/(1.+.29*rgb)),membrane);
   #include <colorspace_fragment>
}`

const files=new Map()
function transfer(id,full){
  const tag='reef'+id+(full?'':'Low')
  if(!files.has(tag))files.set(tag,new Promise((ok,fail)=>{
    if(window[tag]){ok();return}
    const s=document.createElement('script')
    s.src=(id==='51'?'blender-test/pygmy51/orbit/':'dive/')+tag+'.js'
    s.onload=()=>{s.remove();ok()}
    s.onerror=()=>{s.remove();fail(Error('Could not open '+tag))}
    document.head.appendChild(s)
  }))
  return files.get(tag).then(()=>window[tag]())
}

window.createSeahorses=function({THREE:T,scene,camera,reef,school,ocean,notify,garden,prepareSubject}){
  const V=(...a)=>new T.Vector3(...a), U=value=>({value}), clamp=T.MathUtils.clamp
  const follow=(prev,target,k,dt)=>prev+(target-prev)*(1-Math.exp(-k*dt))
  // The study viewer shares the eye-tracking rig. Only the garden adds
  // the feeding stroke, hinged above the trunk so the grip stays fixed.
  const pygmySwim=window.pygmyVertex
    .replace('uniform float watchfulness;', 'uniform float watchfulness,strike;')
    .replace('q.xz += mouth*C','q.xz += mouth*(1.-strike)*C')
    .replace('float bend =',`mat2 flick=planeRotation(-.092*strike*smoothstep(1.7,3.2,position.z));
        q.xz=vec2(-.4,3.1)+flick*(q.xz-vec2(-.4,3.1));
        n.xz=flick*n.xz;
        float bend =`)
  const pygmySurface=window.pygmySurface
    .replace('smoothstep(1.2,10.,depth-focusDist)','smoothstep(.002,.011,depth-focusDist)')
    .replace('gl_FragColor=vec4(clamp(rgb,0.,1.),tag);',
       'gl_FragColor=vec4(clamp(rgb,0.,1.),typ<6.?1.:tag);\n #include <colorspace_fragment>\n')
  function actor(id,origin,length){
    const tiny=id==='51'
    const root=new T.Group(),water=V(),position=V(),heading=V(-1,0,0)
    root.name=tiny?'Pygmy seahorse and sea fan':'Thorny seahorse and sponge colony'
    root.userData.reefId=id
    root.position.copy(origin);root.scale.setScalar(.001);scene.add(root)
    const controls={watchfulness:U(1),clockTime:U(0),current:U(0),surge:U(.38),particle:U(0),cue:U(-1),
      breathing:U(.98),quality:U(0),keyDir:U(V(-.64,-.62,.81).normalize()),focusDist:U(.04),
      Uncurl:U(0),Swim:U(0),Lean:U(0),strike:U(0),FrameSeconds:U(1/60),response:U(V())}
    if(!tiny)garden.sites['61']={userData:{reefId:'61',focus:origin.clone().add(V(0,.015,.007)),size:.144}}
    const f={id,position,heading,length,scale:1,root,update,getFocus,state:tiny?'Holding on to the sea fan':'Gripping the sponge'}
    const travel=V(),aim=V(),to=V()
    const seats=tiny?[V()]:[V(),V(-34,-3.5,-1.6),V(41,-5,2)]
    const lower=tiny?-11.1:-40.6
    // An exposed limestone spur under the cut lower ends of the fan or sponges.
    // Its upper contact surface stays well below the free tail.
    const base=new T.SphereGeometry(1,42,26)
    const p=base.attributes.position,col=[]
    for(let i=0;i<p.count;i++){
      const x=p.getX(i),y=p.getY(i),z=p.getZ(i)
      const ripple=.08*Math.sin(8*x+4*y+z)*Math.sin(7*y+2*z)+.029*Math.sin(22*y+11*x-z)
      const high=z>0?Math.pow(z,.28)+ripple*(1-z)*.35:z+ripple*(1-z*z)
      const width=x*(1+ripple),depth=y*(1+ripple)
      p.setXYZ(i,width,depth,high)
      base.attributes.uv.setXY(i,width*1.4+.9*high,depth*1.4-.7*high)
      const hue=clamp(.58+.5*Math.sin(8*x-15*y+Math.cos(33*y))+ripple,0,1)
      const tone=new T.Color(0x724352).lerp(new T.Color(0x978064),hue)
      col.push(...tone.multiplyScalar((.83+.33*z)*(1+2*ripple)).toArray())
    }
    base.setAttribute('color',new T.Float32BufferAttribute(col,3))
    base.computeVertexNormals()
    const rock=new T.Mesh(base,reef.rocks[0].material)
    rock.name='Reef spur'
    rock.scale.set(tiny?.065:.134,tiny?.055:.108,.133)
    rock.position.copy(origin).add(V(.004,.003,lower*.001-.133))
    rock.userData.skipInspect=true;scene.add(rock)
    f.spur=rock
    reef.obstacles.push([...rock.position.toArray(),...rock.scale.toArray()])
    // Work in the same millimetre coordinates as the mouth. Give the speck
    // the same head transform at contact, including the current and head turn.
    const vertexShader=tiny?pygmySwim:thornyVertex
    const speck=new T.SphereGeometry(tiny?.078:.235,10,6)
    speck.scale(1.56,.84,1)
    speck.translate(...(tiny?[-4.32,0,3.79]:[-18.55,0,17.1]))
    for(const name of ['C','D','E','F'])speck.setAttribute(name,new T.Float32BufferAttribute(new Float32Array(speck.attributes.position.count*2),2))
    const prey=new T.Mesh(speck,new T.ShaderMaterial({vertexShader,uniforms:{...controls,typ:U(1)},
      fragmentShader:`varying vec3 vNormalW;
      void main(){
        gl_FragColor=vec4(vec3(1.,.75,.39)*(.57+.39*vNormalW.z),1.);
        #include <colorspace_fragment>
      }`}))
    prey.visible=false
    prey.name='Drifting prey'
    root.add(prey)
    const lod=[],loading=[]
    function load(full){
      const k=Number(full)
      if(loading[k])return
      loading[k]=true
      Promise.all([transfer(id,full),tiny?null:window.sponge52(full)]).then(async ([data,sponge])=>{
        const group=new T.Group(),body=new T.Group()
        group.add(body)
        body.position.copy(travel)
        for(const m of data){
          const g=new T.BufferGeometry()
          for(const key of ['position','normal','color','C','D','E','F'])
            g.setAttribute(key==='color'?'pigment':key,new T.BufferAttribute(m[key],key.length===1?2:3))
          g.setIndex(new T.BufferAttribute(m.index,1))
          g.computeBoundingSphere()
          g.boundingSphere.radius+=tiny?1:10
          const habitat=m.typ===2||(tiny&&m.typ===3)
          const fin=m.typ>=6&&m.typ<10,ray=/rays/i.test(m.key)
          const uniforms={...controls,typ:U(m.typ),glaze:U(fin?(ray?.62:.30):1)}
          const shader=new T.ShaderMaterial({uniforms,side:T.DoubleSide,
            vertexShader,
            fragmentShader:tiny?pygmySurface:thornyFragment,
            transparent:fin,depthWrite:!fin,forceSinglePass:true})
          ocean.waterColumn(shader,'vWorld-cameraPosition')
          const o=new T.Mesh(g,shader)
          o.name=m.key
          if(habitat){
            o.userData.skipInspect=true
            if(!tiny)o.userData.reefId='61'
            for(const [j,seat] of seats.entries()){
              const habitatPiece=j?o.clone():o
              if(j){
                // Bend only the free ends, above the tail. Keep rendered and
                // pickable surfaces identical, including on the two outer forks.
                const tipMesh=habitatPiece.geometry=g.clone(),p=tipMesh.attributes.position
                const direction=j===1?1:-1.4
                for(let i=0;i<p.count;i++){
                  let x=p.getX(i),y=p.getY(i),z=p.getZ(i)
                  const end=T.MathUtils.smoothstep(x,9,15),amount=direction*T.MathUtils.smoothstep(z,-17,0)
                  x+=amount*(end*2.1-1)
                  p.setXYZ(i,x+amount*(2.6*Math.sin(.14*z+.31*x)+1.5*end),y+Math.abs(amount)*(4+2.2*end),z+amount*(2.2+end*4.7))
                }
                tipMesh.computeVertexNormals()
                tipMesh.computeBoundingSphere()
              }
              habitatPiece.position.copy(seat);group.add(habitatPiece)
            }
          }else{
            o.userData.reefId=id
            body.add(o)
          }
        }
        if(sponge){
          const g=new T.BufferGeometry()
          g.setAttribute('position',new T.BufferAttribute(sponge.position,3))
          g.setAttribute('normal',new T.BufferAttribute(sponge.normal,3))
          const tone=new Uint8Array(3*sponge.shade.length)
          sponge.shade.forEach((shade,i)=>{tone[3*i]=shade})
          g.setAttribute('pigment',new T.BufferAttribute(tone,3,true))
          g.setIndex(new T.BufferAttribute(sponge.index,1))
          g.computeBoundingSphere();g.boundingSphere.radius+=2
          const material=new T.ShaderMaterial({
            uniforms:{...controls,typ:U(12),glaze:U(1)},
            vertexShader:thornyVertex,fragmentShader:thornyFragment})
          ocean.waterColumn(material,'vWorld-cameraPosition')
          const host=new T.Mesh(g,material)
          host.name='Branching sponge | encrusting base and mature fronds'
          host.userData.skipInspect=true
          host.userData.reefId='61'
          group.add(host)
        }
        // The sponge and the thorny seahorse use different shaders.
        // Keep drawing the swimming view while the GPU links them.
        try{await prepareSubject?.(group)}
        catch(error){console.warn('Preparing seahorse on first view',error)}
        lod[k]={group,body}
        group.visible=false
        root.add(group)
        f.ready=true
      }).catch(err=>{
        console.warn('Seahorse '+id,err)
        if(!lod[0]&&!lod[1])notify?.('Could not load this seahorse. Try reopening the dive.')
      })
    }
    let rest=0,loadBudget=0,phase=0,seat=0,goal=-1,speed=0
    let pass=tiny?-2.4:-1.3,encounters=0,side=1
    f.catches=0
    function trackPrey(dt){
      const c=controls,ss=T.MathUtils.smoothstep
      if(phase||f.shelter>.38||!school.appetite){
        prey.visible=false
        c.strike.value=c.particle.value=0
        pass=Math.min(-1,pass)
        return
      }
      const prev=pass
      pass+=dt*(.88+.22*Math.abs(c.current.value))
      if(pass<0)return
      if(prev<0)side=c.current.value>0?-1:1
      const miss=encounters%3===1
      const take=miss?0:ss(pass,1.37,1.52)
      c.strike.value=take*(1-ss(pass,1.55,1.92))
      c.cue.value=side*(1.47-pass)*(1-take)
      c.particle.value=ss(pass,.15,.75)*(1-ss(pass,1.56,2.21))
      const span=(tiny?1:4)*(1-take)
      prey.position.set(-span*(miss?1.03:.43),span*c.cue.value,span*(.46+.075*Math.sin(pass*4))).add(travel)
      prey.scale.setScalar(ss(pass,0,.25)*(1-ss(pass,2.22,2.54)))
      // Scaling a mesh about the root would move its mouth-relative origin.
      const fade=1-prey.scale.x
      prey.position.x-=fade*(tiny?4.32:18.55)
      prey.position.z+=fade*(tiny?3.79:17.1)
      prey.visible=take<1&&pass<2.54
      if(!miss&&prev<1.52&&pass>=1.52)f.catches++
      if(c.particle.value>.1)f.state=take>.4?'Drawing prey into the snout':'Watching a drifting speck'
      if(pass>=2.54){
        prey.visible=false
        c.strike.value=c.particle.value=0
        pass=-3.8-1.42*Math.sin(++encounters*2.3)
      }
    }
    const states=['Gripping the sponge','Uncurling from the tip','Moving clear of the branches',
      'Swimming towards another branch','Lining up with the stem','Wrapping the tail around the stem']
    function select(){
      let best=Infinity,selected=-1
      for(let i=0;i<seats.length;i++){
        if(i===seat||seats[i].distanceTo(seats[seat])>60)continue
        const cost=seats[i].distanceTo(seats[seat])-.38*controls.current.value*(seats[i].x-seats[seat].x)
        if(cost<best){best=cost;selected=i}
      }
      return selected
    }
    if(!tiny)f.changePerch=function(){
      if(phase||!f.ready)return false
      goal=select()
      if(goal<0)return false
      phase=1;f.state=states[phase]
      return true
    }
    function change(dt,flow){
      const c=controls
      rest+=dt
      if(!phase){
        loadBudget+=dt*(.16+flow*flow)
        if(f.shelter<.45&&rest>13&&loadBudget>11&&Math.abs(flow)>.54)f.changePerch()
      }
      if(phase===1){
        goal=select()
        c.Uncurl.value=Math.min(1,c.Uncurl.value+dt/.64)
        if(c.Uncurl.value===1)phase=2
      }else if(phase>=2&&phase<=4){
        // Withdraw from the prongs on the open side before crossing.
        // Geometry determines the clearance, sweep and final docking direction.
        const clearance=Math.min(-14,...seats.map(v=>v.y-9))
        aim.copy(phase===2?travel:seats[goal])
        if(phase!==4)aim.y=clearance
        to.subVectors(aim,travel)
        const gap=to.length()
        to.normalize()
        const cruise=phase===3?21.5+2*flow*to.x:13
        speed=follow(speed,Math.min(cruise,Math.sqrt(66.5*gap)),9.5,dt)
        c.Lean.value=follow(c.Lean.value,to.x*speed/21.5,5,dt)
        if(gap<=Math.max(.004,speed*dt)){travel.copy(aim);speed=0;phase++}
        else travel.addScaledVector(to,speed*dt)
      }else if(phase===5){
        c.Uncurl.value=Math.max(0,c.Uncurl.value-dt/.88)
        if(!c.Uncurl.value){seat=goal;rest=0;loadBudget=0;phase=0}
      }
      c.Swim.value=follow(c.Swim.value,phase?1:0,6,dt)
      if(phase<2||phase>4)c.Lean.value=follow(c.Lean.value,0,6,dt)
      f.state=states[phase];f.perch=seat;f.release=c.Uncurl.value
    }
    function getFocus(part='whole'){
      if(!tiny&&part==='sponge')return V(0,15,7).multiplyScalar(.001).add(origin)
      const c=controls,load=c.response.value.z,lag=c.response.value.y
      const sway=4.4*lag-1.64*load+4.9*c.Lean.value
      let v
      if(tiny){
        if(part==='face')v=V(-2.37+.44*lag,-.27,4.24)
        else if(part==='grip')v=V(1.94,0,-5.82)
        else v=V(-.65+.22*lag,0,-1.17)
      }else{
        if(part==='face')v=V(-7.58+sway,-1.1+.69*lag,24.16+1.1*lag-.27*load)
        else if(part==='grip')v=V(2.34-1.8*c.Uncurl.value,.9,-23.94-6.45*c.Uncurl.value)
        else v=V(-2.25+.58*sway,0,1.34-3.1*c.Uncurl.value)
      }
      return v.add(travel).multiplyScalar(.001).add(origin)
    }
    function update(dt,time,current,level,following,macro){
      const c=controls
      if(dt>0){
        f.shelter=reefRhythm(school,id)
        c.watchfulness.value=1-.78*f.shelter
        current(position,water)
        c.clockTime.value+=dt
        c.FrameSeconds.value=follow(c.FrameSeconds.value,dt,3.8,dt)
        c.current.value=follow(c.current.value,clamp(9.2*water.x,-1,1),3.4,dt)
        c.surge.value=follow(c.surge.value,.47-.31*Math.abs(c.current.value),3.2,dt)
        const r=c.response.value,t=c.clockTime.value
        r.x=clamp(c.current.value+c.surge.value*(.78*Math.sin(1.08*t-.56)+.25*Math.sin(2.01*t+.81)+.095*Math.sin(3.99*t)),-1,1)
        r.y=follow(r.y,r.x,4.7,dt);r.z=follow(r.z,r.y,3.8,dt)
        if(!tiny)change(dt,r.x)
        if(!phase&&f.shelter>.68)f.state=tiny?'Holding still on the sea fan':'Resting with the tail wrapped'
        else if(tiny)f.state='Holding on to the sea fan'
        trackPrey(dt)
        position.copy(getFocus())
      }
      const dist=camera.position.distanceTo(position)
      c.focusDist.value=dist
      const visible=!macro&&(!tiny||following||dist<1.2)
      root.visible=visible
      if(!visible)return
      if(!lod[0])load(false)
      const nearby=dist/Math.max(1,camera.zoom)<length*(f.detail==='full'?10:7)
      const high=following||dist<length*(tiny?3.5:5.3)||!!lod[1]&&nearby
      if(high&&!lod[1])load(true)
      const k=high&&lod[1]?1:lod[0]?0:1
      f.detail=lod[k]?(k?'full':'low'):'loading'
      for(let j=0;j<2;j++)if(lod[j]){
        lod[j].group.visible=k===j
        lod[j].body.visible=tiny||following||dist<2.2
        lod[j].body.position.copy(travel)
      }
    }
    position.copy(getFocus())
    return f
  }
  return [actor('51',V(.578,-.624,-.056),.0136),actor('52',V(.836,-.782,-.049),.060)]
}
})()
