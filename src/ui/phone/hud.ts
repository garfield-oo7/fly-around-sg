import type {Game} from '../../core/game'
import {icon, type PhoneActions} from './shared'

type Grip = { el: HTMLElement; tap?:boolean; move?:(e:PointerEvent)=>void; release:(e?:PointerEvent)=>void }

const arrows = [0,90,180,270].map(a =>
  '<g transform="rotate('+a+' 50 50)"><path d="M45.8 12.4 50 8l4.2 4.4" stroke-width="1.65"/>'+
  '<path d="M31 12l1 1.8m36 0 1-1.8" stroke-width="1.5" opacity=".55"/></g>').join('')

export function createHud(host:HTMLElement, game:Game, actions:PhoneActions, mini:HTMLButtonElement, switchMode:()=>void) {
  const {input,fly}=game
  const grips=new Map<number,Grip>()
  const hud=document.createElement('div')
  hud.className='hud'
  host.append(hud)

  function release(id:number, e?:PointerEvent) {
    const held=grips.get(id)
    if(!held)return
    grips.delete(id)
    held.el.classList.remove('pressed')
    if(held.el.hasPointerCapture(id))held.el.releasePointerCapture(id)
    held.release(e)
  }
  function cancel() {
    for(const id of grips.keys())release(id)
  }
  function grip(el:HTMLElement, start:(e:PointerEvent)=>Omit<Grip,'el'>) {
    el.onpointerdown=e=>{
      if(e.button!==0||!input.enabled||[...grips.values()].some(g=>g.el===el))return
      e.preventDefault()
      el.setPointerCapture(e.pointerId)
      el.classList.add('pressed')
      grips.set(e.pointerId,{el,...start(e)})
    }
  }
  hud.onpointermove=e=>grips.get(e.pointerId)?.move?.(e)
  hud.onpointerup=e=>release(e.pointerId,e)
  hud.onpointercancel=hud.onlostpointercapture=e=>release(e.pointerId)
  hud.oncontextmenu=e=>e.preventDefault()
  // iOS and Chromium can suppress click while the other thumb is on the joystick.
  hud.addEventListener('pointerdown',e=>{
    if(e.pointerType!=='touch'||!input.enabled||(e.isPrimary&&!grips.size&&!input.dragging))return
    const b=(e.target as Element).closest('button')
    if(!b||b.onpointerdown||b.disabled)return
    e.preventDefault()
    b.setPointerCapture(e.pointerId)
    b.classList.add('pressed')
    grips.set(e.pointerId,{el:b,tap:true,release:up=>{
      if(up&&document.elementFromPoint(up.clientX,up.clientY)?.closest('button')===b)b.click()
    }})
  })

  hud.addEventListener('touchstart',e=>{
    if(e.cancelable&&[...grips.values()].some(g=>g.tap))e.preventDefault()
  },{passive:false})

  function group(parent:HTMLElement,cls:string) {
    const el=document.createElement('div')
    el.className=cls
    parent.append(el)
    return el
  }
  function button(parent:HTMLElement,glyph:string,text:string,tap?:()=>void,cls='') {
    const b=document.createElement('button')
    b.type='button'
    b.className=cls
    b.innerHTML=icon(glyph)
    if(text){
      const span=document.createElement('span')
      span.textContent=text
      b.append(span)
    }
    if(tap)b.onclick=tap
    parent.append(b)
    return b
  }

  function joystick() {
    const pad=group(hud,'joystick')
    pad.tabIndex=0
    pad.setAttribute('role','group')
    pad.ariaLabel='Movement joystick'
    pad.innerHTML='<svg class="nubs" viewBox="0 0 100 100" aria-hidden="true">'+arrows+
      '</svg><span class="knob">'+icon('move')+'</span><span class="motion"></span>'
    const motion=pad.querySelector<HTMLElement>('.motion')!
    grip(pad,e=>{
      const box=pad.getBoundingClientRect(),radius=box.width*.31
      const move=(p:PointerEvent)=>{
        const x=p.clientX-box.left-box.width/2,y=p.clientY-box.top-box.height/2
        const length=Math.hypot(x,y),scale=Math.max(radius,length)
        const r=length<radius*.06?0:x/scale,f=length<radius*.06?0:-y/scale
        input.setTouchMove(r,f)
        pad.style.setProperty('--x',r*radius+'px')
        pad.style.setProperty('--y',-f*radius+'px')
        const label=Math.abs(r)>Math.abs(f)?r<0?'Left':'Right':f<0?'Back':'Forward'
        motion.textContent=r||f?label+' '+Math.round(100*Math.hypot(r,f))+'%':'Move'
      }
      move(e)
      return {move,release(){
        input.setTouchMove(0,0)
        pad.style.removeProperty('--x')
        pad.style.removeProperty('--y')
      }}
    })
  }

  function altitudeWheel() {
    const roller=group(hud,'roller')
    const read=group(roller,'speed')
    const step=(dir:number)=>{input.touchStep+=dir*Math.max(1,Math.round(.025*fly.up))}
    function arrow(dir:number) {
      const b=button(roller,dir>0?'up':'down','')
      b.ariaLabel=dir>0?'Go up':'Go down'
      b.onclick=e=>{if(e.detail===0)step(dir)}
      grip(b,()=>{
        step(dir)
        const repeat=window.setTimeout(()=>{input.touchLift=dir},220)
        return {release(){
          clearTimeout(repeat)
          if(input.touchLift===dir)input.touchLift=0
        }}
      })
    }
    arrow(1)
    const wheel=group(roller,'rollface')
    wheel.tabIndex=0
    wheel.setAttribute('role','slider')
    wheel.ariaLabel='Altitude wheel'
    wheel.setAttribute('aria-orientation','vertical')
    wheel.setAttribute('aria-valuemin','0')
    wheel.setAttribute('aria-valuemax','9000')
    grip(wheel,e=>{
      let last=e.clientY
      const scale=Math.max(.45,fly.up*.005)
      return {move(p){
        input.touchStep+=(last-p.clientY)*scale
        last=p.clientY
      },release(){}}
    })
    wheel.onwheel=e=>{e.preventDefault();step(-Math.sign(e.deltaY))}
    wheel.onkeydown=e=>{
      if(!['ArrowUp','ArrowDown','ArrowRight','ArrowLeft','Home','End'].includes(e.key))return
      e.preventDefault()
      e.stopPropagation()
      if(e.key==='Home'||e.key==='End')input.touchStep=e.key==='Home'?-9000:9000
      else step(e.key==='ArrowUp'||e.key==='ArrowRight'?1:-1)
    }
    arrow(-1)
    return ()=>{
      const metres=Math.max(0,Math.round(fly.up))
      if(read.textContent===metres+' m')return
      read.textContent=metres+' m'
      wheel.setAttribute('aria-valuenow',String(metres))
      wheel.setAttribute('aria-valuetext',metres+' metres above ground')
      wheel.style.setProperty('--tick',(-metres%5.5)+'px')
    }
  }

  let air:boolean|undefined,landscape:boolean,update:()=>void
  function build(wide:boolean) {
    cancel()
    hud.replaceChildren()
    air=fly.on
    landscape=wide
    host.classList.toggle('air',air)
    host.classList.toggle('ground',!air)
    const top=group(hud,'top')
    const header=air||wide?group(top,'navcap'):top
    const places=()=>actions.menu('places'),time=()=>actions.menu('time')
    const label=button(header,'pin',' ',places,air||wide?'':'where glass')
    const clock=button(header,'clock',' ',time,air||wide?'':'exposure glass')
    const share=()=>actions.menu('share')
    function menu(parent:HTMLElement) {
      const b=button(parent,'menu',wide?'':'Menu',places,air&&!wide?'menu-shortcut glass':'menu-shortcut')
      b.ariaLabel='Menu'
      b.setAttribute('aria-haspopup','dialog')
    }
    if(wide){
      const tools=group(top,'tools glass')
      button(tools,'share','',share).ariaLabel='Share'
      menu(tools)
    }else if(air)menu(top)
    hud.append(mini)
    joystick()
    const row=group(hud,'actions')
    if(wide){
      const mode=button(row,air?'walk':'fly',air?'Walk':'Fly',switchMode,'round primary')
      if(air)mode.ariaLabel='Walk, land if flying'
    }
    const fast=button(row,air?'boost':'run',air?'Boost':'Run',undefined,'round')
    fast.ariaLabel=(air?'Boost':'Run')+', hold'
    grip(fast,()=>{
      input.touchFast=true
      return {release(){input.touchFast=false}}
    })
    const holdKey=(e:KeyboardEvent)=>e.code==='Space'||e.code==='Enter'
    fast.onkeydown=e=>{
      if(!holdKey(e))return
      e.preventDefault();e.stopPropagation()
      fast.classList.add('pressed')
      input.touchFast=true
    }
    const unhold=()=>{fast.classList.remove('pressed');input.touchFast=false}
    fast.onkeyup=e=>{if(holdKey(e))unhold()}
    fast.onblur=unhold
    let altitude:(()=>void)|undefined,dockTime:HTMLButtonElement|undefined
    if(air)altitude=altitudeWheel()
    else button(row,'jump','Jump',()=>input.jump(),'round')
    if(air&&!wide) {
      const modes=group(hud,'mode-rail')
      modes.setAttribute('role','group')
      modes.ariaLabel='Movement mode'
      const walk=button(modes,'walk','Walk',switchMode)
      walk.ariaLabel='Walk, land if flying'
      walk.setAttribute('aria-pressed','false')
      button(modes,'fly','Fly').setAttribute('aria-pressed','true')
    } else if(!wide) {
      const dock=document.createElement('nav')
      dock.ariaLabel='Quick access'
      dock.className='dock'
      hud.append(dock)
      button(dock,'map','Places',places)
      dockTime=button(dock,'clock','Time',time)
      button(dock,'fly','Fly',switchMode,'primary')
      button(dock,'share','Share',share)
      menu(dock)
    }
    let previous=''
    update=()=>{
      altitude?.()
      const name=actions.placeName(),hour=actions.clock(),timeName=actions.timeName()
      if(previous===name+hour+timeName)return
      previous=name+hour+timeName
      label.lastElementChild!.textContent=name
      label.ariaLabel='Change place, '+name
      clock.lastElementChild!.textContent=hour
      clock.ariaLabel='Change time, '+timeName+' '+hour
      const h=game.env.hour
      const glyph=game.env.live?'live':h<6.5||h>=19.5?'moon':h<8||h>=18?'sunset':'sun'
      for(const b of [clock,dockTime])if(b){
        b.firstElementChild!.outerHTML=icon(glyph)
      }
    }
  }
  return {hud,cancel,sync(){
    const wide=host.classList.contains('wide')
    if(air!==fly.on||landscape!==wide)build(wide)
    update()
  }}
}
