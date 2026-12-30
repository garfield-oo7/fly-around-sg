import * as T from 'three';
import type {Batcher} from '../core/batch';
import {inPoly,lerp} from '../core/geo';
import type {Pt,Road} from '../core/types';
import type {World} from '../core/world';
import {deckFaces,type Cut} from './cutDeck';
import {opened} from './entries';
import type {RawTile} from './format';
import {Pen} from './pen';
import {gridHeight} from './terrain';

/* Choa Chu Kang Link and Stagmont Ring cross Pang Sua canal on one level bridge (w815130127): two carriageways with a pavement outside each.
   The north pavement takes the Rail Corridor to the Pang Sua Park Connector. The 30 m height survey has points down in the canal, so the
   four decks and both banks sank towards the water, each by a different amount. World metres.
   Between the decks the aerial photograph has planters.
   Judged: the depth of the planters, and the level, which is that of the road and the corridor where the survey is clear of the canal, 35 m to the east. */
const LEVEL=8.7,TOP=LEVEL+.05;
/** Where the decks meet the west bank. The map ends them up to 6 m short, over the park connector that passes below. */
const WEST=-11524.5;
const DECKS=new Set(['w132696197','w608218864','w710778636','w666242810']);
/** What the west end of each deck joins. */
const JOINED=new Set(['w643775305','w643775302','w940614105','w666242812']);
const NORTH=-12105.5,SOUTH=-12063;
/** The east edge of the water. */
const quay=(z:number)=>-11492.3+.157*(z+12109.1);
const FOOTPRINT:Pt[]=[[WEST,-12105],[-11491.2,-12105],[-11485.6,-12064.5],[WEST,-12064.5]];
/** The planters, from the west bank to the east: x, then the edges of the decks on either side. */
const PLANTERS:[west:[number,number,number],east:[number,number,number]][]=[
  [[-11525,-12100.12],[-11488.5,-12099.95]].map(([x,z],k)=>[x,z,k?-12097.07:-12098.14]),
  [[-11525,-12086.28],[-11487,-12085.25]].map(([x,z],k)=>[x,z,k?-12083.52:-12084.52]),
  [[-11525,-12072.72],[-11485,-12071.68]].map(([x,z],k)=>[x,z,k?-12067.9:-12068.97])
] as [[number,number,number],[number,number,number]][];
const none=new Map();

/* Pang Sua Park Connector goes below the west end of the bridge (w899189494). NParks announced the underpass on 17 April 2021, to spare its
   users the crossing. The connector is one straight line here. `aside` counts metres east of it, and everything else follows from z.
   The aerial photograph has a floor 5 m wide between two pale walls, and the path up to the pavement (w940611450) along the west one.
   That path, the road and the pavements stay on a lid at the old height. The cut is only in the ground that is drawn and walked.
   Judged: the depth, which leaves 3 m at the north end, and the even slope of 1 in 12 from the bank down to the canal path, which the
   survey has at 1.8 m. */
const middle=(z:number)=>-11528.3+.164*(z+12106.1),aside=(x:number,z:number)=>x-middle(z);
const RAMP=-12134.4,MOUTH=-12104.7,SOUTHERN=-12065.3,FOOT=-12040;
/** It is level from KNEE. The head of the ramp meets the bank without a lip. */
const KNEE=-12066.8,bed=(z:number)=>1.84+.0845*Math.max(0,KNEE-z);
/** The two walls, the back of the abutment, and the parapet that takes over from the surveyed canal railing. */
const LEFT=-2.1,RIGHT=2.9,BACK=3.9,PARAPET=3.2,SLAB=.6;
const at=(o:number,z:number):Pt=>[middle(z)+o,z];
const LID:Pt[]=[[-11552,FOOT],[-11552,-12142],at(LEFT,-12142),at(LEFT,MOUTH),at(BACK,MOUTH),at(BACK,SOUTHERN),at(LEFT,SOUTHERN),at(LEFT,FOOT)];
/** A corner of the 4 m grid that some part of the floor depends on. East of these the bank already falls to the canal. */
const sunk=(x:number,z:number)=>x<=-11524&&aside(x,z)>LEFT-4.7&&z>=-12136&&z<=FOOT-4;
/** Call before anything is built from the tile. */
export function stagmontWays(t:RawTile,roads:Road[]){
  if(t.i!==-23||t.j!==-24)return;
  const X=t.i*512,Z=t.j*512;
  for(const r of roads){
    const deck=DECKS.has(r.id)&&r.bridge&&r.y;
    if(!deck&&!JOINED.has(r.id))continue;
    // The shared point, on whichever end it is.
    for(const p of r.pts)if(p[0]+X>WEST&&p[0]+X<-11518)p[0]=WEST-X;
    if(deck)r.y=r.pts.map(()=>TOP);
    // Mapped along the surveyed railing here. The pavement is on the road side of it.
    const k=r.id==='w666242812'?r.pts.findIndex(p=>Math.abs(p[0]+X+11531.8)<.1):-1;
    if(k>=0)r.pts.splice(k,1,[-11533-X,-12068.5-Z],[-11528.5-X,-12068.4-Z])
  }
  // The decks have their own parapets and rails. The surveyed ones would follow the ground down into the canal.
  const hole=[FOOTPRINT.map(([x,z]):Pt=>[x-X,z-Z])],on=(x:number,z:number)=>inPoly(x/10,z/10,hole[0]);
  for(const k of ['kerb','rail','guard','wall'] as const)t[k]=opened(t[k],none,hole);
  const dm=(...p:Pt[])=>p.flatMap(([x,z])=>[Math.round((x-X)*10),Math.round((z-Z)*10)]);
  // The surveyed railing by the canal stands on the old ground. Beside the ramp a parapet replaces it.
  t.rail=t.rail?.flatMap(p=>{
    const k=p.length-2,a=p[k]/10+X,b=p[k+1]/10+Z;
    if(Math.hypot(p[0]/10+X+11526.6,p[1]/10+Z+12115.5)<.2)return [];
    return Math.hypot(a+11526.6,b+12115.5)<.2?[[...p.slice(0,k),...dm(at(PARAPET,RAMP))]]:[p]
  });
  // From the end of the north rail to the surveyed one above the mouth of the underpass.
  t.rail?.push(dm([-11524.4,-12103],[-11524.2,-12104.2]));
  const drawn=new Set((t.lane2??[]).map(q=>q.join()));
  t.lane=t.lane?.flatMap(q=>{
    const [style,...p]=q as [unknown,...number[]],left=opened([p],none,hole)!;
    if(left[0]===p)return [q];
    // Paint for a deck stops at the edge of its slab.
    if(!drawn.has(q.join()))(t.lane2??=[]).push(q);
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

type Heights=(u:number,v:number,y:number)=>number;
/** The ground of the tile, in its own metres, with both banks at the level of the road. `then` is what else changes this tile. */
export function stagmontBed(i:number,j:number,then?:Heights):Heights|undefined{
  if(i!==-23||j!==-24)return then;
  return (u,v,y)=>{
    if(then)y=then(u,v,y);
    const x=u+i*512,z=v+j*512;
    if(x<-11560||x>-11440||z<-12135||z>-12040)return y;
    const aside=Math.max(0,NORTH-z,z-SOUTH);
    if(x>WEST-14&&x<-11522){
      // The south pavement came down three metres in its last twenty.
      const cut=LEVEL+.12*Math.max(0,-11528-x)+Math.max(0,z+12064,NORTH-z);
      return Math.min(Math.max(y,LEVEL-aside),cut)
    }
    // Eased along the service track to the north, up to the edge of the water. Under the decks one more step of the 4 m grid.
    if(x>=quay(z)-(aside?1.6:3.6))return Math.max(y,LEVEL-aside/3-.1*Math.max(0,x+11452));
    return y
  }
}

/** Fills the gaps between the decks. Nobody can fall through, and the pavement has its green side again. `heads` takes the lamps below. */
export function stagmontPlanters(i:number,j:number,pen:Pen,b:Batcher,w:World,shrubs:number[],heads:number[]){
  if(i!==-23||j!==-24)return;
  const X=i*512,Z=j*512,KERB=TOP+.3;
  // Lamps along the west wall of the underpass.
  pen.use('plastic',0xe9e6da,false);
  for(let z=MOUTH+3.7;z<SOUTHERN;z+=8){
    const [x]=at(LEFT+.06,z),y=bed(z)+2.5;
    pen.box(x-X,y,z-Z,.09,.09,1.2,-.164,true);heads.push(x-X,y,z-Z,0)
  }
  for(const [[x0,a0,b0],[x1,a1,b1]] of PLANTERS){
    const edge=(in_:number):Pt[]=>[[x0+in_-X,a0+in_-Z],[x1-in_-X,a1+in_-Z],[x1-in_-X,b1-in_-Z],[x0+in_-X,b0-in_-Z]];
    const box=edge(.02),soil=edge(.2);
    b.prism(box,TOP-.9,KERB,'concrete',0xb3aea3);
    w.addSurface(box,KERB,undefined,1.2);
    pen.use('rock',0x4b3f31,false).flat(...soil.map(([x,z]):[number,number,number]=>[x,KERB+.02,z]) as Parameters<Pen['flat']>);
    const n=Math.round((x1-x0)/.8);
    for(let k=0;k<n;k++){
      const u=(k+.5)/n,p=lerp(a0,a1,u),q=lerp(b0,b1,u),rows=Math.max(1,Math.floor((q-p)/1.3));
      for(let r=0;r<rows;r++){
        const f=Math.abs(Math.sin(k*12.9898+r*78.233+a0)*43758.5453)%1;
        shrubs.push(lerp(x0,x1,u)+.3*(f-.5)-X,KERB,lerp(p,q,(r+.5)/rows)-Z,.55+.2*f,0,f)
      }
    }
  }
}

/** Digs the drawn and walked ground `H` out for the underpass and its ramp, and lays the lid. */
export function stagmontLid(i:number,j:number,H:Float32Array,b:Batcher,w:World):Cut|undefined{
  if(i!==-23||j!==-24)return;
  const X=i*512,Z=j*512,was=H.slice(),dug=new Uint8Array(129*129);
  for(let v=0;v<=128;v++)for(let u=0;u<=128;u++){
    const x=u*4+X,z=v*4+Z,p=v*129+u;
    if(!sunk(x,z)||H[p]<=bed(z))continue;
    H[p]=bed(z);dug[p]=1
  }
  // Under the decks the bank fell away to the canal. The lid stays level there.
  const y=(u:number,v:number)=>gridHeight(was,v+Z<-12063?Math.min(u,-11524-X):u,v),ground=(u:number,v:number)=>gridHeight(H,u,v);
  const covered=(u:number,v:number)=>{
    const p=Math.floor(v/4)*129+Math.floor(u/4);
    return !!(dug[p]||dug[p+1]||dug[p+129]||dug[p+130])
  };
  const own=([x,z]:Pt):Pt=>[x-X,z-Z];
  const {cover,soffit}=deckFaces([LID.map(own)],(u,v)=>covered(u,v)||u+X>=-11524,y,SLAB);
  const pen=new Pen(),faces:number[]=[],floor:number[]=[];
  // Seen from both sides, so that neither the bank behind nor the road above shows through.
  const wall=(a:Pt,c:Pt,foot:(p:Pt)=>number,top:(p:Pt)=>number)=>{
    const q=[[a[0],foot(a),a[1]],[a[0],top(a),a[1]],[c[0],top(c),c[1]],[c[0],foot(c),c[1]]];
    for(const k of [0,1,2,0,2,3,0,2,1,0,3,2])faces.push(...q[k])
  };
  const low=(p:Pt)=>Math.min(bed(p[1]+Z),ground(...p))-.5,under=(p:Pt)=>y(...p)-SLAB,top=(p:Pt)=>y(...p);
  const shut=(a:Pt,c:Pt)=>{wall(a,c,low,under);w.addWall(a,c,Math.min(low(a),low(c)),Math.max(under(a),under(c)),true)};
  const steps=(from:number,to:number)=>{const n=Math.ceil(to-from);return Array.from({length:n},(_,k)=>[lerp(from,to,k/n),lerp(from,to,(k+1)/n)])};
  for(const [z0,z1] of steps(MOUTH,SOUTHERN))for(const o of [LEFT,RIGHT,BACK])shut(own(at(o,z0)),own(at(o,z1)));
  for(const z of [MOUTH,SOUTHERN]){
    shut(own(at(RIGHT,z)),own(at(BACK,z)));
    wall(own(at(LEFT,z)),own(at(BACK,z)),under,top)
  }
  // In the open the west wall holds the bank, with a coping and a railing.
  for(const [z0,z1] of [...steps(-12142,MOUTH),...steps(SOUTHERN,FOOT)]){
    const a=own(at(LEFT,z0)),c=own(at(LEFT,z1)),deep=Math.min(...[a,c].map(p=>y(...p)-Math.max(bed(p[1]+Z),ground(...p))));
    if(!covered((a[0]+c[0])/2-.01,(a[1]+c[1])/2))continue;
    wall(a,c,low,top);
    if(deep<.3)continue;
    w.addWall(a,c,Math.min(low(a),low(c)),Math.max(y(...a),y(...c))+1.1,false);
    const v=(p:Pt,h:number):[number,number,number]=>[p[0],y(...p)+h,p[1]];
    pen.use('concrete',0xc6c1b5).beam(v(a,.1),v(c,.1),.3,.3);
    pen.use('metal',0x8f9495);
    for(const h of [1.1,.75,.4])pen.bar(v(a,h),v(c,h),h>1?.03:.018);
    pen.pole(a[0],y(...a),a[1],1.1,.025)
  }
  for(const [z0,z1] of steps(RAMP,MOUTH)){
    const a=own(at(PARAPET,z0)),c=own(at(PARAPET,z1)),h=[bed(z0)+1.1,bed(z1)+1.1];
    pen.use('concrete',0xc6c1b5).beam([a[0],h[0],a[1]],[c[0],h[1],c[1]],.25,1.8);
    w.addWall(a,c,h[1]-1.8,h[0],false)
  }
  // The ground below falls towards the canal, so the floor is a slab of its own.
  const ends=[RAMP,KNEE,-12063.9].map(z=>own(at((LEFT+RIGHT)/2,z)));
  w.addStrip(ends,RIGHT-LEFT,ends.map(p=>bed(p[1]+Z)+.03),.3);
  for(const [z0,z1] of steps(RAMP,FOOT)){
    const edge=z0<MOUTH?PARAPET:RIGHT,q=[at(LEFT,z0),at(edge,z0),at(edge,z1),at(LEFT,z1)].map(own);
    for(const k of [0,2,1,0,3,2])floor.push(q[k][0],bed(q[k][1]+Z)+.03,q[k][1])
  }
  for(const [pos,colour] of [[soffit,0x8a8a87],[faces,0xbab5a9],[floor,0xa39d91]] as const){
    const g=new T.BufferGeometry();
    g.setAttribute('position',new T.Float32BufferAttribute(pos,3));
    g.computeVertexNormals();
    b.add(g,'concrete',colour)
  }
  pen.flush(b);
  // A tree stands on the ground that is walked, so one over the cut would sink into it.
  return{cover,clear:(u,v)=>gridHeight(was,u,v)-ground(u,v)<.25}
}

/** Nothing grows on the ramp or in the underpass. `code` has a square metre of the tile to each number, 5 is paved. */
export function stagmontSoil(i:number,j:number,{code,lawn}:{code:Uint8Array;lawn:Uint8Array}){
  if(i!==-23||j!==-24)return;
  for(let z=-12138;z<FOOT;z++)for(let x=-11544;x<-11512;x++){
    const o=aside(x+.5,z+.5),p=(z-j*512)*512+x-i*512;
    if(o>LEFT-.5&&o<PARAPET+.5){code[p]=5;lawn[p]=0}
  }
}
