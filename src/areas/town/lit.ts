import {shared} from '../../core/card';import * as T from 'three';import {lineShape,wide} from '../../kit/letters';
import {lampMat} from './hourly';import type {V3} from './kit';
/* Small things that stand under lamps: glasses, plates, vegetables. Their night light is worked out once, at each corner, from the bulbs that
   hang over them, so a full table costs the page no real lights. By day they are plain paint. */
const C=new T.Color(),M=new T.Matrix4(),Q=new T.Quaternion(),E=new T.Euler(),P=new T.Vector3(),S=new T.Vector3(),A=new T.Vector3(),B=new T.Vector3();
export interface At{x?:number;y?:number;z?:number;rx?:number;ry?:number;rz?:number;s?:V3|number}
/** Shapes one unit across with soft normals, made once. */
const round=(g:T.BufferGeometry,flat=false)=>{const q=g.index?g.toNonIndexed():g;if(flat)q.computeVertexNormals();return q};
const ball=(d:number)=>{const g=new T.IcosahedronGeometry(1,d),p=g.attributes.position.array.slice();g.setAttribute('normal',new T.BufferAttribute(p,3));return g};
/** A turned root along x from 0 to 1: [place along it, radius] pairs, `n` sides. */
export const root=(pr:[number,number][],n=5)=>round(new T.LatheGeometry(pr.map(q=>new T.Vector2(q[1],q[0])),n).rotateZ(-Math.PI/2));
export const BALL=ball(0),BALL2=ball(1),BOX=round(new T.BoxGeometry(1,1,1).translate(0,.5,0)),ROD=round(new T.CylinderGeometry(1,1,1,6,1,true).translate(0,.5,0)),TUB=round(new T.CylinderGeometry(1,1,1,10,1,true).translate(0,.5,0)),TOP=round(new T.CircleGeometry(1,20).rotateX(-Math.PI/2)),RIM=round(new T.CylinderGeometry(1,1,1,20,1,true).translate(0,.5,0)),DISC=round(new T.CircleGeometry(1,10).rotateX(-Math.PI/2)),PLATE=round(new T.LatheGeometry([[.6,0],[1,.09],[1,.12],[.6,.03],[0,.03]].map(q=>new T.Vector2(q[0],q[1])),12)),CONE=round(new T.CylinderGeometry(.74,1,1,10,1,true).translate(0,.5,0));
export class Lit{private p:number[]=[];private n:number[]=[];private c:number[]=[];private q:number[]=[];
  /** `lamps` in the thing's own frame. `k` is how bright a white sheet is one metre under one of them, `air` what the rest of the street throws in. */
  constructor(public lamps:V3[],public k=.5,public air=.06){}
  private light(x:number,y:number,z:number,a:number,b:number,c:number){let s=this.air*(.65+.35*b);for(const l of this.lamps){const u=l[0]-x,v=l[1]-y,w=l[2]-z,d=Math.max(.04,u*u+v*v+w*w),r=Math.sqrt(d);s+=this.k*Math.max(0,.12+.88*(u*a+v*b+w*c)/r)/(d+.12)}return Math.min(s,2.2)}
  /** Adds a shape. `tint` gives a shade for each corner from its place in the shape's own frame. */
  add(g:T.BufferGeometry,col:number,at:At={},tint?:(x:number,y:number,z:number)=>number,glow?:number){const p=g.attributes.position,n=g.attributes.normal,s=at.s??1;M.compose(P.set(at.x??0,at.y??0,at.z??0),Q.setFromEuler(E.set(at.rx??0,at.ry??0,at.rz??0,'YXZ')),typeof s==='number'?S.set(s,s,s):S.set(...s));C.set(col);{const l=C.r*.3+C.g*.55+C.b*.15;C.r+=(l-C.r)*.2;C.g+=(l-C.g)*.2;C.b+=(l-C.b)*.2}/* Paint and skins outdoors are never as pure as the chart. */
    const ix=S.x||1,iy=S.y||1,iz=S.z||1;for(let i=0;i<p.count;i++){A.fromBufferAttribute(p,i);const t=tint?tint(A.x,A.y,A.z):1;A.applyMatrix4(M);B.set(n.getX(i)/ix,n.getY(i)/iy,n.getZ(i)/iz).normalize().applyQuaternion(Q);this.p.push(A.x,A.y,A.z);this.n.push(B.x,B.y,B.z);this.c.push(C.r*t,C.g*t,C.b*t);this.q.push(-1,0,glow===undefined?0:glow*.12,glow??this.light(A.x,A.y,A.z,B.x,B.y,B.z))}return this}
  box(w:number,h:number,d:number,col:number,at:At={},glow?:number){return this.add(BOX,col,{...at,s:[w,h,d]},undefined,glow)}
  rod(a:V3,b:V3,r:number,col:number,glow?:number){const u=b[0]-a[0],v=b[1]-a[1],w=b[2]-a[2],l=Math.hypot(u,v,w),h=Math.hypot(u,w);return this.add(ROD,col,{x:a[0],y:a[1],z:a[2],ry:Math.atan2(u,w),rx:Math.atan2(h,v),s:[r,l,r]},undefined,glow)}
  /** A curved sheet from f(u,v), seen from the side its corners turn left round. */
  sheet(nu:number,nv:number,f:(u:number,v:number)=>V3,col:number,tint?:(u:number,v:number)=>number){const g:number[]=[],t:number[]=[];for(let j=0;j<nv;j++)for(let i=0;i<nu;i++)for(const[a,b]of[[0,0],[1,0],[1,1],[0,0],[1,1],[0,1]]){const u=(i+a)/nu,v=(j+b)/nv;g.push(...f(u,v));t.push(u,v)}
    const o=new T.BufferGeometry();o.setAttribute('position',new T.Float32BufferAttribute(g,3));o.computeVertexNormals();let k=0;return this.add(o,col,{},tint?()=>{const r=tint(t[k],t[k+1]);k+=2;return r}:undefined)}
  /** Words painted on a face that looks along z, `h` high, their left end at x. They squeeze to fit in `w`. */
  text(t:string,h:number,w:number,col:number,at:At={},face=1,glow?:number){const g=new T.BufferGeometry(),p=lineShape(t,face);g.setAttribute('position',new T.Float32BufferAttribute(p,3));g.setAttribute('normal',new T.Float32BufferAttribute(p.map((_,i)=>i%3===2?1:0),3));const k=Math.min(h,w/wide(t,face));return this.add(g,col,{...at,s:[k,Math.min(h,k*1.25),1]},undefined,glow)}
  get size(){return this.p.length/9}
  done(){const g=new T.BufferGeometry(),n=this.p.length/3;g.setAttribute('position',new T.BufferAttribute(new Float32Array(this.p),3));g.setAttribute('normal',new T.BufferAttribute(new Float32Array(this.n),3));g.setAttribute('color',new T.BufferAttribute(new Float32Array(this.c),3));g.setAttribute('uv',new T.BufferAttribute(new Float32Array(n*2),2));g.setAttribute('pane',new T.BufferAttribute(new Float32Array(this.q),4));return g}}
/** The material all of these share. */
export {lampMat};
const kept=new Map<string,T.BufferGeometry>();
/** The placement transform only changes positions and normals. The other
    attributes stay read-only until the pieces are joined. */
export function copyLit(g:T.BufferGeometry){
  const o=new T.BufferGeometry();
  if(g.index)o.setIndex(g.index);
  for(const k in g.attributes){
    const a=g.attributes[k] as T.BufferAttribute;
    o.setAttribute(k,k==='position'||k==='normal'?a.clone():a)
  }
  return o
}
/** Built once for each name, then copied wherever it stands. */
export const keepLit=(key:string,f:()=>Lit)=>{let g=kept.get(key);if(!g)kept.set(key,g=f().done());return copyLit(g)};
/** The same, not copied: for things drawn on their own. */
export const shareLit=(key:string,f:()=>Lit)=>{let g=kept.get(key);if(!g){kept.set(key,g=shared(f().done()));g.computeBoundingSphere()}return g};
export const dice=(n:number)=>()=>{n=(n*1664525+1013904223)>>>0;return((n^n>>>15)>>>0)/4294967296};
