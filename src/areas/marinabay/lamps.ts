import * as T from 'three';
import type {Env} from '../../core/env';import {uniforms} from '../../core/env';import {weekday} from '../../core/day';
/* When the lit things round the bay and the river come on and go dark. Shaders read it from two uniforms.
   What dated photos on Wikimedia Commons show. Coming on: 9 minutes after sunset the Merlion, the hotel's roof and the mall's roofs are still
   dark while signs and shops are lit ("Merlion Park senja hari 1", 17 Aug 2023, 19:21, and "Marina Bay Sands from the Esplanade Bridge",
   24 Apr 2019, 19:14). 36 minutes after sunset the ArtScience Museum is fully lit ("Singapore (2026) - 246", 23 Nov 2026, 19:26). Still on:
   Flyer, museum, Millenia Tower and Esplanade at 22:27 ("Wikimania Singapore 2023 50", 23 Aug 2023), the museum before dawn at 06:41
   ("City Morning Blue Hour", 12 Jul 2014).
   Rules: owners round Marina Bay and in the Civic District must light their buildings from 19:00 to 23:00 at least on Fridays to Sundays and
   holidays (URA circular DC23-06, 4 Sep 2023, parameter 9). The Flyer closes at 22:00, the glasshouses at 21:00, the Supertree Grove at 02:00.
   Before dawn, 06:33 on 23 Nov 2026 ("Singapore (2026) - 100"): Anderson Bridge burns magenta, the arches under Esplanade Bridge, the Jubilee
   Bridge's deck line and the lamps along the walks are lit; the Fullerton, the Merlion, One Fullerton and the Esplanade's shells are dark.
   Nothing found shows any of them between 23:00 and 06:30, so an hour marked "assumed" is a guess that keeps to those rules. */
const DAWN=99,OFF={/* lamps people walk by */walk:DAWN,/* roofs and SkyPark: with the other crowns of the city, assumed */sands:25,tower:25,/* still lit at 06:41 */art:DAWN,/* the shop shuts at 22:00; the staff's hour after it, assumed */apple:23,/* assumed */helix:24.5,/* assumed: two hours after closing */flyer:24,/* closing time */trees:26,
  /* the staff's hour after closing, assumed */domes:22,/* assumed */theatre:24.2,/* assumed */fullerton:24.3,/* assumed */merlion:25,/* lit at 06:33 */bridges:DAWN,/* bars shut from 01:00 to 03:00, assumed */river:26,/* assumed */civic:23.4} as const;
export type Lamp=keyof typeof OFF;
const KEYS=Object.keys(OFF) as Lamp[];
/** Number of a group of lamps, as geometry carries it. */
export const lampNo=(k:Lamp)=>KEYS.indexOf(k);
/* Guests' rooms with a light on, against the fullest hour. 20:39 on 23 Nov 2026 and 21:04 on 4 Sep 2025 show about half of the windows lit, 19:14 on
   24 Apr 2019 about a tenth. The rest follows hotel habit and is an estimate. */
const ROOMS:[number,number][]=[[0,.62],[1,.36],[2,.18],[3.5,.10],[5,.12],[6.3,.36],[7.5,.34],[9.5,.12],[16,.10],[18.6,.16],[19.3,.34],[20.3,.92],[21,1],[22.4,.98],[23.2,.82]];
const at=(p:[number,number][],h:number)=>{let i=0;while(i<p.length-1&&p[i+1][0]<=h)i++;const a=p[i],b=p[i+1]??[p[0][0]+24,p[0][1]];return a[1]+(b[1]-a[1])*Math.max(0,(h-a[0])/(b[0]-a[0]))},c1=(v:number)=>Math.min(1,Math.max(0,v));
/** uLamp: share of each group's lamps that burn. uBay: hotel rooms, the show's blue wash on the roofs, 0, 0. */
export const lampU={uLamp:{value:new Array(KEYS.length).fill(0) as number[]},uBay:{value:[1,0,0,0] as number[]}};
Object.assign(uniforms,lampU);
/** Each lamp has its own number, so a group comes on and goes dark lamp by lamp. */
export const LAMP_GLSL=`uniform float uLamp[${KEYS.length}];uniform float uBay[4];
float lampOn(float g,vec3 p){float q=fract(sin(dot(floor(p.xz*.13),vec2(12.9898,78.233)))*43758.5453);return smoothstep(q*.92,q*.92+.08,uLamp[int(g+.5)]);}`;
/* The Supertrees take one colour after another, all of them much alike at any moment: white, magenta, blue, green ("Singapore (2026) - 068" to
   "- 080", 22 Nov 2026, 20:30 to 20:59). The light comes from lamps at the neck, so the funnel is bright and the crimson rods fade outwards. */
export const TREE_GLSL=`vec3 treeHue(vec3 p,float t){float k=fract(t*.012+p.x*.0006+p.z*.0005)*4.;vec3 a=vec3(1.,.86,.80),b=vec3(1.,.15,.62),d=vec3(.05,.07,1.),e=vec3(.13,1.,.62);return k<1.?mix(a,b,smoothstep(.3,.7,k)):k<2.?mix(b,d,smoothstep(.3,.7,k-1.)):k<3.?mix(d,e,smoothstep(.3,.7,k-2.)):mix(e,a,smoothstep(.3,.7,k-3.));}`;
const bulbs=new Map<Lamp,T.Material>();
/** Bare lamps and light lines that burn to a landmark's own hours. The plain `emissive` material burns all night. */
export function bulb(k:Lamp){let m=bulbs.get(k);if(m)return m;const n=lampNo(k),s=new T.MeshStandardMaterial({vertexColors:true,roughness:.5,metalness:0});s.name='emissive';bulbs.set(k,m=s);
  s.onBeforeCompile=sh=>{Object.assign(sh.uniforms,uniforms,{uBulb:{value:n}});sh.fragmentShader=sh.fragmentShader.replace('#include <common>','#include <common>\nuniform float uBulb;\n'+LAMP_GLSL).replace('#include <emissivemap_fragment>','totalEmissiveRadiance+=vColor.rgb*mix(.35,5.5,lampOn(uBulb,vFogW));')};s.customProgramCacheKey=()=>'sg-bulb';return m}
export const bulbsAll=()=>KEYS.map(k=>bulb(k) as T.MeshStandardMaterial);
/** Small lamps that show from across the water: a dot never thinner than two pixels, as a camera draws it. A size over 1.4 is a strong lamp, up to
    2.6 times as bright as the rest. `g` is a group of lamps, or 99 for the
    lights of places to eat, which go out one by one as they shut. One draw call for all of them. */
/** A spotlight in the ground at the foot of a tree, shining up: its boughs and trunk are lit from below. `r` is how far round it the leaves catch it; a
    surface reads the light map 3 m out in front of itself, so the pool is drawn that much wider or the trunk itself would stay dark. */
export const spot=(o:{kit:unknown},x:number,z:number,r=3.4,k=.9)=>(o.kit as any).veg.c?.glow?.add(x,z,-r-2.8,0xffffff,k);
export class Dots{private p:number[]=[];private c:number[]=[];private s:number[]=[];
  add(x:number,y:number,z:number,col:number,size:number,g:Lamp|99='walk'){C.set(col);this.p.push(x,y,z);this.c.push(C.r,C.g,C.b);this.s.push(size,g===99?99:lampNo(g))}
  bake(fog:()=>number){const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(this.p,3));g.setAttribute('col',new T.Float32BufferAttribute(this.c,3));g.setAttribute('s',new T.Float32BufferAttribute(this.s,2));
    const m=new T.ShaderMaterial({transparent:true,depthWrite:false,blending:T.AdditiveBlending,uniforms:{...uniforms,dens:{value:.0001},px:{value:800},mir:{value:1}},vertexShader:`attribute vec3 col;attribute vec2 s;uniform float uNight,dens,px,mir;uniform vec4 uLife;varying vec3 c;varying float w,st;${LAMP_GLSL}
      void main(){vec4 v=viewMatrix*vec4(position,1.);float d=length(v.xyz),q=fract(sin(dot(position.xz,vec2(12.9898,78.233)))*43758.5453);gl_Position=projectionMatrix*v;float on=s.y>90.?uNight*step(q,uLife.w*1.05):lampOn(s.y,position);
        float real=abs(s.x)*px/d,size=clamp(real,2.,9.);/* a field of points (size below 0) fades as light does, or it would melt into one white patch far off */float k=on*(s.x<0.?min(1.,real*real*.75):min(1.+1.6*smoothstep(1.4,3.,s.x),pow(real/2.,1.4)+.05))*(.6+.8*fract(q*7.))*exp(-d*dens*.8)*(s.y>90.?smoothstep(35.,95.,d)/* no lamp of theirs stands there to be seen */:smoothstep(6.,26.,d));c=col*k*5.;w=smoothstep(2.5,5.,size);gl_PointSize=size*mix(1.5,2.6,w);st=0.;if(mir>1.&&s.x>1.4){/* The waves look the mirror's picture up at a few heights and would step over a single point, so there a strong lamp stands as a thin upright line, and the water breaks it into a streak. */st=min(px*.15,240.)*.5;gl_PointSize=st*2.;c*=.7;}if(k<.004)gl_Position=vec4(2.,2.,2.,1.);}`,
      fragmentShader:`varying vec3 c;varying float w,st;void main(){vec2 q=gl_PointCoord*2.-1.;if(st>0.){float a=abs(q.x)*st;if(a>4.)discard;gl_FragColor=vec4(c*exp(-a*a*.35-abs(q.y)*2.4),1.);return;}float r=dot(q,q);if(r>1.)discard;gl_FragColor=vec4(c*mix(exp(-r*2.6),exp(-r*13.)+.010*(1.-r),w),1.);}`});
    const o=new T.Points(g,m);o.name='bay-dots';o.renderOrder=7;o.matrixAutoUpdate=false;g.computeBoundingSphere();o.onBeforeRender=(r,_s,cam)=>{const t=r.getRenderTarget();m.uniforms.px.value=cam.projectionMatrix.elements[5]*(t?t.height:r.domElement.height)/2;m.uniforms.dens.value=fog();/* the water's picture is coarser than the eye's, so there a strong lamp is drawn another way */m.uniforms.mir.value=cam.matrixWorld.elements[13]<0?2.6:1};return o}}
const C=new T.Color();
let last=-1;
/** Called once a frame by the island, wherever the viewer is: the bay's lights show from kilometres away. */
export function tickLamps(env:Env,dt:number){const U=lampU.uBay.value,H=env.hour,w=weekday(env.day),show=H%1<.25&&(H>=20&&H<22||H>=22&&H<23&&(w===5||w===6))?1:0;U[1]+=(show-U[1])*Math.min(1,dt*2.5);const s=(uniforms.uSun.value as {y:number}).y,h=env.hour,key=h+s*7;if(key===last)return;last=key;
  // The light sensors trip some fifteen minutes after sunset, with the sun three to four degrees down, and as long before sunrise. The river bridges, the
  // Fullerton and the walks come on sooner: all of them burn five minutes after sunset ("Singapore (2026) - 729", 27 Nov 2026, 18:59).
  const dark=c1((-.047-s)/.025),soon=c1((-.006-s)/.020),t=h<12?h+24:h;KEYS.forEach((k,i)=>{lampU.uLamp.value[i]=Math.min(k==='bridges'||k==='fullerton'||k==='walk'?soon:dark,OFF[k]===DAWN?1:c1((OFF[k]-t)/.14+1))});lampU.uBay.value[0]=at(ROOMS,h)}
