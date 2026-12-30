import {catalogue,search,type Catalogue} from './destinations/search.ts';
import {request} from './request.ts';
/** A playable route in game metres. The map line is simplified for display. */
export interface Trail{
  id:string;from:string;to:string;metres:number;oneWay?:boolean;notice?:string;line:[number,number][]
}
/** A place the player can search for and travel to. The list is made by scripts/destinations/build.mjs. */
export interface Destination{
  /** Made of kind and name, so it stays the same when the map is updated. */id:string;
  name:string;
  /** A plain English label, such as "MRT station" or "View from the air". */kind:string;
  /** Tells places of one name apart: the planning area, or the park or site it belongs to. */locality:string;
  /** The marker on the map, in game metres. */x:number;z:number;
  /** Which way to look on arrival, degrees clockwise from north. */heading?:number;
  /** Metres above the ground. Over 3 is a flight, and the kind says so. */up?:number;
  /** Stand on the raised floor here, not on the ground below it. */deck?:boolean;
  aliases?:string[];
  /** Selecting this place starts the walk at the first point. */trail?:Trail;
  /** Where to stand: a path on the shipped map, clear of buildings. Without one, look for a spot near the marker. */arrival?:[number,number]}

/** A spelling suggestion belongs to a particular query. The catalogue stays unchanged. */
export type Match=Destination&{suggested?:true};

let list:Promise<Catalogue>|undefined;
/* A file of its own, asked for with the first search. A failed `import()` can stay failed until the page is loaded again, a fetch cannot. */
async function load():Promise<Catalogue>{
  return request(new URL('./destinations/places.json',import.meta.url),async r=>{
    if(!r.ok)throw new Error('The list of places did not load: '+r.status);
    return catalogue((await r.json()).places)
  },10000)
}
/** The best matches first, always in the same order. No match gives an empty list. Rejects if the list of places cannot be loaded; the next call tries again. */
export async function searchPlaces(query:string,limit=12):Promise<Match[]>{
  list??=load();
  const mine=list;
  try{return search(await mine,query,limit)}
  catch(e){if(list===mine)list=undefined;throw e}
}
