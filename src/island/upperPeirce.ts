import type {Pt,Road} from '../core/types';
import {dist} from '../core/geo';
/* Upper Peirce Reservoir Park, tile -10_-20. OpenStreetMap stops at the third shelter. NParks' park map shows the path going on
   to two more shelters and back to the road by the car park. These are its lines from NParks' tracks data (OBJECTID 12114,
   updated 27 August 2025). The park map also joins the last two shelters along the water, which that data does not have, so it
   is not laid. */
const PATH='w757828136';
/** Where the mapped path ends, at the third shelter, and where the new pieces meet. In metres from the tile's corner. */
const END:Pt=[113.7,370.5],FORK:Pt=[119.7,361],SPUR:Pt=[102.3,331.5];
const PIECES:[name:string,pts:Pt[]][]=[
  // From the road by the car park to the shelter furthest north.
  ['north',[[158.94,380.24],[156,380.2],[147.4,382.8],[142.5,383.8],[138.4,381.8],[133.7,375.7],[132.1,371.2],[129,368.7],[122.9,364.5],
    FORK,[111.3,348.4],SPUR,[99.5,328],[92.3,323.9],[87.9,320.6]]],
  ['link',[END,[114,365.3],[120.5,362],FORK]],
  ['west',[SPUR,[97.2,334.7],[93.2,340],[90.7,345.7],[87,348.2]]]
];
/** Lays the rest of the lakeside path, like the part the map has. */
export function upperPeirce(i:number,j:number,roads:Road[]){
  if(i!==-10||j!==-20)return;
  const path=roads.find(r=>r.id===PATH);
  // A map that has gone past the third shelter brings its own path.
  if(!path||dist(path.pts[path.pts.length-1],END)>.1)return;
  for(const [name,pts] of PIECES)roads.push({...path,id:`${PATH}-${name}`,pts:pts.map((p):Pt=>[...p])})
}
