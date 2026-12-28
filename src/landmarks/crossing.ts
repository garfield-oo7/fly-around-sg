import * as T from 'three';
import {Site,Model,lin,type Mat,type Pt,type V3} from './util';
/* Parts for hand-made foot bridges that follow a line: an even line with its heights, a deck, rails of upright bars, screens of fins, and walking on it. */
export interface Way{p:Pt[];y:number[];/** Unit vector to the right-hand side. */r:Pt[];L:number}
/** A line in the site's own frame, cut into even steps and rounded at its corners. `y` is given the share of the length and the point. */
export function wayOf(line:Pt[],step:number,y:(t:number,p:Pt)=>number,round=0):Way{const D=[0];for(let i=1;i<line.length;i++)D.push(D[i-1]+Math.hypot(line[i][0]-line[i-1][0],line[i][1]-line[i-1][1]));const L=D[D.length-1],n=Math.max(1,Math.round(L/step));let i=1;
  let p:Pt[]=Array.from({length:n+1},(_,k)=>{const d=L*k/n;while(i<line.length-1&&D[i]<d)i++;const f=(d-D[i-1])/(D[i]-D[i-1]||1);return[lin(line[i-1][0],line[i][0],f),lin(line[i-1][1],line[i][1],f)]});
  for(let k=0;k<round;k++)p=p.map((q,j)=>j&&j<n?[(p[j-1][0]+q[0]*2+p[j+1][0])/4,(p[j-1][1]+q[1]*2+p[j+1][1])/4]:q);
  const r=p.map((_,j):Pt=>{const a=p[Math.max(0,j-1)],b=p[Math.min(n,j+1)],l=Math.hypot(b[0]-a[0],b[1]-a[1])||1;return[-(b[1]-a[1])/l,(b[0]-a[0])/l]});return{p,y:p.map((q,j)=>y(j/n,q)),r,L}}
/** A point at a share of the length, `o` metres to the right and `h` above the deck. */
export function on(w:Way,t:number,o=0,h=0):V3{const n=w.p.length-1,f=Math.max(0,Math.min(n,t*n)),i=Math.min(n-1,Math.floor(f)),k=f-i,a=w.p[i],b=w.p[i+1];return[lin(a[0],b[0],k)+lin(w.r[i][0],w.r[i+1][0],k)*o,lin(w.y[i],w.y[i+1],k)+h,lin(a[1],b[1],k)+lin(w.r[i][1],w.r[i+1][1],k)*o]}
/** Deck with its sides and underside. The underside may be narrower than the top. */
export function deck(m:Model,w:Way,W:number,thick:number,top:[Mat,number],side:[Mat,number],o:{under?:number;every?:number}={}){const n=Math.max(1,Math.round((w.p.length-1)/(o.every??1))),h=W/2,u=(o.under??W)/2;
  m.surf(n,1,(t,v)=>on(w,t,h-W*v),top[0],top[1],{uv:(t,v)=>[t*w.L,v*W]});m.surf(n,1,(t,v)=>v?on(w,t,h):on(w,t,u,-thick),side[0],side[1],{uv:(t,v)=>[t*w.L,v*thick]});m.surf(n,1,(t,v)=>v?on(w,t,-u,-thick):on(w,t,-h),side[0],side[1],{uv:(t,v)=>[t*w.L,v*thick]});m.surf(n,1,(t,v)=>on(w,t,-u+2*u*v,-thick),side[0],side[1],{uv:(t,v)=>[t*w.L,v*W]})}
/** Rail of upright bars between two flat ones. */
export function pickets(s:Site,w:Way,o:number,g:{h?:number;gap?:number;col:number;top?:number;mat?:Mat}){const h=g.h??1.1,n=Math.round(w.L/(g.gap??.2)),M=g.mat??'metal',k=w.p.length-1;for(let i=0;i<=n;i++)s.near.bar(on(w,i/n,o,.08),on(w,i/n,o,h),.014,M,g.col,3);for(let i=0;i<k;i++){s.near.beam(on(w,i/k,o,h),on(w,(i+1)/k,o,h),.07,.05,M,g.top??g.col);s.near.beam(on(w,i/k,o,.09),on(w,(i+1)/k,o,.09),.04,.04,M,g.col)}
  const e=Math.max(2,Math.round(w.L/2));for(let i=0;i<=e;i++)s.near.bar(on(w,i/e,o,-.05),on(w,i/e,o,h),.035,M,g.col,4);const f=Math.ceil(k/3);for(let i=0;i<f;i++)for(const y of[h,h*.45])s.far.beam(on(w,i/f,o,y),on(w,(i+1)/f,o,y),.07,.12,M,g.col)}
/** Close upright fins that hide what is behind them. `up` and `down` are heights over the deck at a share of the length, `lean` how far the top stands out. */
export function fins(s:Site,w:Way,o:number,g:{up:(t:number)=>number;down:number;gap:number;wide:number;deep:number;col:number;mat?:Mat;lean?:(t:number)=>number}){const n=Math.round(w.L/g.gap),M=g.mat??'metal',sd=Math.sign(o);for(let i=0;i<=n;i++){const t=i/n,k=Math.min(w.p.length-1,Math.round(t*(w.p.length-1))),l=(g.lean?.(t)??0)*sd,a=on(w,t,o,g.down),b=on(w,t,o+l,g.up(t)),q=w.r[k];
    // Four sides: ends of thin fins are never seen.
    const c:[number,number][]=[[-1,-1],[1,-1],[1,1],[-1,1]],at=(p:V3,[x,z]:[number,number]):V3=>[p[0]+q[1]*x*g.wide/2+q[0]*z*g.deep/2,p[1],p[2]-q[0]*x*g.wide/2+q[1]*z*g.deep/2];for(let j=0;j<4;j++){const e=c[j],f=c[(j+1)%4];s.near.quad(at(a,e),at(b,e),at(b,f),at(a,f),M,g.col)}s.near.quad(at(b,c[3]),at(b,c[2]),at(b,c[1]),at(b,c[0]),M,g.col)}
  const k=Math.max(8,Math.round(w.L/4));for(const e of[1,-1])for(const[m,x,q]of[[s.near,o-sd*g.deep*.2,k*2],[s.far,o,k]] as [Model,number,number][])m.surf(q,1,(t,v)=>{const T_=e>0?t:1-t;return on(w,T_,x+(m===s.far?v*(g.lean?.(T_)??0)*sd:v*(g.lean?.(T_)??0)*sd),lin(g.down,g.up(T_)-(m===s.far?0:.06),v))},M,m===s.far?g.col:new T.Color(g.col).multiplyScalar(.45).getHex())}
/** The same three vertices determine the visible face and its walkable plane. */
export function slopingFloor(s:Site,p:V3,q:V3,r:V3,thickness?:number){
  const [a,b,c]=[p,q,r].map(v=>{const [x,z]=s.out([v[0],v[2]]);return new T.Vector3(x,v[1],z)});
  const poly:Pt[]=[[a.x,a.z],[b.x,b.z],[c.x,c.z]],normal=b.sub(a).cross(c.sub(a));
  if(Math.abs(normal.y)<1e-8)return;
  s.c.world.addSurface(poly,(x,z)=>a.y-((x-a.x)*normal.x+(z-a.z)*normal.z)/normal.y,undefined,thickness)
}
/** Walking on it, and walls along both edges. `gate` leaves an edge open there. */
export function walkOn(s:Site,w:Way,W:number,o:{h?:number;exact?:boolean;thickness?:number;gate?:(t:number,side:number)=>boolean}={}){const n=w.p.length-1;
  if(o.exact||o.thickness){
    for(let i=0;i<n;i++){
      const a=on(w,i/n,W/2),b=on(w,(i+1)/n,W/2),c=on(w,(i+1)/n,-W/2),d=on(w,i/n,-W/2);
      slopingFloor(s,a,b,d,o.thickness);slopingFloor(s,b,c,d,o.thickness)
    }
  }else s.c.world.addStrip(w.p.map(s.out),W,w.y);
  for(const e of[-1,1])for(let i=0;i<n;i+=1){const t=(i+.5)/n;if(o.gate?.(t,e))continue;const a=on(w,i/n,e*W/2),b=on(w,(i+1)/n,e*W/2);s.c.world.addWall(s.out([a[0],a[2]]),s.out([b[0],b[2]]),Math.min(a[1],b[1])-.4,Math.max(a[1],b[1])+(o.h??1.1),false)}}
