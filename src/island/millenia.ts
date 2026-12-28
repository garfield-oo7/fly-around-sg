import type {Pt,RegionData} from '../core/types';
import type {World} from '../core/world';
import type {Batcher} from '../core/batch';
import {Pen} from './pen';
import {flight} from './street';

/** Keep the walk in the persistent base mesh when the facades swap. */
export function milleniaWalk(i:number,j:number,d:RegionData,skip:Set<string>){
  if(i!==0||j!==-2||skip.has('w393090492'))return;
  const link=d.buildings.find(q=>q.id==='w393090492'),p=link?.poly;
  // The hand-built connection uses the two surveyed edges of the neck.
  if(p?.length===49&&p[12][0]===370.1&&p[45][0]===357)return link
}
/** Millenia Walk. Raffles Boulevard fixes the low soffit at 4.5 m above
 * the road. The grade at the other end rises almost six metres. Keep the
 * level-0 approach below the deck until the steps through the opening. */
export function millenia(p:Pt[],b:Batcher,w:World,y:(x:number,z:number)=>number){
  const pen=new Pen(),white=0xe3dcd8,low=8.5,high=11.7;
  const slab=(poly:Pt[],top:number,holes?:Pt[][])=>{
    b.prism(poly,top-1.5,top,'concrete',white,holes);
    w.addSurface(poly,top,holes,1.5)
  };
  const guard=(line:Pt[],top:number)=>{
    for(let i=1;i<line.length;i++){
      const [x,z]=line[i-1],[u,v]=line[i];
      pen.use('concrete',white).beam([x,top+1,z],[u,top+1,v],.14,1.02)
    }
    w.addRail(line,top,top+1)
  };
  // The neck between the two east entrances. Follow both sloping edges.
  const section=(i:number):[Pt,Pt]=>{
    const z=p[45][1]+(p[12][1]-p[45][1])*i/20;
    const x=(a:Pt,b:Pt)=>a[0]+(z-a[1])*(b[0]-a[0])/(b[1]-a[1]);
    return [[x(p[45],p[46]),z],[x(p[12],p[13]),z]]
  };
  const [west,east]=section(0),[left,right]=section(20);
  const upper=[east,...p.slice(13,45),west],lower=[...p.slice(0,12),right,left,...p.slice(46)];
  const well:Pt[]=[[252.2,150.2],[252.2,152.7],[258.8,152.7],[258.8,150.2]];
  slab(upper,high,[well]);slab(lower,low);
  guard(upper,high);guard([well[2],well[1],well[0],well[3]],high);
  for(let i=0;i<20;i++){
    const [a,c]=section(i),[d,e]=section(i+1),top=high-(high-low)*(i+1)/20;
    slab([a,c,e,d],top);guard([a,d],top);guard([c,e],top)
  }
  // Leave the three stair mouths open beside the bus stop.
  guard([p[2],[353.21,295.5]],low);
  guard([[353.15,297.7],p[3],p[4],p[5],[372.5,295.4]],low);
  guard([[369.9,295.33],[364.1,295.17]],low);
  guard([[361.5,295.1],...p.slice(6,10),[376.8,246.08]],low);
  // The east stair w751214885 meets the short wing at node 7023019219.
  guard([[379.4,246.09],p[10],p[11],right],low);
  guard([left,...p.slice(46),p[0],p[1],p[2]],low);
  const steps=(a:Pt,c:Pt,top:number)=>flight(pen,w,y,a,c,y(...a),top,2.5,false);
  steps([252.2,151.45],[258.8,151.45],high);
  steps([377.1,264.6],[378.1,246],low);
  // The two nodes of w736307191 are the ends of the spiral. The return
  // above its own foot leaves the footpath and the bus stop connected.
  const turn=(i:number,r:number):Pt=>{
    const a=Math.PI*(.67-2.17*i/38);
    return [349.75+r*Math.cos(a),294.25+r*Math.sin(a)]
  };
  const foot=y(...turn(0,2.35));
  for(let i=0;i<38;i++){
    const y0=foot+(low-foot)*i/38,y1=foot+(low-foot)*(i+1)/38;
    const q=[turn(i,1.3),turn(i,3.4),turn(i+1,3.4),turn(i+1,1.3)];
    b.prism(q,y1-.38,y1,'concrete',i%2?0xbab5a9:0xaea99e);
    w.addSurface(q,y1,undefined,.38);
    for(const r of [1.37,3.33]){
      const a=turn(i,r),c=turn(i+1,r);
      pen.use('concrete',white).beam([a[0],y0+1,a[1]],[c[0],y1+1,c[1]],.15,1.28);
      w.addWall(a,c,y0-.3,y1+1,false)
    }
  }
  const lip:Pt[]=[turn(38,1.3),[353.22,295.55],[353.17,297.65],turn(38,3.4)];
  b.prism(lip,low-.38,low,'concrete',white);
  w.addSurface(lip,low,undefined,.38);
  guard([lip[0],lip[1]],low);guard([lip[2],lip[3]],low);
  // Start both escalators beyond the shared footway w751214886.
  steps([363.35,278.4],[362.8,295.2],low);
  steps([371.66,278.7],[371.2,295.45],low);
  // Posts clear of the street, covered paths and car park ramps. The
  // upper court spans a sloping access road between the two facades.
  for(const [x,z] of [[273,171],[290,166],[305,168],[320,164],[333,171],[346,170],
    [351,183],[358,199],[372,195],[367,213],[377,240],[363,245],[364,254],
    [349,265],[356,275],[354,291]]){
    const bottom=y(x,z)-.25,soffit=(z<223?high:low)-1.5;
    pen.use('concrete',white).pole(x,bottom,z,soffit-bottom,.45,.45,12);
    w.addPost(x,z,.45,bottom,soffit)
  }
  for(const x of[356.6,368.4])for(const z of[296.55,326]){
    const foot=y(x,z)-.1;
    pen.use('concrete',white).box(x,foot,z,1.2,low-1.5-foot,.8);
    w.addPoly([[x-.6,z-.4],[x+.6,z-.4],[x+.6,z+.4],[x-.6,z+.4]],foot,low-1.5)
  }
  // The service driveway continues underground beyond the public walk.
  // A shutter at the end of the recess keeps the private ramp closed.
  const shutter=(Y:number,d:number)=>pen.beam([361.2,Y,329.9-d],[366.46,Y,330.03-d],.05,.12);
  pen.use('metal',0x555958);
  pen.beam([361.2,6.97,329.9],[366.46,6.97,330.03],.07,4.6);
  pen.tint(0x696e6b);
  for(let Y=2.55;Y<6.91;Y+=.22)shutter(Y,.045);
  pen.use('emissive',0xfff0dc,false);
  for(const x of [355.5,362,368,373.1])for(let z=298;z<327;z+=6){
    pen.box(x,low-1.53,z,1.3,.04,.15,0,true)
  }
  for(const x of [362.8,365.1])pen.box(x,low-1.54,328.15,1.6,.05,.16,0,true);
  // Covered level-1 footway w460300690 between the two mall facades.
  const roof:Pt[]=[];
  for(const side of [-1,1]){
    const at=(t:number):Pt=>[292.4-19.6*t+side*1.3,150.3+38.5*t+side*.66];
    roof.push(...(side<0?[at(0),at(1)]:[at(1),at(0)]));
    for(let i=0;i<8;i++){
      const [x,z]=at((i+.5)/8);
      pen.use('metal',white).pole(x,high,z,2.8,.08);
      w.addPost(x,z,.08,high,high+2.8)
    }
  }
  b.prism(roof,high+2.8,high+3,'metal',white);
  w.addSurface(roof,high+3,undefined,.2);
  pen.flush(b)
}
