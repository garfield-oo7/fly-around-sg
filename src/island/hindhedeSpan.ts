import * as T from 'three';
import {clamp,lerp} from '../core/geo';
import type {Batcher} from '../core/batch';
import type {Pt,Road} from '../core/types';
import type {World} from '../core/world';
import type {Pen,V} from './pen';

/* The Rail Corridor's steel girder bridge over Hindhede Road, with the footpath's underpass beside it (tile -18_-14). The railway was level.
   The 30 m height survey lost its narrow bank, so trail and road met at one height. The bank is raised here, up to the bridge.
   From URA's annexes of 12 March 2021 (pr21-05a, c, d): a 7 m span, an underpass 3.6 m wide with splayed concrete walls, brick steps at the
   south end, and photographs of the ballast, rails, black picket fence, planted slopes and the retaining wall along the road. The sign says
   3.8 m. Judged: the height of the trail, the headroom of the underpass, and every size not named above. */
const I=-18,J=-14,SPAN='w135864013',STEPS='w444348801',NORTH='w169382413',SOUTH='w1279618231',UNDER='w1535471630';
/** The trail at the bridge: 4 m clear of the road, and in line with the ground 240 m either way, where the railway met it. */
export const TOP=30.5;
type Bed={p:[number,number,number][];crest:number};
/** World x, z and height. The second is the footpath that climbs to the trail north of the bridge. */
const beds:Bed[]=[
  {crest:3.6,p:[[-9106.6,-6878.3,30.6],[-8997.3,-6738.41,TOP],[-8976.28,-6710.29,TOP],[-8960.71,-6690.79,TOP],[-8951.69,-6679.84,TOP],
    [-8849.34,-6552.51,30.4],[-8812.34,-6502.92,30.35]]},
  {crest:2,p:[[-8997.3,-6738.41,TOP],[-8987,-6745.5,29.9],[-8979,-6754.6,29.2],[-8977.3,-6759.3,28.9],[-8977,-6763.9,28.6],[-8981.4,-6784.7,27.4]]}
];
const REACH=12;

/* Two frames at the crossing, both in metres from the middle of the road. Along the trail: `s` to the south, `d` to its right, the north-east.
   Across the road, which passes at 62 degrees: `n` to the south side. */
const O:Pt=[-8955.35,-6684.26],MID=.885,ALONG:Pt=[.6332,.774],RIGHT:Pt=[.774,-.6332],ACROSS:Pt=[.923,.385],C=.8824,S=.4706;
const place=(s:number,d:number):Pt=>[O[0]+s*ALONG[0]+d*RIGHT[0]-I*512,O[1]+s*ALONG[1]+d*RIGHT[1]-J*512];
const across=(x:number,z:number)=>MID+(x-O[0])*ACROSS[0]+(z-O[1])*ACROSS[1];
const where=(n:number,d:number)=>(n-MID-S*d)/C,on=(n:number,d:number)=>place(where(n,d),d);
/** Metres down the road, to the south-west, from the middle of the bridge. */
const down=(n:number,d:number)=>.43+S*where(n,d)-C*d;
/** The faces of the abutments, 6 m apart square to the road and 7 m along the rails. */
const WEST=-2.1,EAST=3.9;
/** The bank starts this far behind a face. A cell of the 4 m ground grid is 5.1 m long across the road. */
const BACK=5.1,STEEP=1.5;
/** Ends of the built part, where the bank has reached the trail over its whole crest. */
const FROM=-25.5,TO=15;
const HALF=2.9,FENCE=2.72,CREST=beds[0].crest;
/** The underpass: half its width, metres from the trail to its portals, its ceiling and the top of its roof. */
const BORE=1.8,PORTAL=5.3,CEILING=28.45,ROOF=28.8;
/** The slopes are planted and closed off this far from the trail. */
const TOE=8;
const bore=(d:number,side:number,extra=0)=>{let n=-9.6;const w=side*(BORE+Math.max(0,Math.abs(d)-PORTAL)*.18+extra);
  for(let k=0;k<3;k++)n=-9.59-.0268*down(n,d)+w;return n};
const FAR=bore(0,-1);

/** The ground of a tile with the railway's bank on it. It looks only at the place and the height it is given, so tiles agree at their seam.
    Below the road and the underpass nothing moves. */
export function hindhedeBed(i:number,j:number,below?:(u:number,v:number,y:number)=>number){
  const X=i*512,Z=j*512,near=beds.map(b=>({...b,x0:Math.min(...b.p.map(q=>q[0]))-REACH,x1:Math.max(...b.p.map(q=>q[0]))+REACH,
    z0:Math.min(...b.p.map(q=>q[1]))-REACH,z1:Math.max(...b.p.map(q=>q[1]))+REACH})).filter(b=>b.x1>X-16&&b.x0<X+528&&b.z1>Z-16&&b.z0<Z+528);
  if(!near.length)return below;
  return (u:number,v:number,y:number)=>{
    if(below)y=below(u,v,y);
    const x=u+X,z=v+Z;let top=y;
    for(const b of near){
      if(x<b.x0||x>b.x1||z<b.z0||z>b.z1)continue;
      let d=1e9,h=0;
      for(let k=1;k<b.p.length;k++){
        const [ax,az,ay]=b.p[k-1],[bx,bz,by]=b.p[k],dx=bx-ax,dz=bz-az;
        const t=clamp(((x-ax)*dx+(z-az)*dz)/(dx*dx+dz*dz),0,1),e=Math.hypot(x-ax-dx*t,z-az-dz*t);
        if(e<d){d=e;h=lerp(ay,by,t)}
      }
      if(d<REACH)top=Math.max(top,h-Math.max(0,d-b.crest))
    }
    if(top===y)return y;
    const n=across(x,z);
    return Math.min(top,y+STEEP*Math.max(0,FAR-BACK-n,n-EAST-BACK))
  }
}

/** The mapped bridge and steps are built here by hand, so no other routine may see them: `footbridges` would lay a slab of its own.
    The trail on the ground stops at the built part, and the underpass is a path in the open air as far as the ground is concerned. */
export function hindhedeWays(i:number,j:number,roads:Road[]){
  if(i!==I||j!==J||!roads.some(r=>r.id===SPAN))return;
  for(const id of [SPAN,STEPS]){const k=roads.findIndex(r=>r.id===id);if(k>=0)roads.splice(k,1)}
  for(const r of roads){
    if(r.id===NORTH)r.pts[r.pts.length-1]=place(FROM,0);
    if(r.id===SOUTH)r.pts[0]=place(TO,0);
    if(r.id===UNDER){r.tunnel=false;r.layer=0;r.width=2*BORE}
  }
}

/* The brick steps, from the middle of the trail (mapped node) down to the end of the sidewalk. `t` along them, `q` to the left going down. */
const HEAD:Pt=[-8950.42,-6678.16],DOWN:Pt=[.3143,-.9493],RUN=12.79,WIDE=1.8,SIDE=.95;
const step=(t:number,q=0):Pt=>[HEAD[0]+t*DOWN[0]-q*DOWN[1]-I*512,HEAD[1]+t*DOWN[1]+q*DOWN[0]-J*512];
const onSteps=(x:number,z:number):Pt=>{const a=x-HEAD[0],b=z-HEAD[1];return[a*DOWN[0]+b*DOWN[1],b*DOWN[0]-a*DOWN[1]]};
/** Where a side of the steps leaves a line `d` from the trail. */
const leaves=(d:number,q:number)=>(d+.05-.5357*q)/.8444;
/** The level landing reaches this far, clear of the fence on both sides. */
const LAND=leaves(FENCE,-SIDE)+.1;

/** No trunk stands on the bridge, the steps, or in the underpass. Tile metres. */
export function hindhedeClear(i:number,j:number,u:number,v:number){
  if(i!==I||j!==J)return true;
  const x=u+I*512,z=v+J*512,a=x-O[0],b=z-O[1],s=a*ALONG[0]+b*ALONG[1],d=a*RIGHT[0]+b*RIGHT[1],n=across(x,z);
  if(Math.abs(d)>14||s<FROM-1||s>TO+1)return true;
  const [t,q]=onSteps(x,z);
  return !(Math.abs(d)<4.2||n>bore(d,-1,1)&&n<bore(d,1,1)||t>0&&t<RUN+1&&Math.abs(q)<1.9)
}

const hash=(a:number,b:number,c:number)=>{const s=Math.sin(a*12.9898+b*78.233+c*37.7)*43758.5453;return s-Math.floor(s)};
const CONCRETE=0x9a958a,STEEL=0x292c2e,FENCED=0x1d1f20;

/** Everything above the ground at the crossing. Returns the deck for the planting to keep off. `heads` takes the lamps in the underpass. */
export function hindhedeSpan(i:number,j:number,pen:Pen,b:Batcher,w:World,foot:(x:number,z:number)=>number,heads:number[]):{line:Pt[];ys:number[];W:number}[]{
  if(i!==I||j!==J)return [];
  /** The road's level beside the bridge. It falls to the south-west. */
  const road=(n:number,d:number)=>25.6-.027*down(n,d);
  const bank=(d:number)=>TOP-Math.max(0,Math.abs(d)-CREST);
  const v=([x,z]:Pt,y:number):V=>[x,y,z];
  const slab=(p:Pt[],y0:number,y1:number,solid=true)=>{b.prism(p,y0,y1,'concrete',CONCRETE);if(solid)w.addPoly(p,y0,Math.min(y1,TOP-.4))};
  /** A line of closed planting or of concrete. Low enough to leave the deck open above it. */
  const shut=(p:Pt[],cam=false)=>{for(let k=1;k<p.length;k++)w.addWall(p[k-1],p[k],24,TOP-.3,cam)};
  const range=(a:number,c:number,gap:number)=>{const n=Math.max(1,Math.round(Math.abs(c-a)/gap));return Array.from({length:n+1},(_,k)=>lerp(a,c,k/n))};

  // Abutments. The west one is the pier between the road and the underpass.
  slab([on(WEST,-HALF),on(WEST,HALF),on(bore(HALF,1,.05),HALF),on(bore(-HALF,1,.05),-HALF)],24,TOP-.12);
  slab([on(EAST,-HALF),on(EAST,HALF),place(TO-1,HALF),place(TO-1,-HALF)],24,TOP-.12);

  // The girders, .62 m deep, and the plate they carry.
  pen.use('metal',STEEL);
  for(const [d,rise,W] of [[-2.8,.18,.14],[-.55,-.1,.2],[.55,-.1,.2],[2.8,.18,.14]])
    pen.beam(v(on(WEST-.2,d),TOP+rise),v(on(EAST+.2,d),TOP+rise),W,rise+.62);
  pen.beam(v(on(WEST-.2,0),TOP-.12),v(on(EAST+.2,0),TOP-.12),5.5,.1);
  for(const s of range(where(WEST,0)-1,where(EAST,0)+1,.9)){
    // Ribs between the girders, cut off where the skewed abutments begin.
    const lo=Math.max(-2.75,(WEST-MID-C*s)/S),hi=Math.min(2.75,(EAST-MID-C*s)/S);
    if(hi-lo>.4)pen.beam(v(place(s,lo),TOP-.2),v(place(s,hi),TOP-.2),.12,.32)
  }

  // Ballast, sleepers and metre-gauge rails over the bridge. Beyond them old sleepers lie across the gravel.
  const b0=where(-14,0),b1=where(10,0),strip=(s0:number,s1:number,W:number,y:number)=>pen.flat(v(place(s0,-W),y),v(place(s0,W),y),v(place(s1,W),y),v(place(s1,-W),y));
  pen.use('rock',0xa89f90,false);strip(b0,b1,2.73,TOP+.02);
  pen.use('concrete',0x8c7d66,false);strip(FROM-.3,b0,1.25,TOP+.015);strip(b1,TO+.3,1.25,TOP+.015);
  const sleeper=(s:number,k:number)=>{pen.tint([0x5d4c3b,0x66543f,0x544536][(hash(k,3,1)*3)|0]);pen.beam(v(place(s,-1),TOP+.045),v(place(s,1),TOP+.045),.22,.12)};
  pen.use('timber',0x5d4c3b,false);range(b0+.4,b1-.4,.72).forEach(sleeper);range(FROM+.4,b0-1,1.3).forEach(sleeper);
  pen.use('metal',0x5b4436,false);for(const d of [-.5,.5])pen.beam(v(place(b0,d),TOP+.1),v(place(b1,d),TOP+.1),.07,.12);
  w.addStrip([place(FROM,0),place(TO,0)],2*HALF,[TOP,TOP],.62);

  // Black pickets along both sides, open at the head of the steps.
  const picket=(p:V,h=1.1)=>pen.bar([p[0],p[1]+.1,p[2]],[p[0],p[1]+h-.02,p[2]],.011,.011,3);
  const rails=(a:V,c:V,solid=true)=>{
    pen.use('metal',FENCED,false);for(const h of [.1,1.05])pen.bar([a[0],a[1]+h,a[2]],[c[0],c[1]+h,c[2]],.02,.02,4);
    for(const p of [a,c])pen.box(p[0],p[1]-.1,p[2],.06,1.25,.06);
    const n=Math.round(Math.hypot(c[0]-a[0],c[2]-a[2])/.18);for(let k=1;k<n;k++)picket([lerp(a[0],c[0],k/n),lerp(a[1],c[1],k/n),lerp(a[2],c[2],k/n)]);
    if(solid)w.addWall([a[0],a[2]],[c[0],c[2]],Math.min(a[1],c[1])-.4,Math.max(a[1],c[1])+1.1,false)
  };
  const along=(d:number,a:number,c:number)=>{const l=range(a,c,2);for(let k=1;k<l.length;k++)rails(v(place(l[k-1],d),TOP),v(place(l[k],d),TOP))};
  /** `s` where the steps' side `q` crosses the fence. */
  const gap=(q:number)=>{const [x,z]=step(leaves(FENCE,q),q),a=x+I*512-O[0],c=z+J*512-O[1];return a*ALONG[0]+c*ALONG[1]};
  along(-FENCE,FROM,TO);along(FENCE,FROM,gap(-SIDE));along(FENCE,gap(SIDE),TO);
  // Across the bank at both ends, down to the foot of the planting.
  for(const s of [FROM,TO])for(const side of [-1,1]){
    const l=range(FENCE,TOE,1.4),y=(d:number)=>Math.max(foot(...place(s,side*d)),bank(d)-.1);
    for(let k=1;k<l.length;k++)rails(v(place(s,side*l[k-1]),y(l[k-1])),v(place(s,side*l[k]),y(l[k])))
  }

  // The underpass: two walls that splay beyond the portals, a roof and its headwalls.
  const D=[...range(-TOE,-PORTAL,.9),...range(-PORTAL,PORTAL,3.6).slice(1),...range(PORTAL,TOE,.9).slice(1)];
  const crown=(d:number)=>Math.abs(d)<=PORTAL?CEILING+.02:Math.max(road(-9.6,d)+.5,Math.min(ROOF+.3,bank(d)+.2));
  pen.use('concrete',CONCRETE);
  for(const side of [-1,1]){
    for(let k=1;k<D.length;k++)pen.beam(v(on(bore(D[k-1],side,.2),D[k-1]),crown(D[k-1])),v(on(bore(D[k],side,.2),D[k]),crown(D[k])),.4,5);
    for(const d of [-PORTAL-.02,PORTAL+.02]){const p=on(bore(d,side,.2),d);pen.box(p[0],24,p[1],.4,crown(d)-24,.4,Math.atan2(RIGHT[0],-RIGHT[1]))}
    shut(D.map(d=>on(bore(d,side),d)),true);
    // A black handrail, and the lamps along the top of the walls.
    pen.use('metal',FENCED,false);
    for(let k=1;k<D.length;k++){
      const p=on(bore(D[k-1],side,-.09),D[k-1]),q=on(bore(D[k],side,-.09),D[k]),a=v(p,foot(...p)+.95),c=v(q,foot(...q)+.95);
      pen.bar(a,c,.022,.022,5);pen.bar(c,[c[0],c[1]-.95,c[2]],.016,.016,4)
    }
    pen.use('plastic',0xe9e6da,false);
    for(const d of [-3.6,0,3.6]){const p=on(bore(d,side,-.05),d);pen.box(p[0],CEILING-.22,p[1],.09,.08,1.1,Math.atan2(RIGHT[0],-RIGHT[1]),true);if(side>0)heads.push(p[0],CEILING-.22,p[1],0)}
    pen.use('concrete',CONCRETE)
  }
  b.prism([on(bore(-PORTAL,-1,.4),-PORTAL),on(bore(-PORTAL,1,.4),-PORTAL),on(bore(PORTAL,1,.4),PORTAL),on(bore(PORTAL,-1,.4),PORTAL)],CEILING,ROOF,'concrete',CONCRETE);
  for(const d of [-PORTAL,PORTAL])pen.beam(v(on(bore(d,-1,.4),d),ROOF+.35),v(on(bore(d,1,.4),d),ROOF+.35),.35,ROOF+.35-CEILING);

  // The retaining wall along the south side of the road.
  {const l=range(-HALF,-TOE,1),y=(d:number)=>Math.max(road(EAST,d)+.4,Math.min(TOP-.5,bank(d)+.25));
    pen.use('concrete',0x8f8a7e);
    for(let k=1;k<l.length;k++)pen.beam(v(on(EAST+.2,l[k-1]),y(l[k-1])),v(on(EAST+.2,l[k]),y(l[k])),.4,5);
    shut([...l.map(d=>on(EAST,d)),place(TO,-TOE)],true)}

  // Brick steps, solid down to the ground, with a rail on both sides.
  const bottom=foot(...step(RUN)),rise=(t:number)=>lerp(TOP,bottom,clamp((t-LAND)/(RUN-LAND),0,1));
  {const n=28,l=(RUN-LAND)/n,h=Math.atan2(DOWN[0],-DOWN[1]);
    const t0=leaves(HALF,SIDE)-.1,m=step((t0+LAND)/2);
    pen.use('stone',0x8d5a45).box(m[0],24,m[1],WIDE+.2,TOP-24,LAND-t0,h);
    for(let k=1;k<n;k++){
      const y=lerp(TOP,bottom,k/n),[x,z]=step(LAND+(k-.5)*l),[a,c]=step(LAND+k*l-.04);
      pen.use('stone',k&1?0x8d5a45:0x86543f).box(x,bottom-1,z,WIDE+.2,y-bottom+1,l+.01,h);
      pen.use('stone',0xa9a294,false).box(a,y-.03,c,WIDE,.04,.08,h)
    }
    w.addStrip([step(0),step(LAND)],WIDE,[TOP,TOP]);
    w.addStrip([step(LAND),step(RUN)],WIDE,[TOP,bottom]);
    for(const q of [-SIDE,SIDE]){
      const L=[leaves(FENCE,q),...range(LAND+.05,RUN,1.25)],at=L.map(t=>v(step(t,q),rise(t)));
      pen.use('metal',FENCED,false);
      for(let k=0;k<at.length;k++){
        const a=at[k],c=at[k+1];pen.bar(a,[a[0],a[1]+1,a[2]],.02,.02,4);if(!c)break;
        for(const e of [.95,.5])pen.bar([a[0],a[1]+e,a[2]],[c[0],c[1]+e,c[2]],.024,.024,5);
        w.addWall([a[0],a[2]],[c[0],c[2]],24,Math.max(a[1],c[1])+1,false)
      }
    }}

  /** The foot of the slope on the south side of the road, north-east of the bridge, where the kerb swings away. */
  const verge=(d:number)=>{let n=4.3;for(let k=0;k<4;k++)n=4.3+Math.max(0,-down(n,d)-3.2)*.24;return n};
  // Planting closes the slopes. Nobody walks in below the leaves.
  const N=range(HALF,TOE,1);
  shut([on(WEST-.2,-TOE),...range(-TOE,TOE,2).map(d=>on(WEST-.2,d))]);
  for(const d of [-TOE,TOE]){shut([on(WEST-.2,d),on(bore(d,1),d)]);shut([on(bore(d,-1),d),place(FROM,d)])}
  shut([...N.map(d=>on(verge(d),d)),step(leaves(TOE,-SIDE),-SIDE)]);
  shut([step(leaves(TOE,SIDE),SIDE),place(TO,TOE)]);

  // The slopes themselves: shrubs and creepers, the same low mass of leaves as other closed beds.
  const pos:number[]=[],col:number[]=[],ix:number[]=[],c=new T.Color(),light=new T.Color(0x66813a);
  const slope=(n:number,d:number,limit:(n:number,d:number)=>number)=>{
    let y=Math.min(bank(d),limit(n,d));const [x,z]=on(n,d),[t,q]=onSteps(x+I*512,z+J*512);
    // Clear of the treads by more than one square of the planting. The brick sides go down to the ground.
    if(t>0&&t<RUN+.6)y=Math.min(y,rise(t)-.6+Math.max(0,Math.abs(q)-1.7)*1.5);
    return y
  };
  const bed=(ds:number[],n0:(d:number)=>number,n1:(d:number)=>number,limit:(n:number,d:number)=>number,ends:[boolean,boolean])=>{
    const m=Math.max(1,Math.ceil(Math.max(...ds.map(d=>n1(d)-n0(d)))/.6)),first=pos.length/3,low:boolean[]=[];
    ds.forEach((d,r)=>{for(let k=0;k<=m;k++){
      const n=lerp(n0(d),n1(d),k/m),y=slope(n,d,limit),g=road(n,d),f=hash(r,k,n0(0)|0),edge=k===0&&!ends[0]||k===m&&!ends[1];
      // Bare grass on the crest beside the trail, leaves on the slope.
      const leaf=clamp((Math.abs(d)-3)/.8,0,1)*clamp((y-g)/.8,0,1)*(k===0||k===m||r===0||r===ds.length-1?.15:1);
      const p=on(n,d);pos.push(p[0],edge?y-.3:y-.05+leaf*(.06+.42*f*f),p[1]);low.push(y<g-.35);
      c.set(leaf>.1?0x2f4620:0x5c7433).lerp(light,.25+.6*hash(r>>1,k>>1,7)*f).multiplyScalar(.75+.45*f);col.push(c.r,c.g,c.b)
    }});
    for(let r=1;r<ds.length;r++)for(let k=1;k<=m;k++){
      const a=first+(r-1)*(m+1)+k-1,e=a+1,f=a+m+1,g=f+1;
      if([a,e,f,g].every(q=>low[q-first]))continue;
      // `d` runs to the north-east and `n` to the south-east, so this order faces up.
      if(r+k&1)ix.push(a,e,f,e,g,f);else ix.push(a,e,g,a,g,f)
    }
  };
  const all=range(-10.2,10.2,.6),none=()=>1e3,over=(d:number,a:number)=>bore(clamp(d,-TOE,TOE),a,.2);
  bed(all,()=>FAR-BACK-4.4,d=>over(d,-1),none,[false,true]);
  bed(range(-PORTAL,PORTAL,.6),d=>over(d,-1),d=>over(d,1),none,[true,true]);
  bed(all,d=>over(d,1),()=>WEST-.25,(n,d)=>road(n,d)+(WEST-.25-n)*1.35,[true,true]);
  bed(range(-10.2,-HALF,.6),()=>EAST+.2,()=>EAST+BACK+4.4,none,[true,false]);
  bed(range(-HALF,HALF,.6),()=>EAST+BACK,()=>EAST+BACK+4.4,none,[true,false]);
  bed(range(HALF,10.2,.6),verge,()=>EAST+BACK+4.4,(n,d)=>road(n,d)+(n-verge(d))*1.35,[true,false]);
  {const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(pos,3));g.setAttribute('color',new T.Float32BufferAttribute(col,3));
    g.setIndex(ix);g.computeVertexNormals();
    // Leaves catch the light from above whichever way the slope falls.
    const N=g.attributes.normal as T.BufferAttribute;
    for(let k=0;k<N.count;k++){const l=Math.hypot(N.getX(k),N.getY(k)+.6,N.getZ(k));N.setXYZ(k,N.getX(k)/l,(N.getY(k)+.6)/l,N.getZ(k)/l)}
    b.add(g,'turf',0xffffff,{},{cast:false})}

  // Hazard boards on the corners of the abutments, and the height limit across the road from the junction.
  const face=Math.atan2(RIGHT[0],-RIGHT[1])+Math.asin(S);
  for(const [n,d] of [[WEST-.05,HALF+.45],[WEST-.05,-HALF-.45],[EAST+.05,HALF+.45],[EAST+.05,-HALF-.45]]){
    const p=on(n,d),g=foot(...p);
    pen.use('metal',0x8e9294,false).pole(p[0],g-.2,p[1],1.5,.025);
    for(let k=0;k<4;k++)pen.use('plastic',k&1?0x17181a:0xf0b90e,false).box(p[0],g+.55+k*.22,p[1],.34,.22,.05,face,true)
  }
  {const at=(n:number,u:number):Pt=>on(n,(.43+S/C*(n-MID)-u)/(C+S*S/C)),post=at(-2.5,14),base=foot(...post),y=base+4.95;
    pen.use('metal',0x9aa0a3).pole(post[0],base-.3,post[1],y-base-.1,.13,.11,8);
    pen.bar([post[0],y-.42,post[1]],v(at(3,14),y-.42),.07,.07,6);
    pen.use('plastic',0x1d4fa0).beam(v(at(-1.4,14),y),v(at(3,14),y),.08,1);
    for(const n of [-.8,2.4])for(const [r,k,o] of [[.42,0xc4202b,.06],[.33,0xf2f2ee,.075]]){
      pen.use('plastic',k,false).bar(v(at(n,14),y-.5),v(at(n,14+o),y-.5),r,r,20,true)}
    w.addPost(post[0],post[1],.15,base-1,y)}
  return [{line:[place(FROM,0),place(TO,0)],ys:[TOP,TOP],W:HALF},{line:[step(0),step(RUN)],ys:[TOP,bottom],W:SIDE}]
}
