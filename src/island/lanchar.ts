import {ShapeUtils,Vector2,type Material} from 'three';
import {SOIL,type Soil} from '../kit/soil';
import {box,dist,inPoly,lerp,offsetLine} from '../core/geo';
import type {Pt,RegionData,Zone} from '../core/types';
import type {World} from '../core/world';
import type {RawTile} from './format';
import {Pen,type V} from './pen';

// The two drains north of International Road are lines, not water polygons.
// Trace both banks in tile -33_-10 coordinates. Leave the road culverts covered.
// The western rail survey gives the outside edge. On the east, leave the full
// Jurong Park Connector clear as it bends around the head of the canal.
const west:Pt[]=[[-630.3,360],[-68.3,360.2],[-68.3,370.6],[-630.3,370.4]];
const main:Pt[]=[
  [-45.6,360.2],[91.5,360.35],[97.4,357.1],[105.7,313.9],[110.2,296.2],
  [131.6,234],[163.8,135.4],[198.5,38.6],[259.7,-129.5],[285.5,-189],
  [291.6,-186.4],[265.4,-127.4],[204,40.7],[180.55,104.7],[170.1,137.6],
  [138.3,236.15],[116.95,298.1],[112.8,315.4],[104,364],[105.6,369],
  [110.5,376.3],[110.43,382.83],[110.3,395.2],[109.55,402.1],[109.47,403.09],[71.88,610.88],[13.08,936.13],
  [3.1,994.8],[-19.7,993.1],[-15.07,966.77],[-3.24,932.68],[90.32,402.84],
  [90.32,402.1],[90.23,382.83],[90.2,376.7],[88.2,371.9],[84,370.7],[-45.6,370.6]
];
// w766639836 and w1125829693 meet the mapped Sungei Lanchar outline at the bridge.
const thread:Pt[]=[
  [288,-187.6],[262.5,-128.4],[201.4,39.6],[167,136.4],[134.95,235],
  [113.6,297.2],[109.3,314.7],[101.35,371.75],[103.21,374.97],[103.48,379.46],
  [100.66,402.96],[5,934],[-8,993.95]
];
export const lanchar=(a:Zone)=>a.id==='w48288478'||a.id==='w766639825';

function clip(p:Pt[],k:0|1,edge:number){
  const out:Pt[]=[];
  let a=p.at(-1);
  for(const b of p){
    const inside=(q:Pt)=>edge?q[k]<=edge:q[k]>=0;
    if(a&&inside(a)!==inside(b)){
      const q:Pt=[0,0];
      q[k]=edge;q[1-k]=lerp(a[1-k],b[1-k],(edge-a[k])/(b[k]-a[k]));
      out.push(q)
    }
    if(inside(b))out.push(b);
    a=b
  }
  return out
}
function tile(line:Pt[],i:number,j:number){
  let p=line.map(([x,z]):Pt=>[x-(i+33)*512,z-(j+10)*512]);
  // Cut north and south first. The western branch and outlet lie in different rows.
  for(const k of [1,0] as const)p=clip(clip(p,k,0),k,512);
  return p
}
export function lancharBanks(t:RawTile,d:RegionData){
  const {i,j}=t;
  if(i< -35||i> -33||j< -11||j> -9)return;
  d.areas=d.areas.filter(a=>a.id!=='w48288478');
  for(const bank of [west,main]){
    const poly=tile(bank,i,j);
    if(poly.length<3)continue;
    // The lining below supplies the bed and the narrow stream instead of a pond lid.
    const a={id:bank===west?'w766639825':'w48288478',kind:'canal',poly,y:0};
    d.areas.push(a)
  }
  // Rebuild these rails with their concrete caps. Keep the other approach fences.
  if(j===-10&&(i===-35||i===-34))t.rail=t.rail?.filter(p=>i===-35?
    !(p[0]===3908&&p[1]===3709||p[0]===3926&&p[1]===3586):
    !(p[0]===0&&p[1]===3708||p[0]===4520&&p[1]===3581||p[0]===4644&&p[1]===3582))
}

// Soil uses water to seed reeds on a natural shore. These walls and the
// water below are entirely concrete lined, several metres below that grid.
export function sealDrain(a:Zone,s:Soil){
  const {x0,z0,x1,z1}=box(a.poly);
  for(let z=Math.max(0,Math.floor(z0));z<Math.min(512,z1);z++)for(let x=Math.max(0,Math.floor(x0));x<Math.min(512,x1);x++){
    const k=z*512+x;
    if(s.code[k]===SOIL.water||inPoly(x+.5,z+.5,a.poly)){
      s.code[k]=SOIL.built;s.lawn[k]=0
    }
  }
}

export function lining(i:number,j:number,areas:Zone[],pen:Pen,w:Pick<World,'addWall'>,height:(x:number,z:number)=>number,pond:Material){
  const X=(i+33)*512,Z=(j+10)*512;
  function plane(p:Pt[],y:number){
    const v=p.map(([x,z]):V=>[x,y,z]);
    for(const [a,b,c]of ShapeUtils.triangulateShape(p.map(([x,z])=>new Vector2(x,z)),[]))pen.tri(v[a],v[b],v[c])
  }
  for(const a of areas){
    if(!lanchar(a))continue;
    const pool=a.id==='w766639825',bed=pool?3.75:1.66;
    pen.use(pool?pond:'concrete',pool?0x363d30:0x938d81,false);
    plane(a.poly,bed);
    if(!pool){
      // Low water exposes the concrete either side of a central gutter.
      for(const reach of [thread,[[-45.6,365.4],[91,365.6],[97,367],[101.35,371.75]] as Pt[]]){
        const p=tile([...offsetLine(reach,.73),...offsetLine(reach,-.73).reverse()],i,j);
        if(p.length>2){
          pen.use(pond,0x353f34,false);
          plane(p,bed+(reach===thread?.055:.045))
        }
      }
    }
    for(let k=0;k<a.poly.length;k++){
      const p=a.poly[k],q=a.poly[(k+1)%a.poly.length];
      // A clipping edge has no vertical face, guard or collision.
      if(p.some((c,k)=>(c===0||c===512)&&q[k]===c))continue;
      const len=dist(p,q);
      if(len<.01)continue;
      const n=Math.ceil(len/2.4),cap=len<25&&(pool||p[0]+X<0||p[1]+Z< -180||p[1]+Z>990);
      const point=(r:number):Pt=>[lerp(p[0],q[0],r/n),lerp(p[1],q[1],r/n)];
      for(let l=0;l<n;l++){
        const b=point(l),c=point(l+1),z=Z+(b[1]+c[1])/2;
        const under=z>382.83&&z<402.1;
        // Continue the retaining wall behind the bridge fascia up to the slab.
        const top=(p:Pt)=>under?(p[0]>100?6.68:5.95):height(...p)+.08;
        const u=top(b),v=top(c);
        const B=(h:number):V=>[b[0],h,b[1]],C=(h:number):V=>[c[0],h,c[1]];
        pen.use('concrete',0x625e51).quad(B(bed-.1),C(bed-.1),C(bed+.32),B(bed+.32));
        pen.tint(l%5===0?0xaaa698:0xa29d8f).quad(B(bed+.32),C(bed+.32),C(v),B(u));
        if(under)continue;
        const lip=cap?.49:0;
        pen.tint(0xbab7aa).beam(B(u+lip),C(v+lip),.38,.48+lip);
        pen.use('metal',cap?0xbabec0:0x2d634d);
        for(const h of cap?[.73,1.01]:[.24,.51,.78,1.05])pen.bar(B(u+h),C(v+h),h>1?.035:.021);
        pen.pole(...B(u+lip),1.06-lip,cap?.063:.035);
        if(l===n-1)pen.pole(...C(v+lip),1.06-lip,cap?.063:.035);
        w.addWall(b,c,bed,Math.max(u,v)+1.1,false)
      }
    }
  }
  if(X===0&&Z===0){
    pen.use('metal',0xcac7bc);
    for(const [z,r,y]of [[382,.27,5.6],[402.7,.37,5.3],[403.6,.31,5.3]])
      pen.bar([88,y,z],[112,y+.54,z+.12],r,r,12,true)
  }
}
