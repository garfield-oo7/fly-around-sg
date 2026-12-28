import type {LabCtx} from './index';import {merlion,cub} from '../areas/marinabay/west/merlion';
export function build(c:LabCtx){merlion(c,0,0,0,-Math.PI/2);cub(c,8,0,5,-Math.PI/2)}
