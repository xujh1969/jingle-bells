// SI units. Positive spin is clockwise about the Z axis.
export const radius = .46, g = 9.81, slope = .44, release = .145, end = 124.436
const c = Math.cos(slope), s = Math.sin(slope)
const acceleration = g*s*5/7
export const length = 9.4
export const launch = release + Math.sqrt(2*length/acceleration)
function roll(time:number) {
  const t = Math.max(0,time-release), d = acceleration*t*t/2, v = acceleration*t
  return {time,x:d*c,y:-d*s,z:0,vx:v*c,vy:-v*s,vz:0,w:v/radius,angle:d/radius}
}
type State = ReturnType<typeof roll>
function fly(p:State, dt:number):State {
  return {time:p.time+dt,x:p.x+p.vx*dt,y:p.y+dt*(p.vy-g*dt/2),
    z:p.z+p.vz*dt,vz:p.vz,vx:p.vx,vy:p.vy-g*dt,w:p.w,angle:p.angle+p.w*dt}
}
const start = roll(launch)
// Solve the descending sphere/plane intersection independently of the score.
function strike(p:State,x:number,y:number,tilt:number,e:number) {
  const a=Math.cos(tilt), b=Math.sin(tilt)
  const h=(p.y-y)*a-(p.x-x)*b-radius, v=p.vy*a-p.vx*b
  const dt=(v+Math.sqrt(v*v+2*g*a*h))/(g*a)
  const hit=fly(p,dt)
  const offset=(hit.x-x)*a+(hit.y-y)*b
  if (!(dt>0 && Math.abs(offset)<1.55)) throw Error('Missed plate')
  const normal=-(1+e)*(hit.vy*a-hit.vx*b)
  const slip=hit.vx*a+hit.vy*b-radius*hit.w
  const friction=Math.max(-.15*normal,Math.min(.15*normal,-2*slip/7))
  const out={...hit,vx:hit.vx-b*normal+a*friction,vy:hit.vy+a*normal+b*friction,
    w:hit.w-2.5*friction/radius}
  return {x,y,tilt,e,hit,out}
}
const pads:ReturnType<typeof strike>[]=[]
let p=start
for(const [x,y,tilt,e] of [[13.261,-9.172,-.08,.85],[30.760,-15.602,-.04,.72],[49.542,-18.587,0,.29]]) {
  const pad=strike(p,x,y,tilt,e)
  pads.push(pad)
  p=pad.out
}
// A smooth, head-on impulse at the lip of a narrow pedestal.
export const perch={x:59.72071,y:-20.059512}
const incoming=fly(p,(perch.x-2*radius-p.x)/p.vx)
if(Math.abs(incoming.y-perch.y)>1e-5) throw Error('Relay height mismatch')
export const transfer=incoming.time, massRatio=1.12, restitution=.94
const speed=(1+restitution)*incoming.vx/(1+massRatio)
const departing={...incoming,vx:incoming.vx-massRatio*speed}
const waiting={...perch,z:0,vz:0,vx:0,vy:0,angle:0,w:0,time:transfer}
const launched={...waiting,vx:speed}
const drum=strike(launched,68.161817,-26.114273,0,.8)
const bell=strike(drum.out,80.27135,-30.70363,0,.29)
export const boards=[...pads,drum,bell]
export const drums=[pads[0],pads[1],drum]
// Smooth chime faces bank about X. Only the normal impulse changes velocity.
// Surveyed centres (m), bank (rad), restitution and pitch (Hz).
export const keyWidth=1.08,keyLength=2.5
function chimes(start:State,layout:number[][]){
  let previous=start
  return layout.map(([x,y,z,bank,e,hz])=>{
    const c=Math.cos(bank),s=Math.sin(bank)
    const h=(previous.y-y)*c+(previous.z-z)*s-radius
    const v=previous.vy*c+previous.vz*s
    const hit=fly(previous,(v+Math.sqrt(v*v+2*g*c*h))/(g*c))
    const normal=hit.vy*c+hit.vz*s
    if(!(hit.time>previous.time && Math.abs(hit.x-x)<keyWidth/2 &&
      Math.abs((hit.z-z)*c-(hit.y-y)*s)<keyLength/2)) throw Error('Missed chime')
    const impulse=-(1+e)*normal
    const out={...hit,vy:hit.vy+c*impulse,vz:hit.vz+s*impulse}
    previous=out
    return {x,y,z,bank,e,hz,hit,out,impulse}
  })
}
const first=chimes(bell.out,[
  [86.323293617,-32.369593944,-0.175511716,0.391469555,0.367022089,880],
  [87.847570493,-32.45002434,0.927412165,-0.079239778,0.439497764,1046.5],
  [89.366201899,-32.527313191,1.790525423,-0.143152389,0.714153515,698.46],
  [92.380882831,-32.89278157,3.321919715,-0.47071217,0.680306013,880],
])
// Two powered strokes. The sled falls behind and catches up under a free projectile.
const entry=first[first.length-1].out
const catchHeight=-33.316896773
const boarding=entry.time+(entry.vy+Math.sqrt(entry.vy**2+2*g*(entry.y-catchHeight)))/g
export const rider=fly(entry,boarding-entry.time)
export const takeoff=17.026
export function sledX(t:number){
  const dt=t-boarding,run=takeoff-boarding,ramp=.36
  if(dt<0)return rider.x-rider.vx*ramp/2*(1-Math.max(0,1+dt/ramp)**2)
  const brake=Math.min(ramp,Math.max(0,dt-run))
  const lag=dt<run?2.45*Math.sin(Math.PI*dt/run)**2:0
  return rider.x+rider.vx*(Math.min(dt,run)+brake-brake*brake/(2*ramp))-lag
}
const lob={...rider,vy:g*(takeoff-boarding)/2,vz:0}
const caughtAgain=fly(lob,takeoff-boarding)
export const ejected={...caughtAgain,vy:3.881496101,vz:1.991847423}
// Smooth spring face with a softer second catch. Infer its normal speed from the
// required impulse. A short loaded stroke reverses under the ball at contact.
function kick(hit:State,exit:State,e:number){
  const angle=Math.atan2(exit.vz-hit.vz,exit.vy-hit.vy)
  const project=(p:State)=>p.vy*Math.cos(angle)+p.vz*Math.sin(angle)
  return {time:hit.time,angle,e,speed:(project(exit)+e*project(hit))/(1+e)}
}
export const kicks=[kick(rider,lob,.78),kick(caughtAgain,ejected,.21)]
export function tray(t:number){
  const u=Math.min(1,Math.max(0,(t-boarding-.42)/(takeoff-boarding-.84)))
  const angle=kicks[0].angle+(kicks[1].angle-kicks[0].angle)*u*u*(3-2*u)
  const {time,speed}=t<(boarding+takeoff)/2?kicks[0]:kicks[1]
  const dt=t-time
  const offset=-.23+(.23+speed*dt)*Math.exp(-220*dt*dt)
  return {angle,offset}
}
export const wreath=fly(ejected,17.56-takeoff)
const second=chimes(ejected,[
  [116.571721401,-37.346120952,5.386342880,-.20078747124,.37574326939,698.46],
  [122.601083266,-39.180039288,4.822583235,-0.375696003,0.56474341,698.46],
  [125.643991549,-39.477767181,2.368313687,0.047161641,0.273160595,784],
  [127.162622955,-39.536952964,1.295895884,0.039366942,0.498921259,698.46],
  [128.653027011,-39.556728988,0.060014245,0.509562207,0.806881638,523.25],
  [134.710616226,-41.379965584,-0.921681653,0.293503783,0.498655835,523.25],
])
export const keys=[...first,...second]
let previous=second[second.length-1].out
// Circular deflectors with arbitrary unit normals. The same frictionless
// impulse law now also reverses the horizontal component.
export const rimRadius=1.27
export const deflectors=[
  [140.8882672324,-43.7548549181,1.1395571781,-0.2610038944,0.8411938931,0.4735713266,0.4781001326,587.33],
  [144.2570360104,-48.1843916733,8.8110769394,-0.6257186293,0.6504291326,-0.4306020674,0.3557291607,587.33],
  [140.1380739848,-49.3507218828,8.8285999883,0.9465901221,0.3224393598,0,0.6671689905,880],
  [144.0339802534,-51.329979928,9.0421999883,-0.9058148096,0.4236738494,0,0.5839304675,659.25],
  [140.2740358232,-53.2665971835,9.2553999883,0.8951513429,0.4457623506,0,0.5233850193,587.33],
  [143.7482019266,-55.3023548655,9.4709999883,-0.7986880123,0.601745344,0,0.770945529,1046.5],
  [136.942805441,-58.9868207523,9.9001999883,0,1,0,0.3518595189,880],
  [130.510805441,-61.4075682723,10.3289999883,0,1,0,0.2660876599,523.25],
  [127.306805441,-61.7382584523,10.5425999883,0,1,0,0.478610732,784],
  [124.072805441,-62.3278139573,10.7581999883,0,1,0,0.5351041714,523.25],
].map(([x,y,z,nx,ny,nz,e,hz])=>{
  const h=(previous.x-x)*nx+(previous.y-y)*ny+(previous.z-z)*nz-radius
  const v=previous.vx*nx+previous.vy*ny+previous.vz*nz
  const hit=fly(previous,(v+Math.sqrt(v*v+2*g*ny*h))/(g*ny))
  if(!(hit.time>previous.time && Math.hypot(hit.x-x-radius*nx,hit.y-y-radius*ny,hit.z-z-radius*nz)<rimRadius))
    throw Error('Missed deflector')
  const impulse=-(1+e)*(hit.vx*nx+hit.vy*ny+hit.vz*nz)
  const out={...hit,vx:hit.vx+impulse*nx,vy:hit.vy+impulse*ny,vz:hit.vz+impulse*nz}
  previous=out
  return {x,y,z,nx,ny,nz,e,hz,hit,out,impulse}
})
// The driven magnetic shoe locks the sphere on contact and cuts power at
// the release angle. The motor supplies the centripetal force and torque.
export const wheel={x:113.994287298,y:-64.343062306,z:11.185399993,r:3.8,
  omega:2*Math.PI/(3*1.073),shoe:.36}
export const wheelAngle=(t:number)=>-Math.PI/12-wheel.omega*(t-30.147)
export const detach=30.147+2*Math.PI/(3*wheel.omega)
function crossing(lo:number,hi:number,gap:(t:number)=>number){
  if(gap(lo)<0 || gap(hi)>0)throw Error('Moving contact not bracketed')
  for(let i=0;i<42;i++){
    const mid=(lo+hi)/2
    if(gap(mid)>0)lo=mid
    else hi=mid
  }
  return hi
}
const last=previous
export const catchTime=crossing(29.97,30.16,t=>{
  const p=fly(last,t-last.time),a=wheelAngle(t),r=wheel.r-radius-wheel.shoe
  return Math.hypot(p.x-wheel.x-r*Math.cos(a),p.y-wheel.y-r*Math.sin(a),p.z-wheel.z)-radius-wheel.shoe
})
const caught=fly(last,catchTime-last.time)
function orbit(time:number){
  const a=wheelAngle(time),dx=wheel.r*Math.cos(a),dy=wheel.r*Math.sin(a)
  return {time,x:wheel.x+dx,y:wheel.y+dy,z:wheel.z,vx:dy*wheel.omega,vy:-dx*wheel.omega,
    vz:0,w:wheel.omega,angle:caught.angle+wheel.omega*(time-catchTime)}
}
const thrown=orbit(detach)
export const strokeRate=Math.PI/1.073
export const lift=(t:number,phase:number,rate=strokeRate)=>.45*Math.sin(rate*(t-32)+phase)
let airborne=thrown
export const bellows=[
  // First piston reaches top dead centre at impact. Its firmer pad preserves the exit speed.
  [102.884160686,-72.16809981058336,Math.PI/2-2*strokeRate*.826,.66721087370235,880,2*strokeRate],
  [94.429571147,-73.494815831,-4.835922523,0.6,587.33],
  [88.833388121,-74.997385711,-8.149040697,0.52,698.46],
  [86.006450303,-75.189443442,-10.437229402,0.59,1046.5],
  [83.205736399,-75.26609107,-12.893936123,0.73,880],
].map(([x,y,phase,e,hz,rate=strokeRate])=>{
  const centre=airborne.time+(x-airborne.x)/airborne.vx
  const t=crossing(centre-.15,centre+.1,t=>fly(airborne,t-airborne.time).y-radius-y-lift(t,phase,rate))
  const hit=fly(airborne,t-airborne.time)
  const speed=.45*rate*Math.cos(rate*(t-32)+phase)
  const impulse=(1+e)*(speed-hit.vy)
  const out={...hit,vy:hit.vy+impulse}
  airborne=out
  return {x,y,phase,rate,e,hz,hit,out,speed,impulse}
})
// Time along a descending angular coordinate. Integrate dt = ds/v with
// midpoint quadrature, then invert the table to sample without frame drift.
function arcClock(start:number,from:number,to:number,r:number,speed:(a:number)=>number){
  const step=(from-to)/1024,times=[start]
  for(let i=0;i<1024;i++)times.push(times[i]+r*step/speed(from-step*(i+.5)))
  return {end:times[1024],angle(t:number){
    let lo=0,hi=1024
    while(hi-lo>1){
      const mid=(lo+hi)>>1
      if(times[mid]<=t)lo=mid
      else hi=mid
    }
    return from-step*(lo+(t-times[lo])/(times[hi]-times[lo]))
  }}
}

// Lightweight fork catches the blue sphere. At the bottom, an ideal
// equal-mass Newton's cradle transmits its horizontal impulse to the ruby.
const inbound=bellows[bellows.length-1].out
export const hook=inbound.time+(77.578084678-inbound.x)/inbound.vx
const hooked=fly(inbound,hook-inbound.time)
const arm=5.94,entryAngle=.86,exitAngle=-.87
export const cradle={x:hooked.x-arm*Math.sin(entryAngle),y:hooked.y+arm*Math.cos(entryAngle),z:hooked.z,arm}
const tangent=-hooked.vx*Math.cos(entryAngle)-hooked.vy*Math.sin(entryAngle)
const swingSpeed=(a:number)=>Math.sqrt(tangent*tangent+2*g*arm*(Math.cos(a)-Math.cos(entryAngle)))
const rightSwing=arcClock(hook,entryAngle,0,arm,swingSpeed)
export const relay=rightSwing.end
const leftSwing=arcClock(relay,0,exitAngle,arm,swingSpeed)
export const unhook=leftSwing.end
export const blueAngle=(t:number)=>t<hook?entryAngle:t<relay?rightSwing.angle(t):0
export const rubyAngle=(t:number)=>t<relay?0:t<unhook?leftSwing.angle(t):exitAngle
function swing(time:number,a:number,left:boolean,moving:boolean){
  const v=moving?swingSpeed(a):0
  return {time,x:cradle.x+arm*Math.sin(a)-(left?8*radius:0),y:cradle.y-arm*Math.cos(a),
    z:cradle.z,vx:-v*Math.cos(a),vy:-v*Math.sin(a),vz:0,w:left?0:hooked.w,
    angle:left?0:hooked.angle+hooked.w*(time-hook)}
}
const released=swing(unhook,exitAngle,true,true)
export const glide=unhook+(56.534646-released.x)/released.vx
const entryIce=fly(released,glide-unhook)
// A concave lead-in shares its tangent with both the entry flight and helix.
const bend=3,run=8.13,pitch=1.22,metric=Math.hypot(run,pitch)
const steep=Math.atan2(-entryIce.vy,-entryIce.vx),grade=Math.atan2(pitch,run)
const bendSpeed=(a:number)=>Math.sqrt(entryIce.vx**2+entryIce.vy**2+2*g*bend*(Math.cos(a)-Math.cos(steep)))
const curve=arcClock(glide,steep,grade,bend,bendSpeed)
function scoop(time:number){
  const a=curve.angle(time),v=bendSpeed(a)
  return {...entryIce,time,x:entryIce.x+bend*(Math.sin(a)-Math.sin(steep)),
    y:entryIce.y-bend*(Math.cos(a)-Math.cos(steep)),vx:-v*Math.cos(a),vy:-v*Math.sin(a)}
}
const top=scoop(curve.end),v0=bendSpeed(grade),acc=g*pitch/metric
export const spiral={x:top.x,y:top.y,z:top.z-run,run,pitch,start:curve.end}
export const exitIce=curve.end+(Math.sqrt(v0*v0+4*Math.PI*g*pitch)-v0)/acc
export function sweep(time:number){
  const dt=Math.max(0,time-curve.end)
  return Math.min(2*Math.PI,(v0+.5*acc*dt)*dt/metric)
}
function helix(time:number){
  const a=sweep(time),rate=(v0+acc*(time-curve.end))/metric
  return {...top,time,x:top.x-run*Math.sin(a),y:top.y-pitch*a,z:spiral.z+run*Math.cos(a),
    vx:-run*rate*Math.cos(a),vy:-pitch*rate,vz:-run*rate*Math.sin(a)}
}
const free=helix(exitIce)
// Fixed polished faces redirect the incoming normal velocity only.
function reflector(hit:State,tilt:number,e:number){
  const nx=-Math.sin(tilt),ny=Math.cos(tilt)
  const impulse=-(1+e)*(nx*hit.vx+ny*hit.vy)
  return {hit,tilt,out:{...hit,vx:hit.vx+nx*impulse,vy:hit.vy+ny*impulse}}
}
export const chute=reflector(fly(free,(45.126058-free.x)/free.vx),-Math.PI/2-.54051208855,.88)
const down=chute.out
export const loadCar=fly(down,(down.vy+Math.sqrt(down.vy**2+2*g*(down.y+101.29604)))/g)
// Each car weighs 0.2 balls. Inelastic capture, then balanced loads on a taut cable.
export const carSpeed=-loadCar.vy/2.4,travel=7.80991,gap=6.4
export const brake=loadCar.time+travel/carSpeed
export const switchCar=(loadCar.time+brake)/2
export const drop=(t:number)=>Math.max(0,Math.min(travel,(t-loadCar.time)*carSpeed))
const launchedMint={...loadCar,x:loadCar.x-gap,time:brake,vx:0,vy:carSpeed}
export const chime=reflector(fly(launchedMint,.269),3*Math.PI/4,.9)
const fall=chime.out
export const lid=fly(fall,(fall.vy+Math.sqrt(fall.vy**2+2*g*(fall.y+104.30175)))/g)
// A light guided lid on parallel springs. Contact ends at the first return to zero compression.
export const omega=6.43989
export const pop=lid.time+(Math.PI+2*Math.atan(g/(-lid.vy*omega)))/omega
export function compression(t:number){
  if(t<=lid.time || t>=pop)return 0
  const a=omega*(t-lid.time)
  return g*(1-Math.cos(a))/omega**2-lid.vy*Math.sin(a)/omega
}
const sprung={...lid,time:pop,x:lid.x+lid.vx*(pop-lid.time),vy:-lid.vy}
// The second verse alternates free flights with three captive tracks. For
// each straight-faced striker, solve the normal and actuator speed backwards
// from its exit velocity. The drive supplies (or absorbs) normal work.
export const strikers:{hit:State,out:State,nx:number,ny:number,nz:number,speed:number,hz:number}[]=[]
export const runs:{start:number,finish:number,at:(t:number)=>State}[]=[]
let rolling=sprung
function beat(t:number,vy:number,vx=-7,vz=0,hz=523.25){
  const hit=fly(rolling,t-rolling.time)
  const impulse=Math.hypot(vx-hit.vx,vy-hit.vy,vz-hit.vz)
  const nx=(vx-hit.vx)/impulse,ny=(vy-hit.vy)/impulse,nz=(vz-hit.vz)/impulse
  const incoming=nx*hit.vx+ny*hit.vy+nz*hit.vz
  const speed=incoming+impulse/1.78
  const push=1.78*(speed-incoming)
  rolling={...hit,vx:hit.vx+nx*push,vy:hit.vy+ny*push,vz:hit.vz+nz*push}
  strikers.push({hit,out:rolling,nx,ny,nz,speed,hz})
}
export function stroke(dt:number,speed:number){
  return speed*dt*Math.exp(-55*dt*dt)
}
// A struck body gives under the ball and springs back. The offset along its own
// normal, from the time since the impact and the speed at which the ball met it.
// The deepest sink is about two thirds of the amplitude, at 57 ms, and the ring
// has died away by 1.2 s.
export function give(dt:number,speed:number){
  if(dt<=0||dt>1.2)return 0
  return -Math.min(.2,.07+.011*speed)*Math.exp(-7*dt)*Math.sin(22*dt)
}
function rail(finish:number,kind:'river'|'loop'|'spiral'){
  const origin=rolling,start=origin.time,v=-origin.vx,N=1024
  const tau=2*Math.PI
  // Centreline derivatives, with horizontal entry and exit tangents.
  function shape(u:number,span:number){
    const a=tau*u,s=Math.sin(a),c=Math.cos(a),ease=u-s/tau
    if(kind==='river')return {x:-span*u,y:2*(c-1)-3*ease,z:5*(1-Math.cos(2*a)),
      dx:-span,dy:-2*tau*s-3*(1-c),dz:10*tau*Math.sin(2*a)}
    if(kind==='loop')return {x:-span*u-6.2*s,y:6.2*(1-c),z:10*ease,
      dx:-span-6.2*tau*c,dy:6.2*tau*s,dz:10*(1-c)}
    const b=1.5*a
    return {x:-span*Math.sin(b),y:-16*ease,z:span*(Math.cos(b)-1),
      dx:-span*1.5*tau*Math.cos(b),dy:-16*(1-c),dz:-span*1.5*tau*Math.sin(b)}
  }
  const clock=new Float64Array(N+1)
  // Fit the physical length to the phrase using ds / sqrt(v0² - 2g dy).
  let lo=0,hi=130,span=0
  for(let step=0;step<38;step++){
    span=(lo+hi)/2
    for(let i=0;i<N;i++){
      const {dx,dy,dz,y}=shape((i+.5)/N,span)
      clock[i+1]=clock[i]+Math.hypot(dx,dy,dz)/(N*Math.sqrt(v*v-2*g*y))
    }
    if(clock[N]<finish-start)lo=span
    else hi=span
  }
  function at(time:number){
    let i=0,j=N
    while(j-i>1){
      const mid=(i+j)>>1
      if(clock[mid]<=time-start)i=mid
      else j=mid
    }
    const u=(i+(time-start-clock[i])/(clock[j]-clock[i]))/N
    const {x,y,z,dx,dy,dz}=shape(u,span)
    const rate=Math.sqrt(v*v-2*g*y)/Math.hypot(dx,dy,dz)
    return {...origin,time,x:origin.x+x,y:origin.y+y,z:origin.z+z,vx:dx*rate,vy:dy*rate,vz:dz*rate}
  }
  runs.push({start,finish,at})
  rolling=at(finish)
}
// Glass reeds, a rippling ribbon and the ascending brass section.
beat(49.975,4.6,-7,2,587.33)
beat(51.042,2.1,-7,-3,698.46)
beat(51.581,4.8,-7,1,784)
beat(52.654,0,-9,0,880)
rail(60.152,'river')
beat(61.224,4,-7,0,523.25)
// One flight crosses a fan of optical harp strings.
beat(62.297,14.3,-7,1,440)
beat(65.509,4.4,-7,-3,880)
beat(66.582,5.9,-8,1,698.46)
beat(68.188,4.3,-10,0,587.33)
beat(69.261,6.6,-13,0,523.25)
beat(70.867,0,-18,0,440)
rail(74.08,'loop')
beat(75.152,12.8,-9,1,698.46)
beat(78.101,3.8,-6,-2,1046.5)
beat(79.438,2,-5,3,880)
// Descend between the two banks of a vertical music box.
beat(79.977,-2,5,1,784)
beat(80.51,-3,-6,1,698.46)
beat(81.044,-2,6,1,587.33)
beat(81.578,-3,-6,1,523.25)
beat(82.117,8.9,-7,1,440)
beat(84.262,4.1,-7,-2,698.46)
beat(85.329,6.5,-8,0,784)
beat(86.936,0,-8,0,880)
rail(95.511,'spiral')
// A rising ice tongue brings the ball to rest and sends it back down.
const backAt=105.149
const entrySlope=fly(rolling,96.579-rolling.time)
const halfTime=(backAt-entrySlope.time)/2
// Match the incoming tangential velocity on the incline.
const climbSpeed=entrySlope.vx/Math.hypot(1-entrySlope.vy/(g*halfTime),entrySlope.vx/(g*halfTime))
const gradeSin=2*climbSpeed/(g*(backAt-96.579))
export const incline=Math.asin(gradeSin)
beat(96.579,climbSpeed*gradeSin,climbSpeed*Math.cos(incline),0,523.25)
const foot=rolling
// The striker's pad is the first metre of the tongue, so it stays flush while the
// ball rolls back over it and only drops away as the ball leaves the foot.
export function lowerTongue(t:number){
  const u=Math.max(0,Math.min(1,(t-backAt)/.2))
  return .6*u*u*(3-2*u)
}
// The tongue and the striker at its foot share one stage window, so neither of
// them appears or vanishes while the other is still on screen.
export const tongueWindow={from:93,to:109}
export const uphill={start:foot.time,finish:backAt,at(time:number){
  const dt=time-foot.time
  const factor=1-g*gradeSin*dt/climbSpeed
  return {...foot,time,x:foot.x+foot.vx*dt*(1+factor)/2,y:foot.y+foot.vy*dt*(1+factor)/2,
    vx:foot.vx*factor,vy:foot.vy*factor}
}}
rolling=uphill.at(backAt)
beat(106.227,9.4,-9,0,698.46)

// The glacier is a concave circular half-pipe tangent to the incoming flight.
// Choose the radius by travel time, then release at the opposite lip.
const lip=fly(rolling,108.367-rolling.time)
const angleIn=Math.atan2(-lip.vy,-lip.vx)
const vIn=Math.hypot(lip.vx,lip.vy)
function glacierClock(r:number){
  const speed=(a:number)=>Math.sqrt(vIn*vIn+2*g*r*(Math.cos(a)-Math.cos(angleIn)))
  return {...arcClock(lip.time,angleIn,-angleIn,r,speed),speed}
}
let small=1,large=80
for(let i=0;i<40;i++){
  const r=(small+large)/2
  if(glacierClock(r).end<111.046)small=r
  else large=r
}
const basin=glacierClock(large)
export const glacier={start:lip.time,finish:basin.end,at(time:number){
  const a=basin.angle(time),v=basin.speed(a)
  return {...lip,time,x:lip.x+large*(Math.sin(a)-Math.sin(angleIn)),
    y:lip.y-large*(Math.cos(a)-Math.cos(angleIn)),vx:-v*Math.cos(a),vy:-v*Math.sin(a)}
}}
rolling=glacier.at(glacier.finish)
// Passive skips. Each patch of ice removes energy, with no horizontal impulse.
export const skips=[113.725,115.865,117.471,118.544,119.352,119.901].map((time,i,times)=>{
  const hit=fly(rolling,time-rolling.time)
  const e=i===times.length-1?.63:-g*(times[i+1]-time)/(2*hit.vy)
  rolling={...hit,vy:-e*hit.vy}
  return {hit,e,out:rolling}
})
export const harpTimes=[62.83,63.369,63.903,64.437,64.976]
export const climbNotes=[97.118,97.651,98.185,98.724,99.258,99.796,100.33,100.869]
const sections=[...runs,uphill,glacier]
beat(122.031,4,-8,0,587.33)
beat(123.103,g*(125.508-1.612-123.103),0,0,523.25)
export const approachNet=rolling
export function retreat(time:number,dt:number){

  if(time!==approachNet.time)return 0
  const u=Math.max(0,Math.min(1,(dt-.08)/1.12))
  return 9*u*u*(3-2*u)
}
export function mintAt(t:number){
  if(t>=strikers[0].hit.time){
    if(t>=skips[0].hit.time && t<122.031){
      let i=skips.length-1
      while(t<skips[i].hit.time)i--
      return fly(skips[i].out,t-skips[i].hit.time)
    }
    for(const run of sections)if(t>=run.start && t<=run.finish)return run.at(t)
    let i=strikers.length-1
    while(t<strikers[i].hit.time)i--
    let state=strikers[i].out
    for(const run of sections)if(run.finish>state.time && t>run.finish)state=run.at(run.finish)
    return fly(state,t-state.time)
  }
  if(t<brake)return {...launchedMint,time:t,y:loadCar.y-travel+drop(t),vy:t<loadCar.time?0:carSpeed}
  if(t<chime.hit.time)return fly(launchedMint,t-brake)
  if(t<lid.time)return fly(fall,t-fall.time)
  if(t>=pop)return fly(sprung,t-pop)
  const dt=t-lid.time,a=omega*dt
  return {...lid,time:t,x:lid.x+lid.vx*dt,y:lid.y-compression(t),vy:lid.vy*Math.cos(a)-g*Math.sin(a)/omega}
}
export function rubyAt(time:number){
  if(time<unhook)return swing(time,rubyAngle(time),true,time>=relay)
  if(time<glide)return fly(released,time-unhook)
  if(time<curve.end)return scoop(time)
  if(time<exitIce)return helix(time)
  if(time<chute.hit.time)return fly(free,time-exitIce)
  if(time<loadCar.time)return fly(down,time-down.time)
  return {...loadCar,time,y:loadCar.y-drop(time),vx:0,vy:time<brake?-carSpeed:0}
}
export {pads}
export function goldAt(time:number) {
  if(time<=launch) return roll(time)
  if(time>=transfer) return fly(departing,time-transfer)
  let state=start
  for(const pad of pads) if(time>=pad.hit.time) state=pad.out
  return fly(state,time-state.time)
}
export function blueAt(time:number){
  if(time>=hook)return swing(time,blueAngle(time),false,time<relay)
  if(time<transfer) return waiting
  if(time>=catchTime && time<detach)return orbit(time)
  if(time>=detach){
    let state=thrown
    for(const b of bellows) if(time>=b.hit.time)state=b.out
    return fly(state,time-state.time)
  }
  if(time>=boarding && time<takeoff)return fly(lob,time-boarding)
  if(time>=takeoff && time<second[0].hit.time)return fly(ejected,time-takeoff)
  let state=time>=bell.hit.time?bell.out:time>=drum.hit.time?drum.out:launched
  for(const key of keys) if(time>=key.hit.time) state=key.out
  for(const pad of deflectors) if(time>=pad.hit.time) state=pad.out
  return fly(state,time-state.time)
}
export function sample(time:number){
  return time<transfer?goldAt(time):time<relay?blueAt(time):time<switchCar?rubyAt(time):mintAt(time)
}

// Rolling pose of the mint sphere. A contact sets the angular velocity from the
// surface normal (rolling without slipping); free flight keeps it. Sampled once
// so the pose stays a pure function of time for seeking and replay.
type Quat=[number,number,number,number]
const spinStep=1/120
let spinTable:Float32Array|null=null,spinEnd:Quat=[0,0,0,1],spinRate:[number,number,number]=[0,0,0]
// Rotate q about the world axis w by w*dt.
function turn(q:Quat,wx:number,wy:number,wz:number,dt:number):Quat{
  const speed=Math.hypot(wx,wy,wz)
  if(speed*dt<1e-9)return q
  const half=speed*dt/2,s=Math.sin(half)/speed,c=Math.cos(half)
  const [x,y,z,w]=q
  const out:Quat=[c*x+s*(wx*w+wy*z-wz*y),c*y+s*(wy*w+wz*x-wx*z),c*z+s*(wz*w+wx*y-wy*x),c*w-s*(wx*x+wy*y+wz*z)]
  const n=Math.hypot(out[0],out[1],out[2],out[3])
  return [out[0]/n,out[1]/n,out[2]/n,out[3]/n]
}
// null keeps the previous rate: the ball is airborne or has no rolling direction.
function rollRate(p:State,nx:number,ny:number,nz:number):[number,number,number]{
  return [(ny*p.vz-nz*p.vy)/radius,(nz*p.vx-nx*p.vz)/radius,(nx*p.vy-ny*p.vx)/radius]
}
// Ride a channel on its floor: world up, made perpendicular to travel.
function floorRate(p:State):[number,number,number]|null{
  const v2=p.vx*p.vx+p.vy*p.vy+p.vz*p.vz
  if(v2<1e-12)return null
  const k=p.vy/v2,len=Math.hypot(k*p.vx,1-k*p.vy,k*p.vz)
  if(len<.15)return null
  return rollRate(p,-k*p.vx/len,(1-k*p.vy)/len,-k*p.vz/len)
}
function contactRate(t:number,p:State):[number,number,number]|null{
  if(t<brake)return [0,0,0]
  for(const run of sections)if(t>=run.start&&t<=run.finish)return floorRate(p)
  for(const s of strikers)if(t>=s.hit.time&&t<s.hit.time+.06)return rollRate(p,s.nx,s.ny,s.nz)
  for(const s of skips)if(t>=s.hit.time&&t<s.hit.time+.06)return rollRate(p,0,1,0)
  if(t>=chime.hit.time&&t<chime.hit.time+.06)return rollRate(p,-Math.sin(chime.tilt),Math.cos(chime.tilt),0)
  if(t>=lid.time&&t<pop)return rollRate(p,0,1,0)
  return null
}
function buildSpin():Float32Array{
  const count=Math.ceil((end-loadCar.time)/spinStep)+1
  const table=new Float32Array(count*4)
  let q:Quat=[0,0,0,1],w:[number,number,number]=[0,0,0]
  for(let i=0;i<count;i++){
    const t=loadCar.time+i*spinStep
    const rate=contactRate(t,mintAt(t))
    if(rate)w=rate
    q=turn(q,w[0],w[1],w[2],spinStep)
    table.set(q,i*4)
  }
  spinEnd=q;spinRate=w
  return table
}
function slerp(a:ArrayLike<number>,b:ArrayLike<number>,u:number):Quat{
  let cos=a[0]*b[0]+a[1]*b[1]+a[2]*b[2]+a[3]*b[3],sign=1
  if(cos<0){cos=-cos;sign=-1}
  const theta=Math.acos(Math.min(1,cos)),s=Math.sin(theta)
  const wa=s<1e-6?1-u:Math.sin((1-u)*theta)/s,wb=s<1e-6?u:Math.sin(u*theta)/s
  const out:Quat=[a[0]*wa+sign*b[0]*wb,a[1]*wa+sign*b[1]*wb,a[2]*wa+sign*b[2]*wb,a[3]*wa+sign*b[3]*wb]
  const n=Math.hypot(out[0],out[1],out[2],out[3])
  return [out[0]/n,out[1]/n,out[2]/n,out[3]/n]
}
export function mintSpin(t:number):Quat{
  const table=spinTable??(spinTable=buildSpin())
  if(t<=loadCar.time)return [0,0,0,1]
  const f=(t-loadCar.time)/spinStep,last=table.length/4-1
  // The finale keeps the ball airborne, so carry the last rate past the table.
  if(f>=last)return turn(spinEnd,spinRate[0],spinRate[1],spinRate[2],t-(loadCar.time+last*spinStep))
  const i=Math.floor(f)
  return slerp(table.subarray(i*4,i*4+4),table.subarray(i*4+4,i*4+8),f-i)
}

// Rolling pose of the ruby sphere. The fork turns it rigidly through the swing,
// the lead-in bend and the spiral chute roll it, and the cup holds it still.
let rubyTable:Float32Array|null=null
function rubyRate(t:number,p:State):[number,number,number]|null{
  if(t<relay||t>=loadCar.time)return [0,0,0]
  if(t<unhook)return [0,0,(rubyAngle(t+1e-5)-rubyAngle(t-1e-5))/2e-5]
  if(t>=glide&&t<curve.end){
    const a=curve.angle(t)
    return rollRate(p,-Math.sin(a),Math.cos(a),0)
  }
  if(t>=curve.end&&t<exitIce)return floorRate(p)
  if(t>=chute.hit.time&&t<chute.hit.time+.06)return rollRate(p,-Math.sin(chute.tilt),Math.cos(chute.tilt),0)
  return null
}
function buildRubySpin():Float32Array{
  const count=Math.ceil((loadCar.time-relay)/spinStep)+1
  const table=new Float32Array(count*4)
  let q:Quat=[0,0,0,1],w:[number,number,number]=[0,0,0]
  for(let i=0;i<count;i++){
    const t=relay+i*spinStep
    const rate=rubyRate(t,rubyAt(t))
    if(rate)w=rate
    q=turn(q,w[0],w[1],w[2],spinStep)
    table.set(q,i*4)
  }
  return table
}
export function rubySpin(t:number):Quat{
  const table=rubyTable??(rubyTable=buildRubySpin())
  if(t<=relay)return [0,0,0,1]
  const f=(t-relay)/spinStep,last=table.length/4-1
  // Seated in the cup from here on, so the last pose is the resting one.
  if(f>=last)return [table[last*4],table[last*4+1],table[last*4+2],table[last*4+3]]
  const i=Math.floor(f)
  return slerp(table.subarray(i*4,i*4+4),table.subarray(i*4+4,i*4+8),f-i)
}
