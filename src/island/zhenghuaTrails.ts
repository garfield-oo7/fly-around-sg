import type {Pt,Road} from '../core/types';
/* Zhenghua Nature Park. Two footpaths on NParks' park map that OpenStreetMap does not have, on NParks' own lines (Parks and Nature Reserves
   Tracks 85952, 85594 and 85853). Their ends move by up to 4 m to meet the mapped paths. The dip below the slip roads at Bukit Panjang Road
   is in chestnutHikes.ts, with the park's other way below the expressway. World x and z. */
const PATHS:Record<string,Pt[]>={
  // East of the playground by Bangkit Road, from the top of the steps to the path north of it.
  'np-zhenghua-playground':[[-8974.16,-10575.79],[-8975.04,-10582.04],[-8976.87,-10591.18],[-8980.16,-10603.25],[-8979.8,-10612.03],
    [-8975.77,-10615.69],[-8977.6,-10624.46],[-8981.99,-10630.31],[-8990.4,-10632.51],[-8993.15,-10632.3]],
  // The spur to the shelter south of Bangkit Road, and the ring round it.
  'np-zhenghua-spur':[[-8898.1,-10235.6],[-8891.65,-10224.4]],
  'np-zhenghua-ring':[[-8891.65,-10224.4],[-8892.74,-10218.91],[-8887.62,-10210.5],[-8877.38,-10215.62],[-8882.5,-10224.76],[-8887.62,-10225.49],
    [-8891.65,-10224.4]]
};
const SPUR=['np-zhenghua-spur','np-zhenghua-ring'];

export function zhenghuaTrails(i:number,j:number,roads:Road[]){
  if(i!==-18||j!==-20&&j!==-21)return;
  for(const [id,line] of Object.entries(PATHS))if(SPUR.includes(id)===(j===-20))
    roads.push({id,cls:'footway',pts:line.map(([x,z])=>[x-i*512,z-j*512]),width:1.6,oneway:false,bridge:false,tunnel:false,surface:'paved'})
}
