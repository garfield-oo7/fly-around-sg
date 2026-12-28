import type {Road} from '../core/types';
import type {RawTile} from './format';

export function whampoaCTE(t:RawTile,roads:Road[]){
  // Match the clipped ends of the same three decks in the northern tile.
  if(t.j===-11){
    for(const r of roads){
      if(r.id==='w23162114'&&r.y?.length===7){r.y[0]=15.515;r.y[1]=15.68}
      if(r.id==='w174552513'&&r.y?.length===13)r.y[0]=14.808;
      if(r.id==='w482108844'&&r.y?.length===7)r.y[6]=13.26
    }
    return
  }
  // Carry both CTE carriageways and their slips over the PIE at Whampoa.
  // Shared vertices have one height. Keep the shared edge and the first span across it unchanged.
  for(const r of roads){
    if(!r.bridge||!r.y)continue;
    if(r.id==='w23162114'||r.id==='w23162117')r.pavedBends=true;
    if(r.id==='w23162114'&&r.y.length===28)r.y.splice(0,24,13.45,13.53,13.62,13.72,13.84,13.99,14.19,14.47,14.87,15.27,15.71,16.17,16.58,16.75,16.88,16.78,16.61,16.4,16.14,15.88,15.67,15.54,15.5,15.68);
    if(r.id==='w23162117'&&r.y.length===15)r.y=[13.57,13.47,13.36,13.26,13.16,13.04,12.89,12.71,12.52,12.29,12.06,11.84,11.6,11.47,11.38];
    if(r.id==='w34123937'&&r.y.length===12)r.y=[12.07,12.05,12.14,12.31,12.51,12.7,12.83,12.96,13.08,13.21,13.33,13.45];
    if(r.id==='w174552513'&&r.y.length===25)r.y.splice(0,20,13.45,13.57,13.71,13.86,14.08,14.33,14.71,15.1,15.52,15.97,16.43,16.68,16.85,16.81,16.64,16.35,15.88,15.44,15.07,14.83);
    if(r.id==='w482108843'&&r.y.length===5)r.y=[12.54,12.34,12.15,11.97,11.98];
    if(r.id==='w482108844'&&r.y.length===24)r.y.splice(6,18,13.99,14.58,15.18,15.77,16.36,16.78,16.89,16.72,16.51,16.05,15.59,15.16,14.75,14.36,14.1,13.87,13.71,13.57);
    if(r.id==='w482108845'&&r.y.length===8)r.y=[13.57,13.45,13.32,13.18,13.04,12.9,12.76,12.54];
    // Ease the bend so adjacent collision strips overlap at the median.
    if(r.id==='w34123937'&&r.pts.length===12){
      r.pts[5][0]=185.02;r.pts[6][0]=185.65;r.pts[7][0]=185.97
    }
    // Let the outer lanes clear the parapets as the approaches widen.
    if(r.id==='w23162117'&&r.pts.length===15)r.pts[13][0]=212;
    if(r.id==='w482108843'&&r.pts.length===5)r.pts[3][0]=197.45;
    // Match the end tangents so the slab edges meet across the full width.
    if(r.id==='w482108845'&&r.pts.length===8){
      r.pts[6][0]=199.2+.5*7.6/6.8;
      r.pts.splice(1,0,[202.9,163.7]);
      r.y.splice(1,0,13.55)
    }
  }
  // The survey includes CTE parapets in the ground fences. Keep their
  // approaches and leave the crossings below the flyover open.
  t.rail=t.rail?.flatMap(p=>{
    if(p.length===4&&p[0]===1763&&p[1]===344)return [[1763,344,1770,556]];
    if(p.length===8&&p[0]===1733&&p[1]===344)return [[1733,344,1746,544]];
    if(p.length===16&&p[0]===1676&&p[1]===2285)return [[1676,2285,1691,2162,1701,2039],[1630,535,1612,319]];
    if(p.length===24&&p[0]===1806&&p[1]===2819)return [[...p.slice(0,6),1884,2440],[1960,538,1947,52,1946,0]];
    if(p.length===24&&p[0]===1938&&p[1]===0)return [[1938,0,1948,339,1952,538],[1878,2445,...p.slice(-6)]];
    return [p]
  });
  t.guard=t.guard?.flatMap(p=>{
    if(p.length===16&&p[0]===2164&&p[1]===2386)return [[2164,2386,2152,2230,2154,2076],[2149,540,2130,0]];
    if(p.length===12&&p[0]===1676&&p[1]===2288)return [[1676,2288,1701,1968],[1631,534,1629,505]];
    if(p.length===6&&p[0]===1754&&p[1]===0)return [[1754,0,1760,208,1770,540]];
    if(p.length===8&&p[0]===1738&&p[1]===614)return [];
    if(p.length===10&&p[0]===2182&&p[1]===1446)return [[...p.slice(0,6),1783,1316,1647,1276]];
    // Follow the median between the two PIE carriageways.
    if(p.length===8&&p[0]===2180&&p[1]===1024&&p[2]===1944)return [[2180,1024,2020,969,1944,952,...p.slice(4)]];
    return [p]
  });
  // Move the two columns that pass through the girders to the verges.
  if(t.lamp)for(let n=0;n<t.lamp.length;n+=2){
    if(t.lamp[n]===1807&&t.lamp[n+1]===1313){t.lamp[n]=1598;t.lamp[n+1]=1289}
    if(t.lamp[n]===2059&&t.lamp[n+1]===1389){t.lamp[n]=2182;t.lamp[n+1]=1444}
  }
}
