import * as T from 'three';
/* Hand-made places and tiles share their shaders, so their numbers must mean the same. A colour with four parts instead of three, or a facade measured in metres instead of
   steps, would need a shader of its own, and every shader costs a first visitor 0.3 s. */
/** Brings the geometry of a finished hand-made place to the form the tiles use (island/pack.ts), without rounding anything. Safe to call twice. */
export function forCard(g:T.BufferGeometry){if(g.userData.card)return;g.userData.card=true;const c=g.attributes.color as T.BufferAttribute|undefined;
  if(c?.itemSize===3&&c.array instanceof Float32Array){const a=c.array,n=c.count;let most=0,least=0;for(let i=0;i<a.length;i++){if(a[i]>most)most=a[i];else if(a[i]<least)least=a[i]}const small=most<=1&&least>=0,o=small?new Uint16Array(n*4):new Float32Array(n*4),k=small?65535:1,r=small?.5:0;
    for(let i=0,j=0;j<a.length;i+=4,j+=3){o[i]=a[j]*k+r;o[i+1]=a[j+1]*k+r;o[i+2]=a[j+2]*k+r;o[i+3]=k}g.setAttribute('color',new T.BufferAttribute(o,4,small))}
  const f=g.attributes.fa as T.BufferAttribute|undefined;if(f&&f.array instanceof Float32Array){const F=f.array,B=g.attributes.fb.array as Float32Array,U=g.attributes.uv.array as Float32Array;
    for(let i=0;i<F.length;i+=4){const st=Math.floor(F[i]+.02);F[i]=st*8+Math.min(7,(F[i]-st)*20);F[i+1]*=25;F[i+2]*=12;F[i+3]*=255;B[i]*=100;B[i+1]*=100;B[i+2]*=100;B[i+3]*=1000}for(let i=0;i<U.length;i++)U[i]*=100}}
const empty=function(this:T.BufferAttribute|T.InterleavedBuffer){(this as any).array=new (this.array as any).constructor(0)} as any;
/** For a shape that is made once and used again by whatever is built next. The page keeps its copy, and no place that goes takes it along. */
export const shared=<G extends T.BufferGeometry>(g:G)=>{g.userData.shared=true;return g};
/** Shapes that never change are kept by the graphics card alone: once it has them, the page lets go of its own copy. At Marina Bay that was 1 GB, more than a phone gives a page. */
export function letGo(g:T.BufferGeometry){if(g.userData.gone||g.userData.shared||(g as any).isInstancedBufferGeometry)return;g.userData.gone=true;if(!g.boundingSphere)g.computeBoundingSphere();
  for(const a of[...Object.values(g.attributes),g.index]){const d:any=(a as any)?.data??a;if(!d||(a as any).isInstancedBufferAttribute||d.isInstancedInterleavedBuffer||d.usage!==T.StaticDrawUsage)continue;d.onUpload(empty)}}
const ball=new T.Sphere();
/** The same for everything under `root`. A batch works out the size of each of its shapes the first time it needs it, so that has to happen before. */
export function letGoAll(root:T.Object3D){root.traverse(o=>{const b=o as T.BatchedMesh,g=b.geometry;if(!g)return;if(b.isBatchedMesh)for(let i=0;i<(b as any)._geometryInfo.length;i++)b.getBoundingSphereAt(i,ball);letGo(g)})}
const ONE=new T.Matrix4(),AT=new T.Matrix4(),BB=new T.Box3(),MID=new T.Vector3();
/** Stores a finished shape in the small whole numbers of the tiles (island/pack.ts): a facade corner takes 40 bytes instead of 84. The mesh carries the step as its scale. After
    `forCard`, for a shape that only this mesh uses and a material the tiles use too, whose shader reads both forms. A mesh that has a place of its own, children, or numbers
    that change stays as it is, and so does any attribute with a number that does not fit. `level` 2 also halves the colours. */
export function squeeze(o:T.Mesh,level=1){const g=o.geometry,q=o as any,A=g.attributes as Record<string,T.BufferAttribute>,P=A.position,N=A.normal;
  if(!o.isMesh||q.isInstancedMesh||q.isBatchedMesh||q.isSkinnedMesh||o.matrixAutoUpdate||o.children.length||!o.matrix.equals(ONE)||!AT.compose(o.position,o.quaternion,o.scale).equals(ONE))return;
  if(g.userData.shared||g.userData.gone||g.userData.squeezed||(g as any).isInstancedBufferGeometry||Object.keys(g.morphAttributes).length||!P?.count||!N||[P,N].some(a=>a.itemSize!==3||!(a.array instanceof Float32Array))||Object.values(A).some(a=>!a.isBufferAttribute||a.usage!==T.StaticDrawUsage))return;
  const p=P.array,n=P.count;BB.setFromArray(p);const far=Math.max(BB.max.x-BB.min.x,BB.max.y-BB.min.y,BB.max.z-BB.min.z)/2,step=Math.max(.002,far/32766);/* Coarser than the tiles, or not a number: leave it. */if(!(step<=.02))return;
  // The middle lies on the grid of steps, so that neighbours with the same step still meet exactly.
  BB.getCenter(MID).divideScalar(step).round().multiplyScalar(step);if(!g.boundingSphere)g.computeBoundingSphere();const m=[MID.x,MID.y,MID.z],pos=new Int16Array(n*4);for(let i=0;i<n;i++)for(let k=0;k<3;k++)pos[i*4+k]=Math.round((p[i*3+k]-m[k])/step);
  /** The attribute times `k`, rounded, in `size` parts, the added ones full. Nothing changes if a number falls outside `low` to `top`. */
  const whole=(name:string,out:Int8Array|Uint8Array|Uint16Array,size:number,k:number,low:number,top:number,norm=false,least=low)=>{const a=A[name],s=a?.itemSize;if(!a||!(a.array instanceof Float32Array))return;const v=a.array;for(let i=0;i<n;i++)for(let c=0;c<size;c++){let x=c<s?Math.round(v[i*s+c]*k):top;if(!(x>=low&&x<=top))return;if(c===2&&x<least)x=least;out[i*size+c]=x}g.setAttribute(name,new T.BufferAttribute(out,size,norm))};
  whole('normal',new Int8Array(n*4),4,127,-127,127,true);
  /* forCard has brought these to the tiles' scale already, all but `gl`. */if(A.fa){whole('fa',new Uint8Array(n*4),4,1,0,255,false,1);whole('fb',new Uint16Array(n*4),4,1,0,65535);whole('uv',new Uint16Array(n*2),2,1,0,65535);whole('gl',new Uint8Array(n*4),4,255,0,255,true)}
  const C=A.color;
  if(level>1&&C?.array instanceof Uint16Array){
    const source=C.array,bytes=new Uint8Array(source.length);
    for(let i=0;i<source.length;i++)bytes[i]=Math.round(source[i]/257);
    g.setAttribute('color',new T.BufferAttribute(bytes,C.itemSize,true))
  }
  g.setAttribute('position',new T.BufferAttribute(pos,4));const b=g.boundingSphere!;b.center.sub(MID).divideScalar(step);b.radius=b.radius/step+1;g.boundingBox=null;
  o.position.copy(MID);o.scale.setScalar(step);o.updateMatrix();o.userData.squeezed=g.userData.squeezed=true}
