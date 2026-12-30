import {box,clamp,lerp} from '../core/geo';
import type {Pt,Road} from '../core/types';
/* The lakeside walks at Dragonfly Lake, Gardens by the Bay. Both run beside the water and pass well under Dragonfly Bridge, in photos of
   2012, 2015 and 2024 and in the aerial view. The 30 m height survey spreads the hills behind over them, up to 5.8 m, which left
   0.3 to 1.8 m of headroom under the bridge. These beds only ever cut: as low as the rest of the lakeside, then a bank at 45 degrees.
   No survey of the real levels is published. Lines are OpenStreetMap's. World metres: x, z and the height of the path. */
type Bed=[x:number,z:number,y:number][];
const LOW=1.9,TOP=4.5;
/** The boardwalk below the Colonial Garden, and where it meets the square at its south end. */
const DECK='w172297351',SQUARE:Pt=[704.33,477.15];
const beds:Bed[]=[
  // East side, from the hill path to the inlet.
  [[760.3,208.1,2.9],[752.8,215,2.5],[745,228,2.1],[737.2,246.5,LOW],[735.7,252.1,LOW],[731.5,284.1,LOW],[733.55,327.6,LOW],[750.8,326.4,LOW]],
  // Up from it to the Malay Garden and to Supertree Grove.
  [[735.7,252.1,LOW],[745.5,254.2,2.5],[753.3,237.5,3.6],[766,225,4.7]],
  [[750.8,326.4,LOW],[778.1,311.8,4.1]],
  // The bank along the boardwalk.
  [[750.8,326.4,LOW],[752.7,338.8,LOW],[737.8,346.4,LOW],[723,358.9,LOW],[712.9,358.2,LOW],[709.2,364.4,LOW],[713,373,LOW],[703.7,395.6,LOW],[701.9,428.6,LOW],[703.7,452,3],[704.33,477.15,TOP]],
  // West side, and up from it by the path and the steps.
  [[721,198,1.8],[709.4,243.7,LOW],[701.9,268.7,LOW],[698,281.1,LOW],[684.35,319.4,2],[670,357,2]],
  [[684.35,319.4,2],[661,310.2,4.3]],
  [[701.9,268.7,LOW],[692.65,266.84,4.7]]
];
/** Half the level width. The ground's 4 m grid needs this much to leave the path itself flat. */
const FLAT=5.5,REACH=FLAT+5;
const near=beds.map(p=>({p,k:box(p.map(([x,z])=>[x,z] as Pt))}));
type Heights=(u:number,v:number,y:number)=>number;
export function lakeBed(i:number,j:number,then?:Heights):Heights|undefined{
  if(i!==1||j!==0)return then;
  return (u,v,y)=>{
    if(then)y=then(u,v,y);
    const x=u+512,z=v;
    let s=Infinity,sum=0,all=0;
    for(const {p,k} of near){
      if(x<k.x0-REACH||x>k.x1+REACH||z<k.z0-REACH||z>k.z1+REACH)continue;
      let e=REACH,h=0,past=0;
      for(let n=1;n<p.length;n++){
        const [ax,az,ay]=p[n-1],[bx,bz,by]=p[n],dx=bx-ax,dz=bz-az;
        const q=((x-ax)*dx+(z-az)*dz)/(dx*dx+dz*dz),t=clamp(q,0,1),l=Math.hypot(x-ax-dx*t,z-az-dz*t);
        if(l<e){e=l;h=lerp(ay,by,t);past=n===1&&q<0||n===p.length-1&&q>1?Math.abs(q-t)*Math.hypot(dx,dz):0}
      }
      if(e>=REACH)continue;
      const w=1/(e+.05)**4;
      sum+=w*h;all+=w;
      s=Math.min(s,Math.max(e-FLAT,past,0))
    }
    return all?Math.min(y,sum/all+s):y
  }
}
/** Lays the boardwalk at the level of the shore paths it joins, in place of a bridge at the height of the hill. */
export function lakeDeck(i:number,j:number,roads:Road[]){
  if(i!==1||j!==0)return;
  const r=roads.find(r=>r.id===DECK);
  if(!r)return;
  r.walk=1;
  // It climbs to the square over its last 45 m, at 1 in 17.
  let left=0;
  const n=r.pts.length,y=new Array<number>(n);
  const at=(k:number):Pt=>[r.pts[k][0]+512,r.pts[k][1]];
  for(let k=n-1;k>=0;k--){
    const next=k===n-1?SQUARE:at(k+1),p=at(k);
    left+=Math.hypot(p[0]-next[0],p[1]-next[1]);
    y[k]=Math.max(LOW,TOP-left*(TOP-LOW)/45)
  }
  r.y=y
}
