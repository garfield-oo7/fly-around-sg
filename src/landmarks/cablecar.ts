import {FABER,HARBOUR,SENTOSA,type Stop} from './cableline';
import * as T from 'three';
import {mat} from '../core/materials';import {Site,Model,curtain,panel,lin,outline,type Ctx,type V3} from './util';
// The cable cars. Mount Faber line: Faber Peak, a hill mast, through HarbourFront Tower 2, an 88 m mast in the water, Sentosa.
// Sentosa line: Merlion, Imbiah Lookout, Siloso Point. Two ropes each, dark round cabins going both ways.
export function build(c:Ctx){const lines=[line(c,FABER,2.75,46,3.4),line(c,SENTOSA,2.1,38,2.6)],o=new T.Object3D();
  for(const l of lines){const place=(t:number)=>{for(let i=0;i<l.n;i++){const d=((i*l.gap+t*l.v)%l.total+l.total)%l.total,p=l.at(d);o.position.set(p[0],p[1],p[2]);o.rotation.set(0,p[3],Math.sin(t*.6+i*1.7)*.02);o.updateMatrix();l.m.setMatrixAt(i,o.matrix);l.g.setMatrixAt(i,o.matrix)}l.m.instanceMatrix.needsUpdate=l.g.instanceMatrix.needsUpdate=true};place(0);l.m.computeBoundingSphere();l.g.computeBoundingSphere();c.onUpdate((_dt,t)=>place(t))}}
/** Mount Faber station. The footpath from the Marang Trail passes under its north corner (w689612603, mapped as a passage).
 * `from` and `to` are where the ground floor stops short, 1.7 m from the path's line, and `y` is 3.2 m over the path at its highest. */
const ARCADE={corner:[-4057.6,1501] as [number,number],next:[-4057.8,1505.6] as [number,number],from:[-4070.3,1499.24] as [number,number],to:[-4057.93,1506.66] as [number,number],y:78.6};
/** The ground floor without that corner. Draws the ceiling left behind and a column under it. */
function arcade(c:Ctx,s:Site,poly:[number,number][]){
  const at=(p:[number,number])=>poly.findIndex(q=>{const w=s.out(q);return Math.hypot(w[0]-p[0],w[1]-p[1])<.15}),i=at(ARCADE.corner),j=at(ARCADE.next),n=poly.length;
  if(i<0||j<0)return poly;
  const a=s.loc(ARCADE.from),b=s.loc(ARCADE.to),y=ARCADE.y,low=poly.flatMap((p,k)=>k===i?[a]:k===j?[b]:[p]);
  // The way round the outline decides which of the two comes first.
  if((i+1)%n!==j&&(j+1)%n!==i)return poly;
  const P=(q:[number,number]):V3=>[q[0],y,q[1]];
  for(const f of[[a,poly[i],poly[j]],[a,poly[j],b]])s.all.surf(1,1,(u,v)=>P(v?u?f[2]:f[1]:f[0]),panel,0xc9cac2);
  const e=s.loc([ARCADE.corner[0]-.7,ARCADE.corner[1]+.6]),g=c.ground(...s.out(e));
  s.all.cyl(.24,.24,y-g+.4,'plaster',0xd6d7ce,{x:e[0],y:g-.4,z:e[1]},12);s.post(e[0],e[1],.24,y);
  return low
}
/** Siloso Point. The thin north-west extension of the surveyed roof covers
 * the pavement to the crossing. Only the hall behind it has enclosing walls. */
function silosoCanopy(c:Ctx,s:Site,points:[number,number][]){
  const end=points.slice(-4);
  const outline=[[-4984.4,3051.6],[-5003.6,3045.3],[-5002.4,3049.9],[-4990.9,3053.6]];
  if(end.length!==4||end.some(([x,z],i)=>Math.hypot(x-outline[i][0],z-outline[i][1])>.15))return points;
  // Estimate the clearance from the highest corner on the sloping pavement.
  const y=Math.max(...end.map(p=>c.ground(...p)))+3.15,roof=end.map(s.loc);
  s.all.prism(roof,y,y+.2,panel,0xe0e5df);
  s.solid(roof,y,y+.2);s.floor(roof,y+.2);
  // Keep the supports clear of the walking line under the outer bay.
  for(const [x,z] of [[-5002.3,3049.5],[-4996.8,3051.3],[-4991.3,3053.1]]){
    const [u,v]=s.loc([x,z]),base=c.ground(x,z)-.3;
    s.all.cyl(.1,.1,y-base,'metal',0xc7cfcc,{x:u,y:base,z:v},8);
    c.world.addPost(x,z,.1,base,y)
  }
  return [...points.slice(0,-3),end[3]]
}
function line(c:Ctx,stops:Stop[],half:number,gap:number,size:number){const s=new Site(c,stops[0][0],stops[0][1],0,1400),A=s.all,N=s.near,L=(x:number,z:number)=>s.loc([x,z]);
  // The hanger and shell below the rope, plus a quarter metre over the platform.
  const R=size/2,hanger=3.6,drop=hanger+R*1.02+.25;
  const P=stops.map(([x,z,h,k,id],i)=>{
    if(k==='pass')return{x,z,k,y:c.ground(HARBOUR.x,HARBOUR.z)+h+drop,level:HARBOUR.length/2+R+1};
    if(k==='station'){
      const building=outline(id),hall=id==='w482481315'?silosoCanopy(c,s,building.p):building.p;
      const heights=hall.map(([u,v])=>c.ground(u,v));
      // Fit the 7 m arched hall under the mapped roofline where possible. On a
      // hillside keep the platform above the whole footprint, even at the back.
      const base=Math.min(...heights),floor=Math.max(c.ground(x,z)+h-drop,Math.max(...heights)+1,base+(building.h??0)-7);
      const poly=hall.map(s.loc);
      const low=i===0&&stops===FABER?arcade(c,s,poly):poly;
      A.wall(low,base-2,low===poly?floor-.6:ARCADE.y,curtain,0x476578,[2.2,3.8,.55,i]);
      if(low!==poly){A.wall(poly,ARCADE.y,floor-.6,curtain,0x476578,[2.2,3.8,.55,i]);s.solid(low,base-2,ARCADE.y)}
      A.prism(poly,floor-.6,floor-.1,panel,0xd6d7ce,[3,1,.4,0]);
      s.solid(poly,low===poly?base-2:ARCADE.y,floor-.1);s.floor(poly,floor-.1);
      // Keep the cable level to the edge of the station in either direction.
      let level=13.5;
      for(const next of [stops[i-1],stops[i+1]])if(next){
        const dx=next[0]-x,dz=next[1]-z,len=Math.hypot(dx,dz);
        for(const [u,v] of hall)level=Math.max(level,((u-x)*dx+(v-z)*dz)/len)
      }
      return{x,z,k,y:floor+drop,level:level+R}
    }
    return{x,z,k,y:(k==='mast'&&h>80?0:Math.max(0,c.ground(x,z)))+h,level:0}
  });
  // Suspended guides at the two changes of grade, braced back into the ceiling.
  const guide=(tip:V3,centre:V3)=>{
    const [x,z]=L(tip[0],tip[2]),y=tip[1],u=(centre[0]-tip[0])*.2,v=(centre[2]-tip[2])*.2;
    N.beam([x,y+.85,z],[x+u,y+.85,z+v],.3,.34,'metal',0x555c60);
    N.beam([x,y+.85,z],[x+u,y+3.5,z+v],.24,.24,'metal',0x555c60);
    N.box(.42,.85,.85,'metal',0x3a4145,{x,y,z})
  };
  // Only free spans sag. The same points drive the visible cable and the moving cabins.
  const rope=(side:number)=>{
    const pts:V3[]=[];
    for(let i=0;i<P.length-1;i++){
      const a=P[i],b=P[i+1],length=Math.hypot(b.x-a.x,b.z-a.z),dx=(b.x-a.x)/length,dz=(b.z-a.z)/length;
      const point=(d:number,y:number):V3=>[a.x+dx*d-dz*half*side,y,a.z+dz*d+dx*half*side];
      const span=length-a.level-b.level,n=Math.max(8,Math.round(span/14));
      if(!i)pts.push(point(0,a.y));
      if(a.level)pts.push(point(a.level,a.y));
      if(a.k==='pass')guide(point(a.level,a.y),point(0,a.y));
      for(let j=1;j<=n;j++){
        const t=j/n;
        pts.push(point(a.level+t*span,lin(a.y,b.y,t)-4*t*(1-t)*span*.028))
      }
      if(b.k==='pass')guide(point(length-b.level,b.y),point(length,b.y));
      if(b.level)pts.push(point(length,b.y))
    }
    return pts
  };
  const go=rope(1),back=rope(-1).reverse(),loop=[...go,...back,go[0]],D=[0];for(let i=1;i<loop.length;i++)D.push(D[i-1]+Math.hypot(loop[i][0]-loop[i-1][0],loop[i][1]-loop[i-1][1],loop[i][2]-loop[i-1][2]));const total=D[D.length-1],n=Math.floor(total/gap);
  const at=(d:number):[number,number,number,number]=>{let a=0,b=D.length-1;while(b-a>1){const m=(a+b)>>1;D[m]<=d?a=m:b=m}const t=(d-D[a])/(D[b]-D[a]||1),p=loop[a],q=loop[b];return[lin(p[0],q[0],t),lin(p[1],q[1],t),lin(p[2],q[2],t),Math.atan2(q[0]-p[0],q[2]-p[2])]};
  const loc=(p:V3):V3=>{const q=L(p[0],p[2]);return[q[0],p[1],q[1]]};for(const r of[go,back])for(const e of[0,.45])for(let i=1;i<r.length;i++){const a=loc(r[i-1]),b=loc(r[i]);(e?N:A).bar([a[0],a[1]+e,a[2]],[b[0],b[1]+e,b[2]],e?.035:.06,'metal',0x2b2f32,4)}
  P.forEach((p,i)=>{const q=L(p.x,p.z),a=P[Math.max(0,i-1)],b=P[Math.min(P.length-1,i+1)],h=Math.atan2(b.x-a.x,b.z-a.z),ax:[number,number]=[Math.cos(h),-Math.sin(h)],g=p.k==='mast'&&p.y>80?-4:c.ground(p.x,p.z);
    if(p.k==='mast'){const big=p.y-g>60,w0=big?6.4:1.3,w1=big?1.5:.55,H=p.y-g;if(big){// Four tapering legs, braced all the way up.
        const nn=11,leg=(e:number,f:number,t:number):V3=>{const w=lin(w0,w1,Math.pow(t,.8));return[q[0]+ax[0]*e*w-ax[1]*-f*w,g+H*t,q[1]+ax[1]*e*w+ax[0]*f*w]};for(let k=0;k<nn;k++){const t=k/nn,u=(k+1)/nn;for(const[e,f]of[[-1,-1],[1,-1],[1,1],[-1,1]]){A.bar(leg(e,f,t),leg(e,f,u),lin(.55,.3,t),'plaster',0xd5d8d8,7);const[e2,f2]=[-f,e];N.bar(leg(e,f,t),leg(e2,f2,u),.16,'plaster',0xc6caca,5);N.bar(leg(e2,f2,t),leg(e,f,u),.16,'plaster',0xc6caca,5);A.bar(leg(e,f,u),leg(e2,f2,u),.2,'plaster',0xd5d8d8,5)}}A.cyl(9,8.4,6.5,'concrete',0xa7a49b,{x:q[0],y:g,z:q[1]},20);A.bar([q[0],p.y+.9,q[1]],[q[0],p.y+3.1,q[1]],.12,'plaster',0xd5d8d8,6);A.box(.7,.7,.7,'emissive',0xff3020,{x:q[0],y:p.y+3,z:q[1]})}
      else{A.cyl(w0,w1,H,'plaster',0xd8dbdb,{x:q[0],y:g,z:q[1]},12);
        // Sink the whole footing into the slope, not just its centre.
        let low=g,high=g;
        for(let i=0;i<12;i++){
          const a=i*Math.PI/6,y=c.ground(p.x+Math.cos(a)*1.9,p.z+Math.sin(a)*1.9);
          low=Math.min(low,y);high=Math.max(high,y)
        }
        A.cyl(1.9,1.9,high-low+.8,'concrete',0x9d9a92,{x:q[0],y:low-.3,z:q[1]},12);
        const e=s.out([q[0],q[1]]);c.world.addPost(e[0],e[1],1.5)}
      A.beam([q[0]-ax[0]*(half+1),p.y+.7,q[1]-ax[1]*(half+1)],[q[0]+ax[0]*(half+1),p.y+.7,q[1]+ax[1]*(half+1)],.9,.9,'plaster',0xc9cdcd);for(const e of[-1,1])N.box(.5,.55,4.6,'metal',0x44494c,{x:q[0]+ax[0]*half*e,y:p.y-.1,z:q[1]+ax[1]*half*e,ry:h})}
    else if(p.k==='station'){
      const F=p.y-drop,mid=i===0?-4:i===P.length-1?4:0;
      const at=(x:number,z:number):[number,number]=>[q[0]+Math.cos(h)*x+Math.sin(h)*(z+mid),q[1]-Math.sin(h)*x+Math.cos(h)*(z+mid)];
      const centre=at(0,0);
      A.box(14,.4,24,'concrete',0xb9b6ad,{x:centre[0],y:F-.4,z:centre[1],ry:h});
      // At 4.5 m the faceted arch reaches 6.55 m either side of the track.
      for(const e of[-6.43,6.43]){
        const [x,z]=at(e,0);
        A.box(.2,4.5,22,curtain,0x5b7680,{x,y:F,z,ry:h,pane:[2,4.5,.7,i]});
        const [u,v]=at(e-Math.sign(e)*.16,0);
        N.box(.14,.08,22,'emissive',0x806d4f,{x:u,y:F+4.37,z:v,ry:h});
        for(const d of [-11,0,11]){
          const [x,z]=at(e,d);N.box(.25,4.5,.25,'metal',0xd8dddf,{x,y:F,z,ry:h})
        }
      }
      const roof=new T.CylinderGeometry(10,10,27,14,1,true,-.95,1.9);
      A.add(roof.rotateX(-Math.PI/2),panel,0xeeeeea,{x:centre[0],y:F-3,z:centre[1],ry:h,pane:[.12,.2,.3,0]});
      s.floor([at(-7,-12),at(7,-12),at(7,12),at(-7,12)],F);
      s.glow(centre[0],centre[1],18,0xffe6c0,.7)
    }
  });
  s.done();
  // Cabin: a dark rounded shell with a glass belt, on a hanger arm.
  const g1=new Model(new T.Group(),'cabin'),g2=new Model(new T.Group(),'cabin-glass'),pr:[number,number][]=[[.05,-R*1.02],[R*.62,-R*.92],[R*.92,-R*.55],[R,-.12]];g1.lathe(pr,'plastic',0x202327,{y:-hanger},14);g2.lathe([[R,-.12],[R*1.01,R*.3],[R*.9,R*.66]],curtain,0x34434b,{y:-hanger,pane:[.25,1,.9,2]},14);g1.lathe([[R*.9,R*.66],[R*.6,R*.92],[.05,R]],'plastic',0x1b1e21,{y:-hanger},14);g1.bar([0,-hanger+R*.98,0],[0,-.2,0],.08,'metal',0x8d9498,6);g1.box(.4,.3,1.2,'metal',0x6a7074,{y:-.3});g1.flush();g2.flush();
  const mg=(m:Model)=>{const k=m.root.children as T.Mesh[];return k};const body=mergeKids(mg(g1)),m=new T.InstancedMesh(body,mat('plastic'),n),g=new T.InstancedMesh(mg(g2)[0].geometry,curtain,n);m.castShadow=true;g.userData.noMirror=true;c.root.add(m,g);
  return{m,g,n,gap:total/n,total,at,v:half>2.4?3.4:2.8}}
function mergeKids(k:T.Mesh[]){const a=['position','normal','color'],g=new T.BufferGeometry(),loose=k.map(m=>m.geometry.index?m.geometry.toNonIndexed():m.geometry);for(const n of a){const l=loose.map(q=>q.attributes[n].array as Float32Array),o=new Float32Array(l.reduce((s,x)=>s+x.length,0));let i=0;for(const x of l){o.set(x,i);i+=x.length}g.setAttribute(n,new T.BufferAttribute(o,3))}return g}
