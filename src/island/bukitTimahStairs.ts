import type {Building,Pt,Road} from '../core/types';
import type {World} from '../core/world';
import {segDist} from '../core/geo';
import type {Pen} from './pen';
import {angMoKioBridges} from './angMoKioConnector';
import type {flight as Flight} from './street';
import type {RawTile} from './format';

/* Footbridges over Bukit Timah Road, Adam Road and Lornie Highway along the Coast-to-Coast Trail. LTA's outlines include the roofed stairs. They were built as level deck, and a made-up stair was hung off
   the far end, across the pavement. The deck now ends where the stairs begin, and the stairs run where the outlines and OpenStreetMap's
   mapped steps have them. In island metres. Judged: widths, landings and columns. */
/** Head and foot of each flight. A `turn` is a level landing at half height, for a stair that doubles back. */
interface Stair{head:Pt;foot:Pt;turn?:{/** How far up the landing lies. Half way unless given. */share?:number;from:Pt;to:Pt;slab:Pt[];pier:Pt;/** Railings of the landing, where the second flight does not double back. */bars?:Pt[][]}}
interface Bridge{i:number;j:number;/** A corner of LTA's outline, to know it by. */corner:Pt;deck:Pt[];piers:Pt[];stairs:Stair[]}
export const bukitTimahBridges:Bridge[]=[
  ...angMoKioBridges,
  {i:-15,j:-11,corner:[-7187.9,-5365.1],
    deck:[[-7187.9,-5365.1],[-7186.98,-5367.62],[-7189.56,-5368.5],[-7190.5,-5365.9],[-7213.6,-5301.4],[-7214.56,-5298.86],[-7211.6,-5297.75],[-7210.7,-5300.4]],
    piers:[[-7188.8,-5366.6],[-7192.54,-5358.11],[-7198.61,-5341.17],[-7202.66,-5329.87],[-7212.5,-5299.5]],
    stairs:[
      {head:[-7214.08,-5300.13],foot:[-7227,-5305.07]},{head:[-7211.15,-5299.08],foot:[-7198.3,-5294.6]},
      {head:[-7190.03,-5367.2],foot:[-7202.2,-5371.7]},{head:[-7187.44,-5366.36],foot:[-7175.2,-5361.95]}]},
  {i:-12,j:-10,corner:[-5937.9,-4930.3],
    // The pads beside both ends are the lifts in LTA's outline.
    deck:[[-5942.6,-4925.1],[-5958.7,-4879.2],[-5962.6,-4868.2],[-5964.4,-4868.8],[-5966.7,-4869.4],[-5967.6,-4866.7],[-5963.1,-4865.1],
      [-5963.2,-4864.7],[-5964.3,-4862.35],[-5961.2,-4861.3],[-5939.4,-4923.5],[-5937.8,-4923],[-5937.5,-4923.9],[-5935.6,-4923.2],
      [-5934.6,-4925.8],[-5939.6,-4927.6],[-5939.8,-4926.8],[-5941.8,-4927.5]],
    piers:[[-5962.6,-4863],[-5955.15,-4887.21],[-5952.17,-4895.7],[-5948.2,-4907.03],[-5940.6,-4926]],
    stairs:[{head:[-5963.75,-4863.53],foot:[-5981.1,-4871.1]},
      {head:[-5942.2,-4926.3],foot:[-5938.4,-4928.9],turn:{from:[-5949.93,-4929.03],to:[-5948.7,-4932.65],
        slab:[[-5950.26,-4928.09],[-5948.36,-4933.6],[-5950.25,-4934.27],[-5952.15,-4928.76]],pier:[-5950.25,-4931.2]}}]},
  // Duchess Road, LTA 52137. Both stairs step sideways at a landing. The pads beside the ends of the deck are the lifts OneMap marks.
  {i:-10,j:-9,corner:[-5111.2,-4318.6],
    deck:[[-5117.8,-4322.9],[-5113,-4319.7],[-5111.4,-4322],[-5113.69,-4323.55],[-5112.2,-4325.8],[-5075.7,-4380.4],[-5073.4,-4378.8],[-5071.9,-4380.9],[-5074.3,-4382.4],[-5073.73,-4383.57],[-5075.66,-4384.88],[-5077.1,-4382.77],[-5100.6,-4348.2]],
    piers:[[-5115.83,-4323.13],[-5102.48,-4341.6],[-5097.48,-4349.08],[-5092.47,-4356.57],[-5087.47,-4364.05],[-5075.76,-4381.3]],
    stairs:[
      {head:[-5112.97,-4324.63],foot:[-5103.81,-4314.93],turn:{from:[-5108.85,-4321.83],to:[-5108.53,-4318.13],
        slab:[[-5111.1,-4318.53],[-5109.16,-4317.21],[-5106.29,-4321.42],[-5108.23,-4322.74]],pier:[-5108.69,-4319.97],
        bars:[[[-5108.23,-4322.74],[-5106.29,-4321.42]],[[-5106.29,-4321.42],[-5107.96,-4318.96]],[[-5111.1,-4318.53],[-5109.16,-4317.21]],[[-5111.1,-4318.53],[-5109.41,-4321.01]]]}},
      {head:[-5076.39,-4383.81],foot:[-5088.94,-4390.7],turn:{from:[-5080.69,-4386.73],to:[-5083.44,-4386.96],
        slab:[[-5082.18,-4384.54],[-5084.17,-4385.89],[-5082.06,-4388.99],[-5080.07,-4387.64]],pier:[-5082.12,-4386.76],
        bars:[[[-5080.07,-4387.64],[-5082.06,-4388.99]],[[-5082.06,-4388.99],[-5082.87,-4387.79]],[[-5082.18,-4384.54],[-5084.17,-4385.89]],[[-5082.18,-4384.54],[-5081.26,-4385.9]]]}}]},
  // Adam Road by Camden Park, LTA 52909. One straight flight at each end.
  {i:-9,j:-10,corner:[-4568.8,-4936.5],
    deck:[[-4595.7,-4974.5],[-4560.9,-4951.7],[-4558.26,-4950.33],[-4557,-4952.8],[-4596.3,-4978.5],[-4598.05,-4976.37]],
    piers:[[-4559.4,-4952.2],[-4579.42,-4964.67],[-4594.48,-4974.54]],
    stairs:[{head:[-4559.58,-4951.02],foot:[-4567.5,-4935.75]},{head:[-4596.87,-4975.43],foot:[-4606.8,-4962.9]}]},
  // w660615487, with the steps w660615483 and w660615486. The outline narrows where the stairs begin, and in the aerial photo their
  // shadows taper from there. A column stood on the trail that passes below the east end.
  {i:-8,j:-11,corner:[-4113.4,-5547.8],
    deck:[[-4096.4,-5556.3],[-4065.5,-5494.3],[-4063.6,-5490.2],[-4044.9,-5500],[-4044.57,-5501.13],[-4045.83,-5503.51],[-4040.8,-5506.1],
      [-4042.7,-5509.4],[-4045,-5508.2],[-4045.4,-5508.9],[-4048.5,-5507.3],[-4046.8,-5504.1],[-4061.3,-5495.9],[-4092.5,-5557.9],
      [-4096.1,-5564.7],[-4100.3,-5562.5],[-4100,-5561.9],[-4102.6,-5560.5],[-4100.9,-5557],[-4101.6,-5556.66],[-4100.4,-5554.24]],
    piers:[[-4050.6,-5500.9],[-4060.16,-5492.79],[-4066.96,-5498.8],[-4079.01,-5522.97],[-4091.05,-5547.13],[-4093.42,-5558.13],[-4099.7,-5556.1]],
    stairs:[{head:[-4045.2,-5502.32],foot:[-4028.5,-5511.1]},{head:[-4101,-5555.45],foot:[-4114,-5548.95]}]},
  // Singapore Indoor Stadium, over Stadium Crescent and Stadium Walk. The west flights w881783287 and w881783289 step sideways at the landing
  // w881783288. All three are at their mapped distances along the deck, set inside LTA's stair box. The east flight follows w289205960 but
  // stands further west, inside LTA's box and clear of the covered walk. Judged: the lanes, the share of the landing and the east ends.
  {i:4,j:-4,corner:[2120.6,-1770.3],
    deck:[[2136.08,-1774.68],[2136.39,-1773.06],[2137.83,-1769.98],[2183.26,-1791.11],[2181.15,-1795.64]],
    piers:[[2138.62,-1771.12],[2146.28,-1774.63],[2157.15,-1779.72],[2168.03,-1784.78],[2181.63,-1791.11]],
    stairs:[
      {head:[2137.15,-1771.43],foot:[2125.93,-1763.01],turn:{share:.38,from:[2130.83,-1768.49],to:[2129.79,-1764.81],
        slab:[[2128.14,-1768.35],[2130.41,-1769.4],[2132.48,-1764.96],[2130.21,-1763.9]],pier:[2130.31,-1766.65],
        bars:[[[2128.14,-1768.35],[2130.41,-1769.4]],[[2131.25,-1767.59],[2132.48,-1764.96]],[[2132.48,-1764.96],[2130.21,-1763.9]],[[2128.14,-1768.35],[2129.37,-1765.72]]]}},
      {head:[2182.2,-1793.37],foot:[2196.65,-1800.09]}]}
];
const STEEL=0xa9adaf,ROOF=0xb4b8b5,FINISH={rail:STEEL,nosing:0xd1aa4e},HALF=1;
/** The bridge this outline belongs to, in metres of the tile. */
export function bukitTimahBridge(i:number,j:number,outline:Pt[]):Bridge|undefined{
  const q=bukitTimahBridges.find(b=>b.i===i&&b.j===j),at=([x,z]:Pt):Pt=>[x-i*512,z-j*512];
  if(!q||!outline.some(p=>Math.hypot(p[0]+i*512-q.corner[0],p[1]+j*512-q.corner[1])<.1))return;
  return{...q,deck:q.deck.map(at),piers:q.piers.map(at),stairs:q.stairs.map(s=>({head:at(s.head),foot:at(s.foot),
    turn:s.turn&&{share:s.turn.share,from:at(s.turn.from),to:at(s.turn.to),slab:s.turn.slab.map(at),pier:at(s.turn.pier),bars:s.turn.bars?.map(b=>b.map(at))}}))}
}
/** LTA has bridge 52685 over Adam Road twice. This is the record of 2004, at Dunearn Close. That of 2005 is 137 m north, where OpenStreetMap has the
 * bridge too. The aerial photograph and OneMap have nothing here (December 2026). */
const GONE={i:-10,j:-9,corner:[-4672.2,-4530.1]};
export const bukitTimahGone=(i:number,j:number,outline:Pt[])=>i===GONE.i&&j===GONE.j&&outline.some(([x,z])=>Math.hypot(x+i*512-GONE.corner[0],z+j*512-GONE.corner[1])<.1);
/** Tan Kah Kee station. The map's outline takes in the roofed approach to the footbridge, which LTA's bridge already gives. As a building it
 * closed the pavement below. The house now ends behind the pavement. */
const STATION='w380510033',PASSAGE:Pt[]=[[-5395.4,-4504.1],[-5353.5,-4487.6],[-5310.6,-4458.4]],KERB:Pt[]=[[-5349,-4497.5],[-5347.8,-4490.5]];
/** Keeps the columns of the footbridge off the connector below it, and out of the near lane of Bukit Timah Road. */
export const bukitTimahOpen=(i:number,j:number,x:number,z:number)=>i===-11&&j===-9&&[PASSAGE,KERB].some(L=>L.some((b,k)=>k>0&&segDist(x+i*512,z+j*512,L[k-1],b)<2));
/** The station's footbridge gets no made-up stair. The maps have its real stairs inside the station. The outline's corner is LTA's. */
export const bukitTimahPlain=(i:number,j:number,outline:Pt[])=>i===-11&&j===-9&&outline.some(([x,z])=>Math.hypot(x+i*512+5371.6,z+j*512+4480.9)<.1);
/** The connector by Camden Park. The map runs it along the stair of bridge 52909. OneMap has it between that stair and the kerb. */
const CONNECTOR='w230629271',BEFORE:Pt=[-4570.9,-4930.8],AFTER:Pt=[-4546.6,-4971.5],BESIDE:Pt[]=[[-4575.7,-4923.4],[-4571.6,-4933.4],[-4569.9,-4937.1],[-4562.3,-4951.7],[-4558,-4958.2]];
export function bukitTimahWays(t:RawTile,roads:Road[],buildings:Building[]){
  if(t.i===-11&&t.j===-9){
    const b=buildings.find(b=>b.id===STATION);
    if(b?.poly.length===13)b.poly=b.poly.slice(1,11)
  }
  if(t.i<-10||t.i>-9||t.j!==-10)return;
  const X=t.i*512,Z=t.j*512,is=(p:Pt|undefined,q:Pt)=>!!p&&Math.hypot(p[0]+X-q[0],p[1]+Z-q[1])<.2;
  for(const r of roads)if(r.id===CONNECTOR){
    const k=r.pts.findIndex(p=>is(p,BEFORE)),back=is(r.pts[k-1],AFTER);
    if(k<0||!back&&!is(r.pts[k+1],AFTER))continue;
    const line=BESIDE.map(([x,z]):Pt=>[x-X,z-Z]);
    r.pts.splice(k,1,...back?line.reverse():line)
  }
}
/** Openings in the parapet: the edge of the deck each stair leaves from. */
export function bukitTimahGaps(q:Bridge){
  return q.stairs.map(({head:[x,z],foot,turn})=>{
    const [u,v]=turn?turn.from:foot,l=Math.hypot(u-x,v-z),dx=(v-z)/l*HALF,dz=(x-u)/l*HALF,L=[...q.deck,q.deck[0]];
    let edge=1,best=9;
    for(let i=1;i<L.length;i++){
      const [a,b]=[L[i-1],L[i]],d=Math.hypot((a[0]+b[0])/2-x,(a[1]+b[1])/2-z);
      if(d<best){best=d;edge=i}
    }
    const a=L[edge-1],p:Pt=[x+dx,z+dz],r:Pt=[x-dx,z-dz],first=Math.hypot(p[0]-a[0],p[1]-a[1])<Math.hypot(r[0]-a[0],r[1]-a[1]);
    return{edge,a:first?p:r,e:first?r:p}
  })
}
/** The flights with the pitched roofs over them. `top` is the walking level of the deck. */
export function bukitTimahStairs(q:Bridge,pen:Pen,w:World,y:(x:number,z:number)=>number,top:number,flight:typeof Flight){
  const run=(low:Pt,high:Pt,y0:number,y1:number,rest:boolean)=>{
    flight(pen,w,y,low,high,y0,y1,HALF*2,rest,FINISH);
    const l=Math.hypot(high[0]-low[0],high[1]-low[1]),f=rest?.6/l:0,mid=(y0+y1)/2;
    const line:[number,number][]=rest?[[0,y0],[.5-f,mid],[.5+f,mid],[1,y1]]:[[0,y0],[1,y1]];
    const p=(t:number,o=0):Pt=>[low[0]+(high[0]-low[0])*t-(high[1]-low[1])/l*o,low[1]+(high[1]-low[1])*t+(high[0]-low[0])/l*o];
    for(let k=1;k<line.length;k++){
      const [s,h]=line[k-1],[t,g]=line[k],a=p(s),b=p(t);
      pen.use('metal',ROOF).beam([a[0],h+2.77,a[1]],[b[0],g+2.77,b[1]],2.5,.12);
      w.addStrip([a,b],2.5,[h+2.77,g+2.77],.12)
    }
    pen.use('metal',0x8d9294);
    for(const [t,h] of line)for(const o of [-.94,.94]){const [x,z]=p(t,o);pen.pole(x,h,z,2.65,.045,.045,6)}
  };
  for(const {head,foot,turn} of q.stairs){
    const low=y(...foot)+.035;
    if(!turn){run(foot,head,low,top,true);continue}
    const mid=low+(top-low)*(turn.share??.5),{slab,pier}=turn,ground=y(...pier),bar=(a:Pt,b:Pt)=>{
      w.addWall(a,b,mid-.2,mid+1.12,false);
      pen.use('metal',STEEL);
      for(const h of [1.12,.6,.15])pen.bar([a[0],mid+h,a[1]],[b[0],mid+h,b[1]],.026,.026,4)
    };
    run(turn.from,head,mid,top,false);
    run(foot,turn.to,low,mid,false);
    // Landing: closed on the three outer sides and between the two flights.
    const [a,b,c,d]=slab,beam=(h:number,t:number,kind:'concrete'|'metal',colour:number)=>{
      const m=(p:Pt,r:Pt):Pt=>[(p[0]+r[0])/2,(p[1]+r[1])/2],[p,r]=[m(a,d),m(b,c)];
      pen.use(kind,colour).beam([p[0],h,p[1]],[r[0],h,r[1]],Math.hypot(a[0]-d[0],a[1]-d[1]),t)
    };
    beam(mid,.34,'concrete',0xb8b3a7);
    beam(mid+2.77,.12,'metal',ROOF);
    w.addSurface(slab,mid,undefined,.34);
    w.addSurface(slab,mid+2.77,undefined,.12);
    if(turn.bars)for(const [p,r] of turn.bars)bar(p,r);
    else{
    bar(b,c);bar(c,d);bar(d,a);
    const l=Math.hypot(b[0]-a[0],b[1]-a[1]),u=(b[0]-a[0])/l,v=(b[1]-a[1])/l;
    bar([a[0]+u*2,a[1]+v*2],[b[0]-u*2,b[1]-v*2])
    }
    pen.use('concrete',0xaaa599).pole(pier[0],ground,pier[1],mid-.34-ground,.22,.22,8);
    w.addPost(pier[0],pier[1],.22,ground-1,mid-.34)
  }
}
