import * as T from 'three';
import type {Ctx,Pt,V3} from '../../../core/types';
import {along,clamp,dist,lerp,offsetLine} from '../../../core/geo';
import {floodMat,lit,skin} from './util';
/** Height at a distance along a line that has a height at each point. */
export const yAt=(line:Pt[],ys:number[],d:number)=>{for(let i=1;i<line.length;i++){const l=dist(line[i-1],line[i]);if(d<=l||i===line.length-1)return lerp(ys[i-1],ys[i],clamp(d/(l||1),0,1));d-=l}return ys[0]};
type Prof=[number,number][];
const level=(ys:number[]|number,i:number)=>typeof ys==='number'?ys:ys[i];
/** Sweep a smooth profile of [sideways, up] points along a line. Positive is right of travel. */
export function sweep(line:Pt[],ys:number[]|number,prof:Prof,closed=false){const L=prof.map(([o])=>offsetLine(line,o));return skin(line.map((_,i)=>prof.map(([,v],j)=>[L[j][i][0],level(ys,i)+v,L[j][i][1]] as V3)),closed)}
/** The same, with hard edges between the faces of the profile. */
export function sweepHard(line:Pt[],ys:number[]|number,prof:Prof){const p:number[]=[],L=prof.map(([o])=>offsetLine(line,o)),P=(i:number,j:number)=>[L[j][i][0],level(ys,i)+prof[j][1],L[j][i][1]];for(let i=1;i<line.length;i++)for(let j=1;j<prof.length;j++){const a=P(i-1,j-1),b=P(i-1,j),c=P(i,j),d=P(i,j-1);p.push(...a,...b,...c,...a,...c,...d)}const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(p,3));g.computeVertexNormals();return g}
/** Round profile for rails and cables. */
export const rod=(o:number,h:number,r:number,n=6):Prof=>Array.from({length:n},(_,i)=>{const a=i/n*6.283;return[o+Math.cos(a)*r,h+Math.sin(a)*r]});
/** Steps going down from a quay edge into the water, on the right of `line`. You can walk and sit on every one. */
export function steps(c:Ctx,line:Pt[],top:number,n:number,rise:number,tread:number){const prof:Prof=[[-.3,0]];for(let k=0;k<n;k++)prof.push([k*tread,-k*rise],[k*tread,-(k+1)*rise],[(k+1)*tread,-(k+1)*rise]);prof.push([n*tread,-n*rise-1.6]);
  c.batch.add(lit(sweepHard(line,top,prof),.1,.45,1),floodMat(),0x8f918e);
  for(let k=0;k<n;k++){const a=offsetLine(line,k*tread),b=offsetLine(line,(k+1)*tread),y=top-(k+1)*rise;c.batch.add(lit(sweepHard(b,y,[[-.05,.012],[.035,.012],[.035,-.07],[0,-.07]]),.1,.45,0),floodMat(),k>n-3?0x6d7064:0xa2a39e,{},{cast:false});for(let i=1;i<line.length;i++)c.world.addSurface([a[i-1],a[i],b[i],b[i-1]],y)}
  // Slant-cut granite bollards with a small lamp.
  for(const p of along(offsetLine(line,tread*2.5),3.2,1.6)){const y=top-3*rise,g=new T.CylinderGeometry(.2,.21,.62,14),q=g.attributes.position;for(let i=0;i<q.count;i++)if(q.getY(i)>0)q.setY(i,q.getY(i)+q.getX(i)*.35);g.computeVertexNormals();c.batch.add(lit(g,.12,.4,0),floodMat(),0xa7a69f,{x:p.x,y:y+.31,z:p.z,h:p.h});c.world.addPost(p.x,p.z,.22,y-.2,y+.7)}}
/** Collision for a railing. */
export function guard(c:Ctx,line:Pt[],ys:number[]|number,h=1.15){for(let i=1;i<line.length;i++)c.world.addWall(line[i-1],line[i],Math.min(level(ys,i-1),level(ys,i))-.3,Math.max(level(ys,i-1),level(ys,i))+h,false)}
/** Deck railing: flat posts, a handrail, five thin rails that bow outwards, and a bright strip under the handrail. Out is right of travel. */
export function barRail(c:Ctx,line:Pt[],ys:number[]|number,led=true,step=1.8){
  for(const[o,h,r]of[[0,1.16,.035],[.05,.93,.016],[.07,.75,.016],[.07,.57,.016],[.05,.39,.016],[.03,.21,.016]])c.batch.add(sweep(line,ys,rod(o,h,r),true),'steel',0xc2c7ca,{},{cast:h>1});
  for(const p of along(line,step)){const y=typeof ys==='number'?ys:yAt(line,ys,p.d);c.batch.box(.09,1.14,.025,'steel',0xaeb4b8,{x:p.x+Math.cos(p.h)*.03,y,z:p.z+Math.sin(p.h)*.03,h:p.h})}
  if(led)for(const[o,h,w,k]of[[-.012,1.09,.034,0xfff3e2],[.03,.76,.018,0x6e685d],[.03,.58,.018,0x565148],[.01,.40,.018,0x3c3933]] as const)c.batch.add(sweepHard(line,ys,[[o,h-w],[o,h]]),'emissive',k,{},{cast:false});guard(c,line,ys)}
/** Grow or shrink a polygon by moving its corners from the middle. */
export function grow(p:Pt[],d:number):Pt[]{const cx=p.reduce((s,q)=>s+q[0],0)/p.length,cz=p.reduce((s,q)=>s+q[1],0)/p.length;return p.map(([x,z])=>{const l=Math.hypot(x-cx,z-cz)||1;return[x+(x-cx)/l*d,z+(z-cz)/l*d]})}
export const circle=(x:number,z:number,r:number,n:number,rz=r):Pt[]=>Array.from({length:n},(_,i)=>[x+Math.cos(i/n*6.2832)*r,z+Math.sin(i/n*6.2832)*rz]);
/** Paved apron from an edge that stands at quay level down to the ground, which dips near the water. `q` is outer left, outer right,
    inner right, inner left. A height of null follows the ground. */
export function apron(c:Ctx,q:[Pt,Pt,Pt,Pt],ys:(number|null)[],col=0xa8a49b,level?:(c:Ctx,x:number,z:number)=>number){const n=10,h=ys.map((y,i)=>y??c.ground(...q[i])+.02),at=(u:number,v:number):V3=>{const x=lerp(lerp(q[0][0],q[1][0],u),lerp(q[3][0],q[2][0],u),v),z=lerp(lerp(q[0][1],q[1][1],u),lerp(q[3][1],q[2][1],u),v);return[x,level?level(c,x,z):Math.max(c.ground(x,z)+.02,lerp(lerp(h[0],h[1],u),lerp(h[3],h[2],u),v)),z]};
  const R=Array.from({length:n+1},(_,i)=>Array.from({length:n+1},(_,j)=>at(j/n,i/n)));const k=(p:V3):V3=>[p[0],c.ground(p[0],p[2])-.3,p[2]];/* the skirts are separate pieces, or their smoothed corners shade the flat top like a fold */for(const g of[R,R.map(r=>[k(r[0]),r[0]]),R.map(r=>[r[n],k(r[n])])])c.batch.add(lit(skin(g),.12,.5,1),floodMat(),col,{},{cast:false});
  for(let i=0;i<n;i++)for(let j=0;j<n;j++){const a=R[i][j],b=R[i][j+1],d=R[i+1][j+1],e=R[i+1][j],m=(a[1]+b[1]+d[1]+e[1])/4;c.world.addSurface([a,b,d,e].map(p=>[p[0],p[2]] as Pt),m)}}
