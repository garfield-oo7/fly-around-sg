import type * as T from 'three';
import type {World} from './world';
import type {Env} from './env';
import type {Batcher} from './batch';
import type {Kit} from '../kit';

/** Metres from the region origin. x = east, z = south, y = up. North is -z. */
export type Pt=[number,number];
export type V3=[number,number,number];
export type RegionId='downtown'|'south'|'eastcoast';
export type AreaId='marinabay'|'raffles'|'vivocity'|'sentosa'|'labrador'|'eastcoast';

/** A road under a building. Absolute ceiling elevation, support rings with
 * inward-facing passage edges indexed by start vertex, and open facade spans. */
export interface Passage{y:number;glassTop?:number;lower:{poly:Pt[];inside:number[]}[];mouths:[Pt,Pt][]}
export interface Building{passage?:Passage;id:string;name?:string;kind:string;poly:Pt[];holes?:Pt[][];h:number;minH:number;/** The height the map gave, where a rule has put another in its place. */was?:number;levels?:number;hSource:string;roofShape?:string;roofH?:number;colour?:string;material?:string;part?:boolean;parent?:string;/** Drawn from its parts. The outline itself is not drawn. */ partsOnly?:boolean;/** What sort of building it is, for its facade. See docs/island-data.md. */f?:string;/** Graded ground height at the footprint centroid, baked at build time for distant rooftops. */mastBase?:number}
export interface Road{id:string;name?:string;cls:string;pts:Pt[];width:number;lanes?:number;oneway?:boolean;bridge?:boolean;tunnel?:boolean;layer?:number;surface?:string;covered?:boolean;deckTint?:number;/** Colour of vertical pickets in place of horizontal rails. */pickets?:number;/** Require headroom below this slab when walking at ground level. */solidDeck?:boolean;/** Support wheels on the outside corners of a curved road deck. */pavedBends?:boolean;/** Metres between the paving and the middle of the nearest trunk, .35 where not given. */verge?:number;/** A low walk on posts or afloat, see src/island/walks.ts. */ walk?:number;/** Deck height at each point, metres, for bridges. */y?:number[]}
export interface Zone{id:string;kind:string;name?:string;poly:Pt[];holes?:Pt[][];sourceArea?:number;inlandSand?:boolean}
export interface Line{id:string;kind:string;name?:string;pts:Pt[];layer?:number;bridge?:boolean;tunnel?:boolean}
export interface MapPoint{id:string;kind:string;name?:string;x:number;z:number;tags:Record<string,string>}
export interface RegionData{id:RegionId;origin:{lat:number;lon:number};bounds:{x0:number;z0:number;x1:number;z1:number};
  source:{osm_base:string;fetched:string;licence:string};
  buildings:Building[];roads:Road[];areas:Zone[];land:{poly:Pt[];holes?:Pt[][]}[];lines:Line[];
  trees:{x:number;z:number;h?:number;species?:string}[];points:MapPoint[];/** True road surfaces, from the kerb survey. */asphalt?:{poly:Pt[];holes?:Pt[][]}[]}
export interface TerrainData{x0:number;z0:number;cell:number;nx:number;nz:number;heights:number[];/** Points where the ground may lie under 1.6 m, see src/island/strand.ts. */ low?:Uint8Array}

/** A real place, from data/places/<area>.json. Only `status:"open"` names may be shown. */
export interface Place{id:string;name:string;type:string;floor?:string;unit?:string;lat:number;lon:number;x:number;z:number;
  faces?:string;order?:number;visible:'route'|'directory';status:'open'|'closed'|'unconfirmed';sources:string[];note?:string}

/** Somebody to talk to. People are fictional. `lines` are what they say; `asks` are the choices the player gets. */
export interface NpcDef{id:string;name:string;role:string;x:number;z:number;heading?:number;look?:Partial<Look>;
  /** Idle where they stand, stroll along `path`, or sit at height `seat`. */
  act?:'stand'|'stroll'|'sit'|'jog'|'photo'|'phone'|'work';path?:Pt[];seat?:number;
  greet:string[];asks:{q:string;a:string;then?:{q:string;a:string}[]}[];bye?:string}
export interface Look{skin:number;hair:number;hairStyle:number;top:number;bottom:number;shoes:number;outfit:number;build:number;height:number;hat:number;bag:number;female:boolean;age:number}

/** Fixed camera for unlabelled screenshots and side-by-side photo checks. */
export interface Shot{id:string;pos:V3;look:V3;fov?:number;tod?:number;landmark?:string}
export interface LandmarkInfo{id:string;name:string;x:number;z:number;r?:number;blurb:string}

/** Everything an area owns. One folder per area: src/areas/<id>/index.ts exports `area: AreaModule`. */
export interface AreaModule{
  id:AreaId|(string&{});name:string;region:RegionId;
  /** Built when the player comes within `margin` metres of this box, hidden beyond it. */
  bounds:{x0:number;z0:number;x1:number;z1:number};margin?:number;/** Flat land: from the ground, whatever stands before it hides it. So it is built after what stands up. */flat?:boolean;/** Small, and among trees: nobody can make it out from further off than this many metres, so nothing of it is fetched before. */near?:number;/** Seen from far off: a phone fetches the ground under it from further away than for other places. */skyline?:boolean;
  spawn:{x:number;z:number;heading:number;pitch?:number};
  /** Main walking routes. The robot walks these from end to end, so every point must be reachable in a straight line from the last. */
  routes:{name:string;pts:Pt[]}[];
  shots:Shot[];landmarks:LandmarkInfo[];npcs:NpcDef[];
  /** Map building ids (or parent ids) this area models by hand. The shared building generator skips them. */
  replaces?:string[];
  /** Facade overrides for generated buildings, by map id. See kit/buildings. */
  facades?:Record<string,Partial<FacadeSpec>>;
  /** Changes to ground paint before it is rasterised. Later entries win. */
  paint?:{kind:GroundKind;poly:Pt[]}[];
  /** Trees the region plants by itself, inside this area's bounds: return false to keep a spot clear for your own planting or a view.
      `why` is road (rows along streets), park (scattered) or wood (closed forest). Default: all of them. */
  wild?(x:number,z:number,why:'road'|'park'|'wood'):boolean;
  /** Extra terrain tiles (`[i,j]`) outside `bounds` whose ground or shore heights `build()` reads. */
  groundTiles?:readonly [number,number][];
  /** Fetch the module without building it or touching the world. */
  preload?():Promise<unknown>;
  build(ctx:Ctx):Promise<void>|void;
}
export type GroundKind='asphalt'|'paving'|'granite'|'grass'|'sand'|'timber'|'concrete'|'soil'|'path'|/** Town ground the map says nothing about: the satellite picture decides. */'open'|'none';
export interface FacadeSpec{style:'glass'|'grid'|'bands'|'punched'|'shophouse'|'hdb'|'blank'|'fins';wall:number;glass:number;floorH:number;bay:number;ground:number;lit:number;/** Night signature: 0 none, 1 lit cap, 2 gold flood, 3 white flood, 4 red crown, 5 a line on every floor, 6 bright even floors, 7 mostly dark. */ crown:number;rough:number;/** True height and kind (as on `Building.f`), for a building the survey got wrong. Only through `AreaModule.facades`. */h?:number;as?:string;/** Rows of narrow houses to stand in its place, where the survey drew a whole row as one block. The front runs from `a` to `b`. */rows?:{a:Pt;b:Pt;/** Metres back from the front; less than nought builds the other way. */depth:number;n:number;h:number[];wall:number[]}[]}

/** What an area's build() gets. Add meshes to `root`, or better, to `batch`, which merges by material. */
export interface Ctx{
  /** Hand-built area data. Production includes the waterfront, skyline and Garden paths. */
  id:string;root:T.Group;data:Omit<RegionData,'points'|'lines'>;world:World;env:Env;batch:Batcher;kit:Kit;places:Place[];
  /** Runs every frame while the area is near. */
  onUpdate(fn:(dt:number,t:number,player:T.Vector3)=>void):void;
  /** Same numbers on every load. */
  rand(seed:number):()=>number;
  /** Ground height at a point, terrain only. */
  ground(x:number,z:number):number;
}
