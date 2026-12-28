import {prism} from '../../../core/batch';
import * as T from 'three';
import type {Pt,V3} from '../../../core/types';
import {inPoly} from '../../../core/geo';
import {Model,curve,panel,veil,lin,cl,G,type EastCtx} from './util';import {bulb} from '../lamps';
// The Helix. Two sets of steel tubes wind opposite ways round one axis a little above a curved deck, tied by rods. Canopy
// sheets hang from the inner set in patches, some grey mesh, some turquoise glass. Four oval pods look out over the bay.
export const HELIX_WAYS=['w162525603','w164881537','w164881553','w164881554','w164881555','w395120469','w687965211','w687965212','w687965213'];
export const HELIX_LINE:Pt[]=[[473,-142],[483,-159],[490,-176],[497,-192],[500,-200],[506,-220],[510,-238],[513,-253],[514,-285],[513,-318],[509,-339],[502,-374],[492,-404],[480,-434]];
export const HELIX_RADIUS=5.4;
const PODS:Pt[]=[[481.5,-186.5],[499.5,-247.5],[501,-310.5],[491.5,-371]];
// The spur rails meet the east lip at these world z coordinates.
const SPUR_N=-240.4,SPUR_S=-234.76;
// Reach the 10.8 m Bayfront crest at the shared cycleway link.
export function buildHelix(c:EastCtx){const m=new Model(c.root,'helix'),f=new Model(c.root,'helix-fine'),N=140,cv=curve(HELIX_LINE,N),L=cv.L,deckY=(s:number)=>Math.min(10.8,G+.04+L*.09*cl(s),G+.04+L*.098*(1-cl(s))),AX=2.05,W=3.05;
  const fr=(s:number)=>{const k=cl(s)*N,i=Math.min(N-1,Math.floor(k)),t=k-i,a=cv.at[i],b=cv.at[i+1],tx=lin(a.tx,b.tx,t),tz=lin(a.tz,b.tz,t),l=Math.hypot(tx,tz);return{x:lin(a.x,b.x,t),z:lin(a.z,b.z,t),rx:-tz/l,rz:tx/l,y:deckY(s)}};
  /** Point beside the centre line: o to the right of travel, y above the deck. */
  // Taper the underside into the north abutment above the lower promenade.
  const at=(s:number,o:number,y:number):V3=>{const p=fr(s);return[p.x+p.rx*o,p.y+y-Math.min(0,y+.42)*.91*cl((s-.79)/.08),p.z+p.rz*o]};
  // Tubes flatten towards the two ends so they meet the ground.
  const R0=HELIX_RADIUS,R1=4.55,OUT=6,INN=5,tOut=4.4,tIn=-5.3,ring=(s:number,a:number,r:number):V3=>{
    // Ease the west ribs along the axis to leave the third pod entrance clear.
    const side=Math.sin(a),z=fr(s).z,d=Math.abs(z+307);
    const u=cl((19-d)/13),shift=4.5*u*u*(3-2*u)*cl(-side*1.5);
    // Sweep the east ribs round the six-metre Bayfront opening.
    const t=cl((9-Math.abs(z+234))/6);
    const spur=3.1*t*t*(3-2*t)*cl(side*1.5);
    return at(s+(shift-spur)/L,side*r,AX+Math.cos(a)*r)
  },ang=(s:number,k:number,n:number,turns:number)=>k/n*Math.PI*2+s*turns*Math.PI*2,S0=.012,S1=.988;
  const ribbon=(k:number,n:number,turns:number,r:number,rad:number,seg:number,steps:number,col:number)=>{const p:V3[]=[];for(let i=0;i<=steps;i++){const s=lin(S0,S1,i/steps);p.push(ring(s,ang(s,k,n,turns),r))}m.tube(p,rad,'steel',col,seg,steps);return p};
  for(let k=0;k<OUT;k++)ribbon(k,OUT,tOut,R0,.155,8,170,0xb4bdc6);
  // Mount the downlights on the inner tubes as they cross the crown, including the gaps between canopy panels.
  for(let k=0;k<INN;k++){
    const tube=ribbon(k,INN,tIn,R1,.12,7,170,0xaab4be);
    for(let i=0;i<tube.length;i++){
      const [x,y,z]=tube[i],s=lin(S0,S1,i/(tube.length-1));
      if(y<deckY(s)+AX+R1-.35)continue;
      f.cyl(.09,.12,.26,'metal',0x6d7479,{x,y:y-.35,z},7);
      f.cyl(.08,.08,.03,'emissive',0xe9e4f5,{x,y:y-.37,z},7)
    }
  }
  // Rods from each node on an outer tube to the inner tubes either side of it, and cables between neighbours.
  const M=100;for(let k=0;k<OUT;k++)for(let i=0;i<=M;i++){const s=lin(S0,S1,i/M),a=ang(s,k,OUT,tOut),p=ring(s,a,R0),best:[number,V3][]=[];for(const ds of[-1,0,1]){const s2=cl(s+ds*.0098,S0,S1);for(let j=0;j<INN;j++){const b=ang(s2,j,INN,tIn),d=Math.abs(Math.atan2(Math.sin(a-b),Math.cos(a-b)));best.push([d,ring(s2,b,R1)])}}best.sort((x,y)=>x[0]-y[0]);
      f.bar(p,best[0][1],.05,'steel',0xa4adb6,5);if(i%2===k%2)f.bar(p,best[2][1],.045,'steel',0xa4adb6,5);if(i%2){const a2=ang(cl(s+.012,S0,S1),(k+1)%OUT,OUT,tOut);const q=ring(cl(s+.012,S0,S1),a2,R0);
        // The diagonal tie across the spur would cut through the opening.
        if(!(p[0]>512&&q[0]>512&&p[2]>SPUR_N&&q[2]<SPUR_S&&Math.min(p[1],q[1])<13.3&&Math.max(p[1],q[1])>10.8))f.bar(p,q,.022,'steel',0xc0c7cd,4)}
      if(i%4===0)f.add(new T.SphereGeometry(.21,7,5),'steel',0xaeb7bf,{x:p[0],y:p[1],z:p[2]})}
  // Canopies: triangles between inner tubes over the walk, in patches with gaps.
  const T0=190;for(let i=0;i<T0;i++){const s=lin(.03,.97,i/T0),band=Math.floor(s*17),kind=band%4;if(kind===1||kind===3&&band%8!==3)continue;const glass=kind===3||kind===0&&band%8===4,s2=lin(.03,.97,(i+1)/T0);for(let j=0;j<7;j++){const a=lin(-.98,.98,j/7),b=lin(-.98,.98,(j+1)/7),q=[ring(s,a,R1-.22),ring(s,b,R1-.22),ring(s2,b,R1-.22),ring(s2,a,R1-.22)];const g=new T.BufferGeometry(),up=(i+j)%2;g.setAttribute('position',new T.Float32BufferAttribute((up?[q[0],q[1],q[2],q[0],q[2],q[3]]:[q[0],q[1],q[3],q[1],q[2],q[3]]).flat(),3));g.computeVertexNormals();if(j===0)f.bar(q[0],q[3],.03,'steel',0xb4bbc1,4);if(j===6)f.bar(q[1],q[2],.03,'steel',0xb4bbc1,4);if(i%3===0)f.bar(q[0],q[1],.024,'steel',0xb4bbc1,4);f.add(g,veil,glass?((i+j)%3?0x3a9fc0:0x5bb6cf):((i*7+j)%5?0x8b9198:0x9aa0a6))}}
  // Deck with a grey aggregate face, dark cross strips, girders and beams.
  const wear=[0x9a9c9b,0x8e9192,0xa3a4a1,0x959795,0x87898a,0x9fa09d],slabs=Math.round(L/1.5);
  for(let i=0;i<slabs;i++)for(let j=0;j<4;j++){const g=.006/1.5/slabs*2,a=i/slabs+g,b=(i+1)/slabs-g,o=lin(-W,W,j/4)+.008,e=lin(-W,W,(j+1)/4)-.008,k=wear[(i*7+j*3+(i*j%5))%6];m.quad(at(a,e,.02),at(b,e,.02),at(b,o,.02),at(a,o,.02),'concrete',k)}
  m.surf(N,1,(u,v)=>at(u,(v*2-1)*W,.008),'granite',0x3d4042,{});for(let s=.03;s<1;s+=9/L)f.beam(at(s,-W+.1,.03),at(s,W-.1,.03),.3,.02,'granite',0x3a3e43);
  m.surf(N,1,(u,v)=>at(u,lin(-W,W,v),-.42),'metal',0x8d959b,{flip:true});for(const o of[-1,1]){m.surf(N,1,(u,v)=>{
    // Drop the raised edge flush with the walking surface through the opening.
    const z=at(u,o*W,0)[2],lip=o>0&&z>=-241.3&&z<=-233.8 ? .008 : .14;
    return at(u,o*W,lin(lip,-.42,v))
  },panel,0xa8afb5,{uv:(u,v)=>[u*L,v],pane:[2.75,3,.12,0]})}
  for(let i=1;i<100;i++){const s=i/100,y=(R0**2-(3.9)**2)**.5;void y;f.beam(at(s,-4.5,-.72),at(s,4.5,-.72),.18,.3,'metal',0x9aa2a8);if(i%2)f.bar(at(s,-4.5,-.72),at(s+.01,0,-2.9),.06,'steel',0xa4adb6,5),f.bar(at(s,4.5,-.72),at(s+.01,0,-2.9),.06,'steel',0xa4adb6,5)}m.tube(Array.from({length:61},(_,i)=>at(lin(.03,.97,i/60),0,-2.9)),.16,'steel',0xaab4be,7,120);
  // Pods. Rails stop where a pod opens off the deck, and pod rims stop where they meet it.
  const pods=PODS.map(p=>{let bi=0,bd=1e9;cv.at.forEach((q,i)=>{const d=Math.hypot(q.x-p[0],q.z-p[1]);if(d<bd){bd=d;bi=i}});const q=cv.at[bi],dl=Math.hypot(p[0]-q.x,p[1]-q.z);p=[q.x+(p[0]-q.x)/dl*6.3,q.z+(p[1]-q.z)/dl*6.3];const y=deckY(bi/N),poly:Pt[]=[];for(let k=0;k<32;k++){const a=k/32*Math.PI*2,u=Math.cos(a)*7.4,v=Math.sin(a)*4.9;poly.push([p[0]+q.tx*u-q.tz*v,p[1]+q.tz*u+q.tx*v])}const grade=(deckY((bi+1)/N)-deckY((bi-1)/N))*N/(2*L);
    const level=(x:number,z:number)=>y+grade*((x-q.x)*q.tx+(z-q.z)*q.tz);
    return{p,y,poly,q,level,grade}});
  const onDeck=(x:number,z:number,pad:number)=>cv.at.some(q=>Math.hypot(q.x-x,q.z-z)<W+pad);
  for(const P of pods){
    // Carry the local deck grade across the viewing bay. A level pod
    // would leave a step at each end of the opening on a ramp.
    const g=prism(P.poly,-.5,.015);
    const a=P.grade*P.q.tx,b=P.grade*P.q.tz;
    g.applyMatrix4(new T.Matrix4().set(1,0,0,0,a,1,b,P.level(0,0),0,0,1,0,0,0,0,1));
    m.add(g,'concrete',0x858b92);
    c.world.addSurface(P.poly,(x,z)=>P.level(x,z)+.015);
    for(let k=0;k<32;k++){const a=P.poly[k],b=P.poly[(k+1)%32];if(onDeck((a[0]+b[0])/2,(a[1]+b[1])/2,.1))continue;rail(a,b,P.level(...a),P.level(...b))}
    for(const s of[-1,1])m.bar([P.p[0]+P.q.tx*s*4,P.level(...P.p)+P.grade*s*4-.4,P.p[1]+P.q.tz*s*4],[P.q.x+P.q.tx*s*2,P.y+P.grade*s*2-3.2,P.q.z+P.q.tz*s*2],.2,'steel',0xaab4be,8)}
  function rail(a:Pt,b:Pt,ya:number,yb:number){f.quad([a[0],ya+.12,a[1]],[b[0],yb+.12,b[1]],[b[0],yb+1.05,b[1]],[a[0],ya+1.05,a[1]],veil,0xa9bcc2);f.bar([a[0],ya+1.18,a[1]],[b[0],yb+1.18,b[1]],.04,'steel',0xc3c9ce,6);f.beam([a[0],ya,a[1]],[a[0],ya+1.16,a[1]],.09,.05,'steel',0xb4bbc1);f.beam([a[0],ya+.1,a[1]],[b[0],yb+.1,b[1]],.1,.1,'metal',0x8a9298);c.world.addWall(a,b,Math.min(ya,yb)-.5,Math.max(ya,yb)+1.2,false)}
  for(const o of[-1,1])for(let i=0;i<N;i++){const a=at(i/N,o*(W-.14),0),b=at((i+1)/N,o*(W-.14),0),x=(a[0]+b[0])/2,z=(a[2]+b[2])/2;
    // Cut only the eastern rail, at the two sides of the spur.
    if(o>0&&a[2]>SPUR_N&&b[2]<SPUR_S){
      if(a[2]<=SPUR_S&&b[2]>=SPUR_N)continue;
      const edge=a[2]>SPUR_S?SPUR_S:SPUR_N,p=a[2]>SPUR_S?b:a;
      p[0]=lin(a[0],b[0],(edge-a[2])/(b[2]-a[2]));
      p[2]=edge
    }
    if(pods.some(P=>inPoly(x,z,P.poly)))continue;rail([a[0],a[2]],[b[0],b[2]],a[1],b[1])}
  c.world.addStrip(cv.at.map(p=>[p.x,p.z] as Pt),W*2,cv.at.map((_,i)=>deckY(i/N)));
  // Piers: raking steel legs on pale boat-shaped caps.
  for(const s of[.16,.385,.615,.84]){const p=fr(s),tx=p.rz,tz=-p.rx,cap:Pt[]=[];for(let k=0;k<24;k++){const a=k/24*Math.PI*2,u=Math.sign(Math.cos(a))*Math.pow(Math.abs(Math.cos(a)),.55)*9.5,v=Math.sign(Math.sin(a))*Math.pow(Math.abs(Math.sin(a)),.8)*2.3;cap.push([p.x+p.rx*u+tx*v,p.z+p.rz*u+tz*v])}m.prism(cap,-1.5,1.7,panel,0xc7c6bd,[2,4,.05,0]);
    for(const o of[-1,1])for(const e of[-1,1]){m.bar([p.x+p.rx*o*5.6,1.6,p.z+p.rz*o*5.6],[p.x+p.rx*o*3.6+tx*e*4.6,p.y-1.2,p.z+p.rz*o*3.6+tz*e*4.6],.26,'steel',0xb2bbc3,9);m.cyl(.7,.7,.25,'metal',0x8f969b,{x:p.x+p.rx*o*5.6,y:1.7,z:p.z+p.rz*o*5.6},12)}}
  // Night: white along the outer tubes, violet along the inner, lamps under the crown.
  for(let k=0;k<OUT;k++){const p:V3[]=[];for(let i=0;i<=120;i++){const s=lin(S0,S1,i/120);p.push(ring(s,ang(s,k,OUT,tOut),R0-.19))}f.tube(p,.045,bulb('helix'),k%3?0xd9dcf5:0x9a7fe0,4,150)}
  m.flush();f.flush({noMirror:true,cast:false})}
