import {shared} from '../core/card';import * as T from 'three';
import {car,type CarKind} from './carshape';import {GREENS,bus} from './busshape';import {bumboat} from './boatshape';import {carPaint} from './carpaint';
import {RoundedBoxGeometry} from 'three/addons/geometries/RoundedBoxGeometry.js';
import {uniforms} from '../core/env';
import type {Pt} from '../core/types';
/* Cars, buses, boats and ships. Every one in an area shares a single multi-draw: callers move plain Object3D handles and the
   fleet copies their matrices. Wheels turn by the distance a handle has moved. Models face north (-z), origin on the road or waterline. */
export type VehicleKind='sedan'|'suv'|'van'|'taxi'|'busred'|'busgreen'|'bumboat'|'containership'|'tanker';
const paintColor=new T.Color(),normalMatrix=new T.Matrix3();
/** Surface: [roughness, metalness]. Glow: 0 none, 1 headlight, 2 tail light, 3 warm sign or lantern, 4 cabin light. */
interface Sf{r?:number;m?:number;g?:number;paint?:number;wheel?:[number,number]}
export class Build{
  // Indices expand straight into the growing body. Expose only the written
  // range for a panel to edit its shader coordinates before the next add().
  private positions=new Float32Array(2048*3);
  private normals=new Float32Array(2048*3);
  private colors=new Float32Array(2048*3);
  private surfaces=new Float32Array(2048*4);
  private extra=new Float32Array(2048*3);
  private vn=0;
  // A panel reads these views for each vertex it writes.
  private points?:Float32Array;
  private coords?:Float32Array;
  get p(){return this.points??=this.positions.subarray(0,this.vn*3)}
  get n(){return this.normals.subarray(0,this.vn*3)}
  get c(){return this.colors.subarray(0,this.vn*3)}
  get m(){return this.surfaces.subarray(0,this.vn*4)}
  get x(){return this.coords??=this.extra.subarray(0,this.vn*3)}
  private grow(need:number){
    let cap=this.positions.length/3;
    if(need<=cap)return;
    while(cap<need)cap*=2;
    const p=new Float32Array(cap*3);p.set(this.positions);this.positions=p;
    const n=new Float32Array(cap*3);n.set(this.normals);this.normals=n;
    const c=new Float32Array(cap*3);c.set(this.colors);this.colors=c;
    const m=new Float32Array(cap*4);m.set(this.surfaces);this.surfaces=m;
    const x=new Float32Array(cap*3);x.set(this.extra);this.extra=x;
  }
  add(geo:T.BufferGeometry,color:number,s:Sf={},at:T.Matrix4|null=null){
    let g=geo;
    if(!g.attributes.normal){
      if(g.index)g=g.toNonIndexed();
      g.computeVertexNormals();
    }
    const idx=g.index?.array,P=g.attributes.position.array,N=g.attributes.normal.array;
    const vc=idx?g.index!.count:g.attributes.position.count;
    const start=this.vn,end=start+vc;
    if(end*3>this.positions.length)this.grow(end);
    this.vn=end;this.points=this.coords=undefined;
    paintColor.setHex(color);
    const cr=paintColor.r,cg=paintColor.g,cb=paintColor.b,R=s.r??.5,M=s.m??0,G=s.g??0,Q=s.paint??0,u=s.wheel?.[0]??0,v=s.wheel?.[1]??0,w=s.wheel?1:0;
    const op=this.positions,on=this.normals,oc=this.colors,om=this.surfaces,ox=this.extra;
    if(at){
      const me=at.elements;
      normalMatrix.getNormalMatrix(at);
      const ne=normalMatrix.elements;
      const m0=me[0],m1=me[1],m2=me[2],m3=me[3],m4=me[4],m5=me[5],m6=me[6],m7=me[7],m8=me[8],m9=me[9],m10=me[10],m11=me[11],m12=me[12],m13=me[13],m14=me[14],m15=me[15];
      const n0=ne[0],n1=ne[1],n2=ne[2],n3=ne[3],n4=ne[4],n5=ne[5],n6=ne[6],n7=ne[7],n8=ne[8];
      for(let i=0;i<vc;i++){
        const si=(idx?idx[i]:i)*3,o3=(start+i)*3;
        const px=P[si],py=P[si+1],pz=P[si+2];
        const invW=1/(m3*px+m7*py+m11*pz+m15);
        op[o3]=(m0*px+m4*py+m8*pz+m12)*invW;
        op[o3+1]=(m1*px+m5*py+m9*pz+m13)*invW;
        op[o3+2]=(m2*px+m6*py+m10*pz+m14)*invW;
        const nx=N[si],ny=N[si+1],nz=N[si+2];
        const tx=n0*nx+n3*ny+n6*nz,ty=n1*nx+n4*ny+n7*nz,tz=n2*nx+n5*ny+n8*nz;
        const invL=1/(Math.sqrt(tx*tx+ty*ty+tz*tz)||1);
        on[o3]=tx*invL;on[o3+1]=ty*invL;on[o3+2]=tz*invL;
      }
    }else if(idx){
      for(let i=0;i<vc;i++){
        const si=idx[i]*3,off=(start+i)*3;
        op[off]=P[si];op[off+1]=P[si+1];op[off+2]=P[si+2];
        on[off]=N[si];on[off+1]=N[si+1];on[off+2]=N[si+2]
      }
    }else{
      op.set(P.subarray(0,vc*3),start*3);
      on.set(N.subarray(0,vc*3),start*3)
    }
    for(let i=start;i<end;i++){
      const o3=i*3,o4=i*4;
      oc[o3]=cr;oc[o3+1]=cg;oc[o3+2]=cb;
      om[o4]=R;om[o4+1]=M;om[o4+2]=G;om[o4+3]=Q;
      ox[o3]=u;ox[o3+1]=v;ox[o3+2]=w
    }
    return this
  }
  box(w:number,h:number,d:number,x:number,y:number,z:number,color:number,s:Sf={},rx=0,ry=0,rz=0){return this.add(new T.BoxGeometry(w,h,d),color,s,new T.Matrix4().makeRotationFromEuler(new T.Euler(rx,ry,rz)).setPosition(x,y,z))}
  round(w:number,h:number,d:number,r:number,x:number,y:number,z:number,color:number,s:Sf={},seg=2){return this.add(new RoundedBoxGeometry(w,h,d,seg,r),color,s,new T.Matrix4().makeTranslation(x,y,z))}
  bar(a:number[],b:number[],r:number,color:number,s:Sf={},seg=6){const A=new T.Vector3(...a),B=new T.Vector3(...b),d=B.clone().sub(A),l=d.length();return this.add(new T.CylinderGeometry(r,r,l,seg),color,s,new T.Matrix4().compose(A.add(B).multiplyScalar(.5),new T.Quaternion().setFromUnitVectors(new T.Vector3(0,1,0),d.normalize()),new T.Vector3(1,1,1)))}
  /** Skin over half sections (x, y) along z, mirrored. Smooth across, optional hard ends. */
  loft(st:{z:number;p:Pt[]}[],color:number,s:Sf={},caps=true,closed=false){const pos:number[]=[],ix:number[]=[],m=st[0].p.length,full=closed?2*m:2*m-0;void full;for(const q of st){for(const[x,y]of q.p)pos.push(x,y,q.z);for(const[x,y]of q.p.slice().reverse())pos.push(-x,y,q.z)}const W=2*m;for(let i=0;i<st.length-1;i++)for(let k=0;k<W;k++){if(!closed&&k===W-1)continue;const a=i*W+k,b=i*W+(k+1)%W;ix.push(a,b,a+W,b,b+W,a+W)}
    const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(pos,3));g.setIndex(ix);g.computeVertexNormals();const o=g.attributes.normal,v=new T.Vector3(),mid=st[st.length>>1];void mid;let sg=0;for(let i=0;i<o.count;i++){v.fromBufferAttribute(o as T.BufferAttribute,i);sg+=v.x*pos[i*3]}if(sg<0){for(let i=0;i<ix.length;i+=3){const t=ix[i+1];ix[i+1]=ix[i+2];ix[i+2]=t}g.setIndex(ix);g.computeVertexNormals()}this.add(g,color,s);
    if(caps)for(const e of[0,st.length-1]){const q=st[e],ring=[...q.p,...q.p.slice().reverse().map(a=>[-a[0],a[1]] as Pt)],c=[0,0];for(const a of ring){c[0]+=a[0]/ring.length;c[1]+=a[1]/ring.length}const f:number[]=[];for(let k=0;k<ring.length;k++){const a=ring[k],b=ring[(k+1)%ring.length],w=(a[0]-c[0])*(b[1]-c[1])-(a[1]-c[1])*(b[0]-c[0]);const[u,t]=(w>0)===(e!==0)?[a,b]:[b,a];f.push(c[0],c[1],q.z,u[0],u[1],q.z,t[0],t[1],q.z)}const h=new T.BufferGeometry();h.setAttribute('position',new T.Float32BufferAttribute(f,3));this.add(h,color,s)}return this}
  wheel(x:number,y:number,z:number,r:number,w:number){const s=Math.sign(x),R=new T.Matrix4().makeRotationZ(Math.PI/2),t=(dx:number)=>new T.Matrix4().makeTranslation(x+dx*s,y,z).multiply(R),wh:[number,number]=[y,z];this.add(new T.CylinderGeometry(r,r,w,24),0x1b1b1d,{r:.92,wheel:wh},t(0));this.add(new T.CylinderGeometry(r*.93,r*.93,.02,20),0x232325,{r:.8,wheel:wh},t(w/2));this.add(new T.CylinderGeometry(r*.64,r*.68,.03,16),0x5b5f63,{r:.35,m:.8,wheel:wh},t(w/2+.008));
    for(let i=0;i<5;i++){const a=i/5*6.283;this.add(new T.BoxGeometry(.02,r*.56,r*.2),0xb9bdc1,{r:.3,m:.8,wheel:wh},new T.Matrix4().makeTranslation(x+(w/2+.03)*s,y+Math.cos(a)*r*.33,z+Math.sin(a)*r*.33).multiply(new T.Matrix4().makeRotationX(a)))}return this}
  /** Plain block letters from bars, in the plane x = const or z = const. */
  text(t:string,h:number,put:(u:number,v:number)=>[number,number,number],color:number,s:Sf,th=h*.075){const L:Record<string,number[][]>={T:[[0,1,1,1],[.5,1,.5,0]],A:[[0,0,.5,1],[.5,1,1,0],[.2,.38,.8,.38]],X:[[0,0,1,1],[0,1,1,0]],I:[[.5,0,.5,1]]};const w=h*.62,g=h*.2,W=t.length*(w+g)-g;[...t].forEach((c,i)=>{for(const[a,b,d,e]of L[c]??[])this.bar(put(i*(w+g)+a*w-W/2,b*h),put(i*(w+g)+d*w-W/2,e*h),th,color,s,4)});return this}
  done(){const g=new T.BufferGeometry(),l3=this.vn*3,l4=this.vn*4;g.setAttribute('position',new T.BufferAttribute(this.positions.slice(0,l3),3));g.setAttribute('normal',new T.BufferAttribute(this.normals.slice(0,l3),3));g.setAttribute('color',new T.BufferAttribute(this.colors.slice(0,l3),3));g.setAttribute('aM',new T.BufferAttribute(this.surfaces.slice(0,l4),4));g.setAttribute('aX',new T.BufferAttribute(this.extra.slice(0,l3),3));return g}
}
const PAINT:Sf={r:.28,m:.25,paint:1},GLASS:Sf={r:.07,m:.55},BLACK:Sf={r:.7},CHROME:Sf={r:.2,m:.9},LIT=(g:number):Sf=>({r:.3,g});
function ship(tank:boolean){
  const b=new Build(),L=tank?120:110,W=tank?20:16,st=(z:number,w:number,y0:number,y1:number):{z:number;p:Pt[]}=>({z,p:[[0,y0],[w*.86,y0],[w,y0+2],[w,y1]]}),D=tank?9:13;b.loft([st(-L-4,.6,2,D+5),st(-L+8,W*.55,-2,D+4),st(-L+30,W*.95,-3,D+1),st(L-24,W,-3,D),st(L-3,W*.8,-1,D)],tank?0x7a2f26:0x23384f,{r:.65});b.loft([st(-L+4,W*.5+.2,-2.5,1.3),st(-L+30,W*.95+.2,-3,1.3),st(L-24,W+.2,-3,1.3),st(L-4,W*.8+.2,-1,1.3)],0x7d2a22,{r:.7},false);
  const zb=tank?L-26:L-52;b.box(W*1.7,tank?17:27,13,0,D+(tank?8.5:13.5),zb,0xe4e2da,{r:.6});b.box(W*2.05,3.2,8,0,D+(tank?17:27)+1.4,zb-1,0xe4e2da,{r:.6});b.box(W*1.95,1.3,8.3,0,D+(tank?17:27)+1.9,zb-1.1,0x1c2329,{...GLASS,g:4});for(let k=1;k<(tank?5:8);k++)b.box(W*1.5,.9,13.1,0,D+k*3,zb,0x2a3036,{...GLASS,g:4});b.box(6,12,7,0,D+(tank?20:30),zb+9,tank?0x24435e:0xb5482c,{r:.6});b.bar([0,D+(tank?18:28),zb-2],[0,D+(tank?30:42),zb-2],.35,0xe4e2da);
  if(tank){b.box(3,1.6,150,0,D+1.6,-20,0x8d6b5a);for(const x of[-5,0,5])b.bar([x,D+2.6,-92],[x,D+2.6,60],.5,0xa8a49a);for(const z of[-60,-10])b.bar([0,D,z],[0,D+13,z],.7,0xd9d4c4);b.bar([-8,D+3,-22],[8,D+3,-22],.6,0xa8a49a)}
  else{const C=[0xa53527,0x1f5a8c,0x2f7a4d,0xc7c3b8,0xc9782a,0x6b7176,0x8b2f45,0x2b3f66];let s=7;const r=()=>(s=(s*16807)%2147483647)/2147483647;for(let z=-L+26;z<L-14;z+=13.2){if(Math.abs(z-zb)<16)continue;const hh=3+(r()*4|0);for(let x=-2;x<=2;x++){const k=Math.max(1,hh-(r()*2|0)),w=W*2/5.2;for(let y=0;y<k;y++)b.box(w-.25,2.5,12.4,x*w,D+1.4+y*2.62,z,C[r()*C.length|0],{r:.7})}}}
  return b.done()}
const MAKE:Record<VehicleKind,()=>T.BufferGeometry>={sedan:()=>car('sedan',true),suv:()=>car('suv',true),van:()=>car('van',true),taxi:()=>car('taxi',true),busred:()=>bus(false,true),busgreen:()=>bus(true,true),bumboat,containership:()=>ship(false),tanker:()=>ship(true)};
export const LENGTH:Record<VehicleKind,number>={sedan:4.65,suv:4.5,van:4.7,taxi:4.65,busred:12,busgreen:12,bumboat:12,containership:228,tanker:248};
/** Other bodies a fleet mixes in under each name. */
const ALSO:Partial<Record<VehicleKind,CarKind[]>>={sedan:['sedan','saloon','hatch','limo','tall'],suv:['suv','grand','wagon','compact'],van:['van','vanlet','minibus'],taxi:['taxi','taximpv']};
const geos=new Map<string,T.BufferGeometry>();export const geo=(k:VehicleKind,n=0)=>{const a=ALSO[k],q=a?a[n%a.length]:k;let g=geos.get(q);if(!g)geos.set(q,g=shared(a?car(q as CarKind,true):MAKE[k]()));return g};
/** All vehicles and boats of one area, parked and moving, in one draw. */
export class Fleet{
  private list:{o:T.Object3D;k:VehicleKind;/** Which body of its kind. */ n:number;c:T.Vector4;e:Float64Array;x:number;z:number;r:number}[]=[];mesh?:T.BatchedMesh;
  constructor(private root:T.Object3D){}
  add(k:VehicleKind,color:number,x=0,y=0,z=0,h=0){const o=new T.Object3D();o.position.set(x,y,z);o.rotation.y=-h;o.userData.vehicle=k;this.root.add(o);const c=new T.Color(k.startsWith('bus')?GREENS[this.list.length%4]:color);this.list.push({o,k,n:this.list.length*3%5,c:new T.Vector4(c.r,c.g,c.b,6.2831853*(this.list.length*7%61)),e:new Float64Array(16),x,z,r:k.startsWith('bus')?.5:.33});return o}
  flush(){if(!this.list.length||this.mesh)return;const gs=[...new Set(this.list.map(l=>geo(l.k,l.n)))];let n=0;for(const g of gs)n+=g.attributes.position.count;const m=this.mesh=new T.BatchedMesh(this.list.length,n,0,carPaint('batch'));m.castShadow=m.receiveShadow=true;m.frustumCulled=false;m.name='vehicles';const id=new Map(gs.map(g=>[g,m.addGeometry(g)]));for(const l of this.list){const i=m.addInstance(id.get(geo(l.k,l.n))!);l.o.updateWorldMatrix(true,false);m.setMatrixAt(i,l.o.matrixWorld);m.setColorAt(i,l.c as any)}this.root.add(m)}
  update(){const m=this.mesh;if(!m)return;for(let i=0;i<this.list.length;i++){const l=this.list[i],o=l.o;m.setVisibleAt(i,o.visible);if(!o.visible)continue;o.updateWorldMatrix(true,false);const e=o.matrixWorld.elements;let same=true;for(let k=0;k<16;k++)if(l.e[k]!==e[k]){same=false;l.e[k]=e[k]}if(same)continue;
      const dx=e[12]-l.x,dz=e[14]-l.z,d=Math.hypot(dx,dz);l.x=e[12];l.z=e[14];if(d>1e-5&&d<5){const k=Math.floor((l.c.w+.001)/6.2831853)*6.2831853,w=(l.c.w-k+d*(dx*e[8]+dz*e[10]>0?-1:1)/l.r)%6.2831;l.c.w=k+(w<0?w+6.2831:w);m.setColorAt(i,l.c as any)}m.setMatrixAt(i,o.matrixWorld)}}
}
