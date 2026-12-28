// Copies what the southern shore needs from the map into data.json, in island metres: breakwaters, piers, tracks and the small things people mapped.
//   node src/areas/south/extract.mjs
import fs from 'node:fs';import path from 'node:path';
const here=import.meta.dirname,root=path.join(here,'../../..'),r=v=>Math.round(v*10)/10;
const P={ecp:['eastcoast',8560,-2740,9990,-2080],sentosa:['south',-5300,2890,-3080,4560],harbour:['south',-4350,2050,-3380,3260],labrador:['south',-6480,1700,-5000,2560]};
const KIND=/^(bbq|shelter|picnic_table|bench|cannon|viewpoint|information|toilets|waste_basket|artwork|fitness_station|ruins|lifeguard|station|bar|attraction|drinking_water|mast|playground|elevator|gate|tower|ferry_terminal|pylon)$/;
/** Every building id named in this folder. */
const TAKE=new Set(fs.readdirSync(here).filter(f=>f.endsWith('.ts')).flatMap(f=>[...fs.readFileSync(path.join(here,f),'utf8').matchAll(/'([wr]\d{5,}(?:-\d+)?)'/g)].map(m=>m[1])));
const out={};for(const[k,[reg,x0,z0,x1,z1]]of Object.entries(P)){const d=JSON.parse(fs.readFileSync(path.join(root,`data/areas/${reg}.json`),'utf8')),ox=(d.origin.lon-103.856)*111291.6,oz=-(d.origin.lat-1.285)*110574.6;
  const pt=p=>[r(p[0]+ox),r(p[1]+oz)],in_=p=>p[0]>x0&&p[0]<x1&&p[1]>z0&&p[1]<z1,any=l=>l.some(in_),o=out[k]={};
  o.points=d.points.map(p=>({k:p.kind,n:p.name,x:r(p.x+ox),z:r(p.z+oz)})).filter(p=>KIND.test(p.k)&&in_([p.x,p.z]));
  o.areas=d.areas.filter(a=>/^(breakwater|groyne|pier|beach|rock|sand|reef|attraction|wetland|bridge_deck)$/.test(a.kind)).map(a=>({id:a.id,k:a.kind,n:a.name,p:a.poly.map(pt)})).filter(a=>any(a.p));
  o.ways=d.roads.filter(w=>/^(footway|cycleway|path|pedestrian|steps|track)$/.test(w.cls)).map(w=>({id:w.id,c:w.cls,n:w.name,s:w.surface,b:w.bridge?1:undefined,l:w.layer,p:w.pts.map(pt)})).filter(w=>any(w.p));
  o.buildings=d.buildings.filter(b=>TAKE.has(b.id)).map(b=>({id:b.id,n:b.name,h:b.h,m:b.minH||undefined,p:b.poly.map(pt)}));
  o.lines=(d.lines??[]).filter(l=>/monorail|breakwater|zip_line|chair_lift|cable_car/.test(l.kind)).map(l=>({id:l.id,k:l.kind,n:l.name,b:l.bridge?1:undefined,l:l.layer,p:l.pts.map(pt)})).filter(l=>any(l.p))}
if(process.argv[2]==='show'){for(const k in out)for(const g of ['points','areas','lines'])console.log(k,g,out[k][g].map(q=>[q.k,q.n??'',q.id??'',q.x??q.p?.[0],q.z??q.p?.length].join(' ')).join(' | '));process.exit()}
// The little the ground painter and the tree planter must know before a place is built, kept apart so the start stays light.
const e=out.ecp,flat=l=>l.map(q=>q.p);fs.writeFileSync(path.join(here,'hints.json'),JSON.stringify({parkPads:[...e.points,...out.labrador.points.filter(p=>p.x<-5440)].filter(p=>/^(shelter|bbq|picnic_table)$/.test(p.k)).map(p=>[p.x,p.z]),ecpTracks:flat(e.ways.filter(w=>w.c==='cycleway'&&!w.b&&w.p.length>1)),ecpBeach:flat(e.areas.filter(a=>a.k==='beach')),boardwalk:out.harbour.ways.find(w=>w.id==='w428878459').p,sentosaBeach:flat(out.sentosa.areas.filter(a=>/beach|sand/.test(a.k)))}));
// The tile worker needs only the train clearance along the Sentosa Express.
const rails=out.sentosa.lines.filter(l=>l.k==='monorail'&&(l.l>=3||l.l<0)).map(l=>({path:l.p,gap:l.l<0?3.6:2}));
fs.writeFileSync(path.join(here,'express.json'),JSON.stringify(rails));
fs.writeFileSync(path.join(here,'data.json'),JSON.stringify(out));console.log(Object.entries(out).map(([k,o])=>k+' '+Object.entries(o).map(([a,b])=>a+' '+b.length).join(', ')).join('\n'),fs.statSync(path.join(here,'data.json')).size);
