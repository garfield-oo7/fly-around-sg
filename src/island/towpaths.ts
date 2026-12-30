import {box,clamp,lerp} from '../core/geo';
import others from './towpaths.json';
/* The Coast-to-Coast Trail along the Ulu Pandan canal, from the PIE at Toh Guan to Bukit Batok East Avenue 6. The canal is tidal in the map, so
   the height survey (scripts/island/terrain.py) was made to fall to 1.8 m at its edge at 0.75 m a metre, measured on a 10 m grid. Its 30 m posts beside
   the water hold 1.8, 4.9, 9.3 or 11.1 m by chance, and those in the water hold none, which left faces of up to 6 m across the path.
   GEDTM30, the source of the survey, has an even bank here. World metres: x, z and height, along the path as mapped.
   Judged: every height. They stay near the shipped ground and meet it at both ends, and at the roads and bridges between. */
type Bed=[number,number,number][];
/* towpaths.json has the same fault on flat, paved paths beside other tidal water: Punggol Park Connector, Punggol Waterway, Woodlands Waterfront Park
   and Marsiling. Those went up and down by up to 7 m within 50 m.
   Changi cliff walk fell 6 m in 20 to the boardwalk that joins it from the sea, and the climb from Chek Jawa's boardwalk took 12 m instead of 40.
   The Rail Corridor at Tanglin Halt is here for another reason. It crossed the edges of two level pads there, with a face of 1.6 m between them.
   The Sensory Trail and Creek Wall Boardwalk are here too, where the beach behind them is too narrow for Ground.height to climb gently. Their heights are today's ground along the path, averaged over about 60 m, and
   leave out every bridge deck. Also judged, not measured.
   Reservoirs pull the ground down to their edge in the same way. At MacRitchie the path in from Upper Thomson Road climbed a 3 m hump and fell 5 m
   in 12 to the foot of the timber stairs, Lornie Trail climbed another, and the Oncospermum Trail fell 7 m in 12 to its boardwalk.
   Wallace Trail had one steep face, with its whole length free to climb. */
const towpath:Bed[]=[
  // Jurong Park Connector beside the PIE.
  [[-12357.6,-6388,14.88],[-12350,-6393.8,14.16],[-12345.2,-6396.7,13.74],[-12340.3,-6399.7,13.34],[-12334.1,-6403.6,12.84],
    [-12332.1,-6404.4,12.69],[-12320.9,-6409,11.96],[-12317.9,-6409.6,11.8],[-12311,-6410.9,11.44],[-12302.9,-6409.5,11.07],
    [-12298.7,-6408.8,10.89],[-12288.5,-6404.9,10.45],[-12283.2,-6402.9,10.24],[-12275.1,-6397.9,9.97],[-12262.1,-6390.1,9.67],
    [-12249.1,-6382.3,9.43],[-12236.1,-6374.4,9.19],[-12223.1,-6366.6,8.95],[-12210.1,-6358.7,8.74],[-12197.1,-6350.9,8.57],
    [-12184.1,-6343.1,8.43],[-12171.1,-6335.2,8.27],[-12159.8,-6328.4,8.09],[-12158.1,-6327.5,8.07],[-12144.6,-6320.5,7.87],
    [-12131.1,-6313.5,7.73],[-12117.6,-6306.5,7.61],[-12104.2,-6299.5,7.52],[-12090.7,-6292.6,7.5],[-12077.2,-6285.6,7.55],
    [-12063.7,-6278.6,7.59],[-12050.3,-6271.6,7.6],[-12048,-6270.5,7.6],[-12037.4,-6263.6,7.6],[-12029,-6258.3,7.6],
    [-12025.1,-6254.8,7.6],[-12013.7,-6244.8,7.29],[-12012.8,-6244,7.26],[-12003,-6234,6.91],[-11999.3,-6230.1,6.9],
    [-11994.5,-6221.5,6.95]],
  // Sungei Pandan bend to Industrial Park A.
  [[-11852.4,-6263,7.1],[-11845.3,-6275.7,6.8],[-11838.6,-6288.8,6.6],[-11831.9,-6301.9,6.5],[-11827.5,-6310.4,6.44],
    [-11824.9,-6314.9,6.42],[-11817.3,-6327.5,6.41],[-11815.1,-6331.1,6.45],[-11808.8,-6339.6,6.63],[-11808.2,-6340.3,6.64],
    [-11799.7,-6351.2,6.83],[-11797,-6354.6,6.88],[-11790,-6362.3,6.98],[-11780,-6373.1,6.98],[-11775.8,-6377.6,6.94],
    [-11769.6,-6383.6,6.9],[-11759.1,-6393.9,6.92],[-11748.5,-6404.3,6.95],[-11738,-6414.6,6.92],[-11727.5,-6424.9,6.94],
    [-11716.9,-6435.2,7.23],[-11706.4,-6445.5,7.75]],
  // Industrial Park A.
  [[-11699.9,-6451.8,7.8],[-11689.7,-6461.9,8.22],[-11679.4,-6471.9,8.7],[-11669.1,-6482,9.23],[-11658.9,-6492.1,9.78],
    [-11648.6,-6502.1,10.3],[-11638.4,-6512.2,10.73],[-11628.1,-6522.3,11.01],[-11617.8,-6532.3,11.1]],
  // North of Industrial Park A.
  [[-11595,-6554.7,11.1],[-11585,-6564.5,10.42],[-11583.4,-6566.1,10.3],[-11574,-6573.1,9.59],[-11562.8,-6581.5,8.56],
    [-11552.7,-6589.1,7.41],[-11544.2,-6592.6,7.09],[-11538,-6593.3,7],[-11535,-6593.6,7.02],[-11524.1,-6594.3,7.4],
    [-11524,-6594.3,7.4],[-11510.6,-6590.6,7.66]],
  // Avenue 6, west of the two road bridges.
  [[-11423.9,-6566.3,6.82],[-11409.5,-6562.2,7.4],[-11395,-6558.2,8.59],[-11380.6,-6554.1,9.89],[-11366.1,-6550.1,10.34],
    [-11351.7,-6546,9.71],[-11337.3,-6542,8.4],[-11322.8,-6537.9,7.22],[-11313.6,-6535.4,6.55],[-11308.4,-6533.9,6.2]],
  // Avenue 6, east of them. pandanJunction.ts goes on from here.
  [[-11285.5,-6526.7,6.95],[-11278.6,-6524.8,7.77],[-11271.6,-6522.9,8.69],[-11257.7,-6519,10.94],[-11243.8,-6515.2,12.85],
    [-11233.3,-6512.2,13.62],[-11229.8,-6511.9,13.77],[-11215.5,-6510.7,14.28],[-11206.1,-6509.9,14.59],[-11201.1,-6509.7,14.75],
    [-11186.7,-6509.2,15.09],[-11177.5,-6508.8,15.2],[-11172.4,-6509.9,15.15],[-11158.3,-6512.8,14.62],[-11144.2,-6515.8,13.55],
    [-11130.4,-6519.9,12.9],[-11125.6,-6521.5,12.7]]
];
/* The survey stands 12.7 m high on the shore path at the top of the walk to Labrador Jetty (labradorPaths.ts), so that path climbed 8 m in 28 and the
   jetty walk fell 1 in 7. NParks marks both as fit for wheels. Judged: 9 m where the paths meet, halfway from the promenade to the hill behind,
   and close to the Keppel boardwalk along the shore. The shore path comes last, so that it wins where the two lie side by side. */
const labrador:Bed[]=[
  // Keppel Coastal Trail to the head of the jetty walk.
  [[-6079,2082.4,8.65],[-6076.1,2075.3,8.8],[-6071.5,2068.2,9],[-6072.6,2060.75,8.8],[-6074.1,2057.4,8.65],[-6075.8,2053.9,8.25]],
  // Promenade past the jetty and up the hill.
  [[-6113.4,2107.9,2.75],[-6104.87,2093.31,3.8],[-6095.82,2082.7,5.2],[-6082,2074.94,7.2],[-6071.5,2068.2,9],[-6060.8,2078.5,11.4],[-6048.5,2086.3,13.6],
    [-6030.5,2099.2,16.4],[-6015.7,2120.5,16.7]]
];
/* Changi Point: footway w540897315, from Kelong Walk's deck at 2.2 m up to the Cliff Walk. The beach cut left it 1.1 m under the boards at one end and
   at 100% at the other. It climbs 7 m in 14 whatever is done, so the real one probably has steps. The map does not say. */
const link:Bed=[[13295,-11784.9,2.05],[13296.4,-11782.8,2.1],[13303.4,-11772.4,9.2]];
/** How far the banks beside the path are followed. `flat` is half the width kept level, wide enough for the 4 m grid of the ground,
 * `bank` their rise for each metre out, and `ease` the length at each end over which the land takes over. None where a deck starts there. */
const REACH=14;
const beds=[...[...towpath,...Object.values(others) as Bed[]].map(p=>({p,flat:3.5,ease:8,bank:1.8})),...labrador.map(p=>({p,flat:3,ease:0,bank:1.8})),{p:link,flat:2,ease:.3,bank:1.8}].map(b=>{
  const k=box(b.p.map(([x,z])=>[x,z])),run=[0];
  for(let n=1;n<b.p.length;n++)run.push(run[n-1]+Math.hypot(b.p[n][0]-b.p[n-1][0],b.p[n][1]-b.p[n-1][1]));
  return{...b,run,x0:k.x0-REACH,x1:k.x1+REACH,z0:k.z0-REACH,z1:k.z1+REACH}
});
type Heights=(u:number,v:number,y:number)=>number;

/** The ground of one tile, in its own metres, held between the banks that fall and rise from the path. Land already between them stays as it is.
 * It looks only at the place and the height it is given, so tiles that agree at their seam still do. */
export function towpathBed(i:number,j:number,then?:Heights):Heights|undefined{
  const X=i*512,Z=j*512,near=beds.filter(b=>b.x1>X-16&&b.x0<X+528&&b.z1>Z-16&&b.z0<Z+528);
  if(!near.length)return then;
  return (u,v,y)=>{
    if(then)y=then(u,v,y);
    const x=u+X,z=v+Z;
    for(const {p,run,flat,ease,bank,x0,x1,z0,z1} of near){
      if(x<x0||x>x1||z<z0||z>z1)continue;
      let d=REACH,h=0,s=0;
      for(let k=1;k<p.length;k++){
        const [ax,az,ay]=p[k-1],[bx,bz,by]=p[k],dx=bx-ax,dz=bz-az;
        const t=clamp(((x-ax)*dx+(z-az)*dz)/(dx*dx+dz*dz),0,1),e=Math.hypot(x-ax-dx*t,z-az-dz*t);
        if(e<d){d=e;h=lerp(ay,by,t);s=lerp(run[k-1],run[k],t)}
      }
      if(d>=REACH)continue;
      const give=bank*Math.max(0,d-flat)+(ease&&Math.max(0,1-Math.min(s,run[run.length-1]-s)/ease));
      y=clamp(y,h-give,h+give)
    }
    return y
  }
}
