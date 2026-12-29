import * as T from 'three';
/* Several bodies in one geometry. Each vehicle on the road shows one of them, picked by its own seed, and the vertex shader folds the
   others away to a point. So a street of saloons is drawn in one call and still holds three different saloons. */
/** Joins bodies of one kind. `aV` is eight times how many there are, plus which one a point belongs to. */
export function fold(list:T.BufferGeometry[]){
  // aV separates bodies, so a vertex can only match one in the same body.
  // Keep the first raw vertex in each quantised bucket. Only compacted
  // attributes are copied into the result, without copying the sources into a single buffer first.
  const keys=Object.keys(list[0].attributes).filter(k=>k!=='aV'||list.length===1);
  const width=keys.reduce((s,k)=>s+list[0].attributes[k].itemSize,0);
  const n=list.reduce((s,g)=>s+g.attributes.position.count,0);
  const indices=new Uint32Array(n),kept=new Uint32Array(n);
  let unique=0,offset=0;
  const ends=list.map(g=>{
    const count=g.attributes.position.count;
    // Retain the distinction between -0 and +0 at a seam.
    const values=new Float32Array(count*width),bits=new Int32Array(values.buffer);
    let column=0;
    for(const k of keys){
      const {array,itemSize:w}=g.attributes[k];
      for(let i=0,t=column;i<count;i++,t+=width)
        for(let j=0;j<w;j++)values[t+j]=Math.round(array[i*w+j]*4096)/4096;
      column+=w
    }
    let size=1;while(size<count*2)size*=2;
    const table=new Uint32Array(size);
    for(let i=0;i<count;i++){
      const a=i*width;
      // Coincident points on a window seam can have different shader attributes.
      let h=17;
      for(let j=0;j<width;j++)h=Math.imul(h^bits[a+j],0x5bd1e995)^h>>>13;
      h=(h^h>>>15)&(table.length-1);
      while(table[h]){
        const v=table[h]-1,b=kept[v]*width;
        let j=0;
        while(j<width&&bits[a+j]===bits[b+j])j++;
        if(j===width)break;
        h=(h+1)&(table.length-1)
      }
      if(!table[h]){kept[unique]=i;table[h]=++unique}
      indices[offset++]=table[h]-1
    }
    return unique
  });
  const out=new T.BufferGeometry();
  for(const k of keys){
    const w=list[0].attributes[k].itemSize,dst=new Float32Array(unique*w);
    let start=0;
    for(let b=0;b<list.length;b++){
      const src=list[b].attributes[k].array;
      for(let i=start;i<ends[b];i++)for(let j=0;j<w;j++)dst[i*w+j]=src[kept[i]*w+j];
      start=ends[b]
    }
    out.setAttribute(k,new T.BufferAttribute(dst,w))
  }
  if(list.length>1){
    const ids=new Float32Array(unique);
    for(let i=0;i<ends.length;i++)ids.fill(list.length*8+i,i?ends[i-1]:0,ends[i]);
    out.setAttribute('aV',new T.BufferAttribute(ids,1))
  }
  out.setIndex(new T.BufferAttribute(unique<65536?new Uint16Array(indices):indices,1));
  return out
}

/** Which body of `n` a seed shows. The shader does the same sum. */
export const pick=(seed:number,n:number)=>Math.floor(((seed*.618034+.13)%1)*n);
export const PICK=/* glsl */`attribute float aV;bool sgAway(float seed){float n=floor(aV*.125+.01);return aV>.5&&abs(floor(fract(seed*.618034+.13)*n)-(aV-n*8.))>.5;}`;
let depth:T.MeshDepthMaterial|undefined;
/** The same choice for the sun's shadow. */
export function carDepth(){if(depth)return depth;const d=depth=new T.MeshDepthMaterial();d.customProgramCacheKey=()=>'sg-car-depth';d.onBeforeCompile=s=>{s.vertexShader=s.vertexShader.replace('#include <common>','#include <common>\nattribute vec4 iC;'+PICK).replace('#include <begin_vertex>','#include <begin_vertex>\nif(sgAway(floor((iC.a+.001)/6.2831853)))transformed=vec3(0.);')};return d}
