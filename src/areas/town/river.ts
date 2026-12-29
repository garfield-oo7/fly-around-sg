import * as T from 'three';import {segDist} from '../../core/geo';import {breathe} from '../../core/pace';
import {buildBuildings} from '../../kit/buildings';import {Wakes} from '../../island/working/marks';
import {Site,Spot,lin,off,shell,street,wall,type Ctx,type Pt,type V3} from './kit';import type {Sample} from './map';
import {uniforms} from '../../core/env';import {Dots,LAMP_GLSL,bulb,lampNo} from '../marinabay/lamps';
/* The Singapore River on foot, from photos of November 2023 and April 2024: Clarke Quay's canopies over Read Street and Clarke Street, the
   riverside tables under their small domes, Read Bridge, and Boat Quay's tables and moored bumboats. */
/* After dark spotlights on the trunks throw colour up into the sheets: violet, magenta, orange, some left white, each canopy its own and slowly
   changing ("Clarke Quay" at 19:15 and 19:28, Wikimedia Commons, 2014). They go out one by one when the bars shut. */
const sail=shell.clone();sail.name='shell';sail.userData.pane=true;sail.customProgramCacheKey=()=>'sg-sail';
sail.onBeforeCompile=(sh,r)=>{shell.onBeforeCompile(sh,r);Object.assign(sh.uniforms,uniforms);const a='totalEmissiveRadiance+=vec3(1.,.80,.56)*vP.z*uNight*';if(!sh.fragmentShader.includes(a))return;
  sh.fragmentShader=sh.fragmentShader.replace('#include <common>','#include <common>\n'+LAMP_GLSL).replace(a,`float cn=floor(vP.z*.1),ck=fract(cn*.618+uTime*.006)*4.;vec3 c0=vec3(.62,.24,1.),c1=vec3(1.,.22,.62),c2=vec3(1.,.42,.14),c3=vec3(.95,.86,.80);vec3 cc=ck<1.?mix(c0,c1,smoothstep(.4,.9,ck)):ck<2.?mix(c1,c2,smoothstep(.4,.9,ck-1.)):ck<3.?mix(c2,c3,smoothstep(.4,.9,ck-2.)):mix(c3,c0,smoothstep(.4,.9,ck-3.));
   totalEmissiveRadiance+=cc*(vP.z-cn*10.)*.30*lampOn(${lampNo('river')}.,vec3(cn*31.,0.,cn*17.))*`)};
/** One canopy: a steel tree whose branches hold a folded, clear sheet above the roofs. Glows at night. */
function canopy(s:Site,x:number,z:number,R:number,H:number,turn:number){const A=s.all,N=s.near,c=s.c,g=c.ground(x,z),X=x-s.x,Z=z-s.z,n=8,hue=10*(1+Math.abs(Math.round(x*7+z*13))%19),P=(i:number,r:number,y:number):V3=>{const a=turn+i*Math.PI/n;return[X+Math.cos(a)*r,g+y,Z+Math.sin(a)*r]};
  for(let i=0;i<4;i++){const a=turn+i*Math.PI/2+.39,f:V3=[X+Math.cos(a)*.75,g,Z+Math.sin(a)*.75],k:V3=[X+Math.cos(a)*.45,g+H*.56,Z+Math.sin(a)*.45];A.bar(f,k,.14,'metal',0xdfe2e3,6);for(const e of[-1,1]){const j=i*4+1+(e>0?2:0);A.bar(k,P(j,R*.72,H+.2),.1,'metal',0xdfe2e3,5,.06)}N.bar(k,P(i*4+2,R*.42,H-1),.07,'metal',0xdfe2e3,4)}
  // Folded petals: ridges high, valleys low, dipping to the middle where rain runs down the trunk.
  for(let i=0;i<n*2;i++){const hi=(j:number)=>j%2?.95:0,a=P(i,R*(i%2?1:.9),H+1.3+hi(i)),b=P(i+1,R*(i%2?.9:1),H+1.3+hi(i+1)),m0=P(i,R*.45,H+.2+hi(i)*.5),m1=P(i+1,R*.45,H+.2+hi(i+1)*.5),o:V3=[X,g+H-1.1,Z];A.tri(a,b,m1,sail,0xe9eef2,[0,.5,2.2+hue,0]);A.tri(a,m1,m0,sail,0xe9eef2,[0,.5,3+hue,0]);A.tri(m0,m1,o,sail,0xe9eef2,[0,.5,4.2+hue,0]);A.bar(a,b,.07,'metal',0xe6e9ea,4);if(i%2)N.bar(o,a,.05,'metal',0xe6e9ea,4)}
  N.add(new T.OctahedronGeometry(.5),bulb('river'),0xffe6c8,{x:X,y:g+H*.58,z:Z});c.world.addPost(x,z,.95,g-1,g+6);c.kit.props.pool(x,z,R*1.2,0xffd9b0,.9)}
const CORAL=0xd99c84;
/** The deck and its waving parapet between two dining decks, so the terrace runs unbroken along the water. */
function link(s:Site,a:Deck,b:Deck){const d=Math.hypot(b.x-a.x,b.z-a.z),u:Pt=[(b.x-a.x)/d,(b.z-a.z)/d],w:Pt=[u[1],-u[0]],y=Math.max(a.y,b.y)-.012,at=(t:number,o:number):Pt=>[a.x+u[0]*t+w[0]*o,a.z+u[1]*t+w[1]*o],v=(q:Pt,Y:number):V3=>[q[0]-s.x,Y,q[1]-s.z],t0=2.4,t1=d-2.4,n=6,poly:Pt[]=[at(1,-3),at(d-1,-3),at(d-1,1.6),at(1,1.6)];
  const[p,q,r,o]=poly;s.all.quad(v(o,y),v(r,y),v(q,y),v(p,y),'timber',0x7a5a42);s.all.quad(v(p,y),v(q,y),v(r,y),v(o,y),'timber',0x7a5a42);s.c.world.addSurface(poly,y);s.c.world.addWall(at(t0,1.6),at(t1,1.6),y-1,y+1);
  for(let i=0;i<n;i++){const f=lin(t0,t1,i/n),g=lin(t0,t1,(i+1)/n),h=(t:number)=>y+.78+.2*Math.sin(t*2.1+a.x),A=at(f,1.6),B=at(g,1.6);s.all.quad(v(A,y-.5),v(B,y-.5),v(B,h(g)),v(A,h(f)),'plastic',CORAL);s.all.quad(v(B,y-.5),v(A,y-.5),v(A,h(f)),v(B,h(g)),'plastic',CORAL)}}
type Deck={x:number;z:number;h:number;y:number};
/** A dining deck at the water's edge: orange scalloped side, a ribbed dome hung from a leaning hoop. `h` looks at the river. */
function pad(s:Site,x:number,z:number,h:number,y:number,k:number,lo:number,hi:number){const S=new Spot(s,x,z,h,y),N=s.near,A=s.all,R=3,p=(a:number,r:number,yy:number)=>S.p(Math.sin(a)*r,yy,-Math.cos(a)*r);const g=new T.CylinderGeometry(R,R*.9,.5,20);A.add(g,'timber',0x7a5a42,{x:x-s.x,y:y-.23,z:z-s.z});
  const n=Math.round((hi-lo)/.21),da=(hi-lo)/n;for(let i=0;i<n;i++){const a=lo+i*da,b=a+da,h0=.78+.2*Math.sin(i*1.35+k),h1=.78+.2*Math.sin((i+1)*1.35+k);for(const[u,v,w0,w1]of[[a,b,h0,h1],[b,a,h1,h0]] as number[][])A.quad(p(u,R,-.5),p(v,R,-.5),p(v,R*1.03,w1),p(u,R*1.03,w0),'plastic',CORAL)}
  A.lathe([[2.75,2.75],[2.6,2.95],[1.9,3.35],[1,3.62],[.15,3.7]],'fabric',0xe9e6dd,{x:x-s.x,y,z:z-s.z},14);A.lathe([[.15,3.66],[1,3.58],[1.9,3.31],[2.75,2.72]],'fabric',0xd8c9b0,{x:x-s.x,y,z:z-s.z},14);N.add(new T.TorusGeometry(2.74,.05,4,20).rotateX(Math.PI/2),'metal',0x6c7478,{x:x-s.x,y:y+2.75,z:z-s.z});
  const hoop=(t:number):V3=>S.p(Math.cos(t)*1.7,Math.sin(t)*6.6,-.9+Math.sin(t)*.9);for(let i=0;i<10;i++)A.bar(hoop(Math.PI*i/10),hoop(Math.PI*(i+1)/10),.07,'metal',0xdfe3e5,5);A.bar(hoop(Math.PI/2),S.p(0,3.7,0),.03,'steel',0xcfd4d6,4);N.cyl(1.7,1.7,.05,'emissive',0xffdcae,{x:x-s.x,y:y+3.3,z:z-s.z},14);
  for(const e of[-1.2,1.2]){const q=S.p(e,0,.2);N.cyl(.4,.4,.05,'timber',0xe9e2d2,{x:q[0],y:q[1]+.72,z:q[2]},10);N.cyl(.05,.05,.72,'metal',0x3a3d40,{x:q[0],y:q[1],z:q[2]},5);for(const f of[-.7,.7]){const w=S.p(e,0,.2+f);N.box(.42,.45,.42,'timber',0x8a5a3a,{x:w[0],y:w[1],z:w[2]})}}
  s.c.world.addSurface(Array.from({length:12},(_,i):Pt=>{const a=i*Math.PI/6;return[x+Math.cos(a)*R,z+Math.sin(a)*R]}),y);const m=Math.round((hi-lo)/.42),dw=(hi-lo)/m;for(let i=0;i<m;i++){const a=lo+i*dw,q=S.at(Math.sin(a)*R,-Math.cos(a)*R),w=S.at(Math.sin(a+dw)*R,-Math.cos(a+dw)*R);s.c.world.addWall(q,w,y-1,y+1)}s.c.kit.props.pool(x,z,5,0xffd0a0,1)}
/** Single lamps along a quay, each strong enough to draw its own streak on the water: a tall white or gold one every dozen metres, and between them the
    coloured lights of the places to eat, which go out as each one shuts ("View of Clark Quay from Singapore River", 2009, 19:28). */
function quayLamps(c:Ctx,P:Pt[],step:number,col:number[],seed:number){const D=new Dots(),r=c.rand(seed);let d=step/2,n=0;for(let i=1;i<P.length;i++){const a=P[i-1],b=P[i],l=Math.hypot(b[0]-a[0],b[1]-a[1]);while(d<l){const x=lin(a[0],b[0],d/l),z=lin(a[1],b[1],d/l),y=Math.max(1.4,c.ground(x,z));
    if(n++%3===0)D.add(x,y+4.1,z,n%2?0xfff0d8:0xffc87e,n%4===1?1.7+.9*r():.4+.35*r());else{const k=r();if(k<.72)D.add(x+r()-.5,y+2+r()*1.3,z+r()-.5,col[r()*col.length|0],.14+.6*r()*r()*r(),99)}d+=step}d-=l}c.root.add(D.bake(()=>(c.env.scene.fog as T.FogExp2).density))}
export const CANOPY=['r9573322','r9573323'];
export async function clarke(c:Ctx){const s=new Site(c,-1165,-590,0,560);
  await breathe();const line=(P:Pt[],step:number,R:number,H:number)=>{let d=step/2;for(let i=1;i<P.length;i++){const a=P[i-1],b=P[i],l=Math.hypot(b[0]-a[0],b[1]-a[1]);while(d<l){canopy(s,lin(a[0],b[0],d/l),lin(a[1],b[1],d/l),R,H,d*.13);d+=step}d-=l}};
  await breathe();line([[-1126,-697],[-1173,-588],[-1206,-506]],16.4,9.6,14.6);line([[-1112,-559],[-1166,-585]],15.6,7.6,14.6);line([[-1181,-591],[-1236,-615]],15.6,7.6,14.6);
  // The long riverside block as the row of houses it is: each its own colour, roof and gable, standing just proud of the block behind.
  await breathe();const FR:Pt[]=[[-1198.4,-507.4],[-1165.2,-521.4],[-1111,-552.4]],WL=[0xe3b9c4,0xe9d9a0,0xb9cfc0,0xd8a58c,0xefe6d4,0xb4c4dc,0xd9b6d0,0xe6c48a],row:any[]=[],face:Record<string,{wall:number;lit:number}>={};let n0=0,e0=.2;for(let i=1;i<FR.length;i++){const a=FR[i-1],b=FR[i],l=Math.hypot(b[0]-a[0],b[1]-a[1]),u:Pt=[(b[0]-a[0])/l,(b[1]-a[1])/l],v:Pt=[u[1],-u[0]];while(e0+7.4<l&&n0<11){const q=(t:number,w:number):Pt=>[a[0]+u[0]*t+v[0]*w,a[1]+u[1]*t+v[1]*w],D=i===1?16:Math.min(15,8+(l-e0)*.16),id='cq'+n0;row.push({id,kind:'retail',poly:[q(e0,0),q(e0+7.4,0),q(e0+7.4,D),q(e0,D)],h:[11.6,10.2,12.2][n0%3],minH:0,levels:3,hSource:'e',f:'shophouse'});face[id]={wall:WL[n0%8],lit:.713};e0+=7.5;n0++}e0=.2}
  await breathe();buildBuildings(row,{batch:c.batch,ground:{height:c.ground} as any,world:c.world,skip:new Set(),facades:face,detail:()=>1});for(const b of row)for(const t of[.2,.8]){const[p,q]=[b.poly[0],b.poly[1]];s.glow(lin(p[0],q[0],t)-s.x,lin(p[1],q[1],t)-s.z+2,5,[0xff9ad0,0x9ab8ff,0xffd9a0][n0++%3],.9)}
  // The riverside decks.
  await breathe();const E:Pt[]=[[-1113,-537],[-1142,-517],[-1185,-497]];const D:Deck[]=[];let d=4;for(let i=1;i<E.length;i++){const a=E[i-1],b=E[i],l=Math.hypot(b[0]-a[0],b[1]-a[1]),u:Pt=[(b[0]-a[0])/l,(b[1]-a[1])/l],n:Pt=[-u[1],u[0]],w:Pt=n[1]>0?n:[-n[0],-n[1]];while(d<l){const x=a[0]+u[0]*d+w[0]*1.6,z=a[1]+u[1]*d+w[1]*1.6,y=Math.max(1.6,c.ground(x-w[0]*5,z-w[1]*5))+.05;D.push({x,z,h:Math.atan2(w[0],-w[1]),y});d+=8.2}d-=l}
  await breathe();quayLamps(c,[[-1080,-556],[-1112,-540],[-1141,-520],[-1184,-500],[-1206,-491]],3.9,[0xff4a2c,0xff8a3c,0xffb45c,0xffcf92,0xff3f66,0x58b8ff,0x9a58ff,0x4dffa0,0xffcf92],71);
  await breathe();D.forEach((q,i)=>{pad(s,q.x,q.z,q.h,q.y,i,i?-1.05:-1.68,i<D.length-1?1.05:1.68);if(i)link(s,D[i-1],q)});
  await breathe();
  const gate=new Spot(s,-1206,-502,2.75),steel=0x264348,clearance=5;
  for(const a of [-5.5,5.5]){
    const [x,z]=gate.at(a,0),base=c.ground(x,z)-gate.y;
    gate.box(s.all,.22,clearance-base,.26,'metal',steel,a,base);
    c.world.addPost(x,z,.16,gate.y+base,gate.y+clearance)
  }
  gate.box(s.all,11.8,1.4,.32,'metal',steel,0,clearance);
  const [x,z]=gate.at(0,-.18);
  c.kit.signs.text('CLARKE QUAY',{x,y:gate.y+clearance+.7,z,h:gate.h,size:.82,maxW:10.8,color:0xfff2dc,font:'light',glow:.45});
  for(const[x,z,h]of[[-1158,-499,1.1],[-1096,-528,1.1],[-1225,-470,.4]])c.kit.props.bumboat(x,z,h);await breathe();await s.donePaced()}
/** Read Bridge. One longitudinal section for the deck, rails, piers and walking surface.
 * The distances and levels are the island survey of w170501882, south to north. */
export function read(c:Ctx){
  const s=new Site(c,-1212.55,-463.7,Math.atan2(3.7,59.2),520),A=s.all,N=s.near,W=0xfaf8f0;
  const z=[29.6,21.9,14.2,6.4,-1.3,-9,-16.7,-24.5,-29.6],y=[6.7,7.1,7.3,7.5,7.5,7.3,7.1,6.7,6.4],half=6.3;
  c.world.addStrip(z.map(v=>s.out([0,v])),half*2,y);
  for(let i=1;i<z.length;i++){
    const a=i-1,at=(j:number,x:number,h=0):V3=>[x,y[j]+h,z[j]];
    A.quad(at(a,-half),at(a,half),at(i,half),at(i,-half),'granite',0xaaa294);
    A.quad(at(a,half,-.9),at(a,-half,-.9),at(i,-half,-.9),at(i,half,-.9),'concrete',0xa3a19b);
    for(const e of [-1,1]){
      const x=half*e,beam=(h:number,w:number,d:number)=>A.beam(at(a,x,h),at(i,x,h),w,d,'plastic',W);
      beam(-.75,.35,1.5);beam(.02,.6,.14);beam(1.12,.22,.12);beam(.18,.16,.12);
      const m=Math.round((z[a]-z[i])/.3);
      for(let j=0;j<m;j++){const t=(j+.5)/m;N.box(.06,.9,.06,'plastic',W,{x,y:lin(y[a],y[i],t)+.2,z:lin(z[a],z[i],t)})}
      A.box(.3,1.3,.3,'plastic',W,{x,y:y[i]-.05,z:z[i]});
      if(i%2===0)c.kit.props.lamp(...s.out([x-e*.3,z[i]]),s.h+e*Math.PI/2,'heritage',y[i]);
      c.world.addWall(s.out([x,z[a]]),s.out([x,z[i]]),Math.min(y[a],y[i])-1,Math.max(y[a],y[i])+1.3);
      for(const t of [.25,.75]){
        const v=lin(z[a],z[i],t),h=lin(y[a],y[i],t);
        N.beam([x-e*1.4,h-.9,v],[x,h-1.45,v],.16,.3,'plaster',0xb9b7ae)
      }
    }
  }
  for(const i of [2,6]){
    const height=y[i]-.88+3;
    A.box(11.4,height,2,'stone',0xb3ab9c,{y:-3,z:z[i]});
    for(const e of [-1,1])A.cyl(1,1,height,'stone',0xb3ab9c,{x:e*5.7,y:-3,z:z[i]},10)
  }
  s.done()
}
/** Table, four chairs and an umbrella, in 260 triangles. */
function cafe(s:Site,x:number,z:number,h:number,col:number){const S=new Spot(s,x,z,h),N=s.near,p=S.p(0,0,0),WD=0x6a4a34;N.cyl(.42,.42,.05,'timber',WD,{x:p[0],y:p[1]+.72,z:p[2]},8);N.cyl(.035,.035,2.7,'timber',0x8a6a48,{x:p[0],y:p[1],z:p[2]},5,true);N.cyl(1.55,.05,.62,'fabric',col,{x:p[0],y:p[1]+2.15,z:p[2]},8,true);N.add(new T.CylinderGeometry(.05,1.55,.6,8,1,true).scale(-1,1,1),'fabric',col,{x:p[0],y:p[1]+2.43,z:p[2]});N.cyl(1.56,1.56,.16,'fabric',col,{x:p[0],y:p[1]+2.02,z:p[2]},8,true);
  for(const[a,b]of[[0,-.85],[0,.85],[-.85,0],[.85,0]]){S.box(N,.42,.05,.42,'timber',WD,a,.43,b);S.box(N,a?.05:.42,.45,a?.42:.05,'timber',WD,a*1.22,.45,b*1.22);S.box(N,.34,.43,.34,'metal',0x2a2624,a,0,b)}S.solid(1.7,1.7,.8)}
/** Metres from each Boat Quay sample to the river wall, on its right. Measured from the map's shoreline. */
const EDGE=[6.2,5.7,5.3,4.9,4.4,6.4,6.1,5.7,5.4,5.1,4.7,4.4,4.1,5,6.3,7.6,8.7,9.8,8.7,6.3,6.8,7.3,7.8,8.3,8.8,9.3,9.8,10.3,10.8,11.3,11.8,12.3,12.7,12,11.4,10.5,9.7,8.9,8.7,8.6,8.5,8.6,8.5,8.4,8.3,9.5,11.7,11.2,10.9,10.7,10.4,10.1,9.9,9.7,9.1,8.6,8,7.4,6.8,6.3,5.7,5.1,4.6,4.8,4.7,4.5,4.5,4.4,4.3,4.2,4.2,4.8,5.1,5.4,5.6,5.9,6.2,6.4,6.7,6.7,6.9,7.1,7.3,7.7,8.5,9.4,10.1,9.8,9.5,9.2,9.8,9.8,9.9,9.9,10,10,10.1,10.1,10.3,10.2,...Array(12).fill(9.8)];
/** A dining table for four with cloth or bare top, bistro chairs pushed in at odd angles, glasses and a menu stand. */
function dine(S:Spot,a:number,b:number,k:number,r:()=>number){const N=S.s.near,wood=[0x5a3a26,0x3a2a20,0x7a5636][k%3],cloth=k%4===1;if(cloth){S.box(N,.92,.28,.92,'fabric',k%8===1?0xd9d5c8:0x7c231f,a,.5,b);S.box(N,.4,.5,.4,'metal',0x222426,a,0,b)}else{S.box(N,.86,.045,.86,'timber',wood,a,.72,b);S.box(N,.07,.72,.07,'metal',0x222426,a,0,b);S.box(N,.5,.03,.5,'metal',0x222426,a,0,b)}
  for(let i=0;i<3;i++)S.box(N,.05,.13,.05,'plastic',[0xcfd6d4,0x7a1f1c,0x2f4a35][i],a+(r()-.5)*.6,.77,b+(r()-.5)*.6);const cane=[0x3b2c22,0x6d4a2e,0x1f2224,0x8a6a45][k%4];
  for(let i=0;i<4;i++){const t=i*Math.PI/2+(r()-.5)*.5,R=.72+r()*.16,x=a+Math.sin(t)*R,z=b-Math.cos(t)*R,c=Math.abs(Math.sin(i*Math.PI/2))>.5;S.box(N,.42,.05,.42,'timber',cane,x,.43,z);S.box(N,c?.045:.4,.46,c?.4:.045,'timber',cane,a+Math.sin(t)*(R+.2),.47,b-Math.cos(t)*(R+.2));for(const u of[-.17,.17])for(const v of[-.17,.17])S.box(N,.035,.44,.035,'metal',cane,x+u,0,z+v)}}
/** One restaurant's terrace between the walk and the river rail: boards, a kerb of planters, its own kind of cover, tables, lights. `w` along the water, `d` deep. */
function terrace(s:Site,x:number,z:number,h:number,y:number,w:number,d:number,k:number,r:()=>number){const S=new Spot(s,x,z,h,y),A=s.all,N=s.near,kind=[0,1,0,2,1,0,2,1][k%8],C=[0x7c231f,0xd8ceb4,0x274a3c,0x8a4a22,0x2b3f5c,0xcfc7b6,0x5c1f28,0x3a3d3f][(k*5+2)%8],post=[0x2a2d2e,0x5a3c28,0xb9bdbc][k%3];
  // Local x runs along the water, -z is the river side.
  S.box(A,w,.13,d,'timber',[0x6d533c,0x5c4a3a,0x7d6248][k%3],0,0,0);for(let i=1;i<w/.5;i++)S.box(N,.012,.006,d,'plastic',0x1c1713,-w/2+i*.5,.13,0);
  if(kind===0){// A long awning on steel posts: shallow slope to the water, scalloped valance, ribs under the cloth, two fans.
    const n=Math.max(2,Math.round(w/3)),hi=3.05,lo=2.55,D=d+.7,rise=Math.atan2(hi-lo,D),m=Math.round(w/.55),two=k%3===0?0xd8d2c2:C;for(let i=0;i<m;i++)S.box(A,w/m+.004,.035,D/Math.cos(rise),'fabric',i%2?two:C,-w/2+(i+.5)*w/m,(hi+lo)/2,0,{rx:-rise});for(let i=0;i<m;i++){S.box(N,w/m-.03,.26+.05*(i%2),.02,'fabric',i%2?two:C,-w/2+(i+.5)*w/m,lo-.24,-D/2+.02);S.box(N,w/m-.03,.22,.02,'fabric',i%2?two:C,-w/2+(i+.5)*w/m,hi-.2,D/2-.02)}
    for(let i=0;i<=n;i++){const a=-w/2+.12+i*(w-.24)/n;S.box(A,.08,lo-.05,.08,'metal',post,a,.1,-d/2+.15);S.box(A,.08,hi-.12,.08,'metal',post,a,.1,d/2-.15);S.box(N,.05,.07,D/Math.cos(rise),'metal',post,a,(hi+lo)/2-.08,0,{rx:-rise})}
    for(let i=0;i<n;i++){const a=-w/2+(i+.5)*w/n;S.box(N,.03,.32,.03,'metal',0x2a2d2e,a,(hi+lo)/2-.4,0);S.box(N,1.25,.02,.13,'metal',0x3a3027,a,(hi+lo)/2-.43,0);S.box(N,.13,.02,1.25,'metal',0x3a3027,a,(hi+lo)/2-.43,0)}}
  else if(kind===1){// Square market parasols on heavy feet, each a little out of true.
    const n=Math.max(1,Math.round(w/3.1));for(let i=0;i<n;i++){const a=-w/2+(i+.5)*w/n,q=Math.min(w/n-.1,d+.4,3)/2,t=2.35+r()*.18,lean=(r()-.5)*.03;S.box(N,.6,.12,.6,'granite',0x6d6a64,a,.13,0);S.box(A,.055,3.1,.055,'timber',0x8a6a48,a,.1,0,{rz:lean});const P=(u:number,v:number,Y:number)=>S.p(a+u+lean*Y,Y,v),top=P(0,0,t+.72);
      for(const[u,v,u2,v2]of[[-1,-1,1,-1],[1,-1,1,1],[1,1,-1,1],[-1,1,-1,-1]]){const p=P(u*q,v*q,t),o=P(u2*q,v2*q,t),e=P((u+u2)/2*q,(v+v2)/2*q,t+.07);for(const[c0,c1]of[[p,e],[e,o]] as [V3,V3][]){A.tri(c0,c1,top,'fabric',C);A.tri(c1,c0,top,'fabric',C)}for(const[c0,c1]of[[p,e],[e,o]] as [V3,V3][]){const l=(v3:V3):V3=>[v3[0],v3[1]-.2,v3[2]];N.quad(l(c0),l(c1),c1,c0,'fabric',C);N.quad(l(c1),l(c0),c0,c1,'fabric',C)}N.bar(P(0,0,t+.05),P(u*q*.96,v*q*.96,t+.02),.014,'timber',0x8a6a48,4)}S.box(N,.09,.12,.09,'timber',0x8a6a48,a,t+.7,0)}}
  else{// A timber pergola: posts, twin beams, slats, creepers and strings of bulbs.
    const n=Math.max(2,Math.round(w/3.2)),H=2.7,W=0x5f4230;for(let i=0;i<=n;i++){const a=-w/2+.12+i*(w-.24)/n;for(const b of[-d/2+.15,d/2-.15])S.box(A,.14,H,.14,'timber',W,a,.1,b);S.box(A,.09,.2,d+.5,'timber',W,a,H,0)}for(const b of[-d/2+.15,d/2-.15])for(const o of[-.1,.1])S.box(A,w+.4,.18,.05,'timber',W,0,H-.12,b+o);const m=Math.round(d/.34);for(let i=0;i<=m;i++)S.box(A,w+.3,.07,.045,'timber',0x6d4d38,0,H+.2,-d/2+i*d/m);
    for(let i=0;i<w/1.1;i++){const q=S.at(-w/2+.4+i*1.1,(i%2?-1:1)*d*.3);s.c.kit.veg.add('bougainvillea',q[0],q[1],{h:.75,y:y+H+.18,variant:i%3?1:0,solid:false})}}
  // Bulbs along the eave, planters at the walk with a gap to come in by, a menu board.
  for(let i=0;i<w/.7;i++){const p=S.p(-w/2+.35+i*.7,2.42-.07*Math.sin(i*1.7),d/2-.05);N.box(.055,.08,.055,'emissive',0xffd28a,{x:p[0],y:p[1],z:p[2]})}
  const gap=(r()-.5)*(w-3);for(let a=-w/2+.55;a<w/2-.3;a+=1.12){if(Math.abs(a-gap)<.95)continue;S.box(A,1.04,.62,.36,k%2?'timber':'concrete',k%2?0x4b3526:0x6f6d67,a,0,d/2+.05);const q=S.at(a,d/2+.05);s.c.kit.veg.add(k%3===1?'fern':'shrub',q[0],q[1],{h:.5+.2*r(),y:y+.55,solid:false})}
  S.box(N,.62,1.05,.05,'timber',0x33261d,gap+1.15,0,d/2+.42,{rx:.16});S.box(N,.52,.86,.02,'plastic',0x15191a,gap+1.15,.12,d/2+.455,{rx:.16});
  const cols=Math.max(1,Math.floor(w/2.05)),rows=Math.max(1,Math.floor((d-.4)/1.95));for(let i=0;i<cols;i++)for(let j=0;j<rows;j++)dine(S,(i-(cols-1)/2)*w/cols+(r()-.5)*.2,(j-(rows-1)/2)*1.95-.05+(r()-.5)*.15,k+(i&1),r);
  S.solid(w,d,2.4);s.glow(S.p(0,0,0)[0],S.p(0,0,0)[2],5,0xffcf98,.9)}
/** Stone stairs cut into the river wall, down to where lighters once unloaded. */
function landing(s:Site,x:number,z:number,h:number,y:number,n=8){const S=new Spot(s,x,z,h,y);for(let i=0;i<n;i++)S.box(s.all,.36,y+1.2-i*.24,1.5,'quay',0x8d9087,-n*.18+i*.36,-y-1.2,-.76);S.box(s.all,1.6,y+1.2-n*.24+.02,1.5,'quay',0x83867c,n*.18+.62,-y-1.2,-.76);S.box(s.all,n*.36+1.9,.32+y+.9-n*.12,.22,'quay',0x8d9087,.4,-y-.9,-1.6)}
// The streets can arrive after this model. Reserve the UOB rail, the
// two plaza planters and the footpath lamp before drawing from the same
// random sequence for both the loose tables and the restaurant terraces.
const quayRail:[Pt,Pt]=[[-611.3,-86.5],[-542.8,-74.8]];
const quayPosts=[[-468.268,-88.078,.75],[-730.323,-243.584,.75],[-677.267,-142.852,.09]];
function reserved(x:number,z:number,r:number){
  return segDist(x,z,...quayRail)<r||quayPosts.some(([u,v,size])=>Math.hypot(x-u,z-v)<r+size)
}
/** Boat Quay: a terrace to each restaurant between the walk and the water, iron lamps, boats tied up below, and two more under way. */
export async function boatquay(c:Ctx){const s=new Site(c,-640,-150,0,420),L:Sample[]=[...street('boatquay'),/* The survey stops short of Elgin Bridge; the walk goes on along the wall. */...Array.from({length:12},(_,i):Sample=>[-733.8-1.189*(i+1),-338.7-4.857*(i+1),-.24,5,60,5,60])],r=c.rand(3),C=[0x8a2f2a,0x2f5a4c,0xe6dcc4,0x274a7a,0xb5652f];let k=0;
  // Below the towers the walk is wide and open: loose tables only.
  await breathe();for(let i=4;i<47;i++){const q=L[i];if(i%9>6||EDGE[i]<5)continue;const p=off(q,Math.min(EDGE[i]-2.1,5.4)),g=c.ground(p[0],p[1]);if(g<1||reserved(...p,1.1)||c.world.blocked(p[0],p[1],g,1.1))continue;cafe(s,p[0],p[1],q[2]+r()*.4,C[(k++/3|0)%5])}
  // The old houses. Terraces of ten to fifteen metres, one after another, with a way through to the water between some.
  await breathe();let i=49;while(i<108){const n=2+(r()*2|0),e=Math.min(108,i+n),A=L[i],B=L[e],ea=Math.min(...EDGE.slice(i,e+1)),far=ea-.75,near=Math.max(1.35,far-4.6),a=off(A,(far+near)/2),b=off(B,(far+near)/2),w=Math.hypot(b[0]-a[0],b[1]-a[1])-1.1,x=(a[0]+b[0])/2,z=(a[1]+b[1])/2,y=c.ground(x,z);
    if(y>.9&&w>4&&!reserved(x,z,1)&&!c.world.blocked(x,z,y,1))terrace(s,x,z,Math.atan2(b[0]-a[0],-(b[1]-a[1]))+Math.PI/2,y+.02,w,far-near,k,r);k++;
    const l=off(B,Math.min(EDGE[e]-.95,far));if(e%2)c.kit.props.lamp(l[0],l[1],B[2]-Math.PI/2,'heritage');i=e+(r()<.25?1:0)}
  await breathe();quayLamps(c,L.slice(6,112).filter((_,i)=>i%3===0).map((q,i)=>off(q,EDGE[6+i*3]-1.1)),4.2,[0xffb45c,0xffcf92,0xffc070,0xffe0b0,0xff7a3c,0xff5040,0x7ad0ff,0xffcf92],72);
  await breathe();for(const q of[63,84]){const w=off(L[q],EDGE[q]+.02);landing(s,w[0],w[1],L[q][2]+Math.PI/2,Math.max(1.4,c.ground(...off(L[q],EDGE[q]-1.5)))+.1)}
  // Moored in line along the wall, two of them side by side.
  await breathe();for(const[q,o,t]of[[51,2.75,.02],[55,2.8,-.03],[59,2.75,.02],[59,7,.05],[69,2.8,-.02],[73,2.75,.03],[79,2.8,0],[90,2.75,.02],[93,2.8,-.02],[104,2.8,0]]){const S=L[Math.floor(q)],p=off(S,EDGE[Math.floor(q)]+o);c.kit.props.bumboat(p[0],p[1],S[2]+t+(q===69?Math.PI:0));
    // Bow and stern lines to iron bollards on the coping, a spring between, and old tyres hung on the wall where she rubs.
    if(o>3)continue;const H=S[2]+t+(q===69?Math.PI:0),dx=Math.sin(H),dz=-Math.cos(H),wl=Math.hypot(S[0]-p[0],S[1]-p[1]),wx=(S[0]-p[0])/wl,wz=(S[1]-p[1])/wl,g=Math.max(1.4,c.ground(S[0]+(p[0]-S[0])*.5,S[1]+(p[1]-S[1])*.5)),line=(b:number,yb:number,e:number,sag:number)=>{const A:V3=[p[0]+dx*b+wx*.5-s.x,yb,p[1]+dz*b+wz*.5-s.z],B:V3=[p[0]+dx*(b+e)+wx*(o+.42)-s.x,g+.34,p[1]+dz*(b+e)+wz*(o+.42)-s.z],P=(k:number):V3=>[lin(A[0],B[0],k),lin(A[1],B[1],k)-sag*4*k*(1-k),lin(A[2],B[2],k)];for(let k=0;k<8;k++)s.near.bar(P(k/8),P((k+1)/8),.022,'rope',0xa3977c,5);s.near.cyl(.13,.1,.36,'metal',0x22282a,{x:B[0],y:g+.08,z:B[2]},10);s.near.cyl(.17,.17,.07,'metal',0x22282a,{x:B[0],y:g+.42,z:B[2]},10)};
    line(5.5,2.0,2.4,.22);line(-6.1,1.55,-2.2,.18);line(4.9,1.9,-3.2,.3);for(const b of[-3.6,-.4,2.9]){const x=p[0]+dx*b+wx*(o-.2)-s.x,z=p[1]+dz*b+wz*(o-.2)-s.z;s.near.add(new T.TorusGeometry(.34,.12,7,16),'plastic',0x18191a,{x,y:.85,z,ry:-H+Math.PI/2});s.near.bar([x,1.18,z],[x+wx*.25,g+.1,z+wz*.25],.016,'rope',0x8d8168,4)}}
  // Two at walking pace on a long loop, kept to the Boat Quay side of midstream.
  await breathe();const P=new T.CatmullRomCurve3(([[-437,-131],[-481,-114],[-527,-113],[-578,-126],[-628,-185],[-669,-249],[-692,-307],[-706,-326],[-712,-296],[-695,-238],[-654,-167],[-593,-107],[-532,-97],[-482,-99],[-434,-116],[-424,-124]] as Pt[]).map(([x,z])=>new T.Vector3(x,0,z)),true),len=P.getLength(),W=new Wakes(),o=new T.Vector3(),d=new T.Vector3(),run=[.05,.62].map(at=>({at,b:c.kit.props.bumboat(0,0,0)}));
  await breathe();for(const _ of run)W.add(0,0,0,12.5,3.6,2.1,40);W.bake();W.mesh.userData.noMirror=true;c.root.add(W.mesh);const at=W.mesh.geometry.getAttribute('a') as T.InstancedBufferAttribute,put=(t:number)=>{run.forEach((q,n)=>{const u=(q.at+2.1*t/len)%1;P.getPointAt(u,o);P.getTangentAt(u,d);const h=Math.atan2(d.x,-d.z);q.b.position.x=o.x;q.b.position.z=o.z;q.b.rotation.y=-h;at.setXYZW(n,o.x,0,o.z,h)});at.needsUpdate=true};put(0);c.onUpdate((_,t)=>put(t));await breathe();await s.donePaced()}
