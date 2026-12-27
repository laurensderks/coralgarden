/* Depth-aware lens for Branch close-up. The near plane and focus distance
   follow the orbit. Light mode bypasses the depth effect. */
window.macroLens=function(renderer){
  const T=THREE
  let target=null
  const size=new T.Vector2(),pass=new T.Scene(),ortho=new T.OrthographicCamera(-1,1,1,-1,0,1)
  const uniforms={
    photo:{value:null},depthMap:{value:null},texel:{value:new T.Vector2()},
    subject:{value:0},focal:{value:.15},clip:{value:new T.Vector2()},projection:{value:1000}
  }
  const lens=new T.ShaderMaterial({
    uniforms,depthTest:false,depthWrite:false,
    vertexShader:`varying vec2 coord;
      void main(){coord=uv;gl_Position=vec4(position.xy,0.,1.);}`,
    fragmentShader:`varying vec2 coord;
      uniform sampler2D photo,depthMap;
      uniform float focal,projection,subject;
      uniform vec2 texel,clip;
      float distanceAt(vec2 uv){
        float d=texture2D(depthMap,uv).x;
        return clip.x*clip.y/(clip.y-d*(clip.y-clip.x));
      }
      vec3 expose(vec2 uv,float z){
        vec3 c=texture2D(photo,uv).rgb;
        float fade=smoothstep(.009,.083,z-focal);
        c*=mix(1.,.67,fade);
        c=mix(c,vec3(.012,.015,.028),fade*.107);
        return c*(1.-.989*smoothstep(.067,.214,z-focal));
      }
      // Keep the whole subject in focus, including its leading edge. Let a
      // receding reef soften. Depth discontinuities protect the silhouette.
      vec3 study(float z){
        vec3 c=texture2D(photo,coord).rgb;
        float diff=(z-focal)/subject;
        float blur=clamp((abs(diff)-.43)*.89,0.,1.);
        float delta=fract(52.982*fract(dot(gl_FragCoord.xy,vec2(.06711,.005837))))-.5;
        mat2 rotate=mat2(-.737369,.67549,-.67549,-.737369);
        vec2 v=vec2(cos(6.28*delta),sin(6.28*delta));
        if(blur>.04){
          float total=1.;
          for(int i=1;i<=20;i++){
            v=rotate*v;
            vec2 u=coord+v*texel*(blur*min(8.,projection*.007))*sqrt(float(i)*.05);
            float offset=abs(distanceAt(u)-focal)/subject;
            float a=smoothstep(.38,.68,offset);
            c+=texture2D(photo,u).rgb*a;
            total+=a;
          }
          c/=total;
        }else{
          // Short, paired samples isolate concavities from a sloping surface.
          float occ=0.;
          float radius=clamp(subject*projection*.019/z,3.,19.);
          for(int i=0;i<7;i++){
            v=rotate*v;
            float r=radius*(.18+.13*float(i));
            vec2 k=texel*r*v;
            vec2 d=(z-vec2(distanceAt(coord+k),distanceAt(coord-k)))*projection/(r*z);
            vec2 w=1.-smoothstep(vec2(1.8),vec2(6.5),abs(d));
            occ+=max(0.,dot(w,clamp(d-.15,vec2(-1.),vec2(1.))));
          }
          c*=1.-min(.47,occ*.057);
        }
        float away=smoothstep(.43,1.65,diff);
        c=mix(c,c*vec3(.54,.68,.75)+vec3(.002,.009,.014),away);
        c=pow(max(c,vec3(0.)),vec3(1.038,1.033,1.025))*vec3(1.035,1.02,1.012);
        return c+.023*delta*sqrt(max(c,vec3(.001)));
      }
      // Shade the screen edges in the existing final pass. A separate
      // full-screen CSS gradient blends at device resolution on every frame.
      void displayColour(vec4 pixel){
        gl_FragColor=pixel;
        #include <colorspace_fragment>
        float radius=length(coord-.5)*1.414214;
        float edge=clamp((radius-.55)/.45,0.,1.);
        float top=max(0.,(coord.y-.78)/.22);
        float bottom=max(0.,(.30-coord.y)/.30);
        vec3 shaded=mix(gl_FragColor.rgb,vec3(0.,21.,41.)/255.,.2*edge);
        shaded=mix(shaded,vec3(0.,31.,55.)/255.,top*117./255.);
        gl_FragColor.rgb=mix(shaded,vec3(0.,24.,33.)/255.,bottom*.6);
      }
      void main(){
        if(subject<0.){
          displayColour(texture2D(photo,coord));
          return;
        }
        float z=distanceAt(coord);
        if(subject>0.){
          displayColour(vec4(study(z),1.));
          return;
        }
        vec3 colour=expose(coord,z);
        float mm=projection*.001/max(z,.01);
        float gap=abs(z-focal);
        float spread=clamp((gap-.0078)*projection*.023,0.,7.5);
        float focus=1.-smoothstep(.008,.027,gap);
        mat2 rot=mat2(-.7373689,.6754903,-.6754903,-.7373689);
        vec2 unit=vec2(1.,0.);
        
        vec3 bounce=vec3(0.); float total=0.;
        if(focus>0.)for(int i=0;i<10;i++){
          unit=rot*unit;
          {
            vec2 sampleUV=coord+unit*texel*mm*(.084+.021*float(i));
            float a=1.-smoothstep(.03,.69,abs(distanceAt(sampleUV)-z)*1000.);
            bounce+=a*texture2D(photo,sampleUV).rgb;
            total+=a;
          }
        }
        colour=mix(colour,(colour+bounce)/(1.+total),focus*vec3(.194,.145,.119));
        if(spread>.36){
          float n=1.;
          float turn=6.2831853*fract(52.982*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))));
          unit=vec2(cos(turn),sin(turn));
          for(int i=1;i<=36;i++){
            unit=rot*unit;
            vec2 p=coord+unit*texel*spread*sqrt(float(i)/36.);
            float other=distanceAt(p);
            float s=mix(.01,1.,smoothstep(.003,.014,abs(other-focal)));
            colour+=s*expose(p,other);
            n+=s;
          }
          colour/=n;
        }
        colour=pow(max(colour,vec3(0.)),vec3(1.09,1.086,1.045))*vec3(1.05,1.045,1.04);
        float grain=fract(52.982*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))))-.5;
        colour+=.046*grain*sqrt(max(colour,vec3(.002)));
        displayColour(vec4(colour,1.));
      }`
  })
  pass.add(new T.Mesh(new T.PlaneGeometry(2,2),lens))
  function release(){
    if(!target)return
    target.dispose();target=null
    uniforms.photo.value=uniforms.depthMap.value=null
  }
  function draw(scene,camera,macro,level,diver){
    const sizeOfSubject=macro.active?0:(diver?.lensSpan||diver?.subjectSize||0)
    const night=draw.night
    if(night?.active){release();return night.render(renderer,scene,camera,level)}
    night?.disposeTarget()
    renderer.getDrawingBufferSize(size)
    // Keep the same output colour space when Auto drops a tier. Changing
    // from a render target to the canvas would recompile every reef shader.
    const samples=level===0?0:2
    if(!target||target.width!==size.x||target.height!==size.y||target.samples!==samples){
      release()
      target=new T.WebGLRenderTarget(size.x,size.y,{samples,depthTexture:level===0?null:new T.DepthTexture(size.x,size.y),colorSpace:T.SRGBColorSpace})
      uniforms.photo.value=target.texture;uniforms.depthMap.value=target.depthTexture
      uniforms.texel.value.set(1/size.x,1/size.y)
    }
    uniforms.subject.value=(level===0||!macro.active&&!sizeOfSubject)?-1:sizeOfSubject
    uniforms.focal.value=macro.active?macro.distance-.0035:diver.focusDistance
    uniforms.clip.value.set(camera.near,camera.far)
    uniforms.projection.value=camera.projectionMatrix.elements[5]*size.y*.5
    renderer.setRenderTarget(target)
    renderer.render(scene,camera)
    renderer.setRenderTarget(null)
    renderer.info.autoReset=false
    renderer.render(pass,ortho)
    renderer.info.autoReset=true
  }
  draw.prepare=function(scene,camera){
    const stage=new T.WebGLRenderTarget(8,8,{colorSpace:T.SRGBColorSpace})
    renderer.setRenderTarget(stage)
    try{renderer.compile(scene,camera)}
    finally{renderer.setRenderTarget(null);stage.dispose()}
  }
  return draw
}
