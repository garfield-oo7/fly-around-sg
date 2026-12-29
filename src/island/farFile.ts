/** Spatial index and lossless decoder for FAR1/FAR2 skyline files, shared by the build and worker. */
const S=4096;
const FAR1=0x46415231;
export const FAR2=0x46415232;
/** Only the squares that come within `r` metres of a point, less those in `have` (their middles, as `cx,cz`). Phones ask for this: the whole island is 100 MB. */
export interface FarWindow{x:number;z:number;r:number;have?:string[]}

export interface FarData{
  X:Int32Array;Z:Int32Array;H:Uint16Array;U:Uint16Array;I:Int16Array;J:Int16Array;P:Int16Array;
  C:Uint8Array;F:Uint8Array;W:Uint8Array|null;K:Uint8Array|null;PW:Uint8Array|null;PK:Uint8Array|null;
  num:Uint8Array|null;cor:Uint8Array|null;
  bins:Map<string,number[]>;at:Uint32Array
}

export function centreOf(key:string){
  const [a,c]=key.split(',').map(Number);
  return [(a+.5)*S,(c+.5)*S] as const
}

export function wantedSquare(key:string,only:FarWindow){
  const [x,z]=centreOf(key);
  const dx=Math.max(Math.abs(x-only.x)-S/2,0),dz=Math.max(Math.abs(z-only.z)-S/2,0);
  return Math.hypot(dx,dz)<=only.r&&!only.have?.includes(x+','+z)
}

// The header records building and vertex counts,
// palette flags and stream sizes. Never read across a stream boundary.
function reader(bytes:Uint8Array,start:number,length:number){
  let at=start;
  const end=start+length;
  return {
    delta(){
      let v=0;
      for(let shift=0;shift<=28;shift+=7){
        if(at>=end)throw new Error('Missing FAR2 delta');
        const byte=bytes[at++];
        if(shift===28&&byte>15)break;
        v|=(byte&127)<<shift;
        if(!(byte&128))return (v>>>1)^-(v&1)
      }
      throw new Error('Invalid FAR2 delta')
    },
    finish(){if(at!==end)throw new Error('Trailing FAR2 data')}
  }
}

function readDeltas(bytes:Uint8Array,start:number,len:number,out:Int32Array|Int16Array,min:number,max:number){
  const stream=reader(bytes,start,len);
  let prev=0;
  for(let i=0;i<out.length;i++){
    prev+=stream.delta();
    if(prev<min||prev>max)throw new Error('FAR2 value out of range');
    out[i]=prev
  }
  stream.finish()
}

function decodeFar2(b:ArrayBuffer,d:DataView):FarData{
  if(b.byteLength<36)throw new Error('Truncated FAR2 header');
  const n=d.getUint32(4,true),m=d.getUint32(8,true),flags=d.getUint32(12,true);
  if((flags&~7)||((flags&4)&&!(flags&2)))throw new Error('Invalid FAR2 flags');
  const skip0=!!(flags&1),hasPal=!!(flags&2),hasNum=!!(flags&4);
  const xLen=d.getUint32(16,true),zLen=d.getUint32(20,true);
  const iLen=d.getUint32(24,true),jLen=d.getUint32(28,true);
  const pLen=d.getUint32(32,true);
  const tailStart=36+xLen+zLen+iLen+jLen+4*n+pLen;
  const tailLen=2*n+(hasPal?2*n+1536:0)+(hasNum?2*n:0);
  if(tailStart+tailLen!==b.byteLength)throw new Error('Invalid FAR2 length');
  if(m>(skip0?n:0)+(pLen>>>1))throw new Error('Invalid FAR2 vertex count');
  const u8=new Uint8Array(b);
  let o=36;
  const X=new Int32Array(n),Z=new Int32Array(n),I=new Int16Array(n),J=new Int16Array(n);
  const H=new Uint16Array(n),U=new Uint16Array(n);
  readDeltas(u8,o,xLen,X,-0x80000000,0x7fffffff);o+=xLen;
  readDeltas(u8,o,zLen,Z,-0x80000000,0x7fffffff);o+=zLen;
  readDeltas(u8,o,iLen,I,-32768,32767);o+=iLen;
  readDeltas(u8,o,jLen,J,-32768,32767);o+=jLen;
  const hLo=o,hHi=o+n,uLo=o+2*n,uHi=o+3*n;
  for(let k=0;k<n;k++){
    H[k]=u8[hLo+k]|(u8[hHi+k]<<8);
    U[k]=u8[uLo+k]|(u8[uHi+k]<<8)
  }
  o+=4*n;
  const pStart=o;o+=pLen;
  const C=new Uint8Array(b,o,n);o+=n;
  const F=new Uint8Array(b,o,n);o+=n;
  const W=hasPal?new Uint8Array(b,o,n):null,K=hasPal?new Uint8Array(b,o+n,n):null;
  const PW=hasPal?new Uint8Array(b,o+2*n,768):null,PK=hasPal?new Uint8Array(b,o+2*n+768,768):null;
  const num=hasNum?new Uint8Array(b,o+2*n+1536,n):null;
  const cor=hasNum?new Uint8Array(b,o+3*n+1536,n):null;
  const P=new Int16Array(2*m),bins=new Map<string,number[]>(),at=new Uint32Array(n+1);
  const points=reader(u8,pStart,pLen);
  let pi=0;
  for(let k=0;k<n;k++){
    const key=Math.floor(X[k]/10/S)+','+Math.floor(Z[k]/10/S);
    if(!bins.has(key))bins.set(key,[]);
    bins.get(key)!.push(k);
    const ck=C[k];
    if(at[k]+ck>m)throw new Error('Invalid FAR2 vertex sum');
    at[k+1]=at[k]+ck;
    let px=0,pz=0;
    if(skip0&&ck>0){P[pi++]=0;P[pi++]=0}
    for(let v=skip0?1:0;v<ck;v++){
      px+=points.delta();pz+=points.delta();
      if(px<-32768||px>32767||pz<-32768||pz>32767)throw new Error('FAR2 polygon out of range');
      P[pi++]=px;P[pi++]=pz
    }
  }
  points.finish();
  if(at[n]!==m)throw new Error('Invalid FAR2 polygon stream');
  return {X,Z,H,U,I,J,P,C,F,W,K,PW,PK,num,cor,bins,at}
}

/** Keep the views and square membership across phone moves. No terrain or output buffers live here. */
export function indexFar(b:ArrayBuffer):FarData{
  if(b.byteLength<12)throw new Error('Truncated skyline file');
  const d=new DataView(b),magic=d.getUint32(0);
  if(magic===FAR2)return decodeFar2(b,d);
  if(magic!==FAR1)throw new Error('Unknown skyline format');
  const n=d.getUint32(4,true),m=d.getUint32(8,true);
  if(12+18*n+4*m>b.byteLength)throw new Error('Truncated FAR1 file');
  let o=12;
  const X=new Int32Array(b,o,n);o+=4*n;
  const Z=new Int32Array(b,o,n);o+=4*n;
  const H=new Uint16Array(b,o,n);o+=2*n;
  const U=new Uint16Array(b,o,n);o+=2*n;
  const I=new Int16Array(b,o,n);o+=2*n;
  const J=new Int16Array(b,o,n);o+=2*n;
  const P=new Int16Array(b,o,2*m);o+=4*m;
  const C=new Uint8Array(b,o,n);o+=n;
  const F=new Uint8Array(b,o,n);o+=n;
  // The colours the near kit gives each block, out of two palettes (scripts/island/farlook.ts). 0 is none.
  const seen=b.byteLength>=o+2*n+1536;
  const W=seen?new Uint8Array(b,o,n):null,K=seen?new Uint8Array(b,o+n,n):null;
  const PW=seen?new Uint8Array(b,o+2*n,768):null,PK=seen?new Uint8Array(b,o+2*n+768,768):null;
  const num=b.byteLength>=o+4*n+1536?new Uint8Array(b,o+2*n+1536,n):null;
  const cor=num?new Uint8Array(b,o+3*n+1536,n):null;
  const bins=new Map<string,number[]>(),at=new Uint32Array(n+1);
  for(let k=0;k<n;k++){
    const key=Math.floor(X[k]/10/S)+','+Math.floor(Z[k]/10/S);
    if(!bins.has(key))bins.set(key,[]);
    bins.get(key)!.push(k);
    at[k+1]=at[k]+C[k]
  }
  return {X,Z,H,U,I,J,P,C,F,W,K,PW,PK,num,cor,bins,at}
}
