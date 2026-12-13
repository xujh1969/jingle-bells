import * as T from 'three'
import {strikers,radius} from './physics'

// The second verse lands on one striker after another, and the plain drum starts
// to look the same every time. These are the variations: three drums throw a
// pair of small fireworks, and three others are replaced outright by a prop
// that does the same job to the ball in a different way. None of them touches
// the trajectory; every pose is a function of the time since the impact.

export type Extra={group:T.Group,update:(dt:number,time:number)=>void}

const FIREWORKS=new Set([13,19,23]),BAT=new Set([20]),SEESAW=new Set([11]),GLOVE=new Set([16])
const up=new T.Vector3(0,1,0)

// The fireworks are thrown by a drum that stays; the props take its place.
export function replacesDrum(index:number){
  return BAT.has(index)||SEESAW.has(index)||GLOVE.has(index)
}

// Where the ball touches the face, and the directions that frame the shot.
function frame(index:number){
  const {hit,nx,ny,nz}=strikers[index]
  const n=new T.Vector3(nx,ny,nz)
  const contact=new T.Vector3(hit.x-radius*nx,hit.y-radius*ny,hit.z-radius*nz)
  // Across the screen, so both sides of a symmetric prop stay in view.
  const along=new T.Vector3(1,0,0).addScaledVector(n,-nx).normalize()
  const across=new T.Vector3().crossVectors(along,n).normalize()
  return {n,contact,along,across}
}

// Two fountains of sparks off the rim of the drum, thrown up and outwards.
function firework(scene:T.Scene,soft:T.Texture,index:number):Extra{
  const {n,contact,along,across}=frame(index)
  const perBeam=100,count=perBeam*2
  const pos=new Float32Array(count*3),col=new Float32Array(count*3)
  const geo=new T.BufferGeometry()
  geo.setAttribute('position',new T.BufferAttribute(pos,3))
  geo.setAttribute('color',new T.BufferAttribute(col,3))
  const points=new T.Points(geo,new T.PointsMaterial({map:soft,size:.9,vertexColors:true,transparent:true,
    blending:T.AdditiveBlending,depthWrite:false}))
  // The sparks move, so the stale bounds must not cull them.
  points.frustumCulled=false
  const group=new T.Group()
  group.add(points)
  const muzzle=[-1,1].map(side=>{
    const sprite=new T.Sprite(new T.SpriteMaterial({map:soft,blending:T.AdditiveBlending,color:0xfff0c4,depthWrite:false}))
    sprite.position.copy(contact).addScaledVector(along,side*.88)
    sprite.scale.setScalar(3.4)
    group.add(sprite)
    return sprite
  })
  scene.add(group)
  let s=index*97+13
  const rnd=()=>(s=s*16807%2147483647)/2147483647
  const tilt=.74
  const sparks=Array.from({length:count},(_,i)=>{
    const side=i<perBeam?-1:1
    const dir=along.clone().multiplyScalar(side*Math.sin(tilt)+(rnd()-.5)*.4)
      .addScaledVector(n,Math.cos(tilt)+(rnd()-.5)*.3)
      .addScaledVector(across,(rnd()-.5)*.44).normalize()
    return {origin:contact.clone().addScaledVector(along,side*.88),dir,speed:5+rnd()*6.5,delay:rnd()*.5,life:.7+rnd()*.55}
  })
  const tint=new T.Color(new Map([[13,0xffd27a],[19,0xff8fb8],[23,0x9be8ff]]).get(index)??0xffd27a)
  return {group,update(dt){
    group.visible=dt>=0&&dt<1.9
    if(!group.visible)return
    for(const sprite of muzzle){
      sprite.visible=dt<.3
      sprite.material.opacity=Math.exp(-9*dt)
    }
    for(let i=0;i<count;i++){
      const p=sparks[i],age=dt-p.delay,j=i*3
      if(age<0||age>p.life){pos[j+1]=-9999;col[j]=col[j+1]=col[j+2]=0;continue}
      const k=age/p.life,fade=Math.pow(1-k,1.3)
      pos[j]=p.origin.x+p.dir.x*p.speed*age
      pos[j+1]=p.origin.y+p.dir.y*p.speed*age-3.4*age*age
      pos[j+2]=p.origin.z+p.dir.z*p.speed*age
      col[j]=tint.r*fade;col[j+1]=tint.g*fade;col[j+2]=tint.b*fade
    }
    geo.attributes.position.needsUpdate=true;geo.attributes.color.needsUpdate=true
  }}
}

// A wooden bat on a pivot. It sweeps through the contact point at the moment of
// impact, moving the way the ball leaves, and is at rest either side of the swing.
function bat(scene:T.Scene,index:number):Extra{
  const {n,contact,along,across}=frame(index)
  const {out}=strikers[index]
  const L=2.3,thick=.36
  const pivot=contact.clone().addScaledVector(n,-thick).addScaledVector(along,-L)
  // The face has to be moving at least as fast as the ball leaves it.
  const leave=n.x*out.vx+n.y*out.vy+n.z*out.vz
  const omega=Math.max(3.5,leave)/L
  const group=new T.Group()
  scene.add(group)
  const wood=new T.MeshStandardMaterial({color:0xc48a47,roughness:.62,metalness:.04})
  const dark=new T.MeshStandardMaterial({color:0x102947,metalness:.38})
  const brass=new T.MeshStandardMaterial({color:0xffbf51,metalness:.8,roughness:.26})
  const swing=new T.Group()
  swing.position.copy(pivot);group.add(swing)
  const body=new T.Mesh(new T.CylinderGeometry(.44,.2,L+.6,24),wood)
  body.position.y=(L+.6)/2;swing.add(body)
  const grip=new T.Mesh(new T.CylinderGeometry(.27,.25,.72,16),dark)
  grip.position.y=.36;swing.add(grip)
  const axle=new T.Mesh(new T.CylinderGeometry(.2,.2,1.5,16),brass)
  axle.position.copy(pivot);axle.quaternion.setFromUnitVectors(up,across);group.add(axle)
  const post=new T.Mesh(new T.CylinderGeometry(.17,.24,2.4,12),dark)
  post.position.copy(pivot);post.position.y-=1.2;group.add(post)
  const base=new T.Mesh(new T.CylinderGeometry(.74,.86,.2,24),brass)
  base.position.copy(pivot);base.position.y-=2.4;group.add(base)
  const rest=new T.Quaternion().setFromUnitVectors(up,along)
  const lead=.3,tail=.45
  const angle=(dt:number)=>dt<-lead?-omega*lead-omega*tail*(1-Math.exp((dt+lead)/tail))
    :dt>lead?omega*lead+omega*tail*(1-Math.exp(-(dt-lead)/tail)):omega*dt
  return {group,update(dt){
    group.visible=Math.abs(dt)<3.4
    if(!group.visible)return
    swing.quaternion.setFromAxisAngle(across,angle(dt)).multiply(rest)
  }}
}

// A seesaw. The ball lands on the raised end, the plank tips, and the far end
// throws a snowball up into the air.
function seesaw(scene:T.Scene,soft:T.Texture,index:number):Extra{
  const {n,contact,along,across}=frame(index)
  const half=2.6
  const fulcrum=contact.clone().addScaledVector(along,-half).addScaledVector(n,-.34)
  const group=new T.Group()
  scene.add(group)
  const plank=new T.MeshStandardMaterial({color:0x8a4a2a,roughness:.7})
  const dark=new T.MeshStandardMaterial({color:0x102947,metalness:.38})
  const brass=new T.MeshStandardMaterial({color:0xffbf51,metalness:.8,roughness:.26})
  const basis=new T.Matrix4().makeBasis(along,n,across)
  const tilt=new T.Group()
  tilt.position.copy(fulcrum)
  group.add(tilt)
  const board=new T.Mesh(new T.BoxGeometry(half*2,.2,1.5),plank)
  board.position.y=.24;tilt.add(board)
  for(const s of [-1,1]){
    const pad=new T.Mesh(new T.BoxGeometry(.5,.1,1.2),brass)
    pad.position.set(s*(half-.3),.37,0);tilt.add(pad)
  }
  const stand=new T.Mesh(new T.CylinderGeometry(.16,.16,.9,16),dark)
  stand.position.copy(fulcrum).addScaledVector(n,-.12);group.add(stand)
  const foot=new T.Mesh(new T.CylinderGeometry(.8,.9,.22,24),dark)
  foot.position.copy(fulcrum).addScaledVector(n,-.62);group.add(foot)
  const ball=new T.Mesh(new T.SphereGeometry(.44,20,14),new T.MeshStandardMaterial({color:0xeef6ff,roughness:.9}))
  group.add(ball)
  const puff=new T.Sprite(new T.SpriteMaterial({map:soft,blending:T.AdditiveBlending,color:0xdff3ff,depthWrite:false}))
  puff.scale.setScalar(3.2);group.add(puff)
  const lift=.42
  // Raised at the ball's end until the impact, level at it, then tipped and ringing.
  const angle=(dt:number)=>dt<0?lift*(1-Math.exp(dt/.25)):-lift*Math.sin(9*dt)*Math.exp(-2*dt)
  // The far end, level, which is where the snowball leaves from.
  const launch=fulcrum.clone().addScaledVector(along,-(half-.3)).addScaledVector(n,.82)
  const throwSpeed=n.clone().multiplyScalar(8.6).addScaledVector(along,-1.4)
  const q=new T.Quaternion()
  return {group,update(dt){
    group.visible=dt>-3.4&&dt<3.2
    if(!group.visible)return
    tilt.quaternion.setFromRotationMatrix(basis)
    tilt.rotateZ(angle(dt))
    if(dt<0){
      ball.position.copy(launch).sub(fulcrum).applyQuaternion(tilt.quaternion).add(fulcrum)
      ball.scale.setScalar(1)
      puff.visible=false
    }else{
      ball.position.copy(launch).addScaledVector(throwSpeed,dt).addScaledVector(up,-4.905*dt*dt)
      ball.scale.setScalar(Math.max(0,1-Math.max(0,dt-1.2)/.6))
      puff.visible=dt<.5
      puff.position.copy(launch)
      puff.material.opacity=.8*Math.exp(-6*dt)
    }
  }}
}

// A boxing glove on a spring. It sits below the ball, punches up to meet it and
// snaps back.
function glove(scene:T.Scene,soft:T.Texture,index:number):Extra{
  const {n,contact}=frame(index)
  const group=new T.Group()
  scene.add(group)
  const rig=new T.Group()
  rig.position.copy(contact)
  rig.quaternion.setFromUnitVectors(up,n)
  group.add(rig)
  const red=new T.MeshStandardMaterial({color:0xc21f3a,roughness:.42,metalness:.1})
  const white=new T.MeshStandardMaterial({color:0xfff4e2,roughness:.5})
  const dark=new T.MeshStandardMaterial({color:0x102947,metalness:.38})
  const fist=new T.Group();rig.add(fist)
  const gloveMesh=new T.Mesh(new T.SphereGeometry(.66,24,18),red)
  gloveMesh.scale.set(1,.86,1);fist.add(gloveMesh)
  const thumb=new T.Mesh(new T.SphereGeometry(.3,16,12),red)
  thumb.position.set(.5,-.1,.34);fist.add(thumb)
  const cuff=new T.Mesh(new T.CylinderGeometry(.46,.5,.5,20),white)
  cuff.position.y=-.72;fist.add(cuff)
  const coilPoints=Array.from({length:160},(_,i)=>{
    const a=i/159*Math.PI*2*9
    return new T.Vector3(.34*Math.cos(a),-i/159,.34*Math.sin(a))
  })
  const coil=new T.Mesh(new T.TubeGeometry(new T.CatmullRomCurve3(coilPoints),220,.07,8),dark)
  rig.add(coil)
  const post=new T.Mesh(new T.CylinderGeometry(.2,.24,1.1,12),dark)
  post.position.y=-2.1;rig.add(post)
  const foot=new T.Mesh(new T.CylinderGeometry(.8,.9,.22,24),dark)
  foot.position.y=-2.7;rig.add(foot)
  const flash=new T.Sprite(new T.SpriteMaterial({map:soft,blending:T.AdditiveBlending,color:0xffc157,depthWrite:false}))
  flash.scale.setScalar(4.4);rig.add(flash)
  const rest=-.9
  // Below the ball until the impact, a punch through it, then back down.
  const reach=(dt:number)=>dt<0?rest*(1-Math.exp(dt/.14)):rest*(1-Math.exp(-dt/.3))+.45*Math.exp(-5*dt)*Math.sin(11*dt)
  return {group,update(dt){
    group.visible=Math.abs(dt)<3.4
    if(!group.visible)return
    const y=reach(dt)
    fist.position.y=y-.57
    // The coil runs from the cuff down to the foot.
    coil.position.y=y-1.29
    coil.scale.y=Math.max(.2,y+1.3)
    flash.visible=dt>=0&&dt<.4
    if(flash.visible){flash.material.opacity=Math.exp(-9*dt);flash.position.y=y}
  }}
}

export function extraFor(scene:T.Scene,soft:T.Texture,index:number):Extra|null{
  if(FIREWORKS.has(index))return firework(scene,soft,index)
  if(BAT.has(index))return bat(scene,index)
  if(SEESAW.has(index))return seesaw(scene,soft,index)
  if(GLOVE.has(index))return glove(scene,soft,index)
  return null
}
