import type {Batcher} from '../core/batch';
import {along,dist,inPoly,offsetLine,segDist} from '../core/geo';
import type {Pt,RegionData} from '../core/types';
import type {World} from '../core/world';
import {bridgeDoor,linkCover} from './coveredBridge';
import {Pen} from './pen';
import {surface} from './terrain';
import type {Ground} from '../core/ground';

// The playground at 206 and the garden at 212 are on car park roofs.
// Use the footprint and height after facade expansion. The sampled
// bridge height and the ground below both miss this walking level.
export function roofLinks(i:number,j:number,d:RegionData,g:Ground,b:Batcher,w:World,handled?:Set<string>){
  if(j!==-13||(i!==3&&i!==4))return;
  const garden=i===4,id=garden?'w552957677':'w552957835';
  const road=d.roads.find(r=>r.id===(garden?'w1160679680':'w1436476328'));
  if(!road?.bridge||road.pts.length!==2)return;
  const [entry,wall]=garden?[road.pts[1],road.pts[0]]:road.pts;
  return (building:string,p:Pt[],y:number)=>{
    if(building!==id)return false;
    const k=p.findIndex((a,n)=>segDist(...entry,a,p[(n+1)%p.length])<.25);
    if(k<0)return false;
    const a=p[k],e=p[(k+1)%p.length],L=dist(a,e);
    const tx=(e[0]-a[0])/L,tz=(e[1]-a[1])/L;
    const alongEdge=(x:Pt)=>(x[0]-a[0])*tx+(x[1]-a[1])*tz;
    const at=(u:number):Pt=>[a[0]+tx*u,a[1]+tz*u];
    const u=alongEdge(entry),left=at(u-1.29),right=at(u+1.29);
    if(u<1.3||L-u<1.3)return false;
    handled?.add(road.id);
    const pen=new Pen(),terrain=surface(g);
    const level=(q:Pt)=>Math.max(y,terrain(...q));
    // Beyond the eastern terrace the grass roof meets the hillside.
    // Sample the turns too, so the canopy rises with the paved walk.
    function stations(line:Pt[]){
      const path=[line[0]];
      for(let m=1;m<line.length;m++){
        const a=line[m-1],e=line[m],n=Math.ceil(dist(a,e)/1.75);
        for(let j=1;j<n;j++)path.push([a[0]+(e[0]-a[0])*j/n,a[1]+(e[1]-a[1])*j/n]);
        path.push(e)
      }
      return path
    }
    function guard(x:Pt,z:Pt){
      const len=dist(x,z);
      if(len<.001)return;
      w.addWall(x,z,y-.22,y+1.16,false);
      pen.use('concrete',0xc1beb3).beam([x[0],y+.61,x[1]],[z[0],y+.61,z[1]],.15,.64);
      pen.use('metal',0x464e50);
      for(const h of [.86,1.15])pen.bar([x[0],y+h,x[1]],[z[0],y+h,z[1]],.031);
      const n=Math.ceil(len/1.95);
      for(let m=0;m<=n;m++)pen.pole(x[0]+(z[0]-x[0])*m/n,y+.6,x[1]+(z[1]-x[1])*m/n,.55,.031)
    }
    w.addSurface(p,y,undefined,.24);
    for(let n=0;n<p.length;n++)if(n!==k)guard(p[n],p[(n+1)%p.length]);
    guard(a,left);guard(right,e);
    // Join the two oblique edges exactly, so neither a sliver of open
    // air nor a length of parapet remains across the short span.
    const h=garden?Math.atan2(-3.4,3.8):Math.atan2(-1.2,4.6);
    const side=(s:number):Pt=>[wall[0]+s*Math.cos(h),wall[1]+s*Math.sin(h)];
    const sign=tx*Math.cos(h)+tz*Math.sin(h)>0?1:-1;
    const l=side(-1.29*sign),r=side(1.29*sign),span=[left,right,r,l];
    b.prism(span,y-.28,y,'concrete',0xd0cbbf);
    w.addSurface(span,y,undefined,.28);
    guard(left,l);guard(right,r);
    bridgeDoor(pen,w,[wall[0]+.045*Math.sin(h),wall[1]-.045*Math.cos(h)],y,h,2.62,.3,'lobby');

    // The mapped roof paths carry no bridge flag. Follow the path to
    // the play area, retaining the fork under the shelter at 212.
    const paths=garden?['w1160679674','w1160679669','w1436476304','w1436476305']:['w1436476326','w1436476327'];
    const lines=paths.map(name=>d.roads.find(r=>r.id===name)?.pts);
    for(const [n,path] of lines.entries()){
      if(!path||path.length<2)continue;
      const line=stations(path);
      const width=garden?1.24:1.02,A=offsetLine(line,-width),B=offsetLine(line,width);
      const top=(p:Pt)=>level(p)+.035+n*.007;
      pen.use('granite',n%2?0xc6b8a5:0xcfc7b8);
      for(let m=1;m<line.length;m++){
        const x=A[m-1],z=B[m-1],v=A[m],q=B[m];
        pen.flat([x[0],top(x),x[1]],[z[0],top(z),z[1]],[q[0],top(q),q[1]],[v[0],top(v),v[1]])
      }
      if(garden&&n<2){
        const cover=n?[...line,wall]:line;
        linkCover(pen,w,cover,cover.map(p=>level(p)+n*.065),[120,232.7])
      }
      if(n===0){
        for(const s of along(offsetLine(path,-2.22),8.8,4)){
          if(!inPoly(s.x,s.z,p)||dist([s.x,s.z],entry)<6)continue;
          if(level([s.x,s.z])>y+.05||lines.some(l=>l?.some((q,j)=>j>0&&segDist(s.x,s.z,l[j-1],q)<1.92)))continue;
          pen.use('concrete',0xc7ba9f).box(s.x,y,s.z,.58,.34,2.95,s.h);
          pen.use('fabric',0x56713c).box(s.x,y+.31,s.z,.62,.39,2.86,s.h);
          const dx=Math.sin(s.h)*1.47,dz=-Math.cos(s.h)*1.47;
          w.addWall([s.x-dx,s.z-dz],[s.x+dx,s.z+dz],y,y+.72,false)
        }
      }
    }
    pen.flush(b);
    return true
  }
}
