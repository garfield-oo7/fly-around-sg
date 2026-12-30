import type {Batcher} from '../core/batch';
import {dist,lerp,offsetLine,segDist} from '../core/geo';
import type {Pt,Road} from '../core/types';
import type {World} from '../core/world';
import {bridgeDoor} from './coveredBridge';
import type {RawTile} from './format';
import type {Pen,V} from './pen';
import {flight,reserveStair} from './street';

/* Six footbridges beside the Coast-to-Coast Trail between Bukit Batok East Avenue 6 and Beauty World, and a bend of the trail on the bank of
   Sungei Pandan. LTA's outline of each bridge takes in its stairs: every arm beside the deck is a flight, as OpenStreetMap maps them. All
   of it was one level slab, with a stair guessed in front of it, and five of the guesses stood across the trail. Here the slab ends at the
   head of each flight. Heights are the headroom LTA records over the carriageway, plus the slab.
   Judged: 2 m flights, the columns, the way the steps at Old Jurong Road turn back, and the far ends at Old Jurong Road and Beauty World. */
const SLAB=.5,THIN=.34,ROOF=2.65,RAIL=1.12,STEEL=0xa9adaf,FINISH={rail:STEEL,nosing:0xd1aa4e};
/** No flight is steeper than this unless its arm is too short. */
const GRADE=.5,REST=1.2;

/** Metres along the deck from its trail end, then to the right of that. */
type Local=[a:number,b:number];
interface Arm{/** Where it leaves the side of the deck. */a:number;foot:Local}
interface Site{
  name:string;i:number;j:number;origin:Pt;along:Pt;top:number;
  /** a0, a1, b0, b1 */
  deck:[number,number,number,number];
  arms:Arm[];columns:Local[];
  /** First corner of the old outline, in tenths of a metre of the tile. */
  outline:Pt;
  /** Mapped ways this replaces. */
  ways:string[]
}
const SITES:Site[]=[
  {name:'Bukit Batok East Avenue 6',i:-22,j:-13,origin:[-11092.2,-6538.3],along:[-.4422,-.8969],top:18.56,deck:[-1.5,29.5,-1.45,1.45],
    // The mapped trail passes under the inner edge of the near arm. Its flight keeps to the road side.
    arms:[{a:1.45,foot:[1.45,-19.6]},{a:28.1,foot:[28.1,-17.2]}],columns:[[.9,.6],[16,0],[28.3,0],[28.1,-9.4]],
    outline:[1738,1184],ways:['w162214350','w190163174','w493903576']},
  {name:'Old Jurong Road',i:-19,j:-14,origin:[-9484.1,-7027],along:[-.8624,.5062],top:36.02,deck:[.6,45.9,-1.5,1.5],
    arms:[{a:44.7,foot:[44.7,12.6]}],columns:[[.25,0],[38.4,-.6],[45.2,0]],
    outline:[2070,1639],ways:['w118400830','w386330563','w386330564']},
  {name:'Hindhede Walk',i:-19,j:-14,origin:[-9252.6,-6748.8],along:[-.4959,.8684],top:32.19,deck:[-2.6,39.1,-1.28,1.28],
    arms:[{a:-1.3,foot:[-1.3,19.3]},{a:-1.3,foot:[-1.3,-19.3]},{a:37.8,foot:[37.8,18.1]}],columns:[[-1.3,0],[16,0],[37.8,0]],
    outline:[4422,4452],ways:['w118400831','w853606287','w853606289','w853606290']},
  {name:'Hindhede Road',i:-18,j:-13,origin:[-9036.85,-6631.25],along:[-.4964,.8681],top:29.83,deck:[-1.8,42.8,-1.05,1.05],
    arms:[{a:-.77,foot:[-.77,18.2]},{a:-.77,foot:[-.77,-18.3]},{a:41.7,foot:[42.7,-19.1]}],columns:[[-.77,0],[39.7,0]],
    outline:[1641,144],ways:['w118400855','w177624053','w1424119483','w177624049']},
  {name:'Jalan Anak Bukit',i:-18,j:-13,origin:[-8851.9,-6491],along:[-.7633,.6461],top:34.6,deck:[-3.3,42.5,-2.5,.8],
    // LTA's own kerb runs through its outline of the two near arms. They stand up to 1.8 m further back, on the pavement.
    arms:[{a:-1.85,foot:[-.4,18.3]},{a:-2.1,foot:[-4,-19.6]},{a:41.1,foot:[41.2,21.3]},{a:41,foot:[41.05,-21.7]}],
    columns:[[-2,-.8],[18.6,-.8],[40.9,-.8]],
    outline:[3480,2072],ways:['w118400857','w136809434','w1099864295']},
  {name:'Beauty World Centre',i:-18,j:-13,origin:[-8768.35,-6406.15],along:[-.7177,.6964],top:38.35,deck:[-1.15,59.8,-1.1,1.1],
    arms:[{a:.05,foot:[-1.05,19]}],columns:[[.6,-.3],[16.8,0],[26.5,0],[36.5,0],[47.5,0],[58.8,2]],
    outline:[4079,2898],ways:['w118400856','w136809433','w136809436']}
];
const [AVENUE,JURONG,,,,CENTRE]=SITES;
const place=({origin:[x,z],along:[u,v]}:Site,[a,b]:Local):Pt=>[x+u*a-v*b,z+v*a+u*b];

/** Old Jurong Road. LTA's outline ends in a block two flights wide, and a covered walk leads along it to the side by the kerb. So the steps
 * go down over the trail to a landing and back beside themselves. */
const TURN=32.75,LANDING:Local[]=[[-6.7,-1.4],[-8.75,-1.4],[-8.75,3.5],[-6.7,3.5]],UPPER:[Local,Local]=[[-6.75,-.4],[.65,-.4]],LOWER:[Local,Local]=[[-.75,2.5],[-6.75,2.5]];
/** The covered walk beside the trail ran on below the landing, with its roof at the height of the floor. It ends at the steps. First corner, and
 * the numbers of the two corners under the steps. */
const COVER=[2507,1426],UNDER=[7,8],ENDS:Local[]=[[-7.25,-1.65],[-5.25,-1.65]];
/** Beauty World. The deck turns into the centre, and w136809436 goes down beside it. */
const HALL:Local[]=[[57.5,1],[59.7,-1.1],[62.9,1.45],[61.8,3.3],[60.15,6],[58.65,6],[58.65,3.95],[57.5,3.95]],RETURN:[Local,Local]=[[45.8,5],[58.7,5]];

/** The last 32 m of the walk from Rambai Boardwalk. Its end is a point of the bridge at Beauty World, but it was graded to the ground, so
 * its railings crossed the trail. */
const RAMBAI='w967784958',LEAVES=34.7;
/** Sungei Pandan. The mapped line is 20 cm from the river at one bend, and part of the 2.5 m path was in the water. LTA's survey has 11 m
 * of dry land on the other side. [way, mapped point, moved point or points] */
const BANK:[string,Pt,Pt[]][]=[
  ['w161021658',[-11826.9,-6310.1],[[-11827.55,-6310.45],[-11815.1,-6331.15]]],
  ['w161021658',[-11807.6,-6339.9],[[-11808.2,-6340.3]]],
  ['w161021658',[-11796.7,-6354.3],[[-11797.05,-6354.65]]],
  ['w161021658',[-11775.4,-6377.3],[[-11775.75,-6377.65]]]
];
const near=(p:Pt,x:number,z:number)=>Math.abs(p[0]-x)<.15&&Math.abs(p[1]-z)<.15;

/** Every flight, from its foot to its head. */
const flights=():[Site,Local,Local][]=>[...SITES.flatMap(s=>s.arms.map(({a,foot}):[Site,Local,Local]=>[s,foot,[a,foot[1]>0?s.deck[3]:s.deck[2]]])),
  [JURONG,...LOWER],[JURONG,...UPPER],[CENTRE,...RETURN]];
let reserved=false;
/** Call before anything is built from the tile. Safe to repeat on a cached tile. */
export function timahWays(t:RawTile,roads:Road[]){
  // Canopy posts, signs and hedges keep off these.
  if(!reserved){
    reserved=true;
    for(const [s,a,c] of flights()){const l=([x,z]:Pt):Pt=>[x-s.i*512,z-s.j*512];reserveStair(s.i,s.j,l(place(s,a)),l(place(s,c)))}
  }
  if(t.i<-24||t.i>-18||t.j!==-13&&t.j!==-14)return;
  const X=t.i*512,Z=t.j*512,local=([x,z]:Pt):Pt=>[x-X,z-Z];
  for(const s of SITES){
    if(Math.abs(t.i-s.i)>1)continue;
    for(let k=roads.length-1;k>=0;k--)if(s.ways.includes(roads[k].id))roads.splice(k,1);
    if(t.i===s.i&&t.j===s.j)t.over=t.over?.filter(q=>q.p[0]!==s.outline[0]||q.p[1]!==s.outline[1])
  }
  if(t.i===JURONG.i&&t.j===JURONG.j)for(const q of t.link??[])if(q[0]===COVER[0]&&q[1]===COVER[1]&&q.length===20)
    UNDER.forEach((k,n)=>q.splice(2*k,2,...local(place(JURONG,ENDS[n])).map(c=>Math.round(c*10))));
  for(const r of roads){
    for(const [id,[x,z],to] of BANK)if(r.id===id){
      const k=r.pts.findIndex(p=>near(p,x-X,z-Z));
      if(k>=0)r.pts.splice(k,1,...to.map(local))
    }
    if(t.i===-18&&r.id===RAMBAI&&r.y?.length===6&&r.y[5]<LEAVES){
      // It stops at the end of the deck, so that its railings leave the head of the stairs open.
      r.y=r.y.map((_,k)=>lerp(LEAVES,CENTRE.top,Math.min(1,k/4)));r.pts[5]=local(place(CENTRE,[-1.05,.1]))
    }
    if(t.i===-22){
      const on=(q:Local)=>local(place(AVENUE,q)),n=r.pts.length-1;
      // The pavement north of Avenue 6 joins the trail before the foot of the stairs, and the one south of it keeps to the covered walk.
      const k=r.id==='w900998683'?r.pts.findIndex(p=>near(p,-11101.8-X,-6534.6-Z)):-1;
      if(k>0)r.pts.splice(k,n+1-k,on([-.45,-22.4]));
      if(r.id==='w900626308'&&r.pts.length===3)r.pts.splice(1,1,on([30.9,-20]),on([30.9,4]));
      // The bridge over the river ends at the edge of the covered walk instead of its middle.
      if(r.id==='w190163165'&&r.y&&near(r.pts[n],-11112.9-X,-6527.7-Z)){
        const l=dist(r.pts[n-1],r.pts[n]),f=1-2.5/l;
        r.pts[n]=[lerp(r.pts[n-1][0],r.pts[n][0],f),lerp(r.pts[n-1][1],r.pts[n][1],f)];r.y[n]=lerp(r.y[n-1],r.y[n],f)
      }
    }
  }
}

/** Every floor above the ground, for the planting to keep off: its middle and half its width. */
const lines=new Map(SITES.map(s=>{
  const [a0,a1,b0,b1]=s.deck,mid=(b0+b1)/2,out:[Pt[],number][]=[[[place(s,[a0,mid]),place(s,[a1,mid])],(b1-b0)/2]];
  for(const {a,foot} of s.arms)out.push([[place(s,[a,mid]),place(s,foot)],1]);
  if(s===JURONG)for(const l of [UPPER,LOWER])out.push([l.map(q=>place(s,q)),1]);
  if(s===JURONG)out.push([[place(s,[-7.5,-1.4]),place(s,[-7.5,3.5])],1.1]);
  if(s===CENTRE)out.push([RETURN.map(q=>place(s,q)),1],[[place(s,[59.2,1]),place(s,[59.2,6])],1.5]);
  return [s,out]
}));
/** May a tree stand here? In metres of the tile. */
export function timahClear(i:number,j:number,u:number,v:number){
  if(i<-23||i>-17||j!==-13&&j!==-14)return true;
  const x=u+i*512,z=v+j*512;
  for(const [s,l] of lines)if(Math.abs(x-s.origin[0])<70&&Math.abs(z-s.origin[1])<70&&l.some(([[a,b],W])=>segDist(x,z,a,b)<W+.8))return false;
  return true
}

/** Draws the bridges of this tile and makes them solid. Returns what the planting has to keep off. `foot` is the ground as drawn. */
export function timahBridges(i:number,j:number,pen:Pen,b:Batcher,w:World,foot:(x:number,z:number)=>number){
  const out:{line:Pt[];ys:number[];W:number}[]=[],local=([x,z]:Pt):Pt=>[x-i*512,z-j*512];
  for(const s of SITES){
    if(s.i!==i||s.j!==j)continue;
    const at=(a:number,c:number)=>local(place(s,[a,c])),all=(q:Local[])=>q.map(([a,c])=>at(a,c)),Y=s.top,[a0,a1,b0,b1]=s.deck;
    const slab=(p:Pt[],y:number,depth:number)=>{
      b.prism(p,y-depth,y,'concrete',0xb8b3a7);w.addSurface(p,y,undefined,depth);
      b.prism(p,y+ROOF,y+ROOF+.12,'metal',0xb4b8b5);w.addSurface(p,y+ROOF+.12,undefined,.12)
    };
    /** A solid rail with the posts of the roof. */
    const rail=(p:Pt[],y:number)=>{
      for(let k=1;k<p.length;k++){
        const q=p[k-1],r=p[k],l=dist(q,r),n=Math.max(1,Math.ceil(l/1.4)),m=Math.max(1,Math.round(l/3));
        if(l<.05)continue;
        const up=(t:number,o:number):V=>[lerp(q[0],r[0],t),y+o,lerp(q[1],r[1],t)];
        w.addWall(q,r,y-.2,y+RAIL,false);
        pen.use('metal',STEEL);
        for(const o of [RAIL,.78,.46,.14])pen.bar(up(0,o),up(1,o),o===RAIL?.03:.013,o===RAIL?.03:.013,o===RAIL?5:3);
        for(let e=0;e<=n;e++)pen.bar(up(e/n,0),up(e/n,RAIL),.025,.025,4);
        pen.use('metal',0x8d9294);
        for(let e=0;e<=m;e++){const [x,,z]=up(e/m,0);pen.pole(x,y,z,ROOF,.045,.045,6)}
      }
    };
    const column=(p:Pt,top:number,r=.3)=>{
      const y=foot(...p);
      pen.use('concrete',0xaaa599).pole(p[0],y-.4,p[1],top-y+.4,r,r,10);w.addPost(p[0],p[1],r+.03,y-1,top)
    };
    /** From its foot up to its head, under a roof that slopes with it. */
    const stairs=(a:Pt,c:Pt,y0:number,y1:number,rest:boolean)=>{
      flight(pen,w,foot,a,c,y0,y1,2,rest,FINISH);
      const h=y0+ROOF+.12,e=y1+ROOF+.12,n=Math.ceil(dist(a,c)/3);
      pen.use('metal',0xb4b8b5).beam([a[0],h,a[1]],[c[0],e,c[1]],2.2,.12);w.addStrip([a,c],2.2,[h,e],.12);
      pen.use('metal',0x8d9294);
      for(const d of [-.96,.96]){const [p,q]=offsetLine([a,c],d);for(let k=0;k<=n;k++)pen.pole(lerp(p[0],q[0],k/n),lerp(y0,y1,k/n),lerp(p[1],q[1],k/n),ROOF,.045,.045,6)}
    };
    slab([at(a0,b0),at(a1,b0),at(a1,b1),at(a0,b1)],Y,SLAB);
    /** Openings in the two long sides of the deck. */
    const open:[number[],number[]]=[[],[]];
    for(const {a,foot:[fa,fb]} of s.arms){
      const side=Math.sign(fb),edge=side>0?b1:b0,low=at(fa,fb),G=foot(...low),long=Math.abs(fb-edge),run=Math.min(long,(Y-G)/GRADE+REST);
      // Where the arm is longer than the steps, the deck goes on beside the road to their head.
      const f=(long-run)/long,head:Local=[lerp(a,fa,f),lerp(edge,fb,f)];
      open[side>0?1:0].push(a);
      if(f>0){
        const lead=(o:number):Pt[]=>[at(a+o,edge-side*.05),at(head[0]+o,head[1])],[l,r]=[lead(-1),lead(1)];
        slab([l[0],l[1],r[1],r[0]],Y,SLAB);rail([at(a-1,edge),l[1]],Y);rail([at(a+1,edge),r[1]],Y)
      }
      stairs(low,at(head[0],head[1]-(f>0?0:side*.05)),G,Y,run>9)
    }
    if(s===CENTRE)open[1].push(a1-1);
    for(const [k,edge] of [b0,b1].entries()){
      let from=a0;
      for(const a of open[k].sort((p,q)=>p-q)){if(a-1>from)rail([at(from,edge),at(a-1,edge)],Y);from=a+1}
      if(from<a1)rail([at(from,edge),at(a1,edge)],Y)
    }
    if(s===JURONG){
      const deck=all(LANDING),[head,top]=all(UPPER),[low,turn]=all(LOWER);
      stairs(head,top,TURN,Y,false);stairs(low,turn,foot(...low),TURN,false);
      slab(deck,TURN,THIN);rail(deck,TURN);rail([at(-6.7,.6),at(-6.7,1.5)],TURN);
      rail([at(a0,.6),at(a0,b1)],Y);
      // Clear of the trail, which passes below the landing.
      column(at(-8.3,-1.1),TURN-THIN,.2);column(at(-6.95,3.25),TURN-THIN,.2)
    }else if(s!==CENTRE)rail([at(a0,b0),at(a0,b1)],Y);
    if(s===CENTRE){
      const hall=all(HALL),[p,q]=[hall[2],hall[3]],[low,head]=all(RETURN);
      slab(hall,Y,SLAB);rail(hall.slice(1,3),Y);rail(hall.slice(3,6),Y);rail([hall[6],hall[7],at(57.5,1.1)],Y);
      bridgeDoor(pen,w,[(p[0]+q[0])/2,(p[1]+q[1])/2],Y,Math.atan2(at(59,1.6)[0]-(p[0]+q[0])/2,(p[1]+q[1])/2-at(59,1.6)[1]),dist(p,q),.3,'lobby');
      const G=foot(...low);stairs(low,head,G,Y,false);column(at(52.2,5),lerp(G,Y,.496)-THIN,.2)
    }else rail([at(a1,b0),at(a1,b1)],Y);
    for(const [a,c] of s.columns)column(at(a,c),Y-SLAB);
    for(const [l,W] of lines.get(s)!)out.push({line:l.map(local),ys:l.map(()=>Y),W})
  }
  return out
}
