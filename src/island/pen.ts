import * as T from 'three';
import type {Batcher} from '../core/batch';import type {MatName} from '../core/materials';
/* Writes triangles straight into growing arrays, one set per material. A tile holds tens of thousands of dashes, posts and kerbs,
   far too many for a geometry object each. Headings: 0 = north, clockwise, a piece's front looks along its heading. */
export type V=[number,number,number];
class Bin{p=new Float32Array(9216);n=new Float32Array(9216);c=new Float32Array(9216);k=0;constructor(public m:MatName|T.Material,public cast:boolean){}
  room(v:number){if(this.k+v*3<=this.p.length)return;const L=Math.max(this.p.length*2,this.k+v*3),g=(a:Float32Array)=>{const q=new Float32Array(L);q.set(a);return q};this.p=g(this.p);this.n=g(this.n);this.c=g(this.c)}}
const lin=new Map<number,V>();const C=new T.Color();const rgb=(h:number)=>{let v=lin.get(h);if(!v){C.set(h);lin.set(h,v=[C.r,C.g,C.b])}return v};
export class Pen{private bins=new Map<string,Bin>();private b!:Bin;private c:V=[1,1,1];
  /** Choose what to draw with. Everything after uses it. */
  use(m:MatName|T.Material,color:number,cast=true){const k=(typeof m==='string'?m:m.name)+cast;let b=this.bins.get(k);if(!b)this.bins.set(k,b=new Bin(m,cast));this.b=b;this.c=rgb(color);return this}
  tint(h:number){this.c=rgb(h);return this}
  private v(x:number,y:number,z:number,a:number,b:number,c:number){const B=this.b,k=B.k;B.p[k]=x;B.p[k+1]=y;B.p[k+2]=z;B.n[k]=a;B.n[k+1]=b;B.n[k+2]=c;B.c[k]=this.c[0];B.c[k+1]=this.c[1];B.c[k+2]=this.c[2];B.k=k+3}
  /** Corners counter-clockwise seen from the front. */
  quad(A:V,B:V,C:V,D:V){const ux=C[0]-A[0],uy=C[1]-A[1],uz=C[2]-A[2],vx=D[0]-B[0],vy=D[1]-B[1],vz=D[2]-B[2];let a=uy*vz-uz*vy,b=uz*vx-ux*vz,c=ux*vy-uy*vx;const l=Math.hypot(a,b,c);if(l<1e-9)return this;a/=l;b/=l;c/=l;this.b.room(6);for(const q of[A,B,C,A,C,D])this.v(q[0],q[1],q[2],a,b,c);return this}
  /** An upright face that tells its shader how far each point stands above the foot (`lo`, `hi` in metres, up to 2) or, negative, below the head of
      the wall. The number rides in the lean of the normal, which the shader stands up straight again. See `yardwall` in src/kit/estatemat.ts. */
  lean(A:V,B:V,C:V,D:V,lo:number,hi:number){const ux=B[0]-A[0],uz=B[2]-A[2],l=Math.hypot(ux,uz);if(l<1e-6)return this;const a=-uz/l,c=ux/l;this.b.room(6);for(const[q,k]of[[A,lo],[B,lo],[C,hi],[A,lo],[C,hi],[D,hi]] as [V,number][])this.v(q[0],q[1],q[2],a,k/2,c);return this}
  /** Flat paint: faces up whatever the order of its corners. */
  flat(A:V,B:V,C:V,D:V){const s=(C[2]-A[2])*(D[0]-B[0])-(C[0]-A[0])*(D[2]-B[2]);return s>=0?this.quad(A,B,C,D):this.quad(D,C,B,A)}
  tri(A:V,B:V,C:V,down=false){const s=(B[2]-A[2])*(C[0]-A[0])-(B[0]-A[0])*(C[2]-A[2]);if((s<0)!==down)[B,C]=[C,B];this.b.room(3);for(const q of[A,B,C])this.v(q[0],q[1],q[2],0,down?-1:1,0);return this}
  /** Box standing at y, turned by heading h: w across, H up, d along. Leave the bottom out. */
  box(x:number,y:number,z:number,w:number,H:number,d:number,h=0,under=false){const s=Math.sin(h),c=Math.cos(h),a=w/2,e=d/2,P=(u:number,v:number,t:number):V=>[x+c*u+s*v,y+t,z+s*u-c*v];
    const n=[P(-a,e,0),P(a,e,0),P(a,-e,0),P(-a,-e,0)],t=[P(-a,e,H),P(a,e,H),P(a,-e,H),P(-a,-e,H)];this.quad(t[3],t[2],t[1],t[0]);if(under)this.quad(n[0],n[1],n[2],n[3]);for(let i=0;i<4;i++){const j=(i+1)%4;this.quad(n[j],n[i],t[i],t[j])}return this}
  /** Box laid from A to B: w wide, its top at the line, H deep. */
  beam(A:V,B:V,w:number,H:number){const dx=B[0]-A[0],dz=B[2]-A[2],l=Math.hypot(dx,dz)||1,nx=-dz/l*w/2,nz=dx/l*w/2,g=(p:V,s:number,y:number):V=>[p[0]+nx*s,p[1]+y,p[2]+nz*s];const a=g(A,-1,0),b=g(A,1,0),c=g(B,1,0),d=g(B,-1,0),e=g(A,-1,-H),f=g(A,1,-H),i=g(B,1,-H),j=g(B,-1,-H);return this.quad(a,b,c,d).quad(e,j,i,f).quad(b,f,i,c).quad(d,j,e,a).quad(a,e,f,b).quad(c,i,j,d)}
  /** Round bar with smooth shading, r0 at A to r1 at B. */
  bar(A:V,B:V,r0:number,r1=r0,seg=5,cap=false){let dx=B[0]-A[0],dy=B[1]-A[1],dz=B[2]-A[2];const l=Math.hypot(dx,dy,dz);if(l<1e-4)return this;dx/=l;dy/=l;dz/=l;let ax=1,ay=0,az=0;if(Math.abs(dy)<.9){ax=-dz;az=dx;const q=Math.hypot(ax,az);ax/=q;az/=q}else{const q=Math.hypot(dy,dx);ax=dy/q;ay=-dx/q;az=0}
    const bx=dy*az-dz*ay,by=dz*ax-dx*az,bz=dx*ay-dy*ax;this.b.room(seg*(cap?9:6));let pa=1,pb=0;for(let i=1;i<=seg;i++){const t=i/seg*6.28318,ca=Math.cos(t),cb=Math.sin(t),n0=[ax*pa+bx*pb,ay*pa+by*pb,az*pa+bz*pb],n1=[ax*ca+bx*cb,ay*ca+by*cb,az*ca+bz*cb];const q=(P:V,r:number,n:number[])=>this.v(P[0]+n[0]*r,P[1]+n[1]*r,P[2]+n[2]*r,n[0],n[1],n[2]);
      q(A,r0,n0);q(A,r0,n1);q(B,r1,n1);q(A,r0,n0);q(B,r1,n1);q(B,r1,n0);if(cap)for(const[P,n]of[[B,null],[B,n0],[B,n1]] as const)this.v(P[0]+(n?n[0]*r1:0),P[1]+(n?n[1]*r1:0),P[2]+(n?n[2]*r1:0),dx,dy,dz);pa=ca;pb=cb}return this}
  pole(x:number,y:number,z:number,h:number,r0:number,r1=r0,seg=6){return this.bar([x,y,z],[x,y+h,z],r0,r1,seg,true)}
  get count(){let n=0;for(const b of this.bins.values())n+=b.k/9;return n}
  flush(to:Batcher){for(const b of this.bins.values()){if(!b.k)continue;const g=new T.BufferGeometry();g.setAttribute('position',new T.BufferAttribute(b.p.subarray(0,b.k),3));g.setAttribute('normal',new T.BufferAttribute(b.n.subarray(0,b.k),3));g.setAttribute('color',new T.BufferAttribute(b.c.subarray(0,b.k),3));to.add(g,b.m,0xffffff,{},{cast:b.cast})}this.bins.clear()}}
/** Local frame of a standing piece: u to its right, v ahead of it, t up. */
export const frame=(x:number,y:number,z:number,h:number)=>{const s=Math.sin(h),c=Math.cos(h);return(u:number,t:number,v:number):V=>[x+c*u+s*v,y+t,z+s*u-c*v]};
