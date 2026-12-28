import {sites} from '../../landmarks/sites';
import type {AreaModule,Ctx,GroundKind,Pt} from '../../core/types';
import {lm} from '../../landmarks';import {marinaSouth} from '../marinasouth';import {civic} from '../civic';
import {band,kerb,off,PARTS,TALL,street,wall,type Sample} from './map';import type {Facade} from '../../kit/buildings';
/* The town streets people know, at eye level. One entry per place, in the same list as the landmarks. Facades and ground paint are read
   once when the island starts, so they live here and not in the lazy files. */
type More={facades?:Record<string,Partial<Facade>>;paint?:{kind:GroundKind;poly:Pt[]}[];routes?:AreaModule['routes']};
const town=(id:string,name:string,x:number,z:number,r:number|[number,number],load:()=>Promise<{build(c:Ctx):void}>,o:NonNullable<Parameters<typeof lm>[7]>&More&{replaces?:string[]}={}):AreaModule=>({...lm('town-'+id,name,x,z,r,o.replaces??[],load,o),facades:o.facades as AreaModule['facades'],paint:o.paint,routes:o.routes??[]});
/** Granite from the kerb to the shop fronts, both sides. */
const pavement=(L:Sample[],most:number)=>[-1,1].flatMap(e=>band(L,q=>{const k=kerb(q,e),w=wall(q,e);return k>15||w<k+1.5?null:[e*(k+.35),e*Math.min(w-.2,k+most)]})).map(poly=>({kind:'granite' as const,poly}));
const O=street('orchard');
const ORCHARD_FACES:Record<string,Partial<Facade>>={w41889999:{wall:0xc2c6c8,glass:0x3f4e57},w172521292:{wall:0x3c3f42,glass:0x1c2429},w52236347:{wall:0x6f7a80,glass:0x4d666f},w172518496:{wall:0xdedfda,glass:0x54707a},w172518492:{wall:0xc9c0ae,glass:0x39484e}};
// Ids and paint for places whose models load later. Kept as plain lists so the models stay out of the first download.
const whole=(n:string,kind:GroundKind='granite',most=9)=>band(street(n),q=>[-Math.min(q[5],most)+.1,Math.min(q[6],most)-.1]).map(poly=>({kind,poly}));
// The map gives this row between Pagoda and Temple Streets a height of 1 m, and calls three of its neighbours flats. All are three-storey shophouses.
// Paint as the photos show it, after years of sun: the strong colours chalky, the whites gone cream.
const LOW:Record<string,number>={w172768820:0xdcd2b8,w172769279:0xc9906a,w172769496:0xe2dccb,w172769616:0xa3b2ab,w172768628:0xdcc496,w172768669:0xe6e1d4,w172768715:0x767b7c,w172768754:0xa14a64,w172769460:0xe0d5b0,w172769475:0xe5dcc0,w172769499:0xb4c8a6};
const LOW_ROW=Object.fromEntries(Object.entries(LOW).map(([id,wall])=>[id,{h:11.2,as:'shophouse',wall}]));
// More of Chinatown's shophouses that the map tags as flats, semi-detached houses or bungalows: Pagoda Street, Club Street, and the row by Hong Lim.
/** Towers the map calls a mall or gives stone fronts, and are all glass: Guoco Tower, Keppel South Central. Maxwell Food Centre is one low hall, not a 20 m block. */
const allGlass=(ids:string[],wall:number,glass:number)=>Object.fromEntries(ids.map(id=>[id,{type:'tower' as const,style:'glass' as const,wall,glass,bay:1.5,floorH:4.1,ground:7}]));
const NAMED:Record<string,Partial<Facade>>={...allGlass(['w393100845','w393100848','w393100850'],0xb4bec2,0x4f7288),...allGlass(['w1228196509','w1228196512'],0xc6cecf,0x5b7f8a),w47298639:{h:9,as:'civic',wall:0xe9e2d0,accent:0xa85f43}};
const TAGGED=Object.fromEntries('w172768739 w172768772 w172768791 w172768792 w172768810 w172768836 w172768986 w172769049 w172769102 w172769129 w172769162 w172769180 w172769202 w172769218 w172769534 w172904435 w172270418 w172904491 w172904494 w172904495 w172904496 w172904497 w172904498 w172904499 w172904506 w172904509 w172904566 w172904580 w172904588 w172904604 w172904618 w172904646 w172904670'.split(' ').map(id=>[id,{h:10.6,as:'shophouse'}]));
// Whole rows the survey drew as single blocks: the north side of Pagoda Street behind the mosque, the corner of South Bridge Road, and both sides of the block past the temple.
const PAINT=[0xd9ceb0,0xa9b9ae,0xc99a7e,0xdcd6c6,0xb9a7a0,0xcdb98a,0x9fb0b8,0xc4b3a4,0xd8c7a4,0xa7876f],hs=[10.8,11.3,10.5,11,10.7];
const ROWS:Record<string,Partial<Facade>>={
  w504562059:{rows:[{a:[-1187.7,231.9],b:[-1227.4,209],depth:8.6,n:8,h:hs,wall:PAINT}]},
  w479156287:{rows:[{a:[-1154.6,225.8],b:[-1165.4,242.7],depth:11,n:3,h:[10.4,10.9,10.4],wall:[0xdcd2ba,0xa8b5ab,0xcfae84]},{a:[-1175.5,238.9],b:[-1187.7,231.9],depth:8.6,n:2,h:[10.9,10.5],wall:[0xc9a089,0xd9d3c2]}]},
  w692228306:{rows:[{a:[-1183.2,273],b:[-1197.1,297.2],depth:13,n:5,h:[11.2,10.8,11.4,10.8,11.2],wall:[0xd6cdb6,0xb7a08e,0x9fb1a9,0xd9c8a0,0xc2b9ac]},{a:[-1208.4,290.9],b:[-1254.4,265.2],depth:9,n:9,h:hs,wall:PAINT.slice(3)}]},
  w47298566:{rows:[{a:[-1225,223.7],b:[-1238.2,216.7],depth:-20,n:3,h:[10.9,11.3,10.7],wall:[0xc8b08e,0xd9d5c8,0x9db0a6]},{a:[-1254.4,265.2],b:[-1262.7,260.3],depth:20,n:2,h:[10.8,11.1],wall:[0xcfa58c,0xd8d0bb]}]},
  w692228327:{h:7.4,as:'shophouse',wall:0xd5cbb2}};
// Clarke Quay's riverside godowns and shophouses are two and three storeys in sweet-shop colours. The survey calls them offices.
const QUAY=Object.fromEntries(([['w172597222',0xdcb0b8,8.6],['w172597223',0xdcc48e,11],['w172597225',0x8fb6a8,10],['w172597226',0xd6a083,11],['w172597227',0xa9bccb,11],['w45070947',0xc99a86,12],['r9573321',0xd9bd94,12],['w45098752',0xbb8a78,13]] as [string,number,number][]).map(([id,wall,h])=>[id,{wall,h,as:'shophouse',lit:.713}]));
// The Central, across the river: blue glass towers on a pale podium.
const CENTRAL={w325903782:{style:'glass',wall:0x7f9db3,glass:0x35658c},w325903783:{style:'glass',wall:0x7f9db3,glass:0x35658c},w325903784:{style:'glass',wall:0x8aa3b5,glass:0x44708f},w699168484:{wall:0xc9d0d3},w1075237479:{wall:0xc9d0d3}} as Record<string,Partial<Facade>>;
export const townS:AreaModule[]=[
  marinaSouth,civic,
  ...PARTS.map((p,i)=>town('orchard-'+p.id,'Orchard Road',p.c[0],p.c[1],[(p.x[1]-p.x[0])/2,190],()=>import('./orchard').then(m=>({build:(c:Ctx)=>m.orchard(c,i)})),i?{}:{facades:ORCHARD_FACES,paint:pavement(O,11)})),
  town('chinatown','Chinatown',-1300,245,[95,160],()=>import('./chinatown').then(m=>({build:m.streets})),{paint:['pagoda','trengganu','smith','sago'].flatMap(n=>whole(n,'paving')),facades:{...LOW_ROW,w47298646:{wall:0xcdb897,accent:0x9c3a2c},w172769422:{wall:0xe9e2cf,accent:0x1f7a52},w172769151:{wall:0xe9e2cf,accent:0x1f7a52},w172768620:{wall:0xcf946a}}}),
  town('chinatown-complex','Chinatown Complex',-1378,330,[24,46],()=>import('./chinatown').then(m=>({build:m.complex})),{clear:26}),
  town('peoples-park',"People\u2019s Park Complex",...sites['town-peoples-park'],()=>import('./chinatown').then(m=>({build:m.ppc})),{replaces:['w326926558'],facades:{w699177556:{style:'blank',wall:0x985548,glass:0x2c3634,floorH:5,bay:4,ground:5},w44414589:{style:'blank',wall:0x98362d,glass:0x2c3634,floorH:5,bay:4,ground:5}}}),
  town('keong-saik','Keong Saik Road',-1590,506,14,()=>import('./chinatown').then(m=>({build:m.keong})),{replaces:['w172769221','w172769205'],clear:14}),
  town('little-india','Little India',-520,-2345,[118,100],()=>import('./littleindia').then(m=>({build:m.streets})),{lane:{p:street('buffalo').filter(q=>q[5]>8.5&&q[5]<14).map(q=>off(q,-8)),w:6},paint:[...whole('campbell','paving'),...band(street('buffalo'),q=>q[5]>8.5&&q[5]<14?[-q[5]+.2,-q[3]-.4]:null).map(poly=>({kind:'paving' as const,poly}))]}),
  town('tekka','Tekka Centre',-632,-2350,[54,72],()=>import('./littleindia').then(m=>({build:m.tekka})),{lane:{p:[[-652,-2312],[-632,-2292]],w:15},paint:[{kind:'paving',poly:[[-646,-2331],[-642,-2317],[-624,-2300],[-638,-2286],[-664,-2308],[-660,-2332]]}],facades:{w47198835:{wall:0xb5a8c2,accent:0xe0b040}}}),
  town('tan-teng-niah','House of Tan Teng Niah',-562,-2438,16,()=>import('./littleindia').then(m=>({build:m.ttn})),{replaces:['w178436852'],clear:20,paint:[{kind:'paving',poly:[[-572,-2458],[-556,-2470],[-538,-2452],[-551,-2436],[-564,-2422],[-582,-2436]]}]}),
  town('veeramakaliamman','Sri Veeramakaliamman Temple',-400,-2538,30,()=>import('./littleindia').then(m=>({build:m.veera})),{replaces:['w155991884','w1078263462'],clear:26,paint:[{kind:'paving',poly:[[-394,-2518],[-385,-2514],[-370,-2537],[-379,-2545]]}]}),
  town('perumal','Sri Srinivasa Perumal Temple',12,-3122,26,()=>import('./littleindia').then(m=>({build:m.perumal})),{replaces:['w454182405'],clear:22,lane:{p:[[31,-3116],[31,-3106]],w:3.5},paint:[{kind:'granite',poly:[[29,-3104],[38,-3107],[50,-3123],[34,-3146],[29,-3146]]}]}),
  town('bussorah','Bussorah Street',425,-1808,[60,82],()=>import('./glam').then(m=>({build:m.bussorah})),{lane:{p:street('bussorah').map(q=>[q[0],q[1]]),w:7},facades:Object.fromEntries(Object.entries(TALL).map(([id,h])=>[id,{h}]))}),
  town('south-bridge','South Bridge Road',-995,-28,[190,300],()=>import('./southbridge').then(m=>({build:m.southBridge})),{facades:{...TAGGED,...NAMED,...ROWS,w479156286:{h:7.9,as:'shophouse',wall:0xb9b7b4}}}),
  town('haji-lane','Haji Lane',333,-1758,[76,95],()=>import('./glam').then(m=>({build:m.haji}))),
  town('arab-street','Arab Street',323,-1821,[102,115],()=>import('./glam').then(m=>({build:m.arab}))),
  town('clarke-quay','Clarke Quay',-1165,-590,[80,115],()=>import('./river').then(m=>({build:m.clarke})),{replaces:['r9573322','r9573323'],facades:{...QUAY,...CENTRAL},paint:[...band(street('read').map(q=>[...q.slice(0,3),5,5,5,5] as unknown as Sample),()=>[-5,5]),...band(street('clarke').map(q=>[...q.slice(0,3),5,5,5,5] as unknown as Sample),()=>[-4.5,4.5])].map(poly=>({kind:'paving' as const,poly}))}),
  town('read-bridge','Read Bridge',-1212.5,-464,[10,34],()=>import('./river').then(m=>({build:m.read})),{replaces:['w170501882']}),
  town('elgin-bridge','Elgin Bridge',-745,-449.6,[24,34],()=>import('./elgin').then(m=>({build:m.elgin}))),
  town('boat-quay','Boat Quay',-600,-205,[150,140],()=>import('./river').then(m=>({build:m.boatquay}))),
  town('raffles-place','Raffles Place',-506,82,[40,70],()=>import('./raffles').then(m=>({build:m.square})),{replaces:['w106193387','w106193391'],clear:40,paint:[{kind:'granite',poly:[[-528,170],[-490,168],[-478,32],[-473,0],[-514,19]]},{kind:'grass',poly:[[-516.5,63],[-496.5,61.5],[-499,99],[-518.5,100.5]]}]}),
];
