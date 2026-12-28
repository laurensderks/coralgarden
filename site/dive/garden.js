/* Geometry comes from the editable Blender libraries. Units are metres. */
// Both resolutions carry the same tissue mask and signed valve identity.
// A valve rotates as one piece. Only the mantle can ripple or draw inward.
window.clamMotion=`
   mantleMask=illum.z;
   spotMix=illum.z*illum.w;
   if(mantleMask<.5){
     float angle=.041*retreat*(2.*illum.w-1.);
     vec2 arm=position.yz-vec2(0.,.004);
     transformed.yz=mat2(cos(angle),sin(angle),-sin(angle),cos(angle))*arm+vec2(0.,.004);
   }else{
     float exposed=smoothstep(.031,.047,position.z);
     float local=1.-smoothstep(.012,.085,distance(shade.xy,position.xy));
     float pull=exposed*retreat*(.82+.18*local);
     transformed-=pull*vec3(.067*position.x,.243*position.y,.0073+.0015*smoothstep(.055,.063,position.z));
     transformed.z+=exposed*(1.-retreat)*(.00021+.0011*abs(current))*sin(1.65*sea+108.*position.x+67.*position.y);
   }`

window.buildGarden=function(scene,reef,school,variant=0){
 const T=THREE,V=T.Vector3, models=window.reefMeshes, meshes=[],sites={},geometries={},live=[],homes={}
 const seconds={value:0}, flow={value:school.flowX}
 // Match the shallow-water sun in water.js. Modulate only its direct
 // contribution, before the renderer applies shadowing. Keep the sky and
 // blue fill unpatterned, including on the back of thin fins.
 const sunlight=T.ShaderChunk.lights_fragment_begin.replace(
   'getDirectionalLightInfo( directionalLight, directLight );',`
     getDirectionalLightInfo( directionalLight, directLight );
     if(inverseTransformDirection(directLight.direction,viewMatrix).z>.75){
       float up=inverseTransformDirection(normal,viewMatrix).z;
       directLight.color*=1.+.65*web*smoothstep(.05,.65,up)
                          *smoothstep(.04,.55,dot(normal,directLight.direction));
     }`)
 // Rest-space anchors separate each small moving structure from its rigid support.
 function addAnchors(g,id){
   const pos=g.attributes.position, indices=g.index.array
   const parent=Int32Array.from({length:pos.count},(_,i)=>i)
   function root(i){while(parent[i]!==i){parent[i]=parent[parent[i]];i=parent[i]}return i}
   for(let i=0;i<indices.length;i+=3){
     const a=root(indices[i]),b=root(indices[i+1]),c=root(indices[i+2])
     const k=Math.min(a,b,c)
     parent[a]=parent[b]=parent[c]=k
   }
   // Both crab exports keep the original vertices at the start. Give
   // subdivided leg and claw vertices the joint of their connected part.
   if(id==='13'){
     const joint=Uint16Array.from(parent,(_,i)=>root(i))
     g.setAttribute('rootPart',new T.BufferAttribute(joint,1))
     return
   }
   const groups=new Map(), anchors=new T.BufferAttribute(new Float32Array(pos.count*4),4)
   for(let i=0;i<pos.count;i++){
     const key=root(i)
     if(!groups.has(key))groups.set(key,{first:key,n:0,bottom:Infinity,top:-Infinity})
     let p=groups.get(key)
     const h=pos.getZ(i)
     if(h<p.bottom){p.bottom=h;p.base=i}
     p.top=Math.max(p.top,h);p.n++
   }
   for(let i=0;i<pos.count;i++){
     const p=groups.get(root(i))
     const b=id==='05'?p.base:p.first
     const part=id==='05'||(id==='04'&&p.n<90)||(id==='06'&&p.n>100&&p.n<600)
     const weight=part?T.MathUtils.clamp((pos.getZ(i)-p.bottom)/Math.max(.0001,p.top-p.bottom),0,1):0
     anchors.setXYZW(i,pos.getX(b),pos.getY(b),pos.getZ(b),weight)
   }
   g.setAttribute('rootPart',anchors)
 }
 function unpack(id,data=models[id]){
   const {lo,span,p,c,f}=data
   const bytes=(s,A)=>new A((Uint8Array.fromBase64?Uint8Array.fromBase64(s):Uint8Array.from(atob(s),ch=>ch.charCodeAt(0))).buffer)
   const raw=bytes(p,Uint16Array),pos=new Float32Array(raw.length)
   for(let k=0;k<raw.length;k++)pos[k]=lo[k%3]+raw[k]*span[k%3]/65535
   const pigment=bytes(c,Uint8Array),colors=new Uint8Array(pos.length)
   for(let i=0;i<pos.length/3;i++)for(let j=0;j<3;j++)colors[3*i+j]=pigment[4*i+j]
   const g=new T.BufferGeometry()
   g.setAttribute('position',new T.BufferAttribute(pos,3))
   g.setAttribute('color',new T.BufferAttribute(colors,3,true))
   const Index=pos.length/3>=65536?Uint32Array:Uint16Array
   let indices
   if(data.delta){
     const stream=bytes(f,Uint8Array)
     indices=new Index(data.delta)
     let previous=0,k=0
     for(let i=0;i<indices.length;i++){
       let d=stream[k++]
       if(d&128){
         d=(d&127)|(stream[k++]<<7)
         if(d&16384)d=(d&16383)|(stream[k++]<<14)
       }
       previous+=(d>>>1)^-(d&1)
       indices[i]=previous
     }
     if(k!==stream.length)throw Error('Incomplete reef indices '+id)
   }else indices=bytes(f,Index)
   g.setIndex(new T.BufferAttribute(indices,1))
   if(data.l){
     g.setAttribute('pigment',new T.BufferAttribute(pigment,4,true))
     // The extra two components are needed only by the full polyp rigs.
     const illumination=bytes(data.l,Uint8Array)
     g.setAttribute('illum',new T.BufferAttribute(illumination,illumination.length/(pos.length/3),true))
   }else if(['04','05','06','13'].includes(id))addAnchors(g,id)
   if(data.n)g.setAttribute('normal',new T.BufferAttribute(bytes(data.n,Int8Array),3,true))
   else g.computeVertexNormals()
   if(['02','07','09','10','14','18','19','26','27','28'].includes(id)){
     const skin=[],fins=[],idx=g.index.array
     const opacity=new Float32Array(pos.length/3)
     for(let i=0;i<opacity.length;i++)opacity[i]=pigment[4*i+3]/255
     g.setAttribute('film',new T.BufferAttribute(opacity,1))
     for(let i=0;i<idx.length;i+=3)(opacity[idx[i]]<.998?fins:skin).push(idx[i],idx[i+1],idx[i+2])
     if(fins.length){
       const membrane=new T.BufferGeometry()
       for(const k in g.attributes)membrane.setAttribute(k,g.attributes[k])
       membrane.setIndex(fins)
       g.setIndex(skin)
       g.userData.membrane=membrane
     }
   }
   if(id==='29'||id==='30')g.setAttribute('film',new T.BufferAttribute(new Float32Array(pos.length/3).fill(1),1))
   g.computeBoundingSphere()
   return g
 }
 const noise=`
 float fleck(vec2 p){return fract(52.982*fract(dot(p,vec2(.0671,.00584))));}
 float pores(vec2 p){
   vec2 ij=floor(p),uv=fract(p);float r=4.;
   for(int x=-1;x<2;x++)for(int y=-1;y<2;y++){
     vec2 c=vec2(float(x),float(y));
     vec2 d=uv-c-.5-.49*(vec2(fleck(ij+c),fleck(ij+c+39.))-.5);
     r=min(r,dot(d,d));
   }
   r=sqrt(r);
   return .87+.23*exp(-112.*(r-.36)*(r-.36))-.31*exp(-65.*r*r);
 }`
 function create(id,p,mult=1,angle=0,fish=null){
   const g=geometries[id]??=unpack(id), span=models[id].span, length=span[0], high=span[2], rate={value:0},stroke={value:0},bite={value:0},fold={value:0}
   const drift={value:new T.Vector2()}
   const mat=new T.MeshPhongMaterial({vertexColors:true,side:T.DoubleSide,shininess:fish?42:20,specular:fish?0x354644:0x162523})
   if(id==='19')mat.specular.setHex(0x293934)
   const m=new T.Mesh(g,mat)
   m.position.copy(p);m.rotation.z=angle;m.scale.setScalar(mult)
   m.receiveShadow=true
   m.castShadow=!fish
   m.userData.reefId=id
   m.name=reefRecords.find(o=>o.id===id).commonName
   const start=new V(...models[id].lo)
   const hostA={value:new V(1,1,1)},hostB={value:new V(1,1,1)},shade={value:new V(1,1,1)}
   if(id==='12')m.userData.visitors={value:Array.from({length:10},()=>new T.Vector4(1,1,1,0))}
   const lip=({'02':-.012,'07':-.018,'09':-.161,'10':-.065,'14':-.0192,'18':0,'19':-.0487,'26':-.044,'27':-.092,'28':-.023})[id]||0
   m.userData.focus=g.boundingSphere.center.clone().multiplyScalar(mult).applyAxisAngle(new V(0,0,1),angle).add(p)
   m.userData.size=Math.max(...span)*mult
   const nightExtension=m.userData.nightExtension={value:0}
   m.userData.response=fold
   m.userData.drift=drift
   m.userData.stem=p
   if(id==='13')m.userData.anchorCrab=g=>addAnchors(g,id)
   let bend=''
   if(fish&&id!=='19')bend=`
     float tail=1.-smoothstep(-.48,.21,q.x);
     float yBeat=sin(flap+4.3*q.x);
     transformed.y+=len*(.021+pace*.040)*tail*yBeat*${id==='02'?'(.04+.96*pace)':'1.'};
     ${+id<=28?`
     // Positive yaw carries the snout to the left. Let the rear of the body
     // keep its old heading briefly, without displacing the mouth or flank.
     float arc=tail*tail*drift.x*${id==='02'?'.015':'.043'};
     transformed.y+=len*arc;
     transformed.x+=len*arc*arc*1.35;
     `:''}
     transformed.x+=len*.004*tail*yBeat*yBeat;
     float fin=smoothstep(.085,.19,abs(q.y))*smoothstep(-.27,-.06,q.x);
     ${['02','07','09','10','14','18','19','26','27','28'].includes(id)?'fin=0.;':''}
     transformed.y+=sign(q.y)*len*.022*fin*sin(flap*.86);
     ${id==='28'?`
     // Open the scoop around the lip that contacts the sand. Retract the
     // mandible as it lowers and lift the upper rim above the dark gape.
     float jaw=openJaw*smoothstep(.406,.497,q.x);
     float lower=1.-smoothstep(-.026,-.016,q.z);
     transformed.x-=len*.0065*jaw*lower;
     transformed.z+=len*jaw*(.009-.015*lower);
     transformed.y*=1.+.038*jaw*lower;
     // The filament tips trail the web and fold down in the burrow.
     float sail=smoothstep(.106,.20,q.z)*smoothstep(-.036,.008,q.x);
     float foldFin=sail*(.44*nightExtension+.054*pace);
     transformed.x-=len*foldFin*max(0.,q.z-.091);
     transformed.z-=len*foldFin*max(0.,.196-q.x);
     transformed.y+=len*sail*(.006+.009*pace)*sin(sea*2.57+q.x*13.-q.z*17.+flap*.32);
     `:`transformed.z-=len*.018*openJaw*smoothstep(.28,.47,q.x)*(1.-smoothstep(${(lip-.024).toFixed(4)},${lip.toFixed(4)},q.z));`}
     float webbing=(1.-step(.999,film))*smoothstep(-.19,.06,q.x)*smoothstep(${id==='18'?'.041,.073':id==='26'?'.077,.134':id==='27'?'.089,.149':id==='28'?'.051,.088':'.073,.165'},abs(q.y));
     ${['02','07','09','10','14','18','19','26','27','28'].includes(id)?`
     // Preserve the insertion at the gill cover, then fan the free edge outwards.
     float reach=smoothstep(${id==='02'?'.093,.143':id==='07'?'.093,.166':id==='18'?'.036,.070':'.059,.123'},abs(q.y));
     webbing*=reach;
     float phase=flap+1.45*sign(q.y)+q.x*6.2+sea*1.09;
     transformed.y+=len*sign(q.y)*webbing*(.010+.021*sin(phase));
     transformed.x+=len*webbing*.009*cos(phase);
     transformed.z+=len*webbing*.013*cos(phase+.55);
     webbing=0.;
     `:''}
     transformed.y+=sign(q.y)*len*${id==='18'?'.014':'.038'}*webbing*sin(flap*1.6+23.*q.x);
     transformed.x+=len*${id==='18'?'.010':'.021'}*webbing*cos(flap*1.6+23.*q.x);
     ${['02','07','09','10','14','18','19','26','27','28'].includes(id)?'transformed.y+=len*.0048*sign(q.y)*smoothstep(.018,.055,abs(q.y))*(1.-smoothstep(.076,.16,abs(q.z)))*smoothstep(.049,.143,q.x)*(1.-smoothstep(.21,.31,q.x))*step(.999,film)*sin(sea*'+(id==='02'?'8.13':'6.83')+');':''}
     filmLight=film;
   `
   if(id==='19')bend=`
     // When travelling, let the bend start at midbody. During a cleaning
     // visit only the tail moves, leaving all five contacts registered.
     float turn=clamp(drift.x,-1.,1.);
     float lift=clamp(drift.y,-1.,1.);
     float flex=smoothstep(.015,.26,abs(turn)+abs(lift));
     float travel=max(0.,-.135*(1.-flex)-q.x);
     float thrust=(.046+.59*pace)*(1.-.51*abs(turn));
     vec3 posedNormal=normal;
     if(travel>0.){
       vec3 rear=vec3(0.);
       // Bend in yaw and pitch along the same segment. Rotate each rib
       // with the tangent so the inside of a turn compresses naturally.
       float angle=0.,tilt=0.;
       for(int i=0;i<5;i++){
         float s=(float(i)+.5)*.2*travel;
         float trailing=smoothstep(0.,.47,s);
         angle=1.24*turn*trailing+thrust*smoothstep(.06,.34,s)*sin(flap-7.8*s);
         tilt=.53*lift*trailing;
         rear+=vec3(1.-cos(angle)*cos(tilt),sin(angle)*cos(tilt),sin(tilt));
       }
       mat2 yawBend=mat2(cos(angle),-sin(angle),sin(angle),cos(angle));
       mat2 pitchBend=mat2(cos(tilt),-sin(tilt),sin(tilt),cos(tilt));
       vec3 rib=vec3(0.,q.yz);
       rib.xz=pitchBend*rib.xz;
       rib.xy=yawBend*rib.xy;
       transformed+=len*(rear*(travel*.2)+rib-vec3(0.,q.yz));
       posedNormal.xz=pitchBend*posedNormal.xz;
       posedNormal.xy=yawBend*posedNormal.xy;
       // The trailing web cups into the stroke and opens under load.
       float tip=smoothstep(.365,.496,-q.x);
       transformed.z*=1.+tip*(.21*pace+.064*abs(turn)-.04+.036*cos(2.*flap));
       transformed.y+=len*tip*.006*sin(flap-3.07+7.*q.z);
     }
     // Only the paired pectorals have this range of transmittance.
     // Rotate about the gill insertion, twisting the free edge on recovery.
     if(film<.814){
       float side=sign(q.y);
       float reach=smoothstep(.0,.032,length(vec2(q.x-.23,abs(q.y)-.084))-.008);
       float phase=flap+side*(.32+.83*turn+.23*sin(sea*1.81))-.53*smoothstep(.0,.14,.23-q.x);
       float fan=.5+.5*sin(phase);
       float spread=reach*(.054+.18*pace+(.61+.23*pace)*fan+.25*abs(turn)-.18*side*turn);
       vec2 ray=vec2(.23-q.x,abs(q.y)-.084);
       float across=ray.y*cos(spread)+ray.x*sin(spread);
       float twist=reach*(.26*fan+.29*cos(phase)+.14*side*turn-.18*lift);
       transformed.x=len*(.23-ray.x*cos(spread)+ray.y*sin(spread));
       transformed.y=side*len*(.084+across*cos(twist)-(q.z+.021)*sin(twist));
       transformed.z=len*(-.021+across*sin(twist)+(q.z+.021)*cos(twist));
       posedNormal.xy=mat2(cos(spread),-side*sin(spread),side*sin(spread),cos(spread))*posedNormal.xy;
       posedNormal.yz=mat2(cos(twist),side*sin(twist),-side*sin(twist),cos(twist))*posedNormal.yz;
     }
     vNormal=normalize(normalMatrix*posedNormal);
     // A small ventilatory cycle, then a wider scoop when foraging.
     float pump=.5+.5*sin(sea*5.36+.38*sin(1.71*sea));
     float cheek=smoothstep(.222,.25,q.x)*(1.-smoothstep(.26,.319,q.x));
     transformed.y+=len*sign(q.y)*.0029*cheek*pump*smoothstep(.024,.07,abs(q.y))*step(.998,film);
     float jaw=smoothstep(.407,.494,q.x)*(.0036*(1.-pump)+.024*openJaw);
     float lowLip=1.-smoothstep(-.036,-.022,q.z);
     transformed.z+=len*jaw*(.21-lowLip);
     transformed.x-=len*.33*jaw*lowLip;
     filmLight=film;
   `
   if(id==='29'||id==='30'){
     mat.customProgramCacheKey=()=>id
   }
   if(+id>=21&&window.sandBend&&!models[id].l)bend=window.sandBend(id,g,models[id],bend)
   if(id==='05')bend=`
     float h=max(0.,rootPart.z);
     float swing=1.28*current+.033*sin(sea*1.8-h*92.+rootPart.y*22.);
     float hinge=swing*min(h/.024,1.);
     float x=position.x-rootPart.x,z=position.z-rootPart.z;
     transformed.x+=h*h*1.1*swing/.05+x*(cos(hinge)-1.)+z*sin(hinge);
     transformed.z+=z*(cos(hinge)-1.)-x*sin(hinge);
   `
   if(id==='20')bend=`
    float load=dot(drift,normal.xy);
    float ripple=sin(sea*1.55+position.y*72.+position.x*33.);
    float resistance=.27+.84*abs(load)/max(.018,length(drift));
    vec2 push=drift*resistance*(1.+.13*ripple);
    transformed.xy+=push*position.z*w;
    transformed.z-=.46*dot(push,push)*position.z*w;
   `
   if(id==='06')bend=`
     float tip=rootPart.w*rootPart.w;
     vec2 u=rootPart.xy;
     float pulse=1.46*sea+u.y*36.+sin(u.x*93.+sea*.65);
     transformed.xy+=tip*vec2(.075*current+.004*sin(pulse),.0021*cos(pulse+u.x*40.));
     for(int j=0;j<2;j++){
       vec3 delta=position-(j==0?hostA:hostB);
       float touch=1.-smoothstep(.012,.060,length(delta));
       transformed.xy+=.009*tip*touch*normalize(delta.xy+vec2(.00001));
       transformed.z-=.005*tip*touch;
     }
     transformed.z-=tip*(retreat*.019+.0014*cos(pulse));
   `
   if(id==='15')bend=`
     if(gl_VertexID>=441 && gl_VertexID<797){
       float reach=gl_VertexID<479?smoothstep(.00048,.00374,-position.y):1.;
       transformed+=vec3(-.00004,.00388,-.00183)*reach*smoothstep(.39,.96,retreat);
     }else if(gl_VertexID>=385){
       vec3 anchor=vec3(0.,0.,.00132);
       vec3 crown=position-anchor;
       float visible=1.-smoothstep(.0,.98,retreat);
       transformed=anchor+crown*vec3(visible,visible,1.-smoothstep(.23,1.,retreat)*1.05);
       transformed.xy+=visible*w*w*vec2(current*.006,.00037*sin(sea*1.6+position.y*270.));
     }
   `
   if(id==='16'||id==='17')bend=`
     float sway=smoothstep(${id==='16'?'.071':'.085'},low+height,position.z);
     float localArea=1.-smoothstep(.022,.089,distance(shade.xy,position.xy));
     float foldArea=retreat*localArea*${id==='16'?'.57':'.14'};
     float h=sin(55.*position.y+11.*position.x+sea*1.4+4.*sin(sea*.4+position.x*12.));
     transformed.xy+=height*sway*(drift*.65+min(1.,length(drift)*14.)*vec2(.044*h,.029*cos(position.x*47.+sea*1.34)));
     transformed.z-=height*sway*(foldArea*.48+.018*h-.027*nightExtension*(1.-retreat));
   `
   if(id==='08')bend=window.clamMotion
   if(id==='04')bend=`
     float localShade=1.-smoothstep(.028,.115,length(position.xy-shade.xy));
     float flex=rootPart.w;
     vec3 sprig=position-rootPart.xyz;
     transformed+=sprig*flex*(.18*localShade-.68*retreat+.34*nightExtension*(1.-retreat));
     transformed.xy+=flex*vec2(.0014*current+.00006*sin(sea*1.4+position.y*52.),.00009*cos(sea*1.7+position.x*80.));
   `
   if(id==='13')bend=`
      // Alternating walking legs advance by the amount actually travelled.
      int joint=int(rootPart.x);
      bool leftLeg=joint>=8948&&joint<10332;
      bool rightLeg=joint>=11242&&joint<12626;
      if(leftLeg||rightLeg){
        float pair=floor(float(joint-(leftLeg?8948:11242))/346.);
        float phase=(walk+pair+(leftLeg?1.:0.))*3.14159265;
        float grip=1.-smoothstep(.00045,.0056,position.z);
        transformed.z+=.00047*grip*pow(max(0.,sin(phase)),2.);
        transformed.x-=.00031*grip*sin(phase);
      }
      vec2 claw=vec2(position.y+.002,position.z-.00505);
      float raised=joint>=${models[id].claws||13536}?1.:0.;
      float rot=-retreat*.53*raised*(position.x>0.?1.:.6);
      transformed.y=claw.x*cos(rot)-claw.y*sin(rot)-.002;
      transformed.z+=claw.y*(cos(rot)-1.)+claw.x*sin(rot);
   `
   mat.customProgramCacheKey=()=>id
   mat.onBeforeCompile=s=>{
     Object.assign(s.uniforms,{nightExtension,drift,walk:m.userData.walk||{value:0},hostA,hostB,shade,sea:seconds,current:flow,pace:rate,flap:stroke,openJaw:bite,retreat:fold,len:{value:length},height:{value:high},low:{value:start.z}})
     s.vertexShader=(fish?'attribute float film; varying float filmLight;\n':'attribute vec4 rootPart;\n')+'uniform vec3 hostA,hostB,shade; varying vec3 habitat,localP;uniform vec2 drift;uniform float nightExtension,walk,sea,current,pace,flap,openJaw,retreat,len,height,low;\n'+s.vertexShader.replace('#include <begin_vertex>',`
      #include <begin_vertex>
      localP=position;
      float w=clamp((position.z-low)/height,0.,1.);
      vec3 q=position/len;
      ${bend}
      ${window.sandConform?.(id)||''}
      habitat=(modelMatrix*vec4(transformed,1.)).xyz;`)
     s.fragmentShader=(fish?'varying float filmLight;\n':'')+'varying vec3 habitat,localP;uniform float nightExtension,sea,retreat;uniform vec3 shade;\n'+noise+'\n'+s.fragmentShader.replace('#include <color_fragment>',`
       #include <color_fragment>
       diffuseColor.rgb=pow(diffuseColor.rgb,vec3(2.12));
       ${id==='26'?`
         // The mottled phase follows the skin, including when the lamp moves.
         vec2 pelt=localP.xz*vec2(124.,163.);
         float blotches=sin(.67*pelt.x+sin(pelt.y))+cos(1.16*pelt.y-.34*pelt.x)+.49*sin(1.56*pelt.x+.94*pelt.y);
         float mask=smoothstep(-.7,.69,blotches+.26*fleck(floor(pelt*4.)));
         float flank=smoothstep(.055,.49,diffuseColor.r);
         vec3 duskSkin=mix(vec3(.057,.053,.036),vec3(.38,.365,.24),mask);
         diffuseColor.rgb=mix(diffuseColor.rgb,duskSkin,.81*nightExtension*flank);
       `:''}
       ${fish?'diffuseColor.a=clamp(.14+.86*filmLight,0.,1.);':''}
       vec2 uv=habitat.xy-vec2(1.65,-1.15)/3.1*habitat.z;
       float wave=sin(uv.x*24.+1.64*sea+2.4*cos(18.*uv.y-sea))+sin(uv.y*20.-.88*sea+cos(uv.x*21.+sea));
       float web=exp(-8.*wave*wave);
       float grain=fleck(floor((localP.xy+vec2(.41,.71)*localP.z)*5800.));
       diffuseColor.rgb*=vec3(.93,1.,1.035)*(.9+.097*grain);
       ${id==='08'?`
         // The compact mesh stores the local mean colour. Reconstruct
         // the same spot field as clam08/shape.py up to the pixel limit.
         vec3 mm=localP*1000.;
         float detail=spotMix*(1.-smoothstep(.34,1.32,length(fwidth(mm))));
         if(detail>.001){
           float a=mm.x+.43*sin(mm.y*.71+mm.x*.46)+1.27*cos(mm.y*.24-.32*mm.x)+.26*sin(1.85*mm.y+.34*mm.z);
           float b=mm.y+.26*sin(.97*mm.x-.53*mm.y)+.49*sin(.63*mm.y+.54*mm.x)+1.3*cos(.2*mm.x)+.12*(mm.z+1.2);
           float spots=sin(4.69*a+sin(b*1.25))*.46+cos(5.86*b-.71*a)*.47+.17*sin(4.3*a+4.21*b);
           diffuseColor.rgb*=mix(vec3(1.),mix(vec3(.19,.21,.38),vec3(2.25,2.46,1.94),smoothstep(-.18,.28,spots)),detail);
         }
       `:''}
       ${id==='19'?`
         // Use the sculpted scale edges as the iridescence mask. The pigment
         // stays fixed while the changing view picks out successive rows.
         vec3 body=localP/${length.toFixed(7)};
         vec2 grainPos=body.xz*vec2(29.,41.);
         float nearDetail=1.-smoothstep(.28,.77,length(fwidth(grainPos)));
         float edge=smoothstep(.03,.37,diffuseColor.b-diffuseColor.r)
           *(1.-smoothstep(.08,.224,body.x))*step(.998,filmLight);
         float glance=abs(dot(normalize(vViewPosition),normalize(vNormal)));
         float flash=.5+.5*cos(15.*glance+3.5*grainPos.x+.65*sin(4.4*grainPos.y));
         diffuseColor.rgb*=vec3(.97,1.04,1.)+vec3(.04,.21,.44)*edge*nearDetail*flash;
         vec2 iris=(body.xz-vec2(.29917,.06605))/vec2(.0177,.01809);
         vec2 glint=iris-vec2(.125,.23)-.21*normalize(vViewPosition).xy;
         diffuseColor.rgb+=vec3(.84,.99,1.)*exp(-104.*dot(glint,glint));
       `:''}
       ${['07','09','10','14','18','26','27','28'].includes(id)?`
         // Scalloped scale margins in body space. Keep fins, face and tail smooth.
         vec3 body=localP/${length.toFixed(7)};
         ${id==='28'?`
         // Small reflective flecks live only within the cheek pigment.
         // Filter the field at distance and shade it with the actual lights.
         vec2 grainPos=localP.xz*7800.;
         float resolved=1.-smoothstep(.38,1.24,length(fwidth(grainPos)));
         if(body.x>.225&&body.z<.043&&filmLight>.99){
           float amber=smoothstep(.19,.61,diffuseColor.r-diffuseColor.b);
           float cheek=amber*(1.-smoothstep(.40,.475,body.x))*(1.-smoothstep(-.025,.022,body.z));
           diffuseColor.rgb*=1.+vec3(.77,.42,0.)*cheek;
           float blue=smoothstep(.26,.66,diffuseColor.b-diffuseColor.r);
           float seed=fleck(floor(grainPos));
           float angle=abs(dot(normalize(vViewPosition),normalize(vNormal)));
           float glint=pow(max(0.,cos(seed*6.283+angle*16.)),8.);
           vec3 pigment=diffuseColor.rgb*vec3(.66,1.13,1.16);
           pigment*=1.+resolved*(.43*seed-.28);
           pigment+=vec3(.37,.58,.65)*resolved*glint;
           diffuseColor.rgb=mix(diffuseColor.rgb,pigment,blue);
         }
         `:''}
         ${id==='07'?`
         vec2 iris=(localP.xz-vec2(.038121,.0037677))/vec2(.0028,.002843);
         vec2 deltaI=iris-vec2(-.25,.33)-.25*normalize(vViewPosition).xy;
         diffuseColor.rgb+=(1.-smoothstep(.86,1.06,length(iris)))*vec3(1.,.95,.85)*exp(-95.*dot(deltaI,deltaI));
         `:''}
         vec2 tile=body.xz*vec2(${id==='10'?'20.,25.':id==='09'?'38.,42.':id==='14'?'23.,32.':id==='18'?'43.,53.':'29.,35.'});
         tile.y+=.37*sin(6.*body.x+body.z*2.)+.53*body.z*body.x;
         tile.x+=.5*mod(floor(tile.y),2.);
         vec2 cell=fract(tile)-.5;
         float lip=cell.x-.26+1.16*cell.y*cell.y;
         float border=exp(-125.*lip*lip);
         float ripple=exp(-97.*(lip+.105)*(lip+.105));
         float layer=(1.-smoothstep(.28,.45,length(fwidth(tile))))*smoothstep(-.37,-.19,body.x)*(1.-smoothstep(.1,.245,body.x))*step(.99,filmLight);
         diffuseColor.rgb*=1.+layer*(.091*ripple-.12*border+.085*(fleck(floor(tile))-.5));
       `:''}
       ${id==='12'?`
         #ifndef INTEGRATED_CUPS
         vec3 angle=abs(normalize(cross(dFdx(localP),dFdy(localP))));
         vec2 heather=(angle.z>max(angle.x,angle.y)?localP.xy:angle.x>angle.y?localP.yz:localP.xz)/.00172;
         heather+=vec2(.095*sin(heather.y*2.4),.12*cos(heather.x*1.83));
         float localArea=1.-smoothstep(.014,.087,distance(shade.xy,localP.xy));
         float nearby=1.-smoothstep(.25,.95,length(fwidth(heather)));
         if(nearby>.01){
           float pulse=.85+.11*sin(sea*1.5+localP.x*114.+localP.y*83.);
           float r=pores(heather+.022*vec2(cos(sea),sin(sea)));
           diffuseColor.rgb*=mix(1.,r,nearby*pulse*(1.-.83*retreat*localArea));
           diffuseColor.rgb*=.93+.14*fleck(floor(heather*23.));
         }
         #endif
       `:''}
       ${['13','15','16','17','20'].includes(id)?`
         vec2 filmUV=(localP.xy+vec2(.74,-.81)*localP.z)*${['13','15'].includes(id)?'8600.':'3500.'};
         float fine=1.-smoothstep(.65,2.35,length(fwidth(filmUV)));
         float patina=fleck(floor(filmUV*.4));
         float dapple=sin(filmUV.y*.094+3.*sin(filmUV.x*.12))*cos(filmUV.x*.071+sin(filmUV.y*.21));
         diffuseColor.rgb*=1.+fine*(.12*(patina-.5)+.065*dapple);
       `:''}
       ${id==='04'?`
         vec3 n=abs(normalize(cross(dFdx(localP),dFdy(localP))));
         vec2 xy=n.z>max(n.x,n.y)?localP.xy:n.y>n.x?localP.xz:localP.yz;
         vec2 co=xy/.00145;
         float t=1.-smoothstep(.25,1.03,max(length(dFdx(co)),length(dFdy(co))));
         if(t>.005)diffuseColor.rgb*=mix(1.,pores(co+vec2(.17*sin(co.y),.13*sin(.65*co.x))),t);
         diffuseColor.rgb*=vec3(.83,.765,.735)*(.83+.23*grain+.095*sin(localP.y*29.));
       `:''}
     `).replace('#include <lights_fragment_begin>',sunlight).replace('#include <opaque_fragment>',`
       float rim=pow(1.-abs(dot(normalize(vViewPosition),normal)),3.);
       outgoingLight+=diffuseColor.rgb*rim*${fish?'.14':'.22'};
       ${['11','12','15','16','17','20'].includes(id)?`
         vec3 facingEye=normalize(vViewPosition);
         float sheen=pow(1.-abs(dot(facingEye,normal)),1.75);
         vec3 tissue=sqrt(diffuseColor.rgb)*vec3(.085,.063,.057);
         outgoingLight=outgoingLight*vec3(.92,.92,.94)+sheen*tissue;
       `:''}
       ${id==='06'? `
          vec3 glow=diffuseColor.rgb*vec3(1.12,.94,.9)*(.3+.3*rim);
          float pores=fleck(floor(vec2(localP.x+.76*localP.y,localP.z+.28*localP.y)*2900.));
          outgoingLight=(outgoingLight*.69+glow*smoothstep(.032,.11,localP.z))*(.925+.14*pores);
       `:''}
       ${id==='08'? `
          float sheen=sin(localP.x*812.+sin(680.*localP.y)*3.5+localP.y*190.+rim*5.);
          vec3 tissue=outgoingLight*vec3(.88,1.,1.04)*(1.+.074*sheen)+vec3(.006,.042,.054)*rim;
          vec3 shell=outgoingLight*vec3(1.15,1.04,.94)+diffuseColor.rgb*vec3(.135,.111,.084);
          float shadeBand=1.-smoothstep(.012,.052,abs(localP.x-.25*localP.y-clamSweep));
          outgoingLight=mix(shell,tissue,mantleMask)*(1.-.54*shadeBand*smoothstep(.0,.038,localP.z));
       `:''}
       ${fish?`
          float lustre=pow(abs(dot(normal,normalize(vec3(-.55,.58,.73)))),7.);
          outgoingLight+=vec3(.045,.074,.071)*lustre*sqrt(diffuseColor.rgb);
          ${id==='28'?`
          // Preserve the warm cheek in the blue water around the fish.
          // Lift shaded midtones while retaining both darkness and highlights.
          float gold=smoothstep(.18,.65,diffuseColor.r-diffuseColor.b)*smoothstep(.215,.285,body.x);
          float jaw=gold*(1.-smoothstep(-.028,.012,body.z));
          outgoingLight+=jaw*vec3(.67,.42,0.)*outgoingLight*max(vec3(0.),1.-outgoingLight);
          outgoingLight=mix(outgoingLight,vec3(dot(outgoingLight,vec3(.24,.65,.11))),.068-.059*gold);
          `:`
          outgoingLight=mix(outgoingLight,vec3(dot(outgoingLight,vec3(.24,.65,.11))),.068);
          `}
       `:''}
       vec3 highlight=max(outgoingLight-.67,vec3(0.));
       outgoingLight=min(outgoingLight,vec3(.67))+.33*(1.-exp(-highlight*3.1));
       #include <opaque_fragment>`)
     if(id==='08'){
       s.uniforms.clamSweep=m.userData.sweep
       s.vertexShader='attribute vec4 illum; varying float mantleMask,spotMix;\n'+s.vertexShader
       s.fragmentShader='uniform float clamSweep; varying float mantleMask,spotMix;\n'+s.fragmentShader
     }
   }
   if(g.userData.membrane){
     const fins=mat.clone()
     fins.transparent=true
     fins.depthWrite=+id>=11 // Give the depth-aware lens a coherent fin silhouette.
     fins.customProgramCacheKey=mat.customProgramCacheKey
     fins.onBeforeCompile=mat.onBeforeCompile
     const edges=new T.Mesh(g.userData.membrane,fins)
     edges.userData=m.userData
     edges.receiveShadow=true
     edges.renderOrder=2
     m.add(edges);meshes.push(edges)
   }
   if(models[id].cups||id==='21') window.openFringe?.(m,id,models[id].cups,seconds,flow,shade,fold)
   scene.add(m);m.updateMatrixWorld()
   meshes.push(m)
   if(!fish&&!sites[id])sites[id]=m
   live.push({m,fish,rate,bite,stroke,fold,id,hostA,hostB,shade})
   return m
 }
 // New limestone ledges grow from below the sand. The exposed top anchors each animal.
 function ledge(x,y,z,rx,ry,salt,turf=false,flatTop=false){
   const rz=(z+.315)*.56
   const flat=flatTop||salt===39||salt===4||salt===5
   const g=reef.limestone.ledge(rx,ry,rz,salt,turf,flat)
   const m=new T.Mesh(g,reef.rocks[0].material)
   m.name='Reef limestone '+salt
   m.position.set(x,y,z-rz);m.castShadow=m.receiveShadow=true
   m.userData.reefId='rock';m.updateMatrixWorld();scene.add(m);reef.rocks.push(m)
   reef.obstacles.push([x,y,z-rz,rx,ry,rz])
   return m
 }
 const V3=(...xyz)=>new V(...xyz)
 function spots(mesh,x,y,dx,dy){
   const out=[]
   for(let i=0;i<15;i++){
     const a=i*2.39996,r=Math.sqrt(i/15)
     const hit=new T.Raycaster(V3(x+dx*r*Math.cos(a),y+dy*r*Math.sin(a),1),V3(0,0,-1)).intersectObject(mesh,false)[0]
     if(hit)out.push(hit.point)
   }
   return out.sort((a,b)=>b.z-a.z)
 }
 ledge(-.58,-.14,.058,.251,.21,4)
 create('04',V3(-.58,-.14,.026))
 reef.obstacles.push([-.58,-.14,.11,.208,.174,.14])
 ledge(.512,-.22,.054,.183,.167,5)
 create('06',V3(.512,-.22,.043))
 reef.obstacles.push([.512,-.22,.077,.114,.099,.07])
 const slab=ledge(.025,-.462,.03,.167,.113,9,true)
 ledge(-.324,-.335,.084,.147,.116,39)
 // The pocket is a separate limestone surface. Hide it for the specimen
 // view without lifting, scaling or relocating the animal.
 const cx=-.445,cy=-.692,cz=reefSandHeight(cx,cy)-models['08'].lo[2]-.003
 const clam=create('08',V3(cx,cy,cz),1,-.20)
 function clamPocket(rim){
   const xyz=[],rgb=[],uv=[],faces=[],n=rim.length
   const {sin,cos,PI}=Math
   const base=new T.Color(0xb4ad8a),lichen=new T.Color(0x717a54),crust=new T.Color(0x925e60)
   for(let j=0;j<=41;j++)for(let i=0;i<n;i++){
     const [x,y,z]=rim[i],a=2*PI*i/n-PI
     const r=Math.max(0,(j-4)/37),u=1-Math.pow(1-r,1.3)
     const edge=1+.072*sin(7*a+.41)+.048*cos(9*a)+.02*sin(23*a+1.4)
     const px=x*(1-u)+u*118*cos(a)*edge
     const py=y*(1-u)+u*93*sin(a)*edge
     const d=sin(.167*px+.33*sin(.45*py))*cos(.135*py)+.44*cos(.339*py-.23*px)+.21*sin(1.031*px+.89*py)
     const co=cos(1.2*px+1.7*py+sin(1.6*py))*.6+.4*sin(1.34*px-1.9*py)
     const rise=Math.min(1,j/4), erosion=.5+.5*sin(4*a+1.5)*cos(3*a)
     const h=(z-4.7-2.2*erosion)*(1-u)+u*(51+7*sin(3*a+1.5)+3*cos(8*a))-68*r**3.1
     const zz=h-(1-rise)*16+(1+3.2*u)*d+(.48+.63*u)*co
     xyz.push(px*.001,py*.001,zz*.001)
     uv.push(.012*px+.005*zz,.012*py-.007*zz)
     const tint=base.clone().lerp(lichen,T.MathUtils.smoothstep(d+.4*co,-.68,1))
     tint.lerp(crust,.72*T.MathUtils.smoothstep(.73*cos(.084*px+.13*py)+.53*sin(.23*py)+.28*d,.36,1.23))
     rgb.push(...tint.multiplyScalar((.48+.53*rise)*(.94+.13*d+.11*co)).toArray())
     if(j){
       const k=j*n+i,l=j*n+(i+1)%n
       faces.push(k-n,k,l,k-n,l,l-n)
     }
   }
   const g=new T.BufferGeometry()
   g.setIndex(faces)
   g.setAttribute('position',new T.Float32BufferAttribute(xyz,3))
   g.setAttribute('color',new T.Float32BufferAttribute(rgb,3))
   g.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
   g.computeVertexNormals()
   const rock=new T.Mesh(g,reef.rocks[0].material)
   rock.name='Clam burrow in limestone'
   rock.position.copy(clam.position);rock.rotation.copy(clam.rotation)
   rock.castShadow=rock.receiveShadow=true
   rock.userData.reefId='rock'
   scene.add(rock);rock.updateMatrixWorld();reef.rocks.push(rock)
   return rock
 }
 const pocket=clamPocket(models['08'].rim)
 clam.userData.pocket=pocket
 clam.userData.sweep={value:1}
 clam.userData.passShadow=()=>{clam.userData.darkUntil=seconds.value+.94}
 reef.obstacles.push([...clam.userData.focus.toArray(),.105,.08,.036])
 for(const [x,y,s,a] of [[-.403,-.334,1.11,.04],[-.36,-.396,.92,1.3],[-.276,-.388,.88,-.58],[.44,-.308,.87,.06],[.422,-.329,.83,.9],[-.425,-.168,1.25,.8]]){
   const hit=new T.Raycaster(V3(x,y,1),V3(0,0,-1)).intersectObjects(reef.rocks,false)[0]
   if(hit)create('05',V3(x,y,hit.point.z-.003),s,a)
 }
 homes['02']=V3(-.21,-.108,.237)
 homes['06']=V3(.512,-.22,.157)
 homes.patches09=spots(reef.corals[3],.282,-.264,.05,.026).filter(v=>v.z>.079)
 homes.patches10=spots(slab,.025,-.462,.079,.05)
 homes['09']=homes.patches09[0]||V3(.28,-.26,.123)
 homes['10']=homes.patches10[0]
 const residents=createResidents(reef,school,homes,variant)
 const station=window.buildStation?.({create,ledge,spots,reef,school,sites,models,homes,scene,variant})||{fish:[],step(){}}
 const sand=window.buildSand?.({create,ledge,spots,reef,school,sites,models,homes,scene,variant,slab})
 const fish=[...residents.fish,...station.fish,...(sand?.fish||[])]
 const animals=fish.map(f=>{
    const o=create(f.id,f.p,f.scale,0,f)
    if(f.id==='02')f.shelter=residents.stems
    f.position=f.p;f.heading=f.d;f.length=models[f.id].span[0]*f.scale
    o.userData.reach=f.length/2
    return o
 })
 const up=V3(0,0,1),lateral=new V(),dorsal=new V(),basis=new T.Matrix4()
 const allFish=[...school.fish,...fish]
 const banded=station.fish.filter(f=>f.id==='14')
 function visit(m,dt){
   // Each visitor has its own contact point and memory of a recent
   // brush. A neighbouring patch can reopen even as the fish moves.
   const records=m.userData.visitors.value, onCrab=m===station.grove
   const count=onCrab?1:Math.min(5,banded.length)
   for(let i=count;i<records.length;i++)records[i].w*=Math.exp(-dt*1.55)
   for(let i=0;i<count;i++){
     const f=banded[i], r=records[i]
     lateral.copy(onCrab?station.crab.position:f.position)
     if(!onCrab)lateral.addScaledVector(f.heading,.06*f.length)
     m.worldToLocal(lateral)
     const strength=onCrab?1:1-T.MathUtils.smoothstep(lateral.z,m.userData.size*.85,m.userData.size*1.13)
     const memory=records[i+5]
     if(r.w>.16&&memory.w<r.w*.72)memory.copy(r)
     r.set(lateral.x,lateral.y,lateral.z,r.w+(strength-r.w)*(1-Math.exp(-dt*(strength>r.w?12:2.1))))
   }
 }
 function update(t,dt){
   seconds.value=t;flow.value+=(school.flowX-flow.value)*(1-Math.exp(-dt*4.2))
   for(const {m,fish:f,rate,stroke,bite,fold,id,hostA,hostB,shade} of live){
     m.userData.nightExtension.value=f?.shelter??reefRhythm(school,id,m.position.x)
     if(f){
       m.position.copy(f.p);lateral.crossVectors(up,f.d).normalize();dorsal.crossVectors(f.d,lateral)
       m.quaternion.setFromRotationMatrix(basis.makeBasis(f.d,lateral,dorsal))
       const effort=Math.min(1,f.speed/(f.length*2))
       if(+id<=28){
         // Ease tail amplitude through feeding stops. Use the existing two
         // vector slots for yaw on fish and local flow on rooted organisms.
         rate.value+=(effort-rate.value)*(1-Math.exp(-dt*14))
         m.userData.drift.value.x=f.turn
         if(id==='19')m.userData.drift.value.y=f.lift||0
       }else rate.value=effort
       stroke.value=f.phase;bite.value=f.bite||0
     }else{
       if(id==='12')visit(m,dt)
       if(id==='11'||id==='12'||id==='16'||id==='17'||id==='20'||id==='21'||id==='24'||id==='25'){
         school.current(m.userData.focus,lateral)
         const dx=lateral.x*Math.cos(m.rotation.z)+lateral.y*Math.sin(m.rotation.z)
         const dy=lateral.y*Math.cos(m.rotation.z)-lateral.x*Math.sin(m.rotation.z)
         const speed=1-Math.exp(-dt*(id==='17'?3.7:6.2))
         const d=m.userData.drift.value
         d.x+=(dx-d.x)*speed
         d.y+=(dy-d.y)*speed
       }
       let dist=Infinity,nearest=Infinity
       if(!['08','11','12','16','17','21','22','23'].includes(id))shade.value.set(1,1,1)
       for(const other of allFish){
         if(other.id==='07'&&id==='06'){
           const u=other.scale>.9?hostA:hostB
           u.value.subVectors(other.position,m.position)
           continue
         }
         // A close pass through the upper half of the shell can shade
         // the mantle too. Ignore swimmers below the shell centre.
         if(id==='08'&&other.position.z<m.userData.focus.z)continue
         if(id==='21'||(['04','08','11','12','16','17','22','23'].includes(id)&&other.position.z>m.userData.focus.z-.03)){
           const d=other.position.distanceTo(m.userData.focus)
           if(d<nearest&&d<m.userData.size*.36+.154){
             nearest=d
             shade.value.copy(other.position)
             m.worldToLocal(shade.value)
           }
         }
         dist=Math.min(dist,other.position.distanceTo(m.userData.focus)-(other.length||.08)*.38)
       }
       if(id==='08'){
         const centre=t<m.userData.darkUntil ? .126-.268*(m.userData.darkUntil-t) : 1
         m.userData.sweep.value=centre
         if(Math.abs(centre)<.094){
           shade.value.set(centre,0,.075)
           dist=0
         }
       }
       let target=id==='15'?T.MathUtils.clamp((.074-dist)/.042,0,1)
         :T.MathUtils.clamp((m.userData.size*.36+.11-dist)/.085,0,1)
       if(id==='08')target=Math.max(target,.67*m.userData.nightExtension.value)
       if(id==='15'&&target>.4)m.userData.calmAfter=t+2.1+Math.abs(Math.sin(m.position.x*134.))*3.1
       if(id==='15'&&m.userData.calmAfter>t){
         fold.value+=(1-fold.value)*(1-Math.exp(-dt*29))
         continue
       }
       fold.value+=(target-fold.value)*(1-Math.exp(-dt*(target>fold.value?9:id==='15'?.65:1.25)))
     }
   }
 }
 const beds=sand&&window.plantGarden?.(T,scene,reef,school,sites,ledge,live,flow)
 if(sand){
   school.openGarden(homes['14'],allFish)
   // Pick actual exposed tips on the other colonies. Keep the mesh with
   // each set of points so the snout test follows the fish to its next meal.
   const colonies=[]
   for(const i of [3,1,8,4,7]){
     const mesh=reef.corals[i],p=mesh.geometry.attributes.position
     const cells=new Map(),v=V3()
     for(let j=0;j<p.count;j++){
       v.fromBufferAttribute(p,j).applyMatrix4(mesh.matrixWorld)
       const key=64*Math.floor(v.x/.046)+Math.floor(v.y/.046)
       const tip=cells.get(key)
       if(!tip)cells.set(key,v.clone())
       else if(v.z>tip.z)tip.copy(v)
     }
     const tops=[...cells.values()].sort((a,b)=>b.z-a.z)
     const food=tops.filter(q=>q.z>tops[0].z-.033).slice(0,9)
     if(food.length)colonies.push({mesh,food})
   }
   // Allow a little extra braking distance for the rapid plankton darts.
   for(const f of allFish)f.turnRadius=(f.id==='07'||f.id==='14') ? .59 : .55
   fish.find(f=>f.id==='09').grounds=colonies
   const parrot=fish.find(f=>f.id==='10')
   parrot.grounds=[
     {food:homes.patches10},{food:sand.reefFood.map(site=>site.p)}
   ]
   sand.connect(beds,parrot)
   // A turf patch retains its recovery time when a different species
   // arrives. Both species also leave room for a neighbour's snout.
   school.turf=new Map(sand.foxes[0].grounds.flatMap(g=>g.food).map(s=>[s.p,s]))
   const grazers=[parrot,...sand.foxes]
   school.occupied=(f,p)=>grazers.some(other=>{
     const chosen=other.spot||other.site?.p
     return other!==f&&chosen&&p.distanceToSquared(chosen)<.055**2
   })
   // Plan a crossing only when changing grounds. Check the entire corridor
   // for raised rock and coral, including beds added after the fish spawned.
   // Only the steering target changes. Each swimmer still turns, accelerates
   // and brakes under its own rules, in both daylight and a retreat at dusk.
   school.crossReef=(f,destination,aim,look)=>{
     const p=f.p,L=f.length
     if(f.destination!==destination){
       f.destination=destination
       const dx=destination.x-p.x,dy=destination.y-p.y
       const squared=Math.max(.0001,dx*dx+dy*dy)
       let top=Math.max(p.z,destination.z,.12)
       for(const [x,y,z,a,b,c] of reef.obstacles){
         if(z+c<=top)continue
         const t=T.MathUtils.clamp(((x-p.x)*dx+(y-p.y)*dy)/squared,0,1)
         if(Math.hypot(x-p.x-t*dx,y-p.y-t*dy)<Math.max(a,b)+.55*L)top=z+c
       }
       f.cruiseZ=top+.078+.32*L
     }
     const gap=Math.hypot(destination.x-p.x,destination.y-p.y)
     const rise=f.cruiseZ-p.z
     // Rise before the crossing and drift down over the destination.
     const lift=T.MathUtils.smoothstep(gap,.05,.37)
     aim.copy(destination)
     aim.z=T.MathUtils.lerp(destination.z+.085+.39*L,f.cruiseZ,lift)
     if(rise>.045&&lift>.75){
       const stride=Math.min(1,(.026+.47*rise)/Math.max(.001,gap))
       aim.x=p.x+(aim.x-p.x)*stride
       aim.y=p.y+(aim.y-p.y)*stride
     }
     look.subVectors(aim,p)
     if(gap>.105||Math.abs(aim.z-p.z)>.068)return true
     f.destination=null
     return false
   }
 }
 const stream=window.reefStream?.habitat(T,live,geometries,unpack)
 return {beds,station,sand,sites,fish,animals,meshes,allFish,update,homes,stream,step(dt,t){residents.step(dt,t);station.step(dt,t);sand?.step(dt,t)}}
}
