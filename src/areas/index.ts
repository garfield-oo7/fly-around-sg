import type {AreaModule,RegionId} from '../core/types';
import {area as marinabay} from './marinabay';
import {area as raffles} from './raffles';
import {area as vivocity} from './vivocity';
import {area as sentosa} from './sentosa';
import {area as labrador} from './labrador';
import {area as eastcoast} from './eastcoast';
/** Every area in the game, in travel order. */
export const AREAS:AreaModule[]=[marinabay,raffles,vivocity,sentosa,labrador,eastcoast];
export const REGIONS:Record<RegionId,{water:{deep?:number;shallow?:number;chop?:number;murk?:number}}>={downtown:{water:{deep:0x182624,shallow:0x36524a,chop:.75,murk:.55}},south:{water:{deep:0x0f3a40,shallow:0x4fa394,chop:1}},eastcoast:{water:{deep:0x1d3f40,shallow:0x6f9a80,chop:1.05}}};
