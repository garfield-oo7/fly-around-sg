import {beforePixels} from './forge';
import * as T from 'three';import {LEVEL,pic} from './level';
/* Scanned surfaces (Poly Haven, CC0) as two texture arrays: detail over the game's own colour, and relief with roughness.
   Eight layers of 1024, 256 on a phone: 0 asphalt (2 m of coarse stone), 1 granite slabs, 2 lawn, 3 sand, 4 deck, 5 concrete, 6 small paving, 7 plaster.
   scripts/assets/surfaces.py builds the two sheets. `uScan` 0 brings back the code-made look, for side by side checks. */
const N=LEVEL.surf;
const blank=(v:number[])=>{const t=new T.DataArrayTexture(new Uint8Array(v),1,1,1);t.needsUpdate=true;return t};
export const surfUniforms={uSC:{value:blank([128,128,128,255])},uSN:{value:blank([128,128,128,255])},uScan:{value:0}};
const blobs=new Map<string,Promise<Blob>>();
const grab=(url:string)=>{const p=blobs.get(url);blobs.delete(url);return p??fetch(url).then(r=>r.blob())};
/** Phones: download the compressed bytes while the line is quiet, before decoding them at `landmark`. */
export function warmSurfaces(){if(new URLSearchParams(location.search).has('noscan'))return;for(const u of[pic('/tex/surf-c.webp'),pic('/tex/surf-n.webp')])if(!blobs.has(u)){const p=fetch(u).then(r=>r.blob());p.catch(()=>{blobs.delete(u)});blobs.set(u,p)}return Promise.allSettled(blobs.values())}
async function sheet(url:string,aniso:number){const b=await createImageBitmap(await grab(url),{colorSpaceConversion:'none',premultiplyAlpha:'none'}),c=document.createElement('canvas');c.width=N;c.height=N;await beforePixels();const g=c.getContext('2d',{willReadFrequently:true})!,a=new Uint8Array(N*N*32),sw=b.width/2,sh=b.height/4;
  for(let i=0;i<8;i++){if(sw===N&&sh===N)g.drawImage(b,-(i%2)*N,-(i>>1)*N);else g.drawImage(b,(i%2)*sw,(i>>1)*sh,sw,sh,0,0,N,N);a.set(g.getImageData(0,0,N,N).data,i*N*N*4)}
  b.close();c.width=c.height=0;const t=new T.DataArrayTexture(a,N,N,8);t.format=T.RGBAFormat;t.colorSpace=T.NoColorSpace;t.wrapS=t.wrapT=T.RepeatWrapping;t.minFilter=T.LinearMipmapLinearFilter;t.magFilter=T.LinearFilter;t.generateMipmaps=true;t.anisotropy=aniso;t.needsUpdate=true;t.onUpdate=()=>{(t.image as any).data=null;t.onUpdate=null as any};return t}
/** Loads the scans. The game looks right without them, so nothing waits on a failure. */
export async function loadSurfaces(aniso=8){if(new URLSearchParams(location.search).has('noscan'))return;try{const[c,n]=await Promise.all([sheet(pic('/tex/surf-c.webp'),aniso),sheet(pic('/tex/surf-n.webp'),aniso)]);surfUniforms.uSC.value=c;surfUniforms.uSN.value=n;surfUniforms.uScan.value=1}catch(e){console.warn('scanned surfaces did not load',e)}}
export const SURF_GLSL=/* glsl */`precision highp sampler2DArray;uniform sampler2DArray uSC,uSN;uniform float uScan;
  // f: rgb multiplies the base colour, a adds to roughness. n: relief along the surface's own two axes.
  void surf1(float l,vec2 p,float m,out vec4 f,out vec3 n){if(uScan<.5){f=vec4(1.,1.,1.,0.);n=vec3(0.);return;}vec3 u=vec3(p/m,l);vec3 c=texture(uSC,u).rgb;vec3 r=texture(uSN,u).rgb;f=vec4(c*c*4.,(r.b-.5)*.8);n=vec3(r.r*2.-1.,-(r.g*2.-1.),0.);}
  // Same, mixed with a turned and shifted second copy where the noise k says so, which hides the repeat.
  void surf2(float l,vec2 p,float m,float k,out vec4 f,out vec3 n){surf1(l,p,m,f,n);if(uScan<.5)return;float w=smoothstep(.38,.62,k);if(w>.01){vec4 f2;vec3 n2;surf1(l,mat2(.8,.6,-.6,.8)*p+3.7,m*1.13,f2,n2);n2.xy=mat2(.8,-.6,.6,.8)*n2.xy;f=mix(f,f2,w);n=mix(n,n2,w);}}`;
