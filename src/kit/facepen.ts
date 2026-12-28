import * as T from 'three';
import type {Pt} from '../core/types';
/* Writes building faces straight into flat arrays that are reused from one building to the next, so a worker can build a whole
   district without making garbage. Set the look on `pen`, then draw. Every face carries every facade attribute. */
export const STYLES=['glass','grid','bands','punched','shophouse','hdb','blank','fins',
  'corridor','corrfar','hdbback','hdbnew','condo','landed','shopold','school','factory','mall',
  'gable','void','paint','tile','metal','solar','ac','cloth','flat','deck','shutter','rail','lowrise','shopfront'] as const;
export type StyleName=typeof STYLES[number];
export const styleId=Object.fromEntries(STYLES.map((s,i)=>[s,i])) as Record<StyleName,number>;
let cap=0,P!:Float32Array,N!:Float32Array,U!:Float32Array,A!:Float32Array,B!:Float32Array,C!:Float32Array,G!:Float32Array,n=0;
const more=(a:Float32Array|undefined,s:number)=>{const b=new Float32Array(cap*s);if(a)b.set(a);return b};
function grow(){cap=cap?cap*2:1<<15;P=more(P,3);N=more(N,3);U=more(U,2);A=more(A,4);B=more(B,4);C=more(C,3);G=more(G,3)}
/** `v` is the night signature on the first eight styles and the paint scheme on the rest, 0 to 7. */
export const pen={st:0,v:0,fh:3,bay:3,seed:0,L:1,H:1,gh:0,lit:0,r:1,g:1,b:1,ar:0,ag:0,ab:0};
const lin=new Map<number,[number,number,number]>(),tmp=new T.Color();
const rgb=(h:number)=>{let c=lin.get(h);if(!c){tmp.set(h);lin.set(h,c=[tmp.r,tmp.g,tmp.b])}return c};
export const begin=()=>{n=0;pen.v=0;pen.lit=0;cuts.length=0};
/** Small things drawn inside `f` (letters, stools, crates, plates) go to a mesh of their own, so a page can leave them out from afar and cast no shadows from them. */
let dropSmall=false;/** Phones may omit shopfront micro-clutter (crates, stacked stools, small cards) while keeping walls, awnings, windows and main fascia boards. */export const setDropSmall=(v:boolean)=>{dropSmall=v};
const cuts:number[]=[];let depth=0;export function small(f:()=>void){if(dropSmall)return;const a=n;depth++;f();if(!--depth&&n>a){if(cuts.length&&cuts[cuts.length-1]===a)cuts[cuts.length-1]=n;else cuts.push(a,n)}}
export function look(style:StyleName,wall:number,shade=1,v=0){const c=rgb(wall);pen.st=styleId[style];pen.v=v;pen.r=c[0]*shade;pen.g=c[1]*shade;pen.b=c[2]*shade}
export function accent(h:number){const c=rgb(h);pen.ar=c[0];pen.ag=c[1];pen.ab=c[2]}
export function vert(x:number,y:number,z:number,nx:number,ny:number,nz:number,u:number,w:number){if(n===cap)grow();const i=n*3,j=n*4,k=n*2;n++;
  P[i]=x;P[i+1]=y;P[i+2]=z;N[i]=nx;N[i+1]=ny;N[i+2]=nz;U[k]=u<0?0:u;U[k+1]=w<0?0:w;A[j]=pen.st+pen.v*.05;A[j+1]=pen.fh;A[j+2]=pen.bay;A[j+3]=pen.seed;B[j]=pen.L;B[j+1]=pen.H;B[j+2]=pen.gh;B[j+3]=pen.lit;
  C[i]=pen.r;C[i+1]=pen.g;C[i+2]=pen.b;G[i]=pen.ar;G[i+1]=pen.ag;G[i+2]=pen.ab}
/** The building, or with `tiny` only the small things in it; null when there are none. */
export function finish(tiny:true):T.BufferGeometry|null;export function finish(tiny?:false):T.BufferGeometry;
export function finish(tiny=false):T.BufferGeometry|null{if(!cap)grow();const runs:number[]=[];let m=0;if(tiny)runs.push(...cuts);else{let e=0;for(let i=0;i<cuts.length;i+=2){if(cuts[i]>e)runs.push(e,cuts[i]);e=cuts[i+1]}if(n>e)runs.push(e,n)}for(let i=0;i<runs.length;i+=2)m+=runs[i+1]-runs[i];if(tiny&&!m)return null;
  const g=new T.BufferGeometry(),a=(k:string,d:Float32Array,s:number)=>{const o=new Float32Array(m*s);let p=0;for(let i=0;i<runs.length;i+=2){o.set(d.subarray(runs[i]*s,runs[i+1]*s),p);p+=(runs[i+1]-runs[i])*s}g.setAttribute(k,new T.BufferAttribute(o,s))};a('position',P,3);a('normal',N,3);a('uv',U,2);a('fa',A,4);a('fb',B,4);a('color',C,3);a('gl',G,3);return g}
/** One straight wall seen from outside: `t` runs along it, `n` points out. Depths are positive outwards. */
export interface Face{x:number;z:number;tx:number;tz:number;nx:number;nz:number;L:number}
export const face=(a:Pt,b:Pt):Face=>{const L=Math.hypot(b[0]-a[0],b[1]-a[1])||1e-6,tx=(b[0]-a[0])/L,tz=(b[1]-a[1])/L;return{x:a[0],z:a[1],tx,tz,nx:tz,nz:-tx,L}};
/** A free-standing frame round a point, for boxes on roofs. `u` runs along the heading (c,s). */
export const frameAt=(x:number,z:number,c:number,s:number):Face=>({x,z,tx:c,tz:s,nx:s,nz:-c,L:1});
let base=0;/** Heights in `v` are measured from here. */export const setBase=(y:number)=>{const was=base;base=y;return was};
const at=(f:Face,u:number,d:number,y:number,nx:number,ny:number,nz:number,pu:number,pv:number)=>vert(f.x+f.tx*u+f.nx*d,y,f.z+f.tz*u+f.nz*d,nx,ny,nz,pu,pv);
/** Upright, facing out. */
export function front(f:Face,u0:number,u1:number,y0:number,y1:number,d=0,uo=0){const v0=y0-base,v1=Math.min(y1-base,pen.H-.01),p=(u:number,y:number,v:number)=>at(f,u,d,y,f.nx,0,f.nz,u-uo,v);p(u0,y0,v0);p(u0,y1,v1);p(u1,y1,v1);p(u0,y0,v0);p(u1,y1,v1);p(u1,y0,v0)}
export function back(f:Face,u0:number,u1:number,y0:number,y1:number,d=0){const p=(u:number,y:number)=>at(f,u,d,y,-f.nx,0,-f.nz,u,y-base);p(u0,y0);p(u1,y0);p(u1,y1);p(u0,y0);p(u1,y1);p(u0,y1)}
export function top(f:Face,u0:number,u1:number,d0:number,d1:number,y:number){const p=(u:number,d:number)=>at(f,u,d,y,0,1,0,u-u0,d-d0);p(u0,d0);p(u1,d0);p(u1,d1);p(u0,d0);p(u1,d1);p(u0,d1)}
export function under(f:Face,u0:number,u1:number,d0:number,d1:number,y:number){const p=(u:number,d:number)=>at(f,u,d,y,0,-1,0,u-u0,d-d0);p(u0,d0);p(u0,d1);p(u1,d1);p(u0,d0);p(u1,d1);p(u1,d0)}
/** Upright, facing along the wall: `s` 1 forwards, -1 backwards. */
export function side(f:Face,u:number,d0:number,d1:number,y0:number,y1:number,s:1|-1){const p=(d:number,y:number)=>at(f,u,d,y,f.tx*s,0,f.tz*s,d-d0,y-base);if(s>0){p(d0,y0);p(d1,y0);p(d1,y1);p(d0,y0);p(d1,y1);p(d0,y1)}else{p(d0,y0);p(d0,y1);p(d1,y1);p(d0,y0);p(d1,y1);p(d1,y0)}}
/** A box standing on a wall or a roof. Leave out faces nobody sees: f front, b back, s sides, t top, u underside. */
export function block(f:Face,u0:number,u1:number,d0:number,d1:number,y0:number,y1:number,faces='fst'){if(faces.includes('f'))front(f,u0,u1,y0,y1,d1,u0);if(faces.includes('b'))back(f,u0,u1,y0,y1,d0);if(faces.includes('s')){side(f,u0,d0,d1,y0,y1,-1);side(f,u1,d0,d1,y0,y1,1)}if(faces.includes('t'))top(f,u0,u1,d0,d1,y1);if(faces.includes('u'))under(f,u0,u1,d0,d1,y0)}
/** Any four points in order round the face, with their own surface coordinates. The normal comes from the points. */
export function quad(a:number[],b:number[],c:number[],d:number[],ua:Pt,ub:Pt,uc:Pt,ud:Pt){const x1=b[0]-a[0],y1=b[1]-a[1],z1=b[2]-a[2],x2=c[0]-a[0],y2=c[1]-a[1],z2=c[2]-a[2];let nx=y1*z2-z1*y2,ny=z1*x2-x1*z2,nz=x1*y2-y1*x2;const l=Math.hypot(nx,ny,nz)||1;nx/=l;ny/=l;nz/=l;const v=(p:number[],q:Pt)=>vert(p[0],p[1],p[2],nx,ny,nz,q[0],q[1]);v(a,ua);v(b,ub);v(c,uc);v(a,ua);v(c,uc);v(d,ud)}
export function tri(a:number[],b:number[],c:number[],ua:Pt,ub:Pt,uc:Pt){const x1=b[0]-a[0],y1=b[1]-a[1],z1=b[2]-a[2],x2=c[0]-a[0],y2=c[1]-a[1],z2=c[2]-a[2];let nx=y1*z2-z1*y2,ny=z1*x2-x1*z2,nz=x1*y2-y1*x2;const l=Math.hypot(nx,ny,nz)||1;nx/=l;ny/=l;nz/=l;const v=(p:number[],q:Pt)=>vert(p[0],p[1],p[2],nx,ny,nz,q[0],q[1]);v(a,ua);v(b,ub);v(c,uc)}
export type Tris=[Pt,Pt,Pt][];
export function triangulate(o:Pt[],hs:Pt[][]):Tris{const all=[...o,...hs.flat()],vv=(r:Pt[])=>r.map(p=>new T.Vector2(p[0],p[1]));return T.ShapeUtils.triangulateShape(vv(o),hs.map(vv)).map(t=>{let[a,b,c]=t.map(i=>all[i]);if((b[0]-a[0])*(c[1]-a[1])-(b[1]-a[1])*(c[0]-a[0])>0)[b,c]=[c,b];return[a,b,c]})}
/** The same, with surface coordinates in metres along the building's own axes, so seams and gutters run with the walls. */
export function deck(t:Tris,y:number,o:{cx:number;cz:number;c:number;s:number;u:number;v:number}){for(const[a,b,c]of t)for(const p of[a,b,c]){const x=p[0]-o.cx,z=p[1]-o.cz;vert(p[0],y,p[1],0,1,0,x*o.c+z*o.s+o.u,-x*o.s+z*o.c+o.v)}}
export function sheet(t:Tris,y:number,up:boolean){const s=up?1:-1;for(const[a,b,c]of t)for(const p of up?[a,b,c]:[a,c,b])vert(p[0],y,p[1],0,s,0,0,0)}
/* Painted numbers, as strokes. No canvas, so a worker can do it. Letters only as far as block numbers use them. */
const K:Record<string,number[][]>={'0':[[0,.25,0,.75,.1,.93,.3,1,.5,.93,.6,.75,.6,.25,.5,.07,.3,0,.1,.07,0,.25]],'1':[[.12,.8,.36,1,.36,0]],'2':[[0,.78,.1,.94,.3,1,.5,.93,.6,.75,.54,.55,0,0,.62,0]],'3':[[.02,.9,.3,1,.52,.92,.58,.76,.5,.6,.28,.54,.52,.46,.62,.27,.52,.07,.3,0,0,.1]],'4':[[.46,0,.46,1,0,.3,.64,.3]],'5':[[.56,1,.08,1,.04,.56,.3,.63,.52,.55,.61,.33,.52,.08,.28,0,0,.09]],
  '6':[[.54,.93,.3,1,.1,.85,0,.5,0,.28,.1,.07,.3,0,.5,.07,.6,.28,.5,.5,.3,.58,.1,.5,0,.3]],'7':[[0,1,.62,1,.2,0]],'8':[[.3,.54,.08,.64,.05,.8,.14,.95,.3,1,.46,.95,.55,.8,.52,.64,.3,.54,.06,.42,0,.24,.1,.06,.3,0,.5,.06,.6,.24,.54,.42,.3,.54]],'9':[[.06,.07,.3,0,.5,.15,.6,.5,.6,.72,.5,.93,.3,1,.1,.93,0,.72,.1,.5,.3,.42,.5,.5,.6,.7]],
  A:[[0,0,.3,1,.6,0],[.11,.34,.49,.34]],B:[[0,0,0,1,.36,1,.52,.9,.52,.66,.36,.54,0,.54],[.36,.54,.58,.42,.58,.14,.38,0,0,0]],C:[[.58,.84,.42,1,.18,1,0,.78,0,.22,.18,0,.42,0,.58,.16]],D:[[0,0,0,1,.32,1,.58,.76,.58,.24,.32,0,0,0]],E:[[.56,1,0,1,0,0,.56,0],[0,.52,.46,.52]],F:[[.56,1,0,1,0,0],[0,.52,.46,.52]],
  G:[[.58,.84,.42,1,.18,1,0,.78,0,.22,.18,0,.42,0,.6,.16,.6,.46,.34,.46]],H:[[0,0,0,1],[.6,0,.6,1],[0,.52,.6,.52]],I:[[.3,0,.3,1]],J:[[.5,1,.5,.2,.36,0,.14,0,0,.18]],K:[[0,0,0,1],[.58,1,0,.42],[.2,.6,.6,0]],L:[[0,1,0,0,.54,0]],M:[[0,0,0,1,.33,.3,.66,1,.66,0]],N:[[0,0,0,1,.6,0,.6,1]],O:[[.18,0,0,.22,0,.78,.18,1,.44,1,.62,.78,.62,.22,.44,0,.18,0]],
  P:[[0,0,0,1,.4,1,.58,.86,.58,.62,.4,.48,0,.48]],Q:[[.18,0,0,.22,0,.78,.18,1,.44,1,.62,.78,.62,.22,.44,0,.18,0],[.38,.24,.66,-.06]],R:[[0,0,0,1,.4,1,.58,.86,.58,.64,.4,.5,0,.5],[.3,.5,.6,0]],S:[[.56,.86,.4,1,.18,1,.02,.86,.02,.66,.16,.54,.44,.46,.58,.34,.58,.14,.42,0,.18,0,0,.14]],T:[[0,1,.62,1],[.31,1,.31,0]],U:[[0,1,0,.2,.16,0,.44,0,.6,.2,.6,1]],V:[[0,1,.31,0,.62,1]],W:[[0,1,.16,0,.35,.7,.54,0,.7,1]],
  X:[[0,1,.6,0],[.6,1,0,0]],Y:[[0,1,.31,.5,.62,1],[.31,.5,.31,0]],Z:[[0,1,.6,1,0,0,.6,0]],'&':[[.62,0,.1,.72,.12,.92,.28,1,.42,.9,.4,.72,.06,.36,.04,.14,.2,0,.4,.04,.62,.36]],"'":[[.3,1,.27,.76]],'-':[[.1,.46,.5,.46]],'.':[[.26,.03,.34,.03]],' ':[]};
/** Writes a number centred at `u`, readable from outside. Along a wall `u` runs right to left for the reader. */
export function digits(f:Face,text:string,u:number,y:number,h:number,d=.06){const t=[...text].filter(c=>K[c]),w=h*.86,W=(t.length-1)*w+h*.6,th=Math.max(h*.075,.028);let x=u+W/2;const p=(a:number,b:number)=>at(f,a,d,b,f.nx,0,f.nz,0,b-base);
  for(const c of t){for(const s of K[c])for(let i=0;i+3<s.length;i+=2){const ax=x-s[i]*h,ay=y+s[i+1]*h,bx=x-s[i+2]*h,by=y+s[i+3]*h,l=Math.hypot(bx-ax,by-ay)||1,ex=(bx-ax)/l*th*.6,ey=(by-ay)/l*th*.6,ox=-(by-ay)/l*th,oy=(bx-ax)/l*th;
    const q:[number,number][]=[[ax-ex+ox,ay-ey+oy],[bx+ex+ox,by+ey+oy],[bx+ex-ox,by+ey-oy],[ax-ex-ox,ay-ey-oy]];p(...q[0]);p(...q[1]);p(...q[2]);p(...q[0]);p(...q[2]);p(...q[3])}x-=w}}
