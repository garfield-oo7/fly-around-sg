import type {Batcher} from '../core/batch';
import {along,dist,lerp,lineLength,offsetLine,segDist} from '../core/geo';
import type {Pt,Road} from '../core/types';
import type {World} from '../core/world';
import type {EstateFile} from '../kit/estate';
import {ring,type RawTile} from './format';
import type {Pen,V} from './pen';
import {flight} from './street';

/* The footbridge over Telok Blangah Road at Telok Blangah station, below the Labrador Viaduct (LTA 55254, OpenStreetMap w481680202).
   LTA's outline was last edited in 2014 and ends in two wings on what is now the road. The tile south of it knew nothing of the outline
   and laid a second deck 1.5 m lower. Lines here are OpenStreetMap's. Aerial photographs show the same roofs to within about 2 m, and
   neither has stairs from the south pavement: the way down is behind the station. In island metres.
   The deck has LTA's 5 m of headroom over the road, and its roof is low enough to pass under the viaduct.
   Judged: widths, columns, where each flight starts and how far north the ramp runs before it turns. The lift and the door into the
   station at (-5148, 1583) are left out. */
const TOP=13.15,SLAB=.45,THIN=.34,ROOF=2.1,RAIL=1.12,STEEL=0xa9adaf,CONC=0xa3a19b,FINISH={rail:STEEL,nosing:0xd1aa4e};
/** Metres south along the deck from the head of the north stair, and east of it. */
const at=(a:number,b:number):Pt=>[-5152.49-.0608*a+.99815*b,1521.95+.99815*a+.0608*b];
const DECK=1.5,WAY=1,RAMP=1.1,SOUTH=71.2;
/** Foot and head of each flight, as metres east of the deck. The mapped south foot is at 31.7, where visitors to the station arrive.
 * They land on the highest floor there, so the stair and its roof stop short of it. */
const NORTH_STAIR=[-16.5,-5.5],SOUTH_STAIR=[30.4,9.9];
/** From the deck out and back beside it, then down to the edge of the park path west of the stair. */
const SLOPE:Pt[]=[at(-1.3,0),at(-23,0),at(-23,-2.4),at(-2.9,-2.4),at(-2.9,-20.6)];
/** The feet north of the tile edge stand on the next tile's ground, past the margin this one can measure. */
const NORTH_FOOT=8.33,RAMP_FOOT=8.45;

/** This tile builds all of it, so no half of the bridge ever stands alone. The others only leave out their copies. */
const OWNER={i:-11,j:3};
const touches=(i:number,j:number)=>i===-11&&(j===2||j===3)||i===-10&&j===3;
const WAYS=new Set(['w481680202','w1086949753']),STEPS='w481680201';
/** The ground below the ramp and the south stair. A corridor is never painted, but keeps path lamps and benches away. */
const BELOW:Record<string,Pt[]>={w1086949754:SLOPE,w481680203:SOUTH_STAIR.map(b=>at(SOUTH,b))};
const local=(i:number,j:number)=>([x,z]:Pt):Pt=>[x-i*512,z-j*512];

/** Call before anything is built from the tile. Safe to repeat on a cached tile. */
export function telokBlangahWays(t:RawTile,roads:Road[]){
  if(!touches(t.i,t.j))return;
  for(let k=roads.length-1;k>=0;k--)if(WAYS.has(roads[k].id))roads.splice(k,1);
  if(t.j===2)t.over=t.over?.filter(q=>q.p[0]!==4832||q.p[1]!==4622);
  const here=local(t.i,t.j);
  // The survey lists the ramp as a path on the ground, and the lamps along paths follow the raw list.
  for(const r of t.r??[])if(BELOW[r.id])r.br=1;
  for(const r of roads)if(BELOW[r.id]){r.cls='corridor';r.bridge=false;r.pts=BELOW[r.id].map(here)}
  // The mapped steps begin with a level walk from the pavement.
  const walk=roads.find(r=>r.id===STEPS);
  if(!walk)return;
  walk.cls='footway';walk.pts=([[-5172.6,1527.6],[-5172.2,1520.9],at(0,NORTH_STAIR[0])] as Pt[]).map(here);
  roads.push({...walk,id:STEPS+'-stair',cls:'corridor',pts:NORTH_STAIR.map(b=>here(at(0,b)))})
}

/** The estate layer roofs the mapped stair and ramp at ground level. The level walk keeps its roof. All other shelter posts of the tile
 * stay where they are, because `cut` stands in for the length left out. */
export function telokBlangahCovers(e:EstateFile,i:number,j:number){
  if(i!==-11||j!==2)return;
  const [x,z]=local(i,j)(at(0,NORTH_STAIR[0])),long=()=>(e.w??[]).reduce((l,q)=>l+lineLength(ring(q.slice(1))),0),was=long();
  e.w=e.w?.flatMap(q=>{
    const k=q.join();
    return k==='12,4767,4950,4576,4938'?[]:k==='12,4594,5036,4598,4969,4765,4978'?[[...q.slice(0,5),Math.round(x*10),Math.round(z*10)]]:[q]
  });
  e.cut=(e.cut??0)+was-long()
}

/** Heights along the ramp: one even slope, and level round its far end. */
const slope=(()=>{
  const l=SLOPE.map((q,k)=>k&&k!==2?dist(SLOPE[k-1],q):0),all=l.reduce((a,c)=>a+c,0);
  let d=0;
  return l.map(m=>lerp(TOP,RAMP_FOOT+.03,(d+=m)/all))
})();
/** Every floor of the bridge, for the planting to keep off. */
const floors:{line:Pt[];ys:number[];W:number}[]=[
  {line:[at(-1.3,0),at(SOUTH+WAY,0)],ys:[TOP,TOP],W:DECK},
  {line:[at(0,NORTH_STAIR[0]),at(0,NORTH_STAIR[1]),at(0,0)],ys:[NORTH_FOOT,TOP,TOP],W:WAY},
  {line:[at(SOUTH,SOUTH_STAIR[0]),at(SOUTH,SOUTH_STAIR[1]),at(SOUTH,0)],ys:[3.3,TOP,TOP],W:WAY},
  {line:SLOPE,ys:slope,W:RAMP}
];
/** May a tree stand here? In metres of the tile. */
export function telokBlangahClear(i:number,j:number,u:number,v:number){
  if(!touches(i,j))return true;
  const x=u+i*512,z=v+j*512;
  return !floors.some(({line,W})=>line.some((q,k)=>k>0&&segDist(x,z,line[k-1],q)<W+.8))
}

/** Draws the bridge on its own tile and makes it solid. Returns what the planting has to keep off. `foot` is the ground as drawn. */
export function telokBlangahBridge(i:number,j:number,pen:Pen,b:Batcher,w:World,foot:(x:number,z:number)=>number):typeof floors{
  if(i!==-11||j!==2&&j!==3)return [];
  const here=local(i,j),walks=floors.map(f=>({...f,line:f.line.map(here)}));
  if(j!==OWNER.j)return walks;
  const p=(a:number,c:number)=>here(at(a,c)),v=([x,z]:Pt,y:number):V=>[x,y,z];
  const floor=(q:Pt[],y=TOP,depth=SLAB)=>{
    b.prism(q,y-depth,y,'concrete',0xb8b3a7);w.addSurface(q,y,undefined,depth);
    b.prism(q,y+ROOF,y+ROOF+.12,'metal',0xb4b8b5);w.addSurface(q,y+ROOF+.12,undefined,.12)
  };
  /** A solid rail through these points. On the level it carries the posts of the roof. */
  const rail=(q:Pt[],y0=TOP,y1=y0)=>{
    for(let k=1;k<q.length;k++){
      const [s,e]=[q[k-1],q[k]],n=Math.max(1,Math.ceil(dist(s,e)/1.4));
      const up=(t:number,o:number):V=>[lerp(s[0],e[0],t),lerp(y0,y1,t)+o,lerp(s[1],e[1],t)];
      w.addWall(s,e,Math.min(y0,y1)-.2,Math.max(y0,y1)+RAIL,false);
      pen.use('metal',STEEL);
      for(const o of [RAIL,.78,.46,.14])pen.bar(up(0,o),up(1,o),o===RAIL?.03:.013,o===RAIL?.03:.013,o===RAIL?5:3);
      for(let m=0;m<=n;m++)pen.bar(up(m/n,0),up(m/n,RAIL),.025,.025,4);
      if(y0===y1&&dist(s,e)>1)for(const o of along([s,e],3,.1))pen.use('metal',0x8d9294).pole(o.x,y0,o.z,ROOF,.045,.045,6)
    }
  };
  const pier=(q:Pt,top:number,r=.3)=>{
    const y=foot(...q);
    if(top-y<.6)return;
    pen.use('concrete',0xaaa599).pole(q[0],y-.4,q[1],top-y+.4,r,r,10);w.addPost(q[0],q[1],r+.03,y-1,top)
  };
  /** A flight 2 m wide up to the deck, under a roof that follows its two slopes and the rest between them. */
  const stairs=(a:Pt,c:Pt,G:number)=>{
    flight(pen,w,foot,a,c,G,TOP,2*WAY,true,FINISH);
    const l=dist(a,c),on=(d:number):Pt=>[lerp(a[0],c[0],d/l),lerp(a[1],c[1],d/l)],mid=(G+TOP)/2,h=ROOF+.12;
    const line=[a,on((l-1.2)/2),on((l+1.2)/2),c],ys=[G+h,mid+h,mid+h,TOP+h];
    for(let k=1;k<4;k++)pen.use('metal',0xb4b8b5).beam(v(line[k-1],ys[k-1]),v(line[k],ys[k]),2.2,.12);
    w.addStrip(line,2.2,ys,.12);
    for(const o of [-.96,.96]){const e=offsetLine(line,o);e.forEach((q,k)=>pen.use('metal',0x8d9294).pole(q[0],ys[k]-h,q[1],ROOF,.045,.045,6))}
  };

  // The deck, and the level arm to the head of each flight.
  floor([p(-1.3,-DECK),p(-1.3,DECK),p(SOUTH+WAY,DECK),p(SOUTH+WAY,-DECK)]);
  floor([p(-WAY,-DECK),p(WAY,-DECK),p(WAY,NORTH_STAIR[1]),p(-WAY,NORTH_STAIR[1])]);
  floor([p(SOUTH-WAY,DECK),p(SOUTH+WAY,DECK),p(SOUTH+WAY,SOUTH_STAIR[1]),p(SOUTH-WAY,SOUTH_STAIR[1])]);
  rail([p(-1.3,RAMP),p(-1.3,DECK),p(SOUTH-WAY,DECK),p(SOUTH-WAY,SOUTH_STAIR[1])]);
  rail([p(WAY,NORTH_STAIR[1]),p(WAY,-DECK),p(SOUTH+WAY,-DECK),p(SOUTH+WAY,SOUTH_STAIR[1])]);
  rail([p(-1.3,-RAMP),p(-1.3,-DECK),p(-WAY,-DECK),p(-WAY,NORTH_STAIR[1])]);
  const south=p(SOUTH,SOUTH_STAIR[0]);
  stairs(p(0,NORTH_STAIR[0]),p(0,NORTH_STAIR[1]),NORTH_FOOT);
  stairs(south,p(SOUTH,SOUTH_STAIR[1]),foot(...south));
  // Verge, median, behind the south pavement, beside the station and at the turn.
  for(const a of [0,12.8,29.2,50.5,61])pier(p(a,0),TOP-SLAB);
  pier(p(SOUTH,.4),TOP-SLAB);pier(p(SOUTH,9.3),TOP-SLAB,.22);

  // The ramp, roofed like the rest.
  const line=SLOPE.map(here),edge=(o:number)=>offsetLine(line,o),l=edge(-RAMP),r=edge(RAMP),L=edge(.08-RAMP),R=edge(RAMP-.08);
  // Draw the two halves of each bend on the same diagonals as World.addStrip.
  // Separate rectangular roof beams leave the outer corners open.
  function slab(tops:number[],depth:number,roof:boolean){
    const side=()=>roof?pen.use('metal',0xb4b8b5):pen.use('concrete',CONC);
    for(let k=1;k<line.length;k++){
      const y=tops[k-1],h=tops[k];
      for(const [a,b] of [[l,line],[line,r]]){
        const A=a[k-1],B=b[k-1],C=b[k],D=a[k];
        (roof?side():pen.use('granite',0xaaa294)).quad(v(A,y),v(B,y),v(C,h),v(D,h));
        side().quad(v(A,y-depth),v(D,h-depth),v(C,h-depth),v(B,y-depth));
      }
      side().quad(v(l[k-1],y),v(l[k],h),v(l[k],h-depth),v(l[k-1],y-depth));
      side().quad(v(r[k-1],y-depth),v(r[k],h-depth),v(r[k],h),v(r[k-1],y));
    }
    const end=line.length-1,h=tops[end];
    side().quad(v(l[end],h),v(r[end],h),v(r[end],h-depth),v(l[end],h-depth));
    w.addStrip(line,2*RAMP,tops,depth,'split')
  }
  slab(slope,THIN,false);
  slab(slope.map(y=>y+ROOF+.12),.12,true);
  for(let k=1;k<line.length;k++){
    const [y,h]=[slope[k-1],slope[k]];
    rail([L[k-1],L[k]],y,h);rail([R[k-1],R[k]],y,h);
    if(k===2)continue;
    for(const s of along([line[k-1],line[k]],3,1.5)){
      const t=dist(line[k-1],[s.x,s.z])/dist(line[k-1],line[k]),g=lerp(y,h,t);
      for(const q of [L,R])pen.use('metal',0x8d9294).pole(lerp(q[k-1][0],q[k][0],t),g,lerp(q[k-1][1],q[k][1],t),ROOF,.045,.045,6);
      if(Math.round(s.d/3-.5)%3===1)pier([s.x,s.z],g-THIN,.22)
    }
  }
  return walks
}
