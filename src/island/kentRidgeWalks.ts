import type {Pt,Road} from '../core/types';
import {dist} from '../core/geo';
import type {RawTile} from './format';
/* The Canopy Walk in Kent Ridge Park, from Tembusu Grove to Pepys Road, a park path beside Vigilante Drive (tiles -14_0 and -14_1), and
   the Floral Walk at HortPark (tile -12_1). All in island metres, so both clips of the walk get the same heights. */

/** The deck in the map's two pieces. The second is tagged like the road, but NParks' map of the park draws one deck as far as the
 * pavement of Pepys Road, 280 m long (258 m here). */
const DECK='w121881927',END='w121881939';
const LINE:Pt[]=[[-7021.19,386.75],[-7010.18,383.4],[-7003.55,383.79],[-6995.07,387.81],[-6989.53,397.49],[-6973.81,419.99],[-6971.53,423.2],
  [-6970.17,427.01],[-6963.18,442.44],[-6957.59,450.29],[-6952.78,457.59],[-6944.93,461.2],[-6937.73,468.89],[-6929.11,476.01],[-6920.84,485.9],
  [-6913.95,494.45],[-6902.68,500.53],[-6892.54,510.78],[-6887.55,519.56],[-6882.02,526.92],[-6875.59,536.06],[-6875.55,543.08],[-6878.06,549.59],
  [-6881.85,553.7],[-6887.25,554.62],[-6892.19,556.98],[-6897.2,559.2]];
/** Heights at the two ends, both on the ground. The survey's heights between them followed the hillside down to 37.2 m, 90 cm over the
 * Hyderabad Road park connector that passes below, at up to 1 in 7. NParks calls the walk wheelchair accessible and at canopy level,
 * so it falls evenly here, 1 in 32. That grade is judged, not surveyed. */
const TOP=54.2,FOOT=46.05;
/** The rest of the second piece lies on the pavement and meets the road's own line. */
const PAVEMENT:Pt[]=[[-6897.2,559.2],[-6898.25,559.66],[-6901.56,563.09]];
/** The surveyed rail behind that pavement runs across the end of the deck. It opens there, between these two points. */
const RAIL:Pt=[-6897.6,558.7],GAP:[Pt,Pt]=[[-6900.1,557.34],[-6893.6,559.94]];
/** Two thin columns under a crosshead. Their spacing puts the connector in the middle of a span. */
export const CANOPY={piers:12.1,pier:0x6f7672} as const;
/** The path from Tembusu Grove crosses the drain beside Vigilante Drive on a 4 m slab at grade. The ground has no drain there. As a
 * bridge the street builder took it for an overpass 5 m up. */
const SLAB='w1059421559';

/** The Floral Walk passes under the ramp of Alexandra Arch, both on the map and in NParks' own lines, at a point where the ramp in the game is
 * 1.7 m up. It crosses 2.4 m further along the ramp instead, where there is room to walk, and keeps clear of the ramp's legs. */
const FLORAL='w611871281',CROSSING:Pt=[-5976.61,542.24],ROUND:Pt[]=[[-5975,538],[-5974.2,541],[-5973.6,545]];

const D=LINE.reduce<number[]>((s,p,k)=>[...s,k?s[k-1]+dist(LINE[k-1],p):0],[]),LENGTH=D[D.length-1];
/** Metres along the walk, and off it. */
function along([x,z]:Pt){
  let best={s:0,off:Infinity};
  for(let k=1;k<LINE.length;k++){
    const [a,b]=LINE[k-1],[c,d]=LINE[k],l=D[k]-D[k-1],t=Math.max(0,Math.min(1,((x-a)*(c-a)+(z-b)*(d-b))/l/l));
    const off=Math.hypot(x-a-t*(c-a),z-b-t*(d-b));
    if(off<best.off)best={s:D[k-1]+t*l,off}
  }
  return best
}
const grade=(s:number)=>TOP+(FOOT-TOP)*s/LENGTH;

export function kentRidgeWalks(t:RawTile,roads:Road[]){
  const ox=t.i*512,oz=t.j*512,out=([x,z]:Pt):Pt=>[x+ox,z+oz],local=([x,z]:Pt):Pt=>[x-ox,z-oz];
  if(t.i===-12&&t.j===1){
    const path=roads.find(r=>r.id===FLORAL),k=path?.pts.findIndex(p=>dist(out(p),CROSSING)<.1)??-1;
    if(path&&k>=0)path.pts.splice(k,1,...ROUND.map(local))
  }
  if(t.i!==-14||t.j!==0&&t.j!==1)return;
  const slab=roads.find(r=>r.id===SLAB);
  if(slab){slab.bridge=false;slab.layer=0;slab.y=undefined}
  const deck=roads.find(r=>r.id===DECK&&r.walk),end=roads.find(r=>r.id===END);
  // Only the survey this line was taken from. A new one keeps its own heights.
  if(!deck||deck.pts.some(p=>along(out(p)).off>.3))return;
  if(end&&dist(out(deck.pts[deck.pts.length-1]),LINE[22])<.2){
    deck.pts.push(...LINE.slice(23).map(local));
    end.pts=PAVEMENT.map(local);end.bridge=false;end.layer=0;end.y=undefined;
    const near=(q:number[],k:number)=>dist(out([q[k]/10,q[k+1]/10]),RAIL)<.1;
    t.guard=t.guard?.flatMap(q=>{
      const k=q.findIndex((_,n)=>n%2===0&&near(q,n));
      if(k<2||k+3>=q.length)return[q];
      const [a,b]=GAP.map(p=>local(p).map(v=>Math.round(v*10)));
      return[[...q.slice(0,k),...a],[...b,...q.slice(k+2)]]
    })
  }
  deck.y=deck.pts.map(p=>grade(along(out(p)).s))
}
