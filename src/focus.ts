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

  // Bloom reads the finished frame back and adds a soft glow on top of it, so the
  // materials that opt out of tone mapping keep their exact colour.
  const vertex='varying vec2 v;void main(){v=uv;gl_Position=vec4(position.xy,0.,1.);}'
  const quad=new T.Mesh(new T.PlaneGeometry(2,2))
  quad.frustumCulled=false
  const flat=new T.OrthographicCamera(-1,1,1,-1,0,1)
  const down=new T.ShaderMaterial({
    uniforms:{tex:{value:null},texel:{value:new T.Vector2()},threshold:{value:0}},
    vertexShader:vertex,depthTest:false,depthWrite:false,
    fragmentShader:`
      varying vec2 v;
      uniform sampler2D tex;
      uniform vec2 texel;
      uniform float threshold;
      void main(){
        vec3 c=(texture2D(tex,v+texel*vec2(-1.,-1.)).rgb+texture2D(tex,v+texel*vec2(1.,-1.)).rgb
               +texture2D(tex,v+texel*vec2(-1.,1.)).rgb+texture2D(tex,v+texel*vec2(1.,1.)).rgb)*.25;
        if(threshold>0.){
          float l=dot(c,vec3(.2126,.7152,.0722));
          float mx=max(c.r,max(c.g,c.b)),mn=min(c.r,min(c.g,c.b));
          // Lamps, flashes and fireworks are bright and saturated; snow and ice are
          // bright and pale, so they must not wash out.
          float tint=mx>0.?(mx-mn)/mx:0.;
          c*=smoothstep(threshold,threshold+.3,l)*(.1+.9*smoothstep(.2,.55,tint));
        }
        gl_FragColor=vec4(c,1.);
      }`
  })
  const up=new T.ShaderMaterial({
    uniforms:{tex:{value:null},texel:{value:new T.Vector2()},gain:{value:1}},
    vertexShader:vertex,depthTest:false,depthWrite:false,
    blending:T.AdditiveBlending,transparent:true,
    fragmentShader:`
      varying vec2 v;
      uniform sampler2D tex;
      uniform vec2 texel;
      uniform float gain;
      void main(){
        vec3 c=(texture2D(tex,v+texel*vec2(-.5,-.5)).rgb+texture2D(tex,v+texel*vec2(.5,-.5)).rgb
               +texture2D(tex,v+texel*vec2(-.5,.5)).rgb+texture2D(tex,v+texel*vec2(.5,.5)).rgb)*.25;
        gl_FragColor=vec4(c*gain,1.);
      }`
  })
  const add=new T.ShaderMaterial({
    uniforms:{tex:{value:null},strength:{value:.3}},
    vertexShader:vertex,depthTest:false,depthWrite:false,
    blending:T.AdditiveBlending,transparent:true,
    fragmentShader:'varying vec2 v;uniform sampler2D tex;uniform float strength;void main(){gl_FragColor=vec4(texture2D(tex,v).rgb*strength,1.);}'
  })
  const scale=[2,4,8,16]
  const levels=scale.map(()=>new T.WebGLRenderTarget(1,1,{depthBuffer:false,minFilter:T.LinearFilter,magFilter:T.LinearFilter}))
  let source:T.FramebufferTexture|null=null
  const pass=(material:T.Material,target:T.WebGLRenderTarget|null)=>{
    quad.material=material
    renderer.setRenderTarget(target)
    renderer.render(quad,flat)
  }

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
    if(!source||source.image.width!==size.x||source.image.height!==size.y){
      source?.dispose()
      source=new T.FramebufferTexture(size.x,size.y)
      source.minFilter=source.magFilter=T.LinearFilter
      source.generateMipmaps=false
    }
    renderer.copyFramebufferToTexture(source)
    renderer.autoClear=false
    levels.forEach((level,i)=>level.setSize(Math.max(1,Math.ceil(size.x/scale[i])),Math.max(1,Math.ceil(size.y/scale[i]))))
    down.uniforms.threshold.value=.72
    down.uniforms.tex.value=source
    down.uniforms.texel.value.set(1/size.x,1/size.y)
    pass(down,levels[0])
    for(let i=1;i<levels.length;i++){
      down.uniforms.threshold.value=0
      down.uniforms.tex.value=levels[i-1].texture
      down.uniforms.texel.value.set(1/levels[i-1].width,1/levels[i-1].height)
      pass(down,levels[i])
    }
    for(let i=levels.length-1;i>0;i--){
      up.uniforms.tex.value=levels[i].texture
      up.uniforms.texel.value.set(1/levels[i].width,1/levels[i].height)
      pass(up,levels[i-1])
    }
    add.uniforms.tex.value=levels[0].texture
    pass(add,null)
    renderer.autoClear=true
  }
}
