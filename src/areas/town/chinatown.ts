import * as T from 'three';import {breathe} from '../../core/pace';
import {join,spend} from '../../core/join';
import {bricks} from './brick';
import {Site,Spot,bead,clearOf,kerbside,sheet,lantern,lampMat,lanternPost,off,pot,ring,row,street,swag,wall,lin,panel,type Ctx,type Pt,type Row,type Sample,type V3} from './kit';
import {curtain} from '../../landmarks/util';
import {area} from '../../core/geo';import {canopy,COLUMNS} from './foodstreet';
import {motorbike as bikeShape,bicycle as cycleShape} from '../../kit/bikeshape';
/* Chinatown on foot, from photos of 23 and 24 November 2026: Pagoda, Temple, Trengganu, Smith and Sago Streets, People's Park Complex and the
   corner house on Keong Saik Road. */
const WORDS=['SOUVENIRS','GIFTS','TEA HOUSE','SILK','FANS','JADE','CHOPSTICKS','LANTERNS','HERBS','TOYS','SCARVES','DRIED FRUIT','LUCKY CHARMS','PEARLS'];
/** Upright signboards: an invented house name and a plain trade, nothing real. */
const BLADE=['\u798f\u8bb0\u8336\u884c','\u548c\u5174\u836f\u6750','\u6c38\u5b89\u91d1\u94fa','\u5357\u5174\u5e03\u884c','\u65b0\u534e\u9152\u5bb6','\u5fb7\u8bb0\u9762\u5bb6','\u5e7f\u5408\u6742\u8d27','\u5174\u8bb0\u997c\u5bb6','\u4e07\u5229\u6d77\u5473','\u6cf0\u4e30\u793c\u54c1','\u534e\u5174\u53e4\u8463','\u6c11\u751f\u4e2d\u836f','\u8054\u5174\u88c1\u7f1d','\u987a\u5229\u5496\u5561'];
const BLADE_INK:[number,number][]=[[0x1d1c1a,0xc9a55a],[0x8e2a22,0xe8d9b0],[0xd9d0b8,0x8a2a22],[0x23402f,0xd8c38a],[0x6b4a2e,0xe6d6ae],[0x1d1c1a,0xd8d2c2]];
export async function streets(c:Ctx){await canopy(c);const s=new Site(c,-1300,240,0,520),N=s.near;let k=0;
  // Kiosks stand clear of the covered way, backs to the shophouses, and leave the middle of the street open.
  const kiosks=async(L:Sample[],sides:number[],o:Omit<Row,'words'>)=>{k=await row(s,L,sides,{...o,words:WORDS,seed:k})};
  await breathe();const P=street('pagoda'),G=street('trengganu'),M=street('smith'),A=street('sago'),E=street('temple');
  await breathe();bricks(s,P,0,P.length);bricks(s,G,0,G.length,{lift:.047});bricks(s,M,0,M.length,{lift:.054,col:0x675851});bricks(s,A,0,A.length,{lift:.061});
  await kiosks(P,[-1,1],{every:2,w:5.6,d:1.9,gap:1.1,from:4});
  await kiosks(G,[-1,1],{every:2,w:5.2,d:1.6,gap:.95,from:3,to:30});
  await kiosks(M,[-1,1],{every:2,w:5.2,d:1.6,gap:1.2,from:8});
  await kiosks(A,[-1],{every:2,w:5.2,d:1.6,gap:1.3,from:4});
  // Wires from eave to eave: gold plaques, red lanterns and a curtain of small bulbs, as hung in November 2026.
  // The launch film's camera climbs out of Trengganu Street here, so nothing hangs across it.
  const A0:Pt=[-1322,235],A1:Pt=[-1340,268],climbs=(u:Pt,v:Pt)=>{for(let i=0;i<=12;i++){const x=lin(u[0],v[0],i/12),z=lin(u[1],v[1],i/12),dx=A1[0]-A0[0],dz=A1[1]-A0[1],t=((x-A0[0])*dx+(z-A0[1])*dz)/(dx*dx+dz*dz);if(t>-.02&&t<1.02&&Math.hypot(x-A0[0]-dx*t,z-A0[1]-dz*t)<2)return true}return false};
  // The plaques have a lamp inside, as weak as a paper lantern's.
  const PLAQUE:[number,number,number,number]=[.2,1,.02,1.5];
  await breathe();const wires=(L:Sample[],step:number,y:number,n0:number)=>{for(let i=2,n=n0;i<L.length-2;i+=step,n++){const q=L[i],a=wall(q,-1),b=wall(q,1);if(a>9||b>9||L===M&&COLUMNS.some(d=>Math.abs(d-i)<.6))continue;const u=off(q,-a+.2),v=off(q,b-.2);if(climbs(u,v))continue;const g=c.ground(q[0],q[1]),U:V3=[u[0]-s.x,g+y,u[1]-s.z],W:V3=[v[0]-s.x,g+y+.3,v[1]-s.z];const ry=-q[2];
    if(n%3===2)swag(N,U,W,.7,3,(p,j)=>{if(j!==1)return;N.add(new T.TorusGeometry(.5,.06,6,20),lampMat,0xb08a48,{x:p[0],y:p[1]-.75,z:p[2],ry,pane:PLAQUE});N.add(new T.CylinderGeometry(.46,.46,.06,20),lampMat,0x93362d,{x:p[0],y:p[1]-.75,z:p[2],ry,rx:Math.PI/2,pane:PLAQUE});for(let f=0;f<5;f++){const t=f*1.257;for(const e of[-.05,.05])bead(N,[p[0]+Math.cos(ry)*Math.cos(t)*.2+Math.sin(ry)*e,p[1]-.75+Math.sin(t)*.2,p[2]-Math.sin(ry)*Math.cos(t)*.2+Math.cos(ry)*e],[.12,.12,.03],'plaster',0xa88c55,t,ry)}});
    else swag(N,U,W,.8,5,(p,j)=>lantern(N,[p[0],p[1]-.42,p[2]],j%2?.27:.33,j%2?0xe8a22e:0xd12a1c));
    if(n%2)swag(N,[U[0],U[1]+.5,U[2]],[W[0],W[1]+.4,W[2]],.35,16,p=>N.box(.045,.045,.045,lampMat,0xffdf9a,{x:p[0],y:p[1]-.1,z:p[2],pane:[.2,1,.3,5.5]}))}};
  await breathe();wires(P,3,7.6,0);wires(G,3,7.4,1);wires(E,5,8.2,2);wires(M,4,7.6,0);wires(A,4,7.4,2);
  // Upright signboards on the pillars, lettered top to bottom in Chinese on both faces: an invented house name and a plain trade, as old shops hang them.
  // Wood or lit boxes, black, red, cream or green, faded. Every few shops, not every one.
  for(const[L,e0]of[[P,0],[G,1],[M,2],[E,3],[A,4]] as [Sample[],number][])for(const e of[-1,1]){let i=3+e0%3;while(i<L.length-3){const q=L[i],w=wall(q,e);i+=(e0===2?2:4)+((i*7+e0*3+(e>0?5:0))%(e0===2?3:5));if(w>9||w<2.5)continue;
    const k=(i*13+e0*7+(e>0?3:0))%BLADE.length,t=BLADE[k],[bg,ink]=BLADE_INK[(i+e0)%BLADE_INK.length],p=off(q,e*(w-.42)),y=c.ground(p[0],p[1])+4.1+((i*5+k)%4)*.55,z=.3+((i+k)%3)*.04;
    for(const f of[0,Math.PI]){const n=[Math.sin(q[2]+f),-Math.cos(q[2]+f)];[...t].forEach((ch,j)=>c.kit.signs.text(ch,{x:p[0]+n[0]*.07,y:y+(t.length-1-j)*z*1.42,z:p[1]+n[1]*.07,h:q[2]+f,size:z,color:ink,font:'bold',glow:.6,shop:0,back:{color:bg,pad:.1,depth:.07}}))}}}
  // Motorbikes and a few bicycles parked in rows, as in a marked lot, never one alone. The same models the roads park.
  {const r=c.rand(31),B=[bikeShape(true),cycleShape(true)].map(raw=>{
      const mask=raw.getAttribute('aM') as T.BufferAttribute,p=new Float32Array(mask.count);
      for(let i=0;i<mask.count;i++)if(mask.getW(i)>.5)p[i]=1;
      raw.setAttribute('p',new T.BufferAttribute(p,1));
      const g=join([raw],[['position',3],['normal',3],['color',3],['p',1]],false,true);
      const pm=g.getAttribute('p') as T.BufferAttribute,paint:number[]=[];
      for(let i=0;i<pm.count;i++)if(pm.getX(i)>.5)paint.push(i);
      spend(pm.array);g.deleteAttribute('p');
      return {g,paint};
    }),PAINT=[0x1d2124,0x7a2a26,0x30466e,0x9a9ea0,0x34483c,0x553040];
    const park=(x:number,z:number,ry:number,kind:number,color:number)=>{
      const {g,paint}=B[kind];
      N.place(g,'plastic',{x:x-s.x,y:c.ground(x,z),z:z-s.z,ry,paint,color})
    };
    for(const[L,sides]of[[M,[-1,1]],[P,[1]],[G,[-1]],[E,[-1,1]],[A,[1]]] as [Sample[],number[]][])for(const e of sides)for(let i=4;i<L.length-4;i+=11+(r()*9|0)){const q=L[i],w=wall(q,e);if(w>9||w<4.9/* a bike is 1.9 m long, and the middle 1.5 m to each side stays clear */||r()<.12)continue;/* A marked lot: four to seven side by side, back wheels to the kerb. */const n=4+(r()*4|0),ry=Math.PI-(q[2]+e*Math.PI/2);
      await breathe();for(let j=0;j<n;j++){const p=off(q,e*(w-2.35-r()*.22));const t=(j-(n-1)/2)*.74+(r()-.5)*.1,x=p[0]+Math.sin(q[2])*t,z=p[1]-Math.cos(q[2])*t;if(!clearOf(x,z,3)||Math.hypot(x+1281,z-183)<10/* deliveries turn here, so nobody parks */||c.world.blocked(x,z,c.ground(x,z),.4))continue;park(x,z,ry+(r()-.5)*.22,r()<.9?0:1,PAINT[r()*PAINT.length|0])}}
  }
  // Smith and Temple Streets eat outdoors; Pagoda and Trengganu Streets, busy with stalls already, a little less.
  kerbside(s,[[M,1],[E,1],[P,.45],[G,.6]],17);
  // Black lamp posts with lanterns down the pedestrian streets.
  for(const[L,e]of[[P,1],[P,-1],[G,-1],[G,1],[M,1],[M,-1],[E,-1],[A,1]] as [Sample[],number][])for(let i=e>0?5:9;i<L.length-3;i+=8){const w=wall(L[i],e);if(w>9)continue;const p=off(L[i],e*(w-.7));if(!c.world.blocked(p[0],p[1],c.ground(p[0],p[1]),.3))lanternPost(s,p[0],p[1],L[i][2])}
  // Potted shrubs at the ends of stall rows.
  for(let i=7;i<P.length-3;i+=9){const q=P[i],w=wall(q,-1);if(w>8.6)continue;const p=off(q,-(w-2));if(!c.world.blocked(p[0],p[1],c.ground(p[0],p[1]),.7))pot(s,p[0],p[1],q[2],{w:1.1,d:1.1,h:.6,plants:'frangipani'})}
  // The magenta corner house where Trengganu Street meets Temple Street shows its colour on the long side too, with white shutters.
  {const p=ring('w172768754'),cx=p.reduce((a,q)=>a+q[0]/p.length,0),cz=p.reduce((a,q)=>a+q[1]/p.length,0),A=s.all;p.forEach((a,i)=>{const b=p[(i+1)%p.length],l=Math.hypot(b[0]-a[0],b[1]-a[1]);if(l<10)return;let n:Pt=[(b[1]-a[1])/l,-(b[0]-a[0])/l];const m:Pt=[(a[0]+b[0])/2,(a[1]+b[1])/2];if((m[0]-cx)*n[0]+(m[1]-cz)*n[1]<0)n=[-n[0],-n[1]];if(E.every(q=>Math.hypot(q[0]-m[0]-n[0]*5,q[1]-m[1]-n[1]*5)>5))return;const S=new Spot(s,m[0]+n[0]*.16,m[1]+n[1]*.16,Math.atan2(n[0],-n[1])),W=0xeee6d6;S.box(A,l-.3,11.1,.16,'plaster',0x7d3a4e);const k=Math.floor(l/3);for(const y of[4.4,8])S.box(N,l,.3,.3,'plaster',W,0,y-.75);for(let j=0;j<k;j++)for(const y of[4.4,7.9]){const u=(j+.5)*l/k-l/2;S.box(N,1.3,2.3,.14,'plaster',W,u,y,-.1);for(const e of[-1,1])S.box(N,.52,2,.1,'timber',0xd8cdb8,u+e*.29,y+.12,-.18);if(j)S.box(N,.3,6.6,.12,'plaster',W,j*l/k-l/2,3.9,-.1)}})}
  await breathe();await s.donePaced()}
/** Chinatown Complex, 1983, as repainted: a chequerboard of blue, green, orange and yellow over the steps, a wavy white canopy, and a blue frame
    with a moon gate and the name on five discs. */
export function complex(c:Ctx){const s=new Site(c,-1378,330,0,480),A=s.all,N=s.near,P=ring('w47298646'),near=(x:number,z:number)=>P.reduce((a,q)=>Math.hypot(q[0]-x,q[1]-z)<Math.hypot(a[0]-x,a[1]-z)?q:a),CH=[0x4a6ba3,0x69a87c,0xdea27a,0xe0cd82],BL=0x305a9c,YE=0xd8c05e;
  for(const[a,b,gate]of[[near(-1395,370),near(-1375,335),true],[near(-1375,318),near(-1358,287),false]] as [Pt,Pt,boolean][]){const l=Math.hypot(b[0]-a[0],b[1]-a[1]),u:Pt=[(b[0]-a[0])/l,(b[1]-a[1])/l],n:Pt=[-u[1],u[0]],m:Pt=[(a[0]+b[0])/2,(a[1]+b[1])/2],S=new Spot(s,m[0]+n[0]*.2,m[1]+n[1]*.2,Math.atan2(n[0],-n[1])),cols=Math.round(l/2.6),w=l/cols;
    for(let i=0;i<cols;i++)for(let j=0;j<2;j++)S.box(A,w-.06,2.54,.16,'plastic',CH[(i*3+j*2)%4],(i+.5)*w-l/2,7.6+j*2.6);S.box(A,l,1.1,.3,'plastic',YE,0,6.45);S.box(A,l,.16,.4,'plastic',0xf2f0ea,0,12.8);
    // The canopy: ribs under a sheet that rolls in three waves.
    const W=(t:number)=>5.7+.55*Math.sin(t*9.4),p=(t:number,d:number,y=0):V3=>S.p((t-.5)*l,W(t)+y,-d);for(const flip of[false,true])A.surf(26,1,(t,v)=>p(t,.1+v*2.9,-.25*v),'metal',0xe4e6e6,{flip});for(let i=0;i<=20;i++){N.beam(p(i/20,.1,-.12),p(i/20,3,-.34),.09,.16,'metal',0xf4f5f4);if(i<20)N.beam(p(i/20,3,-.3),p((i+1)/20,3,-.3),.12,.2,'metal',0xf4f5f4)}for(let i=1;i<6;i++)S.box(A,.7,5.2,.7,'plaster',0xb4654e,(i/6-.5)*l,0,-.2);
    // Clothes and dry goods under it, lit from above.
    for(let i=0;i<5;i++)if(!(gate&&i===0))sheet(S,N,l/6-.9,2.1,((i+1.5)/6-.5)*l*.98,.1,.02,[i%2?.26:.12,i%2?2.1:.27,i*3.3,i%2?1:0]);S.box(N,l*.9,.06,.2,'emissive',0xfff0d4,0,5,-1.4);const g=S.at(0,-3);c.kit.props.pool(g[0],g[1],16,0xffe6bc,.8);
    const t0=S.at(gate?3:0,-.34);S.box(A,7.4,1.3,.14,'plastic',0x17181a,gate?3:0,3.6,-.2);c.kit.signs.text('\u725b\u8f66\u6c34\u5927\u53a6',{x:t0[0],y:S.y+4.82,z:t0[1],h:S.h,size:.62,color:0xe0b04a,font:'bold',glow:.8});c.kit.signs.text('CHINATOWN COMPLEX',{x:t0[0],y:S.y+4.02,z:t0[1],h:S.h,size:.3,color:0xe0b04a,font:'bold',glow:.8});
    if(!gate)continue;
    // Seen from the street the blue frame stands at the right-hand end, which is this wall's local left.
    const gx=-l/2+4.4,q=(x:number,y:number,ww:number,h:number,col=BL,d=.5,z=-1.3)=>S.box(A,ww,h,d,'plastic',col,gx+x,y,z);q(-4,0,1.9,12.6);q(3.4,0,.55,11.4);q(-.2,11,7.8,1.3);for(const y of[5,7,9])q(.2,y,6.4,.3);for(const x of[-1.2,1])q(x,5,.28,6.2);const R=2.05,cy=2.15;
    for(let i=0;i<18;i++){const f=i/18*Math.PI*2,g2=(i+1)/18*Math.PI*2,o=(r:number,t:number):V3=>S.p(gx+.2+Math.cos(t)*r,Math.max(0,cy+Math.sin(t)*r),-1.3);A.beam(o(R,f),o(R,g2),.5,.34,'plastic',BL)}for(const e of[-1,1])q(.2+e*2.75,0,1.0,5,YE,.3);q(.2,4.35,5.2,.65,YE,.3);
    [...'\u725b\u8f66\u6c34\u5927\u53a6'].forEach((t,i)=>{const y=11.3-i*2.25,o=S.p(gx-4,y,-1.6);N.cyl(.98,.98,.1,'steel',0xc9ced2,{x:o[0],y:o[1]-.05,z:o[2],rx:Math.PI/2,ry:-S.h},20);const k=S.at(gx-4,-1.7);c.kit.signs.text(t,{x:k[0],y:S.y+y+.62,z:k[1],h:S.h,size:1.2,color:0x1f3f86,font:'bold'})});
    for(const e of[-4,3.4]){const k=S.at(gx+e,-1.3);c.world.addPost(k[0],k[1],e<0?.9:.35,S.y-1,S.y+10)}}
  s.done()}
/** People's Park Complex, 1973: a slab of 31 storeys on a deep podium. Cream with red characters and a green top, as the reference photos
    seen from Pagoda Street show it. A photo of 17 February 2026 has it red and white with the pearl across its long sides: set `RED` for that. */
const RED=false;
export const PPC='w326926558';
export function ppc(c:Ctx){const p=ring(PPC),s=new Site(c,-1518,113,0,900),A=s.all,N=s.near,Y=Math.min(...p.map(q=>c.ground(q[0],q[1]))),L=p.map(s.loc),[a,b,d,e]=L,WALL=RED?0x98362d:0xd6c9a3,TRIM=RED?0xeceae4:0xcfc6a8,INK=RED?0xf4f0e6:0xa24a3e,BACK=RED?0x98362d:0xddd1ae,y0=Y+15.5,y1=Y+99;
  // a-b and d-e are the narrow ends, b-d and e-a the long sides.
  const mix=(u:Pt,v:Pt,t:number):Pt=>[lin(u[0],v[0],t),lin(u[1],v[1],t)],long=[[b,d],[e,a]] as [Pt,Pt][],ends=[[a,b],[d,e]] as [Pt,Pt][];A.prism(L,y0,y1,'plaster',0x55574f);
  const mid:Pt=[(a[0]+d[0])/2,(a[1]+d[1])/2],out=(u:Pt,v:Pt):Pt=>{const l=Math.hypot(v[0]-u[0],v[1]-u[1]),n:Pt=[(v[1]-u[1])/l,-(v[0]-u[0])/l],m=mix(u,v,.5);return(m[0]-mid[0])*n[0]+(m[1]-mid[1])*n[1]>0?n:[-n[0],-n[1]]};
  const FL=2.98,nf=Math.floor((y1-y0)/FL);for(const[u,v]of long){const n=out(u,v),w=Math.hypot(v[0]-u[0],v[1]-u[1]),o=(q:Pt,k:number):Pt=>[q[0]+n[0]*k,q[1]+n[1]*k];A.wall([o(u,.05),o(v,.05)],y0,y1,curtain,0x2c3634,[1.6,FL,.5,3],{open:true});
    for(let f=0;f<=nf;f++){const y=y0+f*FL,run=(p:number,q:number,col:number)=>{if(q-p<.002)return;const A0=o(mix(u,v,p),.55),B0=o(mix(u,v,q),.55);A.beam([A0[0],y+.42,A0[1]],[B0[0],y+.42,B0[1]],1.1,.95,panel,col,[3.2,.95,.2,0])};
      // The pearl: a white drop with two white rings about it, floor by floor.
      const k=(f/nf-.42)/.46,half=(r:number)=>Math.abs(k)<r?.17*Math.sqrt(r*r-k*k)*(1-.22*k):0,cut=RED?[1.5,1.22,1].map(half):[0,0,0],T0=.56,E=[0,...cut.map(h=>T0-h),...cut.map(h=>T0+h).reverse(),1];
      E.slice(1).forEach((q,i)=>run(E[i],q,i%2&&RED?TRIM:WALL))}
    const nb=Math.round(w/6.4);for(let i=0;i<=nb;i++){const q=o(mix(u,v,i/nb),.7);A.box(.42,y1-y0,1.5,'plaster',TRIM,{x:q[0],y:y0,z:q[1],ry:-Math.atan2(v[1]-u[1],v[0]-u[0])})}
    // Machines and washing, the untidiness that makes a lived-in slab.
    const r=c.rand(9);for(let i=0;i<150;i++){const q=o(mix(u,v,r()),1.35),y=y0+Math.floor(r()*nf)*FL+.95;N.box(.85,.55,.42,'plastic',[0xcfcdc4,0xb9b7ae,0x8f9a9c][i%3],{x:q[0],y,z:q[1],ry:-Math.atan2(v[1]-u[1],v[0]-u[0])})}}
  for(const[u,v]of ends){const n=out(u,v),w=Math.hypot(v[0]-u[0],v[1]-u[1]),m=mix(u,v,.5),ry=Math.atan2(n[0],n[1]),h=Math.atan2(n[0],-n[1]);A.box(w+.6,y1-y0+3,1,'plaster',BACK,{x:m[0]+n[0]*.4,y:y0,z:m[1]+n[1]*.4,ry});
    // Four framed squares: a round pearl, then the three characters of its name, one under another.
    ['','\u73cd','\u73e0','\u574a'].forEach((t,i)=>{const y=y1-9.5-i*19.4;A.box(w-1.2,17.6,.3,'plaster',RED?0x98362d:0xd9c995,{x:m[0]+n[0]*1,y:y-9,z:m[1]+n[1]*1,ry});for(const e2 of[-1,1])A.box(w-.8,.5,.5,'plaster',TRIM,{x:m[0]+n[0]*1.05,y:y+e2*8.9,z:m[1]+n[1]*1.05,ry});if(t)c.kit.signs.text(t,{x:m[0]+n[0]*1.2+s.x,y:y+4.4,z:m[1]+n[1]*1.2+s.z,h,size:8.4,color:INK,font:'bold',glow:.5});else{const X=m[0]+n[0]*1.25,Z=m[1]+n[1]*1.25;A.add(new T.SphereGeometry(2.5,14,8),'plaster',INK,{x:X,y:y+1,z:Z,ry,s:[1,1.08,.12]});for(const[R,r]of[[3.3,.34],[4.2,.24]])A.add(new T.TorusGeometry(R,r,5,18,2.5),'plaster',INK,{x:X,y:y+.7,z:Z,ry,rz:3.46})}})}
  // The deep podium: shops under a canopy, one row of dark slots, a white band under its red parapet.
  if(RED){const q=ring('w699177556').map(s.loc),cw=q.reduce((t,u,i)=>{const v=q[(i+1)%q.length];return t+u[0]*v[1]-v[0]*u[1]},0)>0?1:-1;q.forEach((u,i)=>{const v=q[(i+1)%q.length],l=Math.hypot(v[0]-u[0],v[1]-u[1]);if(l<6)return;const n:Pt=[(v[1]-u[1])/l*cw,-(v[0]-u[0])/l*cw],o=(t:number,k:number):Pt=>{const m=mix(u,v,t);return[m[0]+n[0]*k,m[1]+n[1]*k]},G=o(0,.12),H=o(1,.12);
    A.wall([G,H],Y+.2,Y+4.1,curtain,0x39413f,[2.4,3.9,.35,3],{open:true});const c0=o(.01,.9),c1=o(.99,.9);A.beam([c0[0],Y+4.5,c0[1]],[c1[0],Y+4.5,c1[1]],2,.5,'plaster',TRIM);const b0=o(0,.1),b1=o(1,.1);A.beam([b0[0],Y+13.4,b0[1]],[b1[0],Y+13.4,b1[1]],.3,.9,'plaster',TRIM);
    for(let k=0;k<Math.floor(l/9);k++)if(k%4<2){const w0=o((k+.15)/Math.floor(l/9),.08),w1=o((k+.85)/Math.floor(l/9),.08);A.beam([w0[0],Y+10.6,w0[1]],[w1[0],Y+10.6,w1[1]],.2,.7,'plaster',0x23211f)}})}
  // Crown: a painted band with round holes, tanks above.
  const top=L;A.prism(top,y1,y1+3.4,'plaster',RED?0xd2cec5:0x7fae5c);for(const[u,v]of long){const n=out(u,v),w=Math.hypot(v[0]-u[0],v[1]-u[1]),nh=Math.round(w/7);for(let i=0;i<nh;i++){const q=mix(u,v,(i+.5)/nh);A.add(new T.CircleGeometry(1.05,14),'plaster',0x1d211e,{x:q[0]+n[0]*.04,y:y1+1.8,z:q[1]+n[1]*.04,ry:Math.atan2(n[0],n[1])})}}
  for(const t of[.12,.5,.86]){const q=mix(mix(a,b,.5),mix(d,e,.5),t);A.box(9,4.2,7,'concrete',RED?0xa9a59b:0x8bb468,{x:q[0],y:y1+3.4,z:q[1],ry:-Math.atan2(d[1]-b[1],d[0]-b[0])})}
  s.solid(L,Y-2,Y+90);s.done()}
/** The 1939 corner house where Keong Saik and Teck Lim Roads part: white, three storeys round a curved corner, dark red mouldings, lit windows. */
export const KEONG=['w172769221','w172769205'];
export function keong(c:Ctx){const s=new Site(c,-1590,506,0,420),A=s.all,N=s.near,Y=s.y-.1,W=0xf6f1e6,AM=0x4c2a10,R=0x4a2119;
  const arc=Array.from({length:10},(_,i):Pt=>{const a=(190+i*15.7)*Math.PI/180;return[-1591.7+Math.cos(a)*3.2,500.6+Math.sin(a)*3.2]}),raw:Pt[]=[[-1597,512],...arc,[-1581,513]].map(q=>s.loc(q as Pt)),cw=area(raw)>0?1:-1,H=[4.3,8,11.6];A.prism(raw,Y+4.1,Y+12.4,'plastic',W);
  const cx=raw.reduce((q,p)=>q+p[0],0)/raw.length,cz=raw.reduce((q,p)=>q+p[1],0)/raw.length,k=(f:number)=>raw.map(p=>{const l=Math.hypot(p[0]-cx,p[1]-cz);return[p[0]+(p[0]-cx)/l*f,p[1]+(p[1]-cz)/l*f] as Pt});
  // Covered way below, set back behind square columns.
  A.wall(k(-2.1),Y,Y+4.2,curtain,0x4a3426,[1.5,3.4,.95,8]);A.cap(k(-.05),Y+4.1,'plaster',0xd8d2c4);A.cap(k(.02),Y+.14,'granite',0x8f8980);
  for(const y of H){A.prism(k(.34),Y+y+.02,Y+y+.12,'plaster',R);A.prism(k(.3),Y+y-.18,Y+y+.02,'plastic',W)}A.prism(k(.12),Y+12.3,Y+13,'plastic',W);
  raw.forEach((p,i)=>{const q=raw[(i+1)%raw.length],l=Math.hypot(q[0]-p[0],q[1]-p[1]),u:Pt=[(q[0]-p[0])/l,(q[1]-p[1])/l],n:Pt=[u[1]*cw,-u[0]*cw],ry=Math.atan2(n[0],n[1]);if(l<1.3)return;const m=Math.max(1,Math.round(l/3.3)),back=i===raw.length-1;
    if(!back)for(let j=0;j<=m;j++)if(l>4||j===0)A.box(.55,4.2,.55,'plastic',W,{x:p[0]+u[0]*l*j/m-n[0]*.3,y:Y,z:p[1]+u[1]*l*j/m-n[1]*.3,ry});
    for(let j=0;j<m;j++)for(const y of[5.3,8.9]){const t=(j+.5)*l/m,ww=Math.min(1.7,l*.72),x=p[0]+u[0]*t+n[0]*.03,z=p[1]+u[1]*t+n[1]*.03;A.box(ww,1.75,.1,'emissive',AM,{x,y:Y+y,z,ry});N.box(ww,.34,.08,'emissive',0x5a3012,{x,y:Y+y+1.92,z,ry});N.box(.07,1.75,.16,'timber',R,{x,y:Y+y,z,ry});N.box(ww,.06,.16,'timber',R,{x,y:Y+y+1.1,z,ry});N.box(ww+.24,.12,.22,'plaster',R,{x,y:Y+y+1.75,z,ry});N.box(ww+.3,.12,.34,'plaster',R,{x,y:Y+y-.12,z,ry});N.box(ww,.09,.3,'emissive',0xb0601f,{x,y:Y+y+1.66,z,ry});for(const e of[-1,1]){N.box(.09,1.75,.2,'timber',R,{x:x+u[0]*e*ww/2,y:Y+y,z:z+u[1]*e*ww/2,ry});N.box(.5,1.7,.05,'timber',0x8a3a26,{x:x+u[0]*e*(ww/2+.2)+n[0]*.22,y:Y+y,z:z+u[1]*e*(ww/2+.2)+n[1]*.22,ry:ry+e*.95})}}});
  // Windows and columns round the curve.
  for(const a0 of[212,261,310]){const a=a0*Math.PI/180,n:Pt=[Math.cos(a),Math.sin(a)],o=s.loc([-1591.7,500.6]),x=o[0]+n[0]*3.16,z=o[1]+n[1]*3.16,ry=Math.atan2(n[0],n[1]);A.box(.6,4.2,.5,'plastic',W,{x:o[0]+n[0]*2.9,y:Y,z:o[1]+n[1]*2.9,ry});for(const y of[5.3,8.9]){A.box(1.45,1.75,.2,'emissive',AM,{x,y:Y+y,z,ry});N.box(1.45,.34,.2,'emissive',0x5a3012,{x,y:Y+y+1.92,z,ry});N.box(1.45,.06,.27,'timber',R,{x,y:Y+y+1.1,z,ry});N.box(1.7,.12,.3,'plaster',R,{x,y:Y+y+1.75,z,ry});N.box(1.4,.09,.36,'emissive',0xb0601f,{x,y:Y+y+1.66,z,ry});N.box(1.75,.12,.4,'plaster',R,{x,y:Y+y-.12,z,ry});for(const e of[-1,0,1])N.box(.08,1.75,.26,'timber',R,{x:x+n[1]*e*.7,y:Y+y,z:z-n[0]*e*.7,ry})}}
  // Stepped crest over the corner with the year, and the old eating house's name in plain characters.
  const f:Pt=[raw[6][0],raw[6][1]],hd=Math.atan2(f[0]-cx,-(f[1]-cz)),S=new Spot(s,f[0]+s.x,f[1]+s.z,hd,s.y);for(const[w,h]of[[4.4,1.1],[3,1.9],[1.7,2.7]])S.box(A,w,h,.5,'plastic',W,0,12.9,.7);for(const[w,y]of[[4.6,14],[3.2,14.8],[1.9,15.6]])S.box(N,w,.14,.7,'plaster',R,0,y-.12,.7);const t=S.at(0,.43);c.kit.signs.text('1939',{x:t[0],y:Y+14.55,z:t[1],h:hd,size:.55,color:0x6b2f24,font:'serif'});const t2=S.at(0,-.12);c.kit.signs.text('\u4e9e  \u6771',{x:t2[0],y:Y+4.85,z:t2[1],h:hd,size:.62,color:0x5a261c,font:'bold'});
  s.solid(raw,Y-1,Y+12);for(const q of[[-1598,503],[-1592,494],[-1585,501]])c.kit.props.pool(q[0],q[1],8,0xffc070,.9);s.done()}
