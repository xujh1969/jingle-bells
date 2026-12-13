import * as T from 'three'

// Render distant scenery separately so the blur cannot sample the moving ball.
export function depthOfField(renderer:T.WebGLRenderer,scene:T.Scene,camera:T.PerspectiveCamera){
  const far=new T.WebGLRenderTarget(1,1,{depthTexture:new T.DepthTexture(1,1),colorSpace:T.SRGBColorSpace,generateMipmaps:true,minFilter:T.LinearMipmapLinearFilter})
  const uniforms={
    image:{value:far.texture},depth:{value:far.depthTexture},focus:{value:0},
    aspect:{value:1},nearZ:{value:camera.near},farZ:{value:camera.far}
  }
  const screen=new T.Mesh(new T.PlaneGeometry(2,2),new T.ShaderMaterial({
    uniforms,depthTest:false,depthWrite:false,
    vertexShader:'varying vec2 v;void main(){v=uv;gl_Position=vec4(position.xy,1.,1.);}',
    fragmentShader:`
      varying vec2 v;
      uniform sampler2D image,depth;
      uniform float focus,aspect,nearZ,farZ;
      void main(){
        float z=texture2D(depth,v).x;
        float distanceZ=nearZ*farZ/(farZ-z*(farZ-nearZ));
        float blur=.013*max(0.,1.-focus/distanceZ);
        vec2 stepUV=blur*vec2(1./aspect,1.);
        float lod=max(0.,log2(max(1.,blur*float(textureSize(image,0).y)*.52)));
        vec3 sum=textureLod(image,v,lod).rgb;
        vec2 dir=vec2(1.,0.);
        for(int i=1;i<=12;i++){
          dir=mat2(-.73737,.67549,-.67549,-.73737)*dir;
          sum+=textureLod(image,v+dir*stepUV*sqrt(float(i)/12.),lod).rgb;
        }
        float edge=smoothstep(.12,.74,length(v-.5));
        gl_FragColor=vec4(sum/13.*(1.-.56*edge),1.);
        #include <colorspace_fragment>
      }`
  }))
  screen.frustumCulled=false
  screen.renderOrder=-1
  scene.add(screen)
  // Both passes share one scene transform update. Only the foreground casts shadows.
  scene.matrixWorldAutoUpdate=false
  renderer.shadowMap.autoUpdate=false
  const size=new T.Vector2(),point=new T.Vector3()
  return (subject:T.Vector3)=>{
    scene.updateMatrixWorld()
    renderer.getDrawingBufferSize(size)
    far.setSize(Math.ceil(size.x/2),Math.ceil(size.y/2))
    uniforms.aspect.value=camera.aspect
    uniforms.focus.value=-camera.worldToLocal(point.copy(subject)).z
    camera.layers.set(1)
    renderer.setRenderTarget(far)
    renderer.render(scene,camera)
    camera.layers.set(0)
    renderer.shadowMap.needsUpdate=true
    renderer.setRenderTarget(null)
    renderer.render(scene,camera)
  }
}
