import * as T from 'three';import {breathe} from '../../core/pace';
import {hash} from '../../core/geo';import {herring} from './brick';import {hourly,lampMat,spill,threeSteps} from './hourly';import {bulbs,festoon,tables} from './bars';
import {Site,Spot,kerbside,lanternPost,lin,off,panel,sheet,street,swag,wall,type Ctx,type Sample,type V3} from './kit';
/* Kampong Glam on foot, from photos of 23 and 24 November 2026 and August 2023: Bussorah Street's red bricks and palms up to the Sultan Mosque,
   Haji Lane's painted walls (all shapes our own) and cloth overhead, and the textile shops of Arab Street. */
/** Cloth, carpets and racks a shop puts out: carried in when it shuts. */
const out=(s:Site,x:number,z:number)=>.12+.72*((hash(x.toFixed(1)+z.toFixed(1))%997)/997);
/** A lamp on a pier under the awning: a warm globe on a short arm, and its light on the bricks. */
const pier=(s:Site,q:Sample,e:number,no:number)=>{const p=off(q,e*(wall(q,e)-.16)),S=new Spot(s,p[0],p[1],q[2]);S.box(s.near,.18,.03,.03,'metal',0x23272a,0,2.62);S.box(s.near,.13,.2,.13,lampMat,0xffd9a0,-e*.1,2.4,0,{pane:[no,1,.05,5]});const g=off(q,e*(wall(q,e)-1.1));spill(s,g[0],g[1],3.6,0xffc98a,.42,true)};
/* Awning cloth after some years of sun. Darker than this it reads as a black bar from the street. */const NAVY=[0x4a6796,0x5c8ab8,0xa8525a,0x5a8f80,0xba8a56,0xcfc4aa];
/** A flat strip on the paving between two offsets of two samples. */
const strip=(s:Site,a:Sample,b:Sample,u:number,v:number,col:number,lift:number)=>{const P=(q:Sample,o:number):V3=>{const p=off(q,o);return[p[0]-s.x,s.c.ground(p[0],p[1])+lift,p[1]-s.z]};const h=a[2]+Math.PI/4,grey=(col>>16)-(col&255)<20;s.all.quad(P(a,u),P(a,v),P(b,v),P(b,u),grey?panel:herring,col,grey?[.42,.21,.28,0]:[Math.cos(h),Math.sin(h),0,0])};const BRICK=0x6d5a52;
/** Cloth awning along the shops on one side between two samples. */
const awning=(s:Site,a:Sample,b:Sample,e:number,col:number,out=1.7,y=2.84)=>{const N=s.near,wa=wall(a,e),wb=wall(b,e);if(Math.abs(wa-wb)>.7||wa>9||wa<1)return false;const g=Math.max(s.c.ground(a[0],a[1]),s.c.ground(b[0],b[1])),P=(q:Sample,o:number,h:number):V3=>{const p=off(q,o);return[p[0]-s.x,g+h,p[1]-s.z]};const A=P(a,e*(wa-.05),y),B=P(b,e*(wb-.05),y),C=P(b,e*(wb-out),y-.46),D=P(a,e*(wa-out),y-.46);const low=(p:V3):V3=>[p[0],p[1]-.012,p[2]];if(e>0){N.quad(C,D,A,B,'fabric',col);N.quad(low(D),low(C),low(B),low(A),'fabric',col)}else{N.quad(D,C,B,A,'fabric',col);N.quad(low(C),low(D),low(A),low(B),'fabric',col)}/* The hem: one face to the street and one, a centimetre behind it, to the shop. On one plane the two fought, and the face that looks indoors won and stayed black. */
  const H=.16,E=P(a,e*(wa-out+.012),y-.46),F=P(b,e*(wb-out+.012),y-.46),hem=(m:V3,n:V3)=>N.quad([m[0],m[1]-H,m[2]],[n[0],n[1]-H,n[2]],n,m,'fabric',col);if(e>0){hem(C,D);hem(E,F)}else{hem(D,C);hem(F,E)}N.beam(D,C,.05,.05,'metal',0x8b8f92);return true};
export async function bussorah(c:Ctx){const s=threeSteps(new Site(c,420,-1815,0,480)),N=s.near,L=street('bussorah'),r=c.rand(5),end=27;
  // Red-brown brick down the middle, bands of grey granite beside and across it.
  await breathe();for(let i=1;i<end;i++){const a=L[i],b=L[i+1],wl=Math.min(a[5],b[5],5.6),wr=Math.min(a[6],b[6],5.6),m=2.7;if(wl<3.4||wr<3.4||a[5]>30||b[5]>30)continue;strip(s,a,b,-m,m,i%6===5?0x8f8c86:BRICK,.035);strip(s,a,b,-m-.5,-m,0x8f8c86,.034);strip(s,a,b,m,m+.5,0x8f8c86,.034);strip(s,a,b,-wl+.1,-m-.5,0x63524c,.03);strip(s,a,b,m+.5,wr-.1,0x63524c,.03)}
  // Star medallions set in the brick.
  await breathe();for(const i of[7,15,23]){const q=L[i],y=c.ground(q[0],q[1]);for(const[k,R,col]of[[0,2.7,0xb4b0a8],[0,1.9,0x6d6a66],[1,1.45,0xc4bfb4],[2,1.45,0xc4bfb4],[0,.55,0x4b4845]] as number[][]){/* Each ring lies on the ground as it falls, or half a star sinks into the slope. */const t=-q[2]+(k===2?Math.PI/4:0),G=new T.RingGeometry(0,R,k?4:28,4).rotateX(-Math.PI/2).rotateY(t),P=G.attributes.position;for(let n=0;n<P.count;n++)P.setY(n,c.ground(q[0]+P.getX(n),q[1]+P.getZ(n))-y);G.computeVertexNormals();N.add(G,'granite',col,{x:q[0]-s.x,y:y+.05+.006*(k+(R<1?4:0))+(R<2?.006:0),z:q[1]-s.z})}}
  // Palms in pairs with lamps between; tables outside the cafes.
  await breathe();for(let i=3;i<L.length-3;i+=2){const q=L[i];for(const e of[-1,1]){const w=wall(q,e);if(w<4.4||w>9)continue;const o=Math.min(3.35,w-1.9),p=off(q,e*o);if(c.world.blocked(p[0],p[1],c.ground(p[0],p[1]),.3))continue;if(((i-3)/2)%2===0)s.c.kit.veg.add('royalpalm',p[0],p[1],{h:10.5+r()*3,spread:.75});else/* Sodium yellow here, by the photo of 20:40. */lanternPost(s,p[0],p[1],q[2],0xffc06a,0xffb050)}}
  await breathe();for(let i=4;i<end;i+=2)for(const e of[-1,1]){const q=L[i],w=wall(q,e);if(w<5||w>7||r()<.25)continue;const p=off(q,e*(w-.95));if(c.world.blocked(p[0],p[1],c.ground(p[0],p[1]),.6))continue;const S=new Spot(s,p[0],p[1],q[2]),W=0xe9e7e0;S.box(N,.75,.06,1.6,'timber',W,0,.72);for(const f of[-.7,.7])S.box(N,.6,.72,.07,'timber',W,0,0,f);for(const f of[-.62,.62]){S.box(N,.3,.05,1.5,'timber',W,f,.42);S.box(N,.28,.42,.06,'timber',W,f,0,-.6);S.box(N,.28,.42,.06,'timber',W,f,0,.6)}S.box(N,.05,.5,1.5,'timber',W,e*.76,.42);S.solid(1.5,1.7,.8)}
  await breathe();for(let i=2;i<end+14&&i<L.length-2;i++)for(const e of[-1,1])if((i*7+e)%5)awning(s,L[i],L[i+1],e,NAVY[(i*3+(e>0?2:0))%6],1.2);
  await breathe();for(let i=3;i<end+8&&i<L.length-2;i+=2)for(const e of[-1,1]){const w=wall(L[i],e);if(w>3&&w<8.5)pier(s,L[i],e,out(s,L[i][0]+e,L[i][1]))}
  // Scarves and carpets hung at the shop fronts nearest the mosque.
  await breathe();for(let i=2;i<15;i+=2){const q=L[i],w=wall(q,-1);if(w<3||w>8)continue;const p=off(q,-(w-.3));sheet(new Spot(s,p[0],p[1],q[2]+Math.PI/2),hourly(s,out(s,p[0],p[1]),{cast:false}),2.6,1.9,0,.35,0,[.3,1.9,i*2.7,1])}
  await breathe();await breathe();await s.donePaced()}
export async function haji(c:Ctx){const s=threeSteps(new Site(c,333,-1758,0,420)),N=s.near,L=street('haji'),W=[0xe0574a,0xf0a63a,0xf2d255,0x4a9e78,0x4f7fb8,0xa85a94];
  // Painted fronts: loose shapes, a different wall each time.
  await breathe();for(let i=4,k=0;i<L.length-6;i+=5,k++){const e=k%2?1:-1,q=L[i],q1=L[i+2],w=wall(q,e);if(w>4||Math.abs(wall(q1,e)-w)>.25)continue;const o=off(q,e*(w-.07)),S=new Spot(s,o[0],o[1],q[2]-e*Math.PI/2),tall=k%3===0;sheet(S,N,tall?5.6:4.2,tall?6.8:3,0,.08,0,[1,1,k*1.73+.4,3],W[k%6]);}
  // Long cloths slung across, red to green.
  await breathe();for(const i0 of[22,44,62])for(let j=0;j<6;j++){const q=L[i0+j],a=Math.min(3.4,q[5]),b=Math.min(3.4,q[6]),g=c.ground(q[0],q[1]);for(const flip of[false,true])N.surf(10,1,(u,v)=>{const p=off(q,lin(-a,b,u)),f=v-.5;return[p[0]-s.x+Math.sin(q[2])*f*1.3,g+5.6+j*.1-4*u*(1-u)*(1.1+.12*(j%3))-Math.abs(f)*.25,p[1]-s.z-Math.cos(q[2])*f*1.3]},'fabric',W[j%4],{flip})}
  // Boards that stick out over the lane, small racks and plants at the doors.
  await breathe();const T1=['VINTAGE','ATELIER','COFFEE','INK','RECORDS','BOUTIQUE','GELATO','PRINTS'];for(let i=3,k=0;i<L.length-3;i+=4,k++){const e=k%2?-1:1,q=L[i],w=wall(q,e);if(w>4)continue;const p=off(q,e*(w-.45)),S=new Spot(s,p[0],p[1],q[2]);
    // Allow for the cornice and the air conditioner projecting from the surveyed wall.
    const no=out(s,p[0],p[1]),offset=-e*.6,tint=k*5%W.length,pale=tint===1||tint===2;
    S.box(N,.8,.55,.08,lampMat,W[tint],offset,3.1,0,{pane:[no,1,0,.85]});
    S.box(N,1.6,.04,.05,'metal',0x2a2c2d,-e*.25,3.65);
    for(const f of[0,Math.PI]){
      const [x,z]=S.at(offset,f?.05:-.05);
      c.kit.signs.text(T1[k%8],{x,y:S.y+3.375,z,h:q[2]+f,size:.15,maxW:.7,color:pale?0x291c24:0xffffff,font:'bold',glow:pale?0:1,shop:1,no})
    }
    if(w>2){const o=off(q,e*(w-.32)),G=hourly(s,out(s,o[0],o[1]),{cast:false});sheet(new Spot(s,o[0],o[1],q[2]-e*Math.PI/2),G,1.5,1.45,0,.25,0,[.13,1.4,k*3.1,1]);S.box(G,.04,.04,1.6,'metal',0x3a3d40,e*.1,1.7)}}
  await breathe();for(const i of[2,L.length-4]){const q=L[i],p=off(q,-Math.min(2.2,q[5]-.4));c.kit.signs.street(p[0],p[1],q[2]+Math.PI/2,'Haji Lane')}
  await breathe();kerbside(s,[[L,.7]],23,2.7);for(let i=6;i<L.length;i+=11)c.kit.props.pool(L[i][0],L[i][1],7,0xffd6a0,.26);
  // The bars' end of the lane: bulbs along both fronts, three houses in four, and coloured light spilt from the doors.
  await breathe();for(let i=4;i<L.length-5;i++){if((i&3)===0)await breathe();for(const e of[-1,1]){const a=L[i],b=L[i+1],w=wall(a,e);if(w>4||Math.abs(wall(b,e)-w)>.4||(i>>1)%4===(e>0?1:3))continue;const no=out(s,L[i&~3][0]+e,L[i&~3][1]);festoon(s,a,b,e,3.05+.12*((i*5)%3),no);if(i%3===0){const g=off(a,e*(w-.9));spill(s,g[0],g[1],3.4,[0xff9a6a,0xffc98a,0xd890ff,0x8aa8ff,0xffc98a][(i/3|0)%5],.36,true)}}}
  // Tables: against the wide side where the lane is narrow, on either side beyond the crossing. Warm bulbs overhead where they stand thickest.
  await breathe();await tables(s,L,11,45,{side:()=>-1,seed:3});await breathe();await tables(s,L,49,73,{side:i=>(i>>2)%2?1:-1,seed:9,clear:1.8});
  await breathe();for(const[a,b]of[[16,31],[52,66]])for(let i=a;i<b;i+=3){const P=(q:Sample,e:number):V3=>{const p=off(q,e*(wall(q,e)-.1));return[p[0]-s.x,c.ground(p[0],p[1])+4.5+.2*(i%2),p[1]-s.z]},e=i%2?1:-1;if(wall(L[i],e)>4||wall(L[i+3],-e)>4)continue;bulbs(s,P(L[i],e),P(L[i+3],-e),.42,13,.4,()=>0xffcf8e,.034,9)}await breathe();await s.donePaced()}
export async function arab(c:Ctx){const s=threeSteps(new Site(c,325,-1822,0,420)),N=s.near,L=street('arab');
  // Cloth between the pillars, rolls standing on end, awnings over them.
  await breathe();for(let i=2,k=0;i<L.length-3;i++)for(const e of[-1,1]){k++;const q=L[i],w=wall(q,e);if(w>9||w<4||Math.abs(wall(L[i+1],e)-w)>.8||k%7===0)continue;const p=off(q,e*(w-.14)),h=q[2]-e*Math.PI/2,S=new Spot(s,p[0],p[1],h),G=hourly(s,k%4?.9:out(s,p[0],p[1]),{cast:k%3===0});if(k%3===0){for(let j=0;j<9;j++){const a=S.p(-1.1+j*.27,0,0);G.cyl(.09,.09,1.3+.16*((j*5)%3),'fabric',[0x7d3a3f,0x42597a,0xb59a62,0x51705f,0x6d5272,0xd8d0bf][(j+k)%6],{x:a[0],y:a[1],z:a[2]},7)}}else sheet(S,G,2.3,2.15,0,.3,0,[k%2?.24:.4,2.15,k*1.9,1]);
    if(k%2===0)awning(s,L[i],L[i+1],e,NAVY[(k*3)%6],1.2)}
  await breathe();kerbside(s,[[L,.6]],29);await breathe();await s.donePaced()}
