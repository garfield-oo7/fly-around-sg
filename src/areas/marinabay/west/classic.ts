import * as T from 'three';
import type {Batcher} from '../../../core/batch';import type {Pt,V3} from '../../../core/types';
import {area,dist} from '../../../core/geo';
import {Frame,floodMat,lit,paneMat,quads,type Out} from './util';
/** Outline running clockwise from above, without a repeated last point. */
export const ringOf=(p:Pt[])=>{const q=dist(p[0],p[p.length-1])<.05?p.slice(0,-1):p.slice();return area(q)>0?q:q.reverse()};
/** Move a closed outline outwards, corners mitred. */
export function outset(p:Pt[],o:number):Pt[]{const n=p.length;return p.map((q,i)=>{const a=p[(i+n-1)%n],b=p[(i+1)%n],l1=dist(a,q)||1,l2=dist(q,b)||1,n1=[(q[1]-a[1])/l1,-(q[0]-a[0])/l1],n2=[(b[1]-q[1])/l2,-(b[0]-q[0])/l2],x=n1[0]+n2[0],z=n1[1]+n2[1],d=Math.max(.35,(x*x+z*z)/2);return[q[0]+x/d*o,q[1]+z/d*o]})}
/** Run a moulding of [out, up] points round a closed outline. */
export function moulding(poly:Pt[],y:number,prof:[number,number][]){const L=prof.map(([o])=>outset(poly,o)),q:V3[][]=[],n=poly.length;for(let i=0;i<n;i++){const k=(i+1)%n;for(let j=1;j<prof.length;j++)q.push([[L[j-1][i][0],y+prof[j-1][1],L[j-1][i][1]],[L[j][i][0],y+prof[j][1],L[j][i][1]],[L[j][k][0],y+prof[j][1],L[j][k][1]],[L[j-1][k][0],y+prof[j-1][1],L[j-1][k][1]]])}return quads(q)}
/** Frame standing on the wall line a to b, x along it (left to right from outside), -z pointing out. */
export function wallFrame(o:Out,a:Pt,b:Pt,y:number){const l=dist(a,b),nx=(b[1]-a[1])/l,nz=-(b[0]-a[0])/l;return{F:new Frame(o,(a[0]+b[0])/2,y,(a[1]+b[1])/2,Math.atan2(nx,-nz)),L:l}}
let col:{g:T.BufferGeometry;k:string}[]=[];
/** Fluted Doric column of unit parts: base slab, tapering shaft with entasis, neck, echinus and abacus. */
export function doric(h:number,r:number,flutes=18){const k=[h,r,flutes].join(),had=col.find(c=>c.k===k);if(had)return had.g;const N=flutes*4,rows:V3[][]=[],ring=(y:number,R:number,fl:number)=>rows.push(Array.from({length:N+1},(_,i)=>{const a=i/N*6.2832,q=R*(1-fl*Math.pow(Math.abs(Math.sin(a*flutes/2)),.7));return[Math.cos(a)*q,y,Math.sin(a)*q] as V3}));
  const s=h-r*1.15;ring(.0,r*1.16,0);ring(.22,r*1.16,0);ring(.24,r*1.02,0);ring(.34,r,.075);for(const t of[.3,.6,.85])ring(.34+(s-.34)*t,r*(1-.17*t*t*.9-.02*t),.075);ring(s,r*.83,.075);ring(s+.04,r*.88,0);ring(s+.12,r*.84,0);ring(s+r*.35,r*.92,0);ring(s+r*.62,r*1.16,0);ring(s+r*.7,r*1.18,0);
  const p:V3[][]=[];for(let i=0;i<rows.length-1;i++)for(let j=0;j<N;j++)p.push([rows[i][j],rows[i+1][j],rows[i+1][j+1],rows[i][j+1]]);const g=quads(p),b=new T.BoxGeometry(r*2.45,r*.45,r*2.45).toNonIndexed().translate(0,s+r*.92,0);
  // Smooth the shaft across its flutes but keep mouldings crisp.
  const P=[...(g.attributes.position.array as Float32Array),...(b.attributes.position.array as Float32Array)],n=[...(g.attributes.normal.array as Float32Array),...(b.attributes.normal.array as Float32Array)];const out=new T.BufferGeometry();out.setAttribute('position',new T.Float32BufferAttribute(P,3));out.setAttribute('normal',new T.Float32BufferAttribute(n,3));col.push({k,g:out});return out}
export interface Win{w:number;h:number;/** Panes across and up. */ nx?:number;ny?:number;hood?:0|1|2;sill?:boolean;glow?:number}
/** Window on a wall: dark glass set in a stone surround with glazing bars, a sill and an optional hood. Origin at the sill centre, wall face at z = 0. */
export function sash(F:Frame,x:number,y:number,z:number,o:Win,stone:number,flood:number,seed=0){const S=floodMat(),{w,h}=o,t=.16;const on=((seed*7919)%10)/10<(o.glow??.5);
  F.add(new T.PlaneGeometry(w,h).rotateY(Math.PI),paneMat(),on?0xdca868:0x0a0b0c,{x,y:y+h/2,z:z-.02},false);
  for(const s of[-1,1])F.box(t,h+.1,.2,S,stone,{x:x+s*(w/2+t/2-.02),y:y-.05,z:z-.08,f:flood,hue:.3});F.box(w+t*2,t*1.2,.24,S,stone,{x,y:y+h,z:z-.1,f:flood,hue:.3});if(o.sill!==false)F.box(w+.5,.12,.34,S,stone,{x,y:y-.12,z:z-.15,f:flood,hue:.3});
  const nx=o.nx??2,ny=o.ny??3;for(let i=1;i<nx;i++)F.box(.045,h,.05,'plaster',0xdcdcd4,{x:x-w/2+w*i/nx,y,z:z-.05},false);for(let i=1;i<ny;i++)F.box(w,.045,.05,'plaster',0xdcdcd4,{x,y:y+h*i/ny-.02,z:z-.05},false);
  if(o.hood===1)F.box(w+.9,.16,.55,S,stone,{x,y:y+h+.34,z:z-.24,f:flood*1.3,hue:.3});
  if(o.hood===2){const g=new T.CylinderGeometry(.001,(w+1)/2,.55,4,1);F.box(w+.9,.14,.5,S,stone,{x,y:y+h+.32,z:z-.22,f:flood*1.3,hue:.3});F.add(quads([[[-(w+.9)/2,0,-.45],[0,.5,-.45],[(w+.9)/2,0,-.45],[0,0,-.45]] ,[[-(w+.9)/2,0,-.45],[-(w+.9)/2,0,0],[0,.5,0],[0,.5,-.45]],[[(w+.9)/2,0,-.45],[(w+.9)/2,0,0],[0,.5,0],[0,.5,-.45]]]),S,stone,{x,y:y+h+.46,z,f:flood*1.2,hue:.3});g.dispose()}}
/** Wall with a row of round-headed openings cut through it, for piers and arcades. Local z = 0 is the outer face. */
export function arcade(F:Frame,x0:number,x1:number,n:number,H:number,spring:number,rise:number,pier:number,depth:number,colr:number,flood:number,hue=.25){const S=floodMat(),W=(x1-x0)/n,q:V3[][]=[],N=14;
  for(let i=0;i<n;i++){const a=x0+i*W,b=a+W,l=a+pier/2,r=b-pier/2,c=(a+b)/2,R=(r-l)/2;for(const z of[0,depth]){q.push([[a,0,z],[a,H,z],[l,H,z],[l,0,z]],[[r,0,z],[r,H,z],[b,H,z],[b,0,z]]);for(let k=0;k<N;k++){const f=Math.PI*(1-k/N),g=Math.PI*(1-(k+1)/N),u:V3=[c+Math.cos(f)*R,spring+Math.sin(f)*rise,z],v:V3=[c+Math.cos(g)*R,spring+Math.sin(g)*rise,z];q.push([u,[u[0],H,z],[v[0],H,z],v]);if(!z)q.push([u,v,[v[0],v[1],depth],[u[0],u[1],depth]])}}
    q.push([[l,0,0],[l,spring,0],[l,spring,depth],[l,0,depth]],[[r,0,0],[r,spring,0],[r,spring,depth],[r,0,depth]])}
  F.add(lit(quads(q),flood,hue),S,colr,{f:flood,hue})}
export type {Batcher};
