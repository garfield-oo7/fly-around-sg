import type {Pt,Road} from '../core/types';
import {dist} from '../core/geo';
/* Murnane Trail, Rifle Range Nature Park, at its two ends (NParks park map of 15 May 2025).
   In the forest between them the mapped line walks as it is. */

/** Rifle Range Road, tile -16_-15. The mapped line of the last 50 m wanders over the surveyed crash barrier, which has no gap
 * before Rifle Range Link. The trail keeps to the verge: 2 m outside the barrier, clear of both street lamps. */
const VERGE:Pt[]=[[237.68,319.76],[249.57,297.63],[251.1,294.58],[253.85,282.03]];
/** The two mapped points it replaces. Both lie outside the barrier, but the line between them crosses it twice. */
const STRAY:[Pt,Pt]=[[237.2,319.5],[252.8,284.9]];

/** Gliders Boardwalk, tile -17_-13. The map has steps from the deck to the trail. The deck lies 0.7 m over the bank there, more
 * than a stride. Seven risers over the mapped length are fitted to that height: no count is published. */
const STEPS='w1113126015',GLIDERS='w1113290847',TRAIL='w1234049850';
const RISERS=7,/** Metres of run in a riser, and of the boards over the bank at the foot. */RUN=.06,FOOT=.1;
/** The bank where the steps end, as graded, and metres from the shared node to the edge of the deck. */
const BANK=35.5,EDGE=1.28;

const same=(a:Pt|undefined,b:Pt|undefined)=>!!a&&!!b&&dist(a,b)<.06;
/** Keeps the trail off the barrier and builds the steps up to the boardwalk. */
export function murnane(i:number,j:number,roads:Road[]){
  if(i===-16&&j===-15){
    const trail=roads.find(r=>r.id===TRAIL),k=trail?.pts.findIndex(p=>same(p,STRAY[0]))??-1;
    if(trail&&k>0&&same(trail.pts[k+1],STRAY[1]))trail.pts.splice(k,2,...VERGE.map((p):Pt=>[...p]));
    return
  }
  if(i!==-17||j!==-13)return;
  const steps=roads.find(r=>r.id===STEPS),deck=roads.find(r=>r.id===GLIDERS);
  if(steps?.pts.length!==2||!deck?.y)return;
  const [node,end]=steps.pts,k=deck.pts.findIndex(p=>same(p,node));
  if(k<0)return;
  const top=deck.y[k],l=dist(node,end),fall=(top-BANK-FOOT)/RISERS,tread=(l-EDGE)/RISERS;
  const at=(m:number):Pt=>[node[0]+(end[0]-node[0])*m/l,node[1]+(end[1]-node[1])*m/l];
  steps.pts=[at(EDGE)];steps.y=[top];
  for(let n=0;n<RISERS;n++){
    const m=EDGE+n*tread,y=top-(n+1)*fall;
    steps.pts.push(at(m+RUN),at(m+tread));steps.y.push(y,y)
  }
  steps.bridge=true;steps.walk=1
}
