import {clamp,lerp,offsetLine} from '../core/geo';
import type {Pt} from '../core/types';
import {opened} from './entries';
import type {RawTile} from './format';

/* Punggol Heritage Trail, tile 11_-29. The old Punggol Road passes below Punggol Way: a cycle bridge, two carriageways and a second cycle
   bridge (w1228643117, w1228643153, w1228643152, w1228643157). The 30 m height survey has the hillside level with them, so the ground stood
   up to a metre and a half below the first deck and level with the second. The decks keep their heights. The trail is cut in below them.
   A report of its opening on 13 December 2026 shows that there is an underpass. No level or headroom of it is published.
   Judged: 2.5 m or more below the girders, and a ramp to the south at 19 % at most, where the hillside had 22 %. To the north the trail
   falls all the way to the old ground, so that nothing collects below the decks. World x, z and height. */
const TRAIL:[x:number,z:number,y:number][]=[
  [5957.75,-14433.85,26.75],[5964.65,-14497.33,15.25],[5965.55,-14507.4,13.35],[5966.75,-14520.3,10.9],[5967.95,-14533.5,9.95],
  [5969.05,-14545.6,9.85],[5971.71,-14569.77,9.72],[5975.2,-14601.5,9.56]
];
/** Half the level bed: the trail is 6 m wide and the ground a 4 m grid. The banks rise at 45 degrees and end inside the spans. */
const FLAT=5,REACH=14;
const X=11*512,Z=-29*512;
const mine=(i:number,j:number)=>i===11&&j===-29;
const tile=([x,z]:Pt):Pt=>[x-X,z-Z];
const none:Parameters<typeof opened>[1]=new Map();
/** From end to end of the decks, and from the outer edge of one cycle bridge to that of the other. */
const hole=[([[5943,-14500.5],[5985.2,-14496],[5985.2,-14537],[5943,-14542]] as Pt[]).map(tile)];

type Heights=(u:number,v:number,y:number)=>number;
/** The ground of the tile, in its own metres, with the trail cut into it. `then` is what else changes this tile. */
export function heritageBed(i:number,j:number,then?:Heights):Heights|undefined{
  if(!mine(i,j))return then;
  return (u,v,y)=>{
    if(then)y=then(u,v,y);
    const x=u+X,z=v+Z;
    if(x<5940||x>5992||z>-14419||z<-14616)return y;
    let d=1e9,h=0;
    for(let k=1;k<TRAIL.length;k++){
      const [ax,az,ay]=TRAIL[k-1],[bx,bz,by]=TRAIL[k],dx=bx-ax,dz=bz-az;
      const t=clamp(((x-ax)*dx+(z-az)*dz)/(dx*dx+dz*dz),0,1),e=Math.hypot(x-ax-dx*t,z-az-dz*t);
      if(e<d){d=e;h=lerp(ay,by,t)}
    }
    return d<REACH?Math.min(y,h+Math.max(0,d-FLAT)):y
  }
}

/** Below the decks the map has the asphalt of Punggol Way on the ground, over the trail and its banks. */
export function heritageUnder(i:number,j:number):{poly:Pt[];all?:boolean}[]{
  if(!mine(i,j))return [];
  const line=TRAIL.slice(1,6).map(([x,z])=>tile([x,z]));
  return [{all:true,poly:[...offsetLine(line,10),...offsetLine(line,-10).reverse()]}]
}

/** The survey has the railings and the paint of Punggol Way on the ground, across the trail. The decks have parapets of their own, and take
    the paint. The kerbs stay for now: they tell `RoadMask` where the asphalt ends. Call before anything is built from the tile. */
export function heritageTrail(t:RawTile){
  if(!mine(t.i,t.j))return;
  t.rail=opened(t.rail,none,hole);t.guard=opened(t.guard,none,hole);
  const drawn=new Set((t.lane2??[]).map(q=>q.join()));
  t.lane=t.lane?.flatMap(q=>{
    const [style,...p]=q as [unknown,...number[]],left=opened([p],none,hole)!;
    if(left[0]===p)return [q];
    // Paint for a deck stops at the edge of its slab.
    if(!drawn.has(q.join()))(t.lane2??=[]).push(q);
    return left.map(l=>[style,...l] as number[])
  })
}

/** The same tile with no kerb left hanging across the trail. Only for drawing. */
export function heritageKerbs(t:RawTile):RawTile{
  return mine(t.i,t.j)?{...t,kerb:opened(t.kerb,none,hole)}:t
}
