import {MAP,Shore,shape,tide,type Ctx,type Pt} from './bits';import {STALLS,ecpWild} from './hints';import {inset,lin,outline} from './shapes';import {along,centroid,dist,inPoly,offsetLine,segDist} from '../../core/geo';
// East Coast Park between the Food Village and Bedok Jetty: imported sand held by rock breakwaters, coconut palms and casuarinas behind
// it, the cycling track beside the footpath, huts and pits where the park's own numbering has them.
const M=MAP.ecp,X0=9100,Z0=-2440;
const TRACK=M.ways.filter(w=>w.c==='cycleway'&&!w.b&&w.p.length>1);
const VILLAGE=(x:number,z:number)=>x>8740&&x<8862&&z>-2470&&z<-2366;
export function beach(c:Ctx){const S=new Shore(c,X0,Z0,31,1200),r=c.rand(5);
  for(const a of M.areas)if(/breakwater|groyne/.test(a.k))S.heap(a.p,{top:2.3,size:1.75,tint:0x958d7f});
  // Along the water: palms singly and in clumps, leaning out, casuarinas between them, logs on the tide line.
  const shoreLine:Pt[]=[[8600,-2262],[8800,-2322],[9000,-2392],[9200,-2462],[9350,-2520],[9470,-2574]],T1=tide(S,shoreLine,6,2.2),free=(x:number,z:number,d=2.4)=>!M.ways.some(w=>w.p.some((q,i)=>i>0&&segDist(x,z,w.p[i-1],q)<d))&&!M.points.some(p=>Math.hypot(p.x-x,p.z-z)<4.2)&&segDist(x,z,[9466,-2595],[9510,-2478])>10;
  T1.forEach((q,i)=>{const back=(u:number,v:number):Pt=>[q.x-Math.sin(q.h)*u+Math.cos(q.h)*v,q.z+Math.cos(q.h)*u+Math.sin(q.h)*v];if(r()<.34){const p=back(r()*2.6,(r()-.5)*5);S.drift(p[0],p[1],.6+r()*r()*2.8,q.h+1.57+(r()-.5)*1.2)}
    const n=r()<.62?1+(r()*2.8|0):0;for(let k=0;k<n;k++){const p=back(15+r()*26,(r()-.5)*6);if(free(p[0],p[1])&&S.shore(p[0],p[1])>11)S.palm(p[0],p[1],9+r()*7)}});
  // Behind them mown grass under open trees, not forest.
  const stood:Pt[]=[];for(let x=8600;x<9690;x+=7.5)for(let z=-2690;z<-2225;z+=7.5){const X=x+r()*6,Z=z+r()*6,d=S.shore(X,Z);if(d<21||ecpWild(X,Z)||!free(X,Z,3)||r()<.52||stood.some(q=>dist(q,[X,Z])<8.5)||VILLAGE(X,Z)||c.world.blocked(X,Z,2,1.2))continue;stood.push([X,Z]);const u=r(),k=u<.30?'casuarina':u<.55?'coconut':u<.78?'seaalmond':u<.9?'tembusu':'raintree';c.kit.veg.add(k,X,Z,{h:k==='casuarina'?12+r()*9:k==='coconut'?9+r()*6:k==='raintree'?10+r()*3:7+r()*5})}
  // Tracks: asphalt with a broken white centre line, and the footpath as the ground already has it.
  for(const w of TRACK){S.stripe(w.p,.1,0xdcdcd4,{dash:1.6,gap:2.6});for(const e of[-1.62,1.62])S.stripe(w.p,.08,0xd0cfc6,{off:e})}
  let hd=0;for(const p of M.points){
    const path=M.ways.flatMap(w=>w.p.slice(1).map((q,i)=>[w.p[i],q] as [Pt,Pt])).sort((a,b)=>segDist(p.x,p.z,...a)-segDist(p.x,p.z,...b))[0],h=path?Math.atan2(path[1][0]-path[0][0],-(path[1][1]-path[0][1])):0;hd++;
    const jet=p.x>9480&&p.x<9640&&p.z>-2560;if(jet)continue;
    if(p.k==='shelter')S.hut(p.x,p.z,h+Math.PI/2,{w:4.8,d:3.9,roof:hd%3?0x7e4b36:0x6f5a4a});else if(p.k==='bbq')S.pit(p.x,p.z,h+(hd&1?Math.PI:0));
    else if(p.k==='waste_basket')S.bin(p.x,p.z);else if(p.k==='information')S.board(p.x,p.z,h+Math.PI/2,p.n??'East Coast Park',{w:1.7})}
  // Lamps and benches along the footpath nearest the sea.
  const main=TRACK.filter(w=>/East Coast Park/.test(w.n??''));let k=0;for(const w of main)for(const q of along(offsetLine(w.p,2.7),34,9)){if(!free(q.x,q.z,2.1))continue;S.lamp(q.x,q.z,q.h-Math.PI/2,{H:5.6,arm:.9,glow:8});if(k++%2===0){const a=q.h+Math.PI/2;const b:Pt=[q.x+Math.sin(q.h)*5+Math.sin(a)*.6,q.z-Math.cos(q.h)*5-Math.cos(a)*.6];if(free(b[0],b[1],1.9))S.bench(b[0],b[1],a,{back:true})}}
  S.done()}
export function jetty(c:Ctx){const S=new Shore(c,9535,-2410,41,900),A:Pt=[9468.9,-2587.4],B:Pt=[9597.1,-2243.9],L=dist(A,B),g0=Math.max(1.4,c.ground(A[0],A[1])),TOP=3.5,ux=(B[0]-A[0])/L,uz=(B[1]-A[1])/L,Y=(x:number,z:number)=>lin(g0+.06,TOP,Math.min(1,Math.max(0,((x-A[0])*ux+(z-A[1])*uz)/34))),at=(t:number):Pt=>[A[0]+ux*t,A[1]+uz*t],line:Pt[]=[0,9,18,26,34,L/2,L].map(at),h=Math.atan2(ux,-uz);
  const H0:Pt=[9569.5,-2230.4],H1:Pt=[9626.5,-2251.8];S.deck(line,9.5,Y,{mat:'concrete',color:0x7b5d52,thick:.45,beam:.75,piles:7.5,pile:.32,pileColor:0x8a857a,foot:()=>-3});S.deck([H0,H1],9.7,TOP+.012,{mat:'concrete',color:0x9a8468,thick:.45,beam:.75,piles:6,pile:.32,pileColor:0x8a857a,foot:()=>-3});
  // Where the two arms meet, the rail cuts both inner corners: floor out to it.
  const corner:Pt[]=[[9589.8,-2250.5],[9583.9,-2240.35],[9608.1,-2249.76],[9598.3,-2253.62]];S.a.prism(corner.map(S.L),TOP-.4,TOP+.004,'concrete',0x9a8468);c.world.addSurface(corner,TOP);
  // The raised kerbs follow the straight rails and stop where the head opens out.
  const ring:Pt[]=[[9464.4,-2585.9],[9589.7,-2250],[9584.3,-2240.7],[9567.8,-2234.8],[9571.1,-2226],[9628.3,-2247.3],[9624.8,-2256.4],[9607.6,-2249.8],[9598.7,-2253.3],[9473.4,-2588.9]];
  const project=([x,z]:Pt)=>(x-A[0])*ux+(z-A[1])*uz;
  const junction=Math.min(project(ring[1]),project(ring[8]));
  const stem=[...line.slice(0,-1),at(junction)];
  S.deck(stem,3.3,(x,z)=>Y(x,z)+.03,{mat:'concrete',color:0x82817e,thick:.02,walk:false});
  for(const e of[-4.62,4.62])S.deck(offsetLine(stem,e),.3,(x,z)=>Y(x,z)+.2,{mat:'concrete',color:0xaaa496,thick:.3,walk:false});
  S.rail(ring,Y,{color:0x9da3a3,gap:.13,bar:.022,post:2.1,h:1.1,top:.06});

  // Keep the surveyed distance along the pier. Centre the shelters in
  // the two seating strips, clear of both the rail and the walking lane.
  const across=(t:number,u:number):Pt=>[A[0]+t*ux-u*uz,A[1]+t*uz+u*ux];
  const shelters=M.points.filter(p=>p.k==='shelter'&&p.x>9500&&p.z>-2450).map(({x,z})=>({
    t:project([x,z]),side:Math.sign((z-A[1])*ux-(x-A[0])*uz)
  }));
  for(let t=16;t<junction;t+=29){
    const near=shelters.find(q=>q.side<0&&Math.abs(q.t-t)<3);
    const p=across(near?near.t+Math.sign(t-near.t||1)*3.3:t,-4.25);
    S.lamp(...p,h+Math.PI/2,{y:Y(...p),H:8,arm:1.5,glow:12})
  }
  const seat=(t:number,u:number)=>{
    const p=across(t,u);
    S.bench(...p,h-Math.sign(u)*Math.PI/2,{y:Y(...p),stone:true})
  };
  for(let t=26,i=0;t<junction-1;t+=12.5,i++){
    const side=i&1?1:-1;
    if(!shelters.some(q=>q.side===side&&Math.abs(t-q.t)<4))seat(t,3.9*side)
  }
  for(const {t,side} of shelters){
    const center=3.1*side;
    const point=(u:number,y:number,v:number)=>{
      const [x,z]=across(t+v,center+u);
      return S.P(x,TOP+y,z)
    };
    const roof=(u:number,v:number)=>point(u,2.5+.25*Math.abs(u)/1.35,v);
    seat(t,center);
    for(const s of[-1,1]){
      const edge=1.35*s,u=.7*s;
      S.a.quad(roof(edge,-2.4),roof(edge,2.4),roof(0,2.4),roof(0,-2.4),'fabric',0xd9dad4);
      for(const v of[-1.7,1.7]){
        const foot=point(u,0,v),cap=roof(u,v);
        S.a.bar(foot,cap,.05,'metal',0xb9bdbd,6);
        S.a.beam(roof(0,v),roof(edge,v),.09,.09,'metal',0xaab0b0);
        c.world.addPost(foot[0]+S.x,foot[2]+S.z,.09,TOP,cap[1])
      }
    }
    S.a.beam(point(0,2.47,-2.4),point(0,2.47,2.4),.12,.1,'metal',0xaab0b0)
  }
  for(const[p,a]of[[H0,0],[H1,0],[[9598,-2241],0]] as [Pt,number][]){void a;S.lamp(p[0]+(p===H0?1.6:p===H1?-1.6:0),p[1]+(p===H0?.6:p===H1?-.6:0),h,{y:TOP,H:8,arm:1.5,glow:13})}
  // Barnacled waterline on the shore rocks each side of the ramp.
  for(const s of[-1,1]){const l:Pt[]=[at(1),at(24)].map(p=>[p[0]-uz*5.4*s,p[1]+ux*5.4*s]);S.riprap(s>0?l:l.slice().reverse(),3.2,1.5,-.3,1.2,0x857f73)}
  S.done()
}
/** East Coast Lagoon Food Village: low tiled roofs over open sides, stalls back to back, round tables under them and under white sails between. */
export function village(c:Ctx){const S=new Shore(c,8800,-2420,51,420),r=c.rand(13),y=c.ground(8800,-2420),big=outline(M,'r14084327');
  // Keep the two roof rings simple. A deeper inset closes the narrow bays
  // of the hall (3.2 m across) and pinches off the west wing at its elbows.
  const pav=(p:Pt[],e:number,rise:number,col:number,rim:number,hip:number)=>{
    const q=p.map(S.L),o=inset(q,-rim),top=inset(q,hip);
    S.a.wall(o,y+e,y+e+rise,'tile',col,undefined,{top});S.a.cap(top,y+e+rise,'tile',col);
    S.a.wall(o,y+e-.28,y+e+.02,'timber',0x5a3f2c);S.n.prism(inset(q,.05-rim),y+e-.04,y+e,'timber',0x8a6a4d);
    for(const w of along([...p,p[0]],5.2,1.5)){
      const base=S.g(w.x,w.z)-.04,[x,,z]=S.P(w.x,base,w.z);
      S.a.box(.2,y+e-base,.2,'plastic',0xbfc2be,{x,y:base,z,ry:-w.h});c.world.addPost(w.x,w.z,.22,base-1,y+e)
    }
  };
  pav(big,4.6,1.9,0x8a4f39,1.1,1.4);
  for(const id of STALLS.slice(1)){
    const o=outline(M,id);
    if(id==='w1055571760')pav(o,5.4,.7,0x7d5a47,.4,.4);
    else if(o.length===4)pav(o,3.6,1.3,0x7d5a47,1.1,Math.min(1.69,dist(o[0],o[1])*.42,dist(o[1],o[2])*.42))
  }
  // Stalls: a lit counter, a menu band and a steel hood, along the inner line of each roof.
  const names=['Satay','BBQ Seafood','Laksa','Sugar Cane Juice','Carrot Cake','Fried Oyster','Wonton Noodles','Sambal Stingray','Satay Bee Hoon','Rojak','Chicken Wings','Ice Kachang'];let n=0;
  const row=(a:Pt,b:Pt)=>{const l=dist(a,b),k=Math.floor(l/3.1),h=Math.atan2(b[0]-a[0],-(b[1]-a[1]));for(let i=0;i<k;i++){const t=(i+.5)/k,x=lin(a[0],b[0],t),z=lin(a[1],b[1],t);for(const s of[-1,1]){const f=h+s*Math.PI/2,ex=Math.sin(f),ez=-Math.cos(f),B=(o:number,yy:number,w:number,H:number,d:number,m:any,col:number)=>{const sink=yy===0?Math.max(0,y-S.g(x+ex*o,z+ez*o)+.08):0,p=S.P(x+ex*o,y+yy-sink,z+ez*o);S.n.box(w,H+sink,d,m,col,{x:p[0],y:p[1],z:p[2],ry:-f})};B(1.5,0,2.9,.95,.7,'steel',0xb9bdbd);B(1.5,.95,2.95,.05,.8,'steel',0xc9cccc);B(1.35,2.25,2.95,.62,.12,'emissive',[0xf2e6c4,0xf4d9a0,0xe9efe6,0xf0c9a8][n%4]);B(.2,0,3.05,2.9,.12,'tile',0xd9d5c9);B(.83,2.13,2.4,.13,1.16,'steel',0x9ca2a3);
        c.kit.signs.text(names[n++%names.length],{x:x+ex*1.43,y:y+2.56,z:z+ez*1.43,h:f,size:.26,maxW:2.5,color:0x7a1f16,font:'bold',glow:.4})}}
      const e=(o:number):Pt=>[Math.cos(h)*o,Math.sin(h)*o],p=[[a,-1.9],[b,-1.9],[b,1.9],[a,1.9]].map(([q,o])=>[(q as Pt)[0]+e(o as number)[0],(q as Pt)[1]+e(o as number)[1]] as Pt);c.world.addPoly(p,y-1,y+3,false)};
  const spots:[Pt,Pt][]=[[[8800.5,-2424],[8820,-2400.5]],[[8783,-2428],[8793,-2416]]];
  // The small roofs are stall blocks: counters both sides along their length.
  for(const id of STALLS.slice(1)){const o=outline(M,id);if(o.length!==4)continue;const l0=dist(o[0],o[1]),l1=dist(o[1],o[2]);if(Math.max(l0,l1)<8)continue;const[a,b,p,q]=l0<l1?[o[0],o[1],o[2],o[3]]:[o[1],o[2],o[3],o[0]],m0:Pt=[(a[0]+b[0])/2,(a[1]+b[1])/2],m1:Pt=[(p[0]+q[0])/2,(p[1]+q[1])/2];spots.push([[lin(m0[0],m1[0],.08),lin(m0[1],m1[1],.08)],[lin(m0[0],m1[0],.92),lin(m0[1],m1[1],.92)]])}
  // And two more lines of counters facing the car park.
  spots.push([[8768,-2407],[8780,-2398]]);for(const[a,b]of spots)row(a,b);
  const table=(x:number,z:number,col:number)=>{
    const [u,y,v]=S.P(x,S.g(x,z),z);
    S.n.cyl(.62,.62,.05,'plastic',col,{x:u,y:y+.7,z:v},14);
    S.n.cyl(.07,.07,.72,'metal',0x6a6f70,{x:u,y:y-.02,z:v},6);
    for(let i=0;i<5;i++){
      const a=i*2*Math.PI/5+x,dx=Math.cos(a),dz=Math.sin(a);
      S.n.cyl(.17,.17,.045,'plastic',0xb5452f,{x:u+dx,y:y+.42,z:v+dz},9);
      S.n.bar([u+dx,S.g(x+dx,z+dz)-.02,v+dz],[u+dx,y+.42,v+dz],.03,'metal',0x6a6f70,5)
    }
    c.world.addPost(x,z,1.05,y-1,y+.8)
  };
  const b0=[8776,-2436,8836,-2380];for(let x=b0[0];x<b0[2];x+=3.9)for(let z=b0[1];z<b0[3];z+=3.9){if(!inPoly(x,z,big)||spots.some(([a,b])=>segDist(x,z,a,b)<3.6)||r()<.12)continue;table(x,z,0xd9d6cc)}
  for(const[x,z]of[[8792,-2446],[8786,-2441],[8840,-2398],[8843,-2391],[8812,-2440],[8768,-2452],[8774,-2446],[8764,-2446],[8838,-2384],[8830,-2379]] as Pt[]){const y=S.g(x,z),p=S.P(x,y,z);S.a.bar([p[0],y-.02,p[2]],[p[0],y+3.6,p[2]],.06,'metal',0xcfd2d0,7);S.a.cyl(2.7,.15,.75,'fabric',0xebe6d8,{x:p[0],y:y+2.75,z:p[2]},4,true);table(x+1.6,z+.4,0xd9d6cc);table(x-1.4,z-.8,0xd9d6cc)}
  for(let i=0;i<5;i++)c.kit.props.pool(8790+i*9,-2425+i*8,9,0xffe6bd,.9);S.done()}
void shape;void centroid;
