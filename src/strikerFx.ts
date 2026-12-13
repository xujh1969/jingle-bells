import * as T from 'three'
import {strikers,radius} from './physics'
import {strikeClear} from './finale'

// The second verse lands on one striker after another, and the plain drum starts
// to look the same every time. These are the variations: three drums throw a
// pair of small fireworks, and six others are replaced outright by a prop that
// does the same job to the ball in a different way. None of them touches the
// trajectory; every pose is a function of the time since the impact.

export type Extra={group:T.Group,update:(dt:number,time:number)=>void}

const FIREWORKS=new Set([13,19,23]),BAT=new Set([20]),SEESAW=new Set([11]),GLOVE=new Set([16])
const SLING=new Set([12]),CANNON=new Set([18]),MILL=new Set([24])
const up=new T.Vector3(0,1,0)

// The fireworks are thrown by a drum that stays; the props take its place.
export function replacesDrum(index:number){
  return BAT.has(index)||SEESAW.has(index)||GLOVE.has(index)||SLING.has(index)||CANNON.has(index)||MILL.has(index)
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
  // The striking end is a rounded knob rather than a flat cut.
  const knob=new T.Mesh(new T.SphereGeometry(.44,24,16),wood)
  knob.position.y=L+.6;swing.add(knob)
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

// A strut of fixed radius, stretched between two points every frame.
const unit=new T.CylinderGeometry(1,1,1,12)
function strut(parent:T.Object3D,mat:T.Material,r:number){
  const mesh=new T.Mesh(unit,mat)
  mesh.userData.r=r
  parent.add(mesh)
  return mesh
}
const reach=new T.Vector3()
function span(mesh:T.Mesh,a:T.Vector3,b:T.Vector3){
  reach.subVectors(b,a)
  const length=reach.length()
  mesh.position.copy(a).addScaledVector(reach,.5)
  mesh.scale.set(mesh.userData.r,length,mesh.userData.r)
  mesh.quaternion.setFromUnitVectors(up,reach.normalize())
}

// A snow cannon. The ball drops into the mouth of the barrel, and the charge
// throws it back out with a flash at the muzzle, a column of smoke and a spray
// of snow. The barrel kicks down into its carriage and settles.
function cannon(scene:T.Scene,soft:T.Texture,index:number):Extra{
  const {n,contact}=frame(index)
  const group=new T.Group()
  scene.add(group)
  const rig=new T.Group()
  rig.position.copy(contact)
  rig.quaternion.setFromUnitVectors(up,n)
  group.add(rig)
  const body=new T.MeshStandardMaterial({color:0x08796f,metalness:.48,roughness:.34})
  const dark=new T.MeshStandardMaterial({color:0x102947,metalness:.38})
  const brass=new T.MeshStandardMaterial({color:0xffbf51,metalness:.8,roughness:.26})
  const ivory=new T.MeshStandardMaterial({color:0xffeed1,roughness:.36})
  // The mouth stands a little above the point the ball touches, so the ball is
  // seen dropping into the bore rather than sitting on a lid.
  const lip=.3,length=2.2,top=1.2,foot=.98
  const girth=(y:number)=>top-(top-foot)*(lip-y)/length
  const tube=new T.Group()
  rig.add(tube)
  const shell=new T.Mesh(new T.CylinderGeometry(top,foot,length,40,1,true),body)
  shell.position.y=lip-length/2;tube.add(shell)
  const liner=new T.Mesh(new T.CylinderGeometry(1.05,.86,length,40,1,true),
    new T.MeshStandardMaterial({color:0x06101f,roughness:.95,side:T.BackSide}))
  liner.position.y=shell.position.y;tube.add(liner)
  const rim=new T.Mesh(new T.TorusGeometry(1.125,.115,12,48),brass)
  rim.rotation.x=Math.PI/2;rim.position.y=lip;tube.add(rim)
  const floor=new T.Mesh(new T.CircleGeometry(1.02,32),new T.MeshBasicMaterial({color:0x040a14}))
  floor.rotation.x=-Math.PI/2;floor.position.y=-.62;tube.add(floor)
  const heel=new T.Mesh(new T.CircleGeometry(foot,32),dark)
  heel.rotation.x=Math.PI/2;heel.position.y=lip-length;tube.add(heel)
  for(const [y,mat] of [[-.5,ivory],[-1.45,brass]] as [number,T.Material][]){
    const band=new T.Mesh(new T.TorusGeometry(girth(y)+.02,.075,10,44),mat)
    band.rotation.x=Math.PI/2;band.position.y=y;tube.add(band)
  }
  const breech=new T.Mesh(new T.SphereGeometry(.6,24,16),dark)
  breech.position.y=lip-length-.05;tube.add(breech)
  const knob=new T.Mesh(new T.SphereGeometry(.2,16,12),brass)
  knob.position.y=lip-length-.77;tube.add(knob)
  // The carriage stays put while the barrel recoils into it.
  const bed=new T.Mesh(new T.BoxGeometry(2.9,.42,1.9),dark)
  bed.position.y=-3.62;rig.add(bed)
  for(const side of [-1,1]){
    const cheek=new T.Mesh(new T.BoxGeometry(.44,2.6,.14),dark)
    cheek.position.set(0,-2.35,side*1.26);rig.add(cheek)
    for(const end of [-1,1]){
      const wheel=new T.Mesh(new T.CylinderGeometry(.5,.5,.26,24),brass)
      wheel.rotation.x=Math.PI/2
      wheel.position.set(end*1.05,-3.62,side*1.08);rig.add(wheel)
    }
  }
  const trunnion=new T.Mesh(new T.CylinderGeometry(.15,.15,2.75,16),brass)
  trunnion.rotation.x=Math.PI/2;trunnion.position.y=-1.05;rig.add(trunnion)
  const flash=new T.Sprite(new T.SpriteMaterial({map:soft,blending:T.AdditiveBlending,color:0xffc46b,depthWrite:false}))
  flash.scale.setScalar(8);flash.position.y=lip+.2;rig.add(flash)
  const core=new T.Sprite(new T.SpriteMaterial({map:soft,blending:T.AdditiveBlending,color:0xffffff,depthWrite:false}))
  core.scale.setScalar(3.6);core.position.y=lip+.1;rig.add(core)
  const puffs=Array.from({length:18},(_,i)=>{
    const sprite=new T.Sprite(new T.SpriteMaterial({map:soft,transparent:true,depthWrite:false,color:0xeaf3ff,opacity:0}))
    rig.add(sprite)
    const a=i*2.39996,r=.22+.34*((i*7)%5)/5
    return {sprite,x:Math.cos(a)*r,z:Math.sin(a)*r,speed:2.2+((i*13)%7)*.55,delay:((i*5)%9)*.028,life:1.5+((i*3)%5)*.16}
  })
  const count=64,pos=new Float32Array(count*3),col=new Float32Array(count*3)
  const geo=new T.BufferGeometry()
  geo.setAttribute('position',new T.BufferAttribute(pos,3))
  geo.setAttribute('color',new T.BufferAttribute(col,3))
  const spray=new T.Points(geo,new T.PointsMaterial({map:soft,size:.5,vertexColors:true,transparent:true,
    blending:T.AdditiveBlending,depthWrite:false}))
  spray.frustumCulled=false
  rig.add(spray)
  const flakes=Array.from({length:count},(_,i)=>{
    const a=i*2.39996,tilt=.1+.5*((i*7)%11)/11
    return {x:Math.cos(a)*Math.sin(tilt),y:Math.cos(tilt),z:Math.sin(a)*Math.sin(tilt),
      speed:6+((i*13)%9)*.9,delay:((i*5)%7)*.012,life:.55+((i*3)%6)*.09}
  })
  return {group,update(dt){
    group.visible=dt>-4.2&&dt<4.6
    if(!group.visible)return
    // The kick is over in a few hundredths of a second and then bleeds away.
    tube.position.y=dt<0?0:-.62*(dt/.07)*Math.exp(1-dt/.07)
    flash.visible=dt>=0&&dt<.45
    if(flash.visible)flash.material.opacity=Math.exp(-8*dt)
    core.visible=dt>=0&&dt<.25
    if(core.visible)core.material.opacity=Math.exp(-14*dt)
    for(const p of puffs){
      const age=dt-p.delay
      p.sprite.visible=age>0&&age<p.life
      if(!p.sprite.visible)continue
      const k=age/p.life
      p.sprite.position.set(p.x*(1+2.2*k),lip+.2+p.speed*age*(1-.28*k),p.z*(1+2.2*k))
      p.sprite.scale.setScalar(1.7+4.6*k)
      p.sprite.material.opacity=.5*Math.min(1,age/.07)*Math.pow(1-k,1.6)
    }
    for(let i=0;i<count;i++){
      const f=flakes[i],age=dt-f.delay,j=i*3
      if(age<0||age>f.life){pos[j+1]=-9999;col[j]=col[j+1]=col[j+2]=0;continue}
      const fade=Math.pow(1-age/f.life,1.2)
      pos[j]=f.x*f.speed*age
      pos[j+1]=lip+f.y*f.speed*age-4.905*age*age
      pos[j+2]=f.z*f.speed*age
      col[j]=col[j+1]=col[j+2]=fade
    }
    geo.attributes.position.needsUpdate=true;geo.attributes.color.needsUpdate=true
  }}
}

// A slingshot at the top of a slanted trough. The ball drops into the trough and
// lands against the pouch of a rubber band that is anchored on the rails at the
// top end and drawn taut down the trough. The band lets go and fires the ball up
// the trough and out of the top.
function slingshot(scene:T.Scene,soft:T.Texture,index:number):Extra{
  const {n}=frame(index)
  const {hit,out}=strikers[index]
  const centre=new T.Vector3(hit.x,hit.y,hit.z)
  // The trough runs along the chord of the ball's own arc up to its top end, so
  // the ball rides the floor all the way instead of sinking into it.
  const glide=.16
  const exit=new T.Vector3(out.vx,out.vy-4.905*glide,out.vz).normalize()
  // It opens towards the way the ball comes in, so the ball drops straight in.
  const open=new T.Vector3().copy(n).addScaledVector(exit,-n.dot(exit)).normalize()
  const side=new T.Vector3().crossVectors(open,exit).normalize()
  const back=open.clone().negate()
  const group=new T.Group()
  scene.add(group)
  const wood=new T.MeshStandardMaterial({color:0x8a4a2a,roughness:.7,side:T.DoubleSide})
  const leather=new T.MeshStandardMaterial({color:0x5d3520,roughness:.85})
  const rubber=new T.MeshStandardMaterial({color:0xc21f3a,roughness:.5})
  const brass=new T.MeshStandardMaterial({color:0xffbf51,metalness:.8,roughness:.26})
  const dark=new T.MeshStandardMaterial({color:0x102947,metalness:.38})
  // A wide, shallow channel: the ball sits on its floor with its top half clear.
  const rho=1.1,sweep=1.08,foot=-2.4,top=1.2
  const axis=centre.clone().addScaledVector(open,rho-radius)
  const trough=new T.Mesh(new T.CylinderGeometry(rho,rho,top-foot,40,1,true,-sweep,2*sweep),wood)
  trough.quaternion.setFromRotationMatrix(new T.Matrix4().makeBasis(side,exit,back))
  trough.position.copy(axis).addScaledVector(exit,(foot+top)/2)
  group.add(trough)
  const rim=(s:number,sign:number)=>axis.clone().addScaledVector(exit,s)
    .addScaledVector(side,sign*rho*Math.sin(sweep)).addScaledVector(back,rho*Math.cos(sweep))
  for(const sign of [-1,1])span(strut(group,brass,.06),rim(foot,sign),rim(top,sign))
  for(const s of [foot,top]){
    const arc=new T.Mesh(new T.TorusGeometry(rho,.06,8,28,2*sweep),brass)
    arc.quaternion.setFromRotationMatrix(new T.Matrix4().makeBasis(side,back,exit.clone().negate()))
    arc.rotateZ(Math.PI/2-sweep)
    arc.position.copy(axis).addScaledVector(exit,s)
    group.add(arc)
  }
  // Two posts on the rails at the top end carry the band.
  const anchors=[-1,1].map(sign=>{
    const rail=rim(top-.15,sign)
    const head=rail.clone().addScaledVector(open,.55)
    span(strut(group,dark,.07),rail,head)
    const cap=new T.Mesh(new T.SphereGeometry(.12,14,10),brass)
    cap.position.copy(head);group.add(cap)
    return head
  })
  const brace=centre.clone().addScaledVector(exit,-.9).addScaledVector(back,radius+.1)
  const leg=brace.clone().add(new T.Vector3(0,-2.3,0))
  span(strut(group,dark,.17),brace,leg)
  const base=new T.Mesh(new T.CylinderGeometry(.74,.86,.2,24),brass)
  base.position.copy(leg);base.position.y-=.1;group.add(base)
  const sling=new T.Group()
  sling.quaternion.setFromRotationMatrix(new T.Matrix4().makeBasis(side,exit,back))
  group.add(sling)
  const patch=new T.Mesh(new T.BoxGeometry(.9,.08,.5),leather)
  patch.position.y=-(radius+.07);sling.add(patch)
  // A strap round the back of the ball, so the pouch reads as a cradle.
  const cradle=new T.Mesh(new T.TorusGeometry(radius+.05,.04,8,28,Math.PI),leather)
  cradle.rotation.z=Math.PI;sling.add(cradle)
  const bands=anchors.map(()=>strut(group,rubber,.05))
  const eyelet=[new T.Vector3(),new T.Vector3()]
  const draw=1.6,tau=.5
  // The pouch comes to rest just below the posts, still inside the trough, and on
  // the way it has to stay behind the ball, so it follows it more slowly than
  // the ball leaves.
  const rest=top-.58+radius+.07
  const travel=(dt:number)=>dt<0?-draw*(1-Math.exp(dt/tau)):rest*(1-Math.exp(-2*dt)*Math.cos(3.6*dt))
  return {group,update(dt){
    group.visible=dt>-4.2&&dt<4.6
    if(!group.visible)return
    sling.position.copy(centre).addScaledVector(exit,travel(dt))
    if(dt>0)sling.position.addScaledVector(side,.1*Math.exp(-3*dt)*Math.sin(17*dt))
    for(let i=0;i<2;i++){
      eyelet[i].copy(sling.position).addScaledVector(side,(i?1:-1)*.42).addScaledVector(open,.1).addScaledVector(exit,-(radius+.07))
      span(bands[i],anchors[i],eyelet[i])
    }
  }}
}

// A windmill. The blades never stop turning: one of them is passing under the
// ball at the moment of impact, moving the way the ball leaves, and it carries
// on round while the ball flies clear of it.
function windmill(scene:T.Scene,soft:T.Texture,index:number):Extra{
  const {across}=frame(index)
  const {hit,out}=strikers[index]
  const centre=new T.Vector3(hit.x,hit.y,hit.z)
  const exit=new T.Vector3(out.vx,out.vy,out.vz).normalize()
  // The blade runs from the hub to the ball, square to the way it leaves.
  const radial=new T.Vector3().crossVectors(exit,across).normalize()
  const thick=.3,length=2.6,reachAt=2
  const hub=centre.clone().addScaledVector(exit,-(radius+thick/2)).addScaledVector(radial,-reachAt)
  const group=new T.Group()
  scene.add(group)
  const wood=new T.MeshStandardMaterial({color:0xc48a47,roughness:.62,metalness:.04})
  const ivory=new T.MeshStandardMaterial({color:0xffeed1,roughness:.36})
  const dark=new T.MeshStandardMaterial({color:0x102947,metalness:.38})
  const brass=new T.MeshStandardMaterial({color:0xffbf51,metalness:.8,roughness:.26})
  const spin=new T.Group()
  spin.position.copy(hub);group.add(spin)
  const lay=new T.Quaternion().setFromUnitVectors(up,radial)
  for(let k=0;k<4;k++){
    const arm=new T.Group()
    arm.quaternion.setFromAxisAngle(across,k*Math.PI/2)
    spin.add(arm)
    const lath=new T.Group()
    lath.quaternion.copy(lay);arm.add(lath)
    const slat=new T.Mesh(new T.BoxGeometry(thick,length-.35,1.15),wood)
    slat.position.y=.35+(length-.35)/2;lath.add(slat)
    // The sail trails behind the leading face, clear of the ball.
    const sail=new T.Mesh(new T.BoxGeometry(.05,1.95,.96),ivory)
    sail.position.set(thick/2+.03,1.6,0);lath.add(sail)
    const tip=new T.Mesh(new T.BoxGeometry(thick+.08,.1,1.22),brass)
    tip.position.y=length;lath.add(tip)
  }
  const cap=new T.Mesh(new T.CylinderGeometry(.44,.44,1.5,24),brass)
  cap.quaternion.setFromUnitVectors(up,across);cap.position.copy(hub);group.add(cap)
  const nose=new T.Mesh(new T.SphereGeometry(.3,18,12),dark)
  nose.position.copy(hub).addScaledVector(across,.78);group.add(nose)
  const axle=new T.Mesh(new T.CylinderGeometry(.16,.16,1.3,16),dark)
  axle.quaternion.setFromUnitVectors(up,across)
  axle.position.copy(hub).addScaledVector(across,-1.25);group.add(axle)
  // The post stands behind the sweep of the blades.
  const post=new T.Mesh(new T.CylinderGeometry(.18,.26,2.6,12),dark)
  post.position.copy(hub).addScaledVector(across,-1.45);post.position.y-=1.3;group.add(post)
  const foot=new T.Mesh(new T.CylinderGeometry(.74,.86,.2,24),brass)
  foot.position.copy(hub).addScaledVector(across,-1.45);foot.position.y-=2.6;group.add(foot)
  // The face at the point of contact is slower than the ball leaves it.
  const omega=Math.min(3.2,Math.max(2.2,.34*Math.hypot(out.vx,out.vy,out.vz)/reachAt))
  return {group,update(dt,time){
    // The wide reveal would otherwise show it hanging over the keep.
    group.visible=dt>-4.2&&time<strikeClear
    if(!group.visible)return
    spin.quaternion.setFromAxisAngle(across,omega*dt)
  }}
}

export function extraFor(scene:T.Scene,soft:T.Texture,index:number):Extra|null{
  if(FIREWORKS.has(index))return firework(scene,soft,index)
  if(BAT.has(index))return bat(scene,index)
  if(SEESAW.has(index))return seesaw(scene,soft,index)
  if(GLOVE.has(index))return glove(scene,soft,index)
  if(SLING.has(index))return slingshot(scene,soft,index)
  if(CANNON.has(index))return cannon(scene,soft,index)
  if(MILL.has(index))return windmill(scene,soft,index)
  return null
}
