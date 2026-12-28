import {rect} from './roofs';
import {Site,curtain,panel,inset,lin,type Ctx,type Pt,type V3} from './util';
// The Hive: twelve towers of stacked round classrooms, narrow at the foot and wider with every floor, pressed round a tall open court.
// Hand-textured concrete the colour of clay.
export function hive(c:Ctx){const s=new Site(c,-19284,-6439,0,900),Y=s.y,A=s.all,N=s.near,r=c.rand(12),NF=8,FL=3.75;
  const blob=(x:number,z:number,a:number,rx:number,rz:number,n=26):Pt[]=>Array.from({length:n},(_,i)=>{const t=i/n*6.2832,k=1+.06*Math.sin(t*3+a*5),u=Math.cos(t)*rx*k,v=Math.sin(t)*rz*k;return[x+u*Math.cos(a)-v*Math.sin(a),z+u*Math.sin(a)+v*Math.cos(a)] as Pt});
  for(let k=0;k<12;k++){const a=k/12*6.2832+.2,cx=Math.cos(a)*21.5,cz=Math.sin(a)*18.5,t0=r()*.6;for(let f=0;f<NF;f++){const g=lin(.70,1.06,Math.pow(f/(NF-1),.8)),j=t0+Math.sin(f*1.9+k)*.34,out=lin(-1.8,.8,f/(NF-1)),x=cx+Math.cos(a)*out,z=cz+Math.sin(a)*out,rx=8.4*g*(1+.08*Math.sin(f*2.3+k*1.7)),rz=6.1*g*(1+.08*Math.cos(f*1.7+k)),p=blob(x,z,a+j,rx,rz),q=blob(x,z,a+j,rx*.93,rz*.93),y=Y+f*FL,col=[0xa79a8b,0x9c8f80,0xb1a495,0x93877a][(k+f)%4];
      A.wall(inset(q,.5),f?y-.4:Y-4,y+.95,curtain,0x2a3134,[1.4,1.4,.85,k]);A.wall(q,y+.75,y+FL-.25,panel,col,[60,.24,.12,0],{top:p});N.cap(p,y+FL-.25,'concrete',0x9d8f80);A.cap(p,y+FL-.24,'concrete',0x9d8f80);N.wall(p,y+FL-.25,y+FL-.05,'concrete',0xa39584);
}
    s.post(cx,cz,7,30);const g=blob(cx,cz,a,4,3.2);for(let i=0;i<3;i++)s.tree('shrub',g[i*7][0],g[i*7][1],{y:Y+NF*FL,h:1.2+r()*1.3})}
  // Court: ring galleries with planted edges, open to the sky.
  for(let f=1;f<NF;f++){const y=Y+f*FL,o=blob(0,0,.2,18.5,15.5,40),i=blob(0,0,.2,10.5-f*.25,8.2-f*.2,40);A.prism(o,y-.3,y,'concrete',0xa89a8b,undefined,[i]);A.wall(i,y,y+1.1,panel,0x9aa3a2,[1.5,1.1,.2,0]);for(let k=0;k<6;k++){const e=i[(k*6+f*3)%40];N.box(2,.5,.6,'rock',0x4a6b30,{x:e[0],y:y+.9,z:e[1],ry:k})}}
  for(let k=0;k<8;k++){const a=k/8*6.283;s.glow(Math.cos(a)*32,Math.sin(a)*29,14,0xffe0b0,.7)}s.glow(0,0,14,0xffe0b0,.9);s.done()}
// School of Art, Design and Media: two curved arms whose turf roofs climb from the lawn to five storeys, folded round a sunken court.
export function adm(c:Ctx){const s=new Site(c,-19141,-7108,0,900),Y=s.y,A=s.all,N=s.near;const W=(l:number[][])=>l.map(p=>s.loc(p as Pt));
  const big=[W([[-19073,-7135.5],[-19078.5,-7143],[-19086,-7150],[-19096,-7155.5],[-19109,-7158.8],[-19122.5,-7159.3],[-19137,-7155],[-19150,-7149],[-19162,-7140.5],[-19172.5,-7131],[-19181,-7119],[-19188,-7105],[-19192.5,-7090],[-19194.6,-7075],[-19194.5,-7061],[-19192.6,-7049.2]]),26,(t:number)=>.7+16.6*Math.pow(Math.sin(Math.PI*Math.min(1,Math.max(0,t))),.85)] as const;
  const small=[W([[-19109,-7129.3],[-19112,-7121.5],[-19119,-7111],[-19128.5,-7102.5],[-19141,-7095.8],[-19154.5,-7092.5],[-19167,-7093],[-19178,-7097]]),17,(t:number)=>.7+13.4*Math.pow(t,.8)] as const;
  for(const[l,w,h]of[big,small]){const n=l.length-1,m=n*5,at=(t:number):{p:Pt;t:Pt}=>{const f=Math.min(n-1e-4,t*n),i=f|0,k=f-i,P=(j:number)=>l[Math.max(0,Math.min(n,j))],q=(x:number)=>{const a=P(i-1)[x],b=P(i)[x],c=P(i+1)[x],d=P(i+2)[x];return .5*(2*b+(c-a)*k+(2*a-5*b+4*c-d)*k*k+(3*b-a-3*c+d)*k*k*k)},dq=(x:number)=>lin(P(i+1)[x]-P(i-1)[x],P(i+2)[x]-P(i)[x],k),L=Math.hypot(dq(0),dq(1));return{p:[q(0),q(1)],t:[dq(0)/L,dq(1)/L]}};
    const E=(t:number,o:number,y:number):V3=>{const q=at(t);return[q.p[0]-q.t[1]*o,y,q.p[1]+q.t[0]*o]};const L=l.reduce((a,p,i)=>i?a+Math.hypot(p[0]-l[i-1][0],p[1]-l[i-1][1]):0,0);
    // Sink the full width of the low end into the lawn. Keep the crest and the far slope.
    const plan=(u:number,o:number)=>{const [x,,z]=E(u,o,0);return s.out([x,z])};
    const crown=(o:number)=>.7*Math.cos(o*Math.PI/w),low=Math.min(Y,c.ground(...s.out(l[0])))-3;
    let drop=0;
    for(let i=0;i<=6;i++){const o=(i/6-.5)*w;drop=Math.max(drop,Y+h(0)+crown(o)-c.ground(...plan(0,o))+.1)}
    const roof=(t:number)=>Y+h(t)-drop*Math.max(0,1-2*t)**2;
    // The shorter arm lands across the slope of the main roof.
    const landing=(o:number)=>(c.world.groundAt(...plan(1,o))??roof(1))-roof(1);
    const ends=l===small[0]?[landing(-w/2),landing(w/2)]:null;
    const turf=(u:number,o:number)=>roof(u)+(ends?lin(crown(o),lin(ends[0],ends[1],.5+o/w),Math.max(0,3*u-2)**2):crown(o));
    A.surf(m,6,(u,v)=>E(u,(v-.5)*w,turf(u,(v-.5)*w)),'rock',(u,v)=>(Math.floor(u*m)+Math.floor(v*6))%2?0x64853c:0x5c7d37,{flip:true});
    for(const e of[-1,1]){const edge=(t:number)=>turf(t,e*w/2);A.surf(m,1,(u,v)=>E(u,e*w/2,edge(u)-1.5+v*1.75),panel,0xd8d6ce,{uv:(u,v)=>[u*L,v],pane:[3,2,.25,0]});A.surf(m,1,(u,v)=>E(u,e*(w/2-1.5),lin(low,edge(u)-1.3,v)),curtain,0x3d565b,{uv:(u,v)=>[u*L,lin(low-Y,edge(u)-Y-1.3,v)],pane:[1.5,3.5,.72,e+3]});A.surf(m,1,(u,v)=>E(u,e*lin(w/2,w/2-1.6,v),edge(u)-1.4),'plaster',0xc4c1b8);
      for(let k=1;k<m;k++){const t=k/m;if(h(t)>5){const b=E(t,e*(w/2-.9),0),y=Math.min(Y,c.ground(...s.out([b[0],b[2]]))-.25);N.box(.35,edge(t)-y-1.2,.35,'plaster',0xdedcd4,{x:b[0],y,z:b[2]})}if(h(t)>8)for(let f=1;Y+f*3.5<edge(t)-2.5;f++){const a=E(t,e*(w/2-1.35),Y+f*3.5),b=E((k+1)/m,e*(w/2-1.35),Y+f*3.5);N.beam(a,b,.3,.45,panel,0xd2d0c8,[3,.5,.2,0])}}
      const wl=Array.from({length:m+1},(_,i)=>plan(i/m,e*(w/2-1.4)));for(let i=0;i<m;i++)if(h(i/m)>2.6)c.world.addWall(wl[i],wl[i+1],low,edge(i/m)-1.6)}
    // Share the curved cross-sections with the turf so the outside of each bend has no gaps.
    const rows=Array.from({length:m+1},(_,i)=>{
      const u=i/m,{p,t}=at(u),[x,z]=s.out(p);
      return {l:plan(u,-w/2),r:plan(u,w/2),u,along:(X:number,Z:number)=>(X-x)*t[0]+(Z-z)*t[1],across:(X:number,Z:number)=>(Z-z)*t[0]-(X-x)*t[1]}
    });
    for(let i=1;i<=m;i++){
      const a=rows[i-1],b=rows[i];
      c.world.addSurface([a.l,a.r,b.r,b.l],(x,z)=>{
        const da=a.along(x,z),db=b.along(x,z),f=da/(da-db),o=lin(a.across(x,z),b.across(x,z),f);
        return lin(turf(a.u,o),turf(b.u,o),f)
      })
    }}
  // Court: a dark pool with stepping slabs and a fountain, and a low glazed link at the west gate.
  const pool=W([[-19128,-7134],[-19142,-7132],[-19156,-7123],[-19163,-7113],[-19150,-7110],[-19136,-7114],[-19126,-7123]]);const rim=inset(pool,-.6),bed=Math.min(...rim.map(p=>c.ground(...s.out(p))))-.4;
  A.prism(rim,bed,Y+.3,'granite',0x6f6c66);s.floor(rim,Y+.3);
  A.cap(pool,Y+.34,curtain,0x22363a,[90,90,.12,.4]);
  const cos=Math.cos(.6),sin=Math.sin(.6);
  for(let i=0;i<6;i++){
    const x=lin(pool[0][0],pool[3][0],i/6),z=lin(pool[0][1],pool[3][1],i/6)+2;
    const slab=rect(0,0,3,2.2).map(([u,v]):Pt=>[x+u*cos+v*sin,z-u*sin+v*cos]);
    A.prism(slab,bed,Y+.5,'granite',0x8e8a82);s.floor(slab,Y+.5)
  }
  const link=W([[-19200,-7095.9],[-19211.6,-7103.9],[-19219.4,-7114.9],[-19222.4,-7125.5],[-19199.8,-7140.2],[-19198.9,-7130.4],[-19194.9,-7122.1],[-19190,-7110]]);A.wall(inset(link,1),Y-3,Y+7.4,curtain,0x3d565b,[1.6,3.7,.75,4]);A.prism(link,Y+7.4,Y+8.4,panel,0xd8d6ce,[3,1,.25,0]);A.cap(inset(link,.4),Y+8.46,'rock',0x566b36);s.solid(link,Y-3,Y+8);for(let i=0;i<8;i++){const p=big[0][i*2];s.glow(p[0]+12,p[1]-8,15,0xffe2b8,.5)}s.done()}
