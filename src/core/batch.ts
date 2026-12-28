import * as T from 'three';
import {boxOf,join,once,own} from './join';import {paced} from './pace';
import {mat,type MatName} from './materials';
import type {Pt} from './types';
import {area} from './geo';
const TILE=160;
const M=new T.Matrix4(),Q=new T.Quaternion(),E=new T.Euler(),P=new T.Vector3(),S=new T.Vector3(),C=new T.Color();
/** Where to put a piece. Rotation is in radians. `h` is a heading (0 = north, clockwise). */
export interface At{x?:number;y?:number;z?:number;h?:number;rx?:number;ry?:number;rz?:number;s?:number|[number,number,number];m?:T.Matrix4}
/** Collects static pieces and merges them by material and 160 m tile. This is how hand-made models stay cheap: model with as
    many boxes, tubes and lathes as the shape needs, then a whole landmark costs a few draw calls. */
export class Batcher{
  private bins=new Map<string,{m:T.Material;g:T.BufferGeometry[];cast:boolean;recv:boolean;/** Bytes, counted only under a limit. */n:number}>();private held=0;
  /** `loose`: triangles stay apart, for the tile workers, whose packer joins them itself. */ /** `limit`: bytes of pieces to hold at most. Beyond it the largest bin goes to `full` at once, which uses its pieces up. `bin` tells bins apart. */ constructor(private root:T.Object3D,private loose=false,private limit=1/0,private full?:(material:string,cast:boolean,pieces:T.BufferGeometry[],bin:string)=>void){}
  add(geo:T.BufferGeometry,material:MatName|T.Material,color:number|T.Color=0xffffff,at:At={},opt:{cast?:boolean;receive?:boolean;keep?:boolean;/** Metres of the square it is merged with, when less than a whole one will do. */cell?:number}={}){
    if(at.m)M.copy(at.m);else{const s=at.s??1;M.compose(P.set(at.x??0,at.y??0,at.z??0),Q.setFromEuler(E.set(at.rx??0,at.h!==undefined?-at.h:at.ry??0,at.rz??0,'YXZ')),typeof s==='number'?S.setScalar(s):S.set(...s))}
    let g=own(geo,this.loose||M.determinant()<0);
    for(const k of Object.keys(g.attributes))if(!['position','normal','uv','color'].includes(k)&&typeof material==='string')g.deleteAttribute(k);
    if(!g.attributes.normal)g.computeVertexNormals();
    g.applyMatrix4(M);if(M.determinant()<0){const p=g.attributes.position.array as Float32Array,n=g.attributes.normal.array as Float32Array;for(const a of[p,n])for(let i=0;i<a.length;i+=9)for(let k=0;k<3;k++){const t=a[i+3+k];a[i+3+k]=a[i+6+k];a[i+6+k]=t}}
    const n=g.attributes.position.count;
    if(!g.attributes.color){C.set(color as any);const c=new Float32Array(n*3);for(let i=0;i<n;i++){c[i*3]=C.r;c[i*3+1]=C.g;c[i*3+2]=C.b}g.setAttribute('color',new T.BufferAttribute(c,3))}
    if(typeof material==='string'&&g.attributes.uv)g.deleteAttribute('uv');
    g.computeBoundingBox();const c=g.boundingBox!.getCenter(P);const m=typeof material==='string'?mat(material):material;
    const cast=opt.cast??true,recv=opt.receive??true,q=opt.cell??TILE,k=[m.uuid,cast,recv,q,Math.floor(c.x/q),Math.floor(c.z/q)].join();
    let b=this.bins.get(k);if(!b)this.bins.set(k,b={m,g:[],cast,recv,n:0});b.g.push(g);if(this.limit<1/0){let s=0;for(const q in g.attributes)s+=g.attributes[q].array.byteLength;b.n+=s;this.held+=s;while(this.held>this.limit)this.spill()}return this}
  /** Hands the largest bin to `full`, or all of them. */
  spill(all=false){do{let k='',b:{m:T.Material;g:T.BufferGeometry[];cast:boolean;n:number}|undefined;for(const[q,e]of this.bins)if(!b||e.n>b.n){k=q;b=e}if(!b){this.held=0;return}this.bins.delete(k);this.held-=b.n;this.full!(b.m.name,b.cast,b.g,k)}while(all)}
  box(w:number,h:number,d:number,material:MatName|T.Material,color:number,at:At={}){return this.add(boxOf(w,h,d),material,color,{...at,y:(at.y??0)+h/2})}
  cyl(r0:number,r1:number,h:number,material:MatName|T.Material,color:number,at:At={},seg=16){return this.add(once(new T.CylinderGeometry(r1,r0,h,seg)),material,color,{...at,y:(at.y??0)+h/2})}
  /** Vertical prism from a map polygon, y0 to y1. */
  prism(poly:Pt[],y0:number,y1:number,material:MatName|T.Material,color:number,holes?:Pt[][]){return this.add(prism(poly,y0,y1,holes),material,color)}
  /** Straight round bar between two points. */
  bar(a:[number,number,number],b:[number,number,number],r:number,material:MatName|T.Material,color:number,seg=8){const A=new T.Vector3(...a),B=new T.Vector3(...b),d=B.clone().sub(A),l=d.length();const m=new T.Matrix4().compose(A.add(B).multiplyScalar(.5),new T.Quaternion().setFromUnitVectors(new T.Vector3(0,1,0),d.normalize()),new T.Vector3(1,1,1));return this.add(once(new T.CylinderGeometry(r,r,l,seg)),material,color,{m})}
  tube(pts:[number,number,number][],r:number,material:MatName|T.Material,color:number,seg=8,steps=pts.length*4,closed=false){return this.add(once(new T.TubeGeometry(new T.CatmullRomCurve3(pts.map(p=>new T.Vector3(...p)),closed),steps,r,seg,closed)),material,color)}
  flush(){const made=[...this.bins.values()].map(b=>this.merge(b));this.bins.clear();return made}
  /** The same, with pictures in between. */
  async flushPaced(){const l=[...this.bins.values()];this.bins.clear();await paced('merge',l.map(b=>()=>{this.merge(b)}))}
  private merge(b:{m:T.Material;g:T.BufferGeometry[];cast:boolean;recv:boolean}){const g=join(b.g,Object.entries(b.g[0].attributes).map(([k,a])=>[k,a.itemSize]),this.loose,true);b.g.forEach(x=>x.dispose());g.computeBoundingSphere();const m=new T.Mesh(g,b.m);/* Glass goes over the water, which draws at 5. Ground decals stay below. */if(b.m.transparent&&!b.m.polygonOffset)m.renderOrder=6.5;m.castShadow=b.cast;m.receiveShadow=b.recv;m.matrixAutoUpdate=false;this.root.add(m);return m}
}
/** Vertical prism with flat-shaded sides and caps. */
export function prism(poly:Pt[],y0:number,y1:number,holes:Pt[][]=[]){
  const ring=(p:Pt[],ccw:boolean)=>{const q=p.length>1&&p[0][0]===p[p.length-1][0]&&p[0][1]===p[p.length-1][1]?p.slice(0,-1):p.slice();return(area(q)>0)===ccw?q:q.reverse()};
  const outer=ring(poly,true),hs=holes.map(h=>ring(h,false)),pos:number[]=[],uv:number[]=[];
  for(const r of[outer,...hs]){let u=0;for(let i=0;i<r.length;i++){const a=r[i],b=r[(i+1)%r.length],l=Math.hypot(b[0]-a[0],b[1]-a[1]);pos.push(a[0],y0,a[1],a[0],y1,a[1],b[0],y1,b[1],a[0],y0,a[1],b[0],y1,b[1],b[0],y0,b[1]);uv.push(u,y0,u,y1,u+l,y1,u,y0,u+l,y1,u+l,y0);u+=l}}
  const v=(r:Pt[])=>r.map(p=>new T.Vector2(p[0],p[1])),all=[...outer,...hs.flat()];
  for(const[a,b,c]of T.ShapeUtils.triangulateShape(v(outer),hs.map(v))){const A=all[a],B=all[b],D=all[c],cw=(B[0]-A[0])*(D[1]-A[1])-(B[1]-A[1])*(D[0]-A[0])>0;const[q,w]=cw?[D,B]:[B,D];
    pos.push(A[0],y1,A[1],q[0],y1,q[1],w[0],y1,w[1],A[0],y0,A[1],w[0],y0,w[1],q[0],y0,q[1]);uv.push(0,0,0,0,0,0,0,0,0,0,0,0)}
  const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(pos,3));g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));g.computeVertexNormals();return g}
