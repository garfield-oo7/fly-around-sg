import type {Pt} from '../../../core/types';
import {inPoly} from '../../../core/geo';
/** x, z, height, crown across. From the reference sheet; the last three stand in the Silver Garden. */
export const TREES:[number,number,number,number][]=[[883,338,50,29],[908,296,42,25],[860,378,42,25],[845,299,37,24],[926,332,37,24],[853,409,28,17],[943,311,37,23],[873,284,34,21],[831,332,34,21],[905,370,30,19],[936,359,30,19],[935,277,25,15],[839,67,30,18],[816,71,27,16],[843,90,34,20]];
const DOMES:Pt[][]=[[[884,20],[902,2],[947,-1],[1003,18],[1050,64],[1047,79],[1011,98],[958,106],[919,86],[888,33]],[[1063,103],[1087,77],[1128,84],[1166,120],[1171,148],[1158,169],[1096,168],[1070,136]]];
/** Surveyed trees stand in the Gardens, clear of the Supertree trunks and the glass domes. Marina Bay plants the rest itself. */
export const gardenTree=(x:number,z:number)=>x>655&&z>-70&&!TREES.some(t=>Math.hypot(x-t[0],z-t[1])<t[3]*.24+2.5)&&!DOMES.some(d=>inPoly(x,z,d));
