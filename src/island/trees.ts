import express from '../areas/south/express.json';
import {SENTOSA} from '../landmarks/cableline';import type {Pt} from '../core/types';
import type {RoadMask} from './roadmask';import type {RegionData} from '../core/types';import type {Ground} from '../core/ground';import type {RawTile} from './format';
import {PolyIndex,area,box,inRing,mulberry,segDist} from '../core/geo';
export const KIND=['raintree','angsana','yellowflame','tembusu','seaalmond','casuarina','coconut','tembusu','mangrove','royalpalm','frangipani'];
/** Trees of a tile as x, z, height, crown radius, species, random. From the canopy survey, or spread by land use until a tile has one. */
export function pickTrees(raw:RawTile,d:RegionData,g:Ground,i:number,j:number):number[]{const r=mulberry(i*9176+j*131+7),o:number[]=[];
  if(raw.t){
    for(let n=0;n+4<raw.t.length;n+=5){
      let x=raw.t[n]/10,z=raw.t[n+1]/10,s=raw.t[n+4];
      if(s===7)s=[3,1,0,4,3,1][r()*6|0];
      // These three crown centres sit on the Marymount and Punggol decks.
      // Keep the trunks on the dry verge without changing the planting seed.
      if(i===-3&&j===-17&&x===46.5&&z===122.5){x=55;z=127.5}
      if(i===4&&j===-21){
        if(x===245.4&&z===185.6)x=241.4;
        if(x===244.6&&z===191.3)x=241.1
      }
      // The crown spans the stairs between the footpath and the cycleway.
      if(i===-6&&j===-29&&x===466.4&&z===426.5){x=465;z=430}
      // Keep the crown clear of the Loyang landing and its three stair rails.
      if(i===23&&j===-18&&x===448.5&&z===393.4){x=451.4;z=395.1}
      // Keep the spreading roots on the grass beside Bedok's eastern landing path.
      if(i===14&&j===-12&&x===380.6&&z===194.6){x=381.8;z=194.8}
      o.push(x,z,Math.max(3,raw.t[n+2]/10),Math.max(1.2,raw.t[n+3]/10),s,r())
    }
    return o
  }
  const seg=d.roads.filter(q=>!q.tunnel).flatMap(q=>q.pts.slice(1).map((b,k)=>{const a=q.pts[k],w=(q.width||2.4)/2+1;return{a,b,w,poly:[[Math.min(a[0],b[0])-w,Math.min(a[1],b[1])-w],[Math.max(a[0],b[0])+w,Math.max(a[1],b[1])+w]] as [number,number][]}})),roads=new PolyIndex(seg,24),bl=new PolyIndex(d.buildings,32),zones=new PolyIndex(d.areas,40),sz=new Map(d.areas.map(a=>[a,Math.abs(area(a.poly))] as const));
  const CH:[RegExp,number][]=[[/^(wood|forest)$/,1],[/^(scrub|military)$/,.6],[/^golf_course$/,.14],[/^(park|garden)$/,.36],[/^grass$/,.3],[/^(residential|resort|attraction)$/,.3],[/^(commercial|retail|education|religious)$/,.18],[/^(industrial|railway|port)$/,.05],[/^(construction|farmland|cemetery)$/,.03],[/./,0]];
  for(let z=4;z<512;z+=9.4)for(let x=4;x<512;x+=9.4){const X=x+(r()-.5)*7,Z=z+(r()-.5)*7,q=r(),q2=r();if(g.shore(X,Z)<3)continue;let c=.16,best=1e12;for(const a of zones.near(X,Z)){const A=sz.get(a)!;if(A<best&&inRing(X,Z,a)){best=A;c=CH.find(e=>e[0].test(a.kind))![1]}}if(q>=c)continue;if(roads.near(X,Z).some(s=>segDist(X,Z,s.a,s.b)<s.w)||bl.has(X,Z)||bl.has(X+2.5,Z)||bl.has(X-2.5,Z)||bl.has(X,Z+2.5)||bl.has(X,Z-2.5))continue;
    const s=g.shore(X,Z)<45?[4,5,6][q2*3|0]:c===1?[3,1,4,0][q2*4|0]:[0,1,2,3,10][q2*5|0],h=[14,15,13,17,11,17,13,17,6,16,5][s]*(.75+.45*r())*(c===1?1.1:.85);o.push(X,Z,h,h*[.62,.42,.44,.34,.44,.22,.28,.34,.44,.2,.44][s],s,r())}
  return o}
/** Keep the cabins and trains clear of crowns without clearing the ferns underneath.
 * Allow 4 m for a swinging cabin, 2 m for a car and 3.6 m for each half of the tunnel. */
const routes=[{path:SENTOSA.map(([x,z]):Pt=>[x,z]),gap:4},
  ...express as {path:Pt[];gap:number}[]
].map(r=>({...r,...box(r.path)}));
export function offTransit(t:number[],i:number,j:number){
  const ox=i*512,oz=j*512;
  // Include the neighbouring verge even for the widest crowns in the survey.
  const local=routes.filter(b=>ox+512>=b.x0-24&&ox<=b.x1+24&&oz+512>=b.z0-24&&oz<=b.z1+24);
  if(!local.length)return t;
  const kept:number[]=[];
  for(let n=0;n<t.length;n+=6){
    const x=ox+t[n],z=oz+t[n+1],r=t[n+3];
    if(local.some(({path,gap,x0,x1,z0,z1})=>{
      const reach=r+gap;
      return x>=x0-reach&&x<=x1+reach&&z>=z0-reach&&z<=z1+reach&&
        path.some((a,k)=>k&&segDist(x,z,path[k-1],a)<reach)
    }))continue;
    kept.push(t[n],t[n+1],t[n+2],t[n+3],t[n+4],t[n+5])
  }
  return kept
}
/** Surveyed crowns overhang the paths too. Keep the tree and its collision
 * together on the nearest dry verge. Natural trails follow in offTrails. */
function paving(d:RegionData){
  const paths=d.roads.filter(r=>!r.bridge&&!r.tunnel&&!r.layer&&
    /^(footway|cycleway|path|pedestrian|steps)$/.test(r.cls)&&
    PAVED.test(r.surface??''));
  const segments=paths.flatMap(r=>r.pts.slice(1).map((b,k)=>{
    const a=r.pts[k],w=Math.min(3,(r.width||2.4)/2)+(r.verge??.35);
    const poly:Pt[]=[[Math.min(a[0],b[0])-w,Math.min(a[1],b[1])-w],[Math.max(a[0],b[0])+w,Math.max(a[1],b[1])+w]];
    return {a,b,w,poly}
  }));
  const index=new PolyIndex(segments,16);
  return (x:number,z:number)=>index.near(x,z).some(p=>segDist(x,z,p.a,p.b)<p.w)
}
const TRAIL=/^(footway|cycleway|path|steps|track|bridleway)$/;
const NATURAL=/^(ground|dirt|earth|mud|gravel|fine_gravel|compacted|unpaved|rock|wood|metal)$/;
const PAVED=/^(asphalt|concrete|paved|paving_stones|concrete:plates)$/;
/** A paved stair or path this narrow, in metres, is no wider than a trail: a trunk on its verge still fills it. */
const NARROW=1.5;
const WET=/^(water|river|canal|basin|lake|reservoir|pond|pool|dock|marina)$/;
/** Island.showNear stops a walker with a post 5 m up each trunk. A deck this
 * high above the ground passes over it, so the trees below can stay. */
const OVERHEAD=4.6;
export interface TrailSpan{a:Pt;b:Pt;/** Half the width, in metres. */w:number;poly:Pt[]}
/** Natural walking trails a trunk could block, including low footbridges.
 * Forest tracks shared with bicycles are mapped as cycleways, and people walk
 * those too. Unmarked surfaces, grass, underpasses and tall bridges are not
 * trails here. Boardwalks clear their own trees in kit/walkspace.ts. */
export function trailSpans(d:RegionData,g:Pick<Ground,'height'>):TrailSpan[]{
  const out:TrailSpan[]=[];
  for(const r of d.roads){
    const kind=r.surface??'',trail=NATURAL.test(kind)||PAVED.test(kind)&&!!r.width&&r.width<=NARROW;
    if(r.tunnel||r.walk||!TRAIL.test(r.cls)||!trail||!r.bridge&&(r.layer??0)<0)continue;
    const over=(k:number)=>r.y!==undefined&&r.y[k]-g.height(...r.pts[k])>=OVERHEAD;
    for(let k=1;k<r.pts.length;k++){
      if(r.bridge&&(!r.y||over(k-1)&&over(k)))continue;
      out.push(span(r.pts[k-1],r.pts[k],r.width))
    }
  }
  return out
}
/** Radius in metres allowed for the stoutest trunk. */
const STOUT=1;
function span(a:Pt,b:Pt,width:number):TrailSpan{
  // A walker is .64 m across, even on a narrower trail.
  const w=Math.max(.4,(width||2)/2),m=w+STOUT;
  return {a,b,w,poly:[[Math.min(a[0],b[0])-m,Math.min(a[1],b[1])-m],[Math.max(a[0],b[0])+m,Math.max(a[1],b[1])+m]]}
}
const crosses=(index:PolyIndex<TrailSpan>,x:number,z:number,r:number)=>index.near(x,z).some(s=>segDist(x,z,s.a,s.b)<s.w+r);
/** Keep the whole width of a natural trail clear of the trunk, not only of its
 * centre. Step to the nearest dry, level spot off every path, or return null. */
function offTrails(d:RegionData,g:Ground,m:RoadMask){
  const spans=trailSpans(d,g);
  if(!spans.length)return;
  const trails=new PolyIndex(spans,16);
  let blocked:((x:number,z:number,r:number)=>boolean)|undefined;
  function obstacles(){
    const ways=new PolyIndex(d.roads.filter(r=>!r.tunnel).flatMap(r=>r.pts.slice(1).map((b,k)=>span(r.pts[k],b,r.width))),16);
    const solid=new PolyIndex([...d.buildings,...d.areas.filter(a=>WET.test(a.kind))]);
    return (x:number,z:number,r:number)=>crosses(ways,x,z,r)||
      [[0,0],[r,0],[-r,0],[0,r],[0,-r]].some(([u,v])=>g.shore(x+u,z+v)<1||solid.has(x+u,z+v)||m.any&&m.road(x+u,z+v))
  }
  return (x:number,z:number,crown:number,turn:number):Pt|null=>{
    // flora.ts picks the final species and girth. 99 trunks in 100 stay within a fifth of the crown.
    const trunk=Math.min(STOUT,Math.max(.35,.2*crown));
    if(!crosses(trails,x,z,trunk))return [x,z];
    blocked??=obstacles();
    const y=g.height(x,z);
    for(let r=.5;r<=4;r+=.5)for(let k=0;k<16;k++){
      const a=turn*6+k*Math.PI/8,u=x+r*Math.cos(a),v=z+r*Math.sin(a);
      if(u<.5||v<.5||u>511.5||v>511.5||Math.abs(g.height(u,v)-y)>.3+.5*r||blocked(u,v,trunk))continue;
      return [u,v]
    }
    return null
  }
}
export function offPaving(t:number[],m:RoadMask,d:RegionData,g:Ground){
  if(!t.length)return t;
  const paved=paving(d),clear=offTrails(d,g,m),kept:number[]=[];
  let buildings:PolyIndex<RegionData['buildings'][number]>|undefined;
  for(let n=0;n<t.length;n+=6){
    let x=t[n],z=t[n+1];
    if(paved(x,z)){
      buildings??=new PolyIndex(d.buildings);
      let found=false;
      for(let r=.5;r<=4&&!found;r+=.5)for(let k=0;k<16;k++){
        const a=t[n+5]*6+k*Math.PI/8,u=x+r*Math.cos(a),v=z+r*Math.sin(a);
        if(u<.5||v<.5||u>511.5||v>511.5||paved(u,v)||g.shore(u,v)<1||buildings.has(u,v))continue;
        if(m.any&&(m.road(u,v)||m.road(u-.5,v)||m.road(u+.5,v)||m.road(u,v-.5)||m.road(u,v+.5)))continue;
        x=u;z=v;found=true;break
      }
      if(!found)continue
    }
    if(clear){
      const p=clear(x,z,t[n+3],t[n+5]);
      if(!p)continue;
      [x,z]=p
    }
    kept.push(x,z,t[n+2],t[n+3],t[n+4],t[n+5])
  }
  return kept
}
/** The canopy survey marks the top of a crown, and a street tree leans out over the road, so some trunks land on the asphalt.
    Those step back to the nearest verge or island, `gap` clear of the road, or go when there is none within 8 m. */
export function offRoad(t:number[],m:RoadMask,gap=.9):number[]{if(!m.any)return t;const clear=(x:number,z:number,r:number)=>{if(m.road(x,z))return false;for(let k=0;k<8;k++)if(m.road(x+Math.cos(k*.7854)*r,z+Math.sin(k*.7854)*r))return false;return true};const o:number[]=[];
  for(let n=0;n<t.length;n+=6){let x=t[n],z=t[n+1];if(!clear(x,z,.4)){let ok=false;for(const g of[gap,.35]){for(let r=.5;r<=8&&!ok;r+=.5)for(let k=0;k<20;k++){const a=k*.31416+t[n+5]*6,X=x+Math.cos(a)*r,Z=z+Math.sin(a)*r;if(X>0&&Z>0&&X<512&&Z<512&&clear(X,Z,g)){x=X;z=Z;ok=true;break}}if(ok)break}if(!ok)continue}
    // On a strip under three metres wide nobody lets a giant grow: its roots would lift the road.
    let tight=0;for(let k=0;k<8;k++)if(m.road(x+Math.cos(k*.7854)*1.7,z+Math.sin(k*.7854)*1.7))tight++;const s=tight>1?Math.min(1,9.5/t[n+2]):1;o.push(x,z,t[n+2]*s,t[n+3]*Math.sqrt(s),tight>1&&t[n+4]===0?1:t[n+4],t[n+5])}return o}
