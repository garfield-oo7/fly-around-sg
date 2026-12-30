/** The island map's view: the middle in game metres, and screen points per metre. */
export interface Camera{x:number;z:number;k:number}
export interface Box{x0:number;z0:number;x1:number;z1:number}
export interface Pin{x:number;y:number;rows:number[]}
/** At island scale several walks can begin under a single fingertip. Use a real
 * starting point for each mark and recompute the groups as the map zooms. */
export function pins(points:readonly (readonly [number,number])[],group:boolean,selected=-1):Pin[]{
  const marks:Pin[]=[]
  // A selected walk is the centre of its group. Its neighbours remain
  // selectable even if several routes use exactly the same entrance.
  if(group&&points[selected]){
    const [x,y]=points[selected]
    marks.push({x,y,rows:[selected]})
  }
  points.forEach(([x,y],i)=>{
    if(group&&i===selected)return
    const pin=group&&marks.find(p=>(p.x-x)**2+(p.y-y)**2<26**2)
    if(pin)pin.rows.push(i)
    else marks.push({x,y,rows:[i]})
  })
  return marks
}
const clamp=(x:number,min:number,max:number)=>Math.max(min,Math.min(max,x))
/** Closest view, about 500 m across a phone. */
export const CLOSEST=.75

// Put spare space below the island, clear of the controls over the southern islands.
const centreZ=(land:Box,k:number,h:number)=>
  (land.z0+land.z1)/2+clamp((h-k*(land.z1-land.z0))/2-4,0,16)/k
export function whole(land:Box,w:number,h:number):Camera{
  const k=Math.min(Math.max(1,w-17)/(land.x1-land.x0),Math.max(1,h-12)/(land.z1-land.z0))
  return {x:(land.x0+land.x1)/2,z:centreZ(land,k,h),k}
}
/** Never further out than the whole island, never beyond its edge. */
export function keep(c:Camera,land:Box,w:number,h:number):Camera{
  const all=whole(land,w,h),k=clamp(c.k,all.k,Math.max(all.k,CLOSEST))
  const side=(v:number,a:number,b:number,half:number)=>b-a<=2*half?(a+b)/2:clamp(v,a+half,b-half)
  return {k,x:side(c.x,land.x0,land.x1,w/2/k),z:land.z1-land.z0<=h/k?centreZ(land,k,h):side(c.z,land.z0,land.z1,h/2/k)}
}
/** Show every point, with room for their labels. A single point still gets its neighbourhood. */
export function around(points:readonly(readonly[number,number])[],land:Box,w:number,h:number):Camera{
  if(!points.length)return whole(land,w,h)
  const xs=points.map(p=>p[0]),zs=points.map(p=>p[1])
  const x0=Math.min(...xs),x1=Math.max(...xs),z0=Math.min(...zs),z1=Math.max(...zs)
  // Show a lone result in its street or trail network. The overview image
  // has one pixel per 30 m and cannot show how to approach a bridge.
  const k=Math.min(Math.hypot(w,h)/1700,Math.max(40,w-110)/Math.max(1,x1-x0),Math.max(40,h-100)/Math.max(1,z1-z0))
  // The zoom controls take the foot of the map, so 28 px of the margin goes above the points and 72 below.
  return keep({x:(x0+x1)/2,z:(z0+z1)/2+22/k,k},land,w,h)
}
/** Zoom about a point on screen: what is under the finger or pointer stays there. */
export function zoomAt(c:Camera,factor:number,u:number,v:number,land:Box,w:number,h:number):Camera{
  const all=whole(land,w,h).k,k=clamp(c.k*factor,all,Math.max(all,CLOSEST))
  return keep({k,x:c.x+(u-w/2)*(1/c.k-1/k),z:c.z+(v-h/2)*(1/c.k-1/k)},land,w,h)
}
export const glide=(a:Camera,b:Camera,t:number):Camera=>({
  x:a.x+(b.x-a.x)*t,z:a.z+(b.z-a.z)*t,k:a.k*(b.k/a.k)**t
})
