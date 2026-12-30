import type {Pt} from '../core/types';import type {World} from '../core/world';import type {GlowList} from '../core/glow';import type {Walk} from './walkspace';
import {along,box,inPoly,dir,dist,hash,mulberry,clamp} from '../core/geo';import {Pen,frame,type V} from '../island/pen';import {COURT,FINE,load,type Site} from './estate';import {bench,fitNear,playNear,sign} from './playground';import {obb} from './roofs';import {TONE_FIT,TONE_PLAY,type Spot} from './courts';
/* The small things of an estate's ground. Benches, bins, racks, pavilions, tables and car park barriers stand where the map has them. The map
   has few of them, so more are spread along the footpaths between homes: those are estimates, drawn from the same models. */
type F=(u:number,t:number,v:number)=>V;
const K={bench:0,bin:1,rack:2,pavilion:3,table:4,grill:5,play:6,fit:7,recycle:8,water:9,gate:10} as const;
const at=(pen:Pen,f:F,h:number,u:number,t:number,v:number,w:number,H:number,d:number,under=false)=>{const a=f(u,t,v);pen.box(a[0],a[1],a[2],w,H,d,h,under)};
const HOME=/^(hdb|condo)/;
/** Footpath lamps between the blocks, by a rule both the near and the far picture can follow. */
interface Spread{lamps:[number,number,number][];rest:[number,number,number,number][]}
const kept=new WeakMap<Site,Spread>();
export function spread(s:Site):Spread{let o=kept.get(s);if(o)return o;o={lamps:[],rest:[]};kept.set(s,o);const homes=s.d.buildings.filter(b=>HOME.test(b.f??'')&&b.minH<3).map(b=>box(b.poly)),home=(x:number,z:number)=>homes.some(b=>x>b.x0-34&&x<b.x1+34&&z>b.z0-34&&z<b.z1+34);if(!homes.length)return o;
  // Ground clearance ignores bridges so the paths below stay usable.
  // The tallest lantern stands 4.42 m high, the widest arm reaches 80 cm.
  // Allow a metre below the surveyed deck for its slab and girders.
  const bridges=s.d.roads.filter(r=>r.bridge&&!r.tunnel&&r.y);
  const hitsDeck=(x:number,z:number)=>bridges.some(({pts,width,y})=>{
    if(!y)return false;
    const r=width/2+.8;
    for(let i=1;i<pts.length;i++){
      const [u,v]=pts[i-1],[a,b]=pts[i];
      if(x<Math.min(u,a)-r||x>Math.max(u,a)+r||z<Math.min(v,b)-r||z>Math.max(v,b)+r)continue;
      const dx=a-u,dz=b-v,t=clamp(((x-u)*dx+(z-v)*dz)/(dx*dx+dz*dz||1),0,1);
      if(Math.hypot(x-u-t*dx,z-v-t*dz)<=r&&y[i-1]+t*(y[i]-y[i-1])-1<s.y(x,z)+4.42)return true
    }
    return false
  });
  const L=s.raw.lamp??[],lit=(x:number,z:number,r:number)=>{for(let i=0;i<L.length;i+=2)if(Math.hypot(L[i]/10-x,L[i+1]/10-z)<r)return true;return o!.lamps.some(q=>Math.hypot(q[0]-x,q[1]-z)<r+4)};
  for(const r of s.d.roads){if(!/^(footway|path|pedestrian|cycleway)$/.test(r.cls)||r.bridge||r.tunnel||(r.layer??0)!==0)continue;const w=(r.width||2)/2;for(const a of along(r.pts,8,3+hash(r.id)%5)){if(a.x<1||a.z<1||a.x>511||a.z>511||!home(a.x,a.z))continue;const q=hash(r.id+(a.d|0)),side=q&1?1:-1,[c,n]=dir(a.h+side*Math.PI/2),lamp=!lit(a.x,a.z,15);if(!lamp&&q%7>1)continue;const e=w+(lamp?.62:1.0),x=a.x+c*e,z=a.z+n*e;if(!s.clear.free(x,z,lamp?.12:.55)||lamp&&hitsDeck(x,z))continue;
      if(s.d.areas.some(k=>/^(pool|playground|pitch|fitness_station|parking)$/.test(k.kind)&&Math.hypot(k.poly[0][0]-x,k.poly[0][1]-z)<130&&near(k.poly,x,z)))continue;const h=a.h-side*Math.PI/2;if(lamp)o.lamps.push([x,z,h]);else if(o.rest.length<16&&!o.rest.some(k=>Math.hypot(k[0]-x,k[1]-z)<14))o.rest.push([x,z,h,q>>>5])}}return o}
const near=(p:Pt[],x:number,z:number)=>{const b=box(p);return x>b.x0-1&&x<b.x1+1&&z>b.z0-1&&z<b.z1+1};
export function pathLight(s:Site,g:GlowList){for(const[x,z]of spread(s).lamps)g.add(x,z,11,0xfff0d8,.55)}
export function furniture(s:Site,pen:Pen,w:World,r:()=>number){const o=spread(s),q0=s.quarter(256,256),full=()=>load(s,pen);
  for(const[x,z,h]of o.lamps)if(full()<20000)lamp(pen,x,s.y(x,z),z,h,s.quarter(x,z)%3,w);
  for(const[x,z,h]of o.rest){if(full()>17000)break;const y=s.y(x,z);bench(pen,x,y,z,h,s.quarter(x,z)>>>3,w)}
  // The remaining furniture follows the terrain. Skip submerged pieces.
  const wet=s.d.areas.filter(a=>/^(water|canal|river|pond|basin)$/.test(a.kind)),drowned=(x:number,z:number)=>wet.some(a=>s.y(x,z)<((a as {y?:number}).y??0)+.75&&inPoly(x,z,a.poly));
  const P=s.e.p??[];let racks=0;for(let i=0;i<P.length;i+=4){const k=P[i],x0=P[i+1]/10,z0=P[i+2]/10,g=P[i+3];if(k===K.gate){gate(s,pen,x0,z0,i,w);continue}if(full()>20800)continue;
    if(k===K.pavilion&&(mangroveShelter(s,pen,w,x0,z0)||forestHut(s,pen,w,x0,z0)))continue;
    // Off the path if the map put it on one, or not at all.
    const R=k===K.pavilion?2.6:k===K.table?1:k===K.rack?.9:.4;let x=x0,z=z0,ok=s.clear.free(x,z,R);for(let t=1;t<=(k===K.pavilion?48:16)&&!ok;t++){const[c,n]=dir(t*2.4),e=.35*Math.sqrt(t)*1.6;x=x0+c*e;z=z0+n*e;ok=s.clear.free(x,z,R)}if(!ok||drowned(x,z))continue;const y=s.y(x,z),way=s.clear.way(x,z),h=g>=0?g*Math.PI/180:way?Math.atan2(way.x-x,-(way.z-z)):(hash(i+'f'+s.seed)%8)*Math.PI/4;
    if(k===K.bench)bench(pen,x,y,z,h,hash('b'+i+q0),w);else if(k===K.bin||k===K.recycle)bin(pen,x,y,z,h,k===K.recycle?100:i,w);else if(k===K.rack&&racks++<4&&full()<20000)rack(pen,x,y,z,h,5+i%4,mulberry(i+s.seed),w);else if(k===K.pavilion)pavilion(s,pen,x,y,z,h,w);else if(k===K.table)table(pen,frame(x,y,z,h),h,x,z,w,y);else if(k===K.grill)grill(pen,frame(x,y,z,h),h,x,z,w,y);else if(k===K.water)fountain(pen,frame(x,y,z,h),h,x,z,w,y);
    else if((k===K.play||k===K.fit)&&!s.d.areas.some(a=>/^(playground|fitness_station)$/.test(a.kind)&&near(a.poly,x,z)))pad(s,pen,x,y,z,h,k===K.play,w)}
  if(s.raw.i===-28&&s.raw.j===-35)wetlandHides(pen,w);
  if(racks<3&&full()<16000)blockRacks(s,pen,w,3-racks,r);boards(s,pen,w)}
/** A playground or exercise corner the map only has as a dot: a round-cornered pad with a set on it. */
function pad(s:Site,pen:Pen,x:number,y:number,z:number,h:number,play:boolean,w:World){for(const R of[4.6,3.6]){if(!s.clear.free(x,z,R))continue;const f=frame(x,y,z,h),p:Pt[]=[];for(const[u,v]of[[-1,-.6],[-.6,-1],[.6,-1],[1,-.6],[1,.6],[.6,1],[-.6,1],[-1,.6]]){const a=f(u*R,0,v*R*.85);p.push([a[0],a[2]])}const Y=Math.round((Math.max(...p.map(q=>s.y(...q)))+.06)*50)/50,tone=(play?TONE_PLAY:TONE_FIT)[hash('p'+(x|0)+(z|0))%5];pen.use(COURT,tone.out,false);const fan=(k:number,t:number)=>{for(let i=0;i<8;i++){const a=p[i],b=p[(i+1)%8];pen.tri([x,t,z],[x+(a[0]-x)*k,t,z+(a[1]-z)*k],[x+(b[0]-x)*k,t,z+(b[1]-z)*k])}};fan(1,Y);pen.tint(tone.in);fan(.5,Y+.02);pen.tint(0xa8a499);for(let i=0;i<8;i++){const a=p[i],b=p[(i+1)%8];pen.beam([a[0],Y+.03,a[1]],[b[0],Y+.03,b[1]],.14,.35)}
  const q:Spot={a:{id:'n'+(x|0)+(z|0),kind:'',poly:p},kind:play?'play':'fit',sport:'',p,o:obb(p),y:Y,own:true,where:0,c:[x,z],lay:[],tone};(play?playNear:fitNear)(s,q,pen,w);return}}
function lamp(pen:Pen,x:number,y:number,z:number,h:number,kind:number,w:World){const f=frame(x,y,z,h),c=[0x4a5254,0x3c5a4b,0x8f9596][kind];pen.use('metal',c).bar([x,y-.1,z],[x,y+4,z],.055,.04,5);if(kind===0){pen.bar(f(0,3.95,0),f(0,4.05,.55),.03,.025,5);at(pen,f,h,0,4.0,.55,.2,.05,.5);pen.use('emissive',0xfff0d6,false).quad(f(-.07,3.995,.35),f(-.07,3.995,.75),f(.07,3.995,.75),f(.07,3.995,.35))}
  else if(kind===1){pen.use('emissive',0xf3ead4,false).bar(f(0,4.0,0),f(0,4.3,0),.1,.17,8);pen.use('metal',c).bar(f(0,4.3,0),f(0,4.42,0),.23,.05,8,true)}else{pen.use('metal',c).bar(f(0,3.98,0),f(0,4.08,0),.06,.27,10,true);pen.use('emissive',0xfff0d6,false);for(let i=0;i<6;i++){const a=i*1.0472,b=a+1.0472;pen.tri(f(0,3.99,0),f(Math.cos(b)*.2,3.99,Math.sin(b)*.2),f(Math.cos(a)*.2,3.99,Math.sin(a)*.2))}}w.addPost(x,z,.09,y-1,y+4)}
function bin(pen:Pen,x:number,y:number,z:number,h:number,k:number,w:World){const f=frame(x,y,z,h);if(k===100){pen.use('plastic',0x2f6390);at(pen,f,h,0,.12,0,1.2,.92,.72);pen.tint(0x274f73);at(pen,f,h,0,1.04,-.02,1.26,.1,.8);pen.use('plastic',0xd8d6cd,false);at(pen,f,h,0,.42,.362,.7,.4,.006);pen.use(FINE,0x1d1e1f,false);for(const u of[-.5,.5])for(const v of[-.27,.27])pen.bar(f(u-.03,.08,v),f(u+.03,.08,v),.08,.08,7,true);w.addPost(x,z,.6,y-1,y+1.1);return}
  if(k%2){pen.use('plastic',0x35674a);at(pen,f,h,0,.05,0,.42,.78,.42);pen.tint(0x2a5239);at(pen,f,h,0,.83,0,.47,.1,.47);pen.tint(0x121513);at(pen,f,h,0,.64,.212,.26,.1,.01)}else{pen.use('metal',0x8d9394).bar(f(0,.06,0),f(0,.86,0),.2,.2,10,true);pen.use('plastic',0x2f3335).bar(f(0,.86,0),f(0,.93,0),.215,.17,10,true)}w.addPost(x,z,.3,y-1,y+.95)}
const PAINTS=[0x23282d,0x7e2b2b,0x2f4c74,0x2e5a45,0xa8a9a6,0xb0803a,0x4c4f52];
/** Bicycle seen from the side: two wheels, a diamond frame, bars and a saddle. */
function bike(pen:Pen,f:F,c:number,basket:boolean){const R=.33,W=(v:number)=>{pen.use(FINE,0x1b1c1d,false);for(let i=0;i<11;i++){const a=i*.5712,b=a+.5712;pen.bar(f(0,R+Math.sin(a)*R,v+Math.cos(a)*R),f(0,R+Math.sin(b)*R,v+Math.cos(b)*R),.018,.018,3)}pen.tint(0x9a9d9e);for(let i=0;i<3;i++){const a=i*1.047;pen.bar(f(0,R-Math.sin(a)*R,v-Math.cos(a)*R),f(0,R+Math.sin(a)*R,v+Math.cos(a)*R),.003,.003,3)}};W(-.52);W(.52);pen.use(FINE,c,false);const T=(a:Pt,b:Pt,r=.016)=>pen.bar(f(0,a[1],a[0]),f(0,b[1],b[0]),r,r,4);T([-.12,.3],[-.2,.74]);T([-.12,.3],[.36,.72]);T([-.18,.66],[.35,.78]);T([-.52,.33],[-.12,.3]);T([-.52,.33],[-.18,.68],.011);T([.52,.33],[.34,.92]);pen.tint(0x232527);pen.bar(f(-.26,.98,.3),f(.26,.98,.3),.013,.013,4);pen.bar(f(0,.76,-.34),f(0,.8,-.1),.06,.03,5);if(basket){pen.tint(0x6d7173);const b=(u:number,t:number,v:number)=>f(u,.72+t,.55+v);for(const t of[0,.12,.22])for(const[p,q]of[[[-.15,-.1],[.15,-.1]],[[.15,-.1],[.15,.14]],[[.15,.14],[-.15,.14]],[[-.15,.14],[-.15,-.1]]])pen.bar(b(p[0],t,p[1]),b(q[0],t,q[1]),.005,.005,3)}}
/** Row of hoops with bicycles leaning about in it. Heading looks out of the rack. */
function rack(pen:Pen,x:number,y:number,z:number,h:number,n:number,r:()=>number,w:World){const f=frame(x,y,z,h),W=n*.62;pen.use('metal',0x8f9698);for(const e of[-1,1])pen.bar(f(-W/2,.05,e*.32),f(W/2,.05,e*.32),.02,.02,4);for(let i=0;i<=n;i++){const u=-W/2+i*.62;pen.bar(f(u,.03,-.3),f(u,.55,-.1),.014,.014,4).bar(f(u,.55,-.1),f(u,.03,.35),.014,.014,4)}
  for(let i=0;i<n;i++){if(r()<.32)continue;const u=-W/2+(i+.5)*.62+(r()-.5)*.1,t=(r()-.5)*.16,o=f(u,0,(r()-.5)*.16),lean=(r()-.5)*.16,g=frame(o[0],o[1],o[2],h+t+(r()<.3?Math.PI:0));bike(pen,(a,b,c)=>g(a+b*lean,b,c),PAINTS[r()*7|0],r()<.45)}
  const A=f(-W/2,0,0),B=f(W/2,0,0);w.addWall([A[0],A[2]],[B[0],B[2]],y-1,y+.95,false)}
/** Racks by the walls of blocks that have none on the map. */
function blockRacks(s:Site,pen:Pen,w:World,n:number,r:()=>number){void r;for(const b of s.d.buildings){if(n<=0)return;if(!/^hdb/.test(b.f??'')||b.minH>1||hash(b.id)%3)continue;for(let i=0;i<b.poly.length;i++){const a=b.poly[i],c=b.poly[(i+1)%b.poly.length],l=dist(a,c);if(l<7||l>16)continue;const h=Math.atan2(c[0]-a[0],-(c[1]-a[1])),m:Pt=[(a[0]+c[0])/2,(a[1]+c[1])/2];let done=false;for(const e of[1,-1]){const[u,v]=dir(h+e*Math.PI/2),x=m[0]+u*1.75,z=m[1]+v*1.75;if(x<2||z<2||x>510||z>510||!s.clear.free(x,z,.9)||!s.clear.free(x+(c[0]-a[0])/l*2,z+(c[1]-a[1])/l*2,.7)||!s.clear.free(x-(c[0]-a[0])/l*2,z-(c[1]-a[1])/l*2,.7))continue;rack(pen,x,s.y(x,z),z,h+e*Math.PI/2,7,mulberry(hash(b.id)),w);done=true;break}if(done){n--;break}}}}
/** Notice boards where a covered walkway meets a block. */
function boards(s:Site,pen:Pen,w:World){let n=0;for(const q of s.e.w??[]){if(n>9)return;const k=q.length;for(const[a,b]of[[[q[1],q[2]],[q[3],q[4]]],[[q[k-2],q[k-1]],[q[k-4],q[k-3]]]]){const x0=a[0]/10,z0=a[1]/10;if(x0<4||z0<4||x0>508||z0>508||!s.clear.wall(x0,z0,1.2)||hash('n'+a)%3)continue;const h=Math.atan2(b[0]-a[0],-(b[1]-a[1])),[c,d]=dir(h),[u,v]=dir(h+Math.PI/2),e=q[0]/10+1.15,x=x0+c*2.6+u*e,z=z0+d*2.6+v*e;if(!s.clear.free(x,z,.25,h))continue;n++;const y=s.y(x,z),H=h-Math.PI/2,f=frame(x,y,z,H);
    pen.use('metal',0x6b7274);for(const t of[-.85,.85])pen.bar(f(t,-.05,0),f(t,2.05,0),.035,.035,6);pen.use('plastic',0x5a6a70);at(pen,f,H,0,.85,0,1.7,1.12,.08,true);pen.use('plastic',0xc9c3b2,false);at(pen,f,H,0,.91,.045,1.58,1.0,.008);pen.use(FINE,0xffffff,false);const r=mulberry(n*77+s.seed);for(let i=0;i<8;i++){pen.tint([0xe4e2da,0xd9c98a,0x9fb8c9,0xd9a59a,0xe9e7e0][r()*5|0]);const p=f(-.62+(i%4)*.41,1.0+(i>>2)*.45,.056);pen.box(p[0],p[1],p[2],.29,.38,.004,H)}pen.use('metal',0x59666b);at(pen,f,H,0,2.05,.08,1.95,.05,.42);w.addWall([f(-.9,0,0)[0],f(-.9,0,0)[2]],[f(.9,0,0)[0],f(.9,0,0)[2]],y-1,y+2,false)}}}
// MacRitchie and Rifle Range. The dots of these huts lie on boardwalks, which `Clear`
// leaves out. Drawn there, a post or the roof cuts across the boards.
// They stand beside them instead: x, z and a turn in degrees, in line
// with the slope or the boards. Petai Hut is 7 m up from its dot, where
// the bank is half as steep as at the edge of the boards.
const HUTS:Record<string,[number,number,number]>={
  '-11_-16,279.7,109.4':[282.38,110.53,30], // Macaranga Hut, Petaling Boardwalk
  '-11_-17,394.8,369.2':[391.36,371.31,5],  // top of Petaling Boardwalk
  '-6_-14,165.4,126.1':[171.88,124.69,60],  // Petai Hut, Petai Trail
  '-11_-17,466.4,257.7':[467.4,260.05,-15], // on the way down from the TreeTop Walk
  '-17_-13,1.5,217.7':[4.65,219.5,-13]      // Rambai Hut, Rifle Range
};
const HUT=1.9; // half the floor, just past the posts
interface Seat{x:number;z:number;h:number;/** The floor, just above the highest ground under it. */y:number;/** The lowest ground under it. */low:number}
function seat(s:Site,x0:number,z0:number):Seat|undefined{
  const hut=HUTS[s.raw.i+'_'+s.raw.j+','+x0+','+z0];
  if(!hut)return;
  const [x,z,turn]=hut,h=turn*Math.PI/180,f=frame(x,0,z,h);
  let y=-1e9,low=1e9;
  for(let i=-8;i<=8;i++)for(let j=-8;j<=8;j++){
    const p=f(i*HUT/8,0,j*HUT/8),g=s.y(p[0],p[2]);
    y=Math.max(y,g);low=Math.min(low,g)
  }
  return {x,z,h,y:y+.03,low}
}
/** The floors of these huts, so that no fern grows up through one. */
export function hutFloors(s:Site):Walk[]{
  const P=s.e.p??[],o:Walk[]=[];
  for(let i=0;i<P.length;i+=4){
    const q=P[i]===K.pavilion&&seat(s,P[i+1]/10,P[i+2]/10);
    if(!q)continue;
    // Three strips side by side. One wide strip would clear a round end 2 m past the floor.
    const f=frame(q.x,0,q.z,q.h),W=HUT/3;
    for(const u of [-2*W,0,2*W]){
      const a=f(u,0,-2*W),b=f(u,0,2*W);
      o.push({line:[[a[0],a[2]],[b[0],b[2]]],ys:[q.y,q.y],W})
    }
  }
  return o
}
/** A level concrete base let into the slope. It meets the ground on the
 * uphill side. Where the drop is more than a step, a rail closes the edge. */
function forestHut(s:Site,pen:Pen,w:World,x0:number,z0:number){
  const q=seat(s,x0,z0);
  if(!q)return false;
  const {x,z,h,y,low}=q,f=frame(x,y,z,h),flat=(p:V):Pt=>[p[0],p[2]];
  pavilion(s,pen,x,y,z,h,w,y-low+.3);
  const c=[f(-HUT,0,-HUT),f(HUT,0,-HUT),f(HUT,0,HUT),f(-HUT,0,HUT)].map(flat);
  w.addSurface(c,y);
  const n=16;
  for(let e=0;e<4;e++){
    // Along the edge, and in line with the roof posts.
    const [u,v]=dir(e*Math.PI/2),edge=(r:number,t:number)=>f(u*r-v*r*t,0,v*r+u*r*t);
    let from=-1,to=-1;
    for(let i=0;i<=n;i++){
      const [a,b]=flat(edge(HUT,i*2/n-1));
      if(y-s.y(a,b)<=.4)continue;
      if(from<0)from=i;to=i
    }
    if(from<0||to===from)continue;
    const A=edge(1.75,from*2/n-1),B=edge(1.75,to*2/n-1),up=(p:V,t:number):V=>[p[0],p[1]+t,p[2]];
    pen.use('metal',0x5e6b68);
    for(const t of [1.05,.7,.35])pen.beam(up(A,t),up(B,t),.05,.05);
    for(const [p,i] of [[A,from],[B,to]] as const)if(i%n)pen.box(p[0],p[1],p[2],.06,1.05,.06,h);
    // This also stops a walker below, whose head is higher than the floor.
    w.addWall(flat(A),flat(B),y,y+1.05,false)
  }
  return true
}
// Sungei Buloh. These shelters stand on the boardwalk, where a pavilion
// at terrain height puts its roof across the path. Each pair of feet
// follows the two deck edges, in metres above sea level.
function mangroveShelter(s:Site,pen:Pen,w:World,x:number,z:number){
  if(s.raw.i!==-28)return false;
  let feet:V[];
  if(s.raw.j===-36&&x===357.6&&z===478.3){
    // MB3. Leave the end rail in place and keep the seat to one side.
    feet=[[355.59,3.23,475.56],[354.26,3.23,477.67],[356.83,3.49,479.29],[358.17,3.49,477.18]];
    const a:V=[354.98,3.73,477.66],b:V=[356.33,3.87,478.51];
    pen.use('timber',0x876448).beam(a,b,.4,.07);
    for(const [u,y,v] of [a,b])pen.box(u,y-.5,v,.13,.45,.13);
    w.addPoly([[355.09,477.49],[354.87,477.83],[356.22,478.68],[356.44,478.34]],3.2,3.88,false)
  }else if(s.raw.j===-36&&x===316.8&&z===437.9){
    // MB2 sits on the bend.
    feet=[[316.13,1.2,435.65],[314.78,1.2,437.76],[316.33,1.2,439.82],[318.72,1.2,439.08]]
  }else if(s.raw.j===-35&&x===319.9&&z===4.8){
    // MB4 straddles the short connecting span.
    feet=[[321.65,4.26,3.02],[319.17,4.26,3.37],[317.84,4.63,6.3],[320.02,4.63,7.53]]
  }else if(s.raw.j===-36&&x===132&&z===500.9){
    // The shelter halfway over the Main Bridge.
    feet=[[130.7,1.48,502.26],[130.7,1.48,504.76],[133.3,1.34,504.83],[133.3,1.34,502.33]]
  }else return false;
  hideRoof(pen,w,feet);
  return true
}
function hideRoof(pen:Pen,w:World,feet:V[]){
  // Seat the posts 10 cm inboard of the rail centre lines.
  feet=feet.map(([x,y,z],i):V=>{
    const q=feet[i^1];
    return [x+.04*(q[0]-x),y,z+.04*(q[2]-z)]
  });
  const top=Math.max(...feet.map(p=>p[1]))+2.5;
  const cx=feet.reduce((sum,p)=>sum+p[0],0)/4,cz=feet.reduce((sum,p)=>sum+p[2],0)/4;
  const peak:V=[cx,top+.82,cz];
  const eaves=feet.map(([u,y,v]):V=>{
    pen.use('timber',0x645142).box(u,y-.12,v,.15,top-y+.28,.15);
    w.addPost(u,v,.11,y-.12,top+.16);
    return [u+.24*(u-cx),top,v+.24*(v-cz)]
  });
  for(let i=0;i<4;i++){
    const a=eaves[i],b=eaves[(i+1)%4];
    pen.use('metal',0x4e7363).quad(a,b,peak,peak);
    pen.use('timber',0x795f46).quad(peak,peak,b,a).beam(a,b,.08,.14);
    const p=feet[i],q=feet[(i+1)%4];
    pen.beam([p[0],top,p[2]],[q[0],top,q[2]],.14,.17)
  }
}
// The estate extract omits the shelter over water at the end of
// w1334010266 and the multipolygon for Dragonfly Pod on w547120303.
function wetlandHides(pen:Pen,w:World){
  hideRoof(pen,w,[[108.59,1.22,105.46],[108.45,1.22,107.95],[111.47,1.59,108.12],[111.61,1.59,105.63]]);
  // r7814064, outer w547120311. Match the two jambs to the corners of
  // the boardwalk. The closing edge of the floor is the open doorway.
  const floor:Pt[]=[[443.784,222.716],[444.7,222.1],[445.5,221.8],[446.2,221.7],
    [446.9,221.8],[447.7,222.6],[447.8,223.4],[447.7,223.9],[447.4,224.6],
    [447.1,225.1],[444.5,227.4],[443.9,227.8],[443.1,228],[442.5,227.9],
    [441.8,227.7],[441.1,226.9],[441.1,226],[441.4,225.1],[442.016,224.484]];
  const y=5.2,c:V=[444.5,y,224.9],peak:V=[444.5,y+3.8,224.9];
  w.addSurface(floor,y);
  for(let i=0;i<floor.length;i++){
    const [x,z]=floor[i],[u,v]=floor[(i+1)%floor.length];
    const a:V=[x,y,z],b:V=[u,y,v],at=(p:V,h:number):V=>[p[0],y+h,p[2]];
    pen.use('timber',0x91765c).tri(a,b,c).tri(at(a,-.18),at(b,-.18),at(c,-.18),true);
    pen.use('timber',0x56453b).beam(a,b,.09,.2);
    pen.box(x,y-.2,z,.1,2.85,.1);
    if(i%3===0)pen.pole(x,y-1.5,z,1.4,.11);
    const A=at(a,2.65),B=at(b,2.65);
    pen.use('timber',0x665143).quad(B,A,peak,peak).quad(A,B,peak,peak);
    pen.beam(A,B,.12,.14);
    if(i===floor.length-1){
      w.addPost(x,z,.075,y-.2,y+2.65);
      w.addPost(floor[0][0],floor[0][1],.075,y-.2,y+2.65);
      continue
    }
    w.addWall(floor[i],floor[i+1],y-.2,y+2.65,false);
    pen.use('timber',0x80664e);
    for(const h of [.18,.36,.54,.72,.9,1.08,2.16,2.34,2.52]){
      const p=at(a,h),q=at(b,h),r=at(b,h-.15),s=at(a,h-.15);
      pen.quad(p,q,r,s).quad(s,r,q,p)
    }
  }
}
/** Hip-roofed shelter with benches round a stone table. On a slope it has a solid base, `deep` metres to the bottom, in place of a sheet of paving. */
function pavilion(s:Site,pen:Pen,x:number,y:number,z:number,h:number,w:World,deep=0){const q=s.quarter(x,z),S=1.75,f=frame(x,y,z,h),top=[0x8f5642,0x4e7363,0x6f7f86,0x9a7a4c][q%4],post=[0xc9c4b6,0x5e6b68,0xb9b2a2][q%3];const fl=(a:number)=>pen.flat(f(-a,.04,-a),f(a,.04,-a),f(a,.04,a),f(-a,.04,a));if(deep)pen.use('concrete',0xaaa498).box(x,y-deep,z,HUT*2,deep,HUT*2,h);else{pen.use(COURT,0xaaa498,false);fl(S+.35)}
  for(const u of[-S,S])for(const v of[-S,S]){const a=f(u,0,v);pen.use('plastic',post).box(a[0],a[1]-.1,a[2],.2,2.65,.2,h);w.addPost(a[0],a[2],.15,y-1,y+2.6)}pen.use('metal',post);for(const e of[-S,S]){pen.beam(f(-S,2.62,e),f(S,2.62,e),.12,.16);pen.beam(f(e,2.62,-S),f(e,2.62,S),.12,.16)}
  pen.use('concrete',top);const E=S+.62,m=f(0,3.65,0),c=[f(-E,2.55,-E),f(E,2.55,-E),f(E,2.55,E),f(-E,2.55,E)];for(let i=0;i<4;i++){const a=c[i],b=c[(i+1)%4];pen.quad(a,b,m,m).quad([b[0],b[1]-.03,b[2]],[a[0],a[1]-.03,a[2]],[m[0],m[1]-.08,m[2]],[m[0],m[1]-.08,m[2]]);pen.tint(post);pen.beam([a[0],a[1]+.05,a[2]],[b[0],b[1]+.05,b[2]],.07,.16);pen.tint(top)}
  table(pen,f,h,x,z,w,y)}
/** Terrazzo table with four stools, a game board set in its top. */
function table(pen:Pen,f:F,h:number,x:number,z:number,w:World,y:number){pen.use('concrete',0xb9b3a6);pen.bar(f(0,0,0),f(0,.68,0),.14,.11,8);pen.bar(f(0,.68,0),f(0,.75,0),.5,.5,14,true);for(let i=0;i<4;i++){const a=i*Math.PI/2+.785,u=Math.cos(a)*.88,v=Math.sin(a)*.88;pen.bar(f(u,0,v),f(u,.43,v),.16,.19,8,true)}pen.use(FINE,0x55504a,false);for(let i=0;i<8;i++)for(let j=i&1;j<8;j+=2){const u=-.2+i*.05,v=-.2+j*.05;pen.flat(f(u,.757,v),f(u+.05,.757,v),f(u+.05,.757,v+.05),f(u,.757,v+.05))}void h;w.addPost(x,z,1.0,y-1,y+.8)}
function grill(pen:Pen,f:F,h:number,x:number,z:number,w:World,y:number){pen.use('concrete',0x9f9a8e);at(pen,f,h,0,0,0,1.1,.72,.75);pen.use('metal',0x2c2e2f);at(pen,f,h,0,.72,0,.8,.03,.5);w.addPost(x,z,.6,y-1,y+.8)}
function fountain(pen:Pen,f:F,h:number,x:number,z:number,w:World,y:number){pen.use('metal',0xb4b9ba);at(pen,f,h,0,0,0,.32,.9,.32);pen.tint(0x8f9596);at(pen,f,h,0,.9,.06,.4,.06,.46);w.addPost(x,z,.28,y-1,y+1)}
/** Car park barrier: cabinet, striped arm and card reader. About half stand open. */
function gate(s:Site,pen:Pen,x0:number,z0:number,i:number,w:World){const q=s.clear.way(x0,z0,false);if(!q||q.d>1.5)return;const h=q.h+(i%8?0:Math.PI),[c,n]=dir(h+Math.PI/2);let k=-(q.r+.3);let x=q.x+c*k,z=q.z+n*k;if(!s.clear.free(x,z,.18,undefined,.05)){k=-k;x=q.x+c*k;z=q.z+n*k;if(!s.clear.free(x,z,.18,undefined,.05))return}if(x<0||z<0||x>=512||z>=512)return;const y=s.y(x,z),e=k<0?1:-1,f=frame(x,y,z,h),L=Math.min(3.6,q.r*2-.3),up=hash('g'+i+s.seed)%2;pen.use('concrete',0xa9a59a,false);at(pen,f,h,0,0,-.4,.6,.13,2);pen.use('plastic',[0xb9803a,0x9a3f36,0xc9c9c4][s.quarter(x,z)%3]);at(pen,f,h,0,.13,0,.34,.95,.3);pen.tint(0x2c2f31);at(pen,f,h,0,1.08,0,.36,.05,.32);
  const a=up?1.35:0;for(let t=0;t<6;t++){const p=(d:number)=>f(e*Math.cos(a)*d,.96+Math.sin(a)*d,.2);pen.use('plastic',t&1?0xa83a30:0xdcdad2);pen.beam(p(.1+L*t/6),p(.1+L*(t+1)/6),.05,.09)}pen.use('metal',0x7d8486);const g=f(0,.13,-1.1);pen.pole(g[0],g[1],g[2],1.05,.04,.04,6);pen.use('plastic',0x35566f);at(pen,f,h,0,1.1,-1.1,.24,.36,.18);w.addPost(x,z,.3,y-1,y+1.1)}
void sign;
