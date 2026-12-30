import {box,clamp,inPoly,lerp,segDist} from '../core/geo';
import type {Building,Passage,Pt} from '../core/types';
import {ARRIVAL_ROOF} from './sisterArrival';
/* Paths on the Southern Islands: St John's, Lazarus, Big Sister's and Kusu.
   The 30 m height survey sees treetops, and the beaches are cut into it at sea level. So paved paths behind a beach fell and climbed up to
   ten metres within two steps. These beds carry them past at about 1 in 4, halfway between the bank and the sand. They fit the ground
   as drawn. No survey of the real paths is published. Lines are OpenStreetMap's, checked against NParks' maps of St John's Island (2017) and
   Big Sister's Island (2024). World metres: x, z and the height of the path. */
type Bed=[x:number,z:number,y:number][];
const beds:Bed[]=[
  // St John's Island.
  [[-1065,6936.6,.86],[-1080.2,6939.3,2.99],[-1092.4,6940,4.63],[-1098.5,6940.3,5.85],[-1104.7,6940.6,7.38],[-1114.8,6941.2,8.93],[-1131.9,6935.6,10.89]],
  [[-630.2,7147,6.85],[-629.5,7149,7.36],[-625.7,7160.7,9]],
  [[-623.8,7166.5,9.17],[-621.2,7174.4,7.95],[-618.2,7190,5.18],[-616.4,7199.9,2.81],[-619.7,7204.9,2.06],[-618.6,7214.8,.83]],
  [[-1002.3,7041.9,4.26],[-1017.8,7037.7,8.28],[-1029.9,7035.2,10.88]],
  [[-672.6,7118.5,.97],[-670.7,7118.8,1.19],[-667.2,7120.8,1.79],[-660.2,7124.8,3.75],[-656.7,7126.9,3.77]],
  [[-649.7,7130.9,2.3],[-647.9,7131.9,2.29],[-645,7134.4,2.74],[-639,7139.4,3.93],[-630.2,7147,6.85]],
  [[-616.4,7199.9,2.81],[-615.6,7203.3,2.28]],
  [[-1013.7,7038.5,7.25],[-1013.3,7036.6,7.73],[-1012.5,7032.7,8.22]],
  [[-630.2,7147,6.85],[-629.2,7145.5,6.54],[-624.1,7137.6,4.29],[-619.1,7129.8,3.16]],
  // Lazarus Island.
  [[-455.7,6617.4,8.64],[-453.4,6623.8,7.9],[-450.9,6629,7.28],[-445.9,6639.4,5.58],[-442.1,6644,4.1],[-434.6,6653.2,2.53],[-433.3,6654.7,2.53],[-427,6662.4,3.68],[-423.3,6666.9,3.78],[-418.2,6673.1,4.69],[-412,6680.7,4.9],[-410.7,6682.3,5.15],[-408.2,6685.3,5.27],[-403.2,6691.4,7.25],[-401.9,6693,7.25],[-399.4,6696,8.06],[-394.4,6702.1,9.13],[-388.2,6714.8,10.76],[-387.8,6716.6,10.94]],
  [[-393.6,6869.6,10.96],[-394.5,6873.6,10.22],[-399.3,6885.2,7.18],[-401.7,6893.3,5.74],[-406,6900.2,3.76],[-410.3,6907,2.66]],
  [[-401.7,6893.3,5.74],[-398.8,6888.9,7.06],[-396.6,6886.7,7.85],[-393.5,6881.3,9.4],[-390.1,6872.4,11.42],[-387.8,6863.3,13.04]],
  [[-384.4,6709.6,12.08],[-388.1,6702,11.09],[-390,6698.1,10.81],[-400.3,6683.7,8.82],[-402.5,6680.5,8.64],[-403.7,6678.9,8.73],[-407.6,6674.5,8.49],[-408.9,6673,8.22],[-411.6,6670,8.31],[-418.1,6662.6,6.95],[-419.4,6661.1,6.83],[-420.7,6659.6,7.06],[-424.7,6655.1,6.17],[-427.3,6652.2,5.18],[-431.2,6647.7,5.24],[-439.1,6638.8,6.97],[-440.9,6637.8,6.78],[-442.3,6637.7,6.49],[-445.9,6639.4,5.58]],
  [[-445.9,6639.4,5.58],[-450.4,6641.2,5.74],[-455.5,6640.3,6.22],[-460.9,6634.4,7.34]],
  // Kusu Island.
  [[490.1,6752.6,.98],[491.9,6753.3,1.23],[495,6755.9,1.75],[498.1,6758.4,2.72],[499.7,6759.7,2.72],[505.9,6764.8,4.74],[516.9,6773.7,7.13]],
  [[491.9,6753.3,1.23],[503.6,6756.3,1.5],[511.4,6756.5,.99]],
  [[540.2,6758.2,1.18],[549.7,6759.9,2.44],[551.5,6760.2,2.84],[559.2,6759.5,4.72],[561.1,6759.4,5.05],[563.1,6759.3,5.05],[567.3,6759,5.92],[571.4,6758.8,6.53]],
  [[540.2,6872.3,9.15],[542.2,6872.4,9.01],[547.1,6875.4,8.6],[560.4,6883.1,4.99],[562.3,6883.8,4.8],[567.8,6886.2,5.81],[571.4,6887.8,5.42],[573.3,6888.5,5.69]],
  [[609.7,6891.6,8.55],[609,6882,11.55]],
  [[546,6777.7,8.7],[545,6775.2,8.19],[542.9,6773.1,8.17]],
  [[601,6906.7,5.09],[603,6901.8,6.39],[606.3,6897.7,7.36],[609.7,6891.6,8.55]],
  [[545,6775.2,8.19],[553.9,6766.7,6.22],[559.6,6760.8,5.41],[561.1,6759.4,5.05]],
  [[475.2,6808.7,5.05],[474.8,6810.5,5.51]],
  [[636.4,6921.3,6.85],[628.7,6920.6,5.58],[623.3,6918.3,4.28],[619.8,6916.7,4.85],[616.4,6914.9,3.88],[614.6,6914,3.94],[612.9,6913.1,4.4],[604.4,6908.5,4.26],[601,6906.7,5.09],[599.2,6905.7,4.98],[595.7,6903.7,3.96],[590.4,6900.7,3.84],[586.9,6898.7,2.9],[583.4,6896.7,2.67],[574.7,6889.7,5.43],[573.3,6888.5,5.69],[572.1,6886.9,5.96],[567.5,6880.4,7.78],[561.8,6872.3,9.59],[557.3,6865.8,10.72],[554.9,6860.4,11.54]],
  [[488.7,6812.4,8.56],[471.3,6807.5,4.04]]
];
/* Big Sister's Island. NParks' map (Oct 2024) marks every path here barrier-free except the hill trail, and keeps the rest off the hill.
   The survey spreads the hill's treetops to both shores. These beds cut it back, at about 1 in 16, from the jetty and both ends of the
   boardwalk, so that no path is steeper than 1 in 12. The hill trail leaves them at 1 in 4. */
const bigSister:Bed[]=[
  [[-2378.8,7730.3,1.6],[-2374.3,7731.6,1.8],[-2346.3,7728.7,3.49],[-2341,7727.6,3.81],[-2333.1,7729.2,4.3],[-2316,7739.5,5.49],[-2309.7,7744.6,5.98],[-2302.5,7747.2,6.38]],
  [[-2288.2,7764.7,5.86],[-2290.3,7767.6,6.08],[-2289,7771,6.29]],
  [[-2286.8,7778.8,6.35],[-2284.1,7788.9,5.71],[-2283.7,7792.9,5.95],[-2283.3,7796.9,5.8],[-2283.1,7798.8,5.92],[-2283.6,7801,6.06],[-2285.2,7807.6,5.67],[-2287.2,7810.9,5.51],[-2288.2,7812.6,5.6],[-2294,7822.7,4.9],[-2296,7826,5.08],[-2297,7827.7,4.97],[-2300.9,7834.4,5.43],[-2318.7,7844.8,6.67],[-2323,7850.9,7.12],[-2328.7,7868.3,8.21],[-2332,7875.3,8.63],[-2341.2,7894.8,7.35],[-2348.7,7907.1,6.48],[-2350.2,7912.9,6.12],[-2350.6,7921.6,5.59],[-2353,7927.3,5.23],[-2362,7937.4,4.41],[-2363.9,7942.5,4.09],[-2364.4,7948.9,3.7],[-2366.1,7958.4,3.12],[-2370,7963.6,2.73],[-2375.4,7966.7,3.11],[-2379.9,7967.7,3.38],[-2387.8,7961.1,4],[-2393.9,7944.5,5.06],[-2395.6,7940.8,4.81],[-2399.1,7936.7,4.49],[-2404.3,7932,4.91],[-2410.3,7928.3,5.34],[-2416.1,7926.3,5.7],[-2418,7925.7,5.7],[-2428.1,7921.9,5.05],[-2433.1,7918.5,4.83],[-2436.4,7916.2,4.9],[-2444.8,7909.9,5.53],[-2449.2,7902,6.07],[-2450.2,7896.1,6.43],[-2452.4,7890.5,6.8],[-2455.4,7887.2,6.56],[-2463.3,7882.4,6.01],[-2469.1,7881.8,5.66],[-2478,7879.8,5.11],[-2483.6,7877.6,4.75],[-2486.4,7872.7,4],[-2489.1,7867.8,2.8]],
  [[-2360.2,7730.2,2.65],[-2359.3,7737.8,3.1],[-2359.2,7740.6,2.94],[-2361.3,7742.5,2.77],[-2364,7742.6,2.61],[-2372.2,7740.7,2.1]],
  [[-2284.1,7788.9,5.71],[-2278.8,7786.8,5.37],[-2276.7,7787,5.24],[-2273,7789.1,4.99],[-2278.6,7792.9,4.58],[-2279.4,7794.5,4.47],[-2279.6,7796.3,4.37],[-2276.2,7801.6,3.99],[-2274.5,7802.4,3.88],[-2273.1,7802,3.79],[-2272,7801.1,3.87],[-2271.8,7799.7,3.96],[-2273.6,7796.7,4.17],[-2269.8,7794.8,4.43],[-2270.7,7792.9,4.55]],
  [[-2370,7963.6,2.73],[-2364.2,7966.2,2.35],[-2359.9,7965.2,2.08],[-2355.7,7966.1,1.82],[-2352.7,7966.8,1.82]],
  [[-2379.9,7967.7,3.38],[-2378,7979.5,4.1],[-2376.7,7982.3,4.28]],
  [[-2399.1,7936.7,4.49],[-2405.1,7938.9,4.1],[-2409.4,7942,3.78],[-2411.8,7943.8,3.78]],
  [[-2469.1,7881.8,5.66],[-2469.9,7888,6.03],[-2472.3,7895.2,6.49],[-2479.3,7895.8,6.91],[-2480.9,7896.3,7.01],[-2481.8,7897.9,7.11],[-2481.7,7904.8,7.53],[-2480.8,7906.4,7.64],[-2479.4,7907.1,7.73],[-2478,7906.9,7.82],[-2476.9,7906,7.9],[-2476.9,7904.2,7.94],[-2476.8,7902.3,7.83],[-2472.3,7902.4,7.56],[-2472.3,7899.7,7.39]],
  [[-2316,7739.5,5.49],[-2313.8,7733,5.91],[-2309.9,7728.6,5.59],[-2299.5,7726.1,4.95]],
  [[-2450.2,7896.1,6.43],[-2444.8,7893.9,6.78],[-2433.3,7889.7,9.85],[-2424.3,7889.6,12.1],[-2413.3,7891.9,14.92],[-2411,7891.7,15.47],[-2408.8,7891.6,15.73]],
  [[-2301.4,7764.8,7.46],[-2297.7,7765.7,6.53],[-2290.3,7767.6,6.08]],
  [[-2270.7,7792.9,4.55],[-2271.9,7791,5],[-2273,7789.1,4.99]],
  [[-2472.3,7895.2,6.49],[-2472.3,7899.7,7.39]]
];
/** Half the level width. The ground's 4 m grid needs this much to leave the path itself flat. The banks beside it stand at 45 degrees. */
const FLAT=5.5;
/** No drawn bank is higher than `bank` above or below its path. */
const reaching=(all:Bed[],bank:number)=>all.map(p=>{
  const r=FLAT+bank,x=p.map(q=>q[0]),z=p.map(q=>q[1]);
  return {p,r,x0:Math.min(...x)-r,x1:Math.max(...x)+r,z0:Math.min(...z)-r,z1:Math.max(...z)+r}
});
const near=[...reaching(beds,12),...reaching(bigSister,18)];
type Heights=(u:number,v:number,y:number)=>number;

/* The flat ground by Big Sister's two landings: the headland at the jetty and the point at the west end of the boardwalk. NParks' map
   (Oct 2024) keeps both outside the foot of the hill, and the landscape architect's photographs show mown lawn beside the arrival path.
   The survey has treetops there, up to 12 m high. World metres. The seaward sides lie in the water. */
const lawns=([
  {poly:[[-2392,7751],[-2392,7660],[-2318,7660],[-2318,7739],[-2344,7745.5]]},
  // This one comes down to the top of the beach east of the boardwalk at 1 in 3.
  {poly:[[-2532,7852],[-2447,7852],[-2447,7926],[-2532,7926]],beach:[[-2484,7858],[-2476,7861],[-2464,7865.5],[-2446,7866]]}
] as {poly:Pt[];beach?:Pt[]}[]).map(l=>({...l,k:box(l.poly)}));
const off=(x:number,z:number,line:Pt[])=>{let d=Infinity;for(let n=1;n<line.length;n++)d=Math.min(d,segDist(x,z,line[n-1],line[n]));return d};
/** Metres past a lawn where the foot of the hill can still be cut back. */
const FOOT=32;
/** The highest that a lawn and the foot of the hill behind it may stand. A lawn is as high as the paths around it and falls gently away
 * from them. The hill leaves it in a hollow curve that reaches 45 degrees after ten metres. */
function lawnTop(x:number,z:number){
  let top=Infinity;
  for(const {poly,k,beach} of lawns){
    if(x<k.x0-FOOT||x>k.x1+FOOT||z<k.z0-FOOT||z>k.z1+FOOT)continue;
    const out=inPoly(x,z,poly)?0:off(x,z,[...poly,poly[0]]);
    if(out>=FOOT)continue;
    let sum=0,all=0,e=Infinity;
    for(const p of bigSister){
      let l=Infinity,h=0;
      for(let n=1;n<p.length;n++){
        const [ax,az,ay]=p[n-1],[bx,bz,by]=p[n],dx=bx-ax,dz=bz-az;
        const t=clamp(((x-ax)*dx+(z-az)*dz)/(dx*dx+dz*dz),0,1),d=Math.hypot(x-ax-dx*t,z-az-dz*t);
        if(d<l){l=d;h=lerp(ay,by,t)}
      }
      const w=1/(l+2)**3;
      sum+=w*h;all+=w;e=Math.min(e,l)
    }
    let y=sum/all-clamp(.08*(e-6),0,1.2);
    if(beach)y=Math.min(y,1.2+.33*off(x,z,beach));
    top=Math.min(top,y+(out<10?out*out/20:out-5))
  }
  return top
}

/** The ground of one tile, in its own metres, with the path beds cut and banked into it. `then` is what else changes this tile. It only
 * looks at the place and the height it is given, so two tiles that agree at their seam still do. */
export function islesBed(i:number,j:number,then?:Heights):Heights|undefined{
  if(j<12||j>15||i<-6||i>1)return then;
  const X=i*512,Z=j*512,here=near.filter(b=>b.x1>X-16&&b.x0<X+528&&b.z1>Z-16&&b.z0<Z+528);
  const lawn=lawns.some(({k})=>k.x1+FOOT>X-16&&k.x0-FOOT<X+528&&k.z1+FOOT>Z-16&&k.z0-FOOT<Z+528);
  if(!here.length&&!lawn)return then;
  return (u,v,y)=>{
    if(then)y=then(u,v,y);
    const x=u+X,z=v+Z;
    if(lawn)y=Math.min(y,lawnTop(x,z));
    let s=Infinity,sum=0,all=0;
    for(const {p,r,x0,x1,z0,z1} of here){
      if(x<x0||x>x1||z<z0||z>z1)continue;
      let e=r,h=0,past=0;
      for(let k=1;k<p.length;k++){
        const [ax,az,ay]=p[k-1],[bx,bz,by]=p[k],dx=bx-ax,dz=bz-az;
        const q=((x-ax)*dx+(z-az)*dz)/(dx*dx+dz*dz),t=clamp(q,0,1),l=Math.hypot(x-ax-dx*t,z-az-dz*t);
        if(l<e){e=l;h=lerp(ay,by,t);past=k===1&&q<0||k===p.length-1&&q>1?Math.abs(q-t)*Math.hypot(dx,dz):0}
      }
      if(e>=r)continue;
      // Paths side by side share the bank between them.
      const w=1/(e+.05)**4;
      sum+=w*h;all+=w;
      // Past its end a bed lets go of the ground at once, so it leaves a deck or a field there alone.
      s=Math.min(s,Math.max(e-FLAT,past,0))
    }
    if(!all)return y;
    const h=sum/all;
    return clamp(y,h-s,h+s)
  }
}

/** The mapped walk through Da Bo Gong Temple, from the forecourt to the tortoise pond, 3.4 m wide. Tile 0_13, cut like
 * scripts/island/passages.py. */
const TEMPLE:Passage={y:4.9,lower:[
  {poly:[[447,161],[444.281,166.845],[421.836,158.027],[424.8,151.2]],inside:[1]},
  {poly:[[418.2,166.4],[420.481,161.147],[442.845,169.933],[441,173.9],[436,171.6],[431.1,182],[412,173.2],[412.6,171.9],[403.2,166],[406.1,159.8]],inside:[1]}
],mouths:[[[444.281,166.845],[442.845,169.933]],[[420.481,161.147],[421.836,158.027]]]};

/** Kusu's two walks that the map takes through a building, and Big Sister's arrival pavilion, which sisterArrival.ts draws. */
export function kusuHalls(i:number,j:number,buildings:Building[]){
  if(i===-5&&j===15){
    const k=buildings.findIndex(b=>b.id===ARRIVAL_ROOF);
    if(k>=0)buildings.splice(k,1);
    return
  }
  if(j!==13||i!==0&&i!==1)return;
  for(const b of buildings){
    if(b.id==='w729794110'&&b.poly[0][0]===424.8&&b.poly[0][1]===151.2)b.passage=TEMPLE;
    // The hawker centre is open on all sides. The ground rises 1.7 m under its roof.
    if(b.id==='w729794115'){b.kind='roof';b.f=undefined;b.h=5.2}
  }
}
