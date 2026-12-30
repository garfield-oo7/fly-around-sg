import type {Road} from '../core/types';
import {dist,lerp} from '../core/geo';
import {WALK} from './walks';
/* Hampstead Wetlands Park, tile 2_-27: where the path from the nature trail joins the boardwalk between its ends.
   They share a mapped node, but the boards lie at 9.7 m there and the path at 7.8 m, behind the boardwalk's rail.
   NParks marks the transition between the boardwalk and the nature trail as inaccessible to wheelchairs.
   The map has no height for it. Judged: the last mapped leg of the path, 9.7 m, climbs to the boards as a deck. */
const BOARDWALK='w834537149',PATH='w834537148';
/** Metres above sea level where the climb leaves the ground. */
const FOOT=8.2;
/** Metres from the shared node to the end of the climb, just over the edge of the boardwalk, and how far it lies above the boards. */
const LAP=.6,LIP=.02;
/** Tile 3_-27 holds a clip of the boardwalk, so both tiles must agree on what it is. */
export function hampsteadWalk(i:number,j:number,roads:Road[]){
  if(j!==-27||i!==2&&i!==3)return;
  const deck=roads.find(r=>r.id===BOARDWALK&&r.bridge),path=roads.find(r=>r.id===PATH);
  if(!deck?.y)return;
  deck.walk=WALK.boards;
  const end=path?.pts.at(-1),k=end?deck.pts.findIndex(p=>dist(p,end)<.01):-1;
  if(!path||!end||k<0||path.pts.length<3)return;
  const from=path.pts.at(-2)!,length=dist(end,from);
  if(length<=LAP||!Number.isFinite(deck.y[k]))return;
  const t=LAP/length;
  roads.push({...path,id:PATH+'-deck',bridge:true,layer:1,walk:WALK.boards,
    pts:[from,[lerp(end[0],from[0],t),lerp(end[1],from[1],t)]],y:[FOOT,deck.y[k]+LIP]});
  path.pts.pop()
}
