import type {Pt,Road} from '../core/types';

// Each side of a tile includes 16 m of its neighbour. A way can enter
// the margin several times. Retain only its uncovered span, ending at
// the actual cut of the adjoining deck, before assigning bridge ownership.
export function bridgeClips(i:number,j:number,roads:Road[]){
  function span(id:string,n:number,from:number,to:number,start?:Pt,end?:Pt,heights?:number[]){
    const r=roads.find(r=>r.id===id&&r.pts.length===n&&r.bridge&&r.y?.length===n);
    if(!r?.y)return;
    const pts=r.pts.slice(from,to);
    if(start)pts.unshift(start);
    if(end)pts.push(end);
    const ys=heights??r.y.slice(from,to);
    if(!heights){
      if(start)ys.unshift(ys[0]);
      if(end)ys.push(ys[ys.length-1])
    }
    if(ys.length!==pts.length)return;
    for(let k=roads.length-1;k>=0;k--)if(roads[k]!==r&&roads[k].id===id)roads.splice(k,1);
    r.pts=pts;r.y=ys
  }
  if(i===1&&j===-3)span('w741164882',23,0,10,undefined,[174.1,496]);
  if(i===-33&&j===-16)span('w1475190697',30,6,11,[16,472.4],[41.8,496]);
  if(i===-10&&j===-6)span('w485669231',7,0,3,undefined,[496,505.6]);
  if(i===-20&&j===-17)span('w1561975872',10,0,1,undefined,[306.3,16],[26.5,26.8]);
  if(i===-19&&j===-8){
    // The bank stands at 10.82 m. Both arms meet on it, not at the
    // water sample from the lower end of the switchback.
    span('w146666604',12,8,12,[16,41.7],undefined,[11.2,11,10.92,10.9,10.86]);
    span('w1322777791',18,0,5,undefined,[16,24.8],[10.9,10.84,10.71,10.43,9.74,9.5])
  }
}
