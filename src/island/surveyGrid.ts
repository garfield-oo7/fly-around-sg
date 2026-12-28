/** Twelve tiles span 6.144 km. Centre the grid on the map origin so the
 * opening view crosses neither a north-south nor an east-west boundary. */
export const surveyKey=(i:number,j:number)=>Math.floor((i+6)/12)+'_'+Math.floor((j+6)/12);
export interface Survey{
  rims:Record<string,string>;
  paths:Record<string,number[][]>;
  /** Count of signs followed by the tile's original six-byte signs and words. */
  signs:Record<string,[number,string]>
}
