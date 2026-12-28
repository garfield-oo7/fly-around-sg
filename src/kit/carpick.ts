import * as T from 'three';
/* Several bodies in one geometry. Each vehicle on the road shows one of them, picked by its own seed, and the vertex shader folds the
   others away to a point. So a street of saloons is drawn in one call and still holds three different saloons. */
/** Joins bodies of one kind. `aV` is eight times how many there are, plus which one a point belongs to. */
export function fold(list:T.BufferGeometry[]){return weld(join(list))}
function join(list:T.BufferGeometry[]){if(list.length<2)return list[0];const g=new T.BufferGeometry(),n=list.reduce((s,q)=>s+q.attributes.position.count,0),V=new Float32Array(n);
  for(const k of Object.keys(list[0].attributes)){const w=list[0].attributes[k].itemSize,a=new Float32Array(n*w);let o=0;for(const q of list){a.set(q.attributes[k].array,o);o+=q.attributes[k].array.length}g.setAttribute(k,new T.BufferAttribute(a,w))}
  let o=0;list.forEach((q,i)=>{const c=q.attributes.position.count;V.fill(list.length*8+i,o,o+c);o+=c});g.setAttribute('aV',new T.BufferAttribute(V,1));return g}
/** Points that are alike in everything are kept once, so the graphics chip works each out once: about a quarter of them are left. */
function weld(g:T.BufferGeometry){const A=Object.entries(g.attributes) as [string,T.BufferAttribute][],n=g.attributes.position.count,W=A.reduce((s,[,a])=>s+a.itemSize,0),all=new Float32Array(n*W);let o=0;for(const[,a]of A){const w=a.itemSize,q=a.array;for(let i=0;i<n;i++)for(let k=0;k<w;k++)all[i*W+o+k]=Math.fround(Math.round(q[i*w+k]*4096)/4096);o+=w}
  const bits=new Int32Array(all.buffer);let size=1;while(size<n*2)size*=2;const table=new Int32Array(size).fill(-1),I=new Uint32Array(n),keep=new Uint32Array(n);let m=0;
  for(let i=0;i<n;i++){const a=i*W;let h=17;for(let k=0;k<W;k++)h=Math.imul(h^bits[a+k],0x5bd1e995)^h>>>13;h=(h^h>>>15)&size-1;for(;;){const t=table[h];if(t<0){table[h]=m;keep[m]=i;I[i]=m++;break}const b=keep[t]*W;let k=0;while(k<W&&bits[a+k]===bits[b+k])k++;if(k===W){I[i]=t;break}h=h+1&size-1}}
  const r=new T.BufferGeometry();for(const[name,a]of A){const w=a.itemSize,q=new Float32Array(m*w),s=a.array;for(let i=0;i<m;i++)for(let k=0;k<w;k++)q[i*w+k]=s[keep[i]*w+k];r.setAttribute(name,new T.BufferAttribute(q,w))}
  r.setIndex(new T.BufferAttribute(m<65536?Uint16Array.from(I):I,1));return r}
/** Which body of `n` a seed shows. The shader does the same sum. */
export const pick=(seed:number,n:number)=>Math.floor(((seed*.618034+.13)%1)*n);
export const PICK=/* glsl */`attribute float aV;bool sgAway(float seed){float n=floor(aV*.125+.01);return aV>.5&&abs(floor(fract(seed*.618034+.13)*n)-(aV-n*8.))>.5;}`;
let depth:T.MeshDepthMaterial|undefined;
/** The same choice for the sun's shadow. */
export function carDepth(){if(depth)return depth;const d=depth=new T.MeshDepthMaterial();d.customProgramCacheKey=()=>'sg-car-depth';d.onBeforeCompile=s=>{s.vertexShader=s.vertexShader.replace('#include <common>','#include <common>\nattribute vec4 iC;'+PICK).replace('#include <begin_vertex>','#include <begin_vertex>\nif(sgAway(floor((iC.a+.001)/6.2831853)))transformed=vec3(0.);')};return d}
