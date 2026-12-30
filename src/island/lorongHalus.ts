import type {Building,Pt,Road} from '../core/types';
import {dist} from '../core/geo';
import type {RawTile} from './format';
/* Lorong Halus: a shelter on PUB's learning trail in the wetland (tile 14_-24), and the park connector beside Pasir Ris Farmway 3
   (tile 15_-24). In metres of the tile. */

/** OpenStreetMap has the shelter only as `building=yes`, so it came as a closed house, with a path ending at two of its walls. A photograph
 * of 28 March 2020 shows a brown tiled roof on four posts, open all round, over a bench and one of PUB's signs. */
const SHELTER='w188187759',GATE='w188187760';
export const halusShelter=(id:string)=>id===SHELTER||id===GATE;
/** The outline is that of the eaves. The drawn roof hangs over its posts by itself, so this is .72 m smaller, and square where the map has a
 * notch. In this size and order `roofPosts` (estate.ts) finds room for the four posts at the corners and no others. The height is judged from
 * the photograph. It stays above 4 m because lower buildings get no paved floor. */
const FLOOR:Pt[]=[[377.68,187.23],[380.23,182.22],[374.12,179.17],[371.57,184.18]],HEIGHT=4.2;
// The second open pavilion stands by the service gate. Its path passes outside the eaves.
const GATE_FLOOR:Pt[]=[[489.38,38.29],[492.43,44.28],[496.57,42.16],[493.52,36.17]];
/** The path from the south end of the trail came in at the north-west post. It now passes between the posts and leaves by the west side, where
 * the other path starts. `IN` and `OUT` are their mapped ends. */
const FROM='w188187764',ON='w188187768',IN:Pt=[375,178.8],OUT:Pt=[370.6,184.5],THROUGH:Pt[]=[[376.1,179.4],[374.8,182.6],[372.2,181.35]];

/** The connector was drawn along a railing, which stood in the middle of the paving, and across its bend, where the crossing opened a gap
 * that LTA's survey does not have. These follow LTA's line of the pavement, .3 to .6 m further from the railing to leave room for the whole width.
 * `ENDS` are the mapped points on either side. */
const CONNECTOR='w173270724',ENDS:Pt[]=[[106.7,490.5],[66.9,459.8]],
  BENDS:Pt[]=[[108.4,492.6],[103.1,488.6],[99.7,487.4],[88.9,478.9],[82.9,473.9],[81.4,472.4],[75.7,466.6],[74.6,465.2],[72.9,464.4]];

/** Call before anything is built from the tile. Safe to repeat on a cached tile. */
export function lorongHalus(t:RawTile,roads:Road[],buildings:Building[]){
  if(t.j!==-24)return;
  if(t.i===14){
    const gate=buildings.find(b=>b.id===GATE);
    if(gate?.kind==='yes'&&gate.poly.length===4){
      gate.kind='roof';gate.f=undefined;gate.h=HEIGHT;gate.poly=GATE_FLOOR.map((p):Pt=>[...p])
    }
    const b=buildings.find(b=>b.id===SHELTER),from=roads.find(r=>r.id===FROM),on=roads.find(r=>r.id===ON);
    // A shelter or a path that was mapped again since keeps its new shape.
    if(b?.poly.length!==6||!from||!on||dist(from.pts[from.pts.length-1],IN)>.15||dist(on.pts[0],OUT)>.15)return;
    b.kind='roof';b.f=undefined;b.h=HEIGHT;b.poly=FLOOR.map((p):Pt=>[...p]);
    from.pts.splice(-1,1,...THROUGH.map((p):Pt=>[...p]));on.pts[0]=[...THROUGH[THROUGH.length-1]]
  }
  if(t.i===15){
    const path=roads.find(r=>r.id===CONNECTOR),raw=t.r?.find(r=>r.id===CONNECTOR),k=path?.pts.findIndex(p=>dist(p,ENDS[0])<.15)??-1;
    if(!path||!raw||k<0||!path.pts[k+1]||dist(path.pts[k+1],ENDS[1])>.15)return;
    path.pts.splice(k,1,...BENDS.map((p):Pt=>[...p]));
    // `gates` (street.ts) reads the tile itself.
    raw.p=path.pts.flatMap(p=>p.map(c=>Math.round(c*10)))
  }
}
