import * as T from 'three';
import {spot} from '../lamps';
import type {Ctx,Pt,V3} from '../../../core/types';
import {along,inPoly,mulberry,offsetLine} from '../../../core/geo';import {prism} from '../../../core/batch';
import {floodMat,glow,lit,quads} from './util';import {apron,barRail,circle,grow,steps,sweepHard} from './line';import {cub,merlion} from './merlion';
/** The park is one level terrace, half a metre above the ground of the survey, which dips towards the water. `BACK` is its landward edge: short ramps lead down from there. */
export const FLOOR=2.56;const BACK:Pt[]=[[-181,-215],[-189,-208.5],[-203,-203],[-204,-184],[-197,-170],[-176,-164.5],[-165.5,-165.5],[-156.6,-168.9]];
const PARK:Pt[]=[...BACK,[-151.8,-178.6],[-160.5,-185.5],[-161.1,-192.7],[-162.2,-201.3],[-163.9,-217.3],[-155.4,-219.8],[-155.2,-221.4],[-177,-221.8]];
export const parkY=(c:Ctx,x:number,z:number)=>inPoly(x,z,PARK)?FLOOR:c.ground(x,z)+.02;
/** Merlion Park: the statue on its granite drum, the steps, the photo deck over the water, the cub in its hedge. */
export function park(c:Ctx){const B=c.batch,F=floodMat(),g=2.5,cx=-161.2,cz=-197,R=4.2,top=3.65;
  // Round-ended drum of rough dark granite, black and green where the water reaches.
  const ring=(r:number,back:number):Pt[]=>{const p:Pt[]=[];for(let i=0;i<=22;i++){const a=-Math.PI/2+i/22*Math.PI;p.push([cx+Math.cos(a)*r,cz+Math.sin(a)*r])}p.push([back,cz+r],[back,cz-r]);return p};
  const drum=ring(R,-171.6);B.add(lit(prism(drum,-2.5,top-.22),.16,.3,1),F,0x5a5853);
  // Lime that has run down from under the coping, year after year.
  {const r=mulberry(21),q:V3[][]=[];for(let i=0;i<34;i++){const a=-Math.PI/2+r()*Math.PI,w=.02+.09*r()*r(),l=.25+1.5*r()*r(),R2=R+.012,at=(o:number,y:number,k:number):V3=>[cx+Math.cos(a+o*k/R)*R2,y,cz+Math.sin(a+o*k/R)*R2],y=top-.23;let p=1;for(let j=0;j<5;j++){const n=j===4?.15:p*(.72+.5*r());q.push([at(-w,y-l*j/5,p),at(-w,y-l*(j+1)/5,n),at(w,y-l*(j+1)/5,n),at(w,y-l*j/5,p)]);p=n}}B.add(lit(quads(q),.2,.4),F,0x9c988c,{},{cast:false})}B.add(lit(prism(ring(R+.12,-171.72),top-.22,top),.16,.3,0),F,0x86827a);B.add(lit(prism(ring(R+.03,-171.6),-.6,.42),0,0,0),F,0x33352c);
  c.world.addPoly(drum,-3,top+10);merlion(c,-165,top,cz,Math.PI/2,1,0);
  // Planters with red-tipped shrubs hide the back of the plinth.
  for(const[x,z,l,h]of[[-171,-203.2,5.6,Math.PI/2],[-171,-190.8,5.6,Math.PI/2],[-174,-197,10.6,0]]){B.add(lit(new T.BoxGeometry(1.7,.95,l),.1,.4,0),F,0x9b9890,{x,y:g+.475,z,h});const o=l/2,d:Pt=[Math.sin(h),-Math.cos(h)],n=Math.round(l*1.6);for(let i=0;i<n;i++){const t=(i+.5)/n*2-1;c.kit.veg.add('shrub',x+d[0]*o*t,z+d[1]*o*t,{h:1.1,y:g+.9,solid:false})}
    const q=(a:number,b:number):Pt=>[x+d[0]*o*a-d[1]*.85*b,z+d[1]*o*a+d[0]*.85*b];c.world.addPoly([q(-1,1),q(1,1),q(1,-1),q(-1,-1)],g-1,g+1.6)}
  // Terraced steps to the water on both sides.
  steps(c,[[-156.6,-168.9],[-151.8,-178.6],[-160.5,-185.5],[-161.1,-192.7]],g+.02,6,.375,.68);steps(c,[[-162.2,-201.3],[-163.9,-217.3],[-155.4,-219.8]],g+.02,6,.375,.68);
  // Photo deck: a thin slab on round columns, standing clear of the quay.
  const deck:Pt[]=[[-155,-221.4],[-138.1,-204.6],[-128.1,-214.4],[-147.3,-232.6],[-177,-221.8]];B.add(lit(prism(deck,g-.42,g+.035),.16,.6,1),F,0xa5a39b);B.add(lit(prism(grow(deck,-.35),g-.75,g-.42)),F,0x7d7c75);c.world.addSurface(deck,g+.035);
  for(const p of along([deck[1],deck[2],deck[3],deck[4]],5.2,2)){const x=p.x+Math.cos(p.h)*.75,z=p.z+Math.sin(p.h)*.75;if(c.world.terrain(x+Math.cos(p.h),z+Math.sin(p.h))!==null)continue;B.cyl(.34,.34,4.7,'concrete',0x908d84,{x:x-Math.cos(p.h)*1.15,y:-2.8,z:z-Math.sin(p.h)*1.15},14)}
  // The terrace itself, and the ramps down to the paths round it.
  B.add(lit(prism(PARK,1.2,FLOOR),.12,.5,1),F,0xa8a49b,{},{cast:false});c.world.addSurface(PARK,FLOOR);
  {const m=offsetLine(BACK,-.5),o=offsetLine(BACK,(inPoly(m[4][0],m[4][1],PARK)?1:-1)*7);for(let i=1;i<BACK.length-1;i++)apron(c,[BACK[i-1],BACK[i],o[i],o[i-1]],[FLOOR,FLOOR,null,null])}
  barRail(c,[[-172.5,-223.3],[-147.4,-232.2],[-128.5,-214.4],[-138.1,-205],[-152.8,-219.3]],g+.035);
  // The deck is the brightest place in the park after dark.
  for(const[x,z]of[[-134,-213],[-141,-219],[-147,-225],[-155,-226],[-163,-224],[-171,-222.5]])glow(c,x,z,8,0xfff6e8,.95);
  // The cub looks inland, in a clipped hedge ring.
  {const x=-189,z=-199;B.add(lit(new T.CylinderGeometry(2.5,2.5,.45,28),.1,.4,0),F,0x8f8d86,{x,y:g+.225,z});cub(c,x+.2,g+.45,z,-Math.PI/2);for(const p of circle(x,z,2.1,22))c.kit.veg.add('shrub',p[0],p[1],{h:.6,y:g+.4,solid:false});c.world.addPoly(circle(x,z,2.5,14),g-1,g+2.5)}
  // Granite wall with bougainvillea between the park and the road.
  {const w:Pt[]=[[-211.5,-186],[-207,-205]];B.add(lit(sweepHard(w,g,[[-.3,-.3],[-.3,1.35],[.3,1.35],[.3,-.3]]),.1,.4,1),F,0xa3a8ab);c.world.addPoly([[-211.8,-186],[-207.3,-205],[-206.7,-205],[-211.2,-186]],g-1,g+1.5);for(const p of along(w,.9))c.kit.veg.add('bougainvillea',p.x-.7,p.z,{h:1.5,y:g+.9,solid:false})}
  // Shade trees in square pits, lit yellow from below.
  for(const[x,z]of[[-185,-172],[-193,-175],[-201,-181],[-184,-187],[-198,-191],[-197,-206],[-182,-208],[-166,-174],[-172.5,-168],[-166.5,-160]] as Pt[]){c.kit.veg.add('angsana',x,z,{h:9,variant:0});pit(c,x,z,parkY(c,x,z)-.01)}}
/** Tree pit: iron grate and a ring of warm uplight. */
export function pit(c:Ctx,x:number,z:number,g:number){c.batch.box(1.6,.03,1.6,'metal',0x3a3733,{x,y:g+.005,z});c.batch.add(new T.RingGeometry(.35,.5,12).rotateX(-Math.PI/2),'emissive',0xffb540,{x,y:g+.05,z},{cast:false,receive:false});spot(c,x,z,4.8,.9)}
