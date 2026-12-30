import type {Building,Pt} from '../core/types';
import {dist} from '../core/geo';
/* Causeway Point's entrance facing Woodlands station Exit 2 (tile -16_-33), in metres of the tile. The mall's floors are mapped as one raised
 * block over a smaller ground floor. The game's ground climbs 10 m along this front, so the raised block closed the entrance, though only in
 * the drawing: with no ground floor at this height, players walked through the wall. */

const FLOORS='w71074841',GROUND='w1395633021';
/** The front of the floors above, east to west. */
const FRONT:[Pt,Pt]=[[449.9,139.9],[408.9,155.3]];
/** The mapped recess in the ground floor, up to its doors, and 30 cm more, so that the ground floor's own walls show in it. */
const PORCH:Pt[]=[[443.004,142.49],[447.987,155.777],[434.728,160.684],[429.587,147.53]];
/** The doors' wall in the ground floor. */
const DOORS:[Pt,Pt]=[[447.6,155.6],[434.9,160.3]];
/** Island metres. woodlandsStation.ts levels the porch with the station's hall at 20.7 m. Judged. */
const CEILING=24.8;
/** The ground floor stands on the lowest ground round the mall, 14.6 m. This takes it just past the ceiling. */
const HEIGHT=10.4;

export function causewayPorch(i:number,j:number,buildings:Building[]){
  if(i!==-16||j!==-33)return;
  const floors=buildings.find(b=>b.id===FLOORS),ground=buildings.find(b=>b.id===GROUND),p=floors?.poly;
  if(!floors||!ground||!p)return;
  const k=p.findIndex(q=>dist(q,FRONT[0])<.15),next=p[(k+1)%p.length];
  // Only the outlines that were measured.
  if(k<0||dist(next,FRONT[1])>.15||DOORS.some(d=>!ground.poly.some(q=>dist(q,d)<.15)))return;
  floors.passage={y:CEILING,lower:[{poly:[...p.slice(0,k+1),...PORCH,...p.slice(k+1)],inside:[k+1,k+2,k+3]}],mouths:[[PORCH[0],PORCH[3]]]};
  ground.h=HEIGHT
}
