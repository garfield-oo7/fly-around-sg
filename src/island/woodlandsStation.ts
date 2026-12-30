import type {Batcher} from '../core/batch';
import type {Glow} from '../core/glow';
import type {Building,Pt} from '../core/types';
import type {World} from '../core/world';
import {clamp,dist,lerp,smooth} from '../core/geo';
import type {RawTile} from './format';
import {Pen,type V} from './pen';
/* Woodlands station's ground floor (tile -16_-33). The public walkway from Woodlands Temporary Bus Interchange to Causeway Point (w442411687)
 * crosses it and leaves by the south front. LTA has Exit 2 some 30 m further east along that front. The footways from Exit 1 (w721100272) and Exit 3 (w1392732075) meet it in the middle. Photographs of 2024 and
 * the CPF Board's directions of May 2026 show one level hall on columns, open to Causeway Point. The outline came as one closed block, and the
 * 30 m height survey has a hillside through it: 4 m up along the walk and 10 m across it.
 *
 * Positions are [s, o]: metres in from Causeway Point's front along the walk, and metres to its east. */
const FOOT:Pt=[-7760.4,-16749.2],IN:Pt=[-.3774,-.9261];
const place=(s:number,o:number):Pt=>[FOOT[0]+IN[0]*s-IN[1]*o,FOOT[1]+IN[1]*s+IN[0]*o];
const I=-16,J=-33,tile=([s,o]:Pt):Pt=>{const [x,z]=place(s,o);return [x-I*512,z-J*512]};

/** Level from the mall's doors to 24 m in, then 1 in 13 up to the ground as it is before the interchange. The level is judged: between the old ground at the front, 19.7 m, and where the footways meet, 22 m. */
export const HALL=20.7;
const TOP=23.81,END=64.7,RISE=1/13,START=END-(TOP-HALL)/RISE;
/** Where the three footways meet. */
const CROSS=32.5,MEET=HALL+(CROSS-START)*RISE;
/** Outlines of the hall, its shops, the arms and the walkway up. The width is judged, the west side is the mapped wall. */
const EAST=6,WEST=-6,HALF=3,SOUTH=4,NORTH=35.3,CEILING=24.2,SLAB=.4;

/** Grades the survey's 4 m grid. Ground keeps its height unless it would stand steeper than a set bank over the floor, or fall steeper below it. */
export function woodlandsGrade(H:Float32Array,ox:number,oz:number,N:number,CELL:number,PAD:number){
  if(ox+512+PAD<-7840||ox-PAD>-7700||oz+512+PAD<-16840||oz-PAD>-16710)return;
  for(let b=0;b<N;b++)for(let a=0;a<N;a++){
    const x=ox+a*CELL-PAD-FOOT[0],z=oz+b*CELL-PAD-FOOT[1],s=x*IN[0]+z*IN[1],o=z*IN[0]-x*IN[1];
    if(s<-20||s>END+4||o<-46||o>48)continue;
    const k=b*N+a,was=H[k];let h=was;
    // A grid point 5.7 m outside the floor still bends its edge.
    const hall=1-smooth(START,30,s),wide=s<SOUTH?[-8.5,13]:[lerp(-HALF-4,WEST-5.7,hall),lerp(HALF+4,EAST+5.7,hall)];
    const over=Math.max(o-wide[1],0),under=Math.max(wide[0]-o,0),off=Math.max(over,under);
    // Gentle along the lane between the station and the mall, steep where the station covers it.
    const inside=smooth(3,9,s),floor=HALL+Math.max(0,s-START)*RISE;
    // First the two arms: 1 in 10 up to Exit 3, and level with the mapped ground at the west wall.
    const beside=Math.max(0,Math.abs(s-CROSS+.026*o)-6);
    if(o>0)h=Math.min(h,MEET+.1*Math.max(0,o-4)+.3*beside);
    else if(o>-20)h=Math.max(h,MEET+.08*Math.min(0,o+4)-.5*beside);
    h=clamp(h,floor-off*lerp(.18,.7,smooth(10,30,s)),floor+off*lerp(.145,.4,inside));
    H[k]=h+(was-h)*smooth(END,END+4,s)
  }
}

const STATION='w545095348';
/** The south front, facing Causeway Point, and the west corner of the arm to Exit 1. In metres of the tile. */
const FRONT:[Pt,Pt]=[[416.2,148.5],[498.5,117.1]],CORNER:Pt=[405.9,120.4];
/** From the corner by Exit 1 round the walkway up and the arm to Exit 3, as far as the ground stands above the roof and its kerb, and back to the front. */
const OPEN:Pt[]=([[35,-HALF],[57,-HALF],[57,HALF],[35.4,HALF],[35,23],[29,23],[29.4,EAST],[3.75,EAST]] as Pt[]).map(tile);
/** The roof stays at the height it had, 22.42 m, with a kerb of 60 cm. The block now stands on its west end, at 18.96 m. */
const HEIGHT=3.46,KERB=23.02;
/** LTA's kind of covered walk over the way up. */
const ROOF=([[35.5,2.85],[35.5,-2.85],[56.1,-2.85],[56.1,2.85]] as Pt[]).map(tile).flat().map(v=>Math.round(v*10));
// Once the station outline opens, its apron no longer covers this floor.
// Pave the hall and covered ramp on the terrain so the incline stays flush.
const PAVING=([[3,-15.4],[3,EAST+.3],[29,EAST+.3],[29,23],[35,23],[35.5,HALF],
  [57,HALF],[57,-HALF],[35.5,-HALF],[35.5,-14.2]] as Pt[]).map(tile).flat().map(v=>Math.round(v*10));

export function woodlandsStation(t:RawTile,buildings:Building[]){
  if(t.i!==I||t.j!==J)return;
  const b=buildings.find(b=>b.id===STATION),p=b?.poly,k=p?.findIndex(q=>dist(q,FRONT[0])<.15)??-1;
  // Only the outline that was measured. A new survey stays closed until it is checked.
  if(!b||!p||p.length!==30||k<1||dist(p[(k+1)%30],FRONT[1])>.15||dist(p[k-1],CORNER)>.15)return;
  p.splice(k,1,...OPEN);
  b.h=HEIGHT;
  if(!t.a?.some(a=>a.id==='woodlands-hall'))(t.a??=[]).push({id:'woodlands-hall',k:'plaza',p:PAVING});
  if(!t.link?.some(r=>r.length===ROOF.length&&ROOF.every((v,n)=>v===r[n])))t.link=[...t.link??[],ROOF]
}

/** The shops on the west side of the hall. They close the corner that the opening takes from the station. */
const SHOPS:Pt[]=[[4.1,-14.9],[SOUTH,WEST],[29.7,WEST],[30.2,-13.95]];
const COLUMNS=[7,13,19,25];

/** Builds the hall: shops, columns, a flat ceiling with lights, and the glass above the station's roof. */
export function woodlandsHall(i:number,j:number,buildings:Building[],b:Batcher,w:Pick<World,'addWall'|'addPoly'|'addPost'>,y:(x:number,z:number)=>number,glow:Glow){
  if(i!==I||j!==J||!buildings.find(b=>b.id===STATION)?.poly.some(q=>dist(q,OPEN[0])<.01))return;
  const pen=new Pen(),at=(s:number,o:number,h:number):V=>{const [x,z]=tile([s,o]);return [x,h,z]},turn=Math.atan2(IN[0],-IN[1]);
  /** An upright panel from `a` to `c`, seen with `a` on the left. `d` brings it forward. */
  const panel=(a:Pt,c:Pt,lo:number,hi:number,d=0)=>{
    const l=dist(a,c),n=[(a[1]-c[1])/l*d,(c[0]-a[0])/l*d],P=(p:Pt,h:number)=>at(p[0]+n[0],p[1]+n[1],h);
    pen.quad(P(a,lo),P(c,lo),P(c,hi),P(a,hi))
  };
  const mix=(a:Pt,c:Pt,t:number):Pt=>[lerp(a[0],c[0],t),lerp(a[1],c[1],t)];
  /** A row of shopfronts: a dark plinth, glass between posts, and a lit board over each. */
  const boards=[0xb3392f,0xe9e4d6,0x2f6b56,0xd79a2b,0x31557f];
  const shops=(a:Pt,c:Pt,seed:number)=>{
    const l=dist(a,c),n=Math.max(1,Math.round(l/5.1));
    pen.use('concrete',0xd8d6cf);panel(a,c,HALL-2.8,CEILING);
    for(let k=0;k<n;k++){
      const p=mix(a,c,k/n+.2/l),q=mix(a,c,(k+1)/n-.2/l),lo=Math.max(y(...tile(p)),y(...tile(q)));
      pen.use('metal',0x3c3e40,false);panel(p,q,lo-.3,lo+.14,.05);
      pen.use('glass',0x6d838b,false);panel(p,q,lo+.14,lo+2.35,.04);
      pen.use('backlit',boards[(k+seed)%boards.length],false);panel(p,q,HALL+2.5,HALL+3.1,.09);
      pen.use('metal',0x4a4d4f,false);
      for(let m=0;m<=3;m++){const u=mix(p,q,m/3);panel(mix(u,p,.03),mix(u,q,.03),lo+.1,lo+2.4,.08)}
      panel(p,q,lo+2.35,lo+2.45,.08)
    }
  };
  const [sw,se,ne,nw]=SHOPS;
  shops(sw,se,3);shops(se,ne,0);shops(ne,nw,2);
  // The outside wall runs down to the ground beside the lane.
  pen.use('concrete',0xb9b6ac);panel(nw,sw,HALL-4,CEILING);
  pen.use('glass',0x6d838b,false);
  for(let k=0;k<5;k++)panel(mix(nw,sw,(k+.18)/5),mix(nw,sw,(k+.82)/5),HALL+1.1,HALL+2.6,.03);
  w.addPoly(SHOPS.map(tile),HALL-5,CEILING+SLAB);
  // The east side stands before the station's own wall and carries on up to the ceiling.
  const e0:Pt=[SOUTH,EAST-.2],e1:Pt=[29.4,EAST-.2];
  shops(e1,e0,1);
  pen.use('concrete',0xd8d6cf);
  panel([SOUTH-.02,EAST-.2],[SOUTH-.02,EAST+.3],HALL-.6,CEILING);panel([SOUTH,EAST+.3],[29.4,EAST+.3],HALL,CEILING);panel([29.42,EAST+.3],[29.42,EAST-.2],HALL,CEILING);
  w.addPoly([e0,e1,[29.4,EAST+.3] as Pt,[SOUTH,EAST+.3] as Pt].map(tile),HALL-2,CEILING+SLAB);

  // The kerbs beside both ways up stop feet too. The wall below them is low enough to step over.
  for(let k=1;k<OPEN.length-1;k++)if(k!==2&&k!==5)w.addWall(OPEN[k-1],OPEN[k],HALL-1,KERB,false);

  // One flat roof over the hall and the crossing, 3.5 m above the floor.
  const roof:Pt[]=[[3.2,-15.2],[3.2,EAST+.35],[NORTH,EAST+.35],[NORTH,-14.1]],R=(k:number,h:number)=>at(...roof[k],h);
  pen.use('concrete',0xa9a79f).flat(R(0,CEILING+SLAB),R(1,CEILING+SLAB),R(2,CEILING+SLAB),R(3,CEILING+SLAB));
  pen.use('soffit',0xc9c8c2,false).quad(R(0,CEILING),R(3,CEILING),R(2,CEILING),R(1,CEILING));
  pen.use('metal',0xc4c6c4);
  for(let k=0;k<4;k++)panel(roof[k],roof[(k+1)%4],CEILING-.12,CEILING+SLAB+.12);
  // A dark sign band over the way out, without lettering.
  pen.use('metal',0x22302d,false);panel([3.2,-4.4],[3.2,4.4],CEILING-.62,CEILING+.2,.06);panel([3.2,4.4],[3.2,-4.4],CEILING-.62,CEILING+.2,.06);
  // Glass closes the gap between the station's kerb and this roof, north of the crossing.
  for(const [a,c] of [[[34.45,-13.5],[35.2,-HALF-.4]],[[35.2,HALF+.4],[35.2,EAST+.3]]] as [Pt,Pt][]){
    pen.use('glass',0x7d9299,false);panel(a,c,KERB,CEILING);panel(c,a,KERB,CEILING);
    const n=Math.ceil(dist(a,c)/2);
    pen.use('metal',0x4a4d4f,false);
    for(let k=0;k<=n;k++){const [s,o]=mix(a,c,k/n);pen.pole(...at(s,o,KERB),CEILING-KERB,.05)}
  }
  for(const s of COLUMNS)for(const o of [-4.2,4.2]){
    const c=at(s,o,0),h=y(c[0],c[2]);
    pen.use('metal',0x505456).pole(c[0],h-.2,c[2],CEILING-h+.2,.28,.28,14);
    pen.use('metal',0x8d9294,false).pole(c[0],h,c[2],.16,.33,.33,14);
    w.addPost(c[0],c[2],.3,h-1,CEILING)
  }
  // Light strips across the ceiling, and dark bands in the floor as in the photographs.
  for(const s of [5.5,10,16,22,28,33])for(const o of s>29?[-11,-6.5,-2,2.5]:[-2.4,2.4]){
    const c=at(s,o,CEILING-.07);
    pen.use('emissive',0xf4f1e4,false).box(c[0],c[1],c[2],1.9,.06,.22,turn,true)
  }
  for(const s of [10,22,33]){const [x,z]=tile([s,0]);glow.add(x,z,7,0xf1ead8,.5)}
  pen.use('concrete',0x56595b,false);
  for(const s of [4.6,8.6,12.6,16.6,20.6])pen.flat(at(s,WEST+.1,HALL+.022),at(s,EAST-.3,HALL+.022),at(s+1.3,EAST-.3,HALL+.022),at(s+1.3,WEST+.1,HALL+.022));
  pen.flush(b)
}
