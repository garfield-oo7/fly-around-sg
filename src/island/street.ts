import {bridgeDoor,canopyEdge,crossingSide,liftTower} from './coveredBridge';
import {dairyFarmKerbs} from './bukitTimahHikes';
import {heritageKerbs} from './punggolHeritage';
import {punggolKerbs,punggolLamp} from './punggolConnector';
import {rifleRangeKerbs} from './rifleRangeUnderpass';
import {chantekKerbs} from './chantekUnderpass';
import {tampinesSpans} from './tampinesGreen';
import {bukitTimahGone,bukitTimahOpen,bukitTimahPlain,bukitTimahBridge,bukitTimahBridges,bukitTimahGaps,bukitTimahStairs} from './bukitTimahStairs';
import {ordApron} from './ord';
import {canopyDeck,portsdownDecks,wholeSpan} from './landings';
import {floatingPlatform} from './docks';
import {sengkangPath} from './sengkangPark';
import {jurongTrail} from './jurongTownHallBridge';
import {deckPaint,groundPaint,type Stroke} from './deckpaint';
import {nearY,type RoadDeck} from '../core/roads';
import {surface} from './terrain';
import * as T from 'three';
import type {Pt,RegionData,Road} from '../core/types';import type {Ground} from '../core/ground';import type {World} from '../core/world';import type {Batcher} from '../core/batch';import type {RawTile} from './format';import type {RoadMask} from './roadmask';
import {ring} from './format';import {legs,lieUnder,slope} from '../kit/estate';import {PolyIndex,along,area,box,clamp,dir,dist,inPoly,inRing,lineLength,offsetLine,segDist} from '../core/geo';import {Pen,frame,type V} from './pen';import {HEAD,bays} from './lanes';import {gantries} from './gantry';import {lowKey,opened} from './entries';import {Kerbs} from './keep';import {Wear} from './wear';import {signPosts,words,type Signs} from './signs';
/* Streets from the Land Transport Authority's survey: every line, kerb and post stands where it stands in life. Sizes and colours follow
   docs/island-data.md and dated photos. Pieces are written as plain triangles, because a tile can hold ten thousand of them. */
const paint=new T.MeshStandardMaterial({vertexColors:true,roughness:.75});paint.name='roadpaint';
/** Small parts that only matter within a hundred metres or so: rail bars, visors, flowers. Shown per tile, never in shadows. */
const fine=new T.MeshStandardMaterial({vertexColors:true}),rod=new T.MeshStandardMaterial({vertexColors:true});fine.name='fine';rod.name='rod';
const inside=(x:number,z:number)=>x>=0&&z>=0&&x<512&&z<512;
const WHITE=0xdcdad2,YELLOW=0xd9a21c,RED=0xa8362a,GAL=0x8a9092,GREEN=0x2d5a45,CONC=0x9f9c94,BLACK=0x2b2c2d;
/** Line styles by the survey's code: width, colour, dash and gap in metres. `two` is the distance between a pair, `zig` the swing of a zigzag. */
export interface Style{w:number;c:number;dash?:number;gap?:number;two?:number;zig?:number;skip?:true}
const W=(w:number,dash?:number,gap?:number,o:Partial<Style>={}):Style=>({w,c:WHITE,dash,gap,...o}),Y=(w:number,dash?:number,gap?:number,o:Partial<Style>={}):Style=>({w,c:YELLOW,dash,gap,...o});
export const STYLE:Record<string,Style>={A:W(.1,1,1),A1:Y(.1,1,1),A2:W(.2,1,1),A3:Y(.3,1,1),A4:W(.2,.2,.3),A5:W(.1,1,3),A6:Y(.15,1,1),A7:{w:.15,c:RED,dash:1,gap:1},A8:W(.4,.4,.4),B:W(.1,2,4),B1:W(.12,2,10),B2:W(.25,2,4),C:W(.1,4,2),C1:W(.2,4,2),
  D:W(.12,1,1,{two:.25}),D1:W(.12,.5,.5,{two:.25}),E:W(.15,2.75,2.75),F:W(.15),G:Y(.15),H:W(.1,0,0,{two:.2}),I:Y(.1,0,0,{two:.2}),J:W(.3),K:W(.1,0,0,{zig:.35}),L:Y(.3),M:W(.2),N:Y(.15),O:Y(.1,0,0,{zig:.3}),P:Y(.1,0,0,{zig:.3,two:.3}),
  Q:{w:.15,c:RED},Q1:{w:.15,c:RED,two:.3},Q2:{w:.15,c:RED,two:.3},R:W(.3),S:Y(.15),T:W(.15),U:W(.1),X:W(.12),Z:W(.12),V:Y(.6),W:W(.1,0,0,{skip:true}),Y:W(.1)};
/** What the main thread draws or drives itself: name plates and signal lamps. */
export interface StreetOut{plates:{x:number;y:number;z:number;h:number;n:string}[];/** x, y, z, heading of each head, six numbers: then the approach heading and stop line key. */ signals:number[];/** x, y, z, size, kind, random of each shrub, for `Shrubs`. */ shrubs:number[];/** x, y, z, heading, 2 and a random share: bicycles in the racks by bus stops. */ bikes:number[];/** Faces of traffic signs, as `signFaces` reads them. */ faces:number[];/** x, y, z of every lamp head, and 1 where it is a warm one. */ heads:number[]}
export const CAR=/^(motorway|trunk|primary|secondary|tertiary|residential|unclassified|living_street|busway|road)(_link)?$/;
/** Nearest road to a point, through a grid. */
export class RoadGrid{private c=new Map<number,number[]>();private s:{a:Pt;e:Pt;r:Road}[]=[];
  constructor(roads:Road[],ok:(r:Road)=>boolean){for(const r of roads){if(!ok(r))continue;for(let i=1;i<r.pts.length;i++){const a=r.pts[i-1],e=r.pts[i];if(dist(a,e)<.1)continue;const n=this.s.push({a,e,r})-1;for(let x=Math.floor((Math.min(a[0],e[0])-20)/20);x<=(Math.max(a[0],e[0])+20)/20;x++)for(let z=Math.floor((Math.min(a[1],e[1])-20)/20);z<=(Math.max(a[1],e[1])+20)/20;z++){const k=x*4096+z;(this.c.get(k)??this.c.set(k,[]).get(k)!).push(n)}}}}
  /** Whether `f` holds for the nearest point of any road within `max`. */
  some(x:number,z:number,max:number,f:(x:number,z:number)=>boolean){const by=new Map<Road,[number,number,number]>();for(const n of this.c.get(Math.floor(x/20)*4096+Math.floor(z/20))??[]){const{a,e,r}=this.s[n],dx=e[0]-a[0],dz=e[1]-a[1],u=clamp(((x-a[0])*dx+(z-a[1])*dz)/(dx*dx+dz*dz),0,1),X=a[0]+dx*u,Z=a[1]+dz*u,d=(X-x)**2+(Z-z)**2,o=by.get(r);if(d<max*max&&(!o||d<o[0]))by.set(r,[d,X,Z])}for(const o of by.values())if(f(o[1],o[2]))return true;return false}
  near(x:number,z:number,max=20){let D=max*max,o:{r:Road;x:number;z:number;h:number;d:number}|null=null;for(const n of this.c.get(Math.floor(x/20)*4096+Math.floor(z/20))??[]){const{a,e,r}=this.s[n],dx=e[0]-a[0],dz=e[1]-a[1],u=clamp(((x-a[0])*dx+(z-a[1])*dz)/(dx*dx+dz*dz),0,1),px=a[0]+dx*u,pz=a[1]+dz*u,d=(px-x)**2+(pz-z)**2;if(d<D){D=d;o={r,x:px,z:pz,h:Math.atan2(dx,-dz),d:0}}}if(o)o.d=Math.sqrt(D);return o}}
/** Retaining walls whose first span, from the tile's edge, stays out. Tile, then the first point in decimetres. */
const SEAM_WALLS=new Set([
  '-18,-13,5120,3522', // Over the covered part of the Jalan Anak Bukit underpass: it would cross Jalan Jurong Kechil and a cycleway.
  '-24,-13,5120,4573'  // Beside the Coast-to-Coast Trail at Toh Guan Road: 104 m in one straight piece, 4 m above the dip.
]);
function portsdownEdges(t:RawTile){
  const ways=new Map();
  // The east path runs below both slip roads. Their surveyed barriers split
  // at the tile line and at posts, sometimes in the middle of the path.
  const path=t.r?.find(r=>r.id==='w1078491024');
  if(path){
    const line=ring(path.p),gap=[[...offsetLine(line,1.1),...offsetLine(line,-1.1).reverse()]];
    t={...t,rail:opened(t.rail,ways,gap),guard:opened(t.guard,ways,gap)}
  }
  if(t.j!==-1)return t;
  // The two elevated walks already have rails. Clip their ground copies
  // and the crossing kerbs, keeping the kerbs running along the AYE.
  const deck:Pt[][]=[[[169.6,4.4],[197.5,27.2],[150.6,84.4],[122.8,61.6]]];
  const kerb=t.kerb?.flatMap(p=>{
    const dx=p[p.length-2]-p[0],dz=p[p.length-1]-p[1];
    if(Math.abs(.774*dx+.633*dz)>.25*Math.hypot(dx,dz))return [p];
    return opened([p],ways,deck)??[]
  });
  return {...t,kerb,rail:opened(t.rail,ways,deck)}
}
export function furnish(t:RawTile,d:RegionData,g:Ground,m:RoadMask,w:World,b:Batcher,r:()=>number,S:Signs|null=null,drive?:Float32Array,paved:RoadDeck[]=[],deckIds?:Map<number,string>):StreetOut{const out:StreetOut={plates:[],signals:[],shrubs:[],bikes:[],faces:[],heads:HEADS=[]},pen=new Pen();
  if(t.i===-20&&t.j===-4){
    // The bridge parapet replaces the diagonal beam across the West Coast Park Connector.
    t={...t,guard:t.guard?.filter(p=>p.join()!=='1671,1514,1683,1437')};
    const row=t.bollard?.slice();
    if(row){
      for(let k=0;k<row.length;k+=2)if(row[k]===1691&&row[k+1]===1535||row[k]===1694&&row[k+1]===1545||row[k]===1684&&row[k+1]===1524)row[k]+=10;
      t={...t,bollard:row}
    }
  }
  if(t.i===-18&&t.j===-8){
    const ramp=d.roads.find(o=>o.id==='w1329870601');
    if(ramp?.y?.length===18)for(const i of [2,4,6,8,10,12,14]){
      const [x,z]=i===2?[95.7,239.5]:ramp.pts[i],base=g.height(x,z),top=ramp.y[i]-.9;
      if(top<=base||m.road(x,z))continue;
      pen.use('concrete',0xaaa599);pen.pole(x,base-.1,z,top-base+.1,.22,.22,10);w.addPost(x,z,.24,base-1,top)
    }
    const mouth:Pt[][]=[[[85,238],[94,233.8],[94,236.4],[92.6,240.8],[85,239.5]]];
    t={...t,rail:opened(t.rail,new Map(),mouth),guard:opened(t.guard,new Map(),mouth)}
  }
  if(t.i===-14&&(t.j===-1||t.j===-2))t=portsdownEdges(t);
  t=chantekKerbs(rifleRangeKerbs(punggolKerbs(heritageKerbs(dairyFarmKerbs(t)))));
  // Paint and kerbs lie on the ground as it is drawn. Outside the tile, where no triangle of ours reaches, the true height does.
  const y=surface(g);
  const walk=t.i===1&&t.j===-8&&d.roads.some(r=>r.id==='w198571180')?whampoa(pen,w,y):y;
  const cars=new RoadGrid(d.roads,r=>CAR.test(r.cls)&&!r.tunnel&&!r.bridge);
  // Leave 1.5 m on the path centreline, including where a bridge meets the pavement.
  const paths=new RoadGrid(d.roads,r=>!r.tunnel&&/^(footway|cycleway|steps|path|pedestrian|corridor)$/.test(r.cls));
  const clear=stairSpace(t);
  const open:Space=(x,z,r)=>clear(x,z,r)&&!paths.near(x,z,.75+r);
  // The surveyed kerbs cross both cycleways beside Yuan Ching Road.
  if(t.i===-30&&t.j===-13){
    const turns:Pt[][]=[
      [[365,299],[370,299],[370,306],[365,306]],
      [[368,267],[371,267],[371,273],[368,273]],
      [[387.8,300.8],[391.1,300.8],[391.1,306.5],[387.8,306.5]]
    ];
    const row=t.bollard?.slice();
    if(row)for(let k=0;k<row.length;k+=2){
      const x=row[k],z=row[k+1];
      if(x===3889&&z===3020)row[k]=3876;
      if(x===3889&&z===3053)row[k]=3880;
      if(x===3671&&z===3011){row[k]=3638;row[k+1]=3013}
      if(x===3671&&z===3033)row[k+1]=3080;
      if(x===3702&&z===2711){row[k]=3665;row[k+1]=2681}
      if(x===3703&&z===2697)row[k]=3666
    }
    t={...t,kerb:opened(t.kerb,new Map(),turns),bollard:row}
  }
  const post=besideStairs(t,d,m,paths);
  const wear=new Wear(m,y,g,paved,deckIds);if(drive){wear.lanes(drive);wear.mends(t,drive)}
  const lines=chains(t.lane??[]);
  if(t.i===-25&&t.j===-17){
    // The two signal crossings at West Avenue 2 were surveyed as paired
    // solid lines. Only the separate slip roads have zebra stripes.
    const edges=new Set([1372,1365,1345,1386]);
    lines.forEach((l,i)=>{if(l[0]==='J'&&edges.has(l[1]))lines[i]=['A4',...l.slice(1)]});
    t={...t,cross:t.cross?.filter(p=>p[0]!==1341&&p[0]!==1101)};
    westAvenueLights(pen,y,w,out.signals)
  }
  markings({lane:busLanes(lines,m),arrow:t.arrow},pen,groundPaint(pen,(x,z)=>g.shore(x,z)<-1?null:y(x,z)),new Kerbs(t,m));
  decks(t,paved,pen,w);carParks(d,pen,y,wear);kerbs(t,pen,y,m,cars,r,out.shrubs,wear);for(const q of d.buildings)if(q.minH<1&&!q.partsOnly){if(q.passage)for(const part of q.passage.lower)wear.wall(part.poly);else wear.wall(q.poly)}for(const[L,R]of[[t.lamp,.55],[t.bollard,.3]] as [number[]|undefined,number][])for(let n=0;n<(L??[]).length;n+=2){const o=post(m,L![n]/10,L![n+1]/10);if(o&&inside(o[0],o[1]))wear.spot(o[0],o[1],R)}wear.flush(b);const fences=rails(t,pen,walk,w,m);covers(d,pen,y,m);aprons(t,d,pen,y,m,cars,drive);plazas(d,pen,y,m,w,out.shrubs,open,t.foot??[],paved,fences);lamps(t,pen,y,m,w,cars,open,post);ownPosts(t,pen,y,m,w);
  pen.use(fine,0xa9adb0,false);const K=t.bollard??[];for(let n=0;n<K.length;n+=2){const o=post(m,K[n]/10,K[n+1]/10);if(!o)continue;const[x,z]=o,Y=y(x,z);pen.pole(x,Y,z,.85,.055,.055,6);w.addPost(x,z,.1,Y-1,Y+.9)}
  if(S){
    // Keep signposts off both ends of the Alexandra walk and the Ophir ramp.
    if(t.i===-5&&t.j===-2)for(const a of S.signs){
      if(a.x===29.6&&a.z===196.3&&a.k===100){a.x=28.2;a.z=196.9}
      if(a.x===54.2&&a.z===239.3&&a.k===11){a.x=55.1;a.z=238.9}
    }
    if(t.i===1&&t.j===-3)for(const a of S.signs)
      if(a.x===16.5&&a.z===78.2&&a.k===67){a.x=15.2;a.z=79.2}
    // Keep the sign beside Jalan Toa Payoh clear of the outer lane.
    if(t.i===1&&t.j===-10)for(const a of S.signs)
      if(a.x===176.4&&a.z===68.5&&a.k===7){a.x=175.6;a.z=70}
    // Keep the route sign on the relocated Punggol lamp.
    if(t.i===4&&t.j===-21)for(const a of S.signs){
      if(a.x===243.9&&a.z===200.7&&a.k===81){a.x=240.5;a.z=196.2}
    }
    // Keep the signs on the outer edge of the Bukit Batok canal paths.
    if(t.i===-25&&t.j===-17)for(const a of S.signs){
      if(a.x===155.6&&a.z===110.3)a.z=111.4;
      if(a.x===164.5&&a.z===109.4){a.x=164.6;a.z=108.75}
    }
    if(t.i===-24&&t.j===-17)for(const a of S.signs)
      if(a.x===94.8&&a.z===201.7){a.x=96;a.z=202.42}
    if(t.i===-24&&t.j===-18)for(const a of S.signs){
      if(a.x===161.3&&a.z===478.7){a.x=160.15;a.z=478.76}
      if(a.x===158.4&&a.z===411.9){a.x=159.76;a.z=411.84}
    }
    // Keep the grouped signs beside the cycleway and walks.
    const signPost:typeof settle=t.i===-24&&t.j===-13?
      (mask,x,z)=>x===321.3&&z===505.9?[323.2,505.3]:post(mask,x,z):
      t.i===19&&t.j===-13?
      (mask,x,z)=>x===434.1&&z===482.6?[431.8,484.3]:post(mask,x,z):
      t.i===14&&t.j===-8?
      (mask,x,z)=>x===510&&z===254.5?[508.9,255]:post(mask,x,z):
      t.i===-20&&t.j===-34?(mask,x,z)=>x===434.7&&z===218?[435.5,218.7]:post(mask,x,z):post;
    // The PIE sign is mounted on the inner canal parapet, above the water.
    const canal=t.i===18&&t.j===-12?paved.find(o=>o.r.id==='w160613151'):undefined;
    if(canal)for(const a of S.signs)if(a.x===192.5&&a.z===494.7){
      a.x=191.3;a.z=493.2
    }
    const signHeight:H=canal?(x,z)=>x===191.3&&z===493.2?nearY(canal.line,canal.ys,x,z):y(x,z):y;
    out.faces=signPosts(S,t.lamp??[],pen,signHeight,m,w,cars,signPost,fine);
    pen.use(paint,WHITE,false);words(S,pen,y,m)
  }
  crossings(t,pen,y,m,w,cars,out,post);links(t,pen,walk,w,b,m);busStops(t,d,pen,y,m,w,cars,out.bikes,out.faces);
  if(t.i===1&&t.j===-5&&d.roads.some(r=>r.id==='w1319212873')){
    // Keep both level turns on the surveyed bank.
    flight(pen,w,y,[116.8,176.39],[115.735,177.53],5.09,5.6,1.99,false,
      {rail:GREEN,nosing:CONC,count:5,infill:GREEN});
    // Stone bank between the stair and the raised pavement.
    pen.use('granite',0x98968d).beam([116.53,5.58,178.28],[120.75,5.46,174.22],.28,1.1);
    const a:Pt=[113.56,178.45],b:Pt=[115.04,176.88];
    pen.use('metal',GREEN);
    for(const h of [.5,1])pen.bar([a[0],5.6+h,a[1]],[b[0],5.6+h,b[1]],.03);
    for(let i=0;i<=14;i++)pen.pole(a[0]+(b[0]-a[0])*i/14,5.6,a[1]+(b[1]-a[1])*i/14,1,.017,.017,4);
    w.addWall(a,b,5.26,6.6,false)
  }
  if(t.i===5&&t.j===-14)howSun(pen,w,y,out.shrubs);
  for(const q of t.wall??[]){
    const p=ring(q);
    pen.use('concrete',0x9d998f);
    // Retaining wall 2100 ends at the rail beside the steps. Its north
    // piece starts exactly on the seam, outside the usual half-open test.
    if(t.i===5&&(t.j===-14&&q[0]===2955&&q[1]===5120||
        t.j===-13&&q[q.length-2]===2955&&q[q.length-1]===0)){
      howSunWall(pen,w,y,p,t.j===-14?512:0);
      continue
    }
    // Like the rails, a span that enters from the east or south starts on the excluded edge.
    const skip=SEAM_WALLS.has([t.i,t.j,q[0],q[1]].join());
    for(let i=1;i<p.length;i++){
      const a=p[i-1],e=p[i];
      if(dist(a,e)<.1||skip&&i===1||!inside((a[0]+e[0])/2,(a[1]+e[1])/2))continue;
      pen.beam([a[0],y(...a)+1.6,a[1]],[e[0],y(...e)+1.6,e[1]],.3,2.4)
    }
  }
  gantries(t.i,t.j,pen,y,m,w,(x,z)=>{const q=cars.near(x,z,14);return q?.r.oneway?q.h:undefined});
  if(t.i===-14&&t.j===-1&&d.roads.some(r=>r.id==='w730933289'))portsdownSteps(pen,w,y);
  bridges(t,d,pen,y,m,w,b,out.shrubs,out.faces);viaducts(t,pen,y,w,m);pen.flush(b);return out}
type H=(x:number,z:number)=>number;
type Space=(x:number,z:number,radius:number)=>boolean;
/** Survey lines turn at their vertices; paint is laid in curves. Two passes of corner cutting where a line bends by more than a few degrees, ends kept. */
function round(p:Pt[]):Pt[]{if(p.length<3)return p;for(let k=0;k<2;k++){const o:Pt[]=[p[0]];for(let i=1;i<p.length-1;i++){const a=p[i-1],b=p[i],c=p[i+1],t=Math.abs(Math.atan2((b[0]-a[0])*(c[1]-b[1])-(b[1]-a[1])*(c[0]-b[0]),(b[0]-a[0])*(c[0]-b[0])+(b[1]-a[1])*(c[1]-b[1])));if(t<.06){o.push(b);continue}const la=dist(a,b),lc=dist(b,c),e=Math.min(.25,1.5/Math.max(la,.01)),f=Math.min(.25,1.5/Math.max(lc,.01));o.push([b[0]+(a[0]-b[0])*e,b[1]+(a[1]-b[1])*e],[b[0]+(c[0]-b[0])*f,b[1]+(c[1]-b[1])*f])}o.push(p[p.length-1]);p=o}return p}
/** The survey keeps one dashed line as many short pieces. Dashes counted afresh in each would crowd at every join, so pieces that run on into each other are laid as one. */
export function chains(lane:any[][]){const out:any[][]=[],by=new Map<string,Pt[][]>();for(const q of lane){const s=STYLE[q[0]];if(!s?.dash||s.skip||s.zig||q[0]==='A4'||q.length<5){out.push(q);continue}(by.get(q[0])??by.set(q[0],[]).get(q[0])!).push(ring(q.slice(1)))}
  for(const[c,L]of by){const cell=new Map<number,number[]>(),k=(p:Pt)=>Math.floor(p[0]/2)*4096+Math.floor(p[1]/2),used=new Uint8Array(L.length);L.forEach((p,i)=>{for(const e of[p[0],p[p.length-1]])(cell.get(k(e))??cell.set(k(e),[]).get(k(e))!).push(i)});
    // The piece that carries on from the end of `p`, straight ahead and no more than a stride away.
    const next=(p:Pt[])=>{const e=p[p.length-1],f=p[p.length-2],l=dist(e,f)||1,ux=(e[0]-f[0])/l,uz=(e[1]-f[1])/l;let best=.9,o:Pt[]|null=null,n=-1;for(let a=-1;a<2;a++)for(let b=-1;b<2;b++)for(const i of cell.get(k([e[0]+a*2,e[1]+b*2]))??[]){if(used[i])continue;for(const q of[L[i],[...L[i]].reverse()]){const d=dist(e,q[0]),m=dist(q[0],q[1])||1,vx=q[0][0]-e[0],vz=q[0][1]-e[1];if(d<best&&((q[1][0]-q[0][0])*ux+(q[1][1]-q[0][1])*uz)/m>.95&&Math.abs(vx*uz-vz*ux)<.2&&vx*ux+vz*uz>-.3){best=d;o=q;n=i}}}if(n>=0)used[n]=1;return o};
    L.forEach((p,i)=>{if(used[i])return;used[i]=1;let r=p;for(let g=0;g<2;g++){for(let q:Pt[]|null;(q=next(r));)r=[...r,...(dist(r[r.length-1],q[0])<.3?q.slice(1):q)];r=[...r].reverse()}out.push([c,...r.flatMap(e=>[e[0]*10,e[1]*10])])})}
  return out}
/** The edge of a bus lane is one broad yellow line, and for a full-day lane a red pair beside it on the kerb's side. The survey draws each by hand
    in short pieces that wander across each other, so all of them are laid again from one smooth line through every yellow point near by. */
function busLanes(lane:any[][],m:RoadMask){const Y=/^(L|A3|A1)$/,Q=/^Q[12]$/,cell=new Map<number,{x:number;z:number;c:number;s:number}[]>(),key=(x:number,z:number)=>Math.floor(x/8)*4096+Math.floor(z/8);
  for(const q of lane)if(Y.test(q[0]))for(const a of along(ring(q.slice(1)),1,.5)){const[c,s]=dir(a.h),k=key(a.x,a.z);(cell.get(k)??cell.set(k,[]).get(k)!).push({x:a.x,z:a.z,c,s})}
  if(!cell.size)return lane;
  // Where the smooth line passes a point, and which way it runs: a least-squares arc through the points up to 11 m away.
  const fit=(x:number,z:number,c:number,s:number)=>{const S=[0,0,0,0,0],T_=[0,0,0];let C=0,Z_=0,lo=0,hi=0;for(let i=-2;i<=2;i++)for(let j=-2;j<=2;j++)for(const q of cell.get(key(x+i*8,z+j*8))??[]){const dx=q.x-x,dz=q.z-z,u=dx*c+dz*s,v=dz*c-dx*s,e=q.c*c+q.s*s;if(Math.abs(u)>11||Math.abs(v)>1.25||Math.abs(e)<.96)continue;const w=(1-(u/11.5)**2)**2;let p=w;for(let k=0;k<5;k++){S[k]+=p;if(k<3)T_[k]+=p*v;p*=u}C+=w*q.c*Math.sign(e);Z_+=w*q.s*Math.sign(e);lo=Math.min(lo,u);hi=Math.max(hi,u)}
    if(S[0]<1)return null;let v=T_[0]/S[0];if(hi-lo>4){const D=S[0]*S[2]-S[1]*S[1];v=(T_[0]*S[2]-T_[1]*S[1])/D;if(hi>4&&lo<-4){const[a,b,d,e,f]=S,g=a*(d*f-e*e)-b*(b*f-e*d)+d*(b*e-d*d);if(Math.abs(g)>1e-3)v=(T_[0]*(d*f-e*e)-b*(T_[1]*f-e*T_[2])+d*(T_[1]*e-d*T_[2]))/g}}
    const l=Math.hypot(C,Z_)||1;return{x:x-s*v,z:z+c*v,c:C/l,s:Z_/l}};
  // Boxes round bus stops and junctions end where they meet the lane's edge instead of running through it.
  const reds=new Set<number>();for(const q of lane)if(Q.test(q[0]))for(const a of along(ring(q.slice(1)),1,.5))for(let i=-1;i<2;i++)for(let j=-1;j<2;j++)reds.add((Math.floor(a.x/2)+i)*4096+Math.floor(a.z/2)+j);
  const off=(x:number,z:number)=>{let b=2.6,n:{x:number;z:number;c:number;s:number}|null=null;for(let i=-1;i<2;i++)for(let j=-1;j<2;j++)for(const q of cell.get(key(x+i*8,z+j*8))??[]){const d=Math.hypot(q.x-x,q.z-z);if(d<b){b=d;n=q}}if(!n)return 9;const f=fit(n.x,n.z,n.c,n.s);return f?Math.abs((z-f.z)*f.c-(x-f.x)*f.s):9};
  const out:any[][]=[];for(const q of lane){if(!/^[NSGI]$/.test(q[0])){out.push(q);continue}const p=ring(q.slice(1));let run:Pt[]=[],cut=false;const runs:Pt[][]=[];p.forEach((b,i)=>{if(!i)return;const a=p[i-1],l=dist(a,b),n=Math.max(1,Math.ceil(l/.3));for(let k=i>1?1:0;k<=n;k++){const x=a[0]+(b[0]-a[0])*k/n,z=a[1]+(b[1]-a[1])*k/n,red=reds.has(Math.floor(x/2)*4096+Math.floor(z/2));if(off(x,z)<(red?.84:.22)){cut=true;if(run.length)runs.push(run);run=[]}else run.push([x,z])}});if(run.length)runs.push(run);if(!cut){out.push(q);continue}
    for(const r of runs)if(r.length>1&&lineLength(r)>1.6)out.push([q[0],...thin(r).flatMap(e=>[e[0]*10,e[1]*10])])}
  return out.map(q=>{const red=Q.test(q[0]);if(!red&&!Y.test(q[0]))return q;const p=ring(q.slice(1));if(p.length<2)return q;const L=lineLength(p),n=Math.max(1,Math.round(L/2.5)),pts:{x:number;z:number;h:number}[]=[];let d=0,i=1;for(let k=0;k<=n;k++){const t=L*k/n;while(i<p.length-1&&d+dist(p[i-1],p[i])<t){d+=dist(p[i-1],p[i]);i++}const a=p[i-1],b=p[i],l=dist(a,b)||1,u=(t-d)/l;pts.push({x:a[0]+(b[0]-a[0])*u,z:a[1]+(b[1]-a[1])*u,h:Math.atan2(b[0]-a[0],-(b[1]-a[1]))})}
    const F_=pts.map(a=>{const[c,s]=dir(a.h);return fit(a.x,a.z,c,s)});let side=0;/* Asked some way up and down the road as well, as the kerb stops at side roads. */if(red)for(const f of F_)if(f)for(const e of[-36,-18,0,18,36]){const X=f.x+f.c*e,Z=f.z+f.s*e;let r=1,l=1;while(r<10&&m.road(X-f.s*r,Z+f.c*r))r+=.5;while(l<10&&m.road(X+f.s*l,Z-f.c*l))l+=.5;if(r<10||l<10)side+=Math.sign(l-r)}
    const o=red?.5*(side<0?-1:1):0,out:any[]=[q[0]];pts.forEach((a,k)=>{const f=F_[k];if(f)out.push((f.x-f.s*o)*10,(f.z+f.c*o)*10);else out.push(a.x*10,a.z*10)});return out})}
const stoneHash=(x:number,z:number)=>(Math.abs(Math.sin(x*12.9898+z*78.233))*43758.5453)%1;
/** `c` made lighter or darker by `k`, a touch warmer or cooler by `h`. `dirt` turns it towards road grime. */
function shade(c:number,k:number,h:number,dirt=false){const r=(c>>16&255)/255,g=(c>>8&255)/255,b=(c&255)/255,w=(h-.5)*.05,f=(v:number,t:number)=>Math.round(Math.min(1,Math.max(0,v*k+t))*255);return dirt?f(r*.92,.0)<<16|f(g*.9,0)<<8|f(b*.84,0):f(r,w)<<16|f(g,w*.3)<<8|f(b,-w)}
/** A strip of paint along a line, mitred at the corners. */
function stripe(mark:Stroke,p:Pt[],w:number){
  if(p.length<2)return;
  const A=offsetLine(p,-w/2),B=offsetLine(p,w/2);
  for(let i=1;i<p.length;i++){
    const l=dist(p[i-1],p[i]);
    if(l<.02)continue;
    const n=Math.ceil(l/8);
    const at=(q:Pt[],t:number):Pt=>[q[i-1][0]+(q[i][0]-q[i-1][0])*t,q[i-1][1]+(q[i][1]-q[i-1][1])*t];
    for(let k=0;k<n;k++){
      const u=k/n,v=(k+1)/n;
      mark(at(A,u),at(B,u),at(B,v),at(A,v))
    }
  }
}
function markings(t:Pick<RawTile,'lane'|'arrow'>,pen:Pen,mark:Stroke,k?:Kerbs){
  pen.use(paint,WHITE,false);
  for(const q of t.lane??[]){
    const code=String(q[0]),s=STYLE[code]??STYLE.F;
    if(s.skip)continue;
    const path=ring(q.slice(1)),line=code==='N'?path:round(path); // Keep yellow box corners sharp.
    if(line.length<2)continue;
    pen.tint(s.c);
    const lines=k?k.fit(line,(s.zig??0)+(s.two??0)/2+s.w/2):[line];
    for(let p of lines){
      if(s.zig){
        const o:Pt[]=[];
        let j=0;
        for(const a of along(p,1)){
          const [c,n]=dir(a.h+Math.PI/2),e=j++&1?1:-1;
          const f=e*(k?k.swing(a.x,a.z,c*e,n*e,s.zig,(s.two??0)/2+s.w/2+.03):s.zig);
          o.push([a.x+c*f,a.z+n*f])
        }
        p=o
      }
      for(const L of s.two?[offsetLine(p,-s.two/2),offsetLine(p,s.two/2)]:[p]){
        if(!s.dash){stripe(mark,L,s.w);continue}
        for(const a of along(L,s.dash+s.gap!,s.dash/2)){
          const [c,n]=dir(a.h),e=s.dash/2,u=-n*s.w/2,v=c*s.w/2;
          const at=(t:number,k:number):Pt=>[a.x+c*t+u*k,a.z+n*t+v*k];
          mark(at(-e,-1),at(-e,1),at(e,1),at(e,-1))
        }
      }
    }
  }
  const A=t.arrow??[];
  for(let n=0;n<A.length;n+=4)arrow(pen,A[n]/10,A[n+1]/10,A[n+2]*Math.PI/180,String(A[n+3]),mark)
}
/** Lane lines, arrows and lamps that stand on the flyovers actually built here. */
function decks(t:RawTile,paved:RoadDeck[],pen:Pen,w:World){
  if(!paved.length||!t.lane2&&!t.arrow2&&!t.lamp2)return;
  const roads=paved.filter(o=>CAR.test(o.r.cls));
  if(!roads.length)return;
  if(t.lane2?.length||t.arrow2?.length)markings({lane:t.lane2,arrow:t.arrow2},pen,deckPaint(pen,roads));
  if(t.i===-33&&t.j===-10){
    const north=roads.find(o=>o.r.id==='w452645234'),south=roads.find(o=>o.r.id==='w539753840');
    if(north&&south){
      // A low, mountable central kerb carries the lamp over the canal.
      const line:Pt[]=[[87,392.43],[93.9,392.6],[100.3,392.6],[106.8,392.58],[113.2,392.47]];
      const ys=line.map(p=>Math.max(nearY(north.line,north.ys,...p),nearY(south.line,south.ys,...p))+.14);
      pen.use('granite',0xb8b4a9);
      for(let i=1;i<line.length;i++){
        const [x,z]=line[i-1],[u,v]=line[i];
        pen.beam([x,ys[i-1],z],[u,ys[i],v],.6,.27)
      }
      w.addStrip(line,.6,ys,.27)
    }
  }
  const L=t.lamp2;
  if(!L?.length)return;
  const byRoad=new Map(roads.map(o=>[o.r,o]));
  const over=new RoadGrid([...byRoad.keys()],()=>true);
  for(let n=0;n<L.length;n+=2){
    const X=L[n]/10,Z=L[n+1]/10,q=over.near(X,Z,16);
    if(!q||!inside(X,Z)||q.d>q.r.width/2+5)continue;
    // Place the foot on the same parapet we chose for the head, including at stacked junctions.
    const {line,ys,W}=byRoad.get(q.r)!;
    const e=Math.min(1,(W-.6)/(q.d||1)),x=q.x+(X-q.x)*e,z=q.z+(Z-q.z)*e,Y=nearY(line,ys,x,z);
    column(pen,x,Y,z,q.d>.3?Math.atan2(q.x-x,-(q.z-z)):q.h+Math.PI/2,10,2,q.d<.8);
    w.addPost(x,z,.14,Y-.5,Y+10)
  }
}
/** Bays of open-air car parks: white lines between the lots. */
function carParks(d:RegionData,pen:Pen,y:H,wear:Wear){pen.use(paint,WHITE,false);for(const a of d.areas)if(a.kind==='parking')bays(a,d,(x,z,h,n)=>{const f=frame(x,0,z,h),P=(u:number,v:number):V=>{const q=f(u,0,v);q[1]=y(q[0],q[2])+.02;return q},/* Out into the aisle is negative here. */at=(u:number,v:number):Pt=>{const q=f(u,0,-v);return[q[0],q[2]]},e=n*61.7%1,g=n*23.3%1;
  // Some lines were painted last year, others are nearly gone. Two bays in three have drops of oil under where an engine stands.
  pen.tint(shade(WHITE,.52+.48*Math.sqrt(e),.5));for(const u of[-1.25,1.25])pen.flat(P(u-.05,-2.4),P(u+.05,-2.4),P(u+.05,2.4),P(u-.05,2.4));pen.flat(P(-1.25,2.35),P(1.25,2.35),P(1.25,2.45),P(-1.25,2.45));
  if(g<.66)wear.oil(...at((e-.5)*.5,g<.45?-1.35:1.25),.55+.5*e);if(e<.30)wear.swing(at,g<.33?-1:1,1.1+1.2*g);/* Now and then the aisle in front was dug up and filled again. */if(e>.95){const o=-4.6-1.4*g;wear.mend((u,v)=>at(u,v+o),1.1+2.6*g,.5+(n*7.7%1)*1.1,g)}})}
/** Lane arrows, 4 m long on ordinary roads. L left, S straight, R right, U turn back. */
const WAYS:Record<string,string>={A:'R',B:'SL',C:'SR',D:'S',E:'L',F:'LR',G:'l',H:'r',I:'SLR',J:'SR',K:'R',L:'SL',M:'SR',N:'S',O:'L',P:'LR',Q:'U'};
function arrow(pen:Pen,x:number,z:number,h:number,code:string,mark:Stroke){
  const w=WAYS[code];if(!w)return;
  pen.tint(code==='J'?YELLOW:WHITE);
  const s=Math.sin(h),c=Math.cos(h),P=(u:number,v:number):Pt=>[x+c*u+s*v,z+s*u-c*v];
  const bar=(a:Pt,b:Pt,t:number)=>{
    const l=dist(a,b),n=-(b[1]-a[1])/l*t/2,k=(b[0]-a[0])/l*t/2;
    mark(P(a[0]+n,a[1]+k),P(a[0]-n,a[1]-k),P(b[0]-n,b[1]-k),P(b[0]+n,b[1]+k),h)
  };
  const head=(a:Pt,q:number,l:number,t:number)=>{
    const f=Math.sin(q),e=Math.cos(q);
    mark(P(a[0]+f*l,a[1]+e*l),P(a[0]+e*t,a[1]-f*t),P(a[0]-e*t,a[1]+f*t),undefined,h)
  };
  const straight=w.includes('S');if(w==='l'||w==='r'){const k=w==='l'?-1:1;bar([-k*.5,-2],[k*.25,.7],.18);head([k*.25,.7],k*.27,1.3,.42);return}if(w==='U'){bar([.45,-2],[.45,1.2],.16);bar([.53,1.2],[-.53,1.2],.16);bar([-.45,1.2],[-.45,-.2],.16);head([-.45,-.2],Math.PI,1,.38);return}
  bar([0,-2],[0,straight?.9:.55],.17);if(straight)head([0,.85],0,1.15,.36);for(const k of[-1,1]){if(!w.includes(k<0?'L':'R'))continue;const v=straight?-.6:.4;bar([0,v-.1],[k*.42,v+.32],.17);head([k*.36,v+.3],k*1.35,.75,.42)}}
/** Concrete kerbs, 150 mm high, their face to the road and turf or paving falling away behind. Black and white on dividers and at junction corners. */
function kerbs(t:RawTile,pen:Pen,y:H,m:RoadMask,cars:RoadGrid,r:()=>number,green:number[],wear:Wear){
  // Keep plants off crossings, footpaths and posts.
  const used=new Set<number>(),mark=(x:number,z:number,k=1)=>{for(let i=-k;i<=k;i++)for(let j=-k;j<=k;j++)used.add((Math.floor(x)+i)*4096+Math.floor(z)+j)},keep=(x:number,z:number)=>used.has(Math.floor(x)*4096+Math.floor(z));for(const c of t.cross??[])for(const a of along(ring(c),1))mark(a.x,a.z,2);for(const c of t.foot??[])for(const a of along(ring(c),1))mark(a.x,a.z);for(const l of[t.lamp,t.bollard,t.bus])for(let i=0;i<(l??[]).length;i+=2)mark(l![i]/10,l![i+1]/10);
  const low=(t as any).low as Set<string>|undefined;for(const k of t.kerb??[]){const p=ring(k);if(p.length<2)continue;const len=lineLength(p);
    // Which side is road: ask along the whole line, the majority wins.
    let R=0,L=0;const at=along(p,1.5,Math.min(.7,len/2));for(const a of at){const[c,s]=dir(a.h+Math.PI/2);for(const o of[.8,1.4]){if(m.road(a.x+c*o,a.z+s*o))R++;if(m.road(a.x-c*o,a.z-s*o))L++}}
    const s=R>=L?1:-1,both=Math.min(R,L)>at.length*1.2;let isle=0,turn=0;for(const a of at){const[c,q]=dir(a.h-s*Math.PI/2);for(const o of[2,3.5])if(m.road(a.x+c*o,a.z+q*o)){isle++;break}}for(let i=1;i<p.length-1;i++){const h0=Math.atan2(p[i][0]-p[i-1][0],-(p[i][1]-p[i-1][1])),h1=Math.atan2(p[i+1][0]-p[i][0],-(p[i+1][1]-p[i][1]));turn+=Math.abs(Math.atan2(Math.sin(h1-h0),Math.cos(h1-h0)))}
    const major=/primary|secondary|trunk/.test(cars.near(...p[p.length>>1],16)?.r.cls??''),zebra=R+L>0&&major&&(isle>at.length*.6||turn>.9&&len<40);
    const line:Pt[]=[];if(zebra){for(const a of along(p,1))line.push([a.x,a.z]);if(!line.length||dist(line[line.length-1],p[p.length-1])>.05)line.push(p[p.length-1])}else for(let i=0;i<p.length;i++){if(i){const l=dist(p[i-1],p[i]),n=Math.ceil(l/1.0);for(let q=1;q<n;q++)line.push([p[i-1][0]+(p[i][0]-p[i-1][0])*q/n,p[i-1][1]+(p[i][1]-p[i-1][1])*q/n])}line.push(p[i])}
    if(line.length<2)continue;/* Let down to the road over a stride where a driveway cuts it. */const cutA=low?.has(lowKey(k[0],k[1])),cutB=low?.has(lowKey(k[k.length-2],k[k.length-1])),drop=(j:number)=>Math.min(1,cutA?.1+dist(line[j],line[0])/1.1:1,cutB?.1+dist(line[j],line[line.length-1])/1.1:1);if(R+L)wear.kerb(line,s,cutA,cutB);if(both)wear.kerb(line,-s,cutA,cutB);const back=both?.17:.30,O=[.05,.02,-.02,-.15,-back].map(o=>offsetLine(line,o*s)),T_=both?[-.03,.125,.15,.15,-.03]:[-.03,.125,.15,.15,.012];
    // Precast stones a metre long, each its own shade, a little chipped and stained, with mortar between them and road grime along the foot.
    pen.use('kerb',CONC,false);const Q=(A:V,B:V,C:V,D:V)=>s>0?pen.quad(A,D,C,B):pen.quad(A,B,C,D),P=(j:number,o:number):V=>[O[o][j][0],y(line[j][0],line[j][1])+(T_[o]>.05?T_[o]*drop(j):T_[o]),O[o][j][1]],mid=(a:V,b:V,t:number):V=>[a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t,a[2]+(b[2]-a[2])*t];
    for(let i=1;i<line.length;i++){const h=stoneHash(line[i-1][0],line[i-1][1]),/* Grime comes and goes along the street: a stretch under trees is nearly black with algae, the next one is bare. */gr=.5+.5*Math.sin(line[i][0]*.19+Math.sin(line[i][1]*.13)*2.4+line[i][1]*.11),c=zebra?shade(i&1?0xc6c4bb:0x323332,(i&1?.80:.95)+.2*h-(i&1?.16*gr:0),h):shade(CONC,.80+.14*h+.10*(1-gr)-(h>.94?.1:0),.5+(h-.5)*.3);
      for(let q=0;q<4;q++){const A=P(i-1,q),B=P(i-1,q+1),C=P(i,q+1),D=P(i,q);if(q===0){const k=zebra?.30:.46,a=mid(A,B,k),d=mid(D,C,k);pen.tint(shade(c,.40+.14*(1-gr),h,true));Q(A,a,d,D);pen.tint(c);Q(a,B,C,d);continue}pen.tint(q===3&&!both?shade(0x7f7a6b,.74+.2*h-.16*gr,h,true):q===2?shade(c,1.02,h):c);Q(A,B,C,D)}
      if(dist(line[i-1],line[i])<.45)continue;const ux=(line[i][0]-line[i-1][0])/dist(line[i-1],line[i]),uz=(line[i][1]-line[i-1][1])/dist(line[i-1],line[i]),nx=O[0][i-1][0]-O[3][i-1][0],nz=O[0][i-1][1]-O[3][i-1][1],nl=Math.hypot(nx,nz)||1,J=(o:number,e:number):V=>{const p=P(i-1,o);return[p[0]+nx/nl*.004+ux*e,p[1]+.003,p[2]+nz/nl*.004+uz*e]};
      pen.use(fine,zebra?0x3a3a38:0x5e5b53,false);Q(J(0,-.008),J(1,-.008),J(1,.008),J(0,.008));Q(J(1,-.008),J(3,-.008),J(3,.008),J(1,.008));pen.use('kerb',CONC,false)}
    if(!both&&isle>at.length*.6&&len>6){
      // Soil and turf between the kerbs of a divider. The ground sheet is too coarse for a strip this narrow.
      const I=offsetLine(line,-(back-.03)*s),K0=offsetLine(line,-(back+.75)*s),K1=offsetLine(line,-(back+.25)*s),Q1=offsetLine(line,-(back+1.2)*s);pen.use('turf',0x4f6030,false);for(let i=1;i<line.length;i++){const a=I[i-1],b=I[i],K=m.road(...Q1[i])||m.road(...Q1[i-1])?K1:K0,c=K[i],e=K[i-1];if(m.road((c[0]+e[0])/2,(c[1]+e[1])/2)||m.road(...c)||m.road(...e))continue;pen.tint([0x4f6030,0x56652f,0x5a6236][Math.floor(stoneHash(Math.floor(a[0]/8),Math.floor(a[1]/8))*3)]);const P=(q:Pt):V=>[q[0],y(...q)+.07,q[1]];pen.flat(P(a),P(b),P(c),P(e))}
      if(major&&len>14)for(const a of along(p,1.05,1.5)){const q=(Math.abs(Math.sin(a.x*12.9+a.z*78.2))*43758.5)%1,[c,e]=dir(a.h-s*Math.PI/2),o=.95+.3*q,x=a.x+c*o,z=a.z+e*o;if(a.d>len-2||m.road(x,z)||m.road(x+c*.7,z+e*.7)||keep(x,z))continue;const Y=y(x,z),H=.36+.2*q,kind=Math.sin((a.x+a.z)*.09)>.8?1:0;pen.use('fabric',kind&&q>.5?0x4a3a2c:q>.5?0x35491f:0x2c401c,false);pen.bar([x,Y-.05,z],[x+.04,Y+H*.55,z],.22,.32,6);pen.bar([x+.04,Y+H*.55,z],[x,Y+H,z+.04],.32,.08,6,true);green.push(x,Y+.03,z,kind?.4+.14*q:.58+.16*q,kind,(Math.floor((a.x+a.z)/24)*.377%1+1)%1)}}
    if(both||R+L===0)continue;
    // Gully gratings in the channel, and a covered drain behind the kerb of quieter roads.
    for(const a of along(p,21,4+r()*12)){const[c,q]=dir(a.h+s*Math.PI/2),X=a.x+c*.2,Z=a.z+q*.2;pen.use(paint,0x262624,false);const f=frame(X,y(X,Z)+.016,Z,a.h);pen.tint(0x4b4a46);pen.flat(f(-.17,-.002,-.36),f(.17,-.002,-.36),f(.17,-.002,.36),f(-.17,-.002,.36));pen.tint(0x262624);pen.flat(f(-.14,.004,-.32),f(.14,.004,-.32),f(.14,.004,.32),f(-.14,.004,.32));pen.tint(0x4e4e4a);for(let i=0;i<9;i++){const v=-.28+i*.07;pen.flat(f(-.13,.011,v-.016),f(.13,.011,v-.016),f(.13,.011,v+.016),f(-.13,.011,v+.016))}}
    if(len<14||major||isle>at.length*.2)continue;pen.use('concrete',CONC,false);let n=0;for(const a of along(p,.92,.5)){const[c,q]=dir(a.h-s*Math.PI/2),X=a.x+c*.95,Z=a.z+q*.95;if(m.road(X+c*.4,Z+q*.4)||m.road(X,Z))continue;n++;const f=frame(X,y(X,Z)+.045,Z,a.h);const grate=n%14===7;pen.tint(grate?0x262725:shade([0x8d8a82,0x928f87,0x888680][(n*7+(a.x|0))%3],.86+.14*stoneHash(a.x,a.z)-.10*Math.sin(a.x*.21+a.z*.16),.5));pen.flat(f(-.3,0,-.45),f(.3,0,-.45),f(.3,0,.45),f(-.3,0,.45));
      // A galvanised grating every so often: a frame and flat bars, with the dark of the drain between them.
      if(grate){pen.tint(0x6f7476);for(const[u0,u1,v0,v1]of[[-.3,.3,-.45,-.41],[-.3,.3,.41,.45],[-.3,-.26,-.45,.45],[.26,.3,-.45,.45]])pen.flat(f(u0,.018,v0),f(u1,.018,v0),f(u1,.018,v1),f(u0,.018,v1));pen.tint(0x6a6e70);for(let v=-.39;v<.4;v+=.05)pen.flat(f(-.26,.014,v),f(.26,.014,v),f(.26,.014,v+.034),f(-.26,.014,v+.034))}}}}
/** A bench: a granite foot at each end and a seat of slats, facing `h`. */
function bench(pen:Pen,x:number,Y:number,z:number,h:number,w:World){const f=frame(x,Y,z,h);pen.use('granite',0x8c8a84);for(const u of[-.7,.7]){const p=f(u,0,0);pen.box(p[0],p[1],p[2],.12,.42,.42,h)}pen.use('timber',0x7a5a3c);for(const v of[-.14,0,.14]){const p=f(0,.42,v);pen.box(p[0],p[1],p[2],1.7,.035,.1,h)}pen.use('metal',0x3c3f40);for(const v of[.2]){const p=f(0,.46,v);pen.box(p[0],p[1],p[2],1.7,.32,.04,h)}w.addPost(x,z,.5,Y-1,Y+.8)}
/** Streets whose furniture src/areas/town sets out by hand. */
const DRESSED=/^(Merlion Park|Fullerton Promenade|Jubilee Bridge|Pagoda Street|Trengganu Street|Smith Street|Sago Street|Haji Lane|Bussorah Street|Campbell Lane)$/;
const beside=(p:number[],x:number,z:number,w:number)=>{for(let i=2;i<p.length;i+=2){const a=p[i-2],b=p[i-1],u=p[i]-a,v=p[i+1]-b,t=Math.max(0,Math.min(1,((x-a)*u+(z-b)*v)/(u*u+v*v)));if(Math.hypot(x-a-u*t,z-b-v*t)<w)return true}return false};
// Park outlines can run across paths, reservoirs and even out to sea.
// Test the supports of the furniture and the space occupied by its collision post.
function parkSpace(d:RegionData,foot:number[][],paved:RoadDeck[],fences:ReturnType<typeof rails>){
  const water=d.areas.filter(a=>/^(water|river|canal|basin|lake|reservoir|pool|swimming_pool|fountain)$/.test(a.kind));
  const wet=(x:number,z:number)=>!d.land.some(l=>inRing(x,z,l))||water.some(a=>inRing(x,z,a));
  const paths=d.roads.filter(r=>!r.bridge&&!r.tunnel&&(r.layer??0)>=0&&/^(footway|path|steps|pedestrian|cycleway|track|bridleway)$/.test(r.cls));
  return (x:number,z:number,Y:number,h:number,k:number)=>{
    const [u,v,post,top]=k<.38?[.76,.21,.5,.8]:k<.6?[.22,.22,.32,1]:[.625,.625,.75,.6];
    if(wet(x,z))return false;
    const at=frame(x,0,z,h);
    for(const a of [-u,u])for(const b of [-v,v]){
      const [X,,Z]=at(a,0,b);
      if(wet(X,Z))return false
    }
    // Test the full seat and rim against the same runs that survive the gate cuts.
    const c=Math.cos(h),s=Math.sin(h);
    const crosses=(lines:Pt[][],guard:boolean)=>{
      // The folded beam passes below the bin lid. The lower green rail has a radius of 18 mm.
      const pad=guard?.1:.018,bin=guard?.22:.25;
      const U=(k<.38?.85:k<.6?bin:u)+pad,V=(k<.38?.22:k<.6?bin:v)+pad;
      for(const p of lines)for(let i=1;i<p.length;i++){
        const a=p[i-1],b=p[i];
        if(segDist(x,z,a,b)>1)continue;
        // Separating axes of the turned rectangle and the fence segment.
        const ax=a[0]-x,az=a[1]-z,bx=b[0]-x,bz=b[1]-z;
        const A=c*ax+s*az,B=s*ax-c*az,C=c*bx+s*bz,D=s*bx-c*bz;
        if(Math.abs(A+C)>2*U+Math.abs(A-C)||Math.abs(B+D)>2*V+Math.abs(B-D)||
           Math.abs(A*D-B*C)>U*Math.abs(B-D)+V*Math.abs(A-C))continue;
        const dx=bx-ax,dz=bz-az,t=clamp(-(ax*dx+az*dz)/(dx*dx+dz*dz||1),0,1);
        // Uprights follow the ground. The folded beam spans its endpoints.
        const ground=guard?(1-t)*fences.y(...a)+t*fences.y(...b):fences.y(a[0]+dx*t,a[1]+dz*t);
        if(ground+(guard?.46:0)<=Y+top&&ground+(guard?.78:1.05)>=Y)return true
        // A post can reach the furniture even when the beam clears the rim.
        if(guard)for(const q of along(p,2,.1)){
          const X=q.x-x,Z=q.z-z;
          if(Math.abs(c*X+s*Z)>U||Math.abs(s*X-c*Z)>V)continue;
          const base=fences.y(q.x,q.z)-.05;
          if(base<=Y+top&&base+.8>=Y)return true
        }
      }
      return false
    };
    if(crosses(fences.rails,false)||crosses(fences.guards,true))return false;
    // Surveyed footpaths are 1.9 m wide and packed in decimetres.
    const clear=post+.32;
    if(foot.some(p=>beside(p,x*10,z*10,10*Math.max(.95,clear))))return false;
    for(const r of paths){
      const limit=Math.max(r.width/2,clear);
      if(r.pts.some((b,i)=>i>0&&segDist(x,z,r.pts[i-1],b)<limit))return false
    }
    for(const {line,ys,W} of paved){
      if(!line.some((b,i)=>i>0&&segDist(x,z,line[i-1],b)<W))continue;
      const deck=nearY(line,ys,x,z);
      if(deck>=Y-1&&deck<=Y+top)return false
    }
    return true
  }
}
/** Pedestrian streets and plazas, used: benches, bins and planters along them, bollards where cars could get in. */
function plazas(d:RegionData,pen:Pen,y:H,m:RoadMask,w:World,green:number[],open:Space,foot:number[][],paved:RoadDeck[],fences:ReturnType<typeof rails>){const low=d.buildings.filter(b=>b.minH<3).map(b=>({b,k:box(b.poly)})),indoors=(x:number,z:number)=>low.some(q=>x>q.k.x0-1&&x<q.k.x1+1&&z>q.k.z0-1&&z<q.k.z1+1&&[[0,0],[.8,0],[-.8,0],[0,.8],[0,-.8]].some(e=>inPoly(x+e[0],z+e[1],q.b.poly)));
  const walks=d.roads.filter(r=>r.cls==='pedestrian'&&DRESSED.test(r.name??'')).map(r=>r.pts.flat());
  const ord=d.roads.some(r=>r.id==='w688756545');
  const beach=d.roads.find(r=>r.id==='w42064048')?.pts.slice(0,2).flat();
  let space:ReturnType<typeof parkSpace>|undefined;
  const put=(x:number,z:number,h:number,k:number,source?:RegionData['areas'][number])=>{if(beach&&beside(beach,x,z,2.4)||!inside(x,z)||m.road(x,z)||!open(x,z,k>=.38&&k<.6?.32:.91)||indoors(x,z)||walks.some(p=>beside(p,x,z,7)))return;const Y=y(x,z);
    if(ord&&ordApron(x,z))return;
    if(source?.kind==='park'&&!(space??=parkSpace(d,foot,paved,fences))(x,z,Y,h,k))return;
    if(k<.38)bench(pen,x,Y,z,h,w);else if(k<.6)bin(pen,x,Y,z,h,w);else{
      // The north landing slopes under the planter. Extend its base to the low corner without moving the rim.
      let skirt=0;
      if(source?.id==='w176274033'){
        const corner=frame(x,Y,z,h);
        for(const u of [-.625,.625])for(const v of [-.625,.625]){
          const [X,,Z]=corner(u,0,v);
          skirt=Math.max(skirt,Y-y(X,Z))
        }
        // Ignore variation within the 15 mm near-mesh tolerance and tuck the base 2 cm into steeper slopes.
        skirt=skirt>.015 ? skirt+.02 : 0
      }
      pen.use('granite',0x8f8c85);pen.box(x,Y-skirt,z,1.25,.55+skirt,1.25,h);pen.use('fabric',0x2f2a22,false);pen.box(x,Y+.55,z,1.12,.02,1.12,h);green.push(x,Y+.56,z,.5+.2*k,0,k*7%1);w.addPost(x,z,.75,Y-1,Y+.6)}};
  for(const r of d.roads){if(r.cls!=='pedestrian'||r.tunnel||r.bridge||r.pts.length<2||DRESSED.test(r.name??''))continue;const W=(r.width||6)/2;if(W<2.2)continue;
    for(const a of along(r.pts,17,6)){const k=stoneHash(a.x,a.z),[c,s]=dir(a.h+Math.PI/2),e=k<.5?1:-1,o=Math.max(.9,W-1.1);put(a.x+c*o*e,a.z+s*o*e,a.h+(e>0?-Math.PI/2:Math.PI/2),k)}
    // Bollards across each end that meets a road.
    for(const[e,q]of[[r.pts[0],r.pts[1]],[r.pts[r.pts.length-1],r.pts[r.pts.length-2]]] as [Pt,Pt][]){if(!m.road(e[0],e[1])&&!m.road(e[0]+(e[0]-q[0])*.2,e[1]+(e[1]-q[1])*.2))continue;const l=dist(e,q)||1,ux=(q[0]-e[0])/l,uz=(q[1]-e[1])/l;let x=e[0],z=e[1];for(let k=0;k<14&&m.road(x,z);k++){x+=ux*.5;z+=uz*.5}x+=ux*.6;z+=uz*.6;if(!inside(x,z)||m.road(x,z))continue;pen.use(fine,0x55595b,false);for(let i=-W+.6;i<=W-.6;i+=1.5){const X=x-uz*i,Z=z+ux*i;if(m.road(X,Z))continue;const Y=y(X,Z);pen.pole(X,Y,Z,.9,.09,.09,8);w.addPost(X,Z,.12,Y-1,Y+.9)}}}
  for(const a of d.areas){
    if(a.id===floatingPlatform.id){
      // Bedok Reservoir. Only the broad western bay has room for seats and planters.
      const Y=floatingPlatform.y,h=Math.atan2(5.5,23.6),at=frame(258,Y,76.9,h);
      for(const u of [-8,0,8]){
        const [x,,z]=at(u,0,0);
        pen.use('timber',0x81634c).box(x,Y,z,1.75,.62,1.35,h);
        pen.use('fabric',0x332d22,false).box(x,Y+.62,z,1.6,.025,1.2,h);
        green.push(x,Y+.64,z,.96,0,.45+u*.04);
        w.addPost(x,z,.87,Y-.1,Y+.65)
      }
      for(const u of [-4,4]){
        const [x,,z]=at(u,0,0);
        bench(pen,x,Y,z,h,w)
      }
      continue
    }
    const A=Math.abs(area(a.poly));
    if(A<600||a.id==='w687917300'/* Merlion Park terrace */||!(/^(pedestrian|plaza)$/.test(a.kind)||a.kind==='park'&&A<20000))continue;
    const c=ccw(a.poly);
    for(const q of along([...a.poly,a.poly[0]],19,8)){
      const [cx,cz]=dir(q.h+c*Math.PI/2),x=q.x+cx*2.2,z=q.z+cz*2.2;
      if(!inPoly(x,z,a.poly))continue;
      put(x,z,q.h+c*Math.PI/2+Math.PI,stoneHash(q.z,q.x),a)
    }
  }
}
/** Some buildings are mapped a stride too far out and stand on the surveyed kerb, so their pavement is lost under them. They get a narrow one back:
    a slab with a kerb along the wall, wherever no lane or line runs that close. */
function aprons(t:RawTile,d:RegionData,pen:Pen,y:H,m:RoadMask,cars:RoadGrid,drive?:Float32Array){const busy=new Set<number>(),k=(x:number,z:number)=>Math.floor(x/.8)*4096+Math.floor(z/.8),mark=(x:number,z:number,r:number)=>{for(let i=-r;i<=r;i++)for(let j=-r;j<=r;j++)busy.add((Math.floor(x/.8)+i)*4096+Math.floor(z/.8)+j)};
  for(const q of t.lane??[])for(const a of along(ring(q.slice(1)),.7))mark(a.x,a.z,0);if(drive)for(let o=0;o<drive.length;){const n=drive[o],q=o+HEAD,p:Pt[]=[];for(let i=0;i<n;i++)p.push([drive[q+i*3],drive[q+i*3+2]]);o=q+n*3;for(const a of along(p,.8))mark(a.x,a.z,1)}
  const T_=.125;for(const b of d.buildings){if(b.minH>=1||b.h<2.5)continue;const p=b.poly,s=ccw(p);for(let i=0;i<p.length;i++){const a=p[i],e=p[(i+1)%p.length],l=dist(a,e);if(l<3||!inside((a[0]+e[0])/2,(a[1]+e[1])/2))continue;const ux=(e[0]-a[0])/l,uz=(e[1]-a[1])/l,nx=uz*s,nz=-ux*s,n=Math.max(1,Math.round(l)),ok:number[]=[];
      for(let q=0;q<n;q++){const v=(q+.5)/n*l,X=a[0]+ux*v,Z=a[1]+uz*v,P=(o:number):Pt=>[X+nx*o,Z+nz*o],r=cars.near(...P(3),13);const free=(o:number)=>!busy.has(k(...P(o)));/* How wide: a full stride, or a ledge where a lane runs close. */ok.push(![.4,1.4,2.6,5].every(o=>m.road(...P(o)))||!r||!/primary|secondary|tertiary|residential|unclassified/.test(r.r.cls)||!free(.3)||!free(.8)?0:free(1.5)?1.25:.7)}
      for(let q=0;q<n;q++){if(!ok[q])continue;const D=ok[q];let r=q;while(r<n&&ok[r]===D)r++;if(r-q>=2){const v0=q/n*l,v1=r/n*l,V=(v:number,o:number,h:number):V=>{const X=a[0]+ux*v+nx*o,Z=a[1]+uz*v+nz*o;return[X,y(X,Z)+h,Z]},face=(A:V,B:V,C:V,E:V)=>s>0?pen.quad(A,B,C,E):pen.quad(E,C,B,A);
          for(let g=q;g<r;g++){const u=g/n*l,w=(g+1)/n*l,h=stoneHash(a[0]+u,a[1]);pen.use('granite',0xa19c90);pen.tint(shade(0xa19c90,.93+.1*h,h));pen.flat(V(u,-.1,T_+.012),V(w,-.1,T_+.012),V(w,D-.16,T_+.012),V(u,D-.16,T_+.012));pen.use('concrete',0xb0aca1);pen.tint(shade(CONC,.89+.13*h,h));pen.flat(V(u,D-.16,T_+.014),V(w,D-.16,T_+.014),V(w,D-.02,T_+.014),V(u,D-.02,T_+.014));face(V(u,D+.02,-.03),V(w,D+.02,-.03),V(w,D-.02,T_+.014),V(u,D-.02,T_+.014))}
          for(const[v,f]of[[v0,1],[v1,-1]] as [number,number][]){const A=V(v,-.1,-.03),B=V(v,D,-.03),C=V(v,D-.02,T_+.014),E=V(v,-.1,T_+.014);pen.tint(CONC);if(s*f>0)pen.quad(B,A,E,C);else pen.quad(A,B,C,E)}}q=r}}}}
/** Round iron covers in the wheel path, every forty metres or so. */
function covers(d:RegionData,pen:Pen,y:H,m:RoadMask){pen.use(paint,0x3f3f3d,false);for(const r of d.roads){if(!CAR.test(r.cls)||r.tunnel||r.bridge)continue;for(const a of along(r.pts,43,11+(Math.abs(r.pts[0][0]*7+r.pts[0][1]*3)%20))){const[c,s]=dir(a.h+Math.PI/2),x=a.x+c*1.1,z=a.z+s*1.1;if(!inside(x,z)||!m.road(x,z)||!m.road(x+c*.6,z+s*.6))continue;const Y=y(x,z);
  const n=20,P=(i:number,q:number):V=>{const[u,v]=dir(i*2*Math.PI/n);return[x+u*q,Y+.021,z+v*q]},g=stoneHash(x,z),lid=shade(0x3b3a37,.85+.35*g,.5);/* Rows of raised studs, worn pale by tyres, with dirt between them; round the lid the gap, the frame, and a collar of newer asphalt. */
  const stud=shade(0x716f69,.9+.2*g,.3);for(const[q0,q1,c,e]of[[0,.045,stud],[.045,.075,lid],[.075,.125,stud,lid],[.125,.150,lid],[.150,.205,lid,stud],[.205,.225,lid],[.225,.280,stud,lid],[.280,.298,0x121211],[.298,.340,0x7d7a73],[.340,.52,0x656461]] as [number,number,number,number?][])for(let k=0;k<n;k++){pen.tint(e!==undefined&&k&1?e:c);pen.flat(P(k,q0),P(k,q1),P(k+1,q1),P(k+1,q0))}}}}
/** The nearest spot off the asphalt, at most 1.2 m away. The survey is some years older than the kerbs in places. */
const settle=(m:RoadMask,x:number,z:number):Pt|null=>{if(!m.road(x,z))return[x,z];for(let q=.25;q<=1.2;q+=.25)for(let k=0;k<12;k++){const[a,b]=dir(k*Math.PI/6),X=x+a*q,Z=z+b*q;if(!m.road(X,Z)){const u=X+a*.4,v=Z+b*.4;return m.road(u,v)?[X+a*.15,Z+b*.15]:[u,v]}}return null};
/** Leaves out points that bend a line by less than 4 cm, but keeps one every 8 m for the ground. */
function thin(p:Pt[]){const o=[p[0]];for(let i=1;i<p.length-1;i++){const a=o[o.length-1],b=p[i+1];if(dist(a,b)>8||segDist(p[i][0],p[i][1],a,b)>.04)o.push(p[i])}o.push(p[p.length-1]);return o}
/** Lines cut and nudged so that no part of them stands in a road. */
function offRoad(m:RoadMask,lines:Pt[][]){const out:Pt[][]=[];for(const l of lines){if(!along(l,1,.05).some(a=>m.road(a.x,a.z))){out.push(l);continue}let run:Pt[]=[];for(const a of[...along(l,1),{x:l[l.length-1][0],z:l[l.length-1][1]}]){const q=settle(m,a.x,a.z);if(q)run.push(q);else{if(run.length>2)out.push(run);run=[]}}if(run.length>2)out.push(run)}return out.map(thin)}
/** Railings open wherever a mapped footpath goes through them. */
const bankGates=new Set(['w546939880','w896423143','w1560426526','w1144244115','w1466144247','w992715607','w899817350','w753475089']);
function gates(t:RawTile,lines:Pt[][],bank=false){
  const F=(t.r??[]).filter(r=>/^(footway|cycleway|path|steps|pedestrian)$/.test(r.k)&&
    (!r.br||bank&&bankGates.has(r.id))&&!r.tn).map(r=>ring(r.p)).filter(p=>p.length>1),out:Pt[][]=[],G=1.5;
  for(const p of lines){const cuts:number[]=[];let d=0;const X0=Math.min(...p.map(q=>q[0])),X1=Math.max(...p.map(q=>q[0])),Z0=Math.min(...p.map(q=>q[1])),Z1=Math.max(...p.map(q=>q[1]));const near=F.filter(f=>f.some((a,i)=>{const b=f[i+1];return b&&Math.max(a[0],b[0])>=X0&&Math.min(a[0],b[0])<=X1&&Math.max(a[1],b[1])>=Z0&&Math.min(a[1],b[1])<=Z1}));if(!near.length){out.push(p);continue}
    for(let i=1;i<p.length;i++){const a=p[i-1],b=p[i],l=dist(a,b),rx=b[0]-a[0],rz=b[1]-a[1];for(const f of near)for(let k=1;k<f.length;k++){const c=f[k-1],sx=f[k][0]-c[0],sz=f[k][1]-c[1],D=rx*sz-rz*sx;if(Math.abs(D)<1e-6||Math.abs(D)<.35*l*Math.hypot(sx,sz))continue;const u=((c[0]-a[0])*sz-(c[1]-a[1])*sx)/D,v=((c[0]-a[0])*rz-(c[1]-a[1])*rx)/D;if(u>=0&&u<=1&&v>=0&&v<=1)cuts.push(d+u*l)}d+=l}
    if(!cuts.length){out.push(p);continue}const open=(q:number)=>cuts.some(c=>Math.abs(c-q)<G-1e-3),marks=[...new Set([0,d,...cuts.flatMap(c=>[c-G,c+G])])].filter(q=>q>=0&&q<=d).sort((a,b)=>a-b);const at=(q:number):Pt=>{let e=0;for(let i=1;i<p.length;i++){const l=dist(p[i-1],p[i]);if(e+l>=q||i===p.length-1){const k=l?clamp((q-e)/l,0,1):0;return[p[i-1][0]+(p[i][0]-p[i-1][0])*k,p[i-1][1]+(p[i][1]-p[i-1][1])*k]}e+=l}return p[0]};
    for(let i=1;i<marks.length;i++){const a=marks[i-1],b=marks[i];if(b-a<.4||open((a+b)/2))continue;const q:Pt[]=[at(a)];let e=0;for(let k=1;k<p.length-1;k++){e+=dist(p[k-1],p[k]);if(e>a+.05&&e<b-.05)q.push(p[k])}q.push(at(b));out.push(q)}}return out}
function rails(t:RawTile,pen:Pen,y:H,w:World,m:RoadMask){
  // Bayfront's east sidewalk replaces these ground rails at the landing.
  if(t.i===1&&t.j===-1&&t.rail)t={...t,rail:t.rail.flatMap(p=>{
    if(p.join()==='426,4316,411,4609')return [];
    if(p.slice(-6).join()==='412,4090,427,4301,426,4316')return [p.slice(0,-4)];
    return [p]
  })};
  // At Balestier the deck rail already follows the ramp. Keep the short
  // return to the bollards, without a second fence diagonally across it.
  if(t.i===0&&t.j===-7&&t.rail)t={...t,rail:t.rail.map(p=>
    p.join()==='705,110,712,98,652,42'?[705,110,712,98,713,95]:p)};
  // Keep the north guard up to the cycleway rail beside Yuan Ching Road.
  if(t.i===-30&&t.j===-13){
    // The deck rails replace the two fence lines in the river. Bring
    // the south guard back onto the bank and return both ends to the slab.
    const east='3928,2746,3921,2768,3906,2989,3912,3014',west='3657,2745,3642,2978',south='3635,2985,3529,2977';
    t={...t,rail:t.rail?.filter(p=>![east,west,south,'3711,2928,3708,2988'].includes(p.join())),
      guard:t.guard?.map(p=>{
        switch(p.join()){
          case east:return [3928,2746,3923,2761];
          case west:return [3653,2738,3663,2752];
          case south:return [3529,3004,3600,3005,3640,3006,3649,3013];
          default:return p
        }
      })}
  }
  // The two returns at Ord Bridge follow the stairs, above pavement level.
  if(t.i===-3&&t.j===-2&&t.rail)t={...t,rail:t.rail.filter(p=>
    p.join()!=='2201,3481,2192,3498,2216,3512,2206,3529'&&p.join()!=='2145,3448,2125,3480')};
  // Keep the fence beside the approach as it turns away from the bridge.
  if(t.i===14&&t.j===-22&&t.rail)t={...t,rail:t.rail.map(p=>
    p[0]===1556&&p[1]===1080&&p[2]===1507&&p[3]===1123?
      [1556,1080,1527,1123,1480,1200,...p.slice(6)]:p)};
  // This surveyed line runs down the sidewalk. The new deck has a rail on each side.
  if(t.i===29&&t.j===-23&&t.rail)t={...t,rail:t.rail.filter(p=>p.join()!=='797,1504,803,1505,824,1396,841,1306,837,1305')};
  // The BKE parapets are already built on the elevated carriageway.
  // Leave the two ground-level copies clear of Woodlands Centre Road below.
  if(t.i===-20&&t.j===-34&&t.rail)t={...t,rail:t.rail.flatMap(p=>{
    // Leave the lower footway open under both BKE parapets.
    if(p.join()==='4511,1938,4530,2057')return [[4511,1938,4523,2010],[4529,2051,4530,2057]];
    if(p.join()==='4462,2135,4439,2012')return [[4462,2135,4456,2102],[4448,2062,4439,2012]];
    if(p.join()==='5058,2664,5112,4253')return [[5058,2664,5062,2782],[5066,2884,5112,4253]];
    if(p.join()==='4977,2674,5032,4258')return [[4977,2674,4979,2740],[4983,2855,5032,4258]];
    return [p]
  })};
  const all=gates(t,offRoad(m,(t.rail??[]).map(ring).filter(p=>p.length>1)),true),near=(a:Pt,o:Pt[])=>all.some(p=>p!==o&&p.some(q=>dist(a,q)<2)),R=all.filter(p=>lineLength(p)>4||near(p[0],p)||near(p[p.length-1],p));let total=0;for(const p of R)total+=lineLength(p);const gap=clamp(total/4200,.17,.8);
  if(t.i===-30&&t.j===-13)for(const p of R){
    if(p[0][0]===393.9&&p[0][1]===301.4)p.unshift([390.78,301.48])
  }
  // End the bank fence at the outside rail of w724152090. Keep the
  // original picket spacing along the rest of the bank.
  if(t.i===9&&t.j===-21)for(const p of R){
    const n=p.length-1;
    if(p[n][0]===272.1&&p[n][1]===290.5&&p[n-1][0]===282.7&&p[n-1][1]===288.9)
      p[n]=[274,290.21]
  }
  // The elevated canal rail takes over from the bank fence at Victoria Bridge.
  if(t.i===1&&t.j===-5)for(let k=R.length-1;k>=0;k--){
    const p=R[k],a=p[0],b=p[p.length-1];
    if(a[0]===113.8&&a[1]===180.7||a[0]===114&&a[1]===177.5)R.splice(k,1);
    // Continue from the raised guard instead of running a second fence through the steps.
    else if(a[0]===116.3&&a[1]===177.7)p[0]=[120.65,174.11];
    else if(b[0]===113.8&&b[1]===180.7)p[p.length-1]=[97.26,196.2]
  }
  // At Gantral Mall end the fence on the two sides of the footbridge.
  if(t.i===6&&t.j===-11)for(const p of R){
    if(p[0][0]!==388.7||p[0][1]!==296.1)continue;
    p[0]=p[1][0]>388.7?[390.36,295.72]:[387.57,296.36]
  }
  // Stop the two Bukit Panjang fence returns at the station deck rail.
  if(t.i===-21&&t.j===-21)for(const p of R){
    if(p[0][0]===341.5&&p[0][1]===494.9)p.splice(1,p.length-1,[339.7,489.3]);
    if(p[0][0]===347.4&&p[0][1]===494.9){
      p.splice(2,p.length-2,[345.1,487.9]);
      R.push([[358.7,484.9],[361.6,493.4]])
    }
  }
  // International Road already has deck parapets. End the approach fence at the outer rail.
  if(t.i===-33&&t.j===-10)for(let i=R.length-1;i>=0;i--){
    const p=R[i];
    if(p.length!==2)continue;
    if(p[0][0]===89.9&&p[0][1]===398.6||p[0][0]===92.1&&p[0][1]===383.6)R.splice(i,1);
    else if(p[1][0]===114.7&&p[1][1]===383.8)p[1]=[113.5,383.07]
  }
  // Upper Boon Keng. The walkway has rails on both edges. The two
  // ground copies hang below the slab, with pickets on the river bed.
  if(t.i===2&&t.j===-7&&t.r?.some(r=>r.id==='w883644256'))
    for(let k=R.length-1;k>=0;k--){
      const p=R[k];
      if(p.length===2&&(p[0][0]===373&&p[0][1]===475.2&&p[1][0]===458.3&&p[1][1]===455.3||
        p[0][0]===457.3&&p[0][1]===460.8&&p[1][0]===373.4&&p[1][1]===478.4))R.splice(k,1)
    }
  // The north footbridge carries its own rails above the river.
  if(t.i===2&&t.j===-7)for(let k=R.length-1;k>=0;k--){
    const p=R[k];
    if(p.length===2&&(p[0][0]===464.3&&p[0][1]===424.4&&p[1][0]===368.6&&p[1][1]===448.4||
        p[0][0]===368.9&&p[0][1]===451&&p[1][0]===463.1&&p[1][1]===429.9))R.splice(k,1)
  }
  // Keep the Whampoa fence connected outside the cycleway turn.
  if(t.i===1&&t.j===-8)for(const p of R){
    if(p.length===3&&p[0][0]===272.5&&p[0][1]===84.4&&p[1]?.[0]===269.9){
      p[1]=[270.3,87.6];p[2]=[256.5,102.45]
    }
    if(p[0][0]===256.1&&p[0][1]===102.5)p[0]=[256.5,102.45]
  }
  // The Guillemard deck takes over from 18816 and meets the end of
  // 11760. Trim after spacing the pickets so other fences keep their pitch.
  if(t.i===7&&t.j===-7)for(const p of R){
    const k=p.findIndex(([x,z])=>x===480.7&&z===386.1);
    if(k>0&&p[k+1]?.[0]===478.1&&p[k+1][1]===380.9)p.length=k+1;
    if(p.at(-2)?.[0]===459.3&&p.at(-2)?.[1]===368.9&&Math.abs(p.at(-1)![0]-454.3)<.05)
      p[p.length-1]=[454.345,371.016]
  }
  // The survey clips railings before rounding to decimetres. A run can
  // begin on the east or south edge, or even round onto it in full.
  // Keep a run starting inside too, if a kerb moved its other end out.
  for(const p of R){pen.use('metal',GREEN);for(let i=1;i<p.length;i++){
    const a=p[i-1],e=p[i],x=(a[0]+e[0])/2,z=(a[1]+e[1])/2;
    if(!inside(a[0],a[1])&&(x<0||z<0||x>512||z>512))continue;
    const ya=y(...a),yb=y(...e);pen.bar([a[0],ya+1.05,a[1]],[e[0],yb+1.05,e[1]],.03,.03,5);pen.bar([a[0],ya+.16,a[1]],[e[0],yb+.16,e[1]],.018,.018,4);w.addWall(a,e,Math.min(ya,yb)-1,Math.max(ya,yb)+1.05,false)}
    for(const s of along(p,2,.05))if(inside(s.x,s.z))pen.bar([s.x,y(s.x,s.z)-.05,s.z],[s.x,y(s.x,s.z)+1.05,s.z],.03,.03,4);pen.use(rod,GREEN,false);for(const s of along(p,gap,gap/2)){const Y=y(s.x,s.z);pen.bar([s.x,Y+.16,s.z],[s.x,Y+1.03,s.z],0,0,3)}}
  // Steel crash barrier: a folded beam on posts.
  // Follow steep banks at post spacing. Each collider takes the height
  // of the second end of its beam.
  const graded=(path:Pt[])=>{
    const q=[path[0]];
    for(let i=1;i<path.length;i++){
      const a=path[i-1],b=path[i],n=Math.ceil(dist(a,b)/2);
      for(let j=1;j<n;j++)q.push([a[0]+(b[0]-a[0])*j/n,a[1]+(b[1]-a[1])*j/n]);
      q.push(b);
    }
    return q
  };
  let lines=(t.guard??[]).map(ring).filter(p=>p.length>1);
  const fixed:Pt[][]=[];
  if(t.i===-24&&(t.j===-13||t.j===-12)){
    // The kerb lies inside the Ulu Pandan hairpin. Keep the guard between
    // the path and the slip road, matching both clips across the seam.
    const north=t.j===-13;
    lines=lines.filter(([a,b])=>{
      if(north&&a[0]===310.6&&a[1]===504.4)return false; // reversed duplicate
      if(a[0]===306.6&&a[1]===(north?512:0)){
        fixed.push(graded(north?[[307.65,512],[311.45,504.4]]:
          [[307.65,0],[298.1,19.1],[292.1,26.6]]));
        return false
      }
      if(!north&&a[0]===316.1&&a[1]===0){
        fixed.push(graded([a,[313.8,4.6],[309.6,11.8]]));
        return false
      }
      return north||![a,b].some(([x,z])=>x===304.4&&z===4.1)
    });
  }
  // The surveyed PIE median crosses cells marked as road. Settling
  // the beams to the kerb there drops the middle of both barriers.
  const guards=gates(t,(t.i===19&&(t.j===-12||t.j===-13)||t.i===20&&t.j===-13)?lines.flatMap(p=>{
    const a=p[0],b=p[p.length-1];
    const median=t.j===-12&&(a[0]===265.8&&a[1]===0||b[0]===267.5&&b[1]===0);
    const runs=median?[p]:offRoad(m,[p]);
    if(t.i===19&&t.j===-13&&runs.length){
      if(a[0]===267.5&&a[1]===512)runs[0]=[...p.slice(0,3),...runs[0]];
      if(b[0]===265.8&&b[1]===512)runs[runs.length-1].push(b);
    }
    if(!median&&t.j===-12)return runs;
    return runs.map(path=>t.j===-13&&!path.some(([x,z])=>t.i===20?x<125&&z>175&&z<370:x>250&&z>290&&z<512)?
      path:graded(path));
  }):offRoad(m,lines));
  guards.push(...fixed);
  for(const p of guards){pen.use('metal',0x646b6d);const S=[[.78,0],[.7,.05],[.62,.01],[.54,.05],[.46,0]];for(const s of[-1,1]){const O=S.map(k=>offsetLine(p,s*(.05+k[1])));for(let i=1;i<p.length;i++)for(let k=0;k<4;k++){const P=(j:number,o:number):V=>[O[o][j][0],y(...p[j])+S[o][0],O[o][j][1]];const A=P(i-1,k),B=P(i-1,k+1),C=P(i,k+1),D=P(i,k);s>0?pen.quad(A,B,C,D):pen.quad(D,C,B,A)}}
    for(const s of along(p,2,.1)){const Y=y(s.x,s.z);pen.box(s.x,Y-.05,s.z,.07,.8,.11,s.h)}for(let i=1;i<p.length;i++)w.addWall(p[i-1],p[i],y(...p[i])-1,y(...p[i])+.8,false)}
  return {rails:R,guards,y}
}
let HEADS:number[]=[];
/** Small roads among landed houses have warm lamps of 3000 K. Every other road, expressways and housing estates included, is lit at 4000 K
    (Ministry of Transport, written reply on street lamp colour, November 2022). Tile-local metres. */
const LOW=new WeakMap<RawTile,(x:number,z:number)=>boolean>();
export function warmLamps(t:RawTile){let f=LOW.get(t);if(f)return f;const c=new Map<number,[number,number]>(),k=(x:number,z:number)=>Math.floor(x/40)*4096+Math.floor(z/40);for(const b of t.b??[]){if(!b.p?.length)continue;const low=/^(landed|bungalow)/.test(b.f??''),q=k(b.p[0]/10,b.p[1]/10),n=c.get(q)??c.set(q,[0,0]).get(q)!;/* One block of flats is as much of a street as three houses. */n[low?0:1]+=low?1:/hdb|condo|shop|office|mall/.test(b.f??'')?3:.5}
  LOW.set(t,f=(x,z)=>{let a=0,o=0;for(let i=-1;i<2;i++)for(let j=-1;j<2;j++){const n=c.get(k(x+i*40,z+j*40));if(n){a+=n[0];o+=n[1]}}return a>2&&a>o});return f}
/** Is this spot in the way of somebody on a path? A walker is .64 m across and the post .2. */
export function lampRoom(d:Pick<RegionData,'roads'>){
  const paths=d.roads.filter(r=>/^(footway|cycleway|path|pedestrian|steps|track)$/.test(r.cls)&&!r.tunnel&&!r.bridge).flatMap(r=>r.pts.slice(1).map((b,k)=>{
    const a=r.pts[k],w=.42;
    return{a,b,w,poly:[[Math.min(a[0],b[0])-w,Math.min(a[1],b[1])-w],[Math.max(a[0],b[0])+w,Math.max(a[1],b[1])+w]] as Pt[]}
  })),index=new PolyIndex(paths,16);
  return (x:number,z:number)=>index.near(x,z).some(q=>segDist(x,z,q.a,q.b)<q.w)
}
/** Lamps LTA's survey does not have, because others own them: along the paths of parks and estates and the drives between the blocks, in open car parks and
    bus interchanges. NParks lights the paths of its parks from 7 pm to 7 am, nature areas left dark (nparks.gov.sg/visit/parks, 'Lighting hours'). Each keeps
    its distance from every other lamp, `have` among them (x, z in metres). Four numbers each: x and z in decimetres, 0 for a white path lamp, 1 for a warm
    one, 2 for a car park post, and its heading in thousandths. */
export function ownLamps(t:RawTile,d:RegionData,have:number[],buses:number[]=[],yards:Pt[][]=[]){const kind=(k:RegExp)=>(t.a??[]).filter(a=>k.test(a.k)).map(a=>ring(a.p)),park=kind(/^(park|garden)$/),home=kind(/^residential$/),dark=kind(/^(wood|wetland|mangrove|scrub|water|river|canal|pond|golf_course|military|parking|pitch|pool)$/),lots=d.areas.filter(a=>a.kind==='parking'),out:number[]=[];if(!park.length&&!home.length&&!lots.length&&!buses.length&&!yards.length)return out;
  const K=(x:number,z:number)=>Math.floor(x/25)*4096+Math.floor(z/25),L=t.lamp??[],by=new Map<number,Pt[]>(),put=(p:Pt)=>{const k=K(...p);(by.get(k)??by.set(k,[]).get(k)!).push(p)};for(let i=0;i<L.length;i+=2)put([L[i]/10,L[i+1]/10]);for(let i=0;i<have.length;i+=2)put([have[i],have[i+1]]);
  const free=(x:number,z:number,r:number)=>{for(let i=-1;i<2;i++)for(let j=-1;j<2;j++)for(const p of by.get(K(x+i*25,z+j*25))??[])if((p[0]-x)**2+(p[1]-z)**2<r*r)return false;return true},houses=(t.b??[]).map(b=>{const p=ring(b.p);return{p,k:box(p)}}),built=(x:number,z:number)=>houses.some(q=>x>q.k.x0-.6&&x<q.k.x1+.6&&z>q.k.z0-.6&&z<q.k.z1+.6&&(inPoly(x,z,q.p)||inPoly(x+.5,z,q.p)||inPoly(x-.5,z,q.p)||inPoly(x,z+.5,q.p)||inPoly(x,z-.5,q.p))),add=(x:number,z:number,sort:number,h:number)=>{put([x,z]);out.push(Math.round(x*10),Math.round(z*10),sort,Math.round(h*1000))};
  // Car parks: between the backs of two rows, on the line between two bays, with a head over the aisle on either side.
  const post=(x:number,z:number,h:number,sort=2)=>{if(inside(x,z)&&free(x,z,sort>2?25:24)&&!built(x,z))add(x,z,sort,h)};
  // Bus yards: 10 m masts along the edge, clear of the ways in, then between the bays wherever the middle is still dark.
  for(const y of yards){if(Math.abs(area(y))<900)continue;const ways=d.roads.filter(r=>!r.tunnel&&!/foot|cycle|path|pedestrian|steps|track|corridor/.test(r.cls)),k=area(y)>0?1:-1;for(const a of along([...y,y[0]],4,2)){const[c,s]=dir(a.h+Math.PI/2),x=a.x-c*k*.9,z=a.z-s*k*.9;if(x<3||z<3||x>509||z>509||!inPoly(x,z,y)||ways.some(r=>r.pts.some((p,i)=>i>0&&segDist(x,z,r.pts[i-1],p)<(r.width||6)/2+.7)))continue;post(x,z,a.h+Math.PI/2,3)}}
 for(const a of lots)bays(a,d,(x,z,h)=>post(x+Math.cos(h)*1.25-Math.sin(h)*2.55,z+Math.sin(h)*1.25+Math.cos(h)*2.55,h));for(let i=0;i<buses.length;i+=4){const h=buses[i+2]*Math.PI/180;for(const[u,v]of[[1.9,-6.9],[-1.9,-6.9],[1.9,6.9]])post(buses[i]/10+Math.cos(h)*u+Math.sin(h)*v,buses[i+1]/10+Math.sin(h)*u-Math.cos(h)*v,h,3)}
  const crossed=lampRoom(d);
  if(park.length||home.length)for(const r of t.r??[]){const drive=r.k==='service';if(!drive&&!/^(footway|cycleway|pedestrian)$/.test(r.k)||r.tn||r.br)continue;for(const a of along(ring(r.p),6,10)){
    // The lower paths pass directly below two elevated forks. Set the
    // Sensoryscape light farther back and the Thomson light across the path.
    // Move the source point so the stem, collider and light stay together.
    const[c,s]=dir(a.h+Math.PI/2);
    let e=(r.w??(drive?5:2.5))/2+(drive?.9:.45);
    if(t.i===-9&&t.j===6&&r.id==='w1162545215'&&a.d===100)e=3.3;
    if(t.i===-6&&t.j===-18&&r.id==='w585614288'&&a.d===10)e=-e;
    // This path leaves Punggol Point Walk at a shallow angle, so its first lamp goes on the seaward side.
    if(t.i===11&&t.j===-30&&r.id==='w374843003'&&a.d===10)e=-e;
    let x=a.x+c*e,z=a.z+s*e;
    // Beside this stretch can be the middle of the next one. Then the lamp goes on the other side, or nowhere.
    if(crossed(x,z)){
      x=a.x-c*e;z=a.z-s*e;
      if(crossed(x,z))continue
    }
    if(!inside(x,z)||!free(x,z,22))continue;
    const P=park.some(q=>inPoly(x,z,q));
    if(!P&&!home.some(q=>inPoly(x,z,q))||dark.some(q=>inPoly(x,z,q))||built(x,z))continue;
    add(x,z,P||warmLamps(t)(x,z)?1:0,a.h)}}return out}
/** One lamp post, its arm along heading h. */
function column(pen:Pen,x:number,Y:number,z:number,h:number,H:number,arm:number,two:boolean,warm=false){pen.use('metal',GAL);pen.pole(x,Y-.1,z,1.2,.12,.115,8);pen.bar([x,Y+1.1,z],[x,Y+H-.4,z],.095,.05,7);const f=frame(x,Y,z,h);pen.box(...f(0,.45,.115),.13,.42,.02,h);
    for(const e of two?[1,-1]:[1]){pen.bar(f(0,H-.45,0),f(0,H-.08,.45*e),.045,.042,5);pen.bar(f(0,H-.08,.45*e),f(0,H,arm*e),.042,.035,5);const a=f(0,H-.03,(arm+.36)*e);pen.box(a[0],a[1],a[2],.27,.07,.78,h);pen.use('emissive',warm?0xffd9a4:0xfff4e4,false);const u=f(0,H-.04,(arm+.4)*e);const g=frame(u[0],u[1],u[2],h);pen.quad(g(-.1,0,-.27),g(-.1,0,.27),g(.1,0,.27),g(.1,0,-.27));HEADS.push(u[0],u[1]-.06,u[2],warm?1:0);pen.use('metal',GAL)}return f}
/** Slim posts, 4.2 m, with a round flat lamp on top, along the paths. In car parks, 7 m columns with a head over the aisle on either side. */
function ownPosts(t:RawTile,pen:Pen,y:H,m:RoadMask,w:World){const L=(t as any).own as number[]|undefined??[];for(let n=0;n<L.length;n+=4){const x=L[n]/10,z=L[n+1]/10,Y=y(x,z);if(L[n+2]>1){const H=L[n+2]===3?10:7;column(pen,x,Y,z,L[n+3]/1000,H,.75,true);w.addPost(x,z,.14,Y-1,Y+H);continue}if(!punggolLamp(t.i,t.j,x,z)||m.road(x,z)||m.road(x+.4,z)||m.road(x-.4,z)||m.road(x,z+.4)||m.road(x,z-.4))continue;pen.use('metal',0x5c6162);pen.pole(x,Y-.1,z,.5,.085,.08,8);pen.bar([x,Y+.4,z],[x,Y+4.1,z],.05,.04,6);pen.pole(x,Y+4.2,z,.07,.24,.20,10);
    pen.use('emissive',L[n+2]?0xffd9a4:0xfff4e4,false);const P=(k:number):V=>{const[a,b]=dir(k*Math.PI/4);return[x+a*.19,Y+4.19-k%2*.002,z+b*.19]};pen.quad(P(0),P(2),P(4),P(6));pen.quad(P(1),P(3),P(5),P(7));HEADS.push(x,Y+4.1,z,L[n+2]);w.addPost(x,z,.1,Y-1,Y+4.2)}}
// LTA clips paths at the tile boundary. Include adjoining segments within
// reach of lamp furniture in this tile's decimetres, without extending the paint.
const lampFootEdges:Record<string,number[][]>={
  '-42_-7':[[3104,5120,3122,5132]],
  '-25_-22':[[0,3922,-460,4370]],
  '-3_-29':[[-198,1691,-25,1621],[-25,1621,0,1605]],
  '8_-13':[[4863,5120,5027,5209]],
  '15_-9':[[0,4517,-451,4734]],
  '23_-10':[[900,-156,1329,0]],
  '32_-20':[[2907,5122,2232,5122]],
};
/** Tapered galvanised columns with flat LED heads. Taller on bigger roads, two arms where there is road on both sides. */
function lamps(t:RawTile,pen:Pen,y:H,m:RoadMask,w:World,cars:RoadGrid,open:Space,post:typeof settle){
  const edges=lampFootEdges[t.i+'_'+t.j];
  // Keep the collision post outside the full 1.9 m of surveyed pavement.
  const space=(x:number,z:number,h:number,kind:'bin'|'cabinet')=>{
    const bin=kind==='bin';
    if(!open(x,z,bin?.32:.56))return false;
    const u=bin?.25:.5,v=bin?.25:.26,reach=10*(.95+Math.hypot(u,v));
    const blocks=(p:number[])=>{
      if(!beside(p,x*10,z*10,reach))return false;
      if(beside(p,x*10,z*10,10*(.95+(bin?.32:.5))))return true;
      // Only the corners of the bin lid and cabinet base protrude past the post.
      const at=frame(x,0,z,h);
      for(const a of [-u,u])for(const b of [-v,v]){
        const [X,,Z]=at(a,0,b);
        if(beside(p,X*10,Z*10,9.5))return true
      }
      return false
    };
    return !t.foot?.some(blocks)&&!edges?.some(blocks)
  };
  const L=t.lamp??[],walks=(t.r??[]).filter(r=>r.k==='pedestrian'&&DRESSED.test(r.n??''));for(let n=0;n<L.length;n+=2){
    // The lamp mapped on the pavement in front of Sri Mariamman's gate hides the gopuram; it goes. Chinatown's walking streets have lantern posts instead.
    if(L[n]===3606&&L[n+1]===2561||walks.some(r=>beside(r.p,L[n],L[n+1],78)))continue;
    const o=post(m,L[n]/10,L[n+1]/10);if(!o)continue;const[x,z]=o,Y=y(x,z),q=cars.near(x,z,19);
    const c=q?.r.cls??'',H=/motorway|trunk/.test(c)?12:/primary|secondary/.test(c)?10:q?8:6,arm=/motorway|trunk|primary|secondary/.test(c)?2:q?1.2:.35;let h=0;if(q&&q.d>.3)h=Math.atan2(q.x-x,-(q.z-z));else for(let k=0;k<8;k++){const[a,b]=dir(k*.785);if(m.road(x+a*2.5,z+b*2.5)){h=k*.785;break}}
    const[s,k]=dir(h),two=/motorway|trunk|primary|secondary/.test(c)&&m.road(x+s*3,z+k*3)&&m.road(x-s*3,z-k*3);
    const f=column(pen,x,Y,z,h,H,arm,two,!/motorway|trunk|primary|secondary/.test(c)&&warmLamps(t)(x,z));
    // Column number, facing the road.
    pen.use(fine,0xa82a22,false);for(const q of[0,1]){const o=f(0,1.92+q*.15,.088);pen.box(o[0],o[1],o[2],.055,.1,.02,h)}w.addPost(x,z,.14,Y-1,Y+H);
    // A bin by one lamp in eight, on the footpath side.
    if(q&&!/motorway|trunk/.test(c)&&(x*11+z*5|0)%8===0){const v=f(1.1,0,-.35);if(space(v[0],v[2],h,'bin')&&[[0,0],[.3,.3],[-.3,.3],[.3,-.3],[-.3,-.3]].every(e=>!m.road(v[0]+e[0],v[2]+e[1])))bin(pen,v[0],y(v[0],v[2]),v[2],h,w)}
    // Now and then a grey-green supply cabinet stands a little further back.
    if(q&&/residential|tertiary|secondary/.test(c)&&(x*7+z*13|0)%9===0){const v=f(1.6,0,-1.1),Y=y(v[0],v[2])-.03;if(space(v[0],v[2],h,'cabinet')&&[[0,0],[-.6,.35],[.6,.35],[-.6,-.35],[.6,-.35]].every(e=>{const c=f(1.6+e[0],0,-1.1+e[1]);return!m.road(c[0],c[2])})){pen.use('concrete',0xa5a196);pen.box(v[0],Y-.05,v[2],1.0,.17,.52,h);pen.use('metal',0x7d8a80);pen.box(v[0],Y+.12,v[2],.9,1.15,.42,h);pen.tint(0x6d796f);pen.box(v[0],Y+1.27,v[2],.98,.05,.5,h);pen.tint(0x59635b);const g=frame(v[0],Y,v[2],h),e=g(0,.2,.215);pen.box(e[0],e[1],e[2],.015,1.0,.012,h);w.addPost(v[0],v[2],.5,Y-1,Y+1.3)}}}}
// One stop-line light and one far-side light face each approach. The two
// overhead arms reach across Bukit Batok Road from the far kerbs.
function westAvenueLights(pen:Pen,y:H,w:World,heads:number[]){
  function post(x:number,z:number,h:number,arm=0){
    const base=y(x,z);
    signal(pen,x,base,z,h,arm,heads,h);
    w.addPost(x,z,.13,base-1,base+(arm?5.25:3.5))
  }
  const north=.68,south=north-Math.PI,avenue=-.90;
  post(113.6,108.9,north);
  post(124.75,95.1,north,5.4);
  post(140.4,99.4,south);
  post(130.3,130.8,south,5.4);
  post(135.25,130,avenue);
  post(118.1,102.15,avenue)
}
/** Signal crossings get posts, heads and overhead arms. Other surveyed crossings are zebras. */
function crossings(t:RawTile,pen:Pen,y:H,m:RoadMask,w:World,cars:RoadGrid,out:StreetOut,post:typeof settle){const boxes=new Set<number>();const mid=(p:Pt[]):Pt=>[(p[0][0]+p[p.length-1][0])/2,(p[0][1]+p[p.length-1][1])/2];
  const dots=(t.lane??[]).filter(l=>l[0] as any==='A4').map(l=>ring(l.slice(1))).filter(p=>p.length>1),stops=(t.lane??[]).filter(l=>/^[JM]$/.test(l[0] as any)).map(l=>ring(l.slice(1))).filter(p=>p.length>1&&lineLength(p)>2&&lineLength(p)<26);
  const cross=(t.cross??[]).map(ring).filter(p=>p.length>1);
  for(const p of cross){const c=mid(p);if(dots.some(q=>along(q,1).some(e=>Math.hypot(e.x-c[0],e.z-c[1])<4)))continue;pen.use(paint,WHITE,false);for(const a of along(p,1.1,.5)){if(!m.road(a.x,a.z))continue;const f=frame(a.x,0,a.z,a.h),P=(u:number,v:number):V=>{const q=f(u,0,v);q[1]=y(q[0],q[2])+.024;return q};pen.flat(P(-1.5,-.28),P(1.5,-.28),P(1.5,.28),P(-1.5,.28))}
    // Black and white posts with amber globes at both ends.
    for(const[e,q]of[[p[0],p[p.length-1]],[p[p.length-1],p[0]]] as [Pt,Pt][]){const l=dist(e,q)||1,x=e[0]+(e[0]-q[0])/l*.7-(q[1]-e[1])/l*1.9,z=e[1]+(e[1]-q[1])/l*.7+(q[0]-e[0])/l*1.9;if(m.road(x,z))continue;const Y=y(x,z);for(let k=0;k<6;k++){pen.use('plastic',k&1?0xe5e4de:BLACK);pen.pole(x,Y+k*.42,z,.42,.055,.055,8)}pen.use('emissive',0xf08a1a,false);for(let k=0;k<6;k++){const a=k/6*Math.PI,b=(k+1)/6*Math.PI;pen.bar([x,Y+2.68-Math.cos(a)*.15,z],[x,Y+2.68-Math.cos(b)*.15,z],Math.max(.02,Math.sin(a)*.15),Math.max(.02,Math.sin(b)*.15),12)}w.addPost(x,z,.1,Y-1,Y+2.8);
      // A litter bin by one end in two, a stride back from the road.
      const bx=x+(e[0]-q[0])/l*1.1,bz=z+(e[1]-q[1])/l*1.1;
      // The Seletar West connector runs right up to this crossing.
      if(t.i===0&&t.j===-27&&Math.hypot(bx-417.5,bz-399)<1)continue;
      // At Seah Street and North Bridge Road it would close the gap between the beacon and the bollards.
      if(t.i===-1&&t.j===-3&&Math.hypot(bx-317,bz-264.9)<1)continue;
      if(stoneHash(bx,bz)<.5&&inside(bx,bz)&&!m.road(bx,bz))bin(pen,bx,y(bx,bz),bz,Math.atan2(q[0]-e[0],-(q[1]-e[1])),w)}}
  for(const p of stops){const c=mid(p);let best=10,to:Pt|null=null;for(const q of dots)for(const e of along(q,1)){const D=Math.hypot(e.x-c[0],e.z-c[1]);if(D<best){best=D;to=[e.x,e.z]}}if(!to)continue;const nr=cars.near(...c,14);if(!nr||Math.abs(Math.cos(Math.atan2(p[p.length-1][0]-p[0][0],-(p[p.length-1][1]-p[0][1]))-nr.h))>.6)continue;const a=p[0],e=p[p.length-1],l=dist(a,e);let nx=-(e[1]-a[1])/l,nz=(e[0]-a[0])/l;if((to[0]-c[0])*nx+(to[1]-c[1])*nz<0){nx=-nx;nz=-nz}const h=Math.atan2(nx,-nz),[rx,rz]=dir(h+Math.PI/2),lf=(a[0]-c[0])*rx+(a[1]-c[1])*rz<0?a:e,rt=lf===a?e:a;
    const near=nr;const put=(P:Pt,s:number,arm:number)=>{let x=P[0]+nx*.9,z=P[1]+nz*.9,k=0;for(;k<9&&m.road(x,z);k++){x+=rx*s*.3;z+=rz*s*.3}if(k>=9)return;x+=rx*s*.55;z+=rz*s*.55;if(m.road(x,z)||!inside(x,z))return;signal(pen,x,y(x,z),z,h,arm*-s,out.signals,h);w.addPost(x,z,.13,y(x,z)-1,y(x,z)+4)};
    put(lf,-1,l>6?Math.min(5.5,l*.55):0);if(l>6)put(rt,1,0);
    // The generated controller and street name would block the north landing.
    if(t.i===-30&&t.j===-13&&Math.hypot(lf[0]-372,lf[1]-276)<5)continue;
    // At the Siglap connector this corner is the entrance to the footbridge.
    if(t.i===13&&t.j===-5&&Math.hypot(lf[0]-290,lf[1]-62)<4)continue;
    // Here the park connector passes between the signal and a railing. The junction goes without its cabinets.
    if(t.i===1&&t.j===-21&&Math.hypot(lf[0]-300.4,lf[1]-462.6)<4){boxes.add(Math.round(c[0]/40)*4096+Math.round(c[1]/40));continue}
    // On Bidadari Park Drive the park connector runs along this corner, 60 cm from where the controller would stand.
    if(t.i===3&&t.j===-12&&Math.hypot(lf[0]-273.8,lf[1]-474.3)<1){boxes.add(Math.round(c[0]/40)*4096+Math.round(c[1]/40));continue}
    // On Balestier Road the footway runs straight through this corner. The cabinets and the street name stand further back, on the forecourt.
    const back=t.i===-1&&t.j===-8&&Math.hypot(lf[0]-180.3,lf[1]-98.1)<4?1:0;
    // The junction's controller in a grey cabinet, with a smaller one for power beside it, on the corner behind the first signal.
    {const key=Math.round(c[0]/40)*4096+Math.round(c[1]/40);if(!boxes.has(key)){let x=lf[0]+nx*.9-rx*(2.4+3.6*back),z=lf[1]+nz*.9-rz*(2.4+3.6*back),k=0;for(;k<12&&m.road(x,z);k++){x+=nx*.4;z+=nz*.4}if(k<12&&inside(x,z)&&!m.road(x,z)&&!m.road(x-nx*.8,z-nz*.8)){boxes.add(key);const Y=y(x,z);pen.use('metal',0x8e948d);pen.box(x,Y,z,1.05,1.45,.55,h);pen.tint(0x7b8179);pen.box(x,Y+1.45,z,1.12,.06,.62,h);const o=frame(x,Y,z,h)(.95,0,0);pen.tint(0x6f7a6e);pen.box(o[0],Y,o[2],.6,1.05,.45,h);pen.use('concrete',0x9d998f,false);pen.box(x,Y-.08,z,1.9,.1,.8,h);w.addPost(x,z,.7,Y-1,Y+1.5)}}}
    if(near?.r.name&&l>3){
      const u=lf[0]-rx*(1.9+1.2*back)+nx*2.2,v=lf[1]-rz*(1.9+1.2*back)+nz*2.2;
      const p=!m.road(u,v)&&inside(u,v)&&post(m,u,v);
      if(p){const [x,z]=p,Y=y(x,z);plate(pen,out,x,Y,z,near.h,near.r.name);w.addPost(x,z,.08,Y-1,Y+2.8)}
    }
  }
}
/** Grey post, black heads on white-edged boards, facing the traffic that comes along heading h. `arm` reaches over the road, positive to the right. */
function signal(pen:Pen,x:number,Y:number,z:number,h:number,arm:number,out:number[],way:number){const f=frame(x,Y,z,h+Math.PI);
  // `flat` heads lie on their side at the end of an arm, green to the left as drivers see them.
  const head=(u:number,t:number,v:number,flat:boolean)=>{const q=(a:number,b:number,c:number)=>flat?f(u-b,t+a,v+c):f(u+a,t+b,v+c);pen.use('plastic',0x141517);let p=flat?f(u,t-.29,v+.01):q(0,-.6,.01);pen.box(p[0],p[1],p[2],flat?1.2:.58,flat?.58:1.2,.035,h,true);pen.tint(0x1a1c1e);p=flat?f(u,t-.16,v+.1):q(0,-.49,.1);pen.box(p[0],p[1],p[2],flat?.98:.32,flat?.32:.98,.17,h,true);
    for(let k=0;k<3;k++){const y0=.31-k*.31;pen.tint([0x3a0d0a,0x3a2608,0x07301d][k]);const c=q(0,y0,.19),e=q(0,y0,.2);pen.bar(c,e,.105,.1,10,true);pen.use(fine,0x121314,false);const L=flat?f(u-y0,t,v):f(u,t+y0,v),dx=L[0]-x,dz=L[2]-z;for(const[a,b,w,H]of[[-.118,-.04,.012,.14],[.118,-.04,.012,.14],[0,.112,.24,.012]]){const g=f(0,0,.29),o=f(a,0,0);pen.box(dx+g[0]+o[0]-x,L[1]+b,dz+g[2]+o[2]-z,w,H,.2,h,true)}pen.use('plastic',0x1a1c1e)}
    const c=q(0,0,.206);out.push(c[0],c[1],c[2],h+Math.PI,way,flat?1:0)};
  pen.use('metal',0xa4a9aa);if(arm){pen.pole(x,Y,z,4.6,.1,.085,8);const P=[[0,4.6],[.05,5.25],[.2,5.65],[.5,5.88],[1,5.97]].map(([q,t])=>f(-Math.sign(arm)*q*1.1,t,0));for(let i=1;i<P.length;i++)pen.bar(P[i-1],P[i],.085-.006*i,.079-.006*i,7);pen.bar(P[4],f(-arm,6.02,0),.055,.045,6);head(-arm+Math.sign(arm)*.3,5.98,.06,true)}else pen.pole(x,Y,z,3.5,.06,.06,8);head(0,2.85,.1,false);pen.use('plastic',BLACK);pen.pole(x,Y,z,.35,arm?.112:.072,arm?.112:.072,8);
  // The green man's box and the push button.
  pen.use('plastic',0x17181a);const p=f(.2,2.0,0);pen.box(p[0],p[1],p[2],.2,.5,.28,h);pen.tint(0xd9a91e);const q=f(.1,.95,0);pen.box(q[0],q[1],q[2],.12,.26,.14,h)}
const SHORT:[RegExp,string][]=[[/\bRoad\b/,'Rd'],[/\bStreet\b/,'St'],[/\bAvenue\b/,'Ave'],[/\bDrive\b/,'Dr'],[/\bCrescent\b/,'Cres'],[/\bBoulevard\b/,'Blvd'],[/\bLorong\b/,'Lor'],[/\bJalan\b/,'Jln'],[/\bBukit\b/,'Bt'],[/\bUpper\b/,'Upp'],[/\bPlace\b/,'Pl'],[/\bClose\b/,'Cl'],[/\bTerrace\b/,'Ter'],[/\bKampong\b/,'Kg'],[/\bTanjong\b/,'Tg'],[/\bNorth\b/,'Nth'],[/\bSouth\b/,'Sth']];
/** Street name on a rounded green plate, shortened the way the signs are, on one post along the road it names. The main thread draws it. */
function plate(pen:Pen,out:StreetOut,x:number,Y:number,z:number,h:number,n:string){for(const[a,b]of SHORT)n=n.replace(a,b);pen.use('metal',0xa4a9aa);pen.pole(x,Y,z,2.78,.04,.04,8);out.plates.push({x,y:Y+2.95,z,h:h+Math.PI/2,n})}
// The covered footbridge to St George's Lane has a ramp along the north
// bank. Follow the two surveyed passages between the existing handrails.
function whampoa(pen:Pen,w:World,y:H):H{
  const runs:{line:Pt[];ys:number[]}[]=[];
  function slab(line:Pt[],ys:number[]){
    runs.push({line,ys});
    const a=offsetLine(line,1.2),b=offsetLine(line,-1.2);
    pen.use('granite',0xaaa294);
    for(let k=1;k<line.length;k++){
      const p=[a[k-1],a[k],b[k],b[k-1]];
      slope(pen,p,(x,z)=>nearY(line,ys,x,z),.3,true)
    }
    w.addStrip(line,2.4,ys,.3)
  }
  slab([[75.6,61.5],[76.5,58.4],[81.2,42.3],[82.2,38.4]],[5.95,5.95,4.85,4.77]);
  slab([[65.5,34.3],[65.7,35.7],[66.7,37.8],[68.7,39.2],[81.2,42.3]],[5.18,5.18,5.18,5.15,4.85]);
  return (x,z)=>{
    if(x<64||x>84||z<33||z>63)return y(x,z);
    for(const {line,ys} of runs)if(line.some((p,k)=>k&&segDist(x,z,line[k-1],p)<1.55))
      return nearY(line,ys,x,z);
    return y(x,z)
  }
}
function links(t:RawTile,pen:Pen,y:H,w:World,b:Batcher,m:RoadMask){const clear=stairSpace(t);for(const q of t.link??[]){const p=ring(q);if(p.length<3)continue;let Y=-1e9;for(const a of p)Y=Math.max(Y,y(...a));const deck=canopyDeck(t.i,t.j,q),lie=lieUnder(p,y,deck),at=lie??(()=>Y),L=[...p,p[0]];if(lie){pen.use('metal',0xc9cbc7);slope(pen,p,(x,z)=>lie(x,z)+2.9,.18,true)}else b.prism(p,Y+2.72,Y+2.9,'metal',0xc9cbc7);pen.use('metal',0xa3a8a9);
    for(let i=1;i<L.length;i++){const E=lie?legs(L[i-1],L[i]):[L[i-1],L[i]];for(let k=1;k<E.length;k++)pen.beam([E[k-1][0],at(...E[k-1])+2.94,E[k-1][1]],[E[k][0],at(...E[k])+2.94,E[k][1]],.12,.24)}
    pen.use('metal',0xb9bdbd);for(const s of along(offsetLine(L,.25*ccw(p)),3.6,.8)){if(!inside(s.x,s.z)||m.road(s.x,s.z)||!clear(s.x,s.z,.09))continue;
      if(t.i===-30&&t.j===-13){
        // Keep the canopy supports between the two paths and off the turns.
        if(deck){
          const x=366.9+.056*(299.9-s.z);
          s.x=s.x<x?x-.85:367.85+.05*(299.9-s.z)
        }
        if(q[0]===3688&&q[1]===3055){
          if(s.x>366.7)continue;
          if(s.z<300)s.z=300.9;
          else if(s.z<303)s.z=301.7
        }
        if(q[0]===3648&&q[1]===2738){
          if(s.x>368&&s.z>273)continue;
          if(s.x>367&&s.z<268)s.x=369.5
        }
        if(q[0]===3685&&q[1]===2676&&s.x>367){
          if(s.x>368)continue;
          s.x=367.1
        }
      }
      // Keep the stair mouth clear where the covered walk changes direction.
      if(deck&&t.i===1){
        if(dist([s.x,s.z],[115.1,178.4])<1){s.x=114.88;s.z=179.68}
        if(dist([s.x,s.z],[117.11,180.04])<.1){s.x=116.48;s.z=180.98}
      }
      // Leave the mouth of the covered walk open beside the east stair.
      if(t.i===-5&&t.j===-19&&q[0]===4049&&q[1]===4838&&s.z<465&&t.foot?.some(path=>beside(path,s.x*10,s.z*10,4.1)))continue;
      // Corner posts on the end of a canopy must leave the T junction open.
      if(t.i===1&&t.j===-8&&s.x>73&&s.x<83&&s.z>39&&s.z<63&&
        (segDist(s.x,s.z,[75.6,61.5],[82.2,38.4])<.64||
         segDist(s.x,s.z,[72,60.57],[79,62.35])<.64||
         segDist(s.x,s.z,[78,41.51],[81.2,42.3])<.64))continue;
      // Keep the bridge approaches and the service lane clear of roof posts.
      if(t.i===-24&&t.j===-17){
        if(q[0]===1474&&q[1]===201&&s.x>151&&s.x<152&&s.z<18)s.x=152.05;
        if(q[0]===1365&&q[1]===950&&s.x>141&&s.z<90)continue
      }
      if(t.i===-25&&t.j===-17&&q[0]===3601&&q[1]===2166&&s.x>365&&s.x<373)continue;
      if(t.i===-24&&t.j===-17&&(q[0]===1365&&q[1]===950||q[0]===1474&&q[1]===201)&&
        t.foot?.some(path=>beside(path,s.x*10,s.z*10,10.3)))continue;
      if(t.i===-25&&t.j===-17&&s.x>350&&s.x<366&&s.z>215&&s.z<238&&
        t.foot?.some(path=>beside(path,s.x*10,s.z*10,10.3)))continue;
      // The two canopy ends share the north landing of w741470796.
      if(t.i===-23&&t.j===-16&&Math.hypot(s.x-209.5,s.z-136.1)<.95)continue;
      if(t.i===-18&&t.j===-8&&dist([s.x,s.z],[79.36,242.69])<.02)continue;
      // Link 2721 meets bridge 51024 across the end of footpath 96711.
      // Leave the opening between the two corner posts clear.
      if(t.i===19&&t.j===-15&&s.z>114.5&&inPoly(296,114,p)&&t.foot?.some(path=>beside(path,s.x*10,s.z*10,4.1)))continue;
      const G=deck&&(t.i===-30||t.i===-25||t.i===-24)?Math.max(y(s.x,s.z),deck(s.x,s.z)):y(s.x,s.z);
      const top=at(s.x,s.z)+2.72;pen.pole(s.x,G,s.z,top-G,.06,.06,8);pen.box(s.x,G,s.z,.24,.03,.24,s.h);w.addPost(s.x,s.z,.09,G-1,deck?top:G+2.7)}}}
/** +1 when moving right along the ring goes inwards. */
const ccw=(p:Pt[])=>{let s=0;for(let i=0,j=p.length-1;i<p.length;j=i++)s+=p[j][0]*p[i][1]-p[i][0]*p[j][1];return s>0?1:-1};
/** The green litter bin of every footpath, its mouth towards `h`. */
function bin(pen:Pen,x:number,Y:number,z:number,h:number,w:World){const f=frame(x,Y,z,h);pen.use('plastic',0x2f6d3f);pen.box(x,Y+.06,z,.44,.84,.44,h);pen.tint(0x25562f);pen.box(x,Y+.9,z,.5,.09,.5,h);pen.tint(0x101311);const o=f(0,.7,.225);pen.box(o[0],o[1],o[2],.28,.12,.01,h);pen.tint(0x9aa09c);const q=f(0,.36,.223);pen.box(q[0],q[1],q[2],.22,.2,.006,h);w.addPost(x,z,.32,Y-1,Y+1)}
/** Where a stop of the survey stands once it is off the road and clear of buildings, facing the road along `h`. */
function stopAt(x:number,z:number,d:RegionData,m:RoadMask,cars:RoadGrid){
    // The path here runs along the canal, at an angle to the kerb.
    if(x===142.4&&z===123.9&&d.roads.some(r=>r.id==='w907596439'))
      return {x:138.43,z:123,h:Math.atan2(21.2,-11.2)};
    const q=cars.near(x,z,19);if(!q)return null;
    const h=Math.atan2(q.x-x,-(q.z-z)),[s,c]=dir(h);let k=0;while(m.road(x,z)&&k++<20){x-=s*.3;z-=c*.3}let gap=0;while(gap<8&&!m.road(x+s*gap,z+c*gap))gap+=.25;if(gap>=8)gap=2;x+=s*(gap-2.6);z+=c*(gap-2.6);
    // On a narrow pavement the shelter moves up to the kerb rather than into the shopfront behind it.
    const back=()=>{const g=frame(x,0,z,h);return[-4.7,-2.4,0,2.4,4.7].some(u=>{const q=g(u,0,-1.3);return d.buildings.some(b=>b.minH<3&&Math.abs(b.poly[0][0]-q[0])<150&&Math.abs(b.poly[0][1]-q[2])<150&&inPoly(q[0],q[2],b.poly))})};for(let q=0;q<4&&back();q++){x+=s*.25;z+=c*.25}return{x,z,h}}
function shelters(t:RawTile,d:RegionData,m:RoadMask){
  const M=t.bus??[],stops:number[][]=[];
  if(M.length){
    const cars=new RoadGrid(d.roads,r=>CAR.test(r.cls)&&!r.tunnel&&!r.bridge);
    for(let n=0;n<M.length;n+=2){
      const o=stopAt(M[n]/10,M[n+1]/10,d,m,cars);
      if(o)stops.push([o.x,o.z,...dir(o.h)])
    }
  }
  return (x:number,z:number,r=0)=>stops.some(([a,b,s,c])=>{
    const u=x-a,v=z-b,f=u*s+v*c;
    return f>-1.7-r&&f<1.8+r&&Math.abs(u*c-v*s)<5.1+r
  })
}
/** A crown in the canopy survey can be over a shelter or across a stair.
 * Test the whole approach, including any length owned by an adjacent tile. */
export function offShelters(wood:number[],t:RawTile,d:RegionData,m:RoadMask){
  const runs=stairRuns.get(t.i+'_'+t.j);
  if(!t.bus?.length&&!runs)return wood;
  const covered=shelters(t,d,m),out:number[]=[];
  for(let k=0;k<wood.length;k+=6){
    const x=wood[k],z=wood[k+1],gap=clamp(.8*wood[k+3],1.6,3.4);
    if(covered(x,z)||runs?.some(([a,b])=>segDist(x,z,a,b)<gap))continue;
    // Keep the mature rain tree in the Boon Lay Way median, clear of the covered deck.
    const crown=t.i===-24&&t.j===-10&&x===283&&z===92.9?4.8:wood[k+3];
    out.push(x,z,wood[k+2],crown,wood[k+4],wood[k+5])
  }
  return out
}
export function pierObstacles(wood:number[],t:RawTile,d:RegionData,m:RoadMask){
  const covered=shelters(t,d,m),cells=new Map<number,number[]>();
  for(let k=0;k<wood.length;k+=6){
    const key=Math.floor(wood[k]/16)*128+Math.floor(wood[k+1]/16);
    if(!cells.has(key))cells.set(key,[]);
    cells.get(key)!.push(k)
  }
  return (x:number,z:number,r:number)=>{
    if(covered(x,z,r))return true;
    const gap=r+.5;
    for(let i=Math.floor((x-gap)/16);i<=(x+gap)/16;i++)for(let j=Math.floor((z-gap)/16);j<=(z+gap)/16;j++){
      for(const k of cells.get(i*128+j)??[])if((wood[k]-x)**2+(wood[k+1]-z)**2<gap*gap)return true
    }
    return false
  }
}
function busStops(t:RawTile,d:RegionData,pen:Pen,y:H,m:RoadMask,w:World,cars:RoadGrid,bikes:number[],faces:number[]){const M=t.bus??[],links=(t.link??[]).map(ring);for(let n=0;n<M.length;n+=2){const O=stopAt(M[n]/10,M[n+1]/10,d,m,cars);if(!O)continue;const{x,z,h}=O;const Y=y(x,z),f=frame(x,Y,z,h),P=(u:number,t:number,v:number)=>f(u,t,v),underDeck=t.i===0&&t.j===-2&&M[n]===3568&&M[n+1]===3023,roof=!underDeck&&!links.some(p=>p.some(a=>dist(a,[x,z])<9));
    // Stop 62031 straddles the tile boundary. The ground falls 19 cm
    // under the roof, so bury the feet while keeping the tops level.
    const bukit=t.i===-24&&t.j===-17&&M[n]===1424&&M[n+1]===1239;
    const base=bukit||t.i===5&&t.j===-14&&M[n]===3013&&M[n+1]===5103 ? .18 : 0;
    pen.use('metal',0x6d7377);const X=[-4.2,-1.4,1.4,4.2];if(roof){for(const u of X){const a=P(u,0,-.95);pen.pole(a[0],a[1]-base,a[2],2.62+base,.07,.07,8);pen.bar(P(u,2.6,-1.05),P(u,2.82,1.15),.05,.04,5);w.addPost(a[0],a[2],.09,Y-1,Y+2.7)}pen.use('metal',0xdcddd8);const A=P(0,2.72,-1.25),B=P(0,2.94,1.35);pen.beam([A[0],A[1]+.1,A[2]],[B[0],B[1]+.1,B[2]],9.4,.08);pen.use('metal',0x3a7a48);const g=P(0,2.84,1.36);pen.box(g[0],g[1],g[2],9.44,.24,.06,h);const o=P(0,2.62,-1.28);pen.box(o[0],o[1],o[2],9.44,.2,.06,h)}
    pen.use('plastic',0xd8dcd6);let a=P(3,.45,-.95);pen.box(a[0],a[1],a[2],1.8,1.75,.1,h);pen.use('plastic',0x2a2d30);a=P(3,.4,-.95);pen.box(a[0],a[1],a[2],1.92,1.88,.07,h);
    // Route boards towards those who wait, a poster on the back, lights under the roof.
    for(const[u,k]of[[2.54,55],[3.46,56]]){a=P(u,1.33,-.885);faces.push(a[0],a[1],a[2],h+Math.PI,k,0);a=P(u,1.33,-1.015);faces.push(a[0],a[1],a[2],h,56,0)}if(roof){pen.use('emissive',0xf4f6ff,false);for(const u of[-2.8,0,2.8]){a=P(u,2.735,0);pen.box(a[0],a[1],a[2],1.5,.05,.12,h,true)}}
    for(const u of[-2.7,0]){pen.use('plastic',0xc9702e);for(let i=-1;i<2;i++){a=P(u+i*.74,.43,-.6);pen.box(a[0],a[1],a[2],.62,.05,.36,h,true)}pen.use('metal',GAL);for(const i of[-.9,.9]){a=P(u+i,0,-.6);pen.box(a[0],a[1]-base,a[2],.06,base ? base+.44 : .42,.06,h)}}
    // Litter bin beside the seats.
    // The return stair on Holland Road occupies the usual end of this stop.
    const holland=t.i===-14&&t.j===-6&&M[n]===3278&&M[n+1]===244;
    const flag=holland?5.3:-5.3;
    // At Kranji station the usual end is the foot of the covered stair.
    const kranji=t.i===-21&&t.j===-31&&M[n]===1835&&M[n+1]===3765;
    a=P(holland||kranji?4.75:-4.75,0,-.75);if(!m.road(a[0],a[2]))bin(pen,a[0],holland||bukit?y(a[0],a[2]):a[1],a[2],h,w);
    // The pole with the stop's flag, by the kerb.
    a=P(flag,0,1.9);
    const footing=holland||bukit?y(a[0],a[2]):Y;
    if(!m.road(a[0],a[2])){pen.use('metal',GAL);pen.pole(a[0],footing-base,a[2],3.1+base,.045,.045,8);const v=P(flag,2.35+(footing-Y),1.9);pen.use('plastic',0xe9eae6);pen.box(v[0],v[1],v[2],.05,.78,.52,h);const g=P(flag,2.74+(footing-Y),1.9);for(const e of[1,-1])faces.push(g[0]+Math.cos(h)*e*.03,g[1],g[2]+Math.sin(h)*e*.03,h-e*Math.PI/2,57,0);w.addPost(a[0],a[2],.07,footing-1,footing+3)}
    // At one stop in three, a rack of bicycles past the shelter, where there is room for it.
    const seed=Math.abs(Math.sin(x*12.9898+z*78.233))*43758.5453%1;if(seed<.4&&!underDeck)for(const e of[1,-1]){const U=(i:number)=>e*(6.6+i*.78),free=(u:number,v:number)=>{const q=P(u,0,v);return inside(q[0],q[2])&&!m.road(q[0],q[2])&&!d.buildings.some(b=>b.minH<3&&Math.abs(b.poly[0][0]-q[0])<150&&inPoly(q[0],q[2],b.poly))&&!links.some(p=>inPoly(q[0],q[2],p))};let ok=true;for(let i=-.6;i<=5&&ok;i+=.7)for(const v of[-2.1,-1,.2])if(!free(U(i),v))ok=false;if(!ok)continue;
      pen.use('metal',GAL);for(let i=0;i<5;i++){const u=U(i)-e*.3,q=(t:number,v:number)=>{const p=P(u,t,v);p[1]+=y(p[0],p[2])-Y;return p};pen.bar(q(0,-1.3),q(.78,-1.3),.024,.024,5);pen.bar(q(.78,-1.32),q(.78,-.58),.024,.024,5);pen.bar(q(.78,-.6),q(0,-.6),.024,.024,5);const k=(seed*71+i*.37)%1;if(k<.72){const p=P(U(i)+(k-.36)*.12,0,-.95+(k-.36)*.2);bikes.push(p[0],y(p[0],p[2]),p[2],h+(k*7%1<.5?0:Math.PI)+(k-.36)*.16,2+k)}}break}}}
function bridgeOutline(t:RawTile,p:Pt[]){
  // The 2025 Nicoll Highway outline includes the two stairs but stops
  // short of the buildings. The 2026 walkways w1225903950 and w1225903951
  // meet at Guoco Midtown. Keep their shared landing on one level.
  if(t.i===0&&t.j===-3&&inPoly(225.9,276.2,p))return [
    [177.16,265.33],[193.65,247.95],[262.28,295],[263.92,292.6],
    [189.52,241.6],[187.88,244],[191.22,246.29],[176.24,262.07],
    [169.87,260.35],[163.53,278.62],[166.27,279.58],[171.73,263.85]
  ] as Pt[];
  return p
}
const keppelNorthPavement='w245280556';
/** A footpath along a road bridge can be low over its own approach. Raising the
    entire path there stacks a second overpass on the shared crossing. Compare
    in three dimensions so a path below a flyover still gets its own deck. */
function besideRoad(r:Road,roads:Road[]){
  const ys=r.y;
  if(!ys)return false;
  const split=!inside(...r.pts[0])||!inside(...r.pts[r.pts.length-1]);
  return roads.some(road=>{
    if(!road.bridge||!road.y||!CAR.test(road.cls))return false;
    const edge=road.width/2+6; // footway, verge and the offset of the mapped centreline
    let matches=0,close=0;
    for(let i=0;i<r.pts.length;i++){
      const [x,z]=r.pts[i],a=r.pts[Math.max(0,i-1)],b=r.pts[Math.min(r.pts.length-1,i+1)];
      const u=b[0]-a[0],v=b[1]-a[1];
      let gap=Infinity;
      for(let j=1;j<road.pts.length;j++){
        const c=road.pts[j-1],e=road.pts[j],dx=e[0]-c[0],dz=e[1]-c[1],len=dx*dx+dz*dz;
        // Running within about 30 degrees of the traffic for most of the span.
        if(!len||(u*dx+v*dz)**2<.75*(u*u+v*v)*len)continue;
        const t=clamp(((x-c[0])*dx+(z-c[1])*dz)/len,0,1);
        if((x-c[0]-dx*t)**2+(z-c[1]-dz*t)**2>=edge*edge)continue;
        const h=road.y[j-1]+t*(road.y[j]-road.y[j-1]);
        gap=Math.min(gap,Math.abs(ys[i]-h));
        if(gap<2)break
      }
      if(gap<2)matches++;
      if(gap<3.5)close++
    }
    // A tile can hold only the short overlap with the road, e.g. Mandai
    // over the SLE. On the ECP the clipped end follows the road for its
    // entire length but the two sampled grades diverge by up to 3.4 m.
    return matches>=r.pts.length*.15||split&&close===r.pts.length
  })
}
/** Footbridges of the map that the survey also has are left out: its shape is better. Those the map puts too low over a road are built as
    proper overhead bridges instead. Never write the replacements into the cached survey. A tile can be built again in any order. */
export function footbridges(t:RawTile,d:RegionData,g:Ground,m:RoadMask,owned:ReadonlySet<string>){
  const real=(t.over??[]).map(q=>bridgeOutline(t,ring(q.p))),skip:string[]=[],foot=d.roads.filter(r=>r.bridge&&r.pts.length>1&&/^(footway|path|steps|pedestrian|cycleway)$/.test(r.cls)),low:Road[]=[];
  for(const r of foot){
    if(owned.has(r.id))continue;
    // The west connector crosses the river beside Yuan Ching Road.
    if(t.i===-30&&t.j===-13&&r.id==='w992399015')continue;
    // The covered pavement runs beside Kallang Road at deck level.
    if(t.i===1&&t.j===-5&&r.id==='w866540897')continue;
    // 52882 is owned by the north tile. The five clipped ways on the
    // south tile otherwise create a second deck at pavement height.
    if(t.i===-33&&(t.j===-13||t.j===-12)&&jurongPointWays.has(r.id)){skip.push(r.id);continue}
    const owner=wholeSpan(r.id,t.i,t.j);
    if(owner!==undefined){if(!owner)skip.push(r.id);continue}
    // The mapped stair of Thomson Road's bridge rose 1 m, to nothing, across the Lornie Park Connector. thomsonStairs builds it.
    if(t.i===-6&&(t.j===-13||t.j===-12)&&r.id==='w314516371'){skip.push(r.id);continue}
    if(t.i===-14&&t.j===-6&&r.id==='w1183637951'&&real.some(p=>p.length===21&&inPoly(321,39,p))){skip.push(r.id);continue}
    if(t.i===-5&&t.j===-19&&amkWays.has(r.id)){skip.push(r.id);continue}
    if(t.i===1&&t.j===-8&&r.id==='w198571180'){skip.push(r.id);continue}
    if(t.j===-7&&(t.i===7||t.i===8)&&r.id==='w395801752'){skip.push(r.id);continue}
    if(t.i===-14&&(t.j===-1||t.j===-2)&&portsdownDecks.has(r.id))continue;
    if(t.i===-9&&t.j===4&&r.id===keppelNorthPavement)continue;
    if(t.i===19&&t.j===-17&&tampinesSpans.has(r.id))continue;
    // These sidewalks run alongside the bridge at road level.
    if(t.i===19&&t.j===-13&&(r.id==='w896383335'||r.id==='w896383792'))continue;
    if(t.i===-33&&t.j===-10&&(r.id==='w766639833'||r.id==='w905298949'))continue;
    let n=0,k=0,own=0,near=false,under=false;for(const a of along(r.pts,2,.5)){n++;if(inside(a.x,a.z))own++;if(real.some(p=>inPoly(a.x,a.z,p)||p.some((q,i)=>segDist(a.x,a.z,q,p[(i+1)%p.length])<2.5)))k++;if(!near&&real.some(p=>p.some(q=>Math.hypot(q[0]-a.x,q[1]-a.z)<18)))near=true;if(r.y&&m.road(a.x,a.z)&&nearest(r,a.x,a.z)-g.height(a.x,a.z)<4)under=true}
    // The next tile holds the rest of it, and the survey's outline too: a stub drawn from here would hang at the wrong height.
    if(own<n*.5)skip.push(r.id);else if(k>n*.35||under&&near)skip.push(r.id);else if(under&&!besideRoad(r,d.roads)){skip.push(r.id);low.push(r)}}
  // At Clementi Road the survey replaces both arms of the mapped
  // overpass. Its detached 3 m spur would float over the grass median.
  if(t.i===-18&&t.j===-10&&skip.includes('w596752762')&&skip.includes('w1482128927'))
    skip.push('w1482128926');
  const ends=foot.flatMap(r=>[r.pts[0],r.pts[r.pts.length-1]]);
  const extra:NonNullable<RawTile['over']>=[];
  for(const r of low){const w=clamp(r.width||2.6,2.4,4)/2,a=offsetLine(r.pts,-w),b=offsetLine(r.pts,w).reverse(),mid=r.pts[r.pts.length>>1];if(!inside(...mid))continue;const open=(p:Pt)=>ends.filter(e=>dist(e,p)<2).length<2;extra.push({p:[...a,...b].flatMap(q=>[q[0]*10,q[1]*10]),h:5.2,s:0,ends:[open(r.pts[0]),open(r.pts[r.pts.length-1])],line:r.pts})}
  return {skip,extra}
}
const nearest=(r:Road,x:number,z:number)=>{let b=1e9,y=0;for(let i=0;i<r.pts.length;i++){const D=Math.hypot(r.pts[i][0]-x,r.pts[i][1]-z);if(D<b){b=D;y=r.y![i]}}return y};
function howSunWall(pen:Pen,w:World,y:H,p:Pt[],seam:number){
  const rim=([x,z]:Pt):V=>[x,y(x,z)+(z-seam<1 ? .55 : 1.6),z];
  for(let i=1;i<p.length;i++){
    const a=p[i-1],b=p[i],A=rim(a),B=rim(b);
    pen.beam(A,B,.3,2.4);
    w.addWall(a,b,Math.min(A[1],B[1])-2.4,Math.max(A[1],B[1]),false)
  }
}
// Five shallow treads at stop 62031. The graded ground already carries
// most of the rise. Keep both ends close to it, including the upper landing.
function howSun(pen:Pen,w:World,y:H,green:number[]){
  const foot:Pt=[294,504.55],top:Pt=[292.4,505.75];
  flight(pen,w,y,foot,top,y(...foot)+.035,y(...top)+.07,1.9,false,{rail:GAL,nosing:0xcac3ab,count:5});
  // Leave the flight open between the two runs of hedge.
  for(const [a,b] of [[[290.5,503.7],[291.86,504.99]],[[292.97,506.51],[294.7,511.5]]] as [Pt,Pt][]){
    w.addWall(a,b,Math.min(y(...a),y(...b))-1,Math.max(y(...a),y(...b))+.75,false);
    for(const {x,z} of along([a,b],.65,.32)){
      const k=stoneHash(x,z),h=y(x,z);
      pen.use('fabric',k>.5?0x35491f:0x2c401c,false);
      pen.bar([x,h-.05,z],[x,h+.4,z],.25,.36,6);
      pen.bar([x,h+.4,z],[x,h+.64,z],.36,.14,6,true);
      green.push(x,h,z,.75+.14*k,0,k)
    }
  }
}
/** Straight flight with a landing half way, open sides railed in green. */
function stairs(pen:Pen,w:World,a:Pt,b:Pt,y0:number,y1:number,W:number){const l=dist(a,b),h=Math.atan2(b[0]-a[0],-(b[1]-a[1])),[c,s]=dir(h),n=Math.max(4,Math.round((y1-y0)/.16)),at=(q:number)=>{const f=q/n,g=f<.5?f*.9:f<.5001?.5:.1+f*.9;return Math.min(1,g)*l};for(let q=0;q<n;q++){const p=(at(q)+at(q+1))/2,d=at(q+1)-at(q)+.02,Y=y0+(y1-y0)*(q+1)/n;pen.use('concrete',q&1?0xb5b0a5:0xaca79b);pen.box(a[0]+c*p,Y-.34,a[1]+s*p,W,.34,d,h,true)}
  for(const k of[-1,1]){const x=-s*k*(W/2-.04),z=c*k*(W/2-.04),A:V=[a[0]+x,y0+1,a[1]+z],B:V=[b[0]+x,y1+1,b[1]+z];pen.use('metal',GREEN);pen.bar(A,B,.03,.03,5);pen.bar([A[0],A[1]-.5,A[2]],[B[0],B[1]-.5,B[2]],.018,.018,4);const N=Math.ceil(l/1.4);for(let q=0;q<=N;q++){const f=q/N,X=A[0]+(B[0]-A[0])*f,Z=A[2]+(B[2]-A[2])*f,Y=y0+(y1-y0)*f;pen.bar([X,Y,Z],[X,Y+1,Z],.022,.022,4)}pen.use('concrete',0xa9a498);pen.beam([A[0],y0+.12,A[2]],[B[0],y1+.12,B[2]],.1,.5);w.addWall([A[0],A[2]],[B[0],B[2]],y0-1,y1+1,false)}w.addStrip([a,b],W,[y0,y1]);pen.use('concrete',0xaaa599);const u=.62;pen.pole(a[0]+(b[0]-a[0])*u,y0-.2,a[1]+(b[1]-a[1])*u,(y1-y0)*u-.3,.22,.22,8)}
/** Straight flight with a level rest halfway. Follow the same gradient on the
 * treads, the stringers and the walk. The ground stays open under the high end. */
export function flight(pen:Pen,w:World,y:H,a:Pt,b:Pt,y0:number,y1:number,W:number,rest=true,finish?:{rail:number;nosing:number;count?:number;infill?:number}){
  const l=dist(a,b),h=Math.atan2(b[0]-a[0],-(b[1]-a[1])),[c,s]=dir(h);
  const at=(d:number,o=0):Pt=>[a[0]+c*d-s*o,a[1]+s*d+c*o];
  const flat=rest?1.2:0,Y=(y0+y1)/2;
  const d=rest?[0,(l-flat)/2,(l+flat)/2,l]:[0,l],ys=rest?[y0,Y,Y,y1]:[y0,y1];
  // Each strip extends 30 cm past both ends. Give the landing its own
  // footprint so there is no sudden step where the lower slope levels out.
  if(rest){
    w.addStrip([a,at(d[1])],W,[y0,Y],.34);
    w.addSurface([at(d[1],-W/2),at(d[1],W/2),at(d[2],W/2),at(d[2],-W/2)],Y,undefined,.34);
    w.addStrip([at(d[2]),b],W,[Y,y1],.34)
  }else w.addStrip([a,b],W,[y0,y1],.34);
  for(let i=1;i<d.length;i++){
    const start=d[i-1],len=d[i]-start,H=ys[i]-ys[i-1],n=finish?.count??Math.max(1,Math.round(H/.16));
    for(let j=0;j<n;j++){
      const [x,z]=at(start+(j+.5)*len/n);
      pen.use('concrete',j&1?0xb5b0a5:0xaca79b);
      const top=ys[i-1]+H*(j+1)/n;
      pen.box(x,top-.34,z,W,.34,len/n+.02,h,true);
      if(finish&&H){
        const [u,v]=at(start+j*len/n+.025);
        pen.use('tile',finish.nosing).box(u,top-.035,v,W-.22,.04,.08,h)
      }
    }
    for(const k of[-1,1]){
      const edge=k*(W/2-.04),point=(f:number):V=>{const [x,z]=at(start+len*f,edge);return [x,ys[i-1]+H*f,z]};
      const [ax,ay,az]=point(0),[bx,by,bz]=point(1);
      pen.use('metal',finish?.rail??GREEN);
      for(const o of[1,.5])pen.bar([ax,ay+o,az],[bx,by+o,bz],o===1?.03:.018,o===1?.03:.018,5);
      const N=Math.ceil(len/1.4);
      for(let q=0;q<=N;q++){
        const [x,y,z]=point(q/N);
        if(i===1||q)pen.bar([x,y,z],[x,y+1,z],.022,.022,4);
        if(q){const [u,v,t]=point((q-1)/N);w.addWall([u,t],[x,z],v-.34,y+1,false)}
      }
      if(finish?.infill!==undefined){
        pen.use('metal',finish.infill);
        const count=Math.ceil(len/.16);
        for(let j=1;j<count;j++){
          const [x,y,z]=point(j/count);
          pen.pole(x,y+.12,z,.83,.016,.016,4)
        }
      }
      pen.use('concrete',0xa9a498);pen.beam([ax,ay+.12,az],[bx,by+.12,bz],.1,.5)
    }
  }
  if(rest){const [x,z]=at(l/2),G=y(x,z);pen.use('concrete',0xaaa599);pen.pole(x,G,z,Y-G-.34,.22,.22,8);w.addPost(x,z,.22,G-1,Y-.34)}
}
// At the end of w1570280747 the stairs turn 90 degrees off the deck.
// The return walk passes underneath the landing and both slip roads.
function portsdownSteps(pen:Pen,w:World,y:H){
  const a:Pt=[189.25,35.65],b:Pt=[190.95,37.35],bottom:Pt=[194.45,40.85];
  pen.use('concrete',0xaaa599).beam([a[0],19.22,a[1]],[b[0],19.22,b[1]],2.4,.34);
  w.addStrip([a,b],2.4,[19.2,19.2],.34);
  const rim:Pt[]=[[188.4,36.5],[190.1,34.8],[191.8,36.5]];
  pen.use('metal',GREEN);
  for(let i=0;i<rim.length;i++){
    const [x,z]=rim[i];pen.bar([x,19.2,z],[x,20.2,z],.03,.03,5);
    if(i)for(const h of[19.7,20.2])pen.bar([rim[i-1][0],h,rim[i-1][1]],[x,h,z],.03,.03,5)
  }
  w.addRail(rim,18.86,20.2);
  flight(pen,w,y,bottom,b,y(...bottom),19.2,2.4,false)
}
/** Beach Road, w546689570. Both wings in the survey are return stairs
 * (w546689566 and w546689569), not part of the level deck. Keep them with
 * the span even where they cross the north and east tile boundaries. */
function beachPlan(){
  const a:Pt=[487.5,-.1],e:Pt=[511.3,27.7],length=dist(a,e),ux=(e[0]-a[0])/length,uz=(e[1]-a[1])/length;
  const pt=(d:number,o:number):Pt=>[a[0]+ux*d+uz*o,a[1]+uz*d-ux*o];
  return {a,e,length,pt}
}
function beachRoad(pen:Pen,w:World,b:Batcher,y:H,Y:number){
  const {a,e,length,pt}=beachPlan();
  const deck=[a,e,pt(length,2.5),pt(0,2.5)];
  b.prism(deck,Y-.5,Y,'concrete',0xb8b3a7);w.addSurface(deck,Y,undefined,.5);
  b.prism(deck,Y+2.65,Y+2.77,'metal',0xb4b8b5);w.addSurface(deck,Y+2.77,undefined,.12);
  bridgeRail(pen,w,a,e,Y);bridgeRail(pen,w,pt(2,2.5),pt(length-2,2.5),Y);
  for(const o of[.1,2.4])for(const {x,z} of along([pt(2.1,o),pt(length-2.1,o)],3,.1)){
    pen.use('metal',0x8d9294);pen.pole(x,Y,z,2.65,.045,.045,6)
  }
  for(const side of[1,-1]){
    const at=(u:number,v:number)=>pt(side>0?u:length-u,v),foot=at(-1,2.5),G=y(...foot),M=(G+Y)/2;
    const [px,pz]=at(1,1.9),base=y(px,pz);
    pen.use('concrete',0xaaa599);pen.pole(px,base,pz,Y-.5-base,.3,.3,10);
    w.addPost(px,pz,.33,base-1,Y-.5);
    bridgeRail(pen,w,at(0,0),at(0,2.5),Y);
    const turn=[at(-2,8.5),at(-2,10.3),at(2,10.3),at(2,8.5)];
    b.prism(turn,M-.34,M,'concrete',0xb8b3a7);w.addSurface(turn,M,undefined,.34);
    for(let i=1;i<turn.length;i++)bridgeRail(pen,w,turn[i-1],turn[i],M);
    const canopy=[at(-2,2.5),turn[1],turn[2],at(2,2.5)];
    b.prism(canopy,Y+2.65,Y+2.77,'metal',0xb4b8b5);w.addSurface(canopy,Y+2.77,undefined,.12);
    for(const u of[-1.9,1.9]){
      const [x,z]=at(u,10.2),base=y(x,z);
      pen.use('concrete',0xaaa599);pen.pole(x,base,z,M-base-.34,.2,.2,8);w.addPost(x,z,.2,base-1,M-.34);
      pen.use('metal',0x8d9294);pen.pole(x,M,z,Y+2.65-M,.045,.045,6)
    }
    flight(pen,w,y,foot,at(-1,8.5),G,M,2,false);
    flight(pen,w,y,at(1,8.5),at(1,2.5),M,Y,2,false)
  }
}
/** LTA 52002 joins One Raffles Link to Marina Square. The recorded outline
 * stops over the kerbs. Carry the floor and roof into both facades. */
function rafflesLink(pen:Pen,w:World,b:Batcher,Y:number){
  const side=(s:number):[Pt,Pt]=>[[6.15-s*.55,232.75+s*2.1],[24.6-s*.55,237.55+s*2.1]];
  const [a,e]=side(1),[c,d]=side(-1),deck=[a,e,d,c];
  b.prism(deck,Y-.55,Y,'concrete',0xdddcd5);w.addSurface(deck,Y,undefined,.55);
  b.prism(deck,Y+2.65,Y+2.96,'metal',0xebe9e2);w.addSurface(deck,Y+2.96,undefined,.31);
  for(const [start,end] of [[a,e],[c,d]]){
    const beam=(top:number,depth:number,width:number)=>pen.beam([start[0],Y+top,start[1]],[end[0],Y+top,end[1]],width,depth);
    pen.use('metal',0xe5e5de);beam(.23,.81,.22);beam(2.98,.43,.22);
    pen.use('glass',0x799293);beam(1.08,.85,.09);
    pen.use('metal',0x546568);beam(1.14,.06,.14);
    w.addWall(start,end,Y-.55,Y+1.14,false);
    pen.use('metal',0xe5e5de);
    for(let i=1;i<8;i++){
      const x=start[0]+(end[0]-start[0])*i/8,z=start[1]+(end[1]-start[1])*i/8;
      pen.pole(x,Y+.23,z,2.32,.07,.07,8)
    }
  }
}
/** The survey has footprints but no stair positions. Each pair locates the
 * opening on the actual outline, then the foot of the flight, in tile metres.
 * Match by position so reordering the rings or vertices doesn't move a gate. */
type Access=[gateX:number,gateZ:number,footX:number,footZ:number,width?:number];
const approaches:Record<string,Access[]>={
  '-21_-7':[[250.15,432.25,257.9,423.5,1.8],[201.35,479.05,192.5,471,1.8]],
  '23_-18':[[423.375,374.575,413.2,384.65],[426.075,371.775,435,362.9],
    [446.425,397.725,436.3,407.75]],
  '19_-15':[[292.1,128.6,294.95,118.8,1.6],[316.25,136,319.55,126.15,1.6]],
  '-12_-34':[[21.833,177.211,38.56,170.04],[5,139.45,17.6,133.97]],
  '-3_2':[[241.21,294.96,248.37,286.61],[213.52,284.72,208.82,295.08]],
  '-2_0':[[410.48,16.24,411.82,3.1,1.5],[394.87,18.03,395.18,31]],
  '-2_1':[[292.45,229.94,286.19,240.07,1.42],[312.36,249.27,306.37,257.86]],
  '-1_0':[[131.93,135.67,126.12,146.34],[179.87,149.03,186.01,138.68]],
  '0_-3':[[124.51,335.0,114.96,325.33],[109.9,360.9,119.73,370.27],
    [183.14,424.55,187.26,411.92],[115.28,396.17,112.23,381.58],
    [211.67,260.31,197.9,273.7],[250.51,283.41,259.8,272.3]],
  '0_-2':[[217.53,169.45,219.19,157.8],[186.85,159.42,191.04,150.58]],
  '1_-4':[[226.39,216.68,214.83,221.2],[219.02,183.06,228.4,177.3],
    [385.39,115.84,398.44,106.76,1.66],[359.82,97.59,363.75,80.57],
    [262.1,269.62,264.78,260.61],[299.47,342.57,287.38,355.66]],
  '1_-2':[[234.77,498.25,245.35,493.68],[220.98,479.88,210.69,484.09]],
  '2_-25':[[405.25,319.35,394.31,324.04],[444.85,401.25,455.66,396.62]],
  '2_-24':[[419.2,277.05,408.71,280.2],[458.85,357.55,469.82,352.84]],
  '3_-24':[[160.61,123.21,151.05,132.01],[137.36,84.51,146.63,77.6]],
  '5_-25':[[389.97,412.04,395.8,420.81],[333.21,426.02,328.68,415.42]],
  '5_-24':[[202.95,75.84,193.26,82.8],[177.45,33.71,186.88,26.84]],
  '6_-24':[[286.06,142.69,296.52,135.47],[290.35,179.05,280.96,183.77]],
  '6_-23':[[239.35,260.18,252.38,269.28],[269,230.11,266.8,217.5]],
  '7_-24':[[431.24,266.3,421.89,271.13],[423.89,226.74,435.37,221.27],
    [117.82,214.89,109.93,221.63],[109.01,178.3,119.19,170.68]],
  '7_-23':[[412.87,412.03,422.3,407.35],[384.34,386.37,374.92,391.08]],
  '7_-22':[[335.47,129.91,342.32,139.64],[284.13,161.87,277.18,152.21],
    [247.73,26.82,236.34,33.7],[238.86,-2.12,251.31,-10.58]],
  '8_-25':[[278.07,354.3,283.23,366.59],[231.15,369.18,225.61,357.57]],
  '8_-24':[[105.48,177.28,106.88,188.94],[164.83,171.37,169.37,180.87],
    [194.27,483.64,192.84,472.78],[163.44,474.26,157.3,460.68],
    [81.16,414.19,88.88,420.09],[31.74,434.71,26.59,424.06],
    [337.8,414.36,353.02,413.07],[315.35,365.03,329.03,359.11]],
  '8_-23':[[262.15,77.61,251.88,78.31],[264.5,124.4,254.96,128.86],
    [439.99,36.5,445.12,45.77],[408.8,24.73,405.24,35.14]],
  '8_-21':[[16.67,411.35,24.92,421.56],[-12.28,428.4,-20.84,418.99]],
  '9_-24':[[437.5,291.04,437.21,279.02],[403.8,286.92,403.18,274.95]],
  '9_-23':[[506.24,224.89,505.31,213.94],[473.15,229.96,469,218.6],
    [276.38,52.05,266.23,58.06],[255.11,9.72,266.61,3.97],
    [505.1,382.05,504.09,370.16],[476.17,380.89,478.3,366.66]],
  '9_-22':[[204.14,351.3,206.33,339.78],[236.9,360.88,235.4,373.45],
    [329.74,274.43,323.31,284.67],[309.85,251.46,315.12,238.17,1.76]],
  '9_-21':[[4.58,12.41,1.07,0.19],[30.02,25.92,33.47,40.42]],
  '10_-24':[[83.41,76.58,95.46,66.21],[62.62,54.95,69.44,44.85],
    [522.34,211.15,511.44,218.5],[433.03,64.99,442.56,58.26]],
  '10_-23':[[115.07,102.87,103.84,110.59],[91.02,61.79,103.78,54.53],
    [350.93,254.59,352.75,267.17],[374.54,235.0,373.68,224.51]],
  '10_-22':[[243.54,327.54,250.7,340.92],[195.53,340.76,191.54,329.61],
    [425.37,122.82,428.43,114.1],[453.14,147.4,447.94,161.37]],
  '11_-23':[[223.02,467.31,225.74,455.87],[269.62,482.48,264.75,496.57],
    [11.74,442.68,-0.78,440.42],[30.04,408.04,42.51,410.58]],
};
const stairRuns=new Map<string,[Pt,Pt][]>();
export function reserveStair(i:number,j:number,[x,z]:Pt,[u,v]:Pt){
  for(let a=Math.floor((Math.min(x,u)-4)/512);a<=Math.floor((Math.max(x,u)+4)/512);a++){
    for(let b=Math.floor((Math.min(z,v)-4)/512);b<=Math.floor((Math.max(z,v)+4)/512);b++){
      const key=(i+a)+'_'+(j+b);
      if(!stairRuns.has(key))stairRuns.set(key,[]);
      stairRuns.get(key)!.push([[x-a*512,z-b*512],[u-a*512,v-b*512]])
    }
  }
}
reserveStair(8,-25,[97.7,508.8],[103.4,510.7]);
// Keep the covered approach posts clear of the two stairs at Holland Road.
reserveStair(-14,-6,[332.36,24.24],[337.8,29.22]);
reserveStair(-14,-6,[297.4,47],[308.2,54.91]);
// Keep the turn from the foot of w664013123 to the covered walk open.
reserveStair(-21,-7,[192.5,471],[196.1,467.7]);
// Both feet of the footbridge over Jurong Town Hall Road, where the covered walks meet them.
reserveStair(-27,-12,[276.66,136.15],[278.01,129.59]);
reserveStair(-27,-12,[237.79,114.26],[236.34,121.31]);
// The park connectors below its west end and beside the East West Line, where two covered walks meet.
reserveStair(-27,-12,[241.6,124.4],[242.2,121.8]);
reserveStair(-26,-12,[13.2,121.7],[16.4,124.05]);
// The feet of the ramps and stairs of the Siglap overhead bridge, and the turn from the covered way to its north stair.
reserveStair(13,-5,[298.5,446.3],[296.8,446.7]);
reserveStair(13,-5,[314.7,449.9],[316.3,448.8]);
reserveStair(13,-5,[315.3,447.1],[318.5,445.4]);
reserveStair(13,-4,[326.4,27.5],[324.5,28.1]);
reserveStair(13,-4,[332.1,14.6],[328.3,15.7]);
// The feet of both stairs of the covered bridge at Thomson Road.
reserveStair(-6,-12,[427.1,-15.1],[425.8,-6.1]);
reserveStair(-6,-12,[424.8,39.6],[417.6,38.6]);
// The steps of the two footbridges over Ang Mo Kio Avenue 5.
reserveStair(-2,-20,[325.4,111.3],[349.1,112.7]);
reserveStair(-2,-20,[320.9,153.1],[338.2,156.2]);
reserveStair(0,-20,[-11.9,179.3],[1.4,177.2]);
reserveStair(0,-20,[-3.7,214.8],[6.8,213.2]);
for(const {i,j,stairs} of bukitTimahBridges)for(const {head,foot,turn} of stairs){
  const at=([x,z]:Pt):Pt=>[x-i*512,z-j*512];
  reserveStair(i,j,at(head),at(turn?.from??foot));
  if(turn){reserveStair(i,j,at(turn.from),at(turn.to));reserveStair(i,j,at(turn.to),at(foot))}
}
for(const [key,access] of Object.entries(approaches)){
  const [i,j]=key.split('_').map(Number);
  for(const [x,z,u,v] of access)reserveStair(i,j,[x,z],[u,v])
}
{
  const {length,pt}=beachPlan();
  for(const end of [0,length])for(const u of [end-1,end+1])reserveStair(1,-4,pt(u,2.5),pt(u,10.3))
}
/** Keep the full 2 m approach clear, including the last step on either side of a tile edge. */
export function stairSpace(t:RawTile):Space{
  const runs=stairRuns.get(t.i+'_'+t.j);
  return (x,z,r)=>!runs?.some(([a,b])=>segDist(x,z,a,b)<1+r)
}
/** Surveyed signs and their lamp posts may coincide with a new stair.
 * Move the pair together to the closest free strip of pavement. */
function besideStairs(t:RawTile,d:RegionData,m:RoadMask,paths:RoadGrid):typeof settle{
  if(!stairRuns.has(t.i+'_'+t.j))return settle;
  const clear=stairSpace(t);
  return (_,x,z)=>{
    const p=settle(m,x,z);
    if(!p||clear(...p,.38))return p;
    for(let i=1;i<=10;i++)for(let k=0;k<16;k++){
      const [dx,dz]=dir(k*Math.PI/8),u=p[0]+i*.25*dx,v=p[1]+i*.25*dz;
      if(!inside(u,v)||!clear(u,v,.38)||m.road(u,v)||paths.near(u,v,.85))continue;
      if(!d.buildings.some(b=>b.minH<3&&inPoly(u,v,b.poly)))return [u,v]
    }
    return null
  }
}
function bridgeRail(pen:Pen,w:World,a:Pt,e:Pt,Y:number,solid=true,colour=GREEN){
  if(dist(a,e)<(solid ? .001 : .3))return;
  if(solid)w.addWall(a,e,Y-.2,Y+1.12,false);
  pen.use('metal',colour);for(const o of[1.12,.6,.15])pen.bar([a[0],Y+o,a[1]],[e[0],Y+o,e[1]],.026,.026,4)
}
function bridgePlants(pen:Pen,green:number[],a:Pt,e:Pt,k:number,D:number){
  // Planter troughs outside the parapet, with something growing in them.
  if(dist(a,e)>8){const[c,s]=dir(Math.atan2(e[0]-a[0],-(e[1]-a[1]))-k*Math.PI/2),A:V=[a[0]+c*.28,D+.85,a[1]+s*.28],B:V=[e[0]+c*.28,D+.85,e[1]+s*.28];pen.use('concrete',0xbdb8ac);pen.beam(A,B,.5,.55);for(const v of along([a,e],.46,.2)){const q=(Math.abs(Math.sin(v.x*12.9+v.z*78.2))*43758.5)%1,u=(q*7)%1,o=.34+.22*u,x=v.x+c*o,z=v.z+s*o,Y=D+.55+.3*((q*13)%1),R=.27+.16*((q*29)%1);pen.use('fabric',[0x40582a,0x2f471e,0x4b6331,0x384f24][(q*4)|0],false);green.push(v.x+c*(.34+.2*u),D+.44+.24*((q*13)%1),v.z+s*(.34+.2*u),.42+.14*q,1,q);pen.bar([x-c*.02,Y-.06-.16*u*u,z-s*.02],[x-c*.04,Y+.1,z-s*.04],R*.3,R*.72,5);pen.bar([x-c*.04,Y+.1,z-s*.04],[x-c*.1,Y+.3,z-s*.1],R*.72,R*.2,5);
    if(u>.6)for(let i=0;i<3;i++){pen.use(fine,0xa24a74,false);const g=(q*(31+i*17))%1,X=x+c*(.05+R*.8)+(e[0]-a[0])/dist(a,e)*(g-.5)*.5,Z=z+s*(.05+R*.8)+(e[1]-a[1])/dist(a,e)*(g-.5)*.5,G=Y-.1+.4*((g*7)%1);pen.tint(g>.5?0xb0568a:0xa24a74);pen.bar([X,G,Z],[X,G+.1,Z],.03,.075,4);pen.bar([X,G+.1,Z],[X,G+.16,Z],.075,.02,4)}}}
}
// Bedok Park Connector has close-set vertical balusters on the ramps and
// planter troughs only on the level crossing above the PIE.
export function bedokDetail(pen:Pen,green:number[],walk:{line:Pt[];ys:number[];W:number}){
  const {line,ys,W}=walk;
  for(const side of [-1,1]){
    const rail=offsetLine(line,side*(W-.1));
    for(let i=1;i<rail.length;i++){
      const a=rail[i-1],b=rail[i],length=dist(a,b);
      pen.use(rod,0xa9adaf,false);
      for(const v of along([a,b],.16,.08)){
        const y=ys[i-1]+(ys[i]-ys[i-1])*v.d/length;
        pen.bar([v.x,y+.14,v.z],[v.x,y+.96,v.z],0,0,3)
      }
      if(ys[i]===ys[i-1]&&length>12){
        const cut=(t:number):Pt=>[a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t];
        bridgePlants(pen,green,cut(.045),cut(.955),-side,ys[i]-.5)
      }
    }
  }
}

// Boon Lay Way. The survey includes the covered approaches in the outline.
// w900997696 turns back twice on w155433044 before reaching w155433042.
function boonPoint(u:number,v:number):Pt{
  const n=Math.hypot(36.1,32);
  return [280.4+(-36.1*u+32*v)/n,129.9+(-32*u-36.1*v)/n]
}
reserveStair(-24,-10,boonPoint(0,2.6),boonPoint(0,-.8));
reserveStair(-24,-10,boonPoint(0,-.8),boonPoint(10.8,-.8));
reserveStair(-24,-10,boonPoint(2,-2.8),boonPoint(10.8,-2.8));
reserveStair(-24,-10,boonPoint(13.9,51.6),boonPoint(26,51.6));
function boonLay(pen:Pen,w:World,b:Batcher,y:H,Y:number,green:number[]){
  const at=boonPoint,foot=at(.6,-.8),G=y(...foot),low=G+.8,A=G+(Y-G)*.46,B=G+(Y-G)*.72;
  const finish={rail:0xadb3b3,nosing:0xb55c40};
  function slab(p:Pt[],h:number,depth:number){
    b.prism(p,h-depth,h,'concrete',0xb8b3a7);
    w.addSurface(p,h,undefined,depth)
  }
  function rail(h:number,...p:Pt[]){
    for(let i=1;i<p.length;i++){
      const a=p[i-1],e=p[i],n=Math.ceil(dist(a,e)/1.4);
      bridgeRail(pen,w,a,e,h,true,finish.rail);
      for(let k=i===1?0:1;k<=n;k++){
        pen.pole(a[0]+(e[0]-a[0])*k/n,h,a[1]+(e[1]-a[1])*k/n,1.12,.026,.026,5)
      }
    }
  }
  function pier(u:number,v:number,h:number){
    const [x,z]=at(u,v),base=y(x,z);
    pen.use('concrete',0xaaa599);pen.pole(x,base,z,h-base,.3,.3,10);
    w.addPost(x,z,.33,base-1,h)
  }
  function column(u:number,v:number,h:number){
    const [x,z]=at(u,v);
    pen.use('metal',0x8d9294);pen.pole(x,h,z,2.68,.045,.045,6)
  }
  function cover(u:number,end:number,v:number,width:number,h:number,top=h){
    const point=(s:number,t:number,o:number):V=>{const [x,z]=at(s,o);return [x,t+2.77,z]};
    pen.use('metal',0xb4b8b5).beam(point(u,h,v),point(end,top,v),width,.12);
    w.addStrip([at(u,v),at(end,v)],width,[h+2.77,top+2.77],.12);
    for(const edge of [v-width/2,v+width/2]){
      pen.use('metal',0x476884).beam(point(u,h,edge),point(end,top,edge),.05,.17)
    }
  }
  const west=[at(8.8,.2),at(10.8,.2),at(10.8,-3.8),at(8.8,-3.8)];
  const east=[at(4,-3.8),at(2,-3.8),at(2,2.4),at(4,2.4)];
  slab(west,A,.34);rail(A,...west);
  slab(east,B,.34);rail(B,...east);rail(B,at(4,-1.8),at(4,.4));
  const rest=[at(2.4,-1.8),at(3.7,-1.8),at(3.7,.2),at(2.4,.2)];
  slab(rest,low,.34);rail(low,rest[0],rest[1]);rail(low,rest[2],rest[3]);
  flight(pen,w,y,foot,at(2.4,-.8),G,low,2,false,finish);
  flight(pen,w,y,at(3.7,-.8),at(8.8,-.8),low,A,2,false,finish);
  flight(pen,w,y,at(8.8,-2.8),at(4,-2.8),A,B,2,false,finish);
  flight(pen,w,y,at(4,1.4),at(11.1,1.4),B,Y,2,false,finish);
  const deck=[at(11.1,.4),at(13.9,.4),at(13.9,50.6),at(13.9,52.6),at(11.1,52.6)];
  slab(deck,Y,.5);rail(Y,deck[0],deck[1],deck[2]);rail(Y,deck[3],deck[4],at(11.1,2.4));
  bridgePlants(pen,green,deck[1],deck[2],ccw(deck),Y-.5);
  bridgePlants(pen,green,deck[4],at(11.1,2.4),ccw(deck),Y-.5);
  const north=at(26,51.6),N=y(...north);
  flight(pen,w,y,north,at(13.9,51.6),N,Y,2,true,finish);
  // The first flight passes beneath the upper landing and shares the return flight's roof.
  cover(-1,.6,-.05,3.5,G+.12);
  cover(.6,2,-.8,2,G+.12,low);
  cover(8.8,10.8,-1.8,4,A);
  cover(4,8.8,-1.8,4,B,A);
  cover(2,4,-.7,6.2,B);
  cover(4,11.1,1.4,2,B,Y);
  cover(11.1,12.5,26.5,52.2,Y,Y+.2);
  cover(12.5,13.9,26.5,52.2,Y+.2,Y);
  cover(13.9,26,51.6,2,Y,N);
  for(const u of [11.1,13.9]){
    const [x,z]=at(u,.4),[a,c]=at(u,52.6);
    pen.use('metal',0x476884).beam([x,Y+2.77,z],[a,Y+2.77,c],.05,.17)
  }
  for(const v of [-1.72,.12])column(.65,v,G+.13);
  for(const v of [8,32,51.6])pier(12.5,v,Y-.5);
  for(const u of [11.2,13.8])for(let v=3;v<50;v+=3)column(u,v,Y);
  for(const [u,v,h] of [[10.3,-3.1,A],[10.3,-.1,A],[2.5,-3.1,B],[2.5,.95,B]]){
    pier(u,v,h-.34);column(u<4?2.08:10.72,v,h)
  }
  for(const v of [50.7,52.5]){
    column(13.8,v,Y);column(19.95,v,(Y+N)/2);column(26,v,N)
  }
}

// Holland Road 50532. The survey includes the shelter over both stairs.
// w933358242 turns back at w933358243 to meet w152600531 below.
function hollandRoad(pen:Pen,w:World,b:Batcher,y:H,roof:Pt[],Y:number,green:number[],faces:number[]){
  const at=(u:number,v:number):Pt=>[333.3+.736*u-.677*v,21.3+.677*u+.736*v];
  const finish={rail:0x969fa2,nosing:0xd3ab4d,infill:0xc8cbca};
  // w1183637951 meets the podium above the driveway. Leave the tower closed.
  const link:Pt[]=[[335.96,20.45],[340.1,19.1],[345.5,17.4],[349.9,18],[352.6,14.6],
    [359.9,16.6],[362.3,15.6],[363.4,14],[364.15,12.1]];
  const left=offsetLine(link,-1.12),right=offsetLine(link,1.12);
  const walk=[...left,...right.slice().reverse()];
  b.prism(walk,Y-.35,Y,'concrete',0xaaa294);w.addSurface(walk,Y,undefined,.35);
  const rail=(a:Pt,e:Pt,h:number)=>{
    bridgeRail(pen,w,a,e,h,true,finish.rail);
    const n=Math.ceil(dist(a,e)/.18);
    for(let i=0;i<n;i++)pen.use(rod,finish.rail,false).pole(a[0]+(e[0]-a[0])*i/n,h,a[1]+(e[1]-a[1])*i/n,1.12,.016,.016,4)
  };
  for(const edge of [left,right])for(let i=1;i<edge.length;i++)rail(edge[i-1],edge[i],Y);
  rail(left[left.length-1],right[right.length-1],Y);
  // Extend the landing 5 cm into the link to cover mesh packing error.
  const deck:Pt[]=[...roof.slice(0,5),...roof.slice(8,16),at(2.5,1),at(2.5,-1),
    [336.36,21.51],[335.66,19.37],...roof.slice(18)];
  b.prism(roof,Y+2.65,Y+2.77,'metal',0xb4b8b5);w.addSurface(roof,Y+2.77,undefined,.12);
  b.prism(deck,Y-.5,Y,'concrete',0xb8b3a7);w.addSurface(deck,Y,undefined,.5);
  const side=ccw(deck);
  canopyEdge(pen,roof,Y);
  // North lift n8651604440. The southern shaft fills the opposite survey bay.
  liftTower(pen,w,y,Y,328.53,17.35,.642,2.54,3.02);
  liftTower(pen,w,y,Y,306.72,59.65,-.962,2.54,3.14);
  const rim=offsetLine([...deck,deck[0]],side*.15);
  for(let i=0;i<deck.length;i++){
    // South stair, north stair and podium link, in survey order.
    if(i===4||i===13||i===15)continue;
    const a=deck[i],e=deck[(i+1)%deck.length];
    rail(a,e,Y);
    bridgePlants(pen,green,a,e,side,Y-.5);
    if(dist(a,e)>25)crossingSide(pen,faces,a,e,side,Y);
    for(const s of along([rim[i],rim[i+1]],3,.35))if(inPoly(s.x,s.z,roof)&&inPoly(s.x,s.z,deck))pen.use('metal',GAL).pole(s.x,Y,s.z,2.65,.045,.045,6)
  }
  const foot=at(1.3,2.8),mid=(Y+y(...foot))/2;
  const turn=[at(7.75,-1),at(9.7,-1),at(9.7,3.8),at(7.75,3.8)];
  b.prism(turn,mid-.34,mid,'concrete',0xb8b3a7);w.addSurface(turn,mid,undefined,.34);
  for(let i=1;i<turn.length;i++)rail(turn[i-1],turn[i],mid);
  rail(at(7.75,1),at(7.75,1.8),mid);
  flight(pen,w,y,foot,at(7.8,2.8),y(...foot),mid,2,false,finish);
  flight(pen,w,y,at(7.8,0),at(2.45,0),mid,Y,2,false,finish);
  const south:Pt=[298.5,47.8];
  flight(pen,w,y,south,[308.2,54.91],y(...south),Y,2.65,true,finish);
  for(const [x,z] of [at(9.45,-.82),at(9.45,3.32),[299.4,47.1],[298.1,48.8]] as Pt[]){
    const G=y(x,z);pen.use('metal',GAL).pole(x,G,z,Y+2.65-G,.085,.085,8);w.addPost(x,z,.09,G-1,Y+2.65)
  }
  for(const [x,z] of [[331.9,22.6],[309.8,56.4]]){
    const G=y(x,z);pen.use('concrete',0xaaa599).pole(x,G,z,Y-.5-G,.3,.3,10);w.addPost(x,z,.33,G-1,Y-.5)
  }
}

// Woodlands Road at Kranji station, w162282186. The survey draws the roofs over
// the three stairs as part of the deck, and says nothing of the stairs. A guessed
// flight then came down across the Rail Corridor. These are the mapped ones:
// w159688364 beside the road, w162282187 and w661798141 at the station.
// NParks sends people from the station over this bridge, by stairs or lifts. The
// lift by the trail fills the bay in the outline there. Where the one at the
// station stands is not on record, so it is left out.
/** Metres from the station end of the mapped span towards the trail, and west of it. */
const kranjiAt=(u:number,v:number):Pt=>[227.8-.5613*u-.8275*v,392-.8275*u+.5613*v];
/** The foot and the head of each stair, and whether it has a landing. The short one rises between the rails of the deck. */
const kranjiStairs:[Pt,Pt,boolean][]=[
  [kranjiAt(40.12,23.17),kranjiAt(41.55,2.1),true],
  [kranjiAt(.68,-22.69),kranjiAt(.18,-6.1),true],
  [kranjiAt(-.03,9.57),kranjiAt(0,0),false]
];
for(const [foot,head] of kranjiStairs)reserveStair(-21,-31,foot,head);
function kranjiNode(pen:Pen,w:World,b:Batcher,y:H,Y:number,green:number[]){
  const at=kranjiAt;
  const deck=[at(-3.4,-6.1),at(39.1,-6.1),at(42.2,-6.1),at(45.7,-6.1),at(45.7,2.1),
    at(1,2.1),at(1,0),at(-1,0),at(-1,2.1),at(-3.4,2.1)];
  const roof=[deck[0],deck[3],deck[4],deck[9]],k=ccw(deck);
  b.prism(deck,Y-.5,Y,'concrete',0xb8b3a7);w.addSurface(deck,Y,undefined,.5);
  b.prism(roof,Y+2.65,Y+2.77,'metal',0xb4b8b5);w.addSurface(roof,Y+2.77,undefined,.12);
  const parapet=(a:Pt,e:Pt)=>{bridgeRail(pen,w,a,e,Y);bridgePlants(pen,green,a,e,k,Y-.5)};
  for(let i=0;i<deck.length;i++){
    const a=deck[i],e=deck[(i+1)%deck.length];
    if(i===0){parapet(a,at(-.82,-6.1));parapet(at(1.18,-6.1),e)}
    else if(i===4){parapet(a,at(42.55,2.1));parapet(at(40.55,2.1),e)}
    // Open to the lift, and to the short stair.
    else if(i!==1&&i!==6)parapet(a,e)
  }
  liftTower(pen,w,y,Y,...at(40.65,-8.1),Math.atan2(.5613,-.8275),3.9,3.1);
  const L=[...roof,roof[0]];
  for(const s of along(offsetLine(L,k*.15),3,.4))if(!kranjiStairs.some(([foot,head])=>segDist(s.x,s.z,foot,head)<1.2)&&dist([s.x,s.z],at(40.65,-6.1))>1.6)
    pen.use('metal',0x8d9294).pole(s.x,Y,s.z,2.65,.045,.045,6);
  for(const [u,v] of [[-2.77,.34],[6.42,1.32],[21.42,1.41],[37.22,-5.2],[38.6,1.3]]){
    const [x,z]=at(u,v),G=y(x,z);
    pen.use('concrete',0xaaa599).pole(x,G,z,Y-.5-G,.3,.3,10);w.addPost(x,z,.33,G-1,Y-.5)
  }
  for(const [foot,head,rest] of kranjiStairs){
    const G=y(...foot),l=dist(foot,head),ux=(head[0]-foot[0])/l,uz=(head[1]-foot[1])/l;
    flight(pen,w,y,foot,head,G,Y,2,rest);
    // A roof over each flight, down from the edge of the one over the deck.
    const end=rest?l:l-2.1,p=(d:number,o:number,h:number):V=>[foot[0]+ux*d-uz*o,G+(Y-G)*d/l+h,foot[1]+uz*d+ux*o];
    const [a,e]=[p(0,0,2.77),p(end,0,2.77)];
    pen.use('metal',0xb4b8b5).beam(a,e,2.3,.12);
    w.addStrip([[a[0],a[2]],[e[0],e[2]]],2.3,[a[1],e[1]],.12);
    const n=Math.ceil(end/3);
    for(let i=0;i<=n;i++)for(const o of [-.96,.96]){
      const [x,h,z]=p(end*i/n,o,0);
      pen.use('metal',0x8d9294).pole(x,h,z,2.65,.045,.045,6)
    }
  }
}

// Ang Mo Kio Avenue 3. The two stairways turn onto the sides of the
// crossing. The west return passes above the entrance, a separate floor.
const amkWays=new Set(['w480094521','w1271855859','w1271855856']);
const amkAt=(u:number,v:number):Pt=>{
  const l=Math.hypot(27.7,21.3),c=27.7/l,s=21.3/l;
  return [383.1+c*u-s*v,457.9+s*u+c*v]
};
export const amkPaving:[Pt[],number,number[]]=[[amkAt(-.5,3.75),amkAt(3.75,3.75)],3.6,[16.55,16.55]];
export function amkBridge(pen:Pen,w:World,b:Batcher,y:H){
  const at=amkAt,top=22.85,west=18.45,east=19.35,foot=amkPaving[2][0];
  const finish={rail:0xa9adaf,nosing:0xb55c40};
  function slab(a:number,z:number,e:number,t:number,h:number,depth=.34){
    const p=[at(a,z),at(e,z),at(e,t),at(a,t)];
    b.prism(p,h-depth,h,'concrete',0xb8b3a7);
    w.addSurface(p,h,undefined,depth)
  }
  function rail(h:number,...points:Pt[]){
    for(let i=1;i<points.length;i++){
      const a=points[i-1],e=points[i];
      bridgeRail(pen,w,a,e,h,true,finish.rail);
      for(const q of along([a,e],1.4,.05))pen.pole(q.x,h,q.z,1.12,.026,.026,5)
    }
  }
  function pier(u:number,v:number,h:number){
    const [x,z]=at(u,v),base=y(x,z);
    pen.use('concrete',0xaaa599).pole(x,base,z,h-base,.26,.26,10);
    w.addPost(x,z,.26,base-1,h)
  }
  slab(-1,-1.25,36.5,1.25,top,.52);
  rail(top,at(1,1.25),at(36.5,1.25),at(36.5,-1.25));
  rail(top,at(34.5,-1.25),at(-1,-1.25),at(-1,1.25));
  pier(1.75,0,top-.52);pier(32.55,0,top-.52);

  slab(-.8,1.95,4.05,5.55,foot);
  flight(pen,w,y,at(3.15,5.55),at(3.15,8.65),foot,west,1.8,false,finish);
  slab(-1,8.65,4.05,10.65,west);
  rail(west,at(-1,8.65),at(-1,10.65),at(4.05,10.65),at(4.05,8.65));
  rail(west,at(1,8.65),at(2.25,8.65));
  pier(1.6,9.65,west-.34);
  flight(pen,w,y,at(0,8.65),at(0,1.25),west,top,2,false,finish);

  flight(pen,w,y,at(32.4,-3.85),at(32.4,-7.5),17.05,east,2.2,false,finish);
  slab(31.3,-9.7,36.5,-7.5,east);
  rail(east,at(31.3,-7.5),at(31.3,-9.7),at(36.5,-9.7),at(36.5,-7.5));
  rail(east,at(33.5,-7.5),at(34.5,-7.5));
  pier(34,-8.6,east-.34);
  flight(pen,w,y,at(35.5,-7.5),at(35.5,-1.25),east,top,2,false,finish)
}
const jurongPointWays=new Set(['w546899346','w546899347','w897414281','w1534609456','w1534609458']);

// Jurong West Central 3. The surveyed T includes the ground shelter to
// the east of the north lift. Only the west arm climbs to the crossing.
function jurongPoint(pen:Pen,w:World,b:Batcher,y:H,Y:number,green:number[],faces:number[]){
  const a=Math.atan2(9.4,25.2),c=Math.cos(a),s=Math.sin(a);
  const at=(u:number,v:number):Pt=>[218.4+c*u+s*v,502-s*u+c*v];
  const finish={rail:GAL,nosing:0xe3bd52,infill:0xa2a8a7};
  function slab(p:Pt[],h:number,depth:number){
    b.prism(p,h-depth,h,'concrete',0xb8b5aa);
    w.addSurface(p,h,undefined,depth)
  }
  function rail(h:number,...p:Pt[]){
    for(let i=1;i<p.length;i++){
      const x=p[i-1],z=p[i],n=Math.ceil(dist(x,z)/1.4);
      bridgeRail(pen,w,x,z,h,true,GAL);
      for(let j=i===1?0:1;j<=n;j++)
        pen.pole(x[0]+(z[0]-x[0])*j/n,h,x[1]+(z[1]-x[1])*j/n,1.12,.028)
    }
  }
  function cover(p:Pt,q:Pt,g:number,h:number,width:number){
    pen.use('metal',0x629690).beam([p[0],g+2.78,p[1]],[q[0],h+2.78,q[1]],width,.15);
    w.addStrip([p,q],width,[g+2.78,h+2.78],.15)
  }
  const west=-1.88,east=1.1;
  const deck=[at(west,-1.05),at(1.55,-1.05),at(1.55,1.75),at(east,1.75),
    at(east,16.62),at(2.7,16.62),at(2.7,21.1),at(east,21.1),at(east,30.43),at(west,30.43)];
  slab(deck,Y,.5);
  b.prism(deck,Y+2.63,Y+2.78,'metal',0x629690);
  w.addSurface(deck,Y+2.78,undefined,.15);
  rail(Y,deck[0],deck[1]);
  rail(Y,deck[2],deck[3],deck[4],deck[5],at(2.7,18.5));
  rail(Y,deck[6],deck[7],at(east,22.15));
  rail(Y,at(east,23.95),at(east,29.65));
  rail(Y,at(west,1.15),at(west,29.65));
  for(const k of [-1,1]){
    const u=k===-1?west:east,p=at(u,1.75),q=at(u,16.62);
    bridgePlants(pen,green,p,q,k,Y-.5);
    crossingSide(pen,faces,p,q,k,Y);
    for(const v of [1.75,5.47,9.19,12.9,16.62,21.1,24.12,28.55]){
      const [x,z]=at(u,v);
      pen.use('metal',GAL).pole(x,Y,z,2.65,.065)
    }
  }
  liftTower(pen,w,y,Y,...at(2.85,.35),Math.PI-a,2.6,2.8,true);
  const start=at(4.15,.26),end=at(17.22,.26);
  cover(start,end,y(...start),y(...end),2.65);
  for(const u of [5,8.8,12.6,16.4]){
    const [x,z]=at(u,1.38),base=y(x,z),top=y(...start)+(y(...end)-y(...start))*(u-4.15)/13.07+2.65;
    pen.use('metal',GAL).pole(x,base,z,top-base,.065);
    w.addPost(x,z,.07,base-.2,top)
  }
  liftTower(pen,w,y,Y,...at(4,19.8),Math.PI-a,2.6,2.6);
  bridgeDoor(pen,w,at(-.39,29.62),Y,-a,3.12,1.25,'lobby');
  // The roof follows the two pitches and the level rest of the west stair.
  const foot=at(-17.46,.05),G=y(...foot)+.035,mid=(G+Y)/2;
  flight(pen,w,y,foot,at(west,.05),G,Y,2.2,true,finish);
  const stops=[[-17.46,G],[-13.865,(G+mid)/2],[-10.27,mid],[-9.07,mid],[-5.475,(mid+Y)/2],[west,Y]];
  for(let i=0;i<stops.length;i++){
    const [u,h]=stops[i];
    if(i)cover(at(stops[i-1][0],.05),at(u,.05),stops[i-1][1],h,2.42);
    for(const v of [-.99,1.09]){
      const [x,z]=at(u,v);
      pen.use('metal',GAL).pole(x,h,z,2.65,.06)
    }
  }
  // The uncovered return on the mall side runs back under the deck.
  const bottom=at(1.42,24.85),base=y(...bottom)+.035,turn=(base+Y)/2;
  const landing=[at(8.72,22.15),at(10.36,22.15),at(10.36,25.75),at(8.72,25.75)];
  flight(pen,w,y,bottom,at(8.72,24.85),base,turn,1.8,false,finish);
  slab(landing,turn,.34);
  rail(turn,...landing);
  flight(pen,w,y,at(8.72,23.05),at(east,23.05),turn,Y,1.8,false,finish);
  const [x,z]=at(9.48,23.95),low=y(x,z);
  pen.use('concrete',CONC).pole(x,low,z,turn-low-.34,.26);
  w.addPost(x,z,.26,low-.3,turn-.34)
}
/** The covered bridge over Lornie Road at Thomson Road. LTA's outline holds a stair in the box at each end, about 9.5 m by 5 m and 8 m by
 * 4.4 m, and the map has both fold back once: down away from the deck, round, and out beside the covered walk. Steps and columns are judged. */
const THOMSON_DECK:Pt[]=[[417.96,41.97],[422.9,7.6],[425,-7.3],[422.4,-7.67],[415.3,41.6]];
/** Metres along the deck towards MacRitchie from its end there, and to the right of its right edge. */
const thomsonAt=(s:number,r:number):Pt=>[425+.1414*s+.99*r,-7.3-.99*s+.1414*r];
/** Position `u` metres out from the deck, `v` across: the upper flight at -1.05, the lower at 1.05. Then where the landing starts and ends. */
const THOMSON_ENDS:{q:(u:number,v:number)=>Pt;edge:number;turn:number;end:number}[]=[
  {q:(u,v)=>thomsonAt(u,v-.05),edge:3,turn:7.7,end:9.2},
  {q:(u,v)=>thomsonAt(v-47.55,u),edge:1,turn:6.3,end:7.8}
];
function thomsonStairs(pen:Pen,w:World,b:Batcher,y:H,Y:number){
  for(const {q,turn,end} of THOMSON_ENDS){
    const foot=q(.2,1.05),G=y(...foot)+.03,mid=(G+Y)/2,landing=[q(turn,-2),q(end,-2),q(end,2),q(turn,2)];
    flight(pen,w,y,foot,q(turn,1.05),G,mid,1.9,false);
    b.prism(landing,mid-.34,mid,'concrete',0xb8b3a7);w.addSurface(landing,mid,undefined,.34);
    for(let i=1;i<4;i++)bridgeRail(pen,w,landing[i-1],landing[i],mid);
    bridgeRail(pen,w,q(turn,-.1),q(turn,.1),mid);
    flight(pen,w,y,q(turn,-1.05),q(0,-1.05),mid,Y,1.9,false);
    const [x,z]=q(end-.4,0),low=y(x,z);
    pen.use('concrete',0xaaa599).pole(x,low,z,mid-low-.34,.22,.22,8);w.addPost(x,z,.22,low-1,mid-.34);
    // The roof stands on the landing and on the outer side of the lower flight.
    for(const [u,v,h] of [[end-.1,-1.9,mid],[end-.1,1.9,mid],[turn/2,2.06,(G+mid)/2-.3]]){
      const [x,z]=q(u,v);
      pen.use('metal',0x8d9294).pole(x,h,z,Y+2.65-h,.06,.06,8);w.addPost(x,z,.06,h,Y+2.65)
    }
  }
}
function bridges(t:RawTile,d:RegionData,pen:Pen,y:H,m:RoadMask,w:World,b:Batcher,green:number[],faces:number[]){
  const blocked=(x:number,z:number)=>m.road(x,z)||d.buildings.some(q=>q.minH<3&&Math.abs(q.poly[0][0]-x)<150&&Math.abs(q.poly[0][1]-z)<150&&inPoly(x,z,q.poly));
  if(t.i===-22&&t.j===-25){
    const steps=d.roads.find(r=>r.id==='w1119405985');
    if(steps?.y&&steps.pts.length===3){
      const foot:Pt=[153.54,275.26];
      flight(pen,w,y,foot,steps.pts[2],y(...foot)+.035,steps.y[2],1.8,true,{rail:GAL,nosing:0xc9b67c})
    }
  }
  const access=approaches[t.i+'_'+t.j]??[];
  for(const q of t.over??[]){
    const p=bridgeOutline(t,ring(q.p)),D=Math.max(...p.map(a=>y(...a)))+(q.h||5.4);
    if(bukitTimahGone(t.i,t.j,p))continue;
    // The Eco-Link over the BKE. LTA lists it with the footbridges, but it is a forest for animals (ecoLink.ts).
    if(t.i===-16&&t.j===-16&&inPoly(131,274,p))continue;
    if(t.i===-33&&t.j===-13&&p.length===8&&dist(p[0],[229.5,527.7])<.02){jurongPoint(pen,w,b,y,D+.5,green,faces);continue}
    if(t.i===-14&&t.j===-6&&p.length===21&&inPoly(321,39,p)){hollandRoad(pen,w,b,y,p,D+.5,green,faces);continue}
    if(t.i===-21&&t.j===-31&&inPoly(216.1,374.8,p)){kranjiNode(pen,w,b,y,D+.5,green);continue}
    if(t.i===-24&&t.j===-10&&inPoly(276.4,115.6,p)){boonLay(pen,w,b,y,D+.5,green);continue}
    // Bridge 53667 stood where the Buroh Flyover now crosses West Coast Highway. LTA last edited it in 2014.
    if(t.i===-22&&t.j===-6&&inPoly(222,315,p))continue;
    if(t.i===0&&t.j===-2){
      if(inPoly(13,234,p)){rafflesLink(pen,w,b,D+.55);continue}
      // The 2004 position for 52003 is now the Millenia Walk driveway.
      // Its crossing is the broad link w393090492 further west.
      if(inPoly(434,316,p))continue
    }
    if(t.i===1&&t.j===-4){
      if(inPoly(500.9,14.3,p)){beachRoad(pen,w,b,y,D+.5);continue}
      // w422593549 descends inside the eastern wing. Stop the slab at its head.
      if(inPoly(382.6,116.8,p))for(let i=p.length-1;i>=0;i--)if(p[i][0]>396)p.splice(i,1)
    }
    // Bridge 51024 includes the stair roofs in its survey polygon.
    // Stop the slab at the two landings, keeping the full shelter above.
    const bridge51024=t.i===19&&t.j===-15&&p.length===21&&inPoly(296,117,p);
    // On Loyang Avenue all three wings of the shelter end at footpaths.
    const loyang=t.i===23&&t.j===-18&&p.length===10&&inPoly(436,385,p);
    // Clementi Avenue 3. The roof continues over w1329870672 and w664013123.
    // Leave the actual floor open for both flights.
    const clementi=t.i===-21&&t.j===-7&&p.length===28&&inPoly(226,456,p);
    // Bridge 56070 at Admiralty station. Its arms along the pavements hold the stairs, w1419935884 beside the Woodlands (Ave 7) connector
    // and w206353457 beside the Town Council path. LTA has the second 2.5 m north of the map's line, clear of the lift.
    const admiralty=t.i===-12&&t.j===-34&&p.length===27&&inPoly(10,160,p);
    const thomson=t.i===-6&&t.j===-12&&p.length===15&&inPoly(421,10,p);
    const shelter=bridge51024||loyang||clementi||admiralty||thomson?p.slice():p;
    if(thomson)p.splice(0,p.length,...THOMSON_DECK);
    if(admiralty){p.splice(20,6);p.splice(13,2,[23.5,181.1])}
    if(clementi)p.splice(0,p.length,...p.slice(0,9),p[13],[202.1,478.3],[200.6,479.8],...p.slice(18));
    if(loyang)p.splice(0,p.length,[425.35,371.05],[422.65,373.85],p[4],p[5],[447.15,398.45],p[8],p[9]);
    if(bridge51024)p.splice(0,p.length,[314.9,135.6],[293.4,129],[290.8,128.2],...shelter.slice(7,19),[317.6,136.4]);
    const trail=bukitTimahBridge(t.i,t.j,p);
    if(trail)p.splice(0,p.length,...trail.deck);
    const L=[...p,p[0]],k=ccw(p),roof=q.s!==0;
    if(loyang)canopyEdge(pen,shelter,D+.5);
    b.prism(p,D,D+.5,'concrete',0xb8b3a7);
    w.addSurface(p,D+.5,undefined,.5);
    if(roof){b.prism(shelter,D+3.15,D+3.27,'metal',0xb4b8b5);w.addSurface(shelter,D+3.27,undefined,.12)}
    pen.use('concrete',0xaaa599);const posts:Pt[]=[];for(const s of trail?trail.piers.map(([x,z])=>({x,z})):along(offsetLine(L,k*.7),3,1)){if(!trail&&posts.some(q=>Math.hypot(q[0]-s.x,q[1]-s.z)<9))continue;let near=false;for(const[u,v]of[[0,0],[.7,0],[-.7,0],[0,.7],[0,-.7]])if(m.road(s.x+u,s.z+v))near=true;if(!trail&&(near||blocked(s.x,s.z)||bukitTimahOpen(t.i,t.j,s.x,s.z)))continue;
      // The 10_-24 span continues past the local road mask into 11_-24.
      // Leave the two carriageways clear and retain the centre pier.
      if(t.i===10&&t.j===-24&&s.z>180&&s.x>524&&(s.x<537||s.x>541))continue;
      // The pavement w1447889330 passes under the bridge at Labrador Park station. A pier stood in the middle of it.
      if(t.i===-12&&t.j===2&&segDist(s.x,s.z,[227.9,361.8],[198.3,362.5])<1.6)continue;
      posts.push([s.x,s.z]);const G=y(s.x,s.z);pen.pole(s.x,G,s.z,D-G,.3,.3,10);w.addPost(s.x,s.z,.33,G-1,D)}
    const gaps:{edge:number;a:Pt;e:Pt}[]=[];
    for(const [x,z,bx,bz,width=2] of access){
      const edge=L.findIndex((a,i)=>i>0&&segDist(x,z,L[i-1],a)<.015);
      if(edge<1)continue;
      const a=L[edge-1],e=L[edge],len=dist(a,e);
      if(len<2)continue;
      const dx=(e[0]-a[0])/len,dz=(e[1]-a[1])/len;
      const mid=clamp((x-a[0])*dx+(z-a[1])*dz,1,len-1);
      const at=(t:number,o=0):Pt=>[a[0]+dx*(mid+o)+k*dz*t,a[1]+dz*(mid+o)-k*dx*t];
      const left=at(0,-1),right=at(0,1),top=at(1.4),bot:Pt=[bx,bz];
      const run=dist(top,bot),cx=(bx-top[0])/run,cz=(bz-top[1])/run;
      // The near edge follows the deck. Turn the far edge square to the stairs.
      // Narrow pavements between a fence and a kerb leave less than 2 m.
      const half=width/2;
      const l:Pt=[top[0]+cz*k*half,top[1]-cx*k*half],r:Pt=[top[0]-cz*k*half,top[1]+cx*k*half];
      // Packing the two meshes can open a slit at the T junction.
      // Overlap the slab by 4 cm in both the mesh and the walking surface.
      const apron=[at(-.04,-1),at(-.04,1),r,l];
      b.prism(apron,D+.15,D+.5,'concrete',0xb8b3a7);
      w.addSurface(apron,D+.5,undefined,.35);
      bridgeRail(pen,w,left,l,D+.5);bridgeRail(pen,w,right,r,D+.5);
      gaps.push({edge,a:left,e:right});
      flight(pen,w,y,bot,top,y(...bot),D+.5,width,run>=9,
        loyang?{rail:0x939b9d,nosing:0xd1aa4e,infill:0xc8cbca}:undefined);
      if(loyang)for(const f of [.5,.96])for(const side of [-.91,.91]){
        const u=top[0]+cx*run*f-cz*side,v=top[1]+cz*run*f+cx*side,G=y(u,v);
        pen.use('metal',0x8d9294);pen.pole(u,G,v,D+3.15-G,.075,.075,8);w.addPost(u,v,.09,G-1,D+3.15)
      }
    }
    if(thomson){for(const {q,edge} of THOMSON_ENDS){const side=edge===1?-1:1;gaps.push({edge,a:q(0,-1.05+.95*side),e:q(0,-1.05-.95*side)})}thomsonStairs(pen,w,b,y,D+.5)}
    if(trail){gaps.push(...bukitTimahGaps(trail));bukitTimahStairs(trail,pen,w,y,D+.5,flight)}
    const hasStairs=gaps.length>0;
    const pandan=t.i===-18&&t.j===-8&&dist(p[0],[86.3,249.2])<.01;
    if(pandan)
      gaps.push({edge:1,a:[84.915,245.096],e:[84.266,243.174]});
    // The metal ramp w214331440 meets two edges at this corner.
    // Preserve the flights and parapets elsewhere on the covered span.
    if(t.i===3&&t.j===-9&&p[8]&&dist(p[8],[433.5,393.2])<.01){
      gaps.push({edge:8,a:[432.13,394.57],e:p[8]},
                {edge:9,a:p[8],e:[433.98,392.63]})
    }
    pen.use('metal',0x8d9294);
    const props:Pt[]=bridge51024?[[294.8,116.1],[293.25,121.3],[295.25,121.9],[318.21,126.7],[320.4,126.42]]:admiralty?[[31.8,177.3],[38.9,174.05],[19.35,134.3],[16.4,133]]:[];
    for(const [x,z] of props){
      const G=y(x,z);pen.pole(x,G,z,D+3.15-G,.075,.075,8);w.addPost(x,z,.09,G-1,D+3.15)
    }
    if(roof)for(const s of along(offsetLine(L,k*.15),3,.4))if(!gaps.some(g=>segDist(s.x,s.z,g.a,g.e)<.35))pen.pole(s.x,D+.5,s.z,2.65,.045,.045,6);
    function parapet(a:Pt,e:Pt,edge:number){
      bridgeRail(pen,w,a,e,D+.5,hasStairs||pandan&&edge===1);
      bridgePlants(pen,green,a,e,k,D);
      if(loyang&&dist(a,e)>22){
        crossingSide(pen,faces,a,e,k,D+.5);
        pen.use(rod,0x8b9b95,false);
        for(const q of along([a,e],.16,.08))pen.pole(q.x,D+.5,q.z,1.12,.017,.017,4)
      }
    }
    for(let i=1;i<L.length;i++){
      let from=L[i-1];
      for(const g of gaps.filter(g=>g.edge===i).sort((a,b)=>dist(a.a,from)-dist(b.a,from))){parapet(from,g.a,i);from=g.e}
      parapet(from,L[i],i)
    }
    if(hasStairs||bukitTimahPlain(t.i,t.j,p))continue;
    const c=[0,0];for(const a of p){c[0]+=a[0]/p.length;c[1]+=a[1]/p.length}
    // A flight at each end, along the road, on whichever side has room.
    let A=0,B=0,far=0;for(let i=0;i<p.length;i++)for(let j=i+1;j<p.length;j++){const l=dist(p[i],p[j]);if(l>far){far=l;A=i;B=j}}const ax=Math.atan2(p[B][0]-p[A][0],-(p[B][1]-p[A][1])),[ux,uz]=dir(ax),[sx,sz]=dir(ax+Math.PI/2),run=((q.h||5.4)+.5)/.16*.29+1.2;
    const made=q.ends,ln=q.line;for(const[e,g]of[[p[A],1],[p[B],-1]] as [Pt,number][]){let done=false;if(made&&ln&&!made[dist(e,ln[0])<dist(e,ln[ln.length-1])?0:1])continue;for(const side of[1,-1]){if(done)break;const u=(e[0]-c[0])*ux+(e[1]-c[1])*uz+g*1.25;const edge=(v:number)=>[c[0]+ux*u+sx*v,c[1]+uz*u+sz*v] as Pt;let v=side*30;for(let q=0;q<30;q+=.25){const f=edge(side*q);if(!inPoly(f[0],f[1],p)){v=side*q;break}}const top=edge(v),bot=edge(v+side*run);let ok=inside(...top)&&inside(...bot);for(let q=1;q<=run&&ok;q+=1)for(const o of[-1.1,1.1])if(blocked(top[0]+sx*side*q+ux*o,top[1]+sz*side*q+uz*o))ok=false;if(!ok)continue;stairs(pen,w,bot,top,y(...bot),D+.5,2);done=true}}
  }
}
/** One railway track in the air. `h` is half the deck of a track that stands alone; `join` is how far a deck reaches to meet its neighbour's. */
interface Track{lrt:boolean;p:Pt[];y:number[];h:number;join:number}
/** A cut across a track: middle, height, sideways direction (longer in a bend), and for each side how far the deck reaches, how high its
    edge lies, and whether another track's deck goes on from there. */
interface Cut{x:number;z:number;y:number;nx:number;nz:number;e:[number,number];s:[number,number];on:[boolean,boolean]}
/** The map draws every track as a line of its own, cut into pieces wherever a tag changes. Pieces that meet end to end become one track. Where
    three meet at a switch, the straightest two do, and the third branches off. */
function tracks(t:RawTile):Track[]{const V=(t.via??[]).filter(v=>v.p.length>3),at=new Map<string,number[]>(),next=new Map<number,number>(),out:Track[]=[],used=new Set<number>();
  // The start of piece i is number 2i, its end 2i+1.
  const spot=(e:number)=>{const p=V[e>>1].p,o=e&1?p.length-2:0;return[p[o],p[o+1]]},away=(e:number)=>{const p=V[e>>1].p,o=e&1?p.length-2:0,q=e&1?o-2:2,x=p[q]-p[o],z=p[q+1]-p[o+1],l=Math.hypot(x,z)||1;return[x/l,z/l]};
  for(let e=0;e<V.length*2;e++){const k=V[e>>1].k+spot(e);(at.get(k)??at.set(k,[]).get(k)!).push(e)}
  for(const l of at.values()){const pairs:[number,number,number][]=[];for(const a of l)for(const b of l)if(a<b&&a>>1!==b>>1){const u=away(a),v=away(b);pairs.push([u[0]*v[0]+u[1]*v[1],a,b])}for(const[c,a,b]of pairs.sort((u,v)=>u[0]-v[0]))if(c<-.7&&!next.has(a)&&!next.has(b)){next.set(a,b);next.set(b,a)}}
  const walk=(e:number)=>{const lrt=V[e>>1].k==='lrt',p:Pt[]=[],y:number[]=[];for(let q:number|undefined=e;q!==undefined&&!used.has(q>>1);q=next.get(q^1)){used.add(q>>1);const v=V[q>>1],P=ring(v.p),Y=v.y.map(h=>h/10);if(q&1){P.reverse();Y.reverse()}for(let i=p.length?1:0;i<P.length;i++){p.push(P[i]);y.push(Y[i])}}out.push({lrt,p,y,h:lrt?1.7:2.72,join:lrt?3:3.6})};
  for(let e=0;e<V.length*2;e++)if(!used.has(e>>1)&&!next.has(e))walk(e);for(let e=0;e<V.length*2;e+=2)if(!used.has(e>>1))walk(e);return out}
/** Railway viaducts: a box girder on single columns with flared heads. Tracks side by side, at a switch or on a crossover share one deck: each
    fills the ground nearer to it than to any other track, so no two decks overlap, and a parapet stands only where the deck really ends. */
function viaducts(t:RawTile,pen:Pen,y:H,w:World,m:RoadMask){const L=tracks(t);if(!L.length)return;
  type Seg={r:Track;a:Pt;b:Pt;ya:number;yb:number;d:number};const grid=new Map<number,Seg[]>(),none:Seg[]=[],near=(x:number,z:number)=>grid.get(Math.floor(x/16)*4096+Math.floor(z/16))??none;
  for(const r of L){let d=0;for(let i=1;i<r.p.length;i++){const a=r.p[i-1],b=r.p[i],s={r,a,b,ya:r.y[i-1],yb:r.y[i],d};d+=dist(a,b);const R=7.5;for(let x=Math.floor((Math.min(a[0],b[0])-R)/16);x<=Math.floor((Math.max(a[0],b[0])+R)/16);x++)for(let z=Math.floor((Math.min(a[1],b[1])-R)/16);z<=Math.floor((Math.max(a[1],b[1])+R)/16);z++){const k=x*4096+z,c=grid.get(k);if(c)c.push(s);else grid.set(k,[s])}}}
  const high=(s:Seg,x:number,z:number)=>{const dx=s.b[0]-s.a[0],dz=s.b[1]-s.a[1],l=dx*dx+dz*dz;return s.ya+(s.yb-s.ya)*(l?clamp(((x-s.a[0])*dx+(z-s.a[1])*dz)/l,0,1):0)};
  /** Fills in one side of a cut: the deck ends halfway to the nearest track at about the same height, and both meet at the mean of their heights. `d` is how far along its own track the cut lies. */
  const reach=(r:Track,q:Cut,k:0|1,d:number)=>{const s=k?1:-1,gap=(c:Seg,o:number)=>segDist(q.x+q.nx*o*s,q.z+q.nz*o*s,c.a,c.b)-o;q.e[k]=r.h;q.s[k]=q.y;q.on[k]=false;let best=99;
    for(const c of near(q.x,q.z)){if(c.r===r&&Math.abs(c.d-d)<30)continue;let hi=Math.min(best,r.join,c.r.join);if(gap(c,hi)>-1e-4)continue;let lo=0;for(let n=0;n<11;n++){const o=(lo+hi)/2;if(gap(c,o)<0)hi=o;else lo=o}const Y=high(c,q.x+q.nx*hi*s,q.z+q.nz*hi*s);if(Math.abs(Y-q.y)<2.5){best=hi;q.e[k]=hi;q.s[k]=(Y+q.y)/2;q.on[k]=true}}};
  L.forEach((r,ri)=>{const{p,lrt}=r,ys=r.y,lift=ri%4*.006,A=offsetLine(p,1);let run=0;
    for(let i=1;i<p.length;i++){const a=p[i-1],b=p[i],len=dist(a,b),d0=run;run+=len;if(len<.01||Math.max(a[0],b[0])<0||Math.max(a[1],b[1])<0||Math.min(a[0],b[0])>512||Math.min(a[1],b[1])>512)continue;const ux=(b[0]-a[0])/len,uz=(b[1]-a[1])/len;
      const cut=(f:number):Cut&{f:number}=>{const n=f===0?i-1:f===1?i:-1,q={f,x:a[0]+(b[0]-a[0])*f,z:a[1]+(b[1]-a[1])*f,y:ys[i-1]+(ys[i]-ys[i-1])*f,nx:n<0?-uz:A[n][0]-p[n][0],nz:n<0?ux:A[n][1]-p[n][1],e:[0,0],s:[0,0],on:[false,false]} as Cut&{f:number};reach(r,q,0,d0+len*f);reach(r,q,1,d0+len*f);return q};
      // Cuts at both ends, at the tile's edge, and as many between as it takes to follow the neighbours. Alone, two are enough.
      const F=[0,1];for(const o of[0,1])for(const e of[0,512]){const f=(e-a[o])/(b[o]-a[o]);if(f>0&&f<1)F.push(f)}F.sort((u,v)=>u-v);const Q=[cut(0)];
      const fill=(u:Cut&{f:number},v:Cut&{f:number})=>{const l=(v.f-u.f)*len;if(l>.3){const c=cut((u.f+v.f)/2),turn=[0,1].some(k=>u.on[k]!==v.on[k]||c.on[k]!==u.on[k]),bow=[0,1].some(k=>Math.abs(c.e[k]-(u.e[k]+v.e[k])/2)>.06);if(turn||bow&&l>1){fill(u,c);fill(c,v);return}}Q.push(v)};
      for(let n=1;n<F.length;n++)fill(Q[Q.length-1],cut(F[n]));
      const hv=stoneHash(b[0]*.37,b[1]*.61),grey=(c:number)=>shade(c,.92+.12*hv,hv);
      for(let n=1;n<Q.length;n++){const u=Q[n-1],v=Q[n];if(!inside((u.x+v.x)/2,(u.z+v.z)/2))continue;const P=(q:Cut,o:number,h:number):V=>[q.x+q.nx*o,q.y+h,q.z+q.nz*o];
        // The box, from the top of the left edge round under the deck and back across the top. A side with a neighbour slopes to the edge they share.
        const S=(q:Cut)=>{const side=(k:0|1):[number,number][]=>{const s=k?1:-1,e=q.e[k],g=q.s[k]-q.y;return[[s*Math.min(1.2,e),-1.9],[s*e,q.on[k]?g-1.9:-.35],[s*e,g],[s*(q.on[k]?Math.min(e,1.55):e),0]]};return[...side(0).reverse(),...side(1)].map(o=>P(q,o[0],o[1]))},U=S(u),W=S(v);pen.use('concrete',0xa39f95);
        for(let k=0;k<8;k++){const j=(k+1)%8;/* Nobody sees the joint between two decks. */if(k===1&&u.on[0]&&v.on[0]||k===5&&u.on[1]&&v.on[1])continue;pen.tint(k===7||k===0||k===6?0x7b7a77:grey(k===3?0x8e8d8a:0xa7a6a2));pen.quad(U[k],W[k],W[j],U[j])}
        // The end of a siding is closed.
        for(const[R,end]of[[U,i===1&&u.f===0],[W,i===p.length-1&&v.f===1]] as [V[],boolean][])if(end){pen.tint(grey(0x8e8d8a));for(const[a,b,c,d]of[[1,2,5,6],[2,3,4,5]])if(R===U)pen.quad(R[a],R[b],R[c],R[d]);else pen.quad(R[d],R[c],R[b],R[a])}
        // A parapet where the deck ends, closed off square where another deck joins.
        for(const k of[0,1] as const){if(u.on[k]||v.on[k])continue;const s=k?1:-1,face=(A:V,B:V,C:V,D:V)=>{if(k)pen.quad(D,C,B,A);else pen.quad(A,B,C,D)},o=(q:Cut,c:number,h:number)=>P(q,s*(q.e[k]-c),h);pen.tint(grey(0xa7a6a2));face(o(v,0,0),o(u,0,0),o(u,0,1.1),o(v,0,1.1));face(o(v,0,1.1),o(u,0,1.1),o(u,.25,1.1),o(v,.25,1.1));face(o(u,.25,0),o(v,.25,0),o(v,.25,1.1),o(u,.25,1.1));
          for(const[q,w,g]of[[u,Q[n-2],1],[v,Q[n+1],0]] as [Cut,Cut|undefined,number][])if(w?.on[k]){const f=[o(q,0,0),o(q,.25,0),o(q,.25,1.1),o(q,0,1.1)];if(g)face(f[0],f[1],f[2],f[3]);else face(f[1],f[0],f[3],f[2])}}
        const bar=(o:number,wd:number,h:number,H:number)=>{const a=o-wd/2,b=o+wd/2,A=P(u,a,h),B=P(u,b,h),C=P(v,b,h),D=P(v,a,h);pen.quad(A,B,C,D).quad(B,P(u,b,h-H),P(v,b,h-H),C).quad(D,P(v,a,h-H),P(u,a,h-H),A)},l=(v.f-u.f)*len;
        // The older lines run on ballast and concrete sleepers. The light rail has tyres: two concrete strips and a guide rail with its power rails.
        if(lrt){pen.use('concrete',0xb4b0a6);pen.tint(0xb9b5ab);for(const e of[-.62,.62])bar(e,.42,.2+lift,.2);pen.tint(0x77736c);bar(0,.24,.3+lift,.3);pen.use('metal',0x4d4c4a);bar(0,.34,.38+lift,.08);continue}
        pen.use('rock',0x7a6e62,false);const wide=(q:Cut,k:0|1)=>Math.min(q.e[k],1.55);pen.flat(P(u,-wide(u,0),.12),P(v,-wide(v,0),.12),P(v,wide(v,1),.12),P(u,wide(u,1),.12));
        pen.use('concrete',0xa9a398,false);{const s=d0+u.f*len;for(let d=Math.ceil((s-.35)/.7)*.7+.35-s;d<l;d+=.7){const f=d/l,x=u.x+ux*d,z=u.z+uz*d,Y=u.y+(v.y-u.y)*f+.16,o=[0,1].map(k=>Math.min(1.22,u.e[k]+(v.e[k]-u.e[k])*f)),C=(g:number,c:number):V=>[x+ux*g-uz*c,Y,z+uz*g+ux*c];if(o[0]+o[1]>.3)pen.flat(C(-.13,-o[0]),C(.13,-o[0]),C(.13,o[1]),C(-.13,o[1]))}}
        // Between two tracks a cable trough, half from each side. At an open edge a walkway. The power rail keeps to the open edge, away from the switches.
        const room=[0,1].map(k=>Math.min(u.e[k],v.e[k])),duct=(a:Cut|undefined,b:Cut|undefined,k:0|1)=>!a||!b||a.on[k]&&b.on[k]&&Math.min(a.e[k],b.e[k])>1.95;
        for(const k of[0,1] as const){const s=k?1:-1;if(!u.on[k]&&!v.on[k]){pen.tint(0xb5b1a7);bar(s*2.07,.55,.3,.3)}else if(duct(u,v,k)){const T=(q:Cut,o:number,h:number)=>P(q,s*(q.e[k]-o),q.s[k]-q.y+h);pen.tint(0xb1ada3);pen.flat(T(u,.58,.24),T(v,.58,.24),T(v,0,.24),T(u,0,.24));{const f=[T(u,.58,-.1),T(v,.58,-.1),T(v,.58,.24),T(u,.58,.24)];if(k)pen.quad(f[1],f[0],f[3],f[2]);else pen.quad(f[0],f[1],f[2],f[3])}
          for(const[q,go,a]of[[u,duct(Q[n-2],u,k),k],[v,duct(v,Q[n+1],k),1-k]] as [Cut,boolean,number][])if(!go){const f=[T(q,.58,-.1),T(q,0,-.1),T(q,0,.24),T(q,.58,.24)];if(a)pen.quad(f[0],f[1],f[2],f[3]);else pen.quad(f[1],f[0],f[3],f[2])}
          pen.tint(0x8d8980);pen.flat(T(u,.17,.26),T(v,.17,.26),T(v,0,.26),T(u,0,.26))}}
        pen.use('metal',0x6b4f3e);for(const o of[-.72,.72]){pen.tint(0x6b4f3e);bar(o,.13,.24+lift,.1);pen.tint(0xa9a6a0);bar(o,.07,.34+lift,.1)}
        const k=!u.on[0]&&!v.on[0]?0:!u.on[1]&&!v.on[1]?1:room[0]>room[1]?0:1;if(room[k]>1.95){pen.use('plastic',0xd8d2bd);bar(k?1.34:-1.34,.16,.46,.1)}}}});
  /** Height of a track and which way is sideways, at a point `along` gave. */
  const stand=(r:Track)=>{let i=1,d=0;return(s:{x:number;z:number;h:number;d:number}):Cut=>{while(i<r.p.length-1&&d+dist(r.p[i-1],r.p[i])<s.d)d+=dist(r.p[i-1],r.p[i++]);const[nx,nz]=dir(s.h+Math.PI/2),f=clamp((s.d-d)/(dist(r.p[i-1],r.p[i])||1),0,1);return{x:s.x,z:s.z,y:r.y[i-1]+(r.y[i]-r.y[i-1])*f,nx,nz,e:[0,0],s:[0,0],on:[false,false]}}};
  // Joints between spans, and the drip stains that start at them.
  pen.use('concrete',0xa39f95);const metres=new Map(L.map(r=>{const get=stand(r);return[r,along(r.p,1).map(s=>({d:s.d,h:s.h,q:get(s)}))]}));for(const r of L){const spots=metres.get(r)!,W=r.h;for(let n=27;n<spots.length;n+=30)for(const k of[0,1] as const){const e=k?1:-1;
    /** A mark on the outside of the parapet, `d` metres on from the joint. */
    const mark=(d:number,a:number,b:number,lo:number,hi:number,out:number,c:number)=>{const o=spots[n+Math.round(d)];if(!o||!inside(o.q.x,o.q.z))return;const q=o.q;reach(r,q,k,o.d);if(q.on[k])return;const[ux,uz]=dir(o.h),x=q.x+q.nx*(W*1.004+out)*e,z=q.z+q.nz*(W*1.004+out)*e,Q=(u:number,h:number):V=>[x+ux*u,q.y+h,z+uz*u],f=[Q(-b/2,lo),Q(b/2,lo),Q(a/2,hi),Q(-a/2,hi)];pen.tint(c);if(k)pen.quad(f[0],f[1],f[2],f[3]);else pen.quad(f[1],f[0],f[3],f[2])};
    mark(0,.1,.1,-.35,1.1,0,0x4c4943);
    // Rain that runs off the deck through the joint leaves a dark fan down the parapet, and greener where it stays wet.
    mark(0,.3,.9,-.34,1.08,.004,0x77736a);mark(0,.12,.45,-.34,1.08,.006,0x66665c);const{x,z}=spots[n].q;for(let i=0;i<3;i++){const h=stoneHash(x+i*3.1,z-e);if(h<.55)mark(3+i*9+h*5,.08+h*.1,.3+h*.5,-.34,1.08,.004,shade(0x8f8a80,.92+.08*h,h))}}}pen.tint(0xa39f95);
  /** From one edge of the whole deck to the other, sideways from a cut, however many tracks it carries. */
  const across=(q:Cut)=>[-1,1].map(s=>{let o=0;while(o<24){const x=q.x+q.nx*s*o,z=q.z+q.nz*s*o;let on=0;for(const c of near(x,z)){const e=c.r.join-segDist(x,z,c.a,c.b);if(e>on&&Math.abs(high(c,x,z)-q.y)<2.5)on=e}if(on<.05)break;o+=on}return s*o});
  // Columns stand under the middle of the deck, two abreast under a wide one, and move up or down the line until they are clear of the lanes and of any track below.
  const free=(x:number,z:number,yy:number)=>[[0,0],[.9,0],[-.9,0],[0,.9],[0,-.9]].every(e=>!m.road(x+e[0],z+e[1]))&&!sengkangPath(t.i,t.j,x,z)&&!jurongTrail(t.i,t.j,x,z)&&!near(x,z).some(c=>segDist(x,z,c.a,c.b)<c.r.h+.9&&high(c,x,z)<yy-2.5),made:{x:number;z:number;ux:number;uz:number;w:number;y:number}[]=[];
  for(const r of L){const spots=metres.get(r)!,feet=(q:Cut)=>{const[a,b]=across(q),c=(a+b)/2,W=b-a-2*(r.join-r.h);return{c,W,at:(W>13?[-W/4,W/4]:[0]).map(o=>[q.x+q.nx*(c+o),q.z+q.nz*(c+o)] as Pt)}};
    // A deck shared by two tracks needs its columns only once.
    const has=(q:Cut,f:{c:number;W:number})=>made.some(o=>{const x=q.x+q.nx*f.c-o.x,z=q.z+q.nz*f.c-o.z;return Math.abs(o.y-q.y)<2.5&&Math.abs(x*o.ux+z*o.uz)<18&&Math.abs(z*o.ux-x*o.uz)<Math.max(f.W,o.w)/2});
    for(const s of along(r.p,30,12)){const k0=Math.min(spots.length-1,Math.round(s.d));if(has(spots[k0].q,feet(spots[k0].q)))continue;let k=-1;for(let n=0;n<26&&k<0;n++){const j=k0+(n&1?n+1>>1:-(n>>1)),o=spots[j]?.q;if(o&&feet(o).at.every(f=>free(f[0],f[1],o.y)))k=j}if(k<0)continue;
      const{q,h}=spots[k],yy=q.y,f=feet(q),{c,W,at}=f,[ux,uz]=dir(h),mx=q.x+q.nx*c,mz=q.z+q.nz*c;if(has(q,f))continue;made.push({x:mx,z:mz,ux,uz,w:W,y:yy});
      for(const[x,z]of at){if(!inside(x,z))continue;const G=Math.max(-3,y(x,z)),R=clamp(W/at.length*.25,1.3,2.5);if(yy-G<=3)continue;pen.pole(x,G,z,yy-G-3,.85,.85,14);pen.bar([x,yy-3.05,z],[x,yy-1.9,z],.85,R,14,true);w.addPost(x,z,.9,G-1,yy);if(stoneHash(x,z)<.4){const[cx,cz]=dir(h+Math.PI/2),px=x+cx*.93,pz=z+cz*.93;pen.use('metal',0x5d625f);pen.pole(px,G+.3,pz,yy-G-3.2,.075,.075,8);pen.bar([px,yy-2.95,pz],[x+cx*.5,yy-2.2,z+cz*.5],.075,.075,8);pen.use('concrete',0x8f8a80);pen.box(px,G,pz,.35,.3,.35,h);pen.use('concrete',0xa39f95)}}}}}
