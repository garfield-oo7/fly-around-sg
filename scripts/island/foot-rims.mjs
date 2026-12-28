// Survey lines are clipped at each tile edge. Preserve the other half of
// the join, in decimetres, until the 1.9 m path is clear of the edge.
import {readFileSync,writeFileSync} from 'node:fs';
import {gunzipSync} from 'node:zlib';

export function footRims(index,write){
  const rows={},cuts=new Map();
  for(const [i,j] of index.tiles){
    const {foot}=JSON.parse(gunzipSync(readFileSync(`public/island/t/${i}_${j}.gz`)));
    for(const p of foot??[])for(const step of [2,-2])for(const axis of [0,1]){
      const k=step>0?0:p.length-2,x=p[k],z=p[k+1];
      if(p[k+axis]!==0&&p[k+axis]!==5120)continue;
      const side=p[k+axis]===0?1:0,along=axis?x:z;
      const edge=[axis?i:i-side,axis?j-side:j,axis].join('_');
      const id=edge+'_'+along;
      if(!cuts.has(id))cuts.set(id,{edge,along,halves:[[],[]]});
      const tail=[];
      for(let u=k+step;u>=0&&u<p.length;u+=step){
        tail.push(p[u]-x,p[u+1]-z);
        if(Math.abs(p[u+axis]-p[k+axis])>=10)break
      }
      cuts.get(id).halves[side].push(tail)
    }
  }
  let pairs=0;
  for(const {edge,along,halves:[a,b]} of cuts.values()){
    // At a corner spill across both edges, without assuming which lines meet.
    if(along===0||along===5120||!a.length||a.length!==b.length||a.length>1&&[a,b].some(side=>side.some(t=>t.join()!==side[0].join()))){
      // Keep each butt cap. Only the part of its stroke across the edge is visible there.
      for(const t of a)(rows[edge]??=[]).push([along,t.length,...t]);
      for(const t of b)(rows[edge]??=[]).push([along,0,...t]);
      continue
    }
    (rows[edge]??=[]).push([along,a[0].length,...a[0],...b[0]]);
    pairs++
  }
  const file='src/island/foot-rims.json';
  const lines=Object.keys(rows).sort().map(edge=>`  "${edge}": ${JSON.stringify(rows[edge])}`);
  const data='{\n'+lines.join(',\n')+'\n}\n';
  if(write)writeFileSync(file,data);
  else if(readFileSync(file,'utf8')!==data)throw Error('Surveyed paths changed. Regenerate the tile rims.');
  console.log(pairs,'surveyed path joins')
}
