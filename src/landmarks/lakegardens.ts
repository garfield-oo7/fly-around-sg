import * as T from 'three';
import {Site,clip,lin,panel,type Ctx,type Model,type Pt,type V3} from './util';import {dist,lineLength,segDist} from '../core/geo';import {deck,fins,on,pickets,walkOn,wayOf} from './crossing';
/* The two new bridges of Jurong Lake Gardens. Sizes: map lines, and photos of 2024. */
const PALE=0xc9c6bc;
/** A colour brighter than white can be, for paint that must stay pale in the shade. */const bright=(r:number,g:number,b:number)=>new T.Color(r,g,b) as any as number;const rnd=(k:number)=>Math.abs(Math.sin(k*12.9898)*43758.5453)%1;
const site=(c:Ctx,a:Pt,b:Pt,cut:number)=>new Site(c,(a[0]+b[0])/2,(a[1]+b[1])/2,Math.atan2(b[1]-a[1],b[0]-a[0]),cut,0);
/** Slanted round legs that meet the ground, or the bed of the lake, `d` metres apart from where they hold the deck. */
function legs(s:Site,at:V3[],to:V3[],r:number,col=PALE){at.forEach((a,i)=>{s.all.bar(to[i],a,r*.8,'concrete',col,10,r)})}
/** Moonrise Bridge between the Chinese and the Japanese Garden: tan fins from end to end and a slatted lift box over V-shaped legs. */
export function moonrise(c:Ctx){const a:Pt=[-14012.7,-5712],b:Pt=[-14052.3,-5817.5],s=site(c,a,b,420),L=Math.hypot(a[0]-b[0],a[1]-b[1]),y0=c.ground(...a)+.08,y1=c.ground(...b)+.08,W=5.4,TAN=0xe4c0a3,EDGE=bright(1.05,1.03,.98);
  // One bank stands 2 m over the other, so the deck runs down evenly with the least of an arch, and the far end stays in sight.
  const w=wayOf([[-L/2,0],[L/2,0]],3,t=>lin(y0,y1,t)+.6*Math.sin(Math.PI*t));deck(s.all,w,W,.85,['rope',0xcfc8bc],['skin',EDGE],{under:3.4});
  // The box stands on the west side, which is on the left when walking north, and the fins leave a way in.
  const t=.5-5/L,[x,y]=on(w,t),z=-W/2-2.25,X=2.3,Z=2.1,box=(M:Model,u:number,Y:number,v:number,wx:number,h:number,wz:number,m:'skin'|'glass'|'metal',col:number)=>M.box(wx,h,wz,m,col,{x:x+u,y:y+Y,z:z+v});
  fins(s,w,W/2+.12,{up:()=>1.4,down:.14,gap:.25,wide:.15,deep:.16,col:TAN,mat:'skin'});const part=(p:number,q:number)=>{const n=(t:number)=>lin(p,q,t),v:typeof w={p:Array.from({length:13},(_,i)=>{const g=on(w,n(i/12));return[g[0],g[2]] as Pt}),y:Array.from({length:13},(_,i)=>on(w,n(i/12))[1]),r:Array.from({length:13},()=>w.r[0]),L:L*(q-p)};fins(s,v,-W/2-.12,{up:()=>1.4,down:.14,gap:.25,wide:.15,deep:.16,col:TAN,mat:'skin'})};part(0,t-X/L);part(t+(X-.1)/L,1);
  for(const e of[-1,1])for(let i=0;i<w.p.length-1;i++)s.all.beam(on(w,i/(w.p.length-1),e*(W/2+.1),.04),on(w,(i+1)/(w.p.length-1),e*(W/2+.1),.04),.34,.22,'skin',EDGE);
  for(const e of[-1,1])for(const v of[-1.35,1.35]){const q=on(w,.5)[1]-.8;s.all.beam([e*2,-1.6,v*.75],[e*6.6,q,v],.62,1.05,'skin',EDGE)}
  box(s.all,0,-.5,0,X*2,.5,Z*2,'skin',TAN);box(s.all,0,5.1,0,X*2+.1,.2,Z*2+.1,'skin',TAN);for(const u of[-1,1])for(const v of[-1,1])box(s.all,u*(X-.06),0,v*(Z-.06),.16,5.2,.16,'skin',TAN);
  // Slats from head to foot; pale corrugated sheets stand behind their upper half, and glass on the side of the deck.
  const PANEL=bright(.95,.93,.88);for(const u of[-1,1])box(s.all,u*(X-.3),1.9,0,.08,2.9,Z*2-.7,'skin',PANEL);box(s.all,0,1.9,-Z+.3,X*2-.7,2.9,.08,'skin',PANEL);box(s.all,0,2.5,Z-.25,X*2-.8,2.4,.05,'glass',0x9fb0b4);
  for(const h of[1.75,4.85]){for(const v of[-1,1])box(s.near,0,h,v*(Z-.12),X*2-.2,.1,.08,'skin',TAN);for(const u of[-1,1])box(s.near,u*(X-.12),h,0,.08,.1,Z*2-.2,'skin',TAN)}
  const n=Math.round(X*2/.2),k=Math.round(Z*2/.2);for(let i=0;i<=n;i++){const u=lin(-X,X,i/n);s.near.box(.07,5.4,.15,'skin',TAN,{x:x+u,y:y-.3,z:z-Z,skip:'y'});s.near.box(.07,Math.abs(u)>1.2?5.4:2.7,.15,'skin',TAN,{x:x+u,y:Math.abs(u)>1.2?y-.3:y+2.4,z:z+Z,skip:'y'})}for(let i=0;i<=k;i++)for(const e of[-1,1])s.near.box(.15,5.4,.07,'skin',TAN,{x:x+e*X,y:y-.3,z:z-Z+i*Z*2/k,skip:'y'});
  for(const i of[-1,1])for(let j=0;j<9;j++){const v=lin(-Z+.5,Z-.5,j/8);s.near.box(.1,2.9,.07,'skin',0xa7a59d,{x:x+i*(X-.25),y:y+1.9,z:z+v,skip:'y'})}
  for(const v of[-1,1])box(s.far,0,-.3,v*Z,X*2,5.4,.08,'skin',TAN);for(const u of[-1,1])box(s.far,u*X,-.3,0,.08,5.4,Z*2,'skin',TAN);
  s.floor([[x-X,z-Z],[x+X,z-Z],[x+X,z+Z+.2],[x-X,z+Z+.2]],y);const K=(p:Pt,q:Pt)=>c.world.addWall(s.out(p),s.out(q),y-.5,y+3,false);K([x-X,z+Z],[x-X,z-Z]);K([x-X,z-Z],[x+X,z-Z]);K([x+X,z-Z],[x+X,z+Z]);for(const e of[-1,1])K([x+e*1.2,z+Z],[x+e*X,z+Z]);
  walkOn(s,w,W,{h:1.4,gate:(q,e)=>e<0&&Math.abs(q*L-t*L)<1.6});s.done()}
/** Japanese Garden Bridge to the lakeside: grey screens that run level from the entrance and then rise in three humps, on slanted legs. */
export function lakeside(c:Ctx){const a:Pt=[-13625.5,-5432.1],b:Pt=[-13526.2,-5399.6],s=site(c,a,b,420),L=Math.hypot(a[0]-b[0],a[1]-b[1]),y0=c.ground(...a)+.08,y1=c.ground(...b)+.08,W=5,GREY=0xaab0b0,KERB=0xc9c8c2;
  const w=wayOf([[-L/2,0],[L/2,0]],3,t=>lin(y0,y1,t)+Math.max(.8,4.3-(y0+y1)/2)*Math.pow(Math.sin(Math.PI*t),1.2));deck(s.all,w,W,.7,['rope',0xaaa49a],['concrete',PALE],{under:3.2});
  const TOP=[2.3,2.12,1.92,1.75,1.7,2.3,3.05,2.6,1.7,1.25,1.5,2.65,2.6,1.6,1.15,1.7,2,1.4,1.2],up=(t:number)=>{const n=TOP.length-1,i=Math.min(n-1,Math.floor(t*n)),f=t*n-i;return lin(TOP[i],TOP[i+1],f*f*(3-2*f))};
  for(const e of[-1,1])fins(s,w,e*(W/2+.3),{up:t=>up(Math.max(0,Math.min(1,t+(e>0?0:.02)))),down:-.95,gap:.22,wide:.08,deep:.2,col:GREY,lean:t=>.25+.35*Math.pow(Math.abs(t*2-1),4)});
  for(const t of[.3,.58,.82]){const x=-L/2+L*t,y=on(w,t)[1]-.65;legs(s,[[x-4,y,-1.3],[x-1.4,y,1.3],[x+1.4,y,-1.3],[x+4,y,1.3]],[[x-2.3,-1.5,-.9],[x-.7,-1.5,.9],[x+.7,-1.5,-.9],[x+2.3,-1.5,.9]],.42)}
  // Granite kerbs along both edges, returned as low walls at the lakeside entrance, and washed aggregate out to the paving.
  const n=w.p.length-1;for(const e of[-1,1]){for(let i=0;i<n;i++)s.near.beam(on(w,i/n,e*(W/2-.12),.1),on(w,(i+1)/n,e*(W/2-.12),.1),.26,.34,'kerb',KERB);const g=y0-.08;s.all.box(1.2,.95,.5,'kerb',KERB,{x:-L/2-.45,y:g-.42,z:e*(W/2+.05)});const l=e>0?7:4.6;s.all.box(.55,.95,l,'kerb',KERB,{x:-L/2-.75,y:g-.42,z:e*(W/2+l/2)});s.solid([[-L/2-1.05,e*(W/2-.1)],[-L/2-1.05,e*(W/2+l)],[-L/2-.45,e*(W/2+l)],[-L/2-.45,e*(W/2-.1)]],g-1,g+.55);
    for(let i=0;i<9;i++){const x=-L/2+.4+rnd(i+e)*3.4,z=e*(W/2+1.2+rnd(i*3+e)*(l-1.4)),q=s.out([x,z]);if(c.ground(...q)>1.75)s.tree(i%4===0?'heliconia':i%4===1?'fern':'shrub',x,z,{h:.9+.7*rnd(i+5)})}}
  s.all.surf(4,1,(u,v)=>{const x=-L/2-2+u*2.05,z=(v-.5)*(W-.1);return[x,Math.max(c.ground(...s.out([x,z]))+.07,u===1?y0:0),z]},'rope',0xaaa49a,{flip:true});
  walkOn(s,w,W,{h:1.5});for(const e of[-1,1])for(let i=0;i<n;i++){const p=on(w,i/n,e*(W/2+.35)),q=on(w,(i+1)/n,e*(W/2+.35)),g=c.ground(...s.out([p[0],p[2]]));if(p[1]-g<2.4)c.world.addWall(s.out([p[0],p[2]]),s.out([q[0],q[2]]),g-1,p[1]+1,false)}s.done()}
/** The Lone Tree: a leafless tree of bundled rusty iron bars on a mound in the grassland, 11 m high and 14 m wide. */
export function lonetree(c:Ctx){const s=new Site(c,-14286,-5258.8,0,160),{all:A,near:N,far:F}=s,RUST=0x4a3a34;let seed=5;const R=()=>(seed=seed*16807%2147483647)/2147483647;
  // The mound, and the winding paths of the map laid over it again.
  const at=(x:number,z:number)=>c.ground(...s.out([x,z])),HILL=15,UP=1.9,hill=(x:number,z:number)=>{const t=Math.min(1,Math.hypot(x,z)/HILL);return at(x,z)+(UP+.05)*(1-t*t*(3-2*t))-.05};
  A.surf(48,12,(u,v)=>{const a=u*Math.PI*2,r=v*HILL,x=Math.cos(a)*r,z=Math.sin(a)*r;return[x,hill(x,z),z]},'turf',(_,v)=>v>.9?0x66703c:0x6d7440);
  c.world.addSurface(Array.from({length:28},(_,i)=>s.out([Math.cos(i/28*Math.PI*2)*HILL,Math.sin(i/28*Math.PI*2)*HILL])),(x,z)=>hill(...s.loc([x,z])));
  const PATHS=([[[-14293.4,-5245],[-14290.9,-5246.2],[-14287.6,-5246.4],[-14284.5,-5246.3],[-14283.2,-5247.4],[-14283.3,-5249.1],[-14284.8,-5250.5],[-14288.5,-5251],[-14290.8,-5252.1],[-14295,-5252.1],[-14298.7,-5252.9],[-14300.6,-5254.8],[-14299.9,-5258.6],[-14297.6,-5259.7]],
    [[-14286.4,-5259.6],[-14285.1,-5260.2],[-14284.8,-5261.4],[-14283.7,-5263.6],[-14282.2,-5265],[-14282.1,-5266.4],[-14282.9,-5267],[-14285.1,-5267.6],[-14286.2,-5268.7],[-14286,-5270.6],[-14282.6,-5272.6],[-14280.9,-5274.4],[-14280.8,-5276.7],[-14282.6,-5279.3]]] as Pt[][]).map(l=>l.map(s.loc));
  for(const l of PATHS){const w=wayOf(l,.7,(_,p)=>Math.hypot(p[0],p[1])<HILL?hill(p[0],p[1])+.05:at(p[0],p[1])+.03,1);A.surf(w.p.length-1,1,(t,v)=>on(w,t,.6-1.2*v),'rope',0x8d8068)}
  const WAYS=[...PATHS,...([[[-14297.6,-5269.4],[-14329.9,-5299.4]],[[-14261.5,-5292.1],[-14282.6,-5279.3],[-14295.5,-5270.7],[-14329.9,-5249.2]],[[-14352,-5255.2],[-14255.5,-5229.3]]] as Pt[][]).map(l=>l.map(s.loc))],free=(x:number,z:number,d:number)=>WAYS.every((l,k)=>l.every((q,i)=>!i||segDist(x,z,l[i-1],q)>d+(k>1?.9:0)));
  /** A limb of bars welded side by side: one tapering skin along a curve, a little uneven. */
  const limb=(M:Model,p:V3[],r0:number,r1:number,seg:number,n:number)=>{const C=new T.CatmullRomCurve3(p.map(q=>new T.Vector3(...q))),f=C.computeFrenetFrames(n);M.surf(seg,n,(u,v)=>{const i=Math.round(v*n),q=C.getPointAt(v),a=u*Math.PI*2,k=Math.round(u*seg)%seg,r=lin(r0,r1,Math.pow(v,.8))*(seg>5?1+.16*((k*7+i*3)%5/4-.5):1);return q.addScaledVector(f.normals[i],Math.cos(a)*r).addScaledVector(f.binormals[i],Math.sin(a)*r).toArray() as V3},'rock',RUST);return C};
  /** Shoots along a limb, turned up at their ends, each with thinner ones of its own. */
  const shoots=(C:T.CatmullRomCurve3,r0:number,r1:number,from:number,n:number,len:number,d:number)=>{for(let i=0;i<=n;i++){const t=i===n?1:from+(1-from)*(i+.3*R())/n,o=C.getPointAt(t),g=C.getTangentAt(t),w=new T.Vector3(R()-.5,R()*.5-.1,R()-.5),out=w.cross(g).normalize().multiplyScalar(i===n?.25:.75+.5*R()),dir=g.clone().multiplyScalar(.8).add(out).normalize(),l=len*(.65+.6*R())*(1-.35*t),r=Math.min(lin(r0,r1,Math.pow(t,.8))*.8,.012+l*.018);
      const p:V3[]=[o.toArray() as V3];const q=o.clone();for(let k=0;k<3;k++){q.addScaledVector(dir,l/3);p.push(q.toArray() as V3);dir.y+=.22+.12*R();dir.x+=(R()-.5)*.55;dir.z+=(R()-.5)*.55;dir.normalize()}
      const L=limb(N,p,r,d?r*.45:.008,d?4:3,d?4:3);if(d)for(const k of[0,1,2])F.bar(p[k],p[k+1],r*(1-.2*k)*1.3,'rock',RUST,3,r*(.8-.2*k)*1.3);if(d)shoots(L,r,r*.45,.25,4,l*.6,d-1)}};
  // Two trunks side by side, then the great limbs, drawn over the photos: across, up and towards the viewer in metres.
  const y0=hill(0,0)-.15,LIMBS:[number,number,number,number,...V3[]][]=[
    [.31,.05,.55,5,[-.28,0,0],[-.45,1.7,.05],[-.3,3.6,.1],[-.35,5.4,0],[-.1,7.2,-.2],[-.3,9.2,-.3]],[.29,.05,.55,5,[.3,0,.05],[.45,1.7,.1],[.6,3.1,.1],[.5,5.2,.3],[.9,7.3,.4],[.7,9.4,.2]],
    [.2,.07,.35,5,[-.5,1.7,.1],[-1.1,2.8,.5],[-2.4,3.3,1.1],[-4.4,3.5,1.7],[-6.1,4.3,2]],[.21,.07,.35,5,[-.5,1.8,0],[-1.2,3.4,-.3],[-2.1,5.2,-.9],[-3.9,6.3,-1.3],[-6,7.1,-1.6]],
    [.16,.06,.4,5,[-.75,2.5,0],[-1.5,4.4,.5],[-1.7,6.4,1],[-2.6,8.1,1.2],[-3.8,8.9,1.3]],[.19,.07,.35,5,[.6,2.3,.1],[1.7,3,-.4],[3.1,3.4,-.9],[4.7,3.9,-1.2],[6,4.8,-1.4]],
    [.2,.07,.35,5,[.6,3.1,.1],[1.5,4.6,.5],[2.7,5.5,1],[4.2,6.4,1.4],[6.2,8,1.5]],[.15,.06,.4,4,[1.2,4.3,.4],[2.6,5.2,-.4],[4.2,5.6,-.9],[5.7,5.9,-1.2]],
    [.16,.06,.4,5,[.55,4.4,.2],[1.2,6.4,-.6],[2.4,7.9,-1.2],[3.6,8.7,-1.4]],[.17,.06,.35,5,[-.4,2.2,.1],[-.7,3.6,1.6],[-.5,4.7,3.2],[-1,5.9,4.7]],[.17,.06,.35,5,[.5,2.6,0],[.9,3.9,-1.7],[.7,4.9,-3.3],[1.3,6.2,-4.7]],[.13,.05,.35,4,[-.3,4.6,0],[-1,6.3,-1.5],[-1.1,7.8,-2.6],[-1.9,8.9,-3.2]],[.13,.05,.35,4,[.6,5,.2],[1,6.4,1.8],[.8,7.8,2.8],[1.5,8.9,3.3]]];
  for(const[r0,r1,from,n,...p]of LIMBS){const q=p.map(v=>[v[0],y0+v[1],v[2]] as V3),C=limb(N,q,r0,r1,r0>.25?9:7,10);limb(F,q,r0,r1,4,4);shoots(C,r0,r1,from,n+2,2.6,1)}s.post(0,0,.7,5);
  // Tall grass, thick over the whole mound: green blades of the kit, and drooping dry ones with pale ears among them.
  for(let i=0;i<620;i++){const a=i*2.39996,r=1.2+22.5*Math.sqrt((i+.5)/620),x=Math.cos(a)*r,z=Math.sin(a)*r;if(!free(x,z,1.3))continue;s.tree('reed' as 'shrub',x,z,{y:r<HILL?hill(x,z):at(x,z),h:.46+.3*R(),spread:2.7,tint:i%3?bright(1.35,1.15,.9):bright(1.7,1.35,1.2)})}
  const P:number[]=[],K:number[]=[],col=new T.Color(),put=(q:V3[],w:number[])=>{q.forEach((p,k)=>{P.push(...p);K.push(col.r*w[k],col.g*w[k],col.b*w[k])})};
  for(let i=0;i<660;i++){const a=i*2.39996+.6,r=1.4+22*Math.sqrt((i+.5)/660)+R()-.5,x=Math.cos(a)*r,z=Math.sin(a)*r,y=(r<HILL?hill(x,z):at(x,z))-.05,h=.75+.4*R();if(!free(x,z,1))continue;
    for(let b=0;b<11;b++){const q=R()*6.283,o=.16*R(),l=.2+.45*R(),g=h*(.65+.5*R()),X=x+Math.cos(q)*o,Z=z+Math.sin(q)*o,u=-Math.sin(q)*.008,v=Math.cos(q)*.008,mx=X+Math.cos(q)*l*.3,mz=Z+Math.sin(q)*l*.3,m=y+g*.62,tx=X+Math.cos(q)*l,tz=Z+Math.sin(q)*l,ty=y+g*(b%4?.95:1.08);col.set([0xe0d0a2,0xc9bb8c,0xf0e3ba,0xaeb074][(i+b)%4]).multiplyScalar(1.5);
      put([[X+u,y,Z+v],[X-u,y,Z-v],[mx+u,m,mz+v],[X-u,y,Z-v],[mx-u,m,mz-v],[mx+u,m,mz+v],[mx+u,m,mz+v],[mx-u,m,mz-v],[tx,ty,tz]],[.35,.35,.85,.35,.85,.85,.85,.85,1.1]);
      if(b%6===0){col.set(0xf2e8d2).multiplyScalar(1.3);put([[lin(mx,tx,.5),lin(m,ty,.5),lin(mz,tz,.5)],[tx+u*1.5,ty+.05,tz+v*1.5],[tx-u*1.5,ty+.05,tz-v*1.5],[tx+u*1.5,ty+.05,tz+v*1.5],[tx+Math.cos(q)*.05,ty+.26,tz+Math.sin(q)*.05],[tx-u*1.5,ty+.05,tz-v*1.5]],[1,1.1,1.1,1.1,1.2,1.1])}}}
  const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(P,3));g.setAttribute('color',new T.Float32BufferAttribute(K,3));N.add(g,'fabric');s.done()}
/** Water Lily Pavilion: an open hall of timber posts and beams under one low thin roof, level with the pond. */
export function lily(c:Ctx){const p0:Pt[]=[[-13671,-5426.6],[-13647.2,-5418.9],[-13634.9,-5456.2],[-13658.8,-5464]],s=new Site(c,-13653,-5441.5,Math.atan2(7.7,23.8),260),q=p0.map(s.loc),x0=Math.min(...q.map(p=>p[0])),x1=Math.max(...q.map(p=>p[0])),z0=Math.min(...q.map(p=>p[1])),z1=Math.max(...q.map(p=>p[1])),Y=Math.max(s.y,2.6)+.3,PAVE=0xc9c6bd,WOOD=0xa88a74,ROOF=0x566069,T_=11.5;
  // Two wings: one across the entrance, one along the water. Local x runs east, z south.
  const wings:[number,number,number,number][]=[[x0,x1,z0,z0+T_],[x1-T_,x1,z0+T_,z1]];for(const[a,b,e,f]of wings){const R=(o:number):Pt[]=>[[a-o,e-o],[b+o,e-o],[b+o,f+o],[a-o,f+o]];s.all.prism(R(0),Y-2.5,Y,'plaster',0xc4beb2);s.all.cap(R(-.05),Y+.02,panel,PAVE,[.62,.5,.08,0]);s.floor(R(0),Y+.02);s.all.prism(R(1.1),Y+5.1,Y+5.32,'metal',ROOF);s.all.prism(R(.5),Y+5.32,Y+5.55,'metal',0x444c54);
    const nx=Math.max(1,Math.round((b-a)/5.6)),nz=Math.max(1,Math.round((f-e)/5.6));for(let i=0;i<=nx;i++)for(let j=0;j<=nz;j++){if(i%nx&&j%nz)continue;const x=lin(a+.7,b-.7,i/nx),z=lin(e+.7,f-.7,j/nz);s.all.box(.5,4.6,.5,'plaster',WOOD,{x,y:Y+.35,z,skip:'y'});s.all.box(.62,.4,.62,'granite',0x9f9a90,{x,y:Y,z});s.post(x,z,.36,5)}
    for(const z of[e+.7,f-.7])s.all.beam([a+.2,Y+4.55,z],[b-.2,Y+4.55,z],.3,.7,'plaster',WOOD);for(const x of[a+.7,b-.7])s.all.beam([x,Y+4.55,e+.2],[x,Y+4.55,f-.2],.3,.7,'plaster',WOOD);// Heavy rafters, laid across and along, so that their square ends show in a row under every eave.
    const n=Math.round((b-a+1.2)/.95),m=Math.round((f-e+1.2)/.95);for(let i=0;i<=n;i++)s.near.beam([lin(a-.6,b+.6,i/n),Y+4.93,e-.75],[lin(a-.6,b+.6,i/n),Y+4.93,f+.75],.3,.36,'plaster',0xb08d74);for(let i=0;i<=m;i++)for(const[x,q]of[[a-.75,a+.4],[b-.4,b+.75]])s.near.beam([x,Y+4.93,lin(e-.6,f+.6,i/m)],[q,Y+4.93,lin(e-.6,f+.6,i/m)],.3,.36,'plaster',0xb08d74)}
  // Nobody walks in under the floor. The outline of both wings together, so that no wall stands between them.
  c.world.addPoly(([[x0,z0],[x1,z0],[x1,z1],[x1-T_,z1],[x1-T_,z0+T_],[x0,z0+T_]] as Pt[]).map(s.out),Y-3,Y-.1,false);
  // Approach from the bank on each side. Keep both edges of the timber
  // above the visible terrain and ease the climb over the crest of the bank.
  const paths:Pt[][]=[
    [[-13641.5,-5408.3],[-13646.5,-5409.8],[-13651.6,-5411.3],[-13656.8,-5410.9],[-13659.6,-5412.2],[-13657.8,-5416.5],[-13656,-5422]],
    [[-13644,-5466.6],[-13646,-5459.5]]
  ];
  for(const l of paths){
    const base=c.ground(...l[0])+.08,w=wayOf(l.map(s.loc),1,t=>lin(base,Y+.02,t),1),n=w.y.length-1;
    for(let i=0;i<n;i++)for(const o of [-.9,0,.9]){
      const [x,,z]=on(w,i/n,o);
      w.y[i]=Math.max(w.y[i],c.ground(...s.out([x,z]))+.08)
    }
    const rise=w.L/n/9;
    for(let i=n-1;i>=0;i--)w.y[i]=Math.max(w.y[i],w.y[i+1]-rise);
    for(let i=1;i<=n;i++)w.y[i]=Math.max(w.y[i],w.y[i-1]);
    deck(s.all,w,1.8,.22,['timber',0x9c8573],['timber',0x6b594b]);
    for(const e of[-1,1]){
      pickets(s,w,e*.86,{col:0x4a4541,gap:.3,h:1.05});
      const bays=Math.ceil(w.L/4);
      for(let i=0;i<bays;i++){
        const [x,y,z]=on(w,i/bays,e*.67),g=c.ground(...s.out([x,z]))-.4;
        s.all.box(.16,y-.15-g,.16,'timber',0x635244,{x,y:g,z})
      }
    }
    walkOn(s,w,1.8)
  }
  // The way in from the east: a paved court, a long low planter on each side of the gap, slatted walls and a white name wall behind them.
  const gate=s.loc([-13637,-5436])[1],X=x1+2.2,top=(x:number,z:number)=>c.ground(...s.out([x,z])),[l0,l1]=[z0-1,z1+1];
  const court=(u:number,v:number):V3=>{
    const x=x1+u*18.5,z=lin(l0,l1,v),g=c.ground(...s.out([x,z]))+.05;
    return [x,Math.max(g,lin(Y+.02,g,Math.min(1,u*4))),z]
  };
  s.all.surf(8,16,court,panel,PAVE,{flip:true,pane:[.62,.5,.08,0],uv:(u,v)=>[u*18.5,v*(l1-l0)]});
  // Walk up the paved apron into the hall instead of stepping up from bare earth.
  const entry=Array.from({length:9},(_,i)=>court(i/8,(gate-l0)/(l1-l0)));
  c.world.addStrip(entry.map(([x,,z])=>s.out([x,z])),6.4,entry.map(p=>p[1]));
  for(const[a,b]of[[l0,gate-3.2],[gate+3.2,l1]]){const g=Math.max(top(X+1.6,a),top(X+1.6,b),Y-.3),m=(a+b)/2,l=b-a;s.all.box(.42,1.1,l,'kerb',0xd6d3ca,{x:X+1.7,y:g-.5,z:m});for(const z of[a,b])s.all.box(2.6,1.1,.42,'kerb',0xd6d3ca,{x:X+.4,y:g-.5,z});s.solid([[X-.9,a],[X+1.9,a],[X+1.9,b],[X-.9,b]],g-1,g+.6);
    // Thick planting: a low row that hangs over the wall, taller shrubs behind it, and young trees.
    const n=Math.round(l/.55);for(let i=0;i<n;i++){const z=lin(a+.4,b-.4,(i+.5)/n),e=rnd(i+a);s.tree(i%7===3?'heliconia':i%5===2?'bracken' as 'fern':'shrub',X+1.25,z,{y:g+.4,h:i%7===3?1:.6+.35*e,spread:1.2,variant:i%2});s.tree('shrub',X+.35+.3*e,z+.2,{y:g+.4,h:1.05+.75*e,spread:.95,variant:i%2})}for(let z=a+1.6,i=0;z<b-.8;z+=3.6,i++)s.tree('tembusu',X+.5+.3*(i&1),z,{y:g+.35,h:5+1.6*rnd(i+a),spread:.95});
    for(let z=a+.3;z<b-.2;z+=.24)s.near.box(.09,2.7,.09,'timber',0x4a3a33,{x:x1-T_+.9,y:Y,z});s.far.box(.08,2.7,l,'timber',0x3a2f2a,{x:x1-T_+.9,y:Y,z:m});c.world.addWall(s.out([x1-T_+.9,a+.3]),s.out([x1-T_+.9,b-.2]),Y-.5,Y+2.7)}
  for(const e of[-1,1]){const x=x1-T_/2,z=gate+e*4.2;s.all.box(4.4,2.5,.3,'plaster',0xe9e6dd,{x,y:Y,z});c.world.addPoly(([[x-2.2,z-.15],[x+2.2,z-.15],[x+2.2,z+.15],[x-2.2,z+.15]] as Pt[]).map(s.out),Y-.5,Y+2.5)}
  s.done()}
/** Sengkang Floating Wetland: the mangosteen shelter and orange seats on their floating deck. */
export function mangosteen(c:Ctx){const s=new Site(c,3216.1,-12250.2,0,220,0),Y=.62,A=s.all,N=s.near,deckP=([[3209.5,-12246.5],[3214,-12241.2],[3224,-12241.8],[3232,-12256],[3228,-12263],[3211.5,-12256.5]] as Pt[]).map(s.loc),f=Math.atan2(-3,6.5);
  A.prism(deckP,Y-.45,Y,'plaster',0x4a4644);A.cap(deckP,Y+.02,'timber',0x9a8791);s.floor(deckP,Y+.02);
  /* The fruit is round above and nearly upright at its foot. Its mouth is a tall round arch: the skin is cut from the arch upwards, so the edge is clean and shows how thick the shell is. */
  const r=2.9,C=1.7,D=.72,FOOT=-.62,PURPLE=0x6e6aa8,CREAM=0xe9dfcd,at=(d:number,e:number,R:number):V3=>{const k=Math.cos(e)*(e<0?1+.16*Math.pow(e/FOOT,2):1);return[Math.cos(f+d)*k*R,Y+C+Math.sin(e)*R,Math.sin(f+d)*k*R]},
    rim=(u:number)=>{const a=u*Math.PI;return{d:-D*Math.cos(a),e:Math.asin(lin(Math.sin(FOOT),.47,Math.pow(Math.sin(a),.8)))}},from=(u:number)=>u<.36?rim(u/.36):{d:lin(D,Math.PI*2-D,(u-.36)/.64),e:FOOT},
    shell=(m:Model,R:number,nu:number,nv:number,col:number,flip:boolean)=>m.surf(nu,nv,(u,v)=>{const q=from(u);return at(q.d,lin(q.e,1.56,v),R)},'skin',col,{flip});
  shell(N,r,60,16,PURPLE,true);shell(N,r-.17,40,10,CREAM,false);N.surf(26,1,(u,v)=>{const q=rim(u);return at(q.d,q.e,r-.17*v)},'skin',CREAM,{flip:true});shell(s.far,r,18,6,PURPLE,true);shell(s.far,r-.17,12,3,CREAM,false);
  // Inside: a raised floor with a seat along the back, and a cluster of small round holes in the wall.
  {const ring=(R:number)=>Array.from({length:22},(_,i):Pt=>{const a=f+i/22*Math.PI*2;return[Math.cos(a)*R,Math.sin(a)*R]});const floor=clip(ring(2.6),-Math.cos(f),-Math.sin(f),-1.75),seat=clip(ring(2.55),-Math.cos(f),-Math.sin(f),.9);
    A.prism(floor,Y,Y+.16,'skin',0xdccfc2);s.floor(floor,Y+.16);
    A.prism(seat,Y+.1,Y+.55,'skin',0xe6d8cc);s.floor(seat,Y+.55);
    for(let i=0;i<9;i++){const p=at(Math.PI+(rnd(i)-.5)*.75,.02+.42*rnd(i+4),r-.19);N.add(new T.CircleGeometry(.05,7).rotateY(Math.PI/2-f),'skin',0x3a3431,{x:p[0],y:p[1],z:p[2]})}}
  // Five thick leaves lie over the top like cushions, and a stalk stands up between them.
  for(let k=0;k<5;k++){const a0=k*Math.PI*.4+.3,leaf=(m:Model,nu:number,nv:number)=>m.surf(nu,nv,(u,v)=>{const q=v*2-1,w=.74*Math.sqrt(Math.max(0,1-Math.pow(Math.max(0,(u-.42)/.58),2.4))),ph=.06+u*(.98-.1*q*q),az=a0+q*w*(1-.12*u),R=r+.02+.36*Math.pow(Math.max(0,1-Math.pow(Math.abs(q),3.2)),.5)*Math.pow(Math.max(0,1-Math.pow(u,5)),.5);return[Math.sin(ph)*Math.cos(az)*R,Y+C+Math.cos(ph)*R,Math.sin(ph)*Math.sin(az)*R]},'skin',k&1?0x2a8a6c:0x258064,{flip:true});leaf(N,12,12);leaf(s.far,4,4)}
  A.cyl(.17,.1,.55,'skin',0x2a7d62,{y:Y+C+r+.22},8);A.cyl(.24,.2,.09,'skin',0x2a7d62,{y:Y+C+r+.76},8);
  {const P:Pt[]=Array.from({length:14},(_,i)=>{const a=f+.75+i/13*(Math.PI*2-1.5);return[Math.cos(a)*2.4,Math.sin(a)*2.4]});for(let i=0;i<13;i++)c.world.addWall(s.out(P[i]),s.out(P[i+1]),Y-1,Y+3,false)}
  // Orange halves to sit on: some open side up, some lying on it, and one painted on the boards.
  const ORANGE=0xc96f4e,slice=(x:number,z:number,y:number,R:number)=>{N.cyl(R,R,.03,'plaster',0xf0e6d8,{x,y,z},22);for(let i=0;i<9;i++){const a=i/9*6.283+.35,b=a+.58;N.tri([x+Math.cos(a+.29)*R*.14,y+.045,z+Math.sin(a+.29)*R*.14],[x+Math.cos(b)*R*.9,y+.045,z+Math.sin(b)*R*.9],[x+Math.cos(a)*R*.9,y+.045,z+Math.sin(a)*R*.9],'plaster',ORANGE)}};
  slice(3.4,6,Y+.01,1.9);for(const[x,z,up]of[[5.6,-1.6,1],[7.6,.6,0],[8.4,-4.8,1],[6.1,-5.5,0],[8.1,-7.5,1]]){if(up){N.lathe([[.15,0],[.6,.16],[.82,.42],[.86,.5]],'plaster',ORANGE,{x,y:Y+.02,z},14);slice(x,z,Y+.5,.84)}else N.lathe([[.86,0],[.8,.2],[.55,.42],[0,.52]],'plaster',ORANGE,{x,y:Y+.02,z},14);s.far.cyl(up?.3:.84,up?.84:.3,.5,'plaster',ORANGE,{x,y:Y+.02,z},7);s.post(x,z,.85,Y+.54)}
  for(const[x,z]of deckP){A.cyl(.2,.2,4.6,'concrete',0x9aa6aa,{x,y:-1.6,z},10);A.cyl(.23,.02,.45,'plaster',0xf2f0ea,{x,y:3,z},10)}
  // The floating walk climbs to a T. The short western arm ends on a lookout.
  const west:Pt=[3112.5,-12300.3],bend:Pt=[3232.1,-12293.1],east:Pt=[3320.7,-12280.6];
  const rail=(a:V3,b:V3,last=false)=>{
    const n=Math.ceil(Math.hypot(b[0]-a[0],b[2]-a[2])/.32);
    for(let i=0;i<n+Number(last);i++){
      const x=lin(a[0],b[0],i/n),y=lin(a[1],b[1],i/n),z=lin(a[2],b[2],i/n);
      N.bar([x,y,z],[x,y+1.1,z],.014,'metal',0x8d9496,3)
    }
    for(const h of[.12,1.1])N.beam([a[0],a[1]+h,a[2]],[b[0],b[1]+h,b[2]],.07,.05,'metal',0x8d9496);
    s.far.bar([a[0],a[1]+1,a[2]],[b[0],b[1]+1,b[2]],.05,'metal',0x8d9496,3)
  };
  const walk=(w:ReturnType<typeof wayOf>,gate:(t:number,e:number)=>boolean)=>{
    deck(A,w,2.4,.3,['timber',0x9a8791],['plaster',0x5a5552]);
    walkOn(s,w,2.4,{gate,exact:true});
    const n=w.p.length-1;
    for(const e of[-1,1])for(let i=0;i<n;i++)if(!gate((i+.5)/n,e)){
      rail(on(w,i/n,e*1.15),on(w,(i+1)/n,e*1.15),i===n-1||gate((i+1.5)/n,e))
    }
  };
  // The west bank runs about 11 m past the start of the timber. Descend at 1 in 13 to clear it.
  const g0=c.ground(...west)+.04,g1=c.ground(...east)+.05;
  const span=dist(bend,east),ux=(east[0]-bend[0])/span,uz=(east[1]-bend[1])/span;
  const line:Pt[]=[west,[3214.9,-12242.7],[3220.5,-12242.9],[3225.9,-12250.2],[bend[0]-uz*1.15,bend[1]+ux*1.15]];
  const L=lineLength(line),w=wayOf(line.map(s.loc),2.4,t=>{
    const d=t*L;
    return d<28?lin(g0,Y,d/28):d<136?Y:lin(Y,3.2,(d-136)/(L-136))
  });
  walk(w,t=>t*w.L>108&&t*w.L<136);
  // Leave the south rail open at the ramp and both rails clear of the park connector.
  const cross=wayOf([s.loc([bend[0]-6*ux,bend[1]-6*uz]),s.loc(east)],1.2,t=>{
    const u=Math.max(0,(t*(span+6)-7.2)/(span-1.2));
    return lin(3.2,g1,u)+.35*Math.sin(2*Math.PI*u)
  });
  walk(cross,(t,e)=>t*cross.L>cross.L-2.4||e>0&&Math.abs(t*cross.L-6)<1.2);
  for(let d=12;d<cross.L-4;d+=11)for(const e of[-.7,.7]){
    const [x,y,z]=on(cross,d/cross.L,e);A.cyl(.2,.2,y+1.6,'concrete',0x9aa6aa,{x,y:-1.8,z},6,true)
  }
  // Mapped pier w159128317. The two ends of the open rail meet the bridge.
  const lookout=([[3226.7,-12292.7],[3227.3,-12291.3],[3217.3,-12292.5],[3218,-12297.6],[3226.2,-12296.5],[3226.4,-12295.1]] as Pt[]).map(s.loc);
  A.prism(lookout,2.9,3.21,'plaster',0x5a5552);A.cap(lookout,3.22,'timber',0x9a8791);s.floor(lookout,3.22);
  for(let i=1;i<lookout.length;i++){
    const a=lookout[i-1],b=lookout[i];
    rail([a[0],3.22,a[1]],[b[0],3.22,b[1]],i===lookout.length-1);c.world.addWall(s.out(a),s.out(b),2.8,4.32,false)
  }
  for(const i of[1,2,3,4])A.cyl(.2,.2,4.8,'concrete',0x9aa6aa,{x:lookout[i][0],y:-1.8,z:lookout[i][1]},6,true);
  // The deck's own rail leaves the walk free, on both sides of it.
  const free=(p:Pt)=>w.p.every((q,i)=>!i||segDist(p[0],p[1],w.p[i-1],q)>1.45);for(const i of[2,3,4]){const a=deckP[i],b=deckP[(i+1)%6],l=Math.hypot(b[0]-a[0],b[1]-a[1]),n=Math.round(l/.3),P=(k:number):Pt=>[lin(a[0],b[0],k/n),lin(a[1],b[1],k/n)];for(let k=0;k<n;k++){const p=P(k),q=P(k+1);if(!free(p)||!free(q))continue;N.bar([p[0],Y,p[1]],[p[0],Y+1.1,p[1]],.016,'metal',0x8d9496,3);N.beam([p[0],Y+1.1,p[1]],[q[0],Y+1.1,q[1]],.08,.06,'metal',0x8d9496);c.world.addWall(s.out(p),s.out(q),Y-.5,Y+1.1,false)}}
  s.done()}
