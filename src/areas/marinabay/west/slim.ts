import type {Ctx} from '../../../core/types';import type {MatName} from '../../../core/materials';import {Batcher} from '../../../core/batch';import {floodMat,lampsOf,lit,paneMat} from './util';
/* These landmarks are thousands of small parts. Each material and flag is one draw per tile, drawn again for every shadow
   cascade and for the water's mirror. So: near-identical materials share one, glass and thin metalwork throw no shadow, and
   thin metalwork stays out of the mirror. */
const SAME:Partial<Record<MatName,MatName>>={steel:'metal',rope:'metal',fabric:'plaster',plastic:'plaster'},FINE=new Set<unknown>(['metal','plaster']);
export function slim(c:Ctx,build:(c:Ctx)=>void):void;export function slim(c:Ctx,build:(c:Ctx)=>Promise<void>):Promise<void>;
export function slim(c:Ctx,build:(c:Ctx)=>void|Promise<void>):void|Promise<void>{const fine=new Batcher(c.root),batch=Object.create(c.batch) as Batcher;
  const stone=floodMat(),pane=paneMat();
  batch.add=(geo,material,color,at={},opt={})=>{let m=typeof material==='string'?SAME[material]??material:material;geo.computeBoundingSphere();const k=at.m?at.m.getMaxScaleOnAxis():typeof at.s==='number'?at.s:Math.max(...(at.s??[1])),r=geo.boundingSphere!.radius*k;
    if(m==='concrete'||m==='granite'||m==='plaster'&&r>4){m=stone;lit(geo,.04,.5)}else if(m==='glass'){m=pane;color=0;geo.deleteAttribute('uv')}
    if(FINE.has(m)&&r<6)fine.add(geo,m,color,at,{cast:false});
    // One dense piece, the Merlion, brings its own shadow. Everything else in stone shares one bin.
    else c.batch.add(geo,m,color,at,{cast:opt.cast!==false&&(m===stone?geo.attributes.position.count<9e4:m!=='emissive'&&m!==pane&&r>1.1)});return batch};
  const end=()=>{lampsOf('walk');for(const m of fine.flush())m.userData.noMirror=true},w=build({...c,batch});if(w)return w.then(end);end()}
