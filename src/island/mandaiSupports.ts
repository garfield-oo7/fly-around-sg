import type {Building} from '../core/types';
/* The open roof over Animal Playground at Singapore Zoo, beside Mandai Boardwalk. OpenStreetMap way 1006761185 gives it one storey
   and also height=20, so it hung 19.4 m up with nothing under it: the posts of open roofs stop at 12 m. Google Open Buildings
   (June 2023) measures 4.4 m over it, 6 m at most, on ground that rises 3.9 m from side to side. Laid flat over that ground the
   measurement puts its top 6.5 m above the lowest corner, which leaves 2 m under it at the highest. The kit then sets its posts. */
const ROOF='w1006761185',WRONG={h:20,minH:19.4},MEASURED={h:6.5,minH:5.9};
/** First corner of the same roof in the skyline file, in decimetres. */
const FAR={x:-69757,z:-131224,under:194};
/** Puts the roof at its measured height. A tile made again with a sound height is left alone. */
export function mandaiSupports(i:number,j:number,buildings:Building[]){
  if(i!==-14||j!==-26)return;
  const b=buildings.find(q=>q.id===ROOF);
  if(b&&b.h===WRONG.h&&b.minH===WRONG.minH)Object.assign(b,MEASURED)
}
/** True for the same roof in the skyline, which only holds buildings of 14 m or more. */
export function mandaiSkyline(x:number,z:number,under:number){return x===FAR.x&&z===FAR.z&&under===FAR.under}
