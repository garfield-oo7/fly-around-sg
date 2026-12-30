import {prism,type Batcher} from '../core/batch';
import {along,area,dist} from '../core/geo';
import type {GlowList} from '../core/glow';
import type {Pt,RegionData,Road} from '../core/types';
import type {World} from '../core/world';
import {Pen,type V} from './pen';

/* Woodlands Jetty, the 400 m walk over the strait at Woodlands Waterfront Park, tiles -17_-37 and -18_-37. The outline is OpenStreetMap way
   508463755, and NParks' tracks data (OBJECTID 394, on foot) follows it to the far end. Rails, bollards and masts are from visitors'
   photographs (littledayout.com). The height is judged: level with the bank at the root. */
const JETTY='w508463755',WALK='w580288250';
/** The walk leaves the bank here, in island metres. */
const ROOT:Pt=[-8623.5,-18556.5];
/** From the root out to sea. */
const OUT:Pt=[-.5629,-.8265];
const DECK=2.6,THICK=.55,RAIL=1.1;
/** The deck reaches this far back into the bank, past the strip of shore where nobody can stand. */
const BACK=3.2;

const here=(i:number,j:number)=>j===-37&&(i===-17||i===-18);
const root=(i:number,j:number):Pt=>[ROOT[0]-i*512,ROOT[1]-j*512];

/** Call before the ground is painted. The walk leaves no paint past the root, so the sea stays open below the deck. */
export function jettyWalk(i:number,j:number,roads:Road[]){
  const n=here(i,j)?roads.findIndex(r=>r.id===WALK):-1;
  if(n<0)return;
  const [x,z]=root(i,j),pts=roads[n].pts.filter(p=>(p[0]-x)*OUT[0]+(p[1]-z)*OUT[1]<1);
  if(pts.length>1)roads[n].pts=pts;
  else roads.splice(n,1)
}

/** This tile's pieces of the deck, and the edges that carry a rail. The bend lies beyond the seam between the two tiles, so the
    eastern tile holds the walk out and the outer arm as two pieces with open water between them. */
function parts(i:number,j:number,d:RegionData){
  const mapped=here(i,j)?d.areas.find(a=>a.id===JETTY&&a.kind==='pier'):undefined;
  if(!mapped)return;
  const [x,z]=root(i,j),seam=i===-17?0:512,inside=(p:Pt)=>i===-17?p[0]>=0:p[0]<=512;
  const outline=mapped.poly.map((p):Pt=>dist(p,[x,z])<4.5?[p[0]-OUT[0]*BACK,p[1]-OUT[1]*BACK]:p),n=outline.length;
  // Runs of the outline on this side of the seam, each from where it comes in to where it goes out.
  const runs:Pt[][]=[],first=outline.findIndex((p,k)=>inside(p)&&!inside(outline[(k+n-1)%n]));
  if(first<0)return;
  const cross=(a:Pt,b:Pt):Pt=>{
    const t=(seam-a[0])/(b[0]-a[0]);
    // Each tile rounds its corners to decimetres on its own.
    return [seam,Math.round((a[1]+t*(b[1]-a[1]))*4)/4]
  };
  for(let k=first;k<first+n;k++){
    const before=outline[(k+n-1)%n],p=outline[k%n],after=outline[(k+1)%n];
    if(!inside(p))continue;
    if(!inside(before))runs.push([cross(before,p)]);
    runs[runs.length-1].push(p);
    if(!inside(after))runs[runs.length-1].push(cross(p,after))
  }
  // Along the seam, deck lies between the first and second crossing, then between the third and fourth.
  const zs=runs.flatMap(r=>[r[0][1],r[r.length-1][1]]).sort((a,b)=>a-b),pieces:Pt[][]=[],left=new Set(runs);
  for(const run of runs){
    if(!left.delete(run))continue;
    const piece=[...run];
    for(;;){
      const across=zs[zs.indexOf(piece[piece.length-1][1])^1],next=[...left].find(r=>r[0][1]===across);
      if(!next)break;
      left.delete(next);piece.push(...next)
    }
    pieces.push(piece)
  }
  const landed=(p:Pt)=>(p[0]-x)*OUT[0]+(p[1]-z)*OUT[1]<-1;
  const edges=pieces.flatMap(q=>q.map((a,k):[Pt,Pt]=>[a,q[(k+1)%q.length]]))
    .filter(([a,b])=>dist(a,b)>.05&&!(a[0]===seam&&b[0]===seam)&&!(landed(a)&&landed(b)));
  return {pieces,edges,landed}
}

/** Sets a point `off` metres in from an edge of the deck. */
const inward=([a,b]:[Pt,Pt],turn:number,t:number,off:number):Pt=>{
  const l=dist(a,b),ux=(b[0]-a[0])/l,uz=(b[1]-a[1])/l;
  return [a[0]+ux*t-uz*off*turn,a[1]+uz*t+ux*off*turn]
};

export function woodlandsJetty(i:number,j:number,d:RegionData,b:Batcher,w:Pick<World,'addSurface'|'addWall'|'addPost'>,lights?:GlowList){
  const q=parts(i,j,d);
  if(!q)return;
  const {pieces,edges,landed}=q,turn=Math.sign(area(pieces[0])),pen=new Pen();
  for(const p of pieces){
    b.add(prism(p,DECK-THICK,DECK),'concrete',0xa7a49c);
    w.addSurface(p,DECK,undefined,THICK)
  }
  let lamp=12;
  for(const e of edges){
    const [a,c]=e,l=dist(a,c),h=Math.atan2(c[0]-a[0],a[1]-c[1]),n=Math.max(1,Math.round(l/2));
    const at=(t:number,y:number):V=>{const [x,z]=inward(e,turn,t,.12);return [x,y,z]};
    w.addWall([at(0,0)[0],at(0,0)[2]],[at(l,0)[0],at(l,0)[2]],DECK-.1,DECK+RAIL,false);
    pen.use('timber',0x4b403a).beam(at(0,DECK+RAIL),at(l,DECK+RAIL),.14,.09);
    pen.use('steel',0xb9bebe).beam(at(0,DECK+.14),at(l,DECK+.14),.05,.05);
    for(let k=0;k<n;k++){
      const [x,,z]=at((k+.5)*l/n,0);
      pen.use('concrete',0x8f8c85).box(x,DECK,z,.24,.12,.24,h);
      pen.use('steel',0x40393a).box(x,DECK+.12,z,.12,RAIL-.2,.09,h)
    }
    if(l<8)continue;
    pen.use('concrete',0x8f897d);
    for(const p of along(e,8,4)){
      const [x,z]=inward(e,turn,p.d,.8);
      if(!landed([x,z]))pen.box(x,-1,z,.45,DECK-THICK+1,.45,h)
    }
    // Masts with a crossarm stand on the right on the way out: the side away from the restaurant.
    if(l<60||(c[1]-a[1])*turn<0)continue;
    for(;lamp<l;lamp+=32){
      const [x,z]=inward(e,turn,lamp,.4),arm=(s:number,y:number):V=>[x+Math.cos(h)*s,y,z+Math.sin(h)*s];
      pen.use('steel',0xa9afb0).pole(x,DECK,z,7.6,.1,.05);
      pen.bar(arm(-1.7,DECK+5.7),arm(1.7,DECK+5.9),.045);
      pen.use('emissive',0xffe6bb,false);
      for(const s of [-1.6,1.6])pen.beam(arm(s-.3,DECK+5.72),arm(s+.3,DECK+5.72),.16,.06);
      w.addPost(x,z,.12,DECK-1,DECK+7);
      lights?.add(x,z,10,0xffdeae,.8)
    }
    lamp-=l
  }
  // The naval jetty's iron bollards are left on its stubs.
  for(const ring of pieces)for(let k=0;k<ring.length;k++){
    const [a,p,c,e]=[0,1,2,3].map(n=>ring[(k+n)%ring.length]);
    if(dist(p,c)<4||dist(p,c)>6||dist(a,p)>4.2||dist(c,e)>4.2)continue;
    const mid:Pt=[(a[0]+p[0]+c[0]+e[0])/4,(a[1]+p[1]+c[1]+e[1])/4];
    pen.use('steel',0x232325).pole(mid[0],DECK,mid[1],.42,.17,.2,10);
    pen.pole(mid[0],DECK+.42,mid[1],.14,.27,.22,10);
    w.addPost(mid[0],mid[1],.27,DECK-1,DECK+.56)
  }
  pen.flush(b)
}

/** The upright bars of the rail. They only matter from close by. */
export function jettyBars(i:number,j:number,d:RegionData,b:Batcher){
  const q=parts(i,j,d);
  if(!q)return;
  const turn=Math.sign(area(q.pieces[0])),pen=new Pen().use('steel',0xc3c8c8,false);
  for(const e of q.edges){
    const l=dist(...e),n=Math.max(1,Math.round(l/.17));
    for(let k=1;k<n;k++){
      const [x,z]=inward(e,turn,k*l/n,.12);
      pen.bar([x,DECK+.12,z],[x,DECK+RAIL-.07,z],.011,.011,3)
    }
  }
  pen.flush(b)
}
