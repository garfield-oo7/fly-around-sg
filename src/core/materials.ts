import * as T from 'three';
import {uniforms} from './env';import {CIRCUIT_GLSL} from './glow';
import {surfUniforms,SURF_GLSL} from './surf';
// Scanned layer and size in metres for each surface that has one.
const SCAN:Partial<Record<string,[number,number,number]>>={turf:[2,2,1.2],concrete:[5,2.5,.7],plaster:[7,2.4,.6],granite:[1,2.4,.6],timber:[4,1.8,.8],rock:[5,3.1,1.6],quay:[5,1.9,1.1]};
// Shared surfaces. Everything here takes vertex colours, so one material serves many colours and merges into few draw calls.
// Grain, streaks and grime come from world position in the shader, so nothing needs UVs and nothing looks plastic.
export type MatName='turf'|'concrete'|'plaster'|'stone'|'granite'|'metal'|'steel'|'glass'|'timber'|'tile'|'fabric'|'plastic'|'rock'|'emissive'|/** Panels lit from behind or from below, such as a petrol station's canopy. No street lamp reaches their top. */'backlit'|/** The underside of a lit canopy and what holds it up: no brighter than the pools below, and as bright at the top as at the foot. */'soffit'|/** Floodlights of a court. They go off with the light on its ground, late in the evening. */'flood'|'skin'|'rope'|/** Precast kerb stones: fine even grain, with mould and road film in soft patches. */'kerb'|/** River and bay walls. Greener than red means coursed granite, otherwise cast concrete. Stains follow the waterline at y 0. */'quay';
const NOISE=/* glsl */`
float h31(vec3 p){p=fract(p*.1031);p+=dot(p,p.zyx+31.32);return fract((p.x+p.y)*p.z);}
float vn3(vec3 p){vec3 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(mix(h31(i),h31(i+vec3(1,0,0)),f.x),mix(h31(i+vec3(0,1,0)),h31(i+vec3(1,1,0)),f.x),f.y),mix(mix(h31(i+vec3(0,0,1)),h31(i+vec3(1,0,1)),f.x),mix(h31(i+vec3(0,1,1)),h31(i+vec3(1,1,1)),f.x),f.y),f.z);}`;
interface Spec{rough:number;metal:number;grain:number;scale:number;streak:number;env?:number;detail?:string;/** Runs after the scanned surface, and may bend its relief sN. */post?:string;side?:T.Side}
const S:Record<MatName,Spec>={
  turf:{rough:.95,metal:0,grain:.3,scale:1.3,streak:0},
  concrete:{rough:.88,metal:0,grain:.16,scale:1.7,streak:.18},plaster:{rough:.85,metal:0,grain:.08,scale:.9,streak:.14},
  stone:{rough:.72,metal:0,grain:.16,scale:3,streak:.1,detail:`{vec3 a=abs(wn);vec2 q=a.y>.6?wp.xz:(a.x>a.z?wp.zy:wp.xy);q/=vec2(1.2,.6);q.x+=step(1.,mod(floor(q.y),2.))*.5;vec2 e=abs(fract(q)-.5);float ln=smoothstep(.478,.496,max(e.x,e.y*1.0));float fw=max(fwidth(q.x),fwidth(q.y));diffuseColor.rgb*=1.-.3*ln*(1.-smoothstep(.02,.25,fw));diffuseColor.rgb*=.94+.12*h31(vec3(floor(q),1.));}`},
  granite:{rough:.38,metal:0,grain:.28,scale:28,streak:.05},metal:{rough:.42,metal:.75,grain:.06,scale:2,streak:.08},steel:{rough:.22,metal:1,grain:.05,scale:4,streak:.04},
  glass:{rough:.06,metal:.9,grain:.02,scale:.3,streak:0},timber:{rough:.7,metal:0,grain:.2,scale:2,streak:0,detail:`{vec3 a=abs(wn);vec2 q=a.y>.6?wp.xz:(a.x>a.z?wp.zy:wp.xy);float g=vn3(vec3(q.x*3.,q.y*40.,2.));diffuseColor.rgb*=.82+.3*g;}`},
  tile:{rough:.6,metal:0,grain:.14,scale:5,streak:.12},fabric:{rough:.95,metal:0,grain:.08,scale:12,streak:0,side:T.DoubleSide},plastic:{rough:.45,metal:0,grain:.03,scale:4,streak:0},
  rock:{rough:.92,metal:0,grain:.45,scale:.8,streak:.25},emissive:{rough:.5,metal:0,grain:0,scale:1,streak:0},backlit:{rough:.5,metal:0,grain:0,scale:1,streak:0},soffit:{rough:.5,metal:0,grain:0,scale:1,streak:0},flood:{rough:.5,metal:0,grain:0,scale:1,streak:0},skin:{rough:.62,metal:0,grain:0,scale:1,streak:0},rope:{rough:.95,metal:0,grain:.2,scale:20,streak:0},
  kerb:{rough:.9,metal:0,grain:.10,scale:7,streak:0,detail:`{float px=length(fwidth(wp)),m=vn3(wp*vec3(1.7,5.,1.7))*.55+vn3(wp*vec3(6.,11.,6.))*.30+vn3(wp*23.)*.15;diffuseColor.rgb*=mix(vec3(1.),vec3(.60,.60,.53),smoothstep(.44,.74,m)*.7);diffuseColor.rgb*=1.+(vn3(wp*190.)-.5)*.34*(1.-smoothstep(.002,.007,px));}`},
  quay:{rough:.9,metal:0,grain:.2,scale:1.1,streak:0,post:`if(abs(wn.y)<.5){vec2 tq=normalize(vec2(-wn.z,wn.x)+1e-5);float al=dot(wp.xz,tq),y=wp.y,px=max(fwidth(al),fwidth(y));bool st=vColor.g>vColor.r;
      // Coursed blocks in a running bond, or cast panels with a joint every few metres.
      vec2 sz=st?vec2(.96,.41):vec2(4.2,30.),q=vec2(al,y+.07)/sz;float row=floor(q.y);if(st)q.x+=.5*mod(row,2.)+.3*h31(vec3(row,3.1,1.7));vec2 id=floor(q),f=fract(q),e=(.5-abs(f-.5))*sz;float rn=h31(vec3(id,5.3)),seen=1.-smoothstep(.05,.32,px);
      float jt=(1.-smoothstep(.004,.016+px*.7,min(e.x,e.y)))*seen;
      if(st){diffuseColor.rgb*=mix(1.,.74+.46*rn,seen*.9+.1)*mix(vec3(1.),mix(vec3(1.07,1.,.9),vec3(.94,1.,1.06),h31(vec3(id,9.1))),.8);diffuseColor.rgb*=1.+.34*(vn3(vec3(al*13.,y*13.,rn*40.))-.5)*(1.-smoothstep(.008,.05,px));
        vec2 b=1.-smoothstep(vec2(.0),vec2(.035),e);sN+=(vec3(-wn.z,0.,wn.x)*sign(f.x-.5)*b.x+vec3(0.,1.,0.)*sign(f.y-.5)*b.y)*.55*(1.-smoothstep(.01,.05,px));}
      diffuseColor.rgb*=1.-.55*jt;
      // Rain runs from the coping, thin and uneven; white lime where water seeps out; a blotch of lichen.
      float run=vn3(vec3(al*2.4,y*.2,7.))*.6+vn3(vec3(al*9.,y*.45,3.))*.4,fine=vn3(vec3(al*17.,y*3.,11.));
      diffuseColor.rgb*=mix(vec3(1.),vec3(.52,.50,.45),smoothstep(.50,.76,run)*.75);
      diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.46,.45,.41),smoothstep(.66,.86,vn3(vec3(al*1.3,y*.5,23.)))*smoothstep(.45,.8,fine)*.5);
      diffuseColor.rgb*=1.-.28*smoothstep(.45,.8,vn3(vec3(al*.21,y*.4,31.)));
      // Weep holes with green slime below each.
      {float wi=floor(al/2.6),h=h31(vec3(wi,2.,8.)),wx=(fract(al/2.6)-.5-.5*(h-.5))*2.6,wy=.92+.34*h31(vec3(wi,4.,1.)),on=step(.3,h);float hole=(1.-smoothstep(.04,.05+px,length(vec2(wx,y-wy))))*on*(1.-smoothstep(.02,.08,px));
        float sl=on*(1.-smoothstep(.02,.07+.10*(wy-y)+.05*fine,abs(wx+.04*sin(y*9.+h*20.))))*step(y,wy)*smoothstep(0.,.1,wy-y);diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.075,.085,.048),sl*.72);diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.01),hole);}
      // The waterline: black-green and shining where every wake wets it, olive growth above, then a brown stain that fades up the wall.
      float w=.24+.13*vn3(vec3(al*.8,0.,2.))+.07*vn3(vec3(al*5.,0.,5.)),wet=1.-smoothstep(w-.03,w+.05,y),up=1.-smoothstep(w,w+.95,y+.55*(run-.5));
      diffuseColor.rgb*=mix(vec3(1.),vec3(.50,.47,.37),up*.8);diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.085,.098,.042)*(.6+.8*fine),(1.-smoothstep(w+.02,w+.24,y+.12*(fine-.5)))*.75);diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.018,.022,.014)*(.5+fine),wet*.92);sR-=.55*wet;}`}};
const cache=new Map<string,T.MeshStandardMaterial>();
/* One shader serves every surface here; what tells them apart are numbers. A shader of its own for each cost a first visitor 0.3 s apiece while the driver built it,
   and the picture stood still for a tenth of that. `uGrain`: strength, scale, finer scale, streaks. `uScanK`: layer (below nought: none), size, relief, turned second copy. */
const KIND:Partial<Record<MatName,number>>={stone:1,timber:2,kerb:3,quay:4,emissive:5,flood:6,backlit:7,soffit:7};
const COLOR=`#include <color_fragment>
      if(uGrain.x>0.){float fw=length(fwidth(wp))*uGrain.y;float k=1.-smoothstep(.4,1.6,fw);float n=vn3(wp*uGrain.y)*.6+vn3(wp*uGrain.z)*.4;float big=vn3(wp*.13);diffuseColor.rgb*=1.+uGrain.x*((n-.5)*k*1.6+(big-.5)*.7);}
      if(uGrain.w>0.){float v=1.-abs(wn.y);float st=vn3(vec3(wp.x*2.3,wp.y*.12,wp.z*2.3));diffuseColor.rgb*=1.-uGrain.w*v*smoothstep(.45,.95,st);}
      if(uKind==1)${S.stone.detail}else if(uKind==2)${S.timber.detail}else if(uKind==3)${S.kerb.detail}
      if(uScanK.x>-.5){vec3 a=abs(wn);vec3 U=a.y>.6?vec3(1.,0.,0.):normalize(vec3(-wn.z,0.,wn.x)+1e-5),V=a.y>.6?vec3(0.,0.,1.):vec3(0.,-1.,0.);vec4 sf;vec3 sn;vec2 q=vec2(dot(wp,U),dot(wp,V));if(uScanK.w>.5)surf2(uScanK.x,q,uScanK.y,vn3(wp*.6),sf,sn);else surf1(uScanK.x,q,uScanK.y,sf,sn);diffuseColor.rgb*=sf.rgb;sR=sf.a;sN=(U*sn.x+V*sn.y)*uScanK.z;}
      if(uKind==4){${S.quay.post}}`;
/** Shared material by name. Set colour through the batcher or a `color` attribute. `emissive` glows with the night factor. */
export function mat(name:MatName):T.MeshStandardMaterial{
  let m=cache.get(name);if(m)return m;const s=S[name],sc=SCAN[name],self=name==='backlit'||name==='soffit';
  m=new T.MeshStandardMaterial({vertexColors:true,roughness:s.rough,metalness:s.metal,side:s.side??T.FrontSide});m.name=name;
  if(name==='glass')m.envMapIntensity=1.25;if(name==='backlit')m.defines={...m.defines,SG_SELF:''};if(name==='soffit')m.defines={...m.defines,SG_SOFFIT:''};
  const own={uKind:{value:KIND[name]??0},uGrain:{value:new T.Vector4(+s.grain.toFixed(3),+s.scale.toFixed(2),+(s.scale*3.1).toFixed(2),+s.streak.toFixed(3))},uScanK:{value:sc?new T.Vector4(sc[0],sc[1],sc[2],name==='granite'||name==='timber'?0:1):new T.Vector4(-1,1,0,0)}};
  m.onBeforeCompile=sh=>{Object.assign(sh.uniforms,uniforms,surfUniforms,own);
    sh.vertexShader=sh.vertexShader.replace('#include <common>','#include <common>\nvarying vec3 wp;varying vec3 wn;').replace('#include <project_vertex>',`#include <project_vertex>
      {vec4 q=vec4(transformed,1.);vec3 nn=objectNormal;
      #ifdef USE_INSTANCING
      q=instanceMatrix*q;nn=mat3(instanceMatrix)*nn;
      #endif
      wp=(modelMatrix*q).xyz;wn=normalize(mat3(modelMatrix)*nn);}`);
    sh.fragmentShader=sh.fragmentShader.replace('#include <common>',`#include <common>\nvarying vec3 wp;varying vec3 wn;uniform float uNight,uWet,uLamps;uniform vec4 uLife,uGrain,uScanK;uniform int uKind;vec3 sN=vec3(0.);float sR=0.;\n${CIRCUIT_GLSL}${NOISE}\n${SURF_GLSL}`)
      .replace('#include <color_fragment>',COLOR)
      .replace('#include <roughnessmap_fragment>',`#include <roughnessmap_fragment>\nroughnessFactor=mix(roughnessFactor,roughnessFactor*.35,uWet*smoothstep(.5,1.,wn.y));if(uScanK.x>-.5)roughnessFactor=clamp(roughnessFactor+sR,.12,1.);`)
      .replace('#include <normal_fragment_maps>','#include <normal_fragment_maps>\nif(uScanK.x>-.5)normal=normalize(normal+(viewMatrix*vec4(sN,0.)).xyz);')
      /* Lamp heads and shelter lights come on with their circuit, and dazzle more as the sky goes dark. */
      .replace('#include <emissivemap_fragment>',`if(uKind==5)totalEmissiveRadiance+=vColor.rgb*mix(.22,mix(2.6,5.5,uNight),step(sgCircuit(wp.xz),uLamps));else if(uKind==6)totalEmissiveRadiance+=vColor.rgb*mix(.22,mix(2.6,5.5,uNight),step(sgCircuit(wp.xz+7000.),uLife.z*2.)*step(.02,uLamps));${name==='backlit'?'else totalEmissiveRadiance+=vColor.rgb*mix(.04,mix(.5,.85,uNight),step(sgCircuit(wp.xz),uLamps))*step(wn.y,.5);':''}`);
  };
  m.customProgramCacheKey=()=>self?'sg-'+name:'sg-surface';cache.set(name,m);return m;
}
