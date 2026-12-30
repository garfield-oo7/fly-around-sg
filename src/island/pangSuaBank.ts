import {clamp,lerp,smooth} from '../core/geo';

/* Pang Sua Park Connector on the west bank of the canal, from Yew Tee Flyover to Choa Chu Kang Road, tiles -23_-23 to -21_-21. NParks signs the
   Rail Corridor this way. scripts/island/terrain.py counts the canal as sea and caps the land beside it at 1.8 m plus 0.75 m for each metre inland,
   on a 10 m raster. The bank came out in steps of 1.8, 4.9, 9.3 and 11.1 m, and the path rose and fell up to 7 m in four.
   Kept: the ground at both ends, and the footbridge to the east bank (w45158059, 9.7 m). Judged: the even grade between them, since no level of the
   path is published. The elevation model behind the survey is within 1.4 m of it north of x -11290 and at Teck Whye View. Between those it reads up
   to 8.5 m more, but over the canal as well, which cannot run uphill.
   World metres: x, z, the height of the path, how far west the bank is level, and how far west it is eased into the land. That stops short of every
   building and road. At Teck Whye View the covered walk and the footways of the estate share the level strip. The bank fades in along the first piece and out along the last. */
type Stop=[x:number,z:number,y:number,flat:number,west:number];
const line:Stop[]=[
  [-11437.6,-11434.98,7.1,5,16],[-11434.5,-11424.86,7,5,16],[-11425.68,-11396.33,7.25,5,16],[-11415.41,-11374.95,7.55,5,16],[-11375.55,-11305.59,8.65,5,13.5],
  [-11345.66,-11253.56,9.3,5,13.5],[-11295,-11165.42,9.4,5,13.5],[-11288,-11153.24,9.4,5,9.5],[-11209,-11016.26,9.5,5,9.5],
  [-11202.86,-11005.62,9.5,5,13],[-11191.37,-10989.99,9.5,5,13],[-11180,-10975.7,9.52,5,10],[-11115.82,-10895.05,9.6,5,10],
  [-11108,-10885.38,9.65,5,20],[-10985,-10733.25,10,5,20],[-10978,-10724.6,10,5,14.5],[-10954,-10694.91,10.05,5,14.5],
  [-10945,-10683.78,10.1,5,18],[-10885,-10609.57,10.3,5,18],[-10880.39,-10603.86,10.3,8,12],[-10847.6,-10588.55,10.3,8,12],
  [-10833.17,-10584.08,10.3,8,12],[-10805,-10577.45,10.3,8,12],[-10798.25,-10575.86,10.3,10.5,16],[-10789.92,-10568.97,10.3,10.5,16],
  [-10778.97,-10559.01,10.3,10.5,16],[-10755.37,-10516.06,10.4,10.5,16],[-10749.05,-10504.12,10.5,10.5,16],[-10727,-10462.58,11.3,10.5,16],
  [-10708.6,-10427.91,12.22,5,16],[-10704.4,-10420,12.25,5,16]
];
/** Metres east of the middle at the height of the path, on past the edge of the water, 4 to 8 m away, so that the quay is level too. From there the
 * ground falls under the water: the canal is only 9 m wide by Teck Whye View, and its far bank must stay. The ground's 4 m grid needs CORE to leave
 * the path itself flat. */
const CORE=5,QUAY=9,FALL=2,REACH=20;
const x0=line[0][0]-REACH,x1=line[line.length-1][0]+REACH,z0=line[0][1]-REACH,z1=line[line.length-1][1]+REACH;

type Heights=(u:number,v:number,y:number)=>number;
/** The ground of one tile, in its own metres. `then` is what else changes this tile. It looks only at the place and the height it is given, so
 * tiles that agree at their seam still do. */
export function pangSuaBed(i:number,j:number,then?:Heights):Heights|undefined{
  const X=i*512,Z=j*512;
  if(X>x1||X+512<x0||Z>z1||Z+512<z0)return then;
  return (u,v,y)=>{
    if(then)y=then(u,v,y);
    const x=u+X,z=v+Z;
    if(x<x0||x>x1||z<z0||z>z1)return y;
    let d=Infinity,h=0,flat=0,west=0,side=0,share=1;
    for(let k=1;k<line.length;k++){
      const [ax,az,ay,af,aw]=line[k-1],[bx,bz,by,bf,bw]=line[k],dx=bx-ax,dz=bz-az;
      const t=clamp(((x-ax)*dx+(z-az)*dz)/(dx*dx+dz*dz),0,1),e=Math.hypot(x-ax-dx*t,z-az-dz*t);
      if(e<d){d=e;h=lerp(ay,by,t);flat=lerp(af,bf,t);west=lerp(aw,bw,t);side=(z-az)*dx-(x-ax)*dz;
        share=k===1?smooth(0,1,t):k===line.length-1?1-smooth(0,1,t):1}
    }
    const bank=side>0?y+(h-y)*(1-smooth(flat,west,d)):clamp(y,h-FALL*Math.max(0,d-QUAY),h+Math.max(0,d-CORE));
    return y+(bank-y)*share
  }
}
