/** Spatial index of the original FAR1 file, shared by the build and worker. */
const S=4096;
/** Only the squares that come within `r` metres of a point, less those in `have` (their middles, as `cx,cz`). Phones ask for this: the whole island is 100 MB. */
export interface FarWindow{x:number;z:number;r:number;have?:string[]}

export function centreOf(key:string){
  const [a,c]=key.split(',').map(Number);
  return [(a+.5)*S,(c+.5)*S] as const
}

export function wantedSquare(key:string,only:FarWindow){
  const [x,z]=centreOf(key);
  const dx=Math.max(Math.abs(x-only.x)-S/2,0),dz=Math.max(Math.abs(z-only.z)-S/2,0);
  return Math.hypot(dx,dz)<=only.r&&!only.have?.includes(x+','+z)
}

/** Keep the views and square membership across phone moves. No terrain or output buffers live here. */
export function indexFar(b:ArrayBuffer){
  const d=new DataView(b),n=d.getUint32(4,true),m=d.getUint32(8,true);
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
