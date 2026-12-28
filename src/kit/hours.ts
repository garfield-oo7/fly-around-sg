import {uniforms} from '../core/env';
/* Opening hours. Every shop has one fixed number from 0 to 1, made from its building's seed and its place along the wall. It trades while the
   curve of its kind in day.ts (`shops` or `food`) stands above that number, so shops open and shut one by one, low numbers first in the morning
   and last at night. Glass, shutter, signboard, lamp and the goods outside all read the same number. */
export const shopNo=(seed:number,i:number)=>{const v=seed+i*.137;return v-Math.floor(v)};
/** Written where a window width would be, on things that belong to a shop: a place to eat, a shop, or a lamp of the covered way. */
export const EATS=.25,SELLS=.5,LAMP=.75;
export const hoursUniforms={uShopLife:uniforms.uLife};
/** Is a number open now, on the page's own thread. */
export const trading=(no:number,eats=false)=>(eats?uniforms.uLife.value.w:uniforms.uLife.value.z)>no;
export const HOURS_GLSL=/* glsl */`uniform vec4 uShopLife;
  float shopNo(float s,float i){return fract(s+i*.137);}
  // 1 trading, 0 shut. In between for a minute or so, while the shutter comes down.
  float shopOpen(float no,float eats){return clamp((mix(uShopLife.z,uShopLife.w,eats)-no)*60.+.5,0.,1.);}
  // What glows on a shop's front. A few signs are left on after closing, till about one. A third of the lamps in the covered way burn all night.
  float shopGlow(float no,float k){return k>.6?max(max(shopOpen(no,0.),shopOpen(no,1.)),step(fract(no*5.7),.34)):max(shopOpen(no,step(k,.37)),step(fract(no*7.31),.22)*step(.2,uShopLife.w));}
  // Floodlights on the fronts go out as the bars and restaurants under them close.
  float shopWash(float s,float share){return step(fract(s*31.7),(uShopLife.w+.02)*share);}`;
/** Goods, tables and stands outside a shop are taken in when it shuts. Runs after the vertex is placed. */
export const STOW_GLSL=`if(vA.z<.6&&floor(fract(vA.x+.001)*20.+.3)>6.5&&shopOpen(vA.w,step(vA.z,.37))<.5)gl_Position=vec4(0.,0.,2.,1.);`;
