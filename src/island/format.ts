import {lakeDeck} from './dragonflyLake';
import {fitBukitBatok,onBukitCanal} from './bukitBatok';
import {batokTrails} from './batokTrails';
import {clementiWays} from './clementiBridges';
import {jurongTownHallWays} from './jurongTownHallBridge';
import {timahWays} from './timahBridges';
import {sumangLamps} from './sumangBridge';
import {batokCanal} from './batokCanal';
import {dewWays} from './dewCrossing';
import {pandanDecks} from './pandanJunction';
import {pangSuaDecks} from './pangSuaNorth';
import {kingAlbertWays} from './kingAlbertBridge';
import {telokBlangahWays} from './telokBlangahBridge';
import {siglapWays} from './siglapBridge';
import {avenueFiveWays} from './avenueFive';
import {whampoaCTE} from './whampoa';
import {jurongEastFlyover,tohGuan} from './jurong';
import {bridgeClips} from './bridgeClips';
import {fitBuildingLinks} from './buildingLinks';
import {bridgePassages} from './bridgePassages';
import {mandaiSupports} from './mandaiSupports';
import {mandaiWalk} from './mandaiWalk';
import {pasirRisWalks} from './pasirRisWalks';
import {prunusFork} from './prunus';
import {hampsteadWalk} from './hampsteadWalk';
import {berlayerTrails} from './berlayerTrails';
import {labradorPaths} from './labradorPaths';
import {lowerPeirceTrails} from './lowerPeirceTrails';
import {tampinesGreen} from './tampinesGreen';
import {railCrossings} from './railCorridor';
import {hindhedeWays} from './hindhedeSpan';
import {bukitTimahHikes} from './bukitTimahHikes';
import {imbiahWalks} from './imbiahWalks';
import {silosoGuns} from './silosoGuns';
import {woodlandsLink} from './woodlandsLink';
import {woodlandsStation} from './woodlandsStation';
import {causewayPorch} from './causewayPorch';
import {buonaVistaStreet} from './buonaVistaCut';
import {bulohWalks} from './bulohWalks';
import {changiWalk} from './changiWalk';
import {changiBayWays} from './changiBay';
import {murnane} from './murnane';
import {southernTrails} from './southernTrails';
import {kentRidgeWalks} from './kentRidgeWalks';
import {noordinRoad} from './noordinRoad';
import {kusuHalls} from './southernIsles';
import {botanicWalks} from './botanicWalks';
import {centralParkWalks} from './centralParkWalks';
import {kranjiSpan} from './kranjiSpan';
import {stagmontWays} from './stagmontBridge';
import {rifleRangeWays} from './rifleRangeUnderpass';
import {chantekWays} from './chantekUnderpass';
import {subwayShelters,subwayWays} from './pedestrianSubway';
import {yishunWays} from './yishunTower';
import {bidadariWays} from './bidadariBridge';
import {upperPeirce} from './upperPeirce';
import {chestnutHikes} from './chestnutHikes';
import {heritageTrail} from './punggolHeritage';
import {punggolConnector} from './punggolConnector';
import {zhenghuaTrails} from './zhenghuaTrails';
import {sengkangWays} from './sengkangPark';
import {geraldBuangkok} from './geraldBuangkok';
import {jettyWalk} from './northWetlands';
import {gekPohWays} from './gekPohBridge';
import {coneyWalks} from './coneyWalks';
import {coastalConnector} from './coastalConnector';
import {bukitTimahWays} from './bukitTimahStairs';
import {jurongTrails} from './jurongTrails';
import {lowerSeletar} from './lowerSeletar';
import {lorongHalus} from './lorongHalus';
import {tampinesCrossing,simeiCrossing,bedokCanal,canalDecks} from './bedokPIE';
import {centroid,dist,inPoly,offsetLine} from '../core/geo';import type {Building,Pt,RegionData,Road,Zone,TerrainData} from '../core/types';
import shores from './shores.json';
const sizes:Record<string,number>=shores.sizes,inland=new Set(shores.inland);
/* The tile files described in docs/island-data.md, turned back into the map shapes the builders use. Everything comes out in
   metres from the tile's own north-west corner, so numbers stay small and exact on every part of the island. */
type Ring=number[];
export interface RawTile{v:number;i:number;j:number;b?:any[];r?:any[];rd?:{p:Ring;H?:Ring[]}[];a?:any[];land:0|1|{p:Ring;H?:Ring[]}[];t?:number[];kerb?:Ring[];lane?:Ring[];arrow?:number[];lamp?:number[];lane2?:Ring[];arrow2?:number[];lamp2?:number[];rail?:Ring[];guard?:Ring[];wall?:Ring[];foot?:Ring[];cross?:Ring[];bus?:number[];bollard?:number[];link?:Ring[];over?:{p:Ring;h:number;s?:number;ends?:[boolean,boolean];line?:Pt[]}[];via?:{k:string;p:Ring;y:number[]}[]}
export interface Index{origin:[number,number];tiles:[number,number,...number[]][];terrain:{x0:number;z0:number;cell:number;nx:number;nz:number};places?:{n:string;x:number;z:number;k:string}[];sources?:any}
export const EDGE=96;
export const ring=(r:Ring):Pt[]=>{const o:Pt[]=[];for(let i=0;i+1<r.length;i+=2)o.push([r[i]/10,r[i+1]/10]);return o};
/** Works estates the map leaves blank (scripts/island/zones.py), by tile. Their land becomes works ground, and buildings the survey could only
    guess at, the ones with no use of their own, become factories, stores and sheds. */
export type Zones=Record<string,Ring[]>;
const GUESS=/^(misc|bungalow|landed-terrace|landed-semi|condo|office|glass)$/;
export function worksKind(z:Ring[]|undefined,f:string|undefined,p:ArrayLike<number>,h:number,ox=0,oz=0):string|undefined{if(!z||f&&!GUESS.test(f))return;let x=0,y=0,a=0;const n=p.length;for(let i=0,j=n-2;i<n;j=i,i+=2){x+=p[i];y+=p[i+1];a+=p[j]*p[i+1]-p[i]*p[j+1]}x=x*2/n+ox;y=y*2/n+oz;a=Math.abs(a)/200;
  for(const r of z){let c=false;for(let i=0,j=r.length-2;i<r.length;j=i,i+=2)if(r[i+1]>y!==r[j+1]>y&&x<(r[j]-r[i])*(y-r[i+1])/(r[j+1]-r[i+1])+r[i])c=!c;if(c)return a<150?'farm':a>3000&&h<16||a>1200&&h<9?'warehouse':'factory'}}
export function zoned(t:RawTile,z:Ring[]|undefined){if(!z)return;(t.a??=[]).unshift(...z.map((p,i)=>({id:'zone'+i,k:'industrial',p})));for(const b of t.b??[])if(b.k==='yes'){const f=worksKind(z,b.f,b.p,b.h);if(f)b.f=f}}
const holes=(h?:Ring[])=>h?.length?{holes:h.map(ring)}:{};
// Shared deck heights in metres, keyed by the survey's decimetre coordinates
// in tile -14_-1. Ease the two ramp merges and the crossings into the pavement.
const portsdownGrade:Record<string,number>={
  '1632,332':21.25,'1676,373':21.05,'1721,413':20.85,'1758,445':20.62,
  '1795,477':20.4,'1851,523':20.6,'1908,569':20.9,'1964,615':21.2,
  '2005,613':21.45,'2021,661':21.3,'2048,121':21.8,
  '1728,82':22.8,'1768,78':22.6,'1832,60':22.35,
  '1588,126':22.42,'1625,194':21.85,'1697,260':20.75,'1753,379':20.58,'1785,345':20.15,
  '1821,378':20.05,'1826,444':20.15,'1857,411':19.85,'1901,365':19.2
};
// Heights in metres at the path mouths, 14 cm above the bank, rounded to cm.
// A missing end keeps its survey height. The branch at 24.7 meets another deck.
const inlandEnds:Record<string,[number?,number?]>={
  w830631315:[37.27],w392188419:[,20.34],w993263100:[,30.86],
  w993440187:[20.35,20.27],w993440191:[20.26,20.23],w993440192:[20.35,20.30],
  w993440194:[20.36,20.35],w993440197:[20.40,20.36],w993440198:[20.30,20.36],
  w993440200:[20.29,20.30],w1105534411:[20.37,20.32],
  w1052026594:[3.10],w1052026595:[,1.96],w829250534:[1.81],w1334010266:[,1.25],
  w29075906:[2.75],w533079240:[18.23,18.10],w1322432084:[5.23],
  w1364036083:[24.70],w1144796282:[19.52],w51815880:[,15.36],
  w278100842:[5.54],w531555779:[9.16],w932700694:[2.98]
};
function inlandGrade({id,pts,y}:Road){
  if(!y)return;
  // MacRitchie Nature Trail needs a level landing under the upper grating.
  if(id==='w842398482'&&pts.length===3){
    // Thirty-four timber treads rise 17 cm each. Give each riser 6 cm
    // of run so the same strip carries both the boards and the walker.
    const [x,z]=pts[0],end=pts[2],dx=end[0]-x,dz=end[1]-z;
    const bottom=15.83,top=y[2],n=34;
    const at=(u:number):Pt=>[x+dx*u,z+dz*u];
    pts.length=y.length=1;
    y[0]=bottom;
    for(let k=1;k<=n;k++){
      const u=.85*k/n;
      pts.push(at(u-.006),at(u));
      y.push(y[y.length-1],bottom+(top-bottom)*k/n)
    }
    pts.push(end);y.push(top);
    return
  }
  const ends=inlandEnds[id];if(!ends)return;
  // The lake walk's first level span enters the next tile's margin
  // before its second vertex. Its cut must share the new 3.1 m height.
  if(id==='w1052026594'&&pts[0][0]===-16&&pts[0][1]===182)y[0]=y[1];
  // Ignore other ends clipped at the 16 m margin. The same real
  // endpoint can occur on both sides of a seam, including outside the tile.
  const last=pts.length-1;
  for(const [side,h] of ends.entries()){
    if(h===undefined)continue;
    const start=side?last:0,stop=side?0:last,step=side?-1:1;
    if(pts[start].some(v=>v===-16||v===528))continue;
    // Taper at 12% toward the original profile. Mud Experience climbs
    // straight to the shared 5 m platform to avoid a steeper final pitch.
    const raise=h>y[start];
    const slope=id==='w829250534'?(y[last]-h)/dist(pts[0],pts[last]):.12;
    let run=0;
    for(let k=start;k!==stop;k+=step){
      if(k!==start)run+=dist(pts[k],pts[k-step]);
      y[k]=raise?Math.max(y[k],h-slope*run):Math.min(y[k],h+slope*run)
    }
  }
}
export function toRegion(t:RawTile):RegionData{const S=512+EDGE,box:Pt[]=[[-EDGE,S],[S,S],[S,-EDGE],[-EDGE,-EDGE]];
  const buildings:Building[]=(t.b??[]).map(b=>({id:b.id,kind:b.k,poly:ring(b.p),...holes(b.H),passage:b.passage??bridgePassages[b.id],h:b.h,minH:b.m??0,levels:b.l,hSource:b.s,colour:b.c,parent:b.pr,partsOnly:!!b.po,name:b.n,f:b.f,no:b.no}));
  steps(buildings);podiums(buildings);uses(buildings);
  subwayWays(t.i,t.j,t.r);
  const roads:Road[]=(t.r??[]).map(r=>({id:r.id,cls:r.k,pts:ring(r.p),width:r.w,lanes:r.ln,oneway:!!r.ow,bridge:!!r.br,tunnel:!!r.tn,layer:r.ly,surface:r.sf,name:r.n,walk:r.bk,y:r.y?.map((v:number)=>v/10)}));
  if(t.j===-13&&(t.i===-25||t.i===-24))jurongEastFlyover(t,roads);
  if(t.i===-24&&(t.j===-13||t.j===-12))tohGuan(t,roads);
  if(t.i===-30&&t.j===-13)for(const r of roads){
    // The local water plane is 3.7 m above datum. Carry both sides of
    // Yuan Ching Road across Sungei Lanchar to the raised south bank.
    if(r.id==='w146660824'&&r.y?.length===5)r.y=[5.1,4.84,4.53,4.25,4.03];
    if(r.id==='w482047362'&&r.y?.length===5)r.y=[4.03,4.25,4.53,4.84,5.1]
  }
  bridgeClips(t.i,t.j,roads);
  if(t.i===-6&&t.j===-18){
    // Restore both shared nodes on the walk to the upper garden. Only
    // the length over the drop-off is elevated. The garden is at 14.81 m.
    for(const r of roads){
      if(r.id==='w586854343'&&r.pts.length===4){
        roads.push({...r,id:r.id+'-garden',pts:[[125,345.63],...r.pts.slice(1)]});
        r.pts=[r.pts[0],[132.2,327.5],[129.3,334.8],[125,345.63]];
        r.bridge=true;r.width=1.8;r.y=[14.7,14.7,14.7,14.81]
      }
      if(r.id==='w599997560'){r.bridge=true;r.width=1.8;r.y=[14.65,14.7]}
      if(r.id==='w586854389'){
        r.pts=[r.pts[0],r.pts[1],[137.4,331]];
        r.bridge=true;r.width=1.8;r.y=[14.7,14.7,14.7]
      }
    }
  }
  fitBuildingLinks(t.i,t.j,roads);
  if(t.i===-18&&t.j===-8){
    if(t.lamp)for(let k=0;k<t.lamp.length;k+=2){
      if(t.lamp[k]===1184&&t.lamp[k+1]===2279){t.lamp[k]=1199;t.lamp[k+1]=2309}
      // Keep the Ulu Pandan Road column outside the footbridge return.
      if(t.lamp[k]===356&&t.lamp[k+1]===2290){t.lamp[k]=336;t.lamp[k+1]=2302}
    }
  }
  if(t.i===-23&&t.j===-9)for(const r of roads)if(r.id==='w900570487'){
    for(const p of r.pts)if(p[0]===275.8||p[0]===278.8)p[0]+=.21
  }
  // Lorong 8 Toa Payoh. Seat the lamp beside the south landing.
  if(t.i===0&&t.j===-13&&t.lamp)for(let n=0;n<t.lamp.length;n+=2){
    if(t.lamp[n]===1590&&t.lamp[n+1]===3701){t.lamp[n]=1620;t.lamp[n+1]=3770}
  }
  // Bedok Park Connector has its own railings above the canal.
  if(t.i===17&&t.j===-12){
    t.rail=t.rail?.filter(p=>p.join()!=='1217,1330,1247,1359,1696,904,1693,869'&&
      p.join()!=='1864,1026,1835,1033,1384,1489,1378,1523')
  }
  // Keep the three bollards at the Park Connector entry, off the road deck.
  if(t.i===-22&&t.j===-14&&t.bollard){
    const p=t.bollard;
    for(let i=0;i<p.length;i+=2){
      if(p[i]===2501&&p[i+1]===1176)p.splice(i,2,2512,1141);
      if(p[i]===2517&&p[i+1]===1190)p.splice(i,2,2528,1155);
      if(p[i]===2534&&p[i+1]===1202)p.splice(i,2,2544,1170)
    }
  }
  // The two Bukit Panjang walks share node 4280178567. Keep the overlapping
  // halves of the three slabs level before the ramp descends to the west.
  if(t.i===-21&&t.j===-21)for(const r of roads){
    if(r.id==='w428901641'&&r.y){
      r.pts.splice(5,1,[394,475.44],[392.1,475.9],[390.2,476.2]);
      r.y.splice(5,1,19.4,19.4,19.4)
    }
    if(r.id==='w428901642'&&r.y){
      r.pts.splice(2,0,[391.82,474]);
      r.y=[19.8,19.65,19.4,19.4]
    }
  }
  // International Road. Register the narrow divider and lane stripes to the
  // two carriageways, which sit 1.6 m south of the linework over the canal.
  if(t.i===-33&&t.j===-10&&roads.some(r=>r.id==='w452645234')){
    for(const line of t.kerb??[]){
      if(line[0]===0&&line[1]===3878&&line[8]===776)
        line.splice(9,5,3912,929,3923,1140,3920);
      if(line[0]===1403&&line[1]===3923&&line[2]===1178)
        line.splice(3,5,3927,949,3929,821,3921)
    }
    const stripes=new Map((t.lane2??[]).map(q=>[q.join(),q]));
    for(const line of t.lane??[]){
      const id=String(line[0])+line[1]+'_'+line[2];
      if(id==='B0_3983'&&(line[5]===871||line[5]===766))
        line.splice(5,line.length-5,766,3956,871,3961,1049,3963,1190,3961,1336,3952,1410,3955);
      else if(id==='B982_3875'||id==='B982_3889')line.splice(2,3,3889,886,3881);
      else if(id==='C1382_3867'&&line[5]===1155)line.splice(6,3,3885,981,3889);
      else continue;
      stripes.set(line.join(),line)
    }
    t.lane2=[...stripes.values()]
  }
  // Put the lamp on that divider instead of in the eastbound bus lane.
  if(t.i===-33&&t.j===-10&&t.lamp)for(let n=0;n<t.lamp.length;n+=2){
    if(t.lamp[n]===1009&&t.lamp[n+1]===3911){
      t.lamp.splice(n,2);
      (t.lamp2??=[]).push(1009,3925);
      break
    }
  }
  // Keep both overlapping sidewalk edges just below the asphalt.
  if(t.i===-33&&t.j===-10)for(const r of roads){
    if(r.id==='w905298949'&&r.y?.length===5){
      r.y=[6.25,6.65,6.96,7.07,7.27]
    }
    if(r.id==='w766639833'&&r.y?.length===5){
      r.y=[6.31,6.64,6.95,7.16,7.27]
    }
  }
  // The surveyed lamp stands in the Punggol Park Connector deck. Keep it on the bank.
  if(t.i===4&&t.j===-21&&t.lamp)for(let i=0;i<t.lamp.length;i+=2){
    if(t.lamp[i]===2444&&t.lamp[i+1]===2007){t.lamp[i]=2405;t.lamp[i+1]=1962}
  }
  if(t.i===19&&t.j===-13)simeiCrossing(t,roads);
  if(t.i===20&&t.j===-13)tampinesCrossing(t,roads);
  if(bedokCanal(t.i,t.j)&&roads.some(r=>r.id==='w160613151'))canalDecks(t,roads);
  if(t.i===1&&(t.j===-11||t.j===-10))whampoaCTE(t,roads);
  // Fit the deck tops to the approaches before deriving lanes, rails and collision.
  if(t.i===-3&&t.j===-17||t.i===-20&&t.j===-34||t.i===14&&t.j===-22||t.i===4&&t.j===-21)for(const r of roads){
    // Follow the mapped pavement between the canal rail and the road parapet.
    if(r.id==='w166530735'&&r.pts[0][0]===245.6&&r.pts[0][1]===181.4)r.pts[0][0]=245.05;
    if(!r.bridge||!r.y)continue;
    if(r.id==='w37372198'&&r.y.length===6)r.y=[7.36,8.1,8.85,9.6,10.34,10.72];
    if(r.id==='w1231418836'&&r.y.length===5)r.y=[8.15,7.75,7.10,6.45,5.84];
    if(r.id==='w1454691051'&&r.y.length===24)r.y.splice(20,4,9.15,9.62,10.32,10.57);
    if(r.id==='w464206328'&&r.y.length===7){
      r.pts[5][0]=244.65;r.pts[6][0]=245.05;
      r.y=[4.31,4.18,4.2,4.2,4,3.6,3.1]
    }
  }
  // Bef How Sun Rd. The mapped steps start in traffic and cut through
  // retaining wall 2100. Join the pavement to the driveway in the rail gap.
  if(t.i===5&&(t.j===-14||t.j===-13)){
    const z=t.j===-14?512:0;
    for(const r of roads){
      if(r.id==='w880458815')r.pts=[[294.86,z-8.09],[294,z-7.45]];
      if(r.id==='w880033875')r.pts=[[294,z-7.45],[292.4,z-6.25]];
      if(r.id==='w880033874')r.pts=[[292.4,z-6.25],[287.13,z-2.3]]
    }
  }
  // Keep both clips of the Mandai boardwalk and meet Tiger Bridge at 37.5 m.
  if((t.i===-16||t.i===-17)&&(t.j===-27||t.j===-28))for(const r of roads){
    if(r.id==='w1364036127'){
      r.walk=1;
      if(r.y?.[0]===37.4)r.y[0]=36.3
    }
    if(r.id==='w1364036082'){r.walk=1;r.y=[35.9,36.4,37,37.5]}
  }
  // The off-tile stub of Kelong Walk otherwise suppresses its south span.
  if(t.i===25&&(t.j===-23||t.j===-24))for(const r of roads)
    if(r.id==='w174982317'||r.id==='w1184814909')r.walk=1;
  // Carry the approach from the dry bank across the shoreline on both tiles.
  if(t.j===-24&&(t.i===25||t.i===26)){
    const route=roads.find(r=>r.id==='w1117543963');
    // The bank it leaves is graded in towpaths.json. These heights clear it, as each tile lifts a deck by the ground it knows, and they must agree.
    const line=[[13318.25,-11793.85,5.8],[13317.2,-11794.2,5.8],[13316,-11795.7,5.81],[13315.2,-11796.7,5.58],[13314,-11798.2,5.25],
      [13311,-11799.4,4.75],[13306.4,-11799,4.1],[13303.4,-11797,3.65],[13296.5,-11787.8,2.5],
      [13295,-11784.9,2.2],[13292.8,-11784,2.2],[13290,-11784.9,2.2]];
    if(route)roads.push({...route,id:route.id+'-deck',bridge:true,walk:1,
      pts:line.map(([x,z])=>[x-t.i*512,z-t.j*512]),y:line.map(p=>p[2])})
  }
  changiWalk(t.i,t.j,roads,buildings);
  changiBayWays(t,roads);
  mandaiSupports(t.i,t.j,buildings);
  mandaiWalk(t.i,t.j,roads);
  for(const r of roads)if(r.walk)inlandGrade(r);
  prunusFork(t.i,t.j,roads);
  hampsteadWalk(t.i,t.j,roads);
  berlayerTrails(t.i,t.j,roads);
  labradorPaths(t.i,t.j,roads);
  lowerPeirceTrails(t.i,t.j,roads);
  tampinesGreen(t,roads);
  railCrossings(t,roads);
  hindhedeWays(t.i,t.j,roads);
  bukitTimahHikes(t,roads);
  imbiahWalks(t.i,t.j,roads,buildings);
  silosoGuns(t.i,t.j,buildings);
  woodlandsLink(t.i,t.j,buildings);
  woodlandsStation(t,buildings);
  causewayPorch(t.i,t.j,buildings);
  buonaVistaStreet(t,roads);
  kranjiSpan(t,roads);
  stagmontWays(t,roads);
  rifleRangeWays(t,roads);
  chantekWays(t,roads);
  yishunWays(t,roads);
  bidadariWays(t,roads);
  bulohWalks(t.i,t.j,roads,buildings);
  murnane(t.i,t.j,roads);
  southernTrails(t.i,t.j,roads,buildings);
  kentRidgeWalks(t,roads);
  kusuHalls(t.i,t.j,buildings);
  subwayShelters(t.i,t.j,buildings);
  botanicWalks(t,roads,buildings);
  centralParkWalks(t,roads);
  upperPeirce(t.i,t.j,roads);
  chestnutHikes(t,roads,buildings);
  heritageTrail(t);
  punggolConnector(t);
  sumangLamps(t);
  zhenghuaTrails(t.i,t.j,roads);
  sengkangWays(t,roads);
  geraldBuangkok(t,roads);
  gekPohWays(t.i,t.j,roads);
  batokTrails(t,buildings);
  clementiWays(t,roads);
  jurongTownHallWays(t,roads);
  timahWays(t,roads);
  batokCanal(t.i,t.j,roads);
  dewWays(t,roads);
  pandanDecks(t.i,t.j,roads);
  pangSuaDecks(t.i,t.j,roads);
  telokBlangahWays(t,roads);
  kingAlbertWays(t,roads,buildings);
  siglapWays(t,roads);
  avenueFiveWays(t,roads);
  jettyWalk(t.i,t.j,roads);
  coneyWalks(t.i,t.j,roads);
  coastalConnector(t,roads,buildings);
  bukitTimahWays(t,roads,buildings);
  jurongTrails(t.i,t.j,roads,buildings);
  lowerSeletar(t,roads);
  lorongHalus(t,roads,buildings);
  pasirRisWalks(t.i,t.j,roads,buildings);
  lakeDeck(t.i,t.j,roads);
  // Kusu's pond ring and all three arms meet at the same elevation.
  if(t.i===0&&t.j===13)for(const r of roads){
    if(r.id==='w321281257')r.y=r.pts.map(()=>3);
    if(r.id==='w321281260')r.y=[2.25,2.65,3,3,3,3,3];
    if(r.id==='w321281261')r.y=[2.8,3,3,3];
    if(r.id==='w321281256')r.y=[3,3,3,3,3,2.85,2.6]
  }
  if(t.i===-5&&t.j===15||t.i===29&&t.j===-27)for(const r of roads){
    // Big Sister's Island. The boardwalk lies level over the sea, and both ends rise to meet their footways at 1 in 12.
    if(t.i===-5&&t.j===15&&r.id==='w1185796669'&&r.y){
      r.pts.unshift([76.4,197.65]);
      r.pts.push([187.8,60.7],[190.6,61.35]);
      let run=0;const from=r.pts.map((p,k)=>run+=k?dist(r.pts[k-1],p):0);
      r.y=from.map(s=>Math.max(1.2,4.85-.076*s,2.4-.07*(run-s)))
    }
    // Chek Jawa. Keep the coastal walk and its mangrove branch at the
    // offshore deck height. The walk builder lifts them clear of the banks.
    if(t.i===29&&t.j===-27&&r.y){
      if(r.id==='w54725341')r.y=r.y.map(y=>Math.min(y,1.2));
      if(r.id==='w54725349'&&r.pts[0][1]<0)r.y=r.y.map((y,k)=>r.pts[k][1]>16?1.2:y)
    }
  }
  // The two clipped copies, moving traffic and all decks at a node share its grade.
  if(t.i===-14&&(t.j===-1||t.j===-2))for(const r of roads)if(r.y){
    for(const [k,[x,z]] of r.pts.entries()){
      const h=portsdownGrade[Math.round(10*x)+','+Math.round(10*(z+(t.j+1)*512))];
      if(h!==undefined)r.y[k]=h
    }
  }
  // Keep the two concrete walks between the hedge and the Pelton Canal rail.
  // Match the clipped copies at z=-4608 and x=3072.
  if((t.i===6&&(t.j===-9||t.j===-10))||(t.i===5&&t.j===-9))for(const r of roads){
    const p=r.pts;
    if(r.id==='w1445787348'&&p.length===14)p.splice(1,12,...offsetLine(p,1.05).slice(1,13));
    if(r.id!=='w541401092')continue;
    const offset=offsetLine(p,1.05);
    if(t.j===-10&&p.length===5)p.splice(2,3,offsetLine(p,.48)[2],offset[3],[111.24,512],offset[4]);
    if(t.i===6&&t.j===-9&&p.length===16)r.pts=[offset[0],[111.24,0],...offset.slice(1,15),[0,305.46],offset[15]];
    if(t.i===5&&p.length===12)p.splice(0,3,offset[0],offset[1],[512,305.46],offset[2])
  }
  // Along Bedok canal the paving runs inland of the lamps and corner planter.
  // Share the two bends in world metres so the four clips paint one line.
  if((t.i===16||t.i===17)&&(t.j===-13||t.j===-12))for(const r of roads){
    if(r.id!=='w533482280')continue;
    const local=(x:number,z:number):Pt=>[x-t.i*512,z-t.j*512];
    const west=8638.5,east=8794.3,north=-6220.1,south=-6065.7;
    const bank=(x:number)=>local(x,north+(south-north)*(x-west)/(east-west));
    if(t.i===16&&t.j===-13&&r.pts.length===8){
      r.pts.splice(5,3,local(8443.7,-6415.3),bank(west),bank(8720))
    }else if(t.i===17&&t.j===-12&&r.pts.length===4){
      r.pts.splice(0,3,bank(8704),bank(east),local(8812.1,-6042.8))
    }else if(r.pts.length===2)r.pts=[bank(8688),bank(8736)]
  }
  const areas=(t.a??[]).map(a=>({id:a.id,kind:a.k,poly:ring(a.p),...holes(a.H),sourceArea:sizes[a.id],inlandSand:a.k==='sand'&&inland.has(a.id),...(a.y===undefined?{}:{y:a.y/10})})) as Zone[];
  const asphalt=t.rd?.map(q=>({poly:ring(q.p),...holes(q.H)}));
  if(onBukitCanal(t.i,t.j))fitBukitBatok(t,roads,areas,asphalt);
  noordinRoad(t.i,t.j,roads,asphalt);
  return{id:'downtown',origin:{lat:1.285,lon:103.856},bounds:{x0:-EDGE,z0:-EDGE,x1:S,z1:S},source:{osm_base:'',fetched:'',licence:''},buildings,roads,areas,land:t.land===1?[{poly:box}]:t.land===0?[]:t.land.map(l=>({poly:ring(l.p),...holes(l.H)})),lines:[],trees:[],points:[],asphalt}}
const size=(p:Pt[])=>{let s=0;for(let i=0,j=p.length-1;i<p.length;j=i++)s+=p[j][0]*p[i][1]-p[i][0]*p[j][1];return Math.abs(s/2)};
/** Flats that step down are mapped as an outline with one height and a part for each step. Where the parts reach the outline's height,
    the outline only fills the gaps between them, so it drops to the lowest step and stops hiding the rest. */
function steps(list:Building[]){const kids=new Map<string,Building[]>();for(const b of list)if(b.parent)kids.set(b.parent,[...kids.get(b.parent)??[],b]);
  for(const b of list){const k=kids.get(b.id);if(!k||k.length<3||b.partsOnly||b.kind!=='apartments'||k.some(x=>x.minH>0)||Math.max(...k.map(x=>x.h))<b.h)continue;
    if(k.reduce((s,x)=>s+size(x.poly),0)>.55*size(b.poly))b.h=Math.min(b.h,...k.map(x=>x.h))}}
/** A shopping centre with towers on its roof is sometimes mapped with the height of the towers, so its roof hangs in the air round their
    necks. A broad base much taller than the foot of what stands on it comes down to that foot. A real tower that only carries a small part
    lower down keeps its height, and so does a height worked out from a count of floors. */
function podiums(list:Building[]){for(const b of list){if(b.h<30||b.minH>1||b.partsOnly||b.hSource==='l')continue;const a=size(b.poly);if(a<2500)continue;let foot=1e9,top=0,on=0;
  for(const q of list){if(q===b||q.minH<2.5||q.minH>34||q.h-q.minH<6||Math.abs(q.poly[0][0]-b.poly[0][0])>400||Math.abs(q.poly[0][1]-b.poly[0][1])>400)continue;const s=size(q.poly);if(s<.032*a&&s<500||s>=a)continue;const[x,z]=centroid(q.poly);if(!inPoly(x,z,b.poly))continue;foot=Math.min(foot,q.minH);top=Math.max(top,q.h);on+=s}
  if(b.h>foot+12&&(top>=.9*b.h||a>4500&&(top>=.6*b.h||on>.3*a))){b.was=b.h;b.h=Math.max(6,foot)}}}
/** Tall flats that the survey filed under offices or shops, because they stand over some, are still flats. And a two-storey row of shops in an
    estate is not a slab of flats on columns. */
function uses(list:Building[]){for(const b of list)if(/^hdb/.test(b.f??'')&&/^(commercial|retail|civic|public)$/.test(b.kind)&&b.h-b.minH<13)b.f='misc';else if(b.h-b.minH>18&&/^(apartments?|residential|dormitory)$/.test(b.kind)&&/^(office|mall|misc|glass|civic)$/.test(b.f??''))b.f='condo'}
/** Whole-island terrain, seen from one tile's corner. */
export const localTerrain=(T:TerrainData,i:number,j:number):TerrainData=>({...T,x0:T.x0-i*512,z0:T.z0-j*512});
export async function unzip(r:Response){if(!r.ok)throw new Error(`${r.status} for ${r.url}`);return unpackFile(await r.arrayBuffer())}
export async function unpackFile(b:ArrayBuffer){
  const u=new Uint8Array(b);
  // Some servers unpack .gz on the way out. Look at the first bytes instead of trusting headers.
  if(u[0]!==0x1f||u[1]!==0x8b)return b;return new Response(new Blob([b]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer()}
