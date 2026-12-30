import {request} from '../core/request.ts';

/** Estate footprints and shop names each have one index and a file only on
    tiles with data. Missing optional data is fine for an ordinary request. */
export function tileLayer<T>(folder:string,empty:()=>T){
  let index:Promise<Set<string>>|undefined;
  return async(url:string):Promise<T>=>{
    const m=url.match(/^(.*\/)t\/([^/]+)\.gz/);
    if(!m)return empty();
    const dir=m[1]+folder+'/';
    const get=(key:string)=>request(dir+key+'.json',async r=>r.ok?r.json():null,4000).catch(()=>null);
    index??=get('index').then(list=>{
      // Share a valid empty index, but let the next tile retry a failed one.
      if(!Array.isArray(list)){index=undefined;return new Set<string>()}
      return new Set<string>(list)
    });
    if(!(await index).has(m[2]))return empty();
    const data=await get(m[2]);
    return data??empty()
  }
}

/** Only this build's marked files have the immutable policy. An old mark
    can serve different bytes at the same URL after a deployment. */
export function immutableUntil(r:Response,start:number){
  if(!/^public,\s*max-age=31536000,\s*immutable$/i.test(r.headers.get('cache-control')??''))return 0;
  const date=r.headers.get('date'),age=Number(r.headers.get('age'))*1000;
  return Math.min(date?Date.parse(date):start,start-age)+31536000000
}
