import type {Batcher} from '../core/batch';
import {lerp,offsetLine} from '../core/geo';
import type {Pt} from '../core/types';
import type {World} from '../core/world';
import {deckFaces,type Cut} from './cutDeck';
import {Pen,type V} from './pen';
import {gridHeight} from './terrain';

/* Springleaf Park Connector (w463972036) passes below the south end of Chong Pang Bridge, Lentor Avenue over Sungei Seletar, and climbs to
   the pavement on the far side. OneMap draws the underpass and NParks' line of 27 August 2025 allows walking on it. The 30 m height survey
   has the bank within a metre of the four decks, so their rails closed the path. It is cut in between two walls here. The decks, the
   pavements, the lamps and the rest of the bank stay where they were: a lid at the old height closes the ground around the cut.
   Judged: the depth, which leaves 2.2 m below the lowest deck, the walls, and where the ramps begin. World metres, except where it says tile. */
const I=-7,J=-26,X=I*512,Z=J*512,LOW=1.7;
/** Along the mapped line. Down 1 in 14, level below the decks, and up 1 in 12 to the pavement. */
const PATH:[number,number,number][]=[[-3234,-13001.61,4.57],[-3209.91,-13007.71,2.76],[-3205.1,-13009.25,2.39],[-3196,-13012.16,LOW],
  [-3162.5,-13022.86,LOW],[-3158.06,-13024.28,2.1],[-3152.9,-12975.1,6.34]];
/** Half the clear width. The path is 2.5 m wide. */
const HALF=1.6;
/** West and east edges of what passes overhead: a pavement and a road, then the other two. Their own rails keep people off the cut there.
    From the median of Lentor Avenue one can walk in between the two pairs. */
const DECKS=[[-3194.9,-3180.3],[-3176.3,-3163.6]];
/** The bank on either side as far as the 4 m grid can feel the cut, and past both ends. On the north it stops at the river's edge. */
const REACH=10,INNER:Pt[]=[[-3168,-12966],[-3168,-13004],[-3232,-12984]],OUTER:Pt[]=[[-3138,-12966],[-3138,-13032.7],[-3198.8,-13013.6],[-3240,-13003.2]];
/** Deeper than the cut, so that the hollow below the lid is never a place to stand. */
const EARTH=5;

const line=PATH.map(([x,z]):Pt=>[x-X,z-Z]),ys=PATH.map(p=>p[2]);
interface Bay{l:[Pt,Pt];r:[Pt,Pt];y:[number,number]}
/** The cut in pieces of a metre. Both edges are divided alike, so the inside of the sharp bend does not fold over. */
function bays(half:number){
  const L=offsetLine(line,-half),R=offsetLine(line,half),out:Bay[]=[];
  for(let k=1;k<line.length;k++){
    const n=Math.ceil(Math.hypot(line[k][0]-line[k-1][0],line[k][1]-line[k-1][1]));
    const at=(e:Pt[],t:number):Pt=>[lerp(e[k-1][0],e[k][0],t),lerp(e[k-1][1],e[k][1],t)],y=(t:number)=>lerp(ys[k-1],ys[k],t);
    for(let q=0;q<n;q++)out.push({l:[at(L,q/n),at(L,(q+1)/n)],r:[at(R,q/n),at(R,(q+1)/n)],y:[y(q/n),y((q+1)/n)]})
  }
  return out
}
/** Every corner of the 4 m grid that must sink, with the lowest floor in the squares around it. */
const sunk=()=>{
  const m=new Map<number,number>();
  for(const {l,r,y} of bays(HALF+.25))for(let a=0;a<=2;a++)for(let b=0;b<=8;b++){
    const p=(k:0|1)=>lerp(lerp(l[0][k],l[1][k],a/2),lerp(r[0][k],r[1][k],a/2),b/8),h=lerp(y[0],y[1],a/2);
    const o=Math.floor(p(1)/4)*129+Math.floor(p(0)/4);
    for(const q of [o,o+1,o+129,o+130])m.set(q,Math.min(m.get(q)??1e9,h))
  }
  return m
};
/** Is the ground of this square lower than it looks? */
const hollow=(m:ReadonlyMap<number,number>,u:number,v:number)=>{
  const o=Math.floor(v/4)*129+Math.floor(u/4);return m.has(o)||m.has(o+1)||m.has(o+129)||m.has(o+130)
};
const mine=(i:number,j:number)=>i===I&&j===J;

/** Digs the drawn and walked ground `H` out along the path, and builds the floor, the walls and their rails. */
export function lentorUnderpass(i:number,j:number,H:Float32Array,b:Batcher,w:World):Cut|undefined{
  if(!mine(i,j))return;
  const was=H.slice(),low=sunk(),y=(u:number,v:number)=>gridHeight(was,u,v);
  const dug=new Map([...low].filter(([o,h])=>h-.06<was[o]-.001));
  for(const [o,h] of dug)H[o]=h-.06;

  // The lid: the bank on both sides, and past the two ends.
  const L=offsetLine(line,-HALF),R=offsetLine(line,HALF),n=line.length-1,tile=([x,z]:Pt):Pt=>[x-X,z-Z];
  const past=(e:Pt[],k:number,to:number):Pt=>{const [a,c]=[line[k],line[to]],s=REACH/Math.hypot(a[0]-c[0],a[1]-c[1]);return [e[k][0]+(a[0]-c[0])*s,e[k][1]+(a[1]-c[1])*s]};
  const [l0,l1,r0,r1]=[past(L,0,1),past(L,n,n-1),past(R,0,1),past(R,n,n-1)];
  const {cover}=deckFaces([[...R,r1,...INNER.map(tile),r0],[...L,l1,...OUTER.map(tile),l0],[R[0],L[0],l0,r0],[L[n],R[n],r1,l1]],
    (u,v)=>hollow(dug,u,v),y,EARTH);

  const pen=new Pen(),v=([a,c]:Pt,h:number):V=>[a,h,c];
  // The walked floor laps under the lid at the sides and, by the 30 cm a plain strip runs on, over it at both ends. An exact joint has cracks.
  w.addStrip(line,2*HALF+.04,ys.map(h=>h+.02),undefined,'split');
  for(const [k,to] of [[0,1],[n,n-1]]){
    const t=.4/Math.hypot(line[to][0]-line[k][0],line[to][1]-line[k][1]),h=(u:number)=>lerp(ys[k],ys[to],u)+.02;
    w.addStrip([line[k],[lerp(line[k][0],line[to][0],t),lerp(line[k][1],line[to][1],t)]],2*HALF,[h(0),h(t)])
  }
  bays(HALF+.1).forEach(({l,r,y:h},k)=>pen.use('concrete',k%4?0xa39f94:0x9a968b,false).flat(v(l[0],h[0]+.02),v(r[0],h[0]+.02),v(r[1],h[1]+.02),v(l[1],h[1]+.02)));
  const face=bays(HALF),back=bays(HALF+.12);
  for(const side of ['l','r'] as const)face.forEach((q,k)=>{
    const [a,c]=q[side],[e,f]=back[k][side],top=[y(...a),y(...c)],deep=Math.max(top[0]-q.y[0],top[1]-q.y[1]);
    if(deep<.12)return;
    pen.use('concrete',0x9d998f).beam(v(e,top[0]+.1),v(f,top[1]+.1),.24,deep+.4);
    w.addWall(a,c,Math.min(...q.y)-.5,Math.max(...top)+.1,true);
    const x=(a[0]+c[0])/2+X;
    if(deep<.5||DECKS.some(([p,q])=>x>p&&x<q))return;
    // A steel rail on the coping.
    w.addWall(a,c,Math.min(...top)-.1,Math.max(...top)+1.2,false);
    pen.use('metal',0x8f9495,false);
    for(const h of [1.2,.85,.5])pen.bar(v(e,top[0]+h),v(f,top[1]+h),h>1?.03:.016);
    if(k%2===0)pen.pole(e[0],top[0],e[1],1.2,.026)
  });
  // The outside of the bend, where two square ends meet.
  const bend=line.length-2;
  for(const e of [offsetLine(line,-HALF-.12)[bend],offsetLine(line,HALF+.12)[bend]])
    pen.use('concrete',0x9d998f).box(e[0],ys[bend]-.4,e[1],.24,y(...e)+.1-ys[bend]+.4,.24,.6);
  pen.flush(b);
  return {cover,clear:(u,v)=>!hollow(dug,u,v)}
}

/** No grass at the bottom of the hollow. `code` has a square metre of the tile to each number, 5 is paved. */
export function lentorSoil(i:number,j:number,{code,lawn}:{code:Uint8Array;lawn:Uint8Array}){
  if(!mine(i,j))return;
  const low=sunk();
  for(let v=270;v<350;v++)for(let u=330;u<450;u++)if(hollow(low,u,v)){code[v*512+u]=5;lawn[v*512+u]=0}
}
