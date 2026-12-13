import * as T from 'three'
import {RoundedBoxGeometry} from 'three/addons/geometries/RoundedBoxGeometry.js'
import {wheel,wheelAngle,catchTime,detach,radius,bellows,lift} from './physics'

export function clockwork(scene:T.Scene){
  const brass=new T.MeshStandardMaterial({color:0xf5a333,metalness:.8,roughness:.27})
  const ruby=new T.MeshStandardMaterial({color:0xac1026,metalness:.24,roughness:.38})
  const teal=new T.MeshStandardMaterial({color:0x08635c,metalness:.43,roughness:.3})
  const dark=new T.MeshStandardMaterial({color:0x101e33,metalness:.57})
  const light=new T.MeshBasicMaterial({color:0xffda83,toneMapped:false})
  const power=light.clone()
  const box=new T.BoxGeometry(),orb=new T.SphereGeometry(1,32,24)
  const disc=new T.CylinderGeometry(1,1,1,64).rotateX(Math.PI/2)
  const hoop=new T.TorusGeometry(1,.035,10,96)
  function part(parent:T.Object3D,shape:T.BufferGeometry,finish:T.Material,
    x:number,y:number,z:number,w:number,h=w,d=w){
    const m=new T.Mesh(shape,finish)
    m.position.set(x,y,z);m.scale.set(w,h,d)
    m.castShadow=m.receiveShadow=true
    parent.add(m)
    return m
  }
  // Repeated details share one draw per finish on each moving assembly.
  function radial(o:T.Group,shape:T.BufferGeometry,finish:T.Material,count:number,
    r:number,z:number,w:number,h:number,d:number,phase=0,tilt=0){
    const batch=new T.InstancedMesh(shape,finish,count)
    const m=new T.Matrix4(),scale=new T.Vector3(w,h,d)
    for(let i=0;i<count;i++){
      const a=phase+i*2*Math.PI/count
      batch.setMatrixAt(i,m.makeRotationZ(a+tilt).scale(scale).setPosition(r*Math.cos(a),r*Math.sin(a),z))
    }
    o.add(batch)
  }
  const rotor=new T.Group(),drive=new T.Group()
  rotor.position.set(wheel.x,wheel.y,wheel.z-1.32)
  drive.position.copy(rotor.position);drive.position.x+=4.8
  scene.add(rotor,drive)
  for(const [o,r,count] of [[rotor,3.6,36],[drive,1.2,12]] as const){
    part(scene,disc,dark,o.position.x,o.position.y,o.position.z-6,.42,.42,12)
    part(o,disc,brass,0,0,0,r-.13,r-.13,.36)
    radial(o,box,brass,count,r,0,.34,.27,.31)
    part(o,disc,o===rotor?teal:ruby,0,0,.19,r-.27,r-.27,.12)
    part(o,hoop,brass,0,0,.29,r-.31,r-.31,1.3)
    radial(o,orb,light,count,r-.48,.3,.055,.055,.045)
    part(o,disc,brass,0,0,.42,.55,.55,.37)
    part(o,orb,ruby,0,0,.63,.35,.35,.16)
  }
  const frost=[brass.clone(),brass.clone(),brass.clone()]
  radial(rotor,box,frost[0],6,1.59,.32,2.67,.145,.13)
  radial(rotor,box,light,6,1.65,.405,2.32,.04,.02)
  for(const sign of [-1,1]){
    for(let i=0;i<2;i++){
      const r=1.66+i*.59
      const a=Math.atan2(.29*sign,r)
      radial(rotor,box,frost[i+1],6,Math.hypot(r,.29),.33,.91,.114,.1,a,sign*.78-a)
    }
  }
  part(rotor,hoop,brass,0,0,.36,1.17,1.17,1)
  const mount=wheel.r-radius-wheel.shoe
  part(rotor,disc,dark,mount,0,.73,.25,.25,.95)
  for(let i=0;i<5;i++)part(rotor,hoop,i%2?power:brass,mount,0,.52+i*.105,.32,.32,1)
  part(rotor,orb,brass,mount,0,1.32,wheel.shoe)
  part(rotor,hoop,power,mount,0,1.52,.306,.306,.96)
  const coilLight=new T.PointLight(0x63ffff,0,3)
  coilLight.position.set(mount,0,1.93)
  rotor.add(coilLight)

  const top=new RoundedBoxGeometry(2,.26,1.85,3,.08)
  const fold=new RoundedBoxGeometry(1.82,.17,1.62,2,.08)
  // The four moving arms per box share one draw for the entire bank.
  const arms=new T.InstancedMesh(box,brass,4*bellows.length)
  arms.castShadow=arms.receiveShadow=true
  scene.add(arms)
  const armScale=new T.Vector3(1.64,.082,.046)
  const instruments=bellows.map(({x,y,phase,rate,hit},i)=>{
    const base=new T.Group(),lid=new T.Group(),leather=new T.Group()
    base.position.set(x,y-2.15,wheel.z)
    scene.add(base);base.add(lid,leather)
    const finish=i%2?teal:ruby
    part(base,top,brass,0,-.13,0,1)
    part(base,box,dark,0,-.54,0,1.56,.6,1.3)
    part(base,disc,brass,0,-.54,.68,.26,.26,.13)
    part(base,box,dark,0,-.55,-7,.48,.45,14)
    part(base,box,dark,0,-11,-14,.47,21.5,.47)
    part(leather,box,finish,0,.5,0,1.58,1,1.36)
    const folds=new T.InstancedMesh(fold,finish,9)
    const m=new T.Matrix4()
    for(let j=0;j<9;j++)folds.setMatrixAt(j,m.makeScale(1,.41,1).setPosition(0,(j+.5)/9,0))
    leather.add(folds)
    part(lid,top,brass,0,-.13,0,1)
    part(lid,box,finish,0,-.15,.922,1.77,.135,.022)
    const lamp=light.clone()
    part(lid,box,lamp,0,-.15,.94,1.53,.04,.02)
    // Two crossed pairs. Their end pins slide in the upper and lower rails.
    const pins=[0,1].map(()=>part(base,disc,dark,0,0,.96,.089,.089,.06))
    for(const support of [lid,base])part(support,box,brass,0,support===lid?-.26:0,.89,1.68,.08,.11)
    for(const side of [-1,1]){
      part(base,box,brass,side*.926,.59,0,.095,1.18,.24)
      part(lid,box,dark,side*.926,-.82,0,.075,1.37,.15)
    }
    return (t:number)=>{
      lid.position.y=2.15+lift(t,phase,rate)
      leather.scale.y=lid.position.y-.26
      const angle=Math.asin(leather.scale.y/(2*1.64))
      for(let j=0;j<4;j++){
        m.makeRotationZ(j%2?angle:-angle).scale(armScale)
        m.setPosition(x,base.position.y+leather.scale.y*(j<2?.25:.75),wheel.z+.87+.055*(j%2))
        arms.setMatrixAt(i*4+j,m)
      }
      pins[0].position.y=leather.scale.y*.25
      pins[1].position.y=leather.scale.y*.75
      lamp.color.set(t>=hit.time && t<hit.time+.18?0xfff5b1:0x9c5319)
    }
  })
  return (t:number)=>{
    rotor.rotation.z=wheelAngle(t)
    drive.rotation.z=-3*rotor.rotation.z+Math.PI/12
    power.color.set(t>=catchTime && t<detach?0x80ffff:0xba4910)
    coilLight.intensity=t>=catchTime && t<detach?3.6:0
    for(let i=0;i<frost.length;i++){
      const age=t-catchTime-(i+1)*(detach-catchTime)/4
      frost[i].emissive.set(0x88edff)
      frost[i].emissiveIntensity=age<0?0:Math.min(1.6,age*32)*Math.exp(-6*Math.max(0,t-detach))
    }
    for(const animate of instruments)animate(t)
    arms.instanceMatrix.needsUpdate=true
    if(!arms.boundingSphere){
      arms.computeBoundingSphere()
      arms.boundingSphere!.radius+=.9
    }
  }
}
