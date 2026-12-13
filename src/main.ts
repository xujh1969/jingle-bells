import * as T from 'three'
import {depthOfField} from './focus'
import {world} from './world'
import {camera,frame} from './camera'
import {switchCar,mintAt,mintSpin,lid,boards,keys,deflectors,bellows,lift,relay,rubyAt,rubySpin,glide,goldAt,blueAt,transfer,launch,slope,radius,catchTime,hook,chute,strikers as strikerHits} from './physics'
import {play,pause,resume,ready,recordingStream} from './audio'
import {finale,coda,burst,strikeClear} from './finale'
import {readGift,setupGift} from './gift'
const params=new URLSearchParams(location.search)
if(params.has('name')){
  params.delete('name')
  history.replaceState(null,'',location.pathname+(params.size?'?'+params:'')+location.hash)
}
window.addEventListener('hashchange',()=>location.reload())
const custom=setupGift()
const gift=readGift()
const onlyFinale=params.get('finale')==='1'
const seek=Math.max(0,Number(params.get('t')||0))
const ui=document.querySelector('main')!,btn=document.querySelector<HTMLButtonElement>('#play')!,
  recordBtn=document.querySelector<HTMLButtonElement>('#record')!
const bar=document.querySelector<HTMLElement>('#bar')!,pauseBtn=document.querySelector<HTMLButtonElement>('#pause')!,
  track=document.querySelector<HTMLElement>('#track')!,fill=document.querySelector<HTMLElement>('#fill')!,
  marks=document.querySelector<HTMLElement>('#marks')!,chapter=document.querySelector<HTMLElement>('#chapter')!,
  barToggle=document.querySelector<HTMLButtonElement>('#barToggle')!
// The bar stays out of the way unless it is asked for; the icon toggles it.
barToggle.onclick=()=>{
  bar.hidden=!bar.hidden
  barToggle.setAttribute('aria-pressed',String(!bar.hidden))
}
// The seven movements and the closing reveal, in film time.
const chapters:[string,number][]=[
  ['雪坡与铃台',0],['雪谷琴桥与雪橇',keys[0].hit.time],['钟楼折返',deflectors[0].hit.time],
  ['雪花轮与风箱',catchTime],['牛顿摆与螺旋冰槽',hook],['缆车与弹簧礼盒',chute.hit.time],
  ['雪谷夜行',strikerHits[0].hit.time],['雪夜古堡',coda]
]
const renderer=new T.WebGLRenderer({antialias:true})
renderer.toneMapping=T.ACESFilmicToneMapping
renderer.toneMappingExposure=1.04
document.body.append(renderer.domElement)
const {illuminate,scene,sky,ball,blue,blueGlow,ruby,rubyGlow,mint,light,aura,shade,spray,soft,hemi,sun,key,moon,strikers}=world(renderer)
const render=depthOfField(renderer,scene,camera)
// The greeting rides on the camera, so the camera joins the scene graph.
scene.add(camera)
const {update:ending}=finale(scene,camera,soft,await gift,mint,{hemi,sun,key,moon,light})
const tail=strikers.slice(-2)
let time=0
function draw(t:number){
  time=t
  const gold=goldAt(t),ice=blueAt(t),active=t>=transfer
  const gem=rubyAt(t),passed=t>=relay
  // Past the coda the ball belongs to the net, so the route's free fall stops there.
  const green=mintAt(Math.min(t,coda)),up=t>=switchCar
  mint.position.set(green.x,green.y,green.z)
  mint.quaternion.fromArray(mintSpin(t))
  const p=up?green:passed?gem:active?ice:gold
  const subject=up?mint.position:passed?ruby.position:active?blue.position:ball.position
  ruby.position.set(gem.x,gem.y,gem.z);ruby.quaternion.fromArray(rubySpin(t))
  rubyGlow.position.copy(ruby.position)
  spray(t)
  ball.position.set(gold.x,gold.y,0);ball.rotation.z=-gold.angle
  blue.position.set(ice.x,ice.y,ice.z);blue.rotation.z=-ice.angle
  blueGlow.position.copy(blue.position)
  light.color.set(up?0x49ffbc:passed?0xff3742:active?0x68dfff:0xff8414)
  aura.position.copy(ball.position)
  const board=boards.find(b=>Math.abs(p.x-b.x)<1.6)
  shade.scale.set(1,1,1)
  shade.rotation.x=-Math.PI/2
  shade.visible=t<=launch || !!board
  const tilt=board?.tilt??-slope
  const floor=board?board.y+(p.x-board.x)*Math.tan(tilt):p.y-radius/Math.cos(slope)
  shade.position.set(p.x,floor+.007,0);shade.rotation.z=tilt
  shade.material.opacity=.75*Math.exp(-Math.max(0,p.y-floor-radius))
  let accent=0
  for(const key of keys){
    const age=t-key.hit.time
    if(age>=0 && age<.4)accent+=Math.min(6,key.impulse*.6)*Math.exp(-16*age)
    const dx=p.x-key.x
    if(Math.abs(dx)>.38)continue
    const c=Math.cos(key.bank),s=Math.sin(key.bank)
    const distance=(p.y-key.y)*c+(p.z-key.z)*s
    shade.visible=true
    shade.rotation.z=0
    shade.rotation.x=key.bank-Math.PI/2
    shade.position.set(p.x,p.y-(distance-.006)*c,p.z-(distance-.006)*s)
    shade.scale.set(.54,1,1)
    shade.material.opacity=.86*Math.exp(-5*Math.max(0,distance-radius))*(1-Math.abs(dx)/.38)
  }
  for(const pad of deflectors){
    const age=t-pad.hit.time
    if(age>=0 && age<.4)accent+=7*Math.exp(-15*age)
  }
  for(const b of bellows){
    const dt=t-b.hit.time
    if(dt>=0 && dt<.4)accent+=6*Math.exp(-15*dt)
    const dx=Math.abs(p.x-b.x)
    if(dx>.93)continue
    const height=b.y+lift(t,b.phase,b.rate)
    shade.visible=true
    shade.position.set(p.x,height+.008,p.z)
    shade.material.opacity=.8*Math.exp(-3*Math.max(0,p.y-height-radius))*(1-dx/.93)
  }
  if(t>37.3)shade.visible=false
  light.intensity=.85+accent+boards.reduce((sum,b)=>sum+(t>=b.hit.time?6*Math.exp(-18*(t-b.hit.time)):0),0)
  // The keep, the net and the wide shot's air all live in this scene. The update
  // moves the ball onto the net, so everything that follows the ball comes after.
  ending(t,camera.aspect)
  light.position.copy(subject)
  illuminate(t,subject)
  // The camera has dropped past the last two strikers by now and the wide reveal
  // would only show them floating over the keep.
  if(t>=strikeClear)for(const {stand} of tail)stand.visible=false
  frame(t);sky.position.copy(camera.position);render(subject)
}
// Phone browsers lay the page out in a viewport that can be taller than what is
// visible, so both the canvas and the overlay are sized from the visible area.
const dynamic=CSS.supports('height','100dvh')
function resize(){
  const w=document.documentElement.clientWidth,h=document.documentElement.clientHeight
  if(!dynamic)document.documentElement.style.setProperty('--vh',Math.min(h,innerHeight)+'px')
  renderer.setPixelRatio(Math.min(1.25,devicePixelRatio))
  renderer.setSize(w,h)
  camera.aspect=w/h;camera.updateProjectionMatrix();draw(time)
}
resize()
window.onresize=resize
window.visualViewport?.addEventListener('resize',resize)
// Playback. A seek restarts the source and re-schedules the notes, so the film
// stays a pure function of time and every jump lands on the same picture.
let generation=0,playing=false,paused=false,finish=0,firstPlay=true
// A recording is a real-time capture of the canvas and of the same audio mix.
// The film is a pure function of time, so the file is a faithful copy of the
// run: it starts with the playback and is saved when the song ends. MP4 where
// the browser can encode it, WebM otherwise.
let recorder:MediaRecorder|null=null,recorded:Blob[]=[]
function beginRecording(){
  const canvas=renderer.domElement
  const mixed=new MediaStream([...canvas.captureStream(60).getVideoTracks(),
    ...recordingStream().getAudioTracks()])
  const mime=['video/mp4;codecs=avc1.42E01E,mp4a.40.2','video/mp4',
    'video/webm;codecs=vp9,opus','video/webm;codecs=vp8,opus','video/webm']
    .find(kind=>MediaRecorder.isTypeSupported(kind))
  recorded=[]
  recorder=new MediaRecorder(mixed,{mimeType:mime,videoBitsPerSecond:12e6})
  recorder.ondataavailable=e=>{if(e.data.size)recorded.push(e.data)}
  recorder.start(1000)
}
function saveRecording(){
  const rec=recorder
  recorder=null
  if(!rec||rec.state==='inactive')return
  rec.onstop=()=>{
    const link=document.createElement('a')
    link.href=URL.createObjectURL(new Blob(recorded,{type:rec.mimeType}))
    link.download='jingle-bells.'+(rec.mimeType.includes('mp4')?'mp4':'webm')
    link.click()
    setTimeout(()=>URL.revokeObjectURL(link.href),10000)
  }
  rec.stop()
}
async function start(from:number,exportFilm=false){
  const mine=++generation
  if(exportFilm)beginRecording()
  const clock=await play(from,onlyFinale)
  if(mine!==generation)return
  finish=(await ready).duration-(onlyFinale?coda:0)
  const total=finish+(onlyFinale?coda:0)
  ui.querySelector('header')!.hidden=true
  ui.hidden=true
  barToggle.hidden=false
  playing=true;paused=false;pauseBtn.textContent='❚❚'
  marks.innerHTML=chapters.map(([,at])=>`<i style="left:${(100*at/total).toFixed(2)}%"></i>`).join('')
  function tick(){
    if(mine!==generation)return
    const t=clock(),film=Math.min(t,finish)+(onlyFinale?coda:0)
    draw(film)
    fill.style.width=(100*Math.min(1,film/total))+'%'
    let name=chapters[0][0]
    for(const [label,at] of chapters)if(film>=at)name=label
    chapter.textContent=(recorder?'● ':'')+name
    if(t<finish)requestAnimationFrame(tick)
    else{
      playing=false
      bar.hidden=true;barToggle.hidden=true
      ui.hidden=false;custom.hidden=false;btn.disabled=false;btn.textContent='↻  再听一次'
      recordBtn.disabled=false
      if(exportFilm)saveRecording()
    }
  }
  tick()
}
function togglePause(){
  if(!playing||recorder)return
  paused=!paused
  pauseBtn.textContent=paused?'▶':'❚❚'
  void(paused?pause():resume())
}
pauseBtn.onclick=togglePause
addEventListener('keydown',e=>{
  if(e.code==='Space'&&playing){e.preventDefault();togglePause()}
})
track.onclick=e=>{
  if(!playing||recorder)return
  const box=track.getBoundingClientRect()
  const u=Math.max(0,Math.min(1,(e.clientX-box.left)/box.width))
  start(Math.max(0,u*(finish+(onlyFinale?coda:0))-(onlyFinale?coda:0)))
}
btn.onclick=()=>{
  custom.hidden=true
  btn.disabled=true
  void start(firstPlay?seek:0)
  firstPlay=false
}
recordBtn.onclick=()=>{
  custom.hidden=true
  recordBtn.disabled=true
  void start(0,true)
}
async function init(){
  btn.textContent='加载音乐…'
  await ready
  draw(burst+.7)
  if(!onlyFinale){
    for(const b of boards)draw(b.hit.time+.1)
    draw(bellows[0].hit.time)
    draw(30.45)
    draw(54)
    draw(76.7)
    draw(81)
    draw(105)
    draw(109.5)
    draw(114)
    draw(coda-.2)
    draw(switchCar)
    draw(lid.time)
    draw(relay)
    draw(glide+1)
    draw(deflectors[2].hit.time)
    draw(keys[0].hit.time+.05)
  }
  draw(onlyFinale?coda:0)
  btn.textContent='▶  开始演奏';btn.disabled=false
  if(typeof MediaRecorder!=='undefined'&&
    typeof HTMLCanvasElement.prototype.captureStream==='function')recordBtn.hidden=false
}
init().catch(()=>btn.textContent='音乐加载失败，请刷新')
