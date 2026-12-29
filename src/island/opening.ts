import {at,packedMap} from '../core/at';

// WebKit can request a preloaded map a second time. Let the normal
// map reader consume each response directly, including on a slow link.
const files=new Map<string,Promise<Response>>();
let started=false;
const stop=new AbortController();

export function startOpening(){
  if(started||!packedMap)return;
  started=true;
  for(const name of ['index.json','relief.gz','working.bin','downtown.json']){
    const url=at('/island/'+name),response=fetch(url,{signal:stop.signal});
    void response.catch(()=>{}); // The map reader handles failures and retries.
    files.set(url,response)
  }
}

export function cancelOpening(){
  started=true;
  stop.abort();
  files.clear()
}

export function fetchMap(url:string){
  const ready=files.get(url);
  if(!ready)return fetch(url);
  files.delete(url);
  return ready
}
