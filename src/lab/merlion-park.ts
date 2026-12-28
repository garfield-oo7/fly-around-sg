import type {LabCtx} from './index';import {onMap} from '../areas/marinabay/west/lab';import {park} from '../areas/marinabay/west/park';
export const build=(c:LabCtx)=>onMap(c,k=>{park(k)});
