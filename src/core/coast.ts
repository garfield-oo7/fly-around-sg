import type {Pt} from './types';

// The rectangle has to cover every pixel, including any padding in the
// final row or column. Require four distinct corners in perimeter order.
export function isFullRect(poly:Pt[],x0:number,z0:number,x1:number,z1:number){
  if(poly.length!==4||x1<=x0||z1<=z0)return false;
  const [[x,z],b,[u,v],d]=poly;
  if(!Number.isFinite(x)||!Number.isFinite(z)||!Number.isFinite(u)||!Number.isFinite(v))return false;
  if(Math.min(x,u)>x0||Math.max(x,u)<x1||Math.min(z,v)>z0||Math.max(z,v)<z1)return false;
  return b[0]===x&&b[1]===v&&d[0]===u&&d[1]===z||b[0]===u&&b[1]===z&&d[0]===x&&d[1]===v
}

// Distance to shore in pixel units. A pure pixel has zero distance on
// one side. A partially covered pixel seeds both sides within half a
// pixel. Only one distance can change in either sweep.
// D is the distance on land, I the distance in water. Use all four
// neighbours where available and avoid boundary checks inside a run.
function edgeFwd(D:Float32Array,I:Float32Array,px:Uint8ClampedArray,x:number,y:number,w:number,w1:number){
  const i=y*w+x,p=px[i<<2],s=Math.SQRT2;
  if(p===255||p===0){
    const A=p?D:I;let v=1e4,q:number;
    if(x&&(q=A[i-1]+1)<v)v=q;
    if(y){if((q=A[i-w]+1)<v)v=q;if(x&&(q=A[i-w-1]+s)<v)v=q;if(x<w1&&(q=A[i-w+1]+s)<v)v=q}
    A[i]=v;return p?1:2
  }
  const f=p/255;D[i]=f*.5;I[i]=(1-f)*.5;return 3
}
function edgeBwd(D:Float32Array,I:Float32Array,x:number,y:number,w:number,w1:number,h1:number){
  const i=y*w+x,dv=D[i],s=Math.SQRT2;
  if(dv>=.5||dv===0){
    const A=dv?D:I;let v=A[i],q:number;
    if(x<w1&&(q=A[i+1]+1)<v)v=q;
    if(y<h1){if((q=A[i+w]+1)<v)v=q;if(x<w1&&(q=A[i+w+1]+s)<v)v=q;if(x&&(q=A[i+w-1]+s)<v)v=q}
    A[i]=v
  }
}
/** Signed metres to the shoreline. Uniform land or sea has a single value. */
export function coastChamfer(px:Uint8ClampedArray,w:number,h:number,r:number):Float32Array|number{
  const n=w*h,s=Math.SQRT2,w1=w-1,h1=h-1;
  if(!n)return -(1e4-.25)*r;
  const D=new Float32Array(n),I=new Float32Array(n);
  let seen=0;
  for(let x=0;x<w;x++)seen|=edgeFwd(D,I,px,x,0,w,w1);
  for(let y=1,row=w;y<h;y++,row+=w){
    if(seen!==3){
      // No shoreline yet. Entire rows share the same starting values.
      const want=seen===1?255:0;
      let x=0;while(x<w&&px[(row+x)<<2]===want)x++;
      if(x===w){(seen===1?D:I).fill(1e4,row,row+w);continue}
    }
    const up=row-w;
    seen|=edgeFwd(D,I,px,0,y,w,w1);
    // Slide the three samples above each run. Round the running
    // distance exactly as a fresh read from its Float32Array would.
    let x=1;
    while(x<w1){
      const p=px[(row+x)<<2];
      if(p!==0&&p!==255){
        seen=3;
        const f=p/255;
        D[row+x]=f*.5;I[row+x]=(1-f)*.5;
        x++;continue
      }
      seen|=p?1:2;
      const field=p?D:I;
      let left=field[row+x-1],tl=field[up+x-1],tm=field[up+x];
      do{
        const tr=field[up+x+1],axis=(left<tm?left:tm)+1,diagonal=(tl<tr?tl:tr)+s;
        const best=axis<diagonal?axis:diagonal;
        field[row+x]=left=Math.fround(best>1e4?1e4:best);
        tl=tm;tm=tr;x++
      }while(x<w1&&px[(row+x)<<2]===p)
    }
    if(w1>0)seen|=edgeFwd(D,I,px,w1,y,w,w1)
  }
  if(seen!==3)return (seen===1?1e4-.25:-(1e4-.25))*r;
  for(let x=w1;x>=0;x--)edgeBwd(D,I,x,h1,w,w1,h1);
  for(let y=h1-1,row=(h1-1)*w;y>=0;y--,row-=w){
    const dn=row+w;
    edgeBwd(D,I,w1,y,w,w1,h1);
    let x=w1-1;
    while(x>=1){
      // Only full pixels have a distance of at least half a pixel.
      const field=D[row+x]===0?I:D;
      if(field[row+x]<.5){x--;continue}
      let right=field[row+x+1],br=field[dn+x+1],bm=field[dn+x];
      do{
        const bl=field[dn+x-1],axis=(right<bm?right:bm)+1,diagonal=(br<bl?br:bl)+s;
        const best=axis<diagonal?axis:diagonal,prev=field[row+x];
        if(best<prev)field[row+x]=right=Math.fround(best);
        else right=prev;
        br=bm;bm=bl;x--
      }while(x>=1&&field[row+x]>=.5)
    }
    if(w1>0)edgeBwd(D,I,0,y,w,w1,h1);
    // Nobody needs the row below again. Reuse D for the signed result.
    for(let k=dn,e=dn+w;k<e;k++){const d=D[k];D[k]=(d>0?d-.25:-(I[k]-.25))*r}
  }
  for(let k=0;k<w;k++){const d=D[k];D[k]=(d>0?d-.25:-(I[k]-.25))*r}
  return D
}
