import {inPoly,offsetLine,smooth} from '../core/geo';
import type {Pt,Road} from '../core/types';
import {opened} from './entries';
import type {RawTile} from './format';
import type {Pen} from './pen';
import type {World} from '../core/world';

/* Changi Bay Park Connector, at the two crossings the map gets wrong. World metres.

   The channel beside Changi Exhibition Centre, tile 35_-18. The map runs the path (w933269006) across 43 m of water with no bridge tag. The
   aerial photograph of 26 August 2025 has a cycle bridge there, with joints at both banks and one in mid-channel. NParks mentions two such
   bridges of about 80 m at Changi Bay Point, without saying where.
   Judged: its heights, after the two mapped bridges of the same connector.
   That photograph (0.31 m a pixel) shows the same section on it and on the paths either side: 6.0 to 6.5 m over the edges, built here at
   6.0, with a red-brown top. The two spans of 30 m meet over mid-channel. An earlier release (Esri Wayback, 23 February 2023) has a works platform from
   the east bank ending at that same place. Judged: the shape of the support there.

   Aviation Park Road, tile 32_-19 (w1181302641). The same photograph shows the same section, colour and joints: 6.5 m over the edges, two spans
   of 27 m, one joint in mid-channel. NParks gives the two cycling bridges of the connector the same deck of glass-fibre concrete. Judged: the shape of
   the support, and the height of the west end, raised to where the landward half of the bank already is.

   The paths between. The photograph shows paving 5 to 5.5 m wide with a line along it wherever trees do not hide it, up to the paved court at
   18918,-8401. Most of the first 150 m, from 16551,-9495, is hidden, and has the same width here. Painted here as 5 m of asphalt between edgings of 35 cm, so it meets the rails of the
   bridges, 5.76 m apart. The line stays where the map has it. In the photograph it is up to 5 m to one side in places.

   The barrage at 17873,-9146, tile 34_-18. The mapped bridge (w1181302637) is the same path on a bank of earth between two basins. The map
   here has water under it, which stays. It gets the width of the path and no support.

   The canal at Changi Coast Road, tile 32_-19. LTA's survey has the carriageway 4 m west of the mapped one (w166987976), a footway beside it
   between two railings, then a strip fenced on all four sides. The photograph shows the strip paved. The map's cycle bridge (w534921263) runs
   along the railing between footway and strip, and the road deck lay over the footway.
   Judged: the heights, fitted to the banks. What the strip is for is not known. */
type Rise=[x:number,z:number,y:number];
type Bed=(x:number,z:number,y:number)=>number;
const GAP='w933269006',BANKS:[Pt,Pt]=[[18372.46,-9018.78],[18439.46,-8986.24]];
/** Added to a mapped width, 0.6 m makes the slab: 6 m over the edges, 5.76 m between the rails. */
const WIDE=5.4,RED=0x8f6f68,BARRAGE='w1181302637',AVIATION='w1181302641';
/** The asphalt of the path, and the least from there to the middle of a trunk. The stoutest here is 60 cm to its side. */
const PATH=5,VERGE=.8,CONNECTOR=new Set(['w1181302640','w1024441228',GAP]);
/** The last path of the connector, up to the court by the bus stops. */
const LAST='w1535478815',COURT:Pt=[18918.43,-8401.04];
/** Along the mapped line, from its corner on the west bank to 5 m past the edge of the east bank. */
const DECK:Rise[]=[[18372.46,-9018.78,2.34],[18381.8,-9014.24,2.75],[18391.2,-9009.68,3.1],[18400.5,-9005.16,3.25],[18409.8,-9000.65,3.1],[18419.2,-8996.08,2.7],[18428.5,-8991.56,2.2]];

const ROAD:Rise[]=[[16541.45,-9543.43,3.5],[16541.1,-9535.6,4.42],[16540.8,-9527.8,5.3],[16540.5,-9520,6.15],[16540.2,-9512.26,6.6]];
/** The road on both sides of the bridge, brought in from 4 m east of its kerbs. Farther off the map stays, so that the tile's edge does. */
const LEAD:Pt[]=[[16546.4,-9615.2],[16543.2,-9565]],TAIL:Pt[]=[[16541.4,-9484],[16544.1,-9466.3],[16549.5,-9450]];
/** The railing between the footway and the strip. */
const FENCE:Pt[]=[[16549.1,-9541.8],[16548,-9514.9]];
const RISE:[z:number,y:number][]=[[-9543.4,3.4],[-9535.6,4.2],[-9527.8,4.98],[-9520,5.78],[-9512.4,6.2]];
/** A deck beside that railing, `d` metres east of it. Footbridges have their railings 12 cm inside the edge. */
const beside=(d:number,from:number,to:number):Rise[]=>{
  const [a,b]=offsetLine(FENCE,-d),at=(z:number)=>a[0]+(b[0]-a[0])*(z-a[1])/(b[1]-a[1]);
  const height=(z:number)=>{let k=1;while(k<RISE.length-1&&z>RISE[k][0])k++;const [p,q]=[RISE[k-1],RISE[k]];return p[1]+(q[1]-p[1])*(z-p[0])/(q[0]-p[0])};
  return [from,...RISE.map(r=>r[0]).filter(z=>z>from+.5&&z<to-.5),to].map((z):Rise=>[at(z),z,height(z)])
};
const FOOTWAY=beside(-1.82,-9543.4,-9512.4),STRIP=beside(1.15,-9541.6,-9514.8);
/** Where the approaches leave the mapped way, and the surveyed footpath from there to the deck. */
const NORTH:Pt[]=[[16547.9,-9548.7],[16549.4,-9550.6],[16550.5,-9552.4],[16550.7,-9556.7]],SOUTH:Pt[]=[[16546,-9509.5],[16548.5,-9506.2],[16548.8,-9502.6]];

/** Call before anything is built from the tile. */
export function changiBayWays(t:RawTile,roads:Road[]){
  if(t.i<32||t.i>37||t.j<-19||t.j>-17)return;
  for(const r of roads)if(CONNECTOR.has(r.id)&&!r.bridge){r.width=Math.max(r.width,PATH);r.verge=VERGE}
  const X=t.i*512,Z=t.j*512,tile=([x,z]:readonly number[]):Pt=>[x-X,z-Z];
  const deck=(line:Rise[])=>({bridge:true,layer:1,pts:line.map(tile),y:line.map(p=>p[2])});
  const find=(id:string)=>roads.find(r=>r.id===id);
  const index=(r:Road|undefined,p:Pt)=>r?r.pts.findIndex(q=>Math.hypot(q[0]+X-p[0],q[1]+Z-p[1])<.3):-1;
  /** Lifts the two ends of a widened deck just clear of the higher side of the bank. */
  const clear=({y}:Road,[a,b]:[number,number])=>{if(y){y[0]=Math.max(y[0],a);y[y.length-1]=Math.max(y[y.length-1],b)}};
  if(t.i===36&&t.j===-17){
    const path=find(LAST),k=index(path,COURT);
    if(!path||k<1||k===path.pts.length-1)return;
    // It runs from the court towards the sea.
    roads.push({...path,id:LAST+'-wide',width:PATH,verge:VERGE,pts:path.pts.slice(k)});
    path.pts=path.pts.slice(0,k+1);
    return
  }
  if(t.i===35&&t.j===-18){
    const path=find(GAP),k=index(path,BANKS[0]);
    if(!path||k<0||index(path,BANKS[1])!==k+1)return;
    const span={...path,id:GAP+'-bridge',...deck(DECK),width:WIDE,deckTint:RED};
    roads.push(span,{...path,id:GAP+'-east',pts:[span.pts[span.pts.length-1],...path.pts.slice(k+1)]});
    path.pts=path.pts.slice(0,k+1);
    return
  }
  if(t.i===34&&t.j===-18){
    const path=find(BARRAGE);
    if(path?.bridge&&path.y){path.width=Math.max(path.width,WIDE);clear(path,[2,3.66])}
    return
  }
  if(t.i!==32||t.j!==-19)return;
  const span=find(AVIATION);
  if(span?.bridge&&span.y?.length===7)Object.assign(span,{width:Math.max(span.width,WIDE),deckTint:RED,y:[LANDING+.16,3.17,3.18,3.2,3.1,2.8,2.36]});
  const road=find('w166987976'),before=find('w632132757'),after=find('w471510484');
  const bridge=find('w534921263'),north=find('w614142964'),south=find('w1042664251');
  if(!road||!before||!after||!bridge||!north||!south)return;
  // The two pieces of road that meet it end where it does, or the lanes would part.
  Object.assign(road,deck(ROAD));
  before.pts=[...before.pts.filter(p=>p[1]+Z<LEAD[0][1]-1),...LEAD.map(tile),tile(ROAD[0])];
  after.pts=[tile(ROAD[ROAD.length-1]),...TAIL.map(tile),...after.pts.filter(p=>p[1]+Z>TAIL[2][1]+1)];
  Object.assign(bridge,deck([...FOOTWAY].reverse()),{width:3.28});
  roads.push({...bridge,id:bridge.id+'-strip',name:undefined,...deck(STRIP),width:1.94});
  north.pts=[tile(FOOTWAY[0]),...NORTH.map(tile),...north.pts.slice(1)];
  south.pts=[south.pts[0],...[...SOUTH].reverse().map(tile),tile(FOOTWAY[FOOTWAY.length-1])];
  // The survey's railings stand on the bed of the canal, below the decks, and were solid up through them. The decks carry them now, in the
  // same three lines. Those across the ends of the strip stand on the banks and stay.
  const under=[[16543.9,-9542.2],[16552,-9541.2],[16550.8,-9514.9],[16543.6,-9515.3]].map(tile);
  t.rail=t.rail?.flatMap(l=>{
    const across=Math.abs(l[2]-l[0])>Math.abs(l[3]-l[1]);
    return across||!inPoly((l[0]+l[2])/20,(l[1]+l[3])/20,under)?[l]:opened([l],new Map(),[under])!
  })
}
/** The west landing at Aviation Park Road: the end of the deck, the way along it, and the height of the bank on its landward edge. */
const WEST:Pt=[16707.37,-9380.96],EAST:Pt=[16751.77,-9362.84],LANDING=3;
/** The bank there falls 14% across the path towards the sea, so that a level deck stood 40 cm over one side and under the other. Fills the
 * seaward side up to the landward one and trims the landward shoulder at the end of the deck. The footway of the road, 11 m landward, keeps its ground. */
export function changiBayBed(i:number,j:number,next?:Bed):Bed|undefined{
  if(i!==32||j!==-19)return next;
  const l=Math.hypot(EAST[0]-WEST[0],EAST[1]-WEST[1]),ux=(EAST[0]-WEST[0])/l,uz=(EAST[1]-WEST[1])/l,X=WEST[0]-i*512,Z=WEST[1]-j*512;
  return (x,z,y)=>{
    if(next)y=next(x,z,y);
    const dx=x-X,dz=z-Z,along=dx*ux+dz*uz,side=dz*ux-dx*uz;
    if(along<-30||along>10||side<-17||side>6.5)return y;
    const level=LANDING+.11*Math.max(0,-along),near=1-smooth(5,10,along),fill=level-y;
    if(fill>0)return y+fill*smooth(-30,-12,along)*near*smooth(-17,-7,side)*(1-smooth(5,6.5,side));
    const over=y-level-.08*Math.max(0,side-2);
    return over>0?y-over*smooth(-14,-6,along)*near*(1-smooth(5.5,6.5,side)):y
  }
}
/** The middle joints of the two cycling bridges, on the mapped line, with a point farther along it and the height of the deck. */
const JOINTS:{i:number;j:number;at:Rise;to:Pt}[]=[
  {i:35,j:-18,at:DECK[3],to:[DECK[4][0],DECK[4][1]]},
  {i:32,j:-19,at:[16728.5,-9372.34,3.19],to:EAST}
];
/** Their supports: a wall with rounded ends below a crosshead. */
export function changiBayPier(i:number,j:number,pen:Pen,w:World){
  for(const {at:[X,Z,top],to} of JOINTS.filter(q=>q.i===i&&q.j===j)){
    const l=Math.hypot(to[0]-X,to[1]-Z);
    const x=X-i*512,z=Z-j*512,nx=-(to[1]-Z)/l,nz=(to[0]-X)/l,h=Math.atan2(nz,nx);
    // The slab is 0.9 m deep, and the crosshead goes 5 cm into it.
    const seat=top-.85,cap=seat-.7,bed=-3;
    pen.use('concrete',0x9b978e).box(x,cap,z,WIDE,.7,1.1,h,true);
    pen.tint(0x938f86);
    pen.box(x,bed,z,2.4,cap-bed,.9,h);
    for(const s of [-1.2,1.2])pen.pole(x+nx*s,bed,z+nz*s,cap-bed,.45,.45,12);
    const at=(u:number,v:number):Pt=>[x+nx*u-nz*v,z+nz*u+nx*v];
    w.addPoly([at(-1.65,-.45),at(1.65,-.45),at(1.65,.45),at(-1.65,.45)],bed,cap)
  }
}
