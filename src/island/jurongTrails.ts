import {clamp,dist,lerp,offsetLine} from '../core/geo';
import type {Building,Pt,Road} from '../core/types';
/* Jurong Lake Gardens, The Potter's Garden (Jurong Eco-Garden until November 2025) and the Marsh Garden of West Coast Park, where decks,
   banks and paths did not meet. Lines are the mapped ones. The tiles' deck heights came from a coarse survey and ended up to 1.9 m above
   the path that goes on. These fit the ground as drawn, and are not surveyed. */
type Rise=[x:number,z:number,y:number];
/** Island metres and height. */
const GRADES:Record<string,Rise[]>={
  // The Potter's Garden: the north arm of the lookout, from the far bank of the swamp.
  w390739315:[[-18098.8,-7479,9.22],[-18105.4,-7476.4,8.9],[-18112,-7473.8,8.55],[-18118.6,-7471.3,8.1],[-18120.2,-7460.1,7.5]],
  // Forest Ramble: the lake side path of the Mempat Trail over the Adventure Stream.
  w722269819:[[-14344.9,-5814.1,3.08],[-14343.1,-5811,2.78]],
  w722269821:[[-14341.2,-5769,3.04],[-14343.4,-5765.2,3.1]],
  w1510973502:[[-14344,-5755.4,5.47],[-14343.2,-5754.4,5.42],[-14339.6,-5751.5,4.55],[-14334.5,-5747.6,3.77]],
  // ABC Waters: the arm to the bank leaves the long boardwalk level with it, not 1.4 m below.
  w722269891:[[-14713.9,-6244.4,3.7],[-14745.2,-6211.8,3.85]],
  w1511005433:[[-14745.2,-6211.8,3.85],[-14739.8,-6201.3,4.1]]
};
/** A path that leaves a deck at its rail, and the point they share. */
const MOUTHS:{deck:string;path:string;at:Pt}[]=[
  // The Potter's Garden: the ramp, the steps and the path to the lookout, and the path past the bridge over the ravine.
  {deck:'w429667985',path:'w1594983822',at:[-18115.3,-7451.6]},
  {deck:'w429667985',path:'w1594983819',at:[-18119.2,-7458.4]},
  {deck:'w429667985',path:'w390739318',at:[-18120.2,-7460.1]},
  {deck:'w390739315',path:'w390739318',at:[-18120.2,-7460.1]},
  {deck:'w1228269558',path:'w1548256905',at:[-18251.6,-7652.4]},
  // Marsh Garden: the northern boardwalk starts in the middle of the path round the lawn.
  {deck:'w82031468',path:'w82031460',at:[-10555.4,-1602.2]}
];
/** How far along the path the rail opens, and how close the shipped points, in decimetres, lie to the ones above. */
const REACH=3.2,NEAR=.15;
/** NParks: a canopy on pillars like the roots of a banyan. The map has it as a closed block across the start of the Mempat Trail. */
const PAVILION='w722269881';

/** PAssion WaVe's viewing deck. Its last steps end at 3.5 m, 1.4 m above the bank as drawn, and the mapped path goes on from there to the lake
    path at 3.6 m. The deck carries on over the dip as far as `end` and the path keeps the rest. In metres of tile -29_-12, heights judged. */
const WAVE={path:'w1510976926',steps:[431.5,62.8] as Pt,end:[428.4,66.4] as Pt,y:[3.5,3.4]};
/** The path to West Coast Park's lookout jetty (docks.ts), in metres of tile -21_-3. It leaves no paint past the root, where the deck begins. */
const JETTY_PATH={id:'w157967309',tip:[132.5,232.7] as Pt,root:[144.7,220] as Pt};

const parks=(i:number,j:number)=>i===-36&&j===-15||i===-29&&(j===-13||j===-12)||i===-28&&j===-12||i===-21&&j===-4;

function heightOn(line:Rise[],x:number,z:number){
  let off=1e9,y=0;
  for(let k=1;k<line.length;k++){
    const [ax,az,ay]=line[k-1],[bx,bz,by]=line[k],dx=bx-ax,dz=bz-az,t=clamp(((x-ax)*dx+(z-az)*dz)/(dx*dx+dz*dz),0,1);
    const d=Math.hypot(x-ax-dx*t,z-az-dz*t);
    if(d<off){off=d;y=lerp(ay,by,t)}
  }
  return {off,y}
}
export function jurongTrails(i:number,j:number,roads:Road[],buildings:Building[]){
  if(i===-21&&j===-3)for(const r of roads)
    if(r.id===JETTY_PATH.id&&dist(r.pts[r.pts.length-1],JETTY_PATH.tip)<NEAR)r.pts=[...r.pts.slice(0,-1),JETTY_PATH.root];
  if(!parks(i,j))return;
  const last=i===-29&&j===-12?roads.find(r=>r.id===WAVE.path&&dist(r.pts[0],WAVE.steps)<NEAR):undefined;
  if(last){
    roads.push({...last,id:last.id+'-deck',bridge:true,layer:1,pts:[last.pts[0],WAVE.end],y:WAVE.y});
    last.pts=[WAVE.end,...last.pts.slice(1)]
  }
  for(const r of roads){
    const line=GRADES[r.id];
    if(!line||!r.bridge||!r.y)continue;
    const on=r.pts.map(([x,z])=>heightOn(line,x+i*512,z+j*512));
    // A line that was mapped again since keeps the heights it came with.
    if(on.every(q=>q.off<.6))r.y=on.map(q=>q.y)
  }
  for(const b of buildings)if(b.id===PAVILION&&b.poly.length===26){b.kind='roof';b.f=undefined}
}
/** The stretch of a path within `REACH` of the shared point, as wide as the path. */
function mouth(path:Road,k:number):Pt[]{
  const p=path.pts,arm=(step:number)=>{
    const o:Pt[]=[];let left=REACH;
    for(let n=k;p[n+step]&&left>0;n+=step){
      const l=dist(p[n],p[n+step]),t=Math.min(1,left/(l||1));
      o.push([lerp(p[n][0],p[n+step][0],t),lerp(p[n][1],p[n+step][1],t)]);left-=l
    }
    return o
  };
  const line=[...arm(-1).reverse(),p[k],...arm(1)],w=path.width/2;
  return [...offsetLine(line,w),...offsetLine(line,-w).reverse()]
}
/** Opens a rail where a path goes through it, and no wider. */
export function jurongOpenings(i:number,j:number,roads:Road[],openings:Map<Road,Pt[][]>){
  if(!parks(i,j))return;
  for(const m of MOUTHS){
    const at:Pt=[m.at[0]-i*512,m.at[1]-j*512],shared=(r:Road)=>r.pts.findIndex(p=>dist(p,at)<NEAR);
    for(const deck of roads)if(deck.id===m.deck&&deck.bridge&&shared(deck)>=0)
      for(const path of roads)if(path.id===m.path&&shared(path)>=0)
        openings.set(deck,[...(openings.get(deck)??[]),mouth(path,shared(path))])
  }
}
