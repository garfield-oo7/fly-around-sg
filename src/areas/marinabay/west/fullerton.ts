import * as T from 'three';
import type {Ctx} from '../../../core/types';
import {prism} from '../../../core/batch';import {dist} from '../../../core/geo';
import {Frame,floodMat,glow,lit,paneMat} from './util';import {doric,moulding,outset,ringOf,sash,wallFrame} from './classic';
const STONE=0xb3b8b7,PALE=0xc3c7c5,WHITE=0xd0d3d1,TILE=0x6a4637;
/** The Fullerton Hotel, 1928: rusticated base, giant Doric colonnades, heavy cornice, clay roof, pale set-back floors, two turrets at the north porch. */
export function fullerton(c:Ctx){const S=floodMat(),B=c.batch,g=2.5;
  const P=ringOf([[-305.4,-187.2],[-308.2,-192.5],[-316.7,-197.2],[-335.1,-197.8],[-340.8,-191.7],[-361.7,-156.3],[-365.9,-149.7],[-365.8,-135.2],[-361.5,-127.7],[-345.5,-86.6],[-338.8,-74],[-314,-73.9],[-310.7,-84],[-306.2,-114]]);
  const base=7,cap=18.6,top=21.4,attic=25;
  // Base courses with deep horizontal joints.
  const rust:[number,number][]=[[.7,-.4],[.7,.95],[.5,1.1]];for(let y=1.1;y<5.9;y+=.62)rust.push([.5,y+.55],[.41,y+.57],[.41,y+.6],[.5,y+.62]);rust.push([.5,6.3],[.62,6.4],[.85,6.62],[.85,6.95],[.0,7.02]);B.add(lit(moulding(P,g,rust),.17,.1,0),S,STONE);
  // Entablature, cornice, attic and its parapet.
  B.add(lit(moulding(P,g+cap,[[-.3,0],[.22,0],[.22,.62],[.3,.66],[.3,.74],[.2,.8],[.2,1.55],[.34,1.62],[.42,1.78],[.7,1.86]]),.26,.1),S,PALE);B.add(lit(moulding(P,g+cap,[[.7,1.86],[1.25,2.02]]),.62,.1),S,PALE);B.add(lit(moulding(P,g+cap,[[1.25,2.02],[1.32,2.34],[1.45,2.42],[1.45,2.62],[-.5,2.8]]),.16,.1),S,PALE);
  B.add(lit(moulding(P,g+top,[[-.5,0],[-.5,.3],[-.6,.36],[-.6,3.1],[-.35,3.2],[-.05,3.32],[-.05,3.6],[-1,3.66]]),.24,.1,1),S,STONE);
  // Dentils under the cornice.
  for(let i=0;i<P.length;i++){const a=P[i],b=P[(i+1)%P.length],{F,L}=wallFrame(c,a,b,g+cap);for(let x=-L/2+.4;x<L/2;x+=.75)F.box(.34,.2,.28,S,PALE,{x,y:1.62,z:-.46,f:.5,hue:.1},false)}
  // Clay roof with dormers, then the pale floors added above and set back.
  B.add(lit(moulding(P,g+attic,[[-.9,0],[-5.2,3.1]]),.12),'tile',TILE);const up=outset(P,-5.2);B.add(lit(prism(up,g+attic+3.1,g+attic+3.4),.1),S,WHITE);
  const pent=outset(P,-6.6);B.add(lit(moulding(pent,g+attic+3.2,[[0,0],[0,3],[.25,3.1],[.25,3.45],[.05,3.5],[.05,3.9],[-.3,3.9]]),.10,.12),S,WHITE);B.add(lit(prism(outset(P,-6.8),g+attic+6.4,g+attic+6.9),.1),S,0xaeb0ab);
  const crown=outset(P,-11);B.add(lit(moulding(crown,g+attic+6.8,[[0,0],[0,2.5],[.35,2.6],[.35,2.95],[-.4,3]]),.09,.12),S,WHITE);B.add(lit(prism(outset(P,-11.3),g+attic+9.5,g+attic+9.7),.05),S,0x9b9d98);
  for(const[ring,y,h,w]of[[pent,g+attic+3.9,1.6,1.3],[crown,g+attic+7.4,1.3,1.2]] as const)for(let i=0;i<ring.length;i++){const a=ring[i],b=ring[(i+1)%ring.length];if(dist(a,b)<6)continue;const{F,L}=wallFrame(c,a,b,y),n=Math.floor(L/3.1);for(let k=0;k<n;k++)F.add(new T.PlaneGeometry(w,h).rotateY(Math.PI),paneMat(),(k*5+i)%7<3?0xd89a4e:0x0a0b0c,{x:(k+.5-n/2)*L/n,y:h/2,z:-.03},false)}
  // The set-back floors have no wash of their own: narrow lamps on the ledge between the windows each throw one flare up the wall ("Singapore (2026) - 251").
  for(const[ring,y,h,e]of[[pent,g+attic+3.2,3,2],[crown,g+attic+6.8,2.5,3]] as const)for(let i=0;i<ring.length;i++){const a=ring[i],b=ring[(i+1)%ring.length];if(dist(a,b)<6)continue;const{F,L}=wallFrame(c,a,b,y),n=Math.floor(L/3.1);for(let k=e-1;k<n;k+=e){const G=new T.BufferGeometry().copy(new T.PlaneGeometry(1.7,h,6,6).rotateY(Math.PI)),p=G.attributes.position.array,s=.75+.5*((k*7+i*3)%5)/4;F.add(lit(G,q=>{const u=p[q*3+1]+h/2,w=.16+.16*u;return .10+1.7*s*Math.exp(-u/1.1-(p[q*3]/w)**2*.5)},.32),S,WHITE,{x:(k-n/2)*L/n,y:h/2,z:-.035},false);F.box(.22,.14,.2,'metal',0x2c2a26,{x:(k-n/2)*L/n,z:-.2},false)}}
  let seed=1;const H_=cap-base,/* Lamps stand at the foot of each column ("Singapore (2026) - 313", 23 Nov 2026): peach light, hot at the base, a quarter of it left at the capital. */up_=(y:number)=>.36+1.5*Math.exp(-y/3.0),COL=lit(doric(H_-.02,.86).clone(),0,.1);{const p=COL.attributes.position,q=COL.attributes.uv;for(let i=0;i<p.count;i++)q.setX(i,q.getX(i)+.36+1.45*Math.exp(-p.getY(i)/5.2))}
  P.forEach((a,i)=>{const b=P[(i+1)%P.length],{F,L}=wallFrame(c,a,b,g),long=L>25,end=long?6.2:0;
    // attic windows, base windows
    const n=Math.max(1,Math.round((L-1.5)/4.9)),bay=L/n;for(let k=0;k<n;k++){const x=(k+.5)*bay-L/2;if(L>4){sash(F,x,top+.95,.6,{w:1.25,h:1.55,ny:2,sill:true,glow:.4},STONE,.24,++seed);sash(F,x,1.9,-.5,{w:1.35,h:3.3,ny:4,glow:.6},STONE,.16,++seed)}}
    const wall=(x0:number,x1:number,z:number,f:number)=>{const G=new T.BufferGeometry().copy(new T.PlaneGeometry(x1-x0,H_,1,8).rotateY(Math.PI)),p=G.attributes.position.array;return F.add(lit(G,i=>f*up_(p[i*3+1]+H_/2),.1,1),S,STONE,{x:(x0+x1)/2,y:(cap+base)/2,z})};
    const wins=(x:number,z:number)=>{sash(F,x,base+.9,z,{w:1.45,h:3.5,nx:2,ny:4,hood:2,glow:.7},STONE,.42,++seed);sash(F,x,base+5.7,z,{w:1.45,h:2.2,ny:3,glow:.5},STONE,.42,++seed);sash(F,x,base+8.9,z,{w:1.3,h:1.5,ny:2,glow:.4},STONE,.42,++seed)};
    if(!long){wall(-L/2,L/2,0,.6);if(L>4)for(let k=0;k<n;k++)wins((k+.5)*bay-L/2,0);return}
    for(const s of[-1,1]){const x0=s*L/2,x1=s*(L/2-end);wall(Math.min(x0,x1),Math.max(x0,x1),0,.6);wins((x0+x1)/2,0);for(const e of[.55,end-.55])F.box(.95,cap-base,.3,S,PALE,{x:s*(L/2-e),y:base,z:-.12,f:.5,hue:.1});F.add(lit(new T.PlaneGeometry(2.9,cap-base).rotateY(s>0?-Math.PI/2:Math.PI/2),1.2),S,STONE,{x:x1,y:(cap+base)/2,z:1.45,f:1.2})}
    const w=L-end*2,m=Math.round(w/4.9),bw=w/m,dz=2.9;/* the loggia behind them stays dark, so each column stands out */wall(-w/2,w/2,dz,.30);for(let k=0;k<m;k++)wins((k+.5)*bw-w/2,dz);
    F.add(new T.PlaneGeometry(w,dz+.3).rotateX(Math.PI/2),S,PALE,{y:cap,z:dz/2,f:.34,hue:.1});F.add(new T.PlaneGeometry(w,dz+.8).rotateX(-Math.PI/2),S,0x84867f,{y:base+.02,z:dz/2-.3,f:.9,hue:.1});
    for(let k=0;k<=m;k++){const x=k*bw-w/2+(k===0?.75:k===m?-.75:0);F.add(COL,S,PALE,{x,y:base,z:.55});if(k<m)F.box(bw-2.1,.9,.16,'metal',0x3c3f3e,{x:(k+.5)*bw-w/2,y:base,z:.5,s:[1,.08,1]},false);
      // lamps at the foot of each column
      F.box(.34,.16,.34,'metal',0x2c2a26,{x,y:base+.05,z:-.62},false)}
    for(let k=0;k<m*2;k++)F.box(.07,.95,.07,S,PALE,{x:(k+.5)*w/m/2-w/2,y:base,z:-.35},false)});
  // North porch: two pairs of columns on a high base, under its own entablature.
  {const F=new Frame(c,-325.9,g,-197.6,0);F.box(13.4,base,3.6,S,STONE,{z:-1.7,f:.23,hue:.1,k:1});F.box(14,.4,4.1,S,PALE,{y:base-.4,z:-1.8,f:.23,hue:.1});for(const s of[-1,1])for(const d of[2.9,5.6]){F.add(COL,S,PALE,{x:s*d,y:base,z:-2.55})}
    F.box(13.6,1.75,3.9,S,PALE,{y:cap,z:-1.75,f:.36,hue:.1});F.box(15,.55,4.8,S,PALE,{y:cap+1.9,z:-1.9,f:.63,hue:.1});F.box(13.2,1.1,3.2,S,STONE,{y:cap+2.45,z:-1.5,f:.23,hue:.1});F.add(new T.PlaneGeometry(13,3.4).rotateX(Math.PI/2),S,PALE,{y:cap-.03,z:-1.8,f:1.08,hue:.1});
    F.add(new T.PlaneGeometry(3,5.2).rotateY(Math.PI),paneMat(),0xf0ae5c,{y:base+2.6,z:-.12},false);for(const x of[-.7,0,.7])F.box(.06,5.2,.08,'plaster',0xdedcd2,{x,y:base,z:-.16},false);F.bar([0,cap-.1,-2],[0,cap-2.4,-2],.03,'metal',0x2f2b26);for(let i=0;i<4;i++)F.add(new T.SphereGeometry(.24,10,8),'emissive',0xffd38a,{x:Math.cos(i*1.57)*.55,y:cap-2.6,z:-2+Math.sin(i*1.57)*.55},false)
    F.add(new T.PlaneGeometry(2.6,3.6).rotateY(Math.PI),paneMat(),0xf0ae5c,{y:1.9,z:-3.53},false)}
  // Corner turrets with lit eaves.
  for(const[x,z,h]of[[-311.4,-189.6,.18],[-337.2,-190.2,-.45]]){const F=new Frame(c,x,g+top,z,h);F.box(7,4.8,7,S,STONE,{f:.34,hue:.1,k:1});F.box(8.2,.5,8.2,S,PALE,{y:4.7,f:.41,hue:.1});F.box(6.2,2.5,6.2,S,PALE,{y:5.2,f:.50,hue:.1});for(let q=0;q<4;q++){const G=new Frame(c,x,g+top,z,h+q*Math.PI/2);sash(G,0,1.4,-3.52,{w:1.6,h:2.4,glow:.8},STONE,.32,q);for(let k=-1;k<=1;k++){G.box(1.3,1.1,.1,S,0x6d6f69,{x:k*1.7,y:5.9,z:-3.14,f:.81,hue:.1});for(const e of[-1,1])G.box(1.5,.12,.08,S,PALE,{x:k*1.7,y:6.4,z:-3.22,rz:e*.7,f:.63,hue:.1},false)}}
    F.box(8.8,.16,8.8,S,PALE,{y:7.7,f:1.35,hue:.1});F.add(new T.ConeGeometry(6.4,1.7,4,1).rotateY(Math.PI/4),'tile',TILE,{y:8.7})}
  // Cupola and flagpole on the bay side.
  {const F=new Frame(c,-322,g+attic+9.6,-128,Math.PI/2);F.box(9,2.6,7,S,WHITE,{f:.5,hue:.1});F.box(10,.35,8,S,PALE,{y:2.6,f:.36,hue:.1});F.box(5.4,1.7,4.6,'glass',0x3c4a50,{y:2.95});F.box(6,.25,5.2,S,WHITE,{y:4.65,f:.41,hue:.1});F.bar([0,4.9,0],[0,13,0],.07,'metal',0xd5d8d8);F.box(2.7,.9,.03,'fabric',0xc22a2a,{x:1.38,y:12});F.box(2.7,.9,.03,'fabric',0xe9e7e1,{x:1.38,y:11.1})}
  // Low wing and terrace towards the bay.
  {const W=ringOf([[-306.1,-114.5],[-300,-114.5],[-299.8,-119.8],[-291.1,-119.8],[-287.2,-130.6],[-286.7,-142.1],[-287.8,-151.3],[-291.2,-158.8],[-299.4,-158.9],[-299.3,-164.5],[-304.8,-164.5]]);B.add(lit(moulding(W,g,[[.3,-.4],[.3,.9],[.12,1],[.12,4.9],[.4,5.05],[.55,5.3],[.55,5.6],[-.1,5.65],[-.1,6.5],[-.45,6.5],[-.45,5.6]]),.22,.25,1),S,STONE);B.add(lit(prism(W,g+5.4,g+5.62),.1),S,0x8d8f89);W.forEach((a,i)=>{const b=W[(i+1)%W.length],{F,L}=wallFrame(c,a,b,g);const n=Math.floor(L/3.4);for(let k=0;k<n;k++)sash(F,(k+.5-n/2)*L/n,1.2,-.12,{w:1.9,h:3.1,nx:3,ny:3,glow:.9},STONE,.6,k+i)})}
  const s=c.kit.signs;s.text('THE FULLERTON HOTEL',{x:-311.6,y:g+attic+8.3,z:-140,h:Math.PI/2+.02,size:1.9,color:0xd8a83c,font:'serif',glow:1});s.text('THE FULLERTON HOTEL',{x:-344.4,y:g+attic+5,z:-170.6,h:-1.04,size:1.5,color:0xd8a83c,font:'serif',glow:1});s.text('THE FULLERTON HOTEL',{x:-325.9,y:g+5.6,z:-201.3,h:0,size:.5,color:0xd8a83c,font:'serif',glow:.8});
  // Palms before the colonnade.
  for(let z=-182;z<-86;z+=8.5)if(z<-166||z>-112)c.kit.veg.add('fanpalm',-299.5+(z>-112?-3.5*(z+112)/26:0),z,{h:6.5});for(const t of[.15,.4,.65,.9])c.kit.veg.add('fanpalm',-344.6-20.9*t,-194+35.4*t,{h:6});
  for(let z=-184;z<-78;z+=9)glow(c,-300,z,13,0xffb868,.5);for(let i=0;i<5;i++)glow(c,-345-4.6*i,-192+8*i,12,0xffb868,.5);glow(c,-326,-204,16,0xffb868,.8);c.world.addPoly(c.data.buildings.find(b=>b.id==='w46595395')!.poly,g-3,g+37)}
