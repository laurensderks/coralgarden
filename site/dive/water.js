/* Shallow-water light and transport. The same wave field modulates the sand,
   living tissue, limestone, and the view of the water overhead. */
function sandVertex(x,y){
  return -.26+.008*Math.cos(x*38+1.7*Math.sin(y*3.1))+.004*Math.sin(y*14+x*2.2)
}
// Barycentric interpolation on the same two triangles as PlaneGeometry.
window.reefSandHeight=function(x,y){
  const u=(x+8)*180/16,v=(8-y)*180/16,i=Math.floor(u),j=Math.floor(v),a=u-i,b=v-j
  const z=(i,j)=>sandVertex(i*16/180-8,8-j*16/180)
  return a+b<=1?z(i,j)*(1-a-b)+z(i+1,j)*a+z(i,j+1)*b:
    z(i+1,j+1)*(a+b-1)+z(i+1,j)*(1-b)+z(i,j+1)*(1-a)
}
window.addWater=function(scene,school,reef,renderer){
  const T=THREE, clock={value:0}, flow={value:0}
  scene.background=new T.Color(0x075078)
  const ambient=new T.HemisphereLight(0xc8f8ff,0x66969f,1.88)
  ambient.position.set(0,0,1)
  const sun=new T.DirectionalLight(0xfff3da,3.72)
  sun.position.set(1.65,-1.15,3.1)
  sun.castShadow=true
  Object.assign(sun.shadow.camera,{left:-1.55,right:1.55,top:1.55,bottom:-1.55,near:.05,far:7})
  sun.shadow.mapSize.set(1536,1536)
  sun.shadow.bias=-.00019
  sun.shadow.normalBias=.0011
  sun.shadow.camera.updateProjectionMatrix()
  const back=new T.DirectionalLight(0x89ecff,1.14)
  back.position.set(-.35,1,.48)
  scene.add(ambient,sun,back)
  renderer.shadowMap.enabled=true
  renderer.shadowMap.type=T.PCFSoftShadowMap
  renderer.shadowMap.autoUpdate=false
  renderer.shadowMap.needsUpdate=true
  const darkness=reef.ledge?.dark||{value:0}
  // Squared near/far distances and the strength of the opening water haze.
  const sight={value:new T.Vector3(0,1,0)}
  const waves=`
    uniform float seaTime;
    uniform float tide,nightMix;
    float waveLight(vec2 p) {
      p.x-=tide*.16;
      float t=seaTime*.61;
      vec2 q=p*18.;
      q+=.91*sin(q.yx*1.19+vec2(t,-.6*t))+.68*cos(q*.94+vec2(-t,t*.71));
      float a=sin(q.x*1.31+t)+sin(q.y-.8*t)+sin((q.y+q.x)*.82+t*.4);
      return (1.-nightMix)*.032/(.032+a*a);
    }`
  const lighting=`    float strands(vec2 p){
      float j=p.x*21.6+p.y*4.5;
      float u=j+.31*cos(j*.61+p.y+seaTime*.24);
      float l=.5+.22*cos(u)+.13*sin(u*2.7+seaTime*.3)+.10*sin(u*5.3+p.y)+.047*sin(u*11.2);
      return max(0.,l*l);
    }
    vec3 waterLight(vec3 rd){
      float h=clamp(rd.z*1.4+.32,0.,1.);
      vec3 blue=mix(vec3(.0002,.014,.065),vec3(.001,.26,.524),h);
      vec3 sun=normalize(vec3(.64,.77,1.));
      float glow=max(0.,dot(rd,sun));
      vec3 projected=rd-rd.z*sun/sun.z;
      vec2 uv=projected.xy/max(.24,length(projected.xy));
      float band=strands(uv+vec2(cameraPosition.x*.038,.033*cameraPosition.y));
      blue+=vec3(.17,.47,.56)*band*pow(glow,1.55)*(.21+h);
      blue+=vec3(.021,.22,.32)*pow(glow,4.)+vec3(.8,.95,.88)*pow(glow,68.);
      vec2 wavesAt=cameraPosition.xy+(1.86-cameraPosition.z)*rd.xy/max(.06,rd.z);
      blue+=smoothstep(.12,.72,rd.z)*(.025+.17*waveLight(wavesAt*.41))*vec3(.57,.94,1.);
      return mix(blue,vec3(.0006,.004,.014)+vec3(.002,.018,.038)*h,nightMix);
    }`
  // Water colour is directional. Use the same ray and attenuation as the
  // open water for every submerged surface, even in offscreen passes.
  function waterColumn(shader,ray){
    shader.uniforms.nightMix=darkness
    shader.uniforms.reefSight=sight
    shader.fragmentShader='uniform vec3 reefSight;\n'+shader.fragmentShader
    if(!ray){
      // mvPosition already includes the final pose, instance and current.
      shader.vertexShader='varying vec3 reefRay;\n'+shader.vertexShader.replace(
        '#include <fog_vertex>','reefRay=mvPosition.xyz*mat3(viewMatrix);')
      shader.fragmentShader='varying vec3 reefRay;\n'+shader.fragmentShader
      ray='reefRay'
    }
    if(shader.uniforms.seaTime!==clock){
      shader.uniforms.seaTime=clock
      shader.uniforms.tide=flow
      shader.fragmentShader=waves+lighting+'\n'+shader.fragmentShader
    }
    // Mix linear light before the browser or the study lens encodes it.
    shader.fragmentShader=shader.fragmentShader.replace('#include <fog_fragment>','')
      .replace('#include <colorspace_fragment>',`
        {
          vec3 pathToSurface=${ray};
          float distance2=max(dot(pathToSurface,pathToSurface),1e-10);
          float transmission=exp(-.146*distance2);
          if(reefSight.z>0.)transmission*=1.-reefSight.z*smoothstep(reefSight.x,reefSight.y,distance2);
          vec3 scatter=waterLight(pathToSurface*inversesqrt(distance2));
          gl_FragColor.rgb=mix(scatter,gl_FragColor.rgb,transmission);
        }
        #include <colorspace_fragment>`)
  }
  // Decorate each shared material once, after its own pigment and motion
  // code has run. Preserve the original Three program key across wrappers.
  const bound=new WeakSet()
  function bindMaterial(mat){
    if(!mat?.fog||mat.isShaderMaterial||bound.has(mat))return
    bound.add(mat)
    const native=mat.onBeforeCompile,key=mat.customProgramCacheKey()
    mat.customProgramCacheKey=()=>key+'|reef-water'
    mat.onBeforeCompile=function(shader,renderer){
      native.call(this,shader,renderer)
      if(shader.fragmentShader.includes('#include <fog_fragment>'))waterColumn(shader)
    }
  }
  function bind(group){
    group.traverse(o=>{
      // The pullers use separate draw groups for body and fins.
      if(Array.isArray(o.material))o.material.forEach(bindMaterial)
      else bindMaterial(o.material)
    })
  }
  const sky=new T.Mesh(new T.SphereGeometry(11,48,32),new T.ShaderMaterial({
    side:T.BackSide,depthWrite:false,uniforms:{seaTime:clock,tide:flow,nightMix:darkness},
    vertexShader:`varying vec3 ray;
      void main(){ray=position;gl_Position=projectionMatrix*vec4(mat3(viewMatrix)*position,1.);}`,
    fragmentShader:`varying vec3 ray;
    ${waves}
    ${lighting}
    void main(){
      gl_FragColor=vec4(waterLight(normalize(ray)),1.);
      #include <colorspace_fragment>
    }`
  }))
  sky.renderOrder=-10
  sky.frustumCulled=false
  scene.add(sky)
  // Keep the exact same sand grid throughout the reef. A coarser outer
  // apron keeps the seabed continuous on long tracking shots offshore.
  const floor=new T.PlaneGeometry(16,16,180,180),p=floor.attributes.position
  const apron=x=>x+Math.sign(x)*2*Math.max(0,Math.abs(x)-6)**2
  for(let i=0;i<p.count;i++){
    const x=apron(p.getX(i)),y=apron(p.getY(i))
    p.setXYZ(i,x,y,sandVertex(x,y))
  }
  floor.computeVertexNormals()
  const bottom=new T.Mesh(floor,new T.MeshPhongMaterial({color:0xafa882,specular:0x12202a,shininess:6}))
  bottom.receiveShadow=true;bottom.userData.reefId='rock'
  scene.add(bottom)
  const materials=new Set([bottom.material,...reef.corals.concat(reef.rocks).map(m=>m.material)])
  for(const mat of materials){
    mat.onBeforeCompile=shader=>{
      const contact=mat===bottom.material&&reef.spill
      if(contact){
        const bodies=[contact.ray,contact.cuke,...contact.gobies]
        shader.uniforms.bodies={value:bodies.map(f=>f.p)}
        shader.uniforms.axes={value:bodies.map(f=>f.d)}
      }
      if(contact&&reef.foragers){
        shader.uniforms.bottomFish={value:reef.foragers.map(f=>f.position)}
        shader.uniforms.bottomAxis={value:reef.foragers.map(f=>f.heading)}
        shader.uniforms.walker={value:reef.foragers[1].shade}
        shader.uniforms.sharkHome={value:reef.sharkHome}
        shader.fragmentShader='uniform vec3 walker[11],sharkHome;\n'+shader.fragmentShader
      }
      if(contact&&reef.cuttleShade){
        shader.uniforms.mantle={value:reef.cuttleShade.body}
        shader.uniforms.facing={value:reef.cuttleShade.axis}
      }
      shader.uniforms.seaTime=clock
      shader.uniforms.tide=flow
      if(reef.ledge){
        const {shade,film,states}=reef.ledge
        shader.uniforms.slugFrame={value:states[31].root.matrixWorld}
        Object.assign(shader.uniforms,{passing:shade,film,slugCentre:{value:states[31].p},starCentre:{value:states[32].p},spines:{value:states[33].p}})
      }
      shader.vertexShader='varying vec3 marineP;\n'+shader.vertexShader.replace('#include <project_vertex>',`
        marineP=(modelMatrix*vec4(transformed,1.)).xyz;
        #include <project_vertex>`)
      shader.fragmentShader=(reef.ledge?'uniform mat4 slugFrame; uniform vec3 passing,film,slugCentre,starCentre,spines;\n':'')+(contact?'uniform vec3 bodies[4],axes[4],mantle,facing,bottomFish[2],bottomAxis[2];\n':'')+'varying vec3 marineP;\n'+waves+lighting+'\n'+shader.fragmentShader.replace('#include <color_fragment>',`
        #include <color_fragment>
        float a=waveLight(marineP.xy-vec2(.53,-.24)*marineP.z);
        float b=waveLight(marineP.yx*.76-vec2(-.24,.53)*marineP.z);
        vec3 albedo=diffuseColor.rgb;
        ${reef.ledge?`
          float cave=(1.-smoothstep(.69,1.,length((marineP.xy-vec2(1.81,2.73))/vec2(.91,.66))))*(1.-smoothstep(.735,.905,marineP.z));
          a*=1.-cave;b*=1.-cave;
          albedo*=1.-.61*cave;
          float fleck=sin(276.*marineP.x)*sin(283.*marineP.y)*.12;
          float algae=1.-smoothstep(.046,.071+fleck*.06,distance(marineP,film));
          albedo=mix(albedo,vec3(.13,.23,.045),algae*(.81+fleck));
          float turf=1.-smoothstep(.10,.17+fleck*.31,length(marineP.xy-vec2(1.27,-2.58)));
          albedo=mix(albedo,vec3(.093,.152,.032),.72*turf);
          albedo*=1.-.77*passing.z*(1.-smoothstep(.098,.24,distance(marineP.xy,passing.xy)));
          // Coarse grains and fragments of coralline algae on the west shelf.
          vec3 shelf=marineP-vec3(-1.64,2.733,.07);
          if(dot(shelf,shelf)<.0576){
            vec3 q=shelf*vec3(1.,1.,1.24);
            vec2 grains=vec2(q.x+.63*q.z,q.y-.54*q.z);
            float speck=fract(52.982*fract(dot(floor(grains*5900.),vec2(.0671,.00584))));
            float flecks=fract(52.982*fract(dot(floor(grains*1470.),vec2(.0671,.00584))));
            float band=sin(q.x*1389.+1.5*flecks+2.*sin(q.z*487.))*sin(q.y*1489.-q.z*910.+flecks);
            float pit=sin(q.y*4207.+band+4.*flecks)*cos(q.x*4093.+q.z*3030.+speck);
            float mask=(1.-smoothstep(.15,.235,length(shelf)))*(1.-smoothstep(.0003,.002,length(fwidth(q))));
            albedo*=1.+mask*(.51*(speck-.5)+.42*(flecks-.5)+.12*band+.14*pit);
            albedo+=vec3(.047,.029,.014)*mask*smoothstep(.65,1.12,band+.43*pit);
          }
          // Keep contact shade on both slopes when the foot drapes over the crest.
          vec3 toFoot=marineP-slugCentre;
          if(dot(toFoot,toFoot)<.0025){
            mat2 footAxis=mat2(slugFrame);
            vec2 foot=toFoot.xy*footAxis;
            vec2 shadeEdge=(toFoot.xy+vec2(.0036,-.0023))*footAxis;
            float contact=1.-smoothstep(.84,1.135,length(foot/vec2(.033,.0161)));
            float soft=1.-smoothstep(.72,1.26,length(shadeEdge/vec2(.033,.017)));
            albedo*=1.-(.57*contact+.33*soft)*(1.-smoothstep(.022,.032,abs(toFoot.z)));
          }
          albedo*=.38+.62*smoothstep(.026,.088,distance(marineP,spines));
          vec2 r=marineP.xy-starCentre.xy;
          float rayDist=length(r);
          float sector=abs(sin(2.5*(atan(r.y,r.x)-.28)));
          albedo*=1.-.55*(1.-smoothstep(.018,.068,sector*rayDist))*(1.-smoothstep(.09,.145,rayDist));
        `:''}
        ${contact?`
         ${reef.cuttleShade?`
         vec3 offset=marineP-mantle;
         vec2 bearing=normalize(facing.xy+vec2(.00001));
         float gap=max(0.,-offset.z);
         vec2 projected=offset.xy+gap*vec2(.20,-.14);
         vec2 rel=vec2(dot(projected,bearing),dot(projected,vec2(-bearing.y,bearing.x)));
         float falloff=length(rel/(vec2(.15,.063)+.23*gap));
         albedo*=1.-.66*(1.-smoothstep(.22,1.24,falloff))*exp(-gap*3.1);
         `:''}
         ${reef.foragers?`
         vec2 den=(marineP.xy-sharkHome.xy+vec2(.0,.056))/vec2(.24,.167);
         albedo*=.24+.76*smoothstep(.58,1.24,length(den));
         {
           vec3 offset=marineP-bottomFish[0];
           float gap=max(0.,-offset.z);
           vec2 d=bottomAxis[0].xy;
           vec2 q=offset.xy+vec2(.18,-.14)*gap;
           float along=dot(d,q);
           float across=dot(vec2(-d.y,d.x),q);
           float core=length(vec2(along,across)/(vec2(.095,.014)+gap*.29));
           albedo*=1.-.69*(1.-smoothstep(.26,1.29,core))*exp(-gap*9.);
         }
         // Only the sand directly under the walker needs the bent
         // shadow and the four small contacts that lift with the fins.
         if(distance(marineP.xy,bottomFish[1].xy)<.192){
           float occlusion=0.;
           for(int i=0;i<6;i++){
             vec3 a=walker[i],d=walker[i+1]-a;
             float t=clamp(dot(marineP.xy-a.xy,d.xy)/max(dot(d.xy,d.xy),.00001),0.,1.);
             vec3 q=marineP-a-t*d;
             float r=mix(.019,.005,smoothstep(1.,6.,float(i)+t));
             occlusion=max(occlusion,(1.-smoothstep(.18*r,1.55*r+.2*abs(q.z),length(q.xy)))*exp(-12.*abs(q.z)));
           }
           for(int i=7;i<11;i++){
             vec3 q=marineP-walker[i];
             float width=(i==7||i==9)?.017:.013;
             occlusion=max(occlusion,(1.-smoothstep(.004,width+abs(q.z),length(q.xy)))*exp(-115.*abs(q.z)));
           }
           albedo*=1.-.77*occlusion;
         }
         `:''}
         float substrate=length((marineP.xy-vec2(-.986,-.408))/vec2(.09,.084));
         albedo*=.45+.55*smoothstep(.83,1.09,substrate);
         for(int j=0;j<4;j++){
           vec3 q=marineP-bodies[j];
           float lift=max(0.,-q.z);
           vec2 dir=normalize(axes[j].xy+vec2(.00001));
           vec2 centre=q.xy-lift*vec2(.24,.18);
           vec2 d=vec2(dot(dir,centre),dot(vec2(-dir.y,dir.x),centre));
           vec2 radius=j==0?vec2(.112,.091):(j==1?vec2(.105,.021):vec2(.059,.016));
           float l=length(d/(radius+.28*lift));
           float shade=(1.-smoothstep(.47,1.27,l))*exp(-lift*7.);
           if(j==0)shade=max(shade,.67*exp(-lift*21.)*(1.-smoothstep(.002,.009+.19*lift,abs(d.y)))*smoothstep(-.369,-.286,d.x)*(1.-smoothstep(-.13,-.068,d.x)));
           albedo*=1.-.67*shade;
         }
        `:''}
        ${mat===bottom.material?`
          // Non-repeating grains at two scales hold up in the short meadow.
          vec3 sandHash=fract(floor(marineP.xyx*vec3(4360.,4217.,1937.))*vec3(.1031,.1030,.0973));
          sandHash+=dot(sandHash,sandHash.yzx+33.33);
          float grain=fract((sandHash.x+sandHash.y)*sandHash.z);
          float coarse=fract((sandHash.z+sandHash.x)*sandHash.y);
          float sandPattern=sin(167.*marineP.x+2.3*sin(105.*marineP.y))*cos(114.*marineP.y-48.*marineP.x);
          float nearSand=1.-smoothstep(.0003,.0019,length(fwidth(marineP)));
          albedo*=1.+nearSand*(.34*(coarse-.5)+.12*sandPattern+.19*(grain-.5));
          albedo+=nearSand*vec3(.13,.105,.064)*smoothstep(.975,.997,coarse);
        `:`
        #if defined(REEF_LIMESTONE) || defined(REEF_BRANCH)
          float grain=.5;
        #else
          float grain=fract(52.982*fract(dot(floor(marineP.xy*820.),vec2(.0671,.00584))));
        #endif
        `}
        diffuseColor.rgb=albedo*(.79+.27*grain+.72*a+.64*a*b+.23*b)*vec3(.85,1.,1.18);`)
      waterColumn(shader,'marineP-cameraPosition')
    }
  }
  // The turtle and its grazing patch share the underwater lighting only.
  reef.waterLighting=reef.rocks[0].material.onBeforeCompile
  if(reef.limestone)reef.limestone.material.onBeforeCompile=shader=>{
    reef.waterLighting(shader)
    reef.limestone.shade(shader)
  }
  let seed=479
  function rnd(){seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296}
  const span=reef.spill?7.75:5,extent=reef.spill?6.5:4,lower=reef.spill?-3.2:-1.55
  const N=930, total=school.food.length+N
  const dust=new T.BufferGeometry(),xyz=new T.BufferAttribute(new Float32Array(total*3),3)
  const sizes=new Float32Array(total)
  const debris=Array.from({length:N},()=>new T.Vector3(rnd()*span-2.5,rnd()*extent+lower,rnd()*1.55-.24))
  for(let i=0;i<total;i++)sizes[i]=i<school.food.length?1.14:.25+.8*rnd()
  dust.setAttribute('position',xyz);dust.setAttribute('radius',new T.BufferAttribute(sizes,1))
  const points=new T.Points(dust,new T.ShaderMaterial({
    transparent:true,depthWrite:false,blending:T.AdditiveBlending,
    vertexShader:`attribute float radius;varying float alpha;
      void main(){vec4 p=modelViewMatrix*vec4(position,1.);float d=-p.z;
      gl_PointSize=clamp(radius*1.7/max(d,.2),1.,6.);
      alpha=smoothstep(.14,.45,d)*(.84-smoothstep(.6,2.8,d)*.84)*radius;
      gl_Position=projectionMatrix*p;}`,
    fragmentShader:`varying float alpha;
      void main(){float r=length(gl_PointCoord-.5);
        gl_FragColor=vec4(.76,.96,1.,(1.-smoothstep(.04,.51,r))*alpha);}`
  }))
  points.frustumCulled=false
  scene.add(points)
  const water=new T.Vector3()
  function update(dt,time,camera,level){
    clock.value=time
    flow.value+=dt*school.flowX
    const night=darkness.value
    sun.intensity=3.72*(1-night)
    back.intensity=1.14*(1-.78*night)
    ambient.intensity=1.88*(1-.46*night)
    sky.position.copy(camera.position)
    let idx=0
    for(const p of school.food)xyz.setXYZ(idx++,p.x,p.y,p.z)
    for(const p of debris){
      if(dt){
        p.addScaledVector(school.current(p,water),dt)
        p.z-=.002*dt
        if(p.x<-2.5)p.x+=span
        if(p.x>span-2.5)p.x-=span
        if(p.y>lower+extent)p.y-=extent
        if(p.y<lower)p.y+=extent
        if(p.z<-.25)p.z+=1.56
      }
      xyz.setXYZ(idx++,p.x,p.y,p.z)
    }
    xyz.needsUpdate=true
    dust.setDrawRange(0,school.food.length+[235,560,N][level])
  }
  return {update,bottom,bind,waterColumn,sight}
}
