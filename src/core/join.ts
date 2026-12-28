import * as T from 'three';
/* Pieces of a model become one shape. Corners that triangles share are stored once: a smooth pipe written as loose triangles would hold each of them six times over, in
   memory, on the way to the graphics card and in its work for every picture. The triangles and their order stay exactly the same. */
const mine=new WeakSet<T.BufferGeometry>();
/** Marks a shape made for one use, which `own` may hand back instead of a copy. */
export const once=<G extends T.BufferGeometry>(g:G)=>{mine.add(g);return g};
/** A copy that may be changed, unless it was made for `once`. With `plain`, or without normals (which are then flat), as loose triangles. */
export function own(g:T.BufferGeometry,plain=false):T.BufferGeometry{if(g.index&&(plain||!g.attributes.normal)){const o=g.toNonIndexed();if(mine.has(g))spendAll(g);return o}if(mine.has(g))return g;const o=new T.BufferGeometry();for(const k in g.attributes){const a=g.attributes[k] as T.BufferAttribute;o.setAttribute(k,(a as any).isInterleavedBufferAttribute?a.clone():new T.BufferAttribute(a.array.slice(),a.itemSize,a.normalized))}if(g.index)o.setIndex(g.index);return o}
/** Gives the memory of arrays nobody needs any more back at once. The browser would get to it much later: during a jump, the tile workers held 3 GB of such leftovers. */
export function spend(...l:(ArrayBufferView|undefined|null)[]){for(const a of l){const b=a?.buffer as any;if(b?.byteLength>2048&&b.transfer)b.transfer(0)}}
/** The same for the numbers of a shape. Its index may be shared with others, so that stays. */
export const spendAll=(g:T.BufferGeometry)=>{for(const k in g.attributes)spend((g.attributes[k] as T.BufferAttribute).array)};
const B=new T.BoxGeometry(1,1,1),BP=B.attributes.position.array as Float32Array,BN=B.attributes.normal.array as Float32Array,BU=B.attributes.uv.array as Float32Array,BI=new T.BufferAttribute(new Uint16Array(B.index!.array),1);
/** T.BoxGeometry(w,h,d), quicker, for one use. */
export function boxOf(w:number,h:number,d:number){const g=new T.BufferGeometry(),p=new Float32Array(72);for(let i=0;i<72;i+=3){p[i]=BP[i]*w;p[i+1]=BP[i+1]*h;p[i+2]=BP[i+2]*d}g.setAttribute('position',new T.BufferAttribute(p,3));g.setAttribute('normal',new T.BufferAttribute(BN.slice(),3));g.setAttribute('uv',new T.BufferAttribute(BU.slice(),2));g.setIndex(BI);return once(g)}
export function join(list:T.BufferGeometry[],names:[string,number][],/** Leave them as loose triangles. */loose=false,/** The pieces are not needed afterwards. */used=false,/** First output vertex of each piece, after sharing. */starts?:number[]):T.BufferGeometry{let n=0,m=0;for(const g of list){const c=g.attributes.position.count;n+=c;m+=g.index?g.index.count:c}
  const out=names.map(([,s])=>new Float32Array(n*s)),idx=new Uint32Array(m);let v=0,k=0;
  for(const g of list){starts?.push(v);const A=names.map(([q,s])=>{const a=g.attributes[q] as T.BufferAttribute|undefined;if(!a||a.itemSize!==s)throw new Error('join: a piece without '+q);if(!(a.array instanceof Float32Array))throw new Error('join: '+q+' is '+a.array.constructor.name);return a.array as Float32Array}),c=g.attributes.position.count;
    if(g.index||loose){for(let q=0;q<A.length;q++)out[q].set(A[q],v*names[q][1]);const I=g.index?.array??[];for(let i=0;i<I.length;i++)idx[k++]=I[i]+v;v+=c;if(used)spendAll(g);continue}
    // Loose triangles: two that make a flat four-cornered piece, corner for corner alike in everything, share two of them.
    const same=(a:number,b:number)=>{for(let q=0;q<A.length;q++){const s=names[q][1],P=A[q];for(let e=0,x=a*s,y=b*s;e<s;e++)if(P[x+e]!==P[y+e])return false}return true},put=(i:number)=>{for(let q=0;q<A.length;q++){const s=names[q][1],P=A[q],O=out[q];for(let e=0,x=i*s,y=v*s;e<s;e++)O[y+e]=P[x+e]}return v++};
    for(let i=0;i<c;){if(i+5<c&&same(i,i+3)&&same(i+2,i+4)){const a=put(i),b=put(i+1),d=put(i+2);idx[k++]=a;idx[k++]=b;idx[k++]=d;idx[k++]=a;idx[k++]=d;idx[k++]=put(i+5);i+=6}else if(i+5<c&&same(i+1,i+3)&&same(i+2,i+5)){const a=put(i),b=put(i+1),d=put(i+2);idx[k++]=a;idx[k++]=b;idx[k++]=d;idx[k++]=b;idx[k++]=put(i+4);idx[k++]=d;i+=6}else{idx[k++]=put(i);idx[k++]=put(i+1);idx[k++]=put(i+2);i+=3}}if(used)spendAll(g)}
  const o=new T.BufferGeometry();names.forEach(([q,s],i)=>{o.setAttribute(q,new T.BufferAttribute(v<n?out[i].slice(0,v*s):out[i],s));if(v<n)spend(out[i])});if(!loose)o.setIndex(new T.BufferAttribute(v<65536?Uint16Array.from(idx):idx,1));if(loose||v<65536)spend(idx);return o}
