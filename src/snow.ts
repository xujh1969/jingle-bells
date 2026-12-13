import * as T from 'three'
import {drums,give,length,radius,slope} from './physics'
import {snowMaps} from './textures'

// The contact plane is the resting height of the membrane beneath the powder.
export function snowCover(scene:T.Scene){
  const maps=snowMaps()
  const material=new T.MeshStandardMaterial({color:0xe4efff,roughness:.84,vertexColors:true,
    normalMap:maps.normal,roughnessMap:maps.rough})
  material.normalScale.set(.55,.55)
  // Glints: a sparse random field thresholded against the view direction, so the
  // bright specks travel across the powder as the camera moves.
  material.onBeforeCompile=shader=>{
    shader.uniforms.sparkle={value:maps.sparkle}
    shader.fragmentShader='uniform sampler2D sparkle;\n'+shader.fragmentShader.replace('#include <emissivemap_fragment>',`#include <emissivemap_fragment>
      {
        float grain=texture2D(sparkle,vNormalMapUv*4.).r;
        float phase=fract(grain*97.+dot(normalize(vViewPosition),vec3(9.1,5.7,3.3))*3.);
        totalEmissiveRadiance+=vec3(.78,.88,1.)*smoothstep(.988,1.,phase)*.9;
      }`)
  }
  function cover(geometry:T.BufferGeometry,x:number,y:number,tilt:number,drum?:typeof drums[number]){
    geometry.rotateX(-Math.PI/2)
    const mesh=new T.Mesh(geometry,material)
    mesh.position.set(x,y,0)
    mesh.rotation.z=tilt
    mesh.receiveShadow=true
    scene.add(mesh)
    const pos=geometry.attributes.position
    // Tile the maps in metres instead of stretching one copy over the whole track.
    const uv=geometry.attributes.uv
    for(let i=0;i<pos.count;i++)uv.setXY(i,pos.getX(i)/2,pos.getZ(i)/2)
    const color=new T.BufferAttribute(new Float32Array(pos.count*3),3)
    geometry.setAttribute('color',color)
    const impact=drum?(drum.hit.vx*Math.sin(tilt)-drum.hit.vy*Math.cos(tilt))/10:1
    // A fraction of the lost normal kinetic energy excites the lowest mode.
    const speed=drum?10*impact*Math.sqrt(.72*(1-drum.e**2)):0
    const depth=drum ? .092*impact : .066
    const width=drum ? .38*impact : .24
    const offset=drum?(drum.hit.x+radius*Math.sin(tilt)-x)/Math.cos(tilt):0
    const powder=new Float32Array(pos.count)
    for(let i=0;i<pos.count;i++){
      const u=pos.getX(i),v=pos.getZ(i)
      const grain=Math.sin(51*u+17*v)*Math.cos(63*v-21*u)
      const edge=drum?Math.hypot(u,v)/1.55:Math.max(Math.abs(v)/1.28,(u+4)/(length+4),-u/4)
      const bank=drum?0:Math.exp(-(((Math.abs(v)-1.12)/.135)**2))*(.07+.028*Math.sin(5*u+v)+.017*Math.cos(11*u))
      powder[i]=(bank+depth+.006*grain+.009*Math.sin(6*u)*Math.cos(9*v))*(1-T.MathUtils.smoothstep(edge,.91,1))
    }
    const normal=geometry.attributes.normal
    const n=new T.Vector3()
    let previous=-Infinity
    return (t:number,distance:number)=>{
      const age=drum?t-drum.hit.time:0
      // The drum gives under the ball, and the powder goes down with it.
      if(drum){
        const press=give(age,10*impact)
        mesh.position.set(x-Math.sin(tilt)*press,y+Math.cos(tilt)*press,0)
      }
      const progress=drum?(age<0?-1:Math.min(.56,age)):Math.min(length,distance)
      if(progress===previous)return
      // Only the moving tip of the track changes. Include the old tip on seek/replay.
      const from=Math.min(previous,progress),to=Math.max(previous,progress)+width*3
      const full=drum || !Number.isFinite(previous)
      previous=progress
      const displacement=age>0 && age<.56 ? -speed/40*Math.exp(-10*age)*Math.sin(40*age) : 0
      for(let i=0;i<pos.count;i++){
        const u=pos.getX(i),v=pos.getZ(i)
        if(!full && (u<from || u>to || Math.abs(v)>width*3))continue
        const dx=drum?u-offset:u-T.MathUtils.clamp(u,0,progress)
        const r=Math.hypot(dx,v)/width
        const pressed=age<0?0:1
        const dent=pressed*(1-T.MathUtils.smoothstep(r,0,1.2))
        const ridge=pressed*Math.exp(-((r-1.18)**2)*14)
        const mode=1-(u*u+v*v)/(1.55*1.55)
        pos.setY(i,powder[i]*(1-dent)+depth*.45*ridge+displacement*mode*mode)
        color.setXYZ(i,1-.73*dent,1-.54*dent,1-.29*dent)
      }
      pos.needsUpdate=color.needsUpdate=true
      if(full || !(geometry instanceof T.PlaneGeometry)){
        geometry.computeVertexNormals()
        return
      }
      // Sum the area-weighted normals of the adjacent grid triangles only.
      const {widthSegments:cols,heightSegments:rows,width:w,height:h}=geometry.parameters
      const dx=w/cols,dz=h/rows,stride=cols+1
      const left=Math.max(0,Math.floor((from+4)/dx)-1)
      const right=Math.min(cols,Math.ceil((to+4)/dx)+1)
      const band=Math.ceil(width*3/dz)+1
      for(let row=rows/2-band;row<=rows/2+band;row++){
        for(let col=left;col<=right;col++){
          const i=row*stride+col
          const u=pos.getY(i-stride),d=pos.getY(i+stride),p=pos.getY(i)
          const l=pos.getY(i-1),dl=pos.getY(i+stride-1)
          n.set((2*(l-p)+dl-d)/dx,3,(l-dl+u-d)/dz)
          if(col<cols){
            const r=pos.getY(i+1),ur=pos.getY(i-stride+1)
            n.x+=(2*(p-r)+u-ur)/dx
            n.y+=3
            n.z+=(ur-r+u-d)/dz
          }
          n.normalize()
          normal.setXYZ(i,n.x,n.y,n.z)
        }
      }
      normal.needsUpdate=true
    }
  }
  const slopeCover=cover(new T.PlaneGeometry(length+4,2.56,300,64).translate(length/2-2,0,0),
    -radius*Math.sin(slope),-radius*Math.cos(slope),-slope)
  const heads=drums.map(d=>cover(new T.RingGeometry(0,1.55,96,48),d.x,d.y,d.tilt,d))
  return (time:number,ballX:number)=>{
    slopeCover(time,ballX/Math.cos(slope))
    for(const head of heads)head(time,0)
  }
}
