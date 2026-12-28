import type {LabCtx} from './index';import {KINDS,plantGeometry} from '../kit/plantgeo';import type {PlantKind} from '../kit/vegetation';
/* The streamed kinds side by side at each distance version, and the low plants. ?lab=trees. Triangles of each go to the page as __tris. */
export function build(c:LabCtx){const v=c.kit.veg,o:Record<string,number[]>={};for(const k of Object.keys(KINDS))o[k]=[0,1,2].map(l=>plantGeometry(k,0,l).index!.count/3);(window as any).__tris=o;
  (['raintree','angsana','tembusu','yellowflame','seaalmond','casuarina','coconut','royalpalm'] as PlantKind[]).forEach((k,i)=>v.add(k,-70+i*20,0,{variant:0,heading:0}));
  ([['angsana',2],['angsana',3],['tembusu',2],['tembusu',3],['emergent',0],['emergent',1],['albizia',0],['creeper',0],['creeper',1],['thicket',0],['thicket',1]] as [PlantKind,number][]).forEach(([k,n],i)=>v.add(k,-100+i*20,-60,{variant:n,heading:0,solid:false}));
  ['fern','bracken','shrub','heliconia','sapling','reed','litter','mulch','pit','hedge'].forEach((k,i)=>{if(KINDS[k])for(let j=0;j<2;j++)v.add(k as PlantKind,-9+i*2,40+j*2.2,{variant:j,h:KINDS[k].H,solid:false})})}
