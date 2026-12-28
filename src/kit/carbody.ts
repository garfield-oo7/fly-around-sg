import * as T from 'three';
import type {Build} from './vehicles';import type {P3,Sf} from './panels';
/* The shell of a car as two smooth skins: a lower body from sill to belt with bonnet and boot on top, and a cabin that stands inside it.
   Each is a stack of outlines seen from above. The way round an outline, `c`, runs from the middle of the nose (0) round the corner (1),
   along the flank (2) and round to the middle of the tail (3), negative on the left. `d` is metres back from the nose. */
export type Curve=[at:number,y:number][];
/** One height of the lower body, 0 sill to 1 belt: how far it is drawn in from the side, the nose and the tail. */
export type Level=[v:number,side:number,nose:number,tail:number];
export interface Form{L:number;/** Half width. */ W:number;/** Wheel radius, and axles from the nose. */ r:number;ax:[number,number];low:Curve;/** Belt line along the side, then the middle of bonnet and boot lid. */ belt:Curve;mid:Curve;levels:Level[];
  /** How far back the corners reach, and how square they are. */ nose:[number,number];tail:[number,number];
  cab:{/** Middle of the screens at foot and head. */ f:[number,number];r:[number,number];/** Half width at foot and rail. */ w:[number,number];rail:Curve;roof:Curve;nose:[number,number];tail:[number,number]}}
/** The curve read from a table, a few micrometres off at most: the shell asks for it a million times. */
function quick(p:Curve){const f=curve(p),n=1024,a=p[0][0],k=n/(p[p.length-1][0]-a),t=new Float64Array(n+2);for(let i=0;i<=n+1;i++)t[i]=f(a+Math.min(i,n)/k);return(x:number)=>{const q=(x-a)*k;if(!(q>0))return t[0];if(q>=n)return t[n];const i=q|0;return t[i]+(t[i+1]-t[i])*(q-i)}}
/** Where a rising function crosses zero between a and b. */
function root(f:(m:number)=>number,a:number,b:number){let u=f(a),v=f(b),side=0;if(u>=0)return a;if(v<=0)return b;for(let i=0;i<24;i++){const m=i%4===3?(a+b)/2:(a*v-b*u)/(v-u),w=f(m);if(Math.abs(w)<1e-6||b-a<1e-7)return m;if(w<0){a=m;u=w;if(side<0)v*=.5;side=-1}else{b=m;v=w;if(side>0)u*=.5;side=1}}return(a+b)/2}
/** Smooth curve through points, never overshooting between them. */
export function curve(p:Curve){const n=p.length,m=p.map((_,i)=>{const s=(k:number)=>(p[k+1][1]-p[k][1])/(p[k+1][0]-p[k][0]);if(!i)return s(0);if(i===n-1)return s(n-2);const a=s(i-1),b=s(i);return a*b<=0?0:2*a*b/(a+b)});
  return(x:number)=>{if(x<=p[0][0])return p[0][1];if(x>=p[n-1][0])return p[n-1][1];let i=1;while(p[i][0]<x)i++;const[a,ya]=p[i-1],[b,yb]=p[i],h=b-a,t=(x-a)/h,t2=t*t,t3=t2*t;return(2*t3-3*t2+1)*ya+(t3-2*t2+t)*h*m[i-1]+(3*t2-2*t3)*yb+(t3-t2)*h*m[i]}}
const clamp=(t:number)=>t<0?0:t>1?1:t,mix=(a:number,b:number,t:number)=>a+(b-a)*t;
/** Half width and distance back at `c` on an outline between f and e. */
function outline(c:number,w:number,f:number,e:number,n:[number,number],t:[number,number]):[number,number]{if(Math.abs(c)>3)c-=6*Math.sign(c);const a=Math.abs(c),q=c<0?-1:1;
  if(a<1){const h=a*Math.PI/2;return[q*w*Math.pow(Math.sin(h),2/n[1]),f+n[0]*(1-Math.cos(h))]}if(a<=2)return[q*w,mix(f+n[0],e-t[0],a-1)];const h=Math.min(1,3-a)*Math.PI/2;return[q*w*Math.pow(Math.max(0,Math.sin(h)),2/t[1]),e-t[0]*(1-Math.cos(h))]}
export type Skin=(c:number,y:number)=>P3;
export interface Shell{/** Lower body at a way round and a height, cabin at a way round and a share of its height, 0 belt to 1 rail. */ body:Skin;cab:Skin;/** The same flanks at metres from the nose, `s` -1 left or 1 right. */ side(s:number):Skin;pane(s:number):Skin;/** Bonnet, boot and roof, `x` as a share of the half width. */ lid(k:number,d:number):P3;roof(k:number,d:number):P3;
  belt(d:number):number;mid(d:number):number;rail(d:number):number;top(d:number):number;/** Way round the lower body at d, and at x near nose or tail. */ way(d:number):number;at(x:number,tail?:boolean):number}
export function shell(f:Form):Shell&{draw(b:Build,fine:boolean,clad:number):void}{const{L,W}=f,low=quick(f.low),belt=quick(f.belt),mid=quick(f.mid),rail=quick(f.cab.rail),top=quick(f.cab.roof),C=f.cab,Z=(d:number)=>d-L/2;
  const col=(i:1|2|3)=>quick(f.levels.map(l=>[l[0],l[i]])),inS=col(1),inN=col(2),inT=col(3),R0=f.ax[0]-f.r-.05,R1=L-f.ax[1]-f.r-.05;
  /** A little more width over each wheel. */ const haunch=(d:number,v:number)=>{const q=Math.min(Math.abs(d-f.ax[0]),Math.abs(d-f.ax[1]))/.42,u=(v-.72)/.3;return q>3.2?0:.014*Math.exp(-q*q-u*u)};
  const flat=(c:number,v:number):[number,number]=>{let[x,d]=outline(c,W-inS(v),0,L,f.nose,f.tail);const a=clamp(1-d/R0),e=clamp(1-(L-d)/R1);d+=inN(v)*Math.pow(a,.8)-inT(v)*Math.pow(e,.8);return[x+Math.sign(x)*haunch(d,v),d]};
  const lower=(c:number,v:number):P3=>{const[x,d]=flat(c,v);return[x,mix(low(d),belt(d),v),Z(d)]};
  const share=(c:number,y:number)=>{let v=.6;for(let i=0;i<4;i++){const d=flat(c,v)[1];v=clamp((y-low(d))/(belt(d)-low(d)))}return v};
  const body:Skin=(c,y)=>{const p=lower(c,share(c,y));p[1]=y;return p};
  // The cabin's sides bulge a little; near the top everything turns over into the roof.
  const over=(t:number)=>t<.86?0:((t-.86)/.14)**2,upper=(c:number,t:number):P3=>{const w=mix(C.w[0],C.w[1]+.05,Math.pow(t,1.35))-.05*over(t),g=mix(C.f[0],C.f[1]-.05,t)+.05*over(t),e=mix(C.r[0],C.r[1]+.05,t)-.05*over(t),[x,d]=outline(c,w,g,e,C.nose,C.tail);return[x,mix(belt(d)-.03,rail(d),t),Z(d)]};
  const find=(F:Skin,s:number)=>(d:number,y:number):P3=>{const z=Z(d),p=F(s*root(m=>F(s*m,y)[2]-z,0,3),y);p[2]=Z(d);return p};
  // Bonnet, boot and roof span from edge to edge of the outline below them, a little higher in the middle.
  const arch_=(k:number)=>1-Math.pow(Math.abs(k),2.3),edge=(F:(c:number)=>P3,d:number)=>{const z=Z(d);return F(root(m=>F(m)[2]-z,0,3))};
  const ease=(q:number)=>{q=clamp(q);return q*(2-q)},span=(p:P3,k:number,h:(d:number)=>number):P3=>{const d=p[2]+L/2,q=h===top?ease((d-C.f[1])/.22)*ease((C.r[1]-d)/.3):ease((d-inN(1))/.12)*ease((L-inT(1)-d)/.12);return[Math.abs(p[0])*k,p[1]+Math.max(0,h(d)-p[1])*arch_(k)*q,p[2]]},E=(c:number)=>lower(c,1),G=(c:number)=>upper(c,1);
  const way=(d:number)=>d<f.nose[0]?Math.acos(1-d/f.nose[0])*2/Math.PI:d<=L-f.tail[0]?1+(d-f.nose[0])/(L-f.tail[0]-f.nose[0]):3-Math.acos(clamp(1-(L-d)/f.tail[0]))*2/Math.PI;
  const at=(x:number,tail=false)=>{const q=Math.sign(x)||1,n=tail?f.tail:f.nose,a=Math.asin(Math.pow(clamp(Math.abs(x)/W),n[1]/2))*2/Math.PI;return q*(tail?3-a:a)};
  return{body,cab:upper,side:s=>find(body,s),pane:s=>find(upper,s),lid:(k,d)=>span(edge(E,d),k,mid),roof:(k,d)=>span(edge(G,d),k,top),belt,mid,rail,top,way,at,
    draw(b,fine,clad){const AR=f.r+.045,cut=(d:number)=>{let y=0;for(const a of f.ax){const q=Math.abs(d-a);if(q<=AR+1e-4)y=Math.max(y,f.r+Math.sqrt(Math.max(0,AR*AR-q*q)))}return y};
      const arcs=f.ax.flatMap(a=>(fine?[-1.006,-1,-.985,-.94,-.85,-.7,-.5,-.26,0,.26,.5,.7,.85,.94,.985,1,1.006]:[-1.01,-1,-.6,.6,1,1.01]).map(q=>a+q*AR)),sides=fine?[...arcs,1.02,1.25,1.5,1.75,1.98].map((q,i)=>i<arcs.length?way(q):q):[...arcs.map(way),1.5];
      const cs=[...(fine?[0,.1,.2,.32,.44,.56,.68,.8,2.2,2.32,2.44,2.56,2.68,2.8,2.9,3]:[0,.4,2.6,3]),...sides].sort((x,y)=>x-y).filter((c,i,a)=>!i||c-a[i-1]>.0004),vs=fine?f.levels.map(l=>l[0]):[0,.12,.6,.755,1];
      /* Up to here the sill turns in; over a wheel those rows would hang into the arch. */ const LIP=.18,lip=vs.findLastIndex(v=>v<LIP),under=new Set<P3>(),W0=new Weld(),ring=[...cs.slice(1).reverse().map(c=>-c),...cs],P=vs.map((v,j)=>ring.map(c=>{const p=lower(c,v),a=cut(p[2]+L/2);if(a&&p[1]<a+j*.004){p[1]=a+j*.004;under.add(p)}return p}));
      for(let j=1;j<vs.length;j++)for(let i=1;i<ring.length;i++){const q=[P[j-1][i-1],P[j-1][i],P[j][i],P[j][i-1]];if(vs[j]>LIP||!q.every(p=>under.has(p)))W0.quad(q[0],q[1],q[2],q[3],vs[j]<=clad?'clad':'paint',vs[j]<.76?1:0)}
      cover(W0,cs.map(c=>E(c)),mid,fine?8:2,d=>d<C.f[0]+.22||d>C.r[0]-.22);W0.done(b,{paint:[0xffffff,PAINT],clad:[0x17191b,{r:.72}]});
      // Dark wheel housings, hung from the very edge of each cut.
      if(fine)for(const s of[-1,1])for(const a of f.ax){const v:number[]=[],q=ring.map((c,i)=>({c,p:under.has(P[lip][i])?P[lip][i]:P[0][i]})).filter(o=>o.c*s>0&&Math.abs(o.p[2]+L/2-a)<=AR+.02).map(o=>o.p).sort((m,n)=>m[2]-n[2]),X=s*(W-.3);for(let i=1;i<q.length;i++){const[A,B]=[q[i-1],q[i]],I:P3=[X,A[1],A[2]],J:P3=[X,B[1],B[2]],K:P3=[X,f.r*.6,Z(a)];for(const t of s>0?[A,B,I,B,J,I,I,J,K]:[A,I,B,B,I,J,I,K,J])v.push(...t)}const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(v,3));b.add(g,0x0b0c0d,{r:.95})}
      const W1=new Weld(),cc=fine?[0,.12,.25,.4,.55,.7,.82,.92,1,1.1,1.25,1.4,1.55,1.7,1.85,2,2.1,2.2,2.34,2.48,2.62,2.76,2.88,3]:[0,.6,1,2,2.4,3],ts=fine?[0,.2,.4,.6,.76,.86,.92,.97,1]:[0,.86,1],rr=[...cc.slice(1).reverse().map(c=>-c),...cc],Q=ts.map(t=>rr.map(c=>upper(c,t)));
      for(let j=1;j<ts.length;j++)for(let i=1;i<rr.length;i++)W1.quad(Q[j-1][i-1],Q[j-1][i],Q[j][i],Q[j][i-1],'paint');cover(W1,cc.map(c=>G(c)),top,fine?8:2,()=>true);W1.done(b,{paint:[0xffffff,PAINT]})}};
  function cover(w:Weld,e:P3[],h:(d:number)=>number,n:number,keep:(d:number)=>boolean){const K=Array.from({length:n+1},(_,j)=>-Math.cos(j/n*Math.PI)),g=e.map(p=>K.map(k=>span(p,k,h)));for(let i=1;i<e.length;i++)if(keep((e[i][2]+e[i-1][2])/2+L/2))for(let j=1;j<=n;j++)w.quad(g[i-1][j-1],g[i-1][j],g[i][j],g[i][j-1],'paint')}}
export const PAINT:Sf={r:.42,m:0,paint:1};
/** Quads that share points, so light runs smoothly across them whatever they are made of. */
class Weld{private p:number[]=[];private i:number[]=[];private k:string[]=[];private m=new Map<string,number>();
  private id(q:P3,g:number){const k=q.map(v=>Math.round(v*2e3)).join()+'/'+g;let i=this.m.get(k);if(i===undefined){this.m.set(k,i=this.p.length/3);this.p.push(...q)}return i}
  /** Pieces of different `g` meet in a sharp edge. */ quad(a:P3,b:P3,c:P3,d:P3,k:string,g=0){const[A,B,C,D]=[a,b,c,d].map(q=>this.id(q,g));for(const t of[[A,B,C],[A,C,D]])if(t[0]!==t[1]&&t[1]!==t[2]&&t[0]!==t[2]){this.i.push(...t);this.k.push(k)}}
  done(b:Build,mats:Record<string,[number,Sf]>){const{p,i:I}=this,A=new T.Vector3(),B=new T.Vector3(),C=new T.Vector3(),M=new T.Vector3();
    // Turned to face away from the middle of the car.
    for(let t=0;t<I.length;t+=3){A.fromArray(p,I[t]*3);B.fromArray(p,I[t+1]*3).sub(A);C.fromArray(p,I[t+2]*3).sub(A);B.cross(C);M.set(A.x,(A.y-.55)*1.6,A.z*.35);if(B.dot(M)<0){const q=I[t+1];I[t+1]=I[t+2];I[t+2]=q}}
    const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(p,3));g.setIndex(I);g.computeVertexNormals();
    for(const k in mats){const s=I.filter((_,t)=>this.k[t/3|0]===k);if(!s.length)continue;const h=g.clone();h.setIndex(s);b.add(h,...mats[k])}}}
/** A plain piece of a skin with square corners, for cars seen from afar. */
export function flat(b:Build,at:(s:number,t:number)=>P3,n:number,out:number,c:number,sf:Sf,st?:number){const v:number[]=[],q:number[]=[],F=(s:number,t:number)=>{const p=facing(at,s,t,N);return[p[0]+N.x*out,p[1]+N.y*out,p[2]+N.z*out] as P3};for(let i=0;i<n;i++){const a=i/n*2-1,e=(i+1)/n*2-1,k:[number,number][]=[[a,-1],[e,-1],[e,1],[a,1]],p=k.map(o=>F(o[0],o[1]));U.set(p[1][0]-p[0][0],p[1][1]-p[0][1],p[1][2]-p[0][2]);V.set(p[2][0]-p[0][0],p[2][1]-p[0][1],p[2][2]-p[0][2]);for(const j of U.cross(V).dot(N)<0?[0,2,1,0,3,2]:[0,1,2,0,2,3]){v.push(...p[j]);q.push(k[j][0],k[j][1],st??0)}}
  const g=new T.BufferGeometry(),o=b.x.length;g.setAttribute('position',new T.Float32BufferAttribute(v,3));b.add(g,c,sf);if(st!==undefined)for(let i=0;i<q.length;i++)b.x[o+i]=q[i]}
const U=new T.Vector3(),V=new T.Vector3(),N=new T.Vector3();
/** Which way a skin faces at a point. */
function facing(F:(a:number,b:number)=>P3,a:number,b:number,out:T.Vector3){const e=.012,p=F(a,b),q=F(a+e,b),r=F(a,b+e),q0=F(a-e,b),r0=F(a,b-e);U.set(q[0]-q0[0],q[1]-q0[1],q[2]-q0[2]);V.set(r[0]-r0[0],r[1]-r0[1],r[2]-r0[2]);out.copy(U).cross(V).normalize();if(out.x*p[0]+out.y*(p[1]-.55)*1.6+out.z*p[2]*.35<0)out.negate();return p}
/** A thin line drawn along a path on a skin: shut lines, seals and trim strips. */
export function trace(b:Build,F:(a:number,b:number)=>P3,path:[number,number][],w:number,c:number,sf:Sf,out=.005){const e:P3[][]=[];path.forEach((q,i)=>{const p=facing(F,q[0],q[1],N),a=path[Math.max(0,i-1)],d=path[Math.min(path.length-1,i+1)],A=F(a[0],a[1]),D=F(d[0],d[1]);U.set(D[0]-A[0],D[1]-A[1],D[2]-A[2]).normalize();V.copy(N).cross(U).normalize().multiplyScalar(w/2);e.push([[p[0]+N.x*out+V.x,p[1]+N.y*out+V.y,p[2]+N.z*out+V.z],[p[0]+N.x*out-V.x,p[1]+N.y*out-V.y,p[2]+N.z*out-V.z],[N.x,N.y,N.z]])});
  const v:number[]=[],n:number[]=[];for(let i=1;i<e.length;i++){const[A,B,m]=e[i-1],[C,D,o]=e[i];for(const[q,k]of[[A,m],[B,m],[C,o],[B,m],[D,o],[C,o]]){v.push(...q);n.push(...k)}}
  // Wind to match the way it faces.
  U.set(v[3]-v[0],v[4]-v[1],v[5]-v[2]);V.set(v[6]-v[0],v[7]-v[1],v[8]-v[2]);if(U.cross(V).dot(N.set(n[0],n[1],n[2]))<0)for(let i=0;i<v.length;i+=9)for(let q=0;q<3;q++){let t=v[i+3+q];v[i+3+q]=v[i+6+q];v[i+6+q]=t;t=n[i+3+q];n[i+3+q]=n[i+6+q];n[i+6+q]=t}
  const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(v,3));g.setAttribute('normal',new T.Float32BufferAttribute(n,3));b.add(g,c,sf)}
/** Four corners on a skin, filled as s and t run from -1 to 1: foot at the front, foot at the back, head at the back, head at the front. */
export const quad=(F:(a:number,b:number)=>P3,q:[number,number][])=>(s:number,t:number):P3=>{const i=(s+1)/2,j=(t+1)/2,k=(n:0|1)=>mix(mix(q[0][n],q[1][n],i),mix(q[3][n],q[2][n],i),j);return F(k(0),k(1))};
