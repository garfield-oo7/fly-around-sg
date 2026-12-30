import type {Game} from '../../core/game'
import type {Pt} from '../../core/types'
import {cartography} from './cartography'
import {gestures} from './gestures'
import {overview} from './overview'
import {clamp,cropLabels,drawCursor,drawTrail,prep,type Chart,type Context,type Project} from './pen'
import {createSearch,type Search} from './search'
import {button,type MapActions} from './shared'
import './map.css'

const directions='N NNE NE ENE E ESE SE SSE S SSW SW WSW W WNW NW NNW'.split(' ')
function bearing(yaw:number){
  const a=(yaw*180/Math.PI%360+360)%360
  return String(Math.round(a)%360).padStart(3,'0')+'° '+directions[Math.round(a/22.5)%16]
}
function compass(c:Context,w:number,h:number,theta:number,sites:Chart['sites'],screen:Project,origin:Pt){
  const g=c.createRadialGradient(w/2,h/2,w*.12,w/2,h/2,w*.51)
  g.addColorStop(0,'#07121c00');g.addColorStop(1,'#03182760')
  c.fillStyle=g;c.fillRect(0,0,w,h)
  const marks:Pt[]=[]
  for(const {k,x,z} of sites){
    if(k!=='landmark')continue
    const [u,v]=screen(x,z)
    if(Math.hypot(u-w/2,v-h/2)>w*.46||Math.hypot(u-origin[0],v-origin[1])<13||marks.some(([a,b])=>Math.hypot(u-a,v-b)<9))continue
    c.beginPath();c.arc(u,v,w<83?2.25:2.85,0,2*Math.PI);c.fillStyle='#ffda89';c.fill();c.strokeStyle='#1c3034';c.lineWidth=1.1;c.stroke()
    marks.push([u,v]);if(marks.length>=4)break
  }
  const size=w<83?6.75:8.2,r=w*.5-size-2.5-(Math.cos(theta)<-.75?7:0)
  const nx=w/2+Math.sin(theta)*r,ny=h/2-Math.cos(theta)*r
  c.beginPath();c.arc(nx,ny,size,0,2*Math.PI)
  c.fillStyle='#101d2be6';c.fill();c.strokeStyle='#ffffff99';c.lineWidth=.7;c.stroke()
  c.font='700 '+(size*1.31)+'px -apple-system, Arial';c.textAlign='center';c.textBaseline='middle';c.fillStyle='#fff';c.fillText('N',nx,ny+.6)
}

export function createMap(game:Game,actions:MapActions){
  const mini=document.createElement('button')
  mini.type='button'
  mini.className='mini-map'
  mini.setAttribute('aria-haspopup','dialog')
  mini.innerHTML='<canvas class="compass-map" aria-hidden="true"></canvas><span class="map-dir"></span>'
  mini.onclick=()=>actions.map()
  const dial=mini.querySelector('canvas')!,dir=mini.querySelector('span')!
  let chart:Chart|undefined,north=false,zoom=1,last=''
  let search:Search|undefined
  let panel:{canvas:HTMLCanvasElement;draw:(chart:Chart)=>void}|undefined
  let start:Pt
  const trail:Pt[]=[]
  function resetTrip(){
    const {x,z}=actions.origin()
    start=[x,z]
    trail.length=0
    trail.push(start)
    zoom=1
    last=''
  }
  resetTrip()
  const pose=()=>game.fly.on?game.fly:game.player
  const span=()=>game.fly.on?[2900,2290,1180,610,285][zoom]:[1540,720,400,260,155][zoom]

  function update(){
    if(!game.going||!game.region?.terrain||document.hidden)return
    const canvas=panel?.canvas??dial
    if(!canvas.clientWidth||!canvas.clientHeight)return
    chart??=cartography(game.region)
    const {pos:{x,z},yaw}=pose()
    const prev=trail.at(-1)!
    if(Math.hypot(x-prev[0],z-prev[1])>(game.fly.on?5:1)){
      trail.push([x,z])
      if(trail.length>512)trail.shift()
    }
    const key=[x,z,yaw,game.fly.on,game.fly.on?game.fly.up:0,game.activeWalk?.id,canvas.clientWidth,canvas.clientHeight,chart.revision].join('/')
    if(last===key)return
    last=key
    if(panel)panel.draw(chart)
    else{
      dir.textContent=bearing(yaw)
      mini.setAttribute('aria-label','Open map of '+actions.placeName())
      local(chart,dial,0,0)
    }
  }
  function refresh(){last='';update()}

  function local(map:Chart,canvas:HTMLCanvasElement,dx:number,dz:number){
    const d=prep(canvas)
    if(!d)return
    const {w,h,c}=d,{pos:{x,z},yaw}=pose(),theta=north?0:-yaw
    const large=canvas!==dial,bias=large||north?0:.128*h
    const px=x+dx,pz=z+dz,co=Math.cos(theta),si=Math.sin(theta)
    const width=game.fly.on?clamp(1050+game.fly.up*5.6,1120,2300):325
    const scale=large?Math.hypot(w,h)/span():w/width
    const screen:Project=(a,b)=>[w/2+((a-px)*co-(b-pz)*si)*scale,h/2+bias+((a-px)*si+(b-pz)*co)*scale]
    const origin=screen(x,z)
    c.save();c.translate(w/2,h/2+bias);c.rotate(theta);c.scale(scale,scale);c.translate(-px,-pz)
    const names=map.draw(c,px,pz,large?span()/2+14:width*.64,scale,!large)
    if(game.activeWalk?.trail)drawTrail(c,game.activeWalk.trail,scale,!large)
    c.restore()
    if(large)cropLabels(c,map.sites,names,screen,w,h,scale,(a,b,n)=>
      Math.abs(a-origin[0])<n+20&&Math.abs(b-origin[1])<29||
      (w>h?b>h-44||a+n>w-213&&b<76||a+n>w*.35&&b>h-92:b>h-91||a+n>w-77&&b<224))
    else compass(c,w,h,theta,map.sites,screen,origin)
    const distance=Math.hypot(x-start[0],z-start[1])
    if(distance>1||trail.length>2){
      c.save();c.lineCap='round';c.lineJoin='round';c.beginPath()
      for(const p of trail)c.lineTo(...screen(...p))
      c.lineTo(...origin)
      c.lineWidth=large?5:3.6;c.strokeStyle='#1b2b39b0';c.stroke()
      c.lineWidth=large?2.8:2;c.strokeStyle='#ff9680';c.stroke();c.restore()
      if(distance*scale>13){
        c.beginPath();c.arc(...screen(...start),large?4.7:3.4,0,Math.PI*2);c.fillStyle='#fff8de';c.fill()
        c.strokeStyle='#44312d';c.lineWidth=1.3;c.stroke()
      }
    }
    drawCursor(c,...origin,theta+yaw,large?13:clamp(w*.102,7.6,10))
    return {scale,theta,distance}
  }

  /** `find` puts the cursor in the search field. `city` starts on the whole island. */
  function open(host:HTMLElement,find=false,city=false){
    const atlas=document.createElement('section')
    atlas.className='atlas local'
    atlas.tabIndex=-1
    atlas.setAttribute('role','dialog')
    atlas.setAttribute('aria-modal','true')
    atlas.setAttribute('aria-label','Singapore map')
    atlas.innerHTML='<div class="map-head"><div class="selection" role="group" aria-label="Map view"></div></div><div class="local-view"></div><div class="map-credit"><a href="/credits.html" target="_blank" rel="noopener">© OpenStreetMap contributors · LTA · HDB · URA</a></div>'
    const view=atlas.querySelector<HTMLElement>('.local-view')!
    const near=button('pin','Nearby',()=>show(false),'Nearby')
    const island=button('map','Singapore',()=>show(true),'Singapore')
    const close=button('close','Close map',()=>actions.close())
    close.className='map-x'
    atlas.querySelector('.selection')!.append(near,island)
    let frame=0,whole:ReturnType<typeof overview>|undefined
    const field=search=createSearch({
      here:()=>pose().pos,
      visit:(to,signal)=>game.visit(to,signal),
      arrived:actions.arrived,
      changed:reason=>whole?.sync(reason),
      entered:()=>show(true),
      leave:()=>whole?.first()
    })
    const head=atlas.querySelector('.map-head')!
    head.prepend(field.form)
    head.append(close)
    host.append(atlas)
    // A software keyboard covers the page without changing its size. Keep the rows above it, and give them the
    // map's room while that leaves too little for both.
    const seen=window.visualViewport
    function fold(){
      const covered=seen&&seen.scale<1.05?Math.max(0,innerHeight-seen.height-seen.offsetTop):0
      atlas.style.setProperty('--covered',covered+'px')
      // A short viewport alone says nothing about the keyboard. A landscape
      // phone with a hardware keyboard still has room for the map beside the list.
      const editing=document.activeElement===field.input
      atlas.classList.toggle('typing',editing&&(covered>48||innerHeight<240)&&innerHeight-covered<520)
    }
    seen?.addEventListener('resize',fold)
    seen?.addEventListener('scroll',fold)
    addEventListener('resize',fold)
    field.input.addEventListener('focus',fold)
    field.input.addEventListener('blur',fold)
    function show(city:boolean){
      if(panel&&city===!!whole)return
      whole?.stop()
      whole=undefined
      if(!city)field.clear()
      atlas.className=city?'atlas island':'atlas local'
      view.className=city?'island-view':'local-view'
      near.setAttribute('aria-pressed',String(!city))
      island.setAttribute('aria-pressed',String(city))
      atlas.onkeydown=null
      view.replaceChildren()
      if(panel)panel.canvas.width=panel.canvas.height=0
      if(city)chart?.stop()
      if(city)panel=whole=overview(view,game,actions,field,refresh)
      else panel=nearby()
      if(whole)listen(whole.keys)
      refresh()
    }
    /** Keys for the map itself. The search field and the lists keep theirs. */
    function listen(keys:Record<string,()=>void>){
      atlas.onkeydown=e=>{
        if(e.altKey||e.ctrlKey||e.metaKey||!keys[e.code]||(e.target as Element).closest('.map-search,.island-scroll'))return
        e.preventDefault()
        if(e.code!=='KeyN'||!e.repeat)keys[e.code]()
      }
    }
    function nearby(){
      view.innerHTML='<canvas class="nearby" aria-label="Drag to pan across nearby streets" tabindex="0"></canvas><div class="map-scale"></div><div class="map-actions"></div><div class="position"><div class="local-name"><b></b><small></small></div></div>'
      const canvas=view.querySelector('canvas')!,scaleNode=view.querySelector<HTMLElement>('.map-scale')!
      let dx=0,dz=0,pinch=1
      function change(delta:number){zoom=clamp(zoom+delta,0,4);refresh()}
      const orient=button('up','Use north up',()=>{north=!north;refresh()})
      orient.className='north-switch';orient.dataset.act='north'
      const plus=button('plus','Zoom in',()=>change(1)),minus=button('minus','Zoom out',()=>change(-1))
      const centre=button('pin','Centre map on me',()=>{dx=dz=0;refresh()})
      view.querySelector('.map-actions')!.append(orient,plus,minus,centre)
      const clear=button('close','Hide walking route',()=>{
        game.activeWalk=undefined
        canvas.focus({preventScroll:true})
        refresh()
      })
      clear.className='end-walk'
      view.querySelector('.position')!.append(clear)
      if(actions.reset)view.querySelector('.position')!.append(button('reset','Return to the starting view',actions.reset,'Reset'))
      function pan(u:number,v:number){
        const a=north?0:pose().yaw,ratio=Math.hypot(canvas.clientWidth,canvas.clientHeight)/span()
        dx-=(u*Math.cos(a)-v*Math.sin(a))/ratio
        dz-=(u*Math.sin(a)+v*Math.cos(a))/ratio
        const bound=Math.max(1,Math.hypot(dx,dz)/Math.min(440,110+span()*.24))
        dx/=bound;dz/=bound
        if(!frame)frame=requestAnimationFrame(()=>{frame=0;refresh()})
      }
      // Five fixed scales, so a pinch or a wheel adds up to one step at a time.
      gestures(canvas,{pan,zoom(factor){
        pinch*=factor
        if(pinch<1.5&&pinch>1/1.5)return
        change(pinch>1?1:-1)
        pinch=1
      }})
      listen({
        ArrowLeft:()=>pan(42,0),ArrowRight:()=>pan(-42,0),ArrowUp:()=>pan(0,42),ArrowDown:()=>pan(0,-42),
        Equal:()=>plus.click(),Minus:()=>minus.click(),KeyN:()=>orient.click(),Home:()=>centre.click()
      })
      function draw(map:Chart){
        const d=local(map,canvas,dx,dz)
        if(!d)return
        const {scale,theta,distance}=d
        orient.querySelector('svg')!.style.transform='rotate('+theta+'rad)'
        orient.setAttribute('aria-pressed',String(north))
        orient.setAttribute('aria-label',north?'Use heading up':'Use north up')
        if((zoom===4&&document.activeElement===plus)||(zoom===0&&document.activeElement===minus))canvas.focus({preventScroll:true})
        plus.disabled=zoom===4;minus.disabled=zoom===0
        centre.classList.toggle('away',Math.hypot(dx,dz)>1)
        const metres=[5,10,20,25,50,100,200,250,500,1000].filter(m=>m*scale<=86).at(-1)??5
        scaleNode.textContent=metres+' m';scaleNode.style.setProperty('--length',metres*scale+'px')
        const walk=game.activeWalk
        clear.hidden=!walk
        view.querySelector('b')!.textContent=walk?.name??actions.placeName()
        const route=walk?.trail
        const mode=game.fly.on?Math.round(game.fly.up)+' m':'Walking'
        view.querySelector('small')!.textContent=route
          ? (route.from===route.to?'Loop from ':'To ')+route.to
          : bearing(pose().yaw)+' · '+mode+(actions.reset?' · '+Math.round(distance)+' m from start':'')
      }
      return {canvas,draw}
    }
    show(city&&(!game.activeWalk||find))
    if(find)field.input.focus({preventScroll:true})
    return ()=>{
      // A trip still under way ends here: closing the map is a way to call it off.
      field.dispose()
      search=undefined
      seen?.removeEventListener('resize',fold)
      seen?.removeEventListener('scroll',fold)
      removeEventListener('resize',fold)
      cancelAnimationFrame(frame)
      whole?.stop()
      chart?.stop()
      if(panel)panel.canvas.width=panel.canvas.height=0
      panel=undefined;last=''
      atlas.remove()
    }
  }

  return {mini,update,open,resetTrip,
    restore:(query:string,submit:boolean)=>search?.restore(query,submit),
    /** True when Escape had something to undo in the search. */
    escape:()=>search?.escape()??false,
    find:()=>search?.input.focus({preventScroll:true})}
}
