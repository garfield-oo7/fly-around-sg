import type {LabCtx} from './index';import {onMap} from '../areas/marinabay/west/lab';import {esplanade} from '../areas/marinabay/west/esplanade';
export const build=(c:LabCtx)=>onMap(c,k=>{esplanade(k)});
