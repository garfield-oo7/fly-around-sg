import * as T from 'three';
import {Site,foot,Model,curtain,lin,type Ctx,type Pt,type V3} from './util';import {hipped,rect} from './roofs';import {all,balustrade,paint,scroll,shade,sidePanel,tiled} from './chinaroof';import {area,inPoly,segDist} from '../core/geo';
import {once} from '../core/join';import {breathe} from '../core/pace';
/* The Chinese Garden in Jurong Lake Gardens, as it reopened in September 2024. Sizes: map outlines, and photos of 2024 to 2026. */
/** White paint in the open, and the same paint on walls that a deep eave keeps out of the sun. */
const WHITE=paint(1.3,1.29,1.25),WALL=paint(1.85,1.83,1.78),DARK=0x3a3632,FLOOR=0xb9b3a6;
/** The corners of a ring drawn towards or away from its middle. Corners run so that walls face out. */
const ringOf=(r:Pt[])=>{const p=area(r)<0?[...r].reverse():r,m:Pt=[p.reduce((a,q)=>a+q[0],0)/p.length,p.reduce((a,q)=>a+q[1],0)/p.length];return{m,at:(k:number):Pt[]=>p.map(q=>[m[0]+(q[0]-m[0])*k,m[1]+(q[1]-m[1])*k])}};
const hex=(x:number,z:number,r:number,a=0):Pt[]=>Array.from({length:6},(_,i)=>{const t=a+i*Math.PI/3;return[x+Math.cos(t)*r,z+Math.sin(t)*r] as Pt});
/** The middle of one side of a ring, `e` metres before it, and the way it looks. */
const sideOf=(r:Pt[],m:Pt,i:number,e=0,u=.5)=>{const a=r[i],b=r[(i+1)%r.length],x=(a[0]+b[0])/2,z=(a[1]+b[1])/2,d=Math.hypot(x-m[0],z-m[1]),nx=(x-m[0])/d,nz=(z-m[1])/d;return{x:lin(a[0],b[0],u)+nx*e,z:lin(a[1],b[1],u)+nz*e,ry:Math.atan2(nx,nz)}};
/** A window: a dark pane of `n` corners in a white frame. */
const pane=(N:Model,at:{x:number;z:number;ry:number},y:number,r:number,n:number,col=DARK,frame=WALL)=>{N.add(new T.CircleGeometry(r,n),'skin',col,{...at,y});N.add(new T.TorusGeometry(r*1.06,r*.13,3,n),'skin',frame,{...at,y})};
/** A round-headed doorway: a dark opening `w` wide and `h` high in a raised white frame. */
const doorway=(N:Model,at:{x:number;z:number;ry:number},y:number,w:number,h:number)=>{const line=(r:number):V3[]=>{const P:V3[]=[[-r,0,0]];for(let i=0;i<=8;i++){const t=Math.PI*(1-i/8);P.push([Math.cos(t)*r,h-w/2+Math.sin(t)*r,0])}P.push([r,0,0]);return P},sh=new T.Shape(line(w/2).map(p=>new T.Vector2(p[0],p[1]))),m=new T.Matrix4().makeRotationY(at.ry).setPosition(at.x,y,at.z);N.add(new T.ShapeGeometry(sh),'skin',DARK,{m});
  const o=line(w/2+.24),q=line(w/2);N.surf(o.length-1,1,(u,v)=>{const k=Math.round(u*(o.length-1)),p=v?o[k]:q[k];return new T.Vector3(p[0],p[1],.09).applyMatrix4(m).toArray() as V3},'skin',all(WALL),{flip:false})};
/** The Cloud Pagoda's tower. The map draws the edge of its roofs, so the walls stand well inside that outline. */
function cloudTower(s:Site,p:Pt[],y:number){const A=s.all,N=s.near,F=s.far,g=ringOf(p),H=4.75,TILE=paint(.40,.13,.065),UNDER=paint(.44,.08,.05),MINT=paint(.80,1.0,.86),GREEN=paint(.16,.42,.29),CRIMSON=paint(.62,.09,.07);let Y=y;
  for(let f=0;f<7;f++){const k=.72*(1-.012*f),body=g.at(k),top=Y+H,last=f===6;A.wall(body,Y-(f?0:.6),top,'skin',WALL);
    if(f){const r=g.at(k*1.25);N.cap(r,Y,'skin',FLOOR);N.wall(r,Y-.16,Y,'skin',WHITE);balustrade(N,r,()=>Y,{closed:true,gap:3.3,h:.82,col:WALL,head:.8,seg:5,plain:true});F.wall(r,Y,Y+.8,'skin',WHITE)}
    for(let i=0;i<6;i++){const a=sideOf(body,g.m,i,.03);if(f)pane(N,a,Y+1.42,.56,8,0x70777a);else pane(N,a,Y+1.35,1.05,8,0x70777a);
      // The painted frieze: pale ornament, dark green at the ends, a red field in a white frame in the middle.
      {sidePanel(N,body,i,0,1,top-2,top-.75,.04,MINT);for(const[u,v]of[[.02,.09],[.27,.31],[.69,.73],[.91,.98]])sidePanel(N,body,i,u,v,top-1.95,top-1.05,.07,GREEN);sidePanel(N,body,i,.36,.64,top-1.84,top-1.2,.07,CRIMSON);sidePanel(N,body,i,.1,.26,top-1.72,top-1.35,.07,GREEN);sidePanel(N,body,i,.74,.9,top-1.72,top-1.35,.07,GREEN);sidePanel(N,body,i,0,1,top-1.05,top-.75,.06,CRIMSON)}
      // Arms that reach out and carry the eave.
      for(let e=0;e<4;e++){const u=(e+.5)/4,q=sideOf(body,g.m,i,.05,u),r=sideOf(body,g.m,i,.85,u),c=sideOf(body,g.m,i,.5,u),w=[Math.cos(a.ry),-Math.sin(a.ry)];N.beam([q.x,top-1.62,q.z],[r.x,top-1.12,r.z],.13,.17,'skin',MINT);N.beam([c.x-w[0]*.42,top-1.3,c.z-w[1]*.42],[c.x+w[0]*.42,top-1.3,c.z+w[1]*.42],.12,.15,'skin',MINT)}}
    for(const q of body.map((b,i)=>[b,g.at(k*1.2)[i]]))N.beam([q[0][0],top-1.65,q[0][1]],[q[1][0],top-1.0,q[1][1]],.18,.22,'skin',MINT);
    F.wall(g.at(k*1.01),top-2,top-.8,'skin',paint(.55,.62,.52));
    const e=g.at(k*1.62),t=last?g.at(.03):g.at(k*1.24),E=top-.95,rise=last?3.7:.95,inner=g.at(k*1.02);tiled(N,e,t,E,rise,{col:TILE,under:UNDER,lift:.3,gap:.6,rows:last?5:2,curve:last?1.75:1.2,inner,innerY:top-.72,beast:.85});
    if(last){F.wall(e,E,E+rise*.42,'skin',shade(TILE,.8),undefined,{top:g.at(k*.7)});F.wall(g.at(k*.7),E+rise*.42,E+rise,'skin',shade(TILE,.8),undefined,{top:t})}else F.wall(e,E,E+rise,'skin',shade(TILE,.8),undefined,{top:t});F.wall(inner,top-.8,E,'skin',shade(UNDER,.8),undefined,{top:e});Y=top}
  A.lathe([[.5,0],[.42,.3],[.2,.6],[.3,.95],[.14,1.3],[.2,1.7],[.1,2.4],[.15,2.7],[.06,3.4],[.03,5.2]],'skin',TILE,{x:g.m[0],y:Y+2.5,z:g.m[1]},7);return Y}
/** One of the Twin Pagoda's towers: three storeys, wide roofs on a white beam, a doorway to the walk on every floor and six-sided windows on the other sides. `m` is its middle, `r` the corner of its walls, `h` turns side 5 to the walk. */
function twinTower(s:Site,m:Pt,r:number,h:number,y:number,H0:number,H:number){const A=s.all,N=s.near,F=s.far,TILE=paint(.43,.17,.06),UNDER=paint(.36,.045,.05);let Y=y;
  for(let f=0;f<3;f++){const q=r*(1-.045*f),body=hex(m[0],m[1],q,h),at=(k:number)=>hex(m[0],m[1],q*k,h),top=Y+(f?H:H0),last=f===2;A.wall(body,Y,top+(last?.6:0),'skin',WALL);
    for(let i=0;i<6;i++){const a=sideOf(body,m,i,.03);if(i===5)doorway(N,a,Y+.02,q*.46,f?2.75:2.55);else pane(N,a,Y+(f?1.95:2),.62,6,DARK,shade(WALL,.8))}
    if(f){const g=at(1.46);N.cap(g,Y,'skin',FLOOR);N.wall(g,Y-.35,Y,'skin',WHITE);balustrade(N,g,()=>Y,{closed:true,gap:2.4,h:.95,col:WALL});F.wall(g,Y-.35,Y+.85,'skin',WHITE)}
    // A white beam runs round under the rafters, on struts from the corners.
    const B=at(1.42),C=at(1);for(let i=0;i<6;i++){const a=B[i],b=B[(i+1)%6],Z=top-1.35;N.beam([a[0],Z,a[1]],[b[0],Z,b[1]],.2,.46,'skin',WHITE);N.beam([a[0],Z,a[1]],[C[i][0],Z,C[i][1]],.16,.3,'skin',WHITE);for(const u of[.16,.84])N.box(.16,.62,.16,'skin',WHITE,{x:lin(a[0],b[0],u),y:Z-.36,z:lin(a[1],b[1],u)})}F.wall(B,top-1.55,top-1.1,'skin',WHITE);
    if(!f)for(const p of B){A.cyl(.2,.2,H0-1.3,'skin',paint(.38,.03,.03),{x:p[0],y:Y,z:p[1]},8);s.post(p[0],p[1],.22,4)}
    const e=at(f?1.98:2.15),t=at(last?1.3:1.46),E=top-1;tiled(N,e,t,E,last?1.15:.98,{col:TILE,under:UNDER,lift:.3,gap:.58,curve:1.15,inner:C,innerY:top-.95,beast:1.05,ridge:.15});F.wall(e,E,top,'skin',TILE,undefined,{top:t});F.wall(C,top-.95,E,'skin',UNDER,undefined,{top:e});Y=top}
  const d=hex(m[0],m[1],r*1.18,h),e=hex(m[0],m[1],r*1.62,h),t=hex(m[0],m[1],.12,h),E=Y+.6,R=r*1.02;A.wall(d,Y,E+.15,'skin',UNDER);tiled(N,e,t,E,R,{col:TILE,under:UNDER,lift:.3,gap:.55,rows:5,curve:1.7,inner:hex(m[0],m[1],r*1.1,h),innerY:E+.05,beast:1.05,ridge:.15});
  F.wall(e,E,E+R*.42,'skin',TILE,undefined,{top:hex(m[0],m[1],r*.72,h)});F.wall(hex(m[0],m[1],r*.72,h),E+R*.42,E+R,'skin',TILE,undefined,{top:t});A.lathe([[.4,0],[.3,.35],[.14,.6],[.2,.85],[.1,1.1],[.07,1.9],[.02,3.1]],'skin',TILE,{x:m[0],y:E+R-.25,z:m[1]},7)}
/** Stone arch bridge along local x from -L/2 to L/2: a wall pierced by arches with raised stone rings, a curved deck, rails. Walkable. `side` is the width of a raised walk along each rail. */
function stoneBridge(s:Site,o:{L:number;W:number;y0:number;y1:number;up:number;arches:{x:number;w:number;h:number;base?:number;point?:boolean}[];mat:'skin'|'quay';col:number;ring:number;band:number;rail:number;gap:number;side?:number}){
  const deck=(x:number)=>lin(o.y0,o.y1,x/o.L+.5)+o.up*(1-Math.pow(Math.abs(x*2/o.L),2.1)),n=44,sh=new T.Shape(),X=(i:number)=>-o.L/2+o.L*i/n,N=s.near,W=o.W;sh.moveTo(-o.L/2,-1.6);for(let i=0;i<=n;i++)sh.lineTo(X(i),deck(X(i)));sh.lineTo(o.L/2,-1.6);sh.closePath();
  const out=(a:typeof o.arches[number],grow:number)=>{const r=a.w/2+grow,b=a.base??-1.2,h=a.h+grow,P:T.Vector2[]=[new T.Vector2(a.x-r,b)];for(let i=0;i<=16;i++){const t=Math.PI*(1-i/16),c=Math.cos(t),q=Math.sin(t);const y=a.point?Math.pow(q,.8)*(1+.16*(1-Math.abs(c))):q;P.push(new T.Vector2(a.x+c*r,Math.max(b,h-a.w*(a.point?.75:.5)*1+y*(a.w*(a.point?.75:.5))/(a.point?1.16:1))))}P.push(new T.Vector2(a.x+r,b));return P};
  for(const a of o.arches)sh.holes.push(new T.Path(out(a,0)));
  // Little daylight gets under an arch: its vault is darker than the walls, and darkest in the middle, so a small opening reads as a hole.
  const g=new T.ExtrudeGeometry(sh,{depth:W,steps:2,bevelEnabled:false,curveSegments:8}).translate(0,0,-W/2),nr=g.attributes.normal,ps=g.attributes.position,cl=new Float32Array(ps.count*3),base=new T.Color(o.col);for(let i=0;i<ps.count;i++){const k=Math.abs(nr.getZ(i))>.5?1:Math.abs(ps.getZ(i))<W*.25?.14:.42;cl.set([base.r*k,base.g*k,base.b*k],i*3)}g.setAttribute('color',new T.BufferAttribute(cl,3));s.all.add(g,o.mat);
  // A raised ring round every arch, and a course of stone under the rail.
  for(const a of o.arches)for(const e of[-1,1]){const p=out(a,.01),q=out(a,Math.min(o.band,a.w*.2)),k=p.length-1,z=e*(W/2+.07),at=(P:T.Vector2[],u:number,Z:number):V3=>{const v=P[Math.round(u*k)];return[v.x,v.y,Z]};N.surf(k,1,(u,v)=>at(v?q:p,u,z),'skin',all(o.ring),{flip:e<0});N.surf(k,1,(u,v)=>at(q,u,v?e*W/2:z),'skin',all(shade(o.ring,.7)),{flip:e<0});N.surf(k,1,(u,v)=>at(p,u,v?z:e*W/2),'skin',all(shade(o.ring,.5)),{flip:e<0})}
  const line:Pt[]=Array.from({length:23},(_,i)=>[-o.L/2+o.L*i/22,0]),ys=line.map(p=>deck(p[0])+.06),S=o.side??0,top=(u:number)=>lin(-o.L/2,o.L/2,u),mid=W-.3-S*2;
  s.all.surf(44,1,(u,v)=>[top(u),deck(top(u))+.05,(v-.5)*mid],S?'concrete':'granite',S?0xb3aa9e:0xc9c5bb,{flip:true});s.c.world.addStrip(line.map(s.out),mid,ys);
  for(let i=1;i<line.length;i++){const p=line[i-1],q=line[i],m=(p[0]+q[0])/2;if(!o.arches.some(a=>a.base===undefined&&Math.abs(a.x-m)<a.w/2+.2))s.under([p,q],W-.3,[ys[i-1],ys[i]])}
  for(const e of[-1,1]){const z=e*(W/2-.16),q=line.map(p=>[p[0],z] as Pt),lift=S?.16:0;
    for(let i=0;i<22;i++){const a=line[i][0],b=line[i+1][0];N.beam([a,ys[i]-.14,e*(W/2+.03)],[b,ys[i+1]-.14,e*(W/2+.03)],.3,.2,'skin',o.rail);s.far.beam([a,ys[i]+.5,z],[b,ys[i+1]+.5,z],.16,.95,'skin',o.rail);s.c.world.addWall(s.out(q[i]),s.out(q[i+1]),Math.min(ys[i],ys[i+1])-.4,Math.max(ys[i],ys[i+1])+1.1,false)}
    if(S){const z0=e*mid/2,z1=e*(W/2-.15),Y=(u:number)=>deck(top(u))+.05+lift,cz=(z0+z1)/2;s.all.surf(44,1,(u,v)=>[top(u),Y(u),lin(z0,z1,v)],'concrete',0xc9cac6,{flip:e>0});s.all.surf(44,1,(u,v)=>[top(u),Y(u)-v*lift,z0],'skin',0xd4d2ca,{flip:e>0});
      // A pale kerb, and a pale band down the middle between the grey slabs.
      for(const[c,w]of[[z0+e*.12,.24],[cz+e*.05,.16]])N.surf(44,1,(u,v)=>[top(u),Y(u)+.012,c+(v-.5)*w],'skin',0xdad8d0,{flip:true});
      s.c.world.addStrip(line.map(p=>s.out([p[0],cz])),Math.abs(z1-z0),ys.map(y=>y+lift))}
    balustrade(N,q,t=>deck(top(t))+lift,{gap:o.gap,col:o.rail,h:1.05,head:1.15,seg:6});for(const d of[-1,1])scroll(N,d*o.L/2,deck(d*o.L/2)-.05,z,[d,0],o.rail)}
  return deck}
/** A bridge's own frame: local x runs from a to b. */
const between=(c:Ctx,a:Pt,b:Pt,cut:number)=>new Site(c,(a[0]+b[0])/2,(a[1]+b[1])/2,Math.atan2(b[1]-a[1],b[0]-a[0]),cut,0);

/** The seven-storey Cloud Pagoda (Ru Yun Ta) on its hill, 44 m to the tip. */
export function cloud(c:Ctx){const s=new Site(c,-13918,-5988,0,700,foot(c,'w426110732',.5)),base=ringOf(s.poly('w426110732')),Y=s.y+4.3,A=s.all,N=s.near,TOP=1.75;
  A.prism(base.at(1),s.y-3,Y,'skin',WALL);A.cap(base.at(.985),Y+.02,'granite',FLOOR);s.solid(base.at(1),s.y-4,Y);s.floor(base.at(1),Y+.02);for(const[y,k]of[[Y-.2,1.012],[Y-TOP+.1,1.012]])N.wall(base.at(k),y-.12,y+.12,'skin',WHITE);
  // Stairs come up from the lawn in the south: about forty steps in three flights, the last one between the walls of the terrace.
  const w=base.at(1),i=w.reduce((b,_,k)=>{const q=(j:number)=>w[j%6][1]+w[(j+1)%6][1];return q(k)>q(b)?k:b},0);balustrade(N,base.at(.982),()=>Y,{closed:true,gap:2.9,head:1.25,gate:k=>k===i});base.at(.982).forEach((p,k,l)=>{if(k!==i)c.world.addRail([p,l[(k+1)%6]].map(s.out),Y-1,Y+1)});
  s.far.wall(base.at(.98).slice(0,6),Y,Y+.95,'skin',WHITE);
  const a=w[i],b=w[(i+1)%6],m:Pt=[(a[0]+b[0])/2,(a[1]+b[1])/2],d=Math.hypot(...m)||1,u:Pt=[m[0]/d,m[1]/d],step=.42,foot_=(n:number)=>s.out([m[0]+u[0]*n*step,m[1]+u[1]*n*step]);let n=10;while(n<56&&(Y-c.ground(...foot_(n)))/n>.15)n++;const g=foot_(n),low=c.ground(g[0],g[1])+.03;
  for(let k=0;k<n;k++){const y=lin(Y,low,(k+1)/n),r=step*(k+.5);A.box(step+.02,1.5,5.2,'granite',k&1?0x85827b:0x96928a,{x:m[0]+u[0]*r,y:y-1.42,z:m[1]+u[1]*r,ry:-Math.atan2(u[1],u[0])})}
  c.world.addStrip([s.out(m),g],5.9,[Y,low]);s.under([m,s.loc(g)],5.9,[Y,low]);
  {const e=base.at(.982),p=e[i],q=e[(i+1)%6],L=Math.hypot(q[0]-p[0],q[1]-p[1]),f=.5-2.95/L,at=(k:number):Pt=>[lin(p[0],q[0],k),lin(p[1],q[1],k)];for(const l of[[p,at(f)],[at(1-f),q]] as Pt[][]){balustrade(N,l,()=>Y,{gap:2.6,head:1.25});c.world.addRail(l.map(s.out),Y-1,Y+1)}}
  // The steep planted slope under the terrace's white wall. It is open where the stair goes down, and nobody walks up it.
  const D=12.5,wide=5.9/2,ringAt=(q:Pt,f:number):V3=>{const l=Math.hypot(q[0],q[1])||1,o:Pt=[q[0]+q[0]/l*D*f,q[1]+q[1]/l*D*f],g=c.ground(...s.out(o));return[o[0],lin(Y-TOP,g-.12,Math.pow(f,.85)),o[1]]},EARTH=[0x4c5a2c,0x54602f,0x485a2a,0x5a5a34];
  for(let k=0;k<6;k++){const p=w[k],q=w[(k+1)%6],L=Math.hypot(q[0]-p[0],q[1]-p[1]),part=(a0:number,a1:number)=>{const at=(b:number,f:number):V3=>{const v=lin(a0,a1,b),e:Pt=[lin(p[0],q[0],v),lin(p[1],q[1],v)],r=ringAt(e,f);if(k!==i)return r;
        // Beside the stair the slope runs straight out, so the gap stays as wide as the stair.
        const by=a0===0?b:1-b,x=lin(r[0],e[0]+u[0]*D*f,by),z=lin(r[2],e[1]+u[1]*D*f,by),g=c.ground(...s.out([x,z]));return[x,lin(Y-TOP,g-.12,Math.pow(f,.85)),z]};
      A.surf(6,5,at,'rock',(a,b)=>EARTH[Math.floor(Math.abs(Math.sin(a*31+b*57+k*3)*43758.5))%4],{flip:false});const ring:Pt[]=[at(0,0),at(1,0),at(1,.9),at(0,.9)].map(v=>[v[0],v[2]]);s.solid(ring,Y-9,Y-TOP);c.world.addPoly(ring.map(s.out),Y-TOP,Y+1.2,false);
      for(let j=0;j<(k===i?34:46);j++){const f=.08+.86*((j*.381+k*.27)%1),v=at((j*.618+k*.13)%1,f);s.tree(j%9===2?'fern':j%11===4?'bougainvillea':'shrub',v[0],v[2],{y:v[1]-.05,h:(.75+.7*((j*.73)%1))*(f<.25?.8:1)})}};
    if(k===i){part(0,.5-wide/L);part(.5+wide/L,1)}else part(0,1)}
  // The lawn is open to the south and east. Tall trees stand close behind the tower and round the rest of the hill.
  for(const[a,d,h,q]of[[98,40,8,0],[112,52,11,1],[128,33,8,0],[140,50,12,2],[158,34,14,1],[172,52,13,2],[190,31,15,0],[204,44,14,1],[222,30,15,2],[240,46,15,1],[256,30,16,0],[272,42,15,2],[290,30,15,1],[306,46,14,2],[326,32,13,0],[344,46,12,1],[88,60,9,0],[4,55,11,1],[232,36,14,2],[264,38,14,1],[210,29,16,1],[240,29,16,0],[274,31,16,1],[316,38,13,0]]){const x=Math.cos(a*Math.PI/180)*d,z=Math.sin(a*Math.PI/180)*d;s.tree((['tembusu','angsana','raintree'] as const)[q],x,z,{h})}
  // Boulders on the lawn.
  for(const[x,z,r]of[[24,11,1.3],[29,15,.8],[18,26,1],[37,6,1.1],[33,24,.7]]){const p=s.out([x,z]);const g=new T.IcosahedronGeometry(r,1),q=g.attributes.position;for(let i=0;i<q.count;i++){const a=q.getX(i),b=q.getY(i),d=q.getZ(i),f=.86+.3*Math.abs(Math.sin(a*5.1/r+b*3.7/r+d*4.3/r+x));q.setXYZ(i,a*f,b*f,d*f)}g.computeVertexNormals();N.add(g,'rock',0x9c927e,{x,y:c.ground(...p)+r*.1,z,ry:r*9,s:[1.35,.66,.9]})}
  // A sloping kerb and a dark handrail on each side, and a row of clipped conifers behind it.
  for(const e of[-1,1]){const at=(t:number,h:number):V3=>[m[0]+u[0]*n*step*t-u[1]*e*2.75,lin(Y,low,t)+h,m[1]+u[1]*n*step*t+u[0]*e*2.75],f=6.5/n;A.beam(at(f,-.55),at(1,-.55),.32,1.4,'skin',0xbdb8ac);N.beam(at(f,.98),at(1,.98),.06,.06,'metal',0x24262a);N.beam(at(f,.6),at(1,.6),.035,.035,'metal',0x24262a);for(let i=0;i<=9;i++){const t=lin(f,1,i/9);N.bar(at(t,0),at(t,1),.028,'metal',0x24262a,5)}
    // White stone cheeks and rails beside the top flight.
    A.beam(at(0,-.5),at(f,-.5),.34,1.5,'skin',WHITE);const p=at(0,0),q=at(f,0);balustrade(N,[[p[0],p[2]],[q[0],q[2]]],t=>lin(p[1],q[1],t)+.1,{gap:2.6,head:1.25,h:.95});scroll(N,q[0],q[1]-.1,q[2],u,WHITE,.9);
    for(let i=0;i<9;i++){const t=(i+2.6)/11.6,p=at(t,0),o=1.25+.35*Math.sin(i*5+e),x=p[0]-u[1]*e*o,z=p[2]+u[0]*e*o;s.tree('shrub',x,z,{y:p[1]-.55,h:1.75+.4*Math.sin(i*3+e),spread:.55,variant:1,tint:paint(.55,.72,.6)});s.tree('shrub',x-u[1]*e*1.6,z+u[0]*e*1.6,{h:1.2+.4*Math.abs(Math.sin(i*7))})}
    for(let i=0;i<34;i++){const r=12.5+9*((i*.618)%1)-(i%3),o=4.4+7*((i*.381+.2*e)%1),x=m[0]+u[0]*(r-3.5)-u[1]*e*o,z=m[1]+u[1]*(r-3.5)+u[0]*e*o;if((r-3.5)<9&&o<9)continue;s.tree(i%6===3?'heliconia':'shrub',x,z,{h:.7+.6*((i*.73)%1),variant:i%3===2?2:1})}}
  const o=s.poly('w426110731');cloudTower(s,o,Y);s.solid(ringOf(o).at(.72),Y-1,Y+34);for(const q of base.at(.8))s.glow(q[0],q[1],9,0xffd9a8,.8);s.done()}
/** White Rainbow Bridge: thirteen pointed arches, 77 m, a brown lane between two raised walks. */
export function rainbow(c:Ctx){const a:Pt=[-14254.6,-5880],b:Pt=[-14333.6,-5886.9],s=between(c,a,b,600),L=Math.hypot(a[0]-b[0],a[1]-b[1]),W=[2.5,2.9,3.3,3.6,3.95,4.2,4.4,4.2,3.95,3.6,3.3,2.9,2.5],gap=(L-14-W.reduce((x,y)=>x+y))/12;let x=-L/2+7;const up=3.1,y0=c.ground(...a)+.1,y1=c.ground(...b)+.1;
  stoneBridge(s,{L,W:6.8,side:1.55,y0,y1,up,mat:'skin',col:paint(2.15,2.14,2.08),rail:paint(1.5,1.49,1.44),ring:paint(2.4,2.38,2.3),band:.24,gap:2.1,arches:W.map(w=>{const q={x:x+w/2,w,h:0,point:true};x+=w+gap;const d=lin(y0,y1,q.x/L+.5)+up*(1-Math.pow(Math.abs(q.x*2/L),2.1));return{...q,h:d-1.05}})});s.done()}
/** Double Beauty Bridge to the Japanese Garden: five round arches of grey-white stone blocks, with two small openings side by side over every pier. */
export function beauty(c:Ctx){const a:Pt=[-13810.6,-5783.2],b:Pt=[-13876.9,-5707.8],s=between(c,a,b,600),L=Math.hypot(a[0]-b[0],a[1]-b[1]),W=[8.6,11,13.4,11,8.6],gap=4.6,up=4,y0=c.ground(...a)+.1,y1=c.ground(...b)+.1,D=(q:number)=>lin(y0,y1,q/L+.5)+up*(1-Math.pow(Math.abs(q*2/L),2.1)),A:{x:number;w:number;h:number;base?:number}[]=[];let x=-(W.reduce((p,q)=>p+q)+gap*4)/2;
  const small=(m:number)=>{for(const e of[-.95,.95]){const t=D(m+e)-1.2;if(t>2.2)A.push({x:m+e,w:1.1,h:t,base:Math.max(1.4,t-2.1)})}};small(x-gap/2);
  W.forEach((w,i)=>{const q=x+w/2;A.push({x:q,w,h:Math.min(D(q)-.95,w*.5-.1)});x+=w;small(x+gap/2);x+=i<4?gap:0});
  stoneBridge(s,{L,W:5.2,y0,y1,up,mat:'quay',col:paint(2.7,2.76,2.72),rail:paint(1.3,1.31,1.28),ring:paint(1.35,1.36,1.32),band:.55,gap:1.45,arches:A});
  // Beds of low plants on the bank where the bridge lands, clear of the way on.
  for(let i=0;i<46;i++){const q=i*2.39996,r=5.5+5.5*((i*.618)%1),p:Pt=[-L/2-2+Math.cos(q)*r*.8,Math.sin(q)*r];if(Math.abs(p[1])<3.8)continue;const w=s.out(p);if(c.ground(...w)<2.4)continue;s.tree((['shrub','heliconia','fern','shrub','bougainvillea'] as const)[i%5],p[0],p[1],{h:.6+.8*((i*.37)%1)})}
  for(let i=0;i<84;i++){const q=i*2.39996,r=9.5*Math.sqrt((i+.5)/84),p=s.loc([-13822+Math.cos(q)*r,-5791+Math.sin(q)*r]);if(Math.abs(p[1])<4.2||c.ground(...s.out(p))<2.4)continue;s.tree((['shrub','heliconia','shrub','fern','shrub','heliconia','bougainvillea'] as const)[i%7],p[0],p[1],{h:.4+.6*((i*.37)%1)})}
  s.done()}
/** The Twin Pagoda, two towers of three storeys that stand in the lake, joined to the shore by a white walk. Not on the map: places and sizes were worked out from photos. */
export function twin(c:Ctx){const s=new Site(c,-14214,-6057,0,520,0),Y=3.85,W0=1.5,A=s.all,N=s.near,shore:Pt=s.loc([-14198.1,-6047.5]),turn:Pt=s.loc([-14205.3,-6054.4]),slim:Pt=s.loc([-14220.6,-6068.2]),broad:Pt=s.loc([-14215.6,-6048.4]),RIM=paint(1.5,1.49,1.45);
  // A side of each deck faces the walk.
  const face=(m:Pt)=>Math.atan2(turn[1]-m[1],turn[0]-m[0])+Math.PI/6;
  for(const[m,r,R,H0,H]of[[slim,3.4,5.7,4.75,4.15],[broad,3.95,6.5,5.1,4.5]] as [Pt,number,number,number,number][]){const h=face(m),D=hex(m[0],m[1],R,h);A.prism(D,Y-.7,Y,'skin',RIM);A.cap(hex(m[0],m[1],R-.05,h),Y+.02,'granite',FLOOR);
    // The deck stands on white posts round a white core, both dark where the lake wets them.
    A.wall(hex(m[0],m[1],R*.7,h),W0-1.5,Y-.6,'skin',WALL);N.wall(hex(m[0],m[1],R*.705,h),W0-1,W0+.42,'skin',0x5a5344);for(const q of hex(m[0],m[1],R*.94,h)){A.cyl(.2,.2,Y+1,'skin',WHITE,{x:q[0],y:0,z:q[1]},8);N.cyl(.21,.21,1.4,'skin',0x5a5344,{x:q[0],y:W0-1,z:q[1]},8)}
    balustrade(N,hex(m[0],m[1],R-.15,h),()=>Y,{closed:true,gap:2,h:.95,gate:i=>i===5});s.far.wall(hex(m[0],m[1],R-.15,h),Y,Y+.9,'skin',WHITE);
    twinTower(s,m,r,h,Y,H0,H);s.floor(D,Y+.02);s.solid(hex(m[0],m[1],r,h),Y-1,Y+14);hex(m[0],m[1],R-.1,h).forEach((p,i,l)=>{if(i!==5)c.world.addWall(s.out(p),s.out(l[(i+1)%6]),Y-1,Y+1,false)});s.glow(m[0],m[1],8,0xffd9a8,.7);
    // Rails close the side towards the walk but for the walk itself.
    const g=hex(m[0],m[1],R-.15,h),p=g[5],q=g[0],L=Math.hypot(q[0]-p[0],q[1]-p[1]),f=.5-1.45/L;for(const[a,b]of[[p,[lin(p[0],q[0],f),lin(p[1],q[1],f)]],[[lin(p[0],q[0],1-f),lin(p[1],q[1],1-f)],q]] as [Pt,Pt][]){balustrade(N,[a,b],()=>Y,{gap:2,h:.95});c.world.addWall(s.out(a),s.out(b),Y-1,Y+1,false)}
    // The name over the door.
    const n=sideOf(hex(m[0],m[1],r,h),m,5,.1);N.box(1.9,.62,.1,'skin',0x5f8fa0,{...n,y:Y+2.72});const w=m===slim?'樓月延':'閣雲披';[...w].forEach((k,i)=>{const e=(i-1)*.56;s.text(k,{x:n.x+Math.sin(n.ry)*.07+Math.cos(n.ry)*e,y:Y+3.03,z:n.z+Math.cos(n.ry)*.07-Math.sin(n.ry)*e,h:Math.PI-n.ry,size:.4,color:0xe07a2c,font:'serif'})})}
  const g=c.ground(...s.out(shore))+.05,end=(m:Pt,R:number):Pt=>{const d=Math.hypot(m[0]-turn[0],m[1]-turn[1]);return[lin(m[0],turn[0],R*.84/d),lin(m[1],turn[1],R*.84/d)]},W=2.9;
  for(const[p,ys]of[[[shore,turn],[g,Y]],[[turn,end(slim,5.7)],[Y,Y]],[[turn,end(broad,6.5)],[Y,Y]]] as [Pt[],number[]][]){const[a,b]=p,d=Math.hypot(b[0]-a[0],b[1]-a[1]),n:Pt=[-(b[1]-a[1])/d*W/2,(b[0]-a[0])/d*W/2],mid=(k:number,e:number):Pt=>[lin(a[0],b[0],k)+n[0]*e,lin(a[1],b[1],k)+n[1]*e];
    // A solid white side down to the water, with one round opening.
    A.beam([a[0],ys[0]-.27,a[1]],[b[0],ys[1]-.27,b[1]],W+.3,.5,'skin',RIM);A.beam([a[0],ys[0],a[1]],[b[0],ys[1],b[1]],W-.2,.06,'granite',FLOOR);A.beam([a[0],(ys[0]+W0-1)/2-.3,a[1]],[b[0],(ys[1]+W0-1)/2-.3,b[1]],W-.1,(ys[0]+ys[1])/2-W0+.8,'skin',WALL);
    for(const e of[-1,1]){const q=mid(.55,e*1.0),ry=Math.atan2(n[0]*e,n[1]*e);N.add(new T.CircleGeometry(.62,12),'skin',0x2c2a26,{x:q[0],z:q[1],y:W0+.25,ry});N.add(new T.TorusGeometry(.7,.09,4,14),'skin',WHITE,{x:q[0],z:q[1],y:W0+.25,ry})}
    c.world.addStrip(p.map(s.out),W,ys);
    for(const e of[-1,1]){const k0=p[0]===turn?1.7/d:0,k1=p[0]===turn?1:1-1.5/d,q=mid(k0,e),r_=mid(k1,e),Y0=lin(ys[0],ys[1],k0),Y1=lin(ys[0],ys[1],k1);balustrade(N,[q,r_],t=>lin(Y0,Y1,t),{gap:2.1,h:.98,head:1.25});s.far.beam([q[0],Y0+.5,q[1]],[r_[0],Y1+.5,r_[1]],.14,.8,'skin',WHITE);c.world.addWall(s.out(q),s.out(r_),Math.min(...ys)-.5,Math.max(...ys)+1,false)}}
  A.cyl(1.75,1.75,Y+1,'skin',RIM,{x:turn[0],y:-1,z:turn[1]},10);A.cyl(1.7,1.7,.05,'granite',FLOOR,{x:turn[0],y:Y-.01,z:turn[1]},10);s.floor(hex(turn[0],turn[1],1.75),Y);
  // The big old tree on the shore behind the pair, and smaller ones beside it.
  for(const[a,h]of[[21,25],[9,12],[36,13]]){const q=a*Math.PI/180;for(let d=16;d<46;d+=2){const p:Pt=[Math.cos(q)*d*1,-Math.sin(q)*d];if(c.ground(...s.out(p))<2.45)continue;s.tree(h>12?'raintree':'angsana',p[0]+2,p[1],{h});break}}
  s.done()}
/** The Stoneboat: a two-storey hall on a white stone hull with two scrolls at its bow, a long low wing, and the lotus pond round it. */
export async function stoneboat(c:Ctx){const s=new Site(c,-14150.6,-5966.2,Math.atan2(13,16.8),420,3.2),W0=3.2,A=s.all,N=s.near,TILE=paint(.45,.18,.062),FRAME=paint(.24,.03,.03),HULL=paint(1.25,1.24,1.2);
  // Local x points to the bow, out over the pond.
  const L=23,W=10.4,Y=W0+1.5,hull:Pt[]=[[-L/2,-W/2-.6],[L/2+3,-W/2-.6],[L/2+4.4,-W/2+1.4],[L/2+4.4,W/2-1.4],[L/2+3,W/2+.6],[-L/2,W/2+.6]];A.prism(hull,W0-3,Y,'skin',HULL);A.cap(hull,Y+.02,'granite',0xb9b3a6);s.floor(hull,Y+.02);s.solid(hull,W0-3,Y);
  for(const e of[-1,1]){const P:V3[]=[];for(let i=0;i<=16;i++){const t=i/16*Math.PI*1.75,r=1.15*(1-i/16*.62);P.push([L/2+4.1+.9-Math.cos(t)*r,Y+1.3+Math.sin(t)*r*1.2,e*(W/2-.2)])}P.unshift([L/2-2,Y+.35,e*(W/2+.35)],[L/2+2,Y+.3,e*(W/2+.2)]);A.tube(P,.42,'skin',HULL,7,34);balustrade(N,[[-L/2,e*(W/2+.4)],[L/2-2,e*(W/2+.4)]],()=>Y,{h:.8,gap:1.8});c.world.addRail([[-L/2,e*(W/2+.4)],[L/2+3,e*(W/2+.4)]].map(q=>s.out(q as Pt)),Y-1,Y+.9)}c.world.addRail([[L/2+3,-W/2-.4],[L/2+4.1,-W/2+1.4],[L/2+4.1,W/2-1.4],[L/2+3,W/2+.4]].map(q=>s.out(q as Pt)),Y-1,Y+.9);
  N.tube(Array.from({length:13},(_,i)=>[L/2+4.45,W0+.75+.32*Math.sin(i*1.05),-W/2+1.2+i*(W-2.4)/12] as V3),.14,'skin',HULL,5,36);
  // Ground floor set back and dark, upper floor all windows in dark red frames, a gallery round it.
  const h1=2.9,U=Y+h1,hall=rect(0,0,L-3,W-2.6),up=rect(0,0,L-2.4,W-1.8);A.wall(hall,Y,U,curtain,0x2e2a28,[1.8,2.9,.35,3]);A.prism(rect(0,0,L-1,W-.2),U-.75,U+.06,'skin',HULL);A.wall(up,U,U+3,curtain,0x3a3230,[1.5,1.5,.5,3]);s.solid(hall,Y-1,U+3);
  for(const[r,y,h,g]of[[hall,Y,h1,2.5],[up,U,3,2.05]] as [Pt[],number,number,number][])for(let i=0;i<4;i++){const a=r[i],b=r[(i+1)%4],n=Math.round(Math.hypot(b[0]-a[0],b[1]-a[1])/g);for(let k=0;k<n;k++)N.box(.2,h,.2,'timber',FRAME,{x:lin(a[0],b[0],k/n),y,z:lin(a[1],b[1],k/n),skip:'y'})}
  A.wall(up,U+2.35,U+3,'skin',WALL);{const g=rect(0,0,L-2.3,W-1.7);for(let i=0;i<4;i++){const n=i%2?3:8;for(let k=0;k<n;k++)for(const[a,b,y0,y1]of[[.12,.88,2.52,2.9],[.2,.42,2.6,2.82],[.58,.8,2.6,2.82]])sidePanel(N,g,i,(k+a)/n,(k+b)/n,U+y0,U+y1,a<.15?.02:.05,a<.15?FRAME:WALL)}}
  {const r=rect(0,0,L-1.2,W-.4);for(let i=0;i<4;i++){const a=r[i],b=r[(i+1)%4];for(const h of[.35,.65,.95])N.beam([a[0],U+h,a[1]],[b[0],U+h,b[1]],.07,.07,'timber',FRAME)}}
  // Hip below, gable above, a white carved field under the gable and the hall's name below it.
  const E=U+3.05,e0=rect(0,0,L+1.6,W+2),e1=rect(0,0,L-4.4,W-3.6),o={col:TILE,under:FRAME,gap:.46};tiled(N,e0,e1,E,1.35,{...o,lift:.3,inner:up,innerY:U+3.1,beast:.9});tiled(N,e1,rect(0,0,L-4.4,.02),E+1.35,2.2,{...o,lift:0,rows:4,curve:1.15,beast:0,ridge:.05,side:i=>i%2===0});N.beam([-(L-4.4)/2,E+3.62,0],[(L-4.4)/2,E+3.62,0],.4,.42,'skin',TILE);
  s.far.wall(e0,E,E+1.35,'skin',TILE,undefined,{top:e1});s.far.wall(e1,E+1.35,E+3.5,'skin',TILE,undefined,{top:rect(0,0,L-4.4,.05)});s.far.wall(up,E,E+.05,'skin',FRAME,undefined,{top:e0});for(const e of[-1,1]){const x=e*(L/2-2.2+.06),tri=(q:V3[],col:number)=>A.tri(q[0],e>0?q[2]:q[1],e>0?q[1]:q[2],'skin',col),X=x+e*.05;tri([[x,E+1.3,-W/2+1.9],[x,E+1.3,W/2-1.9],[x,E+3.45,0]],FRAME);tri([[X,E+1.42,-W/2+2.7],[X,E+1.42,W/2-2.7],[X,E+3.05,0]],WALL);
    for(const[z,y,r]of[[0,2.25,.3],[-.62,1.8,.24],[.62,1.8,.24],[-1.35,1.66,.17],[1.35,1.66,.17],[0,1.72,.16]])N.add(new T.TorusGeometry(r,.045,4,10),'skin',shade(WALL,.55),{x:X+e*.02,y:E+y,z,ry:Math.PI/2})}
  {const x=L/2+.05;N.box(.12,.78,2.7,'skin',FRAME,{x,y:U+1.8,z:0});N.box(.14,.62,2.5,'skin',0xa9c4c8,{x:x+.01,y:U+1.88,z:0});[...'舫月邀'].forEach((k,i)=>s.text(k,{x:x+.1,y:U+2.19,z:(1-i)*.72,h:Math.PI/2,size:.4,color:0x2c3f48,font:'serif'}))}
  // The verge: a thick tiled roll up each side of the gable and round over the top.
  for(const e of[-1,1])for(const[o,R_,c]of[[.1,.24,TILE],[-.12,.13,FRAME]] as Pt3[])N.tube([-1,-.78,-.5,-.22,0,.22,.5,.78,1].map(q=>[e*(L/2-2.2+o),E+1.36+(o<0?-.22:0)+2.35*(1-Math.pow(Math.abs(q),1.35)),q*(W/2-1.7)] as V3),R_,'skin',c,6,22);
  // The wing runs off to the north.
  const w=[[-14143.8,-5986.9],[-14155.8,-5996.2],[-14170,-5978.1],[-14158,-5969]].map(p=>s.loc(p as Pt)),m:Pt=[(w[0][0]+w[2][0])/2,(w[0][1]+w[2][1])/2],G=Y-.2;A.prism(w,W0-2,G,'skin',HULL);A.wall(ringOf(w).at(.86),G,G+3.1,'skin',WALL);for(let i=0;i<4;i++){const a=ringOf(w).at(.95),p=a[i],q=a[(i+1)%4],n=Math.round(Math.hypot(q[0]-p[0],q[1]-p[1])/2.6);for(let k=0;k<n;k++)A.box(.2,3.1,.2,'timber',FRAME,{x:lin(p[0],q[0],k/n),y:G,z:lin(p[1],q[1],k/n),skip:'y'})}
  {const l=Math.hypot(w[1][0]-w[0][0],w[1][1]-w[0][1]),a=ringOf(w).at(1.08),up=(p:Pt,q:Pt,k:number):Pt=>[lin(p[0],q[0],k),lin(p[1],q[1],k)],r0=up(a[0],a[1],.5),r1=up(a[2],a[3],.5);void l;void m;const T_=[r0,r0,r1,r1];tiled(N,a,T_,G+3.1,2.4,{...o,lift:0,rows:4,curve:1.1,beast:0,ridge:.16,inner:ringOf(w).at(.9),innerY:G+3.2});N.beam([r0[0],G+5.6,r0[1]],[r1[0],G+5.6,r1[1]],.35,.4,'skin',TILE);s.far.wall(a,G+3.1,G+5.5,'skin',TILE,undefined,{top:T_});s.floor(w,G+.02);s.block(w,W0-3,G-.1);s.solid(ringOf(w).at(.86),G-2,G+3)}
  // Lotus: pads on the water and leaves held above it.
  const pond=s.poly('r20043614'),k=pond.reduce((b,p)=>[Math.min(b[0],p[0]),Math.min(b[1],p[1]),Math.max(b[2],p[0]),Math.max(b[3],p[1])],[1e9,1e9,-1e9,-1e9]);let seed=7;const R=()=>(seed=seed*16807%2147483647)/2147483647,wet=(x:number,z:number,d:number)=>inPoly(x,z,pond)&&!inPoly(x,z,hull)&&!inPoly(x,z,w)&&pond.every((p,i)=>segDist(x,z,p,pond[(i+1)%pond.length])>d)&&Math.hypot(x-L/2-3,z)>7;
  // One sheet of triangles: a leaf is a shallow cup with a wavy rim, r its half width and `up` its height over the water. Those within reach of the bank are round, those further out simpler.
  const GREENS=[0x527254,0x5f7f5c,0x6d8a66,0x456645,0x74825a],P:number[]=[],Nn:number[]=[],Cc:number[]=[],Ix:number[]=[],col=new T.Color(),far=(x:number,z:number)=>Math.sin(x*.13+2)*Math.sin(z*.11)>.8,seat=s.loc([-14096,-5944]),from=(x:number,z:number)=>Math.hypot(x-seat[0],z-seat[1]),near=(x:number,z:number)=>from(x,z)<26||!wet(x,z,2.5);
  const leaf=(x:number,z:number,r:number,up:number,seg:number,rings:number,dish:number,tilt:number,c:number)=>{col.set(c).multiplyScalar(.7+R()*.55);const a0=R()*6.283,ta=R()*6.283,tx=Math.cos(ta)*tilt,tz=Math.sin(ta)*tilt,y=W0+up,o=P.length/3,k=dish/r*1.9,w0=R()*6.283,wave=dish*(.15+R()*.3),put=(X:number,Y:number,Z:number,u:number,v:number,s:number)=>{P.push(x+X,y+Y,z+Z);const l=Math.hypot(u*k+tx,1,v*k+tz);Nn.push(-(u*k+tx)/l,1/l,-(v*k+tz)/l);Cc.push(col.r*s,col.g*s,col.b*s)};
    put(0,-dish*.25,0,0,0,1.45);for(let j=1;j<=rings;j++)for(let i=0;i<seg;i++){const a=a0+i/seg*6.283,f=j/rings,q=r*f*(1+(f===1?.05*Math.sin(a*2+w0):0)),X=Math.cos(a)*q,Z=Math.sin(a)*q;put(X,dish*Math.pow(f,1.6)+f*f*wave*Math.sin(a*3+w0)+X*tx+Z*tz,Z,Math.cos(a)*f,Math.sin(a)*f,lin(1.12,.8,f)*(i&1?1.06:.95));const n=o+1+(j-1)*seg+(i+1)%seg,m=o+1+(j-1)*seg+i;if(j===1)Ix.push(o,n,m);else Ix.push(m,m-seg,n,n,m-seg,n-seg)}};
  // Most of them grow where people look at the pond: before the Tea Pavilion and along the bank.
  const sow=async(want:number,close:boolean,edge:number,put:(x:number,z:number,n:number)=>void)=>{const w=close?27:0,x0=close?seat[0]-w:k[0],x1=close?seat[0]+w:k[2],z0=close?seat[1]-w:k[1],z1=close?seat[1]+w:k[3];for(let i=0,n=0;i<want*9&&n<want;i++){if(i&&(i&511)===0)await breathe();const x=lin(x0,x1,R()),z=lin(z0,z1,R());if(close&&from(x,z)>w*(.35+.65*R())||!wet(x,z,edge)||far(x,z)&&R()<.85)continue;put(x,z,n++)}};
  const tall=(x:number,z:number)=>{const q=near(x,z),d=from(x,z)<9;leaf(x,z,q?.13+R()*.19:.2+R()*.2,.16+.26*(.5+.5*Math.sin(x*.7+z*.4))+R()*.45,q?10:6,d?2:1,.05+R()*.09,R()*R()*.8,R()<.05?0x5c5a38:GREENS[R()*5|0])},pad=(x:number,z:number,n:number)=>leaf(x,z,.13+R()*.2,.03+R()*.03,near(x,z)?9:6,1,.012,0,[0x768d5a,0x647d4e,0x6f8050,0x557247][n%4]);
  await breathe();
  await sow(4000,true,.7,tall);await sow(2500,true,.5,pad);await sow(6300,false,.9,tall);await sow(1700,false,.7,pad);
  await breathe();
  {const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(P,3));g.setAttribute('normal',new T.Float32BufferAttribute(Nn,3));g.setAttribute('color',new T.Float32BufferAttribute(Cc,3));g.setIndex(Ix);P.length=Nn.length=Cc.length=Ix.length=0;N.add(once(g),'plaster')}
  for(let i=0,n=0;i<1600&&n<420;i++){const x=lin(k[0],k[2],R()),z=lin(k[1],k[3],R());if(!wet(x,z,2.6))continue;n++;s.far.add(new T.CircleGeometry(2.2+R(),6).rotateX(-Math.PI/2),'plaster',GREENS[n%5],{x,z,y:W0+.1})}
  await s.donePaced()}
/** Grand Arch Building: a white gate with three doorways and seven green roofs in the middle of a long timber hall. It faces the White Rainbow Bridge. Heights and widths of the gate are read off the photo of 13 Dec 2025. */
export function grandarch(c:Ctx){const s=new Site(c,-14227.7,-5880.3,Math.atan2(6.8,88.2),600),Y=s.y+1.9,A=s.all,N=s.near,GREEN=paint(.06,.20,.10),UNDER=paint(.36,.04,.045),RUST=paint(.27,.04,.042),GATE=paint(1.75,1.74,1.69),CUT=shade(GATE,.72),HL=88,HW=16;
  // Local x points east, z south; the front is at -x.
  const base=rect(0,0,HW,HL);A.prism(base,s.y-3,Y,'skin',paint(1.4,1.39,1.34));A.cap(rect(0,0,HW-.1,HL-.1),Y+.02,'granite',0xa9a398);s.solid(rect(1.2,0,HW-6.4,HL-3),Y-3,Y+5);s.block(base,s.y-4,Y-.1);s.floor(base,Y+.02);
  A.wall(rect(1.2,0,HW-6.4,HL-3),Y,Y+3.7,curtain,0x3c3a34,[2.2,3.7,.5,3]);for(const x of[-5.4,5.6])for(let z=-HL/2+1.5;z<HL/2;z+=4.25)if(x>0||Math.abs(z)>14.6)A.box(.34,3.7,.34,'timber',0x9b6a3a,{x,y:Y,z});for(const x of[-5.4,5.6])A.beam([x,Y+3.95,-HL/2+1],[x,Y+3.95,HL/2-1],.3,.4,'timber',0x8c5d32);
  hipped(A,null,.1,0,HW-.4,HL,Y+4.05,2.3,{col:0x5a6063,soffit:0x8c5d32,lift:.05,hips:0,seg:2,rib:.45});
  // The gate: one thick white wall with three round-headed doorways, and a raised block over each.
  const X=-HW/2+.2,T_=3.4,F0=X-T_/2,door=(z:number,r:number,t:number)=>{const P=[new T.Vector2(z-r,-.5)];for(let i=0;i<=14;i++){const q=Math.PI*(1-i/14);P.push(new T.Vector2(z+Math.cos(q)*r,t-r+Math.sin(q)*r))}P.push(new T.Vector2(z+r,-.5));return P},DOORS:[number,number,number,number,number,number,number][]=[[0,2.35,5.5,3.45,6.7,4.05,7.6],[-8.55,1.3,4.5,2.55,5.65,3.25,6.65],[8.55,1.3,4.5,2.55,5.65,3.25,6.65]],
    flat=(P:T.Vector2[],holes:T.Vector2[][],x:number,col:number,deep=0)=>{const h=new T.Shape(P);for(const q of holes)h.holes.push(new T.Path(q));const M=new T.Matrix4().makeRotationY(-Math.PI/2).setPosition(x,Y,0);A.add(deep?new T.ExtrudeGeometry(h,{depth:deep,bevelEnabled:false}):new T.ShapeGeometry(h),'skin',col,{m:M})},box4=(z0:number,z1:number,y0:number,y1:number)=>[[z0,y0],[z1,y0],[z1,y1],[z0,y1]].map(q=>new T.Vector2(q[0],q[1])),
    slab=(z0:number,z1:number,y0:number,y1:number,o:number,col=GATE,m=A)=>m.box(T_+o*2,y1-y0,z1-z0,'skin',col,{x:X,y:Y+y0,z:(z0+z1)/2});
  for(const e of[-1,1])for(const[p,q]of[[2.35,7.25],[9.85,14.6]])s.block([[X-T_/2,e*p],[X+T_/2,e*p],[X+T_/2,e*q],[X-T_/2,e*q]],Y-1,Y+6);
  flat(box4(-14.6,14.6,-.5,9.55),DOORS.map(([z,r,t])=>door(z,r,t)),X+T_/2,GATE,T_);
  for(const[z,r,t,R,H,w,h]of DOORS){flat(box4(z-w,z+w,0,h),[door(z,R-.02,H-.02).map(v=>v.set(v.x,Math.max(.001,v.y)))],F0-.05,RUST);flat(door(z,R,H).map(v=>v.set(v.x,Math.max(0,v.y))),[door(z,r,t).map(v=>v.set(v.x,Math.max(.001,v.y)))],F0,GATE,.24);
    // Carved corner stones under the red field's top, and plain feet to the ring.
    for(const e of[-1,1]){N.box(.12,.4,1.1,'skin',GATE,{x:F0-.12,y:Y+h-.4,z:z+e*(w-.55)});N.box(.5,.9,R-r+.12,'skin',GATE,{x:F0-.1,y:Y,z:z+e*(R+r)/2})}}
  for(const e of[-1,1]){const S=(a:number,b:number):[number,number]=>e>0?[a,b]:[-b,-a];
    // Four full-height piers on plinths, the bands of carved stone between them, and coursed stone at the ends.
    slab(...S(4.0,5.2),0,10.4,.42);slab(...S(3.75,5.45),0,1.5,.6);slab(...S(11.8,13.1),0,9.65,.36);slab(...S(5.2,14.7),6.75,7.75,.2);slab(...S(5.2,14.7),8.6,9.6,.26);slab(...S(5.5,11.6),7.95,8.4,.03,CUT,N);slab(...S(13.1,14.65),0,9.5,.08);for(let y=1;y<6.6;y+=1.1)slab(...S(13.12,14.67),y,y+.05,.1,CUT,N);
    slab(...S(5.7,10.75),9.5,12.95,0);slab(...S(5.7,6.6),9.5,12.95,.12);slab(...S(9.85,10.75),9.5,12.95,.12);slab(...S(5.9,10.6),12.6,12.95,.2);slab(...S(3.3,5.9),9.5,10.35,.3);slab(...S(6.75,9.7),9.9,12.4,.02,shade(GATE,.93),N)}
  slab(-4,4,8.6,9.6,.26);slab(-3.8,3.8,7.75,8.4,.03,CUT,N);slab(-3.35,3.35,9.5,12.95,0);for(const z of[-2.9,2.9])slab(z-.45,z+.45,9.5,12.95,.12);slab(-3.2,3.2,12.6,12.95,.2);
  // Seven roofs: a wide one on each block, a small one in each gap, a low one on each end.
  const roof=(z:number,half:number,wall:number,y:number,rise:number,deep:number,k:number)=>{const e=rect(X,z,T_+deep,half*2),t=rect(X,z,.3,Math.max(.2,half*2-(T_+deep)*.8));tiled(N,e,t,Y+y,rise,{col:GREEN,under:UNDER,lift:.28,gap:.4,rows:4,curve:1.25,inner:rect(X,z,T_+.1,wall*2),innerY:Y+y-.75,beast:.75*k,board:.26});N.wall(rect(X,z,T_+.5,wall*2+.3),Y+y-.95,Y+y-.3,'skin',UNDER);
    s.far.wall(e,Y+y,Y+y+rise,'skin',GREEN,undefined,{top:t});s.far.wall(rect(X,z,T_,wall*2),Y+y-.8,Y+y,'skin',UNDER,undefined,{top:e});const q=t[2][1]-z;N.beam([X,Y+y+rise+.15,z-q],[X,Y+y+rise+.15,z+q],.34,.42,'skin',GREEN);
    if(k===1)for(const e of[-1,1])N.tube([[X,Y+y+rise-.05,z+e*(q+.12)],[X,Y+y+rise+.5,z+e*(q+.16)],[X,Y+y+rise+.95,z+e*(q-.06)],[X,Y+y+rise+1.0,z+e*(q-.3)]],.17,'skin',GREEN,5,6);
    // Pale bracket ends in a row under the eave.
    for(const f of[-1])for(let i=0,n=Math.round(wall*2/.62);i<n;i++)N.box(.34,.2,.16,'skin',paint(.42,.5,.46),{x:X+f*(T_/2+.42),y:Y+y-.72,z:z-wall+(i+.5)*wall*2/n})};
  roof(0,4.4,3.35,13.7,2.7,1.9,1);for(const e of[-1,1]){roof(e*8.25,3.55,2.55,13.65,2.6,1.9,1);roof(e*4.62,1.42,1.1,10.95,1.9,1.1,.6);roof(e*13.25,2.95,1.35,10.45,2.7,1.9,1)}
  N.box(.1,.95,5,'skin',GATE,{x:F0-.08,y:Y+10.55,z:0});N.box(.12,.8,4.85,'skin',0x16343a,{x:F0-.1,y:Y+10.62,z:0});[...'氣清坤乾'].forEach((k,i)=>s.text(k,{x:F0-.18,y:Y+11.02,z:(i-1.5)*1.18,h:-Math.PI/2,size:.58,color:0xffc83c,font:'serif'}));
  // Terrace rail with clipped bushes before it, and two flights with a carved ramp between them.
  const SW=9.7,n=12,run=.36,x0=-HW/2-1.4;for(const e of[-1,1]){balustrade(N,[[-HW/2+.2,e*(SW+.4)],[-HW/2+.2,e*(HL/2-.3)]],()=>Y,{gap:2.6,head:1.1});N.beam([-HW/2-.02,Y-.35,e*(SW+.4)],[-HW/2-.02,Y-.35,e*(HL/2)],.12,.3,'skin',CUT);s.solid([[-HW/2,e*(SW+.2)],[-HW/2,e*HL/2],[-HW/2+.4,e*HL/2],[-HW/2+.4,e*(SW+.2)]],Y-1,Y+1);
    for(let i=0;i<10;i++){const z=e*(SW+2+i*3.1);if(Math.abs(z)>HL/2-1)break;s.tree('shrub',-HW/2-1.5,z,{h:2.3,spread:.62,variant:1,tint:paint(.55,.85,.6)});for(const q of[-1.2,-.4,.4,1.2])s.tree('shrub',-HW/2-2.6-.3*Math.abs(q),z+q,{h:.95+.15*q,variant:i+q>5?2:0})}}
  for(let k=0;k<n;k++){const y=lin(Y,s.y+.05,(k+1)/n);A.box(run+.02,.5,SW*2,'granite',k&1?0x98948b:0xa39e94,{x:x0-.1-run*(k+.5),y:y-.42,z:0})}A.box(1.6,1.9,SW*2,'granite',0xa39e94,{x:-HW/2-.75,y:Y-1.9,z:0});A.beam([x0,Y+.12,0],[x0-.1-run*n,s.y+.2,0],3.9,.3,'skin',GATE);N.beam([x0-.3,Y+.05,0],[x0-.1-run*(n-1),s.y+.4,0],2.7,.3,'skin',shade(GATE,.8));
  for(const z of[-SW,-2.1,2.1,SW]){const q:Pt[]=[[-HW/2+.2,z],[x0-.1-run*n,z]],yt=(t:number)=>{const x=lin(q[0][0],q[1][0],t);return x>x0?Y:lin(Y,s.y+.1,(x0-x)/(run*n+.1))};balustrade(N,[q[0],[x0,z]],()=>Y,{gap:2});balustrade(N,[[x0,z],q[1]],t=>yt(lin((x0-q[0][0])/(q[1][0]-q[0][0]),1,t)),{gap:1.5});A.beam([x0,Y-.3,z],[q[1][0],s.y-.2,z],.3,.8,'skin',GATE);scroll(N,q[1][0],s.y+.05,z,[-1,0],GATE,.9);if(Math.abs(z)>5)c.world.addRail(q.map(s.out),s.y-1,Y+1)}
  // The paved court before the steps lies on the lawn as it is.
  A.surf(9,16,(u,v)=>{const p:Pt=[-HW/2-24+u*19,(v-.5)*38];return[p[0],c.ground(...s.out(p))+.05,p[1]]},'granite',0xc2bdb2,{flip:true,uv:(u,v)=>[u*19,v*38]});
  c.world.addStrip([s.out([-HW/2+.5,0]),s.out([x0,0]),s.out([x0-.1-run*n,0])],SW*2,[Y+.02,Y+.02,s.y]);s.under([[-HW/2,0],[x0,0],[x0-.1-run*n,0]],SW*2,[Y,Y,s.y]);for(const z of[-9,9])s.glow(-HW/2-9,z,8,0xffd9a8,.6);s.done()}
/** Tea Pavilion on the other side of the lotus pond: open timber halls under clay roofs. */
export function tea(c:Ctx){const s=new Site(c,-14094,-5937,0,300),/* Level with the small bridges of the map that lead into the halls, give or take a step. */Y=3.18,TILE=paint(.45,.18,.062),FRAME=paint(.2,.03,.028);
  for(const[x,z,l,w,h]of[[-14092.5,-5946.5,9.6,6.6,1.77],[-14101.2,-5930,9.6,8.6,.72],[-14090.6,-5931,16.6,7.4,.88]] as number[][]){const[cx,cz]=s.loc([x,z]),k=Math.cos(h),q=Math.sin(h),at=(u:number,v:number):Pt=>[cx+u*k-v*q,cz+u*q+v*k],ring=(a:number,b:number):Pt[]=>[at(-a,-b),at(a,-b),at(a,b),at(-a,b)],a=l/2,b=w/2,r=Math.max(.02,a-b);s.all.prism(ring(a,b),Y-3,Y,'plaster',0xd8d4ca);s.all.cap(ring(a-.05,b-.05),Y+.02,'granite',0xa9a398);s.floor(ring(a,b),Y+.02);c.world.addPoly(ring(a,b).map(s.out),Y-3,Y-.1,false);
    const top=ring(r,.02),E=Y+3.2;tiled(s.near,ring(a+1,b+1),top,E,2,{col:TILE,under:FRAME,lift:.35,rows:4,inner:ring(a-.4,b-.4),innerY:E+.1,beast:.7});s.far.wall(ring(a+1,b+1),E,E+2,'skin',TILE,undefined,{top});const n=Math.round(l/3.2);for(let i=0;i<=n;i++)for(const e of[-1,1]){const p=at(lin(-a+.4,a-.4,i/n),e*(b-.4));s.all.cyl(.15,.15,3.3,'timber',FRAME,{x:p[0],y:Y,z:p[1]},8);s.post(p[0],p[1],.16,4)}for(const e of[-1,1]){const p=at(-a+.4,e*(b-.4)),t=at(a-.4,e*(b-.4));s.near.beam([p[0],E-.3,p[1]],[t[0],E-.3,t[1]],.14,.5,'timber',FRAME);if(e<0)for(const y of[.45,.8])s.near.beam([p[0],Y+y,p[1]],[t[0],Y+y,t[1]],.08,.1,'timber',FRAME)}}
  // Two halls meet at a corner: boards fill the wedge between them.
  {const w=([[-14098.3,-5935.3],[-14098.9,-5935.6],[-14102.2,-5936.2],[-14094.9,-5929.7],[-14094.1,-5930.1]] as Pt[]).map(s.loc);s.all.prism(w,Y-1.2,Y-.01,'plaster',0xd8d4ca);s.all.cap(w,Y+.01,'granite',0xa9a398);s.floor(w,Y+.02);s.block([w[1],w[2]],Y-3,Y-.1)}
  // Short timber bridges between the halls and to the paths. The map draws them on through the halls, rails and all.
  const G=(p:Pt)=>c.ground(...p)+.05;for(const[l,y0,y1]of[[[[-14088.7,-5954.5],[-14090,-5950.6]],2.92,Y],[[[-14084.8,-5943.4],[-14089.6,-5944.2]],G([-14084.8,-5943.4]),Y],[[[-14091.4,-5942.2],[-14091.6,-5939.2],[-14095.4,-5935.4]],Y,Y],[[[-14093.6,-5926.4],[-14096.4,-5929.8]],G([-14093.6,-5926.4]),Y]] as [Pt[],number,number][]){const q=l.map(s.loc),n=q.length-1,ys=q.map((_,i)=>lin(y0,y1,i/n)),W=2.2;
    q.forEach((b,i)=>{if(!i)return;const a=q[i-1],d=Math.hypot(b[0]-a[0],b[1]-a[1]),o:Pt=[-(b[1]-a[1])/d*W/2,(b[0]-a[0])/d*W/2];s.all.beam([a[0],ys[i-1]-.12,a[1]],[b[0],ys[i]-.12,b[1]],W,.26,'timber',0x6d5a48);
      for(const e of[-1,1]){const p:Pt=[a[0]+o[0]*e,a[1]+o[1]*e],r:Pt=[b[0]+o[0]*e,b[1]+o[1]*e];for(const h of[.45,.8])s.near.beam([p[0],ys[i-1]+h,p[1]],[r[0],ys[i]+h,r[1]],.08,.1,'timber',FRAME);for(const[v,y]of[[p,ys[i-1]],[r,ys[i]]] as [Pt,number][])s.near.box(.12,.95,.12,'timber',FRAME,{x:v[0],y,z:v[1]});c.world.addWall(s.out(p),s.out(r),Math.min(ys[i-1],ys[i])-.4,Math.max(ys[i-1],ys[i])+1,false)}});
    c.world.addStrip(l,W,ys)}s.done()}
type Pt3=[number,number,number];
