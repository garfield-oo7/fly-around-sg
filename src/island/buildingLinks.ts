import {dist} from '../core/geo';
import type {Road} from '../core/types';

export const depotNorth=['w1119405979','w1119405980','w1119405981','w1119405982','w1119405983','w1119405984'];
export const depotSouth=['w1119405990','w1119405991','w1119405992','w1119405993','w1119405994','w1119405995'];

// These short links share a mapped node with the middle of the upper
// walkway. The elevation samples at both ends came from the ground below.
// Match only confirmed entrances. Two unrelated storeys can cross in plan.
export function fitBuildingLinks(i:number,j:number,roads:Road[]){
  if(i===-22&&j===-25){
    match(roads,'w1119405987',depotSouth);
    match(roads,'w1119405977',depotNorth);
    // The east exit ends on the 11.27 m apron. Keep both approaches
    // level so the turn at the bottom does not end at a half-metre lip.
    const east=roads.find(r=>r.id==='w1119405978');
    if(east?.y&&east.pts.length===3){
      east.pts=[east.pts[0],[193.1,276.9],[192,279.9],east.pts[2]];
      east.y=[east.y[0],east.y[0],11.29,11.29]
    }
    const steps=roads.find(r=>r.id==='w1119405985'),walk=roads.find(r=>r.id==='w1119405977');
    if(steps&&walk?.y){
      const k=walk.pts.findIndex(p=>dist(p,steps.pts[0])===0);
      if(k<0)return;
      // The service stair is beside the east wall, not a seventh door.
      // Keep a narrow landing clear of the corner, then descend along it.
      steps.width=1.2;
      steps.pts=[steps.pts[0],[158.06,262.89],[157.69,263.9]];
      steps.y=Array(steps.pts.length).fill(walk.y[k])
    }
  }else if(i===-14&&j===-5)match(roads,'w305516254',['w305516253']);
  else if(i===-2&&j===-8)match(roads,'w551433065',['w1566878928'])
}
function match(roads:Road[],id:string,links:string[]){
  const walk=roads.find(r=>r.id===id);
  if(!walk?.y)return;
  // At CHI the walkway meets the wall at an angle. A square end
  // centred on the entrance leaves an open drop past the short rail.
  if(id==='w551433065'&&walk.pts[0][0]===99.6&&walk.pts[0][1]===15.5)
    walk.pts[0]=[101.75,14.49];
  for(const r of roads){
    if(!links.includes(r.id))continue;
    if(!r.bridge||!r.y||r.pts.length!==2||r.layer!==walk.layer)continue;
    const k=walk.pts.findIndex(p=>r.pts.some(q=>dist(p,q)===0));
    if(k<=0||k===walk.pts.length-1)continue;
    const p=walk.pts[k],h=walk.y[k];
    r.y=[h,h];
    // Carry the level landing across the full slab, allowing for the
    // angle at which the side rails meet the through walk.
    for(const s of [1,-1]){
      if(walk.y[k+s]===h)continue;
      const q=walk.pts[k+s],f=(r.width/2+.45)/dist(p,q);
      if(f>=1)continue;
      const at=s===1?k+1:k;
      walk.pts.splice(at,0,[p[0]+f*(q[0]-p[0]),p[1]+f*(q[1]-p[1])]);
      walk.y.splice(at,0,h)
    }
  }
}
