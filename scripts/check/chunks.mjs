// After npm run build, run node scripts/check/chunks.mjs [dist] with Node 22.18+.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {gunzipSync} from 'node:zlib';
import {encodeHeights,decodeHeights} from '../../src/island/elevations.ts';
import {surveyKey} from '../../src/island/surveyGrid.ts';
import {indexFar} from '../../src/island/farFile.ts';
import {clearCell,cleared} from '../../src/island/clearings.ts';

const root=process.argv[2]??'dist';
const read=name=>readFileSync('public/island/'+name);
const index=JSON.parse(read('index.json'));
// Compare worker-local coordinates with world cells, including the sign bit
// and crowns that overhang the edge of their tile.
const rows=new Map(),cells=new Set();
for(const x of [-513,-512,-1,0,15,31,512])for(const z of [-513,-16,-1,0,496,511,512]){
  clearCell(rows,x,z);
  cells.add(Math.floor(x/16)*8192+Math.floor(z/16))
}
for(let i=-2;i<=1;i++)for(let j=-2;j<=1;j++)for(let x=-1;x<=32;x++)for(let z=-1;z<=32;z++){
  const key=(i*32+x)*8192+j*32+z;
  assert.equal(cleared(rows,i,j,x*16+4,z*16+4),cells.has(key))
}
const {points,lines,...areaData}=JSON.parse(readFileSync('data/areas/downtown.json'));
assert.deepEqual(JSON.parse(readFileSync(root+'/island/downtown.json')),areaData);
console.log('Identical downtown features',areaData.buildings.length,areaData.roads.length,areaData.areas.length,areaData.trees.length);
const buffer=bytes=>bytes.buffer.slice(bytes.byteOffset,bytes.byteOffset+bytes.byteLength);

function checkGrid(raw,width,packed){
  const result=decodeHeights(buffer(packed),width,raw.length/width);
  assert.deepEqual(result,Float32Array.from(raw,h=>h/10));
  assert.throws(()=>decodeHeights(buffer(packed.subarray(0,-1)),width,raw.length/width))
}
const values=new Int16Array([-32768,32767,0,-127,128,-128,126,1,0,1000,-999,99]);
for(const width of [1,4,12])checkGrid(values,width,encodeHeights(values,width));
const original=new Int16Array(buffer(gunzipSync(read('terrain.bin'))));
assert.equal(original.length,index.terrain.nx*index.terrain.nz);
checkGrid(original,index.terrain.nx,gunzipSync(readFileSync(root+'/island/slopes.gz')));
console.log('Identical terrain heights',original.length);

// Check each consumer, including all owners of a shared corner. A union of
// the tables would miss a record copied to only one side of a block seam.
const rims=JSON.parse(readFileSync('src/island/rims.json'));
const paths=JSON.parse(readFileSync('src/island/foot-rims.json'));
const blocks=new Map(),seenRims=new Set(),seenPaths=new Set();
const signs=new Map(),book=gunzipSync(read('signs.bin')),count=book.readUInt16LE();
let offset=2+count*8;
for(let n=0;n<count;n++){
  const p=2+n*8,i=book.readInt16LE(p),j=book.readInt16LE(p+2),s=book.readUInt16LE(p+4),w=book.readUInt16LE(p+6);
  const end=offset+(s+w)*6;
  signs.set(i+'_'+j,[s,book.toString('base64',offset,end)]);
  offset=end
}
assert.equal(offset,book.length);
let records=0;
for(const [i,j] of index.tiles){
  const id=surveyKey(i,j);
  if(!blocks.has(id))blocks.set(id,JSON.parse(gunzipSync(readFileSync(root+'/island/survey/'+id+'.gz'))));
  const block=blocks.get(id),tile=i+'_'+j;
  const sides=[['x',i,j],['x',i+1,j],['z',i,j],['z',i,j+1]];
  for(const x of [i,i+1])for(const z of [j,j+1])sides.push(['c',x,z]);
  for(const [axis,x,z] of sides)for(const prefix of ['','s']){
    const name=prefix+axis+x+'_'+z;
    assert.equal(block.rims[name],rims[name],tile+' rim '+name);
    if(name in rims)seenRims.add(name)
  }
  for(const [x,z,k] of [[i,j,0],[i-1,j,0],[i,j,1],[i,j-1,1]]){
    const name=[x,z,k].join('_');
    assert.deepEqual(block.paths[name],paths[name],tile+' path '+name);
    if(name in paths)seenPaths.add(name)
  }
  assert.deepEqual(block.signs[tile],signs.get(tile),tile+' signs');
  if(block.signs[tile])records+=Buffer.from(block.signs[tile][1],'base64').length/6
}
assert.equal(seenRims.size,Object.keys(rims).length);
assert.equal(seenPaths.size,Object.keys(paths).length);
assert.equal(records,(book.length-2-count*8)/6);
console.log('Identical survey records',{tiles:index.tiles.length,blocks:blocks.size,rims:seenRims.size,paths:seenPaths.size,signsAndWords:records});

// Every block must yield the original polygon order and material choices,
// including the optional facade palettes, accent colour and corner flags.
const city=indexFar(buffer(gunzipSync(read('far.bin'))));
let buildings=0,vertices=0;
for(const [key,list] of city.bins){
  const file=readFileSync(root+'/island/far/'+key.replace(',','_')+'.gz');
  const local=indexFar(buffer(gunzipSync(file)));
  assert.deepEqual([...local.bins.keys()],[key]);
  assert.equal(local.X.length,list.length);
  for(const k of ['PW','PK'])assert.deepEqual(local[k],city[k]);
  for(const [j,i] of list.entries()){
    for(const k of ['X','Z','H','U','I','J','C','F','W','K','num','cor'])assert.equal(local[k]?.[j],city[k]?.[i]);
    assert.deepEqual(local.P.subarray(2*local.at[j],2*local.at[j+1]),city.P.subarray(2*city.at[i],2*city.at[i+1]));
    buildings++;
    vertices+=city.C[i]
  }
}
assert.equal(buildings,city.X.length);
assert.equal(vertices,city.P.length/2);
console.log('Identical skyline polygons',{squares:city.bins.size,buildings,vertices});
