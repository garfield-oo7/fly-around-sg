import type {LabCtx} from './index';import {labCtx} from '../areas/marinabay/east/util';import {buildShoppes} from '../areas/marinabay/east/shoppes';import {buildMBS} from '../areas/marinabay/east/mbs';
export async function build(c:LabCtx){const e=await labCtx(c,300,150);buildShoppes(e);buildMBS(e)}
