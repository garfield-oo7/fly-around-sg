import * as T from 'three';
import type {Ctx,Pt} from '../../core/types';
import {inPoly,segDist} from '../../core/geo';
import {uniforms} from '../../core/env';
/* Loose ground laid over the painted ground: clay, crushed stone, planting beds. Follows the terrain, and frays into the grass at its edge.
   aG: metres in from the edge, metres across from the middle of a track, metres along it, kind (0 clay, 1 crushed stone, 2 bed of low plants, 3 mulch). */
let sheetM:T.MeshStandardMaterial|undefined;
export function sheetMat(){if(sheetM)return sheetM;const m=sheetM=new T.MeshStandardMaterial({vertexColors:true,roughness:.96,metalness:0,transparent:true,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-2,polygonOffsetUnits:-2});m.name='sheet';m.userData.noMirror=true;
  m.onBeforeCompile=sh=>{Object.assign(sh.uniforms,uniforms);sh.vertexShader=sh.vertexShader.replace('#include <common>','#include <common>\nattribute vec4 aG;varying vec4 vG;varying vec3 wp;').replace('#include <project_vertex>','#include <project_vertex>\nvG=aG;wp=(modelMatrix*vec4(transformed,1.)).xyz;');
    sh.fragmentShader=sh.fragmentShader.replace('#include <common>',`#include <common>
      varying vec4 vG;varying vec3 wp;uniform float uWet;vec2 dN=vec2(0.);float dR=0.;float h2(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
      float n2(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h2(i),h2(i+vec2(1,0)),f.x),mix(h2(i+vec2(0,1)),h2(i+vec2(1,1)),f.x),f.y);}
      float fb(vec2 p){return n2(p)*.5+n2(p*2.1+7.)*.27+n2(p*4.7+3.)*.15+n2(p*9.7)*.08;}`)
    .replace('#include <color_fragment>',`#include <color_fragment>
      {vec2 p=wp.xz;float px=length(fwidth(p)),K=floor(vG.w+.5),big=fb(p*.035),md=fb(p*.16+5.),gr=n2(p*9.)*.6+n2(p*23.)*.4,nr=1.-smoothstep(.03,.16,px),al=1.;vec3 k;
      if(K<.5){// Clay with crushed stone tracked into it, dark where it is damp, ribbed where the diggers turn.
        vec3 clay=mix(vec3(.265,.185,.118),vec3(.36,.275,.19),md),st=mix(vec3(.25,.232,.205),vec3(.35,.33,.295),gr);k=mix(clay,st,smoothstep(.47,.62,big+.2*(md-.5)));vec2 w=p+(vec2(fb(p*.05),fb(p*.05+40.))-.5)*26.;float tr=abs(fract(w.y*.21)-.5)*2.,rut=smoothstep(.62,.92,tr)*smoothstep(.35,.7,fb(p*.03+11.));
        k*=1.-.26*rut;k*=mix(1.,.55,smoothstep(.52,.72,fb(p*.028+23.))*smoothstep(.35,.6,md));k*=.84+.34*md;al=smoothstep(-.6,2.6,vG.x+(fb(p*.55)-.5)*5.);}
      else if(K<1.5){float a=abs(vG.y),wh=1.-smoothstep(.28,.62,abs(a-1.05+(n2(p*.13)-.5)*.35));k=mix(vec3(.225,.207,.178),vec3(.33,.31,.27),md*.7+gr*.3*nr);k*=1.+(gr-.5)*.55*nr;k=mix(k,vec3(.25,.19,.13),smoothstep(.5,.75,big)*.6);k*=1.+.10*wh;k=mix(k,k*.62,smoothstep(.60,.72,fb(vec2(vG.y*.6,vG.z*.13)+7.))*wh);
        // Weeds hold on between the wheels and along the sides.
        float gs=(1.-smoothstep(.15,.6,a))*smoothstep(.42,.62,n2(vG.zz*.11+3.)*.5+n2(p*1.3)*.5)*step(.001,abs(vG.y));k=mix(k,vec3(.12,.145,.055)*(.7+.6*n2(p*3.)),gs*.8);al=smoothstep(-.35,1.05,vG.x+(fb(p*1.6)-.5)*1.3+(n2(p*5.)-.5)*.4);}
      else if(K<2.5){float c1=n2(p*2.2)*.5+n2(p*5.3+4.)*.5;k=mix(vec3(.030,.055,.016),vec3(.115,.165,.045),c1);k*=.7+.6*n2(p*11.);
        // Drifts of one plant after another, each a few metres across: lime, bronze, grey-green, a few in flower.
        vec2 q=p+(vec2(n2(p*.35),n2(p*.35+9.))-.5)*4.5,b=floor(q/6.5),o=fract(q/6.5);float m=9.,id=0.;for(int j=-1;j<2;j++)for(int i=-1;i<2;i++){vec2 g=vec2(i,j),w=g+vec2(h2(b+g),h2(b+g+17.))-o;float d=dot(w,w);if(d<m){m=d;id=h2(b+g+41.);}}
        vec3 tn=id<.30?vec3(1.):id<.48?vec3(1.30,1.24,.85):id<.62?vec3(.72,.84,.95):id<.72?vec3(1.18,.80,.85):id<.86?vec3(.80,.98,.62):vec3(1.12,1.1,1.0);k*=tn;if(id>.90){float fl=smoothstep(.60,.72,n2(p*4.1)*.6+n2(p*9.)*.4);k=mix(k,id>.95?vec3(.30,.10,.15):vec3(.27,.23,.09),fl*.45);}
        // The low sun side of each clump is lit, the gaps between are black.
        k*=.62+.62*smoothstep(.25,.75,n2(p*1.35+2.));al=smoothstep(0.,.35,vG.x+(n2(p*1.7)-.5)*.5);dN=(vec2(n2(p*3.+.3),n2(p*3.+9.))-.5)*1.6*nr;}
      else{k=mix(vec3(.105,.070,.045),vec3(.19,.135,.09),gr*nr+.5*(1.-nr))*(.8+.4*md);al=smoothstep(0.,.3,vG.x+(n2(p*2.)-.5)*.3);}
      diffuseColor.rgb=k*vColor.rgb;diffuseColor.a=al;if(al<.01)discard;}`)
    .replace('#include <roughnessmap_fragment>','#include <roughnessmap_fragment>\nroughnessFactor=clamp(roughnessFactor+dR-uWet*.4,.05,1.);')
    .replace('#include <normal_fragment_maps>','#include <normal_fragment_maps>\nnormal=normalize(normal-(viewMatrix*vec4(dN.x,0.,dN.y,0.)).xyz);')};
  m.customProgramCacheKey=()=>'sg-sheet';return m}
const put=(c:Ctx,P:number[],G:number[],tint:number)=>{const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(P,3));g.setAttribute('aG',new T.Float32BufferAttribute(G,4));g.setAttribute('normal',new T.Float32BufferAttribute(P.map((_,i)=>i%3===1?1:0),3));c.batch.add(g,sheetMat(),tint,{},{cast:false})};
const lift=.05;
/** Covers a polygon. The edge wanders by a metre or two for clay, less for beds. */
export function patch(c:Ctx,poly:Pt[],kind:0|1|2|3=0,tint=0xffffff,step=kind>1?1.5:4){const xs=poly.map(p=>p[0]),zs=poly.map(p=>p[1]),x0=Math.min(...xs)-step,z0=Math.min(...zs)-step,n=Math.ceil((Math.max(...xs)+step-x0)/step),m=Math.ceil((Math.max(...zs)+step-z0)/step),D:number[]=[];
  for(let j=0;j<=m;j++)for(let i=0;i<=n;i++){const x=x0+i*step,z=z0+j*step;let d=1e9;poly.forEach((a,k)=>{const b=poly[(k+1)%poly.length];d=Math.min(d,segDist(x,z,a,b))});D.push(inPoly(x,z,poly)?d:-d)}
  const P:number[]=[],G:number[]=[];const v=(i:number,j:number)=>{const x=x0+i*step,z=z0+j*step;P.push(x,c.ground(x,z)+lift,z);G.push(D[j*(n+1)+i],0,0,kind)};for(let j=0;j<m;j++)for(let i=0;i<n;i++){if(Math.max(D[j*(n+1)+i],D[j*(n+1)+i+1],D[(j+1)*(n+1)+i],D[(j+1)*(n+1)+i+1])<-1.5)continue;v(i,j);v(i,j+1);v(i+1,j);v(i+1,j);v(i,j+1);v(i+1,j+1)}
  if(P.length)put(c,P,G,tint)}
/** Covers whatever a function of x and z calls inside: it gives the metres in from the nearest edge, below 0 outside. */
export function field(c:Ctx,x0:number,z0:number,x1:number,z1:number,step:number,f:(x:number,z:number)=>number,kind:0|1|2|3,tint=0xffffff){const n=Math.ceil((x1-x0)/step),m=Math.ceil((z1-z0)/step),D=new Float32Array((n+1)*(m+1));for(let j=0;j<=m;j++)for(let i=0;i<=n;i++)D[j*(n+1)+i]=f(x0+i*step,z0+j*step);
  let P:number[]=[],G:number[]=[];const v=(i:number,j:number)=>{const x=x0+i*step,z=z0+j*step;P.push(x,c.ground(x,z)+lift,z);G.push(D[j*(n+1)+i],0,0,kind)};
  // In squares of 160 m, so that what is behind the camera is not drawn.
  const K=Math.ceil(160/step);for(let J=0;J<m;J+=K)for(let I=0;I<n;I+=K){P=[];G=[];for(let j=J;j<Math.min(m,J+K);j++)for(let i=I;i<Math.min(n,I+K);i++){const a=D[j*(n+1)+i],b=D[j*(n+1)+i+1],d=D[(j+1)*(n+1)+i],e=D[(j+1)*(n+1)+i+1];if(Math.max(a,b,d,e)<=-.4)continue;v(i,j);v(i,j+1);v(i+1,j);v(i+1,j);v(i,j+1);v(i+1,j+1)}if(P.length)put(c,P,G,tint)}}
/** A track along a line. */
export function track(c:Ctx,line:Pt[],w:number,kind:0|1|2|3=1,tint=0xffffff){const L=new T.CatmullRomCurve3(line.map(p=>new T.Vector3(p[0],0,p[1])),false,'centripetal'),len=L.getLength(),n=Math.max(2,Math.round(len/5)),o=w/2+.9,A=[-o,-w/4,0,w/4,o],P:number[]=[],G:number[]=[],R:{p:number[][];l:number}[]=[];
  for(let i=0;i<=n;i++){const p=L.getPointAt(i/n),t=L.getTangentAt(i/n);R.push({p:A.map(a=>{const x=p.x-t.z*a,z=p.z+t.x*a;return[x,c.ground(x,z)+lift+.01,z]}),l:i/n*len})}
  const v=(i:number,k:number)=>{P.push(...R[i].p[k]);G.push(w/2-Math.abs(A[k]),A[k]||.002,R[i].l,kind)};for(let i=0;i<n;i++)for(let k=0;k<4;k++){v(i,k);v(i,k+1);v(i+1,k);v(i+1,k);v(i,k+1);v(i+1,k+1)}
  // Tracks run the other way round from the grid above, so their faces are turned to look up.
  const a=new T.Vector3(P[3]-P[0],0,P[5]-P[2]).cross(new T.Vector3(P[6]-P[0],0,P[8]-P[2]));if(a.y<0)for(let i=0;i<P.length;i+=9)for(let k=0;k<3;k++){[P[i+3+k],P[i+6+k]]=[P[i+6+k],P[i+3+k]]}if(a.y<0)for(let i=0;i<G.length;i+=12)for(let k=0;k<4;k++)[G[i+4+k],G[i+8+k]]=[G[i+8+k],G[i+4+k]];put(c,P,G,tint)}
/** Polygon of a band `w` wide along a line, for the ground paint. */
export function strip(line:Pt[],w:number,n=Math.max(2,line.length*6)):Pt[]{const L=new T.CatmullRomCurve3(line.map(p=>new T.Vector3(p[0],0,p[1])),false,'centripetal'),l:Pt[]=[],r:Pt[]=[];for(let i=0;i<=n;i++){const p=L.getPoint(i/n),t=L.getTangent(i/n),q=Math.hypot(t.x,t.z);l.push([p.x-t.z/q*w/2,p.z+t.x/q*w/2]);r.push([p.x+t.z/q*w/2,p.z-t.x/q*w/2])}return[...l,...r.reverse()]}
