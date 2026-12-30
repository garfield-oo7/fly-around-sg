import {lerp} from '../core/geo';
import type {Batcher} from '../core/batch';
import type {Pt,Road} from '../core/types';
import type {World} from '../core/world';
import {liftTower} from './coveredBridge';
import type {Pen,V} from './pen';
import {flight} from './street';

/* The Gek Poh-Tawas Bridge over the PIE, from Blk 864A Jurong West Street 81 to Cleantech Loop and The Potter's Garden (tile -36_-15).
   The centreline, both stairs with their turns, and their feet are the mapped ones (w1360064364, w1360064363, w1360064906).
   JTC, 15 February 2025: 110 m by 8 m, a sheltered walk beside a cycling path, planters along both sides, a lift at each end.
   Judged from JTC's photographs: how the 8 m divide, the frames, the piers, the lobbies and where the lifts stand in them.
   Judged from the ground as drawn: the level of the deck, 5.3 m clear of the traffic, and of the landings. */
const I=-36,J=-15,SPAN='w1360064364',FOOTWAY='w1532666581';
const WEST:Pt=[-18022.19,-7303.71],EAST:Pt=[-17937.99,-7249.3];
const LONG=Math.hypot(EAST[0]-WEST[0],EAST[1]-WEST[1]),ALONG:Pt=[(EAST[0]-WEST[0])/LONG,(EAST[1]-WEST[1])/LONG];
export const TOP=20.1;
/** Half the walk between the parapets, and half the bridge with its planters. */
const WALK=3.05,HALF=4,DEEP=.9;
/** The deck stops short of the stairs. A lobby goes on past its south half, `OUT` metres beyond the mapped end. */
const BACK=1.2,OUT=4.9,MOUTH=.6,SOUTH=-3.9;
/** The landings begin here. Both mapped turns lie on them. */
const TURN=5.9,LAND=7.8;
/** Tile metres of a point `s` along the centreline from its west end and `d` to the north of it. */
const at=(s:number,d:number):Pt=>[WEST[0]+s*ALONG[0]+d*ALONG[1]-I*512,WEST[1]+s*ALONG[1]-d*ALONG[0]-J*512];

/** One end in its own metres: `u` outwards from the end of the mapped span, `d` to the north. */
interface End{to(u:number,d:number):Pt;/** The mapped turns, and the last step. */turn:Pt;back:Pt;foot:Pt;/** Level of the landing. */y:number;rest:boolean;wide:number;h:number}
const heading=(sign:number)=>Math.atan2(sign*ALONG[1],sign*ALONG[0]);
const ENDS:End[]=[
  {to:(u,d)=>at(-u,d),turn:[.01,6.89],back:[4.2,6.63],foot:[4.12,-1.59],y:16.5,rest:false,wide:1.8,h:heading(1)},
  // The map turns off to the park connector at 2.37 m. The rails end sooner, so that people can.
  {to:(u,d)=>at(LONG+u,d),turn:[.34,6.55],back:[4.4,6.6],foot:[3.78,-1.75],y:17.3,rest:true,wide:1.7,h:heading(-1)}
];
const mine=(i:number,j:number)=>i===I&&j===J;
const on=(a:Pt,b:Pt,d:number):Pt=>[lerp(a[0],b[0],(d-a[1])/(b[1]-a[1])),d];

/** The generic footbridge would guess a stair at each end. */
export function gekPohOwned(i:number,j:number,decks:Set<string>){if(mine(i,j))decks.add(SPAN)}
/** The footpath round the west stair is mapped half a metre from the middle of the flight. Take it past the outside of the rail. */
export function gekPohWays(i:number,j:number,roads:Road[]){
  if(!mine(i,j))return;
  for(const r of roads)if(r.id===FOOTWAY&&r.pts.length===6){
    const {to}=ENDS[0];
    r.pts=[r.pts[0],to(4.12,-2.5),to(6,-2.5),to(6,4.7),...r.pts.slice(3)]
  }
}
/** Draws the bridge and its collision. Returns the decks and stairs for the planting to keep off. */
export function gekPohBridge(i:number,j:number,pen:Pen,b:Batcher,w:World,foot:(x:number,z:number)=>number,shrubs:number[],heads:number[]):{line:Pt[];ys:number[];W:number}[]{
  if(!mine(i,j))return [];
  const v=([x,z]:Pt,y:number):V=>[x,y,z];
  const CONCRETE=0xc3c1b9,STEEL=0x9aa0a2,FRAME=0x8f9596,WHITE=0xe6e6e0;
  const walks:{line:Pt[];ys:number[];W:number}[]=[{line:[at(-OUT,0),at(LONG+OUT,0)],ys:[TOP,TOP],W:HALF}];
  /** A steel railing that holds people in. `up` is where its posts start, on a kerb or on the floor. */
  const rail=(a:Pt,c:Pt,y:number,up=0)=>{
    const l=Math.hypot(c[0]-a[0],c[1]-a[1]),n=Math.max(1,Math.round(l/1.5));
    w.addWall(a,c,y-.3,y+1.1,false);
    pen.use('metal',STEEL);pen.bar(v(a,y+1.1),v(c,y+1.1),.035,.035,6);
    for(const h of up?[.65,.8,.95]:[.15,.38,.62,.86])pen.bar(v(a,y+h),v(c,y+h),.014,.014,4);
    for(let k=0;k<=n;k++){const p:Pt=[lerp(a[0],c[0],k/n),lerp(a[1],c[1],k/n)];pen.bar(v(p,y+up),v(p,y+1.1),.024,.024,4)}
  };
  const pier=(p:Pt,top:number,r=.25)=>{const g=foot(...p);pen.use('concrete',CONCRETE);pen.pole(...v(p,g-.2),top-g+.2,r,r,12);w.addPost(p[0],p[1],r+.02,g-1,top)};

  // The deck and both lobbies are one floor.
  const A=BACK,B=LONG-BACK;
  const floor:Pt[]=[at(A,WALK+.2),at(B,WALK+.2),at(B,MOUTH),ENDS[1].to(OUT,MOUTH),ENDS[1].to(OUT,SOUTH-.1),at(B,SOUTH-.1),at(B,-WALK-.2),
    at(A,-WALK-.2),at(A,SOUTH-.1),ENDS[0].to(OUT,SOUTH-.1),ENDS[0].to(OUT,MOUTH),at(A,MOUTH)];
  b.prism(floor,TOP-.35,TOP,'concrete',CONCRETE);
  w.addSurface(floor,TOP,undefined,DEEP);
  pen.use('concrete',CONCRETE);
  // Two precast segments side by side, each with a curved wing that carries the planter.
  for(const k of [-1,1]){
    pen.beam(v(at(A,k*1.65),TOP-.34),v(at(B,k*1.65),TOP-.34),2.9,DEEP-.34);
    const edge=(s:number):V[]=>[[1.6*k,-DEEP],[2.9*k,-DEEP+.08],[3.65*k,-.42],[HALF*k,.25],[HALF*k,.45]].map(([d,y])=>v(at(s,d),TOP+y));
    const [p,q]=[edge(A),edge(B)];
    for(let n=1;n<p.length;n++)if(k<0)pen.quad(p[n-1],q[n-1],q[n],p[n]);else pen.quad(q[n-1],p[n-1],p[n],q[n]);
    pen.use('concrete',WHITE);
    pen.beam(v(at(A,k*(HALF-.06)),TOP+.46),v(at(B,k*(HALF-.06)),TOP+.46),.12,.5);
    pen.beam(v(at(A,k*(WALK+.12)),TOP+.5),v(at(B,k*(WALK+.12)),TOP+.5),.2,.6);
    for(const s of [A,B])pen.beam(v(at(s,k*(WALK+.1)),TOP+.46),v(at(s,k*HALF),TOP+.46),.12,.5);
    pen.use('rock',0x4b3f31,false);
    pen.beam(v(at(A,k*3.6),TOP+.3),v(at(B,k*3.6),TOP+.3),.7,.2);
    pen.use('concrete',CONCRETE);
    rail(at(A,k*(WALK+.02)),at(B,k*(WALK+.02)),TOP,.5);
    for(let s=A+.6,n=0;s<B-.4;s+=.9,n++){
      const f=Math.abs(Math.sin(n*12.9898+k*78.233)*43758.5453)%1;
      shrubs.push(...v(at(s+.4*f,k*(3.55+.2*f)),TOP+.3),.5+.18*f,0,f)
    }
  }
  // The dark walk under the shelter with its line of ribbed tiles, and the cycling path beside it.
  const strip=(a:number,c:number,y:number)=>pen.flat(v(at(A,a),y),v(at(B,a),y),v(at(B,c),y),v(at(A,c),y));
  pen.use('concrete',0x676d70,false);strip(.2,WALK,TOP+.012);
  pen.use('concrete',0xb9a298,false);strip(-WALK,.2,TOP+.012);
  pen.use('tile',0xb09a74,false);strip(1.55,1.85,TOP+.024);

  // The shelter hangs under frames along the north side. Nobody walks on it, so it has no collision.
  const s0=A+1.9,s1=B-1.9,frames=Math.round((s1-s0)/3.6);
  pen.use('metal',0xa5abac);pen.beam(v(at(s0-.4,1.55),TOP+2.86),v(at(s1+.4,1.55),TOP+2.86),2.9,.09);
  for(let k=0;k<=frames;k++){
    const s=lerp(s0,s1,k/frames);
    pen.use('metal',FRAME);
    pen.bar(v(at(s,3.72),TOP+.4),v(at(s,3.3),TOP+3.3),.13,.11,6);
    pen.beam(v(at(s,3.42),TOP+3.38),v(at(s,.15),TOP+3.2),.2,.22);
    pen.beam(v(at(s,3),TOP+3),v(at(s,.15),TOP+2.96),.08,.1);
    if(k%3===1){pen.use('emissive',0xf4f6ff,false);const p=at(s+.9,1.2);pen.box(p[0],TOP+2.7,p[1],1.2,.06,.12,Math.atan2(ALONG[1],ALONG[0]),true);heads.push(p[0],TOP+2.7,p[1],0)}
  }
  // Two piers clear of the traffic: the west verge, and between the barriers of the two carriageways. One more beside each lobby.
  for(const s of [2.6,37,72.6,LONG-2]){
    const p=at(s,0),g=foot(...p),h=Math.atan2(ALONG[1],ALONG[0]);
    pen.use('concrete',CONCRETE);
    pen.beam(v(at(s,-2.9),TOP-DEEP+.02),v(at(s,2.9),TOP-DEEP+.02),1.1,.55);
    pen.box(p[0],g-.3,p[1],.9,TOP-DEEP-g-.2,1.7,h);
    w.addPoly([at(s-.45,-.85),at(s+.45,-.85),at(s+.45,.85),at(s-.45,.85)],g-1,TOP-DEEP)
  }

  for(const e of ENDS){
    const {to,wide}=e,half=wide/2-.04,ground=(p:Pt)=>foot(...p)+.02;
    const top=on([0,0],e.turn,MOUTH),mid=on([0,0],e.turn,TURN),low=on(e.foot,e.back,TURN);
    // The deck's end beside the stairs, then the lobby, open at the head of the flight.
    rail(to(-BACK+.04,WALK),to(-BACK+.04,MOUTH-.04),TOP);
    rail(to(-BACK,MOUTH-.04),to(top[0]-half,MOUTH-.04),TOP);
    rail(to(top[0]+half,MOUTH-.04),to(OUT-.05,MOUTH-.04),TOP);
    rail(to(OUT-.05,MOUTH-.04),to(OUT-.05,SOUTH),TOP);
    rail(to(OUT-.05,SOUTH),to(-BACK,SOUTH),TOP);
    rail(to(-BACK,SOUTH),to(-BACK,-WALK),TOP);

    // Down to the landing, round, and back under the lobby to the mapped foot.
    const finish={rail:STEEL,nosing:0xc9b67c};
    flight(pen,w,foot,to(...mid),to(...top),e.y,TOP,wide,false,finish);
    flight(pen,w,foot,to(...e.foot),to(...low),ground(to(...e.foot)),e.y,wide,e.rest,finish);
    const [a,c]=[mid[0]-wide/2,low[0]+wide/2],slab=[to(a,TURN),to(c,TURN),to(c,LAND),to(a,LAND)];
    b.prism(slab,e.y-.34,e.y,'concrete',CONCRETE);
    w.addSurface(slab,e.y,undefined,.34);
    rail(to(a+.04,TURN),to(a+.04,LAND-.05),e.y);
    rail(to(a+.04,LAND-.05),to(c-.04,LAND-.05),e.y);
    rail(to(c-.04,LAND-.05),to(c-.04,TURN),e.y);
    rail(to(mid[0]+half,TURN),to(low[0]-half,TURN),e.y);
    pier(to((a+c)/2,7),e.y-.34);
    walks.push({line:[to(...top),to(...mid)],ys:[TOP,e.y],W:1},{line:[to(...low),to(...e.foot)],ys:[e.y,ground(to(...e.foot))],W:1},
      {line:[to(a,6.9),to(c,6.9)],ys:[e.y,e.y],W:.9});

    // A curved metal cover follows both flights and the landing.
    const cover=(p:Pt,q:Pt,y0:number,y1:number)=>{
      pen.use('metal',0x8b9194);
      const n=[to(...p),to(...q)],l=Math.hypot(n[1][0]-n[0][0],n[1][1]-n[0][1]),x=-(n[1][1]-n[0][1])/l,z=(n[1][0]-n[0][0])/l;
      const arc=(f:Pt,y:number)=>[[-1.05,0],[-.6,.24],[0,.34],[.6,.24],[1.05,0]].map(([o,r])=>[f[0]+x*o,y+r,f[1]+z*o] as V);
      const [A0,B0]=[arc(n[0],y0),arc(n[1],y1)];
      for(let k=1;k<5;k++){pen.quad(A0[k-1],A0[k],B0[k],B0[k-1]);pen.quad(B0[k-1],B0[k],A0[k],A0[k-1])}
      for(const t of [.04,.5,.96])for(const o of [-half,half]){
        const px=lerp(n[0][0],n[1][0],t)+x*o,pz=lerp(n[0][1],n[1][1],t)+z*o,yy=lerp(y0,y1,t);
        pen.use('metal',STEEL);pen.pole(px,yy-2.5,pz,2.55,.035,.035,6)
      }
    };
    cover(top,mid,TOP+2.5,e.y+2.5);
    // Behind the lobby's edge the return flight has the lobby for a roof.
    cover(low,on(e.foot,e.back,1),e.y+2.5,lerp(ground(to(...e.foot)),e.y,(1-e.foot[1])/(TURN-e.foot[1]))+2.5);
    b.prism([to(a-.1,TURN-.1),to(c+.1,TURN-.1),to(c+.1,LAND+.1),to(a-.1,LAND+.1)],e.y+2.5,e.y+2.62,'metal',0x8b9194);

    // The lift stands in the lobby, with its doors towards the deck above and towards the street below. The doors don't open.
    const [x,z]=to(1.6,-2.5);
    liftTower(pen,w,foot,TOP,x,z,e.h,2,2.4,true);
    b.prism([to(-3,MOUTH+.5),to(OUT+.3,MOUTH+.5),to(OUT+.3,SOUTH-.3),to(-3,SOUTH-.3)],TOP+3.02,TOP+3.24,'plaster',WHITE);
    for(const [u,d,down] of [[1.9,.1,1],[4.6,-3.65,1],[4.6,.05,0],[-2.7,-3.5,0]]){
      const p=to(u,d),base=down?foot(...p)-.2:TOP;
      pen.use('plaster',WHITE);pen.pole(p[0],base,p[1],TOP+3.04-base,.14,.14,10);
      w.addPost(p[0],p[1],.15,base,TOP+3)
    }
  }
  return walks
}
