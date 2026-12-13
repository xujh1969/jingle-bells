import * as T from 'three'
import {lowerTongue,uphill,radius,runs,strikers,stroke,retreat,tongueWindow} from './physics'
import {winterInstruments} from './winterInstruments'
import {waterMap} from './textures'
import {extraFor,replacesDrum,type Extra} from './strikerFx'

const gold=new T.MeshStandardMaterial({color:0xffbf51,metalness:.8,roughness:.26})
const ink=new T.MeshStandardMaterial({color:0x102947,metalness:.38})
const scarlet=new T.MeshStandardMaterial({color:0xbc1235,metalness:.42})
const teal=new T.MeshStandardMaterial({color:0x08796f,metalness:.48})
const ivory=new T.MeshStandardMaterial({color:0xffeed1,roughness:.36})
const amber=new T.MeshBasicMaterial({color:0xffcd65,toneMapped:false})
const frost=new T.MeshBasicMaterial({color:0x92edff,toneMapped:false})
const disc=new T.CylinderGeometry(1,1,1,40),box=new T.BoxGeometry()
const ring=new T.TorusGeometry(1,.045,8,40)
const sphere=new T.SphereGeometry(1,12,8)
const up=new T.Vector3(0,1,0)
function part(o:T.Object3D,geo:T.BufferGeometry,mat:T.Material,x:number,y:number,z:number,w:number,h=w,d=w){
  const mesh=new T.Mesh(geo,mat)
  mesh.position.set(x,y,z);mesh.scale.set(w,h,d)
  o.add(mesh)
  return mesh
}

export type Striker={stand:T.Group,head:T.Group,wheel:T.Group,flash:T.Sprite,extra?:Extra,replaced?:boolean}

// One powered striker. The finale used to build its own copies; the route now
// carries the whole film, so the rig only lives here.
function strikerRig(scene:T.Scene,soft:T.Texture,index:number):Striker{
  const {hit,nx,ny,nz}=strikers[index]
  // A few of them are replaced by a prop of their own, which poses itself; the
  // rest keep their drum, and some of those throw fireworks as well.
  const extra=extraFor(scene,soft,index)
  if(extra&&replacesDrum(index))return {stand:new T.Group(),head:new T.Group(),wheel:new T.Group(),
    flash:new T.Sprite(new T.SpriteMaterial()),extra,replaced:true}
  const stand=new T.Group(),head=new T.Group()
  stand.position.set(hit.x-radius*nx,hit.y-radius*ny,hit.z-radius*nz)
  stand.quaternion.setFromUnitVectors(up,new T.Vector3(nx,ny,nz))
  scene.add(stand);stand.add(head)
  const t=hit.time
  const reeds=t<53
  const petals=t>60 && t<71
  const pin=t>79.5 && t<82.2
  const finish=index%2?scarlet:teal
  part(head,disc,reeds?ivory:gold,0,-.065,0,.94,.13,.94)
  part(head,disc,finish,0,-.22,0,.89,.19,.89)
  part(head,ring,amber,0,-.19,0,.90).rotation.x=Math.PI/2
  part(head,disc,gold,0,-.8,0,.18,1.1,.18)
  part(stand,disc,ink,0,-1.5,0,.28,1.28,.28)
  part(stand,disc,gold,0,-.98,0,.32,.18,.32)
  const wheel=new T.Group()
  stand.add(wheel)
  if(t===uphill.start || t===106.227){
    for(let j=0;j<5;j++)part(stand,ring,j%2?amber:gold,0,-1-j*.22,0,.52+j*.09).rotation.x=Math.PI/2
  }else if(reeds){
    for(let j=-2;j<=2;j++){
      const h=1.6+((index+j+4)%5)*.45
      part(stand,disc,gold,j*.32,-1.18-h/2,0,.14,h,.14)
      part(stand,disc,frost,j*.32,-1.18-h,0,.14,.065,.14)
    }
    part(stand,box,finish,0,-1.2,0,1.8,.22,.39)
  }else if(petals){
    for(let j=0;j<8;j++){
      const a=j*Math.PI/4
      const blade=part(wheel,sphere,j%2?ivory:finish,1.04*Math.sin(a),-1.1,1.04*Math.cos(a),.28,.145,.83)
      blade.rotation.y=a
      part(wheel,sphere,amber,1.83*Math.sin(a),-1.1,1.83*Math.cos(a),.075)
    }
  }else if(pin){
    part(stand,disc,scarlet,0,-1.41,0,1.03,.74,1.03)
    for(let j=0;j<3;j++)part(stand,ring,frost,0,-1.17-j*.23,0,1.05).rotation.x=Math.PI/2
  }else{
    part(stand,box,finish,0,-1.76,0,2,1.3,2)
    for(const a of [0,Math.PI/2])part(stand,box,gold,0,-1.76,0,.32,1.34,2.01).rotation.y=a
    part(stand,box,ivory,0,-1.16,0,2.12,.21,2.12)
  }
  const flash=new T.Sprite(new T.SpriteMaterial({map:soft,blending:T.AdditiveBlending,color:0xffc157,depthWrite:false}))
  flash.scale.setScalar(4);flash.position.y=.2;head.add(flash)
  return {stand,head,wheel,flash,extra:extra??undefined}
}

// Shared pose, so a copy in another scene stays on the same stroke and retreat.
// `origin` is subtracted from the stand when the host scene uses its own frame.
function poseStriker(rig:Striker,index:number,time:number,origin?:T.Vector3){
  const {stand,head,wheel,flash,extra}=rig
  const {hit,nx,ny,nz,speed}=strikers[index],dt=time-hit.time
  if(extra)extra.update(dt,time)
  // The prop has already posed itself; there is no drum left to move.
  if(rig.replaced)return
  // The striker at the foot of the tongue stays for the whole climb and roll-back.
  stand.visible=hit.time===uphill.start
    ?time>tongueWindow.from && time<tongueWindow.to
    :Math.abs(dt)<8
  if(!stand.visible)return
  stand.position.set(hit.x-radius*nx-retreat(hit.time,dt),
    hit.y-radius*ny-(hit.time===uphill.start?lowerTongue(time):0),hit.z-radius*nz)
  if(origin)stand.position.sub(origin)
  head.position.y=stroke(dt,speed)
  wheel.rotation.y=.45*dt+Math.max(0,1-Math.exp(-3*dt))*1.7
  flash.visible=dt>=0 && dt<.42
  if(flash.visible)flash.material.opacity=Math.exp(-9*dt)
}

// The last track is a glass channel: the ball rides down it on running water,
// which pours off the end as a small waterfall.
function glassChannel(scene:T.Scene,soft:T.Texture,points:T.Vector3[]){
  const group=new T.Group()
  scene.add(group)
  const count=points.length-1,R=radius+.02
  const tan=new T.Vector3(),upv=new T.Vector3(),side=new T.Vector3(),p=new T.Vector3()
  // A strip wrapped round the path, open at the top so the ball stays in view.
  const strip=(r:number,half:number,rows:number,edges?:T.Vector3[][])=>{
    const verts:number[]=[],normals:number[]=[],uvs:number[]=[],indices:number[]=[]
    let dist=0
    for(let i=0;i<=count;i++){
      const c=points[i]
      tan.copy(points[Math.min(count,i+1)]).sub(points[Math.max(0,i-1)]).normalize()
      upv.set(0,1,0).addScaledVector(tan,-tan.y).normalize()
      side.crossVectors(tan,upv).normalize()
      if(i)dist+=c.distanceTo(points[i-1])
      for(let j=0;j<=rows;j++){
        const phi=-half+2*half*j/rows
        p.copy(c).addScaledVector(upv,-r*Math.cos(phi)).addScaledVector(side,r*Math.sin(phi))
        verts.push(p.x,p.y,p.z)
        normals.push((p.x-c.x)/r,(p.y-c.y)/r,(p.z-c.z)/r)
        uvs.push(j/rows,dist/2.2)
        if(edges&&(j===0||j===rows))edges[j?1:0].push(p.clone())
      }
    }
    for(let i=0;i<count;i++)for(let j=0;j<rows;j++){
      const a=i*(rows+1)+j,b=a+rows+1
      indices.push(a,b,a+1,a+1,b,b+1)
    }
    const geo=new T.BufferGeometry()
    geo.setAttribute('position',new T.Float32BufferAttribute(verts,3))
    geo.setAttribute('normal',new T.Float32BufferAttribute(normals,3))
    geo.setAttribute('uv',new T.Float32BufferAttribute(uvs,2))
    geo.setIndex(indices)
    return geo
  }
  const edges=[[],[]] as T.Vector3[][]
  const glass=new T.MeshStandardMaterial({color:0xbdf0ff,metalness:.1,roughness:.05,transparent:true,opacity:.3,
    envMapIntensity:1.9,side:T.DoubleSide,depthWrite:false})
  group.add(new T.Mesh(strip(R,1.83,14,edges),glass))
  for(const edge of edges)group.add(new T.Mesh(new T.TubeGeometry(new T.CatmullRomCurve3(edge),count,.05,6),gold))
  const flow=waterMap()
  group.add(new T.Mesh(strip(R*.985,1.08,8),new T.MeshBasicMaterial({map:flow,transparent:true,opacity:.9,
    blending:T.AdditiveBlending,depthWrite:false,side:T.DoubleSide})))
  // The fall: a curtain off the lip, fading out as it drops into the valley.
  const lip=points[count].clone().addScaledVector(upv,-R)
  const rows=26,height=13,width=2*R*Math.sin(1.83)*.86
  const verts:number[]=[],uvs:number[]=[],colors:number[]=[],indices:number[]=[]
  for(let r=0;r<=rows;r++){
    const k=r/rows,w=width*(1+.25*k)
    for(const s of [-1,1]){
      p.copy(lip).addScaledVector(side,s*w/2)
      verts.push(p.x,p.y-height*k,p.z);uvs.push(s>0?1:0,height*k/2.2);colors.push(1,1,1,Math.pow(1-k,1.4))
    }
    if(r)indices.push((r-1)*2,r*2,(r-1)*2+1,(r-1)*2+1,r*2,r*2+1)
  }
  const fall=waterMap()
  const curtain=new T.BufferGeometry()
  curtain.setAttribute('position',new T.Float32BufferAttribute(verts,3))
  curtain.setAttribute('uv',new T.Float32BufferAttribute(uvs,2))
  curtain.setAttribute('color',new T.Float32BufferAttribute(colors,4))
  curtain.setIndex(indices)
  group.add(new T.Mesh(curtain,new T.MeshBasicMaterial({map:fall,transparent:true,vertexColors:true,
    blending:T.AdditiveBlending,depthWrite:false,side:T.DoubleSide})))
  const glow=new T.Sprite(new T.SpriteMaterial({map:soft,blending:T.AdditiveBlending,color:0x7fdcff,depthWrite:false}))
  glow.position.copy(lip);glow.scale.setScalar(5);group.add(glow)
  // The fall dissolves into mist rather than stopping in mid-air.
  const mist=new T.Sprite(new T.SpriteMaterial({map:soft,blending:T.AdditiveBlending,color:0xbfeaff,depthWrite:false}))
  mist.position.copy(lip);mist.position.y-=height;mist.scale.setScalar(9);group.add(mist)
  return {group,update(time:number){
    flow.offset.y=-1.15*time
    fall.offset.y=-4.2*time
    glow.material.opacity=.5+.12*Math.sin(time*7)
    mist.material.opacity=.3+.08*Math.sin(time*5.3)
  }}
}

export function nightRide(scene:T.Scene,soft:T.Texture){
  const instruments=winterInstruments(scene,soft)
  const groups=strikers.map((_,i)=>strikerRig(scene,soft,i))
  // Four polished guide wires enclose the ball on the first two tracks; the last
  // one is the glass channel.
  const tracks=runs.map(({start,finish,at},index)=>{
    const count=Math.ceil((finish-start)*46)
    const path=Array.from({length:count+1},(_,i)=>{
      const p=at(start+(finish-start)*i/count)
      return new T.Vector3(p.x,p.y,p.z)
    })
    const glass=index===2?glassChannel(scene,soft,path):null
    const rail=glass?glass.group:new T.Group()
    if(!glass)scene.add(rail)
    const curve=new T.CatmullRomCurve3(path)
    const tint=index===1?amber:frost
    if(!glass){
      const basis=curve.computeFrenetFrames(count,false)
      const railPoints=Array.from({length:count+1},(_,i)=>curve.getPointAt(i/count))
      for(let k=0;k<4;k++){
        const angle=(k+.5)*Math.PI/2
        const wire=railPoints.map((p,i)=>p.clone()
          .addScaledVector(basis.normals[i],(radius+.046)*Math.cos(angle))
          .addScaledVector(basis.binormals[i],(radius+.046)*Math.sin(angle)))
        // Leave the upper guides open where the ball drops in and flies out.
        if(wire[0].y>railPoints[0].y)wire.splice(0,Math.ceil(count*1.1/curve.getLength()))
        if(wire[wire.length-1].y<railPoints[count].y)wire.splice(-1)
        part(rail,new T.TubeGeometry(new T.CatmullRomCurve3(wire),count,.046,6),k===0?tint:gold,0,0,0,1)
      }
    }
    const hoops=[]
    const forward=new T.Vector3(0,0,1)
    for(let j=1;j<(finish-start)/.5357-.2;j++){
      const time=Math.min(finish,start+j*.5357)
      const p=at(time)
      const rim=part(rail,ring,gold,p.x,p.y,p.z,.63)
      const glint=new T.Sprite(new T.SpriteMaterial({map:soft,blending:T.AdditiveBlending,
        color:index===1?0xffba46:0x32edff,depthWrite:false}))
      glint.position.copy(rim.position);glint.scale.setScalar(3.6)
      rail.add(glint)
      rim.quaternion.setFromUnitVectors(forward,new T.Vector3(p.vx,p.vy,p.vz).normalize())
      hoops.push({time,rim,glint})
      if(j%2===1){
        const arch=part(rail,ring,index===1?scarlet:teal,p.x,p.y,p.z,1.72)
        arch.quaternion.copy(rim.quaternion)
        const halo=part(rail,ring,tint,p.x,p.y,p.z,1.8)
        halo.quaternion.copy(arch.quaternion)
        halo.scale.z=.44
      }
    }
    return {start,finish,rail,hoops,tint,glass}
  })
  return {groups,animate(time:number){
    instruments(time)
    for(let i=0;i<groups.length;i++)poseStriker(groups[i],i,time)
    for(const {start,finish,rail,hoops,tint,glass} of tracks){
      rail.visible=time>start-4 && time<finish+4
      if(!rail.visible)continue
      glass?.update(time)
      for(const {rim,time:t,glint} of hoops){
        rim.material=time>=t && time<t+.48?tint:gold
        glint.visible=time>=t && time<t+.36
        if(glint.visible)glint.material.opacity=.8*Math.exp(-9*(time-t))
      }
    }
  }}
}
