import {clamp,dist,inPoly,lerp,offsetLine} from '../core/geo';
import type {Building,Passage,Pt,Road} from '../core/types';
import type {RawTile} from './format';
import {opened} from './entries';

/* Chestnut Nature Park's hiking trails and the two ways in from the west, which pass below the Bukit Timah Expressway: the path from
   Zhenghua Nature Park to Bangkit Shelter, and Chestnut Avenue. The path along Zhenghua Nature Park passes below the slip roads to Bukit
   Panjang Road. The 30 m height survey levelled all three dips, so the decks lay on the paths and on the road. The expressway keeps its
   height. Paths and road go back down below its girders, which hang 1.3 m under the deck.
   Judged: the headroom, 2.5 m or more over the paths and 4.2 m or more over the road. No survey of any is published. */
type Bed={p:[x:number,z:number,y:number][];flat:number;/** Rise of the sides per metre, 1 unless given. */bank?:number};
const beds:Bed[]=[
  // From the foot of the steps to the park connector in Zhenghua Nature Park, along the mapped path.
  {flat:3.5,p:[[-8786.48,-10206.02,32.3],[-8798.76,-10200.99,31.05],[-8808,-10194.5,29.55],[-8820,-10186.07,29.5],[-8824,-10183.26,29],
    [-8836,-10174.83,28.55],[-8846,-10167.8,28.55],[-8851.56,-10163.93,29],[-8862,-10154.9,30.15],[-8869.5,-10148.37,30.95],[-8874,-10144.3,31.3]]},
  // Chestnut Avenue, midway between its surveyed kerbs, at 8.5 % or less.
  {flat:5.5,p:[[-8717,-9645,35.8],[-8736,-9677,33.35],[-8740,-9691,32.15],[-8739,-9699.5,31.45],[-8732.4,-9711.5,30.3],[-8723.6,-9718.5,29.4],
    [-8710.6,-9721.8,28.8],[-8691,-9719.5,28.8],[-8680,-9716.5,29.3],[-8664,-9712,30.3],[-8648.3,-9705.6,31.7],[-8637,-9702,32.7],
    [-8629.5,-9693,33.7],[-8625,-9685,34.45],[-8617,-9657,36.9],[-8609,-9630,39.3],[-8604,-9612,40.4]]},
  // Zhenghua Nature Park, along the mapped path, at 10 % or less. The decks end 6 m to the west, so the sides are steep.
  {flat:3.2,bank:1.6,p:[[-8882.1,-9972.8,25.8],[-8875.78,-9974.28,25.25],[-8873.11,-9979.25,24.72],[-8875.26,-9982.88,24.35],[-8878.47,-9985.77,23.95],
    [-8880.32,-9988.15,23.68],[-8881.41,-9990.93,23.4],[-8882.03,-9993.84,23.12],[-8882.9,-9997.6,22.9],[-8885.3,-10007.4,22.95],[-8886.4,-10011.9,23.25],
    [-8888.65,-10021.2,23.85],[-8889.71,-10025.51,24.25],[-8891.12,-10030.72,24.75],[-8889.62,-10034.86,25.2],[-8864.86,-10049.06,28],[-8861.25,-10053.53,28.5]]}
];
const REACH=14;
const near=beds.map(b=>({...b,x0:Math.min(...b.p.map(q=>q[0]))-REACH,x1:Math.max(...b.p.map(q=>q[0]))+REACH,
  z0:Math.min(...b.p.map(q=>q[1]))-REACH,z1:Math.max(...b.p.map(q=>q[1]))+REACH}));

type Heights=(u:number,v:number,y:number)=>number;
/** The ground of a tile, in its own metres, with the dips cut into it. `then` is what else changes this tile. It looks only at
    the place and the height it is given, so two tiles that agree at their seam still do. */
export function chestnutBed(i:number,j:number,then?:Heights):Heights|undefined{
  const X=i*512,Z=j*512,mine=near.filter(b=>b.x1>X-16&&b.x0<X+528&&b.z1>Z-16&&b.z0<Z+528);
  if(!mine.length)return then;
  return (u,v,y)=>{
    if(then)y=then(u,v,y);
    const x=u+X,z=v+Z;
    for(const b of mine){
      if(x<b.x0||x>b.x1||z<b.z0||z>b.z1)continue;
      let d=1e9,h=0;
      for(let k=1;k<b.p.length;k++){
        const [ax,az,ay]=b.p[k-1],[bx,bz,by]=b.p[k],dx=bx-ax,dz=bz-az;
        const t=clamp(((x-ax)*dx+(z-az)*dz)/(dx*dx+dz*dz),0,1),e=Math.hypot(x-ax-dx*t,z-az-dz*t);
        if(e<d){d=e;h=lerp(ay,by,t)}
      }
      if(d<REACH)y=Math.min(y,h+Math.max(0,d-b.flat)*(b.bank??1))
    }
    return y
  }
}

/** Below the decks the map has the asphalt of the road on top, over the banks and the paths. It stays only where the
    ground meets the decks. Neither path has a road of its own down there. Chestnut Avenue has, and
    keeps the asphalt `RoadMask` finds between its kerbs. */
const UNDER:{poly:Pt[];all?:boolean}[]=[
  // The path from Zhenghua Nature Park to Bangkit Shelter, below the first two decks. The others have no asphalt here.
  {all:true,poly:[[-8856,-10164],[-8844,-10164.5],[-8838,-10166],[-8831,-10168.5],[-8826,-10173.5],[-8822,-10177],[-8822,-10196.9],[-8857.3,-10172.1]]},
  // Chestnut Avenue and its north bank, then the south bank.
  {poly:[[-8713,-9710],[-8690,-9710],[-8686,-9708],[-8680,-9705.5],[-8659,-9704],[-8659,-9723.5],[-8668,-9724.5],[-8675,-9726],[-8713,-9726]]},
  {all:true,poly:[[-8713,-9726],[-8675,-9726],[-8688,-9728.5],[-8691,-9729.5],[-8713,-9729.5]]},
  // Zhenghua Nature Park, below the slip roads.
  {all:true,poly:[[-8890.8,-9994],[-8870,-9994],[-8870,-10024],[-8862.4,-10025.6],[-8857,-10027.8],[-8857,-10030],[-8870,-10027],[-8894,-10027],[-8894,-10011],[-8890.8,-10011]]}
];
/** The same places in the metres of a tile. */
export function chestnutUnder(i:number,j:number){
  if(i<-18||i>-17||j<-20||j>-19)return [];
  return UNDER.map(u=>({...u,poly:u.poly.map(([x,z]):Pt=>[x-i*512,z-j*512])}))
    .filter(u=>u.poly.some(p=>p[0]>-2)&&u.poly.some(p=>p[0]<514)&&u.poly.some(p=>p[1]>-2)&&u.poly.some(p=>p[1]<514));
}

/** Bukit Panjang Road starts where two slip-road decks end. Its first metres go on a deck too, as the bank below falls away there. A slab
    is 1.6 m wider than its road. This one is as wide as the road, or it would count as the end of the parapets over the path.
    Layer -1 keeps it out of traffic, which already runs on the road itself. */
const START={road:'w75525466',id:'w75525466-start',width:8.6,to:[-8894.8,-10003.93] as Pt,y:[26.52,26.72]};
/** The expressway's decks over the path, then over Chestnut Avenue, then the slip roads. */
const DECKS=new Set(['w135028063','w135028064','w135028074','w135030050','w135030055','w135030059',
  'w21962132','w135030057','w135030046','w135030061',START.id]);
const none:Parameters<typeof opened>[1]=new Map();
/** Two lamps along the avenue stood where a deck is. They move to the nearest gap between two decks. One on Bukit Panjang Road stood where
    the path goes down. It moves to the top of the bank. */
const LAMPS:[from:Pt,to:Pt][]=[[[-8666.2,-9716],[-8670.6,-9717.3]],[[-8693.3,-9723.8],[-8690,-9722.9]],[[-8891.4,-10026.4],[-8895.8,-10028.4]]];

/** The survey has the expressway's edges, lanes and arrows on the ground below the decks, across the path and the road. The decks have
    parapets of their own. Lines that cross below, like the avenue's own kerbs and railings, stay. */
function below(t:RawTile,roads:Road[]){
  const X=t.i*512,Z=t.j*512,bands:{line:Pt[];poly:Pt[]}[]=[];
  for(const r of roads)if(r.bridge&&DECKS.has(r.id)){
    // The surveyed edges lie up to 5 m outside the mapped lanes.
    const side=r.width/2+5;
    bands.push({line:r.pts,poly:[...offsetLine(r.pts,side),...offsetLine(r.pts,-side).reverse()]})
  }
  if(!bands.length)return;
  const polys=bands.map(b=>b.poly);
  /** Does it run along a deck, rather than across? */
  const along=(p:number[])=>{
    for(let k=2;k<p.length;k+=2){
      const dx=p[k]-p[k-2],dz=p[k+1]-p[k-1],l=Math.hypot(dx,dz),n=Math.ceil(l/20);
      for(let q=0;q<n;q++){
        const x=(p[k-2]+dx*(q+.5)/n)/10,z=(p[k-1]+dz*(q+.5)/n)/10,b=bands.find(b=>inPoly(x,z,b.poly));
        if(!b)continue;
        const [a,c]=[b.line[0],b.line[b.line.length-1]];
        return Math.abs(dx*(c[0]-a[0])+dz*(c[1]-a[1]))/l/Math.hypot(c[0]-a[0],c[1]-a[1])>.8
      }
    }
    return false
  };
  const lift=(lines:number[][]|undefined)=>lines?.flatMap(p=>along(p)?opened([p],none,polys)!:[p]);
  t.kerb=lift(t.kerb);t.rail=lift(t.rail);t.guard=lift(t.guard);
  const drawn=new Set((t.lane2??[]).map(q=>q.join()));
  t.lane=t.lane?.flatMap(q=>{
    const [style,...p]=q as [unknown,...number[]];
    // The hatching between two lanes has short strokes at every angle. It lies wholly on a deck.
    const hatch=p.every((_,k)=>k%2>0||polys.some(b=>inPoly(p[k]/10,p[k+1]/10,b)));
    if(!hatch&&!along(p))return [q];
    const left=hatch?[]:opened([p],none,polys)!;
    if(left[0]===p)return [q];
    // Paint for a deck stops at the edge of its slab.
    if(!drawn.has(q.join()))(t.lane2??=[]).push(q);
    return left.map(l=>[style,...l] as number[])
  });
  const at=([x,z]:Pt)=>[Math.round((x-X)*10),Math.round((z-Z)*10)];
  for(const [from,to] of LAMPS){
    const [x,z]=at(from),p=t.lamp??[];
    for(let k=0;k<p.length;k+=2)if(p[k]===x&&p[k+1]===z)[p[k],p[k+1]]=at(to)
  }
}

/** Chestnut Point, tile -17_-19. All three hiking trails start below the roof on its west and north sides. The outline came as one closed
    block. A visitor's photograph shows eaves on slim columns, open to the plaza, with the rooms behind. How far those reach is judged.
    In metres of the tile, cut like scripts/island/passages.py. The floor climbs from 45.5 to 46.2 m. */
const POINT='w407626558';
const EAVES:Passage={y:48.6,lower:[
  {poly:[[222.2,159.55],[222.2,133.6],[228.37,133.6],[228.8,159.4]],inside:[0,1]},
  {poly:[[215.3,130.1],[215.01,130.1],[215,129.8],[215.3,129.8]],inside:[0,3]},
  {poly:[[215.45,137.4],[215.15,137.4],[215.14,137],[215.45,137]],inside:[0,2,3]},
  {poly:[[215.6,144.8],[215.3,144.8],[215.29,144.4],[215.6,144.4]],inside:[0,2,3]},
  {poly:[[215.75,152.2],[215.45,152.2],[215.44,151.8],[215.75,151.8]],inside:[0,2,3]},
  {poly:[[215.9,159.3],[215.9,159.69],[215.6,159.7],[215.59,159.3]],inside:[0,3]},
  {poly:[[222.4,130],[222.4,129.69],[222.8,129.68],[222.8,130]],inside:[0,2,3]}
],mouths:[[[215.3,129.8],[222.4,129.69]],[[222.8,129.68],[228.3,129.6]],[[228.3,129.6],[228.37,133.6]],[[222.2,159.55],[215.9,159.69]],
  [[215.59,159.3],[215.45,152.2]],[[215.44,151.8],[215.3,144.8]],[[215.29,144.4],[215.15,137.4]],[[215.14,137],[215.01,130.1]]]};

/** The row of bollards along Chestnut Avenue has gaps of half a metre. These two stand on the line of the trail, where it crosses the road. */
const POSTS:Pt[]=[[-8454,-9522.1],[-8454.6,-9522.4]];

/** Tile -17_-21. OpenStreetMap brings the northern hiking trail out onto the bike track, 28 m short of the observation tower. NParks keeps
    the two apart: its hiking line goes to the clearing round the tower (OBJECTID 12026 in its tracks data, walkers only, updated 27 August
    2025), and its park map carries it on to the shared trail. Judged: the 24 m round the tower, on the side away from the low stair. */
const TRAIL='w488968896',FORK:Pt=[89.4,481.5];
const TOWER:Pt[]=[FORK,[85.74,473.23],[83.74,471.02],[77.34,466.62],[65.7,461.4],[62.2,460.9],[56.74,455.64]];

/** Call before anything is built from the tile. */
export function chestnutHikes(t:RawTile,roads:Road[],buildings:Building[]){
  if(t.i!==-18&&t.i!==-17||t.j<-21||t.j>-19)return;
  const road=t.i===-18&&t.j===-20&&roads.find(r=>r.id===START.road&&!r.bridge);
  if(road)roads.push({...road,id:START.id,width:START.width,bridge:true,layer:-1,pts:[road.pts[0],[START.to[0]-t.i*512,START.to[1]-t.j*512]],y:[...START.y]});
  below(t,roads);
  if(t.i!==-17)return;
  const trail=t.j===-21&&roads.find(r=>r.id===TRAIL);
  // A map that no longer passes the fork brings its own way to the tower.
  if(trail&&trail.pts.some(p=>dist(p,FORK)<.1))roads.push({...trail,id:TRAIL+'-tower',pts:TOWER.map((p):Pt=>[...p])});
  if(t.j!==-19)return;
  const hall=buildings.find(b=>b.id===POINT),p=hall?.poly;
  // Only this outline fits the openings. A resurveyed one stays closed until they are cut again.
  if(hall&&p?.length===4&&p[0][0]===215&&p[1][1]===159.7&&p[2][0]===228.8&&p[3][1]===129.6)hall.passage=EAVES;
  t.bollard=t.bollard?.filter((_,n,a)=>{
    const k=n-n%2;
    return !POSTS.some(([x,z])=>a[k]===Math.round((x+8704)*10)&&a[k+1]===Math.round((z+9728)*10))
  })
}
