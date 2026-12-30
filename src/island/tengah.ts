import {inPoly,segDist} from '../core/geo';

type P=[number,number];
// The interchange building and its yard, in island metres.
const SITE:P[]=[
  [-13551,-8650],[-13505,-8650],[-13438,-8612],[-13362,-8545],[-13347,-8572],[-13332,-8597],
  [-13334,-8619],[-13339,-8629],[-13354,-8646],[-13408,-8686],[-13408,-8694],[-13399,-8706],
  [-13463,-8746],[-13506,-8748],[-13506,-8733],[-13510,-8727],[-13544,-8726],[-13551,-8716]
];

/** Highest ground round Tengah Bus Interchange. The survey predates the town
 * and has a hill of 39 m here. The buses need one level between the ways in
 * from Tengah Boulevard and Tengah Park Avenue. The estate climbs gently from
 * it, and a grass bank meets the knoll at the junction. */
function top(x:number,z:number){
  const yard=23.7+.006*(z+8660);
  if(inPoly(x,z,SITE))return yard;
  let d=Infinity;
  for(let i=0;i<SITE.length;i++)d=Math.min(d,segDist(x,z,SITE[i],SITE[(i+1)%SITE.length]));
  return yard+Math.max(.035*d+.015*Math.max(0,d-85),.2*Math.min(d,x+13338))
}
// Coarse relief and the distant buildings use the original survey directly.
// Apply the same ceiling there, without losing the original height needed
// to lower courts and playgrounds when the street tile takes over.
export function tengahHeight(x:number,z:number,y:number){
  return x< -13680||x> -13312||z< -8800||z> -8480?y:Math.min(y,top(x,z))
}
/** Only lowers the ground, so the streets round it keep their levels. Reads
 * nothing but the position, so neighbouring tiles agree. */
export function tengahYard(H:Float32Array,ox:number,oz:number,N:number,CELL:number,EDGE:number){
  const a0=Math.max(0,Math.ceil((-13680-ox+EDGE)/CELL)),a1=Math.min(N-1,Math.floor((-13312-ox+EDGE)/CELL));
  const b0=Math.max(0,Math.ceil((-8800-oz+EDGE)/CELL)),b1=Math.min(N-1,Math.floor((-8480-oz+EDGE)/CELL));
  for(let b=b0;b<=b1;b++)for(let a=a0;a<=a1;a++){
    const o=b*N+a;
    H[o]=Math.min(H[o],top(ox+a*CELL-EDGE,oz+b*CELL-EDGE))
  }
}
