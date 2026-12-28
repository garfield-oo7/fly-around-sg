import {buildSkyPark} from './skypark';
import type {Pt,V3} from '../../../core/types';
import {Model,building,curtain,panel,curve,exit,lin,cl,G,type EastCtx} from './util';import {towerGlass} from './towerglass';
// Marina Bay Sands. Photos show glass and fins to the bay, planted balconies to the gardens, and white end walls whose east
// leg curves away from the west leg. Two legs per tower, a glazed slot between them, and the SkyPark on top of all three.
const FL=3.3,H=184,HE=180,DECK=G+197.5;
interface Tw{o:Pt;u:Pt;v:Pt;L:number;base:number;join:number;seed:number;/** How far the bay face's north edge leans out from foot to top. */lean:number}
const unit=(a:Pt,b:Pt):Pt=>{const l=Math.hypot(b[0]-a[0],b[1]-a[1]);return[(b[0]-a[0])/l,(b[1]-a[1])/l]};
/** North-west corner, direction along the bay face to the south, and the depth of the foot. From the map footprints. */
const tw=(nw:Pt,sw:Pt,base:number,join:number,seed:number,lean:number,north=0):Tw=>{const u=unit(nw,sw),v:Pt=[-u[1]*-1,-u[0]*1];return{o:[nw[0]-u[0]*north,nw[1]-u[1]*north],u,v,L:Math.hypot(sw[0]-nw[0],sw[1]-nw[1])+north,base,join,seed,lean}};
export const TOWERS:Tw[]=[tw([460.9,218.8],[427.5,266.6],52,122,1,8),tw([512.1,118],[486.2,172.9],50.5,140,2,6),tw([543.8,33.8],[531.1,78.2],49,139,3,3.5,7)];
// Offsets from the bay face at height h. The slot between the legs pinches shut at the join: an hourglass.
const wOut=(t:number)=>1+2*t,wIn=(t:number)=>12+1.5*t,LEG=11,eOutH=(b:number,j:number,h:number)=>h<j?24.6+(b-24.6)*Math.pow(1-h/j,1.35):24.6+3.6*(h-j)/(H-j);
function tower(c:EastCtx,m:Model,fine:Model,k:Tw){const P=(u:number,v:number,y:number):V3=>[k.o[0]+k.u[0]*u+k.v[0]*v,G+y,k.o[1]+k.u[1]*u+k.v[1]*v],r=c.rand(900+k.seed),W:[number,number]=[-1.5,k.L-1.5],Ee:[number,number]=[1.5,k.L+1.5],/* the garden leg stands nearly plumb at this end while the bay leg leans, so at the foot it reaches past it */e0=(t:number)=>lin(-5,-k.lean-.3,t),/* the slot's glass is nearly flush low down and deep near the top, where only its edge shows from the bay */sb=(t:number)=>lin(1.1,8,cl((t*HE/k.join-.80)/.16)),n=57,white=0xe6eaee,eo=(t:number)=>eOutH(k.base,k.join,t*HE),ei=(t:number)=>Math.max(wIn(t*HE/H)+.05,eo(t)-LEG),w0=(t:number)=>-1.5-k.lean*t;
  // West leg: curtain wall to the bay.
  const sl=[.56,.665];for(const[a,b,back,kd]of[[0,sl[0],0,0],[sl[0],sl[1],.9,1],[sl[1],1,0,0]])m.surf(2,24,(u,v)=>P(lin(w0(v)+.4,W[1]-.4,lin(a,b,u)),wOut(v)+back,v*H),towerGlass,0xffffff,{uv:(u,v)=>[lin(a,b,u)*k.L,v*H],pane:[1.45,FL,kd,k.seed]});
  for(let i=1;i<=n;i++){const y=i*FL,t=y/H;fine.beam(P(w0(t)+.3,wOut(t)-.1,y),P(W[1]-.3,wOut(t)-.1,y),.26,.10,'metal',0x5a666c)}
  const nf=10;for(let i=0;i<=nf;i++)for(const[a,b,d]of[[.02,.3,1.1],[.3,.72,.6],[.72,1.012,1.15]]){const q=(t:number)=>P(lin(w0(t)+.5,W[1]-.5,i/nf),wOut(t)-d/2,t*H);m.beam(q(a),q(b),.10,d*.8,towerGlass,0xffffff,[9,FL,5,0])}
  // End walls, both legs, both ends.
  for(const[e,ins]of[[w0,1],[(_:number)=>W[1],-1]] as [(t:number)=>number,number][]){m.surf(1,24,(u,v)=>P(e(v),lin(wOut(v),wIn(v),u),v*H),panel,white,{uv:(u,v)=>[u*15,v*H],pane:[5,FL/2,1.05,0]});m.surf(1,24,(u,v)=>P(e(v)+ins*(sb(v)+.5)*u,wIn(v),v*H),panel,white,{uv:(u,v)=>[u*7,v*H],pane:[1.2,FL/2,.3,0]})}
  for(const[e,ins]of[[e0,1],[(_:number)=>Ee[1],-1]] as [(t:number)=>number,number][]){m.surf(1,30,(u,v)=>P(e(v),lin(ei(v),eo(v),u),v*HE),panel,white,{uv:(u,v)=>[u*11,v*HE],pane:[3.7,FL/2,1.05,0]});m.surf(1,30,(u,v)=>P(e(v)+ins*(sb(v)+(ins<0?3.4:.5))*u,ei(v),v*HE),panel,white,{uv:(u,v)=>[u*5,v*HE],pane:[2.5,FL/2,.3,0]})}
  // Glazed atrium slot between the legs, set back from the ends.
  for(const e of[(t:number,u:number)=>lin(w0(t),e0(t),u)+sb(t),(t:number,_u:number)=>W[1]-sb(t)]){m.surf(4,30,(u,v)=>P(e(v,u),lin(wIn(v)-1,ei(v)+1,u),v*HE),towerGlass,0xffffff,{uv:(u,v)=>[lin(wIn(v),ei(v),u),v*HE],pane:[1.6,FL,3,k.seed+4]})}
  m.quad(P(w0(1),wOut(1),H),P(W[1],wOut(1),H),P(W[1],wIn(1),H),P(w0(1),wIn(1),H),'metal',0x8d9090);m.quad(P(e0(1),wIn(1),HE),P(Ee[1],wIn(1),HE),P(Ee[1],eo(1),HE),P(e0(1),eo(1),HE),'metal',0x8d9090);
  // East leg: balconies to the gardens, a glazed wall behind them.
  m.surf(1,30,(u,v)=>P(lin(e0(v)+.3,Ee[1]-.3,u),eo(v)-1.7,v*HE),towerGlass,0xffffff,{uv:(u,v)=>[u*(k.L-.6),v*HE],pane:[1.45,FL,6,k.seed+8]});
  const bays=Math.round(k.L/4),fl=Math.floor(HE/FL);for(let i=1;i<=fl;i++){const y=i*FL,t=y/HE,v=eo(t);m.beam(P(e0(t),v-.85,y),P(Ee[1],v-.85,y),1.7,.2,'plaster',0x9da1a1);m.beam(P(e0(t),v-.09,y+.3),P(Ee[1],v-.09,y+.3),.24,.55,'plaster',0xdfe1e1);
    if(i<fl)for(let b=1;b<bays;b++){const u=lin(Ee[0],Ee[1],b/bays);fine.beam(P(u,v-1.1,y),P(u,eo(t+FL/HE)-1.1,y+FL),1.0,.1,'plaster',0x50575a)}
    const green=i<20?.75:i<34?.3:.12;for(let b=0;b<bays;b++)if(r()<green){const a=lin(Ee[0],Ee[1],(b+.08+r()*.1)/bays),e=lin(Ee[0],Ee[1],(b+.62+r()*.3)/bays),q=r();fine.beam(P(a,v-.02,y+.82),P(e,v+.02,y+.86),.55+r()*.35,.36+r()*.4,'plaster',q<.12?0x9c4a6d:q<.45?0x55703a:0x3f5c2c)}}
  // A low green glass parapet stands on the roof edge. Behind it a dark service storey reaches up into the hull, with pale plant boxes and white horns.
  const crown=(u0:number,u1:number,v0:number,v1:number,y0:number,h:number,mt:any,col:number,pane:[number,number,number,number])=>{for(const[a,b]of[[[u0,v0],[u1,v0]],[[u0,v1],[u1,v1]],[[u0,v0],[u0,v1]],[[u1,v0],[u1,v1]]] as [Pt,Pt][])m.quad(P(a[0],a[1],y0),P(b[0],b[1],y0),P(b[0],b[1],y0+h),P(a[0],a[1],y0+h),mt,col,pane)};
  crown(w0(1)+1.6,W[1]-1.6,wOut(1)+.5,12,H,4.3,towerGlass,0xffffff,[1.45,4.3,2,k.seed]);crown(-2,W[1]-4,6.5,12,H,8.5,curtain,0x20292e,[2.9,4.2,.4,k.seed+2]);crown(Ee[0]+4,Ee[1]-3,18.5,26.5,HE,HE<H?12.5:8.5,curtain,0x2b3a40,[2.9,4.2,.6,k.seed+2]);
  for(const[a,b]of[[.22,.46],[.5,.6]])m.beam(P(k.L*a,5.6,H+5.6),P(k.L*b,5.6,H+5.6),2,2.6,panel,0xd2d1cb,[3,3,.3,0]);
  for(const[a,l]of[[-.045,-1],[.24,0],[.68,0],[.955,1]] as Pt[])m.beam(P(k.L*a,3.6,H+.2),P(k.L*a+l*1.6,5.2,H+9),1.3,.55,panel,0xdedcd5,[9,9,.3,0]);
  for(const e of[Ee[0]+.6,Ee[1]-.6])for(const v of[18.5,27])for(const s of[-1,1])m.bar(P(e,v,HE),P(e+s*3.4,v+1.2*(v>24?1:-1),H+8),.5,'plaster',0xe4e4df,8);
  const foot=[P(W[0],wOut(0),0),P(W[1],wOut(0),0),P(Ee[1],eo(0),0),P(Ee[0],eo(0),0)].map(p=>[p[0],p[2]] as Pt);c.world.addPoly(foot,-5,H);return foot}
function skypark(c:EastCtx,m:Model,fine:Model){const poly=building(c,'w116800998').poly;
  const west:Pt[]=[[425.6,275.8],[441.8,255.7],[465.4,222.8],[482,197.3],[500.5,163],[514.5,132.1],[528.2,96.8],[539.3,61.7],[547,32.9],[554.5,11.2],[561.4,-10.1],[571.6,-17.4]],east:Pt[]=[[455.4,299.8],[472,279],[490.3,256],[505.3,231.2],[527.2,195.6],[542.5,164.3],[556.5,132.7],[566.1,104.6],[572.7,81.7],[582.1,37],[583.5,3.8],[571.6,-17.4]];
  const near=(l:Pt[],f:number)=>{const q=curve(l,60).at[Math.round(f*60)];return[q.x,q.z] as Pt};const mid:Pt[]=[];for(let i=0;i<=14;i++){const a=near(west,i/14),b=near(east,i/14);mid.push([(a[0]+b[0])/2,(a[1]+b[1])/2])}
  const N=110,cv=curve(mid,N),L=cv.L;
  // Half widths from the map outline, measured square to the centre line; the two ends close to a point.
  const st=cv.at.map((q,i)=>{const n:Pt=[-q.tz,q.tx],p:Pt=[q.x,q.z];let a=exit(p,[-n[0],-n[1]],poly),b=exit(p,n,poly);const s=i/N;if(i===0||i===N)a=b=.05;const e=s<.03?Math.sqrt(cl(1-(1-s/.03)**2)):1;a=Math.min(a,24)*lin(.55,1,e);b=Math.min(b,24)*lin(.55,1,e);const nose=s>.64?Math.pow(cl(1-((s-.64)/.36)**1.9),.7):1;return{...q,n,a,b,d:lin(2,12.4,nose)*lin(.72,1,e)}});
  // The map outline stops about 13 m short of the prow: Arup gives a 66.5 m overhang, and a dated photo from the west agrees.
  const end=st[N];st.forEach((q,i)=>{const k=13*Math.pow(cl((i/N-.78)/.22),1.4);q.x+=end.tx*k;q.z+=end.tz*k});
  const lip=1.5,at=(i:number,v:number,y:number):V3=>{const s=st[i];return[s.x+s.n[0]*v,y,s.z+s.n[1]*v]};
  m.surf(N,22,(u,v)=>{const i=Math.round(u*N),s=st[i],th=Math.PI*v,k=Math.cos(th),w=(s.b+s.a)/2,o=(s.b-s.a)/2;return at(i,o+w*Math.sign(k)*Math.pow(Math.abs(k),.9),DECK-lip-s.d*Math.pow(Math.sin(th),.78))},panel,0xa8aeb6,{uv:(u,v)=>[u*L,v*46],pane:[2.4,2.4,1.1,.9]});
  buildSkyPark(c,m,fine,st,DECK,lip)
}
import * as T from 'three';
export function water(poly:Pt[],y:number){const s=new T.Shape(poly.map(p=>new T.Vector2(p[0],-p[1])));return new T.ShapeGeometry(s).rotateX(-Math.PI/2).translate(0,y,0)}
/** Back-of-house block: ribbon windows between floor bands and fins, louvred plant rooms and shutters at the street, and a roof full of chillers. */
function annexe(c:EastCtx,m:Model,f:Model,p:Pt[]){let A=0;for(let i=0;i<p.length;i++){const a=p[i],b=p[(i+1)%p.length];A+=a[0]*b[1]-b[0]*a[1]}const s=A>0?1:-1,r=c.rand(977);
  for(let i=0;i<p.length;i++){const a=p[i],b=p[(i+1)%p.length],l=Math.hypot(b[0]-a[0],b[1]-a[1]);if(l<1.5)continue;const u:Pt=[(b[0]-a[0])/l,(b[1]-a[1])/l],n:Pt=[u[1]*s,-u[0]*s],P=(t:number,o:number,y:number):V3=>[a[0]+u[0]*t+n[0]*o,G+y,a[1]+u[1]*t+n[1]*o],ry=Math.atan2(n[0],n[1]);
    m.beam(P(-.2,.0,15.75),P(l+.2,.0,15.75),.45,1.0,'plaster',0xd3d1c8);m.beam(P(0,.25,3.95),P(l,.25,3.95),.7,.35,'plaster',0xbdbbb1);
    for(const y of[5,8.6,12.2]){m.quad(P(.35,.06,y),P(l-.35,.06,y),P(l-.35,.06,y+1.75),P(.35,.06,y+1.75),curtain,0x20282c,[1.5,1.75,.35,i*7+y]);f.beam(P(.1,.2,y-.1),P(l-.1,.2,y-.1),.4,.16,'plaster',0xdad8cf);f.beam(P(.1,.28,y+1.86),P(l-.1,.28,y+1.86),.56,.1,'metal',0x8b9091)}
    const k=Math.max(1,Math.round(l/3));for(let j=0;j<=k;j++){const q=P(l*j/k,.16,4.1);f.box(.14,11.2,.44,'plaster',0xcfcdc4,{x:q[0],y:q[1],z:q[2],ry})}
    for(let j=0;j<Math.floor(l/6);j++){const t=(j+.5)*l/Math.floor(l/6),w=2+r()*1.1,sh=r()<.45,q=P(t,.05,0);f.box(w*1.6,3.1,.08,'metal',sh?0x7f8584:0x4a5052,{x:q[0],y:q[1],z:q[2],ry});for(let e=0;e<(sh?14:11);e++){const g=P(t,.11,.2+e*(sh?.21:.26));f.box(w*1.56,.05,.06,'metal',sh?0x949a98:0x676d6e,{x:g[0],y:g[1],z:g[2],ry})}}}
  // Roof: chillers in two rows on a steel grid, ducts, tanks, a lift house, all greyed by the weather.
  const mid=(z:number)=>z<-60?577:z<0?lin(577,570,(z+60)/60):lin(570,563,z/25),Y=G+15.3;for(let i=0;i<13;i++){const z=-86+i*7.4,x=mid(z);for(const e of[-1,1]){if(r()<.12)continue;const X=x+e*3.6,g=[0xb9bcb6,0xa7aba6,0xc4c5be][r()*3|0];m.box(3.1,2.5,5.2,'metal',g,{x:X,y:Y+.7,z});f.box(3.14,1.2,4.9,'metal',0x3d4445,{x:X,y:Y+1,z});for(const q of[-1.25,1.25]){f.cyl(.98,.98,.42,'metal',0x9da19c,{x:X,y:Y+3.2,z:z+q},16);f.cyl(.88,.88,.04,'metal',0x23282a,{x:X,y:Y+3.6,z:z+q},16)}for(const q of[-2.2,2.2])f.box(3.3,.7,.16,'metal',0x6b7071,{x:X,y:Y,z:z+q})}
    if(i<12){const z1=z+7.4;f.beam([mid(z)-.4,Y+.75,z],[mid(z1)-.4,Y+.75,z1],.55,.5,'metal',0xaeb3b0);for(const o of[.35,.6])f.bar([mid(z)+o,Y+.6,z],[mid(z1)+o,Y+.6,z1],.1,'metal',o<.5?0x4d6a58:0x7b8180,7)}}
  m.box(6,3.4,7,'plaster',0xcbc9bf,{x:564,y:Y,z:20});m.box(6.3,.25,7.3,'plaster',0xb9b7ad,{x:564,y:Y+3.4,z:20});f.box(1,2.1,.06,'metal',0x565d5f,{x:564,y:Y,z:16.45});for(const e of[-1.6,1.6])m.cyl(1.35,1.35,2.6,'metal',0xb4b8b2,{x:565+e,y:Y+.3,z:29},16)}
export function buildMBS(c:EastCtx){const m=new Model(c.root,'mbs'),f=new Model(c.root,'mbs-fine');for(const k of TOWERS)tower(c,m,f,k);skypark(c,m,f);
  // Glazed halls that join the towers at the foot, and the long lobby block north of tower 3.
  const hall=(id:string,h0:number,h1:number)=>{const p=building(c,id).poly,cx=p.reduce((s,q)=>s+q[0],0)/p.length,x0=Math.min(...p.map(q=>q[0])),x1=Math.max(...p.map(q=>q[0]));const hy=(q:Pt)=>G+lin(h1,h0,(q[0]-x0)/(x1-x0));for(let i=0;i<p.length;i++){const a=p[i],b=p[(i+1)%p.length];m.quad([a[0],G-.5,a[1]],[b[0],G-.5,b[1]],[b[0],hy(b),b[1]],[a[0],hy(a),a[1]],towerGlass,0xc6d0d2,[2.6,3.6,4,cx%50])}
    const s=new T.Shape(p.map(q=>new T.Vector2(q[0],-q[1])));const g=new T.ShapeGeometry(s).rotateX(-Math.PI/2),a=g.attributes.position;for(let i=0;i<a.count;i++)a.setY(i,hy([a.getX(i),a.getZ(i)]));g.computeVertexNormals();const u=new Float32Array(a.count*2);for(let i=0;i<a.count;i++){u[i*2]=a.getX(i);u[i*2+1]=a.getZ(i)}g.setAttribute('uv',new T.BufferAttribute(u,2));m.add(g,towerGlass,0xc6d0d2,{pane:[2.6,2.7,4,cx%50]});c.world.addPoly(p,-5,h0)};
  hall('w827847308',14,20);hall('w827847309',11,16);
  const lob=building(c,'w172482919').poly;m.prism(lob,G-.5,G+15,panel,0xc9c8c2,[3,3.75,.15,0]);m.prism(lob,G+15,G+15.3,'concrete',0x8f8f89);c.world.addPoly(lob,-5,22);annexe(c,m,f,lob);
  m.flush();f.flush({noMirror:true,cast:false})}
