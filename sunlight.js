import {ShaderChunk} from 'three'

// The five PCF offsets share one random rotation per fragment. Rotate the
// original Vogel disc with one sin/cos pair and constant basis vectors.
const shadowChunk=ShaderChunk.shadowmap_pars_fragment
  .replace('float phi = interleavedGradientNoise( gl_FragCoord.xy ) * PI2;',`$&
    float cs=cos(phi), sn=sin(phi);
    mat2 spin=mat2(cs,sn,-sn,cs);`)
  .replace(/vogelDiskSample\( (\d), 5, phi \)/g,(_,index)=>{
    const a=Number(index)*2.399963229728653
    const r=Math.sqrt((Number(index)+.5)/5)
    return `(spin*vec2(${Math.cos(a)*r},${Math.sin(a)*r}))`
  })

function reuseSamples(material,shader){
  let code=shader.fragmentShader.replace('#include <shadowmap_pars_fragment>',shadowChunk)
  // Packed AO / roughness and shared colour / height textures use the
  // same UV transform. Keep all channels and the original mip filtering.
  if(material.aoMap && material.aoMap===material.roughnessMap){
    code=code.replace('#include <aomap_fragment>',
      ShaderChunk.aomap_fragment.replace('texture2D( aoMap, vAoMapUv )','texelRoughness'))
  }
  if(material.bumpMap && material.bumpMap===material.map){
    code=code.replace('#include <bumpmap_pars_fragment>',ShaderChunk.bumpmap_pars_fragment
      .replace('dHdxy_fwd()','dHdxy_fwd(float baseHeight)')
      .replace('texture2D( bumpMap, vBumpMapUv ).x','baseHeight'))
      .replace('#include <normal_fragment_maps>',
        ShaderChunk.normal_fragment_maps.replace('dHdxy_fwd()','dHdxy_fwd(sampledDiffuseColor.x)'))
  }
  shader.fragmentShader=code
}

// Integrate single scattering along the camera ray in the directional
// light's orthographic shadow volume. Reuse the existing PCF depth map.
const guard = '#if defined(USE_SHADOWMAP) && defined(SHADOWMAP_TYPE_PCF) && NUM_DIR_LIGHT_SHADOWS > 0'
const declarations = `${guard}
varying vec3 eyeShadow;
#endif
`
const installed=new WeakSet()
export function sunlight(material,mobile){
  if(installed.has(material))return
  installed.add(material)
  const compile=material.onBeforeCompile
  const key=material.customProgramCacheKey()
  material.customProgramCacheKey=()=>key+'-sun-'+mobile
  material.onBeforeCompile=function(shader,renderer){
    compile.call(this,shader,renderer)
    reuseSamples(material,shader)
    shader.vertexShader=declarations+shader.vertexShader.replace('#include <shadowmap_vertex>',`
      #include <shadowmap_vertex>
      ${guard}
        eyeShadow=(directionalShadowMatrix[0]*vec4(cameraPosition,1.)).xyz;
      #endif`)
    const steps=mobile?3:9
    shader.fragmentShader=declarations+shader.fragmentShader.replace('#include <opaque_fragment>',`
      ${guard}
        vec3 hit=vDirectionalShadowCoord[0].xyz;
        vec3 path=hit-eyeShadow;
        float distanceToEye=length(vViewPosition);
        float portion=min(1.,17./max(.01,distanceToEye));
        float jitter=fract(52.982*fract(dot(gl_FragCoord.xy,vec2(.06711,.005838))));
        float lit=0.;
        for(int i=0;i<${steps};i++){
          vec3 q=eyeShadow+path*((float(i)+jitter)*portion/${steps}.);
          lit+=texture(directionalShadowMap[0],q);
        }
        float phase=pow(max(0.,dot(-normalize(vViewPosition),directionalLights[0].direction)),5.);
        float haze=1.-exp(-.009*distanceToEye*portion);
        outgoingLight=outgoingLight*(1.-haze*.45)+vec3(1.,.84,.61)*haze*(.48+phase)*lit/${steps}.;
      #endif
      #include <opaque_fragment>`)
  }
}
