import type {LabCtx} from './index';import {labCtx} from '../areas/marinabay/east/util';import {buildMBS} from '../areas/marinabay/east/mbs';
export async function build(c:LabCtx){buildMBS(await labCtx(c,505,140))}
