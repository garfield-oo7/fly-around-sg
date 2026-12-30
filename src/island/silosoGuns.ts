import type {Building,FacadeSpec,Pt} from '../core/types';
import {dist} from '../core/geo';
/* Fort Siloso Square (tile -11_5), in metres of the tile. Sentosa's Heritage Trail comes down the steps from the Battery Command Post and
 * goes along the casemates to the big guns. */

/** One mapped outline takes in the casemates and the open canopy at their east end, where the steps arrive. It came as one solid house, so
 * it closed both the steps (w1228775438) and the lane round the guns (w1228775440). */
const CASEMATES='w859980389';
/** The outline's corners: the canopy's two on the square, the ends of the casemates' front and back, and the canopy's outer corner. */
const OUTLINE:Pt[]=[[345.1,356.1],[342,361.7],[315.4,347.2],[311.8,352.8],[345.6,371],[351.8,359.8]];
/** Where the line of the casemates' front meets the east side. The canopy is the 6.4 by 7.7 m on the near side of that line, which is where
 * the aerial photograph shows it. */
const CORNER:Pt=[348.72,365.36];
/** Photographs of 2021 to 2024 show a green barrel roof on thin posts, open to the square, with its eaves about 3.3 m up judged by the
 * casemates' doors. This is measured from its lowest corner, and the ground rises 60 cm under it. */
const HEIGHT=4;

/** Without the canopy the outline is a plain rectangle, which the house builder would give a tiled roof. The real front is one pale painted wall
 * with a flat top under the hill's plants. Its arches are not drawn. */
export const CASEMATE_FACE:Record<string,Partial<FacadeSpec>>={[CASEMATES]:{style:'blank',wall:0xe2e4e3}};

export function silosoGuns(i:number,j:number,buildings:Building[]){
  if(i!==-11||j!==5)return;
  const b=buildings.find(b=>b.id===CASEMATES);
  // Only the outline that was measured. A new survey may map the two apart.
  if(!b||b.poly.length!==OUTLINE.length||!OUTLINE.every(p=>b.poly.some(q=>dist(p,q)<.15)))return;
  const [near,inner,far,back,end,outer]=OUTLINE;
  b.poly=[far,back,end,CORNER];
  buildings.push({...b,id:CASEMATES+'-canopy',kind:'roof',f:undefined,h:HEIGHT,poly:[near,inner,CORNER,outer]})
}
