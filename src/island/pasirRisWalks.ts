import type {Building,Pt,Road} from '../core/types';
import {dist} from '../core/geo';
/* The ways out of Pasir Ris Park that NParks draws: Tampines Park Connector to Tampines Eco Green, and Lorong Halus Park Connector.
   In the park itself only the paths inside the Kitchen Garden were missing. */

/** Footbridges with their end on a path that runs past, and those paths. The rails start at the shared point, so they stood in the path.
 * `tampinesOpenings` cuts them for the width of the path. */
export const pasirRisMouths:Record<string,string[]>={
  // Sungei Tampines, from north to south. The connector is closed on the west bank by Pasir Ris Drive 1, and the way round is on the east bank.
  w85648977:['w253934286','w472286236'],
  w540250683:['w472286236'],
  w849842125:['w1085017007','w472286236'],
  w85648972:['w149944600','w472286235','w472286234','w1545396678'],
  // The pavement of Pasir Ris Drive 3 over Sungei Api Api, at the end of Sungei Api Api Park.
  w1345695490:['w204796174'],
  // Garden Link, by Block 495F.
  w736677885:['w1202603013']
};

/** The connector by Pasir Ris Farmway 1. NParks' line and the mapped one both run through this shed, which only a satellite count of buildings has. */
const CONNECTOR='w1023885004',SHED='g2455_2';
/** The mapped line cuts across the end of the canal. NParks' line keeps to the bank between the same two points. */
const FROM:Pt=[8917.86,-10912.64],TO:Pt=[8953.74,-10961.95],BANK:Pt[]=[[8924.02,-10912.93],[8939.22,-10912.67],[8962.93,-10929.82],[8961.61,-10935.99],[8959.36,-10942.72],[8957.23,-10947.95],[8954.93,-10951.88]];
/** The shipped points are in decimetres. */
const NEAR=.15;

/** The way through the Kitchen Garden and the ring round its beds, which OpenStreetMap does not have. NParks' own lines. */
const GARDEN:Record<string,Pt[]>={
  'np-kitchen-garden':[[10463.31,-10381.31],[10457.52,-10381.33],[10449.76,-10383.31],[10447.35,-10382.68],[10447.81,-10388.41],[10447.77,-10391.52],[10447.56,-10393.56],[10446.86,-10394.41],[10447.45,-10398.06],[10450.31,-10407.63],[10450.98,-10423.72],[10451.96,-10425.93],[10453.36,-10428.04],[10461.31,-10437.02]],
  'np-kitchen-garden-ring':[[10447.35,-10397.38],[10448.96,-10395.84],[10449.63,-10394.88],[10449.95,-10393.75],[10450.23,-10391.36],[10450.23,-10389.2],[10449.91,-10384.02],[10448.85,-10379.47],[10445.93,-10372.57],[10445.42,-10371.7],[10444.33,-10370.57],[10442.89,-10369.93],[10440.86,-10370.54],[10440.28,-10371.06],[10439.42,-10372.67],[10439.02,-10374.24],[10438.9,-10375.64],[10439,-10382.66],[10439.52,-10385.24],[10441.17,-10390.13],[10443.19,-10394.52],[10444.69,-10396.24],[10445.93,-10396.91],[10447.35,-10397.38]]
};

export function pasirRisWalks(i:number,j:number,roads:Road[],buildings:Building[]){
  const local=([x,z]:Pt):Pt=>[x-i*512,z-j*512];
  if(i===20&&j===-21&&!roads.some(r=>r.id in GARDEN))for(const [id,line] of Object.entries(GARDEN))
    roads.push({id,cls:'footway',pts:line.map(local),width:1.6,oneway:false,bridge:false,tunnel:false,surface:'paved'});
  if(i!==17||j!==-22)return;
  const shed=buildings.findIndex(b=>b.id===SHED);
  if(shed>=0)buildings.splice(shed,1);
  const from=local(FROM),to=local(TO);
  for(const r of roads){
    if(r.id!==CONNECTOR)continue;
    const a=r.pts.findIndex(p=>dist(p,from)<NEAR),b=r.pts.findIndex(p=>dist(p,to)<NEAR);
    if(a>=0&&b>a)r.pts.splice(a+1,b-a-1,...BANK.map(local))
  }
}
