import {clamp,dist,inPoly,lerp,offsetLine} from '../core/geo';
import type {Pt,Road} from '../core/types';
import {opened} from './entries';
import type {RawTile} from './format';

/* Rifle Range Road below the two slip roads of the Pan-Island Expressway at Anak Bukit, tile -17_-13. The road and the pavement on its west
   side lead from the Rail Corridor to Rifle Range Nature Park. LTA's sign survey of November 2026 has "Height Limit - 4.5m" on both bridges
   (w135856653, w135856654). The 30 m height survey blurs the road into the banks: it left 0.6 to 1.8 m below the bridges, and both slip roads
   sagged 5 m or more right at them. Here the slip roads run on at an even grade on their banks, and the road dips a little below them.
   LTA has the retaining walls on both sides of the road, 13 m apart, but no heights. World metres.
   Judged: the height of the decks, the depth of the dip, and the banks. */
/** Middle of the cutting from north to south: x, z, height, half the flat, and how far the side rises per metre. */
const BED:[x:number,z:number,h:number,flat:number,side:number][]=[
  [-8485.6,-6402,28.7,6,0.25],[-8485.9,-6382,27.5,6.5,0.3],[-8487,-6370.5,27,8.5,1],[-8489.4,-6360,26.95,8.5,1],
  [-8493.2,-6342,27,8.5,1],[-8496.1,-6328,27.75,6.5,0.3],[-8496,-6318,28.35,6,0.25],[-8492.4,-6295,29.05,6,0.25]
];
/** Middle of each slip road from west to east: x, z, height, and how far to each side its bank stays level. The bridge runs from point `deck` to the next. */
const SLIPS:{deck:number;line:[x:number,z:number,h:number,wide:number][]}[]=[
  {deck:3,line:[[-8624.5,-6344.6,36.7,7],[-8557.1,-6361.1,34.48,7],[-8536.9,-6365.5,33.81,7],[-8510.5,-6366.1,33,7],[-8466.3,-6362.1,33,7],[-8423.8,-6354.4,34.05,7]]},
  {deck:3,line:[[-8612,-6324.9,35.95,7],[-8564.3,-6342.1,34.48,9.5],[-8538.2,-6347.7,33.71,9.5],[-8514.2,-6349.6,33,7],[-8465.9,-6344.9,33,7],[-8424.5,-6338.5,33.8,7]]}
];
/** The banks fall this many metres in one, at the side and below the end of a deck. There the ground first goes on for SEAT, all but level, so that
 * the 4 m grid does not dip before the joint. */
const SIDE=.67,END=.8,SEAT=5.7;
const REACH=22;
const X0=Math.min(...BED.map(p=>p[0]))-REACH,X1=Math.max(...BED.map(p=>p[0]))+REACH;
const Z0=BED[0][1]-REACH,Z1=BED[BED.length-1][1]+REACH;
/** Nearest place on a line: how far off, which span, how far along it (0 to 1), and the length of the span. */
function nearest(line:number[][],x:number,z:number){
  let d=1e9,k=1,t=0,l=1;
  for(let n=1;n<line.length;n++){
    const [ax,az]=line[n-1],dx=line[n][0]-ax,dz=line[n][1]-az,s=clamp(((x-ax)*dx+(z-az)*dz)/(dx*dx+dz*dz),0,1),e=Math.hypot(x-ax-dx*s,z-az-dz*s);
    if(e<d){d=e;k=n;t=s;l=Math.hypot(dx,dz)}
  }
  return {d,k,t,l}
}
type Heights=(u:number,v:number,y:number)=>number;
/** First the banks, then the cutting through them. `then` is what else changes this tile. */
export function rifleRangeBed(i:number,j:number,then?:Heights):Heights|undefined{
  if(i!==-17||j!==-13)return then;
  return (u,v,y)=>{
    if(then)y=then(u,v,y);
    const x=u-17*512,z=v-13*512;
    if(x>-8665&&x<-8395&&z>-6395&&z<-6305)for(const {deck,line} of SLIPS){
      const {d,k,t,l}=nearest(line,x,z),[a,b]=[line[k-1],line[k]],over=k===deck+1?Math.min(t,1-t)*l:0;
      // Past either end of the line there is no bank.
      if((k===1&&t===0)||(k===line.length-1&&t===1))continue;
      y=Math.max(y,lerp(a[2],b[2],t)-.04*Math.min(over,SEAT)-END*Math.max(0,over-SEAT)-SIDE*Math.max(0,d-lerp(a[3],b[3],t)))
    }
    if(x<X0||x>X1||z<Z0||z>Z1)return y;
    const {d,k,t}=nearest(BED,x,z),[h,flat,side]=[2,3,4].map(n=>lerp(BED[k-1][n],BED[k][n],t));
    return Math.min(y,h+side*Math.max(0,d-flat))
  }
}

/** Surveyed railings along the edges of the two bridges, by their first point in tenths of a metre of the tile. Without heights they stood on
 * the road below. The bridges have parapets of their own. */
const RAILS=['2198,3046','2327,3159','2174,3139','2105,2858','2219,2965','2101,2870','2046,3114'];
/** Kerbs of the slip roads that crossed the road below: first point and length as surveyed, and how many points to drop from the start,
 * or from the end if negative. */
const KERBS:Record<string,number>={'2055,2942,46':1,'2030,3110,88':2,'4474,3062,36':-1,'5120,2461,44':-2};
/** The bridges, in the order of SLIPS. */
const DECKS=['w135856653','w135856654'];
/** Both decks and 1.1 m to each side, in metres of the tile. The surveyed crash barriers along them ran down the banks and out on to the pavement. */
const OVER=()=>SLIPS.map(({deck,line})=>{const l=line.slice(deck,deck+2).map(([x,z]):Pt=>[x+17*512,z+13*512]);return [...offsetLine(l,5.3),...offsetLine(l,-5.3).reverse()]});
/** LTA's retaining walls below each deck: west, then east. */
const WALLS:[Pt,Pt][][]=[
  [[[-8493.4,-6371],[-8499.9,-6342.5]],[[-8480.3,-6369.3],[-8482.2,-6359.2]]],
  [[[-8493.4,-6371],[-8499.9,-6342.5]],[[-8482.2,-6359.2],[-8486.6,-6341.9]]]
];
/** Where a line through a and b meets one through p and q. */
function meet(a:Pt,b:Pt,p:Pt,q:Pt):Pt{
  const u=b[0]-a[0],v=b[1]-a[1],x=q[0]-p[0],z=q[1]-p[1],t=((p[0]-a[0])*z-(p[1]-a[1])*x)/(u*z-v*x);
  return [a[0]+u*t,a[1]+v*t]
}
/** The four banks under the decks, in metres of the tile: from a metre inside each joint, still under the slab, to the retaining wall. The map
 * and the survey have the slip roads on them. Rifle Range Road, its kerbs and its pavement are on the other side of the walls. */
const BANKS=SLIPS.flatMap(({deck,line},n)=>WALLS[n].map(([p,q],east)=>{
  const ends=line.slice(deck,deck+2).map(([x,z]):Pt=>[x,z]);if(east)ends.reverse();
  const [l,r]=[5.3,-5.3].map(o=>{const [a,b]=offsetLine(ends,o),t=1/dist(a,b);return [[lerp(a[0],b[0],t),lerp(a[1],b[1],t)] as Pt,meet(a,b,p,q)]});
  return [...l,...r.reverse()].map(([x,z]):Pt=>[x+17*512,z+13*512])
}));
/** Railings and kerbs of the two main carriageways further south (w44839313, w135856652), by their last point. The decks there clear the road
 * by 5.6 m, but the survey is flat and has these lines on the road below, and on the pavement along its west side. */
const MAIN=['1659,4279','1432,4505','5120,2559','817,5120','3194,3711','4961,2816','1055,5120'];
/** Rifle Range Road (w853677192) with that pavement, below the main carriageways, in metres of the tile. */
const SOUTH=()=>{const l=([[-8495.4,-6315],[-8492.9,-6298.1],[-8484.2,-6249.8],[-8483.1,-6244.6],[-8482.5,-6236]] as Pt[]).map(([x,z]):Pt=>[x+17*512,z+13*512]);return [...offsetLine(l,6.5),...offsetLine(l,-5).reverse()]};
const mine=(i:number,j:number)=>i===-17&&j===-13;
/** The asphalt there belongs to the decks, not to the banks below them. Between the walls the map also has the south slip road over the pavement.
 * Without `all` only that shape goes, and the surveyed carriageway stays. */
export function rifleRangeUnder(i:number,j:number):{poly:Pt[];all?:boolean}[]{
  if(!mine(i,j))return [];
  const [west,east]=BANKS.slice(2);
  return [...BANKS.map(poly=>({all:true,poly})),{poly:[west[1],west[2],east[1],east[2]]}]
}
/** The same tile with no kerb running down the banks. Only for drawing: the kerbs also tell `RoadMask` where the asphalt ends. */
export const rifleRangeKerbs=(t:RawTile):RawTile=>mine(t.i,t.j)?{...t,kerb:opened(t.kerb,new Map(),BANKS)}:t;
/** Call before anything is built from the tile. Safe to repeat on a cached tile. */
export function rifleRangeWays(t:RawTile,roads:Road[]){
  if(t.i!==-17||t.j!==-13)return;
  for(const r of roads){
    const n=DECKS.indexOf(r.id);if(n<0||!r.y)continue;
    const {deck,line}=SLIPS[n],[a,b]=[line[deck],line[deck+1]],east=r.pts[0][0]<r.pts[r.pts.length-1][0],[from,to]=east?[a[2],b[2]]:[b[2],a[2]];
    let run=0;const at=r.pts.map((p,k)=>run+=k?dist(r.pts[k-1],p):0);
    r.y=at.map(s=>lerp(from,to,s/run))
  }
  t.rail=t.rail?.filter(p=>!RAILS.includes(p[0]+','+p[1]));
  for(const p of t.kerb??[]){const n=KERBS[[p[0],p[1],p.length].join()];if(n)p.splice(n<0?2*n:0,2*Math.abs(n))}
  t.guard=opened(t.guard,new Map(),OVER());
  const south=[SOUTH()],cross=(l:number[][]|undefined)=>l?.flatMap(p=>MAIN.includes(p.slice(-2).join())?opened([p],new Map(),south)!:[p]);
  t.rail=cross(t.rail);t.kerb=cross(t.kerb);
  // The one lane line on the banks is on the deck as well, in `lane2`. The two arrows are not, so they move up.
  t.lane=t.lane?.flatMap(l=>{
    const [style,...p]=l as [unknown,...number[]],left=opened([p],new Map(),BANKS)!;
    return left[0]===p?[l]:left.map(q=>[style,...q] as number[])
  });
  const up:number[]=[];
  t.arrow=t.arrow?.filter((_,n,a)=>{
    const k=n-n%4,on=BANKS.some(b=>inPoly(a[k]/10,a[k+1]/10,b));
    if(on)up.push(a[n]);
    return !on
  });
  if(up.length)t.arrow2=[...t.arrow2??[],...up]
}
