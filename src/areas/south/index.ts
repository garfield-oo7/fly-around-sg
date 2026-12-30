import type {AreaModule,Ctx,GroundKind,Pt} from '../../core/types';
import {CASEMATE_FACE} from '../../island/silosoGuns';
import {STALLS,ecpPaint,clearings,creekWild,ecpWild,offPads,harbourPaint,ring,seafoodPaint,sentosaWild} from './hints';
/** The southern shore on foot: East Coast Park, Sentosa, HarbourFront, Labrador Park. In island metres, like the landmarks, and loaded the same way. */
const place=(id:string,name:string,b:[number,number,number,number],load:()=>Promise<(c:Ctx)=>void|Promise<void>>,o:{replaces?:string[];wild?:(x:number,z:number)=>boolean;paint?:{kind:GroundKind;poly:Pt[]}[];facades?:AreaModule['facades'];groundTiles?:AreaModule['groundTiles']}={}):AreaModule=>({id:'south-'+id,name,region:'downtown',bounds:{x0:b[0],z0:b[1],x1:b[2],z1:b[3]},spawn:{x:(b[0]+b[2])/2,z:(b[1]+b[3])/2,heading:0},routes:[],shots:[],landmarks:[],npcs:[],...o,build:async c=>{await(await load())(c)}});
const byBeacon=ring([[-5636,2438,9],[-5663,2501,12]]);
export const southS:AreaModule[]=[
  place('ecp','East Coast Park',[8600,-2700,9700,-2215],()=>import('./eastcoast').then(m=>m.beach),{wild:ecpWild,paint:ecpPaint,groundTiles:[[19,-6],[20,-6]]}),
  place('bedok-jetty','Bedok Jetty',[9455,-2600,9632,-2222],()=>import('./eastcoast').then(m=>m.jetty),{replaces:['w174718033','w181555650','w693944486','w693944487','w693944488','w693944489']}),
  place('food-village','East Coast Lagoon Food Village',[8740,-2475,8860,-2368],()=>import('./eastcoast').then(m=>m.village),{replaces:STALLS}),
  place('palawan','Palawan Beach',[-4100,3860,-3690,4170],()=>import('./sentosa').then(m=>m.palawan),{replaces:['w163201852','w42067600','w689911760','w689911755'],wild:sentosaWild,groundTiles:[[-7,8]]}),
  place('siloso','Siloso Beach',[-5190,3210,-4340,3740],()=>import('./sentosa').then(m=>m.siloso),{wild:sentosaWild}),
  place('tanjong','Tanjong Beach',[-3600,4140,-3080,4560],()=>import('./sentosa').then(m=>m.tanjong),{wild:sentosaWild}),
  place('skywalk','Fort Siloso Skywalk',[-5230,2900,-5010,3000],()=>import('./sentosa').then(m=>m.skywalk),{replaces:['w689102103','w689102105','w689102097'],facades:CASEMATE_FACE}),
  place('labrador','Labrador Park promenade',[-6110,2000,-5440,2540],()=>import('./labrador').then(m=>m.promenade),{wild:(x,z)=>byBeacon(x,z)&&offPads(x,z),replaces:['w395925495']}),
  place('fort','Labrador Battery',[-5920,1995,-5780,2205],()=>import('./labrador').then(m=>m.fort),{wild:clearings}),
  place('labrador-jetty','Labrador Jetty',[-6305,2000,-6120,2165],()=>import('./labrador').then(m=>m.jetty),{replaces:['w499503921','w827755147','w827755148','w827755149','w1065747427','w996012038']}),
  place('chermin','Bukit Chermin Boardwalk',[-5475,2050,-5080,2240],()=>import('./labrador').then(m=>m.chermin),{replaces:['w184304759','w753458053']}),
  place('creek','Berlayer Creek',[-5985,1420,-5430,2155],()=>import('./labrador').then(m=>m.creek),{wild:creekWild,replaces:['w690979400']}),
  place('monorail','Sentosa Express',[-4290,2180,-3560,3775],()=>import('./harbour').then(m=>m.monorail),{replaces:['w116818121','w116818062','w482333280']}),
  place('boardwalk','Sentosa Boardwalk',[-3665,2420,-3590,2890],()=>import('./harbour').then(m=>m.boardwalk),{replaces:['w428878459','w688904146','w688904131','w688904132','w165365233','w688904147','w688904148','w1329663760','w1329663763']}),
  place('vivo-front','VivoCity waterfront',[-3955,2230,-3600,2450],()=>import('./harbour').then(m=>m.promenade),{paint:harbourPaint}),
  place('ferry','HarbourFront ferry piers',[-4075,2430,-3990,2510],()=>import('./harbour').then(m=>m.ferry),{replaces:['w1529989585','w1529989587','w1529989589']}),
  place('keppel-bridge','Keppel Bay Bridge',[-4780,2265,-4555,2380],()=>import('./keppel').then(m=>m.bridge)),
  place('interchange','HarbourFront bus interchange',[-4165,1955,-4025,2060],()=>import('./keppel').then(m=>m.interchange),{replaces:['w47418841'],wild:ring([[-4110,1985,24],[-4085,2003,24],[-4055,2025,24]])}),
  place('seafood','East Coast Seafood Centre',[8165,-2300,8340,-2185],()=>import('./keppel').then(m=>m.seafood),{replaces:['w97575918','w97575919'],paint:seafoodPaint}),
];
