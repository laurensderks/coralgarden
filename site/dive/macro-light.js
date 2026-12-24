/* Light in the living surface. Thickness and pigment follow the continuous
   shape. A separate trilinear volume accounts for surrounding branches. */
window.makeMacroLight=function(renderer,branches,cups,reef,skin){
  const T=THREE,texture=branches.mesh.material.map,pack=window.reefCanopy
  const close={value:0}
  const decoded=atob(pack.bytes),bytes=new Uint8Array(decoded.length)
  for(let i=0;i<bytes.length;i++)bytes[i]=decoded.charCodeAt(i)
  const volume=new T.Data3DTexture(bytes,...pack.dim)
  volume.format=T.RedFormat;volume.type=T.UnsignedByteType
  volume.minFilter=volume.magFilter=T.LinearFilter
  volume.unpackAlignment=1;volume.needsUpdate=true
  const lo=new T.Vector3().fromArray(pack.lo),scale=new T.Vector3(1,1,1).divide(new T.Vector3().fromArray(pack.hi).sub(lo))
  const uniforms=`uniform sampler2D poresMap;
    uniform highp sampler3D exposureMap;
    uniform vec3 boxMin,boxScale;
    uniform float closeRange;
    float finePattern(vec3 p,vec3 w){
      return texture2D(poresMap,p.xy).g*w.z+texture2D(poresMap,p.yz).r*w.x+texture2D(poresMap,p.zx).b*w.y;
    }\n`
  const native=reef.corals[0].material.onBeforeCompile
  function tissue(mat,kind){
    const old=kind==='joined'?native:mat.onBeforeCompile
    mat.customProgramCacheKey=()=>'reef-living-'+kind
    mat.onBeforeCompile=(shader,renderer)=>{
      old.call(mat,shader,renderer)
      Object.assign(shader.uniforms,{poresMap:{value:texture},exposureMap:{value:volume},
        boxMin:{value:lo},boxScale:{value:scale},closeRange:close})
      let parameters
      if(kind==='joined'){
        shader.vertexShader='attribute float aperture; varying float access;\n'+shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\n access=aperture;')
        shader.fragmentShader='varying float access;\n'+shader.fragmentShader
        parameters=`float rose=vColor.r;
          float thin=clamp(vColor.g*1.23,0.,1.);
          float pit=vColor.b;
          thin=max(thin,.79*smoothstep(.83,1.,rose));`
      }else{
        parameters=`float rose=smoothstep(.46,2.47,vColor.b/max(.001,vColor.r));
          float thin=${kind==='cup'?'clamp(vThin*.90,0.,1.)':'.055+.68*rose'};
          float pit=${kind==='cup'?'vPit':'0.'};`
      }
      if(kind==='cup'){
        shader.vertexShader='varying float vThin,vPit;\n'+shader.vertexShader.replace('#include <begin_vertex>',`
          #include <begin_vertex>
          vThin=clamp(position.z*.65+.18*position.y,0.,1.);
          vPit=1.-smoothstep(.45,.87,color.r);
        `)
        shader.fragmentShader='varying float vThin,vPit;\n'+shader.fragmentShader
      }
      shader.fragmentShader=uniforms+shader.fragmentShader.replace('#include <opaque_fragment>',`
        if(closeRange>.0001){
          ${parameters}
          vec3 N=inverseTransformDirection(normal,viewMatrix);
          vec3 V=normalize(cameraPosition-marineP);
          vec3 L=normalize(vec3(-.38,-.54,.81)+.42*V);
          float NL=dot(N,L),NV=clamp(dot(N,V),0.,1.);
          vec3 uvw=(marineP-boxMin)*boxScale;
          float sky=texture(exposureMap,uvw).r;
          float sun=pow(sky,2.9);
          float grazing=pow(1.-min(1.,NV),2.2);
          float direct=smoothstep(-.57,1.,NL);
          float glow=pow(max(0.,dot(normalize(V+L),N)),13.);
          // Stable object-space pores remain glued to the skin during orbit.
          vec3 w=N*N;w*=w;w/=max(.0001,w.x+w.y+w.z);
          vec3 p=marineP*1000.;
          vec3 warped=p+.059*sin(p.yzx*3.1+.71*cos(p.zxy))+.032*cos(p.zxy*5.7);
          // Rotate one set of pores in object space. Without this the
          // repeated rows of the two maps line up along growing branches.
          vec3 spun=warped*.333333+(.666667*warped.yzx-.666667*warped.zxy);
          vec3 axis=N*.333333+(.666667*N.yzx-.666667*N.zxy);
          vec3 weights=axis*axis;
          float micro=finePattern(spun*.38,weights)-.817;
          float grain2=finePattern(warped*.513,w)-.817;
          // A folded surface made up of tiny fused skeletal ridges. Derivative
          // shading resolves relief without storing a tangent frame per vertex.
          vec3 tx=dFdx(p),ty=dFdy(p),vx=cross(ty,N),vy=cross(N,tx);
          float area=dot(tx,vx),ridge=(.046*micro+.027*grain2)*(1.-.71*thin);
          vec3 grad=sign(area)*(dFdx(ridge)*vx+dFdy(ridge)*vy);
          vec3 relief=normalize(max(.000001,abs(area))*N-grad);
          float diffuse=max(0.,dot(relief,L));
          float mottling=finePattern(warped*.063,w)-.817;
          float fine=clamp(1.+micro*mix(1.7,.72,thin)+grain2*mix(1.58,.64,thin)+.49*mottling+(diffuse-max(0.,NL))*.96,.31,1.52);
          float pink=clamp(rose+.11*mottling+.063*thin-.061,0.,1.);
          vec3 honey=mix(vec3(.57,.303,.096),vec3(.937,.814,.517),smoothstep(-.1,.91,thin+.25*direct));
          vec3 lilac=mix(vec3(.765,.452,.597),vec3(.425,.11,.396),smoothstep(.46,1.,pink));
          vec3 flesh=mix(honey,lilac,pink);
          vec3 scatter=mix(vec3(1.,.69,.28),vec3(.95,.30,.657),pink);
          float exposure=.038+.245*sky+1.02*sun;
          vec3 lit=flesh*(.133+direct*.79)*fine;
          lit+=scatter*(.046+.212*thin)*(.52+.48*direct);
          lit+=vec3(.86,.86,1.)*(.057+.152*thin)*glow;
          lit+=vec3(.67,.82,1.)*pit*thin*.043;
          lit*=1.-pit*mix(.34,.231,thin);
          // Thin lips transmit the key light. The most oblique rays catch
          // cool skylight along the silhouette.
          lit+=vec3(.52,.75,1.)*pow(1.-min(1.,NV),4.)*smoothstep(-.47,.83,NL)*.38;
          lit+=vec3(.93,.76,.65)*thin*pow(max(0.,dot(relief,normalize(V+L))),65.)*.095;
          // Grazing, backlit edges pick up blue skylight and transmit warm tissue colour.
          lit+=mix(scatter,vec3(.71,.87,1.),.60)*grazing*(.078+.49*thin);
          ${kind==='joined'?'lit*=mix(vec3(.237,.126,.093),vec3(1.08),pow(max(access,0.),1.19));':''}
          lit*=exposure*(.962+.126*a+.058*b);
          lit*=vec3(1.028,1.009,1.035)*(.818+.192*smoothstep(.24,.93,NL));
          // Keep relief visible when several bright lobes coincide.
          vec3 high=max(lit-.64,0.);
          lit=min(lit,.64)+.356*(1.-exp(-high*3.52));
          outgoingLight=mix(outgoingLight,lit,closeRange);
        }
        #include <opaque_fragment>`)
    }
  }
  // Thin tentacles scatter some light through the shadowed side.
  const fringe=reef.corals.find(m=>m.userData.polyps).material
  fringe.customProgramCacheKey=()=>'living-polyp'
  fringe.onBeforeCompile=(shader,renderer)=>{
    native.call(fringe,shader,renderer)
    shader.fragmentShader=shader.fragmentShader.replace('#include <opaque_fragment>',`
      vec3 pearl=vColor.rgb*vec3(.58,.41,.28);
      vec3 soft=outgoingLight*vec3(.39,.35,.29)+pearl;
      float rim=1.-min(1.,abs(dot(normal,normalize(vViewPosition))));
      outgoingLight=soft+vec3(.43,.51,.65)*rim*rim;
      #include <opaque_fragment>`)
  }
  // Only the main colony uses this exposure volume. Both stem meshes use
  // the same pigment response even when the diver leaves the macro lens.
  const main=reef.corals[0]
  const base=main.material.clone()
  base.onBeforeCompile=native
  main.material=base
  tissue(base,'stem')
  tissue(branches.mesh.material,'stem')
  tissue(skin.material,'joined')
  tissue(cups.material,'cup')
  return function(camera,macro){
    close.value=1
  }
}
