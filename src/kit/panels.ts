import * as T from 'three';
import type {Build} from './vehicles';
/* Parts that every vehicle body is made from: a rounded hull with wheel arches cut out of it, thin pieces that follow a curved panel
   (lamps, grilles, seams), and wheels. All measures in metres, nose towards -z, +x to the right. */
export interface Sf{r?:number;m?:number;g?:number;paint?:number;wheel?:[number,number]}
export type P3=[number,number,number];
/** Glow codes that carpaint.ts draws as lamps with optics behind a clear cover. */
export const TAIL=7,HEAD=8,GRILLE=9,PLATE=10,RIM=11,TYRE=12,SUNROOF=13,ROOF=14;
/** Adds a grid of points with smooth normals facing out from the middle of the vehicle. `st` notes where each point lies in a lamp. */
function sheet(b:Build,n:number,m:number,at:(i:number,j:number)=>P3,c:number,sf:Sf,st?:(i:number,j:number)=>P3){
  const v:number[]=[],I:number[]=[],q:number[]=[];for(let j=0;j<=m;j++)for(let i=0;i<=n;i++){v.push(...at(i,j));if(st)q.push(...st(i,j))}
  for(let j=0;j<m;j++)for(let i=0;i<n;i++){const a=j*(n+1)+i,d=a+n+1;I.push(a,a+1,d,a+1,d+1,d)}
  let g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(v,3));if(st)g.setAttribute('st',new T.Float32BufferAttribute(q,3));g.setIndex(I);g.computeVertexNormals();
  const N=g.attributes.normal;let s=0;for(let i=0;i<N.count;i++)s+=N.getX(i)*v[i*3]+N.getZ(i)*v[i*3+2];if(s<0){for(let i=0;i<I.length;i+=3){const t=I[i+1];I[i+1]=I[i+2];I[i+2]=t}g.setIndex(I);g.computeVertexNormals()}
  g=g.toNonIndexed();const o=b.x.length;b.add(g,c,sf);if(st){const a=g.attributes.st.array;for(let i=0;i<a.length;i++)b.x[o+i]=a[i]}}
/** A thin piece lying on a curved panel. `at` gives the panel for s and t from -1 to 1. `round` 2 is an oval, 8 nearly a rectangle.
    `asp` is width over height, which lamps need to draw round reflectors. */
export function patch(b:Build,at:(s:number,t:number)=>P3,ns:number,nt:number,out:number,c:number,sf:Sf,round=6,asp=2.6,edge=.001){const U=new T.Vector3(),V=new T.Vector3(),e=.04;
  const S=(i:number)=>Math.sin((i/ns*2-1)*Math.PI/2),K=(j:number)=>{const t=j/nt*2-1;return nt>3?Math.sign(t)*Math.pow(Math.abs(t),.55):t},put=(i:number,j:number):[number,number,boolean]=>{const s=S(i),h=ns<5?1:Math.max(.02,Math.pow(1-Math.pow(Math.min(1,Math.abs(s)),round),1/round));return[s,K(j)*h,i===0||j===0||i===ns||j===nt]};
  sheet(b,ns,nt,(i,j)=>{const[s,t,rim]=put(i,j),p=at(s,t),a=at(Math.min(1,s+e),t),a0=at(Math.max(-1,s-e),t),q=at(s,Math.min(1,t+e*2)),q0=at(s,Math.max(-1,t-e*2));U.set(a[0]-a0[0],a[1]-a0[1],a[2]-a0[2]);V.set(q[0]-q0[0],q[1]-q0[1],q[2]-q0[2]);U.cross(V).normalize();const k=(U.x*p[0]+U.z*p[2]<0?-1:1)*(rim?edge:out);return[p[0]+U.x*k,p[1]+U.y*k,p[2]+U.z*k]},c,sf,(sf.g??0)>6?(i,j)=>{const[s,t]=put(i,j);return[s,t,Math.min(4.9,asp)*.1]}:undefined)}
const U_=new T.Vector3(),V_=new T.Vector3();
/** A narrow ribbon along points on a panel: shut lines between doors, bonnet and boot. */
export function seam(b:Build,p:P3[],w:number,c:number,sf:Sf,out=.004){const v:number[]=[],D=new T.Vector3(),O=new T.Vector3(),W=new T.Vector3();const E=p.map((q,i)=>{const a=p[Math.max(0,i-1)],d=p[Math.min(p.length-1,i+1)];D.set(d[0]-a[0],d[1]-a[1],d[2]-a[2]).normalize();O.set(q[0],Math.abs(D.y)<.4&&Math.abs(q[0])<.7?2:0,Math.abs(q[0])<.6&&Math.abs(q[2])>1.9?q[2]:0).normalize();W.crossVectors(D,O).normalize();O.crossVectors(W,D).normalize();return[[q[0]+W.x*w/2+O.x*out,q[1]+W.y*w/2+O.y*out,q[2]+W.z*w/2+O.z*out],[q[0]-W.x*w/2+O.x*out,q[1]-W.y*w/2+O.y*out,q[2]-W.z*w/2+O.z*out]]});
  for(let i=1;i<E.length;i++){const[a,d]=E[i-1],[e,f]=E[i],A=p[i-1];U_.set(e[0]-a[0],e[1]-a[1],e[2]-a[2]);V_.set(d[0]-a[0],d[1]-a[1],d[2]-a[2]);U_.cross(V_);const o=a[0]-A[0]+d[0]-A[0],u=a[1]-A[1]+d[1]-A[1],w_=a[2]-A[2]+d[2]-A[2];if(U_.x*o+U_.y*u+U_.z*w_>0)v.push(...a,...e,...d,...d,...e,...f);else v.push(...a,...d,...e,...d,...f,...e)}
  const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(v,3));b.add(g,c,sf)}
/** One height of a hull: half width, nose z, tail z. */
export type Row=[y:number,w:number,f:number,e:number];
export interface Hull{at(c:number,y:number):P3;/** Where a side point z lies on the way round. */ side(z:number):number;/** A piece of the front (e -1) or back (e 1), x and y in metres, bent round the corners. */ on(e:number,x0:number,x1:number,y0:number,y1:number):(s:number,t:number)=>P3}
/** A body with rounded corners. The way round, `c`, runs from the middle of the nose (0) over the corner (1 to 2), along the side (2 to 3)
    and round the back corner (3 to 4) to the middle of the tail (5). Negative is the left side. */
export function hull(rows:Row[],rf:number,rr:number,bow=.05):Hull{const R=(y:number)=>{let i=1;while(i<rows.length-1&&rows[i][0]<y)i++;const a=rows[i-1],d=rows[i],t=Math.max(0,Math.min(1,(y-a[0])/(d[0]-a[0]||1)));return[a[1]+(d[1]-a[1])*t,a[2]+(d[2]-a[2])*t,a[3]+(d[3]-a[3])*t]};
  const at=(c:number,y:number):P3=>{const q=c<0?-1:1,a=Math.abs(c),[w,f,e]=R(y);if(a<=1)return[q*a*(w-rf),y,f+bow*a*a];if(a<=2){const h=(a-1)*Math.PI/2;return[q*(w-rf+rf*Math.sin(h)),y,f+bow+rf-rf*Math.cos(h)]}if(a<=3){const z0=f+bow+rf;return[q*w,y,z0+(e-rr-z0)*(a-2)]}if(a<=4){const h=(a-3)*Math.PI/2;return[q*(w-rr+rr*Math.cos(h)),y,e-rr+rr*Math.sin(h)]}return[q*Math.max(0,5-a)*(w-rr),y,e]};
  const[,f0,e0]=R(rows[1][0]),z0=f0+bow+rf,side=(z:number)=>2+Math.max(0,Math.min(1,(z-z0)/(e0-rr-z0)));
  // Distance along the panel from the middle, turned into the way round.
  const way=(e:number,x:number,y:number)=>{const q=Math.sign(x)||1,a=Math.abs(x),[w,f,E]=R(y),r=e<0?rf:rr,l=w-r,k=r*Math.PI/2,c=a<=l?a/l:a<=l+k?1+(a-l)/k:2+Math.min(1,(a-l-k)/(E-rr-(f+bow+rf)));return q*(e<0?c:c<=2?5-c:3-(c-2))};
  return{at,side,on:(e,x0,x1,y0,y1)=>(s,t)=>{const y=(y0+y1)/2+(y1-y0)/2*t;return at(way(e,(x0+x1)/2+(x1-x0)/2*s,y),y)}}}
export interface Arch{z:number;y:number;r:number}
/** Lines round each arch where a hull needs points, so the cut is round. */
export const archAt=(as:Arch[],fine:boolean)=>as.flatMap(a=>(fine?[-1.002,-1,-.93,-.75,-.42,0,.42,.75,.93,1,1.002]:[-1.01,-1,-.7,0,.7,1,1.01]).map(q=>a.z+q*a.r));
/** Skins a hull. `cols` go once round the right side, `kind` names the stuff of each piece, and the arches are cut from the lower edge. */
export function skin(b:Build,h:Hull,rows:Row[],cols:number[],kind:(c:number,y:number,z:number)=>string,mats:Record<string,[number,Sf]>,arches:Arch[]=[],lid=true){
  const C=[...new Set(cols.map(c=>+c.toFixed(5)))].sort((x,y)=>x-y),R=[...C.slice().reverse().map(c=>-c),...C.filter(c=>c>0)];if(C[0]===0)R[C.length-1]=0;const n=R.length,m=rows.length,p:P3[]=[];
  for(let j=0;j<m;j++)for(let i=0;i<n;i++){const q=h.at(R[i],rows[j][0]),a=Math.abs(R[i]);if(a>2&&a<3)for(const A of arches){const d=q[2]-A.z;if(Math.abs(d)<=A.r)q[1]=Math.max(q[1],A.y+Math.sqrt(A.r*A.r-d*d)+j*.01)}p.push(q)}
  const I:number[]=[],to:string[]=[];for(let j=0;j+1<m;j++)for(let i=0;i+1<n;i++){const a=j*n+i,d=a+n,z=(p[a][2]+p[a+1][2])/2;I.push(a,d,a+1,a+1,d,d+1);const k=kind((R[i]+R[i+1])/2,(rows[j][0]+rows[j+1][0])/2,z);to.push(k,k)}
  const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(p.flat(),3));g.setIndex(I);g.computeVertexNormals();const N=g.attributes.normal;let s=0;for(let i=0;i<N.count;i++)s+=N.getX(i)*p[i][0]+N.getZ(i)*p[i][2];const sg=s<0?-1:1,by:Record<string,[number[],number[]]>={};
  for(let t=0;t<to.length;t++){if(!mats[to[t]])continue;const[v,o]=by[to[t]]??=[[],[]],k=[I[t*3],I[t*3+(sg<0?2:1)],I[t*3+(sg<0?1:2)]];for(const i of k){v.push(...p[i]);o.push(sg*N.getX(i),sg*N.getY(i),sg*N.getZ(i))}}
  for(const k in by){const q=new T.BufferGeometry();q.setAttribute('position',new T.Float32BufferAttribute(by[k][0],3));q.setAttribute('normal',new T.Float32BufferAttribute(by[k][1],3));b.add(q,...mats[k])}
  if(lid){const v:number[]=[],o=(m-1)*n,half=(n-1)/2;for(let i=0;i<half;i++){const a=p[o+i],d=p[o+i+1],e=p[o+n-1-i],f=p[o+n-2-i];v.push(...a,...d,...e,...d,...f,...e)}const q=new T.BufferGeometry();q.setAttribute('position',new T.Float32BufferAttribute(v,3));q.computeVertexNormals();if(q.attributes.normal.getY(Math.floor(v.length/6))<0){for(let i=0;i<v.length;i+=9)for(let k=0;k<3;k++){const t=v[i+3+k];v[i+3+k]=v[i+6+k];v[i+6+k]=t}q.computeVertexNormals()}b.add(q,...(mats.roof??mats.paint))}}
/** The dark space round a wheel, open below `low`. */
export function well(b:Build,s:number,x:number,a:Arch,low:number,depth=.25){const v:number[]=[],n=12,h=Math.asin(Math.max(-1,Math.min(1,(low-a.y)/a.r))),X0=s*x,X1=s*(x-depth),pt=(i:number)=>{const t=h+(Math.PI-2*h)*i/n;return[a.y+Math.sin(t)*a.r,a.z+Math.cos(t)*a.r]};for(let i=0;i<n;i++){const[y,z]=pt(i),[Y,Q]=pt(i+1),q=[[X0,y,z],[X0,Y,Q],[X1,Y,Q],[X1,y,z]],o=s>0?[0,1,2,0,2,3]:[0,2,1,0,3,2];for(const k of o)v.push(...q[k]);const c=[X1,low,a.z],w=[[X1,y,z],[X1,Y,Q]];v.push(...c,...(s>0?w[1]:w[0]),...(s>0?w[0]:w[1]))}
  const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(v,3));b.add(g,0x0a0b0c,{r:.95})}
const turned=(p:number[][],n:number)=>new T.LatheGeometry(p.map(q=>new T.Vector2(q[0],q[1])),n);
/** A wheel with a rounded tyre and a dished rim. `x` is its middle, `style` 0 to 2 a car's alloys, 3 a lorry's steel disc, 4 that disc
    turned inwards as on a pair of rear wheels, 5 thin motorbike spokes seen from both sides. */
export function wheel(b:Build,x:number,y:number,z:number,r:number,w:number,style=0,seg=20){const s=Math.sign(x)||1,wh:[number,number]=[y,z],h=w/2,lorry=style===3||style===4,ri=r*(lorry?.62:.72),M=(dx=0)=>new T.Matrix4().makeTranslation(x+dx*s,y,z).multiply(new T.Matrix4().makeRotationZ(-s*Math.PI/2)),put=(g:T.BufferGeometry,c:number,sf:Sf,dx=0)=>b.add(g,c,{...sf,wheel:wh},M(dx));
  // The lathe's axis is the axle, its top the outer face.
  put(turned([[ri*.98,-h],[r*.9,-h*.98],[r*.97,-h*.8],[r,-h*.5],[r,h*.5],[r*.975,h*.78],[r*.93,h*.94],[r*.86,h],[ri*1.03,h*.93],[ri*.99,h*.84]],seg),0x2d2d2c,{r:.86,m:r,g:TYRE});
  if(lorry){const o=style===3?h*.55:-h*.35;put(turned([[ri,h*.86],[ri*.96,h*.7],[ri*.9,h*.3+o*.2],[ri*.72,o],[ri*.34,o+.01],[ri*.33,o+.07],[ri*.2,o+.1],[0,o+.1]],16),0x8d887e,{r:.55,m:.4});for(let i=0;i<8;i++){const a=i/8*6.283;b.add(new T.CylinderGeometry(ri*.1,ri*.1,.004,7),0x0d0e0f,{r:.9,wheel:wh},new T.Matrix4().makeTranslation(x+s*(o+.012),y+Math.cos(a)*ri*.56,z+Math.sin(a)*ri*.56).multiply(new T.Matrix4().makeRotationZ(Math.PI/2)));}return}
  put(turned([[ri,h*.86],[ri*.95,h*.8],[ri*.93,h*.1],[ri*.9,-h*.62]],18),0x7f8285,{r:.42,m:.35});put(new T.CylinderGeometry(ri*.9,ri*.9,.01,14),0x08090a,{r:.9},-h*.6);put(new T.CylinderGeometry(ri*.62,ri*.62,.02,14),0x3b3d3f,{r:.4,m:.6},-h*.32);put(new T.CylinderGeometry(ri*.17,ri*.2,.04,10),0xaeb2b5,{r:.3,m:.8},h*.62);
  // Seen from under the car: the dark back of the hub.
  {const g=new T.CircleGeometry(ri*1.02,14).rotateX(Math.PI/2);put(g,0x101112,{r:.9},-h*.86)}
  // Spokes: a flat front with a deep, darker flank each side, narrow at the hub and swept back towards it.
  const n=style===1?10:style===2?7:5,v:number[]=[],edge:number[]=[],P=(a:number,u:number,rad:number,o:number)=>[o,Math.cos(a)*rad-Math.sin(a)*u,Math.sin(a)*rad+Math.cos(a)*u];
  for(let i=0;i<n;i++)for(const k of style===0?[-1,1]:[0]){const a=i/n*6.283,wa=ri*(style===1?.085:style===0?.115:.15),wb=ri*(style===1?.145:style===0?.15:.27),ka=k*ri*.085,kb=k*ri*.20,oa=h*.5,ob=h*.82,t=.055,q=[[ka-wa,.16,oa-t],[ka-wa*.6,.16,oa],[ka+wa*.6,.16,oa],[ka+wa,.16,oa-t],[kb-wb,1.01,ob-t],[kb-wb*.7,1.01,ob],[kb+wb*.7,1.01,ob],[kb+wb,1.01,ob-t]].map(p=>P(a,p[0],p[1]*ri,p[2]));for(let j=0;j<3;j++)for(const f of s>0?[j,j+4,j+1,j+1,j+4,j+5]:[j,j+1,j+4,j+1,j+5,j+4]){const p=q[f];(j===1?v:edge).push(x+p[0]*s,y+p[1],z+p[2])}}
  for(const[k,c]of[[v,0xb4b7ba],[edge,0x606367]]as[number[],number][]){const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(k,3));b.add(g,c,{r:.40,m:.25,wheel:wh})}}
