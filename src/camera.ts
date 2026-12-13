import {PerspectiveCamera,MathUtils,Vector3} from 'three'
import {loadCar,gap,switchCar,sample,boards,transfer,radius,relay,cradle,spiral,keys,deflectors,bellows,strikers} from './physics'
import {coda,finaleView,impact,burst} from './finale'
// The far plane has to cover the valley behind the keep in the closing wide shot,
// where the fog is thin enough to show it.
export const camera=new PerspectiveCamera(47,1,.06,400)
const look=new Vector3()
// Every impact kicks the camera. The offset is computed from the impact clock, so
// a seek or a replay reproduces exactly the same motion.
const kicks:[number,number][]=[]
for(const b of boards)kicks.push([b.hit.time,.12])
for(const k of keys)kicks.push([k.hit.time,.05])
for(const d of deflectors)kicks.push([d.hit.time,.07])
for(const b of bellows)kicks.push([b.hit.time,.07])
for(const s of strikers)kicks.push([s.hit.time,.06])
for(const [time,power] of [[transfer,.14],[relay,.18],[impact,.2],[burst,.26]])kicks.push([time,power])
function kickAt(t:number){
  let power=0
  for(const [time,amount] of kicks){
    const dt=t-time
    if(dt>=0&&dt<.5)power+=amount*Math.exp(-9*dt)
  }
  return power
}
// The jolt is an angle, not a distance: a fixed offset would vanish in the wide
// finale shot and swamp the close-ups. 0.0734 is tan(4.2 deg), so power 1 turns
// the view by 4.2 degrees whatever the camera distance is.
const aim=new Vector3()
function applyKick(t:number,target:Vector3){
  const power=kickAt(t)
  if(power<1e-4)return
  const reach=camera.position.distanceTo(target)*power*.0734
  camera.position.x+=reach*Math.sin(t*61)
  camera.position.y+=reach*Math.cos(t*53)
}
export function frame(t:number){
  // From the coda the same camera carries on into the wide reveal.
  if(t>=coda){
    finaleView(t,camera.position,look)
    applyKick(t,look)
    camera.lookAt(look)
    return
  }
  const wide=Math.min(1,t/3)
  // Average the view over a short shutter window without filtering the ball.
  let y=0,x=0,z=0
  for(let i=-6;i<=6;i++){
    const at=t+i*.05,p=sample(at)
    z+=p.z/13
    y+=p.y/13
    x+=(p.x-(at>=transfer?2*radius:0)+(at>=relay?8*radius:0)+(at>=switchCar?gap:0))/13
  }
  let dive=0
  for(const {hit} of boards) dive+=Math.exp(-(((t-hit.time+.54)/.38)**2))
  const f=Math.max(0,Math.min(1,(t-12)/1.15))
  const mix=f*f*(3-2*f)
  const descent=MathUtils.smoothstep(t,22.27,23.64)
  const left=MathUtils.smoothstep(t,25.5,27)
  const lock=descent*(1-left)
  const wheelView=MathUtils.smoothstep(t,29,30.12)*(1-MathUtils.smoothstep(t,31.15,32.15))
  const low=MathUtils.smoothstep(t,31.7,32.85)
  const ride=MathUtils.smoothstep(t,14.15,15.35)*(1-MathUtils.smoothstep(t,16.12,17.44))
  const lob=MathUtils.smoothstep(t,14.73,15.67)*(1-MathUtils.smoothstep(t,16.24,17.16))
  const jump=Math.exp(-(((t-17.42)/.63)**2))
  const dist=(6+wide*4.5+Math.sin(t*2)*.55+dive*2.1-mix*2.35+lock*6+left*1.2+wheelView*3-low*.85-ride*2.15+lob*9+jump*.6)*Math.max(1,1.32/camera.aspect)
  // Keep the short hops broadside. Average the heading across several notes.
  const from=sample(t-.8),to=sample(t+.8)
  const heading=Math.atan2(to.z-from.z,to.x-from.x)
  const approach=Math.exp(-(((t-23.58)/.68)**2))
  const yaw=(1-mix)*(-.57+.41*wide-.39*Math.sin(t*1.8)-dive*.25)-mix*(1-descent)*.8*heading+left*.25-.48*approach-.56*jump-.36*wheelView+.22*low*Math.sin(1.42*(t-32))
  const u=Math.min(1,Math.max(0,(t-transfer+.26)/.52))
  x+=2*radius*u*u*(3-2*u)+.48+.96*wide+dive*.84
  y+=.48*(1-wide)-wide*.6-dive*1.43
  // Keep both walls in view while the ball crosses the shaft.
  x=MathUtils.lerp(x-2.8*left,142,lock)
  y=MathUtils.lerp(y,-51.65,.54*lock)
  z=MathUtils.lerp(z,9,lock)
  x=MathUtils.lerp(x,114.4,wheelView*.72)
  y=MathUtils.lerp(y,-64.65,wheelView*.64)
  y-=low*.7+lob*2.42
  x-=8*radius*MathUtils.smoothstep(t,relay-.32,relay+.32)
  const hand=MathUtils.smoothstep(t,37.04,37.93)*(1-MathUtils.smoothstep(t,38.39,39.25))
  const high=MathUtils.smoothstep(t,40.23,41.62)*(1-MathUtils.smoothstep(t,43.14,44.48))
  x=MathUtils.lerp(x,cradle.x-4*radius,hand)
  y=MathUtils.lerp(y,cradle.y-3.98,hand)
  x=MathUtils.lerp(x,spiral.x,.76*high)
  z=MathUtils.lerp(z,spiral.z,.76*high)
  const lift=.26-.01*wide+.32*Math.exp(-(((t-1.84)/.86)**2))+.09*Math.sin(t*2.4)+.24*dive
  camera.position.set(x+dist*Math.sin(yaw),y+dist*((1-mix)*lift+mix*(.32-.19*lock+.29*approach-.21*wheelView-.12*low)),z+dist*Math.cos(yaw))
  camera.position.x-=hand*dist*Math.sin(yaw)
  camera.position.z+=hand*4+high*(4-10*Math.exp(-(((t-42.44)/.99)**2)))
  camera.position.y+=high*24-hand*1.65
  const car=MathUtils.smoothstep(t,44.58,45.16)*(1-MathUtils.smoothstep(t,45.81,46.46))
  const next=MathUtils.smoothstep(t,44.12,44.95)
  x-=gap*MathUtils.smoothstep(t,45.04,46.07)
  x=MathUtils.lerp(x,loadCar.x-gap/2,car)
  y=MathUtils.lerp(y,loadCar.y-2.65,car*MathUtils.smoothstep(t,44.95,45.36)*(1-MathUtils.smoothstep(t,45.75,46.1)))
  camera.position.x=MathUtils.lerp(camera.position.x,x-2+2*car,next)
  camera.position.y=MathUtils.lerp(camera.position.y,y+2.6,next)
  camera.position.z=MathUtils.lerp(camera.position.z,z+dist+10*car,next)
  const verse=MathUtils.smoothstep(t,48,50)
  const river=MathUtils.smoothstep(t,51.65,53.5)*(1-MathUtils.smoothstep(t,59,61))
  const loop=MathUtils.smoothstep(t,69.7,71.6)*(1-MathUtils.smoothstep(t,73.2,74.9))
  const cork=MathUtils.smoothstep(t,85.6,88.2)*(1-MathUtils.smoothstep(t,94,96.5))
  const shaft=MathUtils.smoothstep(t,78.6,80)*(1-MathUtils.smoothstep(t,81.6,83))
  const landing=MathUtils.smoothstep(t,122.3,123.78)
  if(verse){
    const p=sample(t)
    x+=verse*1.08
    y+=verse*.9
    const turn=MathUtils.smoothstep(t,97,100.65)*(1-MathUtils.smoothstep(t,101,104.6))
    const door=Math.exp(-(((t-76.61)/.91)**2))
    const lake=MathUtils.smoothstep(t,111.7,113.5)*(1-MathUtils.smoothstep(t,119.6,121.7))
    const gorge=MathUtils.smoothstep(t,107.4,109.4)*(1-MathUtils.smoothstep(t,110,112))
    y-=lake*1.25
    const wide=(10.2+turn*3+gorge*3+loop*5+shaft*3+cork*2.5)*Math.max(1,1.23/camera.aspect)
    camera.position.x=MathUtils.lerp(camera.position.x,x+wide*(.32*Math.sin(t*.84)-river*.24+turn*.28-lake*.28+door*1.16),verse)
    camera.position.y=MathUtils.lerp(camera.position.y,y+3.5+river*10+cork*11+2*Math.sin(.77*t)-loop*2+turn*2+gorge*3+lake*1.4,verse)
    camera.position.z=MathUtils.lerp(camera.position.z,z+wide,verse)
    x=MathUtils.lerp(x,p.x,landing)
    y=MathUtils.lerp(y,p.y,landing)
    z=MathUtils.lerp(z,p.z,landing)
    camera.position.x=MathUtils.lerp(camera.position.x,x+3,landing)
    camera.position.y=MathUtils.lerp(camera.position.y,y+10,landing)
    camera.position.z=MathUtils.lerp(camera.position.z,z+9,landing)
  }
  // The kick goes on last: the lerps above rewrite the position outright in the
  // verse and the landing, so anything added earlier would be thrown away there.
  applyKick(t,aim.set(x,y,z))
  camera.lookAt(x,y,z)
}

