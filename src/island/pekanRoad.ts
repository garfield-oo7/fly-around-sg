import {box,clamp,inPoly,lerp,segDist} from '../core/geo';
import type {Pt} from '../core/types';
/* Jalan Pekan Ubin between the Main Jetty and the village on Pulau Ubin, tile 24_-26. As on Jalan Mamam (mamamRoad.ts), the beach cut of
   Ground.height reaches 12 m behind the sand, and here the road runs along that edge: it fell from 4.4 to 0.7 m and back, at up to 87%.
   These beds put the road back as surveyed, between LTA's kerbs, and bank it down to the sand. World metres: x, z and height.
   The survey is a 30 m grid with one dry point by the jetty, so the levels at the junction are fitted, not known: from the jetty's own
   floor (1.8 m) up to the village, and down to the shore road to the east, which stays at sea level where the survey has nothing better. */
type Stop=[x:number,z:number,y:number,/** Metres to each side at that height. */flat:number];
const JUNCTION:Stop=[12764,-12960.3,2.2,4.5];
/** A graded road also cuts what stands above it. The others only fill. */
const roads:{graded?:boolean;p:Stop[]}[]=[
  {p:[[12751.5,-12971.2,4.45,5],[12745,-12977,4.4,5],[12737,-12987,4.2,5],[12732.5,-12993,4.15,5],[12727.4,-12999.2,4.4,5],
    [12723.8,-13003.6,4.7,5],[12720.4,-13010,5.35,5],[12715.5,-13016.5,6.05,5],[12710.4,-13022.7,6.55,5]]},
  {graded:true,p:[[12764.6,-12954.6,1.8,4.5],JUNCTION,[12751.5,-12971.2,4.45,5]]},
  {graded:true,p:[JUNCTION,[12788,-12967,.7,3.5]]}
];
/** The jetty's last ten metres pass over land. Its floor is at 1.8 m, so the bank stays below that. */
const jetty={a:[12752,-12937.2] as Pt,b:[12761,-12949.6] as Pt,y:1.6,flat:5};
/** Buildings between the road and the sand (OpenStreetMap ways 188291853, 188291854 and 543054901). A building's floor is at its lowest corner,
 * so without these the road would pass at the height of their roofs. The first stands 1.4 m from the water: its ground is lower and falls faster. */
const shelves:{y:number;/** Metres of level ground round it. */ledge:number;/** Metres down for each metre out. */fall:number;poly:Pt[]}[]=[
  {y:3,ledge:0,fall:3,poly:[[12707.4,-13003.3],[12712.2,-12999.2],[12719.4,-13007.4],[12714.6,-13011.6]]},
  {y:4.5,ledge:1.5,fall:1,poly:[[12715.3,-13000.8],[12719,-12997.2],[12724.1,-13002.3],[12720.4,-13005.9]]},
  {y:2.1,ledge:1.5,fall:1,poly:[[12752.6,-12969.7],[12743.6,-12967.1],[12741.6,-12961],[12750.1,-12951.5],[12760.8,-12960.5]]},
  // West of the road, the seaward half of the car park (way 1524511950) and the Wayang Stage (way 542726386). The cut left the car park with a
  // 3 m step across its bays, and the stage below the square it faces.
  {y:5.3,ledge:.5,fall:1,poly:[[12693.5,-13013.2],[12704.9,-13005.2],[12712.8,-13013.2],[12702.4,-13020]]},
  {y:4.4,ledge:1.5,fall:1,poly:[[12676.2,-13009.3],[12688.8,-13005.5],[12691.8,-13017.6],[12679.1,-13020.9]]}
];
/** The mapped waterline, closed inland by the last three sides. A beach has no quay to hide a step, so every bank ends at the water. */
const land:Pt[]=[[12658.6,-12995.4],[12662.9,-12995.8],[12674.4,-12998.6],[12680.3,-13006.3],[12690.7,-12994.6],[12701.2,-12993.8],[12708.4,-12998.3],[12714.7,-12997.7],[12716.1,-12991.1],[12730,-12979.8],
  [12739.5,-12960.2],[12743.2,-12953.8],[12738.2,-12945.3],[12744.7,-12937.4],[12761.5,-12932.3],[12770.4,-12936.2],[12766.7,-12950.3],
  [12792.1,-12963.2],[12824,-12979.3],[12824,-13060],[12658.6,-13060]];
const INLAND=3;
/** Fall of a road's bank, metres down for each metre out. */
const FALL=.8;
/** How far from the water every bank ends, and how far a bed is followed, in metres. */
const CLEAR=.5,REACH=20;
const near=roads.map(r=>({...r,...grow(r.p.map(([x,z])=>[x,z]))})),flats=shelves.map(s=>({...s,...grow(s.poly)}));
function grow(p:Pt[]){const k=box(p);return{x0:k.x0-REACH,x1:k.x1+REACH,z0:k.z0-REACH,z1:k.z1+REACH}}
function edge(x:number,z:number,p:Pt[],sides:number){
  let d=Infinity;
  for(let k=0;k<sides;k++)d=Math.min(d,segDist(x,z,p[k],p[(k+1)%p.length]));
  return d
}
type Heights=(u:number,v:number,y:number)=>number;

/** The ground of one tile, in its own metres. All of it lies inside tile 24_-26. */
export function pekanBed(i:number,j:number,then?:Heights):Heights|undefined{
  if(i!==24||j!==-26)return then;
  const X=i*512,Z=j*512;
  return (u,v,y)=>{
    if(then)y=then(u,v,y);
    const x=u+X,z=v+Z;
    let fill=-Infinity,cut=Infinity,beside=REACH,shore=-1;
    /** Fills up to h, falling to nothing at the water. */
    const upTo=(h:number,fall:number)=>{
      if(h<=y||h<=fill)return;
      if(shore<0)shore=inPoly(x,z,land)?edge(x,z,land,land.length-INLAND):0;
      fill=Math.max(fill,Math.min(h,fall*(shore-CLEAR)))
    };
    for(const {graded,p,x0,x1,z0,z1} of near){
      if(x<x0||x>x1||z<z0||z>z1)continue;
      let d=REACH,h=0,flat=0;
      for(let k=1;k<p.length;k++){
        const [ax,az,ay,af]=p[k-1],[bx,bz,by,bf]=p[k],dx=bx-ax,dz=bz-az;
        const t=clamp(((x-ax)*dx+(z-az)*dz)/(dx*dx+dz*dz),0,1),e=Math.hypot(x-ax-dx*t,z-az-dz*t);
        if(e<d){d=e;h=lerp(ay,by,t);flat=lerp(af,bf,t)}
      }
      if(d>=REACH)continue;
      const bank=FALL*Math.max(0,d-flat);
      upTo(h-bank,1);
      if(graded&&d<beside){beside=d;cut=h+bank}
    }
    for(const {y:h,ledge,fall,poly,x0,x1,z0,z1} of flats){
      if(x<x0||x>x1||z<z0||z>z1)continue;
      const d=inPoly(x,z,poly)?0:edge(x,z,poly,poly.length);
      upTo(h-fall*Math.max(0,d-ledge),fall)
    }
    y=Math.min(Math.max(y,fill),cut);
    const d=segDist(x,z,jetty.a,jetty.b);
    return d<REACH?Math.min(y,jetty.y+FALL*Math.max(0,d-jetty.flat)):y
  }
}
