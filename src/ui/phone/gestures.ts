interface Moves{
  pan(dx:number,dy:number):void
  /** Larger than 1 zooms in, about a point measured from the element's corner. */
  zoom(factor:number,x:number,y:number):void
  tap?(x:number,y:number):void
}
/** Drag, pinch, wheel, tap and double tap on a map. */
export function gestures(el:HTMLElement,on:Moves){
  const down=new Map<number,{x:number;y:number}>()
  let moved=0,last={t:-1e9,x:0,y:0}
  const inside=(x:number,y:number):[number,number]=>{
    const b=el.getBoundingClientRect()
    return [x-b.left,y-b.top]
  }
  function shape(){
    const [a,b=a]=[...down.values()]
    return {x:(a.x+b.x)/2,y:(a.y+b.y)/2,wide:Math.hypot(a.x-b.x,a.y-b.y)}
  }
  el.addEventListener('pointerdown',e=>{
    if(e.button!==0||down.size>1)return
    e.preventDefault()
    // Folds the software keyboard, and gives the arrow keys to the map.
    el.style.outline='none'
    el.focus({preventScroll:true})
    el.setPointerCapture(e.pointerId)
    down.set(e.pointerId,{x:e.clientX,y:e.clientY})
    moved=down.size>1?Infinity:0
  })
  el.addEventListener('pointermove',e=>{
    if(!down.has(e.pointerId))return
    const a=shape()
    down.set(e.pointerId,{x:e.clientX,y:e.clientY})
    const b=shape(),dx=b.x-a.x,dy=b.y-a.y
    moved+=Math.abs(dx)+Math.abs(dy)
    if(dx||dy)on.pan(dx,dy)
    if(a.wide>10&&b.wide>10)on.zoom(b.wide/a.wide,...inside(b.x,b.y))
  })
  el.addEventListener('pointerup',e=>{
    if(!down.delete(e.pointerId)||down.size||moved>8)return
    const {clientX:x,clientY:y,timeStamp:t}=e
    if(t-last.t<320&&Math.hypot(x-last.x,y-last.y)<26){
      last.t=-1e9
      on.zoom(2,...inside(x,y))
      return
    }
    last={t,x,y}
    on.tap?.(...inside(x,y))
  })
  el.addEventListener('blur',()=>{el.style.outline=''})
  el.addEventListener('keydown',()=>{el.style.outline=''})
  const drop=(e:PointerEvent)=>{down.delete(e.pointerId)}
  el.addEventListener('pointercancel',drop)
  el.addEventListener('lostpointercapture',drop)
  el.addEventListener('wheel',e=>{
    e.preventDefault()
    // A trackpad pinch arrives as small wheel steps with ctrl.
    const by=e.deltaY*(e.deltaMode===1?33:1)*(e.ctrlKey?.01:.0045)
    on.zoom(Math.exp(-Math.max(-.7,Math.min(.7,by))),...inside(e.clientX,e.clientY))
  },{passive:false})
}
