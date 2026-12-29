import {readFileSync} from 'node:fs';
import {gunzipSync,gzipSync} from 'node:zlib';
import {indexFar,type FarData} from '../../src/island/farFile';

function putDelta(out:number[],delta:number){
  if(!Number.isSafeInteger(delta)||delta<-0x40000000||delta>=0x40000000)
    throw new Error('FAR2 delta out of range: '+delta);
  let u=((delta<<1)^(delta>>31))>>>0;
  while(u>=128){out.push((u&127)|128);u>>>=7}
  out.push(u)
}

/** Write each field contiguously. Coordinates are signed deltas, restarted at the origin of each polygon. Heights are split into low and high bytes before gzip. */
function encodeFar2(data:FarData,list:readonly number[]){
  const {X,Z,H,U,I,J,C,F,P,W,K,PW,PK,num,cor,at}=data;
  const n=list.length;
  let m=0,p0Zero=1;
  for(const k of list){
    m+=C[k];
    if(p0Zero&&C[k]>0&&(P[2*at[k]]!==0||P[2*at[k]+1]!==0))p0Zero=0
  }
  const hasPal=!!(W&&K&&PW&&PK),hasNum=hasPal&&!!(num&&cor);
  const flags=p0Zero|(hasPal?2:0)|(hasNum?4:0);
  const xVar:number[]=[],zVar:number[]=[],iVar:number[]=[],jVar:number[]=[],pVar:number[]=[];
  const hLo=new Uint8Array(n),hHi=new Uint8Array(n),uLo=new Uint8Array(n),uHi=new Uint8Array(n);
  let prevX=0,prevZ=0,prevI=0,prevJ=0;
  for(let idx=0;idx<n;idx++){
    const k=list[idx];
    putDelta(xVar,X[k]-prevX);prevX=X[k];
    putDelta(zVar,Z[k]-prevZ);prevZ=Z[k];
    putDelta(iVar,I[k]-prevI);prevI=I[k];
    putDelta(jVar,J[k]-prevJ);prevJ=J[k];
    hLo[idx]=H[k]&255;hHi[idx]=H[k]>>8;
    uLo[idx]=U[k]&255;uHi[idx]=U[k]>>8;
    let px=0,pz=0;
    const base=2*at[k];
    for(let v=p0Zero?1:0;v<C[k];v++){
      const x=P[base+2*v],z=P[base+2*v+1];
      putDelta(pVar,x-px);putDelta(pVar,z-pz);
      px=x;pz=z
    }
  }
  const header=Buffer.alloc(36);
  header.write('FAR2',0,4,'ascii');
  header.writeUInt32LE(n,4);header.writeUInt32LE(m,8);header.writeUInt32LE(flags,12);
  header.writeUInt32LE(xVar.length,16);header.writeUInt32LE(zVar.length,20);
  header.writeUInt32LE(iVar.length,24);header.writeUInt32LE(jVar.length,28);
  header.writeUInt32LE(pVar.length,32);
  const bytes=(a:ArrayBufferView)=>Buffer.from(a.buffer,a.byteOffset,a.byteLength);
  const col=(a:Uint8Array)=>{
    const part=new Uint8Array(n);
    for(let i=0;i<n;i++)part[i]=a[list[i]];
    return bytes(part)
  };
  const parts=[
    header,Buffer.from(xVar),Buffer.from(zVar),Buffer.from(iVar),Buffer.from(jVar),
    bytes(hLo),bytes(hHi),bytes(uLo),bytes(uHi),Buffer.from(pVar),
    col(C),col(F)
  ];
  if(hasPal)parts.push(col(W!),col(K!),bytes(PW!),bytes(PK!));
  if(hasNum)parts.push(col(num!),col(cor!));
  return Buffer.concat(parts)
}

/** Emit lossless FAR2 skyline files: one whole-island bundle (`all`) for laptops and one file per 4 km square for phones. */
export function* skyline(){
  const raw=gunzipSync(readFileSync('public/island/far.bin'));
  if(raw.toString('ascii',0,4)!=='FAR1')throw new Error('Unknown skyline format');
  const data=indexFar(raw.buffer.slice(raw.byteOffset,raw.byteOffset+raw.length));
  const allList=Array.from({length:data.X.length},(_,i)=>i);
  const allFile=encodeFar2(data,allList);
  yield {key:'all',size:allFile.length,data:gzipSync(allFile,{level:9})};
  for(const [key,list] of data.bins){
    const file=encodeFar2(data,list);
    yield {key,size:file.length,data:gzipSync(file,{level:9})}
  }
}
