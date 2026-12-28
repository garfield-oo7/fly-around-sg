import type {LabCtx} from '../../../lab';import type {Ctx,Place,RegionData} from '../../../core/types';
import data from '../../../../data/areas/downtown.json?url';import places from '../../../../data/places/marinabay.json?url';
/** Lends the lab the real map and names, on flat ground, so each landmark can be looked at alone. Map positions stay as they are. */
export async function onMap(c:LabCtx,build:(c:Ctx)=>void){const get=async(u:string)=>(await fetch(u)).json(),[d,p]=await Promise.all([get(data),get(places)]) as [RegionData,{places:Place[]}];
  c.root.position.y=-2.5;c.root.updateMatrixWorld(true);build({...c,id:'marinabay',data:d,places:p.places,ground:()=>2.5} as unknown as Ctx)}
