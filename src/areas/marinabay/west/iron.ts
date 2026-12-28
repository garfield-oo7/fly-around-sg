import * as T from 'three';
import type {V3} from '../../../core/types';
import {uniforms} from '../../../core/env';import {LAMP_GLSL,lampNo} from '../lamps';
import type {Frame} from './util';
/* Old bridge steel: plates joined by rows of round rivets under many coats of paint. Every plate carries aP: metres along it, metres
   across it, its width, and a kind: 0 plain, 1 a rivet row by each long edge, 2 rows by both edges and stiffeners between, 3 a gusset studded all over. */
let iron:T.MeshStandardMaterial|undefined;
export function ironMat(){if(iron)return iron;const m=iron=new T.MeshStandardMaterial({vertexColors:true,roughness:.5,metalness:0});m.name='iron';
  m.onBeforeCompile=sh=>{Object.assign(sh.uniforms,uniforms);
    sh.vertexShader=sh.vertexShader.replace('#include <common>','#include <common>\nattribute vec4 aP;varying vec4 vI;varying vec3 wp,wn;').replace('#include <project_vertex>','#include <project_vertex>\nvI=aP;wp=(modelMatrix*vec4(transformed,1.)).xyz;wn=normalize(mat3(modelMatrix)*objectNormal);');
    sh.fragmentShader=sh.fragmentShader.replace('#include <common>',`#include <common>
      varying vec4 vI;varying vec3 wp,wn;uniform float uNight,uWet;${LAMP_GLSL}\nvec2 rG=vec2(0.);float rR=0.;
      float h31(vec3 p){p=fract(p*.1031);p+=dot(p,p.zyx+31.32);return fract((p.x+p.y)*p.z);}
      float vn3(vec3 p){vec3 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(mix(h31(i),h31(i+vec3(1,0,0)),f.x),mix(h31(i+vec3(0,1,0)),h31(i+vec3(1,1,0)),f.x),f.y),mix(mix(h31(i+vec3(0,0,1)),h31(i+vec3(1,0,1)),f.x),mix(h31(i+vec3(0,1,1)),h31(i+vec3(1,1,1)),f.x),f.y),f.z);}
      // One rivet head about the point d (metres): slope for the light, and a soft ring of dirt round its foot.
      void rivet(vec2 d,float px,inout vec2 g,inout float ring){const float R=.0155;float l=length(d);if(l<R)g+=d/R*.8*(1.-smoothstep(.006,.020,px));ring=max(ring,(1.-smoothstep(R,R+.010+px,l))*smoothstep(R-.004-px,R+.003,l)*(1.-smoothstep(.010,.045,px)));}`)
    .replace('#include <color_fragment>',`#include <color_fragment>
      {float px=max(length(dFdx(vI.xy)),length(dFdy(vI.xy))),K=floor(vI.w+.5),W=vI.z,ring=0.,jn=0.;
      if(K>2.5){vec2 b=(fract(vI.xy/.105)-.5)*.105;rivet(b,px,rG,ring);}else if(K>.5){float y=min(vI.y,W-vI.y),s=vI.y<W*.5?1.:-1.;const float P=.105;vec2 a=vec2((fract(vI.x/P)-.5)*P,(y-.055)*s);rivet(a,px,rG,ring);if(W>.5){a=vec2((fract(vI.x/P+.5)-.5)*P,(y-.125)*s);rivet(a,px,rG,ring);}
        // Plates meet every 3.6 m under a cover strip with two rivet columns each side.
        float j=(fract(vI.x/3.6)-.5)*3.6,aj=abs(j);jn=(1.-smoothstep(.002,.004+px,abs(aj-.19)))*.6;for(int i=0;i<2;i++){vec2 b=vec2(aj-.05-.09*float(i),(fract(vI.y/.11)-.5)*.11);b.x*=sign(j);if(aj<.19)rivet(b,px,rG,ring);}
        if(K>1.5){float q=(fract(vI.x/1.2)-.5)*1.2;vec2 b=vec2(abs(q)-.04,(fract(vI.y/.13)-.5)*.13);b.x*=sign(q);if(abs(q)<.08)rivet(b,px,rG,ring);jn=max(jn,(1.-smoothstep(.002,.005+px,abs(abs(q)-.08)))*.7);}}
      float n=vn3(wp*2.3),f=vn3(wp*14.),b=vn3(wp*.45),v=1.-abs(wn.y);
      // Paint gone chalky in patches, soot and rain runs down the sides, dust on the tops, and rust that weeps from joints and rivets.
      diffuseColor.rgb*=.90+.16*n+.10*(b-.5)+.07*(f-.5);float new_=mix(.82,1.,step(wp.z,-215.)),run=vn3(vec3(wp.x*6.,wp.y*.5,wp.z*6.))*.65+vn3(vec3(wp.x*17.,wp.y*1.2,wp.z*17.))*.35;
      diffuseColor.rgb*=mix(vec3(1.),vec3(.60,.585,.54),v*smoothstep(.5,.8,run)*(.22+.42*b)*(1.-.6*new_));diffuseColor.rgb*=mix(vec3(1.),vec3(.66,.64,.58),smoothstep(.7,1.,wn.y)*(.45+.5*smoothstep(.35,.75,n)));if(wn.y<-.6)diffuseColor.rgb*=.72;
      float ru=smoothstep(.64,.80,vn3(wp*3.7+9.)*.55+run*.25+b*.2)*(1.-.88*new_);diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.20,.085,.032)*(.6+.8*f),ru*.62);diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.23,.12,.055),max(ring,jn)*smoothstep(.5,.8,b+.3*f)*.45*(1.-.8*new_));
      diffuseColor.rgb*=(1.-max(.24*ring,.42*jn))*(1.+.10*new_);rR=.25*ru+.18*(n-.5);}`)
    .replace('#include <roughnessmap_fragment>','#include <roughnessmap_fragment>\nroughnessFactor=clamp(roughnessFactor+rR-uWet*.25*smoothstep(0.,.9,wn.y),.15,1.);')
    .replace('#include <normal_fragment_maps>',`#include <normal_fragment_maps>
      if(dot(rG,rG)>0.){vec3 q0=dFdx(-vViewPosition),q1=dFdy(-vViewPosition);vec2 s0=dFdx(vI.xy),s1=dFdy(vI.xy);float dt=s0.x*s1.y-s1.x*s0.y;if(abs(dt)>1e-12){vec3 U=normalize((q0*s1.y-q1*s0.y)/dt),V=normalize((q1*s0.x-q0*s1.x)/dt);normal=normalize(normal+U*rG.x+V*rG.y);}}`)
    .replace('#include <emissivemap_fragment>',`{float sh=.62-.38*wn.y;/* As photographed on 23 and 27 Nov 2026: Cavenagh Bridge red, brightest along the railing, and Anderson Bridge magenta, its two outer trusses only. */vec3 lc=vec3(1.,.012,.025)*(1.05*exp(-max(wp.y-3.7,0.)*1.1)+.32*exp(-max(wp.y-3.7,0.)*.22));if(wp.z<-215.){float lx=dot(wp.xz-vec2(-335.1,-253.2),vec2(.629,-.777)),o=max(smoothstep(4.,7.,lx),smoothstep(-9.,-11.6,lx)),lz=dot(wp.xz-vec2(-335.1,-253.2),vec2(-.777,-.629)),h=max(wp.y-2.53-.75*(1.-lz*lz/1109.),0.);lc=mix(vec3(.80,.78,.86)*.13,vec3(.68,.035,1.)*(.9*exp(-h*1.1)+.44*exp(-h*.07)),o);/* lamps in a row at the foot of the railing */lc+=vec3(1.,.42,1.)*3.*exp(-h*5.)*o*smoothstep(.75,.2,abs(fract(lz/1.96)-.5)*1.96)*step(.18,h31(vec3(floor(lz/1.96),3.,1.)));}totalEmissiveRadiance+=diffuseColor.rgb*lc*lampOn(${lampNo('bridges')}.,wp)*max(.12,sh);}`)};
  m.customProgramCacheKey=()=>'sg-iron6';return m}
/** Collects plates in a frame's own metres, then hands them over as one geometry per colour. */
export class Plates{private p:number[]=[];private a:number[]=[];
  /** A flat plate from its centre line: `u` runs along (length L from `o`), `v` across (width W, centred), facing u x v. */
  face(o:V3,u:V3,v:V3,W:number,kind=0,s0=0){const L=Math.hypot(...u),h=(k:number,t:number):V3=>[o[0]+u[0]*k+v[0]*t*W,o[1]+u[1]*k+v[1]*t*W,o[2]+u[2]*k+v[2]*t*W],A=h(0,-.5),B=h(1,-.5),C=h(1,.5),D=h(0,.5);this.p.push(...A,...B,...C,...A,...C,...D);const r=(x:number,y:number)=>this.a.push(s0+x,y,W,kind);r(0,0);r(L,0);r(L,W);r(0,0);r(L,W);r(0,W);return this}
  /** A straight member from a to b. `w` is its width along `side`, `d` its depth. Rivets on the faces named by `kinds`: top and bottom, sides. */
  beam(a:V3,b:V3,w:number,d:number,side:V3,kinds:[number,number]=[0,0],s0=0,ends=false){const u:V3=[b[0]-a[0],b[1]-a[1],b[2]-a[2]],l=Math.hypot(...u)||1,t=u.map(x=>x/l) as V3,x=side,n:V3=[x[1]*t[2]-x[2]*t[1],x[2]*t[0]-x[0]*t[2],x[0]*t[1]-x[1]*t[0]],m=(q:V3,k:number):V3=>[-q[0]*k,-q[1]*k,-q[2]*k],off=(q:V3,k:number):V3=>[a[0]+q[0]*k,a[1]+q[1]*k,a[2]+q[2]*k];
    // n is side x along, so along x side = -n. Each face is wound to look outwards.
    this.face(off(n,d/2),u,m(x,1),w,kinds[0],s0);this.face(off(n,-d/2),u,x,w,kinds[0],s0);this.face(off(x,w/2),u,n,d,kinds[1],s0);this.face(off(x,-w/2),u,m(n,1),d,kinds[1],s0);
    if(ends){const q=(c:V3,s:number)=>{const A=(i:number,j:number):V3=>[c[0]+x[0]*i*w/2+n[0]*j*d/2,c[1]+x[1]*i*w/2+n[1]*j*d/2,c[2]+x[2]*i*w/2+n[2]*j*d/2],k=s>0?[A(-1,-1),A(-1,1),A(1,1),A(1,-1)]:[A(-1,-1),A(1,-1),A(1,1),A(-1,1)];this.p.push(...k[0],...k[1],...k[2],...k[0],...k[2],...k[3]);for(let i=0;i<6;i++)this.a.push(0,0,1,0)};q(a,-1);q(b,1)}return this}
  /** A flat polygon plate of a given thickness, such as a gusset, given in the plane x = const. */
  gusset(x:number,t:number,pts:[z:number,y:number][],kind=0){for(const s of[1,-1]){const X=x+s*t/2,q=pts.map(([z,y])=>[X,y,z] as V3);for(let i=1;i<q.length-1;i++){const tri=s>0?[q[0],q[i+1],q[i]]:[q[0],q[i],q[i+1]];const A=tri[0],B=tri[1],C=tri[2],nx=(B[1]-A[1])*(C[2]-A[2])-(B[2]-A[2])*(C[1]-A[1]),o=nx*s>0?tri:[A,C,B];for(const v of o){this.p.push(...v);this.a.push(v[2],v[1],1,kind)}}}
    for(let i=0;i<pts.length;i++){const a=pts[i],b=pts[(i+1)%pts.length];for(const f of[0,1]){const A:V3=[x-t/2,a[1],a[0]],B:V3=[x+t/2,a[1],a[0]],C:V3=[x+t/2,b[1],b[0]],D:V3=[x-t/2,b[1],b[0]];const o=f?[A,B,C,A,C,D]:[A,C,B,A,D,C];for(const v of o){this.p.push(...v);this.a.push(0,0,1,0)}}}return this}
  into(F:Frame,color:number,cast=true){if(!this.p.length)return;const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(this.p,3));g.setAttribute('aP',new T.Float32BufferAttribute(this.a,4));g.computeVertexNormals();F.add(g,ironMat(),color,{},cast);this.p=[];this.a=[]}}
