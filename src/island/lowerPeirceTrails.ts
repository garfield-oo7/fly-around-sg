import type {Pt,Road} from '../core/types';
/* Lower Peirce Reservoir Park and Thomson Nature Park, where the shipped tiles miss part of a published walk. */

/* Lower Peirce, tile -7_-20: Hevea, Cyathea and Bamboo Trails, from Casuarina Entrance to Oncospermum Trail. NParks closed them for
   maintenance on 1 October 2026 and expects to finish by 31 March 2027 (notice of 14 August 2026). The map marks the closure as
   highway=construction, which the tile generator leaves out. They still exist, so they are drawn, and nothing here bars the way. */
const COSTUS='w34405278',ONCOSPERMUM='w34405279';
/** The mapped lines (OpenStreetMap, 4 October 2026) in metres of the tile, in walking order from the road. */
const CLOSED:{id:string;name:string;pts:Pt[]}[]=[
  {id:'w34405276',name:'Hevea Trail',pts:[[280.2,169.4],[247.7,168.9],[235.6,169.8],[224,173.6],[213.8,180.2],[198.7,197],[179.4,209.1],
    [165.5,216.8],[154.1,228],[146.2,241.8]]},
  {id:'w34405277',name:'Cyathea Trail',pts:[[146.2,241.8],[141.2,245.2],[135.4,247.1],[129.3,247.2],[123.5,245.5],[118.5,245.2],
    [113.8,246.5],[109.7,249.3],[106.9,253.4],[101.7,266.1],[101,270.6],[98.9,274.6],[95.6,277.7],[91.6,279.6],[83.4,281.1],
    [79.8,282.3],[76.7,284.6],[74.5,287.6],[56,334.5]]},
  {id:'w34405281',name:'Bamboo Trail',pts:[[56,334.5],[51.7,345.2],[48,357],[45.6,373.6],[53,391.4],[71.6,402.1],[86.8,405.7],
    [101.3,407.3],[134.4,403.4],[149.1,411.9]]}
];

/* Thomson, tile -8_-22: the small loop of the Streams and Ferns Trail. The mapped path stops 29 m short of the main trail. NParks' park
   map of 2019 and its track data (object 85779) both close the loop. The corners are those of the track data. */
const LOOP='w783288289',LOOP_END:Pt=[371,456],LINK:Pt[]=[[380.9,456.7],[385.9,462.8],[396.7,461.6]];

/** Adds the missing pieces. A tile that brings a trail itself keeps its own. */
export function lowerPeirceTrails(i:number,j:number,roads:Road[]){
  const way=(id:string)=>roads.find(r=>r.id===id);
  if(i===-7&&j===-20){
    const main=way(ONCOSPERMUM);if(!main)return;
    // The notice calls the whole walk a boardwalk. Trees also keep clear of timber.
    for(const r of [way(COSTUS),main])if(r)r.surface??='wood';
    for(const t of CLOSED)if(!way(t.id))
      roads.push({...main,id:t.id,name:t.name,surface:'wood',pts:t.pts.map((p):Pt=>[...p])})
  }else if(i===-8&&j===-22){
    const loop=way(LOOP),end=loop?.pts.at(-1);
    if(end&&Math.hypot(end[0]-LOOP_END[0],end[1]-LOOP_END[1])<.1)loop!.pts.push(...LINK.map((p):Pt=>[...p]))
  }
}
