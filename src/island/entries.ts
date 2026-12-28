import {box,clamp,inPoly} from '../core/geo';
import type {Ground} from '../core/ground';
import type {Pt,Road} from '../core/types';
/* Where a driveway or a footpath leaves the road the kerb is let down and no railing stands. The survey draws both straight across at some of them. */
interface Way{ax:number;az:number;bx:number;bz:number;w:number}
const CELL=24,key=(x:number,z:number)=>Math.floor(x/CELL)*4096+Math.floor(z/CELL);
/** Ways into car parks, estates and loading bays, sorted into squares. With `feet`, footpaths and cycle paths as well. */
export function drives(roads:Road[],feet=false){const by=new Map<number,Way[]>();for(const r of roads){const foot=feet&&/^(footway|cycleway|path)$/.test(r.cls);if(r.cls!=='service'&&!foot||r.tunnel||r.bridge||(r.layer??0)!==0)continue;for(let i=1;i<r.pts.length;i++){const a=r.pts[i-1],b=r.pts[i],o:Way={ax:a[0],az:a[1],bx:b[0],bz:b[1],w:foot?clamp(r.width||2,1.6,3):clamp(r.width||4,3.4,8)};
  for(let x=Math.floor(Math.min(a[0],b[0])/CELL);x<=Math.floor(Math.max(a[0],b[0])/CELL);x++)for(let z=Math.floor(Math.min(a[1],b[1])/CELL);z<=Math.floor(Math.max(a[1],b[1])/CELL);z++){const k=x*4096+z;(by.get(k)??by.set(k,[]).get(k)!).push(o)}}}return by}
export const lowKey=(x:number,z:number)=>Math.round(x)+','+Math.round(z);
/** The same lines, in tenths of a metre as in the tile, with a gap at each driveway that crosses them and inside each of `polys`. */
export function opened(lines:number[][]|undefined,ways:ReturnType<typeof drives>,polys:Pt[][]=[],/** Takes the ends where a line was cut: the kerb slopes down to them. */ low?:Set<string>,ground?:Ground){if(!lines||!ways.size&&!polys.length&&!ground)return lines;const P=polys.map(p=>({p,k:box(p)})),out:number[][]=[];
  for(const l of lines){const cuts:[number,number][]=[];let d=0;const D=[0];
    for(let i=2;i<l.length;i+=2){const x0=l[i-2]/10,z0=l[i-1]/10,x1=l[i]/10,z1=l[i+1]/10,ux=x1-x0,uz=z1-z0,L=Math.hypot(ux,uz);D.push(d+L);if(L<.01)continue;
      if(ways.size){const seen=new Set<Way>(),n=Math.ceil(L/CELL);for(let q=0;q<=n;q++)for(const w of ways.get(key(x0+ux*q/n,z0+uz*q/n))??[]){if(seen.has(w))continue;seen.add(w);const vx=w.bx-w.ax,vz=w.bz-w.az,V=Math.hypot(vx,vz)||1,c=ux*vz-uz*vx,s=Math.abs(c)/L/V;if(s<.6)continue;/* It crosses, and does not run along. */const t=((w.ax-x0)*vz-(w.az-z0)*vx)/c,e=((w.ax-x0)*uz-(w.az-z0)*ux)/c;if(t<0||t>1||e<0||e>1)continue;const h=w.w/2/s+.15;cuts.push([d+t*L-h,d+t*L+h])}}
      for(const{p,k}of P){if(Math.max(x0,x1)<k.x0||Math.min(x0,x1)>k.x1||Math.max(z0,z1)<k.z0||Math.min(z0,z1)>k.z1)continue;const n=Math.ceil(L/.25);for(let q=0;q<n;q++){const t=(q+.5)/n;if(inPoly(x0+ux*t,z0+uz*t,p))cuts.push([d+q*L/n-.01,d+(q+1)*L/n+.01])}}
      // Surveyed kerbs can follow bridges. Only the stretches on land belong on the ground mesh.
      if(ground&&ground.shore(x0,z0)<L+1){
        const n=Math.ceil(L);
        for(let q=0;q<n;q++){
          const t=(q+.5)/n;
          if(ground.shore(x0+ux*t,z0+uz*t)<0)cuts.push([d+q*L/n,d+(q+1)*L/n])
        }
      }
      d+=L}
    if(!cuts.length){out.push(l);continue}cuts.sort((a,b)=>a[0]-b[0]);const at=(t:number)=>{let i=1;while(i<D.length-1&&D[i]<t)i++;const e=clamp((t-D[i-1])/(D[i]-D[i-1]||1),0,1),j=i*2;return[l[j-2]+(l[j]-l[j-2])*e,l[j-1]+(l[j+1]-l[j-1])*e]};
    let from=0;const piece=(a:number,b:number)=>{if(b-a<.4)return;const o=[...at(a)];if(a>0)low?.add(lowKey(o[0],o[1]));for(let i=0;i<D.length;i++)if(D[i]>a+.02&&D[i]<b-.02)o.push(l[i*2],l[i*2+1]);const e=at(b);if(b<d)low?.add(lowKey(e[0],e[1]));o.push(...e);out.push(o)};for(const[a,b]of cuts){if(a>from)piece(from,a);from=Math.max(from,b)}if(from<d)piece(from,d)}
  return out}
