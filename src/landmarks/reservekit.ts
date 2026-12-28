import * as T from 'three';
import {Site,around,panel,lin,type Ctx,type Mat,type Model,type Pane,type Pt,type V3} from './util';import {area} from '../core/geo';
/* What the towers, decks and rocks of the nature reserves share: rails, flights, spiral stairs and quarried rock. */
export const PLAIN:Pane=[90,90,0,0];
export const dist=(a:Pt,b:Pt)=>Math.hypot(b[0]-a[0],b[1]-a[1]);
export const mix3=(a:V3,b:V3,t:number):V3=>[lin(a[0],b[0],t),lin(a[1],b[1],t),lin(a[2],b[2],t)];
/** `n` points on a circle, the first at angle `a` from +x towards +z. */
export const ring=(n:number,r:number,a=0,x=0,z=0):Pt[]=>Array.from({length:n},(_,i)=>{const t=a+i*2*Math.PI/n;return[x+Math.cos(t)*r,z+Math.sin(t)*r] as Pt});
/** A frame whose local x runs from a to b and whose heights are above the sea. */
export const between=(c:Ctx,a:Pt,b:Pt,cut:number)=>new Site(c,(a[0]+b[0])/2,(a[1]+b[1])/2,Math.atan2(b[1]-a[1],b[0]-a[0]),cut,0);
/** Rail along a line of floor points: handrail in `A`, posts, wires and upright bars in `N`. */
export function rail(A:Model,N:Model,l:V3[],o:{h?:number;col:number;top?:number;r?:number;post?:number;bars?:number;wires?:number[];mat?:Mat;w?:number;bar?:number}){const h=o.h??1.1,m=o.mat??'metal',r=o.r??.035;
  for(let i=1;i<l.length;i++){const a=l[i-1],b=l[i],L=Math.hypot(b[0]-a[0],b[1]-a[1],b[2]-a[2]);if(L<.02)continue;const up=(p:V3,y:number):V3=>[p[0],p[1]+y,p[2]];A.beam(up(a,h),up(b,h),r*2,r*1.6,m,o.top??o.col);for(const w of o.wires??[])N.beam(up(a,w),up(b,w),.022,.022,m,o.col);
    const n=Math.max(1,Math.round(L/(o.post??1.6)));for(let k=i===1?0:1;k<=n;k++){const p=mix3(a,b,k/n);N.box(o.w??.06,h,o.w??.06,m,o.col,{x:p[0],y:p[1],z:p[2],skip:'y'})}
    if(o.bars){const q=Math.max(1,Math.round(L/o.bars));for(let k=0;k<q;k++){const p=mix3(a,b,(k+.5)/q);N.box(o.bar??.018,h-.1,o.bar??.018,m,o.col,{x:p[0],y:p[1]+.06,z:p[2],skip:'y'})}}}}
/** A straight flight from a up to b: two strings and a dark soffit in `A`, open treads in `N`. */
export function flight(A:Model,N:Model,a:V3,b:V3,w:number,o:{col:number;tread?:number;rail?:Parameters<typeof rail>[3];mat?:Mat}){const L=Math.hypot(b[0]-a[0],b[2]-a[2])||1,x=-(b[2]-a[2])/L*w/2,z=(b[0]-a[0])/L*w/2,m=o.mat??'metal',ry=Math.atan2(b[0]-a[0],b[2]-a[2]),n=Math.max(2,Math.round(Math.abs(b[1]-a[1])/.18));
  for(const e of[-1,1]){const p:V3=[a[0]+x*e,a[1]-.1,a[2]+z*e],q:V3=[b[0]+x*e,b[1]-.1,b[2]+z*e];A.beam(p,q,.07,.28,m,o.col);if(o.rail)rail(A,N,[[p[0],a[1],p[2]],[q[0],b[1],q[2]]],o.rail)}
  A.quad([a[0]-x,a[1]-.16,a[2]-z],[a[0]+x,a[1]-.16,a[2]+z],[b[0]+x,b[1]-.16,b[2]+z],[b[0]-x,b[1]-.16,b[2]-z],panel,o.tread??o.col,[4,.28,0,0]);
  for(let k=0;k<n;k++){const p=mix3(a,b,(k+.5)/n);N.box(w,.05,.29,m,o.tread??o.col,{x:p[0],y:p[1]+.02,z:p[2],ry})}}
/** A winding stair or ramp round (x, z). `r1` may change with the turn. */
export function spiral(A:Model,N:Model,o:{x?:number;z?:number;r0:number;r1:number|((t:number)=>number);y0:number;y1:number;a0:number;turns:number;col:number;tread?:number;seg?:number;edge?:number;treads?:boolean;rail?:Parameters<typeof rail>[3];inner?:boolean}){
  const X=o.x??0,Z=o.z??0,R=typeof o.r1==='function'?o.r1:()=>o.r1 as number,n=Math.max(6,Math.ceil(Math.abs(o.turns)*(o.seg??16))),e=o.edge??.24,P=(t:number,r:number,h:number):V3=>{const a=o.a0+t*o.turns*2*Math.PI;return[X+Math.cos(a)*r,lin(o.y0,o.y1,t)+h,Z+Math.sin(a)*r]},rm=(t:number)=>(o.r0+R(t))/2,uv=(u:number,v:number):[number,number]=>[(v-.5)*(R(u)-o.r0),u*Math.abs(o.turns)*2*Math.PI*rm(u)];
  A.surf(n,1,(u,v)=>P(u,lin(o.r0,R(u),v),-.07),panel,o.tread??o.col,{uv,pane:[6,.3,0,0]});A.surf(n,1,(u,v)=>P(u,R(u),-e+v*(e+.02)),panel,o.col,{pane:PLAIN});if(o.r0>.6)A.surf(n,1,(u,v)=>P(u,o.r0,-e+v*(e+.02)),panel,o.col,{pane:PLAIN});
  if(o.treads!==false){const k=Math.max(4,Math.round(Math.abs(o.y1-o.y0)/.18));for(let i=0;i<k;i++){const t=(i+.5)/k,p=P(t,rm(t),0),a=o.a0+t*o.turns*2*Math.PI;N.box(R(t)-o.r0,.05,.32,'metal',o.tread??o.col,{x:p[0],y:p[1]-.03,z:p[2],ry:-a})}}
  if(o.rail){const l=(r:(t:number)=>number)=>Array.from({length:n+1},(_,i)=>P(i/n,r(i/n),0));rail(A,N,l(t=>R(t)-.04),o.rail);if(o.inner)rail(A,N,l(()=>o.r0+.04),o.rail)}}
const h3=(x:number,y:number,z:number)=>{const s=Math.sin(x*127.1+y*311.7+z*74.7)*43758.5453;return s-Math.floor(s)};
/** Smooth noise, 0 to 1. */
export function noise(x:number,y:number,z=0){const i=Math.floor(x),j=Math.floor(y),k=Math.floor(z),e=(t:number)=>t*t*(3-2*t),u=e(x-i),v=e(y-j),w=e(z-k),q=(c:number)=>lin(lin(h3(i,j,k+c),h3(i+1,j,k+c),u),lin(h3(i,j+1,k+c),h3(i+1,j+1,k+c),u),v);return lin(q(0),q(1),w)}
export const rnd=(i:number,k=0)=>h3(i*1.37+3.1,k*2.11+7.7,i*.31+k);
const C=new T.Color(),D=new T.Color();const blend=(a:number,b:number,t:number)=>C.set(a).lerp(D.set(b),Math.max(0,Math.min(1,t))).getHex();
/** The block of a broken face that (x, y) lies in: cells `w` wide and `h` tall, shuffled, `m` of them round the ring. Gives the block's own number, the way to its middle and how far the nearest crack is, all in cells. */
export function block(x:number,y:number,w:number,h:number,m:number,seed:number){const a=x/w,b=y/h,i=Math.floor(a),j=Math.floor(b);let f=9,g=9,id=0,dx=0,dy=0;
  for(let q=j-1;q<=j+1;q++)for(let p=i-1;p<=i+1;p++){const k=((p%m)+m)%m,u=p+.1+.8*h3(k,q,seed)-a,v=q+.1+.8*h3(k,q,seed+1)-b,d=u*u+v*v;if(d<f){g=f;f=d;id=h3(k,q,seed+2);dx=u;dy=v}else if(d<g)g=d}return{id,dx,dy,e:Math.sqrt(g)-Math.sqrt(f)}}
/** A sheet of broken rock from `at`. Each corner is nudged at random and each four-sided patch is cut along its shorter way across, so that nothing lines up. */
export function facets(M:Model,nu:number,nv:number,at:(u:number,v:number)=>V3,col:(u:number,v:number)=>number,seed:number,o:{flip?:boolean;ring?:boolean;U?:(t:number)=>number}={}){const V:V3[]=[],K:T.Color[]=[],pos:number[]=[],cs:number[]=[],who:number[]=[],f=new T.Color(),U=o.U??((t:number)=>t),L=(a:V3,b:V3)=>(a[0]-b[0])**2+(a[1]-b[1])**2+(a[2]-b[2])**2;
  for(let j=0;j<=nv;j++)for(let i=0;i<=nu;i++){const q=o.ring?i%nu:i,still=!o.ring&&(i===0||i===nu),u=U((q+(still?0:(h3(q,j,seed+80)-.5)*.72))/nu)+(i-q)/nu,v=j===0||j===nv?j/nv:(j+(h3(q,j,seed+81)-.5)*.6)/nv;V.push(at(u,v));K.push(new T.Color(col(u,v)))}
  for(let j=0;j<nv;j++)for(let i=0;i<nu;i++){const a=j*(nu+1)+i,b=a+1,c=a+nu+1,d=c+1,t=L(V[a],V[d])<L(V[b],V[c])?[[a,b,d],[a,d,c]]:[[a,b,c],[b,d,c]];
    for(const q of t){const r=o.flip?[q[0],q[2],q[1]]:q,tone=.92+.16*h3(i,j,q[1]);for(const x of r){who.push(x);pos.push(...V[x]);f.copy(K[r[0]]).lerp(K[r[1]],.33).lerp(K[r[2]],.33).lerp(K[x],.45).multiplyScalar(tone);cs.push(f.r,f.g,f.b)}}}
  // Edges are worn: each corner's light is part its own facet's, part that of the rock round it.
  const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(pos,3));g.setAttribute('color',new T.Float32BufferAttribute(cs,3));g.computeVertexNormals();const n=g.attributes.normal as T.BufferAttribute,sum=V.map(()=>new T.Vector3()),w=new T.Vector3(),z=new T.Vector3();
  who.forEach((x,i)=>sum[x].add(w.fromBufferAttribute(n,i)));who.forEach((x,i)=>{z.copy(sum[x]).normalize();w.fromBufferAttribute(n,i).lerp(z,.5).normalize();n.setXYZ(i,w.x,w.y,w.z)});M.add(g,'rock')}
/** Rough stones laid in uneven courses on one side of a wall. The line runs in local metres with the wall's foot as its height; `e` picks the side and `off` how far out the stones stand. */
export function rubble(M:Model,line:V3[],e:number,off:number,h:number,o:{rows?:number;len?:number;seed?:number;cols?:number[]}={}){const rows=o.rows??3,sd=o.seed??0,cols=o.cols??[0x5c5955,0x6f6b65,0x827c74,0x4b4844,0x6a635b,0x64605c],run=[0];for(let i=1;i<line.length;i++)run.push(run[i-1]+Math.hypot(line[i][0]-line[i-1][0],line[i][2]-line[i-1][2]));const L=run[run.length-1],n=Math.round(L/(o.len??.55)),pos:number[]=[],cs:number[]=[],c=new T.Color();
  const P=(d:number,y:number,k:number):V3=>{const D=Math.max(0,Math.min(L,d));let i=1;while(i<line.length-1&&run[i]<D)i++;const a=line[i-1],b=line[i],w=run[i]-run[i-1]||1,t=(D-run[i-1])/w;return[lin(a[0],b[0],t)-(b[2]-a[2])/w*e*k,lin(a[1],b[1],t)+y,lin(a[2],b[2],t)+(b[0]-a[0])/w*e*k]},Y=(r:number,d:number)=>h*(r/rows)+(r&&r<rows?(noise(d*1.4,r*3.1,sd)-.5)*h*.3:0),X=(j:number,r:number)=>j<=0?0:j>=n?L:(j+(r&1?.5:0)+(h3(j,r,sd+5)-.5)*.7)*L/n;
  const face=(q:V3[],out:V3,col:T.Color)=>{const[a,b,d]=[q[0],q[1],q[2]],u=[b[0]-a[0],b[1]-a[1],b[2]-a[2]],v=[d[0]-a[0],d[1]-a[1],d[2]-a[2]],s=(u[1]*v[2]-u[2]*v[1])*out[0]+(u[2]*v[0]-u[0]*v[2])*out[1]+(u[0]*v[1]-u[1]*v[0])*out[2]>0;for(const i of s?[0,1,2,0,2,3]:[0,2,1,0,3,2]){pos.push(...q[i]);cs.push(col.r,col.g,col.b)}};
  for(let r=0;r<rows;r++)for(let j=r&1?-1:0;j<n;j++){const d0=X(j,r)+(j<0?0:.012),d1=X(j+1,r)-.012;if(d1-d0<.08)continue;const g=.012,q:[number,number][]=[[d0,Y(r,d0)+g],[d1,Y(r,d1)+g],[d1,Y(r+1,d1)-g],[d0,Y(r+1,d0)-g]],k=off+.02+.075*h3(j,r,sd+6),mx=(d0+d1)/2,my=(q[0][1]+q[2][1])/2,lo=q.map(p=>P(p[0],p[1],off-.04)),hi=q.map((p,i)=>P(lin(p[0],mx,.1+.16*h3(j*4+i,r,sd+8)),lin(p[1],my,.1+.2*h3(j*4+i,r,sd+9)),k)),m=P(mx,my,off-.3);
    c.set(cols[Math.floor(h3(j,r,sd+7)*cols.length)]).multiplyScalar(.85+.3*h3(j,r,sd+11));face(hi,[hi[0][0]-m[0],hi[0][1]-m[1],hi[0][2]-m[2]].map((_,i)=>P(mx,my,1)[i]-P(mx,my,0)[i]) as V3,c);for(let i=0;i<4;i++){const a=(i+1)%4,z=[lo[i],lo[a],hi[a],hi[i]],mid=[0,1,2].map(x=>(z[0][x]+z[1][x]+z[2][x]+z[3][x])/4-m[x]) as V3;face(z,mid,c)}}
  const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(pos,3));g.setAttribute('color',new T.Float32BufferAttribute(cs,3));M.add(g,'rock')}
/** A quarried rock: a ring at its foot, in local metres, drawn in towards `mid` as it rises. `inset` and `top` are given by the foot point. Tall leaning blocks stand in and out of the face, with dark cracks between them and light and dark
    streaks that run down it. Most columns are spent on the part of the ring in `see`. Returns the face, u round the ring and v upwards, and the top, u round and t from the rim to the middle. */
export function crag(near:Model,far:Model,foot:Pt[],mid:Pt,o:{base:(p:Pt)=>number;top:(p:Pt)=>number;inset:(p:Pt)=>number;nu:number;nv:number;/** Columns and rows from afar. */far:[number,number];seed:number;rough?:number;/** Size of the blocks. */grain?:number;see?:[number,number];pale?:number;/** Where round the ring a white vein runs down, and how wide. */vein?:[number,number];cols?:[number,number,number,number];cap?:number;/** Height of the top in the middle. */peak?:number}){
  const N=720,ringed=around(foot,N),len=ringed[1].d*N,k=o.rough??1,G=o.grain??1,[base,pale,warm,dark]=o.cols??[0x5f5b59,0xc2beb6,0x70604f,0x2b2927],flip=area(foot)>0,wrap=(u:number)=>((u%1)+1)%1,
    S=(u:number):Pt=>{const x=wrap(u)*N,i=Math.floor(x),a=ringed[i%N].p,b=ringed[(i+1)%N].p;return[lin(a[0],b[0],x-i),lin(a[1],b[1],x-i)]},cells=(w:number)=>{const m=Math.max(3,Math.round(len/(w*G)));return[len/m,m]},[w1,m1]=cells(7.5),[w2,m2]=cells(2.9);
  const parts=(u:number,v:number)=>{const p=S(u),y=lin(o.base(p),o.top(p),v),s=wrap(u)*len+y*.42+(noise(p[0]*.12,y*.11,p[1]*.12+o.seed)-.5)*11*G;return{p,y,a:block(s,y,w1,19*G,m1,o.seed),b:block(s,y,w2,6*G,m2,o.seed+7)}};
  const at=(u:number,v:number):V3=>{const{p,y,a,b}=parts(u,v),d=dist(p,mid)||1,ox=(p[0]-mid[0])/d,oz=(p[1]-mid[1])/d,/* Relief stands out square to the face, taken over ten metres of it. */a0=S(u-5/len),b0=S(u+5/len),tl=(dist(a0,b0)||1)*(flip?1:-1),nx=(b0[1]-a0[1])/tl,nz=-(b0[0]-a0[0])/tl,i=o.inset(p)*Math.pow(v,1.2),
      g=((noise(p[0]*.055,y*.05,p[1]*.055+o.seed)-.5)*6+G*((a.id-.5)*3.4+a.dx*(a.id>.5?2.4:-1.8)+a.dy*1.4+(b.id-.5)*1.3+b.dx*(b.id>.45?1:-.8)+b.dy*.9-(a.e<.1?.9:0)-(b.e<.08?.4:0)))*k*(.35+.65*Math.min(1,v*5));
    return[p[0]-ox*i+nx*g,y+(v>.9?(noise(p[0]*.12,3,p[1]*.12+o.seed)-.5)*5*k*(v-.9)*10:0),p[1]-oz*i+nz*g]};
  const col=(u:number,v:number)=>{const{p,y,a,b}=parts(u,v),sx=p[0]/G,sz=p[1]/G,run=(noise(sx*.6,y*.03/G,sz*.6+o.seed+20)-.5)*1.7+.5,wet=(noise(sx*.85,y*.025/G,sz*.85+o.seed+60)-.5)*1.5+.5,near=o.vein?Math.exp(-(((wrap(u)-o.vein[0]-(v-.4)*.03)/o.vein[1])**2)):0,big=noise(sx*.06,y*.05/G,sz*.06+o.seed+31);
    let c=blend(base,dark,(.5-b.id)*.75+(.45-a.id)*.35);c=blend(c,pale,(b.id-.72)*1.1);c=blend(c,warm,(big-.5)*2.4*(1.1-v*.6));c=blend(c,pale,(run-(1-(o.pale??.4)))*3.2*(1.15-v*.65)+near*1.5*(run+.15)*(1.1-v));c=blend(c,dark,(wet-.6)*2.8);if(a.e<.12||b.e<.1)c=blend(c,dark,.6);return blend(c,0x49542f,(v-.78)*3.2*noise(sx*.2,1,sz*.2+o.seed+50))};
  const peak=o.peak??Math.max(...foot.map(o.top))+1.5*k,lid=(u:number,t:number):V3=>{const p=at(u,1),x=lin(p[0],mid[0],t),z=lin(p[2],mid[1],t);return[x,lin(p[1]-.05,peak,Math.sin(t*Math.PI/2))+(noise(x*.16,z*.16,o.seed)-.5)*2.4*k*Math.sin(t*Math.PI)*(1-t),z]};
  // Columns crowd where the face is seen.
  const[e0,e1]=o.see??[0,1],sw=e1-e0,U=(t:number)=>sw>=1?t:t<.76?e0+sw*t/.76:e1+(1-sw)*(t-.76)/.24;
  for(const[M,nu,nv]of[[near,o.nu,o.nv],[far,o.far[0],o.far[1]]] as [Model,number,number][]){
    facets(M,nu,nv,at,col,o.seed,{flip,ring:true,U});M.surf(Math.round(nu/3),4,(u,t)=>lid(U(u),t),'turf',o.cap??0x4d5a30,{flip})}
  return{at,lid}}
