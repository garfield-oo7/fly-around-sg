import type {Pt} from '../core/types';

/** Only the stroke extends into the next tile. Planting still uses the
 * original lines. Either worker can paint first, including at coarse detail. */
export function footStrokes(i:number,j:number,paths:Pt[][],edges:Record<string,number[][]>){
  const spill:Pt[][]=[];
  const tails=new Map<number,Pt[]>();
  // Each shared edge belongs to its west or north tile. A row holds the
  // offset along it, the length of the first list, then both lists of dx,dz.
  for(const axis of [0,1])for(const side of [0,1]){
    const row=edges[[axis?i:i-side,axis?j-side:j,axis].join('_')];
    if(!row)continue;
    const at=side?0:5120;
    for(const r of row){
      const x=axis?r[0]:at,z=axis?at:r[0],tail:Pt[]=[];
      const mid=2+r[1],end=side?mid:r.length;
      for(let k=side?2:mid;k<end;k+=2)tail.push([(x+r[k])/10,(z+r[k+1])/10]);
      if(!tail.length)continue;
      if(mid===2||mid===r.length)spill.push([[x/10,z/10],...tail]);
      else tails.set(x+5121*z,tail)
    }
  }
  if(!tails.size)return spill.length?paths.concat(spill):paths;
  const get=([x,z]:Pt)=>{
    if(x<0||x>512||z<0||z>512||(x===0||x===512)===(z===0||z===512))return;
    return tails.get(Math.round(x*10)+5121*Math.round(z*10))
  };
  const strokes=paths.map(p=>{
    if(p.length<2)return p;
    const start=get(p[0]),end=get(p[p.length-1]);
    if(!start&&!end)return p;
    return [...(start?.slice().reverse()??[]),...p,...(end??[])]
  })
  return spill.length?strokes.concat(spill):strokes
}
