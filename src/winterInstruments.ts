import * as T from 'three'
import {mintAt,harpTimes,climbNotes,uphill,incline,glacier,skips,radius,tongueWindow} from './physics'
import {iceNormal,iceSheet} from './textures'

export function winterInstruments(scene:T.Scene,soft:T.Texture){
  const brass=new T.MeshStandardMaterial({color:0xfab041,metalness:.72,roughness:.27})
  const enamel=new T.MeshStandardMaterial({color:0x075268,metalness:.44})
  const glacierBlue=new T.MeshStandardMaterial({color:0x91e7ff,metalness:.36,roughness:.18,
    normalMap:iceNormal(),envMapIntensity:1.3})
  glacierBlue.normalScale.set(.9,.9)
  const gold=new T.MeshBasicMaterial({color:0xffdc79,toneMapped:false})
  const blue=new T.MeshBasicMaterial({color:0x69ecff,toneMapped:false})
  const box=new T.BoxGeometry(),orb=new T.SphereGeometry(1,16,12)
  function part(o:T.Object3D,geo:T.BufferGeometry,m:T.Material,x:number,y:number,z:number,w:number,h=w,d=w){
    const mesh=new T.Mesh(geo,m)
    mesh.position.set(x,y,z);mesh.scale.set(w,h,d);o.add(mesh)
    return mesh
  }
  function beam(o:T.Object3D,a:T.Vector3,b:T.Vector3,w:number,m:T.Material){
    const middle=a.clone().lerp(b,.5)
    const mesh=part(o,box,m,middle.x,middle.y,middle.z,w,w,a.distanceTo(b))
    mesh.quaternion.setFromUnitVectors(new T.Vector3(0,0,1),b.clone().sub(a).normalize())
    return mesh
  }
  // A unit box scaled to (w,h,d) gets UVs in metres, so a map tiles evenly on it.
  function tiled(w:number,h:number,d:number){
    const geo=box.clone(),uv=geo.attributes.uv,pos=geo.attributes.position,nor=geo.attributes.normal
    for(let i=0;i<uv.count;i++){
      if(Math.abs(nor.getX(i))>.5)uv.setXY(i,pos.getZ(i)*d,pos.getY(i)*h)
      else if(Math.abs(nor.getY(i))>.5)uv.setXY(i,pos.getX(i)*w,pos.getZ(i)*d)
      else uv.setXY(i,pos.getX(i)*w,pos.getY(i)*h)
    }
    return geo
  }
  const harp=new T.Group(),bridge=new T.Group(),basin=new T.Group(),lake=new T.Group()
  scene.add(harp,bridge,basin,lake)
  const strings=harpTimes.map(t=>mintAt(t))
  const base=Math.min(...strings.map(p=>p.y))-3.7
  const top=strings.map(p=>new T.Vector3(p.x,p.y+2.4,p.z-.65))
  const wires=strings.map((p,i)=>{
    const a=top[i],b=new T.Vector3(a.x,base,a.z)
    if(i){
      beam(harp,top[i-1],a,.29,brass)
      beam(harp,new T.Vector3(top[i-1].x,base,top[i-1].z),b,.43,enamel)
    }
    part(harp,orb,brass,a.x,a.y,a.z,.29)
    const wire=beam(harp,a,b,.06,gold)
    const flare=part(harp,orb,blue,p.x,p.y,p.z-.65,.15)
    return {wire,flare,p}
  })
  // A pair of hinged shutters parts on the upbeat of the long leap.
  const arch=new T.Group(),centre=mintAt(76.7)
  scene.add(arch)
  arch.position.set(centre.x,centre.y,centre.z)
  const red=new T.MeshStandardMaterial({color:0x9a1033,metalness:.33})
  const shutters=[-1,1].map(side=>{
    const hinge=new T.Group()
    hinge.position.z=side*2.6;arch.add(hinge)
    part(arch,box,brass,0,0,side*2.69,.42,7,.32)
    part(arch,orb,gold,0,3.63,side*2.69,.26)
    part(hinge,box,red,0,0,-side*1.3,.18,5.9,2.57)
    for(const y of [-2.76,0,2.76])part(hinge,box,brass,.11,y,-side*1.3,.1,.14,2.57)
    for(const z of [.12,2.43])part(hinge,box,brass,.12,0,-side*z,.11,5.7,.14)
    for(const y of [-1.37,1.37]){
      part(hinge,box,enamel,.15,y,-side*1.3,.13,1.48,1.48).rotation.x=Math.PI/4
      for(let j=0;j<4;j++)part(hinge,box,gold,.23,y,-side*1.3,.06,1.44,.064).rotation.x=j*Math.PI/4
    }
    return hinge
  })
  for(const side of [-1,1])beam(arch,new T.Vector3(0,3.36,side*2.69),new T.Vector3(0,4.72,0),.25,brass)
  // Each lamp marks two passages, one in each direction.
  const foot=uphill.at(uphill.start)
  bridge.position.set(foot.x,foot.y,foot.z)
  bridge.rotation.z=incline
  const peak=uphill.at((uphill.start+uphill.finish)/2)
  const length=Math.hypot(peak.x-foot.x,peak.y-foot.y)+1
  // The striker's pad covers the first metre, so the tongue begins at its rim
  // instead of sharing the same surface with it.
  const lip=.96
  part(bridge,tiled(length-lip,.18,1.9),glacierBlue,(length+lip)/2,-radius-.09,0,length-lip,.18,1.9)
  part(bridge,box,enamel,(length+lip)/2,-radius-.36,0,length-lip,.42,1.74)
  for(const z of [-.9,.9])part(bridge,box,brass,(length+lip)/2,-radius-.25,z,length-lip,.105,.1)
  const beacons=climbNotes.map(time=>{
    const p=uphill.at(time),x=Math.hypot(p.x-foot.x,p.y-foot.y)
    const h=.8+x*.075
    part(bridge,box,brass,x,h/2-radius,-.81,.058,h,.058)
    const lamp=part(bridge,new T.OctahedronGeometry(),gold,x,h-radius,-.81,.22,.43,.22)
    const glow=new T.Sprite(new T.SpriteMaterial({map:soft,color:0xffaf42,blending:T.AdditiveBlending,depthWrite:false}))
    glow.position.copy(lamp.position);glow.scale.setScalar(2.9);bridge.add(glow)
    return {time,lamp,glow}
  })
  // Extrude the ice below the contact normal, not through the ball centre.
  const rows=161,verts:number[]=[],uvs:number[]=[],indices:number[]=[]
  const paths=[[],[]] as T.Vector3[][]
  for(let i=0;i<rows;i++){
    const p=glacier.at(glacier.start+(glacier.finish-glacier.start)*i/(rows-1))
    const k=radius/Math.hypot(p.vx,p.vy)
    for(const [j,z] of [-1.6,1.6].entries()){
      const edge=new T.Vector3(p.x-k*p.vy,p.y+k*p.vx,p.z+z)
      verts.push(edge.x,edge.y,edge.z)
      uvs.push(i*.05,z*.5)
      paths[j].push(edge)
      if(j && i%6===0){
        const h=1.1+1.5*Math.sin(i)**2
        part(basin,new T.ConeGeometry(.22,h,6),glacierBlue,edge.x,edge.y-h/2,edge.z,1).rotation.x=Math.PI
      }
    }
    const q=i*2
    if(i)indices.push(q-2,q,q-1,q-1,q,q+1)
  }
  const trough=new T.BufferGeometry()
  trough.setAttribute('position',new T.Float32BufferAttribute(verts,3))
  trough.setAttribute('uv',new T.Float32BufferAttribute(uvs,2))
  trough.setIndex(indices);trough.computeVertexNormals()
  const ice=glacierBlue.clone()
  ice.side=T.DoubleSide
  basin.add(new T.Mesh(trough,ice))
  for(const path of paths)part(basin,new T.TubeGeometry(new T.CatmullRomCurve3(path),160,.076,6),blue,0,0,0,1)
  const first=skips[0].hit,last=skips[skips.length-1].hit
  const surface=first.y-radius,mid=(first.x+last.x)/2
  const span=first.x-last.x+6.2
  part(lake,box,enamel,mid+2,surface-.77,first.z,span,1.45,15)
  // The sheet takes its own maps: one texture stretched over the whole ice, so
  // the surface never shows a repeat however long the lake is.
  const sheet=glacierBlue.clone()
  const iceMaps=iceSheet(span,15)
  sheet.map=iceMaps.map;sheet.normalMap=iceMaps.normal;sheet.roughnessMap=iceMaps.rough
  sheet.roughness=1;sheet.normalScale.set(.55,.55)
  sheet.transparent=true;sheet.opacity=1
  part(lake,box,sheet,mid+2,surface-.035,first.z,span,.07,15)
  const floes=new T.InstancedMesh(new T.ConeGeometry(1,1,6),glacierBlue,132)
  const pose=new T.Matrix4()
  for(let i=0;i<floes.count;i++){
    const tip=i<30
    const depth=.8+2*Math.sin(i*19)**2
    pose.makeRotationZ(Math.PI).scale(new T.Vector3(.34,depth,.39))
    pose.setPosition(tip?last.x-1.05:mid+32-i*.47,surface-.48-depth/2,first.z+(tip?i*.5-7.5:7.45))
    floes.setMatrixAt(i,pose)
  }
  lake.add(floes)
  for(let j=0;j<14;j++){
    const x=first.x+3-j*4.4
    part(lake,box,brass,x,surface+.68,first.z-6,.085,1.46,.085)
    part(lake,orb,gold,x,surface+1.48,first.z-6,.16)
    if(j)for(let l=0;l<5;l++)part(lake,orb,gold,x+l*.88,surface+1.4-.58*Math.sin(l*Math.PI/5),first.z-6,.054)
  }
  const reflection=part(lake,orb,new T.MeshBasicMaterial({color:0x3affce,transparent:true,opacity:.4,depthWrite:false}),0,surface+.01,first.z,.44,.012,.64)
  const ripples=skips.map(({hit})=>{
    const splash=new T.Group()
    splash.position.set(hit.x,surface+.012,hit.z)
    lake.add(splash)
    const glow=new T.MeshBasicMaterial({color:0xc1ffff,transparent:true,depthWrite:false,blending:T.AdditiveBlending})
    for(const r of [.52,.76,1])part(splash,new T.RingGeometry(r-.045,r,48),glow,0,0,0,1).rotation.x=-Math.PI/2
    return {hit,splash,glow}
  })
  const grains=new T.InstancedMesh(new T.IcosahedronGeometry(1),blue,64)
  grains.frustumCulled=false
  lake.add(grains)
  const matrix=new T.Matrix4()
  return (t:number)=>{
    arch.visible=t>72 && t<81
    const opening=T.MathUtils.smoothstep(t,76.06,76.64)-T.MathUtils.smoothstep(t,77.11,77.7)
    shutters[0].rotation.y=-opening*1.65
    shutters[1].rotation.y=opening*1.65
    harp.visible=t>59 && t<70
    bridge.visible=t>tongueWindow.from && t<tongueWindow.to
    basin.visible=t>105 && t<115
    lake.visible=t>109 && t<124
    if(harp.visible)for(const {wire,flare,p} of wires){
      const dt=Math.max(0,t-p.time)
      wire.position.x=p.x+.17*Math.sin(39*dt)*Math.exp(-7*dt)
      wire.material=t>=p.time?blue:gold
      flare.scale.setScalar(.085+.42*Math.exp(-9*Math.abs(t-p.time)))
    }
    if(bridge.visible)for(const {time,lamp,glow} of beacons){
      const back=uphill.start+uphill.finish-time
      lamp.material=t<time?enamel:t<back?gold:blue
      glow.material.opacity=.16+Math.exp(-5*Math.min(Math.abs(t-time),Math.abs(t-back)))
    }
    if(!lake.visible)return
    const ball=mintAt(t)
    reflection.position.x=ball.x
    reflection.visible=ball.x>last.x-.6 && ball.x<first.x+4
    reflection.material.opacity=.48*Math.exp(-.8*Math.abs(ball.y-first.y))
    grains.count=0
    for(const {hit,splash,glow} of ripples){
      const age=t-hit.time
      splash.visible=age>=0 && age<1.45
      if(!splash.visible)continue
      glow.opacity=.94*(1-age/1.45)
      splash.scale.setScalar(.2+age*2.3)
      for(let i=0;i<32;i++){
        const a=i*2.4,r=age*(2+Math.cos(i))
        const y=age*(-hit.vy*(.18+.11*Math.sin(i))-4.905*age)
        if(y<=0)continue
        matrix.makeScale(.036,.056,.036).setPosition(hit.x+r*Math.cos(a)-age,surface+y,hit.z+r*Math.sin(a))
        grains.setMatrixAt(grains.count++,matrix)
      }
    }
    grains.instanceMatrix.needsUpdate=true
  }
}
