import type {Pt,Road} from '../core/types';
import {dist,lerp} from '../core/geo';
/* Labrador Nature Park: the raised boardwalk of the Keppel Coastal Trail, and the walk along the shore to the jetty (tiles -12_3 and -12_4).
   Lines are OpenStreetMap's and NParks' map of May 2026 shows both. No heights are published, so these are fitted to the ground of the
   game. All points are in island metres. */
/** `WALK.boards`. walks.ts reads this file, so it is not imported from there. */
const BOARDS=1;
type Line=readonly (readonly [x:number,z:number,y?:number])[];

/** The boardwalk, 90 m by NParks. It leaves the path at grade at both ends and is level round its lookout. Nowhere steeper than 1 in 19. */
const DECK:readonly [string,Line]=['w1481665362',[[-6072.34,2108.13,8.32],[-6072.53,2115.23,8.1],[-6073.66,2122.09,8],[-6074.1,2124.74,8],[-6071.56,2131.47,8],
  [-6070.71,2132.77,8],[-6068.2,2136.56,8],[-6066.64,2138.92,8],[-6058.94,2141.44,8],[-6056.51,2134.98,8],[-6045.79,2141.39,8.42],[-6035.55,2143.06,8.95],[-6022.81,2152.23,8.72]]];
/** Feet have no floor in the outer point of a square turn. This piece runs on straight from the boardwalk's one square turn, just under its
    boards and without a rail. */
export const TURN='labradorturn';
const BEFORE:Pt=[-6066.64,2138.92],SQUARE:Pt=[-6058.94,2141.44];
/** Its two inner walks came 2 m lower than the deck they join. They share the bend at the east end and stop at the deck's edge at the other.
    Where boards lap, the upper ones lie 2 cm higher. */
const LEVEL=8,LIP=.02,INNER:readonly [string,Line][]=[
  ['w1481665367',[[-6056.51,2134.98],[-6057.36,2132.27],[-6060.52,2127.78],[-6065.87,2124.5],[-6073.66,2122.09]]],
  ['w1481665368',[[-6056.51,2134.98],[-6059.86,2135.84],[-6066.31,2132.7],[-6070.71,2132.77]]]
];
/** The steps down to the promenade, from the deck's edge to the ground. Metres from the shared node, and the height at either end. They are
    built by `flight`, from walks.ts. */
export const STEPS='w1481665366';
const HEAD:Pt=[-6068.2,2136.56],TOE:Pt=[-6073.6,2142.98],FROM=1.1,TO=7.5,GROUND=4.02;
/** The ring of path beside the boardwalk ran below its side. One corner moves 0.9 m inwards. */
const RING='w1481665364',CORNER:Pt=[-6059.59,2126.71],CLEAR:Pt=[-6058.9,2126.15];

/** From the shore path to the side of the jetty's own ramp (areas/south/labrador.ts), which takes the place of the mapped way here. It
    leaves the path where towpaths.ts holds it, at 8.7 m, and falls about 1 in 11. */
export const JETTY_WALK='w499503921-shore';
const JETTY:Line=[[-6074.1,2057.4],[-6075.68,2053.8],[-6080.78,2048.14],[-6085.27,2044.87],[-6091.23,2040.54],[-6126.33,2017.12],[-6131.16,2013.94]];
const BANK=8.7,LANDING=2.3;

const length=(p:readonly Pt[])=>p.slice(1).reduce((s,q,k)=>s+dist(p[k],q),0);
const toward=(a:Pt,b:Pt,m:number):Pt=>{const t=m/dist(a,b);return[lerp(a[0],b[0],t),lerp(a[1],b[1],t)]};

/** The finish of the steps. Judged, as no photograph of them was found. */
export const STEEL={rail:0x868b8c,nosing:0x4f5250};

/** Call before anything is built from the tile. */
export function labradorPaths(i:number,j:number,roads:Road[]){
  if(i!==-12||j!==3&&j!==4)return;
  const X=i*512,Z=j*512,local=(l:Line)=>l.map(([x,z]):Pt=>[x-X,z-Z]),find=(id:string)=>roads.find(r=>r.id===id);
  {
    const pts=local(JETTY),all=length(pts);let s=0;
    const y=pts.map((p,k)=>{if(k)s+=dist(pts[k-1],p);return lerp(BANK,LANDING,s/all)});
    roads.push({...find('w530687889'),id:JETTY_WALK,cls:'footway',width:2.5,bridge:true,layer:1,surface:'wood',walk:BOARDS,pts,y} as Road)
  }
  if(j!==4)return;
  // Only the survey these heights were fitted to. Any other keeps its own.
  const deck=find(DECK[0]),first=local(DECK[1])[0];
  if(!deck?.bridge||dist(deck.pts[0],first)>.1||Math.abs(length(deck.pts)-length(local(DECK[1])))>.5)return;
  Object.assign(deck,{pts:local(DECK[1]),y:DECK[1].map(p=>p[2]!),walk:BOARDS});
  {
    const [a,b]=local([BEFORE,SQUARE]),pts=[toward(b,a,.3),toward(b,a,-.75)];
    roads.push({...deck,id:TURN,width:2.2,pts,y:pts.map(()=>LEVEL-LIP)})
  }
  INNER.forEach(([id,line],k)=>{
    const walk=find(id);if(!walk)return;
    const p=local(line),n=p.length-1;
    walk.pts=[...p.slice(0,n),toward(p[n],p[n-1],FROM)];
    walk.y=walk.pts.map(()=>LEVEL+LIP*(k+1));walk.walk=BOARDS
  });
  const steps=find(STEPS);
  if(steps){
    const [a,b]=local([HEAD,TOE]);
    Object.assign(steps,{pts:[toward(a,b,FROM),toward(a,b,TO)],y:[LEVEL-LIP,GROUND],bridge:true,layer:1,walk:BOARDS})
  }
  const ring=find(RING),from=local([CORNER])[0],to=local([CLEAR])[0];
  if(ring)ring.pts=ring.pts.map(p=>dist(p,from)<.1?to:p)
}
