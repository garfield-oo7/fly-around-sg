import {deepStrictEqual} from 'node:assert';
import {readFileSync} from 'node:fs';
import {gunzipSync,gzipSync} from 'node:zlib';
import {sites} from '../../src/landmarks/sites';
import {beachZone} from '../../src/core/ground';
import type {TerrainData} from '../../src/core/types';
import {bedded,whole} from '../../src/kit/estate';
import {halls} from '../../src/kit/hawker';
import {attachNames} from '../../src/kit/shopfronts';
import {localTerrain,toRegion,zoned} from '../../src/island/format';
import {alignFootpaths} from '../../src/island/footpaths';
import {cityBank} from '../../src/island/cityPlaza';
import {lancharBanks} from '../../src/island/lanchar';
import {pools} from '../../src/island/pools';
import {levelled,eased} from '../../src/island/level';
import {joinHeights} from '../../src/island/rim';
import {heightGrid,readFoundation} from '../../src/island/foundations';

function pack(t:TerrainData,i:number,j:number,H:Float32Array){
  const survey=new Uint8Array(heightGrid(t).buffer),graded=new Uint8Array(H.buffer);
  const bytes=Buffer.alloc(4+graded.length);
  bytes.writeInt16BE(i,0);bytes.writeInt16BE(j,2);
  for(let n=0;n<graded.length;n++)bytes[4+(n%4)*H.length+(n>>2)]=graded[n]^survey[n];
  deepStrictEqual(readFoundation(t,i,j,bytes),H);
  return gzipSync(bytes,{level:9})
}

/** A distant tower only samples the finished four-metre grid. Do the
 * terrain work in tile.worker.hot up front for those few squares. */
export function foundations(tiles:[number,number][],terrain:TerrainData){
  const root='public/island/',json=(name:string)=>JSON.parse(readFileSync(root+name+'.json','utf8'));
  const zipped=(name:string)=>JSON.parse(gunzipSync(readFileSync(root+name)).toString());
  const zones=zipped('zones.bin'),rims=JSON.parse(readFileSync('src/island/rims.json','utf8'));
  const estates=new Set(json('estate/index')),names=new Set(json('names/index'));
  const wanted=new Set<string>(),result=new Map<string,Buffer>();
  for(const [x,z,[w,h]] of Object.values(sites)){
    for(let j=Math.floor((z-h)/512);j<=Math.floor((z+h)/512);j++)
      for(let i=Math.floor((x-w)/512);i<=Math.floor((x+w)/512);i++)wanted.add(i+'_'+j)
  }
  for(const [i,j] of tiles){
    const k=i+'_'+j;
    if(!wanted.has(k))continue;
    const raw=zipped('t/'+k+'.gz');
    zoned(raw,zones[k]);alignFootpaths(raw);cityBank(raw);
    const d=toRegion(raw);
    lancharBanks(raw,d);pools(d);
    whole(d,estates.has(k)?json('estate/'+k):{});
    if(names.has(k))attachNames(d.buildings,json('names/'+k));
    // Beaches depend on the worker's canvas raster.
    if(d.areas.some(beachZone))continue;
    const t=localTerrain(terrain,i,j),grade=levelled(t,d,i*512,j*512);
    const H=heightGrid(eased(grade,bedded(t,grade,d,halls(d.buildings)),d));
    joinHeights(H,i,j,rims);
    result.set(k,pack(t,i,j,H))
  }
  return result
}
