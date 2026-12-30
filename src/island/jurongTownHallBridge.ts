import type {Batcher} from '../core/batch';
import {dist,lerp,segDist} from '../core/geo';
import type {Pt,Road} from '../core/types';
import type {World} from '../core/world';
import type {RawTile} from './format';
import type {Pen,V} from './pen';
import {bedokDetail,flight} from './street';

/* The covered footbridge over Jurong Town Hall Road by Blk 114, on the Jurong Park Connector and the Coast-to-Coast Trail (LTA 51036,
   OpenStreetMap w175097837). Both sources have a stair at each end that turns back beside its own first flight. LTA's outline takes in the
   stairs, so the whole of it was one slab in the air with a guessed flight from nowhere, and the mapped steps lay on the pavement.
   The plan is LTA's: its paths end at the feet of these stairs, 1 to 2 m from OpenStreetMap's.
   The deck has LTA's 5.47 m of headroom above the highest kerb. Judged: how the rise divides, the columns and the planters. */
const I=-27,J=-12,TOP=18.3,SLAB=.45,THIN=.34,ROOF=2.65,RAIL=1.12,STEEL=0xa9adaf,CONCRETE=0xb8b3a7,FINISH={rail:STEEL,nosing:0xd1aa4e};
/** Tile metres of a point `a` west along the deck from the head of the east stair and `b` to the north of it. */
const at=(a:number,b:number):Pt=>[-13549.8-.97945*a+.20169*b-I*512,-6015.4-.20169*a-.97945*b-J*512];
const EAST=-2.66,WEST=37.2,HALF=1.7,WIDE=2.4,EDGE=WIDE/2-.04;
/** Each stair: middle of the flight at the deck and of the one to the ground, both as metres along the deck. Then where the first leaves the
 * deck, both ends of the landing, and the foot, as metres to the north. */
const WINGS=[{high:-1.33,low:-3.93,head:-1.65,turn:-6.9,end:-9.2,foot:-1.6},{high:35.87,low:38.55,head:1.65,turn:6.7,end:9.05,foot:.45}];

const DECK='w175097837',STEPS:Record<string,number>={w175097850:0,w175097835:1};
/** The ground paths to the feet, and the end that has to meet them. */
const PATHS:Record<string,number>={w175097851:0,w1534268059:1};
const mine=(i:number,j:number)=>i===I&&j===J;
/** From the deck down one stair. */
const down=({high,low,head,turn,end,foot}:typeof WINGS[0])=>[at(high,head),at(high,(turn+end)/2),at(low,(turn+end)/2),at(low,foot)];

/** Call before anything is built from the tile. Safe to repeat on a cached tile. */
export function jurongTownHallWays(t:RawTile,roads:Road[]){
  if(!mine(t.i,t.j))return;
  t.over=t.over?.filter(q=>q.p[0]!==2789||q.p[1]!==1312);
  // The lamps along paths follow the raw list.
  for(const r of t.r??[])if(r.id in STEPS)r.br=1;
  for(let k=roads.length-1;k>=0;k--){
    const r=roads[k];
    if(r.id===DECK)roads.splice(k,1);
    // A corridor is never painted, but keeps path lamps and benches away.
    else if(r.id in STEPS){r.cls='corridor';r.pts=down(WINGS[STEPS[r.id]])}
    else if(r.id in PATHS){
      const n=PATHS[r.id],{low,foot}=WINGS[n],p=at(low,foot+(n?-.3:.3));
      const e=r.pts[n?r.pts.length-1:0];
      if(dist(e,p)>.01)r.pts=n?[...r.pts,p]:[p,...r.pts]
    }
  }
}

/** Every floor, for the planting to keep off. */
const floors:{line:Pt[];W:number}[]=[{line:[at(EAST,0),at(WEST,0)],W:HALF},...WINGS.map(w=>({line:down(w),W:WIDE/2}))];
/** May a tree stand here? In metres of the tile. */
export function jurongTownHallClear(i:number,j:number,u:number,v:number){
  return !mine(i,j)||!floors.some(({line,W})=>line.some((q,k)=>k>0&&segDist(u,v,line[k-1],q)<W+.8))
}

/** Where the Coast-to-Coast Trail passes from one side of the East West Line to the other between the Chinese Garden and Jurong East Central.
 * In island metres, along the mapped paths. */
const BELOW:Pt[][]=[
  [[-14011.07,-6520.49],[-14033.84,-6452.07]],
  [[-12975,-5776.7],[-12961.97,-5767.24],[-12956.58,-5763.96],[-12950.63,-5763.69],[-12936.86,-5764.92]],
  [[-12733.67,-5884.59],[-12680.06,-5955.07],[-12683.76,-5973.87],[-12684.63,-5977.73],[-12677.49,-5987.23],[-12664.3,-6004.3],
    [-12648.43,-6004.74],[-12637.23,-6009.11],[-12616.09,-6040.29]]
];
/** Would a column of the viaduct stand on the trail here? In metres of the tile. */
export function jurongTrail(i:number,j:number,u:number,v:number){
  const x=u+i*512,z=v+j*512;
  return x>-14040&&x<-12610&&BELOW.some(p=>p.some((q,k)=>k>0&&segDist(x,z,p[k-1],q)<2.3))
}

/** Draws the bridge and makes it solid. Returns what the planting has to keep off. `ground` is the surface as drawn. */
export function jurongTownHallBridge(i:number,j:number,pen:Pen,b:Batcher,w:World,ground:(x:number,z:number)=>number,green:number[]){
  if(!mine(i,j))return [];
  const v=([x,z]:Pt,y:number):V=>[x,y,z];
  const floor=(p:Pt[],y:number,depth:number)=>{
    b.prism(p,y-depth,y,'concrete',CONCRETE);w.addSurface(p,y,undefined,depth);
    b.prism(p,y+ROOF,y+ROOF+.12,'metal',0xb4b8b5);w.addSurface(p,y+ROOF+.12,undefined,.12)
  };
  /** A solid rail on the level, with the posts of the roof. */
  const rail=(y:number,...p:Pt[])=>{
    for(let k=1;k<p.length;k++){
      const [a,c]=[p[k-1],p[k]],n=Math.max(1,Math.ceil(dist(a,c)/1.4)),up=(t:number,o:number):V=>[lerp(a[0],c[0],t),y+o,lerp(a[1],c[1],t)];
      w.addWall(a,c,y-.2,y+RAIL,false);
      pen.use('metal',STEEL);
      for(const o of [RAIL,.78,.46,.14])pen.bar(up(0,o),up(1,o),o===RAIL?.03:.013,o===RAIL?.03:.013,o===RAIL?5:3);
      for(let m=0;m<=n;m++){pen.bar(up(m/n,0),up(m/n,RAIL),.025,.025,4);if(m%2===0)pen.pole(...up(m/n,0),ROOF,.045,.045,6)}
    }
  };
  const pier=(p:Pt,top:number,r:number)=>{
    const y=ground(...p);
    pen.use('concrete',0xaaa599).pole(p[0],y-.4,p[1],top-y+.4,r,r,10);w.addPost(p[0],p[1],r+.03,y-1,top)
  };
  /** A flight from its foot up to its head, under a roof that slopes with it. */
  const stairs=(a:Pt,c:Pt,y0:number,y1:number)=>{
    flight(pen,w,ground,a,c,y0,y1,WIDE,false,FINISH);
    pen.use('metal',0xb4b8b5).beam(v(a,y0+ROOF+.12),v(c,y1+ROOF+.12),WIDE,.12);
    w.addStrip([a,c],WIDE,[y0+ROOF+.12,y1+ROOF+.12],.12);
    const l=dist(a,c),n=Math.ceil(l/3),x=(c[1]-a[1])/l*EDGE,z=(c[0]-a[0])/l*EDGE;
    pen.use('metal',0x8d9294);
    for(let k=0;k<=n;k++)for(const s of [-1,1])
      pen.pole(lerp(a[0],c[0],k/n)-x*s,lerp(y0,y1,k/n),lerp(a[1],c[1],k/n)+z*s,ROOF,.045,.045,6)
  };

  floor([at(EAST,-HALF),at(WEST,-HALF),at(WEST,HALF),at(EAST,HALF)],TOP,SLAB);
  const e=HALF-.04,[E,W]=WINGS;
  rail(TOP,at(E.high-EDGE,-e),at(EAST+.04,-e),at(EAST+.04,e),at(W.high-EDGE,e));
  rail(TOP,at(W.high+EDGE,e),at(WEST-.04,e),at(WEST-.04,-e),at(E.high+EDGE,-e));
  const walks=[{line:floors[0].line,ys:[TOP,TOP],W:HALF}];
  for(const [n,{high,low,head,turn,end,foot}] of WINGS.entries()){
    const out=n?1:-1,g=ground(...at(low,foot))+.02,first=Math.abs(turn-head),second=Math.abs(turn-foot);
    const Y=lerp(g,TOP,second/(first+second)),inner=high-out*(EDGE+.04),outer=low+out*(EDGE+.04),lip=end-out*.04;
    stairs(at(high,turn),at(high,head),Y,TOP);
    stairs(at(low,foot),at(low,turn),g,Y);
    floor([at(inner,turn),at(outer,turn),at(outer,end),at(inner,end)],Y,THIN);
    rail(Y,at(high-out*EDGE,turn),at(high-out*EDGE,lip),at(low+out*EDGE,lip),at(low+out*EDGE,turn));
    rail(Y,at(high+out*EDGE,turn),at(low-out*EDGE,turn));
    // Clear of the park connector that bends round the corner of the west landing.
    for(const a of [high+out*.3,low+out*.8])pier(at(a,end-out*.6),Y-THIN,.2);
    walks.push({line:down(WINGS[n]),ys:[TOP,Y,Y,g],W:WIDE/2})
  }
  // Between the railing and the guard rail of the median, and on both pavements clear of the paths.
  for(const [a,c] of [[-1.9,.8],[3.62,0],[17.5,0],[30.95,0],[36.6,-.4]])pier(at(a,c),TOP-SLAB,a===17.5||a===30.95?.3:.24);
  bedokDetail(pen,green,{line:[at(1.2,0),at(33.4,0)],ys:[TOP,TOP],W:HALF+.1});
  return walks
}
