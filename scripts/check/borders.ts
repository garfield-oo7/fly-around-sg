// Compare preliminary grades every 4 m, before estate, shore, road and final border adjustments.
// Check the finished grids with node scripts/island/rims.mjs against npm run dev
//   npx rolldown scripts/check/borders.ts --platform node --file tmp/borders.mjs && node tmp/borders.mjs        PLAIN=1 leaves out src/island/strand.ts
import fs from 'node:fs';import zlib from 'node:zlib';
import {toRegion,localTerrain} from '../../src/island/format';import {levelled} from '../../src/island/level';import {pools} from '../../src/island/pools';
const D='public/island/',ix=JSON.parse(fs.readFileSync(D+'index.json','utf8')),q=zlib.gunzipSync(fs.readFileSync(D+'terrain.bin')),m=ix.terrain,I=new Int16Array(q.buffer.slice(q.byteOffset,q.byteOffset+q.byteLength)),T:any={x0:m.x0,z0:m.z0,cell:m.cell,nx:m.nx,nz:m.nz,heights:Float32Array.from(I,v=>v*m.unit)};
const at=(t:any,x:number,z:number)=>{const u=(x-t.x0)/t.cell,v=(z-t.z0)/t.cell,i=Math.floor(u),j=Math.floor(v),f=u-i,g=v-j,k=j*t.nx+i,H=t.heights;let s=0,w=0;
  const a=H[k],b=H[k+1],c=H[k+t.nx],d=H[k+t.nx+1];
  if(a>.5){const q=(1-f)*(1-g);s+=a*q;w+=q}
  if(b>.5){const q=f*(1-g);s+=b*q;w+=q}
  if(c>.5){const q=(1-f)*g;s+=c*q;w+=q}
  if(d>.5){const q=f*g;s+=d*q;w+=q}
  const low=t.low&&(t.low[k]|t.low[k+1]|t.low[k+t.nx]|t.low[k+t.nx+1]);return w>.001?Math.max(low?.5:1.6,s/w):1.8};
const part=+(process.env.PART??0),parts=+(process.env.PARTS??1),cols=ix.tiles.map((t:any)=>t[0]),a0=Math.min(...cols),span=Math.max(...cols)-a0+1,lo=a0+Math.floor(span*part/parts),hi=a0+Math.floor(span*(part+1)/parts);
const edge=new Map<string,Float32Array>();let bad=0,n=0,worst=0,where='',soft=0;
const cmp=(k:string,h:Float32Array)=>{const o=edge.get(k);if(!o){edge.set(k,h);return}edge.delete(k);for(let i=0;i<h.length;i++){n++;const d=Math.abs(h[i]-o[i]);if(d>.15){bad++;if(process.env.SAY&&d>.4)console.log(k,i*4,h[i].toFixed(1),o[i].toFixed(1))}if(d>worst){worst=d;where=k+' at '+i*4}}};
for(const[i,j]of ix.tiles as number[][]){if(i<lo||i>hi)continue;const d=toRegion(JSON.parse(zlib.gunzipSync(fs.readFileSync(`${D}t/${i}_${j}.gz`)).toString()));pools(d);if(process.env.PLAIN)d.areas=d.areas.filter(a=>!/^(wood|forest|mangrove|wetland|scrub|heath|mud)$/.test(a.kind));const t:any=levelled(localTerrain(T,i,j),d,process.env.PLAIN?1e7:i*512,process.env.PLAIN?1e7:j*512);if(t.low)soft++;
  const E=(f:(k:number)=>[number,number])=>Float32Array.from({length:129},(_,k)=>at(t,...f(k*4)));if(i>lo)cmp(`x${i}_${j}`,E(k=>[0,k]));if(i<hi)cmp(`x${i+1}_${j}`,E(k=>[512,k]));if(i<hi){cmp(`z${i}_${j}`,E(k=>[k,0]));cmp(`z${i}_${j+1}`,E(k=>[k,512]))}}
console.log(JSON.stringify({points:n,over15cm:bad,worst:+worst.toFixed(2),where,softTiles:soft}));
