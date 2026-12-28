import {Site,curtain,panel,inset,around,reach,simple,lin,cl,type Ctx,type Pt,type V3} from './util';
import {box,centroid} from '../core/geo';
export {stadium,DOME} from './stadium';
/** The halls and decks round the dome: dark louvred walls under tilted silver roofs, planted decks on the mall. */
export function around_(c:Ctx){const s=new Site(c,1990,-2100,0,900),Y=s.y,A=s.all,N=s.near;
  const hall=(id:string,h:number,roof:number,lean:number)=>{const p=s.poly(id),q=inset(p,lean);A.wall(p,Y-2,Y+4.4,curtain,0x3c474c,[3,4.4,.85,3]);for(let k=0;k<Math.floor((h-5)/1.1);k++){const f=k/((h-5)/1.1);const l=p.map((a,i)=>[lin(a[0],q[i][0],f),lin(a[1],q[i][1],f)] as Pt);(k%3?N:A).wall(l,Y+4.6+k*1.1,Y+5.25+k*1.1,panel,0xb4b9bb,[6,1,.12,0],{top:inset(l,.35)})}A.wall(inset(p,1),Y+4.4,Y+h-.4,'plaster',0x4a5155,undefined,{top:inset(q,1)});A.prism(q,Y+h-.6,Y+h,panel,0xd0d3d3,[8,3,.15,0]);A.cap(inset(q,.3),Y+h+.05,panel,roof,[3,30,.04,0]);s.solid(p)};
  hall('w182827364',20,0xc6cacb,5);hall('w182827362',20,0xc6cacb,5);
  const deck=(id:string,h:number,col:number,m:any)=>{const p=s.poly(id);A.wall(p,Y-2,Y+h,curtain,0x46514f,[3.4,h,.88,5]);A.prism(inset(p,-1.4),Y+h,Y+h+.8,panel,0xd7d8d4,[6,1,.2,0]);A.cap(inset(p,.4),Y+h+.86,m,col);s.solid(p)};
  deck('w288997556',7.5,0x8f8c84,'concrete');deck('w288998497',8.5,0x9b988f,'concrete');deck('w182827368',8.5,0x4f7d3c,'plaster');deck('w182827363',8.5,0x3e6f8c,'plaster');
  // Grassed mounds on the mall roof.
  const r=c.rand(3);for(const id of['w530727667','w530727668']){const p=simple(s.poly(id),4),m=centroid(p);A.surf(48,7,(u,v)=>{const e=around(p,48)[Math.round(u*48)%48].p,k=Math.cos(v*1.5708);return[lin(m[0],e[0],k),Y+8.2+Math.sin(v*1.5708)*5.2,lin(m[1],e[1],k)]},'rock',0x4a6a2e);for(let i=0;i<34;i++){const e=around(p,34)[i].p,k=.3+r()*.6;s.tree('shrub',lin(m[0],e[0],k),lin(m[1],e[1],k),{y:Y+8.4+Math.sqrt(1-k*k)*5,h:1+r()*1.6})}}
  s.done()}
// Singapore Indoor Stadium: a hung roof like a tent, 47 m at the short ridge, sweeping out and down to four notched corners.
export function indoor(c:Ctx){const s=new Site(c,2037,-1729,.482,1000),Y=s.y,A=s.all,N=s.near,p=s.poly('w530727666'),pod=s.poly('w172472785');
  const E=10.5,TOP=47,RL=13;const n=160,rim=Array.from({length:n+1},(_,i)=>{const a=i/n*Math.PI*2,z0=cl(Math.sin(a)*40,-RL,RL);const r=reach([0,z0],a,p);return{a,z0,r}});
  // Corners lift a little and split, the middle of each side hangs low.
  const corner=(a:number)=>Math.pow(Math.abs(Math.cos(2*a)),3),pt=(i:number,t:number,o=0):V3=>{const q=rim[i],e=E+corner(q.a)*1.6,ridge=TOP-3.2*(1-Math.pow(Math.abs(q.z0)/RL,2));return[Math.cos(q.a)*q.r*t,Y+e+(ridge-e)*Math.pow(1-t,2.15)+o,q.z0+Math.sin(q.a)*q.r*t]};
  A.surf(n,18,(u,v)=>pt(Math.round(u*n),v),panel,0xa9b0b4,{uv:(u,v)=>[u*n*.62*4,v*60],pane:[1.24,15,.42,0],flip:false});
  A.surf(n,2,(u,v)=>pt(Math.round(u*n),.62+.38*v,-1.7*v-.25),'metal',0x6d7477,{flip:true});A.surf(n,1,(u,v)=>pt(Math.round(u*n),1,v*-1.95+.02),panel,0xd7dadb,{uv:(u,v)=>[u*500,v*1.9],pane:[3,2,.6,0],flip:true});
  // Pale folded strips that run up the four hips to the ridge horns.
  for(const c0 of[0,.5,1,1.5]){const i0=Math.round(c0/2*n);for(const d of[-3,3]){const pts:V3[]=[];for(let k=0;k<=14;k++)pts.push(pt((i0+d+n)%n,.06+k/14*.93,.28));A.tube(pts,.5,'plaster',0xe3e6e6,5,28)}}
  for(const z of[-RL,RL])A.box(1.8,2.6,6,'metal',0xb4babd,{y:Y+TOP-2.4,z:z*.96,rx:z>0?-.3:.3});A.box(3,1.2,RL*2,'metal',0xb9bfc1,{y:Y+TOP-3.6});
  // Seating bowl walls under the eaves, then the stone podium with its steps.
  const w=rim.filter((_,i)=>i<n).map(q=>[Math.cos(q.a)*q.r*.8,q.z0+Math.sin(q.a)*q.r*.8] as Pt),sw=simple(w,1.5);A.wall(sw,Y+4,Y+12.5,panel,0xd9d7cf,[4,2.1,.35,0],{top:inset(sw,-6)});A.wall(inset(sw,1.5),Y+4,Y+15,curtain,0x323d43,[3,3.6,.88,7]);
  for(const q of around(sw,40)){const l=Math.hypot(q.p[0],q.p[1])||1;N.beam([q.p[0],Y+4,q.p[1]],[q.p[0]*(1+8/l),Y+12.8,q.p[1]*(1+8/l)],.7,1.3,'plaster',0xd8d6cd)}
  A.wall(pod,Y-2,Y+4,'stone',0xb7b0a1);A.cap(pod,Y+4,'stone',0xa9a294);A.wall(inset(pod,-.2),Y+3.9,Y+4.9,'plaster',0xcac5b8);s.solid(pod);const b=box(pod);
  for(const e of[-1,1])for(let k=0;k<12;k++)A.box(17,4-k/3,.42,'stone',0xb0a999,{x:e*0,y:Y,z:e<0?b.z0-k*.42:b.z1+k*.42});
  for(let k=0;k<8;k++){const a=k/8*6.283;s.glow(Math.cos(a)*70,Math.sin(a)*92,24,0xffe9c8,.7)}s.done()}
