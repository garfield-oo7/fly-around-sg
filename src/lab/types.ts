import * as T from 'three';
import type {LabCtx} from './index';import type {Pt} from '../core/types';
import {facadeGeo,facadeMaterial,specFor,type Built,type Facade} from '../kit/buildings';import {pack,unpack} from '../island/pack';import {area,hash,mulberry} from '../core/geo';import {loadSurfaces} from '../core/surf';
import crop from './telok.json';
/* Every kind of building. ?lab=types&s=rows   one street of each kind (default)     ?lab=types&s=crop   a real 512 m of Telok Blangah
   &s=old   the eight plain styles that hand-made towers use     &pack=1   through the bytes of a streamed tile     &detail=0   the far version */
const rect=(x:number,z:number,w:number,d:number):Pt[]=>[[x,z],[x+w,z],[x+w,z+d],[x,z+d]];
export async function build(c:LabCtx){await loadSurfaces();const q=new URLSearchParams(location.search),mode=q.get('s')??'rows',detail=(q.get('detail')==='0'?0:1) as 0|1,packed=q.has('pack'),list:T.BufferGeometry[]=[];
  const put=(b:Built,set:Partial<Facade>={},ox=0,oz=0)=>{if(b.partsOnly||b.h-b.minH<.4||/roof|canopy/.test(b.kind))return;const r=mulberry(hash(b.id)^77);list.push(facadeGeo(b.poly,b.minH-(b.minH?0:.6),b.h,specFor(b,set,ox,oz),r(),b.holes??[],1.1,detail))};
  const at=(id:string,f:string,poly:Pt[],h:number,o:Partial<Built>={},set:Partial<Facade>={})=>put({id,kind:'yes',f,poly:poly.map(p=>[p[0]+256,p[1]+256]),h,minH:0,hSource:'lab',...o},set);
  if(mode==='crop')for(const b of crop.buildings as unknown as Built[])put(b,{},crop.x0,crop.z0);
  else if(mode==='old')(['glass','grid','bands','punched','shophouse','hdb','blank','fins'] as const).forEach((s,i)=>at('o'+i,'',rect(-140+i*36,-20,26,24),i===4?11:60+i*6,{},{style:s,wall:0xb8b3a8,glass:0x3a4b52,ground:4.6,bay:s==='glass'?1.5:3.6,crown:i}));
  else{
    // Row 1, z -110: slab, slab, point, new. Row 2, z 0: shophouses, then a condo. Row 3, z 60: landed. Row 4, z 130: the rest.
    [['a1',90,31.5,'108'],['a2',70,36,'43'],['a3',104,34,'512']].forEach(([id,w,h,no],i)=>at(id as string,'hdb-slab',rect(-225+i*110,-125,w as number,11.5),h as number,{no:no as string,levels:Math.round((h as number)/2.8)}));
    at('p1','hdb-point',rect(110,-130,26,24),72,{no:'9'});at('n1','hdb-new',[[160,-130],[186,-130],[186,-124],[200,-124],[200,-130],[226,-130],[226,-110],[200,-110],[200,-114],[186,-114],[186,-110],[160,-110]],56,{no:'273B'});
    const lab=['LAB KOPITIAM','TEST TAILOR','SAMPLE BOOKS','DEMO BAKERY & CO','','EXAMPLE FLORIST',''];for(let i=0;i<14;i++)at('s'+i,'shophouse',rect(-200+i*5.4,0,5.4,19),10.4+(i%3===0?.5:0),lab[i%7]?{signs:[{x:56+i*5.4+2.7,z:275,name:lab[i%7],kind:[1,3,0,1,0,0,0][i%7]}]}:{});at('s99','shophouse',rect(-115,0,32,16),14);
    at('c1','condo',rect(-50,-10,30,20),62);at('c2','condo',rect(0,-10,24,24),84);at('g1','glass',rect(50,-12,30,28),90);at('g2','office',rect(100,-10,34,24),54);at('h1','hotel',rect(155,-10,40,20),48);
    for(let i=0;i<9;i++)at('t'+i,'landed-terrace',rect(-200+i*6.4,60,6.4,14),9.2);for(let i=0;i<5;i++){at('d'+i+'a','landed-semi',rect(-125+i*25,60,8.5,13),8.6);at('d'+i+'b','landed-semi',rect(-116.5+i*25,60,8.5,13),8.6)}for(let i=0;i<6;i++)at('b'+i,'bungalow',rect(20+i*28,58,14+(i%3)*2,12+(i%2)*3),8.4);
    at('e1','school',rect(-220,130,70,12),15.5);at('e2','factory',rect(-130,125,60,30),24);at('e3','warehouse',rect(-55,125,60,36),12);at('e4','carpark',rect(25,125,62,32),18);at('e5','mall',rect(105,125,60,40),24);at('e6','hospital',rect(185,125,50,20),36);
    at('f1','transport',rect(-220,185,120,22),17);at('f2','worship',rect(-80,185,16,26),11,{kind:'church'});at('f3','worship',rect(-50,185,22,18),8,{kind:'temple'});at('f4','worship',rect(-10,185,24,24),10,{kind:'mosque'});at('f5','civic',rect(30,185,40,22),19);at('f6','farm',rect(90,185,40,16),5)}
  const m=facadeMaterial();if(packed){const o=unpack(pack(list,'facade')!,m,-256,-256);c.root.add(o)}else for(const g of list)c.batch.add(g,m,0xffffff,{x:-256,z:-256});void area}
