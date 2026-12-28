import {readFileSync} from 'node:fs';
import {gunzipSync,gzipSync} from 'node:zlib';
import {surveyKey,type Survey} from '../../src/island/surveyGrid';

/** Split the island-wide survey into independently usable neighbourhoods.
 * Both neighbours keep each edge and all four keep each shared corner. */
export function* surveys(tiles:[number,number][]){
  const rims=JSON.parse(readFileSync('src/island/rims.json','utf8'));
  const paths=JSON.parse(readFileSync('src/island/foot-rims.json','utf8'));
  const blocks=new Map<string,Survey>();
  for(const [i,j] of tiles){
    const key=surveyKey(i,j);
    let block=blocks.get(key);
    if(!block)blocks.set(key,block={rims:{},paths:{},signs:{}});
    for(const a of [0,1]){
      for(const edge of ['x'+(i+a)+'_'+j,'z'+i+'_'+(j+a),'c'+(i+a)+'_'+j,'c'+(i+a)+'_'+(j+1)]){
        for(const k of [edge,'s'+edge])if(k in rims)block.rims[k]=rims[k]
      }
      for(const k of [(i-a)+'_'+j+'_0',i+'_'+(j-a)+'_1'])if(k in paths)block.paths[k]=paths[k]
    }
  }
  const book=gunzipSync(readFileSync('public/island/signs.bin')),n=book.readUInt16LE();
  let start=2+n*8;
  for(let k=0;k<n;k++){
    const p=2+k*8,i=book.readInt16LE(p),j=book.readInt16LE(p+2);
    const signs=book.readUInt16LE(p+4),words=book.readUInt16LE(p+6),end=start+6*(signs+words);
    const block=blocks.get(surveyKey(i,j));
    if(block)block.signs[i+'_'+j]=[signs,book.toString('base64',start,end)];
    start=end
  }
  if(start!==book.length)throw new Error('Invalid signs file');
  for(const [key,block] of blocks)yield {key,data:gzipSync(JSON.stringify(block))}
}
