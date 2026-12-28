import * as T from 'three';
import type {Pt,V3} from '../../../core/types';
import {Model,curtain,panel,lin,cl,G,lamp,type EastCtx} from './util';import {spot} from '../lamps';
// ArtScience Museum: ten fingers round a bowl, tallest to the north-north-east, lowest to the south-west facing the skyline.
// Each is a slice of a sphere cut flat at the tip by a black skylight, smooth below, concave above, with flat steel sides.
export const ART:Pt=[353,-121];
const TIP=[63,48,39,35,33,31.5,31.5,32,32.5,33],R=[34,43,48,49,51,46,39,36,36,37];
export function buildArtScience(c:EastCtx){const m=new Model(c.root,'artscience'),skin=new Model(c.root,'artscience-skin')/* lit undersides cast nothing, or a low sun draws rings on them; the sides and tops throw the shadow */,f=new Model(c.root,'artscience-fine'),[cx,cz]=ART,Y=G+7.2;
  for(let k=0;k<10;k++){const a=(18+k*36)*Math.PI/180,H=TIP[k],rt=R[k],d:Pt=[Math.sin(a),-Math.cos(a)],s:Pt=[Math.cos(a),Math.sin(a)],tall=cl((H-31)/28);
    // Underside runs out flat from the bowl, then sweeps up. Tall petals curl back over the bowl.
    const th=lin(1.0,1.98,tall),nrm=1-Math.cos(th),low=(t:number):[number,number]=>{const q=t*th;return[lin(3,rt+tall*3,Math.sin(q)/(th>Math.PI/2?1:Math.sin(th))),(H-7.2-5.2*(1-tall))*(1-Math.cos(q))/nrm]};
    const hw=(t:number)=>{const base=Math.tan(Math.PI/10)*low(t)[0];const w=Math.min(base*1.0,lin(2,12.6,cl(t*2.1)));return t<.62?w:lin(w,lin(8.4,6.6,tall),Math.pow((t-.62)/.38,1.4))};
    const thick=(t:number)=>lin(3.4,lin(8.6,5.4,tall),Math.sin(Math.min(1,t*1.15)*Math.PI/2))+7.5*tall*Math.pow(Math.sin(Math.PI*Math.min(1,t*1.02)),1.2);
    // Inward normal of the profile gives the upper surface.
    const up=(t:number):[number,number]=>{const e=.01,A=low(Math.max(0,t-e)),B=low(Math.min(1,t+e)),l=Math.hypot(B[0]-A[0],B[1]-A[1]),n:[number,number]=[-(B[1]-A[1])/l,(B[0]-A[0])/l],p=low(t),w=thick(t);const k=Math.pow(t,3)*(1-tall)*.9,q=[lin(n[0]*w,-2.4,k),lin(n[1]*w,5.6,k)];return[p[0]+q[0],p[1]+q[1]]};
    const P=(r:number,y:number,o:number):V3=>[cx+d[0]*r+s[0]*o,Y+y,cz+d[1]*r+s[1]*o];
    const len=(H+rt)*.95,bow=(t:number)=>.16*hw(t)*Math.min(1,t*2);
    skin.surf(10,26,(u,v)=>{const[r,y]=low(v),o=(u-.5)*2,b=bow(v)*(1-o*o),e=.01,A=low(Math.max(0,v-e)),B=low(Math.min(1,v+e)),l=Math.hypot(B[0]-A[0],B[1]-A[1]);return P(r+(B[1]-A[1])/l*b,y-(B[0]-A[0])/l*b,o*hw(v))},panel,0xf2f0eb,{uv:(u,v)=>[(u-.5)*2*hw(v),v*len],pane:[40,40,.42,0],/* Two floodlights at the foot of each petal, never quite level: a hot spot where each beam lands, fading to the tip, the edges and the underside of the bowl. */glow:(u,v)=>{const q=(a:number,b:number,w:number,d:number)=>Math.exp(-(((u-a)/w)**2)-(((v-b)/(v<b?d*.62:d))**2)),j=(k*.618)%1;return .05+.06*cl((v-.12)/.3)+.25*q(.30+.06*j,.40+.08*j,.27,.30)+.21*q(.72-.05*j,.49-.09*j,.25,.33)}});
    m.surf(8,22,(u,v)=>{const[r,y]=up(v),o=(u-.5)*2,dip=1.5*(1-o*o)*Math.min(1,v*1.5)*cl((1-v)/.16);return P(r+(v>.5?dip*.5:0),y-dip,o*hw(v)*.97)},panel,0xe9e8e3,{uv:(u,v)=>[(u-.5)*2*hw(v),v*len],pane:[3.6,3.6,.05,0]});
    for(const o of[-1,1])m.surf(3,26,(u,v)=>{const A=low(v),B=up(v);return P(lin(A[0],B[0],u),lin(A[1],B[1],u),o*hw(v)*lin(1,.97,u))},panel,0xccd2d6,{uv:(u,v)=>[u*thick(v),v*len],pane:[2.6,3.2,.03,0],glow:(_u,v)=>lin(.06,.01,v)});
    // Skylight, set back in a white frame.
    const A=low(1),B=up(1),W=hw(1),tn=[-(B[1]-A[1]),B[0]-A[0]],tl=Math.hypot(tn[0],tn[1]),bk=(q:number)=>[tn[0]/tl*q*-1,tn[1]/tl*q*-1],q0=bk(-.5);const cor=(u:number,v:number,i=0):V3=>P(lin(A[0],B[0],v)+q0[0]*i,lin(A[1],B[1],v)+q0[1]*i,(u*2-1)*W);
    m.quad(cor(.05,.1,1),cor(.95,.1,1),cor(.95,.9,1),cor(.05,.9,1),panel,0x15191d,[2.8,40,.05,0]);
    for(const[p,q]of[[[0,0],[1,0]],[[1,0],[1,1]],[[1,1],[0,1]],[[0,1],[0,0]]])m.beam(cor(p[0]*.97+.015,p[1]*.94+.03),cor(q[0]*.97+.015,q[1]*.94+.03),.5,.65,panel,0xf5f8f9,[9,9,.4,0]);
    // Raking blue-black legs under the bowl.
    const rr=13.5+(k%2)*2.6,yb=low(.27),pb:V3=[cx+d[0]*rr,G-.3,cz+d[1]*rr],pt:V3=[cx+d[0]*(yb[0]+1.5)+s[0]*2.2,Y+yb[1]+.6,cz+d[1]*(yb[0]+1.5)+s[1]*2.2];m.beam(pb,pt,1.05,1.7,'plaster',0x1b2433);c.world.addPost(pb[0],pb[2],1,0,G+7)}
  // The floodlights stand round the pond, and what misses the petals lies on the kerb, the paving and the palms; the lit skin throws a fainter cream wash much farther.
  for(let k=0;k<10;k++){const a=(18+k*36)*Math.PI/180,p=(r:number,b=0):Pt=>[cx+Math.sin(a+b)*r,cz-Math.cos(a+b)*r];for(const b of[-.14,.14]){const q=p(33,b);lamp(c,q[0],q[1],7,0xffdcae,.85);const o=p(40,b);lamp(c,o[0],o[1],11,0xffd6a6,.42)}for(const[R,k]of[[48,.38],[61,.30]]){const w=p(R,R%2*.3);lamp(c,w[0],w[1],22,0xffd9b0,k)}}
  for(const t of c.data.trees){const d=Math.hypot(t.x-cx,t.z-cz);if(d>18&&d<75)spot(c,t.x,t.z,3.6,1.1)}
  // Bowl floor, oculus ring, white lattice of crossed legs, glass lobby below.
  m.surf(40,5,(u,v)=>{const a=u*Math.PI*2,r=lin(1,8.5,v);return[cx+Math.cos(a)*r,Y-.55+.5*v*v,cz+Math.sin(a)*r]},panel,0xe6e3da,{uv:(u,v)=>[u*30,v*9],pane:[30,30,.9,0]});
  for(let i=0;i<14;i++){const a=i/14*Math.PI*2,b=(i+1.6)/14*Math.PI*2,g=(i-1.6)/14*Math.PI*2,r=8.8;for(const e of[b,g])m.bar([cx+Math.cos(a)*r,G,cz+Math.sin(a)*r],[cx+Math.cos(e)*7,Y+.3,cz+Math.sin(e)*7],.36,'plaster',0xf0f1ef,7)}
  m.cyl(4.9,4.9,5.6,curtain,0x39474d,{x:cx,y:G,z:cz,pane:[1,1,.9,3]},30);const core:Pt[]=[];for(let i=0;i<14;i++)core.push([cx+Math.cos(i/14*6.283)*9.2,cz+Math.sin(i/14*6.283)*9.2]);c.world.addPoly(core,-5,G+9);
  // Stair tower on the bay side.
  {const x=cx-3,z=cz-20;for(let i=0;i<9;i++){f.box(3.4,.22,3.4,'plaster',0xdfddd6,{x,y:G+i*1.35,z,ry:i*.7});if(i<8)f.beam([x+Math.cos(i*.7)*1.6,G+i*1.35+.2,z+Math.sin(i*.7)*1.6],[x+Math.cos(i*.7+2.2)*1.6,G+(i+1)*1.35+.2,z+Math.sin(i*.7+2.2)*1.6],.9,.18,'plaster',0xdfddd6)}m.cyl(.45,.45,12,'plaster',0xe4e2dc,{x,y:G,z},10);c.world.addPost(x,z,2)}
  // Lily pond: the map's ring of fountains, with a kerb, pads and flowers.
  const r=c.rand(77),pads=new Map<number,Pt[]>();void pads;for(const id of['w827855855','w827855909','w687668442']){const a=c.data.areas.find(a=>a.id===id);if(!a)continue;const s=new T.Shape(a.poly.map(p=>new T.Vector2(p[0],-p[1])));m.add(new T.ShapeGeometry(s).rotateX(-Math.PI/2),curtain,0x1d2f2c,{y:G+.28,pane:[400,400,0,.5]});
    for(let i=0;i<a.poly.length;i++){const p=a.poly[i],q=a.poly[(i+1)%a.poly.length];f.beam([p[0],G+.2,p[1]],[q[0],G+.2,q[1]],.45,.5,'granite',0x8d8a83)}c.world.addPoly(a.poly,G-3,G+.6,false);
    const b=a.poly.reduce((s,p)=>[Math.min(s[0],p[0]),Math.min(s[1],p[1]),Math.max(s[2],p[0]),Math.max(s[3],p[1])],[1e9,1e9,-1e9,-1e9]);for(let i=0;i<900;i++){const x=lin(b[0],b[2],r()),z=lin(b[1],b[3],r()),e=.6;if(![[-e,0],[e,0],[0,e],[0,-e]].every(o=>inPoly(x+o[0],z+o[1],a.poly)))continue;const q=.25+r()*.55;f.add(new T.CircleGeometry(q,9,.3,5.9).rotateX(-Math.PI/2),'plaster',[0x4d6b2c,0x5c7a35,0x6f7f3c,0x57462f][r()*4|0],{x,y:G+.31+r()*.02,z,ry:r()*6});if(r()<.14){for(let w=0;w<7;w++){const a=w/7*6.283;f.add(new T.SphereGeometry(.1,6,5),'plaster',q>.5?0xe3a3c2:0xf3ecdc,{x:x+.1+Math.cos(a)*.09,y:G+.6,z:z+Math.sin(a)*.09,ry:-a,rz:-.6,s:[.45,1.35,.8]})}f.bar([x+.1,G+.3,z],[x+.1,G+.5,z],.015,'plaster',0x55703a,4)}}}
  // Slanted blue glass entrance wedge.
  {const a:V3=[366,G,-148],b:V3=[386,G,-141],d:V3=[368,G,-134],e:V3=[380,G,-129],h=7.5,t:V3=[384,G+h,-146],u:V3=[367,G+3.2,-151];m.quad(a,b,t,u,curtain,0x39607c,[1.6,1.6,.86,8]);m.quad(b,e,[381,G+5,-131],t,curtain,0x39607c,[1.6,1.6,.86,9]);m.quad(e,d,[368,G+3,-135],[381,G+5,-131],curtain,0x39607c,[1.6,1.6,.86,9]);m.quad(u,t,[381,G+5,-131],[368,G+3,-135],curtain,0x39607c,[1.6,1.6,.86,9]);m.quad(d,a,u,[368,G+3,-135],curtain,0x39607c,[1.6,1.6,.86,9]);c.world.addPoly([[366,-148],[386,-141],[380,-129],[368,-134]],-5,G+7)}
  m.flush();skin.flush({cast:false});f.flush({noMirror:true,cast:false})}
import {inPoly} from '../../../core/geo';
