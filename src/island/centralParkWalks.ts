import type {Pt,Road} from '../core/types';
import {dist,offsetLine} from '../core/geo';
import {opened} from './entries';
import type {RawTile} from './format';
/* A staircase in Fort Canning Park, and the Lornie Nature Corridor, tiles -9_-11 to -6_-13. Its park connector was laid in 2020 on lanes taken from Lornie Road. The road survey is
   older: its crash barriers, railings, lamps and bus bay bollards still stand along the old kerb, which is where the path runs now. NParks' own track of the
   connector and OpenStreetMap agree on the path to a few metres, so the path keeps its line and the old furniture gives way. */
const CONNECTOR='w660615484',THOMSON='w239866006';
/** Half of the 2.5 m path, and 35 cm so that a player at its edge clears what is left. */
const CLEAR=1.6;
/** A lamp or bollard nearer than this stands on the path. It moves out to BESIDE, on the forest side: `settle` in street.ts would bring it
 * back from the road's. */
const ON_PATH=1.45,BESIDE=1.9;
/** Three short stretches in island metres: the mapped points, and what replaces them. */
const MOVED:[Pt[],Pt[]][]=[
  // Over Sime Road on the zebra crossing LTA surveyed. The mapped line ran 2 m beside it, through its beacon and litter bin.
  [[[-4187.1,-5610.8],[-4185.3,-5617.1],[-4183.8,-5622.1]],[[-4185.4,-5611.4],[-4182.7,-5617.7],[-4180,-5624]]],
  // Round the foot of the footbridge at Thomson Road, whose stair stands across the mapped line. The way round is judged.
  [[[-2645.7,-6153.6]],[[-2653.5,-6159],[-2643,-6158.6]]],
  // Down the middle of the covered walkway at Thomson Road, as LTA has the pavement. The mapped line ran along its columns.
  [[[-2615.3,-6152.5],[-2598.6,-6153.6]],[[-2641,-6153.2],[-2627.9,-6152.8],[-2597.5,-6156.2],[-2587.8,-6154.9]]]
];

/** Fort Canning's staircase beside the north cemetery wall, tile -2_-3. NParks maps it (track 571) and its Colonial History guide climbs it,
 * but OpenStreetMap lacks it. It gets the surface of the staircase by the south wall. The joins to the gate and to the walk by Fort Canning
 * Centre, 18 m and 9 m, are judged. */
const SOUTH_STAIR='w172409570',NORTH_STAIR=SOUTH_STAIR+'-north';
const STAIR:Pt[]=[[-921.4,-1205.7],[-931,-1205.3],[-939.8,-1203.8],[-951.8,-1201.3],[-980.6,-1196.2],[-1016,-1189.9],[-1021.4,-1182.5]];
const done=new WeakSet<RawTile>();

/** Call before anything is built from the tile. Safe to repeat on a cached tile. */
export function centralParkWalks(t:RawTile,roads:Road[]){
  if(t.i===-2&&t.j===-3){
    const south=roads.find(r=>r.id===SOUTH_STAIR);
    if(south&&!roads.some(r=>r.id===NORTH_STAIR))roads.push({...south,id:NORTH_STAIR,pts:STAIR.map(([x,z]):Pt=>[x+1024,z+1536])})
  }
  if(t.i<-9||t.i>-6||t.j<-13||t.j>-11)return;
  const paths=roads.filter(r=>(r.id===CONNECTOR||r.id===THOMSON)&&r.pts.length>1).map(r=>r.pts);
  const at=([x,z]:Pt):Pt=>[x-t.i*512,z-t.j*512];
  for(const p of paths)for(const [from,to] of MOVED){
    const k=p.findIndex(q=>dist(q,at(from[0]))<.15);
    if(k>=0&&from.every((q,n)=>p[k+n]&&dist(p[k+n],at(q))<.15))p.splice(k,from.length,...to.map(at))
  }
  if(done.has(t))return;
  done.add(t);
  // This lamp came up through the deck of the footbridge over Lornie Highway. It stays on its side of the slip road, clear of the bridge.
  const l=t.lamp??[];
  if(t.i===-8&&t.j===-11)for(let k=0;k<l.length;k+=2)if(l[k]===435&&l[k+1]===1336)[l[k],l[k+1]]=[431,1374];
  const bands=paths.map(p=>[...offsetLine(p,CLEAR),...offsetLine(p,-CLEAR).reverse()]);
  t.guard=opened(t.guard,new Map(),bands);
  t.rail=opened(t.rail,new Map(),bands);
  for(const posts of [t.lamp,t.bollard])for(let k=0;posts&&k+1<posts.length;k+=2)for(const path of paths){
    const p=aside([posts[k]/10,posts[k+1]/10],path);
    if(p)[posts[k],posts[k+1]]=[Math.round(p[0]*10),Math.round(p[1]*10)]
  }
}

/** Where a post on the path goes, or nothing when it is clear of it. Both paths run east, with the forest on their left. */
function aside([x,z]:Pt,path:Pt[]):Pt|undefined{
  let off=ON_PATH,to:Pt|undefined;
  for(let k=1;k<path.length;k++){
    const a=path[k-1],b=path[k],l=dist(a,b);
    if(!l)continue;
    const u=(b[0]-a[0])/l,v=(b[1]-a[1])/l,s=Math.max(0,Math.min(l,(x-a[0])*u+(z-a[1])*v)),p:Pt=[a[0]+u*s,a[1]+v*s],d=dist([x,z],p);
    if(d<off){off=d;to=[p[0]+v*BESIDE,p[1]-u*BESIDE]}
  }
  return to
}
