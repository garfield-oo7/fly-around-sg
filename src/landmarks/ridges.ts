import * as T from 'three';
import {Site,panel,veil,lin,cl,type Ctx,type Mat,type Model,type Pane,type Pt,type V3} from './util';
/* The Southern Ridges between HortPark and Telok Blangah Hill: Alexandra Arch and the Forest Walk (LOOK Architects, 2008). Lines are OpenStreetMap's.
   The arch's lean, blades and height were worked out from three photos of 2010 and 2025 taken from different sides, which agree to within 2 pixels.
   The walk's parts come from the architects' drawing. Its heights are the smoothest climb that stays 2 to 13 m clear of our ground. */
const lerp=(a:V3,b:V3,t:number):V3=>[lin(a[0],b[0],t),lin(a[1],b[1],t),lin(a[2],b[2],t)],dist=(a:Pt,b:Pt)=>Math.hypot(b[0]-a[0],b[1]-a[1]),up=(a:V3,h:number):V3=>[a[0],a[1]+h,a[2]];
/** Flat pieces of one colour, gathered before they become one shape: thousands of thin wires would be slow to make one by one. */
class Flats{private p:number[]=[];private u:number[]=[];constructor(private pane?:Pane){}
  /** Along a to b is u, a to d is v, both in metres from the numbers given. */
  sheet(a:V3,b:V3,c:V3,d:V3,u:number,v:number){const w=Math.hypot(b[0]-a[0],b[2]-a[2]),h=Math.hypot(d[0]-a[0],d[2]-a[2]);this.quad(a,b,c,d);this.u.push(u,v,u+w,v,u+w,v+h,u,v,u+w,v+h,u,v+h)}
  /** Round tube from a to b. */
  pipe(a:V3,b:V3,r:number,n=7){const d=[0,1,2].map(k=>b[k]-a[k]),h=Math.hypot(d[0],d[2]),l=Math.hypot(h,d[1])||1,x=h>1e-3?[-d[2]/h,0,d[0]/h]:[1,0,0],y=h>1e-3?[-d[0]*d[1]/h/l,h/l,-d[2]*d[1]/h/l]:[0,0,1],P=(p:V3,i:number):V3=>{const c=Math.cos(i*2*Math.PI/n)*r,s=Math.sin(i*2*Math.PI/n)*r;return[p[0]+x[0]*c+y[0]*s,p[1]+x[1]*c+y[1]*s,p[2]+x[2]*c+y[2]*s]};for(let i=0;i<n;i++)this.quad(P(a,i+1),P(a,i),P(b,i),P(b,i+1))}
  quad(a:V3,b:V3,c:V3,d:V3){this.p.push(...a,...b,...c,...a,...c,...d)}
  tri(a:V3,b:V3,c:V3){this.p.push(...a,...b,...c)}
  /** A bar whose ends are the four-cornered faces a and b. Its sides face outwards; the ends stay open. */
  hull(a:V3[],b:V3[]){const m=[0,1,2].map(k=>(a[0][k]+a[2][k]+b[0][k]+b[2][k])/4);for(let i=0;i<4;i++){const j=(i+1)%4,q=[a[i],a[j],b[j],b[i]],u=[0,1,2].map(k=>q[1][k]-q[0][k]),v=[0,1,2].map(k=>q[3][k]-q[0][k]),n=[u[1]*v[2]-u[2]*v[1],u[2]*v[0]-u[0]*v[2],u[0]*v[1]-u[1]*v[0]],o=[0,1,2].reduce((s,k)=>s+n[k]*((q[0][k]+q[2][k])/2-m[k]),0);o<0?this.quad(q[3],q[2],q[1],q[0]):this.quad(q[0],q[1],q[2],q[3])}}
  /** Square rod from a to b. */
  rod(a:V3,b:V3,w:number,h=w){const d=dist([a[0],a[2]],[b[0],b[2]]),x=d>1e-3?-(b[2]-a[2])/d*w/2:w/2,z=d>1e-3?(b[0]-a[0])/d*w/2:0,f=d>1e-3?0:h/2,e=d>1e-3?h/2:0,s=(p:V3):V3[]=>[[p[0]+x,p[1]-e,p[2]+z-f],[p[0]+x,p[1]+e,p[2]+z+f],[p[0]-x,p[1]+e,p[2]-z+f],[p[0]-x,p[1]-e,p[2]-z-f]];this.hull(s(a),s(b))}
  put(M:Model,m:Mat,col:number,pane?:Pane){if(!this.p.length)return;const g=new T.BufferGeometry(),n=this.p.length/3;g.setAttribute('position',new T.Float32BufferAttribute(this.p,3));g.setAttribute('uv',new T.BufferAttribute(this.u.length===n*2?new Float32Array(this.u):new Float32Array(n*2).fill(.5),2));M.add(g,m,col,{pane:pane??this.pane});this.p=[];this.u=[]}}
type Node=[number,number,number];
/** A line moved sideways by `o`, positive to the right, its corners drawn out to a point as the walk's are. */
const beside=(l:Node[],o:number):V3[]=>l.map((p,i)=>{const n=(a:Node,b:Node):Pt=>{const d=Math.hypot(b[0]-a[0],b[1]-a[1])||1;return[-(b[1]-a[1])/d,(b[0]-a[0])/d]},a=n(l[Math.max(0,i-1)],l[i||1]),b=i<l.length-1?n(l[i],l[i+1]):a,u=i?a:b,k=o/Math.max(.14,1+u[0]*b[0]+u[1]*b[1]);return[p[0]+(u[0]+b[0])*k,p[2],p[1]+(u[1]+b[1])*k]});
interface WalkSpec{half?:number;/** Rails and wires stay out of these circles: x, z, radius. */gates?:[number,number,number][];steps?:boolean;/** Metres between pairs of legs, 0 for none. */legs?:number;/** Legs stand outside these circles, where a path passes below: x, z, radius. */clear?:[number,number,number][];white?:boolean;cut?:number;/** Length each piece may have before the next begins. */piece?:number}
const ZINC=0xa9b2b1,FRAME=0x59655f,LEG=0x7c8886,GRATE=0x50575a;
/** A walk of straight steel frames on paired legs. Each stretch of about 100 m is its own piece, so only what is near shows its wires. */
export function walkway(c:Ctx,l:Node[],o:WalkSpec={}){const half=o.half??1,gates=o.gates??[],W=half,R=beside(l,W),L=beside(l,-W),Ri=beside(l,W-.13),Li=beside(l,-W+.13),Rr=beside(l,W+.04),Lr=beside(l,-W-.04),Rh=beside(l,W-.06),Lh=beside(l,-W+.06),depth=o.white?.42:.25,col=o.white?0xd9dddc:FRAME;
  for(let i0=0;i0<l.length-1;){let i1=i0,len=0;while(i1<l.length-1&&(i1===i0||len+dist(l[i1] as unknown as Pt,l[i1+1] as unknown as Pt)<=(o.piece??100)))len+=Math.hypot(l[i1+1][0]-l[i1][0],l[i1+1][1]-l[i1][1]),i1++;
    const mid=l.slice(i0,i1+1),X=(Math.min(...mid.map(p=>p[0]))+Math.max(...mid.map(p=>p[0])))/2,Z=(Math.min(...mid.map(p=>p[1]))+Math.max(...mid.map(p=>p[1])))/2,s=new Site(c,X,Z,0,o.cut??150,0),q=(v:V3):V3=>[v[0]-X,v[1],v[2]-Z];
    const floor=new Flats,slats=new Flats([.045,40,0,0]),plain=new Flats,under=new Flats,beam=new Flats,rail=new Flats,far=new Flats,wire=new Flats,post=new Flats,frame=new Flats,line=new Flats,leg=new Flats,foot=new Flats,lamp=new Flats;
    for(let i=i0;i<i1;i++){const a=q(L[i]),b=q(L[i+1]),d=q(R[i]),e=q(R[i+1]),D=Math.hypot(l[i+1][0]-l[i][0],l[i+1][1]-l[i][1]),t:Pt=[(l[i+1][0]-l[i][0])/D,(l[i+1][1]-l[i][1])/D],n:Pt=[-t[1],t[0]],at=(v:number,x:number,y=0):V3=>{const u=v/D;return[lin(l[i][0],l[i+1][0],u)-X+n[0]*x,lin(l[i][2],l[i+1][2],u)+y,lin(l[i][1],l[i+1][1],u)-Z+n[1]*x]};
      c.world.addSurface([[L[i][0],L[i][2]],[L[i+1][0],L[i+1][2]],[R[i+1][0],R[i+1][2]],[R[i][0],R[i][2]]],(x,z)=>lin(l[i][2],l[i+1][2],cl(((x-l[i][0])*t[0]+(z-l[i][1])*t[1])/D)));
      if(o.steps&&l[i][2]!==l[i+1][2]){const m=Math.max(1,Math.round(Math.abs(l[i+1][2]-l[i][2])/.17));for(let k=0;k<m;k++){const g=D*k/m,h=D*(k+1)/m,y=Math.max(l[i][2],l[i+1][2])===l[i+1][2]?lin(l[i][2],l[i+1][2],(k+1)/m):lin(l[i][2],l[i+1][2],k/m),A=at(g,-W+.05),B=at(h,-W+.05),C=at(h,W-.05),E=at(g,W-.05);for(const v of[A,B,C,E])v[1]=y;floor.quad(A,E,C,B);under.quad(up(A,-.05),up(B,-.05),up(C,-.05),up(E,-.05))}}
      else if(o.white||o.steps){floor.quad(a,d,e,b);under.quad(up(a,-.06),up(b,-.06),up(e,-.06),up(d,-.06))}
      /* Open steel grating: near by, narrow slats with gaps that show the ground below and the sky above. */
      else{plain.quad(a,d,e,b);const m=Math.max(1,Math.round(D/.17)),w=.015/(D/m);for(let k=0;k<m;k++)slats.sheet(lerp(a,b,(k+w)/m),lerp(a,b,(k+1-w)/m),lerp(d,e,(k+1-w)/m),lerp(d,e,(k+w)/m),0,0)}
      const u0=q(Li[i]),u1=q(Li[i+1]),v0=q(Ri[i]),v1=q(Ri[i+1]),lift=.03;beam.hull([up(a,lift),up(u0,lift),up(u0,-depth),up(a,-depth)],[up(b,lift),up(u1,lift),up(u1,-depth),up(b,-depth)]);beam.hull([up(d,lift),up(v0,lift),up(v0,-depth),up(d,-depth)],[up(e,lift),up(v1,lift),up(v1,-depth),up(e,-depth)]);
      // Joints between the triangular grating panels, and the frame that shows from below.
      const m=Math.max(1,Math.round(D/2));if(!o.steps&&!o.white)for(let k=0;k<m;k++){const g=k*D/m,h=(k+1)*D/m,f=k%2?1:-1,w=W-.13,J=(p:V3,r:V3)=>{const x=(r[2]-p[2]),z=-(r[0]-p[0]),j=.016/Math.hypot(x,z);line.quad([p[0]-x*j,p[1]+.012,p[2]-z*j],[p[0]+x*j,p[1]+.012,p[2]+z*j],[r[0]+x*j,r[1]+.012,r[2]+z*j],[r[0]-x*j,r[1]+.012,r[2]-z*j])};
        if(k)J(at(g,-w),at(g,w));J(at(g,-w*f),at((g+h)/2,w*f));J(at((g+h)/2,w*f),at(h,-w*f));frame.rod(at(g,-w,-.14),at(g,w,-.14),.09,.16);frame.rod(at(g,-w*f,-.12),at((g+h)/2,w*f,-.12),.06,.1);frame.rod(at((g+h)/2,w*f,-.12),at(h,-w*f,-.12),.06,.1)}
      // Rails on both sides, left open where another way joins.
      for(const[S,H,O]of[[Lr,Lh,-1],[Rr,Rh,1]] as [V3[],V3[],number][]){const p0=S[i],p1=S[i+1],len=Math.hypot(p1[0]-p0[0],p1[2]-p0[2]);if(len<.05)continue;let open:[number,number][]=[[0,1]];
        for(const[x,z,r]of gates){const ux=(p1[0]-p0[0])/len,uz=(p1[2]-p0[2])/len,k=(x-p0[0])*ux+(z-p0[2])*uz,off=Math.abs((x-p0[0])*uz-(z-p0[2])*ux);if(off>=r)continue;const w=Math.sqrt(r*r-off*off),g0=(k-w)/len,g1=(k+w)/len;open=open.flatMap(([u,v])=>g1<=u||g0>=v?[[u,v]]:[[u,g0],[g1,v]].filter(([a,b])=>b-a>.02) as [number,number][])}
        for(const[u,v]of open){const A=q(lerp(p0,p1,u)),B=q(lerp(p0,p1,v)),I=q(lerp(H[i],H[i+1],u)),K=q(lerp(H[i],H[i+1],v)),j=len*(v-u);rail.pipe(up(A,1.16),up(B,1.16),.043);post.pipe(up(I,.84),up(K,.84),.027);for(const h of[.12,.2,.98,1.06])wire.quad(up(A,h-.007),up(B,h-.007),up(B,h+.007),up(A,h+.007));for(const[h,w]of[[.24,.08],[.72,.1],[1.16,.045]])far.quad(up(A,h-w),up(B,h-w),up(B,h+w),up(A,h+w));
          for(let k=0,m=Math.max(1,Math.ceil(Math.abs(p1[1]-p0[1])*(v-u)/.3));k<m;k++){const a=lerp(p0,p1,lin(u,v,k/m)),b=lerp(p0,p1,lin(u,v,(k+1)/m));c.world.addWall([a[0],a[2]],[b[0],b[2]],Math.min(a[1],b[1])-.2,Math.max(a[1],b[1])+1.2,false)}
          const np=Math.max(1,Math.round(j/1.8));for(let k=0;k<=np;k++){const p=lerp(A,B,k/np);post.rod(up(p,-.2),up(p,1.13),.05,.05);if(O<0&&k%2===1){const b=lerp(I,K,k/np);lamp.rod(up(b,.13),up(b,.18),.04,.04)}}
          const nw=Math.round(j/.125);for(let k=1;k<nw;k++){const p=lerp(A,B,k/nw),x=t[0]*.006,z=t[1]*.006;wire.quad([p[0]-x,p[1]+.1,p[2]-z],[p[0]+x,p[1]+.1,p[2]+z],[p[0]+x,p[1]+1.06,p[2]+z],[p[0]-x,p[1]+1.06,p[2]-z])}}}
      // Legs in pairs down to concrete footings, tied half-way, with thin crossed rods.
      const gap=o.legs??7;if(gap){const m=Math.max(1,Math.round(D/gap));for(let k=0;k<m;k++){let v=D*(k+.5)/m;
        for(const [x,z,r] of o.clear??[]){
          const h=(x-l[i][0])*t[0]+(z-l[i][1])*t[1],f=(x-l[i][0])*n[0]+(z-l[i][1])*n[1],w=Math.sqrt(Math.max(0,r*r-f*f));
          if(Math.abs(v-h)<w)v=v<h?h-w:h+w
        }
        if(v<0||v>D)continue;
        const ft=[-1,1].map(e=>{const p=at(v,e*(W-.13));return{p,g:c.ground(p[0]+X,p[2]+Z)}});if(Math.min(...ft.map(f=>f.p[1]-f.g))<1)continue;const f0=ft.map(f=>[f.p[0],f.g-.2,f.p[2]] as V3),y=ft[0].p[1]-depth;
        ft.forEach((f,j)=>{s.near.bar(f0[j],[f.p[0],y+.05,f.p[2]],.115,'metal',LEG,7);leg.rod(f0[j],[f.p[0],y+.05,f.p[2]],.18);foot.rod([f.p[0],f.g-.3,f.p[2]],[f.p[0],f.g+.28,f.p[2]],.42,.42);c.world.addPost(f.p[0]+X,f.p[2]+Z,.14,f.g-1,f.p[1]-.5)});beam.rod([ft[0].p[0],y+.06,ft[0].p[2]],[ft[1].p[0],y+.06,ft[1].p[2]],.1,.16);
        const H=y-Math.max(ft[0].g,ft[1].g);if(H>3.6){const mid=y-H*.42,P=(j:number,h:number):V3=>[ft[j].p[0],h,ft[j].p[2]];post.rod(P(0,mid),P(1,mid),.13,.24);for(const[a,b]of[[y-.2,mid],[mid,y-H+.4]]){frame.rod(P(0,a),P(1,b),.022);frame.rod(P(1,a),P(0,b),.022)}}}}}
    floor.put(s.all,panel,o.white?0x9a9c98:GRATE);slats.put(s.near,panel,GRATE);plain.put(s.far,panel,GRATE);under.put(s.all,panel,o.white?0xc9cecd:0xa7b3b2);beam.put(s.all,'metal',col);rail.put(s.near,'metal',ZINC);far.put(s.far,panel,0x99a3a2);leg.put(s.far,'metal',LEG);wire.put(s.near,panel,0xb4bcbb);post.put(s.near,'metal',ZINC);frame.put(s.near,'metal',FRAME);line.put(s.near,panel,0x8d9492);foot.put(s.near,panel,0xb2b0a6);lamp.put(s.near,'emissive',0xc9c8c0);
    // Along a walk seen end on, only the pieces nearby need their wires.
    s.done();i0=i1}}
const WALK:Node[]=[[-5886.9,553.8,30.7],[-5878,562.6,30.6],[-5852.5,549,30.4],[-5845,558.2,30.4],[-5811.7,553.2,32.4],[-5806.2,543.4,33.1],[-5798,539.6,33.7],[-5786,537.2,34.5],[-5763.3,534,36],[-5738.6,529.5,37.6],[-5724.1,526.1,38.5],[-5710.9,526.6,39.4],[-5693.8,546.9,41],[-5678.3,564.9,41.7],
  [-5644.2,584.6,42.8],[-5619,590.1,43],[-5594.4,595.5,43.2],[-5563.9,595.6,44.8],[-5551.6,595.7,45.6],[-5520.6,598.1,48.5],[-5516,609.1,49],[-5500,612.6,49.5],[-5492.2,631.4,50.2],[-5467,635.3,50.9],[-5443.4,638.9,51.6],[-5427,639.9,52.1],[-5406.9,640.7,52.7],[-5389.2,642.4,53.4],[-5370.7,645.7,53.9],[-5368.5,655.1,53],[-5361.6,656.6,52.4],[-5359.7,672,51],[-5357.7,687.7,49.7],[-5346.8,692.7,49.4],[-5345.4,700.5,49.3],[-5340.37,704.84,49.23]];
/** Where the west and middle pieces meet. A piece ends square to its last leg, so ending at a bend leaves a wedge open: this is 6 m before one. */
const SEAM=lerp(WALK[14],WALK[13],6/Math.hypot(WALK[13][0]-WALK[14][0],WALK[13][1]-WALK[14][1]));
/** High enough at the start for the path under it (w1229453280), and split where the legs miss that path. */
const HILL:Node[]=[[-5340.37,704.84,49.23],[-5338.1,706.8,49.2],[-5331.97,708.65,49.5],[-5329.8,709.3,49.6],[-5305.6,712.1,51.2],[-5294.8,709.9,52.4],[-5285.3,711.1,53.5],[-5268.1,703,55.9],[-5253.9,708.2,57.5],[-5239.6,713.4,59.3],[-5222.8,698.5,62.2],[-5208.7,687.9,65.2],[-5200.1,690.3,66.77],[-5201.2,708,67.2],[-5202.3,725.8,67.7],[-5188,735.5,68.3],[-5174,745.1,68.9],[-5168.3,740.8,69.2],[-5174.5,733.8,69.6],[-5193.6,722.2,70.6],[-5192,705,71.4],[-5190.6,688.4,72.8],[-5183.1,686.4,73.8],[-5173.6,706.6,74.6],[-5164.2,726.7,75.3],[-5158.1,726.7,75.5],[-5154.5,722.2,75.8],[-5167.4,699.1,77.2],[-5180.6,667.9,78.7],[-5175.4,659.7,79.1],[-5172.2,657.3,78.6]];
/** Where the Earth Trail (w307096062, w307096063) passes below, and how far off the legs have to stand to leave its 2.5 m free. */
const TRAIL:[number,number,number][]=[[-5841.53,557.68,2.3],[-5768.23,534.7,3.9],[-5715.01,526.44,2.1],[-5585.78,618.55,2.2]];
/** The round ramp up from Alexandra Road to where the arch and the walk meet. */
const LOOP:Pt[]=[[-5904.07,569.83],[-5892.8,573.7],[-5890.9,571.6],[-5899.2,542.6],[-5899.2,538],[-5898.3,534.7],[-5896.6,531.9],[-5894.4,530],[-5891.5,528.4],[-5889.1,527.9],[-5886.6,527.8],[-5883.6,528.1],[-5880.5,529.5],[-5878.4,531.6],[-5876.5,533.8],[-5875.2,537.3],[-5874.8,540],[-5874.8,543.3],[-5875.4,546.5],[-5877,548.6],[-5879.2,551.1],[-5881.2,552.1],[-5883.5,553.2],[-5886.9,553.8]];
/** Heights along a line, even from one end to the other. */
const climb=(l:Pt[],y0:number,y1:number):Node[]=>{const d=[0];for(let i=1;i<l.length;i++)d.push(d[i-1]+dist(l[i-1],l[i]));return l.map((p,i)=>[p[0],p[1],lin(y0,y1,d[i]/d[l.length-1])])};
/** Closes an open side of a deck between a and b, both on the model's own ground plan, as the rails along a walk do. */
function railing(c:Ctx,s:Site,a:Pt,b:Pt,y:number){
  const n=Math.ceil(dist(a,b)/1.8),at=(u:number,h:number):V3=>[lin(a[0],b[0],u),y+h,lin(a[1],b[1],u)];
  for(let j=0;j<=n;j++)s.all.beam(at(j/n,-.12),at(j/n,1.16),.05,.05,'metal',ZINC);
  for(const h of [.12,.84,1.16])s.all.bar(at(0,h),at(1,h),h===1.16?.043:.025,'metal',ZINC,6);
  s.all.quad(at(0,.12),at(0,1.16),at(1,1.16),at(1,.12),veil,0xb4bcbb);
  c.world.addWall(s.out(a),s.out(b),y-.5,y+1.2,false)
}
export function walkWest(c:Ctx){
  // Three arms used to end at one point. Cut them back to a common
  // landing, then close the exposed sides between the ends of the rails.
  const [x,z,y]=WALK[0],s=new Site(c,x,z,0,150,0),rim:Pt[]=[];
  const arm=(a:number,b:number,w:number):Node=>{
    const d=Math.hypot(a-x,b-z),u=(a-x)/d,v=(b-z)/d;
    // At 2.4 m the two eastern arms have cleared each other (55 degree fork).
    const i=2.4*u,j=2.4*v;
    rim.push([i+w*v,j-w*u],[i-w*v,j+w*u]);
    return [x+i,z+j,y]
  };
  // Clockwise from the Arch, followed by the loop and the Forest Walk.
  const west:Node=[-5909,552.7,y],last=LOOP[LOOP.length-2];
  walkway(c,[west,arm(west[0],west[1],1.3)],{half:1.3});
  const loop=climb(LOOP,c.ground(...LOOP[0])+.05,y);
  loop[loop.length-1]=arm(...last,1.15);
  walkway(c,loop,{half:1.15});
  walkway(c,[arm(WALK[1][0],WALK[1][1],1),...WALK.slice(1,14),SEAM],{clear:TRAIL});
  s.all.prism(rim,y-.25,y,panel,GRATE,[.17,1.2,.08,0]);
  s.floor(rim,y);
  for(let i=1;i<rim.length;i+=2)railing(c,s,rim[i],rim[(i+1)%rim.length],y);
  s.done()
}
/** The spur over the Earth Trail to a lookout (w166554007, a viewpoint at its end), and the stair between the two.
 * OpenStreetMap has the stair as one bent line of 6 m (w499246087). NParks' track data has its real plan: two flights of 3.8 m side by side,
 * a landing at their south end and a link back to the spur. No source gives a height. Two flights that long rise about 4.4 m. */
function lookout(c:Ctx){
  const node:Pt=[-5584.51,621.96],end:Pt=[-5578.74,637.8],L=dist(node,end),u:Pt=[(end[0]-node[0])/L,(end[1]-node[1])/L];
  // From the middle of the link's mouth: k along the spur to the lookout, o to its east side.
  const at=(k:number,o:number):Pt=>[-5582.92+u[0]*k+u[1]*o,626.32+u[1]*k-u[0]*o],on=(k:number,o:number,y:number):Node=>[...at(k,o),y];
  const foot=c.ground(...at(1.7,2.15))+.05,turn=foot+2.2,y=foot+4.4;
  walkway(c,[[-5594.4,595.5,43.2],...climb([[-5593.53,597.84],node,at(-1.1,0)],43.2,y),[...end,y]],{gates:[[-5594.4,595.5,1.4],[...at(0,.94),.7]],half:.9,clear:TRAIL});
  walkway(c,[on(1.7,2.15,foot),on(5.55,2.15,turn),on(6.25,2.15,turn),on(6.25,3.65,turn),on(5.55,3.65,turn),on(1.7,3.65,y),on(0,3.65,y),on(0,0,y)],
    // One pair of legs carries the landing. The link has none, as the way to the foot runs below it.
    {gates:[[...at(0,0),1.18]],steps:true,half:.65,clear:[[...at(5.9,2.15),.4],[...at(5.9,3.65),.4],[...at(0,1.83),1.9]]});
  const s=new Site(c,end[0],end[1],0,150,0),side=(o:number):Pt=>[u[1]*o,-u[0]*o];
  railing(c,s,side(-.94),side(.94),y);
  s.done()
}
export function walkMid(c:Ctx){const N:Pt=[-5598.3,585.5],E:Pt=[-5526.3,578.1];
  walkway(c,[SEAM,...WALK.slice(14)],{gates:[[-5594.8,594.4,1.1],[-5594,596.6,1.1],[-5520.9,597,1.3]]});
  walkway(c,[[-5594.4,595.5,43.2],[N[0],N[1],c.ground(...N)+.05]],{gates:[[-5594.4,595.5,1.4]],legs:0});walkway(c,[[-5520.6,598.1,48.5],[E[0],E[1],Math.max(48.5,c.ground(...E)+.05)]],{gates:[[-5520.6,598.1,1.5]]});
  lookout(c)}
export function walkEast(c:Ctx){
  // Down to the Earth Trail, which passes back under the walk.
  walkway(c,[HILL[1],[-5336.6,703,48.4],[-5332.5,704.5,c.ground(-5332.5,704.5)+.05]],{gates:[[-5338.1,706.8,1.15],[-5332.5,704.5,1.5]],half:.9});
  walkway(c,HILL,{gates:[[-5337.7,705.9,1.05],[-5200.1,689.4,1.6],[-5174.4,732.8,1],[-5165.2,726.6,1],[-5172.2,657.3,1.2]]});
  walkway(c,climb([[-5174.5,733.8],[-5173.1,725.8],[-5164.2,726.7]],69.6,75.3),{gates:[[-5174.5,733.8,1.3],[-5164.2,726.7,1.4]],steps:true,half:.8})}
// Alexandra Arch. The deck bows away from the arch in plan. `s` runs along it from the HortPark end, `o` to the arch's side, north-east.
const mid=(s:number):Pt=>[1.57658e-3*s*s+.7774175*s-5975.4115,-3.454918e-3*s*s+.6834747*s+520.8894],side=(s:number):Pt=>{const x=3.15317e-3*s+.7774175,z=-6.909836e-3*s+.6834747,d=Math.hypot(x,z);return[z/d,-x/d]},DECK=(s:number)=>31.5+.35*Math.sin(Math.PI*cl((s+5)/80))-.8*cl((s-20)/54);
const NORTH=(s:number)=>s<3?lin(2.4,3.9,cl((s+5)/5)):lin(3.9,2.3,cl((s-3)/13)),SOUTH=(s:number)=>s<3?lin(2,3.4,cl((s+5)/5)):lin(3.4,2.2,cl((s-3)/11));
/** The tube: along the deck, out from its edge, up from the deck. */
const TUBE:V3[]=[[9.6,1.5,-2.9],[13,2.1,-.6],[17,2.7,1.5],[20,3.2,2.9],[24.2,5.2,4.7],[29,6.9,6.2],[35,8.1,7.5],[41.7,8.8,8.4],[46.5,8.9,8.6],[51,8.4,8.1],[55,7.5,7.1],[58.6,6.1,5.6],[61.6,4.6,4.1],[64,2.9,2.4],[65.3,1.4,.4],[65.8,.4,-1.6],[66,-.1,-2.6]];
export function arch(c:Ctx){const s=new Site(c,-5942,543,0,230,0),{all:A,near:N,far:F}=s,W=0xdfe3e2,SKIN=0xccd6dc,SHADE=0xc3cdd2,at=(k:number,o:number,h:number):V3=>{const p=mid(k),n=side(k);return[p[0]+n[0]*o-s.x,DECK(k)+h,p[1]+n[1]*o-s.z]},world=(v:V3):Pt=>[v[0]+s.x,v[2]+s.z],K0=-5,K1=74.4,K=(u:number)=>lin(K0,K1,u),L=K1-K0,skin=(n:number,f:(k:number,v:number)=>V3,m:Mat,col:number,pane?:Pane,w=4)=>A.surf(n,1,(u,v)=>f(K(u),v),m,col,{pane,uv:(u,v)=>[u*L,v*w]});
  // Paved deck, and the folded white plates below it, with their joints.
  const JOINT:Pane=[3.1,9,.06,0],keel=(k:number)=>-(SOUTH(k)-1.1),deep=(k:number)=>1.45*Math.min(1,.8+(k+5)/40),low=(k:number)=>-.95*Math.min(1,.8+(k+5)/40);
  skin(40,(k,v)=>at(k,lin(NORTH(k),-SOUTH(k),v),0),panel,0x85847e,[1.2,1.2,0,0]);
  skin(40,(k,v)=>at(k,NORTH(k)-.2*v,.05-.55*v),panel,W,JOINT,.6);skin(40,(k,v)=>at(k,lin(NORTH(k)-.2,keel(k),v),lin(-.5,-deep(k),v)),panel,SHADE,JOINT);skin(40,(k,v)=>at(k,lin(keel(k),-SOUTH(k)+.12,v),lin(-deep(k),low(k),v)),panel,SHADE,JOINT,1);skin(40,(k,v)=>at(k,lin(-SOUTH(k)+.12,-SOUTH(k)-.06,v),lin(low(k),.05,v)),panel,SKIN,JOINT,1);
  for(const k of[K0,K1])A.quad(at(k,NORTH(k),.05),at(k,-SOUTH(k),.05),at(k,keel(k),-deep(k)),at(k,NORTH(k)-.2,-.5),panel,W);
  // By HortPark the plate folds up over the deck into a wing, with upright fins along its edge.
  const wing=(k:number)=>lin(2.3,.25,cl((k+2)/22)),lean=(k:number)=>.35*wing(k);for(let i=0;i<8;i++){const a=lin(K0,20,i/8),b=lin(K0,20,(i+1)/8);A.quad(at(a,NORTH(a)-.2,-.5),at(b,NORTH(b)-.2,-.5),at(b,NORTH(b)+lean(b),wing(b)),at(a,NORTH(a)+lean(a),wing(a)),panel,W,JOINT)}
  A.quad(at(K0,NORTH(K0)-.2,-.5),at(K0,-SOUTH(K0)+.12,-.5),at(K0-.6,-SOUTH(K0)-.2,1.25),at(K0,NORTH(K0)+lean(K0),wing(K0)),panel,W);for(const k of[17.2,14,10.8,7.6])A.tri(at(k,NORTH(k)+.1,-.1),at(k+.1,NORTH(k)+lean(k)+.55,wing(k)+.45),at(k,NORTH(k)-.65,wing(k)+.4),panel,W);
  // The arch: one steel tube, leaning out, from a cone on a slanting leg by HortPark to a tapered one across the road.
  const tube=TUBE.map(([k,o,h])=>at(k,NORTH(k)+o,h));A.tube(tube,.5,'plaster',W,10,56);
  const g=(k:number,o:number)=>{const p=world(at(k,o,0));return c.ground(p[0],p[1])},a0=tube[0],hip=at(6.6,NORTH(6.6)+.4,-4.9),toe=at(3.4,2.6,0);toe[1]=g(3.4,2.6)-.8;A.bar(lerp(tube[1],a0,.45),a0,.62,'plaster',W,14,.95);A.bar(a0,hip,1.05,'plaster',W,14,1.35);A.bar(hip,toe,1.35,'concrete',0xcbccc6,14,1.05);{const v=at(7.4,1.4,-1.1);A.bar(lerp(a0,hip,.75),v,.75,'concrete',0xcbccc6,8,.55)}
  const e0=tube[tube.length-1],knee=at(69.4,-.2,0);knee[1]=g(69.4,-.2)-.8;A.bar(up(e0,.3),up(e0,-.5),.62,'plaster',W,12,.95);A.bar(up(e0,-.4),knee,1.1,'concrete',0xc9cac4,12,1.35);for(const v of[-1,1])A.beam([e0[0],e0[1]-1.3,e0[2]],at(66.6+v*1.4,-.2,-.9),.5,.7,'concrete',0xc9cac4);
  const foot=(v:V3,r:number)=>{const p=world(v);c.world.addPost(p[0],p[1],r,v[1]-2,v[1]+6)};foot(toe,1.4);foot(knee,1.4);
  // Columns under the wing.
  for(const[k,o]of[[-1.5,2],[1.5,-2]]){const p=at(k,o,0),y=g(k,o);A.bar([p[0],y-.4,p[2]],[p[0],p[1]-.6,p[2]],.24,'plaster',0xd2d6d4,10);foot([p[0],y,p[2]],.3)}
  // Fifteen flat white blades, square to the deck, and the thin tie that runs through them.
  const tie:V3[]=[];for(let i=0;i<15;i++){const k=20+i*3.115,j=TUBE.findIndex(q=>q[0]>=k),q0=TUBE[Math.max(0,j-1)],q1=TUBE[j],f=(k-q0[0])/(q1[0]-q0[0]),o=lin(q0[1],q1[1],f),h=lin(q0[2],q1[2],f),n=NORTH(k),b=at(k,n+.06,-.12),t=at(k,n+o,h);A.beam(b,t,.09,.62,'plaster',0xeceeec);A.tri(at(k,n+.55,.35),at(k,n-.2,-.52),at(k,n-.75,.02),panel,0xe4e7e5);if(h>3)tie.push(lerp(b,t,.44))}
  for(let i=1;i<tie.length;i++)N.bar(tie[i-1],tie[i],.022,'metal',0x9ea6a5,4);
  // Parapets of perforated steel with a white band. The deck stays open to the ramp, the stair and the Forest Walk.
  const wire=new Flats,post=new Flats,top=new Flats,edge=new Flats,band=new Flats,far=new Flats,wall=(a:V3,b:V3)=>c.world.addWall(world(a),world(b),Math.min(a[1],b[1])-.6,Math.max(a[1],b[1])+1.3,false);
  const parapet=(f:(u:number)=>V3,len:number)=>{const n=Math.max(1,Math.round(len/3.1));for(let i=0;i<n;i++){const a=f(i/n),b=f((i+1)/n);top.pipe(up(a,1.24),up(b,1.24),.035);edge.rod(up(a,1.24),up(b,1.24),.07);band.quad(up(a,.62),up(b,.62),up(b,.82),up(a,.82));far.quad(up(a,.05),up(b,.05),up(b,1.2),up(a,1.2));post.rod(up(a,0),up(a,1.22),.045,.07);/* Steel so finely pierced that it reads as a veil. */wire.quad(up(a,.04),up(b,.04),up(b,1.2),up(a,1.2));wall(a,b)}post.rod(up(f(1),0),up(f(1),1.22),.045,.07)};
  // Turn the HortPark ramp square to the bridge. The same station and
  // width define the opening in the south parapet and the top of the ramp.
  const landing=4.2,half=1.3;
  const S=(a:number,b:number)=>parapet(u=>{const k=lin(a,b,u);return at(k,-SOUTH(k)+.1,0)},b-a),Nn=(a:number,b:number)=>parapet(u=>{const k=lin(a,b,u);return at(k,NORTH(k)-.45,0)},b-a);S(K0+.2,landing-half);S(landing+half,K1);Nn(K0+.2,70);parapet(u=>at(K0+.3,lin(NORTH(K0)-.4,-SOUTH(K0)+.1,u),0),4);parapet(u=>at(K1,lin(NORTH(K1)-.1,1.35,u),0),1);parapet(u=>at(K1,lin(-1.35,-SOUTH(K1)+.1,u),0),1);Nn(72.6,K1);
  top.put(N,'metal',0xaab1b0);edge.put(F,'metal',0xaab1b0);band.put(A,panel,0xe6e9e8);wire.put(N,veil,0x9ba4a5);post.put(N,'metal',0xb4bcbd);far.put(F,panel,0xa1a9a8);
  // Two flights of steps down to Alexandra Road.
  {const y0=DECK(71.3),n=side(71.3),t:Pt=[-n[1],n[0]],p0=mid(71.3),P=(o:number,k:number):Pt=>[p0[0]+n[0]*o-t[0]*k,p0[1]+n[1]*o-t[1]*k],b=P(11.3,9.6),yb=c.ground(b[0],b[1])+.05,ym=(y0+yb)/2;walkway(c,[[...P(2.1,0),y0],[...P(9.6,0),ym] as Node,[...P(11.3,0),ym],[...P(11.3,1.6),ym],[...b,yb]] as Node[],{steps:true,half:1.05,white:true,legs:8,gates:[[...P(2.1,0),1.2] as Node]})}
  // The ramp from HortPark.
  const w:Pt[]=[[-5983.8,539.8],[-5976.6,541.1],[-5968.7,543.5],[-5974.7,531.5],
    world(at(landing,-SOUTH(landing)-2.6,0)),world(at(landing,-SOUTH(landing)+.25,0))];
  walkway(c,climb(w,c.ground(...w[0])+.05,DECK(landing)),{white:true,half,legs:9});
  const line:Pt[]=[],ys:number[]=[];for(let i=0;i<=26;i++){const k=lin(K0,K1,i/26);line.push(mid(k));ys.push(DECK(k))}c.world.addStrip(line,4.5,ys);c.world.addSurface([at(K0,NORTH(K0),0),at(3,NORTH(3),0),at(14,NORTH(14),0),at(14,-SOUTH(14),0),at(3,-SOUTH(3),0),at(K0,-SOUTH(K0),0)].map(world),DECK(3));
  s.done()}
