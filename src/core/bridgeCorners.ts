import {box,lerp,offsetLine} from './geo';
import type {Pt} from './types';
import type {World} from './world';

// Clip a paving triangle to the far side of the strip's extended end.
function beyond(poly:Pt[],p:Pt,q:Pt,pad:number){
  const dx=p[0]-q[0],dz=p[1]-q[1],limit=(pad-.00001)*Math.hypot(dx,dz);
  const side=(a:Pt)=>(a[0]-p[0])*dx+(a[1]-p[1])*dz-limit;
  const out:Pt[]=[];
  for(let i=0,j=poly.length-1;i<poly.length;j=i++){
    const a=poly[j],b=poly[i],u=side(a),v=side(b);
    if((u>=0)!==(v>=0)){
      const t=u/(u-v);
      out.push([lerp(a[0],b[0],t),lerp(a[1],b[1],t)])
    }
    if(v>=0)out.push(b)
  }
  return out
}

// Keep rectangular overlaps at ramps and tile cuts. Only the outside
// of a bend can have visible paving beyond *both* ends of the strips.
export function bridgeCorners(w:World,line:Pt[],ys:number[],half:number,pad:number,strips:Pt[][],thickness?:number){
  const left=offsetLine(line,-half),right=offsetLine(line,half);
  const spans=strips.map(poly=>box(poly));
  for(let i=1;i<line.length-1;i++){
    if(!strips[i]||!strips[i+1])continue;
    const p=line[i],prev=line[i-1],next=line[i+1],u=p[0]-prev[0],v=p[1]-prev[1];
    if(Math.abs((left[i][0]-p[0])*u+(left[i][1]-p[1])*v)<=pad*Math.hypot(u,v))continue;
    const triangle=(a:Pt,b:Pt,c:Pt,y:number,h:number)=>{
      const dx=b[0]-a[0],dz=b[1]-a[1],area=dx*(c[1]-a[1])-dz*(c[0]-a[0]);
      if(area>=-1e-8)return;
      const clipped=beyond(beyond([a,b,c],p,prev,pad),p,next,pad);
      if(clipped.length<3)return;
      // At world coordinates even two evaluations of the same diagonal
      // can leave a rounding gap. Overlap the convex patches by nanometres.
      let cx=0,cz=0;
      for(const [x,z] of clipped){cx+=x/clipped.length;cz+=z/clipped.length}
      const patch:Pt[]=clipped.map(([x,z])=>[x+(x-cx)*1e-8,z+(z-cz)*1e-8]);
      // A switchback can bring another run back under this corner.
      // Leave its existing footing alone when it is within one step.
      const bounds=box(patch),holes=strips.filter((_,k)=>{
        if(k===i||k===i+1||Math.min(ys[k-1],ys[k])>ys[i]+.55||Math.max(ys[k-1],ys[k])<ys[i]-.55)return false;
        const s=spans[k];
        return s.x1>=bounds.x0&&s.x0<=bounds.x1&&s.z1>=bounds.z0&&s.z0<=bounds.z1
      });
      w.addSurface(patch,y===h?y:(x,z)=>y+(h-y)*(dx*(z-a[1])-dz*(x-a[0]))/area,holes,thickness)
    };
    // Use the same diagonal and heights as the granite strip in roads.ts.
    for(const k of [i-1,i]){
      triangle(left[k],right[k],right[k+1],ys[k],ys[k+1]);
      triangle(right[k+1],left[k+1],left[k],ys[k+1],ys[k])
    }
  }
}
