// Copies the map outlines of every building id named in src/landmarks/*.ts, but for the list in index.ts, out of the island tiles into outlines.json.
//   node src/landmarks/extract.mjs
import fs from 'node:fs';import zlib from 'node:zlib';import path from 'node:path';
const here=import.meta.dirname,D=path.join(here,'../../public/island/t/'),ids=new Set();
for(const f of fs.readdirSync(here))if(f.endsWith('.ts')&&f!=='index.ts')for(const m of fs.readFileSync(path.join(here,f),'utf8').matchAll(/'([wr]\d{5,}(?:-\d+)?)'/g))ids.add(m[1]);
const out={},kids={},r=v=>Math.round(v*10)/10;
for(const f of fs.readdirSync(D)){const t=JSON.parse(zlib.gunzipSync(fs.readFileSync(D+f)));const ring=p=>{const q=[];for(let i=0;i<p.length;i+=2)q.push([r(t.i*512+p[i]/10),r(t.j*512+p[i+1]/10)]);return q};
  for(const b of t.b??[])if(b.pr&&ids.has(b.pr))(kids[b.pr]??=[]).push({p:ring(b.p),h:b.h,...(b.m?{m:b.m}:{})});
  for(const b of[...(t.b??[]),...(t.a??[])])if(ids.has(b.id)&&!out[b.id])out[b.id]={p:ring(b.p),...(b.H?{H:b.H.map(ring)}:{}),...(b.h?{h:b.h}:{}),...(b.m?{m:b.m}:{})}}
for(const k in kids)if(out[k])out[k].parts=kids[k].sort((a,b)=>a.h-b.h);
fs.writeFileSync(path.join(here,'outlines.json'),'{\n'+Object.keys(out).sort().map(k=>`"${k}":${JSON.stringify(out[k])}`).join(',\n')+'\n}\n');
const miss=[...ids].filter(i=>!out[i]);console.log(Object.keys(out).length,'outlines',miss.length?'MISSING '+miss.join():'');
