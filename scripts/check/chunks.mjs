// After npm run build, run node scripts/check/chunks.mjs [dist] with Node 22.18+.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {gunzipSync} from 'node:zlib';
import {encodeHeights,decodeHeights} from '../../src/island/elevations.ts';
import {surveyKey} from '../../src/island/surveyGrid.ts';
import {pack,unpack,isPacket} from '../../src/island/packet.ts';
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
const cityData=JSON.parse(readFileSync(root+'/island/downtown.json'));
let masts=0;
for(const b of cityData.buildings){
  if(b.id==='w47345009')assert(Math.abs(b.mastBase-8.863396)<1e-5,'Capital Tower must use the finished street height');
  if(!Object.hasOwn(b,'mastBase'))continue;
  assert(!b.part&&b.h>=150&&b.poly.length>=3&&Number.isFinite(b.mastBase),b.id+' has an invalid rooftop light elevation');
  delete b.mastBase;
  masts++
}
assert.equal(masts,38);
// Independently check the original beds, skyway and tower inputs. The
// region extends 260 m beyond the hand-built waterfront on each side.
const beds=r=>!r.tunnel&&r.pts.some(([x,z])=>x>655-40&&x<1236+40&&z>-104-40&&z<452+40);
const skyway=r=>r.id==='w687915906';
assert(areaData.roads.some(skyway));
assert.deepEqual(cityData.roads.filter(beds),areaData.roads.filter(beds));
assert.deepEqual(cityData.roads.find(skyway),areaData.roads.find(skyway));
const inBay=({poly})=>{
  const x=poly.map(p=>p[0]),z=poly.map(p=>p[1]);
  return Math.max(...x)>=-590&&Math.min(...x)<=1510&&Math.max(...z)>=-960&&Math.min(...z)<=780
};
assert.deepEqual(cityData,{
  ...areaData,
  roads:areaData.roads.filter(r=>beds(r)||skyway(r)),
  buildings:areaData.buildings.filter(b=>b.h>=150||inBay(b)),
  areas:areaData.areas.filter(a=>a.kind==='water'||inBay(a))
});
for(const id of ['w1157548672','w1566728325','w172364975','w171999284','w46595395'])
  assert(cityData.buildings.some(b=>b.id===id),'Missing tower or waterfront outline '+id);
console.log('Rooftop masts on graded terrain',masts);
console.log('Identical retained waterfront features',cityData.buildings.length,cityData.roads.length,cityData.areas.length,areaData.trees.length);
const buffer=bytes=>bytes.buffer.slice(bytes.byteOffset,bytes.byteOffset+bytes.byteLength);

function checkGrid(raw,width,packed){
  const height=raw.length/width,want=Float32Array.from(raw,h=>h/10);
  const result=decodeHeights(buffer(packed),width,height);
  assert.deepEqual(new Int32Array(result.buffer),new Int32Array(want.buffer));
  assert.throws(()=>decodeHeights(buffer(packed.subarray(0,-1)),width,height));
  assert.throws(()=>decodeHeights(buffer(Buffer.concat([packed,Buffer.of(0)])),width,height));
  const badMagic=Buffer.from(packed);badMagic[0]^=1;
  assert.throws(()=>decodeHeights(buffer(badMagic),width,height));
  if(height>1)assert.throws(()=>decodeHeights(buffer(packed),width,height-1));
  const overflow=Buffer.from(packed);overflow.writeUInt32LE(0xffffffff,24);
  assert.throws(()=>decodeHeights(buffer(overflow),width,height))
}
const values=new Int16Array([-32768,32767,0,-127,128,-128,126,1,0,1000,-999,99]);
for(const width of [1,4,12]){
  checkGrid(values,width,encodeHeights(values,width))
}
for(const width of [1,2,9,64,131]){
  for(const grid of [new Int16Array(width*8).fill(-30),Int16Array.from({length:width*12},(_,i)=>
    Math.floor(i/width)%5===0||i%6===1?-30:(i*347)%65536-32768)]){
    checkGrid(grid,width,encodeHeights(grid,width))
  }
}
// Repeat the same shoreline, then change one bank at a time. The
// header must distinguish water from a land sample at the old sentinel.
const tide=Int16Array.from([
  4,4,-30,2,3,4,4,7,
  4,4,-30,2,3,4,4,7,
  4,2,-30,2,3,4,4,7,
  4,2,-30,2,3,5,4,7,
  4,4,4,4,4,4,4,4
]);
checkGrid(tide,8,encodeHeights(tide,8,4));
const seaMix=Int16Array.from({length:64},(_,i)=>i%3===0?-30:(i%2?32767:-32768));
checkGrid(seaMix,8,encodeHeights(seaMix,8));
const oneLand=encodeHeights(new Int16Array([25]),1);
const badNib=Buffer.from(oneLand);badNib[badNib.length-1]|=0x10;
assert.throws(()=>decodeHeights(buffer(badNib),1,1));
const bigLand=encodeHeights(new Int16Array([1000]),1);
const badEsc=Buffer.from(bigLand);badEsc[badEsc.length-2]=50;badEsc[badEsc.length-1]=0;
assert.throws(()=>decodeHeights(buffer(badEsc),1,1));
const original=new Int16Array(buffer(gunzipSync(read('terrain.bin'))));
assert.equal(original.length,index.terrain.nx*index.terrain.nz);
checkGrid(original,index.terrain.nx,gunzipSync(readFileSync(root+'/island/relief.gz')));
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

// Every FAR2 square and the whole-island bundle must yield the original polygon order,
// material choices and terrain lookup coordinates, and reject truncated bytes.
const city=indexFar(buffer(gunzipSync(read('far.bin'))));
let buildings=0,vertices=0;
for(const [key,list] of city.bins){
  const raw=gunzipSync(readFileSync(root+'/island/far/'+key.replace(',','_')+'.gz'));
  assert.equal(raw.toString('ascii',0,4),'FAR2',key+' must be FAR2');
  const local=indexFar(buffer(raw));
  assert.deepEqual([...local.bins.keys()],[key]);
  assert.equal(local.X.length,list.length);
  for(const k of ['PW','PK'])assert.deepEqual(local[k],city[k]);
  for(const [j,i] of list.entries()){
    for(const k of ['X','Z','H','U','I','J','C','F','W','K','num','cor'])assert.equal(local[k]?.[j],city[k]?.[i]);
    assert.deepEqual(local.P.subarray(2*local.at[j],2*local.at[j+1]),city.P.subarray(2*city.at[i],2*city.at[i+1]));
    buildings++;
    vertices+=city.C[i]
  }
  assert.throws(()=>indexFar(buffer(raw.subarray(0,-1))),key+' truncated FAR2')
}
assert.equal(buildings,city.X.length);
assert.equal(vertices,city.P.length/2);
const allRaw=gunzipSync(readFileSync(root+'/island/far/all.gz'));
assert.equal(allRaw.toString('ascii',0,4),'FAR2','far/all.gz must be FAR2');
const allFar=indexFar(buffer(allRaw));
assert.deepEqual(allFar.bins,city.bins);
assert.deepEqual(allFar.at,city.at);
assert.equal(allFar.X.length,city.X.length);
for(const k of ['X','Z','H','U','I','J','P','C','F','W','K','PW','PK','num','cor'])assert.deepEqual(allFar[k],city[k]);
assert.throws(()=>indexFar(buffer(allRaw.subarray(0,-1))),'all truncated FAR2');
const corrupt=Buffer.from(allRaw);
corrupt.fill(0xff,36,41);
assert.throws(()=>indexFar(buffer(corrupt)),/delta/);
const invalid=Buffer.from(allRaw);
invalid.writeUInt32LE(0xffffffff,8);
assert.throws(()=>indexFar(buffer(invalid)),/vertex count/);
console.log('Identical FAR2 skyline polygons',{squares:city.bins.size,buildings,vertices});

// Every packed tile must match the shipped source and the two optional
// layers. Compare before the worker starts editing the terrain and roads.
{
  const layer=name=>{
    const have=new Set(JSON.parse(read(name+'/index.json')));
    return key=>have.has(key)?JSON.parse(read(name+'/'+key+'.json')):null
  };
  const estates=layer('estate'),shops=layer('names');
  let wire=0,before=0;
  for(const [i,j]of index.tiles){
    const key=i+'_'+j;
    const bytes=readFileSync(root+'/island/t2/'+key+'.gz');
    const source=read('t/'+key+'.gz');
    assert.deepEqual(source,readFileSync(root+'/island/t/'+key+'.gz'));
    const buf=gunzipSync(bytes);
    const raw=JSON.parse(gunzipSync(source));
    assert.deepEqual(unpack(buf),{raw,e:estates(key)??{},names:shops(key)},key);
    before+=source.length;
    if(!wire){
      const bad=Buffer.from(buf);bad[3]^=0x01;
      for(const b of [bad,buf.subarray(0,6),buf.subarray(0,-1),Buffer.concat([buf,Buffer.of(0)])])
        assert.throws(()=>unpack(b))
    }
    wire+=bytes.length
  }
  // Empty arrays, boundary deltas, non-zero offsets and malformed metadata.
  for(const k of ['lamp','lamp2','bollard','bus','arrow','arrow2','t']){
    const sample={raw:{v:1,i:0,j:0,land:1,[k]:[]},e:{},names:null};
    assert.deepEqual(unpack(pack(structuredClone(sample))),sample,'empty '+k)
  }
  // Deltas carry across fields. From INT_MIN, -1 is exactly INT_MAX
  // steps away and zero is one too far for the signed escape.
  const edges={raw:{v:1,i:0,j:0,land:1,
    lamp:[0,0,103,-104,6222,-6224,0,0,0x7fffffff,-0x80000000],
    lane:[['W']],arrow:[10,-1,90,'L']},e:{},names:null};
  const overflow=structuredClone(edges);
  overflow.raw.arrow[1]=0;
  assert.throws(()=>pack(overflow),/Invalid tile delta/);
  const encoded=pack(structuredClone(edges)),padded=new Uint8Array(encoded.length+7);
  padded.set(encoded,5);
  const slice=padded.subarray(5,5+encoded.length);
  assert.equal(isPacket(slice),true);
  assert.equal(isPacket(new Uint8Array([83,0,0,0])),false);
  assert.deepEqual(unpack(slice),edges);
  const raw={v:1,i:0,j:0,land:1};
  const invalid=(body,labels=[],data=[])=>{
    const header=Buffer.from(JSON.stringify([{raw,e:{},names:null,...body},labels]));
    const prefix=Buffer.from(slice.subarray(0,8));
    prefix.writeUInt32LE(header.length,4);
    assert.throws(()=>unpack(Buffer.concat([prefix,header,Buffer.from(data)])))
  };
  invalid({raw:1});
  invalid({e:1});
  invalid({names:1});
  invalid({raw:{...raw,kerb:123}});
  invalid({raw:{...raw,lane:[0]}},[123]);
  invalid({raw:{...raw,lamp:2**31}});
  invalid({raw:{...raw,arrow:4}},[],[0,0,1]);
  console.log('Street packets:',index.tiles.length,'identical tiles with shops and estates.',before,'source bytes,',wire,'packed.')
}
