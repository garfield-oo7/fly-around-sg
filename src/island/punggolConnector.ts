import {clamp,inPoly,lerp,segDist} from '../core/geo';
import {nearY} from '../core/roads';
import type {Pt} from '../core/types';
import type {World} from '../core/world';
import {opened} from './entries';
import type {RawTile} from './format';
import type {Pen} from './pen';

/* Punggol Park Connector (w163788346), part of the Coast-to-Coast Trail, passes below two bridges on the east bank of Punggol Reservoir:
   Punggol Bridge of Tampines Expressway, on the seam of tiles 6_-25 and 6_-26, and Seletar South Link, tile 8_-27. OneMap draws it below
   both, and OpenStreetMap has the bridges one layer up with no node in common. The 30 m height survey has the bank level with the
   expressway and two metres below the other bridge, so the path ran over the lanes of the first and into the slabs of the second.
   The decks keep their heights. The path and the bank between it and the water are cut in below them. No level or headroom is published.
   Judged: 2.3 m or more below the girders, and slopes of 6 % or less. World metres. */
type Heights=(u:number,v:number,y:number)=>number;
/** Along the path from south to north, or away from it: x, z and height, with the level half width and the rise to the left and the right. */
interface Bed{flat:number;left:number;right:number;p:[x:number,z:number,y:number][]}
const BEDS:Bed[]=[
  // Punggol Bridge. The bank climbs back to the expressway inside the last span: its slab ends at x 3521.
  {flat:4.2,left:.12,right:1,p:[[3499.47,-12753.08,5.8],[3502.87,-12765.02,5.1],[3509.15,-12774.56,4.5],[3511.07,-12781.65,4.1],[3508.54,-12797.44,3.2],
    [3507.35,-12817.5,2.05],[3511.9,-12859.5,2],[3514.12,-12879.06,2.9],[3515.83,-12908,4.2]]},
  // Seletar South Link: a cycle bridge, two carriageways and a second cycle bridge.
  {flat:4.2,left:.12,right:1,p:[[4120,-13484.6,3.4],[4150.5,-13517.71,1.3],[4160,-13528,1.3],[4182,-13551.9,1.6],[4206.19,-13578.16,2.9],[4226,-13598.5,3.85]]},
  // The branch to Punggol Central (w1435789776) leaves the path just south of it.
  {flat:3,left:1,right:1,p:[[4150.5,-13517.71,1.3],[4184.86,-13490.42,3.95]]}
];
/** As far as a bed reaches. On the left it ends in the water. */
const REACH=22;
const REGIONS=BEDS.map(b=>{
  const xs=b.p.map(p=>p[0]),zs=b.p.map(p=>p[1]);
  return {...b,x0:Math.min(...xs)-REACH,x1:Math.max(...xs)+REACH,z0:Math.min(...zs)-REACH,z1:Math.max(...zs)+REACH}
});

/** The ground of the tile, in its own metres, with the path cut into it. `then` is what else changes this tile. */
export function punggolBed(i:number,j:number,then?:Heights):Heights|undefined{
  const X=i*512,Z=j*512,beds=REGIONS.filter(b=>b.x1>X&&b.x0<X+512&&b.z1>Z&&b.z0<Z+512);
  if(!beds.length)return then;
  return (u,v,y)=>{
    if(then)y=then(u,v,y);
    const x=u+X,z=v+Z;
    for(const b of beds){
      if(x<b.x0||x>b.x1||z<b.z0||z>b.z1)continue;
      let d=1e9,h=0,rise=1;
      for(let k=1;k<b.p.length;k++){
        const [ax,az,ay]=b.p[k-1],[bx,bz,by]=b.p[k],dx=bx-ax,dz=bz-az;
        const t=clamp(((x-ax)*dx+(z-az)*dz)/(dx*dx+dz*dz),0,1),e=Math.hypot(x-ax-dx*t,z-az-dz*t);
        if(e<d){d=e;h=lerp(ay,by,t);rise=dx*(z-az)-dz*(x-ax)<0?b.left:b.right}
      }
      if(d<REACH)y=Math.min(y,h+Math.max(0,d-b.flat)*rise)
    }
    return y
  }
}

const I=6,J=-26,mine=(i:number,j:number)=>i===I&&j===J;
const tile=([x,z]:Pt):Pt=>[x-I*512,z-J*512];
/** Below the last span of Punggol Bridge. The survey has the expressway on the ground here. */
const SPAN:Pt[]=([[3484,-12817],[3520.5,-12817],[3520.5,-12866],[3484,-12866]] as Pt[]).map(tile);
/** The rest of the bridge, west to the end of its decks. The survey has its railings on the ground, so they hung down to the reservoir. */
const RIVER:Pt[]=([[3321.8,-12815],[3484,-12815],[3484,-12882],[3321.8,-12882]] as Pt[]).map(tile);
/** The west bank below the bridge and beside it, from the end of the decks to the water. The survey has the carriageways on the ground here too.
    Its corners at x 3344 are those of the abutment: what is behind the abutment is out of sight, and the road between the two decks stays paved. */
const WEST:Pt[]=([[3322,-12885],[3322,-12877],[3344,-12874.9],[3344,-12830.8],[3322,-12826.4],[3322,-12822],[3374,-12822],[3374,-12885]] as Pt[]).map(tile);
/** The bridge from the west end of its decks to `SPAN`, as wide as the road was surveyed. The survey has ten lamps here, on the ground or in the
    reservoir. The decks have their own, on the parapets. */
const LIT:Pt[]=([[3322,-12885],[3484,-12885],[3484,-12820],[3322,-12820]] as Pt[]).map(tile);
/** The survey's north railing beside the lanes, east of the bridge: a railing to x 3699.4, then a crash barrier to x 3733.2. It is older than
    the wider carriageway. The kerbs, the lanes and the aerial photograph have the edge 5 to 8 m further out, so this line runs through a lane. */
const LANE:Pt[]=[[3520.5,-12858.5],[3584,-12851.7],[3699.4,-12837.3],[3734,-12832.3],[3734,-12829.3],[3699.4,-12834.3],[3584,-12848.7],[3520.5,-12855.5]];
/** The same railing and barrier as far along, 70 cm outside the kerb of today. By tile. Beyond them the survey has nothing on this side. */
const SHOULDER:Record<number,{rail:Pt[];guard?:Pt[]}>={
  6:{rail:[[3521,-12865.1],[3542.9,-12862.8],[3576.2,-12859.1],[3584,-12858.1]]},
  7:{rail:[[3584,-12858.1],[3607.4,-12855.3],[3637,-12851.6],[3668.6,-12847.5],[3688.7,-12844.8],[3699.4,-12843.1]],
    guard:[[3699.4,-12843.1],[3708.3,-12841.6],[3733.2,-12838.3]]}
};
const none:Parameters<typeof opened>[1]=new Map();
/** Where the asphalt of the map belongs to the decks, not to the ground below them. */
export const punggolUnder=(i:number,j:number):{poly:Pt[];all:boolean}[]=>mine(i,j)?[{all:true,poly:SPAN},{all:true,poly:WEST}]:[];

/** The north shoulder gets its railing back. What the survey has on the bridge is on the decks, not on the path or the water.
    The kerbs stay for `RoadMask`. Call before anything is built from the tile. */
export function punggolConnector(t:RawTile){
  if(t.j!==J||!SHOULDER[t.i])return;
  const own=(l:Pt[])=>l.map(([x,z]):Pt=>[x-t.i*512,z-J*512]);
  for(const k of ['rail','guard'] as const){
    t[k]=opened(t[k],none,[own(LANE),...t.i===I?[SPAN,RIVER]:[]]);
    const l=SHOULDER[t.i][k];
    if(l)(t[k]??=[]).push(own(l).flat().map(v=>v*10))
  }
  if(t.i!==I)return;
  const drawn=new Set((t.lane2??[]).map(q=>q.join()));
  t.lane=t.lane?.flatMap(q=>{
    const [style,...p]=q as [unknown,...number[]],left=opened([p],none,[SPAN,WEST])!;
    if(left[0]===p)return [q];
    // Paint for a deck stops at the edge of its slab.
    if(!drawn.has(q.join()))(t.lane2??=[]).push(q);
    return left.map(l=>[style,...l] as number[])
  });
  const up=t.lamp2??=[],[a,,c]=SPAN;
  t.lamp=t.lamp?.filter((_,n,l)=>{
    const k=n-n%2,x=l[k]/10,z=l[k+1]/10,on=x>a[0]&&x<c[0]&&z<a[1]&&z>c[1];
    if(on)up.push(l[n]);
    return !on&&!inPoly(x,z,LIT)
  })
}
/** The same tile with no kerb left hanging over the path or running down the west bank. Only for drawing. */
export const punggolKerbs=(t:RawTile):RawTile=>mine(t.i,t.j)?{...t,kerb:opened(t.kerb,none,[SPAN,WEST])}:t;

/** Seletar South Link as OpenStreetMap outlines it (w1436513077), and its two carriageways. */
const LINK:Pt[]=[[4134.4,-13539],[4142.2,-13531.8],[4187.4,-13496.9],[4210.1,-13529],[4180,-13553.1],[4163,-13568.5]];
const ROADS:Pt[]=[[4154.2,-13529.6],[4191.6,-13502.2],[4204.7,-13521.7],[4170.8,-13547.5]];
const over=(i:number,j:number,x:number,z:number,p:Pt[])=>i===8&&j===-27&&inPoly(x+4096,z-13824,p);
/** The canopy survey has a few trees rooted below this bridge, with their trunks through the slabs. */
export const punggolClear=(i:number,j:number,x:number,z:number)=>!over(i,j,x,z,LINK)&&!(i===7&&j===-27&&CROWNS.some(([a,c])=>Math.hypot(x+3584-a,z-13824-c)<.1));
/** On the west bank five more stand beside the carriageways, with branches through the parapets or low over the lanes. */
const CROWNS:Pt[]=[[4024.5,-13672],[4029,-13680],[4038.5,-13659],[4039.5,-13651.5],[4042.4,-13652.6]];
/** The bank below either bridge. The abutments carry the last spans there: the game would set a pier beside the path. */
const BANK:Pt[]=[[4146,-13528.5],[4187.4,-13496.9],[4210.1,-13529],[4166,-13564]];
/** The two carriageways and the two cycle bridges of Seletar South Link. Their slabs come down to the bank on both sides of the water, so the room
    below them runs out. Without an underside one could walk on in there, up through the slab and out on the road or the cycle track. */
export const punggolSolid:ReadonlySet<string>=new Set(['w670834173','w670834174','w1427331239','w1427331244']);
type Taken=(x:number,z:number,r:number)=>boolean;
export const punggolBank=(i:number,j:number,taken:Taken):Taken=>mine(i,j)||i===8&&j===-27?
  (x,z,r)=>over(i,j,x,z,BANK)||mine(i,j)&&inPoly(x,z,SPAN)||taken(x,z,r):taken;
/** A path lamp is 4.2 m high. Below a carriageway its head would be inside the girder. */
export const punggolLamp=(i:number,j:number,x:number,z:number)=>!over(i,j,x,z,ROADS);

/** The two railings of the median, where the survey has them, now on the decks. */
const MEDIAN:Pt[][]=[[[3520.5,-12836.06],[3453.7,-12842.61],[3405.88,-12846.55],[3346.46,-12851],[3327.19,-12852.27],[3321.8,-12852.6]],
  [[3520.5,-12839.54],[3482.68,-12843.85],[3378.92,-12851.57],[3321.8,-12855.46]]];
/** From the railing on each side of the expressway to the parapet of the bridge. Without them one could step onto the expressway behind the ends
    of the parapets. */
const RETURNS:Pt[][]=[[[3520.5,-12820.3],[3520.5,-12822.2]],[[3521,-12857.6],[3521,-12865.1]]];
/** The face of each abutment, across the bank from one outer parapet to the other. Without it one can climb the bank into the thin end of the
    deck, and come out on the road. At Punggol Bridge a wing wall follows the edge of the deck back into the bank on each side, or one could
    climb the open slope beside the bridge and get in behind the face. */
const FACES:{i:number;j:number;line:Pt[]}[]=[{i:I,j:J,line:[[3520.4,-12821.9],[3513.9,-12822.4],[3517.8,-12858.1],[3521,-12857.8]]},
  // Its west end, with the slip road. The hanging railings used to stand in the way here.
  {i:I,j:J,line:[[3322,-12877],[3344,-12874.9],[3344,-12830.8],[3321,-12826.2]]},
  {i:8,j:-27,line:[[4158.8,-13518.5],[4184.8,-13547.2]]}];
/** A line with a point at least every `step` metres. */
const split=(l:Pt[],step:number):Pt[]=>l.flatMap((c,k)=>{
  if(!k)return [c];
  const a=l[k-1],n=Math.ceil(Math.hypot(c[0]-a[0],c[1]-a[1])/step);
  return Array.from({length:n},(_,q):Pt=>[lerp(a[0],c[0],(q+1)/n),lerp(a[1],c[1],(q+1)/n)])
});
const GREEN=0x2d5a45;
type Deck={line:Pt[];ys:number[];W:number};
/** The abutments of both bridges, and the railings of the expressway like those of the survey. `foot` is the ground as drawn. */
export function punggolBridges(i:number,j:number,decks:readonly Deck[],pen:Pen,w:World,foot:(x:number,z:number)=>number){
  /** The highest deck here or within `reach` of here. */
  const deck=(x:number,z:number,reach=0)=>decks.reduce((y,{line,ys,W})=>
    line.some((p,k)=>k>0&&segDist(x,z,line[k-1],p)<W+reach)?Math.max(y,nearY(line,ys,x,z)):y,foot(x,z));
  for(const f of FACES)if(f.i===i&&f.j===j){
    const l=split(f.line.map(([x,z]):Pt=>[x-i*512,z-j*512]),1.5);
    for(let k=0;k<l.length-1;k++){
      const p=l[k],q=l[k+1],m:Pt=[(p[0]+q[0])/2,(p[1]+q[1])/2],top=deck(...m,1.2)-.5,low=Math.min(foot(...p),foot(...q))-.5;
      if(top<low+.3)continue;
      pen.use('concrete',k%4?0x9d998f:0x96928a).beam([p[0],top,p[1]],[q[0],top,q[1]],.3,top-low);
      w.addWall(p,q,low,top,true)
    }
  }
  if(!mine(i,j))return;
  for(const [run,y,below] of [...MEDIAN.map(r=>[r,deck,.2] as const),...RETURNS.map(r=>[r,foot,1] as const)]){
    const l=split(run.map(tile),2);
    for(let k=0;k<l.length;k++){
      const p=l[k],h=y(p[0],p[1]);
      pen.use('metal',GREEN);
      pen.bar([p[0],h-.05,p[1]],[p[0],h+1.05,p[1]],.03,.03,4);
      if(k===l.length-1)break;
      const q=l[k+1],g=y(q[0],q[1]);
      for(const [up,r] of [[1.05,.03],[.16,.018]])pen.bar([p[0],h+up,p[1]],[q[0],g+up,q[1]],r,r,4);
      w.addWall(p,q,Math.min(h,g)-below,Math.max(h,g)+1.05,false);
      pen.use('metal',GREEN,false);
      for(let s=.5;s<8;s++){const u=lerp(p[0],q[0],s/8),v=lerp(p[1],q[1],s/8),e=lerp(h,g,s/8);pen.bar([u,e+.16,v],[u,e+1.03,v],.008,.008,3)}
    }
  }
}
