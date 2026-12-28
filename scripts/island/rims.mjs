// Regenerate after changing the terrain, paths, roads, shore, courts, or grading code.
// With npm run dev running, use node scripts/island/rims.mjs --write
// Omit --write to compare the actual worker's borders, including diagonal corners.
// --grids NEW_DIRECTORY [i_j ...] exports joined ground and deck strips for water_grades.py.
import {mkdirSync,readFileSync,writeFileSync} from 'node:fs';
import assert from 'node:assert/strict';
import {open} from '../check/lib.mjs';
import {footRims} from './foot-rims.mjs';

const write=process.argv.includes('--write');
const at=process.argv.indexOf('--grids'),grids=at<0?null:process.argv[at+1];
const selected=new Set(at<0?[]:process.argv.slice(at+2));
if(at>=0){
  assert(grids&&!write,'Supply a new grid directory, separately from --write');
  mkdirSync(grids)
}
const target='src/island/rims.json';
const index=JSON.parse(readFileSync('public/island/index.json'));
if(!grids)footRims(index,write);
const sides=new Map(),corners=new Map(),rows={};
let edges=0,tiles=0,changed=0,shores=0,max=0;
const mean=a=>a.reduce((l,r)=>l+r,0)/a.length;
const walk=([,s,b])=>s>=.35||s>=-9&&b>=128;

function join(name,a,b){
  const corner=!b;
  const values=Buffer.alloc(16+127*5),water=Buffer.alloc(128*6);
  let bytes=corner?0:16,w=0;
  for(let k=corner?0:1;k<(corner?1:128);k++){
    const samples=corner?a:[a[k],b[k]];
    const h=samples.map(p=>p[0]),s=samples.map(p=>p[1]),beach=samples.map(p=>p[2]);
    const diff=Math.max(...h)-Math.min(...h);
    if(diff){
      max=Math.max(max,diff);changed++;
      const dry=samples.filter(walk).map(p=>p[0]);
      if(!corner&&dry.length===2&&Math.round(h[0]*100)===Math.round(h[1]*100)){
        values[k>>3]|=1<<(k&7);
      }else{
        // Keep a path on its bank and a submerged beach below the surface.
        const y=dry.length?mean(dry):Math.min(...h)<0&&Math.max(...h)>0?Math.min(...h):mean(h);
        values[bytes++]=k;
        bytes=values.writeFloatLE(y,bytes);
      }
    }
    // Far from shore each tile sees a different horizon. Only the narrow
    // coastal band feeds the land, wet sand and water transitions.
    if((s.some(d=>Math.abs(d)<=12)||Math.min(...s)<0&&Math.max(...s)>0)&&s.some(d=>d!==s[0])||beach.some(d=>d!==beach[0])){
      shores++;
      water[w++]=k;
      w=water.writeFloatLE(mean(s),w);
      water[w++]=Math.round(mean(beach));
    }
  }
  if(values.subarray(0,bytes).some(Boolean))rows[name]=values.toString('base64',0,bytes);
  if(w)rows['s'+name]=water.toString('base64',0,w);
}
function visit([i,j],bytes){
  const data=Buffer.from(bytes,'base64');
  assert.equal(data.length,4*129*9);
  let n=0;
  for(const axis of ['x','z'])for(const side of [0,1]){
    const name=axis+(i+(axis==='x'?side:0))+'_'+(j+(axis==='z'?side:0));
    const row=Array.from({length:129},()=>{
      const p=[data.readFloatLE(n),data.readFloatLE(n+4),data[n+8]];n+=9;
      assert(p.every(Number.isFinite),name);
      return p;
    });
    if(axis==='x')for(const z of [0,1]){
      const key='c'+(i+side)+'_'+(j+z);
      if(!corners.has(key))corners.set(key,[]);
      corners.get(key).push(row[z*128]);
    }
    if(!sides.has(name))sides.set(name,row);
    else{join(name,sides.get(name),row);sides.delete(name);edges++}
  }
  tiles++;
}

const {b,p,errors}=await open('chromium',{path:'/scripts/island/rims.html'});
try{
  p.on('response',r=>{if(!r.ok()&&r.status()!==304)errors.push(r.status()+' '+r.url())});
  await p.evaluate(async write=>{
    const [{AREAS},{LANDMARKS},{townS},{southS},{Working},{unzip}]=await Promise.all([
      '/src/areas/index.ts','/src/landmarks/index.ts','/src/areas/town/index.ts','/src/areas/south/index.ts',
      '/src/island/working/index.ts','/src/island/format.ts'
    ].map(s=>import(s)));
    const mods=[...AREAS.filter(m=>m.region==='downtown'),...LANDMARKS,...townS,...southS];
    const working=new Working({},()=>0),ix=await fetch('/island/index.json').then(r=>r.json());
    const heights=Float32Array.from(new Int16Array(await fetch('/island/terrain.bin').then(unzip)),v=>v/10);
    if(heights.length!==ix.terrain.nx*ix.terrain.nz)throw Error('Missing terrain');
    const skip=[...mods.flatMap(m=>m.replaces??[]),...await working.replaces()];
    const paint=[...mods.flatMap(m=>m.paint??[]),...working.paint];
    const w=new Worker('/src/island/tile.worker.ts'+(write?'?unjoined':''),{type:'module'});
    let id=0;
    const ask=(what,data)=>new Promise((resolve,reject)=>{
      w.onmessage=({data})=>{if(!data.part)data.ok?resolve(data):reject(Error(data.error))};
      w.onerror=e=>reject(Error(e.message+' '+e.filename+':'+e.lineno));
      w.postMessage({what,id:++id,...data});
    });
    const facades=Object.assign({},...mods.map(m=>m.facades??{}));
    await ask('init',{terrain:{...ix.terrain,heights},skip,facades,paint,bare:working.bare});
    w.postMessage({what:'signs',id:0,data:null});
    window.measure=async (pair,save)=>{
      const [i,j]=pair,url=new URL('/island/t/'+i+'_'+j+'.gz',location.href).href;
      if(save){
        const base=await ask('base',{i,j,url});
        base.paint?.forEach(bitmap=>bitmap.close());
        const near=await ask('near',{i,j,url});
        const walls=[...base.walls,...near.walls].filter(w=>w[0]==='addStrip');
        const file=new Blob([base.H,base.S,base.B,JSON.stringify({key:i+'_'+j,walls})]);
        const zip=file.stream().pipeThrough(new CompressionStream('gzip'));
        return new Uint8Array(await new Response(zip).arrayBuffer()).toBase64()
      }
      const {rim}=await ask('rim',{i,j,url});
      return btoa(String.fromCharCode(...rim));
    };
  },write);
  for(const [i,j] of index.tiles){
    const key=i+'_'+j;
    if(selected.size&&!selected.has(key))continue;
    const bytes=await p.evaluate(args=>window.measure(...args),[[i,j],!!grids]);
    if(grids){writeFileSync(grids+'/'+key+'.gz',Buffer.from(bytes,'base64'));tiles++}
    else visit([i,j],bytes);
    if(tiles%500===0)console.log('Sampled',tiles);
  }
  assert.deepEqual(errors,[]);
}finally{await b.close()}
if(grids){
  assert.equal(tiles,selected.size||index.tiles.length);
  console.log('Saved grids',tiles);
  process.exit(0)
}
for(const [key,values]of corners)join(key,values);
console.log({tiles,edges,exposed:sides.size,corners:corners.size,changed,shores,max});
assert.equal(tiles*4,edges*2+sides.size);
if(write){
  const data=JSON.stringify(rows,Object.keys(rows).sort(),1)+'\n';
  if(data!==readFileSync(target,'utf8'))writeFileSync(target,data);
}else{
  assert.equal(changed,0,'Ground mismatch');
  assert.equal(shores,0,'Shore mismatch');
}
