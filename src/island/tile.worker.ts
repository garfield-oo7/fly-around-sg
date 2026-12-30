import {unpack} from './packet';
import {immutableUntil} from './tileFiles';
import {onBukitCanal} from './bukitBatok';
import {bukitDrain,bukitPaths} from './bukitDrain';
import {roofLinks} from './roofLinks';
import {lanchar,lancharBanks,lining,sealDrain} from './lanchar';
import {bedokPIE,pieApproaches} from './bedokPIE';
import {bedokBridge,bedokSite,bedokWalk,bedokPaving,hasBedokPC} from './bedok';
import {hasOrd,ordBridge,ordLights,ordPaving,ordWays} from './ord';
import {inRailTruss,railTruss,railTrussDetail,railTrussOf} from './railTrusses';
import {footStrokes} from './foot-rims';
import {clearDeckHedges} from './hedges';
import {alignFootpaths,followRails} from './footpaths';
import {sixthAvenueOpenings} from './sixthAvenue';
import {angMoKioConnector} from './angMoKioConnector';
import {cityBank,cityDeck,cityPlaza} from './cityPlaza';
import {heights,surface} from './terrain';
import {fieldRoofs} from '../kit/courts';
import '../core/quick';import {noteSpills,takeSpills} from '../kit/spill';import * as T from 'three';
import type {Pt,RegionData,TerrainData,FacadeSpec} from '../core/types';
import {survey} from './surveys';
import {at as address,packedMap} from '../core/at';
import {FAR2,wantedSquare} from './farFile';
import {TileGround} from './rim';
import {queenswayLid,queenswaySoil} from './queenswayCut';
import {buonaVistaLid,buonaVistaSoil} from './buonaVistaCut';
import {hindhedeClear,hindhedeSpan} from './hindhedeSpan';
import {yishunClear,yishunTower} from './yishunTower';
import {punggolBank,punggolBridges,punggolClear,punggolUnder} from './punggolConnector';
import {bidadariBridge,bidadariClear,bidadariSoil} from './bidadariBridge';
import {ecoLink,ecoLinkLamps,ecoLinkNear,ecoLinkTile,ecoLinkTrees} from './ecoLink';
import {gekPohBridge,gekPohOwned} from './gekPohBridge';
import {sengkangOpenings,sengkangSteps,sengkangUnder} from './sengkangPark';
import {stagmontLid,stagmontPlanters,stagmontSoil} from './stagmontBridge';
import {lentorSoil,lentorUnderpass} from './lentorUnderpass';
import {pedestrianSubway,subwayFeet,subwaySoil} from './pedestrianSubway';
import {timahBridges,timahClear} from './timahBridges';
import {dewClear,dewCovers,dewCrossing,dewDeck} from './dewCrossing';
import {kingAlbertBridge,kingAlbertClear} from './kingAlbertBridge';
import {clementiBridges,clementiClear,clementiCovers} from './clementiBridges';
import {jurongTownHallBridge,jurongTownHallClear} from './jurongTownHallBridge';
import {telokBlangahBridge,telokBlangahClear,telokBlangahCovers} from './telokBlangahBridge';
import {siglapBridge,siglapClear,siglapCovers} from './siglapBridge';
import {lookoutBin} from './mandaiRoad';
import {seletarBrackets} from './seletarCut';
import {avenueFiveBridges,avenueFiveClear,avenueFiveCovers,avenueFivePaths} from './avenueFive';
import {changiBayPier} from './changiBay';
import {tampinesGirders} from './tampinesGreen';
import {cleared,type Clearings} from './clearings';
import {Ground,lakeside,type Paint} from '../core/ground';import {Batcher,prism} from '../core/batch';import {bridgeTop,buildRoads,isRoadDeck} from '../core/roads';import {buildBuildings,kindOf} from '../kit/buildings';import {setDropSmall} from '../kit/facepen';
import {GlowList,longPool} from '../core/glow';import {PolyIndex,along,box,clamp,dir,inPoly,mulberry,offsetLine} from '../core/geo';
import {bayfront} from './bayfront';
import {southAprons} from './marinaSouth';
import {clearDockApron,reservoirDocks} from './docks';
import {request} from '../core/request';
import {ubinJetty,ubinPier} from './ubinWalks';
import {sisterArrival,sisterPlaza} from './sisterArrival';
import {jettyBars,woodlandsJetty} from './northWetlands';
import {woodlandsHall} from './woodlandsStation';
import {jurongOpenings} from './jurongTrails';
import {adjoiningWalks,landings,bankProfile,portsdownDecks,guillemardHeight} from './landings';
import {isWalk,laid,lowerPeirce,over as overDeck,walkOpenings,walks} from './walks';import {softShore} from './strand';
import {pickTrees,offRoad,offPaving,offTransit,trailSpans} from './trees';import {buildFar,indexFar,type FarWindow} from './blocks';import {pack,unite,buffers,type Packed} from './pack';import {toRegion,localTerrain,unzip,unpackFile,ring,zoned,type RawTile,type Zones} from './format';import {millenia,milleniaWalk} from './millenia';
import {flight,amkBridge,amkPaving,bedokDetail,furnish,footbridges,RoadGrid,CAR,warmLamps,ownLamps,offShelters,stairSpace,pierObstacles} from './street';import {RoadMask} from './roadmask';import {chestnutUnder} from './chestnutHikes';import {rifleRangeUnder} from './rifleRangeUnderpass';import {chantekClear,chantekUnder} from './chantekUnderpass';import {heritageUnder} from './punggolHeritage';import {streetSurvey} from './keep';import {giveSigns,loadSigns} from './signs';import {YARDS} from './yards';import {eased,levelled} from './level';import {OPEN,pools} from './pools';import {lanes,sweptLanes} from './lanes';import {soil,pondShore} from '../kit/soil';import {frontYards} from '../kit/frontyard';import {attachNames,loadNames,doors} from '../kit/shopfronts';
import {hutFloors,spread} from '../kit/furniture';import type {Slab} from '../kit/slabs';import {deckLamps,deckMap,roadLamps} from './lamps';
import {drawFuel,fuelFloor,fuelLight,fuelShade,offFuel,stations,type Station} from './fuel';import {Pen} from './pen';import {drives,opened} from './entries';
import {halls} from '../kit/hawker';import {bedded,estateBase,estateNear,estatePaint,groomed,loadEstate,offCourts,site,walkLight,whole,type Site} from '../kit/estate';
/* One tile, off the main thread. `base` gives the buildings, ground heights, shore, light and trees of a tile. `near` adds what
   only shows close by: sharp ground paint, kerbs, markings, rails, lamps, bus stops and the walls that stop your feet. */
export type Ask={id:number;what:'init';terrain:TerrainData;skip:string[];facades:Record<string,Partial<FacadeSpec>>;paint:Paint[];/** 16 m squares without trees, as Working counts them */bare:Clearings;/** Phones only: tiles to remember, bytes of loose shapes to hold at most, and whether to emit shopfront micro-clutter. */cfg?:{hot:number;spill:number;small?:boolean;map?:boolean}}|{id:number;what:'signs';data:ArrayBuffer|null}|/** Takes the place of the list before it, so an empty one lets go of whatever was never used. No answer. */{id:number;what:'prefetch';urls:RequestTile[]}|{id:number;what:'retain';keys:string[]}|({id:number;what:'far';url:string}&Partial<FarWindow>)|{id:number;what:'base'|'near'|'rim';i:number;j:number;url:string;next?:RequestTile[]}|{id:number;what:'paint';i:number;j:number;url:string;q:number;n:number};
let paint:Paint[]=[],terrain:TerrainData,skip=new Set<string>(),bare:Clearings=new Map(),facades:Record<string,Partial<FacadeSpec>>={},HOT=10,SPILL=1/0;
let keepMap=false;
let asphalt:Record<string,string>|undefined,matched=true;
async function prebuiltRoads(){
  const r=await fetch(address('/island/asphalt.gz'));
  if(!r.ok||/no-store/.test(r.headers.get('cache-control')??''))return;
  return JSON.parse(new TextDecoder().decode(await unzip(r)))
}
interface Hot{names?:Awaited<ReturnType<typeof loadNames>>;signs?:Record<string,[number,string]>;packed?:ArrayBuffer;/** Trees as planted, once somebody has asked. */wood?:number[];raw:RawTile;d:RegionData;g:Ground;m:RoadMask;s:Site;fuel:Station[];seen:number;open:Pt[][];shops:number[]}
const cache=new Map<string,Promise<Hot>>();let clock=0;
let zones:Promise<Zones>|undefined;
const zonesOf=(url:string)=>zones??=request(url.replace(/\/island\/.*$/,'/island/zones.bin'),unzip,10000)
  .then(b=>JSON.parse(new TextDecoder().decode(b)) as Zones).catch(()=>({}));
// Only the current build's marked files have this policy. Older marks can serve new bytes at the same URL.
let far: {url:string;data:ReturnType<typeof indexFar>;until:number}|undefined;
let farRequest=0;
async function farData(url:string,windowed:boolean){
  const start=Date.now();
  if(windowed&&far?.url===url&&start<far.until)return far.data;
  far=undefined;
  const request=++farRequest,r=await fetch(url),data=indexFar(await unzip(r));
  // A slower response must not replace a newer selection. Never share a request before we know its policy.
  const until=immutableUntil(r,start);
  if(windowed&&request===farRequest&&until>Date.now())far={url,data,until};
  return data
}
declare const __FAR_SQUARES__:[string,number][];
declare const __FAR_ALL__:number;
const squares=typeof __FAR_SQUARES__==='undefined'?[]:__FAR_SQUARES__;
const farAll=typeof __FAR_ALL__==='undefined'?0:__FAR_ALL__;
async function readFar2(path:string,size:number,signal?:AbortSignal){
  const r=await fetch(path,signal?{signal}:undefined);
  if(/no-store/i.test(r.headers.get('cache-control')??''))throw new Error('Skyline version changed');
  const bytes=await unzip(r);
  if(bytes.byteLength!==size||bytes.byteLength<36||new DataView(bytes).getUint32(0)!==FAR2)throw new Error('Invalid FAR2 file '+path);
  return indexFar(bytes)
}
async function skyline(url:string,only?:FarWindow){
  const zones=zonesOf(url);
  if(only&&squares.length&&!(far?.url===url&&Date.now()<far.until)){
    const wanted=squares.filter(([key])=>wantedSquare(key,only));
    if(!wanted.length)return [];
    const stop=new AbortController();
    let files:ReturnType<typeof indexFar>[]|undefined;
    try{
      // The existing window decides both which files to fetch and which
      // meshes to build. Promise.all keeps the original square order.
      files=await Promise.all(wanted.map(async([key,size])=>{
        const data=await readFar2(new URL('far/'+key.replace(',','_')+'.gz',url).href,size,stop.signal);
        if(data.bins.size!==1||!data.bins.has(key))throw new Error('Wrong skyline square '+key);
        return data
      }));
    }catch{
      stop.abort()
      /* A missing square must not leave a hole. Use the whole file. */
    }
    if(files){
      const z=await zones;
      return files.flatMap(data=>buildFar(data,terrain,z))
    }
  }
  if(!only&&farAll){
    try{
      const data=await readFar2(new URL('far/all.gz',url).href,farAll);
      if(data.bins.size!==squares.length||squares.some(([key])=>!data.bins.has(key)))throw new Error('Wrong skyline squares');
      return buildFar(data,terrain,await zones)
    }catch{/* A missing bundle must not leave a hole. Use the whole file. */}
  }
  return buildFar(await farData(url,!!only),terrain,await zones,only)
}
/** Packed files fetched before their tile's turn. The tile takes its entry away with it. */
const early=new Map<string,Promise<ArrayBuffer>>();
let pfGen=0,packets=packedMap;
interface RequestTile{k:string;url:string;near?:boolean}
const reserve=new Set<string>();
function prefetch(urls:RequestTile[]){
  // Keep the player's street in the existing cache until the detail pass.
  // The empty prefetch at the end of opening restores ordinary LRU eviction.
  reserve.clear();
  for(const u of urls)if(u.near&&reserve.size<HOT)reserve.add(u.k);
  early.clear();
  asphalt=undefined;
  const gen=++pfGen,list=urls.filter(u=>!cache.has(u.k));
  if(!list.length)return;
  // A slow or missing pack must never hold up a tile. Use it only while
  // this same opening is active, on this build of the map.
  if(packedMap&&matched&&reserve.size)void prebuiltRoads().then(data=>{
    if(gen===pfGen)asphalt=data
  }).catch(()=>{});
  void zonesOf(list[0].url);
  let at=0;
  const pull=async()=>{
    while(gen===pfGen&&at<list.length&&matched&&(!packedMap||packets)){
      const {k,url}=list[at++];
      if(cache.has(k)||early.has(k))continue;
      const data=tileBytes(url,'low',packedMap);
      early.set(k,data);
      // A failed low-priority request gets another chance on demand.
      await data.catch(()=>{})
    }
  };
  // Marina Bay covers 4 x 4 tiles. Request its streets in two waves
  // to avoid queuing the final tiles behind large texture downloads.
  // Other arrivals keep a shorter queue in case the player turns away.
  const parallel=reserve.size?8:3;
  for(let n=0;n<Math.min(parallel,list.length);n++)void pull()}
// Keep only the next packed files. A change of direction cancels unused
// reads. The whole bundle must still be current when demand takes it.
const packetUrl=(url:string)=>url.replace('/island/t/','/island/t2/');
function prepare(url:string){
  const stop=new AbortController();
  // A stalled low-priority request must give demand a chance to retry
  // well inside the landing wait, even after hot() has claimed it.
  const timeout=setTimeout(()=>stop.abort(),2000);
  let until=Infinity;
  const read=async(path:string)=>{
    const start=Date.now(),r=await fetch(path,{priority:'low',signal:stop.signal});
    if(!r.ok){missingPacket(r);throw new Error('Prefetch failed')}
    until=Math.min(until,immutableUntil(r,start));
    if(!(until>Date.now())){
      changed();
      throw new Error('Prefetch version changed')
    }
    return r
  };
  const files=read(packetUrl(url)).then(r=>r.arrayBuffer())
    .catch(()=>{stop.abort();return null})
    .finally(()=>clearTimeout(timeout));
  return {stop,files,current:()=>matched&&!stop.signal.aborted&&until>Date.now()}
}
const ahead=new Map<string,ReturnType<typeof prepare>>();
function retain(keys:string[]){
  for(const [k,entry]of ahead)if(!keys.includes(k)){
    entry.stop.abort();ahead.delete(k)
  }
}
function changed(){matched=false;early.clear();retain([])}
function missingPacket(response:Response){
  if(response.status===404||response.status===410){
    // A rollback may leave an old tab asking for files the server lacks.
    packets=false;
    early.clear();
    retain([])
  }
}
function following(next:RequestTile[]){
  retain(next.map(u=>u.k));
  if(packets&&matched)for(const {k,url}of next)
    if(!cache.has(k)&&!ahead.has(k))ahead.set(k,prepare(url))
}
async function tileBytes(url:string,priority:RequestPriority='auto',packet=false){
  const path=packet?packetUrl(url):url;
  // Leave room within the 30 s arrival wait to fall back to the source tile
  // even when both a speculative read and the first packet stall.
  return request(path,async response=>{
    if(!response.ok){
      if(packet)missingPacket(response);
      throw new Error(response.status+' for '+path)
    }
    if(packedMap&&/no-store/i.test(response.headers.get('cache-control')??''))changed();
    return response.arrayBuffer()
  },priority==='low'?3500:packet?7000:10000,priority)
}
// Store compressed bytes until a tile is needed. Reject stale prefetches,
// but use a fresh response on demand even when it says not to cache it.
async function street(i:number,j:number,url:string,ready?:ArrayBuffer){
  if(packets){
    try{
      const bytes=(matched?ready:undefined)??await tileBytes(url,'auto',true);
      const packet=unpack(new Uint8Array(await unpackFile(bytes)));
      if(packet.raw.i!==i||packet.raw.j!==j)throw new Error('Wrong street tile');
      return {...packet,bytes}
    }catch{
      // One damaged response or network hiccup only costs this square.
      // Its source tile and optional layers still have the original URLs.
    }
  }
  const [bytes,e,shops]=await Promise.all([
    !packedMap&&ready?ready:tileBytes(url),loadEstate(url),loadNames(url)
  ]);
  const raw=JSON.parse(new TextDecoder().decode(await unpackFile(bytes))) as RawTile;
  // An absent legacy side file could be a transient failure. Retry it on
  // the detail pass. A null name list in a packet is definitive.
  return {raw,e,names:shops??undefined,bytes}
}
function hot(i:number,j:number,url:string){
  const k=i+'_'+j;
  let h=cache.get(k);
  if(!h){
    const own=early.get(k),next=ahead.get(k);
    early.delete(k);ahead.delete(k);
    h=(async()=>{
    const files=next&&matched?await next.files:null;
    const ready=files&&next?.current()?files:await own?.catch(()=>undefined);
    const [{raw,e,names,bytes},z,table]=await Promise.all([street(i,j,url,ready),zonesOf(url),survey(i,j)]);
    const u=new Uint8Array(bytes);
    avenueFivePaths(raw);avenueFiveCovers(e,i,j);lookoutBin(e,i,j);
    const packed=keepMap&&u[0]===0x1f&&u[1]===0x8b?bytes:undefined;
    zoned(raw,z[k]);alignFootpaths(raw);angMoKioConnector(raw);cityBank(raw);clementiCovers(e,i,j);telokBlangahCovers(e,i,j);siglapCovers(e,i,j);dewCovers(e,i,j);
    // The estate layer roofs the north stair of bridge 56070 at ground level, across its foot.
    if(i===-12&&j===-34){const n=e.w?.length;e.w=e.w?.filter(q=>q.join()!=='12,182,1359,185,1366,106,1402');if(e.w?.length!==n)e.cut=(e.cut??0)+9.4}
    const d=toRegion(raw);ubinPier(i,j,d);lancharBanks(raw,d);/* A pier built by hand brings its own deck. */d.areas=d.areas.filter(a=>a.kind!=='pier'||!skip.has(a.id));pools(d);{/* Before anything reads the lamps: typical ones join the surveyed. */const l=deckLamps(raw,d),r=roadLamps(raw,d,i*512,j*512);if(l.length)(raw as any).lamp2=[...(raw as any).lamp2??[],...l];if(r.length)raw.lamp=[...raw.lamp??[],...r]}const yard=streetSurvey(raw,d);whole(d,e);attachNames(d.buildings,names);const open=halls(d.buildings),shops=doors(d.buildings);d.buildings.forEach(b=>{delete(b as any).signs});const T0=localTerrain(terrain,i,j),L0=levelled(T0,d,i*512,j*512),m=new RoadMask(raw,d,yard,matched?asphalt?.[k]:undefined),fuel=stations(d,i,j,m),g=new TileGround(mend(d,i*512,j*512),eased(L0,bedded(T0,L0,d,open),d),[...estatePaint(raw,d),...fuelFloor(fuel),...paint.filter(p=>p.poly.some(q=>q[0]>i*512-60&&q[0]<i*512+572&&q[1]>j*512-60&&q[1]<j*512+572)).map(p=>({kind:p.kind,poly:p.poly.map(q=>[q[0]-i*512,q[1]-j*512] as Pt)}))],8,town(raw)?'open':'grass');
    if(i===-6&&j===-18){
      const canopy=d.buildings.find(b=>b.id==='w596193755');
      if(canopy)canopy.kind='roof';
      // Only the western wing of the underground car park is exposed.
      // Follow its courtyard and return at the clubhouse entrance. The
      // surveyed terrace already carries the garden above the rest.
      const garage=d.buildings.find(b=>b.id==='r8285727');
      if(garage?.poly.length===43&&garage.holes?.length===5){
        garage.poly=[...garage.poly.slice(21),[96,359.4],[96,353],[93.4,350.9],[93.8,347]];
        garage.holes=[garage.holes[4]]
      }
    }
    if(hasBedokPC(i,j,d,skip))bedokSite(raw,g);
    if(bedokPIE(i,j))pieApproaches(i,j,d.roads);
    if(!unjoined)g.join(i,j,table.rims);
    if(raw.foot?.length){g.paths=raw.foot.map(ring);g.pathStrokes=footStrokes(i,j,g.paths,table.paths)}
    if(g.pathStrokes)followRails(i,j,g.pathStrokes);
    g.verges=i*512>-22600&&i*512<-12500&&j*512>-1000&&j*512<6000;if(m.any)g.asphalt=(s,x,z,n)=>m.paint(s,x,z,n);g.under=[...chestnutUnder(i,j),...sengkangUnder(i,j),...heritageUnder(i,j),...punggolUnder(i,j),...rifleRangeUnder(i,j),...chantekUnder(i,j)];{const W=drives(d.roads),F=drives(d.roads,true),P=fuel.flatMap(f=>f.ways);for(const q of['kerb','rail','guard'] as const)(raw as any)[q]=opened(raw[q],/* No path leads through a crash barrier at grade. */q==='guard'?W:F,P,q==='kerb'?(raw as any).low=new Set<string>():undefined,q==='kerb'?g:undefined)}const s=site(raw,d,g,m,e);s.skip=skip;(raw as any).own=ownLamps(raw,d,spread(s).lamps.flatMap(q=>[q[0],q[1]]),yard?.bus,yard?.yard?.map(ring));return{packed,raw,d,g,m,s,fuel,open,shops,names,signs:table.signs,seen:0}})();cache.set(k,h);h.catch(()=>cache.delete(k));/* About 5 MB each, in every worker. The next job for a tile lands in this worker one time in six, so a long memory hardly pays. */for(const key of cache.keys()){
      if(cache.size<=HOT)break;
      if(!reserve.has(key))cache.delete(key)
    }}else{cache.delete(k);cache.set(k,h)}void clock++;return h}
/** Which park a point lies in, as a number for its shelters to share a look. */
function parkOf(d:RegionData){const A=d.areas.filter(a=>/^(park|garden|wood|forest|nature_reserve|scrub|wetland)$/.test(a.kind)).map(a=>({a,b:box(a.poly)})).sort((p,q)=>+(q.a.kind==='park')-+(p.a.kind==='park'));return(x:number,z:number)=>{const h=A.find(({a,b})=>x>b.x0&&x<b.x1&&z>b.z0&&z<b.z1&&inPoly(x,z,a.poly));return h&&[...h.a.id].reduce((n,c)=>n*31+c.charCodeAt(0)>>>0,7)}}
/** Heights and kinds the survey got wrong, corrected by hand beside a building's colours. */
function mend(d:RegionData,ox:number,oz:number){for(const b of d.buildings){const f=facades[b.id];if(f?.h)b.h=f.h;if(f?.as)b.f=f.as}
  d.buildings=d.buildings.flatMap(b=>{const R=facades[b.id]?.rows;if(!R||skip.has(b.id))return[b];return R.flatMap((r,q)=>{const L=Math.hypot(r.b[0]-r.a[0],r.b[1]-r.a[1]),ux=(r.b[0]-r.a[0])/L,uz=(r.b[1]-r.a[1])/L,at=(t:number,w:number):Pt=>[r.a[0]+ux*t-uz*w-ox,r.a[1]+uz*t+ux*w-oz];
    return Array.from({length:r.n},(_,k)=>{const t0=k*L/r.n,t1=(k+1)*L/r.n,id=`${b.id}~${q}${k}`,p=[at(t0,0),at(t1,0),at(t1,r.depth),at(t0,r.depth)];facades[id]={h:r.h[k%r.h.length],wall:r.wall[k%r.wall.length]};return{...b,id,name:undefined,holes:undefined,parent:undefined,poly:r.depth>0?p:p.reverse(),h:r.h[k%r.h.length],f:'shophouse'}})})});return d}
/** Dense districts are paved between the buildings, the rest is grass. */
function town(raw:RawTile){let a=0;for(const b of raw.b??[]){let s=0;for(let i=0,j=b.p.length-2;i<b.p.length;j=i,i+=2)s+=b.p[j]*b.p[i+1]-b.p[i]*b.p[j+1];if((b.h??0)>14||/shop|retail|commercial|office/.test(b.k))a+=Math.abs(s)/200}return a>(raw.foot?.length?90000:42000)}
/** Notes down walls and floors so the main thread can put them in its own world. */
class Notes{owner='';list:any[]=[];addWall(...a:any[]){this.list.push(['addWall',...a])}addPoly(...a:any[]){this.list.push(['addPoly',...a])}addRail(...a:any[]){this.list.push(['addRail',...a])}addPost(...a:any[]){this.list.push(['addPost',...a])}addSurface(p:Pt[],y:unknown,...args:unknown[]){if(typeof y==='number')this.list.push(['addSurface',p,y,...args])}addStrip(...a:any[]){this.list.push(['addStrip',...a])}}
/** The small things of shopfronts stay in squares of 48 m, so the page draws only those near the camera and before it. */
const SMALL=new T.Material();SMALL.name='facade-small';
class Bins{root=new T.Group();/** Packed already, because the loose pieces had grown too many: Chinatown's close by were 400 MB. */private full=new Map<string,Packed[]>();
  b=new Batcher(this.root,true,SPILL,(n,cast,l,bin)=>{const p=pack(l,n,cast);if(!p)return;const k=(n===SMALL.name?bin:n+'|'+cast)+'|'+p.step;(this.full.get(k)??this.full.set(k,[]).get(k)!).push(p)});
  out(cast=true):Packed[]{if(SPILL<1/0){this.b.spill(true);const l=[...this.full.values()].map(unite);this.full.clear();return l}this.b.flush();const by=new Map<string,T.BufferGeometry[]>();this.root.children.forEach(o=>{const m=o as T.Mesh,n=(m.material as T.Material).name,k=(n===SMALL.name?n+'|'+by.size:n)+'|'+(m.castShadow?1:0);(by.get(k)??by.set(k,[]).get(k)!).push(m.geometry)});this.root.clear();return[...by].map(([k,l])=>pack(l,k.split('|')[0],cast&&k.endsWith('1'))).filter(Boolean) as Packed[]}}
/** Buildings are drawn plain from afar. `near` brings the version with real balconies, corridors and ledges. */
const dumb={owner:'',addPoly(){},addWall(){},addRail(){},addPost(){},addSurface(){},addStrip(){}};
const planted=(h:Hot,i:number,j:number)=>h.wood??=dry(offFuel(offShelters(offCourts(h.s,offTransit(offPaving(offRoad(pickTrees(h.raw,h.d,h.g,i,j),h.m),h.m,h.d,h.g),i,j)),h.raw,h.d,h.m),h.fuel),h.d);
/** No trees where a marsh turned out to be open water. */
const dry=(t:number[],d:RegionData)=>{const L=d.areas.filter(a=>OPEN[a.id]||lanchar(a));return L.length?t.filter((_,k)=>{const o=k-k%6;return!L.some(a=>inPoly(t[o],t[o+1],a.poly))}):t};
// East Coast channels and lakes, Kekek and Petai. Bigger lakes already have a shore mask.
const OPEN_WATER=new Set(['w590399913','r19547619-0','r19547619-1','w798271603','w97575366','w22803779','w22803780','w54710402','w54717647']);
// At Neram Streams the pond mask crosses both paths. Share the exact
// surface and grade with the vegetation pass, including the north ramp.
function neramCrossings(d:RegionData){
  const spans:{line:Pt[];W:number;ys:number[];col:number}[]=[];
  if(!d.areas.some(a=>a.id==='r10004084'))return spans;
  const cycle=d.roads.find(r=>r.id==='w722269777');
  const path=d.roads.find(r=>r.id==='w975334415');
  const link=d.roads.find(r=>r.id==='w974682962');
  const top=3.18;
  function span(line:Pt[],width:number,col:number,start=top){
    // Allow one centimetre per edge for packed vertex rounding.
    spans.push({line,W:width/2+.01,ys:line.map((_,k)=>k?top:start),col})
  }
  if(cycle&&cycle.pts[11]?.[1]===90.4&&cycle.pts[23]?.[1]===216.6){
    const p=cycle.pts,w=cycle.width,b:Pt=[415.55,89.48];
    span([[413.3,84.88],b],w,0x696667,2.8);
    span([b,p[11],p[12]],w,0x696667);
    span([[424.43,126],p[15],p[16],p[17],[423.52,142]],w,0x696667);
    span([[418.47,160],p[20],[409.83,180]],w,0x696667);
    span([[406.65,208],p[23],[407.35,220]],w,0x696667)
  }
  if(path&&link&&link.pts.length>1&&path.pts[4]?.[1]===41.1&&path.pts.at(-1)?.[1]===63.7&&link.pts[0][1]===63.7)
    span([...path.pts.slice(4),link.pts[1]],path.width,0xb9aea0);
  return spans
}
async function base(i:number,j:number,url:string,part:(p:{water?:Ground['ponds'];H:Float32Array;S:Float32Array;B:Uint8Array})=>void){const H0=await hot(i,j,url),{raw,d,g,s,m:mask}=H0;const bins=new Bins(),notes=new Notes();
  if(i===7&&j===-7){const pen=new Pen();cityPlaza(d,pen,notes as any);pen.flush(bins.b)}
  if(i===-5&&j===-19&&!skip.has('w1271855859')&&d.roads.some(r=>r.id==='w1271855859')){
    const pen=new Pen();
    amkBridge(pen,notes as any,bins.b,surface(g));
    pen.flush(bins.b)
  }
  if(i===-29&&j===-10)for(const {line,W,ys,col} of neramCrossings(d)){
    const top=ys[ys.length-1];
    if(ys[0]!==top){
      const [a,b]=line,pen=new Pen();
      pen.use('concrete',col).beam([a[0],ys[0],a[1]],[b[0],top,b[1]],2*W,.53);
      pen.flush(bins.b);
      notes.addStrip(line,2*W,ys,.53)
    }else{
      // The lowest bed is 2.04 m. Sink the sides below it.
      const baseY=1.9,poly=[...offsetLine(line,W),...offsetLine(line,-W).reverse()];
      bins.b.add(prism(poly,baseY,top),'concrete',col);
      notes.addSurface(poly,top,undefined,top-baseY)
    }
  }
  // The two walks carry the route over water even with street detail unloaded.
  if(i===-7&&j>=-20&&j<=-18){
    const pen=new Pen();
    lowerPeirce(d,j,pen,(x,z)=>g.shore(x,z)<0?-.6:s.y(x,z),notes as any);
    pen.flush(bins.b)
  }
  // Transfer a copy. The worker keeps its grid for the streets and traffic.
  const H=heights(g).slice(),S=new Float32Array(129*129),B=new Uint8Array(129*129);let any=false,dry=true;for(let b=0;b<129;b++)for(let a=0;a<129;a++){const o=b*129+a,x=a*4,z=b*4;S[o]=g.shore(x,z);B[o]=g.isBeach(x,z)*255;if(S[o]>-6)any=true;if(S[o]<6)dry=false}
  // The junction above stands on the ground as surveyed. Only the drawn and walked copy has the trail below it.
  const junction=queenswayLid(i,j,H,bins.b,notes as any)??buonaVistaLid(i,j,H,bins.b,notes as any)
    ??stagmontLid(i,j,H,bins.b,notes as any)??lentorUnderpass(i,j,H,bins.b,notes as any)
    ??pedestrianSubway(i,j,H,bins.b,notes as any);
  const selected=g.ponds.filter(a=>lanchar(a)||a.kind==='water'&&OPEN_WATER.has(a.id)&&((a as {y?:number}).y??0)>.3);
  if(onBukitCanal(i,j)){
    const pen=new Pen(),pool=bukitDrain(i,j,g.ponds,selected,pen,notes,surface(g),pondM);
    if(pool){
      bins.b.add(lid(pool.poly,pool.y),pondM,0x2c352b,{},{cast:false});
      pen.flush(bins.b)
    }
  }
  const water=selected.length?selected:undefined;
  /* Hand-made places only wait for these. */part({water,H:H.slice(),S:S.slice(),B:B.slice()});
  if(selected.some(lanchar)){
    const pen=new Pen();
    lining(i,j,selected,pen,notes as any,surface(g),pondM);
    pen.flush(bins.b)
  }
  const L=lights(raw,d,i*512,j*512,H0.open,H0.shops);
  if(hasBedokPC(i,j,d,skip)){
    const pen=new Pen();
    bedokBridge(pen,notes,surface(g));
    pen.flush(bins.b)
  }
  const rail=railTrussOf(i,j,d,skip);
  if(rail){
    const pen=new Pen();
    railTruss(rail,pen,notes as any,surface(g));
    pen.flush(bins.b)
  }
  if(hasOrd(i,j,d,skip)){
    const pen=new Pen();
    ordBridge(pen,notes as any,surface(g));
    pen.flush(bins.b);
    ordLights(L)
  }
  ponds(d,g,bins.b,onBukitCanal(i,j));reservoirDocks(i,j,d,bins.b,notes as any,L);
  ubinJetty(i,j,d,bins.b,notes as any,(x,z)=>g.height(x,z));
  sisterArrival(i,j,d,bins.b,notes as any,surface(g));
  woodlandsJetty(i,j,d,bins.b,notes as any,L);
  woodlandsHall(i,j,d.buildings,bins.b,notes,surface(g),L);
  estateBase(s,bins.b);const link=milleniaWalk(i,j,d,skip);
  if(link)millenia(link.poly,bins.b,notes as any,(x,z)=>g.height(x,z));
  const meshes=bins.out();
  // A first flight can see a canal or valley before the street meshes
  // arrive. Swap the same road surface out with the plain buildings.
  const slabs:Slab[]=[];
  for(const r of d.roads){
    if(!isRoadDeck(r)||skip.has(r.id))continue;
    const deck=bankProfile(r,i*512,j*512);
    if(deck.y&&deck.pts.length>1)slabs.push({line:deck.pts,ys:deck.y,W:bridgeTop(bins.b,deck,deck.pts,deck.y).W})
  }
  buildBuildings(d.buildings,{only:i===0&&j===13?q=>q.id!=='w166510791':link?q=>q.id!==link.id:undefined,batch:bins.b,ground:g,world:notes as any,skip,facades,origin:[i*512,j*512],park:parkOf(d),fieldRoofs:fieldRoofs(s),roofLink:roofLinks(i,j,d,g,bins.b,notes as any),detail:()=>0});if(H0.fuel.length){const pen=new Pen();drawFuel(H0.fuel,pen,(x,z)=>s.y(x,z));pen.flush(bins.b)}for(const m of bins.out()){(m as any).swap=true;meshes.push(m)}
  const yards=(YARDS[i+'_'+j]?.yard??[]).map(ring),wood=any?planted(H0,i,j):[];let trees:number[]=[];
  const girder=tampinesGirders(raw);
  for(let o=0;o<wood.length;o+=6){
    const x=wood[o];let z=wood[o+1];
    // Netheravon Road. An angsana fills the 2 m pavement of the park connector, NParks' detour round the closed
    // Changi boardwalk. Set its trunk just behind the pavement rail.
    if(i===27&&j===-24&&Math.hypot(x-52.36,z-501.05)<.05)z=499.1;
    // A surveyed crown centred on the footbridge.
    if(i===-24&&j===-10&&x===481.5&&z===234.5)continue;
    if(!avenueFiveClear(i,j,x,z))continue;
    if(junction&&!junction.clear(x,z,wood[o+3]))continue;
    if(!yishunClear(i,j,x,z))continue;
    if(!bidadariClear(i,j,x,z))continue;
    if(!hindhedeClear(i,j,x,z)||!clementiClear(i,j,x,z)||!telokBlangahClear(i,j,x,z)||!siglapClear(i,j,x,z)||!punggolClear(i,j,x,z))continue;
    if(!jurongTownHallClear(i,j,x,z))continue;
    if(!timahClear(i,j,x,z)||!kingAlbertClear(i,j,x,z)||!dewClear(i,j,x,z))continue;
    if(girder?.(x,z,s.y(x,z)+wood[o+2],wood[o+3]))continue;
    // Crowns that the survey put inside the railway trusses.
    if(rail&&inRailTruss(rail,x,z,s.y(x,z),wood[o+2],wood[o+3]))continue;
    if(!cleared(bare,i,j,x,z)&&!yards.some(p=>inPoly(x,z,p)))
      trees.push(x,z,wood[o+2],wood[o+3],wood[o+4],wood[o+5])
  }
  if(i+'_'+j===ecoLinkTile){
    const pen=new Pen();
    trees=ecoLinkTrees(i,j,trees);
    ecoLink(i,j,pen,bins.b,notes as any,surface(g));
    pen.flush(bins.b);
    meshes.push(...bins.out())
  }
  const A=new Uint8Array(128*128*4),W=new Uint8Array(128*128*4);for(let b=0;b<128;b++)for(let a=0;a<128;a++){const o=(b*128+a)*4,x=a*4+2,z=b*4+2;A[o+1]=clamp(g.height(x,z)/.75,0,255);W[o]=clamp((-g.shore(x,z)+4)*4,0,255);W[o+1]=g.isBeach(x,z)*255;W[o+3]=255}deckMap(d,(o,v)=>{W[o*4+2]=Math.max(W[o*4+2],v)});
  for(const q of d.buildings){if(q.partsOnly||q.minH>6||q.h<3)continue;const k=box(q.poly);for(let b=Math.max(0,Math.ceil(k.z0/4-.5));b<=Math.min(127,k.z1/4-.5);b++)for(let a=Math.max(0,Math.ceil(k.x0/4-.5));a<=Math.min(127,k.x1/4-.5);a++){const o=(b*128+a)*4;if(q.h>A[o]&&inPoly(a*4+2,b*4+2,q.poly))A[o]=Math.min(255,q.h)}}
  fuelShade(H0.fuel,A);for(let n=0;n<trees.length;n+=6){const r=trees[n+3]/4,u=trees[n]/4-.5,v=trees[n+1]/4-.5;for(let b=Math.max(0,Math.ceil(v-r));b<=Math.min(127,v+r);b++)for(let a=Math.max(0,Math.ceil(u-r));a<=Math.min(127,u+r);a++){const f=1-Math.hypot(a-u,b-v)/r;if(f>0){const o=(b*128+a)*4;A[o+2]=Math.max(A[o+2],Math.min(1,f*2)*255);A[o+3]=Math.max(A[o+3],Math.min(255,trees[n+2]*.75))}}}
  walkLight(s,L);fuelLight(H0.fuel,L);const paint=any?sheets(g,0,0,256,512):null;
  const packed=H0.packed;H0.packed=undefined;
  return{packed,meshes,H,lid:junction?.cover,S,B,water,P:pondShore(d),any,dry,trees:Float32Array.from(trees),a:A,s:W,lights:Float32Array.from(L.list),paint,walls:notes.list,slabs,top:d.buildings.reduce((m,b)=>Math.max(m,b.h),0)}}
const pondM=new T.MeshStandardMaterial({vertexColors:true});pondM.name='pond';
/** Only the top of a flat shape: cut edges between tiles must not show as walls. */
function lid(p:Pt[],y:number,h?:Pt[][]){const g=prism(p,y-.4,y,h),a=g.attributes.position,n=g.attributes.normal,ix=g.index?.array??Array.from({length:a.count},(_,i)=>i),o:number[]=[];for(let i=0;i<ix.length;i+=3)if(n.getY(ix[i])>.9&&n.getY(ix[i+1])>.9&&n.getY(ix[i+2])>.9)o.push(ix[i],ix[i+1],ix[i+2]);g.setIndex(o);return g}
/** Inland water at its own level: reservoirs on the hills, ponds and pools. Tidal water is the one big sea plane. */
/** Waters that photos show muddy or green, not dark: Jurong Lake, Swan Lake, Little Guilin. */
const SILT:Record<string,number>={r6525758:0x635f52,w22733434:0x4a5133,r2317863:0x4f5c36,r2317864:0x464e34,'kallang-stream':0x4a4f3e,'w722269765-pool':0x6a5f48,'w266999623-pool':0x3f4530};
/** Beds that photos show grown over from bank to bank, waist-high and closed: by the river in Bishan-Ang Mo Kio Park, and by the wetland walks (reeds.py). */
const THICK=/^kallang-beds$|^w\d+-reeds$|^w585597650$/,/** Round a pool of its own. */BIOTOPE='w585597650';
/** The mass of leaves such a bed is seen as from any distance: a low lumpy blanket on the ground. Single plants stand out of it close by (kit/planting.ts). */
function blanket(poly:Pt[],holes:Pt[][]|undefined,g:Ground,b:Batcher){const S=1.28,n=400,W=n+3,k=box(poly),x0=Math.max(-1,Math.floor(k.x0/S)),x1=Math.min(n+1,Math.ceil(k.x1/S)),z0=Math.max(-1,Math.floor(k.z0/S)),z1=Math.min(n+1,Math.ceil(k.z1/S));if(x1<0||z1<0||x0>n||z0>n)return;const at=(i:number,j:number)=>(j+1)*W+i+1,In=new Uint8Array(W*W),rings=[poly,...holes??[]];
  for(let j=z0;j<=z1;j++){const z=j*S+.01,X:number[]=[];for(const r of rings)for(let i=0,m=r.length-1;i<r.length;m=i++)if(r[i][1]>z!==r[m][1]>z)X.push((r[m][0]-r[i][0])*(z-r[i][1])/(r[m][1]-r[i][1])+r[i][0]);X.sort((a,c)=>a-c);for(let q=0;q+1<X.length;q+=2)for(let i=Math.max(x0,Math.ceil(X[q]/S));i<=Math.min(x1,X[q+1]/S);i++)In[at(i,j)]=1}
  /* Noise that repeats every tile, so that beds go on from one tile into the next. */const h=(i:number,j:number,c:number)=>{const s=Math.sin(i*12.9898+j*78.233+c*37.7)*43758.5453;return s-Math.floor(s)},big=(i:number,j:number,c:number,P=8)=>{const M=n/P,u=i/P,v=j/P,a=Math.floor(u),e=Math.floor(v),f=u-a,y=v-e,t=(q:number)=>q*q*(3-2*q),w=(p:number,q:number)=>h(((a+p)%M+M)%M,((e+q)%M+M)%M,c),A=w(0,0)+(w(1,0)-w(0,0))*t(f),B=w(0,1)+(w(1,1)-w(0,1))*t(f);return A+(B-A)*t(y)};
  const pos:number[]=[],col:number[]=[],ix:number[]=[],id=new Map<number,number>(),c=new T.Color(),c2=new T.Color(),vert=(i:number,j:number)=>{const o=at(i,j);let v=id.get(o);if(v!==undefined)return v;v=pos.length/3;id.set(o,v);let e=1;for(const q of[1,-1,W,-W])if(!In[o+q])e=0;const I=(i%n+n)%n,J=(j%n+n)%n,r=h(I,J,1),m=big(i,j,2),y=e?.12+.22*m+.42*r*r:.01,x=i*S+(h(I,J,3)-.5)*.7*e,z=j*S+(h(I,J,4)-.5)*.7*e;pos.push(x,g.height(clamp(x,0,512),clamp(z,0,512))+y,z);
      c.set(0x2f4620).lerp(c2.set(0x5f7a34),big(i,j,5,4)*.5+.5*r).multiplyScalar(e?.7+.6*r:.7);col.push(c.r,c.g,c.b);return v};
  for(let j=Math.max(0,z0);j<Math.min(n,z1);j++)for(let i=Math.max(0,x0);i<Math.min(n,x1);i++){if(!In[at(i,j)]||!In[at(i+1,j)]||!In[at(i,j+1)]||!In[at(i+1,j+1)])continue;const A=vert(i,j),B=vert(i+1,j),C=vert(i,j+1),D=vert(i+1,j+1);if(i+j&1)ix.push(A,C,B,B,C,D);else ix.push(A,C,D,A,D,B)}
  if(!ix.length)return;const q=new T.BufferGeometry();q.setAttribute('position',new T.Float32BufferAttribute(pos,3));q.setAttribute('color',new T.Float32BufferAttribute(col,3));q.setIndex(ix);q.computeVertexNormals();/* Leaves catch the light from above whichever way the mound falls. */const N=q.attributes.normal as T.BufferAttribute;for(let i=0;i<N.count;i++){const l=Math.hypot(N.getX(i),N.getY(i)+.9,N.getZ(i));N.setXYZ(i,N.getX(i)/l,(N.getY(i)+.9)/l,N.getZ(i)/l)}b.add(q,'turf',0xffffff,{},{cast:false})}
function ponds(d:RegionData,g:Ground,b:Batcher,bukit=false){
  for(const a of d.areas)if(THICK.test(a.id))blanket(a.poly,[...a.holes??[],...a.id===BIOTOPE?d.areas.filter(p=>p.id==='w266999623-pool').map(p=>p.poly):[]],g,b);const joint=d.areas.some(a=>OPEN[a.id]),/* A canal has walls of concrete, unless it runs through a park or a wood. */parks=d.areas.filter(a=>/^(park|garden|grass|meadow|golf_course|recreation_ground|nature_reserve|wood|forest|mangrove|wetland|scrub|heath|mud)$/.test(a.kind)),lawn=(x:number,z:number)=>parks.some(p=>inPoly(x,z,p.poly));for(const a of d.areas){
    if(bukit&&a.id==='w1460205353')continue;
    if(!/^(water|river|canal|basin|lake|reservoir|fountain)$/.test(a.kind))continue;let y=(a as any).y as number|undefined;if(y===undefined){y=1e9;for(const p of a.poly)y=Math.min(y,g.height(p[0],p[1]));y=y>2.6?y-.3:/fountain/.test(a.kind)?y-.1:0}if(y<=.3)continue;const o=lid(a.poly,y,a.holes);b.add(o,pondM,/fountain/.test(a.kind)?0x2f8f9f:SILT[a.id]??0x2c352b,{},{cast:false});if(/fountain/.test(a.kind))continue;
    // The lid stops at the water's edge. Without a bank the sea far below shows through the gap in a steep pit.
    const cut=(p:Pt,q:Pt,k:0|1)=>Math.abs(p[k]-q[k])<.3&&(p[k]<.6||p[k]>511.4);for(const r of[a.poly,...a.holes??[]])for(let i=0;i<r.length;i++){const p=r[i],q=r[(i+1)%r.length],l=Math.hypot(q[0]-p[0],q[1]-p[1]);
      if(l<.05||cut(p,q,0)||cut(p,q,1))continue;const dx=(q[0]-p[0])/l,dz=(q[1]-p[1])/l,mx=(p[0]+q[0])/2,mz=(p[1]+q[1])/2,wet=inPoly(mx-dz*.2,mz+dx*.2,a.poly)&&!a.holes?.some(h=>inPoly(mx-dz*.2,mz+dx*.2,h)),k=wet?-1:1,n=Math.ceil(l/8);/* Not between a marsh and the lake it opens into. */if(joint&&d.areas.some(o=>o!==a&&lakeside(o)&&inPoly(mx-dz*k*1.2,mz+dx*k*1.2,o.poly)))continue;
      for(let c=0;c<n;c++){const u:Pt=[p[0]+dx*l*c/n,p[1]+dz*l*c/n],v:Pt=[p[0]+dx*l*(c+1)/n,p[1]+dz*l*(c+1)/n],hu=g.height(...u),hv=g.height(...v);/* Lawn this low slides under the water. */if(Math.max(hu,hv)<y+.75&&(a.kind!=='canal'||lawn(mx+dz*k*-8,mz-dx*k*-8)))g.lip(b,u,v,Math.max(hu,y+.02),Math.max(hv,y+.02),dz*k,-dx*k,y);else g.bank(b,u,v,-dz*k,dx*k,y)}}}}
const sheets=(g:Ground,x:number,z:number,n:number,size:number)=>g.paintTile(x,z,n,size).map(c=>(c.canvas as any as OffscreenCanvas).transferToImageBitmap());
/** Street lamps where they really stand, and the light that shopfronts and lobbies throw on the pavement. */
function lights(raw:RawTile,d:RegionData,X:number,Z:number,open:Pt[][]=[],shops:number[]=[]){const g=new GlowList(),inside=(x:number,z:number)=>x>=0&&z>=0&&x<512&&z<512;
  // Aprons, dimly: the floodlights along Changi's piers come with the works (working/fields.ts). The other airfields keep a few on.
  {const civil=X>10800&&Z<-2000&&Z>-14900;for(const a of d.areas)if(a.kind==='apron')for(let n=0;n<36;n++){const x=(n%6+.5)*85.33,z=((n/6|0)+.5)*85.33,q=Math.abs(Math.sin((X+x)*12.9898+(Z+z)*78.233)*43758.5453)%1;if((civil||q<.4)&&inPoly(x,z,a.poly))g.add(x+(q-.5)*14,z+(q*7%1-.5)*14,civil?118:60,q<.25?0xfff0dc:0xffe2b8,civil?.27+.1*q:.4)}}
  // LTA asks for 20 lux on major roads and 10 on minor ones, from taller columns on the big roads (Street Lighting Guidelines, 2025). The colours are those of
  // 4000 K and 3000 K lamps in a picture balanced for daylight, as in photos of South Bridge Road (2016) and Ang Mo Kio (2026): nearly white, and a mild cream.
  // Between shophouses the lamps are the small kind, and the doors do the rest (kit/spill.ts): the road of South Bridge Road at 21:42 stays at a third of full white.
  const old=d.buildings.filter(b=>kindOf(b)==='shophouse'),lane=(x:number,z:number)=>old.some(b=>b.poly.some(p=>Math.abs(p[0]-x)<13&&Math.abs(p[1]-z)<13));
  /** Lamps on the ground, or up on the bridges. */
  const row=(L:number[],up:boolean)=>{const cars=new RoadGrid(d.roads,r=>CAR.test(r.cls)&&!r.tunnel&&(!up||!!r.bridge));/** Metres to the next post along the road, on either side of it: the further of the two, so that pools always meet. */
    const gap=(x:number,z:number,h:number)=>{const s=Math.sin(h),c=-Math.cos(h);let a=99,b=99;for(let m=0;m<L.length;m+=2){const dx=L[m]/10-x,dz=L[m+1]/10-z,u=dx*s+dz*c;if(Math.abs(u)<8||Math.abs(dx*c-dz*s)>16)continue;if(u>0)a=Math.min(a,u);else b=Math.min(b,-u)}return Math.max(a<80?a:0,b<80?b:0)||36};
    for(let n=0;n<L.length;n+=2){const x=L[n]/10,z=L[n+1]/10,at=cars.near(x,z,19),c=at?.r.cls??'',trunk=/motorway|trunk/.test(c),big=trunk||/primary|secondary/.test(c),warm=!big&&warmLamps(raw)(x,z);if(up&&!at)continue;/* The arm and the lens throw the light out over the lanes. Posts on trunk roads mostly stand between the carriageways and light both, on bridges they stand on the parapet. */const out=big&&(up||!trunk)?Math.min(4,at!.d*.5)/(at!.d||1):0;g.add(x+(out&&(at!.x-x)*out),z+(out&&(at!.z-z)*out),big?longPool(trunk?31:27,at!.h,gap(x,z,at!.h)):c?23:14,warm?0xffe0bd:0xfff3e6,trunk?1:!c?.62:!big&&!up&&old.length&&lane(x,z)?.56:.92)}};
  if((raw as any).lamp2)row((raw as any).lamp2,true);if(raw.lamp)row(raw.lamp,false);
  // A car park is lit less than the road beside it.
  {const P=(raw as any).own as number[]|undefined??[];for(let n=0;n<P.length;n+=4)P[n+2]>1?g.add(P[n]/10,P[n+1]/10,P[n+2]===3?33:20,0xf6f5f2,P[n+2]===3?.8:.62):g.add(P[n]/10,P[n+1]/10,13,P[n+2]?0xffe0bd:0xfff3e6,.62)}
  // An open shop lights the pavement before its door till it shuts: strength 2 and more, 4 and more for places to eat.
  for(let i=0;i<shops.length;i+=3)g.add(shops[i],shops[i+1],7,shops[i+2]?0xfff0dc:0xeef4ff,(shops[i+2]?4:2)+.36);
  // The tubes of an open hawker hall light the pavement all round it. A strength of 4 and more goes out with the food stalls.
  for(const p of open){let A=0;p.forEach((a,i)=>{const c=p[(i+1)%p.length];A+=a[0]*c[1]-c[0]*a[1]});const s=A>0?1:-1;p.forEach((a,i)=>{const c=p[(i+1)%p.length],l=Math.hypot(c[0]-a[0],c[1]-a[1]),m=Math.round(l/6);for(let q=0;q<m;q++){const f=(q+.5)/m;g.add(a[0]+(c[0]-a[0])*f+(c[1]-a[1])/l*s*1.8,a[1]+(c[1]-a[1])*f-(c[0]-a[0])/l*s*1.8,8.5,0xeaf1ff,4.42)}})}
  for(const b of d.buildings){const h=b.h-b.minH;if(b.minH>5||h<7||/roof|service|garage|shed|warehouse|industrial/.test(b.kind))continue;const home=/hdb|condo|landed|bungalow/.test(b.f??'')||/apartments|residential|house|terrace|detached/.test(b.kind),deck=/^hdb/.test(b.f??''),k=deck?.30:home?.07:h>24?10.22:kindOf(b)==='shophouse'?10.05:10.11,out=deck?-1.5:3;/* The tubes of a void deck light its own floor and the grass beside it. */const s=(()=>{const a=b.poly[0],c=b.poly[1],l=Math.hypot(c[0]-a[0],c[1]-a[1])||1;return inPoly((a[0]+c[0])/2+(c[1]-a[1])/l*.3,(a[1]+c[1])/2-(c[0]-a[0])/l*.3,b.poly)?-1:1})();
    for(let n=0;n<b.poly.length;n++){const a=b.poly[n],c=b.poly[(n+1)%b.poly.length],l=Math.hypot(c[0]-a[0],c[1]-a[1]);if(l<4)continue;const m=Math.max(1,Math.round(l/11)),nx=(c[1]-a[1])/l*s,nz=-(c[0]-a[0])/l*s;for(let q=0;q<m;q++){const f=(q+.5)/m;g.add(a[0]+(c[0]-a[0])*f+nx*out,a[1]+(c[1]-a[1])*f+nz*out,11,deck?0xe4eeff:0xffe9cc,k)}}}
  return g}
async function near(i:number,j:number,url:string){const H0=await hot(i,j,url),[names,signs]=await Promise.all([H0.names===undefined?loadNames(url):H0.names,loadSigns(i,j,H0.signs)]),{raw,d,g,m,s}=H0;d.buildings.forEach(b=>{delete(b as any).signs});attachNames(d.buildings,names);const bins=new Bins(),notes=new Notes();
  // An overhead bridge in the furniture list has no map id. Leave it out where it only repeats a bridge someone modelled by hand.
  const hand=d.roads.filter(r=>r.bridge&&skip.has(r.id)).flatMap(r=>r.pts),survey=raw.over?.filter(o=>{const p=ring(o.p);return!hand.some(q=>inPoly(q[0],q[1],p))});
  const link=milleniaWalk(i,j,d,skip);
  const roofDecks=new Set<string>();
  noteSpills([i*512,j*512]);buildBuildings(d.buildings,{only:i===0&&j===13?q=>q.id!=='w166510791':link?q=>q.id!==link.id:undefined,batch:bins.b,ground:g,world:dumb as any,skip,facades,origin:[i*512,j*512],park:parkOf(d),fieldRoofs:fieldRoofs(s),roofLink:roofLinks(i,j,d,g,bins.b,dumb as any,roofDecks),detail:()=>1,small:SMALL});const spills=takeSpills();
  const own={...d,roads:d.roads.filter(r=>!skip.has(r.id))},foot=(x:number,z:number)=>g.shore(x,z)<0?-.6:s.y(x,z)/* A pond's bed is drawn nowhere. */,still=new PolyIndex(g.ponds),decks=laid(own,(x,z)=>still.has(x,z)?-.6:foot(x,z));
  const aprons=i===1&&j===3?southAprons(s.y):[];
  const bay=j===-1&&(i===0||i===1);
  // These three footbridges cross a quay. Lower its coping against the
  // graded surface without planting the same bridge as a boardwalk.
  const crossing=bay?'w160588656':i===-30&&j===-13?'w1391533148':i===32&&j===-19?'w1181302641':undefined;
  let crossings=[...aprons,...dewDeck(i,j)];
  if(crossing){
    const span=own.roads.find(r=>r.id===crossing);
    if(span?.y){
      const r=bankProfile(span,i*512,j*512);
      if(r.y)crossings=[{line:r.pts,ys:r.y,W:(r.width+.6)/2}]
    }
  }
  const above=decks.size||crossings.length?overDeck(decks,crossings):undefined;
  const guillemard=i===7&&j===-7&&own.roads.some(r=>r.id==='w395801753');
  const plaza=(i===7||i===8)&&j===-7&&own.roads.some(r=>r.id==='w395801752');
  g.quays(bins.b,512,surface(g),softShore(d,i*512,j*512),[i*512,j*512],guillemard||plaza?
    (x,z,lo,hi)=>(plaza?cityDeck(x+(i-7)*512,z):undefined)??(guillemard?guillemardHeight(x,z):undefined)??above?.(x,z,lo,hi):above);
  const deckIds=new Map<number,string>(),drive=lanes(raw,d,g,m,YARDS[i+'_'+j],deckIds);
  const site=d.roads.some(isRoadDeck)?{
    height:surface(g),shore:g.shore.bind(g),onRoad:m.any?m.road.bind(m):undefined,
    traffic:sweptLanes(drive.lanes),occupied:chantekClear(i,j,punggolBank(i,j,pierObstacles(planted(H0,i,j),raw,d,m)))
  }:undefined;
  const skipDecks=new Set([...skip,...roofDecks,...d.roads.filter(isWalk).map(r=>r.id)]);
  gekPohOwned(i,j,skipDecks);
  const ord=hasOrd(i,j,d,skip);
  if(ord)for(const id of ordWays)skipDecks.add(id);
  const rail=railTrussOf(i,j,d,skip);
  if(rail)for(const id of rail.ids)skipDecks.add(id);
  const connector=hasBedokPC(i,j,d,skip);
  if(connector){
    skipDecks.add('w160613135');
    // Both faces share one post. Keep it beside the lower return.
    for(const q of signs?.signs??[])if(q.x===239.6&&q.z===478.6||q.x===242&&q.z===476.5){
      q.x=243.1;q.z=482.1
    }
  }
  // Include replacements on the first visit. Defer to the boardwalk and landmark builders where they already own the crossing.
  const bridges=footbridges(raw,d,g,m,skipDecks);
  for(const id of bridges.skip)skipDecks.add(id);
  const over=bridges.extra.length?[...survey??[],...bridges.extra]:survey;
  const graded=d.roads.map(r=>skipDecks.has(r.id)?r:bankProfile(r,i*512,j*512));
  const openings=walkOpenings(decks,graded);
  jurongOpenings(i,j,graded,openings);
  sengkangOpenings(i,j,graded,openings);
  sixthAvenueOpenings(i,j,graded,openings,bins.b);
  if(bay)bayfront(i,graded,skipDecks,bins.b,notes,openings);
  const {paved,footways}=buildRoads({...d,roads:graded},g,notes as any,bins.b,skipDecks,{
    pierTile:512,site,footHeight:foot,marks:!raw.kerb?.length,openings,
    adjoining:adjoiningWalks(i,j,graded,skipDecks),
    joins:i===0&&j===13?new Set(['w321281257','w321281260','w321281261','w321281256']):i===-14&&(j===-1||j===-2)?portsdownDecks:undefined
  });
  // The western Simei walk flares across the step from three lanes
  // to four. Close the triangular opening under its inner rail.
  if(i===19&&j===-13&&!skipDecks.has('w896383792')){
    const flare:Pt[]=[[400.72,437.45],[406.04,443.61],[404.32,444.83]];
    bins.b.prism(flare,17.55,18.06,'concrete',0x969590);
    notes.addSurface(flare,18.04,undefined,.49)
  }
  // Move one lamp to the verge beside the Telok Paku sidewalk.
  const lamp=i===29&&j===-23?raw.lamp?.map((v,k,a)=>k%2===0&&v===852&&a[k+1]===1285?866:v):ecoLinkLamps(i,j,raw.lamp);
  const street=furnish({...raw,over,lamp},d,g,m,notes as any,bins.b,mulberry(i*733+j*97),signs,drive.lanes,paved,deckIds);estateNear(s,bins.b,notes as any);{const pen=new Pen();seletarBrackets(i,j,pen);walks(own,pen,foot,notes as any,decks,/* The deck over the Rifle Range pavilion (landmarks/riflePavilion.ts). */d.roads.filter(r=>r.id==='w1113121897'&&skip.has(r.id)));landings(graded,skipDecks,i*512,j*512,pen,notes as any,foot);
    // The three mapped flights up to the Lookout Loop and Sensoryscape.
    if(i===-9&&j===6){
      flight(pen,notes as any,foot,[503.9,370.9],[496.8,387.2],22.08,27.55,2.86);
      flight(pen,notes as any,foot,[431.2,478.3],[433.9,482.9],23,24.7,2.86,false)
    }
    if(i===-9&&j===7)flight(pen,notes as any,foot,[392.9,38.6],[403.5,24.8],16.08,21.52,2.86);
    pen.flush(bins.b)}for(const[x,z,h]of spread(s).lamps){const k=s.quarter(x,z)%3,[a,b]=dir(h),o=k?0:.55;street.heads.push(x+a*o,s.y(x,z)+(k===1?4.15:3.95),z+b*o,1)}
  const ground=soil(g,d,i*733+j*97);
  queenswaySoil(i,j,ground);buonaVistaSoil(i,j,ground);stagmontSoil(i,j,ground);lentorSoil(i,j,ground);
  groomed(s,ground.code);
  bidadariSoil(i,j,ground);
  // Use the same footprint and grade for planting as for the walkable mesh.
  if(footways.length)ground.walks=footways.map(w=>({...w,generated:true}));
  ground.trails=trailSpans(d,g);
  if(i===-29&&j===-10)for(const {line,ys,W} of neramCrossings(d))
    (ground.walks??=[]).push({line,ys,W});
  for(const {line,ys,W} of decks.values())(ground.walks??=[]).push({line,ys,W});
  for(const floor of hutFloors(s))(ground.walks??=[]).push(floor);
  if(rail){
    (ground.walks??=[]).push({line:rail.line,ys:rail.ys,W:rail.width/2});
    const pen=new Pen();
    railTrussDetail(rail,pen);
    pen.flush(bins.b)
  }
  if(connector){
    (ground.walks??=[]).push(bedokWalk);
    const pen=new Pen();
    bedokDetail(pen,street.shrubs,bedokWalk);
    pen.flush(bins.b)
  }
  ground.hedge=clearDeckHedges(i,j,ground.hedge,s.y,notes.list,graded,ord?ordPaving:connector?bedokPaving:i===-5&&j===-19?amkPaving:undefined);
  if(i===-18&&j===-14){
    const pen=new Pen();
    (ground.walks??=[]).push(...hindhedeSpan(i,j,pen,bins.b,notes as any,foot,street.heads));
    pen.flush(bins.b)
  }
  {
    const pen=new Pen(),spans=gekPohBridge(i,j,pen,bins.b,notes as any,foot,street.shrubs,street.heads);
    if(spans.length){(ground.walks??=[]).push(...spans);pen.flush(bins.b)}
  }
  if(i===6&&j===-25){
    const pen=new Pen();
    (ground.walks??=[]).push(...sengkangSteps(i,j,graded,pen,bins.b,notes as any,foot));
    pen.flush(bins.b)
  }
  if(i===6&&j===-26||i===8&&j===-27){
    const pen=new Pen();
    punggolBridges(i,j,[...paved,...footways],pen,notes as any,foot);
    pen.flush(bins.b)
  }
  if(i===-23&&j===-24){
    const pen=new Pen();
    stagmontPlanters(i,j,pen,bins.b,notes as any,street.shrubs,street.heads);
    pen.flush(bins.b)
  }
  if(i===3&&j===-13){
    const pen=new Pen();
    (ground.walks??=[]).push(...bidadariBridge(i,j,pen,bins.b,notes as any,foot,street.shrubs));
    pen.flush(bins.b)
  }
  if(i+'_'+j===ecoLinkTile){
    const pen=new Pen();
    ecoLinkNear(i,j,pen,ground,street.shrubs,street.heads);
    pen.flush(bins.b)
  }
  if(i===-4&&j===-31){
    const pen=new Pen();
    (ground.walks??=[]).push(...yishunTower(i,j,pen,bins.b,notes as any,foot));
    pen.flush(bins.b)
  }
  if(i===-17&&j===-11||i===-18&&j===-8){
    const pen=new Pen();
    (ground.walks??=[]).push(...clementiBridges(i,j,pen,bins.b,notes as any,foot,street.shrubs));
    pen.flush(bins.b)
  }
  if(i===13&&(j===-5||j===-4)){
    const pen=new Pen();
    (ground.walks??=[]).push(...siglapBridge(i,j,pen,bins.b,notes as any,foot,street.shrubs,street.heads));
    pen.flush(bins.b)
  }
  if(i===35&&j===-18||i===32&&j===-19){
    const pen=new Pen();
    changiBayPier(i,j,pen,notes as any);
    pen.flush(bins.b)
  }
  if(i===-27&&j===-12){
    const pen=new Pen();
    (ground.walks??=[]).push(...jurongTownHallBridge(i,j,pen,bins.b,notes as any,foot,street.shrubs));
    pen.flush(bins.b)
  }
  if(j===-13&&(i===-22||i===-18)||j===-14&&i===-19){
    const pen=new Pen();
    (ground.walks??=[]).push(...timahBridges(i,j,pen,bins.b,notes as any,foot));
    pen.flush(bins.b)
  }
  if(i===-22&&j===-14){
    const pen=new Pen();
    (ground.walks??=[]).push(...dewCrossing(i,j,pen,bins.b,notes as any,foot,street.heads));
    pen.flush(bins.b)
  }
  if(i===-16&&(j===-11||j===-12)){
    const pen=new Pen();
    kingAlbertBridge(i,j,pen,bins.b,notes as any,foot,ground,street.heads);
    pen.flush(bins.b)
  }
  if(i===-11&&(j===2||j===3)){
    const pen=new Pen();
    (ground.walks??=[]).push(...telokBlangahBridge(i,j,pen,bins.b,notes as any,foot));
    pen.flush(bins.b)
  }
  if(j===-20&&i>=-2&&i<=0){
    const pen=new Pen();
    (ground.walks??=[]).push(...avenueFiveBridges(i,j,pen,bins.b,notes as any,foot,street.shrubs));
    pen.flush(bins.b)
  }
  if(aprons.length)(ground.walks??=[]).push(...aprons);
  clearDockApron(i,j,d,ground,s.y);
  sisterPlaza(i,j,ground,s.y);
  jettyBars(i,j,d,bins.b);
  for(const a of g.ponds)if(lanchar(a))sealDrain(a,ground);
  if(onBukitCanal(i,j))bukitPaths(raw,d.roads,g.ponds,ground,s.y);
  // Walls, gates, tiled forecourts and car porches between the landed houses and their road.
  const Y=frontYards(s,bins.b,notes as any,facades,skip,()=>planted(H0,i,j));street.shrubs.push(...Y.shrubs);for(const p of Y.paved){const k=box(p);for(let b=Math.max(0,Math.floor(k.z0));b<=Math.min(511,k.z1);b++)for(let a=Math.max(0,Math.floor(k.x0));a<=Math.min(511,k.x1);a++)if(inPoly(a+.5,b+.5,p))ground.code[b*512+a]=5}
  if(ground.hedge.length){const clear=stairSpace(raw),P=Y.paved.map(p=>({p,k:box(p)})),o:number[]=[];for(let n=0;n<ground.hedge.length;n+=4){const x=ground.hedge[n],z=ground.hedge[n+1];if(clear(x,z,.42)&&!P.some(({p,k})=>x>k.x0-.6&&x<k.x1+.6&&z>k.z0-.6&&z<k.z1+.6&&[[0,0],[.5,0],[-.5,0],[0,.5],[0,-.5]].some(e=>inPoly(x+e[0],z+e[1],p))))o.push(ground.hedge[n],ground.hedge[n+1],ground.hedge[n+2],ground.hedge[n+3])}ground.hedge=Float32Array.from(o)}
  if(H0.fuel.length){const pen=new Pen();drawFuel(H0.fuel,pen,(x,z)=>s.y(x,z),notes);pen.flush(bins.b);for(const f of H0.fuel){for(let n=0;n<f.cars.length;n+=4)Y.cars.push(f.cars[n],s.y(f.cars[n],f.cars[n+1]),f.cars[n+1],f.cars[n+2],f.cars[n+3]);
    for(const p of f.floor){const k=box(p);for(let b=Math.max(0,Math.floor(k.z0));b<=Math.min(511,k.z1);b++)for(let a=Math.max(0,Math.floor(k.x0));a<=Math.min(511,k.x1);a++)if(inPoly(a+.5,b+.5,p))ground.code[b*512+a]=5}}}
  subwaySoil(i,j,ground);subwayFeet(i,j,notes.list,s.y);
  drive.parked=Float32Array.from([...drive.parked,...street.bikes,...Y.cars]);return{meshes:bins.out(),walls:notes.list,street,drive,soil:ground,spills}}
// The border generator uses the same grading and raster path as a
// normal tile, with the previous bake disabled for the entire worker.
const unjoined=import.meta.env.DEV&&new URL(self.location.href).searchParams.has('unjoined');
self.onmessage=async(e:MessageEvent<Ask>)=>{const m=e.data;try{
  if(m.what==='init'){terrain=m.terrain;skip=new Set(m.skip);facades=m.facades;paint=m.paint;bare=m.bare;if(m.cfg){HOT=m.cfg.hot;SPILL=m.cfg.spill;keepMap=!!m.cfg.map;setDropSmall(m.cfg.small===false)}(self as any).postMessage({id:m.id,ok:true});return}
  if(m.what==='signs'){void giveSigns(m.data);return}
  if(m.what==='prefetch'){prefetch(m.urls);return}
  if(m.what==='retain'){retain(m.keys);return}
  if(import.meta.env.DEV&&m.what==='rim'){
    const {g}=await hot(m.i,m.j,m.url),H=heights(g);
    const rim=new Uint8Array(4*129*9),view=new DataView(rim.buffer);
    let n=0;
    for(const [a,b]of [[0,129],[128,129],[0,1],[128*129,1]])for(let k=0;k<=128;k++){
      const off=a+b*k,x=4*(off%129),z=4*Math.floor(off/129);
      view.setFloat32(n,H[off],true);view.setFloat32(n+4,g.shore(x,z),true);
      rim[n+8]=g.isBeach(x,z)*255;n+=9
    }
    self.postMessage({id:m.id,ok:true,rim});return
  }
  if(m.what==='base'){
    const t0=performance.now(),task=base(m.i,m.j,m.url,p=>(self as any).postMessage({id:m.id,part:p},[p.H.buffer,p.S.buffer,p.B.buffer]));
    if(m.next)following(m.next);
    const r=await task;
    const tr:Transferable[]=[...r.meshes.flatMap(buffers),r.H.buffer,r.S.buffer,r.B.buffer,...r.P?[r.P.buffer]:[],r.trees.buffer,r.a.buffer,r.s.buffer,r.lights.buffer,...r.paint??[]];if(r.packed)tr.push(r.packed);if(r.lid){tr.push(r.lid.top.buffer);if(r.lid.depths)tr.push(r.lid.depths.buffer)}(self as any).postMessage({id:m.id,ok:true,...r,ms:performance.now()-t0},tr);return}
  if(m.what==='far'){
    const chunks=await skyline(m.url,m.r===undefined?undefined:m as FarWindow);
    (self as any).postMessage({id:m.id,ok:true,chunks},chunks.flatMap(q=>[q.pos.buffer,q.nor.buffer,q.col.buffer,q.tile.buffer,q.idx.buffer]));return
  }
  if(m.what==='near'){const r=await near(m.i,m.j,m.url);(self as any).postMessage({id:m.id,ok:true,...r},[...r.meshes.flatMap(buffers),r.drive.lanes.buffer,r.drive.parked.buffer,r.soil.code.buffer,r.soil.lawn.buffer,r.soil.hedge.buffer,r.spills.buffer] as Transferable[]);return}
  if(m.what==='paint'){const{g}=await hot(m.i,m.j,m.url),p=sheets(g,(m.q&1)*256,(m.q>>1)*256,m.n,256);(self as any).postMessage({id:m.id,ok:true,paint:p},p)}
 }catch(err:any){(self as any).postMessage({id:m.id,ok:false,error:String(err?.stack??err).slice(0,600)})}};
void dir;void offsetLine;void prism;
