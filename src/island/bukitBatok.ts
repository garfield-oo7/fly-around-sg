import {offsetLine} from '../core/geo';
import type {Pt,Road,Zone} from '../core/types';
import type {RawTile} from './format';
import {opened} from './entries';

export const westWalk={pts:[[357.3,233.2],[360.3,226.1],[363.7,218.1]] as Pt[],y:[21.41,19.98,18.32]};
export const eastWalk={pts:[[147.7,101.49],[139.1,97.55]] as Pt[],y:[16.87,16.24]};

export const onBukitCanal=(i:number,j:number)=>(i===-25||i===-24)&&(j===-17||j===-18)||i===-26&&(j===-18||j===-19);

export function fitBukitBatok(t:RawTile,roads:Road[],areas:Zone[],asphalt?:{poly:Pt[]}[]){
  if(t.i===-26){
    const landing:Pt=[32.4,349.97];
    for(const r of roads){
      if(t.j===-19&&r.id==='w109401031'&&r.y){
        r.pts[0]=landing;r.y[0]=7.64
      }
      if(t.j===-19&&r.id==='w414392207')r.pts.push(landing);
      if(t.j===-19&&r.id==='w1334556838')
        r.pts=[[30.6,350],[30.44,353.5],[46.8,391.6],[61.9,406.7],[80.5,422.4],[129.8,449.7],[163.9,479.8],[176,518],[179.42,528]];
      if(t.j===-18&&r.id==='w1334556838')
        r.pts=[[169.03,-16],[176,6],[300.9,371.1]];
      if(t.j===-18&&r.id==='w414392206')r.pts.splice(2,3,[327.7,401.5],[349.7,418.5],[410.3,456.6],[505.1,510]);
    }
    return
  }
  // Clipping rounded the two ends of each bank independently. Anchor
  // both rings on the same two centimetre-grid vertices at the tile edge.
  if(t.i===-24&&(t.j===-17||t.j===-18)){
    const p=areas.find(a=>a.id==='w1460205353')?.poly;
    if(p)for(let k=p.length-1;k>=0;k--){
      const a=p[k],b=p[(k+1)%p.length],z=t.j===-17?0:512;
      if((a[1]>z)!==(b[1]>z)){
        const x=a[0]+(b[0]-a[0])*(z-a[1])/(b[1]-a[1]);
        p.splice(k+1,0,[x<156?152.49:159.55,z])
      }
    }
  }
  // The three service bridges land on the levelled road grid. The two
  // covered crossings appear only in the path and canopy surveys.
  if(t.i===-25&&t.j===-17){
    for(const r of roads){
      // The private driveway has layer -1. Only its last 3.75 m,
      // from the school gate to the bridge, need pavement at grade.
      if(r.id==='w504353884'&&r.pts.length===3&&r.layer===-1){
        const approach=r.pts.slice(1);
        asphalt?.push({poly:[...offsetLine(approach,r.width/2),...offsetLine(approach,-r.width/2).reverse()]})
      }
      if(r.id==='w504353890'&&r.pts[0][0]===241.1)r.pts[0]=[240.8,176.54];
      if(r.id==='w504353891'&&r.pts.length===3){r.pts[2]=[240.8,176.54];r.y=[17.21,17.76,18.01]}
      // The service parapet used to extend into the crossing at the north kerb.
      if(r.id==='w465758348'&&r.pts.length===4){
        r.pts[0]=[369,219.3];
        r.y=[18.47,19.56,20.78,21.27]
      }
      if(r.id==='w632723231'&&r.pts.length===3)r.pts[2]=[369,219.3]
    }
  }
  if(t.i===-24&&t.j===-17)for(const r of roads){
    if(r.id==='w897510945'&&r.pts.length===2)r.y=[19.86,19.74];
    if(r.id==='w907596439'&&r.pts.length===7)
      r.pts.splice(1,5,[149.9,101.9],[142.1,117.4],[130.9,138.6],[104.4,185.4],[91.1,207.6],[84.7,216.5],[69.4,234.1])
  }
  if(t.i===-24&&t.j===-18)for(const r of roads)
    if(r.id==='w465758351'&&r.pts.length===3)r.y=[19.12,18.88,18.4];
  if((t.i===-25||t.i===-24)&&t.j===-17&&areas.some(a=>a.id==='w1460205353')){
    for(const p of t.foot??[]){
      if(t.i===-25&&p.at(-2)===3647&&p.at(-1)===2169)
        roads.push({id:'bukit-west-walk',cls:'footway',width:2,bridge:true,...westWalk});
      if(t.i===-24&&p.join()==='1486,1019,1368,965')
        roads.push({id:'bukit-east-walk',cls:'footway',width:2,bridge:true,...eastWalk})
    }
  }
  // Bukit Batok Road covers the entire culvert, including both footways.
  if(t.i===-25&&t.j===-17){
    // The kerb survey predates the Tengah slip. End the old double yellow
    // line at its mouth and keep the crossing on the mapped bend.
    const turn=roads.find(r=>r.id==='w1530502949');
    if(turn){
      turn.width=5.2;
      turn.pts.splice(1,1,[88.4,143.3],[90.4,139.4],[94,132.7],[98.8,124.5],[102.3,117.7]);
      const fork:Pt[][]=[[[84,144],[90.8,144.4],[106,120],[98,118]]];
      const ways=new Map();
      t.kerb=opened(t.kerb,ways,fork);
      t.lane=t.lane?.flatMap(l=>String(l[0])==='I'?
        opened([l.slice(1)],ways,fork)!.map(p=>[l[0],...p]):[l])
    }
    const k=areas.findIndex(a=>a.id==='w1460205352');
    if(k>=0)areas.splice(k,1);
    const east=areas.find(a=>a.id==='w1460205353')?.poly;
    if(east?.[0]?.[0]===168.3&&east[0][1]===110.8&&east.at(-1)?.[0]===169&&east.at(-2)?.[0]===171.1){
      east[0]=[171.3,113.5];
      east.splice(-2,2,[174.1,99.9])
    }
  }
}
