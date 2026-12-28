import * as T from 'three';
import type {Ctx,Pt,V3} from '../../../core/types';
import {area as ringArea,centroid,clamp,along,dist,lerp,offsetLine,mulberry,smooth} from '../../../core/geo';import {mountPlaces} from '../../../kit/mount';
import {Frame,curve,floodMat,glow,lit,paneMat,quads,skin} from './util';import {moulding,outset,ringOf} from './classic';import {circle,guard,sweepHard,apron} from './line';import {pit} from './park';import {Dots} from '../lamps';
const g=2.5;
interface Dome{poly:Pt[];/** Long axis, from the low end to the high end of the rim. */from:Pt;to:Pt;rim:[number,number];H:number;crest:number;/** Where along the axis the shades turn. */split:number}
/** One shell: arches across a long axis, wrapped in glass, with a folded aluminium shade on every cell. */
function shell(c:Ctx,D_:Dots,D:Dome,seed:number){const S=floodMat(),L=dist(D.from,D.to),ux=(D.to[0]-D.from[0])/L,uz=(D.to[1]-D.from[1])/L,P=outset(ringOf(D.poly),-3.2);
  // Width of the plan on each side of the axis, station by station, eased so the ends close round.
  const cut=(s:number)=>{const x=D.from[0]+ux*s,z=D.from[1]+uz*s;let a=0,b=0;for(let i=0;i<P.length;i++){const p=P[i],q=P[(i+1)%P.length],dp=(p[0]-x)*ux+(p[1]-z)*uz,dq=(q[0]-x)*ux+(q[1]-z)*uz;if(dp<0===dq<0)continue;const k=dp/(dp-dq),o=-(lerp(p[0],q[0],k)-x)*uz+(lerp(p[1],q[1],k)-z)*ux;a=Math.min(a,o);b=Math.max(b,o)}return[a,b]};
  const ns=Math.round(L/1.75),st=Array.from({length:ns+1},(_,i)=>{const k=i/ns,s=L*(.5-.5*Math.cos(Math.PI*(.02+.96*k)))*.55+L*k*.45;return s}),raw=st.map(cut);const W=raw.map((_,i)=>{let a=0,b=0,n=0;for(let j=-2;j<=2;j++){const q=raw[clamp(i+j,0,ns)];a+=q[0];b+=q[1];n++}const e=Math.sqrt(clamp(Math.min(st[i],L-st[i])/9,0.02,1));return[a/n*lerp(.9,1,e),b/n*lerp(.9,1,e)]});
  const rimY=(s:number)=>lerp(D.rim[0],D.rim[1],smooth(-.05,1,s/L)),topY=(s:number)=>{const k=s/L,q=k<D.crest?1-Math.pow(1-k/D.crest,2.6):1-Math.pow((k-D.crest)/(1-D.crest),2.7);return lerp(rimY(s)+1.5,D.H,Math.pow(clamp(q,0,1),.62))};
  const na=56,pt=(i:number,b:number):V3=>{i=clamp(i,0,ns);const i0=Math.floor(i),f=i-i0,i1=Math.min(ns,i0+1),s=lerp(st[i0],st[i1],f),w0=lerp(W[i0][0],W[i1][0],f),w1=lerp(W[i0][1],W[i1][1],f),m=(w0+w1)/2,h=(w1-w0)/2,a=Math.PI*(1-clamp(b,0,1)),co=Math.cos(a),si=Math.sin(a),x=Math.sign(co)*Math.pow(Math.abs(co),.86),y=Math.pow(si,.9),bul=1+.035*Math.sin(a*2)**2,o=m+x*h*bul,Y=lerp(rimY(s),topY(s),y);return[D.from[0]+ux*s-uz*o,g+Y,D.from[1]+uz*s+ux*o]};
  const rows=Array.from({length:ns+1},(_,i)=>Array.from({length:na+1},(_,j)=>pt(i,j/na)));c.batch.add(skin(rows),paneMat(),0x5c4a22);
  // Shades. Tip direction and lift change across the shell, so one side reads silver and the other shows dark glass.
  const q:number[]=[],co:number[]=[],A=new T.Vector3(),B=new T.Vector3(),N=new T.Vector3(),lum=new T.Color(0xc6c9c6),dim=new T.Color(0x9aa19c),cl=new T.Color(),r=mulberry(seed);const cen=centroid(P);
  for(let j=0;j<na;j++)for(let i=0;i<ns;i++){const I=i+(j%2?.5:0);if(I+.5>ns)continue;const b=(j+.5)/na,L0=pt(I-.5,b),R0=pt(I+.5,b),up=b<.5?1:-1,T0=pt(I,b+up*1.0/na),B0=pt(I,b-up*1.0/na);A.set(R0[0]-L0[0],R0[1]-L0[1],R0[2]-L0[2]);const cell=A.length();if(cell<.25)continue;B.set(T0[0]-B0[0],T0[1]-B0[1],T0[2]-B0[2]);N.crossVectors(A,B).normalize();if(N.x*(L0[0]-cen[0])+N.z*(L0[2]-cen[1])+N.y*8<0)N.negate();
    const k=I/ns,turned=k>D.split,hi=smooth(.15,.75,Math.sin(Math.PI*b));const lift=(turned?lerp(.62,1.02,hi):lerp(.3,.74,hi))*Math.min(cell,1.9),drop=turned?lerp(.05,-.12,hi):lerp(.62,.42,hi);const cx=(L0[0]+R0[0])/2,cy=(L0[1]+R0[1])/2,cz=(L0[2]+R0[2])/2,tip:V3=[cx-B.x*.5*drop+N.x*lift,cy-B.y*.5*drop+N.y*lift,cz-B.z*.5*drop+N.z*lift];const t:V3=[lerp(cx,T0[0],.98)+N.x*.05,lerp(cy,T0[1],.98)+N.y*.05,lerp(cz,T0[2],.98)+N.z*.05];
    q.push(...t,...L0,...tip,...t,...tip,...R0);cl.copy(turned?dim:lum).multiplyScalar(.9+.2*r());for(let m=0;m<6;m++)co.push(cl.r,cl.g,cl.b)}
  const G=new T.BufferGeometry();G.setAttribute('position',new T.Float32BufferAttribute(q,3));G.setAttribute('color',new T.Float32BufferAttribute(co,3));G.computeVertexNormals();c.batch.add(lit(G,.34,.3),S,0xffffff);
  // Points of light on the upper nodes.
  // Close rows of white points over the crest, one sparse row half-way down each side ("Singapore (2026) - 300" and "- 303", 23 Nov 2026, 20:43 and 20:46).
  for(let j=2;j<na-1;j++){const b=j/na,top=Math.sin(Math.PI*b);if(top<.84&&j!==9&&j!==na-9)continue;for(let i=2+j%2;i<ns-1;i+=top<.84?3:2){const p=pt(i,b);D_.add(p[0],p[1]+1.05,p[2],top<.84?0xffe9c0:0xeaf0ff,top<.84?-.24:-.22,'theatre')}}
  // Rim loop, white eave and its soffit.
  const rim=[...rows.map(w=>w[0]),...rows.slice().reverse().map(w=>w[na])],loop=rim.map(p=>[p[0],p[2]] as Pt),out=outset(ringArea(loop)>0?loop:loop.slice().reverse(),3.4),o2=ringArea(loop)>0?out:out.slice().reverse();const ring=rim.map((p,i)=>[[p[0],p[1]+.15,p[2]],[o2[i][0],p[1]-.05,o2[i][1]],[o2[i][0],p[1]-.4,o2[i][1]],[lerp(p[0],cen[0],.05),p[1]-.75,lerp(p[2],cen[1],.05)]] as V3[]);ring.push(ring[0]);c.batch.add(lit(skin(ring),.7,.35),S,0xdcddd9);
  return{rim,out:o2,cen}}
const CONCERT:Pt[]=[[-50,-469.1],[-45.6,-474],[-42.9,-481.9],[-43,-488.9],[-47,-501.7],[-51.1,-509.8],[-56.8,-517.2],[-62.1,-520],[-69.8,-519.9],[-117.7,-508.4],[-124.1,-505.2],[-128.6,-502.9],[-135,-494.5],[-138.3,-486.1],[-138.8,-475.6],[-135.8,-463.7],[-131.6,-457.3],[-123.8,-449.8],[-119.6,-448.1],[-113.3,-446.7],[-104.5,-447.3],[-98.2,-449.2],[-89.1,-453.2],[-77,-458.8]];
const THEATRE:Pt[]=[[-64.8,-532.6],[-62,-527.5],[-55.8,-523.5],[-47,-522.4],[-35.8,-524.7],[-26.3,-528.8],[-17.2,-535],[-12.4,-542.6],[-12.3,-548.9],[-20.8,-582.4],[-27.8,-606],[-32.1,-616.1],[-38.8,-622.4],[-48.1,-627.5],[-57.4,-629.2],[-68,-627.3],[-76,-623.9],[-82.7,-616.5],[-86.9,-609.4],[-90.5,-600.7],[-90.4,-591.1],[-87.5,-584.9],[-83.9,-576.8]];
/** Esplanade, Theatres on the Bay: two spiked shells, the glass foyer behind Y columns, sails over the Outdoor Theatre. */
export function esplanade(c:Ctx){const S=floodMat(),B=c.batch;
  const D=new Dots(),a=shell(c,D,{poly:CONCERT,from:[-137.4,-471.3],to:[-44.6,-496.7],rim:[5.6,15.5],H:35,crest:.42,split:.52},11);shell(c,D,{poly:THEATRE,from:[-61.7,-627.9],to:[-33.8,-523.6],rim:[9,14],H:35,crest:.45,split:.46},12);
  // Foyer: set-back glass wall with thin frames, stone piers and white Y columns under the eave.
  for(const P of[CONCERT,THEATRE]){const w=outset(ringOf(P),-9);w.forEach((p,i)=>{const q=w[(i+1)%w.length],l=dist(p,q);if(l<.6)return;const m=Math.max(1,Math.round(l/2.4));for(let k=0;k<m;k++){const u:Pt=[lerp(p[0],q[0],k/m),lerp(p[1],q[1],k/m)],v:Pt=[lerp(p[0],q[0],(k+1)/m),lerp(p[1],q[1],(k+1)/m)],H=P===CONCERT?lerp(7.5,16.5,clamp((u[0]+140)/98,0,1)):13;B.add(quads([[[u[0],g,u[1]],[u[0],g+H,u[1]],[v[0],g+H,v[1]],[v[0],g,v[1]]]]),paneMat(),0xd6a050);B.bar([u[0],g,u[1]],[u[0],g+H,u[1]],.05,'metal',0x3e5a50,5);for(let y=3;y<H;y+=3)B.bar([u[0],g+y,u[1]],[v[0],g+y,v[1]],.035,'metal',0x3e5a50,4)}});c.world.addPoly(w,g-2,g+30);}
  {let d=0,next=2;const R=a.rim,O=a.out;for(let i=1;i<R.length;i++){d+=dist(O[i-1],O[i]);if(d<next)continue;next=d+8.6;const p:Pt=[lerp(O[i][0],R[i][0],.45),lerp(O[i][1],R[i][2],.45)],y=R[i][1]-.45,z=p[1];if(z<-506||p[0]>-46&&z<-478)continue;const t:Pt=[O[i][0]-O[i-1][0],O[i][1]-O[i-1][1]],l=Math.hypot(...t)||1,ux=t[0]/l,uz=t[1]/l,yk=g+Math.max(1.6,(y-g)*.36);B.add(lit(new T.BoxGeometry(1.15,yk-g,.95),.8,.15,1),S,0x9c7f70,{x:p[0],y:(yk+g)/2,z:p[1],h:Math.atan2(ux,-uz)+Math.PI/2});for(const s of[-1,1]){const w=2.9;const e:V3=[p[0]+ux*w*s,y,p[1]+uz*w*s],b:V3=[p[0]+ux*.18*s,yk,p[1]+uz*.18*s];const f=Math.hypot(e[0]-b[0],e[1]-b[1],e[2]-b[2]);const m=new T.Matrix4().compose(new T.Vector3((e[0]+b[0])/2,(e[1]+b[1])/2,(e[2]+b[2])/2),new T.Quaternion().setFromUnitVectors(new T.Vector3(0,1,0),new T.Vector3(e[0]-b[0],e[1]-b[1],e[2]-b[2]).normalize()),new T.Vector3(1,1,1));B.add(lit(new T.CylinderGeometry(.24,.34,f,8),.9,.4),S,0xe2e3e0,{m})}c.world.addPost(p[0],p[1],.75,g-1,g+12);glow(c,p[0],p[1],9,0xffc87e,.6)}}
  // Curved stone blocks between the domes: slim dark roofs with a deep overhang.
  {const bow:Pt[]=ringOf([[-79.6,-453.5],[-74,-447.8],[-64.2,-447.1],[-54.1,-444.3],[-43.6,-445.4],[-34.1,-450.3],[-26.7,-458.7],[-23.3,-468.7],[-22.8,-472.7],[-45.6,-474],[-50,-469.1],[-77,-458.8]]);B.add(lit(moulding(outset(bow,1.2),g+13.4,[[-1.4,-.5],[1.6,.2],[1.7,.45],[1.6,.55],[-4,1.1]]),.35,.3),'metal',0x4a4c4e);B.add(lit(moulding(outset(bow,.06),g+4.6,[[0,0],[.35,.05],[.35,.3],[0,.36]]),.7,.15),S,0xc2ab9b)}
  // Waterfront: capping stone, a round light every 3 m, benches, trees in the grass strips, kiosks with their real names.
  outdoor(c);const e0:Pt[]=[[-153,-428.6],[-144,-429.1]],edge:Pt[]=[[-130.5,-429.8],[-110.7,-431.5],[-30.5,-428.6]],e2:Pt[]=[[34.8,-425.2],[76.8,-422.7],[146.1,-419.4]];
  for(const e of[e0,edge,e2]){B.add(lit(sweepHard(e,g,[[-.45,-.2],[-.45,.42],[.42,.42],[.42,-3.4]]),.3,.45,1),S,0x9b9c98);for(const p of along(e,3,1.5)){B.add(new T.SphereGeometry(.13,10,6,0,6.3,0,1.6),'emissive',0xfff0d8,{x:p.x,y:g+.42,z:p.z},{cast:false});D.add(p.x,g+.5,p.z+.3,0xffeed2,.34);glow(c,p.x,p.z-1.2,5,0xffeccc,.42)}guard(c,e,g,1);const a=offsetLine(e,-.4),b=offsetLine(e,-4.2);for(let i=1;i<e.length;i++)apron(c,[a[i-1],a[i],b[i],b[i-1]],[g,g,null,null])}
  c.root.add(D.bake(()=>(c.env.scene.fog as T.FogExp2).density));
  for(const t of[[60,-430.5],[82,-429.5],[104,-428.6],[126,-427.6]] as Pt[])pit(c,t[0],t[1],g);
  const K=['hokkaido-fresh-serve','super-sister-durians','co-nut-ink','sweet-tooth-popcorn-candy-floss','the-berryspot','snap-hot-dogs'];K.forEach((k,i)=>{const p=c.places.find(q=>q.id==='esplanade-'+k);if(!p)return;const F=new Frame(c,p.x,g,p.z+.6,Math.PI);F.box(3.4,2.75,2.3,'metal',0x51585b);F.box(3.8,.14,3.1,'metal',0x8d9497,{y:2.8,z:-.3});F.add(new T.PlaneGeometry(2.7,1.15).rotateY(Math.PI),paneMat(),0xf0c078,{y:1.62,z:-1.17},false);F.box(2.9,.07,.55,'steel',0xb8bec1,{y:1.0,z:-1.4});F.box(3.2,.5,.1,'plastic',[0x9b2f2a,0x5f7d2c,0x2f7566,0xb24a6c,0xa23a56,0xb06a1f][i],{y:2.28,z:-1.2},false);const w=F.at(0,2.53,-1.27);c.kit.signs.text(p.name,{x:w[0],y:w[1],z:w[2],h:Math.PI,size:.26,maxW:3,color:0xffffff,font:'bold',glow:1});c.world.addPoly([F.pt(-1.7,-1.2),F.pt(1.7,-1.2),F.pt(1.7,1.2),F.pt(-1.7,1.2)],g-1,g+3);glow(c,p.x,p.z+2.5,6,0xffdca8,.9)});
  mountPlaces(c,c.places.filter(p=>p.visible==='route'&&/Esplanade Mall waterfront/.test(p.faces??'')),{height:4.1,maxW:8,reach:18});}
/** White sails on tapered masts over the stage at the water's edge. */
function outdoor(c:Ctx){const S=floodMat(),B=c.batch,W=0xe6e6e0;
  const mast=(x:number,z:number,b:V3,r:number):V3=>{
    const a:V3=[x,c.ground(x,z)-.1,z];
    c.world.addPost(a[0],a[2],r,a[1],b[1]);
    const A=new T.Vector3(...a),D=new T.Vector3(...b).sub(A),l=D.length(),q=new T.LatheGeometry([[.12,0],[r*.55,l*.06],[r,l*.32],[r*.9,l*.5],[r*.45,l*.82],[.04,l]].map(([x,y])=>new T.Vector2(x,y)),14);B.add(lit(q,.22,.5),S,W,{m:new T.Matrix4().compose(A,new T.Quaternion().setFromUnitVectors(new T.Vector3(0,1,0),D.normalize()),new T.Vector3(1,1,1))});
    return A.lerp(new T.Vector3(...b),.86).toArray()
  };
  const front=mast(-15,-411.5,[-17.5,g+33,-412.5],1.05),rear=mast(20,-440,[22,g+24,-442],.75),
    west=mast(-6,-448,[-7,g+22,-450],.65),east=mast(30,-424,[33.5,g+21,-424.5],.65);
  // A sail is a saddle between four corners with hollow edges.
  const sail=(p:[V3,V3,V3,V3],peak:number,sag:number,ties:[V3,V3,V3,V3])=>{const n=16,R:V3[][]=[];for(let i=0;i<=n;i++){const u=i/n,r:V3[]=[];for(let j=0;j<=n;j++){const v=j/n,h=(k:number)=>(1-u)*(1-v)*p[0][k]+u*(1-v)*p[1][k]+u*v*p[2][k]+(1-u)*v*p[3][k],x0=h(0),z0=h(2),cx=(p[0][0]+p[1][0]+p[2][0]+p[3][0])/4,cz=(p[0][2]+p[1][2]+p[2][2]+p[3][2])/4,e=Math.sin(Math.PI*u)*(1-Math.sin(Math.PI*v))+Math.sin(Math.PI*v)*(1-Math.sin(Math.PI*u)),k=1-.17*e;r.push([cx+(x0-cx)*k,h(1)+peak*Math.sin(Math.PI*u)*Math.sin(Math.PI*v)-sag*Math.sin(Math.PI*u)*(1-Math.sin(Math.PI*v)),cz+(z0-cz)*k])}R.push(r)}B.add(lit(skin(R),i=>{
      const [x,,z]=R[Math.floor(i/(n+1))][i%(n+1)];
      return .105+.23*Math.exp(-Math.min(...p.map(q=>Math.hypot(x-q[0],z-q[2])))/8)
    },.5,2),S,0xe9e8e1);
    p.forEach((q,i)=>B.bar(q,ties[i],.055,'steel',0x999fa2,5));
    for(const e of[R[0],R[n],R.map(r=>r[0]),R.map(r=>r[n])])B.tube(e,.07,'steel',0xd4d8da,5,16);
    return R
  };
  const main=sail([[-21,g+13,-442],[17,g+12,-441],[16,g+11.5,-416],[-15.5,g+13.5,-414]],3.2,2.4,[west,rear,east,front]);
  sail([[18,g+11,-441],[28,g+9.4,-437],[28,g+4.2,-420],[17,g+10,-417]],1.2,.9,[rear,rear,east,east]);
  sail([[-28,g+4.5,-436],[-22,g+11.5,-442],[-16.5,g+11.5,-416],[-25,g+4.4,-421]],1.2,.9,[west,west,front,front]);
  // The ribs meet the actual hem of the sail. Their feet follow the quay inside the two notches in the seawall.
  for(const side of [-1,1]){
    const edge=main[side<0?0:main.length-1];
    for(let i=0;i<3;i++){
      const top=edge[edge.length-1-i*2],x=side*(21.5+i),z=-416-i,y=c.ground(x,z);
      const path:V3[]=[top,[x,top[1]-.8,z+1.8],[x+side*1.5,lerp(y,top[1],.55),z+1],[x,y-.18,z]];
      B.add(lit(new T.TubeGeometry(new T.CatmullRomCurve3(curve(path,10).map(v=>new T.Vector3(...v))),24,.2,8),.2,.6),S,W);
      c.world.addPost(x,z,.25,y-.2,y+2)
    }
  }
  // Stage and curved seating steps.
  B.add(lit(new T.CylinderGeometry(10,10.4,1.1,40),.5,.4),S,0x77736c,{x:0,y:g+.55,z:-417});c.world.addSurface(circle(0,-417,10,24),g+1.1);c.world.addPoly(circle(0,-417,10.2,24),g-1,g+.9);
  // Use the same arcs for the visible tiers and the places you can stand on.
  const arc=(r:number):Pt[]=>Array.from({length:41},(_,i)=>{const a=Math.PI*(.18+.64*i/40);return [r*Math.cos(a),-418-r*Math.sin(a)]});
  const at=(row:Pt[],y:number)=>row.map(([x,z]):V3=>[x,y,z]),ends:V3[][]=[],base=g-1;
  let row=arc(14.5),bottom=base;
  for(let i=1;i<=5;i++){
    const next=arc(14.5+i*1.25),y=g+i*.36,inner=at(row,y),outer=at(next,y);
    B.add(lit(skin([at(row,bottom),inner]),.3,.4),S,0x8f8c84);
    B.add(lit(skin([inner,outer]),.4,.4,1),S,0xa8a59d);
    c.world.addSurface([...row,...next.slice().reverse()],y);
    for(const j of [0,row.length-1]){
      ends.push([inner[j],outer[j],[next[j][0],base,next[j][1]],[row[j][0],base,row[j][1]]]);
      if(i>1)c.world.addWall(row[j],next[j],base,y)
    }
    row=next;bottom=y
  }
  B.add(lit(skin([at(row,bottom),at(row,base)]),.2,.4),S,0x8f8c84);
  B.add(lit(quads(ends),.2,.4),S,0x8f8c84);
  for(let i=1;i<row.length;i++)c.world.addWall(row[i-1],row[i],base,bottom);
  for(const[x,z,k,q]of[[0,-420,20,0x9fe0c0],[-22,-424,14,0xc79fe6],[24,-426,14,0x9fe0c0]])glow(c,x,z,k,q,.8);
  c.kit.signs.text('OUTDOOR THEATRE',{x:-15.5,y:g+6.5,z:-410.65,h:Math.PI,size:.18,maxW:2.6,color:0x2b2f31,font:'sans',back:{color:0xe6e6e0,depth:.2},glow:.4})}
