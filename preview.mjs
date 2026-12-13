import {chromium} from 'playwright'
const browser=await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader']})
try{
const page=await browser.newPage({viewport:{width:880,height:495}})
page.on('pageerror',console.error)
page.on('console',m=>{if(m.type()==='error')console.error(m.text())})
await page.route('**/src/main.ts*',async route=>{
 const response=await route.fetch()
 await route.fulfill({response,body:await response.text()+'\nwindow.draw=draw;'})
})
await page.goto('http://127.0.0.1:5186/')
await page.waitForSelector('#play:enabled',{timeout:10000})
await page.evaluate(async()=>{
  const {snowCover}=await import('/src/snow.ts')
  const {drums}=await import('/src/physics.ts')
  const meshes=[]
  const update=snowCover({add:mesh=>meshes.push(mesh)})
  const height=(index,i=0)=>meshes[index].geometry.attributes.position.getY(i)
  const slope=meshes[0].geometry.attributes.position
  let center=0
  for(let i=0;i<slope.count;i++)if(Math.hypot(slope.getX(i)-3,slope.getZ(i))<.03)center=i
  update(0,0)
  const start=height(0,center)
  // Compare incremental normals with a full rebuild, including seeks and the lip.
  for(const x of [1.7,1.86,7.98,8.48,9,4,0]){
    update(0,x)
    const grid=meshes[0].geometry
    const reference=grid.clone()
    reference.computeVertexNormals()
    const actual=grid.attributes.normal.array
    if(reference.attributes.normal.array.some((value,i)=>Math.abs(value-actual[i])>1e-5))
      throw Error('Snow normals diverged at '+x)
    reference.dispose()
  }
  update(2,5)
  if(start<.04||height(0,center)>.003)throw Error('Missing rolling track')
  for(const [i,d] of drums.entries()){
    update(d.hit.time-.001,9)
    if(height(i+1)<.07)throw Error('Early dent')
    update(d.hit.time,9)
    if(height(i+1)>.001)throw Error('Missing dent')
    const head=meshes[i+1].geometry.attributes.position
    const edge=head.count-1
    const rim=height(i+1,edge)
    const cycle=[.033,.11,.19,.27,.56].map(dt=>{
      update(d.hit.time+dt,9)
      if(Math.abs(height(i+1,edge)-rim)>1e-5)throw Error('Moving drum rim')
      return height(i+1)
    })
    if(!(cycle[0]<-.06 && cycle[1]>.02 && cycle[2]<0 && cycle[3]>0 &&
      cycle.slice(1).every((v,j)=>Math.abs(v)<Math.abs(cycle[j])) && Math.abs(cycle[4])<.001))
      throw Error('Invalid membrane rebound: '+cycle)
    update(d.hit.time+.033,9)
    if(height(i+1)!==cycle[0])throw Error('Drum replay mismatch')
  }
  update(12,9)
  if(drums.some((_,i)=>height(i+1)>.001)||height(0,center)>.003)throw Error('Lost impression')
  update(0,0)
  if(drums.some((_,i)=>height(i+1)<.07)||height(0,center)!==start)throw Error('Replay reset failed')
})
console.log('Snow deformation and reset passed')
await page.evaluate(async()=>{
  const {camera,frame}=await import('/src/camera.ts')
  const {keys,sample,end}=await import('/src/physics.ts')
  camera.aspect=innerWidth/innerHeight
  camera.updateProjectionMatrix()
  for(let t=12;t<end;t+=1/60){
    frame(t)
    camera.updateMatrixWorld()
    const p=sample(t)
    const clip=camera.position.clone().set(p.x,p.y,p.z).project(camera)
    if(Math.max(Math.abs(clip.x),Math.abs(clip.y))>.82)throw Error('Lost framing at '+t)
  }
  const xOnScreen=p=>camera.position.clone().set(p.x,p.y,p.z).project(camera).x
  for(let i=1;i<keys.length;i++){
    const a=keys[i-1].hit,b=keys[i].hit
    if(b.time-a.time>.3)continue
    for(let t=a.time;t<=b.time;t+=1/60){
      frame(t)
      camera.updateMatrixWorld()
      if(xOnScreen(b)-xOnScreen(a)<.15)throw Error('Short hop foreshortened at '+t)
    }
  }
})
console.log('Short hop screen separation passed')
await page.evaluate(async()=>{
  const {impact,releaseNet,burst,altitude}=await import('/src/finale.ts')
  const v=t=>(altitude(t+.00001)-altitude(t-.00001))/.00002
  if(Math.abs(v(burst))>.001 || Math.abs(v(impact)+v(releaseNet))>.001)throw Error('Finale launch speed')
  if(Math.abs(altitude(releaseNet))>.001 || altitude((impact+releaseNet)/2)<-3)throw Error('Finale net clearance')
})
await page.screenshot({path:'intro.jpg',quality:94})
for(const t of [0,1.58,1.98,2.85,3.362,3.395,3.472,3.52,4.95,5.502,5.535,5.612,5.68,7.648,8.52,8.72,8.98,9.821,9.95,11.933,13.275,14.078,14.881,15.75,15.95,16.64,17.026,17.35,17.56,17.87,18.363,20.239,21.576,22.649,23.716,24.52,25.861,26.62,28.54,29.75,30.147,30.69,31.09,31.22,31.76,32.706,32.826,32.946,34.438,35.505,36.578,37.65,38.185,38.68,39.5,40.325,41.18,42.35,43.48,44.077,44.617,45.151,45.55,45.954,46.223,47.296,47.565,47.83,48.897,50.775,52.654,56.4,63.369,72.4,76.5,80.5,92,99.8,100.864,105.149,107,109.6,111.58,113.85,118.544,123.103,124.1,124.435,124.44,125.78,127.75,130.92]){
 await page.evaluate(t=>{document.querySelector('main').hidden=true;window.draw(t)},t)
 await page.screenshot({path:'shot'+t+'.jpg',quality:91})
}
await page.setViewportSize({width:1920,height:1080})
await page.evaluate(()=>document.querySelector('main').hidden=false)
await page.click('#play')
await page.waitForSelector('main[hidden]',{state:'attached'})
await page.evaluate(()=>{
  const ui=document.querySelector('main')
  window.frameTimes=[]
  let last=0
  function sample(now){
    if(last)window.frameTimes.push(now-last)
    last=now
    if(ui.hidden)requestAnimationFrame(sample)
  }
  requestAnimationFrame(sample)
})
await page.getByText('再听一次',{exact:false}).waitFor({timeout:155000})
console.log('1080p playback',await page.evaluate(()=>{
  const ms=window.frameTimes.sort((a,b)=>a-b)
  if(!ms.length)throw Error("Missing frame samples")
  return {frames:ms.length,p95:ms[Math.floor(.95*ms.length)],max:ms.at(-1),
    over33:ms.filter(t=>t>33.5).length,fps:1000*ms.length/ms.reduce((a,b)=>a+b,0)}
}))
await page.click('#play')
await page.waitForSelector('main[hidden]',{state:'attached'})
await page.getByText('再听一次',{exact:false}).waitFor({timeout:155000})
console.log('Playback and replay finished')
}finally{await browser.close()}



