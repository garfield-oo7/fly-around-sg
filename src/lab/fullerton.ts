import type {LabCtx} from './index';import {onMap} from '../areas/marinabay/west/lab';import {fullerton} from '../areas/marinabay/west/fullerton';
export const build=(c:LabCtx)=>onMap(c,k=>{fullerton(k)});
