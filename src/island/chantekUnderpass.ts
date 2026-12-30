import {clamp,dist,inPoly,lerp,offsetLine} from '../core/geo';
import type {Pt,Road} from '../core/types';
import {opened} from './entries';
import type {RawTile} from './format';

/* Jalan Kampong Chantek below both carriageways of the Pan-Island Expressway, tiles -15_-14 and -15_-13. It is the way from Dunearn Road to
   the Kampong Chantek and Gaharu entrances of Rifle Range Nature Park. LTA's sign survey of November 2026 has "Height Limit - 4.5m" on both
   faces of the bridges (w188166136, w188166137), and railings, a narrow pavement and wing walls on both sides of the road. The 30 m height
   survey blurs the road into the banks: it left 0.5 to 0.9 m below the bridges. Here the expressway runs on at an even grade on its banks and
   the road dips below it. World metres.
   Judged: the height of the decks, the depth of the dip, and the banks. No surveyed level was found. */
type Node=[x:number,z:number,h:number,flat:number,side:number];
/** Middle of each way that is cut into the ground: x, z, height, half the flat, and how far the side rises per metre. */
const BEDS:Node[][]=[
  // The road from north to south. Below the bridges the flat takes in both pavements, which are not the same width.
  [[-7629.8,-6816.2,44.9,4.5,.6],[-7616.7,-6798.5,43,4.5,.6],[-7600,-6776,40.55,5,.5],[-7572.5,-6739,36.5,5,.3],[-7560.7,-6718.3,34.35,5.8,.6],
   [-7557,-6711,33.7,7.4,1.6],[-7545,-6695,32.75,7.5,2],[-7536,-6683.1,32.35,7.3,2.6],[-7531.8,-6677.5,32.2,7.2,2.6],[-7526.8,-6671.2,31.95,6.4,1.6],[-7514.3,-6655.5,31.2,5,.3]],
  // Bukit Ayer Molek, and Greenbank Park from its bend.
  [[-7570.5,-6742.3,36.8,3.5,.3],[-7565.9,-6749.9,37.5,4,.3],[-7561.9,-6760.3,38.45,4,.3],[-7560.9,-6772.1,39.5,4,.3],[-7561.8,-6781.8,40.3,4,.3],[-7565.2,-6805.6,42.2,4,.3]],
  [[-7561.8,-6781.8,40.3,4,.3],[-7554.1,-6795.8,41.5,4,.3]],
  // The end of Kampong Chantek Trail.
  [[-7576.4,-6740.6,37,1.5,.5],[-7586.6,-6735.7,38.6,1.5,.5],[-7592,-6735.3,39.4,1.5,.5],[-7603.4,-6736.4,40.95,1.5,.5]]
];
interface Way{id:string;/** The bridge runs from this point to the next. */deck:number;line:[x:number,z:number,h:number][]}
/** Middle of each carriageway from north-west to south-east, with its height. */
const WAYS:Way[]=[
  {id:'w188166136',deck:6,line:[[-7636.9,-6611.1,34.7],[-7631,-6615,34.96],[-7614.3,-6628.9,35.9],[-7594.7,-6647.3,37.05],[-7581,-6661.5,37.9],[-7570.5,-6673.8,38.6],[-7560.7,-6686.5,39.3],[-7534.5,-6731.1,40.25],[-7521.4,-6758.6,40],[-7482.2,-6840.9,39.4]]},
  {id:'w188166137',deck:6,line:[[-7626.7,-6594,33.8],[-7618.3,-6598.9,34.2],[-7606.6,-6607.9,34.85],[-7594.9,-6617.8,35.5],[-7581.4,-6630.5,36.3],[-7569.5,-6645,37.05],[-7546.7,-6673.8,38.6],[-7517.1,-6722.8,39.1],[-7504.6,-6747.1,39.1],[-7451.1,-6858.5,39.2]]}
];
/** Both banks rise to the slabs. Without an underside one could walk on up through the slab and out on the expressway. */
export const chantekSolid:ReadonlySet<string>=new Set(WAYS.map(w=>w.id));
/** Half of the level top of the bank, and how steep it is below the joint, below the deck and to the side. */
const WIDE=11,SEAT=5.7,END=.8,SIDE=.67;
const inside=(x:number,z:number)=>x>-7660&&x<-7420&&z>-6890&&z<-6570;
/** Nearest place on a line: how far off, which span, how far along it (0 to 1), and the length of the span. */
function nearest(line:readonly (readonly number[])[],x:number,z:number){
  let d=1e9,k=1,t=0,l=1;
  for(let n=1;n<line.length;n++){
    const [ax,az]=line[n-1],dx=line[n][0]-ax,dz=line[n][1]-az,s=clamp(((x-ax)*dx+(z-az)*dz)/(dx*dx+dz*dz),0,1),e=Math.hypot(x-ax-dx*s,z-az-dz*s);
    if(e<d){d=e;k=n;t=s;l=Math.hypot(dx,dz)}
  }
  return {d,k,t,l}
}
const mine=(i:number,j:number)=>i===-15&&(j===-14||j===-13);
type Heights=(u:number,v:number,y:number)=>number;
/** First the banks, then the cutting through them. `then` is what else changes this tile. */
export function chantekBed(i:number,j:number,then?:Heights):Heights|undefined{
  if(!mine(i,j))return then;
  return (u,v,y)=>{
    if(then)y=then(u,v,y);
    const x=u+i*512,z=v+j*512;
    if(!inside(x,z))return y;
    for(const {deck,line} of WAYS){
      const {d,k,t,l}=nearest(line,x,z),over=k===deck+1?Math.min(t,1-t)*l:0;
      // Past either end of the line there is no bank.
      if((k===1&&t===0)||(k===line.length-1&&t===1))continue;
      y=Math.max(y,lerp(line[k-1][2],line[k][2],t)-.04*Math.min(over,SEAT)-END*Math.max(0,over-SEAT)-SIDE*Math.max(0,d-WIDE))
    }
    for(const bed of BEDS){
      const {d,k,t}=nearest(bed,x,z),[h,flat,side]=[2,3,4].map(n=>lerp(bed[k-1][n],bed[k][n],t));
      if(d<30)y=Math.min(y,h+side*Math.max(0,d-flat))
    }
    return y
  }
}

const span=({deck,line}:Way):[Pt,Pt]=>[[line[deck][0],line[deck][1]],[line[deck+1][0],line[deck+1][1]]];
const band=(l:Pt[],a:number,b:number)=>[...offsetLine(l,a),...offsetLine(l,b).reverse()];
/** The road below the bridges with its pavements, from one wing wall to the other. */
const ROAD:Pt[]=[[-7564.8,-6720.6],[-7556,-6712.5],[-7528.2,-6675.5],[-7523,-6668.6]],WEST=8,EAST=-3.9;
/** Both decks with the gap between them and the railings outside, and where the road runs through that. */
const DECKS=WAYS.map(w=>band(span(w),12.5,-12.5)),HOLE=band(ROAD,WEST,EAST);
/** The banks under the decks, from a metre inside each joint, still under the slab, to the edge of the pavement. */
const BANKS=WAYS.flatMap(w=>{
  const [a,b]=span(w),l=dist(a,b),at=(s:number):Pt=>[lerp(a[0],b[0],s/l),lerp(a[1],b[1],s/l)];
  // Where the edges of the road cross this deck, on each of its sides.
  return ([[1,0],[l-1,1]] as const).map(([s,far])=>[-7.9,7.9].flatMap(o=>{
    const [p,q]=offsetLine([a,b],o),side=offsetLine(ROAD,far?EAST:WEST).slice(1,3),u=[q[0]-p[0],q[1]-p[1]],v=[side[1][0]-side[0][0],side[1][1]-side[0][1]];
    const t=((side[0][0]-p[0])*v[1]-(side[0][1]-p[1])*v[0])/(u[0]*v[1]-u[1]*v[0]),e=offsetLine([a,at(s)],o)[1],f:Pt=[p[0]+u[0]*t,p[1]+u[1]*t];
    return o<0?[e,f]:[f,e]
  }))
});
const local=(j:number)=>(p:Pt[])=>p.map(([x,z]):Pt=>[x+15*512,z-j*512]);
/** The asphalt there belongs to the decks, not to the banks below them, nor to the pavement on the west side of the road. */
export const chantekUnder=(i:number,j:number):{poly:Pt[];all?:boolean}[]=>mine(i,j)&&j===-14?[...BANKS,band(ROAD.slice(1,3),6.1,WEST)].map(p=>({all:true,poly:local(j)(p)})):[];
/** The same tile with no kerb running down the banks, and no lamp below the decks: the game adds one there, 8 m tall, that came up through the
 * road. Only for drawing: the kerbs also tell `RoadMask` where the asphalt ends. */
export function chantekKerbs(t:RawTile):RawTile{
  if(t.i!==-15||t.j!==-14)return t;
  const decks=WAYS.map(w=>local(t.j)(band(span(w),7.9,-7.9)));
  return {...t,kerb:opened(t.kerb,new Map(),BANKS.map(local(t.j))),lamp:t.lamp?.filter((_,n,a)=>{const k=n-n%2;return !decks.some(p=>inPoly(a[k]/10,a[k+1]/10,p))})}
}
/** The piers that the game adds keep out of the road and its pavements: LTA has none there. `taken` is what else is in their way. */
export const chantekClear=(i:number,j:number,taken:(x:number,z:number,r:number)=>boolean)=>mine(i,j)?
  (x:number,z:number,r:number)=>inPoly(x+i*512,z+j*512,band(ROAD,WEST+r,EAST-r))||taken(x,z,r):taken;
/** For wheels: on a deck of the expressway, or just off its end, and not on the road below. The bank falls away there. */
export function onChantekDeck(x:number,z:number){
  if(x<-7580||x>-7500||z<-6750||z>-6655||inPoly(x,z,HOLE))return false;
  return WAYS.some(({deck,line})=>{
    const {d,k,t,l}=nearest(line,x,z);
    return d<9.4&&(k===deck+1||k===deck&&(1-t)*l<8||k===deck+2&&t*l<8)
  })
}

/** Surveyed railings along the outer edges of the two bridges, by their first point in tenths of a metre of the tile. The bridges have
 * parapets of their own. The other railings here stand beside the road below. */
const RAILS=['1327,5120','923,4964','1193,4618','1076,4696'];
/** The retaining wall in the median of the expressway. */
const MEDIAN='1063,5120';
/** Kerbs of the expressway that cross the road below. */
const KERBS=['1484,4554','1045,5120','1325,5120','1354,4344'];
const first=(p:number[])=>p[0]+','+p[1];
/** Call before anything is built from the tile. Safe to repeat on a cached tile. */
export function chantekWays(t:RawTile,roads:Road[]){
  if(!mine(t.i,t.j))return;
  for(const r of roads){
    const w=WAYS.find(w=>w.id===r.id);if(!w||!r.y)continue;
    const [a,b]=[w.line[w.deck],w.line[w.deck+1]];
    r.y=r.pts.map(([x,z])=>lerp(a[2],b[2],nearest([a,b],x+t.i*512,z+t.j*512).t))
  }
  if(t.j!==-14)return;
  const decks=DECKS.map(local(t.j)),hole=[local(t.j)(HOLE)],none=new Map();
  const cut=(lines:number[][]|undefined,names:string[],polys:Pt[][])=>lines?.flatMap(p=>names.includes(first(p))?opened([p],none,polys)!:[p]);
  t.rail=cut(t.rail,RAILS,decks);t.wall=cut(t.wall,[MEDIAN],decks);t.guard=opened(t.guard,none,decks);
  t.kerb=cut(t.kerb,KERBS,hole)
}
