import {deepStrictEqual} from 'node:assert';
import {readFileSync} from 'node:fs';
import {gunzipSync,gzipSync} from 'node:zlib';
import {sites} from '../../src/landmarks/sites';
import {mastAnchor} from '../../src/areas/raffles/towers/masts';
import {beachZone} from '../../src/core/ground';
import type {Building,TerrainData} from '../../src/core/types';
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
import {gridHeight} from '../../src/island/terrain';

function pack(t:TerrainData,i:number,j:number,H:Float32Array){
  const survey=new Uint8Array(heightGrid(t).buffer),graded=new Uint8Array(H.buffer);
  const bytes=Buffer.alloc(4+graded.length);
  bytes.writeInt16BE(i,0);bytes.writeInt16BE(j,2);
  for(let n=0;n<graded.length;n++)bytes[4+(n%4)*H.length+(n>>2)]=graded[n]^survey[n];
  deepStrictEqual(readFoundation(t,i,j,bytes),H);
  return gzipSync(bytes,{level:9})
}

/** A distant tower only samples the finished four-metre grid. Do the
 * terrain work in tile.worker.hot up front for those few squares, and
 * bake exact ground heights for rooftop masts that stand outside Marina Bay. */
export function foundations(tiles:[number,number][],terrain:TerrainData,buildings:Building[]=[]){
  const root='public/island/',json=(name:string)=>JSON.parse(readFileSync(root+name+'.json','utf8'));
  const zipped=(name:string)=>JSON.parse(gunzipSync(readFileSync(root+name)).toString());
  const zones=zipped('zones.bin'),rims=JSON.parse(readFileSync('src/island/rims.json','utf8'));
  const estates=new Set(json('estate/index')),names=new Set(json('names/index'));
  const wanted=new Set<string>(),result=new Map<string,Buffer>();
  for(const [x,z,[w,h]] of Object.values(sites)){
    for(let j=Math.floor((z-h)/512);j<=Math.floor((z+h)/512);j++)
      for(let i=Math.floor((x-w)/512);i<=Math.floor((x+w)/512);i++)wanted.add(i+'_'+j)
  }
  const anchors=new Map<string,{b:Building;x:number;z:number}[]>();
  for(const b of buildings){
    const p=mastAnchor(b);
    if(!p)continue;
    const k=Math.floor(p[0]/512)+'_'+Math.floor(p[1]/512);
    let list=anchors.get(k);
    if(!list)anchors.set(k,list=[]);
    list.push({b,x:p[0],z:p[1]})
  }
  for(const [i,j] of tiles){
    const k=i+'_'+j;
    if(!wanted.has(k)&&!anchors.has(k))continue;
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
    if(wanted.has(k))result.set(k,pack(t,i,j,H));
    for(const a of anchors.get(k)??[])a.b.mastBase=gridHeight(H,a.x-i*512,a.z-j*512)
  }
  return result
}
