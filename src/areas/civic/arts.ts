import type {Ctx,Pt} from '../../core/types';
import {lerp} from '../../core/geo';
import {Frame,floodMat,glow,quads} from '../marinabay/west/util';import {wallFrame} from '../marinabay/west/classic';
import {hip,pediment,rect,shell,type Style} from './parts';
/* The low white buildings of the old government quarter: The Arts House (1827, a mansion, then Parliament until 1999), the old civil
   court beside it on the river, and the Cricket Club's clay roofs across the road. From photos of 2014 to 2023. */
const ART:Style={g:4.7,first:5.3,second:0,wall:0xbab6a9,base:0xc0bdb3,trim:0xcbcac2,leaf:0xc4c4bc,bay:3.5,f:.5,hue:.2,rail:true,ped:true,pil:1};
/** Quoins up the corners of a block. */
function quoins(F:Frame,P:Pt[],h:number,s:Style){const S=floodMat();for(const[x,z]of P)for(let i=0;i<h/.62;i++)F.box(i%2?.7:1.0,.54,i%2?1.0:.7,S,s.trim,{x,y:i*.62,z,f:s.f,hue:s.hue,k:3},false)}
export function artsHouse(c:Ctx){const g=2.4,th=37.38*Math.PI/180,F=new Frame(c,-547,g,-407,th),S=floodMat(),o={f:ART.f,hue:ART.hue,k:3};
  const P:Pt[]=[[-8.3,-28.6],[-9.6,-28.6],[-9.6,-13.9],[-14.1,-13.9],[-14.1,-5.9],[-17.7,-5.9],[-17.7,8.4],[-14.3,8.4],[-14.3,15.7],[-7.7,15.7],[-7.7,31],[-4.9,31],[-4.9,39.4],[7.6,39.4],[7.6,30.5],[14.3,30.5],[14.3,14.1],[20.6,14.1],[20.6,-8.4],[18.3,-8.4],[18.3,-15.6],[9.4,-15.6],[9.4,-27.2],[4.1,-27.2],[4.1,-34.3],[-8.3,-34.3]];
  const C=shell(c,F,P,ART,500,{each:(_,a,b)=>a[1]>39&&b[1]>39?{doors:true}:{}}),y=C+1.3;quoins(F,[[-4.9,39.4],[7.6,39.4],[14.3,30.5],[-7.7,31],[-17.7,8.4],[-17.7,-5.9],[20.6,14.1],[20.6,-8.4],[-8.3,-34.3],[4.1,-34.3]],C,ART);
  hip(F,-13.6,13.8,-14.8,15.2,y+.3,5.2);hip(F,-7,13.6,10,30,y,4);hip(F,-4.4,7.1,27,38.9,y+.1,3);hip(F,-17.1,20,-7.8,8,y,3.4);hip(F,-9,8.9,-27.9,-12,y,3.6);hip(F,-7.8,3.6,-33.8,-22,y,2.8);
  // Pediments on the river front and the street front, a louvred lantern over the hall.
  for(const[a,b]of[[[7.6,39.4],[-4.9,39.4]],[[-8.3,-34.3],[4.1,-34.3]],[[20.6,-8.4],[20.6,14.1]],[[-17.7,8.4],[-17.7,-5.9]]] as [Pt,Pt][]){const{F:W,L}=wallFrame(c,F.pt(...a),F.pt(...b),g);pediment(W,Math.min(L-1.6,9),C+2.55,2.3,ART,-.05,.4);W.box(Math.min(L-1.6,9),1.05,.3,S,ART.wall,{y:C+1.45,z:.08,...o})}
  F.box(3.4,2.6,3.4,S,ART.trim,{x:0,y:y+4.3,z:0,...o});for(let i=0;i<8;i++)for(const e of[-1,1]){F.box(2.3,.07,.1,'plaster',0x8d8d86,{x:0,y:y+4.7+i*.24,z:e*1.74},false);F.box(.1,.07,2.3,'plaster',0x8d8d86,{x:e*1.74,y:y+4.7+i*.24,z:0},false)}hip(F,-2.2,2.2,-2.3,2.3,y+6.9,1.7);
  // The carriage porch towards the river: square piers, a dark clay roof, steps.
  for(const x of[-3.4,1.35,6.1])for(const z of[41.2,45.6]){F.box(.62,3.3,.62,S,ART.trim,{x,z,...o});F.box(.86,.22,.86,S,ART.trim,{x,y:3.3,z,...o})}F.box(11.4,.5,6,S,ART.trim,{x:1.35,y:3.5,z:43.2,...o});hip(F,-4.8,7.5,39.8,46.8,4,1.9);F.box(12.4,.16,7,S,0x9c988d,{x:1.35,y:-.1,z:43.4,f:.2});
  c.world.addPoly(P.map(q=>F.pt(...q)),g-3,g+14);for(const[x,z]of[[1,50],[-14,36],[18,34],[-24,2],[26,2]]){const p=F.pt(x,z);glow(c,p[0],p[1],9,0xffe4bc,.55)}
  // The old civil court: a plainer pair of storeys under a long clay roof, verandah arches to the river.
  const D:Style={...ART,rail:false,ped:false,pil:2,wall:0xbfbbac,bay:3.4},G=new Frame(c,-567,g,-337,38.03*Math.PI/180),Q:Pt[]=[[-5,-23],[-5,-17],[-9.3,-17],[-9.3,25],[-2,25],[-2,19],[3.6,19],[3.6,3.4],[9.2,3.4],[9.2,-4.2],[3.4,-4.2],[3.4,-23]],K=shell(c,G,Q,D,640);
  hip(G,-8.7,3,-16.4,18.4,K+1.3,3.9);hip(G,-4.4,2.8,-22.4,-12,K+1.25,2.4);hip(G,-8.7,-2.6,14,24.4,K+1.25,2.2);hip(G,-3,8.6,-3.6,2.8,K+1.2,2.2);quoins(G,[[-9.3,25],[-2,25],[3.6,19],[9.2,3.4],[9.2,-4.2],[-5,-23],[3.4,-23]],K,D);c.world.addPoly(Q.map(q=>G.pt(...q)),g-3,g+13)}
/** The Cricket Club: verandahs on iron posts under tiers of clay roof, a gabled hall in the middle, the lower terraces facing the Padang. */
export function cricket(c:Ctx){const g=2.7,F=new Frame(c,-435,g,-436,28.39*Math.PI/180),S=floodMat(),s:Style={g:4.3,first:4.3,second:0,wall:0xaeaca3,base:0xa7a59c,trim:0xc6c5bd,leaf:0xc2c2ba,bay:3.6,f:.4,hue:.2,pil:3};
  const hall=rect(-15.2,15.8,-9.6,14.5),C=shell(c,F,hall,s,700),y=C+1.3;hip(F,-14.8,15.4,-9.2,14.1,y+1.2,5.6,[true,true]);for(const e of[-1,1]){const p=F.pt(e>0?15.8:-15.2,2.45),W=new Frame(c,p[0],g+y-.1,p[1],F.h+e*Math.PI/2);W.box(24.2,1.4,.3,S,s.wall,{z:.1,f:.4});pediment(W,24.4,1.3,5.9,s,-.05,.45)}
  const wing=(x0:number,x1:number,z0:number,z1:number,seed:number)=>{shell(c,F,rect(x0,x1,z0,z1),{...s,first:3.7},seed);hip(F,x0-.3,x1+.3,z0-.3,z1+.3,s.g+3.7+1.35,3.6)};wing(-38.4,-14.6,-17.3,.4,730);wing(15.4,38.4,-15.4,2,760);wing(-3,3.4,13,21,790);
  // Verandah roofs over the terraces, on slim posts with brackets, green blinds let down between some of them.
  for(const[x0,x1,z,d]of[[-38.4,-15,-17.3,-5.4],[-13,13,-9.6,-9],[15.8,38.4,-15.4,-5.4]] as [number,number,number,number][]){const n=Math.round((x1-x0)/3.5),e=z+d;F.add(quads([[[x0-.4,s.g+3.3,z],[x1+.4,s.g+3.3,z],[x1+.4,s.g+1.9,e],[x0-.4,s.g+1.9,e]]]),'tile',0x7a4632);F.box(x1-x0,.35,-d,S,s.trim,{x:(x0+x1)/2,y:s.g-.4,z:(z+e)/2,f:.3});for(let i=0;i<=n;i++){const x=lerp(x0,x1,i/n);F.box(.18,s.g+1.9,.18,'metal',0xb9b8b0,{x,z:e+.2});for(const q of[-1,1])F.bar([x,s.g+1.1,e+.2],[x+q*.8,s.g+1.85,e+.2],.04,'metal',0xb9b8b0,5);if(i<n){const w=(x1-x0)/n;for(const h of[.5,1.05])F.box(w,.06,.06,'metal',0xb9b8b0,{x:x+w/2,y:s.g+h,z:e+.2},false);if(i%3)F.box(w-.3,1.7,.06,'fabric',0x2f4a3c,{x:x+w/2,y:1.9,z:e+.25})}}}
  c.world.addPoly(rect(-38.4,38.4,-17.3,2).map(q=>F.pt(...q)),g-3,g+13);c.world.addPoly(hall.map(q=>F.pt(...q)),g-3,g+13)}
