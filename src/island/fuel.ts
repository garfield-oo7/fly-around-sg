import raw from './fuel.json';
import {area,box,centroid,dir,hash,inPoly,segDist} from '../core/geo';
import {obb} from '../kit/roofs';
import type {Building,Pt,RegionData} from '../core/types';
import type {Ground,Paint} from '../core/ground';
import type {GlowList} from '../core/glow';
import type {RoadMask} from './roadmask';
import {Pen,frame,type V} from './pen';
/* Petrol stations: a flat canopy on slim columns, pump islands, a small shop, a price sign by the road and a concrete forecourt.
   Where they stand is OpenStreetMap's (fuel.json, 208 entries). `p` is an outline in world metres, or one point. `b` 'roof' means the outline is the canopy.
   No station carries a real name, logo or livery: the coloured bands are plain, and the prices are numbers only. */
interface Entry{p:Pt[];b?:string}
interface Spot{x:number;z:number;/** The canopy as mapped. */roof?:Pt[];/** The whole plot. */plot?:Pt[];/** A second canopy of a station that has its shop and sign already. */more:boolean}
/** Stations mapped twice, as a plot and as its canopy or as a point beside an outline, become one. */
const SPOTS:Spot[]=(()=>{const out:Spot[]=[],L=(raw as Entry[]).map(e=>{const a=Math.abs(area(e.p)),[x,z]=e.p.length>2?centroid(e.p):e.p[0];return{e,a,x,z,rank:e.p.length<3?3:!e.b||a>1700||a<90?2:e.b==='roof'?0:1}}).sort((p,q)=>p.rank-q.rank||q.a-p.a);
  for(const{e,a,x,z,rank}of L){const same=out.find(s=>Math.hypot(s.x-x,s.z-z)<24||rank===2&&inPoly(s.x,s.z,e.p));if(same){if(rank===2&&a>400)same.plot??=e.p;continue}
    out.push({x,z,...rank<2?{roof:e.p}:rank===2&&a>400?{plot:e.p}:{},more:out.some(s=>Math.hypot(s.x-x,s.z-z)<44)})}
  return out})();
export const STATIONS=SPOTS.length;
/** A station as it is built, in a tile's own metres. Its front looks along `h`, to the road. */
export interface Station{x:number;z:number;h:number;/** Canopy: across the front, and front to back. */W:number;D:number;seed:number;shop?:{x:number;z:number;h:number;w:number;d:number};sign?:Pt;/** The rack of vent pipes from the tanks. */vent?:Pt;/** Concrete from edge to edge, the canopy first. */floor:Pt[][];/** Ways in across the verge, where the map has none. No kerb or railing stands in them. */ways:Pt[][];cars:number[]}
const rect=(x:number,z:number,h:number,u0:number,u1:number,v0:number,v1:number):Pt[]=>{const[s,c]=dir(h);return([[u0,v0],[u1,v0],[u1,v1],[u0,v1]] as Pt[]).map(([u,v])=>[x-c*u+s*v,z+s*u+c*v] as Pt)};
const LOW=/house|terrace|detached|apartments|residential|school|temple|church|mosque|station|hut/;
/** Plans the stations of one tile, and takes the plain blocks that stood for them out of the tile's list of buildings. */
export function stations(d:RegionData,i:number,j:number,m:RoadMask):Station[]{const ox=i*512,oz=j*512,out:Station[]=[],L=SPOTS.filter(s=>s.x>ox-60&&s.x<ox+572&&s.z>oz-60&&s.z<oz+572);if(!L.length)return out;
  const loc=(p:Pt[])=>p.map(q=>[q[0]-ox,q[1]-oz] as Pt),gone=new Set<Building>(),low=(b:Building)=>b.h-b.minH<7&&b.minH<1&&!b.name;
  for(const S of L){const sx=S.x-ox,sz=S.z-oz,near=d.buildings.filter(b=>!gone.has(b)&&Math.hypot(b.poly[0][0]-sx,b.poly[0][1]-sz)<110);
    // The block drawn for the canopy: the one the point lies in, or one whose middle lies in the mapped outline.
    const under=near.filter(b=>{const a=Math.abs(area(b.poly));if(!low(b)&&b.h>9||LOW.test(b.kind)||a>2600)return false;const c=centroid(b.poly);return inPoly(sx,sz,b.poly)||S.roof&&inPoly(c[0],c[1],loc(S.roof))||S.plot&&b.kind==='roof'&&a>90&&inPoly(c[0],c[1],loc(S.plot))});
    under.forEach(b=>gone.add(b));if(sx<0||sz<0||sx>=512||sz>=512)continue;
    const big=under.sort((a,b)=>+(b.kind==='roof')-+(a.kind==='roof')||Math.abs(area(b.poly))-Math.abs(area(a.poly)))[0],P=S.roof?loc(S.roof):big&&Math.abs(area(big.poly))>90?big.poly:undefined;
    // The road it serves gives the front. Its own drives do not count.
    let road:{x:number;z:number;d:number;w:number}|undefined;const o=P?obb(P):S.plot?{...obb(loc(S.plot)),u:12,v:6.5,fill:1}:undefined;let cx=o?.cx??sx,cz=o?.cz??sz;
    for(const r of d.roads){if(r.tunnel||r.bridge||!/^(primary|secondary|tertiary|residential|unclassified|trunk|motorway)(_link)?$/.test(r.cls))continue;for(let k=1;k<r.pts.length;k++){const a=r.pts[k-1],b=r.pts[k],q=segDist(cx,cz,a,b)+(/motorway|trunk/.test(r.cls)?12:0);if(q<110&&(!road||q<road.d)){const dx=b[0]-a[0],dz=b[1]-a[1],t=Math.max(0,Math.min(1,((cx-a[0])*dx+(cz-a[1])*dz)/(dx*dx+dz*dz||1)));road={x:a[0]+dx*t,z:a[1]+dz*t,d:q,w:r.width||7}}}}
    const fx=road?road.x-cx:0,fz=road?road.z-cz:1;
    // Front to back is whichever way of the canopy points nearest to the road.
    let W=24,D=13,vx=fx/(Math.hypot(fx,fz)||1),vz=fz/(Math.hypot(fx,fz)||1);if(o){const k=o.fill<.6?.8:1,a=o.c*fx+o.s*fz,b=-o.s*fx+o.c*fz,U=Math.min(36,Math.max(9,o.u*2*k)),T=Math.min(22,Math.max(7,o.v*2*k));if(Math.abs(b)>=Math.abs(a)){W=U;D=T;const q=b<0?-1:1;vx=-o.s*q;vz=o.c*q}else{W=T;D=U;const q=a<0?-1:1;vx=o.c*q;vz=o.s*q}}
    const h=Math.atan2(vx,-vz),seed=hash(Math.round(S.x)+','+Math.round(S.z))/4294967296,ux=-vz,uz=vx,at=(u:number,v:number):Pt=>[cx+ux*u+vx*v,cz+uz*u+vz*v];
    const kept=near.filter(b=>!gone.has(b)),built=(x:number,z:number,e:number)=>kept.some(b=>{const k=box(b.poly);return x>k.x0-e&&x<k.x1+e&&z>k.z0-e&&z<k.z1+e&&(inPoly(x,z,b.poly)||e>0&&(inPoly(x+e,z,b.poly)||inPoly(x-e,z,b.poly)||inPoly(x,z+e,b.poly)||inPoly(x,z-e,b.poly)))}),solid=(x:number,z:number,e:number)=>m.road(x,z)||built(x,z,e),
      free=(p:Pt[],e=.7)=>{for(let a=0;a<=4;a++)for(let b=0;b<=3;b++){const s=a/4,t=b/3,x=(p[0][0]*(1-s)+p[1][0]*s)*(1-t)+(p[3][0]*(1-s)+p[2][0]*s)*t,z=(p[0][1]*(1-s)+p[1][1]*s)*(1-t)+(p[3][1]*(1-s)+p[2][1]*s)*t;if(solid(x,z,e))return false}return true};
    // Clear of its neighbours: a station known only as a point moves a little, and any canopy gives way on the side that meets a wall. One inside a larger building has no canopy of its own.
    const hits=(u0:number,u1:number,v0:number,v1:number,road:boolean)=>{let n=0;for(let a=0;a<=6;a++)for(let b=0;b<=6;b++){const q=at(u0+(u1-u0)*a/6,v0+(v1-v0)*b/6);if(built(q[0],q[1],0)||road&&m.road(q[0],q[1]))n++}return n};
    if(!P){let best=1e9,to=[0,0];for(let a=-5;a<=5;a++)for(let b=-5;b<=5;b++){const u=a*3,v=b*3,k=hits(u-W/2-1,u+W/2+1,v-D/2-1,v+D/2+1,true)*4+Math.hypot(u,v)*.25;if(k<best){best=k;to=[u,v]}}[cx,cz]=at(to[0],to[1])}
    if(hits(-W/2,W/2,-D/2,D/2,false)>24)continue;
    for(let n=0;n<9;n++){const k=[hits(-W/2-.6,-W/2+1.5,-D/2,D/2,false),hits(W/2-1.5,W/2+.6,-D/2,D/2,false),hits(-W/2,W/2,-D/2-.6,-D/2+1.5,false),hits(-W/2,W/2,D/2-1.5,D/2+.6,false)],w=Math.max(...k),e=k.indexOf(w);if(!w||(e<2?W:D)<8)break;[cx,cz]=e<2?at(e?-.75:.75,0):at(0,e>2?-.75:.75);if(e<2)W-=1.5;else D-=1.5}
    const st:Station={x:cx,z:cz,h,W,D,seed,floor:[],ways:[],cars:[]};
    st.floor.push(rect(cx,cz,h,-W/2-3,W/2+3,-D/2-2.5,D/2+3));
    if(!S.more){// The map's own small shop beside the canopy, or a new one behind it, beside it, or under its back edge.
      const shop=kept.map(b=>({b,a:Math.abs(area(b.poly)),c:centroid(b.poly)})).filter(({b,a,c})=>{if(!low(b)||a<30||a>420||LOW.test(b.kind)||/roof|toilet|service/.test(b.kind))return false;const u=(c[0]-cx)*ux+(c[1]-cz)*uz,v=(c[0]-cx)*vx+(c[1]-cz)*vz;return Math.max(Math.abs(u)-W/2,Math.abs(v)-D/2)<11}).sort((a,b)=>b.a-a.a)[0];
      if(shop){const q=obb(shop.b.poly);let best=-9;for(const[nx,nz,w,e]of[[-q.s,q.c,q.u,q.v],[q.s,-q.c,q.u,q.v],[q.c,q.s,q.v,q.u],[-q.c,-q.s,q.v,q.u]]){const l=Math.hypot(cx-q.cx,cz-q.cz)||1,k=((cx-q.cx)*nx+(cz-q.cz)*nz)/l+(w>=e?.35:0);if(k>best){best=k;st.shop={x:q.cx,z:q.cz,h:Math.atan2(nx,-nz),w:w*2,d:e*2}}}gone.add(shop.b)}
      else{const w=Math.min(14,Math.max(8,W*.6)),e=6.2;for(const[u,v,t]of[[0,-D/2-2.6-e/2,0],[-W/4,-D/2-2.6-e/2,0],[W/4,-D/2-2.6-e/2,0],[-W/2-3-e/2,0,Math.PI/2],[W/2+3+e/2,0,-Math.PI/2],...D>16?[[0,-D/2+e/2+.8,0]]:[]] as [number,number,number][]){const[x,z]=at(u,v),H=h+t;if(!free(rect(x,z,H,-w/2,w/2,-e/2,e/2)))continue;st.shop={x,z,h:H,w,d:e};break}}
      if(st.shop){const s=st.shop;st.floor.push(rect(s.x,s.z,s.h,-s.w/2-1.2,s.w/2+1.2,-s.d/2-.6,s.d/2+4))}
      // The price sign stands in the strip between the forecourt and the road.
      if(road){const reach=Math.min(18,road.d-road.w/2-D/2);search:for(const e of[1.4,2.6,.6,4,6])for(const u of seed<.5?[W/2+1.5,-W/2-1.5,W/4,-W/4]:[-W/2-1.5,W/2+1.5,-W/4,W/4]){const v=D/2+reach-e;if(v<D/2+.9)continue;const p=at(u,v);if(free(rect(p[0],p[1],h,-1.3,1.3,-.5,.5),.5)){st.sign=p;break search}}
        // Two ways in and out, one at each end, unless the map or the survey already leads one to the pumps.
        const led=d.roads.some(r=>r.cls==='service'&&!r.tunnel&&r.pts.some((p,k)=>k>0&&segDist(cx,cz,r.pts[k-1],p)<Math.max(W,D)/2+5))||[...Array(24).keys()].some(k=>{const q=at(Math.cos(k*.2618)*(W/2+3),Math.sin(k*.2618)*(D/2+3));return m.road(q[0],q[1])});
        if(!led&&reach>3)for(const s of[-1,1]){const u=s*(W/2-1);let v=D/2+3;while(v<D/2+reach+.6&&[-3,0,3].every(a=>{const q=at(u+a,v+.5);return!m.road(q[0],q[1])}))v+=.5;if(v>D/2+4){st.floor.push(rect(cx,cz,h,u-3.4,u+3.4,D/2+2,v));st.ways.push(rect(cx,cz,h,u-3.4,u+3.4,D/2+2,v+1.6))}}}}
    // The tanks breathe through a rack of tall pipes at the edge of the forecourt.
    if(!S.more)for(const[u,v]of[[W/2+2,D/4],[-W/2-2,D/4],[W/2+2,-D/4],[-W/2-2,-D/4],[W/4,D/2+2],[-W/4,D/2+2]]){const p=at(seed<.5?u:-u,v);if(free(rect(p[0],p[1],h,-1.1,1.1,-1.1,1.1),.3)&&(!st.shop||Math.hypot(p[0]-st.shop.x,p[1]-st.shop.z)>st.shop.w/2+1.6)&&(!st.sign||Math.hypot(p[0]-st.sign[0],p[1]-st.sign[1])>3)){st.vent=p;break}}
    // A car or two at the pumps.
    islands(st,(u,v,along,n)=>{const r=(seed*97+n*.377)%1;if(r<.42){const e=(r<.21?-1:1)*2.05,[x,z]=at(along?u:u+e,along?v+e:v);if(!solid(x,z,.3))st.cars.push(x,z,h+(along?Math.PI/2:0)+(r*50%1<.5?Math.PI:0),(r*7.7)%1*.98)}});
    out.push(st)}
  d.buildings=d.buildings.filter(b=>!gone.has(b));return out}
/** Where the pump islands stand: rows along the longer side of the canopy. `along`: the cars stand across the front, side on to the road. */
function islands(s:Station,f:(u:number,v:number,along:boolean,n:number)=>void){const along=s.W>=s.D,L=Math.max(s.W,s.D),B=Math.min(s.W,s.D),rows=B<10.5?1:B<19?2:3,per=L<15?1:L<30?2:3;let n=0;for(let a=0;a<rows;a++)for(let b=0;b<per;b++){const p=(b-(per-1)/2)*Math.min(12,L/per),q=(a-(rows-1)/2)*Math.min(7.6,B/rows);f(along?p:q,along?q:p,along,n++)}}
export const fuelFloor=(L:Station[]):Paint[]=>L.flatMap(s=>s.floor.map(poly=>({kind:'concrete' as const,poly})));
/** No trunk stands on a forecourt, and no crown grows through a canopy. */
export const offFuel=(wood:number[],L:Station[])=>!L.length?wood:wood.filter((_,k)=>{const o=k-k%6,x=wood[o],z=wood[o+1];return!L.some(s=>{const[a,b]=dir(s.h),u=-(x-s.x)*b+(z-s.z)*a,v=(x-s.x)*a+(z-s.z)*b,r=Math.min(4,wood[o+3]*.7);return Math.abs(u)<s.W/2+r&&Math.abs(v)<s.D/2+r||s.floor.some(p=>inPoly(x,z,p))||s.shop&&Math.hypot(x-s.shop.x,z-s.shop.z)<s.shop.w/2+1.5||[s.sign,s.vent].some(p=>p&&Math.hypot(x-p[0],z-p[1])<3)})});
const inside=(x:number,z:number)=>x>=0&&z>=0&&x<512&&z<512;
/** Lamps flush in the canopy light the forecourt far more than a street is lit, all night: people fill up at three in the morning. */
export function fuelLight(L:Station[],g:GlowList){for(const s of L){const[a,b]=dir(s.h),nu=Math.max(1,Math.round(s.W/7)),nv=Math.max(1,Math.round(s.D/7)),add=(u:number,v:number,r:number,k:number)=>{const x=s.x-b*u+a*v,z=s.z+a*u+b*v;if(inside(x,z))g.add(x,z,r,0xf1f5ff,k)};for(let p=0;p<nu;p++)for(let q=0;q<nv;q++)add((p-(nu-1)/2)*s.W/nu,(q-(nv-1)/2)*s.D/nv,11,1.4);
  if(s.shop){const[c,e]=dir(s.shop.h),x=s.shop.x+c*(s.shop.d/2+2),z=s.shop.z+e*(s.shop.d/2+2);if(inside(x,z))g.add(x,z,9,0xfff6e8,.7)}}}
/** The canopy keeps the sky and a low sun off the forecourt in the far light too. `A` holds building heights, four numbers for each 4 m. */
export function fuelShade(L:Station[],A:Uint8Array){for(const s of L){const[a,b]=dir(s.h);for(let j=Math.max(0,Math.floor((s.z-26)/4));j<=Math.min(127,(s.z+26)/4);j++)for(let i=Math.max(0,Math.floor((s.x-26)/4));i<=Math.min(127,(s.x+26)/4);i++){const x=i*4+2-s.x,z=j*4+2-s.z;if(Math.abs(-x*b+z*a)<s.W/2&&Math.abs(x*a+z*b)<s.D/2){const o=(j*128+i)*4;A[o]=Math.max(A[o],5)}}}}
// Plain colours: band, its darker edge, and the second colour of the sign.
const TONES=[[0xb3261e,0x7c1712,0xe8e6df],[0x1f5fa8,0x143f73,0xe8e6df],[0x1e7a46,0x12512d,0xe9d44a],[0xd98a12,0x9c5f08,0x2b2d2f],[0x15716f,0x0c4c4b,0xe8e6df],[0x5a6a78,0x3a4650,0xd98a12]];
const WHITE=0xe9ebea,GREY=0x9a9d9c,STEEL=0x8b9092,DARK=0x1d2022,LIT=0xf4f7ff;
const SEG=['abcdef','bc','abged','abgcd','fgbc','afgcd','afgedc','abc','abcdefg','abcdfg'];
interface Feet{addPoly(p:Pt[],y0:number,y1:number):void;addPost(x:number,z:number,r:number,y0:number,y1:number):void}
/** `w` set: every part, for close by. Without it, the shapes one sees from three streets away. */
export function drawFuel(L:Station[],pen:Pen,y:(x:number,z:number)=>number,w?:Feet){for(const s of L){const T=TONES[Math.floor(s.seed*TONES.length)],{W,D}=s,c4=rect(s.x,s.z,s.h,-W/2,W/2,-D/2,D/2),Y=Math.max(...c4.map(p=>y(p[0],p[1])),y(s.x,s.z)),f=frame(s.x,Y,s.z,s.h),lo=5.25,hi=6.15,gy=(u:number,v:number)=>{const p=f(u,0,v);return y(p[0],p[2])};
  const slab=(u0:number,u1:number,v0:number,v1:number,t0:number,t1:number,sides='fblr',top=true,under=false)=>{if(top)pen.quad(f(u0,t1,v0),f(u1,t1,v0),f(u1,t1,v1),f(u0,t1,v1));if(under)pen.quad(f(u0,t0,v1),f(u1,t0,v1),f(u1,t0,v0),f(u0,t0,v0));if(sides.includes('f'))pen.quad(f(u1,t0,v1),f(u0,t0,v1),f(u0,t1,v1),f(u1,t1,v1));if(sides.includes('b'))pen.quad(f(u0,t0,v0),f(u1,t0,v0),f(u1,t1,v0),f(u0,t1,v0));if(sides.includes('l'))pen.quad(f(u0,t0,v1),f(u0,t0,v0),f(u0,t1,v0),f(u0,t1,v1));if(sides.includes('r'))pen.quad(f(u1,t0,v0),f(u1,t0,v1),f(u1,t1,v1),f(u1,t1,v0))};
  // Canopy: white edge, coloured band, a sheet metal deck sunk behind the edge, white panels below with the lamps flush in them.
  pen.use('soffit',WHITE);slab(-W/2,W/2,-D/2,D/2,lo,lo+.24,'',false,true);pen.use('backlit',WHITE);slab(-W/2,W/2,-D/2,D/2,lo,lo+.24,'fblr',false);pen.tint(T[0]);slab(-W/2,W/2,-D/2,D/2,lo+.24,hi-.1,'fblr',false);pen.tint(WHITE);slab(-W/2,W/2,-D/2,D/2,hi-.1,hi,'fblr',false);
  pen.use('backlit',0xd3d6d6);for(const[u0,u1,v0,v1]of[[-W/2,W/2,D/2-.22,D/2],[-W/2,W/2,-D/2,-D/2+.22],[-W/2,-W/2+.22,-D/2+.22,D/2-.22],[W/2-.22,W/2,-D/2+.22,D/2-.22]])pen.quad(f(u0,hi,v0),f(u1,hi,v0),f(u1,hi,v1),f(u0,hi,v1));
  pen.use('backlit',0x9ea19e);{const a=W/2-.22,b=D/2-.22,t=hi-.35;pen.quad(f(-a,t,-b),f(a,t,-b),f(a,t,b),f(-a,t,b));if(w){pen.quad(f(-a,t,b),f(a,t,b),f(a,hi,b),f(-a,hi,b)).quad(f(a,t,-b),f(-a,t,-b),f(-a,hi,-b),f(a,hi,-b)).quad(f(-a,t,-b),f(-a,t,b),f(-a,hi,b),f(-a,hi,-b)).quad(f(a,t,b),f(a,t,-b),f(a,hi,-b),f(a,hi,b));pen.use('metal',0x7f8382);for(let u=-a+1.2;u<a;u+=1.2)pen.beam(f(u,t+.05,-b),f(u,t+.05,b),.05,.05)}}
  const nu=Math.max(2,Math.round(W/4.2)),nv=Math.max(2,Math.round(D/3.8));pen.use('emissive',LIT,false);for(let a=0;a<nu;a++)for(let b=0;b<nv;b++){const u=((a+.5)/nu-.5)*W,v=((b+.5)/nv-.5)*D,k=.32;pen.quad(f(u-k,lo-.012,v+k),f(u+k,lo-.012,v+k),f(u+k,lo-.012,v-k),f(u-k,lo-.012,v-k))}
  if(w){pen.use('plastic',0xb9bdbd,false);for(let u=-W/2+1.05;u<W/2;u+=1.05)pen.quad(f(u-.012,lo-.006,D/2),f(u+.012,lo-.006,D/2),f(u+.012,lo-.006,-D/2),f(u-.012,lo-.006,-D/2))}
  // Islands: a kerbed plinth, a clad column in the middle, a pump at each side of it, steel hoops at the ends.
  islands(s,(u,v,along)=>{const g=gy(u,v),o=f(u,0,v),F=frame(o[0],g,o[2],s.h+(along?0:Math.PI/2)),H=s.h+(along?0:Math.PI/2),b=(a:number,t:number,e:number,X:number,Z:number,K:number,under=false)=>{const p=F(a,t,e);pen.box(p[0],p[1],p[2],X,Z,K,H,under)};
    pen.use('concrete',0xb7b7b0);b(0,-.2,0,5.4,.36,1.15);for(const e of[-1,1]){const p=F(e*2.7,-.2,0);pen.pole(p[0],p[1],p[2],.36,.575,.575,12)}
    pen.use('soffit',WHITE);b(0,.1,0,.44,Y+lo-g-.08,.44);pen.tint(T[0]);b(0,.1,0,.46,.9,.46);b(0,3.6,0,.46,.3,.46);
    for(const e of[-1.35,1.35]){pen.use('plastic',0xdfe1e0);b(e,.16,0,1,1.3,.52);pen.tint(T[0]);b(e,1.46,0,1.04,.72,.56,true);b(e+(e>0?.55:-.55),.16,0,.09,2.12,.6);pen.tint(T[2]);b(e+(e>0?.6:-.6),.16,0,.03,2.12,.34);if(!w){pen.use('emissive',0x9fb4bd,false);for(const q of[1,-1])b(e,1.62,q*.28,.62,.3,.012);continue}
      pen.use('plastic',DARK);b(e,.16,0,1.04,.12,.56);for(const q of[1,-1]){b(e,1.56,q*.282,.78,.42,.02);b(e-.02,.82,q*.262,.86,.5,.02);
        pen.use('emissive',0x6f8b92,false);b(e-.16,1.74,q*.296,.34,.13,.01);b(e-.16,1.6,q*.296,.34,.1,.01);pen.use('plastic',DARK);
        // Three nozzles in their holsters, each with a hose up to the head.
        for(let n=0;n<3;n++){const a=e-.3+n*.3,col=[0x2f8a4a,0xc8a21c,0x2b2e30][n];pen.use('plastic',col);b(a,.98,q*.31,.1,.2,.08,true);pen.use('metal',0x9aa0a2);pen.bar(F(a,1.0,q*.34),F(a+.02,.86,q*.36),.014,.012,4);pen.use('plastic',0x17191a);const P:V[]=[F(a+.03,1.12,q*.34),F(a+.1,.62,q*.46),F(a+.13,.42,q*.42),F(a+.16,.8,q*.36),F(a+.14,1.62,q*.3)];for(let k=1;k<P.length;k++)pen.bar(P[k-1],P[k],.016,.016,5)}}}
    if(w){pen.use('metal',STEEL);for(const e of[-1,1]){const U=e*2.95;for(const q of[-.42,.42]){pen.bar(F(U,-.1,q),F(U,.86,q),.042,.042,8)}pen.bar(F(U,.86,-.42),F(U,.94,-.34),.042,.042,8);pen.bar(F(U,.86,.42),F(U,.94,.34),.042,.042,8);pen.bar(F(U,.94,-.34),F(U,.94,.34),.042,.042,8)}
      pen.use('plastic',0x8d2a22);b(.02,.16,-.42,.2,.52,.2);pen.use('plastic',0x3f4648);b(.0,.16,.42,.34,.72,.3);
      const p=F(0,0,0);w.addPost(p[0],p[2],.3,g-1,g+5);for(const e of[-1.35,1.35])for(const q of[-.25,.25]){const a=F(e+q,0,0);w.addPost(a[0],a[2],.32,g-1,g+2)}for(const e of[-2.95,2.95]){const a=F(e,0,0);w.addPost(a[0],a[2],.42,g-1,g+1)}}});
  if(s.shop)shop(s.shop,T,s.seed,pen,y,w);if(s.sign)sign(s.sign,s.h,T,s.seed,pen,y,w);if(s.vent)vents(s.vent,s.h,T,pen,y,w);
  if(w){let q=Math.floor(s.seed*2e9)||7;for(let n=0;n<5;n++){q=q*16807%2147483647;const e=n%2?1:-1,p=f(e*(W/2-.4-q%7*.2),0,(q%100/100-.5)*D),g=y(p[0],p[2]);pen.use('plastic',0x1f2224);pen.box(p[0],g,p[2],.36,.03,.36,s.h);pen.use('plastic',0xd4552a);pen.bar([p[0],g+.03,p[2]],[p[0],g+.7,p[2]],.13,.025,9);pen.use('plastic',0xe6e4dc);pen.bar([p[0],g+.32,p[2]],[p[0],g+.46,p[2]],.093,.071,9)}}}}
/** Five white pipes on a frame, painted at the foot, behind black and yellow rails. */
function vents([x,z]:Pt,h:number,T:number[],pen:Pen,y:(x:number,z:number)=>number,w?:Feet){const Y=y(x,z),f=frame(x,Y,z,h+Math.PI/2);for(let n=0;n<5;n++){const u=(n-2)*.3;pen.use('plastic',0xe2e3e0);pen.bar(f(u,1.5,0),f(u,6.9-n%2*.35,0),.05,.05,7);pen.tint(T[0]);pen.bar(f(u,-.1,0),f(u,1.5,0),.062,.062,7);if(w){pen.tint(0xe2e3e0);pen.pole(...f(u,6.8-n%2*.35,0),.14,.085,.085,7)}}
  pen.use('metal',0xa6abab);for(const t of[.5,2.6,5])pen.bar(f(-.72,t,-.07),f(.72,t,-.07),.03,.03,5);if(!w)return;for(const u of[-.72,.72])pen.bar(f(u,-.1,-.07),f(u,5.1,-.07),.035,.035,6);
  // A round sign: no flame here.
  pen.use('plastic',0xeeeeea);const c=f(0,2.1,.1);pen.box(c[0],c[1]-.32,c[2],.6,.64,.03,h+Math.PI/2);pen.use('plastic',0xb3261e);for(let k=0;k<14;k++){const a=k*.4488,b=a+.4488;pen.bar(f(Math.cos(a)*.22,2.1+Math.sin(a)*.22,.13),f(Math.cos(b)*.22,2.1+Math.sin(b)*.22,.13),.022,.022,4)}pen.bar(f(-.15,2.25,.13),f(.15,1.95,.13),.022,.022,4);
  for(const[a,b]of[[-1,-.9],[1,-.9],[-1,.9],[1,.9]])for(let k=0;k<5;k++){pen.use('plastic',k%2?0x1c1e1f:0xd9a514);pen.bar(f(a,k*.22-(k?0:.1),b),f(a,(k+1)*.22,b),.055,.055,8)}for(const b of[-.9,.9])for(let k=0;k<6;k++){pen.use('plastic',k%2?0x1c1e1f:0xd9a514);pen.bar(f(-1+k/3,.95,b),f(-1+(k+1)/3,.95,b),.035,.035,6)}
  w.addPost(x,z,1,Y-1,Y+7)}
function shop(o:NonNullable<Station['shop']>,T:number[],seed:number,pen:Pen,y:(x:number,z:number)=>number,w?:Feet){const c=rect(o.x,o.z,o.h,-o.w/2,o.w/2,-o.d/2,o.d/2),Y=y(o.x,o.z)+.08,lowest=Math.min(...c.map(p=>y(p[0],p[1])))-.4,H=3.7,f=frame(o.x,Y,o.z,o.h),a=o.w/2,b=o.d/2,e=.22,B=lowest-Y,back=Math.max(-b+e,b-3.6);
  const wall=(u0:number,v0:number,u1:number,v1:number,t0:number,t1:number)=>pen.quad(f(u0,t0,v0),f(u1,t0,v1),f(u1,t1,v1),f(u0,t1,v0));
  // Walls outside, a flat roof with an edge, and the coloured band over the glass.
  pen.use('plaster',0xdad9d3);wall(-a,-b,a,-b,B,H);wall(a,-b,a,b,B,H);wall(-a,b,-a,-b,B,H);pen.use('plastic',0xd3d6d6);const box=(u0:number,u1:number,v0:number,v1:number,t0:number,t1:number,under=false)=>{const p=f((u0+u1)/2,t0,(v0+v1)/2);pen.box(p[0],p[1],p[2],u1-u0,t1-t0,v1-v0,o.h,under)};
  pen.use('backlit',0x9ea19e);pen.quad(f(-a,H-.25,-b),f(a,H-.25,-b),f(a,H-.25,b),f(-a,H-.25,b));pen.use('plastic',0xd3d6d6);box(-a,a,b-.2,b,H-.3,H);box(-a,a,-b,-b+.2,H-.3,H);box(-a,-a+.2,-b,b,H-.3,H);box(a-.2,a,-b,b,H-.3,H);
  pen.use('backlit',T[0]);box(-a-.04,a+.04,b,b+.35,2.85,H-.05,true);pen.tint(WHITE);box(-a-.04,a+.04,b,b+.37,2.78,2.86,true);pen.use('plastic',0xcfd2d2);box(-a,-a+.45,b-.3,b+.04,B,2.8);box(a-.45,a,b-.3,b+.04,B,2.8);box(-a+.45,a-.45,b-.12,b+.02,B,.12);
  // The room behind the glass, lit all night: shelves of goods, coolers along the back, a counter.
  const u0=-a+.45,u1=a-.45;pen.use('plastic',0xb9b6ae,false);pen.quad(f(u0,.12,back),f(u1,.12,back),f(u1,.12,b-.1),f(u0,.12,b-.1));pen.use('backlit',0xd8d8d2,false);wall(u1,back,u0,back,.1,2.8);wall(u0,back,u0,b-.1,.1,2.8);wall(u1,b-.1,u1,back,.1,2.8);pen.quad(f(u0,2.8,b),f(u1,2.8,b),f(u1,2.8,back),f(u0,2.8,back));
  pen.use('emissive',0xd9dfe4,false);for(let u=u0+1;u<u1-.6;u+=2.1)pen.quad(f(u-.5,2.79,b-1.2),f(u+.5,2.79,b-1.2),f(u+.5,2.79,b-1.45),f(u-.5,2.79,b-1.45));
  let q=Math.floor(seed*1e6);const r=()=>(q=q*16807%2147483647)/2147483647;q=q||7;const GOODS=[0x8a4a42,0x4d6780,0xa88a50,0x5c7a62,0xb4b2aa,0x6e5a74,0xa06a48,0x3a4248,0x8f8d86,0xc2bfb4];
  if(w){for(let u=u0+.15,c=0;u<u1-.95;u+=1,c++){const cold=c%5<2;pen.use('backlit',cold?0xc6d6de:0x6f6d66,false);box(u,u+.94,back+.02,back+.1,.12,2.25);for(let k=0;k<5;k++)for(let n=0;n<6;n++){if(r()<.12)continue;pen.tint(GOODS[r()*10|0]);const g=u+.05+n*.145,t=.32+k*.38;pen.quad(f(g+.12,t,back+.12),f(g,t,back+.12),f(g,t+.2+r()*.09,back+.12),f(g+.12,t+.24,back+.12))}}
    for(let u=u0+.9;u<u1-1.6;u+=1.9){pen.use('backlit',0xb7bab8,false);box(u,u+.9,b-2.1,b-1.6,.12,1.32);for(let k=0;k<3;k++)for(let n=0;n<5;n++){pen.tint(GOODS[r()*10|0]);const g=u+.04+n*.17,t=.26+k*.36;pen.quad(f(g+.14,t,b-1.56),f(g,t,b-1.56),f(g,t+.17+r()*.1,b-1.56),f(g+.14,t+.22,b-1.56))}}
    pen.use('metal',0x6f7577);const n=Math.max(3,Math.round((u1-u0)/1.5));for(let k=0;k<=n;k++){const u=u0+(u1-u0)*k/n;box(u-.03,u+.03,b-.1,b-.02,.12,2.8)}box(u0,u1,b-.1,b-.02,2.18,2.24);
    // Notices stuck on the glass, words left out.
    for(let k=0;k<n;k++)if(r()<.4){const u=u0+(u1-u0)*(k+.5)/n;pen.use('plastic',GOODS[r()*10|0]);box(u-.28,u+.28,b-.05,b-.03,.5+r()*.7,1.25+r()*.5)}
    w.addPoly(c,Y-3,Y+H)}
  else for(let u=u0+.2;u<u1-1;u+=1.3){pen.use('backlit',GOODS[r()*10|0],false);box(u,u+1,back+.05,back+.12,.3,2.1)}}
/** Seven bars to a figure, lit. */
function digits(t:string,u:number,v:number,h:number,put:(u0:number,u1:number,v0:number,v1:number)=>void){const w=h*.52,k=h*.13;for(const c of t){if(c==='.'){put(u-k*.9,u+k*.4,v,v+k*1.2);u+=k*.9;continue}for(const s of SEG[+c]){if(s==='a')put(u,u+w,v+h-k,v+h);if(s==='g')put(u,u+w,v+h/2-k/2,v+h/2+k/2);if(s==='d')put(u,u+w,v,v+k);if(s==='b')put(u+w-k,u+w,v+h/2,v+h);if(s==='c')put(u+w-k,u+w,v,v+h/2);if(s==='f')put(u,u+k,v+h/2,v+h);if(s==='e')put(u,u+k,v,v+h/2)}u+=w+k*1.6}}
/** The price sign, edge on to the road so that drivers read it from either way. */
function sign([x,z]:Pt,h:number,T:number[],seed:number,pen:Pen,y:(x:number,z:number)=>number,w?:Feet){const Y=y(x,z),H=h+Math.PI/2,f=frame(x,Y,z,H),box=(u:number,t:number,X:number,Z:number,K:number,v=0)=>{const p=f(u,t,v);pen.box(p[0],p[1],p[2],X,Z,K,H,true)};
  pen.use('concrete',0xa9aaa5);box(0,-.3,2.3,.42,.8);pen.use('plastic',0xc9cccc);box(0,.1,1.9,6.2,.34);pen.use('backlit',T[0]);box(0,4.9,1.94,1.36,.38);pen.tint(T[2]);box(0,4.66,1.94,.2,.38);pen.use('plastic',0x15181a);box(0,1.5,1.7,3.05,.38);
  const base=[2.74,2.88,3.36,2.59],tag=[0x2f8a4a,0xc8a21c,0xb3261e,0x5c6468];for(let n=0;n<4;n++){const t=3.86-n*.72,s=(base[n]+(Math.floor(seed*50)-20)/100).toFixed(2);for(const e of[1,-1]){pen.use('backlit',tag[n],false);box(.58*e,t,.4,.5,.02,e*.2);pen.use('emissive',0xe9e2cf,false);if(!w){box(-.25*e,t+.05,.85,.36,.02,e*.2);continue}digits(s,-.24,t+.03,.44,(u0,u1,v0,v1)=>{const A=(u:number,v:number)=>f(-u*e,v,e*.202);pen.quad(A(u0,v0),A(u1,v0),A(u1,v1),A(u0,v1))})}}
  if(w)for(const u of[-.6,0,.6]){const p=f(u,0,0);w.addPost(p[0],p[2],.36,Y-1,Y+6)}}
