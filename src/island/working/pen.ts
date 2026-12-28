import * as T from 'three';
/* Draws working models as plain triangles. Bow or nose points to -z, x is starboard, y is up, metres. Every corner carries a colour
   and a surface code that the pool's shader turns into rust, windows, containers or light. */
export type V=[number,number,number];
export const enum Surf{Paint,Steel,Window,Hull,Box,Tint,Lamp,Red,Flame,Deck,Tank,Lattice,Bay,BayRow,Concrete,Rail,Loose,Shell,Sheet}
const C=new T.Color();
export class Pen{
  p:number[]=[];n:number[]=[];c:number[]=[];
  tri(a:V,b:V,c:V,col:number,s:Surf=0,na?:V,nb?:V,nc?:V){const ux=b[0]-a[0],uy=b[1]-a[1],uz=b[2]-a[2],vx=c[0]-a[0],vy=c[1]-a[1],vz=c[2]-a[2];let x=uy*vz-uz*vy,y=uz*vx-ux*vz,z=ux*vy-uy*vx;const l=Math.hypot(x,y,z);if(l<1e-7)return;x/=l;y/=l;z/=l;const f:V=[x,y,z];
    this.p.push(...a,...b,...c);this.n.push(...(na??f),...(nb??f),...(nc??f));for(let i=0;i<3;i++)this.c.push(col>>16&255,col>>8&255,col&255,s)}
  quad(a:V,b:V,c:V,d:V,col:number,s:Surf=0){this.tri(a,b,c,col,s);this.tri(a,c,d,col,s)}
  /** Box from corner to corner. `skip` leaves out faces: b bottom, t top, f front (-z), a aft (+z), l left, r right. */
  box(x0:number,y0:number,z0:number,x1:number,y1:number,z1:number,col:number,s:Surf=0,skip='b'){const q=(k:string,a:V,b:V,c:V,d:V)=>{if(!skip.includes(k))this.quad(a,b,c,d,col,s)};
    q('t',[x0,y1,z1],[x1,y1,z1],[x1,y1,z0],[x0,y1,z0]);q('b',[x0,y0,z0],[x1,y0,z0],[x1,y0,z1],[x0,y0,z1]);q('f',[x1,y0,z0],[x0,y0,z0],[x0,y1,z0],[x1,y1,z0]);q('a',[x0,y0,z1],[x1,y0,z1],[x1,y1,z1],[x0,y1,z1]);q('l',[x0,y0,z0],[x0,y0,z1],[x0,y1,z1],[x0,y1,z0]);q('r',[x1,y0,z1],[x1,y0,z0],[x1,y1,z0],[x1,y1,z1])}
  /** Box by centre, width, height, depth, standing on y. */
  slab(x:number,y:number,z:number,w:number,h:number,d:number,col:number,s:Surf=0,skip='b'){this.box(x-w/2,y,z-d/2,x+w/2,y+h,z+d/2,col,s,skip)}
  cyl(x:number,z:number,y0:number,y1:number,r0:number,r1:number,seg:number,col:number,s:Surf=0,cap=true,top=0){const sl=(r0-r1)/(y1-y0||1);for(let i=0;i<seg;i++){const a=i/seg*6.28319,b=(i+1)/seg*6.28319,A:V=[Math.cos(a),0,Math.sin(a)],B:V=[Math.cos(b),0,Math.sin(b)],P=(q:V,r:number,y:number):V=>[x+q[0]*r,y,z+q[2]*r],N=(q:V):V=>{const l=Math.hypot(1,sl);return[q[0]/l,sl/l,q[2]/l]},n0=N(A),n1=N(B);
      this.tri(P(B,r0,y0),P(A,r0,y0),P(A,r1,y1),col,s,n1,n0,n0);this.tri(P(B,r0,y0),P(A,r1,y1),P(B,r1,y1),col,s,n1,n0,n1);if(cap&&r1>0)this.tri(P(B,r1,y1),P(A,r1,y1),[x,y1+top,z],col,s)}}
  /** Bar between two points, `k` sided. */
  bar(a:V,b:V,r:number,col:number,s:Surf=0,k=4,r1=r){const d=new T.Vector3(b[0]-a[0],b[1]-a[1],b[2]-a[2]).normalize(),u=new T.Vector3(0,1,0);if(Math.abs(d.y)>.95)u.set(1,0,0);const e=new T.Vector3().crossVectors(d,u).normalize(),f=new T.Vector3().crossVectors(e,d);for(let i=0;i<k;i++){const g=(i+.5)/k*6.28319,h=(i+1.5)/k*6.28319,P=(o:V,t:number,q:number):V=>[o[0]+(e.x*Math.cos(t)+f.x*Math.sin(t))*q,o[1]+(e.y*Math.cos(t)+f.y*Math.sin(t))*q,o[2]+(e.z*Math.cos(t)+f.z*Math.sin(t))*q];this.quad(P(a,g,r),P(a,h,r),P(b,h,r1),P(b,g,r1),col,s)}}
  /** Closed skin through rings of the same length, each going round the same way. */
  loft(rings:V[][],col:number,s:Surf=0,smooth=true){const m=rings[0].length,N=rings.map((r,i)=>r.map((_,k)=>{const a=rings[Math.max(0,i-1)][k],b=rings[Math.min(rings.length-1,i+1)][k],c=r[(k+m-1)%m],d=r[(k+1)%m],x=new T.Vector3(b[0]-a[0],b[1]-a[1],b[2]-a[2]).cross(new T.Vector3(d[0]-c[0],d[1]-c[1],d[2]-c[2])).normalize();return[x.x,x.y,x.z] as V}));
    for(let i=0;i<rings.length-1;i++)for(let k=0;k<m;k++){const l=(k+1)%m,a=rings[i][k],b=rings[i+1][k],c=rings[i+1][l],d=rings[i][l];if(smooth){this.tri(a,b,c,col,s,N[i][k],N[i+1][k],N[i+1][l]);this.tri(a,c,d,col,s,N[i][k],N[i+1][l],N[i][l])}else this.quad(a,b,c,d,col,s)}}
  /** Hull skin: rings from bow to stern, starboard rail first, down and round to the port rail. Smooth along the ship, sharp across. `kinds` gives colour and code per strip, null leaves it out. */
  skin(rings:V[][],kinds:([number,Surf]|null)[]){const m=rings[0].length;for(let k=0;k<m;k++){const q=kinds[k];if(!q)continue;const l=(k+1)%m,F=rings.slice(1).map((b,i)=>{const a=rings[i],u=new T.Vector3(b[l][0]-a[k][0],b[l][1]-a[k][1],b[l][2]-a[k][2]),v=new T.Vector3(a[l][0]-b[k][0],a[l][1]-b[k][1],a[l][2]-b[k][2]);return u.cross(v).normalize()}),N=rings.map((_,i)=>{const x=(F[i-1]??F[i]).clone().add(F[i]??F[i-1]).normalize();return[x.x,x.y,x.z] as V});
    for(let i=0;i<rings.length-1;i++){const a=rings[i][k],b=rings[i+1][k],c=rings[i+1][l],d=rings[i][l];this.tri(a,b,c,...q,N[i],N[i+1],N[i+1]);this.tri(a,c,d,...q,N[i],N[i+1],N[i])}}}
  /** Hand rail from a to b, `h` high, seen from both sides. Blue carries the height for the shader. */
  rail(a:V,b:V,h=1.05,grey=0xb2){const lo=grey<<16|grey<<8,hi=lo|255,A:V=[a[0],a[1]+h,a[2]],B:V=[b[0],b[1]+h,b[2]],q=(p:V,r:V,s:V,t:V,c:number[])=>{this.tri(p,r,s,0,Surf.Rail);this.tri(p,s,t,0,Surf.Rail);const o=this.c.length-24;[c[0],c[1],c[2],c[0],c[2],c[3]].forEach((v,k)=>{this.c[o+k*4]=v>>16&255;this.c[o+k*4+1]=v>>8&255;this.c[o+k*4+2]=v&255})};q(a,b,B,A,[lo,lo,hi,hi]);q(A,B,b,a,[hi,hi,lo,lo])}
  /** Flat-sided beam between two points of a plane x = constant or nearly: `w` across in x, `h` deep in that plane. */
  beam(a:V,b:V,w:number,h:number,col:number,s:Surf=0,w1=w,h1=h,caps=true){const dy=b[1]-a[1],dz=b[2]-a[2],l=Math.hypot(dy,dz)||1,ny=dz/l,nz=-dy/l,P=(o:V,i:number,j:number,W:number,Q:number):V=>[o[0]+i*W/2,o[1]+j*ny*Q/2,o[2]+j*nz*Q/2],mid:V=[(a[0]+b[0])/2,(a[1]+b[1])/2,(a[2]+b[2])/2];
    const out=(q:V[])=>{const[A,B,C]=q,ux=B[0]-A[0],uy=B[1]-A[1],uz=B[2]-A[2],vx=C[0]-A[0],vy=C[1]-A[1],vz=C[2]-A[2],c=[(A[0]+C[0])/2-mid[0],(A[1]+C[1])/2-mid[1],(A[2]+C[2])/2-mid[2]];if((uy*vz-uz*vy)*c[0]+(uz*vx-ux*vz)*c[1]+(ux*vy-uy*vx)*c[2]<0)q.reverse();this.quad(q[0],q[1],q[2],q[3],col,s)};
    const E=[[-1,-1],[1,-1],[1,1],[-1,1]];for(let k=0;k<4;k++){const[i,j]=E[k],[m,n]=E[(k+1)%4];out([P(a,i,j,w,h),P(a,m,n,w,h),P(b,m,n,w1,h1),P(b,i,j,w1,h1)])}if(caps){out(E.map(([i,j])=>P(a,i,j,w,h)));out(E.map(([i,j])=>P(b,i,j,w1,h1)))}}
  /** One 40 ft container standing on y, long side along z. Its corners carry their place on the box, for the shader. */
  container(x:number,y:number,z:number,l=12.2){const o=this.c.length;this.slab(x,y,z,2.44,2.6,l,0,Surf.Loose,'');for(let i=o,k=this.p.length-(this.c.length-o)/4*3;i<this.c.length;i+=4,k+=3){this.c[i]=this.p[k]>x?255:0;this.c[i+1]=this.p[k+1]>y+1.3?255:0;this.c[i+2]=this.p[k+2]>z?255:0}}
  get tris(){return this.p.length/9}
}
export const lerp=(a:number,b:number,t:number)=>a+(b-a)*t;
export const hexOf=(h:number)=>{C.set(h);return C};
