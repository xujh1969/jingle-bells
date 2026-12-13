import music from '../jingle-bells.mp3?url'
import {skips,harpTimes,climbNotes,uphill,strikers,chute,loadCar,brake,chime,lid,pop,boards,transfer,keys,deflectors,catchTime,detach,bellows,rider,takeoff,hook,relay,unhook,glide,exitIce} from './physics'
import {coda} from './finale'
const context=new AudioContext()
const ready=fetch(music).then(r=>r.arrayBuffer()).then(data=>context.decodeAudioData(data))
export async function play(onlyFinale=false){
  await context.resume()
  const song=context.createBufferSource(),gain=context.createGain()
  song.buffer=await ready
  song.connect(gain).connect(context.destination)
  const start=context.currentTime+.08
  gain.gain.setValueAtTime(onlyFinale?0:.8,start)
  if(onlyFinale)gain.gain.linearRampToValueAtTime(.8,start+.16)
  song.start(start,onlyFinale?coda:0)
  const clock=()=>Math.max(0,context.currentTime-start-(context.outputLatency||0))
  if(onlyFinale)return clock
  function note(time:number,hz:number,level:number,duration:number){
    const t=start+time
    for(const ratio of [1,2.01,3.04]){
      const osc=context.createOscillator(),env=context.createGain()
      osc.frequency.value=hz*ratio
      env.gain.setValueAtTime(0,t)
      env.gain.linearRampToValueAtTime(level/ratio,t+.003)
      env.gain.exponentialRampToValueAtTime(.0001,t+duration)
      osc.connect(env).connect(context.destination)
      osc.start(t);osc.stop(t+duration+.01)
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
  return clock
}
export {ready}

