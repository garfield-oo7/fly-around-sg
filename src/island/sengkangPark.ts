import type {Batcher} from '../core/batch';
import {inPoly,lerp,offsetLine,segDist,clamp} from '../core/geo';
import type {Pt,Road} from '../core/types';
import type {World} from '../core/world';
import {opened} from './entries';
import type {RawTile} from './format';
import type {Pen,V} from './pen';

/* Sengkang Riverside Park, tile 6_-25. NParks' park map has a park connector below Anchorvale Bridge on the west bank, between the Visitor
   and the Mangrove Plot. OpenStreetMap has the same line (w180909695) and gives it no node in common with the road. The 30 m height survey
   has no dip there, and the ends of the two southern decks sagged up to 40 cm below the road they carry.
   The steps from Sengkang Riverside Bridge to Punggol Park Connector (w1098282340) are OpenStreetMap's, on its line. World metres.
   Judged: the headroom, 2.2 m or more below the girders, the slopes, 10 % or less, and how the steps divide into flights and landings. */
const I=6,J=-25,X=I*512,Z=J*512;
const mine=(i:number,j:number)=>i===I&&j===J;
const tile=([x,z]:Pt):Pt=>[x-X,z-Z];

/** The west ends of the four decks, 2 to 6 m further back on the bank than mapped: the 4 m ground grid needs the room to climb from the path.
    `y` replaces the first heights of a deck, counted from that end. */
const DECKS:Record<string,{at:Pt;y:number[];road:string}>={
  w875029123:{at:[3227.6,-12477.6],y:[5.34,5.3],road:'w875029122'},
  w665472766:{at:[3223.6,-12472.2],y:[5.39,5.32,5.3,5.34,5.4],road:'w479325840'},
  w32776317:{at:[3223.6,-12459.1],y:[4.98,5.02,5.08,5.12,5.16],road:'w32776316'},
  w875061247:{at:[3223.6,-12453.35],y:[4.8,4.84,4.98,5.12,5.26,5.45],road:'w875061246'}
};
/** The ground below the decks, from the abutment to the river. */
const BELOW:Pt[]=[[3227.6,-12479.2],[3258,-12475.4],[3256,-12447.5],[3223.6,-12451.7],[3223.6,-12476.2],[3227.6,-12476.2]];
/** The bridge up to its east bank. The survey's lamps on it had their feet in the river, and their heads just above the pavements. */
const SPAN:Pt[]=[[3223.6,-12479.2],[3380,-12458.8],[3380,-12431],[3223.6,-12451.7]];
/** The end of the car park road. The kerb and the lines round it would hang over the path. */
const CORNER:Pt[]=[[3231,-12479.2],[3239,-12478],[3239,-12490],[3231,-12490]];

const BRIDGE='w851565824';
/** Call before anything is built from the tile. */
export function sengkangWays(t:RawTile,roads:Road[]){
  if(!mine(t.i,t.j))return;
  for(const r of roads){
    const deck=DECKS[r.id];
    if(!deck||!r.bridge||!r.y)continue;
    const at=tile(deck.at),back=r.pts[0][0]>r.pts[r.pts.length-1][0];
    if(back){r.pts.reverse();r.y.reverse()}
    r.pts.unshift(at);r.y=[...deck.y,...r.y.slice(deck.y.length-1)];
    if(back){r.pts.reverse();r.y.reverse()}
    // The road or pavement on the bank now ends there too.
    const road=roads.find(q=>q.id===deck.road);
    if(road){const k=road.pts[0][0]>road.pts[road.pts.length-1][0]?0:road.pts.length-1;road.pts[k]=at}
  }
  // What the survey has on the bridge is on the decks, not on the path.
  const none=new Map(),span=SPAN.map(tile),hole=[BELOW.map(tile),CORNER.map(tile)];
  for(const k of ['kerb','rail','guard'] as const)t[k]=opened(t[k],none,hole);
  // Along the head of the bank, between the parapets of the two roads.
  (t.rail??=[]).push(([[3223.7,-12468],[3223.7,-12463.2]] as Pt[]).flatMap(p=>tile(p).map(c=>Math.round(c*10))));
  const drawn=new Set((t.lane2??[]).map(q=>q.join()));
  t.lane=t.lane?.flatMap(q=>{
    const [style,...p]=q as [unknown,...number[]],left=opened([p],none,hole)!;
    if(left[0]===p)return [q];
    // Paint for a deck stops at the edge of its slab.
    if(!drawn.has(q.join()))(t.lane2??=[]).push(q);
    return left.map(l=>[style,...l] as number[])
  });
  const up=t.lamp2??=[];
  t.lamp=t.lamp?.filter((_,n,a)=>{
    const k=n-n%2,on=inPoly(a[k]/10,a[k+1]/10,span);
    if(on)up.push(a[n]);
    return !on
  })
}

/** The bed of a path: x, z, height, and the rise per metre of the side away from the river. */
type Bed={p:[number,number,number,number][];flat:number;/** Rise of the side towards the river. */river:number};
const beds:Bed[]=[
  {flat:4.2,river:.3,p:[[3236.74,-12510.4,4.85,1],[3235.47,-12489.05,2.85,1],[3235.73,-12485.34,2.48,1],[3234.64,-12478.4,1.82,3.5],[3233.94,-12474,1.4,3.5],
    [3233.31,-12470,1.3,3.5],[3230.89,-12454.6,1.3,3.5],[3230.1,-12450.5,1.5,2],[3229.76,-12448.67,1.65,2],[3227.54,-12443.93,2.15,1],[3224.69,-12439.59,2.64,1],
    [3222.15,-12437.48,2.95,1],[3218.65,-12435.13,3.35,1],[3212.81,-12432.64,3.95,1],[3208.05,-12431.43,4.42,1],[3202.56,-12430.31,4.95,1],[3196.67,-12429.61,5.5,1]]},
  // The end of the car park road, which meets the path on the way down.
  {flat:2.6,river:1,p:[[3203,-12492.6,6.15,1],[3231.5,-12489.5,3.05,1],[3235.47,-12489.05,2.85,1]]}
];
const REACH=14;
type Heights=(u:number,v:number,y:number)=>number;
/** The ground of the tile, in its own metres, with the way under the bridge cut into it. `then` is what else changes this tile. */
export function sengkangBed(i:number,j:number,then?:Heights):Heights|undefined{
  if(!mine(i,j))return then;
  return (u,v,y)=>{
    if(then)y=then(u,v,y);
    const x=u+X,z=v+Z;
    if(x<3180||x>3255||z<-12525||z>-12412)return y;
    for(const b of beds){
      let d=1e9,h=0,bank=1;
      for(let k=1;k<b.p.length;k++){
        const [ax,az,ay,am]=b.p[k-1],[bx,bz,by,bm]=b.p[k],dx=bx-ax,dz=bz-az;
        const t=clamp(((x-ax)*dx+(z-az)*dz)/(dx*dx+dz*dz),0,1),e=Math.hypot(x-ax-dx*t,z-az-dz*t);
        if(e<d){d=e;h=lerp(ay,by,t);bank=dx*(z-az)-dz*(x-ax)<0?b.river:lerp(am,bm,t)}
      }
      if(d<REACH)y=Math.min(y,h+Math.max(0,d-b.flat)*bank)
    }
    return y
  }
}
/** The game sets the columns of the LRT viaduct every 30 m, wherever there is no road. Keep them a stride off the path. World metres. */
const path=beds[0].p;
export const sengkangPath=(i:number,j:number,u:number,v:number)=>
  mine(i,j)&&path.some((q,k)=>k>0&&segDist(u+X,v+Z,[path[k-1][0],path[k-1][1]],[q[0],q[1]])<2.8);
/** Where the asphalt and the pavements of the map belong to the decks, not to the ground below them. */
export const sengkangUnder=(i:number,j:number):{poly:Pt[];all:boolean}[]=>mine(i,j)?[{all:true,poly:BELOW.map(tile)}]:[];

/** The mapped line of the steps, and the height of each piece from one point to the next: a landing, or a flight of `RISERS` down to the next. */
const LINE:Pt[]=[[3492.38,-12666.87],[3494.7,-12667.31],[3496.77,-12668.49],[3498.33,-12670.27],[3499.21,-12672.46],[3499.33,-12674.82],[3498.66,-12677.08],
  [3497.3,-12679.02],[3495.36,-12680.39],[3493.09,-12681.06],[3490.74,-12680.96],[3488.55,-12680.12],[3486.76,-12678.62]];
const TOP=8.22,FOOT=5.71,RISERS=5,FLIGHTS=[3,7,11],HALF=1.25;
/** Half the bridge. */
const EDGE=2.3;
/** Where the outside of the first landing leaves the bridge: a share of the third piece. */
const LEAVES=.3;
const INNER=offsetLine(LINE,-HALF),OUTER=offsetLine(LINE,HALF);
const between=(a:Pt,b:Pt,t:number):Pt=>[lerp(a[0],b[0],t),lerp(a[1],b[1],t)];
const LEAVE=between(OUTER[2],OUTER[3],LEAVES);

/** The railing of the bridge opens at the head of the steps, and ends a stride early where the path turns off into the Civic Plot. */
export function sengkangOpenings(i:number,j:number,roads:Road[],openings:Map<Road,Pt[][]>){
  if(!mine(i,j))return;
  for(const r of roads)if(r.id===BRIDGE&&r.bridge){
    const e=r.pts[r.pts.length-1],c=(u:number,v:number):Pt=>[e[0]+u,e[1]+v];
    const f=r.pts[r.pts.length-2],l=Math.hypot(e[0]-f[0],e[1]-f[1]),x=(e[0]-f[0])/l,z=(e[1]-f[1])/l;
    const end=[[-.7,3],[.5,3],[.5,-3],[-.7,-3]].map(([s,o])=>c(x*s-z*o,z*s+x*o));
    const mouth=[INNER[0],INNER[1],INNER[2],LEAVE,OUTER[2],OUTER[1],OUTER[0]].map(tile);
    openings.set(r,[...openings.get(r)??[],mouth,end])
  }
}

/** Draws the steps and makes them solid. Returns what the planting has to keep off. `foot` is the ground as drawn. */
export function sengkangSteps(i:number,j:number,roads:Road[],pen:Pen,b:Batcher,w:World,foot:(x:number,z:number)=>number){
  const bridge=mine(i,j)&&roads.find(r=>r.id===BRIDGE&&r.bridge);
  if(!bridge)return [];
  const L=INNER.map(tile),R=OUTER.map(tile),rise=(TOP-FOOT)/RISERS/FLIGHTS.length;
  const floor=(p:Pt[],y:number,base:number)=>{b.prism(p,base,y,'granite',0xaaa294);w.addSurface(p,y,undefined,y-base)};
  const v=(p:Pt,y:number):V=>[p[0],y,p[1]];
  const rail=(a:Pt,c:Pt,y0:number,y1=y0)=>{
    const l=Math.hypot(c[0]-a[0],c[1]-a[1]),n=Math.max(1,Math.round(l/1.2));
    w.addWall(a,c,Math.min(y0,y1)-.3,Math.max(y0,y1)+1.1,false);
    pen.use('steel',0xa9adaf);
    for(const h of [1.1,.78,.46,.14])pen.bar(v(a,y0+h),v(c,y1+h),h>1?.03:.012,h>1?.03:.012,h>1?5:3);
    for(let k=0;k<=n;k++){const p=between(a,c,k/n),y=lerp(y0,y1,k/n);pen.bar(v(p,y),v(p,y+1.1),.025,.025,5)}
  };
  // The first landing fills the space between the inside of the turn and the edge of the bridge.
  const edge=offsetLine(bridge.pts,-EDGE).filter(([x])=>x>L[1][0]&&x<LEAVE[0]-X);
  const head=between(tile(LINE[0]),L[0],.25),leave=tile(LEAVE);
  floor([head,...edge,leave,R[3],L[3],L[2],L[1],L[0]],TOP,TOP-.34);
  rail(head,L[0],TOP);
  rail(leave,R[3],TOP);
  for(const k of [1,2]){
    const p=between(tile(LINE[k]),L[k],.6),y=foot(...p);
    pen.use('concrete',0xa3a19b).pole(p[0],y-.4,p[1],TOP-.3-y+.4,.18,.18,10);w.addPost(p[0],p[1],.2,y-1,TOP-.34)
  }
  const spans:{line:Pt[];ys:number[];W:number}[]=[];
  let y=TOP;
  for(let k=0;k<LINE.length-1;k++){
    const down=FLIGHTS.includes(k),n=down?RISERS:1,to=down?y-n*rise:y;
    if(k>2)for(let q=0;q<n;q++){
      const [a,c]=[q/n,(q+1)/n],p=[between(L[k],L[k+1],a),between(L[k],L[k+1],c),between(R[k],R[k+1],c),between(R[k],R[k+1],a)];
      const top=down?y-(q+1)*rise:y;
      // Solid down to the ground, like steps set into a bank.
      floor(p,top,Math.min(...p.map(e=>foot(...e)))-.3);
      if(down)pen.use('tile',0xd1aa4e).beam(v(between(p[0],p[3],.06),top+.012),v(between(p[0],p[3],.94),top+.012),.07,.02)
    }
    rail(L[k],L[k+1],y,to);
    if(k>2)rail(R[k],R[k+1],y,to);
    spans.push({line:[tile(LINE[k]),tile(LINE[k+1])],ys:[y,to],W:HALF});
    y=to
  }
  return spans
}
