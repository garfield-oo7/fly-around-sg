import type {Pt,RegionData,Road} from '../core/types';import type {RawTile} from './format';import type {RoadMask} from './roadmask';
import {groundKerbs,groundWalls} from './groundKerbs';
import {YARDS} from './yards';
import {ring} from './format';import {RoadGrid} from './street';
/* Keeps road paint on the road. The survey draws many lines right along a kerb, or a little past it, as thin lines. Drawn at their true
   width, or swung into a zigzag, they would climb the kerb. Here each line is cut where it crosses a kerb, what lies beyond is dropped,
   and what runs beside a kerb is moved off it by half its width. */
type Ring=number[];interface Seg{a:Pt;e:Pt}const C=4;
export class Kerbs{private g=new Map<number,Seg[]>();
  constructor(t:RawTile,private m?:RoadMask){for(const k of t.kerb??[]){const p=ring(k);for(let i=1;i<p.length;i++){const a=p[i-1],e=p[i],s={a,e};for(let x=Math.floor((Math.min(a[0],e[0])-1.4)/C);x<=(Math.max(a[0],e[0])+1.4)/C;x++)for(let z=Math.floor((Math.min(a[1],e[1])-1.4)/C);z<=(Math.max(a[1],e[1])+1.4)/C;z++){const q=x*512+z;const l=this.g.get(q);if(l)l.push(s);else this.g.set(q,[s])}}}}
  /** Nearest kerb point within a metre, or `r` up to 1.4. */
  private near(x:number,z:number,r=1){let D=r*r,o:{x:number;z:number;s:Seg}|null=null;for(const s of this.g.get(Math.floor(x/C)*512+Math.floor(z/C))??[]){const dx=s.e[0]-s.a[0],dz=s.e[1]-s.a[1],u=Math.max(0,Math.min(1,((x-s.a[0])*dx+(z-s.a[1])*dz)/(dx*dx+dz*dz||1))),X=s.a[0]+dx*u,Z=s.a[1]+dz*u,d=(X-x)**2+(Z-z)**2;if(d<D){D=d;o={x:X,z:Z,s}}}return o}
  /** How far a swing of length `l` from x, z towards dx, dz may go before a kerb stops it, with `m` to spare. */
  swing(x:number,z:number,dx:number,dz:number,l:number,m:number){const L=l+m;let o=l;for(const s of this.g.get(Math.floor(x/C)*512+Math.floor(z/C))??[]){const u=s.e[0]-s.a[0],v=s.e[1]-s.a[1],D=dx*v-dz*u;if(Math.abs(D)<1e-9)continue;const t=((s.a[0]-x)*v-(s.a[1]-z)*u)/D,w=((s.a[0]-x)*dz-(s.a[1]-z)*dx)/D;if(t>0&&t<L&&w>=0&&w<=1)o=Math.min(o,Math.max(0,t-m))}return o}
  /** Any kerb in the squares round a point? A quick no for most of them. */
  close(x:number,z:number,r:number){for(let i=Math.floor((x-r)/C);i<=(x+r)/C;i++)for(let j=Math.floor((z-r)/C);j<=(z+r)/C;j++)if(this.g.has(i*512+j))return true;return false}
  beside(x:number,z:number,r:number){return!!this.near(x,z,r)}
  /** Kerbs between two points. */
  crossings(x:number,z:number,X:number,Z:number){const dx=X-x,dz=Z-z,n=Math.ceil(Math.hypot(dx,dz)/1.5)||1,seen=new Set<Seg>();let c=0;for(let q=0;q<=n;q++)for(const s of this.g.get(Math.floor((x+dx*q/n)/C)*512+Math.floor((z+dz*q/n)/C))??[]){if(seen.has(s))continue;seen.add(s);const u=s.e[0]-s.a[0],v=s.e[1]-s.a[1],D=dx*v-dz*u;if(Math.abs(D)<1e-9)continue;const t=((s.a[0]-x)*v-(s.a[1]-z)*u)/D,w=((s.a[0]-x)*dz-(s.a[1]-z)*dx)/D;if(t>=0&&t<=1&&w>=0&&w<1)c++}return c}
  /** The parts of a line that lie on the road, clear of the kerbs by `half`, half of all it covers. */
  fit(p:Pt[],half:number):Pt[][]{const M=this.m;if(!M?.any||p.length<2)return[p];
    // Cut at every kerb it crosses, and into pieces short enough to follow a bend.
    const parts:Pt[][]=[[p[0]]];let any=false;for(let i=1;i<p.length;i++){const a=p[i-1],e=p[i],dx=e[0]-a[0],dz=e[1]-a[1],l=Math.hypot(dx,dz);if(l<1e-3)continue;const cuts:number[]=[];const seen=new Set<Seg>(),n=Math.ceil(l/2);for(let q=0;q<=n;q++)for(const s of this.g.get(Math.floor((a[0]+dx*q/n)/C)*512+Math.floor((a[1]+dz*q/n)/C))??[]){if(seen.has(s))continue;seen.add(s);const u=s.e[0]-s.a[0],v=s.e[1]-s.a[1],D=dx*v-dz*u;if(Math.abs(D)<1e-9)continue;const t=((s.a[0]-a[0])*v-(s.a[1]-a[1])*u)/D,w=((s.a[0]-a[0])*dz-(s.a[1]-a[1])*dx)/D;if(t>=0&&t<=1&&w>=0&&w<=1)cuts.push(t)}
      if(seen.size)any=true;for(const t of cuts.sort((x,y)=>x-y)){const c:Pt=[a[0]+dx*t,a[1]+dz*t];parts[parts.length-1].push(c);parts.push([c])}const last=parts[parts.length-1],f=last[last.length-1],r=Math.hypot(e[0]-f[0],e[1]-f[1]),k=seen.size?Math.ceil(r/1.5):1;for(let q=1;q<=k;q++)last.push([f[0]+(e[0]-f[0])*q/k,f[1]+(e[1]-f[1])*q/k])}
    if(!any)return[p];const out:Pt[][]=[];
    for(const q of parts){if(q.length<2)continue;let L=0;for(let i=1;i<q.length;i++)L+=Math.hypot(q[i][0]-q[i-1][0],q[i][1]-q[i-1][1]);if(L<.12)continue;
      // On the road? Kerb cells count for neither side, so look a little to both sides as well.
      if(parts.length>1){let on=0,off=0;for(let i=1;i<q.length;i++){const a=q[i-1],e=q[i],l=Math.hypot(e[0]-a[0],e[1]-a[1])||1,nx=-(e[1]-a[1])/l*.55,nz=(e[0]-a[0])/l*.55,x=(a[0]+e[0])/2,z=(a[1]+e[1])/2;if(M.road(x,z))on+=2;else{const s=(M.road(x+nx,z+nz)?1:0)+(M.road(x-nx,z-nz)?1:0);if(s)on+=s;else off+=2}}if(off>on)continue}
      const need=half+.05;out.push(q.map((v,i)=>{const a=q[Math.max(0,i-1)],e=q[Math.min(q.length-1,i+1)],l=Math.hypot(e[0]-a[0],e[1]-a[1])||1,k=this.near(v[0],v[1]);if(!k)return v;const kx=k.s.e[0]-k.s.a[0],kz=k.s.e[1]-k.s.a[1],kl=Math.hypot(kx,kz)||1;if(Math.abs(kx*(e[0]-a[0])+kz*(e[1]-a[1]))/kl/l<.75){
          // A kerb across its end: stop short of it.
          if(i&&i<q.length-1)return v;const o=q[i?i-1:1],D=Math.hypot(v[0]-o[0],v[1]-o[1]),d=Math.hypot(v[0]-k.x,v[1]-k.z);if(d>.05||D<.2)return v;return[v[0]+(o[0]-v[0])*.05/D,v[1]+(o[1]-v[1])*.05/D] as Pt}
        let dx=v[0]-k.x,dz=v[1]-k.z,d=Math.hypot(dx,dz);if(d>=need)return v;const nx=-kz/kl,nz=kx/kl;
        // The road side of that kerb, by the mask, in case the survey put the line on the wrong side or right on it.
        const s=M.road(k.x+nx*.8,k.z+nz*.8)?M.road(k.x-nx*.8,k.z-nz*.8)?Math.sign(dx*nx+dz*nz)||1:1:-1;void d;return[k.x+nx*s*need,k.z+nz*s*need] as Pt}))}
    return out.map(slim)}}
/** Drops points that lie on the straight between their neighbours. */
function slim(p:Pt[]){const o=[p[0]];for(let i=1;i+1<p.length;i++){const a=o[o.length-1],e=p[i+1],l=Math.hypot(e[0]-a[0],e[1]-a[1]);if(l>30||l<.01||Math.abs((p[i][0]-a[0])*(e[1]-a[1])-(p[i][1]-a[1])*(e[0]-a[0]))/l>.012)o.push(p[i])}o.push(p[p.length-1]);return o}
const EDGE=/^(I|G|O|P|K|S|M|A|A2|C1|R|F|Q|Q1|Q2)$/,FOOT=/^(footway|path|steps|pedestrian|cycleway|track|corridor|bridleway|raceway|crossing|platform)$/;
/** The survey keeps some old edge lines that were left behind when a kerb was moved: paint on a pavement. A line belongs to the road only
    if no kerb parts it from the middle of a road or from a line between lanes. A middle that runs right by
    a kerb is no proof for zigzags and lane lines: the map may still have it where the road was before. Must run before `RoadMask`, which grows asphalt out from every line. */
// Filter markings against the original survey. Cutting a projected edge
// first can split a long centreline into false stop lines at Whampoa.
export function prepareStreets(t:RawTile,d:RegionData){
  if(t.kerb?.length&&t.lane)t.lane=onRoad(t,d);
  groundKerbs(t);
  groundWalls(t,d.roads)
}

/** Lane filtering precedes the hand-drawn bus yards in both the build and worker. */
export function streetSurvey(t:RawTile,d:RegionData){
  prepareStreets(t,d);
  const yard=YARDS[t.i+'_'+t.j];
  if(yard)for(const q of ['kerb','lane','link','rail'] as const)
    if(yard[q])t[q]=[...t[q]??[],...yard[q]!] as number[][];
  return yard
}

export function onRoad(t:RawTile,d:RegionData,note?:(code:string,metres:number,p:Pt)=>void):Ring[]{const K=new Kerbs(t),ok=(r:Road)=>!r.tunnel&&!r.bridge&&(r.layer??0)>=0&&!FOOT.test(r.cls),main=new RoadGrid(d.roads,r=>ok(r)&&r.cls!=='service'),side=new RoadGrid(d.roads,r=>ok(r)&&r.cls==='service'),out:Ring[]=[];
  // Lines between lanes, and arrows, are only ever painted where cars drive. One that runs right by a kerb is left over itself.
  const L=new Map<number,Pt[]>(),mark=(x:number,z:number)=>{if(K.beside(x,z,.95))return;const k=Math.floor(x/8)*512+Math.floor(z/8);(L.get(k)??L.set(k,[]).get(k)!).push([x,z])};for(const q of t.lane??[])if(/^(B|B1|B2|C|E|H|D|T|L|A1)$/.test(String(q[0]))){const p=ring(q.slice(1));for(let i=1;i<p.length;i++){const a=p[i-1],e=p[i],n=Math.max(1,Math.ceil(Math.hypot(e[0]-a[0],e[1]-a[1])/3));for(let k=0;k<n;k++)mark(a[0]+(e[0]-a[0])*(k+.5)/n,a[1]+(e[1]-a[1])*(k+.5)/n)}}for(let i=0;i+1<(t.arrow?.length??0);i+=4)mark(t.arrow![i]/10,t.arrow![i+1]/10);
  const lane=(x:number,z:number)=>{for(let i=-1;i<2;i++)for(let j=-1;j<2;j++)for(const q of L.get((Math.floor(x/8)+i)*512+Math.floor(z/8)+j)??[])if((q[0]-x)**2+(q[1]-z)**2<64&&!K.crossings(q[0],q[1],x,z))return true;return false};
  const off=(x:number,z:number,old:boolean)=>{if(!K.close(x,z,9))return false;const a=main.near(x,z,14);if(!a||!(K.crossings(a.x,a.z,x,z)&1)&&!(old&&K.beside(a.x,a.z,1.3))||K.beside(x,z,.6))return false;return!lane(x,z)&&!main.some(x,z,16,(u,v)=>!(old&&K.beside(u,v,1.3))&&!(K.crossings(u,v,x,z)&1))&&!side.some(x,z,9,(u,v)=>!(K.crossings(u,v,x,z)&1))};
  for(const q of t.lane??[]){const c=String(q[0]);if(!EDGE.test(c)&&!/^(B|B1|B2|C)$/.test(c)){out.push(q);continue}const p=ring(q.slice(1));let run:Pt[]=[p[0]],bad=0,any=false;const keep:Pt[][]=[];
    for(let i=1;i<p.length;i++){const a=p[i-1],e=p[i],l=Math.hypot(e[0]-a[0],e[1]-a[1]),n=Math.max(1,Math.ceil(l/3));for(let k=0;k<n;k++){const u=(k+.5)/n;if(off(a[0]+(e[0]-a[0])*u,a[1]+(e[1]-a[1])*u,/^[OPQBC]/.test(c))){any=true;bad+=l/n;if(run.length>1)keep.push(run);run=[]}else{if(!run.length)run.push([a[0]+(e[0]-a[0])*k/n,a[1]+(e[1]-a[1])*k/n]);const w=(k+1)/n;if(run.length>1&&k)run[run.length-1]=[a[0]+(e[0]-a[0])*w,a[1]+(e[1]-a[1])*w];else run.push([a[0]+(e[0]-a[0])*w,a[1]+(e[1]-a[1])*w])}}}
    if(!any||bad<2){out.push(q);continue}if(run.length>1)keep.push(run);note?.(c,bad,p[0]);for(const r of keep)out.push([q[0],...r.flatMap(v=>[Math.round(v[0]*10),Math.round(v[1]*10)])])}
  return out}
