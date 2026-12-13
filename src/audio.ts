import music from '../jingle-bells.mp3?url'
import {skips,harpTimes,climbNotes,uphill,strikers,chute,loadCar,brake,chime,lid,pop,boards,transfer,keys,deflectors,catchTime,detach,bellows,rider,takeoff,hook,relay,unhook,glide,exitIce,sample} from './physics'
import {coda} from './finale'
import {camera,frame} from './camera'
const context=new AudioContext()
const ready=fetch(music).then(r=>r.arrayBuffer()).then(data=>context.decodeAudioData(data))
// A generated impulse response gives the hits the open air of the valley. The
// tail darkens as it decays, so it never sounds like a metallic plate.
function impulse(seconds:number){
  const rate=context.sampleRate,length=Math.floor(rate*seconds)
  const buffer=context.createBuffer(2,length,rate)
  for(let channel=0;channel<2;channel++){
    const data=buffer.getChannelData(channel)
    let seed=7919+channel*104729,last=0
    for(let i=0;i<length;i++){
      seed=seed*16807%2147483647
      const t=i/length,noise=seed/2147483647*2-1
      last+=(noise-last)*(.55-.45*t)
      data[i]=last*(1-t)**2.6*(i<rate*.012?i/(rate*.012):1)
    }
  }
  return buffer
}
const reverb=context.createConvolver()
reverb.buffer=impulse(2.1)
const wet=context.createGain()
wet.gain.value=.25
reverb.connect(wet).connect(context.destination)
// While a film is being recorded, the whole mix is mirrored into the recorder's
// own destination, so the file carries exactly what the speakers hear: the dry
// song, the struck notes and the reverb tail.
let tap:MediaStreamAudioDestinationNode|null=null
export function recordingStream():MediaStream{
  if(!tap){
    tap=context.createMediaStreamDestination()
    wet.connect(tap)
  }
  return tap.stream
}
// Where the ball sits on screen at the moment of a hit decides its stereo position.
// The follow camera keeps the ball near the middle, so the offset is widened to
// stay audible; the direction is still the real on-screen one.
function panAt(time:number){
  frame(time)
  camera.updateMatrixWorld()
  const p=sample(time)
  const clip=camera.position.clone().set(p.x,p.y,p.z).project(camera)
  return Math.max(-1,Math.min(1,clip.x*2.2))
}
// A seek starts a new source and a new note bus, so the notes already scheduled
// for the old position fall silent instead of firing at the wrong moment.
let song:AudioBufferSourceNode|null=null
let bus:GainNode|null=null
let voices:OscillatorNode[]=[]
export const pause=()=>context.suspend()
export const resume=()=>context.resume()
export async function play(from=0,onlyFinale=false){
  await context.resume()
  try{song?.stop()}catch{}
  for(const voice of voices)try{voice.stop()}catch{}
  voices=[]
  bus?.disconnect()
  const output=context.createGain()
  output.connect(context.destination)
  output.connect(reverb)
  if(tap)output.connect(tap)
  bus=output
  const source=context.createBufferSource(),gain=context.createGain()
  source.buffer=await ready
  // The recording stays dry; only the synthesised hits go through the reverb bus.
  source.connect(gain).connect(context.destination)
  if(tap)gain.connect(tap)
  const start=context.currentTime+.08
  gain.gain.setValueAtTime(onlyFinale?0:.8,start)
  if(onlyFinale)gain.gain.linearRampToValueAtTime(.8,start+.16)
  source.start(start,(onlyFinale?coda:0)+from)
  song=source
  // Notes are placed in film time; the finale-only mode starts the player at the coda.
  const shift=onlyFinale?coda:0
  function note(time:number,hz:number,level:number,duration:number){
    const at=time-shift
    if(at<from)return
    const t=start+(at-from)
    const pan=context.createStereoPanner()
    pan.pan.value=panAt(time)
    pan.connect(output)
    for(const ratio of [1,2.01,3.04]){
      const osc=context.createOscillator(),env=context.createGain()
      osc.frequency.value=hz*ratio
      env.gain.setValueAtTime(0,t)
      env.gain.linearRampToValueAtTime(level*1.25/ratio,t+.003)
      env.gain.exponentialRampToValueAtTime(.0001,t+duration)
      osc.connect(env).connect(pan)
      osc.start(t);osc.stop(t+duration+.01)
      voices.push(osc)
    }
  }
  boards.forEach(({hit},i)=>note(hit.time,[440,440,698.46,523.25,698.46][i],.078,.43))
  for(const {hit,hz} of strikers)note(hit.time,hz,.035,.32)
  harpTimes.forEach((t,i)=>note(t,[523.25,587.33,698.46,784,880][i],.032,.5))
  climbNotes.forEach((t,i)=>{
    const pitch=[349.23,392,440,523.25,587.33,698.46,784,880][i]
    note(t,pitch,.035,.42)
    if(i<climbNotes.length-1)note(uphill.start+uphill.finish-t,pitch,.026,.35)
  })
  skips.forEach(({hit},i)=>note(hit.time,[523.25,698.46,784,880,1046.5,1396.9][i],.049-i*.004,.48))
  note(transfer,880,.078,.43)
  note(rider.time,220,.032,.16)
  note(takeoff,440,.035,.32)
  note(hook,440,.033,.16)
  note(relay,880,.083,.7)
  note(unhook,1046.5,.046,.46)
  note(glide,392,.032,.27)
  note(exitIce,784,.062,.65)
  note(chute.hit.time,1046.5,.055,.36)
  note(loadCar.time,196,.082,.24)
  note(brake,523.25,.04,.15)
  note(chime.hit.time,698.46,.071,.55)
  note(lid.time,220,.062,.33)
  note(pop,784,.05,.42)
  note(catchTime,523.25,.08,.32)
  for(const [i,hz] of [880,784,698.46].entries())note(catchTime+(i+1)*(detach-catchTime)/4,hz,.027,.18)
  note(detach,587.33,.068,.52)
  for(const {hit,hz,impulse} of [...keys,...deflectors,...bellows]){
    const strength=Math.min(1,impulse/10)
    note(hit.time,hz,.029+.042*strength,.16+.26*strength)
  }
  return ()=>Math.max(0,context.currentTime-start-(context.outputLatency||0))+from
}
export {ready}

