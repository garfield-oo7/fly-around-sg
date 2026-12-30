import type {Batcher} from '../core/batch';
import {dist,lerp,lineLength,offsetLine,segDist} from '../core/geo';
import type {Pt,Road} from '../core/types';
import type {World} from '../core/world';
import type {EstateFile} from '../kit/estate';
import {bridgeDoor} from './coveredBridge';
import {ring,type RawTile} from './format';
import type {Pen,V} from './pen';
import {bedokDetail,flight} from './street';

/* The Coast-to-Coast Trail along Ang Mo Kio Avenue 5, tiles -2_-20 to 0_-20, and the two footbridges it passes below.
   At Nanyang Polytechnic OpenStreetMap has the bridge as a covered corridor without a height, so it lay across the trail and the avenue at
   ground level. LTA's outline (51638, 2004) is of an older bridge 35 m west, which OneMap no longer shows.
   At ITE College Central the bridge is LTA's (51484). Its mapped link to the college was graded to the ground and railed across the trail.
   Heights are LTA's headroom over the avenue, 5.4 m and 5.49 m, plus the slab. The new bridge is taken to clear as much as the old one did.
   Judged: the level of the link and its door, the slope of the covered walk, 2 m flights, all columns, and where each flight starts. */
const SLAB=.5,THIN=.34,ROOF=2.65,RAIL=1.12,RAMP=1.1,STEEL=0xa9adaf,FINISH={rail:STEEL,nosing:0xd1aa4e};
/** No flight is steeper than this unless its arm is too short. */
const GRADE=.5,REST=1.2;
/** Metres along the deck from its north end, then to the west of it. */
type Local=[a:number,b:number];
interface Arm{a:number;foot:Local;/** The ground at the foot. */y:number;/** The bus shelter covers the foot instead. */open?:boolean}
interface Site{i:number;origin:Pt;along:Pt;top:number;/** a0, a1, b0, b1 */deck:[number,number,number,number];arms:Arm[];columns:Local[]}
const J=-20;
const NYP:Site={i:-2,origin:[-698.6,-10128.74],along:[-.1057,.9944],top:22.55,deck:[-2.3,43.3,-1.5,1.5],
  arms:[{a:-1.1,foot:[-1.07,-23.72],y:17.17},{a:42.1,foot:[43.34,-17.48],y:16.74}],columns:[[-1.5,0],[6.3,0],[27.9,0],[42.2,0],[-1.1,-10.4]]};
const ITE:Site={i:0,origin:[1.35,-10063],along:[.1483,.9889],top:23.81,deck:[-1.3,37.8,-1.6,1.6],
  arms:[{a:.2,foot:[.3,13.4],y:17.09},{a:36.6,foot:[36.3,10.6],y:18.06,open:true}],columns:[[1.2,0],[17,0],[36.4,0]]};
const place=({origin:[x,z],along:[u,v]}:Site,[a,b]:Local):Pt=>[x+u*a-v*b,z+v*a+u*b];

/** The covered walk from the bridge down to the polytechnic, along w493383061. It meets the ground at the wall. */
const WALK:Pt[]=[place(NYP,[-2.3,0]),[-698.07,-10133.82],[-696.73,-10146.39],[-695.96,-10148.45],[-694.39,-10150.73],[-691.96,-10153.4],
  [-683.91,-10159.95],[-681.2,-10163.1],[-681.07,-10167.4]],WALK_END=19.24;
/** Clear of the service road, which passes below between -10134 and -10141. */
const WALK_COLUMNS:Pt[]=[[-697.05,-10143.4],[-692.6,-10152.7]];
/** The link from the bridge to the mapped entrance of the college, 1.3 m each way from its middle. */
const LINK:[Pt,Pt]=[place(ITE,[-1.3,0]),[-2.37,-10089.19]],HALF=1.3;
/** Clear of the trail and of the drive. The ground there belongs to the next tile. */
const LINK_COLUMNS:[Pt,number][]=[[[.21,-10071],16.35],[[-1.14,-10080.5],15.5]];

const WAYS=new Set(['w492490974','w492490976','w492490979','w493383061','w546441937','w546654437','w866923985','w1157544310']);
/** First corner of the two old outlines, in tenths of a metre of the tile. */
const OUTLINES:Record<number,Pt>={[-2]:[2930,1210],0:[78,2184]};

/** The trail as LTA surveyed its footpath, where the map draws it through the railing beside it or over a lamp post. The railings follow the
 * survey and stay. OneMap has the cycling path within 3 m of these lines. [way, mapped points from, to, the points in their place] */
const PATHS:[string,number,Pt,Pt,Pt[]][]=[
  ['w864887070',-2,[-744.8,-10124.4],[-901.1,-10162.4],[[-787.6,-10131.8],[-818.1,-10138.1],[-844.2,-10143.4],[-879.3,-10150.7],[-889,-10152.9],[-897.5,-10155],[-899.6,-10159]]],
  // Past the signal post at the crossing.
  ['w1532710624',-2,[-911.3,-10156],[-947.4,-10170.4],[[-932.2,-10160.2],[-939.6,-10160.9]]],
  ['w866923981',0,[192.5,-10130.2],[85.9,-10080.6],[[190.6,-10129.4],[187.9,-10126.2],[179.6,-10118.9],[168.1,-10112.5],[156.2,-10108],[151.8,-10106.1],[130,-10097.7],[120,-10093.6],[108,-10089],[100,-10085.9]]]
];
/** Call once the tile is read, before anything uses its paths. Safe to repeat. */
export function avenueFivePaths(t:RawTile){
  if(t.j!==J)return;
  for(const [id,i,from,to,by] of PATHS)if(i===t.i)for(const r of t.r??[]){
    if(r.id!==id)continue;
    const flat=(q:Pt[])=>q.flatMap(([x,z])=>[Math.round((x-i*512)*10),Math.round((z-J*512)*10)]);
    const find=(q:Pt)=>{const [x,z]=flat([q]);for(let k=0;k<r.p.length;k+=2)if(Math.abs(r.p[k]-x)<2&&Math.abs(r.p[k+1]-z)<2)return k;return -1};
    const [a,b]=[find(from),find(to)];
    if(a<0||b<0)continue;
    // The planter only moves trunks off paths that are mapped as paved, which the rest of this connector is.
    r.sf??='asphalt';
    a<b?r.p.splice(a+2,b-a-2,...flat(by)):r.p.splice(b+2,a-b-2,...flat([...by].reverse()))
  }
}
/** Call before anything is built from the tile. Safe to repeat on a cached tile. */
export function avenueFiveWays(t:RawTile,roads:Road[]){
  if(t.j!==J||t.i<-2||t.i>0)return;
  for(let k=roads.length-1;k>=0;k--)if(WAYS.has(roads[k].id))roads.splice(k,1);
  const old=OUTLINES[t.i];
  if(old)t.over=t.over?.filter(q=>q.p[0]!==old[0]||q.p[1]!==old[1]);
  if(t.i===-2)return;
  const local=([x,z]:Pt):Pt=>[x-t.i*512,z-J*512],[north,south]=ITE.arms.map(({foot})=>local(place(ITE,foot)));
  const near=(p:Pt,x:number,z:number)=>dist(p,local([x,z]))<.15;
  for(const r of [...roads]){
    // The pavement below the north steps ends where it joins the trail. The rest of it leads from their foot.
    if(r.id==='w866923986'){
      const k=r.pts.findIndex(p=>near(p,10,-10062.9)),n=r.pts.findIndex(p=>near(p,-14.4,-10063.5));
      if(k>0&&n>k){roads.push({...r,id:r.id+'-foot',pts:[north,...r.pts.slice(n)]});r.pts=r.pts.slice(0,k+1)}
    }
    if(r.id==='w546441936'&&near(r.pts[0],-1.6,-10025.8))r.pts[0]=south
  }
}
/** The estate layer roofs the mapped steps at ground level. Only the walks beyond them stay, with their posts where they were. */
export function avenueFiveCovers(e:EstateFile,i:number,j:number){
  if(i!==-2||j!==J)return;
  const long=()=>(e.w??[]).reduce((l,q)=>l+lineLength(ring(q.slice(1))),0),was=long();
  e.w=e.w?.map(q=>/^12,(3209,1531,3382,1562|3258,1102,3491,1127),/.test(q.join())?[q[0],...q.slice(3)]:q);
  e.cut=(e.cut??0)+was-long()
}

/** Every floor above the ground, for the planting to keep off: its middle and half its width. */
const floors:[Pt[],number,number][]=[NYP,ITE].flatMap(s=>{
  const [a0,a1]=s.deck;
  return [[[place(s,[a0,0]),place(s,[a1,0])],s.deck[3],s.top],...s.arms.map(({a,foot})=>[[place(s,[a,0]),place(s,foot)],1,s.top])] as [Pt[],number,number][]
});
floors.push([WALK,RAMP,NYP.top],[LINK,HALF,ITE.top]);
/** May a tree stand here? In metres of the tile. */
export function avenueFiveClear(i:number,j:number,u:number,v:number){
  if(j!==J||i<-2||i>0)return true;
  const x=u+i*512,z=v+j*512;
  return !floors.some(([p,W])=>p.some((q,k)=>k>0&&segDist(x,z,p[k-1],q)<W+.8))
}

/** Draws the bridge of this tile and makes it solid. The one at the college crosses into the tile west of it, and all of it comes from its own
 * tile. Returns what the planting has to keep off, on both. `foot` is the ground as drawn, `green` takes the plants in the troughs. */
export function avenueFiveBridges(i:number,j:number,pen:Pen,b:Batcher,w:World,foot:(x:number,z:number)=>number,green:number[]):{line:Pt[];ys:number[];W:number}[]{
  if(j!==J||i<-2||i>0)return [];
  const local=([x,z]:Pt):Pt=>[x-i*512,z-J*512],s=i===NYP.i?NYP:i===ITE.i?ITE:undefined;
  const walks=floors.filter(f=>(f[2]===NYP.top)===(i===NYP.i)).map(([l,W,y])=>({line:l.map(local),ys:l.map(()=>y),W}));
  if(!s)return walks;
  const at=(a:number,c:number)=>local(place(s,[a,c])),Y=s.top,[a0,a1,b0,b1]=s.deck,v=([x,z]:Pt,y:number):V=>[x,y,z];
  const slab=(p:Pt[],y:number,depth:number)=>{
    b.prism(p,y-depth,y,'concrete',0xb8b3a7);w.addSurface(p,y,undefined,depth);
    b.prism(p,y+ROOF,y+ROOF+.12,'metal',0xb4b8b5);w.addSurface(p,y+ROOF+.12,undefined,.12)
  };
  /** A solid rail from q to r, with the posts of the roof. */
  const rail=(q:Pt,r:Pt,y=Y,h=y)=>{
    const l=dist(q,r),n=Math.max(1,Math.ceil(l/1.4)),m=Math.max(1,Math.round(l/3)),up=(t:number,o:number):V=>[lerp(q[0],r[0],t),lerp(y,h,t)+o,lerp(q[1],r[1],t)];
    if(l<.05)return;
    w.addWall(q,r,Math.min(y,h)-.2,Math.max(y,h)+RAIL,false);
    pen.use('metal',STEEL);
    for(const o of [RAIL,.78,.46,.14])pen.bar(up(0,o),up(1,o),o===RAIL?.03:.013,o===RAIL?.03:.013,o===RAIL?5:3);
    for(let e=0;e<=n;e++)pen.bar(up(e/n,0),up(e/n,RAIL),.025,.025,4);
    pen.use('metal',0x8d9294);
    for(let e=0;e<=m;e++)pen.pole(...up(e/m,0),ROOF,.045,.045,6)
  };
  const column=(p:Pt,top:number,y=foot(...p),r=.3)=>{
    pen.use('concrete',0xaaa599).pole(p[0],y-.4,p[1],top-y+.4,r,r,10);w.addPost(p[0],p[1],r+.03,y-1,top)
  };

  slab([at(a0,b0),at(a1,b0),at(a1,b1),at(a0,b1)],Y,SLAB);
  /** Openings in the two long sides of the deck. */
  const open:[number[],number[]]=[[],[]];
  for(const {a,foot:[fa,fb],y:G,open:bare} of s.arms){
    const side=Math.sign(fb),edge=side>0?b1:b0,low=at(fa,fb),long=Math.abs(fb-edge),run=Math.min(long,(Y-G)/GRADE+REST);
    // Where the arm is longer than the steps, the deck goes on beside the road to their head.
    const f=(long-run)/long,head=at(lerp(a,fa,f),f>0?lerp(edge,fb,f):edge-side*.05);
    open[side>0?1:0].push(a);
    if(f>0){
      const lead=(o:number):[Pt,Pt]=>[at(a+o,edge-side*.05),at(lerp(a,fa,f)+o,lerp(edge,fb,f))],[l,r]=[lead(-1),lead(1)];
      slab([l[0],l[1],r[1],r[0]],Y,SLAB);rail(at(a-1,edge),l[1]);rail(at(a+1,edge),r[1])
    }
    flight(pen,w,foot,low,head,G,Y,2,run>9,FINISH);
    if(bare)continue;
    const h=G+ROOF+.12,e=Y+ROOF+.12,n=Math.ceil(run/3);
    pen.use('metal',0xb4b8b5).beam(v(low,h),v(head,e),2.2,.12);w.addStrip([low,head],2.2,[h,e],.12);
    pen.use('metal',0x8d9294);
    for(const d of [-.96,.96]){const [p,q]=offsetLine([low,head],d);for(let k=0;k<=n;k++)pen.pole(lerp(p[0],q[0],k/n),lerp(G,Y,k/n),lerp(p[1],q[1],k/n),ROOF,.045,.045,6)}
  }
  for(const [k,edge] of [b0,b1].entries()){
    let from=a0;
    for(const a of open[k].sort((p,q)=>p-q)){if(a-1>from)rail(at(from,edge),at(a-1,edge));from=a+1}
    if(from<a1)rail(at(from,edge),at(a1,edge))
  }
  // The walk or the link goes on from the north end.
  const half=s===NYP?RAMP-.08:HALF-.05;
  rail(at(a0,b0),at(a0,-half));rail(at(a0,half),at(a0,b1));rail(at(a1,b0),at(a1,b1));
  for(const [a,c] of s.columns)column(at(a,c),Y-SLAB);
  bedokDetail(pen,green,{line:[at(1.4,0),at(s===NYP?40.8:35.3,0)],ys:[Y,Y],W:b1+.1});

  if(s===ITE){
    const [p,q]=LINK.map(local),l=dist(p,q),n:Pt=[-(q[1]-p[1])/l,(q[0]-p[0])/l],on=(d:number,o:number):Pt=>[lerp(p[0],q[0],d/l)+n[0]*o,lerp(p[1],q[1],d/l)+n[1]*o];
    // On into the wall, which is at an angle to it.
    slab([on(-.05,-HALF),on(l+.4,-HALF),on(l+.4,HALF),on(-.05,HALF)],Y,SLAB);
    for(const o of [-half,half])rail(on(0,o),on(l+.4,o));
    for(const [c,y] of LINK_COLUMNS)column(local(c),Y-SLAB,y);
    // The wall runs from -24.3,-10085.8 by way of the entrance to 17.1,-10093.8.
    bridgeDoor(pen,w,q,Y,Math.PI-Math.atan2(4,20.7),2.3,.5,'lobby');
    return walks
  }
  const line=WALK.map(local),run=line.map((_,k)=>lineLength(line.slice(0,k+1))),all=run[run.length-1],ys=run.map(d=>lerp(Y,WALK_END,d/all));
  const [l,r]=[offsetLine(line,-RAMP),offsetLine(line,RAMP)],[L,Q]=[offsetLine(line,-half),offsetLine(line,half)];
  for(let k=1;k<line.length;k++){
    const [y,h]=[ys[k-1],ys[k]],[a,c,d,e]=[l[k-1],l[k],r[k],r[k-1]];
    pen.use('granite',0xaaa294).flat(v(a,y),v(c,h),v(d,h),v(e,y));
    pen.use('concrete',0xa3a19b).quad(v(e,y-THIN),v(d,h-THIN),v(c,h-THIN),v(a,y-THIN));
    pen.quad(v(a,y-THIN),v(c,h-THIN),v(c,h),v(a,y)).quad(v(d,h-THIN),v(e,y-THIN),v(e,y),v(d,h));
    pen.use('metal',0xb4b8b5).beam(v(line[k-1],y+ROOF+.12),v(line[k],h+ROOF+.12),2*RAMP+.2,.12);
    w.addStrip([line[k-1],line[k]],2*RAMP,[y+ROOF+.12,h+ROOF+.12],.12);
    // Beside the wall the floor is level with the lawn, and both sides are open.
    const t=k===line.length-1?.5:1;
    for(const p of [L,Q])rail(p[k-1],[lerp(p[k-1][0],p[k][0],t),lerp(p[k-1][1],p[k][1],t)],y,lerp(y,h,t))
  }
  w.addStrip(line,2*RAMP,ys,THIN,'corners');
  for(const c of WALK_COLUMNS){
    const p=local(c);let best=9,y=Y;
    for(let k=1;k<line.length;k++){const d=segDist(...p,line[k-1],line[k]);if(d<best){best=d;y=lerp(ys[k-1],ys[k],Math.min(1,dist(line[k-1],p)/dist(line[k-1],line[k])))}}
    column(p,y-THIN,undefined,.22)
  }
  return walks
}
