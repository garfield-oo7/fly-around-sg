import type {Building,Passage,Pt,Road} from '../core/types';
/* Changi Point Coastal Walk, where the shipped tiles break the mapped path (NParks guide, 2.2 km, six named sections).
   Kelong Walk and the west end of Cliff Walk are laid in format.ts. */
type Rise=[x:number,z:number,y:number];
/** Island metres and deck height. Each line keeps to the mapped nodes, and starts at the height of the bank it leaves. */
const DECKS:{i:number;j:number;id:string;line:Rise[]}[]=[
  // Sunset Walk. The coast is cut inside the last 13 m of the path, on a bank that climbs from 7 to 10 m.
  {i:25,j:-23,id:'w174982318',line:[[13135,-11653.1,6.93],[13131.4,-11651.25,7.6],[13129.7,-11650.65,7.8],[13126.32,-11649.52,8.2],
    [13125.1,-11646,9.2],[13123.88,-11642.51,10.35]]},
  // The foot of Cliff Walk. The path rounds a corner of the beach that the tide covers in the game.
  {i:26,j:-24,id:'w1117543963',line:[[13429.17,-11853.2,1.17],[13429.34,-11855.89,1.17],[13429.93,-11858.41,1.17],
    [13433.51,-11859.74,1.17],[13441.4,-11856.77,1.17]]}
];
/** Changi Point Ferry Terminal, in metres of tile 28_-23. The walk (w858440581) runs under its roof along the creek and a
 * building passage (w546177571) joins it from the village, but the outline came as one closed block. Openings are 3.4 m wide.
 * The slim piers along the creek are a guess that holds the roof up. Floor 6.4 to 7.3 m, ceiling 9.9 m, roof 10.9 m. */
const TERMINAL='w174718382';
const ARCADE:Passage={y:9.9,lower:[
  {poly:[[306.8,70.8],[304.873,69.026],[308.499,60.5],[323.897,74.749],[317.8,81.2],[310.7,74.6],[306.6,78.9],[302.6,75.2]],inside:[1,2]},
  {poly:[[294.2,59.2],[300.14,52.765],[305.848,58.046],[302.218,66.582]],inside:[1,2]},
  {poly:[[302.622,50.665],[302.329,50.394],[302.6,50.1],[302.894,50.372]],inside:[0,3]},
  {poly:[[306.148,53.925],[306.42,53.631],[306.714,53.902],[306.442,54.196]],inside:[0,2,3]},
  {poly:[[310.115,57.591],[310.386,57.298],[310.68,57.569],[310.409,57.863]],inside:[0,2,3]},
  {poly:[[314.082,61.258],[314.353,60.964],[314.647,61.236],[314.375,61.529]],inside:[0,2,3]},
  {poly:[[318.32,64.631],[318.614,64.902],[318.342,65.196],[318.048,64.925]],inside:[1,2,3]},
  {poly:[[322.286,68.298],[322.58,68.569],[322.309,68.863],[322.015,68.591]],inside:[1,2,3]},
  {poly:[[326.106,71.828],[326.4,72.1],[326.125,72.391],[325.835,72.122]],inside:[2,3]}
],mouths:[[[304.873,69.026],[302.218,66.582]],[[300.14,52.765],[302.328,50.394]],[[302.894,50.372],[306.419,53.631]],
  [[306.714,53.903],[310.386,57.297]],[[310.681,57.569],[314.353,60.964]],[[314.647,61.236],[318.319,64.631]],
  [[318.614,64.903],[322.286,68.297]],[[322.581,68.569],[326.106,71.828]],[[326.125,72.391],[323.897,74.749]]]};
/** Adds the missing decks and opens the terminal. Both are drawn and made solid by the code that does the rest of the island. */
export function changiWalk(i:number,j:number,roads:Road[],buildings:Building[]){
  for(const d of DECKS){
    const path=d.i===i&&d.j===j&&roads.find(r=>r.id===d.id);
    if(path)roads.push({...path,id:d.id+'-changi',bridge:true,walk:1,
      pts:d.line.map(([x,z]):Pt=>[x-i*512,z-j*512]),y:d.line.map(p=>p[2])})
  }
  if(i!==28||j!==-23)return;
  const hall=buildings.find(b=>b.id===TERMINAL);
  // Only this outline fits the openings. A resurveyed one stays closed until they are cut again.
  if(hall?.poly.length===8&&hall.poly[2][0]===326.4&&hall.poly[3][1]===50.1)hall.passage=ARCADE
}
