import type {Pt} from '../core/types';
import {dist} from '../core/geo';

// Keep the surveyed seaward outlines, with the first and last points extending onto land.
// Use the same shore sample for the model, the quay below it and the planting on the bank.
interface Pier{poly:Pt[];shore:Pt;covered?:boolean}
export const southPiers:Pier[]=[
  // w106157817
  {shore:[857.6,1560.8],covered:true,poly:[
    [854.66,1560.49],[896.933,1616.648],[900.249,1614.193],[857.98,1558.02]
  ]},
  // w106157819
  {shore:[819.2,1587.5],covered:true,poly:[
    [816.44,1587.07],[860.529,1645.132],[863.712,1642.755],[856.71,1633.37],
    [819.63,1584.67]
  ]},
  // w106157818
  {shore:[801.3,1641.7],poly:[
    [799.55,1639.25],[995.615,1909.086],[1000.134,1909.141],[1337.013,1665.909],
    [1337.792,1661.265],[1241.202,1525.336],[1238.709,1527.989],[1334.153,1662.78],
    [997.696,1906.067],[804.23,1636.04]
  ]},
  // w116796553
  {shore:[767.4,1665.3],poly:[
    [763.81,1665.34],[809.602,1728.716],[796.347,1738.159],[795.257,1736.655],
    [792.352,1738.734],[796.036,1743.842],[798.807,1741.863],[797.694,1740.326],
    [810.949,1730.872],[1334.12,2454.894],[1338.939,2451.455],[768.49,1662.01]
  ]},
];

export function southAprons(height:(x:number,z:number)=>number){
  return southPiers.map(({poly,shore})=>{
    const a=poly[0],b=poly[1],c=poly[poly.length-1],W=dist(a,c)/2;
    const x=(a[0]+c[0])/2-512,z=(a[1]+c[1])/2-1536;
    const y=height(shore[0]-512,shore[1]-1536)+.25;
    const t=12/dist(a,b);
    const line:Pt[]=[[x,z],[x+(b[0]-a[0])*t,z+(b[1]-a[1])*t]];
    return {line,ys:[y,y],W}
  })
}
