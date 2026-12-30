import {tileLayer} from '../island/tileFiles';
import {canopyDeck} from '../island/landings';
import {surface} from '../island/terrain';
import * as T from 'three';
import type {Building,Pt,RegionData,Road,TerrainData,Zone} from '../core/types';import type {Ground,Paint} from '../core/ground';import type {World} from '../core/world';import type {Batcher} from '../core/batch';import type {GlowList} from '../core/glow';import type {RawTile} from '../island/format';import type {RoadMask} from '../island/roadmask';
import {ring} from '../island/format';import {along,area,box,centroid,clamp,dir,dist,hash,inPoly,inRing,lineLength,mulberry,offsetLine,segDist,smooth} from '../core/geo';import {Pen,frame,type V} from '../island/pen';import {bays} from '../island/lanes';
import {courtLight,courtBase,courtNear,courtPaint,sportOf,type Spot} from './courts';import {furniture,pathLight} from './furniture';
/* The ground of housing estates: covered walkways between the blocks, car parks, courts, playgrounds, pools and the small things around
   them. Worker side. `estateBase` draws the large shapes that count from the air, for every loaded tile. `estateNear` adds posts,
   markings and equipment close by, into materials the streets already use. */
export const COURT=new T.MeshStandardMaterial({vertexColors:true});COURT.name='court';
export const NET=new T.MeshStandardMaterial({vertexColors:true});NET.name='net';
export const POOL=new T.MeshStandardMaterial({vertexColors:true});POOL.name='pool';
export const PAINT=new T.MeshStandardMaterial({vertexColors:true});PAINT.name='roadpaint';
/** Hidden beyond a hundred metres or so, never casts a shadow. */
export const FINE=new T.MeshStandardMaterial({vertexColors:true});FINE.name='fine';
/** What scripts/island/estate.py writes for a tile, in decimetres. */
export interface EstateFile{w?:number[][];/** Metres of covered walk left out by hand. The posts of the rest are spaced by the length of all. */cut?:number;p?:number[];c?:string[];a?:[string,...number[]][]}
export const loadEstate=tileLayer<EstateFile>('estate',()=>({}));
/** Everything the parts of an estate share: the tile, heights as drawn, and what must be kept clear. */
export interface Site{/** Buildings modelled by hand, which bring their own posts. */skip?:Set<string>;raw:RawTile;d:RegionData;g:Ground;e:EstateFile;y:(x:number,z:number)=>number;clear:Clear;/** Tile's own seed. */seed:number;/** Which part of town a spot is in: neighbours share their colours. */quarter:(x:number,z:number)=>number;spots:Spot[];/** Triangles after each stage, when a check asks. *//** Lab only: stretches the triangle limits. */cap?:number;/** Triangles `estateBase` made for this tile. */base?:number;/** Triangles kept back for the courts and playgrounds of the tile still to come. */hold?:number;tally?:Record<string,number>}
const FOOT=/^(footway|path|steps|pedestrian|cycleway|track|bridleway|corridor)$/;
/** Keeps things off paths, roads and buildings. */
export class Clear{private c=new Map<number,{a:Pt;e:Pt;r:number;h:number;foot:boolean}[]>();private b=new Map<number,Building[]>();
  constructor(d:RegionData,foot:number[][],private m:RoadMask|null){const put=(p:Pt[],r:number,f:boolean)=>{for(let i=1;i<p.length;i++){const a=p[i-1],e=p[i];if(dist(a,e)<.05)continue;const s={a,e,r,h:Math.atan2(e[0]-a[0],-(e[1]-a[1])),foot:f};for(let x=Math.floor((Math.min(a[0],e[0])-r-2)/8);x<=(Math.max(a[0],e[0])+r+2)/8;x++)for(let z=Math.floor((Math.min(a[1],e[1])-r-2)/8);z<=(Math.max(a[1],e[1])+r+2)/8;z++){const k=x*4096+z;(this.c.get(k)??this.c.set(k,[]).get(k)!).push(s)}}};
    // At Plantation Grange the covered walk crosses the garage steps.
    // Keep both the roof columns and their footings outside the low deck.
    for(const r of d.roads)if(r.id==='w1226242091'||r.id==='w1226242092')put(r.pts,1.55,false);
    for(const r of d.roads)if(!r.bridge&&!r.tunnel&&(r.layer??0)>=0)put(r.pts,(r.width||(FOOT.test(r.cls)?2:4))/2,FOOT.test(r.cls));for(const f of foot)put(ring(f),.95,true);
    for(const q of d.buildings){if(q.minH>2.4||/roof|canopy/.test(q.kind))continue;const k=box(q.poly);for(let x=Math.floor((k.x0-2)/16);x<=(k.x1+2)/16;x++)for(let z=Math.floor((k.z0-2)/16);z<=(k.z1+2)/16;z++){const o=x*4096+z;(this.b.get(o)??this.b.set(o,[]).get(o)!).push(q)}}}
  /** Room for something of radius r. `paved` trusts the map's outline over the painted asphalt, which can leak across a yard. With `h`, paths that run along that heading only count near their middle: a walkway's posts stand at the edge of its own path, and beside a real street they keep off the asphalt. */
  free(x:number,z:number,r:number,h?:number,gap=.4,paved=false){let street=false;for(const s of this.c.get(Math.floor(x/8)*4096+Math.floor(z/8))??[]){const side=h!==undefined&&Math.abs(Math.cos(s.h-h))>.8;const D=segDist(x,z,s.a,s.e);if(D<(side?s.foot?.8:s.r>2.4?s.r:1.7:s.r)+r+(h===undefined?gap:.05))return false;if(!s.foot&&s.r>2.4&&D<s.r+1.8)street=true}return(paved||h!==undefined&&!street||!this.m?.road(x,z))&&!this.wall(x,z,r+(h===undefined?gap:0))}
  /** Asphalt, as the road painter sees it. */
  tar(x:number,z:number){return!!this.m?.road(x,z)}
  /** Inside a building or within r of its wall. */
  wall(x:number,z:number,r=0){for(const q of this.b.get(Math.floor(x/16)*4096+Math.floor(z/16))??[]){if(inPoly(x,z,q.poly))return true;if(r>0)for(let i=0;i<q.poly.length;i++)if(segDist(x,z,q.poly[i],q.poly[(i+1)%q.poly.length])<r)return true}return false}
  /** Nearest path or road, for things that face one. */
  way(x:number,z:number,foot?:boolean){let D=9,o:{x:number;z:number;d:number;h:number;r:number}|null=null;for(const s of this.c.get(Math.floor(x/8)*4096+Math.floor(z/8))??[]){if(foot!==undefined&&s.foot!==foot)continue;const dx=s.e[0]-s.a[0],dz=s.e[1]-s.a[1],t=clamp(((x-s.a[0])*dx+(z-s.a[1])*dz)/(dx*dx+dz*dz),0,1),X=s.a[0]+dx*t,Z=s.a[1]+dz*t,l=Math.hypot(X-x,Z-z);if(l<D){D=l;o={x:X,z:Z,d:l,h:s.h,r:s.r}}}return o}}
const LEVEL=/^(pitch|playground|fitness_station|pool)$/;
/** Swaps clipped outlines of courts and pools for whole ones, so both tiles that hold a part see the same shape. */
export function whole(d:RegionData,e:EstateFile){const by=new Map((e.a??[]).map(a=>[a[0],ring(a.slice(1) as number[])]));d.areas=d.areas.filter(a=>{const p=by.get(a.id);if(!p||!LEVEL.test(a.kind))return true;if(!p.length)return false;by.set(a.id,[]);a.poly=p;return true});
  // The covered Bedok Park Connector runs along the south bank. The last
  // bend and tip share a centreline with the roof and its two rows of posts.
  const path=d.roads.find(r=>r.id==='w229864737'&&r.pts.length===6&&r.pts[5][0]===297.8);
  if(path){
    path.pts.splice(4,2,[152.2,421],[298,405.9]);
    for(const q of e.w??[])if(q.length===13&&q[9]===1520&&q[10]===4194&&q[11]===2978&&q[12]===4039){
      q.splice(9,4,...path.pts.slice(4).flatMap(([x,z])=>[x*10,z*10]))
    }
  }
  // The map gives most roofs one storey. Over a court that is too low to play under.
  for(const a of d.areas)if(a.kind==='pitch'&&a.poly.length>2){const c=centroid(a.poly);for(const b of d.buildings)if(/^(roof|canopy)$/.test(b.kind)&&b.h<7&&inPoly(...c,b.poly)){const up=7.6-b.h;b.h+=up;if(b.minH>0)b.minH+=up}}
  // A public swimming complex can be mapped as one pool from fence to fence. That much water is deck.
  for(const a of d.areas)if(a.kind==='pool'&&Math.abs(area(a.poly))>5000)a.kind='plaza'}
/** Shelves whose mean survey height is wrong for the paths beside them: height, and metres kept level outside the outline. The playground beside
    the Keppel Coastal Trail lies on ground surveyed from 7 to 18 m. Its mean, 14.15 m, ended in a bank of 1 in 1.2 across the trail. */
const SHELF:Record<string,{y:number;rim:number}>={w428913458:{y:10,rim:2}};
/** Courts, fields and pools are level in life, and the 30 m survey is not. Takes the survey `T_` and the grid with level roads made from it, and
    puts each of them on a shelf at its own mean height that eases into the land. Roads keep their height. */
export function bedded(T_:TerrainData,G:TerrainData,d:RegionData,/* Open halls: the survey took their roofs for a hill. They go down to the lower ground round them. */halls:Pt[][]=[]):TerrainData{
  // The Canninghill pool sits above the mall. Its survey height would raise the public footway below.
  const L=[...d.areas.filter(a=>a.id!=='w1568296049'&&LEVEL.test(a.kind)&&a.poly.length>2),...halls.map(poly=>({kind:'hall',poly}))];if(!L.length)return G;const N=G.nx,C=G.cell,X0=G.x0,Z0=G.z0,cut=(G as {cut?:Float32Array}).cut,src=G.heights as any as Float32Array,H=Float32Array.from(src),W=new Float32Array(H.length);
  const at=(x:number,z:number)=>{const t=T_,u=clamp((x-t.x0)/t.cell,0,t.nx-1.001),v=clamp((z-t.z0)/t.cell,0,t.nz-1.001),i=Math.floor(u),j=Math.floor(v),f=u-i,g=v-j,k=j*t.nx+i,q=t.heights;let s=0,w=0;for(const[a,m]of[[q[k],(1-f)*(1-g)],[q[k+1],f*(1-g)],[q[k+t.nx],(1-f)*g],[q[k+t.nx+1],f*g]])if(a>.5){s+=a*m;w+=m}return w>0?s/w:0};
  /* How far the shore of a lake brought the land down here. */const low=(x:number,z:number)=>{const i=Math.round((x-X0)/C),j=Math.round((z-Z0)/C);return cut&&i>=0&&j>=0&&i<N&&j<N?cut[j*N+i]:0};
  const roads=d.roads.filter(r=>!r.bridge&&!r.tunnel&&(r.layer??0)>=0&&r.pts.length>1&&!FOOT.test(r.cls)).map(r=>({r,b:box(r.pts),w:(r.width||6)/2}));
  // Neighbours with one deck between them share a level, unless the land really steps down between them.
  const M=L.map(a=>{const c=centroid(a.poly);let s=0,n=0;for(const p of[c,c,...a.poly]){const h=at(...p)-low(...p);if(h>.5){s+=h;n++}}if(a.kind==='hall'){const e=a.poly.flatMap((p,i)=>{const q=a.poly[(i+1)%a.poly.length];return[0,.25,.5,.75].map(t=>at(p[0]+(q[0]-p[0])*t,p[1]+(q[1]-p[1])*t))}).filter(h=>h>.5).sort((x,y)=>x-y);s=e.length?Math.max(e[Math.floor(e.length*.08)],e[e.length>>1]-1.6):0;n=e.length?1:0}return{b:box(a.poly),y:n?s/n:NaN,A:Math.abs(area(a.poly))+1,pool:a.kind==='pool',hall:a.kind==='hall',set:-1}}),flat:number[]=[];
  M.forEach((m,i)=>{if(m.set>=0||isNaN(m.y))return;const set=[i];m.set=flat.length;let Y=0,W_=0;for(let q=0;q<set.length;q++){const o=M[set[q]],g=o.pool?14:5;Y+=o.y*o.A;W_+=o.A;M.forEach((t,j)=>{if(t.set>=0||t.hall||m.hall||t.pool!==o.pool||isNaN(t.y)||Math.abs(t.y-m.y)>1.6||t.b.x0-g>o.b.x1||t.b.x1+g<o.b.x0||t.b.z0-g>o.b.z1||t.b.z1+g<o.b.z0)return;t.set=m.set;set.push(j)})}flat.push(Y/W_)});
  for(const[n,a]of L.entries()){const k=box(a.poly);if(M[n].set<0)continue;const own=SHELF[(a as {id?:string}).id??''],y=own?.y??flat[M[n].set],E=16,R=roads.filter(r=>r.b.x1>k.x0-E-6&&r.b.x0<k.x1+E+6&&r.b.z1>k.z0-E-6&&r.b.z0<k.z1+E+6);
    for(let b=Math.max(0,Math.ceil((k.z0-E-Z0)/C));b<=Math.min(N-1,(k.z1+E-Z0)/C);b++)for(let q=Math.max(0,Math.ceil((k.x0-E-X0)/C));q<=Math.min(N-1,(k.x1+E-X0)/C);q++){const x=q*C+X0,z=b*C+Z0,o=b*N+q;if(src[o]<=.5)continue;let D=0;if(!inPoly(x,z,a.poly)){D=1e9;for(let i=0;i<a.poly.length;i++)D=Math.min(D,segDist(x,z,a.poly[i],a.poly[(i+1)%a.poly.length]))}if(D>=E)continue;let w=1-smooth(own?.rim??8.5,E,D);if(D>0)for(const r of R)for(let i=1;i<r.r.pts.length;i++){const e=segDist(x,z,r.r.pts[i-1],r.r.pts[i])-r.w;if(e<6)w=Math.min(w,smooth(.5,6,e))}
      if(M[n].hall)w*=smooth(1,14,Math.min(x,z,512-x,512-z));/* The next tile does not know about it. */
      if(w>W[o]){W[o]=w;H[o]=src[o]+(y-src[o])*w}}}
  return{...G,heights:H as any}}
/** Mown and trodden ground: no shrubs or tall grass on playing fields and under covered walkways. Writes `sand` into the soil letters, which nothing grows on. */
export function groomed(s:Site,code:Uint8Array,n=512){const run=(p:Pt[],f:(x:number,z:number)=>boolean,m:number)=>{const b=box(p);for(let j=Math.max(0,Math.floor(b.z0-m));j<=Math.min(n-1,b.z1+m);j++)for(let i=Math.max(0,Math.floor(b.x0-m));i<=Math.min(n-1,b.x1+m);i++)if(code[j*n+i]===1&&f(i+.5,j+.5))code[j*n+i]=5};
  for(const a of s.d.areas)if(a.kind==='pitch')run(a.poly,(x,z)=>inPoly(x,z,a.poly),0);for(const k of walks(s))for(let i=1;i<k.p.length;i++)run([k.p[i-1],k.p[i]],(x,z)=>segDist(x,z,k.p[i-1],k.p[i])<k.w+.3,k.w)}
export function site(raw:RawTile,d:RegionData,g:Ground,m:RoadMask,e:EstateFile):Site{const y=surface(g);
  const s:Site={raw,d,g,e,y,clear:new Clear(d,raw.foot??[],m.any?m:null),seed:hash('estate'+raw.i+'_'+raw.j),quarter:(x,z)=>hash(Math.floor((raw.i*512+x)/640)+'q'+Math.floor((raw.j*512+z)/640)),spots:[]};return s}
/** What the ground sheets should show under courts and round pools. Goes in with the other hand-made paint. */
export const estatePaint=(raw:RawTile,d:RegionData):Paint[]=>courtPaint(d,sportOf(raw));
export function estateBase(s:Site,b:Batcher){const pen=new Pen();pen.use(COURT,0xffffff);roofs(s,pen);pen.flush(b);courtBase(s,b)}
/** What the tile carries so far, base part included. Every limit reads this: 25k is the most a tile may add. */
export const load=(s:Site,pen:Pen)=>(pen.count+(s.base??0)+(s.hold??0))/(s.cap??1);
export function estateNear(s:Site,b:Batcher,w:World){const pen=new Pen(),r=mulberry(s.seed);if(s.base===undefined){let n=0;estateBase(s,{add(g:T.BufferGeometry){n+=(g.index??g.attributes.position).count/3}} as any);s.base=n}s.hold=0;const did=(k:string)=>{if(s.tally)s.tally[k]=pen.count};under(s,pen,w);did('walks');roofPosts(s,pen,w);did('roofs');courtNear(s,pen,w,r);did('courts');carParks(s,pen,w);did('parks');furniture(s,pen,w,r);did('things');pen.flush(b)}
// ---- covered walkways ----
interface Walk{p:Pt[];/** Height of the soffit at each point. */y:number[];/** Half width of the roof. */w:number;look:Look}
/** A roof's section, from its left edge round the top to the right edge and back underneath: metres across as a share of the half width, metres up. */
interface Look{shape:[number,number][];top:number;edge:number;soffit:number;post:number;/** Post half thickness, round or square. */r:number;round:boolean;bay:number}
const FLAT:[number,number][]=[[-1,0],[-1,.24],[1,.24],[1,0]],GABLE:[number,number][]=[[-1,0],[-1,.1],[0,.52],[1,.1],[1,0]],BOW:[number,number][]=[[-1,0],[-1,.08],[-.55,.27],[0,.35],[.55,.27],[1,.08],[1,0]],WING:[number,number][]=[[-1,.34],[-1,.46],[0,.16],[1,.46],[1,.34],[0,.02]];
/** Most are plain grey or white metal. Older towns have ribbed gables and concrete slabs with a coloured edge. */
const LOOKS:Look[]=[{shape:FLAT,top:0xb9bcb8,edge:0xc9ccc9,soffit:0xcfd4d4,post:0xb4b8b8,r:.06,round:true,bay:3.4},{shape:BOW,top:0xc3c7c5,edge:0x9aa1a2,soffit:0xc9ccc8,post:0x9fa5a6,r:.065,round:true,bay:3.4},{shape:GABLE,top:0xcac5b2,edge:0xb8b29e,soffit:0xbfb9a8,post:0xcdc8ba,r:.11,round:false,bay:3.6},{shape:GABLE,top:0x94604c,edge:0xc9c1ae,soffit:0xc4bdab,post:0xd2ccbc,r:.12,round:false,bay:3.6},
  {shape:FLAT,top:0xa39f93,edge:0x56728a,soffit:0xc9cfd0,post:0x5f7a90,r:.15,round:true,bay:4},{shape:FLAT,top:0xa9a598,edge:0x87604f,soffit:0xc9cdcc,post:0xd0cabc,r:.14,round:false,bay:4},{shape:FLAT,top:0xa7a49a,edge:0x4c7a63,soffit:0xcbcfce,post:0xcfccc2,r:.14,round:false,bay:4},{shape:WING,top:0xc6c9c7,edge:0xa7adae,soffit:0xcdd0cc,post:0x8f9697,r:.07,round:true,bay:3.6},{shape:FLAT,top:0xc6c8c4,edge:0xe0e0da,soffit:0xd3d8d8,post:0xd6d7d2,r:.06,round:false,bay:3.4}];
const cache=new WeakMap<Site,Walk[]>();
/** Chinatown Food Street counts as a covered way on the map. Its roof stands above the eaves and is modelled with the street. */
const tall=(s:Site,p:Pt[])=>{const m:Pt=[(p[0][0]+p[1][0])/2,(p[0][1]+p[1][1])/2];return s.d.roads.some(r=>r.name==='Smith Street'&&r.cls==='pedestrian'&&r.pts.some((a,i)=>i>0&&segDist(m[0],m[1],r.pts[i-1],a)<1))};
function walks(s:Site):Walk[]{let l=cache.get(s);if(l)return l;l=[];let all=0;for(const q of s.e.w??[])all+=lineLength(ring(q.slice(1)));const span=all>1800?13:7;for(const q of s.e.w??[]){const src=ring(q.slice(1));if(src.length<2||tall(s,src))continue;const p:Pt[]=[src[0]];for(let i=1;i<src.length;i++){const n=Math.ceil(dist(src[i-1],src[i])/span);for(let k=1;k<=n;k++)p.push([src[i-1][0]+(src[i][0]-src[i-1][0])*k/n,src[i-1][1]+(src[i][1]-src[i-1][1])*k/n])}
    const g=p.map(a=>s.g.height(...a)),y=g.map((h,i)=>2.58+(i&&i<g.length-1?Math.max(h,(g[i-1]+h+g[i+1])/3):h));l.push({p,y,w:q[0]/10+.42,look:LOOKS[s.quarter(...p[0])%LOOKS.length]})}cache.set(s,l);return l}
/** Runs a section along a line. The section's points go clockwise seen along the line. */
function extrude(pen:Pen,p:Pt[],y:number[],w:number,k:Look){const S=k.shape,O=S.map(q=>offsetLine(p,q[0]*w)),n=S.length,P=(o:number,i:number):V=>[O[o][i][0],y[i]+S[o][1],O[o][i][1]],tone=(o:number)=>{const a=S[o],b=S[(o+1)%n];return b[0]>a[0]?k.top:b[0]<a[0]?k.soffit:k.edge};
  for(let o=0;o<n;o++){pen.tint(tone(o));const q=(o+1)%n;for(let i=1;i<p.length;i++)pen.quad(P(q,i-1),P(q,i),P(o,i),P(o,i-1))}
  pen.tint(k.edge);for(const[i,f]of[[0,1],[p.length-1,0]])for(let a=0,b=n-1;a+1<b;a++,b--){const q=[P(a,i),P(a+1,i),P(b-1,i),P(b,i)] as const;f?pen.quad(q[3],q[2],q[1],q[0]):pen.quad(q[0],q[1],q[2],q[3])}}
function roofs(s:Site,pen:Pen){for(const k of walks(s))extrude(pen,k.p,k.y,k.w,k.look);
  // The road survey's own walkway roofs, a hair inside the ones street.ts draws close by.
  for(const q of s.raw.link??[]){const p=ring(q);if(p.length<3)continue;const lie=lieUnder(p,s.y,canopyDeck(s.raw.i,s.raw.j,q));if(lie){pen.tint(0xc3c6c2);slope(pen,p,(x,z)=>lie(x,z)+2.86,.12);continue}let Y=-1e9;for(const a of p)Y=Math.max(Y,s.y(...a));lid(pen,p,Y+2.86,.12,0xc3c6c2)}}
/** An edge cut in halves until no piece is longer than 14 m. Neighbouring triangles cut a shared edge alike, so no gap opens between them. */
export const legs=(a:Pt,b:Pt):Pt[]=>{const l=dist(a,b),n=l>14?2**Math.ceil(Math.log2(l/14)):1;return Array.from({length:n+1},(_,k)=>[a[0]+(b[0]-a[0])*k/n,a[1]+(b[1]-a[1])*k/n] as Pt)};
/** The lie of the land under a walkway roof, evened out over a few metres, or null where it is level. One flat lid over a walk of 200 m on a
    hillside stood on posts 19 m high at its lower end. */
export function lieUnder(p:Pt[],y:(x:number,z:number)=>number,deck?:(x:number,z:number)=>number):((x:number,z:number)=>number)|null{let lo=1e9,hi=-1e9;p.forEach((a,i)=>{for(const q of legs(a,p[(i+1)%p.length])){const h=y(...q);lo=Math.min(lo,h);hi=Math.max(hi,h)}});
  // The covered walk across Victoria Bridge stands above the canal bank.
  return hi-lo<.8&&!deck?null:(x,z)=>{
    const h=y(x,z),ground=Math.max(h-.15,(h*2+y(x+4,z)+y(x-4,z)+y(x,z+4)+y(x,z-4))/6);
    return deck?Math.max(ground,deck(x,z)):ground
  }
}
/** Slab that follows a height: its top at y, H thick, in the pen's colour. With `under` it gets an underside too. */
export function slope(pen:Pen,p:Pt[],y:(x:number,z:number)=>number,H:number,under=false){const cut=(a:Pt,b:Pt,c:Pt):void=>{const l=[dist(b,c),dist(c,a),dist(a,b)],k=l.indexOf(Math.max(...l));
    if(l[k]>14){const q=[a,b,c],e=q[k],f=q[(k+1)%3],g=q[(k+2)%3],m:Pt=[(f[0]+g[0])/2,(f[1]+g[1])/2];cut(e,f,m);cut(e,m,g);return}
    const v=[a,b,c].map(q=>[q[0],y(...q),q[1]] as V);pen.tri(v[0],v[1],v[2]);if(!under)return;const[A,B,C]=v.map(q=>[q[0],q[1]-H,q[2]] as V),up=(B[2]-A[2])*(C[0]-A[0])-(B[0]-A[0])*(C[2]-A[2])>=0;up?pen.quad(A,C,B,B):pen.quad(A,B,C,C)};
  for(const[a,b,d]of T.ShapeUtils.triangulateShape(p.map(q=>new T.Vector2(q[0],q[1])),[]))cut(p[a],p[b],p[d]);
  let s=0;for(let i=0,j=p.length-1;i<p.length;j=i++)s+=p[j][0]*p[i][1]-p[i][0]*p[j][1];for(let i=0;i<p.length;i++){let a=p[i],b=p[(i+1)%p.length];if(s<0)[a,b]=[b,a];const L=legs(a,b);for(let k=1;k<L.length;k++){const[q,r]=[L[k-1],L[k]],m=y(...q),n=y(...r);pen.quad([q[0],m-H,q[1]],[q[0],m,q[1]],[r[0],n,r[1]],[r[0],n-H,r[1]])}}}
/** Flat slab with its sides, top at y. */
export function lid(pen:Pen,p:Pt[],y:number,H:number,c:number,edge=c){const v=p.map(q=>new T.Vector2(q[0],q[1]));pen.tint(c);for(const[a,b,d]of T.ShapeUtils.triangulateShape(v,[]))pen.tri([p[a][0],y,p[a][1]],[p[b][0],y,p[b][1]],[p[d][0],y,p[d][1]]);if(H<=0)return;pen.tint(edge);let s=0;for(let i=0,j=p.length-1;i<p.length;j=i++)s+=p[j][0]*p[i][1]-p[i][0]*p[j][1];
  for(let i=0;i<p.length;i++){let a=p[i],b=p[(i+1)%p.length];if(s<0)[a,b]=[b,a];pen.quad([a[0],y-H,a[1]],[a[0],y,a[1]],[b[0],y,b[1]],[b[0],y-H,b[1]])}}
/** Posts, cross beams and lights under the roofs. */
function under(s:Site,pen:Pen,w:World){const L=walks(s);let len=s.e.cut??0;for(const k of L)len+=lineLength(k.p);const ease=clamp(len/900,1,2.4);
  // Ceiling strips below, folded seams on top. Only thin lines, so they show close by and cost little.
  if(len<2600)for(const k of L){const S=k.look.shape,top=S===FLAT;if(k.look.shape===WING)continue;const strip=(u:number,h:number,c:number,down:boolean)=>{const A=offsetLine(k.p,u*k.w-.014),B=offsetLine(k.p,u*k.w+.014),P=(l:Pt[],i:number):V=>[l[i][0],k.y[i]+h,l[i][1]];pen.use(COURT,c,false);for(let i=1;i<k.p.length;i++)down?pen.quad(P(A,i-1),P(A,i),P(B,i),P(B,i-1)):pen.quad(P(B,i-1),P(B,i),P(A,i),P(A,i-1))};
    for(const u of len<600?[-.6,-.2,.2,.6]:[-.34,.34])strip(u,-.02,0x6d706c,true);if(top&&len<600)for(const u of[-.75,-.25,.25,.75])strip(u,.26,0x8a8d8a,false)}
  for(const k of L){const T_=lineLength(k.p),bay=T_/Math.max(1,Math.round(T_/(k.look.bay*ease))),wing=k.look.shape===WING;let n=0;const yAt=(d:number)=>{let q=0;for(let i=1;i<k.p.length;i++){const l=dist(k.p[i-1],k.p[i]);if(q+l>=d||i===k.p.length-1)return k.y[i-1]+(k.y[i]-k.y[i-1])*clamp((d-q)/(l||1),0,1);q+=l}return k.y[0]};
    for(const a of along(k.p,bay,Math.min(.5,T_/3))){n++;const[c,q]=dir(a.h+Math.PI/2),Y=yAt(a.d);if(a.x<0||a.z<0||a.x>=512||a.z>=512)continue;let up=0;for(const way of wing?[1,2]:[-1,1,-2,2]){/* A second go, if neither side found room: at the edge of its own path, asphalt or not. */const loose=Math.abs(way)>1,side=Math.sign(way);if(loose&&up)continue;const o=wing?k.w-.42:(k.w-.3)*side,[al,am]=dir(a.h);let x=0,z=0,ok=false;for(const[v,u]of[[0,1],[.8,1],[-.8,1],[0,.78],[1.6,1],[-1.6,1]]){x=a.x+c*o*u+al*v;z=a.z+q*o*u+am*v;if(ok=s.clear.free(x,z,k.look.r,a.h,.4,loose))break}if(!ok){if(s.tally&&loose)s.tally.unheld=(s.tally.unheld??0)+1;continue}up++;const G=s.y(x,z);pen.use(k.look.r>.1?'plastic':'metal',k.look.post);const top=Y+(wing?.3:.02)-G+.06;k.look.round?pen.bar([x,G-.06,z],[x,G-.06+top,z],k.look.r,k.look.r,k.look.r>.1?7:len>900?4:5):pen.box(x,G-.06,z,k.look.r*2,top,k.look.r*2,a.h);if(k.look.r<.1&&len<900){pen.use('concrete',0xa8a499,false);pen.box(x,G,z,.26,.05,.26,a.h)}if(k.look.round&&k.look.r>.1&&len<700)for(const h of[.75,1.6]){pen.use('metal',0xc3c6c2,false);pen.bar([x,G+h,z],[x,G+h+.035,z],k.look.r+.008,k.look.r+.008,7)}w.addPost(x,z,k.look.r,G-1,Y)}
      if(up){pen.use('metal',k.look.edge);const e=k.w-.12,A:V=[a.x-c*e,Y+.01,a.z-q*e],B:V=[a.x+c*e,Y+.01,a.z+q*e];if(!wing){const[u,v]=dir(a.h),P=(p:V,t:number,o:number):V=>[p[0]+u*o,p[1]-t,p[2]+v*o];pen.quad(P(A,.11,.04),P(B,.11,.04),P(B,0,.04),P(A,0,.04)).quad(P(B,.11,-.04),P(A,.11,-.04),P(A,0,-.04),P(B,0,-.04)).quad(P(A,.11,-.04),P(B,.11,-.04),P(B,.11,.04),P(A,.11,.04))}}
      if(n%(len>2200?4:2)===0){pen.use('emissive',0xf3efe2,false);const f=frame(a.x+Math.sin(a.h)*bay*.5,yAt(Math.min(T_,a.d+bay*.5)),a.z-Math.cos(a.h)*bay*.5,a.h);if(!wing)pen.quad(f(-.07,-.03,-.6),f(-.07,-.03,.6),f(.07,-.03,.6),f(.07,-.03,-.6))}}}}
/** Night light under covered walkways. */
export function walkLight(s:Site,g:GlowList){for(const k of walks(s))for(const a of along(k.p,9,4))if(a.x>=0&&a.z>=0&&a.x<512&&a.z<512)g.add(a.x,a.z,8,0xfff1da,.42);pathLight(s,g);courtLight(s,g)}
/** Trees whose trunk would stand on a court or play floor, in a pool or in a covered walkway. The canopy survey only knows crowns. Six numbers a tree. */
export function offCourts(s:Site,t:number[]):number[]{const A=s.d.areas.filter(a=>LEVEL.test(a.kind)).map(a=>({p:a.poly,b:box(a.poly)})),W=walks(s).map(k=>({p:k.p,b:box(k.p),w:k.w+.25})),P=s.e.p??[],huts:Pt[]=[],o:number[]=[];for(let i=0;i<P.length;i+=4)if(P[i]===3)huts.push([P[i+1]/10,P[i+2]/10]);
  for(let i=0;i<t.length;i+=6){const x=t[i],z=t[i+1];if(huts.some(h=>dist(h,[x,z])<4.5)||A.some(a=>x>a.b.x0&&x<a.b.x1&&z>a.b.z0&&z<a.b.z1&&inPoly(x,z,a.p))||W.some(k=>x>k.b.x0-2&&x<k.b.x1+2&&z>k.b.z0-2&&z<k.b.z1+2&&k.p.some((q,n)=>n>0&&segDist(x,z,k.p[n-1],q)<k.w)))continue;for(let k=0;k<6;k++)o.push(t[i+k])}return o}
/** Open roofs of the map (pavilions, drop-off porches, shelters) stand on posts. The buildings kit draws only the roof. */
function roofPosts(s:Site,pen:Pen,w:World){for(const b of s.d.buildings){if(s.skip?.has(b.id)||!/roof|canopy|pavilion|gazebo|shelter/.test(b.kind)||b.h>=12||b.h<2.2||b.poly.length<3||b.minH>0&&b.minH<2||load(s,pen)>18500)continue;let y=1e9;for(const p of b.poly)y=Math.min(y,s.g.height(...p));const top=y+(b.minH||b.h-(b.id==='w596193755'?.14:.35))+.03,L=[...b.poly,b.poly[0]],size=lineLength(L);if(size<6)continue;const inn=ringIn(b.poly,.35),big=b.h>4.5,seen:Pt[]=[];pen.use(big?'concrete':'metal',big?0xbdb9ae:0xa9aeae);
    const put=(x:number,z:number)=>{if(x<0||z<0||x>=512||z>=512||seen.some(q=>dist(q,[x,z])<2.2)||!s.clear.free(x,z,.12,undefined,.15))return;seen.push([x,z]);const G=s.y(x,z);if(top-G<1.8)return;big?pen.pole(x,G-.1,z,top-G+.1,.2,.2,8):pen.box(x,G-.1,z,.16,top-G+.1,.16);w.addPost(x,z,big?.2:.11,G-1,top)};
    // Stand the porch on the island inside the fountain, clear of the upper walk.
    if(b.id==='w596193755'){
      put(131.35,322.05);put(134.1,321.95);put(134.82,324.3);
      continue
    }
    for(let i=0;i<b.poly.length;i++)put(...inn[i]);const step=clamp(size/16,4,9);for(const a of along([...inn,inn[0]],step,step/2))put(a.x,a.z)}}
/** A ring moved inwards by o metres, corner by corner. */
export function ringIn(p:Pt[],o:number):Pt[]{let s=0;for(let i=0,j=p.length-1;i<p.length;j=i++)s+=p[j][0]*p[i][1]-p[i][0]*p[j][1];const k=s>0?o:-o;return p.map((q,i)=>{const a=p[(i+p.length-1)%p.length],b=p[(i+1)%p.length];let nx=0,nz=0;for(const[u,v]of[[a,q],[q,b]] as [Pt,Pt][]){const l=dist(u,v)||1;nx+=-(v[1]-u[1])/l;nz+=(v[0]-u[0])/l}const l=Math.hypot(nx,nz)||1,m=Math.min(2,2/l);return[q[0]+nx/l*k*m,q[1]+nz/l*k*m] as Pt})}
// ---- open-air car parks ----
const SEG=[0x77,0x12,0x5d,0x5b,0x3a,0x6b,0x6f,0x52,0x7f,0x7b];
/** Stencilled number on the ground, read from the aisle. Bits of SEG: top, upper left, upper right, middle, lower left, lower right, bottom. */
function digits(pen:Pen,n:number,P:(u:number,v:number)=>V,H=.42){const t=String(n),W=H*.5,k=.055,gap=W+.13,x0=-(t.length-1)*gap/2,h=H/2,bar=(u0:number,v0:number,u1:number,v1:number)=>pen.flat(P(u0,v0),P(u1,v0),P(u1,v1),P(u0,v1));[...t].forEach((c,i)=>{const m=SEG[+c],x=x0+i*gap,a=x-W/2,b=x+W/2;if(m&64)bar(a,h-k,b,h);if(m&8)bar(a,-k/2,b,k/2);if(m&1)bar(a,-h,b,-h+k);
  const l=m&32,L=m&4,r=m&16,R=m&2;if(l)bar(a,0,a+k,h);if(L)bar(a,-h,a+k,0);if(r&&R)bar(b-k,-h,b,h);else if(r)bar(b-k,0,b,h);else if(R)bar(b-k,-h,b,0)})}
function carParks(s:Site,pen:Pen,w:World){let left=60;for(const a of s.d.areas){if(a.kind!=='parking'||load(s,pen)>19500)continue;let n=0;const rows:[number,number,number][]=[];
    bays(a,s.d,(x,z,h)=>{n++;const f=frame(x,0,z,h),P=(u:number,v:number):V=>{const q=f(u,0,v);q[1]=s.y(q[0],q[2])+.024;return q};if(n%9===5)rows.push([x,z,h]);if(left>0&&n%8===0&&load(s,pen)>21500)left=0;if(left-->0){pen.use(FINE,0xcfcdc4,false);digits(pen,n,(u,v)=>P(-u,1.98-v))}
      // Wheel stop at the back of the bay, and the white line across it.
      if(left>0){const q=f(0,0,-1.95);pen.use('concrete',0xb4b0a5,false);pen.box(q[0],s.y(q[0],q[2]),q[2],1.7,.11,.14,h)}});
    if(!n)continue;
    // Arrows down the aisle, which lies ahead of the bays.
    pen.use(PAINT,0xd6d4cb,false);for(const[x,z,h]of rows){const[c,q]=dir(h),X=x+c*5.4,Z=z+q*5.4;if(!inRing(X,Z,a)||s.clear.wall(X,Z,.5))continue;const f=frame(X,0,Z,h+Math.PI/2),P=(u:number,v:number):V=>{const q=f(u,0,v);q[1]=s.y(q[0],q[2])+.024;return q};pen.flat(P(-.07,-1.3),P(.07,-1.3),P(.07,.4),P(-.07,.4));pen.tri(P(-.3,.4),P(.3,.4),P(0,1.3))}
    // Kerb round the edge, open wherever a road or path comes in, or the tarmac simply goes on outside.
    const more=s.d.areas.filter(o=>o!==a&&o.kind==='parking'),drive=(x:number,z:number,h:number)=>{const[c,k]=dir(h);return[-1.2,0,1.2].some(t=>[-1,1].some(e=>{const X=x+c*t-k*e,Z=z+k*t+c*e;return!inPoly(X,Z,a.poly)&&(s.clear.tar(X,Z)||more.some(o=>inPoly(X,Z,o.poly)))}))};
    const L=[...a.poly,a.poly[0]];pen.use('concrete',0xaca89d,false);for(let i=1;i<L.length&&load(s,pen)<22500;i++){const l=dist(L[i-1],L[i]);if(l<1)continue;const at=along([L[i-1],L[i]],3,1.5);for(const q of at){if(q.x<0||q.z<0||q.x>=512||q.z>=512||Math.hypot(q.x-L[i][0],q.z-L[i][1])<1.4||!s.clear.free(q.x,q.z,.1,undefined,.4,true)||drive(q.x,q.z,q.h))continue;const[c,k]=dir(q.h);const e=(o:number,t:number,i:number):V=>{const x=q.x+c*1.5*i-k*o,z=q.z+k*1.5*i+c*o;return[x,s.y(q.x+c*1.5*i,q.z+k*1.5*i)+t,z]};pen.quad(e(-.08,.13,-1),e(-.08,.13,1),e(.08,.13,1),e(.08,.13,-1)).quad(e(-.08,-.07,-1),e(-.08,-.07,1),e(-.08,.13,1),e(-.08,.13,-1)).quad(e(.08,-.07,1),e(.08,-.07,-1),e(.08,.13,-1),e(.08,.13,1))}}}void w}
export type {Road,Zone,Spot};
