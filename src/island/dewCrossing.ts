import type {Batcher} from '../core/batch';
import {lerp,lineLength,segDist,smooth} from '../core/geo';
import type {EstateFile} from '../kit/estate';
import type {Pt,Road} from '../core/types';
import type {World} from '../core/world';
import type {Pen,V} from './pen';
import type {RawTile} from './format';
import {flight,reserveStair} from './street';

/* The covered footbridge over the canal below The Dew, Bukit Batok (w899714915), and its steps (w899714913) up to the walk beside East
   Avenue 3. LTA's survey has the walk, its roof and the gap in the roadside railing on one line, 3 m south of the mapped one. The roof
   bends 15.8 m along, where the steps begin. The gate of the estate is behind the shelter and is no part of this.
   Judged: every height (the survey has none), the railings, the slab and the posts. The west end meets the park connector. */
const I=-22,J=-14,CROSSING='w899714915',STEPS='w899714913',ROADSIDE=['w899714911','w899714916'];
/** The middle of the roof's west end, and the way across. `s` runs over the water to the road, `t` upstream. */
const START:Pt=[-11049.2,-6764.1],S:Pt=[.8663,-.4995];
const at=(s:number,t:number):Pt=>[START[0]+s*S[0]-t*S[1]-I*512,START[1]+s*S[1]+t*S[0]-J*512];
const across=(x:number,z:number):Pt=>{const a=x+I*512-START[0],b=z+J*512-START[1];return [a*S[0]+b*S[1],b*S[0]-a*S[1]]};
const DECK=5.86,TOP=8.8,SLAB=.45;
/** The deck, the foot and head of the steps, and the level floor above them. */
const WEST=-.7,FOOT=15.9,HEAD=23.4,EAST=24.5;
const HALF=1.36,RAIL=1.12,POST=1.27,STEEL=0xa3a8a9;
/** Where the mapped ways meet the park connector (batokCanal.ts) and the surveyed roadside walk. */
const CONNECTOR:Pt=[-11050.97-I*512,-6763.11-J*512],WALK:Pt=[-11027.6-I*512,-6777-J*512];
const mine=(i:number,j:number)=>i===I&&j===J;
const near=(p:Pt,q:Pt)=>Math.hypot(p[0]-q[0],p[1]-q[1])<.2;
const floor=(s:number)=>lerp(DECK,TOP,Math.min(1,Math.max(0,(s-FOOT)/(HEAD-FOOT))));
/** The surveyed roof, level over the deck and sloping over the steps, by first corner as shipped. As one ring it was drawn as one slope. */
const ROOF=[2278,3948];
const COVERS=[[0,FOOT],[FOOT,23.8]].map(([a,c])=>[at(a,-1.4),at(a,1.4),at(c,1.4),at(c,-1.4)].flat().map(q=>Math.round(q*10)));
/** What the roof stands over. It keeps clear of the bank at the head of the steps. */
const cover=(s:number)=>floor(s)*1.1-DECK*.1;

let reserved=false;
/** Call after batokCanal, before anything is built from the tile. Safe to repeat on a cached tile. */
export function dewWays(t:RawTile,roads:Road[]){
  const {i,j}=t;
  if(!mine(i,j))return;
  t.link=t.link?.flatMap(q=>q[0]===ROOF[0]&&q[1]===ROOF[1]?COVERS:[q]);
  // The survey's own roof posts stand in the canal and in the mouth of the walk.
  if(!reserved){reserved=true;for(const d of [-.4,.4])reserveStair(i,j,at(-.6,d),at(23.9,d))}
  const old=roads.find(r=>r.id===STEPS)?.pts[0];
  if(!old||near(old,WALK))return;
  const node:Pt=[old[0],old[1]];
  for(const r of roads){
    if(r.id===CROSSING)r.pts=[at(FOOT,0),at(0,0),CONNECTOR];
    if(r.id===STEPS)r.pts=[WALK,at(HEAD,0),at(FOOT,0)];
    // Their common end is on the railing.
    if(ROADSIDE.includes(r.id))r.pts=r.pts.map(p=>near(p,node)?WALK:p)
  }
}
/** The mapped line has a roof of its own beside the surveyed one. */
export function dewCovers(e:EstateFile,i:number,j:number){
  if(!mine(i,j))return;
  e.w=e.w?.filter(q=>{
    if(q.join()!=='12,2364,3942,2178,4058')return true;
    e.cut=(e.cut??0)+lineLength([[q[1]/10,q[2]/10],[q[3]/10,q[4]/10]]);return false
  })
}
/** The floor under each half of the roof, for its height. */
export function dewCover(i:number,j:number,q:number[]){
  if(mine(i,j)&&COVERS.some(c=>c[0]===q[0]&&c[1]===q[1]))return (x:number,z:number)=>cover(across(x,z)[0])
}
/** May a tree stand here? In metres of the tile. */
export const dewClear=(i:number,j:number,x:number,z:number)=>!mine(i,j)||segDist(x,z,at(WEST,0),at(EAST,0))>HALF+.8;

/** The 30 m survey has a point down in the canal, so the far bank fell to 1.8 m and rose 1 in 1 to the road. It meets the deck, rises under
 * the steps and is level across the roadside walk. */
export function dewBank(A:Float32Array,ox:number,oz:number,N:number,CELL:number,PAD:number){
  if(ox!==I*512||oz!==J*512)return;
  for(let b=0;b<N;b++)for(let a=0;a<N;a++){
    const [s,t]=across(a*CELL-PAD,b*CELL-PAD);
    // From midstream to the kerb.
    if(s<7.7||s>29.5||Math.abs(t)>16)continue;
    const w=(1-smooth(4,16,Math.abs(t)))*(1-smooth(26.8,29.5,s)),o=b*N+a;
    A[o]+=(lerp(DECK-.35,TOP+.03,Math.min(1,Math.max(0,(s-16.9)/7)))-A[o])*w
  }
}

/** For the coping of the quays and the planting. */
export const dewDeck=(i:number,j:number):{line:Pt[];ys:number[];W:number}[]=>mine(i,j)?[{line:[at(WEST,0),at(FOOT,0)],ys:[DECK,DECK],W:HALF}]:[];

/** Draws the crossing and makes it solid. The roof is the survey's (street.ts). Returns what the planting has to keep off. */
export function dewCrossing(i:number,j:number,pen:Pen,b:Batcher,w:World,foot:(x:number,z:number)=>number,heads:number[]){
  if(!mine(i,j))return [];
  const v=(s:number,t:number,y:number):V=>{const [x,z]=at(s,t);return [x,y,z]},h=Math.atan2(S[0],-S[1]);
  const slab=(a:number,c:number,y:number)=>{
    const p=[at(a,-HALF),at(c,-HALF),at(c,HALF),at(a,HALF)];
    b.prism(p,y-SLAB,y,'concrete',0xb9b5aa);w.addSurface(p,y,undefined,SLAB)
  };
  slab(WEST,FOOT,DECK);slab(HEAD,EAST,TOP);
  flight(pen,w,foot,at(FOOT,0),at(HEAD,0),DECK,TOP,2*RAIL+.08,true,{rail:STEEL,nosing:0xc9b67c});
  for(const k of [-1,1]){
    // Beams along the span, a kerb, and a railing from bank to bank.
    pen.use('concrete',0xa9a59a).beam(v(1,k*.95,DECK-SLAB+.02),v(14.8,k*.95,DECK-SLAB+.02),.4,.42);
    const from=1.7,n=Math.round((FOOT-from)/1.42),r=k*RAIL;
    pen.use('concrete',0xb0aca1).beam(v(from,r,DECK+.09),v(FOOT,r,DECK+.09),.12,.1);
    w.addWall(at(from,r),at(FOOT,r),DECK-.3,DECK+1.1,false);
    pen.use('metal',STEEL).bar(v(from,r,DECK+1.1),v(FOOT,r,DECK+1.1),.032,.032,6);
    pen.bar(v(from,r,DECK+.2),v(FOOT,r,DECK+.2),.016,.016,4);
    for(let q=0;q<=n;q++){const s=lerp(from,FOOT,q/n);pen.bar(v(s,r,DECK+.08),v(s,r,DECK+1.1),.024,.024,4)}
    for(let s=from+.14;s<FOOT;s+=.142)pen.bar(v(s,r,DECK+.2),v(s,r,DECK+1.09),.008,.008,3)
  }
  // Posts on the edge of the slab, and beside the steps on the bank.
  for(const s of [.4,3.5,6.6,9.7,12.8,15.6,19.6,23.6]){
    const y=cover(s)+2.73;
    for(const k of [-1,1]){
      const [x,z]=at(s,k*POST),low=s>FOOT&&s<HEAD?foot(x,z)-.2:floor(s);
      pen.use('metal',0xb9bdbd).pole(x,low,z,y-low,.06,.06,8);pen.box(x,floor(s),z,.17,.03,.17,h);
      w.addPost(x,z,.07,low-.5,y)
    }
    pen.use('metal',0xa3a8a9).beam(v(s,-POST,y),v(s,POST,y),.09,.12)
  }
  for(const s of [2,8.2,14.2,21.6]){
    const [x,z]=at(s,0),y=cover(s)+2.63;
    pen.use('emissive',0xfff1d6,false).box(x,y,z,.12,.05,1.2,h,true);heads.push(x,y,z,0)
  }
  return [...dewDeck(i,j),{line:[at(FOOT,0),at(HEAD,0),at(EAST,0)],ys:[DECK,TOP,TOP],W:HALF}]
}
