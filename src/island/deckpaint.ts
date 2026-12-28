import {box,offsetLine,segDist} from '../core/geo';
import type {Pt} from '../core/types';
import type {RoadDeck} from '../core/roads';
import type {Pen,V} from './pen';

type Ink=Pick<Pen,'tri'|'flat'>;
export type Stroke=(a:Pt,b:Pt,c:Pt,d?:Pt,heading?:number)=>void;

export function groundPaint(pen:Ink,height:(x:number,z:number)=>number|null):Stroke{
  const lift=([x,z]:Pt):V|null=>{
    const y=height(x,z);
    return y===null?null:[x,y+.022,z]
  };
  return (a,b,c,d)=>{
    const u=lift(a),v=lift(b),w=lift(c);
    if(!u||!v||!w)return;
    if(!d){pen.tri(u,v,w);return}
    const t=lift(d);
    if(t)pen.flat(u,v,w,t)
  }
}

type Face={sides:Pt[];start:Pt;end:Pt;W:number;lift:(p:Pt)=>V};
const side=(a:Pt,b:Pt,p:Pt)=>(b[0]-a[0])*(p[1]-a[1])-(b[1]-a[1])*(p[0]-a[0]);

// Split at one edge. Save the outside piece for the next triangle of the deck.
function cut(p:Pt[],a:Pt,b:Pt){
  const inside:Pt[]=[],outside:Pt[]=[];
  let prev=p[p.length-1],d=side(a,b,prev);
  for(const q of p){
    const s=side(a,b,q);
    if((d<0)!==(s<0)){
      const t=d/(d-s),m:Pt=[prev[0]+(q[0]-prev[0])*t,prev[1]+(q[1]-prev[1])*t];
      inside.push(m);outside.push(m)
    }
    (s>=0?inside:outside).push(q);
    prev=q;d=s
  }
  return {inside,outside}
}

/** Project each marking onto the triangles of the built carriageway. A stripe
 * crossing another flyover must never interpolate between their heights. */
export function deckPaint(pen:{tri(a:V,b:V,c:V):void},decks:RoadDeck[]):Stroke{
  const cells=new Map<number,Face[]>();
  function visit(bounds:ReturnType<typeof box>,f:(key:number)=>void){
    for(let i=Math.floor(bounds.x0/16);i<=bounds.x1/16;i++)
      for(let j=Math.floor(bounds.z0/16);j<=bounds.z1/16;j++)f(i*128+j)
  }
  for(const {line,ys,W} of decks){
    const A=offsetLine(line,-W),B=offsetLine(line,W);
    for(let i=1;i<A.length;i++){
      const start=line[i-1],end=line[i],low=ys[i-1],high=ys[i];
      function add(a:Pt,b:Pt,c:Pt,ya:number,yb:number,yc:number){
        const area=side(a,b,c);
        if(Math.abs(area)<.0001)return;
        const dx=((yb-ya)*(c[1]-a[1])-(yc-ya)*(b[1]-a[1]))/area;
        const dz=((yc-ya)*(b[0]-a[0])-(yb-ya)*(c[0]-a[0]))/area;
        // The road surface is 2 cm above its datum. Leave 32 mm for packing and depth precision.
        const lift=([x,z]:Pt):V=>[x,ya+.052+dx*(x-a[0])+dz*(z-a[1]),z];
        const sides=area<0?[a,c,b]:[a,b,c];
        const face={sides,start,end,W,lift};
        visit(box(sides),key=>{if(!cells.has(key))cells.set(key,[]);cells.get(key)!.push(face)})
      }
      add(A[i-1],B[i-1],B[i],low,low,high);
      add(A[i-1],B[i],A[i],low,high,high)
    }
  }
  return (a,b,c,d,heading)=>{
    const pts=d?[a,b,c,d]:[a,b,c];
    const x=pts.reduce((s,p)=>s+p[0],0)/pts.length,z=pts.reduce((s,p)=>s+p[1],0)/pts.length;
    const dx=heading===undefined?(d??c)[0]-a[0]:Math.sin(heading);
    const dz=heading===undefined?(d??c)[1]-a[1]:-Math.cos(heading);
    const length=Math.hypot(dx,dz);
    const pool=new Set<Face>();
    visit(box(pts),k=>{for(const f of cells.get(k)??[])pool.add(f)});
    const candidates:{f:Face;score:number}[]=[];
    for(const f of pool){
      const {start:p,end:q}=f,u=q[0]-p[0],v=q[1]-p[1];
      // At crossings prefer the road aligned with the stripe or the base of the arrow.
      const score=segDist(x,z,p,q)/f.W+Math.abs(dx*v-dz*u)/(length*Math.hypot(u,v)||1);
      candidates.push({f,score})
    }
    let remain=[pts];
    for(const {f} of candidates.sort((a,b)=>a.score-b.score)){
      const {sides,lift}=f,next:Pt[][]=[];
      for(const part of remain){
        if(sides.some((a,i)=>part.every(q=>side(a,sides[(i+1)%3],q)<=0))){next.push(part);continue}
        let p=part;
        for(let i=0;i<3&&p.length>=3;i++){
          const {inside,outside}=cut(p,sides[i],sides[(i+1)%3]);
          if(outside.length>=3)next.push(outside);
          p=inside
        }
        for(let i=2;i<p.length;i++){
          if(Math.abs(side(p[0],p[i-1],p[i]))<.0002)continue;
          pen.tri(lift(p[0]),lift(p[i-1]),lift(p[i]))
        }
      }
      remain=next;
      if(!remain.length)break
    }
  }
}
