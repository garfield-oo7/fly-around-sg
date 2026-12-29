import {readFileSync,existsSync} from 'node:fs';
import {gunzipSync,gzipSync} from 'node:zlib';
import {pack} from '../../src/island/packet';

const dir='public/island/';
function side(folder:string){
  const path=dir+folder+'/';
  const read=(k:string)=>JSON.parse(readFileSync(path+k+'.json','utf8'));
  const have=new Set<string>(existsSync(path+'index.json')?read('index'):[]);
  return (k:string)=>have.has(k)?read(k):null
}

// One request per square. Keep the source URLs working for old tabs and tools.
export function* packets(tiles:[number,number][]){
  const shops=side('names'),estates=side('estate');
  for(const [i,j] of tiles){
    const key=i+'_'+j;
    const raw=JSON.parse(gunzipSync(readFileSync(dir+'t/'+key+'.gz')).toString());
    const bytes=pack({raw,e:estates(key)??{},names:shops(key)});
    yield {key,data:gzipSync(bytes,{level:9})}
  }
}
