import type {Batcher} from '../core/batch';
import {box,lerp,offsetLine,segDist} from '../core/geo';
import type {Pt,RegionData} from '../core/types';
import type {Cut} from './cutDeck';
import {Pen,type V} from './pen';
import {gridHeight} from './terrain';

/* Pedestrian underpasses below a road at grade, such as those of East Coast Parkway. The survey has the road for the ground, so its lanes,
   kerbs, rails and lamps stay where they are. The passage is cut in below them and a lid at the old height closes the ground again,
   except over the open ramps. World metres, except where it says tile. */
export interface Subway{
  name:string;
  /** Corners as x, z and floor. The first and the last lie on the ground. The sea is a plane at 0 below the whole island: stay above it. */
  path:[number,number,number][];
  /** The first and last corner of the covered part. */
  roof:[number,number];
  /** Half the clear width. */
  half:number;
  /** Legs built as stairs, by the number of the corner they end at. Risers are about 15 cm, or say how many: [corner, risers]. */
  flights?:(number|[number,number])[];
  /** Mapped as buildings, but only roofs over a ramp. */
  shelters?:string[];
  /** Mapped as buildings too, but on a slope where a level roof would come down to the ramp. Drawn anew: the corners of the middle line, each with
      the height of the underside. */
  roofs?:{/** None if the map lacks it. */id?:string;half:number;line:[number,number,number][]}[];
  /** Mapped paths that would lead past a ramp: a run of corners as mapped, and what takes its place. */
  ways?:Record<string,[Pt[],Pt[]]>;
  /** Paths at ground level that the map lacks. */
  approach?:Pt[][];
  /** Flights or ramps that leave through a side wall. Each begins 40 cm inside the clear width, square to the wall, where
      this floor is open and level. Its second corner lies 8 cm beyond the clear width, 2 cm inside the drawn floor, so that no crack is left. */
  arms?:Pick<Subway,'path'|'half'|'flights'|'approach'>[];
}
/* The lines are OpenStreetMap's. LTA's survey and OneMap have both passages too, up to 14 m further east or west, and give the ends.
   Judged: the clear width, the depth, the gradients and the exact place of the portals. */
export const SUBWAYS:Subway[]=[
  // w488761339 with w866520176, on the Coast-to-Coast Trail below Upper Thomson Road. The roof also carries the Upper Thomson Park Connector
  // at the west end. An aerial photo has the roofs at the bus stop and over the east mouth. LTA's outline of 2011, 5 m wide, lies 40 m further south, where the photo
  // shows nothing. The west ramp follows w488761338 and w184563987. Judged: the slopes, for the height survey has no lower ground at either
  // mouth, and the turn of the east ramp, which stays clear of the pavement and the kerb.
  // The first arm is w866520175, 20 steps as counted for the map. The second is w866523301 and w866523303 from the bus stop. The map calls them
  // steps with a wheelchair ramp. They are 53 m long for a drop of 2.5 m, and the photo has one long roof with a slit between two lanes. So it is a
  // ramp of 1 in 17 that turns back once. Where its steps lie is unknown. The roofs are the photo's, their height is judged.
  // The portals stand where the arms meet an open, level floor.
  {name:'Upper Thomson Road',half:2,roof:[3,6],path:[[-1991.49,-6745.5,14.66],[-1991.49,-6755.1,13.74],[-1972.3,-6753.5,11.87],[-1968.5,-6753.2,11.87],
    [-1962.17,-6752.69,11.74],[-1922.17,-6750.18,11.09],[-1911,-6749.69,10.85],[-1907.4,-6749.53,10.85],[-1899.2,-6749.17,11.67],[-1898.65,-6759.3,12.69]],
    ways:{w488761340:[[[-1906.9,-6749.5],[-1889.9,-6747.9]],[[-1889.9,-6747.9]]],
      w866520175:[[[-1971,-6739.8],[-1970.5,-6753.3]],[[-1971,-6739.8],[-1969.5,-6742.3],[-1970.9,-6743.4],[-1970.7,-6750.7],[-1970.5,-6753.3]]],
      w866523301:[[[-1912.7,-6751.6],[-1913.7,-6775.1]],[[-1912.3,-6752],[-1913.2,-6775.2]]],
      w866523302:[[[-1912.7,-6751.6]],[[-1912.3,-6752]]],
      w866523303:[[[-1913.7,-6775.1],[-1909.7,-6775.5],[-1909.3,-6749.6]],[[-1913.2,-6775.2],[-1909.6,-6775.4],[-1909.2,-6749.6]]]},
    approach:[[[-1898.65,-6759.3],[-1898.5,-6761.4],[-1894.2,-6762.2]]],
    roofs:[{half:1.6,line:[[-1912.6,-6750.4,15.7],[-1913.3,-6777.9,15.7]]},{half:1.6,line:[[-1908.85,-6752.4,15.7],[-1909.5,-6777.9,15.7]]},
      {half:.3,line:[[-1911.24,-6771.5,15.7],[-1911.4,-6777.9,15.7]]},{half:2.8,line:[[-1910.9,-6749.68,15.4],[-1900,-6749.2,15.4]]}],
    arms:[{half:1,flights:[[3,20]],path:[[-1970.63,-6751.76,11.87],[-1970.66,-6751.28,11.87],[-1970.71,-6750.67,11.87],[-1970.86,-6744.3,14.14],[-1970.9,-6743.4,14.14]],
      approach:[[[-1970.9,-6743.4],[-1969.5,-6742.3],[-1968.9,-6740.1]]]},
    {half:1.1,path:[[-1909.13,-6751.21,10.85],[-1909.11,-6751.69,10.85],[-1909.08,-6752.41,10.85],[-1909.6,-6774.1,12.115],[-1909.63,-6775.4,12.115],
      [-1913.2,-6775.2,12.115],[-1913.17,-6773.9,12.115],[-1912.3,-6752.9,13.34],[-1912.28,-6752,13.35]],
      approach:[[[-1912.28,-6752],[-1912.4,-6749.5],[-1912.4,-6747.2],[-1911,-6745.5]]]}]},
  // w787942238, below both bridges of Pan-Island Expressway. Kheam Hock Road goes through beside it, but the map leaves the road out there and
  // it stays as it was. LTA's kerb is up to 1 m nearer than the mapped path, so the south ramp lies that much further west, on the lawn.
  // Judged: the depth, which leaves 2.2 m below the lowest girder, and where the ramps begin.
  {name:'Kheam Hock Road',half:1.3,roof:[3,4],path:[[-4046.65,-4996.3,18.79],[-4050.2,-5013.5,17.28],[-4051.1,-5026,16.2],[-4049.19,-5032,15.65],
    [-4035.75,-5076.2,15.65],[-4027.92,-5107,18.5]],
    ways:{w787942237:[[[-4048.21,-5032.94],[-4050.46,-5023.26],[-4049.46,-5014.75]],[[-4049.19,-5032],[-4051.1,-5026],[-4050.2,-5013.5]]],
      w787942238:[[[-4036.23,-5074.26],[-4048.21,-5032.94]],[[-4035.75,-5076.2],[-4049.19,-5032]]],
      w1532734767:[[[-4036.23,-5074.26]],[[-4035.75,-5076.2]]]}},
  // w1215499882 and w1215499880. The north ramp keeps 4 m from the expressway rail, 3 to 4 m north of w1215499881 and within 1.4 m of LTA's
  // footpath. The south ramp is 11 m longer than mapped, as far as the wall in the aerial photo. The path to the park starts at its top.
  {name:'Mandarin Gardens',half:2,roof:[2,3],path:[[7536.1,-2260.08,2.6],[7579.19,-2272.11,.28],[7579.84,-2269.7,.15],[7595.09,-2213.3,.5],
    [7596.02,-2209.87,.81],[7620.2,-2216.19,2.97]],
    ways:{w1215499881:[[[7534.67,-2256.5],[7580.13,-2268.61],[7580.31,-2267.96]],[[7532.8,-2262.3],[7534.1,-2260.2],[7536.1,-2260.08]]],
      w1215499912:[[[7610.07,-2213.54]],[[7620.2,-2216.19],[7621.3,-2215.6],[7620.6,-2212.6]]]}},
  // w180910354. The ramps lie below the two roofs that the map has as buildings, up to 5 m from the mapped line. Wider than the others, for
  // it is shared with bicycles: LTA's outline is 7 m wide and the roofs 5 to 9 m.
  {name:'Bedok',half:2.5,roof:[2,3],path:[[11399.31,-3347.84,5.04],[11439.55,-3363.92,4],[11442.02,-3357.96,3.9],[11467.5,-3296.65,4.35],
    [11470.4,-3289.67,4.94],[11426.85,-3272.05,8.58]],
    roofs:[{id:'w180910678',half:4.4,line:[[11399.8,-3346.6,7.7],[11441.8,-3363.4,8.8]]},
      {id:'w174717981',half:3.1,line:[[11426.85,-3272.05,11.2],[11468.2,-3288.8,9.8]]},
      {id:'w174717981',half:2.7,line:[[11467.7,-3297,9.8],[11472.76,-3284.72,9.8]]}],
    ways:{w46821374:[[[11419.65,-3362.04]],[[11386,-3348.25],[11393.5,-3348.6],[11399.31,-3347.84]]],
      w180910358:[[[11428.44,-3269.33]],[[11428.9,-3267.4],[11425.6,-3269.2],[11425.1,-3271.3],[11426.85,-3272.05]]]}},
  // w44133230. LTA and OneMap take it below East Coast Park Service Road as well, to the L-shaped roof that the map has as a building.
  // The west ramp follows w129896050.
  {name:'Amber Gardens',half:2,roof:[2,4],shelters:['w174717977'],path:[[4982.3,-1509.19,3.8],[5017.47,-1517.53,.8],[5020.13,-1510.01,.15],
    [5034.33,-1469.87,.15],[5036,-1453.9,.15],[5036.5,-1449.6,.5],[5018.73,-1442.57,2.05],[5022,-1433.8,2.83],[5021.2,-1429,3.22]]},
  // w44133236 and, for the south ramp, w166876663. It ends before the zebra crossing on the service road. Aerial photos show a roof over a
  // ramp west of the mapped north end, and LTA's footpath leads to its far end.
  {name:'Meyer Road',half:2,roof:[2,3],path:[[4219.6,-1232.6,2.6],[4237.47,-1234.08,1.1],[4240.87,-1223.3,.15],
    [4254.77,-1179.2,.15],[4257.32,-1171.1,.95],[4262.9,-1155.8,2.5]],
    approach:[[[4243.5,-1236.03],[4238.2,-1238.9],[4218,-1236.9],[4216.3,-1234.6],[4216.6,-1232.35],[4219.6,-1232.6]]]},
  // w99301115. Both ends are judged: only 14 m of path lie between the junction and the mapped north portal, too short for a ramp. The south
  // stairs start beyond the pavement and the path that meet at the mapped end, and keep 40 cm clear of a post.
  {name:'Marine Parade',half:2,roof:[4,6],flights:[2,8],path:[[5756.02,-1782.8,2.56],[5756.18,-1782.22,2.56],[5757.5,-1777.61,.15],[5757.67,-1777.03,.15],
    [5758.11,-1775.91,.15],[5788.17,-1698.67,.15],[5789.31,-1696.22,.15],[5789.48,-1695.86,.15],[5791.89,-1690.69,3],[5792.14,-1690.15,3]],
    approach:[[[5793.05,-1688.6],[5795.6,-1690.6],[5796.1,-1698.2],[5797.6,-1701]]]},
  // w116687147. The south stairs are w181530568, moved 60 cm to clear the pavement. The north ones follow w181453967.
  {name:'Marine Terrace',half:2,roof:[4,5],flights:[2,7],path:[[6440.89,-1958.18,3],[6441.27,-1958.21,3],[6446.95,-1958.7,.15],[6449.64,-1958.93,.15],
    [6450.97,-1955.8,.15],[6475.44,-1898.01,.15],[6475.55,-1897.73,.15],[6477.25,-1893.58,2.51],[6477.45,-1893.1,2.51]]},
  // w482508414 and its steps, w482508413 and w482508415, all on their mapped corners. The path that loops round the north stairs keeps the
  // cut from being wider. Judged: 17 cm risers, which take each flight down far enough for a roof from its mapped foot, half a metre further in at
  // the south for headroom below its edge, and the slopes inside.
  {name:'Katong Park',half:1.5,roof:[1,4],flights:[[1,16],[6,14]],path:[[3562.8,-1242.36,5.47],[3562.74,-1237.84,2.75],[3563.89,-1215,2.5],
    [3566.95,-1154.4,2.5],[3567.39,-1145.5,3.06],[3567.42,-1144.98,3.09],[3567.85,-1141.55,5.5]]},
  // w116687162 with the ramps w773649278 and w773649276. The north ramp is 7.2 m further from the road than mapped and keeps the
  // surface path w723582796 whole. LTA's survey 50261 also ends north of that path. The two short exits opposite the ramps are left out.
  {name:'Lagoon View',half:1.5,roof:[2,3],path:[[8378.4,-2576.48,2.98],[8352.4,-2569.23,.4],[8352.86,-2567.64,.4],
    [8368.51,-2514.32,.4],[8368.97,-2512.74,.4],[8346.05,-2506.27,2.65],[8347.03,-2502.86,2.99]],
    approach:[[[8378.4,-2576.48],[8379.84,-2576.88],[8380.7,-2573.81]]]},
  // w159359173, w159359174 and w116582663, with the three rows of w844469874 between the park connector and the guard rail, where LTA's
  // survey 50259 has a block 7 m wide. Its passage is 2.65 m wide. The
  // tunnel is straight, at most 0.3 m off the mapped corners. The arm is the steps w116582664, within 0.2 m of their line. LTA's outline has a block
  // in the same place, in line with the tunnel. Judged: 17 risers of 15 cm. The floor is level where they meet the ramp.
  {name:'Bayshore',half:1.3,roof:[7,8],path:[[9207.4,-2813.29,2.98],[9229,-2819.96,2.24],[9229.94,-2816.9,2.13],[9208.35,-2810.24,1.39],
    [9209.29,-2807.18,1.29],[9233.52,-2814.66,.4],[9235.14,-2815.16,.4],[9235.53,-2813.76,.4],
    [9252.81,-2752.47,.4],[9253.62,-2749.59,.55],[9256.55,-2729.7,1.6],[9266.22,-2704.35,3]],
    approach:[[[9205.37,-2815.8],[9206.25,-2812.93],[9207.4,-2813.29]]],
    arms:[{half:1.3,flights:[2],path:[[9234.87,-2816.02,.4],[9234.73,-2816.48,.4],[9233.23,-2821.35,2.98],[9233.05,-2821.94,2.97]],
      approach:[[[9233.05,-2821.94],[9232.69,-2823.09]]]}]}
];
/** Between the lid and the ceiling. A real slab is thicker, but there is only 2.5 m from the sea to the road. */
const SLAB=.2;
/** Beside the passage the lid is solid ground, so that the hollow below it is never a place to stand. */
const EARTH=5;
/** The drawn ground stays this far below the floor. */
const BED=.06;
/** No square of the 4 m grid further than this from the clear width can sink. */
const MARGIN=12;
/** Metres of run in a riser, as at the other stairs that are walked tread by tread. */
const RUN=.06;
/** How many risers the leg that ends at corner `k` has. None on a ramp. */
function risers({flights,path}:Subway,k:number){
  const f=flights?.find(e=>(typeof e==='number'?e:e[0])===k);
  return f===undefined?0:typeof f==='number'?Math.max(1,Math.round(Math.abs(path[k][2]-path[k-1][2])/.15)):f[1]
}
const WALL=0xb9b4a6,TRIM=0x9d998f,FLOOR=0xa39f94;

interface Bay{l:[Pt,Pt];r:[Pt,Pt];y:[number,number];roof:boolean;/** On stairs, the height of a riser. */rise:number}
interface Site extends Subway{line:Pt[];ys:number[];bounds:ReturnType<typeof box>;/** The passage this one is an arm of. */trunk?:Site;branches:Site[]}
const place=(s:Subway,trunk?:Site):Site=>{
  const line=s.path.map(([x,z]):Pt=>[x,z]),b=box(line),m=s.half+MARGIN;
  return {...s,line,ys:s.path.map(p=>p[2]),bounds:{x0:b.x0-m,z0:b.z0-m,x1:b.x1+m,z1:b.z1+m},trunk,branches:[]}
};
const sites:Site[]=SUBWAYS.flatMap(s=>{
  const site=place(s);
  // An arm is dug, floored and walled like any other passage, all of it open.
  site.branches=(s.arms??[]).map(a=>place({...a,name:s.name,roof:[a.path.length-1,a.path.length-1]},site));
  return [site,...site.branches]
});
// Wheels ask this even when they are far from the parkway. Keep the common
// case free of allocations and never recompute a site's excavation per axle.
const byColumn=new Map<number,Map<number,Site[]>>(),none:Site[]=[];
for(const site of sites){
  const b=site.bounds;
  for(let i=Math.floor(b.x0/512);i<=Math.floor(b.x1/512);i++){
    let col=byColumn.get(i);
    if(!col)byColumn.set(i,col=new Map());
    for(let j=Math.floor(b.z0/512);j<=Math.floor(b.z1/512);j++){
      const row=col.get(j);
      if(row)row.push(site);else col.set(j,[site])
    }
  }
}
const on=(i:number,j:number)=>byColumn.get(i)?.get(j)??none;

/** The passage in pieces of a metre. Both edges are divided alike, so the inside of a bend does not fold over. */
function bays(s:Site,half:number){
  const {line,ys,roof}=s;
  const L=offsetLine(line,-half),R=offsetLine(line,half),out:Bay[]=[];
  for(let k=1;k<line.length;k++){
    const n=Math.ceil(Math.hypot(line[k][0]-line[k-1][0],line[k][1]-line[k-1][1]));
    const at=(e:Pt[],t:number):Pt=>[lerp(e[k-1][0],e[k][0],t),lerp(e[k-1][1],e[k][1],t)],y=(t:number)=>lerp(ys[k-1],ys[k],t);
    const steps=risers(s,k),rise=steps&&Math.abs(ys[k]-ys[k-1])/steps;
    for(let q=0;q<n;q++)out.push({l:[at(L,q/n),at(L,(q+1)/n)],r:[at(R,q/n),at(R,(q+1)/n)],y:[y(q/n),y((q+1)/n)],roof:k>roof[0]&&k<=roof[1],
      rise})
  }
  return out
}
/** The floor along the line, tread by tread on stairs: how far along leg `k` each point lies, and its height. */
function treads(s:Site){
  const {line,ys}=s;
  const out:{k:number;t:number;y:number}[]=[{k:1,t:0,y:ys[0]}];
  for(let k=1;k<line.length;k++){
    const n=risers(s,k);
    if(n){
      const l=Math.hypot(line[k][0]-line[k-1][0],line[k][1]-line[k-1][1]),down=ys[k]<ys[k-1],e=RUN/l;
      // The first riser begins at the upper end and the last tread ends at the foot.
      for(let q=0;q<n;q++){
        if(down){const y=lerp(ys[k-1],ys[k],(q+1)/n);out.push({k,t:q/n+e,y});if(q<n-1)out.push({k,t:(q+1)/n,y})}
        else{const y=lerp(ys[k-1],ys[k],q/n);out.push({k,t:(q+1)/n-e,y});if(q<n-1)out.push({k,t:(q+1)/n,y:lerp(ys[k-1],ys[k],(q+1)/n)})}
      }
    }
    out.push({k,t:1,y:ys[k]})
  }
  return out
}
/** One four-sided piece to each leg, at a distance from the line. */
function legs({line,roof}:Site,half:number,covered:boolean){
  const L=offsetLine(line,-half),R=offsetLine(line,half),out:Pt[][]=[];
  for(let k=1;k<line.length;k++)if((k>roof[0]&&k<=roof[1])===covered)out.push([L[k-1],L[k],R[k],R[k-1]]);
  return out
}
const corner=(a:number,b:number)=>a*1e5+b;
/** Every corner of the 4 m grid that must sink, counted from the middle of the island, with the lowest floor in the squares around it. */
const beds=new Map<Site,Map<number,number>>();
function sunk(s:Site){
  let m=beds.get(s);
  if(m)return m;
  beds.set(s,m=new Map());
  // A step may sit one riser below its slope, but never below the
  // lowest tread. Digging deeper can expose the sea through a landing.
  const n=Math.ceil(s.half*2),lowest=Math.min(...s.ys);
  for(const {l,r,y,rise} of bays(s,s.half+.25))for(let a=0;a<=2;a++)for(let b=0;b<=2*n;b++){
    const p=(k:0|1)=>lerp(lerp(l[0][k],l[1][k],a/2),lerp(r[0][k],r[1][k],a/2),b/(2*n)),h=Math.max(lowest,lerp(y[0],y[1],a/2)-rise)-BED;
    const u=Math.floor(p(0)/4),v=Math.floor(p(1)/4);
    for(const o of [corner(u,v),corner(u+1,v),corner(u,v+1),corner(u+1,v+1)])m.set(o,Math.min(m.get(o)??1e9,h))
  }
  return m
}
/** Is the ground of this square lower than it looks? */
const hollow=(m:ReadonlyMap<number,number>,x:number,z:number)=>{
  const u=Math.floor(x/4),v=Math.floor(z/4);
  return m.has(corner(u,v))||m.has(corner(u+1,v))||m.has(corner(u,v+1))||m.has(corner(u+1,v+1))
};

/** Splits a convex piece along the line from a to b: what lies to its left, then what lies to its right. */
function halves(p:Pt[],a:Pt,b:Pt){
  const side=([x,z]:Pt)=>(b[0]-a[0])*(z-a[1])-(b[1]-a[1])*(x-a[0]),out:[Pt[],Pt[]]=[[],[]];
  p.forEach((q,k)=>{
    const e=p[(k+1)%p.length],s=side(q),t=side(e);
    if(s>=0)out[0].push(q);
    if(s<=0)out[1].push(q);
    if(s*t<0){const m:Pt=[lerp(q[0],e[0],s/(s-t)),lerp(q[1],e[1],s/(s-t))];out[0].push(m);out[1].push(m)}
  });
  return out
}
// Work in the 2 m cell's coordinates to retain narrow corners far from the origin.
function size(p:Pt[]){
  const [x,z]=p[0];let area=0;
  for(let k=2;k<p.length;k++)area+=(p[k-1][0]-x)*(p[k][1]-z)-(p[k][0]-x)*(p[k-1][1]-z);
  return area/2
}
/** Cuts one convex piece out of others. */
function carve(pieces:Pt[][],by:Pt[]){
  const ring=size(by)>0?by:[...by].reverse(),inside:Pt[][]=[],outside:Pt[][]=[];
  for(let p of pieces){
    for(let k=0;k<ring.length&&p.length>2;k++){
      const [keep,off]=halves(p,ring[k],ring[(k+1)%ring.length]);
      if(off.length>2&&Math.abs(size(off))>1e-9)outside.push(off);
      p=keep
    }
    if(p.length>2&&Math.abs(size(p))>1e-9)inside.push(p)
  }
  return {inside,outside}
}

interface Walls{
  addWall(a:Pt,b:Pt,y0:number,y1:number,cam:boolean):void;
  addPost(x:number,z:number,r:number,y0:number,y1:number):void;
  addStrip(line:Pt[],width:number,ys:number[],thickness?:number,bends?:'split'):void
}
/** Digs the drawn and walked ground `H` of a tile out along its passages, builds them and closes the ground above. */
export function pedestrianSubway(i:number,j:number,H:Float32Array,b:Batcher,w:Walls):Cut|undefined{
  const here=on(i,j);
  if(!here.length)return;
  const X=i*512,Z=j*512,was=H.slice(),y=([x,z]:Pt)=>gridHeight(was,x-X,z-Z),tile=([x,z]:Pt):Pt=>[x-X,z-Z];
  const mine=(x:number,z:number)=>x>=X&&x<X+512&&z>=Z&&z<Z+512;
  const dug=new Map<number,number>();
  for(const s of here)for(const [o,h] of sunk(s)){
    const v=((o%1e5)+1e5)%1e5,c=v>5e4?v-1e5:v,a=(o-c)/1e5-i*128,e=c-j*128;
    if(a<0||e<0||a>128||e>128)continue;
    const k=e*129+a;
    if(h<was[k]-.001){H[k]=Math.min(H[k],h);dug.set(o,h)}
  }
  const top:number[]=[],depths:number[]=[],pen=new Pen();
  // A bend can cut one side of a roof edge in two. Split the other side
  // at exactly that corner before Float32 rounding pulls the faces apart.
  const triangle=(a:Pt,c:Pt,e:Pt,depth:number,corners:Pt[])=>{
    const turn=(c[1]-a[1])*(e[0]-a[0])-(c[0]-a[0])*(e[1]-a[1]);
    if(Math.abs(turn)<1e-9)return;
    if(turn<0)[c,e]=[e,c];
    if(corners.length)for(const [u,v,w] of [[a,c,e],[c,e,a],[e,a,c]]){
      const dx=v[0]-u[0],dz=v[1]-u[1],l=Math.hypot(dx,dz);
      if(!dx||!dz)continue;
      for(const p of corners){
        const x=p[0]-u[0],z=p[1]-u[1],along=x*dx+z*dz;
        if(along<=1e-9*l||along>=l*l-1e-9*l||Math.abs(x*dz-z*dx)>1e-9*l)continue;
        // Nearly collinear triangles can put the opposite vertex within
        // roundoff of the edge. Only unused cuts can subdivide it.
        if(p===w)continue;
        const rest=corners.filter(q=>q!==p&&q!==a&&q!==c&&q!==e);
        triangle(u,p,w,depth,rest);
        triangle(p,v,w,depth,rest);
        return
      }
    }
    for(const q of [a,c,e]){
      const g=(u:number,v:number)=>y([q[0]+u,q[1]+v]),nx=(g(-2,0)-g(2,0))/4,nz=(g(0,-2)-g(0,2))/4,n=Math.hypot(nx,1,nz);
      top.push(q[0]-X,y(q),q[1]-Z,nx/n,1/n,nz/n)
    }
    depths.push(depth)
  };
  const open=here.flatMap(s=>legs(s,s.half,false)),covered=here.flatMap(s=>legs(s,s.half,true));
  for(let v=0;v<512;v+=4)for(let u=0;u<512;u+=4){
    if(!hollow(dug,X+u,Z+v))continue;
    for(const a of [0,2])for(const c of [0,2]){
      const x=X+u+a,z=Z+v+c;
      let rest:Pt[][]=[[[x,z],[x+2,z],[x+2,z+2],[x,z+2]]];
      for(const q of open)rest=carve(rest,q).outside;
      const slabs:Pt[][]=[];
      for(const q of covered){
        const {inside,outside}=carve(rest,q);
        slabs.push(...inside);
        rest=outside
      }
      const pieces=slabs.concat(rest),corners=pieces.length>1?pieces.flat():[];
      pieces.forEach((p,n)=>{
        for(let k=2;k<p.length;k++)triangle(p[0],p[k-1],p[k],n<slabs.length?SLAB:EARTH,corners)
      })
    }
  }
  for(const s of here)build(s,pen,w,y,tile,mine);
  pen.flush(b);
  return {cover:top.length?{top:Float32Array.from(top),depth:EARTH,depths:Float32Array.from(depths)}:undefined,clear:(u,v)=>!hollow(dug,u+X,v+Z)}
}

/** Walls end where an arm meets its trunk: what is left of the way from a to b, as parts of it. */
function standing(s:Site,a:Pt,b:Pt,beyond:number){
  let left:[number,number][]=[[0,1]];
  // A trunk's wall keeps a jamb of 15 mm, for the walls of an arm lie along its outline.
  const doors=s.trunk?[...legs(s.trunk,s.trunk.half+beyond,false),...legs(s.trunk,s.trunk.half+beyond,true)]:s.branches.flatMap(q=>legs(q,q.half-.015,false));
  for(const d of doors){
    const t=span(a,b,d);
    if(t)left=left.flatMap(([u,v]):[number,number][]=>[[u,Math.min(v,t[0])],[Math.max(u,t[1]),v]]).filter(([u,v])=>v-u>.01)
  }
  return left
}
function build(s:Site,pen:Pen,w:Walls,y:(p:Pt)=>number,tile:(p:Pt)=>Pt,mine:(x:number,z:number)=>boolean){
  const {line,ys,half,roof}=s,v=(p:Pt,h:number):V=>{const [a,c]=tile(p);return [a,h,c]},n=line.length-1,local=line.map(tile);
  // The walked floor laps under the lid at the sides and, by the 30 cm a plain strip runs on, over it at both ends. An exact joint has cracks.
  const floor=treads(s),on=(e:Pt[],{k,t}:{k:number;t:number}):Pt=>[lerp(e[k-1][0],e[k][0],t),lerp(e[k-1][1],e[k][1],t)];
  w.addStrip(floor.map(q=>on(local,q)),2*half+.04,floor.map(q=>q.y),undefined,'split');
  for(const [k,to] of [[0,1],[n,n-1]]){
    // Not beyond the first riser of a flight, or the strip would hang over the treads.
    // Nor past a short landing with a flight behind it: the strip runs on by 30 cm.
    const l=Math.hypot(line[to][0]-line[k][0],line[to][1]-line[k][1]),stairs=risers(s,Math.max(k,to)),next=k?n-1:2;
    const t=(stairs?RUN:next<=n&&next>0&&risers(s,next)?Math.min(.4,Math.max(.02,l-.3)):.4)/l;
    w.addStrip([local[k],[lerp(local[k][0],local[to][0],t),lerp(local[k][1],local[to][1],t)]],2*half,[ys[k],lerp(ys[k],ys[to],stairs?1/stairs:t)])
  }
  const middle=(q:Bay):Pt=>[(q.l[0][0]+q.r[1][0])/2,(q.l[0][1]+q.r[1][1])/2];
  const shared=s.trunk?legs(s.trunk,s.trunk.half+.1,false):[];
  bays(s,half+.1).forEach((q,k)=>{
    const {l,r,y:h}=q;
    if(q.rise||!mine(...middle(q))||shared.some(p=>span(middle(q),middle(q),p)))return;
    pen.use('concrete',k%4?FLOOR:0x9a968b,false).flat(v(l[0],h[0]),v(r[0],h[0]),v(r[1],h[1]),v(l[1],h[1]))
  });
  if(s.flights){
    const L=offsetLine(line,-half-.1),R=offsetLine(line,half+.1),A=offsetLine(line,-half+.07),B=offsetLine(line,half-.07);
    for(let q=1;q<floor.length;q++){
      const b=floor[q],a=floor[q-1].k===b.k?floor[q-1]:{...b,t:0,y:ys[b.k-1]};
      if(!risers(s,b.k)||!mine(...on(line,{k:b.k,t:(a.t+b.t)/2})))continue;
      const riser=Math.abs(a.y-b.y)>.01;
      pen.use('concrete',riser?0x8b877d:FLOOR,false).flat(v(on(L,a),a.y),v(on(R,a),a.y),v(on(R,b),b.y),v(on(L,b),b.y));
      if(!riser)continue;
      // A pale edge on the tread above.
      const up=a.y>b.y?a:b,d=(a.y>b.y?-1:1)*.05/Math.hypot(line[b.k][0]-line[b.k-1][0],line[b.k][1]-line[b.k-1][1]),e={k:b.k,t:up.t+d};
      if(e.t>0&&e.t<1)pen.use('concrete',0xcfcabb,false).flat(...[on(L,up),on(R,up),on(R,e),on(L,e)].map(p=>v(p,up.y+.004)) as [V,V,V,V])
    }
    // Handrails on both walls.
    pen.use('metal',0x8f9495,false);
    for(let k=1;k<=n;k++)if(risers(s,k)&&mine(...on(line,{k,t:.5})))for(const e of [A,B])pen.bar(v(e[k-1],ys[k-1]+.9),v(e[k],ys[k]+.9),.022)
  }
  const inner=bays(s,half),back=bays(s,half+.12);
  let run=0;
  inner.forEach((q,k)=>{
    // The ground of another tile is unknown here, so each tile has the walls and the ceiling of its own part.
    if(!mine(...middle(q)))return;
    if(q.roof){
      // The ceiling, from both ends of the slab so that the road's own fall stays above it.
      const c=(p:Pt)=>v(p,y(p)-SLAB),f=[c(q.l[0]),c(q.r[0]),c(q.r[1]),c(q.l[1])];
      pen.use('backlit',0xc9c6bc,false).quad(f[3],f[2],f[1],f[0]);
      if(run++%4===1){
        const [a,e]=[0,1].map((o):Pt=>[(q.l[o][0]+q.r[o][0])/2,(q.l[o][1]+q.r[o][1])/2]);
        const low=Math.min(y(a),y(e))-SLAB;
        pen.use('emissive',0xeef3ff,false).beam(v(a,low+.02),v(e,low+.02),.16,.07)
      }
    }
    for(const side of ['l','r'] as const){
      const [a,c]=q[side],[e,f]=back[k][side],up=[y(a),y(c)],deep=Math.max(up[0]-q.y[0],up[1]-q.y[1]);
      if(q.roof){
        pen.use('backlit',k%6?WALL:0xaca797,false).beam(v(e,up[0]-SLAB+.04),v(f,up[1]-SLAB+.04),.24,deep+.2);
        w.addWall(tile(a),tile(c),Math.min(...q.y)-.5,Math.min(...up)-SLAB,true);
        continue
      }
      if(deep<.12)continue;
      const part=(g:Pt,h:Pt,t:number):Pt=>t===0?g:t===1?h:[lerp(g[0],h[0],t),lerp(g[1],h[1],t)],rise=(t:number)=>t===0?up[0]:t===1?up[1]:lerp(up[0],up[1],t);
      for(const [t,o] of standing(s,e,f,.24))pen.use('concrete',TRIM).beam(v(part(e,f,t),rise(t)+.1),v(part(e,f,o),rise(o)+.1),.24,deep+.4);
      const solid=standing(s,a,c,.01);
      for(const [t,o] of solid)w.addWall(tile(part(a,c,t)),tile(part(a,c,o)),Math.min(...q.y)-.5,Math.max(...up)+.1,true);
      if(deep<.45)continue;
      // A steel rail on the coping.
      for(const [t,o] of solid)w.addWall(tile(part(a,c,t)),tile(part(a,c,o)),Math.min(...up)-.1,Math.max(...up)+1.2,false);
      pen.use('metal',0x8f9495,false);
      for(const [t,o] of standing(s,e,f,.12)){
        const g=part(e,f,t);
        for(const h of [1.2,.85,.5])pen.bar(v(g,rise(t)+h),v(part(e,f,o),rise(o)+h),h>1?.03:.016);
        // Every other metre, and where an arm's rail meets the trunk's.
        if(t?s.trunk:k%2===0){const [px,pz]=tile(g);pen.pole(px,rise(t),pz,1.2,.026)}
      }
    }
  });
  // The outside of each bend, where two square ends meet.
  const L=offsetLine(line,-half-.12),R=offsetLine(line,half+.12);
  for(let k=1;k<n;k++)if(k<roof[0]||k>roof[1])for(const e of [L[k],R[k]]){
    const h=y(e)+.1-ys[k];
    if(h>.22&&mine(...e))pen.use('concrete',TRIM).box(...at(tile(e),ys[k]-.4),.24,h+.4,.24)
  }
  // A beam closes the slab at each portal, with a rail for those who stand above it.
  roof.forEach((k,end)=>{
    if(s.trunk||!mine(...line[k]))return;
    const [a,c]=[offsetLine(line,-half-.24)[k],offsetLine(line,half+.24)[k]],to=line[end?k+1:k-1],l=Math.hypot(to[0]-line[k][0],to[1]-line[k][1]);
    const o=([x,z]:Pt,d:number):Pt=>[x+(to[0]-line[k][0])/l*d,z+(to[1]-line[k][1])/l*d];
    const p=[o(a,.1),o(c,.1)],h=p.map(y);
    w.addWall(tile(o(a,.05)),tile(o(c,.05)),Math.min(...h)-.1,Math.max(...h)+1.2,false);
    pen.use('concrete',TRIM).beam(v(p[0],h[0]+.1),v(p[1],h[1]+.1),.22,SLAB+.13);
    pen.use('metal',0x8f9495,false);
    for(const t of [1.2,.85,.5])pen.bar(v(p[0],h[0]+t),v(p[1],h[1]+t),t>1?.03:.016);
    for(const t of [0,.5,1]){const [px,pz]=tile([lerp(p[0][0],p[1][0],t),lerp(p[0][1],p[1][1],t)]);pen.pole(px,lerp(h[0],h[1],t),pz,1.2,.026)}
  });
  for(const {half:h,line:l} of s.roofs??[])for(let k=1;k<l.length;k++){
    const [a,c]=[l[k-1],l[k]],m=Math.hypot(c[0]-a[0],c[1]-a[1]),o:Pt=[-(c[1]-a[1])/m,(c[0]-a[0])/m];
    const p=(t:number,d=0):Pt=>[lerp(a[0],c[0],t)+o[0]*d,lerp(a[1],c[1],t)+o[1]*d],up=(t:number)=>lerp(a[2],c[2],t);
    if(mine(...p(.5))){pen.use('metal',0xdcddd8).beam(v(p(0),up(0)+.16),v(p(1),up(1)+.16),2*h,.16);w.addStrip([tile(p(0)),tile(p(1))],2*h,[up(0)+.16,up(1)+.16],.16)}
    const n=Math.max(1,Math.round((m-1)/4));
    pen.use('metal',0x8f9495);
    for(let q=0;q<=n;q++)for(const d of [-h+.3,h-.3]){
      const t=(.5+(m-1)*q/n)/m,e=p(t,d);
      // Not in the way of those who walk below.
      if(!mine(...e)||[...legs(s,half+.25,true),...[s,...s.branches].flatMap(a=>legs(a,a.half+.25,false))].some(g=>span(e,e,g)))continue;
      const [px,pz]=tile(e),g=y(e);
      pen.pole(px,g-.1,pz,up(t)-g+.1,.07);w.addPost(px,pz,.09,g-1,up(t))
    }
  }
  for(const path of s.approach??[]){
    const l=offsetLine(path,-1.25),r=offsetLine(path,1.25);
    for(let k=1;k<path.length;k++){
      const m=Math.ceil(Math.hypot(path[k][0]-path[k-1][0],path[k][1]-path[k-1][1])),at=(e:Pt[],t:number):Pt=>[lerp(e[k-1][0],e[k][0],t),lerp(e[k-1][1],e[k][1],t)];
      for(let q=0;q<m;q++){
        const c=[at(l,q/m),at(r,q/m),at(r,(q+1)/m),at(l,(q+1)/m)];
        if(mine(...c[0]))pen.use('concrete',FLOOR,false).flat(...c.map(p=>v(p,y(p)+.03)) as [V,V,V,V])
      }
    }
  }
}
const at=([x,z]:Pt,y:number):[number,number,number]=>[x,y,z];

/** Where a convex piece holds the way from a to b, as parts of it. */
function span(a:Pt,b:Pt,by:Pt[]):[number,number]|undefined{
  const ring=size(by)>0?by:[...by].reverse();
  let lo=0,hi=1;
  for(let k=0;k<ring.length;k++){
    const [p,q]=[ring[k],ring[(k+1)%ring.length]],side=([x,z]:Pt)=>(q[0]-p[0])*(z-p[1])-(q[1]-p[1])*(x-p[0]),s=side(a),t=side(b);
    if(s<0&&t<0)return;
    if(s<0)lo=Math.max(lo,s/(s-t));else if(t<0)hi=Math.min(hi,s/(s-t))
  }
  return hi>lo?[lo,hi]:undefined
}
/** What stands above a covered part starts at the ground there. Rails and posts reach a metre into it and would stop those who walk below. */
export function subwayFeet(i:number,j:number,list:any[],y:(u:number,v:number)=>number){
  const here=on(i,j);
  if(!here.length)return;
  // Wider than the passage, by a walker and a stout post.
  const over=here.flatMap(s=>legs(s,s.half+1,true).map(p=>p.map(([x,z]):Pt=>[x-i*512,z-j*512])));
  const inside=(p:Pt)=>over.some(q=>span(p,p,q)),foot=(...p:Pt[])=>Math.min(...p.map(q=>y(...q)))-.05;
  const out:any[]=[];
  const wall=(a:Pt,b:Pt,y0:number,y1:number,cam:boolean)=>{
    let lo=1,hi=0;
    for(const q of over){const t=span(a,b,q);if(t){lo=Math.min(lo,t[0]);hi=Math.max(hi,t[1])}}
    if(hi<=lo)return false;
    const c=(t:number):Pt=>[lerp(a[0],b[0],t),lerp(a[1],b[1],t)];
    if(lo>0)out.push(['addWall',a,c(lo),y0,y1,cam]);
    out.push(['addWall',c(lo),c(hi),Math.max(y0,foot(c(lo),c(hi))),y1,cam]);
    if(hi<1)out.push(['addWall',c(hi),b,y0,y1,cam]);
    return true
  };
  for(const e of list){
    const [kind,a,b]=e;
    if(kind==='addPost'&&inside([a,b]))out.push(['addPost',a,b,e[3],Math.max(e[4]??-10,foot([a,b])),e[5]]);
    else if(kind==='addWall'){if(!wall(a,b,e[3]??-10,e[4]??1000,e[5]??true))out.push(e)}
    else if((kind==='addRail'||kind==='addPoly')&&(a as Pt[]).some((p,k)=>{const q=k?a[k-1]:kind==='addPoly'?a.at(-1):p;return over.some(o=>span(q,p,o))}))
      (a as Pt[]).forEach((p,k)=>{
        const q=k?a[k-1]:kind==='addPoly'?a.at(-1):undefined,cam=kind==='addPoly'&&(e[4]??true);
        if(q&&!wall(q,p,b??-10,e[3]??1000,cam))out.push(['addWall',q,p,b??-10,e[3]??1000,cam])
      });
    else out.push(e)
  }
  list.splice(0,list.length,...out)
}

/** Nothing grows at the bottom of a cut. `code` has a square metre of the tile to each number, 5 is paved. */
export function subwaySoil(i:number,j:number,ground:{code:Uint8Array;lawn:Uint8Array;hedge:Float32Array}){
  for(const s of on(i,j)){
    const m=sunk(s),X=i*512,Z=j*512,b=s.bounds;
    for(let v=Math.max(0,Math.floor(b.z0-Z));v<Math.min(512,b.z1-Z);v++)for(let u=Math.max(0,Math.floor(b.x0-X));u<Math.min(512,b.x1-X);u++)
      if(hollow(m,u+X,v+Z)||s.approach?.some(p=>p.some((q,k)=>k>0&&segDist(u+.5+X,v+.5+Z,p[k-1],q)<1.7))){ground.code[v*512+u]=5;ground.lawn[v*512+u]=0}
    const h=ground.hedge,keep:number[]=[];
    for(let k=0;k<h.length;k+=4)if(!hollow(m,h[k]+X,h[k+1]+Z))keep.push(h[k],h[k+1],h[k+2],h[k+3]);
    if(keep.length<h.length)ground.hedge=Float32Array.from(keep)
  }
}

/** The map has the roof over a ramp as a building. */
export function subwayShelters(i:number,j:number,buildings:RegionData['buildings']){
  for(const s of on(i,j))for(const r of s.roofs??[]){const k=buildings.findIndex(b=>r.id&&b.id===r.id);if(k>=0)buildings.splice(k,1)}
  for(const s of on(i,j))for(const b of buildings)if(s.shelters?.includes(b.id)){
    b.kind='roof';b.f=undefined;
    // Without walls it leaves no line of dirt on the ground, which would hang over the ramp.
    b.minH=b.h-.5
  }
}

/** Leads mapped paths to the ramps, before anything reads them: the pavement, and the gaps where a path goes through a rail. In decimetres of the tile. */
export function subwayWays(i:number,j:number,ways:{id:string;p:number[]}[]=[]){
  for(const s of on(i,j))for(const r of ways){
    const w=s.ways?.[r.id];
    if(!w)continue;
    const [was,now]=w.map(l=>l.flatMap(([x,z])=>[Math.round((x-i*512)*10),Math.round((z-j*512)*10)]));
    for(let k=0;k+was.length<=r.p.length;k+=2)if(was.every((q,n)=>Math.abs(r.p[k+n]-q)<=1)){r.p.splice(k,was.length,...now);break}
  }
}

/** Does the drawn ground lie below the road here? Wheels then need the lid. Asked for every wheel, so it only looks up numbers. */
export function overSubway(x:number,z:number){
  for(const s of on(Math.floor(x/512),Math.floor(z/512))){
    const b=s.bounds;
    if(x>b.x0&&x<b.x1&&z>b.z0&&z<b.z1&&hollow(sunk(s),x,z))return true
  }
  return false
}
