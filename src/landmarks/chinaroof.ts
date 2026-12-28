import * as T from 'three';
import {lin,type Model,type Pt,type V3} from './util';import {area} from '../core/geo';
/* Roofs, brackets and stone rails of the Chinese Garden. Everything is drawn in the paint of `skin`, which has no grain of its own, so white stays white. */
/** A paint in linear light. It may go over 1: walls under a deep eave get no sun, and would read grey. */
export const paint=(r:number,g:number,b:number)=>new T.Color(r,g,b) as unknown as number;
export const shade=(c:number,k:number)=>{const q=(c as unknown)instanceof T.Color?(c as unknown as T.Color).clone():new T.Color(c);return q.multiplyScalar(k) as unknown as number};
/** One paint over a whole sheet. */
export const all=(c:number)=>(()=>c) as (u:number,v:number)=>number;
export interface Tiles{col:number;/** Paint of the board, rafters and boards under the eave. */under:number;/** How far the corners turn up. */lift?:number;curve?:number;/** Metres between two rows of tiles. */gap?:number;rows?:number;/** Ring where the ceiling under the eave ends, and its height. */inner?:Pt[];innerY?:number;/** Size of the figures on the corners, 0 for none. */beast?:number;ridge?:number;/** Sides that have a roof. */side?:(i:number)=>boolean;/** Height of the red board. */board?:number}
/** A roof of round clay tiles from an eave ring up to a top ring with as many corners. Rows of tiles run down it, each with its round end; a painted board and rafters lie under the eave,
    and fat ridges with figures run out to the corners. `y` is the height of the tiles at the eave. */
export function tiled(m:Model,eave:Pt[],top:Pt[],y:number,rise:number,o:Tiles){const n=eave.length,cw=area(eave)>0,lift=o.lift??.25,cv=o.curve??1.35,board=o.board??.3,at=(i:number,u:number,v:number,e=0):V3=>{const a=eave[i],b=eave[(i+1)%n],c=top[i],d=top[(i+1)%n],k=Math.pow(Math.abs(u*2-1),4);return[lin(lin(a[0],b[0],u),lin(c[0],d[0],u),v),y+rise*Math.pow(v,cv)+lift*k*Math.pow(1-v,2)+e,lin(lin(a[1],b[1],u),lin(c[1],d[1],u),v)]};
  const mid:Pt=[eave.reduce((s,p)=>s+p[0],0)/n,eave.reduce((s,p)=>s+p[1],0)/n],HI=shade(o.col,1.18),LO=shade(o.col,.5),WAVE=[LO,HI],RAFT=[shade(o.under,.45),shade(o.under,1.15)];
  for(let i=0;i<n;i++){if(o.side&&!o.side(i))continue;const a=eave[i],b=eave[(i+1)%n],L=Math.hypot(b[0]-a[0],b[1]-a[1]);if(L<.1)continue;const nr=Math.max(3,Math.round(L/(o.gap??.42))),odd=(u:number)=>Math.round(u*nr*2)&1,row=(u:number)=>WAVE[odd(u)],bump=(u:number,v:number)=>odd(u)*.13*(1-v*.55);
    m.surf(nr*2,o.rows??2,(u,v)=>at(i,u,v,bump(u,v)),'skin',row as never,{flip:cw});
    // The round ends of the rows, then the board.
    m.surf(nr*2,1,(u,v)=>at(i,u,0,odd(u)?.13-v*.27:-v*.05),'skin',all(o.col),{flip:!cw});
    m.surf(8,1,(u,v)=>{const p=at(i,u,.03);return[p[0],p[1]-.03-v*board,p[2]]},'skin',all(o.under),{flip:!cw});
    if(o.inner){const c=o.inner[i],d=o.inner[(i+1)%n],Y=o.innerY??y,k=Math.max(3,Math.round(L/.5));m.surf(k*2,1,(u,v)=>{const p=at(i,u,.03);return[lin(p[0],lin(c[0],d[0],u),v),lin(p[1]-board+.05,Y,v),lin(p[2],lin(c[1],d[1],u),v)]},'skin',((u:number)=>RAFT[Math.round(u*k*2)&1]) as never,{flip:!cw})}}
  const r=o.ridge??.13;for(let i=0;i<n;i++){if(o.side&&!o.side(i)&&!o.side((i+n-1)%n))continue;const p:V3[]=[];for(let k=0;k<=4;k++)p.push(at(i,0,k/4,.12));const q=p[0],dx=q[0]-mid[0],dz=q[2]-mid[1],l=Math.hypot(dx,dz)||1;p.unshift([q[0]+dx/l*.16,q[1]+.05,q[2]+dz/l*.16]);m.tube(p,r,'skin',o.col,5,5);
    const B=o.beast??1;if(!B)continue;const on=(v:number,e:number):V3=>at(i,0,v,e),ux=dx/l,uz=dz/l,S=1/Math.max(1.2,Math.hypot(top[i][0]-eave[i][0],top[i][1]-eave[i][1])),h=on(1.15*B*S,.12);
    // A dragon's head that looks out over the corner, and three small figures before it.
    m.tube([[h[0]-ux*.34*B,h[1]-.05,h[2]-uz*.34*B],[h[0]+ux*.02*B,h[1]+.2*B,h[2]+uz*.02*B],[h[0]-ux*.05*B,h[1]+.5*B,h[2]-uz*.05*B],[h[0]+ux*.2*B,h[1]+.66*B,h[2]+uz*.2*B]],.13*B,'skin',shade(o.col,.8),5,5);
    for(const[v,s]of[[.75,.42],[.48,.36],[.2,.32]]){const g=on(v*B*S,.16);m.cyl(.1*B,.035*B,s*B,'skin',HI,{x:g[0],y:g[1],z:g[2]},5,true)}}}
/** A flat rectangle on one side of a ring, `out` metres before it. u runs from corner to corner. */
export function sidePanel(m:Model,ring:Pt[],i:number,u0:number,u1:number,y0:number,y1:number,out:number,col:number){const a=ring[i],b=ring[(i+1)%ring.length],l=Math.hypot(b[0]-a[0],b[1]-a[1]),s=area(ring)>0?1:-1,nx=(b[1]-a[1])/l*s*out,nz=-(b[0]-a[0])/l*s*out,p=(u:number):Pt=>[lin(a[0],b[0],u)+nx,lin(a[1],b[1],u)+nz],w=[p(u0),p(u1)];if(s<0)w.reverse();const[q,r]=w;m.wall([q,r],y0,y1,'skin',col,undefined,{open:true})}
export interface Rail{closed?:boolean;/** Metres between posts. */gap?:number;/** Height of the handrail. */h?:number;col?:number;gate?:(i:number)=>boolean;/** Size of the carved heads. */head?:number;/** Sides of a head: 5 for rails seen from below. */seg?:number;/** Leave out the carved field in each panel. */plain?:boolean}
/** White stone rail: square posts with tall carved heads, a handrail on small vases, and a panel with a carved field. `y` gives the height of the floor. */
export function balustrade(m:Model,line:Pt[],y:(t:number)=>number,o:Rail={}){const n=line.length,h=o.h??1.05,col=o.col??paint(1.3,1.29,1.25),H=o.head??1,seg=o.seg??8,cut=shade(col,.8);let run=0;const total=line.reduce((s,p,i)=>{const q=line[(i+1)%n];return i<n-1||o.closed?s+Math.hypot(q[0]-p[0],q[1]-p[1]):s},0)||1;
  const post=(x:number,Y:number,z:number,ry:number)=>{m.box(.22*H,h+.06,.22*H,'skin',col,{x,y:Y,z,ry});m.lathe([[.09*H,0],[.09*H,.03*H],[.118*H,.07*H],[.118*H,.31*H],[.085*H,.4*H],[0,.43*H]],'skin',col,{x,y:Y+h+.05,z},seg)};
  for(let i=0;i<(o.closed?n:n-1);i++){const a=line[i],b=line[(i+1)%n],L=Math.hypot(b[0]-a[0],b[1]-a[1]);if(o.gate?.(i)){run+=L;continue}const k=Math.max(1,Math.round(L/(o.gap??1.9))),ry=-Math.atan2(b[1]-a[1],b[0]-a[0]);
    for(let j=0;j<k;j++){const P=(f:number,e:number):V3=>{const g=(j+f)/k;return[lin(a[0],b[0],g),y((run+L*g)/total)+e,lin(a[1],b[1],g)]},p=P(0,0);post(p[0],p[1],p[2],ry);
      m.beam(P(0,h-.09),P(1,h-.09),.13,.12,'skin',col);m.beam(P(0,h*.31),P(1,h*.31),.11,h*.58,'skin',col);if(!o.plain)m.beam(P(.17,h*.33),P(.83,h*.33),.125,h*.26,'skin',cut);
      for(const f of L/k>2.4?[.33,.67]:[.5]){const v=P(f,h*.6);m.cyl(.05,.1,h*.4-.14,'skin',col,{x:v[0],y:v[1],z:v[2]},5,true)}}
    run+=L}
  if(!o.closed){const e=line[n-1],q=line[n-2];post(e[0],y(1),e[1],-Math.atan2(e[1]-q[1],e[0]-q[0]))}}
/** The curled stone that ends a bridge's rail. `d` points away from the bridge. */
export function scroll(m:Model,x:number,y:number,z:number,d:Pt,col:number,k=1){const l=Math.hypot(d[0],d[1])||1,u=d[0]/l,w=d[1]/l,ry=-Math.atan2(w,u);m.add(new T.CylinderGeometry(.46*k,.46*k,.24,14,1).rotateX(Math.PI/2),'skin',col,{x:x+u*.42*k,y:y+.5*k,z:z+w*.42*k,ry});m.add(new T.TorusGeometry(.27*k,.045*k,4,12),'skin',shade(col,.62),{x:x+u*.42*k-w*.13,y:y+.5*k,z:z+w*.42*k+u*.13,ry});m.add(new T.TorusGeometry(.27*k,.045*k,4,12),'skin',shade(col,.62),{x:x+u*.42*k+w*.13,y:y+.5*k,z:z+w*.42*k-u*.13,ry});m.box(1.1*k,.3*k,.24,'skin',col,{x:x+u*1.05*k,y,z:z+w*1.05*k,ry})}
