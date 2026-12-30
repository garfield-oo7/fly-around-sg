import {clamp,lerp,smooth} from '../core/geo';
import type {Pt,Road} from '../core/types';

/* Ulu Pandan Park Connector on the west bank of the canal below The Dew, Bukit Batok. The mapped line comes within 30 cm of the mapped
   river, so half of the 2.5 m path was in the water and the walkable middle came and went with the browser's antialiasing.
   LTA's survey has the walk under the shelter at the gate, 5 m from the water, and there are 8 m of bank before the estate wall.
   Judged: the line either side of the shelter, and the grade. */
const PATH='w387148269',GATE='w433053945',CROSSING='w899714915',I=-22,J=-14;
/** The new line in metres of the island, and its height. The two ends are the mapped nodes. */
const LINE:[number,number,number][]=[
  [-11003.02,-6686.59,11.95],[-11015.76,-6711.73,11.55],[-11024.31,-6726.52,10],[-11035.75,-6742.95,7.9],[-11043.35,-6752.32,6.7],
  [-11048.36,-6758.61,5.95],[-11050.97,-6763.11,5.8],[-11054.36,-6769.02,6.05],[-11057.19,-6776.71,6.7],[-11063.82,-6787.91,8],
  [-11068.49,-6795.39,8.8],[-11079.08,-6813.52,9.9],[-11088.24,-6829.02,9.6],[-11096.55,-6842.7,9.4],[-11104.18,-6854.45,10.1],
  [-11120.28,-6877.46,12.4]
];
/** West edge of the river, upstream to downstream. */
const EDGE:Pt[]=[[-10988.6,-6666.4],[-11002.4,-6694.9],[-11015.7,-6717.8],[-11066,-6795.7],[-11111.6,-6872.9]];
const old:Pt[]=[[-11023.4,-6726.8],[-11046.2,-6762.2],[-11060.9,-6786.8],[-11095.3,-6843.4]];
const local=([x,z]:readonly number[]):Pt=>[x-I*512,z-J*512];
const near=(p:Pt,q:Pt)=>Math.abs(p[0]-q[0])<.15&&Math.abs(p[1]-q[1])<.15;

/** Call before anything is built from the tile. Safe to repeat on a cached tile. */
export function batokCanal(i:number,j:number,roads:Road[]){
  if(i!==I||j!==J)return;
  for(const r of roads){
    if(r.id===PATH){
      const a=r.pts.findIndex(p=>near(p,local(old[0]))),b=r.pts.findIndex(p=>near(p,local(old[3])));
      if(a>0&&b===a+3)r.pts.splice(a,4,...LINE.slice(1,-1).map(local))
    }
    // Both side paths still end on the trail.
    if(r.id===GATE||r.id===CROSSING){
      const n=r.pts.length-1,to=LINE[r.id===GATE?2:6];
      if(near(r.pts[n],local(old[r.id===GATE?0:1])))r.pts[n]=local(to)
    }
  }
}

/** Which side of the direction of travel the estate is on. */
const INLAND=-1;
/** The nearest segment of a line, how far along it, how far off, and on which side. */
function beside(x:number,z:number,P:readonly (readonly number[])[]){
  let best=Infinity,seg=0,part=0,side=1;
  for(let k=1;k<P.length;k++){
    const [ax,az]=P[k-1],dx=P[k][0]-ax,dz=P[k][1]-az,t=clamp(((x-ax)*dx+(z-az)*dz)/(dx*dx+dz*dz),0,1),d=Math.hypot(ax+dx*t-x,az+dz*t-z);
    if(d<best){best=d;seg=k-1;part=t;side=dx*(z-az)-dz*(x-ax)>0?1:-1}
  }
  return {d:best,seg,part,side}
}
/** The 30 m survey samples the canal in some places and the bank in others, so the path fell to 2.4 m
 * twice with a 14 m hump between, as steeply as 1 in 2. One even bank, eased into the land behind it. */
export function batokBank(A:Float32Array,ox:number,oz:number,N:number,CELL:number,PAD:number){
  if(ox!==I*512||oz!==J*512)return;
  const last=LINE.length-2;
  for(let b=0;b<N;b++)for(let a=0;a<N;a++){
    const x=a*CELL-PAD+ox,z=b*CELL-PAD+oz;
    if(x<-11145||x>-10988||z<-6890||z>-6672)continue;
    const p=beside(x,z,LINE),e=beside(x,z,EDGE);
    // Only this side of midstream.
    if(p.seg===0&&p.part===0||p.seg===last&&p.part===1||p.d>14||e.side*INLAND<0&&e.d>4.6)continue;
    const [q,r]=[LINE[p.seg],LINE[p.seg+1]],long=Math.hypot(r[0]-q[0],r[1]-q[1]),ends=long*Math.min(p.seg===0?p.part:1,p.seg===last?1-p.part:1);
    const w=smooth(0,7,ends)*(e.side*INLAND<0||p.side*INLAND<0?1:1-smooth(2.6,14,p.d)),o=b*N+a;
    A[o]+=(lerp(q[2],r[2],p.part)-A[o])*w
  }
}
