import {bishanBridges} from './bishan';
import type {Pt,RegionData} from '../core/types';import {box,inPoly,inRing,segDist,smooth} from '../core/geo';
/* Shores at sea level: the lake in Jurong, the river in Bishan Park, Punggol Waterway, mangroves, Pulau Ubin. The 30 m survey knows nothing under 1.6 m, so
   land stopped there in a brown wall. In the real places grass, reeds or mud run down to the water. Inland waters that lie higher are `shores` in level.ts. */
/** Boxes of soft shore whatever the map calls the land: west, north, east, south, in world metres. */
const SOFT:[number,number,number,number][]=[
  [7700,-1e6,1e6,-12150],[17000,-1e6,1e6,-10400], // Pulau Ubin, Pulau Tekong
  [-2700,-9200,-560,-7900],                       // the Kallang River in Bishan-Ang Mo Kio Park, let out of its concrete canal in 2012
  [-180,-222,-150,-166],                          // Merlion Park has steps and a terrace of its own
  [-15000,-6760,-13380,-5050],                    // Jurong Lake
  [4340,-14120,6900,-12950]];                     // Punggol Waterway
/** Earth banks at sea level that keep the height of the survey, because a walk runs along the top: west, north, east, south, in world metres. */
const FIRM:[number,number,number,number][]=[[-4310,-13240,-3400,-12735],[-3400,-13092,-3121,-12735]]; // Sungei Seletar, from Springleaf Nature Park to its reservoir
const firm=(X:number,Z:number)=>FIRM.some(b=>X>b[0]&&Z>b[1]&&X<b[2]&&Z<b[3]);
/** Below Lentor Avenue the walk is 38 cm from the bank, so the bank laps only this far under the ground beside it. */
const TIGHT:[number,number,number,number]=[-3205,-13022,-3140,-13000],LAP=.3;
const GREEN=/^(wood|forest|mangrove|wetland|scrub|heath|mud)$/;
function bounded(a:{poly:Pt[];holes?:Pt[][]}){return{shape:a,...box(a.poly)}}
function contains(shapes:ReturnType<typeof bounded>[],x:number,z:number){
  for(const b of shapes)if(x>=b.x0&&x<=b.x1&&z>=b.z0&&z<=b.z1&&inRing(x,z,b.shape))return true;
  return false}
/** Whether the shore at a point (tile metres) has a bank of earth, not a wall. Asked 8 m inland. A number is how far the bank laps inland. */
export function softShore(d:RegionData,ox:number,oz:number){const soft=greenShore(d,ox,oz);
  return(x:number,z:number):boolean|number=>{const X=x+ox,Z=z+oz;
    return X>TIGHT[0]&&Z>TIGHT[1]&&X<TIGHT[2]&&Z<TIGHT[3]?LAP:firm(X,Z)||soft(x,z)}}
/** Whether what grows there makes a soft shore. */
function greenShore(d:RegionData,ox:number,oz:number){const green=d.areas.filter(a=>GREEN.test(a.kind)).map(bounded);
  return(x:number,z:number)=>{const X=x+ox,Z=z+oz;
    for(const b of SOFT)if(X>b[0]&&Z>b[1]&&X<b[2]&&Z<b[3])return true;
    for(const b of green)if(x>b.x0&&x<b.x1&&z>b.z0&&z<b.z1&&inPoly(x,z,b.shape.poly))return true;
    return false}}
/** The symphony stage in the Botanic Gardens fills its island, which lies barely above the water. */
const ISLAND='w173623373';
/** The flood plain where the river was a concrete channel, and the ankle-deep stream in it with a level of its own (scripts/island/stream.py). */
const PLAIN='kallang-reeds',STREAM='kallang-stream';
/** Ends of the footbridges over that stream, x, z and height in world metres: banks are made up to the level of the far one, so the decks run nearly level as they do there. */
const ENDS:[number,number,number][]=[[-2304.2,-8800.3,3.4],[-1669.6,-8617.4,4.4],[-1529.6,-8626.5,5],[-1278,-8517.3,4.6],[-1042.7,-8422.5,3.6],[-733.2,-8059.7,4.6]];
/** How firmly houses hold the ground by the water, 0 to 1 by grid point. Fades out towards the tile's edge, since only its own tile knows of a house. */
export function houses(d:RegionData,has:(o:number)=>boolean,EDGE:number,CELL:number,N:number){const house=new Map<number,number>();for(const b of d.buildings){if(b.minH>2||b.id===ISLAND)continue;const k=box(b.poly);
    for(let v=Math.max(0,Math.ceil((k.z0-11+EDGE)/CELL));v<=Math.min(N-1,(k.z1+11+EDGE)/CELL);v++)for(let u=Math.max(0,Math.ceil((k.x0-11+EDGE)/CELL));u<=Math.min(N-1,(k.x1+11+EDGE)/CELL);u++){const o=v*N+u;if(!has(o))continue;const x=u*CELL-EDGE,z=v*CELL-EDGE;let e=inPoly(x,z,b.poly)?0:1e9;if(e)for(let i=0;i<b.poly.length;i++)e=Math.min(e,segDist(x,z,b.poly[i],b.poly[(i+1)%b.poly.length]));
      const w=(1-smooth(3,11,e))*smooth(1,14,Math.min(x,z,512-x,512-z));if(w>(house.get(o)??0))house.set(o,w)}}return house}
/** With the 7 m of the question inland this stays inside the 24 m of map that a tile has beyond its edge. */
const REACH=16;
/** Lets soft shores run down to the sea. Says for which grid points the ground may lie under 1.6 m. `road` is metres to the nearest road.
    Looks at nothing further than 23 m, so neighbouring tiles agree. */
export function strand(H:Float32Array,road:Float32Array,d:RegionData,ox:number,oz:number,EDGE:number,CELL:number,N:number):Uint8Array|undefined{
  const main=d.areas.filter(a=>/^(water|river|canal|basin|lake|reservoir)$/.test(a.kind)&&!((a as {y?:number}).y!>.3)),soft=greenShore(d,ox,oz);
  const land=d.land.map(bounded),water=main.map(bounded);
  const wet=(x:number,z:number)=>!contains(land,x,z)||contains(water,x,z);
  // Allocate each distance grid only when a segment of that kind occurs on this tile.
  let far:Float64Array|undefined,hard:Float64Array|undefined;
  const cells:number[]=[],col=(v:number)=>(v+EDGE)/CELL;
  for(const[rings,m]of[[d.land.flatMap(l=>[l.poly,...l.holes??[]]),95.5],[main.flatMap(a=>[a.poly,...a.holes??[]]),23.5]] as [Pt[][],number][]){
    const cut=(p:Pt,q:Pt,k:0|1)=>Math.abs(p[k]-q[k])<.2&&(p[k]<-m||p[k]>512+m);
    for(const r of rings)for(let i=0;i<r.length;i++){const a=r[i],c=r[(i+1)%r.length],l=Math.hypot(c[0]-a[0],c[1]-a[1]);if(l<.05||cut(a,c,0)||cut(a,c,1))continue;const n=Math.ceil(l/6),ux=(c[0]-a[0])/l,uz=(c[1]-a[1])/l;
      for(let k=0;k<n;k++){const p:Pt=[a[0]+ux*l*k/n,a[1]+uz*l*k/n],q:Pt=[a[0]+ux*l*(k+1)/n,a[1]+uz*l*(k+1)/n],mx=(p[0]+q[0])/2,mz=(p[1]+q[1])/2,leftWet=wet(mx-uz*1.5,mz+ux*1.5);
        if(wet(mx+uz*1.5,mz-ux*1.5)===leftWet)continue;
        const s=leftWet?-1:1;
        const F=!firm(mx+ox,mz+oz)&&soft(mx-uz*7*s,mz+ux*7*s)?(far??=new Float64Array(N*N).fill(REACH)):(hard??=new Float64Array(N*N).fill(REACH+4));
        for(let b=Math.max(0,Math.ceil(col(Math.min(p[1],q[1])-REACH)));b<=Math.min(N-1,col(Math.max(p[1],q[1])+REACH));b++)for(let g=Math.max(0,Math.ceil(col(Math.min(p[0],q[0])-REACH)));g<=Math.min(N-1,col(Math.max(p[0],q[0])+REACH));g++){
          const e=segDist(g*CELL-EDGE,b*CELL-EDGE,p,q),o=b*N+g;if(e<REACH&&e<F[o]){if(F===far&&F[o]===REACH)cells.push(o);F[o]=e}}}}}
  const plain=d.areas.filter(a=>a.id===PLAIN),stream=d.areas.filter(a=>a.id===STREAM);if(!cells.length&&!plain.length)return;const low=new Uint8Array(N*N);
  // The ground beside the lowered part keeps the old floor, so that no step shows where the two meet.
  const offsets=[-N-1,-N,-N+1,-1,0,1,N-1,N,N+1];
  for(const o of cells)for(const k of offsets)if(H[o+k]>.5&&H[o+k]<1.6)H[o+k]=1.6;
  const house=houses(d,o=>!!far&&far[o]<REACH,EDGE,CELL,N);
  for(const o of cells){low[o]=1;const e=far![o],x=o%N*CELL-EDGE,z=Math.floor(o/N)*CELL-EDGE;const h=Math.max(1.6,H[o]),/* A wall across a narrow water, a road and a house keep their ground. The points in the water count too: the ground beside them leans on them. */hold=smooth(2,9,road[o])*(1-(house.get(o)??0))*smooth(-4,4,(hard?.[o]??REACH+4)-e);
    if(wet(x,z)){H[o]=h+(.55-h)*hold;continue}const up=.52+.07*e+.014*e*e;H[o]=h>up?h+(up-h)*hold*(1-smooth(9,REACH,e))*(1-smooth(9,15,h)):h}
  // The old channel in Bishan-Ang Mo Kio Park is a flat flood plain a hand above the stream in it, and lawns climb out of it on both sides.
  for(const a of plain){const k=box(a.poly),R=13;for(let b=Math.max(0,Math.ceil(col(k.z0-R)));b<=Math.min(N-1,col(k.z1+R));b++)for(let g=Math.max(0,Math.ceil(col(k.x0-R)));g<=Math.min(N-1,col(k.x1+R));g++){const x=g*CELL-EDGE,z=b*CELL-EDGE,o=b*N+g;if(H[o]<=0||wet(x,z))continue;let w=REACH;for(const q of stream)w=Math.min(w,off(x,z,q));if(w<=0){H[o]=BED;low[o]=1;continue}
      const e=Math.max(0,Math.min(R,off(x,z,a))),up=(e?.62+.38*Math.min(1,w/9)+.34*e+.03*e*e:BED+.02+.03*w);if(H[o]>up){H[o]+=(up-H[o])*smooth(2,8,road[o])*(1-smooth(8,R,e))*(1-(house.get(o)??0));low[o]=1}}}
  if(plain.length)for(const[X,Z,y]of ENDS)for(let b=Math.max(0,Math.ceil(col(Z-oz-20)));b<=Math.min(N-1,col(Z-oz+20));b++)for(let g=Math.max(0,Math.ceil(col(X-ox-20)));g<=Math.min(N-1,col(X-ox+20));g++){const x=g*CELL-EDGE,z=b*CELL-EDGE,o=b*N+g,up=y-.3*Math.max(0,Math.hypot(x+ox-X,z+oz-Z)-3.2);if(up<=H[o]||plain.some(a=>off(x,z,a)<=0)||stream.some(a=>off(x,z,a)<=1))continue;H[o]=up}
  // At the landings, walk on the same bank that is drawn. Each extra 4 m
  // sample lies halfway along an edge of an 8 m terrain triangle, including
  // the NE-SW diagonal. Ease back to the survey beyond the path junction.
  if(plain.length)for(const line of bishanBridges)for(const [X,Z] of [line[0],line[line.length-1]]){
    const i=col(X-ox),j=col(Z-oz);
    for(let b=Math.max(1,Math.ceil(j-3));b<=Math.min(N-2,j+3);b++)for(let a=Math.max(1,Math.ceil(i-3));a<=Math.min(N-2,i+3);a++){
      const o=b*N+a,d=(a%2)-(b%2)*N;
      if(!d||H[o]<=BED)continue;
      H[o]+=((H[o-d]+H[o+d])/2-H[o])*(1-smooth(1.5,3,Math.hypot(a-i,b-j)))
    }
  }
  return low}
/** The bed of the stream: just above its water, since land under half a metre counts as sea. Nobody sees it, the water covers it. */
const BED=.53;
/** Metres outside an area, less than nought within it. */
function off(x:number,z:number,a:{poly:Pt[];holes?:Pt[][]}){let e=1e9;for(const r of[a.poly,...a.holes??[]])for(let i=0;i<r.length;i++)e=Math.min(e,segDist(x,z,r[i],r[(i+1)%r.length]));return inPoly(x,z,a.poly)&&!a.holes?.some(h=>inPoly(x,z,h))?-e:e}
