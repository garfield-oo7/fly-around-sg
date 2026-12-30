import type {Island} from '../../island/island'

// scripts/assets/districts.py draws eight by eight street tiles per sheet,
// with two extra pixels all round for smooth filtering across the joins.
const SIDE=4096
type Sheet={i:number;j:number;key:string}

/** Only the Singapore tab uses this scale. The compass and Nearby keep their
 * street tiles, and opening the whole island costs no extra requests. */
export function districts(region:Island,redraw:()=>void){
  const images=new Map<string,HTMLImageElement>()
  const land=new Set<string>()
  const ready=(img?:HTMLImageElement)=>img?.complete&&!!img.naturalWidth
  let requested='',timer=0
  function pause(){
    clearTimeout(timer)
    requested=''
  }
  function request(visible:Sheet[]){
    const keys=new Set(visible.map(s=>s.key))
    // With the radius capped at one sheet, at most nine can be in view.
    for(const [key,img] of images)if(!keys.has(key)){
      img.onload=null
      images.delete(key)
    }
    for(const key of keys)if(!images.has(key)){
      const img=new Image()
      images.set(key,img)
      img.decoding='async'
      img.fetchPriority='low'
      img.onload=()=>{if(requested&&[...images.values()].every(ready))redraw()}
      img.src='/menu/districts/'+key+'.webp'
    }
  }
  function draw(c:CanvasRenderingContext2D,x:number,z:number,rx:number,rz:number){
    if(!land.size)for(const [i,j] of region.index.tiles)land.add(Math.floor(i/8)+'_'+Math.floor(j/8))
    const visible:Sheet[]=[]
    for(let i=Math.floor((x-rx)/SIDE);i<=Math.floor((x+rx)/SIDE);i++)
      for(let j=Math.floor((z-rz)/SIDE);j<=Math.floor((z+rz)/SIDE);j++){
        const key=i+'_'+j
        if(land.has(key))visible.push({i,j,key})
      }
    const next=visible.map(s=>s.key).join('/')
    if(requested!==next){
      pause()
      requested=next
      // A pinch can cross a whole district in a few frames.
      if(next)timer=window.setTimeout(()=>request(visible),90)
    }
    // Keep the island map intact until every visible sheet has arrived.
    // On a failed request the same overview still supports search and travel.
    if(!visible.length||!visible.every(({key})=>ready(images.get(key))))return false
    for(const {i,j,key} of visible){
      const img=images.get(key)!
      c.drawImage(img,1,1,img.width-2,img.height-2,i*SIDE-4,j*SIDE-4,SIDE+8,SIDE+8)
    }
    return true
  }
  return {draw,pause,stop(){pause();request([])}}
}
