import * as T from 'three';
import {uniforms} from '../core/env';
/* Surfaces of estate.ts and courts.ts that no shared material covers. Tiles name them, the main thread makes them. All of them read world
   positions, so nothing carries texture coordinates. */
const NOISE=`float ch(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
float cn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(ch(i),ch(i+vec2(1,0)),f.x),mix(ch(i+vec2(0,1)),ch(i+vec2(1,1)),f.x),f.y);}`;
const made=new Map<string,T.MeshStandardMaterial>();
function make(name:string,o:T.MeshStandardMaterialParameters,edit:(s:string)=>string,vert=(s:string)=>s){let m=made.get(name);if(m)return m;m=new T.MeshStandardMaterial({vertexColors:true,...o});m.name=name;m.customProgramCacheKey=()=>'sg-'+name;
  m.onBeforeCompile=s=>{Object.assign(s.uniforms,uniforms);s.vertexShader=vert(s.vertexShader.replace('#include <common>','#include <common>\nvarying vec3 wp;varying vec3 wn;').replace('#include <project_vertex>','#include <project_vertex>\nwp=(modelMatrix*vec4(transformed,1.)).xyz;wn=normalize(mat3(modelMatrix)*objectNormal);'));
    s.fragmentShader=edit(s.fragmentShader.replace('#include <common>',`#include <common>\nvarying vec3 wp;varying vec3 wn;uniform float uTime,uNight,uWet;\n${NOISE}`))};made.set(name,m);return m}
/** Painted concrete, acrylic, rubber and sheet metal lying flat in the open: sun-bleached in patches, dark where water stands, gritty close by.
    It is pulled a hair towards the eye, because the ground under it is a coarser mesh further off. */
const court=()=>make('court',{roughness:.82},f=>f.replace('#include <color_fragment>',`#include <color_fragment>
  {vec2 p=wp.xz;float d=length(vFogW-cameraPosition),n=1.-smoothstep(10.,60.,d),up=smoothstep(.5,.9,wn.y),a=cn(p*.19),b=cn(p*.83+7.),c=cn(p*3.1+3.),g=cn(p*61.)*.6+cn(p*140.)*.4;
  diffuseColor.rgb*=.86+.16*a+.12*(b-.5)+(g-.5)*.34*n;float pud=smoothstep(.50,.90,cn(p*.31+31.)*.6+b*.25+c*.15)*up;diffuseColor.rgb*=1.-.26*pud;
  diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.30,.285,.25)*(.8+.4*c),up*.20*smoothstep(.42,.95,cn(p*.37+17.)*.5+cn(p*1.3+5.)*.3+cn(p*5.3)*.2));
  diffuseColor.rgb*=1.+1.1*smoothstep(-.6,-.95,wn.y);// Sunlit paving lights a soffit from below, which the sky light knows nothing of.
  float side=1.-abs(wn.y);diffuseColor.rgb*=1.-side*.28*smoothstep(.45,.9,cn(vec2(p.x+p.y,wp.y*.2)*2.7));}`).replace('#include <roughnessmap_fragment>','#include <roughnessmap_fragment>\nroughnessFactor=mix(roughnessFactor-.18*smoothstep(.55,.8,cn(wp.xz*.31+31.)),.24,uWet*smoothstep(.5,1.,wn.y));'),
  v=>v.replace('#include <project_vertex>','#include <project_vertex>\n{vec4 q=mvPosition;q.xyz*=1.-min(.0016,.0000045*length(q.xyz));gl_Position=projectionMatrix*q;}'));
/** Chain link and sports nets. Wires are drawn where a pixel can hold them and melt into a thin veil beyond. */
const net=()=>make('net',{roughness:.6,metalness:.1,side:T.DoubleSide,transparent:true,depthWrite:false},f=>f.replace('#include <color_fragment>',`#include <color_fragment>
  {vec2 t=normalize(vec2(-wn.z,wn.x)+1e-5);vec2 q=abs(wn.y)>.7?wp.xz:vec2(dot(wp.xz,t),wp.y);q=vec2(q.x+q.y,q.x-q.y)/.092;vec2 fw=fwidth(q),e=abs(fract(q)-.5),w=vec2(.045)+fw*.5;vec2 l=(1.-smoothstep(w-fw*.5,w+fw*.5,.5-e))*min(vec2(1.),vec2(.09)/(w*2.));float a=max(l.x,l.y),far=smoothstep(.35,1.1,max(fw.x,fw.y));diffuseColor.a=mix(a,.155,far);if(diffuseColor.a<.02)discard;}`));
/** Swimming pools. The floor is seen through the water: the view bends at the surface, runs to the tiles and loses red on the way.
    Colour carries the pool's long axis in red and green, and its depth in blue. */
const pool=()=>make('pool',{roughness:.05,metalness:0,envMapIntensity:1.1},f=>f.replace('void main() {',`
  float cau(vec2 p,float t){float c=0.;for(int i=0;i<3;i++){float k=float(i);vec2 q=p*(1.+k*.6)+vec2(cn(p*.8+t*.35+k*7.),cn(p*.8-t*.3+k*13.))*1.3;c+=1.-smoothstep(0.,.16,abs(cn(q*1.6+k*3.)-.5));}return c*.33;}
  float rip(vec2 p){return cn(p*1.3+uTime*.35)*.5+cn(p*3.1-uTime*.5)*.32+cn(p*7.+uTime*.8)*.12;}vec3 pN;
void main() {`)
  .replace('#include <color_fragment>',`{vec2 ax=normalize(vColor.rg*2.-1.);float dep=.5+vColor.b*1.6;vec2 e=vec2(.09,0.);float r0=rip(wp.xz);pN=vec3(rip(wp.xz+e.xy)-r0,0.,rip(wp.xz+e.yx)-r0)/.09;float dd=length(vFogW-cameraPosition),nr=1.-smoothstep(25.,140.,dd);pN*=.085*mix(.35,1.,nr);
  vec3 v=normalize(vFogW-cameraPosition),r=refract(v,normalize(vec3(-pN.x,1.,-pN.z)),.752);float run=dep/max(.25,-r.y);vec2 q=wp.xz+r.xz*run;vec2 u=vec2(dot(q,ax),dot(q,vec2(-ax.y,ax.x)));
  vec2 g=abs(fract(u/.3)-.5),fw=fwidth(u/.3);float jo=max(smoothstep(.47-fw.x,.5,g.x),smoothstep(.47-fw.y,.5,g.y))*(1.-smoothstep(.2,.7,max(fw.x,fw.y)));vec3 fl=mix(vec3(.62,.80,.82),vec3(.55,.75,.80),ch(floor(u/.3)));fl*=1.-.16*jo;
  if(vColor.b>.45){float ln=abs(fract(u.y/2.5)-.5)*2.5;float w=fwidth(u.y);fl=mix(fl,vec3(.05,.10,.20),(1.-smoothstep(.125-w*.5,.125+w*.5,ln))*.85);}
  fl*=.80+.55*cau(q,uTime)*mix(.35,1.,nr);vec3 ab=exp(-vec3(.50,.115,.085)*(run+dep*.75));diffuseColor.rgb=fl*ab*vec3(.74,.93,.97)*.80;}`)
  // Lit from below the waterline at night.
  .replace('#include <emissivemap_fragment>','#include <emissivemap_fragment>\ntotalEmissiveRadiance+=diffuseColor.rgb*uNight*(.10+.34*smoothstep(.35,.8,cn(wp.xz*.21))+.12*cn(wp.xz*.9));')
  .replace('#include <normal_fragment_maps>','#include <normal_fragment_maps>\nnormal=normalize(normal-(viewMatrix*vec4(pN.x,0.,pN.z,0.)).xyz);'));
/** Boundary walls: masonry paint, white or cream, that rain has streaked black from the coping down and algae has greened from the ground up. How old
    the paint is runs with the place, so one house has just repainted and the next has not for years. */
const yardwall=()=>make('yardwall',{roughness:.88},f=>f.replace('varying vec3 wn;','varying vec3 wn;varying float vK;').replace('#include <color_fragment>',`#include <color_fragment>
  {float k=vK*2.,d=length(vFogW-cameraPosition),far=smoothstep(25.,110.,d),u=dot(wp.xz,normalize(vec2(-wn.z,wn.x)+1e-5)),age=smoothstep(.25,.8,cn(wp.xz*.055+3.)),y=max(k,0.),t=k<0.?-k:9.;
  float a=cn(vec2(u*1.3,wp.y*1.1)),b=cn(vec2(u*5.1+9.,wp.y*.7)),c=cn(vec2(u*17.,wp.y*1.9+4.));vec3 col=diffuseColor.rgb;col*=.90+.10*a+.05*(cn(vec2(u,wp.y)*38.)-.5)*(1.-far);
  // Splashed earth, then green-black growth thickest in the damp corner at the foot.
  if(k>=0.){float g=smoothstep(.40+.30*a,.0,y+.10*(b-.5))*mix(.35,1.,age);col=mix(col,vec3(.115,.125,.075)*(.7+.6*c),g*.62);col=mix(col,vec3(.30,.235,.16),smoothstep(.16,.0,y)*.35);}
  // Runs of black from the joints of the coping: many short, a few long.
  else{float L=.10+.95*b*b*mix(.4,1.,age),s=smoothstep(.50,.86,mix(c,b,.45))*smoothstep(L,L*.15,t);col=mix(col,vec3(.10,.105,.085),s*mix(.22,.62,age));col*=1.-.38*smoothstep(.09,.0,t)*mix(.5,1.,age);}
  diffuseColor.rgb=mix(col,diffuseColor.rgb*(.86-.12*age),far);}`),
  v=>v.replace('varying vec3 wn;','varying vec3 wn;varying float vK;').replace('#include <beginnormal_vertex>','#include <beginnormal_vertex>\nvK=objectNormal.y/max(length(objectNormal.xz),.01);if(abs(objectNormal.y)<.97)objectNormal=normalize(vec3(objectNormal.x,0.,objectNormal.z));'));
export const estateMat=(n:string)=>n==='yardwall'?yardwall():n==='court'?court():n==='net'?net():n==='pool'?pool():null;
