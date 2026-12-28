import type {Pt} from '../../core/types';import type {Place4} from './bits';
export {inset,simple,around,lin,cl,clip,curtain,panel,shell} from '../../landmarks/util';
/** Map outline of a building this folder models, from data.json. */
export const outline=(m:Place4,id:string):Pt[]=>{const a=(m as any).buildings.find((q:any)=>q.id===id);if(!a)throw new Error('no outline '+id+'. Run node src/areas/south/extract.mjs');return a.p};
