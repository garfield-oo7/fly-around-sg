import * as T from 'three';
import {LEVEL,PHONE,SAMPLES,pic as small} from './level';import {tight} from './tight';import {SunLight} from 'three/addons/lights/SunLight.js';
import {clamp,lerp,smooth} from './geo';
import {Forge} from './forge';import {installSkylight} from './skylight';import {sgDay,sgHour,sunAt,moonAt,noon,weekday,homes,offices,shops,food,traffic} from './day';import {glowUniforms,GLOW_PARS} from './glow';
/** Shared by every custom shader. Same objects everywhere, so one write reaches all of them. */
export const uniforms={...glowUniforms,
  uTime:{value:0},uNight:{value:0},uWet:{value:0},
  uSun:{value:new T.Vector3(.4,.7,.3)},/** Direction of the moon, and how much light it gives: its phase, less what the air near the horizon takes. */uMoon:{value:new T.Vector4(0,-1,0,0)},/** How much of the city is awake, 0 to 1, from day.ts: flats with a light on, office floors, shops, places to eat. */uLife:{value:new T.Vector4(.6,.7,1,1)},uSunCol:{value:new T.Color()},uHaze:{value:new T.Color()},uHazeSun:{value:new T.Color()},
  uZenith:{value:new T.Color()},uHazeD:{value:.00042},uWind:{value:new T.Vector2(1,.4)},uSkA:{value:null as T.Texture|null},uSkB:{value:null as T.Texture|null},/** x from picture A to B, y brightness, z sun disc. */uSkM:{value:new T.Vector4()},uSkT:{value:new T.Vector3(1,1,1)},uPlayer:{value:new T.Vector3()}};
/* The haze is a layer: even up to 500 m, thinning out above. How much of it a line of sight crosses, against the same length at sea level:
   1 for everything seen from below 500 m, about a tenth for the ground seen from 15 km up, so the whole island shows from the air. */
export const AIR_GLSL=`float sgCol(float y){return y<500.?y:500.+430.*(1.-exp((500.-y)/430.));}
float sgAir(float a,float b){if(max(a,b)<500.)return 1.;float d=a-b;return abs(d)<1.?exp(min(0.,(500.-a)/430.)):(sgCol(a)-sgCol(b))/d;}`;
export const HAZE_GLSL=AIR_GLSL+`vec3 sgHaze(vec3 col,vec3 w,vec3 hz,vec3 hs,vec3 sd,float dens){vec3 v=w-cameraPosition;float d=length(v);vec3 r=v/max(d,1e-3);float h=max(w.y,0.);float a=1.-exp(-d*dens*mix(1.,.55,smoothstep(0.,260.,h))*sgAir(cameraPosition.y,h));float s=pow(max(dot(r,sd),0.),6.);return mix(col,mix(hz,hs,s*.7),a);}`;
const got=new Map<string,Promise<void>>(),pics=new Map<string,T.Texture>();
/** Phones decode the skies smaller, and give the decoded picture back once the card has it. */const SIZE=PHONE&&LEVEL.sky>0?{resizeWidth:LEVEL.sky,resizeHeight:LEVEL.sky>>2}:{};
const pic=(f:string)=>{if(!got.has(f))got.set(f,(async()=>{const b=await(await fetch(small(`/tex/sky-${f}.webp`))).blob(),bm=await createImageBitmap(b,{imageOrientation:'flipY',colorSpaceConversion:'none',...SIZE}),t=new T.Texture(bm);if(PHONE)t.onUpdate=()=>{const{width,height}=bm;(t as any).image={width,height};bm.close();t.onUpdate=null};t.flipY=false;t.colorSpace=T.NoColorSpace;t.wrapS=T.RepeatWrapping;t.minFilter=T.LinearMipmapLinearFilter;t.anisotropy=4;t.needsUpdate=true;pics.set(f,t)})());return got.get(f)!};
/** Phones keep only the skies in use. */
const drop=(a:string,b:string)=>{for(const[f,t]of pics)if(f!==a&&f!==b){(t.image as any)?.close?.();t.dispose();pics.delete(f);got.delete(f)}};
/** Whole photographed skies (scripts/assets/skies.py) through the day: hour, picture, brightness against a sunlit wall of about 1.7, tint,
    and the haze each one shows just above its horizon. Between two rows they cross-fade. Night is thin cloud lit from below by the city, nearly black beside the lit towers, as in the dated photos of 23 Nov 2026, 19:26 to 20:39. */
type Row=[number,string,number,V3,V3];type V3=[number,number,number];const W:V3=[1,1,1],WT:V3=[1.15,.925,1.03],NT:V3=[1.10,.99,.92],BL:V3=[.36,.78,1.42],BM:V3=[.56,.87,1.24],DT:V3=[.84,1,1.04],KL:V3=[1.32,1.37,1.42],SU:V3=[1.10,1.19,1.24],ST:V3=[.955,1,1.065],CT:V3=[.95,1.015,.97],CU:V3=[1.38,1.46,1.62],WA:V3=[.71,.885,.83],DU:V3=[.64,.57,.653],DN:V3=[.86,1.02,.98];
// Twilight follows the light measured on the ground as the sun sinks: about 700 lux at 0 degrees, 150 at 2 below, 22 at 4 below and 3 at 6 below, eased the way a camera's exposure eases it.
const SKIES:Row[]=[[0,'kloofendal',.0055,NT,KL],[6.05,'kloofendal',.0055,NT,KL],[6.35,'dusk',.013,BL,DU],[6.52,'dusk',.038,BL,DU],[6.665,'dusk',.10,BM,DU],[6.81,'dusk',.21,DT,DU],[6.955,'dusk',.36,DN,DU],[7.1,'dusk',.50,DN,DU],[7.45,'wasteland',.80,WT,WA],[8.3,'kloofendal',.95,W,KL],[9.6,'cumulus',.95,CT,CU],[12.4,'cumulus',.95,CT,CU],[13,'sunflowers',1.22,ST,SU],[17.3,'sunflowers',1.14,ST,SU],[18,'wasteland',.94,WT,WA],[18.5,'wasteland',.80,WT,WA],[19.03,'dusk',.46,DN,DU],[19.145,'dusk',.34,DN,DU],[19.29,'dusk',.20,DT,DU],[19.435,'dusk',.10,BM,DU],[19.58,'dusk',.038,BL,DU],[19.75,'dusk',.013,BL,DU],[20.05,'kloofendal',.0055,NT,KL],[24,'kloofendal',.0055,NT,KL]];
const skyAt=(h:number)=>{let i=0;while(i<SKIES.length-2&&SKIES[i+1][0]<=h)i++;const a=SKIES[i],b=SKIES[i+1],k=a[1]===b[1]?0:smooth(a[0],b[0],h),q=clamp((h-a[0])/(b[0]-a[0]),0,1);
  const lum=Math.exp(lerp(Math.log(a[2]),Math.log(b[2]),q)),t=a[3].map((v,j)=>lerp(v,b[3][j],q)),z=a[4].map((v,j)=>lerp(v,b[4][j],k)*lum*t[j]);return{a:a[1],b:b[1],k,lum,t,z}};
/** Fetches the pictures `hour` needs. */
export const loadClouds=(hour:number)=>{const{a,b}=skyAt(hour);return Promise.all([pic(a),pic(b)])};
const SKY_VS=`varying vec3 vD;void main(){vD=(modelMatrix*vec4(position,0.)).xyz;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`;
/** The photographed sky in any direction, for reflections: `lod` 0 is sharp, 5 is a soft wash. Needs uTime, uSun and uHaze in scope. */
export const SKYPIC_GLSL=/* glsl */`uniform sampler2D uSkA,uSkB;uniform vec4 uSkM;uniform vec3 uSkT;
vec3 sgSkyPic(vec3 d,float lod){float hy=max(d.y,0.);vec2 u=vec2((atan(d.x,-d.z)-atan(uSun.x,-uSun.z))/6.2831853+uTime*.000004,asin(clamp(hy,0.,1.))/1.5707963);
  vec3 c=pow(mix(textureLod(uSkA,u,lod).rgb,textureLod(uSkB,u,lod).rgb,uSkM.x),vec3(2.4))*4.*uSkM.y*uSkT;c+=uSkM.w*vec3(.0078,.0062,.0051)*exp(-hy*4.);return mix(c,uHaze,max(.55*exp(-hy*22.),exp(-hy*90.)));}`;
const SKY_FS=/* glsl */`varying vec3 vD;uniform sampler2D uSkA,uSkB;uniform vec4 uSkM,uMoon;uniform vec3 uSkT,uSun,uSunCol,uHaze;uniform float uTime,uNight;
  void main(){vec3 d=normalize(vD),d0=d;/* From high up the horizon sinks below eye level. */d.y+=min(.09,sqrt(max(cameraPosition.y-300.,0.)*2./6371000.));d=normalize(d);float hy=max(d.y,0.);vec2 u=vec2(fract((atan(d.x,-d.z)-atan(uSun.x,-uSun.z))/6.2831853+uTime*.000004),asin(clamp(hy,0.,1.))/1.5707963),gx=dFdx(u),gy=dFdy(u);gx.x-=floor(gx.x+.5);gy.x-=floor(gy.x+.5);
    vec3 c=pow(mix(textureGrad(uSkA,u,gx,gy).rgb,textureGrad(uSkB,u,gx,gy).rgb,uSkM.x),vec3(2.4))*4.*uSkM.y*uSkT;/* The city's own glow on a night sky: brightest just above the roofs, half that a third of the way up, as in dated photos of Toa Payoh and Chinatown. */c+=uSkM.w*vec3(.0078,.0062,.0051)*exp(-hy*4.);
    float s=max(dot(d,uSun),0.);c+=uSunCol*uSkM.z*(smoothstep(.99994,.99998,s)*30.+.9*pow(s,900.)+.10*pow(s,40.));
    /* The moon at its true size, half a degree, lit from where the sun really is. A night exposure burns it nearly white. */
    if(uMoon.y>-.02){vec3 q=d0-uMoon.xyz;float a=length(q)/.00452;if(a<1.06){vec3 n=q/.00452-uMoon.xyz*sqrt(max(0.,1.-a*a));float f=smoothstep(-.06,.12,dot(n,uSun));vec2 g=vec2(dot(q,normalize(vec3(-uMoon.z,0.,uMoon.x))),q.y)/.00452;float sea=.5+.5*sin(g.x*3.1+1.7*sin(g.y*2.3+.6))*sin(g.y*2.7+1.1*sin(g.x*2.9));
      c+=vec3(1.,.955,.87)*f*(.72+.28*sea)*(1.-smoothstep(.94,1.06,a))*mix(.28,1.5,uNight)*smoothstep(0.,.35,uMoon.w);}c+=vec3(.80,.86,1.)*uMoon.w*uNight*(.050*exp(-a*.16)+.012*exp(-a*.028));}
    /* Haze thickens to the horizon, and at night it holds the city's glow. */c=mix(c,uHaze,max(.55*exp(-hy*22.),exp(-hy*90.)));gl_FragColor=vec4(c,1.);}`;
/** Where the cloud shadows start: clear of Marina Bay, so the first picture is in the sun. */const CL=[13200,24600];/* chosen by trying every start and keeping one that leaves the bay, the river and Chinatown clear */
export type TodName='morning'|'day'|'golden'|'dusk'|'night';
export const TOD:Record<TodName,number>={morning:8.2,day:13.4,golden:17.45,dusk:19.25,night:21};
/** Sun, sky, haze and the light they throw on everything. `hour` is Singapore time, 0 to 24. */
export class Env{
  hour=sgHour();/** Singapore's date, as whole days since 1970. */ day=sgDay();/** Follows Singapore's clock until another hour is asked for. */ live=true;private beat=0;sun:SunLight;hemi=new T.HemisphereLight(0xffffff,0x6b6656,1);u=uniforms;
  /** 0 by day, 1 at night. */ night=0;exposure=1;/** Longer exposure at night from high up, as photographers use there. */ longer=1.4;private exposed=1;private envI=1;private sunI=1;private hemiI=.2;
  /** No picture of the sky could be had. */ private bare=false;
  private pm:T.PMREMGenerator;private envRT?:T.WebGLRenderTarget;private envScene=new T.Scene();private lastEnv=-99;private stars:T.Points;private skyMat=new T.ShaderMaterial({vertexShader:SKY_VS,fragmentShader:SKY_FS,side:T.BackSide,depthWrite:false,fog:false,toneMapped:false,uniforms});private sky=new T.Mesh(new T.IcosahedronGeometry(1,3),this.skyMat);
  constructor(readonly r:T.WebGLRenderer,readonly scene:T.Scene,start?:{day?:number;hour?:number}){
    installHaze();
    this.sky.scale.setScalar(50000);this.sky.frustumCulled=false;this.sky.renderOrder=-10;scene.add(this.sky);
    const e=new T.Mesh(this.sky.geometry,this.skyMat);e.scale.setScalar(1000);this.envScene.add(e);
    const gnd=new T.Mesh(new T.CircleGeometry(900,24).rotateX(-Math.PI/2),new T.MeshBasicMaterial({color:0x5a5b5a,fog:false}));gnd.position.y=-12;gnd.name='g';this.envScene.add(gnd);
    this.pm=new T.PMREMGenerator(r);
    this.sun=new SunLight(0xffffff,3);this.sun.castShadow=true;const s=(this.sun as any).shadow;s.mapSize.set(LEVEL.shadow,LEVEL.shadow);s.camera.near=1;s.camera.far=420;s.bias=-.0004;s.normalBias=.05;s.radius=1.5;if(!new URLSearchParams(location.search).has('wide'))tight(s);scene.add(this.sun);scene.add(this.hemi);this.forge=new Forge(r,scene,[this.sun,this.hemi],SAMPLES);
    scene.fog=new T.FogExp2(0xffffff,.0004);
    const n=900,p=new Float32Array(n*3);let a=1;const q=()=>(a=(a*16807)%2147483647)/2147483647;for(let i=0;i<n;i++){const u=q()*6.283,v=Math.asin(q()*.95+.05);p[i*3]=Math.cos(u)*Math.cos(v)*3400;p[i*3+1]=Math.sin(v)*3400;p[i*3+2]=Math.sin(u)*Math.cos(v)*3400}
    const g=new T.BufferGeometry();g.setAttribute('position',new T.BufferAttribute(p,3));this.stars=new T.Points(g,new T.PointsMaterial({color:0xcdd8ff,size:1.6,sizeAttenuation:false,transparent:true,opacity:0,fog:false,depthWrite:false}));this.stars.frustumCulled=false;scene.add(this.stars);
    // Until the sky's picture is here there is nothing to mirror. A blank of the same shape, down to the number of its sizes, stands in, so that surfaces get their final shaders at once.
    {const t=new T.WebGLCubeRenderTarget(256,{type:T.HalfFloatType}).texture;for(let l=256;l>=8;l>>=1)(t.mipmaps as any[]).push({width:l,height:l});(t as any).isPMREMTexture=true;scene.environment=t}
    // Fetch only the skies for the opening view, including a shared link.
    if(start?.day!==undefined)this.day=start.day;
    if(start?.hour!==undefined)this.set(start.hour);
    else this.apply(true)}
  /** Builds shaders ahead of the first draw. */ forge!:Forge;/** The shadow map is drawn for every picture, or for every second or third on a slow device. */ every=LEVEL.shadowEvery;/** Starts so that the first picture has its shadows. */private turn=-1;
  /** Look at another hour of today. `now` goes back to the clock. */
  set(hour:number){this.live=false;this.to(hour)}
  now(){this.live=true;this.day=sgDay();this.to(sgHour())}
  private to(hour:number){this.hour=((hour%24)+24)%24;this.apply(Math.abs(this.hour-this.lastEnv)>(Math.abs(this.u.uSun.value.y)<.16?.015:.08))}
  shadows(size:number){const s=(this.sun as any).shadow;if(s.map&&s.mapSize.x===size)return;s.mapSize.set(size,size);s.map?.depthTexture?.dispose();s.map?.dispose();
    // As three's WebGLShadowMap makes it, but only the depth is ever read, so the colour beside it gets one byte a point instead of four: 57 MB less.
    const e=s.getFrameExtents(),w=size*e.x,h=size*e.y,back=this.r.state.buffers.depth.getReversed(),d=new T.DepthTexture(w,h,LEVEL.depth16?T.UnsignedShortType:T.UnsignedIntType);d.name='.shadowMap';d.format=T.DepthFormat;d.compareFunction=back?T.GreaterEqualCompare:T.LessEqualCompare;d.minFilter=d.magFilter=T.LinearFilter;
    s.camera._reversedDepth=back;s.map=new T.WebGLRenderTarget(w,h,{format:T.RedFormat,depthTexture:d});s.camera.updateProjectionMatrix();/* It may be asked for its depth before anything is drawn in it. */this.r.initRenderTarget(s.map)}
  /** The pictures are timed for a day whose noon is at 13:04. On other dates the sun runs up to sixteen minutes early or fifteen late, and they move with it. */
  skyHour(){const h=this.hour+13.07-noon(this.day);return((h%24)+24)%24}
  /** The sky's timetable, for the film to simplify. */ readonly skies=SKIES;/** Vehicles about, 1 at the evening peak. */ traffic=1;
  private refreshSky=()=>this.apply(true);
  apply(refreshEnv=false){
    const s=this.u.uSun.value.set(...sunAt(this.day,this.hour)),el=s.y,day=smooth(-.05,.35,el),low=1-smooth(.03,.5,el),night=1-smooth(-.17,.06,el);this.night=night;
    /* Lamps come on around sunset but only show on the ground once the sky is down to a few times their own light. */this.u.uNight.value=this.u.uNightK.value=1-smooth(-.11,.035,el);
    const mo=moonAt(this.day,this.hour),up=smooth(0,.45,mo.dir[1])*Math.pow(mo.lit,1.6);this.u.uMoon.value.set(...mo.dir,up);
    {const h=this.hour,w=weekday(this.day);this.u.uLife.value.set(homes(h),offices(h)*(w===0?.15:w===6?.3:1),shops(h),food(h));this.traffic=traffic(h)*(w===0||w===6?.85:1)}
    // After dark the moon gives things their shape. Without one, the glow of the city overhead does, more weakly.
    const moon=el<-.005;const L=moon?new T.Vector3(-.45,.75,.35).normalize().lerp(new T.Vector3(...mo.dir),smooth(0,.22,mo.dir[1])*smooth(.1,.5,mo.lit)).normalize():s;this.sun.position.copy(L).multiplyScalar(100);this.sun.updateMatrixWorld();
    const warm=new T.Color(0xffd2a0),noon=new T.Color(0xfff9ef);
    this.sun.color.copy(noon).lerp(warm,low);if(el<.12&&!moon)this.sun.color.lerp(new T.Color(0xff8a4c),1-smooth(0,.12,el));/* In a lit city moonlight only shapes roofs and treetops. It is a little cooler than the lamps. */if(moon)this.sun.color.set(0xb4bfd6);
    this.sun.intensity=moon?(.07+.12*up)*night:7.6*smooth(-.015,.27,el);
    this.hemi.color.set(0xbfd9f2).lerp(new T.Color(0x93a0b8),low).lerp(new T.Color(0x40434c),night);this.hemi.groundColor.set(0x7f8280).lerp(new T.Color(0x3a3342),night);this.hemiI=lerp(.24,.17,day);
    const sk=skyAt(this.skyHour()),u=this.u,A=pics.get(sk.a),B=pics.get(sk.b);u.uSkA.value=A??B??null;u.uSkB.value=B??A??null;u.uSkM.value.set(sk.k,sk.lum,0,night);u.uSkT.value.set(sk.t[0],sk.t[1],sk.t[2]);const hz=this.u.uHaze.value.setRGB(sk.z[0]+night*.0082,sk.z[1]+night*.0064,sk.z[2]+night*.0051);
    /* Before the count below: a sky dropped after it would hide one that arrives. */if(PHONE)drop(sk.a,sk.b);
    {const n=pics.size;void loadClouds(this.skyHour()).then(()=>{if(pics.size!==n)this.apply(true)},e=>{console.warn('sky: '+e.message);if(!this.bare){this.bare=true;this.apply(true)}})}
    this.u.uHazeSun.value.set(0xf3ead8).lerp(new T.Color(0xffa35c),low).lerp(new T.Color(0x1b2136),night);
    this.u.uZenith.value.set(0x4d86c4).lerp(new T.Color(0x3b4a7a),low).lerp(new T.Color(0x070b18),night);
    this.u.uSunCol.value.copy(this.sun.color).multiplyScalar(this.sun.intensity*.33);
    const fg=this.scene.fog as T.FogExp2;fg.color.copy(hz);fg.density=lerp(lerp(.000074,.00013,low),.00015,night);this.exposed=/* Night at 1.0 came out closest to a dated photo of South Bridge Road, 21:42, in a trial of four streets at three exposures. */lerp(lerp(.76,1.02,low),1,night);
    (this.stars.material as T.PointsMaterial).opacity=night*.025;
    const disc=smooth(-.03,.03,el);if(refreshEnv&&(A||B||this.bare)&&!this.forge.deferBaseDraw(this.refreshSky)&&!this.r.getContext().isContextLost()){this.lastEnv=this.hour;const g=this.envScene.getObjectByName('g') as T.Mesh;(g.material as T.MeshBasicMaterial).color.set(0x6f7170).multiplyScalar(lerp(.06,1,day));/* Shade under a low sun is nearly neutral in photos (South Bridge Road, 18:30), where the picture of the sky alone would make it blue. */const w=low*smooth(.03,.12,el),sk0=u.uSkT.value.clone();u.uSkT.value.set(sk0.x*(1+.12*w),sk0.y,sk0.z*(1-.10*w));const rt=this.pm.fromScene(this.envScene,0,1,3000);u.uSkT.value.copy(sk0);this.envRT?.dispose();this.envRT=rt;this.scene.environment=rt.texture;this.envI=/* The night sky is dark, but the lit city round you is not: walls and roads take more than the sky alone would give. */lerp(lerp(.30,.55,low),1.5,night)+night*.0094/sk.lum}this.sunI=this.sun.intensity;u.uSkM.value.z=disc;this.u.uCloud.value.z=.6*smooth(.10,.4,el);
  }
  update(dt:number,cam:T.Camera){/* First, because it sets the lights afresh and what follows dims them. */if(this.live&&(this.beat-=dt)<0){this.beat=2;this.now()}
    /* Seen from the air, a night city is mostly unlit roofs and trees, so a camera exposes longer: lit roads and lamps burn nearly white while the roofs stay dark. */const y=cam.position.y,up=1+this.longer*this.night*smooth(50,300,y)*(1-smooth(800,3200,y));this.exposure=this.exposed*up;/* After dusk lamps make the light, and the sky only fills a little: half the fill and lamps half as strong again put a road at 68 of 255 where a dated photo has 56 to 87. */const el=this.u.uSun.value.y,fill=1-.5*(1-smooth(-.17,-.07,el));this.scene.environmentIntensity=this.envI*fill/up;this.hemi.intensity=this.hemiI*fill;if(el<-.005)this.sun.intensity=this.sunI*fill/up;
    /* Sharp shadows reach 420 m. From 480 m up only tower tops are that close, and the wide height map shades those well enough, so they fade out on the way there. */const q=(this.sun as any).shadow,near=y<480;q.autoUpdate=near&&++this.turn%this.every===0;if(!near)this.turn=-1;q.intensity=1-smooth(420,480,y);this.u.uTime.value+=dt;{const c=this.u.uCloud.value,t=this.u.uTime.value;const o=glowUniforms.uCloudO.value.set(t*4.2+CL[0],t*1.6+CL[1]),s=this.u.uSun.value,k=1500/Math.max(.18,s.y);c.x=o.x+s.x*k;c.y=o.y+s.z*k}this.sky.position.copy(cam.position);this.stars.position.copy(cam.position)}
}
/** Patches every material that uses fog with the shared haze uniforms. Called once per new material through onBeforeRender. */
export const FOG_FRAGMENT=`#ifdef USE_FOG\n{vec3 v=vFogW-cameraPosition;float d=length(v);vec3 r=v/max(d,1e-3);float a=1.-exp(-d*fogDensity*mix(1.,.5,smoothstep(0.,260.,vFogW.y))*sgAir(cameraPosition.y,max(vFogW.y,0.)));vec3 hz=fogColor;
  #if defined(STANDARD) && NUM_SUN_LIGHTS > 0
  float s=pow(max(dot(r,normalize((vec4(sunLights[0].direction,0.)*viewMatrix).xyz)),0.),6.);hz=mix(fogColor,fogColor*.6+sunLights[0].color*.18,s*.55);
  #endif
  #if defined(STANDARD)||defined(LAMBERT)||defined(PHONG)
  if(uNightK>.01){vec3 fn=cross(dFdx(vFogW),dFdy(vFogW));fn*=(dot(fn,v)>0.?-1.:1.)/max(length(fn),1e-9);gl_FragColor.rgb+=diffuseColor.rgb*sgGlow(vFogW,fn)*gl_FragColor.a;}
  #endif
  #if defined(STANDARD)&&!defined(SG_FAR)
  /* From many kilometres up, streets drawn in full come out darker than the satellite picture round them: dark gaps and tree shade that a camera would have averaged with bounced light. */
  if(cameraPosition.y>3500.){float up=smoothstep(3500.,14000.,cameraPosition.y)*(1.-uNightK);float l=dot(gl_FragColor.rgb,vec3(.3,.6,.1));gl_FragColor.rgb=mix(gl_FragColor.rgb,mix(vec3(l),gl_FragColor.rgb,.92)*1.05+fogColor*vec3(.040,.034,.030),up);}
  #endif
  gl_FragColor.rgb=mix(gl_FragColor.rgb,hz,a);}\n#endif`;
// Workers build geometry with the same material definitions but never
// compile a program. Only the first renderer needs the shared shader code.
let installed=false;
function installHaze(){
  if(installed)return;
  installSkylight();
  // Haze replaces three's fog in every material: denser near sea level, warmer towards the sun.
  T.ShaderChunk.fog_pars_vertex=`#ifdef USE_FOG\nvarying vec3 vFogW;\n#endif`;
  T.ShaderChunk.fog_vertex=`#ifdef USE_FOG\n{vec4 fq=vec4(transformed,1.);\n#ifdef USE_INSTANCING\nfq=instanceMatrix*fq;\n#endif\nvFogW=(modelMatrix*fq).xyz;}\n#endif`;
  T.ShaderChunk.fog_pars_fragment=`#ifdef USE_FOG\nuniform vec3 fogColor;uniform float fogDensity;varying vec3 vFogW;\n${GLOW_PARS}\n${AIR_GLSL}\n#endif`;
  T.ShaderChunk.fog_fragment=FOG_FRAGMENT;
  installed=true
}
export {clamp};
