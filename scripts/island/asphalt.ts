import {readFileSync} from 'node:fs';
import {gunzipSync,gzipSync} from 'node:zlib';
import {deepStrictEqual} from 'node:assert';
import {RoadMask} from '../../src/island/roadmask';
import {toRegion} from '../../src/island/format';
import {streetSurvey} from '../../src/island/keep';

// Save the ends of each span on a scanline, relative to the previous row.
// We can bridge over kerbs as the original tile writes them back on load.
function spans(cells:Uint8Array){
  const N=Math.sqrt(cells.length),last=new Uint16Array(N),out:number[]=[];
  for(let j=2;j<N-2;j++){
    let on=false,n=0;
    for(let i=0;i<N-4;i++){
      const cell=cells[j*N+i+2];
      if(cell===1||on===(cell===2))continue;
      const dx=i-last[n];
      if(Math.abs(dx)<127)out.push(dx+127);
      else out.push(255,i>>8,i&255);
      last[n++]=i;
      on=!on
    }
    out.push(0)
  }
  return Buffer.from(out).toString('base64')
}

/** The sixteen tiles under Marina Bay are prepared on every
 * normal phone start. All other tiles keep using the regular road builder. */
export function asphalt(tiles:[number,number][]){
  const result:Record<string,string>={};
  for(const [i,j] of tiles){
    if(i< -1||i>2||j< -2||j>1)continue;
    const key=i+'_'+j,raw=JSON.parse(gunzipSync(readFileSync('public/island/t/'+key+'.gz')).toString());
    const d=toRegion(raw),yard=streetSurvey(raw,d),m=new RoadMask(raw,d,yard);
    if(!m.any)continue;
    const runs=result[key]=spans(m.cells);
    deepStrictEqual(new RoadMask(raw,d,yard,runs).cells,m.cells,key)
  }
  return gzipSync(JSON.stringify(result))
}
