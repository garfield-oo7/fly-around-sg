import * as T from 'three';
import {mat} from '../../core/materials';
import {MAP,Shore,shape,way,type Ctx,type Pt,type V3} from './bits';import {curtain,inset,lin,panel} from './shapes';import {along,box,clamp,dist,inPoly,offsetLine,segDist,smooth} from '../../core/geo';import {BOARDWALK,DECK_E,DECK_W} from './hints';import {Model,outline as mark} from '../../landmarks/util';
// VivoCity's waterfront, its roof park, the Sentosa Boardwalk and the monorail that runs over all of them to the beaches.
const M=MAP.harbour,all=[...MAP.harbour.lines,...MAP.sentosa.lines];
const line=(id:string)=>all.find(l=>l.id===id)!.p;
// Project the stop marker onto the guideways. Resorts World and Imbiah have a
// platform between the two tracks. At Beach one track serves both platforms.
function trackAt(x:number,z:number,l:Pt[]){
  let d=Infinity,a=l[0],b=l[1];
  for(let i=1;i<l.length;i++){
    const q=segDist(x,z,l[i-1],l[i]);
    if(q<d){d=q;a=l[i-1];b=l[i]}
  }
  const dx=b[0]-a[0],dz=b[1]-a[1],t=clamp(((x-a[0])*dx+(z-a[1])*dz)/(dx*dx+dz*dz||1),0,1);
  return {x:a[0]+dx*t,z:a[1]+dz*t,h:Math.atan2(dx,-dz)}
}
function expressStops(height:(x:number,z:number)=>number){
  return MAP.sentosa.points.filter(p=>p.k==='station'&&['Resorts World','Imbiah','Beach'].includes(p.n??'')).map(p=>{
    const single=p.n==='Beach';
    const a=trackAt(p.x,p.z,line(single?'w104213153':'w176273834'));
    const b=single?a:trackAt(p.x,p.z,line('w689892391'));
    const dx=b.x-a.x,dz=b.z-a.z,x=(a.x+b.x)/2,z=(a.z+b.z)/2;
    return {name:p.n!,x,z,h:single?a.h:Math.atan2(dz,dx),halfGap:Math.hypot(dx,dz)/2,y:Math.max(height(a.x,a.z),height(b.x,b.z))}
  })
}
function platform(S:Shore,stop:ReturnType<typeof expressStops>[number]){
  const {x,z,h,halfGap}=stop,y=stop.y+.35,c=S.c,cs=Math.cos(h),sn=Math.sin(h);
  const at=(u:number,v:number):Pt=>[x+cs*u+sn*v,z+sn*u-cs*v];
  const q=(u:number,v:number,dy:number):V3=>S.P(x+cs*u+sn*v,y+dy,z+sn*u-cs*v);
  const halfRoof=halfGap?halfGap+2.7:7,arch=(u:number)=>4.9-1.25*(u/halfRoof)**2;
  const slab=(u:number,w:number)=>{
    S.a.beam(q(u,-17,-.2),q(u,17,-.2),w,.4,'concrete',0xb9b5aa);
    c.world.addSurface([at(u-w/2,-17),at(u+w/2,-17),at(u+w/2,17),at(u-w/2,17)],y);
    // Descend on the uphill side, so the stairs meet the slope in a single
    // flight. Use one strip for walking and put treads on it only up close.
    const end=c.ground(...at(u,30))>c.ground(...at(u,-30))?1:-1;
    const top=at(u,end*17),foot=at(u,end*30),bottom=c.ground(...foot)+.03;
    const rise=y-bottom,n=Math.ceil(rise/.17),run=13/n;
    const level=(a:number,b:number)=>lin(y,bottom,clamp(((a-top[0])*sn-(b-top[1])*cs)*end/13,0,1));
    S.deck([top,foot],2.2,level,{mat:'concrete',color:0xb2aea6,thick:.25});
    for(let i=0;i<n;i++){
      const p=q(u,end*(17+run*(i+.5)),-rise*(i+1)/n);
      S.n.box(2.2,rise/n+.01,run,'concrete',0xc7c5bc,{x:p[0],y:p[1],z:p[2],ry:-h});
      // A dark nosing separates risers seen from below.
      const lip=(side:number,dy:number)=>q(u+side*end*1.1,end*(17+run*(i+1)+.008),-rise*i/n+dy);
      S.n.quad(lip(-1,0),lip(1,0),lip(1,-.035),lip(-1,-.035),'concrete',0x585c5b)
    }
    const guard={color:0xc6cac8,h:1.2};
    for(const e of[-1,1]){
      S.rail([at(u+e*1.05,end*30),at(u+e*1.05,end*17)],level,guard);
      S.rail([at(u+e*1.05,end*17),at(u+e*w/2,end*17)],y,guard)
    }
    S.rail([at(u-w/2,-end*17),at(u+w/2,-end*17)],y,guard);
    for(const face of [-1,1]){
      const [a,b]=at(u,end*(face*.1-17));
      c.kit.signs.text(stop.name,{x:a,y:y+.66,z:b,h:end*face>0?h:h+Math.PI,size:.44,maxW:w-.5,color:0xffffff,font:'bold',glow:.45,back:{color:0x174858,pad:.16,depth:.06}})
    }
  };
  // Leave room for the 2.76 m car body and small bends in the tracks.
  const edge=halfGap-1.85;
  if(halfGap)slab(0,edge*2);
  for(const side of[-1,1]){
    if(!halfGap){
      slab(side*4.1,4.4);
      const outside=[at(side*6.2,-17),at(side*6.2,17)];
      S.rail(outside,y,{color:0xc6cac8,h:1.2});
    }
    const post=side*(halfGap?edge-.9:5.2),cap=post*.94;
    for(let v=-15;v<=15;v+=7.5){
      const p=at(post,v),base=c.ground(...p)-1;
      S.a.bar(q(post,v,base-y),q(post,v,-.3),.38,'concrete',0xaeaaa0,9);
      S.a.bar(q(post,v,0),q(cap,v,arch(cap)-.015),.11,'plastic',0xd9dcda,7);
      c.world.addPost(...p,.4,base,y-.4);
      c.world.addPost(...p,.15,y,y+arch(cap))
    }
    const lamp=arch(cap)-.16;
    S.a.beam(q(cap,-16,lamp),q(cap,16,lamp),.16,.15,'plastic',0x8a8a82);
    S.n.beam(q(cap,-16,lamp-.09),q(cap,16,lamp-.09),.13,.04,'emissive',0xc9b487);
    c.kit.props.pool(...at(post,0),10,0xffe9c8,.6)
  }
  const roof=(u:number,v:number,dy:number)=>{const o=(2*u-1)*halfRoof;return q(o,(v-.5)*37,arch(o)+dy)};
  S.a.surf(12,1,(u,v)=>roof(u,v,0),panel,0xe6e8e4,{uv:(u,v)=>[u*halfRoof*2,v*37],pane:[3,3,.2,0]});
  S.n.surf(12,1,(u,v)=>roof(u,v,-.05),'plaster',0xc4c6c1,{flip:true})
}
// The two tunnel ways link the causeway to Resorts World. The terrain has
// no cut here, so enclose the tracks at the height of the adjoining beams.
function resortTunnel(S:Shore,grade:(x:number,z:number)=>number){
  const inbound=line('w116818165'),outbound=[...line('w116818167')].reverse();
  const east=inbound[0],west=inbound[inbound.length-1],span=east[0]-west[0];
  const y0=grade(...east),y1=grade(...west);
  // The centre of the ridge comes within 10 cm of a straight span.
  // Arch both tracks together, leaving headroom beneath the crossbeams.
  const rise=(t:number)=>2.8*Math.sin(Math.PI*t);
  const level=(x:number)=>{
    const t=clamp((east[0]-x)/span,0,1);
    return lin(y0,y1,t)+rise(t)
  };
  // Pair points the same fraction of the way along each track, including
  // both ends. The outer track is longer on the bend.
  const n=24;
  function track(points:Pt[]){
    const length=points.slice(1).reduce((d,p,i)=>d+dist(points[i],p),0);
    const samples=along(points,length/n).slice(0,n).map(q=>[q.x,q.z] as Pt);
    samples.push(points[points.length-1]);
    const a=points[0],b=points[points.length-1],ya=grade(...a),yb=grade(...b);
    const height=(x:number)=>{
      const t=(a[0]-x)/(a[0]-b[0]);
      return lin(ya,yb,t)+rise(t)
    };
    S.deck(samples,.8,height,{mat:'concrete',color:0xb3b0a6,thick:1.5,walk:false});
    return samples
  }
  const left=track(inbound),right=track(outbound);
  const middle=left.map(([x,z],i):Pt=>[(x+right[i][0])/2,(z+right[i][1])/2]);
  const roof=S.deck(middle,10.6,x=>level(x)+4.8,{mat:'concrete',color:0xd4d0c8,thick:.55});
  S.deck(middle,10.2,x=>level(x)-1.4,{mat:'concrete',color:0x9c9b95,thick:.72,walk:false});
  for(const side of[-1,1]){
    const wall=offsetLine(middle,4.7*side);
    S.deck(wall,.6,x=>level(x)+4.45,{mat:'concrete',color:0xaaa99f,thick:5.98,walk:false});
    for(let i=0;i<=n;i++){
      const [x,z]=wall[i],base=roof[i]-6.25;
      S.a.bar(S.P(x,base,z),S.P(x,roof[i]-.52,z),.46,'concrete',0xe0ddd6,8);
      if(i===0)continue;
      S.c.world.addRail([wall[i-1],wall[i]],base-.25,Math.max(roof[i-1],roof[i])-.55);
      const lamp=(j:number)=>S.P(wall[j][0],roof[j]-.76,wall[j][1]);
      S.n.beam(lamp(i-1),lamp(i),.94,.08,'emissive',0x69583d)
    }
  }
  // Carry the covered span across the ridge without blocking the path below.
  const leftPier=offsetLine(middle,-3.7),rightPier=offsetLine(middle,3.7);
  for(let i=0;i<=n;i+=4){
    const h=roof[i]-6.85;
    const post=([x,z]:Pt)=>{
      const base=S.g(x,z)-1;
      S.a.bar(S.P(x,base,z),S.P(x,h,z),.68,'concrete',0xb3b0a6,10);
      S.c.world.addPost(x,z,.68,base,h);
      return S.P(x,h-.25,z)
    };
    S.a.beam(post(leftPier[i]),post(rightPier[i]),1.6,.65,'concrete',0xaaa99f)
  }
  return {inbound,level}
}
export function monorail(c:Ctx){const S=new Shore(c,-3900,2950,151,2500),memo=new Map<string,number>();
  // Beam height depends on the place alone, so two tracks and two ways that meet agree.
  // The road deck over the strait is at 5.2 m. Allow five metres of headroom
  // under the 1.5 m guideway, including where the tracks cross a traffic lane.
  const causeway=5.2+5+1.5;
  const raw=(x:number,z:number)=>Math.max(1.6,c.ground(x,z));
  const grade=(x:number,z:number)=>{
    let sum=0;
    for(let a=0;a<12;a++)for(const r of[12,30,48])sum+=raw(x+Math.cos(a*Math.PI/6)*r,z+Math.sin(a*Math.PI/6)*r);
    const lift=3.4*(1-smooth(60,230,Math.hypot(x+3740,z-2201)));
    return Math.max(causeway,Math.max(sum/36+6.6,raw(x,z)+5.2)+lift)
  };
  const stops=expressStops(grade);
  const Y=(x:number,z:number)=>{
    const k=Math.round(x/2)+','+Math.round(z/2);
    let v=memo.get(k);
    if(v===undefined){
      v=grade(x,z);
      // Hold both tracks level over the 34 m platform, plus a full 9 m beam
      // beyond either end, before blending back into the hillside grade.
      for(const stop of stops){
        const d=Math.hypot(x-stop.x,z-stop.z);
        if(d<65)v=lin(stop.y,v,smooth(27,65,d))
      }
      memo.set(k,v)
    }
    return v
  };
  const runs=['w116818211','w689988562','w689988560','w689008597','w104212400','w176274127','w885854022','w885854023','w885854024','w176273834','w689892391','w689892390','w116818074','w104213153'].map(line);
  for(const l of runs){const d=along(l,9).map(q=>[q.x,q.z] as Pt);d.push(l[l.length-1]);const y=d.map(p=>Y(...p));for(let i=1;i<d.length;i++)S.a.beam(S.P(d[i-1][0],y[i-1]-.75,d[i-1][1]),S.P(d[i][0],y[i]-.75,d[i][1]),.8,1.5,'concrete',0xb3b0a6);
    for(const o of[-.47,.47]){const e=offsetLine(d,o);for(let i=1;i<e.length;i++)S.n.beam(S.P(e[i-1][0],y[i-1]-.62,e[i-1][1]),S.P(e[i][0],y[i]-.62,e[i][1]),.06,.14,'metal',0x4e5355)}
    // Place the piers at actual beam joints so there is no second, slightly
    // different height sample on a slope.
    for(let i=1;i<d.length-1;i+=3){
      const [x,z]=d[i],h=y[i]-1.5,g=S.shore(x,z)<0?-3:c.ground(x,z);
      if(h-g<1.2)continue;
      const e=S.P(x,0,z);
      S.a.bar([e[0],g-1,e[2]],[e[0],h-.5,e[2]],.62,'concrete',0xaeaaa0,10,.55);
      S.a.cyl(.6,1,.55,'concrete',0xaeaaa0,{x:e[0],y:h-.55,z:e[2]},10);
      c.world.addPost(x,z,.72,g-1,h)
    }
  }
  const tunnel=resortTunnel(S,Y);
  for(const stop of stops)platform(S,stop);
  S.done();
  // One train, two cars, to and fro between the mall and the island with a stop at each end.
  // Reverse inside the covered section, clear of the next station.
  const approach=line('w116818211'),tk=[...approach,...tunnel.inbound.slice(1)],D=[0];
  for(let i=1;i<tk.length;i++)D.push(D[i-1]+dist(tk[i-1],tk[i]));
  const total=lin(D[approach.length-1],D[D.length-1],.65),at=(d:number):V3=>{
    let i=1;
    while(i<D.length-1&&D[i]<d)i++;
    const t=clamp((d-D[i-1])/(D[i]-D[i-1]||1),0,1),x=lin(tk[i-1][0],tk[i][0],t),z=lin(tk[i-1][1],tk[i][1],t);
    return [x,i<approach.length?Y(x,z):tunnel.level(x),z]
  };
  const tmp=new T.Group(),m=new Model(tmp,'train');const BODY=0xd9dcdc;m.box(2.7,2.5,12.2,'plastic',BODY,{y:.35});m.box(2.74,1.05,11.2,curtain,0x27343a,{y:1.45,pane:[1.35,1.05,.8,2]});m.box(2.5,.25,11.9,'plastic',0xb9bebf,{y:2.85});m.box(2.76,.3,12.22,'plastic',0xc2502e,{y:.75});for(const s of[-1,1]){m.box(.5,1.25,11.2,'plastic',0x3e4446,{x:s*.95,y:-.85});m.box(2.1,1.1,.1,curtain,0x1d272c,{y:1.35,z:s*6.1,pane:[3,1.1,.5,1]});m.box(.3,.16,.08,'emissive',s<0?0xfff0d0:0xff3a22,{x:-.85,y:.6,z:s*6.12});m.box(.3,.16,.08,'emissive',s<0?0xfff0d0:0xff3a22,{x:.85,y:.6,z:s*6.12})}m.flush();
  const cars=[0,1].map(()=>{const g=tmp.clone(true);c.root.add(g);return g});const run=total/13,stop=22,put=(t:number)=>{const q=(t%(2*(run+stop))+2*(run+stop))%(2*(run+stop)),back=q>run+stop,u=clamp((back?q-run-stop:q)/run,0,1),e=u*u*(3-2*u),d=lin(16,total-16,back?1-e:e);cars.forEach((g,i)=>{const o=d+(i?-6.4:6.4),a=at(o-3),b=at(o+3),x=(a[0]+b[0])/2,z=(a[2]+b[2])/2;g.position.set(x,(a[1]+b[1])/2+.02,z);g.rotation.set(Math.atan2(b[1]-a[1],6),-Math.atan2(b[0]-a[0],-(b[2]-a[2])),0,'YXZ');g.updateMatrixWorld()})};put(0);c.onUpdate((_d,t)=>put(t));
  // SkyHelix: a slim mast with a ring of seats round it.
  {const p=MAP.sentosa.points.find(q=>/SkyHelix/.test(q.n??''))!,g=c.ground(p.x,p.z),G=new T.Group();G.position.set(p.x,g,p.z);const k=new Model(G,'helix');k.cyl(.75,.62,35,'plastic',0xe4e5e2,{},16);k.tube(Array.from({length:90},(_,i)=>[Math.cos(i*.42)*1.35,1+i*.38,Math.sin(i*.42)*1.35] as V3),.1,'plastic',0xc23b2b,5,180);for(let i=0;i<30;i++){const a=(i*3)*.42;k.bar([Math.cos(a)*.6,1+i*3*.38,Math.sin(a)*.6],[Math.cos(a)*1.35,1+i*3*.38,Math.sin(a)*1.35],.04,'plastic',0xe4e5e2,4)}k.cyl(3.1,3.1,.22,'plastic',0xd9dcda,{y:22},24);k.cyl(3.0,3.0,.9,curtain,0x506a73,{y:22.2,pane:[1.1,.9,.6,3]},24,true);k.cyl(2.2,2.2,.35,'plastic',0xc23b2b,{y:21.7},24);k.box(1.2,1.6,1.2,'plastic',0x565c5e,{y:35});k.flush();c.root.add(G);c.world.addPost(p.x,p.z,1.5,g-1,g+36)}
  void mat}
export function boardwalk(c:Ctx){const S=new Shore(c,-3630,2660,161,900),w:Pt[]=[[-3616,2434],[-3616,2590],[-3618,2650],[-3620,2700],[-3626,2752],[-3627,2800],[-3630,2880]],Y=(x:number,z:number)=>c.ground(x,z);
  // The floor is ground paint over the water, with a slab edge and piles below it. Rails lean in along both sides, grey masts along the sea.
  const ring=BOARDWALK,y0=Y(-3620,2640);c.world.addSurface(ring,Y);S.a.prism(ring.map(S.L),y0-.7,y0-.05,'concrete',0x77716a);
  for(const e of[DECK_W,DECK_E]){const l=offsetLine(e,e===DECK_W?-.35:-.35);S.rail(l,Y,{color:0x4a4e50,level:true,gap:.13,bar:.016,post:2,h:1.12,top:.05});for(let i=1;i<l.length;i++)S.a.bar(S.P(l[i-1][0],y0+1.16,l[i-1][1]),S.P(l[i][0],y0+1.16,l[i][1]),.055,'plastic',0x3a3d3f,8);for(const q of along(e,9,3)){const b=S.P(q.x-Math.cos(q.h)*1.6,0,q.z-Math.sin(q.h)*1.6);S.a.bar([b[0],-3,b[2]],[b[0],y0-.6,b[2]],.42,'concrete',0x86817a,9)}}
  for(const q of along(offsetLine(DECK_W,-1.3),15,6)){const f=(o:number,t:number,v=0):V3=>S.P(q.x-Math.cos(q.h)*o+Math.sin(q.h)*v,y0+t,q.z-Math.sin(q.h)*o-Math.cos(q.h)*v);S.a.bar(f(-.1,0),f(1.1,6.4),.09,'plastic',0x8f9698,8,.06);const e=f(1.35,6.4);S.a.cyl(.62,.5,.09,'plastic',0x9aa1a3,{x:e[0],y:e[1],z:e[2]},16);S.a.cyl(.42,.42,.03,'emissive',0xffe2b8,{x:e[0],y:e[1]-.035,z:e[2]},16);c.world.addPost(q.x,q.z,.12,y0-1,y0+6);c.kit.props.pool(q.x-Math.cos(q.h)*1.4,q.z-Math.sin(q.h)*1.4,9,0xffdcae,1)}
  // A light folded roof on leaning posts over the inner half, with beds of palms and frangipani between its lengths.
  const T0=along(w,1);let k=0;for(let i=14;i<T0.length-14;i++){const seg=Math.floor(i/52),u=i%52;if(seg%4===3){if(u%9===4){const q=T0[i],p:Pt=[q.x-Math.cos(q.h)*1.9*-1,q.z-Math.sin(q.h)*1.9*-1];void p;const b:Pt=[q.x-Math.cos(q.h)*2.1,q.z-Math.sin(q.h)*2.1],y=Y(...b),e=S.P(b[0],y,b[1]);S.a.box(1.5,.5,3.6,'concrete',0xb5afa2,{x:e[0],y,z:e[2],ry:-q.h});c.kit.veg.add(k++%2?'frangipani':'fanpalm',b[0],b[1],{y:y+.4,h:3.2+S.r(),solid:false});for(const o of[-1.1,1.1])c.kit.veg.add('shrub',b[0]+Math.sin(q.h)*o,b[1]-Math.cos(q.h)*o,{y:y+.4,h:.7,solid:false});c.world.addPost(b[0],b[1],1,y-1,y+.6)}continue}
    if(u%8===4&&u<48){const q=T0[i],f=(o:number,t:number,v:number):V3=>{const x=q.x+Math.cos(q.h)*o+Math.sin(q.h)*v,z=q.z+Math.sin(q.h)*o-Math.cos(q.h)*v;return S.P(x,Y(q.x,q.z)+t,z)},W=2.7;S.a.bar(f(-2.7,0,0),f(-1.9,3.1,0),.09,'plastic',0x2f3335,7);S.n.bar(f(-1.9,3.1,0),f(1.5,3.35,0),.06,'plastic',0x2f3335,6);S.n.bar(f(-2.3,1.6,0),f(.2,3.2,0),.045,'plastic',0x2f3335,5);S.a.quad(f(-.9,2.95,-4.05),f(-.9,2.95,4.05),f(-3.4,3.35,4.05),f(-3.4,3.35,-4.05),'fabric',0xe5e5df);S.n.quad(f(-3.4,3.3,-4.05),f(-3.4,3.3,4.05),f(-.9,2.9,4.05),f(-.9,2.9,-4.05),'timber',0xc98a35);S.n.quad(f(-.9,2.9,-4.05),f(-.9,2.9,4.05),f(1.7,3.55,4.05),f(1.7,3.55,-4.05),'timber',0xc98a35);S.a.quad(f(1.7,3.6,-4.05),f(1.7,3.6,4.05),f(-.9,2.95,4.05),f(-.9,2.95,-4.05),'fabric',0xe5e5df);void W;const e=f(-2.7,0,0);c.world.addPost(e[0]+S.x,e[2]+S.z,.12,1,6);if(u%16===4){const n=f(-1.2,2.85,0);S.n.box(.12,.06,1.4,'emissive',0xffe7c2,{x:n[0],y:n[1],z:n[2],ry:-q.h});c.kit.props.pool(q.x,q.z,8,0xffe2b4,.8)}}
    if(u===24||u===40){const q=T0[i],p:Pt=[q.x+Math.cos(q.h)*2.2,q.z+Math.sin(q.h)*2.2];S.bench(p[0],p[1],q.h+Math.PI/2,{y:Y(...p)})}}
  S.done()}
export function promenade(c:Ctx){const S=new Shore(c,-3780,2400,171,700),ring=mark('w46671408').p,edge=along([[-3921,2425.6],[-3612,2426]],6).map(q=>[q.x,q.z] as Pt),G=(x:number,z:number)=>c.ground(x,z);
  {const e2=offsetLine(edge,-.25);S.rail(e2,G,{color:0xb9bfbe,level:true,gap:.17,bar:.022,post:1.9,top:.06});for(let i=1;i<e2.length;i++)S.a.beam(S.P(e2[i-1][0],G(...e2[i-1])+1.13,e2[i-1][1]),S.P(e2[i][0],G(...e2[i])+1.13,e2[i][1]),.15,.05,'timber',0x8b6c4e);
    const deck=offsetLine(edge,-4),clear=(p:Pt)=>!inPoly(p[0],p[1],inset(ring,-2.2))&&!c.world.blocked(p[0],p[1],G(...p),.5);S.deck(deck,5.6,(x,z)=>G(x,z)+.09,{color:0x8c6e50,thick:.1});S.boards(deck,5.5,.6,.2,(x,z)=>G(x,z)+.09,0x70543b);
    along(offsetLine(edge,-8.6),8.5,4).forEach((q,i)=>{const p:Pt=[q.x,q.z];if(!clear(p))return;const y=G(...p),e=S.P(p[0],y,p[1]);if(i%4===3){S.lamp(p[0],p[1],q.h+Math.PI/2,{H:5.2,arm:.8,glow:9});return}S.a.cyl(1.25,1.25,.46,'granite',0xa39d92,{x:e[0],y,z:e[2]},18);S.n.cyl(1.08,1.08,.06,'rock',0x3b2d20,{x:e[0],y:y+.42,z:e[2]},18);c.kit.veg.add('royalpalm',p[0],p[1],{y:y+.4,h:8+S.r()*2.5,solid:false});c.world.addPost(p[0],p[1],1.28,y-1,y+.8)});
    along(offsetLine(edge,-2.1),17,7).forEach(q=>S.bench(q.x,q.z,q.h+Math.PI/2,{y:G(q.x,q.z)+.09}))}
  // Broad steps from the water up to the roof, and the roof itself: floor, glass rail, lawns, frangipani, low timber seats round the pools.
  const Yb=c.ground(-3774,2280),roof=mark('w46671408').parts!.find(q=>q.h===7.5&&q.p.length>100)!.p,YR=Yb+7.22,others=mark('w46671408').parts!.filter(q=>q.h>8).map(q=>q.p),open=(x:number,z:number,m=1)=>inPoly(x,z,inset(roof,m))&&!others.some(o=>inPoly(x,z,inset(o,-m)));c.world.addSurface(roof,YR);
  {const pools:[number,number,number][]=[[0,55,17],[-40,62,11],[25,40,9]].map(([x,z,r])=>[x-3774,z+2280,r]);const b=box(roof);let n=0;for(let i=0;i<900&&n<46;i++){const x=lin(b.x0,b.x1,S.r()),z=lin(b.z0,b.z1,S.r());if(!open(x,z,4)||Math.abs(x+3746)<6&&z>2372||pools.some(p=>Math.hypot(x-p[0],(z-p[1])/.75)<p[2]*1.35+3))continue;n++;const e=S.P(x,YR,z);if(n%3){S.a.cyl(1.7,1.6,.45,'timber',0x8d7050,{x:e[0],y:YR,z:e[2]},16);S.n.cyl(1.45,1.45,.05,'rock',0x46542c,{x:e[0],y:YR+.43,z:e[2]},16);c.kit.veg.add(n%6===1?'fanpalm':'frangipani',x,z,{y:YR+.42,h:3.4+S.r()*1.6,solid:false});c.world.addPost(x,z,1.7,YR-.3,YR+.8)}else{S.a.prism(Array.from({length:18},(_,k)=>{const a=k/18*6.283,q=3.4+1.3*Math.sin(a*2+n);return[e[0]+Math.cos(a)*q,e[2]+Math.sin(a)*q] as Pt}),YR,YR+.16,'rock',0x5d7236)}}
    // Timber decking laid round each pool, over the bare slab.
    for(const p of pools){const q=Array.from({length:40},(_,i)=>{const a=i/40*6.283,k=p[2]*1.35+3.4+.8*Math.sin(a*3);return[p[0]+Math.cos(a)*k,p[1]+Math.sin(a)*k*.82] as Pt}).filter(o=>open(o[0],o[1],.6));if(q.length>8)S.a.prism(q.map(S.L),YR-.05,YR+.035,'timber',0x8a7867)}
    for(const p of pools)for(let i=0;i<7;i++){const a=i/7*6.283+.3,x=p[0]+Math.cos(a)*(p[2]*1.25+2.2),z=p[1]+Math.sin(a)*(p[2]*.9+2.2);if(open(x,z,2))S.bench(x,z,a+Math.PI/2+Math.PI,{y:YR})}}
  // A broad flight from the promenade up to the roof, on slim columns, with treads drawn across it.
  {const z=2412.4,a:Pt=[-3778,z],b:Pt=[-3749,z],e:Pt=[-3743,z],y0=G(...a)+.05,f=(x:number)=>lin(y0,YR,clamp((x+3778)/29,0,1));S.deck([a,b,e],3.6,x=>f(x),{mat:'concrete',color:0xb5b0a5,thick:.35,piles:7.2,pile:.22,pileColor:0xc9c6bd,foot:(x,q)=>G(x,q)-.5});S.boards([a,b],3.5,.42,.05,x=>f(x),0x5b564e);S.deck([[-3746,z],[-3746,2400]],4,YR,{mat:'concrete',color:0xb5b0a5,thick:.35});
    for(const l of[[[-3778,z+1.7],[-3749,z+1.7],[-3743.1,z+1.7],[-3743.1,z-1.7],[-3744,z-1.7]],[[-3778,z-1.7],[-3749,z-1.7],[-3748,z-1.7]],[[-3748,z-1.7],[-3748,2402.6]],[[-3744,z-1.7],[-3744,2402.6]]] as Pt[][])S.rail(l,x=>f(x),{color:0xbfc4c2,gap:.13,bar:.018,h:1.12,post:2.2})}
  // The rail along the south lip, open where the flight arrives.
  {const e=roof.filter(p=>p[1]>2330);void e;let run:Pt[]=[];const r0=inset(roof,1.6),rr=along([...r0,r0[0]],2).map(q=>[q.x,q.z] as Pt);for(let i=0;i<=rr.length;i++){const p=rr[i%rr.length],ok=p[1]>2300&&!(p[1]>2395&&Math.abs(p[0]+3746)<3)&&!others.some(o=>inPoly(p[0],p[1],inset(o,-.6)));if(ok)run.push(p);if(!ok||i===rr.length){if(run.length>1)S.rail(run,YR,{color:0xcfd6d5,gap:0,h:1.15,post:2.4});run=[]}}}
  void shape;S.done()}
export function ferry(c:Ctx){const S=new Shore(c,-4010,2470,181,700);
  // Floating pontoons on guide piles, with covered gangways down from the quay.
  for(const id of['w1529989588','w1529989586','w1529989584']){const p=shape(M,id),b=box(p),y=.85;S.a.prism(p.map(S.L),-.5,y,'concrete',0x9d988c);S.a.prism(inset(p.map(S.L),-.12),y-.42,y-.1,'rock',0x1d1d1b);c.world.addSurface(p,y);const long=b.x1-b.x0>b.z1-b.z0;for(const e of[.12,.5,.88])for(const s of[0,1]){const x=long?lin(b.x0,b.x1,e):s?b.x1+.4:b.x0-.4,z=long?(s?b.z1+.4:b.z0-.4):lin(b.z0,b.z1,e),q=S.P(x,0,z);S.a.bar([q[0],-3,q[2]],[q[0],3.6,q[2]],.24,'plastic',0xc9b23e,9);S.a.cyl(.26,.02,.35,'plastic',0xe6e4da,{x:q[0],y:3.6,z:q[2]},9)}
    const q=(u:number,v:number,yy:number)=>S.P(lin(b.x0,b.x1,u),yy,lin(b.z0,b.z1,v));for(const u of[.06,.3,.55,.8,.95])for(const v of[.18,.82])S.a.bar(q(u,v,y),q(u,v,y+2.7),.055,'plastic',0xd5d9d7,6);const A=q(.02,.02,y+2.75),B=q(.98,.98,y+2.75);S.a.surf(1,8,(u,v)=>[lin(A[0],B[0],u),y+2.7+.55*Math.sin(v*Math.PI),lin(A[2],B[2],v)],'fabric',0xdfe2df)}
  // Gangways down from the pier.
  for(const[x0,x1,z]of[[-4027.4,-4016,2500.7],[-4027.4,-4016,2457.7],[-4034.6,-4046,2439.4]]){const g=c.ground(x0,z)+.05,f=(x:number)=>lin(g,.9,clamp((x-x0)/(x1-x0),0,1));S.deck([[x0,z],[x1,z]],2.2,x=>f(x),{mat:'concrete',color:0x8d918f,thick:.12});for(const s of[-1.05,1.05])S.rail([[x0+(x1>x0?2.6:-2.6),z+s],[x1,z+s]],x=>f(x),{color:0xd5d9d7,level:true,gap:.3,bar:.03,post:1.9})}
  S.done()}
