import type {LabCtx} from './index';import {onMap} from '../areas/marinabay/west/lab';import {anderson,cavenagh,esplanadeBridge,jubilee} from '../areas/marinabay/west/bridges';
export const build=(c:LabCtx)=>onMap(c,k=>{jubilee(k);esplanadeBridge(k);cavenagh(k);anderson(k)});
