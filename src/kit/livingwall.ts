import * as T from 'three';import {calm} from '../core/calm';import {at} from '../core/at';
/* A wall of scanned plants (scripts/assets/livingwall.py). uv counts repeats, one repeat is about 3 m of real wall. `pane.x` is how far out a
   plant must reach to be drawn: stack sheets a hand apart with a rising cut and ferns stand off the wall with a ragged edge. */
const px=(r:number,g:number,b:number)=>{const t=new T.DataTexture(new Uint8Array([r,g,b,255]),1,1);t.needsUpdate=true;return{value:t as T.Texture}},C=px(56,66,30),N=px(128,128,60);let asked=false;
const load=()=>{if(asked)return;asked=true;for(const[f,u,s]of[['c',C,T.SRGBColorSpace],['n',N,T.NoColorSpace]] as const)void calm.then(()=>new T.TextureLoader().loadAsync(at(`/tex/wall-${f}.webp`))).then(t=>{t.wrapS=t.wrapT=T.RepeatWrapping;t.colorSpace=s;t.anisotropy=8;u.value=t})};
let m:T.MeshStandardMaterial|undefined;
export function livingWall(){if(m)return m;load();m=new T.MeshStandardMaterial({vertexColors:true,roughness:.62,side:T.DoubleSide});m.name='livingwall';m.userData.pane=true;
  m.onBeforeCompile=sh=>{sh.uniforms.tWC=C;sh.uniforms.tWN=N;
    sh.vertexShader=sh.vertexShader.replace('#include <common>','#include <common>\nattribute vec4 pane;varying vec2 vQ;varying float vCut;').replace('#include <begin_vertex>','#include <begin_vertex>\nvQ=uv;vCut=pane.x;');
    sh.fragmentShader=sh.fragmentShader.replace('#include <common>','#include <common>\nuniform sampler2D tWC,tWN;varying vec2 vQ;varying float vCut;vec3 wN;').replace('#include <color_fragment>',`#include <color_fragment>
      wN=texture2D(tWN,vQ).rgb;if(vCut>0.&&wN.b<vCut)discard;{vec3 w=texture2D(tWC,vQ).rgb;/* Lower plants sit in the shade of those above. */diffuseColor.rgb*=w*vec3(1.35,1.75,1.5)*mix(.55,1.15,smoothstep(.15,.85,wN.b));}`)
      .replace('#include <normal_fragment_maps>',`#include <normal_fragment_maps>
      {vec2 q=wN.xy*2.-1.;vec3 dx=dFdx(vViewPosition),dy=dFdy(vViewPosition);vec2 ux=dFdx(vQ),uy=dFdy(vQ);float dt=ux.x*uy.y-uy.x*ux.y;vec3 tu=normalize(-(dx*uy.y-dy*ux.y)*sign(dt)+1e-6),tv=normalize(-(dy*ux.x-dx*uy.x)*sign(dt)+1e-6);normal=normalize(normal*sqrt(max(1.-dot(q,q),.08))+tu*q.x*.9+tv*q.y*.9);}`)};
  m.customProgramCacheKey=()=>'sg-livingwall';return m}
