/** The sea is represented by gaps between spans of land. All other
 * heights are signed tenths of a metre. Bias them by 32768 so bit 16
 * can mark a missing neighbour without losing any Int16 values. */
const SEA=0x10000,HDR=28;
const zig=(d:number)=>d>=0?d<<1:(-d<<1)-1;
const putVar=(out:number[],u:number)=>{while(u>=128){out.push((u&127)|128);u>>>=7}out.push(u)};
// Predict from two cells on the left and three above in each of
// the last two rows. These integer weights sum to 64 and exactly
// reproduce a plane. On a coast use fewer neighbours. Even a bad
// prediction only costs bytes, as the residual restores the exact height.
function predict(l1:number,l2:number,u0:number,u1:number,u2:number,v0:number,v1:number,v2:number){
  if(!((l1|l2|u0|u1|u2|v0|v1|v2)&SEA))
    return ((67*l1+35*u1-40*u0+27*u2-14*l2-13*(v1+v2)+15*v0+32)>>6)-32768;
  if(!((l1|u0|u1)&SEA))return l1+u1-u0-32768;
  if(!(l1&SEA))return l1-32768;
  if(!(u1&SEA))return u1-32768;
  return 25
}

function decodeSpan(bytes:Uint8Array,r0:Int32Array,r1:Int32Array,r2:Int32Array,metres:Float32Array,ro:number,px0:number,px1:number,np:number,ep:number,excEnd:number){
  let l1=SEA,l2=SEA,u0=r1[px0-1],u1=r1[px0],v0=r2[px0-1],v1=r2[px0];
  for(let px=px0;px<px1;px++){
    const u2=r1[px+1],v2=r2[px+1];
    let u=(bytes[np>>>1]>>>((np&1)<<2))&15;np++;
    if(u===15){
      if(ep>=excEnd)throw new Error('Truncated terrain exception');
      const e=bytes[ep++];
      if(e<255)u=15+e;
      else{
        if(ep+2>excEnd)throw new Error('Truncated terrain escape');
        u=bytes[ep++]|(bytes[ep++]<<8);
        if(u<270)throw new Error('Non-canonical terrain escape')
      }
    }
    const p=predict(l1,l2,u0,u1,u2,v0,v1,v2);
    // Restore modulo 2^16, including transitions across opposite extremes.
    const val=((p+((u>>>1)^-(u&1)))<<16)>>16,sv=val+32768;
    r0[px]=sv;metres[ro+px]=val/10;l2=l1;l1=sv;u0=u1;u1=u2;v0=v1;v1=v2
  }
  return ep
}
/** Lossless SLP3 terrain codec: row-matched land spans, 2-row plane-exact 8-tap
 * predictor, and packed 4-bit residuals with a byte/Int16 exception stream. */
export function encodeHeights(grid:Int16Array,width:number,sea=-30){
  const N=grid.length;
  if(!Number.isInteger(sea)||sea< -32768||sea>32767)throw new Error('Invalid sea height');
  if(!Number.isInteger(width)||width<=0||N===0||N%width!==0||N>0x3fffffff)throw new Error('Invalid terrain grid dimensions');
  const height=N/width,stride=width+4,tags:number[]=[],vals:number[]=[],nibs=new Uint8Array((N+1)>>>1),exc=new Uint8Array(N*3);
  let r0=new Int32Array(stride).fill(SEA),r1=new Int32Array(stride).fill(SEA),r2=new Int32Array(stride).fill(SEA),np=0,ep=0,prev:number[]=[];
  for(let z=0;z<height;z++){
    const ro=z*width,cur:number[]=[];
    for(let x=0;x<width;){while(x<width&&grid[ro+x]===sea)x++;if(x<width){const x0=x;while(x<width&&grid[ro+x]!==sea)x++;cur.push(x0,x)}}
    // Tags in row order: 0 ends the row, 1 moves a previous span,
    // 2 drops it, 3 introduces a new span after the previous endpoint.
    for(let pi=0,ci=0,lastX=0;pi<prev.length||ci<cur.length;){
      if(pi<prev.length&&ci<cur.length&&prev[pi+1]>cur[ci]&&cur[ci+1]>prev[pi]){
        tags.push(1);putVar(vals,zig(cur[ci]-prev[pi]));putVar(vals,zig(cur[ci+1]-prev[pi+1]));lastX=cur[ci+1];pi+=2;ci+=2
      }else if(pi<prev.length&&(ci>=cur.length||prev[pi+1]<=cur[ci])){tags.push(2);pi+=2}
      else{tags.push(3);putVar(vals,cur[ci]-lastX);putVar(vals,cur[ci+1]-cur[ci]);lastX=cur[ci+1];ci+=2}
    }
    tags.push(0);prev=cur;r0.fill(SEA);
    for(let s=0;s<cur.length;s+=2){
      const px0=cur[s]+2,px1=cur[s+1]+2;
      let l1=SEA,l2=SEA,u0=r1[px0-1],u1=r1[px0],v0=r2[px0-1],v1=r2[px0];
      for(let px=px0;px<px1;px++){
        const u2=r1[px+1],v2=r2[px+1],val=grid[ro+px-2];
        const p=predict(l1,l2,u0,u1,u2,v0,v1,v2);
        const u=zig(((val-p)<<16)>>16),t=u<15?u:15;
        if(np&1)nibs[np>>>1]|=t<<4;else nibs[np>>>1]=t;np++;
        if(t===15){if(u<270)exc[ep++]=u-15;else{exc[ep++]=255;exc[ep++]=u&255;exc[ep++]=(u>>>8)&255}}
        const sv=val+32768;r0[px]=sv;l2=l1;l1=sv;u0=u1;u1=u2;v0=v1;v1=v2
      }
    }
    const tr=r2;r2=r1;r1=r0;r0=tr
  }
  const nibLen=(np+1)>>>1,out=new Uint8Array(HDR+tags.length+vals.length+nibLen+ep),dv=new DataView(out.buffer);
  out.set([0x53,0x4c,0x50,0x33]);dv.setInt16(4,sea,true);dv.setUint32(8,width,true);dv.setUint32(12,height,true);
  dv.setUint32(16,tags.length,true);dv.setUint32(20,vals.length,true);dv.setUint32(24,np,true);
  let o=HDR;out.set(tags,o);o+=tags.length;out.set(vals,o);o+=vals.length;out.set(nibs.subarray(0,nibLen),o);out.set(exc.subarray(0,ep),o+nibLen);return out
}

export function decodeHeights(data:ArrayBuffer,width:number,height:number){
  const N=width*height,bytes=new Uint8Array(data);
  if(!Number.isInteger(width)||!Number.isInteger(height)||width<=0||height<=0||!Number.isSafeInteger(N)||N>0x3fffffff)throw new Error('Invalid terrain dimensions');
  if(bytes.length<HDR||bytes.length>0x3fffffff||bytes[0]!==0x53||bytes[1]!==0x4c||bytes[2]!==0x50||bytes[3]!==0x33||bytes[6]||bytes[7])throw new Error('Invalid terrain header');
  const dv=new DataView(bytes.buffer,bytes.byteOffset,bytes.byteLength),sea=dv.getInt16(4,true);
  if(dv.getUint32(8,true)!==width||dv.getUint32(12,true)!==height)throw new Error('Terrain grid dimension mismatch');
  const tagLen=dv.getUint32(16,true),valLen=dv.getUint32(20,true),landCount=dv.getUint32(24,true),nibLen=(landCount+1)>>>1,excStart=HDR+tagLen+valLen+nibLen;
  if(landCount>N||excStart>bytes.length)throw new Error('Invalid terrain stream lengths');
  let tp=HDR,tagEnd=tp+tagLen,vp=tagEnd,valEnd=vp+valLen,np=valEnd<<1,ep=excStart,landDecoded=0;
  if((landCount&1)&&(bytes[valEnd+nibLen-1]>>>4)!==0)throw new Error('Invalid terrain nibble padding');
  const readVar=()=>{
    let v=0;
    for(let sh=0;sh<=28;sh+=7){
      if(vp>=valEnd)throw new Error('Truncated terrain mask');
      const b=bytes[vp++];
      if(sh===28&&b>7)break;
      v|=(b&127)<<sh;
      if(!(b&128))return v
    }
    throw new Error('Invalid terrain mask varint')
  };
  const metres=new Float32Array(N).fill(sea/10),stride=width+4;
  let r0=new Int32Array(stride).fill(SEA),r1=new Int32Array(stride).fill(SEA),r2=new Int32Array(stride).fill(SEA);
  let prevSpans=new Int32Array(width+2),curSpans=new Int32Array(width+2),prevLen=0;
  for(let z=0;z<height;z++){
    const ro=z*width-2;let cs=0,pi=0,lastX=0;
    for(;;){
      if(tp>=tagEnd)throw new Error('Truncated terrain spans');
      const tag=bytes[tp++];
      if(tag===0){if(pi!==prevLen)throw new Error('Unconsumed terrain spans');break}
      if(tag===2){if(pi>=prevLen)throw new Error('Invalid terrain span drop');pi+=2;continue}
      let x0:number,x1:number;
      if(tag===1){if(pi>=prevLen)throw new Error('Invalid terrain span match');const u0=readVar(),u1=readVar();x0=prevSpans[pi++]+((u0>>>1)^-(u0&1));x1=prevSpans[pi++]+((u1>>>1)^-(u1&1))}
      else if(tag===3){x0=lastX+readVar();x1=x0+readVar()}else throw new Error('Invalid terrain span tag');
      if(x0<(cs?lastX+1:0)||x0>=x1||x1>width)throw new Error('Invalid terrain span bounds');
      curSpans[cs++]=x0;curSpans[cs++]=x1;lastX=x1
    }
    r0.fill(SEA);
    for(let s=0;s<cs;s+=2){
      const px0=curSpans[s]+2,px1=curSpans[s+1]+2,len=px1-px0;
      if((landDecoded+=len)>landCount)throw new Error('Terrain land count overflow');
      ep=decodeSpan(bytes,r0,r1,r2,metres,ro,px0,px1,np,ep,bytes.length);np+=len
    }
    const tr=r2;r2=r1;r1=r0;r0=tr;
    const ts=prevSpans;prevSpans=curSpans;curSpans=ts;prevLen=cs
  }
  if(tp!==tagEnd||vp!==valEnd||landDecoded!==landCount||ep!==bytes.length)throw new Error('Trailing terrain bytes');
  return metres
}
