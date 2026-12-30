import type {Building,Pt,Road} from '../core/types';
import {dist} from '../core/geo';
/* Southern Ridges, from the Marang Trail to the Forest Walk (NParks notice of 31 Jan 2025 for the signed way past the cable car station).
   All in metres of the tile. */

/** Mount Faber Road, tile -8_3. The mapped footpath cuts through the surveyed handrail on its downhill side. Two bends keep it on
 * the road side, 1.5 m clear of the rail and 3 m off the kerb. */
const PATH='w54139147',STRAY:Pt=[249.2,100.6],BENDS:Pt[]=[[253.5,99.6],[239.1,82.4]];
/** The footpath under the north corner of the cable car station, tile -8_2. It lies on the hill and needs paving like the rest:
 * src/landmarks/cablecar.ts keeps the corner open over it. */
const ARCADE='w689612603';
/** The toilets at Faber Peak, tile -9_2. The mapped outline takes in the covered footpath beside them (w979470978), whose line
 * runs 3 m inside. The walls stop 1.6 m short of it. The roof over the path is left out: the block's own lies below the path's upper end. */
const TOILETS='w435023237',WALLS=.614;
/** The mapped steps from the Earth Trail to the Forest Walk's lookout, tile -11_1. src/landmarks/ridges.ts builds the stair where NParks' track
 * data has it, so on the ground this is only the path from the trail to its foot. */
const STAIR='w499246087',TO_STAIR:Pt[]=[[50.1,107],[50.8,110.6],[51.6,113],[51.7,115.2]];

const same=(a:Pt,b:Pt)=>dist(a,b)<.06;
export function southernTrails(i:number,j:number,roads:Road[],buildings:Building[]){
  if(i===-8&&j===3){
    const path=roads.find(r=>r.id===PATH),k=path?.pts.findIndex(p=>same(p,STRAY))??-1;
    if(path&&k>0)path.pts.splice(k,1,...BENDS.map((p):Pt=>[...p]))
  }
  if(i===-8&&j===2){
    const path=roads.find(r=>r.id===ARCADE);
    if(path)path.tunnel=false
  }
  if(i===-11&&j===1){
    const path=roads.find(r=>r.id===STAIR);
    if(path)Object.assign(path,{cls:'footway',surface:'unpaved',width:1.5,pts:TO_STAIR.map((p):Pt=>[...p])})
  }
  if(i===-9&&j===2){
    const block=buildings.find(b=>b.id===TOILETS);
    if(block?.poly.length!==4)return;
    const [a,b,c,d]=block.poly,part=(p:Pt,q:Pt):Pt=>[p[0]+(q[0]-p[0])*WALLS,p[1]+(q[1]-p[1])*WALLS];
    block.poly=[a,b,part(b,c),part(a,d)]
  }
}
