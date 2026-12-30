import {box,clamp,lerp,smooth} from '../core/geo';
import type {Road} from '../core/types';

/* Ground held to a few graded lines where several ways meet and no single towpath bed (towpaths.ts) would do. World metres: x, z and height, along
   the middle of each way as mapped. */
export type Stop=[x:number,z:number,y:number];
export interface Line{p:Stop[];/** Half the width kept level. */half:number;/** How far the land beside it is eased. */reach:number;/** Metres over which it takes over from the land at its first and last point. 0 where another line goes on. */from:number;to:number}
type Heights=(u:number,v:number,y:number)=>number;

/** The ground of one tile, in its own metres. Where lines meet, each counts by how near it is. It looks only at the place and the height it is
 * given, so tiles that agree at their seam still do. */
export function graded(lines:Line[]){
  const beds=lines.map(l=>{
    const k=box(l.p.map(([x,z])=>[x,z])),run=[0],r=l.half+l.reach;
    for(let n=1;n<l.p.length;n++)run.push(run[n-1]+Math.hypot(l.p[n][0]-l.p[n-1][0],l.p[n][1]-l.p[n-1][1]));
    return {...l,run,x0:k.x0-r,x1:k.x1+r,z0:k.z0-r,z1:k.z1+r}
  });
  return (i:number,j:number,then?:Heights):Heights|undefined=>{
    const X=i*512,Z=j*512,near=beds.filter(b=>b.x1>X-16&&b.x0<X+528&&b.z1>Z-16&&b.z0<Z+528);
    if(!near.length)return then;
    return (u,v,y)=>{
      if(then)y=then(u,v,y);
      const x=u+X,z=v+Z;let sum=0,all=0,most=0;
      for(const {p,run,half,reach,from,to,x0,x1,z0,z1} of near){
        if(x<x0||x>x1||z<z0||z>z1)continue;
        let d=half+reach,h=0,s=0;
        for(let k=1;k<p.length;k++){
          const [ax,az,ay]=p[k-1],[bx,bz,by]=p[k],dx=bx-ax,dz=bz-az;
          const t=clamp(((x-ax)*dx+(z-az)*dz)/(dx*dx+dz*dz),0,1),e=Math.hypot(x-ax-dx*t,z-az-dz*t);
          if(e<d){d=e;h=lerp(ay,by,t);s=lerp(run[k-1],run[k],t)}
        }
        const off=Math.max(0,d-half);
        if(off>=reach)continue;
        const w=(1-smooth(0,reach,off))*(from?smooth(0,from,s):1)*(to?smooth(0,to,run[run.length-1]-s):1),share=w/(off+.3)**2;
        sum+=h*share;all+=share;most=Math.max(most,w)
      }
      return all>0?y+(sum/all-y)*most:y
    }
  }
}

/** Deck heights between two ends. By place, since each tile holds its own piece of a deck. */
export function level(decks:Record<string,[Stop,Stop]>){
  return (i:number,j:number,roads:Road[])=>{
    for(const r of roads){
      const ends=decks[r.id];
      if(!ends||!r.y)continue;
      const [[ax,az,ay],[bx,bz,by]]=ends,dx=bx-ax,dz=bz-az;
      r.y=r.pts.map(([x,z])=>lerp(ay,by,clamp(((x+i*512-ax)*dx+(z+j*512-az)*dz)/(dx*dx+dz*dz),0,1)))
    }
  }
}
