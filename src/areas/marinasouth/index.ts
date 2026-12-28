import type {AreaModule,Pt} from '../../core/types';
import {inPoly} from '../../core/geo';
import {strip} from './sheet';
/* Marina South, the reclaimed flat land south of the Gardens: plots still waiting for their buildings. Laid out on the grid of its own
   roads: u runs along Marina Gardens Drive to the south-east, v away from the bay, in metres from where the road reserve meets the road. */
const O:Pt=[534,1217],U:Pt=[.845,.535];
export const at=(u:number,v:number):Pt=>[O[0]+u*U[0]-v*U[1],O[1]+u*U[1]+v*U[0]];
/** Heading of -v, towards the bay. */ export const NORTH=Math.atan2(U[1],U[0]);
export const rect=(u0:number,v0:number,u1:number,v1:number):Pt[]=>[at(u0,v0),at(u1,v0),at(u1,v1),at(u0,v1)];
const line=(...p:Pt[])=>p.map(q=>at(...q));
/** The worksite, the haul road, the coach park, the nursery and the pipe yard. */
export const SITE:Pt=[88,84],ROAD=line([-4,-13],[-4,60],[-5,150],[-4,250],[-6,340]),PARK=[-128,16,-34,70],NURSERY=[-122,84,-34,146],YARD=[-96,-208,-26,-150];
export const PATHS=[line([-138,8],[-146,48],[-186,86],[-196,128],[-168,176],[-120,196],[-70,190],[-20,170]),line([-186,86],[-226,70],[-262,30]),line([-196,128],[-236,160],[-262,210]),line([-24,-52],[-110,-96],[-170,-150],[-262,-212]),line([-262,-60],[-206,-92],[-170,-150],[-150,-214])];
const hard=[rect(-128,16,-34,70),rect(-84,-10,-74,17),rect(-10,-13,2,2),rect(4,62,28,78),rect(YARD[0],YARD[1],YARD[2],YARD[3])];
const CLEAR=[rect(20,10,156,156),rect(-20,-14,20,420),rect(-134,8,-26,152),rect(-102,-214,-20,-144),rect(26,-342,169,-250)];
export const marinaSouth:AreaModule={id:'marina-south',name:'Marina South',flat:true,region:'downtown',bounds:{x0:150,z0:850,x1:880,z1:1500},margin:420,spawn:{x:at(-12,-20)[0],z:at(-12,-20)[1],heading:NORTH},routes:[],shots:[],landmarks:[],npcs:[],replaces:['w1377221329','w1377221330','r18986202','r18986203','r18986204','r18986205','r18986206'],
  wild:(x,z)=>!CLEAR.some(p=>inPoly(x,z,p))&&!PATHS.some(l=>inPoly(x,z,strip(l,7,10))),
  paint:[...hard.slice(0,2).map(poly=>({kind:'asphalt' as const,poly})),...hard.slice(2).map(poly=>({kind:'concrete' as const,poly})),...PATHS.map(l=>({kind:'concrete' as const,poly:strip(l,2.6)}))],
  build:async c=>(await import('./build')).build(c)};
