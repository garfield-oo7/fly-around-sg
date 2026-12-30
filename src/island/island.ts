import {tengahHeight} from './tengah';
import {TALL} from '../landmarks/sites';
import {readFoundation} from './foundations';
import {immutableUntil} from './tileFiles';
declare const __SUPPORT__:string[];
import {MapConnectionError,readMap,TilePort} from './connection';
import {groundMesh,gridHeight} from './terrain';
import {coverGround,walkDeck,type CutDeck} from './cutDeck';
import {overSubway} from './pedestrianSubway';
import {onChantekDeck} from './chantekUnderpass';
import {hasLoop,markLoop} from './stadiumLoop';
import {family} from '../core/family';import {joinSurfaces} from '../areas/marinabay/surfaces';import {ironMat} from '../areas/marinabay/west/iron';import {panel} from '../areas/marinabay/east/util';import {bulb} from '../areas/marinabay/lamps';
import * as T from 'three';
import type {AreaModule,Ctx,Place,Pt,TerrainData,Zone} from '../core/types';
import {uniforms,type Env} from '../core/env';import {LEVEL,PHONE} from '../core/level';import {mark as crumb} from '../core/boot';import {at,packedMap} from '../core/at';import {calm,calmed} from '../core/calm';import {breath,paced} from '../core/pace';import {World} from '../core/world';import {Water} from '../core/water';import {Batcher} from '../core/batch';import {groundMaterial} from '../core/ground';import {mat} from '../core/materials';import {GlowList} from '../core/glow';import {skyUniforms} from '../core/skylight';
import {facadeMaterial} from '../kit/buildings';import {Kit} from '../kit';import {Flora} from '../kit/flora';import type {Soil} from '../kit/soil';import type {Slab} from '../kit/slabs';import {KINDS} from '../kit/plantgeo';import {bakeMs} from '../kit/impostor';
import {clamp,inRing,lerp,mulberry,segDist} from '../core/geo';import {Windows,winUniforms,TILE,type Block} from './windows';import {unpack,type Packed} from './pack';import {ecoLinkFloor,ecoLinkTile} from './ecoLink';import {localTerrain,unzip,type Index} from './format';import type {Ask} from './tile.worker';import type {StreetOut} from './street';import type {Drive} from './lanes';import {Far} from './far';import {Traffic} from './traffic';import {Shrubs} from './shrubs';import {Working} from './working';import {roadPaint,rodMaterial,nameplates} from './streetmat';import {signFaces} from './signs';import {wearMaterial} from './wear';
import {decodeHeights} from './elevations';
import {estateMat} from '../kit/estatemat';import {forCard,letGoAll,squeeze} from '../core/card';import {tickLamps} from '../areas/marinabay/lamps';
/* The whole of Singapore as one world. Tiles of 512 m come and go around the camera: `base` out to a few kilometres, `near` detail
   close by, simple shapes beyond. Everything heavy happens in workers. This class only decides what is needed and shows it. */
const dataUrl=import.meta.glob('../../data/areas/downtown*.json',{query:'?url',import:'default',eager:true}) as Record<string,string>;
const placeUrl=import.meta.glob('../../data/places/*.json',{query:'?url',import:'default',eager:true}) as Record<string,string>;
const supports=new Set(typeof __SUPPORT__==='undefined'?[]:__SUPPORT__);
const ROOT=at('/island/');export const rest=(ms=0)=>new Promise<void>(r=>setTimeout(r,ms));
const get=(u:string)=>readMap(u,r=>r.json());
const downtown=()=>{
  const full=()=>get(dataUrl['../../data/areas/downtown.json']);
  return packedMap?get(ROOT+'downtown.json').catch(full):full()
};
/** Materials that give light or are lit by lamps after dark. */const LIT=/facade|glass|flood|emissive|panel|curtain|lamp|iron|shell/;
interface Base{packed?:ArrayBuffer;water?:(Zone & {y:number})[];longWalls?:boolean;meshes:Packed[];H:Float32Array;/** A deck over a cutting, drawn as ground. */lid?:CutDeck;S:Float32Array;B:Uint8Array;/** Metres to inland water. */P?:Float32Array|null;any:boolean;dry:boolean;trees:Float32Array;a:Uint8Array;s:Uint8Array;lights:Float32Array;paint:ImageBitmap[]|null;walls:any[];top:number;ms:number;/** Its road decks, for the plants. */slabs:Slab[]}
interface Tile{key:string;i:number;j:number;state:0|1|2|'heights';base?:Base;
  foundationFailed?:boolean;levels?:Float32Array;reading?:AbortController;block?:Block;g:T.Group;ground?:T.Mesh;quarters:(T.Mesh|undefined)[];asked:boolean[];paintFailures?:number[];near:0|1|2;nearFailures?:number;nearG?:T.Group;/** Small street parts, only shown close by. */ fine?:T.Mesh[];/** Nets, court lines and slats of the estate grounds: gone by 250 m. */ slight?:T.Object3D[];/** Letters, stools and crates of shopfronts, in squares. */ small?:T.Mesh[];seen:number}
interface Live{mod:AreaModule;root:T.Group;updates:((dt:number,t:number,p:T.Vector3)=>void)[];kit:Kit;places:Place[];built:boolean;building:boolean;/** Its shapes are made and only wait for the graphics card, so the next place can start. */waiting?:boolean;glow:GlowList;/** Failed so often, and not to be tried again before then. */fails?:number;after?:number}
const pondMat=new T.MeshStandardMaterial({vertexColors:true,roughness:.07,metalness:.15});pondMat.name='pond';
// Still water inland: small wind ripples, dark and green, bright only where it mirrors the sky.
pondMat.customProgramCacheKey=()=>'sg-pond';pondMat.onBeforeCompile=s=>{Object.assign(s.uniforms,uniforms);s.fragmentShader=s.fragmentShader.replace('#include <common>',`#include <common>
uniform float uTime;float ph(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}float pn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(ph(i),ph(i+vec2(1,0)),f.x),mix(ph(i+vec2(0,1)),ph(i+vec2(1,1)),f.x),f.y);}float pw(vec2 p,float t){return pn(p*.9+t*.4)*.5+pn(p*2.3-t*.6)*.3+pn(p*.11+t*.05)*.9+pn(p*vec2(4.1,6.3)+vec2(t*.8,-t*.6))*.13+pn(p.yx*vec2(9.,14.)-t*1.1)*.045;}`)
.replace('#include <normal_fragment_maps>',`#include <normal_fragment_maps>
{vec2 p=vFogW.xz;float px=max(length(fwidth(p)),.05),e=max(.045,px),a=.055/(1.+px*.9)+.02*pn(p*.012+uTime*.01);float c=pw(p,uTime);vec3 g=vec3(pw(p+vec2(e,0.),uTime)-c,0.,pw(p+vec2(0.,e),uTime)-c)/e*a;normal=normalize(normal-(viewMatrix*vec4(g,0.)).xyz);}`)
.replace('#include <aomap_fragment>',`#include <aomap_fragment>
// The far bank stands on its head in still water: the mirrored ray runs over the map of heights until something is taller than it.
{vec3 pv=normalize(vFogW-cameraPosition),pn_=normalize(inverseTransformDirection(normal,viewMatrix)+vec3(0.,.6,0.)),pr=reflect(pv,pn_);pr.y=max(abs(pr.y),.004);// Each ripple tips the mirror: its near side looks up past the trees to the sky, its far side lower into them. So the edge of the bank breaks into slivers, and sky glints run through its reflection.
vec2 ru=mat2(.86,.51,-.51,.86)*vFogW.xz;float rx=max(length(fwidth(vFogW.xz)),.02),r1=1.-smoothstep(.12,.5,rx),r2=1.-smoothstep(.6,2.6,rx),r3=1.-smoothstep(2.5,10.,rx);
float rip=(pn(ru*vec2(2.7,1.5)+uTime*vec2(.9,.1))-.5)*r1+(pn(ru*vec2(.66,.36)+uTime*vec2(.35,.05)+7.)-.5)*r2+(pn(ru*vec2(.17,.09)+uTime*vec2(.09,.02)+3.)-.5)*r3*.8;pr.y*=max(.25,1.+1.3*rip);
float pj=ph(gl_FragCoord.xy),gust=smoothstep(.46,.72,pn(vFogW.xz*vec2(.013,.021)+uTime*.012)*.62+pn(vFogW.xz*.055-uTime*.02)*.38),hit=0.,ps=7.+3.*pj;vec4 fh=vec4(0.);for(int i=0;i<12;i++){vec3 q=vFogW+pr*ps/max(length(pr.xz),.05);vec4 k=texture2D(uSky,(q.xz-uSkyB.xy)*uSkyB.zw);float top=k.b*191.25+k.g*255.,h1=smoothstep(-1.-ps*(.012+.05*gust),2.5+ps*(.03+.10*gust),top-q.y)*step(1.5,k.g*255.)*(1.-smoothstep(3000.,3700.,max(abs(q.x-uWinC.x),abs(q.z-uWinC.y))));if(h1>.4&&fh.w==0.)fh=vec4(q,1.);hit=max(hit,h1);ps*=1.42;}
hit*=1.-smoothstep(.16,.62,rip)*(.45+.4*gust);
// What it lands on: lit crowns with dark gaps between them, about as wide as real ones, drawn out downwards by the ripples.
vec2 fp=fh.xz-uWinC;float fc=pn(fp*.09+vec2(fh.y*.13,3.))*.55+pn(fp*.21+vec2(5.,fh.y*.24))*.45;vec3 bankC=mix(vec3(.08,.11,.055),vec3(.27,.33,.15),smoothstep(.25,.8,fc));bankC=mix(vec3(.13,.165,.092),bankC,fh.w);
reflectedLight.indirectSpecular*=mix(vec3(1.),bankC,hit*(.92-.34*gust));reflectedLight.directSpecular*=1.-hit;
// Fresh water here is brown-green with leaf stain, which dulls the blue it mirrors.
float wl_=dot(reflectedLight.indirectSpecular,vec3(.3,.6,.1));reflectedLight.indirectSpecular=mix(reflectedLight.indirectSpecular,wl_*vec3(.98,1.02,.95),.35)*(1.+1.5*(1.-uNightK)*(1.-hit*.75));}`)};
const paintMat=roadPaint(),rodMat=rodMaterial();family('streets',[estateMat('court')!,estateMat('pool')!,estateMat('yardwall')!,paintMat]);
const wearMat=wearMaterial();
const material=(n:string)=>n==='facade'||n==='facade-small'?facadeMaterial():n==='roadpaint'?paintMat:n==='wear'?wearMat:n==='rod'?rodMat:n==='fine'?mat('fabric'):n==='pond'?pondMat:estateMat(n)??mat(n as any);
/** Railings and nets are see-through, so they come after the water (5) or it paints over them. */const over=(o:T.Mesh,mat:string)=>{if(mat==='rod'||mat==='net')o.renderOrder=6.5;return o};
/** Has this material a shader that reads packed shapes (`squeeze`) safely? Tile surfaces, floodstone and the bridges' iron normalize `wn` and use world-space `wp`; iron's own `aP` is left as it is.
    Not so `pane` (its `wn` is not normalized) and `branch` (it reads the shape's own metres). */
const tiled=(m:T.Material|T.Material[])=>{if(Array.isArray(m))return false;if(m.name==='floodstone'||m===ironMat())return true;try{const t=material(m.name);return t===m||t.customProgramCacheKey()===m.customProgramCacheKey()}catch{/* no such surface */return false}};
const big=(m:AreaModule)=>!PHONE||!!m.skyline||TALL.has(m.id);
// Last span of the PIE slip beside Toh Guan Road (w135956123).
const slipStart:Pt=[-11965.2,-6160],slipEnd:Pt=[-11982.3,-6132.8];
/** Metres at which a hand-made place is built, and beyond which it goes again. */
const reachOf=(m:AreaModule)=>Math.min(big(m)?LEVEL.reach:LEVEL.reach2,m.near??1/0),leaveOf=(m:AreaModule)=>big(m)?LEVEL.leave:LEVEL.leave2;
/** A tile's streets and floors: standing, on their way, given up on, or not on the map. */
export type Piece='ready'|'waiting'|'failed'|'none';
export type Step='ground'|'landmark'|'green';
/** A promise and the word that keeps it. */const gate=()=>{let go=()=>{};const p=new Promise<void>(ok=>{go=ok});return{p,go}};
// Some bridges are built in one street tile even where the approach stairs
// are in another. Request them by the ground they cover. Only list the part
// outside the owning tile, so an unrelated street need not wait for them.
const extensions=[
  // kingAlbertBridge.ts, north stair and landing over Dunearn Road.
  {i:-16,j:-11,x0:-8081,x1:-8044,z0:-5673,z1:-5632},
  // siglapBridge.ts, foot of the seaward stair in East Coast Park.
  {i:13,j:-5,x0:6981,x1:6999,z0:-2024,z1:-2019}
];
function streetDistance(i:number,j:number,x:number,z:number){
  let d=Math.hypot(Math.max(i*TILE-x,0,x-(i+1)*TILE),Math.max(j*TILE-z,0,z-(j+1)*TILE));
  for(const b of extensions)if(b.i===i&&b.j===j)
    d=Math.min(d,Math.hypot(Math.max(b.x0-x,0,x-b.x1),Math.max(b.z0-z,0,z-b.z1)));
  return d
}

export class Island{
  root=new T.Group();world=new World();water!:Water;windows:Windows;flora!:Flora;traffic=new Traffic();shrubs=new Shrubs();working:Working;far?:Far;live:Live[]=[];data!:Ctx['data'];index!:Index;terrain!:TerrainData;
  tiles=new Map<string,Tile>();have=new Set<string>();private free:TilePort[]=[];private pool:TilePort[]=[];private jobs=new Map<number,{ok:(v:any)=>void;no:(e:any)=>void;w:TilePort;init?:boolean;what?:string;at?:number;key?:string;extra?:boolean;/** Was free all along. */free?:boolean;part?:(p:any)=>void}>();private nid=1;/** What every worker is told first, and the signs once they have come: null if they never will. */private brief:Record<string,unknown>|null=null;private signs?:ArrayBuffer|null;private staff=1;private still=0;private spot:Pt=[0,0];private t=0;private order:[number,Tile][]=[];private wait=0;busy=0;
  /** Metres out to which full tiles are kept. */ radius=LEVEL.radius;nearR=LEVEL.near;sharpR=LEVEL.sharp;loaded=0;workMs:number[]=[];
  readonly ground={height:(x:number,z:number)=>this.height(x,z),shore:(x:number,z:number)=>this.shore(x,z),isBeach:(x:number,z:number)=>this.grid(x,z,'B')/255,stand:(x:number,z:number)=>this.stand(x,z)} as any;
  constructor(public mods:AreaModule[],private env:Env,private renderer:T.WebGLRenderer,private water0:any={}){const self_=this;Object.defineProperty(this.ground,'d',{get(){return self_.data}});this.root.name='island';this.working=new Working(env,(x,z)=>this.height(x,z),()=>this.covered);if(!LEVEL.deferWorking)this.root.add(this.working.group);this.windows=new Windows(this.renderer);this.world.terrain=(x,z)=>this.stand(x,z)}
  private groundSample(){
    const m=groundMaterial();Object.assign(m.userData.u,{tA:{value:null},tB:{value:null},tO:{value:new T.Vector3()}});
    return m
  }
  /** The shaders of what is still on its way, the slowest first. */
  private early(){const F=this.env.forge,G=this.groundSample();
    F.early([[facadeMaterial()],[mat('concrete')],[G,{plain:true}],[this.far0.ground,{plain:true}],[this.far0.walls],[paintMat],[panel,{later:true}],[bulb('walk'),{later:true}],[pondMat,{later:true}],[mat('fabric'),{later:true}],[wearMat,{later:true}],[rodMat,{later:true}]]);F.shadows()}
  private far0=new Far();/** The map's own files. Pictures that only make things finer wait for them, so they never share the line. */ files:Promise<unknown>=Promise.resolve();
  /** Plants may be drawn. */ green=false;/** Goes on only when tiles may be shown. */ private shown:Promise<unknown>=Promise.resolve();
  private gates={ground:gate(),landmark:gate(),green:gate(),/** The first view is finished. */open:gate()};/** The game has asked for its first view. */private begun=false;/** Street parts may come, */private planted=false;/** and so have the names on their signs, or they never will. */private signed=packedMap;
  /** A loading screen hides the picture until Game.live ends it, so nothing has to pace for live frames yet. */ covered=!PHONE||LEVEL.stages;
  /** The order of a phone's first visit, so that it never holds everything half made at once: the ground, the landmarks in view, plants and the pictures of trees, and after `green` the rest.
      Every step has a time limit. A laptop does all of it side by side as soon as there is ground. */
  after(s:Step):Promise<void>{return LEVEL.stages?this.gates[s].p:calm}
  private async steps(){const[x,z]=this.spot,till=(ok:()=>boolean)=>{const g=gate();this.kick=()=>{if(ok())g.go()};this.kick();return Promise.race([g.p,rest(12000)])};await this.gates.ground.p;
    await till(()=>this.begun&&!this.missing(x,z,1300).length);this.gates.landmark.go();/* What waits for `calm` (the land's picture, the wall of plants) would share the line with the first tiles: on a phone it waits for the landmarks too. */calmed();crumb('landmark');await till(()=>this.green&&bakeMs>0);this.kick=()=>{};this.planted=true;this.gates.green.go();crumb('green')}
  /** Looks whether the step that `steps` waits for is done. Every update asks, and whatever may have finished one. */private kick=()=>{};
  private cancelled=false;
  private outages=0;
  private retryAt=0;
  private refillPending=false;
  onUnavailable=()=>{};
  /** After a pool-wide outage, let one worker finish a real job before
      asking the browser for the rest. A missing script can affect every slot. */
  private hire(){
    if(this.cancelled||this.pool.length>=this.staff)return;
    this.still=0;
    let probe=this.outages>0;
    const refill=this.pool.length>0;
    const fresh=Array.from({length:probe?1:this.staff-this.pool.length},()=>{
      let served=false;
      let started=false;
      const drop=(reason?:Error)=>{
        if(!this.brief||!this.pool.includes(w))return;
        this.pool=this.pool.filter(p=>p!==w);
        this.free=this.free.filter(p=>p!==w);
        this.recent.delete(w);
        this.primed.delete(w);
        if(!this.pool.length)this.planned=[];
        if(this.pool.length<2&&this.primed.size){
          for(const p of this.primed.keys())p.postMessage({id:-3,what:'retain',keys:[]} satisfies Ask);
          this.primed.clear()
        }
        for(const [id,j] of this.jobs)if(j.w===w){
          this.jobs.delete(id);
          j.no(reason&&j.init?reason:new MapConnectionError(started?'Map worker interrupted':'Could not download the map worker'))
        }
        if(!this.pool.length&&++this.outages>=3){
          this.stopLoading();
          this.onUnavailable();
          return
        }
        // Delay the queue on any runtime disruption so another worker does not
        // consume a retry inside the same blip. Only re-hire a slot that was
        // not a failed refill, so a broken script cannot spin.
        const shouldHire=!this.pool.length||!refill||served;
        if(shouldHire||started){
          this.retryAt=performance.now()+800;
          this.refillPending=this.refillPending||shouldHire;
          this.pending=1
        }
      };
      const w=new TilePort(({data})=>{
        const j=this.jobs.get(data.id);
        if(!j){started=true;return}
        if(data.part){started=true;j.part?.(data.part);return}
        if(j.init&&!data.ok){
          w.terminate();
          drop(new Error(data.error));
          return
        }
        started=true;
        this.jobs.delete(data.id);
        if(!data.ok&&j.key)this.recent.get(j.w)?.delete(j.key);
        if(!j.free)this.free.push(j.w);
        if(data.ok&&!j.init){
          served=true;this.outages=0;
          if(probe){probe=false;this.hire()}
        }
        data.ok?j.ok(data):j.no(new Error(data.error));
        // While the loading screen covers the bay, the single worker can
        // take another tile immediately. In play the camera sets the order.
        if(!this.flora||this.warmStreet&&this.covered&&!this.opening&&this.order.some(([,t])=>t.state===0))
          this.feed(...this.spot,0)
      },()=>drop());
      return w
    });
    this.pool.push(...fresh);
    if(this.pool.length>1&&this.planned.length){
      this.planned=[];
      this.pool[0].postMessage({id:-3,what:'retain',keys:[]} satisfies Ask)
    }
    if(this.brief)void this.instruct(fresh).catch(e=>console.warn('tile worker: '+e.message))
  }
  private instruct(workers=this.pool){
    const ready=workers.map(w=>new Promise<void>((ok,no)=>{
      const id=this.nid++;
      this.jobs.set(id,{ok,no,w,free:LEVEL.stages,init:true});
      w.postMessage({id,what:'init',...this.brief});
      // Messages stay ordered. A phone can dispatch the first tile immediately.
      if(LEVEL.stages)this.free.push(w);
      if(this.signs!==undefined)w.postMessage({id:-1,what:'signs',data:this.signs})
    }));
    // A laptop can carry on with the rest of the pool if one request fails.
    return Promise.any(ready).catch((e:AggregateError)=>{throw e.errors[0]})
  }
  stopLoading(){
    this.cancelled=true;
    this.retryAt=0;this.refillPending=false;
    this.pool.forEach(w=>w.terminate());
    this.pool=[];this.free=[];this.distant=null;
    for(const j of this.jobs.values())j.no(new MapConnectionError('Loading stopped'));
    this.jobs.clear();this.primed.clear();this.planned=[]
  }
  /** Has the one worker of a phone fetch the files of the whole first view while it builds the first tile, instead of one round trip a tile. */
  private prefetch(x:number,z:number){
    if(this.pool.length!==1)return;
    // The default landing prepares every place within reach, including the
    // ones behind the player. Follow the same bounds and distances as want().
    const surround=!!this.priority;
    const m=this.mods.filter(m=>surround?this.boxDist(m,x,z)<reachOf(m):this.shows(m,x,z,1300));
    const l:[number,Tile|{key:string;i:number;j:number}][]=this.order.filter(([d])=>surround||d<700);
    const got=new Set(l.map(q=>q[1].key));
    for(const mod of m)this.eachTile(mod,(i,j,key)=>{if(got.has(key)||!this.have.has(key))return;got.add(key);l.push([Math.hypot(Math.max(i*TILE-x,0,x-(i+1)*TILE),Math.max(j*TILE-z,0,z-(j+1)*TILE)),{key,i,j}])});
    const urls=l.filter(([d,t])=>d<=this.radius+LEVEL.dropKeep||!supports.has(t.key)).sort((a,b)=>this.rank(a)-this.rank(b)||a[0]-b[0]).slice(0,surround?36:20).map(([d,t])=>({k:t.key,url:this.url(t),near:surround&&d<this.nearR}));
    this.stocked=true;this.pool[0].postMessage({id:-2,what:'prefetch',urls})
  }
  /** There is work and nobody to do it: they are on their way, ask again later. */
  private lack(){
    if(this.pool.length)return false;
    if(this.cancelled)return true;
    this.hire();
    this.pending=1;return true
  }
  private pendingPaint=new Set<T.Texture>();
  private doze(dt:number){
    const n=this.pool.length;
    this.still=n&&!this.opening&&this.farIn&&!this.distant&&!this.busy&&!this.pending&&!this.jobs.size&&this.free.length===n?this.still+dt:0;
    if(this.still<LEVEL.rest)return;
    // Offscreen tiles can still have GPU-backed bitmaps owned by the worker. Upload one per idle frame before retiring it.
    const next=this.pendingPaint.values().next().value;
    if(next){
      if(this.env.forge.idle)this.renderer.initTexture(next);
      return
    }
    this.pool.forEach(w=>w.terminate());this.pool=[];this.free=[];this.primed.clear();this.planned=[]
  }
  private async readTerrain(index:Promise<Index>){
    if(import.meta.env.PROD){
      try{
        const data=await readMap(ROOT+'relief.gz',unzip);
        const {nx,nz}=(await index).terrain;
        return decodeHeights(data,nx,nz)
      }catch{/* A previous deployment still has the original grid. */}
    }
    const bytes=await readMap(ROOT+'terrain.bin',unzip);
    const q=new Int16Array(bytes),h=new Float32Array(q.length);
    for(let i=0;i<q.length;i++)h[i]=q[i]/10;
    return h
  }
  /** `spot`: where the first view stands. */
  async load(step:(f:number,what:string)=>void,spot:Pt,leaves:()=>Promise<unknown>,firstArea?:string){
    this.warmStreet=PHONE&&!!firstArea&&packedMap;
    this.priority=firstArea?this.mods.find(m=>m.id===firstArea):undefined;
    joinSurfaces();step(.05,'Reading the map');const index=get(ROOT+'index.json'),files=this.files=Promise.all([index,this.readTerrain(index),downtown()]),gone=this.working.replaces();this.spot=spot;this.staff=LEVEL.hands===1?1:clamp((navigator.hardwareConcurrency||6)-3,2,LEVEL.hands);
    // Observe errors right away while the map loads. A slow directory
    // must not delay the first terrain job.
    const places=Promise.allSettled(this.mods.map(m=>{const u=placeUrl[`../../data/places/${m.id}.json`];return u?get(u):null}));let made=()=>{};const body=new Promise<void>(ok=>{made=ok});this.shown=body;const green=Promise.all([body,this.after('landmark').then(leaves)]);if(LEVEL.stages)void this.steps();void this.gates.ground.p.then(()=>crumb('ground'));
    this.hire();
    // Let the first streets have the connection. Then fetch the landmark
    // modules together, while still building their geometry one at a time.
    this.importing=!PHONE&&packedMap;
    if(firstArea||this.importing)void this.gates.ground.p.then(async()=>{
      const jobs:Promise<unknown>[]=[];
      for(const m of this.mods)if(m.preload&&(firstArea?this.boxDist(m,...spot)<reachOf(m):this.shows(m,...spot,1300)))
        jobs.push(m.preload());
      await Promise.race([Promise.allSettled(jobs),rest(8000)]); // Builds handle individual failures.
      this.importing=false
    });
    // The card is idle while the map downloads, and shaders are the longest part of a first visit.
    this.early();
    const[idx,heights,d]=await files;this.index=idx;for(const t of idx.tiles)this.have.add(t[0]+'_'+t[1]);this.data=d;this.terrain={...idx.terrain,heights:heights as any};crumb('map');
    const skip=[...this.mods.flatMap(m=>m.replaces??[]),...await gone],facades=Object.assign({},...this.mods.map(m=>m.facades??{})),paint=[...this.mods.flatMap(m=>m.paint??[]),...this.working.paint];
    // Every tile needs the workers' terrain and nothing else from here, so they start on the first ones while plants and cars take shape.
    this.want(...spot,0);this.brief={terrain:this.terrain,skip,facades,paint,bare:this.working.bare,...(PHONE?{cfg:{hot:LEVEL.hot,spill:LEVEL.spill,small:LEVEL.small,map:!new URLSearchParams(location.search).has('clean')}}:{})};const workers=this.instruct();if(LEVEL.stages){this.feed(...spot,0);this.prefetch(...spot)}
    // The stadium tiles have a second ground shader. Their meshes can arrive on the first playable frame.
    if(this.order.some(([,t])=>hasLoop(t.i*TILE,t.j*TILE,TILE))){
      const m=this.groundSample();markLoop(m);this.env.forge.early([[m,{plain:true}]])
    }
    if(!packedMap)void (LEVEL.stages?this.after('green'):calm).then(async()=>{
      const data=await this.earlySigns??await this.readSigns();
      this.earlySigns=undefined;
      this.signs=data; // A replacement worker needs these, even on a laptop.
      this.signed=true;this.pool.forEach(w=>w.postMessage({id:-1,what:'signs',data}))
    });performance.mark('workers');
    const [flora,,lists]=await Promise.all([rest().then(()=>Flora.create()),workers,places]);
    const directories=lists.map(list=>{
      if(list.status==='rejected')throw list.reason;
      return list.value
    });
    this.root.add(this.traffic.group,this.windows.glints.group);/* The pictures of trees are taken from the scanned leaves the first time one is drawn. */void green.then(()=>{this.root.add(flora.group,this.shrubs.group);this.green=true;this.kick()});this.traffic.glints=this.windows.glints;this.water=new Water(air=>this.hideInMirror(air),winUniforms.uShore,skyUniforms.uWinC,this.water0);this.root.add(this.water.mesh);
    const work=()=>this.working.load().then(()=>{this.windows.extra.set('works',this.working.light.list);this.windows.touch()}).catch(e=>{console.warn('working island: '+e.message);this.working.ready=true}),works=LEVEL.deferWorking?this.after('green').then(()=>this.woken):LEVEL.stages?this.after('green').then(work):work();
    if(LEVEL.deferWorking){/* Nothing waits for what sleeps. */this.working.ready=true;void this.working.sites().then(near=>{this.rouse=(x,z,y)=>{if(y<=300&&!near(x,z))return;this.rouse=null;this.working.ready=false;
      // An airport, harbour or high flight needs every working model.
      // Let the opening tiles and shaders go first.
      void this.after('landmark').then(()=>this.working.prepare()).catch(()=>{});
      this.woken=this.after('green').then(()=>{this.root.add(this.working.group);return work()})}},e=>console.warn('working island: '+e.message))}
    directories.forEach((pl,i)=>this.live.push({mod:this.mods[i],root:new T.Group(),updates:[],kit:null as any,places:pl?.places??[],built:false,building:false,glow:new GlowList()}));this.flora=flora;made();
    void this.far0.load(ROOT,this.index,this.terrain,new Set(skip)).then(async f=>{this.far=f;this.root.add(f.group);this.tiles.forEach(t=>f.mask(t.i,t.j,!!t.g.parent&&t.g.visible));if(LEVEL.stages){await this.after('green');await Promise.race([works,rest(12000)]);/* Start the distant squares when the opening view is ready. */await this.gates.open.p}this.distant=this.askFar}).catch(e=>{console.warn('far view: '+e.message);this.farIn=true})}
  /** A phone leaves ships, ports and airfields out until the eye is over 300 m up or near one, then loads them once. Null when there is nothing to wake. */ private rouse:((x:number,z:number,y:number)=>void)|null=null;private woken:Promise<unknown>=Promise.resolve();
  /** Asks for the buildings beyond the tiles. They take one worker a while, so what stands near by goes first. */ private distant:((x:number,z:number)=>void)|null=null;/** They stand, or never will. */ farIn=false;/** Where the eye was when they were last asked for. */private farAt:Pt=[0,0];private farBusy=false;
  // During a jump keep just the original skyline and the latest target.
  // The frame after landing can release the former, including on cancellation.
  private trip?:{to:T.Vector3;skyline:Set<T.Mesh>};
  private squares(){return (this.far?.group.children.filter(o=>o.name==='far-blocks')??[]) as T.Mesh[]}
  private outside({position:p}:T.Mesh,x:number,z:number){
    return Math.hypot(Math.max(Math.abs(p.x-x)-2048,0),Math.max(Math.abs(p.z-z)-2048,0))>LEVEL.far
  }
  private trimFar(x:number,z:number){
    for(const o of this.squares())if(this.outside(o,x,z)&&!this.trip?.skyline.has(o)){
      o.removeFromParent();o.geometry.dispose()
    }
  }
  /** A phone holds only the squares round the eye. Ask for the ones it lacks. */
  private askFar=async(x:number,z:number,fails=0)=>{
    const f=this.far!,url=new URL(ROOT+'far.bin',location.href).href,r=LEVEL.far,part=r<1/0;
    this.distant=null;this.busy++;this.farBusy=true;this.farAt=[x,z];
    const have=part?this.squares().filter(o=>!this.outside(o,x,z)).map(o=>o.position.x+','+o.position.z):undefined;
    let err:unknown;
    const v=await this.ask((part?{what:'far',url,x,z,r,have}:{what:'far',url}) as any)
      .catch(e=>{err=e;console.warn('far buildings: '+e.message);return null});
    this.busy--;this.farBusy=false;
    if(v){
      f.blocks(v.chunks);
      if(part)this.trimFar(x,z)
    }else if(!this.cancelled){
      const next=fails+(err instanceof MapConnectionError?1:2);
      if(next<3){
        // Recheck the current view through the normal queue. A jump may
        // have changed which squares belong in the skyline.
        this.distant=(x,z)=>this.askFar(x,z,next);
        return
      }
    }
    if(!this.farIn)crumb('far');this.farIn=true;
    if(v)this.more()
  };
  // Multi-worker laptops: per-worker hot-cache ownership (for near & paint)
  // and 1- or 2-tile prefetch ownership bounded strictly below the worker's
  // 2 s prepare() abort window. Phone paths stay untouched.
  private recent=new WeakMap<TilePort,Set<string>>();
  private primed=new Map<TilePort,string[]>();
  private importing=false;
  private readyWorker(key:string){
    for(let i=0;i<this.free.length;i++)if(this.recent.get(this.free[i])?.has(key))return i;
    return -1
  }
  private hasPlan(w:TilePort){
    return this.primed.get(w)?.some(k=>this.tiles.get(k)?.state===0)
  }
  private unprimedWorker(){return this.free.findIndex(w=>!this.hasPlan(w))}
  private ownerBusy(key:string){
    if(PHONE||this.pool.length<2||this.readyWorker(key)!==-1)return false;
    const now=performance.now();
    for(const j of this.jobs.values())
      if(j.what!=='far'&&now-(j.at??0)<600&&this.recent.get(j.w)?.has(key))return true;
    return false
  }
  private claimedKeys(exclude?:TilePort){
    const now=performance.now(),out=new Set<string>();
    for(const [w,keys]of this.primed){
      if(w===exclude)continue;
      let live=this.free.includes(w);
      if(!live)for(const j of this.jobs.values())if(j.w===w&&j.what!=='far'&&now-(j.at??0)<1500){live=true;break}
      if(!live){
        this.primed.delete(w);
        w.postMessage({id:-3,what:'retain',keys:[]} satisfies Ask);
        continue
      }
      for(const k of keys)if(this.tiles.get(k)?.state===0)out.add(k)
    }
    return out
  }
  private get lookahead(){return this.pool.length*2+2}
  private pickBase(list:[number,Tile][],d:number,t:Tile){
    // Retries never get prefetched. Otherwise a primed tile would
    // always win and a failed street could wait behind the whole city.
    if(t.seen)return{t,wi:-1};
    for(let i=0;i<this.free.length;i++)if(this.primed.get(this.free[i])?.includes(t.key))return{t,wi:i};
    const near=d<this.nearR,top:Tile[]=[],limit=this.lookahead;
    for(const [ud,u]of list)if(u.state===0){
      if(near&&ud>=this.nearR){if(!this.priority)break;continue}
      top.push(u);if(top.length===limit)break
    }
    for(let i=0;i<this.free.length;i++){
      const keys=this.primed.get(this.free[i]),u=keys?top.find(q=>keys.includes(q.key)):undefined;
      if(u)return{t:u,wi:i}
    }
    const claimed=this.claimedKeys();
    if(claimed.has(t.key)){
      const open=top.find(u=>!claimed.has(u.key));
      if(open)return{t:open,wi:-1};
      // The owner can be a single street away from consuming this file.
      // Give it one network round trip before letting a view-critical
      // tile bypass the queue. Never wait behind a slow or lost worker.
      if(near||this.facingOnly){
        const now=performance.now();
        for(const j of this.jobs.values())if(now-(j.at??0)>=120&&this.primed.get(j.w)?.includes(t.key))return{t,wi:-1}
      }
      return null
    }
    return{t,wi:-1}
  }
  private nextFor(w:TilePort,list:[number,Tile][],skipKey:string){
    const claimed=this.claimedKeys(w),plan:Tile[]=[];
    // Keep in-flight reads near the front, but release distant ones
    // after a change of direction even if still inside the loading radius.
    const existing=this.primed.get(w);
    if(existing){
      let remaining=this.lookahead;
      for(const [,u]of list)if(u.state===0){
        if(!u.seen&&u.key!==skipKey&&!claimed.has(u.key)&&existing.includes(u.key))plan.push(u);
        if(!--remaining)break
      }
    }
    const limit=this.pool.length>2?1:2;
    if(!(this.fed&&this.importing)&&plan.length<limit){
      let skip=0;
      for(const f of this.free)if(!this.hasPlan(f))skip++;
      for(const j of this.jobs.values())if(j.init)skip++;
      for(const [d,u]of list){
        // The first free worker will take the skyline once the inner ring is dispatched.
        if(this.distant&&d>=700&&this.rank([d,u])!==1)continue;
        if(u.state!==0||u.seen||u.key===skipKey||claimed.has(u.key)||plan.includes(u))continue;
        if(skip>0){skip--;continue}
        plan.push(u);
        if(plan.length===limit)break
      }
    }
    if(plan.length)this.primed.set(w,plan.map(u=>u.key));else this.primed.delete(w);
    return plan.map(u=>({k:u.key,url:this.url(u)}))
  }
  /** Re-dispatch freed laptop workers immediately while #still hides the canvas,
      after the completed tile updates its state (never on error, never after live). */
  private more(){
    if(PHONE||this.cancelled||!this.covered||!this.sought||!this.free.length)return;
    const at=this.destination??this.eye;
    this.feed(at.x,at.z,Math.max(0,at.y-this.height(at.x,at.z)))
  }
  private ask(m:Partial<Ask>&{what:string},part?:(p:any)=>void,pickNext?:(w:TilePort)=>{k:string;url:string}[],workerIndex=-1):Promise<any>{
    const multi=!PHONE&&this.pool.length>1;
    const key=multi&&(m.what==='base'||m.what==='near'||m.what==='paint')?m.i+'_'+m.j:undefined;
    const hit=multi&&key?this.readyWorker(key):-1;
    const i=multi&&workerIndex>=0&&workerIndex<this.free.length?workerIndex:hit>=0?hit:multi?this.unprimedWorker():-1;
    const w=i>=0?this.free.splice(i,1)[0]:multi?this.free.shift():this.free.pop();
    /* Those who ask look for a free one first. */
    if(!w)return Promise.reject(new MapConnectionError('No available map worker'));
    if(multi&&m.what==='far'&&this.primed.delete(w))
      w.postMessage({id:-3,what:'retain',keys:[]} satisfies Ask);
    if(key){
      let keys=this.recent.get(w);
      if(!keys)this.recent.set(w,keys=new Set());
      keys.delete(key);keys.add(key);
      if(keys.size>LEVEL.hot)keys.delete(keys.values().next().value!)
    }
    const msg=multi&&pickNext?{...m,next:pickNext(w)}:m;
    const id=this.nid++;
    return new Promise((ok,no)=>{
      this.jobs.set(id,{ok,no,w,what:m.what,at:performance.now(),key,part});
      w.postMessage({...msg,id})
    })
  }
  // ---- heights and shores under any point ----
  private grid(x:number,z:number,k:'H'|'S'|'B'|'P'):number{
    const i=Math.floor(x/TILE),j=Math.floor(z/TILE),t=this.tiles.get(i+'_'+j);
    const field=t?.base?.[k]??(k==='H'?t?.levels:undefined);
    if(field)return gridHeight(field,x-i*TILE,z-j*TILE);
    return k==='H'?this.rough(x,z):k==='S'?(this.rough(x,z,true)>.5?50:-50):k==='P'?40:0
  }
  private rough(x:number,z:number,raw=false){const t=this.terrain,u=clamp((x-t.x0)/t.cell,0,t.nx-1.001),v=clamp((z-t.z0)/t.cell,0,t.nz-1.001),i=u|0,j=v|0,f=u-i,g=v-j,k=j*t.nx+i,H=t.heights,y=lerp(lerp(H[k],H[k+1],f),lerp(H[k+t.nx],H[k+t.nx+1],f),g);return raw?y:Math.max(1.8,tengahHeight(x,z,y))}
  height(x:number,z:number){return this.grid(x,z,'H')}
  /** Height of the ground as it is drawn close by, for feet and wheels. No strings, no garbage: traffic asks hundreds of times a frame. */
  private under=(x:number,z:number)=>{
    // Seat wheels on the low canal bridges at International and Yuan Ching roads.
    if(x>=-16810&&x<=-16782&&z>=-4736&&z<=-4719||
       x>=-14990&&x<=-14971&&z>=-6382&&z<=-6352||
       // The Rail Corridor passes below Queensway, North Buona Vista Road and Commonwealth Avenue.
       x>=-6400&&x<=-6310&&z>=-1024&&z<=-850||
       x>=-7215&&x<=-7135&&z>=-2650&&z<=-2475||
       // The trail cuts leave the ground below the carriageway on Lentor
       // Avenue, Anchorvale Bridge, Choa Chu Kang Link, Punggol Way and Punggol Bridge. A box
       // reaches past the ends of the decks: with one axle on the road and
       // the other on the bank below, a vehicle sinks and tilts.
       x>=-3200&&x<=-3160&&z>=-13062&&z<=-13004||
       x>=3220&&x<=3385&&z>=-12480&&z<=-12430||
       x>=-11548&&x<=-11485&&z>=-12105.5&&z<=-12063||
       x>=5940&&x<=5988&&z>=-14542&&z<=-14496||
       x>=3310&&x<=3530&&z>=-12880&&z<=-12818||
       // Seletar South Link, whole: both its ends stand less than a metre above the bank.
       x>=3970&&x<=4212&&z>=-13725&&z<=-13495||
       // Both bridges of Pan-Island Expressway over Kheam Hock Road.
       x>=-4066&&x<=-4014&&z>=-5078&&z<=-5027||
       // The ends of Ang Mo Kio North Flyover, where the banks fall away below the deck.
       x>=262&&x<=313&&z>=-10080&&z<=-10056||
       x>=249&&x<=291&&z>=-10190&&z<=-10166||
       // Both ends of the two slip roads over Rifle Range Road. The kerbs of the road below lie 1.5 m or more inside.
       z>=-6373&&z<=-6338&&(x>=-8520&&x<=(z<-6356?-8493.5:-8498)||x>=(z<-6356?-8483:-8487.5)&&x<=-8458)||
       // Both bridges of Upper Thomson Road at Springleaf Nature Park, down to the bank at each end.
       x>=-4335&&x<=-4293&&z>=-12796&&z<=-12758||
       overSubway(x,z)||onChantekDeck(x,z))
      return this.world.groundAt(x,z)??this.drawn(x,z);
    const ground=this.drawn(x,z);
    // The last PIE slip spans the canal at 7.7–8.1 m. The bank drops
    // over 4.5 m below it, and the cycle ramp above starts at 9.8 m.
    // Follow the diagonal span. A rear wheel on Toh Guan Road also
    // passes through the bounding box, on a separate 12 m deck.
    if(x>=-11992&&x<=-11959&&z>=-6160&&z<=-6120&&
       segDist(x,z,slipStart,slipEnd)<5.5)
      return this.world.groundAt(x,z,8.5,0)??ground;
    // At the Jurong East, Toh Guan, Whampoa and Simei ramp ends, keep wheels on
    // the low deck while excluding the flyover and tracks above it.
    if(x>=-12286&&x<=-12234&&z>=-6594&&z<=-6540||
       x>=-12394&&x<=-12343&&z>=-6443&&z<=-6388||
       x>=-12030&&x<=-11978&&z>=-6200&&z<=-6109||
       x>=678&&x<=735&&z>=-4930&&z<=-4865||
       x>=704&&x<=725&&z>=-5154&&z<=-5057||
       x>=10061&&x<=10186&&z>=-6324&&z<=-6164||
       x>=10254&&x<=10290&&z>=-6434&&z<=-6350||
       // Mandai Road over the Seletar Expressway. Both ends stand on the slopes of the cutting.
       x>=-5170&&x<=-5050&&z>=-13302&&z<=-13250)
      return this.world.groundAt(x,z,ground,4.5)??ground;
    return ground
  };
  private dt?:Tile;
  drawn(x:number,z:number){const i=Math.floor(x/TILE),j=Math.floor(z/TILE);if(this.dt?.i!==i||this.dt.j!==j||!this.dt.base)this.dt=this.tiles.get(i+'_'+j);return this.dt?.base?gridHeight(this.dt.base.H,x-i*TILE,z-j*TILE):this.rough(x,z)}
  shore(x:number,z:number){return this.grid(x,z,'S')}
  stand(x:number,z:number):number|null{const s=this.shore(x,z);if(s<.35&&(s<-9||this.grid(x,z,'B')<128))return null;
    const h=this.height(x,z),i=Math.floor(x/TILE),j=Math.floor(z/TILE),water=this.tiles.get(i+'_'+j)?.base?.water;
    if(!water)return h;
    const u=x-i*TILE,v=z-j*TILE;
    // Keep the sloping bank and the path along it. A wider inset reopens the narrow East Coast channel.
    const bank=(p:Pt[])=>p.some((a,k)=>segDist(u,v,a,p[(k+1)%p.length])<2);
    for(const a of water){
      // The concrete drain ends at a vertical wall. Its deck is an explicit floor.
      if(a.kind==='canal'){if(inRing(u,v,a))return null}
      else if(h<a.y&&inRing(u,v,a)&&!bank(a.poly)&&!a.holes?.some(bank)&&this.grid(x,z,'B')<128)return null
    }
    return h}
  /** Is there a building over this spot? To 4 m, and an open ground floor counts. Used to pick a place to arrive, never to block a walk. */
  built(x:number,z:number){const i=Math.floor(x/TILE),j=Math.floor(z/TILE),b=this.tiles.get(i+'_'+j)?.block;return !!b&&b.a[(clamp((z-j*TILE)/4|0,0,127)*128+clamp((x-i*TILE)/4|0,0,127))*4]>0}
  has(x:number,z:number,what:'base'|'near'='base'){const k=Math.floor(x/TILE)+'_'+Math.floor(z/TILE);if(!this.have.has(k))return true;const t=this.tiles.get(k);return !!t&&t.state===2&&(what==='base'||t.near===2)}
  /** A completed request can be a failed street. Only a successful one installs nearG and its floors. */
  openingStreet(x:number,z:number){
    const t=this.tiles.get(Math.floor(x/TILE)+'_'+Math.floor(z/TILE));
    if(!t||this.nearR<=0||t.nearG)return 'done';
    return t.state!==2||t.base&&t.near!==2?'waiting':'failed'
  }
  /** What there is to stand on at a point. `has` also says yes to a tile that
      was given up on, and to one that is not on the map. */
  piece(x:number,z:number,what:'base'|'near'='near'):Piece{
    const k=Math.floor(x/TILE)+'_'+Math.floor(z/TILE),t=this.tiles.get(k);
    if(!this.have.has(k))return 'none';
    if(!t||t.state!==2)return 'waiting';
    if(!t.base)return 'failed';
    if(what==='base'||this.nearR<=0||t.nearG)return 'ready';
    return t.near===2?'failed':'waiting'
  }
  private *around(x:number,z:number,reach:number){
    const west=Math.floor((x-reach)/TILE),east=Math.floor((x+reach)/TILE);
    const north=Math.floor((z-reach)/TILE),south=Math.floor((z+reach)/TILE);
    for(let j=north;j<=south;j++)for(let i=west;i<=east;i++)yield [i,j];
    for(const b of extensions){
      if(b.i>=west&&b.i<=east&&b.j>=north&&b.j<=south)continue;
      if(x+reach>=b.x0&&x-reach<=b.x1&&z+reach>=b.z0&&z-reach<=b.z1)yield [b.i,b.j]
    }
  }
  /** Giving up on a landmark is fine for a distant view, unsafe for a new arrival. */
  surroundings(x:number,z:number,reach:number):Exclude<Piece,'none'>{
    for(const [i,j] of this.around(x,z,reach)){
      const state=this.piece((i+.5)*TILE,(j+.5)*TILE);
      if(state==='failed'||state==='waiting')return state
    }
    // With no reach the point is inside the place, whether or not a trip has begun.
    for(const l of this.live)if(!l.built&&this.boxDist(l.mod,x,z)<=reach&&(!reach||this.atDestination(l.mod)))
      return (l.fails??0)>=3?'failed':'waiting';
    return 'ready'
  }
  /** Only the hand-built place at the pin, and only if it is in streaming range. */
  awaitingView(x:number,z:number){
    return this.live.some(l=>!l.built&&(l.fails??0)<3&&this.boxDist(l.mod,x,z)===0&&this.atDestination(l.mod))
  }
  /** Give whatever failed here a fresh start. Otherwise a street that was
      given up on stays missing for as long as its tile is kept. */
  revive(x:number,z:number,reach:number){
    for(const [i,j] of this.around(x,z,reach)){
      const t=this.tiles.get(i+'_'+j);
      if(t?.state!==2)continue;
      if(!t.base){t.state=0;t.seen=0}
      else if(t.near===2&&!t.nearG){t.near=0;t.nearFailures=0}
    }
    for(const l of this.live)if(!l.built&&!l.building&&l.fails&&this.boxDist(l.mod,x,z)<=reach){l.fails=0;l.after=0}
  }
  fromLatLon(lat:number,lon:number):Pt{return[(lon-103.856)*111291.6,-(lat-1.285)*110574.6]}
  toLatLon(x:number,z:number):Pt{return[1.285-z/110574.6,103.856+x/111291.6]}
  /** Nothing left to fetch, build or plant for this view. */
  get idle(){return this.farIn&&this.green&&this.working.ready&&this.busy===0&&this.sought&&!this.live.some(l=>l.building)&&this.pending===0&&this.windows.idle&&this.flora.idle&&this.env.forge.idle}
  private pending=1;/** True once the first list of tiles is made. High over the sea it is empty, and that is all there is. */private sought=false;
  // ---- streaming ----
  /** Above this many metres the whole island is one distant picture: full tiles would cost 14 ms a frame and show nothing more. */ ceiling=12000;private above=false;
  private want(x:number,z:number,y:number,arriving=false){this.above=y>this.ceiling*(this.above?.92:1);const R=this.above?-700:this.radius+LEVEL.rise*Math.min(1,y/50)+Math.min(LEVEL.climb,y*1.2),n=Math.ceil(R/TILE),ci=Math.floor(x/TILE),cj=Math.floor(z/TILE);const D=(i:number,j:number)=>streetDistance(i,j,x,z);
    for(let j=cj-n;j<=cj+n;j++)for(let i=ci-n;i<=ci+n;i++){const k=i+'_'+j;if(!this.have.has(k)||this.tiles.has(k)||D(i,j)>R)continue;this.tiles.set(k,{key:k,i,j,state:0,g:new T.Group(),quarters:[],asked:[],near:0,seen:0})}
    const onlyTowers=new Map<string,boolean>();
    if(!this.above)for(const l of this.live){
      if(l.built||(l.fails??0)>2)continue;
      // On laptops the normal streaming radius covers each local view.
      // Also request the shoreline under paths and groves beyond their bounds.
      if(LEVEL.leave===Infinity&&!l.mod.groundTiles)continue;
      if(!l.building&&this.boxDist(l.mod,x,z)>=reachOf(l.mod))continue;
      this.eachTile(l.mod,(i,j,key)=>{
        if(!this.have.has(key))return;
        onlyTowers.set(key,TALL.has(l.mod.id)&&onlyTowers.get(key)!==false);
        if(!this.tiles.has(key))this.tiles.set(key,{key,i,j,state:0,g:new T.Group(),quarters:[],asked:[],near:0,seen:0})
      })
    }
    this.order=[];for(const t of this.tiles.values()){const d=D(t.i,t.j);if(d>R+LEVEL.dropKeep&&!onlyTowers.has(t.key)){
      // Keep the view on screen until landing. A superseded request, well
      // outside this view, may still be discarded on the next jump.
      if(!arriving||Math.hypot((t.i+.5)*TILE-this.eye.x,(t.j+.5)*TILE-this.eye.z)>this.radius+LEVEL.rise+LEVEL.climb+LEVEL.dropKeep+TILE)this.drop(t);
      continue
    }
      const heightsOnly=d>R+LEVEL.dropKeep&&onlyTowers.get(t.key)&&!t.foundationFailed&&supports.has(t.key);
      if(heightsOnly&&t.state===0){
        const stored=this.levels.get(t.key);
        if(stored&&stored.until>Date.now()){t.levels=stored.H;t.state='heights'}
        else void this.support(t)
      }else if(!heightsOnly&&(t.state==='heights'||t.reading)){
        // A landmark already past ready() can still be waiting for its
        // model. Keep its exact heights until the full tile takes over.
        t.reading?.abort();t.reading=undefined;t.state=0
      }
      this.order.push([d,t])
    }
    this.order.sort((a,b)=>a[0]-b[0]);this.sought=true;
    // A turn back to loaded ground can leave no new job to trim the queue.
    if(this.planned.length){
      const keep=this.planned.filter(k=>this.order.some(([,t])=>t.key===k&&t.state===0));
      if(keep.length!==this.planned.length){
        this.planned=keep;
        this.pool[0]?.postMessage({id:-3,what:'retain',keys:keep} satisfies Ask)
      }
    }
    if(this.primed.size){
      for(const [w,keys]of this.primed){
        const keep=keys.filter(k=>this.order.some(([,t])=>t.key===k&&t.state===0));
        if(keep.length===keys.length)continue;
        if(keep.length)this.primed.set(w,keep);else this.primed.delete(w);
        w.postMessage({id:-3,what:'retain',keys:keep} satisfies Ask)
      }
    }
  }
  private drop(t:Tile){
    if(t.reading){t.reading.abort();t.reading=undefined;t.state=0}
    if(t.state===1||t.near===1)return;if(t.block)this.windows.blocksChanged();this.unNear(t);if(t.base?.longWalls)this.world.dropOwner('b'+t.key);t.g.traverse(o=>{(o as T.Mesh).geometry?.dispose()});t.block?.geo?.dispose();this.killGround(t.ground);t.quarters.forEach(q=>this.killGround(q));t.g.removeFromParent();if(t.block){this.flora.remove(t.key);this.far?.mask(t.i,t.j,false)}if(this.dt===t)this.dt=undefined;this.tiles.delete(t.key)}
  private killGround(m?:T.Mesh){
    if(!m)return;
    const material=m.material as T.Material;
    m.geometry.dispose();
    for(const texture of material.userData.tex as T.Texture[]){
      if(this.pendingPaint.delete(texture))(texture.image as ImageBitmap).close();
      texture.dispose()
    }
    material.dispose();m.removeFromParent()
  }
  private url(t:{key:string}){return new URL(`${ROOT}t/${t.key}.gz`,location.href).href}
  private priority?:AreaModule;
  private earlySigns?:Promise<ArrayBuffer|null>;
  private readSigns(priority:RequestPriority='auto'){
    return fetch(ROOT+'signs.bin',{priority}).then(r=>r.ok?r.arrayBuffer():null).catch(()=>null)
  }
  /** The download queue and the builder must put the same tiles first. */
  private rank([d,t]:[number,{i:number;j:number}]){
    if(!this.priority||d<=250)return 0;
    const b=this.priority.bounds;
    return t.i>=Math.floor(b.x0/TILE)&&t.i<=Math.floor(b.x1/TILE)&&
      t.j>=Math.floor(b.z0/TILE)&&t.j<=Math.floor(b.z1/TILE)?1:2
  }
  private buildOrder(){
    if(!this.priority||!this.free.length)return this.order;
    return this.order.slice().sort((a,b)=>this.rank(a)-this.rank(b))
  }
  // One worker can prepare a file while building a different tile. Only
  // look ahead into the current demand list, and never race the opening.
  private planned:string[]=[];
  private following(){
    if(!packedMap||this.pool.length!==1||this.covered||this.opening||this.stocked)return;
    const next:{k:string;url:string}[]=[];
    for(const [,t]of this.order)if(!t.state&&!t.seen){
      next.push({k:t.key,url:this.url(t)});
      if(next.length===3)break
    }
    this.planned=next.map(u=>u.k);
    return next
  }
  // 24 four-metre grids take 1.6 MB.
  private levels=new Map<string,{H:Float32Array;until:number}>();
  private async support(t:Tile){
    const stop=t.reading=new AbortController(),started=Date.now(),timer=setTimeout(()=>stop.abort(),2000);
    t.state=1;this.busy++;
    try{
      const response=await fetch(ROOT+'support/'+t.key+'.gz',{signal:stop.signal,priority:'low'});
      const until=immutableUntil(response,started),bytes=new Uint8Array(await unzip(response));
      if(!(until>Date.now())||stop.signal.aborted)throw new Error('Stale foundation');
      const H=readFoundation(localTerrain(this.terrain,t.i,t.j),t.i,t.j,bytes);
      t.levels=H;t.state='heights';
      this.levels.set(t.key,{H,until});
      if(this.levels.size>24)this.levels.delete(this.levels.keys().next().value!)
    }catch{
      if(t.reading===stop){t.foundationFailed=true;t.state=0}
    }finally{
      if(t.reading===stop)t.reading=undefined;
      clearTimeout(timer);
      this.busy--
    }
  }
  private warmStreet=false;
  private fed=false;/** Hand out work, nearest first. */
  private feed(x:number,z:number,y:number){
    if(this.cancelled)return;
    if(this.retryAt){
      if(performance.now()<this.retryAt){this.pending=1;return}
      this.retryAt=0;
      if(this.refillPending){this.refillPending=false;this.hire()}
    }
    this.pending=0;if(!this.fed&&this.sought&&this.order.every(([d,t])=>d>250||t.base||t.state===2)){this.fed=true;this.gates.ground.go();if(!LEVEL.stages)calmed()}if(LEVEL.far<1/0&&this.far&&this.farIn&&!this.farBusy&&Math.hypot(x-this.farAt[0],z-this.farAt[1])>3000)this.distant=this.askFar;if(this.distant&&!this.lack()){if(this.free.length&&!this.order.some(([d,t])=>d<(y>200?0:700)&&t.state===0))this.distant(x,z);else this.pending=1}
    // On the normal landing the worker runs out of base tiles before the
    // last landmarks are built. It can prepare the two streets, but must
    // wait for green before adding their floors or starting traffic.
    const ahead=this.warmStreet&&this.covered&&!this.planted&&!this.priority&&this.order.every(([,t])=>t.state===2||t.state==='heights');
    const list=this.facingOnly?this.first(x,z):this.buildOrder(),multiPf=!PHONE&&packedMap&&this.pool.length>1;
    for(let idx=0;idx<list.length;idx++){
      if(!this.free.length&&this.pool.length){this.pending=1;return}
      const [d,t]=list[idx];
      if(t.state===0){
        if(this.lack())return;
        const chosen=multiPf?this.pickBase(list,d,t):{t,wi:-1};
        if(!chosen){this.pending=1;continue}
        const target=chosen.t;
        if(target!==t)idx--; // Revisit the head when another worker had a file ready.
        const t0=performance.now();
        target.state=1;this.busy++;
        this.ask({what:'base',i:target.i,j:target.j,url:this.url(target),next:multiPf?undefined:this.following()},/* The lie of the land comes first. */p=>{if(target.state===1){target.base=p;performance.measure('lie '+target.key,{start:t0})}},multiPf?w=>this.nextFor(w,list,target.key):undefined,chosen.wi).then(async(b:Base)=>{performance.measure('tile '+target.key,{start:t0});await this.shown;this.busy--;this.show(target,b);this.more()},e=>{this.busy--;target.base=undefined;target.state=0;target.seen++;if(target.seen<3)console.warn(`tile ${target.key}: ${e.message}`);else{target.state=2;target.base=undefined}});continue}
      if(t.state!==2||!t.base)continue;/* Street parts wait for the signs, the signs for all ground near by: started sooner they would keep two workers for ever. */const street=(LEVEL.stages?this.planted||ahead:this.fed)&&d<this.nearR&&y<220&&t.near===0;/* A phone's one worker would sit and wait for the signs. */if(street&&LEVEL.stages&&!this.signed)this.pending=1;else if(street){if(this.lack())return;if(this.ownerBusy(t.key)){this.pending=1;continue}t.near=1;this.busy++;this.ask({what:'near',i:t.i,j:t.j,url:this.url(t)}).then(async r=>{if(ahead)await this.after('green');this.busy--;if(this.cancelled)return;t.nearFailures=0;this.showNear(t,r);this.more()},e=>{this.busy--;console.warn(`near ${t.key}: ${e.message}`);
        // A missing street can also mean a missing footbridge. Allow two worker
        // interruptions (matching the outage budget) or one tile-error retry.
        const next=(t.nearFailures??0)+(e instanceof MapConnectionError?1:2);
        t.nearFailures=next;t.near=next>=3?2:0});continue}
      if(d<this.sharpR&&y<200)for(let q=0;q<4;q++){if(t.quarters[q]||t.asked[q]||(t.paintFailures?.[q]??0)>=3||this.gap(t,q,x,z)>this.sharpR||!t.base.any)continue;
        if(!this.free.length&&this.pool.length||this.ownerBusy(t.key)){this.pending=1;break}
        if(this.lack())return;
        t.asked[q]=true;this.busy++;this.ask({what:'paint',i:t.i,j:t.j,url:this.url(t),q,n:LEVEL.quarter}).then(r=>{this.busy--;t.asked[q]=false;if(t.paintFailures)t.paintFailures[q]=0;/* A jump requests the landing surface while the old camera is still visible. */const view=this.trip?.to??this.destination??this.eye;if(this.cancelled||this.tiles.get(t.key)!==t||this.gap(t,q,view.x,view.z)>this.sharpR+LEVEL.keep){r.paint.forEach((p:ImageBitmap)=>p.close());return}const m=t.quarters[q]=this.mesh(t,(q&1)*64,(q>>1)*64,64,r.paint);t.g.add(m);this.env.forge.enter(m,()=>{if(this.tiles.get(t.key)===t&&t.quarters[q]===m)this.pick(t)});this.more()},e=>{
        // Keep the coarse ground after two failed attempts (or three worker losses).
        // Leaving the detail radius gives it a fresh chance on the next visit.
        this.busy--;t.asked[q]=false;
        const failures=t.paintFailures??=[];
        failures[q]=(failures[q]??0)+(e instanceof MapConnectionError?1:2)
      })}}}
  /** Where the eye was at the last update. */private eye=new T.Vector3();
  /** Metres from a point to a quarter of a tile. */
  private gap(t:Tile,q:number,x:number,z:number){const qx=t.i*TILE+(q&1)*256,qz=t.j*TILE+(q>>1)*256;return Math.hypot(Math.max(qx-x,0,x-qx-256),Math.max(qz-z,0,z-qz-256))}
  /** Shows the small street parts of a tile `d` metres away only where they can be seen. */
  private detail(t:Tile,d:number){const{x,y,z}=this.eye;if(t.fine)for(const o of t.fine)o.visible=d<110;if(t.slight)for(const o of t.slight)o.visible=d<250;if(t.small)for(const o of t.small){const[a,b,c,r]=o.userData.at;o.visible=Math.hypot(a-x,b-y,c-z)<r+105}}
  private far2(){
    const {x,z}=this.eye;
    for(const [d,t] of this.order){
      if(d>this.nearR+LEVEL.nearKeep){
        this.unNear(t);
        if(!t.near)t.nearFailures=0
      }
      this.detail(t,d);
      // A short walk can leave one quadrant while staying on the tile.
      // Let a new visit retry the detail even when no bitmap arrived.
      let changed=false;
      for(let q=0;q<4;q++){
        const m=t.quarters[q];
        if(!m&&!t.paintFailures?.[q])continue;
        if(this.gap(t,q,x,z)<=this.sharpR+LEVEL.keep)continue;
        if(t.paintFailures)t.paintFailures[q]=0;
        if(m){this.killGround(m);t.quarters[q]=undefined;changed=true}
      }
      if(changed)this.pick(t)
    }
  }
  /** The coarse ground steps aside for each sharp quarter that is drawn. One the forge still holds (no layers) leaves it in place. */
  private pick(t:Tile){if(!t.ground)return;const on=[0,1,2,3].map(q=>t.quarters[q]?.layers.mask?1:0);(t.ground.material as any).userData.u.hide.value.set(...on as [number,number,number,number]);t.ground.visible=on.includes(0)}
  /** A whole tile with its coarse texture, or one quarter with its detailed texture. */
  private mesh(t:Tile,a0:number,b0:number,n:64|128,paint:ImageBitmap[]){const g=coverGround(groundMesh(t.base!.H,a0,b0,n),t.base!.lid,a0,b0,n),size=n*4;const M=groundMaterial(),tex=paint.map(p=>{const x=new T.Texture(p);x.flipY=false;x.colorSpace=T.NoColorSpace;x.anisotropy=8;x.generateMipmaps=true;x.minFilter=T.LinearMipmapLinearFilter;x.needsUpdate=true;
      if(LEVEL.rest>0)this.pendingPaint.add(x);
      x.onUpdate=()=>{this.pendingPaint.delete(x);p.close();x.onUpdate=null as any};
      return x
    });
    const ox=t.i*TILE,oz=t.j*TILE;
    if(hasLoop(ox+a0*4,oz+b0*4,size))markLoop(M);
    Object.assign(M.userData.u,{tA:{value:tex[0]},tB:{value:tex[1]},tO:{value:new T.Vector3(ox+a0*4,oz+b0*4,1/size)},hide:{value:new T.Vector4(0,0,0,0)}});M.userData.tex=tex;const o=new T.Mesh(g,M);o.position.set(ox,0,oz);o.receiveShadow=true;o.matrixAutoUpdate=false;o.updateMatrix();return o}
  private show(t:Tile,b:Base){if(this.tiles.get(t.key)!==t)return;t.base=b;t.levels=undefined;t.state=2;this.workMs.push(b.ms);const ox=t.i*TILE,oz=t.j*TILE;for(const m of b.meshes){const o=over(unpack(m,material(m.mat),ox,oz),m.mat);o.userData.swap=(m as any).swap;t.g.add(o)}b.meshes=[];
    // A depot can reach beyond the street loading radius. Keep its walls with the building, even after the street unloads.
    const margin=this.nearR/2;
    b.walls=b.walls.filter(([op,p,lo,hi,cam])=>{
      if(op!=='addPoly'||!p.some(([x,z]:Pt)=>x< -margin||z< -margin||x>TILE+margin||z>TILE+margin))return true;
      this.world.as('b'+t.key).addPoly(p.map(([x,z]:Pt)=>[ox+x,oz+z]),lo,hi,cam);
      b.longWalls=true;
      return false;
    });
    if(b.any&&b.paint){t.ground=this.mesh(t,0,0,128,b.paint);t.g.add(t.ground)}b.paint=null;t.block={a:b.a,s:b.s,lights:b.lights};this.windows.blocksChanged();
    /* Asked for every tree, so only of the places that reach this tile; bushes stand up to 4 m from their tree. */const here=this.mods.filter(({bounds:q})=>q.x1>ox-8&&q.x0<ox+TILE+8&&q.z1>oz-8&&q.z0<oz+TILE+8);
    this.flora.add(t.key,ox,oz,b.trees,t.key===ecoLinkTile?(x,z)=>ecoLinkFloor(x-ox,z-oz,this.height(x,z)):(x,z)=>this.height(x,z),(x,z)=>here.every(m=>{const q=m.bounds;return x<q.x0||x>q.x1||z<q.z0||z>q.z1||(m.wild?.(x,z,'park')??true)}),(x,z)=>Math.min(this.shore(x,z),this.grid(x,z,'P')),b.slabs);b.trees=new Float32Array(0);this.root.add(t.g);this.loaded++;
    /* The far view stands here until the ground can be drawn, then both change in one picture: no hole, and no block inside its own near house. */t.g.visible=false;const up=()=>{if(this.tiles.get(t.key)!==t)return;t.g.visible=true;this.far?.mask(t.i,t.j,true)};if(t.ground)this.env.forge.enter(t.ground,up);else up()}
  private showNear(t:Tile,r:{meshes:Packed[];walls:any[];street:StreetOut;drive:Drive;soil:Soil;spills:Float32Array}){if(this.tiles.get(t.key)!==t)return;/* A tile that left the list is out of reach. */const d=this.order.find(q=>q[1]===t)?.[0]??1/0;if(d>this.nearR+LEVEL.nearKeep){t.near=0;return}t.near=2;this.windows.near(t.key,r.spills,t.i*TILE,t.j*TILE);this.flora.ground(t.key,r.soil);const ox=t.i*TILE,oz=t.j*TILE,g=t.nearG=new T.Group();for(const m of r.meshes){const o=over(unpack(m,material(m.mat),ox,oz),m.mat);if(m.mat==='fine'||m.mat==='rod')(t.fine??=[]).push(o);else if(m.mat==='facade-small'){o.userData.at=[ox+m.c[0],m.c[1],oz+m.c[2],m.r];(t.small??=[]).push(o)}else if(/^(net|court|timber)$/.test(m.mat))(t.slight??=[]).push(o);g.add(o)}this.detail(t,d);t.g.add(g);for(const o of t.g.children)if(o.userData.swap)o.visible=false;this.traffic.add(t.key,r.drive,ox,oz);this.traffic.signals(t.key,r.street.signals,ox,oz);this.windows.glints.heads(t.key,r.street.heads,ox,oz);this.shrubs.add(t.key,r.street.shrubs,ox,oz);const names=nameplates(r.street.plates,ox,oz);if(names)g.add(names);const signs=signFaces(r.street.faces,ox,oz);if(signs)g.add(signs);
    const W=this.world,mv=(p:Pt):Pt=>[p[0]+ox,p[1]+oz];W.owner='t'+t.key;
    if(t.base!.lid)walkDeck(W,t.base!.lid,ox,oz);
    for(const n of[...t.base!.walls,...r.walls]){const[f,...a]=n;if(f==='addPost')W.addPost(a[0]+ox,a[1]+oz,a[2],a[3],a[4]);else if(f==='addWall')W.addWall(mv(a[0]),mv(a[1]),a[2],a[3],a[4]);else if(f==='addPoly')W.addPoly(a[0].map(mv),a[1],a[2],a[3]);else if(f==='addRail')W.addRail(a[0].map(mv),a[1],a[2]);else if(f==='addSurface')W.addSurface(a[0].map(mv),a[1],a[2]?.map((h:Pt[])=>h.map(mv)),a[3]);else if(f==='addStrip')W.addStrip(a[0].map(mv),a[1],a[2],a[3],a[4])}
    for(const w of this.flora.inTile(t.key))W.addPost(w.x,w.z,KINDS[w.k].post*w.sx,w.y-1,w.y+5);
    for(let n=0,h=r.soil.hedge;n<h.length;n+=4){const x=ox+h[n],z=oz+h[n+1],y=this.height(x,z);W.addPost(x,z,.42,y-1,y+h[n+3])}W.owner='base'}
  private unNear(t:Tile){if(t.near!==2)return;t.near=0;t.nearFailures=0;this.windows.near(t.key,null);this.flora.ground(t.key,null);for(const o of t.g.children)if(o.userData.swap)o.visible=true;this.traffic.remove(t.key);this.traffic.signals(t.key,null);this.windows.glints.heads(t.key,null);this.shrubs.remove(t.key);t.nearG?.traverse(o=>{(o as T.Mesh).geometry?.dispose();if(o.name==='street-names'){const m=(o as T.Mesh).material as T.MeshStandardMaterial;m.map?.dispose();m.dispose()}});t.nearG?.removeFromParent();t.nearG=t.fine=t.slight=t.small=undefined;this.world.dropOwner('t'+t.key)}
  private high=false;private hidden(m:AreaModule,d:number){return!!m.flat&&!this.high&&d>150}
  /** Ask for the landing site without moving the visible camera or running
      the simulation twice. The next real frame after arrival refreshes detail.
      `eye` is where the player is now: a trip can start before the first frame
      after another, and must not let go of the ground just landed on. */
  approach(at:T.Vector3,first:boolean,eye:T.Vector3){
    const {x,y,z}=at,up=Math.max(0,y-this.height(x,z));
    if(first){
      this.wait=0;this.still=0;this.eye.copy(eye);
      this.trip={to:at,skyline:this.trip?.skyline??new Set(this.squares())};
      this.want(x,z,up,true);this.rouse?.(x,z,y)
    }
    this.kick();this.feed(x,z,up)
  }
  update(dt:number,p:T.Vector3,cam:T.Vector3,look?:T.Vector3,arriving?:T.Vector3){this.t+=dt;this.eye.copy(cam);tickLamps(this.env,dt);const gy=Math.max(0,cam.y-this.height(cam.x,cam.z));/* Two heights, or skimming along one would flick the far skyline in and out of the water. */this.high=gy>(this.high?132:148);const ahead=Math.min(1400,gy*1.1);let x=cam.x,z=cam.z;if(look&&ahead>30){x+=look.x*ahead;z+=look.z*ahead}
    if(!arriving){
      if(this.trip){
        this.trip=undefined;
        if(!this.farBusy&&LEVEL.far<Infinity&&Math.hypot(cam.x-this.farAt[0],cam.z-this.farAt[1])<=3000)
          this.trimFar(...this.farAt)
      }
      this.wait-=dt;
      if(this.wait<=0){this.wait=.25;this.want(x,z,gy);this.far2();this.rouse?.(cam.x,cam.z,cam.y)}
      if(this.opening)this.begun=true;
      this.kick();this.feed(cam.x,cam.z,gy);
      if(LEVEL.rest>0)this.doze(dt)
    }
    /* A word to the card while it builds a shader would stop the page. */if(!this.env.forge.busy())this.windows.update(cam.x,cam.z,dt,(i,j)=>this.tiles.get(i+'_'+j)?.block??null);this.flora.update(cam);this.traffic.about(this.env.traffic,this.env.hour);this.traffic.update(Math.min(dt,.05),cam,this.under);this.shrubs.update(cam);this.working.update(cam,Math.min(dt,.05),this.env.night);this.water.mesh.position.set(cam.x,0,cam.z);this.water.mesh.updateMatrixWorld();this.far?.update(cam);
    let next:Live|null=null,nd=Infinity;
    const making=this.live.some(l=>l.building&&!l.waiting);
    for(const l of this.live){
      if(!l.built){
        const at=arriving??p,d=this.boxDist(l.mod,at.x,at.z);
        if(d<reachOf(l.mod)&&!l.building&&!making&&!(l.after!>performance.now())){
          const a=this.ahead(l.mod,at.x,at.z,d),o=d+(a?0:1500)+(this.hidden(l.mod,d)?3000:0);
          if((a&&!this.hidden(l.mod,d)||!this.facingOnly)&&o<nd&&this.ready(l.mod)){nd=o;next=l}
        }
        continue
      }
      const d=this.boxDist(l.mod,p.x,p.z);
      if(d>leaveOf(l.mod)&&!making&&!this.atDestination(l.mod)){
        this.unbuild(l);continue
      }
      l.root.visible=d<5000&&!this.above;
      if(d<260)for(const f of l.updates)f(dt,this.t,p);
      if(l.root.visible&&d<900)l.kit.update(dt,this.t,cam)
    }
    if(next&&!making)void this.build(next)
  }
  destination?:T.Vector3;
  private atDestination(m:AreaModule){
    const p=this.destination;
    return p&&this.boxDist(m,p.x,p.z)<reachOf(m)
  }
  /** Prioritise the starting view until the loading screen leaves. */ get opening(){return this.opens}set opening(v){if(this.opens&&!v){this.priority=undefined;this.gates.open.go();if(this.stocked)this.pool.forEach(w=>w.postMessage({id:-2,what:'prefetch',urls:[]}));this.stocked=false}this.opens=v}private opens=false;/** The worker holds files for the first view. */private stocked=false;
  /** The tiles its landmarks stand on, then those close by. */
  private first(x:number,z:number){
    const need=new Set<string>();
    for(const l of this.live)if(!l.built&&(l.fails??0)<3&&this.shows(l.mod,x,z,1300))
      this.eachTile(l.mod,(_i,_j,k)=>{need.add(k)});
    const under=this.order.filter(([,t])=>t.state===0&&need.has(t.key));
    return under.length?under:this.order.filter(([d])=>d<700)
  }
  /** Tiles within `reach` metres still on their way. */
  coming(reach:number){return this.order.filter(([d,t])=>d<reach&&t.state!==2&&t.state!=='heights').length}
  /** Which way the eye looks, 0 = north. What stands ahead is built before what is behind. */ facing=0;
  private ahead(m:AreaModule,x:number,z:number,d=this.boxDist(m,x,z)){if(d<=0)return true;const b=m.bounds,fx=Math.sin(this.facing),fz=-Math.cos(this.facing);return[[b.x0,b.z0],[b.x1,b.z0],[b.x0,b.z1],[b.x1,b.z1],[(b.x0+b.x1)/2,(b.z0+b.z1)/2]].some(([a,c])=>(a-x)*fx+(c-z)*fz>.68*Math.hypot(a-x,c-z))}
  /** Hand-made places within `reach` metres that are in view from here and not standing yet. */
  missing(x:number,z:number,reach:number){return this.live.filter(l=>!l.built&&!((l.fails??0)>2)&&this.shows(l.mod,x,z,reach)).map(l=>l.mod.id)}
  panorama=false;
  private get facingOnly(){return this.opening&&!(this.panorama&&this.covered)}
  /** True when every existing tile under an area is in the active tile set. */
  private wanted(m:AreaModule){
    return this.eachTile(m,(_i,_j,k)=>!this.have.has(k)||this.tiles.has(k))
  }
  remainingAround(x:number,z:number){
    let n=0;
    for(const l of this.live)if(!l.built&&(l.fails??0)<3){
      if(this.shows(l.mod,x,z,1300)||!l.fails&&this.boxDist(l.mod,x,z)<reachOf(l.mod)&&this.wanted(l.mod))n++
    }
    return n
  }
  buildingAround(x:number,z:number){
    return this.live.some(l=>!l.built&&!l.fails&&this.boxDist(l.mod,x,z)<reachOf(l.mod))
  }
  private shows(m:AreaModule,x:number,z:number,reach:number){const d=this.boxDist(m,x,z);return d<Math.min(reach,reachOf(m))&&!this.hidden(m,d)&&this.ahead(m,x,z,d)}
  private eachTile(m:AreaModule,fn:(i:number,j:number,key:string)=>boolean|void){
    const b=m.bounds;
    for(let j=Math.floor(b.z0/TILE);j<=Math.floor(b.z1/TILE);j++)
      for(let i=Math.floor(b.x0/TILE);i<=Math.floor(b.x1/TILE);i++)
        if(fn(i,j,i+'_'+j)===false)return false;
    if(m.groundTiles)for(const [i,j] of m.groundTiles)
      if(fn(i,j,i+'_'+j)===false)return false;
    return true
  }
  /** True when every tile under an area has its heights. */
  private ready(m:AreaModule){const needShore=!TALL.has(m.id);return this.eachTile(m,(_i,_j,k)=>this.tileReady(k,needShore))}
  private tileReady(k:string,needShore=false){if(!this.have.has(k))return true;const t=this.tiles.get(k);return !!t&&(t.state===2||(!needShore&&t.state==='heights')||!!t.base)}
  async build(l:Live){if(l.built||l.building)return;l.building=true;/* A place whose file did not arrive must not keep all others from being built. Three tries, then the visit goes on without it. */try{await this.raise(l)}catch(e){console.error('could not build '+l.mod.id+': '+(e as Error).message);this.unbuild(l);l.building=l.waiting=false;l.fails=(l.fails??0)+1;l.after=l.fails>2?1/0:performance.now()+3000*l.fails}this.kick()}
  private async raise(l:Live){const m=l.mod;
    if(m===this.priority){
      this.priority=undefined;
      if(PHONE&&!packedMap&&!this.planted)this.earlySigns=this.readSigns('low')
    }
    l.root.name='area-'+m.id;const batch=new Batcher(l.root),rand=(s:number)=>mulberry(s*7919+m.id.length*104729);const world=this.world.as(m.id);l.kit=new Kit(l.root,batch,world,this.env,this.ground,rand,l.glow);
    const c:Ctx={id:m.id,root:l.root,data:this.data,world,env:this.env,batch,kit:l.kit,places:l.places.filter(p=>p.status==='open'),onUpdate:f=>l.updates.push(f),rand,ground:(x,z)=>this.height(x,z)};
    await m.build(c);await (this.covered?breath():rest(8));let t0=performance.now();const mark=(s:string)=>{performance.measure(s+' '+m.id,{start:t0});t0=performance.now()};l.kit.flush();mark('kit');await (this.covered?breath():rest(8));t0=performance.now();await batch.flushPaced();mark('merge');this.windows.extra.set(m.id,l.glow.list);this.windows.near(m.id,l.glow.spots);this.windows.touch();l.waiting=true;await this.reveal(l.root);l.built=true;l.building=l.waiting=false}
  /** Lets a hand-made place go. Coming back builds it again. */
  private unbuild(l:Live){const m=l.mod,B=new Set<T.BufferGeometry>();l.root.traverse(o=>{const g=(o as T.Mesh).geometry;if(g&&!g.userData.shared)B.add(g);if((o as any).isInstancedMesh||(o as any).isBatchedMesh)(o as any).dispose()});/* Nor one that stands somewhere else as well. */for(const k of this.live)if(k!==l&&k.kit)k.root.traverse(o=>B.delete((o as T.Mesh).geometry));B.forEach(g=>g.dispose());/* The sheets its signs are written on are its own. */l.kit.signs.group.traverse(o=>{const q=(o as T.Mesh).material as T.Material|undefined;if(!q)return;(q.userData.sheet as T.Texture|undefined)?.dispose();q.dispose()});l.root.removeFromParent();this.world.dropOwner(m.id);this.windows.extra.delete(m.id);this.windows.near(m.id,null);this.windows.touch();Object.assign(l,{root:new T.Group(),updates:[],kit:null,built:false,glow:new GlowList()})}
  /** Put a finished area in the scene a piece at a time: shaders first, then as much geometry as one frame can upload. */
  private async reveal(root:T.Group){
    const kids=root.children.slice(),uses=new Map<T.BufferGeometry,number>(),meshes:T.Mesh[]=[];
    // A single child can be a whole market street. Split the work at mesh
    // boundaries while keeping the group together for lighting and display.
    root.traverse(o=>{
      const m=o as T.Mesh,g=m.geometry;if(!g)return;
      meshes.push(m);
      if(LEVEL.squeeze>0)uses.set(g,(uses.get(g)??0)+1)
    });
    await paced('card',meshes.map(m=>()=>{
      forCard(m.geometry);
      if(uses.get(m.geometry)===1&&tiled(m.material))squeeze(m,LEVEL.squeeze)
    }));
    letGoAll(root);
    const t0=performance.now(),w=this.env.forge.admit(root);performance.measure('shaders '+root.name,{start:t0});await w;root.clear();this.root.add(root);let n=0;
    for(const k of kids){let v=0;k.traverse(o=>{const g=(o as T.Mesh).geometry;v+=g?.attributes.position?.count??0;if(g){if(!g.boundingSphere)g.computeBoundingSphere();if((g.boundingSphere?.radius??99)*(o.userData.squeezed?o.scale.x:1)<7&&!(o as any).isInstancedMesh)o.userData.noMirror=true}});if(n&&n+v>120000){n=0;await (this.covered?breath():rest(16))}n+=v;root.add(k)}}
  /** What ripples would blur away anyway: small parts, near detail, and the far skyline when looking down from above. */
  private hideInMirror(air=false){const o:T.Object3D[]=air?[this.flora.group,this.shrubs.group,this.traffic.group]:[...this.flora.small()];if(this.high&&this.far)o.push(this.far.group);
    /* From the air at night, only what is lit: see Water.render. */const dim=(c:T.Object3D)=>air&&(c as T.Mesh).isMesh&&!LIT.test(((c as T.Mesh).material as T.Material).name);for(const l of this.live)if(l.root.visible)l.root.traverse(c=>{if(c.userData.noMirror||dim(c))o.push(c)});
    for(const t of this.tiles.values()){if(t.nearG){o.push(t.nearG);/* its plain version stands in, or the towers on the bank would have no reflection */for(const c of t.g.children)if(c.userData.swap)o.push(c)}if(air)for(const c of t.g.children)if(dim(c)&&!(t.nearG&&c.userData.swap))o.push(c)}return o}
  boxDist(m:AreaModule,x:number,z:number){const b=m.bounds;return Math.hypot(Math.max(b.x0-x,0,x-b.x1),Math.max(b.z0-z,0,z-b.z1))}
  areaAt(x:number,z:number){return this.mods.slice().sort((a,b)=>this.boxDist(a,x,z)-this.boxDist(b,x,z))[0]}
}
