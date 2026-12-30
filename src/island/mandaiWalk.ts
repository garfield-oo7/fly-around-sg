import type {Pt,Road} from '../core/types';
/* Mandai Boardwalk between Boat Dock 2 and Tree Frog's Hangout. The official map (mandai.com, read 30 December 2026) draws boards
   the whole way. The mapped path w1352858891 has no bridge tag, so its boards were never laid and three pieces ran into the reservoir.
   Heights follow the bank and the finished boards east of the dock, 27.4 to 27.6 m over open water and 28 m at the bay corner. No survey of them is published. */
type Rise=[x:number,z:number,y:number];
interface Gap{i:number;j:number;/** The first and last mapped corner that the boards replace, as island metres. */from:Pt;to:Pt;/** Island metres and height, bank to bank. */deck:Rise[];/** Where the path on land turns off the mapped line to reach the boards. */bank?:Pt[]}
const PATH='w1352858891';
/** In walking order from the dock. */
const GAPS:Gap[]=[
  // North of the dock the bank steps back from the path for 37 m.
  {i:-13,j:-26,from:[-6612.53,-12954.04],to:[-6612.53,-12954.04],
    deck:[[-6615.52,-12966.5,27.4],[-6612.53,-12954.04,27.5],[-6601.6,-12919.75,27.5]]},
  // The corner of a small bay.
  {i:-14,j:-26,from:[-6726.8,-12906.57],to:[-6726.8,-12906.57],
    deck:[[-6725.33,-12905.22,27.6],[-6726.8,-12906.57,27.7],[-6738.5,-12911.53,28]]},
  /* The bay in front of the Giant Panda Forest. The mapped line runs through the foot of the River Wonders bridge, w262885943,
     which has no room under it here. The path keeps to the bank round the bridge's rail, up to 1.5 m off its line. */
  {i:-14,j:-26,from:[-7050.47,-13085.69],to:[-7109.18,-13099.53],bank:[[-7028.4,-13083.7],[-7032.4,-13085.2]],
    deck:[[-7034.7,-13085.3,27.2],[-7040,-13084.51,27.5],[-7050.47,-13085.69,27.5],[-7073.62,-13090.78,27.5],[-7109.18,-13099.53,27.5],[-7130,-13107.93,27.6]]}
];
/* Treetop Trail in Singapore Zoo, w380599812, over the pond of the false gavials. The map ends its deck at the water's edge, where the bank
   is cut down to the pond, so both ends hung 3 m and 2 m above their paths. The boards go on along those paths to the top of the bank.
   Judged: where the bank ends, from the ground as drawn. The trail is inside the ticketed zoo. */
const TREETOP='w380599812';
const BANKS:{path:string;node:Pt;/** Top of the bank on the path, with its height. */top:Rise}[]=[
  {path:'w380599869',node:[-7153.5,-13264.3],top:[-7153.95,-13251.5,32.05]},
  {path:'w380599876',node:[-7174.3,-13282.5],top:[-7179.5,-13276.7,30.85]}
];
function treetop(i:number,j:number,roads:Road[]){
  const deck=roads.find(r=>r.id===TREETOP&&r.bridge),close=(p:Pt,q:Pt)=>Math.hypot(p[0]-q[0],p[1]-q[1])<.15;
  for(const {path,node,top} of BANKS){
    const local=([x,z]:Pt|Rise):Pt=>[x-i*512,z-j*512],n=local(node),p=local(top);
    const way=roads.find(r=>r.id===path&&!r.bridge),k=way?[0,way.pts.length-1].find(k=>close(way.pts[k],n)):undefined;
    if(!way||k===undefined)continue;
    // Both tiles end the path at the top of the bank. Either may lack the deck.
    way.pts=way.pts.map((q,m):Pt=>m===k?p:q);
    if(!deck?.y)continue;
    if(close(deck.pts[0],n)){deck.pts=[p,...deck.pts];deck.y=[top[2],...deck.y]}
    else if(close(deck.pts[deck.pts.length-1],n)){deck.pts=[...deck.pts,p];deck.y=[...deck.y,top[2]]}
  }
}
/** Lays the missing boards, and ends the path on land where they begin. */
export function mandaiWalk(i:number,j:number,roads:Road[]){
  if((i===-14||i===-15)&&j===-26)treetop(i,j,roads);
  for(const g of GAPS){
    if(g.i!==i||g.j!==j)continue;
    const local=([x,z]:Pt|Rise):Pt=>[x-i*512,z-j*512],at=(r:Road,p:Pt)=>{const[x,z]=local(p);return r.pts.findIndex(q=>Math.hypot(q[0]-x,q[1]-z)<.1)};
    // A resurveyed path keeps its own shape until these pieces are cut again.
    const path=roads.find(r=>r.id.startsWith(PATH)&&!r.bridge&&at(r,g.from)>0&&at(r,g.to)<r.pts.length-1&&at(r,g.to)>0);
    if(!path)continue;
    const a=at(path,g.from),b=at(path,g.to),deck=g.deck.map(local),n=roads.filter(r=>r.id.startsWith(PATH)).length;
    roads.push({...path,id:`${PATH}-deck${n}`,bridge:true,walk:1,pts:deck,y:g.deck.map(p=>p[2])},
      {...path,id:`${PATH}-on${n}`,pts:[deck[deck.length-1],...path.pts.slice(b+1)]});
    path.pts=[...path.pts.slice(0,a),...(g.bank??[]).map(local),deck[0]]
  }
}
