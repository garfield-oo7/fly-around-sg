import {offsetLine} from '../core/geo';
import type {Pt} from '../core/types';

// The four surveyed links are inside one signal box. Their 2.5 m lane
// stubs are shorter than a bus wheelbase. Turn across the box in one arc.
export const bukitBox=new Set(['w22752083','w536655917','w536655918','w465527373']);
export const westAvenue:Pt=[139.9,109.5];
export function bukitNode(p:Pt):Pt{
  const [x,z]=p;
  return x===124.6&&z===104.3||x===128.3&&z===99.3||x===136.2&&z===114.6?westAvenue:p
}

export function bukitLane(id:string,k:number,end:Pt,line:Pt[],q:Pt[]):Pt[]{
  // The median narrows 16 m beyond the mapped lane-count change. Carry the
  // three lanes up to the taper before opening the extra right-turn lane.
  if(id==='w701148633'&&end[0]===72.1)return [
    offsetLine(line,[-3.68,-.52,2.64][k])[0],
    offsetLine(line,[-3.85,-.9,2.15][k])[1],
    offsetLine([[72.1,170.7],[82.44,158.5]],[-4.34,-1.43,2.19][k])[1]
  ];
  if(id==='w479344336'&&end[0]===95.1)return [
    offsetLine(line,[-4,-1,2.01,3.68][k])[0],
    offsetLine(line,[-5.01,-1.58,1.43,5.13][k])[1]
  ];
  if(id==='w1530502949')return [[85.4,148.8],...line.slice(2)];
  if(id==='w465758359')return [[174.53,77.2],[166.03,87.68],[162.78,92.77],[161.46,95.4],[158.44,103.7],[159.2,110.8],[163.2,122],[169.3,129.6]];
  if(id==='w631500867')return k===0?[[202.99,41.04],[171.41,81.1]]:offsetLine([[198.29,37.23],[166.28,76.94]],3.32*(k-2));
  if(id==='w503519855')return offsetLine([[166.28,76.94],[140.49,108.81]],3.32*(k-1));
  if(id==='w479344336'&&end[0]===124.6){
    q[1]=offsetLine(q,[.92,1.06,.7,1.5][k])[1];
    if(k===3)q[0]=offsetLine(q,-.68)[0]
  }
  if(id==='w479344337')return offsetLine([[128.71,99.64],[209.94,-.43]],3.21*(k-1));
  if(id==='w631469207')return offsetLine([[107.68,149.32],[-1.6,283.56]],3.19*(k-1));
  if(id==='w631469211'&&k===1)return offsetLine(q,.32);
  if(id==='w631469210')return offsetLine([[163.34,141.56],[147.8,131.5]],3.48*(k-.5));
  if(id==='w465758357')return [[161.5,149.15],[154.9,143.45],[146.9,142.25],[139,141.9],[126.7,141.8],[107.4,148.4]];
  if(id==='w465527371'&&k===0)return offsetLine(q,.68);
  if(id==='w630386537'){
    if(k===0)q[0]=offsetLine(q,.28)[0];
    if(k===1){q[0][0]+=.58;q[0][1]-=.49}
  }
  if(id==='w631469209'&&q.length===4){
    if(k===0){q[2][0]-=.24;q[2][1]+=.24}
    const shift=k===0?.86:.17;
    q[3][0]-=shift;q[3][1]+=shift
  }
  return q
}
