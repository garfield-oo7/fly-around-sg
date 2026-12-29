import {X0,X1,Z0,Z1,nearBeds,besideBeds} from '../survey';
import * as T from 'three';
import type {Ctx,Pt} from '../../../core/types';
import {segDist} from '../../../core/geo';
import {field} from '../../marinasouth/sheet';
import {TREES} from './grove';import {Model} from './util';import {spot} from '../lamps';
/* Planting of Bay South. Between the paths the Gardens are not lawn but drifts of low plants, with shrubs, palms and small trees standing
   in them. The beds fill whatever the map leaves free of paths, water, buildings, plazas and the few open lawns. */
const S=3;
/** Lawns people sit on: x, z, radius. */
const LAWN:[number,number,number][]=[[923,190,27],[886,405,25],[683,85,46],[836,212,20],[765,400,40],[995,255,24],[1140,225,44]];
export function buildBeds(c:Ctx){const d=c.data,n=Math.ceil((X1-X0)/S)+1,m=Math.ceil((Z1-Z0)/S)+1,R=10,D=new Float32Array(n*m).fill(R);
  // bed() subtracts half a metre and caps its result at 9. No greater
  // distance changes the planting, including the noise threshold at 6.
  const seg=(a:Pt,b:Pt,w:number)=>{const i0=Math.max(0,Math.floor((Math.min(a[0],b[0])-w-R-X0)/S)),i1=Math.min(n-1,Math.ceil((Math.max(a[0],b[0])+w+R-X0)/S)),j0=Math.max(0,Math.floor((Math.min(a[1],b[1])-w-R-Z0)/S)),j1=Math.min(m-1,Math.ceil((Math.max(a[1],b[1])+w+R-Z0)/S));for(let j=j0;j<=j1;j++)for(let i=i0;i<=i1;i++){const k=j*n+i,q=segDist(X0+i*S,Z0+j*S,a,b)-w;if(q<D[k])D[k]=q}};
  // The same even-odd test as inPoly, sharing crossings along each row.
  const crossings:number[]=[];
  const solid=(p:Pt[],pad:number)=>{
    if(!nearBeds(p))return;
    let lo=Infinity,hi=-Infinity;
    for(let i=0;i<p.length;i++){
      seg(p[i],p[(i+1)%p.length],pad);
      lo=Math.min(lo,p[i][1]);hi=Math.max(hi,p[i][1])
    }
    for(let j=Math.max(0,Math.floor((lo-Z0)/S));j<m&&Z0+j*S<hi;j++){
      const z=Z0+j*S;
      crossings.length=0;
      for(let i=0,k=p.length-1;i<p.length;k=i++){
        const a=p[i],b=p[k];
        if((a[1]>z)!==(b[1]>z))crossings.push((b[0]-a[0])*(z-a[1])/(b[1]-a[1])+a[0])
      }
      crossings.sort((a,b)=>a-b);
      for(let k=0;k+1<crossings.length;k+=2){
        const left=crossings[k],right=crossings[k+1];
        for(let i=Math.max(0,Math.floor((left-X0)/S));i<n&&X0+i*S<right;i++)
          if(X0+i*S>=left)D[j*n+i]=-9
      }
    }
  };
  for(const r of d.roads)if(besideBeds(r))for(let i=1;i<r.pts.length;i++)seg(r.pts[i-1],r.pts[i],r.width/2+.5);
  for(const a of d.areas)if(/water|canal|plaza|parking|fountain|pool|construction|pitch|playground/.test(a.kind))solid(a.poly,1.2);for(const b of d.buildings)if(!b.part)solid(b.poly,1.6);
  for(const[x,z,,w]of TREES)solid(Array.from({length:12},(_,i)=>[x+Math.cos(i*.5236)*w*.2,z+Math.sin(i*.5236)*w*.2] as Pt),2);
  const r=c.rand(613),hash=(x:number,z:number)=>{const s=Math.sin(x*127.1+z*311.7)*43758.5453;return s-Math.floor(s)},vn=(x:number,z:number)=>{const i=Math.floor(x),j=Math.floor(z),u=x-i,v=z-j,a=u*u*(3-2*u),b=v*v*(3-2*v);return(hash(i,j)*(1-a)+hash(i+1,j)*a)*(1-b)+(hash(i,j+1)*(1-a)+hash(i+1,j+1)*a)*b};
  // How far inside a bed a point is. Beds hug the paths and the water; the middle of a wide plot opens into grass here and there.
  const bed=(x:number,z:number)=>{const i=Math.round((x-X0)/S),j=Math.round((z-Z0)/S);if(i<0||j<0||i>=n||j>=m)return-9;let k=D[j*n+i]-.5;for(const[a,b,w]of LAWN)k=Math.min(k,Math.hypot(x-a,z-b)-w);if(k<=0)return k;k=Math.min(k,(vn(x*.05+3,z*.05)*.65+vn(x*.13,z*.13+8)*.35-.40+(k<6?.09:0))*22);return Math.min(k,c.ground(x,z)>.6?9:-1)};
  field(c,X0,Z0,X1,Z1,S,bed,2);
  const v=c.kit.veg,M=new Model(c.root,'beds'),G=[0,1,2,3].map(puff),L=[0x4a6630,0x5d7a34,0x3a5428,0x6f7f3a,0x56683f,0x7d5a44,0x8a8a4c];let bush=0,tall=0;
  // Shrubs stand in clumps of one kind. From the air each is a tufted mound; within 50 m real leaves take its place.
  for(let q=0;q<4000&&bush<900;q++){const x=X0+r()*(X1-X0),z=Z0+r()*(Z1-Z0),k=bed(x,z);if(k<1)continue;if(vn(x*.09+40,z*.09)<.36)continue;const col=L[Math.floor(hash(Math.floor(x/9),Math.floor(z/9))*L.length)],n=2+(r()*4|0);for(let i=0;i<n;i++){const a=r()*6.283,e=r()*2.4,X=x+Math.cos(a)*e,Z=z+Math.sin(a)*e,s=.7+r()*r()*1.9,y=c.ground(X,Z);if(bed(X,Z)<.5)continue;M.add(G[r()*4|0],puffMat(),col,{x:X,y:y+s*.22,z:Z,ry:r()*6.283,s:[s*(1+r()*.4),s*(.75+r()*.5),s]});if(i<2)v.add(r()<.75?'shrub':'fern',X,Z,{h:s*1.25,spread:1.3,solid:false});bush++}}
  M.flush({noMirror:true,cast:false});
  for(let q=0;q<5000&&tall<130;q++){const x=X0+r()*(X1-X0),z=Z0+r()*(Z1-Z0),k=bed(x,z);if(k<2.2)continue;const s=vn(x*.03+11,z*.03+5),u=r();const w=s<.42?(u<.6?'fanpalm':'royalpalm'):s<.55?(u<.5?'frangipani':'yellowflame'):s<.7?(u<.5?'tembusu':'seaalmond'):u<.55?'angsana':u<.8?'raintree':'coconut';const H:{[k:string]:[number,number]}={fanpalm:[4,8],royalpalm:[8,14],frangipani:[3.5,6],yellowflame:[6,11],tembusu:[8,16],seaalmond:[6,11],angsana:[8,14],raintree:[8,13],coconut:[7,12]};const[a,b]=H[w];v.add(w,x,z,{h:a+(b-a)*r(),spread:.8+r()*.4});if(tall%3<2)spot(c,x+.7,z,s<.42?2.8:4.4,.8);tall++}
}
/** Lumpy mound, flat underneath. */
const puff=(seed:number)=>{const g=new T.IcosahedronGeometry(1,1),p=g.attributes.position as T.BufferAttribute;for(let i=0;i<p.count;i++){const x=p.getX(i),y=p.getY(i),z=p.getZ(i),k=.80+.34*Math.abs(Math.sin(x*4.1+seed*2)*Math.cos(z*3.7+seed)+.4*Math.sin(y*6+x*3+seed*5));p.setXYZ(i,x*k,Math.max(-.25,y*k),z*k)}g.computeVertexNormals();g.deleteAttribute('uv');return g};
let pm:T.MeshStandardMaterial|undefined;
export function puffMat(){if(pm)return pm;const m=pm=new T.MeshStandardMaterial({vertexColors:true,roughness:.9});m.name='puff';m.onBeforeCompile=sh=>{sh.vertexShader=sh.vertexShader.replace('#include <common>','#include <common>\nvarying vec3 wp;').replace('#include <project_vertex>','#include <project_vertex>\nwp=(modelMatrix*vec4(transformed,1.)).xyz;');
    sh.fragmentShader=sh.fragmentShader.replace('#include <common>',`#include <common>
      varying vec3 wp;float ph(vec3 p){p=fract(p*.1031);p+=dot(p,p.zyx+31.32);return fract((p.x+p.y)*p.z);}float pn(vec3 p){vec3 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(mix(ph(i),ph(i+vec3(1,0,0)),f.x),mix(ph(i+vec3(0,1,0)),ph(i+vec3(1,1,0)),f.x),f.y),mix(mix(ph(i+vec3(0,0,1)),ph(i+vec3(1,0,1)),f.x),mix(ph(i+vec3(0,1,1)),ph(i+vec3(1,1,1)),f.x),f.y),f.z);}`)
    .replace('#include <color_fragment>',`#include <color_fragment>
      float dd=distance(wp,cameraPosition);if(fract(52.9829189*fract(dot(floor(gl_FragCoord.xy),vec2(.06711056,.00583715))))>smoothstep(38.,55.,dd))discard;float pa=pn(wp*4.3),pb=pn(wp*11.);float ny=inverseTransformDirection(normalize(vNormal),viewMatrix).y;diffuseColor.rgb*=(.38+.85*pa+.5*pb)*mix(.34,1.32,smoothstep(-.15,.85,ny+.3*(pb-.5)))*mix(vec3(1.),vec3(1.18,1.1,.75),smoothstep(.5,.8,pa));`)
    .replace('#include <normal_fragment_maps>','#include <normal_fragment_maps>\nnormal=normalize(normal+(viewMatrix*vec4(pn(wp*4.3+3.)-.5,.25,pn(wp*4.3+11.)-.5,0.)).xyz*1.3);')};m.customProgramCacheKey=()=>'sg-puff';return m}
