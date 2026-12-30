import type {Walk} from './walkspace';
import type {TrailSpan} from '../island/trees';
import type {Ground} from '../core/ground';import {sheet2d} from '../core/ground';import type {Pt,RegionData} from '../core/types';import {along,hash,inPoly,segDist} from '../core/geo';
/* What the ground of a tile is made of, one letter a metre, read back from the same paint the ground shader uses. Worker side of
   planting.ts: it decides nothing about plants except where clipped hedges run along footpaths. */
export const SOIL={paving:0,grass:1,asphalt:2,path:3,water:4,sand:5,built:6,/** Wet ground: marsh, and the planted banks of a stream. */marsh:7,/** Shallow water with sedges standing in it, and shallow water grown over with broad leaves (scripts/island/reeds.py). */sedge:8,lilies:10} as const;
export interface Soil{walks?:Walk[];/** Natural trails, which `code` cannot tell from a lawn. */trails?:TrailSpan[];code:Uint8Array;/** How much of each square metre is turf, 0 to 255: finer than `code`, so a blade can tell a path's edging from the lawn beside it. */ lawn:Uint8Array;/** x, z, heading, height: a metre of hedge each. */ hedge:Float32Array}
export function soil(g:Ground,d:RegionData,seed:number):Soil{const n=512,[A,B]=g.paintTile(0,0,n,512).map(c=>c.getImageData(0,0,n,n).data),code=new Uint8Array(n*n),lawn=new Uint8Array(n*n);
  const b=sheet2d(n,n,true);b.fillStyle='#000';b.fillRect(0,0,n,n);b.fillStyle=b.strokeStyle='#fff';b.lineWidth=1.2;for(const q of d.buildings){if(q.minH>5)continue;b.beginPath();for(const r of[q.poly,...q.holes??[]]){r.forEach((p,i)=>i?b.lineTo(p[0],p[1]):b.moveTo(p[0],p[1]));b.closePath()}b.fill('evenodd');b.stroke()}const C=b.getImageData(0,0,n,n).data;
  for(let i=0;i<n*n;i++){
    const o=i*4,r=A[o],e=A[o+1],l=A[o+2],water=Math.min(r,e,l);
    // TREAD in ground.ts contributes 102 extra blue units on top of a lawn.
    // Count yellow once, ignore shore pixels and allow six units of rounding at edges.
    const wear=l&&B[o+2]&&!water?r+e+l+Math.max(B[o],B[o+1])+B[o+2]-261:0;
    lawn[i]=wear>0?l*(1-Math.min(1,wear/96)):l;
    code[i]=C[o]>100?6:water>120?4:r>110?2:l>110?1:B[o]>110?5:e>110||B[o+1]>110||B[o+2]>110?3:0
  }
  {const w=d.areas.filter(a=>a.kind==='wetland'),wet=/-(sedge|lilies)$/;if(w.length){b.fillStyle='#000';b.fillRect(0,0,n,n);for(const a of w){const k=a.id.match(wet)?.[1];b.fillStyle=k==='sedge'?'#f0f':k?'#ff0':'#fff';b.beginPath();for(const r of[a.poly,...a.holes??[]]){r.forEach((p,i)=>i?b.lineTo(p[0],p[1]):b.moveTo(p[0],p[1]));b.closePath()}b.fill('evenodd')}const M=b.getImageData(0,0,n,n).data;for(let i=0;i<n*n;i++){const o=i*4;if(M[o]<=120)continue;if(code[i]===1)code[i]=7;else if(code[i]===4&&(M[o+1]<120||M[o+2]<120))code[i]=M[o+1]<120?8:10}}}
  /* Nothing grows up through a boardwalk or leans over it. */{const w=d.roads.filter(r=>r.walk&&r.bridge);if(w.length){b.fillStyle='#000';b.fillRect(0,0,n,n);b.strokeStyle='#fff';for(const r of w){b.lineWidth=(r.width||2)+2.4;b.beginPath();r.pts.forEach((p,i)=>i?b.lineTo(p[0],p[1]):b.moveTo(p[0],p[1]));b.stroke()}const M=b.getImageData(0,0,n,n).data;for(let i=0;i<n*n;i++)if(M[i*4]>120){if(code[i]===1||code[i]===7)code[i]=0;else if(code[i]===8||code[i]===10)code[i]=4}}}
  /* Nor up through a road deck, where a way passes below one. The turf is still painted there. */if(g.under.length){b.fillStyle='#000';b.fillRect(0,0,n,n);b.strokeStyle='#fff';for(const r of d.roads)if(r.bridge&&!r.walk){b.lineWidth=(r.width||6)+2.4;b.beginPath();r.pts.forEach((p,i)=>i?b.lineTo(p[0],p[1]):b.moveTo(p[0],p[1]));b.stroke()}const M=b.getImageData(0,0,n,n).data;for(let i=0;i<n*n;i++)if(M[i*4]>120&&code[i]===1&&g.under.some(u=>inPoly(i%n+.5,(i/n|0)+.5,u.poly)))code[i]=0}
  const h:number[]=[],at=(x:number,z:number)=>x<0||z<0||x>=n||z>=n?9:code[(z|0)*n+(x|0)];let k=0;
  for(const p of g.paths??[]){k++;let s=0;for(const q of along(p as Pt[],1)){s++;const v=hash(seed+'h'+k+'_'+(s/23|0))%100;if(v>30)continue;const side=v%2?1:-1,nx=Math.cos(q.h)*side,nz=Math.sin(q.h)*side,x=q.x+nx*1.5,z=q.z+nz*1.5;if(x<0||z<0||x>=n||z>=n||at(x,z)!==1||at(x+nx*.8,z+nz*.8)!==1)continue;h.push(x,z,q.h,.55+.06*(v%9))}}
  return{code,lawn,hedge:Float32Array.from(h)}}
/** Metres to the edge of a reservoir, lake or pond, every 4 m over a tile: less than nought in the water, 40 where none is near.
    The coast's own `shore` knows only the sea. Null when the tile has no such water. */
export function pondShore(d:RegionData):Float32Array|null{const N=129,R=32,L=d.areas.filter(a=>/^(water|basin|lake|reservoir)$/.test(a.kind));if(!L.length)return null;const o=new Float32Array(N*N).fill(40);let any=false;
  for(const a of L)for(const p of[a.poly,...a.holes??[]])for(let i=0;i<p.length;i++){const u=p[i],v=p[(i+1)%p.length],x0=Math.max(0,Math.ceil((Math.min(u[0],v[0])-R)/4)),x1=Math.min(N-1,Math.floor((Math.max(u[0],v[0])+R)/4)),z0=Math.max(0,Math.ceil((Math.min(u[1],v[1])-R)/4)),z1=Math.min(N-1,Math.floor((Math.max(u[1],v[1])+R)/4));
    for(let b=z0;b<=z1;b++)for(let c=x0;c<=x1;c++){const q=segDist(c*4,b*4,u,v);if(q<o[b*N+c]){o[b*N+c]=q;any=true}}}
  if(!any)return null;for(let b=0;b<N;b++)for(let c=0;c<N;c++){const k=b*N+c;if(L.some(a=>inPoly(c*4,b*4,a.poly)&&!(a.holes??[]).some(h=>inPoly(c*4,b*4,h))))o[k]=-o[k]}return o}
