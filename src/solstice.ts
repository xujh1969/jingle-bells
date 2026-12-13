import * as T from 'three'
import {blueAngle,rubyAngle,cradle,radius,relay,spiral,glide,exitIce,sweep,rubyAt} from './physics'

export function solstice(scene:T.Scene,soft:T.Texture){
  const brass=new T.MeshStandardMaterial({color:0xffb748,metalness:.79,roughness:.25})
  const pine=new T.MeshStandardMaterial({color:0x005746,roughness:.58})
  const white=new T.MeshStandardMaterial({color:0xcdeaff})
  const red=new T.MeshStandardMaterial({color:0xcf102e,metalness:.38,roughness:.22})
  const glow=new T.MeshBasicMaterial({color:0xffdf8a,toneMapped:false})
  const cube=new T.BoxGeometry(),ball=new T.SphereGeometry(1,32,24)
  const rod=new T.CylinderGeometry(1,1,1,16)
  function add(parent:T.Object3D,geo:T.BufferGeometry,mat:T.Material,x:number,y:number,z:number,w:number,h=w,d=w){
    const mesh=new T.Mesh(geo,mat)
    mesh.position.set(x,y,z);mesh.scale.set(w,h,d);parent.add(mesh)
    return mesh
  }
  const starPath=new T.Shape()
  for(let i=0;i<=10;i++){
    const a=i*Math.PI/5,r=i%2?.44:1
    const x=r*Math.sin(a),y=r*Math.cos(a)
    if(i===0)starPath.moveTo(x,y)
    else starPath.lineTo(x,y)
  }
  const star=new T.ExtrudeGeometry(starPath,{depth:.14,bevelSize:.05,bevelThickness:.05,bevelSegments:2})
  const {x,y,z,arm}=cradle
  add(scene,cube,pine,x-4*radius,y,z,6.1,.42,1.44)
  add(scene,cube,brass,x-4*radius,y,z+.72,6.22,.12,.06)
  for(const side of [-1,1]){
    add(scene,rod,brass,x-4*radius+side*2.67,y+9,z,.065,18,.065)
    add(scene,star,glow,x-4*radius+side*2.67,y,z+.8,.29)
  }
  const forks:T.Group[]=[]
  for(let j=0;j<5;j++){
    const fork=new T.Group()
    scene.add(fork);fork.position.set(x-j*2*radius,y,z)
    for(const side of [-1,1]){
      add(fork,rod,brass,0,-arm/2,side*.55,.028,arm,.028)
      add(fork,ball,brass,0,-arm,side*.52,.088)
    }
    add(fork,rod,brass,0,0,0,.16,1.66,.16).rotation.x=Math.PI/2
    if(j>0 && j<4){
      add(fork,ball,j===2?brass:white,0,-arm,0,radius)
      add(fork,star,red,0,-arm,radius,.20)
    }
    forks.push(fork)
  }
  // Sweep the ice cross-section in the local normal plane of the ball path.
  const vertices:number[]=[],indices:number[]=[],rails=[[],[]] as T.Vector3[][]
  const sections=240,segments=24
  for(let i=0;i<=sections;i++){
    const t=glide+(exitIce-glide)*i/sections
    const p=rubyAt(t),a=sweep(t),grade=Math.atan2(-p.vy,Math.hypot(p.vx,p.vz))
    const c=Math.cos(a),s=Math.sin(a)
    for(let j=0;j<=segments;j++){
      const u=(j/segments-.5)*Math.PI*1.14
      const across=radius*Math.sin(u),down=radius*Math.cos(u)
      const v=new T.Vector3(p.x+s*across+c*Math.sin(grade)*down,p.y-Math.cos(grade)*down,
        p.z-c*across+s*Math.sin(grade)*down)
      vertices.push(v.x,v.y,v.z)
      if(j===0||j===segments)rails[j===0?0:1].push(v.lerp(new T.Vector3(p.x,p.y,p.z),-.1))
      if(i&&j){
        const k=i*(segments+1)+j
        indices.push(k-1,k,k-segments-1,k-1,k-segments-1,k-segments-2)
      }
    }
  }
  const channel=new T.BufferGeometry()
  channel.setAttribute('position',new T.Float32BufferAttribute(vertices,3))
  channel.setIndex(indices);channel.computeVertexNormals()
  const glass=new T.MeshStandardMaterial({color:0x58c8e9,roughness:.18,metalness:.33,
    side:T.DoubleSide,transparent:true,opacity:.47,depthWrite:false})
  scene.add(new T.Mesh(channel,glass))
  for(const rail of rails)scene.add(new T.Mesh(new T.TubeGeometry(new T.CatmullRomCurve3(rail),320,.037,8),brass))

  const tree=new T.Group();scene.add(tree)
  tree.position.set(spiral.x,spiral.y,spiral.z)
  add(tree,rod,brass,0,-28,0,.76,42,.76)
  // Scalloped boughs keep the tier edges readable from above.
  const cone=new T.ConeGeometry(1,1,96,6)
  const pos=cone.attributes.position
  for(let i=0;i<pos.count;i++){
    const u=pos.getX(i),v=pos.getZ(i),d=Math.hypot(u,v),a=Math.atan2(v,u)
    const tip=Math.cos(16*a)*.5+.5
    const k=.8+.2*d+.055*tip*d
    pos.setXYZ(i,u*k,pos.getY(i)-.11*tip*d*d,v*k)
  }
  cone.computeVertexNormals()
  const haloPositions:number[]=[]
  const baubles=new T.InstancedMesh(new T.SphereGeometry(1,14,10),red,60)
  const bulbs=new T.InstancedMesh(new T.SphereGeometry(1,10,8),glow,210)
  const matrix=new T.Matrix4()
  for(let i=0;i<6;i++){
    const r=5.4-i*.77,h=-8+i*2.05
    add(tree,cone,pine,0,h,0,r,5.5,r).rotation.y=i*.21
    add(tree,cone,white,0,h+.39,0,r*.82,4.77,r*.82).rotation.y=i*.21
    for(let j=0;j<10;j++){
      const a=j*Math.PI/5+i
      baubles.setMatrixAt(i*10+j,matrix.makeScale(.205,.205,.205).setPosition(Math.cos(a)*r*.865,h-1.87,Math.sin(a)*r*.865))
    }
    for(let j=0;j<35;j++){
      const a=2*Math.PI*j/35,drop=.24*Math.cos(5*a)
      const d=r*(.95-drop/5.5)+.1
      haloPositions.push(Math.cos(a)*d,h-2.27+drop,Math.sin(a)*d)
      bulbs.setMatrixAt(i*35+j,matrix.makeScale(.13,.13,.13).setPosition(Math.cos(a)*d,h-2.27+drop,Math.sin(a)*d))
    }
  }
  const halos=new T.BufferGeometry()
  halos.setAttribute('position',new T.Float32BufferAttribute(haloPositions,3))
  tree.add(baubles,bulbs,new T.Points(halos,new T.PointsMaterial({
    map:soft,size:1.32,color:0xffac37,blending:T.AdditiveBlending,transparent:true,depthWrite:false
  })))
  for(let i=0;i<8;i++){
    const a=(i+.5)*Math.PI/4
    const brace=new T.Group()
    tree.add(brace)
    brace.rotation.y=-a
    add(brace,cube,brass,0,-spiral.pitch*a-.59,spiral.run/2,.115,.17,spiral.run+.32)
    add(brace,rod,brass,0,-spiral.pitch*a-.51,spiral.run,.18,.11,.18)
  }
  const crown=add(tree,star,glow,0,5.85,0,1)
  const marker=new T.PointLight(0xffac3d,0,6)
  marker.position.set(0,5.7,1);tree.add(marker)
  const shine=new T.PointLight(0xffdb92,0,4)
  shine.position.set(x-4*radius,y-arm,z+1);scene.add(shine)
  return (t:number)=>{
    forks[0].rotation.z=blueAngle(t)
    forks[4].rotation.z=rubyAngle(t)
    shine.intensity=12*Math.exp(-Math.abs(t-relay)*21)
    const phase=sweep(t)
    bulbs.count=Math.round(210*phase/(Math.PI*2))
    halos.setDrawRange(0,bulbs.count)
    crown.material=t>=42.47?glow:brass
    marker.intensity=t>=42.47?24:0
  }
}

