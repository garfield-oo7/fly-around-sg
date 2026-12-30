import type {Building,Pt} from '../core/types';
import {dist} from '../core/geo';
/* The covered walk between Woodlands station and the closed east entrance of Woodlands Temporary Bus Interchange (tile -16_-33), in metres of the
 * tile. The public footway from Woodlands Square (w1392732077) goes under it. */

/** The outline takes in the walk's roof, so the walk came as part of the solid building and closed the footway. LTA has the same roof on posts,
 * with a footpath under it, and street.ts draws that one. */
const INTERCHANGE='w380515200';
/** Where the building's own front meets the walk, on each side. The four corners between them are the walk's. */
const WEST:Pt=[517.7,35.7],EAST:Pt=[526.5,36.1];
const WALK:Pt[]=[[511.8,49.4],[515.8,60.1],[523.6,57.2],[520.5,49.4]];

export function woodlandsLink(i:number,j:number,buildings:Building[]){
  if(i!==-16||j!==-33)return;
  const b=buildings.find(b=>b.id===INTERCHANGE),at=(p:Pt)=>b!.poly.findIndex(q=>dist(p,q)<.15);
  if(!b)return;
  // Only the outline that was measured, whichever way round it runs. A new survey may map the two apart.
  const k=[WEST,...WALK,EAST].map(at),step=k[1]-k[0];
  if(k.includes(-1)||Math.abs(step)!==1||k.some((q,n)=>n&&q-k[n-1]!==step))return;
  b.poly=b.poly.filter((_,n)=>!k.slice(1,-1).includes(n))
}
