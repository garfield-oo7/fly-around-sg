import {PolyIndex,clamp,lerp,segDist} from '../core/geo';
import type {Pt} from '../core/types';
import {KINDS,plantGeometry} from './plantgeo';
import {STEP,profile} from './walkspace';

/** A road deck: its middle line, the height of its surface at each point, and half its width, in metres from the corner of the tile. */
export interface Slab{line:Pt[];ys:number[];W:number}
/** A plant as it stands: its foot, and its scale sideways and upwards. `lean` is metres sideways for each metre up, along `h`. */
interface Plant{k:string;v:number;x:number;y:number;z:number;wide:number;tall:number;h?:number;lean?:number}
interface Span{of:Slab;a:Pt;b:Pt;y0:number;y1:number;/** Nothing of this way goes on before `a`, or after `b`. */first:boolean;last:boolean;poly:Pt[]}
/** Height of the parapet, and how far its inner face stands in from the edge of the slab (core/roads.ts). */
const PARAPET=.9,INNER=.46;
/** Leaves on a slope tilt up this much. A deck is thicker than that, so nothing seen from below is lost. */
const TILT=.2;
/** The widest bush reaches this far. */
const REACH=9;

/** How high a plant of size one really is, over its three levels of detail. */
const heights=new Map<string,number>();
function height(k:string,v:number){
  let h=heights.get(k+v);
  if(h===undefined){
    h=0;
    for(let l=0;l<3;l++){const p=plantGeometry(k,v,l).attributes.position;for(let i=0;i<p.count;i++)h=Math.max(h,p.getY(i))}
    heights.set(k+v,h)
  }
  return h
}

/* The ground below a bridge is painted as if the bridge were not there, so plants grow on it. That is right below a high deck. Where the
   deck comes down to the bank they would come up through the road. Only those that do are left out. */
export class Slabs{
  private spans:PolyIndex<Span>;
  constructor(slabs:Slab[],private ox:number,private oz:number){
    this.spans=new PolyIndex(slabs.flatMap(of=>of.line.slice(1).map((b,i):Span=>{
      const {line,ys,W}=of,a=line[i],m=W+REACH;
      return {of,a,b,y0:ys[i],y1:ys[i+1],first:!i,last:i===line.length-2,
        poly:[[Math.min(a[0],b[0])-m,Math.min(a[1],b[1])-m],[Math.max(a[0],b[0])+m,Math.max(a[1],b[1])+m]]}
    })),16)
  }
  /** Decks near a point: height of the surface there, and metres to the edge of the slab, less than nought on it. */
  private near(X:number,Z:number){
    const x=X-this.ox,z=Z-this.oz,spans=this.spans.near(x,z);
    if(!spans.length)return [];
    const found=new Map<Slab,{y:number;edge:number}>();
    for(const {of,a,b,y0,y1,first,last} of spans){
      const dx=b[0]-a[0],dz=b[1]-a[1],l=Math.hypot(dx,dz);
      if(!l)continue;
      const t=((x-a[0])*dx+(z-a[1])*dz)/l,edge=segDist(x,z,a,b)-of.W;
      // The slab ends square. Elsewhere the nearest piece of it counts.
      if(first&&t<0||last&&t>l||edge>=(found.get(of)?.edge??Infinity))continue;
      found.set(of,{y:lerp(y0,y1,clamp(t/l,0,1)),edge})
    }
    return [...found.values()]
  }
  /** Whether a slab lies on this ground, or so close above it that grass would show. */
  covers(x:number,z:number,y:number){return this.near(x,z).some(s=>s.edge<0&&Math.abs(s.y-y)<.3)}
  /** Whether the stem comes up through a slab. */
  stem({k,v,x,y,z,wide,tall,h=0,lean=0}:Plant){
    const top=y+height(k,v)*tall+TILT,post=KINDS[k].cls?0:KINDS[k].post*wide;
    for(const s of this.near(x,z)){
      if(y>s.y+.3||top<s.y)continue;
      if(s.edge<post)return true;
      if(!lean)continue;
      // A leaning trunk can start beside the slab and still pass through it.
      const o=lean*(s.y-y);
      for(const q of this.near(x+Math.cos(h)*o,z+Math.sin(h)*o))if(Math.abs(q.y-s.y)<.5&&q.edge<post)return true
    }
    return false
  }
  /** Whether the stem or any leaves come up through a slab or its parapet. Leaves may still hang over the parapet from outside. */
  pierced(p:Plant){
    const {k,v,x,y,z,wide,tall,h=0,lean=0}=p,near=this.near(x,z);
    if(!near.length)return false;
    if(this.stem(p))return true;
    const r=profile(k,v),step=STEP*tall,top=y+height(k,v)*tall+TILT;
    for(const s of near){
      if(y>s.y+.3||top<s.y)continue;
      if(s.edge<0)return true;
      const to=Math.min(r.length-1,Math.floor((s.y+PARAPET-y)/step));
      for(let i=Math.max(0,Math.floor((s.y-y)/step));i<=to;i++)
        if(s.edge+INNER<r[i]*wide+Math.abs(lean)*step*(i+1))return true
    }
    return false
  }
}
