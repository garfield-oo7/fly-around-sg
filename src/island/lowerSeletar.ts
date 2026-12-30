import type {Pt,Road} from '../core/types';
import {dist} from '../core/geo';
import type {RawTile} from './format';
/* Lower Seletar Reservoir Park beside Lentor Avenue, tile -6_-27. Here the way along the reservoir is the pavement of the avenue
   (w1093588694). LTA's survey has a railing on its lake side, and a square of railing round the head of a drain, which the pavement
   passes on the road side. OpenStreetMap draws the pavement up to 3 m on the lake side of LTA's edge, across the railing at 20
   degrees and through the square. The bends follow LTA's edge of the pavement, 1 to 2 m from it, and pass behind the bus shelter. In metres of the tile. */
const PATH='w1093588694';
/** The two mapped points that go. The ends stay, where the paths of the park meet. */
const STRAY:Pt[]=[[104.8,113.7],[102.6,123.8]];
/** From the gap that the survey has in the railing, south to where the lake path leaves. OpenStreetMap joins the two there, but the survey
 * shows no gap in the railing. The path crosses steeply enough to get one like any other path (`opened` in entries.ts, `gates` in street.ts). The exact
 * place of that gap is judged. */
const BENDS:Pt[]=[[118.7,93.3],[108.1,108.7],[104,110],[101.8,114.4],[102.3,117.5],[98.9,124.5],[93.9,134.4],[88.6,143.6]];

/** Call before anything is built from the tile. Safe to repeat on a cached tile. */
export function lowerSeletar(t:RawTile,roads:Road[]){
  if(t.i!==-6||t.j!==-27)return;
  const path=roads.find(r=>r.id===PATH),raw=t.r?.find(r=>r.id===PATH);
  const k=path?.pts.findIndex(p=>dist(p,STRAY[0])<.15)??-1;
  if(!path||!raw||k<1||!path.pts[k+1]||dist(path.pts[k+1],STRAY[1])>.15)return;
  path.pts.splice(k,2,...BENDS.map((p):Pt=>[...p]));
  // `gates` reads the tile itself. With the old line there it would still open the square of railing.
  raw.p=path.pts.flatMap(p=>p.map(c=>Math.round(c*10)))
}
