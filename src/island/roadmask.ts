import type {Pt,RegionData} from '../core/types';import type {RawTile} from './format';
import {ring} from './format';import {along,box,inPoly} from '../core/geo';
/* Where the asphalt really is. The map gives centrelines with a guessed width, the survey gives kerbs and lane lines that don't
   close into shapes. So asphalt spreads out from the lane lines and centrelines on a 50 cm grid and stops at the kerbs.
   Paint, kerb profiles, lamps and traffic all read the same answer. */
const R=.5,M=1,N=(512+2*M)/R;const WALL=1,ROAD=2;
const FOOT=/^(footway|path|steps|pedestrian|cycleway|track|corridor|bridleway|service|raceway|crossing|platform)$/;
function copyBorders(s:Uint8Array){
  for(const[q,f]of[[1,2],[0,2],[N-2,N-3],[N-1,N-3]])for(let k=0;k<N;k++)s[q*N+k]=s[f*N+k];
  for(const[q,f]of[[1,2],[0,2],[N-2,N-3],[N-1,N-3]])for(let k=0;k<N;k++)s[k*N+q]=s[k*N+f]
}

// Each scanline alternates between off and on. Edges usually shift only
// a cell or two from the row above. 0 ends a row, 255 gives an absolute x.
function restore(s:Uint8Array,runs:string){
  const data=atob(runs),edges=new Uint16Array(N);
  let p=0;
  for(let j=2;j<N-2;j++){
    const start=j*N+2;
    let n=0,x=-1;
    while(p<data.length&&data.charCodeAt(p)){
      const code=data.charCodeAt(p++),from=x;
      x=code===255?data.charCodeAt(p++)*256+data.charCodeAt(p++):edges[n]+code-127;
      if(!(x>from&&x<N-4))throw new Error('Invalid road span');
      if(n%2)s.fill(ROAD,start+from,start+x);
      edges[n++]=x
    }
    if(n%2)s.fill(ROAD,start+x,start+N-4);
    p++
  }
  if(p!==data.length)throw new Error('Incomplete road spans')
}

export class RoadMask{
  readonly cells=new Uint8Array(N*N);/** False where the tile has no survey: the usual centreline painting is better there. */ any=false;
  /** `yard`: ground that is asphalt from edge to edge, and the ways across it. */
  constructor(t:RawTile,d:RegionData,yard?:{yard?:number[][];ways?:string[]},runs?:string){
    if(!t.kerb?.length)return;
    this.any=true;
    const s=this.cells;
    // Restore the road first. Both paths stamp the actual kerbs on top.
    if(runs)try{restore(s,runs)}catch{runs=undefined;s.fill(0)}
    const at=(x:number,z:number)=>{const i=Math.floor((x+M)/R),j=Math.floor((z+M)/R);return i<2||j<2||i>=N-2||j>=N-2?-1:j*N+i};
    // The survey is cut at the tile's edge, so nothing may flow round the end of a kerb outside it.
    for(let k=0;k<N;k++)for(const q of[0,1,N-2,N-1])s[q*N+k]=s[k*N+q]=WALL;
    for(const k of t.kerb){const p=ring(k);for(let i=1;i<p.length;i++){const a=p[i-1],e=p[i],n=Math.ceil(Math.hypot(e[0]-a[0],e[1]-a[1])/.12)||1;for(let q=0;q<=n;q++){const o=at(a[0]+(e[0]-a[0])*q/n,a[1]+(e[1]-a[1])*q/n);if(o>=0)s[o]=WALL}}}
    if(runs){copyBorders(s);return}
    const b=new Uint8Array(N*N);
    // Highest budget first, in tenths of a metre: one list for each budget, all in one pool. A cell joins again whenever its budget rises, so the pool also names every cell that was reached, some of them twice.
    let cell=new Int32Array(1<<17),next=new Int32Array(1<<17),used=1;const head=new Int32Array(201),push=(r:number,o:number)=>{if(used===cell.length){const c=new Int32Array(used*2),n=new Int32Array(used*2);c.set(cell);n.set(next);cell=c;next=n}cell[used]=o;next[used]=head[r];head[r]=used++};
    const seed=(x:number,z:number,r:number)=>{const o=at(x,z);if(o<0||s[o]===WALL)return;r=Math.min(200,Math.round(r*10));if(r>b[o]){b[o]=r;push(r,o)}};
    for(const l of t.lane??[]){if(l[0] as any==='A8')continue;for(const q of along(ring(l.slice(1)),.5))seed(q.x,q.z,1.9)}
    // Jalan Ahmad Ibrahim runs along the canal wall here. Its mapped
    // centre hugs a kerb, so seed between the two kerbs on both tiles.
    if(t.i===-33&&t.j===-9){
      for(const q of along([[0,492.1],[43,494.6],[85,496.5]],.5))seed(q.x,q.z,4.8);
      for(const q of along([[187,510],[212,511.4],[218,511.7]],.5))seed(q.x,q.z,3.8)
    }
    if(t.i===-33&&t.j===-8)
      for(const q of along([[139,0],[195,1.2],[228,4.9]],.5))seed(q.x,q.z,4.1);
    const wallNear=(x:number,z:number)=>{const o=at(x,z);if(o<0)return true;for(let j=-2;j<=2;j++)for(let i=-2;i<=2;i++)if(s[o+j*N+i]===WALL)return true;return false};
    for(const r of d.roads){if(FOOT.test(r.cls)&&!yard?.ways?.includes(r.id)||r.tunnel||r.bridge||(r.layer??0)<0)continue;for(const q of along(r.pts,.5))if(!wallNear(q.x,q.z))seed(q.x,q.z,r.width/2)}
    /** Into empty cells, or with `e` into those that have a number there. Five tenths straight on, seven across, and never across the corner of a kerb. */
    const spread=(e?:Uint8Array)=>{for(let r=200;r>5;r--)for(let n=head[r];n;n=next[n]){const o=cell[n];if(b[o]!==r)continue;let v=r-5;for(let k=0;k<4;k++){const q=o+STEP[k];if(v<=b[q]||(e?e[q]===0:s[q]!==0))continue;b[q]=v;push(v,q)}
      v=r-7;if(v>0)for(let k=4;k<8;k++){const q=o+STEP[k];if(v<=b[q]||(e?e[q]===0:s[q]!==0)||s[o+SX[k]]===WALL||s[o+SZ[k]]===WALL)continue;b[q]=v;push(v,q)}}head.fill(0)};
    spread();for(let n=1;n<used;n++)s[cell[n]]=ROAD;
    /** Every cell of asphalt, some of them twice. */const tar=[cell.slice(1,used)],more:number[]=[];
    for(const k of yard?.yard??[]){const p=ring(k),q=box(p);for(let j=Math.max(2,Math.floor((q.z0+M)/R));j<=Math.min(N-3,(q.z1+M)/R);j++)for(let i=Math.max(2,Math.floor((q.x0+M)/R));i<=Math.min(N-3,(q.x1+M)/R);i++){const o=j*N+i;if(!s[o]&&inPoly((i+.5)*R-M,(j+.5)*R-M,p)){s[o]=ROAD;more.push(o)}}}if(more.length)tar.push(Int32Array.from(more));
    // Close the strips left between asphalt and a kerb: spread a little further, keep what leads to a kerb quickly.
    const G=40,e=new Uint8Array(N*N);b.fill(0);used=1;for(const l of tar)for(const o of l)if(!b[o]&&(!s[o-1]||!s[o+1]||!s[o-N]||!s[o+N])){b[o]=G;push(G,o)}spread();
    const near=cell.slice(1,used);for(const o of near)if(s[o]===0)e[o]=b[o];b.fill(0);used=1;
    for(const o of near)if(e[o]>0&&!b[o]&&(s[o-1]===WALL||s[o+1]===WALL||s[o-N]===WALL||s[o+N]===WALL)){b[o]=G;push(G,o)}spread(e);
    for(let n=1;n<used;n++){const o=cell[n];if((G-e[o])+(G-b[o])<=G)s[o]=ROAD}tar.push(cell.slice(1,used));
    // Bare patches wholly inside the asphalt, in the middle of big junctions, are asphalt too. From the north-west corner on, because a search that gives up marks its cells for those after it.
    const q:number[]=[],from:number[]=[];for(const l of tar)for(const o of l)if(s[o]===ROAD&&s[o+1]===0)from.push(o+1);b.fill(0);
    for(const o of Int32Array.from(from).sort()){if(s[o]!==0||b[o])continue;q.length=0;q.push(o);b[o]=1;let shut=true;for(let n=0;n<q.length&&n<700;n++)for(let k=0;k<4;k++){const c=q[n]+STEP[k];if(s[c]===WALL)shut=false;else if(s[c]===0&&!b[c]){b[c]=1;q.push(c)}}if(shut&&q.length<700)for(const c of q)s[c]=ROAD}
    copyBorders(s)
  }
  /** Asphalt here? Kerb cells count as not. */
  road(x:number,z:number){const i=Math.floor((x+M)/R),j=Math.floor((z+M)/R);return i>=0&&j>=0&&i<N&&j<N&&this.cells[j*N+i]===ROAD}
  /** Metres from a point to the edge of the asphalt along a direction, at most `max`. */
  reach(x:number,z:number,dx:number,dz:number,max:number){for(let q=.25;q<max;q+=.25)if(!this.road(x+dx*q,z+dz*q))return q-.25;return max}
  /** Paint it into the ground sheets, which are already scaled to metres. */
  paint(gs:CanvasRenderingContext2D[],x0:number,z0:number,size:number){const i0=Math.max(0,Math.floor((x0+M)/R)-2),j0=Math.max(0,Math.floor((z0+M)/R)-2),w=Math.min(N-i0,Math.ceil(size/R)+5),h=Math.min(N-j0,Math.ceil(size/R)+5),s=this.cells;
    const on=new Uint8Array(w*h);for(let j=0;j<h;j++)for(let i=0,o=(j+j0)*N+i0,p=j*w;i<w;i++,o++,p++){const v=s[o];if(v===ROAD||v===WALL&&(s[o-1]===ROAD||s[o+1]===ROAD||s[o-N]===ROAD||s[o+N]===ROAD))on[p]=255}
    /* A picture of its own for each sheet, red for the first and black for the second. Never one picture painted over between the two: a browser may draw it late, and black on both sheets is paving. */gs.forEach((g,k)=>{const c=new OffscreenCanvas(w,h),q=c.getContext('2d')!,im=q.createImageData(w,h),D=im.data;for(let p=0,o=0;p<on.length;p++,o+=4){D[o]=k?0:255;D[o+3]=on[p]}q.putImageData(im,0,0);g.imageSmoothingEnabled=true;g.drawImage(c as any,i0*R-M,j0*R-M,w*R,h*R)})}}
const STEP=[1,-1,N,-N,N+1,N-1,-N+1,-N-1],SX=[0,0,0,0,1,-1,1,-1],SZ=[0,0,0,0,N,N,-N,-N];
