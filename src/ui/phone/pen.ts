import type {Pt} from '../../core/types'
import type {Trail} from '../../core/destinations'
import {sea,type cartography} from './cartography'

export type Chart=ReturnType<typeof cartography>
export type Context=CanvasRenderingContext2D
export type Project=(x:number,z:number)=>Pt

// Use the same path in world coordinates for the overview, Nearby and
// the rotating compass. Only the transform changes when the player moves.
const paths=new WeakMap<Trail,Path2D>()
/** Heads along a one-way walk, `gap` apart in metres. */
function arrows(c:Context,line:Trail['line'],gap:number,size:number){
 c.fillStyle='#0b2e39'
 // A short walk still gets one, between its two ends.
 const total=line.reduce((sum,[x,z],i)=>i?sum+Math.hypot(x-line[i-1][0],z-line[i-1][1]):0,0)
 let left=Math.min(gap,total)/2
 for(let i=1;i<line.length;i++){
   const [x,z]=line[i-1],dx=line[i][0]-x,dz=line[i][1]-z,length=Math.hypot(dx,dz)
   if(!length)continue
   const u=dx/length,v=dz/length
   for(;left<length;left+=gap){
     const a=x+u*left,b=z+v*left
     c.beginPath();c.moveTo(a+u*size,b+v*size)
     c.lineTo(a-u*size-v*size,b-v*size+u*size);c.lineTo(a-u*size+v*size,b-v*size-u*size)
     c.closePath();c.fill()
   }
   left-=length
 }
}
export function drawTrail(c:Context,walk:Trail,scale:number,mini=false){
 const {line}=walk
 let path=paths.get(walk)
 if(!path){
   path=new Path2D()
   path.moveTo(...line[0])
   for(let i=1;i<line.length;i++)path.lineTo(...line[i])
   paths.set(walk,path)
 }
 c.save()
 c.lineCap='round';c.lineJoin='round'
 c.lineWidth=(mini?4.8:7)/scale;c.strokeStyle='#0b2e39';c.stroke(path)
 c.lineWidth=(mini?2.6:3.8)/scale;c.strokeStyle='#6cf3d8';c.stroke(path)
 if(walk.oneWay)arrows(c,line,(mini?44:78)/scale,(mini?3.4:5.2)/scale)
 // A square for a distinct exit. A loop finishes at the starting pin.
 const [x,z]=line.at(-1)!,s=(mini?6:9)/scale
 if(Math.hypot(x-line[0][0],z-line[0][1])>s*2){
   c.fillStyle='#f8ffef';c.fillRect(x-s/2,z-s/2,s,s)
   c.strokeStyle='#0b2e39';c.lineWidth=2/scale;c.strokeRect(x-s/2,z-s/2,s,s)
 }
 c.restore()
}
export const clamp=(x:number,min:number,max:number)=>Math.max(min,Math.min(max,x))

export function prep(canvas:HTMLCanvasElement){
 const w=canvas.clientWidth,h=canvas.clientHeight,s=2
 if(!w||!h)return
 if(canvas.width!==w*s||canvas.height!==h*s){canvas.width=w*s;canvas.height=h*s}
 const c=canvas.getContext('2d',{alpha:false})!
 c.setTransform(s,0,0,s,0,0)
 c.fillStyle=sea;c.fillRect(0,0,w,h)
 c.imageSmoothingQuality='high'
 return {w,h,c}
}
export function drawCursor(c:Context,x:number,y:number,a:number,size=11){
 c.save();c.translate(x,y);c.rotate(a);c.scale(size/11,size/11)
 const fan=c.createRadialGradient(0,0,1,0,0,40)
 fan.addColorStop(0,'#ffe7c781');fan.addColorStop(1,'#fbe4bc00')
 c.beginPath();c.moveTo(0,0);c.arc(0,0,41,-2.13,-1.01);c.closePath();c.fillStyle=fan;c.fill()
 c.shadowColor='#0a111fbc';c.shadowBlur=5;c.shadowOffsetY=1.3
 c.beginPath();c.moveTo(0,-11);c.lineTo(8,8);c.lineTo(0,4.7);c.lineTo(-8,8);c.closePath()
 c.lineJoin='round';c.lineWidth=2.35;c.strokeStyle='#ffffff';c.fillStyle='#f45d4f';c.fill();c.stroke()
 c.restore()
}
/** Names of places, then of streets, each only where it is clear of the others. `covered` says what else is in the way of a name at x, y with half its width. */
export function cropLabels(c:Context,sites:Chart["sites"],names:ReturnType<Chart["draw"]>,screen:Project,w:number,h:number,scale:number,
 covered:(x:number,y:number,half:number)=>boolean,kinds=['landmark','mrt','town']){
 const used:number[][]=[],seen=new Set()
 const place=(name:string,kind:string,x:number,z:number)=>{
  if(seen.has(name))return
  const [sx,sy]=screen(x,z),small=kind==='road',station=kind==='mrt'
  if(sx<0||sy<0||sx>w||sy>h)return
  c.font=(small?'500 11.5px':'650 12px')+' -apple-system, BlinkMacSystemFont, Arial'
  const t=station?name+' MRT':name,n=c.measureText(t).width/2+3
  const y=sy+(small?0:14)
  if(sx<n+10||sx>w-10-n||y<17||covered(sx,y,n))return
  const box=[sx-n,y-(small?9:21),sx+n,y+9]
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
 for(const kind of kinds)for(const p of sites)if(p.k===kind)place(p.n,p.k,p.x,p.z)
 for(let g=4;g>=0;g--)for(const [name,grade,x,z,l]of names)if(grade===g&&l*scale>20)place(name,'road',x,z)
}
