import * as T from 'three';import {breathe} from '../../core/pace';
import {bricks} from './brick';import {shareLit} from './lit';import {veg} from './veg';
import {STRING,Site,bead,spill,standing,kerbside,lampMat,lin,panel,ring,Spot,row,stall,off,street,swag,type Ctx,type Model,type Pt,type V3} from './kit';
import {arch} from '../../landmarks/sacred';import {hipped,rect} from '../../landmarks/roofs';import {inset,around} from '../../landmarks/util';
/* Little India on foot, from photos of 2016 to 2025: the garland and fruit stalls of Buffalo Road and Campbell Lane, the house of Tan Teng Niah,
   and the gate towers of Sri Veeramakaliamman and Sri Srinivasa Perumal. */
const PAL=[0xc9a08c,0x9db7c4,0xdccda6,0xaebfa4,0xd6bcc0,0xece7dc,0xa9a5b8,0xb88a80,0x9dbab4,0xe4d8c0,0x8aa3b8];
const FLOWERS=['GARLANDS','JASMINE','FRESH FLOWERS','PRAYER ITEMS'];
export async function streets(c:Ctx){const s=new Site(c,-500,-2350,0,420),N=s.near,B=street('buffalo'),C=street('campbell'),R=[0xb8402f,0x2f6f57,0x3a5f8f,0xc98a2a,0x8a9092];
  await breathe();const GREEN=['VEGETABLES','FRUIT','COCONUTS','HERBS','SPICES','PROVISIONS'],kindOf=(n:number)=>n%5===3?2:3;
  await row(s,C,[-1,1],{every:2,w:4.6,d:1.4,gap:1.6,words:FLOWERS,kind:n=>[2,2,1][n%3],cloth:true,roofs:R,seed:1});
  // Tekka's side of Buffalo Road is wide: vegetables, fruit and garlands under cloth, a clear walk behind them.
  bricks(s,C,0,C.length);const lamps=(x:number,y:number,z:number,col:number)=>N.add(new T.OctahedronGeometry(.085,0),lampMat,col,{x,y,z,pane:STRING});
  await breathe();let k=20;for(let i=3;i<B.length-5;i++){const q=B[i],w=q[5];if(w<8.5||w>14||i%5===4||i%2)continue;const p=off(q,-(w-1.5));stall(s,p[0],p[1],q[2]+Math.PI/2,5.4,1.8,{name:kindOf(k)===2?FLOWERS[k%4]:GREEN[(k*5)%6],kind:kindOf(k),cloth:true,roof:R[k%5],board:[0x1f5f4a,0x8c2a22,0x24406e][k%3],ink:0xf6efd8,seed:k*2.3});k++;await breathe()}
  // On the shophouse side the greengrocers set benches against the pillars, a bulb over each, and leave a way along the kerb.
  for(let i=4,k=0;i<B.length-6;i++){const q=B[i],w=q[6];if(w<6.2||w>8.6||w-q[4]<1.55||i%4===1||(i*7)%10<2)continue;const p=off(q,w-.62),y=c.ground(p[0],p[1]),no=.04+.42*((i*37%23)/23);if(c.world.blocked(p[0],p[1],y,.4))continue;standing(s,no,shareLit('bench'+k%5,()=>veg(k%5+2,2.3,.8,1)),lampMat,p[0]-s.x,y,p[1]-s.z,-(q[2]-Math.PI/2),true);new Spot(s,p[0],p[1],q[2]-Math.PI/2).solid(2.3,.8,1);const g=off(q,w-1.3);spill(s,g[0],g[1],3,0xf4f4fa,.6,true);k++;await breathe()}
  // Marigold and jasmine strung over Campbell Lane.
  for(let i=4;i<C.length-3;i+=4){const q=C[i];if(q[5]>8||q[6]>8)continue;for(let j=0;j<9;j++){const t=(j+.5)/9,o=lin(-q[5]+.3,q[6]-.3,t),x=q[0]+Math.cos(q[2])*o,z=q[1]+Math.sin(q[2])*o,y=c.ground(q[0],q[1])+6.4-1.3*4*t*(1-t);lamps(x-s.x,y-.12,z-s.z,j%2?0xf39a1e:0xf6e7c4);for(let k=0;k<6;k++)bead(N,[x-s.x,y-.3-k*.13,z-s.z],[.05-.004*k,.075,.05-.004*k],'fabric',(j+(k>4?1:0))%2?0xc06a14:0xd2c6a6)}
    const P=(e:number):V3=>{const x=q[0]+Math.cos(q[2])*e,z=q[1]+Math.sin(q[2])*e;return[x-s.x,c.ground(q[0],q[1])+6.4,z-s.z]};swag(N,P(-q[5]+.3),P(q[6]-.3),1.3,0)}
  await breathe();kerbside(s,[[C,.5]],31);await breathe();await s.donePaced()}
/** Tekka Centre's corner, as repainted: a lavender block hung out over the entrance, dashes of colour, a slatted window and the name. */
export function tekka(c:Ctx){const s=new Site(c,-640,-2323,0,480),A=s.all,N=s.near,S=new Spot(s,-638.9,-2313.6,-2.373),V=0x8b7cb8;S.box(A,10.6,9.6,5,'plastic',V,0,4.4,1.2);S.box(A,10.8,.3,5.2,'plastic',0x4a4550,0,14,1.2);S.box(A,3,4.4,4,'plastic',V,-3.6,0,1.4);S.box(A,2.6,4.4,3.6,'plastic',0xc8602e,3.4,0,1.8);S.solid(10.2,3.6,5,0,1.6);
  const C=[0xe6c33a,0x7ac04a,0xf08a3a,0xe07aa0];for(let i=0;i<16;i++){const x=((i*37%100)/100-.5)*8.4,y=4.8+(i*53%100)/100*8.8;if(y<8||y>13)S.box(N,.9+(i*7%5)*.3,.2,.06,'plastic',C[i%4],x,y,-1.34)};S.box(A,3.6,4,.1,'emissive',0xc9761e,3,8.4,-1.33);for(let i=0;i<13;i++)S.box(N,4,.1,.5,'metal',0x2e2b30,3,8.3+i*.34,-1.5);
  const T1=(w:string,x:number,y:number,z:number)=>{const t=S.at(x,-1.4);c.kit.signs.text(w,{x:t[0],y:S.y+y,z:t[1],h:S.h,size:z,maxW:4.2,color:0xf2f0f4,font:'bold',glow:.7})};T1('TEKKA CENTRE',-1.45,12.1,.6);T1('\u0ba4\u0bc7\u0b95\u0bcd\u0b95\u0bbe \u0ba8\u0bbf\u0bb2\u0bc8\u0baf\u0bae\u0bcd',-1.45,11,.55);T1('PUSAT TEKKA',-1.45,9.9,.6);['\u7af9','\u811a','\u4e2d','\u5fc3'].forEach((w,i)=>T1(w,-4.35,12.3-i*.85,.62));
  // The long side on Buffalo Road: name, and slats over the upper deck.
  const a:Pt=[-567,-2370],b:Pt=[-624,-2416],l=Math.hypot(b[0]-a[0],b[1]-a[1]),n:Pt=[(b[1]-a[1])/l*-1,(b[0]-a[0])/l],o=n[1]<0?1:-1,Q=new Spot(s,(a[0]+b[0])/2+n[0]*o*.35,(a[1]+b[1])/2+n[1]*o*.35,Math.atan2(n[0]*o,-n[1]*o));for(let i=0;i<24;i++)if(i%4!==3)Q.box(N,2.7,1.5,.12,'plastic',i%5===1?C[i%4]:i%2?V:0xb7a4cc,(i+.5)*3-36,7.9,0);const k=Q.at(0,-.2);Q.box(N,9,1.3,.14,'plastic',0x4a3560,0,5.6,-.02);c.kit.signs.text('TEKKA CENTRE',{x:k[0],y:Q.y+6.75,z:k[1],h:Q.h,size:.85,color:0xffffff,font:'bold',glow:1});s.done()}
export const TTN='w178436852';
/** The last Chinese villa here, 1900, each shutter slat its own colour. Local -z is the front, on the lane beside Kerbau Road. */
export function ttn(c:Ctx){const s=new Site(c,-555,-2449.5,.693,260),A=s.all,N=s.near,Y=s.y,G=0x62a68c,W=0xeee4cf,RED=0x9c2a22;const RB=[0xb0473c,0xd6ab4c,0x43806a,0x4c7b9c,0xe2d5b2,0xc48c90];
  const F=rect(0,4.7,7.8,9.4),K=rect(.4,16.6,14.4,15.2),y1=Y+4.3,y2=Y+8.6;
  A.prism(rect(0,5.8,7.6,7.2),Y-1,y1,'plaster',RED);A.prism(K,Y-1,y1,'plaster',G);A.prism(F,y1,y2,'plaster',W);A.box(7.4,3.9,.1,'plaster',0x3d6f5e,{x:0,y:y1+.3,z:-.02});A.prism(K,y1,y2,'plaster',W);
  // Shutters in painted slats under a round head. `ry` 0 looks along +z.
  const win=(x:number,z:number,ry:number,y:number,f:number,w=1.25,h=2.9,full=true)=>{const a=RB[f%6],b=RB[(f+2)%6],C=Math.cos(ry),S=Math.sin(ry),P=(u:number,d:number)=>({x:x+u*C+d*S,z:z-u*S+d*C});arch(N,N,x,y,z,ry,w,h,{pointed:false,mat:'plaster',glass:RB[(f+1)%6],trim:0xd3a84a,t:.13});
    const H=h-w/2;for(const e of[-1,1]){const p=P(e*w*.24,.1);N.box(w*.45,H*.36,.07,'timber',b,{...p,y:y+.08,ry});N.box(w*.27,H*.24,.1,'timber',0xf0c9c0,{...p,y:y+.18,ry});N.box(w*.45,H*.6,.05,'timber',a,{...p,y:y+H*.38,ry});if(full)for(let i=0;i<7;i++)N.box(w*.34,.1,.1,'timber',RB[(i+f+(e>0?2:0))%6],{...p,y:y+H*.42+i*H*.076,ry})}for(let i=0;i<3;i++){const p=P((i-1)*w*.24,.09);N.box(.16,.3,.05,'plaster',RB[(i+f+3)%6],{...p,y:y+H+.12,ry})}};
  for(let i=0;i<3;i++)win((i-1)*2,-.02,Math.PI,y1+.55,i*2+1,1.45,3.2);
  // Striped pilasters between the front windows, a checked frieze above.
  for(const x of[-3.6,-1,1,3.6]){const big=Math.abs(x)>3;for(let j=0;j<(big?5:3);j++)N.box(.13,3.5,.2,'plaster',RB[(j*2+(big?1:0))%6],{x:x+(j-(big?2:1))*.14,y:y1+.35,z:-.1});N.box(big?.85:.6,.4,.32,'plaster',0xd3a84a,{x,y:y1+3.7,z:-.12});N.box(big?.85:.6,.25,.3,'plaster',0x4c7b9c,{x,y:y1+.1,z:-.12})}
  for(let i=0;i<20;i++)N.box(.2,.22,.12,'plaster',i%2?0xd3a84a:0x43806a,{x:-3.7+i*.39,y:y1+4.05,z:-.1});
  // Verandah below: red back wall with doors, painted posts, green tiles over it.
  for(const x of[-3.6,3.6]){N.box(.6,4.2,.6,'plaster',0xd3a84a,{x,y:Y,z:.35});N.box(.66,1.1,.66,'plaster',0x43806a,{x,y:Y,z:.35});N.box(.5,1.6,.1,'plaster',0x4c7b9c,{x,y:Y+1.5,z:.02})}A.box(7.8,.5,2.2,'timber',0x9a5a3a,{x:0,y:y1-.5,z:1.1});
  N.box(1.5,2.9,.12,'timber',0xb98338,{x:0,y:Y+.15,z:2.14});N.box(.05,2.8,.16,'timber',0x3a2415,{x:0,y:Y+.15,z:2.12});for(const x of[-2.4,2.4]){N.box(1.4,2,.12,'timber',0xb98338,{x,y:Y+1,z:2.14});N.box(.05,1.9,.16,'timber',0x3a2415,{x,y:Y+1.05,z:2.12});N.box(1.3,.55,.1,'plaster',0x4c7b9c,{x,y:Y+3.2,z:2.14})}N.box(6,.05,.12,'emissive',0xffe9c0,{x:0,y:y1-.58,z:1.3});
  N.box(8.6,.12,1.5,'tile',0x2f8f86,{x:0,y:y1-.02,z:-.55,rx:-.32});for(let i=0;i<27;i++)N.cyl(.09,.09,1.5,'tile',0x2f8f86,{x:-4.1+i*.315,y:y1-.68,z:-.56,rx:Math.PI/2-.32},5,true);A.prism(rect(0,.8,8.4,3.4),Y-.4,Y+.12,'tile',0xa05a44);
  // Sides: arched windows in both blocks, colour between them.
  for(const e of[-1,1]){const ry=e*Math.PI/2;for(let i=0;i<3;i++)win(e*3.92,2+i*2.7,ry,y1+.6,i+1,1.2,2.8);const x=.4+e*7.2;for(let i=0;i<5;i++){const z=10.6+i*3;win(x+e*.02,z,ry,y1+.6,i*2+(e>0?1:0),1.25,2.9);N.box(.12,3.9,.5,'plaster',RB[(i*2+1)%6],{x:x+e*.03,y:y1+.1,z:z+1.5});if(i%2===0)win(x+e*.02,z,ry,Y+1,i+2,1.2,2.4,false)}N.box(.16,.3,15.4,'plaster',0xd3a84a,{x,y:y1-.1,z:16.6});N.box(.16,.3,9.4,'plaster',0xd3a84a,{x:e*3.92,y:y1-.1,z:4.7})}
  for(const e of[-1,1])win(e*5.6+.2,8.98,Math.PI,y1+.6,e+3,1.2,2.8);
  // Red tile roofs with a fringe of painted boards.
  const RT={col:0x9a4a35,soffit:0x5a3524,lift:.12,hips:.16,rib:.3,glow:0};hipped(A,N,0,4.6,10.4,12.6,y2+.25,2.2,RT);hipped(A,N,.4,16.6,17,17.6,y2+.25,3,RT);
  for(const[x,z,w,d]of[[0,4.6,10.2,12.4],[.4,16.6,16.8,17.4]])around(rect(x,z,w,d),Math.round((w+d)*2/.42)).forEach((q,i)=>{if(w<12&&q.p[1]>8||w>12&&q.p[1]<8.2&&Math.abs(q.p[0])<4.6)return;const f=Math.abs(Math.abs(q.p[0]-x)-w/2)<.1;N.box(f?.06:.3,.55,f?.3:.06,'plaster',RB[i%5],{x:q.p[0],y:y2-.28,z:q.p[1]})});
  for(const[x,z]of[[-6.4,1.2],[6.4,1.2],[6.4,5.4]])s.tree('coconut',x,z,{h:10.5});for(const x of[-5.4,5.2])s.c.kit.props.planter(...s.out([x,-1.2]),s.h,{w:.8,d:.8,h:.6,plants:'fanpalm'});
  for(const p of[F,K])s.solid(p,Y-2,y2);s.glow(0,-3,9,0xffdca0,.7);s.done()}
/** Gate tower: a stone storey with a tall door, then shrinking tiers crowded with painted figures under a barrel crown. Front is local -z. */
export function gopuram(s:Site,x:number,z:number,w:number,d:number,base:number,H:number,tiers:number,o:{stone?:number;door?:number;lean?:number;vault?:number}={}){const A=s.all,N=s.near,Y=s.y,r=s.c.rand(Math.round(w*31+H)),ST=o.stone??0x8b98a4,D=o.door??3;
  for(const e of[-1,1])A.box((w-D)/2,base,d,panel,ST,{x:x+e*(w+D)/4,y:Y,z,pane:[1.4,1.5,.3,0]});A.box(D,base-4.6,d,'plaster',ST,{x,y:Y+4.6,z});A.box(D,4.6,.3,'timber',0x2a1c14,{x,y:Y,z:z-d/2+1.4});for(const e of[-1,1]){N.box(.5,4.8,.5,'plaster',0xaeb8c0,{x:x+e*(D/2+.3),y:Y,z:z-d/2-.1});N.box(.9,2.1,.5,'plaster',0x6f93b5,{x:x+e*(w/2-1),y:Y+1.2,z:z-d/2-.12});fig(N,x+e*(w/2-1),Y+1.4,z-d/2-.42,1.7,PAL[6],PAL[2])}
  for(let i=0;i<6;i++)for(const e of[-1,1])N.box(.05,3.9,.08,'metal',0xc99b3b,{x:x+e*(.2+i*(D/2-.3)/6),y:Y+.3,z:z-d/2+1.2});
  let W=w*.96,Q=d*.94,y=Y+base;A.box(w+.7,.4,d+.7,'plaster',0xb9c2c8,{x,y:y-.2,z});const top=Y+H,h0=(top-y)/tiers;
  for(let t=0;t<tiers;t++){const h=h0*(1.12-.24*t/(tiers-1)),c0=PAL[(t*2+1)%11];A.box(W,h,Q,'plaster',c0,{x,y,z});A.box(W+.5,.2,Q+.5,'plaster',PAL[(t*3+2)%11],{x,y:y+h-.12,z});N.box(W+.3,.14,Q+.3,'plaster',PAL[(t+5)%11],{x,y:y+h*.62,z});
    for(const e of[-1,1]){N.box(W*.13,h*.72,.1,'plaster',0x17191c,{x,y:y+.1,z:z+e*(Q/2+.02)});for(const u of[-1,1]){N.box(.2,h*.8,.34,'plaster',0xe8dcc0,{x:x+u*W*.09,y,z:z+e*(Q/2+.06)});N.box(W*.16,h*.86,.3,'plaster',PAL[(t+u+4)%11],{x:x+u*W*.3,y,z:z+e*(Q/2)})}}
    // Two rows of standing figures on each long face, one on the ends.
    const n=Math.round(W/.42);for(const e of[-1,1])for(const l of[0,1])for(let i=0;i<n-(l?1:0);i++){const u=(i+.5+(l?.5:0))/n-.5;if(Math.abs(u)<.07)continue;fig(N,x+u*(W+.2)+(r()-.5)*.12,y+(l?h*.42:.04)+r()*.16,z+e*(Q/2+(l?.1:.24)+r()*.14),h*(.34+.24*r()),PAL[r()*11|0],PAL[r()*11|0])}
    const m=Math.round(Q/.55);for(const e of[-1,1])for(let i=0;i<m;i++)fig(N,x+e*(W/2+.24),y+.04,z+((i+.5)/m-.5)*Q,h*(.6+.2*r()),PAL[r()*11|0],PAL[r()*11|0]);y+=h;W*=o.lean??.89;Q*=.88}
  const V=o.vault??1.5;A.surf(12,1,(u,v)=>{const a=(u-.5)*Math.PI*1.1;return[x+(v-.5)*W*1.06,y+.25+Math.cos(a)*V,z+Math.sin(a)*Q*.55]},'plaster',u=>Math.floor(u*12)%2?0xb98f86:0x9fb4bc);A.surf(12,1,(u,v)=>{const a=(u-.5)*Math.PI*1.1;return[x+(v-.5)*W*1.06,y+.25+Math.cos(a)*V,z+Math.sin(a)*Q*.55]},'plaster',u=>Math.floor(u*12)%2?0xb98f86:0x9fb4bc,{flip:true});
  for(const e of[-1,1]){A.add(new T.CircleGeometry(V*1.02,12),'plaster',0x7fa5b8,{x:x+e*W*.54,y:y+.6,z,ry:e*Math.PI/2});for(const k of[-1,1])N.add(new T.TorusGeometry(V*.55,.16,5,9,2.6),'plaster',0x86aea6,{x:x+e*(W*.56),y:y+V*.95,z:z+k*V*.45,ry:Math.PI/2,rz:k>0?-.6:1.1})}
  for(let i=0;i<5;i++)N.lathe([[.05,0],[.24,.14],[.12,.4],[.17,.6],[.02,1.15]],'metal',0xd9a83a,{x:x+(i/4-.5)*W*.86,y:y+V+.15,z},7)}
/** A figure too small to have a face: skirt, chest, head and crown. Thirty-four triangles. */
function fig(m:Model,x:number,y:number,z:number,h:number,a:number,b:number){m.cyl(h*.17,h*.11,h*.62,'plaster',a,{x,y,z},4,true);const k=Math.sin(x*37.7+y*51.3+z*23.1);m.box(h*(.5+.16*k),h*.1,h*.12,'plaster',b,{x,y:y+h*(.52+.04*k),z,rz:k*.45});bead(m,[x,y+h*.8,z],[h*.11,h*.15,h*.11],'plaster',b)}
/** Seated cattle and small shrines along a wall top. */
const crest=(s:Site,a:Pt,b:Pt,y:number,step=2.1)=>{const N=s.near,l=Math.hypot(b[0]-a[0],b[1]-a[1]),n=Math.max(1,Math.round(l/step)),h=Math.atan2(-(b[1]-a[1]),b[0]-a[0]);for(let i=0;i<n;i++){const t=(i+.5)/n,x=lin(a[0],b[0],t),z=lin(a[1],b[1],t);if(i%3===1){N.box(1.1,1.5,.7,'plaster',PAL[i%11],{x,y,z,ry:h});N.box(.6,1,.8,'plaster',0x23282c,{x,y:y+.15,z,ry:h});fig(N,x,y+.2,z,1,PAL[(i+3)%11],PAL[(i+1)%11]);N.cyl(.75,.1,.7,'plaster',PAL[(i+4)%11],{x,y:y+1.5,z,ry:h},6)}else{N.add(new T.SphereGeometry(1,6,4),'plaster',0xc3c7c6,{x,y:y+.42,z,s:[.85,.45,.42],ry:h});bead(N,[x+Math.cos(h)*.75,y+.85,z-Math.sin(h)*.75],[.26,.3,.24],'plaster',0xd3d6d4)}}};
/** Upright red and white stripes on a wall line. */
const stripes=(s:Site,a:Pt,b:Pt,y:number,h:number,skip?:(t:number)=>boolean)=>{const l=Math.hypot(b[0]-a[0],b[1]-a[1]),n=Math.round(l/.84),ry=Math.atan2(-(b[1]-a[1]),b[0]-a[0]);for(let i=0;i<n;i++){const t=(i+.5)/n;if(!skip?.(t))s.near.box(.42,h,.12,'plaster',0x9c2f28,{x:lin(a[0],b[0],t),y,z:lin(a[1],b[1],t),ry})}};
/** Painted dome over an inner shrine. */
const vimana=(s:Site,x:number,z:number,q:number,y:number)=>{const A=s.all,N=s.near;let k=q,h=y;for(let i=0;i<2;i++){A.box(k*2,1.1,k*2,'plaster',PAL[i*3+1],{x,y:h,z});for(let j=0;j<16;j++){const e=j>>2,u=((j&3)+.5)/4-.5;fig(N,x+(e<2?u*k*2:(e===2?1:-1)*(k+.1)),h+.05,z+(e<2?(e?1:-1)*(k+.1):u*k*2),.95,PAL[(j*3)%11],PAL[(j*5+1)%11])}h+=1.1;k*=.82}A.lathe([[k*.95,0],[k*1.12,.5],[k*1.02,1.3],[k*.6,1.95],[k*.16,2.3],[.05,2.5]],panel,0x8fb0c4,{x,y:h,z,pane:[.5,.5,.35,0]},14);N.lathe([[.05,0],[.2,.15],[.08,.5],[.02,1]],'metal',0xd9a83a,{x,y:h+2.3,z},6)};
/** The name and the face it is fixed to share a centre, including on the striped walls. */
function templeSign(s:Site,name:string,x:number,y:number,z:number,width:number,size:number){
  s.all.box(width,.8,.16,'metal',0x253954,{x,y:y-.4,z});
  s.text(name,{x,y,z:z-.1,h:0,size,maxW:width-.4,color:0xffce6b,font:'bold',glow:.35})
}
/** Sri Veeramakaliamman, on Serangoon Road at Belilios Road: striped walls, a five-tier gate tower, and an arched canopy over the way in. */
export const VEERA=['w155991884','w1078263462'];
export function veera(c:Ctx){const s=new Site(c,-389,-2532,2.111,520),A=s.all,N=s.near,Y=s.y,GR=0x83878a,H=6.6,P=VEERA.map(id=>ring(id).map(s.loc)),f=[...P[0]].sort((a,b)=>a[1]-b[1]).slice(0,2);const z0=Math.min(f[0][1],f[1][1])-.12;
  for(const p of P){A.prism(p,Y-1.5,Y+H,'plaster',GR);A.wall(inset(p,-.18),Y+H-.5,Y+H+.25,'plaster',0x6f7376);s.solid(p,Y-2,Y+H)}
  const x0=Math.min(f[0][0],f[1][0]),x1=Math.max(f[0][0],f[1][0]),q=P[0];A.wall([[x0,z0+.05],[x1,z0+.05]],Y+2.6,Y+H-.9,'plaster',0xeeeae2,undefined,{open:true});A.wall([[x1,z0+.05],[x0,z0+.05]],Y+2.6,Y+H-.9,'plaster',0xeeeae2,undefined,{open:true});stripes(s,[x0,z0],[x1,z0],Y+2.6,H-3.5,t=>Math.abs(lin(x0,x1,t))<5.2);crest(s,[x0+.5,z0+.6],[-5.6,z0+.6],Y+H+.2);crest(s,[5.6,z0+.6],[x1-.5,z0+.6],Y+H+.2);
  q.forEach((a,i)=>{const b=q[(i+1)%q.length],l=Math.hypot(b[0]-a[0],b[1]-a[1]);if(l>12&&Math.abs(a[1]-b[1])>6){stripes(s,[a[0],a[1]],[b[0],b[1]],Y+2.6,H-3.5);crest(s,a,b,Y+H+.2,2.6)}});
  gopuram(s,0,z0+1.9,10.6,6.8,6.8,19.4,5,{stone:0x6f8494,door:3.6,lean:.86,vault:1.7});for(const[x,z]of[[-4,12],[4,12]])vimana(s,x,z,2.1,Y+H);
  // The barrel canopy: hoops, purlins and pale sheet.
  const R=4.7,L=6.2,cy=Y+2.6;for(let i=0;i<=5;i++){const z=z0-.2-L*i/5;for(let j=0;j<10;j++){const a=Math.PI*j/10,b=Math.PI*(j+1)/10;N.bar([Math.cos(a)*R,cy+Math.sin(a)*R*.86,z],[Math.cos(b)*R,cy+Math.sin(b)*R*.86,z],.05,'metal',0x9b8f80,4)}if(i%5===0||i===3)for(const e of[-1,1])N.box(.14,2.7,.14,'metal',0x7d7468,{x:e*R,y:Y-.05,z})}
  for(const o of[{},{flip:true}])N.surf(12,1,(u,v)=>{const a=Math.PI*(.06+.88*u);return[Math.cos(a)*R*1.01,cy+Math.sin(a)*R*.875,z0-.2-L*v]},'fabric',0xd6cdbd,o);for(let i=0;i<3;i++)N.box(.1,.1,L,'emissive',0xfff1d8,{x:(i-1)*2.6,y:cy+R*(i===1?.8:.66),z:z0-L/2});
  // Railing with gold spikes along the pavement, open in front of the door.
  for(let x=x0;x<=x1;x+=.28){if(Math.abs(x)<2.4)continue;N.box(.03,1.7,.03,'metal',0x2b2320,{x,y:Y,z:z0-L-.4});bead(N,[x,Y+1.8,z0-L-.4],[.05,.12,.05],'metal',0xd2a23a)}for(const e of[-1,1]){const a=e<0?x0:2.4,b=e<0?-2.4:x1;N.beam([a,Y+1.35,z0-L-.4],[b,Y+1.35,z0-L-.4],.05,.06,'metal',0x2b2320);const u=s.out([a,z0-L-.4]),v=s.out([b,z0-L-.4]);c.world.addWall(u,v,Y-1,Y+1.7);for(let i=0;i<4;i++)s.c.kit.veg.add('shrub',...s.out([lin(a,b,(i+.5)/4),z0-L+.5]),{h:1.1,solid:false})}
  templeSign(s,'SRI VEERAMAKALIAMMAN TEMPLE',7.3,Y+2.8,z0-L-.44,6,.36);
  for(const e of[-2.7,2.7])N.box(.1,3.2,.1,'metal',0x55504a,{x:7.3+e,y:Y,z:z0-L-.38});for(const e of[-1,1])s.tree('fanpalm',e*5.6,z0-3,{h:3.6});
  s.glow(0,z0-4,12,0xffdca0,.9);s.glow(9,z0-3,9,0xffdca0,.5);s.glow(-9,z0-3,9,0xffdca0,.5);s.done()}
/** Sri Srinivasa Perumal: a tall narrow tower facing east, a long striped wall, coconut palms, and an open pillared hall behind. */
export const PERUMAL='w454182405';
export function perumal(c:Ctx){const s=new Site(c,30.5,-3121,Math.PI/2,520),A=s.all,N=s.near,Y=s.y,P=ring(PERUMAL).map(s.loc);
  gopuram(s,0,3.1,8.2,5.8,6.2,19.6,6,{stone:0x6d86a6,door:3,lean:.9,vault:1.4});s.solid(rect(0,3.1,8.2,5.8),Y-2,Y+19);
  for(const e of[-1,1]){const a:Pt=[e*4.2,.6],b:Pt=[e*(e<0?17:27),.6];A.box(Math.abs(b[0]-a[0]),3.4,.35,'plaster',0xece7de,{x:(a[0]+b[0])/2,y:Y-.4,z:.6});A.box(Math.abs(b[0]-a[0]),.25,.6,'plaster',0x8fa3b8,{x:(a[0]+b[0])/2,y:Y+3,z:.6});stripes(s,[a[0],.4],[b[0],.4],Y-.2,3.1);crest(s,a,b,Y+3.25,2.3);c.world.addWall(s.out(a),s.out(b),Y-2,Y+4)}
  // The hall: a flat roof with a scalloped edge on painted columns.
  A.prism(inset(P,1.6),Y-1,Y+.35,'tile',0x8a4a40);A.prism(inset(P,.1),Y+4.4,Y+5.1,'plaster',0xdfe3e4);A.wall(inset(P,-.25),Y+4.9,Y+5.5,'plaster',0xf0f1ee);A.prism(inset(P,5),Y,Y+4.4,'plaster',0xb7c0c4);around(inset(P,1.9),20).forEach((q,i)=>{A.box(.5,4.1,.5,'plaster',0xe9ecea,{x:q.p[0],y:Y+.3,z:q.p[1]});N.box(.62,.5,.62,'plaster',0x6a7f95,{x:q.p[0],y:Y+3.7,z:q.p[1]});N.box(.62,.6,.62,'plaster',0x6a7f95,{x:q.p[0],y:Y+.3,z:q.p[1]});if(i%2)N.box(.3,.05,.3,'emissive',0xfff0d0,{x:q.p[0]*.9,y:Y+4.34,z:q.p[1]})});around(inset(P,.5),30).forEach((q,i)=>N.box(.7,.7,.7,'plaster',i%2?0xe4e7e6:0x6a7f95,{x:q.p[0],y:Y+5.4,z:q.p[1]}));
  const m=P.reduce((a,q)=>[a[0]+q[0]/P.length,a[1]+q[1]/P.length] as Pt,[0,0] as Pt);for(const e of[-1,1])vimana(s,m[0]+e*3.4,m[1]+6,1.8,Y+5.1);s.solid(P,Y-2,Y+5);
  for(const x of[-9,16,23])s.tree('coconut',x,-3.4,{h:11});
  templeSign(s,'SRI SRINIVASA PERUMAL TEMPLE',9.6,Y+2.5,.29,8.4,.42);
  s.glow(0,-3,10,0xffdca0,.9);s.glow(12,-3,9,0xffdca0,.4);s.done()}
