import {inPoly,offsetLine} from '../core/geo';
import type {Pt,Road} from '../core/types';
import type {RawTile} from './format';
import {opened} from './entries';

/* The Kranji Expressway crosses Pang Sua canal, the Rail Corridor and Woodlands Road on one viaduct. The height survey
   read the canal bed as the ground, so the decks sagged to 5.5 m, below both paths and most of the land between them.
   Hold the 18.1 m they have over Woodlands Road as far as the western ramp. World x, so that both tiles and all the
   ways of a carriageway share one profile. */
const TOP=18.1,WEST=-11560,EAST=-11241;
const slip='w134767273';
const spans=new Set([slip,'w133983826','w133983832','w133983834','w136807062','w176204444','w343077394','w631884765','w631930748']);
const none=new Map();

export function kranjiSpan(t:RawTile,roads:Road[]){
  if(t.j!==-23||t.i!==-23&&t.i!==-22)return;
  const X=t.i*512,bands:Pt[][]=[];
  for(const r of roads){
    if(!r.bridge||!r.y||!spans.has(r.id))continue;
    r.y=r.y.map((y,k)=>{
      const x=r.pts[k][0]+X;
      // The slip road is a metre lower beyond Woodlands Road.
      const ramp=.0325*Math.max(0,WEST-x)+(r.id===slip?.045*Math.max(0,x-EAST):0);
      return Math.max(y,TOP-ramp)
    });
    // The surveyed edges lie up to 5 m outside the mapped lanes.
    const side=r.width/2+5;
    bands.push([...offsetLine(r.pts,side),...offsetLine(r.pts,-side).reverse()])
  }
  // The next tile has its lanes and lamps on the deck already, and the kerbs of Woodlands Road below it.
  if(t.i!==-23||!bands.length)return;
  const on=(x:number,z:number)=>bands.some(p=>inPoly(x/10,z/10,p));
  // The decks have their own parapets. These copies would stand on the ground across both paths.
  for(const k of ['kerb','rail','guard','wall'] as const)t[k]=opened(t[k],none,bands);
  // West of the Rail Corridor the survey has the lanes, arrows and lamps of the viaduct on the ground.
  t.lane=t.lane?.flatMap(q=>{
    const [style,...p]=q as [unknown,...number[]],left=opened([p],none,bands)!;
    if(left[0]===p)return [q];
    // Paint for a deck stops at the edge of its slab.
    (t.lane2??=[]).push(q);
    return left.map(l=>[style,...l] as number[])
  });
  const lift=(from:number[]|undefined,to:number[],step:number)=>from?.filter((_,n,a)=>{
    const k=n-n%step,up=on(a[k],a[k+1]);
    if(up)to.push(a[n]);
    return !up
  });
  t.lamp=lift(t.lamp,t.lamp2??=[],2);
  t.arrow=lift(t.arrow,t.arrow2??=[],4)
}
