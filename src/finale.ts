import * as T from 'three'
import {g,radius,mintAt,end,mintSpin} from './physics'
import {netMap} from './textures'

// The final downbeat is followed by almost four seconds of natural decay.
export const coda=end, impact=125.508, burst=127.654
const speed=g*1.612, frequency=6.25345885625
export const releaseNet=impact+(Math.PI+2*Math.atan(g/(speed*frequency)))/frequency
export function altitude(t:number){
  const dt=t-impact
  if(dt<0)return -speed*dt-g*dt*dt/2
  if(t<releaseNet)return -speed*Math.sin(frequency*dt)/frequency-g*(1-Math.cos(frequency*dt))/frequency**2
  const up=t-releaseNet
  return speed*up-g*up*up/2
}
const smooth=T.MathUtils.smoothstep
const tau=Math.PI*2
const roofY=-7.5
// Between 125.4 and 126.2 the last two strikers are outside the frame.
export const strikeClear=125.9

function greeting(name:string){
  const canvas=document.createElement('canvas')
  canvas.width=2048;canvas.height=480
  const ctx=canvas.getContext('2d')!
  ctx.textAlign='center'
  ctx.shadowColor='#ff9e35';ctx.shadowBlur=24
  ctx.font='italic 204px Georgia, serif'
  const gold=ctx.createLinearGradient(0,166,0,376)
  gold.addColorStop(0,'#fffde6');gold.addColorStop(.65,'#ffe9a4');gold.addColorStop(1,'#ffbb61')
  ctx.fillStyle=gold
  ctx.fillText('Merry Christmas',1024,name?374:268,1940)
  const map=new T.CanvasTexture(canvas)
  map.colorSpace=T.SRGBColorSpace
  const text=new T.Sprite(new T.SpriteMaterial({map,depthTest:false,depthWrite:false,toneMapped:false,fog:false}))
  text.renderOrder=100
  return text
}

// The keep stands in the route scene, exactly where the ball arrives at the coda.
// The route camera simply carries on into the wide reveal, so there is no cut and
// nothing to dissolve: one scene, one camera, one lighting rig.
const join=mintAt(coda)
export const origin=new T.Vector3(join.x,join.y-roofY-altitude(coda),join.z)
export const pullAt=(t:number)=>smooth(t,126.35,129.26)
export function finaleView(t:number,position:T.Vector3,target:T.Vector3){
  const pull=pullAt(t),focus=origin.y+altitude(Math.min(t,burst))+roofY*(1-pull)
  position.set(origin.x+3*(1-pull),focus+3-pull*9+7*(1-smooth(t,125.72,126.96)),origin.z+9+pull*51)
  target.set(origin.x,focus-pull*8,origin.z)
}

export function finale(scene:T.Scene,camera:T.Camera,soft:T.Texture,name:string,marble:T.Mesh,
  rig:{hemi:T.HemisphereLight,sun:T.DirectionalLight,key:T.DirectionalLight,moon:T.DirectionalLight,light:T.PointLight}){
  const town=new T.Group()
  town.position.copy(origin)
  scene.add(town)
  let seed=318
  const rand=()=> (seed=seed*16807%2147483647)/2147483647
  const box=new T.BoxGeometry(),round=new T.CylinderGeometry(1,1,1,24)
  const roof=new T.ConeGeometry(1,1,12),orb=new T.SphereGeometry(1,12,8)
  const stone=new T.MeshStandardMaterial({color:0x344973})
  const slate=new T.MeshStandardMaterial({color:0x112e55})
  const snow=new T.MeshStandardMaterial({color:0xc6ddff})
  const brass=new T.MeshStandardMaterial({color:0xffb83e,metalness:.52,roughness:.3})
  const warm=new T.MeshBasicMaterial({color:0xffc26a,toneMapped:false})
  const batches=new Map<T.BufferGeometry,Map<T.Material,T.Matrix4[]>>()
  function place(geo:T.BufferGeometry,mat:T.Material,x:number,y:number,z:number,w:number,h=w,d=w,a=0){
    if(!batches.has(geo))batches.set(geo,new Map())
    const mats=batches.get(geo)!
    if(!mats.has(mat))mats.set(mat,[])
    mats.get(mat)!.push(new T.Matrix4().makeRotationY(a).scale(new T.Vector3(w,h,d)).setPosition(x,y,z))
  }
  function tower(x:number,y:number,z:number,r:number){
    const h=r*(2.2+.9*rand())
    place(round,stone,x,(y-40)/2,z,r,40+y,r)
    place(round,slate,x,y-.45,z,r*1.14,.78,r*1.14)
    place(round,snow,x,y,z,r*1.17,.24,r*1.17)
    place(roof,slate,x,y+h/2,z,r*1.23,h,r*1.23)
    place(roof,snow,x,y+h*.61,z,r*1.03,h*.89,r*1.03)
    place(orb,brass,x,y+h+.25,z,.18*r)
    place(round,brass,x,y+h+.73,z,.045,1.4,.045)
    for(let j=0;j<10;j++){
      const a=j*tau/10
      for(let l=0;l<6;l++)if(rand()>.29)
        place(box,warm,x+r*Math.sin(a),y-1.7-l*2.3,z+r*Math.cos(a),r*.19,.82,.11,a)
    }
  }
  for(let i=-3;i<=3;i++){
    const x=25*i,z=-14-rand()*22,y=-9+rand()*6+(i===0?-4:Math.abs(i)===1?3:0)
    place(box,stone,x,y-14,z,19,24,7)
    place(box,snow,x,y-1.9,z,19,.42,7.3)
    for(let j=-2;j<=2;j++)tower(x+j*4.5,y-Math.abs(j)*2+rand()*2,z+rand()*6,2.5-Math.abs(j)*.35)
    for(let j=0;j<13;j++)place(box,warm,x+j*1.3-8,y-4,z+3.52,.46,1,.1)
  }
  for(let i=0;i<190;i++){
    const x=rand()*142-71,depth=rand()*24-10,y=-18+rand()*6
    const z=Math.abs(x)<7 && Math.abs(depth)<7 ? depth-15 : depth
    place(box,slate,x,y-9,z,3.2,18,3.2)
    place(roof,snow,x,y+1.45,z,2.62,3,2.62)
    for(let j=0;j<8;j++)if(rand()>.3)place(box,warm,x+(j%2-.5)*1.4,y-1.55-Math.floor(j/2)*1.7,z+1.61,.46,.76,.08)
  }
  // A recessed trampoline on the roof of the central keep.
  place(round,stone,0,roofY-19,0,4.6,31,4.6)
  const well=new T.Mesh(new T.CylinderGeometry(4.6,4.6,3.04,48,1,true),new T.MeshStandardMaterial({color:0x344973,side:T.DoubleSide}))
  well.position.y=roofY-1.98
  well.receiveShadow=true
  town.add(well)
  for(const side of [-1,1]){
    tower(side*7.3,-6,1,1.85)
    tower(side*11,-9,-3,2.4)
  }
  for(let i=0;i<32;i++){
    const a=tau*i/32,x=4.55*Math.cos(a),z=4.55*Math.sin(a)
    place(orb,warm,x,roofY-.45,z,.085)
    for(let j=0;j<5;j++)if(i%2===0)place(box,warm,x,roofY-5-j*2,z,.42,1.15,.42,Math.PI/2-a)
  }
  for(const [geo,mats] of batches)for(const [mat,poses] of mats){
    const mesh=new T.InstancedMesh(geo,mat,poses.length)
    poses.forEach((p,i)=>mesh.setMatrixAt(i,p))
    // The moon shadow follows the ball, so the roof around the net is lit by it.
    mesh.receiveShadow=true
    town.add(mesh)
  }
  const rim=new T.Mesh(new T.TorusGeometry(4.55,.105,12,96),snow)
  rim.rotation.x=Math.PI/2;rim.position.y=roofY-radius;rim.receiveShadow=true
  // A woven trampoline: the alpha map replaces the cheap wireframe look.
  const net=new T.Mesh(new T.RingGeometry(.001,4.55,32,8),new T.MeshBasicMaterial({map:netMap(),transparent:true}))
  net.rotation.x=-Math.PI/2;net.position.y=roofY-radius
  const vertices=net.geometry.attributes.position
  town.add(rim,net)
  const flakes=new T.BufferGeometry()
  flakes.setAttribute('position',new T.Float32BufferAttribute(Array.from({length:12000},(_,i)=>rand()*[154,106,110][i%3]-[77,42,65][i%3]),3))
  // The soft sprite keeps a flake that drifts close to the lens a round dot
  // instead of a hard square.
  const snowflakes=new T.Points(flakes,new T.PointsMaterial({color:0xeef6ff,size:.13,map:soft,transparent:true,opacity:.78,depthWrite:false}))
  town.add(snowflakes)
  const sparks=fireworks(town,rand,name)
  const title=greeting(name)
  camera.add(title)
  const fogNear=new T.Color(0x091934),fogFar=new T.Color(0x142952)
  const skyNear=new T.Color(0xaacbff),skyFar=new T.Color(0x97b8ff)
  const groundNear=new T.Color(0x58294b),groundFar=new T.Color(0x593354)
  const ballNear=new T.Color(0x49ffbc),ballFar=new T.Color(0xffb04a)
  function update(t:number,aspect:number){
    const age=t-burst,pull=pullAt(t),y=altitude(Math.min(t,burst))
    town.visible=t>116
    // From the coda the ball belongs to the net, not to the route's free fall.
    if(t>=coda){
      marble.position.set(origin.x,origin.y+roofY+y,origin.z)
      marble.quaternion.fromArray(mintSpin(t))
    }
    // The sparks take the ball's place at the top of the net.
    marble.visible=age<0
    // Ease the route's own rig into the wide shot's brighter air.
    const fog=scene.fog as T.FogExp2
    fog.color.lerpColors(fogNear,fogFar,pull)
    fog.density=.033+(.009-.033)*pull
    scene.environmentIntensity=.34*(1-pull)
    rig.hemi.color.lerpColors(skyNear,skyFar,pull)
    rig.hemi.groundColor.lerpColors(groundNear,groundFar,pull)
    rig.hemi.intensity=.38+(1.04-.38)*pull
    rig.sun.intensity=1.1*(1-pull)
    rig.key.intensity=1.15*(1-pull)
    rig.moon.intensity=4.15+(2.1-4.15)*pull
    if(t>=coda){
      if(age<0){
        rig.light.color.lerpColors(ballNear,ballFar,pull)
        rig.light.intensity=.85+(12-.85)*pull
        rig.light.distance=4+(68-4)*pull
      }else{
        rig.light.color.copy(ballFar)
        rig.light.intensity=3800*Math.exp(-age*4)
        rig.light.distance=68
      }
    }
    const sag=Math.min(0,y)
    for(let i=0;i<vertices.count;i++){
      const r=Math.hypot(vertices.getX(i),vertices.getY(i))
      vertices.setZ(i,sag*(1-(Math.hypot(r,.52)-.52)/(Math.hypot(4.55,.52)-.52)))
    }
    vertices.needsUpdate=true
    net.material.opacity=1-.87*pull
    snowflakes.position.y=-1.08*(t-coda)
    const width=Math.min(.98,.8*aspect)
    sparks(age,width)
    title.position.set(0,.088,-1);title.scale.set(width,width*480/2048,1)
    title.material.opacity=name?smooth(age,2.28,3.12):smooth(age,1.07,1.96)
  }
  return {town,update}
}

// Sample the filled glyphs once. Each live spark gets a destination in the camera plane.
function glyphs(name:string){
  const canvas=document.createElement('canvas')
  canvas.width=1024;canvas.height=168
  const ctx=canvas.getContext('2d')!
  ctx.font='bold 128px Georgia, "Microsoft YaHei", sans-serif'
  ctx.textAlign='center'
  ctx.textBaseline='middle'
  const scale=Math.min(1,990/ctx.measureText(name).width)
  ctx.translate(512,84)
  ctx.scale(scale,Math.max(.49,scale))
  ctx.fillText(name,0,0)
  const pixels=ctx.getImageData(0,0,1024,168).data
  const points:number[]=[]
  for(let y=0;y<168;y+=2)for(let x=0;x<1024;x+=2){
    if(pixels[4*(y*1024+x)+3]>92)points.push((x-512)/1024,(84-y)/1024)
  }
  return points
}
function fireworks(scene:T.Object3D,rand:()=>number,name:string){
  const targets=glyphs(name),letters:number[]=[]
  const count=targets.length/2
  const positions:number[]=[],velocities:number[]=[],colors:number[]=[],timing:number[]=[]
  const events=[
    [0,0,roofY+altitude(burst),0,0xffc44f],
    [.63,-14,12,-8,0xff5267],[.93,16,16,-10,0x70ffe7],
    [1.36,-29,20,-5,0xffca60],[1.63,32,10,-5,0xff97c4],
    [1.94,8,24,-13,0xffd076],[2.19,-17,24,-8,0x8ddbff],
    [2.43,23,21,-3,0xffaa46],[2.64,-34,11,-4,0xff455c],
    [2.91,-10,18,-12,0xffcd64],[3.12,31,14,2,0x7affdc],
    [3.35,4,24,-12,0xff8fb6],[3.47,-34,6,-4,0xffd566]
  ]
  const perBurst=155,taps=16,lifetime=2.2
  for(const [delay,x,y,z,tint] of events){
    const color=new T.Color(tint)
    for(let j=0;j<perBurst;j++){
      const a=tau*rand(),h=2*rand()-1,v=(delay?13:8)*(.48+.62*rand())
      const r=v*Math.sqrt(1-h*h),life=lifetime-.94+.94*rand(),white=rand()*.25
      for(let k=0;k<taps;k++){
        const index=positions.length/3
        const i=count?Math.floor(((index*.61803398875)%1)*count):0
        letters.push(targets[2*i]||0,targets[2*i+1]||0,index<Math.min(4*perBurst*taps,count*3)?1:0)
        positions.push(x,y,z)
        velocities.push(r*Math.cos(a),h*v,r*Math.sin(a))
        colors.push(color.r+white,color.g+white,color.b+white)
        timing.push(delay,life,k/taps)
      }
    }
  }
  const geo=new T.BufferGeometry()
  for(const [key,data] of Object.entries({position:positions,velocity:velocities,timing,color:colors,letter:letters}))
    geo.setAttribute(key,new T.Float32BufferAttribute(data,3))
  const uniforms={age:{value:0},height:{value:0},span:{value:0},density:{value:count/(4*perBurst*taps)}}
  const particles=new T.Points(geo,new T.ShaderMaterial({
    uniforms,transparent:true,depthWrite:false,blending:T.AdditiveBlending,
    vertexShader:`
      attribute vec3 velocity,timing,color,letter;
      uniform float age,height,span,density;
      varying vec3 tint;
      void main(){
        float dt=age-timing.x, tail=timing.z;
        float t=max(0.,dt-.32*tail);
        vec3 p=position+velocity*(1.-exp(-.85*t))/.85;
        p.y-=3.5*t*t;
        vec4 mv=modelViewMatrix*vec4(p,1.);
        gl_Position=projectionMatrix*mv;
        vec2 ndc=gl_Position.xy/gl_Position.w;
        float clearTitle=smoothstep(1.05,1.95,age)*(1.-smoothstep(.5,.76,abs(ndc.x)))*(1.-smoothstep(.14,.34,abs(ndc.y-.2)));
        gl_PointSize=clamp(height*.44/(-mv.z),2.,26.)*(1.-tail*.45);
        tint=color*(1.-smoothstep(timing.y*.45,timing.y,dt))*step(.32*tail,dt)
          *(.8+.2*cos(velocity.y*30.+dt*20.))*(1.-tail)*(tail==0.?2.4:.74)*(1.-.93*clearTitle);
        if(letter.z>.5 && age>.98){
          float gather=smoothstep(.98+tail*.22,2.14+tail*.12,age);
          vec2 dest=vec2(0.,.192)+letter.xy*span*.78;
          vec2 screen=dest*vec2(projectionMatrix[0][0],projectionMatrix[1][1]);
          gl_Position.xy=mix(gl_Position.xy,screen*gl_Position.w,gather);
          float hue=letter.x*6.3+age*.18;
          vec3 rainbow=.52+.48*cos(hue+vec3(.0,4.19,2.09));
          float shine=.85+.15*cos(age*9.+velocity.x*18.);
          float size=max(2.,height*span*.0078);
          gl_PointSize=mix(gl_PointSize,size,gather);
          tint=mix(tint,shine*(.085+rainbow)*min(1.65,max(.34,density))*min(1.,height*span/500.),gather);
        }
      }`,
    fragmentShader:`varying vec3 tint;
      void main(){
        vec2 d=gl_PointCoord-.5;
        gl_FragColor=vec4(tint,exp(-19.*dot(d,d)));
      }`
  }))
  particles.frustumCulled=false
  scene.add(particles)
  return (age:number,width:number)=>{
    uniforms.span.value=width
    uniforms.age.value=age
    uniforms.height.value=innerHeight*Math.min(1.5,devicePixelRatio)
    // Events are stored chronologically; omit future and fully faded trails.
    let first=0,last=0
    while(!count && first<events.length && events[first][0]+lifetime<age)first++
    while(last<events.length && events[last][0]<=age)last++
    geo.setDrawRange(first*perBurst*taps,(last-first)*perBurst*taps)
    particles.visible=last>first
  }
}
