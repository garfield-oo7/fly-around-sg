import * as T from 'three';
import {spot} from '../lamps';
import type {GroundKind,Pt,V3} from '../../../core/types';
import {along,dist,inPoly,lineLength,offsetLine} from '../../../core/geo';
import {Model,lamp,building,curtain,panel,veil,lin,G,type EastCtx} from './util';import {towerGlass} from './towerglass';import {footway} from './apple';
/** The bay edge from the Expo's south end round to the headland's north corner, or on to `end`, read off the map's reservoir outline. */
function edge(c:EastCtx,end:Pt=[428,-189]):Pt[]{const ring=c.data.areas.find(a=>a.id==='r9542146')!.poly,near=(x:number,z:number)=>{let b=0,d=1e9;ring.forEach((p,i)=>{const e=Math.hypot(p[0]-x,p[1]-z);if(e<d){d=e;b=i}});return b};let i=near(115,289),j=near(...end);const out=i<j?ring.slice(i,j+1):ring.slice(j,i+1).reverse();return out}
/** Ground paint for the boardwalk and the Event Plaza. */
export const EAST_PAINT:{kind:GroundKind;poly:Pt[]}[]=[
  {kind:'timber',poly:[[115,289],[138,258],[148,248],[175,230],[185,220],[231,151],[235,133],[237,111],[242,94],[248,81],[264,58],[294,34],[314,21],[322,28],[307,69],[258,143],[205,228],[186,246],[160,268],[130,306],[121,322],[106,310]]}];
const ROWS=new Set(['w395113911','w395113916','w687912601','w620580652','w687965206']);
/** Where the lights of the deck's edge stand, for the far view (bay.ts). */
export const RAIL:V3[]=[];
/** The palms this file named. A phone builds the bay again after coming back, and they need their lights again. */const named=new WeakSet<object>();
export function buildPromenade(c:EastCtx){const m=new Model(c.root,'promenade'),f=new Model(c.root,'promenade-fine'),E=edge(c),r=c.rand(19);RAIL.length=0;
  // The rows in front of the mall are palms on the photos; the map has no species for them.
  for(const t of c.data.trees as {x:number;z:number;h?:number;species?:string;row?:string}[])if(t.row&&ROWS.has(t.row)&&(!t.species||named.has(t))){named.add(t);t.species='royal palm';t.h=11+r()*2.5;spot(c,t.x,t.z,3,1.6)}
  // Railing: curved steel fins leaning over the water, cables, round rail, a bar of light at every fourth fin.
  const inland=c.world.terrain(E[0][0]+3,E[0][1]+3)!==null,line=offsetLine(E,1.0),L2=offsetLine(E,-1.0),land=(p:Pt[])=>p.filter(q=>c.world.terrain(q[0],q[1])!==null).length;void inland;const R=land(line)>=land(L2)?line:L2,out=land(line)>=land(L2)?-1:1;
  // It opens for Apple's footbridge and for the crystal pavilion's gangway. Both leave at a corner: so many metres before it and after it. It ends just short of the Helix's tubes.
  const gaps:[Pt,number,number][]=[[[185.6,220.7],1.6,1.6],[[314.5,21.2],1.5,2.65]],open=(x:number,z:number)=>gaps.some(([g])=>Math.hypot(g[0]-x,g[1]-z)<3.2);let k=0;
  const Q=offsetLine(edge(c,[480,-167]),-out),corner=(g:Pt)=>lineLength(Q.slice(0,Q.reduce((b,p,i)=>dist(p,g)<dist(Q[b],g)?i:b,0)+1)),cut=[0,...gaps.flatMap(([g,a,b])=>[corner(g)-a,corner(g)+b]),lineLength(Q)-.6],P:ReturnType<typeof along>=[];
  for(let i=0;i<cut.length;i+=2){const l=cut[i+1]-cut[i],n=Math.round(l/1.5);P.push(...along(Q,l/n-1e-6,cut[i]).slice(0,n+1))}
  const at=(p:{x:number;z:number;h:number},o:number,y:number):V3=>{const x=p.x+Math.cos(p.h)*o*out,z=p.z+Math.sin(p.h)*o*out;return[x,(o>-1.5?c.ground(p.x,p.z):c.ground(x,z))+y,z]};/* the deck sits lower at the water than by the mall */
  for(let i=0;i<P.length;i++){const p=P[i];f.beam(at(p,0,-.05),at(p,.1,.45),.05,.24,'metal',0xa7adb0);f.beam(at(p,.1,.45),at(p,.02,.85),.05,.19,'metal',0xa7adb0);f.beam(at(p,.02,.85),at(p,-.16,1.12),.05,.14,'metal',0xa7adb0);
    if(k++%4===0){const q=at(p,-.09,.08);f.box(.07,.42,.07,'emissive',0xc9a877,{x:q[0],y:q[1],z:q[2],ry:-p.h});const g=at(p,-1.1,.05);lamp(c,g[0],g[2],4,0xffb978,.3)}const n=P[i+1];if(!n||n.d-p.d>1.6)continue;f.bar(at(p,-.17,1.13),at(n,-.17,1.13),.032,'steel',0xc3c8cb,7);for(const[o,y]of[[.03,.9],[.07,.72],[.1,.54],[.1,.36],[.06,.2]])f.bar(at(p,o,y),at(n,o,y),.008,'metal',0xb8bec1,3);c.world.addWall([p.x,p.z],[n.x,n.z],-1,c.ground(p.x,p.z)+1.15,false)}
  // Show lights: clear globes on white drums, on brackets outside the rail.
  for(const p of along(R,7.2,6)){if(p.z>300||p.z<-60||open(p.x,p.z))continue;const q=at(p,1.35,0);m.beam(at(p,.2,-.25),at(p,1.9,-.25),1.3,.16,'timber',0x6d5a49);m.cyl(.36,.36,.34,'plaster',0xdcdcd8,{x:q[0],y:q[1]-.16,z:q[2]},16);m.add(new T.SphereGeometry(.46,18,12),veil,0xc8d6da,{x:q[0],y:q[1]+.6,z:q[2]});m.cyl(.3,.3,.5,'emissive',0xfff1dc,{x:q[0],y:q[1]+.28,z:q[2]},10);RAIL.push([q[0],q[1]+.55,q[2]]);/* each burns white at the foot of the rail and throws a warm pool across the boards (23:13, Commons) */const w=at(p,-1.5,0);lamp(c,w[0],w[2],6.5,0xffe2a6,.95)}
  // The plaza itself has next to no light of its own: a little falls on it from the mall, and people stand in the dark between a few small pools of uneven strength
  // ("Singapore (2026) - 268", 23 Nov 2026).
  for(const[x,z,k]of[[262,92,.13],[262,128,.12],[290,68,.14],[224,172,.12],[186,232,.10],[160,264,.10],[296,146,.13]])lamp(c,x,z,24,0xffdcb8,k);
  for(const[x,z,R,k,q]of[[250,84,8,.62,0],[273,71,10,.40,1],[243,115,7,.50,0],[270,112,9,.34,0],[289,86,8,.70,1],[258,139,11,.46,0],[294,54,9,.60,0],[231,160,8,.55,1],[212,190,10,.36,0],[283,149,7,.62,0],[299,160,10,.44,1],[276,178,8,.58,0],[312,130,11,.72,0],[304,112,7,.38,0]]){lamp(c,x,z,R,q?0xfff0da:0xffcf9c,k);
    // On the paved part each pool belongs to a knee-high bollard with its light under the cap (assumed; no close picture of the paving at night was found).
    if((z>145||x>300)&&Math.hypot(x-300,z-119)>14){const y=c.ground(x,z);f.cyl(.075,.075,.82,'metal',0x3a3d3e,{x,y,z},12);f.cyl(.07,.07,.1,'emissive',q?0xfff0da:0xffd9ae,{x,y:y+.82,z},12);f.cyl(.10,.10,.05,'metal',0x3a3d3e,{x,y:y+.92,z},12);c.world.addPost(x,z,.1,y-1,y+1)}}
  // Slot drains cross the paving, with a dull steel lip.
  for(const[a,b]of[[[262,170],[282,140]],[[281,186],[317,132]]] as [Pt,Pt][]){const n=Math.ceil(Math.hypot(b[0]-a[0],b[1]-a[1])/3),q=(t:number):V3=>{const x=a[0]+(b[0]-a[0])*t,z=a[1]+(b[1]-a[1])*t;return[x,c.ground(x,z)+.004,z]};for(let i=0;i<n;i++){f.beam(q(i/n),q((i+1)/n),.24,.012,'steel',0x6f7274);f.beam([q(i/n)[0],q(i/n)[1]+.004,q(i/n)[2]],[q((i+1)/n)[0],q((i+1)/n)[1]+.004,q((i+1)/n)[2]],.12,.012,'metal',0x15171a)}}
  // Deck fascia and piles below the edge.
  for(let i=1;i<E.length;i++){const a=E[i-1],b=E[i];m.beam([a[0],c.ground(a[0],a[1])-.3,a[1]],[b[0],c.ground(b[0],b[1])-.3,b[1]],3.1,.5,'concrete',0x8f9190);/* a lower ledge, then the wall with its dark tide band */const g=Math.min(c.ground(a[0],a[1]),c.ground(b[0],b[1]));m.beam([a[0],g-.95,a[1]],[b[0],g-.95,b[1]],3.5,.24,'concrete',0x74776f);m.beam([a[0],.55,a[1]],[b[0],.55,b[1]],2.3,.75,'stone',0x3c403a);m.beam([a[0],.02,a[1]],[b[0],.02,b[1]],2.36,.5,'stone',0x20251d)}for(const p of along(E,6,3)){const q=at(p,1.05,0);m.cyl(.34,.34,3,'concrete',0x7a766d,{x:q[0],y:-1.6,z:q[2]},9)}
  // Broad timber steps along the back of the Event Plaza, and backless benches.
  {const a:Pt=[250,146],b:Pt=[286,92],l=Math.hypot(b[0]-a[0],b[1]-a[1]),ux=(b[0]-a[0])/l,uz=(b[1]-a[1])/l,nx=uz,nz=-ux;/* towards the bay */for(let i=0;i<3;i++){const o=(1-i)*1.05,q=(t:number,w:number):Pt=>[a[0]+ux*l*t+nx*(o+w)*1,a[1]+uz*l*t+nz*(o+w)],h=(i+1)*.42;const poly:Pt[]=[q(0,-.55),q(1,-.55),q(1,.55),q(0,.55)];m.prism(poly,G-.7,G+h-.06,'concrete',0x9a958a);m.prism(poly.map((p,j)=>[p[0]+nx*(j>1?.06:0),p[1]+nz*(j>1?.06:0)] as Pt),G+h-.06,G+h,'timber',0x8b6e55);c.world.addSurface(poly,G+h);const w0=q(0,.5),w1=q(1,.5);f.beam([w0[0],G+h-.14,w0[1]],[w1[0],G+h-.14,w1[1]],.03,.04,'emissive',0xb08a58)}}
  // Arbours round the ArtScience headland: pale slabs on square posts, creepers at the ends, floodlight boxes on top.
  const head=along(R,1).filter(p=>p.z<-68),nA=Math.floor(head.length/33);for(let i=0;i<nA;i++){const s=head.slice(4+i*33,4+i*33+25);if(s.length<20)continue;const q=s.map(p=>at(p,-6.2,0)),W=2.6;for(let j=1;j<q.length;j++)m.beam([q[j-1][0],q[j-1][1]+3.05,q[j-1][2]],[q[j][0],q[j][1]+3.05,q[j][2]],W,.26,panel,0xe4e2d9,[1.6,3,.2,0]);
    for(let j=1;j<s.length;j+=6)for(const o of[-7.2,-5.2]){const p=at(s[j],o,0);m.box(.34,3,.34,panel,0xd6d3c8,{x:p[0],y:p[1]-.05,z:p[2],ry:-s[j].h,pane:[1,1.5,.1,0]});c.world.addPost(p[0],p[2],.25,G-1,G+3)}
    for(const j of[4,16]){const p=at(s[j],-6.2,3.2);m.box(1.1,.75,.8,'plaster',0xeceae4,{x:p[0],y:p[1],z:p[2],ry:-s[j].h+.4,rx:-.5});m.box(.9,.55,.04,'emissive',0x9c927e,{x:p[0]+Math.sin(s[j].h)*.1,y:p[1]+.2,z:p[2],ry:-s[j].h+.4,rx:-.5})}
    for(const j of[0,s.length-1]){const p=at(s[j],-6.2,0);c.kit.veg.add('bougainvillea',p[0],p[2],{h:2.6,solid:false})}c.kit.veg.hedge(s.filter((_,j)=>j%8===0||j===s.length-1).map(p=>{const q=at(p,-9.6,0);return[q[0],q[2]] as Pt}),1.1,1.2);
    if(i%2===0){const p=at(s[12],-6.2,0);c.kit.props.bench(p[0],p[2],s[12].h)}}
  // Lamps and planters along the boardwalk.
  for(const p of along(R,24,10)){if(p.z<-60||p.z>280)continue;const q=at(p,-9.5,0);if(Math.hypot(q[0]-256,q[2]-100)<16)continue;c.kit.props.lamp(q[0],q[2],p.h,'promenade');lamp(c,q[0],q[2],13,0xffd2a0,.8)}
  // Two river boats moored by the pontoon at the south end. The ones under way are in ../boats.ts.
  for(const[x,z,h]of[[84,303,.72],[97,287,.70]])c.kit.props.bumboat(x,z,h);
  for(const q of SHELTERS)shelter(c,m,f,q);pavilion(c,m,f);site(c,m,f);m.flush();f.flush({noMirror:true})}
/** The white sun shelters on the headland lawn: louvred steel roofs over the seats. The two long edges run side by side. */
const SHELTERS:[Pt[],Pt[]][]=[[[[420,-172],[446,-165]],[[423,-182],[449,-175]]],[[[381,-180],[390,-180],[398,-178],[407,-175]],[[382,-191],[391,-190],[402,-188],[411,-185]]],[[[342,-171],[350,-175],[358,-178],[368,-180]],[[337,-179],[347,-184],[356,-187],[366,-190]]]];
function shelter(c:EastCtx,m:Model,f:Model,[A,B]:[Pt[],Pt[]]){const L=lineLength(A),n=Math.max(2,Math.round(L/4.6)),on=(l:Pt[],t:number):Pt=>{const k=t*(l.length-1),i=Math.min(l.length-2,k|0);return[lin(l[i][0],l[i+1][0],k-i),lin(l[i][1],l[i+1][1],k-i)]},W=0xc9c8c1,D=0xb4b4ad;
  const g=Math.max(...[...A,...B].map(p=>c.ground(p[0],p[1]))),P=(t:number,v:number,y:number):V3=>{const a=on(A,t),b=on(B,t);return[lin(a[0],b[0],v),g+y+.25*Math.sin(v*Math.PI),lin(a[1],b[1],v)]},wd=Math.hypot(A[0][0]-B[0][0],A[0][1]-B[0][1]);
  for(let i=0;i<=n;i++){const t=i/n;for(let k=0;k<6;k++)m.beam(P(t,k/6,3.15),P(t,(k+1)/6,3.15),.14,.3,'metal',W);for(const v of[.13,.87]){const q=P(t,v,0),h=c.ground(q[0],q[2]);m.cyl(.085,.085,g+3.2-h+.2,'metal',W,{x:q[0],y:h,z:q[2]},12);f.cyl(.2,.17,.07,'metal',0x8d908d,{x:q[0],y:h,z:q[2]},12);c.world.addPost(q[0],q[2],.12,h-1,h+3);for(const e of[-1,1]){const u=P(t,v+e*.1,3.0);f.bar([q[0],h+2.3,q[2]],u,.035,'metal',W,6)}}}
  for(let i=0;i<n;i++){const a=i/n,b=(i+1)/n;for(const v of[0,1])m.beam(P(a,v,3.17),P(b,v,3.17),.12,.34,'metal',W);const k=Math.round(wd/.36);for(let j=1;j<k;j++)m.beam(P(a,j/k,3.36+.02*(j&1)),P(b,j/k,3.36),.2,.035,'metal',j%7===3?D:W);
    if(i%2===0){const q=P((a+b)/2,.5,0),e=P(b,.5,0),h=Math.atan2(e[0]-q[0],-(e[2]-q[2]));c.kit.props.bench(q[0],q[2],h+(i%4?0:Math.PI))}f.cyl(.09,.09,.06,'emissive',0x8d8674,{x:P((a+b)/2,.5,0)[0],y:g+3.26,z:P((a+b)/2,.5,0)[2]},10)}}
/** The crystal pavilion on the water: leaning walls of dark olive glass over a grey stone base. */
function pavilion(c:EastCtx,m:Model,f:Model){// Going round from the north corner. The north-west wall stands upright and its top falls from 17 m to 10; the prow leans out over the water; the mall side leans in.
  const lo:Pt[]=[[282,-43],[265.5,-16],[273,0],[281,12.5],[288,11.5],[306,-23],[302,-32]],lean:[number,number,number][]=[[2.5,-6,17.5],[-.3,-.2,10.2],[.4,0,10.8],[-.5,-2.5,13],[-3.2,-2.5,13],[-5,-.5,14.5],[-3,-1,15.5]],n=lo.length,FL_=G+2.3;
  const B=(i:number):V3=>[lo[i%n][0],FL_,lo[i%n][1]],U=(i:number):V3=>[lo[i%n][0]+lean[i%n][0],G+lean[i%n][2],lo[i%n][1]+lean[i%n][1]],K=(i:number):V3=>{const p=lo[i%n],k=i%n<2?.02:-.07;return[lin(p[0],285,k),-1.4,lin(p[1],-14,k)]};const ctr:V3=[284,G+13.6,-15];
  // The walls twist, so each is a bent sheet whose uprights spread evenly from foot to top.
  for(let i=0;i<n;i++){const a=B(i),b=B(i+1),u=U(i),v=U(i+1);m.quad(K(i),K(i+1),b,a,panel,i===6?0xb9bab6:0x55585a,[2.5,1.8,.05,0]);const l=Math.hypot(b[0]-a[0],b[2]-a[2]),ex=(b[0]-a[0])/l,ez=(b[2]-a[2])/l,mix=(p:V3,q:V3,t:number):V3=>[lin(p[0],q[0],t),lin(p[1],q[1],t),lin(p[2],q[2],t)];
    m.surf(10,5,(s,t)=>mix(mix(a,b,s),mix(u,v,s),t),towerGlass,0x747c70,{uv:(s,t)=>[s*l,mix(mix(a,b,s),mix(u,v,s),t)[1]-FL_],pane:[l/Math.round(l/1.15),2.4,4,80+i]});
    m.surf(6,4,(s,t)=>mix(mix(u,v,s),ctr,t),towerGlass,0x747c70,{uv:(s,t)=>{const p=mix(mix(u,v,s),ctr,t);return[(p[0]-a[0])*ex+(p[2]-a[2])*ez,(p[2]-a[2])*ex-(p[0]-a[0])*ez]},pane:[1.1,2.7,4,70+i]});
    for(const[p,q]of[[a,b],[u,v],[a,u]] as [V3,V3][])m.beam(p,q,.14,.14,'plaster',0x6b7272);const k0=Math.round(l/2.5);/* deep pale fins stand behind the glass line of the long walls */for(let k=1;k<k0;k++){const t=k/k0;f.beam([lin(a[0],b[0],t),a[1],lin(a[2],b[2],t)],[lin(u[0],v[0],t),lin(u[1],v[1],t),lin(u[2],v[2],t)],.10,.14,'plaster',0x8d9690)}}
  c.world.addPoly(lo,-5,G+17);
  // The gangway from the promenade, along the map's pier outline and into the base.
  const link:Pt[]=[[315.4,21.4],[301.9,11.4],[284,10.4]],y=Math.max(c.ground(316,22),c.ground(...link[0]))+.18;footway(c,m,f,link,link.map(()=>y),3.6)}
/** The next tower's site south of Tower 1: raw floors on columns and tower cranes that show over the Expo roof. */
function site(c:EastCtx,m:Model,f:Model){const P=building(c,'w1229470019').poly,cx=366,cz=455,h=-.87/* long side */;const ux=Math.sin(.62),uz=-Math.cos(.62),vx=Math.cos(.62),vz=Math.sin(.62);void h;
  for(let y=0;y<4;y++){const s=.62-y*.1,q:Pt[]=[[-1,-1],[1,-1],[1,1],[-1,1]].map(([a,b])=>[cx+ux*a*118*s+vx*b*56*s,cz+uz*a*118*s+vz*b*56*s] as Pt).filter(Boolean);m.prism(q,G+4.2*(y+1),G+4.2*(y+1)+.45,'concrete',0x9d978b);for(let i=-6;i<=6;i++)for(let j=-3;j<=3;j++){const x=cx+ux*i/6*114*s+vx*j/3*52*s,z=cz+uz*i/6*114*s+vz*j/3*52*s;m.box(.9,y===3?6.5:4.2,.9,'concrete',0x928c81,{x,y:G+4.2*y+(y===3?.4:0),z,ry:.62})}}
  for(let i=0;i<P.length;i++){const a=P[i],b=P[(i+1)%P.length];m.beam([a[0],G+1.5,a[1]],[b[0],G+1.5,b[1]],.12,3,panel,0xdfe3e1,[2.4,3,.05,0])}c.world.addPoly(P,-5,20);
  const crane=(x:number,z:number,H:number,a:number,col:number)=>{const w=1,seg=Math.round(H/3);for(const[i,j]of[[-1,-1],[1,-1],[1,1],[-1,1]])f.beam([x+i*w,G,z+j*w],[x+i*w,G+H,z+j*w],.2,.2,'metal',col);for(let k=0;k<seg;k++){const y=G+k*3;for(const[p,q]of[[[-1,-1],[1,-1]],[[1,-1],[1,1]],[[1,1],[-1,1]],[[-1,1],[-1,-1]]] as [Pt,Pt][]){f.beam([x+p[0],y,z+p[1]],[x+q[0],y+3,z+q[1]],.11,.11,'metal',col);f.beam([x+p[0],y,z+p[1]],[x+q[0],y,z+q[1]],.1,.1,'metal',col)}}
    m.box(2.4,2.4,2.8,'metal',0xe5e6e2,{x,y:G+H,z,ry:-a});const d=(l:number,y:number,o=0):V3=>[x+Math.cos(a)*l-Math.sin(a)*o,G+H+y,z+Math.sin(a)*l+Math.cos(a)*o],J=52;m.beam(d(-15,2.4),d(0,2.4),1.4,.5,'metal',col);m.beam(d(-15,1.2),d(-11,1.2),2.2,2.6,'concrete',0x8d887d);const A=d(0,11);m.bar(d(0,2),A,.22,'metal',col,6);f.bar(A,d(-14,2.6),.06,'metal',col,4);for(const l of[J*.45,J*.85])f.bar(A,d(l,4),.06,'metal',col,4);
    for(let k=0;k<20;k++){const l0=k*J/20,l1=(k+1)*J/20;for(const o of[-.7,.7]){f.beam(d(l0,2.5,o),d(l1,2.5,o),.13,.13,'metal',col);f.beam(d(l0,2.5,o),d((l0+l1)/2,4,0),.08,.08,'metal',col);f.beam(d(l1,2.5,o),d((l0+l1)/2,4,0),.08,.08,'metal',col)}f.beam(d(l0,4),d(l1,4),.13,.13,'metal',col)}
    f.bar(d(30,2.4),d(30,-24),.04,'metal',0x3a3d40,4);const lamp=d(J,3);f.box(.5,.5,.5,'emissive',0xff3a28,{x:lamp[0],y:lamp[1],z:lamp[2]})};
  crane(322,404,78,2.6,0xc9a227);crane(398,486,92,.7,0xb8332a);crane(438,398,70,4.1,0xd7d8d4);crane(296,520,64,5.4,0xc9a227)}
