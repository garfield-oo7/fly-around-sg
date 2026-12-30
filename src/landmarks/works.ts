import {lookout} from './marinaPiers';
import * as T from 'three';
import {Site,foot,Model,curtain,panel,veil,inset,around,lin,cl,type Ctx,type Pt,type V3} from './util';import {arch,gable} from './sacred';import {flight} from './reservekit';import {inPoly,offsetLine} from '../core/geo';
const TURF=0x4a5b34;
const RISE=(()=>{const k:[number,number][]=[[0,9],[16,9.6],[17,9.2],[22,7.4],[23,7],[25,5.4],[27,3.8],[29,2.4],[31,1.4],[33,.8],[34,.9],[36,1.4],[38,2.6],[39,3.5],[41,5.2],[43,6.7],[44,7.2],[46,8.4],[48,9.2],[52,9.6],[57,9.4],[58,9.1],[59,8.6],[61,7.6],[63,6.2],[65,4.8],[67,3.2],[68,.5],[69,.5],[70,5.9],[72,7.2],[74,8.7],[75,9.2],[81,9]];return(i:number)=>{for(let j=1;j<k.length;j++)if(i<=k[j][0])return lin(k[j-1][1],k[j][1],(i-k[j-1][0])/(k[j][0]-k[j-1][0]));return 9}})();
export function barrage(c:Ctx){const s=new Site(c,1620,490,0,900),Y=s.y,A=s.all,N=s.near,p=s.poly('w150819013'),n=p.length;
  const eastEntrance=32,southEntrance=68,entrances=[eastEntrance,southEntrance];
  const h=p.map((q,i)=>entrances.includes(i)||entrances.includes(i-1)?c.ground(...s.out(q))+.04:Y+RISE(i)+.4);
  // The west footway w166553476 rises with the lawn. Its first bend
  // lies outside the straight edge in the building footprint.
  p[63][0]+=.5;
  p[65]=s.loc([1562.02,447.8]);
  p[66]=s.loc([1532.95,373.22]);
  h[66]=c.ground(...s.out(p[66]))+.04;
  const outline=p.map(q=>new T.Vector2(...q)),tri=T.ShapeUtils.triangulateShape(outline,[]),cw=T.ShapeUtils.isClockWise(outline);
  const southRampFold=tri.filter(t=>t.includes(63)&&t.includes(southEntrance));
  const upper=southRampFold.find(t=>t.includes(62)),lower=southRampFold.find(t=>t.includes(67));
  if(upper&&lower){
    upper[upper.indexOf(southEntrance)]=67;
    lower[lower.indexOf(63)]=62
  }
  const bend=n,landing=n+1,outer=n+2,westEntrance=n+3;
  p.push(s.loc([1539.88,383.4]),s.loc([1565.48,446.6]),s.loc([1543.23,381.71]),s.loc([1535.92,371.17]));
  const foot=c.ground(...s.out(p[westEntrance]))+.04;
  const turn=lin((foot+h[66])/2,h[65],.155);
  h.push(turn,h[65],turn,foot);
  entrances.push(westEntrance);
  const border=p.slice(0,n).map((_,i)=>i);
  border.splice(65,1,landing,outer,westEntrance);
  tri.push([65,66,bend]);
  const path=[[66,bend,westEntrance],[westEntrance,bend,outer],[bend,65,outer],[outer,65,landing],[landing,65,64]];
  function slab(t:number[],colour:number){
    const q=t.map(i=>[p[i][0],h[i],p[i][1]] as V3),d=t.map(i=>[p[i][0],h[i]-1,p[i][1]] as V3);
    const w=t.map(i=>s.out(p[i])),[a,b,e]=w,D=(b[0]-a[0])*(e[1]-a[1])-(e[0]-a[0])*(b[1]-a[1]);
    if(D<0){
      A.tri(q[0],q[1],q[2],'rock',colour);
      A.tri(d[0],d[2],d[1],'plaster',0xd9d5c9)
    }else{
      A.tri(q[0],q[2],q[1],'rock',colour);
      A.tri(d[0],d[1],d[2],'plaster',0xd9d5c9)
    }
    if(Math.abs(D)<.5)return;
    c.world.addSurface(w,(x,z)=>{
      const u=((x-a[0])*(e[1]-a[1])-(e[0]-a[0])*(z-a[1]))/D;
      const v=((b[0]-a[0])*(z-a[1])-(x-a[0])*(b[1]-a[1]))/D;
      return h[t[0]]+u*(h[t[1]]-h[t[0]])+v*(h[t[2]]-h[t[0]])
    },undefined,1)
  }
  for(const t of tri)slab(t,TURF);
  for(const t of path)slab(t,0xc4bcab);
  // A thick pale rim, a rail, and what stands under it: glass by the pumps, bare columns at the open end, earth under the ramps.
  // Opening endpoints in metres along the wall. The lower court, cycleway and
  // south tunnel pass under an unbroken roof and guard.
  const openings:Partial<Record<number,Pt>>={
    6:[10.3,14],10:[2.6,6.3],47:[5.57,9.17],54:[0,6.9],55:[8,11.8],73:[2.46,6.06]
  };
  // Insetting the glass one face at a time leaves gaps at the bends.
  const panes=new Map<number,[Pt,Pt]>();
  for(const [first,last] of [[5,16],[48,57]]){
    const run=p.slice(first,last+2),corners=offsetLine(run,-4.5);
    if(first===48)corners[0]=offsetLine(run.slice(0,2),-6.5)[0];
    for(let i=first;i<=last;i++)panes.set(i,[corners[i-first],corners[i-first+1]])
  }
  const shifts:Partial<Record<number,number>>={10:-1,54:-1,55:1.8};
  const insideRoofSlab=([x,,z]:V3,limit:number)=>Math.min(limit,(c.world.groundAt(...s.out([x,z]))??Infinity)-.6);
  for(const [index,i] of border.entries()){
    const j=border[(index+1)%border.length],a=p[i],b=p[j],L=Math.hypot(b[0]-a[0],b[1]-a[1]);if(L<.3)continue;const t:Pt=[(b[0]-a[0])/L,(b[1]-a[1])/L],o:Pt=cw?[-t[1],t[0]]:[t[1],-t[0]],P=(k:number,off:number,y:number):V3=>[lin(a[0],b[0],k)+o[0]*off,y,lin(a[1],b[1],k)+o[1]*off];
    if(entrances.includes(i))continue;
    A.quad(P(0,.35,h[i]-1.1),P(1,.35,h[j]-1.1),P(1,.35,h[j]+.35),P(0,.35,h[i]+.35),panel,0xdedacf,[4,3,.25,0]);A.quad(P(0,.35,h[i]+.35),P(1,.35,h[j]+.35),P(1,-.25,h[j]+.35),P(0,-.25,h[i]+.35),panel,0xdedacf,[4,3,.25,0]);A.quad(P(0,-.25,h[i]+.35),P(1,-.25,h[j]+.35),P(1,-.25,h[j]-.1),P(0,-.25,h[i]-.1),panel,0xd2cec2,[4,3,.2,0]);
    N.bar(P(0,0,h[i]+1.15),P(1,0,h[j]+1.15),.035,'metal',0xb9bfc0,5);
    const spans=Math.ceil(L/2.5);
    const at=(k:number)=>s.out([lin(a[0],b[0],k/spans),lin(a[1],b[1],k/spans)]);
    for(let k=0;k<=spans;k++){
      const y=lin(h[i],h[j],k/spans);
      if(k<spans||entrances.includes(j))N.bar(P(k/spans,0,y+.35),P(k/spans,0,y+1.15),.026,'metal',0xb9bfc0,5);
      if(k){const prev=lin(h[i],h[j],(k-1)/spans);c.world.addRail([at(k-1),at(k)],Math.min(prev,y),Math.max(prev,y)+1.15)}
    }
    const open=i<5||i>=75&&i<n,glass=panes.get(i);
    // The Gardens by the Bay cycleway grazes the north corner (16,17)
    // and runs alongside the glass on 48 before it turns into the court.
    const gap=i===16?[40.63,L]:i===17?[0,L]:openings[i];
    if(open||glass){
      const m=Math.max(1,Math.round(L/8));
      for(let k=0;k<m;k++){
        const shift=k===0?(shifts[i]??0):0;
        const depth=i===48&&k===1?4.25:i===49&&k===0?2.6:i===53?3.5:1.6;
        const q=P((k+.5)/m+shift/L,-depth,0),at=s.out([q[0],q[2]]);
        const top=insideRoofSlab(q,h[i]-1),base=Math.min(Y,c.ground(...at)-.1);
        A.cyl(.42,.42,top-base,'plaster',0xe6e0d0,{x:q[0],y:base,z:q[2]},10);
        c.world.addPost(...at,.42,base,top)
      }
    }
    if(open)continue;
    const along=(q:Pt)=>(q[0]-a[0])*t[0]+(q[1]-a[1])*t[1];
    const from=glass?along(glass[0]):0,to=glass?along(glass[1]):L;
    const face=(k:number,y:number):V3=>{
      if(!glass)return P(k/L,.1,y);
      const u=(k-from)/(to-from);
      return [lin(glass[0][0],glass[1][0],u),y,lin(glass[0][1],glass[1][1],u)]
    };
    const top=(k:number)=>glass?insideRoofSlab(face(k,0),Math.min(h[i],h[j])-1):lin(h[i],h[j],k/L)-1;
    const section=(a:number,b:number,base:number)=>{
      // A rounding sliver at a jamb would still repel a player's full radius.
      if(b-a<.001)return;
      const u=face(a,base),v=face(b,base),ha=top(a),hb=top(b);
      if(glass)A.quad(u,v,face(b,hb),face(a,ha),curtain,0x4c6468,[2.4,4,.8,i]);
      else A.quad(u,v,face(b,hb),face(a,ha),panel,0xc9c5b8,[3,3,.2,0]);
      // The panels under a ramp meet its rim. Stop each wall below the
      // walking surface, even where the opposite end is several metres higher.
      const n=Math.max(1,Math.ceil(Math.abs(hb-ha)/.25));
      const point=(k:number)=>s.out([lin(u[0],v[0],k/n),lin(u[2],v[2],k/n)]);
      for(let k=1;k<=n;k++){
        const high=Math.min(lin(ha,hb,(k-1)/n),lin(ha,hb,k/n));
        c.world.addWall(point(k-1),point(k),base,high+(glass?0:1))
      }
    };
    if(gap){
      const start=Math.max(from,gap[0]),end=Math.min(to,gap[1]);
      section(from,start,Y-4);
      section(start,end,Y+3.5);
      section(end,to,Y-4)
    }else section(from,to,Y-4)
  }
  // Fountain court.
  for(let i=0;i<30;i++){const a=i*2.4,r=1.6*Math.sqrt(i);N.cyl(.12,.05,1.1+(i%4)*.35,'emissive',0xbfd8e6,{x:-7+Math.cos(a)*r,y:Y,z:-18+Math.sin(a)*r},5)}for(const[x,z]of[[-7,-18],[0,75],[-20,86],[50,85],[84,50]])s.glow(x,z,22,0xfff0d8,.7);
  // The dam, on the sea side of the footbridge: ten piers and nine crest gates.
  const a=s.loc([1717,492]),b=s.loc([1970,306]),L=Math.hypot(b[0]-a[0],b[1]-a[1]),t:Pt=[(b[0]-a[0])/L,(b[1]-a[1])/L],o:Pt=[-t[1],t[0]],ry=-Math.atan2(t[1],t[0]),Q=(d:number,k:number):Pt=>[a[0]+t[0]*d+o[0]*k,a[1]+t[1]*d+o[1]*k];
  for(let i=0;i<=9;i++){const d=8+i*(L-16)/9,q=Q(d,11);A.box(4.2,9.6,17,panel,0xc3bfb4,{x:q[0],y:-4,z:q[1],ry,pane:[2.1,1.6,.22,0]});const e=Q(d,16.5);A.box(4.4,3,5,panel,0xe4e1d8,{x:e[0],y:5.6,z:e[1],ry,pane:[2.2,3,.4,0]});A.box(5.2,.35,6,'metal',0x8f9b9e,{x:e[0],y:8.6,z:e[1],ry});for(const k of[-2.7,2.7]){const u=Q(d+k,17),w=Q(d+k,9);if(i&&i<9||k*(i?-1:1)>0)A.bar([u[0],7.4,u[1]],[w[0],1.8,w[1]],.28,'metal',0xd9dcdc,8)}
    if(i<9){const g=Q(d+(L-16)/18,8.5),w=(L-16)/9-4.4;A.add(new T.BoxGeometry(w,5.2,.7),'metal',0x6e858e,{x:g[0],y:.6,z:g[1],ry,rx:.42});for(let k=0;k<7;k++){const u=Q(d+2.6+k*w/6.4,9.6);N.add(new T.BoxGeometry(.3,5,.9),'metal',0x5e747d,{x:u[0],y:.5,z:u[1],ry,rx:.42})}}const g=Q(d,4);s.glow(g[0],g[1],9,0xdfeaff,.6)}
  lookout(c);
  s.done()}
// Henderson Waves: a timber deck between two hills, 36 m over the road, with cream steel ribs that curl up over the seats on one side and dip under on the other. Colours and piers from photos of 2009 to 2024.
export function henderson(c:Ctx){const s=new Site(c,-4512,980,0,1100),A=s.all,N=s.near,raw=[[-4617,902],[-4579,941.3],[-4559.9,959.2],[-4532.2,979.2],[-4491,998.2],[-4413.9,1024.7],[-4404,1028]].map(q=>s.loc(q as Pt)),cv=new T.CatmullRomCurve3(raw.map(q=>new T.Vector3(q[0],0,q[1]))),L=cv.getLength(),y0=c.ground(-4617,902)+.4,y1=c.ground(-4404,1028)+.4,W=4;
  const at=(u:number)=>{const q=cv.getPointAt(cl(u)),d=cv.getTangentAt(cl(u)),y=lin(y0,y1,u)+3*Math.sin(Math.PI*u);return{x:q.x,z:q.z,y,n:[-d.z,d.x] as Pt}},TIM=0x8a8681;
  /* The ribbon of steel ribs runs along the north side, as in the photos of 2009 and 2024 and the one from the air: going east it climbs out from under the deck, curls over it 6 m high,
     ends in an open white lip, and the next length starts below. The south side has only a low curved bench of the same boards. */
  const TE=.265,TEETH:Pt[]=[[-.095,.17],[.17,.435],[.435,.7],[.7,.965],[.965,1.23]],rise=(p:number)=>-Math.cos(Math.PI*(p-.12)/.76),
    // Section through it: v runs from its hem below the deck, round the outside, to the edge that stands free.
    arc=(h:number,v:number):Pt=>{const o=Math.max(0,h),q=Math.max(0,-h),i=1-v,k=(a:number,b:number,c:number)=>i*i*a+2*i*v*b+v*v*c;return[k(W-.1-2.4*q,W+.9+4.4*o+1.4*q,W+.25+.6*o),k(-1.5-3.1*q,-.7+2.9*o-1.9*q,-.04+6*o)]},
    skin=(u:number,h:number,v:number,e:number,d:number):V3=>{const a=at(u),[x,y]=arc(h,v),[x1,y1]=arc(h,Math.min(1,v+.04)),[x0,y0]=arc(h,Math.max(0,v-.04)),X=x1-x0,Y=y1-y0,l=Math.hypot(X,Y)||1,k=(x+Y/l*d)*e;return[a.x+a.n[0]*k,a.y+y-X/l*d,a.z+a.n[1]*k]},
    south=(u:number)=>-.42-.3*Math.sin(u*Math.PI*2/TE);
  A.surf(110,2,(u,v)=>{const a=at(u),k=(v-.5)*2*W;return[a.x+a.n[0]*k,a.y,a.z+a.n[1]*k]},panel,0x7c7a78,{uv:(u,v)=>[u*L+4e3,v*8],pane:[1e4,.14,.12,0]});for(let k=1;k<L/2.9;k++){const a=at(k*2.9/L);N.beam([a.x-a.n[0]*W,a.y+.002,a.z-a.n[1]*W],[a.x+a.n[0]*W,a.y+.002,a.z+a.n[1]*W],.035,.012,'timber',0x3a332d)}A.surf(60,1,(u,v)=>{const a=at(u),k=(v-.5)*2*W;return[a.x+a.n[0]*k,a.y-.7,a.z+a.n[1]*k]},panel,0x6d7274,{uv:(u,v)=>[u*L,v*8],pane:[4,4,.1,0]});
  // Boards inside, where people sit; outside, pale cream steel ribs that wrap round them with gaps between, under a flat white edge.
  const ribs=(u0:number,u1:number,f:(u:number)=>number,e:number)=>{const m=Math.round((u1-u0)*L/.62),K=e<0?9:4,p:number[]=[];for(let i=0;i<m;i++){const a0=lin(u0,u1,(i+.19)/m),a1=lin(u0,u1,(i+.81)/m),h=f(lin(a0,a1,.5));for(let k=0;k<K;k++){const a=skin(a0,h,k/K,e,.24),b=skin(a1,h,k/K,e,.24),c=skin(a1,h,(k+1)/K,e,.24),d=skin(a0,h,(k+1)/K,e,.24);p.push(...a,...b,...c,...a,...c,...d)}}const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(p,3));g.setAttribute('uv',new T.BufferAttribute(new Float32Array(p.length/3*2).fill(.5),2));N.add(g,panel,0xe2dcc0)};
  for(const[t0,t1]of TEETH){const u0=Math.max(0,t0),u1=Math.min(1,t1),f=(u:number)=>rise((u-t0)/TE),n=Math.max(4,Math.round((u1-u0)*L/2.4)),U=(q:number)=>lin(u0,u1,q),edge=(d:number,v:number)=>Array.from({length:n+1},(_,i)=>skin(U(i/n),f(U(i/n)),v,-1,d));
    A.surf(n,6,(q,v)=>skin(U(q),f(U(q)),v,-1,0),panel,TIM,{uv:(q,v)=>[U(q)*L+4e3,v*7.5],pane:[1e4,.16,.45,0]});A.surf(n,6,(q,v)=>skin(U(q),f(U(q)),v,-1,.1),panel,0xb9b293,{uv:(q,v)=>[U(q)*L,v*7.5],pane:[.62,40,.3,0]});ribs(u0,u1,f,-1);
    A.tube(edge(.06,1),.2,'plaster',0xdcd8c4,5,n);for(const u of[u0,u1])if(u>0&&u<1){const h=f(u),l=Array.from({length:9},(_,i)=>skin(u,h,i/8,-1,.05));A.tube(l,.3,'plaster',0xe6e3d6,5,16)}
    // The boarded floor runs on into the hollow behind the deck's edge.
    A.surf(n,1,(q,v)=>{const u=U(q),h=f(u),a=at(u);let lo=0,hi=.6;if(h>.02)for(let i=0;i<9;i++){const m=(lo+hi)/2;arc(h,m)[1]<0?lo=m:hi=m}const k=-lin(W,h>.02?arc(h,lo)[0]:W+.02,v);return[a.x+a.n[0]*k,a.y-.004,a.z+a.n[1]*k]},panel,0x777572,{uv:(q,v)=>[U(q)*L+4e3,v*3],pane:[1e4,.14,.12,0]})}
  A.surf(70,3,(u,v)=>skin(u,south(u),v,1,.1),panel,0xb9b293,{uv:(u,v)=>[u*L,v*5],pane:[.62,40,.3,0]});ribs(0,1,south,1);
  /* The bench stops for the steps from Telok Blangah Hill (w544443760) and the path from Mount Faber (w531708560). */const BENCH:Pt[]=[[0,.0206],[.0284,.97],[.9835,1]];
  for(const [from,to] of BENCH){const M=Math.max(1,Math.round(70*(to-from))),B:Pt[]=[[-.85,.015],[-.42,.1],[-.12,.36],[.06,.76],[.12,1.18]],P=(t:number,k:number,y:number):V3=>{const a=at(lin(from,to,t));return[a.x+a.n[0]*(W+k),a.y+y,a.z+a.n[1]*(W+k)]},run=(k:number,y:number)=>Array.from({length:M+1},(_,i)=>P(i/M,k,y));A.surf(M,4,(u,v)=>P(u,...B[Math.round(v*4)]),panel,TIM,{uv:(u,v)=>[lin(from,to,u)*L+4e3,v*1.75],pane:[1e4,.14,.2,0]});A.surf(M,1,(u,v)=>P(u,lin(.2,.24,v),lin(1.2,-.1,v)),panel,0xb9b293,{uv:(u,v)=>[u*L,v],pane:[.62,40,.1,0]});
    A.surf(M,1,(u,v)=>P(u,lin(.02,.3,v),1.21),panel,0xb4b6b2,{uv:(u,v)=>[u*L,.5],pane:[2.9,40,0,0]});N.tube(run(-.16,.9),.035,'metal',0xc4c9ca,5,2*M);const K=Math.max(1,Math.round(84*(to-from)));for(let i=0;i<K;i++)N.bar(P((i+.5)/K,.04,.8),P((i+.5)/K,-.16,.88),.018,'metal',0xaeb4b5,4);N.tube(run(-.72,.1),.04,panel,0xcfc6ae,4,2*M);
    // Close the cut ends.
    for(const t of[0,1])if(lin(from,to,t)>0&&lin(from,to,t)<1)A.surf(4,1,(u,v)=>v?P(t,.24,lin(-.1,1.2,u)):P(t,...B[Math.round(u*4)]),panel,TIM);
    for(let i=0;i<M;i++){const a=P(i/M,0,-1),b=P((i+1)/M,0,-1),d=P((i+1)/M,.4,-1),e=P(i/M,.4,-1);s.solid([a,b,d,e].map(p=>[p[0],p[2]] as Pt),a[1],a[1]+2.2)}}
  // Mesh panels between steel posts along the ribbon's side, with a rail on top and a lower one for the hand, left out where the ribbon is tall enough to sit under.
  {const P=(u:number,k:number,y:number):V3=>{const a=at(u);return[a.x-a.n[0]*(W+k),a.y+y,a.z-a.n[1]*(W+k)]},n=Math.round(L/2),C=0xbfc4c4;for(let i=0;i<n;i++){const u=i/n,v=(i+1)/n;const t=TEETH.find(t=>u<=t[1])??TEETH[4],p=(u-t[0])/TE;/* Two ways in to the seats. */if(p>.66&&p<.76)continue;for(const o of[-.045,-.075])N.quad(P(u,o,.07),P(v,o,.07),P(v,o,1.08),P(u,o,1.08),veil,0xd9dddb);N.bar(P(u,-.06,1.13),P(v,-.06,1.13),.04,'metal',C,6);N.bar(P(u,-.2,.86),P(v,-.2,.86),.028,'metal',C,5);N.bar(P(u,-.06,.07),P(v,-.06,.07),.016,'metal',C,4);for(const q of[u,v]){N.bar(P(q,-.06,-.1),P(q,-.06,1.13),.026,'metal',C,4);N.bar(P(q,-.06,.8),P(q,-.2,.85),.014,'metal',C,3)}}}
  for(const e of[-1])for(let i=0;i<90;i++){const a=at(i/90),b=at((i+1)/90),q:Pt[]=[[a.x+a.n[0]*W*e,a.z+a.n[1]*W*e],[b.x+b.n[0]*W*e,b.z+b.n[1]*W*e],[b.x+b.n[0]*(W+.4)*e,b.z+b.n[1]*(W+.4)*e],[a.x+a.n[0]*(W+.4)*e,a.z+a.n[1]*(W+.4)*e]];s.solid(q,a.y-1,a.y+1.2)}
  // Tall flat slabs of pale concrete in pairs, poured in lifts, each opening into two arms under the deck.
  for(let k=1;k<7;k++)for(const o of[-3.4,3.4]){const u=k/7+o/L,a=at(u),g=s.out([a.x,a.z]),y=c.ground(g[0],g[1])-3;if(a.y-y<8)continue;const t:Pt=[a.n[1],-a.n[0]],P=(x:number,z:number):Pt=>[a.x+a.n[0]*x+t[0]*z,a.z+a.n[1]*x+t[1]*z],Q=(x0:number,x1:number,h:number)=>[P(x0,-.55),P(x1,-.55),P(x1,.55),P(x0,.55)].map(q=>[q[0],h,q[1]] as V3),w=3.1,top=a.y-.75,neck=top-Math.min(4,(top-y)*.3),SL=0xc9c8c2,put=(l:V3[],h:V3[])=>{for(let i=0;i<4;i++){const j=(i+1)%4;A.quad(l[i],l[j],h[j],h[i],panel,SL,[7,3.6,.1,0])}};
    put(Q(-w,w,y),Q(-w,w,neck));for(const e of[-1,1])put(Q(e*.25,e*w,neck),Q(e*(w-1),e*w,top));A.quad(...Q(-w,w,neck) as [V3,V3,V3,V3],panel,0xbab9b2);s.post(a.x,a.z,2.6,20)}
  const line:Pt[]=[],ys:number[]=[];for(let i=0;i<=40;i++){const a=at(i/40);line.push(s.out([a.x,a.z]));ys.push(a.y)}c.world.addStrip(line,W*2,ys);
  // Seven risers from the last mapped step up to the deck. The map gives their line, not their number.
  {const foot:Pt=[-4622.7,908.15],bend:Pt=[-4617.7,910.4],head:Pt=[-4615.4,909.12],top=at(.0245).y,y0=c.ground(...foot)+.05,k=.79,P=(p:Pt,y:number):V3=>{const q=s.loc(p);return[q[0],y,q[1]]},ym=lin(y0,top,k),pts=[foot,bend,head],hs=[y0,ym,top];
    const o={col:0xb4b6b2,tread:0x8a8681,rail:{col:0xbfc4c4,wires:[.3,.6,.85]}};flight(A,N,P(foot,y0),P(bend,ym),1.9,o);flight(A,N,P(bend,ym),P(head,top),1.9,o);
    c.world.addStrip(pts,1.9,hs,undefined,'split');for(const e of[-.95,.95]){const l=offsetLine(pts,e);for(let i=1;i<3;i++)c.world.addWall(l[i-1],l[i],Math.min(hs[i-1],hs[i])-.4,Math.max(hs[i-1],hs[i])+1.1,false)}}
  s.done()}
// Peranakan Place, the terrace at the foot of Emerald Hill: five-foot way, green tiled hood, louvred windows between fluted pilasters, a scrolled parapet.
export function peranakan(c:Ctx){const s=new Site(c,-1861.5,-1812.5,.28,500,foot(c,'w465127149',.3)),Y=s.y,A=s.all,N=s.near,p=s.poly('w465127149'),C=[0xe9dcc4,0xcfe0d4,0xf0d9cf,0xd3dfe8,0xefe6d2],GT=0x3f7f63,TR=0xf6f1e4;s.solid(p,Y-3,Y+8);
  const bx={x0:Math.min(...p.map(q=>q[0])),x1:Math.max(...p.map(q=>q[0])),z0:Math.min(...p.map(q=>q[1])),z1:Math.max(...p.map(q=>q[1]))},x0=bx.x0+1.2,x1=bx.x1-.6,z0=bx.z0+1,z1=bx.z1-1.4,n=5,w=(x1-x0)/n;
  // One front, `L` wide, looking along ry.
  const front=(x:number,z:number,ry:number,L:number,k:number)=>{const cc=Math.cos(ry),sn=Math.sin(ry),P=(a:number,b:number):Pt=>[x+a*cc+b*sn,z-a*sn+b*cc],put=(m:Model,a:number,b:number,y:number,ww:number,h:number,d:number,mt:any,col:number,pane?:[number,number,number,number])=>{const q=P(a,b);m.box(ww,h,d,mt,col,{x:q[0],y:Y+y,z:q[1],ry,pane})};
    for(const e of[-1,1]){put(A,e*(L/2-.22),.1,0,.44,8.5,.5,'plaster',TR);for(const o of[-.12,.12])put(N,e*(L/2-.22)+o,.38,4.4,.07,2.9,.06,'plaster',0xd9d2c0);put(N,e*(L/2-.22),.12,7.35,.56,.3,.62,'plaster',TR)}
    put(A,0,.15,3.75,L,.35,.6,'plaster',TR);{const a=P(-L/2,.3),b=P(L/2,.3),d=P(L/2,1.75),f=P(-L/2,1.75);A.quad([f[0],Y+3.35,f[1]],[d[0],Y+3.35,d[1]],[b[0],Y+4.3,b[1]],[a[0],Y+4.3,a[1]],panel,GT,[.24,.5,.05,0]);for(let i=0;i<=L/.3;i++){const u=P(-L/2+i*.3,1.76),v=P(-L/2+i*.3,.3);N.bar([u[0],Y+3.38,u[1]],[v[0],Y+4.33,v[1]],.06,'tile',0x4f9273,5)}}
    const W3=(L-1)/3;for(let i=-1;i<=1;i++){const q=P(i*W3,.02);arch(A,N,q[0],Y+4.75,q[1],ry,W3*.74,2.45,{pointed:false,glass:k%2?0x4f6d5b:0x5b4433,mat:panel,trim:TR,t:.13});for(let j=0;j<7;j++)put(N,i*W3,.09,4.95+j*.24,W3*.6,.05,.08,'timber',k%2?0x6f8f7b:0x7a5d47);put(N,i*W3,.12,4.5,W3*.8,.2,.12,'plaster',[0x6fa08a,0xc98b7a,0x7f9db5][k%3])}
    put(A,0,-1.9,0,L-.5,3.7,.25,'plaster',0xf1e7d6);put(A,0,-1.72,.15,1.25,2.6,.12,'timber',0x5a2f1f);for(const e of[-1,1]){put(A,e*1.45,-1.72,1,.85,1.7,.12,curtain,0x3a2a20,[.4,.85,.9,k]);put(N,e*1.45,-1.72,.15,1.1,.7,.14,'tile',[0x5f9d86,0xc7796a,0x6d8fb0][k%3])}
    put(A,0,.2,7.75,L,.3,.7,'plaster',TR);for(let i=0;i<L/.42-1;i++)put(N,-L/2+.4+i*.42,.12,8.05,.16,.6,.16,'plaster',TR);put(A,0,.12,8.65,L,.18,.4,'plaster',TR);const q=P(0,.12);N.add(new T.CylinderGeometry(.75,.75,.24,14,1,false,-Math.PI/2,Math.PI).rotateX(Math.PI/2),'plaster',TR,{x:q[0],y:Y+8.8,z:q[1],ry});for(let i=0;i<2;i++){const l=P(i?1:-1,.9);N.lathe([[.05,0],[.26,.1],[.3,.32],[.24,.55],[.05,.64]],'emissive',0xc9321f,{x:l[0],y:Y+2.6,z:l[1]},8)}const g=P(0,2);s.glow(g[0],g[1],6,0xffdca8,.35)};
  for(let i=0;i<n;i++){const a=x0+i*w,m=a+w/2;A.box(w-.02,8.2,z1-z0-2,panel,C[i],{x:m,y:Y-.2,z:(z0+z1)/2-1,pane:[20,20,.15,0]});A.box(w-.02,4.4,2,'plaster',C[i],{x:m,y:Y+3.8,z:z1-1});gable(A,a+.1,a+w-.1,z0+.3,z1-.4,Y+7.9,2.4,panel,0xb0573a,C[i]);A.box(.3,3.4,z1-z0-1,'plaster',0xe9e2d2,{x:a,y:Y+7.4,z:(z0+z1)/2});front(m,z1,0,w,i)}
  const d=(z1-z0)/4;for(let i=0;i<4;i++)front(x0,z0+d*(i+.5),-Math.PI/2,d,i+1);A.box(z1-z0,.15,.15,'plaster',TR,{x:x0,y:Y+8.6,z:(z0+z1)/2,ry:Math.PI/2});void N;s.done()}
// Lattice towers. Four legs, crossed bracing, red and white bands, lamps, and drums and panels near the top.
function lattice(s:Site,x:number,z:number,y:number,half:number,H:number,ry:number,o:{red?:boolean;slim?:number;gear?:boolean}={}){const A=s.all,N=s.near,top=o.slim??half*.12,n=Math.max(8,Math.round(H/9)),r=(t:number)=>t>.72?lin(half*.2,top,(t-.72)/.28):lin(half,half*.2,Math.pow(t/.72,.85)),C=Math.cos(ry),S=Math.sin(ry),P=(e:number,f:number,t:number):V3=>{const w=r(t);return[x+(e*C+f*S)*w,y+H*t,z+(f*C-e*S)*w]},cor=[[-1,-1],[1,-1],[1,1],[-1,1]],T_=(k:number)=>1-Math.pow(1-k/n,1.25);
  for(let k=0;k<n;k++){const a=T_(k),b=T_(k+1),col=o.red?(Math.floor((a+b)/2*7)%2?0xe9e7e2:0xb23a28):0xb4b9bb,g=Math.max(.13,half*.028*(1-a*.6));cor.forEach(([e,f],i)=>{const[u,v]=cor[(i+1)%4];A.bar(P(e,f,a),P(e,f,b),g*1.5,'metal',col,5);A.bar(P(e,f,b),P(u,v,b),g*.8,'metal',col,4);(half>4?A:N).bar(P(e,f,a),P(u,v,b),g*.75,'metal',col,4);(half>4?A:N).bar(P(u,v,a),P(e,f,b),g*.75,'metal',col,4)})}
  A.bar([x,y+H,z],[x,y+H*1.07,z],Math.max(.12,top*.4),'metal',o.red?0xb23a28:0xb4b9bb,6);for(const t of[.35,.7,1.07])A.add(new T.OctahedronGeometry(Math.max(.35,half*.045)),'emissive',0xff2a18,{x:x+(t<1?r(t)*C:0),y:y+H*t+.3,z:z-(t<1?r(t)*S:0)});
  if(o.gear){for(let i=0;i<9;i++){const t=.42+i*.055,a=i*2.4,w=r(t)+.8;N.cyl(1.1,1.1,.7,'plastic',0xe6e6e2,{x:x+Math.cos(a)*w,y:y+H*t,z:z+Math.sin(a)*w,rz:Math.PI/2,ry:-a},12)}for(let i=0;i<10;i++)for(let k=0;k<4;k++){const a=k*Math.PI/2+ry;A.box(.35,2.2,1.6,'plastic',0xd9d5cc,{x:x+Math.cos(a)*(top+.7),y:y+H*(.76+i*.022),z:z+Math.sin(a)*(top+.7),ry:-a})}for(const t of[.3,.72])A.box(r(t)*2.2,.5,r(t)*2.2,'metal',0x9ba1a3,{x,y:y+H*t,z,ry})}
  const w=s.out([x,z]);s.c.world.addPost(w[0],w[1],half*.9)}
/** The two television towers by Bukit Batok, 217 and 155 m. */
export function tv(c:Ctx){const s=new Site(c,-9982,-7405,0,1600);for(const[x,z,h,H,ry]of[[-9970.8,-7348.1,13.1,205,.785],[-9995,-7462.7,10.5,146,.06]] as number[][]){const q=s.loc([x,z]),y=c.ground(x,z)-1;lattice(s,q[0],q[1],y,h,H,ry,{red:true,gear:true});for(const[e,f]of[[-1,-1],[1,-1],[1,1],[-1,1]])s.all.box(2.6,3,2.6,'concrete',0xb3afa5,{x:q[0]+(e*Math.cos(ry)+f*Math.sin(ry))*h,y:y-1.4,z:q[1]+(f*Math.cos(ry)-e*Math.sin(ry))*h,ry})}
  for(const[x,z]of[[-10093.7,-7410.4],[-10079.7,-7405.4]]){const q=s.loc([x,z]);lattice(s,q[0],q[1],c.ground(x,z)-1,2.2,48,0,{red:true,gear:true})}s.done()}
/** The three radio masts on top of Bukit Timah Hill. */
export function summit(c:Ctx){const s=new Site(c,-8792,-7404,0,1500);[[-8823.4,-7403.2,62],[-8761.6,-7437.1,48],[-8790.9,-7372.9,55]].forEach(([x,z,H])=>{const q=s.loc([x,z]);lattice(s,q[0],q[1],c.ground(x,z)-1,2.6,H,.3,{red:true,gear:true})});s.done()}
/** The Kranji short-wave station: masts in rows with aerial wires hung between them. */
export function kranji(c:Ctx){const M=[[-13446.4,-15087.1],[-13444.6,-15184],[-13521,-15219.4],[-13576.8,-15245.7],[-13652.7,-15281.1],[-13850.5,-15294.8],[-13857.2,-15310.6],[-13755,-15329.1],[-13761.1,-15345.6],[-13533.3,-14998.9],[-13409.1,-15055.6],[-14257.3,-15169.1],[-14333,-15205.2],[-14074.9,-15213.5],[-14081.3,-15229.4],[-13949.2,-15258.6],[-14161.6,-15265.5],[-13954.8,-15274.8]],s=new Site(c,-13870,-15170,0,1500),H=72,Q=M.map(([x,z])=>{const q=s.loc([x,z]);return{q,y:c.ground(x,z)-1}});Q.forEach(({q,y})=>lattice(s,q[0],q[1],y,1.5,H,.45,{red:true,slim:.8}));
  for(let i=0;i<Q.length;i++)for(let j=i+1;j<Q.length;j++){const a=Q[i],b=Q[j],d=Math.hypot(a.q[0]-b.q[0],a.q[1]-b.q[1]);if(d<55||d>125)continue;for(let k=0;k<5;k++){const y=H-3-k*12,pt=(t:number):V3=>[lin(a.q[0],b.q[0],t),lin(a.y,b.y,t)+y-4*t*(1-t)*3.2,lin(a.q[1],b.q[1],t)];for(let m=0;m<6;m++)s.near.bar(pt(m/6),pt((m+1)/6),.05,'metal',0x3c4144,3)}for(let k=1;k<9;k++){const t=k/9;s.near.bar([lin(a.q[0],b.q[0],t),a.y+H-3-12.8*t*(1-t),lin(a.q[1],b.q[1],t)],[lin(a.q[0],b.q[0],t),a.y+H-51-12.8*t*(1-t),lin(a.q[1],b.q[1],t)],.035,'metal',0x3c4144,3)}}s.done()}
// A road over water: decks, kerbs, lines, lamps. Shared by the two crossings to Johor.
function road(s:Site,line:Pt[],y:(d:number)=>number,half:number,off:number,o:{lamp?:number;rail?:number}={}){const A=s.all,N=s.near,D=[0];for(let i=1;i<line.length;i++)D.push(D[i-1]+Math.hypot(line[i][0]-line[i-1][0],line[i][1]-line[i-1][1]));const L=D[D.length-1],at=(d:number):{p:Pt;n:Pt}=>{let i=1;while(i<line.length-1&&D[i]<d)i++;const t=(d-D[i-1])/(D[i]-D[i-1]),a=line[i-1],b=line[i],l=D[i]-D[i-1],n:Pt=[-(b[1]-a[1])/l,(b[0]-a[0])/l];return{p:[lin(a[0],b[0],t),lin(a[1],b[1],t)],n}},P=(d:number,k:number,h=0):V3=>{const q=at(d);return[q.p[0]+q.n[0]*(off+k),y(d)+h,q.p[1]+q.n[1]*(off+k)]},n=Math.ceil(L/24);
  for(let i=0;i<n;i++){const a=i*L/n,b=(i+1)*L/n;A.quad(P(a,half),P(b,half),P(b,-half),P(a,-half),'rock',0x4b4c4d);for(const e of[-1,1]){const k=e*(half+.2);A.beam(P(a,k,.35),P(b,k,.35),.4,1.1,'concrete',0xb9b6ad);N.bar(P(a,k,1.25),P(b,k,1.25),.05,'metal',0xaab0b1,5);N.quad(P(a,e*(half-.9)+.08,.03),P(b,e*(half-.9)+.08,.03),P(b,e*(half-.9)-.08,.03),P(a,e*(half-.9)-.08,.03),'plaster',0xe9e6da)}}
  const lanes=Math.round((half*2-1.8)/3.6);for(let k=1;k<lanes;k++){const e=-half+.9+k*(half*2-1.8)/lanes;for(let d=3;d<L-6;d+=9)N.quad(P(d,e+.07,.03),P(d+3.6,e+.07,.03),P(d+3.6,e-.07,.03),P(d,e-.07,.03),'plaster',0xe9e6da)}
  if(o.lamp)for(let d=18;d<L;d+=o.lamp){const e=o.rail??1,a=P(d,e*(half+.2),.5),b=P(d,e*(half+.2),9.5),h=P(d,e*(half-2.2),10);A.bar(a,b,.11,'metal',0x9aa1a3,6);A.bar(b,h,.08,'metal',0x9aa1a3,5);A.box(.9,.14,.4,'emissive',0xfff0d4,{x:h[0],y:h[1]-.1,z:h[2]});const g=P(d,0);s.glow(g[0],g[2],15,0xffe6bc,.8)}
  const w:Pt[]=[],ys:number[]=[];for(let i=0;i<=n;i++){const q=P(i*L/n,0);w.push(s.out([q[0],q[2]]));ys.push(q[1])}s.c.world.addStrip(w,half*2,ys);return{L,P,n}}
/** Woodlands Causeway beyond the border: a rock bank under the streamed roads, the northbound lanes carried on to the Johor shore, the railway and the water pipes. */
export function causeway(c:Ctx){const s=new Site(c,-9700,-18690,0,1500),A=s.all,N=s.near,y=5.2,ln=(q:number[][])=>q.map(e=>s.loc(e as Pt)),line=ln([[-9661.8,-18532.7],[-9769,-18872]]),D=Math.hypot(line[1][0]-line[0][0],line[1][1]-line[0][1]),t:Pt=[(line[1][0]-line[0][0])/D,(line[1][1]-line[0][1])/D],bed=(d:number)=>lin(1.75,4.75,cl(d/70)),P=(d:number,k:number,h=0):V3=>[line[0][0]+t[0]*d-t[1]*k,bed(d)+h,line[0][1]+t[1]*d+t[0]*k];
  road(s,ln([[-9685.8,-18636.7],[-9761.4,-18875]]),()=>y+.02,3.4,0,{lamp:38});
  const n=16;for(let i=0;i<n;i++){const a=i*D/n,b=(i+1)*D/n;A.quad(P(a,21),P(b,21),P(b,-19),P(a,-19),'concrete',0x8f8c82);for(const e of[-1,1]){const w=e>0?21:19,p=[P(a,e*w),P(b,e*w),P(b,e*(w+9),-7),P(a,e*(w+9),-7)] as [V3,V3,V3,V3];e>0?A.quad(p[3],p[2],p[1],p[0],'rock',0x8a867c):A.quad(...p,'rock',0x8a867c)}
    for(const k of[-14.8,-16.6])A.bar(P(a,k,.8),P(b,k,.8),.55,'metal',0x5f7f8f,9);for(const k of[16.6,18.04])N.beam(P(a,k,.2),P(b,k,.2),.08,.16,'metal',0x6b5a4c);for(let d=a;d<b;d+=1.6)N.beam(P(d,16.1,.08),P(d,18.5,.08),.26,.12,'timber',0x5c5046)}
  // The Johor shore, kept low and plain: land and a few low grey blocks, no detail.
  const J:Pt[]=([[-10017,-18679],[-9996,-18879],[-9951,-18973],[-9888,-18892],[-9774,-18827],[-9727,-18836],[-9743,-18960],[-9619,-18961],[-9529,-18925],[-9324,-19058],[-8945,-19304],[-9040,-19660],[-10500,-19660],[-10500,-18690]] as Pt[]).map(s.loc.bind(s)),r=c.rand(5);A.cap(J,y-.3,'rock',0x5d6a48);A.wall(J,-4,y-.25,'rock',0x8a867c);
  for(let i=0;i<46;i++){const q=s.loc([lin(-10440,-9100,r()),lin(-18960,-19600,Math.pow(r(),.8))]);if(!inPoly(q[0],q[1],inset(J,24)))continue;const h=7+r()*r()*20,w=22+r()*34,d=16+r()*22;A.box(w,h,d,'plaster',[0xa9aba6,0xa2a7a8,0xaea99f,0x9ca1a2][i%4],{x:q[0],y:y-1,z:q[1],ry:r()*.6})}
  s.done()}
/** Tuas Second Link, from where the streamed decks stop to the far shore: twin decks on piers, highest over the shipping channel. */
export function secondlink(c:Ctx){const s=new Site(c,-25600,-7850,0,2200),A=s.all,line=[[-24980,-7403],[-26212,-8307]].map(q=>s.loc(q as Pt)),L=1528,H=(d:number)=>lin(5.25,11,d/L)+12*Math.pow(Math.sin(Math.PI*cl(d/L)),1.5);
  for(const e of[-1,1]){const R=road(s,line,H,6.2,e*7.4,{lamp:46,rail:e}),n=Math.round(R.L/54);for(let i=0;i<R.n;i++){const a=i*R.L/R.n,b=(i+1)*R.L/R.n,k=(d:number)=>{const f=Math.abs(((d/R.L*n)%1)-.5)*2;return 2.2+1.7*f*f};for(const w of[-3,3])A.quad(R.P(a,w,-k(a)),R.P(b,w,-k(b)),R.P(b,w*2,-.2),R.P(a,w*2,-.2),panel,0xbcb9b0,[60,60,.1,0]);A.quad(R.P(a,-3,-k(a)),R.P(b,-3,-k(b)),R.P(b,3,-k(b)),R.P(a,3,-k(a)),panel,0xa9a69d,[60,60,.1,0]);A.quad(R.P(a,6.2,-.15),R.P(b,6.2,-.15),R.P(b,-6.2,-.15),R.P(a,-6.2,-.15),panel,0xa9a69d,[60,60,.1,0])}
    for(let i=1;i<n;i++){const d=i*R.L/n,p=R.P(d,0),t=R.P(d+1,0),ry=-Math.atan2(t[2]-p[2],t[0]-p[0]);A.box(2.6,p[1]+1.6,5,'concrete',0xb7b4ab,{x:p[0],y:-5,z:p[2],ry});A.box(3.4,1.6,7,'concrete',0xc2bfb6,{x:p[0],y:p[1]-5.2,z:p[2],ry});A.box(9,2.4,12,'concrete',0xa8a59b,{x:p[0],y:-1,z:p[2],ry})}}
  // A low plain shore for the far end to land on.
  const J=([[-26190,-8010],[-26150,-8240],[-26120,-8390],[-25930,-8620],[-25700,-8900],[-25900,-9150],[-26900,-9100],[-27100,-8400],[-26700,-7700],[-26400,-7760]] as Pt[]).map(s.loc.bind(s));A.cap(J,3.2,'rock',0x5d6a48);A.wall(J,-4,3.25,'rock',0x8a867c);s.done()}
/** A field of thin radio masts in the far west, on their mapped spots. The map gives no name or height: 45 m is a guess. */
export function westmasts(c:Ctx){const s=new Site(c,-18905,-5545,0,1500);for(const[x,z]of [[-18905.9,-5670.8],[-18984,-5670],[-19002.5,-5634.3],[-19019.2,-5688.2],[-19038.4,-5653.1],[-18897.4,-5582],[-18778.6,-5610.3],[-18784.9,-5555.9],[-18761.6,-5443.2],[-18957,-5474.3],[-18947.4,-5387.7],[-18892.6,-5516],[-19011.5,-5468],[-18876.5,-5705.9],[-18849.7,-5657],[-18869.9,-5403.2]]){const q=s.loc([x,z]);lattice(s,q[0],q[1],c.ground(x,z)-1,.9,45,.3,{red:true,slim:.5})}s.done()}
