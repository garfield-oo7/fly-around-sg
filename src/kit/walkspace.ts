import {Box3,Triangle,type Vector3} from 'three';
import {PolyIndex,segDist} from '../core/geo';
import type {Pt} from '../core/types';
import {KINDS,plantGeometry} from './plantgeo';

export interface Walk{line:Pt[];ys:number[];W:number;generated?:boolean;clearance?:number}
interface Tree{k:string;v:number;x:number;y:number;z:number;h:number;w:number;sx:number;k2?:number;bush?:boolean}
interface Span{a:Pt;b:Pt;W:number;lo:number;hi:number;y0:number;y1:number;clearance:number;generated?:boolean;poly:Pt[]}

// A crown can hang over a walk. Only the part at pedestrian height needs clearing.
// Measure each plant once across all three detail levels, in 40 cm horizontal slices.
export const STEP=.4;
const profiles=new Map<string,number[]>();
export function profile(kind:string,v:number){
  const key=kind+v,known=profiles.get(key);
  if(known)return known;
  const r:number[]=[];
  for(let lod=0;lod<3;lod++){
    const g=plantGeometry(kind,v,lod),p=g.attributes.position.array,I=g.index!.array;
    for(let j=0;j<I.length;j+=3){
      const a=3*I[j],b=3*I[j+1],c=3*I[j+2];
      const lo=Math.floor(Math.min(p[a+1],p[b+1],p[c+1])/STEP);
      const hi=Math.floor(Math.max(p[a+1],p[b+1],p[c+1])/STEP);
      const w=Math.max(p[a]**2+p[a+2]**2,p[b]**2+p[b+2]**2,p[c]**2+p[c+2]**2);
      for(let k=Math.max(0,lo);k<=hi;k++)r[k]=Math.max(r[k]||0,w)
    }
  }
  for(let i=0;i<r.length;i++)r[i]=Math.sqrt(r[i]||0);
  profiles.set(key,r);return r
}

// Use the same grade as the boards or their approaches.
// Coordinates here are local to the tile, except for the plants themselves.
export class WalkSpace{
  private spans:PolyIndex<Span>;
  constructor(walks:Walk[],private ox:number,private oz:number){
    const spans:Span[]=[];
    for(const {line,ys,W,generated,clearance=2.1} of walks)for(let i=1;i<line.length;i++){
      const a=line[i-1],b=line[i],m=W+24;
      const lo=Math.min(ys[i-1],ys[i])-.12,hi=Math.max(ys[i-1],ys[i])+clearance;
      spans.push({a,b,W,lo,hi,clearance,generated,y0:ys[i-1],y1:ys[i],poly:[[Math.min(a[0],b[0])-m,Math.min(a[1],b[1])-m],[Math.max(a[0],b[0])+m,Math.max(a[1],b[1])+m]]})
    }
    this.spans=new PolyIndex(spans,20)
  }
  undergrowth(p:{k:string;v:number;x:number;y:number;z:number;s:number;t:number}){
    const x=p.x-this.ox,z=p.z-this.oz;
    for(const s of this.spans.near(x,z)){
      const d=segDist(x,z,s.a,s.b)-s.W;
      if(d>5||p.y>s.hi)continue;
      const r=profile(p.k,p.v);
      if(p.y+r.length*STEP*p.s>=s.lo&&d<Math.max(...r)*p.s*Math.max(1,p.t)+.1)return false
    }
    return true
  }
  fit<T extends Tree>(t:T):T|null{
    const x=t.x-this.ox,z=t.z-this.oz,spans=this.spans.near(x,z);
    if(!spans.length)return t;
    function fits(w:T){
      const dx=(w.k2??0)*Math.cos(w.h),dz=(w.k2??0)*Math.sin(w.h),step=STEP*w.w;
      for(const s of spans){
        const distance=segDist(x,z,s.a,s.b)-s.W;
        if(distance>24)continue;
        // Match the trunk posts in Island.showNear, including roots below a raised bank.
        if(w.k!=='thicket'&&w.y-1<=s.hi&&w.y+5>=s.lo&&distance<KINDS[w.k].post*w.sx)return false;
        if(w.y>s.hi)continue;
        const r=profile(w.k,w.v),low=Math.max(0,Math.floor((s.lo-w.y)/step)),high=Math.min(r.length-1,Math.floor((s.hi-w.y)/step));
        for(let k=low;k<=high;k++){
          const h=step*(k+.5);
          if(segDist(x+dx*h,z+dz*h,s.a,s.b)<s.W+r[k]*w.sx+.1)return false
        }
      }
      return true
    }
    if(fits(t))return t;
    if(t.bush){
      const p={...t,sx:t.sx*.72,w:t.w*.8,k2:0};
      return fits(p)?p:null
    }
    // Keep the surveyed trunk in place where a turn or a pruned crown suffices.
    if(t.k2)for(const turn of [Math.PI,.5*Math.PI,-.5*Math.PI]){
      const p={...t,h:t.h+turn};
      if(fits(p))return p
    }
    const street=KINDS[t.k].street;
    if(street&&t.v>=street){
      const p={...t,v:t.v%street};
      if(fits(p))return p
    }
    for(const [h,s] of [[1.15,1],[1,.8],[1.35,.85],[1,.6],[1.45,.7]]){
      const p={...t,w:t.w*h,sx:t.sx*s,k2:0};
      if(fits(p))return p
    }
    return clearsDeck(t,x,z,spans)?t:null
  }
}

interface Block{low:number;high:number;radius:number;sway:number}
interface Bounds{radius:number;height:number;blocks:Block[][]}
const bounds=new Map<string,Bounds>();
// Skip groups of 32 triangles above or beyond the walk.
const BLOCK=32*3;
function deckBounds(kind:string,v:number){
  const key=kind+v,known=bounds.get(key);
  if(known)return known;
  const blocks:Block[][]=[];let radius=0,height=0;
  for(let lod=0;lod<3;lod++){
    const g=plantGeometry(kind,v,lod),p=g.attributes.position.array,I=g.index!.array;
    const group:Block[]=[],wind=g.attributes.aW.array;blocks.push(group);
    for(let start=0;start<I.length;start+=BLOCK){
      let low=Infinity,high=0,r2=0,sway=0;
      const end=Math.min(I.length,start+BLOCK);
      for(let j=start;j<end;j++){
        const i=I[j]*3,y=p[i+1];
        low=Math.min(low,y);high=Math.max(high,Math.abs(y));
        r2=Math.max(r2,p[i]**2+p[i+2]**2);sway=Math.max(sway,wind[4*I[j]])
      }
      group.push({low,high,radius:Math.sqrt(r2),sway});
      radius=Math.max(radius,Math.sqrt(r2));height=Math.max(height,high)
    }
  }
  const shape={radius,height,blocks};bounds.set(key,shape);return shape
}

// A long branch can set the radius of a whole slice while passing above the walk.
// Before dropping the tree, check the actual triangles against the full strip.
function clearsDeck(t:Tree,x:number,z:number,spans:Span[]){
  const post=KINDS[t.k].post*t.sx,near:{s:Span;d:number}[]=[];
  for(const s of spans){
    const d=segDist(x,z,s.a,s.b)-s.W;
    // Keep the old rule beside custom walks. Allow for the strip end caps.
    if(!s.generated||d<post+Math.max(.1,Math.hypot(s.W,.3)-s.W))return false;
    if(d<=24)near.push({s,d})
  }
  near.sort((a,b)=>a.d-b.d);
  // Only recheck low crossings. A deck in the upper crown rarely clears the leaves.
  if(!near.length||near[0].s.hi>t.y+KINDS[t.k].H*t.w*.5)return false;
  const c=Math.cos(t.h),f=Math.sin(t.h),lean=t.k2??0,k=Math.abs(lean),scale=t.w*Math.hypot(1,k);
  const {radius,height,blocks}=deckBounds(t.k,t.v),reach=radius*t.sx+k*height*t.w+1.2*scale+.5;
  // Bound the whole crown inside the search margin, including lean and wind.
  if(k>.42||reach>24)return false;
  const box=new Box3(),tri=new Triangle();
  for(const {d,s:{a,b,W,lo,hi,y0,y1,clearance}} of near){
    if(d>reach)break;
    const upper=(hi-t.y+scale+.1)/t.w;
    const length=Math.hypot(b[0]-a[0],b[1]-a[1]);
    if(!length)continue;
    const u=(b[0]-a[0])/length,v=(b[1]-a[1])/length;
    const slope=(y1-y0)/length;
    for(let lod=2;lod>=0;lod--){
      const g=plantGeometry(t.k,t.v,lod),p=g.attributes.position.array,wind=g.attributes.aW.array,I=g.index!.array;
      function vertex(out:Vector3,i:number){
        const y=p[i+1]*t.w,X=p[i]*t.sx+lean*y,Z=p[i+2]*t.sx;
        const dx=x-a[0]+c*X-f*Z,dz=z-a[1]+f*X+c*Z;
        const along=dx*u+dz*v;
        out.set(along,y+t.y-y0-along*slope,dz*u-dx*v)
      }
      for(let o=0;o<blocks[lod].length;o++){
        const block=blocks[lod][o];
        // At the maximum lean of .42, sway plus flutter moves a point by at most
        // 1.2 times the scaled wind weight plus .15 m sideways. Add .3 m for the cap.
        if(block.low>upper||block.radius*t.sx+k*block.high*t.w+1.2*scale*block.sway/255+.45<d)continue;
        const end=Math.min(I.length,(o+1)*BLOCK);
        for(let j=o*BLOCK;j<end;j+=3){
          const A=I[j],B=I[j+1],C=I[j+2],i=A*3,m=B*3,n=C*3;
          // vegetation.ts applies sway along (1,-.12,.4), then flutter and the trunk shear.
          const sway=.72*scale*Math.max(wind[A*4],wind[B*4],wind[C*4])/255;
          const side=1.08*sway+.07,up=.12*sway+.04+k*side;
          if(Math.min(p[i+1],p[m+1],p[n+1])*t.w+t.y>hi+up||Math.max(p[i+1],p[m+1],p[n+1])*t.w+t.y<lo-up)continue;
          // World.addStrip clamps the grade over the 30 cm extension at each end.
          const pad=side+k*up,vertical=up+Math.abs(slope)*(.3+pad);
          box.min.set(-.3-pad,-.12-vertical,-W-pad);box.max.set(length+.3+pad,clearance+vertical,W+pad);
          vertex(tri.a,i);vertex(tri.b,m);vertex(tri.c,n);
          if(box.intersectsTriangle(tri))return false
        }
      }
    }
  }
  return true
}
