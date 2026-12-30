import {BufferGeometry,Float32BufferAttribute} from 'three';
import type {Batcher} from './batch';
import {clamp,dist,inPoly,lerp,lineLength,offsetLine,polygonCuts} from './geo';
import type {RoadDeck} from './roads';
import type {Pt,Road} from './types';
import type {World} from './world';

const inset=.12;
interface Part extends RoadDeck{
  joint:true;
  depth:number;
  left:Pt[];
  right:Pt[];
  cells:Cell[];
  neighbours:Set<Part>;
}
interface Cell{poly:Pt[];lo:number;hi:number;at:(x:number,z:number)=>number}
interface Arm{part:Part;angle:number;start:boolean}

// A road can return to an earlier vertex of its own, or meet the middle
// of another road. Break the strips at those vertices, not at crossings in plan.
export function footbridgeJoints(decks:RoadDeck[],b:Batcher,w:World,adjoining?:Road[],openings?:ReadonlyMap<Road,Pt[][]>){
  // Independent grade samples on the same layer may disagree by a
  // single step. Keep a through walk level and bring its spurs to it.
  const heights=new Map<string,{d:RoadDeck;i:number}[]>();
  for(const d of decks)for(let i=0;i<d.line.length;i++){
    const k=d.line[i]+','+(d.r.layer??1);
    if(!heights.has(k))heights.set(k,[]);
    heights.get(k)!.push({d,i})
  }
  for(const nodes of heights.values()){
    if(nodes.length<2)continue;
    const ys=nodes.map(({d,i})=>d.ys[i]),step=Math.max(...ys)-Math.min(...ys);
    if(!step||step>.5)continue;
    const through=nodes.findIndex(({d,i})=>i>0&&i<d.line.length-1);
    const y=through<0?ys.reduce((a,c)=>a+c,0)/ys.length:ys[through];
    for(const {d,i} of nodes)if(d.ys[i]!==y){
      d.ys=d.ys.slice();d.ys[i]=y
    }
  }
  const key=(d:RoadDeck,i:number)=>d.line[i]+','+d.ys[i];
  const seen=new Set<string>(),joints=new Map<string,Arm[]>(),parts=new Map<Road,Part[]>();
  for(const d of decks)for(let i=0;i<d.line.length;i++){
    const k=key(d,i);
    if(seen.has(k))joints.set(k,[]);
    seen.add(k)
  }
  for(const d of decks){
    if(!d.line.some((_,i)=>joints.has(key(d,i))))continue;
    const depth=clamp(lineLength(d.line)/26,.28,.9),pieces:Part[]=[];
    for(let i=0,j=1;j<d.line.length;j++){
      if(j<d.line.length-1&&!joints.has(key(d,j)))continue;
      const line=d.line.slice(i,j+1),ys=d.ys.slice(i,j+1);
      const left=offsetLine(line,d.W-inset),right=offsetLine(line,inset-d.W);
      const part:Part={...d,joint:true,line,ys,left,right,depth,cells:[],neighbours:new Set()};
      for(let n=1;n<line.length;n++){
        const [x,z]=line[n-1],dx=line[n][0]-x,dz=line[n][1]-z,len2=dx*dx+dz*dz||1;
        const y0=ys[n-1],y1=ys[n];
        part.cells.push({
          poly:[left[n-1],left[n],right[n],right[n-1]],
          lo:Math.min(y0,y1),hi:Math.max(y0,y1),
          at:(u,v)=>lerp(y0,y1,clamp(((u-x)*dx+(v-z)*dz)/len2,0,1))
        })
      }
      for(const end of [i,j]){
        const p=d.line[end],q=d.line[end===i?i+1:j-1];
        joints.get(key(d,end))?.push({part,start:end===i,angle:Math.atan2(q[1]-p[1],q[0]-p[0])})
      }
      pieces.push(part);i=j
    }
    parts.set(d.r,pieces)
  }
  for(const arms of joints.values()){
    arms.sort((a,c)=>a.angle-c.angle);
    for(let i=0;i<arms.length;i++){
      const a=arms[i],next=arms[(i+1)%arms.length];
      for(const arm of arms)a.part.neighbours.add(arm.part);
      // On the outside of a turn the slab ends leave a triangular hole.
      const gap=next.angle-a.angle+(i===arms.length-1?2*Math.PI:0);
      // A complete hairpin can extend into the next tile's margin. Its
      // outside corner belongs to the arm that starts the gap. Both tiles
      // see the same angles, but only one draws that arm.
      if(gap>=Math.PI-1e-8&&gap<2*Math.PI-1e-8&&!adjoining?.includes(a.part.r))
        corner(a,next,b,w,openings)
    }
  }
  // A small landing may lie entirely inside two wider walks. Its far
  // arm also has to clear the rail on the near side of the connection.
  for(const pieces of parts.values())for(const part of pieces)
    for(const next of part.neighbours)for(const peer of next.neighbours)part.neighbours.add(peer);
  return parts
}

function corner(a:Arm,c:Arm,b:Batcher,w:World,openings?:ReadonlyMap<Road,Pt[][]>){
  const i=a.start?0:a.part.line.length-1,j=c.start?0:c.part.line.length-1;
  const p=a.part.line[i],y=a.part.ys[i];
  const q=(a.start?a.part.left:a.part.right)[i],r=(c.start?c.part.right:c.part.left)[j];
  if(dist(q,r)<1e-5)return;
  const rim=([x,z]:Pt,W:number):Pt=>[lerp(p[0],x,W/(W-inset)),lerp(p[1],z,W/(W-inset))];
  const u=rim(q,a.part.W),v=rim(r,c.part.W);
  const vertex=(t:Pt,h:number)=>[t[0],y+h,t[1]];
  const top=vertex(p,.02),A=vertex(u,.02),B=vertex(v,.02);
  const bottom=vertex(p,-Math.min(a.part.depth,c.part.depth)),C=vertex(u,-a.part.depth),D=vertex(v,-c.part.depth);
  function face(points:number[][],mat:'granite'|'concrete',colour:number){
    const g=new BufferGeometry();
    g.setAttribute('position',new Float32BufferAttribute(points.flat(),3));
    g.computeVertexNormals();b.add(g,mat,colour)
  }
  if(Math.abs((u[0]-p[0])*(v[1]-p[1])-(u[1]-p[1])*(v[0]-p[0]))>1e-8){
    face([top,B,A],'granite',0xaaa294);
    // The shallow soffit meets the deep slab along a diagonal. Close
    // the remaining vertical triangle against the deeper radial edge.
    const faces=[bottom,C,D];
    if(a.part.depth>c.part.depth)faces.push(bottom,vertex(p,-a.part.depth),C);
    if(c.part.depth>a.part.depth)faces.push(bottom,D,vertex(p,-c.part.depth));
    face(faces,'concrete',0xa3a19b);
    const solid=a.part.r.solidDeck&&c.part.r.solidDeck;
    w.addSurface([p,u,v],y,undefined,solid?Math.min(a.part.depth,c.part.depth):undefined)
  }
  face([C,A,B,C,B,D],'concrete',0xa3a19b);
  // A boardwalk may enter through the outside corner itself. Its opening
  // must trim the connecting rail as well as the two straight runs.
  const cuts=[...openings?.get(a.part.r)??[],...openings?.get(c.part.r)??[]];
  const colour=a.part.r.pickets??c.part.r.pickets;
  if(cuts.length)trimGuard(b,w,q,r,y,y,colour,cuts,[],[0,1]);
  else guard(b,w,[q,r],[y,y],colour)
}

// Cut the actual offset rails at their intersections. Recomputing a normal
// after trimming a centreline displaces the guard at the next bend.
export function jointRails(part:Part,other:Pt[][],b:Batcher,w:World){
  const {left,right,ys,neighbours}=part;
  for(const line of [left,right])for(let i=1;i<line.length;i++){
    const a=line[i-1],c=line[i],lo=Math.min(ys[i-1],ys[i]),hi=Math.max(ys[i-1],ys[i]);
    const masks:Cell[]=[],ts=[0,1];
    for(const peer of neighbours)for(const [j,cell] of peer.cells.entries()){
      if(peer===part&&Math.abs(i-1-j)<=1)continue;
      if(lo>cell.hi+.55||hi<cell.lo-.55)continue;
      masks.push(cell);polygonCuts(a,c,cell.poly,ts)
    }
    trimGuard(b,w,a,c,ys[i-1],ys[i],part.r.pickets,other,masks,ts)
  }
}

function trimGuard(b:Batcher,w:World,a:Pt,c:Pt,y0:number,y1:number,colour:number|undefined,other:Pt[][],masks:Cell[],ts:number[]){
  for(const poly of other)polygonCuts(a,c,poly,ts);
  ts.sort((u,v)=>u-v);
  const point=(t:number):Pt=>[lerp(a[0],c[0],t),lerp(a[1],c[1],t)];
  const y=(t:number)=>lerp(y0,y1,t);
  for(let j=1;j<ts.length;j++){
    const u=ts[j-1],v=ts[j];
    if(v-u<1e-6)continue;
    const t=(u+v)/2,[x,z]=point(t);
    // Overlapping switchbacks can share an elevation range while
    // their floors at the rail are a metre apart.
    if(other.some(poly=>inPoly(x,z,poly)))continue;
    if(masks.some(cell=>inPoly(x,z,cell.poly)&&Math.abs(y(t)-cell.at(x,z))<=.55))continue;
    guard(b,w,[point(u),point(v)],[y(u),y(v)],colour)
  }
}

function guard(b:Batcher,w:World,[a,c]:Pt[],[y0,y1]:number[],colour?:number){
  const length=dist(a,c);
  if(length<.001)return;
  const pickets=colour!==undefined;
  for(const [height,radius] of pickets?[[1.1,.03],[.14,.012]]:[[1.1,.03],[.78,.012],[.46,.012],[.14,.012]])
    b.bar([a[0],y0+height,a[1]],[c[0],y1+height,c[1]],radius,'steel',colour??0xa9adaf,radius>.02?5:3);
  const n=Math.ceil(length/2),bars=pickets?Math.ceil(length/n/.16):1;
  for(let i=0;i<n*bars;i++){
    const t=i/(n*bars),x=lerp(a[0],c[0],t),z=lerp(a[1],c[1],t),y=lerp(y0,y1,t);
    if(i%bars&&pickets)b.bar([x,y+.14,z],[x,y+1.1,z],.016,'steel',colour,4);
    else b.bar([x,y,z],[x,y+1.1,z],.025,'steel',colour??0xb9bdc0,5)
  }
  w.addWall(a,c,Math.min(y0,y1)-.2,Math.max(y0,y1)+1.1,false)
}
