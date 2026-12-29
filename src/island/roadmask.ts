import type {Pt,RegionData} from '../core/types';
import {ring as decodeRing,type RawTile} from './format';
import {box,inPoly} from '../core/geo';
/* Where the asphalt really is. The map gives centrelines with a guessed width, the survey gives kerbs and lane lines that don't
   close into shapes. So asphalt spreads out from the lane lines and centrelines on a 50 cm grid and stops at the kerbs.
   Paint, kerb profiles, lamps and traffic all read the same answer. */
const R=.5,M=1,N=(512+2*M)/R,NN=N*N,WALL=1,ROAD=2,G=40;
const FOOT=/^(footway|path|steps|pedestrian|cycleway|track|corridor|bridleway|service|raceway|crossing|platform)$/;
// A batch of cells has at most four straight and four diagonal neighbours
// per cell. Reserve that many slots together so the hot loops never resize.
const BATCH=512,DIRS=4*BATCH,BOTH=8*BATCH,HOLE_LIMIT=700;
const STEP=new Int32Array([1,-1,N,-N,N+1,N-1,-N+1,-N-1]);
const SX=new Int32Array([0,0,0,0,1,-1,1,-1]),SZ=new Int32Array([0,0,0,0,N,N,-N,-N]);
const INK=new Uint32Array(new Uint8Array([255,0,0,255,0,0,0,255]).buffer);
interface SeedBuf{cell:Int32Array;n:number;max:number;acc:number;next:number}

const grow=(a:Int32Array,need:number)=>{let cap=a.length;while(cap<need)cap<<=1;const o=new Int32Array(cap);o.set(a);return o};
const ensure=(ring:Int32Array[],slot:number,need:number)=>{const a=ring[slot];return a.length>=need?a:(ring[slot]=grow(a,need))};
const adjWall=(s:Uint8Array,q:number)=>s[q-1]===WALL||s[q+1]===WALL||s[q-N]===WALL||s[q+N]===WALL;

function copyBorders(s:Uint8Array){
  s.copyWithin(N,2*N,3*N);s.copyWithin(0,2*N,3*N);
  s.copyWithin((N-2)*N,(N-3)*N,(N-2)*N);s.copyWithin((N-1)*N,(N-3)*N,(N-2)*N);
  for(let r=0;r<NN;r+=N){s[r]=s[r+1]=s[r+2];s[r+N-2]=s[r+N-1]=s[r+N-3]}
}
function stampBorders(a:Uint8Array,v:number){
  a.fill(v,0,2*N);a.fill(v,(N-2)*N);
  for(let r=2*N;r<(N-2)*N;r+=N)a[r]=a[r+1]=a[r+N-2]=a[r+N-1]=v
}
function stampKerbs(kerbs:number[][],s:Uint8Array,b?:Uint8Array){
  for(const k of kerbs)for(let idx=2;idx+1<k.length;idx+=2){
    const ax=k[idx-2]/10,az=k[idx-1]/10,ex=k[idx]/10,ez=k[idx+1]/10;
    const dx=ex-ax,dz=ez-az,n=Math.ceil(Math.hypot(dx,dz)/.12)||1;
    if(!Number.isFinite(n))continue;
    for(let q=0;q<=n;q++){
      const i=Math.floor((ax+dx*q/n+M)/R),j=Math.floor((az+dz*q/n+M)/R);
      if(i>=2&&j>=2&&i<N-2&&j<N-2){const o=j*N+i;s[o]=WALL;if(b)b[o]=255}
    }
  }
}

// Each scanline alternates between off and on. Edges usually shift only
// a cell or two from the row above. 0 ends a row, 255 gives an absolute x.
function restore(s:Uint8Array,runs:string){
  const data=atob(runs),len=data.length,edges=new Uint16Array(N);let p=0;
  for(let j=2;j<N-2;j++){
    const start=j*N+2;let n=0,x=-1;
    while(p<len){
      const code=data.charCodeAt(p);if(!code)break;p++;
      const from=x;
      x=code===255?data.charCodeAt(p++)*256+data.charCodeAt(p++):edges[n]+code-127;
      if(!(x>from&&x<N-4))throw new Error('Invalid road span');
      if(n&1)s.fill(ROAD,start+from,start+x);
      edges[n++]=x
    }
    if(n&1)s.fill(ROAD,start+x,start+N-4);
    p++
  }
  if(p!==len)throw new Error('Incomplete road spans')
}
function wallNear(b:Uint8Array,o:number){
  for(let r=o-2*N;r<=o+2*N;r+=N)if(b[r-2]===255||b[r-1]===255||b[r]===255||b[r+1]===255||b[r+2]===255)return true;
  return false
}
function seedSeg(b:Uint8Array,st:SeedBuf,ax:number,az:number,ex:number,ez:number,rv:number,checkWall:boolean){
  const l=Math.hypot(ax-ex,az-ez);if(!l||!Number.isFinite(l))return;
  const dx=ex-ax,dz=ez-az,end=st.acc+l;let next=st.next,cell=st.cell,n=st.n,max=st.max;
  while(next<=end){
    const u=(next-st.acc)/l,i=Math.floor((ax+dx*u+1)*2),j=Math.floor((az+dz*u+1)*2);
    if(i>=2&&j>=2&&i<N-2&&j<N-2){
      const o=j*N+i,prev=b[o];
      if(rv>prev&&(!checkWall||!wallNear(b,o))){
        b[o]=rv;
        if(rv>5){if(prev<=5){if(n===cell.length)cell=st.cell=grow(cell,n+1);cell[n++]=o}if(rv>max)max=rv}
      }
    }
    next+=.5
  }
  st.acc=end;st.next=next;st.n=n;st.max=max
}
function seedPts(b:Uint8Array,st:SeedBuf,pts:Pt[],rv:number,checkWall:boolean){
  st.acc=0;st.next=0;
  for(let k=1;k<pts.length;k++)seedSeg(b,st,pts[k-1][0],pts[k-1][1],pts[k][0],pts[k][1],rv,checkWall)
}
function fillYards(yards:number[][],b:Uint8Array){
  for(const k of yards){
    const p=decodeRing(k),q=box(p);
    for(let j=Math.max(2,Math.floor((q.z0+M)/R));j<=Math.min(N-3,(q.z1+M)/R);j++)
      for(let i=Math.max(2,Math.floor((q.x0+M)/R));i<=Math.min(N-3,(q.x1+M)/R);i++)
        if(!b[j*N+i]&&inPoly((i+.5)*R-M,(j+.5)*R-M,p))b[j*N+i]=1
  }
}

// Remaining distance is in tenths of a metre. Process the largest first.
// A straight step costs 5, a diagonal 7, so eight queues cover every active
// distance. Skip diagonals across kerbs or where a straight step from a
// neighbour with at least r-2 remaining would already reach as far.
// Pass 1 starts at the surveyed lanes and road centres. In b, 255 is a wall.
function spread1(b:Uint8Array,ring:Int32Array[],ringLen:Int32Array,seedSorted:Int32Array,sc:Int32Array,maxR:number){
  for(let r=maxR;r>5;r--){
    const slot=r&7,sb=r===6?0:sc[r-1],se=sc[r],sn=se-sb;
    let curLen=ringLen[slot];
    const cur=sn>0?ensure(ring,slot,curLen+sn):ring[slot];
    for(let i=sb;i<se;i++)cur[curLen++]=seedSorted[i];
    if(!curLen)continue;
    ringLen[slot]=0;
    const v5=r-5,v7=r-7,r2=r-2,push5=v5>5,push7=v7>5,s5=(r-5)&7,s7=(r-7)&7;
    let l5=ringLen[s5],l7=ringLen[s7];
    for(let c0=0;c0<curLen;c0+=BATCH){
      const c1=c0+BATCH<curLen?c0+BATCH:curLen;
      const q5=push5?ensure(ring,s5,l5+DIRS):cur,q7=push7?ensure(ring,s7,l7+DIRS):cur;
      for(let i=c0;i<c1;i++){
        const o=cur[i];if(b[o]!==r)continue;
        const bE=b[o+1],bW=b[o-1],bS=b[o+N],bN=b[o-N];
        if(v5>bE){b[o+1]=v5;if(push5)q5[l5++]=o+1}
        if(v5>bW){b[o-1]=v5;if(push5)q5[l5++]=o-1}
        if(v5>bS){b[o+N]=v5;if(push5)q5[l5++]=o+N}
        if(v5>bN){b[o-N]=v5;if(push5)q5[l5++]=o-N}
        if(v7>0){
          if(bE<r2){
            if(bS<r2&&v7>b[o+N+1]){b[o+N+1]=v7;if(push7)q7[l7++]=o+N+1}
            if(bN<r2&&v7>b[o-N+1]){b[o-N+1]=v7;if(push7)q7[l7++]=o-N+1}
          }
          if(bW<r2){
            if(bS<r2&&v7>b[o+N-1]){b[o+N-1]=v7;if(push7)q7[l7++]=o+N-1}
            if(bN<r2&&v7>b[o-N-1]){b[o-N-1]=v7;if(push7)q7[l7++]=o-N-1}
          }
        }
      }
    }
    if(push5)ringLen[s5]=l5;if(push7)ringLen[s7]=l7
  }
}
// Commit Pass 1 + yard cells into s=ROAD, seed Pass 2 road boundary, and collect sorted hole candidates.
function commitAndSeed2(b:Uint8Array,s:Uint8Array,ring:Int32Array[],ringLen:Int32Array){
  let n=0,from1=new Int32Array(8192),from1N=0;
  for(let j=2;j<N-2;j++){
    const q=ensure(ring,G&7,n+N);
    if(from1N+N>from1.length)from1=grow(from1,from1N+N);
    for(let o=j*N+2;o<(j+1)*N-2;o++){
      if(!b[o]||b[o]===255)continue;
      s[o]=ROAD;
      if(!b[o+1])from1[from1N++]=o+1;
      if(!b[o-1]||!b[o+1]||!b[o-N]||!b[o+N])q[n++]=o
    }
  }
  ringLen[G&7]=n;
  return {from1,from1N}
}

// Pass 2: Spread G=40 from road boundary into empty cells (`e`), recording kerb-adjacent cells on first touch.
function spread2(s:Uint8Array,e:Uint8Array,ring:Int32Array[],ringLen:Int32Array){
  let seed3=new Int32Array(8192),seed3N=0;
  for(let r=G;r>5;r--){
    const slot=r&7,curLen=ringLen[slot];if(!curLen)continue;
    const cur=ring[slot];ringLen[slot]=0;
    const v5=r-5,v7=r-7,r2=r-2,checkR=r<G,push5=v5>5,push7=v7>5,s5=(r-5)&7,s7=(r-7)&7;
    let l5=ringLen[s5],l7=ringLen[s7];
    for(let c0=0;c0<curLen;c0+=BATCH){
      const c1=c0+BATCH<curLen?c0+BATCH:curLen;
      const q5=push5?ensure(ring,s5,l5+DIRS):cur,q7=push7?ensure(ring,s7,l7+DIRS):cur;
      if(seed3N+BOTH>seed3.length)seed3=grow(seed3,seed3N+BOTH);
      const s3=seed3;
      for(let i=c0;i<c1;i++){
        const o=cur[i];if(checkR&&e[o]!==r)continue;
        let okE=false,okW=false,okS=false,okN=false;
        if(s[o+1]===0){const q=o+1,p=e[q];if(v5>p){e[q]=v5;okE=true;if(p===0&&adjWall(s,q))s3[seed3N++]=q;if(push5)q5[l5++]=q}else okE=p<r2}
        if(s[o-1]===0){const q=o-1,p=e[q];if(v5>p){e[q]=v5;okW=true;if(p===0&&adjWall(s,q))s3[seed3N++]=q;if(push5)q5[l5++]=q}else okW=p<r2}
        if(s[o+N]===0){const q=o+N,p=e[q];if(v5>p){e[q]=v5;okS=true;if(p===0&&adjWall(s,q))s3[seed3N++]=q;if(push5)q5[l5++]=q}else okS=p<r2}
        if(s[o-N]===0){const q=o-N,p=e[q];if(v5>p){e[q]=v5;okN=true;if(p===0&&adjWall(s,q))s3[seed3N++]=q;if(push5)q5[l5++]=q}else okN=p<r2}
        if(v7>0){
          if(okE&&okS){const q=o+N+1;if(s[q]===0){const p=e[q];if(v7>p){e[q]=v7;if(p===0&&adjWall(s,q))s3[seed3N++]=q;if(push7)q7[l7++]=q}}}
          if(okE&&okN){const q=o-N+1;if(s[q]===0){const p=e[q];if(v7>p){e[q]=v7;if(p===0&&adjWall(s,q))s3[seed3N++]=q;if(push7)q7[l7++]=q}}}
          if(okW&&okS){const q=o+N-1;if(s[q]===0){const p=e[q];if(v7>p){e[q]=v7;if(p===0&&adjWall(s,q))s3[seed3N++]=q;if(push7)q7[l7++]=q}}}
          if(okW&&okN){const q=o-N-1;if(s[q]===0){const p=e[q];if(v7>p){e[q]=v7;if(p===0&&adjWall(s,q))s3[seed3N++]=q;if(push7)q7[l7++]=q}}}
        }
      }
    }
    if(push5)ringLen[s5]=l5;if(push7)ringLen[s7]=l7
  }
  return{seed3,seed3N}
}
// Pass 3: Spread back from kerb-adjacent cells inside e>0, pruned exactly by v + e[q] >= G.
function spread3(s:Uint8Array,b:Uint8Array,e:Uint8Array,ring:Int32Array[],ringLen:Int32Array,seed3:Int32Array,seed3N:number){
  let from3=new Int32Array(Math.max(2048,seed3N)),from3N=0;
  const q0=ensure(ring,G&7,seed3N);b.fill(0);
  for(let i=0;i<seed3N;i++){const o=seed3[i];b[o]=G;s[o]=ROAD;q0[i]=o;if(s[o+1]===0)from3[from3N++]=o+1}
  ringLen[G&7]=seed3N;
  for(let r=G;r>5;r--){
    const slot=r&7,curLen=ringLen[slot];if(!curLen)continue;
    const cur=ring[slot];ringLen[slot]=0;
    const v5=r-5,v7=r-7,r2=r-2,minE5=G-v5,minE7=G-v7,push5=v5>5,push7=v7>5,s5=(r-5)&7,s7=(r-7)&7;
    let l5=ringLen[s5],l7=ringLen[s7];
    for(let c0=0;c0<curLen;c0+=BATCH){
      const c1=c0+BATCH<curLen?c0+BATCH:curLen;
      const q5=push5?ensure(ring,s5,l5+DIRS):cur,q7=push7?ensure(ring,s7,l7+DIRS):cur;
      if(from3N+BOTH>from3.length)from3=grow(from3,from3N+BOTH);
      const f3=from3;
      for(let i=c0;i<c1;i++){
        const o=cur[i];if(b[o]!==r)continue;
        for(let k=0;k<4;k++){
          const q=o+STEP[k];
          if(v5>b[q]&&e[q]>=minE5){b[q]=v5;if(s[q]===0){s[q]=ROAD;if(s[q+1]===0)f3[from3N++]=q+1}if(push5)q5[l5++]=q}
        }
        if(v7>0)for(let k=4;k<8;k++){
          const ax=o+SX[k],az=o+SZ[k];
          if(b[ax]<r2&&b[az]<r2&&s[ax]!==WALL&&s[az]!==WALL){
            const q=o+STEP[k];
            if(v7>b[q]&&e[q]>=minE7){b[q]=v7;if(s[q]===0){s[q]=ROAD;if(s[q+1]===0)f3[from3N++]=q+1}if(push7)q7[l7++]=q}
          }
        }
      }
    }
    if(push5)ringLen[s5]=l5;if(push7)ringLen[s7]=l7
  }
  return{from3,from3N}
}
function fillHole(start:number,s:Uint8Array,vis:Uint8Array,hq:Int32Array){
  hq[0]=start;vis[start]=1;let head=0,tail=1,shut=true;
  while(head<tail&&head<HOLE_LIMIT){
    const u=hq[head++];
    for(let k=0;k<4;k++){const c=u+STEP[k],v=s[c];if(v===WALL)shut=false;else if(v===0&&!vis[c]){vis[c]=1;hq[tail++]=c}}
  }
  if(shut&&tail<HOLE_LIMIT)for(let k=0;k<tail;k++)s[hq[k]]=ROAD
}

export class RoadMask{
  readonly cells=new Uint8Array(NN);/** False where the tile has no survey: the usual centreline painting is better there. */ any=false;
  /** `yard`: ground that is asphalt from edge to edge, and the ways across it. */
  constructor(t:RawTile,d:RegionData,yard?:{yard?:number[][];ways?:string[]},runs?:string){
    const kerbs=t.kerb;if(!kerbs?.length)return;
    this.any=true;const s=this.cells;
    // Restore the road first. Both paths stamp the actual kerbs on top.
    if(runs)try{restore(s,runs)}catch{runs=undefined;s.fill(0)}
    // The survey is cut at the tile's edge, so nothing may flow round the end of a kerb outside it.
    stampBorders(s,WALL);
    if(runs){stampKerbs(kerbs,s);copyBorders(s);return}

    const b=new Uint8Array(NN);
    stampBorders(b,255);stampKerbs(kerbs,s,b);
    const st:SeedBuf={cell:new Int32Array(8192),n:0,max:0,acc:0,next:0};
    for(const l of t.lane??[]){
      if((l[0] as any)==='A8'||l.length<5)continue;
      st.acc=0;st.next=0;
      for(let idx=3;idx+1<l.length;idx+=2)seedSeg(b,st,l[idx-2]/10,l[idx-1]/10,l[idx]/10,l[idx+1]/10,19,false)
    }
    // Jalan Ahmad Ibrahim runs along the canal wall here. Its mapped
    // centre hugs a kerb, so seed between the two kerbs on both tiles.
    if(t.i===-33&&t.j===-9){seedPts(b,st,[[0,492.1],[43,494.6],[85,496.5]],48,false);seedPts(b,st,[[187,510],[212,511.4],[218,511.7]],38,false)}
    if(t.i===-33&&t.j===-8)seedPts(b,st,[[139,0],[195,1.2],[228,4.9]],41,false);
    const ways=yard?.ways;
    for(const r of d.roads){
      if((FOOT.test(r.cls)&&!ways?.includes(r.id))||r.tunnel||r.bridge||(r.layer??0)<0)continue;
      const rv=Math.min(200,Math.round(r.width*5));if(rv>0)seedPts(b,st,r.pts,rv,true)
    }

    const sc=new Int32Array(st.max+2),seedSorted=new Int32Array(st.n);
    for(let i=0;i<st.n;i++)sc[b[st.cell[i]]+1]++;
    for(let r=6;r<=st.max;r++)sc[r+1]+=sc[r];
    for(let i=0;i<st.n;i++){const o=st.cell[i];seedSorted[sc[b[o]]++]=o}

    const ring=Array.from({length:8},()=>new Int32Array(8192)),ringLen=new Int32Array(8);
    spread1(b,ring,ringLen,seedSorted,sc,st.max);
    if(yard?.yard?.length)fillYards(yard.yard,b);

    const{from1,from1N}=commitAndSeed2(b,s,ring,ringLen);
    if(ringLen[G&7]>0){
      const e=new Uint8Array(NN),{seed3,seed3N}=spread2(s,e,ring,ringLen);
      const{from3,from3N}=seed3N>0?spread3(s,b,e,ring,ringLen,seed3,seed3N):{from3:new Int32Array(0),from3N:0};
      // Bare patches wholly inside the asphalt, in the middle of big junctions, are asphalt too.
      // The first visit can queue four neighbours. Later visits have at
      // least one marked neighbour. Bounded searches affect the next one,
      // so merge both lists of possible holes in row order.
      b.fill(0);const hq=new Int32Array(4+3*HOLE_LIMIT);
      if(from3N>1)from3.subarray(0,from3N).sort();
      for(let i1=0,i3=0;i1<from1N||i3<from3N;){
        const a=i1<from1N?from1[i1]:NN,b3=i3<from3N?from3[i3]:NN;
        const o=Math.min(a,b3);
        if(o===a)i1++;
        if(o===b3)i3++;
        if(s[o]===0&&!b[o])fillHole(o,s,b,hq)
      }
    }
    copyBorders(s)
  }
  /** Asphalt here? Kerb cells count as not. */
  road(x:number,z:number){const i=Math.floor((x+M)/R),j=Math.floor((z+M)/R);return i>=0&&j>=0&&i<N&&j<N&&this.cells[j*N+i]===ROAD}
  /** Metres from a point to the edge of the asphalt along a direction, at most `max`. */
  reach(x:number,z:number,dx:number,dz:number,max:number){for(let q=.25;q<max;q+=.25)if(!this.road(x+dx*q,z+dz*q))return q-.25;return max}
  /** Paint it into the ground sheets, which are already scaled to metres. */
  paint(gs:CanvasRenderingContext2D[],x0:number,z0:number,size:number){
    const i0=Math.max(0,Math.floor((x0+M)/R)-2),j0=Math.max(0,Math.floor((z0+M)/R)-2);
    const w=Math.min(N-i0,Math.ceil(size/R)+5),h=Math.min(N-j0,Math.ceil(size/R)+5);
    if(!gs.length||!(w>0&&h>0))return;
    // The two ground sheets use the same coverage. Draw only the painted
    // rectangle, keeping the transparent border for smooth filtering.
    const layer=()=>{
      const canvas=new OffscreenCanvas(w,h),ctx=canvas.getContext('2d')!,im=ctx.createImageData(w,h);
      return {canvas,ctx,im,pixels:new Uint32Array(im.data.buffer,im.data.byteOffset,w*h)}
    };
    const a=layer(),b=gs.length>1?layer():null,red=a.pixels,black=b?.pixels,s=this.cells;
    let left=w,right=-1,top=h,bottom=-1;
    for(let j=0;j<h;j++){
      let lo=w,hi=-1;
      for(let i=0,o=(j+j0)*N+i0;i<w;i++,o++){
        const v=s[o];
        if(v!==ROAD&&!(v===WALL&&(s[o-1]===ROAD||s[o+1]===ROAD||s[o-N]===ROAD||s[o+N]===ROAD)))continue;
        const at=j*w+i;
        red[at]=INK[0];if(black)black[at]=INK[1];
        if(lo===w)lo=i;
        hi=i
      }
      if(hi===-1)continue;
      left=Math.min(left,lo);right=Math.max(right,hi);top=Math.min(top,j);bottom=j
    }
    // A browser may draw late. Keep separate red and black bitmaps.
    for(let k=0;k<gs.length;k++){
      const g=gs[k];g.imageSmoothingEnabled=true;
      if(right<0)continue;
      const q=k?b!:a;
      if(k<2)q.ctx.putImageData(q.im,0,0,left,top,right-left+1,bottom-top+1);
      g.drawImage(q.canvas,i0*R-M,j0*R-M,w*R,h*R)
    }
  }
}
