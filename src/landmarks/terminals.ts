import * as T from 'three';
import gates from './gates.json';
import {mat} from '../core/materials';import {inPoly,area,box} from '../core/geo';
import {Site,foot,Model,inset,clip,simple,around,curtain,panel,lin,type Ctx,type Pt,type V3} from './util';
// Changi's four terminals. Map outlines, glass walls under wide white eaves, and each roof's own way of letting daylight in.
export const T1='w744653030',T2='w173010412',T3='w173010413',T4='w409015814';const TURN=.4032;
interface Hall{poly:Pt[];h:number;roof:number;glass:number;wall:number;seed:number;spine?:number}
// A cut across several gate piers leaves separate buildings. Following
// the original ring between crossings would draw walls across the apron.
// Pair adjacent crossings along the cut, then trace each closed ring.
function piers(poly:Pt[],a:number,b:number,c:number):Pt[][]{
  const p=clip(poly,a,b,c);
  if(p.length<3)return [];
  const next=p.map((_,i)=>(i+1)%p.length);
  const onCut=([x,z]:Pt)=>Math.abs(a*x+b*z-c)<1e-6;
  const along=([x,z]:Pt)=>b*x-a*z;
  const edges=next.flatMap((j,i)=>onCut(p[i])&&onCut(p[j])?[i,j]:[]);
  if(edges.length<=2)return [p];
  edges.sort((i,j)=>along(p[i])-along(p[j]));
  for(let k=0;k<edges.length;k+=2){
    const i=edges[k],j=edges[k+1];
    if(onCut(p[next[i]]))next[i]=j;
    else next[j]=i
  }
  const rings:Pt[][]=[];
  for(let i=0;i<p.length;i++){
    const ring:Pt[]=[];
    let j=i;
    while(next[j]!==-1){
      ring.push(p[j]);
      const k=next[j];next[j]=-1;j=k
    }
    if(ring.length>2)rings.push(ring)
  }
  return rings
}
/** A long glazed building: solid apron floor, glass above, columns, a deep white eave, a raised daylight strip down the middle. */
function hall(s:Site,o:Hall){const Y=s.y,A=s.all,N=s.near,p=simple(o.poly,.8),H=o.h;A.wall(p,Y-8,Y+4.6,panel,o.wall,[6,2.3,.12,0]);const glass=inset(p,.5);A.wall(glass,Y+4.6,Y+H-.6,curtain,o.glass,[3,4.4,.9,o.seed]);A.cap(p,Y+4.6,'concrete',0x8d8b86);
  const e=inset(p,-1.9);A.prism(e,Y+H-.6,Y+H+.7,panel,0xe4e5e2,[6,3,.2,0]);A.cap(inset(p,-1.2),Y+H+.74,panel,o.roof,[12,4,.02,0]);
  const columns=around(p,Math.round(per(p)/9));for(const q of columns){N.box(.55,H-5,.55,'plaster',0xdddeda,{x:q.p[0],y:Y+4.4,z:q.p[1],ry:-Math.atan2(q.t[1],q.t[0])})}
  if(o.spine){const i=inset(simple(p,5),o.spine);if(area(i)*area(p)>0&&Math.abs(area(i))>200){A.wall(i,Y+H,Y+H+2.2,curtain,0x3b4d55,[3,2.2,.9,o.seed+3]);A.prism(inset(i,-1),Y+H+2.2,Y+H+2.8,panel,0xd9dbd9,[8,3,.1,0])}}
  s.solid(p,Y-4,Y+H);return {glass,columns}}
const per=(p:Pt[])=>p.reduce((s,q,i)=>s+Math.hypot(q[0]-p[(i+1)%p.length][0],q[1]-p[(i+1)%p.length][1]),0);
const grid=(p:Pt[],dx:number,dz:number,m:number,f:(x:number,z:number,i:number,j:number)=>void)=>{const b=box(p),q=inset(simple(p,3),m);for(let j=0,z=b.z0+dz/2;z<b.z1;z+=dz,j++)for(let i=0,x=b.x0+dx/2;x<b.x1;x+=dx,i++)if(inPoly(x,z,q))f(x,z,i,j)};
// The departure roads follow opposite faces of T2 and T3. Use the same
// recessed glazing as hall(), stopping at the setback on either end.
function frontage({glass,columns}:ReturnType<typeof hall>,side:1|-1){
  const face=Math.max(...glass.map(p=>side*p[0]));
  return glass.flatMap((a,i)=>{
    const b=glass[(i+1)%glass.length];
    if(Math.min(a[0]*side,b[0]*side)<face-4||Math.abs(a[1]-b[1])<18)return [];
    const [lo,hi]=a[1]<b[1]?[a,b]:[b,a];
    const dx=hi[0]-lo[0],dz=hi[1]-lo[1],length=Math.hypot(dx,dz);
    const at=(d:number,out:number,y:number):V3=>[
      lo[0]+(dx*d+side*dz*out)/length,y,lo[1]+(dz*d-side*dx*out)/length
    ];
    const posts=columns.flatMap(({p:[x,z]})=>{
      const d=((x-lo[0])*dx+(z-lo[1])*dz)/length;
      const out=side*((x-lo[0])*dz-(z-lo[1])*dx)/length;
      return d>2&&d<length-2&&Math.abs(out-.5)<.01?[d]:[]
    });
    return [{at,length,posts,ry:Math.atan2(dx,dz)}]
  })
}
export function t3(c:Ctx){const s=new Site(c,14470,-7840,TURN,1100,foot(c,T3)),p=s.poly(T3),Y=s.y,A=s.all,N=s.near;/* the hall is the wide middle */const z0=-262,z1=212;const main=clip(clip(p,0,1,z0),0,-1,-z1);
  const hall3=hall(s,{poly:main,h:25,roof:0xc9cbc8,glass:0x3d5863,wall:0xb9b6ae,seed:3});hall(s,{poly:clip(p,0,-1,-z0),h:17,roof:0xbfc1be,glass:0x3d5863,wall:0xb9b6ae,seed:4,spine:9});hall(s,{poly:clip(p,0,1,z1),h:17,roof:0xbfc1be,glass:0x3d5863,wall:0xb9b6ae,seed:5,spine:9});
  // The butterfly roof: hundreds of skylights, each with a pair of tilted reflectors.
  grid(main,9.4,9.4,10,(x,z)=>{A.box(4.4,.9,4.4,curtain,0x4d6470,{x,y:Y+25.6,z,pane:[2.2,2.2,.9,7]});for(const k of[-1,1])N.box(2.5,.12,4.6,'metal',0xe3e5e4,{x:x+k*1.7,y:Y+27.2,z,rz:k*.5})});
  // Departure kerb canopy along the city side of the hall.
  for(const {length,at,posts} of frontage(hall3,1)){
    A.beam(at(0,6,Y+24.95),at(length,6,Y+24.95),10,.95,panel,0xe6e7e4,[3,3,.12,0]);
    for(let i=0;i<posts.length;i+=2){
      const d=posts[i];
      N.bar(at(d,.42,Y+16),at(d,9.8,Y+24.7),.36,'plaster',0xe6e7e4,8);
      N.beam(at(d-2,7,Y+24.45),at(d+2,7,Y+24.45),.23,.08,'emissive',0xb6a985)
    }
    for(const f of [.15,.5,.85]){
      const [x,,z]=at(length*f,6,Y);
      s.glow(x,z,45,0xffe6c0,.7)
    }
  }
  s.done();apron(c,T3,Y)
}
export function t2(c:Ctx){const s=new Site(c,14870,-7800,TURN,1100,foot(c,T2)),p=s.poly(T2),Y=s.y,A=s.all,N=s.near;const mid=clip(clip(p,0,1,-196),0,-1,-236),east=piers(mid,1,0,108),main=clip(mid,-1,0,-108);
  const hall2=hall(s,{poly:main,h:22,roof:0xb9b7ae,glass:0x42545a,wall:0xa79d8c,seed:13});
  const arms=[east,piers(p,0,-1,196),piers(p,0,1,236)];
  arms.forEach((parts,i)=>{
    for(const poly of parts)hall(s,{poly,h:15,roof:0xb4b3ab,glass:0x42545a,wall:0xa79d8c,seed:14+i,spine:7})
  });
  // Long north light ridges, and the planted green front over the departure kerb.
  grid(main,17,12,9,(x,z,i)=>{if(i%2)return;const a:V3=[x-4,Y+22.7,z-6.1],b:V3=[x-4,Y+22.7,z+6.1],d:V3=[x+4,Y+22.7,z+6.1],e:V3=[x+4,Y+22.7,z-6.1],r0:V3=[x+1.5,Y+26,z-6.1],r1:V3=[x+1.5,Y+26,z+6.1];A.quad(a,b,r1,r0,panel,0xd2d1c9,[2,30,0,0]);A.quad(d,e,r0,r1,curtain,0x57707b,[2,3.5,.9,9]);A.tri(b,d,r1,panel,0xc5c4bc);A.tri(e,a,r0,panel,0xc5c4bc)});
  const r=c.rand(9);
  for(const {length,at,ry} of frontage(hall2,-1)){
    // Each panel projects from the glass. Vary its depth and the length
    // of its hanging plants without allowing it to pass through the eave.
    const count=Math.floor(length/1.1),width=length/count;
    for(let i=0;i<count;i++){
      const d=(i+.5)*width,top=Y+18.8+1.4*Math.sin(d/7)+r();
      const h=4.6+1.6*Math.sin(d/12)+r()*2.4,depth=.78+r()*.38;
      const [x,y,z]=at(d,depth/2-.08,top-h);
      N.box(depth,h,width-.04,'plaster',[0x5c7a3c,0x486331,0x8b8d55,0x6b8341][r()*4|0],{x,y,z,ry})
    }
    const [x,,z]=at(length/2,4,Y);
    s.glow(x,z,45,0xffe6c0,.7)
  }
  s.done();apron(c,T2,Y)
}
export function t1(c:Ctx){const s=new Site(c,14960,-8500,TURN,1100,foot(c,T1)),p=s.poly(T1),Y=s.y,A=s.all,N=s.near;const l=(q:Pt)=>s.loc(q),zb=l([14930,-8600])[1]-6;const hub=clip(p,0,1,zb),north=piers(p,0,-1,-zb);
  const xl=l([14815,-8480])[0]-8,xr=l([15110,-8427])[0];const main=clip(clip(hub,1,0,xl),-1,0,-xr);
  hall(s,{poly:main,h:22,roof:0xc6c8c7,glass:0x46606b,wall:0xc3c1ba,seed:23});
  const sides=[piers(hub,-1,0,-xl),piers(hub,1,0,xr)];
  sides.forEach((parts,i)=>{
    for(const poly of parts)hall(s,{poly,h:15,roof:0xbcbebc,glass:0x46606b,wall:0xc3c1ba,seed:24+i})
  });
  for(const poly of north)hall(s,{poly,h:15,roof:0xbcbebc,glass:0x46606b,wall:0xc3c1ba,seed:26,spine:7});
  // The link arms of the Skytrain on both sides.
  for(const[a,b]of[[[14650,-8300],[14772,-8510]],[[15030,-8147],[15117,-8359]]] as [Pt,Pt][]){const u=l(a),v=l(b),w=11,q:Pt[]=[[u[0]-w,u[1]],[u[0]+w,u[1]],[v[0]+w,v[1]],[v[0]-w,v[1]]];A.wall(q,Y+5.4,Y+11,curtain,0x46606b,[3,2.8,.9,6]);A.prism(inset(q,-1),Y+4.6,Y+5.4,panel,0xc3c1ba,[6,3,.2,0]);A.prism(inset(q,-1),Y+11,Y+11.8,panel,0xd9dbd9,[8,3,.2,0]);const L=Math.hypot(v[1]-u[1],v[0]-u[0]);for(let k=0;k<=L/24;k++){const f=k/(L/24|0||1);if(f>1)break;for(const o of[-8,8]){const x=lin(u[0],v[0],f)+o,z=lin(u[1],v[1],f);A.box(1.1,6,1.1,'concrete',0xb3b0a8,{x,y:Y-1,z});s.post(x,z,.8)}}}
  // Curved leaves of the arrivals canopy in front of the hall, and the skylit vaults behind it.
  const b=box(main),front=b.z1;for(let k=0;k<13;k++){const x=lin(b.x0+16,b.x1-34,k/12),w=9.2;A.surf(6,10,(u,v)=>{const o=(u-.5)*2;return[x+o*w*(1-.25*v*v),Y+13+7.5*Math.sin((1-v)*1.35)-1.6*o*o,front-3+v*26]},panel,0xeceeec,{uv:(u,v)=>[u*18,v*28],pane:[3,3.5,.32,0]});N.bar([x,Y,front+13],[x,Y+17,front+10],.45,'plaster',0xe7e9e7,9);s.post(x,front+13,.6)}
  grid(main,18,60,8,(x,z)=>{A.surf(8,1,(u,v)=>{const a=Math.PI*u;return[x-Math.cos(a)*6,Y+22.6+Math.sin(a)*3,z-24+v*48]},curtain,0x6d8791,{uv:(u,v)=>[u*18,v*48],pane:[3,3,.9,8],flip:true});for(const e of[-24,24])A.surf(8,1,(u,v)=>{const a=Math.PI*u;return[x-Math.cos(a)*6,Y+22.6+Math.sin(a)*3*v,z+e]},'plaster',0xd8dad8,{flip:e>0})});
  s.glow((b.x0+b.x1)/2,front+12,60,0xffe6c0,.8);s.done();apron(c,T1,Y)}
export function t4(c:Ctx){const s=new Site(c,14275,-5947,-.4043,1000,foot(c,T4)),p=s.poly(T4),Y=s.y,A=s.all,N=s.near,b=box(p);/* wide middle is the hall, the long arm holds the gates */
  const xm=b.x1-62,west=piers(p,-1,0,-xm);
  for(const poly of west)hall(s,{poly,h:22,roof:0xd3cfc6,glass:0x39464c,wall:0xc9a878,seed:33});
  hall(s,{poly:clip(p,1,0,xm),h:15,roof:0xc6c4bc,glass:0x39464c,wall:0xd0ccc2,seed:34});
  let i=0;
  for(const q of west)grid(q,27,27,17,(x,z)=>{const a0=(i++%6)*.5;for(let k=0;k<5;k++){const a=a0+k/5*6.283,cx=x+Math.cos(a)*6,cz=z+Math.sin(a)*6;A.add(new T.CircleGeometry(1,14).rotateX(-Math.PI/2),curtain,0x506b78,{x:cx,y:Y+23.1,z:cz,ry:-a,s:[4.7,1,2.2],pane:[1,1,.9,4]});N.add(new T.TorusGeometry(1,.09,4,11).rotateX(-Math.PI/2),'plaster',0xeceae2,{x:cx,y:Y+23.2,z:cz,ry:-a,s:[4.9,3,2.4]})}});
  // Bronze fins on the kerb side.
  for(const q of west)for(const e of around(simple(q,2),Math.round(per(q)/2.4)))N.box(.18,14,.9,'metal',0xb08a5a,{x:e.p[0],y:Y+6,z:e.p[1],ry:-Math.atan2(e.t[1],e.t[0])});s.glow(b.x0-6,(b.z0+b.z1)/2,60,0xffdca8,.7);s.done();apron(c,T4,Y)}
// Local +Z points from the nose to the tail. Wind the skin outwards,
// including the trailing edges and tips visible from the apron.
function plane(L:number,W:number,r:number){
  const g=new T.Group(),m=new Model(g,'plane');
  const profile=[[-.5,0],[-.485,.5],[-.45,.85],[-.4,1],[.2,1],[.33,.82],[.43,.45],[.5,0]];
  m.surf(12,profile.length-1,(u,v)=>{
    const [z,radius]=profile[Math.round(v*(profile.length-1))],a=u*Math.PI*2;
    return [Math.cos(a)*r*radius,r*(1.75+Math.sin(a)*radius+Math.max(0,z-.2)*2.2),z*L]
  },'plastic',0xf1f2f2);
  const wing=(z:number,y:number,w:number,c0:number,c1:number,sw:number,up:number,t:number,col:number)=>{
    for(const k of[-1,1]){
      const a:V3=[0,y,z],b:V3=[k*w,y+up,z+sw],a2:V3=[0,y,z+c0],b2:V3=[k*w,y+up,z+sw+c1];
      const u=(p:V3,d:number):V3=>[p[0],p[1]+d,p[2]];
      const face=(q:V3,e:V3,f:V3,h:V3)=>k>0?m.quad(q,h,f,e,'plastic',col):m.quad(q,e,f,h,'plastic',col);
      face(u(a,t),u(b,t*.4),u(b2,t*.2),u(a2,t*.3));
      face(u(b,-t*.2),u(a,-t),a2,b2);
      face(u(a,-t),u(b,-t*.2),u(b,t*.4),u(a,t));
      face(b2,a2,u(a2,t*.3),u(b2,t*.2));
      face(u(b,-t*.2),b2,u(b2,t*.2),u(b,t*.4))
    }
  };
  wing(-.1*L,r*1.25,W,L*.19,L*.045,L*.2,W*.09,r*.16,0xc9cdcf);
  wing(.4*L,r*2.1,W*.34,L*.075,L*.03,L*.06,.6,r*.08,0xd8dbdc);
  const gear=(x:number,z:number,size:number)=>{
    m.box(size*.4,r-size,size*.4,'plastic',0x565961,{x,y:size,z});
    m.cyl(size,size,size*1.45,'plastic',0x2a2c2e,{x,y:size*.275,z,rz:Math.PI/2},8)
  };
  for(const k of[-1,1]){
    const x=k*W*.34;
    m.box(.32,.62*r,.044*L,'plastic',0xbfc4c7,{x,y:r,z:-.012*L});
    m.cyl(r*.5,r*.42,L*.075,'plastic',0xd9dcdd,{x,y:r*.62-L*.0375,z:-.03*L,rx:Math.PI/2},10);
    m.cyl(r*.42,r*.42,.1,'plastic',0x22262a,{x,y:r*.62-.05,z:-.0675*L,rx:Math.PI/2},10);
    m.box(.06,.42,L*.6,'plastic',0x2b3136,{x:k*r*.985,y:r*1.83,z:-.1*L});
    gear(k*r*.8,.04*L,.23*r)
  }
  gear(0,-.4*L,.18*r);
  m.box(r*1.1,.5,.5,'plastic',0x1c2226,{y:r*1.93,z:-.468*L});
  m.flush();
  return (g.children[0] as T.Mesh).geometry
}
function fin(L:number,r:number){
  const f=new Model(new T.Group(),'fin');
  const side=(x:number):V3[]=>[[x,r*2.38,.33*L],[x,r*2.5+L*.135,.455*L],[x,r*2.5+L*.135,.5*L],[x,r*2.31,.47*L]];
  const a=side(-.24),b=side(.24);
  f.quad(a[3],a[2],a[1],a[0],'plastic',0xffffff);
  f.quad(b[0],b[1],b[2],b[3],'plastic',0xffffff);
  for(let i=0;i<4;i++){
    const j=(i+1)%4;
    f.quad(a[i],a[j],b[j],b[i],'plastic',0xffffff)
  }
  f.flush();
  return (f.root.children[0] as T.Mesh).geometry
}
// Gates belong to the terminal that serves them. On phones each hall loads
// its own ground tiles, well before the centre of the airport is in range.
function apron(c:Ctx,id:keyof typeof gates,hallY:number){
  const poses:T.Matrix4[][]=[[],[]],bridge=new Model(c.root,'jetty');
  for(const [kind,x,z,yaw] of gates[id]){
    const length=kind?39:66,r=kind?2:3.1,dx=Math.sin(yaw),dz=Math.cos(yaw);
    const at=(d:number,o:number):Pt=>[x+dx*d+dz*o,z+dz*d-dx*o];
    // Sample the rendered triangles, including on the sloping T3 apron.
    const ground=(d:number,o:number)=>c.ground(...at(d,o));
    // Fit one rigid pose to the three landing gear contact points.
    const main=.04*length,nose=-.4*length,track=.8*r;
    const left=ground(main,-track),right=ground(main,track),back=(left+right)/2;
    const slope=(back-ground(nose,0))/(main-nose);
    const across=new T.Vector3(dz,(right-left)/(track*2),-dx).normalize();
    const forward=new T.Vector3(dx,slope,dz).normalize();
    const up=new T.Vector3().crossVectors(forward,across).normalize();
    forward.crossVectors(across,up);
    const y=back-main*forward.y;
    poses[kind].push(new T.Matrix4().makeBasis(across,up,forward).setPosition(x,y,z));

    // Run the bridge from inside the wall to the port door. Carry the elbow
    // down to its local ground rather than a common datum for the airport.
    const wall=-13-length/2,door=-.3*length;
    const a=at(wall-1,-11),b=at(wall+17,-9),d=at(door,-r-1.95);
    const deck=y+door*forward.y-r*across.y+1.55*r;
    const foot=c.ground(...b)-.5;
    const link=(u:Pt,v:Pt,h0:number,h1:number)=>{
      const p=(q:Pt,h:number):V3=>[q[0],h,q[1]];
      bridge.beam(p(u,h0+1.45),p(v,h1+1.45),3,2.9,panel,0xd4d6d5,[3,2.9,.3,0]);
      bridge.beam(p(u,h0+1.65),p(v,h1+1.65),3.06,1,curtain,0x3c4d56,[2,1,.9,2])
    };
    link(a,b,Math.max(hallY+3.6,deck),deck);
    link(b,d,deck,deck);
    bridge.box(1.2,deck-foot+.1,1.2,'metal',0x9ea2a3,{x:b[0],y:foot,z:b[1]});
    bridge.box(4.2,3.4,4.2,panel,0xbfc2c2,{x:d[0],y:deck-.1,z:d[1],pane:[4,3.4,.3,0]});
    c.world.addPost(...b,.65,foot,deck)
  }
  bridge.flush({noMirror:true});
  const tails=[0x1c3a6b,0xe0a92c,0x8c2430,0x2f6d62,0xe8e9e9,0x4c5a68,0xd8662a];
  poses.forEach((list,i)=>{
    if(!list.length)return;
    const L=i?39:66,r=i?2:3.1;
    const m=new T.InstancedMesh(plane(L,i?17.5:31,r),mat('plastic'),list.length);
    const t=new T.InstancedMesh(fin(L,r),mat('plastic'),list.length);
    list.forEach((pose,k)=>{
      m.setMatrixAt(k,pose);t.setMatrixAt(k,pose);
      t.setColorAt(k,new T.Color(tails[(k*5+i)%tails.length]))
    });
    m.castShadow=true;m.receiveShadow=true;
    m.computeBoundingSphere();t.computeBoundingSphere();
    c.root.add(m,t)
  })
}
