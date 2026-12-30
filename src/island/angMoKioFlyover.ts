import {clamp,lerp} from '../core/geo';
import type {Pt} from '../core/types';
import type {RawTile} from './format';

/* Ang Mo Kio North Flyover, two bridges that carry the Central Expressway over Ang Mo Kio Avenue 5 and the Coast-to-Coast Trail. Both ends of
   each bridge lay on the surveyed ground, 118 m apart, so its middle could not rise far enough: the girders hung 1 to 2 m above the avenue and
   0.7 m above the trail. The 30 m survey has only a trace of the banks the expressway climbs. Here the bridges stand higher and the banks lead up to them.
   The avenue, the trail and the four slip roads keep their ground. In island metres.
   OpenStreetMap has the signed limit on the avenue, 4.5 m. Judged: the crowns, the grades and the shape of the banks. */

/** Mapped middle of a carriageway from south to north. The bridge runs from point 3 to 4. `side` has,
 * by z, how far from the middle the banks stay level: to the surveyed crash barrier, and 10.5 m at the bridges. */
interface Way{id:string;line:Pt[];side:[z:number,metres:number][]}
const BRIDGE=4;
const WAYS:[Way,Way]=[
  {id:'w37523731',line:[[397.8,-9742],[355,-9842],[317,-9940],[282,-10061],[258,-10178],[252,-10256],[249,-10298],[243,-10422]],
    side:[[-9940,9.5],[-9980,11.7],[-10014,11.9],[-10043,10.9],[-10061,10],[-10178,10.5],[-10194,10.5],[-10226,11.5],[-10269,13],[-10328,13.6]]},
  {id:'w37523733',line:[[412,-9751],[369,-9847],[337,-9948],[302,-10067],[279,-10182],[274,-10244],[268,-10329],[268,-10428]],
    side:[[-9901,9.5],[-9974,9.5],[-9995,8.7],[-10016,8.4],[-10040,10.5],[-10182,10.5],[-10222,8.2],[-10260,7.2],[-10335,6.9]]}
];
/** Both roads are highest between the two carriageways of the avenue, at this z. From there they curve over into an even grade each way. */
const CROWN=23,TOP=-10112,CURVE=70,SOUTH=.05,NORTH=.04;
const profile=(z:number)=>{
  const d=Math.abs(z-TOP),g=z>TOP?SOUTH:NORTH;
  return CROWN-g*(d<CURVE/2?d*d/CURVE:d-CURVE/4)
};
/** The sides and ends of the banks fall this many metres in one. */
const SIDE=.67,END=.8;
/** The ground goes on below the deck this far, all but level, so that the 4 m grid does not dip before the joint. */
const SEAT=5.7;
/** Each road is level from side to side as far as this from its middle. The median takes up what is left between the two. */
const LEVEL=9;

/** Distance from a carriageway, on its east side or not, the height of its road there and that of the bank beside it. */
function bank(w:Way,x:number,z:number){
  let d=1e9,east=false,h=0,s=0;
  for(let k=1;k<w.line.length;k++){
    const [a,b]=w.line[k-1],[c,e]=w.line[k],u=c-a,v=e-b,l=Math.hypot(u,v);
    const t=clamp(((x-a)*u+(z-b)*v)/(l*l),0,1),q=Math.hypot(x-a-u*t,z-b-v*t);
    if(q>=d)continue;
    const over=k===BRIDGE?Math.min(t,1-t)*l:0;
    d=q;s=b+v*t;east=u*(z-b)-v*(x-a)>0;
    h=profile(s)-.04*Math.min(over,SEAT)-END*Math.max(0,over-SEAT)
  }
  const n=w.side.findIndex(q=>q[0]<=s),[q,p]=[w.side[n<0?w.side.length-1:n],w.side[n<0?w.side.length-1:Math.max(0,n-1)]];
  const wide=q===p?q[1]:lerp(p[1],q[1],(s-p[0])/(q[0]-p[0]));
  return {d,east,h,low:h-SIDE*Math.max(0,d-wide)}
}

type Heights=(u:number,v:number,y:number)=>number;
/** The banks, for both tiles they lie in. `then` is what else changes this ground. */
export function flyoverBed(i:number,j:number,then?:Heights):Heights|undefined{
  if(i!==0||j!==-20&&j!==-21)return then;
  return (u,v,y)=>{
    if(then)y=then(u,v,y);
    const x=u+i*512,z=v+j*512;
    if(x<215||x>385||z<-10400||z>-9860)return y;
    const [a,b]=WAYS.map(w=>bank(w,x,z));
    const top=!a.east?a.low:b.east?b.low:lerp(a.h,b.h,clamp((a.d-LEVEL)/Math.max(1,a.d+b.d-2*LEVEL),0,1));
    return Math.max(y,top)
  }
}

/** How far a place is along a bridge from its south end, how far to the side of it, and the length of the bridge. */
function onBridge({line}:Way,x:number,z:number){
  const [[a,b],[c,e]]=[line[BRIDGE-1],line[BRIDGE]],l=Math.hypot(c-a,e-b),u=(c-a)/l,v=(e-b)/l;
  return {along:(x-a)*u+(z-b)*v,side:(x-a)*v-(z-b)*u,l}
}
/** The survey has no heights. The railings (by their first point) and kerbs along the edges of the bridges stood on the avenue below, and one lane
 * line of the southbound bridge was painted across it. The decks have parapets of their own. In tenths of a metre of the tile. */
const RAILS:Pt[]=[[2721,1801],[2700,624],[2891,563]],/** It ends at the south edge of the tile. */STRIPE:Pt=[2487,0];
/** Lifts the bridges of a tile before anything is built from it. */
export function raiseFlyover(t:RawTile){
  if(t.i!==0||t.j!==-20)return;
  const Z=t.j*512,at=(w:Way,p:any[],k:number)=>onBridge(w,p[k]/10,p[k+1]/10+Z);
  for(const w of WAYS)for(const r of t.r??[])if(r.id===w.id&&r.y)
    r.y=r.y.map((_:number,k:number)=>profile(r.p[2*k+1]/10+Z)*10);
  t.rail=t.rail?.filter(p=>!RAILS.some(([x,z])=>p[0]===x&&p[1]===z));
  t.kerb=t.kerb?.filter(p=>p.length!==4||!WAYS.some(w=>{
    const a=at(w,p,0),b=at(w,p,2),mid=(a.along+b.along)/2;
    return mid>3&&mid<a.l-3&&Math.abs(a.side)>5&&Math.abs(a.side)<14&&Math.abs(a.side-b.side)<.35*Math.abs(a.along-b.along)
  }));
  const k=t.lane?.findIndex(p=>p[1]===STRIPE[0]&&p[2]===STRIPE[1]&&p[p.length-1]===5120)??-1;
  if(k<0)return;
  // From north to south: up to the bridge, over it, and on. Each part goes on to the joint.
  const [kind,...p]=t.lane![k] as any[],parts:number[][]=[[],[],[]],[w]=WAYS;
  for(let n=0,was=0;n<p.length;n+=2){
    const {along,l}=at(w,p,n),now=along>l?0:along>0?1:2;
    for(;was<now;was++){
      const s=at(w,p,n-2).along,f=(s-(was?0:l))/(s-along),cut=[0,1].map(q=>Math.round(lerp(p[n-2+q],p[n+q],f)));
      parts[was].push(...cut);parts[was+1].push(...cut)
    }
    parts[now].push(p[n],p[n+1])
  }
  t.lane!.splice(k,1,...[parts[0],parts[2]].map(q=>[kind,...q] as number[]));
  (t.lane2??=[]).push([kind,...parts[1]] as number[])
}
