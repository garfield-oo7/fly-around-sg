// Measures the town streets from the island tiles: outlines of every building id named in src/areas/town/*.ts, and for each street
// a sample every few metres with the distance to the true kerb and to the first wall on both sides. Writes src/areas/town/map.json.
//   node scripts/town/extract.mjs
import fs from 'node:fs';import zlib from 'node:zlib';import path from 'node:path';
const root=path.join(import.meta.dirname,'../..'),T=path.join(root,'public/island/t/'),here=path.join(root,'src/areas/town/');
// name: [centre line, metres between samples]
const STREETS={
  orchard:[[[-3123,-2444],[-3030,-2399],[-2973,-2368],[-2907,-2335],[-2840,-2299],[-2773,-2265],[-2704,-2226],[-2639,-2188],[-2561,-2144],[-2471,-2098],[-2406,-2065],[-2320,-2018],[-2238,-1973],[-2161,-1930],[-2061,-1874],[-1988,-1840],[-1898,-1800],[-1831,-1778],[-1706,-1741],[-1641,-1719],[-1552,-1693],[-1452,-1663],[-1355,-1631],[-1270,-1602],[-1173,-1570],[-1071,-1538],[-989,-1514]],6],
  pagoda:[[[-1168,250],[-1290,180],[-1314,167],[-1348,147],[-1384,126]],4],temple:[[[-1202,301],[-1225,287],[-1288,252],[-1321,233],[-1347,219],[-1416,179]],4],
  trengganu:[[[-1290,180],[-1307,208],[-1321,233],[-1347,280],[-1374,328]],4],smith:[[[-1217,354],[-1253,334],[-1347,280],[-1383,259]],4],sago:[[[-1254,393],[-1280,381],[-1337,348],[-1374,328]],4],
  serangoon:[[[-500,-2332],[-486,-2352],[-470,-2378],[-450,-2409],[-423,-2448],[-386,-2505],[-369,-2531],[-330,-2591],[-297,-2641],[-240,-2727],[-209,-2773],[-163,-2840],[-111,-2907]],6],
  campbell:[[[-387,-2246],[-412,-2265],[-506,-2323]],4],buffalo:[[[-500,-2332],[-516,-2345],[-559,-2380],[-596,-2410],[-633,-2436]],4],
  bussorah:[[[371,-1885],[399,-1843],[424,-1809],[430,-1798],[457,-1759],[481,-1725]],4],haji:[[[260,-1850],[348,-1739],[405,-1667]],3],arab:[[[223,-1933],[267,-1890],[304,-1849],[342,-1806],[377,-1765],[422,-1709]],4],
  boatquay:[[[-428,-104],[-504,-70],[-577,-74],[-646,-96],[-667,-122],[-697,-164],[-716,-200],[-730,-232],[-739,-273],[-739,-295],[-734,-340]],5],
  read:[[[-1124,-702],[-1128,-692],[-1173,-588],[-1186,-556]],4],raffles:[[[-517,22],[-521.5,60],[-523.5,98],[-526,140]],4],terrace:[[[-1117,-535],[-1142,-517.5],[-1181,-499]],2],clarke:[[[-1310,-676],[-1254,-634],[-1200,-600],[-1150,-580]],4]};
const tiles=new Map(),tile=(i,j)=>{const k=i+'_'+j;if(!tiles.has(k)){const f=T+k+'.gz';tiles.set(k,fs.existsSync(f)?JSON.parse(zlib.gunzipSync(fs.readFileSync(f))):null)}return tiles.get(k)};
const ring=(i,j,p)=>{const o=[];for(let n=0;n+1<p.length;n+=2)o.push([i*512+p[n]/10,j*512+p[n+1]/10]);return o};
const segs=(x,z,R)=>{const K=[],W=[];for(let i=Math.floor((x-R)/512);i<=Math.floor((x+R)/512);i++)for(let j=Math.floor((z-R)/512);j<=Math.floor((z+R)/512);j++){const t=tile(i,j);if(!t)continue;for(const k of t.kerb??[]){const p=ring(i,j,k);for(let n=1;n<p.length;n++)K.push([p[n-1],p[n]])}for(const b of t.b??[]){if((b.m??0)>3||b.po||b.h<3&&b.f!=='shophouse')continue;const p=ring(i,j,b.p);p.forEach((q,n)=>W.push([q,p[(n+1)%p.length],b.id]))}}return[K,W]};
const hit=(x,z,dx,dz,S,min,max)=>{let d=max,id=0;for(const[a,b,k]of S){const sx=b[0]-a[0],sz=b[1]-a[1],D=dx*sz-dz*sx;if(Math.abs(D)<1e-9)continue;const t=((a[0]-x)*sz-(a[1]-z)*sx)/D,u=((a[0]-x)*dz-(a[1]-z)*dx)/D;if(u>=0&&u<=1&&t>min&&t<d){d=t;id=k}}return[d,id]};
const r1=v=>Math.round(v*10)/10,out={streets:{},rings:{}};
for(const[name,[P,step]]of Object.entries(STREETS)){const L=[];for(let n=1;n<P.length;n++){const a=P[n-1],b=P[n],l=Math.hypot(b[0]-a[0],b[1]-a[1]),m=Math.max(1,Math.round(l/step));for(let k=0;k<m;k++)L.push([a[0]+(b[0]-a[0])*k/m,a[1]+(b[1]-a[1])*k/m])}L.push(P[P.length-1]);
  // x, z, heading (radians), kerb left, kerb right, wall left, wall right. 60 means none found.
  out.streets[name]=L.map((q,n)=>{const a=L[Math.max(0,n-2)],b=L[Math.min(L.length-1,n+2)],h=Math.atan2(b[0]-a[0],-(b[1]-a[1])),nx=Math.cos(h),nz=Math.sin(h),[K,W]=segs(q[0],q[1],64);return[r1(q[0]),r1(q[1]),Math.round(h*1000)/1000,...[[-1,K,2],[1,K,2],[-1,W,0],[1,W,0]].map(([s,S,m])=>r1(hit(q[0],q[1],nx*s,nz*s,S,m,60)[0]))]})}
// Spots to keep clear: crossings and bus stops, and where walkways under the road come up.
out.keep=[];out.under=[];for(const f of fs.readdirSync(T)){const[i,j]=f.slice(0,-3).split('_').map(Number);if(i<-8||i>2||j<-7||j>2)continue;const t=tile(i,j);for(const c of t.cross??[]){const p=ring(i,j,c),n=p.length;out.keep.push([r1(p.reduce((a,q)=>a+q[0],0)/n),r1(p.reduce((a,q)=>a+q[1],0)/n)])}for(let n=0;n+1<(t.bus?.length??0);n+=2)out.keep.push([r1(i*512+t.bus[n]/10),r1(j*512+t.bus[n+1]/10)]);
  for(const r of t.r??[])if(r.k==='steps'&&!r.br){const p=ring(i,j,r.p);out.under.push([...p[0],...p[p.length-1]].map(r1).concat(r.tn?1:0))}}
{const all=Object.values(out.streets).flat(),near=(q,d)=>all.some(s=>Math.hypot(s[0]-q[0],s[1]-q[1])<d);out.keep=out.keep.filter(q=>near(q,40));out.under=out.under.filter(q=>near(q,45))}
// Two-storey shophouses in Kampong Glam that the height survey reads as one: it saw the eaves, not the ridge.
out.tall={};for(const f of fs.readdirSync(T)){const[i,j]=f.slice(0,-3).split('_').map(Number);if(i<-1||i>1||j<-5||j>-3)continue;for(const b of tile(i,j).b??[]){const[x,z]=ring(i,j,b.p)[0];if(b.f==='shophouse'&&b.h<5.8&&!b.po&&x>215&&x<490&&z>-1960&&z<-1650)out.tall[b.id]=r1(b.h+3.6)}}
const ids=new Set();for(const f of fs.readdirSync(here))if(f.endsWith('.ts'))for(const m of fs.readFileSync(here+f,'utf8').matchAll(/\b([wr]\d{6,}(?:-\d+)?)\b/g))ids.add(m[1]);
for(const f of fs.readdirSync(T)){const[i,j]=f.slice(0,-3).split('_').map(Number);if(i<-8||i>2||j<-7||j>2)continue;const t=tile(i,j);for(const b of[...t.b??[],...t.r??[],...t.a??[]])if(ids.has(b.id)&&!out.rings[b.id])out.rings[b.id]={p:ring(i,j,b.p).map(q=>q.map(r1)),...(b.h?{h:b.h}:{}),...(b.m?{m:b.m}:{})}}
fs.writeFileSync(here+'map.json',JSON.stringify(out).replace(/\]\],"/g,']],\n"').replace(/\},"/g,'},\n"')+'\n');const miss=[...ids].filter(i=>!out.rings[i]);console.log(Object.entries(out.streets).map(([k,v])=>k+' '+v.length).join(', '),'|',Object.keys(out.rings).length,'rings',miss.length?'MISSING '+miss:'',(fs.statSync(here+'map.json').size/1024|0)+' KB');
