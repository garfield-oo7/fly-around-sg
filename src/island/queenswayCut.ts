import {deckFaces,type Cut} from './cutDeck';
import * as T from 'three';
import {clamp,inPoly,lerp,offsetLine,segDist} from '../core/geo';
import type {Pt} from '../core/types';
import type {Batcher} from '../core/batch';
import {gridHeight} from './terrain';

/* The Rail Corridor below the junction of Queensway and Portsdown Avenue, one mapped tunnel (w123430137). The height survey has the
   junction for the ground, so its roads, kerbs, paint, lamps and traffic already stand where they should. They stay there. The trail is cut
   in below them, and a lid at the height of the old ground carries the junction over it.
   Everything here is in world metres, except where it says tile. */
const I=-13,J=-2,NORTH=-3;
type Bed=[number,number,number][];
/** The trail bed: level in the north cutting, then down 2 % to the land south of the junction. */
const trail:Bed=[[-6390.5,-1089.4,17.3],[-6381.28,-1074.38,17.4],[-6369.6,-1037.6,17.4],[-6364.32,-1009.26,17.4],[-6358.6,-950,17.4],
  [-6351.92,-880.05,15.9],[-6351.5,-855.7,15.9],[-6351.6,-838,15.7]];
/** Queensway Park Connector comes down to the trail. */
const connector:Bed=[[-6351.5,-855.7,15.9],[-6347.2,-856.9,15.9],[-6336.8,-859.8,16.6],[-6326.7,-860.1,17.26]];
/** The edge of the junction's deck. The north, west and south sides are the surveyed walls. The east side only has to clear the cutting. */
const deck:Pt[]=[[-6347.1,-1024],[-6349.5,-1012.2],[-6350.1,-1010.7],[-6354.7,-1003.1],[-6355.4,-1001.7],[-6357.5,-992.6],[-6356.7,-981.9],
  [-6356.9,-980.4],[-6358.9,-972.8],[-6362.1,-961.5],[-6367.5,-945.7],[-6369.9,-938.2],[-6371.5,-934.1],[-6374.4,-927.3],[-6380.9,-912.8],
  [-6390.7,-893.7],[-6400,-850],[-6369.1,-864.6],[-6364.3,-872.7],[-6362.8,-874.8],[-6361.3,-876.6],[-6359.3,-878.5],[-6357.6,-879.9],
  [-6355.8,-881.1],[-6354.2,-882.1],[-6352.6,-882.9],[-6350.9,-883.6],[-6349.2,-884.2],[-6347.4,-884.7],[-6345.6,-885],[-6343.8,-885.2],
  [-6340.3,-885.2],[-6336.7,-884.8],[-6333.3,-883.9],[-6329.7,-885.3],[-6310,-885.3],[-6310,-1024]];
/** Half the clear width between the abutments. */
export const HALF=4.5;
/** Ground this far from the trail is dug out below the deck. The 4 m grid needs the margin beyond the abutments. */
const DUG=9.5;
/** Half the flat bed in the open, wide enough for the 4 m grid to leave the path itself level. The banks rise at 45 degrees. */
const FLAT=7.2;
const SLAB=.6;

function off(bed:Bed,x:number,z:number){
  let d=1e9,h=0;
  for(let k=1;k<bed.length;k++){
    const [ax,az,ay]=bed[k-1],[bx,bz,by]=bed[k],dx=bx-ax,dz=bz-az;
    const t=clamp(((x-ax)*dx+(z-az)*dz)/(dx*dx+dz*dz),0,1),e=Math.hypot(x-ax-dx*t,z-az-dz*t);
    if(e<d){d=e;h=lerp(ay,by,t)}
  }
  return{d,h}
}
/** The trail bed at a place, and how far away the trail is. */
export const queenswayTrail=(x:number,z:number)=>off(trail,x,z);
/** Is this under, or on, the junction? */
export const underQueensway=(x:number,z:number)=>inPoly(x,z,deck);
const nearDeck=(x:number,z:number)=>inPoly(x,z,deck)||deck.some((a,k)=>segDist(x,z,a,deck[(k+1)%deck.length])<6);
function open(x:number,z:number,y:number){
  for(const [bed,flat] of [[trail,FLAT],[connector,3]] as const){
    const {d,h}=off(bed,x,z);
    y=Math.min(y,h+Math.max(0,d-flat))
  }
  return y
}
const here=(x:number,z:number)=>x>-6420&&x<-6310&&z>-1115&&z<-815;

type Heights=(u:number,v:number,y:number)=>number;
/** For the tile's own ground, which roads, paint and lamps stand on: only the cutting in the open. Around the deck the old ground stays, as the
    deck takes its height from it. `then` is what else changes this tile. Two tiles that agree at their seam still do. */
export function queenswayBed(i:number,j:number,then?:Heights):Heights|undefined{
  if(i!==I||j!==J&&j!==NORTH)return then;
  return (u,v,y)=>{
    if(then)y=then(u,v,y);
    const x=u+i*512,z=v+j*512;
    // At the refuge island the survey puts almost the entire fall in one four-metre cell.
    // Spread it between the measured heights on either side, blending back at the verges.
    if(z>-904&&z< -892&&Math.abs(x+6348)<12){
      const mix=Math.min(1,(-892-z)/4,(z+904)/4,(12-Math.abs(x+6348))/8);
      return lerp(y,lerp(20.9,19.66,(z+904)/12),mix)
    }
    return here(x,z)&&!nearDeck(x,z)?open(x,z,y):y
  }
}

interface Walls{addWall(a:Pt,b:Pt,y0:number,y1:number,cam:boolean):void}
/** Digs the drawn and walked ground `H` out below the junction and closes the hole with a deck at the height it had. */
export function queenswayLid(i:number,j:number,H:Float32Array,b:Batcher,w:Walls):Cut|undefined{
  if(i!==I||j!==J&&j!==NORTH)return;
  const X=i*512,Z=j*512,was=H.slice(),dug=new Uint8Array(129*129);
  for(let v=0;v<=128;v++)for(let u=0;u<=128;u++){
    const x=u*4+X,z=v*4+Z,p=v*129+u;
    if(!here(x,z))continue;
    if(underQueensway(x,z)){
      const {d,h}=off(trail,x,z);
      if(d<DUG)H[p]=Math.min(H[p],h)
    }else H[p]=open(x,z,H[p]);
    if(was[p]-H[p]>.001)dug[p]=1
  }
  const nearTrail=(x:number,z:number)=>off(trail,x,z).d<3;
  if(j===NORTH)return{clear:(u,v)=>!nearTrail(u+X,v+Z)};
  const edge=deck.map(([x,z]):Pt=>[x-X,z-Z]),line=trail.map(([x,z]):Pt=>[x-X,z-Z]);
  const y=(u:number,v:number)=>gridHeight(was,clamp(u,0,512),clamp(v,0,512)),ground=(u:number,v:number)=>gridHeight(H,u,v);
  const covered=(u:number,v:number)=>{
    const p=Math.floor(v/4)*129+Math.floor(u/4);
    return !!(dug[p]||dug[p+1]||dug[p+129]||dug[p+130])
  };
  const under=(u:number,v:number)=>underQueensway(u+X,v+Z),bed=(u:number,v:number)=>off(trail,u+X,v+Z);
  const {cover,soffit}=deckFaces([edge],(u,v)=>here(u+X,v+Z)&&covered(u,v),y,SLAB);
  const solid=(pos:number[],colour:number)=>{
    const g=new T.BufferGeometry();
    g.setAttribute('position',new T.Float32BufferAttribute(pos,3));
    g.computeVertexNormals();
    b.add(g,'concrete',colour)
  };
  solid(soffit,0x8a8a87);
  // Both faces, so that neither the bank behind nor the road above shows through.
  const wall=(pos:number[],a:Pt,c:Pt,a0:number,a1:number,c0:number,c1:number)=>pos.push(
    a[0],a0,a[1],a[0],a1,a[1],c[0],c1,c[1],a[0],a0,a[1],c[0],c1,c[1],c[0],c0,c[1],
    a[0],a0,a[1],c[0],c1,c[1],a[0],a1,a[1],a[0],a0,a[1],c[0],c0,c[1],c[0],c1,c[1]);
  // The deck's edge is a beam over the trail and a retaining wall beside it.
  const faces:number[]=[];
  edge.forEach((a,k)=>{
    const c=edge[(k+1)%edge.length],l=Math.hypot(c[0]-a[0],c[1]-a[1]),n=Math.ceil(l),nx=(c[1]-a[1])/l*.7,nz=-(c[0]-a[0])/l*.7;
    for(let q=0;q<n;q++){
      const p:Pt=[lerp(a[0],c[0],q/n),lerp(a[1],c[1],q/n)],r:Pt=[lerp(a[0],c[0],(q+1)/n),lerp(a[1],c[1],(q+1)/n)];
      const m:Pt=[(p[0]+r[0])/2,(p[1]+r[1])/2];
      if(!here(m[0]+X,m[1]+Z)||!covered(...m))continue;
      const over=bed(...m).d<HALF,hy=y(...m);
      const low=Math.min(...[-1,1].map(s=>ground(m[0]+nx*s,m[1]+nz*s)));
      if(hy-low<.3)continue;
      const foot=(e:Pt)=>over?y(...e)-SLAB:Math.min(low,ground(...e))-.4;
      wall(faces,p,r,foot(p),y(...p),foot(r),y(...r));
      w.addWall(p,r,Math.min(foot(p),foot(r)),hy+1.1,!over)
    }
  });
  // Abutments and floor, a metre at a time so that they end at the slant of the deck's edge.
  const fine:Pt[]=[],hs:number[]=[];
  for(let k=1;k<line.length;k++){
    const a=line[k-1],c=line[k],n=Math.ceil(Math.hypot(c[0]-a[0],c[1]-a[1]));
    for(let q=k>1?1:0;q<=n;q++){fine.push([lerp(a[0],c[0],q/n),lerp(a[1],c[1],q/n)]);hs.push(lerp(trail[k-1][2],trail[k][2],q/n))}
  }
  const floor=(pos:number[],L:Pt[],R:Pt[],k:number,up:number)=>{
    const a=L[k-1],c=L[k],e=R[k-1],f=R[k],h=hs[k-1]+up,g=hs[k]+up;
    pos.push(a[0],h,a[1],e[0],h,e[1],f[0],g,f[1],a[0],h,a[1],f[0],g,f[1],c[0],g,c[1])
  };
  const slab:number[]=[],path:number[]=[],sides=[-HALF,HALF].map(s=>offsetLine(fine,s)),kerbs=[-1.5,1.5].map(s=>offsetLine(fine,s));
  for(let k=1;k<fine.length;k++){
    for(const s of sides){
      const a=s[k-1],c=s[k];
      if(!under(...a)&&!under(...c))continue;
      const ends=[a,c].map(e=>y(...e)-SLAB);
      wall(faces,a,c,hs[k-1]-.5,ends[0],hs[k]-.5,ends[1]);
      w.addWall(a,c,Math.min(hs[k-1],hs[k])-.5,Math.max(...ends),true)
    }
    const m:Pt=[(fine[k-1][0]+fine[k][0])/2,(fine[k-1][1]+fine[k][1])/2];
    if(under(...m))floor(slab,sides[0],sides[1],k,.03);
    // The paint of the trail stops where the mapped tunnel begins.
    const z=m[1]+Z;
    if(z>-1009.5&&z<-879.5)floor(path,kerbs[0],kerbs[1],k,.05)
  }
  solid(faces,0x9d998f);solid(slab,0x77756f);solid(path,0xa8a49a);
  return{cover,clear:(u,v,r)=>{
    if(!here(u+X,v+Z))return true;
    if(nearTrail(u+X,v+Z)||under(u,v)&&covered(u,v))return false;
    // A tree rooted on the bank at the portal can reach through the ceiling.
    return !nearDeck(u+X,v+Z)||bed(u,v).d>HALF+r
  }}
}

/** Nothing grows on the trail or in the dark below the deck. `code` has a square metre of the tile to each number, 5 is paved. */
export function queenswaySoil(i:number,j:number,{code,lawn}:{code:Uint8Array;lawn:Uint8Array}){
  if(i!==I||j!==J)return;
  for(let v=0;v<200;v++)for(let u=250;u<350;u++){
    const x=u+.5+i*512,z=v+.5+j*512,{d}=off(trail,x,z);
    if(z>-1009.5&&z<-879.5&&d<1.8||d<DUG+4&&underQueensway(x,z)){code[v*512+u]=5;lawn[v*512+u]=0}
  }
}
