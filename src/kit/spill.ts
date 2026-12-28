import type {Face} from './facepen';
/* Light that falls out of a shop, front by front: the builder of the front notes it here, the tile's worker sends the list along, and
   src/island/windows.ts draws it into a fine picture of the ground round the camera. Fourteen numbers each: x, z and the way it faces, half the
   width of the opening, how far it reaches, how far out the pillars stand, strength, colour, the shop's number, its curve (0 shops, 1 food,
   2 street lamps), and a spare. With no facing it is a round pool under a lamp, and the reach is the lamp's height. */
export const SPILL=14;
let list:number[]|null=null,at:[number,number]=[0,0];
/** Start a list, for a tile whose corner stands at `o`. */ export const noteSpills=(o:[number,number])=>{list=[];at=o};
export const takeSpills=()=>{const a=Float32Array.from(list??[]);list=null;return a};
// The same numbers as in the shader of the fronts (buildings.ts): which shops have cold tubes and which warm lamps.
const h2=(x:number,y:number)=>{const f=(v:number)=>v-Math.floor(v);let a=f(x*.1031),b=f(y*.1031),c=a;const q=a*(b+33.33)+b*(c+33.33)+c*(a+33.33);a+=q;b+=q;c+=q;return f((a+b)*c)};
/** What the shader sets behind the glass of a shop for wares (`trade` in shopgoods.ts): 0 clothes on rails, 1 small goods, 2 books and boxes, 3 one thing to a niche. */
export const wares=(seed:number,nth:number)=>{const s=Math.round(seed*255)/255*5,q=h2(nth+s,s)*7.3,v=q-Math.floor(q);return v<.36?0:v<.60?1:v<.76?2:3};
const WARM=[1,.82,.58],COLD=[.93,1,1.03];
/** The opening of shop `nth` of a wall, between u0 and u1, its glass at depth d. `seed` is the building's number. */
export function spill(f:Face,u0:number,u1:number,d:number,way:number,seed:number,nth:number,no:number,eats:boolean,k=1){if(!list)return;const m=(u0+u1)/2,x=f.x+f.tx*m+f.nx*d,z=f.z+f.tz*m+f.nz*d,s=Math.round(seed*255)/255,c=h2(nth*1.9+3,s*71)>(Math.hypot(at[0]+x+430,at[1]+z+2420)<430?.12:.42)?COLD:WARM;
  list.push(x,z,f.nx,f.nz,(u1-u0)/2-.25,6.5,way,k,c[0],c[1],c[2],no,eats?1:0,0)}
