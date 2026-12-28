import * as T from 'three';
import {Site,panel,curtain,lin,around,reach,type Ctx,type Model,type Pt,type V3} from './util';import {rect} from './roofs';import {inPoly,segDist} from '../core/geo';
/* Singapore Botanic Gardens, from visitors' photos of 2007 to 2025. Outlines are OpenStreetMap's, heights are read off the photos. */
/** Smooth paint: no grain, no rain streaks. */const PAINT='skin';
const WHITE=0xf2f2ec,TAU=Math.PI*2;
/** A colour brighter than white can be, for leaves and for letters that stand in shade. The leaf shader keeps red below green, so this gives lime at most, never gold. */
const bright=(r:number,g:number,b:number)=>new T.Color(r,g,b) as any as number;
const rnd=(k:number)=>Math.abs(Math.sin(k*12.9898)*43758.5453)%1;
/** The highest ground under a few points, so that a floor laid there is not broken through by it. */
const crest=(s:Site,p:Pt[])=>Math.max(...p.map(q=>{const w=s.out(q);return s.c.ground(w[0],w[1])}));
const ground=(s:Site,x:number,z:number)=>{const w=s.out([x,z]);return s.c.ground(w[0],w[1])};

/* ---- The Bandstand of 1930, eight-sided, on its planted mound. ---- */
export function bandstand(c:Ctx){const s=new Site(c,-4412.3,-2806.9,0,140),{all:A,near:N,far:F}=s,RISE=.9,B=s.y+RISE,Y=B+.95,TOP=Y+3.75,EAVE=Y+4.22;
  /** An eight-sided ring whose sides stand `r` from the middle, one side to the east. */
  const oct=(r:number):Pt[]=>Array.from({length:8},(_,i)=>{const a=(i-.5)*Math.PI/4,k=r/Math.cos(Math.PI/8);return[Math.cos(a)*k,Math.sin(a)*k]});
  const R0=7.3,R1=11.6,hill=(x:number,z:number)=>{const t=Math.max(0,Math.min(1,(Math.hypot(x,z)-R0)/(R1-R0)));return ground(s,x,z)+(RISE+.06)*(1-t*t*(3-2*t))-.06*t};
  A.surf(40,7,(u,v)=>{const r=v<.2?lin(3.2,R0,v/.2):lin(R0,R1,(v-.2)/.8),x=Math.cos(u*TAU)*r,z=Math.sin(u*TAU)*r;return[x,hill(x,z),z]},'turf',(_,v)=>v<.72?0x3d5025:0x46602f);
  c.world.addSurface(around(oct(R1),24).map(q=>s.out(q.p)),(x,z)=>{const p=s.loc([x,z]);return hill(p[0],p[1])});
  // White brick base, floor, and seven dark steps in the east between solid lattice sides.
  A.prism(oct(3.42),B-1.2,Y-.12,'stone',0xe9e8e0);A.prism(oct(3.56),Y-.14,Y,'plaster',WHITE);A.cap(oct(3.3),Y+.015,'timber',0x6d5a4b);s.floor(oct(3.56),Y+.015);
  const n=6,run=2.1/n,x0=3.5;for(let i=0;i<n;i++)A.box(run+.04,.16,1.4,'timber',0x3a2f2a,{x:x0+run*(i+.5),y:Y-.16-(Y-B)*(i+1)/(n+1)+.02,z:0});A.box(2.1,.5,1.3,'plaster',0x2a2522,{x:x0+1,y:B-.35,z:0});
  c.world.addStrip([s.out([3.2,0]),s.out([x0,0]),s.out([x0+2.1,0]),s.out([x0+2.6,0])],1.4,[Y,Y,B+.03,B+.03]);
  for(const e of[-1,1]){const z=e*.74,P=(t:number,h:number):V3=>[x0+2.25*t,lin(Y,B,t)+h,z];A.beam(P(0,.86),P(1,.86),.09,.1,'plaster',WHITE);A.beam(P(0,.03),P(1,.03),.07,.1,'plaster',WHITE);A.box(.11,1,.11,'plaster',WHITE,{x:x0+2.25,y:B,z});F.beam(P(0,.45),P(1,.45),.04,.4,'plaster',0xb9bcb0);
    for(let i=1;i<14;i++)N.beam(P(i/14,.05),P(i/14,.84),.035,.05,'plaster',WHITE);for(const h of[.25,.45,.65])N.beam(P(0,h),P(1,h),.03,.045,'plaster',WHITE);c.world.addWall(s.out([x0,z]),s.out([x0+2.25,z]),B-1,Y+1,false)}
  // Path up the mound.
  A.surf(1,8,(u,v)=>{const x=lin(x0+2.05,R1+.2,v),z=(u-.5)*1.7;return[x,Math.max(hill(x,z),ground(s,x,z))+.05,z]},'granite',0x8f877b);
  // Corner screens: slim posts in pairs with a square lattice between them, a rail between the screens, a pattern of laths under the eave.
  const p=oct(3.34);for(let i=0;i<8;i++){const a=p[i],b=p[(i+1)%8],L=Math.hypot(b[0]-a[0],b[1]-a[1]),ux=(b[0]-a[0])/L,uz=(b[1]-a[1])/L,ry=-Math.atan2(uz,ux),door=i===0,put=(M:Model,u:number,y:number,w:number,h:number,d:number)=>M.box(w,h,d,'plaster',WHITE,{x:a[0]+ux*u,y,z:a[1]+uz*u,ry});
    for(const u of[.1,.66,L-.66,L-.1]){put(A,u,Y,.095,TOP-Y,.095);put(N,u,TOP-.14,.15,.07,.15)}
    for(const e of[0,1]){const m=e?L-.38:.38;for(const d of[-.1,.1])put(N,m+d,Y+.05,.035,TOP-Y-.1,.03);for(let j=0;j<21;j++)for(const d of[-.19,0,.19])if((j+(d?1:0))%3)put(N,m+d,Y+.12+j*.172,.2,.04,.03);put(F,m,Y,.3,TOP-Y,.03);const w=s.out([a[0]+ux*m,a[1]+uz*m]);c.world.addPost(w[0],w[1],.3,Y-1,Y+4)}
    put(A,L/2,TOP-.02,L,.08,.13);put(A,L/2,EAVE-.1,L,.12,.13);for(const u of[.14,.3,.46,.62,.78,L-.78,L-.62,L-.46,L-.3,L-.14])put(N,u,TOP+.05,.04,.34,.04);for(const h of[.13,.25]){put(N,.46,TOP+h,.72,.035,.035);put(N,L-.46,TOP+h,.72,.035,.035)}put(N,L/2,TOP+.13,L-1.9,.045,.04);put(N,L/2,TOP+.26,L-1.9,.045,.04);put(F,L/2,TOP,L,.4,.03);
    if(door)continue;put(A,L/2,Y+.8,L-1.3,.08,.11);put(A,L/2,Y+.04,L-1.3,.07,.08);const k=Math.round((L-1.32)/.17);for(let j=1;j<k;j++)put(N,.66+(L-1.32)*j/k,Y+.1,.04,.72,.035);for(const h of[.25,.42,.6])put(N,L/2,Y+h,L-1.3,.04,.03);put(F,L/2,Y+.2,L-1.3,.42,.03);c.world.addWall(s.out(a),s.out(b),Y-2,Y+1,false)}
  // One steep roof of dark shingles, a wide flat soffit, a white fascia.
  const e=oct(4.18);A.prism(oct(4.1),EAVE,EAVE+.06,'plaster',WHITE);A.wall(e,EAVE-.03,EAVE+.24,'plaster',0xf6f6f1);A.wall(e,EAVE-.03,EAVE+.02,'plaster',WHITE,undefined,{top:oct(4.05)});
  const tip=EAVE+4.65,o=oct(4.3);for(let i=0;i<8;i++){const a=o[i],b=o[(i+1)%8],L=Math.hypot(b[0]-a[0],b[1]-a[1]),f=(v:number)=>1-v*.985,h=(v:number)=>EAVE+.23+(tip-EAVE-.23)*(v-.13*v*(1-v));A.surf(1,6,(u,v)=>[lin(a[0],b[0],u)*f(v),h(v),lin(a[1],b[1],u)*f(v)],panel,0x4b443a,{uv:(u,v)=>[(u-.5)*L*f(v),v*5.8],pane:[.19,.15,.22,0],flip:true});N.tube([0,.35,.7,1].map(v=>[a[0]*f(v),h(v)+.02,a[1]*f(v)] as V3),.06,'tile',0x4a433a,4,6)}
  A.wall(o,EAVE+.16,EAVE+.24,'tile',0x3e382f);A.lathe([[.1,0],[.13,.12],[.05,.24],[.07,.34],[.012,.95]],'metal',0x585d60,{y:tip-.1},6);N.bar([0,EAVE,0],[0,EAVE-.7,0],.015,'metal',0x333333,4);N.lathe([[.17,0],[.15,.1],[.05,.17]],'emissive',0xffd9a0,{y:EAVE-.85},8);s.glow(0,0,6,0xffd9a8,.8);
  {const g=around(oct(7.1),20).map(q=>q.p);F.wall(g,B-.3,B+.98,'turf',0x3a5322);F.cap(g,B+.98,'turf',0x4c6a2c)}
  // Two clipped hedges, the lower one down the slope, both open at the path, and a few clumps of yellow strap leaves before them.
  for(const[R,h,H,w]of[[6.7,1.02,42,1.02],[9,.68,58,1.3]])for(let i=0;i<H;i++){const a=(i+.5)/H*TAU,x=Math.cos(a)*R,z=Math.sin(a)*R;if(x>0&&Math.abs(z)<1.2)continue;s.tree('hedge' as 'shrub',x,z,{y:R<7?B-.02:hill(x,z)-.12,h:h+(R<7?0:.12),spread:w,heading:a+Math.PI,variant:i,tint:R<7?0xd9e2b4:0xb9c69a});if(R<7){const t=TAU/H/2,q=(d:number)=>s.out([Math.cos(a+d)*R,Math.sin(a+d)*R]);c.world.addWall(q(-t),q(t),B-1,B+1,false)}}
  for(let i=0;i<9;i++){const a=.5+i*TAU/9+.25*rnd(i),r=10.1;for(let k=0;k<3;k++){const x=Math.cos(a+k*.07)*(r+.3*(k&1)),z=Math.sin(a+k*.07)*(r+.3*(k&1));s.tree('fern',x,z,{y:hill(x,z),h:.6+.3*rnd(i+k),spread:.8,tint:bright(2.1,1.45,.5)})}}
  // The yellow rain trees that stand round it.
  for(const[x,z,h]of[[12,-14.5,12.5],[20,-7,13.5],[17.5,10,13],[6,18,12],[-9,17.5,11.5],[-7,-19,12.5],[24,17,13]])s.tree('raintree',x,z,{h,spread:.85,tint:bright(2.7,2.3,.1)});
  s.done()}

/* ---- The Swan Lake Gazebo, Victorian cast iron, moved here from Grange Road in 1969. ---- */
export function gazebo(c:Ctx){const s=new Site(c,-4392.45,-2467.1,.672,110),{all:A,near:N,far:F}=s,W=5.1,D=6.9,IRON=0xabafae,HW=W/2,HD=D/2,Y=crest(s,[[0,0],[HW,0],[HW,-HD],[HW,HD],[0,HD],[0,-HD],[-HW,HD],[-HW,-HD]])+.06,CAP=Y+2.72,E=Y+3.55;
  A.prism(rect(0,0,W+.5,D+.5),Y-2,Y,'concrete',0x97948d);s.floor(rect(0,0,W+.5,D+.5),Y);
  // Steps up from the lakeside path on the north-west.
  {const g=ground(s,-HW-2.2,0),n=Math.max(2,Math.ceil((Y-g)/.16));for(let i=0;i<n;i++)A.box(.38,.6,1.7,'concrete',i&1?0x8b8881:0x97948d,{x:-HW-.25-.36*(i+.5),y:Y-(Y-g)*(i+1)/(n+1)-.6,z:0});c.world.addStrip([s.out([-HW,0]),s.out([-HW-.25,0]),s.out([-HW-.25-.36*n,0]),s.out([-HW-.8-.36*n,0])],1.7,[Y,Y,g+.05,g+.02])}
  /** Both ends of every bay, going round. `open` where a path comes in. */
  const bays:{a:Pt;b:Pt;open:boolean}[]=[],cs:Pt[]=[];for(const[p,q,o]of[[[HW,HD],[HW,-HD],1],[[HW,-HD],[-HW,-HD],1],[[-HW,-HD],[-HW,HD],1],[[-HW,HD],[HW,HD],0]] as [Pt,Pt,number][])for(let i=0;i<3;i++){const at=(t:number):Pt=>[lin(p[0],q[0],t),lin(p[1],q[1],t)];bays.push({a:at(i/3),b:at((i+1)/3),open:!!o&&i===1});cs.push(at(i/3))}
  for(const[x,z]of cs){N.lathe([[.13,0],[.13,.08],[.095,.13],[.1,.42],[.12,.46],[.075,.52],[.075,.6],[.052,.66],[.047,2.1],[.085,2.13],[.085,2.17],[.055,2.2],[.06,2.32],[.1,2.35],[.075,2.4],[.12,2.52],[.105,2.56],[.145,2.63],[.145,2.72]],'plaster',IRON,{x,y:Y,z},8);A.box(.1,E-CAP,.1,'plaster',IRON,{x,y:CAP,z});F.box(.14,2.72,.14,'plaster',IRON,{x,y:Y,z});s.post(x,z,.15,4)}
  for(const{a,b,open}of bays){const L=Math.hypot(b[0]-a[0],b[1]-a[1]),ux=(b[0]-a[0])/L,uz=(b[1]-a[1])/L,ry=-Math.atan2(uz,ux),P=(u:number,y:number):V3=>[a[0]+ux*u,y,a[1]+uz*u],ring=(u:number,y:number,r:number,t=.018,k=9)=>N.add(new T.TorusGeometry(r,t,4,k),'plaster',IRON,{x:a[0]+ux*u,y,z:a[1]+uz*u,ry});
    // A deep pointed arch, and everything between it and the beam filled with small cast flowers.
    const H=E-CAP,rise=(t:number)=>CAP+.02+(H-.15)*Math.pow(Math.min(1,Math.min(t,1-t)*2),.55),arch=[0,.04,.12,.24,.38,.5].map(t=>P(L*t+(t?0:.05),rise(t))),back=[.5,.62,.76,.88,.96,1].map(t=>P(L*t-(t===1?.05:0),rise(t)));for(const h of[arch,back])for(const o of[0,.05])N.tube(h.map(p=>[p[0],p[1]+o,p[2]] as V3),o?.012:.026,'plaster',IRON,4,8);N.beam(P(0,E-.04),P(L,E-.04),.07,.07,'plaster',IRON);F.beam(P(0,E-.16),P(L,E-.16),.05,.3,'plaster',0xb4b4aa);
    for(let k=0,v=E-.135;v>CAP+.1;v-=.118,k++)for(let u=.115+(k&1)*.068;u<L-.1;u+=.136){if(v-.05<rise(u/L)+.03)continue;const p=P(u,v);N.add(new T.RingGeometry(.043,.064,8,1),'fabric',IRON,{...at(p),ry});N.add(new T.CircleGeometry(.02,5),'fabric',IRON,{...at(p),ry});for(let q=0;q<3;q++){const g=q*Math.PI/3+(k&1)*.5,d=(e:number):V3=>P(u+Math.cos(g)*.05*e,v+Math.sin(g)*.05*e),m:Pt=[-Math.sin(g)*.008,Math.cos(g)*.008],A0=d(-1),B0=d(1);N.quad([A0[0]-ux*m[0],A0[1]-m[1],A0[2]-uz*m[0]],[B0[0]-ux*m[0],B0[1]-m[1],B0[2]-uz*m[0]],[B0[0]+ux*m[0],B0[1]+m[1],B0[2]+uz*m[0]],[A0[0]+ux*m[0],A0[1]+m[1],A0[2]+uz*m[0]],'fabric',IRON)}}
    if(open)continue;for(const[y,h]of[[.76,.06],[.6,.03],[.1,.05]])A.beam(P(.08,Y+y),P(L-.08,Y+y),.05,h,'plaster',IRON);const n=Math.round(L/.13);for(let i=1;i<n;i++){N.box(.026,.5,.026,'plaster',IRON,{...at(P(L*i/n,Y+.12)),ry});if(i&1)ring(L*i/n,Y+.68,.055,.012,6)}c.world.addWall(s.out(a),s.out(b),Y-1,Y+1,false)}
  // Benches where the map has them, boxed in: the game puts plain ones on the ground there, half under this floor, and these hide them.
  for(const[x,z,h]of[[1.72,2.12,-Math.PI/2],[-1.72,2.26,-Math.PI/2],[1.86,-2.24,0],[-1.8,-2.02,Math.PI]]){const k=Math.cos(h),q=Math.sin(h),G=(u:number,v:number)=>({x:x+u*k+v*q,z:z-u*q+v*k,ry:h});N.box(.5,.41,1.74,'timber',0x4b443d,{...G(.02,0),y:Y});for(let i=0;i<4;i++)N.box(.11,.03,1.84,'timber',0x7a7064,{...G(-.2+i*.13,0),y:Y+.42});N.box(.1,.9,1.74,'timber',0x4b443d,{...G(.29,0),y:Y});for(let i=0;i<3;i++)N.box(.03,.1,1.84,'timber',0x7a7064,{...G(.225,0),y:Y+.5+i*.14})}
  // Flat boarded ceiling, deep flared fascia, low hipped shingle roof, iron cresting on the ridge.
  A.prism(rect(0,0,W+.3,D+.3),E,E+.06,PAINT,0xecebe0);A.wall(rect(0,0,W+.34,D+.34),E-.02,E+.3,PAINT,0xb4b7b5,undefined,{top:rect(0,0,W+.62,D+.62)});A.wall(rect(0,0,W+.62,D+.62),E+.3,E+.36,'plaster',IRON,undefined,{top:rect(0,0,W+.86,D+.86)});A.wall(rect(0,0,W+.86,D+.86),E+.36,E+.43,'plaster',IRON);A.cap(rect(0,0,W+.86,D+.86),E+.42,'plaster',0xaeada5);
  const r0=rect(0,0,W+.1,D+.1),r1=rect(0,0,.14,3.5),R=E+1.12;for(let i=0;i<4;i++){const a=r0[i],b=r0[(i+1)%4],p=r1[i],q=r1[(i+1)%4],L=Math.hypot(b[0]-a[0],b[1]-a[1]),M=Math.hypot(q[0]-p[0],q[1]-p[1]);A.surf(1,1,(u,v)=>[lin(lin(a[0],b[0],u),lin(p[0],q[0],u),v),lin(E+.42,R,v),lin(lin(a[1],b[1],u),lin(p[1],q[1],u),v)],panel,0x5e4a47,{flat:true,flip:true,uv:(u,v)=>[(u-.5)*lin(L,M,v),v*2.6],pane:[.42,.22,.24,0]});N.beam([a[0],E+.45,a[1]],[p[0],R+.02,p[1]],.12,.06,'tile',0x7b6252)}
  for(const y of[.04,.34])A.beam([0,R+y,-1.72],[0,R+y,1.72],.035,.035,'plaster',IRON);for(let i=0;i<=8;i++){const z=-1.72+i*.43;N.box(.025,.34,.025,'plaster',IRON,{y:R,z});if(i<8){N.add(new T.TorusGeometry(.12,.014,4,9),'plaster',IRON,{y:R+.19,z:z+.215,ry:Math.PI/2});for(let k=0;k<3;k++){const t=k*Math.PI/3,g=Math.cos(t)*.11,h=Math.sin(t)*.11;N.beam([0,R+.19-h,z+.215-g],[0,R+.19+h,z+.215+g],.01,.014,'plaster',IRON)}}}for(const z of[-1.76,1.76])A.lathe([[.045,0],[.045,.4],[.07,.45],[.02,.52],[.045,.6],[.006,.85]],'plaster',IRON,{y:R-.05,z},6);
  for(const[x,z]of rect(0,0,W+.7,D+.7)){const k=Math.hypot(x,z),ux=x/k,uz=z/k;for(const[o,y,q]of[[0,.08,.09],[.1,.17,.065],[-.1,.04,.07]])N.add(new T.TorusGeometry(q,.03,4,8),'plaster',IRON,{x:x+ux*o,y:E+.43+y,z:z+uz*o,ry:-Math.atan2(uz,ux)});A.lathe([[.05,0],[.04,.16],[.005,.36]],'plaster',IRON,{x,y:E+.42,z},5)}
  s.glow(0,0,5,0xffd9a8,.7);
  // The bed round it is banked up to the floor, and shrubs stand shoulder to shoulder on it, clear of the paths.
  const lane=(x:number,z:number)=>Math.abs(z)<1.2||z<0&&Math.abs(x)<1.2,HX=(W+.5)/2,HZ=(D+.5)/2,OUT=2.8,bank=(x:number,z:number)=>{const t=Math.min(1,Math.hypot(Math.max(0,Math.abs(x)-HX),Math.max(0,Math.abs(z)-HZ))/OUT),g=ground(s,x,z);return Math.max(g-.05,lin(Y-.1,g,t*t*(3-2*t))-.05*t)},edge=around(rect(0,0,HX*2,HZ*2),72);
  A.surf(72,5,(u,v)=>{const q=edge[Math.round(u*72)%72].p,k=Math.hypot(q[0],q[1]),x=q[0]*(1+v*OUT/k),z=q[1]*(1+v*OUT/k);return[x,bank(x,z),z]},'turf',0x3f3a26,{flip:true,keep:(u,v)=>{const q=edge[Math.floor(u*72)%72].p,k=Math.hypot(q[0],q[1])+v*OUT,l=Math.hypot(q[0],q[1]);return!lane(q[0]*k/l,q[1]*k/l)}});
  for(let i=0,n=0;n<175&&i<900;i++){const a=i*2.39996,r=1+1.05*rnd(i+3),x=Math.cos(a)*(HX+.45)*r*1.1,z=Math.sin(a)*(HZ+.45)*r*1.1;if(Math.abs(x)<HX+.35&&Math.abs(z)<HZ+.35||Math.abs(z)<1.45||z<0&&Math.abs(x)<1.45||x<-5.6||z<-6.9||Math.abs(x)>6||z>7)continue;n++;s.tree(n%16===0?'bougainvillea':n%9===0?'bracken' as 'fern':'shrub',x,z,{y:bank(x,z)-.03,h:.75+.55*rnd(i),spread:1.05,variant:n%5===0?2:n%2,tint:n%16?n%3?bright(1.1,1.25,.65):bright(1.25,1.35,.7):undefined})}
  s.done()}
const at=(p:V3)=>({x:p[0],y:p[1],z:p[2]});

/* ---- Bronze swans taking off from a piece of driftwood in Swan Lake. ---- */
const LAKE=12.9;
/* Everything here is drawn over the photo of 2018, taken from the east bank: across and down in its pixels, then metres away from the bank. */
type Px=[number,number,number];const PX=.0037,px=(p:Px):T.Vector3=>new T.Vector3(p[2],LAKE+(1335-p[1])*PX,(p[0]-990)*PX);
const along=(p:number[][],t:number):number[]=>{const n=p.length-1,i=Math.min(n-1,Math.floor(t*n)),f=t*n-i,g=(j:number,k:number)=>j<0?2*p[0][k]-p[1][k]:j>n?2*p[n][k]-p[n-1][k]:p[j][k];return p[0].map((_,k)=>{const a=g(i-1,k),b=g(i,k),c=g(i+1,k),d=g(i+2,k);return b+.5*f*(c-a+f*(2*a-5*b+4*c-d+f*(3*(b-c)+d-a)))})};
const grey=(k:number)=>new T.Color(.52*k,.56*k,.56*k).getHex();
/** A wing between its leading and its trailing edge, covered on both sides with four rows of feathers that lie over one another like shingles. */
function wing(M:Model,lead:Px[],trail:Px[],fine:boolean,dim=1){const S=(s:number,c:number)=>px(along(lead,s) as Px).lerp(px(along(trail,s) as Px),c),N=(s:number,c:number)=>{const e=.02,q=Math.min(.97,Math.max(.03,s));return S(q+e,c).sub(S(q-e,c)).cross(S(q,1).sub(S(q,0))).normalize()};
  const Q=(s:number,c:number,h:number)=>{const q=Math.max(0,Math.min(1,s));return S(q,c).addScaledVector(N(q,.5),h+.13*Math.sin(Math.min(1,c)*Math.PI)*S(q,0).distanceTo(S(q,1))).toArray() as V3};
  if(!fine){for(const f of[true,false])M.surf(4,1,(u,v)=>Q(u,v,0),'rock',grey(.95*dim),{flip:f});return}
  const rows:Px[]=[[13,.3,1.06],[12,.16,.7],[11,.05,.44],[9,-.03,.22]];rows.forEach(([n,c0,c1],k)=>{for(let i=0;i<n;i++)for(const e of[1,-1]){const s=(i+.5)/n,w=.56/n,c=c1*(1+.07*(rnd(i*3+k)-.5)),h=(ds:number,q:number)=>e*(.008+k*.011+.022*q+(ds>0?.016:0)),
    m=lin(c0,c,.5),W=(d:number,q:number,j:number)=>Q(s+d*w,q,h(d,j)),a=W(-1,c0,0),b=W(1,c0,0),f=W(1.03,m,.5),g=W(-1.03,m,.5),p=W(.9,c-.055,1),q=W(0,c,1),o=W(-.9,c-.055,1),k0=(.84+.1*k)*(.86+.28*rnd(i*5+k*11+e)),T3=(x:V3,y:V3,z:V3,v:number)=>e>0?M.tri(x,y,z,'rock',grey(v*dim)):M.tri(x,z,y,'rock',grey(v*dim));
    // The half that lies under the next row is in its shade, so each row ends in a dark line.
    if(e>0||k<3){T3(a,b,f,k0*.7);T3(a,f,g,k0*.7);T3(g,f,p,k0);T3(g,p,o,k0);T3(o,p,q,k0*1.1)}}})}
/** Beak, head, neck, body and tail of one swan as a single skin along `line`: a point of the photo, metres from the bank, and a thickness in pixels.
    The first two points are the beak's tip and the head. The beak stays thin, the head is a round bulge, and the neck behind it is slim. */
function swan(M:Model,line:[number,number,number,number][],fine:boolean){const X=new T.Vector3(1,0,0),mix=(a:number,b:number,t:number,r:number)=>[0,1,2].map(k=>lin(line[a][k],line[b][k],t)).concat(r),[p0,p1,p2,p3,...rest]=line,full=[[...p0.slice(0,3),5],mix(0,1,.45,9),mix(0,1,.62,14),[p1[0],p1[1]-3,p1[2],29],mix(1,2,.3,25),mix(1,2,.62,17),[...p2.slice(0,3),19],mix(2,3,.5,22),[...p3.slice(0,3),Math.min(30,p3[3])],...rest],l=fine?full:line as number[][],nv=fine?44:7,nu=fine?10:5,
  dot=(t:number)=>{const q=along(l,t);return{c:px(q as any),r:Math.max(3,q[3])*PX}},tone=(u:number,v:number)=>{const i=Math.round(u*nu)%nu,j=Math.round(v*nv);return v<.09?.55:v<.5?.95+.12*rnd(i*5+j*13):.86+.3*rnd(i*5+j*13)};
  M.surf(nu,nv,(u,v)=>{const{c,r}=dot(v),d=dot(Math.min(1,v+.012)).c.sub(dot(Math.max(0,v-.012)).c).normalize(),up=X.clone().cross(d).normalize(),a=u*TAU,i=Math.round(u*nu)%nu,j=Math.round(v*nv),k=fine&&v>.5&&j<nv-1?1+.07*((i+j)%2-.5):1;return c.addScaledVector(X,Math.cos(a)*r*k*.92).addScaledVector(up,Math.sin(a)*r*k).toArray() as V3},'rock',(u,v)=>grey(tone(u,v)));
  // Eyes, dark on both sides of the head.
  if(fine){const h=px(line[1] as any);for(const e of[-1,1])M.add(new T.SphereGeometry(.018,5,3),'rock',grey(.25),{x:h.x+e*.088,y:h.y+.035,z:h.z-.03})}}
export function swans(c:Ctx){const s=new Site(c,-4452.2,-2524.8,2.88,130,LAKE);
  const flock=(M:Model,fine:boolean)=>{
    // Top: both wings up and wide.
    swan(M,[[198,285,.1,4],[290,322,.1,30],[360,378,.1,29],[450,440,.1,33],[545,492,.1,46],[660,555,.1,74],[765,612,.1,82],[850,650,.1,48],[925,652,.1,8]],fine);
    wing(M,[[680,500,0],[705,350,-.35],[850,200,-.65],[955,30,-.95]],[[880,610,0],[955,430,-.45],[1020,280,-.7],[1045,60,-.95]],fine);
    wing(M,[[655,520,.2],[590,380,.6],[640,250,.9],[715,95,1.25]],[[800,580,.2],[850,400,.6],[880,280,.9],[850,165,1.25]],fine,.72);
    // Second: wings arched and drooping, one aft, one ahead on the far side.
    swan(M,[[475,498,-.3,4],[540,540,-.3,30],[600,598,-.3,30],[685,658,-.3,34],[765,715,-.3,48],[840,770,-.3,76],[920,815,-.3,78],[1000,848,-.3,46],[1090,845,-.3,8]],fine);
    wing(M,[[815,700,-.4],[925,638,-.75],[1060,690,-1],[1235,797,-1.1]],[[900,770,-.3],[1000,745,-.5],[1100,800,-.75],[1215,802,-1.05]],fine);
    wing(M,[[780,730,.0],[630,648,.6],[520,705,1],[380,748,1.3]],[[790,790,.0],[680,775,.4],[540,785,.8],[395,765,1.3]],fine);
    // Third, close in front, its wing half folded.
    swan(M,[[435,692,-.6,4],[520,716,-.6,30],[600,762,-.6,30],[700,812,-.6,35],[795,865,-.6,48],[885,920,-.6,72],[985,970,-.6,70],[1080,1000,-.6,40],[1160,1008,-.6,8]],fine);
    wing(M,[[850,880,-.82],[885,832,-.9],[985,842,-.95],[1072,905,-.9]],[[870,915,-.9],[920,948,-1.05],[1000,962,-1.05],[1060,966,-.95]],fine);
    // Fourth, on the left, one long wing held out over the water.
    swan(M,[[140,768,.2,4],[225,786,.2,30],[310,815,.2,29],[400,842,.2,34],[500,866,.2,46],[610,890,.2,64],[720,915,.2,66],[800,935,.2,40],[870,955,.2,8]],fine);
    wing(M,[[805,925,.0],[650,846,-.2],[450,848,-.6],[300,880,-.95],[122,970,-1.2]],[[760,975,-.1],[610,972,-.4],[430,962,-.75],[285,966,-1.05],[128,990,-1.2]],fine);
    // Lowest, skimming the water.
    swan(M,[[33,1104,-.3,4],[118,1122,-.3,30],[200,1145,-.3,28],[300,1166,-.3,32],[390,1188,-.3,45],[490,1216,-.3,68],[595,1238,-.3,72],[700,1265,-.3,40],[800,1292,-.3,12]],fine);
    wing(M,[[420,1125,-.35],[465,1056,-.4],[545,1070,-.45],[665,1200,-.45]],[[395,1208,-.75],[480,1222,-.9],[570,1222,-.85],[672,1232,-.6]],fine);
    wing(M,[[460,1120,-.2],[430,1062,.15],[380,1078,.5],[315,1062,.8]],[[540,1150,-.2],[480,1110,.15],[400,1108,.5],[330,1082,.8]],fine)};
  flock(s.near,true);flock(s.far,false);
  // Driftwood: a low grey mass, torn along its grain, reaching forward at the top and running out into the water behind. Each entry: across, top, underside, half width.
  const LOG=[[560,1012,1034,10],[620,985,1070,75],[700,955,1130,140],[780,938,1270,200],[850,936,1400,245],[950,968,1400,275],[1050,1040,1400,280],[1150,1090,1400,265],[1260,1128,1400,225],[1350,1205,1400,160],[1440,1290,1400,50]],
    grain=(a:number,v:number)=>{const r1=1-Math.abs(Math.sin(a*2.5+v*8+.9*Math.sin(v*9+a))),r2=1-Math.abs(Math.sin(a*6.5-v*14+Math.sin(a*3+v*11)*1.1)),r3=1-Math.abs(Math.sin(a*13+v*31));const r4=1-Math.abs(Math.sin(a*21-v*19+Math.sin(a*9+v*23)));return .42*r1*r1+.27*r2+.17*r3+.14*r4*r4},
    log=(M:Model,nu:number,nv:number)=>M.surf(nu,nv,(u,v)=>{const[x,top,low,w]=along(LOG,v),a=u*TAU,g=grain(Math.round(u*nu)%nu/nu*TAU,v),k=.72+.62*g+(nu>12?.17*(rnd(Math.round(u*nu)%nu*7+Math.round(v*nv)*13)-.5):0);return px([x+55*(g-.4)*Math.cos(a*2+v*8),(top+low)/2-Math.sin(a)*(low-top)/2*k,Math.cos(a)*w*PX*k-.1]).toArray() as V3},'rock',(u,v)=>{const g=grain(Math.round(u*nu)%nu/nu*TAU,v),k=.35+1.9*g*g+.35*v*v+.25*(rnd(Math.round(u*nu)%nu*3+Math.round(v*nv)*17)-.5);return new T.Color(.42*k,.43*k,.415*k).getHex()},{flat:nu<12});
  log(s.near,84,46);log(s.far,9,7);
  s.near.tube([[1335,1290,-.3],[1390,1235,-.35],[1432,1208,-.3]].map(q=>px(q as Px).toArray() as V3),.045,'rock',0x8d8f8a,5,4);
  s.done()}

/* ---- Shaw Foundation Symphony Stage: a scallop shell that opens south over an island in the pool. ---- */
const POOL=6.3;
/** An arched footbridge with white rails, its ends given in the site's own frame. Its first bay lies on the stage and has no rail. */
function footbridge(s:Site,a:Pt,b:Pt,ya:number,yb:number,rise:number,w:number){const{all:A,near:N}=s,L=Math.hypot(b[0]-a[0],b[1]-a[1]),n=Math.max(4,Math.round(L/1.25)),ux=(b[0]-a[0])/L,uz=(b[1]-a[1])/L,y=(t:number)=>lin(ya,yb,t)+rise*Math.sin(t*Math.PI),P=(t:number,o:number,h:number):V3=>[lin(a[0],b[0],t)-uz*o,y(t)+h,lin(a[1],b[1],t)+ux*o],ts=Array.from({length:n+1},(_,i)=>i/n);
  for(let i=0;i<n;i++){const p=ts[i],q=ts[i+1];A.beam(P(p,0,-.13),P(q,0,-.13),w,.26,'concrete',0xcfcabd);if(i)for(const e of[-1,1]){const o=e*(w/2-.06);A.beam(P(p,o,1.02),P(q,o,1.02),.07,.06,'plaster',0xe9eae5);for(const h of[.2,.4,.6,.8])N.bar(P(p,o,h),P(q,o,h),.014,'plaster',0xe1e2dd,4);s.c.world.addWall(s.out([P(p,o,0)[0],P(p,o,0)[2]]),s.out([P(q,o,0)[0],P(q,o,0)[2]]),Math.min(y(p),y(q))-.8,Math.max(y(p),y(q))+1.1,false)}}
  for(const t of ts.slice(1))for(const e of[-1,1])N.beam(P(t,e*(w/2-.06),0),P(t,e*(w/2-.02),1.02),.045,.06,'plaster',0xe9eae5);s.c.world.addStrip(ts.map(t=>s.out([P(t,0,0)[0],P(t,0,0)[2]])),w-.2,ts.map(y))}
export function stage(c:Ctx){const s=new Site(c,-4558.4,-3181,173*Math.PI/180,140,POOL),{all:A,near:N}=s,isle=s.poly('w173623373');
  // Floor: the island's outline, rounded, with room for planting outside it. `f` runs forward, out of the shell.
  const MID:Pt=[0,-2.6],K=40,raw=Array.from({length:K},(_,i)=>reach(MID,i/K*TAU,isle)),ring=(d:number):Pt[]=>raw.map((_,i)=>{let r=0;for(let j=-3;j<=3;j++)r+=raw[(i+j+K)%K]/7;const a=i/K*TAU;return[MID[0]+Math.cos(a)*(r-d),MID[1]+Math.sin(a)*(r-d)]}),deck=ring(1.25);
  const Y=Math.max(POOL+1.25,crest(s,[...deck,...ring(3),...ring(5),...ring(7),...ring(9),MID])+.07);
  A.prism(deck,Y-.26,Y,'plaster',0xbdb6a8);A.cap(ring(1.5),Y+.012,'timber',0x4b4643);A.wall(ring(1.7),POOL-.3,Y-.2,'rock',0x4a4438);s.floor(deck,Y+.012);c.world.addPoly(ring(1.7).map(s.out),POOL-1,Y-.1,false);
  /* The shell, fitted to two photos at once (front 2023, side 2019): its edge from the middle of the front (0) to a tip (1), as metres sideways, up from the floor and
     forward of the stem. It reaches out almost level, turns square corners, and droops along the sides to low tips level with the stage's back. */
  const EDGE:Pt3[]=[[0,8.9,12.8],[4.26,8.3,12.57],[6.9,7.55,12.04],[8.8,6.9,11.2],[10.4,6.2,9.9],[11.7,5.4,8.3],[12.5,4.35,5.8],[12.9,3.2,1.4]],rim=(t:number):V3=>{const n=EDGE.length-1,i=Math.min(n-1,Math.floor(t*n)),f=t*n-i;return[0,1,2].map(k=>{const g=(j:number)=>j<0?(k?EDGE[1][k]:-EDGE[1][0]):EDGE[Math.min(n,j)][k],a=g(i-1),b=g(i),c=g(i+1),d=g(i+2);return b+.5*f*(c-a+f*(2*a-5*b+4*c-d+f*(3*(b-c)+d-a)))}) as V3};
  const P=(u:number,q:number,o=0):V3=>{const a=Math.abs(u),v=q*(1-.17*Math.pow(Math.max(0,a-.74)/.26,2.6)),R=rim(a),h=Math.pow(1-Math.cos(v*Math.PI/2),1.12),y=R[1]*Math.sin(v*Math.PI/2)+(.5+3.6*Math.pow(a,2.2))*Math.sin(Math.PI*Math.pow(v,1.12));return[Math.sign(u)*(lin((3+o*.4)*a,R[0],h)+o*.15*v),Y+y+o*.42*Math.min(1,v*2.2),lin(o*.6,-R[2]-o*.1,h)]};
  const FOLD=.95;for(const[M,n,k]of[[N,48,7],[s.far,18,4]] as [Model,number,number][])M.surf(n,k,(u,v)=>P(u*2-1,v*FOLD),PAINT,0xe0e9e3,{flip:true});for(const[M,n]of[[N,48],[s.far,18]] as [Model,number][])M.surf(n,1,(u,v)=>P(u*2-1,lin(FOLD,1,v)),PAINT,bright(1.35,1.62,1.68),{flip:true});
  for(const[M,n,k]of[[N,48,6],[s.far,18,3]] as [Model,number,number][])M.surf(n,k,(u,v)=>P(u*2-1,v,1),panel,0x7d8184,{uv:(u,v)=>[(u*2-1)*24*Math.max(.25,v),v*15],pane:[.62,40,.1,0]});
  for(const[M,n]of[[N,48],[s.far,18]] as [Model,number][])M.surf(n,1,(u,v)=>{const p=P(u*2-1,1),q=P(u*2-1,1,1);return[lin(p[0],q[0],v),lin(p[1]-.05,q[1]+.05,v),lin(p[2],q[2],v)]},'plaster',0x3f4348,{flip:true});
  // Under each arch the shell carries on down to the floor as a cream wall, curving back.
  for(const e of[-1,1])N.surf(8,3,(u,b)=>{const p=P(1,u*.8,.9);return[e*p[0],lin(Y,p[1],b),lin(.75,p[2],b*b*b)]},PAINT,0xdfe2d8,{flip:e>0});
  for(const e of[-1,1])A.surf(1,9,(u,v)=>{const p=P(e,v),q=P(e,v,1);return[lin(p[0],q[0],u),lin(p[1],q[1],u),lin(p[2],q[2],u)]},PAINT,0xf4f3ea,{flip:e>0});
  // Ribs, and three bows of stage lamps hung below them.
  const inw=(p:V3,d:number):V3=>{const x=-p[0],y=Y+1.5-p[1],z=-5-p[2],l=Math.hypot(x,y,z)||1;return[p[0]+x/l*d,p[1]+y/l*d,p[2]+z/l*d]};
  for(const[u,v1]of[[0,.88],[.43,.9],[-.43,.9],[.76,.88],[-.76,.88],[.93,.86],[-.93,.86]]){for(let i=0;i<10;i++)N.beam(inw(P(u,v1*i/10),.07),inw(P(u,v1*(i+1)/10),.07),.19,.17,'plaster',0x8f9492);if(Math.abs(u)<.9)for(let i=0;i<3;i++)s.far.beam(inw(P(u,v1*i/3),.14),inw(P(u,v1*(i+1)/3),.14),.17,.2,'plaster',0x8f9492)}
  for(const[v,n]of[[.46,6],[.57,8],[.68,8],[.79,10]]){N.tube(Array.from({length:13},(_,i)=>inw(P(-.93+i*1.86/12,v),.65)),.035,'plaster',0x8b8e8c,4,24);for(let i=0;i<n;i++){const u=-.86+1.72*(i+.5)/n,p=inw(P(u,v),.65);N.cyl(.17,.11,.38,'plastic',0x17181a,{x:p[0],y:p[1]-.42,z:p[2],rx:.5},6);N.bar(p,[p[0],p[1]-.2,p[2]],.015,'plastic',0x17181a,3);if(i%3===0)N.bar(p,P(u,v),.014,'plaster',0x8b8e8c,3)}}
  // Two horn-shaped walls stand under the arches at the sides and carry the lettering.
  const edge=Array.from({length:41},(_,i)=>P(1,i/40)),arch=(x:number)=>{for(let i=1;i<edge.length;i++)if(edge[i][0]>=x){const a=edge[i-1],b=edge[i],t=(x-a[0])/(b[0]-a[0]||1);return[lin(a[1],b[1],t),lin(a[2],b[2],t)]}return[edge[40][1],edge[40][2]]};
  const horn=(e:number,a:number,b:number,d:number):V3=>{const x1=lin(7.2,10.7,a),x=lin(lin(5,9.3,a),x1,Math.pow(b,2.4)),[ty,tz]=arch(x1);return[e*x,lin(Y,ty-.02,b),lin(-.1,tz+.12,b)+d]};
  for(const e of[-1,1]){const f=(a:number,b:number,d:number)=>horn(e,a,b,d);A.surf(4,7,(a,b)=>f(a,b,0),PAINT,bright(1.12,1.27,1.3),{flip:e>0});A.surf(4,7,(a,b)=>f(a,b,.42),PAINT,0xf1f0e6,{flip:e<0});for(const a of[0,1])A.surf(1,7,(u,b)=>f(a,b,u*.42),PAINT,0xf0f6f2,{flip:(e>0)===(a===1)});N.box(3.7,.1,.08,'plaster',0xb9b8b0,{x:e*7.1,y:Y+.2,z:-.17});c.world.addWall(s.out([e*4.9,-.1]),s.out([e*9.1,-.1]),Y-2,Y+4)}
  // Lettering: as far out as the wall bulges behind it.
  const face=(x:number,y:number,w:number)=>{let z=0;for(let i=0;i<=16;i++)for(let j=0;j<=24;j++){const q=horn(1,i/16,j/24,0);if(Math.abs(q[0]-x)<w/2&&Math.abs(q[1]-Y-y)<.3)z=Math.min(z,q[2])}return z-.03};
  for(const[t,y,q,w]of[['\u90b5\u6c0f\u57fa\u91d1\u97f3\u4e50\u53f0',3.72,.32,2.2],['SHAW',3.22,.42,1.3],['FOUNDATION',2.79,.42,2.9],['SYMPHONY',2.36,.42,2.4],['STAGE',1.93,.42,1.4]] as [string,number,number,number][])for(const d of[0,.05])s.text(t,{x:7.7,y:Y+y,z:face(7.7,y,w)-.05+d,h:0,size:q,maxW:3.2,color:d?0x55585a:0x8d908f,font:'serif',glow:.1});
  for(const[t,x,y,w]of[['NATIONAL',-7.35,1.98,1.5],['PARKS',-7.55,1.7,1]] as [string,number,number,number][])for(const d of[0,.05])s.text(t,{x,y:Y+y,z:face(-x,y,w)-.05+d,h:0,size:.27,color:d?0x55585a:0x8d908f,font:'bold',glow:.1});
  // The leaf of National Parks above its name.
  {const L=(k:number)=>Array.from({length:11},(_,i):V3=>{const f=i/10,b=Math.sin(f*Math.PI),x=-6.75-1.2*f+k*b*.4,y=3.85-1.5*f-k*b*.32;return[x,Y+y,face(-x,y,.6)-.03]});for(const k of[1,-.8])N.tube(L(k),.04,'plaster',0x6f7574,4,12);N.tube(L(.12).slice(2),.035,'plaster',0x6f7574,4,9)}
  // Behind: the changing rooms, a drum under a petal of their own.
  const el=(rx:number,rz:number,z:number,n=20):Pt[]=>Array.from({length:n},(_,i)=>[Math.cos(i/n*TAU)*rx,z+Math.sin(i/n*TAU)*rz]),drum=el(3.9,3.7,5.8);A.prism(drum,Y-.2,Y+3.1,PAINT,0xebe5d2);s.solid(drum,Y-2,Y+3.3);c.world.addWall(s.out([-8.3,.3]),s.out([8.3,.3]),Y-2,Y+8);
  const petal=(o:number)=>(u:number,v:number):V3=>{const a=u*TAU,q=1-v;return[Math.cos(a)*6.9*q,Y+3.05+.6*Math.max(0,Math.sin(a))*q+(1.05+o*.12)*(1-q*q)+o*.26,5.7+Math.sin(a)*5.7*q]};A.surf(20,3,petal(1),panel,0x7d8184,{flip:true,uv:(u,v)=>[u*36*(1-v),v*6],pane:[.62,40,.1,0]});A.surf(20,2,petal(0),PAINT,0xf1f1e8,{});A.surf(20,1,(u,v)=>{const a=petal(0)(u,0),b=petal(1)(u,0);return[a[0],lin(a[1],b[1],v),a[2]]},'plaster',0x4a4e52,{flip:true});
  // Bridges: a short one west, a long one north-east.
  for(const[a,b,r]of[[[-4568.3,-3179.3],[-4578.2,-3177.7],.35],[[-4552.4,-3187.4],[-4538.2,-3195.7],.75]] as [Pt,Pt,number][])footbridge(s,s.loc(a),s.loc(b),Y+.02,c.ground(...b)+.06,r,2.3);
  // A low planted shelf round the island, held by a ring of stones at the water: ferns, sedge and dark shrubs that stay under the stage's edge.
  const shelf=ring(-1),gaps=[s.loc([-4571,-3178.8]),s.loc([-4551.5,-3189])];A.wall(shelf,POOL-.5,POOL+.2,'rock',0x5d5546);N.surf(K,1,(u,v)=>{const i=Math.round(u*K)%K,p=ring(1.6)[i],q=shelf[i];return[lin(p[0],q[0],v),lin(Y-.5,POOL+.2,v),lin(p[1],q[1],v)]},'rock',0x3a3224,{flip:true});
  for(let i=0;i<368;i++){const row=i%4,j=((i>>2)+row*.25)/92*K,g=ring([1.05,.4,-.2,-.75][row]),a=g[Math.floor(j)%K],b=g[(Math.floor(j)+1)%K],x=lin(a[0],b[0],j%1)+(rnd(i)-.5)*.25,z=lin(a[1],b[1],j%1)+(rnd(i+.5)-.5)*.25;if(gaps.some(q=>Math.hypot(q[0]-x,q[1]-z)<1.8))continue;const y=lin(Y-.55,POOL+.2,[.2,.45,.68,.9][row]),k=(i*7+row)%11,top=Math.max(.5,Math.min(.95,Y+.12-y));
    s.tree((k===4?'heliconia':k%3===0?'reed':k%3===1?'bracken':'shrub') as 'shrub',x,z,{y,h:Math.min(top*(k===4?1.25:.95),k===4?.95:.85)*(.85+.25*rnd(i+4)),spread:k===4?.8:1.35,variant:i%2,tint:k%3===2?0xb4c48e:k%3===0?0xc8d59a:undefined})}
  // Tall palms and forest trees stand close behind it, on both banks.
  for(const[x,z,k,h]of[[26,-4,'royalpalm',16],[30,-8,'fanpalm',7],[33,3,'royalpalm',18],[28,5,'fanpalm',7.5],[37,-3,'raintree',15],[-22,13,'royalpalm',15],[-22,3,'fanpalm',6],[-25,8,'royalpalm',17],[-21,16,'raintree',15],[-28,1,'fanpalm',7],[-29,14,'tembusu',16],[24,16,'royalpalm',16],[23,3,'fanpalm',6.5],[24,12,'tembusu',17],[27,7,'royalpalm',18],[28,20,'royalpalm',14],[30,1,'raintree',14],[31,14,'tembusu',18],[-27,21,'royalpalm',17]] as [number,number,'royalpalm'|'fanpalm'|'raintree'|'tembusu',number][])if(ground(s,x,z)>POOL+.35)s.tree(k,x,z,{h});
  // Water lilies: giant pads with upturned red rims, and drifts of small ones.
  const wet=(x:number,z:number)=>{const w=s.out([x,z]);return ground(s,x,z)<POOL+.14&&Math.hypot(w[0]+4556,w[1]+3170)<27},pad=(M:Model,x:number,z:number,r:number,big:boolean,k:number)=>{if(big){M.cyl(r*.97,r,.09,'plastic',0x8e4a3a,{x,y:POOL+.01,z},16,true);M.add(new T.CircleGeometry(r*.98,16).rotateX(-Math.PI/2),'plastic',[0x728e3a,0x668434,0x7f963f][k%3],{x,y:POOL+.05,z})}else M.add(new T.CircleGeometry(r,7,k,5.8).rotateX(-Math.PI/2),'plastic',[0x5d7634,0x71843f,0x4c662c,0x8a8a46,0x647d38][k%5],{x,y:Math.max(POOL,ground(s,x,z))+.02+.004*(k%4),z})};
  let k=0;for(const[a,r,n]of[[-1.25,14.4,8],[-1.9,14.6,7],[-.55,14.8,6],[-2.7,14.4,5],[3.0,15.2,9],[-.12,15,6]] as Pt3[])for(let i=0;i<n;i++){const x=Math.cos(a)*r+(rnd(k*3+1)-.5)*4.6,z=-2.6+Math.sin(a)*r+(rnd(k*3+2)-.5)*2.6;k++;if(wet(x,z))pad(N,x,z,.5+.25*rnd(k),true,k)}
  // Small pads lie edge to edge, with a few open lanes.
  for(let gx=-25,i=0;gx<25;gx+=.66)for(let gz=-35;gz<8;gz+=.6){i++;const x=gx+(rnd(i)-.5)*.5,z=gz+(rnd(i+.5)-.5)*.5,o=Math.sin(x*.33+1.3)*Math.sin(z*.41+x*.12)+.35*Math.sin(x*.9-z*.7);if(z>-3&&rnd(i+.7)<.5||o>.72||!wet(x,z))continue;pad(N,x,z,.27+.17*rnd(i+.3),false,i)}
  s.glow(0,-5,9,0xffe6c4,.6);s.done()}
type Pt3=[number,number,number];

/* ---- The two cool glasshouses of the National Orchid Garden, west of the stage: low curved roofs of glass on white ribs. ---- */
export function glasshouses(c:Ctx){const s=new Site(c,-4618,-3155,0,420),GLASS=0xb9c6c4,pick=(l:Pt[],t:number):Pt=>{const n=l.length-1,i=Math.min(n-1,Math.floor(t*n));return[lin(l[i][0],l[i+1][0],t*n-i),lin(l[i][1],l[i+1][1],t*n-i)]};
  for(const[west,east,H,skew]of[[[[-4634,-3180],[-4633.5,-3167],[-4622.5,-3159.6],[-4612.8,-3146.6]],[[-4619.5,-3185.9],[-4613,-3172.6],[-4606.2,-3159.4],[-4601.9,-3150.6]],8.2,.4],[[[-4634,-3131.2],[-4631.8,-3126],[-4630.1,-3119.2]],[[-4618.7,-3141.5],[-4614,-3131.6],[-4611.8,-3119.8]],8.6,-.35]] as [Pt[],Pt[],number,number][]){
    const a=west.map(s.loc),b=east.map(s.loc),g=Math.max(...[...a,...b].map(p=>ground(s,p[0],p[1]))),f=(t:number,v:number):V3=>{const p=pick(a,t),q=pick(b,t),h=H*(.62+.38*Math.sin(Math.PI*(.12+.76*t))),k=v+skew*.22*Math.sin(Math.PI*v);return[lin(p[0],q[0],k),lin(lin(ground(s,...p),ground(s,...q),v)-.2,g+h,Math.pow(Math.sin(Math.PI*v),.62)),lin(p[1],q[1],k)]},len=36,wide=20;
    for(const[M,n,k]of[[s.near,16,12],[s.far,8,6]] as [Model,number,number][])M.surf(n,k,(t,v)=>f(t,v),curtain,GLASS,{flip:true,uv:(t,v)=>[t*len,40+v*wide],pane:[1.5,1.25,0,82]});for(const t of[0,1])for(const[M,n]of[[s.near,12],[s.far,6]] as [Model,number][])M.surf(n,1,(v,k)=>{const p=f(t,v);return[p[0],lin(ground(s,p[0],p[2])-.3,p[1],k),p[2]]},curtain,GLASS,{flip:t===1,uv:(v,k)=>[v*wide,40+k*7],pane:[1.5,1.6,0,82]});
    for(let i=0;i<=12;i++){const t=i/12;for(const M of i%4?[s.near]:[s.near,s.far])M.tube(Array.from({length:9},(_,k)=>{const p=f(t,k/8);return[p[0],p[1]+.12,p[2]] as V3}),M===s.far?.2:.13,'metal',0xe4e7e5,4,M===s.far?8:14)}
    for(const v of[.18,.5,.82])s.near.tube(Array.from({length:9},(_,k)=>{const p=f(k/8,v);return[p[0],p[1]+.1,p[2]] as V3}),.1,'metal',0xe4e7e5,4,16);
    s.c.world.addPoly([...west,...east.slice().reverse()],g-4,g+3)}
  s.done()}

/* ---- Tanglin Gate: a low dark wall under big white letters, and a slim covered walk. ---- */
export function tanglin(c:Ctx){const a:Pt=[-4157.4,-2428.9],b:Pt=[-4161.3,-2443.8],L=Math.hypot(b[0]-a[0],b[1]-a[1]),s=new Site(c,(a[0]+b[0])/2,(a[1]+b[1])/2,Math.atan2(b[0]-a[0],-(b[1]-a[1]))+Math.PI/2,160),{all:A,near:N}=s,Y=crest(s,[[0,0],[L/2,0],[-L/2,0]]),H=1.75;
  // Local +x is the near end for whoever walks up from Holland Road, and the wall faces -z.
  A.box(L,H+1,.38,'concrete',0x64616b,{y:Y-1,z:0});s.solid(rect(0,0,L,.5),Y-1,Y+H);
  /** Solid letters: the same word many times over, one behind the other. */
  const word=(t:string,x:number,y:number,size:number,maxW:number,z0:number,z1:number,side:number)=>{const n=Math.round((z1-z0)/.035);for(let i=n;i>=0;i--)s.text(t,{x,y,z:lin(z0,z1,i/n),h:0,size,maxW,font:'serif',color:i?side:bright(3.7,3.7,3.6),glow:0})};
  word('Singapore Botanic Gardens',0,Y+H+.1,1.55,L-.5,-.52,.14,bright(1.45,1.45,1.38));word('Tanglin Gate',L/2-2.7,Y+.62,.52,4.3,-.31,-.2,bright(1.15,1.15,1.1));
  // The canopy over the drive, then a lower one along the paving, on slim cream posts.
  const POST=0xe6dfcc,walk=(p:Pt,q:Pt,w:number,h:number,ps:number[],roof:number)=>{const u=s.loc(p),v=s.loc(q),l=Math.hypot(v[0]-u[0],v[1]-u[1]),ux=(v[0]-u[0])/l,uz=(v[1]-u[1])/l,ry=-Math.atan2(uz,ux),y=Math.max(c.ground(...p),c.ground(...q))+h,G=(t:number,o:number)=>({x:u[0]+ux*t-uz*o,z:u[1]+uz*t+ux*o,ry});
    A.box(l,.1,w,'plaster',roof,{...G(l/2,0),y:y+.2});for(const e of[-1,1]){A.box(l,.24,.12,'plaster',POST,{...G(l/2,e*(w/2-.35)),y});A.box(l,.16,.06,'plaster',0xf0eadb,{...G(l/2,e*w/2),y:y+.17})}for(const e of[0,1])A.box(.06,.16,w,'plaster',0xf0eadb,{...G(e*l,0),y:y+.17});for(let t=.35;t<l;t+=.32)N.box(.05,.13,w-.1,'plaster',0xded6c2,{...G(t,0),y:y+.07});
    for(const t of ps)for(const e of[-1,1]){const g=G(t,e*(w/2-.35)),lo=ground(s,g.x,g.z);A.box(.2,y-lo+.2,.2,'plaster',POST,{...g,y:lo-.2});s.post(g.x,g.z,.16,4)}for(let t=1.5;t<l;t+=4){const g=G(t,0);N.box(.9,.04,.14,'soffit',0xfff1d8,{...g,y:y+.04});s.glow(g.x,g.z,4,0xffe6c4,.6)}};
  walk([-4149.6,-2438.2],[-4153,-2451.2],4.2,3.9,[.6,12.7],0xe9e2d0);walk([-4153.4,-2450.6],[-4155.4,-2458.6],3.2,2.85,[1.2,3.4,5.6,7.8],0xe9e2d0);
  // A slatted dark booth beside it.
  {const p=s.loc([-4158.2,-2453.6]),y=ground(s,p[0],p[1]);A.box(1.8,2.35,1.8,'timber',0x2d2829,{x:p[0],y:y-.1,z:p[1]});A.box(2.1,.1,2.1,'plaster',0x3a3536,{x:p[0],y:y+2.25,z:p[1]});for(let i=0;i<13;i++)N.box(1.86,.05,1.86,'timber',0x453d3d,{x:p[0],y:y+.15+i*.16,z:p[1]});s.solid(rect(p[0],p[1],1.8,1.8),y-1,y+2.4)}
  /* Deep beds on both sides of the path to the shelter, laid over the wide paving the map has here. One runs along the wall and round its near end, one fills the
     corner between the path, the drive and the shelter. The path is the map's own line, 2.6 m wide. */
  const PATH=([[-4150.7,-2424.6],[-4151.4,-2432.5],[-4162.3,-2448.5]] as Pt[]).map(s.loc),FOOT=([[-4150.8,-2430.6],[-4152,-2432.2],[-4148.3,-2435],[-4144.8,-2440.4]] as Pt[]).map(s.loc),DRIVE=([[-4138.2,-2440.1],[-4142.3,-2440.8],[-4162.9,-2448.8],[-4168.7,-2447.4]] as Pt[]).map(s.loc),off=(l:Pt[],x:number,z:number)=>Math.min(...l.slice(1).map((q,i)=>segDist(x,z,l[i],q))),
    beds:Pt[][]=[[[L/2+.75,1.1],[L/2+.75,-2.6],[5.4,-4.9],[0,-3.4],[-5,-1.7],[-L/2,-.9],[-L/2,-.15],[L/2+.1,-.15],[L/2+.1,1.1]],[[4.6,-7.5],[-5.2,-4.3],[-4.6,-5.4],[-2.2,-7.5],[1.2,-7.6],[1.3,-11.5],[3.4,-11.5]]];
  for(const[n,b]of beds.entries()){const x0=Math.min(...b.map(p=>p[0])),x1=Math.max(...b.map(p=>p[0])),z0=Math.min(...b.map(p=>p[1])),z1=Math.max(...b.map(p=>p[1])),in_=(x:number,z:number)=>inPoly(x,z,b)&&off(PATH,x,z)>1.3&&off(DRIVE,x,z)>2.9&&off(FOOT,x,z)>1.1;
    const nx=Math.ceil((x1-x0)/.3),nz=Math.ceil((z1-z0)/.3),G=(u:number,v:number):V3=>{const x=lin(x0,x1,u),z=lin(z0,z1,v);return[x,ground(s,x,z)+.09,z]};A.surf(nx,nz,G,'rock',0x4a3c2c,{flip:true,keep:(u,v)=>{const p=G(u,v);return in_(p[0],p[2])}});
    let i=n*500;for(let x=x0;x<x1;x+=.52)for(let z=z0;z<z1;z+=.52){i++;const u=x+(rnd(i)-.5)*.4,v=z+(rnd(i+.4)-.5)*.4;if(!in_(u,v))continue;const wall=v>-.8&&Math.abs(u)<L/2,rim=off(PATH,u,v)<1.8,k=i%9;
      // Low against the lettering and along the path, fuller between.
      s.tree((k===2?'bracken':k===6?'fern':'shrub') as 'shrub',u,v,{y:ground(s,u,v)+.05,h:(wall||rim?.42:.68)+.28*rnd(i+2),spread:1.15,variant:i%13===0?2:i%2,tint:k===6?bright(1.5,1.35,.7):k%3?0xe2f0a8:undefined})}}
  for(let i=0;i<26;i++)s.tree('shrub',lin(-L/2,L/2,(i%13+.5)/13),(i<13?.9:1.9)+.5*rnd(i),{h:1.3+.9*rnd(i+3),variant:i%2});for(const[x,z,h]of[[L/2-1.4,2.1,5],[L/2-5,2.6,5.6],[.4,2.3,5.2],[-L/2+3.4,2.5,5.4],[-L/2+.4,2,4.8]])s.tree('frangipani',x,z,{h});
  s.done()}

/* ---- National Orchid Garden, the way in: dark shingled hips, a lantern roof, and the white diamond over a bed of orchids. ---- */
export function orchid(c:Ctx){const s=new Site(c,-4591.3,-2958.8,0,140),{all:A,near:N}=s,DARK=0x3a332e,TILE=0x655e5c,Y=c.ground(-4583.6,-2957)+.06,E=Y+2.75;
  /** A hipped roof with a flat edge board and a boarded soffit. */
  const hip=(x:number,z:number,w:number,d:number,y:number,rise:number,ridge:number,eave=.26)=>{const o=rect(x,z,w,d),t=w>=d?rect(x,z,ridge,.05):rect(x,z,.05,ridge);A.prism(o,y-eave,y,'timber',DARK);for(let i=0;i<4;i++){const a=o[i],b=o[(i+1)%4],p=t[i],q=t[(i+1)%4],L=Math.hypot(b[0]-a[0],b[1]-a[1]),M=Math.hypot(q[0]-p[0],q[1]-p[1]),S=Math.hypot(Math.min(w,d)/2,rise);A.surf(1,1,(u,v)=>[lin(lin(a[0],b[0],u),lin(p[0],q[0],u),v),lin(y,y+rise,v),lin(lin(a[1],b[1],u),lin(p[1],q[1],u),v)],panel,TILE,{flat:true,flip:true,uv:(u,v)=>[(u-.5)*lin(L,M,v),v*S],pane:[.28,.2,.3,0]});N.beam([a[0],y+.02,a[1]],[p[0],y+rise+.02,p[1]],.16,.07,'tile',0x574f52)}};
  // Main hall, then the south and north-west wings.
  hip(0,-.2,16.6,23.4,E,4.1,6.6);A.box(2.8,1.1,5.4,'timber',0x2b2623,{y:E+3.2,z:-.2});hip(0,-.2,4.8,7.4,E+4.35,1.25,2.6,.16);hip(.5,14.8,16.4,8,E-.25,2.2,8.2);hip(-9.9,-17,13.6,15.6,E+.35,2.9,2.4);
  const wall=(x0:number,z0:number,x1:number,z1:number,kind:0|1|2)=>{const l=Math.hypot(x1-x0,z1-z0),ry=-Math.atan2(z1-z0,x1-x0),x=(x0+x1)/2,z=(z0+z1)/2;A.box(l,4.2,.16,'plaster',kind===1?0x2a2522:0xe9e4d6,{x,y:E-4.25,z,ry});if(kind===1)for(const e of[-1,1]){/* Diagonal laths over the dark. */const n=Math.ceil((l+2.2)/.24);for(let i=0;i<n;i++){const a=-1.1+i*.24,q=e>0?a:a+1.1*2,r=e>0?a+2.2:a,cl=(t:number)=>Math.max(0,Math.min(l,t)),f0=cl(q),f1=cl(r);if(Math.abs(f1-f0)<.05)continue;const h=(t:number)=>Y+.35+(t-q)/(r-q)*2.2,X=(t:number)=>lin(x0,x1,t/l),Z=(t:number)=>lin(z0,z1,t/l),nx=(z1-z0)/l,nz=-(x1-x0)/l;for(const g of[-.11,.11])N.beam([X(f0)+nx*g,h(f0),Z(f0)+nz*g],[X(f1)+nx*g,h(f1),Z(f1)+nz*g],.02,.05,'plaster',0xf0ede2)}}
    if(kind===1)for(const g of[-.12,.12]){const nx=(z1-z0)/l*g,nz=-(x1-x0)/l*g,V=(t:number,h:number):V3=>[lin(x0,x1,t)+nx,h,lin(z0,z1,t)+nz];for(const h of[Y+.33,Y+2.57])N.beam(V(0,h),V(1,h),.04,.09,'plaster',0xf0ede2);for(const t of[.13/l,1-.13/l])N.beam(V(t,Y+.33),V(t,Y+2.57),.09,.04,'plaster',0xf0ede2)}
    for(let i=0,n=Math.max(1,Math.round(l/2.6));i<=n;i++)A.box(.2,4.4,.2,'timber',DARK,{x:lin(x0,x1,i/n),y:E-4.4,z:lin(z0,z1,i/n)});c.world.addWall(s.out([x0,z0]),s.out([x1,z1]),Y-3,Y+4)};
  wall(6.9,-10.4,6.9,-6.2,1);wall(6.9,-1.2,6.9,9.9,1);wall(6.9,-10.4,-6.9,-10.4,2);wall(-6.9,-10.4,-6.9,9.9,2);wall(6.9,9.9,-6.9,9.9,2);wall(7,13,7,17.7,2);wall(7,17.7,-6.2,17.7,2);wall(-6.2,17.7,-6.2,13,2);wall(7,13,-6.2,13,2);wall(-4.3,-13.6,-4.3,-23.3,2);wall(-4.3,-23.3,-15.6,-23.3,2);wall(-15.6,-23.3,-15.6,-10.2,2);
  // The doorway: a lit hall behind folded lattice doors.
  A.box(4.8,.1,4.8,'granite',0xb09a86,{x:4.7,y:Y-.09,z:-3.7});A.box(.1,2.8,5,'plaster',0x3c332c,{x:3,y:Y,z:-3.7});for(const z of[-5.6,-4.4,-3.2,-2])N.box(.5,.08,.5,'soffit',0xffd9a0,{x:4.6,y:E-.45,z});s.glow(6.5,-3.7,5,0xffd9a8,.8);for(const z of[-6.2,-1.2]){A.box(.26,.5,.26,'timber',DARK,{x:7.3,y:Y-.3,z});A.box(.18,2.9,.18,'timber',DARK,{x:7.3,y:Y,z})}
  // The bed, ringed with mossy boulders.
  const bx=10,bz=6.3,by=c.ground(-4591.3+bx,-2958.8+bz),g=new T.IcosahedronGeometry(1,1);{const p=g.attributes.position;for(let i=0;i<p.count;i++){const x=p.getX(i),y=p.getY(i),z=p.getZ(i),k=1+.17*Math.sin(x*3.1+y*2.3)+.13*Math.sin(z*4.3-x*1.7);p.setXYZ(i,x*k,y*k,z*k)}g.computeVertexNormals()}
  // Rough lava stones laid two high, mossy on top.
  {const p=g.attributes.position;for(let i=0;i<p.count;i++){const x=p.getX(i),y=p.getY(i),z=p.getZ(i),k=1+.16*Math.sin(x*7.3+z*5.1)+.12*Math.sin(y*9.1-x*4.3);p.setXYZ(i,x*k,y*k,z*k)}g.computeVertexNormals()}
  for(let i=0;i<112;i++){const up=i>=60,a=(up?(i-60)/52:i/60)*TAU+.05*rnd(i),r=(up?.96:1.03)+.03*Math.sin(i*2.7),q=(up?.15:.19)+.07*rnd(i);N.add(g.clone(),'rock',up?[0x565c3a,0x5d554c,0x4c5232][i%3]:[0x635a52,0x564e48,0x6c625a,0x52543c][i%4],{x:bx+Math.cos(a)*2.15*r,y:by+(up?.36:.12)+.05*rnd(i+3),z:bz+Math.sin(a)*3.05*r,ry:i*2.3,rz:rnd(i)*.8,s:[q*1.15,q*(.8+.4*rnd(i+1)),q*1.35]})}
  A.surf(16,2,(u,v)=>[bx+Math.cos(u*TAU)*2*(1-v),by+.42+.3*Math.sin(v*1.57),bz+Math.sin(u*TAU)*2.9*(1-v)],'rock',0x2c211c,{flip:true});s.solid(Array.from({length:12},(_,i)=>[bx+Math.cos(i/12*TAU)*2.3,bz+Math.sin(i/12*TAU)*3.2]),by-1,by+1);
  /* Orchids in blocks of one colour, as gardeners set them: tall orange ones all along the back, then from the left violet, gold, purple and yellow. Every plant holds
     up two sprays, a thin stem that arches over with open flowers along its upper half. */
  const spray=(x:number,y:number,z:number,h:number,col:number,k:number)=>{const a=rnd(k)*TAU,l=.16+.16*rnd(k+1),S=(t:number):V3=>[x+Math.cos(a)*l*t*t,y+h*(t-.16*t*t*t),z+Math.sin(a)*l*t*t],P:number[]=[],K:number[]=[],c0=new T.Color(col);for(let i=0;i<3;i++)N.bar(S(i/3),S((i+1)/3),.011,'fabric',0x5f7434,3);
    for(let i=0;i<13;i++){const p=S(.42+.58*i/12),b=i*2.4+k,r=.066*(1-.35*i/12)*(1+.3*rnd(k+i)),o:V3=[p[0]+Math.cos(b)*.055,p[1]+.01,p[2]+Math.sin(b)*.055],u:V3=[-Math.sin(b),0,Math.cos(b)],v:V3=[-Math.cos(b)*.35,.94,-Math.sin(b)*.35],m=.8+.45*rnd(k*3+i);for(let j=0;j<5;j++){const w=j*TAU/5+.3,f=(t:number,q:number)=>[0,1,2].map(n=>o[n]+(u[n]*Math.cos(t)+v[n]*Math.sin(t))*q);P.push(...o,...f(w-.42,r),...f(w+.42,r));for(const e of[.6,1,1.1])K.push(c0.r*m*e,c0.g*m*e,c0.b*m*e)}}
    const G=new T.BufferGeometry();G.setAttribute('position',new T.Float32BufferAttribute(P,3));G.setAttribute('color',new T.Float32BufferAttribute(K,3));N.add(G,'fabric')};
  for(let i=0;i<64;i++){const a=i*2.39996,r=Math.sqrt((i+.5)/64)*.93,x=bx+Math.cos(a)*1.9*r,z=bz+Math.sin(a)*2.8*r,back=x<bx-.05,q=(z-bz)/2.8,col=back?[0xe8603a,0xd9532f][i&1]:q>.5?0x6a55d8:q>.12?0xf0a11e:q>-.45?0xa94cc4:0xeed23c,h=(back?1.15:.6)+.3*rnd(i+1);s.tree('fern',x,z,{y:by+.45,h:(back?.95:.62)+.15*rnd(i),spread:.62,tint:0xd4eb98});for(let k=0;k<2;k++)spray(x+(rnd(i+k)-.5)*.3,by+.5,z+(rnd(i*3+k)-.5)*.3,h+.12*k,col,i*2+k)}
  for(let i=0;i<9;i++){const z=bz-2.6+i*.65;s.tree('heliconia',bx-1.75-.1*(i&1),z,{y:by+.4,h:1.35+.4*rnd(i),spread:.8,variant:i})}
  // The sign: a white diamond in a dark lattice frame with rounded corners, facing the plaza.
  const X=bx+.15,C=by+2.85,R=1.62,r=1.1,dia=(q:number,k:number):V3[]=>[0,1,2,3].flatMap(i=>{const p=(j:number):Pt=>[[0,1],[1,0],[0,-1],[-1,0]][(j+4)%4] as Pt,a=p(i-1),b=p(i),d=p(i+1);return[[lin(b[0],a[0],k),lin(b[1],a[1],k)],[lin(b[0],(a[0]+d[0])/2,k*.55),lin(b[1],(a[1]+d[1])/2,k*.55)],[lin(b[0],d[0],k),lin(b[1],d[1],k)]].map(v=>[X,C+v[1]*q,bz+v[0]*q] as V3)});
  N.tube(dia(R,.1),.1,'timber',0x5a4c3e,6,48,true);s.far.add(new T.CylinderGeometry(R,R,.12,4).rotateX(Math.PI/2).rotateY(Math.PI/2),'timber',0x4a3b31,{x:X-.05,y:C,z:bz});s.far.cyl(2.4,2.2,.6,'rock',0x5b5444,{x:bx,y:by-.1,z:bz,s:[1,1,1.35]},10);{const d=new T.Shape([[0,r],[r,0],[0,-r],[-r,0]].map(v=>new T.Vector2(v[0],v[1])));A.add(new T.ExtrudeGeometry(d,{depth:.07,bevelEnabled:false}),'plaster',0xf6f5f0,{m:new T.Matrix4().makeRotationY(Math.PI/2).setPosition(X,C,bz)})}
  for(let i=0;i<4;i++){const a=i*Math.PI/2+Math.PI/4,n:Pt=[Math.cos(a),Math.sin(a)],t:Pt=[-n[1],n[0]],o=(q:number,w:number):V3=>[X,C+n[1]*q+t[1]*w,bz+n[0]*q+t[0]*w];for(const q of[.86,.98])N.beam(o(q,-.95),o(q,.95),.05,.045,'timber',0x4a3b31);for(let j=-4;j<=4;j++)N.beam(o(.76,j*.2),o(1.12,j*.2+(j&1?.05:-.05)),.05,.045,'timber',0x4a3b31)}
  for(const z of[-.55,.55])A.box(.16,2.2,.16,'timber',DARK,{x:X-.05,y:by,z:bz+z});for(const y of[0,.2])A.tube(Array.from({length:9},(_,i)=>[X+.06,C-R*.74-y+.09*Math.sin(i*1.57),bz-.8+i*.2] as V3),.075,'timber',0x5a4c3e,5,18);
  for(const[t,y,q]of[['NATIONAL',.12,.2],['ORCHID',-.14,.2],['GARDEN',-.4,.2],['SINGAPORE',-.6,.075]] as [string,number,number][])s.text(t,{x:X+.1,y:C+y,z:bz,h:Math.PI/2,size:q,color:0x26262a,font:'serif',glow:.1});
  for(let k=0;k<5;k++){const a=k/5*TAU+Math.PI/2;N.add(new T.CircleGeometry(.13,8),'plaster',0xd59ad6,{m:new T.Matrix4().makeRotationY(Math.PI/2).setPosition(X+.09+.003*k,C+.56+Math.sin(a)*.13,bz-Math.cos(a)*.14)})}N.add(new T.CircleGeometry(.07,8),'plaster',0xe06a3c,{m:new T.Matrix4().makeRotationY(Math.PI/2).setPosition(X+.115,C+.54,bz)});N.box(.02,.1,.95,'plaster',0x2f2a86,{x:X+.08,y:C+.47,z:bz});
  s.done()}
