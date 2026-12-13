import * as T from 'three'

// Every map is drawn on a canvas at start-up, so the film still ships no image
// files. All noise is seeded and tileable: a replay or a seek looks identical.

// Smooth value noise on a wrapped lattice. The map may be oblong, in which case
// the cells keep their aspect so the grain stays round.
function field(w:number,cx:number,seed:number,h=w,cy=Math.max(1,Math.round(cx*h/w))){
  let s=seed
  const rnd=()=>(s=s*16807%2147483647)/2147483647
  const grid=new Float32Array(cx*cy)
  for(let i=0;i<grid.length;i++)grid[i]=rnd()
  const out=new Float32Array(w*h)
  const at=(i:number,j:number)=>grid[((j%cy+cy)%cy)*cx+((i%cx+cx)%cx)]
  for(let y=0;y<h;y++){
    const fy=y/h*cy,y0=Math.floor(fy),ty=fy-y0,sy=ty*ty*(3-2*ty)
    for(let x=0;x<w;x++){
      const fx=x/w*cx,x0=Math.floor(fx),tx=fx-x0,sx=tx*tx*(3-2*tx)
      out[y*w+x]=(at(x0,y0)*(1-sx)+at(x0+1,y0)*sx)*(1-sy)+(at(x0,y0+1)*(1-sx)+at(x0+1,y0+1)*sx)*sy
    }
  }
  return out
}
function fbm(w:number,seed:number,layers:[number,number][],h=w){
  const out=new Float32Array(w*h)
  let total=0
  layers.forEach(([cells,weight],i)=>{
    const layer=field(w,cells,seed+i*101,h)
    total+=weight
    for(let k=0;k<out.length;k++)out[k]+=layer[k]*weight
  })
  for(let k=0;k<out.length;k++)out[k]/=total
  return out
}
function paint(w:number,fill:(x:number,y:number)=>[number,number,number,number],srgb=false,h=w){
  const canvas=document.createElement('canvas')
  canvas.width=w;canvas.height=h
  const ctx=canvas.getContext('2d')!
  const image=ctx.createImageData(w,h)
  for(let y=0;y<h;y++)for(let x=0;x<w;x++){
    const [r,g,b,a]=fill(x,y),i=(y*w+x)*4
    image.data[i]=r;image.data[i+1]=g;image.data[i+2]=b;image.data[i+3]=a
  }
  ctx.putImageData(image,0,0)
  const map=new T.CanvasTexture(canvas)
  map.wrapS=map.wrapT=T.RepeatWrapping
  map.anisotropy=4
  if(srgb)map.colorSpace=T.SRGBColorSpace
  return map
}
function normalFromHeight(height:Float32Array,w:number,strength:number,h=w){
  const at=(x:number,y:number)=>height[((y+h)%h)*w+((x+w)%w)]
  return paint(w,(x,y)=>{
    const nx=-(at(x+1,y)-at(x-1,y))*strength,ny=-(at(x,y+1)-at(x,y-1))*strength
    const len=Math.hypot(nx,ny,1)
    return [(nx/len*.5+.5)*255,(ny/len*.5+.5)*255,(1/len*.5+.5)*255,255]
  },false,h)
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
// A spider web of rings and spokes, laid out for the ring geometry's planar UVs:
// the outer edge of the ring is the rim of the canvas. The lines are drawn rather
// than thresholded, so they stay smooth however far the camera pulls back.
export function netMap(){
  const size=512,c=size/2
  const canvas=document.createElement('canvas')
  canvas.width=canvas.height=size
  const ctx=canvas.getContext('2d')!
  ctx.strokeStyle='rgb(255,207,115)'
  ctx.lineWidth=3
  // The geometry has eight rings and thirty-two spokes; the rim closes the outside.
  for(let k=1;k<8;k++){ctx.beginPath();ctx.arc(c,c,c*k/8,0,Math.PI*2);ctx.stroke()}
  for(let i=0;i<32;i++){
    const a=i/32*Math.PI*2
    ctx.beginPath();ctx.moveTo(c,c);ctx.lineTo(c+c*Math.cos(a),c+c*Math.sin(a));ctx.stroke()
  }
  const map=new T.CanvasTexture(canvas)
  map.colorSpace=T.SRGBColorSpace
  map.anisotropy=4
  return map
}
// A texture written straight into the pixel buffer: the sheet is large enough
// that a per-pixel array would cost more than the drawing does.
function fill(w:number,h:number,put:(i:number,d:Uint8ClampedArray)=>void,srgb=false){
  const canvas=document.createElement('canvas')
  canvas.width=w;canvas.height=h
  const ctx=canvas.getContext('2d')!
  const image=ctx.createImageData(w,h)
  for(let i=0;i<w*h;i++)put(i,image.data)
  ctx.putImageData(image,0,0)
  const map=new T.CanvasTexture(canvas)
  map.wrapS=map.wrapT=T.ClampToEdgeWrapping
  map.anisotropy=8
  if(srgb)map.colorSpace=T.SRGBColorSpace
  return map
}
function upsample(src:Float32Array,sw:number,sh:number,w:number,h:number){
  const out=new Float32Array(w*h)
  for(let y=0;y<h;y++){
    const fy=y/h*sh,y0=Math.min(sh-1,Math.floor(fy)),ty=fy-y0,y1=Math.min(sh-1,y0+1)
    for(let x=0;x<w;x++){
      const fx=x/w*sw,x0=Math.min(sw-1,Math.floor(fx)),tx=fx-x0,x1=Math.min(sw-1,x0+1)
      out[y*w+x]=(src[y0*sw+x0]*(1-tx)+src[y0*sw+x1]*tx)*(1-ty)+(src[y1*sw+x0]*(1-tx)+src[y1*sw+x1]*tx)*ty
    }
  }
  return out
}
// Streaks that read as running water once they are scrolled along the flow.
export function waterMap(){
  const size=128
  let s=31
  const rnd=()=>(s=s*16807%2147483647)/2147483647
  const cols=Array.from({length:size},()=>rnd()),phase=Array.from({length:size},()=>rnd()*6.283)
  return paint(size,(x,y)=>{
    const v=.5+.5*cols[x]*(.55+.45*Math.sin(y/size*Math.PI*6+phase[x]))
    return [120*v,215*v,255*v,255*(.45+.55*v)]
  },true)
}
// The lake sheet. One texture is stretched over the whole sheet, so nothing on it
// can repeat: broad frost, long shallow scratches, a few cracks and a fine grain.
export function iceSheet(length:number,depth:number){
  const W=2048,H=Math.max(64,Math.round(W*depth/length)),N=W*H
  // The frost is broad, so it is worked out at a quarter of the size and scaled
  // up; only the grain needs every pixel.
  const bw=W>>2,bh=Math.max(16,H>>2)
  const broad=upsample(fbm(bw,61,[[8,1],[20,.5]],bh),bw,bh,W,H)
  const gw=W>>1,gh=Math.max(32,H>>1)
  const grain=upsample(fbm(gw,67,[[80,.5],[200,1]],gh),gw,gh,W,H)
  // Scratches and cracks are drawn, which keeps them crisp and anti-aliased.
  const canvas=document.createElement('canvas')
  canvas.width=W;canvas.height=H
  const ctx=canvas.getContext('2d')!
  let s=71
  const rnd=()=>(s=s*16807%2147483647)/2147483647
  ctx.lineCap='round'
  // A scuffed surface: many hairline scores, then fewer deep ones on top.
  for(let i=0;i<520;i++){
    ctx.strokeStyle=`rgba(255,255,255,${(.03+rnd()*.08).toFixed(3)})`
    ctx.lineWidth=.6+rnd()*.6
    const r=200+rnd()*1900,a=rnd()*Math.PI*2
    ctx.beginPath();ctx.arc(rnd()*W,rnd()*H,r,a,a+.15+rnd()*.7);ctx.stroke()
  }
  for(let i=0;i<150;i++){
    ctx.strokeStyle=`rgba(255,255,255,${(.12+rnd()*.26).toFixed(3)})`
    ctx.lineWidth=.9+rnd()*1.5
    const r=260+rnd()*1700,a=rnd()*Math.PI*2
    ctx.beginPath();ctx.arc(rnd()*W,rnd()*H,r,a,a+.2+rnd()*.9);ctx.stroke()
  }
  for(let i=0;i<6;i++){
    let x=rnd()*W,y=rnd()*H,a=rnd()*Math.PI*2
    ctx.strokeStyle='rgba(255,255,255,.5)';ctx.lineWidth=1.2
    ctx.beginPath();ctx.moveTo(x,y)
    for(let k=0;k<16;k++){a+=(rnd()-.5)*.8;x+=Math.cos(a)*24;y+=Math.sin(a)*24;ctx.lineTo(x,y)}
    ctx.stroke()
  }
  const ink=ctx.getImageData(0,0,W,H).data
  const marks=new Float32Array(N),height=new Float32Array(N)
  for(let i=0;i<N;i++){
    marks[i]=ink[i*4+3]/255
    height[i]=broad[i]*.5+grain[i]*.12-marks[i]*.34
  }
  const smooth=(a:number,b:number,v:number)=>{const t=Math.min(1,Math.max(0,(v-a)/(b-a)));return t*t*(3-2*t)}
  const map=fill(W,H,(i,d)=>{
    const frost=smooth(.5,.74,broad[i]),score=marks[i],tone=.84+.12*grain[i]+.2*frost,j=i*4
    d[j]=Math.min(255,216*tone+39*frost);d[j+1]=Math.min(255,236*tone+19*frost)
    d[j+2]=Math.min(255,255*tone);d[j+3]=255*(.36+.26*frost+.34*score)
  },true)
  const normal=fill(W,H,(i,d)=>{
    const x=i%W,y=(i-x)/W,j=i*4
    const nx=-(height[y*W+(x+1)%W]-height[y*W+(x+W-1)%W])*9
    const ny=-(height[((y+1)%H)*W+x]-height[((y+H-1)%H)*W+x])*9
    const len=Math.hypot(nx,ny,1)
    d[j]=(nx/len*.5+.5)*255;d[j+1]=(ny/len*.5+.5)*255;d[j+2]=(1/len*.5+.5)*255;d[j+3]=255
  })
  const rough=fill(W,H,(i,d)=>{
    const v=255*(.12+.3*smooth(.5,.74,broad[i])+.3*marks[i]+.08*grain[i]),j=i*4
    d[j]=d[j+1]=d[j+2]=v;d[j+3]=255
  })
  return {map,normal,rough}
}
