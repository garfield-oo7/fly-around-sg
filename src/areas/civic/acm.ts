import * as T from 'three';
import type {Ctx,Pt} from '../../core/types';
import {along,lerp} from '../../core/geo';
import {Frame,floodMat,glow,quads} from '../marinabay/west/util';
import {face,hip,rect,shell,type Style} from './parts';
/* The Empress Place Building, 1867 to 1905, now the Asian Civilisations Museum. From photos of 2009 to 2025: three cream blocks
   across a long spine, their ends towards the river, a taller one in the middle, clay roofs, the glazed river room of 2015. */
const CREAM:Style={g:4.9,first:5.2,second:3.3,wall:0xd6cdac,base:0xc3bda8,trim:0xcbc6b4,leaf:0xcfcfc6,bay:3.75,f:.5,hue:.12,pil:2};
export function acm(c:Ctx){const g=2.4,F=new Frame(c,-512,g,-269,35.09*Math.PI/180),S=floodMat();
  const P:Pt[]=[[-59.5,-8.8],[-67.8,-8.8],[-67.8,1.9],[-59.5,1.9],[-59.5,14.2],[-45.1,14.2],[-45.1,30.4],[-35.5,30.4],[-35.5,8],[-20.1,8],[-20.1,20.3],[-5.4,20.3],[-5.4,1.5],[25.8,1.5],[25.8,43.2],[43.9,43.2],[43.9,13.5],[60.3,13.5],[60.3,8.3],[67.8,8.3],[67.8,-9.9],[60.3,-9.9],[60.3,-14.7],[43.9,-14.7],[43.9,-22.8],[25.8,-22.8],[25.8,-15],[-5.4,-15],[-5.4,-28.6],[-20.1,-28.6],[-20.1,-9.2],[-42.7,-9.2],[-42.7,-35.9],[-59.5,-35.9]];
  const porch=(a:Pt,b:Pt)=>a[0]===67.8&&b[0]===67.8,C=shell(c,F,P,CREAM,11,{each:(_,a,b)=>porch(a,b)?false:{}}),top=C+1.35;
  // The street front: a deep porch of three arches, tall casements over it, the name along the cornice.
  face(c,F.pt(67.8,-9.9),F.pt(67.8,8.3),g,{...CREAM,bay:5.4,pil:9},71,{doors:true});for(let i=0;i<4;i++)F.box(1.1,.16,15-i*.2,S,0xb9b4a4,{x:69.4-i*.42,y:-.6+i*.17,z:-.8,f:.3});
  // The tall middle block: one more storey of paired windows, then its own cornice.
  const T0=C+1.2,up:Style={...CREAM,g:0,first:4.2,second:0,f:.55};{const p=rect(-20.1,-5.4,1.2,20.3);shell(c,F,p,up,41,{y0:T0});hip(F,-19.6,-5.9,1.7,19.8,T0+4.2+1.3,3)}
  hip(F,-58.9,-43.3,-35.3,13.6,top,3.5);hip(F,-44.6,-36,6,29.9,top-.05,2.6);hip(F,-46,-18,-8.6,7.4,top-.1,3.3);hip(F,-19.5,-6,-28,2,top,3.2);hip(F,-8,28,-14.4,.9,top-.1,3.2);hip(F,26.4,43.3,-22.2,42.6,top,3.7);hip(F,38,59.7,-14.1,12.9,top-.05,3.6);
  // Rows of small dormers on the street side of the long roofs, and lightning rods.
  for(const[x,z,h]of[[-30,-6.4,0],[-24.5,-6.4,0],[4,-12.2,0],[10,-12.2,0],[16,-12.2,0],[41.6,22,Math.PI/2],[41.6,30,Math.PI/2]]){const q=F.pt(x,z),D=new Frame(c,q[0],g+top+.7,q[1],F0(h));D.box(1.5,1.3,1.9,S,0xc9c3b0,{f:.2});D.add(quads([[[-1,0,-1.2],[-1,0,1.2],[0,.75,1.2],[0,.75,-1.2]],[[1,0,1.2],[1,0,-1.2],[0,.75,-1.2],[0,.75,1.2]]]),'tile',0x7a4632,{y:1.3});D.box(.9,.8,.05,'plastic',0x23282a,{y:.28,z:-.97},false)}
  // The river room: a dark glazed hall under a thin roof with a terrace on it, sail awnings, and planting along the front.
  {const x0=1.2,x1=25.6,z0=1.8,z1=32.4,H=4.8;F.box(x1-x0-1,H-.5,z1-z0-1,'glass',0x20272a,{x:(x0+x1)/2,z:(z0+z1)/2,y:.1});F.box(x1-x0+1.6,.42,z1-z0+1.6,'metal',0x3b4042,{x:(x0+x1)/2,z:(z0+z1)/2+.4,y:H-.35});F.box(x1-x0+1.2,.06,z1-z0+1.2,'timber',0x71604e,{x:(x0+x1)/2,z:(z0+z1)/2+.4,y:H+.08},false);
    for(let i=0;i<=9;i++)for(const z of[z1+.05])F.box(.14,H-.4,.3,'metal',0x2d3233,{x:x0+.4+i*(x1-x0-.8)/9,y:0,z});for(let i=0;i<=11;i++)for(const x of[x0-.05,x1+.05])F.box(.3,H-.4,.14,'metal',0x2d3233,{x,y:0,z:z0+.4+i*(z1-z0-.8)/11});
    for(let i=0;i<=14;i++){const x=x0-.4+i*(x1-x0+.8)/14;F.box(.05,1.05,.05,'metal',0x9aa09f,{x,y:H+.1,z:z1+1},false)}for(const y of[.5,1.1])F.bar([x0-.4,H+y,z1+1],[x1+.4,H+y,z1+1],.025,'metal',0xaab0ae,6);F.box(x1-x0+.6,.85,.03,'glass',0x2a3436,{x:(x0+x1)/2,y:H+.18,z:z1+.98},false);
    for(let i=0;i<4;i++){const a=x0+1+i*5.9,b=a+5.6,zA=z1-12,zB=z1-.6,row=(z:number,y:number)=>Array.from({length:9},(_,j)=>{const t=j/8;return[a+(b-a)*t,H+y+.9*Math.sin(t*Math.PI)*.9,z] as [number,number,number]}),r0=row(zA,3.1),r1=row(zB,2.3);F.add(quads(r0.slice(0,8).map((_,j)=>[r0[j],r1[j],r1[j+1],r0[j+1]])),'fabric',0xcfcfc8,{});for(const z of[zA,zB])for(const x of[a,b])F.bar([x,H+.1,z],[x,H+(z===zA?3.1:2.3),z],.04,'metal',0x8f9593,7);for(let k=0;k<2;k++)F.box(1.5,.74,.8,'timber',0x6a5a49,{x:a+1.5+k*2.6,y:H+.12,z:z1-4-k*3})}
    const h=[] as Pt[];for(let i=0;i<=10;i++)h.push(F.pt(x0-2+i*(x1-x0+4)/10,z1+3.4));c.kit.veg.hedge(h,1.1,1.1)}
  // The name in bronze letters on the river side and over the porch.
  for(const[x,z,h,w]of[[10,1.5,Math.PI,20],[67.8,-.8,Math.PI/2,15]] as [number,number,number,number][]){const s=Math.sin(h),k=-Math.cos(h),q=F.pt(x+s*.62,z+k*.62);c.kit.signs.text('ASIAN CIVILISATIONS MUSEUM',{x:q[0],y:g+C+(w>18?2.5:.42),z:q[1],h:F0(h),size:w>18?1.05:.66,maxW:w,color:w>18?0x4c3a30:0x40352d,font:'serif',glow:.2})}
  // Broad granite steps from the river room down into the water, with a flight cut through them and tall light masts along the top.
  {const q=F.pt(15,58.4),R=new Frame(c,q[0],0,q[1],F0(Math.PI+.3313)),i0=F.pt(15,55.5),y1=Math.max(1.7,c.ground(i0[0],i0[1])),n=5,d=1.25,o={f:.25,hue:.2};for(let i=0;i<n;i++){const t=lerp(y1,.42,(i+.6)/n);for(let k=0;k<8;k++)R.box(3.23,t+1.2,d+.02,S,[0x8e8a7f,0x949084,0x87837a][(i*3+k*5)%3],{x:-11.4+k*3.26,y:-1.2,z:-(i+.5)*d,...o});R.box(26.1,.07,.16,S,0xa7a398,{y:t-.02,z:-(i+1)*d+.02,...o},false);for(const x of[-6.5,7.5])R.box(2.6,(y1-.42)/n*.5,d*.5,S,0x9a968a,{x,y:t,z:-(i+.25)*d,...o},false)}
    R.box(27.4,1.55,2.6,S,0x7f7c72,{y:-1.2,z:-n*d-1.2,...o});for(const e of[-1,1])R.box(.6,y1+1.25,n*d+.3,S,0x8a867b,{x:e*13.3,y:-1.2,z:-n*d/2,...o});for(let i=0;i<5;i++){const x=-11+i*5.5;R.box(.2,7.2,.2,'metal',0x7b8182,{x,y:y1,z:.9});for(const v of[5.4,6.2,6.9])R.box(.18,.26,.34,'metal',0x4d5354,{x:x+.16,y:y1+v,z:.8},false)}}
  // The white figure at the landing place, arms folded, on its square plinth.
  {const x=-575,z=-285,y=c.ground(x,z),R=new Frame(c,x,y,z,-2.4),W=0xc9c8c1,o={f:1,hue:.5,k:3};R.box(3.4,.3,3.4,S,0xa9a69b,{...o});R.box(2.1,.35,2.1,S,W,{y:.3,...o});R.box(1.55,1.7,1.55,S,W,{y:.65,...o});R.box(1.9,.22,1.9,S,W,{y:2.35,...o});R.box(.5,.42,.04,'metal',0x3c3a33,{y:1.3,z:-.79},false);
    R.add(new T.LatheGeometry(([[0,0],[.3,0],[.3,.08],[.21,.15],[.2,.9],[.3,1.05],[.33,1.25],[.27,1.55],[.34,1.85],[.33,2.02],[.13,2.12],[.1,2.2],[0,2.22]] as Pt[]).map(p=>new T.Vector2(p[0],p[1])),16),S,W,{y:2.57,s:[1,1,.72],...o});R.add(new T.SphereGeometry(.16,14,12),S,W,{y:4.92,s:[.88,1.15,1],...o});for(const e of[-1,1]){R.bar([e*.33,4.5,0],[e*.4,4.12,-.08],.09,S,W,8,1);R.bar([e*.4,4.12,-.08],[-e*.12,4.16,-.27],.08,S,W,8,1)}R.box(.52,1,.1,S,W,{y:2.7,z:.2,...o});c.world.addPost(x,z,1.1,y-1,y+5)}
  // Lamps that wash the walls after dark.
  for(const p of along([F.pt(-60,36),F.pt(-6,30),F.pt(46,48)],13,4))glow(c,p.x,p.z,9,0xffd9a0,.5);for(const p of along([F.pt(72,-20),F.pt(72,18)],10,3))glow(c,p.x,p.z,9,0xffd9a0,.6);
  c.world.addPoly(P.map(q=>F.pt(...q)),g-3,g+18);c.world.addPoly(rect(1.2,25.6,1.6,32.4).map(q=>F.pt(...q)),g-3,g+6);
}
/** Heading of a direction given on the building's own axes. */
const F0=(h:number)=>h+35.09*Math.PI/180;
