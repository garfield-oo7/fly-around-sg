import * as T from 'three';
import {Build} from './vehicles';
import type {V3} from '../core/types';
/* The Singapore River's bumboat: an old timber lighter turned tour boat. Bluff raked bow with painted eyes, a sheer that dips
   amidships, varnished cabin with open sides under a cambered roof, lanterns, tyres on ropes, and the helm on a raised deck aft.
   The bow points to -z and the waterline is y 0. The roof and the upper strake take the boat's own colour. */
const WOOD=(r=.62)=>({r,g:15}),LINES=(r=.6)=>({r,m:.5,g:15}),COAT={r:.42,paint:1},LAMP={r:.3,g:3};
const L=6.7,sheer=(t:number)=>1.0+(t<.5?1.02*Math.pow(1-t*2,2.1):.52*Math.pow(t*2-1,2.2));
/** Half width of the deck edge, bow t=0 to stern t=1. */
const beam=(t:number)=>1.98*Math.min(1,.40+1.02*Math.pow(t/.34,.62))*(t>.72?1-.30*Math.pow((t-.72)/.28,2):1);
/** A point on the hull skin. t runs along the boat, k from keel 0 to deck edge 1. The bow and stern rake outwards as they rise. */
const skin=(t:number,k:number,out=0):V3=>{const top=sheer(t),keel=-.75+.72*Math.pow(Math.max(0,1-t/.2),1.6)+.5*Math.pow(Math.max(0,(t-.84)/.16),1.5),y=keel+(top-keel)*k,w=beam(t)*Math.pow(Math.min(1,k*1.02+.02),.36-.12*Math.min(1,t*4))*(.93+.07*k),z=-L+.75+t*(2*L-1.25)-.85*Math.pow(k,1.5)*Math.pow(Math.max(0,1-t/.3),1.4)+.35*k*Math.pow(Math.max(0,(t-.8)/.2),1.5);return[Math.max(0,w+out),y,z]};
function patch(b:Build,ts:number[],ks:number[],color:number,s:object,out=0){for(const e of[1,-1]){const p:number[]=[],ix:number[]=[],m=ks.length;for(const t of ts)for(const k of ks){const[x,y,z]=skin(t,k,out);p.push(x*e,y,z)}for(let i=0;i<ts.length-1;i++)for(let j=0;j<m-1;j++){const a=i*m+j,c=a+1,d=a+m,f=d+1;e>0?ix.push(a,c,d,c,f,d):ix.push(a,d,c,c,d,f)}const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(p,3));g.setIndex(ix);g.computeVertexNormals();b.add(g,color,s)}}
const steps=(a:number,b:number,n:number)=>Array.from({length:n+1},(_,i)=>a+(b-a)*i/n);
export function bumboat(){const b=new Build(),T0=[0,.015,.04,.08,.13,.19,.26,.34,.44,.54,.64,.74,.82,.89,.95,1],yk=(t:number,y:number)=>{const lo=skin(t,0)[1],hi=skin(t,1)[1];return(y-lo)/(hi-lo)};
  // Hull below: dark oiled planks. Above it the painted strake, its two pale lines and the timber rubbing band.
  patch(b,T0,[0,.12,.28,.45,.6,.72],0x5e4330,WOOD(.7));const near=steps(.72,1,3);patch(b,T0.filter(t=>t>=.13),near,0xffffff,COAT);patch(b,[0,.015,.04,.08,.13],near,0x8a3227,{r:.42});
  for(const e of[1,-1]){const line=(k:number,o:number,r:number,c:number,s:object,ts=T0)=>{for(let i=1;i<ts.length;i++){const p=skin(ts[i-1],k,o),q=skin(ts[i],k,o);b.bar([p[0]*e,p[1],p[2]],[q[0]*e,q[1],q[2]],r,c,s,6)}};
    line(.735,.02,.035,0xd9c06a,{r:.5});line(.985,.01,.06,0x5d3a22,WOOD());line(.70,.03,.055,0x4a2f1e,WOOD());
    // The bow patch: green field, white almond, black pupil with a glint.
    const eye=skin(.062,.86,.015),f=skin(.095,.86,.015),n=new T.Vector3((f[2]-eye[2]),0,-(f[0]-eye[0])).normalize(),M=(r:number,ry:number,o:number,c:number,seg=20)=>{const g=new T.CylinderGeometry(r,r,.03,seg);g.rotateX(Math.PI/2);g.scale(1.25,ry,1);const m=new T.Matrix4().makeRotationY(Math.atan2(Math.abs(n.x)*e,-Math.abs(n.z))).setPosition((eye[0]+Math.abs(n.x)*o)*e,eye[1],eye[2]-Math.abs(n.z)*o);b.add(g,c,{r:.35},m)};
    M(.33,1,.02,0x1c5a37);M(.27,.86,.035,0xf0ede2);M(.15,1,.05,0x0c0c0d);M(.045,1,.066,0xf4f4f0,10);
    // Tyres hung on ropes from the rubbing band.
    for(const t of[.2,.3,.4,.5,.6,.7,.8,.9]){const p=skin(t,.74,.1),q=skin(t,.98,.06),a=skin(t+.02,.74,.1),h=Math.atan2(a[0]-p[0],a[2]-p[2]);b.add(new T.TorusGeometry(.235,.085,7,14),0x161617,{r:.95},new T.Matrix4().makeRotationY(Math.PI/2+h*1).setPosition(p[0]*e,p[1]-.12,p[2]));b.bar([p[0]*e,p[1]+.1,p[2]],[q[0]*e,q[1],q[2]],.014,0xb9a888,{r:.95},4)}
    // Cabin side: varnished panels to the sill, posts, a clear blind rolled up under the beam, lanterns along the eave.
    const X=1.62,z0=-3.35,z1=3.75;b.box(.05,.62,z1-z0,e*X,1.21,(z0+z1)/2,0x5f402b,WOOD(.38));b.box(.12,.05,z1-z0+.08,e*X,1.54,(z0+z1)/2,0x7a583a,WOOD(.4));for(let i=0;i<=7;i++){const z=z0+(z1-z0)*i/7;b.box(.075,1.75,.075,e*X,1.77,z,0x4d3322,WOOD(.4));if(i<7){b.box(.03,.42,(z1-z0)/7-.24,e*(X+.028),1.2,z+(z1-z0)/14,0x6d4c33,WOOD(.4));b.bar([e*(X-.05),2.52,z+.08],[e*(X-.05),2.52,z+(z1-z0)/7-.08],.055,0xb9bcb8,{r:.25});b.add(new T.SphereGeometry(.085,7,6),0xd63a22,LAMP,new T.Matrix4().makeScale(1,1.15,1).setPosition(e*1.93,2.44,z+(z1-z0)/14));b.box(.012,.10,.012,e*1.93,2.58,z+(z1-z0)/14,0x20201f)}}
    b.box(.1,.12,z1-z0+.3,e*X,2.66,(z0+z1)/2,0x4d3322,WOOD(.4));
    // Lifebuoys, white and orange.
    for(const z of[-2.33,2.74]){const m=new T.Matrix4().makeRotationY(Math.PI/2).setPosition(e*(X+.1),1.98,z);b.add(new T.TorusGeometry(.27,.062,7,18),0xb85a30,{r:.6},m);for(const a of[0,1.57,3.14,4.71])b.box(.13,.15,.10,e*(X+.1),1.98+Math.sin(a+.78)*.27,z+Math.cos(a+.78)*.27,0xf0efe8,{r:.6},a+.78)}
    // Seats in rows, backs to the bow, with a gangway between.
    for(let i=0;i<7;i++){const z=-2.75+i*.93;b.round(1.12,.09,.44,.03,e*.92,1.22,z,0x6a3328,{r:.7},1);b.round(1.12,.5,.07,.03,e*.92,1.5,z+.24,0x6a3328,{r:.7},1);b.box(1.05,.36,.05,e*.92,1.0,z,0x3f2a1c,{r:.8})}}
  // Decks at three levels, planked.
  const deck=(ts:number[],y:(t:number)=>number,c:number)=>{const p:number[]=[];for(let i=1;i<ts.length;i++){const A=ts[i-1],B=ts[i],a=skin(A,Math.min(1,yk(A,y(A))),-.03),d=skin(B,Math.min(1,yk(B,y(B))),-.03);p.push(-a[0],y(A),a[2],-d[0],y(B),d[2],a[0],y(A),a[2],a[0],y(A),a[2],-d[0],y(B),d[2],d[0],y(B),d[2])}const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(p,3));b.add(g,c,LINES(.8))};
  deck([.01,.05,.1,.16,.22,.27],t=>sheer(t)-.17,0x8d6d4c);deck([.27,.4,.55,.7,.79],()=>.82,0x6d5239);deck([.79,.86,.93,.995],t=>sheer(t)-.16,0x856546);
  b.box(3.2,.62,.06,0,1.14,-3.42,0x5f402b,WOOD(.4));b.box(.9,.30,.42,0,1.0,-3.75,0x7a5a3c,WOOD(.7));
  // Roof: cambered, planked and painted, with a pale fascia, battens, two racks, a lamp and a short mast.
  const rf=(z:number,k=1)=>({z,p:[[1.98*k,2.70],[1.96*k,2.765],[1.35*k,2.90],[.68*k,2.985],[0,3.01]] as [number,number][]});b.loft([rf(-4.25,.97),rf(-4.05),rf(0),rf(4.95),rf(5.15,.97)],0xffffff,{r:.55,paint:1},true,true);
  for(const e of[1,-1]){b.box(.05,.15,9.3,e*2.0,2.72,.45,0xd8cda6,{r:.55});b.box(.02,.03,9.3,e*2.03,2.72,.45,0x8a3227,{r:.5});b.bar([e*1.0,3.02,-3.6],[e*1.0,3.02,4.4],.022,0xbfc3c3,{r:.35,m:.8},5);for(const z of[-3.6,-1.6,.4,2.4,4.4])b.bar([e*1.0,2.93,z],[e*1.0,3.03,z],.016,0xbfc3c3,{r:.35,m:.8},4)}
  for(const z of[-4.27,5.17])b.box(3.7,.13,.05,0,2.74,z,0xd8cda6,{r:.55});
  b.round(.62,.34,1.05,.09,-.35,3.18,2.6,0xe9e8e2,{r:.55},2);b.round(.62,.34,1.05,.09,.42,3.18,2.6,0xe9e8e2,{r:.55},2);b.box(1.5,.02,.06,.03,3.2,2.6,0x2a2a2a,{r:.8});b.round(1.1,.2,.8,.05,0,3.1,-.6,0xc9622a,{r:.8},1);
  b.bar([0,3.0,-3.9],[0,3.22,-3.9],.02,0x3a3d3e,{r:.5});b.add(new T.CylinderGeometry(.11,.09,.18,12).rotateX(Math.PI/2),0x2a2d2e,{r:.4,m:.5},new T.Matrix4().makeTranslation(0,3.28,-3.92));b.add(new T.CylinderGeometry(.095,.095,.02,12).rotateX(Math.PI/2),0xf6f0dc,{r:.15,g:3},new T.Matrix4().makeTranslation(0,3.28,-4.02));
  b.bar([0,3.0,4.3],[0,4.15,4.3],.022,0xe4e4de,{r:.5});b.add(new T.SphereGeometry(.05,8,6),0xfff6dd,LAMP,new T.Matrix4().makeTranslation(0,4.18,4.3));b.box(.01,.18,.5,0,3.98,4.56,0xc4242a,{r:.9});b.box(.01,.18,.5,0,3.80,4.56,0xf2f0ea,{r:.9});for(const[y,z]of[[.03,.14],[-.03,.14],[0,.115],[.02,.21],[-.02,.21],[0,.235]])b.box(.014,.032,.022,0,3.98+y,4.31+z,0xf2f0ea,{r:.9});
  // Helm: engine box, seat and wheel under the roof's end, stern rail outside.
  b.round(1.3,.62,1.0,.05,0,1.42,4.55,0x5f402b,WOOD(.45),1);b.add(new T.TorusGeometry(.27,.022,6,18),0x2b1a10,{r:.4},new T.Matrix4().makeRotationX(-.35).setPosition(0,1.95,4.0));b.bar([0,1.5,4.12],[0,1.95,4.0],.03,0x6d7274,{r:.3,m:.8});for(const e of[1,-1])for(const z of[3.75,4.95])b.box(.075,1.35,.075,e*1.5,2.02,z,0x4d3322,WOOD(.4));
  {const pts:V3[]=[];for(const t of[.84,.9,.96,1])pts.push(skin(t,1,-.12));const all=[...pts,...pts.slice().reverse().map(([x,y,z])=>[-x,y,z] as V3)];for(let i=0;i<all.length;i++){const a=all[i];b.bar(a,[a[0],a[1]+.62,a[2]],.02,0xc9cccb,{r:.3,m:.8},5);if(i)for(const h of[.32,.62])b.bar([all[i-1][0],all[i-1][1]+h,all[i-1][2]],[a[0],a[1]+h,a[2]],.02,0xc9cccb,{r:.3,m:.8},5)}}
  // Foredeck: bitts, a coil of rope, and the flat stem post that closes the bow.
  for(const e of[1,-1])b.add(new T.CylinderGeometry(.06,.07,.42,8),0x2a2422,{r:.6},new T.Matrix4().makeTranslation(e*.34,2.0,-5.55));b.bar([-.42,2.08,-5.55],[.42,2.08,-5.55],.045,0x2a2422,{r:.6},7);for(let i=0;i<3;i++)b.add(new T.TorusGeometry(.24-i*.03,.035,5,14).rotateX(Math.PI/2),0xb9a47c,{r:.95},new T.Matrix4().makeTranslation(-.35,1.66+i*.06,-4.9));
  {const ks=[0,.2,.4,.6,.8,1],p:number[]=[],ix:number[]=[];ks.forEach(k=>{const[x,y,z]=skin(0,k);p.push(-x,y,z,0,y,z-.10-.1*k,x,y,z)});for(let i=0;i<5;i++)for(let j=0;j<2;j++){const a=i*3+j;ix.push(a,a+3,a+1,a+1,a+3,a+4)}const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(p,3));g.setIndex(ix);g.computeVertexNormals();b.add(g,0x8a3227,{r:.42});b.bar([0,.1,skin(0,.3)[2]-.12],[0,2.35,skin(0,1)[2]-.25],.085,0x5d3a22,WOOD(),7)}
  {const ks=[0,.2,.4,.6,.8,1],p:number[]=[],ix:number[]=[];ks.forEach(k=>{const[x,y,z]=skin(1,k);p.push(-x,y,z,0,y,z+.12,x,y,z)});for(let i=0;i<5;i++)for(let j=0;j<2;j++){const a=i*3+j;ix.push(a,a+1,a+3,a+1,a+4,a+3)}const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(p,3));g.setIndex(ix);g.computeVertexNormals();b.add(g,0x5e4330,WOOD(.7))}
  return b.done()}
