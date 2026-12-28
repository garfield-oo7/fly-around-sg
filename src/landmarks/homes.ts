import {Site,curtain,panel,inset,around,simple,clip,reach,lin,cl,outline,type Ctx,type Pt,type V3} from './util';import {area,box,centroid,inPoly} from '../core/geo';
export const INTERLACE=['w512426576','w512426577','w512426578','w512426579','w512426581','w512426583','w512426584','w512426585','w512426587','w512426588','w512426589','w512426590','w512426591','w512426593','w512426594','w512426596','w512426597','w512426599','w512426600','w512426604','w512426605','w512426619','w512426625'];
// The Interlace: 31 six-storey bars laid across each other like bricks round open courts. Every free roof is a garden.
export function interlace(c:Ctx){const s=new Site(c,-5890,270,0,1000),Y=s.y,A=s.all,N=s.near,F=s.far,FL=3.55;
  const all=INTERLACE.flatMap(id=>{const o=outline(id),kids=(o.parts??[]).map(q=>({p:q.p.map(s.loc),h:q.h,m:q.m??0})),self={p:s.poly(id),h:o.h??7,m:0};return kids.length&&self.h>60?kids:self.h>60?[self]:[self,...kids]});
  const free=(p:Pt,h:number)=>!all.some(q=>q.m<h+4&&q.h>h+2&&inPoly(p[0],p[1],q.p)),r=c.rand(31);
  for(const q of all){const y0=q.m?Y+q.m:Y-4,y1=Y+q.h,p=q.p,n=Math.max(1,Math.round((q.h-q.m)/FL)),fh=(q.h-q.m)/n;A.wall(inset(p,.28),y0,y1,curtain,0x4a5056,[1.9,fh,.5,p[0][0]%9]);
    if(q.m>1)A.cap(p.slice(),Y+q.m+.02,'plaster',0xcfccc4);
    for(let f=0;f<=n;f++){const y=Y+q.m+f*fh;if(f===0&&!q.m)continue;const last=f===n;A.wall(p,y-(last?.7:.92),y+(last?1.15:.86),panel,0xefeeea,[7.4,2,.18,0]);if(last)A.cap(inset(p,.15),y,'concrete',0xb4b1a8)}
    // Slim posts between flats, and balconies that run past a few bays on the long sides.
    const e=around(p,Math.round(p.reduce((t,a,i)=>t+Math.hypot(a[0]-p[(i+1)%p.length][0],a[1]-p[(i+1)%p.length][1]),0)/7.4)),sg=area(p)>0?1:-1;for(const k of e){const ry=-Math.atan2(k.t[1],k.t[0]),nx=k.t[1]*sg,nz=-k.t[0]*sg;N.box(.3,q.h-q.m,.4,'plaster',0xe6e4de,{x:k.p[0]-nx*.16,y:Y+q.m,z:k.p[1]-nz*.16,ry,skip:'y'});for(let f=1;f<n;f++)if(r()<.13){const w=7+r()*6,y=Y+q.m+f*fh;N.box(w,.25,1.5,'plaster',0xdad8d1,{x:k.p[0]+nx*.7,y:y-.2,z:k.p[1]+nz*.7,ry});N.box(w,1,.12,panel,0xf0efeb,{x:k.p[0]+nx*1.4,y,z:k.p[1]+nz*1.4,ry,pane:[2.4,1,.15,0],skip:'x'});if(r()<.35)N.box(w*.7,.7,.5,'rock',0x4f6e33,{x:k.p[0]+nx*1.1,y:y+.8,z:k.p[1]+nz*1.1,ry})}}
    // Roof gardens where nothing sits on top.
    const m=centroid(p);if(free(m,q.h)){A.cap(inset(p,1.1),y1+.1,'rock',0x46572f);for(let i=0;i<5;i++){const k=p[i%p.length],f=.25+r()*.5,X=lin(m[0],k[0],f),Z=lin(m[1],k[1],f);if(inPoly(X,Z,p)&&free([X,Z],q.h))s.tree(i%2?'frangipani':'shrub',X,Z,{y:y1+.1,h:i%2?3+r()*2.4:1.2+r()})}}
    if(!q.m)s.solid(p,Y-4,Y+q.h)}
  void F;for(let i=0;i<10;i++){const q=all[(i*7)%all.length].p[0];s.glow(q[0],q[1],20,0xffe2b8,.5)}s.done()}
// Sky Habitat: two 38-storey towers that step outwards like hillsides of balconies, tied by three garden bridges.
/** Two towers of balconies take 70 ms to draw up, so the work is shared over several frames. */
const rest=()=>new Promise<void>(r=>setTimeout(r,8));
export async function skyhabitat(c:Ctx){const s=new Site(c,-455,-7437,.21,1000),Y=s.y,A=s.all,N=s.near,r=c.rand(38),W=0xe6e5e0,FL=3.47;
  const T=['w672730542','w672730543'].map(id=>simple(s.poly(id),1.1)),TOP=[133,127];
  for(const[k,p]of T.entries()){const b=box(p),dz=k?-1:1,far=k?b.z0:b.z1,near=k?b.z1:b.z0,D=Math.abs(far-near),xs=k?-1:1,xf=k?b.x0:b.x1,xn=k?b.x1:b.x0,XD=Math.abs(xf-xn),n=Math.round(TOP[k]/FL);
    const at=(f:number)=>{const t=Math.pow(Math.floor(f/2)*2/n,1.15);let q=clip(p,0,-dz,-dz*(near+dz*lin(D,D*.62,t)));q=clip(q,-xs,0,-xs*(xn+xs*lin(XD,XD*.42,t)));return q};
    for(let f=0;f<n;f++){if(f%8===0)await rest();const q=at(f),y=Y+f*FL;if(q.length<3)continue;const lo=f?y:Y-4;A.wall(inset(q,.5),lo,y+FL,curtain,0x323d42,[1.6,FL,.5,k*5+3]);A.wall(q,y+FL-.55,y+FL+.35,panel,W,[4.8,.9,.16,0]);A.cap(q,y+FL+.02,f%2?'concrete':'concrete',0xb9b7af);
      const m=centroid(q),e=around(q,Math.round(q.reduce((t,a,i)=>t+Math.hypot(a[0]-q[(i+1)%q.length][0],a[1]-q[(i+1)%q.length][1]),0)/4.9));e.forEach((g,i)=>{const ry=-Math.atan2(g.t[1],g.t[0]),cw=area(q)>0?1:-1,nx=g.t[1]*cw,nz=-g.t[0]*cw;N.box(.3,FL,.9,'plaster',0xdcdbd5,{x:g.p[0],y,z:g.p[1],ry,skip:'y'});if((i+f)%2===0){const d=1.1+(i*3+f)%3*.35;N.box(3.6,.28,2.2+d*.4,'plaster',0xcfcdc6,{x:g.p[0]+nx*d+g.t[0]*2.4,y:y-.1,z:g.p[1]+nz*d+g.t[1]*2.4,ry});N.box(3.6,1.15,.14,panel,W,{x:g.p[0]+nx*(d+1.1)+g.t[0]*2.4,y:y+.05,z:g.p[1]+nz*(d+1.1)+g.t[1]*2.4,ry,pane:[3.6,1.2,.16,0],skip:'x'});if(r()<.22)N.box(2.8,.6,.4,'rock',0x4f6e33,{x:g.p[0]+nx*(d+.9)+g.t[0]*2.4,y:y+1,z:g.p[1]+nz*(d+.9)+g.t[1]*2.4,ry})}});void m}
    // Solid white cores beside the bridges.
    const cx=s.loc([-458,-7437])[0];for(const o of[-11,9]){const z=near+dz*3;if(!inPoly(cx+o,z+dz*2,p))continue;A.box(5.5,TOP[k]+4+Math.abs(o),7,panel,0xebeae5,{x:cx+o,y:Y,z,pane:[5.5,FL,.22,0]})}
    for(const y of[45.5,87.5]){const q=around(inset(at(Math.round(y/FL)),-.25),32);q.forEach((e,j)=>{const g=q[(j+1)%32];A.beam([e.p[0],Y+y+(j%2?.4:4.2),e.p[1]],[g.p[0],Y+y+(j%2?4.2:.4),g.p[1]],.45,.45,'plaster',W)})}
    A.wall(at(n-1),Y+TOP[k],Y+TOP[k]+3.6,panel,W,[2.4,1.8,.25,0]);s.solid(p,Y-4,Y+60)}
  // White trusses run round both towers at the bridge floors, and across the gap as gardens.
  const br=s.poly('w1025757357'),bb=box(br);[45.5,87.5,129.5].forEach((y,i)=>{const x0=bb.x0-1.5,x1=bb.x1+1.5,z0=bb.z0-7,z1=bb.z1+7;A.box(x1-x0,.9,z1-z0,panel,0xdedcd5,{x:(x0+x1)/2,y:Y+y,z:(z0+z1)/2,pane:[3,1,.25,0]});A.box(x1-x0-1,.3,z1-z0-1,'rock',0x46572f,{x:(x0+x1)/2,y:Y+y+4.2,z:(z0+z1)/2});for(const x of[x0,x1]){A.beam([x,Y+y+.5,z0],[x,Y+y+.5,z1],.6,.6,'plaster',W);A.beam([x,Y+y+4.6,z0],[x,Y+y+4.6,z1],.6,.6,'plaster',W);for(let k=0;k<7;k++){const a=lin(z0,z1,k/7),b=lin(z0,z1,(k+1)/7);A.beam([x,Y+y+(k%2?.5:4.6),a],[x,Y+y+(k%2?4.6:.5),b],.42,.42,'plaster',W)}N.box(.12,1.2,z1-z0,panel,0xb9c4c8,{x,y:Y+y+4.8,z:(z0+z1)/2,pane:[1.4,1.2,.2,0]})}
    for(let k=0;k<7;k++)s.tree(k%2?'frangipani':'fanpalm',lin(x0,x1,.3+.4*(k%2)),lin(z0+3,z1-3,k/6),{y:Y+y+4.4,h:3.4+r()*2.4});});
  s.glow(0,0,30,0xffe2b8,.5);s.done()}
// d'Leedon: seven towers with petal plans. Four rounded corners split by dark grooves, pinched at the foot and swelling upwards.
export const LEEDON=['w452957542','w452957543','w452957544','w452957545','w452957546','w452957547','w452957548'];
export function leedon(c:Ctx){const s=new Site(c,-5850,-3360,0,1000),Y0=s.y,A=s.all,N=s.near;void Y0;LEEDON.forEach((id,ti)=>{const p=s.poly(id),m=centroid(p),w=s.out(m),Y=c.ground(w[0],w[1]),H=(outline(id).h??91.5)*1.16,FL=3.35,n=Math.round(H/FL),K=56;
    const L=box(p);void L;let e=0,l=0;p.forEach((a,i)=>{const b=p[(i+1)%p.length],d=Math.hypot(b[0]-a[0],b[1]-a[1]);if(d>l){l=d;e=Math.atan2(b[1]-a[1],b[0]-a[0])}});
    const base=Array.from({length:K},(_,i)=>{const a=i/K*6.2832,b=a-e,g1=Math.exp(-Math.pow(Math.sin(b)*reach(m,a,p)/3.4,2))*(Math.abs(Math.cos(b))>.5?1:0),g2=Math.exp(-Math.pow(Math.cos(b)*reach(m,a,p)/4.2,2))*(Math.abs(Math.sin(b))>.5?1:0);return{a,r:reach(m,a,p),g:Math.max(g1,g2)}});
    const ring=(t:number):Pt[]=>{const k=lin(.72,1,Math.pow(cl(t/.55),.8))*(1-.13*Math.pow(cl((t-.72)/.28),1.6)),cut=lin(.10,.36,cl(t*1.4));return base.map(q=>[m[0]+Math.cos(q.a)*q.r*k*(1-q.g*cut),m[1]+Math.sin(q.a)*q.r*k*(1-q.g*cut)] as Pt)};
    A.surf(K,16,(u,v)=>{const q=inset(ring(v),.8)[Math.round(u*K)%K];return[q[0],Y-4+v*(H+4),q[1]]},curtain,0x2c3a42,{uv:(u,v)=>[u*175,v*H],pane:[1.6,FL,.46,ti+2],flip:area(p)>0});
    for(let f=1;f<=n;f++){const q=ring(f/n),y=Y+f*FL,wide=f===n?1.7:1.25;(f%3===0||f===n?A:N).wall(q,y-.45,y-.45+wide,panel,0xe4ddcc,[7,1.3,.16,0]);if(f%6===0||f===n)A.cap(q,y,'concrete',0xb4afa3)}
    // Cream ribs at the four petals.
    for(let i=0;i<K;i+=7){if(base[i].g>.25)continue;const pts:V3[]=[];for(let k=0;k<=12;k++){const q=ring(k/12)[i];pts.push([q[0],Y+k/12*H,q[1]])}A.tube(pts,.42,panel,0xe9e2d2,5,24)}
    const top=ring(1);A.wall(inset(top,5),Y+H,Y+H+5.5,panel,0xd8d1c0,[3,2.7,.3,0]);A.cap(inset(top,5),Y+H+5.5,'concrete',0xb4afa3);s.solid(ring(0),Y-4,Y+30);s.glow(m[0],m[1],34,0xffe2b8,.45)});s.done()}
