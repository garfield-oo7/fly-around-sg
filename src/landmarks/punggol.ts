import * as T from 'three';import {once} from '../core/join';import {segDist} from '../core/geo';
import {Site,inset,lin,type Ctx,type Mat,type Model,type Pt,type V3} from './util';import {deck,on,pickets,slopingFloor,walkOn,wayOf,type Way} from './crossing';
/* The foot bridges over Punggol Waterway. Lines from the map, looks from photos of 2012 to 2023. */
const PALE=0xc9c6bc,BLACK=0x2c2d2d;const rnd=(k:number)=>Math.abs(Math.sin(k*12.9898)*43758.5453)%1;
const JEWEL:Pt[]=[[4514.6,-13747.8],[4496.5,-13745.2],[4460.5,-13744.9],[4450.9,-13745.8],[4443,-13749.6],[4436.1,-13757.2],[4435,-13764.4],[4435.4,-13775.1],[4438.7,-13780.8],[4442.4,-13784.8],[4448.7,-13788.7],[4458.3,-13790.3],[4467.3,-13787.9],[4479.5,-13784.4],[4513.4,-13783.9],[4522.3,-13781]];
/** Where two paths join on a bank, follow the cross slope up to the first rail.
 * The same triangles form the paving and the walkable surface. */
function approach(s:Site,w:Way,W:number,side:-1|1,start:number,end=0){
  const n=w.p.length-1;
  for(const [a,b] of [[0,start],[n,n-end]]){
    if(a===b)continue;
    const at=(i:number,e:number):V3=>{
      const p=on(w,i/n,e*W/2);
      if(i===b)return p;
      const [x,z]=s.out([p[0],p[2]]),ground=s.c.ground;
      const bank=ground(x,z)+(i===a?.04:.10);
      p[1]=Math.max(bank,w.y[b]-Math.abs(i-b)*(w.L/n)*(e?.28:.16));
      return p
    };
    // Guard the ramp above the bank. Stop short of the two paths that meet at its foot.
    for(const e of [-1,1])for(let j=0;j<(e===side?2:1);j++){
      const p=at(b+(j+1)*Math.sign(a-b),e),q=at(b+j*Math.sign(a-b),e);
      if(j===1&&side<0)for(let k=0;k<3;k++)p[k]=lin(p[k],q[k],.35);
      const edge=wayOf([[p[0],p[2]],[q[0],q[2]]],2,t=>lin(p[1],q[1],t));
      pickets(s,edge,0,{col:BLACK});railWall(s,edge,0)
    }
    // Retaining faces run below the low side of the bank, including where the span begins.
    const depth=3;
    for(const i of [a,b])for(const e of [-1,0]){
      const p=at(i,e),q=at(i,e+1),r:V3=[p[0],p[1]-depth,p[2]],t:V3=[q[0],q[1]-depth,q[2]];
      if(i===Math.min(a,b))s.all.quad(q,p,r,t,'concrete',PALE);else s.all.quad(p,q,t,r,'concrete',PALE)
    }
    for(let i=Math.min(a,b);i<Math.max(a,b);i++){
      for(const e of[-1,0]){
        const A=at(i,e+1),B=at(i+1,e+1),C=at(i+1,e),D=at(i,e);
        s.all.quad(A,B,C,D,'granite',0xb9b4a8);
        slopingFloor(s,A,B,D,depth);slopingFloor(s,B,C,D,depth)
      }
      for(const e of[-1,1]){
        const p=at(i,e),q=at(i+1,e),r:V3=[p[0],p[1]-depth,p[2]],t:V3=[q[0],q[1]-depth,q[2]];
        if(e>0)s.all.quad(p,r,t,q,'concrete',PALE);else s.all.quad(q,t,r,p,'concrete',PALE)
      }
    }
  }
  return {p:w.p.slice(start,n-end+1),r:w.r.slice(start,n-end+1),y:w.y.slice(start,n-end+1),L:w.L*(n-start-end)/n}
}
/** The floating wetlands of the map beside the bend. They reach a little further, over the two flower boxes that the park's edge puts on open water there. */
const RAFTS:Pt[][]=[[[4420.6,-13764],[4421.8,-13759.4],[4425.4,-13759.4],[4430,-13761.4],[4436.8,-13762.4],[4439.6,-13764.1],[4439.4,-13767.2],[4433.2,-13768.6],[4427,-13767.4]],[[4430.2,-13779],[4432.6,-13776.6],[4440.4,-13776.8],[4444,-13777.6],[4446.6,-13780.3],[4445,-13783.4],[4438.2,-13784.2],[4434,-13785.2],[4431.6,-13783]]];
/** A round column under the deck, down into the bed. */
const column=(s:Site,p:V3,r:number,under:number)=>{s.post(p[0],p[2],r,p[1]-under);
  const [x,z]=s.out([p[0],p[2]]);
  s.c.world.addPost(x,z,2*r,p[1]-under-.5,p[1]-under);
  s.all.cyl(r,r,p[1]-under+2,'concrete',PALE,{x:p[0],y:-2,z:p[2]},10);s.all.cyl(r*1.1,r*2,.5,'concrete',PALE,{x:p[0],y:p[1]-under-.5,z:p[2]},10)};
function tread(s:Site,m:Model,st:Way,width:number,u:number,v:number,high:number,y:number,floor:number,edge:number){
  const h=width/2,P=(t:number,o:number,Y:number):V3=>{const p=on(st,t,o);return[p[0],Y,p[2]]};
  const a=P(u,h,y),b=P(v,h,y),c=P(v,-h,y),d=P(u,-h,y);
  m.quad(a,b,c,d,'granite',floor);
  s.c.world.addSurface([a,b,c,d].map(q=>s.out([q[0],q[2]])),y,undefined,.41);
  if(high!==y)m.quad(d,P(u,-h,high),P(u,h,high),a,'concrete',edge);
  for(const e of[1,-1]){
    const q=[P(u,e*h,y-.3),P(v,e*h,y-.3),P(v,e*h,y),P(u,e*h,y)];
    if(e<0)q.reverse();
    m.quad(q[0],q[1],q[2],q[3],'concrete',edge)
  }
}
function railWall(s:Site,w:Way,offset:number){
  const n=w.p.length-1;
  for(let i=0;i<n;i++){
    const a=on(w,i/n,offset),b=on(w,(i+1)/n,offset);
    s.c.world.addWall(s.out([a[0],a[2]]),s.out([b[0],b[2]]),Math.min(a[1],b[1])-.4,Math.max(a[1],b[1])+1.1,false)
  }
}
/** The circular lookout has two open ends. The ribs stand outside the curved parapets. */
function lookout(s:Site,w:Way,W:number,lo:number,hi:number){
  const n=w.p.length-1,a=w.p[lo],b=w.p[hi],X=(a[0]+b[0])/2,Z=(a[1]+b[1])/2,Y=w.y[lo];
  const axis=Math.atan2(b[1]-a[1],b[0]-a[0]),R=4.25,gate=Math.asin(W/(2*R)),steel=0xb4b9b9;
  const at=(t:number,r:number):Pt=>[X+r*Math.cos(t),Z+r*Math.sin(t)];
  const ring=(r:number)=>Array.from({length:48},(_,j)=>at(j*Math.PI/24,r));
  const edge:Pt[]=[];
  for(const e of [1,-1]){
    const start=axis+(e<0?Math.PI:0)+gate,arc=Math.PI-2*gate;
    const curve=(r:number)=>Array.from({length:21},(_,i)=>at(start+arc*i/20,r));
    const corner=(i:number):Pt=>{
      const p=on(w,i/n,e*W/2);
      return [p[0],p[2]]
    };
    const side=[corner(e>0?hi:lo),...curve(R),corner(e>0?lo:hi)];
    edge.push(...side);
    s.c.world.addRail(side.map(s.out),Y-.4,Y+1.15);
    pickets(s,wayOf(side,.21,()=>Y),0,{col:BLACK,gap:.17});
    s.all.prism([...curve(R-.05),...curve(R-.29).reverse()],Y-.01,Y+.87,'granite',0xc5c2bc);
    // Six ribs on each side meet a small open crown. Keep the tie bars off both entrances.
    let last:V3|undefined;
    for(let i=0;i<6;i++){
      const t=start+arc*i/5;
      const point=(u:number):V3=>{
        const theta=lin(-.52,1.41,u),[x,z]=at(t,(R+.26)*Math.cos(theta));
        return [x,Y+1.05+(theta<0?3.6:3.05)*Math.sin(theta),z]
      };
      s.near.tube(Array.from({length:13},(_,k)=>point(k/12)),.088,'metal',steel,7,20);
      for(let j=0;j<6;j++)s.far.bar(point(j/6),point((j+1)/6),.14,'metal',steel,4);
      const tie=point(.55);
      if(last)s.all.bar(last,tie,.06,'metal',steel,6);
      last=tie
    }
  }
  const top=(j:number):V3=>{
    const [x,z]=at(j*Math.PI/12,(R+.26)*Math.cos(1.41));
    return [x,Y+1.05+3.05*Math.sin(1.41),z]
  };
  for(let j=0;j<24;j++)s.all.bar(top(j),top(j+1),.085,'metal',steel,6);
  s.all.prism(edge,Y-.92,Y-.04,'concrete',PALE);
  s.all.wall(edge,Y-.04,Y,'granite',0xb9b4a8);
  const outer=ring(3.52),inner=ring(1.4);
  s.all.cap(edge,Y,'granite',0xb9b4a8,undefined,[outer]);
  s.all.cap(outer,Y,'granite',0xa09688,undefined,[inner]);
  s.all.cap(inner,Y,'granite',0xc5c1b4);
  s.c.world.addSurface(edge.map(s.out),Y,undefined,.92)
}
/** Jewel Bridge over Punggol Waterway. */
export function jewel(c:Ctx){const s=new Site(c,4476,-13767,0,380,0),l=JEWEL.map(s.loc),y0=c.ground(...JEWEL[0])+.27,y1=c.ground(...JEWEL[15])+.08,W=4.2,span=wayOf(l,2.4,t=>lin(y0,y1,t)+Math.max(0,6.1-(y0+y1)/2)*Math.min(1,Math.sin(Math.PI*t)*1.6),3),w=approach(s,span,W,1,5,5);
  const rail={col:BLACK,gap:.24},nDeck=w.p.length-1;
  const mid=Math.round(nDeck/2),lo=mid-2,hi=mid+2;
  w.y[lo]=w.y[hi]=w.y[mid];
  lookout(s,w,W,lo,hi);
  const gaps:number[]=[];
  // The two stairs turn back under the outside edge to the park connector.
  for(const route of [
    [[4446,-13745.6],[4445,-13744.75],[4443.2,-13744.9],[4441.4,-13746.65],[4441.8,-13749.1]],
    [[4459.4,-13791.7],[4459.3,-13793.5],[4458.1,-13794.5],[4456.1,-13794.35],[4454.5,-13792.55]]
  ] as Pt[][]){
    const line=route.map(s.loc),[x,z]=line[0];
    let j=0,d=Infinity;
    for(let i=0;i<nDeck;i++){const p=on(w,(i+.5)/nDeck,-W/2),r=Math.hypot(x-p[0],z-p[2]);if(r<d){j=i;d=r}}
    gaps.push(j);
    const a=on(w,(j+.5)/nDeck,-W/2+.25),bottom=c.ground(...route[route.length-1])+.05;
    line[0]=[a[0],a[2]];
    const st=wayOf(line,.29,t=>lin(a[1],bottom,Math.max(0,(t-.05)/.95)),12),n=st.p.length-1,h=.92;
    deck(s.all,{...st,y:st.y.map(y=>y-.19)},h*2,.18,['concrete',PALE],['concrete',PALE],{every:2});
    for(let i=0;i<n;i++)tread(s,s.near,st,h*2,i/n,(i+1)/n,st.y[i],st.y[i+1],0xb9b4a8,PALE);
    for(const e of[-1,1]){const o=e*(h-.06);pickets(s,st,o,rail);railWall(s,st,o)}
  }
  for(const [first,last] of [[0,lo],[hi,nDeck]]){
    const span=part(w,first/nDeck,last/nDeck,w.L/nDeck);
    deck(s.all,span,W,.75,['granite',0xb9b4a8],['concrete',PALE],{under:2.4});
    pickets(s,span,W/2-.08,rail);
    let start=first;
    for(const end of [...gaps.filter(i=>i>=first&&i<last),last]){
      pickets(s,part(w,start/nDeck,end/nDeck,w.L/nDeck),-W/2+.08,rail);
      start=end+1
    }
    // Allow for the 15 mm difference between the bank mesh and the terrain grid.
    walkOn(s,span,W,{thickness:.75+.015,gate:(t,e)=>e<0&&gaps.includes(first+Math.floor(t*(last-first)))})
  }
  // Leave the turn and the landing beneath the north stair open.
  for(const t of [.10,.214,.328,.442,.556,.686,.784,.898])column(s,on(span,t),.42,.7);
  // Reeds and low shrubs on the rafts.
  for(const r of RAFTS){const p=r.map(s.loc),b=[Math.min(...p.map(v=>v[0])),Math.max(...p.map(v=>v[0])),Math.min(...p.map(v=>v[1])),Math.max(...p.map(v=>v[1]))],y=.62;s.all.prism(p,-.2,y,'rock',0x4a4633);s.all.cap(p,y+.02,'turf',0x5e6a35);
    const inn=inset(p,.5);let i=0;for(let x=b[0];x<b[1];x+=1.05)for(let z=b[2];z<b[3];z+=1.05){i++;const u=x+(rnd(i)-.5)*.7,v=z+(rnd(i+.4)-.5)*.7;if(!inn.reduce((o,A,k)=>{const B=inn[(k+1)%inn.length];return(A[1]>v)!==(B[1]>v)&&u<(B[0]-A[0])*(v-A[1])/(B[1]-A[1])+A[0]?!o:o},false))continue;s.tree((i%5===0?'heliconia':i%5===1||i%5===3?'reed':'shrub') as 'shrub',u,v,{y,h:.95+.7*rnd(i+.2),variant:i%2})}}
  for(let i=1;i<8;i++){const p=on(w,i/8);s.glow(p[0],p[2],7,0xffe2b8,.5)}s.done()}
const KELONG:Pt[]=[[5754.3,-13518.3],[5766.4,-13545.3],[5771.1,-13553],[5811.4,-13600.2],[5819.9,-13607],[5828.7,-13613.7],[5830.1,-13620.9]];
/** Kelong Bridge: thin poles lean every way along both sides and are tied into frames, like the fishing platforms it is named after. */
export function kelong(c:Ctx){const s=new Site(c,5794,-13570,0,380,0),l=KELONG.map(s.loc),y0=c.ground(...KELONG[0])+.08,y1=c.ground(...KELONG[6])+.08,W=3.6,POLE=0x8f827a,w=wayOf(l,2.6,t=>lin(y0,y1,t)+Math.max(0,8.3-(y0+y1)/2)*Math.min(1,Math.sin(Math.PI*t)*1.6),2),n0=w.p.length-1;
  // A thin wide slab on one narrower beam, dark cross pieces between them, and upright columns on footings.
  deck(s.all,w,W,.2,['timber',0x7c6c60],['concrete',PALE]);for(let i=0;i<n0;i++)s.all.beam(on(w,i/n0,0,-.68),on(w,(i+1)/n0,0,-.68),1.5,.86,'concrete',0xd8d5cb);const m=Math.round(w.L/2.6);for(let i=1;i<m;i++)s.near.beam(on(w,i/m,-W/2-.5,-.31),on(w,i/m,W/2+.5,-.31),.16,.2,'plaster',0x6f625b);
  // Leave the last bay open to the east footpath. The first pier clears the Waterway below.
  const end=1-1/n0;
  for(const e of[-1,1])pickets(s,e>0?part(w,0,end,2.6):w,e*(W/2-.08),{col:0x2c2c2e,gap:.2});for(const t of[.245,.4,.6,.8]){const p=on(w,t),g=c.ground(...s.out([p[0],p[2]]));s.post(p[0],p[2],.36,p[1]-1);s.all.cyl(.36,.36,p[1]+1,'concrete',0xd8d5cb,{x:p[0],y:-2,z:p[2]},12);s.all.cyl(.95,.7,.9,'concrete',PALE,{x:p[0],y:Math.min(Math.max(g,0),.9)-.35,z:p[2]},10)}
  let seed=11;const R=()=>(seed=seed*16807%2147483647)/2147483647-.5;for(const e of[-1,1]){const n=Math.round(w.L/1.15);let last:V3|null=null;for(let i=1;i<n;i++){const t=(i+R()*.6)/n;if(t<.06||t>.95)continue;
      // One in three stands in the water or on the bank, the others hang from the cross pieces.
      const p=on(w,t,e*(W/2+.3)),g=c.ground(...s.out([p[0],p[2]])),long=i%3===0,low=long?Math.max(g,-.4)-.5-p[1]:-.75+R()*.7,a=on(w,t+R()*.012*(long?2:.4),e*(W/2+.3+(long?.5+R():R()*.2)),low),b=on(w,t+R()*.022,e*(W/2+.3+R()*.7),2.3+R()*2.3),r=long?.095:.07;if(long){
        const [x,z]=s.out([a[0],a[2]]);
        if(segDist(x,z,[5760.4,-13553.9],[5771.1,-13528.7])<2.2)a[1]=p[1]-.85;
        s.far.bar(a,b,.12,'plaster',POLE,3)}
      s.near.bar(a,b,r,'plaster',POLE,6,r*.9);
      // Now and then a straight pole ties two heads together, over the rail.
      if(last&&i%6<2)s.near.bar(last,b,.055,'plaster',POLE,5);last=i%6===5||i%6===0?b:i%6===1?null:last}
    // Frames that stand over the deck's edge.
    for(let i=1;i<9;i++){const t=.1+.8*i/9.5+R()*.02,a=on(w,t,e*(W/2+.32),-.6),b=on(w,t+R()*.01,e*(W/2+.36),3.1+R()*.5),f=on(w,t+(3.1+R())/w.L,e*(W/2+.32),-.6),g=on(w,t+(3.2+R())/w.L,e*(W/2+.36),3+R()*.7);for(const[p,q]of[[a,b],[f,g],[b,g]])s.near.bar(p,q,.07,'plaster',POLE,6)}}
  walkOn(s,w,W,{exact:true,gate:(t,e)=>e>0&&t>end});s.done()}
/** Adventure Bridge: a narrow suspension bridge in red-brown steel, hung from posts at its ends and two frames between. */
export function adventure(c:Ctx){const A:Pt=[5353.3,-13986.8],B:Pt=[5361.2,-14036],s=new Site(c,(A[0]+B[0])/2,(A[1]+B[1])/2,Math.atan2(B[1]-A[1],B[0]-A[0]),340,0),L=Math.hypot(A[0]-B[0],A[1]-B[1]),W=2.2,WIDE=1.95,RED=0x7d5a4c;
  const bank=(x:number,z:number)=>c.ground(...s.out([x,z]));
  const lip=(x:number)=>Math.max(...[-WIDE,0,WIDE].map(z=>bank(x,z)))+.04;
  const y0=Math.max(lip(-L/2),c.ground(...A)+.1),y1=lip(L/2),
  // The Waterway path crosses 16 m in. Keep the rail bottoms above walkers there.
  w=wayOf([[-L/2,0],[L/2,0]],1.65,t=>Math.min(y0+5.2*t,y1+6.65*(1-t),6.68));
  w.y=w.y.map((y,i,Y)=>i&&i<Y.length-1?(Y[i-1]+2*y+Y[i+1])/4:y);
  deck(s.all,w,W,.16,['timber',0x7d6a5b],['timber',0x5d4a3e]);const n=w.p.length-1;
  for(const e of[-1,1]){const z=e*(W/2+.05),rail=(a:(h:number)=>V3,b:(h:number)=>V3,i:number)=>{s.all.beam(a(1.15),b(1.15),.08,.12,'metal',RED);s.near.beam(a(-.12),b(-.12),.08,.2,'metal',RED);s.near.bar(a(-.1),a(1.15),.04,'metal',RED,4);s.near.bar(i&1?a(0):a(1.1),i&1?b(1.1):b(0),.03,'metal',RED,4);for(const h of[.35,.62,.9])s.near.bar(a(h),b(h),.012,'metal',0x8a7a70,3)};
    // At both ends the rail opens out to meet the thick posts.
    for(let i=0;i<n;i++)rail(h=>on(w,i/n,i?z:e*WIDE,h),h=>on(w,(i+1)/n,i===n-1?e*WIDE:z,h),i);for(const t of[0,1]){const u=t?(n-1)/n:1/n,p=on(w,t,e*WIDE),q=on(w,t,e*W/2),o=on(w,u,e*W/2);
      c.world.addWall(s.out([p[0],p[2]]),s.out([o[0],o[2]]),Math.min(p[1],o[1])-.4,Math.max(p[1],o[1])+1.2,false);
      slopingFloor(s,p,q,o);
      const [b,d]=(e>0)===(t===0)?[o,q]:[q,o],below=(v:V3):V3=>[v[0],v[1]-.16,v[2]];
      s.all.tri(p,b,d,'timber',0x7d6a5b);
      s.all.tri(below(p),below(d),below(b),'timber',0x5d4a3e);
      const [u0,u1]=b===o?[p,o]:[o,p];
      s.all.quad(u0,below(u0),below(u1),u1,'timber',0x5d4a3e);
      s.near.bar(on(w,t,e*WIDE,-.1),on(w,t,e*WIDE,1.15),.045,'metal',RED,4)}
    // Posts: thick ones at the ends, slim pairs between, and the cable that sags from top to top.
    const T_=[0,.4,.7,1],off=(t:number)=>t%1?z+e*.35:e*(WIDE+.2),top=(t:number)=>on(w,t,off(t),4.2);T_.forEach((t,i)=>{for(const o of t%1?[-.032,.032]:[0]){const p=on(w,t+o,off(t)),h=p[1]+4.4,g=t%1?-1.5:p[1]-1.5;s.post(p[0],p[2],t%1?.12:.165,h);s.all.cyl(t%1?.12:.165,t%1?.12:.165,h-g,'metal',RED,{x:p[0],y:g,z:p[2]},t%1?8:12);s.all.cyl(t%1?.12:.165,.03,.06,'metal',RED,{x:p[0],y:h,z:p[2]},8)}if(i){const a=top(T_[i-1]),b=top(t),f=(k:number):V3=>[lin(a[0],b[0],k),lin(a[1],b[1],k)-2.35*4*k*(1-k),lin(a[2],b[2],k)];const m=Math.round((t-T_[i-1])*L/1.65);for(let k=0;k<m;k++){s.all.bar(f(k/m),f((k+1)/m),.03,'metal',0x3d3633,4);if(k){const p=f(k/m);s.near.bar(p,on(w,lin(T_[i-1],t,k/m),z,1.15),.012,'metal',0x4a3d37,3);s.near.box(.2,.07,.12,'metal',0x8a5a48,{x:p[0],y:p[1]-.05,z:p[2]})}}}});
    // Steel ropes hold the end posts back. Low white walls stand where the bridge meets the bank.
    for(const t of[0,1]){const a=top(t),k=t?1:-1,x0=a[0]+k*3.6,z0=a[2]+e*1.1,o:V3=[x0,c.ground(...s.out([x0,z0]))+.08,z0],q=(f:number):V3=>[lin(a[0],o[0],f),lin(a[1],o[1],f),lin(a[2],o[2],f)];s.all.bar(a,o,.022,'metal',0xa9adab,5);s.near.bar(q(.7),q(.76),.045,'metal',0xc9cccb,6);s.near.bar(q(.88),q(.97),.05,'metal',0xb9bcbb,6);s.all.box(.7,.5,.7,'concrete',PALE,{x:o[0],y:o[1]-.4,z:o[2]});
      const g=t?y1:y0,x=t?L/2:-L/2;for(const[u,v,h]of[[.1,.35,.5],[-.35,.8,.42],[-.7,1.3,.3]])s.near.box(.75,h+.8,.55,'skin',0xf0eee6,{x:x+k*u*-1,y:g-.8,z:e*(WIDE+.2+v),ry:e*k*.6})}}
  // Two plates on the opened rails: the name, and the sign that sends riders off their bicycles.
  for(const[e,t,h,q,b,f]of[[1,'ADVENTURE BRIDGE',.16,.13,0x8d9698,0xf4f4f0],[-1,'DISMOUNT AND PUSH',.42,.075,0xe9e7e0,0x26262a]] as [number,string,number,number,number,number][]){const p=on(w,0,e*WIDE),r=on(w,1/n,e*W/2),x=lin(p[0],r[0],.5)-.06,z=lin(p[2],r[2],.5),a=Math.atan2(r[2]-p[2],r[0]-p[0]),y=p[1]+(e>0?.92:.55);s.near.box(e>0?1.05:.55,h+(e>0?.02:.16),.03,'skin',b,{x,y:y-.05,z,ry:-a});const m=Math.sign(e),X=Math.sin(a)*m,Z=-Math.cos(a)*m;s.text(t,{x:x+X*.03,y:y+h*(e>0?.18:.5),z:z+Z*.03,h:Math.atan2(X,-Z),size:q,maxW:e>0?.98:.5,color:f,font:'bold',glow:0})}
  for(const t of[.368,.432,.668,.732])for(const h of[4.05,3.55]){const a=on(w,t,-W/2-.4,h),b=on(w,t,W/2+.4,h);s.all.beam(a,b,.12,.14,'metal',RED)}
  // The north bank climbs across the landing as well as along it.
  const end=L/2,lipAt=(z:number)=>on(w,1,z),landAt=(z:number):V3=>[end+1.1,bank(end+1.1,z)+.045,z];
  const base=(p:V3):V3=>[p[0],y1-1.2,p[2]];
  for(const z of[0,WIDE]){
    const a=lipAt(z),b=landAt(z),d=lipAt(z-WIDE),f=landAt(z-WIDE);
    s.all.quad(a,b,f,d,'concrete',PALE);
    slopingFloor(s,a,b,d);slopingFloor(s,b,f,d);
    s.all.quad(b,base(b),base(f),f,'concrete',PALE)
  }
  for(const z of[-WIDE,WIDE]){
    const [a,b]=z>0?[lipAt(z),landAt(z)]:[landAt(z),lipAt(z)];
    s.all.quad(a,base(a),base(b),b,'concrete',PALE)
  }
  walkOn(s,w,W,{h:1.2,exact:true,gate:t=>t<1/n||t>1-1/n});s.done()}
/** Thin three-sided rods, each through its own points: bent or cut bars by the hundred in one shape. */
function rods(m:Model,L:V3[][],r:number,mat:Mat,col:number){const p:number[]=[],ix:number[]=[];for(const l of L){const o=p.length/3;for(const q of l)for(let k=0;k<3;k++){const a=k*2.0944;p.push(q[0]+Math.cos(a)*r,q[1],q[2]-Math.sin(a)*r)}for(let j=0;j+1<l.length;j++)for(let k=0;k<3;k++){const a=o+j*3+k,b=o+j*3+(k+1)%3;ix.push(a,b,b+3,a,b+3,a+3)}}
  if(!p.length)return;const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(p,3));g.setIndex(ix);g.computeVertexNormals();m.add(once(g),mat,col)}
/** A stretch of a way, with the same edges. */
const part=(w:Way,a:number,b:number,step=2):Way=>{const n=Math.max(1,Math.round(w.L*(b-a)/step)),q=Array.from({length:n+1},(_,i)=>{const t=lin(a,b,i/n),p=on(w,t),r=on(w,t,1);return{p,r:[r[0]-p[0],r[2]-p[2]] as Pt}});return{p:q.map(v=>[v.p[0],v.p[2]]),y:q.map(v=>v.p[1]),r:q.map(v=>v.r),L:w.L*(b-a)}};
/** Metres from a point to the middle of a way. */
const from=(w:Way,x:number,z:number)=>{let D=1e9;for(let i=1;i<w.p.length;i++){const a=w.p[i-1],b=w.p[i],u=b[0]-a[0],v=b[1]-a[1],t=Math.max(0,Math.min(1,((x-a[0])*u+(z-a[1])*v)/(u*u+v*v||1)));D=Math.min(D,Math.hypot(x-a[0]-u*t,z-a[1]-v*t))}return D};
/** The stretches of an edge where `open` is not true. */
function runs(w:Way,open:(t:number)=>boolean):[number,number][]{const n=Math.round(w.L*5),R:[number,number][]=[];let a=-1;for(let i=0;i<=n;i++){const o=open(i/n);if(!o&&a<0)a=i/n;if(a>=0&&(o||i===n)){const b=o?(i-1)/n:1;if((b-a)*w.L>.4)R.push([a,b]);a=-1}}return R}
const WAVE:Pt[]=[[6388.7,-13101.3],[6389.6,-13106],[6391.2,-13110.2],[6392.7,-13114.3],[6396.1,-13120.9],[6400.1,-13125.6],[6406.2,-13130.9],[6412.4,-13134.4],[6419.1,-13137.4]];
/** The cycle bridge along the north bank that Wave Bridge runs into. */
const NORTH:Pt[]=[[6492.2,-13082.9],[6489.5,-13085],[6467.6,-13101.6],[6445.6,-13118],[6419.1,-13137.4],[6394.1,-13155.6],[6387.8,-13160.2],[6371.7,-13171.1]];
/** Wave Bridge: a bent concrete deck, high and level over the water on single columns, with a black rail whose bars swell in and out like waves. Its south end folds back on itself as a ramp. */
export function wave(c:Ctx){const s=new Site(c,6403,-13114,.17,340,.6),W=2.8,TOP=5,FLOOR=0x93897f,EDGE=0xe6e5de,g0=c.ground(...s.out([-7.4,24.2]))+.06,
  w=wayOf([[-12.1,18.9],[-12.1,14.9],...WAVE.slice(1).map(s.loc)],1.9,()=>TOP,2),c0=c.ground(...NORTH[0])+.08,c1=c.ground(...NORTH[7])+.08,CW=3.1,
  span=wayOf(NORTH.map(s.loc),2.9,t=>{const d=t*145;return d<46?lin(c0,TOP,d/46)+.45*Math.min(1,d/6,(46-d)/28):d>99?lin(TOP,c1,(d-99)/46):TOP},1),n=approach(s,span,CW,-1,3);
  // An edge slab over a deep beam that tapers down to the columns.
  const girder=(v:Way,wide:number,deep:number,low:number)=>{deck(s.all,v,wide,.3,['concrete',EDGE],['concrete',EDGE],{every:2});const b:Way={...v,y:v.y.map(y=>y-.3)},k=Math.round((v.p.length-1)/2);for(const[a,h,e,f]of[[wide/2-.12,0,low/2,-deep],[low/2,-deep,-low/2,-deep],[-low/2,-deep,-wide/2+.12,0]])s.all.surf(k,1,(t,q)=>q?on(b,t,a,h):on(b,t,e,f),'concrete',PALE,{uv:(t,q)=>[t*v.L,q*wide]});s.all.surf(k,1,(t,q)=>on(v,t,(wide/2-.24)*(1-2*q),.015),'granite',FLOOR,{uv:(t,q)=>[t*v.L,q*wide]})};
  girder(w,W,.95,1.3);girder(n,CW,.6,1.5);
  /** The rail: flat posts on the ledge, a top rail, and bars that belly out more or less from one to the next. */
  let run=0;const waves=(v:Way,o:number)=>{const H=1.12,m=Math.max(1,Math.round(v.L/.2)),L:V3[][]=[];for(let i=0;i<=m;i++){const t=i/m,A=.15*Math.sin((run+t*v.L)*.78);L.push([[.05,0],[.3,.85],[.54,1],[.82,.3],[H,0]].map(([h,f])=>on(v,t,o+A*f,h)))}run+=v.L;rods(s.near,L,.017,'metal',BLACK);const e=Math.max(1,Math.round(v.L/1.9));for(let i=0;i<=e;i++)s.near.bar(on(v,i/e,o,-.05),on(v,i/e,o,H),.034,'metal',BLACK,4);
    const k=v.p.length-1;for(let i=0;i<k;i++){s.near.beam(on(v,i/k,o,H),on(v,(i+1)/k,o,H),.08,.045,'metal',BLACK);s.near.beam(on(v,i/k,o,.06),on(v,(i+1)/k,o,.06),.03,.03,'metal',BLACK)}const f=Math.ceil(k/4);for(let i=0;i<f;i++)for(const h of[H,.5])s.far.beam(on(v,i/f,o,h),on(v,(i+1)/f,o,h),.07,.12,'metal',BLACK)};
  // Where the two decks meet, both rails open.
  const onNorth=(t:number,o:number)=>{const p=on(w,t,o);return from(n,p[0],p[2])<CW/2-.05},onWave=(t:number,o:number)=>{const p=on(n,t,o);return from(w,p[0],p[2])<W/2-.05};
  for(const e of[1,-1]){
    const o=e*(W/2-.12),q=e*(CW/2-.1);
    for(const[a,b]of runs(w,t=>onNorth(t,o))){const edge=part(w,a,b,1.9);waves(edge,o);railWall(s,edge,o)}
    for(const[a,b]of runs(n,t=>onWave(t,q))){const edge=part(n,a,b,2.9);pickets(s,edge,q,{col:BLACK,gap:.22});railWall(s,edge,q)}
  }
  c.world.addStrip(w.p.map(s.out),W,w.y);
  c.world.addStrip(n.p.map(s.out),CW,n.y);
  // The ramp in the bridge's own frame: up along the first leg, round a landing, back along the second, and round again onto the deck. A solid block carries it.
  const ya=g0+(TOP-g0)*10.5/15.7,B=-.8,wall=(a:V3,b:V3)=>{waves(wayOf([[a[0],a[2]],[b[0],b[2]]],1.9,t=>lin(a[1],b[1],t)),0);c.world.addWall(s.out([a[0],a[2]]),s.out([b[0],b[2]]),Math.min(a[1],b[1])-.4,Math.max(a[1],b[1])+1.1,false)},
  block=(x0:number,x1:number,z0:number,z1:number,y0:number,y1:number,top=true)=>{const Q=(a:V3,b:V3,d:V3,e:V3,m:Mat='concrete',k=PALE)=>s.all.quad(a,b,d,e,m,k);s.under([[(x0+x1)/2,z0],[(x0+x1)/2,z1]],Math.abs(x1-x0),[y0,y1]);if(top){Q([x0,y0,z0],[x1,y0,z0],[x1,y1,z1],[x0,y1,z1]);Q([x0+.2,y0+.015,z0],[x1-.2,y0+.015,z0],[x1-.2,y1+.015,z1],[x0+.2,y1+.015,z1],'granite',FLOOR)}Q([x0,B,z0],[x1,B,z0],[x1,y0,z0],[x0,y0,z0]);Q([x1,B,z0],[x1,B,z1],[x1,y1,z1],[x1,y0,z0]);Q([x1,B,z1],[x0,B,z1],[x0,y1,z1],[x1,y1,z1]);Q([x0,B,z1],[x0,B,z0],[x0,y0,z0],[x0,y1,z1])};
  block(-8.5,-6.3,24.2,13.7,g0,ya);block(-10.7,-6.3,13.7,11.5,ya,ya);block(-10.7,-8.5,18.9,13.7,TOP,ya);block(-13.5,-8.5,21,18.9,TOP,TOP);block(-13.2,-10.7,18.9,11.5,TOP-.3,TOP-.3,false);
  c.world.addStrip([[-7.4,24.2],[-7.4,13.7]].map(p=>s.out(p as Pt)),2.2,[g0,ya]);s.floor([[-10.7,13.9],[-6.3,13.9],[-6.3,11.5],[-10.7,11.5]],ya);c.world.addStrip([[-9.6,13.7],[-9.6,18.9]].map(p=>s.out(p as Pt)),2.2,[ya,TOP]);s.floor([[-13.5,21],[-8.5,21],[-8.5,18.7],[-13.5,18.7]],TOP);
  wall([-6.4,g0,24],[-6.4,ya,13.7]);wall([-6.4,ya,13.7],[-6.4,ya,11.6]);wall([-6.4,ya,11.6],[-10.6,ya,11.6]);wall([-8.55,ya,13.7],[-8.55,TOP,18.9]);wall([-8.6,TOP,18.9],[-8.6,TOP,20.9]);wall([-8.6,TOP,20.9],[-13.4,TOP,20.9]);wall([-13.4,TOP,20.9],[-13.4,TOP,18.9]);wall([-8.4,g0+(ya-g0)*3.2/10.5,21],[-8.4,g0,24]);
  // Single round columns: two at the water's edges, and a row of slimmer ones under the cycle bridge, clear of the path and the side canal.
  const pier=(p:V3,r:number,deep:number)=>{s.all.cyl(r,r,p[1]-deep+2,'concrete',0xd8d5cb,{x:p[0],y:-2,z:p[2]},12);const o=s.out([p[0],p[2]]);c.world.addPost(o[0],o[1],r,-2,p[1]-1)};
  for(const q of[[6391.7,-13111.2],[6408.4,-13132.2]] as Pt[]){const l=s.loc(q);let b=0,D=1e9;for(let i=0;i<=80;i++){const p=on(w,i/80),d=Math.hypot(p[0]-l[0],p[2]-l[1]);if(d<D){D=d;b=i/80}}pier(on(w,b),.46,1.2)}for(const d of[20,33,46,60,74.5,95.5,109,122])pier(on(span,d/145),.36,.85);
  for(const t of[.15,.4,.65,.9]){const p=on(w,t);s.glow(p[0],p[2],6,0xffe2b8,.4)}s.done()}
const SUNRISE:Pt[]=[[7303.6,-12496.9],[7300.2,-12496.2],[7297.9,-12494.3],[7297.9,-12492.1],[7299.2,-12489.6],[7304.9,-12486.1],[7310.7,-12482.5],[7316.5,-12479],[7322.5,-12474.9],[7325.9,-12470.2],[7326.8,-12468.6],[7326.5,-12463.9],[7325.3,-12460],[7323.5,-12456.3],[7319.3,-12453.3],[7314.6,-12452],[7310.1,-12451.9],[7305.9,-12453],[7301.4,-12456.4],[7296.7,-12462.2],[7292,-12467.9],[7287.3,-12473.7]];
/** The red boardwalk that winds along the south shore in front of the bridge. */
const RED:Pt[]=[[7309.7,-12443.3],[7316.8,-12443.6],[7319.6,-12443.2],[7321.3,-12440.9],[7321.2,-12438.1],[7321.9,-12435.5],[7325.8,-12432.2],[7325.9,-12429.8],[7325.5,-12427],[7325.5,-12424.9],[7327,-12422.4],[7327.3,-12419.1],[7326,-12416.9]];
function redwalk(s:Site){const c=s.c,g0=c.ground(...RED[0])+.06,g1=c.ground(...RED[12])+.06,l=RED.map(s.loc),W=2.4,COL=0x584039,top=Math.max(...RED.map(p=>c.ground(...p)))+.12,w=wayOf(l,.9,t=>{const k=Math.min(1,Math.min(t,1-t)*7);return Math.max(lin(g0,g1,t),lin(lin(g0,g1,t),top,k*k*(3-2*k)))},2);
  deck(s.all,w,W,.16,['timber',0x6b5a50],['timber',0x463430]);for(const e of[-1,1]){pickets(s,w,e*(W/2-.06),{col:COL,gap:.15,h:1.08,mat:'timber'});const n=w.p.length-1;for(let i=0;i<n;i+=2)s.far.beam(on(w,i/n,e*W/2,.55),on(w,Math.min(1,(i+2)/n),e*W/2,.55),.05,.9,'timber',COL);
    for(let i=0;i<=n;i+=2)s.near.beam(on(w,i/n,e*(W/2-.06),-1.6),on(w,i/n,e*(W/2-.06),1.12),.1,.1,'timber',COL)}
  // Thick planting between the boards and the path, and on the banks by the bridge.
  const PATH:Pt[]=[[7315,-12402.1],[7318.1,-12415.9],[7317.1,-12423],[7312.4,-12431],[7305.6,-12443],[7280.8,-12466.2]],K=['shrub','fern','shrub','heliconia','fern'] as const,put=(x:number,z:number,i:number)=>{const g=c.ground(x,z);if(c.world.terrain(x,z)===null||g<1.4||PATH.some((a,k)=>k&&segDist(x,z,PATH[k-1],a)<2.4)||RED.some((a,k)=>k&&segDist(x,z,RED[k-1],a)<1.75))return;const p=s.loc([x,z]);s.tree(K[i%5],p[0],p[1],{y:g-.1,h:.7+.7*rnd(i+.7),spread:1.25,variant:i%2})};
  for(let i=0;i<150;i++){const u=rnd(i)*11.99,k=Math.floor(u),a=RED[k],b=RED[k+1],q=rnd(i+.31)*6.2831,d=1.6+3.2*rnd(i+.62);put(lin(a[0],b[0],u-k)+Math.cos(q)*d,lin(a[1],b[1],u-k)+Math.sin(q)*d,i)}
  walkOn(s,w,W);}
/** Sunrise Bridge: two ramps on leaning poles climb to a wide bend high over the water, which stands on fat legs set in Vs and carries a slatted roof, benches and a curling stair. */
export function sunrise(c:Ctx){const s=new Site(c,7310,-12470,0,340,.6),TOP=5.6,WHITE=0xe2e1da,SHADE=0xc4c3bb,FLOOR=0x93887f,BROWN=0x6d5a4d,g0=c.ground(...SUNRISE[0])+.06,g1=c.ground(...SUNRISE[21])+.06,w=wayOf(SUNRISE.map(s.loc),1.8,()=>TOP,2),n=w.p.length-1;
  const tOf=(x:number,z:number,offset=0)=>{const l=s.loc([x,z]);let D=1e9,b=0;for(let i=0;i<=n*4;i++){const p=on(w,i/n/4,offset),d=Math.hypot(p[0]-l[0],p[2]-l[1]);if(d<D){D=d;b=i/n/4}}return b},ease=(k:number)=>{k=Math.max(0,Math.min(1,k));return k*k*(3-2*k)},
    a=tOf(7321,-12476),b=tOf(7304,-12454.4),half=(t:number)=>1.6+1.15*ease((t-a)*w.L/8)*ease((b-t)*w.L/8);w.y=w.p.map((_,i)=>{const t=i/n;return t<a?lin(g0,TOP,t/a):t>b?lin(TOP,g1,(t-b)/(1-b)):TOP});
  const land=(p:V3)=>c.ground(...s.out([p[0],p[2]])),A=s.all,N=s.near,F=s.far;
  // A thin slab with a white edge, a beam along the middle, and brackets between them.
  const uv=(t:number,v:number):[number,number]=>[t*w.L,v*3];A.surf(n,1,(t,v)=>on(w,t,half(t)*(1-2*v)),'concrete',WHITE,{uv});A.surf(n,1,(t,v)=>on(w,t,(half(t)-.3)*(1-2*v),.015),'granite',FLOOR,{uv});for(const e of[1,-1])A.surf(n,1,(t,v)=>on(w,t,e*half(t),e>0?-.28*(1-v):-.28*v),'concrete',WHITE,{uv});A.surf(n,1,(t,v)=>on(w,t,half(t)*(2*v-1),-.28),'concrete',SHADE,{uv});
  {const m=n>>1,q=(t:number)=>half(t)*.42;for(const[x,h,y,k]of[[1.25,-.28,1,-.85],[1,-.85,-1,-.85],[-1,-.85,-1.25,-.28]])A.surf(m,1,(t,v)=>v?on(w,t,q(t)*x,h):on(w,t,q(t)*y,k),'concrete',SHADE,{uv});for(let i=1;i<w.L/2.3;i++){const t=i*2.3/w.L,r=w.r[Math.round(t*n)],f:Pt=[r[1]*.09,-r[0]*.09],P=(o:number,h:number,k:number):V3=>{const p=on(w,t,o,h);return[p[0]+f[0]*k,p[1],p[2]+f[1]*k]};for(const e of[1,-1]){const u=e*q(t)*1.05,v=e*(half(t)-.12);for(const k of[1,-1])N.tri(...((k*e>0?[P(u,-.28,k),P(u,-.72,k),P(v,-.28,k)]:[P(u,-.28,k),P(v,-.28,k),P(u,-.72,k)]) as [V3,V3,V3]),'concrete',SHADE);const Q=[P(u,-.72,-1),P(u,-.72,1),P(v,-.28,1),P(v,-.28,-1)];if(e<0)Q.reverse();N.quad(Q[0],Q[1],Q[2],Q[3],'concrete',SHADE)}}}
  // Fat legs in Vs across the bend, their feet together in a planted ring.
  const slab=(p:V3,q:V3,r:Pt,x0:number,x1:number,d:number,col:number)=>{const f:Pt=[r[1]*d,-r[0]*d],C=[[1,1],[1,-1],[-1,-1],[-1,1]],K=(o:V3,x:number,k:number):V3=>[o[0]+r[0]*x*C[k][0]+f[0]*C[k][1],o[1],o[2]+r[1]*x*C[k][0]+f[1]*C[k][1]];for(let k=0;k<4;k++){const m=(k+1)%4;A.quad(K(p,x0,m),K(p,x0,k),K(q,x1,k),K(q,x1,m),'concrete',col)}};
  const feet=[tOf(7325.8,-12461.8),tOf(7315.6,-12452.2),tOf(7304.6,-12453.9)];feet.forEach((t,j)=>{const g=on(w,t),r=w.r[Math.round(t*n)],y=Math.max(land(g),0),wet=c.world.terrain(...s.out([g[0],g[2]]))===null;for(const e of[1,-1]){const p=on(w,t,e*.46),q=on(w,t,e*1.75,-.6);p[1]=wet?-1.5:y-.6;slab(p,q,r,.36,.5,.36,WHITE)}s.post(g[0],g[2],.8,3);
    if(wet&&j<2){A.cyl(1.9,1.9,.75,'concrete',0x6e5f55,{x:g[0],y:-.35,z:g[2]},12);A.cyl(1.72,1.72,.05,'rock',0x43382b,{x:g[0],y:.38,z:g[2]},10);for(let i=0;i<13;i++){const u=i*2.4,d=.85+.7*rnd(i+j);s.tree((i%4===0?'heliconia':i%4===2?'shrub':'reed') as 'shrub',g[0]+Math.cos(u)*d,g[2]+Math.sin(u)*d,{y:.4,h:.9+.6*rnd(i+.3),variant:i%2})}}});
  const crest=(t:number)=>t>a-.01&&t<b+.02;
  // Ramps: concrete posts stand along the inner edge and run on below the deck as poles that lean every way, like a kelong's. The outer edge has poles only.
  // The two directions of the promenade meet at the foot of the ramp.
  const entry=2/n,IN=(t:number)=>half(t)-.16,m=Math.round(w.L/2.4),at:number[]=[];for(let i=0;i<=m;i++){const t=(i+.2)/(m+.4);if(t<entry)continue;const r=w.r[Math.round(t*n)],o=IN(t),p=on(w,t,o,-.3),q=on(w,t,o,1.5);at.push(t);slab(p,q,r,.13,.13,.13,WHITE);
    if(!crest(t))for(const e of[1,-1]){const k=on(w,t,e*o,-.25),g=land(k);if(k[1]-g<.7)continue;const h=k[1]-g,f=on(w,Math.max(0,Math.min(1,t+(rnd(i*3+e)-.5)*.62*h/w.L)),e*(o+(rnd(i+e*7)-.5)*.5));f[1]=Math.min(g,1.2)-.8;A.bar(f,k,.13,'concrete',WHITE,4)}}
  for(const d of[27,36,w.L-17,w.L-9]){const t=d/w.L,p=on(w,t,0,-.8),g=land(p);if(p[1]-g>.5)slab([p[0],Math.min(g,1)-1,p[2]],p,w.r[Math.round(t*n)],.42,.42,.3,WHITE);s.post(p[0],p[2],.45,1.6)}
  // Black bars of many lengths between a top and a bottom rail.
  const bars=(of:(t:number)=>number,t0:number,t1:number,seed:number)=>{const L=(t1-t0)*w.L,k=Math.round(L/.17),R:V3[][]=[];for(let i=1;i<k;i++){const t=lin(t0,t1,i/k),x=rnd(i+seed),y=rnd(i*2+seed);R.push([on(w,t,of(t),x<.3?.32+.4*y:.08),on(w,t,of(t),x>.68?.5+.4*y:1.05)])}rods(N,R,.02,'metal',BLACK);const u=Math.max(1,Math.round(L/1.8));for(let i=0;i<u;i++){const x=lin(t0,t1,i/u),y=lin(t0,t1,(i+1)/u);for(const[h,d]of[[1.08,.07],[.1,.04]])N.beam(on(w,x,of(x),h),on(w,y,of(y),h),d,.05,'metal',BLACK)}const f=Math.max(1,Math.round(L/7.5));for(let i=0;i<f;i++){const x=lin(t0,t1,i/f),y=lin(t0,t1,(i+1)/f);for(const h of[1.05,.5])F.beam(on(w,x,of(x),h),on(w,y,of(y),h),.07,.14,'metal',BLACK)}};
  bars(IN,entry,1,3);{let q:V3|null=null;for(const t of at){const p=on(w,t,IN(t)-.24,.88),e=on(w,t,IN(t)-.1,.8);if(q&&!crest(t))N.bar(q,p,.028,'metal',0xb9bdbf,6);if(!crest(t))N.bar(e,p,.015,'metal',0xb9bdbf,4);q=p}}
  // The stair leaves the outer edge at the north end of the bend and curls down onto the path.
  // At the wide bend the outside rail is longer than the centreline. Locate the opening on the rail.
  const tS=tOf(7329,-12469.1,-2.6),OUT=(t:number)=>-half(t)+.1,SW=1.9,gap=.74/w.L,st=wayOf(([[7327.4,-12469.5],[7331,-12468.7],[7333.7,-12468.8],[7335.3,-12470.6],[7334.3,-12473.1]] as Pt[]).map(s.loc),.42,()=>TOP,3),bot=c.ground(7334.3,-12473.1)+.05,mid=lin(TOP,bot,.5),k=st.p.length-1,yS=(t:number)=>t<.16?TOP:t<.47?lin(TOP,mid,(t-.16)/.31):t<.6?mid:t<.92?lin(mid,bot,(t-.6)/.32):bot;st.y=st.p.map((_,i)=>yS(i/k));
  for(const[t0,t1]of[[0,tS-gap],[tS+gap,1]]){bars(OUT,t0,t1,9);const e=Math.round((t1-t0)*w.L/2.4);for(let i=0;i<=e;i++){const t=lin(t0,t1,i/e);N.bar(on(w,t,OUT(t),-.05),on(w,t,OUT(t),1.22),.045,'metal',BLACK,4)}}
  {const low:Way={...st,y:st.y.map(y=>y-.17)};deck(A,low,SW,.24,['concrete',SHADE],['concrete',WHITE],{under:1.1,every:3});for(const[t0,t1,y0,y1]of[[.16,.47,TOP,mid],[.6,.92,mid,bot]]){const r=Math.ceil((y0-y1)/.168);for(let i=0;i<r;i++){const u=lin(t0,t1,i/r),v=lin(t0,t1,(i+1)/r),y=y0-(y0-y1)*(i+1)/r;tread(s,N,st,SW,u,v,y+(y0-y1)/r,y,FLOOR,WHITE)}}
    for(const[t0,t1,y]of[[0,.16,TOP],[.47,.6,mid],[.92,1,bot]])for(let i=0;i<6;i++)tread(s,N,st,SW,lin(t0,t1,i/6),lin(t0,t1,(i+1)/6),y,y,FLOOR,WHITE);
    for(const e of[1,-1]){
      const edge=part(st,.13,.9,.42),o=e*(SW/2-.06);
      pickets(s,edge,o,{col:BLACK,gap:.19});railWall(s,edge,o)
    }
    // Along the top flight a curved wall of upright brown boards stands on the side of the view.
    for(const e of[1,-1])A.surf(14,1,(t,v)=>on(st,lin(.13,.56,e>0?t:1-t),SW/2+.05+e*.03,-.45+1.75*v),'timber',0x5c463b);
    const p=on(st,.53),q=s.out([p[0],p[2]]);slab([p[0],c.ground(...q)-.6,p[2]],[p[0],mid-.35,p[2]],st.r[Math.round(.53*k)],.35,.6,.35,WHITE);s.post(p[0],p[2],.4,1.4)}
  // The roof over the bend: four thin posts in a row, two beams that follow the curve, and slats laid across.
  {const t0=tOf(7316.8,-12452.6),t1=tOf(7326.5,-12462.6),x=.9/w.L,H=2.95;for(let i=0;i<4;i++){const t=lin(t1,t0,i/3);A.bar(on(w,t,.3),on(w,t,.3,H),.065,'metal',BROWN,6);N.beam(on(w,t,-1.35,H-.08),on(w,t,1.75,H-.08),.09,.14,'metal',BROWN);if(i<3)for(const[u,d]of[[.36,.75],[.2,1.35],[.42,1.9]]){const p=on(w,t,u);s.tree('shrub',p[0],p[2],{y:TOP+H-d-.2,h:.75,spread:.42,variant:i%2})}}for(const o of[-1,1.4])for(let i=0;i<8;i++)A.beam(on(w,lin(t1-x,t0+x,i/8),o,H+.05),on(w,lin(t1-x,t0+x,(i+1)/8),o,H+.05),.09,.16,'metal',BROWN);
    const e=Math.round(Math.abs(t1-t0+2*x)*w.L/.36);for(let i=0;i<=e;i++){const t=lin(t1-x,t0+x,i/e);N.beam(on(w,t,-1.65,H+.2),on(w,t,2.05,H+.2),.11,.14,'timber',0x7d766e)}for(const f of[1,-1])F.surf(8,1,(t,v)=>on(w,lin(t1-x,t0+x,t),.2+f*1.85*(1-2*v),H+.2),'timber',0x6d675f);
    // Benches with slatted backs look inwards from the outer rail.
    for(const f of[-.12,.32,.72,1.25]){const t=lin(t1,t0,f),d=.85/w.L,P=(q:number,o:number,h:number)=>on(w,t+q*d,-half(t)+o,h);for(const o of[.55,.67,.79,.91])N.beam(P(-1,o,.44),P(1,o,.44),.1,.04,'metal',BLACK);for(const h of[.6,.74,.88])N.beam(P(-1,.46,h),P(1,.46,h),.03,.1,'metal',BLACK);for(const q of[-.85,.85]){N.beam(P(q,.5,.2),P(q,.95,.2),.05,.42,'metal',BLACK);const g=P(q,.75,0),o=s.out([g[0],g[2]]);c.world.addPost(o[0],o[1],.3,TOP-.5,TOP+.9)}}}
  // Walking: the deck widens at the bend, so its floor is laid piece by piece.
  for(let i=0;i<n;i++){const t0=Math.max(0,(i-.1)/n),t1=Math.min(1,(i+1.1)/n),p=on(w,i/n),q=on(w,(i+1)/n),u=s.out([p[0],p[2]]),v=s.out([q[0],q[2]]),X=v[0]-u[0],Z=v[1]-u[1],L=X*X+Z*Z;c.world.addSurface(([[t0,1],[t1,1],[t1,-1],[t0,-1]] as Pt[]).map(([t,e])=>{const r=on(w,t,e*half(t));return s.out([r[0],r[2]])}),(x,z)=>lin(p[1],q[1],Math.max(0,Math.min(1,((x-u[0])*X+(z-u[1])*Z)/L))));
    for(const e of[1,-1]){for(let j=0;j<3;j++){const x=(i+j/3)/n,y=(i+(j+1)/3)/n;if(e>0?(x+y)/2<entry:Math.abs((x+y)/2-tS)<gap)continue;const r=on(w,x,e*(half(x)-.1)),z=on(w,y,e*(half(y)-.1));c.world.addWall(s.out([r[0],r[2]]),s.out([z[0],z[2]]),Math.min(r[1],z[1])-.4,Math.max(r[1],z[1])+1.1,false)}}}
  for(const t of[.16,.33,.45,.56,.68,.86]){const p=on(w,t);s.glow(p[0],p[2],6,0xffe2b8,.4)}
  for(let i=0;i<4;i++){const p=on(w,lin(tOf(7326.5,-12462.6),tOf(7316.8,-12452.6),i/3),.3);s.post(p[0],p[2],.08,TOP+3)}redwalk(s);s.done()}
