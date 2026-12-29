import {beforePixels} from '../core/forge';
import * as T from 'three';import {DEVICE,PHONE,pic} from '../core/level';
/* Shophouse windows modelled and rendered in Blender (scripts/assets/shophouse.py): four designs in three states, one window with the
   wall round it per layer. m: how much is wall paint, shutter and trim, the rest the dark room. s: sky reaching it, then the relief's normal.
   The house keeps its own paint and shutter colour. `?noshop` keeps the painted windows, for side by side checks. */
const X=PHONE?128:256,Y=PHONE?288:576,C=4,N=12;
const blank=new T.DataArrayTexture(new Uint8Array([255,0,0,255]),1,1,1);blank.needsUpdate=true;
export const shopUniforms={uShopM:{value:blank},uShopS:{value:blank},uShopOn:{value:0}};
async function sheet(url:string){const r=await fetch(url);if(!r.ok)throw new Error(`${r.status} for ${r.url}`);const b=await createImageBitmap(await r.blob(),{colorSpaceConversion:'none',premultiplyAlpha:'none'}),c=document.createElement('canvas');c.width=X;c.height=Y;
  await beforePixels();const g=c.getContext('2d',{willReadFrequently:true})!,a=new Uint8Array(X*Y*4*N);for(let i=0;i<N;i++){g.drawImage(b,-(i%C)*X,-Math.floor(i/C)*Y);a.set(g.getImageData(0,0,X,Y).data,i*X*Y*4)}b.close();if(PHONE)c.width=c.height=0;
  const t=new T.DataArrayTexture(a,X,Y,N);t.format=T.RGBAFormat;t.colorSpace=T.NoColorSpace;t.wrapS=t.wrapT=T.ClampToEdgeWrapping;t.minFilter=T.LinearMipmapLinearFilter;t.magFilter=T.LinearFilter;t.generateMipmaps=true;t.anisotropy=8;t.needsUpdate=true;t.onUpdate=()=>{(t.image as any).data=null;t.onUpdate=null as any};return t}
let loading:Promise<void>|null=null;
export function loadShopWindows():Promise<void>{
  if(loading)return loading;
  if(typeof document==='undefined'||typeof location!=='undefined'&&new URLSearchParams(location.search).has('noshop'))return Promise.resolve();
  return loading=Promise.all([sheet(pic('/tex/shophouse-m.webp')),sheet(pic('/tex/shophouse-s.webp'))]).then(([m,s])=>{shopUniforms.uShopM.value=m;shopUniforms.uShopS.value=s;shopUniforms.uShopOn.value=1}).catch(e=>{loading=null;console.warn('shophouse windows did not load',e)})
}
if(!PHONE||!DEVICE)void loadShopWindows();
/** Hands the facade shader its two sheets and returns the GLSL that reads them. */
export function shopHead(sh:{uniforms:Record<string,T.IUniform>}){Object.assign(sh.uniforms,shopUniforms);return SHOP_GLSL}
const SHOP_GLSL=/* glsl */`uniform sampler2DArray uShopM,uShopS;uniform float uShopOn;
  /* One upper-floor window of a shophouse. q: place in the cell, dx and dy its derivatives, k the layer, fl 1 for a mirrored cell.
     Returns paint, shutter and trim shares in m, sky and normal in s. */
  void shopCell(vec2 q,vec2 dx,vec2 dy,float k,float fl,out vec4 m,out vec4 s){vec2 u=vec2(mix(q.x,1.-q.x,fl),1.-q.y),g=vec2(1.-2.*fl,-1.);
    m=textureGrad(uShopM,vec3(u,k),dx*g,dy*g);s=textureGrad(uShopS,vec3(u,k),dx*g,dy*g);s.g=mix(s.g,1.-s.g,fl);}`;
