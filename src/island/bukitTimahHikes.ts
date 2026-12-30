import {clamp,dist,inPoly,lerp,offsetLine,segDist} from '../core/geo';
import type {Pt,Road} from '../core/types';
import type {RawTile} from './format';
import {opened} from './entries';
import {WALK} from './walks';
/* Hindhede Nature Park and Dairy Farm Nature Park, where a published path met a deck it could not get on to or below.
   The numbered routes of Bukit Timah Nature Reserve and the Wallace Trail walk as they are mapped. */

/** Hindhede, tile -18_-14. Two paths on the ground reach the side of the boardwalk from the visitor centre 0.7 to 1.1 m below its
    boards, so its rail ran across both. Each now climbs the last metres on timber steps. The map has neither steps nor a height here:
    the risers are fitted to the ground. In metres of the tile. */
interface Climb{path:string;deck:string;/** The node they share. */node:Pt;/** Metres from the node: where a level landing starts on the boards, and where it ends beyond their edge. */from:number;to:number;risers:number;rise:number;tread:number}
const CLIMBS:Climb[]=[
  // From Hindhede Drive and the car park.
  {path:'w530061567',deck:'w692696529',node:[353.5,160.6],from:.9,to:1.45,risers:11,rise:.17,tread:.29},
  // From the southern path, below Gaharu Hut. NParks has it closed from 1 September to 31 December 2026 for works.
  {path:'w1535139231',deck:'w692696532',node:[314,164.7],from:3.2,to:4.6,risers:7,rise:.16,tread:.3}
];
/** Metres of run in a riser, and how far a landing lies above the boards it laps. */
const RUN=.06,LIP=.02;
const steps=(c:Climb)=>c.path+'-steps';

function climb(roads:Road[],c:Climb){
  const path=roads.find(r=>r.id===c.path&&!r.bridge),deck=roads.find(r=>r.id===c.deck&&r.bridge);
  if(!path||!deck?.y||path.pts.length<2)return;
  const last=path.pts.length-1,out=dist(path.pts[last],c.node)<.06?[...path.pts].reverse():path.pts.slice();
  if(dist(out[0],c.node)>.06||!deck.pts.some(p=>dist(p,c.node)<.06))return;
  /** The path from the node, as metres along it. */
  const D=[0];for(let k=1;k<out.length;k++)D.push(D[k-1]+dist(out[k-1],out[k]));
  const at=(m:number):Pt=>{let k=1;while(k<out.length-1&&D[k]<m)k++;const t=(m-D[k-1])/(D[k]-D[k-1]);return[lerp(out[k-1][0],out[k][0],t),lerp(out[k-1][1],out[k][1],t)]};
  const start=at(c.from);let near=1e9,top=0;
  for(let k=1;k<deck.pts.length;k++){
    const [a,b]=[deck.pts[k-1],deck.pts[k]],dx=b[0]-a[0],dz=b[1]-a[1],t=clamp(((start[0]-a[0])*dx+(start[1]-a[1])*dz)/(dx*dx+dz*dz),0,1);
    const d=Math.hypot(start[0]-a[0]-dx*t,start[1]-a[1]-dz*t);
    if(d<near){near=d;top=lerp(deck.y[k-1],deck.y[k],t)+LIP}
  }
  const pts=[start,at(c.to)],y=[top,top];
  for(let n=0;n<c.risers;n++){
    const m=c.to+n*c.tread,h=top-(n+1)*c.rise;
    pts.push(at(m+RUN),at(m+c.tread));y.push(h,h)
  }
  // The path on the ground stops at the lowest tread.
  const foot=c.to+c.risers*c.tread;
  path.pts=[at(foot),...out.filter((_,k)=>D[k]>foot+.05)];
  roads.push({...path,id:steps(c),bridge:true,layer:1,walk:WALK.boards,pts,y})
}

/** Hindhede Quarry's lookout, tile -18_-14, in world x and z. The 30 m survey has the shelter "Lookout Point" on a slope that falls 4 m across
    its floor, so its eaves were at the feet of whoever stood on the path beside it. The mapped path stops 8 m short of the mapped water, with
    the forest in front of it. Photographs of March 2024 to April 2025 (Wikimedia Commons, taken at the lookout) show a level floor below the roof,
    a concrete path up to it, and a timber rail straight above the water.
    Judged: the floor 40 cm above the water as drawn (62.6 m), and how far, how wide and which way the deck goes on from the mapped end.
    The board at the rail expects the water to overflow at 35 m above the sea. The survey is too high for the whole forest here, and stays so. */
const LOOKOUT='w692745817';
/** The path from just above its corner, with its height, up to the shelter. */
const RISE:[number,number,number][]=[[-9010.35,-7076,58.1],[-9011.34,-7081.27,59.25],[-9011.62,-7086.52,60.35],[-9012.15,-7088.57,60.8],
  [-9013.83,-7091.08,61.43],[-9018.45,-7096.71,63]];
/** The floor: the outline of the roof, and the path beside it. */
const FLOOR:Pt[]=[[-9028.2,-7108.6],[-9029.9,-7097],[-9019.8,-7095.5],[-9017.2,-7099.5],[-9015.6,-7108.6]],FLOOR_Y=63;
/** From the edge of the floor over the mapped end of the path to 2 m past the edge of the water. */
const DECK_LINE:Pt[]=[[-9017.87,-7107.67],[-9020.15,-7113.01],[-9018.3,-7122.6]],DECK_Y=63.1;
/** How far the path stays level about its line, and the floor past its edge, for the 4 m grid of the ground. How steeply their banks fall. */
const CREST=3.6,LEVEL=2.2,FALL=1.2;
/** Only ever fills. The corner of the path, with the bike trail beside it, and the ground beyond the banks keep the survey. */
export function lookoutBed(i:number,j:number,then?:Heights):Heights|undefined{
  if(i!==-18||j!==-14)return then;
  return (u,v,y)=>{
    if(then)y=then(u,v,y);
    const x=u-18*512,z=v-14*512;
    if(x<-9044||x>-8996||z<-7124||z>-7074)return y;
    let d=1e9,h=0;
    for(let k=1;k<RISE.length;k++){
      const [ax,az,ay]=RISE[k-1],[bx,bz,by]=RISE[k],dx=bx-ax,dz=bz-az;
      const t=clamp(((x-ax)*dx+(z-az)*dz)/(dx*dx+dz*dz),0,1),e=Math.hypot(x-ax-dx*t,z-az-dz*t);
      if(e<d){d=e;h=lerp(ay,by,t)}
    }
    y=Math.max(y,h-Math.max(0,d-CREST)*FALL);
    d=inPoly(x,z,FLOOR)?0:Math.min(...FLOOR.map((p,k)=>segDist(x,z,p,FLOOR[(k+1)%FLOOR.length])));
    return Math.max(y,FLOOR_Y-Math.max(0,d-LEVEL)*FALL)
  }
}
function lookout(roads:Road[]){
  const path=roads.find(r=>r.id===LOOKOUT&&!r.bridge),line=DECK_LINE.map(([x,z]):Pt=>[x+18*512,z+14*512]);
  // A path that was mapped again since keeps its own end.
  if(!path||path.pts.length!==4||line.slice(0,2).some((p,k)=>dist(p,path.pts[k+2])>.1))return;
  roads.push({...path,id:LOOKOUT+'-deck',bridge:true,layer:1,walk:WALK.boards,width:4,pts:line,y:line.map(()=>DECK_Y)});
  path.pts=path.pts.slice(0,3);path.surface='concrete'
}

/** Opens the boardwalk's rail across each landing, and no wider. */
export function hikeOpenings(roads:Road[],openings:Map<Road,Pt[][]>){
  for(const c of CLIMBS){
    const flight=roads.find(r=>r.id===steps(c)),deck=roads.find(r=>r.id===c.deck&&r.bridge);
    if(!flight||!deck)continue;
    // The rail runs aslant, so the gap reaches a little past both ends of the landing.
    const [a,b]=flight.pts,k=.8/dist(a,b),mouth:Pt[]=[[lerp(a[0],b[0],-k),lerp(a[1],b[1],-k)],[lerp(b[0],a[0],-k),lerp(b[1],a[1],-k)]],half=flight.width/2;
    openings.set(deck,[...(openings.get(deck)??[]),[...offsetLine(mouth,half),...offsetLine(mouth,-half).reverse()]])
  }
  // Dairy Farm Road. The sidewalk's own rail stands between it and the lanes, so the road has no parapet across it.
  const walk=roads.find(r=>r.id===SPAN&&r.bridge),road=roads.find(r=>r.id===ROAD&&r.bridge);
  if(walk&&road)openings.set(road,[...(openings.get(road)??[]),band(walk.pts,1.3,2)])
}

/** The sidewalk on the south side of the Dairy Farm Road bridge, on tiles -18_-18 and -17_-18, in world x and z. OpenStreetMap draws it up to
    1.5 m too far north, along the kerb rail and then inside the road's parapet. LTA's survey of September 2026 has its two rails, 1.2 to 1.8 m
    apart, and a footpath between them that goes on behind the rail as far as the slip road. This runs midway between the rails. */
const APPROACH='w858004082',SPAN='w858004081',BEYOND='w858004080',ROAD='w807198501';
const PAVEMENT:Pt[]=[[-8785,-8827.04],[-8746,-8830.4],[-8730.9,-8833],[-8715.3,-8836],[-8704,-8839.95],[-8699.9,-8841.75],[-8620.3,-8856.7],
  [-8610,-8856.6],[-8597,-8858.9],[-8586,-8861],[-8573.2,-8851.3]];
/** World x and height along the span: a kerb of 15 cm above the road beside it. Both ends meet the ground. */
const DECK:[number,number][]=[[-8699.9,33.18],[-8694.1,33.58],[-8686.8,34.08],[-8679.5,34.58],[-8672.2,34.82],[-8664.9,34.94],[-8657.6,34.86],
  [-8650.4,34.59],[-8643.1,34.12],[-8635.8,33.62],[-8628.5,33.03],[-8620.3,32.53]];
/** Lamps 62, 64 and 66, in decimetres of tile -17_-18. The survey has them on the ground, and typical ones were added on the deck beside them. */
const LAMPS=new Set(['73,3744','439,3656','805,3590']);
/** The value at `x` of a line that runs east, and the line between two such points. */
const read=(l:[number,number][],x:number)=>{let k=1;while(k<l.length-1&&l[k][0]<x)k++;const [a,b]=[l[k-1],l[k]];return lerp(a[1],b[1],clamp((x-a[0])/(b[0]-a[0]),0,1))};
const part=(l:[number,number][],x0:number,x1:number)=>[x0,...l.map(p=>p[0]).filter(x=>x>x0+.05&&x<x1-.05),x1];
/** A strip about a line, longer than it by `more` at each end. */
function band(line:Pt[],half:number,more=0):Pt[]{
  const out=(a:Pt,b:Pt):Pt=>{const k=more/dist(a,b);return[lerp(a[0],b[0],-k),lerp(a[1],b[1],-k)]},n=line.length-1;
  const l=[out(line[0],line[1]),...line.slice(1,n),out(line[n],line[n-1])];
  return [...offsetLine(l,half),...offsetLine(l,-half).reverse()]
}
function sidewalk(t:RawTile,roads:Road[]){
  const X=t.i*512,Z=t.j*512,at=(x:number):Pt=>[x-X,read(PAVEMENT,x)-Z];
  const [from,to]=[DECK[0][0],DECK[DECK.length-1][0]];
  for(const r of roads){
    // Each tile has its own clip of a way. Where the map cut it stays the end.
    const west=r.pts[0][0]+X,east=r.pts[r.pts.length-1][0]+X;
    if(r.id===APPROACH)r.pts=[...r.pts.filter(p=>p[0]+X<PAVEMENT[0][0]-.05),...part(PAVEMENT,Math.max(west,PAVEMENT[0][0]),from).map(at)];
    else if(r.id===BEYOND)r.pts=part(PAVEMENT,to,PAVEMENT[PAVEMENT.length-1][0]).map(at);
    else if(r.id===SPAN&&r.bridge&&r.y){
      const xs=part(DECK,from,Math.min(east,to));
      r.pts=xs.map(at);r.y=xs.map(x=>read(DECK,x));r.width=1.3
    }
  }
}

/** Dairy Farm, tile -17_-18. The trail to Zhenghua Nature Park goes below the Dairy Farm Road bridge: two carriageways, the sidewalk and the
    park connector. None of them shares a node with it, and a hikers' map board stands between the carriageways. The 30 m height survey
    filled the gap below the decks to within a metre of the road. The trail goes back down below the girders, which hang 1.3 m under
    the lower carriageway. Judged: the headroom of 2.5 m there. No survey of it is published. World x, z and height. */
const TRAIL:[number,number,number][]=[
  [-8606.1,-8806.5,33.64],[-8607.67,-8820.48,32.4],[-8613.5,-8834.6,31.05],[-8619.5,-8843.5,30.1],[-8627,-8852.6,29.05],[-8631.4,-8857.9,28.7],
  [-8634.7,-8873.6,28.65],[-8633.95,-8880.2,28.65],[-8632.45,-8894.84,29.75],[-8635.9,-8908.9,30.72]
];
const none:Parameters<typeof opened>[1]=new Map();
/** Its fork to the park connector and the cycle path of Zhenghua Nature Park. */
const FORK:[number,number,number][]=[[-8632.45,-8894.84,29.75],[-8617.1,-8893.9,31.1],[-8606.6,-8893.7,32.42]];
/** The flat of the path, wide enough for the 4 m grid of the ground, and how far its sides can reach at 45 degrees. */
const FLAT=2.6,REACH=11;
const beds=[TRAIL,FORK].map(p=>({p,x0:Math.min(...p.map(q=>q[0]))-REACH,x1:Math.max(...p.map(q=>q[0]))+REACH,
  z0:Math.min(...p.map(q=>q[1]))-REACH,z1:Math.max(...p.map(q=>q[1]))+REACH}));

type Heights=(u:number,v:number,y:number)=>number;
/** The ground of a tile, in its own metres, with the trail cut into it. `then` is what else changes this tile. */
export function dairyFarmBed(i:number,j:number,then?:Heights):Heights|undefined{
  if(i!==-17||j!==-18)return then;
  const X=i*512,Z=j*512;
  return (u,v,y)=>{
    if(then)y=then(u,v,y);
    const x=u+X,z=v+Z;
    for(const b of beds){
      if(x<b.x0||x>b.x1||z<b.z0||z>b.z1)continue;
      let d=1e9,h=0;
      for(let k=1;k<b.p.length;k++){
        const [ax,az,ay]=b.p[k-1],[bx,bz,by]=b.p[k],dx=bx-ax,dz=bz-az;
        const t=clamp(((x-ax)*dx+(z-az)*dz)/(dx*dx+dz*dz),0,1),e=Math.hypot(x-ax-dx*t,z-az-dz*t);
        if(e<d){d=e;h=lerp(ay,by,t)}
      }
      if(d<REACH)y=Math.min(y,h+Math.max(0,d-FLAT))
    }
    return y
  }
}

/** Where the ground has gone from below the decks, in metres of the tile. */
const gone=()=>{const line=TRAIL.slice(3,8).map(([x,z]):Pt=>[x+17*512,z+18*512]);return[[...offsetLine(line,6.5),...offsetLine(line,-6.5).reverse()]]};
/** The survey has the road's railings, lanes and arrows on the ground there. The decks have parapets of their own, so the railings go and
    the paint moves up on to the slab. The kerbs stay for now: they tell `RoadMask` where the asphalt ends. */
function below(t:RawTile){
  const polys=gone(),span=PAVEMENT.slice(5,7).map(([x,z]):Pt=>[x+17*512,z+18*512]);
  // The sidewalk's deck has a rail on each side, where the survey has the same two on the ground below.
  t.rail=opened(t.rail,none,[...polys,band(span,1.6)]);
  t.guard=opened(t.guard,none,polys);
  t.lamp=t.lamp?.filter((_,n,a)=>{
    const k=n-n%2,deck=LAMPS.has(a[k]+','+a[k+1]);
    if(deck)(t.lamp2??=[]).push(a[n]);
    return !deck
  });
  const drawn=new Set((t.lane2??[]).map(q=>q.join()));
  t.lane=t.lane?.flatMap(q=>{
    const [style,...p]=q as [unknown,...number[]],left=opened([p],none,polys)!;
    if(left[0]===p)return [q];
    if(!drawn.has(q.join()))(t.lane2??=[]).push(q);
    return left.map(l=>[style,...l] as number[])
  });
  const up:number[]=t.arrow2??[];
  t.arrow=t.arrow?.filter((_,n,a)=>{
    const k=n-n%4,over=inPoly(a[k]/10,a[k+1]/10,polys[0]);
    if(over)up.push(a[n]);
    return !over
  });
  if(up.length)t.arrow2=up
}

/** The same tile with no kerb left hanging across the trail, and no typical lamp in the middle of the sidewalk. Only for drawing. */
export function dairyFarmKerbs(t:RawTile):RawTile{
  if(t.i!==-17||t.j!==-18)return t;
  const walk=band(PAVEMENT.slice(5).map(([x,z]):Pt=>[x+17*512,z+18*512]),.6);
  return {...t,kerb:opened(t.kerb,none,gone()),lamp:t.lamp?.filter((_,n,a)=>{const k=n-n%2;return !inPoly(a[k]/10,a[k+1]/10,walk)})}
}

/** Call before anything is built from the tile. */
export function bukitTimahHikes(t:RawTile,roads:Road[]){
  if(t.i===-18&&t.j===-14){for(const c of CLIMBS)climb(roads,c);lookout(roads)}
  if(t.i===-17&&t.j===-18)below(t);
  if((t.i===-18||t.i===-17)&&t.j===-18)sidewalk(t,roads)
}
