import {clamp,dist,lerp} from '../core/geo';
import type {Building,Pt,Road} from '../core/types';
import type {RawTile} from './format';

/* Coastal Park Connector beside Tanah Merah Coast Road, north and east of the ferry terminal. World metres. */

/** From one canal to the other, 1.6 km, the map gives the path layer -1. It lies in the open beside the road (LTA footpaths
 * 85046 and 129688, OneMap, aerial photograph of August 2025). The ground leaves such paths unpainted, as if they were tunnels,
 * and then plants a clipped hedge down the middle. */
const OPEN='w489492095';
/** For 240 m beside Changi Lodge 2 the mapped line strays up to 3 m, onto the row of lamps. LTA's footpaths 69789, 129690 and
 * 129689 keep the 2.8 m from the lamps that the path has everywhere else. */
const STRAY:Pt[]=[[15489,-3177.4],[15517.5,-3165.2],[15604.7,-3132.3]],
  SURVEY:Pt[]=[[15411.3,-3214.2],[15439,-3202.5],[15465.8,-3191],[15484.3,-3183.2],[15499.6,-3176.7],[15505.4,-3173.2],[15516.3,-3168.7],
    [15527.4,-3164.8],[15598.8,-3134.4],[15646.7,-3114.2]];
/** A dormitory block that the map (last edited there in 2019) draws across the path. The photograph and OneMap have trees and the path here. The blocks stand
 * about 20 m to the south. */
const BLOCK='w248183879';
/** First corner of the same block in the skyline file, in decimetres. */
const FAR={x:156697,z:-31100};
/** The bridge at Changi Lodge 2. The survey put both ends at the height of the east bank, 5.3 m above the path on the west bank.
 * One grade joins the two banks, as on the road beside it. The top of the east bank already begins 13 m before the mapped end, so
 * the deck is level from there. Both tiles measure along the same line. */
const CANAL='w483606241',WEST:Pt=[15835.9,-3033.9],TOP:Pt=[15872.5,-3017],WEST_Y=3.8,TOP_Y=8.9;
/** The bridge by Changi Coast Walk. The path arrives from the south and turns sharply onto it, so the rail that starts at the
 * mapped corner cut off the turn. The surveyed railing (32744) starts 3 m further on, and so does this deck. */
const TURN='w483604924',APPROACH='w368281565',CORNER:Pt=[14255.8,-3684.3],START:Pt=[14258.6,-3683.1],START_Y=4.05;

export function coastalConnector(t:RawTile,roads:Road[],buildings:Building[]){
  if(t.i<27||t.i>31||t.j<-8||t.j>-6)return;
  const X=t.i*512,Z=t.j*512,at=(p:Pt,q:Pt)=>dist([p[0]+X,p[1]+Z],q)<.2;
  for(const r of roads){
    if(r.id===OPEN){
      r.layer=0;
      const k=r.pts.findIndex(p=>at(p,STRAY[0]));
      if(k>=0&&STRAY.every((q,n)=>r.pts[k+n]&&at(r.pts[k+n],q)))r.pts.splice(k,STRAY.length,...SURVEY.map(([x,z]):Pt=>[x-X,z-Z]))
    }
    if(r.id===CANAL&&r.y){
      const u=TOP[0]-WEST[0],v=TOP[1]-WEST[1],run=([x,z]:Pt)=>((x+X-WEST[0])*u+(z+Z-WEST[1])*v)/(u*u+v*v);
      const k=r.pts.findIndex(p=>run(p)>1);
      if(k>0)r.pts.splice(k,0,[TOP[0]-X,TOP[1]-Z]);
      r.y=r.pts.map(p=>lerp(WEST_Y,TOP_Y,clamp(run(p),0,1)))
    }
    const start:Pt=[START[0]-X,START[1]-Z];
    if(r.id===TURN&&r.y&&at(r.pts[0],CORNER)){r.pts[0]=start;r.y[0]=START_Y}
    if(r.id===APPROACH&&at(r.pts[r.pts.length-1],CORNER))r.pts.push(start)
  }
  const k=buildings.findIndex(b=>b.id===BLOCK);
  if(k>=0)buildings.splice(k,1)
}
/** Whether the map still draws a building that is not there. */
export const goneBlock=(id:string)=>id===BLOCK;
/** True for the same block in the skyline. */
export const coastalSkyline=(x:number,z:number)=>x===FAR.x&&z===FAR.z;
