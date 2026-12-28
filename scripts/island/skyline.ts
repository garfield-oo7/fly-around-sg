import {readFileSync} from 'node:fs';
import {gunzipSync,gzipSync} from 'node:zlib';
import {indexFar} from '../../src/island/farFile';

/** Write the same FAR1 columns in the same order, once per skyline square.
 * Keeping the palettes with each square lets the worker decode it alone. */
export function* skyline(){
  const raw=gunzipSync(readFileSync('public/island/far.bin'));
  if(raw.toString('ascii',0,4)!=='FAR1')throw new Error('Unknown skyline format');
  const {X,Z,H,U,I,J,C,F,P,W,K,PW,PK,num,cor,bins,at}=indexFar(raw.buffer.slice(raw.byteOffset,raw.byteOffset+raw.length));
  for(const [key,list] of bins){
    const n=list.length,m=list.reduce((sum,k)=>sum+C[k],0);
    const header=Buffer.alloc(12);
    header.write('FAR1');
    header.writeUInt32LE(n,4);
    header.writeUInt32LE(m,8);
    const coords=new Int16Array(2*m);
    let offset=0;
    for(const k of list){
      coords.set(P.subarray(2*at[k],2*at[k+1]),offset);
      offset+=2*C[k]
    }
    const bytes=(a:ArrayBufferView)=>Buffer.from(a.buffer,a.byteOffset,a.byteLength);
    const col=(a:Int32Array|Uint16Array|Int16Array|Uint8Array)=>{
      const part=a.slice(0,n);
      for(let i=0;i<n;i++)part[i]=a[list[i]];
      return bytes(part)
    };
    const parts=[header,col(X),col(Z),col(H),col(U),col(I),col(J),bytes(coords),col(C),col(F)];
    if(W&&K&&PW&&PK)parts.push(col(W),col(K),bytes(PW),bytes(PK));
    if(num&&cor)parts.push(col(num),col(cor));
    const file=Buffer.concat(parts);
    yield {key,size:file.length,data:gzipSync(file)}
  }
}
