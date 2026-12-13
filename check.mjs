import assert from 'node:assert/strict'
import {lowerTongue,tongueWindow,uphill,glacier,skips,runs,stroke,strikers,retreat,kicks,tray,chute,loadCar,carSpeed,brake,travel,mintAt,chime,lid,compression,omega,pop,hook,relay,unhook,glide,exitIce,rubyAt,spiral,cradle,rider,takeoff,ejected,sledX,wreath,wheel,wheelAngle,catchTime,detach,bellows,lift,deflectors,rimRadius,keys,keyWidth,keyLength,boards,transfer,perch,goldAt,blueAt,massRatio,restitution,radius,g,sample,end,launch} from './src/physics.ts'
const energy=p=>g*p.y+(p.vx**2+p.vy**2+p.vz**2+.4*(p.w*radius)**2)/2
let E=0
for(const [i,{hit,out,e,tilt,x,y}] of boards.entries()){
  if(i===3) E=energy(blueAt(transfer))
  const normal=p=>p.vy*Math.cos(tilt)-p.vx*Math.sin(tilt)
  const ms=1000*(hit.time-[3.362,5.502,7.648,9.788,11.933][i])
  console.log({ms,impact:hit.time,lossPerKg:energy(hit)-energy(out)})
  assert(Math.abs(ms)<10 && Math.abs(energy(hit)-E)<1e-6)
  assert(Math.abs(normal(out)+e*normal(hit))<1e-6 && energy(out)<E)
  E=energy(out)
  for(let t=0;t<end;t+=.001){
    const p=sample(t),a=Math.cos(tilt),b=Math.sin(tilt)
    if(Math.hypot((p.x-x)*a+(p.y-y)*b,p.z)<1.65+radius) assert((p.y-y)*a-(p.x-x)*b>=radius-1e-6)
    if(t<launch) assert(Math.abs(energy(p))<1e-6)
  }
}

const before=goldAt(transfer-1e-9),after=goldAt(transfer),blue=blueAt(transfer)
assert(Math.abs(transfer-8.72)<.01)
assert(Math.abs(before.vx-after.vx-massRatio*blue.vx)<1e-7)
assert(Math.abs(blue.vx-after.vx-restitution*before.vx)<1e-7)
assert(energy(before)+massRatio*energy(blueAt(transfer-.01))>energy(after)+massRatio*energy(blue))
for(let t=7.65;t<end;t+=.001){
  const a=goldAt(t),b=blueAt(t)
  assert(Math.hypot(a.x-b.x,a.y-b.y)>=2*radius-1e-6)
  for(const ball of [a,b]){
    const dx=Math.max(0,perch.x-.30-ball.x,ball.x-perch.x)
    assert(Math.hypot(dx,Math.max(0,ball.y-perch.y+radius))>=radius-1e-6)
  }
}

const beats=[13.005,13.275,13.544,14.078,18.363,19.431,19.97,20.239,20.503,21.576]
assert.equal(keys.length,beats.length)
let error=0,turns=0
for(const [i,{hit,out,bank,e,x,y,z}] of keys.entries()){
  if(i===4){
    assert(Math.abs(energy(rider)-E)<1e-6)
    E=energy(ejected)
  }
  const c=Math.cos(bank),s=Math.sin(bank)
  const normal=p=>p.vy*c+p.vz*s
  error=Math.max(error,Math.abs(hit.time-beats[i]))
  if(hit.vz*out.vz<0)turns++
  assert(Math.abs(energy(hit)-E)<1e-6 && energy(out)<E)
  assert(normal(hit)<0 && Math.abs(normal(out)+e*normal(hit))<1e-6)
  assert(Math.abs((hit.vy-out.vy)*s-(hit.vz-out.vz)*c)<1e-6 && hit.vx===out.vx)
  E=energy(out)
  for(let t=11.933;t<end;t+=.001){
    const p=blueAt(t)
    const dx=Math.max(0,Math.abs(p.x-x)-keyWidth/2)
    const dz=Math.max(0,Math.abs((p.z-z)*c-(p.y-y)*s)-keyLength/2)
    const normalDepth=(p.y-y)*c+(p.z-z)*s
    const h=Math.max(0,normalDepth,-.47-normalDepth)
    assert(Math.hypot(dx,dz,h)>=radius-1e-6,'Key '+i+' clipped at '+t)
  }
}
assert(error<.01 && turns>=3)
assert(Math.abs(rider.time-14.881)<.001)
for(const t of [rider.time,takeoff]){
  const a=blueAt(t-1e-7),b=blueAt(t)
  assert(Math.hypot(a.x-b.x,a.y-b.y,a.z-b.z)<2e-6)
  assert(Math.abs((sledX(t+.00001)-sledX(t-.00001))/.00002-b.vx)<.001)
}
for(let t=rider.time;t<18.363;t+=.001){
  const p=blueAt(t)
  const {angle,offset}=tray(t)
  if(Math.abs(p.x-sledX(t))<radius+.57)assert((p.y-rider.y)*Math.cos(angle)+(p.z-rider.z)*Math.sin(angle)>=offset-1e-6)
  if(t<takeoff)assert(Math.abs(energy(p)-energy(blueAt(rider.time)))<1e-6)
  const radial=Math.hypot(p.y-wreath.y,p.z-wreath.z)
  assert(Math.hypot(p.x-wreath.x,radial-1.7)>radius+.32)
}
const apex=(rider.time+takeoff)/2
assert(blueAt(apex).y-rider.y>5.6 && blueAt(apex).x-sledX(apex)>2.4)
for(const {time,angle,speed,e} of kicks){
  const normal=p=>p.vy*Math.cos(angle)+p.vz*Math.sin(angle)-speed
  assert(Math.abs(normal(blueAt(time))+e*normal(blueAt(time-1e-8)))<1e-5)
}
console.log({keys:keys.length,turns,maxErrorMs:error*1000})

const targets=[22.649,23.716,24.255,24.789,25.322,25.861,26.934,28.006,28.54,29.079]
assert.equal(deflectors.length,targets.length)
let flips=0
for(const [i,{x,y,z,nx,ny,nz,e,hit,out}] of deflectors.entries()){
  const normal=p=>nx*p.vx+ny*p.vy+nz*p.vz
  assert(Math.abs(Math.hypot(nx,ny,nz)-1)<1e-8)
  assert(Math.abs(hit.time-targets[i])<.01)
  assert(Math.abs(energy(hit)-E)<1e-6 && energy(out)<E)
  assert(normal(hit)<0 && Math.abs(normal(out)+e*normal(hit))<1e-6)
  if(hit.vx*out.vx<0) flips++
  E=energy(out)
  for(let t=21.576;t<end;t+=.001){
    const p=blueAt(t),dx=p.x-x,dy=p.y-y,dz=p.z-z
    const h=dx*nx+dy*ny+dz*nz
    const edge=Math.max(0,Math.hypot(dx-h*nx,dy-h*ny,dz-h*nz)-rimRadius)
    assert(Math.hypot(edge,Math.max(0,h,-.5-h))>=radius-1e-6,'Deflector '+i+' clipped at '+t)
    const arm=Math.hypot(dx+.96*nx,dy+.96*ny,Math.max(0,dz+.96*nz))
    assert(arm>radius+.34,'Support '+i+' clipped at '+t)
  }
}
assert(flips===5 && blueAt(29.5).vx<0)
console.log({flips,exit:blueAt(29.5).vx})

assert(Math.abs(catchTime-30.147)<.001 && Math.abs(detach-31.22)<.001)
for(const t of [catchTime,detach]){
  const a=blueAt(t-1e-7),b=blueAt(t)
  assert(Math.hypot(b.x-a.x,b.y-a.y,b.z-a.z)<2e-6)
  if(t===detach){
    assert(Math.hypot(a.vx-b.vx,a.vy-b.vy)<2e-6)
    assert(Math.abs((b.x-wheel.x)*b.vx+(b.y-wheel.y)*b.vy)<1e-7)
  }
}
for(let t=28;t<end;t+=.001){
  const p=blueAt(t),a=wheelAngle(t),r=wheel.r-radius-wheel.shoe
  const gap=Math.hypot(p.x-wheel.x-r*Math.cos(a),p.y-wheel.y-r*Math.sin(a),p.z-wheel.z)-radius-wheel.shoe
  assert(gap>=-1e-6)
  if(t>=catchTime && t<detach)assert(Math.abs(gap)<1e-6)
  for(const b of bellows){
    const dx=Math.max(0,Math.abs(p.x-b.x)-1)
    const dy=Math.max(0,p.y-b.y-lift(t,b.phase,b.rate))
    assert(Math.hypot(dx,dy)>=radius-1e-6,'Bellows rim at '+t)
  }
}
const first=bellows[0]
assert(Math.abs(first.speed)<1e-6 && Math.abs(first.hit.time-32.831)<.006)
for(const dt of [-.12,.12])assert(lift(first.hit.time+dt,first.phase,first.rate)<.35)
for(const [i,b] of bellows.entries()){
  const {hit,out,speed,e}=b
  assert(Math.abs(hit.time-[32.826,34.438,35.505,36.044,36.578][i])<.005)
  assert(Math.abs(hit.x-b.x)<.9 && hit.vy<speed)
  assert(Math.abs(out.vy-speed+e*(hit.vy-speed))<1e-7)
  assert(Math.abs(energy(out)-energy(hit)-speed*b.impulse+.5*(1-e*e)*(hit.vy-speed)**2)<1e-6)
}
console.log('Rotor contact, tangent release and moving bellows passed')


for(const [t,beat] of [[hook,37.651],[relay,38.185],[unhook,38.724],[glide,40.325],[exitIce,44.077]]){
  assert(Math.abs(t-beat)<.005)
  for(const path of [blueAt,rubyAt]){
    const a=path(t-1e-7),b=path(t)
    assert(Math.hypot(a.x-b.x,a.y-b.y,a.z-b.z)<.00001)
    if(t!==hook && t!==relay)assert(Math.hypot(a.vx-b.vx,a.vy-b.vy,a.vz-b.vz)<.00001)
  }
}
assert(Math.abs(blueAt(relay-1e-7).vx-rubyAt(relay).vx)<1e-5)
assert(blueAt(relay).vx===0 && rubyAt(relay-.001).vx===0)
const entryEnergy=energy(rubyAt(relay))
for(let t=hook;t<chute.hit.time;t+=.001){
  const a=blueAt(t),b=rubyAt(t)
  if(t<relay)assert(Math.abs(Math.hypot(a.x-cradle.x,a.y-cradle.y)-cradle.arm)<1e-6)
  else assert(Math.abs(energy(b)-entryEnergy)<1e-5)
  if(t>=spiral.start && t<exitIce)assert(Math.abs(Math.hypot(b.x-spiral.x,b.z-spiral.z)-spiral.run)<1e-6)
}
console.log('Cradle impulse, track energy and tangents passed')

for(const [t,beat] of [[chute.hit.time,44.617],[loadCar.time,45.151],[brake,45.954],[chime.hit.time,46.223],[lid.time,47.296],[pop,47.83]]){
  assert(Math.abs(t-beat)<.005)
  for(const path of [rubyAt,mintAt]){
    const a=path(t-1e-7),b=path(t)
    assert(Math.hypot(a.x-b.x,a.y-b.y,a.z-b.z)<.00001)
  }
}
for(const {hit,out,tilt} of [chute,chime]){
  const tangent=p=>p.vx*Math.cos(tilt)+p.vy*Math.sin(tilt)
  assert(Math.abs(tangent(hit)-tangent(out))<1e-6 && energy(out)<energy(hit))
}
assert(Math.abs(loadCar.vx)<1e-6 && Math.abs(loadCar.vy+2.4*carSpeed)<1e-6)
assert(Math.abs(mintAt(brake).vy-mintAt(brake-1e-7).vy)<1e-6 && rubyAt(brake).vy===0)
for(let t=loadCar.time;t<brake;t+=.001){
  assert(Math.abs(mintAt(t).y+rubyAt(t).y-2*loadCar.y+travel)<1e-6)
}
for(let t=lid.time;t<49.975;t+=.001){
  const p=mintAt(t),d=compression(t)
  assert(d>=0 && d<2 && Math.abs(energy(p)+.5*(omega*d)**2-energy(lid))<1e-5)
  if(t<pop)assert(Math.abs(p.y-lid.y+d)<1e-6 && Math.abs(p.x-lid.x-lid.vx*(pop-lid.time)/2)<2.8)
}
console.log('Counterweight, release and spring energy passed')

for(const {hit,out,nx,ny,nz,speed} of strikers){
  const normal=p=>p.vx*nx+p.vy*ny+p.vz*nz
  assert(normal(hit)<speed && Math.abs(normal(out)-speed+.78*(normal(hit)-speed))<1e-6)
  const before=mintAt(hit.time-1e-7)
  assert(Math.hypot(before.x-hit.x,before.y-hit.y,before.z-hit.z)<1e-5)
  for(let i=-1600;i<=1600;i++){
    const dt=i*.001,p=mintAt(hit.time+dt)
    const x=p.x-hit.x+retreat(hit.time,dt),y=p.y-hit.y+(hit.time===uphill.start?lowerTongue(p.time):0),z=p.z-hit.z
    const d=x*nx+y*ny+z*nz,h=d+radius-stroke(dt,speed)
    const r=Math.hypot(x-d*nx,y-d*ny,z-d*nz)
    assert(Math.hypot(Math.max(0,r-.94),Math.max(0,h,-.35-h))>=radius-1e-6,'Striker at '+hit.time)
  }
}
for(const {start,finish,at} of [...runs,uphill,glacier]){
  const E=energy(at(start))
  for(let t=start;t<finish;t+=.002)assert(Math.abs(energy(at(t))-E)<1e-6)
  const p=at(finish),q=mintAt(finish+1e-7)
  assert(Math.hypot(p.vx-q.vx,p.vy-q.vy,p.vz-q.vz)<1e-5)
}
assert(Math.abs(uphill.at((uphill.start+uphill.finish)/2).vx)<1e-7)
// The pad is part of the track: flush all the way back, then it drops as the ball leaves.
assert(lowerTongue(uphill.finish)===0 && lowerTongue(uphill.finish+.2)>.59 && mintAt(uphill.finish).vx<0)
const tongue=strikers.find(s=>s.hit.time===uphill.start)
for(let t=tongueWindow.from;t<tongueWindow.to;t+=.001){
  const dt=t-tongue.hit.time,p=mintAt(t)
  const x=p.x-tongue.hit.x+retreat(tongue.hit.time,dt),y=p.y-tongue.hit.y+lowerTongue(t),z=p.z-tongue.hit.z
  const d=x*tongue.nx+y*tongue.ny+z*tongue.nz,h=d+radius-stroke(dt,tongue.speed)
  const r=Math.hypot(x-d*tongue.nx,y-d*tongue.ny,z-d*tongue.nz)
  assert(Math.hypot(Math.max(0,r-.94),Math.max(0,h,-.35-h))>=radius-1e-6,'Tongue pad at '+t)
}
for(const {hit,out,e} of skips){
  assert(e>0 && e<1 && Math.abs(hit.y-skips[0].hit.y)<1e-6)
  assert(out.vx===hit.vx && energy(out)<energy(hit))
}
for(let t=113.725;t<120.02;t+=.002)assert(mintAt(t).y>=skips[0].hit.y-1e-7)
assert(Math.hypot(mintAt(end).vx,mintAt(end).vz)<1e-6)
assert(Math.abs(mintAt(end).vy+g*(end-123.896))<1e-6)
console.log('Verse checks passed',strikers.length,'impacts and',runs.length,'guided runs')
