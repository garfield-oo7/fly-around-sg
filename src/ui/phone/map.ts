import type {Game} from '../../core/game'
import {PLACES} from '../../core/scenes'
import type {Pt} from '../../core/types'
import {cartography,sea} from './cartography'
import {icon,type PhoneActions} from './shared'
import './map.css'

type Chart=ReturnType<typeof cartography>
type Context=CanvasRenderingContext2D
type Project=(x:number,z:number)=>Pt
const clamp=(x:number,min:number,max:number)=>Math.max(min,Math.min(max,x))
const directions='N NNE NE ENE E ESE SE SSE S SSW SW WSW W WNW NW NNW'.split(' ')
function bearing(yaw:number){
  const a=(yaw*180/Math.PI%360+360)%360
  return String(Math.round(a)%360).padStart(3,'0')+'° '+directions[Math.round(a/22.5)%16]
}
function prep(canvas:HTMLCanvasElement){
 const w=canvas.clientWidth,h=canvas.clientHeight,s=2
 if(!w||!h)return
 if(canvas.width!==w*s||canvas.height!==h*s){canvas.width=w*s;canvas.height=h*s}
 const c=canvas.getContext('2d',{alpha:false})!
 c.setTransform(s,0,0,s,0,0)
 c.fillStyle=sea;c.fillRect(0,0,w,h)
 c.imageSmoothingQuality='high'
 return {w,h,c}
}
function drawCursor(c:Context,x:number,y:number,a:number,size=11){
 c.save();c.translate(x,y);c.rotate(a);c.scale(size/11,size/11)
 const fan=c.createRadialGradient(0,0,1,0,0,40)
 fan.addColorStop(0,'#ffe7c781');fan.addColorStop(1,'#fbe4bc00')
 c.beginPath();c.moveTo(0,0);c.arc(0,0,41,-2.13,-1.01);c.closePath();c.fillStyle=fan;c.fill()
 c.shadowColor='#0a111fbc';c.shadowBlur=5;c.shadowOffsetY=1.3
 c.beginPath();c.moveTo(0,-11);c.lineTo(8,8);c.lineTo(0,4.7);c.lineTo(-8,8);c.closePath()
 c.lineJoin='round';c.lineWidth=2.35;c.strokeStyle='#ffffff';c.fillStyle='#f45d4f';c.fill();c.stroke()
 c.restore()
}
function cropLabels(c:Context,sites:Chart["sites"],names:ReturnType<Chart["draw"]>,screen:Project,w:number,h:number,origin:Pt,scale:number,wide:boolean){
 const used:number[][]=[],seen=new Set()
 const place=(name:string,kind:string,x:number,z:number)=>{
  if(seen.has(name))return
  const [sx,sy]=screen(x,z),small=kind==='road',station=kind==='mrt'
  if(sx<0||sy<0||sx>w||sy>h)return
  c.font=(small?'500 11.5px':'650 12px')+' -apple-system, BlinkMacSystemFont, Arial'
  const t=station?name+' MRT':name,n=c.measureText(t).width/2+3
  const y=sy+(small?0:14)
  if(sx<n+10||sx>w-10-n||y>(wide?h-44:h-53)||y<17)return
  const box=[sx-n,y-(small?9:21),sx+n,y+9]
  if(Math.abs(sx-origin[0])<n+20&&Math.abs(y-origin[1])<29)return
  if(wide? (sx+n>w-213&&y<76)||(sx+n>w*.35&&y>h-92) : (sx+n>w-77&&y<224)||y>h-91)return
  if(used.some(([a,b,g,d])=>box[0]<g+8&&box[2]>a-8&&box[1]<d+6&&box[3]>b-6))return
  if(!small){
   c.beginPath();c.arc(sx,sy,3.8,0,Math.PI*2);c.fillStyle=station?'#6fdfcf':'#ffcd73';c.fill()
   c.strokeStyle='#152c37';c.lineWidth=1.6;c.stroke()
  }
  c.lineJoin='round';c.lineWidth=3.75;c.strokeStyle='#193241f2'
  c.fillStyle=small?'#edf1ec':station?'#b0f8da':'#ffe3af'
  c.textAlign='center';c.textBaseline='middle';c.strokeText(t,sx,y);c.fillText(t,sx,y)
  used.push(box);seen.add(name)
 }
 for(const kind of ['landmark','mrt','town'])for(const p of sites)if(p.k===kind)place(p.n,p.k,p.x,p.z)
 for(let g=4;g>=0;g--)for(const [name,grade,x,z,l]of names)if(grade===g&&l*scale>20)place(name,'road',x,z)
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

function button(symbol:string,label:string,run:()=>void,text=''){
  const b=document.createElement('button')
  b.type='button'
  b.setAttribute('aria-label',label)
  b.innerHTML=icon(symbol)
  if(text)b.append(text)
  b.onclick=run
  return b
}

export function createMap(game:Game,actions:PhoneActions){
  const mini=document.createElement('button')
  mini.type='button'
  mini.className='mini-map'
  mini.setAttribute('aria-haspopup','dialog')
  mini.innerHTML='<canvas class="compass-map" aria-hidden="true"></canvas><span class="map-dir"></span>'
  mini.onclick=()=>actions.map()
  const dial=mini.querySelector('canvas')!,dir=mini.querySelector('span')!
  let chart:Chart|undefined,north=false,zoom=1,last=''
  let overviewImage:HTMLImageElement|undefined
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
    const key=[x,z,yaw,game.fly.on,game.fly.on?game.fly.up:0,canvas.clientWidth,canvas.clientHeight,chart.revision].join('/')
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
    c.restore()
    if(large)cropLabels(c,map.sites,names,screen,w,h,origin,scale,w>h)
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

  function open(host:HTMLElement){
    const atlas=document.createElement('section')
    atlas.className='atlas local'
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
    atlas.querySelector('.map-head')!.append(close)
    host.append(atlas)
    let frame=0
    function show(city:boolean){
      atlas.className=city?'atlas island':'atlas local'
      view.className=city?'island-view':'local-view'
      near.setAttribute('aria-pressed',String(!city))
      island.setAttribute('aria-pressed',String(city))
      atlas.onkeydown=null
      view.replaceChildren()
      if(panel)panel.canvas.width=panel.canvas.height=0
      if(city)chart?.stop()
      panel=city?overview(view):nearby()
      refresh()
    }
    function nearby(){
      view.innerHTML='<canvas class="nearby" aria-label="Drag to pan across nearby streets" tabindex="0"></canvas><div class="map-scale"></div><div class="map-actions"></div><div class="position"><div class="local-name"><b></b><small></small></div></div>'
      const canvas=view.querySelector('canvas')!,scaleNode=view.querySelector<HTMLElement>('.map-scale')!
      let dx=0,dz=0,grab:PointerEvent|undefined
      function change(delta:number){zoom=clamp(zoom+delta,0,4);refresh()}
      const orient=button('up','Use north up',()=>{north=!north;refresh()})
      orient.className='north-switch';orient.dataset.act='north'
      const plus=button('plus','Zoom in',()=>change(1)),minus=button('minus','Zoom out',()=>change(-1))
      const centre=button('pin','Centre map on me',()=>{dx=dz=0;refresh()})
      view.querySelector('.map-actions')!.append(orient,plus,minus,centre)
      view.querySelector('.position')!.append(button('reset','Return to the starting view',actions.reset,'Reset'))
      function pan(u:number,v:number){
        const a=north?0:pose().yaw,ratio=Math.hypot(canvas.clientWidth,canvas.clientHeight)/span()
        dx-=(u*Math.cos(a)-v*Math.sin(a))/ratio
        dz-=(u*Math.sin(a)+v*Math.cos(a))/ratio
        const bound=Math.max(1,Math.hypot(dx,dz)/Math.min(440,110+span()*.24))
        dx/=bound;dz/=bound
        if(!frame)frame=requestAnimationFrame(()=>{frame=0;refresh()})
      }
      canvas.onpointerdown=e=>{
        if(grab||e.button!==0)return
        e.preventDefault();canvas.setPointerCapture(e.pointerId);grab=e
      }
      canvas.onpointermove=e=>{
        if(grab?.pointerId!==e.pointerId)return
        pan(e.clientX-grab.clientX,e.clientY-grab.clientY)
        grab=e
      }
      canvas.onlostpointercapture=()=>{grab=undefined}
      canvas.onwheel=e=>{e.preventDefault();change(-Math.sign(e.deltaY))}
      const keys:Record<string,()=>void>={
        ArrowLeft:()=>pan(42,0),ArrowRight:()=>pan(-42,0),ArrowUp:()=>pan(0,42),ArrowDown:()=>pan(0,-42),
        Equal:()=>plus.click(),Minus:()=>minus.click(),KeyN:()=>orient.click(),Home:()=>centre.click()
      }
      atlas.onkeydown=e=>{
        if(e.altKey||e.ctrlKey||e.metaKey||!keys[e.code])return
        e.preventDefault()
        if(e.code!=='KeyN'||!e.repeat)keys[e.code]()
      }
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
        view.querySelector('b')!.textContent=actions.placeName()
        const mode=game.fly.on?Math.round(game.fly.up)+' m':'Walking'
        view.querySelector('small')!.textContent=bearing(pose().yaw)+' · '+mode+' · '+Math.round(distance)+' m from start'
      }
      return {canvas,draw}
    }
    show(false)
    return ()=>{
      cancelAnimationFrame(frame)
      chart?.stop()
      if(panel)panel.canvas.width=panel.canvas.height=0
      panel=undefined;last=''
      atlas.remove()
    }
  }

  function overview(view:HTMLElement){
    view.innerHTML='<div class="island-crop"><canvas aria-label="Tap a dot to highlight a destination in the list"></canvas></div><div class="island-scroll"><div class="place-label">Choose a destination</div></div>'
    const canvas=view.querySelector('canvas')!,list=view.querySelector<HTMLElement>('.island-scroll')!
    if(!overviewImage){
      overviewImage=new Image()
      overviewImage.onload=()=>{if(panel)refresh()}
      overviewImage.onerror=()=>{overviewImage=undefined}
      overviewImage.src='/menu/singapore.webp'
    }
    const current=actions.placeIndex()
    let selected=current,points:Pt[]=[]
    const rows=PLACES.map(({id,name},i)=>{
      const b=button(i===current?'check':'next','Go to '+name,()=>actions.place(i))
      b.className='goto'
      if(i===current)b.setAttribute('aria-current','location')
      const image=document.createElement('img'),label=document.createElement('span')
      image.alt='';image.src='/menu/'+id+'.webp';label.textContent=name
      b.prepend(image,label);list.append(b)
      return b
    })
    canvas.onclick=e=>{
      const box=canvas.getBoundingClientRect()
      let distance=27,hit=-1
      points.forEach(([u,v],i)=>{
        const d=Math.hypot(e.clientX-box.left-u,e.clientY-box.top-v)
        if(d<distance){distance=d;hit=i}
      })
      if(hit<0)return
      selected=hit
      rows.forEach((b,i)=>b.classList.toggle('highlighted',i===selected))
      const row=rows[selected]
      list.scrollTop=Math.max(0,row.offsetTop-(list.clientHeight-row.offsetHeight)/2)
      row.focus({preventScroll:true})
      refresh()
    }
    function draw(map:Chart){
      const d=prep(canvas)
      if(!d)return
      const {c,w,h}=d,region=game.region!,{nx,nz,x0,z0,cell}=region.terrain
      const scale=Math.min((w-17)/(nx*cell),(h-12)/(nz*cell))
      const ox=w/2-(x0+nx*cell/2)*scale,oz=h/2-(z0+nz*cell/2)*scale
      const point:Project=(x,z)=>[ox+x*scale,oz+z*scale]
      c.save();c.translate(ox,oz);c.scale(scale,scale)
      if(overviewImage?.naturalWidth)c.drawImage(overviewImage,x0,z0,nx*cell,nz*cell)
      else map.terrain(c)
      c.restore()
      points=PLACES.map(p=>point(...region.fromLatLon(p.lat,p.lon)))
      points.forEach(([x,y])=>{
        c.beginPath();c.arc(x,y,3.25,0,Math.PI*2);c.fillStyle='#ffdda0';c.fill()
        c.strokeStyle='#162b39';c.lineWidth=1.5;c.stroke()
      })
      const {pos,yaw}=pose(),loc=point(pos.x,pos.z)
      drawCursor(c,...loc,yaw,10)
      const here=selected<0,pick=here?loc:points[selected]
      if(!here){
        c.beginPath();c.arc(...pick,6.5,0,Math.PI*2);c.strokeStyle='#ffda89';c.lineWidth=1.6;c.stroke()
      }
      c.fillStyle=here?'#f2fbff':'#ffda89';c.strokeStyle='#102534dc';c.lineWidth=4;c.lineJoin='round'
      c.font='650 12.5px -apple-system,Arial';c.textAlign='center'
      const label=PLACES[selected]?.name??actions.placeName(),bw=c.measureText(label).width/2+8
      const u=clamp(pick[0],bw,w-bw),v=pick[1]>h-25?pick[1]-17:pick[1]+23
      c.strokeText(label,u,v);c.fillText(label,u,v)
    }
    return {canvas,draw}
  }
  return {mini,update,open,resetTrip}
}
