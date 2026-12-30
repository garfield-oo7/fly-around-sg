import {inPoly} from '../core/geo';
import type {Pt} from '../core/types';
import type {RawTile} from './format';

/* Sumang Walk crosses Punggol Waterway on two decks, with a footbridge on one side and a cycle bridge on the other (tile 8_-27). The survey
   has the ten lamps of the bridge, in two rows 34 m apart along the outer edges of the road, but files them with the lamps on the ground.
   They stood on the banks and in the waterway, and six came up through a slab. World metres, a little wider than the two rows. */
const ROWS:Pt[]=([[4480.5,-13705.4],[4565,-13824.7],[4592.9,-13819.4],[4509.7,-13705.5]] as Pt[]).map(([x,z])=>[x-4096,z+13824]);
/** Files the lamps of the bridge with those on decks, which stand on the parapet. Call before `deckLamps` fills in typical ones. */
export function sumangLamps(t:RawTile){
  if(t.i!==8||t.j!==-27||!t.lamp)return;
  const ground:number[]=[],up=t.lamp2??=[];
  for(let n=0;n<t.lamp.length;n+=2)
    (inPoly(t.lamp[n]/10,t.lamp[n+1]/10,ROWS)?up:ground).push(t.lamp[n],t.lamp[n+1]);
  t.lamp=ground
}
