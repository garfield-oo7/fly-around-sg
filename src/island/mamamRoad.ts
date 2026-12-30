import {box,clamp,lerp} from '../core/geo';
/* Jalan Mamam above Mamam Beach, Pulau Ubin. Every beach is cut into the survey at sea level up to 12 m behind its sand
   (Ground.height). Here the road is only 7.5 m from the sand, so the cut took half of it and left a nine metre step along the lane.
   These beds put back the road and the bluff west of it as surveyed, and bank them down to the sand. World metres: x, z and height,
   along the middle of LTA's road surface. The survey is 30 m, so the true height of the road is not known any better. */
const beds=[
  {flat:5.5,p:[[13310.2,-14721.7,10.45],[13314.2,-14724.8,10.25],[13318.7,-14727.1,10.1],[13323.4,-14728.6,10.05],[13333.5,-14729.7,10.1],
    [13343.5,-14728.3,10],[13348.7,-14728.5,9.8],[13353.4,-14726.7,9.45],[13358.2,-14724.7,8.95],[13362.8,-14722.6,8.45],[13367.3,-14720.5,8.15],
    [13372.1,-14718.4,7.95],[13375.9,-14715.1,8],[13380,-14712.1,8.25],[13384.2,-14709.4,8.6]]},
  {flat:4,p:[[13298.5,-14731,8.4],[13304,-14731,9.2],[13313,-14729,10.1]]},
  // A shelf for the building between the road and the sand (OpenStreetMap way 432952472), which the step ran through.
  {flat:6,p:[[13311.2,-14736.1,8.8],[13317.4,-14738.7,8.8]]}
];
/** Fall of the bank, metres down for each metre out, and how far out it is followed: past that every bank here is on the sand. */
const FALL=.8,REACH=20;
const near=beds.map(b=>{const k=box(b.p.map(([x,z])=>[x,z]));return{...b,x0:k.x0-REACH,x1:k.x1+REACH,z0:k.z0-REACH,z1:k.z1+REACH}});
type Heights=(u:number,v:number,y:number)=>number;

/** The ground of one tile, in its own metres, filled up to the road and its bank. It looks only at the place and the height it is
 * given, so tiles 25_-29 and 26_-29 still agree where they meet, at x 13312. */
export function mamamBed(i:number,j:number,then?:Heights):Heights|undefined{
  if(j!==-29||i!==25&&i!==26)return then;
  const X=i*512,Z=j*512;
  return (u,v,y)=>{
    if(then)y=then(u,v,y);
    const x=u+X,z=v+Z;
    for(const {flat,p,x0,x1,z0,z1} of near){
      if(x<x0||x>x1||z<z0||z>z1)continue;
      let d=REACH,h=0;
      for(let k=1;k<p.length;k++){
        const [ax,az,ay]=p[k-1],[bx,bz,by]=p[k],dx=bx-ax,dz=bz-az;
        const t=clamp(((x-ax)*dx+(z-az)*dz)/(dx*dx+dz*dz),0,1),e=Math.hypot(x-ax-dx*t,z-az-dz*t);
        if(e<d){d=e;h=lerp(ay,by,t)}
      }
      if(d<REACH)y=Math.max(y,h-FALL*Math.max(0,d-flat))
    }
    return y
  }
}
