import type {GlowList} from '../core/glow';import type {Building,Pt,RegionData,Zone} from '../core/types';import type {Paint} from '../core/ground';import type {World} from '../core/world';import type {Batcher} from '../core/batch';
import {along,area,centroid,clamp,dir,dist,hash,inPoly,inRing,mulberry,offsetLine,segDist} from '../core/geo';import {Pen,frame,type V} from '../island/pen';import {obb,type Obb} from './roofs';import * as T from 'three';
import {COURT,NET,POOL,lid,load,ringIn,type Site} from './estate';import {playNear,fitNear} from './playground';
/* Courts, fields, playgrounds, exercise corners and pools, laid out inside their mapped outlines by the map's `sport`. Slabs, colours and
   water belong to the far picture, lines and equipment to the near one. Layers on one slab lie 2 cm apart, the smallest step a tile stores. */
export interface Spot{a:Zone;fieldRoof?:string;kind:'field'|'court'|'play'|'fit'|'pool';sport:string;p:Pt[];o:Obb;/** Top of the slab, or the water's edge. */y:number;/** Its middle lies in this tile, so this tile draws it. */own:boolean;/** 0 open ground, 1 under a roof, 2 on top of a building. */where:0|1|2;c:Pt;lay:Lay[];tone:Tone}
/** One court: middle, heading of its length, full length and width, and how far it had to shrink. */
export interface Lay{x:number;z:number;h:number;L:number;W:number;k:number;/** The outline is the court's own lines. */tight?:boolean}
export interface Tone{out:number;in:number;key:number}
/** Playing area, the room one court needs, and the smallest scale at which it still reads as that sport. */
const SIZE:Record<string,{L:number;W:number;RL:number;RW:number;min:number;fence:number}>={tennis:{L:23.77,W:10.97,RL:33,RW:16.2,min:.72,fence:3},basketball:{L:28,W:15,RL:30,RW:16.4,min:.6,fence:3.6},badminton:{L:13.4,W:6.1,RL:15,RW:7.4,min:.7,fence:0},futsal:{L:38,W:19,RL:40,RW:20.5,min:.42,fence:3.2},volleyball:{L:18,W:9,RL:22,RW:12.5,min:.7,fence:0},sepak_takraw:{L:13.4,W:6.1,RL:15.4,RW:8,min:.7,fence:0},netball:{L:30.5,W:15.25,RL:33,RW:17.5,min:.7,fence:3},pickleball:{L:13.4,W:6.1,RL:17,RW:8.4,min:.7,fence:0},padel:{L:20,W:10,RL:20.5,RW:10.5,min:.8,fence:3},hockey:{L:91.4,W:55,RL:98,RW:61,min:.4,fence:1.1}};
const GRASS=/soccer|football|rugby|cricket|baseball|softball|archery|equestrian|golf|athletics|paintball/;
const TONES:Record<string,Tone[]>={tennis:[{out:0x516a5a,in:0x486479,key:0},{out:0x445f50,in:0x5a7a62,key:0},{out:0x4d6756,in:0x855f52,key:0},{out:0x707d80,in:0x466277,key:0}],hard:[{out:0x855c50,in:0x5a7562,key:0x855c50},{out:0x5a7161,in:0x8f6857,key:0x5a7161},{out:0x7f8382,in:0x4e6a7e,key:0x8f6153},{out:0x536b79,in:0x688285,key:0x455a6c},{out:0x898982,in:0x898982,key:0x796b5f},{out:0x506b5b,in:0x506b5b,key:0x435b4e}],turf:[{out:0x4e6441,in:0x576f47,key:0}],hockey:[{out:0x466b58,in:0x41617e,key:0}]};
export const TONE_PLAY:Tone[]=[{out:0x6a5860,in:0x836c5c,key:0x5e7068},{out:0x556c77,in:0x8a9c9c,key:0xaa9671},{out:0x825b51,in:0xa58969,key:0x717d77},{out:0x5e7062,in:0x979f80,key:0xa2795d},{out:0x73706d,in:0x637d8a,key:0x9b695b}];
export const TONE_FIT:Tone[]=TONE_PLAY;
// The fenced courts south of Opera Estate Football Field, Swan Lake Avenue, March 2025.
const SWAN_COURTS='w174281697';
export function sportOf(raw:{a?:any[]}){
  const sports=new Map<string,string>();
  for(const a of raw.a??[]){
    if(a.sport)sports.set(a.id,String(a.sport));
    else if(a.id===SWAN_COURTS)sports.set(a.id,'tennis')
  }
  return sports
}
/** Real size decides what an untagged pitch is: a slab the size of a badminton court is one. */
function guess(sport:string,A:number,o:Obb){const s=sport.split(/[;,]/)[0];if(s==='multi'||s==='sepak_takraw'&&A>450)return A>2600?'soccer':A<190?'badminton':'basketball';if(/^(beachvolleyball)$/.test(s))return'volleyball';if((s==='field_hockey'||s==='hockey')&&A<1200)return'futsal';if(s==='field_hockey')return'hockey';if(s==='handball')return'futsal';if(s==='tennis'&&A<117)return A<75?'other':'badminton';if(SIZE[s]||GRASS.test(s))return s;if(s)return'other';const R=o.u/o.v;return A<75?'other':A<190?'badminton':A<900?(R<3?'basketball':'other'):A<2300?'tennis':'soccer'}
/** As many courts as fit, side by side or end to end. One that is a little too small shrinks. */
function lay(o:Obb,sport:string):Lay[]{const S=SIZE[sport];if(!S)return[];const h=Math.atan2(o.c,-o.s),out:Lay[]=[];let best={n:0,turn:false,a:1,b:1};for(const turn of[false,true]){const A=2*(turn?o.v:o.u),B=2*(turn?o.u:o.v),a=Math.floor(A/(S.RL*.93)),b=Math.floor(B/(S.RW*.9));if(a*b>best.n)best={n:a*b,turn,a,b}}
  let k=1,tight=false;if(!best.n){k=Math.min(2*o.u/S.RL,2*o.v/S.RW);
    // Many are mapped by their painted lines, without the run-off.
    const t=Math.min(1,2*o.u/(S.L+.2),2*o.v/(S.W+.2));if(t>.93||k<S.min&&t>(sport==='futsal'?.34:.55)&&sport!=='basketball'){k=t;tight=true}else if(k<S.min){const half=sport==='basketball'&&2*o.v>8?Math.min(1,2*o.v/16.4):0;if(!half)return[];k=half}best={n:1,turn:false,a:1,b:1}}
  best.a=Math.min(best.a,6);best.b=Math.min(best.b,8);const A=2*(best.turn?o.v:o.u)/best.a,B=2*(best.turn?o.u:o.v)/best.b;for(let i=0;i<best.a;i++)for(let j=0;j<best.b;j++){const l=(i-(best.a-1)/2)*A,w=(j-(best.b-1)/2)*B,u=best.turn?w:l,v=best.turn?l:w;out.push({x:o.cx+u*o.c-v*o.s,z:o.cz+u*o.s+v*o.c,h:best.turn?h+Math.PI/2:h,L:S.L*k,W:S.W*k,k,tight})}return out}
/** Fit one marked field inside both the mapped pitch and its roof. In coordinates
 * scaled to a unit square the nearest point on a boundary segment is an end
 * or a crossing of one of the two diagonals. Include courtyard edges too. */
function roofPitch(a:Zone,b:Building,o:Obb):Pt[]|undefined{
  const {cx,cz,c,s}=o;
  if(!inRing(cx,cz,a)||!inRing(cx,cz,b))return;
  // A full field is 105 by 68 m, plus 2.5 m of run-off on each side.
  const U=Math.min(55,o.u),V=Math.min(36.5,o.v);
  let k=1;
  for(const ring of [a.poly,...a.holes??[],b.poly,...b.holes??[]]){
    const q=ring.map(([x,z])=>[((x-cx)*c+(z-cz)*s)/U,((z-cz)*c-(x-cx)*s)/V]);
    for(let i=0;i<q.length;i++){
      const [u,v]=q[i],[x,z]=q[(i+1)%q.length];
      k=Math.min(k,Math.max(Math.abs(u),Math.abs(v)));
      for(const e of [-1,1]){
        const t=(u-e*v)/(u-e*v-x+e*z);
        if(t>0&&t<1)k=Math.min(k,Math.abs(u+t*(x-u)))
      }
    }
  }
  const u=U*k-.3,v=V*k-.3;
  if(u<19.5||v<12.5)return;
  return [[-u,-v],[u,-v],[u,v],[-u,v]].map(([x,z])=>[cx+x*c-z*s,cz+x*s+z*c])
}
/** Both levels of building detail must keep plant and lift rooms off a playing field. */
export function fieldRoofs(s:Site){
  if(!s.d.areas.some(a=>a.kind==='pitch'))return;
  let roofs:Set<string>|undefined;
  for(const q of spots(s))if(q.fieldRoof)(roofs??=new Set()).add(q.fieldRoof);
  return roofs
}
/** Everything level in a tile that this kit draws. */
export function spots(s:Site):Spot[]{if(s.spots.length)return s.spots;const sport=sportOf(s.raw),roofed=new Set(s.e.c??[]);
  for(const a of s.d.areas){const kind=a.kind==='pitch'?'court':a.kind==='playground'?'play':a.kind==='fitness_station'?'fit':a.kind==='pool'?'pool':null;if(!kind||a.poly.length<3)continue;const A=Math.abs(area(a.poly));if(A<(kind==='pool'?26:14)||A>40000)continue;const o=obb(a.poly),c=centroid(a.poly),own=c[0]>=0&&c[1]>=0&&c[0]<512&&c[1]<512;let where:0|1|2=0,y=-1e9;
    let on:Building|null=null;for(const b of s.d.buildings)if(!b.partsOnly&&b.minH<3&&Math.abs(b.poly[0][0]-c[0])<220&&Math.abs(b.poly[0][1]-c[1])<220&&inPoly(...c,b.poly)&&!b.holes?.some(h=>inPoly(...c,h)))if(!on||b.h>on.h)on=b;
    if(!on&&s.d.roads.some(r=>!r.tunnel&&!r.bridge&&r.width>=5&&r.pts.some((p,i)=>{const q=r.pts[i+1];if(!q)return false;const X=q[0]-p[0],Z=q[1]-p[1],l=Math.hypot(X,Z)||1,w=r.width*.36/l;for(let t=0;t<1;t+=Math.min(.25,4/l))for(const e of[-w,0,w])if(inPoly(p[0]+X*t-Z*e,p[1]+Z*t+X*e,a.poly))return true;return false}))){ // A road runs through it, so it lies on the building over the road, or it is a slip in the map.
      for(const b of s.d.buildings)if(!b.partsOnly&&b.minH>=3&&inPoly(...c,b.poly)&&(!on||b.h>on.h))on=b;if(!on)continue}
    if(on&&/roof|canopy|pavilion/.test(on.kind)||!on&&roofed.has(a.id))where=1;else if(on){if(on.h>45||kind==='pool'&&on.h>30)continue;where=2;let g=1e9;for(const p of on.poly)g=Math.min(g,s.g.height(...p));y=g+on.h+.1}
    if(where!==2){for(const p of a.poly)y=Math.max(y,s.g.height(...p));y=Math.max(y,s.g.height(...c))+.06}
    const sp=kind==='court'?guess(sport.get(a.id)??'',A,o):'',football=sp==='soccer'||sp==='football';
    const grass=football?where!==1&&A>1300:where===0&&GRASS.test(sp),real=football&&!grass?'futsal':sp;
    const fieldRoof=where===2&&grass?on:undefined,p=fieldRoof?roofPitch(a,fieldRoof,o):a.poly;
    if(!p)continue;
    // Facades grow up to 12 cm to separate coincident walls.
    if(fieldRoof)y+=.12;
    const list=kind!=='court'?TONE_PLAY:real==='tennis'?TONES.tennis:real==='hockey'?TONES.hockey:TONES.hard;s.spots.push({a,kind:grass?'field':kind,sport:real,p,fieldRoof:fieldRoof?.id,o:fieldRoof?obb(p):o,y:Math.round(y*50)/50,own,where,c,lay:kind==='court'&&!grass?lay(o,real):[],tone:list[(hash(a.id)>>>3)%list.length]})}
  return s.spots}
/** Grass under fields, paving round pools. The zone table paints every pitch as concrete. */
export function courtPaint(d:RegionData,sport:Map<string,string>):Paint[]{const out:Paint[]=[];for(const a of d.areas){if(a.kind==='pitch'){const A=Math.abs(area(a.poly)),s=guess(sport.get(a.id)??'',A,obb(a.poly));if((s==='soccer'||s==='football')?A>1300:GRASS.test(s))out.push({kind:'grass',poly:a.poly})}
    else if(a.kind==='pool'&&Math.abs(area(a.poly))>26){const A=Math.abs(area(a.poly)),w=A>90?2.6:1.5;out.push({kind:hash(a.id)%3?'paving':'timber',poly:grow(a.poly,w)});out.push({kind:'paving',poly:grow(a.poly,.7)})}}return out}
/** Outline moved out by w. Dents narrower than that close up, so the ring never crosses itself badly. */
function grow(p:Pt[],w:number):Pt[]{const s=area(p)>0?1:-1,L=[...p,p[0]],q=offsetLine(L,-w*s);q.pop();const a=p[0],b=p[p.length-1],c=p[1];let nx=0,nz=0;for(const[u,v]of[[b,a],[a,c]] as [Pt,Pt][]){const l=dist(u,v)||1;nx+=-(v[1]-u[1])/l;nz+=(v[0]-u[0])/l}const l=Math.hypot(nx,nz)||1,m=Math.min(2,2/l);q[0]=[a[0]-nx/l*w*s*m,a[1]-nz/l*w*s*m];return q}
export const CURB=0xa8a499;
export function courtBase(s:Site,b:Batcher){const pen=new Pen();pen.use(COURT,0xffffff);for(const q of spots(s)){if(!q.own)continue;
    if(q.kind==='court'){lid(pen,q.p,q.y,.35,q.tone.out,CURB);for(const c of q.lay){const f=frame(c.x,q.y+.02,c.z,c.h),R=(u0:number,v0:number,u1:number,v1:number,t:number)=>pen.flat(f(u0,t,v0),f(u1,t,v0),f(u1,t,v1),f(u0,t,v1));pen.tint(q.tone.in);if(q.tone.in!==q.tone.out)R(-c.W/2,-c.L/2,c.W/2,c.L/2,0);
        if(q.sport==='basketball'&&q.tone.key!==q.tone.in){pen.tint(q.tone.key);for(const e of c.L*1.02>2*q.o.u?[-1]:[-1,1])R(-2.45*c.k,e*c.L/2,2.45*c.k,e*(c.L/2-5.8*c.k),.02)}}}
    else if(q.fieldRoof)lid(pen,q.p,q.y,.35,TONES.turf[0].in,CURB);
    else if(q.kind==='play'||q.kind==='fit'){lid(pen,q.p,q.y,.35,CURB);const inn=ringIn(q.p,.16);lid(pen,inn,q.y+.02,0,q.kind==='fit'&&q.o.fill<.2?CURB:q.tone.out);
      // Big soft shapes in a second and third colour.
      const A=Math.abs(area(q.p)),n=clamp(Math.round(A/70),1,7),r=mulberry(hash(q.a.id)+5);for(let i=0,t=0;i<n&&t<60;t++){const x=q.o.cx+(r()*2-1)*q.o.u*q.o.c-(r()*2-1)*q.o.v*q.o.s,z=q.o.cz+(r()*2-1)*q.o.u*q.o.s+(r()*2-1)*q.o.v*q.o.c,R=clamp(Math.sqrt(A)*(.12+.16*r()),.7,4.2),e=1+.35*r(),t0=r()*6;if(!inPoly(x,z,inn))continue;let D=1e9;for(let k=0;k<inn.length;k++)D=Math.min(D,segDist(x,z,inn[k],inn[(k+1)%inn.length]));if(D<R*e+.1)continue;pen.tint(i&1?q.tone.key:q.tone.in);const y=q.y+.04+.02*i;let pr:V|null=null;for(let k=0;k<=26;k++){const a=k/26*6.28318,[c,g]=[Math.cos(a)*R*e,Math.sin(a)*R],v:V=[x+c*Math.cos(t0)-g*Math.sin(t0),y,z+c*Math.sin(t0)+g*Math.cos(t0)];if(pr)pen.tri([x,y,z],pr,v);pr=v}i++}}
    else if(q.kind==='pool')water(q,pen,b)}
  pen.flush(b)}
/** Water, tiled edge and coping. The ground sheet leaves a hole here, and its ragged edge hides under the coping. */
function water(q:Spot,pen:Pen,b:Batcher){const A=Math.abs(area(q.p)),lanes=q.o.fill>.9&&q.o.u*2>22&&q.o.v*2>7,dep=A<45?.05:lanes?.62:.32,y=q.y-.14,H=q.a.holes??[],all=[q.p,...H].flat(),vec=(r:Pt[])=>r.map(p=>new T.Vector2(p[0],p[1])),pos:number[]=[];
  for(const t of T.ShapeUtils.triangulateShape(vec(q.p),H.map(vec))){let[a,c,d]=t.map(i=>all[i]);if((c[1]-a[1])*(d[0]-a[0])-(c[0]-a[0])*(d[1]-a[1])<0)[c,d]=[d,c];for(const p of[a,c,d])pos.push(p[0],y,p[1])}if(!pos.length)return;
  const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(pos,3));g.setAttribute('normal',new T.Float32BufferAttribute(pos.map((_,i)=>i%3===1?1:0),3));b.add(g,POOL,new T.Color().setRGB(q.o.c*.5+.5,q.o.s*.5+.5,dep),{},{cast:false});
  for(const R of[q.p,...H]){const isle=R!==q.p,out=grow(R,isle?-.42:.42),s=(area(R)>0?1:-1)*(isle?-1:1);for(let i=0;i<R.length;i++){const j=(i+1)%R.length,a=R[i],c=R[j],e=out[i],h=out[j];pen.tint(0xb9b4a8);pen.flat([a[0],q.y,a[1]],[c[0],q.y,c[1]],[h[0],q.y,h[1]],[e[0],q.y,e[1]]);const w=(u:Pt,v:Pt,y0:number,y1:number,k:number)=>s*k>0?pen.quad([u[0],y0,u[1]],[v[0],y0,v[1]],[v[0],y1,v[1]],[u[0],y1,u[1]]):pen.quad([v[0],y0,v[1]],[u[0],y0,u[1]],[u[0],y1,u[1]],[v[0],y1,v[1]]);pen.tint(0x5f8f9c);w(a,c,y-.02,q.y,-1);pen.tint(CURB);w(e,h,q.y-.3,q.y,1)}}}
// ---- near ----
const LINE=0xcfcec6;
interface Ink{line(u0:number,v0:number,u1:number,v1:number,w?:number):void;box(u0:number,v0:number,u1:number,v1:number,w?:number):void;arc(u:number,v:number,r:number,a0:number,a1:number,w?:number):void}
function ink(pen:Pen,q:Spot,c:Lay,lift=.06,color=LINE):Ink{const f=frame(c.x,q.y+lift,c.z,c.h),line=(u0:number,v0:number,u1:number,v1:number,w=.05)=>{const l=Math.hypot(u1-u0,v1-v0)||1,a=-(v1-v0)/l*w/2,b=(u1-u0)/l*w/2;pen.use(COURT,color,false).flat(f(u0+a,0,v0+b),f(u0-a,0,v0-b),f(u1-a,0,v1-b),f(u1+a,0,v1+b))};
  return{line,box:(a,b,d,e,w=.05)=>{line(a,b,d,b,w);line(d,b,d,e,w);line(d,e,a,e,w);line(a,e,a,b,w)},arc:(u,v,r,a0,a1,w=.05)=>{const n=Math.max(4,Math.ceil(Math.abs(a1-a0)*Math.sqrt(r)*2.6));for(let i=0;i<n;i++){const p=a0+(a1-a0)*i/n,e=a0+(a1-a0)*(i+1)/n;line(u+Math.cos(p)*r,v+Math.sin(p)*r,u+Math.cos(e)*r,v+Math.sin(e)*r,w)}}}}
const PI=Math.PI;
export function courtNear(s:Site,pen:Pen,w:World,r:()=>number){// The largest first, so a crowded tile runs short on its corners.
  const L=spots(s).filter(q=>q.own).sort((a,b)=>Math.abs(area(b.p))-Math.abs(area(a.p)));for(const[i,q]of L.entries()){s.hold=Math.max(0,L.length-i-9)*480;if(!q.own)continue;const n0=pen.count,k=q.kind+' '+q.sport;
    // The centre test misses a 17 cm dip along the south edge of the Swan Lake slab.
    if(q.where===2||q.y-s.y(...q.c)>.12||(q.a.id===SWAN_COURTS&&q.sport==='tennis'))w.addSurface(q.p,q.y);
    if(q.kind==='play')playNear(s,q,pen,w);else if(q.kind==='fit')fitNear(s,q,pen,w);else if(q.kind==='field')field(s,q,pen,w);else if(q.kind==='pool')poolside(s,q,pen,w);else court(s,q,pen,w);if(s.tally){s.tally[k]=(s.tally[k]??0)+pen.count-n0;s.tally['n '+k]=(s.tally['n '+k]??0)+1}}void r}
// Spots stay cached when a tile leaves the detail ring. Each visit must start
// from the same seed or the posts and nets can move under the player.
function court(s:Site,q:Spot,pen:Pen,w:World){const random=mulberry(hash(q.a.id)),S=SIZE[q.sport],lite=load(s,pen)>14500;for(const c of q.lay){const I=ink(pen,q,c),a=c.W/2,b=c.L/2,k=c.k,f=frame(c.x,q.y+.02,c.z,c.h);
    if(q.sport==='tennis'){I.box(-a,-b,a,b,.07);const e=a*.75,v=b*.539;for(const g of[-1,1]){I.line(g*e,-b,g*e,b);I.line(-e,g*v,e,g*v);I.line(0,g*b,0,g*(b-.2))}I.line(0,-v,0,v);netAt(pen,w,f,a+.9,.02,1.0,s,true)}
    else if(q.sport==='basketball'){const one=c.L*1.02>2*q.o.u,L=one?q.o.u*2-1.2:c.L,m=one?frame(c.x,q.y+.02,c.z,c.h):f,off=0;void off;const J=one?ink(pen,q,{...c,L}):I,B=L/2;J.box(-a,-B,a,B);if(!one){J.line(-a,0,a,0);J.arc(0,0,1.8*k,0,2*PI)}for(const e of one?[-1]:[-1,1]){const base=e*(one?B:b),K=2.45*k,F=base-e*5.8*k;J.box(-K,base,K,F);J.arc(0,F,1.8*k,0,2*PI);const R=6.6*k,H=base-e*1.575*k;if(R<a)J.arc(0,H,R,e>0?PI:0,e>0?2*PI:PI);hoop(pen,w,m,base,e,q.where===1,lite?6:10)}}
    else if(q.sport==='badminton'||q.sport==='pickleball'){I.box(-a,-b,a,b,.04);const e=a*.85,v=q.sport==='badminton'?1.98*k:2.13*k;for(const g of[-1,1]){I.line(g*e,-b,g*e,b,.04);I.line(-a,g*v,a,g*v,.04);I.line(-a,g*(b-.76),a,g*(b-.76),.04);I.line(0,g*v,0,g*b,.04)}if(random()<.35)netAt(pen,w,f,a,.8,1.55,s,false);else posts(pen,w,f,a,1.55)}
    else if(q.sport==='sepak_takraw'){I.box(-a,-b,a,b,.04);I.line(-a,0,a,0,.03);for(const g of[-1,1]){I.arc(0,g*2.45*2,.3,0,2*PI,.04);for(const e of[-1,1])I.arc(e*a,0,.9,g>0?(e>0?PI/2:0):(e>0?PI:1.5*PI),g>0?(e>0?PI:PI/2):(e>0?1.5*PI:2*PI),.04)}netAt(pen,w,f,a,.82,1.52,s,false)}
    else if(q.sport==='volleyball'){I.box(-a,-b,a,b);for(const g of[-3,0,3])I.line(-a,g*k,a,g*k);netAt(pen,w,f,a+.5,1.43,2.43,s,false)}
    else if(q.sport==='netball'){I.box(-a,-b,a,b);for(const g of[-1,1]){I.line(-a,g*b/3,a,g*b/3);I.arc(0,g*b,4.9*k,g>0?PI:0,g>0?2*PI:PI);const t=f(0,0,g*(b+.15));pen.use('metal',0x4b6e93).pole(t[0],t[1],t[2],3.05,.05,.05,8);ringBar(pen,f,0,3.05,g*(b-.2),.19);w.addPost(t[0],t[2],.1,t[1]-1,t[1]+3)}I.arc(0,0,.45,0,2*PI)}
    else if(q.sport==='futsal'||q.sport==='hockey'){const big=q.sport==='hockey';I.box(-a,-b,a,b,.08);I.line(-a,0,a,0,.08);if(!big)I.arc(0,0,3*Math.max(.55,k),0,2*PI,.08);const R=big?14.6*k:6*Math.max(.5,k),G=big?3.66:3*Math.max(.7,k),H=big?2.14:2;for(const g of[-1,1]){I.arc(0,g*b,R,g>0?PI:0,g>0?2*PI:PI,.08);if(big)for(const t of[22.9])I.line(-a,g*(b-t*k),a,g*(b-t*k),.08);goal(pen,w,frame(c.x,q.y+.02,c.z,c.h),g*b,g,G,H,.9)}}}
  if(q.where===1){roofFrame(s,q,pen,w);return}
  const A=Math.abs(area(q.p));if(S?.fence&&q.lay.length&&!q.lay[0].tight){const h=q.where===2?Math.max(3.2,S.fence):S.fence,part=q.sport==='basketball'&&hash(q.a.id)%5<2&&q.where===0;fence(s,q,pen,w,part?1.05:h,q.sport==='tennis'?0x3f5c4c:hash(q.a.id)%2?0x4a6b58:0x85898a,lite)}
  if(A>330&&load(s,pen)<20500)masts(s,q,pen,w,A>1500?10:7.5)}
/** Net between two posts, u to both sides of the middle line. */
function netAt(pen:Pen,w:World,f:(u:number,t:number,v:number)=>V,u:number,y0:number,y1:number,s:Site,band:boolean){void s;posts(pen,w,f,u,y1+.04);pen.use(NET,band?0x23262a:0xc9c8c0,false).quad(f(-u,y0,0),f(u,y0,0),f(u,y1,0),f(-u,y1,0));pen.use('plastic',0xdedcd4,false);const a=f(-u,y1+.03,0),b=f(u,y1+.03,0);pen.beam(a,b,.03,.06);if(band){const m=f(0,y0,0);pen.box(m[0],m[1],m[2],.06,y1-y0-.05,.03)}const A=f(-u,0,0),B=f(u,0,0);w.addWall([A[0],A[2]],[B[0],B[2]],A[1]-1,A[1]+y1,false)}
function posts(pen:Pen,w:World,f:(u:number,t:number,v:number)=>V,u:number,h:number){for(const e of[-1,1]){const a=f(e*u,0,0);pen.use('metal',0x5d6a66).pole(a[0],a[1],a[2],h,.04,.04,6);w.addPost(a[0],a[2],.08,a[1]-1,a[1]+h)}}
function ringBar(pen:Pen,f:(u:number,t:number,v:number)=>V,u:number,t:number,v:number,r:number,n=10){pen.use('metal',0xb5502a);for(let i=0;i<n;i++){const a=i*2*PI/n,b=a+2*PI/n;pen.bar(f(u+Math.cos(a)*r,t,v+Math.sin(a)*r),f(u+Math.cos(b)*r,t,v+Math.sin(b)*r),.012,.012,4)}}
/** Backboard on a cranked post, behind the end line. `e` is the end it stands at. */
function hoop(pen:Pen,w:World,f:(u:number,t:number,v:number)=>V,base:number,e:number,slim:boolean,seg=10){const at=(u:number,t:number,v:number)=>f(u,t,base+e*v),P=at(0,0,.75),h=Math.atan2(at(0,0,0)[0]-P[0],-(at(0,0,0)[2]-P[2])),n=slim?.06:.085;pen.use('metal',0x50565a);pen.bar(P,at(0,2.7,.75),n,n,8);pen.bar(at(0,2.65,.75),at(0,3.35,-1.12),n*.8,n*.7,6);pen.bar(at(0,1.7,.75),at(0,2.95,-.35),.035,.035,5);pen.use('concrete',0x9d988c,false);const g=at(0,0,.75);pen.box(g[0],g[1],g[2],.5,.12,.5,h);
  const B=at(0,2.9,-1.2);pen.use('plastic',0xd9dad6);pen.box(B[0],B[1],B[2],1.8,1.05,.05,h,true);pen.use('plastic',0x8f3a2c,false);const F=frame(B[0],B[1],B[2],h),L=(u0:number,t0:number,u1:number,t1:number)=>pen.quad(F(u0,t0,.03),F(u1,t0,.03),F(u1,t1,.03),F(u0,t1,.03));for(const[a,b,c,d]of[[-.9,0,.9,.05],[-.9,1,.9,1.05],[-.9,0,-.85,1.05],[.85,0,.9,1.05],[-.295,.15,.295,.2],[-.295,.55,.295,.6],[-.295,.15,-.245,.6],[.245,.15,.295,.6]])L(a,b,c,d);
  const R=(u:number,t:number,v:number)=>at(u,t,v);ringBar(pen,R,0,3.05,-1.58,.225,seg);pen.use(NET,0xd8d6cc,false);for(let i=0;i<8;i++){const a=i*.7854,b=a+.7854,c=.225,d=.14;pen.quad(R(Math.cos(a)*d,2.63,-1.58+Math.sin(a)*d),R(Math.cos(b)*d,2.63,-1.58+Math.sin(b)*d),R(Math.cos(b)*c,3.04,-1.58+Math.sin(b)*c),R(Math.cos(a)*c,3.04,-1.58+Math.sin(a)*c))}w.addPost(P[0],P[2],.2,P[1]-1,P[1]+3)}
/** Goal with a net, its mouth at v facing the middle. */
function goal(pen:Pen,w:World,f:(u:number,t:number,v:number)=>V,v:number,e:number,W:number,H:number,D:number){const a=W/2,b=v+e*D,r=H>2.2?.06:.045;pen.use('metal',0xd3d3cd);pen.bar(f(-a,0,v),f(-a,H,v),r,r,6).bar(f(a,0,v),f(a,H,v),r,r,6).bar(f(-a-r,H,v),f(a+r,H,v),r,r,6);for(const s of[-a,a]){pen.bar(f(s,H,v),f(s,H*.92,v+e*D*.45),r*.5,r*.5,4).bar(f(s,H*.92,v+e*D*.45),f(s,.04,b),r*.5,r*.5,4).bar(f(s,.04,b),f(s,.04,v),r*.5,r*.5,4)}pen.bar(f(-a,.04,b),f(a,.04,b),r*.5,r*.5,4);
  pen.use(NET,0xd6d5cd,false);pen.quad(f(-a,H,v),f(a,H,v),f(a,H*.92,v+e*D*.45),f(-a,H*.92,v+e*D*.45)).quad(f(-a,H*.92,v+e*D*.45),f(a,H*.92,v+e*D*.45),f(a,.04,b),f(-a,.04,b));for(const s of[-a,a])pen.quad(f(s,.04,v),f(s,.04,b),f(s,H*.92,v+e*D*.45),f(s,H,v));
  const P=(u:number,q:number):Pt=>{const t=f(u,0,q);return[t[0],t[2]]},y=f(0,0,0)[1];w.addRail([P(-a,v),P(-a,b),P(a,b),P(a,v)],y-1,y+H)}
/** Chain link on round posts along the outline. Bays where a path comes in stay open, and there is always one gate. */
function fence(s:Site,q:Spot,pen:Pen,w:World,H:number,c:number,lite=false){const p=ringIn(q.p,.12),L=[...p,p[0]],y=q.y;let open=0;interface Bay{a:Pt;b:Pt;ok:boolean}const all:Bay[]=[];
  for(let i=1;i<L.length;i++){const l=dist(L[i-1],L[i]);if(l<.4)continue;const n=Math.max(1,Math.round(l/(lite?5:3)));for(let k=0;k<n;k++){const P=(t:number):Pt=>[L[i-1][0]+(L[i][0]-L[i-1][0])*t,L[i-1][1]+(L[i][1]-L[i-1][1])*t],a=P(k/n),b=P((k+1)/n),ok=q.where===2||[0,.25,.5,.75,1].every(t=>s.clear.free(a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t,.05,undefined,.4,true));if(!ok)open++;all.push({a,b,ok})}}
  if(!open&&all.length){let D=1e9,g=0;all.forEach((e,i)=>{const m:Pt=[(e.a[0]+e.b[0])/2,(e.a[1]+e.b[1])/2],o=s.clear.way(...m,true),d=(o?o.d:12)+dist(e.a,e.b)*-.05;if(d<D){D=d;g=i}});const e=all[g],l=dist(e.a,e.b),t=Math.min(.45,1.3/l),m:Pt=[e.b[0]+(e.a[0]-e.b[0])*t,e.b[1]+(e.a[1]-e.b[1])*t];all.splice(g,1,{a:e.a,b:m,ok:true})}
  const seen:Pt[]=[];for(const{a,b,ok}of all){if(!ok)continue;pen.use('metal',c);for(const v of[a,b])if(!seen.some(o=>dist(o,v)<.3)){seen.push(v);pen.bar([v[0],y-.1,v[1]],[v[0],y+H,v[1]],.034,.034,lite?4:5)}const rail=H>2&&!lite?[H-.03,H*.5]:[H-.03];for(const t of rail)pen.bar([a[0],y+t,a[1]],[b[0],y+t,b[1]],.022,.022,3);pen.use(NET,c,false);pen.quad([a[0],y+.06,a[1]],[b[0],y+.06,b[1]],[b[0],y+H-.03,b[1]],[a[0],y+H-.03,a[1]]);w.addWall(a,b,y-1,y+H,false)}}
/** Floodlights at the corners, just outside the lines and clear of paths. */
function masts(s:Site,q:Spot,pen:Pen,w:World,H:number){const o=q.o;for(const[i,j]of[[-1,-1],[1,-1],[1,1],[-1,1]])for(const g of[.55,1.2,2]){const x=o.cx+i*o.u*.72*o.c-j*(o.v+g)*o.s,z=o.cz+i*o.u*.72*o.s+j*(o.v+g)*o.c;if(q.where===0&&!s.clear.free(x,z,.12,undefined,.4,true)||q.where===2)continue;const h=Math.atan2(o.cx-x,-(o.cz-z)),Y=s.y(x,z);pen.use('metal',0x8b9192).pole(x,Y-.1,z,H,.09,.055,7);const f=frame(x,Y+H-.15,z,h);pen.bar(f(-.7,0,0),f(.7,0,0),.035,.035,5);for(const u of[-.45,.45]){const a=f(u,.0,.12);pen.use('metal',0x4d5355);pen.box(a[0],a[1],a[2],.42,.3,.14,h,true);pen.use('flood',0xf4f1e6,false);pen.quad(f(u-.18,.02,.2),f(u+.18,.02,.2),f(u+.18,.27,.2),f(u-.18,.27,.2))}w.addPost(x,z,.11,Y-1,Y+H);break}}
/** Floodlight on the courts that have masts or a roof, for the night picture. */
export function courtLight(s:Site,g:GlowList){for(const q of spots(s)){if(q.own&&q.kind==='pool'&&q.where!==2){const L=[...grow(q.p,.8)];L.push(L[0]);for(const a of along(L,7,2))g.add(a.x,a.z,6,0xa8e4f2,.22);continue}if(!q.own||q.kind!=='court'||Math.abs(area(q.p))<330&&q.where!==1||q.where===2)continue;const o=q.o,n=Math.max(1,Math.round(o.u/6)),m=Math.max(1,Math.round(o.v/6));for(let i=0;i<n;i++)for(let j=0;j<m;j++){const u=((i+.5)/n*2-1)*o.u,v=((j+.5)/m*2-1)*o.v,x=o.cx+u*o.c-v*o.s,z=o.cz+u*o.s+v*o.c;if(inPoly(x,z,q.p))g.add(x,z,13,0xf1f3ff,20.8)}}}
/** Steel portal frames where the map has a covered court but no building over it. */
function roofFrame(s:Site,q:Spot,pen:Pen,w:World){const o=q.o,b=s.d.buildings.find(b=>/roof|canopy|pavilion/.test(b.kind)&&inPoly(...q.c,b.poly));
  // The mapped roof is a plain slab. Steel beams and purlins under it.
  if(b){let y=1e9;for(const p of b.poly)y=Math.min(y,s.g.height(...p));y+=b.minH||b.h-.35;const at=(u:number,v:number,t:number):V=>[o.cx+u*o.c-v*o.s,y-t,o.cz+u*o.s+v*o.c],on=(p:V)=>inPoly(p[0],p[2],b.poly),bars=(U:number,W_:number,step:number,cross:boolean,r:number,t:number)=>{const n=Math.max(2,Math.round(2*U/step));for(let i=0;i<=n;i++){const u=-U+2*U*i/n;for(const e of[W_+2.5,W_+1,W_]){const A=cross?at(u,-e,t):at(-e,u,t),B=cross?at(u,e,t):at(e,u,t);if(!on(A)||!on(B))continue;pen.beam(A,B,r,r*1.6);break}}};pen.use('metal',0x6f7a7e,false);bars(o.u,o.v,5,true,.18,.0);if(load(s,pen)<17000)bars(o.v,o.u,2.4,false,.08,.28);return}
  if(q.o.fill<.7)return;const H=7.4,up=1.5,at=(u:number,t:number,v:number):V=>[o.cx+u*o.c-v*o.s,q.y+t,o.cz+u*o.s+v*o.c],U=o.u+.6,V_=o.v+.6,n=Math.max(2,Math.round(2*U/6));pen.use('metal',0xc5c8c4);for(const e of[-1,1]){const A=at(-U,H,e*V_),B=at(U,H,e*V_),C=at(U,H+up,0),D=at(-U,H+up,0);e>0?pen.quad(A,B,C,D).quad([D[0],D[1]-.12,D[2]],[C[0],C[1]-.12,C[2]],[B[0],B[1]-.12,B[2]],[A[0],A[1]-.12,A[2]]):pen.quad(D,C,B,A).quad([A[0],A[1]-.12,A[2]],[B[0],B[1]-.12,B[2]],[C[0],C[1]-.12,C[2]],[D[0],D[1]-.12,D[2]])}
  for(let i=0;i<=n;i++){const u=-U+.3+(2*U-.6)*i/n;pen.use('metal',0x7f8a8d);for(const e of[-1,1]){const g=at(u,0,e*(V_-.3));if(s.clear.free(g[0],g[2],.15,undefined,.1)){const y=s.y(g[0],g[2]);pen.bar([g[0],y-.1,g[2]],at(u,H-.1,e*(V_-.3)),.14,.14,6);w.addPost(g[0],g[2],.17,y-1,y+H)}pen.bar(at(u,H-.2,e*(V_-.3)),at(u,H+up-.2,0),.1,.1,5)}}}
/** Mown grass with white lines, goals, and bare earth where everyone stands. */
function field(s:Site,q:Spot,pen:Pen,w:World){if(!/soccer|football|rugby/.test(q.sport)||q.o.fill<.55)return;const o=q.o,L=Math.min(105,o.u*2-5),W=Math.min(68,o.v*2-5,L*.72);if(L<34||W<20)return;const c:Lay={x:o.cx,z:o.cz,h:Math.atan2(o.c,-o.s),L,W,k:Math.min(1,L/100)},I=ink(pen,q,c,q.fieldRoof?.04:0,0xc4c8b4),a=W/2,b=L/2,k=Math.max(.5,c.k);
  if(![[-1,-1],[1,-1],[1,1],[-1,1]].every(([i,j])=>{const t=frame(c.x,0,c.z,c.h)(i*a*.96,0,j*b*.96);return inPoly(t[0],t[2],q.p)}))return;
  I.box(-a,-b,a,b,.1);I.line(-a,0,a,0,.1);I.arc(0,0,9.15*k,0,2*PI,.1);for(const g of[-1,1]){const P=20.15*k,D=16.5*k;I.line(-P,g*b,-P,g*(b-D),.1);I.line(P,g*b,P,g*(b-D),.1);I.line(-P,g*(b-D),P,g*(b-D),.1);const p=9.16*k,d=5.5*k;I.line(-p,g*b,-p,g*(b-d),.1);I.line(p,g*b,p,g*(b-d),.1);I.line(-p,g*(b-d),p,g*(b-d),.1)}
  const f=frame(c.x,q.y,c.z,c.h),r=mulberry(hash(q.a.id));
  for(const g of[-1,1])goal(pen,w,q.fieldRoof?f:frame(c.x,q.y-.06,c.z,c.h),g*b,g,k>.7?7.32:5,k>.7?2.44:2,1.6);
  if(q.fieldRoof){fence(s,q,pen,w,3.2,0x4a6b58);return}
  for(const g of[-1,1]){worn(pen,f,0,g*(b-2.4),6.6,3.8,84,r);worn(pen,f,0,g*(b-11*k),1.7,1.5,10,r)}worn(pen,f,0,0,3,2.6,26,r)}
/** Bare earth broken up into patches that thin out from the middle. */
function worn(pen:Pen,f:(u:number,t:number,v:number)=>V,u:number,v:number,ru:number,rv:number,n:number,r:()=>number){for(let i=0;i<n;i++){const t=r()*6.283,d=Math.sqrt(r())*r()**.35*1.15,x=u+Math.cos(t)*d*ru,z=v+Math.sin(t)*d*rv,R=(.9-.65*d)*(.35+.65*r()),y=-.02+.02*(i%3),k=7,o=r()*6;pen.use(COURT,[0x8a7852,0x7d6f49,0x93815c,0x746a44][(r()*4)|0],false);const P=(j:number)=>{const a=o+j/k*6.283,q=R*(.7+.5*Math.abs(Math.sin(j*2.4+o)));return f(x+Math.cos(a)*q*1.3,y,z+Math.sin(a)*q)};const m=f(x,y,z);for(let j=0;j<k;j++)pen.tri(m,P(j),P((j+1)%k))}}
/** Lane ropes, steps with rails, loungers and shades round the water. */
function poolside(s:Site,q:Spot,pen:Pen,w:World){const o=q.o,A=Math.abs(area(q.p));if(A<18)return;const lanes=o.fill>.9&&o.u*2>22&&o.v*2>7,at=(u:number,t:number,v:number):V=>[o.cx+u*o.c-v*o.s,q.y+t,o.cz+u*o.s+v*o.c];
  if(lanes&&o.u*2>45&&load(s,pen)<16000){const n=Math.floor(o.v*2/2.5);for(let i=1;i<n;i++){const v=-o.v+i*o.v*2/n;for(let k=0,m=Math.ceil(o.u*2/2.5);k<m;k++){pen.use('plastic',k%2?0xb7473a:0xd8d6cc,false);pen.bar(at(-o.u+k*2.5*(2*o.u/m/2.5),-.13,v),at(-o.u+(k+1)*2.5*(2*o.u/m/2.5),-.13,v),.045,.045,4)}}}
  // Water keeps feet out.
  w.addPoly(ringIn(q.p,.1),q.y-3,q.y+.9,false);
  const g=grow(q.p,.18),L=[...g,g[0]];let len=0;for(let i=1;i<L.length;i++)len+=dist(L[i-1],L[i]);const pr=area(q.p)>0?1:-1;
  const stair=along(L,Math.max(24,len/(load(s,pen)>13000?1:2)),2.2);for(const a of stair){pen.use('metal',0xc5cacb);const f=frame(a.x,q.y,a.z,a.h+(pr>0?PI/2:-PI/2));for(const u of[-.25,.25]){const P=[f(u,0,-.45),f(u,.85,-.4),f(u,.9,-.1),f(u,.35,.32),f(u,-.2,.34)];for(let i=1;i<P.length;i++)pen.bar(P[i-1],P[i],.02,.02,4)}}
  if(q.where===2&&mulberry(hash(q.a.id))()<.3||load(s,pen)>13000)return;let i=0,seats=0;const most=clamp(A/14,3,14);const out=grow(q.p,1.75),R=[...out,out[0]],col=[0xe3e0d6,0x3f5866,0xd8cdb6,0x7a4a3c][hash(q.a.id)%4],wood=hash(q.a.id)%2;const sat:Pt[]=[];for(const a of along(R,1.75,1)){i++;if(i%9>4||seats>=most||sat.some(p=>Math.hypot(p[0]-a.x,p[1]-a.z)<1.5))continue;const side=a.h+(pr>0?PI/2:-PI/2);if(q.where===0&&!s.clear.free(a.x,a.z,.75,undefined,.4,true)||nearPool(s,a.x,a.z,q))continue;sat.push([a.x,a.z]);seats++;lounger(pen,a.x,q.where===0?s.y(a.x,a.z):q.y,a.z,side,wood?0x8a6a4a:0xd9d9d4,wood?0xd9d3c4:col);w.addPost(a.x,a.z,.42,q.y-1,q.y+.7);
    if(i%9===2){const[c,n]=dir(side+PI),x=a.x+c*.2+Math.cos(a.h)*0,z=a.z+n*.2;const[e,m]=dir(a.h);shade(pen,x+e*.87,q.where===0?s.y(x,z):q.y,z+m*.87,col)}}}
const nearPool=(s:Site,x:number,z:number,me:Spot)=>s.spots.some(o=>o!==me&&(o.kind==='pool'||o.kind==='court'||o.kind==='play')&&dist(o.c,[x,z])<o.o.u+3&&(inPoly(x,z,o.p)||o.p.some((p,i)=>segDist(x,z,p,o.p[(i+1)%o.p.length])<1)));
/** Reclining chair, its foot towards heading h: a seat, a raised back and two trestles. */
function lounger(pen:Pen,x:number,y:number,z:number,h:number,c:number,pad:number){const f=frame(x,y,z,h);pen.use('plastic',c);pen.beam(f(0,.3,-.35),f(0,.3,.98),.64,.06);pen.quad(f(-.32,.24,-.35),f(-.32,.7,-.98),f(.32,.7,-.98),f(.32,.24,-.35)).quad(f(.32,.31,-.35),f(.32,.77,-.98),f(-.32,.77,-.98),f(-.32,.31,-.35));for(const v of[.8,-.4]){const a=f(0,0,v);pen.box(a[0],a[1],a[2],.6,.25,.05,h)}pen.use('plastic',pad,false);pen.quad(f(-.28,.335,-.35),f(.28,.335,-.35),f(.28,.335,.94),f(-.28,.335,.94));pen.quad(f(-.28,.79,-.96),f(.28,.79,-.96),f(.28,.335,-.35),f(-.28,.335,-.35))}
/** Square market umbrella. */
export function shade(pen:Pen,x:number,y:number,z:number,c:number){pen.use('metal',0x7d8182).pole(x,y,z,2.35,.025,.025,6);pen.use('concrete',0x8d8a82,false).box(x,y,z,.5,.07,.5);pen.use('plastic',c);const P=(i:number,r:number,t:number):V=>{const a=i*PI/4;return[x+Math.cos(a)*r,y+t,z+Math.sin(a)*r]};for(let i=0;i<8;i++){const a=P(i,1.35,2.12),b=P(i+1,1.35,2.12),m:V=[x,y+2.55,z];const lo=(q:V):V=>[q[0],q[1]-.16,q[2]];pen.quad(b,a,m,m).quad(a,b,m,m).quad(lo(a),a,b,lo(b)).quad(lo(b),b,a,lo(a))}}
