import type {Ctx} from '../../../core/types';import {paced} from '../../../core/pace';
import {buildMBS} from './mbs';import {buildShoppes} from './shoppes';import {buildArtScience} from './artscience';import {buildApple} from './apple';import {buildHelix,HELIX_WAYS} from './helix';import {buildFlyer} from './flyer';import {buildGardens,GARDEN_WAYS} from './gardens';import {buildPromenade} from './promenade';import {buildBeds} from './beds';
export {EAST_PAINT} from './promenade';
export {HELIX_LINE} from './helix';
export {SHOPFRONTS} from './shoppes';
/** Everything hand-made on the east side of the bay, Helix to Gardens. */
/** One landmark at a time, with a frame between, so the picture never stops. */
export const buildEast=(c:Ctx)=>paced('east',[buildMBS,buildShoppes,buildArtScience,buildApple,buildHelix,buildFlyer,buildGardens,buildBeds,buildPromenade].map(f=>()=>f(c)));
/** The map's stand-in rings and discs for each Supertree. */
const GROVE=['w591619300','w591619301','w591619302','w572839866','w572839867','w572839868','w572839869','w572839870','w572839871','w572839872','w572839873','w572839874','w572839875','w572839876','w572839877','w572839878','w572839879','w572839880','w572839881',
  'w172288947','w172288948','w172288950','w172288952','w172288953','w172288955','w172288956','w172288958','w172288975','w681693634','w681693635','w681693636','w681693637',...Array.from({length:32},(_,i)=>'w6816957'+(75+i)).filter(s=>s.length===10),...Array.from({length:12},(_,i)=>'w6816958'+String(i).padStart(2,'0'))];
/** Map ids modelled here: buildings (their parts go with them) and bridge ways. */
export const EAST_REPLACES:string[]=[
  'w116800998','w116801004','w172307471','w172307472','w827847308','w827847309','w172482919',
  'w172014438','w172014440','w172014442','w1056849313','w1056849314','w1056849315','r2298319',
  'w261191086','w827855854','w821764692','w230082125','w51761904','r7227092','r7227093','r7227094',...HELIX_WAYS,
  'w172471575','w172471576','w620580651','w679034072','w679034073','w679034074','w172013197','w1229470019','w171142595','w171142597',...GARDEN_WAYS,...GROVE];
