import type {Building,Passage,Pt,Road} from '../core/types';
/* Sungei Buloh Wetland Reserve, where three mapped walks were cut (tiles -28_-35 and -27_-35).
   NParks' reserve map of 22 February 2024 draws a footbridge at both water gaps on the Coastal Trail. The way through
   the Wetland Centre is the open hall beside its Nature Gallery. Decks, heights and the ceiling are fitted to the drawn
   ground: no survey of them is published. */

/** The hall and the two passages to the river and the mangroves, 3.1 m wide, in metres of tile -28_-35. The gallery and
 * the offices beside them stay shut. Cut like scripts/island/passages.py. */
const HALL:Passage={y:10.2,lower:[
  {poly:[[172.8,107.4],[172.8,106.052],[172.84,106.05],[173.85,106.05],[173.85,110.35],[191.65,110.35],[191.65,106.785],[203.403,107.05],[203.46,107.049],[203.5,107.8],[200.9,107.9],[200.8,111.1],[187.4,111.2],[187.9,129.6],[171.4,129.9],[171.4,120.7],[156.6,121.4],[156.2,108.2]],inside:[1,2,3,4,5,6,7]},
  {poly:[[171.5,77.8],[182.547,77.362],[182.553,77.414],[182.802,85.384],[173.415,85.583],[173.814,102.95],[172.8,102.95],[172.8,100.7],[165,101],[165,85.7],[171.8,85.5]],inside:[1,2,3,4,5]},
  {poly:[[203,98.4],[203.295,103.947],[188.55,103.615],[188.55,107.25],[176.95,107.25],[176.95,102.95],[176.915,102.95],[176.585,88.617],[185.998,88.416],[185.648,77.199],[188.7,77],[188,64.4],[203.9,63.6],[204.8,80.3],[209.5,80.1],[208.1,60],[187.9,60.6],[187.4,49.6],[218,47.9],[220.1,78.9],[223.3,78.8],[222.2,60.4],[249,59.1],[250,79.7],[253.3,80.8],[255.3,82.6],[257.4,85],[260.5,93.3],[257.2,105.9],[233.5,107],[232.4,85],[223.6,85.3],[223.9,92.7],[205.1,93.4],[204.9,86.8],[198.5,87],[198.6,92.2],[193.7,92.2],[193.8,95.8],[199.9,95.7],[199.9,98.4]],inside:[1,2,3,4,5,6,7,8]}
],mouths:[[[172.8,106.052],[172.8,102.95]],[[182.547,77.362],[184.1,77.3]],[[184.1,77.3],[185.648,77.199]],[[203.295,103.947],[203.46,107.049]]]};

/** Opens the Wetland Centre and carries the Coastal Trail over the pond and the creek. */
export function bulohWalks(i:number,j:number,roads:Road[],buildings:Building[]){
  if(j!==-35||i!==-28&&i!==-27)return;
  const way=(id:string)=>roads.find(r=>r.id===id);
  if(i===-27){
    // The bridge starts in the middle of the creek. Bring its west end back along the mapped trail to the bank.
    const trail=way('w1099769699'),bridge=way('w98746427');
    if(!trail||!bridge?.y||!same(trail.pts.at(-1),bridge.pts[0]))return;
    const k=trail.pts.findIndex(p=>same(p,[35.7,55.2]));if(k<0)return;
    const bank:Pt=[23.7,63.61];
    bridge.pts.unshift(bank,...trail.pts.slice(k,-1));bridge.y.unshift(1.3,1.75,2.05);
    trail.pts.splice(k,trail.pts.length,bank);
    return
  }
  const centre=buildings.find(b=>b.id==='w98748650'),hall=way('w98748652');
  if(centre)centre.passage=HALL;
  // The mapped line clips a corner of the gallery. Keep the paving outside its wall.
  const c=hall?.pts.findIndex(p=>same(p,[230.5,104.3]))??-1;if(c>0)hall!.pts[c]=[232.2,108.6];
  const trail=way('w98748648'),arc=way('w98746422');
  const k=trail?.pts.findIndex(p=>same(p,POND))??-1;
  if(!trail||!arc||k<1||!same(arc.pts.at(-1),POND))return;
  const deck=(r:Road,pts:Pt[],y:number[]):Road=>({...r,id:r.id+'-deck',bridge:true,layer:1,walk:CAST,pts,y});
  const west:Pt=[410.91,153.87],east:Pt=[442.2,137.72],north:Pt=[416.51,132.91];
  roads.push(deck(trail,[west,POND,east],[1.87,1.9,2.02]),deck(arc,[north,arc.pts.at(-2)!,POND],[1.28,1.5,1.9]),
    {...trail,id:trail.id+'-east',pts:[east,...trail.pts.slice(k+1)]});
  trail.pts.splice(k,trail.pts.length,west);
  arc.pts.splice(-2,2,north)
}
/** Where the path from the north meets the Coastal Trail, over the pond. */
const POND:Pt=[430.8,140.9];
/** Concrete planks, `WALK.planks`. The map side of the game must not load the builder in walks.ts. */
const CAST=4;
const same=(a:Pt|undefined,b:Pt)=>!!a&&Math.hypot(a[0]-b[0],a[1]-b[1])<.01;
