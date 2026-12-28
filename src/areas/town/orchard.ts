import * as T from 'three';import {breathe} from '../../core/pace';
import {Site,bead,motif,net,bed,clearOf,frontage,kerb,lin,off,stairHead,street,swag,wall,Spot,PARTS,type Ctx,type Pt,type Sample,type V3} from './kit';
/* Orchard Road at eye level, Tanglin to Dhoby Ghaut, in four lengths that load one by one: planted granite beds along the kerbs, lit
   mall fronts under canopies, stairs down to the underpasses, and the year-end light-up.
   The light-up follows 2026's as the organisers describe it: vines, Christmas trees and mistletoe in three shades of gold, from
   Tanglin Road to Dhoby Ghaut. No openly licensed picture of it exists yet, so how it hangs (three motifs on wires between tall kerb
   poles) is taken from a dated photo of 24 December 2023. */
export const LIGHT_UP=true;
const GOLD=[0xffb52e,0xffd98a,0xe08a1c];
const hash=(n:number)=>{const s=Math.sin(n*127.1)*43758.5453;return s-Math.floor(s)};
/** Kerb and wall read well here: no side road, no missing wall line. */
const good=(L:Sample[],i:number,s:number)=>{const k=kerb(L[i],s);return k<14.5&&wall(L[i],s)>k+2&&[-1,1].every(d=>{const q=L[i+d];return!q||Math.abs(kerb(q,s)-k)<1.6})};
export async function orchard(c:Ctx,part:number){const Q=PARTS[part],s=new Site(c,Q.c[0],Q.c[1],0,1000),L=street('orchard').filter(q=>q[0]>=Q.x[0]&&q[0]<Q.x[1]);
  await breathe();Q.malls.forEach(([id,name,skin,h],i)=>frontage(s,id,L,{name,skin,h,seed:i+part*5,canopy:2.6+(i%3)*.4,reach:46}));
  // Beds between the road and the walkway, broken at crossings, bus stops and side roads.
  await breathe();L.forEach((q,i)=>{if(i%2||!i||i>L.length-2)return;for(const e of[-1,1]){if(!good(L,i,e)||wall(q,e)-kerb(q,e)<6.2)continue;const p=off(q,e*(kerb(q,e)+1.45));if(clearOf(p[0],p[1],15))bed(s,p[0],p[1],q[2],7.4,1.3,(['shrub','shrub','shrub','heliconia','shrub','fern','shrub','shrub','bougainvillea'] as const)[(i/2+(e>0?4:0))%9|0])}});
  await breathe();if(LIGHT_UP)lights(s,L);
  await breathe();if(part===0)stairHead(s,-2736,-2252,Math.PI*.15,'ORCHARD UNDERPASS');
  await breathe();if(part===1){stairHead(s,-2600,-2184,2.05,'ORCHARD UNDERPASS');gate(s,-2622,-2153,2.09);for(const[x,z]of[[-2662,-2177],[-2583,-2131]])tree(s,x,z,5.4)}
  await breathe();if(part===2)tree(s,-2140,-1902,9);
  await breathe();await breathe();await s.donePaced()}
const wave=(n:number,f:(t:number)=>Pt):Pt[]=>Array.from({length:n},(_,i)=>f(i/n*6.2832));
/** Outlines of the three motifs, in metres, hanging from nought. */
const VINE=wave(20,t=>[Math.cos(t)*3.1+.3*Math.sin(t*2),-.95+Math.sin(t)*(.95+.22*Math.sin(t*5))]),TREE:Pt[]=[[0,.1],[.75,-.85],[.42,-.85],[1.15,-1.8],[.68,-1.8],[1.6,-2.9],[.22,-2.9],[.22,-3.3],[-.22,-3.3],[-.22,-2.9],[-1.6,-2.9],[-.68,-1.8],[-1.15,-1.8],[-.42,-.85],[-.75,-.85]],LEAFY=(e:number,k:number)=>wave(10,t=>{const u=Math.cos(t)*1.05+1.15,v=Math.sin(t)*.36,a=-.35-k*.75;return[e*(u*Math.cos(a)-v*Math.sin(a)),-.35+u*Math.sin(a)+v*Math.cos(a)]});
/** One span of the light-up every 12 m or so: two vines, a tree or a sprig of mistletoe between them, and a globe on each pole. */
function lights(s:Site,L:Sample[]){const N=s.near,c=s.c;let n=0;for(let i=2;i<L.length-1;i+=2){let q=L[i],j=i;while(j<i+1&&j<L.length-1&&!(good(L,j,-1)&&good(L,j,1)))q=L[++j];if(!(good(L,j,-1)&&good(L,j,1)))continue;const top=9.6,ends=[-1,1].map(e=>{const p=off(q,e*(kerb(q,e)+.5)),y=c.ground(p[0],p[1]);return{p:[p[0]-s.x,y,p[1]-s.z] as V3,w:p}});
    const a:V3=[ends[0].p[0],ends[0].p[1]+top,ends[0].p[2]],b:V3=[ends[1].p[0],ends[1].p[1]+top,ends[1].p[2]],W=Math.hypot(b[0]-a[0],b[2]-a[2]),u:Pt=[(b[0]-a[0])/W,(b[2]-a[2])/W];swag(N,a,b,.5,0);
    // Sheets hang across the road and lean, so they read from both ways and from below.
    const at=(t:number,lean:number)=>(x:number,y:number):V3=>{const f=t+x/W;return[lin(a[0],b[0],f)-u[1]*y*lean,lin(a[1],b[1],f)-2*t*(1-t)+y*Math.cos(lean),lin(a[2],b[2],f)+u[0]*y*lean]};
    for(const m of[.19,.81]){const lean=(n%2?1:-1)*.8,F=at(m,lean);motif(N,VINE,F,GOLD[0],GOLD[1],.08,.17);for(let k=0;k<6;k++){const x=-2.4+k*.96,y=-1.75-.28*hash(n*9+k),p=F(x,y);bead(N,[p[0],p[1]-.25-.35*hash(k+n*3),p[2]],[.1,.17,.1],'emissive',GOLD[k%3])}}
    if(n%3<2){motif(N,TREE.map(([x,y]):Pt=>[x*1.25,y*1.25]),at(.5,.12),GOLD[2],GOLD[1],.09,.19);const p=at(.5,.12)(0,.12);for(const r of[0,1.571])bead(N,p,[.34,.13,.08],'emissive',0xfff0c0,r+.785,-Math.atan2(u[1],u[0]))}
    else{for(const e of[-1,1])for(const k of[0,1])motif(N,LEAFY(e,k),at(.5,.12),GOLD[k*2],GOLD[1],.07,.16);for(let k=0;k<3;k++){const p=at(.5,.12)((k-1)*.3,-.5-(k%2)*.25);bead(N,p,[.2,.2,.2],'emissive',0xfff0c0)}}
    for(const[k,e]of ends.entries()){N.cyl(.1,.07,top+.4,'metal',0xa8adaf,{x:e.p[0],y:e.p[1],z:e.p[2]},6);c.world.addPost(e.w[0],e.w[1],.18,e.p[1]-1,e.p[1]+8);const o:V3=[e.p[0],e.p[1]+6.3,e.p[2]],G=wave(9,t=>[Math.cos(t)*.72,Math.sin(t)*.72]);
      for(const[dx,dz]of[[u[0],u[1]],[-u[1],u[0]]])motif(N,G,(x,y)=>[o[0]+dx*x,o[1]+y,o[2]+dz*x],GOLD[(n+k)%3],GOLD[1],.07,.13);motif(N,[[-.62,.72],[-.3,.95],[-.22,1.5],[0,1.05],[.22,1.5],[.3,.95],[.62,.72]],(x,y)=>[o[0]+u[0]*x,o[1]+y,o[2]+u[1]*x],GOLD[0],GOLD[1],.05,.13)}
    c.kit.props.pool(q[0],q[1],14,0xffc870,.6);n++}void net}
/** Gold cone of bulbs with a star. */
function tree(s:Site,x:number,z:number,h:number){const S=new Spot(s,x,z,0),N=s.near,o=S.p(0,0,0);N.cyl(h*.23,h*.23,.4,'granite',0x8a7a5c,{x:o[0],y:o[1],z:o[2]},18);N.add(new T.ConeGeometry(h*.24,h,18,1,true),'metal',0x9a7328,{x:o[0],y:o[1]+.4+h/2,z:o[2]});N.surf(18,3,(u,v)=>{const a=u*6.2832,r=h*.255*(1-v)+.03;return[o[0]+Math.cos(a)*r,o[1]+.42+h*v,o[2]+Math.sin(a)*r]},net,GOLD[1],{uv:(u,v)=>[u*h*1.5,v*h],pane:[.24,.22,1.1,0]});bead(N,[o[0],o[1]+h+.75,o[2]],[h*.05,h*.075,h*.05],'emissive',0xfff0c0);s.c.world.addPost(x,z,h*.25);s.c.kit.props.pool(x,z,h*1.8,0xffcf80,.9)}
/** Gateway outside ION: a tall gold arch you walk through. */
function gate(s:Site,x:number,z:number,h:number){const S=new Spot(s,x,z,h),N=s.near;for(const b of[-.7,0,.7]){const pts:V3[]=[];for(let i=0;i<=14;i++){const t=i/14*Math.PI;pts.push(S.p(Math.cos(t)*3.1,.2+Math.sin(t)*5.2,b))}N.tube(pts,b?.07:.13,b?'emissive':'metal',b?GOLD[1]:0x9a7328,5,28);if(b)for(let i=0;i<=26;i++){const t=i/26*Math.PI;bead(N,S.p(Math.cos(t)*3.1,.2+Math.sin(t)*5.2,b*1.12),[.24,.1,.1],'emissive',GOLD[i%3],t*2)}}for(const e of[-1,1]){S.box(N,.6,.3,1.9,'granite',0x8a7a5c,e*3.1);S.solid(.7,1.9,2.4,e*3.1)}s.c.kit.props.pool(x,z,10,0xffcf80,.9)}
