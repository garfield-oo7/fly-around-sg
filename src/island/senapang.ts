import {clamp,lerp} from '../core/geo';
/* Senapang Trail, Rifle Range Nature Park, tile -17_-13 (NParks park map of 15 May 2025). It runs from Hindhede Link to Rifle Range Road and
   passes below Rambai Boardwalk beside the Visitor Pavilion. The map has it without a name, as w38773504. The 30 m height survey is too
   high for the forest here and left 1.5 m below the deck. Raising the deck as far would make it fall at 1 in 6 to the grating walk, so the
   trail is cut instead: level from the side boardwalk to the far edge of the deck, then up to the survey again at about 1 in 19.
   Judged: the headroom of 2.3 m. No survey of it is published. */
/** World x, z and height. Both ends lie on the survey. */
const BED:[number,number,number][]=[[-8598.1,-6488,31.19],[-8597.5,-6479,31.15],[-8596.8,-6468.5,31.15],[-8592.3,-6445.6,32.38]];
/** The flat of the trail, wide enough for the 4 m grid of the ground, and how far its sides can reach at 45 degrees. */
const FLAT=4,REACH=8;
const X0=Math.min(...BED.map(p=>p[0]))-REACH,X1=Math.max(...BED.map(p=>p[0]))+REACH;
const Z0=Math.min(...BED.map(p=>p[1]))-REACH,Z1=Math.max(...BED.map(p=>p[1]))+REACH;
type Heights=(u:number,v:number,y:number)=>number;
/** Only ever cuts. */
export function senapangBed(i:number,j:number,then?:Heights):Heights|undefined{
  if(i!==-17||j!==-13)return then;
  return (u,v,y)=>{
    if(then)y=then(u,v,y);
    const x=u-17*512,z=v-13*512;
    if(x<X0||x>X1||z<Z0||z>Z1)return y;
    let d=1e9,h=0;
    for(let k=1;k<BED.length;k++){
      const [ax,az,ay]=BED[k-1],[bx,bz,by]=BED[k],dx=bx-ax,dz=bz-az;
      const t=clamp(((x-ax)*dx+(z-az)*dz)/(dx*dx+dz*dz),0,1),e=Math.hypot(x-ax-dx*t,z-az-dz*t);
      if(e<d){d=e;h=lerp(ay,by,t)}
    }
    return d<REACH?Math.min(y,h+Math.max(0,d-FLAT)):y
  }
}
