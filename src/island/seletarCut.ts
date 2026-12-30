import {clamp,inPoly,lerp,segDist} from '../core/geo';
import type {Pt} from '../core/types';
import {opened} from './entries';
import {ring,type RawTile} from './format';
import type {Pen} from './pen';

/* The Seletar Expressway below Mandai Road, by the way to Upper Seletar Reservoir, on the seams of tiles -10_-26, -11_-26 and those north of them.
   OpenStreetMap has the signed limit on both carriageways, 4.5 m. The 30 m height survey took Mandai Road and its banks for the ground, so the
   expressway climbed on to them and passed 1 m below the girders. South and north-east of the banks the land is 3 to 5 m lower. The expressway
   follows that level here, in a cutting. Mandai Road and its two pavements keep their lines and stay within half a metre of their heights.
   Judged: the depth, the grades and the slopes. Island metres. */

/** Mapped middle of a carriageway from south to north. `level` has its height by the metres from ZERO, joined by even grades, and `wide` how
 * far out the floor stays level: past the surveyed kerb and crash barrier. */
interface Way{line:Pt[];level:[s:number,y:number][];wide:[s:number,metres:number][]}
/** Southbound, on the east side. */
const EAST:Way={line:[[-4957.2,-13084.4],[-5025.4,-13180.5],[-5075.7,-13244.1],[-5130.4,-13308.1],[-5251.4,-13492],[-5271,-13527.9]],
  level:[[-199,13.6],[-154,14],[12,15.45],[24,15.57],[36,15.88],[48,16.32],[300,26.25],[345,28.75]],wide:[[0,10.5]]};
const WEST:Way={line:[[-4971.2,-13075.8],[-5026.4,-13160.5],[-5076.8,-13224.1],[-5142.2,-13300.6],[-5163.9,-13323.4],[-5188.1,-13354.8],[-5268.1,-13484.9],[-5278.7,-13504.1]],
  level:[[-182,13.4],[-136,13.8],[62,15.6],[76,15.78],[88,16.1],[100,16.6],[348,28.1]],wide:[[-130,11],[-85,13],[55,13],[72,11.2],[105,11.2],[125,11.5]]};
/** The point of each line that `level` and `wide` are measured from. */
const ZERO=2;
/** The banks rise this many metres in one, and each road is level from side to side this far from its middle. The median takes up the rest. */
const SIDE=.85,LEVEL=6;
const START=new Map([EAST,WEST].map(({line:l})=>[l,-Math.hypot(l[1][0]-l[0][0],l[1][1]-l[0][1])-Math.hypot(l[ZERO][0]-l[1][0],l[ZERO][1]-l[1][1])]));
const read=(t:[number,number][],s:number)=>{
  const k=t.findIndex(q=>q[0]>=s);
  return k===0?t[0][1]:k<0?t[t.length-1][1]:lerp(t[k-1][1],t[k][1],(s-t[k-1][0])/(t[k][0]-t[k-1][0]))
};
/** Metres to the middle of a carriageway, to its east or not, and along it. */
function beside({line}:Way,x:number,z:number){
  let d=1e9,s=0,east=false,run=START.get(line)!;
  for(let k=1;k<line.length;k++){
    const [a,b]=line[k-1],u=line[k][0]-a,v=line[k][1]-b,l=Math.hypot(u,v),t=clamp(((x-a)*u+(z-b)*v)/(l*l),0,1),q=Math.hypot(x-a-u*t,z-b-v*t);
    if(q<d){d=q;s=run+t*l;east=u*(z-b)-v*(x-a)>0}
    run+=l
  }
  return {d,s,east}
}

type Heights=(u:number,v:number,y:number)=>number;
/** The cutting, for the four tiles it lies in. It only ever takes ground away. `then` is what else changes this ground. */
export function seletarBed(i:number,j:number,then?:Heights):Heights|undefined{
  if(i!==-10&&i!==-11||j!==-26&&j!==-27)return then;
  return (u,v,y)=>{
    if(then)y=then(u,v,y);
    const x=u+i*512,z=v+j*512;
    if(x<-5310||x>-4960||z<-13530||z>-13090)return y;
    const [a,b]=[EAST,WEST].map(w=>{const p=beside(w,x,z);return {...p,h:read(w.level,p.s)}});
    const bank=(p:typeof a,w:Way)=>p.h+SIDE*Math.max(0,p.d-read(w.wide,p.s));
    return Math.min(y,a.east?bank(a,EAST):b.east?lerp(a.h,b.h,clamp((a.d-LEVEL)/Math.max(1,a.d+b.d-2*LEVEL),0,1)):bank(b,WEST))
  }
}

/** Mandai Road and its pavements from bank to bank: x, z and height. The map ends them 13 to 19 m from the middle of the expressway, over what is now
 * the slope, so they reach further on both sides. `from` and `to` are the ways that go on at the ends that moved. */
interface Deck{id:string;from?:string;to?:string;line:[x:number,z:number,y:number][]}
const DECKS:Deck[]=[
  {id:'w464288908',from:'w480650716',to:'w640257316',line:[[-5060,-13263.8,20.35],[-5070.8,-13267.1,20.75],[-5078,-13268.4,21.15],[-5085.2,-13269.7,21.6],[-5092.4,-13271,22.1],
    [-5100.2,-13272.6,22.6],[-5108.1,-13274.1,22.9],[-5115.9,-13275.6,23],[-5123.7,-13277.1,22.9],[-5131.6,-13278.6,22.6],[-5139.4,-13280.1,22.2],[-5147.2,-13281.6,21.85],[-5156,-13283.4,21.66]]},
  // The pavement from Springleaf to the dam, on the line in mandaiRoad.ts.
  {id:'w1152828164',to:'w1152828162',line:[[-5152.5,-13275.2,21.2],[-5145.1,-13273.8,21.8],[-5137.7,-13272.6,22.3],[-5130.3,-13271,22.7],[-5122.9,-13269.5,22.9],[-5115.5,-13268,22.9],[-5108.1,-13266.4,22.75],
    [-5100.7,-13264.9,22.45],[-5093.3,-13263.3,22.05],[-5085.9,-13261.8,21.55],[-5078.5,-13260.2,21.1],[-5071.1,-13259,20.75],[-5055,-13256,20.25]]},
  {id:'w1152842891',to:'w1152842890',line:[[-5076.6,-13278.5,20.6],[-5084.4,-13279.8,21.2],[-5092.3,-13281.2,21.75],[-5100.2,-13282.5,22.2],[-5108.1,-13283.8,22.45],[-5116,-13285.1,22.55],[-5123.9,-13286.4,22.5],
    [-5131.7,-13287.8,22.43],[-5139.6,-13289.1,22.35],[-5147,-13290.9,22.2],[-5156,-13293.2,22.03],[-5165,-13295.4,21.9]]}
];
/** Clipped ways reach this far past their tile. */
const MARGIN=16;
const inside=(l:Deck['line'],x0:number,x1:number)=>{
  const at=(k:number,x:number)=>{const [a,b]=[l[k-1],l[k]],t=(x-a[0])/(b[0]-a[0]);return [0,1,2].map(n=>lerp(a[n],b[n],t)) as Deck['line'][0]};
  return l.flatMap((p,k)=>{
    const was=l[k-1],ends=k?[x0,x1].filter(x=>(was[0]-x)*(p[0]-x)<0).sort((a,b)=>Math.abs(a-was[0])-Math.abs(b-was[0])).map(x=>at(k,x)):[];
    return p[0]>=x0&&p[0]<=x1?[...ends,p]:ends
  })
};

/** The map draws the northbound carriageway 3 m east of LTA's lanes here, so its inner lane ran along the crash barrier in the median. It keeps
 * 2.6 m further west, from 90 m south of the crossing to where the two agree again. The first way ends where the second starts. */
const NORTHBOUND:{before:string;id:string;line:Deck['line']}={before:'w166702721',id:'w480875791',
  line:[[-5010.6,-13136.2,0],[-5028.5,-13159,0],[-5078.8,-13222.4,0],[-5114.5,-13264.2,0],[-5142.2,-13300.6,0]]};
/** Below the decks the survey has bays outside both carriageways, up to the abutments, with hatching and bollards. They are the slopes here. The kerb
 * and the crash barrier that went round each now go straight on, by tile. */
const BAYS:Record<number,{kerb:[Pt,Pt];guard:[Pt,Pt]}>={
  [-10]:{kerb:[[-5072.2,-13252.2],[-5102.6,-13288.6]],guard:[[-5102.7,-13290],[-5071.3,-13252.8]]},
  [-11]:{kerb:[[-5153.9,-13297.8],[-5124.1,-13261.8]],guard:[[-5124,-13260.4],[-5154.7,-13297.1]]}
};
/** The kerbs of Mandai Road run beside this line. The survey has them on the ground, so they lay across the expressway. */
const AXIS:[Pt,Pt]=[[-5060,-13264.5],[-5156,-13283.5]];
/** A lamp of the expressway stood in the south pavement. It moves to the slope beside it. */
const LAMP:[Pt,Pt]=[[-5088.2,-13280.2],[-5086.6,-13283.4]];
/** The land beside a line, from `near` to `far` metres to the right of it. */
const strip=([a,b]:[Pt,Pt],near:number,far:number):Pt[]=>{
  const l=Math.hypot(b[0]-a[0],b[1]-a[1]),u=(b[0]-a[0])/l,v=(b[1]-a[1])/l,at=(p:Pt,o:number):Pt=>[p[0]-v*o,p[1]+u*o];
  return [at(a,near),at(b,near),at(b,far),at(a,far)]
};

/** Puts the decks, and what the survey has around them, in place. Call once the pavements are aligned. Safe to repeat. */
export function seletarDecks(t:RawTile){
  if(t.j!==-26||t.i!==-10&&t.i!==-11)return;
  const X=t.i*512,Z=t.j*512,own=(l:Pt[]):Pt[]=>l.map(([x,z])=>[x-X,z-Z]),flat=(l:Pt[])=>own(l).flatMap(([x,z])=>[Math.round(x*10),Math.round(z*10)]);
  const west=t.i===-11,[x0,x1]=[X-MARGIN,X+512+MARGIN];
  for(const {id,from,to,line} of DECKS){
    const r=t.r?.find(r=>r.id===id);
    if(!r)continue;
    const part=inside(line,x0,x1);
    r.p=flat(part.map(([x,z])=>[x,z]));r.y=part.map(p=>p[2]*10);
    for(const [way,[x,z]] of [[from,line[0]],[to,line[line.length-1]]] as [string|undefined,Deck['line'][0]][]){
      const q=way&&x>x0&&x<x1?t.r!.find(q=>q.id===way):undefined;
      if(!q)continue;
      // The deck covers the first part of the approach.
      const keep:Pt[]=ring(q.p).map(([u,v]):Pt=>[u+X,v+Z]).filter(p=>west?p[0]<x-.5:p[0]>x+.5),starts=q.p[0]/10+X===keep[0]?.[0];
      q.p=flat(starts?[...keep,[x,z]]:[[x,z],...keep])
    }
  }
  const {before,id,line}=NORTHBOUND,south=t.r?.find(r=>r.id===before),north=t.r?.find(r=>r.id===id),plan=(l:Deck['line'])=>flat(l.map(([x,z])=>[x,z]));
  if(south&&south.p[south.p.length-2]===flat([[-5076.8,-13224.1]])[0])south.p.splice(-4,4,...plan(line.slice(0,3)));
  if(north)north.p=plan(inside(line.slice(2),x0,x1));
  const {kerb,guard}=BAYS[t.i],now=flat(kerb).join();
  if(t.kerb?.some(p=>p.join()===now))return;
  const none=new Map(),bay=own(strip(kerb,.15,20)),paint=own(strip(kerb,-.5,20)),deck=own([...strip(AXIS,-8,8)]);
  const [a,b]=AXIS,along=(p:number[])=>{
    const [u,v]=[p[p.length-2]-p[0],p[p.length-1]-p[1]],[c,d]=[b[0]-a[0],b[1]-a[1]];
    return Math.abs(u*c+v*d)>.96*Math.hypot(u,v)*Math.hypot(c,d)&&segDist(p[0]/10+X,p[1]/10+Z,[a[0]-9*(b[0]-a[0]),a[1]-9*(b[1]-a[1])],[b[0]+9*(b[0]-a[0]),b[1]+9*(b[1]-a[1])])<8
  };
  t.kerb=[...t.kerb?.flatMap(p=>opened([p],none,[along(p)?deck:bay])!)??[],flat(kerb)];
  t.guard=[...opened(t.guard,none,[bay])??[],flat(guard)];
  const taken=(p:number[],k:number)=>inPoly(p[k]/10,p[k+1]/10,paint);
  t.lane=t.lane?.filter(([,...p])=>!p.some((_,k)=>k%2===0&&taken(p,k)));
  t.rail=t.rail?.filter(p=>p.length!==4||!taken(p,0)||!taken(p,2)||Math.hypot(p[0]-p[2],p[1]-p[3])>30);
  t.bollard=t.bollard?.filter((_,k,s)=>!taken(s,k-k%2));
  const was=flat([LAMP[0]]),k=t.lamp?.findIndex((v,n,s)=>n%2===0&&v===was[0]&&s[n+1]===was[1])??-1;
  if(k>=0)t.lamp!.splice(k,2,...flat([LAMP[1]]))
}

/** The road stands on piers and the two pavements beside it do not. Brackets carry their slabs from its girder, all above the lowest part of it. By
 * the x at which each leaves the road. Drawn only, in the pen's tile. */
const BRACKETS=[-5088,-5096.5,-5105,-5113.5,-5122.5,-5131,-5139.5];
export function seletarBrackets(i:number,j:number,pen:Pen){
  if(j!==-26||i!==-10&&i!==-11)return;
  const [road,...paths]=DECKS.map(d=>d.line);
  pen.use('concrete',0x969590);
  for(const x of BRACKETS){
    if(Math.floor(x/512)!==i)continue;
    const k=road.findIndex(p=>p[0]<x),[a,b]=[road[k-1],road[k]],t=(x-a[0])/(b[0]-a[0]),z=lerp(a[1],b[1],t),y=lerp(a[2],b[2],t);
    for(const path of paths){
      let d=1e9,to:[number,number,number]=[0,0,0];
      for(let n=1;n<path.length;n++){
        const [p,q]=[path[n-1],path[n]],u=q[0]-p[0],v=q[1]-p[1],f=clamp(((x-p[0])*u+(z-p[1])*v)/(u*u+v*v),0,1),c=[0,1,2].map(m=>lerp(p[m],q[m],f)) as typeof to,e=Math.hypot(c[0]-x,c[1]-z);
        if(e<d){d=e;to=c}
      }
      // From inside the girder to the far edge of the slab.
      const at=(m:number,h:number):[number,number,number]=>[lerp(x,to[0],m/d)-i*512,h,lerp(z,to[1],m/d)-j*512];
      pen.beam(at(2,y-.72),at(d+1.3,to[2]-.88),.5,.36)
    }
  }
}
