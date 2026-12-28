import * as T from 'three';
/* Night light as a picture from above (src/island/windows.ts): lamps and lit shopfronts add to it, and every material reads it through the
   fog hook. So paving, trunks, benches and people all brighten near a window, at the cost of one texture read.
   The picture has two layers. The first shows 8 km at 4 m a pixel. The second shows the 512 m round the camera at 25 cm: what falls out of each shop
   door and the pool under each lantern. */
export const glowUniforms={uGlow:{value:null as T.Texture|null},/** Corner of the fine layer, 1 / its size, and 1 once drawn. */uGlowN:{value:new T.Vector4(0,0,1/512,0)},uGlowB:{value:new T.Vector4(0,0,0,0)},uNightK:{value:0},/** Share of the street lamps that are lit, 0 to 1. */uLamps:{value:0},/** Share of the traffic with its head lamps on. */uHeads:{value:0},uCloudT:{value:null as T.Texture|null},/** Where the shadows lie: drift in x and z, strength, 1 / size of one repeat. */uCloud:{value:new T.Vector4(0,0,0,1/45000)},/** Drift of the clouds themselves. The shadows lie down-sun of them. */uCloudO:{value:new T.Vector2()}};
/* One sheet of fair-weather clouds, repeating every 45 km. The clouds seen from the air (air.ts) and their shadows on the ground both come from it.
   Red: how much sun a cloud stops, soft at the edge. Green: how high the cloud stands above its flat base, full scale 1,500 m. */
{const N=512,M=45000/N,H=new Float32Array(N*N);let q=90210;const R=()=>(q=(q*16807)%2147483647)/2147483647;
  // Heaps of round lumps. Many small ones, few large, gathered in loose streets, as cumulus is over warm land.
  const g=Array.from({length:81},R),fld=(x:number,z:number)=>{const X=x/5000,Z=z/5000,i=Math.floor(X),j=Math.floor(Z),f=X-i,h=Z-j,A=(a:number,b:number)=>g[(((b%9)+9)%9)*9+((a%9)+9)%9],u=f*f*(3-2*f),v=h*h*(3-2*h);return(A(i,j)*(1-u)+A(i+1,j)*u)*(1-v)+(A(i,j+1)*(1-u)+A(i+1,j+1)*u)*v};
  const lump=(x:number,z:number,r:number,h:number)=>{const c=x/M,d=z/M,w=r/M,k=Math.ceil(w);for(let b=-k;b<=k;b++)for(let a=-k;a<=k;a++){const X=Math.floor(c)+a,Z=Math.floor(d)+b,e=((X+.5-c)**2+(Z+.5-d)**2)/(w*w);if(e<1){const o=((Z%N)+N)%N*N+((X%N)+N)%N;H[o]=Math.max(H[o],h*Math.sqrt(1-e))}}};
  for(let n=0;n<2200;n++){const x=R()*45000,z=R()*45000,c=fld(x,z)*.75+fld(x*3+7000,z*3)*.25;if(R()>Math.max(0,(c-.42)*2.1))continue;const s=110+Math.pow(R(),3.4)*700*Math.min(1,.35+c),h=Math.min(1400,s*(.75+.7*R())+60),a=R()*6.283;
    lump(x,z,s,h);for(let i=0,m=4+(s/70|0);i<m;i++){const t=R()*6.283,d=s*(.45+.75*R()),r=s*(.28+.42*R()),l=1+.6*Math.cos(t-a);lump(x+Math.cos(t)*d*l,z+Math.sin(t)*d*l,r,h*(.3+.75*R())*Math.min(1,r/s+.25))}}
  const d=new Uint8Array(N*N*2);for(let y=0;y<N;y++)for(let x=0;x<N;x++){let m=0;for(let b=-1;b<2;b++)for(let a=-1;a<2;a++)m+=Math.min(1,H[(y+b+N)%N*N+(x+a+N)%N]/170)*(a||b?(a&&b?1:2):4);d[(y*N+x)*2]=m/16*255;d[(y*N+x)*2+1]=Math.min(255,H[y*N+x]/1500*255)}
  const t=new T.DataTexture(d,N,N,T.RGFormat);t.wrapS=t.wrapT=T.RepeatWrapping;t.minFilter=T.LinearMipmapLinearFilter;t.magFilter=T.LinearFilter;t.generateMipmaps=true;t.unpackAlignment=1;t.needsUpdate=true;glowUniforms.uCloudT.value=t}
{const t=new T.DataArrayTexture(new Uint8Array(8),1,1,2);t.needsUpdate=true;glowUniforms.uGlow.value=t}
// Every material reads the glow, so every material gets the uniforms, whatever its own shader patch does.
const plain=(sh:any)=>{Object.assign(sh.uniforms,glowUniforms)};
Object.defineProperty(T.Material.prototype,'onBeforeCompile',{configurable:true,get(){return this._sgPatch??plain},set(f:any){const g=function(this:any,sh:any,r:any){plain(sh);f.call(this,sh,r)};g.toString=()=>f.toString();this._sgPatch=g}});
export const GLOW_PARS=`uniform highp sampler2DArray uGlow;uniform sampler2D uSky,uSunT,uCloudT;uniform vec4 uGlowB,uGlowN,uSkyB,uCloud;uniform vec2 uWinC;uniform float uNightK;
// Light from doors and lanterns, h metres above the ground. It comes from the side: a wall gets it only if it is brighter in front of it than behind it.
vec3 sgNear(vec3 w,vec3 n,float h){vec2 p=(w.xz-uGlowN.xy)*uGlowN.z;/* The picture reaches 256 m from its middle, which follows the camera in steps of 24 m. So the light fades round the camera itself and is gone by 226 m, inside the picture at every step. The second fade only counts when a redraw is late: the picture repeats beyond its edge. */float e=(1.-smoothstep(178.,226.,length(w.xz-cameraPosition.xz)))*(1.-smoothstep(.492,.498,max(abs(p.x-.5),abs(p.y-.5))))*uGlowN.w*(1.-smoothstep(2.,4.8,h));if(e<=0.)return vec3(0.);
  if(abs(n.y)>.6){/* Inside a shop there are some 500 lux, a metre outside its door 100, at the kerb 40, and under a street lamp 10. */vec3 g=textureLod(uGlow,vec3(p,1.),0.).rgb;return g*8./(1.+.9*max(g.r,g.b))*e*(n.y>0.?1.:.22);}
  vec2 d=normalize(n.xz)*.7*uGlowN.z;vec3 a=textureLod(uGlow,vec3(p+d,1.),0.).rgb,b=textureLod(uGlow,vec3(p-d,1.),0.).rgb;float s=dot(a,vec3(.33)),t=dot(b,vec3(.33));a=max(a,b);return a*4.4/(1.+.9*max(a.r,a.b))*e*clamp(.20+1.5*(s-t)/(s+t+.001),.04,1.);}
// n is the way the surface faces. A lamp overhead lights the road fully, a wall about half and only up to its own height, a soffit by bounce.
vec3 sgGlow(vec3 w,vec3 n){vec2 q=abs(w.xz-uWinC);float in1=1.-smoothstep(3300.,3850.,max(q.x,q.y));vec4 gu=texture(uGlow,vec3((w.xz+n.xz*3.-uGlowB.xy)*uGlowB.zw,0.));vec3 g=min(gu.rgb,vec3(1.));vec4 sk=texture2D(uSky,(w.xz-uSkyB.xy)*uSkyB.zw);float gy=sk.b*191.25*in1,h=max(w.y-gy,0.);g=mix(vec3(.30,.27,.23),g,in1);
  /* Under a road bridge the picture shows its deck: what lies well below gets half of that light, from the open sides. */
  g*=1.-.5*smoothstep(3.,5.,gy-w.y);
  /* Garden spotlights in the ground shine up into trees: the foot is brightest, the underside of each leaf and bough catches it, the top stays dark. */
  vec3 up=vec3(1.,.93,.74)*clamp(gu.a,0.,1.)*in1*uNightK*exp(-h*.085);
  #ifdef SG_LEAF
  #ifdef SG_BARK
  if(SG_BARK)up*=exp(-h*.22)*max(.15,1.15+.95*n.x);/* the trunk itself: brightest at the foot, on the lamp's side, gone below the crown */else
  #endif
  up*=2.4-1.3*n.y;
  /* The heads throw everything down. Shrubs and low boughs under a lamp are lit much as the road is, a crown at lamp height a third as much, and above
     that there is only what comes back up from the road, on the undersides. In night photos of Orchard Road and Eu Tong Sen Street a lit crown gives a tenth of the light of the road below. */
  /* Within a few metres of a lamp's head the leaves are bright: half the light of the road, a third as much 8 m off, and hardly any further on (Orchard Road,
     2009 and 2010; Eu Tong Sen Street, 2008). The fourth channel holds how near a head is, below zero. From high up the lit leaves hide under the crown. */
  float mg=max(g.r,g.g),hd=clamp(-gu.a,0.,1.)*in1*(1.-smoothstep(9.,13.5,h))*(.35+.65*smoothstep(1.5,6.,h))*mix(.30,1.30,abs(n.y))*mix(1.,.20,smoothstep(.15,.65,normalize(cameraPosition-w).y));return (2.1*hd*g/max(mg,.05)+1.5*g*(.30+.70*smoothstep(.10,.55,mg))*(mix(.85,.40,smoothstep(1.,6.,h))*(1.-.90*smoothstep(7.,13.,h))*(.72+.28*n.y)+.24*exp(-h*.09)*(.45-.55*n.y))+vec3(.030,.028,.030)*exp(-h*.03))*uNightK+up;
  #endif
  #ifdef SG_SELF
  if(n.y>.5)return vec3(.030,.028,.030)*exp(-h*.03)*uNightK;/* The lamps of a canopy hang below its own roof. */
  #endif
  // The picture adds lights as a screen does, so it never clips. Undo that, and a lane full of lamps still shows the pools under each.
  float m=max(g.r,max(g.g,g.b)),x=-log(1.-min(m,.985));g*=1.5*x*x/((x+.15)*(1.+.6*x)*max(m,.001));
  #ifdef SG_SOFFIT
  return (g*(n.y<-.5?.95:.80)+vec3(.030,.028,.030))*uNightK;
  #endif
  // Where crowns meet over the pavement they stand between it and the lamps: half the light is gone, in patches a hand to a metre wide.
  g*=1.-smoothstep(.12,.55,sk.a)*in1*max(n.y,0.)*exp(-h*.5)*(.18+.42*smoothstep(.1,.6,texture2D(uCloudT,w.xz*.0137).r+.6*texture2D(uCloudT,w.zx*.0411).r));
  return (g*1.5*mix(mix(.38,.56,max(n.y,0.)),.30,max(-n.y,0.))*exp(-h*h*mix(.052,.028,abs(n.y)))+sgNear(w,n,h)*uNightK+vec3(.030,.028,.030)*exp(-h*.03))*uNightK+up*exp(-h*.17)*(1.35+.75*n.x)*(1.-max(n.y,0.));/* trunks and walls: bright at the foot, on the lamp's side, gone at the crown */}
float sgSky(vec3 w,vec3 n){vec4 s=texture2D(uSky,(w.xz+n.xz*5.-uSkyB.xy)*uSkyB.zw);float y=max(w.y-s.b*191.25,0.);vec2 q=abs(w.xz-uWinC);return mix(mix(s.r,1.,smoothstep(0.,1.,y/(s.g*255.+1.)))*(1.-.35*smoothstep(3.,5.,s.b*191.25-w.y)),1.,smoothstep(3300.,3850.,max(q.x,q.y)));}
float sgCloud(vec2 p){return 1.-uCloud.z*texture2D(uCloudT,(p+uCloud.xy)*uCloud.w).r;}
float sgSun(vec3 w,vec3 n,float k){if(k<=0.)return 1.;vec2 q=abs(w.xz-uWinC);k*=1.-smoothstep(3300.,3850.,max(q.x,q.y));/* Heights are 4 m apart, so one reading leaves a staircase along a slanting edge. Nine, 3 m apart, make a soft straight one. */
  vec2 c=w.xz+n.xz*5.-uSkyB.xy;float s=0.;for(int i=-1;i<2;i++)for(int j=-1;j<2;j++){float t=texture2D(uSunT,(c+vec2(float(i),float(j))*3.)*uSkyB.zw).r;s+=smoothstep(t-2.,t+1.5,w.y)*float((2-abs(i))*(2-abs(j)));}return mix(1.,s/16.,k);}`;
/** Street lamps are switched by a timer set to sunrise and sunset, circuit by circuit: LTA, 2019, 'pre-programmed seasonal sunrise and sunset
    timings'. The first come on about twelve minutes before the sun is down, the last three before. `y` is the sun's height as the sine of its angle. */
export const lampShare=(y:number)=>{const t=Math.min(1,Math.max(0,(.040-y)/.036));return t};
/** Drivers put their lamps on by eye as the light goes, from about half an hour before sunset. The law wants them on from 7 pm to 7 am, which is
    sunset to sunrise here (Road Traffic (Motor Vehicles, Lighting) Rules, rule 5; 'hours of darkness'). `y` as above. */
export const headShare=(y:number)=>Math.pow(Math.min(1,Math.max(0,(.11-y)/.11)),1.6);
/** One number per circuit, a stretch of road some 170 m long: lit while it is below uLamps. */
export const CIRCUIT_GLSL=`float sgCircuit(vec2 p){vec2 c=floor(p/170.);vec3 q=fract(vec3(c.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z)*.98+.01;}`;
/** What builders use to add a lamp's light. `k` 1 is a bright street lamp straight above. A radius below 0 is a spotlight in the ground that shines up. */
export interface Glow{add(x:number,z:number,r:number,color?:number|T.Color,k?:number):void;
  /** A crisp pool under a small lamp h metres up, seen only near by. It goes by number `no` on a curve: 0 shops, 1 food, 2 street lamps. */ spot?(x:number,z:number,r:number,color:number,k:number,h:number,no:number,curve:number):void}
/** Collects lights as numbers: x, z, r, colour, k. A shop's light has 10 added to its k: it goes off when the shop shuts. A court has 20: players leave late in the evening. */
/** Main roads are lit evenly: the darkest spot on a lane is about half as bright as the brightest (CIE 115 asks for 0.4 of the average overall and 0.6 along
    a lane). So the pool of a lamp on a main road (radius 31 or 27) is long and lies along the road, and reaches as far as the next post stands. Its radius
    carries both in its fraction: heading in 64 steps, then the distance to the next post, 24 to 64 m, in 32. */
export const longPool=(r:number,h:number,gap:number)=>{const H=Math.round(((h%Math.PI)+Math.PI)%Math.PI/Math.PI*64)%64;return r+Math.max(1,H*32+Math.round((Math.min(64,Math.max(24,gap))-24)/40*31))/2048};
export class GlowList implements Glow{list:number[]=[];spots:number[]=[];spot(x:number,z:number,r:number,color:number,k:number,h:number,no:number,curve:number){C.set(color);this.spots.push(x,z,0,0,r,h,0,k,C.r,C.g,C.b,no,curve,0)}add(x:number,z:number,r:number,color:number|T.Color=0xffd29c,k=1){C.set(color as any);this.list.push(x,z,r,C.r,C.g,C.b,k)}}
const C=new T.Color();
