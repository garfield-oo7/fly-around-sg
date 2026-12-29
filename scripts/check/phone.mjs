import {chromium,webkit,devices} from 'playwright'
import fs from 'node:fs'
import assert from 'node:assert/strict'
import {chromiumOptions} from './browser.mjs'

const [only='both',engine='webkit']=process.argv.slice(2)
const out=process.env.SHOTS||'shots/phone',url=process.env.SG_URL||'http://localhost:4180'
assert(['both','upright','sideways'].includes(only)&&['webkit','chromium'].includes(engine))
fs.mkdirSync(out,{recursive:true})
const browser=engine==='webkit'?await webkit.launch():await chromium.launch(chromiumOptions)

async function check(name,device){
  const ctx=await browser.newContext(devices[device]),p=await ctx.newPage(),errors=[]
  const slowTile=engine==='chromium'&&name==='sideways'
  let delayed=false
  if(slowTile)await ctx.route(/\/island\/t2?\/-3_0\.gz/,async route=>{
    delayed=true
    await new Promise(resolve=>setTimeout(resolve,5900))
    await route.continue()
  },{times:1})
  await p.addInitScript(()=>{
    Object.defineProperty(navigator,'clipboard',{value:{writeText:async value=>{
      if(window.savedView)throw new Error('denied')
      window.savedView=value
    }}})
    document.execCommand=()=>false
  })
  p.on('pageerror',e=>errors.push(e.message))
  p.on('console',m=>{if(m.type()==='error')errors.push(m.text().slice(0,200))})
  p.setDefaultTimeout(9000)
  const ok=(value,what)=>{assert(value,name+' '+what);console.log('pass',name,what)}
  const but=label=>p.getByRole('button',{name:label,exact:true})
  const tap=sel=>p.locator(sel).tap()
  const snap=stage=>p.screenshot({path:out+'/'+name+'-'+stage+'.png',scale:'css'})
  const wait=ms=>p.waitForTimeout(ms)
  const state=()=>p.evaluate(()=>{
    const g=window.__sg.game,{fly:f,player,input:i}=g,{x,y,z}=(f.on?f:player).pos
    return {fly:f.on,x,y,z,speed:(f.on?f:player).speed,yaw:(f.on?f:player).yaw,pitch:(f.on?f:player).pitch,
      fast:i.touchFast,vertical:i.touchLift,keys:[...i.keys],move:i.axes(),look:i.dragging,enabled:i.enabled}
  })
  async function centre(sel) {
    const b=await p.locator(sel).boundingBox()
    assert(b,sel)
    return {x:b.x+b.width/2,y:b.y+b.height/2}
  }
  async function hud(air){
    await p.waitForFunction(f=>{
      const g=window.__sg.game
      return g.input.enabled&&g.fly.on===f&&document.querySelector(innerWidth>innerHeight?'.actions .primary':f?'.mode-rail':'.dock')
    },air,{timeout:30000})
    ok(await p.locator('.roller').count()===(air?1:0),'altitude control only in flight')
    const problems=await p.evaluate(()=>{
      const boxes=[...document.querySelectorAll('.hud button,.joystick,.rollface')].map(b=>b.getBoundingClientRect())
      return boxes.filter((b,i)=>b.width<43.9||b.height<43.9||b.left<0||b.top<0||b.right>innerWidth+.5||b.bottom>innerHeight+.5||
        boxes.some((t,j)=>i!==j&&Math.min(t.right,b.right)-Math.max(t.left,b.left)>.5&&Math.min(t.bottom,b.bottom)-Math.max(t.top,b.top)>.5))
    })
    ok(!problems.length,'visible controls at least 44 points and separate '+JSON.stringify(problems))
  }
  const skies=[],mapFiles=new Map(),names=['index.json','relief.gz','downtown.json','working.bin']
  let started=false
  ctx.on('request',r=>{
    const path=new URL(r.url()).pathname
    if(/\/sky-[^/]+\.webp$/.test(path))skies.push(path.split('/').pop())
    if(/\/(?:island|tex)\/|\/(?:tile\.worker|main)-[\w-]+\.js$/.test(path))started=true
    if(/\/island\/[^/]+$/.test(path)){
      const name=path.split('/').pop()
      if(names.includes(name))mapFiles.set(name,(mapFiles.get(name)??0)+1)
    }
  })
  await p.goto(url+'/?time=sunset',{waitUntil:'commit'})
  await p.waitForFunction(()=>!!document.getElementById('continue')?.onclick)
  ok(!started&&!await p.evaluate(()=>!!window.__sg),'no 3D engine or map fetched before Continue')
  await but('Continue anyway').tap()
  await p.waitForSelector('#load')
  if(slowTile){
    await p.waitForFunction(()=>window.__sg?.game?.input)
    await p.keyboard.down('e')
    const opening=await p.waitForFunction(()=>{
      const g=__sg.game
      if(!g.going)return false
      const {x,y,z}=g.player.pos
      return {built:g.region.live.filter(l=>l.built).map(l=>l.mod.id),floor:g.region.world.groundAt(x,z,y,.55,1.7)}
    },null,{timeout:60000})
    await p.keyboard.up('e')
    const {built,floor}=await opening.jsonValue()
    const surrounding=['marinabay','lm-town-elgin-bridge','lm-town-south-bridge','lm-town-peoples-park','lm-pinnacle','lm-stadium','lm-ngee-ann-city']
    ok(delayed&&floor!==null&&surrounding.every(id=>built.includes(id)),'late tile still has a floor and landmarks in every direction at first input')
  }
  await p.waitForFunction(()=>window.__sg?.ready()&&!document.querySelector('#load,#still'),null,{timeout:80000})
  await hud(false)
  await p.waitForFunction(()=>window.__sg.stats().tris>50000)
  const sunset=await p.evaluate(()=>{
    const e=__sg.game.env,h=e.skyHour()
    const i=e.skies.findIndex(([hour])=>hour>h)
    return [...new Set(e.skies.slice(i-1,i+1).map(([,file])=>'sky-'+file+'.webp'))].sort()
  })
  ok(sunset.length>0&&JSON.stringify(skies.sort())===JSON.stringify(sunset),'only the requested sunset skies '+skies)
  if(await p.evaluate(()=>!!document.getElementById('game-assets')))
    ok(names.every(name=>mapFiles.get(name)===1),'one request for each opening file '+JSON.stringify([...mapFiles]))
  await p.waitForFunction(()=>{
    const c=document.querySelector('.mini-map canvas')
    if(!c)return false
    const d=c.getContext('2d').getImageData(0,0,c.width,c.height).data
    return new Set(new Uint32Array(d.buffer)).size>50
  })
  await snap('walk')
  const start=await state()
  const wide=name==='sideways'
  if(wide){
    ok(await p.locator('.dock,.mode-rail').count()===0,'landscape leaves the centre clear')
    await tap('.top [aria-label^="Change place"]')
    await p.locator('.scroller[data-tab=places]').waitFor()
    await tap('.close')
  }else{
    ok(await p.locator('.dock button').count()===5,'five travel buttons in portrait')
    const initial=p.viewportSize()
    for(const size of [{width:568,height:280},initial]){
      await p.evaluate(()=>{
        window.rotation=null
        addEventListener('resize',()=>{
          const cam=__sg.game.cam
          window.rotation={aspect:cam.aspect,fov:cam.fov,w:innerWidth,h:innerHeight}
        },{once:true})
      })
      await p.setViewportSize(size)
      await p.waitForFunction(()=>!!window.rotation)
      const {aspect,fov,w,h}=await p.evaluate(()=>window.rotation)
      ok(w===size.width&&h===size.height&&Math.abs(aspect-w/h)<1e-6&&fov===(w<h?72:58),'correct projection on the first resize event '+w+'×'+h)
      await hud(false)
      await wait(340)
    }
  }
  ok(!await p.getByText('Help',{exact:true}).count(),'Help stays inside Menu')
  const timeButton=wide?'.top [aria-label^="Change time"]':'.dock button:nth-child(2)'
  const pad=await centre('.joystick')
  // Real simultaneous touches in Chromium. Playwright WebKit only supports one touch at a time.
  if(engine==='chromium'){
    const session=await ctx.newCDPSession(p)
    const fingers=new Map()
    const send=(type)=>session.send('Input.dispatchTouchEvent',{type,touchPoints:[...fingers.values()]})
    async function touch(id,{x,y}) {
      const move=fingers.has(id)
      fingers.set(id,{x,y,id})
      await send(move?'touchMove':'touchStart')
    }
    // touchEnd with points names the fingers to release. An empty list releases them all.
    const lift=async id=>{
      const point=fingers.get(id)
      fingers.delete(id)
      await session.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[point]})
    }
    await touch(1,pad)
    await touch(1,{x:pad.x+40,y:pad.y})
    await wait(250)
    const run=await centre('.actions [aria-label="Run, hold"]')
    await touch(2,run)
    await wait(350)
    const moving=await state()
    ok(moving.fast&&moving.speed>4.8&&moving.move.r>.9&&Math.hypot(moving.x-start.x,moving.z-start.z)>.25,'one thumb moves, the other holds Run')
    await lift(2)
    await touch(3,await centre('.actions button:last-child'))
    await lift(3)
    await wait(125)
    ok(await p.evaluate(()=>__sg.game.player.air)&&!(await state()).fast,'Jump on a second thumb without releasing movement')
    const middle={x:p.viewportSize().width*.54,y:p.viewportSize().height*.43}
    await touch(4,middle)
    await touch(4,{x:middle.x+52,y:middle.y-9})
    await wait(120)
    const turned=await state()
    ok(turned.look&&Math.abs(turned.yaw-start.yaw)>.1&&turned.move.r>.9,'look while moving')
    await lift(4)
    await touch(5,await centre(timeButton))
    await lift(5)
    await p.locator('[data-tab=time]').waitFor()
    const paused=await state()
    ok(!paused.enabled&&paused.move.r===0&&!paused.fast&&!paused.look,'second thumb opens Time and clears motion')
    await lift(1)
    await tap('.sceneoption:nth-child(2)')
    await hud(false)
    ok(await p.evaluate(()=>Math.abs(__sg.game.env.hour-7)<.01),'time selection works after multitouch')
    await touch(6,pad)
    await touch(6,{x:pad.x,y:pad.y-40})
    await wait(100)
    ok((await state()).move.f>.9,'stick up means forward')
    fingers.clear()
    await send('touchCancel')
    ok((await state()).move.f===0,'system cancellation releases joystick')
    await session.detach()
  }else{
    await p.mouse.move(pad.x,pad.y);await p.mouse.down()
    await p.mouse.move(pad.x+40,pad.y);await wait(350)
    ok((await state()).move.r>.9,'joystick drives the player')
    await tap(timeButton)
    await p.mouse.up()
    await p.locator('[data-tab=time]').waitFor()
    ok(!(await state()).enabled&&(await state()).move.r===0,'opening Time cancels travel')
    await tap('.sceneoption:nth-child(2)')
    await hud(false)
  }
  await tap('.menu-shortcut')
  const menu=p.locator('.panel')
  await wait(260)
  await snap('menu')
  ok(await menu.evaluate(m=>{
    const b=m.getBoundingClientRect()
    return b.left>=0&&b.right<=innerWidth+.5&&m.scrollWidth<=m.clientWidth&&
      [...m.querySelectorAll('button')].every(x=>x.getBoundingClientRect().right<=innerWidth+.5)
  }),'menu fits')
  ok(await menu.getByRole('tab').count()===5&&await menu.locator('.sceneoption').count()===9,'all menu sections and destinations')
  await tap('#phone-tab-help')
  await p.getByText('How to play').waitFor()
  const sources=menu.getByRole('link',{name:'Sources and licences'})
  ok(await sources.getAttribute('href')==='/credits.html','Help links to the source licences')
  const info=await ctx.request.get(new URL('/credits.html',url).href)
  const html=await info.text()
  ok(info.ok()&&html.includes('https://data.gov.sg/open-data-licence')&&
    html.includes('https://opendatacommons.org/licenses/odbl/1-0/')&&html.includes('/notices.txt'),'licences available')
  const notices=await ctx.request.get(new URL('/notices.txt',url).href)
  ok(notices.ok()&&(await notices.text()).includes('MIT License'),'notices available')
  await tap('.manual-head button:last-child')
  ok(!(await state()).fly&&await menu.getByText(/wheel/i).count()>0,'Help can explain flight without taking off')
  await snap('help')
  await tap('#phone-tab-time')
  ok(await menu.locator('.sceneoption').count()===9,'Live and eight time presets')
  await tap('.step-time')
  await hud(false)
  ok(await p.evaluate(()=>Math.abs(__sg.game.env.hour-9)<.01),'Next cycles from Dawn to Morning')
  await but('Share').tap()
  await p.locator('.shareframe').waitFor()
  ok((await p.locator('.url').inputValue()).includes('?at='),'Share contains the live view link and a frame')
  await tap('.copy')
  await p.waitForFunction(()=>document.querySelector('.copyreport')?.textContent==='Link copied')
  ok(await p.evaluate(()=>window.savedView===__sg.game.link()),'Share copies this position and time')
  await tap('.copy')
  await p.waitForFunction(()=>document.querySelector('.copyreport')?.textContent.includes('Select the link'))
  ok(await p.locator('.url').evaluate(e=>e.selectionStart===0&&e.selectionEnd===e.value.length),'clipboard denial leaves the full link selected')
  await tap('.panel .close')
  const sidestep=async()=>{
    await p.keyboard.down('d');await wait(940);await p.keyboard.up('d')
    await wait(200)
  }
  const hasTrail=()=>p.locator('.nearby').evaluate(canvas=>{
    const pixels=canvas.getContext('2d').getImageData(0,0,canvas.width,canvas.height).data
    for(let i=0;i<pixels.length;i+=4)if(pixels[i]===255&&pixels[i+1]===150&&pixels[i+2]===128)return true
    return false
  })
  await sidestep()
  await tap('.mini-map')
  ok(await p.locator('.map-credit a').getAttribute('href')==='/credits.html','map links to sources')
  await but('Zoom in').tap()
  await but('Use north up').tap()
  ok(await but('Use heading up').isVisible(),'orientation switch')
  const pos=await centre('.nearby')
  await p.mouse.move(pos.x,pos.y);await p.mouse.down();await p.mouse.move(pos.x+55,pos.y+15);await p.mouse.up()
  await p.locator('.map-actions .away').waitFor()
  await but('Centre map on me').tap()
  ok(!await p.locator('.away').count(),'pan and centre the nearby map')
  await snap('nearby')
  await but('Zoom in').focus()
  await p.keyboard.press('Enter')
  await p.keyboard.press('Enter')
  ok(await but('Zoom in').isDisabled()&&await p.locator('.atlas :focus').count()===1,'zoom limit keeps focus in the map')
  await p.keyboard.press('-')
  ok(await but('Zoom in').isEnabled(),'keyboard zoom reverses at the limit')
  await p.keyboard.press('=')
  ok(await hasTrail(),'a walk leaves a visible trail')
  await but('Singapore').tap()
  ok(await p.locator('.goto').count()===9,'island map has all destinations')
  await p.waitForFunction(()=>[...document.querySelectorAll('.goto img')].every(i=>i.naturalWidth>0))
  await wait(250)
  await snap('island')
  await but('Nearby').tap()
  await but('Return to the starting view').tap()
  await hud(false)
  const reset=await state()
  ok(Math.hypot(reset.x-start.x,reset.z-start.z)<.1&&Math.abs(reset.yaw-start.yaw)<.01,'reset returns to trip origin')
  async function cleared(from){
    await p.keyboard.press('m')
    await p.locator('.nearby').waitFor()
    await p.keyboard.press('=');await p.keyboard.press('=');await p.keyboard.press('=')
    ok(!await hasTrail(),from+' clears the old trail')
    await p.keyboard.press('Escape')
  }
  await cleared('Nearby reset')
  await sidestep()
  await p.keyboard.press('h')
  await tap('#phone-tab-controls')
  await but('Reset view').tap()
  await hud(false)
  await cleared('Controls reset')
  await but('Fly').tap()
  await hud(true)
  const ground=await state(),up=await centre('.roller button[aria-label="Go up"]')
  await p.mouse.move(up.x,up.y);await p.mouse.down();await wait(1500);await p.mouse.up();await wait(220)
  const h=await state()
  ok(h.fly&&h.y>ground.y+2&&!h.keys.length&&!h.vertical,'hold to climb and release')
  const wheel=await centre('.rollface')
  await p.mouse.move(wheel.x,wheel.y);await p.mouse.down();await p.mouse.move(wheel.x,wheel.y-150);await p.mouse.up()
  await wait(1000)
  const high=await state()
  ok(high.y>h.y+60,'drag the wheel past its bounds to climb')
  await snap('fly')
  const mid={x:p.viewportSize().width*.55,y:p.viewportSize().height*.38}
  await p.mouse.move(mid.x,mid.y);await p.mouse.down();await p.mouse.move(mid.x,mid.y+90);await p.mouse.up()
  await wait(100)
  const forward=async()=>{
    const b=await centre('.joystick')
    await p.mouse.move(b.x,b.y);await p.mouse.down();await p.mouse.move(b.x,b.y-48)
    await wait(540);await p.mouse.up()
    return state()
  }
  const before=await state(),level=await forward()
  ok(level.pitch>.15&&Math.hypot(before.x-level.x,before.z-level.z)>4&&Math.abs(level.y-before.y)<.1,'level flight goes forward while looking down')
  const keyboardForward=async()=>{
    await p.keyboard.down('w');await wait(435);await p.keyboard.up('w')
    return state()
  }
  const keyLevel=await keyboardForward()
  ok(Math.abs(keyLevel.y-level.y)<.1&&Math.hypot(keyLevel.x-level.x,keyLevel.z-level.z)>4,'Stay level applies to a connected keyboard')
  await tap('.menu-shortcut')
  await tap('#phone-tab-controls')
  await but('Follow gaze').tap()
  await tap('.close')
  const gaze=await forward()
  ok(gaze.y<level.y-1,'optional Follow gaze descends while looking down')
  ok((await keyboardForward()).y<gaze.y-1,'Follow gaze also applies to a connected keyboard')
  const boost=await centre('.actions [aria-label="Boost, hold"]')
  await p.mouse.move(boost.x,boost.y);await p.mouse.down()
  ok((await state()).fast,'Boost responds to a hold')
  await p.evaluate(()=>window.dispatchEvent(new Event('blur')))
  await p.mouse.up()
  ok(!(await state()).fast,'focus loss releases Boost')
  await p.keyboard.press('h')
  await menu.waitFor()
  await p.keyboard.down('w')
  ok(!(await state()).keys.length,'menu blocks game shortcuts')
  await p.keyboard.up('w')
  await p.keyboard.press('Escape')
  await hud(true)
  await tap('.menu-shortcut')
  await but('Changi Airport').tap()
  await but('Walk, land if flying').tap({timeout:30000})
  await hud(false)
  ok(await p.evaluate(()=>{
    const g=__sg.game,[x,z]=g.region.fromLatLon(1.349,103.983)
    return Math.hypot(g.cam.position.x-x,g.cam.position.z-z)<400
  }),'Walk during travel cannot pull you back from Changi')
  await snap('end')
  if(engine==='chromium'&&name==='upright'){
    const arrived=await p.evaluate(async()=>{
      const g=__sg.game,r=g.region,[x,z]=__sg.latlon(1.28345,103.8442)
      const town=r.live.find(l=>l.mod.id==='lm-town-chinatown'),missing=r.missing
      let first,until=0
      r.missing=function(X,Z,reach){
        const areas=missing.call(this,X,Z,reach)
        if(X!==x||Z!==z||reach!==1)return areas
        if(town.built&&!first){
          first=town.root.children[0]
          until=performance.now()+900
        }
        return performance.now()<until?['delayed neighbour']:areas
      }
      try{await __sg.go(x,z,0,0)}
      finally{r.missing=missing}
      const {pos}=g.player
      return first&&town.built&&town.root.children[0]===first&&Math.hypot(pos.x-x,pos.z-z)<.1&&
        r.world.groundAt(pos.x,pos.z,pos.y,.55,1.7)!==null
    })
    ok(arrived,'Chinatown stays loaded while the last neighbour is delayed')
    // A wider view over the bay exposes ground tiles that were off screen when their worker stopped.
    await p.setViewportSize({width:390,height:810})
    const settled=await p.evaluate(async()=>{
      const [x,z]=__sg.latlon(1.28717,103.86780)
      await __sg.game.go(x,z,245*Math.PI/180,230,12*Math.PI/180)
      return __sg.settle(25000)
    })
    ok(settled<25000,'flight over the bay settles before rotation')
    await p.waitForFunction(()=>__sg.game.region.pool.length===0,null,{timeout:25000})
    await wait(650)
    await p.setViewportSize({width:812,height:375})
    await hud(true)
    await wait(850)
    ok(await p.evaluate(()=>{
      const g=__sg.game,gl=g.r.getContext()
      return !gl.isContextLost()&&gl.getError()===gl.NO_ERROR&&__sg.stats().tris>50000
    }),'rotation after worker shutdown can draw the newly visible ground')
    await snap('idle-rotation')
  }
  ok(!errors.length,'no errors '+errors.join(' | '))
  await ctx.close()
}
try{
  for(const [name,device] of [['upright','iPhone 15'],['sideways','iPhone SE landscape']]){
    if(only==='both'||only===name)await check(name,device)
  }
  const p=await browser.newPage()
  await p.addInitScript(()=>{HTMLCanvasElement.prototype.getContext=()=>null})
  await p.goto(url)
  await p.getByText(/could not start/i).waitFor()
  console.log('pass no 3D explains failure')
}finally{await browser.close()}
