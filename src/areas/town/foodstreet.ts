import * as T from 'three';
import {breathe} from '../../core/pace';
import {Site,Spot,lin,off,street,wall,type Ctx,type Model,type Sample,type V3} from './kit';
/* The roof over Chinatown Food Street, from photos of 2016: nine inverted umbrellas of white steel and green-tinted glass stand in a line down
   Smith Street, from South Bridge Road to Trengganu Street, just above the eaves. Each has a square panelled column, four raking struts, a funnel
   clad in boards and a square of glass on a grid of beams that rises a little towards its edge. */
const WHITE=0xe6e4da,SHADE=0xcfccc0,BOARD=0xc4c0b5,X=new T.Vector3(),Y=new T.Vector3(),Z=new T.Vector3(),A_=new T.Vector3(),B_=new T.Vector3();
const glass=new T.MeshStandardMaterial({vertexColors:true,transparent:true,opacity:.40,roughness:.10,metalness:.1,envMapIntensity:1.1,side:T.DoubleSide,depthWrite:false});glass.name='canopy-glass';
/** A rolled section: two flanges and a web, or a closed box for the struts. */
function joist(m:Model,a:V3,b:V3,w:number,h:number,box=false){A_.set(...a);B_.set(...b);const l=A_.distanceTo(B_);Z.copy(B_).sub(A_).normalize();X.set(0,1,0).cross(Z).normalize();Y.copy(Z).cross(X);const mid=A_.add(B_).multiplyScalar(.5),put=(W:number,H:number,dy:number,c:number)=>m.add(new T.BoxGeometry(W,H,l),'plastic',c,{m:new T.Matrix4().makeBasis(X,Y,Z).setPosition(mid.x+Y.x*dy,mid.y+Y.y*dy,mid.z+Y.z*dy)});
  if(box){put(w,h,0,WHITE);return}put(w,.025,h/2-.012,WHITE);put(w,.025,.012-h/2,WHITE);put(.022,h-.05,0,SHADE)}
/** Where the line of columns runs: midway between the two rows of shophouses. `i` counts along the survey's samples. */
const L=street('smith'),FROM=3.55,TO=35.6,N=9;
const across=(i:number,e:number)=>{for(let k=0;k<9;k++)for(const s of[1,-1]){const q=L[Math.round(i)+s*k];if(q&&wall(q,e)<9)return wall(q,e)}return 5.6};
const at=(i:number):{p:Sample;c:number;w:number}=>{const a=Math.floor(i),f=i-a,p=L[a].map((v,k)=>k===2?v:lin(v,L[a+1][k],f)) as Sample,l=across(i,-1),r=across(i,1);return{p,c:(r-l)/2,w:(l+r)/2}};
export const COLUMNS=Array.from({length:N},(_,k)=>FROM+(TO-FROM)*(k+.5)/N);
export async function canopy(c:Ctx){const s=new Site(c,-1282,317,0,420),M=s.all,F=s.near;
  for(const [k,i] of COLUMNS.entries()){
    const{p,c:o,w}=at(i),q=off(p,o),S=new Spot(s,q[0],q[1],p[2]),U=Math.min(6.7,w+.45),V=(TO-FROM)/N*4.06/2-.16,up=k%2?.22:0;
    unit(S,M,F,U,V,up,k);
    await breathe()
  }
  await s.donePaced()
}
function unit(S:Spot,M:Model,F:Model,U:number,V:number,up:number,n:number){const c=S.s.c,R=3.05,H0=9.35,H1=11.5+up,H2=12.25+up,P=(a:number,y:number,b:number)=>S.p(a,y,b),Q:[number,number][]=[[-1,-1],[1,-1],[1,1],[-1,1]];
  // Column: granite foot, a core, four corner posts that stand proud of it, and collars.
  S.box(M,1.72,.62,1.72,'granite',0x8f8b82,0,-.4);S.box(M,1.5,.12,1.5,'plaster',WHITE,0,.2);S.box(M,.96,H0-.2,.96,'plaster',SHADE,0,.3);for(const[a,b]of Q)S.box(M,.26,H0-.1,.26,'plastic',WHITE,a*.5,.3,b*.5);
  for(const y of[2.5,7.15,8.75])for(const e of[-1,1]){S.box(M,.8,.16,.1,'plastic',WHITE,0,y,e*.53);S.box(M,.1,.16,.8,'plastic',WHITE,e*.53,y,0)}
  // Funnel, boarded: each side in strips that differ by a shade.
  {const pos:number[]=[],col:number[]=[],C=new T.Color(),r0=.6,k=13;for(let f=0;f<4;f++){const g=(u:number,t:number):V3=>{const r=lin(r0,R,t),y=lin(H0,H1,t),v=u*r;return f===0?P(v,y,-r):f===1?P(r,y,v):f===2?P(-v,y,r):P(-r,y,-v)};for(let j=0;j<k;j++){const a=j/k*2-1,b=(j+1)/k*2-1,A=g(a,0),B=g(b,0),D=g(a,1),E=g(b,1);C.set(BOARD).multiplyScalar(.93+.10*((j*7+f*3+n)%5)/4);const lo=C.clone().multiplyScalar(.86);for(const[p,q]of[[A,lo],[D,C],[E,C],[A,lo],[E,C],[B,lo]] as [V3,T.Color][]){pos.push(...p);col.push(q.r,q.g,q.b)}
        // The joint between two boards.
        if(j){const w=.012,T0=g(a-w,0),T1=g(a+w,0),T2=g(a+w*.6,1),T3=g(a-w*.6,1);const d=C.clone().multiplyScalar(.45);for(const p of[T0,T3,T2,T0,T2,T1]){pos.push(p[0],p[1]-.006,p[2]);col.push(d.r,d.g,d.b)}}}}
    const G=new T.BufferGeometry();G.setAttribute('position',new T.Float32BufferAttribute(pos,3));G.setAttribute('color',new T.Float32BufferAttribute(col,3));G.computeVertexNormals();
    // Seen from below, so every face must look down and out.
    {const a=G.attributes.normal as T.BufferAttribute,p=G.attributes.position as T.BufferAttribute;if(a.getY(0)>0){for(let i=0;i<p.count;i+=3){const x=[p.getX(i+1),p.getY(i+1),p.getZ(i+1)],y=[p.getX(i+2),p.getY(i+2),p.getZ(i+2)];p.setXYZ(i+1,y[0],y[1],y[2]);p.setXYZ(i+2,x[0],x[1],x[2]);const cc=G.attributes.color as T.BufferAttribute,u=[cc.getX(i+1),cc.getY(i+1),cc.getZ(i+1)];cc.setXYZ(i+1,cc.getX(i+2),cc.getY(i+2),cc.getZ(i+2));cc.setXYZ(i+2,u[0],u[1],u[2])}G.computeVertexNormals()}}
    M.add(G,'plaster',0xffffff)}
  // Its lid, the exhaust housing on top and the duct that joins it.
  S.box(M,R*2,.1,R*2,'plaster',0xb9b7ae,0,H1+.32);S.box(M,1.5,.55,1.5,'plaster',0xd9d7ce,.4,H1+.42,.2);M.add(new T.ConeGeometry(1.25,.4,4).rotateY(Math.PI/4),'plaster',0xe2e0d8,{x:P(.4,0,.2)[0],y:P(0,H1+1.17,0)[1],z:P(.4,0,.2)[2],ry:-S.h});M.bar(P(1.1,H1+.68,.2),P(2.6,H1+.68,.2),.26,'metal',0xb4b8b6,10);
  // Struts from the column to the funnel's corners, then the hips out to the corners of the glass.
  for(const[a,b]of Q){joist(M,P(a*.58,7.0,b*.58),P(a*R,H1-.02,b*R),.2,.34,true);joist(M,P(a*(R-.1),H1+.05,b*(R-.1)),P(a*(U-.04),H2-.14,b*(V-.04)),.16,.3);
    S.box(F,.34,.42,.34,'plastic',SHADE,a*.62,6.72,b*.62);for(const[x,z,y]of[[a*R,b*R,H1-.2],[a*(U-.35),b*(V-.35),H2-.36]] as V3[])S.box(F,.42,.3,.42,'plastic',WHITE,x,y,z)}
  const ringAt=(t:number)=>({u:lin(R,U,t),v:lin(R,V,t),y:lin(H1,H2,t)}),beamRing=(t:number,w:number,h:number)=>{const r=ringAt(t),K:V3[]=Q.map(([a,b])=>P(a*r.u,r.y-h/2+.02,b*r.v));for(let j=0;j<4;j++)joist(M,K[j],K[(j+1)%4],w,h)};
  beamRing(0,.18,.34);beamRing(1,.16,.30);const thin=(t:number)=>{const r=ringAt(t),K:V3[]=Q.map(([a,b])=>P(a*r.u,r.y+.0,b*r.v));for(let j=0;j<4;j++)M.beam(K[j],K[(j+1)%4],.07,.12,'plastic',WHITE)};const PUR=[.34,.67];PUR.forEach(thin);
  // Rafters square to each side: the glass rests on them.
  const roofAt=(a:number,b:number)=>{const t=Math.max((Math.abs(a)-R)/(U-R),(Math.abs(b)-R)/(V-R),0);return lin(H1,H2,Math.min(1,t))};
  const nu=Math.round(U*2/1.12),nv=Math.round(V*2/1.12);const raft=(a0:number,b0:number,a1:number,b1:number)=>M.beam(P(a0,roofAt(a0,b0)+.03,b0),P(a1,roofAt(a1,b1)+.03,b1),.06,.16,'plastic',WHITE);
  for(let j=1;j<nu;j++){const a=lin(-U,U,j/nu),t=Math.max(0,(Math.abs(a)-R)/(U-R)),b=lin(R,V,t);for(const e of[-1,1])if(V-b>.25)raft(a,e*b,a,e*V)}for(let j=1;j<nv;j++){const b=lin(-V,V,j/nv),t=Math.max(0,(Math.abs(b)-R)/(V-R)),a=lin(R,U,t);for(const e of[-1,1])if(U-a>.25)raft(e*a,b,e*U,b)}
  // The glass: one sheet a side, a shade greener towards the edge where the rain leaves its dust.
  {const pos:number[]=[],col:number[]=[],g0=new T.Color(0xcfe3da),g1=new T.Color(0x9fc0b3);for(let j=0;j<4;j++){const[a0,b0]=Q[j],[a1,b1]=Q[(j+1)%4],T_=[0,.34,.67,1];for(let i=0;i<3;i++){const f=ringAt(T_[i]),e=ringAt(T_[i+1]+(i===2?.03:0)),K:V3[]=[P(a0*f.u,f.y+.14,b0*f.v),P(a1*f.u,f.y+.14,b1*f.v),P(a1*e.u,e.y+.14,b1*e.v),P(a0*e.u,e.y+.14,b0*e.v)],c0=g0.clone().lerp(g1,i/3),c1=g0.clone().lerp(g1,(i+1)/3);for(const[p,q]of[[K[0],c0],[K[2],c1],[K[1],c0],[K[0],c0],[K[3],c1],[K[2],c1]] as [V3,T.Color][]){pos.push(...p);col.push(q.r,q.g,q.b)}}}
    const G=new T.BufferGeometry();G.setAttribute('position',new T.Float32BufferAttribute(pos,3));G.setAttribute('color',new T.Float32BufferAttribute(col,3));G.computeVertexNormals();M.add(G,glass)}
  // Floodlights on the upper collar, a slow ceiling fan each side, and rain pipes down two corners.
  for(const[a,b]of Q){S.box(F,.3,.2,.14,'metal',0x3a3d3f,a*.72,8.95,b*.62);S.box(F,.24,.03,.1,'emissive',0xfff0d4,a*.72,8.93,b*.62)}
  for(const e of[-1,1]){const y=H2-2.5,b=e*(V-1.5);F.bar(P(0,H2-.4,b),P(0,y,b),.025,'metal',0x55595b,5);const h=P(0,y-.16,b);F.cyl(.16,.2,.26,'metal',0x44484a,{x:h[0],y:h[1],z:h[2]},8);for(let j=0;j<5;j++){const t=j*1.2566+n*.7+e,x=Math.cos(t),z=Math.sin(t);F.beam(P(x*.16,y-.05,b+z*.16),P(x*1.75,y-.07,b+z*1.75),.17,.02,'metal',0x5b5f61)}}
  F.bar(P(.68,.3,.2),P(.68,H0-.1,.2),.05,'plastic',0xd4d2c8,6);F.bar(P(-.68,.3,-.2),P(-.68,H0-.1,-.2),.05,'plastic',0xd4d2c8,6);
  // A white cloth banner on the two sides that face along the street, lettered top to bottom, with a plaque under it.
  for(const f of[0,Math.PI]){const h=S.h+f,e=f?1:-1;S.box(F,.72,3.5,.03,'fabric',0xf1efe8,0,3.5,e*.5);const t=(ch:string,y:number,z:number,col:number)=>{const w=S.at(0,e*.525);c.kit.signs.text(ch,{x:w[0],y:S.y+y,z:w[1],h,size:z,color:col,font:'bold',glow:.25})};
    [...'\u725b\u8f66\u6c34'].forEach((ch,j)=>t(ch,6.35-j*.46,.36,0x1c1a19));[...'\u7f8e\u98df\u8857'].forEach((ch,j)=>t(ch,4.92-j*.46,.36,j===1?0xb3261e:0x1c1a19));S.box(F,.66,.24,.04,'timber',0x3a2f28,0,3.62,e*.52);{const w=S.at(0,e*.545);c.kit.signs.text('FOOD STREET',{x:w[0],y:S.y+3.70,z:w[1],h,size:.085,color:0xe2c98e,font:'bold',glow:.25,maxW:.6})}}
  S.solid(1.5,1.5,6)}
