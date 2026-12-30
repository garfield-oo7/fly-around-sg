import type {Pt,Road} from '../core/types';
import {dist,lerp} from '../core/geo';
/* Alexandra Garden Trail, from the foot of Alexandra Arch to Telok Blangah Road (tiles -12_1 and -12_2).
   The mapped centreline crosses the surveyed railings ten times. These lines follow NParks' own track (data.gov.sg,
   "Alexandra Garden Trail"), which lies on the kerb, moved to the middle of the surveyed pavement beside it.
   All points are in island metres. */
type Line=readonly (readonly [number,number])[];
/** Arch to Malan Road, 1.3 m inside the railing. */
const NORTH:Line=[[-5923.8,528],[-5920.2,540.6],[-5912,549.6],[-5911.4,554.4],[-5905.2,571],[-5901.7,576.4],[-5891.4,599.4],[-5882.8,618.8],[-5876.4,638.4],
  [-5872.2,665],[-5872.2,694.8],[-5875.2,711.6],[-5880,728.8],[-5908,805.8],[-5909.6,808.2]];
const MALAN_ROAD:Line=[[-5909.6,808.2],[-5915.8,825.2]];
/** Malan Road to the mapped junction before Telok Blangah Road. It passes the covered footbridge on the kerb side. */
const SOUTH:Line=[[-5915.8,825.2],[-5918.4,833.7],[-5926.9,856.1],[-5930.6,867.5],[-5938.8,902.5],[-5955.7,934.3],[-5963.9,956.8],[-5966.2,961],[-5968.2,963.8],
  [-5969,968.4],[-5971.2,972.8],[-5983.8,1013.4],[-5989.7,1036.4],[-5990.2,1041],[-5993,1050],[-5997.4,1078],[-5997.9,1095.8],[-5997.6,1119.2],[-5993.2,1142.8],
  [-5991.4,1154.8],[-5990.7,1179],[-5985.2,1195.7],[-5984.2,1210.5],[-5986.7,1226.4],[-5982.6,1262.1],[-5980.7,1273.8],[-5969.4,1313],[-5965.4,1321.2],[-5962.6,1329.1]];

/** The mapped way over the plaza is left out while the creek boardwalk is shut for works. Its path meets the boardwalk again. */
const PLAZA:readonly [string,Line]=['w188600756',[[-5896.5,1434.8],[-5899.9,1433.4]]];
/** The Bailey bridge to Gillman Barracks starts at the railing, so its own rails shut the pavement. Metres to its back edge. */
const BAILEY='w351313183',PAVEMENT=2.7;

/** The part of a line within 16 m of a tile, from its north-west corner, as the tile files clip their ways. */
function clip(line:Line,X:number,Z:number):Pt[]{
  const lo=Z-16,hi=Z+528,out:Pt[]=[];
  for(let k=1;k<line.length;k++){
    const [a,b]=[line[k-1],line[k]],at=(z:number):Pt=>[lerp(a[0],b[0],(z-a[1])/(b[1]-a[1]))-X,z-Z];
    if(b[1]<=lo||a[1]>=hi)continue;
    if(!out.length)out.push(a[1]<lo?at(lo):[a[0]-X,a[1]-Z]);
    out.push(b[1]>hi?at(hi):[b[0]-X,b[1]-Z])
  }
  return out
}
/** Moves the trail off the railings and opens the pavement past the bridge. */
export function berlayerTrails(i:number,j:number,roads:Road[]){
  if(i!==-12||j!==1&&j!==2)return;
  const X=i*512,Z=j*512;
  for(const r of roads){
    if(r.id==='w1535166316'&&j===1)r.pts=[r.pts[0],...clip(NORTH,X,Z)];
    if(r.id==='w1535166317'&&j===1)r.pts=clip(MALAN_ROAD,X,Z);
    if(r.id==='w157057936')r.pts=clip(SOUTH,X,Z);
    if(r.id===PLAZA[0]&&j===2)r.pts.unshift(...PLAZA[1].map(([x,z]):Pt=>[x-X,z-Z]));
    if(r.id===BAILEY&&r.y&&j===1){
      const [a,b]=r.pts,t=PAVEMENT/dist(a,b);
      r.pts[0]=[lerp(a[0],b[0],t),lerp(a[1],b[1],t)];r.y[0]=lerp(r.y[0],r.y[1],t)
    }
  }
}
