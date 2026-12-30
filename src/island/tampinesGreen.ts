import {clamp,dist,lerp,offsetLine} from '../core/geo';
import type {Pt,Road} from '../core/types';
import type {RawTile} from './format';
import {pasirRisMouths} from './pasirRisWalks';
/* Tampines Eco Green, where its decks, banks and paths did not meet. The guide (NParks, 2013) runs the Forest Trail on from the
   Marsh Trail along Sungei Tampines to the entrance by Block 495F, so all of these decks lie on a named trail or lead to one.
   Lines are the mapped ones. The map has no heights for the decks. These fit the ground as drawn, and are not surveyed. */
type Rise=[x:number,z:number,y:number];

/** Keep the surveyed crowns out of the two girders at the entrance, including the
    underside 1.9 m below the track. Shorter trees can still grow beneath them. */
export function tampinesGirders(t:RawTile){
  if(t.i!==19||t.j!==-17)return;
  const spans=(t.via??[]).filter(v=>v.k==='mrt').flatMap(v=>v.y.slice(1).map((b,k)=>{
    const x=v.p[2*k]/10,z=v.p[2*k+1]/10,dx=v.p[2*k+2]/10-x,dz=v.p[2*k+3]/10-z;
    return{x,z,dx,dz,len:dx*dx+dz*dz,from:v.y[k]/10,to:b/10}
  }));
  return (x:number,z:number,top:number,r:number)=>spans.some(s=>{
    if(top+1.9<Math.min(s.from,s.to))return false;
    const u=x-s.x,v=z-s.z,f=s.len?clamp((u*s.dx+v*s.dz)/s.len,0,1):0;
    return top+1.9>=lerp(s.from,s.to,f)&&(u-f*s.dx)**2+(v-f*s.dz)**2<(r+2.72)**2
  })
}
/** Island metres and height. A deck keeps an even slope from one point to the next, whichever tile it is cut by. */
const GRADES:Record<string,Rise[]>={
  // Both sides of the loop at the Marsh Trail. They cleared neither the mound at the west end nor the swale.
  w1202601562:[[10372.1,-8502.2,9.55],[10377,-8505.9,10.72],[10379.8,-8507.96,11.05],[10381.9,-8509.5,10.85],[10386.8,-8513.1,9.8],[10393.5,-8517.4,8.7],[10419.3,-8534.6,5.6]],
  w1163600668:[[10372.1,-8502.2,9.55],[10378.9,-8502.1,10.88],[10380.4,-8502.08,10.93],[10385.7,-8502,10.4],[10392.5,-8502,9.75],[10398.7,-8504.2,9.1],
    [10404.9,-8506.5,8.45],[10409.8,-8511.3,7.8],[10414.7,-8516.2,7.12],[10416.3,-8520.2,6.7],[10417.8,-8524.3,6.35],[10418.6,-8529.4,5.95],[10419.3,-8534.6,5.6]],
  // Garden Bridge started 4.9 m above the deck it leaves from, and Garden Link 2 m above.
  w1163600669:[[10483.4,-8593.7,6.45],[10483.4,-8579.1,8.05],[10484.4,-8570.5,9],[10470.7,-8566.3,7.6],[10451.8,-8562.8,5.75]],
  w1163600670:[[10484.4,-8570.5,9],[10506.7,-8557.8,12.1]],
  w461441405:[[10751.8,-8857.6,5.8],[10755.7,-8847.7,6.85],[10753.8,-8840.5,7.6],[10730,-8834.8,6.4]],
  w736677885:[[10753.8,-8840.5,7.6],[10771.1,-8824.8,8.9]],
  // The far end of the western crossing hung 1 m above the park connector.
  w1435947968:[[9835.2,-8372,13.95],[9833.8,-8367.2,14],[9834.4,-8360.1,13.7],[9835,-8353,13.3],[9835.7,-8345.9,12.9]]
};
/** The Marsh Trail meets the loop part way along, over the swale. Each arm goes on as a deck until the bank is level with it. */
const SPURS:{host:string;path:string;line:Rise[]}[]=[
  {host:'w1202601562',path:'w533677857',line:[[10386.8,-8513.1,9.8],[10383.4,-8515.3,10.05]]},
  {host:'w1202601562',path:'w203886105',line:[[10393.5,-8517.4,8.7],[10397.3,-8529.8,7.9]]}
];
/** Paths that go on from the end of a deck, level with it. */
const MOUTHS:Record<string,string[]>={
  ...pasirRisMouths,
  w1202601562:['w1163600665','w1202601563','w203886104'],w1163600668:['w1163600665','w1202601563','w203886104'],
  w461441405:['w1202601561','w505505682'],w1202601545:['w1202601561','w505505682'],
  w1163600669:['w203886104'],w1202601549:['w1202601565'],
  // These two part from one another only a few metres out.
  w1202601548:['w1202601565','w1435947966','w1435947968'],w1435947968:['w1202601565','w1435947967','w1202601548']
};
/** Both cross Sungei Tampines at the main entrance. The road mask spreads over the water beside them, which made them pass for
 * footbridges over a road. */
export const tampinesSpans:ReadonlySet<string>=new Set(['w1202601548','w1435947968']);

/** How far a point lies from a line, and the height and distance along it there. */
function onLine(line:Rise[],[x,z]:Pt){
  let off=1e9,y=0,at=0,run=0;
  for(let i=1;i<line.length;i++){
    const a=line[i-1],b=line[i],dx=b[0]-a[0],dz=b[1]-a[1],l=Math.hypot(dx,dz);
    const t=Math.min(1,Math.max(0,((x-a[0])*dx+(z-a[1])*dz)/(l*l))),d=Math.hypot(x-a[0]-dx*t,z-a[1]-dz*t);
    if(d<off){off=d;y=lerp(a[2],b[2],t);at=run+l*t}
    run+=l
  }
  return {off,y,at}
}
export function tampinesGreen(t:RawTile,roads:Road[]){
  const {i,j}=t;
  if((i<19||i>21)||(j!==-17&&j!==-18))return;
  const ox=i*512,oz=j*512;
  // The East West Line keeps its distance from the ground, and over the river bed that brought its girders down on to the main
  // entrance. Hold it at the height of the banks between the two edges of the tile, where the neighbours take over (heights in dm).
  if(i===19&&j===-17)for(const v of t.via??[])if(v.k==='mrt')v.y=v.y.map((h,n)=>{
    const s=512-v.p[2*n+1]/10;
    return s<0||s>512?h:Math.max(h,192+(s<50?.0035*(50-s)**2:.08*(s-50)))
  });
  for(const r of roads){
    const line=GRADES[r.id];
    if(!line||!r.bridge||!r.y)continue;
    const own=r.pts.map(p=>({p,...onLine(line,[p[0]+ox,p[1]+oz])}));
    // A line that was mapped again since keeps the heights it came with.
    if(own.some(q=>q.off>.6))continue;
    const from=Math.min(own[0].at,own[own.length-1].at),to=Math.max(own[0].at,own[own.length-1].at);
    for(const [x,z] of line){
      const p:Pt=[x-ox,z-oz],q=onLine(line,[x,z]);
      if(q.at>from&&q.at<to&&own.every(o=>Math.abs(o.at-q.at)>.3))own.push({p,...q})
    }
    own.sort((a,b)=>a.at-b.at);
    if(dist(own[0].p,r.pts[0])>.01)own.reverse();
    r.pts=own.map(q=>q.p);r.y=own.map(q=>q.y)
  }
  for(const {host,path,line} of SPURS){
    const deck=roads.find(r=>r.id===host&&r.bridge),r=roads.find(r=>r.id===path);
    const start:Pt=[line[0][0]-ox,line[0][1]-oz],node=deck?.pts.find(p=>dist(p,start)<.05);
    // Share the very point of the deck, so that the two count as one junction.
    if(deck&&r&&node)roads.push({...r,id:path+'-deck',cls:'footway',bridge:true,layer:deck.layer,
      pts:[node,...line.slice(1).map(([x,z]):Pt=>[x-ox,z-oz])],y:line.map(p=>p[2])})
  }
}
/** The stretch of a path within `reach` of a point, as wide as the path. */
function mouth(path:Road,at:Pt,reach:number):Pt[]|undefined{
  const near:Pt[]=[];let off=1e9;
  for(let i=1;i<path.pts.length;i++){
    const a=path.pts[i-1],b=path.pts[i],n=Math.max(1,Math.ceil(dist(a,b)/.25));
    for(let k=i>1?1:0;k<=n;k++){
      const p:Pt=[lerp(a[0],b[0],k/n),lerp(a[1],b[1],k/n)],d=dist(p,at);
      off=Math.min(off,d);if(d<reach)near.push(p)
    }
  }
  if(off>2||near.length<2)return;
  return [...offsetLine(near,path.width/2),...offsetLine(near,-path.width/2).reverse()]
}
/** Opens the rails, for the width of the path only, where a deck ends on one. */
export function tampinesOpenings(roads:Road[],openings:Map<Road,Pt[][]>){
  for(const r of roads){
    const paths=MOUTHS[r.id];
    if(!paths||!r.bridge)continue;
    const cuts=openings.get(r)??[];
    for(const path of roads)if(paths.includes(path.id)&&path.pts.length>1)for(const tip of [r.pts[0],r.pts[r.pts.length-1]]){
      const cut=mouth(path,tip,6);
      if(cut)cuts.push(cut)
    }
    if(cuts.length)openings.set(r,cuts)
  }
}
