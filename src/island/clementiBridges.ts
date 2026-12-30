import type {Batcher} from '../core/batch';
import {along,dist,lerp,offsetLine,segDist} from '../core/geo';
import type {Pt,Road} from '../core/types';
import type {World} from '../core/world';
import type {EstateFile} from '../kit/estate';
import type {RawTile} from './format';
import type {Pen,V} from './pen';
import {bedokDetail,flight} from './street';

/* The two footbridges at the ends of the Clementi Nature Trail: Clementi Road by Ngee Ann Polytechnic, and Ulu Pandan Road by Pine Grove.
   LTA's outline of the first (50577, last edited in 2004) crosses 16 m north of the bridge in aerial photographs, and put a guessed stair
   across the pavement. Its outline of the second (51075, edited in 2018) is up to 5 m off and has neither stairs nor ramps, so the mapped
   ones lay on the pavement at ground level. Lines here are OpenStreetMap's, which the photographs match. In island metres. Heights are the
   headroom LTA gives over the road, 5.23 m and 5.48 m, plus the slab.
   Judged: widths, where each flight starts, the columns, and the foot of the west stair at Clementi Road, which the photographs show
   folded back beside the first flight and OpenStreetMap ends at the kerb. LTA also records a lift at the second. None is mapped or built. */
type At=(a:number,b:number)=>Pt;
type Span={line:Pt[];ys:number[];W:number};
const SLAB=.5,THIN=.34,ROOF=2.65,RAIL=1.12,STEEL=0xa9adaf,FINISH={rail:STEEL,nosing:0xd1aa4e};

const ROAD={i:-17,j:-11,top:31.15};
/** Metres east along the deck from its west end, and north of it. */
const road:At=(a,b)=>[-8719.95+.9994*a+.0349*b,-5126.03+.0349*a-.9994*b];
const PANDAN={i:-18,j:-8,top:23.95};
/** Metres north along the deck from its junction with the north stair, and east of it. */
const pandan:At=(a,b)=>[-9141.66-.399*a+.917*b,-3884.45-.917*a-.399*b];
/** The step-free ramps, from the deck to the pavement. The lower leg of the north one is 60 cm further from the kerb than mapped, which
 * leaves the pavement beside it. */
const RAMP=1.1;
const NORTH:Pt[]=[pandan(11.04,-1.4),[-9157.57,-3889.1],[-9180.17,-3871.98],[-9179.42,-3869.22],[-9157.03,-3884.23],[-9148.22,-3889.19],[-9147.07,-3886.5]];
const SOUTH:Pt[]=[pandan(-33.82,1.4),[-9080.14,-3876.36],[-9081.3,-3878.88],[-9124.7,-3857.68]];

/** Mapped ways these replace, on every tile that has a clip of one. */
const WAYS=new Set(['w104956824','w596752761','w891433021','w136810594',
  'w482262412','w482262413','w1329870601','w1329870602','w1329870605','w1329870606']);
/** First corner of each old outline, in tenths of a metre of its tile. */
const OUTLINES:Record<string,[number,number]>={'-17_-11':[225,4897],'-18_-8':[863,2492]};
/** The covered walk to the bus stop began at the old bridge. It begins at the foot of the steps now. */
const LINK='766,2422,737,2453,589,2501',LINK_NOW=[687,2494,597,2523,589,2501,687,2469];
/** The pavement west of the north ramp, which the map draws under its lower leg. */
const PAVEMENT='w1329870604',PAVED:Pt[]=[[-9198,-3861.16],[-9187,-3865.6],[-9180,-3867],[-9172,-3872]];

/** Call before anything is built from the tile. Safe to repeat on a cached tile. */
export function clementiWays(t:RawTile,roads:Road[]){
  if(t.i!==-17&&t.i!==-18||t.j!==-8&&t.j!==-10&&t.j!==-11)return;
  for(let k=roads.length-1;k>=0;k--)if(WAYS.has(roads[k].id))roads.splice(k,1);
  const old=OUTLINES[t.i+'_'+t.j];
  if(old)t.over=t.over?.filter(q=>q.p[0]!==old[0]||q.p[1]!==old[1]);
  if(t.i!==-18||t.j!==-8)return;
  for(const q of t.link??[])if(q.join().startsWith(LINK))q.splice(0,q.length,...LINK_NOW);
  const path=roads.find(r=>r.id===PAVEMENT);
  if(path?.pts.length===2)path.pts.splice(1,0,...PAVED.map(([x,z]):Pt=>[x+18*512,z+8*512]))
}

/** The estate layer roofs the mapped steps at ground level. Only the walks beside them stay. */
export function clementiCovers(e:EstateFile,i:number,j:number){
  if(j!==-11||i!==-17&&i!==-18)return;
  e.w=e.w?.flatMap(q=>{
    const k=q.join();
    return k.includes('4961,5060,4964,4940')?[]:k.includes('261,4926,294,4926,293,4997')?[[q[0],...q.slice(5)]]:[q]
  })
}

/** Every floor of a bridge above the ground, for the planting to keep off. */
const lines:Record<string,[Pt[],number][]>={
  '-17_-11':[[[road(-1,0),road(42.9,0)],1.5],[[road(0,0),road(0,13.2)],1],[[road(2.2,13.2),road(2.2,5)],1],
    [[road(41.9,0),road(41.9,15.8)],1],[[road(45.2,15.8),road(45.2,9)],1]],
  '-18_-8':[[[pandan(12.15,0),pandan(-34.92,0)],1.5],[[pandan(0,2.73),pandan(11,2.73)],1],[[pandan(11,5.25),pandan(3.3,5.25)],1],
    [[pandan(-33.82,-1.5),pandan(-33.82,-18.2)],1],[NORTH,RAMP],[SOUTH,RAMP]]
};
const floors=Object.values(lines).flat();
/** May a tree stand here? In metres of the tile. */
export function clementiClear(i:number,j:number,u:number,v:number){
  if(i!==-17&&i!==-18||j!==-8&&j!==-10&&j!==-11)return true;
  const x=u+i*512,z=v+j*512;
  return !floors.some(([p,W])=>p.some((q,k)=>k>0&&segDist(x,z,p[k-1],q)<W+.8))
}

/** Heights along a ramp: one even slope, and level round its far end. */
function slope(p:Pt[],from:number,to:number,turn:number){
  const l=p.map((q,k)=>k&&k!==turn?dist(p[k-1],q):0),all=l.reduce((a,c)=>a+c,0);
  let d=0;
  return l.map(m=>lerp(from,to,(d+=m)/all))
}

/** Draws the bridge of this tile and makes it solid. Returns what the planting has to keep off. `foot` is the ground as drawn. */
export function clementiBridges(i:number,j:number,pen:Pen,b:Batcher,w:World,foot:(x:number,z:number)=>number,green:number[]):Span[]{
  const site=lines[i+'_'+j];
  if(!site)return [];
  const local=([x,z]:Pt):Pt=>[x-i*512,z-j*512],v=([x,z]:Pt,y:number):V=>[x,y,z];
  const at=(f:At):At=>(a,c)=>local(f(a,c));
  const slab=(p:Pt[],y:number,depth:number)=>{b.prism(p,y-depth,y,'concrete',0xb8b3a7);w.addSurface(p,y,undefined,depth)};
  const roof=(p:Pt[],y:number)=>{b.prism(p,y+ROOF,y+ROOF+.12,'metal',0xb4b8b5);w.addSurface(p,y+ROOF+.12,undefined,.12)};
  /** A solid rail through these points, with the posts of a roof if there is one. */
  const rail=(p:Pt[],y0:number,y1=y0,roofed=true)=>{
    const [a,c]=[p[0],p[p.length-1]];
    for(let k=1;k<p.length;k++){
      const q=p[k-1],r=p[k],n=Math.max(1,Math.ceil(dist(q,r)/1.4)),h=(t:number):V=>[lerp(q[0],r[0],t),p.length>2?y0:lerp(y0,y1,t),lerp(q[1],r[1],t)];
      const up=(t:number,o:number):V=>{const e=h(t);return [e[0],e[1]+o,e[2]]};
      w.addWall(q,r,Math.min(h(0)[1],h(1)[1])-.2,Math.max(h(0)[1],h(1)[1])+RAIL,false);
      pen.use('metal',STEEL);
      for(const o of [RAIL,.78,.46,.14])pen.bar(up(0,o),up(1,o),o===RAIL?.03:.013,o===RAIL?.03:.013,o===RAIL?5:3);
      for(let m=0;m<=n;m++)pen.bar(up(m/n,0),up(m/n,RAIL),.025,.025,4)
    }
    if(roofed)for(const s of along(p,3,Math.min(.1,dist(a,c)/2)))pen.use('metal',0x8d9294).pole(s.x,y0,s.z,ROOF,.045,.045,6)
  };
  const pier=(p:Pt,top:number,r=.3)=>{
    const y=foot(...p);
    if(top-y<.6)return;
    pen.use('concrete',0xaaa599).pole(p[0],y-.4,p[1],top-y+.4,r,r,10);w.addPost(p[0],p[1],r+.03,y-1,top)
  };
  /** A flight from its foot up to its head, 2 m wide, under a roof that slopes with it. */
  const stairs=(a:Pt,c:Pt,y0:number,y1:number,rest:boolean)=>{
    flight(pen,w,foot,a,c,y0,y1,2,rest,FINISH);
    pen.use('metal',0xb4b8b5).beam(v(a,y0+ROOF+.12),v(c,y1+ROOF+.12),2.2,.12);
    w.addStrip([a,c],2.2,[y0+ROOF+.12,y1+ROOF+.12],.12);
    const n=Math.ceil(dist(a,c)/3),e=offsetLine([a,c],.96),f=offsetLine([a,c],-.96);
    for(let k=0;k<=n;k++)for(const s of [e,f]){
      const t=k/n;pen.use('metal',0x8d9294).pole(lerp(s[0][0],s[1][0],t),lerp(y0,y1,t),lerp(s[0][1],s[1][1],t),ROOF,.045,.045,6)
    }
  };
  const ramp=(line:Pt[],ys:number[],roofed:boolean)=>{
    const l=offsetLine(line,-RAMP),r=offsetLine(line,RAMP),L=offsetLine(line,.08-RAMP),R=offsetLine(line,RAMP-.08);
    for(let k=1;k<line.length;k++){
      const [y,h]=[ys[k-1],ys[k]],a=l[k-1],c=l[k],d=r[k],e=r[k-1];
      pen.use('granite',0xaaa294).flat(v(a,y),v(c,h),v(d,h),v(e,y));
      pen.use('concrete',0xa3a19b).quad(v(e,y-THIN),v(d,h-THIN),v(c,h-THIN),v(a,y-THIN));
      pen.quad(v(a,y-THIN),v(c,h-THIN),v(c,h),v(a,y)).quad(v(d,h-THIN),v(e,y-THIN),v(e,y),v(d,h));
      if(roofed)pen.use('metal',0xb4b8b5).beam(v(line[k-1],y+ROOF+.12),v(line[k],h+ROOF+.12),2*RAMP+.2,.12);
      rail([L[k-1],L[k]],y,h,false);rail([R[k-1],R[k]],y,h,false)
    }
    const n=line.length-1;
    pen.use('concrete',0xa3a19b).quad(v(l[n],ys[n]-THIN),v(r[n],ys[n]-THIN),v(r[n],ys[n]),v(l[n],ys[n]));
    w.addStrip(line,2*RAMP,ys,THIN,'corners');
    // Columns under the middle, and roof posts, where there is room for them.
    let k=1,d=0;
    for(const s of along(line,3,1.5)){
      while(k<n&&d+dist(line[k-1],line[k])<s.d)d+=dist(line[k-1],line[k++]);
      const y=lerp(ys[k-1],ys[k],(s.d-d)/dist(line[k-1],line[k]));
      if(roofed)for(const o of [-1,1])pen.use('metal',0x8d9294).pole(s.x+Math.cos(s.h)*o*(RAMP-.08),y,s.z+Math.sin(s.h)*o*(RAMP-.08),ROOF,.045,.045,6);
      if(Math.round(s.d/3-.5)%3===1)pier([s.x,s.z],y-THIN,.22)
    }
  };

  if(j===-11){
    const p=at(road),Y=ROAD.top,west=p(2.2,5),east=p(45.2,9),Gw=foot(...west),Ge=foot(...east);
    const deck=[p(-1,-1.5),p(42.9,-1.5),p(42.9,1.5),p(-1,1.5)];
    slab(deck,Y,SLAB);roof(deck,Y);
    rail([p(-1,1.5),p(-1,-1.5),p(42.9,-1.5),p(42.9,1.5)],Y);rail([p(1,1.5),p(40.9,1.5)],Y);
    // West: down beside the road to a landing, then back beside the first flight.
    const w0=Gw+.42*(Y-Gw),turn=[p(-1,11.2),p(-1,13.2),p(3.2,13.2),p(3.2,11.2)];
    stairs(p(0,11.2),p(0,1.45),w0,Y,true);
    slab(turn,w0,THIN);roof(turn,w0);rail(turn,w0);rail([p(1,11.2),p(1.2,11.2)],w0,w0,false);
    stairs(west,p(2.2,11.2),Gw,w0,false);
    // East: level along the pavement, down to a landing, then back.
    const e0=Ge+.52*(Y-Ge),arm=[p(40.9,1.45),p(42.9,1.45),p(42.9,9.4),p(40.9,9.4)],land=[p(40.9,13.8),p(40.9,15.8),p(46.2,15.8),p(46.2,13.8)];
    slab(arm,Y,SLAB);roof(arm,Y);rail([p(40.9,1.5),p(40.9,9.4)],Y);rail([p(42.9,1.5),p(42.9,9.4)],Y);
    stairs(p(41.9,13.8),p(41.9,9.4),e0,Y,false);
    slab(land,e0,THIN);roof(land,e0);rail(land,e0);rail([p(42.9,13.8),p(44.2,13.8)],e0,e0,false);
    stairs(east,p(45.2,13.8),Ge,e0,false);
    for(const q of [p(-.4,.3),p(19.9,0),p(42.2,.2)])pier(q,Y-SLAB);
    for(const q of [p(-.6,12.8),p(2.8,12.8)])pier(q,w0-THIN,.2);
    for(const q of [p(41.3,15.4),p(45.8,15.4)])pier(q,e0-THIN,.2);
    pier(p(41.9,8.8),Y-SLAB);
    bedokDetail(pen,green,{line:[p(0,0),p(41.9,0)],ys:[Y,Y],W:1.6})
  }else{
    const p=at(pandan),Y=PANDAN.top,north=p(3.3,5.25),south=p(-33.82,-18.2),Gn=foot(...north),Gs=foot(...south);
    const deck=[p(12.15,-1.5),p(12.15,1.5),p(-34.92,1.5),p(-34.92,-1.5)];
    slab(deck,Y,SLAB);roof(deck,Y);
    rail([p(12.15,-1.5),p(12.15,1.5),p(1,1.5)],Y);rail([p(-1,1.5),p(-32.72,1.5)],Y);
    rail([p(-34.92,1.5),p(-34.92,-1.5),p(-34.82,-1.5)],Y);rail([p(-32.82,-1.5),p(9.94,-1.5)],Y);
    // North stair: off the side of the deck, away from the road, and back.
    const side=[p(-1,1.45),p(-1,3.73),p(1,3.73),p(1,1.45)],y0=Gn+.46*(Y-Gn),turn=[p(9,1.73),p(11,1.73),p(11,6.25),p(9,6.25)];
    slab(side,Y,SLAB);roof(side,Y);rail([p(-1,1.5),p(-1,3.73),p(1,3.73)],Y);rail([p(1,1.5),p(1,1.73)],Y,Y,false);
    stairs(p(9,2.73),p(1,2.73),y0,Y,true);
    slab(turn,y0,THIN);roof(turn,y0);rail(turn,y0);rail([p(9,3.73),p(9,4.25)],y0,y0,false);
    stairs(north,p(9,5.25),Gn,y0,false);
    // South steps: level beside the road, then straight down to the walk to the bus stop.
    const arm=[p(-32.82,-1.45),p(-34.82,-1.45),p(-34.82,-10.3),p(-32.82,-10.3)];
    slab(arm,Y,SLAB);roof(arm,Y);rail([p(-32.82,-1.5),p(-32.82,-10.3)],Y);rail([p(-34.82,-1.5),p(-34.82,-10.3)],Y);
    stairs(south,p(-33.82,-10.3),Gs,Y,true);
    const n=NORTH.map(local),s=SOUTH.map(local),end=(q:Pt[])=>foot(...q[q.length-1])+.03;
    ramp(n,slope(n,Y,end(n),3),true);ramp(s,slope(s,Y,end(s),2),false);
    for(const q of [p(11.6,0),p(-12.8,0),p(-34.2,0)])pier(q,Y-SLAB);
    pier(p(-1.6,0),Y-SLAB);pier(p(-28.3,0),Y-SLAB);pier(p(-33.82,-9.8),Y-SLAB,.22);
    for(const q of [p(10.6,2.1),p(10.6,5.9)])pier(q,y0-THIN,.2);
    bedokDetail(pen,green,{line:[p(-1,0),p(-32.7,0)],ys:[Y,Y],W:1.6})
  }
  return site.map(([line,W])=>({line:line.map(local),ys:line.map(()=>j===-11?ROAD.top:PANDAN.top),W}))
}
