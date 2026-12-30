import type {Building,Pt,Road} from '../core/types';
import {dist} from '../core/geo';
/* Sentosa's nature walks: the Imbiah Bridge (tile -9_6), and the Coastal and Siloso Trails with Siloso Point
 * (tiles -10_5, -11_5 and -10_6). In metres of the tile. */

/** The Imbiah Bridge, once the monorail's track, from Sentosa Nature Discovery over Imbiah Road to the Imbiah Trail. Its mapped
 * heights pass 2.4 m above the road, so the street builder set the whole deck aside. */
const BRIDGE='w428880136',ARM='w461380736';
/** Metres from the lookout's end, and height. The deck is at grade where the steps arrive (15 m), then level with the gallery's door
 * (66 m), and keeps 4.55 m clear over both lanes (127 to 137 m), where the signs say 4.5 m. */
const GRADE=[[0,38.93],[14.56,38.75],[20,38.75],[65.72,40.12],[138.5,39.55],[161.87,39.55]] as const;
const LEVEL=40.12;
/** The forest end. Visitors' photographs (Trip.com, February 2023; Little Day Out, 2025) show the deck still level at a roofed platform on
 * the railway's columns, and two straight flights with a landing beside it down to the path. The map has neither, so here the flights
 * stand on the mapped line. Their run, and so where they start, is judged. They end 3 m short of the junction, where the path to the road
 * leaves at a sharp angle and would open their rail. */
const FLIGHTS=[15,16],TREAD=.29,LANDING=1.2,FOREST=34.36,SHORT=3;
/** Metres of run in a riser. */
const RISER=.06;
/** The treads lie inside a wider sloping frame, which carries straight rails as the photographed steps have. */
const TREADS=1.5;
/** Brown boards, with wire mesh under a rail of the same, as in photographs of 2020 to 2025. The map says metal: that is the frame. One of
 * the columns stands between the two lanes. The spacing and the shape of the columns are judged. */
export const IMBIAH={tones:[0x8b7470,0x84706c,0x927b76,0x7d6a67,0x897370],rail:'mesh' as const,steel:0x8f9494,top:0x8c6a5c,piers:17.6,pier:0x9a958a};

/** Siloso Point's two open bus shelters, either side of the road, came as solid houses 3.6 m high. The Coastal Trail (w201585696) runs through
 * the northern one from end to end, and the footway from the bus stop (w696374487) through the other. The aerial photograph shows the
 * same tiled roof on both, and a photograph from the cable car (April 2019) the open sides. The heights are judged. */
const SHELTERS:Record<string,number>={w859982661:4.6,w176839546:4.6},STOP='w696374487';

/** Both trails, and the footway past the cable car station at Siloso Point (w529817492), are mapped with layer -1, because a roof or the
 * skywalk is above them. The ground leaves such paths unpainted, as if they were tunnels, but these lie in the open. */
const OPEN=['w201585696','w689102100','w529817492'];
/** The Siloso Trail starts under the skywalk's tower, where the stairs stand in the game. It joins the footway from the road by the
 * tower's north side instead, at most 3 m off the mapped line. */
const TRAIL='w689102100',FOOT:Pt=[89.6,413.1],ROUND:Pt[]=[[101.1,415.5],[98.3,413.1],[88.8,410.1]];
/** Higher up, a column of the skywalk stands on the line. The trail passes 1.75 m beside it. At the top the skywalk's last rail lies
 * across the shared end, so the trail meets the footway from the fort 2.5 m further on. */
const COLUMN:Pt=[472.5,357.8],BESIDE:Pt=[470.8,362.2],TOP:Pt=[420,366.1],MEET:Pt=[418.2,364.35];

export function imbiahWalks(i:number,j:number,roads:Road[],buildings:Building[]){
  if(i===-9&&j===6){
    const bridge=roads.find(r=>r.id===BRIDGE&&r.bridge),arm=roads.find(r=>r.id===ARM&&r.bridge);
    // Only the survey these heights were measured on. Any other keeps its own.
    if(!bridge||!arm||Math.abs(length(bridge.pts)-161.87)>.5)return;
    const {pts,ys}=graded(bridge.pts),steps=forestSteps(bridge.pts);
    // The deck gives way to the steps, also where that drops a mapped point or two.
    const deck=pts.findIndex(p=>dist(p,pts[pts.length-1])<steps.run+SHORT+.3);
    bridge.pts=[...pts.slice(0,deck),steps.head];bridge.y=[...ys.slice(0,deck),GRADE[GRADE.length-1][1]];bridge.walk=1;
    arm.y=arm.pts.map(()=>LEVEL);arm.walk=1;
    roads.push({...bridge,id:BRIDGE+'-frame',pts:steps.frame,y:steps.frameY},{...bridge,id:BRIDGE+'-steps',width:TREADS,pts:steps.pts,y:steps.ys},
      {...bridge,id:BRIDGE+'-foot',bridge:undefined,layer:undefined,walk:undefined,y:undefined,surface:'asphalt',pts:[steps.pts[steps.pts.length-1],[...pts[pts.length-1]]]})
  }
  if(j===5&&(i===-10||i===-11)||i===-10&&j===6)for(const r of roads)if(OPEN.includes(r.id))r.layer=0;
  if(i===-11&&j===5){
    const trail=roads.find(r=>r.id===TRAIL),k=trail?.pts.findIndex(p=>dist(p,COLUMN)<.1)??-1,end=trail?.pts.at(-1);
    if(trail&&k>=0)trail.pts.splice(k+1,0,[...BESIDE]);
    if(end&&dist(end,TOP)<.1)trail!.pts[trail!.pts.length-1]=[...MEET]
  }
  if(i===-10&&j===5){
    // The other clip of the trail, and any resurveyed one, starts somewhere else.
    const trail=roads.find(r=>r.id===TRAIL&&dist(r.pts[0],FOOT)<.1);
    if(trail)trail.pts.splice(0,2,...ROUND.map((p):Pt=>[...p]));
    for(const roof of buildings)if(SHELTERS[roof.id]){roof.kind='roof';roof.f=undefined;roof.h=SHELTERS[roof.id]}
    const stop=roads.find(r=>r.id===STOP);
    if(stop){stop.layer=0;stop.tunnel=undefined}
  }
}
const length=(p:Pt[])=>p.slice(1).reduce((s,q,k)=>s+dist(p[k],q),0);
/** The flights down the end of the mapped line, from the deck to the path. */
function forestSteps(line:Pt[]){
  // The mapped line is straight for its last 40 m.
  const [a,b]=line.slice(-2),l=dist(a,b),risers=FLIGHTS[0]+FLIGHTS[1],run=risers*TREAD+LANDING,top=GRADE[GRADE.length-1][1],rise=(top-FOREST)/risers;
  /** `m` metres down from the deck. */
  const at=(m:number):Pt=>{const t=1-(run+SHORT-m)/l;return[a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t]};
  const head=at(0),pts=[head],ys:number[]=[top],frame=[head],frameY=[top-rise];
  let m=0,y:number=top;
  FLIGHTS.forEach((n,flight)=>{
    for(let k=0;k<n;k++){
      const flat=TREAD+(!flight&&k===n-1?LANDING:0);
      y-=rise;pts.push(at(m+RISER),at(m+flat));ys.push(y,y);m+=flat
    }
    // The frame stays below the back of every tread, and level under the landing. It ends on the ground.
    if(!flight){frame.push(at(m-LANDING-TREAD+RISER),at(m-RISER));frameY.push(y-.02,y-.02)}
    else{frame.push(at(m-TREAD));frameY.push(y)}
  });
  return {run,head,pts,ys,frame,frameY}
}
/** The line with a point added at every change of grade, and the height at each point. */
function graded(line:Pt[]){
  const pts:Pt[]=[],ys:number[]=[];let s=0,k=0;
  const add=(p:Pt,at:number)=>{
    while(k<GRADE.length-2&&at>GRADE[k+1][0])k++;
    const [a,ya]=GRADE[k],[b,yb]=GRADE[k+1];
    pts.push(p);ys.push(ya+(yb-ya)*Math.min(1,(at-a)/(b-a)))
  };
  line.forEach((p,n)=>{
    if(n){
      const o=line[n-1],l=dist(o,p);
      for(const [at] of GRADE)if(at>s+.3&&at<s+l-.3)add([o[0]+(p[0]-o[0])*(at-s)/l,o[1]+(p[1]-o[1])*(at-s)/l],at);
      s+=l
    }
    add(p,s)
  });
  return {pts,ys}
}
