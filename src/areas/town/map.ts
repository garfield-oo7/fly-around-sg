import raw from './map.json';import type {Pt} from '../../core/types';
/* What scripts/town/extract.mjs measured, and nothing heavier: index.ts loads with the first picture. */
/** x, z, heading of travel, metres to the kerb on the left and right, metres to the first wall on the left and right. 60 = none. */
export type Sample=[number,number,number,number,number,number,number];
const M=raw as unknown as {streets:Record<string,Sample[]>;rings:Record<string,{p:Pt[];h?:number}>;keep:Pt[];tall:Record<string,number>};
/** Shophouses the survey made one storey too low, with their true height. */
export const TALL=M.tall;
export const street=(n:string)=>M.streets[n];
export const ring=(id:string)=>{const r=M.rings[id];if(!r)throw new Error('no ring '+id+'. Run node scripts/town/extract.mjs');return r.p};
/** Further than `d` from every crossing and bus stop. */
export const clearOf=(x:number,z:number,d:number)=>M.keep.every(k=>Math.hypot(k[0]-x,k[1]-z)>d);
/** The point `o` metres to the right of a sample (left when negative). */
export const off=(q:Sample,o:number):Pt=>[q[0]+Math.cos(q[2])*o,q[1]+Math.sin(q[2])*o];
export const kerb=(q:Sample,s:number)=>q[s<0?3:4];
export const wall=(q:Sample,s:number)=>q[s<0?5:6];
/** Paving polygons along a street. `from` and `to` give the band on side `s` at a sample, or null for a gap. */
export function band(L:Sample[],f:(q:Sample)=>[number,number]|null,step=10):Pt[][]{const out:Pt[][]=[];let a:Pt[]=[],b:Pt[]=[];const end=()=>{if(a.length>1)out.push([...a,...b.reverse()]);a=[];b=[]};for(const q of L){const r=f(q);if(!r){end();continue}a.push(off(q,r[0]));b.push(off(q,r[1]));if(a.length>step){const p=a[a.length-1],o=b[b.length-1];end();a=[p];b=[o]}}end();return out}
/** x from, x to, malls on this length: [map id, name in plain letters, skin, window height]. */
export const PARTS:{id:string;x:[number,number];c:Pt;malls:[string,string,number?,number?][]}[]=[
  {id:'tanglin',x:[-3130,-2700],c:[-2915,-2338],malls:[['w172518487','FORUM',0xb9b2a4],['w172518490','VOCO',0xcfc8ba],['w41890217','PALAIS RENAISSANCE',0xc9b9a0],['w154493306','DELFI ORCHARD',0xa89a88],['w41890235','ORCHARD TOWERS',0x9a938a],['w172518481','FAR EAST SHOPPING CENTRE',0xbdb6a8],['w172518491','LIAT TOWERS',0xb9bcbc],['w41889431','SHAW HOUSE',0x9d6b58]]},
  {id:'scotts',x:[-2700,-2160],c:[-2430,-2080],malls:[['w172518492','LUCKY PLAZA',0xc7bfae],['w172518496','PARAGON',0xd8d8d2,6.4],['w46515798','TONG BUILDING',0x6e6a64],['w41890074','HILTON',0xcac2b2]]},
  {id:'somerset',x:[-2160,-1600],c:[-1880,-1795],malls:[['w728368561','MANDARIN GALLERY',0xd9d3c6,6.6],['w46515797','268 ORCHARD',0x4a4d50],['w172521292','THE HEEREN',0x2f3133],['w655792110','DESIGN ORCHARD',0xa8a49b],['w52236347','313@SOMERSET',0x5b6367,6.4],['w153342534','',0x77706a],['w182822196','MIDPOINT ORCHARD',0xb9b0a2],['w1557617776','ORCHARDGATEWAY',0x7e878b],['w182822197','ORCHARDGATEWAY',0x7e878b],['w46503585','THE CENTREPOINT',0xd6d2c8],['w41889999','ORCHARD CENTRAL',0x8b9093,6.4],['w46503589','JUSTCO PLACE',0xb0a89a],['w45107961','ORCHARD PLAZA',0xa39c90]]},
  {id:'dhoby',x:[-1600,-985],c:[-1290,-1610],malls:[['w45107972','CONCORDE HOTEL',0xc3b9a8],['w539767937','PLAZA SINGAPURA',0xcfcabe,6.2],['w372072222','THE ATRIUM@ORCHARD',0x9aa4a8]]}];
