import {bayBounds,bayMargin} from './survey';
import type {AreaModule,Pt} from '../../core/types';import {paced} from '../../core/pace';
import {buildEast,EAST_PAINT,EAST_REPLACES,HELIX_LINE} from './east';import {gardenTree} from './east/grove';import {buildWest,WEST_FACADES,WEST_PAINT,WEST_REPLACES} from './west';import {TOWER_REPLACES,TOWER_FACADES,buildTowers} from '../raffles/towers';
import {PEOPLE} from './people';import {dress} from './dress';import {christmas,spectra} from './season';import {boats} from './boats';import {bay} from './bay';
/* Marina Bay. The pattern for every area: hand-made landmarks in their own files, then `dress` adds names, planting,
   furniture and life. Positions are in the downtown coordinate frame. */
const PROMENADE:Pt[]=[[135,296],[192,220],[256,100],[283,66],[316,32],[325,8],[364,-74],[425,-139],[473,-142]];
const HELIX:Pt[]=HELIX_LINE;
const NORTH:Pt[]=[[480,-434],[511,-474],[471,-489],[470,-498],[400,-502],[250,-509],[157,-513],[183,-430],[60,-437],[4,-444],[-114,-443],[-133,-429]];
const WEST:Pt[]=[[-133,-429],[-175,-360],[-186,-300],[-176,-222],[-152,-223.5],[-176,-213],[-179.5,-197],[-177,-178],[-181.5,-152],[-190,-125],[-220,-30]];
const GARDENS:Pt[]=[[425,-139],[515,-139],[517,-129],[523,-128],[552,-136],[561,-133],[601,-120],[616,-120],[629,-110],[632,-91],[635,-106],[642,-105],[660,-91],[727,-73],[867,-36],[867,-11]];
export const area:AreaModule={id:'marinabay',name:'Marina Bay',skyline:true,region:'downtown',bounds:bayBounds,margin:bayMargin,wild:(x,z,why)=>why==='road'||why==='park'&&gardenTree(x,z),
  spawn:{x:256,z:100,heading:Math.atan2(-450-256,-(380-100)),pitch:.05},
  routes:[{name:'Marina Bay Sands to the Helix',pts:PROMENADE},{name:'Helix Bridge',pts:HELIX},{name:'Raffles Avenue to the Esplanade',pts:NORTH},{name:'Jubilee Bridge to the Merlion and One Fullerton',pts:WEST},{name:'Towards Gardens by the Bay',pts:GARDENS}],
  shots:[{id:'mbs-across-bay',pos:[-219,4,-2],look:[520,90,150],tod:17.2,landmark:'mbs'},{id:'merlion',pos:[-165,4.7,-178],look:[-120,12,-480],tod:10,landmark:'merlion'},{id:'helix-inside',pos:[467,9,-134],look:[505,9,-215],tod:16.5,landmark:'helix'},{id:'helix-towers',pos:[499,10,-361],look:[520,75,60],tod:9.5,landmark:'helix'},{id:'skyline',pos:[251,3.7,71],look:[-470,80,190],tod:18.6,landmark:'cbd'},{id:'apple',pos:[229,3.7,153],look:[175,8,185],tod:17.4,landmark:'apple'},{id:'mbs-night',pos:[-219,4,-2],look:[520,90,150],tod:20.5,landmark:'mbs'},{id:'esplanade',pos:[-169,8,-373],look:[-90,15,-480],tod:16.5,landmark:'esplanade'}],
  landmarks:[
    {id:'mbs',name:'Marina Bay Sands',x:520,z:140,r:150,blurb:'Three hotel towers of 55 storeys share one roof, 340 metres long.'},
    {id:'artscience',name:'ArtScience Museum',x:363,z:-118,r:60,blurb:'Ten fingers, one round hole. Rain falls through the middle into a pool.'},
    {id:'helix',name:'Helix Bridge',x:505,z:-285,r:60,blurb:'Two steel spirals wound in opposite directions, like DNA.'},
    {id:'esplanade',name:'Esplanade',x:-60,z:-500,r:80,blurb:'Theatres on the Bay. Everyone calls it the durian.'},
    {id:'merlion',name:'The Merlion',x:-167,z:-197,r:35,blurb:'8.6 metres tall. It moved here from the river mouth in 2002.'},
    {id:'fullerton',name:'The Fullerton Hotel',x:-326,z:-134,r:60,blurb:'Opened in 1928. It was once the General Post Office.'},
    {id:'supertrees',name:'Supertree Grove',x:880,z:335,r:80,blurb:'Steel trees up to 50 metres tall, planted all the way up.'},
    {id:'flyer',name:'Singapore Flyer',x:793,z:-488,r:90,blurb:'A 165 metre wheel. One turn takes about half an hour.'}],
  npcs:PEOPLE,replaces:[...EAST_REPLACES,...WEST_REPLACES,...TOWER_REPLACES],facades:{...TOWER_FACADES,...WEST_FACADES},paint:[...EAST_PAINT,...WEST_PAINT],
  build:c=>paced('bay',[()=>buildEast(c),()=>buildWest(c),()=>buildTowers(c),()=>dress(c),()=>christmas(c),()=>spectra(c),()=>boats(c),()=>bay(c)])};
