import type {LabCtx} from './index';import {onMap} from '../areas/marinabay/west/lab';import {anderson,cavenagh} from '../areas/marinabay/west/bridges';
export const build=(c:LabCtx)=>onMap(c,k=>{cavenagh(k);anderson(k)});
