// Integrate single scattering along the camera ray in the directional
// light's orthographic shadow volume. Reuse the existing PCF depth map.
const guard = '#if defined(USE_SHADOWMAP) && defined(SHADOWMAP_TYPE_PCF) && NUM_DIR_LIGHT_SHADOWS > 0'
const declarations = `${guard}
varying vec3 eyeShadow;
varying vec3 shadowDown;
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
    shader.vertexShader=declarations+shader.vertexShader.replace('#include <shadowmap_vertex>',`
      #include <shadowmap_vertex>
      ${guard}
        eyeShadow=(directionalShadowMatrix[0]*vec4(cameraPosition,1.)).xyz;
        shadowDown=(directionalShadowMatrix[0]*vec4(0.,-1.,0.,0.)).xyz;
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
        // Approximate diffuse interreflection from a patch below and
        // in front of the receiver. Sun visibility follows moving shadows.
        vec3 floorProbe=hit-path*min(.46,1.2/max(.01,distanceToEye))+shadowDown*1.35;
        float skyAccess=texture(directionalShadowMap[0],floorProbe);
        float facing=1.-max(0.,dot(normal,normalize(mat3(viewMatrix)*vec3(0.,1.,0.))));
        outgoingLight+=diffuseColor.rgb*vec3(.17,.115,.075)*skyAccess*facing;
        outgoingLight=outgoingLight*(1.-haze*.45)+vec3(1.,.84,.61)*haze*(.48+phase)*lit/${steps}.;
      #endif
      #include <opaque_fragment>`)
  }
}
