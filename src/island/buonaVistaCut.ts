import {deckFaces,type Cut} from './cutDeck';
import * as T from 'three';
import {clamp,inPoly,lerp,offsetLine,segDist} from '../core/geo';
import type {Pt,Road} from '../core/types';
import type {Batcher} from '../core/batch';
import type {World} from '../core/world';
import type {RawTile} from './format';
import {Pen} from './pen';
import {flight} from './street';
import {gridHeight} from './terrain';

/* The Rail Corridor below North Buona Vista Road (w760898054) and Commonwealth Avenue (w760898056). The height survey has both roads for
   the ground, so their lanes, kerbs, paint, lamps and traffic already stand where they should and stay there. The trail is cut in below
   them, and a slab at the height of the old ground carries each road over it. Four tiles meet beside the first crossing.
   World metres, except where it says tile. */
type Bed={p:[number,number,number][];flat:number;x0:number;x1:number;z0:number;z1:number};
const REACH=14;
const bed=(flat:number,...p:Bed['p']):Bed=>({p,flat,x0:Math.min(...p.map(q=>q[0]))-REACH,x1:Math.max(...p.map(q=>q[0]))+REACH,
  z0:Math.min(...p.map(q=>q[1]))-REACH,z1:Math.max(...p.map(q=>q[1]))+REACH});
/** Down 5.5 % through the wood, 3.7 m below the roads, then nearly level to the cutting at North Buona Vista Link (railCorridor.ts).
    With a flat bed 9 m wide and 45 degree banks the cutting ends where the two mapped pavement bridges do, 8 m from the trail. */
const trail=bed(4.5,[-7225.1,-2725.7,18.75],[-7212.82,-2679.17,16.13],[-7200.95,-2636.93,13.74],[-7196.7,-2619.65,12.75],[-7183.05,-2564.3,12.45],
  [-7181.07,-2556.27,12.4],[-7175.44,-2535.49,12.27],[-7174.86,-2532.45,12.25],[-7156.59,-2486.15,11.91],[-7155.02,-2476.81,11.85],
  [-7151.99,-2468.03,11.8],[-7136.88,-2419.21,11.49],[-7130.72,-2403.01,11.38],[-7122.16,-2382.81,11.25],[-7114.66,-2368.4,11.15]);
/** The paths that join it: the access from Buona Vista (w760890348), and three at one node south of Commonwealth Avenue. */
const joins=[
  bed(2,[-7212.82,-2679.17,16.13],[-7221.8,-2677.3,17.2],[-7220,-2667.3,18.3]),
  bed(2,[-7152,-2468,11.8],[-7156.3,-2472,12.5],[-7164.6,-2475.6,13.6],[-7175.8,-2478.1,14.8]),
  bed(2,[-7152,-2468,11.8],[-7164,-2455.1,13.7],[-7168,-2451.2,14.2]),
  bed(2,[-7152,-2468,11.8],[-7148.6,-2466.7,12.1],[-7133.1,-2445.1,14.6])
];
/** The steps between the roads (w1184462419) from the trail to a landing that reaches the lawn, and the bed that keeps the bank below them. */
const stair:[number,number,number][]=[[-7173,-2535.6,12.27],[-7164.3,-2536.9,16.05],[-7159.2,-2538.3,16.02]];
const below=bed(2.4,[-7173,-2535.6,11.9],[-7167,-2536.5,14]);
const beds=[trail,...joins,below];
/** The two pavement bridges beside North Buona Vista Road, north end first. They have decks and railings of their own. */
const pavements:[Pt,Pt][]=[[[-7190.7,-2628.6],[-7205.1,-2586.3]],[[-7177.6,-2573.3],[-7186.9,-2547.6]]];
/** The slabs. Where they pass over the trail their edges follow the pavement bridges, then the outer railings along Commonwealth Avenue.
    At each end of a bridge the edge steps round the pavement that leads onto it. Elsewhere they only have to clear the cutting. */
const slabs:Pt[][]=[
  [[-7208.4,-2572.6],[-7189.63,-2627.71],[-7192.47,-2628.68],[-7188.5,-2638.7],[-7185.4,-2650],[-7160,-2650],[-7160,-2585],[-7176.17,-2572.25],
    [-7178.99,-2573.27],[-7187.95,-2548.51],[-7184.6,-2547.3],[-7185,-2537.5],[-7215,-2537.5]],
  [[-7190,-2536.6],[-7178.1,-2532.25],[-7168.1,-2528.6],[-7157,-2524.6],[-7140,-2518],[-7136.1,-2477.5],[-7168.1,-2488.8],[-7176.8,-2491.9],[-7194.2,-2495.4]]
];
/** The surveyed railings along the north edge at Commonwealth Avenue reach from here to here. The south edge has one all along. */
const RAILED=[-7178.5,-7157.1];
/** Half the clear width between the abutments, and the ground dug out below a slab: the 4 m grid needs the margin. */
const HALF=4,DUG=9;
/** Thickness of the slab, and how far from its edge the tile's own ground keeps the old height. */
const SLAB=.7,MARGIN=6;

function off(b:Bed,x:number,z:number){
  let d=1e9,h=0;
  for(let k=1;k<b.p.length;k++){
    const [ax,az,ay]=b.p[k-1],[bx,bz,by]=b.p[k],dx=bx-ax,dz=bz-az;
    const t=clamp(((x-ax)*dx+(z-az)*dz)/(dx*dx+dz*dz),0,1),e=Math.hypot(x-ax-dx*t,z-az-dz*t);
    if(e<d){d=e;h=lerp(ay,by,t)}
  }
  return{d,h}
}
/** The trail bed at a place, and how far away the trail is. */
export const buonaVistaTrail=(x:number,z:number)=>off(trail,x,z);
/** Under, or on, one of the two roads? */
export const underBuonaVista=(x:number,z:number)=>slabs.some(p=>inPoly(x,z,p));
const nearSlab=(x:number,z:number)=>slabs.some(p=>inPoly(x,z,p)||p.some((a,k)=>segDist(x,z,a,p[(k+1)%p.length])<MARGIN));
const here=(x:number,z:number)=>x>-7245&&x<-7095&&z>-2745&&z<-2355;
const mine=(i:number,j:number)=>(i===-15||i===-14)&&(j===-6||j===-5);
/** The cutting in the open. */
function open(x:number,z:number,y:number){
  for(const b of beds){
    if(x<b.x0||x>b.x1||z<b.z0||z>b.z1)continue;
    const {d,h}=off(b,x,z);
    if(d<REACH)y=Math.min(y,h+Math.max(0,d-b.flat))
  }
  return y
}

type Heights=(u:number,v:number,y:number)=>number;
/** For the tile's own ground, which roads, paint and lamps stand on: only the cutting away from the slabs, which take their height from it.
    `then` is what else changes this tile. Two tiles that agree at their seam still do. */
export function buonaVistaBed(i:number,j:number,then?:Heights):Heights|undefined{
  if(!mine(i,j))return then;
  return (u,v,y)=>{
    if(then)y=then(u,v,y);
    const x=u+i*512,z=v+j*512;
    return here(x,z)&&!nearSlab(x,z)?open(x,z,y):y
  }
}

/** Seats what the survey has on the pavement bridges, and paints the trail between and beyond the tunnels, where the map says layer -1. */
export function buonaVistaStreet(t:RawTile,roads:Road[]){
  if(!mine(t.i,t.j))return;
  for(const r of roads)if(r.id==='w760898055'||r.id==='w760898057')r.layer=0;
  // The mapped path starts just inside the south portal, and the railing above it would open for it. Start it outside.
  const start:Pt=[-7156.2-t.i*512,-2483.6-t.j*512];
  for(const r of roads)if(r.id==='w760898057'&&t.j===-5)r.pts[0]=start;
  for(const r of t.r??[])if(r.id==='w760898057'&&t.j===-5){r.p=r.p.slice();r.p[0]=Math.round(start[0]*10);r.p[1]=Math.round(start[1]*10)}
  if(t.i!==-15)return;
  const move=(x:number,z:number,u:number,v:number)=>{
    const p=t.lamp??[];
    for(let k=0;k<p.length;k+=2)if(p[k]===x&&p[k+1]===z){p[k]=u;p[k+1]=v}
  };
  // One lamp stood over the middle of the trail. The kerb side of the bridge carries it.
  if(t.j===-6)move(4840,4556,4868,4566);
  // This railing runs down the middle of the east bridge, which has one on either side. Keep its start on the pavement before the bridge.
  t.rail=t.rail?.flatMap(p=>{
    const id=p.join();
    return id==='5048,4915,5037,4945,4979,5120'?[p.slice(0,4)]:id==='4979,0,4933,137'?[]:[p]
  })
}

/** Digs the drawn and walked ground `H` out below the roads and closes the holes with slabs at the height it had. */
export function buonaVistaLid(i:number,j:number,H:Float32Array,b:Batcher,w:World):Cut|undefined{
  if(!mine(i,j))return;
  const X=i*512,Z=j*512,was=H.slice(),dug=new Uint8Array(129*129);
  for(let v=0;v<=128;v++)for(let u=0;u<=128;u++){
    const x=u*4+X,z=v*4+Z,p=v*129+u;
    if(!here(x,z))continue;
    if(underBuonaVista(x,z)){
      const {d,h}=off(trail,x,z);
      if(d<DUG)H[p]=Math.min(H[p],h)
    }else H[p]=open(x,z,H[p]);
    if(was[p]-H[p]>.001)dug[p]=1
  }
  const own=([u,v]:Pt)=>u>=0&&v>=0&&u<512&&v<512,tile=([x,z]:Pt):Pt=>[x-X,z-Z];
  const y=(u:number,v:number)=>gridHeight(was,clamp(u,0,512),clamp(v,0,512)),ground=(u:number,v:number)=>gridHeight(H,clamp(u,0,512),clamp(v,0,512));
  const covered=(u:number,v:number)=>{
    const p=Math.min(127,Math.floor(v/4))*129+Math.min(127,Math.floor(u/4));
    return !!(dug[p]||dug[p+1]||dug[p+129]||dug[p+130])
  };
  const {cover,soffit}=deckFaces(slabs.map(s=>s.map(tile)),(u,v)=>here(u+X,v+Z)&&covered(u,v),y,SLAB);
  const solid=(pos:number[],colour:number)=>{
    if(!pos.length)return;
    const g=new T.BufferGeometry();
    g.setAttribute('position',new T.Float32BufferAttribute(pos,3));
    g.computeVertexNormals();
    b.add(g,'concrete',colour)
  };
  // Both faces, so that neither the bank behind nor the road above shows through.
  const faces:number[]=[],pen=new Pen();
  const wall=(a:Pt,c:Pt,a0:number,a1:number,c0:number,c1:number)=>faces.push(
    a[0],a0,a[1],a[0],a1,a[1],c[0],c1,c[1],a[0],a0,a[1],c[0],c1,c[1],c[0],c0,c[1],
    a[0],a0,a[1],c[0],c1,c[1],a[0],a1,a[1],a[0],a0,a[1],c[0],c0,c[1],c[0],c1,c[1]);
  // The edge of a slab is a beam over the trail and a retaining wall beside it.
  slabs.forEach((slab,road)=>slab.forEach((a,k)=>{
    const c=slab[(k+1)%slab.length],l=Math.hypot(c[0]-a[0],c[1]-a[1]),n=Math.ceil(l),nx=(c[1]-a[1])/l*.7,nz=-(c[0]-a[0])/l*.7;
    for(let q=0;q<n;q++){
      const x=lerp(a[0],c[0],(q+.5)/n),z=lerp(a[1],c[1],(q+.5)/n),m=tile([x,z]);
      if(!own(m)||!here(x,z)||!covered(...m))continue;
      const p=tile([lerp(a[0],c[0],q/n),lerp(a[1],c[1],q/n)]),r=tile([lerp(a[0],c[0],(q+1)/n),lerp(a[1],c[1],(q+1)/n)]);
      const over=off(trail,x,z).d<HALF,hy=y(...m),low=Math.min(...[-1,1].map(s=>ground(m[0]+nx*s,m[1]+nz*s)));
      if(hy-low<.3)continue;
      const foot=(e:Pt)=>over?y(...e)-SLAB:Math.min(low,ground(...e))-.4;
      wall(p,r,foot(p),y(...p),foot(r),y(...r));
      // The pavement bridges lead on and off the slab here, behind railings of their own.
      const bridge=!road&&pavements.some(([e,f])=>segDist(x,z,e,f)<1.8);
      w.addWall(p,r,Math.min(foot(p),foot(r)),hy+(bridge?0:1.1),!over);
      if(bridge||hy-low<.6||road&&(k>3||x>RAILED[0]&&x<RAILED[1]))continue;
      pen.use('metal',0x8f9495);
      for(const h of [1.1,.6,.15])pen.bar([p[0],y(...p)+h,p[1]],[r[0],y(...r)+h,r[1]],h>1?.03:.018);
      pen.pole(p[0],y(...p),p[1],1.1,.025)
    }
  }));
  // Abutments and floor, a metre at a time so that they end at the slant of the edges.
  const fine:Pt[]=[],hs:number[]=[];
  for(let k=1;k<trail.p.length;k++){
    const a=trail.p[k-1],c=trail.p[k],n=Math.ceil(Math.hypot(c[0]-a[0],c[1]-a[1]));
    for(let q=k>1?1:0;q<=n;q++){fine.push([lerp(a[0],c[0],q/n)-X,lerp(a[1],c[1],q/n)-Z]);hs.push(lerp(a[2],c[2],q/n))}
  }
  // Near the mouths the ground already climbs at the walls. In strips the middle of the floor stays on the bed.
  const across=[-HALF,-3,-2,-1.25,1.25,2,3,HALF].map(s=>offsetLine(fine,s)),sides=[across[0],across[7]],kerbs=across.slice(3,5);
  const slab:number[]=[],path:number[]=[];
  const under=(p:Pt)=>underBuonaVista(p[0]+X,p[1]+Z);
  const floor=(pos:number[],[L,R]:Pt[][],k:number,up:number)=>{
    const h=(e:Pt,s:number)=>Math.max(hs[s],ground(...e))+up,[a,c,e,f]=[L[k-1],L[k],R[k-1],R[k]];
    const ay=h(a,k-1),cy=h(c,k),ey=h(e,k-1),fy=h(f,k);
    pos.push(a[0],ay,a[1],e[0],ey,e[1],f[0],fy,f[1],a[0],ay,a[1],f[0],fy,f[1],c[0],cy,c[1])
  };
  for(let k=1;k<fine.length;k++){
    const m:Pt=[(fine[k-1][0]+fine[k][0])/2,(fine[k-1][1]+fine[k][1])/2];
    if(own(m))for(const s of sides){
      const a=s[k-1],c=s[k];
      if(!under(a)&&!under(c))continue;
      const ends=[a,c].map(e=>y(...e)-SLAB);
      wall(a,c,hs[k-1]-.5,ends[0],hs[k]-.5,ends[1]);
      w.addWall(a,c,Math.min(hs[k-1],hs[k])-.5,Math.max(...ends),true)
    }
    if(!own(m))continue;
    if(under(m))for(let n=1;n<across.length;n++)floor(slab,across.slice(n-1,n+1),k,.03);
    // The painted trail stops where the mapped tunnels begin.
    if(tunnelled(m[1]+Z))floor(path,kerbs,k,.05)
  }
  solid(soffit,0x8a8a87);solid(faces,0x9d998f);solid(slab,0x77756f);solid(path,0xa8a49a);
  if(own(tile([stair[0][0],stair[0][1]])))for(let k=1;k<stair.length;k++){
    const [ax,az,ay]=stair[k-1],[cx,cz,cy]=stair[k];
    flight(pen,w,ground,tile([ax,az]),tile([cx,cz]),ay,cy,2,false)
  }
  pen.flush(b);
  return{cover,clear:(u,v)=>{
    const x=u+X,z=v+Z;
    return !here(x,z)||!(underBuonaVista(x,z)&&covered(u,v))&&off(trail,x,z).d>=3&&stepsAway(x,z)>=2.2
  }}
}
const stepsAway=(x:number,z:number)=>Math.min(...stair.slice(1).map(([a,b],k)=>segDist(x,z,[stair[k][0],stair[k][1]],[a,b])));
const tunnelled=(z:number)=>z>-2637&&z<-2556.2||z>-2532.5&&z<-2483.5;

/** Nothing grows on the trail or in the dark below the roads. `code` has a square metre of the tile to each number, 5 is paved. */
export function buonaVistaSoil(i:number,j:number,{code,lawn}:{code:Uint8Array;lawn:Uint8Array}){
  if(!mine(i,j))return;
  for(let v=0;v<512;v++)for(let u=0;u<512;u++){
    const x=u+.5+i*512,z=v+.5+j*512;
    if(!here(x,z))continue;
    const {d}=off(trail,x,z);
    if(d<1.6&&tunnelled(z)||d<DUG+4&&underBuonaVista(x,z)||stepsAway(x,z)<1.6){code[v*512+u]=5;lawn[v*512+u]=0}
  }
}
