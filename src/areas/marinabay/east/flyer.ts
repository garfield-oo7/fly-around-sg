import * as T from 'three';
import type {V3} from '../../../core/types';
import {bulb} from '../lamps';import {Model,building,curtain,panel,lin,G,type EastCtx} from './util';
// Singapore Flyer: a ladder-truss rim on cable spokes, 28 capsules outside the rim, two slim columns, a round terminal.
// The map's own slices of the wheel run from (737,-444) to (849,-531): bearing 52. From the west bank it is seen nearly edge on, as photos show.
const X=793,Z=-488,HUB=90,RIM=72,B=52*Math.PI/180,HW=3.1,COL=14.5;
export function buildFlyer(c:EastCtx){const m=new Model(c.root,'flyer'),f=new Model(c.root,'flyer-fine'),spin=new T.Group(),w=new Model(spin,'flyer-wheel'),W=0xe9ebec;
  // Wheel, modelled in its own plane: x along the plane, y up, z along the axle. The rim is a wide ladder: two deep rails, rungs, crossed ties.
  const P=(a:number,r:number,z:number):V3=>[Math.cos(a)*r,Math.sin(a)*r,z],n=84,TAU=Math.PI*2;
  const rail=(z:number,r0:number,r1:number,t:number)=>{const q=[[r0,-t],[r1,-t],[r1,t],[r0,t],[r0,-t]];w.surf(168,4,(u,v)=>{const k=Math.round(v*4);return P(u*TAU,q[k][0],z+q[k][1])},panel,W,{flat:true,uv:(u,v)=>[u*TAU*RIM,v*4],pane:[5.4,9,.14,0]})};
  rail(-HW,RIM-.75,RIM+.55,.24);rail(HW,RIM-.75,RIM+.55,.24);for(const z of[-HW*.42,HW*.42])w.add(new T.TorusGeometry(RIM-1.5,.15,5,168),'plaster',W,{z});
  for(let i=0;i<n;i++){const a=i/n*TAU,b=(i+1)/n*TAU,s=i%2?1:-1;w.bar(P(a,RIM,-HW),P(a,RIM,HW),i%3?.16:.3,'plaster',W,6);w.bar(P(a,RIM,-HW*s),P(b,RIM,HW*s),.11,'plaster',W,4);if(i%3===0)for(const e of[-1,1])w.bar(P(a,RIM-1.5,HW*.42*e),P(a,RIM-.3,HW*e),.12,'plaster',W,4)}
  // Cables in crossing pairs from the two hub flanges, with their turnbuckles near the rim.
  for(let i=0;i<112;i++){const a=(Math.floor(i/4)+.5)/28*TAU,e=i%4,z=e<2?1:-1,s=e%2?1:-1,p=P(a+s*.42,2,z*8),q=P(a+s*.028,RIM-.8,z*HW*.8);w.bar(p,q,.062,'metal',0x7d868b,3);const k=.9;w.bar([0,1,2].map(j=>lin(p[j],q[j],k)) as V3,[0,1,2].map(j=>lin(p[j],q[j],k+.014)) as V3,.16,'metal',0x596166,4)}
  w.add(new T.CylinderGeometry(1.35,1.35,COL*2,20).rotateX(Math.PI/2),'plaster',W);for(const z of[-8,8]){w.add(new T.CylinderGeometry(2.5,2.5,.7,28).rotateX(Math.PI/2),'plaster',0xc6cbce,{z});w.add(new T.CylinderGeometry(1.8,1.8,2.2,20).rotateX(Math.PI/2),'plaster',W,{z:z*.88})}
  // Cradles that hold the capsules clear of the rim.
  for(let i=0;i<28;i++){const a=i/28*TAU;for(const z of[-1.7,1.7])for(const s of[-1,1])w.bar(P(a+s*.028,RIM+.4,z*1.4),P(a+s*.006,RIM+2.0,z),.13,'plaster',W,5)}
  for(const z of[-HW-.27,HW+.27])w.add(new T.TorusGeometry(RIM-.62,.17,5,168),bulb('flyer'),0x1aa4ff,{z});for(let i=0;i<56;i++){const a=(i+.5)/56*TAU;w.bar(P(a,RIM-.8,-HW),P(a,RIM-.8,HW),.09,bulb('flyer'),0x5cc6ff,4)}
  const wheel=w.flush();spin.position.set(X,G+HUB,Z);spin.rotation.y=-(B-Math.PI/2);c.root.add(spin);void wheel;
  // Capsules stay level while the wheel turns: dark glass drums with pale hoops, lying along the axle.
  const g=new T.Group(),k=new Model(g,'capsule');
  // Angles run from the top. Glass from shoulder to knee in tall panes, a pale belly pan below with the air conditioning in it, a spine on top.
  {const R=2,L=6.4,body=(a0:number,a1:number,rad:number,mat:Parameters<Model['add']>[1],col:number,pane?:[number,number,number,number])=>{k.surf(4,14,(u,v)=>{const a=lin(a0,a1,v);return[Math.sin(a)*rad,Math.cos(a)*rad,(u-.5)*L]},mat,col,{uv:(u,v)=>[u*L,v*(a1-a0)*rad],pane:pane??[9,9,.2,0]})};
    body(.42,2.1,R,curtain,0x46585c,[1.06,1.9,.86,31]);body(-2.1,-.42,R,curtain,0x46585c,[1.06,1.9,.86,33]);body(2.06,TAU-2.06,R+.05,'plaster',0xd3d6d4);body(-.46,.46,R+.05,'plaster',0xdde0de);
    for(const z of[-1,1]){k.add(new T.SphereGeometry(R,20,6,0,TAU,0,Math.PI/2).scale(1,.34,1).rotateX(z*Math.PI/2),curtain,0x4a5d61,{z:z*L/2,pane:[.25,.5,.86,35]});for(let i=0;i<8;i++){const a=i/8*TAU+.39,q=(t:number):V3=>[Math.cos(a)*Math.cos(t)*R*1.01,Math.sin(a)*Math.cos(t)*R*1.01,z*(L/2+Math.sin(t)*R*.35)];k.bar(q(0),q(.6),.045,'plaster',0xd9dcda,4);k.bar(q(.6),q(1.2),.045,'plaster',0xd9dcda,4)}k.add(new T.CylinderGeometry(.62,.62,.12,14).rotateX(Math.PI/2),'plaster',0xc9cdcb,{z:z*(L/2+R*.33)})}
    for(let i=0;i<7;i++){const z=-L/2+i*L/6,w=i%6===0?.17:i===3?.11:.06;k.add(new T.TorusGeometry(R+.05,w,6,26),'plaster',0xe1e3e1,{z})}/* a white hoop of light at each end after dark (23 Nov 2026, 20:39) */for(const z of[-1,1])k.add(new T.TorusGeometry(R+.2,.05,5,26),bulb('flyer'),0xdcebf2,{z:z*L/2});for(const x of[-1,1])k.box(.1,.12,L,'plaster',0xc3c7c5,{x:x*(R+.02),y:-.15});k.box(1.5,.42,3.4,'plaster',0xb4b9b7,{y:-2.35});for(const z of[-1.1,1.1])k.box(.5,.3,.7,'metal',0x565c5e,{y:-2.6,z});k.flush()}
  const inst=(g.children as T.Mesh[]).map(q=>{const i=new T.InstancedMesh(q.geometry,q.material,28);i.castShadow=false;i.userData.noMirror=true;i.frustumCulled=false;i.name='flyer-'+q.name;c.root.add(i);return i});
  const M=new T.Matrix4(),Q=new T.Quaternion().setFromAxisAngle(new T.Vector3(0,1,0),spin.rotation.y),V=new T.Vector3(),S=new T.Vector3(1,1,1),dx=Math.cos(spin.rotation.y),dz=-Math.sin(spin.rotation.y);
  const place=(a0:number)=>{for(let i=0;i<28;i++){const a=a0+i/28*TAU,r=RIM+4;V.set(X+dx*Math.cos(a)*r,G+HUB+Math.sin(a)*r,Z+dz*Math.cos(a)*r);M.compose(V,Q,S);for(const q of inst)q.setMatrixAt(i,M)}for(const q of inst)q.instanceMatrix.needsUpdate=true};place(0);
  c.onUpdate((_d,t)=>{const a=t*TAU/1100;spin.rotation.z=a;place(a)});
  // Two columns with bearing heads, one each side of the wheel, each held by a fan of stays on its outer side.
  const ax=-dz,az=dx,A=(o:number,s:number,y:number):V3=>[X+ax*o+dx*s,G+y,Z+az*o+dz*s];for(const o of[-COL,COL]){const e=Math.sign(o),b=A(o,0,0);m.cyl(1.75,1.4,HUB-1,panel,W,{x:b[0],y:G,z:b[2],pane:[4,11,.34,0]},18);m.cyl(1.9,2.3,4.6,panel,W,{x:b[0],y:G+HUB-2.6,z:b[2],pane:[4,2.3,.34,0]},18);c.world.addPost(b[0],b[2],2,-5,G+100);
    for(const s of[-1,1])for(const[q,f]of[[42,1],[36,1.03],[22,1.12],[14,1.16]])m.bar(A(o+e*.6,s*1.3,HUB+.6),A(o+e*27*f,s*q,0),.1,'metal',0xc3c9cc,4)}
  // Terminal: three round storeys, white slab edges over dark glass, an open court in the middle.
  for(const[id,y0,y1]of[['r7227094',0,7],['r7227093',7,14],['r7227092',14,20]] as [string,number,number][]){const b=building(c,id);const inn=b.poly.map(p=>{const l=Math.hypot(p[0]-X,p[1]-Z);return[p[0]-(p[0]-X)/l*3.4,p[1]-(p[1]-Z)/l*3.4] as [number,number]});m.prism(inn,G+y0,G+y1-1.1,panel,0x2f383b,[2.4,3,.42,0],b.holes);m.prism(b.poly,G+y1-1.1,G+y1,panel,0xe9e8e3,[6,3,.35,0],b.holes);
    // Terrace rail and slim columns under each slab edge.
    for(let i=0;i<b.poly.length;i++){const p=b.poly[i],q=b.poly[(i+1)%b.poly.length];m.beam([p[0],G+y1+1,p[1]],[q[0],G+y1+1,q[1]],.09,.09,'metal',0xc8cccd);m.bar([p[0],G+y0,p[1]],[p[0],G+y1-1,p[1]],.22,'plaster',0xe4e3de,6)}
    for(let i=0;i<b.poly.length;i++){const p=b.poly[i],q=b.poly[(i+1)%b.poly.length],ox=(p[0]-X)/60,oz=(p[1]-Z)/52;m.beam([p[0]+ox,G+y1-.6,p[1]+oz],[q[0]+(q[0]-X)/60,G+y1-.6,q[1]+(q[1]-Z)/52],2.2,.5,'plaster',0xdcdcd6)}
    // Behind the glass each storey has two floors: mullions, a floor line, shops with their blinds, boards and lit ceilings, chairs of planting along the rail.
    let k=y0*3+1;const R=()=>{k=(k*137+29)%997;return k/997};for(let i=0;i<inn.length;i++){const p=inn[i],q=inn[(i+1)%inn.length],l=Math.hypot(q[0]-p[0],q[1]-p[1]);if(l<.5)continue;const n=Math.max(1,Math.round(l/2.6)),mx=(p[0]+q[0])/2-X,mz=(p[1]+q[1])/2-Z,ml=Math.hypot(mx,mz),ox=mx/ml,oz=mz/ml,H=y1-y0-1.1,at=(t:number,o:number,y:number):V3=>[lin(p[0],q[0],t)+ox*o,G+y0+y,lin(p[1],q[1],t)+oz*o];
      f.beam(at(0,.12,H*.5),at(1,.12,H*.5),.3,.5,'plaster',0xb9bab4);f.beam(at(0,.1,H*.5+2.5),at(1,.1,H*.5+2.5),.1,.12,'metal',0x8d9392);for(let j=0;j<n;j++){const a=j/n,b=(j+1)/n;f.beam(at(a,.12,0),at(a,.12,H),.09,.16,'metal',0xaab0ae);
        for(const y of[.1,H*.5+.35]){const r=R();if(r<.16)m.quad(at(a,.05,y),at(b,.05,y),at(b,.05,y+2.3),at(a,.05,y+2.3),'plaster',[0xb8b3a5,0x9aa09a,0xc4beb0][(r*61|0)%3]);else if(r<.34)m.quad(at(a,.05,y+1.7),at(b,.05,y+1.7),at(b,.05,y+2.4),at(a,.05,y+2.4),'plaster',[0x6b7f86,0x8c5a48,0x4d6456,0xb7a886][(r*97|0)%4]);else if(r<.5)m.quad(at(a,.05,y),at(b,.05,y),at(b,.05,y+.9),at(a,.05,y+.9),'plaster',0x6c5c4b)}
        if(y0&&R()<.62){const g=at((a+b)/2,2.5,0);f.add(new T.IcosahedronGeometry(1,1),'turf',[0x46602f,0x566f38,0x3c5530][j%3],{x:g[0],y:g[1]+.45,z:g[2],s:[1.1+R()*.7,.55+R()*.4,1+R()*.6],ry:R()*6})}}}
    if(!y0){c.world.addPoly(b.poly,-5,G+20);b.holes?.forEach(h=>c.world.addPoly(h,-5,G+20))}}
  const roof=building(c,'r7227092'),r=c.rand(12);for(let i=0;i<34;i++){const q=roof.poly[r()*roof.poly.length|0],t=.07+r()*.13,x=lin(q[0],X,t),z=lin(q[1],Z,t);for(let k=0;k<4;k++){const a=r()*6.3,d=r()*2.4,R=1+r()*1.3;m.add(new T.IcosahedronGeometry(1,1),'turf',[0x4a6531,0x3d5629,0x5c7238,0x52663a][r()*4|0],{x:x+Math.cos(a)*d,y:G+20+R*.35,z:z+Math.sin(a)*d,s:[R*1.3,R*(.6+r()*.5),R*1.2],ry:r()*6})}}
  {const A=roof.poly,n=A.length;for(let i=0;i<9;i++){const q=A[(i*n/9)|0],t=.26+r()*.1,x=lin(q[0],X,t),z=lin(q[1],Z,t),ry=Math.atan2(q[0]-X,q[1]-Z);m.box(4.6,2.1,2.6,'metal',[0xb7bab4,0xa3a8a4][i&1],{x,y:G+20,z,ry});for(const e of[-1.2,1.2])f.cyl(.75,.75,.3,'metal',0x3b4142,{x:x+Math.cos(ry)*e,y:G+22.1,z:z-Math.sin(ry)*e},14)}}
  m.flush();f.flush({noMirror:true,cast:false})}
