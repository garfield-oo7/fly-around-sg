import {landHeight} from '../core/ground';
import type {TerrainData} from '../core/types';

export function heightGrid(t:TerrainData){
  const H=new Float32Array(129*129);
  for(let j=0;j<=128;j++)for(let i=0;i<=128;i++)H[j*129+i]=landHeight(t,i*4,j*4);
  return H
}

/** Each byte plane stores the bits changed by grading, relative to the
 * same survey the phone has already loaded. All float bits are preserved. */
export function readFoundation(t:TerrainData,i:number,j:number,bytes:Uint8Array){
  const view=new DataView(bytes.buffer,bytes.byteOffset,bytes.byteLength);
  if(bytes.length!==4+129*129*4||view.getInt16(0)!==i||view.getInt16(2)!==j)throw new Error('Wrong foundation');
  const H=heightGrid(t),target=new Uint8Array(H.buffer);
  for(let k=0;k<target.length;k++)target[k]^=bytes[4+(k%4)*H.length+(k>>2)];
  if(!H.every(Number.isFinite))throw new Error('Bad height');
  return H
}
