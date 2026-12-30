import type {Building} from '../core/types';
import type {RawTile} from './format';
/* Two things stood across the walks at Clementi and Bukit Gombak. */
/** Bus stop 12109, opposite Ngee Ann Polytechnic. The survey has it 12 m south of OpenStreetMap, with its shelter across the Clementi Road
    end of the Clementi Nature Trail. NParks' map shows the stop north of the trail, as OpenStreetMap does. This is 1.4 m along the kerb from the
    mapped point, where the pole with the stop's flag is clear of the road. Decimetres in tile -17_-10. */
const SURVEYED=[242,535],PLACED=[218,430];
/** Brickland station, due in 2034. Its planned outline stood as a solid block across the Choa Chu Kang Park Connector and the pavement. */
const PLANNED='w1195545435';

/** Call before anything is built from the tile. Safe to repeat on a cached tile. */
export function batokTrails(t:RawTile,buildings:Building[]){
  if(t.i===-17&&t.j===-10&&t.bus)for(let n=0;n+1<t.bus.length;n+=2)
    if(t.bus[n]===SURVEYED[0]&&t.bus[n+1]===SURVEYED[1])[t.bus[n],t.bus[n+1]]=PLACED;
  if(t.i===-24&&t.j===-19){
    const k=buildings.findIndex(b=>b.id===PLANNED);
    if(k>=0)buildings.splice(k,1)
  }
}
