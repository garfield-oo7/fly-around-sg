import type {Building,Passage,Pt,Road} from '../core/types';
import {dist,lerp} from '../core/geo';
import type {RawTile} from './format';
/* The nature areas of the Singapore Botanic Gardens: the Learning Forest (tiles -10_-6, -10_-5, -9_-6 and -9_-5) and the Gallop Extension
   (-10_-6 and -11_-7). And the boardwalk in the Healing Garden. Lines are OpenStreetMap's, checked against the Gardens' map of August 2026 and the Learning Forest brochure.
   No survey of the decks is published. In island metres, so both clips of a deck get the same heights. */

/** Steel under netting, on round columns. How they look was judged. The columns are spaced to stand clear of Tyersall Avenue,
 * Canarium Drive and the paths below. */
const FOREST={rail:'mesh',steel:0x8b918f,pier:0x8f8b82} as const;
export const BOTANIC={
  w1118550477:{...FOREST,piers:10.6},
  w977378926:{...FOREST,piers:10},w485669225:{...FOREST,piers:10},
  w485669231:{...FOREST,piers:9.3},
  // Two square turns on a narrow deck. Boards fill the outside of each.
  w485669222:{corners:true}
} as const;

/** The HPL Canopy Link over Tyersall Avenue. NParks: it "gradually ascends to an elevation of 7 metres from the Learning Forest's
 * bambusetum", barrier-free. The survey's heights for it pass 1.5 m above the road, so it was built as a level overpass with both
 * ends in the air. */
const LINK='w1118550477',LINK_TOP=43.2,LINK_FOOT=36.25;
/** Its landing at Gallop. The 30 m survey has the bank there 6.7 m too low. The path from the link climbs on a deck at 1 in 11 from where
 * the steps to Rambler's Ridge arrive. The bank is judged. */
const RIDGE='w742059476',JUNCTION:Pt=[-4862.9,-2932.3],JUNCTION_Y=39.65;
const APPROACH:Pt[]=[[-4862.1,-2929.6],[-4857.1,-2921]];
/** A street lamp on the pavement, 9 m tall, came up through the edge of the link. It stands 1.5 m further along. In tenths of a metre of the tile. */
const LAMP=[2804,1815],LAMP_TO=[2806,1830];

/** The boardwalk over the wetlands, in two pieces. It passed 0.9 m above Canarium Drive, which it crosses. Its
 * boards are about 2.5 m above it now, and fall 1 in 11 to the path on the east bank, 8 m above the water on the way as in the brochure. */
const WEST='w977378926',EAST='w485669225',FORK:Pt=[-4689.4,-2691.4];
const DRIVE_AT=48,LEVELS=[31.4,30,20.85];

/** The Botanists' Boardwalk and the Pulai Marsh decks. The survey arched each like a road bridge, up to 3.4 m over the decks they join.
 * The water is at 19.2 m. Heights in the order of the mapped points; one number is a level deck. */
const MARSH:Record<string,number|number[]>={
  w977378929:[19.85,19.9,19.9],w977378930:19.9,w485669222:19.9,
  w485669220:[19.55,19.55,19.55,19.55,19.55,19.55,19.55,19.7,20.2],w488963958:19.55
};
/** Where the stones and the spur to the east bank meet the Botanists' Boardwalk. */
const MARSH_JOINTS:Pt[]=[[-4686.9,-2781.7],[-4661.3,-2791.5]];
/** Its first turn is mapped in steps of 1.5 m, too tight for rails in bays of 2.4 m. One square corner instead, 1 m off at most. */
const POND='w485669222',POND_TURN:Pt[]=[[-4714.3,-2795],[-4711.1,-2795.1],[-4709.2,-2794.3],[-4708.4,-2793]],POND_CORNER:Pt=[-4708.5,-2795];
/** Stepping stones between the two. They lie in the water, so they are laid as a deck of their own. */
const STONES='w485669246',STONES_Y=[19.9,19.7,19.55];

/** The Healing Garden's boardwalk of 2026, tile -9_-7. Its pieces were arched the same way and met 1.4 m apart. They follow the ground, a
 * step above it. */
const HEALING:Record<string,number[]>={
  w1545269878:[18.95,18.7,18.45,18.1,17.9,17.6],w1545269879:[17,17.6,17.6,17.6],w1545269880:[17.6,17.45,17.3],
  w1545269881:[18.95,18.85,18.75,18.6,18.35,18.1,17.85,17.7],w1545269882:[17.7,17.65,17.65,17.65,17.6]
};
/** Where two of them cross. */
const HEALING_JOINT:Pt=[-4326.2,-3465.7];
/** The SPH Walk of Giants and the stair down to Canarium Drive. The stair lay on the ground, 4.8 m below the deck it leads to. The
 * Gardens' map draws it as a spiral. Here it runs straight along the mapped line. */
const GIANTS='w485669231',STAIR='w1160382679',STAIR_TOP=26.74,STAIR_FOOT=20.45,RISERS=36,LANDING=1.3,RUN=.06;
/** Where the stair and its own two ends meet the loop. */
const JOINTS:Pt[]=[[-4548.4,-2546.4],[-4616.8,-2555.1]];
/** Tile -10_-6 has the loop only as far as END, 6 m short of its border. The mapped points that follow, with their heights. */
const END:Pt=[-4624,-2566.4],REST:[Pt,number][]=[[[-4620.8,-2561.4],26.2],[[-4616.8,-2555.1],26.3],[[-4612.7,-2548.6],26.4]];

/** 9 Gallop Road, the washrooms by the COMO Adventure Grove. Two covered footways run along its north front, but the outline came as one
 * closed block. The front is open 3.4 m deep, as mapped. Floor 30.4 to 30.7 m. */
const WASHROOMS='w918147745';
const OUTLINE:Pt[]=[[-5136.3,-3236.4],[-5137.6,-3228.2],[-5120.5,-3225.4],[-5119.1,-3233.7]];
const BACK:[Pt,Pt]=[[-5137.07,-3231.59],[-5119.93,-3228.75]];
/** The path to the Gallop Valley cuts the corners of two buildings by a metre or two. The Gardens' map draws it beside both. */
const HUT_PATH='w918147747',FOOTBRIDGE='w918147743',VALLEY='w977378935',PORCH='w977378925';
/** The footbridge there lies on the ground. */
const FOOTBRIDGE_Y=[31.35,31.4,31.45,31.5,31.45];
const HUT:Pt[]=[[-5165,-3250.3],[-5159.1,-3245.8]],CORNER:Pt=[-5181.3,-3254.2],VERGE:Pt=[-5186.3,-3253.5];

/** The Visitor Centre. The way in from Nassim Gate runs through its concourse, a paved and lit public footway (w95760473, w1274290217), but
 * the outline came as one closed block. In island metres, 3.4 m wide. Floor 15.6 m. The ceiling is judged. */
const CENTRE='w47248791',CORNERS=18;
const CONCOURSE:Passage={y:19,lower:[
  {poly:[[-4432.1,-3328.5],[-4432.54,-3330.3],[-4432.36,-3330.33],[-4428.55,-3331.09],[-4417.53,-3335.05],[-4415.2,-3325.5],[-4411.7,-3326.3],
    [-4407.3,-3308.1],[-4413.6,-3306.6],[-4414,-3308.2],[-4437.2,-3302.6],[-4438.6,-3308.4],[-4449.5,-3305.8],[-4451.6,-3314.4],
    [-4432.4,-3319.1],[-4433,-3321.6],[-4427.1,-3323],[-4428.7,-3329.3]],inside:[1,2,3]},
  {poly:[[-4418.34,-3338.37],[-4429.47,-3334.37],[-4433.02,-3333.67],[-4433.36,-3333.6],[-4435.3,-3341.5],[-4432.4,-3342.2],[-4434,-3348.7],
    [-4421.6,-3351.7]],inside:[0,1,2]}
],mouths:[[[-4418.34,-3338.37],[-4417.53,-3335.05]],[[-4432.54,-3330.3],[-4433.36,-3333.6]]]};

const near=(a:Pt,b:Pt)=>dist(a,b)<.15;
const run=(p:Pt[])=>p.reduce<number[]>((s,q,k)=>[...s,k?s[k-1]+dist(p[k-1],q):0],[]);

/** On the tight switchbacks of the Canopy Link the inner rail doubles back
 * with the ordinary sampling interval. Keep a finer arc here. Only the
 * immediate neighbours determine it, so both clips agree. Keep junctions fixed. */
function sweep(r:Road,fixed:Pt[]=[]){
  const p=r.pts,y=r.y!,last=p.length-1,fine:[Pt,number,stays?:boolean][]=[];
  const add=(q:Pt,h:number,stays?:boolean)=>{if(!fine.length||dist(fine[fine.length-1][0],q)>.02)fine.push([q,h,stays])};
  add(p[0],y[0]);
  for(let i=1;i<last;i++){
    const a=p[i-1],b=p[i],c=p[i+1];
    if(fixed.some(q=>near(q,b))){add(b,y[i],true);continue}
    const e=Math.min(.5,5/dist(a,b)),f=Math.min(.5,5/dist(b,c));
    for(let k=0;k<=80;k++){
      const q=k/80,u=(1-q)*(1-q)*e,v=q*q*f,mix=(A:number,B:number,C:number)=>B+(A-B)*u+(C-B)*v;
      add([mix(a[0],b[0],c[0]),mix(a[1],b[1],c[1])],mix(y[i-1],y[i],y[i+1]))
    }
  }
  add(p[last],y[last]);
  // A new point for every 0.055 of turn. The builder rounds what turns by more than 0.08.
  const heading=(k:number)=>Math.atan2(fine[k+1][0][1]-fine[k][0][1],fine[k+1][0][0]-fine[k][0][0]);
  let turned=0;
  const kept=fine.filter(([,,stays],k)=>{
    if(!k||k===fine.length-1)return true;
    const d=heading(k)-heading(k-1);
    turned+=Math.abs(Math.atan2(Math.sin(d),Math.cos(d)));
    if(!stays&&turned<.055)return false;
    turned=0;return true
  });
  r.pts=kept.map(q=>[...q[0]]);r.y=kept.map(q=>q[1])
}

/** Call before anything is built from the tile. */
export function botanicWalks(t:RawTile,roads:Road[],buildings:Building[]){
  if(t.i>-9||t.i<-11||t.j<-7||t.j>-5)return;
  const ox=t.i*512,oz=t.j*512,out=([x,z]:Pt):Pt=>[x+ox,z+oz],local=([x,z]:Pt):Pt=>[x-ox,z-oz];
  const find=(id:string)=>roads.find(r=>r.id===id);
  // The loop's north rail stands just across the border at z=-2560, so all four tiles need it.
  for(const r of roads)if(r.id===GIANTS&&r.y){
    if(t.i===-10&&t.j===-6&&near(out(r.pts[r.pts.length-1]),END))for(const [p,y] of REST){r.pts.push(local(p));r.y.push(y)}
    r.walk=4;sweep(r,JOINTS.map(local))
  }
  stair(find(STAIR),out);
  if(t.i===-10&&t.j===-6){
    for(let k=0,p=t.lamp??[];k<p.length;k+=2)if(p[k]===LAMP[0]&&p[k+1]===LAMP[1])[p[k],p[k+1]]=LAMP_TO;
    link(roads,find(LINK),find(RIDGE),out,local);
    wetlands(find(WEST),find(EAST),out);
    level(MARSH,MARSH_JOINTS.map(local),find);
    const pond=find(POND),turn=pond?.pts.findIndex(p=>near(out(p),POND_TURN[0]))??-1;
    if(pond?.y&&turn>0&&POND_TURN.every((q,k)=>near(out(pond.pts[turn+k]??[0,0]),q))){
      pond.pts.splice(turn,POND_TURN.length,local(POND_CORNER));pond.y.splice(turn,POND_TURN.length,pond.y[turn])
    }
    const stones=find(STONES);
    if(stones?.pts.length===3){stones.bridge=true;stones.layer=1;stones.walk=4;stones.y=[...STONES_Y]}
  }
  if(t.i===-9&&t.j===-7){
    level(HEALING,[local(HEALING_JOINT)],find);
    const centre=buildings.find(b=>b.id===CENTRE);
    // Only this outline fits the opening.
    if(centre?.poly.length===CORNERS&&near(out(centre.poly[0]),CONCOURSE.lower[0].poly[0]))centre.passage={...CONCOURSE,
      lower:CONCOURSE.lower.map(q=>({...q,poly:q.poly.map(local)})),mouths:CONCOURSE.mouths.map(([a,b])=>[local(a),local(b)])}
  }
  if(t.i===-11&&t.j===-7)gallop(roads,buildings,find,out,local)
}

function level(decks:Record<string,number|number[]>,fixed:Pt[],find:(id:string)=>Road|undefined){
  for(const [id,y] of Object.entries(decks)){
    const r=find(id);
    if(!r?.y||typeof y!=='number'&&y.length!==r.pts.length)continue;
    r.y=typeof y==='number'?r.pts.map(()=>y):[...y];r.walk=4;
    if(id!==POND)sweep(r,fixed)
  }
}

function link(roads:Road[],deck:Road|undefined,path:Road|undefined,out:(p:Pt)=>Pt,local:(p:Pt)=>Pt){
  if(!deck||!path||!near(out(deck.pts[0]),out(path.pts[path.pts.length-1])))return;
  const s=run(deck.pts),all=s[s.length-1];
  deck.y=s.map(d=>lerp(LINK_TOP,LINK_FOOT,d/all));deck.walk=4;deck.layer=1;
  const k=path.pts.findIndex(p=>near(out(p),APPROACH[0]));
  if(k<1)return;
  const pts=[local(JUNCTION),...APPROACH.map(local),[...deck.pts[0]] as Pt],d=run(pts);
  path.pts=[...path.pts.slice(0,k),local(JUNCTION)];
  sweep(deck);
  roads.push({...path,id:LINK+'-approach',bridge:true,layer:1,walk:4,pts,y:d.map(m=>lerp(JUNCTION_Y,LINK_TOP,m/d[d.length-1]))})
}

function wetlands(west:Road|undefined,east:Road|undefined,out:(p:Pt)=>Pt){
  if(!west||!east||!near(west.pts[0],east.pts[east.pts.length-1]))return;
  // From the fork in the forest, along both pieces, to the east bank.
  const w=west.pts.slice().reverse(),e=east.pts.slice().reverse(),from=dist(out(w[0]),FORK);
  const a=run(w).map(d=>d+from),bend=a[a.length-1],b=run(e).map(d=>d+bend),end=b[b.length-1];
  const y=(s:number)=>s<DRIVE_AT?lerp(LEVELS[0],LEVELS[1],s/DRIVE_AT):lerp(LEVELS[1],LEVELS[2],(s-DRIVE_AT)/(end-DRIVE_AT));
  west.y=a.map(y).reverse();east.y=b.map(y).reverse();
  west.walk=east.walk=4;
  sweep(west);sweep(east)
}

function stair(path:Road|undefined,out:(p:Pt)=>Pt){
  // Whole and from the deck down, or it keeps its line.
  if(path?.pts.length!==2||!near(out(path.pts[0]),JOINTS[0]))return;
  const [top,foot]=path.pts,l=dist(top,foot),at=(m:number):Pt=>[lerp(top[0],foot[0],m/l),lerp(top[1],foot[1],m/l)];
  const pts=[at(0),at(LANDING)],y=[STAIR_TOP,STAIR_TOP],tread=(l-LANDING)/RISERS,rise=(STAIR_TOP-STAIR_FOOT)/RISERS;
  for(let n=0;n<RISERS;n++){
    const m=LANDING+n*tread,h=STAIR_TOP-(n+1)*rise;
    pts.push(at(m+RUN),at(m+tread));y.push(h,h)
  }
  Object.assign(path,{bridge:true,layer:1,walk:4,pts,y})
}

function gallop(roads:Road[],buildings:Building[],find:(id:string)=>Road|undefined,out:(p:Pt)=>Pt,local:(p:Pt)=>Pt){
  const hall=buildings.find(b=>b.id===WASHROOMS);
  // Only this outline fits the opening.
  if(hall?.poly.length===4&&hall.poly.every((p,k)=>near(out(p),OUTLINE[k]))){
    const [a,b,c,d]=OUTLINE.map(local),[e,f]=BACK.map(local);
    const front:Passage={y:33.5,lower:[{poly:[d,f,e,a],inside:[1]}],mouths:[[f,c],[c,b],[b,e]]};
    hall.passage=front
  }
  const hut=find(HUT_PATH),bridge=find(FOOTBRIDGE),valley=find(VALLEY);
  if(!hut||bridge?.pts.length!==5||!valley||!near(hut.pts[0],bridge.pts[0]))return;
  const [start,next]=HUT.map(local),corner=local(CORNER);
  hut.pts.splice(0,2,start,next);
  bridge.pts[0]=[...start] as Pt;bridge.pts[bridge.pts.length-1]=corner;
  bridge.y=[...FOOTBRIDGE_Y];bridge.walk=4;
  valley.pts.splice(-2,2,local(VERGE),[...corner] as Pt);
  const porch=roads.findIndex(r=>r.id===PORCH);
  if(porch>=0)roads.splice(porch,1)
}
