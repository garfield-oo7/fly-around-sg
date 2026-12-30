import type {Game} from '../../core/game'
import {PLACES} from '../../core/scenes'
import type {Pt} from '../../core/types'
import {around,glide,keep,pins,whole,zoomAt,type Box,type Camera,type Pin} from './camera'
import {districts} from './districts'
import {gestures} from './gestures'
import {clamp,cropLabels,drawCursor,drawTrail,prep,type Chart,type Project} from './pen'
import type {Search} from './search'
import {button,type MapActions} from './shared'

let picture:HTMLImageElement|undefined
/** View radius in metres, from centre to corner. */
const STREETS=1500,DISTRICTS=4096

/** The whole island: a map to drag and zoom beside the nine shortcuts or the places found. */
export function overview(view:HTMLElement,game:Game,actions:MapActions,search:Search,redraw:()=>void){
  view.innerHTML='<div class="island-crop"><canvas role="img" aria-label="Map of Singapore. Drag to pan. Tap a number to see the walks there, or a dot to preview a place in the list." tabindex="0"></canvas><div class="map-actions"></div></div>'+
    '<div class="island-scroll"><div class="shortcuts"><div class="place-label">Choose a destination</div></div></div>'
  const canvas=view.querySelector('canvas')!,list=view.querySelector<HTMLElement>('.island-scroll')!,shortcuts=list.querySelector<HTMLElement>('.shortcuts')!
  list.append(search.panel)
  const browse=button('walk','Browse nature trails',()=>{
    search.restore('Trails',false)
    if(!matchMedia('(pointer:coarse)').matches){
      search.input.focus({preventScroll:true})
      search.input.select()
    }else canvas.focus({preventScroll:true})
  },'Trails')
  browse.className='browse-walks'
  shortcuts.querySelector('.place-label')!.append(browse)
  if(!picture){
    picture=new Image()
    picture.onload=redraw
    picture.onerror=()=>{picture=undefined}
    picture.src='/menu/singapore.webp'
  }else if(!picture.complete)picture.addEventListener('load',redraw,{once:true})
  const region=game.region!,{nx,nz,x0,z0,cell}=region.terrain
  const sheets=districts(region,redraw)
  const land:Box={x0,z0,x1:x0+nx*cell,z1:z0+nz*cell}
  const spots=PLACES.map(p=>region.fromLatLon(p.lat,p.lon))
  const still=matchMedia('(prefers-reduced-motion:reduce)')

  let w=0,h=0,cam:Camera|undefined,frame=0,marks:Pin[]=[]
  const grouped=()=>search.area!==undefined&&search.rows.length>1
  // What the map frames by itself, until someone moves it by hand.
  let framed:(()=>Camera)|undefined=()=>whole(land,w,h)
  function set(next:Camera){
    cancelAnimationFrame(frame)
    frame=0
    cam=next
    redraw()
  }
  function ease(to:Camera){
    if(!cam||still.matches){set(to);return}
    cancelAnimationFrame(frame)
    const from=cam,t0=performance.now()
    const step=(now:number)=>{
      const t=clamp((now-t0)/260,0,1)
      cam=glide(from,to,1-(1-t)**3)
      frame=t<1?requestAnimationFrame(step):0
      redraw()
    }
    frame=requestAnimationFrame(step)
  }
  function show(to:()=>Camera){
    framed=to
    if(w)ease(to())
  }
  function zoom(factor:number,u=w/2,v=h/2){
    if(!cam)return
    framed=undefined
    set(zoomAt(cam,factor,u,v,land,w,h))
  }
  function pan(u:number,v:number){
    if(!cam)return
    framed=undefined
    set(keep({...cam,x:cam.x-u/cam.k,z:cam.z-v/cam.k},land,w,h))
  }
  const plus=button('plus','Zoom in',()=>zoom(2)),minus=button('minus','Zoom out',()=>zoom(.5))
  const all=button('map','Show all of Singapore',()=>{
    if(grouped())search.deselect()
    show(()=>whole(land,w,h))
  })
  view.querySelector('.map-actions')!.append(plus,minus,all)

  const current=actions.placeIndex()
  let selected=current
  const rows=PLACES.map(({id,name},i)=>{
    const b=button(i===current?'check':'next','Go to '+name,()=>actions.place(i))
    b.className='goto'
    if(i===current)b.setAttribute('aria-current','location')
    const image=document.createElement('img'),label=document.createElement('span'),key=document.createElement('kbd')
    image.alt='';image.src='/menu/'+id+'.webp';label.textContent=name;key.textContent=String(i+1)
    b.prepend(image,label,key);shortcuts.append(b)
    return b
  })
  function mark(i:number){
    selected=i
    rows.forEach((b,n)=>b.classList.toggle('highlighted',n===i))
    rows[i].focus({preventScroll:true})
    redraw()
  }
  shortcuts.onkeydown=e=>{
    const i=rows.indexOf(document.activeElement as HTMLButtonElement)
    if(i<0||e.key!=='ArrowDown'&&e.key!=='ArrowUp')return
    e.preventDefault()
    if(e.key==='ArrowUp'&&!i){search.input.focus({preventScroll:true});return}
    const next=clamp(i+(e.key==='ArrowDown'?1:-1),0,rows.length-1)
    mark(next)
    rows[next].scrollIntoView({block:'nearest'})
  }
  const nearest=(x:number,y:number)=>{
    let distance=27,hit:Pin|undefined
    marks.forEach(pin=>{
      const d=Math.hypot(x-pin.x,y-pin.y)
      if(d<distance){distance=d;hit=pin}
    })
    return hit
  }
  gestures(canvas,{pan,zoom,tap(x,y){
    const hit=nearest(x,y)
    if(!hit)return
    const index=hit.rows[0]
    if(search.typed){
      // At a shared entrance, a second tap should advance through the walks
      // even when there is nothing left to narrow down.
      if(hit.rows.length>1&&hit.rows.length===search.rows.length)search.choose((search.active+1)%hit.rows.length)
      else if(hit.rows.length>1)search.narrow(hit.rows)
      else search.choose(index)
      return
    }
    mark(index)
    const row=rows[index]
    list.scrollTop=Math.max(0,row.offsetTop-(list.clientHeight-row.offsetHeight)/2)
  }})
  canvas.addEventListener('pointermove',e=>{
    if(!e.buttons)canvas.style.cursor=nearest(e.offsetX,e.offsetY)?'pointer':''
  })

  /** The rows or the highlight changed in the search. */
  function sync(reason:'rows'|'active'|'trip'){
    shortcuts.hidden=search.typed
    const walk=search.rows[search.active]?.trail
    if(reason==='rows')list.scrollTop=0
    if(reason==='rows'||reason==='active'&&walk){
      const found=walk?walk.line:search.rows.map(d=>[d.x,d.z] as const)
      const island=!walk&&search.area===''&&!search.narrowed
      show(()=>island?whole(land,w,h):around(found,land,w,h))
    }else if(cam&&w){
      // Bring a highlighted place into view, without moving the map for one already there.
      const d=search.typed?search.rows[search.active]:undefined
      const u=d&&Math.abs(d.x-cam.x)*cam.k,v=d&&Math.abs(d.z-cam.z)*cam.k
      if(d&&(u!>w/2-24||v!>h/2-24)){framed=undefined;ease(keep({k:cam.k,x:d.x,z:d.z},land,w,h))}
    }
    redraw()
  }

  function draw(map:Chart){
    /** The still picture has roads and water, so it also serves under streets that are still loading. */
    const backdrop=(c:CanvasRenderingContext2D)=>{
      if(picture?.naturalWidth)c.drawImage(picture,x0,z0,nx*cell,nz*cell)
      else map.terrain(c)
    }
    const d=prep(canvas)
    if(!d)return
    const {c}=d
    if(d.w!==w||d.h!==h||!cam){
      w=d.w;h=d.h
      cancelAnimationFrame(frame)
      frame=0
      cam=framed?framed():keep(cam!,land,w,h)
    }
    const {x,z,k}=cam,out=whole(land,w,h).k
    const point:Project=(a,b)=>[w/2+(a-x)*k,h/2+(b-z)*k]
    // Do not fetch streets we only pass over while fitting search results.
    const reach=Math.hypot(w,h)/2/k,close=!frame&&reach<STREETS
    const district=!frame&&reach<=DISTRICTS
    if(!district)sheets.pause()
    const base=(c:CanvasRenderingContext2D)=>{
      if(!district||!sheets.draw(c,x,z,w/2/k,h/2/k))backdrop(c)
    }
    c.save();c.translate(w/2,h/2);c.scale(k,k);c.translate(-x,-z)
    let names:ReturnType<Chart['draw']>=[]
    if(close)names=map.draw(c,x,z,reach+14,k,false,[w/2/k+14,h/2/k+14],base)
    else{
      map.stop()
      base(c)
    }
    const trail=search.rows[search.active]?.trail
    if(trail)drawTrail(c,trail,k)
    c.restore()

    const found=search.typed,active=found?search.active:selected
    const points:Pt[]=found?search.rows.map(p=>point(p.x,p.z)):spots.map(p=>point(...p))
    const groups=grouped(),browsing=groups&&active<0
    marks=pins(points,groups,active)
    const {pos,yaw}=game.fly.on?game.fly:game.player,loc=point(pos.x,pos.z)
    const here=active<0,pick=here?loc:points[active]
    c.font='650 12.5px -apple-system,Arial'
    const label=trail?'Start':(found?search.rows[active]?.name:PLACES[active]?.name)??(found?'You are here':actions.placeName())
    const half=c.measureText(label).width/2+8,seen=!browsing&&pick[0]>-9&&pick[0]<w+9&&pick[1]>-9&&pick[1]<h+9
    const u=clamp(pick[0],Math.min(half,w/2),Math.max(w-half,w/2))
    const above=trail?pick[1]>33:pick[1]>h-(u+half>w-150?87:25)
    const v=above?pick[1]-17:pick[1]+23
    // Keep the exit square visible on short walks. Skip the label when
    // neither side of it is clear, particularly near the zoom controls.
    let end:Pt|undefined
    if(trail&&trail.from!==trail.to){
      const [a,b]=point(...trail.line.at(-1)!)
      if(a>5&&a<w-5&&b>5&&b<h-5&&Math.hypot(a-pick[0],b-pick[1])>24){
        const left=clamp(a,21,w-21)
        for(const y of [b-13,b+22]){
          if(y<16||y>h-6||left>w-178&&y>h-62)continue
          if(seen&&Math.abs(left-u)<half+18&&Math.abs(y-v)<21)continue
          if(Math.abs(left-loc[0])<32&&Math.abs(y-loc[1]-5)<24)continue
          if(points.some(([x,z])=>Math.abs(left-x)<28&&Math.abs(y-z-5)<22))continue
          end=[left,y];break
        }
      }
    }
    // Town names once there is room for them, then every name on the street map.
    if(k>out*1.7)cropLabels(c,map.sites,names,point,w,h,k,(a,b,n)=>
      a+n>w-160&&b>h-74||seen&&Math.abs(a-u)<n+half&&Math.abs(b-v)<24||
      !!end&&Math.abs(a-end[0])<n+18&&Math.abs(b-end[1])<22||
      points.some(([p,q])=>Math.abs(p-a)<n+6&&q>b-28&&q<b+16)||Math.abs(loc[0]-a)<n+16&&Math.abs(loc[1]-b)<26,
      close?undefined:['town','island'])
    // Preserve the counts under the player's arrow. The current location
    // is also shown separately on Nearby.
    drawCursor(c,...loc,yaw,10)
    marks.forEach(({x:a,y:b,rows})=>{
      if(rows.length>1){
        c.beginPath();c.arc(a,b,11,0,Math.PI*2);c.fillStyle='#10433f';c.fill()
        c.strokeStyle=rows[0]===active?'#ffda89':'#83e7d2';c.lineWidth=1.5;c.stroke()
        c.font='650 11px -apple-system,Arial';c.textAlign='center';c.textBaseline='middle'
        c.fillStyle='#edfff8';c.fillText(String(rows.length),a,b+.5)
        return
      }
      if(rows[0]===active)return
      c.beginPath();c.arc(a,b,groups?6:found?4.5:3.25,0,Math.PI*2);c.fillStyle=groups?'#10433f':'#ffdda0';c.fill()
      c.strokeStyle=groups?'#83e7d2':'#162b39';c.lineWidth=groups?2:1.5;c.stroke()
    })
    if(!here&&(!groups||marks[0].rows.length===1)){
      c.beginPath();c.arc(...pick,found?5.5:3.25,0,Math.PI*2);c.fillStyle=found?'#ff7166':'#ffdda0';c.fill()
      c.strokeStyle='#162b39';c.lineWidth=1.5;c.stroke()
      c.beginPath();c.arc(...pick,found?9.5:6.5,0,Math.PI*2);c.strokeStyle='#ffda89';c.lineWidth=1.8;c.stroke()
    }
    if(seen||end){
      c.fillStyle=here?'#f2fbff':'#ffda89';c.strokeStyle='#102534dc';c.lineWidth=4;c.lineJoin='round'
      c.font='650 12.5px -apple-system,Arial';c.textAlign='center';c.textBaseline='alphabetic'
      if(seen){c.strokeText(label,u,v,w-16);c.fillText(label,u,v,w-16)}
      if(end){c.fillStyle='#f8ffef';c.strokeText('End',...end);c.fillText('End',...end)}
    }
    const top=whole(land,w,h),closest=zoomAt(cam,1e9,w/2,h/2,land,w,h).k
    const stuck=document.activeElement
    if(stuck===plus&&k>=closest-1e-9||stuck===minus&&k<=top.k*1.001)canvas.focus({preventScroll:true})
    plus.disabled=k>=closest-1e-9
    minus.disabled=k<=top.k*1.001
  }
  const keys:Record<string,()=>void>={
    ArrowLeft:()=>pan(60,0),ArrowRight:()=>pan(-60,0),ArrowUp:()=>pan(0,60),ArrowDown:()=>pan(0,-60),
    Equal:()=>plus.click(),Minus:()=>minus.click(),Home:()=>all.click()
  }
  shortcuts.hidden=search.typed
  return {canvas,draw,keys,sync,
    first(){mark(Math.max(0,selected))},
    stop(){cancelAnimationFrame(frame);sheets.stop();search.panel.remove()}}
}
