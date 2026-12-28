// node scripts/island/gates.mjs after generating the island tiles and landmark outlines.
// The game and the floodlight layout in piers.py use the same occupied gates.
import {rolldown} from 'rolldown';
import fs from 'node:fs';
import {gunzipSync} from 'node:zlib';
import {pathToFileURL} from 'node:url';
import path from 'node:path';

const dir=path.resolve('data/raw/island'),out=path.join(dir,'gates.tmp.mjs'),V='\0gates';
fs.mkdirSync(dir,{recursive:true});
const bundle=await rolldown({input:V,platform:'node',plugins:[{
  name:'gate-geometry',
  resolveId:i=>i===V?i:/[?](url|raw|worker)/.test(i)?'\0stub':null,
  load:i=>i==='\0stub'?'export default ""':i===V?`
    export {simple,around,clip,outline} from ${JSON.stringify(path.resolve('src/landmarks/util.ts'))};
    export {area,box,dist,inPoly,segDist} from ${JSON.stringify(path.resolve('src/core/geo.ts'))};
  `:null
}]});
await bundle.write({file:out,format:'esm',codeSplitting:false});
globalThis.self??=globalThis;
const {simple,around,clip,outline,area,box,dist,inPoly,segDist}=await import(pathToFileURL(out));
fs.rmSync(out);
const halls=['w744653030','w173010412','w173010413','w409015814'];
const polys=halls.map(id=>simple(outline(id).p,2));
const city=[[[14190,-7120],[14564,-7066],[15030,-8060],[15117,-8364],[14760,-8520]],
            [[13880,-5480],[14096,-5480],[14262,-6007],[14340,-6320],[13880,-6400]]];
const site=box(polys.flat()),buildings=[],aprons=[],closures=[];
for(let i=Math.floor((site.x0-120)/512);i<=Math.floor((site.x1+120)/512);i++)
  for(let j=Math.floor((site.z0-120)/512);j<=Math.floor((site.z1+120)/512);j++){
    const tile=JSON.parse(gunzipSync(fs.readFileSync('public/island/t/'+i+'_'+j+'.gz')));
    const ring=p=>Array.from({length:p.length/2},(_,k)=>[i*512+p[2*k]/10,j*512+p[2*k+1]/10]);
    for(const b of tile.b??[])if(b.p.length>=6)buildings.push(ring(b.p));
    for(const a of tile.a??[]){
      if(a.k==='apron')aprons.push(ring(a.p));
      if(a.k==='construction')closures.push(ring(a.p))
    }
  }

// The map draws separate patches of concrete between gates. Stay within
// the 33 m verge painted by Ground, with room under the main gear.
function paved([x,z]){
  return !closures.some(p=>inPoly(x,z,p))&&aprons.some(p=>inPoly(x,z,p)||p.some((a,i)=>segDist(x,z,a,p[(i+1)%p.length])<25))
}
// Clip each footprint to the rectangle swept by an aircraft and its wing tips.
function occupied([x,z],[dx,dz],length,width){
  return buildings.some(p=>{
    const local=p.map(([u,v])=>[(u-x)*dx+(v-z)*dz,(u-x)*dz-(v-z)*dx]);
    const front=clip(local,1,0,-length/2-2),back=clip(front,-1,0,-length/2-2);
    return Math.abs(area(clip(clip(back,0,1,-width),0,-1,-width)))>1e-6
  })
}

const layout={},jets=[],reserved=[];
const inside=p=>polys.some(q=>inPoly(...p,q))||city.some(q=>inPoly(...p,q));
for(const [i,poly] of polys.entries()){
  const cw=Math.sign(area(poly)),L=poly.reduce((d,p,j)=>d+dist(p,poly[(j+1)%poly.length]),0);
  const gates=layout[halls[i]]=[];
  for(const {p,t} of around(poly,Math.round(L/6))){
    const n=[t[1]*cw,-t[0]*cw];
    const at=(d,o)=>[p[0]+n[0]*d+t[0]*o,p[1]+n[1]*d+t[1]*o];
    for(const [len,span,k] of [[66,34,0],[39,20,1]]){
      const mid=at(13+len/2,0);
      if(reserved.some(e=>dist(e,mid)<(k?56:70)))continue;
      let ok=true;
      for(let d=3;d<=len+30&&ok;d+=9)for(const o of [-span,-span/2,0,span/2,span])
        if(inside(at(d,o))){ok=false;break}
      if(!ok)continue;
      // Leave a blocked gate vacant without moving every later gate or its lights.
      reserved.push(mid);
      if((reserved.length*7)%10<2||!paved(mid)||occupied(mid,n,len,span))break;
      const [x,z]=mid.map(v=>Math.round(v*10)/10),yaw=Math.atan2(n[0],n[1]);
      gates.push([k,x,z,Math.round(yaw*1e5)/1e5]);
      jets.push([k,x,z,Math.round((360-yaw*180/Math.PI)%360)]);
      break
    }
  }
}
fs.writeFileSync('src/landmarks/gates.json',JSON.stringify(layout)+'\n');
fs.writeFileSync(path.join(dir,'gates.json'),JSON.stringify(jets));
console.log(jets.length,'aircraft at gates');
