import type {Batcher} from '../core/batch';
import type {Pt,Road} from '../core/types';
import type {RawTile} from './format';

/* Two pavements beside Bukit Timah Road, in island metres.
   Old Holland Road, tile -15_-11. OpenStreetMap draws the Coast-to-Coast Trail (w771372998) along the railing and through the bus bay. LTA's
   survey has 2 to 2.7 m of pavement between that railing and the kerb, and a pavement behind the bay. The path follows those.
   Sixth Avenue, tile -14_-11, not on the trail. The way over the canal is the pavement on the west side of the road bridge, between LTA's kerb
   and railing and between two signal crossings. OpenStreetMap has it as a bridge of its own (w1305711689), so the parapet of the road bridge
   ran down the middle of it. Here both are one deck with the railing where LTA has it.
   Judged: the heights, 5 to 10 cm above the ground, and the width of the pavement, 1.3 m where LTA's kerb leaves 1.2 to 1.7 m. */
const TRAIL='w771372998',SIDE='w852303893',ROAD='w162275638',WALK='w1305711689',SOUTH='w1305711688',NORTH='w771525230';
const PATHS:Record<string,{line:Pt[];w?:number;y?:number[]}>={
  [TRAIL]:{w:2,line:[[-7243.2,-5310.8],[-7250.4,-5313.8],[-7252.7,-5317],[-7255.2,-5318.1],[-7259.6,-5319.5],[-7275.5,-5325.3],[-7281.2,-5327.3],[-7291.4,-5330.2],[-7295.4,-5332],
    [-7304,-5333.7],[-7308.2,-5334.9],[-7309.9,-5331.3],[-7341,-5338.4],[-7354.2,-5343],[-7390,-5360.8],[-7394.3,-5362.4],[-7400,-5368.1],[-7407.9,-5370.7],[-7411.1,-5371],[-7417.2,-5373.6]]},
  [WALK]:{w:.8,line:[[-6718.2,-5171.8],[-6719.5,-5168.8],[-6721.3,-5167.3],[-6725.1,-5164.5],[-6729,-5161.7],[-6732.8,-5158.9]],y:[11.19,11.34,11.47,11.68,11.8,11.93]},
  [SOUTH]:{line:[[-6731.9,-5159.5],[-6732,-5157.9],[-6733.7,-5156.6],[-6737.3,-5151.9],[-6740.6,-5145.4],[-6741.7,-5143.3],[-6743.6,-5142.1]]},
  [NORTH]:{line:[[-6714.3,-5194.8],[-6711.3,-5189.6],[-6715.3,-5178.3],[-6717.1,-5174.8],[-6718.2,-5171.8]]}
};
/** LTA's railing on the canal side, in tenths of a metre of the tile. The deck has it now. */
const RAILING='4464,4642,4349,4726';
/** The parapet of the road along the pavement, up to where the path turns north. */
const PARAPET:Pt[]=[[-6730.5,-5161.1],[-6724.5,-5166.6],[-6718.25,-5171.2],[-6717.21,-5169.72],[-6723.7,-5165.4],[-6728.6,-5159.6]];
/** The side of the pavement towards the lanes, and both sides past the end of LTA's railing. */
const LANES:Pt[]=[[-6732.8,-5158.9],[-6729,-5161.7],[-6725.1,-5164.5],[-6721.3,-5167.3],[-6722.2,-5168.5],[-6719,-5173],[-6716.3,-5172.2],[-6717.8,-5167.4],[-6724,-5162.7],[-6732,-5156.8]];
/** Where the parapet starts again. */
const CUT:Pt=[-6717.6,-5170.52];
const trail=(i:number,j:number)=>i===-15&&j===-11,canal=(i:number,j:number)=>i===-14&&j===-11;

/** Call before anything is built from the tile. */
export function sixthAvenuePaths(t:RawTile){
  if(!trail(t.i,t.j)&&!canal(t.i,t.j))return;
  const X=t.i*512,Z=t.j*512,flat=(l:Pt[])=>l.flatMap(([x,z])=>[Math.round((x-X)*10),Math.round((z-Z)*10)]);
  for(const r of t.r??[]){
    const q=PATHS[r.id];
    if(q){r.p=flat(q.line);r.w=q.w??r.w;if(q.y)r.y=q.y.map(h=>h*10)}
    // The pavement of Old Holland Road leaves it in front of the railing.
    if(r.id===SIDE&&trail(t.i,t.j))r.p.splice(0,2,...flat([PATHS[TRAIL].line[1]]))
  }
  if(canal(t.i,t.j))t.rail=t.rail?.filter(p=>p.join()!==RAILING)
}
/** Leaves out the parapet and the railing between the pavement and the lanes, and closes the cut end of the parapet. */
export function sixthAvenueOpenings(i:number,j:number,roads:Road[],openings:Map<Road,Pt[][]>,b:Batcher){
  if(!canal(i,j))return;
  for(const r of roads)if(r.bridge&&(r.id===ROAD||r.id===WALK))
    openings.set(r,[...openings.get(r)??[],(r.id===ROAD?PARAPET:LANES).map(([x,z]):Pt=>[x-i*512,z-j*512])]);
  if(roads.some(r=>r.id===ROAD&&r.bridge))b.box(.48,.96,.3,'concrete',0xa19d93,{x:CUT[0]-i*512,z:CUT[1]-j*512,y:11.24,h:Math.atan2(.913,.409)})
}
