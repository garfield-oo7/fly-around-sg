import {Site,foot,curtain,panel,shell,inset,around,simple,clip,lin,cl,type Ctx,type Pt,type V3} from './util';
import {swoop,hipped} from './roofs';import {box,centroid,area,inPoly} from '../core/geo';
const H=.494;const len=(p:Pt[])=>p.reduce((s,q,i)=>s+Math.hypot(q[0]-p[(i+1)%p.length][0],q[1]-p[(i+1)%p.length][1]),0);
// ION Orchard: a glass skin that swells and folds over the pavement in shifting colours, a white steel canopy that drops to the
// ground in trunks, and the Orchard Residences above: two curved slabs, 218 m, cut by a dark slot.
export function ion(c:Ctx){const s=new Site(c,-2673,-2095,H,900),Y=s.y,A=s.all,N=s.near,pod=s.poly('w539668179'),low=s.poly('w539668178'),tw=s.poly('w231917896'),can=s.poly('w539668177');
  A.wall(inset(low,1),Y-2,Y+7.4,curtain,0x4a4238,[2.4,7.4,.95,2]);A.prism(inset(pod,-.2),Y+7,Y+7.8,'metal',0xc8cccd);s.solid(low);
  // Skin: the outline bulges between floors and ripples along the street. Tints drift slowly from smoky grey to pale rose and green. The glass mirrors the sky, so its own colour stays warm.
  const n=240,r=around(pod,n+0),cw=area(pod)>0?1:-1,L=len(pod),bulge=(u:number,v:number)=>2.3*Math.sin(Math.PI*Math.min(1,v*1.05))*(.55+.45*Math.sin(u*L/19))+.9*Math.sin(u*L/7.3+v*3);
  const P=(u:number,v:number):V3=>{const q=r[Math.round(u*n)%n],b=bulge(u,v);return[q.p[0]+q.t[1]*cw*b,Y+7.8+v*15.5+1.4*Math.sin(u*L/31)*v,q.p[1]-q.t[0]*cw*b]};
  A.surf(n,9,P,curtain,(u,v)=>{const a=.5+.5*Math.sin(u*L/23+v*1.7),b=.5+.5*Math.sin(u*L/41-v*2.3+1);return Math.round(lin(158,198,a))<<16|Math.round(lin(162,196,a*.6+b*.4))<<8|Math.round(lin(162,198,b))},{uv:(u,v)=>[u*L,v*15.5],pane:[1.6,1.75,.87,3],flip:cw>0});
  for(let k=0;k<=3;k++){const pts:V3[]=[];for(let i=0;i<=n;i+=2){const p=P(i/n,k/3);pts.push(p)}N.tube(pts,.16,'emissive',k===3?0x9fd0ff:0x7a6a90,4,n)}
  // Roof garden and the round glass lantern.
  const top=inset(pod,1.2);A.cap(top,Y+22.6,'concrete',0x8f8d86);const b=box(top);A.cap(inset(simple(pod,2),9),Y+22.75,'rock',0x46572f);A.surf(28,7,(u,v)=>{const a=u*6.2832,k=Math.cos(v*1.57);return[14+Math.cos(a)*17*k,Y+22.6+Math.sin(v*1.57)*7,4+Math.sin(a)*17*k]},shell,0x6f97a5,{uv:(u,v)=>[u*28,v*7],pane:[.08,.5,.5,0],flip:true});void b;
  const rnd=c.rand(4);for(let i=0;i<26;i++){const q=around(inset(simple(pod,2),12),26)[i],x=q.p[0]+rnd()*4,z=q.p[1]+rnd()*4,h=3+rnd()*3;if([[0,0],[4,0],[-4,0],[0,4],[0,-4]].every(d=>inPoly(x+d[0],z+d[1],pod)))s.tree(i%3?'frangipani':'fanpalm',x,z,{y:Y+22.7,h})}
  // Canopy: a triangulated sheet on trunks along Orchard Road.
  const cb=box(can);A.surf(46,8,(u,v)=>{const x=lin(cb.x0-1,cb.x1-6,u),z=lin(cb.z0-9,cb.z0+13,v);return[x,Y+13.5+3.2*Math.sin(u*9.5+v)+2.2*v-3.5*Math.pow(1-v,3),z]},shell,0x9fb4bb,{uv:(u,v)=>[u*46,v*9],pane:[.13,.42,.35,0]});
  for(let k=0;k<7;k++){const x=lin(cb.x0+5,cb.x1-14,k/6),z=cb.z0-4+(k%2)*4;for(let q=0;q<6;q++){const a=q/6*6.283;A.tube([[x+Math.cos(a)*.7,Y,z+Math.sin(a)*.7],[x+Math.cos(a)*.6,Y+6,z+Math.sin(a)*.6],[x+Math.cos(a)*2.4,Y+11.2,z+Math.sin(a)*2.4],[x+Math.cos(a)*5.2,Y+13.8+3.2*Math.sin(k*1.6),z+Math.sin(a)*4.2]],.17,'plaster',0xe8eaea,5,12)}s.post(x,z,.9);s.glow(x,z,13,0xe6ecff,.9)}
  // The tower.
  const T0=Y+15,T1=Y+214,FL=3.55,tp=simple(tw,.35),TL=len(tp);A.wall(tp,T0,T1,curtain,0x747879,[1.45,FL,.42,11]);A.cap(tp,T1-5,'concrete',0x7e8080);
  const fl=Math.floor((T1-T0)/FL);for(let i=1;i<fl;i++)(i%4?N:A).wall(inset(tp,-.55),T0+i*FL-.28,T0+i*FL+.28,panel,0xc9c6bd,[6,1,.12,0]);for(let i=1;i<fl;i++)N.cap(inset(tp,-.55),T0+i*FL+.28,'concrete',0xa5a39c);
  for(const q of around(tp,Math.round(TL/7.2)))A.box(.5,T1-T0+4,.9,panel,0xb9b5aa,{x:q.p[0],y:T0,z:q.p[1],ry:-Math.atan2(q.t[1],q.t[0]),pane:[2,3.55,.12,0]});
  // Crown: the skin runs on past the roof, higher at the ends, with the sky lobby lit behind it.
  const tb=box(tp);A.wall(inset(tp,.9),T1-9,T1+2,curtain,0x8c8982,[2.9,5.5,.95,4]);const lift=(p:Pt)=>1+3.4*Math.pow(Math.abs((p[1]-(tb.z0+tb.z1)/2)/(tb.z1-tb.z0)*2),2);
  {const q=around(tp,120);A.surf(120,1,(u,v)=>{const p=q[Math.round(u*120)%120].p;return[p[0],T1+v*lift(p),p[1]]},shell,0xa3a5a3,{uv:(u,v)=>[u*TL/3,v],pane:[.1,.62,.7,1]})}A.box(3,.6,3,'emissive',0xff3020,{x:0,y:T1,z:0,s:[.2,1,.2]});
  s.text('ION ORCHARD',{x:26,y:Y+9.4,z:b.z0-6,h:0,size:2,color:0xffffff,font:'light',glow:1});s.done()}
// Ngee Ann City: red-brown granite, two stepped towers with punched windows in square rows, and a tall portal to the plaza.
export function ngeeann(c:Ctx){const s=new Site(c,-2368,-1950,H,900,foot(c,'w46515799',0.2)),Y=s.y,A=s.all,N=s.near,R=0x76544a,LT=0x9f7d6e,GL=0x2a3a3c;
  for(const q of s.parts('w46515799')){if(q.h<12&&q.h>5)continue;const tall=q.h>40,p=q.p;if(q.h<5){A.wall(p,Y-2,Y+q.h,curtain,0x3a3029,[3,4.6,.93,5]);A.prism(inset(p,-.8),Y+q.h,Y+q.h+1,panel,R,[2,1,.15,0]);continue}
    A.facade(p,Y+(q.m>1?q.m-1:-2),Y+q.h,{style:'punched',wall:R,glass:GL,floorH:tall?3.6:4.2,bay:tall?2.7:4.6,lit:.4,ground:q.m?0:5.4},.37,[],.9);
    const rows=Math.floor((q.h-Math.max(q.m,5))/(tall?7.2:8.4));for(let i=1;i<=rows;i++)(tall&&i%2?N:A).wall(inset(p,-.1),Y+q.h-i*(tall?7.2:8.4)+1.0,Y+q.h-i*(tall?7.2:8.4)+1.9,'granite',LT);A.wall(inset(p,-.45),Y+q.h-.3,Y+q.h+1.1,'granite',LT);if(q.h>90){A.cap(inset(p,3),Y+q.h+.2,'metal',0x8c8a86);const m=centroid(p);A.box(9,4,9,'granite',R,{x:m[0],y:Y+q.h,z:m[1]});N.bar([m[0],Y+q.h+4,m[1]],[m[0],Y+q.h+13,m[1]],.12,'metal',0x888888)}}
  s.solid(s.poly('w46515799'),Y-3,Y+20);
  // Portal: pale-striped piers, a curved brow with the name, a deep opening, and the glazed attic.
  const fz=s.loc([-2362,-1965])[1],x=s.loc([-2362,-1965])[0],zf=fz-7;for(const e of[-1,1]){A.box(5,27,10,'granite',R,{x:x+e*11,y:Y,z:zf+3});for(let i=0;i<8;i++)A.box(5.2,.8,10.2,'granite',LT,{x:x+e*11,y:Y+2.6+i*3.2,z:zf+3})}
  A.surf(14,1,(u,v)=>[x+lin(-9,9,u),Y+13.5+v*13,zf-1.6-1.8*Math.sin(u*Math.PI)],'granite',R,{flip:true});A.surf(14,1,(u,v)=>[x+lin(-9,9,u),Y+13.5,lin(zf-1.6-1.8*Math.sin(u*Math.PI),zf+4,v)],'granite',LT);A.surf(14,1,(u,v)=>[x+lin(-9.4,9.4,u),Y+26.4+v*1.5,zf-2.1-1.8*Math.sin(u*Math.PI)],'granite',0xb39a8d,{flip:true});A.box(18.6,.5,6,'granite',LT,{x,y:Y+27.4,z:zf+1});
  A.box(17,13.5,.6,curtain,0x2a2622,{x,y:Y,z:zf+3.4,pane:[2.8,4.5,.95,6]});for(const e of[-5.4,5.4])A.cyl(.75,.75,13.4,'granite',0x1f2224,{x:x+e,y:Y,z:zf+1},14);A.box(26,8,9,'granite',R,{x,y:Y+27.5,z:zf+5});A.box(16,6,.5,curtain,0x4d8c90,{x,y:Y+28.6,z:zf+.35,pane:[2,2,.9,7]});A.box(28,1,10,'granite',LT,{x,y:Y+35.4,z:zf+5});A.box(18,2.6,8,'granite',R,{x,y:Y+36.4,z:zf+5});A.box(19,.7,9,'granite',LT,{x,y:Y+39,z:zf+5});
  s.text('NGEE ANN CITY',{x,y:Y+17,z:zf-3.75,h:0,size:1.25,color:0x20262a,font:'bold',maxW:12});
  // Fountain, flagpoles and palms on the plaza.
  const pz=zf-19;A.surf(30,1,(u,v)=>{const a=u*6.2832;return[x+Math.cos(a)*12,Y+v*1.1,pz+Math.sin(a)*6]},'granite',0x5a463e,{flip:true});A.cap(Array.from({length:30},(_,i)=>[x+Math.cos(i/30*6.283)*11.6,pz+Math.sin(i/30*6.283)*5.6] as Pt),Y+.95,curtain,0x3a5a60,[60,60,0,.4]);
  for(let i=0;i<9;i++){N.cyl(.09,.28,1.6+(i%3)*.5,'plaster',0xdfe9ec,{x:x-8+i*2,y:Y+.9,z:pz},6)}for(let i=0;i<5;i++){const X=x-8+i*4;N.bar([X,Y,zf-7],[X,Y+17,zf-7],.07,'metal',0xd5d8d8,6);N.surf(5,1,(u,v)=>[X+.1+u*2.4,Y+16.6-v*1.6-.2*u,zf-7+.25*Math.sin(u*5)],'fabric',(u,v)=>v<.5?0xc02a2e:0xeeeae6)}
  s.solid([[x-12,pz-6],[x+12,pz-6],[x+12,pz+6],[x-12,pz+6]],Y-1,Y+1.4);for(const e of[-1,1]){A.box(3,2.6,3,'granite',0x4e3d37,{x:x+e*15,y:Y,z:pz+4});N.surf(20,6,(u,v)=>{const a=u*6.2832,q=v*6.2832;return[x+e*15+Math.cos(a)*(1.9+.35*Math.cos(q)),Y+5+Math.sin(a)*(1.9+.35*Math.cos(q)),pz+4+.35*Math.sin(q)]},'steel',0xd4d9dc);for(let k=0;k<3;k++)s.tree('royalpalm',x+e*(22+k*6),zf-8-k*4,{h:9})}
  s.glow(x,zf-8,24,0xffdcae,1);s.glow(x-40,zf-14,24,0xffdcae,.7);s.glow(x+36,zf-14,24,0xffdcae,.7);s.done()}
// Tangs and the hotel above it: pale stone walls under green-glazed Chinese eaves, and an eight-sided white tower wearing a pagoda roof.
export function tangs(c:Ctx){const s=new Site(c,-2556,-2218,H,900,foot(c,'w172518499',0.12)),Y=s.y,A=s.all,N=s.near,p=s.poly('w172518499'),G=0x2f6f5e,RED=0x6d2a22,WA=0xcfc9ba,b=box(p);const main=simple(p,1.2);
  A.wall(inset(main,3),Y-2,Y+6,curtain,0x3b2f28,[2.8,6,.94,3]);A.cap(main,Y+6,'plaster',0xb9b3a4);A.wall(main,Y+5.6,Y+20,panel,WA,[1.5,20,.42,0]);for(const y of[6.2,19])A.wall(inset(main,-.18),Y+y,Y+y+1,panel,0xb5ae9c,[.9,1,.4,0]);A.cap(inset(main,.2),Y+20,'concrete',0x8c8a80);s.solid(main,Y-3,Y+20);
  const m=around(main,Math.round(len(main)/7));for(const q of m){A.box(.9,6,.9,'plaster',0x9c2a22,{x:q.p[0],y:Y,z:q.p[1],ry:-Math.atan2(q.t[1],q.t[0])})}
  // White balustrade, a dark recessed storey, then the long green roof all round.
  A.wall(inset(main,.3),Y+20,Y+21.1,panel,0xe2ded2,[1.2,1.1,.3,0]);A.wall(inset(main,3.4),Y+20,Y+24.6,'plaster',0x3f231d);const ring=inset(simple(main,4),1.4),ri=inset(simple(main,4),9);swoop(A,N,ring,ri,Y+24.2,4,{col:G,soffit:RED,lift:.5,hips:.24,glow:.16});A.cap(ri,Y+28.2,'concrete',0x7c7a72);A.wall(ri,Y+28.1,Y+29,'plaster',0xc8c2b2);
  // Porches over the two street doors: a big roof with a smaller one above.
  const zf=b.z1,porch=(x:number,z:number,w:number,d:number)=>{hipped(A,N,x,z,w,d,Y+7.4,2.7,{col:G,soffit:RED,lift:1.5,hips:.2,ridge:w*.62,glow:.2});hipped(A,N,x,z-1,w*.76,d*.72,Y+11.6,2.4,{col:G,soffit:RED,lift:1.3,hips:.18,ridge:w*.52,glow:.2});A.box(w*.62,2.6,d*.55,'plaster',RED,{x,y:Y+9.4,z:z-1});for(const e of[-1,-.36,.36,1])A.box(.8,7.4,.8,'plaster',0x9c2a22,{x:x+e*w*.42,y:Y,z:z+d*.32})};
  const f=(q:Pt)=>s.loc(q),d0=f([-2566,-2171]),d1=f([-2612,-2195]);porch(d0[0],d0[1]+2.5,24,9);porch(d1[0]+4,d1[1]+1,16,10);void zf;
  for(let i=0;i<9;i++){const q=lin(b.x0+18,b.x1-34,i/8);s.glow(q,b.z1+1,11,0xffcf9a,.45)}
  // Tower.
  const oct=(r:number,o=Math.PI/8,x=0,z=0):Pt[]=>Array.from({length:8},(_,i)=>[x+Math.cos(o+i*Math.PI/4)*r,z+Math.sin(o+i*Math.PI/4)*r]);const tw=s.poly('w160969934'),[cx,cz]=centroid(tw),R0=box(tw),r=(R0.x1-R0.x0)/2*.98;const body=simple(tw,.4),TOP=92;
  A.wall(inset(body,.9),Y+20,Y+TOP,curtain,0x2f3d42,[1.6,3.05,.5,9]);const nf=Math.floor((TOP-24)/3.05);for(let i=0;i<=nf;i++){const y=Y+24+i*3.05;(i%3?N:A).wall(body,y-.75,y+.75,panel,0xe3e0d7,[3.2,1.5,.14,0]);if(i%3===0)A.cap(body,y+.75,'plaster',0xc9c6bc)}
  for(const q of body)A.box(1.3,TOP-22,1.3,panel,0xe6e3da,{x:cx+(q[0]-cx)*.985,y:Y+22,z:cz+(q[1]-cz)*.985,pane:[2,3.05,.14,0]});A.prism(inset(body,-.5),Y+TOP-1.4,Y+TOP,'plaster',0xdedace);
  // Three tiers of green roof, gathering to a point.
  const o0=Math.PI/8+.0;swoop(A,N,oct(r+3.4,o0,cx,cz),oct(r*.74,o0,cx,cz),Y+TOP+.2,5.4,{col:G,soffit:RED,lift:1.9,hips:.36,glow:.3});A.wall(oct(r*.76,o0,cx,cz),Y+TOP+4,Y+TOP+9,panel,0xd9d5c8,[2,2.5,.3,0]);
  swoop(A,N,oct(r*.92,o0,cx,cz),oct(r*.4,o0,cx,cz),Y+TOP+8.8,6.5,{col:G,soffit:RED,lift:1.6,hips:.32,glow:.3});A.wall(oct(r*.42,o0,cx,cz),Y+TOP+14,Y+TOP+17.4,panel,0xd9d5c8,[2,2,.3,0]);swoop(A,N,oct(r*.6,o0,cx,cz),oct(.3,o0,cx,cz),Y+TOP+17.2,9.5,{col:G,soffit:RED,lift:1.3,hips:.28,glow:.3,curve:1.7});A.lathe([[.3,0],[.9,.6],[.35,1.4],[.6,2],[.1,3.6]],'metal',0xc7a24a,{x:cx,y:Y+TOP+26.4,z:cz},10);
  s.text('TANGS',{x:b.x0+34,y:Y+15,z:f([-2590,-2184])[1]+.35,h:Math.PI,size:2.1,color:0xb8322a,font:'bold',glow:1});void cl;s.done()}
// Wisma Atria: a stepped tower of blue mirror glass above a long dark shopfront with folded glass along Orchard Road.
export function wisma(c:Ctx){const s=new Site(c,-2536,-2065,H,900,foot(c,'w172518503',0.2)),Y=s.y,A=s.all,N=s.near,p=s.poly('w539763824'),b=box(p);
  A.wall(p,Y-2,Y+6.4,curtain,0x3a352e,[2.6,6.4,.95,2]);A.wall(p,Y+6.4,Y+21.6,curtain,0x222b31,[2.2,3.8,.86,3]);A.cap(p,Y+21.7,'concrete',0x8b8983);A.wall(inset(p,-.3),Y+20.8,Y+22.6,panel,0x3b4146,[3,1.8,.1,0]);A.wall(inset(p,-.5),Y+6,Y+6.9,panel,0xb9bcbc,[3,1,.3,0]);s.solid(s.poly('w172518503'));
  const front=s.poly('w172518503'),fb=box(front);// Folded bays towards the road (local north).
  for(let i=0;i<11;i++){const x=lin(fb.x0+8,fb.x1-10,i/11),w=(fb.x1-fb.x0-18)/11,z=fb.z0+7;A.quad([x+w/2,Y+7.6,z-2.6],[x,Y+7.6,z],[x,Y+20.2,z],[x+w/2,Y+20.2,z-3.8],curtain,[0x41697a,0x5a5f73,0x2f5a68][i%3],[1.8,3.1,.92,i]);A.quad([x+w,Y+7.6,z],[x+w/2,Y+7.6,z-2.6],[x+w/2,Y+20.2,z-3.8],[x+w,Y+20.2,z],curtain,[0x2f5365,0x47505f,0x3c6f7b][i%3],[1.8,3.1,.92,i+3]);A.tri([x,Y+20.2,z],[x+w,Y+20.2,z],[x+w/2,Y+20.2,z-3.8],'metal',0x4c5358);A.tri([x+w,Y+7.6,z],[x,Y+7.6,z],[x+w/2,Y+7.6,z-2.6],'metal',0x33383b);N.bar([x+w/2,Y+7.6,z-2.65],[x+w/2,Y+20.2,z-3.85],.07,'emissive',0x7fb6ff,4)}
  A.prism(clip(front,0,-1,-(fb.z0+9)),Y+5.2,Y+6,'metal',0x9fa4a6);
  for(const q of s.parts('w172518503').filter(q=>q.h>50&&q.p.length!==4||q.h===71.5&&q.m>60)){A.wall(q.p,Y+Math.max(20,q.m-1),Y+q.h,curtain,0x5b8fa3,[1.5,3.6,.34,8]);A.cap(q.p,Y+q.h,'metal',0x6d7678);A.wall(inset(q.p,-.12),Y+q.h-1.2,Y+q.h+.9,curtain,0x57a5bf,[1.5,3,.5,8]);const k=around(q.p,1);void k;for(const e of q.p)N.box(.25,q.h-Math.max(20,q.m),.25,'metal',0x9fc2cf,{x:e[0],y:Y+Math.max(20,q.m),z:e[1]})}
  const m=s.loc([-2502,-2052]);A.box(14,3,10,'metal',0x70787a,{x:m[0],y:Y+71.5,z:m[1]});s.text('WISMA ATRIA',{x:m[0],y:Y+66.6,z:m[1]-15.9,h:0,size:2.6,color:0xf2f5f6,font:'bold',glow:1,maxW:21});s.text('WISMA ATRIA',{x:(fb.x0+fb.x1)/2,y:Y+17.4,z:fb.z0+.2,h:0,size:2.4,color:0xffffff,font:'bold',glow:1});
  for(let i=0;i<8;i++)s.glow(lin(fb.x0+8,fb.x1-8,i/7),fb.z0,12,0xffe4c0,.9);void b;s.done()}
