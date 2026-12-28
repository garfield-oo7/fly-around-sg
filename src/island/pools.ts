import type {RegionData} from '../core/types';
/** Wetland that is open water in truth, by map id, with its level above the sea: the marsh strip along the Chemperai Trail and the pool by the
    submerged boardwalk, both at MacRitchie Reservoir. In the map's files they come after the reservoir. */
export const OPEN:Record<string,number>={r15430944:14,w1138039115:14};
/** Water that stands between walls: the old granite quarries, and covered or walled service reservoirs. Their edges stay as the survey has them. */
const CLIFF=new Set(['w43548818','w54710402','w54710390','w22733434','w54710580','w54717647','w111346951','w252392177','r17085845','w382887345','r17589100','w34900239','w54675465',
  'w33301506','w83889088','w83889089','w83889090']);
export function pools(d:RegionData){for(const a of d.areas){const y=OPEN[a.id],q=a as {y?:number;cliff?:boolean};if(y!==undefined){a.kind='reservoir';q.y=y}if(CLIFF.has(a.id))q.cliff=true}}
