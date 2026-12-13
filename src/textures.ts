import * as T from 'three'

// Every map is drawn on a canvas at start-up, so the film still ships no image
// files. All noise is seeded and tileable: a replay or a seek looks identical.

// Smooth value noise on a wrapped lattice.
function field(size:number,cells:number,seed:number){
  let s=seed
  const rnd=()=>(s=s*16807%2147483647)/2147483647
  const grid=new Float32Array(cells*cells)
  for(let i=0;i<grid.length;i++)grid[i]=rnd()
  const out=new Float32Array(size*size)
  const at=(i:number,j:number)=>grid[((j%cells+cells)%cells)*cells+((i%cells+cells)%cells)]
  for(let y=0;y<size;y++){
    const fy=y/size*cells,y0=Math.floor(fy),ty=fy-y0,sy=ty*ty*(3-2*ty)
    for(let x=0;x<size;x++){
      const fx=x/size*cells,x0=Math.floor(fx),tx=fx-x0,sx=tx*tx*(3-2*tx)
      out[y*size+x]=(at(x0,y0)*(1-sx)+at(x0+1,y0)*sx)*(1-sy)+(at(x0,y0+1)*(1-sx)+at(x0+1,y0+1)*sx)*sy
    }
  }
  return out
}
function fbm(size:number,seed:number,layers:[number,number][]){
  const out=new Float32Array(size*size)
  let total=0
  layers.forEach(([cells,weight],i)=>{
    const layer=field(size,cells,seed+i*101)
    total+=weight
    for(let k=0;k<out.length;k++)out[k]+=layer[k]*weight
  })
  for(let k=0;k<out.length;k++)out[k]/=total
  return out
}
function paint(size:number,fill:(x:number,y:number)=>[number,number,number,number],srgb=false){
  const canvas=document.createElement('canvas')
  canvas.width=canvas.height=size
  const ctx=canvas.getContext('2d')!
  const image=ctx.createImageData(size,size)
  for(let y=0;y<size;y++)for(let x=0;x<size;x++){
    const [r,g,b,a]=fill(x,y),i=(y*size+x)*4
    image.data[i]=r;image.data[i+1]=g;image.data[i+2]=b;image.data[i+3]=a
  }
  ctx.putImageData(image,0,0)
  const map=new T.CanvasTexture(canvas)
  map.wrapS=map.wrapT=T.RepeatWrapping
  map.anisotropy=4
  if(srgb)map.colorSpace=T.SRGBColorSpace
  return map
}
function normalFromHeight(height:Float32Array,size:number,strength:number){
  const at=(x:number,y:number)=>height[((y+size)%size)*size+((x+size)%size)]
  return paint(size,(x,y)=>{
    const nx=-(at(x+1,y)-at(x-1,y))*strength,ny=-(at(x,y+1)-at(x,y-1))*strength
    const len=Math.hypot(nx,ny,1)
    return [(nx/len*.5+.5)*255,(ny/len*.5+.5)*255,(1/len*.5+.5)*255,255]
  })
}

// Powder: a fine grain normal, a matching roughness and a sparse random field the
// shader thresholds against the view direction, so the glints travel with the camera.
export function snowMaps(){
  const size=256,height=fbm(size,11,[[8,1],[16,.7],[32,.5],[64,.35]])
  let s=97
  const rnd=()=>(s=s*16807%2147483647)/2147483647
  return {
    normal:normalFromHeight(height,size,9),
    rough:paint(size,(x,y)=>{const v=190+height[y*size+x]*65;return [v,v,v,255]}),
    sparkle:paint(64,()=>{const v=rnd()*255;return [v,v,v,255]})
  }
}
// Lathe-turned metal: the roughness runs in streaks along the surface.
export function brushedMap(){
  const size=128
  let s=23
  const rnd=()=>(s=s*16807%2147483647)/2147483647
  const row=Array.from({length:size},()=>rnd())
  return paint(size,(x,y)=>{const v=182+73*(row[y]*.72+rnd()*.28);return [v,v,v,255]})
}
// One lit pane with mullions and a soft falloff towards the sill.
export function paneMap(){
  const size=64
  let s=53
  const rnd=()=>(s=s*16807%2147483647)/2147483647
  return paint(size,(x,y)=>{
    const u=x/size,v=y/size
    if(Math.abs(u-.5)<.06||Math.abs(v-.34)<.05||Math.abs(v-.68)<.05)return [46,30,22,255]
    const glow=(1-.3*v)*(.88+.12*rnd())
    return [255*glow,236*glow,198*glow,255]
  },true)
}
// Slow ripples for the ice trough and the lake sheet.
export function iceNormal(){
  const size=256
  return normalFromHeight(fbm(size,41,[[4,1],[8,.6],[16,.35]]),size,5)
}
// A woven trampoline instead of a wireframe.
export function netMap(){
  const size=256
  return paint(size,(x,y)=>{
    const u=x/size*14,v=y/size*14
    const line=Math.min(Math.abs(u-Math.round(u)),Math.abs(v-Math.round(v)))
    return [255,207,115,line<.075?255:0]
  },true)
}
