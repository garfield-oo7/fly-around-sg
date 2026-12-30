import {goneBlock} from '../../island/coastalConnector';
import {halusShelter} from '../../island/lorongHalus';
import wildlifePaths from '../../island/wildlifePaths.json';
import {isPacket,unpack} from '../../island/packet'
import {at,packedMap} from '../../core/at'
import type {Island} from '../../island/island'
import {unzip,unpackFile,type RawTile} from '../../island/format'

export const sea='#165775'
const side=512
// The two mapped paths on the Eco-Link carry animals over the BKE.
const animalCrossings=new Set(wildlifePaths)
const colours=['#36494e','#356b59',sea,'#617475','#516167']
const streets=['#8ca19a','#abbab7','#c9d0c3','#f5e3bb','#ffca83']
const ranks=(groups:string[])=>new Map(groups.flatMap((s,i)=>s.split(' ').map(k=>[k,i] as const)))
const regions=ranks([
  'forest park grass scrub wood pitch golf_course meadow garden nature_reserve recreation_ground orchard',
  'water reservoir pond pool river canal wetland',
  'plaza pier bridge_deck pedestrian runway taxiway apron'
])
const roads=ranks([
  'footway path pedestrian cycleway steps bridleway track corridor platform',
  'service residential living_street road unclassified busway bus_guideway',
  'tertiary primary_link secondary_link tertiary_link trunk_link motorway_link',
  'secondary primary trunk','motorway'
])

type Label=[name:string,grade:number,x:number,z:number,length:number]
type Polygon={p:number[];H?:number[][]}
type Context=CanvasRenderingContext2D
function trace(path:Path2D,p:number[]){
  path.moveTo(p[0]/10,p[1]/10)
  for(let i=2;i<p.length;i+=2)path.lineTo(p[i]/10,p[i+1]/10)
}

function chart(t:RawTile){
  const x=t.i*side,z=t.j*side
  const shapes=colours.map(()=>[] as Path2D[]),lines=streets.map(()=>new Path2D()),names:Label[]=[]
  function polygon({p,H}:Polygon,k:number){
    const path=new Path2D()
    trace(path,p)
    if(H)for(const hole of H)trace(path,hole)
    shapes[k].push(path)
  }
  if(t.land===1){
    const land=new Path2D()
    land.rect(-2,-2,side+4,side+4)
    shapes[0].push(land)
  }else if(t.land)for(const a of t.land)polygon(a,0)
  for(const a of t.a??[]){
    const k=regions.get(a.k)
    if(k!==undefined)polygon(a,k+1)
  }
  for(const b of t.b??[])if(b.k!=='roof'&&!goneBlock(b.id)&&!halusShelter(b.id))polygon(b,4)
  for(const r of t.r??[]){
    const grade=roads.get(r.k),p:number[]=r.p
    if(grade===undefined||r.tn||p.length<4||animalCrossings.has(r.id))continue
    trace(lines[grade],p)
    if(!r.n||r.n==='yes'||r.n.length>=48)continue
    let length=0,longest=0,at=2
    for(let i=2;i<p.length;i+=2){
      const d=Math.hypot(p[i]-p[i-2],p[i+1]-p[i-1])/10
      if(d>longest){longest=d;at=i}
      length+=d
    }
    if(length>=18)names.push([r.n,grade,x+(p[at-2]+p[at])/20,z+(p[at-1]+p[at+1])/20,length])
  }

  function paint(c:Context,scale:number){
    const bleed=Math.min(3,.55/scale)
    c.save()
    c.beginPath()
    c.rect(-bleed,-bleed,side+2*bleed,side+2*bleed)
    c.clip()
    c.fillStyle=sea
    c.fillRect(-4,-4,side+8,side+8)
    shapes.forEach((paths,i)=>{
      c.fillStyle=colours[i]
      for(const path of paths)c.fill(path,'evenodd')
    })
    c.lineJoin=c.lineCap='round'
    const widths=scale<.42?[2.9,5.4,8.6,12.5,17.5]:[1.96,4.1,6.3,9,11]
    lines.forEach((path,i)=>{
      if(i>1){c.lineWidth=widths[i]+3;c.strokeStyle='#273c44';c.stroke(path)}
      c.lineWidth=widths[i];c.strokeStyle=streets[i];c.stroke(path)
    })
    c.restore()
  }

  let image:HTMLCanvasElement|undefined
  function draw(c:Context,scale:number,mini:boolean){
    c.save()
    c.translate(x,z)
    if(mini){
      if(!image){
        image=document.createElement('canvas')
        image.width=image.height=192
        const pen=image.getContext('2d',{alpha:false})!
        pen.scale(192/side,192/side)
        paint(pen,192/side)
      }
      c.drawImage(image,-1,-1,side+2,side+2)
    }else paint(c,scale)
    c.restore()
  }
  function release(){
    if(image)image.width=image.height=0
  }
  return {draw,names,release}
}

export function cartography(region:Island){
  const cache=new Map<string,ReturnType<typeof chart>>()
  const retry=new Map<string,number>()
  let pending='',revision=0,packets=packedMap

  // When the map gets there first, use the same URL as the street worker.
  // A later flight over the tile can use the browser's versioned cache.
  async function read(key:string):Promise<RawTile>{
    const packed=region.tiles.get(key)?.base?.packed
    if(packed){
      const data=await unpackFile(packed),bytes=new Uint8Array(data)
      return isPacket(bytes)?unpack(bytes).raw:JSON.parse(new TextDecoder().decode(data))
    }
    if(packets){
      try{
        const r=await fetch(at('/island/t2/'+key+'.gz'),{priority:'low'})
        if(r.status===404||r.status===410)packets=false
        const {raw}=unpack(new Uint8Array(await unzip(r)))
        if(raw.i+'_'+raw.j===key)return raw
      }catch{ /* A missing or damaged packet still has its source tile. */ }
    }
    const data=await fetch(at('/island/t/'+key+'.gz'),{priority:'low'}).then(unzip)
    return JSON.parse(new TextDecoder().decode(data))
  }

  async function load(key:string){
    pending=key
    try{
      const raw=await read(key)
      if(raw.i+'_'+raw.j!==key)throw new Error('Wrong map tile')
      const tile=chart(raw)
      if(cache.size>=64){
        const oldest=cache.keys().next().value!
        cache.get(oldest)!.release()
        cache.delete(oldest)
      }
      cache.set(key,tile)
      retry.delete(key)
    }catch{
      if(retry.size>=64)retry.delete(retry.keys().next().value!)
      retry.set(key,performance.now()+30000)
    }finally{
      revision++
      pending=''
      if(queue.length)requestAnimationFrame(pump)
    }
  }

  const {nx,nz,cell,x0,z0,heights}=region.terrain
  const coast=document.createElement('canvas')
  coast.width=Math.ceil(nx/2);coast.height=Math.ceil(nz/2)
  const pen=coast.getContext('2d')!,pixels=pen.createImageData(coast.width,coast.height)
  for(let j=0;j<nz;j+=2)for(let i=0;i<nx;i+=2){
    const y=heights[j*nx+i]
    if(y<=-3)continue
    const k=4*((j/2)*coast.width+i/2)
    pixels.data[k]=y>25?64:67
    pixels.data[k+1]=y>25?120:92
    pixels.data[k+2]=y>25?98:99
    pixels.data[k+3]=255
  }
  pen.putImageData(pixels,0,0)
  function terrain(c:Context){c.drawImage(coast,x0,z0,nx*cell,nz*cell)}
  const sites=[
    ...region.mods.flatMap(m=>m.landmarks.map(({name,x,z})=>({n:name,k:'landmark',x,z}))),
    ...(region.index.places??[])
  ]
  let queue:string[]=[]
  function pump(){
    if(!pending&&queue.length)void load(queue.shift()!)
  }
  function draw(c:Context,x:number,z:number,radius:number,scale:number,mini:boolean,bounds?:[number,number],backdrop=terrain){
    const missing:{key:string;distance:number}[]=[],names:Label[]=[]
    const tiles:ReturnType<typeof chart>[]=[]
    let complete=true
    // Only the rotating compass and Nearby need the whole circumscribed circle.
    const [rx,rz]=bounds??[radius,radius]
    for(let i=Math.floor((x-rx)/side);i<=Math.floor((x+rx)/side);i++)
      for(let j=Math.floor((z-rz)/side);j<=Math.floor((z+rz)/side);j++){
        const key=i+'_'+j
        if(!region.have.has(key))continue
        const dx=Math.abs((i+.5)*side-x),dz=Math.abs((j+.5)*side-z)
        if(Math.hypot(Math.max(0,dx-side/2),Math.max(0,dz-side/2))>radius)continue
        const tile=cache.get(key)
        if(tile){
          cache.delete(key);cache.set(key,tile)
          tiles.push(tile)
        }else{
          complete=false
          if(pending!==key&&(retry.get(key)??0)<=performance.now())missing.push({key,distance:dx+dz})
        }
      }
    queue=missing.sort((a,b)=>a.distance-b.distance).map(t=>t.key)
    pump()
    if(!bounds||!complete)backdrop(c)
    // A search can jump across the island. Replace the entire backdrop at
    // once there, while Nearby and the compass keep following the player.
    if(!bounds||complete)for(const tile of tiles){
      tile.draw(c,scale,mini)
      if(!mini)names.push(...tile.names)
    }
    return names
  }
  return {sites,terrain,draw,stop(){queue=[]},get revision(){
    const now=performance.now()
    for(const [key,until] of retry)if(until<=now){retry.delete(key);revision++}
    return revision
  }}
}
