import {inRing} from './geo';
import type {World} from './world';
/* Where a traveller may be put down. The map gives a point, which can lie in a lake, inside a building or under a flyover. Look
   outwards from it for the nearest place with a floor, room to stand and a way to walk on, and never past a street still loading:
   a nearer boardwalk may come with it. */
export interface Site{
  world:Pick<World,'terrain'|'floors'|'clear'|'landingAt'|'move'>;
  piece(x:number,z:number):'ready'|'waiting'|'failed'|'none';
  /** All nearby streets and hand-built structures that can affect the landing. */
  surroundings(x:number,z:number,reach:number):'ready'|'waiting'|'failed';
  built(x:number,z:number):boolean;
}
export interface Aim{x:number;z:number;/** Preferred view, radians. */heading?:number;marker?:[number,number];
  /** The raised floor here, not the ground below it. */deck?:boolean;
  /** Somebody checked this very spot. Under a canopy is fine. */exact?:boolean;/** Metres to look. */reach:number}
/** `way`: a heading with open first steps, in radians. */
export interface Spot{x:number;y:number;z:number;way:number}
/** Metres round a spot in which every wall has to be known first. */
export const MARGIN=24;
/** Further off, a raised floor is somebody else's. */
const DECK=24;
/** Metres one must be able to walk from the spot. */
const WALK=8,DECK_WALK=3;

/** On the street the lowest floor counts, so that a flyover or a roof is not
 * taken for it. A deck is the lowest floor over water or well above the ground,
 * so that what hangs over it is not taken for it either. */
export function floorAt(world:Site['world'],x:number,z:number,deck=false):number|undefined{
  const land=world.terrain(x,z),l=world.landingAt(x,z);
  let floors=world.floors(x,z);
  if(l){
    // The same decks a flight lands on. Their holes are rooms and plant.
    if(deck||!l.roof)return inRing(x,z,l)?floors.filter(y=>y>=l.low&&y<=l.high).at(-1):undefined;
    floors=floors.filter(y=>y<l.low-1)
  }
  if(!deck)return floors[0];
  if(land===null)return floors[0];
  floors=floors.filter(y=>y>land+.05);
  return floors.find(y=>y>=land+1)??floors.at(-1)
}

const near=(x:number,z:number,y:number)=>Math.round(x)+','+Math.round(z)+','+Math.round(y);
/** Try actual strides. A single long move can slide almost sideways against a wall,
 * or cross a short drop and recover before we inspect the final floor. */
function forward(site:Site,x:number,z:number,y:number,angle:number,metres:number){
  const n=Math.ceil(metres/.18),dx=Math.sin(angle)*metres/n,dz=-Math.cos(angle)*metres/n;
  let a=x,b=z;
  for(let i=1;i<=n;i++){
    const m=site.world.move(a,b,y,dx,dz);
    if(m.y===null||Math.abs(m.y-y)>.6||Math.hypot(m.x-x-dx*i,m.z-z-dz*i)>.22||site.piece(m.x,m.z)!=='ready')return false;
    a=m.x;b=m.z;y=m.y
  }
  return true
}
function facing(site:Site,x:number,z:number,y:number,preferred:number,exit:number){
  // Keep the place in view if possible. At an entrance the closest clear
  // direction is often along the pavement rather than through the door.
  for(let i=0;i<24;i++){
    const turn=(i%2?1:-1)*Math.ceil(i/2)*Math.PI/12;
    if(forward(site,x,z,y,preferred+turn,2))return preferred+turn
  }
  return exit
}
/** Walk outwards with the player's own steps. Returns the heading that led `far` metres away, or null in a closed yard, whose
 * squares go into `shut`. A drop is no way on. */
function leads(site:Site,x:number,z:number,y:number,far:number,shut:Set<string>,preferred:number,freeView:boolean):number|null{
  if(forward(site,x,z,y,preferred,far))return preferred;
  // Near a façade two steps towards the marker can still leave the whole
  // screen filled by a wall. Look along the pavement. Keep explicit trail
  // bearings and views where a bend in the first few metres is intentional.
  if(freeView)for(let i=1;i<=12;i++){
    const angle=preferred+(i%2?1:-1)*Math.ceil(i/2)*Math.PI/12;
    if(forward(site,x,z,y,angle,far))return angle
  }
  const seen=new Set([near(x,z,y)]),todo:[number,number,number][]=[[x,z,y]];
  for(let n=0;n<todo.length;n++){
    const [a,b,h]=todo[n];
    for(let k=0;k<8;k++){
      const t=k*Math.PI/4,m=site.world.move(a,b,h,Math.sin(t),-Math.cos(t));
      if(m.y===null||Math.abs(m.y-h)>.6||Math.hypot(m.x-a,m.z-b)<.5||site.piece(m.x,m.z)!=='ready')continue;
      const id=near(m.x,m.z,m.y);
      if(seen.has(id))continue;
      seen.add(id);
      if(Math.hypot(m.x-x,m.z-z)>=far)return facing(site,x,z,y,preferred,Math.atan2(m.x-x,z-m.z));
      todo.push([m.x,m.z,m.y])
    }
  }
  for(const id of seen)shut.add(id);
  return null
}

/** Yields `wait` until more of the map has come, and `work` where the caller
 * may take a break. Returns null if there is no place to arrive. */
export function* seek(site:Site,aim:Aim):Generator<'wait'|'work',Spot|null>{
  const {world}=site,{deck=false}=aim,reach=deck?Math.min(DECK,aim.reach):aim.reach;
  const shut=new Set<string>(),known=new Set<string>();
  let tried=0;
  for(let r=0;r<=reach;r+=r<12?.75:2){
    const n=r?Math.ceil(r*Math.PI*2/(r<12?.75:2)):1;
    for(let k=0;k<n;k++){
      const t=k*Math.PI*2/n,x=aim.x+r*Math.sin(t),z=aim.z-r*Math.cos(t);
      if(++tried%128===0)yield 'work';
      while(site.piece(x,z)==='waiting')yield 'wait';
      const got=site.piece(x,z);
      // The street that was asked for did not come. The next one is no answer.
      if(!r&&got==='failed')return null;
      if(got!=='ready')continue;
      const cell=Math.floor(x/8)+','+Math.floor(z/8);
      if(!known.has(cell)){
        let state;
        while((state=site.surroundings(x,z,MARGIN))==='waiting')yield 'wait';
        if(state==='failed')return null;
        known.add(cell)
      }
      const y=floorAt(world,x,z,deck);
      if(y===undefined||shut.has(near(x,z,y))||!world.clear(x,z,y,.36))continue;
      if(!deck&&!(aim.exact&&r<3)&&world.landingAt(x,z)?.roof!==false&&site.built(x,z))continue;
      const target=aim.marker,dx=target?target[0]-x:0,dz=target?target[1]-z:0;
      const preferred=aim.heading??(Math.hypot(dx,dz)>4?Math.atan2(dx,-dz):0);
      const way=leads(site,x,z,y,deck?DECK_WALK:WALK,shut,preferred,aim.heading===undefined&&!deck);
      if(way!==null)return {x,y,z,way};
      yield 'work'
    }
  }
  return null
}

/** Counts only time in which the map could load. A page in the background or a laptop asleep does not use it up. */
export function patience(ms:number,now=()=>performance.now()){
  let last=now(),left=ms;
  return ()=>{const t=now();left-=Math.min(250,t-last);last=t;return left>0}
}
