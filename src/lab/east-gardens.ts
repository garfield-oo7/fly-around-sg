import type {LabCtx} from './index';import {labCtx} from '../areas/marinabay/east/util';import {buildGardens} from '../areas/marinabay/east/gardens';import {buildPromenade} from '../areas/marinabay/east/promenade';
/** ?part=promenade centres on the event plaza; the default is the Supertree Grove. */
export async function build(c:LabCtx){const p=new URLSearchParams(location.search).get('part')==='promenade',e=await labCtx(c,...(p?[270,100]:[883,338]) as [number,number]);buildGardens(e);buildPromenade(e)}
