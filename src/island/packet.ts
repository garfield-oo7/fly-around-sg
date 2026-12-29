import type {RawTile} from './format.ts';
import type {EstateFile} from '../kit/estate.ts';
import type {NameFile} from '../kit/shopfronts.ts';

// Each production tile carries both side tables. Geometry stays in decimetres
// throughout. JSON keeps metadata, field order and the length of each run.
// Coordinates follow, as signed deltas in the same order on write and read.
export interface Packet{raw:RawTile;e:EstateFile;names:NameFile|null}
// Most coordinate steps stay inside 10.4 m (1 byte) or 612 m (2 bytes using
// 47 prefixes). Larger jumps from unclipped buildings or margins use 255 + int32.
const cut=208;
const magic=0x53475432;
const decoder=new TextDecoder('utf-8',{fatal:true});
const polys=['b','r','a','land','rd','over','via'];
const rings=['kerb','foot','rail','guard','wall','cross','link','lane','lane2'];
const points=['lamp','lamp2','bollard','bus'];
const record=(x:unknown):x is Record<string,any>=>typeof x==='object'&&x!==null&&!Array.isArray(x);

export function isPacket(bytes:Uint8Array){
  return bytes.length>=4&&new DataView(bytes.buffer,bytes.byteOffset,bytes.byteLength).getUint32(0)===magic
}

// On disk a run is its length. In memory the same slot contains the
// coordinates. One walker keeps the two orders in sync.
function fields(t:Record<string,any>,run:(row:any,width:number,tag?:boolean)=>number|Array<number|string>){
  for(const k of polys){
    const list=t[k];
    if(list==null)continue;
    if(k==='land'&&(list===0||list===1))continue;
    if(!Array.isArray(list))throw new Error('Invalid tile layer');
    for(const p of list){
      if(!record(p))throw new Error('Invalid tile shape');
      p.p=run(p.p,2);
      if(p.H!=null){
        if(!Array.isArray(p.H))throw new Error('Invalid tile holes');
        for(let i=0;i<p.H.length;i++)p.H[i]=run(p.H[i],2)
      }
      if((k==='r'||k==='via')&&p.y!=null)p.y=run(p.y,1)
    }
  }
  for(const k of rings){
    const a=t[k];
    if(a==null)continue;
    if(!Array.isArray(a))throw new Error('Invalid tile ring list');
    for(let i=0;i<a.length;i++)a[i]=run(a[i],2,k==='lane'||k==='lane2')
  }
  for(const k of points)if(t[k]!=null)t[k]=run(t[k],2);
  for(const k of ['arrow','arrow2'])if(t[k]!=null)t[k]=run(t[k],4);
  if(t.t!=null)t.t=run(t.t,5)
}

// The build owns a fresh parse of this file. Replace the arrays in place
// instead of copying the entire tile just to serialize its metadata.
export function pack(tile:Packet){
  const values:number[]=[],labels:string[]=[];
  const put=(n:number)=>{
    if(!Number.isSafeInteger(n)||n>0x7fffffff||n< -0x80000000)throw new Error('Invalid tile delta');
    const u=((n<<1)^(n>>31))>>>0;
    if(u<cut)values.push(u);
    else if(u<cut+(255-cut)*256)values.push(cut+((u-cut)>>>8),(u-cut)&255);
    else values.push(255,n&255,(n>>>8)&255,(n>>>16)&255,n>>>24)
  };
  let x=0,z=0;
  fields(tile.raw,(a:any[],width,tag)=>{
    const start=tag?1:0;
    if(!Array.isArray(a)||a.length<start||(a.length-start)%width)throw new Error('Invalid tile row');
    if(tag){
      if(typeof a[0]!=='string')throw new Error('Invalid tile label');
      labels.push(a[0])
    }
    if(width===1){
      let prev=0;for(const y of a){put(y-prev);prev=y}
    }else{
      for(let i=start;i<a.length;i+=width){
        put(a[i]-x);put(a[i+1]-z);x=a[i];z=a[i+1]
      }
      for(let j=2;j<width;j++)for(let i=start+j;i<a.length;i+=width){
        if(width===4&&j===3){
          if(typeof a[i]!=='string')throw new Error('Invalid tile label');
          labels.push(a[i])
        }else put(a[i])
      }
    }
    return a.length-start
  });
  const meta=new TextEncoder().encode(JSON.stringify([tile,labels]));
  const bytes=new Uint8Array(8+meta.length+values.length),v=new DataView(bytes.buffer);
  v.setUint32(0,magic);v.setUint32(4,meta.length,true);
  bytes.set(meta,8);bytes.set(values,8+meta.length);
  return bytes
}

export function unpack(bytes:Uint8Array):Packet{
  const v=new DataView(bytes.buffer,bytes.byteOffset,bytes.byteLength);
  if(bytes.length<8||v.getUint32(0)!==magic)throw new Error('Unknown tile format');
  let at=8+v.getUint32(4,true),label=0,x=0,z=0;
  if(at>bytes.length)throw new Error('Truncated tile metadata');
  const parsed=JSON.parse(decoder.decode(bytes.subarray(8,at)));
  if(!Array.isArray(parsed)||parsed.length!==2)throw new Error('Invalid tile fields');
  const [tile,labels]=parsed as [Packet,string[]];
  if(!record(tile)||!record(tile.raw)||!record(tile.e)||!Array.isArray(labels)||
    !(tile.names===null||record(tile.names)&&Array.isArray(tile.names.n))||
    !Number.isInteger(tile.raw.i)||!Number.isInteger(tile.raw.j))
    throw new Error('Invalid tile fields');
  const take=()=>{
    const b=v.getUint8(at++);
    if(b===255){const n=v.getInt32(at,true);at+=4;return n}
    const u=b<cut?b:cut+(b-cut)*256+v.getUint8(at++);
    return (u>>>1)^-(u&1)
  };
  const takeLabel=()=>{
    const s=labels[label++];
    if(typeof s!=='string')throw new Error('Invalid tile label');
    return s
  };
  fields(tile.raw,(n:number,width,tag)=>{
    const start=tag?1:0;
    const minBytes=width===4?n/4*3:n,needLabels=start+(width===4?n/4:0);
    if(!Number.isSafeInteger(n)||n<0||n%width||minBytes>bytes.length-at||needLabels>labels.length-label)
      throw new Error('Invalid tile count');
    const a=new Array(n+start);
    if(tag)a[0]=takeLabel();
    if(width===1){
      let prev=0;
      for(let i=0;i<n;i++)a[i]=prev+=take()
    }else{
      for(let i=start;i<a.length;i+=width){
        a[i]=x+=take();a[i+1]=z+=take()
      }
      for(let j=2;j<width;j++)for(let i=start+j;i<a.length;i+=width)a[i]=width===4&&j===3?takeLabel():take()
    }
    return a
  });
  if(at!==bytes.length||label!==labels.length)throw new Error('Mismatched tile data');
  return tile
}
