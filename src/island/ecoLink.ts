import * as T from 'three';
import type {Batcher} from '../core/batch';
import {clamp,lerp} from '../core/geo';
import type {Pt} from '../core/types';
import type {World} from '../core/world';
import type {Pen,V} from './pen';

/* Eco-Link@BKE, the forest that crosses the Bukit Timah Expressway, tile -16_-16. It is for animals and closed to people. Tile metres.
   From LTA's outline: the hourglass, 50 m wide at the waist. From NParks' Handbook on Habitat Restoration, chapter 8: the section with its
   beams, columns and soil, trees in the middle, a hedge of shrubs along both edges, white parapets that run on as wing walls, and a knoll at
   either end. The height survey has no knolls, so the deck ended in the air 5 to 8 m above the ground.
   Judged: every height, the grade of the banks, where each tree stands, and the fences that close both ends. */
const I=-16,J=-16;
/** From the middle of the crossing: `a` along the expressway to the south-east, `c` across it to the Central Catchment. */
const O:Pt=[127.6,269.6],ALONG:Pt=[.6967,.7174],ACROSS:Pt=[.7174,-.6967];
const place=(a:number,c:number):Pt=>[O[0]+a*ALONG[0]+c*ACROSS[0],O[1]+a*ALONG[1]+c*ACROSS[1]];
const locate=(x:number,z:number):Pt=>[(x-O[0])*ALONG[0]+(z-O[1])*ALONG[1],(x-O[0])*ACROSS[0]+(z-O[1])*ACROSS[1]];
type Knots=[number,number][];
/** The two parapets, as `c` and `a`. */
const NORTH:Knots=[[-37.2,-42.5],[-34.2,-39.1],[-32.8,-35.7],[-30,-32.4],[-26.2,-30.2],[-13.2,-27.5],[-2.2,-26.6],[4,-26.8],[16,-28.2],[25.9,-30.6],[29.4,-32.6],[31.7,-35],[33.8,-38.8],[35,-43],[37.2,-47]];
const SOUTH:Knots=[[-37.2,46],[-34.9,42],[-33.7,36.7],[-32.4,32.9],[-29.9,29.8],[-26.8,27.3],[-14,24.3],[-6.9,23.4],[3.2,23.2],[8.3,23.6],[15.6,24.5],[26.3,26.7],[29.8,28.7],[32.1,31],[33.7,33.4],[34.4,36.1],[35.4,41],[37.2,43]];
const at=(k:Knots,c:number)=>{let n=1;while(n<k.length-1&&c>k[n][0])n++;const [p,q]=[k[n-1],k[n]];return lerp(p[1],q[1],clamp((c-p[0])/(q[0]-p[0]),0,1))};
const END=37.2,/** The abutments, behind the crash barriers. */ FACE:Pt=[-26,25.5],/** In the median, between its barriers. */ PIER=-3.5;
/** The soil, 2 m deep on a deck of beams. The beams clear the road by 7 m, LTA's figure for this crossing. */
const top=(c:number)=>54.6-1.2*(c/END)**2,SLAB=1.9,DEEP=2.6,LIP=1.1;
/** Metres in from the nearer parapet, less than nought outside. */
const inset=(a:number,c:number)=>Math.abs(c)>END?-1:Math.min(a-at(NORTH,c),at(SOUTH,c)-a);
const here=(i:number,j:number)=>i===I&&j===J;

type Heights=(u:number,v:number,y:number)=>number;
/** The knolls: soil up to both ends of the deck, falling to the forest behind and to the road beside it. `then` is what else changes this tile. */
export function ecoLinkBed(i:number,j:number,then?:Heights):Heights|undefined{
  if(!here(i,j))return then;
  return (u,v,y)=>{
    if(then)y=then(u,v,y);
    const [a,c]=locate(u,v),far=Math.abs(c);
    if(far<15||far>80||a<-62||a>66)return y;
    const crest=top(END)-.02-.15*Math.max(0,far-END-2)-.65*Math.hypot(Math.max(0,-48-a,a-48),Math.max(0,31.5-far));
    // The road side of an abutment stays as it is. The soil behind it goes up one square of the 4 m grid from the face
    // and one square before the end of the deck, so it shows at neither.
    if(a>at(NORTH,c)&&a<at(SOUTH,c)&&far<END-1)return Math.max(y,Math.min(crest,y+20*Math.max(0,(c<0?FACE[0]-c:c-FACE[1])-5.6)));
    // The foot of the bank keeps off the crash barriers.
    return Math.max(y,Math.min(crest,y+1.1*Math.max(0,c<0?-c-22:c-18)))
  }
}
/** What grows between the parapets stands on the deck, not on the road below. `y` is the ground there. */
export function ecoLinkFloor(u:number,v:number,y:number){
  if(u<65||u>191||v<200||v>339)return y;
  const [a,c]=locate(u,v);
  return inset(a,c)>0?top(c):y
}
export const ecoLinkTile=I+'_'+J;

const hash=(a:number,b:number,c:number)=>{const s=Math.sin(a*12.9898+b*78.233+c*37.7)*43758.5453;return s-Math.floor(s)};
/** The forest on the deck: the surveyed crowns, and between them the layers of NParks' planting plan, tall trees in the middle and small ones towards the
 * edges. x, z, height, crown radius, species and random, as `pickTrees` gives them. */
export function ecoLinkTrees(i:number,j:number,trees:number[]){
  if(!here(i,j))return trees;
  const out:number[]=[],on:Pt[]=[];
  for(let n=0;n<trees.length;n+=6){
    const [a,c]=locate(trees[n],trees[n+1]),d=inset(a,c);
    // No trunk through a parapet, and none on the verge that would reach up past one.
    if(Math.abs(c)<END&&d>-2.5&&d<2)continue;
    if(d>0)on.push([a,c]);
    out.push(...trees.slice(n,n+6))
  }
  for(let p=0;p<14;p++)for(let q=0;q<18;q++){
    const f=hash(p,q,1),g=hash(q,p,2),a=-34+p*5+(f-.5)*3.4,c=-34+q*4+(g-.5)*2.8,d=inset(a,c);
    if(d<3||on.some(o=>Math.hypot(o[0]-a,o[1]-c)<3.4))continue;
    const tall=d>8,e=hash(p,q,3);
    on.push([a,c]);
    out.push(...place(a,c),tall?8+5*e:4+2.5*e,tall?3.3+1.5*f:1.9+.8*f,[3,1,4,3,1,0][g*6|0],e)
  }
  return out
}

/** The structure, the soil on it, and both fences. Drawn with the tile, so that the forest never stands on nothing. */
export function ecoLink(i:number,j:number,pen:Pen,b:Batcher,w:World,foot:(x:number,z:number)=>number){
  if(!here(i,j))return;
  const WHITE=0xd4d3cb,CONCRETE=0xaeaa9f,v=(a:number,c:number,y:number):V=>{const [x,z]=place(a,c);return[x,y,z]};
  const cuts=[...new Set([...NORTH.map(k=>k[0]),...SOUTH.map(k=>k[0]),...FACE])].sort((a,b)=>a-b),S=[-END];
  for(let k=1;k<cuts.length;k++){const n=Math.ceil((cuts[k]-cuts[k-1])/2.2);for(let q=1;q<=n;q++)S.push(lerp(cuts[k-1],cuts[k],q/n))}
  const pos:number[]=[],col:number[]=[],COLS=12,tint=new T.Color(),leaf=new T.Color(0x45522b);
  const soil=(k:number,r:number):V=>{const c=S[k],edge=!r||r===COLS||!k||k===S.length-1;return v(lerp(at(NORTH,c)+.3,at(SOUTH,c)-.3,r/COLS),c,top(c)-(edge?.02:.1-.18*hash(k,r,5)))};
  const shade=(k:number,r:number)=>{tint.set(0x4b3625).lerp(leaf,.15+.7*hash(k>>1,r>>1,7)).multiplyScalar(.8+.4*hash(k,r,8));return[tint.r,tint.g,tint.b]};
  for(let k=1;k<S.length;k++){
    const [c,e]=[S[k-1],S[k]],[n0,n1,s0,s1]=[at(NORTH,c),at(NORTH,e),at(SOUTH,c),at(SOUTH,e)],mid=(c+e)/2;
    w.addSurface([place(n0,c),place(s0,c),place(s1,e),place(n1,e)],top(mid),undefined,DEEP);
    for(let r=1;r<=COLS;r++)for(const [p,q] of [[k-1,r-1],[k-1,r],[k,r],[k-1,r-1],[k,r],[k,r-1]]){pos.push(...soil(p,q));col.push(...shade(p,q))}
    if(mid>FACE[0]&&mid<FACE[1]){pen.use('concrete',CONCRETE);pen.quad(v(n0,c,top(c)-SLAB),v(n1,e,top(e)-SLAB),v(s1,e,top(e)-SLAB),v(s0,c,top(c)-SLAB))}
    pen.use('concrete',WHITE);
    for(const [p,q] of [[n0+.2,n1+.2],[s0-.2,s1-.2]]){
      const [A,B]=[v(p,c,top(c)+LIP),v(q,e,top(e)+LIP)];
      // Past the abutments the parapet goes down into the bank and holds the soil.
      const low=mid>FACE[0]&&mid<FACE[1]?DEEP:Math.max(DEEP,top(c)-foot(A[0],A[2])+.8,top(e)-foot(B[0],B[2])+.8);
      pen.beam(A,B,.4,low+LIP);
      w.addWall([A[0],A[2]],[B[0],B[2]],Math.min(A[1],B[1])-low-LIP,Math.max(A[1],B[1]),true)
    }
  }
  const g=new T.BufferGeometry();
  g.setAttribute('position',new T.Float32BufferAttribute(pos,3));g.setAttribute('color',new T.Float32BufferAttribute(col,3));g.computeVertexNormals();
  b.add(g,'turf',0xffffff,{},{cast:false});
  // Beams from the abutments to the pier.
  pen.use('concrete',CONCRETE);
  const spans=[FACE[0],-19,-11,PIER,6,16,FACE[1]];
  for(let a=-25;a<=22;a+=2.6)for(let n=1;n<spans.length;n++){const [c,e]=[spans[n-1],spans[n]];pen.beam(v(a,c,top(c)-SLAB+.02),v(a,e,top(e)-SLAB+.02),.7,DEEP-SLAB+.02)}
  // The abutments: one face towards the road each.
  for(const c of FACE){
    const [n,s]=[at(NORTH,c)+.2,at(SOUTH,c)-.2],up=top(c)-SLAB+.02;
    for(let k=0;k<8;k++){
      const [p,q]=[lerp(n,s,k/8),lerp(n,s,(k+1)/8)],[P,Q]=[place(p,c),place(q,c)],low=Math.min(foot(...P),foot(...Q))-.8;
      const [A,B]=c<0?[q,p]:[p,q];
      pen.quad(v(A,c,low),v(B,c,low),v(B,c,up),v(A,c,up));
      w.addWall(P,Q,low,up,true)
    }
  }
  // Columns in the median below a crosshead.
  const head=top(PIER)-DEEP+.02;
  pen.beam(v(-25.6,PIER,head),v(22.4,PIER,head),1.5,1);
  for(let a=-23;a<=20;a+=6.1){const [x,z]=place(a,PIER),y=foot(x,z)-.4;pen.pole(x,y,z,head-.95-y,.5,.5,12);w.addPost(x,z,.5,y,head)}
  // Both ends are fenced from parapet to parapet. The lowest wire is half a metre up, for the animals.
  for(const c of [-END,END]){
    const [n,s]=[at(NORTH,c),at(SOUTH,c)],Y=top(c),m=Math.round((s-n)/2.8);
    pen.use('metal',0x59615a);
    for(let k=0;k<=m;k++)pen.pole(...v(lerp(n,s,k/m),c,Y-.4),2.3,.035,.035,4);
    for(const h of [.5,.8,1.1,1.4,1.8])pen.bar(v(n,c,Y+h),v(s,c,Y+h),.012,.012,3);
    w.addWall(place(n,c),place(s,c),Y-1,Y+1.9,false)
  }
}

/** The lamps that LTA has beside the road here are 12 m tall and came up through the deck. Below it they hang from the beams. In tenths of a metre. */
const LAMPS=[[1493,2713],[1215,2424],[977,2707],[1242,2998]];
export function ecoLinkLamps(i:number,j:number,lamp?:number[]){
  return here(i,j)?lamp?.filter((_,n,l)=>{const k=n-n%2;return !LAMPS.some(q=>q[0]===l[k]&&q[1]===l[k+1])}):lamp
}
/** Close by: the hedge along both parapets, the lamps, and the ground of the deck for the undergrowth. `code` has a square metre of the tile to
    each number: 1 is grass. */
export function ecoLinkNear(i:number,j:number,pen:Pen,{code,lawn}:{code:Uint8Array;lawn:Uint8Array},shrubs:number[],heads:number[]){
  if(!here(i,j))return;
  for(let v=200;v<339;v++)for(let u=65;u<191;u++)if(inset(...locate(u+.5,v+.5))>.8){code[v*512+u]=1;lawn[v*512+u]=255}
  for(const [k,side] of [[NORTH,1],[SOUTH,-1]] as const)for(let c=-32,n=0;c<=32;c+=1.45,n++){
    const f=hash(n,side,11),h=hash(side,n,13),s=1.1+.5*f,[x,z]=place(at(k,c)+side*(1.35+.5*h),c),y=top(c)-.05;
    pen.use('fabric',f<.4?0x33491f:0x2a401c,false).bar([x,y,z],[x+.05,y+.8*s,z],.42*s,.12*s,5,true);
    shrubs.push(x,y,z,s,0,f)
  }
  for(const [x,z] of LAMPS.map(q=>[q[0]/10,q[1]/10])){
    const y=top(locate(x,z)[1])-DEEP-.12;
    pen.use('metal',0x8d9294).box(x,y,z,.36,.14,.8,Math.atan2(ALONG[0],-ALONG[1]));
    pen.use('emissive',0xfff4e2,false).box(x,y-.03,z,.26,.04,.66,Math.atan2(ALONG[0],-ALONG[1]),true);
    heads.push(x,y-.05,z,0)
  }
}
