import {segDist} from '../core/geo';
import type {Pt,Road} from '../core/types';

// These clipped pedestrian spans are drawn by the adjoining tile. Their
// packed approaches extend past the seam far enough to test the planting.
const across:Record<string,string>={
  '-23_-6':'w1028406993','8_-28':'w882202856','2_-22':'w874076717','19_-21':'w1345695490'
};

// Soil is painted at ground level. A low deck above grass can pass through
// both a hedge and the post it contributes to the walker collision grid.
export function clearDeckHedges(i:number,j:number,hedge:Float32Array,height:(x:number,z:number)=>number,
  walls:unknown[][],roads:Road[],baseStrip?:[Pt[],number,number[]]){
  if(!hedge.length)return hedge;
  const spans:{x:number;z:number;u:number;v:number;length:number;w:number;y:number;rise:number}[]=[];
  function strip(line:Pt[],width:number,ys:number[]){
    for(let k=1;k<line.length;k++){
      const [x,z]=line[k-1],dx=line[k][0]-x,dz=line[k][1]-z,length=Math.hypot(dx,dz);
      if(length)spans.push({x,z,u:dx/length,v:dz/length,length,w:width/2,y:ys[k-1],rise:ys[k]-ys[k-1]})
    }
  }
  if(baseStrip)strip(...baseStrip);
  for(const [kind,line,width,ys] of walls)
    if(kind==='addStrip')strip(line as Pt[],width as number,ys as number[]);
  const neighbour=across[i+'_'+j];
  if(neighbour)for(const r of roads)if(r.id===neighbour&&r.y)strip(r.pts,r.width+.6,r.y);
  // Ground-level hedges also intrude through the two Bukit Batok footways.
  const paths=i===-25&&j===-17?roads.filter(r=>r.id==='w907575965'||r.id==='w907575968'||r.id==='w907579955'):[];
  // At Woodlands Temporary Interchange the railing turns in across the surveyed
  // pavement. A hedge beside its end would close the only way round.
  const turn=i===-15&&j===-33;
  if(!spans.length&&!paths.length&&!turn)return hedge;

  function touches(x:number,z:number,h:number,top:number){
    if(turn&&Math.hypot(x-5.8,z-3.9)<.5)return true;
    if(paths.length&&x>119&&x<182&&z>61&&z<122)
      for(const r of paths)if(r.pts.some((p,k)=>k&&segDist(x,z,r.pts[k-1],p)<r.width/2+.42))return true;
    for(const r of spans){
      const dx=x-r.x,dz=z-r.z,t=dx*r.u+dz*r.v,n=Math.abs(dz*r.u-dx*r.v);
      if(t<-.72||t>r.length+.72||n>r.w+.64)continue;
      const y=r.y+r.rise*Math.min(1,Math.max(0,t/r.length)),base=height(x,z);
      if(y<base-1||y>base+top+.025)continue;
      // World.addStrip extends 30 cm beyond each end. The round collision
      // post starts a metre below the visible hedge on sloping banks.
      if(Math.hypot(Math.max(0,n-r.w),Math.max(0,-t-.3,t-r.length-.3))<.42)return true;
      if(y<base-.05)continue;
      // A rotated 75 by 102 cm hedge can also cut the slab at a corner.
      const c=Math.cos(h),s=Math.sin(h),a=Math.abs(c*r.u+s*r.v),b=Math.abs(s*r.u-c*r.v);
      const half=r.length/2,X=dx-half*r.u,Z=dz-half*r.v;
      if(Math.abs(t-half)<half+.375*a+.51*b&&n<r.w+.51*a+.375*b&&
        Math.abs(X*c+Z*s)<.375+half*a+r.w*b&&Math.abs(X*s-Z*c)<.51+half*b+r.w*a)return true
    }
    return false
  }
  let end=0;
  for(let k=0;k<hedge.length;k+=4){
    if(touches(hedge[k],hedge[k+1],hedge[k+2],hedge[k+3]))continue;
    if(k!==end)hedge.copyWithin(end,k,k+4);
    end+=4
  }
  return hedge.subarray(0,end)
}
