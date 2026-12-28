import * as T from 'three';
import {Site,lin,type Ctx,type Pt} from './util';
import {Clay} from './gopuram';
/* Masjid Jamae (Chulia), South Bridge Road, from photos of the street front: an olive gate between two square minarets of seven storeys, a
   white toy palace over the arch, a cream wall with oval lattice windows, and wide hipped roofs of clay tile behind. Local axes: x runs right
   along the front as you face it, z comes out to the road, y = 0 is the pavement. */
const G=0x7f8b43,G2=0x6f7b3a,W=0xf0ece0,CREAM=0xe3dfc6,TILE=0x9a5038,DARK=0x14150f;
type P3=[number,number,number];
const box=(o:Clay,x:number,y:number,z:number,w:number,h:number,d:number,col:number,k=1)=>o.add(new T.BoxGeometry(w,h,d).translate(x,y+h/2,z),col,(_x,_y,_z,ny)=>k*(ny<-.5?.6:1));
/** A round-headed or pointed opening. */
const hole=(x:number,y:number,w:number,h:number,pointed=false)=>{const p=new T.Path(),r=w/2,s=y+h-(pointed?w*.8:r);p.moveTo(x-r,y);p.lineTo(x+r,y);p.lineTo(x+r,s);if(pointed){p.quadraticCurveTo(x+r,s+w*.4,x,y+h);p.quadraticCurveTo(x-r,s+w*.4,x-r,s)}else p.absarc(x,s,r,0,Math.PI,false);p.lineTo(x-r,y);return p};
const slab=(s:T.Shape,d:number,z:number,seg=8)=>new T.ExtrudeGeometry(s,{depth:d,bevelEnabled:false,curveSegments:seg}).translate(0,0,z);
const rectS=(x0:number,y0:number,x1:number,y1:number)=>{const s=new T.Shape();s.moveTo(x0,y0);s.lineTo(x1,y0);s.lineTo(x1,y1);s.lineTo(x0,y1);s.lineTo(x0,y0);return s};
/** Diagonal bars both ways inside a shape: `inside` trims them. */
function lattice(o:Clay,x0:number,y0:number,x1:number,y1:number,step:number,t:number,z:number,d:number,col:number,inside:(x:number,y:number)=>boolean=()=>true){const H=y1-y0,n=24;
  for(const e of[1,-1])for(let k=-Math.ceil(H/step);k<=(x1-x0)/step+Math.ceil(H/step);k++){let a=-1,b=-1;for(let i=0;i<=n*2;i++){const v=i/n/2*H,x=x0+k*step+(e>0?v:-v),ok=x>=x0-1e-6&&x<=x1+1e-6&&inside(x,y0+v);if(ok){if(a<0)a=v;b=v}else if(a>=0)break}
    if(a<0||b-a<step*.2)continue;const X=(v:number)=>x0+k*step+(e>0?v:-v),A=[X(a),y0+a],B=[X(b),y0+b],q=t*.354;const p=(c:number[],s:number,zz:number):P3=>[c[0]-s*q*e,c[1]+s*q,zz],c=new T.Color(col),m:P3=[c.r,c.g,c.b],f=z+d/2,r=z-d/2;
    const quad=(a:P3,b:P3,c:P3,d:P3,k:number)=>e>0?o.quad(a,b,c,d,m,k):o.quad(b,a,d,c,m,k);quad(p(A,-1,f),p(B,-1,f),p(B,1,f),p(A,1,f),1);quad(p(A,1,f),p(B,1,f),p(B,1,r),p(A,1,r),1.02);quad(p(A,-1,r),p(B,-1,r),p(B,-1,f),p(A,-1,f),.6)}}
/** A hipped roof laid in rows of half-round tiles, each with its own shade and the dark line where the next one laps it. Corners run round the eave, the first side long. */
function hip(o:Clay,c:Pt[],y:number,rise:number,wide:number[]){const L=Math.hypot(c[1][0]-c[0][0],c[1][1]-c[0][1]),D=Math.hypot(c[2][0]-c[1][0],c[2][1]-c[1][1]),hd=D/2,S=Math.hypot(hd,rise),base=new T.Color(TILE).lerp(new T.Color(0xb9ab94),.08),q=new T.Color();let seed=7;const R=()=>{seed=(seed*16807)%2147483647;return seed/2147483647};
  for(let i=0;i<4;i++){const a=c[i],b=c[(i+1)%4],l=i%2?D:L,ux=(b[0]-a[0])/l,uz=(b[1]-a[1])/l,m=c[(i+2)%4],s=Math.sign((m[0]-a[0])*-uz+(m[1]-a[1])*ux)||1,nx=-uz*s,nz=ux*s,cw=wide[i],ct=cw*1.35,n=Math.round(l/cw),at=(u:number,v:number,up:number):P3=>[a[0]+ux*u+nx*v*hd,y+v*rise+up,a[1]+uz*u+nz*v*hd];
    for(let k=0;k<n;k++){const u0=k*l/n,u1=(k+1)*l/n,um=(u0+u1)/2,top=Math.min(1,um/hd,(l-um)/hd),rows=Math.max(1,Math.round(top*S/ct));
      for(let j=0;j<rows;j++){const v0=top*j/rows,v1=top*(j+1)/rows,t=.86+R()*.24,age=R()<.09?.72:1,wet=lin(.84,1.04,Math.min(1,v0*3)),h0=cw*.2+.035,h1=cw*.2;q.copy(base).multiplyScalar(t*age*wet);if(R()<.12)q.lerp(new T.Color(0x8c6a52),.4);const col:P3=[q.r,q.g,q.b],lo=at(u0,v0,.0),hi=at(u1,v0,.0),mid=at(um,v0-.004,h0),lo2=at(u0,v1,0),hi2=at(u1,v1,0),mid2=at(um,v1,h1);
        if(s<0){o.quad(lo,mid,mid2,lo2,col,.98,.62);o.quad(mid,hi,hi2,mid2,col,.98,.62)}else{o.quad(mid,lo,lo2,mid2,col,.98,.62);o.quad(hi,mid,mid2,hi2,col,.98,.62)}}}
    // Green gutter board under the eave, and the hip ridge.
    const e=(u:number,out:number,h:number):P3=>[a[0]+ux*u-nx*out,y+h,a[1]+uz*u-nz*out],g:P3=[.10,.17,.10];for(const w of s<0?[1]:[-1]){const A=e(0,.06,-.26),B=e(l,.06,-.26),C=e(l,.06,.04),F=e(0,.06,.04);w>0?o.quad(A,B,C,F,g,.8,1):o.quad(B,A,F,C,g,.8,1);const I=e(0,-.9,-.2),J=e(l,-.9,-.2);w>0?o.quad(I,J,B,A,[.5,.48,.4],.5):o.quad(J,I,A,B,[.5,.48,.4],.5)}
    const r0:P3=[a[0],y+.06,a[1]],rk=hd/L,far=i<1||i>2,rd:P3=[lin(c[0][0],c[1][0],far?rk:1-rk)+(c[3][0]-c[0][0])/2,y+rise+.12,lin(c[0][1],c[1][1],far?rk:1-rk)+(c[3][1]-c[0][1])/2];cord(o,r0,rd,.16,TILE);if(i===0)cord(o,rd,[lin(c[0][0],c[1][0],1-rk)+(c[3][0]-c[0][0])/2,y+rise+.12,lin(c[0][1],c[1][1],1-rk)+(c[3][1]-c[0][1])/2],.2,TILE)}}
function cord(o:Clay,a:P3,b:P3,r:number,col:number){const A=new T.Vector3(...a),B=new T.Vector3(...b),d=B.clone().sub(A),l=d.length(),g=new T.CylinderGeometry(r,r,l,6,Math.max(1,Math.round(l/.45)),true);g.applyQuaternion(new T.Quaternion().setFromUnitVectors(new T.Vector3(0,1,0),d.normalize())).translate((a[0]+b[0])/2,(a[1]+b[1])/2,(a[2]+b[2])/2);let k=0;o.add(g,col,()=>.78+.22*((k++*7)%5)/4)}
/** One white string course standing out from the wall at height y, as rows for a sweep that carries on up in `next`. */
const course=(y:number,next:number,h=.13,out=.055):[number,number,number,number,number?][]=>[[0,y,W,.72],[out*.7,y+.01,W,.9],[out,y+h*.45,W,1],[out*.8,y+h*.85,W,1.04],[0,y+h,next,.8,.95]];
function minaret(o:Clay,X:number,Z:number,y:number){const sq=(r:number):Pt[]=>[[X-r,Z-r],[X+r,Z-r],[X+r,Z+r],[X-r,Z+r]],HW=[.70,.675,.65,.627,.605,.585,.566],LH=[1.0,.96,.93,.9,.87,.85,.83];
  o.sweep(sq(.72),y,[[0,0,W,.8],[.06,.02,W,.95],[.06,.14,W,1],[-.02,.16,G]]);y+=.15;
  const ring=(r:number,yy:number,draw:(put:(g:T.BufferGeometry,col:number,k?:number)=>void)=>void)=>{for(let s=0;s<4;s++)draw((g,col,k=1)=>{o.add(g.translate(0,0,r).rotateY(s*Math.PI/2).translate(X,yy,Z),col,()=>k)})};
  LH.forEach((h,i)=>{const r=HW[i],r1=HW[i+1]??.55;o.sweep(sq(r),y,[[0,0,G,.86,1],[0,h*.55,G,1,.97],[r1-r+.02,h-.13,G,.97,.72]]);o.sweep(sq(r1+.02),y+h-.13,[[0,0,W,.66],[.035,.02,W,.8],[.05,.055,W,.92],[.1,.075,W,1],[.1,.125,W,1.04],[-.03,.15,W,.9]]);
    ring(r,y,put=>{for(const e of[-1,1]){const x=e*r*.42,b=h*.24,w=.13,H=.27;const s=rectS(x-.17,b-.05,x+.17,b+.4);s.holes.push(hole(x,b+.02,w,H,true));put(slab(s,.03,-.012,5),mixG(.93));const f=new T.Shape(hole(x,b+.02,w,H,true).getPoints(5));put(new T.ShapeGeometry(f).translate(0,0,.007),DARK);
      for(const[xx,yy,ww,hh]of[[x,b+.4,.4,.028],[x,b-.075,.4,.03],[x-.186,b-.05,.028,.46],[x+.186,b-.05,.028,.46]])put(new T.BoxGeometry(ww,hh,.05).translate(xx,yy+hh/2,.005),mixG(1.06))}});y+=h+.02});
  // Two plain bands, the lattice storey, and the ribbed dome with its finial.
  const r=.545;o.sweep(sq(r),y,[[0,0,G,.8,.95],[0,.26,G,.8],[.06,.29,W,.9],[.08,.36,W,1.03],[0,.39,G,.8,1],[0,.84,G,.8],[.05,.86,W,.85],[.12,.92,W,1],[.12,1.0,W,1.04],[0,1.03,W,.9],[0,1.12,G,.85,1],[-.3,1.14,G2,.9]]);
  ring(r,y+.46,put=>{put(new T.PlaneGeometry(.56,.32).translate(0,.16,.004),DARK);const q=new Clay();lattice(q,-.28,0,.28,.32,.14,.035,.02,.03,0xc9cfa4);const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(q.p,3));g.setAttribute('normal',new T.Float32BufferAttribute(q.n,3));put(g,0xd8dcb8)});y+=1.12;
  const pr:[number,number][]=[[.5,0],[.55,.08],[.565,.17],[.545,.3],[.48,.42],[.37,.52],[.23,.6],[.12,.65],[.085,.69]],d=new T.LatheGeometry(pr.map(p=>new T.Vector2(p[0],p[1])),48),A=d.attributes.position;for(let i=0;i<A.count;i++){const x=A.getX(i),z=A.getZ(i),a=Math.atan2(x,z),k=1+.045*Math.abs(Math.sin(a*8))-.03;A.setX(i,x*k);A.setZ(i,z*k)}d.computeVertexNormals();
  o.add(d.translate(X,y,Z),0x93a04f,(x,yy,z)=>(.72+.32*Math.abs(Math.sin(Math.atan2(x-X,z-Z)*8)))*(.86+.2*Math.min(1,(yy-y)/.3)));
  o.add(new T.LatheGeometry([[.1,.6],[.13,.63],[.1,.67],[.05,.7],[.09,.76],[.095,.8],[.04,.85],[.035,.88],[.07,.93],[.07,.96],[.025,1.01],[.05,1.06],[.02,1.1],[.012,1.45],[0,1.46]].map(p=>new T.Vector2(p[0],p[1])),12).translate(X,y,Z),0x8b8f58)}
const mixG=(k:number)=>new T.Color(G).multiplyScalar(k).getHex();
/** The white toy palace that stands between the minarets. */
function palace(o:Clay,y:number){const D=.16,tone=(_x:number,yy:number,_z:number,ny:number,nz:number)=>(.9+.1*Math.min(1,(yy-y)/.4))*(Math.abs(nz)>.5?1:ny>.5?1.04:.62);
  for(const e of[-1,1]){const a=e*.68,b=e*1.68,s=rectS(Math.min(a,b),0,Math.max(a,b),.98);for(let i=0;i<5;i++){const x=lin(a,b,(i+.5)/5);s.holes.push(hole(x,.12,.1,.36,true),hole(x,.68,.085,.17))}o.add(slab(s,D,-.62,5).translate(0,y,0),W,tone);for(const[h,q]of[[0,.06],[.55,.05],[.94,.06]])box(o,(a+b)/2,y+h,-.54,1,q,D+.09,W);
    lattice(o,Math.min(a,b),y+1.0,Math.max(a,b),y+1.56,.17,.05,-.54,.1,W,(x,yy)=>yy<y+1.5+.085-Math.abs(((x*1e3%170+170)%170)/1e3-.085));
    // The two round turrets.
    o.add(new T.LatheGeometry([[.24,0],[.24,.06],[.21,.08],[.21,.55],[.235,.57],[.235,.61],[.205,.63],[.205,1.2],[.25,1.24],[.25,1.3],[.19,1.33],[.15,1.4],[.15,1.44],[.19,1.47],[.2,1.56],[.17,1.67],[.09,1.74],[0,1.76]].map(p=>new T.Vector2(p[0],p[1])),16).translate(e*.55,y,-.5),W,(x,yy)=>(yy-y>1.3&&yy-y<1.42?.8:1)*(1-.12*Math.abs(x-e*.55)/.2));o.add(new T.ShapeGeometry(new T.Shape(hole(e*.55,y+.16,.09,.26,true).getPoints(5))).translate(0,0,-.285),0x3c3a30)}
  const c=rectS(-.36,0,.36,1.12);c.holes.push(hole(0,.02,.34,.66));for(const x of[-.2,0,.2])c.holes.push(hole(x,.86,.09,.14));o.add(slab(c,D,-.6,8).translate(0,y,0),W,tone);box(o,0,y+.76,-.52,.72,.05,D+.08,W);box(o,0,y+1.08,-.52,.72,.05,D+.08,W);lattice(o,-.36,y+1.13,.36,y+1.5,.18,.05,-.52,.1,W,(x,yy)=>yy<y+1.45+.09-Math.abs((((x+.36)*1e3%180+180)%180)/1e3-.09))}
export function jamae(c:Ctx){const s=new Site(c,-1144.45,208.95,-1.054,600),Y=s.y,A=s.all,O={x:0,y:Y,z:0,ry:0},o=new Clay(),r=new Clay();
  // Two canted bastions, banded white, their heads swelling to a rounded cornice.
  for(const e of[-1,1]){const pl:Pt[]=([[1.6,-1.9],[1.6,.02],[1.82,.36],[2.86,.36],[3.2,0],[3.2,-1.9]] as Pt[]).map(p=>[p[0]*e,p[1]]);o.sweep(pl,0,[[0,-1.5,G2,.6],[0,0,G2,.66,.9],[0,.1,G,.9],...course(.12,G),...course(1.13,G),...course(2.12,G),...course(3.11,G),...course(4.05,G),[.0,4.22,G,.84,.72],[.05,4.36,G,.7],[.2,4.55,G,.74,.9],[.27,4.66,G,.8,1],[.3,4.8,G,1,1.06],[.25,4.98,G,1.08],[.1,5.1,G,1.08],[-.5,5.16,G2,.9]]);
    // A darker patch of repainting at the foot, as on the real one.
    box(o,e*2.35,.32,.362,.52,.66,.012,0x8d9857,.94)}
  // The bay between: white field, big arch, deep reveal.
  const AW=1.46,SP=2.3,AH=3.72,f=rectS(-1.6,-.4,1.6,4.08),h=new T.Path();h.moveTo(-AW,-.4);h.lineTo(AW,-.4);h.lineTo(AW,SP);h.absellipse(0,SP,AW,AH-SP,0,Math.PI,false,0);h.lineTo(-AW,-.4);f.holes.push(h);o.add(slab(f,.42,-.4,22),W,(_x,y,_z,_ny,nz)=>(nz>.5?.94-.16*Math.max(0,(y-3.7)/.4):.62)*(.84+.16*Math.min(1,Math.max(0,y)/.7)));
  // Its hood: a cove, a fascia, and the fat roll with sagging strings of bulbs.
  const hood=new T.Shape();hood.moveTo(-.4,4.05);for(const p of[[.04,4.05],[.07,4.2],[.2,4.4],[.42,4.52],[.52,4.55],[.52,4.72]])hood.lineTo(p[0],p[1]);hood.quadraticCurveTo(.56,5.02,.3,5.16);hood.lineTo(-.6,5.2);hood.lineTo(-.4,4.05);o.add(new T.ExtrudeGeometry(hood,{depth:4.0,bevelEnabled:false,curveSegments:8}).rotateY(-Math.PI/2).translate(2.0,0,0),G,(_x,y,_z,ny)=>y<4.5?.6:ny>.2?1.06:.96);
  box(o,0,4.04,.05,3.24,.06,.14,W);for(const e of[-1,1]){box(o,e*2.35,5.02,.4,.3,.12,.3,0xd9d6c6);box(o,e*2.35,4.42,.52,.1,.2,.1,0xe7e4d8)}
  for(const x of[-1.25,.25,1.05])for(let i=0;i<9;i++)o.add(new T.OctahedronGeometry(.022,0).translate(x-i*.045+Math.sin(i)*.01,5.02-i*.12,.58-(i>4?(i-4)*.055:0)),0xe8e2cc);
  // Inside: a second arch lined with painted tile, green doors folded back, the porch and the hall beyond.
  const f2=rectS(-1.6,0,1.6,4),h2=new T.Path();h2.moveTo(-1.2,0);h2.lineTo(1.2,0);h2.lineTo(1.2,2.05);h2.absellipse(0,2.05,1.2,1.02,0,Math.PI,false,0);h2.lineTo(-1.2,0);f2.holes.push(h2);o.add(slab(f2,.3,-1.5,20),0xe6e6da,(_x,_y,_z,_ny,nz)=>nz>.5?.74:.5);
  for(let i=0;i<=26;i++){const a=lin(.12,Math.PI-.12,i/26);for(const[q,t,col]of[[1.06,.052,0x2f6b45],[1.13,.07,0x3c7a50],[1.2,.052,0x2f6b45]])o.add(new T.OctahedronGeometry(t,0).scale(1,.62,.12).rotateZ(a+(i%2?.7:-.7)).translate(Math.cos(a)*1.2*q,2.05+Math.sin(a)*1.02*q,-1.195),col,()=>.7)}
  for(const[k,t]of[[1.035,.018],[1.26,.022]])o.add(new T.TorusGeometry(1.2*k,t,4,36,Math.PI).scale(1,.87,.5).translate(0,2.05,-1.195),0x2f6b45,()=>.7);box(o,0,3.42,-1.2,2.7,.02,.02,0x2f6b45,.7);box(o,0,3.86,-1.2,2.7,.02,.02,0x2f6b45,.7);for(let i=0;i<24;i++)o.add(new T.OctahedronGeometry(.075,0).scale(1,1.3,.1).translate(-1.27+i*.11,3.64,-1.195),i%2?0x2f6b45:0x4c8a5e,()=>.7);
  for(const e of[-1,1]){box(o,e*1.36,.05,-.78,.07,3.1,.68,0x24402f,.8);for(let i=0;i<3;i++)box(o,e*1.32,.35+i*.92,-.78,.03,.72,.5,0x2f5340,.75);
    o.sweep([[e*1.21,-1.62],[e*1.21,-1.1],[e*1.5,-1.1],[e*1.5,-1.62]],0,[[0,1.86,W,.7],[.05,1.9,W,.8],[.05,2.02,W,.85],[0,2.06,W,.7]])}
  const room=(a:P3,b:P3,c:P3,d:P3,col:number,k0:number,k1=k0)=>{const q=new T.Color(col);o.quad(a,b,c,d,[q.r,q.g,q.b],k0,k1)};room([-3,.04,0],[3,.04,0],[3,.04,-8],[-3,.04,-8],0x62655f,1,.7);room([-3,0,-1.5],[-3,0,-8],[-3,3.6,-8],[-3,3.6,-1.5],0xdedcc8,.7,.6);room([3,0,-8],[3,0,-1.5],[3,3.6,-1.5],[3,3.6,-8],0xdedcc8,.7,.6);room([-3,3.6,-8],[3,3.6,-8],[3,3.6,-1.4],[-3,3.6,-1.4],0xe6e3d4,.65);room([-3,0,-8],[3,0,-8],[3,3.6,-8],[-3,3.6,-8],0xe6e0c0,.9,.75);
  for(let i=0;i<6;i++)box(o,0,3.54,-2.2-i,6,.06,.06,0x24402f,.6);for(const x of[-1.5,0,1.5]){box(o,x,3.54,-4.8,.06,.06,6.4,0x24402f,.6);o.add(new T.ShapeGeometry(new T.Shape(hole(x*1.15,.1,1.05,2.7).getPoints(10))).translate(0,0,-7.96),x?0x2c4a3a:0x18261f,()=>.8);o.add(new T.TorusGeometry(.56,.06,4,16,Math.PI).translate(x*1.15,2.275,-7.94),W,()=>.72)}
  // Shoe racks and a low lattice screen in the porch.
  for(const x of[-1.7,1.9]){box(o,x,.05,-5.6,1.5,.12,.3,0x8a9458,.7);lattice(o,x-.75,.2,x+.75,.85,.16,.03,-5.6,.04,W);box(o,x,.86,-5.6,1.5,.07,.1,0x8a9458,.7)}
  for(const e of[-1,1])minaret(o,e*2.42,-.5,5.12);palace(o,5.16);
  // The green return wall with its plate and tile vent, then a downpipe on the far side.
  const side=rectS(-4.75,-1,-3.0,5.02);side.setFromPoints([[-4.95,-1],[-3,-1],[-3,5.0],[-4.55,5.0],[-4.55,3.7],[-4.95,3.7]].map(p=>new T.Vector2(p[0],p[1])));o.add(slab(side,1.2,-1.35),G,(_x,y,_z,ny)=>ny>.5?1.05:.78+.2*Math.min(1,Math.max(0,y)/1.2));box(o,-4.0,5.0,-.75,1.2,.07,1.28,G,1.05);box(o,-4.05,.75,-.14,.56,1.75,.05,0x8a6433);box(o,-4.05,.79,-.112,.5,1.67,.01,0x9c7440);for(let i=0;i<13;i++)box(o,-4.05,.95+i*.095,-.104,.4-(i*7%5)*.03,.03,.006,0x6b4a24);box(o,-4.05,2.18,-.104,.1,.13,.006,0xd8c79a);
  o.add(new T.CylinderGeometry(.19,.19,.05,8).rotateX(Math.PI/2).rotateZ(Math.PI/8).translate(-3.95,4.55,-.14),0x24402f);for(let i=0;i<8;i++){const a=i*Math.PI/4;o.add(new T.OctahedronGeometry(.045,0).translate(-3.95+Math.cos(a)*.1,4.55+Math.sin(a)*.1,-.11),0x9db08a)}
  o.sweep([[-3.45,-.2],[-3.2,-.2],[-3.2,.12],[-3.45,.12]],0,[[0,-1,G,.7],[0,1.66,G,.95],[.05,1.7,G,1],[.05,1.78,G,1.05],[-.1,1.82]]);o.add(new T.CylinderGeometry(.065,.065,5.1,8,1,true).translate(3.36,2.55,-.1),mixG(.95));for(const y of[.6,2.2,3.8])box(o,3.36,y,-.1,.17,.06,.17,G2);
  // The street wall: cream, green piers, a coping, two oval lattice windows to a bay.
  const wx0=-19.5,wx1=-4.95,bays=4,H=2.42,zf=-.12,wall=rectS(wx0,-1,wx1,H),win:number[]=[];for(let i=0;i<bays;i++)for(const k of[.29,.71])win.push(lin(wx0,wx1,(i+k)/bays));for(const x of win){const p=new T.Path();p.absellipse(x,1.32,.43,.56,0,Math.PI*2,true,0);wall.holes.push(p)}
  o.add(slab(wall,.26,zf-.26,22),CREAM,(x,y,_z,_ny,nz)=>Math.abs(nz)<.5?.66:(.74+.26*Math.min(1,Math.max(0,y)/.55))*(y>2.2?.86:1)*(1+.025*Math.sin(x*2.3)));
  for(const x of win){const e=new T.TorusGeometry(1,.075,5,30).scale(.47,.6,1);o.add(e.translate(x,1.32,zf+.01),W,(_x,_y,_z,_ny,nz)=>.82+.2*Math.max(0,nz));lattice(o,x-.43,.76,x+.43,1.88,.19,.042,zf-.12,.06,W,(a,b)=>((a-x)/.44)**2+((b-1.32)/.57)**2<1)}
  for(let i=0;i<=bays;i++){const x=Math.min(wx1-.3,Math.max(wx0+.3,lin(wx0,wx1,i/bays)));box(o,x,-1,zf-.13,.6,H+1,.36,0x929d5c)}box(o,(wx0+wx1)/2,H,zf-.13,wx1-wx0,.1,.5,0xe6e2cf);box(o,(wx0+wx1)/2,H+.1,zf-.13,wx1-wx0,.05,.36,0xded9c4,1.03);box(o,(wx0+wx1)/2,-.4,zf+.02,wx1-wx0,.62,.06,0xa9a78c,.9);
  // Name board over the wall.
  box(o,-8.5,2.72,-.45,4.5,1.12,.1,0xdedfda);for(const x of[-10.3,-6.7])box(o,x,2.4,-.5,.08,1.3,.08,0x6d7068);
  // Halls behind, out of line with the street because they face Mecca.
  const q=(a:number,b:number)=>s.loc([a,b]) as Pt,hall=[q(-1157.5,191.5),q(-1202.9,180.8),q(-1208.8,206),q(-1163.3,216.8)],fore=[q(-1163.6,215.2),q(-1153.7,217.5),q(-1150.5,203.5),q(-1160.5,201.2)],long=[fore[1],fore[2],fore[3],fore[0]];
  const body=(p:Pt[],y1:number)=>{o.sweep(p.map((a,i)=>{const b=p[(i+2)%4],l=Math.hypot(b[0]-a[0],b[1]-a[1]);return[a[0]+(b[0]-a[0])/l*1.3,a[1]+(b[1]-a[1])/l*1.3] as Pt}),0,[[0,-1.5,CREAM,.7],[0,0,CREAM,.75,.95],[0,y1-.7,W,1],[.06,y1-.66,W,1],[.06,y1-.5,CREAM,.85],[0,y1+.1]])};body(hall,4.9);body(long,3.7);
  hip(r,hall,4.9,5.2,[.95,.95,.55,.3]);hip(r,long,3.7,2.3,[.3,.3,.6,.9]);
  o.to(A,'plaster',O);r.to(A,'stone',O);s.text('MASJID JAMAE (CHULIA)',{x:-8.5,y:Y+3.28,z:-.39,h:Math.PI,size:.3,maxW:4.05,color:0x23402f});
  s.solid([[1.5,-1.9],[3.3,-1.9],[3.3,.4],[1.5,.4]],Y-2,Y+13);s.solid([[-4.95,-1.9],[-1.5,-1.9],[-1.5,.4],[-4.95,.4]],Y-2,Y+13);s.solid([[wx0,-.5],[wx1,-.5],[wx1,0],[wx0,0]],Y-2,Y+2.6);s.solid(hall,Y-2,Y+8);
  s.glow(0,1.5,7,0xffd9a0,.5);s.done()}
