import type {LabCtx} from './index';import {onMap} from '../areas/marinabay/west/lab';import {north,nsSquare} from '../areas/marinabay/west/north';
export const build=(c:LabCtx)=>onMap(c,k=>{north(k);nsSquare(k)});
