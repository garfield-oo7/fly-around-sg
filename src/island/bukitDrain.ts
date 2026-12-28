import type {Material} from 'three';
import type {World} from '../core/world';
import type {Pt,Zone,Road} from '../core/types';
import type {Soil} from '../kit/soil';
import {ring,type RawTile} from './format';
import type {Pen} from './pen';
import {sealDrain} from './lanchar';

type Height=(x:number,z:number)=>number;
const channel='w1460205353',pool=14.9,culvert=12.2;

// The channel falls west from the first service bridge to the culvert.
// Build both mouths on the ends of the surveyed open water.
function mouths(east:Zone,west:Zone,pen:Pen,walls:Pick<World,'addWall'>,height:Height,pond:Material){
  const p=east.poly,w=west.poly;
  if(p[0][0]!==171.3||p.at(-1)?.[0]!==174.1||p[1][0]!==235.3||p.at(-2)?.[0]!==242.6||w[6]?.[0]!==128.9||w[7]?.[0]!==135.6)return;
  const point=(a:Pt,b:Pt,t:number):Pt=>[a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t];
  function bank(a:Pt,c:Pt,low:number,guard:boolean){
    const u=height(...a)+.1,v=height(...c)+.1;
    const A=(y:number):[number,number,number]=>[a[0],y,a[1]],C=(y:number):[number,number,number]=>[c[0],y,c[1]];
    pen.use('concrete',0x938d81).beam(A(u),C(v),.42,Math.max(u,v)-low+.3);
    if(!guard)return;
    pen.use('metal',0x2d634d);
    for(const h of [.35,.7,1.05])pen.bar(A(u+h),C(v+h),.027);
    pen.pole(...C(v),1.05,.045);
    walls.addWall(a,c,low,Math.max(u,v)+1.05,false)
  }
  function mouth(a:Pt,c:Pt,y:number){
    const n=Math.ceil(Math.hypot(a[0]-c[0],a[1]-c[1])/2);
    for(let k=0;k<n;k++)bank(point(a,c,k/n),point(a,c,(k+1)/n),y,true);
    pen.pole(a[0],height(...a)+.1,a[1],1.05,.045)
  }
  const left=p[0],right=p.at(-1)!,end=p.at(-2)!;

  mouth(w[6],w[7],6.5);
  mouth(left,right,culvert);
  const level=(t:number)=>culvert+(pool-culvert)*t;
  const at=(q:Pt,h:number):[number,number,number]=>[q[0],h,q[1]];
  for(let k=0;k<60;k++){
    const t=k/60,f=(k+1)/60,y=level(t),h=level(f);
    const a=point(left,p[1],t),c=point(left,p[1],f),u=point(right,end,t),v=point(right,end,f);
    pen.use(pond,0x2c352b,false).flat(at(a,y),at(c,h),at(v,h),at(u,y));
    bank(a,c,y,k<5);bank(u,v,y,k<5)
  }
  return p.slice(1,-1)
}

// The mapped 16.5 m waterline would flood the low bank upstream.
// Keep one water mask across the change from sloping to level water.
export function bukitDrain(i:number,j:number,ponds:Zone[],water:Zone[],pen:Pen,walls:Pick<World,'addWall'>,height:Height,pond:Material){
  const west=ponds.find(a=>a.id==='r12153286');
  if(west){
    if(i===-26&&j===-19){
      const bridgeEdge=349,poly:Pt[]=[];
      for(const [k,p] of west.poly.entries()){
        const q=west.poly[(k+1)%west.poly.length];
        if(p[1]>=bridgeEdge)poly.push(p);
        if((p[1]<bridgeEdge)!==(q[1]<bridgeEdge))poly.push([p[0]+(q[0]-p[0])*(bridgeEdge-p[1])/(q[1]-p[1]),bridgeEdge])
      }
      if(poly.length>=3)water.push({...west,poly})
    }else water.push(west)
  }
  const canal=ponds.find(a=>a.id===channel);
  if(!canal)return;
  const rest=west&&mouths(canal,west,pen,walls,height,pond);
  const poly=rest??canal.poly;
  water.push(canal);
  pen.use('concrete',0x938d81);
  for(let k=0;k<poly.length-(rest?1:0);k++){
    const a=poly[k],c=poly[(k+1)%poly.length];
    if(a.some((u,d)=>u===c[d]&&(u<0||u>512)))continue;
    const n=Math.ceil(Math.hypot(c[0]-a[0],c[1]-a[1])/2);
    const at=(t:number):[number,number,number]=>{
      const x=a[0]+(c[0]-a[0])*t,z=a[1]+(c[1]-a[1])*t;
      return [x,height(x,z)+.03,z]
    };
    for(let j=0;j<n;j++){
      const p=at(j/n),q=at((j+1)/n);
      pen.beam(p,q,.28,Math.max(p[1],q[1])-pool+.3)
    }
  }
  return {poly,y:pool}
}

// A lined channel has no reed bed. Use the same strips for overhead
// clearance on the crossings and the ground-level paths into them.
export function bukitPaths(t:RawTile,roads:Road[],ponds:Zone[],soil:Soil,height:Height){
  for(const a of ponds){
    if(a.id===channel)sealDrain(a,soil);
    if(t.i===-25&&t.j===-17&&a.id==='r12153286')sealDrain({...a,poly:a.poly.slice(5,10)},soil)
  }
  const walks=soil.walks??=[];
  function strip(line:Pt[],W:number,ys=line.map(p=>height(...p)),clearance=2.1){
    walks.push({line,ys,W,clearance,generated:true})
  }
  for(const r of roads){
    if(r.id==='w465758348'||r.id==='w504353891'||r.id==='w465758351'){
      // Carry the vehicle clearance five metres into each approach.
      const line=r.pts,ys=r.y;
      if(!ys)continue;
      const out=(p:Pt,q:Pt):Pt=>{
        const k=5/Math.hypot(q[0]-p[0],q[1]-p[1]);
        return [p[0]+(p[0]-q[0])*k,p[1]+(p[1]-q[1])*k]
      };
      const a=out(line[0],line[1]),b=out(line.at(-1)!,line.at(-2)!);
      strip([a,...line,b],r.width/2,[height(...a),...ys,height(...b)],4.4)
    }
    if(r.id==='w907596439'||r.id==='w907579955')strip(r.pts,r.width/2);
    if(t.i===-26&&(r.id==='w1334556838'||r.id==='w414392206'))strip(r.pts,r.width/2);
    if(t.i!==-25||t.j!==-17)continue;
    if(r.id==='w1530502949')strip([[81.5,152.5],...r.pts.slice(1)],r.width/2,undefined,4.4);
    if(r.id==='w1486869066')strip(r.pts,r.width/2);
    if(r.id==='w479344337')strip([r.pts[0],[153.5,68.8]],r.width/2,undefined,4.4);
    if(r.id==='w503519855'||r.id==='w465758359')strip(r.pts,r.width/2,undefined,4.4);
    if(r.id==='w907575965')strip(r.pts.slice(2,8),r.width/2);
    if(r.id==='w907575968')strip([r.pts[0],[143.9,63.2]],r.width/2)
  }
  for(const p of t.foot??[]){
    if(t.i===-25&&t.j===-17){
      if(p[0]===1500&&p[1]===547||p[0]===1741&&p[1]===1240||p[0]===1684&&p[1]===1050)strip(ring(p),.95)
    }else if(t.i===-24&&t.j===-17){
      if(p[0]===1418&&p[1]===855||p[0]===1475&&p[1]===187)strip(ring(p),.95)
    }else if(t.i===-24&&t.j===-18){
      if(p[0]===1629&&p[1]===5120||p[0]===1593&&p[1]===4380)strip(ring(p),.95)
    }
  }
}
