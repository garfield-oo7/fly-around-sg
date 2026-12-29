import {breath} from '../../core/pace';
import type {AreaModule} from '../../core/types';
const pieces=()=>Promise.all([import('../marinabay/west/slim'),import('../marinabay/west/util'),import('./acm'),import('./victoria'),import('./arts'),import('./parliament')]);

/* Empress Place and the old government quarter on the north bank of the river: the Asian Civilisations Museum, Victoria Theatre and
   Concert Hall, The Arts House, the old civil court and the Cricket Club. The clock tower shows from across the bay, so it stays in
   view from far off. */
export const civic:AreaModule={id:'civic',name:'Empress Place',region:'downtown',bounds:{x0:-672,z0:-508,x1:-390,z1:-205},margin:900,spawn:{x:-440,z:-318,heading:-.95},routes:[],shots:[],landmarks:[],npcs:[],
  replaces:['w46595390','r3899820','w243427705','w243427888','w46594820','w474991675','w474991677','w474991678'],
  preload:pieces,
  build:async c=>{
    const [{slim},{lampsOf},{acm},{victoria},{artsHouse,cricket},{parliament}]=await pieces();
    for(const f of [acm,victoria,artsHouse,cricket,parliament]){
      lampsOf('civic');slim(c,f);
      await breath()
    }
  }
};
