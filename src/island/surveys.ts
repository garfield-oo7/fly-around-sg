import rims from './rims.json?url';
import paths from './foot-rims.json?url';
import {at,packedMap} from '../core/at';
import {request} from '../core/request';
import {giveSigns} from './signs';
import {unzip} from './format';
import {surveyKey,type Survey} from './surveyGrid';

// The dev server has the two tables. The offline map tools import them as
// objects. Keep them as separate assets in a build for failed block requests.
const table=async(url:string)=>typeof url==='string'?request(url,r=>r.json(),12000):url;
type Tables=Omit<Survey,'signs'> & {signs?:Survey['signs']};
let all:Promise<Tables>|undefined;
const original=():Promise<Tables>=>all??=Promise.all([table(rims),table(paths)]).then(([rims,paths])=>{
  if(packedMap)void fetch(at('/island/signs.bin')).then(r=>r.ok?r.arrayBuffer():null).catch(()=>null).then(giveSigns);
  return {rims,paths}
}).catch(e=>{all=undefined;throw e});
const blocks=new Map<string,Promise<Tables>>();

/** Repeated tile requests from one worker share both the fetch and the decode. */
export function survey(i:number,j:number){
  if(!packedMap||all)return original();
  const key=surveyKey(i,j);
  let result=blocks.get(key);
  if(result)return result;
  result=request(at('/island/survey/'+key+'.gz'),unzip,7000)
    .then(bytes=>{
      const s=JSON.parse(new TextDecoder().decode(bytes)) as Survey;
      if(!s.rims||!s.paths||!s.signs)throw new Error('Incomplete survey '+key);
      return s
    })
    .catch(()=>{
      // Once the full tables are in flight, no other tile needs to retry.
      blocks.clear();
      return original()
    });
  blocks.set(key,result);
  if(blocks.size>6)blocks.delete(blocks.keys().next().value!);
  return result
}
