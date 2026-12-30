import {clamp,dist,lerp} from '../core/geo';
import type {Pt,Road} from '../core/types';
import {ring,type RawTile} from './format';

/* Punggol Park Connector from Gerald Drive to Buangkok Drive (w597147706, w1569004045), part of the Coast-to-Coast Trail. World metres. */

/** Beside Gerald Drive the pavement runs between the railing on the canal wall and a guard rail (LTA railing and guard rail surveys, and
 * aerial photographs). OpenStreetMap has the edge of the canal up to 1 m on the land side of that railing, which put the pavement under water, and draws
 * the path in and out through the guard rail. In decimetres of tile 4_-22: what the map has, and what takes its place. */
const DRIVE='w597147706',CANAL='r15578756';
type Run=[number[],number[]];
/** 10 to 25 cm on the water side of the railing. North of the railing's end, on along the same line to the bridge. */
const EDGE:Run=[[3141,4316,3417,3875],[3136,4314,3181,4228,3413,3874]];
/** The survey leaves 83 cm between the two rails where the road bends. The guard rail moves up to 80 cm there, to about 45 cm from the kerb, for the
 * 1.3 m or more that it has everywhere else. Both ends stay. */
const GUARD:Run=[[3173,4268,3197,4239,3225,4187,3273,4111],[3190,4255,3205,4228,3247,4160,3271,4129]];
/** Along the railing, past the lamp, and out between the ends of the guard rail and of the parapet of the road bridge. */
const WAY=[3156,4305,3172,4266,3191,4235,3239,4160,3404,3914,3425,3889];
const PAVEMENT:Run=[[3153,4311,3220,4193,3293,4094,3374,3995,3401,3947,3426,3891],WAY];
const PATH:Run=[[3164,4295,3316,4050,3418,3895,3463,3875],[...WAY,3440,3863]];

/** The footbridge over the canal. Its west end lay half a metre below the path that meets it, and the end of its south rail stood in that path, which turns
 * sharply there. Now the deck starts a metre further on, still on the bank, and slopes evenly to the other one. In metres of the tile. */
const BRIDGE='w164025104',DECK=[3.85,3.77,3.66,3.56],RAMP='w1115744171',CORNER:Pt=[296.9,426.4],START:Pt=[297.8,426.8];

const reversed=(p:number[])=>p.map((_,k)=>p[p.length-2-k+2*(k%2)]);
/** Puts the second run of corners in place of the first, whichever way the line goes. False if it is not there. */
function swap(p:number[],[from,to]:Run){
  for(const [a,b] of [[from,to],[reversed(from),reversed(to)]])for(let k=0;k+a.length<=p.length;k+=2)
    if(a.every((v,n)=>p[k+n]===v)){p.splice(k,a.length,...b);return true}
  return false
}
/** Call before anything is built from the tile. Safe to repeat on a cached tile. */
export function geraldBuangkok(t:RawTile,roads:Road[]){
  if(t.i===I&&t.j===J&&t.t){
    const k=t.t.findIndex((x,n)=>n%5===0&&x===TREE[0]&&t.t![n+1]===TREE[1]);
    if(k>=0)[t.t[k],t.t[k+1]]=WOOD
  }
  if(t.i!==4||t.j!==-22)return;
  for(const a of t.a??[])if(a.id===CANAL)swap(a.p,EDGE);
  if(Array.isArray(t.land))for(const l of t.land)swap(l.p,EDGE);
  for(const p of t.guard??[])swap(p,GUARD);
  for(const p of t.foot??[])swap(p,PAVEMENT);
  const bridge=roads.find(r=>r.id===BRIDGE),ramp=roads.find(r=>r.id===RAMP),at=(p?:Pt)=>!!p&&dist(p,CORNER)<.15;
  if(bridge?.y?.length===DECK.length&&at(bridge.pts[0])&&at(ramp?.pts.at(-1))){
    bridge.pts[0]=[...START];bridge.y=[...DECK];ramp!.pts.push([...START])
  }
  // `gates` (street.ts) reads the tile itself, and would open the guard rail where the mapped line crosses it.
  const path=roads.find(r=>r.id===DRIVE),raw=t.r?.find(r=>r.id===DRIVE);
  if(path&&raw&&swap(raw.p,PATH))path.pts=ring(raw.p)
}

/** At Buangkok Drive the connector passes below all four decks of the bridge, on the east bank (OpenStreetMap gives it no node in common with them, and
 * aerial photographs show it come out on both sides). The 30 m height survey has the bank level with the road there. The bed of the path, as x, z and
 * height. It starts and ends on the ground as surveyed. Judged: the depth, for 2.4 m or more below the girders, and so the 8% slope from the south. */
const BED:[number,number,number][]=[[2759.92,-11360.4,5.82],[2761.82,-11371.31,4.98],[2775.37,-11388.94,3.3],[2785.89,-11409.54,3.3],[2790.44,-11416.12,3.5],[2802.22,-11433.14,4.6]];
/** Half the level width. The ground has a point every 4 m, so the path needs more than its own width. Then the rise per metre, to the river and to the road. */
const LEVEL=3,RIVER=.3,BANK=1,REACH=10;
const I=5,J=-23;
/** A tree in the gap between the two roads of the bridge, where the aerial photograph has none. From the lower ground it would grow through the deck.
 * It moves to the mapped wood (w1294987115) beside the path. Without it, every later tree of the tile would be planted differently. */
const TREE=[2274,3733],WOOD=[2350,4470];
type Heights=(u:number,v:number,y:number)=>number;
/** The ground of the tile, in its own metres, with the way below the bridge cut into it. `then` is what else changes this tile. */
export function buangkokBed(i:number,j:number,then?:Heights):Heights|undefined{
  if(i!==I||j!==J)return then;
  return (u,v,y)=>{
    if(then)y=then(u,v,y);
    const x=u+I*512,z=v+J*512;
    if(x<2745||x>2815||z<-11445||z>-11348)return y;
    let d=1e9,h=0,bank=0;
    for(let k=1;k<BED.length;k++){
      const [ax,az,ay]=BED[k-1],[bx,bz,by]=BED[k],dx=bx-ax,dz=bz-az;
      const t=clamp(((x-ax)*dx+(z-az)*dz)/(dx*dx+dz*dz),0,1),e=Math.hypot(x-ax-dx*t,z-az-dz*t);
      if(e<d){d=e;h=lerp(ay,by,t);bank=dx*(z-az)-dz*(x-ax)>0?BANK:RIVER}
    }
    return d<REACH?Math.min(y,h+Math.max(0,d-LEVEL)*bank):y
  }
}
