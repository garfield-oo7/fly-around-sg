import {box,clamp,lerp} from '../core/geo';
/* The seafront path in Sembawang Park. Every beach is cut into the survey at sea level up to 12 m behind its sand (Ground.height). This path
   runs 11 to 13 m behind it, so the edge of the cut wandered across the asphalt and it fell and rose up to four metres in four. In
   OpenStreetMap it is an asphalt footway open to bicycles, with no steps (w426548321).
   The third and fourth beds put the path back at the height of the survey before the cut, and bank it down to the sand.
   West of those a concrete path (w1078245451) turns down to the beach, and followed that bank 2.4 m down in 4. It now has 20 m to come down in, which
   works only if the main path starts lower at the fork. So the main path starts at 4.6 m there, where the raw elevation model has 4.7 m (GEDTM30),
   and climbs evenly from it. That is up to 2.5 m under the survey, and 1.2 m under the raw model at -2080. Judged: the ramp's heights and both
   banks, picked so that the sand beside them stays 5 m wide.
   The short bed is the bank under the concrete ramp to the jetty (w995983845), which stood on nothing with open drops of 2.5 m beside it. It ends
   5 m short of the water, so the shoreline keeps its height.
   World metres: x, z and height. `flat` is half the level width, `fall` the bank below it in metres down for each metre out. A bed with a `rise` also
   cuts ground that stands higher than that beside it; the others only add ground. Later beds win. */
const beds:{p:[x:number,z:number,y:number][];flat:number;fall:number;rise?:number}[]=[
  {flat:1.35,fall:2.65,rise:1.8,p:[[-2092.4,-19761.9,5.5],[-2079.4,-19761.9,3.3],[-2072.8,-19758.1,1.95]]},
  {flat:3.4,fall:2.4,rise:1.5,p:[[-2112.9,-19771.9,5.34],[-2109.2,-19770.5,5.2],[-2102,-19767,5.15],[-2096.8,-19764.3,5.1],[-2092.4,-19761.9,4.6],[-2085.8,-19757.3,4.65],
    [-2079.3,-19752.7,5.1],[-2073.2,-19748.4,5.7],[-2070,-19746,6.1],[-2063.7,-19741.2,6.8],[-2060.5,-19738.7,7.2]]},
  {flat:3.5,fall:1.75,p:[[-2002.3,-19705.2,5.93],[-1996.4,-19703.3,5.75],[-1989.7,-19701.5,5.5],[-1983.6,-19698.7,5.34],[-1980,-19696.6,5.26],[-1976.7,-19693.5,5.42],[-1974.5,-19690.2,5.58]]},
  {flat:3.5,fall:1.75,p:[[-1946.9,-19679.4,4.97],[-1943.9,-19682,4.58],[-1938.9,-19686.3,4],[-1935.6,-19684,3.62]]},
  {flat:1.6,fall:1.75,p:[[-2115.6,-19775.9,4.85],[-2114.5,-19778.8,4.05],[-2113.8,-19780.4,3.4]]}
];
/** Past this distance every bank here is on the sand or back on the survey. The ground has a 4 m grid, which is why the main path needs 3.4 m level to
 * each side to be even itself. */
const REACH=11;
const near=beds.map(b=>{const k=box(b.p.map(([x,z])=>[x,z]));return{...b,x0:k.x0-REACH,x1:k.x1+REACH,z0:k.z0-REACH,z1:k.z1+REACH}});
type Heights=(u:number,v:number,y:number)=>number;

/** The ground of one tile, in its own metres, fitted to the paths and their banks. */
export function sembawangBed(i:number,j:number,then?:Heights):Heights|undefined{
  if(j!==-39||i!==-5&&i!==-4)return then;
  const X=i*512,Z=j*512;
  return (u,v,y)=>{
    if(then)y=then(u,v,y);
    const x=u+X,z=v+Z;
    for(const {p,flat,fall,rise,x0,x1,z0,z1} of near){
      if(x<x0||x>x1||z<z0||z>z1)continue;
      let d=REACH,h=0;
      for(let k=1;k<p.length;k++){
        const [ax,az,ay]=p[k-1],[bx,bz,by]=p[k],dx=bx-ax,dz=bz-az;
        const t=clamp(((x-ax)*dx+(z-az)*dz)/(dx*dx+dz*dz),0,1),e=Math.hypot(x-ax-dx*t,z-az-dz*t);
        if(e<d){d=e;h=lerp(ay,by,t)}
      }
      if(d>=REACH)continue;
      const out=Math.max(0,d-flat);
      if(rise!==undefined)y=Math.min(y,h+rise*out);
      y=Math.max(y,h-fall*out)
    }
    return y
  }
}
