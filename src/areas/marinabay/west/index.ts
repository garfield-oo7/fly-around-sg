import type {Ctx,FacadeSpec,GroundKind,Pt} from '../../../core/types';
import {slim} from './slim';import {paced} from '../../../core/pace';import {lampsOf} from './util';import {park} from './park';import {figure} from './merlion';import {fullerton} from './fullerton';import {BRIDGE_WAYS,anderson,cavenagh,esplanadeBridge,jubilee} from './bridges';import {esplanade} from './esplanade';import {NORTH_FACADES,NORTH_REPLACES,north,nsSquare} from './north';import {bayHotel,cliffordPier,customs,kiosk,oneFullerton,pavilion} from './quay';
/** North and west side of the bay, by hand: Merlion Park, the Fullerton buildings, the Esplanade, the bridges and the hotels beyond. */
export const WEST_REPLACES:string[]=['w46595395','w407926378','w407926385','r4039936',
  'w46595394','w251796138','w99348745','w395113920','w406900756','w184297025','w1223168029','w256163011','w256163012','w164881347',...BRIDGE_WAYS,...NORTH_REPLACES];
/** Facades for generated hotels and towers behind the north shore. */
export const WEST_FACADES:Record<string,Partial<FacadeSpec>>=NORTH_FACADES;
/** Merlion Park is paved. The map calls it a park, which would paint it as lawn. */
export const WEST_PAINT:{kind:GroundKind;poly:Pt[]}[]=[{kind:'granite',poly:[[-273.5,7.8],[-263.2,8.5],[-228.5,4.4],[-172.9,-151.1],[-167.8,-146.3],[-151.8,-178.6],[-160.5,-185.5],[-163.9,-217.3],[-153.8,-220.3],[-138.2,-206.7],[-130.5,-214.4],[-147.7,-230],[-209.4,-208],[-212,-186],[-211,-164],[-182.3,-156.5],[-234.1,-4.9],[-273.5,-5.3]]},
  // NS Square is still a building site on a concrete deck. West lays the earth and hardcore over it.
  {kind:'concrete',poly:[[186,-440],[186,-396],[212,-336],[255,-297],[310,-291],[464,-299],[468,-396],[459,-440],[469,-494],[191,-506]]}];
export const buildWest=(all:Ctx)=>slim(all,c=>paced('west',[()=>{lampsOf('merlion');figure()},()=>figure(.13),()=>park(c),()=>{lampsOf('fullerton');fullerton(c)},()=>oneFullerton(c),()=>pavilion(c),()=>cliffordPier(c),()=>customs(c),()=>bayHotel(c),()=>kiosk(c),()=>{lampsOf('bridges');jubilee(c)},()=>esplanadeBridge(c),()=>cavenagh(c),()=>anderson(c),()=>{lampsOf('theatre');esplanade(c)},()=>{lampsOf('walk');north(c)},()=>nsSquare(c)]));
