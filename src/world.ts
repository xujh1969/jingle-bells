import * as T from 'three'
import {RoundedBoxGeometry} from 'three/addons/geometries/RoundedBoxGeometry.js'
import {nightRide} from './nightRide'
import {solstice} from './solstice'
import {clockwork} from './clockwork'
import {snowCover} from './snow'
import {snowMaps,brushedMap,paneMap} from './textures'
import {chute,chime,loadCar,travel,gap,drop,lid,pop,compression,length,slope,radius,boards,drums,perch,g,keys,keyWidth,keyLength,deflectors,rimRadius,rider,sledX,wreath,tray,give,transfer} from './physics'

export function world(renderer:T.WebGLRenderer){
  const scene=new T.Scene()
  scene.fog=new T.FogExp2(0x091934,.033)
  const env=new T.PMREMGenerator(renderer)
  // Large reflectors keep broad, asymmetric highlights on moving metal.
  const studio=new T.Scene()
  studio.background=new T.Color(0x324577)
  function panel(x:number,y:number,z:number,w:number,h:number,tint:number,power:number){
    const plane=new T.Mesh(new T.PlaneGeometry(w,h),new T.MeshBasicMaterial({color:new T.Color(tint).multiplyScalar(power)}))
    plane.position.set(x,y,z)
    plane.lookAt(0,0,0)
    studio.add(plane)
  }
  panel(-6,5,3,2.2,8,0xffd297,17)
  panel(4,4,-5,9,3,0xbcdeff,20)
  panel(5,1,4,1,6,0xffca81,6)
  panel(-2,7,0,8,2,0xfff3dc,5)
  scene.environment=env.fromScene(studio,.035).texture
  for(const panel of studio.children as T.Mesh<T.PlaneGeometry,T.MeshBasicMaterial>[]){
    panel.geometry.dispose()
    panel.material.dispose()
  }
  env.dispose()
  scene.environmentIntensity=.34
  const sky=new T.Mesh(new T.SphereGeometry(130,32,24),new T.ShaderMaterial({
    side:T.BackSide,depthWrite:false,uniforms:{time:{value:0}},
    vertexShader:'varying vec3 v; void main(){v=position; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader:`varying vec3 v;
    uniform float time;
    float hash(vec3 p){p=fract(p*.3183099+.1);p*=17.;return fract(p.x*p.y*p.z*(p.x+p.y+p.z));}
    void main(){
      vec3 d=normalize(v);
      float t=smoothstep(-.55,.23,d.y);
      vec3 col=mix(vec3(.016,.058,.16),vec3(.003,.009,.052),t);
      float h=d.y+.12+.1*sin(7.*d.x);
      col+=vec3(.01,.085,.11)*exp(-abs(h)*15.)*(.55+.18*sin(80.*d.x));
      // One star per cell of a fine grid on the sky, above the horizon only.
      vec3 sp=d*190.;
      vec3 cell=floor(sp);
      float seed=hash(cell);
      float star=step(.993,seed)*smoothstep(.42,.05,length(fract(sp)-.5))*smoothstep(.02,.3,d.y);
      col+=vec3(.82,.9,1.)*star*(.45+.55*hash(cell+3.7))*(.75+.25*sin(time*2.3+seed*90.));
      gl_FragColor=vec4(col,1.);
      #include <colorspace_fragment>
    }`
  }))
  const hemi=new T.HemisphereLight(0xaacbff,0x58294b,.38)
  scene.add(sky,hemi)
  const sun=new T.DirectionalLight(0x90beff,1.1)
  sun.position.set(-4,8,-4)
  scene.add(sun)
  const canvas=document.createElement('canvas')
  canvas.width=canvas.height=128
  const ctx=canvas.getContext('2d')!, grad=ctx.createRadialGradient(64,64,0,64,64,64)
  for(const [stop,value] of [[0,1],[.14,.65],[.4,.19],[1,0]]) grad.addColorStop(stop,'rgba(255,255,255,'+value+')')
  ctx.fillStyle=grad;ctx.fillRect(0,0,128,128)
  const soft=new T.CanvasTexture(canvas)
  function glow(parent:T.Object3D,x:number,y:number,z:number,size:number,color=0xff9229){
    const o=new T.Sprite(new T.SpriteMaterial({map:soft,color,blending:T.AdditiveBlending,depthWrite:false}))
    o.position.set(x,y,z);o.scale.setScalar(size);parent.add(o)
    return o
  }
  let seed=157
  const rnd=()=> (seed=seed*16807%2147483647)/2147483647
  const maps={snow:snowMaps(),brushed:brushedMap(),pane:paneMap()}
  const mat=(color:number,metalness=0,roughness=.55)=>new T.MeshStandardMaterial({color,metalness,roughness})
  const gold=mat(0xfbb03c,.83,.27),red=mat(0xb50d20,.42,.28),pine=mat(0x064038),
    snow=mat(0xc5e2ff),ink=mat(0x0c2033,.55),wood=mat(0x481525),ice=mat(0x87c8ea,.2),
    lit=new T.MeshBasicMaterial({color:0xffdc83,toneMapped:false})
  // Lathe-turned metal keeps a streaked roughness; the powder keeps its grain.
  gold.roughnessMap=ink.roughnessMap=maps.brushed
  snow.normalMap=maps.snow.normal;snow.roughnessMap=maps.snow.rough;snow.normalScale.set(.5,.5)
  const box=new T.BoxGeometry(),sphere=new T.SphereGeometry(1,16,12),disc=new T.CylinderGeometry(1,1,1,48),
    cone=new T.ConeGeometry(1,1,9),ring=new T.TorusGeometry(1,.038,8,64)
  const root=new T.Group()
  function group(x:number,y:number,z:number,angle=0){
    const o=new T.Group();o.position.set(x,y,z);o.rotation.z=angle;root.add(o);return o
  }
  function add(parent:T.Object3D,geo:T.BufferGeometry,m:T.Material,x:number,y:number,z:number,w:number,h=w,d=w){
    const o=new T.Mesh(geo,m);o.scale.set(w,h,d);o.position.set(x,y,z);parent.add(o);return o
  }
  // A body that gives under the ball keeps its rest pose in the static bake; its
  // instances are rewritten while it is moving.
  const struckBodies:{time:number,speed:number,normal:T.Vector3}[]=[]
  function struck(o:T.Object3D,time:number,speed:number,normal:T.Vector3){
    const id=struckBodies.length
    struckBodies.push({time,speed,normal})
    o.traverse(m=>{if(m instanceof T.Mesh)m.userData.struck=id})
  }
  const frost=mat(0x42649c),forest=mat(0x041429),rock=mat(0x152b4f)
  // The moon never moves and the valley is static, so the cast shadows are baked
  // into the ground once. They fall towards the camera, where they can be seen.
  const shadowAxis={x:-10/Math.hypot(10,16),z:16/Math.hypot(10,16)},reach=Math.hypot(10,16)/7
  const occluders:{x:number,z:number,r:number,len:number}[]=[]
  const castShadow=(x:number,z:number,r:number,h:number)=>occluders.push({x,z,r,len:h*reach})
  // Distant trunks only occupy a few pixels in the half-resolution scenery pass.
  const trunk=new T.CylinderGeometry(1,1,1,8)
  function tree(x:number,y:number,z:number,h:number){
    const o=group(x,y,z)
    castShadow(x,z,h*.18,h)
    add(o,trunk,wood,0,h*.15,0,h*.046,h*.3,h*.046)
    for(let j=0;j<5;j++){
      const r=h*(.175-.023*j),k=h*(.35+j*.127)
      add(o,cone,forest,0,k,0,r,h*.37,r).rotation.y=j
      add(o,cone,frost,0,k+.06*h,0,.89*r,h*.335,.89*r).rotation.y=j
    }
  }
  function ground(x:number,z:number){
    return -32-.19*x-.91*z+2*Math.cos(.34*x+.27*z)+3*Math.sin(.3*z)
  }
  const land=new T.PlaneGeometry(300,60,300,60)
  land.rotateX(-Math.PI/2);land.translate(94,0,-37)
  const pos=land.attributes.position
  for(let i=0;i<pos.count;i++)pos.setY(i,pos.getZ(i)>-8 ? -90 : ground(pos.getX(i),pos.getZ(i)))
  land.computeVertexNormals()
  const landMat=rock.clone()
  landMat.vertexColors=true
  add(root,land,landMat,0,0,0,1)
  for(let i=0;i<390;i++){
    const x=rnd()*110-30,z=-9-rnd()*38
    tree(x,ground(x,z)-1,z,4+rnd()*7)
  }
  // Stationary window halos share two camera-facing draws, one per opacity.
  const halo=new T.PlaneGeometry()
  function haloMaterial(opacity:number){
    const material=new T.MeshBasicMaterial({map:soft,color:0xff9229,transparent:true,opacity,
      blending:T.AdditiveBlending,depthWrite:false})
    material.onBeforeCompile=shader=>{
      shader.vertexShader=shader.vertexShader.replace('#include <project_vertex>',`
        vec4 mvPosition=modelViewMatrix*instanceMatrix[3];
        mvPosition.xy+=position.xy*instanceMatrix[0].x;
        gl_Position=projectionMatrix*mvPosition;`)
    }
    return material
  }
  const dim=haloMaterial(.5),bright=haloMaterial(1)
  const windowLight=new T.MeshBasicMaterial({color:0xffb852,map:maps.pane,toneMapped:false,fog:false})
  // A second pane finish breathes slowly, so the town never looks frozen.
  const windowGlow=new T.MeshBasicMaterial({color:0xffb852,map:maps.pane,toneMapped:false,fog:false})
  const windowBase=new T.Color(0xffb852)
  const pane=(i:number)=>i%2?windowLight:windowGlow
  for(let i=0;i<165;i++){
    const x=i<80?rnd()*94-21:73+rnd()*110,z=-12-rnd()*22
    const o=group(x,ground(x,z)+3+rnd()*6,z)
    castShadow(x,z,1.4,17)
    add(o,box,ink,0,-7,0,2.45,14,2.45)
    add(o,cone,frost,0,1.47,0,2.1,3.4,2.1).rotation.y=.7854
    for(let j=0;j<15;j++){
      if(rnd()<.54) continue
      if(j===1) add(root,halo,dim,x,o.position.y-.68,z+1.4,2.6)
      add(o,box,pane(i+j),(j%3-1)*.68,-.68-Math.floor(j/3)*1.24,1.24,.22,.42,.04)
    }
  }
  // Festoon cables, suspended behind the flight plane.
  for(let i=-1;i<6;i++){
    for(let j=0;j<=32;j++){
      const x=i*12+j*.375, y=2-3.2*i-3*Math.sin(Math.PI*j/32)
      add(root,sphere,j%4===0?lit:ink,x,y,-6,j%4===0?.066:.017)
      if(j%4===0) add(root,halo,bright,x,y,-6,.85)
      if(j<32) add(root,box,ink,x+.1875,y-1.5*(Math.sin(Math.PI*(j+1)/32)-Math.sin(Math.PI*j/32)),-6,.51,.035,.035).rotation.z=Math.atan(-Math.PI/4*Math.cos(Math.PI*(j+.5)/32))
    }
    add(root,disc,ink,i*12,-22-3.2*i,-6,.037,48,.037)
  }
  for(let i=0;i<80;i++){
    const x=72+rnd()*110,z=-9-rnd()*22
    tree(x,ground(x,z)-1,z,4+rnd()*7)
  }
  for(let i=0;i<100;i++){
    const x=85+rnd()*95,z=-8-rnd()*20
    tree(x,ground(x,z)-1,z,5+rnd()*8)
  }
  // Lower terrace beneath the chimes, visible on the overhead turns.
  add(root,box,rock,140,-87,8,144,6,62)
  for(let i=0;i<135;i++){
    const x=77+rnd()*100,z=rnd()*23-8
    tree(x,-84.5,x<121?Math.min(z,6):z,4+rnd()*7)
  }
  for(let i=0;i<55;i++){
    const x=82+rnd()*85,z=rnd()*16-7
    const o=group(x,-79+rnd()*5,z)
    add(o,box,ink,0,-5,0,2,10,2)
    add(o,cone,frost,0,1,0,1.72,2.4,1.72).rotation.y=Math.PI/4
    for(const side of [-1,1])add(o,box,pane(i+(side>0?1:0)),side*.45,-.65,1.02,.3,.48,.05)
    add(root,halo,bright,x,-.66+o.position.y,z+1.06,2.4)
  }
  for(let i=0;i<45;i++){
    const x=105+rnd()*62,z=-4+rnd()*7
    const o=group(x,-70+rnd()*18,z)
    add(o,box,ink,0,-17,0,2.3,34,2.3)
    add(o,cone,frost,0,2,0,2.08,4.3,2.08).rotation.y=Math.PI/4
    for(let j=0;j<10;j++)add(o,box,pane(i+j),j%2-.5,-.7-1.3*Math.floor(j/2),1.17,.25,.48,.05)
  }
  add(root,box,rock,47,-127,2,100,5,75)
  for(let i=0;i<145;i++){
    const x=15+rnd()*64,z=rnd()*33-19
    tree(x,-125,z,5+rnd()*9)
  }
  for(let i=0;i<62;i++){
    const x=23+rnd()*57,z=-15+rnd()*9
    const o=group(x,-92+rnd()*20,z)
    add(o,box,ink,0,-17,0,2.8,34,2.8)
    add(o,cone,frost,0,2,0,2.3,4.8,2.3).rotation.y=Math.PI/4
    for(let j=0;j<18;j++)if(rnd()>.35)add(o,box,windowLight,j%3-.98,-.8-Math.floor(j/3)*1.6,1.42,.36,.62,.05)
  }
  for(let i=0;i<60;i++)tree(68+rnd()*8,-85,rnd()*27-12,5+rnd()*8)
  const distantWindow=new T.MeshBasicMaterial({color:0xb57546,map:maps.pane})
  for(let i=0;i<38;i++){
    const o=group(7+rnd()*44,-114+rnd()*17,rnd()*6-5)
    add(o,box,ink,0,-14,0,2.6,28,2.6)
    add(o,cone,frost,0,2,0,2.3,4.8,2.3).rotation.y=Math.PI/4
    for(let j=0;j<21;j++)if(rnd()>.5)add(o,box,distantWindow,j%3-.98,-.8-Math.floor(j/3)*1.6,1.32,.32,.56,.06)
  }
  // Terraced villages follow the descending valley. Keep the sky clear above each ridge.
  for(let i=0;i<270;i++){
    const x=-rnd()*370+14,z=-10-rnd()*34
    const y=-114+.087*x-Math.max(0,-x-180)*.28+12*rnd()
    const o=group(x,y,z)
    add(o,box,ink,0,-78,0,3,156,3)
    add(o,cone,frost,0,2,0,2.45,5,2.45).rotation.y=Math.PI/4
    for(let j=0;j<24;j++)if(rnd()>.54)add(o,box,distantWindow,j%3-.98,-1-Math.floor(j/3)*1.8,1.52,.34,.72,.05)
    for(let j=0;j<6;j++)add(o,box,distantWindow,j%2-.57,-28-j*6,1.52,.32,.78,.05)
    tree(x,y-16,z+4,6+9*rnd())
  }
  for(let i=0;i<240;i++){
    const x=-195-rnd()*255,z=-6-rnd()*24
    const y=-229+13*rnd()
    tree(x,y,z,10+8*rnd())
    const o=group(x,y+6,z)
    add(o,box,ink,0,-19,0,3,38,3)
    add(o,cone,frost,0,2,0,2.48,5,2.48).rotation.y=Math.PI/4
    for(let j=0;j<8;j++)add(o,box,pane(i+j),j%2-.5,-1-Math.floor(j/2)*1.8,1.53,.27,.56,.05)
  }
  for(let j=0;j<4;j++){
    const x=-60-125*j,y=[-144,-195,-235,-235][j]
    add(root,box,rock,x,y,22,126,6,62)
    for(let i=0;i<100;i++)tree(x-62+124*rnd(),y+2,4+30*rnd(),5+10*rnd())
  }
  for(let j=0;j<63;j++){
    const x=-365-j*1.24,z=-3.2-rnd()*4
    tree(x,-202,z,3+rnd()*6)
  }
  // Bake the valley's cast shadows into the ground, once.
  const landShade=new T.BufferAttribute(new Float32Array(pos.count*3),3)
  for(let i=0;i<pos.count;i++){
    const px=pos.getX(i),pz=pos.getZ(i)
    let s=0
    for(const o of occluders){
      const dx=px-o.x,dz=pz-o.z,span=o.len+o.r
      if(Math.abs(dx)>span||Math.abs(dz)>span)continue
      const t=Math.max(0,Math.min(o.len,dx*shadowAxis.x+dz*shadowAxis.z))
      const d=Math.hypot(dx-shadowAxis.x*t,dz-shadowAxis.z*t)
      if(d<o.r)s=Math.max(s,1-d/o.r)
    }
    const shade=1-.55*s
    landShade.setXYZ(i,shade,shade,shade)
  }
  land.setAttribute('color',landShade)
  root.traverse(o=>o.layers.set(1))
  scene.children.forEach(o=>o.layers.enable(1))
  scene.children.filter(o=>o===sky || o instanceof T.Sprite).forEach(o=>o.layers.set(1))
  sun.layers.set(1)
  const moon=new T.DirectionalLight(0x8bbfff,4.15)
  moon.castShadow=true
  moon.shadow.mapSize.set(1024,1024)
  Object.assign(moon.shadow.camera,{left:-8,right:8,top:8,bottom:-8,near:.2,far:46})
  moon.shadow.camera.updateProjectionMatrix()
  moon.shadow.bias=-.00024
  moon.shadow.normalBias=.017
  moon.shadow.radius=3
  renderer.shadowMap.enabled=true
  renderer.shadowMap.type=T.PCFShadowMap
  const key=new T.DirectionalLight(0xffb56b,1.15)
  key.position.set(-6,1,2)
  scene.add(moon,moon.target,key)
  const imprint=snowCover(scene)
  const animateClock=clockwork(scene)
  const animateTree=solstice(scene,soft)
  const ride=nightRide(scene,soft)
  // Counterweighted funicular. The cable and guides sit behind the two cups.
  const liftHouse=new T.Group()
  scene.add(liftHouse)
  liftHouse.position.set(loadCar.x,loadCar.y,loadCar.z)
  const wheels:T.Group[]=[],cups:T.Group[]=[],ropes:T.Mesh[]=[]
  const rim=new T.TorusGeometry(.73,.073,10,48)
  for(const [i,x] of [0,-gap].entries()){
    const side=i?-1:1
    const wheel=new T.Group(),cup=new T.Group()
    wheels.push(wheel);cups.push(cup);liftHouse.add(wheel,cup)
    wheel.position.set(x-side*.73,4,-1.26)
    add(liftHouse,box,ink,x,-2.4,-1.58,.32,14.4,.28)
    add(liftHouse,box,gold,x,-2.4,-1.42,.08,14.4,.04)
    add(liftHouse,box,gold,x,i?.63:-travel-.79,-1.19,.77,.22,.5)
    add(wheel,rim,gold,0,0,0,1)
    for(let j=0;j<4;j++)add(wheel,box,red,0,0,0,1.42,.105,.14).rotation.z=j*Math.PI/4
    add(wheel,disc,gold,0,0,.05,.21,.34,.21).rotation.x=Math.PI/2
    ropes.push(add(liftHouse,disc,lit,x,0,-1.26,.03,1,.03))
    cup.position.x=x
    add(cup,box,red,0,-.13,-1.21,.45,1.1,.28)
    add(cup,box,gold,0,-.56,-.75,.31,.22,1.05)
    add(cup,disc,i?pine:red,0,-.7,0,.91,.47,.91)
    add(cup,disc,gold,0,-.94,0,.94,.1,.94)
    add(cup,disc,snow,0,-.49,0,.89,.06,.89)
    add(cup,rim,gold,0,-.41,0,1.23).rotation.x=Math.PI/2
    for(let j=0;j<7;j++)add(cup,sphere,lit,.91*Math.sin(j*.45-1.35),-.7,.91*Math.cos(j*.45-1.35),.055)
  }
  add(liftHouse,box,lit,-gap/2,4.73,-1.26,gap-1.46,.065,.065)
  add(liftHouse,box,ink,-gap/2,4,-1.61,gap+.65,.36,.35)
  const flashes:{time:number,sprite:T.Sprite}[]=[]
  for(const {hit,tilt} of [chute,chime]){
    const face=new T.Group()
    scene.add(face);face.rotation.z=tilt;face.position.set(hit.x,hit.y,hit.z)
    add(face,disc,gold,0,-radius-.09,0,1.11,.18,1.11)
    add(face,disc,red,0,-radius-.26,0,.99,.17,.99)
    add(face,cone,gold,0,-radius-.67,0,.93,.85,.93).rotation.z=Math.PI
    add(face,sphere,gold,0,-1.55,0,.21)
    flashes.push({time:hit.time,sprite:glow(face,0,-.34,.5,4)})
  }
  // The gift lid is guided vertically and can slide under the ball.
  const gift=new T.Group(),cover=new T.Group()
  gift.position.set(lid.x+lid.vx*(pop-lid.time)/2,lid.y-radius,lid.z)
  scene.add(gift);gift.add(cover)
  add(gift,box,red,0,-3.9,0,5.45,1.8,2.4)
  add(gift,box,gold,0,-3.9,0,.65,1.84,2.43)
  add(gift,box,gold,0,-3.85,0,5.5,.27,2.46)
  add(cover,box,pine,0,-.22,0,5.67,.38,2.56)
  add(cover,box,ice,0,-.045,0,5.72,.09,2.61)
  add(cover,box,gold,0,-.39,0,5.74,.09,2.62)
  for(let i=-8;i<=8;i++)add(cover,sphere,lit,i*.32,-.22,1.29,.052)
  const coil=new T.TubeGeometry(new T.CatmullRomCurve3(Array.from({length:121},(_,j)=>
    new T.Vector3(.46*Math.cos(j*Math.PI/12),j/120,.46*Math.sin(j*Math.PI/12)))),144,.045,8)
  const springs=[-1.95,0,1.95].map(x=>{
    add(cover,disc,ink,x,-1.74,0,.14,2.65,.14)
    add(gift,disc,gold,x,-2.75,0,.23,.55,.23)
    return add(gift,coil,gold,x,-3,0,1)
  })
  const contact=new T.Mesh(new T.PlaneGeometry(1.55,1),new T.MeshBasicMaterial({
    map:soft,transparent:true,color:0x061630,depthWrite:false
  }))
  contact.rotation.x=-Math.PI/2
  cover.add(contact)
  function animateCars(t:number){
    const d=drop(t)
    for(let i=0;i<2;i++){
      const y=i?d-travel:-d
      cups[i].position.y=y
      ropes[i].scale.y=4-y
      ropes[i].position.y=(4+y)/2
      wheels[i].rotation.z=-d/.73
    }
    for(const f of flashes)f.sprite.material.opacity=Math.exp(-18*Math.abs(t-f.time))
    cover.position.y=-compression(t)
    const dt=t<lid.time?lid.time-t:Math.max(0,t-pop)
    contact.position.set(lid.vx*(t-(lid.time+pop)/2),.006,0)
    contact.material.opacity=.88*Math.exp(-20*dt)
    contact.visible=dt<.13
    for(const spring of springs)spring.scale.y=2.6+cover.position.y
  }
  const track=group(-radius*Math.sin(slope),-radius*Math.cos(slope),0,-slope)
  const mid=length/2-2,L=length+4
  add(track,box,red,mid,-.45,0,L,.75,2.5)
  add(track,box,snow,mid,-.0905,0,L-.002,.179,2.56)
  for(const z of [-1.28,1.28]){
    for(const y of [-.21,-.72]) add(track,box,gold,mid,y,z,L,.085,.09)
    for(let i=0;i<42;i+=2){
      const x=i*.32-3.9
      add(track,sphere,i%4?gold:lit,x,-.46,z,.058)
    }
  }
  for(let i=-1;i<=3;i++){
    const o=group(i*2.5,-i*1.18-1.1,0)
    add(o,disc,ink,0,-8,0,.42,16,.42)
    add(o,disc,gold,0,-.5,0,.5,.16,.5)
  }
  function lantern(x:number,y:number,z:number){
    const o=group(x,y,z)
    add(o,disc,ink,0,-.9,0,.065,5.8,.065)
    add(o,disc,gold,0,1.94,0,.27,.13,.27)
    add(o,disc,lit,0,2.29,0,.205,.65,.205)
    for(let i=0;i<4;i++) add(o,box,ink,Math.sin(i*1.57)*.21,2.29,Math.cos(i*1.57)*.21,.028,.68,.028)
    add(o,cone,ink,0,2.8,0,.39,.44,.39)
    add(o,sphere,gold,0,3.04,0,.09)
    glow(scene,x,2.29+y,z,2.25)
    const lamp=new T.PointLight(0xff8d33,23,6)
    lamp.position.set(x,y+2.29,z+.26);scene.add(lamp)
  }
  lantern(-3,.9,-1.4);lantern(5,-2.98,-1.4)
  const brushed=new T.MeshPhysicalMaterial({color:0xd28b38,metalness:.78,roughness:.44,anisotropy:.55,anisotropyRotation:Math.PI/2})
  brushed.roughnessMap=maps.brushed
  const shellWall=new T.CylinderGeometry(1,1,1,48,1,true)
  const lip=new T.RingGeometry(1.54,1.66,96).rotateX(-Math.PI/2)
  for(const [i,p] of boards.entries()){
    const o=group(p.x,p.y,0,p.tilt)
    const color=i===1?pine:red, bell=!drums.includes(p)
    add(o,bell?disc:shellWall,bell?gold:color,0,-.32,0,1.61,.56,1.61)
      if(bell)add(o,disc,gold,0,-.08,0,1.66,.095,1.66)
      add(o,disc,gold,0,-.56,0,1.66,.095,1.66)
    for(let j=0;j<32;j++){
      const t=j*Math.PI/16
      add(o,sphere,j%2?gold:lit,1.62*Math.sin(t),-.32,1.62*Math.cos(t),.058)
    }
    if(bell){
      add(o,disc,gold,0,-.0245,0,1.55,.049,1.55)
      for(const side of [-1,1]){
        add(o,disc,ink,side*1.53,-9,-.85,.135,17.55,.135)
        add(o,disc,gold,side*1.53,-.45,-.85,.22,.42,.22)
      }
      const profile=[[.1,-.52],[.85,-.56],[1,-.74],[1.15,-1.06],[1.23,-1.8],[1.4,-2.12],[1.85,-2.4],[1.87,-2.56],[1.65,-2.6],[.1,-1.9]]
      add(o,new T.LatheGeometry(profile.reverse().map(([x,y])=>new T.Vector2(x,y)),64),gold,0,0,0,1)
      add(o,sphere,red,0,-2.6,0,.48)
      add(o,disc,red,0,-1.4,0,1.23,.19,1.23)
    }else{
      add(o,shellWall,gold,0,-.064,0,1.66,.128,1.66)
      add(o,lip,gold,0,-.001,0,1)
      add(o,disc,color,0,-.56,0,1.60,.08,1.60)
      for(let j=0;j<52;j++){
        const a=j*Math.PI/26
        add(o,sphere,snow,1.45*Math.cos(a),-.028,1.45*Math.sin(a),.16,.061+.024*Math.sin(7*a),.16)
      }
      for(const side of [-1,1]){
        add(o,disc,ink,side*.86,-9,0,.22,17,.22)
        for(let j=0;j<7;j++) add(o,ring,gold,side*.86,-.72-.16*j,0,.34,.34,1.15).rotation.x=1.49
        add(o,disc,color,side*.86,-2.24,0,.38,.98,.38)
      }
      add(o,box,gold,0,-2.75,0,2.74,.16,.82)
    }
    struck(o,p.hit.time,p.hit.vx*Math.sin(p.tilt)-p.hit.vy*Math.cos(p.tilt),
      new T.Vector3(-Math.sin(p.tilt),Math.cos(p.tilt),0))
  }
  // Enamel music-box keys above tuned brass resonators.
  const face=new RoundedBoxGeometry(keyWidth,.17,keyLength,3,.055)
  const ivory=mat(0xffe7b5,.28,.32)
  const pulses=keys.map(({x,y,z,bank,hz,hit,impulse,e},i)=>{
    const o=group(x,y,z)
    o.rotation.x=bank
    const trim=i%2?pine:red
    add(o,face,impulse>7?brushed:ivory,0,-.085,0,1)
    add(o,box,trim,0,-.295,0,keyWidth-.06,.26,keyLength-.06)
    add(o,box,gold,0,-.44,0,keyWidth-.04,.054,keyLength-.04)
    for(const side of [-1,1]){
      add(o,box,gold,0,.005,side*.935,.94,.009,.043)
      add(o,box,trim,0,.006,side*1.065,.145,.012,.145).rotation.y=Math.PI/4
      add(o,sphere,lit,0,-.29,side*1.225,.052)
      const height=1.5*523.25/hz
      add(o,disc,gold,0,-.45-height/2,side*.6,.20,height,.20)
      add(o,disc,trim,0,-.4-height,side*.6,.213,.09,.213)
    }
    add(root,disc,ink,x,y-.65,z,.19,.55,.19)
    add(root,disc,ink,x,y-30.7,z,.108,60,.108)
    add(root,disc,gold,x,y-2.8,z,.17,.16,.17)
    if(i && x-keys[i-1].x<9){
      const prev=keys[i-1]
      const spans=2*Math.ceil(Math.hypot(x-prev.x,z-prev.z)/.8)
      const point=(u:number)=>new T.Vector3(prev.x+(x-prev.x)*u,
        prev.y+(y-prev.y)*u-2.8-.075*spans*Math.sin(u*Math.PI),prev.z+(z-prev.z)*u)
      let start=point(0)
      for(let j=1;j<=spans;j++){
        const next=point(j/spans)
        const wire=add(root,box,ink,(start.x+next.x)/2,(start.y+next.y)/2,(start.z+next.z)/2,.033,.033,start.distanceTo(next)+.01)
        wire.lookAt(next)
        if(j%2){
          add(root,sphere,lit,next.x,next.y,next.z,.068)
          glow(scene,next.x,next.y,next.z,.9)
        }
        start=next
      }
    }
    add(root,disc,gold,x,y-.9,z,.23,.18,.23)
    struck(o,hit.time,impulse/(1+e),new T.Vector3(0,Math.cos(bank),Math.sin(bank)))
    const flash=glow(scene,x,y+.1,z,2.9,0xffac3d)
    return (t:number)=>{
      const age=t-hit.time
      flash.visible=age>=0 && age<.52
      flash.material.opacity=Math.min(1.3,.58+impulse*.07)*Math.exp(-9*Math.max(age,0))
    }
  })
  // A pair of powered runners crosses the gap in the music bridge.
  const sled=new T.Group()
  scene.add(sled)
  sled.position.set(0,rider.y,rider.z)
  const body=new RoundedBoxGeometry(2.68,.52,1.39,3,.18)
  add(sled,body,red,0,-1.21,0,1)
  add(sled,box,gold,0,-1.01,0,2.58,.075,1.42)
  const runner=new T.TubeGeometry(new T.CatmullRomCurve3([
    new T.Vector3(-1.46,-1.39,0),new T.Vector3(-1.19,-1.57,0),
    new T.Vector3(1.18,-1.57,0),new T.Vector3(1.61,-1.12,0),
    new T.Vector3(1.48,-.75,0),new T.Vector3(1.29,-.89,0)]),40,.064,8,false)
  const trackY=rider.y-1.69
  for(const side of [-1,1]){
    const z=side*.56
    add(sled,runner,gold,0,0,z,1)
    for(const x of [-.84,.84])add(sled,box,gold,x,-1.41,z,.11,.38,.11)
    add(root,box,brushed,104,trackY,rider.z+z,20.8,.12,.16)
    add(sled,sphere,lit,1.5,-.75,z,.115)
  }
  for(let i=0;i<20;i++){
    const x=94.4+i
    add(root,box,pine,x,trackY-.16,rider.z,.2,.2,1.66)
    if(i%4===0)add(root,disc,ink,x,trackY-23,rider.z,.12,46,.12)
  }
  const lamps=Array.from({length:10},(_,i)=>{
    const x=95.4+i*2
    const lamp=glow(scene,x,trackY-.14,rider.z+.9,1.23)
    add(root,sphere,lit,x,trackY-.14,rider.z+.84,.078)
    return lamp
  })
  for(const [x,z,size,finish] of [[-.94,-.26,.65,pine],[-.87,.32,.46,ivory],[.92,-.1,.52,pine]] as const){
    const y=-.96+size/2
    add(sled,box,finish,x,y,z,size)
    add(sled,box,gold,x,y,z,.091,size+.012,size+.012)
    add(sled,box,gold,x,y,z,size+.01,.085,size+.01)
    for(const side of [-1,1])add(sled,ring,gold,x+side*.075,y+size/2+.066,z,.102,.056,.43).rotation.z=side*.5
  }
  const plunger=new T.Group()
  sled.add(plunger)
  add(plunger,disc,brushed,0,-radius-.055,0,.57,.11,.57)
  add(plunger,disc,pine,0,-radius-.12,0,.54,.055,.54)
  add(plunger,disc,gold,0,-radius-.26,0,.15,.32,.15)
  const coilPiston=new T.Group()
  sled.add(coilPiston)
  for(let j=0;j<5;j++)add(coilPiston,ring,gold,0,(j+.5)/5,0,.26,.26,1.6).rotation.x=Math.PI/2
  const gate=group(wreath.x,wreath.y,wreath.z)
  gate.rotation.y=Math.PI/2
  add(gate,new T.TorusGeometry(1.7,.19,12,64),pine,0,0,0,1)
  const sparks:T.Sprite[]=[]
  for(let j=0;j<48;j++){
    const a=j*Math.PI/24,x=1.7*Math.cos(a),y=1.7*Math.sin(a)
    add(gate,sphere,pine,x,y,0,.27,.27,.235)
    add(gate,sphere,j%3?lit:red,x,y,-.225,j%3?.065:.135)
    if(j%3===0)sparks.push(glow(scene,wreath.x-.27,wreath.y+y,wreath.z-x,.9))
  }
  for(const side of [-1,1]){
    add(gate,sphere,red,.28*side,1.73,-.24,.31,.22,.18).rotation.z=side*.32
    add(gate,disc,brushed,side*.75,7.55,0,.018,12,.018)
  }
  add(gate,sphere,gold,0,1.73,-.34,.15)
  const up=new T.Vector3(0,1,0)
  const padsFlash=deflectors.map(({x,y,z,nx,ny,nz,hit,e,impulse},i)=>{
    const o=group(x,y,z)
    o.quaternion.setFromUnitVectors(up,new T.Vector3(nx,ny,nz))
    const finish=i%2?red:pine
    add(o,disc,finish,0,-.256,0,rimRadius,.488,rimRadius)
    for(const h of [-.08,-.46])add(o,disc,gold,0,h,0,1.29,.065,1.29)
    add(o,disc,brushed,0,-.02,0,.74,.04,.74)
    for(const r of [.78,1.19])add(o,ring,gold,0,-.005,0,r,r,.48).rotation.x=Math.PI/2
    for(let j=0;j<16;j++){
      const a=j*Math.PI/8
      add(o,sphere,j%2?lit:gold,Math.cos(a)*.99,0,Math.sin(a)*.99,.067,.028,.067)
    }
    add(o,disc,ink,0,-.72,0,.25,.5,.25)
    add(o,sphere,gold,0,-.96,0,.34)
    const bx=x-.96*nx,by=y-.96*ny,bz=z-.96*nz
    add(root,disc,ink,bx,by,(bz-3)/2,.145,bz+3,.145).rotation.x=Math.PI/2
    add(root,disc,gold,bx,by,bz-.54,.22,.15,.22).rotation.x=Math.PI/2
    add(root,disc,ink,bx,by-23,-3,.24,46,.24)
    struck(o,hit.time,impulse/(1+e),new T.Vector3(nx,ny,nz))
    const pulse=glow(scene,x+.14*nx,y+.14*ny,z+.14*nz,3.7)
    return (t:number)=>{
      const dt=t-hit.time
      pulse.visible=dt>=0 && dt<.48
      pulse.material.opacity=1.35*Math.exp(-8*Math.max(0,dt))
    }
  })
  const stand=group(perch.x-.15,perch.y-radius,0)
  add(stand,box,gold,0,-.055,0,.30,.11,1.14)
  add(stand,box,pine,0,-.23,0,.27,.24,1.06)
  add(stand,disc,ink,0,-10,0,.12,19.3,.12)
  for(let j=0;j<4;j++)add(stand,disc,gold,0,-.4-j*.17,0,.23,.08,.23)
  struck(stand,transfer,3,new T.Vector3(0,1,0))
  // Batch static geometry by shape and finish.
  root.updateMatrixWorld()
  const batches=new Map<string,T.Mesh[]>()
  root.traverse(o=>{
    if(!(o instanceof T.Mesh))return
    // Bound instance batches locally so both camera and shadow frusta can reject them.
    const near=o.layers.isEnabled(0)
    const size=near?24:44
    const x=o.matrixWorld.elements[12],y=o.matrixWorld.elements[13]
    let key=o.geometry.id+'-'+o.material.id+'-'+o.layers.mask
    if(near ? o.geometry===sphere || o.geometry===ring : o.geometry===cone || o.geometry===trunk || x<0)
      key+=':'+Math.floor(x/size)+':'+Math.floor(y/size)
    if(!batches.has(key)) batches.set(key,[])
    batches.get(key)!.push(o)
  })
  const struckInstances=struckBodies.map(()=>[] as {base:T.Matrix4,mesh:T.InstancedMesh,index:number}[])
  for(const list of batches.values()){
    const m=new T.InstancedMesh(list[0].geometry,list[0].material,list.length)
    m.matrixAutoUpdate=false
    m.layers.mask=list[0].layers.mask
    m.castShadow=m.receiveShadow=m.layers.isEnabled(0)
    let gives=false
    list.forEach((o,i)=>{
      m.setMatrixAt(i,o.matrixWorld)
      const id=o.userData.struck
      if(id===undefined)return
      struckInstances[id].push({base:o.matrixWorld.clone(),mesh:m,index:i})
      gives=true
    })
    // A body that gives under the ball must not be culled while it is displaced.
    if(gives){m.computeBoundingSphere();m.boundingSphere!.radius+=.5}
    scene.add(m)
  }
  const applied=new Float32Array(struckBodies.length)
  const shifted=new T.Matrix4()
  function animateStruck(t:number){
    for(let i=0;i<struckBodies.length;i++){
      const {time,speed,normal}=struckBodies[i]
      const d=give(t-time,speed)
      if(d===applied[i])continue
      applied[i]=d
      for(const {base,mesh,index} of struckInstances[i]){
        shifted.copy(base)
        shifted.elements[12]+=normal.x*d
        shifted.elements[13]+=normal.y*d
        shifted.elements[14]+=normal.z*d
        mesh.setMatrixAt(index,shifted)
        mesh.instanceMatrix.needsUpdate=true
      }
    }
  }
  const flakes=new T.BufferGeometry()
  const coords=[]
  for(let i=0;i<6200;i++)coords.push(rnd()*90-18,rnd()*54-32,4-rnd()*44)
  flakes.setAttribute('position',new T.Float32BufferAttribute(coords,3))
  scene.add(new T.Points(flakes,new T.PointsMaterial({size:.125,color:0xc2e6ff,map:soft,transparent:true,depthWrite:false})))
  const flurry=new T.BufferGeometry()
  flurry.setAttribute('position',new T.Float32BufferAttribute(Array.from({length:7200},(_,i)=>rnd()*[60,54,48][i%3]-[30,27,36][i%3]),3))
  const wisps=new T.Points(flurry,new T.PointsMaterial({map:soft,size:.103,color:0xd0e9ff,transparent:true,opacity:.63,depthWrite:false}))
  const drift={value:0}
  wisps.material.onBeforeCompile=shader=>{
    shader.uniforms.drift=drift
    shader.vertexShader='uniform float drift;\n'+shader.vertexShader.replace('#include <begin_vertex>',`
      vec3 bounds=vec3(60.,54.,48.);
      vec3 relative=position-modelMatrix[3].xyz-vec3(0.,drift,0.);
      vec3 transformed=mod(relative+bounds*.5,bounds)-bounds*.5;`)
  }
  scene.add(wisps)
  // A clear coat over the pigment turns the plain spheres into enamel and glass.
  const glaze=(color:number,metalness:number,roughness:number)=>
    new T.MeshPhysicalMaterial({color,metalness,roughness,clearcoat:.8,clearcoatRoughness:.12})
  const enamel=glaze(0xff9c13,.71,.19)
  enamel.emissive.set(0xad4100)
  const shell=new T.SphereGeometry(radius,64,48)
  // Pigment follows the sphere; reflections remain in world space.
  const n=shell.attributes.normal
  const tint=new T.BufferAttribute(new Float32Array(n.count*3),3)
  for(let i=0;i<n.count;i++){
    const x=n.getX(i),y=n.getY(i),z=n.getZ(i)
    const swirl=Math.sin(5*y+2*x+1.6*Math.sin(4*x+3*z))*.16+.07*Math.sin(9*z-4*x)
    tint.setXYZ(i,1+swirl*.55,1+swirl,1+swirl*.8)
  }
  shell.setAttribute('color',tint)
  const crystal=glaze(0x29caff,.63,.16)
  crystal.emissive.set(0x004684)
  for(const surface of [enamel,crystal]){
    surface.vertexColors=true
    surface.onBeforeCompile=shader=>{
      shader.fragmentShader=shader.fragmentShader.replace('#include <emissivemap_fragment>','totalEmissiveRadiance *= vColor.rgb;')
    }
  }
  const ball=new T.Mesh(shell,enamel),blue=new T.Mesh(shell,crystal)
  const ruby=new T.Mesh(shell,glaze(0xf01426,.53,.19))
  ruby.material.emissive.set(0xad0314)
  ruby.material.vertexColors=true
  const mint=new T.Mesh(shell,glaze(0x16ffb3,.54,.16))
  mint.material.emissive.set(0x008c63)
  // The glow follows the pigment too, otherwise the flat emission hides the
  // swirl and the rolling of the mint sphere reads as a plain translation.
  mint.material.vertexColors=true
  mint.material.onBeforeCompile=shader=>{
    shader.fragmentShader=shader.fragmentShader.replace('#include <emissivemap_fragment>','totalEmissiveRadiance *= vColor.rgb;')
  }
  mint.castShadow=true
  const mintGlow=glow(mint,0,0,0,3.45,0x39ffaa)
  mintGlow.material.opacity=.8
  scene.add(ruby,mint)
  const rubyGlow=glow(scene,0,0,0,3.7,0xff2447)
  rubyGlow.material.opacity=.94
  ball.castShadow=blue.castShadow=ruby.castShadow=true
  scene.add(ball,blue)
  const blueGlow=glow(scene,0,0,0,2.7,0x41dfff)
  blueGlow.material.opacity=.6
  const aura=glow(scene,0,0,0,3)
  aura.material.opacity=.64
  const light=new T.PointLight(0xff8414,4,4)
  scene.add(light)
  const shade=new T.Mesh(new T.PlaneGeometry(1.65,.92),new T.MeshBasicMaterial({map:soft,transparent:true,color:0x1a1430,depthWrite:false}))
  shade.rotation.order='ZXY';shade.rotation.x=-Math.PI/2;scene.add(shade)
  // Sample from the impact clock so replay and skipped frames give the same spray.
  const grains=new T.InstancedMesh(new T.IcosahedronGeometry(1),new T.MeshBasicMaterial({color:0xeaf8ff,toneMapped:false}),96)
  grains.frustumCulled=false
  scene.add(grains)
  const matrix=new T.Matrix4()
  const sprays=drums.map(({hit,tilt})=>{
    const c=Math.cos(tilt),s=Math.sin(tilt)
    const strength=(hit.vx*s-hit.vy*c)/10
    const particles=Array.from({length:grains.count},()=>{
      const angle=rnd()*Math.PI*2, r=.12+rnd()*.38
      const v=(1+rnd()*2.1)*strength, up=(1.3+rnd()*2.25)*strength
      return {dx:Math.cos(angle),dz:Math.sin(angle),r,v,up,size:.009+.024*rnd()**2}
    })
    return {hit,c,s,particles}
  })
  function spray(t:number){
    grains.count=0
    for(const {hit,c,s,particles} of sprays){
      const dt=t-hit.time
      if(dt<=0 || dt>1) continue
      for(const p of particles){
        const h=p.up*dt-.5*g*c*dt*dt
        if(h<=0) continue
        const r=p.r+p.v*dt, x=p.dx*r-.5*g*s*dt*dt
        const k=p.size*Math.min(1,h*10,Math.max(0,(.65-dt)*5))
        if(k<=0) continue
        matrix.makeScale(k,k,k).setPosition(hit.x+c*x+s*(radius-h),hit.y+s*x+c*(h-radius),p.dz*r)
        grains.setMatrixAt(grains.count++,matrix)
      }
    }
    grains.visible=grains.count>0
    if(grains.visible) grains.instanceMatrix.needsUpdate=true
  }
  function illuminate(t:number,subject:T.Vector3){
    moon.target.position.copy(subject)
    moon.position.copy(subject)
    moon.position.x+=10
    moon.position.y+=7
    moon.position.z-=16
    sky.material.uniforms.time.value=t
    windowGlow.color.copy(windowBase).multiplyScalar(.8+.2*Math.sin(t*1.3)+.06*Math.sin(t*5.1))
    imprint(t,ball.position.x)
    animateClock(t)
    animateTree(t)
    ride.animate(t)
    animateStruck(t)
    const run=Math.max(0,Math.min(1,(t-49)*2))
    mintGlow.material.opacity=.8+run*.45
    mint.material.emissiveIntensity=1+run*.9
    wisps.visible=t>48
    if(wisps.visible){
      wisps.position.copy(subject)
      drift.value=(t-48)*.58
      wisps.material.opacity=.64*T.MathUtils.smoothstep(t,48,50)
    }
    animateCars(t)
    sled.position.x=sledX(t)
    for(let i=0;i<lamps.length;i++){
      const dx=sled.position.x-lamps[i].position.x
      lamps[i].material.opacity=Math.exp(-.4*dx*dx)
    }
    const flash=Math.exp(-55*(t-wreath.time)**2)
    for(const spark of sparks)spark.material.opacity=.13+flash
    const {angle,offset}=tray(t)
    plunger.rotation.x=angle
    plunger.position.set(0,offset*Math.cos(angle),offset*Math.sin(angle))
    coilPiston.position.set(0,-.96,-.62*Math.sin(angle))
    coilPiston.scale.y=.96+(offset-radius-.13)*Math.cos(angle)
    for(const pulse of pulses)pulse(t)
    for(const pulse of padsFlash)pulse(t)
  }
  return {illuminate,scene,sky,ball,blue,blueGlow,ruby,rubyGlow,mint,light,aura,shade,spray,soft,hemi,sun,key,moon,strikers:ride.groups,environment:scene.environment}
}

