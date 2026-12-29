import {Ground} from '../core/ground';
import {heights} from './terrain';

function decodeB64(s:string){
  const raw=atob(s),n=raw.length,out=new Uint8Array(n);
  for(let k=0;k<n;k++)out[k]=raw.charCodeAt(k);
  return out
}

// Perimeter deltas for the 129x129 grid: [0..128] top, [129..257] bottom, [258..386] left, [387..515] right.
function setRim(rim:Float64Array,p:number,v:number){
  const b=(p/129)|0,a=p-b*129;
  if(b===0)rim[a]=v;else if(b===128)rim[129+a]=v;
  if(a===0)rim[258+b]=v;else if(a===128)rim[387+b]=v
}

/** A field of corrections only on the perimeter. Roads can extend into the
 * padding, so taper to zero a grid cell away on both sides of the edge. */
function adjust(rim:Float64Array,x:number,z:number,y:number){
  if(x<-4||z<-4||x>516||z>516)return y;
  if(x<0)x=-x;else if(x>512)x=1024-x;
  if(z<0)z=-z;else if(z>512)z=1024-z;
  const u=x*.25,v=z*.25,a=u>=127?127:u|0,b=v>=127?127:v|0,f=u-a,g=v-b;
  const d00=b===0?rim[a]:a===0?rim[258+b]:0;
  const d10=b===0?rim[a+1]:a===127?rim[387+b]:0;
  const d01=b===127?rim[129+a]:a===0?rim[258+b+1]:0;
  const d11=b===127?rim[129+a+1]:a===127?rim[387+b+1]:0;
  return y+((1-f)*d00+f*d10)*(1-g)+((1-f)*d01+f*d11)*g
}

/** Bake far foundations and join visible ground against the same edge and corner records. */
export function joinHeights(H:Float32Array,i:number,j:number,rows:Record<string,string>,water?:(p:number,y:number,sand:number)=>void){
  const points=new Set<number>();
  const apply=(name:string,start:number,stride:number)=>{
    const row=rows[name],shore=rows['s'+name];
    if(row){
      const bytes=decodeB64(row),view=new DataView(bytes.buffer);
      if(stride)for(let k=1;k<128;k++)if(bytes[k>>3]&(1<<(k&7))){
        const p=start+stride*k;
        H[p]=Math.round(H[p]*100)/100;points.add(p)
      }
      for(let k=stride?16:0;k<bytes.length;k+=5){
        const p=start+stride*bytes[k];
        H[p]=view.getFloat32(k+1,true);points.add(p)
      }
    }
    if(shore&&water){
      const bytes=decodeB64(shore),view=new DataView(bytes.buffer);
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
  private shifts:Float64Array|null=null;
  private water:Float64Array|null=null;
  private sand:Float64Array|null=null;
  private sisters?:[number,number];
  join(i:number,j:number,rows:Record<string,string>){
    const H=heights(this),points=joinHeights(H,i,j,rows,(p,y,beach)=>{
      const b=(p/129)|0,a=p-b*129,x=4*a,z=4*b;
      const wd=y-super.shore(x,z);
      if(wd!==0||this.water)setRim(this.water??=new Float64Array(516),p,wd);
      const sd=beach-super.isBeach(x,z);
      if(sd!==0||this.sand)setRim(this.sand??=new Float64Array(516),p,sd);
    });
    // Heights also depend on sand and water. Measure the remaining shift
    // after those corrections so the direct callers and the grid agree.
    for(const p of points){
      const b=(p/129)|0,a=p-b*129,hd=H[p]-super.height(4*a,4*b);
      if(hd!==0||this.shifts)setRim(this.shifts??=new Float64Array(516),p,hd)
    }
    if((i===-5||i===-6)&&(j===14||j===15)){
      this.sisters=[(i+5)*512,(j-15)*512];
      for(let v=0;v<=128;v++)for(let u=0;u<=128;u++){
        const p=v*129+u;
        H[p]=sistersBank(u*4+this.sisters[0],v*4+this.sisters[1],H[p])
      }
    }
  }
  override height(x:number,z:number){
    let y=super.height(x,z);
    if(this.shifts&&!(x>=4&&x<=508&&z>=4&&z<=508))y=adjust(this.shifts,x,z,y);
    return this.sisters?sistersBank(x+this.sisters[0],z+this.sisters[1],y):y
  }
  override shore(x:number,z:number){
    const s=super.shore(x,z);
    return this.water&&!(x>=4&&x<=508&&z>=4&&z<=508)?adjust(this.water,x,z,s):s
  }
  override isBeach(x:number,z:number){
    const b=super.isBeach(x,z);
    if(!this.sand||(x>=4&&x<=508&&z>=4&&z<=508))return b;
    const v=adjust(this.sand,x,z,b);
    return v<0?0:v>1?1:v
  }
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
