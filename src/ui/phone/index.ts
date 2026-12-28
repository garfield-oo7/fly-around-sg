import './controls.css'
import type {Game} from '../../core/game'
import {MERLION_PARK,PLACES,TIMES} from '../../core/scenes'
import {createHud} from './hud'
import {openMenu} from './menu'
import {createMap} from './map'
import {AWAY,CUSTOM_HOUR,LIVE,type MenuTab,type PhoneActions} from './shared'

function geography(game:Game) {
  const region=game.region!
  const points=PLACES.map(p=>region.fromLatLon(p.lat,p.lon))
  const names=region.index.places?.filter(p=>p.k==='town'||p.k==='island'||p.k==='mrt')??[]
  function placeIndex() {
    const {x,z}=(game.fly.on?game.fly:game.player).pos
    const [mx,mz]=MERLION_PARK,parkRadius=200
    if(Math.hypot(x-mx,z-mz)<parkRadius)return 0
    let best=1100,index=AWAY
    points.forEach(([px,pz],i)=>{
      const d=Math.hypot(px-x,pz-z)
      if(d<best){best=d;index=i}
    })
    return index
  }
  function placeName() {
    const p=PLACES[placeIndex()]
    if(p)return p.name
    const {x,z}=(game.fly.on?game.fly:game.player).pos
    let best=1800,name='Singapore'
    for(const pt of names){
      const d=(pt.x-x)**2+(pt.z-z)**2
      if(d<best*best){best=Math.sqrt(d);name=pt.n}
    }
    return name
  }
  return {placeIndex,placeName,points}
}

function startOfTrip(game:Game) {
  const {pos:{x,z},yaw,pitch}=game.fly.on?game.fly:game.player
  const deck=new URL(game.link()).searchParams.has('deck')
  return {x,z,yaw,pitch,up:game.fly.on?Math.max(4,game.fly.up):0,deck}
}

export function phone(game:Game,ui:HTMLElement) {
  const {input,fly,player,env}=game
  const root=document.createElement('div')
  root.className='phone-ui'
  const layer=document.createElement('div')
  layer.className='layer'
  layer.hidden=true
  const toast=document.createElement('div')
  toast.className='toast'
  toast.setAttribute('role','status')
  root.append(layer,toast)
  const {placeIndex,placeName,points}=geography(game)
  let origin=startOfTrip(game),timer=0,busy=false
  let overlay:MenuTab|'map'|undefined,dispose:(()=>void)|undefined,previous:HTMLElement|null=null
  function notify(text:string) {
    clearTimeout(timer)
    toast.textContent=text
    toast.classList.add('show')
    timer=window.setTimeout(()=>toast.classList.remove('show'),1800)
  }
  function clock() {
    const mins=Math.round(env.hour*60)%1440
    const two=(n:number)=>String(n).padStart(2,'0')
    return two(Math.floor(mins/60))+':'+two(mins%60)
  }
  function timeIndex(){
    if(env.live)return LIVE
    const i=TIMES.findIndex(t=>Math.abs(t.hour-env.hour)<.01)
    return i<0?CUSTOM_HOUR:i
  }
  const timeName=()=>env.live?'Live':TIMES[timeIndex()]?.name??clock()
  function nextTime() {
    const next=Math.max(0,timeIndex()+1)
    time(next<TIMES.length?next:LIVE)
  }
  function time(i:number) {
    if(i===LIVE)env.now()
    else env.set(TIMES[i].hour)
    close()
    notify(timeName()+' · '+clock()+' SGT')
  }
  function stop() {
    controls.cancel()
    input.clear()
    player.speed=0
    player.goal=null
    if(fly.on)fly.start(fly.pos,fly.yaw,fly.pitch)
  }
  function show(view:MenuTab|'map') {
    if(busy)return
    if(!overlay)previous=document.activeElement instanceof HTMLElement?document.activeElement:null
    dispose?.()
    stop()
    input.enabled=false
    toast.classList.remove('show')
    controls.hud.hidden=true
    layer.hidden=false
    overlay=view
    dispose=view==='map'?map.open(layer):openMenu(layer,game,actions,view)
    game.setAtlasOpen(view==='map')
    layer.querySelector<HTMLElement>('[aria-selected=true], .map-x')?.focus({preventScroll:true})
  }
  function close() {
    dispose?.()
    dispose=overlay=undefined
    game.setAtlasOpen(false)
    layer.hidden=true
    controls.hud.hidden=false
    input.enabled=!busy
    sync()
    if(!busy&&previous?.isConnected)previous.focus({preventScroll:true})
    previous=null
  }
  async function travel(arrive:()=>Promise<void>|void) {
    if(busy)return
    busy=true
    stop()
    close()
    controls.hud.inert=true
    const pending=window.setTimeout(()=>notify('Loading the view…'),350)
    try{await arrive()}
    catch(error){console.warn('Travel failed',error);notify('Could not reach this view. Try again.')}
    finally {
      clearTimeout(pending)
      busy=false
      input.enabled=true
      controls.hud.inert=false
      sync()
    }
  }
  function switchMode() {
    if(game.google?.on){notify('Leave Google view to land');return}
    const wasFlying=fly.on
    void travel(async()=>{
      await game.toggleFly()
      notify(wasFlying===fly.on?'Street still loading. Try landing again.':fly.on?'Flying':'Walking')
    })
  }
  function place(i:number) {
    const p=PLACES[i],[x,z]=points[i]
    const up=p.up||(fly.on?Math.max(4,fly.up):0)
    void travel(async()=>{
      await game.go(x,z,p.heading*Math.PI/180,up)
      origin=startOfTrip(game)
      map.resetTrip()
      notify(p.name+(p.up?' · Flying':''))
    })
  }
  function reset() {
    const {x,z,yaw,up,pitch,deck}=origin
    void travel(async()=>{
      await game.go(x,z,yaw,up,pitch,deck?'deck':undefined)
      map.resetTrip()
      notify('Back at the start')
    })
  }
  const actions:PhoneActions={place,placeIndex,placeName,time,nextTime,timeIndex,timeName,clock,reset,origin:()=>origin,
    menu:show,map:()=>show('map'),close,guide:value=>{fly.followGaze=value},follows:()=>fly.followGaze}
  const map=createMap(game,actions)
  const controls=createHud(root,game,actions,map.mini,switchMode)
  function sync() {
    if(document.hidden||!game.going)return
    if(!overlay)controls.sync()
    if(!overlay||overlay==='map')map.update()
  }
  function layout() {
    const w=innerWidth,h=innerHeight,wide=w>h
    root.classList.toggle('wide',wide)
    root.classList.toggle('compact',wide?w<690||h<360:w<375||h<720)
    root.classList.toggle('small',!wide&&(w<351||h<600))
    root.classList.toggle('short',wide&&h<333)
    sync()
  }
  async function copy() {
    try{await navigator.clipboard.writeText(game.link());notify('Link copied')}
    catch{show('share')}
  }
  function shortcut(e:KeyboardEvent) {
    if(!game.going||busy||e.metaKey||e.ctrlKey||e.altKey||e.defaultPrevented)return
    if(overlay&&e.key==='Tab'){
      const list=[...layer.querySelectorAll<HTMLElement>('a[href],button,input,[tabindex]')]
        .filter(el=>el.tabIndex>=0&&!el.matches(':disabled')&&el.getClientRects().length)
      if(!list.length)return
      const first=list[0],last=list[list.length-1]
      if(!layer.contains(document.activeElement)||(e.shiftKey?document.activeElement===first:document.activeElement===last)){
        e.preventDefault()
        ;(e.shiftKey?last:first).focus()
      }
      return
    }
    if(e.code!=='Escape'&&(e.target as Element)?.matches?.('input,textarea,select,[contenteditable]'))return
    const n=/^Digit\d$/.test(e.code)?+e.code[5]:-1
    let run:(()=>void)|undefined
    if(e.code==='Escape'&&overlay)run=close
    else if(e.key==='?')run=()=>show('help')
    else if(e.code==='KeyH')run=overlay?close:()=>show('places')
    else if(e.code==='KeyM')run=overlay==='map'?close:actions.map
    else if(!overlay){
      if(e.code==='KeyF')run=switchMode
      else if(e.code==='KeyL')run=copy
      else if(e.code==='KeyT')run=nextTime
      else if(n===0)run=()=>time(LIVE)
      else if(n>0&&e.shiftKey&&TIMES[n-1])run=()=>time(n-1)
      else if(n>0&&!e.shiftKey)run=()=>place(n-1)
      else if(e.code==='KeyG'&&import.meta.env.VITE_GOOGLE_3D_KEY)run=()=>travel(async()=>notify(await game.toggleGoogle()))
    }
    if(run){
      e.preventDefault()
      e.stopPropagation()
      if(!e.repeat)run()
    }
  }
  ui.append(root)
  input.touchPad=true
  layout()
  controls.hud.addEventListener('keydown',e=>{
    if(e.code==='Space'&&(e.target as Element).closest('button'))e.stopPropagation()
  })
  addEventListener('keydown',shortcut,true)
  addEventListener('resize',()=>{stop();layout()})
  addEventListener('blur',stop)
  document.addEventListener('visibilitychange',()=>document.hidden?stop():sync())
  window.setInterval(sync,125)
}
