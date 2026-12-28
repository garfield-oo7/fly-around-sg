import {Ground} from '../core/ground';
import {heights} from './terrain';

/** A field of corrections only on the perimeter. Roads can extend into the
 * padding, so taper to zero a grid cell away on both sides of the edge. */
function adjust(shifts:Map<number,number>,x:number,z:number,y:number){
  if(!shifts.size||x< -4||z< -4||x>516||z>516||Math.min(x,z,512-x,512-z)>=4)return y;
  if(x<0)x=-x;else if(x>512)x=1024-x;
  if(z<0)z=-z;else if(z>512)z=1024-z;
  const u=x/4,v=z/4,a=Math.min(127,u|0),b=Math.min(127,v|0),f=u-a,g=v-b,k=129*b+a;
  const delta=(p:number)=>shifts.get(p)??0;
  return y+((1-f)*delta(k)+f*delta(k+1))*(1-g)+((1-f)*delta(k+129)+f*delta(k+130))*g
}

/** Bake far foundations and join visible ground against the same edge and corner records. */
export function joinHeights(H:Float32Array,i:number,j:number,rows:Record<string,string>,water?:(p:number,y:number,sand:number)=>void){
  const points=new Set<number>();
  const apply=(name:string,start:number,stride:number)=>{
    const row=rows[name],shore=rows['s'+name];
    if(row){
      const bytes=Uint8Array.from(atob(row),c=>c.charCodeAt(0)),view=new DataView(bytes.buffer);
      const roundToCentimetres=(k:number)=>bytes[k>>3]&(1<<(k&7));
      if(stride)for(let k=1;k<128;k++)if(roundToCentimetres(k)){
        const p=start+stride*k;
        H[p]=Math.round(H[p]*100)/100;points.add(p)
      }
      for(let k=stride?16:0;k<bytes.length;k+=5){
        const p=start+stride*bytes[k];
        H[p]=view.getFloat32(k+1,true);points.add(p)
      }
    }
    if(shore&&water){
      const bytes=Uint8Array.from(atob(shore),c=>c.charCodeAt(0)),view=new DataView(bytes.buffer);
      for(let k=0;k<bytes.length;k+=6){
        const p=start+stride*bytes[k];
        water(p,view.getFloat32(k+1,true),bytes[k+5]/255);points.add(p)
      }
    }
  };
  for(let a=0;a<=1;a++){
    apply('x'+(i+a)+'_'+j,a*128,129);
    apply('z'+i+'_'+(j+a),a*128*129,1);
    for(let b=0;b<=1;b++)apply('c'+(i+a)+'_'+(j+b),128*(a+129*b),0)
  }
  return points
}

/** scripts/island/rims.mjs measures complete worker grids. Both sides read
 * the same row, even when only one has loaded. Corners have one record for
 * all participants, including tiles with only a diagonal neighbour. */
export class TileGround extends Ground{
  private readonly shifts=new Map<number,number>();
  private readonly water=new Map<number,number>();
  private readonly sand=new Map<number,number>();
  private sisters?:[number,number];
  join(i:number,j:number,rows:Record<string,string>){
    const H=heights(this),points=joinHeights(H,i,j,rows,(p,y,beach)=>{
      const x=4*(p%129),z=4*Math.floor(p/129);
      this.water.set(p,y-super.shore(x,z));
      this.sand.set(p,beach-super.isBeach(x,z))
    });
    // Heights also depend on sand and water. Measure the remaining shift
    // after those corrections so the direct callers and the grid agree.
    for(const p of points)this.shifts.set(p,H[p]-super.height(4*(p%129),4*Math.floor(p/129)))
    if((i===-5||i===-6)&&(j===14||j===15)){
      this.sisters=[(i+5)*512,(j-15)*512];
      for(let v=0;v<=128;v++)for(let u=0;u<=128;u++){
        const p=v*129+u;
        H[p]=sistersBank(u*4+this.sisters[0],v*4+this.sisters[1],H[p])
      }
    }
  }
  override height(x:number,z:number){
    const y=adjust(this.shifts,x,z,super.height(x,z));
    return this.sisters?sistersBank(x+this.sisters[0],z+this.sisters[1],y):y
  }
  override shore(x:number,z:number){return adjust(this.water,x,z,super.shore(x,z))}
  override isBeach(x:number,z:number){return Math.min(1,Math.max(0,adjust(this.sand,x,z,super.isBeach(x,z))))}
}

// The survey rises by over ten metres behind both jetties. Follow the
// mapped walks up the bank. All four clips use the same world coordinates.
export function sistersBank(x:number,z:number,y:number){
  if(x>=-25&&x<=44&&z>=-20&&z<=22){
    const d=Math.abs(z-(4.1+.08*(x-31.3)));
    const weight=Math.min(1,Math.max(0,(16-d)/10),Math.max(0,(x+25)/10));
    return y+weight*(Math.min(y,1.85+Math.max(0,36-x)*.245)-y)
  }
  if(x<180||x>224||z<35||z>78)return y;
  // Include the boardwalk approach south of the ferry path.
  const d=Math.max(51.7-.105*(x-185)-z,z-61);
  const weight=Math.min(1,Math.max(0,(14-d)/9),Math.max(0,(224-x)/7));
  return y+weight*(Math.min(y,1.8+Math.max(0,x-184)*.28)-y)
}
