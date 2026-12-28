import type {Lamps} from './marks';import * as T from 'three';
/* Light where people work at night. A lamp here is two things: a point you can see, and a pool of light added to the picture that lights the
   ground, the boxes and the plant round it (src/island/windows.ts). TYPICAL, not surveyed: the lamps stand where cranes, masts and plant stand.
   How strong and what colour each place is was measured on a photo from the space station (scripts/check/iss.py). */
type RGB=[number,number,number];
/** x0, z0, x1, z1, the site's own lamps, what else is mixed in, and the share of that. Linear light. Seen from the ground a lamp is warmer than on the photo, whose white was set for street lamps. */
const SITES:[number,number,number,number,RGB,RGB,number][]=[
  [-4600,900,900,4600,[1,.40,.085],[1,.74,.42],.18],/* Keppel, Brani, Tanjong Pagar: sodium */
  [-11800,-2700,-5600,3500,[1,.58,.18],[1,.82,.55],.22],/* Pasir Panjang: yellow, half changed over */
  [-29500,1500,-22900,7600,[1,.88,.70],[.92,.96,1],.25],/* Tuas: new white lamps */
  [-18600,-3500,-13900,-1200,[1,.74,.42],[1,.88,.68],.35],/* Jurong Port */
  [-12700,4700,-8900,7200,[1,.42,.10],[1,.80,.52],.2],/* Pulau Bukom: sodium */
  [10800,-14800,18500,-2000,[1,.70,.37],[1,.86,.64],.25]];/* Changi */
const PLANT:RGB[]=[[1,.80,.52],[1,.80,.52],[1,.86,.64],[1,.52,.17],[1,.52,.17],[1,.60,.24],[.84,1,.82]];
export class Light{
  /** x, z, reach, colour, strength: what the picture of lamps wants. */list:number[]=[];
  constructor(private lamps:Lamps){}
  /** The colour of one lamp at a place. `q` 0 to 1 is that lamp's own number. */
  hue(x:number,z:number,q:number):RGB{for(const[a,b,c,d,m,o,k]of SITES)if(x>a&&x<c&&z>b&&z<d)return q<k?o:m;return PLANT[Math.min(6,q*7|0)]}
  /** Quay cranes carry white lamps even where the yard behind is sodium (Tanjong Pagar, 2009, 22:36). */
  crane(x:number,z:number,q:number):RGB{return q<.68?[.94,1,.90]:this.hue(x,z,(q-.68)/.32)}
  /** Light on the ground only. A yard has half as much light again as `k` says, counted the way the picture of lamps adds light. */
  pool(x:number,z:number,r:number,c:RGB,k:number){this.list.push(x,z,r,c[0],c[1],c[2],k<1?1-Math.pow(1-k,1.5):k)}
  /** A point to see. */
  point(x:number,y:number,z:number,c:RGB,size:number,kind=0){this.lamps.add(x,y,z,C.setRGB(c[0],c[1],c[2]),size,kind)}
}
const C=new T.Color();
/** A lamp's own number from where it stands. */
export const own=(x:number,z:number)=>{const v=Math.sin(x*12.9898+z*78.233)*43758.5453;return v-Math.floor(v)};
