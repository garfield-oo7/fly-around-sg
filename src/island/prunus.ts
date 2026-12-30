import type {Pt,Road} from '../core/types';
import {dist,lerp} from '../core/geo';
/* MacRitchie Nature Trail, where the timber stairs meet the Prunus grating and the dirt trail (tile -5_-14).
   All three share one mapped node. Both decks reach it at 21.5 m, but the drawn slope there lies at 17.5 m and only
   climbs to deck height 11 m along the dirt trail. The map has no deck there: these boards stand in for that gap. */
const STAIRS='w842398482',GRATE='w392573691',DIRT='w146881458';
/** The mapped node, and where the bank meets the boards on the mapped line of the dirt trail. */
const NODE:Pt=[389.4,452.1],BANK:Pt=[385.14,442.41];
/** Metres from the node to the end of the grating, just over the edge of the boards, and how far it lies above them. */
const LAP=.69,LIP=.02;
/** Carries the stairs' landing on to the bank as one deck, so the boards and both rails turn without a break.
 * Run it once the stairs have their treads. */
export function prunusFork(i:number,j:number,roads:Road[]){
  if(i!==-5||j!==-14)return;
  const at=(id:string,k:0|-1)=>roads.find(r=>r.id===id&&dist(r.pts.at(k)!,NODE)<.01);
  const stairs=at(STAIRS,-1),grate=at(GRATE,0),dirt=at(DIRT,0);
  if(!stairs?.y||!grate?.y||!dirt)return;
  const top=stairs.y.at(-1)!,bend=dirt.pts[1];
  stairs.pts.push([...bend],[...BANK]);stairs.y.push(top,top);
  dirt.pts.splice(0,2,[...BANK]);
  // The grating stops at the side of the boards instead of running through them.
  const [x,z]=grate.pts[1],t=LAP/dist(NODE,grate.pts[1]);
  grate.pts[0]=[lerp(NODE[0],x,t),lerp(NODE[1],z,t)];grate.y[0]=top+LIP
}
