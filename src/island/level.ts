import {canalBanks,simeiGrade,tampinesGrade} from './bedokPIE';
import {ordBanks} from './ord';
import {batokBank} from './batokCanal';
import {dewBank} from './dewCrossing';
import {cityLanding} from './cityPlaza';
import {woodlandsGrade} from './woodlandsStation';
import {houses,strand} from './strand';import type {RegionData,TerrainData} from '../core/types';import {clamp,segDist,smooth} from '../core/geo';import {OPEN} from './pools';import {lakeside} from '../core/ground';
import {tengahYard} from './tengah';
import {springleafBank} from './springleaf';
import {coneyBank} from './coneyWalks';
const EDGE=96,CELL=4,N=(512+EDGE*2)/CELL+1;
/** Roads are built level from side to side, and the 30 m height survey is not. Gives a finer grid for one tile in which every road takes the
    averaged height of its own centreline, eased into the land beside it. Depends only on what lies within 24 m, so neighbouring tiles agree. */
export function levelled(T:TerrainData,d:RegionData,ox=0,oz=0):Levelled{
  const at=(x:number,z:number)=>{const u=clamp((x-T.x0)/T.cell,0,T.nx-1.001),v=clamp((z-T.z0)/T.cell,0,T.nz-1.001),i=Math.floor(u),j=Math.floor(v),f=u-i,g=v-j,k=j*T.nx+i,H=T.heights;let s=0,w=0;
    const a=H[k],b=H[k+1],c=H[k+T.nx],d=H[k+T.nx+1];
    if(a>.5){const q=(1-f)*(1-g);s+=a*q;w+=q}
    if(b>.5){const q=f*(1-g);s+=b*q;w+=q}
    if(c>.5){const q=(1-f)*g;s+=c*q;w+=q}
    if(d>.5){const q=f*g;s+=d*q;w+=q}
    return w>0?s/w:0};
  const mid=(x:number,z:number)=>{let s=0,w=0;
    const a=at(x,z),b=at(x+13,z),c=at(x-13,z),e=at(x,z+13),f=at(x,z-13);
    if(a>.5){s+=a;w++}if(b>.5){s+=b;w++}if(c>.5){s+=c;w++}if(e>.5){s+=e;w++}if(f>.5){s+=f;w++}
    return w?s/w:0};
  const H=new Float32Array(N*N),D=new Float32Array(N*N).fill(1e9),Q=new Float32Array(N*N*2);for(let b=0;b<N;b++)for(let a=0;a<N;a++)H[b*N+a]=at(a*CELL-EDGE,b*CELL-EDGE);
  for(const r of d.roads){if(r.bridge||r.tunnel||(r.layer??0)<0||r.pts.length<2||/^(footway|path|steps|corridor|cycleway|pedestrian|track|bridleway)$/.test(r.cls))continue;const half=(r.width||6)/2,far=half+11,far2=far*far*(1+8*Number.EPSILON);
    for(let n=1;n<r.pts.length;n++){const[x1,z1]=r.pts[n-1],[x2,z2]=r.pts[n],dx=x2-x1,dz=z2-z1,l=dx*dx+dz*dz;if(l<.01)continue;
      const a0=Math.max(0,Math.ceil((Math.min(x1,x2)-far+EDGE)/CELL)),a1=Math.min(N-1,Math.floor((Math.max(x1,x2)+far+EDGE)/CELL)),b0=Math.max(0,Math.ceil((Math.min(z1,z2)-far+EDGE)/CELL)),b1=Math.min(N-1,Math.floor((Math.max(z1,z2)+far+EDGE)/CELL));
      for(let b=b0;b<=b1;b++)for(let a=a0;a<=a1;a++){const x=a*CELL-EDGE,z=b*CELL-EDGE,t=clamp(((x-x1)*dx+(z-z1)*dz)/l,0,1),px=x1+dx*t,pz=z1+dz*t,rx=x-px,rz=z-pz;
        // Keep division and hypot for ties and points within rounding error of the cutoff.
        if(rx*rx+rz*rz>far2)continue;
        const e=Math.hypot(rx,rz)-half,o=b*N+a;if(e<11&&e<D[o]){D[o]=e;Q[o*2]=px;Q[o*2+1]=pz}}}}
  const active=new Int32Array(N*N);let count=0;
  for(let o=0;o<N*N;o++)if(D[o]<11&&H[o]>.5){
    const h=mid(Q[o*2],Q[o*2+1]);if(h>.5)H[o]+=(h-H[o])*(1-smooth(2.5,11,D[o]));
    if(D[o]<3&&H[o]>.5&&o>=N&&o<N*(N-1)&&o%N!==0&&o%N!==N-1)active[count++]=o}
  // Smooth the four grid points just outside the PIE's outer lanes under the CTE.
  if(ox===512&&oz===-5120)for(const [x,z] of [[212,116],[224,120],[160,72],[164,72]]){
    const o=(z+EDGE)/CELL*N+(x+EDGE)/CELL;
    if(D[o]>=3&&D[o]<4&&H[o]>.5)active[count++]=o
  }
  // Only a mean of five heights above .5 can replace a height, so the active set stays fixed.
  let A=H,B2=new Float32Array(H);
  for(let r=0;r<10;r++){
    for(let i=0;i<count;i++){const o=active[i],l=A[o-1],q=A[o+1],u=A[o-N],v=A[o+N];B2[o]=l>.5&&q>.5&&u>.5&&v>.5?(A[o]+l+q+u+v)*.2:A[o]}
    const t=A;A=B2;B2=t}
  if(ox===9216&&(oz===-6144||oz===-5632))canalBanks(A,oz,N,CELL,EDGE);
  batokBank(A,ox,oz,N,CELL,EDGE);
  dewBank(A,ox,oz,N,CELL,EDGE);
  // Meet the two southbound CTE ramps across the outer wheel tracks.
  if(ox===512&&oz===-5120){
    for(const [x,z,h] of [[200,244,11.97],[204,244,11.97],[216,244,11.38],[216,248,11.39]]){
      const o=(z+EDGE)/CELL*N+(x+EDGE)/CELL;
      A[o]=Math.max(A[o],h)
    }
  }
  // The north connector dips below Sungei Lanchar at the bridge mouth.
  if(ox===-15360&&oz===-6656){
    // The covered walk meets the cycleway on the north bank.
    for(const x of [364,368])A[(276+EDGE)/CELL*N+(x+EDGE)/CELL]=4.95;
    for(let z=316;z<=340;z+=CELL)for(let x=168;x<=188;x+=CELL){
      const o=(z+EDGE)/CELL*N+(x+EDGE)/CELL;
      A[o]+=Math.max(0,4.05-A[o])*(1-smooth(5,13,Math.hypot(x-178,z-328)))
    }
    // The cycleways and both carriageways share the south abutment.
    for(let z=300;z<=308;z+=CELL)for(let x=364;x<=392;x+=CELL){
      const o=(z+EDGE)/CELL*N+(x+EDGE)/CELL;
      A[o]=Math.max(A[o],z===300?4.03:z===304?3.99:3.97)
    }
  }
  // The two decks share a narrow landing. Grade both sides of the
  // footway without carrying the service road crossfall into it.
  if(ox===-12800&&oz===-8704){
    for(const [x,z,h] of [
      [368,216,18.36],[364,216,18.56],[360,216,17.82],
      [372,220,18.34],[364,220,18.11],[372,224,18.71],
      [360,228,20.28],[356,232,21.19],[364,232,20.92],
      [364,236,21.38]
    ])A[(z+EDGE)/CELL*N+(x+EDGE)/CELL]=h
  }
  if(ox===9728&&oz===-6656)simeiGrade(A,N,CELL,EDGE);
  if(ox===10240&&oz===-6656)tampinesGrade(A,N,CELL,EDGE);
  clarkeQuay(A,ox,oz);
  woodlandsGrade(A,ox,oz,N,CELL,EDGE);
  artSchoolCourt(A,ox,oz);
  portsdown(A,ox,oz);
  // International Road. Meet both bridge ends across the full carriageways
  // and sidewalks, easing back into the approaches clear of the canal.
  if(ox===-16896&&oz===-5120){
    for(let z=372;z<=412;z+=CELL)for(let x=72;x<=136;x+=CELL){
      if(x>88&&x<112)continue;
      const o=(z+EDGE)/CELL*N+(x+EDGE)/CELL;
      const h=x<=88?6.31+.055*(x-86.5)+.04*(1-smooth(388,396,z)):7.295+.066*(x-113);
      const blend=1-smooth(0,12,Math.max(84-x,x-124,2*(380-z),2*(z-404)));
      A[o]+=(h-A[o])*blend
    }
  }
  // Level the last four metres across the width of the two footways.
  if(ox===7168&&oz===-11264){
    for(const [x,z,h] of [[152,104,10.44],[152,108,10.47],[156,108,10.29],[152,112,10.49],[156,112,10.14]])
      A[(z+EDGE)/CELL*N+(x+EDGE)/CELL]=h
  }
  // The footway starts under the BKE girder. Ease its bank down to the deck.
  if(ox===-10240&&oz===-17408){
    for(const [x,z,h] of [[432,216,5.74],[436,216,6.1],[432,220,5.68],[436,220,5.93]])
      A[(z+EDGE)/CELL*N+(x+EDGE)/CELL]=h
    for(let z=196;z<=208;z+=CELL)for(let x=448;x<=464;x+=CELL){
      const o=(z+EDGE)/CELL*N+(x+EDGE)/CELL;
      A[o]=Math.min(A[o],7.96+.13*Math.max(0,x-452)+.12*Math.max(0,Math.abs(z-202)-2))
    }
  }
  // Both clips inherit the 30 m mall sample right up to the canal.
  // Preserve a gentle crest along the path and rise to the facade.
  if(oz===-3584&&(ox===3584||ox===4096)){
    for(let b=0;b<N;b++)for(let a=0;a<N;a++){
      const x=ox+a*CELL-EDGE,z=oz+b*CELL-EDGE,o=b*N+a;
      const outside=Math.max(4092-x,x-4116,-3312-z,z+3236);
      if(outside>=28)continue;
      const crest=.00018*(z+3269)**2*(1-smooth(4100,4116,x));
      // Let the landing sit just above the dry edge of the bank.
      const lip=.075*Math.max(0,Math.min(5,4096.25-x))*(1-smooth(5,14,Math.abs(z+3269)));
      const lawn=cityLanding-crest-lip+.025*Math.max(0,x-4100)+.045*Math.max(0,x-4104);
      A[o]-=Math.max(0,A[o]-lawn)*(1-smooth(0,28,outside))
    }
  }
  if(ox===-12288&&oz===-6144){
    // Meet the 9.8 m cycle deck across the width of the return.
    for(const z of [16,20])for(const x of [292,296])A[(z+EDGE)/CELL*N+(x+EDGE)/CELL]=9.73;
    // The two Toh Guan approaches land on separate banks. Meet the whole
    // carriageway at each end, easing into the existing road beyond it.
    for(const [x,z,y] of [[267.6,20,12.3],[279.8,28.1,11.1]]){
      for(let v=4;v<=44;v+=CELL)for(let u=252;u<=296;u+=CELL){
        const o=(v+EDGE)/CELL*N+(u+EDGE)/CELL;
        const side=.88*(u-x)+.48*(v-z),along=.88*(v-z)-.48*(u-x);
        A[o]+=(y-A[o])*(1-smooth(4.5,8,Math.abs(side)))*(1-smooth(3,12,Math.abs(along)))
      }
    }
  }
  if(ox===-12288&&oz===-6656){
    // Cut the bank below the switchback of the Ulu Pandan Park Connector.
    for(let z=372;z<=408;z+=CELL)for(let x=380;x<=436;x+=CELL){
      const o=(z+EDGE)/CELL*N+(x+EDGE)/CELL;
      const e=Math.min(segDist(x,z,[392.7,393.5],[399.3,381.9]),segDist(x,z,[399.3,381.9],[425,396.1]),
        segDist(x,z,[392.7,393.5],[405,400.2]));
      const bank=8.56-.05*(x-399)+.04*(z-382);
      A[o]-=Math.max(0,A[o]-bank)*(1-smooth(3.5,9,e))
    }
    // Carry the ramp onto the towpath. The coarse survey dips into the
    // canal at the bend and picks up the expressway again just beyond it.
    for(let z=340;z<=408;z+=CELL)for(let x=408;x<=472;x+=CELL){
      const o=(z+EDGE)/CELL*N+(x+EDGE)/CELL;
      const e=Math.min(segDist(x,z,[412.2,389],[425,396.1]),segDist(x,z,[425,396.1],[436.4,392.8]),
        segDist(x,z,[436.4,392.8],[461.1,345.9]));
      const landing=7.65+.046*Math.max(0,424-x)-.073*Math.max(0,x-428);
      const path=7.04-.078*(.466*(x-436.4)-.885*(z-392.8));
      const y=landing+(path-landing)*smooth(431,440,x);
      A[o]+=(y-A[o])*smooth(412,420,x)*smooth(344,356,z)*(1-smooth(5,8,e))
    }
  }
  if(ox===-1536&&oz===-1024)ordBanks(A,N,CELL,EDGE);
  if(ox===-13312&&(oz===-9216||oz===-9728)||ox===-12800&&oz===-8704){
    const bank=d.areas.find(a=>a.id==='r12153286')?.poly,bankTop=6.5+.3;
    if(bank)for(let o=0;o<A.length;o++){
      if(A[o]>=bankTop)continue;
      const x=(o%N)*CELL-EDGE,z=Math.floor(o/N)*CELL-EDGE;
      if(oz+z<-9400)continue;
      let e=20;
      for(let k=0;k<bank.length;k++)e=Math.min(e,segDist(x,z,bank[k],bank[(k+1)%bank.length]));
      A[o]+=(bankTop-A[o])*(1-smooth(6,20,e))*smooth(-9400,-9384,oz+z)
    }
  }
  const cut=Float32Array.from(A);
  // Recorded in `cut`, so the playgrounds and courts of the estate come down with the hill.
  tengahYard(A,ox,oz,N,CELL,EDGE);
  shores(A,D,d);const low=strand(A,D,d,ox,oz,EDGE,CELL,N);for(let o=0;o<N*N;o++)cut[o]-=A[o];
  springleafBank(A,ox,oz,N,CELL,EDGE);
  coneyBank(A,ox,oz,N,CELL,EDGE);
  return{...T,low,x0:-EDGE,z0:-EDGE,cell:CELL,nx:N,nz:N,heights:A as any,road:D,cut}}
/** `road` is metres to the nearest road's edge, `cut` how far the land was lowered beside water. */
export interface Levelled extends TerrainData{road:Float32Array;cut:Float32Array}
/** The survey follows Portsdown Avenue across the AYE. Cut the expressway
 * below the 21.1 m deck, leaving 1.3 m for its girder and 5 m for traffic.
 * Both tiles use the same distances along and across the lower carriageways. */
function portsdown(H:Float32Array,ox:number,oz:number){
  if(Math.abs(ox+256+7013)>256+EDGE+160||Math.abs(oz+256+455)>256+EDGE+130)return;
  for(let b=0;b<N;b++)for(let a=0;a<N;a++){
    const x=ox+a*CELL-EDGE+7013,z=oz+b*CELL-EDGE+455;
    const along=.774*x+.633*z,across=.774*z-.633*x;
    const outside=Math.max(-16-across,across-24,-145-along,along-92);
    const o=b*N+a;
    if(outside<14){
      const road=15.2+.035*across+.07*Math.max(0,Math.abs(along)-20);
      if(H[o]>road)H[o]+=(road-H[o])*(1-smooth(0,14,outside))
    }
    // The concrete path below the junction climbs north from the stair.
    const u=x+155,v=z+57;
    if(u<153||u>208||v< -12||v>54)continue;
    const d=Math.min(segDist(u,v,[165.3,.4],[170.6,23.7]),segDist(u,v,[170.6,23.7],[195,41.4]));
    const path=15.85+.085*Math.max(0,24-v);
    if(H[o]>path)H[o]+=(path-H[o])*(1-smooth(4,12,d))
  }
}
/** The survey puts a hill through the ground floor of the warehouses. The pedestrian
 * precinct shares the north landing of Read Bridge. Measure along its two streets
 * from their crossing and ease back to the survey over one 30 m sample outside it. */
function clarkeQuay(H:Float32Array,ox:number,oz:number){
  // Only the tiles whose padded grids meet the precinct and its falloff.
  const reach=180+EDGE;
  if(Math.abs(ox+256+1173)>256+reach||Math.abs(oz+256+588)>256+reach)return;
  for(let b=0;b<N;b++)for(let a=0;a<N;a++){
    const x=ox+a*CELL-EDGE,z=oz+b*CELL-EDGE,o=b*N+a;
    if(H[o]<=.5)continue;
    const across=x+1173+.4*(z+588),along=z+588-.4*(x+1173);
    const outside=Math.max(Math.abs(across)-92,Math.abs(along)-130,-1256-x,z+488);
    H[o]+=(6.4-H[o])*(1-smooth(0,30,outside))
  }
}
/** The slope under NTU's two turf roofs crosses a level courtyard. Keep the pool at the school's existing ground floor. */
function artSchoolCourt(H:Float32Array,ox:number,oz:number){
  const x=-19144-ox,z=-7122-oz;
  if(x< -EDGE-48||x>512+EDGE+48||z< -EDGE-48||z>512+EDGE+48)return;
  for(let b=0;b<N;b++)for(let a=0;a<N;a++){
    const dx=a*CELL-EDGE-x,dz=b*CELL-EDGE-z;
    const along=.86*dx-.51*dz,across=.51*dx+.86*dz;
    const outside=Math.max(Math.abs(along)-28,Math.abs(across)-15),o=b*N+a;
    H[o]+=(39.1-H[o])*(1-smooth(0,18,outside))
  }
}
/** Shelves for courts and playgrounds are laid after the shores: land they raised beside water runs down to it again. */
export function eased(G:Levelled,B:TerrainData,d:RegionData):TerrainData{const src=G.heights as any as Float32Array,was=B.heights as any as Float32Array;if(was===src)return B;const H=Float32Array.from(was);shores(H,G.road,d);for(let o=0;o<H.length;o++)if(was[o]<=src[o])H[o]=was[o];return{...B,heights:H as any}}

const REACH=24;
/** The survey knows nothing of the waterline: it cut the land off at the edge of a reservoir, in brown walls as high as a house. Lets park land
    run down to the water it stands at. High cliffs and the ground of roads and houses stay. The map gives each tile the water
    within 24 m of it, and nothing here reaches further, so neighbours agree. */
function shores(H:Float32Array,D:Float32Array,d:RegionData){
  const lakes=d.areas.filter(lakeside);if(!lakes.length)return;
  // Distances and water levels must keep their full precision until the final height store.
  const near=new Float64Array(N*N).fill(Infinity),level=new Float64Array(N*N),cells=new Int32Array(N*N);
  const far=new Float64Array(N*N).fill(Infinity),touched=new Int32Array(N*N),col=(v:number)=>(v+EDGE)/CELL;
  let count=0;
  for(const a of lakes){const y=(a as {y?:number}).y!,rings=[a.poly,...a.holes??[]];let size=0;
    for(const r of rings)for(let i=0;i<r.length;i++){const p=r[i],q=r[(i+1)%r.length];
      for(let b=Math.max(0,Math.ceil(col(Math.min(p[1],q[1])-REACH)));b<=Math.min(N-1,col(Math.max(p[1],q[1])+REACH));b++)for(let c=Math.max(0,Math.ceil(col(Math.min(p[0],q[0])-REACH)));c<=Math.min(N-1,col(Math.max(p[0],q[0])+REACH));c++){
        const e=segDist(c*CELL-EDGE,b*CELL-EDGE,p,q),o=b*N+c;if(e<REACH&&e<far[o]){if(far[o]===Infinity)touched[size++]=o;far[o]=e}}}
    for(let b=0;b<N;b++){const z=b*CELL-EDGE,X:number[]=[];for(const r of rings)for(let i=0,j=r.length-1;i<r.length;j=i++)if(r[i][1]>z!==r[j][1]>z)X.push((r[j][0]-r[i][0])*(z-r[i][1])/(r[j][1]-r[i][1])+r[i][0]);X.sort((m,n)=>m-n);
      for(let k=0;k+1<X.length;k+=2)for(let c=Math.max(0,Math.ceil(col(X[k])));c<=Math.min(N-1,col(X[k+1]));c++){const o=b*N+c;if(far[o]===Infinity){touched[size++]=o;far[o]=-REACH}else far[o]=-far[o]}}
    // A marsh and the reservoir it opens into are one water: no ridge of mud along the edge they share.
    for(let i=0;i<size;i++){
      const o=touched[i],e=far[o],prev=near[o];far[o]=Infinity;
      if(prev===Infinity)cells[count++]=o;
      if(OPEN[a.id]&&level[o]===y&&Math.abs(prev)<3&&Math.abs(e)<3&&Math.min(prev,e)<=0)near[o]=-3;
      else if(e<prev){near[o]=e;level[o]=y}}}
  if(!count)return;
  // A house by a pond keeps its ground. Only its own tile knows of it, so this fades out towards the tile's edge.
  const house=houses(d,o=>near[o]!==Infinity,EDGE,CELL,N);
  for(let i=0;i<count;i++){const o=cells[i],e=near[o],y=level[o];const h=H[o];if(h<=.5)continue;const up=y+.3+(e<0?/* Feet can walk into a pond, so its bed is shallow. */Math.max(-.6,.3*e):.16*e+.012*e*e),low=y+.15-Math.max(0,e-4)*.3;
    H[o]=h+(h>up?(up-h)*(1-smooth(9,15,h-y)):e>=0&&h<low?(low-h)*(1-smooth(1.5,3,y-h)):0)*smooth(3,11,D[o])*(1-smooth(12,REACH,e))*(1-(house.get(o)??0))}}
