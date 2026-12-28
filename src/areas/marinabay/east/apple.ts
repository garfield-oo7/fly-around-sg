import type {Pt,V3} from '../../../core/types';
import {Model,curve,curtain,panel,lin,G,type EastCtx} from './util';
import {offsetLine,along,lineLength} from '../../../core/geo';
import * as T from 'three';
// Apple Marina Bay Sands: a glass dome a little over half a sphere, on a black drum in the water. White baffles inside, ten
// mullions, an open oculus, a clear band of glass at floor level with trees and tables behind it.
export const APPLE:Pt=[175,184.7];
const clear=new T.MeshStandardMaterial({color:0x9fb2ba,roughness:.04,metalness:.6,transparent:true,opacity:.24,side:T.DoubleSide,depthWrite:false,envMapIntensity:1.6});clear.name='clearglass';
export function buildApple(c:EastCtx){const m=new Model(c.root,'apple'),f=new Model(c.root,'apple-fine'),[x,z]=APPLE,F=G+1.6,R=15.2,yc=F+2.2,rAt=(y:number)=>Math.sqrt(Math.max(0,R*R-(y-yc)*(y-yc)));
  // Drum curving in to the water.
  m.surf(64,10,(u,v)=>{const a=u*Math.PI*2,y=lin(-1.2,F-.2,v),r=lin(12.4,rAt(F)+.1,Math.pow(v,.55));return[x+Math.cos(a)*r,y,z+Math.sin(a)*r]},curtain,0x0e171d,{uv:(u,v)=>[u*90,v*5],pane:[9,1.7,0,4]});
  m.add(new T.TorusGeometry(rAt(F)+.12,.16,6,72).rotateX(Math.PI/2),'metal',0x1a2024,{x,y:F-.1,z});m.cyl(rAt(F)-.1,rAt(F)-.1,.1,'granite',0xb9b2a6,{x,y:F-.08,z},48);
  const top=yc+R*.985;
  const g=(y0:number,y1:number,n:number)=>{const s=new T.SphereGeometry(R,60,n,0,Math.PI*2,Math.acos((y1-yc)/R),Math.acos((y0-yc)/R)-Math.acos((y1-yc)/R));f.add(s,clear,0xffffff,{x,y:yc,z})};g(F,top,16);
  // Baffles: flat white rings, closer together and narrower towards the crown.
  const n=13,A0=.17,A1=1.38;for(let i=0;i<n;i++){const a=lin(A0,A1,i/(n-1)),st=(A1-A0)/(n-1);if(a>.18)m.surf(72,2,(u,v)=>{const q=u*Math.PI*2,b=a-st*.38*v,k=Math.cos(b)*R*.978;return[x+Math.cos(q)*k,yc+Math.sin(b)*R*.978,z+Math.sin(q)*k]},panel,0xdfe4e8,{uv:(u,v)=>[u*600,v+.5],pane:[60,9,1.1,0]});const y=yc+Math.sin(a)*R*.985;const r=Math.cos(a)*R*.975,w=lin(1.1,.6,i/n);if(a<.18)continue;m.surf(72,1,(u,v)=>{const q=u*Math.PI*2,k=r-v*w;return[x+Math.cos(q)*k,y+.26*v,z+Math.sin(q)*k]},panel,0xb9bfc4,{uv:(u,v)=>[u*r*6.283,v],pane:[60,9,.10,0]});}
  m.add(new T.TorusGeometry(2.3,.13,6,40).rotateX(Math.PI/2),'metal',0x23292d,{x,y:yc+Math.sqrt(R*R-5.3),z});
  for(let i=0;i<10;i++){const a=i/10*Math.PI*2,p:V3[]=[];for(let k=0;k<=14;k++){const y=lin(F,top-.15,Math.sin(k/14*Math.PI/2)),r=rAt(y)+.05;p.push([x+Math.cos(a)*r,y,z+Math.sin(a)*r])}for(let k=1;k<p.length;k++)m.beam(p[k-1],p[k],.13,.22,'metal',0x1f2529)}
  // Inside: oak tables, round-headed trees, a core. Glows at night.
  m.cyl(3.2,3.2,.3,'emissive',0x8f8576,{x,y:F+.02,z},30);m.surf(48,1,(u,v)=>{const a=u*Math.PI*2;return[x+Math.cos(a)*9.4,F+v*4.6,z+Math.sin(a)*9.4]},panel,0xcfc6b8,{uv:(u,v)=>[u*59,v*4.6],pane:[2.4,4.6,.75,0]});
  for(let i=0;i<10;i++){const a=(i+.5)/10*Math.PI*2,r=11.6,tx=x+Math.cos(a)*r,tz=z+Math.sin(a)*r;f.cyl(.09,.07,2.2,'timber',0x5a4a3a,{x:tx,y:F,z:tz},7);f.cyl(.55,.6,.5,'plaster',0xe6e4de,{x:tx,y:F,z:tz},14);f.add(new T.IcosahedronGeometry(1.15,2),'plaster',0x3c5a2a,{x:tx,y:F+3.1,z:tz});const b=a+.31;f.box(2.6,.09,1.1,'timber',0xc39a68,{x:x+Math.cos(b)*r,y:F+.82,z:z+Math.sin(b)*r,ry:-b+Math.PI/2});f.box(2.2,.8,.12,'timber',0xb88f5e,{x:x+Math.cos(b)*r,y:F,z:z+Math.sin(b)*r,ry:-b+Math.PI/2})}
  const ring:Pt[]=[];for(let i=0;i<24;i++)ring.push([x+Math.cos(i/24*6.283)*(R+.3),z+Math.sin(i/24*6.283)*(R+.3)]);c.world.addPoly(ring,-5,G+17);
  // Footbridge from the promenade, curling round the south side.
  const pts=curve([[186.6,221.3],[180.5,217],[173.5,212.2],[166.6,207.3],[163.6,203.8],[163.1,199.8]],18).at.map(p=>[p.x,p.z] as Pt),ys=pts.map((_,i)=>lin(c.ground(...pts[0])+.04,F+.02,Math.min(1,i/11)));
  footway(c,m,f,pts,ys,3);
  m.flush();f.flush({noMirror:true})}
/** Boarded footbridge with leaning steel blades, cables and a strip of light under the handrail. */
export function footway(c:EastCtx,m:Model,f:Model,line:Pt[],ys:number[],w:number,o:{deck?:number;ends?:boolean}={}){const D:number[]=[0];for(let i=1;i<line.length;i++)D.push(D[i-1]+Math.hypot(line[i][0]-line[i-1][0],line[i][1]-line[i-1][1]));const Y=(d:number)=>{let i=1;while(i<D.length-1&&D[i]<d)i++;return lin(ys[i-1],ys[i],(d-D[i-1])/(D[i]-D[i-1]||1))};
  const A=offsetLine(line,-w/2),B=offsetLine(line,w/2);for(let i=1;i<line.length;i++){const s=(p:Pt,y:number):V3=>[p[0],y,p[1]];m.quad(s(A[i-1],ys[i-1]+.02),s(B[i-1],ys[i-1]+.02),s(B[i],ys[i]+.02),s(A[i],ys[i]+.02),panel,o.deck??0x5c4a3e,[w*.62,.15,0,0],[0,D[i-1]]);m.beam(s(line[i-1],ys[i-1]-.32),s(line[i],ys[i]-.32),w*.86,.6,'metal',0x4a5054)}
  c.world.addStrip(line,w,ys);for(const[S,sg]of[[A,-1],[B,1]] as [Pt[],number][]){for(const p of along(S,1.5,.3)){const y=Y(p.d*D[D.length-1]/lineLength(S)),nx=Math.cos(p.h)*sg,nz=Math.sin(p.h)*sg;f.beam([p.x,y-.35,p.z],[p.x+nx*.12,y+.55,p.z+nz*.12],.07,.16,'metal',0xb3b8ba);f.beam([p.x+nx*.12,y+.55,p.z+nz*.12],[p.x-nx*.1,y+1.12,p.z-nz*.1],.07,.12,'metal',0xb3b8ba)}
    for(let i=1;i<S.length;i++){const a=S[i-1],b=S[i];c.world.addWall(a,b,Math.min(ys[i-1],ys[i])-.6,Math.max(ys[i-1],ys[i])+1.1,false);for(const[h,r,mt,col]of[[1.13,.035,'steel',0xc4c9cc],[.85,.012,'metal',0xaeb4b7],[.6,.012,'metal',0xaeb4b7],[.35,.012,'metal',0xaeb4b7]] as [number,number,any,number][])f.bar([a[0],ys[i-1]+h,a[1]],[b[0],ys[i]+h,b[1]],r,mt,col,5);f.beam([a[0],ys[i-1]+1.07,a[1]],[b[0],ys[i]+1.07,b[1]],.03,.03,'emissive',0xd8c39a)}}}
