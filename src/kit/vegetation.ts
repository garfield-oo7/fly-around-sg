import * as T from 'three';
import type {KitCtx} from './index';import type {Pt,Zone} from '../core/types';
import {uniforms} from '../core/env';import {baseUniforms} from '../core/ground';import {DUSK,LIFT,SOON,SWAP,TINT,uFrame} from './impostor';
import {PolyIndex,area,box,clamp,inPoly,mulberry,segDist} from '../core/geo';
import {LEAF_GLSL,leafAtlas,uBark} from './leaves';import {KINDS,plantGeometry} from './plantgeo';
export type PlantKind='raintree'|'angsana'|'tembusu'|'coconut'|'royalpalm'|'fanpalm'|'casuarina'|'seaalmond'|'mangrove'|'yellowflame'|'frangipani'|'shrub'|'fern'|'bougainvillea'|'heliconia';
export interface PlantOpt{/** Height in metres. Spread follows it. */h?:number;y?:number;solid?:boolean;/** Crown width against height, 1 is natural. */spread?:number;heading?:number;variant?:number;tint?:number}

/* Distance versions. Two classes (trees, low plants) swap near to mid to far at these distances. Inside the band both are drawn
   and a dither splits the pixels between them, so nothing pops. All of it is worked out from distance alone. */
/** Shared with kit/flora: the shader and whoever picks the version must agree, or a tree vanishes in between. */
export const TREE_LOD=[27,80],BAND=.2;
/** Undergrowth nobody placed by hand fades out by here. */ export const UNDER=64,LOW_LOD=[7,20],WILD_LOD=[17,46];
/** Where low plants drawn with the plain material change version. Anything that picks versions itself must use these. */ export const KIT_LOD=[12,34];
const D=[[...TREE_LOD,1e5],[...KIT_LOD,140]];
export const uVeg={value:new T.Vector3()};
const PARS0=/* glsl */`attribute vec4 aC;attribute vec4 aW;uniform float uTime;uniform vec2 uWind;uniform vec3 uVeg;varying vec4 vC;varying vec2 vS;varying vec3 vL;varying vec3 vNL;varying float vBq;`;
const MOVE0=/* glsl */`{mat3 b3=mat3(batchingMatrix);vec3 o=batchingMatrix[3].xyz;vec3 s2=vec3(dot(b3[0],b3[0]),dot(b3[1],b3[1]),dot(b3[2],b3[2]));float sc=sqrt(s2.y);
  float code=floor(aW.w*255.+.5);vM=1.;if(code>7.5){float e=floor(code/8.);code-=8.*e;vM=mod(code,4.)+e;}float cls=step(3.5,code),lod=code-4.*cls;float d=distance(o,uVeg);vec2 th=mix(vec2(/*t0*/),vec2(/*t1*/),cls);
  vec2 k=smoothstep(th*${(1-BAND).toFixed(2)},th,vec2(d));float cull=cls*smoothstep(/*c0*/,/*c1*/,d);
  // The leaves of a tree change over card by card, or half of them would hang there like ghosts all through the band.
  if(cls<.5&&aC.a>.9)k=clamp((k*1.25-aW.z)*4.,0.,1.);vS=lod<.5?vec2(1.,k.x):lod<1.5?vec2(k.x,k.y):vec2(k.y,cull);/*far*/
  vC=vec4(aC.rgb*aC.rgb,aC.a);vec3 w=b3*transformed+o;vL=transformed;vNL=normal;vBq=floor(aW.z*5.+.5);
  float t=uTime,ph=dot(o.xz,vec2(.053,.041)),g=.5+.5*sin(t*.55-ph)*sin(t*.23+ph*1.7);float a=aW.x*.8*sc*(.25+.75*g);
  vec3 f=vec3(uWind.x,-.12,uWind.y)*a*(.7+.2*sin(t*1.35+ph*9.+w.y*.12));/* Leaves flutter only a little: the frame blending has no motion for them, so a wide flutter drags each leaf into a brush stroke. */f+=aW.y*.035*(.35+g)*vec3(sin(t*3.7+aW.z*40.+w.x),.8*sin(t*4.6+aW.z*63.+w.z),cos(t*3.1+aW.z*51.));transformed+=(f*b3)/s2;}`;
/** Scanned bark laid on the wood from three sides in the plant's own space, so no wood needs a map. 1.2 m to a picture. */
const BARK=/* glsl */`uniform sampler2D uBark;varying vec3 vNL;varying float vBq;vec3 bkS(vec2 q,vec2 o){return textureGrad(uBark,o+.004+fract(q)*.492,dFdx(q)*.492,dFdy(q)*.492).rgb;}
vec3 barkAt(vec3 p,vec3 n,float b){n=pow(abs(normalize(n)),vec3(4.));n/=n.x+n.y+n.z;vec2 o=vec2(mod(b,2.),floor(b*.5))*.5;p/=1.2;vec3 c=bkS(p.zy,o)*n.x+bkS(p.xz,o)*n.y+bkS(p.xy,o)*n.z;return c*c*4.;}`;
const HASH=/* glsl */`float vh(vec2 p){return fract(52.9829189*fract(dot(floor(p),vec2(.06711056,.00583715))));}`;
const NOISE=/* glsl */`float bh(vec3 p){p=fract(p*.1031);p+=dot(p,p.zyx+31.32);return fract((p.x+p.y)*p.z);}float bn(vec3 p){vec3 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(mix(bh(i),bh(i+vec3(1,0,0)),f.x),mix(bh(i+vec3(0,1,0)),bh(i+vec3(1,1,0)),f.x),f.y),mix(mix(bh(i+vec3(0,0,1)),bh(i+vec3(1,0,1)),f.x),mix(bh(i+vec3(0,1,1)),bh(i+vec3(1,1,1)),f.x),f.y),f.z);}`;
interface Mats{m:T.MeshStandardMaterial;d:T.MeshDepthMaterial}const mats:Mats[]=[];
/** `wild` is for trees that stream in: they fade into their picture far off, and take their green from the satellite. */
export function material(wild=false){const have=mats[+wild];if(have)return have;const u={uBark,uVeg,uTime:uniforms.uTime,uWind:uniforms.uWind,uSunCol:uniforms.uSunCol,uFrame,...baseUniforms},far=wild?`{float o9=0.;\n#ifdef USE_BATCHING_COLOR\no9=floor(getBatchingColor(getIndirectIndex(gl_DrawID)).a)/15.;\n#endif\no9=smoothstep(${SWAP[0]}.,${SWAP[1]}.,d*(1.+${SOON.toFixed(2)}*o9));if(lod>1.5)vS.y=max(vS.y,o9);vT=sgTint(o.xz,vec3(1.));
#ifdef STANDARD
float rf=vColor.a;vR=vec2(floor(rf)/15.*mix(.0,1.,smoothstep(-9.,5.,uVeg.y-o.y-fract(rf)*64.)),transformed.y*sc-fract(rf)*64.);
#endif
}`:'vT=vec3(1.);vR=vec2(0.);';
  const PARS=PARS0+(wild?TINT:'')+'varying vec3 vT;varying vec2 vR;varying float vM;',MOVE=MOVE0.replace('/*far*/',far).replace('/*t0*/',(wild?WILD_LOD:D[0]).slice(0,2).map(q=>q.toFixed(1)).join()).replace('/*t1*/',(wild?LOW_LOD:D[1]).slice(0,2).map(q=>q.toFixed(1)).join()).replace('/*c0*/',((wild?UNDER:D[1][2])*.75).toFixed(1)).replace('/*c1*/',(wild?UNDER:D[1][2]).toFixed(1));
  const m=new T.MeshStandardMaterial({alphaMap:leafAtlas(),alphaTest:.42,alphaToCoverage:!wild,side:T.DoubleSide,roughness:.8});m.name='plants';m.defines={...m.defines,SG_LEAF:'',SG_BARK:'vC.a<.05'};
  m.onBeforeCompile=s=>{Object.assign(s.uniforms,u);s.vertexShader=s.vertexShader.replace('#include <common>','#include <common>\n'+PARS).replace('#include <begin_vertex>','#include <begin_vertex>\n'+MOVE)
      .replace('#include <fog_vertex>','vFogW=(modelMatrix*batchingMatrix*vec4(transformed,1.)).xyz;');
    s.fragmentShader=s.fragmentShader.replace('#include <common>',`#include <common>\nvarying vec4 vC;varying vec2 vS;varying vec3 vL,vT;varying vec2 vR;varying float vM;float vDeep,vBk=0.,vLt=0.;uniform vec3 uSunCol;uniform float uFrame;${LEAF_GLSL}${HASH}${NOISE}${BARK}`)
      .replace('#include <color_fragment>',`float hh=vh(gl_FragCoord.xy+uFrame*5.588238);if(hh>vS.x||hh<vS.y)discard;vec3 tint=vec3(1.),bkT=vec3(1.);
        #ifdef USE_BATCHING_COLOR
        tint=vColor.rgb*vT;
        #endif
        vDeep=vR.x*smoothstep(1.,-7.,vR.y);float tone=1.;if(vC.a<.05){if(vC.a>.002&&bn(vec3(vL.xz*7.,1.))*.6+bn(vec3(vL.xz*31.,5.))*.4+(bn(vL*83.)-.5)*.42<vC.a*24.)discard;vec3 q=vL+.06*bn(vL*4.);float cr=.62*bn(vec3(q.xz*34.,q.y*4.))+.38*bn(vec3(vL.xz*88.,vL.y*13.)),fk=1.-smoothstep(12.,60.,vViewPosition.z),pale=smoothstep(.12,.34,vC.g);float br=bn(vL*vec3(3.,.9,3.));tone=.74+.36*br+fk*mix(.46,.34,pale)*(smoothstep(.22,.66,cr)-.62)+(vViewPosition.z<14.?.16*(bn(vL*vec3(120.,46.,120.))-.5):0.);vBk=fk*cr;
          // Lichen, rain streaks and damp near the ground, or a pale trunk is a plaster column.
          if(vC.a<.002){float bl=bn(vL*vec3(2.6,1.5,2.6)+7.)*.58+bn(vL*vec3(11.,6.,11.))*.42;tone*=mix(1.,.66,smoothstep(.47,.62,bl))*mix(1.,.82,smoothstep(.55,.35,br));bkT=mix(vec3(1.),vec3(.80,.90,.66),max(smoothstep(.46,.32,bl)*.8,.8*smoothstep(1.6,.0,vL.y+bl)));if(vBq>.5){bkT*=barkAt(vL,vNL,vBq-1.);tone=mix(1.,tone,.45);}}}diffuseColor.rgb=vC.rgb*bkT;`)
      .replace('#include <alphamap_fragment>',`float mm=floor(vM+.5);vec2 tx=vAlphaMapUv*2048.*mm;vec4 mk=leafAt(alphaMap,vAlphaMapUv,mm);vec3 lc=mk.rgb/max(mk.a,.05);float lt=dot(lc,vec3(.3,.6,.1));
        // Far versions have fewer, bigger cards, and each shows more sprays.
        float ml=max(0.,.5*log2(max(dot(dFdx(tx),dFdx(tx)),dot(dFdy(tx),dFdy(tx)))));
        // A leaf card seen along its edge is a streak, so it goes.
        if(vC.a>.95){vec3 fn=cross(dFdx(vViewPosition),dFdy(vViewPosition));mk.a*=smoothstep(.20,.50,abs(dot(fn,vViewPosition))/max(1e-9,length(fn)*length(vViewPosition)));}
        if(vC.a>.05){vLt=lt;tone=vC.a>.95?.16+1.48*lt:.62+.62*lt;/* Leaves over the eye and nearly in the lens hang from a stem outside the picture, bright and holding on to nothing, so they go. */if(vViewPosition.z<(vC.a>.95&&vFogW.y>cameraPosition.y-.1?2.9+.3*hh:.5+hh*1.1))discard;}diffuseColor.a*=min(1.,mk.a*(1.+ml*.13)*(vC.a>.95?1.+.6*smoothstep(10.,60.,vViewPosition.z):1.));diffuseColor.rgb*=tone;if(vC.a>.05){diffuseColor.rgb*=lc/max(lt,.02);float g0=dot(diffuseColor.rgb,vec3(.3,.6,.1));diffuseColor.rgb=mix(vec3(g0),diffuseColor.rgb,.84)*.74*tint;${LIFT('step(.95,vC.a)')}}`)
      .replace('#include <normal_fragment_begin>',`#include <normal_fragment_begin>
        normal=normalize(vNormal);{vec3 px=dFdx(-vViewPosition),py=dFdy(-vViewPosition);float hx=dFdx(vBk),hy=dFdy(vBk);
        // Leaves in a spray face all ways, so some catch the sun and their neighbours do not.
        if(vC.a>.95){vec3 fn=normalize(cross(px,py));normal=normalize(normal+fn*(vLt-.55)*1.7);}
        else if(vBk>0.){vec3 a1=cross(py,normal),a2=cross(normal,px);float de=dot(px,a1);normal=normalize(abs(de)*normal-sign(de)*clamp(vec2(hx,hy)*.035,-.02,.02).x*a1-sign(de)*clamp(hy*.035,-.02,.02)*a2);}}nonPerturbedNormal=normal;`)
      // Leaves wrap the light round and let the sun through from behind, yellower than they reflect it.
      .replace('#include <lights_physical_pars_fragment>',`#include <lights_physical_pars_fragment>
        void RE_Leaf(const in IncidentLight L,const in vec3 P,const in vec3 N,const in vec3 V,const in vec3 cN,const in PhysicalMaterial mt,inout ReflectedLight o){float nl=dot(N,L.direction),wr=saturate((nl+.3*vC.a)/(1.+.3*vC.a));vec3 df=BRDF_Lambert(mt.diffuseContribution);
          float thru=vC.a*(.40*saturate(.5-.5*nl)+1.2*pow(saturate(dot(-V,L.direction)),5.)+.09);vec3 h=normalize(L.direction+V);
          o.directDiffuse+=L.color*df*(wr+thru*vec3(1.18,1.2,.55))*(1.-.85*vDeep);o.directSpecular+=L.color*vC.a*.018*pow(saturate(dot(N,h)),14.)*saturate(nl*2.);}
        #undef RE_Direct\n#define RE_Direct RE_Leaf`)
      .replace('#include <lights_fragment_maps>',DUSK.replace('(1.+.6*sgD)','(1.+.6*sgD*step(.05,vC.a))')).replace('#include <aomap_fragment>','if(vC.a>.05){reflectedLight.indirectSpecular*=.12;}else{reflectedLight.indirectSpecular*=.5;/* Light off the leaves around it, not for soil on the ground. */reflectedLight.indirectDiffuse+=diffuseColor.rgb*uSunCol*vec3(.9,1.,.6)*.10*smoothstep(.1,1.2,vL.y);}reflectedLight.indirectDiffuse*=1.-.7*vDeep;if(vC.a>.05){vec3 up=vFogW-cameraPosition;reflectedLight.indirectDiffuse=reflectedLight.indirectDiffuse*vec3(.95,1.,1.04)+diffuseColor.rgb*uSunCol*vec3(.92,1.06,.66)*(.125+.13*smoothstep(-.05,.6,up.y/length(up)))*min(1.,vC.a*1.7);}reflectedLight.indirectSpecular*=1.-vDeep;')};
  m.customProgramCacheKey=()=>'sg-plants'+wild;
  const d=new T.MeshDepthMaterial();d.onBeforeCompile=s=>{Object.assign(s.uniforms,u);s.vertexShader=s.vertexShader.replace('#include <common>','#include <common>\n'+PARS).replace('#include <begin_vertex>','#include <begin_vertex>\n'+MOVE);s.fragmentShader=s.fragmentShader.replace('#include <common>',`#include <common>\nvarying vec2 vS;${HASH}`).replace('#include <map_fragment>','{float h=vh(gl_FragCoord.xy);if(h>vS.x||h<vS.y)discard;}')};d.customProgramCacheKey=()=>'sg-plants-depth'+wild;
  return mats[+wild]={m,d}}

const owners=new WeakMap<T.Object3D,Vegetation>();
/** The planting that shares a kit with these props. */
export const vegetationOf=(c:KitCtx)=>owners.get(c.root);
interface Plant{k:string;v:number;x:number;y:number;z:number;m:T.Matrix4;c:T.Color}
const M=new T.Matrix4(),Q=new T.Quaternion(),E=new T.Euler(),P=new T.Vector3(),S=new T.Vector3();
/** Trees, palms, shrubs, hedges and grass. Everything but grass lands in one multi-draw, so a view costs a call per pass. */
export class Vegetation{
  private n:Plant[]=[];private live:{n:Plant[];mesh:T.BatchedMesh;ids:Map<string,number>;state:Int16Array}[]=[];private last=new T.Vector3(1e9,0,0);private lawns:Lawn[]=[];private blades?:Blades;private seed=1;
  constructor(private c:KitCtx){owners.set(c.root,this)}
  private put(k:string,x:number,y:number,z:number,h:number,sx:number,sy:number,sz:number,v:number,tint?:number){const r=mulberry((this.seed++)*7349+(x*31|0)+(z*17|0)),c=new T.Color(tint??0xffffff);if(tint===undefined){const q=.88+.24*r(),y=(r()-.5)*.16;c.setRGB(q*(1+y),q,q*(1-y*.6))}
    this.n.push({k,v:v%KINDS[k].n,x,y,z,c,m:new T.Matrix4().compose(P.set(x,y,z),Q.setFromEuler(E.set(0,-h,0)),S.set(sx,sy,sz))})}
  /** Plant one. Trees block the player; low plants only when `solid` is true. */
  add(k:PlantKind,x:number,z:number,o:PlantOpt={}){const K=KINDS[k],r=mulberry(((x*73.1|0)*19349663^(z*41.7|0)*83492791)>>>0),h=o.h??K.H*(.88+.24*r()),s=h/K.H,w=s*(o.spread??1),y=o.y??this.c.ground.height(x,z);this.put(k,x,y-.02,z,o.heading??r()*6.283,w,s,w,o.variant??(r()*(K.street??K.n)|0),o.tint);
    if(o.solid??K.cls===0)this.c.world.addPost(x,z,K.post*w,y-1,y+h)}
  /** Clipped hedge along a line. It stops feet, not the camera. */
  hedge(line:Pt[],h=1,w=.8,color=0x5b7f3a){const t=new T.Color(color),g=.21,q=clamp(t.g/g,.4,1.8),tint=new T.Color(clamp(t.r/.105,.4,3)*.5+q*.5,q,clamp(t.b/.045,.4,3)*.5+q*.5).getHex(T.LinearSRGBColorSpace);const tc=new T.Color().setHex(tint,T.LinearSRGBColorSpace);
    for(let i=1;i<line.length;i++){const a=line[i-1],b=line[i],l=Math.hypot(b[0]-a[0],b[1]-a[1]);if(l<.05)continue;const n=Math.max(1,Math.round(l)),hd=Math.atan2(b[0]-a[0],-(b[1]-a[1]));let y0=1e9,y1=-1e9;for(let j=0;j<n;j++){const u=(j+.5)/n,x=a[0]+(b[0]-a[0])*u,z=a[1]+(b[1]-a[1])*u,y=this.c.ground.height(x,z);y0=Math.min(y0,y);y1=Math.max(y1,y);this.put('hedge',x,y,z,hd,w,h,l/n*1.01,j);this.n[this.n.length-1].c.copy(tc)}
      const dx=(b[0]-a[0])/l*w/2,dz=(b[1]-a[1])/l*w/2,p:Pt[]=[[a[0]-dz-dx,a[1]+dx-dz],[b[0]-dz+dx,b[1]+dx+dz],[b[0]+dz+dx,b[1]-dx+dz],[a[0]+dz-dx,a[1]-dx-dz]];this.c.world.addPoly(p,y0-1,y1+h,false)}}
  /** Fill a shape with one kind, `spacing` metres apart, jittered. Skips water, roads, paths and buildings. */
  scatter(k:PlantKind,poly:Pt[],spacing=3,o:PlantOpt&{keep?:(x:number,z:number)=>boolean}={}){const b=box(poly),r=mulberry((b.x0*13|0)^(b.z0*7|0)^spacing*91),free=this.free();let n=0;for(let z=b.z0+spacing/2,row=0;z<b.z1;z+=spacing*.87,row++)for(let x=b.x0+(row%2?spacing*.5:0);x<b.x1;x+=spacing){const px=x+(r()-.5)*spacing*.7,pz=z+(r()-.5)*spacing*.7,q=.8+.4*r();if(!inPoly(px,pz,poly)||!free(px,pz)||o.keep&&!o.keep(px,pz))continue;this.add(k,px,pz,{...o,h:(o.h??KINDS[k].H)*q});n++}return n}
  /** Real grass blades near the camera inside `poly`. `density` 1 is a mown lawn, 2 is thick. `h` is blade height. */
  grass(poly:Pt[],density=1,h=.07){this.lawns.push({poly,density,h,b:box(poly)})}
  /** Blades on every lawn, park and garden in the map data. */
  grassFromMap(density=1,h=.07){const d=this.c.ground.d;if(!d)return;for(const a of d.areas)if(LAWN.test(a.kind)&&Math.abs(area(a.poly))>8)this.lawns.push({poly:a.poly,holes:a.holes,density,h,b:box(a.poly)})}
  /** True where the map has neither road, path, paving, building nor water. */
  private freeFn?:(x:number,z:number)=>boolean;
  private free(){if(this.freeFn)return this.freeFn;const d=this.c.ground.d;if(!d)return this.freeFn=()=>true;const segs=d.roads.filter(r=>!r.tunnel&&r.cls!=='corridor'&&!((r.layer??0)<0)).flatMap(r=>r.pts.slice(1).map((b,i)=>{const a=r.pts[i],w=(r.width||2.4)/2+.25;return{a,b,w,poly:[[Math.min(a[0],b[0])-w,Math.min(a[1],b[1])-w],[Math.max(a[0],b[0])+w,Math.max(a[1],b[1])+w]] as Pt[]}}));
    const roads=new PolyIndex(segs,24),hard=new PolyIndex(d.areas.filter(a=>HARD.test(a.kind)),32),lawn=new PolyIndex(d.areas.filter(a=>LAWN.test(a.kind)),32),bl=new PolyIndex(d.buildings.filter(b=>b.minH<2),32),sz=new Map<Zone,number>();for(const a of d.areas)sz.set(a,Math.abs(area(a.poly)));
    return this.freeFn=(x,z)=>{if(this.c.ground.shore(x,z)<.8)return false;for(const s of roads.near(x,z))if(segDist(x,z,s.a,s.b)<s.w)return false;if(bl.has(x,z))return false;let hz=1e12;for(const a of hard.near(x,z))if(inPoly(x,z,a.poly))hz=Math.min(hz,sz.get(a)!);if(hz<1e12){for(const a of lawn.near(x,z))if(sz.get(a)!<hz&&inPoly(x,z,a.poly))return true;return false}return true}}
  flush(){const n=this.n;this.n=[];if(n.length){const {m,d}=material();const keys=new Map<string,number>();let nv=0,ni=0;for(const p of n)for(const l of[0,1,2]){const k=p.k+p.v+l;if(keys.has(k))continue;keys.set(k,0);const g=plantGeometry(p.k,p.v,l);nv+=g.attributes.position.count;ni+=g.index!.count}
      const mesh=new T.BatchedMesh(n.length*2,nv,ni,m);mesh.customDepthMaterial=d;mesh.castShadow=mesh.receiveShadow=true;mesh.name='plants';
      for(const p of n)for(const l of[0,1,2]){const k=p.k+p.v+l;if(!keys.get(k))keys.set(k,mesh.addGeometry(plantGeometry(p.k,p.v,l))+1)}
      n.forEach((p,i)=>{for(const j of[0,1]){const id=mesh.addInstance(keys.get(p.k+p.v+2)!-1);mesh.setMatrixAt(id,p.m);mesh.setColorAt(id,p.c);if(j)mesh.setVisibleAt(id,false);if(id!==i*2+j)throw new Error('plant order')}});
      // The instances never move, but their selected meshes do change.
      // Enclose every LOD at the exact transform stored in the batch.
      const bounds=new T.Sphere(),one=new T.Sphere(),at=new T.Matrix4();
      for(let i=0;i<n.length;i++){
        const p=n[i];
        mesh.getMatrixAt(i*2,at);
        for(let l=0;l<3;l++){
          mesh.getBoundingSphereAt(keys.get(p.k+p.v+l)!-1,one);
          bounds.union(one.applyMatrix4(at))
        }
      }
      mesh.boundingSphere=bounds;
      this.c.root.add(mesh);this.live.push({n,mesh,ids:keys,state:new Int16Array(n.length).fill(-1)})}
    if(this.lawns.length&&!this.blades){this.blades=new Blades(this.lawns,this.free(),(x,z)=>this.c.ground.height(x,z));this.c.root.add(this.blades.mesh)}this.last.set(1e9,0,0)}
  update(_dt:number,_t:number,cam:T.Vector3){uVeg.value.copy(cam);this.blades?.update(cam);if(this.last.distanceToSquared(cam)<.16)return;this.last.copy(cam);
    for(const L of this.live){
      let visible=false;
      for(let i=0;i<L.n.length;i++){const p=L.n[i],K=KINDS[p.k],t=D[K.cls],d=Math.hypot(p.x-cam.x,p.y-cam.y,p.z-cam.z);let a=0,b=-1;const pad=.5;
        if(d>t[2]+pad)a=-1;else if(d>t[1]+pad)a=2;else if(d>t[1]*(1-BAND)-pad){a=1;b=2}else if(d>t[0]+pad)a=1;else if(d>t[0]*(1-BAND)-pad){a=0;b=1}
        if(a>=0)visible=true;
        const s=(a+1)*8+b+1;if(L.state[i]===s)continue;L.state[i]=s;const g=(l:number)=>L.ids.get(p.k+p.v+l)!-1;L.mesh.setVisibleAt(i*2,a>=0);if(a>=0)L.mesh.setGeometryIdAt(i*2,g(a));L.mesh.setVisibleAt(i*2+1,b>=0);if(b>=0)L.mesh.setGeometryIdAt(i*2+1,g(b))
      }
      // With every LOD switched off, skip the whole batch in the
      // camera, mirror and shadow passes. Continue updating it above.
      L.mesh.visible=visible
    }
  }
}
const LAWN=/^(grass|park|garden|wood|forest|scrub|grassland|meadow|golf_course|heath|recreation_ground|village_green|nature_reserve)$/,HARD=/^(water|river|canal|basin|pool|lake|reservoir|fountain|parking|plaza|pedestrian|pitch|playground|pier|construction|track|beach|sand|shingle|bare_rock)$/;

export interface Lawn{poly:Pt[];holes?:Pt[][];density:number;h:number;b:{x0:number;z0:number;x1:number;z1:number}}
/** Grass tufts in a disc round the camera. Tufts are fixed to the ground: only which ones exist changes as you walk. */
export class Blades{
  mesh:T.InstancedMesh;private cells=new Map<number,Float32Array>();private at='';private cap=7000;private R=17;private C=4;
  constructor(private lawns:Lawn[],private free:(x:number,z:number)=>boolean,private height:(x:number,z:number)=>number){
    const r=mulberry(5),p:number[]=[],w:number[]=[],ix:number[]=[],n:number[]=[];for(let i=0;i<26;i++){const a=r()*6.283,q=.3*Math.sqrt(r()),x=Math.cos(a)*q,z=Math.sin(a)*q,f=r()*6.283,b=.0026+.0022*r(),h=.4+.7*r(),ln=.02+.085*r(),lx=Math.cos(f+1.57)*ln,lz=Math.sin(f+1.57)*ln,k=p.length/3,dx=Math.cos(f)*b,dz=Math.sin(f)*b,tone=.6+.6*r();
      p.push(x-dx,0,z-dz,x+dx,0,z+dz,x-dx*.8+lx*.3,h*.55,z-dz*.8+lz*.3,x+dx*.8+lx*.3,h*.55,z+dz*.8+lz*.3,x+lx,h,z+lz);for(const v of[0,0,.55,.55,1])w.push(v,tone);for(let j=0;j<5;j++)n.push(0,1,0);ix.push(k,k+1,k+3,k,k+3,k+2,k+2,k+3,k+4)}
    const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(p,3));g.setAttribute('normal',new T.Float32BufferAttribute(n,3));g.setAttribute('aB',new T.Float32BufferAttribute(w,2));g.setIndex(ix);
    const m=new T.MeshStandardMaterial({side:T.DoubleSide,roughness:.85});m.onBeforeCompile=s=>{Object.assign(s.uniforms,{uVeg,uTime:uniforms.uTime,uWind:uniforms.uWind});
      s.vertexShader=s.vertexShader.replace('#include <common>','#include <common>\nattribute vec2 aB;uniform vec3 uVeg;uniform float uTime;uniform vec2 uWind;varying vec3 vB;').replace('#include <begin_vertex>',`#include <begin_vertex>\n{vec3 o=instanceMatrix[3].xyz;float d=distance(o.xz,uVeg.xz),k=1.-smoothstep(${this.R*.45},${this.R-2}.,d);transformed.y*=k;
        float g=sin(uTime*1.7+o.x*.6+o.z*.5)*.5+sin(uTime*4.1+o.x*2.1)*.2;transformed.xz+=transpose(mat2(instanceMatrix[0].xz,instanceMatrix[2].xz))*uWind*(g+.35)*aB.x*aB.x*.012;float v=fract(sin(dot(floor(o.xz*1.7),vec2(12.9898,78.233)))*43758.5);vB=mix(vec3(.048,.082,.020),vec3(.104,.136,.040),aB.y*.5+v*.35)*(.62+.58*aB.x);vB=mix(vB,vec3(.150,.132,.066)*(.6+.5*aB.x),step(.86,fract(aB.y*7.3+v*3.1))*.7);}`);
      s.fragmentShader=s.fragmentShader.replace('#include <common>','#include <common>\nvarying vec3 vB;').replace('#include <color_fragment>','diffuseColor.rgb=vB;').replace('#include <normal_fragment_begin>','#include <normal_fragment_begin>\nnormal=normalize(vNormal);nonPerturbedNormal=normal;').replace('#include <aomap_fragment>','reflectedLight.indirectSpecular*=.2;')};m.customProgramCacheKey=()=>'sg-blades';
    this.mesh=new T.InstancedMesh(g,m,this.cap);this.mesh.count=0;this.mesh.frustumCulled=false;this.mesh.receiveShadow=true;this.mesh.userData.noMirror=true;this.mesh.name='grass';this.mesh.instanceMatrix.setUsage(T.DynamicDrawUsage)}
  /** The ground changed: work the tufts out again. */ clear(){this.cells.clear();this.at=''}
  /** The same for one square of the map. */ clearBox(x:number,z:number,s:number){for(const k of[...this.cells.keys()]){const i=Math.round(k/100003),j=k-i*100003;if(i*this.C>=x-8&&i*this.C<x+s+8&&j*this.C>=z-8&&j*this.C<z+s+8)this.cells.delete(k)}this.at=''}
  private cell(i:number,j:number){const key=i*100003+j;let c=this.cells.get(key);if(c)return c;const C=this.C,x0=i*C,z0=j*C,near=this.lawns.filter(l=>l.b.x0<x0+C&&l.b.x1>x0&&l.b.z0<z0+C&&l.b.z1>z0),o:number[]=[];
    if(near.length){const r=mulberry(key^0x5bd1e995);const n=9;for(let a=0;a<n;a++)for(let b=0;b<n;b++){const x=x0+(a+r())/n*C,z=z0+(b+r())/n*C,rot=r()*6.283,q=.75+.5*r();const lush=.55+.9*Math.abs(Math.sin(x*.31+Math.sin(z*.23)*2)*Math.sin(z*.27+x*.11));const l=near.find(l=>inPoly(x,z,l.poly)&&!l.holes?.some(h=>inPoly(x,z,h)));if(!l||!this.free(x,z)||l.density<1&&r()>l.density)continue;/* Long along kerbs, walls and beds, where the mower does not reach. */const rim=!this.free(x+.7,z)||!this.free(x-.7,z)||!this.free(x,z+.7)||!this.free(x,z-.7),y=this.height(x,z),h=l.h*q*lush*(rim?1.3+1.5*r()*r():1),s=1.25;o.push(Math.cos(rot)*s,0,Math.sin(rot)*s,0,0,h,0,0,-Math.sin(rot)*s,0,Math.cos(rot)*s,0,x,y-.005,z,1);if(l.density>1)o.push(Math.sin(rot)*s,0,-Math.cos(rot)*s,0,0,h*1.1,0,0,Math.cos(rot)*s,0,Math.sin(rot)*s,0,x+.17,y-.005,z+.13,1)}}
    c=new Float32Array(o);if(this.cells.size>900)this.cells.clear();this.cells.set(key,c);return c}
  update(cam:T.Vector3){const C=this.C,i0=Math.floor(cam.x/C),j0=Math.floor(cam.z/C),k=i0+','+j0;if(k===this.at)return;this.at=k;let fresh=0;const q=Math.ceil(this.R/C),a=this.mesh.instanceMatrix.array as Float32Array;let n=0;
    for(let i=-q;i<=q;i++)for(let j=-q;j<=q;j++){if(i*i+j*j>(q+.3)*(q+.3))continue;if(!this.cells.has((i0+i)*100003+j0+j)&&++fresh>7){this.at='';continue}const c=this.cell(i0+i,j0+j);if(n+c.length>a.length)break;a.set(c,n);n+=c.length}
    this.mesh.count=n/16;this.mesh.visible=n>0;this.mesh.instanceMatrix.needsUpdate=true}
}
