import * as T from 'three';
import {mark} from '../core/boot';import {uniforms} from '../core/env';import {baseUniforms} from '../core/ground';import {LEVEL,PHONE} from '../core/level';
import {LEAF_GLSL,leafAtlas} from './leaves';import {KINDS,plantGeometry} from './plantgeo';import {uVeg} from './vegetation';
/* Trees too far away to need leaves. Every tree model is photographed once at load from 64 directions over the upper half of the
   sphere: colour, surface direction and depth. A far tree is then two triangles showing the picture nearest to the real view, lit
   by the live sun, with its own shadow found by looking up the picture taken from the sun. */
export const FRAMES=8,PX=LEVEL.px;
/** Trees change from plants to pictures between these distances from the eye, metres. Both sides use the same dither. */
export const SWAP=[84,106];
/** In closed forest, where other trees hide the change, it happens this much sooner. */
export const SOON=1.3;
/** A leaf passes light on from all round. With the sun gone the sky is the only light, and leaves that face sideways would show the dark ground alone, so then they turn towards it. */
export const DUSK='float sgD=1.-smoothstep(.05,.6,dot(uSunCol,vec3(.3,.6,.1)));irradiance+=getIBLIrradiance(normalize(geometryNormal+(viewMatrix*vec4(0.,1.4*sgD,0.,0.)).xyz))*(1.+.6*sgD);';
/** After sunset the darkest leaves fell to black beside paler trees under the same sky, so then they are lifted towards the rest. By day nothing changes. `w`: how much of the pixel is leaf. */
export const LIFT=(w:string)=>`{float sgE=1.-smoothstep(.05,.6,dot(uSunCol,vec3(.3,.6,.1))),sgY=max(dot(diffuseColor.rgb,vec3(.3,.6,.1)),.002);diffuseColor.rgb*=mix(1.,clamp(sqrt(.17/sgY),1.,2.6),sgE*${w});}`;
/** Which shapes have pictures. Trees that stream in use only these, so a tree keeps its shape when it changes. */
export const SHOTS:Record<string,number>={raintree:3,angsana:4,tembusu:4,yellowflame:3,seaalmond:1,coconut:2,mangrove:1,casuarina:1,royalpalm:1,frangipani:1,snag:1,emergent:2,albizia:1,creeper:2,thicket:2};
const OCT=/* glsl */`
vec3 octDir(vec2 e){vec2 t=vec2(e.x+e.y,e.x-e.y)*.5;return normalize(vec3(t.x,1.-abs(t.x)-abs(t.y),t.y));}
vec2 dirOct(vec3 d){d/=abs(d.x)+abs(d.y)+abs(d.z);return vec2(d.x+d.z,d.x-d.z);}
void axes(vec3 f,out vec3 r,out vec3 u){r=normalize(cross(vec3(0.,1.,0.),f));u=cross(f,r);}`;
/** True green of a crown: the plant's own colour pulled towards what the satellite saw there. */
export const TINT=/* glsl */`uniform sampler2D uBase;uniform vec4 uBaseB;
vec3 sgTint(vec2 w,vec3 t){vec4 b=textureLod(uBase,(w-uBaseB.xy)*uBaseB.zw,0.);float l=dot(b.rgb,vec3(.3,.6,.1));vec3 h=b.rgb/max(l,.004)/vec3(.80,1.16,.60);return t*mix(vec3(1.),clamp(h,vec3(.75,.85,.85),vec3(1.18,1.12,1.5))*clamp(sqrt(l/.075),.72,1.15),b.a*.55*smoothstep(-.04,.10,(b.g-max(b.r,b.b))/max(l,.004)));}`;
export interface Shape{k:string;v:number;c:number;r:number}
let shapes:Shape[]|null=null;const index=new Map<string,number>();
export function shapeOf(k:string,v:number){if(!shapes)throw new Error('no pictures yet');return index.get(k+v)!}
let col:T.WebGLArrayRenderTarget,nor:T.WebGLArrayRenderTarget;const uImp={value:[] as T.Vector2[]},uCol={value:null as T.Texture|null},uNor={value:null as T.Texture|null};
/** Decide what to photograph. The pictures are taken the first time something is drawn. */
export function plan(kinds:string[]){if(shapes)return shapes;shapes=[];for(const k of kinds)for(let v=0;v<SHOTS[k];v++){const p=plantGeometry(k,v,0).attributes.position;let y0=0,y1=0;for(let i=0;i<p.count;i++){y1=Math.max(y1,p.getY(i))}const c=(y0+y1)/2;let r=0;for(let i=0;i<p.count;i++)if(p.getY(i)>=0)r=Math.max(r,Math.hypot(p.getX(i),p.getY(i)-c,p.getZ(i)));index.set(k+v,shapes.length);shapes.push({k,v,c,r});uImp.value.push(new T.Vector2(c,r))}
  const n=shapes.length,mk=(s:number)=>{const t=new T.WebGLArrayRenderTarget(s,s,n,{type:T.UnsignedByteType,depthBuffer:false,minFilter:T.LinearMipmapLinearFilter,magFilter:T.LinearFilter});t.texture.generateMipmaps=false;t.texture.colorSpace=T.NoColorSpace;return t};col=mk(FRAMES*PX);nor=mk(FRAMES*PX/2);uCol.value=col.texture;uNor.value=nor.texture;return shapes}
/** three gives these only their largest size, and making the smaller ones at the end would have the driver allocate all of it again. So phones reserve every size first. */
const reserve=(r:T.WebGLRenderer,t:T.WebGLArrayRenderTarget)=>{r.initRenderTarget(t);const gl=r.getContext() as WebGL2RenderingContext;r.state.bindTexture(gl.TEXTURE_2D_ARRAY,(r.properties as any).get(t.texture).__webglTexture);gl.texStorage3D(gl.TEXTURE_2D_ARRAY,Math.floor(Math.log2(t.width))+1,gl.RGBA8,t.width,t.height,t.depth);r.state.unbindTexture()};
let done=false;export let bakeMs=0;
/** Take every picture. About 20 draws, once. */
export function bake(r:T.WebGLRenderer){if(done||!shapes)return;done=true;if(PHONE){mark('green','bake');reserve(r,col);reserve(r,nor)}const t0=performance.now(),old=r.getRenderTarget(),au=r.shadowMap.autoUpdate,ac=r.autoClear,cc=r.getClearColor(new T.Color()),ca=r.getClearAlpha(),info={...r.info.render};r.shadowMap.autoUpdate=false;r.autoClear=true;r.setClearColor(0,0);
  const S=FRAMES*PX*2,rt=new T.WebGLRenderTarget(S,S,{count:2,type:T.UnsignedByteType,minFilter:T.LinearMipmapLinearFilter,magFilter:T.LinearFilter,generateMipmaps:true});
  const rev=r.capabilities.reversedDepthBuffer;
  const m=new T.ShaderMaterial({glslVersion:T.GLSL3,side:T.DoubleSide,uniforms:{tL:{value:leafAtlas()},cr:{value:new T.Vector2()}},vertexShader:`in vec4 aC,aW;out float vM;out vec2 vU;out vec4 vC;out vec3 vN;out float vD;out vec2 vQ;uniform vec2 cr;${OCT}
      void main(){vec2 g=vec2(gl_InstanceID%${FRAMES},gl_InstanceID/${FRAMES});vec3 f=octDir(g/${FRAMES-1}.*2.-1.),r,u;axes(f,r,u);vec3 p=vec3(position.x,position.y-cr.x,position.z)/cr.y;vec2 q=vec2(dot(p,r),dot(p,u));vQ=q;if(position.y<0.)q.y=max(q.y,-1.);vD=dot(p,f);vU=uv;vM=max(1.,floor(aW.w*255./8.+.01));vC=vec4(aC.rgb*aC.rgb,aC.a);vN=normal;gl_Position=vec4((g+q*.5+.5)/${FRAMES}.*2.-1.,${rev?'.5+vD*.45':'-vD*.9'},1.);}`,
    fragmentShader:`precision highp float;in float vM;in vec2 vU;in vec4 vC;in vec3 vN;in float vD;in vec2 vQ;uniform sampler2D tL;layout(location=0) out vec4 o0;layout(location=1) out vec4 o1;
      ${LEAF_GLSL.replace(/texture2D/g,'texture')}
      void main(){if(max(abs(vQ.x),abs(vQ.y))>.985)discard;vec4 mk=leafAt(tL,vU,floor(vM+.5));
        // A spray this small is an average of leaves and gaps. A fixed cut would keep all of it or nothing, and whole crowns went missing. So keep as much as it covers.
        float lod=log2(max(1.,max(length(dFdx(vU)),length(dFdy(vU)))*2048.*max(1.,floor(vM+.5)))),hs=fract(52.9829189*fract(dot(floor(gl_FragCoord.xy),vec2(.06711056,.00583715)))+vD*61.);/* Its own pattern at each depth, so layers of leaves add up. */if(mk.a<mix(.42,.06+.46*hs,clamp(lod-1.,0.,1.)))discard;vec3 c=vC.rgb,lc=mk.rgb/max(mk.a,.05);float lt=dot(lc,vec3(.3,.6,.1));if(vC.a>.05){c*=(.62+.62*lt)*lc/max(lt,.02);c=mix(vec3(dot(c,vec3(.3,.6,.1))),c,.84)*.74*1.25;}else c*=.9;/* 1.25: from the air with the sun behind, the pictures came out a third darker than the same crowns as leaves; with the sun to the side they matched. A middle way. */
        o0=vec4(sqrt(clamp(c,0.,1.)),1.);o1=vec4(normalize(vN)*.5+.5,vD*.5+.5);}`});
  const cp=new T.ShaderMaterial({glslVersion:T.GLSL3,depthTest:false,depthWrite:false,uniforms:{a:{value:rt.textures[0]},b:{value:rt.textures[1]},w:{value:0}},vertexShader:`out vec2 vU;void main(){vU=uv;gl_Position=vec4(position.xy,0.,1.);}`,
    // Colour spreads past the leaf edge, so smaller versions of the picture never pick up black.
    fragmentShader:`precision highp float;in vec2 vU;uniform sampler2D a,b;uniform int w;out vec4 o;vec4 P(vec2 u,float l){return w==0?textureLod(a,u,l):textureLod(b,u,l);}
      // Leaves that sit back from their neighbours, in the gaps between clumps, get less light: they are darkened here, once.
      float dep(vec2 u,vec2 t,out float c){u=clamp(u,t,t+.125-.002);c=textureLod(a,u,2.).a;return textureLod(b,u,2.).a/max(c,.001);}
      float ao(){vec2 t=floor(vU*8.)/8.+.001;float c0,cc,d0=dep(vU,t,c0),m=d0;for(int i=0;i<10;i++){float an=float(i)*2.39996,r=(.004+.0006*float(i))*(1.+float(i&1));float d=dep(vU+vec2(cos(an),sin(an))*r,t,cc);if(cc>.3)m=max(m,d);}return 1.-clamp((m-d0)*1.5,0.,.3);}void main(){float L=float(w)+1.;vec4 c=textureLod(a,vU,L);vec4 s=P(vU,L);float k=c.a;for(float l=L+1.;l<6.5&&k<.02;l+=1.){k=textureLod(a,vU,l).a;s=P(vU,l);}if(k<.004){s=w==0?vec4(.25,.31,.18,1.):vec4(.5,.8,.5,.5);k=1.;}o=w==0?vec4(s.rgb/k*ao(),c.a):s/k;}`});
  const cam=new T.OrthographicCamera(-1,1,1,-1,0,1),sc=new T.Scene(),qs=new T.Scene(),quad=new T.Mesh(new T.PlaneGeometry(2,2),cp);quad.frustumCulled=false;qs.add(quad);
  shapes.forEach((s,i)=>{const im=new T.InstancedMesh(plantGeometry(s.k,s.v,0),m,FRAMES*FRAMES);im.frustumCulled=false;m.uniforms.cr.value.set(s.c,s.r);sc.add(im);r.setRenderTarget(rt);r.render(sc,cam);sc.remove(im);im.dispose();
    const last=i===shapes!.length-1;for(const[t,w]of[[col,0],[nor,1]]as const){t.texture.generateMipmaps=last;cp.uniforms.w.value=w;r.setRenderTarget(t,i);r.render(qs,cam)}});
  rt.dispose();m.dispose();cp.dispose();r.setRenderTarget(old);r.setClearColor(cc,ca);r.autoClear=ac;r.shadowMap.autoUpdate=au;Object.assign(r.info.render,info);bakeMs=performance.now()-t0;if(PHONE)mark('green','bake-done')}

/** Heading and lean in one number: metres sideways, along the heading, for each metre up. */
export const pose=(h:number,lean:number)=>((h%6.2832)+6.2832)%6.2832+8*Math.round(32+clampLean(lean)*64);const clampLean=(k:number)=>Math.max(-.5,Math.min(.5,k));
/* One crown per instance. iA: place from the tile's middle, heading and lean. iB: width, height, picture, height of the roof of leaves
   around it (below nought for undergrowth that has no plant close by: from above the roof it stays a picture). iC: tint and how closed that roof is. */
const PARS=/* glsl */`attribute vec4 iA,iB,iC;uniform vec2 uImp[SHAPES];uniform vec3 uVeg,uSun;${OCT}
vec3 toM(vec3 v,vec2 cs){return vec3(v.x*cs.x-v.z*cs.y,v.y,v.x*cs.y+v.z*cs.x);}
float lean(float a){return (floor(a/8.)-32.)/64.;}float head(float a){return a-8.*floor(a/8.);}vec3 toW(vec3 v,vec2 cs){return vec3(v.x*cs.x+v.z*cs.y,v.y,-v.x*cs.y+v.z*cs.x);}`;
const HASH=/* glsl */`float vh(vec2 p){return fract(52.9829189*fract(dot(floor(p),vec2(.06711056,.00583715))));}`;
export const crownQuad=()=>{const g=new T.InstancedBufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute([-1,-1,0,1,-1,0,1,1,0,-1,1,0],3));g.setAttribute('normal',new T.Float32BufferAttribute([0,1,0,0,1,0,0,1,0,0,1,0],3));g.setIndex([0,1,2,0,2,3]);return g};
let cm:T.MeshStandardMaterial|null=null,sm:T.ShaderMaterial|null=null;
export function crownMaterial(){if(cm)return cm;const m=cm=new T.MeshStandardMaterial({roughness:1,metalness:0,side:T.DoubleSide});m.name='crowns';m.defines={...m.defines,SHAPES:shapes!.length,SG_LEAF:''};const u={uVeg,uImp,uCol,uNor,uSun:uniforms.uSun,uSunCol:uniforms.uSunCol,uLeaf:{value:leafAtlas()},...baseUniforms};
  m.onBeforeCompile=s=>{Object.assign(s.uniforms,u);const V=`varying vec3 cP;varying vec4 cU;flat varying vec4 cR,cN,cM;flat varying vec3 cD,cSr,cSu,cT;flat varying vec4 cK;flat varying vec2 cE;flat varying float cG,cL2;`;
    s.vertexShader=s.vertexShader.replace('#include <common>',`#include <common>\n${PARS}${TINT}${V}`).replace('#include <begin_vertex>',`vec3 transformed;{vec3 wo=(modelMatrix*vec4(iA.xyz,1.)).xyz;vec2 cs=vec2(cos(head(iA.w)),-sin(head(iA.w)));float kl=lean(iA.w);vec3 S=vec3(iB.x,iB.y,iB.x);int id=int(iB.z);vec2 im=uImp[id];float far=distance(wo,uVeg);
      vec3 e=toM(cameraPosition-wo,cs);e.x-=kl*e.y;e=e/S-vec3(0.,im.x,0.);vec3 d=normalize(e),r,u;axes(d,r,u);cD=d;float D=length(e),grow=1./sqrt(max(.2,1.-im.y*im.y/(D*D)));vec3 P=(r*position.x+u*position.y)*im.y*grow;cP=P;
      vec2 g=(dirOct(normalize(vec3(d.x,max(d.y,.015),d.z)))*.5+.5)*${FRAMES-1}.,n=clamp(floor(g+.5),0.,${FRAMES-1}.),f=g-n;vec2 a=abs(f);vec2 n2=clamp(n+(a.x>a.y?vec2(sign(f.x),0.):vec2(0.,sign(f.y))),0.,${FRAMES-1}.);
      vec3 f1=octDir(n/${FRAMES-1}.*2.-1.),f2=octDir(n2/${FRAMES-1}.*2.-1.),q,x;q=P-e;axes(f1,r,u);x=e-q*(dot(e,f1)/dot(q,f1));cU.xy=vec2(dot(x,r),dot(x,u))/im.y;axes(f2,r,u);x=e-q*(dot(e,f2)/dot(q,f2));cU.zw=vec2(dot(x,r),dot(x,u))/im.y;
      cN=vec4(n,n2);vec3 sd=toM(uSun,cs);sd.x-=kl*sd.y;sd=normalize(sd/S);sd.y=max(sd.y,.05);vec2 sg=clamp(floor((dirOct(normalize(sd))*.5+.5)*${FRAMES-1}.+.5),0.,${FRAMES-1}.);axes(octDir(sg/${FRAMES-1}.*2.-1.),cSr,cSu);
      float px=projectionMatrix[1][1]*uScreen*.5/max(1.,distance(wo,cameraPosition))*im.y*2.*iB.y;cM=vec4(sg,float(id),clamp(log2(${PX}./px),0.,4.6));cL=px/(2.*im.y*.62);cG=smoothstep(-1.6,.4,log2(px/${PX}.));
      cK=vec4(.5*smoothstep(.26,.5,max(a.x,a.y)),smoothstep(${SWAP[0]}.,${SWAP[1]}.,far*(1.+${SOON.toFixed(2)}*floor(iC.a*15.+.001)/15.)),abs(iB.w)/iB.y-im.x,iC.a*mix(.3,1.,smoothstep(-9.,5.,uVeg.y-wo.y-abs(iB.w))));if(iB.w<0.)cK.y=max(cK.y,smoothstep(-2.,5.,uVeg.y-wo.y+iB.w)*smoothstep(13.,22.,far));
      // From under the roof, undergrowth a hundred metres off is behind the trunks.
      if(iB.w<0.&&uVeg.y>0.&&cameraPosition.y>0.)cK.y*=max(smoothstep(105.,80.,far),smoothstep(-.7,-.2,(uVeg.y-wo.y+iB.w)/max(1.,-iB.w)));if(cameraPosition.y<0.)cK.y=1.;cR=vec4(cs,S.xy);cE=im;cT=sgTint(wo.xz,iC.rgb*2.);
      if(cK.y<=0.)P*=0.;vec3 lp=(P+vec3(0.,im.x,0.))*S;lp.x+=kl*lp.y;cL2=kl;transformed=iA.xyz+toW(lp,cs);}`).replace('#include <common>','#include <common>\nuniform float uScreen;flat varying float cL;');
    s.uniforms.uScreen=uScreen;s.uniforms.uFrame=uFrame;
    s.fragmentShader=s.fragmentShader.replace('#include <common>',`#include <common>\nuniform highp sampler2DArray uCol,uNor;uniform sampler2D uLeaf;flat varying float cL;uniform float uFrame;${V}${HASH}float cS,cO,cLf;vec3 cNw;uniform vec3 uSunCol;`)
      .replace('#include <color_fragment>',`{float h=vh(gl_FragCoord.xy+uFrame*5.588238);if(h>=cK.y)discard;/* The two nearest views are blended, not picked pixel by pixel: a per-pixel pick, or a threshold that moves every frame, is noise that the frame blending smears into wet paint. */vec2 uv=cU.xy,n=cN.xy;vec3 q=vec3((n+uv*.5+.5)/${FRAMES}.,cM.z);
        vec4 c=textureLod(uCol,q,cM.w)*step(max(abs(uv.x),abs(uv.y)),.985);if(cK.x>.004){vec4 c2=textureLod(uCol,vec3((cN.zw+cU.zw*.5+.5)/${FRAMES}.,cM.z),cM.w)*step(max(abs(cU.z),abs(cU.w)),.985);float a=mix(c.a,c2.a,cK.x);c.rgb=mix(c.rgb*c.a,c2.rgb*c2.a,cK.x)/max(a,.004);c.a=a;}if(c.a*(1.+cM.w*.22)<.46)discard;
        // Closer than the picture is sharp, sprays of real leaves break it up: 3 m of crown to a cell, so a spray is a few pixels at 100 m and not a grey average.
        vec4 lf=vec4(.5);if(cG>.01){vec2 lu=uv*cE.y*.30+n*.37,li=floor(lu);lu=fract(lu);float lh=fract(dot(li,vec2(.37,.61)));if(lh>.5)lu.x=1.-lu.x;if(fract(lh*3.7)>.5)lu=lu.yx;lf=textureLod(uLeaf,(vec2(1.,3.)+.01+.98*lu)/4.,clamp(log2(512.*.42/max(cL,1.)),0.,6.));lf.r=dot(lf.rgb,vec3(.3,.6,.1));if(c.a*(.45+lf.r)<cG*.50)discard;}
        vec4 nn=textureLod(uNor,q,max(0.,cM.w-1.));vec3 p=cP+cD*(nn.a*2.-1.)*cE.y;
        cNw=(nn.xyz*2.-1.)/cR.zwz;cNw.y-=cL2*cNw.x;cNw=normalize(cNw);cNw=vec3(cNw.x*cR.x+cNw.z*cR.y,cNw.y,-cNw.x*cR.y+cNw.z*cR.x);
        // Its own shadow: is something nearer the sun along the same line?
        vec2 su=vec2(dot(p,cSr),dot(p,cSu))/cE.y;float sz=dot(p,cross(cSr,cSu))/cE.y,sd=textureLod(uNor,vec3((cM.xy+clamp(su,-.96,.96)*.5+.5)/${FRAMES}.,cM.z),max(0.,cM.w-1.)).a*2.-1.;cS=1.-smoothstep(.04,.20,sd-sz);
        // Shade from the trees around: deep between crowns, none on top.
        float deep=cK.w*smoothstep(1.,-7.,(p.y-cK.z)*cR.w);cS*=1.-.9*deep;cO=1.-.74*deep;
        vec3 al=c.rgb*c.rgb;cLf=smoothstep(.0,.12,(al.g-al.r)/max(al.g,.004)+.06);diffuseColor.rgb=al*mix(vec3(.50),cT,cLf)*mix(1.,.22+1.5*lf.r,cG*cLf)*mix(vec3(1.),vec3(.95,1.,.62),deep*(1.-cLf));/* A living leaf always reflects clearly less red than green. Without this limit olive crowns turn mustard under a low sun. */diffuseColor.r=mix(diffuseColor.r,min(diffuseColor.r,diffuseColor.g*.70),cLf);${LIFT('cLf')}}`)
      .replace('#include <normal_fragment_begin>','vec3 normal=normalize((viewMatrix*vec4(cNw,0.)).xyz);vec3 nonPerturbedNormal=normal;')
      .replace('#include <lights_physical_pars_fragment>',`#include <lights_physical_pars_fragment>
        void RE_Crown(const in IncidentLight L,const in vec3 P,const in vec3 N,const in vec3 V,const in vec3 cN0,const in PhysicalMaterial mt,inout ReflectedLight o){float nl=dot(N,L.direction),wr=saturate((nl+.3)/1.3);o.directDiffuse+=L.color*BRDF_Lambert(mt.diffuseContribution)*(wr*cS+(.40*saturate(.5-.5*nl)+1.2*pow(saturate(dot(-V,L.direction)),5.)+.09)*cLf*mix(.12,1.,cS)*vec3(1.0,1.2,.55));}
        #undef RE_Direct\n#define RE_Direct RE_Crown`)
      .replace('#include <lights_fragment_maps>',DUSK).replace('#include <aomap_fragment>','reflectedLight.indirectSpecular*=0.;reflectedLight.indirectDiffuse*=cO;reflectedLight.indirectDiffuse*=mix(vec3(1.),vec3(.95,1.,1.04),cLf);reflectedLight.indirectDiffuse+=cLf*diffuseColor.rgb*uSunCol*vec3(.92,1.06,.66)*(.125+.13*smoothstep(-.05,.6,-cD.y));')};
  m.customProgramCacheKey=()=>'sg-crowns';return m}
export const uScreen={value:900},uFrame={value:0};
/** The shade each far tree throws on the ground, in the shape of the tree as the sun sees it. */
export function shadeMaterial(){if(sm)return sm;const u={uVeg,uImp,uCol,uSun:uniforms.uSun};
  const m=sm=new T.ShaderMaterial({name:'crown-shade',defines:{SHAPES:shapes!.length},transparent:true,depthWrite:false,blending:T.CustomBlending,blendSrc:T.ZeroFactor,blendDst:T.SrcColorFactor,polygonOffset:true,polygonOffsetFactor:-2,polygonOffsetUnits:-4,uniforms:u as any,
    vertexShader:`${PARS}varying vec2 vU;flat varying vec4 vK;flat varying float vF;void main(){vec3 wo=(modelMatrix*vec4(iA.xyz,1.)).xyz;vec2 cs=vec2(cos(head(iA.w)),-sin(head(iA.w)));float kl=lean(iA.w);vec3 S=vec3(iB.x,iB.y,iB.x);int id=int(iB.z);vec2 im=uImp[id];vec3 s=uSun;s.y=max(s.y,.16);s=normalize(s);
      vec3 sd=toM(s,cs),r,u;sd.x-=kl*sd.y;sd=normalize(sd/S);vec2 n=clamp(floor((dirOct(sd)*.5+.5)*${FRAMES-1}.+.5),0.,${FRAMES-1}.);axes(octDir(n/${FRAMES-1}.*2.-1.),r,u);vec3 lp=((r*position.x+u*position.y)*im.y+vec3(0.,im.x,0.))*S;lp.x+=kl*lp.y;vec3 w=wo+toW(lp,cs);w-=s*(w.y-wo.y-.3)/s.y;
      float d=distance(wo,uVeg),over=smoothstep(-9.,5.,uVeg.y-wo.y-abs(iB.w));
      // From above, the floor of closed forest is dark near and far, whatever the trees over it are drawn with.
      vF=max(smoothstep(${SWAP[0]}.,${SWAP[1]}.,d*(1.+${SOON.toFixed(2)}*floor(iC.a*15.+.001)/15.)),iC.a*over)*(1.-smoothstep(1500.,2300.,d))*/* A low sun gives level ground little more than the sky does, so shade is faint then, however many long shadows cross. */smoothstep(.02,.45,uSun.y)*(1.-.45*iC.a*(1.-over));vU=position.xy;vK=vec4(n,float(id),clamp(log2(${PX}.*max(1.,d)/(1100.*im.y*2.)),1.,4.6));gl_Position=vF<=0.?vec4(2.,2.,2.,1.):projectionMatrix*viewMatrix*vec4(w,1.);}`,
    fragmentShader:`uniform highp sampler2DArray uCol;varying vec2 vU;flat varying vec4 vK;flat varying float vF;void main(){float a=textureLod(uCol,vec3((vK.xy+vU*.5+.5)/${FRAMES}.,vK.z),vK.w).a;gl_FragColor=vec4(mix(vec3(1.),vec3(.32,.36,.43),smoothstep(.15,.7,a)*vF),1.);}`});return m}
