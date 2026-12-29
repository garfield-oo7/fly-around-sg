import type {Pt,Road,RegionData} from '../../core/types';

export const bayBounds={x0:-330,z0:-700,x1:1250,z1:520};
export const bayMargin=260;

// Downtown outlines for the planted beds and overhead walk. Streets in the
// world, including those outside the Gardens, come from the island tiles.
export const skywayId='w687915906';
export const X0=655,X1=1236,Z0=-104,Z1=452;
export const nearBeds=(p:Pt[])=>p.some(q=>q[0]>X0-40&&q[0]<X1+40&&q[1]>Z0-40&&q[1]<Z1+40);
export const besideBeds=(r:Road)=>!r.tunnel&&nearBeds(r.pts);

// The hand-built waterfront uses a second copy of the survey. Keep whole
// outlines overlapping the area and its margin, including long polygons
// with no vertex inside. Its rooftop lights also use the distant towers.
function overlaps(p:Pt[]){
  const {x0,x1,z0,z1}=bayBounds;
  return p.some(([x])=>x>=x0-bayMargin)&&p.some(([x])=>x<=x1+bayMargin)
    &&p.some(([,z])=>z>=z0-bayMargin)&&p.some(([,z])=>z<=z1+bayMargin)
}

export function baySurvey(city:Omit<RegionData,'points'|'lines'>){
  return {...city,
    roads:city.roads.filter(r=>r.id===skywayId||besideBeds(r)),
    buildings:city.buildings.filter(b=>b.h>=150||overlaps(b.poly)),
    areas:city.areas.filter(a=>a.kind==='water'||overlaps(a.poly))
  }
}
