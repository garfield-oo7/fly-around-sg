import * as T from 'three';
import type {Batcher} from '../../../core/batch';import type {World} from '../../../core/world';import type {Kit} from '../../../kit';import type {Pt,V3} from '../../../core/types';
import {uniforms} from '../../../core/env';import {boxOf,once} from '../../../core/join';import {LAMP_GLSL,lampNo,type Lamp} from '../lamps';import {MIRROR_GLSL} from '../../../kit/glass';
/** What a landmark needs to build itself. The game's Ctx and the lab's LabCtx both fit. */
export interface Out{batch:Batcher;world:World;root:T.Object3D;kit:Kit;onUpdate(f:(dt:number,t:number)=>void):void}
let flood:T.MeshStandardMaterial|undefined;
/** Stone and paint that floodlights catch at night. uv.x is how strongly, uv.y is surface + hue: whole part 0 smooth, 1 ashlar
    blocks, 2 the Outdoor Theatre's green and violet stage light, 3 stone that is washed often; 4 cast soffit over water, with its form panels and the light that plays up off the ripples; fraction 0 amber to .9 cool white. One material for every floodlit thing here, so they share draw calls. */
export function floodMat(){if(flood)return flood;const m=flood=new T.MeshStandardMaterial({vertexColors:true,roughness:.78,metalness:0,side:T.DoubleSide});m.name='floodstone';
  m.onBeforeCompile=sh=>{Object.assign(sh.uniforms,uniforms);
    sh.vertexShader=sh.vertexShader.replace('#include <common>','#include <common>\nvarying vec3 wp,wn;varying vec2 vQ;').replace('#include <project_vertex>',`#include <project_vertex>
      {vec4 q=vec4(transformed,1.);vec3 nn=objectNormal;
      #ifdef USE_INSTANCING
      q=instanceMatrix*q;nn=mat3(instanceMatrix)*nn;
      #endif
      wp=(modelMatrix*q).xyz;wn=normalize(mat3(modelMatrix)*nn);vQ=uv;}`);
    sh.fragmentShader=sh.fragmentShader.replace('#include <common>',`#include <common>\nvarying vec3 wp,wn;varying vec2 vQ;uniform float uNight,uWet,uTime;float fH=0.,fW=0.;
${LAMP_GLSL}
      float h31(vec3 p){p=fract(p*.1031);p+=dot(p,p.zyx+31.32);return fract((p.x+p.y)*p.z);}
      float vn3(vec3 p){vec3 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(mix(h31(i),h31(i+vec3(1,0,0)),f.x),mix(h31(i+vec3(0,1,0)),h31(i+vec3(1,1,0)),f.x),f.y),mix(mix(h31(i+vec3(0,0,1)),h31(i+vec3(1,0,1)),f.x),mix(h31(i+vec3(0,1,1)),h31(i+vec3(1,1,1)),f.x),f.y),f.z);}`)
    .replace('#include <color_fragment>',`#include <color_fragment>
      {float kind=floor(vQ.y+.01);float v=1.-abs(wn.y);float near=1.-smoothstep(.5,2.,length(fwidth(wp))*8.);
      // Weather: pores, blotches, rain runs, soot under ledges and on tops where dust settles.
      float px=length(fwidth(wp)),pn=near*(1.-smoothstep(.003,.009,px));float pore=vn3(wp*95.),grain=vn3(wp*7.),blot=vn3(wp*.55)*.6+vn3(wp*1.9)*.4;float run=vn3(vec3(wp.x*3.1,wp.y*.16,wp.z*3.1))*.65+vn3(vec3(wp.x*11.,wp.y*.3,wp.z*11.))*.35;
      diffuseColor.rgb*=1.+.16*(grain-.5)*near+(kind>2.5&&kind<3.5?.08:.22)*(blot-.5);diffuseColor.rgb*=1.+.14*(pore-.5)*pn;
      float st=v*smoothstep(.52,.8,run)*smoothstep(.3,.62,blot+.12);if(kind>2.5&&kind<3.5)st*=.3;/* 3: washed often, like the Merlion */diffuseColor.rgb*=mix(vec3(1.),vec3(.66,.655,.62),st*.62);
      diffuseColor.rgb*=mix(vec3(1.),vec3(.74,.75,.71),smoothstep(.6,1.,wn.y)*smoothstep(.35,.7,blot)*.7);
      fH=(.0035*grain)*near+.0007*pore*pn;fW=st;
      // Weed and slime wherever a pier stands in the water, with a paler dried line just over it.
      {float wy=wp.y+.40*(vn3(wp*vec3(1.1,.4,1.1))-.5)+.12*(vn3(wp*vec3(4.3,1.3,4.3))-.5),wd=smoothstep(.62,.18,wy);diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.052,.064,.030)*(.7+.7*grain),wd*.88);diffuseColor.rgb*=1.+.22*smoothstep(.55,.72,wy)*(1.-smoothstep(.78,1.05,wy))*v;}
      if(kind>3.5){// Panels of 2.4 by 1.2 m from the shutters, each a shade apart, tie holes, lime weeping from the joints, damp and weed near the water.
        vec2 q=mat2(.16,.987,-.987,.16)*wp.xz;vec2 u=q/vec2(2.4,1.2);u.x+=step(1.,mod(floor(u.y),2.))*.5;vec2 i=floor(u),f=fract(u);float r=h31(vec3(i,4.));vec2 e=min(f,1.-f)*vec2(2.4,1.2);float w=max(fwidth(q.x),fwidth(q.y)),jt=1.-smoothstep(.006,.016+w,min(e.x,e.y));
        diffuseColor.rgb*=.82+.30*r;diffuseColor.rgb*=1.-.5*jt;vec2 tq=(fract(u*vec2(2.,1.))-.5)*vec2(1.2,1.2);diffuseColor.rgb*=1.-.5*(1.-smoothstep(.022,.03+w,length(tq)));
        float lm=smoothstep(.62,.86,vn3(vec3(q*vec2(.35,1.6),2.)))*(1.-smoothstep(.02,.5,min(e.x,e.y)));diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.62,.61,.56),lm*.6);diffuseColor.rgb*=mix(1.,.62,smoothstep(.45,.75,vn3(vec3(q*.21,7.))));fH-=.004*jt;}
      if(kind>.5&&kind<1.5){vec3 a=abs(wn);vec2 q=a.y>.6?wp.xz:(a.x>a.z?wp.zy:wp.xy);q/=vec2(1.3,.62);float f=max(fwidth(q.x),fwidth(q.y));q.x+=step(1.,mod(floor(q.y),2.))*.5;vec2 e=abs(fract(q)-.5);vec2 jd=(.5-e)*vec2(1.3,.62);float jt=1.-smoothstep(.003,.009+px*.7,min(jd.x,jd.y));diffuseColor.rgb*=1.-.45*jt*(1.-smoothstep(.02,.25,f));diffuseColor.rgb*=.90+.2*h31(vec3(floor(q),1.));fH-=.006*jt*(1.-smoothstep(.02,.12,f));}}`)
    .replace('#include <roughnessmap_fragment>','#include <roughnessmap_fragment>\nroughnessFactor=clamp(roughnessFactor+.12*fW-uWet*.45*smoothstep(-.2,.9,wn.y),.12,1.);')
    .replace('#include <normal_fragment_maps>',`#include <normal_fragment_maps>
      {vec3 sx=dFdx(-vViewPosition),sy=dFdy(-vViewPosition),r1=cross(sy,normal),r2=cross(normal,sx);float dt=dot(sx,r1)*faceDirection;normal=normalize(abs(dt)*normal-sign(dt)*(dFdx(fH)*r1+dFdy(fH)*r2));}`)
    .replace('#include <emissivemap_fragment>',`{float hue=fract(vQ.y+.001);vec3 lc=mix(vec3(1.,.60,.26),vec3(1.,.88,.70),smoothstep(0.,.5,hue));lc=mix(lc,vec3(.72,.88,1.),smoothstep(.5,.9,hue));if(hue>.913&&hue<.927)lc=vec3(1.,1.38,.4);/* .92: gold light on red roof tiles */float hot=1.;if(hue>.93&&distance(wp.xz,vec2(-745.,-449.6))<60.){/* Elgin Bridge, the only violet thing: small floodlights stand at the foot of every hanger, 3.7 m apart, and under the rail outside, and shine on bare concrete. Next to a fitting the paint is burnt almost white, half way to the next it is nearly dark, and the arch far above gets little. */
        vec2 q=wp.xz-vec2(-745.,-449.6);float lx=-q.x*.8421-q.y*.5393,lz=q.x*.5393-q.y*.8421,dk=3.78-.0015*lz*lz,fi=floor(lz/3.714+.5),dz=lz-fi*3.714,h=wp.y-dk-.3;
        float edge=step(10.4,-lx)+step(9.35,lx),dx=lx-(lx<-4.35?-8.7:lx<4.2?0.:8.4),n1=h31(vec3(fi+20.,floor(lx*.2+9.),3.)),pw=n1<.09?.06:.55+.75*n1;
        if(edge>.5){float e=abs(wp.y-dk-.02),w=.42+.85*e;hot=.05+pw*1.7*exp(-dz*dz/(w*w))/(1.+1.9*e*e);}
        else if(h<-.5)hot=.05+.55*exp(-(10.-abs(lx))*.45)*(.3+.7*pw*exp(-dz*dz*.8))+.8*exp(-max(27.-abs(lz),0.)*.38);
        else{float w=.52+.15*max(h,0.);hot=.04+pw*3.2*exp(-(dx*dx*.5+dz*dz)/(w*w))/(1.+.42*h*h)*(.45+.55*clamp(dot(wn,normalize(vec3(0.,h,0.)+vec3(.001)))*-1.+.6,0.,1.));}
        hot*=1.8;lc=mix(vec3(.30,.05,1.),vec3(.80,.62,1.),smoothstep(.7,3.4,hot));}
      if(vQ.y>1.99&&vQ.y<2.99)lc=mix(vec3(.42,.90,.79),vec3(.78,.42,1.),1.-smoothstep(-25.,8.,wp.x));/* Outdoor Theatre sails */
      if(vQ.y>3.99){// Sun off the water, thrown up as a slow net of light.
        vec2 q=wp.xz*.55;float t=uTime*.45;vec2 w=vec2(vn3(vec3(q,t)),vn3(vec3(q+9.,t)))-.5;q+=w*1.6;float a=1.-abs(vn3(vec3(q*1.1,t*.8))*2.-1.),b=1.-abs(vn3(vec3(q*1.7+5.,t*1.1+3.))*2.-1.);float net=pow(a*b,5.)*2.4+.10;totalEmissiveRadiance+=diffuseColor.rgb*vec3(1.,.97,.86)*net*(1.-uNight)*smoothstep(.1,-.6,wn.y)*(.55+.45*vn3(vec3(wp.xz*.07,1.)));}
      float sh=.62-.38*wn.y+.22*dot(normalize(wn+vec3(1e-4)),normalize(vec3(.7,0.,.4)));if(vQ.y>2.99&&vQ.y<3.99){/* The Merlion: lamps at its feet, so undersides and scales glow yellow, and the head turns peach and darker ("Singapore (2026) - 300", 23 Nov 2026). */float up=clamp((wp.y-5.)/8.,0.,1.);sh=(.60-.62*wn.y+.42*dot(normalize(wn+vec3(1e-4)),normalize(vec3(.35,0.,-.9))))*mix(1.25,.82,up);lc=mix(vec3(1.,.80,.44),vec3(1.,.74,.54),smoothstep(.15,.75,up));}float gq=floor(vQ.x*.125+1e-3);totalEmissiveRadiance+=diffuseColor.rgb*lc*(vQ.x-gq*8.)*(gq<.5?uNight:lampOn(gq,wp))*max(.12,sh)*hot;}`)};
  m.customProgramCacheKey=()=>'sg-floodstone8';return m}
let pane:T.MeshStandardMaterial|undefined;
/** Window glass. Dark and reflective by day. At night it glows in its vertex colour, so black means nobody is in. */
export function paneMat(){if(pane)return pane;const m=pane=new T.MeshStandardMaterial({vertexColors:true,roughness:.1,metalness:0,side:T.DoubleSide,envMapIntensity:.3});m.name='pane';
  m.onBeforeCompile=sh=>{Object.assign(sh.uniforms,uniforms);sh.vertexShader=sh.vertexShader.replace('#include <common>','#include <common>\nvarying vec3 wp,wn;').replace('#include <project_vertex>','#include <project_vertex>\nwp=(modelMatrix*vec4(transformed,1.)).xyz;wn=mat3(modelMatrix)*objectNormal;');
    sh.fragmentShader=sh.fragmentShader.replace('#include <common>','#include <common>\nvarying vec3 wp,wn;uniform float uNight;uniform vec4 uLife;'+LAMP_GLSL+'float hp(vec3 p){p=fract(p*.1031);p+=dot(p,p.zyx+31.32);return fract((p.x+p.y)*p.z);}float np(vec3 p){vec3 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(mix(hp(i),hp(i+vec3(1,0,0)),f.x),mix(hp(i+vec3(0,1,0)),hp(i+vec3(1,1,0)),f.x),f.y),mix(mix(hp(i+vec3(0,0,1)),hp(i+vec3(1,0,1)),f.x),mix(hp(i+vec3(0,1,1)),hp(i+vec3(1,1,1)),f.x),f.y),f.z);}float h2p(vec2 p){return hp(vec3(p,1.7));}float vnp(vec2 p){return np(vec3(p,3.3));}').replace('#include <fog_pars_fragment>','#include <fog_pars_fragment>\n#define h2 h2p\n#define vn vnp\n#define MIRROR_D 2.6\nuniform vec3 uHaze,uSunCol;'+MIRROR_GLSL+'\n#undef h2\n#undef vn').replace('#include <color_fragment>',`vec3 lampC=vColor.rgb;vec2 pt=normalize(vec2(-wn.z,wn.x)+1e-5);float al=dot(wp.xz,pt);
      // Panes about 1.4 m wide between dark frames, a transom at door height, and by day a dim room: pale ceiling, dark floor, a blind here and there.
      float pc=al/1.42,pw=fwidth(pc),pfar=smoothstep(.25,.9,pw),pf=fract(pc),pi=floor(pc),yy=(wp.y-2.6)/4.1,yf=fract(yy),yw=fwidth(yy);
      float fr=(1.-smoothstep(.022,.022+pw,min(pf,1.-pf)))*(1.-pfar);fr=max(fr,(1.-smoothstep(.008,.008+yw,abs(yf-.62)))*(1.-smoothstep(.25,.9,yw)));float prnd=hp(vec3(pi,floor(yy),5.));
      float blind=step(.72,prnd)*step(mix(.75,.35,fract(prnd*13.)),yf);
      diffuseColor.rgb=mix(vec3(.030,.034,.036),vec3(.12,.118,.108),smoothstep(.5,.95,yf))+lampC*.03;diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.34,.33,.30),blind*.6);diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.055,.052,.048),fr);`)
    .replace('#include <normal_fragment_maps>',`vec3 mir=vec3(0.);{vec3 vv=normalize(wp-cameraPosition),bd=(vec3(prnd,fract(prnd*7.),fract(prnd*31.))-.5)*.03*(1.-pfar);vec3 nw=normalize((vec4(normal,0.)*viewMatrix).xyz+bd);float F=.13+.80*pow(1.-clamp(-dot(vv,nw),0.,1.),4.);F*=(1.-.9*fr)*(1.-.3*blind);mir=mirror(reflect(vv,nw),3.,1.-pfar)*F;diffuseColor.rgb*=1.-min(F,1.)*.6;}`).replace('#include <emissivemap_fragment>',`{// People, furniture and lamps behind the glass, as soft shapes that shift as you walk past.
      vec3 ey=normalize(wp-cameraPosition);vec3 q=wp+ey*2.2;float a=np(q*vec3(.9,.55,.9)),b=np(q*vec3(2.6,1.5,2.6)+7.);float room=mix(.45,1.15,smoothstep(.2,.85,a*.5+b*.5));room*=.55+.6*smoothstep(.1,.9,fract((wp.y-2.5)/3.9));
      vec3 cell=floor(wp*vec3(.42,.27,.42)+.01);totalEmissiveRadiance+=lampC*(uNight*mix(.55,1.75,hp(cell+3.7))*mix(.08,1.,wp.x>-142.&&wp.x<-8.&&wp.z>-632.&&wp.z<-444.?/* the two shells of the Esplanade are dark before dawn (06:33, 23 Nov 2026) */lampOn(${lampNo('theatre')}.,wp):step(hp(cell*1.3+9.),uLife.w+.04))+.015)*room*(1.-.9*fr);totalEmissiveRadiance+=mir;}`)};
  m.customProgramCacheKey=()=>'sg-pane5';return m}
/** Night light on the ground and on people, where the game provides it. */
export const glow=(o:{kit:Kit},x:number,z:number,r:number,color:number,k:number)=>(o.kit.veg as any).c?.glow?.add(x,z,r,color,k);
let group=0;
/** From here on, floodlit stone belongs to this group of lamps (lamps.ts). */
export const lampsOf=(k:Lamp)=>{group=lampNo(k)*8};
/** Mark a geometry for the flood material: light amount (one number, or one for each vertex), hue 0 to .9, surface 0 to 2. */
export function lit(g:T.BufferGeometry,amount:number|((i:number)=>number)=0,hue=0,surface=0,lamp?:Lamp){const n=g.attributes.position.count,a=new Float32Array(n*2),base=lamp?lampNo(lamp)*8:group;for(let i=0;i<n;i++){a[i*2]=(typeof amount==='number'?amount:amount(i))+base;a[i*2+1]=surface+hue}g.setAttribute('uv',new T.BufferAttribute(a,2));return g}
/** Grid of points to a smooth surface. Rows run along the first index. */
export function skin(rows:V3[][],closed=false){const n=rows.length,m=rows[0].length,p=new Float32Array(n*m*3),ix:number[]=[];rows.forEach((r,i)=>r.forEach((v,j)=>p.set(v,(i*m+j)*3)));
  for(let i=0;i<n-1;i++)for(let j=0;j<(closed?m:m-1);j++){const a=i*m+j,b=i*m+(j+1)%m,c=a+m,d=b+m;ix.push(a,c,b,b,c,d)}
  const g=new T.BufferGeometry();g.setAttribute('position',new T.BufferAttribute(p,3));g.setIndex(ix);g.computeVertexNormals();return g}
/** Flat-shaded triangles from quads given as four corners. */
export function quads(q:V3[][]){const p:number[]=[];for(const[a,b,c,d]of q){p.push(...a,...b,...c);if(d)p.push(...a,...c,...d)}const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(p,3));g.computeVertexNormals();return g}
/** A place to model in local metres: x right, y up, -z forward, turned to heading `h`. */
export class Frame{m=new T.Matrix4();private t=new T.Matrix4();private q=new T.Quaternion();private e=new T.Euler();
  constructor(public o:Out,public x:number,public y:number,public z:number,public h=0,public s=1){this.m.compose(new T.Vector3(x,y,z),new T.Quaternion().setFromEuler(new T.Euler(0,-h,0)),new T.Vector3(s,s,s))}
  /** Local point to world. */ at(x:number,y:number,z:number):V3{const v=new T.Vector3(x,y,z).applyMatrix4(this.m);return[v.x,v.y,v.z]}
  pt(x:number,z:number):Pt{const v=this.at(x,0,z);return[v[0],v[2]]}
  add(g:T.BufferGeometry,mat:Parameters<Batcher['add']>[1],color:number,p:{x?:number;y?:number;z?:number;rx?:number;ry?:number;rz?:number;s?:number|V3;f?:number;hue?:number;k?:number}={},cast=true){
    if(mat===flood&&(p.f!==undefined||!g.attributes.uv||g.type!=='BufferGeometry'))lit(g,p.f??0,p.hue??0,p.k??0);
    if(mat===pane&&g.attributes.uv)g.deleteAttribute('uv');
    const s=p.s??1;this.t.compose(new T.Vector3(p.x??0,p.y??0,p.z??0),this.q.setFromEuler(this.e.set(p.rx??0,p.ry??0,p.rz??0,'YXZ')),typeof s==='number'?new T.Vector3(s,s,s):new T.Vector3(...s));this.o.batch.add(g,mat,color,{m:this.t.premultiply(this.m)},{cast});return this}
  /** Box standing on y. */ box(w:number,h:number,d:number,mat:Parameters<Batcher['add']>[1],color:number,p:Parameters<Frame['add']>[3]={},cast=true){return this.add(boxOf(w,h,d),mat,color,{...p,f:p.f??0,y:(p.y??0)+h/2},cast)}
  bar(a:V3,b:V3,r:number,mat:Parameters<Batcher['add']>[1],color:number,seg=6,f?:number,cast=true,hue=0){const A=new T.Vector3(...a),B=new T.Vector3(...b),d=B.clone().sub(A),l=d.length(),g=once(new T.CylinderGeometry(r,r,l,seg));g.applyMatrix4(new T.Matrix4().compose(A.add(B).multiplyScalar(.5),new T.Quaternion().setFromUnitVectors(new T.Vector3(0,1,0),d.normalize()),new T.Vector3(1,1,1)));return this.add(g,mat,color,mat===flood?{f:f??0,hue}:{},cast)}
}
/** Smooth curve through points, sampled n+1 times. */
export function curve(p:V3[],n:number):V3[]{const c=new T.CatmullRomCurve3(p.map(v=>new T.Vector3(...v)));return Array.from({length:n+1},(_,i)=>{const v=c.getPoint(i/n);return[v.x,v.y,v.z] as V3})}
/** Surface nets: turns a distance function into a smooth mesh. Only cells near the surface are measured finely. */
export function sculpt(f:(x:number,y:number,z:number)=>number,lo:V3,hi:V3,h:number){const K=4,N=[0,1,2].map(i=>Math.ceil((hi[i]-lo[i])/h/K)*K+1),[nx,ny,nz]=N,D=new Float32Array(nx*ny*nz).fill(1),id=(i:number,j:number,k:number)=>(k*ny+j)*nx+i,known=new Uint8Array(nx*ny*nz);
  for(let k=0;k<nz-1;k+=K)for(let j=0;j<ny-1;j+=K)for(let i=0;i<nx-1;i+=K){const c=f(lo[0]+(i+K/2)*h,lo[1]+(j+K/2)*h,lo[2]+(k+K/2)*h);const near=Math.abs(c)<h*K*1.6;for(let c2=0;c2<=K;c2++)for(let b=0;b<=K;b++)for(let a=0;a<=K;a++){const q=id(i+a,j+b,k+c2);if(known[q])continue;if(near){D[q]=f(lo[0]+(i+a)*h,lo[1]+(j+b)*h,lo[2]+(k+c2)*h);known[q]=1}else D[q]=c}}
  const V=new Int32Array(nx*ny*nz).fill(-1),pos:number[]=[],ix:number[]=[];const E=[[0,1],[0,2],[0,4],[1,3],[1,5],[2,3],[2,6],[3,7],[4,5],[4,6],[5,7],[6,7]];
  for(let k=0;k<nz-1;k++)for(let j=0;j<ny-1;j++)for(let i=0;i<nx-1;i++){let s=0;for(let c=0;c<8;c++)if(D[id(i+(c&1),j+(c>>1&1),k+(c>>2))]<0)s++;if(!s||s===8)continue;const d:number[]=[];for(let c=0;c<8;c++)d.push(D[id(i+(c&1),j+(c>>1&1),k+(c>>2))]);let x=0,y=0,z=0,n=0;for(const[a,b]of E){if((d[a]<0)===(d[b]<0))continue;const t=d[a]/(d[a]-d[b]);x+=(a&1)+((b&1)-(a&1))*t;y+=(a>>1&1)+((b>>1&1)-(a>>1&1))*t;z+=(a>>2)+((b>>2)-(a>>2))*t;n++}V[id(i,j,k)]=pos.length/3;pos.push(lo[0]+(i+x/n)*h,lo[1]+(j+y/n)*h,lo[2]+(k+z/n)*h)}
  const q=(a:number,b:number,c:number,d:number,fl:boolean)=>{if(a<0||b<0||c<0||d<0)return;fl?ix.push(a,b,c,a,c,d):ix.push(a,c,b,a,d,c)};
  for(let k=1;k<nz-1;k++)for(let j=1;j<ny-1;j++)for(let i=1;i<nx-1;i++){const s=D[id(i,j,k)]<0;if(s!==D[id(i+1,j,k)]<0)q(V[id(i,j-1,k-1)],V[id(i,j,k-1)],V[id(i,j,k)],V[id(i,j-1,k)],s);if(s!==D[id(i,j+1,k)]<0)q(V[id(i-1,j,k-1)],V[id(i-1,j,k)],V[id(i,j,k)],V[id(i,j,k-1)],s);if(s!==D[id(i,j,k+1)]<0)q(V[id(i-1,j-1,k)],V[id(i,j-1,k)],V[id(i,j,k)],V[id(i-1,j,k)],s)}
  const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(pos,3));g.setIndex(ix);g.computeVertexNormals();return g}
export const smin=(a:number,b:number,k:number)=>{const h=Math.max(k-Math.abs(a-b),0)/k;return Math.min(a,b)-h*h*k*.25};
export const ell=(x:number,y:number,z:number,cx:number,cy:number,cz:number,rx:number,ry:number,rz:number)=>{x-=cx;y-=cy;z-=cz;const X=x/rx,Y=y/ry,Z=z/rz,U=X/rx,V=Y/ry,W=Z/rz,a=Math.sqrt(X*X+Y*Y+Z*Z),b=Math.sqrt(U*U+V*V+W*W);return b<1e-6?-Math.min(rx,ry,rz):a*(a-1)/b};
