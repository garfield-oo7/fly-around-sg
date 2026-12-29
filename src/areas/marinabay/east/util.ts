import {once,StreamBin} from '../../../core/join';
import {MIRROR_GLSL} from '../../../kit/glass';import {NIGHT_GLSL} from '../../../kit/night';
import * as T from 'three';
import {uniforms} from '../../../core/env';import {LAMP_GLSL,TREE_GLSL,lampNo,type Lamp} from '../lamps';
import {mat,type MatName} from '../../../core/materials';
import {prism} from '../../../core/batch';
import type {Building,Ctx,Pt,RegionData,V3} from '../../../core/types';
import type {LabCtx} from '../../../lab';
/** The part of an area context these models need. A lab scene can supply it too. */
export type EastCtx=Pick<Ctx,'root'|'env'|'data'|'world'|'kit'|'onUpdate'|'ground'|'rand'>;
export const G=2.5;
export const lin=(a:number,b:number,t:number)=>a+(b-a)*t;
export const cl=(v:number,a=0,b=1)=>Math.max(a,Math.min(b,v));
export const building=(c:EastCtx,id:string):Building=>{const b=c.data.buildings.find(b=>b.id===id);if(!b)throw new Error('no map building '+id);return b};
export const roadPts=(c:EastCtx,id:string):Pt[]=>c.data.roads.find(r=>r.id===id)?.pts??[];
/** Pane size in metres, then two extras. Curtain: share of rooms lit at night, seed. Panel: night floodlight, then 1 for scales (.9 for softer night patches) or .3 for gold light (.4 for a paler gold). */
export type Pane=[number,number,number,number];
const HEAD=/* glsl */`varying vec2 vQ;varying vec4 vP;uniform float uNight;uniform vec3 uSun;${NIGHT_GLSL}
${LAMP_GLSL}
float h12(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
float vn2(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h12(i),h12(i+vec2(1,0)),f.x),mix(h12(i+vec2(0,1)),h12(i+vec2(1,1)),f.x),f.y);}
float seam(float f,float w,float fw){return mix(clamp((w-min(f,1.-f))/max(fw,1e-4)+.5,0.,1.),min(1.,w*2.),smoothstep(.35,1.,fw));}`;
const vert=(sh:any)=>{Object.assign(sh.uniforms,uniforms);sh.vertexShader=sh.vertexShader.replace('#include <common>','#include <common>\nattribute vec4 pane;varying vec2 vQ;varying vec4 vP;').replace('#include <begin_vertex>','#include <begin_vertex>\nvQ=uv;vP=pane;')};
function curtainMat(){const m=new T.MeshStandardMaterial({vertexColors:true,roughness:.1,metalness:0,side:T.DoubleSide,envMapIntensity:.35});m.name='curtain';
  m.onBeforeCompile=sh=>{vert(sh);sh.fragmentShader=sh.fragmentShader.replace('#include <common>','#include <common>\n'+HEAD).replace('#include <fog_pars_fragment>','#include <fog_pars_fragment>\n#define wp vFogW\n#define h2 h12\n#define vn vn2\n#define MIRROR_D 3.4\nuniform vec3 uHaze,uSunCol;'+MIRROR_GLSL+'\n#undef wp\n#undef h2\n#undef vn')
    .replace('#include <color_fragment>',`#include <color_fragment>
      vec2 cq=vQ/vP.xy,ci=floor(cq),cf=fract(cq),cw=fwidth(cq);float far=smoothstep(.25,.9,max(cw.x,cw.y));
      float mull=max(seam(cf.x,.035/vP.x,cw.x),seam(cf.y,.075/vP.y,cw.y));float rnd=h12(ci+vP.w*17.);float spd=(1.-smoothstep(.2,.2+cw.y,cf.y))*step(2.8,vP.y)*step(vP.y,3.5);
      diffuseColor.rgb*=mix(.78+.44*rnd,1.,far);diffuseColor.rgb*=.5+1.0*vn2(vQ*vec2(.17,.018)+vP.w*3.);diffuseColor.rgb*=1.+.22*spd*(1.-far*.6);
      // Behind the glass: hotel rooms three panes wide with their drapes shut, half drawn or open, offices with blinds let down to different heights.
      float drp=0.;{float ho=step(.2,vP.z)*step(vP.z,.6);vec2 rm=vec2(floor(ci.x/3.),ci.y);float d0=h12(rm*1.9+vP.w*5.3+2.),d1=h12(rm*2.7+vP.w*1.7+8.),rx=fract(cq.x/3.);
        if(ho>.5){float hw=d0<.30?1.:d0<.62?.12+.75*d1:.06;drp=(1.-smoothstep(hw-.03,hw+.03,d1<.5?rx:min(rx,1.-rx)*2.))*(1.-spd);vec3 dc=mix(vec3(.30,.29,.26),vec3(.17,.16,.14),step(.55,d1));diffuseColor.rgb=mix(diffuseColor.rgb,dc*(.85+.3*rnd),drp*.42);diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.010),step(.80,d0)*(1.-spd)*.6);}
        else if(vP.z<=.2){drp=step(.55,d0)*step(mix(.95,.25,d1),cf.y);diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.24),drp*.5*(1.-far*.4));}}float wf=step(69.5,vP.w)*step(vP.w,99.5);if(wf>.5){// A glasshouse: through the panes stand palms, terraces and pale paths, dense low down and thinning to sky under the crown.
        float ed=min(vQ.y,112.-vQ.y)/56.,lf=vn2(vQ*.16+3.)*.55+vn2(vQ*.45+9.)*.3+vn2(vQ*1.3)*.15,in_=smoothstep(.95,.15,ed+(lf-.5)*.9);diffuseColor.rgb=mix(vec3(.16,.19,.19),mix(vec3(.018,.034,.012),vec3(.085,.125,.045),smoothstep(.3,.72,lf)),in_)*(.9+.2*rnd);diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.30,.28,.23),in_*smoothstep(.70,.78,vn2(vec2(vQ.x*.05+20.,vQ.y*.22)))*.6);}
      diffuseColor.rgb=mix(diffuseColor.rgb,mix(vec3(.20,.25,.27),vec3(.80),wf),mull*mix(.7,.95,wf));`)
    .replace('#include <roughnessmap_fragment>','float roughnessFactor=mix(roughness+.12*rnd*(1.-far),.45,mull);')
    .replace('#include <metalnessmap_fragment>','float metalnessFactor=0.;')
    .replace('#include <normal_fragment_maps>',`vec3 mir=vec3(0.);{vec2 wq=vQ*vec2(.11,.045)+vP.w;vec3 bend=vec3(vn2(wq)-.5,vn2(wq+7.)-.5,vn2(wq+19.)-.5)*.055+(vec3(rnd,fract(rnd*7.),fract(rnd*31.))-.5)*.05*(1.-far*.6);normal=normalize(normal+bend);
      vec3 nw=normalize((vec4(normal,0.)*viewMatrix).xyz),vv=normalize(vFogW-cameraPosition);float mx=max(max(vColor.r,vColor.g),max(vColor.b,.02)),F=.235+.76*pow(1.-clamp(-dot(vv,nw),0.,1.),4.);F*=(.86+.28*h12(ci*1.7+vP.w*3.+4.)*(1.-far)+.14*far)*(.62+.72*smoothstep(.2,.8,vn2(vQ*vec2(.21,.020)+vP.w*3.+vn2(vQ*vec2(.5,.09))*.7)))*(1.-.35*drp)*(1.-.85*mull);
      mir=mirror(reflect(vv,nw),vP.w,1.-far)*mix(vec3(1.),clamp(vColor.rgb/mx,.3,1.)*vec3(1.05,1.02,.92),.62)*F*mix(1.,.66,wf);diffuseColor.rgb*=1.-min(F,1.)*.6*(1.-.5*wf);}`)
    .replace('#include <emissivemap_fragment>',`{float hotel=step(.2,vP.z)*step(vP.z,.6);vec2 room=vec2(floor(ci.x/3.),ci.y);/* Rooms and flats: each has its own number, and is lit while the hour's share stands above it. */float a=h12(room*1.37+vP.w*3.1),awake=min(1.,uLife.x*1.65),dens=vP.z*1.55*pow(vn2(vec2(room.x*.55+vP.w*5.,room.y*.13)),1.6)*mix(.3,1.5,smoothstep(20.,165.,vQ.y)),line=step(.93,h12(vec2(room.x,vP.w)))*step(vn2(vec2(vP.w*9.+room.x,room.y*.05)),.55)*nOn(vP.w),on=max(step(1.-dens*.8*awake,a),line);float up=smoothstep(.15,.8,cf.y);vec3 lc=mix(nHome(h12(room+9.),.80),vec3(1.,.93,.82),.35);
      float rl=h12(room+3.);if(vP.z>.84){float bay=h12(vec2(floor(ci.x/3.),ci.y)+vP.w),strip=smoothstep(.10+cw.y*.5,.03,abs(cf.y-.84))*step(.3,bay),deep=vn2(vec2(vQ.x*.09+vP.w,vQ.y*.06));
        totalEmissiveRadiance+=mix(mix(vec3(1.,.80,.53),vec3(1.,.94,.78),bay),mix(vec3(1.,.66,.34),vec3(1.,.86,.66),bay),wf)*(mix(.16+.34*cf.y,.33,far)*(.55+.9*deep)+strip*1.1)*(.86+.28*rnd*(1.-far))*(1.-mull*.92)*mix(.5,1.,step(.88,vP.z))*uNight*mix(mix(.20,1.,step(h12(vec2(floor(ci.x/3.)+7.,vP.w+floor(vQ.y/12.))),uLife.z))*2.0,.05+.26*lampOn(${lampNo('domes')}.,vFogW),wf);}
      else if(hotel>.5)totalEmissiveRadiance+=lc*(on*mix(.35+.9*up,.75,far)*(1.-mull*.8)*(.62+.75*mix(rl*rl,.7,line)))*uNight*mix(1.3,.95,far)*1.9*(1.-smoothstep(.66-cw.y*.4,.72+cw.y*.4,cf.y));
      else if(uNight>0.&&vP.x<20.){// Offices by the tenant, as in kit/buildings.ts: runs of two to six panes, now and then a whole floor.
        float s=vP.w,fy=nh(vec2(ci.y*1.31,s*41.)),rl_=2.+floor(5.*nh(vec2(ci.y*2.7,s*11.))),run=floor((ci.x+floor(fy*9.))/rl_),ru=nh(vec2(run,ci.y*1.9)+s*29.),th=nh(vec2(ci.y*3.7+9.,s*67.))<.25?fy:ru,sh_=min(1.,uLife.y*nBusy(s))*clamp(vP.z*1.6,0.,1.);
        float on_=step(th,sh_)*step(.10,h12(ci+s*7.))*(.14+1.4*pow(fract(ru*17.),2.));vec3 lm=nOffice(s);float k=fract(ru*41.);vec3 lo_=k<.13?vec3(.84,.94,1.):k>.85?vec3(1.,.82,.54):lm;
        totalEmissiveRadiance+=mix(lo_,lm,far)*mix(on_,sh_*.57*nPatch(vQ,s,fwidth(vQ.x)),far)*nStrip(clamp(cf.y,0.,1.),cw.y,normalize(vFogW-cameraPosition).y)*N_OFFICE*(1.-mull)*uNight;}totalEmissiveRadiance+=vec3(1.,.93,.84)*step(.85,vP.z)*(1.-mull)*.014*(1.-uNight);totalEmissiveRadiance+=mir*mix(1.,.3,step(300.,vP.x)*uNight);/* pond lilies and ripples break up what a still pond would show */}`)};
  m.customProgramCacheKey=()=>'sg-curtain11';return m}
function panelMat(){const m=new T.MeshStandardMaterial({vertexColors:true,roughness:.5,metalness:.05,side:T.DoubleSide});m.name='panel';
  m.onBeforeCompile=sh=>{vert(sh);sh.fragmentShader=sh.fragmentShader.replace('#include <common>','#include <common>\nuniform float uTime;\n'+HEAD+TREE_GLSL)
    .replace('#include <color_fragment>',`#include <color_fragment>
      vec2 pq=vQ/vP.xy;if(vP.w>.5)pq=vec2(pq.x+pq.y,pq.x-pq.y);vec2 pi=floor(pq),pf=fract(pq),pw=fwidth(pq);float pfar=smoothstep(.25,.9,max(pw.x,pw.y));float jw=vP.w>.5?.045:.018/min(vP.x,vP.y)*1.4;
      float sm=max(seam(pf.x,jw,pw.x),seam(pf.y,jw,pw.y));diffuseColor.rgb*=mix(1.+(h12(pi)-.5)*(vP.w>.5?.1:.07),1.,pfar);diffuseColor.rgb*=mix(1.,.72+.5*h12(pi+3.),step(vP.y,.2)*(1.-pfar));diffuseColor.rgb*=1.-(vP.w>.5?.34:.38)*sm;diffuseColor.rgb*=1.-.08*step(vP.x,30.)*smoothstep(.5,.95,vn2(vec2(vQ.x*1.3,vQ.y*.09)));
      // Big seamless skins show their age softly: rain runs along the fall, cloudy patches, and the faint line of a laminate joint every eight metres.
      if(vP.x>39.5&&vP.x<40.5&&vP.y<41.){float rr=vn2(vec2(vQ.x*1.5,vQ.y*.055))*.6+vn2(vec2(vQ.x*4.3,vQ.y*.10))*.4,cl=vn2(vQ*.13+5.);diffuseColor.rgb*=mix(vec3(1.),vec3(.80,.79,.75),smoothstep(.48,.80,rr)*(.25+.75*cl)*.75);diffuseColor.rgb*=.95+.09*cl;vec2 jq=vQ/vec2(5.2,8.);vec2 jf=fract(jq),jw2=fwidth(jq);diffuseColor.rgb*=1.-.13*max(seam(jf.x,.004,jw2.x),seam(jf.y,.0025,jw2.y));}`)
    .replace('#include <roughnessmap_fragment>','float roughnessFactor=mix(roughness,.36,step(.5,vP.w));').replace('#include <metalnessmap_fragment>','float metalnessFactor=mix(metalness,.4,step(.5,vP.w));')
    .replace('#include <emissivemap_fragment>',`{float gz=floor(vP.z*.125+1e-3),zz=vP.z-gz*8.,burn=gz<.5?uNight:lampOn(gz,vFogW),skin=step(39.5,vP.x)*step(vP.x,40.5)*step(39.,vP.y)*step(vP.y,41.);float gold=step(.2,vP.w)*step(vP.w,.5);vec3 fl=mix(vColor.rgb*mix(vec3(1.,.83,.62),vec3(.95,.98,1.),step(50.,vP.x)),mix(vec3(1.,.47,.11)*(.6+.6*vQ.y/8.),vec3(1.,.48,.125)*(.42+.40*clamp(vQ.y/8.,0.,1.4)),step(.35,vP.w)),gold);/* Lamps stand some ten metres apart, so the wash comes in pools and falls off upwards. */float lp=cos((vFogW.z+vFogW.x*.35)*.62);fl*=mix(.30+.62*pow(max(0.,.5+.5*lp),1.6)*exp(-max(vFogW.y-6.,0.)*.016),1.,skin);if(skin>.5){/* The museum: cream where a beam lands, pinker as it fades, each laminate sheet a shade apart with its joint and its row of fixing holes (23 Nov 2026, 19:26). */vec2 jq=vQ/vec2(5.2,8.),ji=floor(jq),jf=fract(jq),jw2=fwidth(jq);float jn=max(seam(jf.x,.0045,jw2.x),seam(jf.y,.003,jw2.y));vec2 hq=(fract(vQ/vec2(5.2,8.))-vec2(.12+.76*step(.5,jf.x),.06))*vec2(5.2,8.);
        fl=vColor.rgb*mix(vec3(1.,.72,.55),vec3(1.,.83,.58),smoothstep(.10,.60,zz))*(.93+.14*h12(ji+2.))*(1.-.22*jn*(1.-.5*smoothstep(.1,.5,jw2.x)))*(1.-.4*(1.-smoothstep(.04,.04+fwidth(vQ.x),length(hq))));}if(vP.w>.85&&vP.w<.95){/* The SkyPark's hull is washed from the tops of the three towers: cream there, half as bright between them, dimmer towards the rim (23 Nov 2026, 20:39). */float nt=min(min(distance(vFogW.xz,vec2(455.,250.)),distance(vFogW.xz,vec2(511.,151.))),distance(vFogW.xz,vec2(551.,56.)));fl=vec3(1.,.80,.60)*(.24+.50*smoothstep(66.,20.,nt))*(1.-.45*smoothstep(9.,23.,abs(vQ.y-23.)));}fl*=1.+.55*gold;/* During the water show the roofs, the towers' edges and the museum turn deep blue. */fl=mix(fl,(dot(fl,vec3(.3))+.10)*vec3(0.,.03,1.)*(gz>${lampNo('tower')+.5}?1.:.75),uBay[1]*max(gold*step(${lampNo('sands')-.5},gz)*step(gz,${lampNo('sands')+.5}),step(${lampNo('tower')-.5},gz)*step(gz,${lampNo('art')+.5})));if(abs(gz-${lampNo('trees')}.)<.5)fl=treeHue(vFogW,uTime)*(1.5-.09*vQ.y);/* The hotel's walls and the SkyPark's hull stay a stop under white, or they burn to blank slabs as you fly past. */if((gz>${lampNo('sands')-.5}&&gz<${lampNo('sands')+.5})||(gz>${lampNo('tower')-.5}&&gz<${lampNo('art')-.5})||(vP.w>.85&&vP.w<.95))fl*=.42;totalEmissiveRadiance+=fl*zz*burn*(1.-.4*sm);if(vP.w>.5){vec2 t=vec2(vQ.x/13.+floor(vQ.y/7.)*.37,vQ.y/7.),i=floor(t),f=fract(t);float k=h12(i+4.),q=k<.5?f.y-abs(f.x-.5)*2.:1.-f.y-abs(f.x-.5)*2.;totalEmissiveRadiance+=mix(vec3(.62,.86,.95),vec3(1.),h12(i))*step(mix(.70,.5,step(.95,vP.w)),h12(i+8.))*mix(smoothstep(0.,.16,q)*.30,smoothstep(0.,.06,q)*.55,step(.95,vP.w))*burn;}}totalEmissiveRadiance+=diffuseColor.rgb*(1.-vP.w)*.11*(1.-uNight);`)};
  m.customProgramCacheKey=()=>'sg-panel9';return m}
export const curtain=curtainMat(),panel=panelMat();for(const m of[curtain,panel])m.userData.pane=true;
/** See-through sheets: bridge canopies, domes, glass rails. */
export const veil=new T.MeshStandardMaterial({vertexColors:true,roughness:.12,metalness:.35,transparent:true,opacity:.42,side:T.DoubleSide,depthWrite:false,envMapIntensity:1.3});veil.name='veil';
const M = new T.Matrix4(),
  E = new T.Euler(),
  Q = new T.Quaternion(),
  C = new T.Color(),
  P = new T.Vector3(),
  S = new T.Vector3(),
  V0 = new T.Vector3(),
  V1 = new T.Vector3(),
  V2 = new T.Vector3(),
  UP = new T.Vector3(0, 1, 0),
  ONE = new T.Vector3(1, 1, 1);
const COL: [number, number, number] = [1, 1, 1],
  NOPANE: Pane = [1, 1, 0, 0],
  PLAIN: [string, number][] = [
    ['position', 3],
    ['normal', 3],
    ['color', 3]
  ],
  PANED: [string, number][] = [
    ['position', 3],
    ['normal', 3],
    ['color', 3],
    ['uv', 2],
    ['pane', 4]
  ];
let lastColour = NaN;
const setCol = (c: number) => {
  if (c === lastColour) return;
  C.set(c);
  COL[0] = C.r;
  COL[1] = C.g;
  COL[2] = C.b;
  lastColour = c;
};
const putMat = (at: Put, dy = 0): T.Matrix4 | null => {
  if (at.m) return at.m;
  const y = (at.y ?? 0) + dy;
  if (!at.x && !y && !at.z && !at.rx && !at.ry && !at.rz && !at.s) return null;
  return M.compose(
    P.set(at.x ?? 0, y, at.z ?? 0),
    Q.setFromEuler(E.set(at.rx ?? 0, at.ry ?? 0, at.rz ?? 0, 'YXZ')),
    at.s ? S.set(...at.s) : ONE
  );
};
export interface Put {
  x?: number;
  y?: number;
  z?: number;
  ry?: number;
  rx?: number;
  rz?: number;
  s?: V3;
  m?: T.Matrix4;
  pane?: Pane;
}
/** Collects one landmark and merges it by material alone, so a landmark costs a handful of draws however large it is. */
/** Which lamps light the panels of a model, by the start of its name. */
const LIT: [string, Lamp][] = [
  ['mbs', 'tower'],
  ['shoppes', 'sands'],
  ['artscience', 'art'],
  ['apple', 'apple'],
  ['helix', 'helix'],
  ['flyer', 'flyer'],
  ['supertree', 'trees'],
  ['gardens', 'domes']
];
export class Model {
  private bins = new Map<T.Material, StreamBin>();
  private group: number;
  constructor(
    public root: T.Object3D,
    public name: string
  ) {
    const l = LIT.find((l) => name.startsWith(l[0]));
    this.group = l ? lampNo(l[1]) * 8 : 0;
  }
  private bin(material: MatName | T.Material) {
    const m = typeof material === 'string' ? mat(material) : material;
    let b = this.bins.get(m);
    if (!b) this.bins.set(m, (b = new StreamBin(m.userData.pane ? PANED : PLAIN)));
    return [m, b] as const;
  }
  add(geo: T.BufferGeometry, material: MatName | T.Material, color: number, at: Put = {}) {
    const m = typeof material === 'string' ? mat(material) : material;
    let b = this.bins.get(m);
    const fresh = !b;
    if (!b) b = new StreamBin(m.userData.pane ? PANED : PLAIN);
    setCol(color);
    b.addGeo(geo, putMat(at), COL, m.userData.pane ? (at.pane ?? NOPANE) : undefined, m === panel ? this.group : 0, {
      zeroUv: !!m.userData.pane,
      consume: true
    });
    if (fresh) this.bins.set(m, b);
    return this;
  }
  /** Box with its foot at y. `ry` is a plain rotation about y. */
  box(w: number, h: number, d: number, material: MatName | T.Material, color: number, at: Put = {}) {
    const [m, b] = this.bin(material);
    setCol(color);
    b.addBox(w, h, d, putMat(at, h / 2), COL, m.userData.pane ? (at.pane ?? NOPANE) : undefined, m === panel ? this.group : 0);
    return this;
  }
  /** Box between two points: `w` across, `h` tall, its axis on the line. */
  beam(a: V3, b: V3, w: number, h: number, material: MatName | T.Material, color: number, pane?: Pane) {
    V2.set(b[0] - a[0], b[1] - a[1], b[2] - a[2]);
    const l = V2.length();
    if (l < 1e-4) return this;
    V2.divideScalar(l);
    V0.crossVectors(UP, V2);
    if (V0.lengthSq() < 1e-6) V0.set(1, 0, 0);
    V0.normalize();
    V1.crossVectors(V2, V0);
    M.makeBasis(V0, V1, V2).setPosition((a[0] + b[0]) * 0.5, (a[1] + b[1]) * 0.5, (a[2] + b[2]) * 0.5);
    const [m, bin] = this.bin(material);
    setCol(color);
    bin.addBox(w, h, l, M, COL, m.userData.pane ? (pane ?? NOPANE) : undefined, m === panel ? this.group : 0);
    return this;
  }
  bar(a: V3, b: V3, r: number, material: MatName | T.Material, color: number, seg = 6, r2 = r) {
    V0.set(b[0] - a[0], b[1] - a[1], b[2] - a[2]);
    const l = V0.length();
    if (l < 1e-4) return this;
    M.compose(P.set((a[0] + b[0]) * 0.5, (a[1] + b[1]) * 0.5, (a[2] + b[2]) * 0.5), Q.setFromUnitVectors(UP, V0.normalize()), ONE);
    const [m, bin] = this.bin(material);
    setCol(color);
    bin.addCyl(r2, r, l, seg, true, M, COL, m.userData.pane ? NOPANE : undefined, m === panel ? this.group : 0);
    return this;
  }
  tube(pts: V3[], r: number, material: MatName | T.Material, color: number, seg = 6, steps = pts.length * 2, closed = false) {
    return this.add(
      once(
        new T.TubeGeometry(
          new T.CatmullRomCurve3(
            pts.map((p) => new T.Vector3(...p)),
            closed
          ),
          steps,
          r,
          seg,
          closed
        )
      ),
      material,
      color
    );
  }
  cyl(r0: number, r1: number, h: number, material: MatName | T.Material, color: number, at: Put = {}, seg = 12) {
    const [m, b] = this.bin(material);
    setCol(color);
    b.addCyl(
      r1,
      r0,
      h,
      seg,
      false,
      putMat(at, h / 2),
      COL,
      m.userData.pane ? (at.pane ?? NOPANE) : undefined,
      m === panel ? this.group : 0
    );
    return this;
  }
  prism(poly: Pt[], y0: number, y1: number, material: MatName | T.Material, color: number, pane?: Pane, holes?: Pt[][]) {
    return this.add(once(prism(poly, y0, y1, holes)), material, color, { pane });
  }
  /** Curved sheet from f(u,v), u and v in 0..1. `uv` returns metres for the pane pattern. */
  surf(
    nu: number,
    nv: number,
    f: (u: number, v: number) => V3,
    material: MatName | T.Material,
    color: number | ((u: number, v: number) => number),
    o: {
      uv?: (u: number, v: number) => [number, number];
      pane?: Pane;
      /** Night light that changes over the sheet, in place of the pane's third number. */ glow?: (u: number, v: number) => number;
      flat?: boolean;
      flip?: boolean;
    } = {}
  ) {
    const pos = new Float32Array((nu + 1) * (nv + 1) * 3),
      uv = new Float32Array((nu + 1) * (nv + 1) * 2),
      ix: number[] = [],
      col = typeof color === 'function' ? new Float32Array((nu + 1) * (nv + 1) * 3) : null;
    let k = 0;
    for (let j = 0; j <= nv; j++)
      for (let i = 0; i <= nu; i++) {
        const u = i / nu,
          v = j / nv;
        pos.set(f(u, v), k * 3);
        const q = o.uv ? o.uv(u, v) : [u, v];
        uv[k * 2] = q[0];
        uv[k * 2 + 1] = q[1];
        if (col) {
          C.set((color as any)(u, v));
          col.set([C.r, C.g, C.b], k * 3);
        }
        k++;
      }
    for (let j = 0; j < nv; j++)
      for (let i = 0; i < nu; i++) {
        const a = j * (nu + 1) + i,
          b = a + 1,
          c = a + nu + 1,
          d = c + 1;
        if (o.flip) ix.push(a, c, b, b, c, d);
        else ix.push(a, b, c, b, d, c);
      }
    let g = new T.BufferGeometry();
    g.setAttribute('position', new T.BufferAttribute(pos, 3));
    g.setAttribute('uv', new T.BufferAttribute(uv, 2));
    if (col) g.setAttribute('color', new T.BufferAttribute(col, 3));
    if (o.glow && o.pane) {
      const q = new Float32Array((nu + 1) * (nv + 1) * 4);
      for (let j = 0, i4 = 0; j <= nv; j++)
        for (let i = 0; i <= nu; i++, i4 += 4) {
          q.set(o.pane, i4);
          q[i4 + 2] = o.glow(i / nu, j / nv);
        }
      g.setAttribute('pane', new T.BufferAttribute(q, 4));
    }
    g.setIndex(ix);
    if (o.flat) {
      const u = g.toNonIndexed();
      g.dispose();
      g = u;
    }
    g.computeVertexNormals();
    return this.add(once(g), material, typeof color === 'number' ? color : 0xffffff, { pane: o.pane });
  }
  /** Flat four-sided sheet, uv in metres from corner a along a-b and a-d. */
  quad(a: V3, b: V3, c: V3, d: V3, material: MatName | T.Material, color: number, pane?: Pane, uv0: [number, number] = [0, 0]) {
    const [m, bin] = this.bin(material);
    setCol(color);
    bin.addQuad(a, b, c, d, COL, m.userData.pane ? (pane ?? NOPANE) : undefined, m === panel ? this.group : 0, uv0);
    return this;
  }
  flush(o: { cast?: boolean; noMirror?: boolean } = {}) {
    const out: T.Mesh[] = [];
    for (const [m, b] of this.bins) {
      const g = b.finish();
      g.computeBoundingSphere();
      const k = new T.Mesh(g, m);
      if (m.transparent && !m.polygonOffset) k.renderOrder = 6.5;
      /* over the water, as in Batcher */
      k.name = this.name + ':' + m.name;
      k.castShadow = o.cast ?? (m.name !== 'emissive' && !m.transparent);
      k.receiveShadow = true;
      k.matrixAutoUpdate = false;
      if (o.noMirror && m.name !== 'emissive') k.userData.noMirror = true;
      /* lamps always show in the water */
      this.root.add(k);
      out.push(k);
    }
    this.bins.clear();
    return out;
  }
}
/** Night light on the ground and on whoever stands in it, through the region's shared light map. The lab has none. */
export function lamp(c:EastCtx,x:number,z:number,r:number,col:number,k:number){c.kit.props.pool(x,z,r,col,k/.85)}
/** Where a ray from p along d leaves a polygon. */
export function exit(p:Pt,d:Pt,poly:Pt[]){let best=1e9;for(let i=0,j=poly.length-1;i<poly.length;j=i++){const a=poly[j],b=poly[i],sx=b[0]-a[0],sz=b[1]-a[1],D=d[0]*sz-d[1]*sx;if(Math.abs(D)<1e-9)continue;const t=((a[0]-p[0])*sz-(a[1]-p[1])*sx)/D,u=((a[0]-p[0])*d[1]-(a[1]-p[1])*d[0])/D;if(t>1e-4&&u>=0&&u<=1&&t<best)best=t}return best===1e9?0:best}
/** Even samples along a smooth curve through points. */
export function curve(pts:Pt[],n:number){const c=new T.CatmullRomCurve3(pts.map(p=>new T.Vector3(p[0],0,p[1])),false,'centripetal');const L=c.getLength();return{L,at:Array.from({length:n+1},(_,i)=>{const p=c.getPointAt(i/n),t=c.getTangentAt(i/n);return{x:p.x,z:p.z,tx:t.x,tz:t.z,d:L*i/n}})}}
/** Puts a landmark on the lab stage: same map data, moved so (cx, cz) is the origin. */
export async function labCtx(c:LabCtx,cx:number,cz:number):Promise<EastCtx>{const url=(await import('../../../../data/areas/downtown.json?url')).default,data=await(await fetch(url)).json() as RegionData;c.root.position.set(-cx,0,-cz);c.root.updateMatrixWorld(true);return{root:c.root,env:c.env,data,world:c.world,kit:c.kit,ground:()=>G,rand:c.rand,onUpdate:f=>c.onUpdate((dt,t)=>f(dt,t,new T.Vector3(cx,0,cz)))}}
