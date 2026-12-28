import type {LabCtx} from './index';import {onMap} from '../areas/marinabay/west/lab';import {bayHotel,cliffordPier,customs,kiosk,oneFullerton,pavilion} from '../areas/marinabay/west/quay';
export const build=(c:LabCtx)=>onMap(c,k=>{oneFullerton(k);pavilion(k);cliffordPier(k);customs(k);bayHotel(k);kiosk(k)});
