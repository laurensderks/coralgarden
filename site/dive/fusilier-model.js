/* Caesio cuning. Local +X through the snout, +Z dorsal.
   The two shared meshes have the same body sections, fin insertions and pose.
   Coordinates are fractions of total length, measured out to the tail tips. */
window.drawFusiliers=function(T,scene,ocean,shoal){
  const {sin,cos,PI}=Math, {smoothstep,clamp}=T.MathUtils
  const mix=(a,b,k)=>a+(b-a)*k
  const count=shoal.fish.length
  // Longitudinal station, dorsal contour, ventral contour, half breadth.
  const profile=[
    [0,.004,-.009,.004],[.018,.024,-.028,.021],[.052,.056,-.048,.038],
    [.11,.088,-.075,.057],[.177,.109,-.099,.068],[.25,.126,-.118,.074],
    [.323,.13,-.125,.075],[.4,.122,-.121,.070],[.48,.105,-.103,.056],
    [.56,.082,-.079,.043],[.635,.055,-.050,.029],[.70,.035,-.035,.018],
    [.748,.030,-.031,.013],[.784,.037,-.036,.006],[.805,.022,-.021,.0006]
  ]
  function section(x,i){
    let j=0
    while(j<profile.length-2&&x>profile[j+1][0])j++
    const p=profile[j],q=profile[j+1],a=profile[Math.max(0,j-1)],b=profile[Math.min(profile.length-1,j+2)]
    const h=q[0]-p[0],t=clamp((x-p[0])/h,0,1)
    return mix(p[i],q[i],t*t*(3-2*t))+h*t*(1-t)*((1-t)*(q[i]-a[i])/(q[0]-a[0])-t*(b[i]-p[i])/(b[0]-p[0]))
  }
  function breadth(s,z){
    const top=section(s,1),bottom=section(s,2)
    return section(s,3)*Math.sqrt(Math.max(0,1-((2*z-top-bottom)/(top-bottom))**2))
  }
  function geometry(fine){
    const pos=[],color=[],index=[],traits=[]
    function v(s,y,z,c,part=0,r=0,t=0){
      pos.push(.5-s,y,z)
      color.push(c.r,c.g,c.b)
      traits.push(part,r,t)
    }
    function grid(rows,cols,fn,closed=false){
      const base=pos.length/3,w=closed?cols:cols+1
      for(let j=0;j<=rows;j++)for(let i=0;i<w;i++){
        fn(j/rows,i/cols)
        if(j===rows||i===cols)continue
        const a=base+j*w+i,b=base+j*w+(i+1)%w
        index.push(a,a+w,b,b,a+w,b+w)
      }
    }
    const C=hex=>new T.Color(hex)
    const blue=C(0x386989),flank=C(0x82b8cf),pearl=C(0xcad5d6),rose=C(0xe3b2ae),gold=C(0xfad429)
    grid(fine?74:24,fine?36:12,(u,t)=>{
      const s=u*.805,a=t*PI*2,b=section(s,2),h=section(s,1),z=mix(b,h,.5+.5*sin(a))
      const y=section(s,3)*cos(a)
      const c=pearl.clone().lerp(rose,.62*smoothstep(-sin(a),.46,1))
        .lerp(flank,smoothstep(sin(a),-.56,.23)).lerp(blue,smoothstep(sin(a),.10,1))
      const yellow=smoothstep(s+.095*sin(a),.588,.731)*smoothstep(sin(a)+Math.max(0,s-.70)*10,-.31,.15)
      c.lerp(gold,Math.max(yellow,smoothstep(s,.737,.795)))
      if(s<.22)c.multiplyScalar(.91+.085*cos(s*37+z*23))
      v(s,y,z,c,0,s,sin(a))
    },true)
    function ball(s,y,z,rx,ry,rz,hex,n){
      const c=C(hex)
      grid(n,2*n,(u,t)=>v(s-rx*cos(PI*u),y+ry*sin(PI*u)*cos(2*PI*t),z+rz*sin(PI*u)*sin(2*PI*t),c,3),true)
    }
    // The outer iris, limbus, pupil and corneal glint sit above the cheek.
    for(const sign of [-1,1]){
      const y=breadth(.104,.025)
      ball(.104,sign*(y-.003),.025,.032,.012,.031,0x203944,fine?12:5)
      ball(.104,sign*(y+.002),.025,.027,.009,.026,0xd4be7a,fine?12:5)
      ball(.103,sign*(y+.006),.025,.020,.007,.020,0x07121e,fine?12:5)
      if(fine){
        ball(.095,sign*(y+.013),.033,.0048,.002,.0039,0xedfbff,5)
        ball(.057,sign*breadth(.057,.018),.018,.004,.002,.0026,0x2a3c45,4)
      }
      ball(.239,sign*(breadth(.239,.005)-.002),.005,.017,.004,.011,0x172935,fine?8:4)
    }
    // Long base of the dorsal fin. The posterior soft rays carry yellow.
    function median(upper,start,end,rays){
      grid(fine?rays*3:14,fine?5:2,(u,t)=>{
        const s=mix(start,end,u),z=section(s,upper?1:2)
        const h=upper?(.028+.013*cos(6.6*u)+.009*sin(PI*u))*smoothstep(u,0,.135)*(1-.79*smoothstep(u,.77,1))
          :.050*(1-.76*u)*smoothstep(u,0,.13)
        const c=upper?C(0x6591a3).lerp(gold,smoothstep(u,.43,.64)):C(0xbe958c)
        const scallop=fine?.0032*(cos(rays*u*2*PI)-1)*t*t:0
        const sweep=upper?.03+.019*u:.081-.057*u
        v(s+sweep*t,.004*sin(PI*t),z+(upper?1:-1)*(h*t+scallop-.005),c.multiplyScalar(1-.16*t),1,rays*u,t)
      })
    }
    median(true,.242,.66,25)
    median(false,.483,.666,14)
    // A ruled membrane between the narrow peduncle and the two swept
    // lobes. The central rays are short and continuous across the fork.
    grid(fine?40:14,fine?7:3,(u,t)=>{
      const k=u*2-1,a=Math.abs(k)
      const base=.766-.025*a,tip=.863+.137*a**1.64
      const s=mix(base,tip,t)
      const z=k*mix(.032,.149,t)+.011*k*sin(PI*t)
      const c=C(0xeab10c).lerp(C(0xffdf1e),.55+.43*sin(t*PI))
      v(s,0,z,c,1,20*u,t)
    })
    for(const side of [-1,1]){
      // Paired pectoral and pelvic fans, swept back and out of the body.
      grid(fine?24:7,4,(u,t)=>{
        const s=.237+.015*u+t*(.184-.121*u**.85)
        const z=.009-.031*u+t*(.012-.039*u)+.008*sin(PI*t)
        const y=.068+.003*u+t*(.059-.032*u)+.011*sin(PI*t)
        v(s,side*y,z,C(0x92a4a0).lerp(C(0x6399ab),.6*u+.24*t),2,16*u,t)
      })
      grid(fine?14:5,3,(u,t)=>{
        v(.272+.038*u+t*(.123-.05*u),side*(.024+.025*t),-.102-.007*u-t*(.058-.03*u),C(0xcd8780),1,u*6,t)
      })
    }
    const g=new T.BufferGeometry()
    g.setIndex(index)
    g.setAttribute('position',new T.Float32BufferAttribute(pos,3))
    g.setAttribute('color',new T.Float32BufferAttribute(color,3))
    g.setAttribute('features',new T.Float32BufferAttribute(traits,3))
    g.setAttribute('motion',new T.InstancedBufferAttribute(new Float32Array(count*4),4).setUsage(T.DynamicDrawUsage))
    g.setAttribute('stroke',new T.InstancedBufferAttribute(new Float32Array(count),1).setUsage(T.DynamicDrawUsage))
    g.computeVertexNormals()
    return g
  }
  const material=new T.MeshPhongMaterial({vertexColors:true,side:T.DoubleSide,shininess:35,specular:0x344751})
  material.customProgramCacheKey=()=>'caesio-cuning'
  material.onBeforeCompile=shader=>{
    shader.vertexShader=`
      attribute vec3 features;
      attribute vec4 motion;
      attribute float stroke;
      varying vec3 markings;
      varying vec3 localFish;
      float swim(float u){
        float t=max(u-.25,0.);
        // Tail lags behind the head on a curved path. Let the caudal fin
        // keep moving through the glide with a smaller travelling wave.
        float bend=motion.y*(u-.43)*(u-.43)*.295;
        return bend+(.004+.142*t*t)*stroke*sin(motion.x-7.8*u);
      }
    `+shader.vertexShader.replace('#include <beginnormal_vertex>',`
      #include <beginnormal_vertex>
      float s=.5-position.x;
      float slope=(swim(s+.005)-swim(s-.005))*100.;
      objectNormal.xy=mat2(1.,-slope,slope,1.)*objectNormal.xy;
    `).replace('#include <begin_vertex>',`
      #include <begin_vertex>
      markings=features;
      vColor.rgb*=vec3(.96+.08*motion.w,.95+.10*motion.w,1.04-.08*motion.w);
      localFish=vec3(s,position.y,position.z);
      transformed.y+=swim(s);
      transformed.x+=.18*max(0.,s-.5)*slope*slope;
      if(features.x==2.){
        float spread=clamp(.20+1.1*abs(motion.y)+.38*(1.-stroke),0.,1.);
        transformed.y+=sign(position.y)*features.z*(.059*spread-.041+.012*sin(motion.x*.52));
        transformed.z+=features.z*(.008+.019*spread)*cos(motion.x*.52);
      }
      if(s<.076){
        float open=motion.z*(1.-smoothstep(.012,.076,s));
        transformed.x+=open*.015;
        transformed.z-=open*.020*(1.-smoothstep(-.013,.005,position.z));
      }
    `)
    shader.fragmentShader='varying vec3 markings;varying vec3 localFish;\n'+shader.fragmentShader.replace('#include <color_fragment>',`
      #include <color_fragment>
      float u=localFish.x, z=localFish.z;
      float relief=0.;
      if(markings.x<.5){
        float px=max(.00035,fwidth(u)+fwidth(z));
        float detail=1.-smoothstep(.006,.027,px);
        float side=markings.z;
        float line=.032+.036*sin((u-.142)*5.5)-.043*smoothstep(.43,.74,u);
        float gill=u-.203+.048*(z*10.)*(z*10.)+.042*z+.0023*sin(z*103.);
        float rim=1.-smoothstep(.0008,.0026+px,abs(gill));
        float mouth=1.-smoothstep(.0009,.0025+px,abs(z+.0018+.23*u-.0009*cos(108.*u)));
        float cover=1.-smoothstep(.043,.081,abs(z));
        diffuseColor.rgb*=1.-.46*rim*cover*detail;
        diffuseColor.rgb+=.069*detail*cover*(1.-smoothstep(.001,.006+px,abs(gill+.006)));
        diffuseColor.rgb+=vec3(.03,.06,.063)*detail*exp(-abs(gill+.021)*62.)*cover;
        diffuseColor.rgb*=1.-.87*mouth*(1.-smoothstep(.047,.064,u))*(.3+.7*detail);
        // About 49 scales along the lateral line. Follow the narrowing
        // flank, stagger adjacent rows and filter before wrapping each cell.
        float row=mix(86.*z,10.7*side,.39)-1.12*sin((u-.19)*5.4);
        float col=83.*u;
        float footprint=max(fwidth(row),fwidth(col));
        float visible=(1.-smoothstep(.105,.42,footprint))*smoothstep(0.,.014,gill);
        visible*=1.-smoothstep(.738,.79,u);
        if(visible>0.){
          float y=fract(row)-.5;
          float x=col+.5*mod(floor(row),2.)-.83*sqrt(1.-3.36*y*y)+.5;
          float edge=fract(x)-.5;
          float aa=footprint*.47;
          float seam=1.-smoothstep(.018,.115+aa,abs(edge));
          float lip=1.-smoothstep(.025,.155+aa,abs(edge+.155));
          vec2 cell=vec2(floor(x+.5),floor(row));
          float tint=fract(52.982*fract(dot(cell,vec2(.06711,.00584))))-.5;
          float strength=visible*(.42+.58*smoothstep(-.62,.19,side))*(1.-.51*abs(side*side));
          diffuseColor.rgb*=1.+strength*(.21*tint-.52*seam-.09*edge);
          diffuseColor.rgb+=strength*lip*(.16+.11*tint)*vec3(.65,.90,1.);
          relief=strength*(lip*.75-seam*.46);
        }
        diffuseColor.rgb*=1.-.24*detail*smoothstep(0.,.01,gill)*(1.-smoothstep(.0005,.0028+px,abs(z-line)));
      }else if(markings.x<2.5){
        float rays=.5+.5*cos(6.283185*markings.y);
        diffuseColor.rgb*=.94+.35*(rays-.5)*(1.-smoothstep(.28,.84,fwidth(markings.y)));
        diffuseColor.rgb+=vec3(.085)*smoothstep(.94,1.,markings.z);
      }
    `).replace('#include <normal_fragment_maps>',`
      #include <normal_fragment_maps>
      // Shallow scale lips catch the scene light as the flank rolls.
      vec3 dx=normalize(dFdx(-vViewPosition)),dy=normalize(dFdy(-vViewPosition));
      normal=normalize(normal-.21*(dx*dFdx(relief)+dy*dFdy(relief)));
    `)
  }
  const meshes=[false,true].map(fine=>{
    const mesh=new T.InstancedMesh(geometry(fine),material,count)
    mesh.name='Yellowtail fusilier · '+(fine?'detail':'school')
    mesh.instanceMatrix.setUsage(T.DynamicDrawUsage)
    mesh.userData.indices=[]
    mesh.userData.reefId='59'
    mesh.boundingSphere=new T.Sphere()
    mesh.count=0
    scene.add(mesh)
    ocean.bind(mesh)
    return mesh
  })
  const plankton=new T.BufferGeometry(),xyz=new T.BufferAttribute(new Float32Array(shoal.food.length*3),3)
  plankton.setAttribute('position',xyz)
  const particles=new T.Points(plankton,new T.ShaderMaterial({
    transparent:true,depthWrite:false,
    uniforms:{reefSight:ocean.sight},
    vertexShader:`varying float opacity;uniform vec3 reefSight;
      void main(){
        vec4 p=modelViewMatrix*vec4(position,1.);
        float d=-p.z;
        gl_Position=projectionMatrix*p;
        // Leave a visible centre pixel on drifting plankton at school range.
        gl_PointSize=clamp(7.8/max(.1,d),1.5,7.);
        opacity=smoothstep(.085,.33,d)*(1.-smoothstep(2.3,4.2,d));
        opacity*=1.-reefSight.z*smoothstep(reefSight.x,reefSight.y,dot(p.xyz,p.xyz));
      }`,
    fragmentShader:`varying float opacity;
      void main(){gl_FragColor=vec4(.91,.94,.76,.87*opacity*(1.-smoothstep(.14,.49,length(gl_PointCoord-.5))));}`
  }))
  particles.frustumCulled=false
  scene.add(particles)
  const up=new T.Vector3(0,0,1),lateral=new T.Vector3(),dorsal=new T.Vector3(),transform=new T.Matrix4(),scale=new T.Vector3()
  function update(camera,level,macro,follow){
    for(const m of meshes){m.count=0;m.boundingSphere.set(shoal.centre,0)}
    for(const f of shoal.fish){
      const distance=camera.position.distanceTo(f.position)
      const fine=f.fine||follow===f.index||distance<(.42+.17*level)
      f.fine=fine
      const mesh=meshes[+fine],i=mesh.count++
      mesh.boundingSphere.radius=Math.max(mesh.boundingSphere.radius,shoal.centre.distanceTo(f.position)+.6*f.length)
      lateral.crossVectors(up,f.heading).normalize().applyAxisAngle(f.heading,f.bank)
      dorsal.crossVectors(f.heading,lateral)
      transform.makeBasis(f.heading,lateral,dorsal).scale(scale.setScalar(f.length)).setPosition(f.position)
      mesh.setMatrixAt(i,transform)
      mesh.geometry.attributes.motion.setXYZW(i,f.beat,f.turn,Math.sin(f.bite*PI),f.phase/(2*PI))
      mesh.geometry.attributes.stroke.setX(i,f.drive)
      mesh.userData.indices[i]=f.index
    }
    for(const m of meshes){
      m.visible=!macro&&m.count>0
      m.instanceMatrix.needsUpdate=m.geometry.attributes.motion.needsUpdate=m.geometry.attributes.stroke.needsUpdate=true
    }
    let i=0
    for(const {p,life} of shoal.food)if(life>0)xyz.setXYZ(i++,p.x,p.y,p.z)
    plankton.setDrawRange(0,i)
    xyz.needsUpdate=true
    particles.visible=!macro&&i>0
  }
  return {meshes,update}
}
