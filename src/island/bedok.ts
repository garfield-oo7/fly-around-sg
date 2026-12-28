import {dist,lerp,offsetLine} from '../core/geo';
import type {Pt,RegionData} from '../core/types';
import type {Ground} from '../core/ground';
import type {World} from '../core/world';
import type {RawTile} from './format';
import type {Pen,V} from './pen';

export function hasBedokPC(i:number,j:number,d:RegionData,skip:Set<string>){
  return i===18&&j===-12&&!skip.has('w160613135')&&d.roads.some(r=>r.id==='w160613135'&&r.bridge)
}

const turns:V[]=[
  [237.5,6.81,484.1],[268.1,8.5,459.1],[265.9,8.5,456.7],
  [236.3,10.2,481.2],[238.1,10.2,483.4],[267.6,11.9,458.5],
  [264.8,11.9,454.8],[234.6,13.6,479.6],[203.6,13.6,442.1],
  [236.5,11.3,414.9],[234.8,11.3,413],[200.3,8.78,441.5]
];

// LTA 54031 is the unsheltered PIE crossing on w160613135. Its older
// outline would add a second slab and stairs through the switchbacks.
export function bedokSite(t:RawTile,g:Ground){
  // Paint pavement only up to the two toes. The last 12 m of the
  // northern way follow the bank, where the terrain catches the ramp.
  const [x,,z]=turns.at(-1)!;
  g.d={...g.d,roads:g.d.roads.map(r=>{
    if(r.id==='w1562657614')return {...r,pts:r.pts.slice(0,6)};
    if(r.id==='w1568409294')return {...r,pts:[[x,z] as Pt,...r.pts]};
    return r
  })};
  t.over=t.over?.filter(q=>q.p[0]!==2067||q.p[1]!==4467);
  const lamps=t.lamp??[];
  for(let i=0;i<lamps.length;i+=2)if(lamps[i]===2437&&lamps[i+1]===4738){
    lamps[i]=2477;lamps[i+1]=4783
  }
  // Keep the continuous PIE barrier beside the lower flight. The straight
  // survey chord runs through the slab and its posts rise above the paving.
  for(const q of t.guard??[])if(q.join(',')==='2676,4581,2234,4960')
    q.splice(2,0,2660,4583,2365,4829,2320,4865);
  // Move the surveyed trunks off the turns without reseeding other trees.
  const trees=t.t??[];
  for(let i=0;i<trees.length;i+=5){
    const x=trees[i],z=trees[i+1];
    if(x===2034&&z===4376){trees[i]=1990;trees[i+1]=4330}
    if(x===2055&&z===4456){trees[i]=2010;trees[i+1]=4510}
    if(x===2666&&z===4546){trees[i]=2720;trees[i+1]=4550}
  }
}

// The first lap is mapped as a ground cycleway (w1562657614). It has
// to climb too, or the next flight starts inside it. Keep each turn flat
// and the two northern flights narrower than their 2.55 m separation.
const width=2.4,depth=.4;
function ramp(){
  const line:Pt[]=[],ys:number[]=[];
  for(let i=0;i<turns.length;i++){
    const [x,y,z]=turns[i];
    for(const j of [i-1,i,i+1]){
      const p=turns[j];
      if(!p||j!==i&&p[1]===y)continue;
      const landing=i===turns.length-1 ? .5 : 1.6;
      const k=j===i?0:landing/Math.hypot(p[0]-x,p[2]-z);
      line.push([lerp(x,p[0],k),lerp(z,p[2],k)]);ys.push(y)
    }
  }
  return {line,ys,W:width/2}
}

export const bedokWalk=ramp();
export const bedokPaving:[Pt[],number,number[]]=[bedokWalk.line,width,bedokWalk.ys];

export function bedokBridge(pen:Pen,w:Pick<World,'addPost'|'addSurface'|'addStrip'|'addWall'>,ground:(x:number,z:number)=>number){
  const {line,ys}=bedokWalk;
  const left=offsetLine(line,width/2),right=offsetLine(line,-width/2);
  const at=(p:Pt[],i:number,h=0):V=>[p[i][0],ys[i]+h,p[i][1]];
  for(let i=1;i<line.length;i++){
    const j=i-1,a=at(left,j),b=at(left,i),c=at(right,i),d=at(right,j);
    pen.use('granite',0xaaa294).quad(a,b,c,d);
    // Retain the deeper section over the expressway.
    const thick=ys[j]===13.6&&ys[i]===13.6 ? .9 : depth;
    const A=at(left,j,-thick),B=at(left,i,-thick),C=at(right,i,-thick),D=at(right,j,-thick);
    pen.use('concrete',0xa3a19b).quad(D,C,B,A).quad(a,A,B,b).quad(c,C,D,d);
    if(thick>depth){
      pen.quad(at(right,j,-depth),D,A,at(left,j,-depth));
      pen.quad(at(left,i,-depth),B,C,at(right,i,-depth))
    }
    if(i===1)pen.quad(d,D,A,a);
    if(i===line.length-1)pen.quad(b,B,C,c);
    if(ys[j]===ys[i])w.addSurface([left[j],left[i],right[i],right[j]],ys[i],undefined,thick);
    else w.addStrip([line[j],line[i]],width,[ys[j],ys[i]],depth)
  }
  // Keep the span over both carriageways clear. The eastern support
  // stands outside the lower return, under the projecting upper turn.
  pen.use('concrete',0xa3a19b);
  function pier(x:number,z:number,top:number,r=.36){
    const y=ground(x,z)-.3;
    const head=Math.min(.82,(top-y)*.32);
    pen.pole(x,y,z,top-y-head,r,r,10);
    pen.pole(x,top-head,z,head,r,r+.19,10);
    w.addPost(x,z,r,y,top)
  }
  for(const [x,y,z] of [turns[1],[235.7,10.2,481.7],turns[6],turns[9]])pier(x,z,y-depth);
  // The deeper main beam bears on two end columns and the planted median.
  pier(235.02,479.9,12.7);
  pier(203.6,442.1,12.7);
  pier(224.77,467.72,12.7,.42);
  // Each rail post uses its own flight's grade. A nearest-point query can
  // pick the other lap at the same x,z.
  pen.use('steel',0xa9adaf);
  for(const side of [-1,1]){
    const rail=offsetLine(line,side*(width/2-.1));
    for(let i=1;i<line.length;i++){
      const a=rail[i-1],b=rail[i],n=Math.ceil(dist(a,b)/2);
      for(const h of [.14,.95,1.1])pen.bar(at(rail,i-1,h),at(rail,i,h),h===1.1?.03:.012);
      const point=(u:number):Pt=>[lerp(a[0],b[0],u),lerp(a[1],b[1],u)];
      for(let k=0;k<n;k++){
        const p=point(k/n),q=point((k+1)/n),y=lerp(ys[i-1],ys[i],k/n),end=lerp(ys[i-1],ys[i],(k+1)/n);
        pen.pole(p[0],y,p[1],1.1,.025);
        w.addWall(p,q,Math.min(y,end)-.2,Math.max(y,end)+1.1,false)
      }
    }
    pen.pole(...at(rail,line.length-1),1.1,.025)
  }
}
