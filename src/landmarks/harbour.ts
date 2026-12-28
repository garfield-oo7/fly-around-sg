import {HARBOUR} from './cableline';
import {Site,curtain,panel,shell,inset,around,simple,lin,cl,type Ctx,type Pt,type V3} from './util';import {area,box,centroid,inPoly} from '../core/geo';
const len=(p:Pt[])=>p.reduce((s,q,i)=>s+Math.hypot(q[0]-p[(i+1)%p.length][0],q[1]-p[(i+1)%p.length][1]),0);
/** Rounds the corners of a map ring, so curved buildings read as curves. */
export const round=(p:Pt[],times=2):Pt[]=>{let q=p;for(let k=0;k<times;k++)q=q.flatMap((a,i)=>{const b=q[(i+1)%q.length];return[[lin(a[0],b[0],.22),lin(a[1],b[1],.22)],[lin(a[0],b[0],.78),lin(a[1],b[1],.78)]] as Pt[]});return q};
// VivoCity: long white waves stacked over dark glass. Each deck edge swells and dips, and white shells float over the roof pools.
export function vivo(c:Ctx){const s=new Site(c,-3774,2280,0,900),Y=s.y,A=s.all,N=s.near,W=0xeeeeea;const parts=s.parts('w46671408').filter(q=>q.p.length!==10);
  const wave=(id:number,u:number,L:number)=>.55*Math.sin(u*L/13+id)+.35*Math.sin(u*L/5.7+id*2.1);
  parts.forEach((q,k)=>{const p=simple(q.p,.9),sm=round(p,1),L=len(sm),H=q.h<5?4.6:q.h,fl=Math.max(1,Math.round(H/5.6)),fh=H/fl,cw=area(sm)>0;A.wall(inset(p,3.2),Y-3,Y+H-.3,curtain,0x2c383d,[2.6,fh,.9,k]);
    const n=Math.round(L/2.2),r=around(sm,n);for(let f=1;f<=fl;f++){const top=f===fl,y=Y+f*fh,h=top?2.6:1.7;const at=(u:number,d:number,yy:number):V3=>{const e=r[Math.round(u*n)%n],w=wave(k+f,u,L);const o=d+w*.7;return[e.p[0]+(cw?e.t[1]:-e.t[1])*o,yy+w*(top?1.1:.5),e.p[1]-(cw?e.t[0]:-e.t[0])*o]};
      A.surf(n,2,(u,v)=>at(u,[.0,.55,.1][Math.round(v*2)],y-h+v*h),panel,W,{uv:(u,v)=>[u*L,v*h],pane:[60,60,.42,0],flip:cw});N.surf(n,1,(u,v)=>at(u,lin(0,-3.6,v),y-h),'plaster',0xd9d9d4,{flip:!cw});A.surf(n,1,(u,v)=>at(u,lin(.1,-3.6,v),y-(top?0:.2)),'concrete',0xbdbbb3,{flip:cw});
      N.surf(n,1,(u,v)=>at(u,-.25,y+v*1.05),panel,0xc9cdcd,{uv:(u,v)=>[u*L,v],pane:[.16,1.3,.1,0],flip:cw})}
    A.cap(inset(p,2),Y+H-.35,'concrete',0xb0ada4);s.solid(p,Y-3,Y+H);for(const e of around(inset(p,1.4),Math.round(L/11)))N.cyl(.42,.42,H-1,'plaster',0xf0f0ec,{x:e.p[0],y:Y,z:e.p[1]},12)});
  // Roof: wading pools, lawns, and the arched white shells.
  const roof=parts.find(q=>q.h===7.5&&q.p.length>100)??parts[0],sky=parts.filter(q=>q.h>14);A.wall(simple(s.poly('w46671408'),2).map(p=>p),Y-3,Y+4,curtain,0x39434a,[3,4,.9,9]);A.cap(simple(s.poly('w46671408'),2),Y+4,'concrete',0xa9a69d);void sky;
  for(const[x,z,a,b,h]of[[-20,20,62,15,6],[-75,40,34,13,5],[30,-34,44,14,5.5]] as number[][]){A.surf(24,6,(u,v)=>{const o=(u-.5)*2,w=(v-.5)*2;return[x+o*a/2,Y+8+h*Math.cos(o*1.45)+.8*Math.sin(w*2+o*3),z+w*b/2*(1-.35*o*o)]},panel,W,{uv:(u,v)=>[u*a,v*b],pane:[60,60,.35,0]});for(const o of[-.7,-.2,.3,.75])N.bar([x+o*a/2,Y+7,z],[x+o*a/2,Y+8+h*Math.cos(o*1.45)-.1,z],.28,'plaster',W,8)}
  for(const[x,z,r]of[[0,55,17],[-40,62,11],[25,40,9]] as number[][]){const ring=round(Array.from({length:12},(_,i)=>{const a=i/12*6.283;return[x+Math.cos(a)*r*(1+.2*Math.sin(a*3)),z+Math.sin(a)*r*.7*(1+.2*Math.cos(a*2))] as Pt}),1);if(!inPoly(x,z,roof.p))continue;A.prism(inset(ring,-1.5),Y+7.2,Y+7.6,'timber',0x8f7355);A.cap(ring,Y+7.68,curtain,0x3f7f8f,[80,80,.1,.4])}
  const f=box(s.poly('w46671408'));for(let i=0;i<9;i++)s.glow(lin(f.x0+30,f.x1-20,i/8),f.z1-4,16,0xffe7c4,.6);for(let i=0;i<9;i++)s.glow(lin(f.x0+80,f.x1-20,i/8),f.z0+4,16,0xffe7c4,.6);
  // Follow the north frontage over the road. The farthest point of the
  // curved mall is several metres out from the wall at the sign.
  const x=62,front=s.poly('w46671408');
  let z=Infinity,h=0;
  for(let i=0;i<front.length;i++){
    const a=front[i],b=front[(i+1)%front.length];
    if((a[0]>x)===(b[0]>x))continue;
    const slope=(b[1]-a[1])/(b[0]-a[0]),at=a[1]+(x-a[0])*slope;
    if(at<z){z=at;h=Math.atan(slope)}
  }
  // The four brackets run back through the rippled fascia to the glazing.
  const y=Y+20,cs=Math.cos(h),sn=Math.sin(h);
  for(const u of[-6.5,6.5])for(const v of[-1.7,1.7]){
    const at=(d:number):V3=>[x+cs*u+sn*d,y+v,z+sn*u-cs*d];
    A.beam(at(-3.4),at(1.4),.24,.3,'metal',0x525b63)
  }
  s.text('VivoCity',{x:x+sn*1.65,y,z:z-cs*1.65,h,size:3.4,color:0xffffff,font:'light',glow:.65,back:{color:0x294458,pad:1,depth:.4}});s.done()}
// HarbourFront Centre and the office towers by the cable car: stepped slabs of pale lilac panels and blue glass.
export function offices(c:Ctx){const s=new Site(c,HARBOUR.x,HARBOUR.z,0,900),Y=s.y,A=s.all,N=s.near;
  const stack=(id:string,sp:(h:number)=>any)=>{for(const q of s.parts(id)){const lo=q.m>1?Y+q.m:Y-3;A.facade(q.p,lo,Y+q.h,sp(q.h),.2+(q.h%7)/9,[],1.2);if(q.h>40){const e=q.p.length<20?q.p:simple(q.p,1);A.wall(inset(e,-.35),Y+q.h-1.4,Y+q.h+1.5,panel,0xd9d8dc,[3,2.9,.3,0])}}s.solid(s.poly(id),Y-3,Y+15)};
  stack('w46671404',h=>h<12?{style:'glass',wall:0xc1bdca,glass:0x3f5568,floorH:4.5,bay:3,lit:.6}:{style:'bands',wall:0xb9b2b4,glass:0x34506a,floorH:3.9,bay:4.2,ground:6,lit:.38});
  for(const id of['w47418847','w47418846'])stack(id,h=>({style:h>60?'glass':h>50?'bands':'grid',wall:0xc4c1ca,glass:h>60?0x3f6480:0x4a6b80,floorH:3.95,bay:h>60?1.5:3.2,ground:h<20?5:0,lit:.4}));
  // Merrill Lynch HarbourFront: a low glass prow with sun fins on every floor.
  {const p=s.poly('w469423298');A.wall(p,Y-3,Y+26,curtain,0x547487,[1.6,4.2,.45,5]);A.cap(p,Y+26,'metal',0x9ba2a5);for(let f=1;f<=6;f++){(f%2?N:A).prism(inset(p,-1.2),Y+f*4.2-.12,Y+f*4.2+.12,'metal',0xc3c9cb)}A.prism(inset(p,-1.8),Y+26,Y+26.7,panel,0xdcdfe0,[4,1,.3,0]);s.solid(p)}
  // Tower 2: a glass blade between two curved ends, open in the middle where the cable cars run through.
  {const u=s.parts('w469423301'),deck=u.find(q=>q.h===47)!,cap=u.find(q=>q.m>50)!;for(const q of u.filter(q=>q.h===57.5)){const p=simple(q.p,.4);A.wall(p,Y-3,Y+59,curtain,0x6d93a6,[1.5,3.9,.42,q.p.length]);A.cap(p,Y+59,'metal',0x9ea6a9);for(let f=1;f<15;f++)N.wall(inset(p,-.3),Y+f*3.9-.2,Y+f*3.9+.2,panel,0xdce3e6,[6,1,.15,0])}
    const floor=Y+HARBOUR.deck;A.wall(deck.p,Y-3,floor-1,curtain,0x35505f,[1.5,3.9,.42,7]);A.prism(deck.p,floor-1,floor,panel,0xd7dcde,[3,1,.4,0]);A.prism(inset(cap.p,-.6),Y+54.5,Y+59.4,panel,0xd4dade,[3,2.4,.3,0]);s.solid(s.poly('w469423301'));for(const e of deck.p)N.box(1,9.5,1,'plaster',0xdfe3e4,{x:lin(e[0],centroid(deck.p)[0],.12),y:Y+45,z:lin(e[1],centroid(deck.p)[1],.06)});const m=centroid(deck.p);A.box(9,.4,30,'emissive',0xffe0a8,{x:m[0],y:Y+54,z:m[1],ry:-.1})}
  s.text('HARBOURFRONT CENTRE',{x:s.loc([-3979,2192])[0],y:Y+40,z:s.loc([-3979,2192])[1]-.6,h:0,size:2.4,color:0xf4f6f8,font:'bold',glow:1});
  // Cruise terminal on the quay: a long wavy roof.
  {const p=simple(s.poly('w1529989581'),3),b=box(p);A.wall(p,Y-3,Y+9,curtain,0x4a6573,[3,4.5,.88,8]);const m=centroid(p),a=Math.atan2(p[1][1]-p[0][1],p[1][0]-p[0][0]);void a;void b;A.prism(inset(p,-1.6),Y+9,Y+9.7,panel,0xe3e5e5,[5,1,.25,0]);for(let k=0;k<9;k++){const u=lin(-66,66,k/8),t=.145,X=m[0]+u*Math.cos(t),Z=m[1]+u*Math.sin(t);A.surf(8,1,(i,j)=>{const q=(i-.5)*Math.PI*.9,o=(j-.5)*54;return[X+Math.sin(q)*8.3*Math.cos(t)-o*Math.sin(t),Y+9.6+Math.cos(q)*3.4,Z+Math.sin(q)*8.3*Math.sin(t)+o*Math.cos(t)]},panel,0xdfe3e4,{uv:(i,j)=>[i*18,j*54],pane:[3,3,.2,0]})}s.solid(p)}void cl;void shell;s.done()}
// Reflections at Keppel Bay. Six glass blades that lean and curve as they rise, each ending in a raked steel lattice, joined in pairs by gardens in the air.
const RT:[string,number,number,number][]=[['w764621913',124,.95,30],['w825346209',124,2.2,30],['w825346207',124,3.6,30],['w764621914',85,1.2,20],['w764621915',85,2.6,20],['w825346211',88,-2.1,20]];
export function reflections(c:Ctx){const s=new Site(c,-5080,2000,0,1100),Y=s.y,A=s.all,N=s.near,r=c.rand(8);
  RT.forEach(([id,H,dir,rise],ti)=>{const base=simple(s.poly(id),.8),p=round(base,1),n=48,ring=around(p,n),m=centroid(p),d:Pt=[Math.cos(dir),Math.sin(dir)],cw=area(p)>0,L=len(p);let R=0;for(const q of ring)R=Math.max(R,Math.abs((q.p[0]-m[0])*d[0]+(q.p[1]-m[1])*d[1]));
    // A blade: one edge bows out and comes back over the top, the plan narrows with height.
    const at=(u:number,y:number,o=0):V3=>{const q=ring[Math.round(u*n)%n],t=Math.max(0,y/(H+rise)),k=1-.30*Math.pow(t,2.4),bow=6.5*Math.sin(t*2.5)-6*t*t;const x=q.p[0]-m[0],z=q.p[1]-m[1],al=x*d[0]+z*d[1],ac=-x*d[1]+z*d[0],al2=al*k+bow,ac2=ac*(1-.22*t*t),nx=(cw?q.t[1]:-q.t[1])*o,nz=-(cw?q.t[0]:-q.t[0])*o;return[m[0]+d[0]*al2-d[1]*ac2+nx,Y+y,m[1]+d[1]*al2+d[0]*ac2+nz]},proj=(u:number)=>{const q=ring[Math.round(u*n)%n];return cl(((q.p[0]-m[0])*d[0]+(q.p[1]-m[1])*d[1])/R*.5+.5)};
    const top=(u:number)=>H-14+14*proj(u);A.surf(n,20,(u,v)=>at(u,-4+v*(top(u)+4)),curtain,(u,v)=>[0x626c72,0x747d82,0x565f66][(Math.floor(u*n/3)+Math.floor(v*20/3)*2+ti)%3],{uv:(u,v)=>[u*L,v*H],pane:[1.45,3.3,.4,ti+3],flip:cw});
    // Silver panels and balcony slabs, scattered like the real facade.
    const nf=Math.floor((H-16)/3.3);for(let f=2;f<nf;f++)for(let i=0;i<n;i+=2)if(r()<.6){const u=i/n,y=f*3.3,a=at(u,y,.35),b=at(((i+1.6)%n)/n,y,.35),bb=ring[(i+2)%n];void bb;(f%3?N:A).beam(a,[b[0],b[1],b[2]],.5,1.25,panel,r()<.6?0xc6cbcd:0x969fa4,[4,1.3,.22,0])}
    for(let f=1;f<nf+3;f+=1){const pts:V3[]=[];for(let i=0;i<n;i+=1){if(f*3.3<top(i/n)-1)pts.push(at(i/n,f*3.3,.2))}if(pts.length===n&&f%3===0)for(let i=0;i<n;i+=2)N.beam(pts[i],pts[(i+2)%n],.5,.24,'metal',0xa8b2b7)}
    // Stepped roof gardens under the lattice.
    for(let k=0;k<4;k++){const y=H-13+k*3.6,rr=ring.map((_,i)=>{const e=at(i/n,y,-.6);return[e[0],e[2]] as Pt}),q=rr.filter((_,i)=>proj(i/n)>k*.24-.05);if(q.length>5)A.prism(q,Y+y-.5,Y+y,'concrete',0x9a9d98);for(let i=0;i<5;i++){const e=at(((i*7+k*3)%n)/n,y,-3);if(proj(((i*7+k*3)%n)/n)>k*.24)s.tree('shrub',e[0],e[2],{y:e[1],h:1.4+r()*1.4})}}
    // The raked crown.
    const cr=(u:number)=>top(u)+rise*Math.pow(proj(u),1.9)+1.5;A.surf(n,6,(u,v)=>at(u,lin(top(u),cr(u),v),lin(.1,-2.8*Math.pow(proj(u),2),v)),shell,0xb8c4c9,{uv:(u,v)=>[u*n/2,v*9],pane:[.17,.04,.12,1],flip:cw});const rim:V3[]=[];for(let i=0;i<n;i+=1)rim.push(at(i/n,cr(i/n),-2.8*Math.pow(proj(i/n),2)));A.tube(rim,.42,'plaster',0xd8dedf,5,n,true);
    A.surf(4,18,(u,v)=>at(((u*3+ti*9)%n)/n,4+v*(H-20),.5),'emissive',0x6b5630);s.solid(base,Y-4,Y+60);A.wall(inset(base,-3),Y-4,Y+5,panel,0xc9ccca,[4,2.5,.4,0]);A.cap(inset(base,-3),Y+5,'concrete',0xaaa9a3)});
  // Bridges.
  for(const id of['w825346210','w825346208','w825346206'])for(const q of s.parts(id)){const p=q.p;A.prism(inset(p,-.6),Y+q.m,Y+q.m+1.1,panel,0xb9c1c5,[3,1,.35,0]);A.cap(inset(p,.3),Y+q.m+1.16,'rock',0x4a5b34);A.wall(p,Y+q.m+1.1,Y+q.m+2.4,panel,0xc7d0d3,[1,1.3,.15,0]);const m=centroid(p);for(let i=0;i<4;i++){const e=p[i%p.length];s.tree('fanpalm',lin(m[0],e[0],.55),lin(m[1],e[1],.55),{y:Y+q.m+1.1,h:3+r()*1.5})}}
  s.done()}
