import type {Batcher} from '../core/batch';
import {along,dist,inPoly,lerp,offsetLine,segDist} from '../core/geo';
import type {Building,Pt,Road} from '../core/types';
import type {World} from '../core/world';
import type {RawTile} from './format';
import type {Pen,V} from './pen';
import {flight} from './street';

/* The footbridge at King Albert Park station (LTA 90, OpenStreetMap w1303749523), which takes the Coast-to-Coast Trail from Dunearn Road
   over the canal to Bukit Timah Road. LTA's outline takes in both stairs, so it was built as one slab over all of them, and the tile north
   of it laid a second deck that ended in the air above Bukit Timah Road. The south stair is inside the station, which was a solid block.
   The deck and the size of the two ends are LTA's, and the stairs and the station door OpenStreetMap's. Photographs of 2015 show one white
   steel truss without a column between the roads, and the station cast up to the level of the deck. In island metres.
   Judged: the level of the deck, LTA's 8 m of headroom above the higher road; widths, columns, landings and the walls of the hall. The
   mapped south flight is 10.6 m long, too short for the climb, so it starts 6.5 m further into the hall. The escalators, the lifts and the
   way down to the trains are left out. */
const TOP=21.85,SLAB=.5,THIN=.34,ROOF=3.1,RAIL=1.12,WHITE=0xe4e4df,WALL=0xc9c5bb,FINISH={rail:0xa9adaf,nosing:0xd1aa4e};
type At=(a:number,b:number)=>Pt;
/** Metres west along the north end from its east corner, and towards the road. */
const north:At=(a,b)=>[-8046.1-.9427*a-.3336*b,-5660.5-.3336*a+.9427*b];
/** Metres west along the front of the station from its east corner, and into it. */
const south:At=(s,t)=>[-8088.2-.9392*s-.3433*t,-5603.5-.3433*s+.9392*t];
const LONG=30.9,DEEP=11,DOOR=[13.9,17.6];
/** Middle of each stair across its frame, half its width, and where its flights end. The lowest foot north stands on the other tile's
 * ground, past the margin this one can measure. */
const N={b:2.4,W:1.5,ends:[8.5,17.5,24.5,33.5],foot:15.8},S={t:7.85,W:1.2,head:5.74,foot:21.74};
/** The four corners of the deck, from the south-west round to the south-east. */
const DECK=[south(5.74,-1.73),north(6.73,8.85),north(-.17,10.97),south(-1.18,.31)];
const mid=(a:Pt,b:Pt):Pt=>[(a[0]+b[0])/2,(a[1]+b[1])/2];

/** The south tile builds all of it, so no half of the bridge ever stands alone. The north one only leaves out its copies. */
const touches=(i:number,j:number)=>i===-16&&(j===-11||j===-12);
const WAYS=new Set(['w1303749521','w1303749522','w1303749523']),STATION='w503908896';

/** Call before anything is built from the tile. Safe to repeat on a cached tile. */
export function kingAlbertWays(t:RawTile,roads:Road[],buildings:Building[]){
  if(!touches(t.i,t.j))return;
  for(let k=roads.length-1;k>=0;k--)if(WAYS.has(roads[k].id))roads.splice(k,1);
  t.over=t.over?.filter(q=>q.p[0]!==1459||q.p[1]!==-285);
  const station=buildings.find(b=>b.id===STATION);
  // The hall takes the front 11 m. The rest stays as it was.
  if(station?.poly.length===4)station.poly=[local(t.i,t.j)(south(LONG,DEEP)),station.poly[1],station.poly[2],local(t.i,t.j)(south(0,DEEP))]
}
const local=(i:number,j:number)=>([x,z]:Pt):Pt=>[x-i*512,z-j*512];

/** Every floor above the ground, for the planting to keep off. */
const floors:{line:Pt[];ys:number[];W:number}[]=[
  {line:[mid(DECK[0],DECK[3]),mid(DECK[1],DECK[2])],ys:[TOP,TOP],W:3.6},
  {line:[north(0,5),north(N.ends[0],2.4)],ys:[TOP,TOP],W:4.5},
  {line:[north(N.ends[0],N.b),north(N.ends[3],N.b)],ys:[TOP,N.foot],W:N.W}
];
const hall=[south(0,0),south(LONG,0),south(LONG,DEEP),south(0,DEEP)];
/** May a tree stand here? In metres of the tile. */
export function kingAlbertClear(i:number,j:number,u:number,v:number){
  if(!touches(i,j))return true;
  const x=u+i*512,z=v+j*512;
  return !inPoly(x,z,hall)&&!floors.some(({line,W})=>segDist(x,z,line[0],line[1])<W+.8)
}

/** Draws the bridge and the hall on the south tile and makes them solid, and keeps the planting off. `foot` is the ground as drawn. */
export function kingAlbertBridge(i:number,j:number,pen:Pen,b:Batcher,w:World,foot:(x:number,z:number)=>number,
  ground:{code:Uint8Array;walks?:{line:Pt[];ys:number[];W:number}[]},heads:number[]){
  if(!touches(i,j))return;
  const here=local(i,j),p:At=(a,c)=>here(north(a,c)),q:At=(s,t)=>here(south(s,t)),v=([x,z]:Pt,y:number):V=>[x,y,z];
  (ground.walks??=[]).push(...floors.map(f=>({...f,line:f.line.map(here)})));
  if(j!==-11)return;
  const inside=hall.map(here),X=inside.map(c=>c[0]),Z=inside.map(c=>c[1]);
  ground.walks.push({line:[q(0,DEEP/2),q(LONG,DEEP/2)],ys:[foot(...q(0,DEEP/2)),foot(...q(LONG,DEEP/2))],W:DEEP/2});
  for(let z=Math.floor(Math.min(...Z));z<=Math.max(...Z);z++)for(let x=Math.floor(Math.min(...X));x<=Math.max(...X);x++)
    if(inPoly(x+.5,z+.5,inside))ground.code[z*512+x]=5;

  const floor=(s:Pt[],y:number,depth:number,walk=s)=>{b.prism(s,y-depth,y,'concrete',0xb8b3a7);w.addSurface(walk,y,undefined,depth)};
  const roof=(s:Pt[],y=TOP)=>{b.prism(s,y+ROOF,y+ROOF+.14,'metal',WHITE);w.addSurface(s,y+ROOF+.14,undefined,.14)};
  const rail=(line:Pt[],y=TOP)=>{
    for(let k=1;k<line.length;k++){
      const [s,e]=[line[k-1],line[k]],n=Math.max(1,Math.ceil(dist(s,e)/1.5));
      w.addWall(s,e,y-.2,y+RAIL,false);
      pen.use('metal',WHITE);
      for(const h of [RAIL,.86,.6,.34,.1])pen.bar(v(s,y+h),v(e,y+h),h===RAIL?.035:.018,h===RAIL?.035:.018,h===RAIL?5:3);
      for(let m=0;m<=n;m++)pen.pole(lerp(s[0],e[0],m/n),y,lerp(s[1],e[1],m/n),RAIL,.03,.03,4)
    }
  };
  const pier=(c:Pt,top:number,r:number)=>{
    // Part of the north end lies past the margin. Its ground is between 13 and 16 m.
    pen.use('concrete',0xaaa599).pole(c[0],12,c[1],top-12,r,r,12);w.addPost(c[0],c[1],r+.03,12,top)
  };
  /** A flight under a roof that slopes with it. */
  const stairs=(a:Pt,c:Pt,y0:number,y1:number,W:number,rest:boolean,cover:boolean)=>{
    flight(pen,w,foot,a,c,y0,y1,2*W,rest,FINISH);
    if(!cover)return;
    pen.use('metal',WHITE).beam(v(a,y0+ROOF+.14),v(c,y1+ROOF+.14),2*W+.3,.14);
    w.addStrip([a,c],2*W+.3,[y0+ROOF+.14,y1+ROOF+.14],.14);
    for(const o of [.04-W,W-.04]){
      const [s,e]=offsetLine([a,c],o);
      for(const k of [0,1/3,2/3,1])pen.use('metal',WHITE).pole(lerp(s[0],e[0],k),lerp(y0,y1,k),lerp(s[1],e[1],k),ROOF,.05,.05,6)
    }
  };

  // The truss. Its floor runs 30 cm into both ends, so nothing opens at the joints.
  const [sw,nw,ne,se]=DECK.map(here),on=(a:Pt,c:Pt,m:number):Pt=>{const l=dist(a,c);return [a[0]+(a[0]-c[0])/l*m,a[1]+(a[1]-c[1])/l*m]};
  floor([sw,nw,ne,se],TOP,SLAB,[on(sw,nw,.3),on(nw,sw,.3),on(ne,se,.3),on(se,ne,.3)]);roof([sw,nw,ne,se]);
  rail([sw,nw]);rail([se,ne]);
  for(const [a,c] of [[sw,nw],[se,ne]]){
    const n=16,at=(k:number):Pt=>[lerp(a[0],c[0],k/n),lerp(a[1],c[1],k/n)];
    pen.use('metal',WHITE).beam(v(a,TOP+.12),v(c,TOP+.12),.3,.8);pen.beam(v(a,TOP+ROOF),v(c,TOP+ROOF),.3,.36);
    for(let k=0;k<n;k++)pen.beam(v(at(k),TOP+(k&1?ROOF-.1:.1)),v(at(k+1),TOP+(k&1?.1:ROOF-.1)),.2,.26)
  }

  // North end: a landing beside Dunearn Road, and two flights down behind the covered pavement.
  const [e0,e1,e2,e3]=N.ends,lo=N.b-N.W,hi=N.b+N.W,half=lerp(N.foot,TOP,.5);
  const landing=[ne,p(0,.6),p(e0,.6),p(e0,4.2),nw],rest=[p(e1,lo),p(e2,lo),p(e2,hi),p(e1,hi)];
  floor(landing,TOP,SLAB);roof(landing);rail(landing.slice(0,3).concat([p(e0,lo)]));rail([p(e0,hi),p(e0,4.2),nw]);
  stairs(p(e1,N.b),p(e0,N.b),half,TOP,N.W,false,true);
  floor(rest,half,THIN);roof(rest,half);rail([rest[0],rest[1]],half);rail([rest[3],rest[2]],half);
  stairs(p(e3,N.b),p(e2,N.b),N.foot,half,N.W,false,true);
  pier(p(3.4,5),TOP-SLAB,.55);pier(p(7.6,1.4),TOP-SLAB,.3);
  for(const a of [e1+1,e2-1])for(const c of [lo+.3,hi-.3])pier(p(a,c),half-THIN,.2);
  for(const c of [p(.25,.85),p(.1,5),p(8.2,.85),p(8.2,3.95)])pen.use('metal',WHITE).pole(c[0],TOP,c[1],ROOF,.07,.07,6);

  // South end: a hall in the front of the station, from the pavement up to the deck.
  const G=Math.min(...hall.map(c=>foot(...here(c)))),R=TOP+ROOF,upper=[sw,se,q(-1.18,DEEP),q(S.head,DEEP)];
  const wall=(a:Pt,c:Pt,y0:number,y1:number,glass=false)=>{
    w.addWall(a,c,y0,y1);
    pen.use(glass?'glass':'concrete',glass?0x5d7a86:WALL).beam(v(a,y1),v(c,y1),glass?.1:.22,y1-y0);
    if(glass){pen.use('metal',WHITE);for(const s of along([a,c],2.4,.05))pen.pole(s.x,y0,s.z,y1-y0,.07,.07,4)}
  };
  const [d0,d1]=DOOR,door=foot(...q((d0+d1)/2,0))+3;
  floor(upper,TOP,SLAB);
  b.prism([q(LONG,0),q(S.head,0),sw,se,q(-1.18,DEEP),q(LONG,DEEP)],R,R+.3,'concrete',WALL);
  w.addSurface([q(LONG,0),q(S.head,0),sw,se,q(-1.18,DEEP),q(LONG,DEEP)],R+.3,undefined,.3);
  // The front, with the door the map gives. The deck comes in above its east end.
  wall(q(0,0),q(S.head,0),G-1,TOP-SLAB);
  wall(q(S.head,0),q(d0,0),G-1,door);wall(q(d1,0),q(LONG,0),G-1,door);
  wall(q(S.head,0),q(LONG,0),door,R,true);
  // The other three sides.
  wall(q(LONG,0),q(LONG,DEEP),G-1,R);wall(q(LONG,DEEP-.11),q(-1.18,DEEP-.11),G+4,R);wall(q(LONG,DEEP-.11),q(0,DEEP-.11),G-1,G+4);
  wall(q(0,0),q(0,DEEP),G-1,TOP-SLAB);wall(se,q(-1.18,DEEP),TOP-SLAB,R,true);
  rail([sw,q(S.head,S.t-S.W)]);rail([q(S.head,S.t+S.W),q(S.head,DEEP-.2)]);
  const start=q(S.foot,S.t);
  stairs(start,q(S.head,S.t),foot(...start),TOP,S.W,true,false);
  for(const c of [q(5.3,6),q(5.3,10)]){const y=foot(...c);pen.use('concrete',0xaaa599).pole(c[0],y-.4,c[1],TOP-SLAB-y+.4,.25,.25,12);w.addPost(c[0],c[1],.28,y-1,TOP-SLAB)}
  // Paving that follows the ground.
  const nx=15,nz=5,tile=(s:number,t:number):V=>{const c=q(LONG*s/nx,(DEEP-.2)*t/nz);return v(c,foot(...c)+.03)};
  pen.use('tile',0xb9b3a6,false);
  for(let s=0;s<nx;s++)for(let t=0;t<nz;t++)pen.flat(tile(s,t),tile(s+1,t),tile(s+1,t+1),tile(s,t+1));
  for(const s of [2,10,18,26]){const c=q(s,4);heads.push(c[0],R-.3,c[1],1)}
}
