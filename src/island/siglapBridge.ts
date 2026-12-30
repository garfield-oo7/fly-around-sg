import type {Batcher} from '../core/batch';
import {along,dist,lerp,lineLength,segDist} from '../core/geo';
import type {Pt,Road} from '../core/types';
import type {World} from '../core/world';
import type {EstateFile} from '../kit/estate';
import {ring,type RawTile} from './format';
import type {Pen,V} from './pen';
import {flight} from './street';

/* The footbridge of the Siglap Park Connector over the East Coast Parkway and its service road (tiles 13_-5 and 13_-4).
   LTA's outline covers the deck, a ramp that turns twice on each side, and four stairs. Drawn as one level floor, it hung 6 m over the feet
   of both ramps.
   Every line here is LTA's, which the aerial photograph and the photographs of 1 December 2024 (Wikimedia Commons, "To East Coast
   Park(Singapore) overpass") agree with. OpenStreetMap has the south ramp in the same place, but turns the north one west instead of east.
   Judged: all heights, the rests on the ramps, where each flight starts, and the piers. The deck keeps the level it had, 5.8 m clear of the
   expressway, and both ramps then come to 1 in 12, which is what such ramps are built to. */
const TOP=8.8,DEEP=.45,HALF=1.2,RAIL=1.1,REST=1.2,EAVE=2.55,CROWN=.42,BROAD=1.55,STAIR=2,HEAD=2.3;
const STEEL=0x9da3a4,CONC=0xaaa79d,FLOOR=0x9d9a91,ROOF=0xb9bdbc,FINISH={rail:STEEL,nosing:0xc9a94e};
const I=13,OWNER=-5,SPAN='w41843054',SOUTH_RAMP='w41843055',NORTH_RAMP='w897364615';
/** Metres south along the deck from the middle of its north corner, and east of it. Both ramps and all stairs are square to it. */
const at=(a:number,b:number):Pt=>[6970.79+.2663*a+.9639*b,-2107.45+.9639*a-.2663*b];
const locate=(x:number,z:number):Pt=>[(x-6970.79)*.2663+(z+2107.45)*.9639,(x-6970.79)*.9639-(z+2107.45)*.2663];
/** The ground of the south side, as the next tile has it. This tile cannot measure it. scripts/check/siglap-bridge.ts compares the two. */
const SOUTH={ramp:2.5,stair:2.5,corner:1.61,pier:1.3};

/** A straight piece of a ramp, from `p` at height `y` to `q` at height `h`. */
interface Piece{p:Pt;q:Pt;y:number;h:number}
interface Ramp{legs:[Pt,Pt,number][];foot:number}
/** Each leg runs between the edges of its corners and has so many rests. The slope is the same all the way down. */
function pieces({legs,foot}:Ramp){
  const drop=(TOP-foot)/legs.reduce((l,[p,q,n])=>l+dist(p,q)-n*REST,0),out:Piece[][]=[];
  let y=TOP;
  for(const [p,q,n] of legs){
    const l=dist(p,q),run=(l-n*REST)/(n+1),leg:Piece[]=[],on=(d:number):Pt=>[lerp(p[0],q[0],d/l),lerp(p[1],q[1],d/l)];
    let d=0;
    for(let k=0;k<=n;k++){
      leg.push({p:on(d),q:on(d+run),y,h:y-=run*drop});d+=run;
      if(k<n){leg.push({p:on(d),q:on(d+REST),y,h:y});d+=REST}
    }
    out.push(leg)
  }
  return out
}
const NORTH_LEGS:Ramp['legs']=[[[-.1,1.2],[-.1,29.2],1],[[-1.3,30.4],[-9.2,30.4],0],[[-10.4,29.2],[-10.4,-13.9],2]];
const SOUTH_LEGS:Ramp['legs']=[[[76.6,1.2],[76.6,29.7],1],[[77.8,30.9],[85.65,30.9],0],[[86.85,29.7],[86.85,-12.1],2]];
/** Middle lines of the four stairs, from the ground up, and half their width. Only the north-east one has no turn. */
const STAIRS:Pt[][]=[
  [[-2.6,.2],[-2.6,-8.2],[-.4,-8.2],[-.4,-1.2]],
  [[-12.85,21.9],[-12.85,29.2]],
  [[75.85,-3.2],[75.85,-9.2],[73.95,-9.2],[73.95,-1.2]],
  [[71.8,30.1],[71.8,25.7],[74.15,25.7],[74.15,29.7]]
];
/** Everything with a floor, as lines and half widths, for trees and planting to keep off. */
const FLOORS:[Pt[],number][]=[[[[-1.3,0],[77.8,0]],HALF],...[NORTH_LEGS,SOUTH_LEGS].map(([a,b,c]):[Pt[],number]=>
  [[a[0],[a[1][0],b[0][1]],[c[0][0],b[1][1]],c[1]],HALF]),...STAIRS.map((s):[Pt[],number]=>[s,STAIR/2])];

const touches=(i:number,j:number)=>i===I&&(j===OWNER||j===OWNER+1);
const local=(j:number)=>([x,z]:Pt):Pt=>[x-I*512,z-j*512];

/** Call before anything is built from the tile. Safe to repeat on a cached tile. */
export function siglapWays(t:RawTile,roads:Road[]){
  if(!touches(t.i,t.j))return;
  t.over=t.over?.filter(q=>q.p[0]!==3345||q.p[1]!==5278);
  for(let k=roads.length-1;k>=0;k--)if(roads[k].id===SPAN)roads.splice(k,1);
  const to=local(t.j),p=(a:number,b:number)=>to(at(a,b));
  // The survey lists both ramps as paths on the ground, and the lamps along paths follow the raw list. A corridor is never painted.
  for(const r of t.r??[])if(r.id===SOUTH_RAMP||r.id===NORTH_RAMP)r.br=1;
  for(const r of roads)if(r.id===SOUTH_RAMP||r.id===NORTH_RAMP){
    r.cls='corridor';r.bridge=false;r.pts=FLOORS[r.id===NORTH_RAMP?1:2][0].map(q=>p(...q))
  }
  const link=(like:string,name:string,pts:Pt[],cls='footway')=>{const r=roads.find(q=>q.id===like);if(r)roads.push({...r,cls,id:like+name,pts})};
  // No lamp of the paths stands below a stair.
  STAIRS.forEach((s,k)=>link(SOUTH_RAMP,'-stair'+k,s.map(q=>p(...q)),'corridor'));
  const west=roads.find(r=>r.id==='w181453963'),under=roads.find(r=>r.id==='w131891600'),park=roads.find(r=>r.id==='w897364616');
  if(west&&t.j===OWNER){
    // Down the middle of the covered way instead of along its posts. It passes the foot of the stair and the foot of the ramp.
    west.pts=[west.pts[0],p(-6.6,17.9),p(-5.1,1.9),p(-5.1,-14.6),p(-8,-16.9),p(-10,-20.3),p(-12.2,-23.2),p(-14.5,-26),p(-17.7,-32.3),p(-19.05,-35.7),...west.pts.slice(2)];
    link(west.id,'-ramp',[p(-8.6,-17.9),p(-10.4,-15.5),p(-10.4,-13.8)]);
    link(west.id,'-stair',[p(-5.1,1.9),p(-2.6,1.8),p(-2.6,.2)]);
    link(west.id,'-corner',[p(-14,18),p(-12.85,19.6),p(-12.85,21.9)])
  }
  // From the canal this path went on to where the map has the ramp. It ends at the path below.
  if(under?.pts.length===3)under.pts[2]=p(-6.6,27.4);
  if(park){
    park.pts=[p(86.85,-12.1),p(87,-14.2),...park.pts];
    link(park.id,'-stair',[p(75.85,-3.2),p(76.3,-2.5),p(78,-2.9),p(78,-14.2),p(87,-14.2)])
  }
  link('w896403303','-corner',[p(71.8,30.1),p(71.7,31.2),p(69,31.2)])
}
/** The estate layer roofs the mapped ramps at ground level. All other shelter posts of the tile stay where they are, because `cut` stands in
 * for the length left out. */
export function siglapCovers(e:EstateFile,i:number,j:number){
  if(!touches(i,j))return;
  const drop=new Set(['12,3135,4573,2936,4633,2921,4579,3041,4543','12,3418,4488,3178,4560','12,3456,242,3273,294']);
  const long=()=>(e.w??[]).reduce((l,q)=>l+lineLength(ring(q.slice(1))),0),was=long();
  e.w=e.w?.filter(q=>!drop.has(q.join()));
  e.cut=(e.cut??0)+was-long()
}
/** May a tree stand here? In metres of the tile. */
export function siglapClear(i:number,j:number,u:number,v:number){
  if(!touches(i,j))return true;
  const [a,b]=locate(u+i*512,v+j*512);
  return !FLOORS.some(([l,w])=>l.some((q,k)=>k>0&&segDist(a,b,l[k-1],q)<w+.8))
}

/** Draws the bridge and makes it solid, all of it from the tile north of the seam, so that no half ever stands alone. Returns what the
 * planting has to keep off. `foot` is the ground as drawn. */
export function siglapBridge(i:number,j:number,pen:Pen,b:Batcher,w:World,foot:(x:number,z:number)=>number,shrubs:number[],heads:number[]):{line:Pt[];ys:number[];W:number}[]{
  if(!touches(i,j))return [];
  const to=local(j),p=(q:Pt)=>to(at(...q)),walks=FLOORS.map(([l,W])=>({line:l.map(p),ys:l.map(()=>TOP),W}));
  if(j!==OWNER)return walks;
  const v=(q:Pt,y:number):V=>{const [x,z]=p(q);return[x,y,z]};
  const box=(a0:number,a1:number,b0:number,b1:number):Pt[]=>[[a0,b0],[a1,b0],[a1,b1],[a0,b1]];
  const north=(q:Pt)=>foot(...p(q));

  /** A railing with close uprights, through points in the frame. It holds people in. */
  const rail=(q:Pt[],y0:number,y1=y0)=>{
    for(let k=1;k<q.length;k++){
      const [s,e]=[q[k-1],q[k]],l=dist(s,e),up=(d:number,o:number):V=>v([lerp(s[0],e[0],d/l),lerp(s[1],e[1],d/l)],lerp(y0,y1,d/l)+o);
      w.addWall(p(s),p(e),Math.min(y0,y1)-.3,Math.max(y0,y1)+RAIL,false);
      pen.use('metal',STEEL);
      for(const [o,r] of [[RAIL,.032],[.78,.018],[.12,.018]])pen.bar(up(0,o),up(l,o),r,r,o===RAIL?6:4);
      for(let d=0,n=Math.max(1,Math.round(l/1.8));d<=n;d++)pen.bar(up(d*l/n,0),up(d*l/n,RAIL),.024,.024,4);
      pen.use('metal',STEEL,false);
      for(const {d} of along([s,e],.2,.1))pen.bar(up(d,.12),up(d,.78),.009,.009,3)
    }
  };
  /** A slab along the frame, with its sides and its underside. */
  const slab=({p:s,q:e,y,h}:Piece)=>{
    const l=dist(s,e),n:Pt=[-(e[1]-s[1])/l,(e[0]-s[0])/l],o=(q:Pt,d:number):Pt=>[q[0]+n[0]*d,q[1]+n[1]*d];
    const [A,B,C,D]=[v(o(s,HALF),y),v(o(s,-HALF),y),v(o(e,-HALF),h),v(o(e,HALF),h)],low=([x,t,z]:V):V=>[x,t-DEEP,z];
    pen.use('granite',FLOOR,false).flat(A,B,C,D);
    pen.use('concrete',CONC).quad(low(A),low(D),low(C),low(B)).quad(A,D,low(D),low(A)).quad(low(B),low(C),C,B);
    w.addStrip([p(s),p(e)],2*HALF,[y,h],DEEP)
  };
  /** Rails, posts, lights and the curved roof over one leg. */
  const cover=(leg:Piece[])=>{
    const s=leg[0].p,e=leg[leg.length-1].q,l=dist(s,e),n:Pt=[-(e[1]-s[1])/l,(e[0]-s[0])/l],o=(q:Pt,d:number):Pt=>[q[0]+n[0]*d,q[1]+n[1]*d];
    const RIB=[-1,-.55,0,.55,1].map((f):[number,number]=>[f*BROAD,EAVE+CROWN*(1-f*f)]);
    for(const {p:a,q:c,y,h} of leg){
      for(let k=1;k<RIB.length;k++){
        const [[d0,h0],[d1,h1]]=[RIB[k-1],RIB[k]],A=v(o(a,d0),y+h0+.05),B=v(o(a,d1),y+h1+.05),C=v(o(c,d1),h+h1+.05),D=v(o(c,d0),h+h0+.05);
        const low=([x,t,z]:V):V=>[x,t-.05,z];
        pen.use('metal',ROOF).flat(A,B,C,D);
        // The same corners the other way round face down.
        const [P,Q,R,S]=[A,B,C,D].map(low),turned=(R[2]-P[2])*(S[0]-Q[0])-(R[0]-P[0])*(S[2]-Q[2])>=0;
        pen.use('metal',0xd8dad6,false);turned?pen.quad(S,R,Q,P):pen.quad(P,Q,R,S)
      }
      for(const d of [-BROAD,BROAD])pen.use('metal',STEEL).beam(v(o(a,d),y+EAVE+.08),v(o(c,d),h+EAVE+.08),.09,.16);
      w.addStrip([p(a),p(c)],2*BROAD,[y+EAVE+CROWN,h+EAVE+CROWN],CROWN);
      for(const d of [-1,1])rail([o(a,d*(HALF-.08)),o(c,d*(HALF-.08))],y,h)
    }
    const level=(d:number)=>{for(const {p:a,q:c,y,h} of leg){const m=dist(a,c);if(d<=m)return lerp(y,h,d/m);d-=m}return leg[leg.length-1].h};
    const count=Math.max(1,Math.round((l-.6)/3.6));
    for(let k=0;k<=count;k++){
      const d=.3+(l-.6)*k/count,q:Pt=[lerp(s[0],e[0],d/l),lerp(s[1],e[1],d/l)],y=level(d);
      pen.use('metal',STEEL);
      for(const m of [-1,1])pen.pole(...v(o(q,m*(HALF-.02)),y-.3),EAVE+.32,.055,.055,6);
      for(let r=1;r<RIB.length;r++)pen.bar(v(o(q,RIB[r-1][0]),y+RIB[r-1][1]-.05),v(o(q,RIB[r][0]),y+RIB[r][1]-.05),.045,.045,4);
      if(k%2||k===count)continue;
      const c=v([lerp(s[0],e[0],(d+1.8)/l),lerp(s[1],e[1],(d+1.8)/l)],level(d+1.8)+EAVE+CROWN-.1),[x,z]=p(e),[X,Z]=p(s);
      pen.use('emissive',0xf6f1e4,false).box(...c,.1,.06,1.1,Math.atan2(x-X,Z-z),true);
      if(k%4===0)heads.push(...c,0)
    }
  };
  /** A level corner, or a corner with the landing of a stair beside it: its floor and its raised lid. */
  const corner=(q:Pt[],y:number,lid=q)=>{
    const f=q.map(p),r=lid.map(p);
    b.prism(f,y-DEEP,y,'concrete',FLOOR);w.addSurface(f,y,undefined,DEEP);
    b.prism(r,y+EAVE+CROWN+.06,y+EAVE+CROWN+.16,'metal',ROOF);w.addSurface(r,y+EAVE+CROWN+.16,undefined,.1);
    const m:Pt=[(lid[0][0]+lid[2][0])/2,(lid[0][1]+lid[2][1])/2],h=y+EAVE+CROWN+.06;
    pen.use('metal',STEEL);
    for(const c of q){
      const e:Pt=[c[0]+Math.sign(m[0]-c[0])*.05,c[1]+Math.sign(m[1]-c[1])*.05];
      pen.pole(...v(e,y-.3),EAVE+CROWN+.36,.06,.06,6);pen.beam(v(e,h),v(m,h),.08,.1)
    }
  };
  const pier=(q:Pt,top:number,ground=north(q),r=.32)=>{
    const [x,z]=p(q);
    if(top-ground<.6)return;
    pen.use('concrete',CONC).pole(x,ground-.4,z,top-ground+.4,r,r,10);
    pen.beam(v([q[0],q[1]-.9],top),v([q[0],q[1]+.9],top),.6,.35);
    w.addPost(x,z,r+.03,ground-1,top)
  };
  /** One flight under its own roof. */
  const stair=(a:Pt,c:Pt,y:number,h:number)=>{
    flight(pen,w,foot,p(a),p(c),y,h,STAIR-.1,false,FINISH);
    pen.use('metal',ROOF).beam(v(a,y+HEAD+.1),v(c,h+HEAD+.1),STAIR,.1);
    w.addStrip([p(a),p(c)],STAIR,[y+HEAD+.1,h+HEAD+.1],.1);
    for(const f of [.04,.5,.96])for(const o of [-1,1]){
      const s=Math.sign(c[1]-a[1]);
      pen.use('metal',STEEL).pole(...v([a[0]+o*s*(STAIR/2-.06),lerp(a[1],c[1],f)],lerp(y,h,f)),HEAD,.045,.045,6)
    }
  };
  /** Two flights beside each other, with a landing at the turn. `end` is its far edge. */
  const fold=([a,c,d,e]:Pt[],low:number,high:number,end:number,ground:number)=>{
    const m=(low+high)/2,a0=Math.min(a[0],d[0])-STAIR/2,a1=Math.max(a[0],d[0])+STAIR/2,q=box(a0,a1,Math.min(c[1],end),Math.max(c[1],end)),f=q.map(p);
    stair(a,c,low,m);stair(d,e,m,high);
    b.prism(f,m-.34,m,'concrete',FLOOR);w.addSurface(f,m,undefined,.34);
    b.prism(f,m+HEAD+.12,m+HEAD+.22,'metal',ROOF);w.addSurface(f,m+HEAD+.22,undefined,.1);
    const s=Math.sign(end-c[1]),x=end-.08*s,[g,h]=[Math.min(a[0],d[0])+STAIR/2-.05,Math.max(a[0],d[0])-STAIR/2+.05];
    if(h>g+.05)rail([[g,c[1]],[h,c[1]]],m);
    rail([[a0+.08,c[1]],[a0+.08,x],[a1-.08,x],[a1-.08,c[1]]],m);
    for(const k of [a0+.5,a1-.5]){pier([k,end-s*.45],m-.34,ground,.2);pen.use('metal',STEEL).pole(...v([k,x],m),HEAD+.12,.045,.045,6)}
  };

  const deck:Piece={p:[1.1,0],q:[75.4,0],y:TOP,h:TOP};
  slab(deck);
  // The west rail stops short for the head of the south stair.
  cover([{...deck,q:[72.95,0]}]);
  rail([[72.95,HALF-.08],[75.4,HALF-.08]],TOP);
  corner(box(-1.3,1.1,-HALF,HALF),TOP,box(-1.6,1.4,-1.55,1.55));
  corner(box(75.4,77.8,-HALF,HALF),TOP,box(72.9,78.1,-1.55,1.55));
  rail([[-1.22,-HALF],[-1.22,HALF]],TOP);rail([[.65,-HALF+.08],[1.1,-HALF+.08]],TOP);
  rail([[74.95,-HALF+.08],[77.72,-HALF+.08],[77.72,HALF]],TOP);
  // Troughs of bougainvillea along both sides of the span.
  for(const o of [-1,1]){
    pen.use('concrete',0xb9b5aa).beam(v([3,o*(HALF+.24)],TOP+.12),v([72,o*(HALF+.24)],TOP+.12),.46,.5);
    for(let a=3.6,n=0;a<71.6;a+=1.05,n++){const f=Math.abs(Math.sin(n*12.9898+o*78.233)*43758.5453)%1;shrubs.push(...v([a,o*(HALF+.26)],TOP+.08),.5+.22*f,1,f)}
  }

  const ends=(ramp:Piece[][])=>ramp.map(l=>l[l.length-1].h),N=pieces({legs:NORTH_LEGS,foot:north([-10.4,-13.9])+.02}),S=pieces({legs:SOUTH_LEGS,foot:SOUTH.ramp+.02});
  for(const ramp of [N,S]){
    for(const leg of ramp){leg.forEach(slab);cover(leg)}
    // Warning stripes across the bottom, as in the photographs.
    const {p:s,q:e,y,h}=ramp[2][ramp[2].length-1],l=dist(s,e);
    pen.use('concrete',0xc6a548,false);
    for(let k=0;k<4;k++){const on=(d:number,o:number)=>v([e[0]+o,lerp(e[1],s[1],d/l)],lerp(h,y,d/l)+.024),d=.2+.3*k;pen.flat(on(d,-1),on(d,1),on(d+.14,1),on(d+.14,-1))}
  }
  // The corners of the ramps. The second one in the north and the first in the south have the landing of a stair beside them.
  const [n1,n2]=ends(N),[s1,s2]=ends(S);
  corner(box(-1.3,1.1,29.2,31.6),n1,box(-1.6,1.4,28.9,31.9));
  rail([[1.02,29.2],[1.02,31.52],[-1.3,31.52]],n1);
  corner(box(-14,-9.2,29.2,31.6),n2,box(-14.3,-8.9,28.9,31.9));
  rail([[-9.2,31.52],[-13.92,31.52],[-13.92,29.2]],n2);
  corner(box(73,77.8,29.7,32.1),s1,box(72.7,78.1,29.4,32.4));
  rail([[73.08,29.7],[73.08,32.02],[77.8,32.02]],s1);
  corner(box(85.65,88.05,29.7,32.1),s2,box(85.35,88.35,29.4,32.4));
  rail([[85.65,32.02],[87.97,32.02],[87.97,29.7]],s2);

  const [NW,NE,SW,SE]=STAIRS;
  fold(NW,north(NW[0])+.02,TOP,-10.2,north([-1.5,-10]));
  stair(NE[0],NE[1],north(NE[0])+.02,n2);
  fold(SW,SOUTH.stair+.02,TOP,-11.2,SOUTH.pier);
  fold(SE,SOUTH.corner+.02,s1,23.9,SOUTH.pier);

  // Clear of the carriageways and of the paths that cross below: at both ends, on the north verge, in the median, and between the
  // expressway and the service road.
  for(const a of [0,8.2])pier([a,0],TOP-DEEP);
  for(const a of [30.2,54.4,76.6])pier([a,0],TOP-DEEP,a<60?north([a,0]):SOUTH.pier);
  for(const [ramp,spots,low] of [[N,[[-.1,10],[-.1,20],[-.1,30.4],[-8.3,30.4],[-13.3,30.4],[-10.4,23.5],[-10.4,12],[-10.4,1]],0],
    [S,[[76.6,11],[76.6,21],[76.6,30.9],[86.85,30.9],[86.85,20],[86.85,9],[86.85,-1]],SOUTH.pier]] as [Piece[][],Pt[],number][])
    for(const q of spots){
      let best=9,y=TOP;
      for(const {p:s,q:e,y:u,h} of ramp.flat()){const d=segDist(q[0],q[1],s,e);if(d<best){best=d;const l=dist(s,e);y=lerp(u,h,Math.min(1,Math.max(0,((q[0]-s[0])*(e[0]-s[0])+(q[1]-s[1])*(e[1]-s[1]))/(l*l))))}}
      pier(q,y-DEEP,low||north(q),.28)
    }
  return walks
}
