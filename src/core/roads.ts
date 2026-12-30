import * as T from 'three';
import {footbridgeJoints,jointRails} from './footbridges';
import {planPiers,type Pier,type PierSite} from './piers';
import type {RegionData,Road,Pt} from './types';
import type {Ground} from './ground';
import type {World} from './world';
import type {Batcher} from './batch';
import {along,offsetLine,lineLength,dist,clamp,lerp,segDist,box,inPoly} from './geo';
const FOOT=/^(footway|path|steps|pedestrian|cycleway|track|corridor|bridleway)$/;
export const isRoadDeck=(r:Road)=>!!r.bridge&&!FOOT.test(r.cls);
export type RoadDeck={r:Road;line:Pt[];ys:number[];W:number};
/** Generic bridges and flyovers, kerbs and road paint for a whole region. Hand-made bridges are passed in `skip`. */
interface RoadOptions{
  kerbs?:boolean;marks?:boolean;pierTile?:number;site?:PierSite;
  footHeight?:(x:number,z:number)=>number;
  joins?:ReadonlySet<string>;openings?:ReadonlyMap<Road,Pt[][]>;adjoining?:Road[]
}
export function buildRoads(d:RegionData,g:Ground,w:World,b:Batcher,skip:Set<string>,o:RoadOptions={}){
  const built=bridges(d,g,w,b,skip,o);
  if(o.marks!==false)markings(d,g,b);
  return built
}
/** Heights for every bridge way: ends that touch ground roads sit on the ground, the rest rise by layer, with gentle slopes. */
export function bridgeHeights(d:RegionData,g:Ground,skip:Set<string>=new Set()){
  const br=d.roads.filter(r=>r.bridge&&r.pts.length>1&&!skip.has(r.id)),k=(p:Pt)=>Math.round(p[0]*2)+','+Math.round(p[1]*2);
  // The island's data brings deck heights worked out for the whole road network, so tiles meet.
  if(br.length&&br.every(r=>r.y))return new Map(br.map(r=>[r.id+'|'+r.pts[0],{line:r.pts,ys:r.y!}]));
  const land=new Set<string>();for(const r of d.roads)if(!r.bridge&&!r.tunnel&&(r.layer??0)>=0)for(const p of r.pts)land.add(k(p));
  type N={y:number;fix:boolean;t:number;e:[N,number][]};const nodes=new Map<string,N>(),out=new Map<string,{line:Pt[];n:N[]}>();
  for(const r of br){const line:Pt[]=[r.pts[0]];for(let i=1;i<r.pts.length;i++){const a=r.pts[i-1],c=r.pts[i],m=Math.max(1,Math.ceil(dist(a,c)/8));for(let j=1;j<=m;j++)line.push([lerp(a[0],c[0],j/m),lerp(a[1],c[1],j/m)])}
    const ns=line.map(p=>{const id=k(p);let n=nodes.get(id);const gy=Math.max(1.6,g.height(p[0],p[1]));const over=g.shore(p[0],p[1])<0;const t=over?Math.max(gy+1.6,5.2):gy+5.6*Math.max(1,r.layer??1);if(!n){n={y:gy,fix:land.has(id),t,e:[]};nodes.set(id,n);if(!n.fix)n.y=t}return n});
    for(let i=1;i<ns.length;i++){const l=Math.max(1,dist(line[i-1],line[i]));ns[i-1].e.push([ns[i],l]);ns[i].e.push([ns[i-1],l])}out.set(r.id,{line,n:ns})}
  const foot=.075;for(let it=0;it<60;it++)for(const n of nodes.values())if(!n.fix){let hi=n.t;for(const[m,l]of n.e)hi=Math.min(hi,m.y+l*foot);n.y=hi}
  for(let it=0;it<6;it++)for(const n of nodes.values())if(!n.fix&&n.e.length>1)n.y=lerp(n.y,n.e.reduce((s,[m])=>s+m.y,0)/n.e.length,.6);
  return new Map([...out].map(([id,o])=>[id,{line:o.line,ys:o.n.map(n=>n.y)}]))}
function strip(line:Pt[],ys:number[],l:number,r:number,dy:number):T.BufferGeometry{
  return ribbon(offsetLine(line,l),offsetLine(line,r),ys,dy)
}
function ribbon(A:Pt[],B:Pt[],ys:number[],dy:number){
  const p:number[]=[];for(let i=1;i<A.length;i++){const a=A[i-1],c=A[i],e=B[i-1],f=B[i],y=ys[i-1]+dy,q=ys[i]+dy;p.push(a[0],y,a[1],e[0],y,e[1],f[0],q,f[1],a[0],y,a[1],f[0],q,f[1],c[0],q,c[1])}const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(p,3));g.computeVertexNormals();/* Which way it faces is the vote of all its triangles: the first can be squashed flat where a road is cut. */let up=0;{const n=g.attributes.normal.array as any;for(let i=1;i<n.length;i+=3)up+=n[i]}if(up<0){for(let i=0;i<p.length;i+=9)for(let j=0;j<3;j++){const t=p[i+3+j];p[i+3+j]=p[i+6+j];p[i+6+j]=t}g.setAttribute('position',new T.Float32BufferAttribute(p,3));g.computeVertexNormals()}return g}
function side(A:Pt[],ys:number[],y0:number,y1:number,flip:boolean){const p:number[]=[];for(let i=1;i<A.length;i++){const a=A[i-1],c=A[i],u=ys[i-1],v=ys[i];const q=[[a[0],u+y0,a[1]],[a[0],u+y1,a[1]],[c[0],v+y1,c[1]],[c[0],v+y0,c[1]]];for(const j of flip?[0,2,1,0,3,2]:[0,1,2,0,2,3])p.push(...q[j])}const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(p,3));g.computeVertexNormals();return g}
/** The underside between two offsets of a line, each with its own depth. Always faces down. */
function soffit(line:Pt[],ys:number[],l:number,dl:number,r:number,dr:number):T.BufferGeometry{const A=offsetLine(line,l),B=offsetLine(line,r),p:number[]=[];
  for(let i=1;i<line.length;i++){const a=[A[i-1][0],ys[i-1]+dl,A[i-1][1]],c=[A[i][0],ys[i]+dl,A[i][1]],e=[B[i-1][0],ys[i-1]+dr,B[i-1][1]],f=[B[i][0],ys[i]+dr,B[i][1]];
    const down=(u:number[],v:number[],w:number[])=>(v[2]-u[2])*(w[0]-u[0])-(v[0]-u[0])*(w[2]-u[2])<0;for(const t of[[a,e,f],[a,f,c]])p.push(...t[0],...(down(t[0],t[1],t[2])?[...t[1],...t[2]]:[...t[2],...t[1]]))}
  const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(p,3));g.computeVertexNormals();return g}
// At a mapped junction the same open intervals must be used by rail bars,
// posts, concrete parapets and their collision walls. The deck stays whole.
function railRuns(line:Pt[],ys:number[],edge:number,others:Pt[][]){
  const inner=offsetLine(line,edge),runs:{line:Pt[];ys:number[]}[]=[];
  let run:(typeof runs)[number]|undefined;
  for(let i=1;i<line.length;i++){
    const n=Math.max(1,Math.ceil(dist(inner[i-1],inner[i])/.2));
    const point=(p:Pt[],u:number):Pt=>[lerp(p[i-1][0],p[i][0],u),lerp(p[i-1][1],p[i][1],u)];
    const push=(r:(typeof runs)[number],u:number)=>{r.line.push(point(line,u));r.ys.push(lerp(ys[i-1],ys[i],u))};
    for(let j=0;j<n;j++){
      const [x,z]=point(inner,(j+.5)/n);
      if(others.some(poly=>inPoly(x,z,poly))){
        if(run){if(j)push(run,j/n);run=undefined}
      }else if(!run){
        run={line:[],ys:[]};runs.push(run);push(run,j/n)
      }
    }
    if(run)push(run,1)
  }
  return runs
}
export function bridgeTop(b:Batcher,r:Road,line:Pt[],ys:number[],joint=false){
  const foot=FOOT.test(r.cls),W=((r.width||(foot?3:7))+(foot?.6:1.6))/2;
  // Match the paving on tight bends. Rectangular spans miss the
  // outside of a short return and overlap the next tread on a spiral.
  const fitBends=(joint||r.cls==='steps')&&line.length>2&&line.some((p,i)=>i>0&&dist(p,line[i-1])<W);
  const tint=r.deckTint??(foot?0xaaa294:0x73716b);
  if(fitBends){
    b.add(strip(line,ys,-W,0,.02),'granite',tint);
    b.add(strip(line,ys,0,W,.02),'granite',tint)
  }else b.add(strip(line,ys,-W,W,.02),foot?'granite':'concrete',tint);
  return {foot,W,fitBends}
}
// Close the slab at an exposed end. A cut through a tile or a shared
// vertex with another span is a continuation, including hand-built spans.
function exposedEnds(roads:Road[],tile?:number){
  const seen=new Set<string>(),ends=new Set<string>();
  for(const r of roads)if(r.bridge&&r.pts.length>1){
    for(let i=0;i<r.pts.length;i++){
      const p=r.pts[i],k=String(p);
      if(seen.has(k))ends.delete(k);
      else if((i===0||i===r.pts.length-1)&&(!tile||p.every(c=>c>0&&c<tile)))ends.add(k);
      seen.add(k)
    }
  }
  return ends
}
function endFace(a:Pt,c:Pt,y:number,width:number,depth:number,base:number){
  const length=dist(a,c)||1,nx=-(c[1]-a[1])/length,nz=(c[0]-a[0])/length;
  const point=(w:number,h:number)=>[a[0]+nx*w,y+h,a[1]+nz*w];
  const rim=[point(-width,.02),point(-width,-depth)];
  if(base<width)rim.push(point(-base,-1.3),point(base,-1.3));
  rim.push(point(width,-depth),point(width,.02));
  const p:number[]=[];
  for(let i=2;i<rim.length;i++)p.push(...rim[0],...rim[i-1],...rim[i]);
  const g=new T.BufferGeometry();
  g.setAttribute('position',new T.Float32BufferAttribute(p,3));
  g.computeVertexNormals();
  return g
}
function bridges(d:RegionData,g:Ground,w:World,b:Batcher,skip:Set<string>,{pierTile:tile,site,joins,openings,adjoining,footHeight}:RoadOptions){
  const hs=bridgeHeights(d,g,skip);
  const footways:Pick<RoadDeck,'line'|'ys'|'W'>[]=[];
  const ends=hs.size?exposedEnds(d.roads,tile):new Set<string>();
  const plan=d.roads.some(r=>isRoadDeck(r)&&!skip.has(r.id))?
    planPiers(d,site??g,tile):undefined;
  const joined=joins?d.roads.flatMap(r=>{
    if(!joins.has(r.id)||!r.bridge||!r.y||skip.has(r.id))return [];
    const w=(r.width+(FOOT.test(r.cls) ? .6 : 1.6))/2;
    return [{r,ys:r.y,poly:[...offsetLine(r.pts,w),...offsetLine(r.pts,-w).reverse()]}]
  }):[];
  // Every road deck, so that ways lying side by side become one carriageway: no parapet stands where another deck goes on beyond it.
  const all=d.roads.flatMap(r=>{const h=hs.get(r.id)??hs.get(r.id+'|'+r.pts[0]);if(!h||FOOT.test(r.cls))return[];const W=((r.width||7)+1.6)/2,q=h.line.reduce((q,p)=>[Math.min(q[0],p[0]),Math.min(q[1],p[1]),Math.max(q[2],p[0]),Math.max(q[3],p[1])],[1e9,1e9,-1e9,-1e9]);return[{r,W,...h,q}]});
  const covered=(self:Road,x:number,z:number,y:number)=>all.some(o=>o.r!==self&&x>o.q[0]-o.W&&x<o.q[2]+o.W&&z>o.q[1]-o.W&&z<o.q[3]+o.W&&o.line.some((p,i)=>i>0&&segDist(x,z,o.line[i-1],p)<o.W-.1)&&Math.abs(nearY(o.line,o.ys,x,z)-y)<1.3);
  /** Precast parapet along one side, in 6 m units each its own shade, with a steel rail on top. */
  const parapet=(r:Road,line:Pt[],ys:number[],W:number,s:number)=>{
    // Split all edges at the same fraction of each span. Offsetting short
    // panels separately leaves a wedge of daylight at every outside turn.
    const sections=line.map((p,i)=>i?Math.max(1,Math.ceil(dist(line[i-1],p)/6)):1);
    const edge=(offset:number)=>{
      const points=offsetLine(line,s*offset),out:Pt[]=[points[0]];
      for(let i=1;i<points.length;i++){
        const [a,b]=points[i-1],[c,d]=points[i];
        for(let j=1;j<=sections[i];j++)out.push([lerp(a,c,j/sections[i]),lerp(b,d,j/sections[i])])
      }
      return out
    };
    const Y=[ys[0]];
    for(let i=1;i<ys.length;i++)for(let j=1;j<=sections[i];j++)Y.push(lerp(ys[i-1],ys[i],j/sections[i]));
    const L=edge(0),out=offsetLine(L,s*(W+.35)),O=edge(W-.2);
    const keep=(i:number)=>!covered(r,(out[i-1][0]+out[i][0])/2,(out[i-1][1]+out[i][1])/2,(Y[i-1]+Y[i])/2);
    const outside=edge(W),inside=edge(W-.4),lip=edge(W+.06),rim=edge(W-.46);
    let first=0;
    for(let i=1;i<L.length;i++){
      if(!keep(i)){first=i;continue}
      const a=O[first],e=O[i];
      if(dist(a,e)<.05)continue;
      const y=[Y[first],Y[i]],ends=(p:Pt[])=>[p[first],p[i]];
      const k=.93+.13*(Math.abs(Math.sin(L[i][0]*12.9898+L[i][1]*78.233))*43758.5453%1);
      const t=(c:number)=>new T.Color(c).multiplyScalar(k);
      b.add(side(ends(outside),y,-.02,.86,s>0),'concrete',t(0xa19d93));
      b.add(side(ends(inside),y,0,.86,s<0),'concrete',t(0xa8a49a));
      b.add(ribbon(ends(rim),ends(lip),y,.9),'concrete',t(0xaaa69c));
      b.add(side(ends(lip),y,.8,.9,s>0),'concrete',t(0x8f8b82));
      const h=Math.atan2(e[0]-a[0],-(e[1]-a[1]));b.box(.46,.94,.05,'concrete',0x4f4d48,{x:e[0],z:e[1],y:y[1]-.02,h});b.bar([a[0],y[0]+1.32,a[1]],[e[0],y[1]+1.32,e[1]],.05,'metal',0x9ba0a1,5);b.bar([a[0],y[0]+1.1,a[1]],[e[0],y[1]+1.1,e[1]],.03,'metal',0x9ba0a1,4);for(let q=.5;q<3;q++){const u=q/3;b.box(.07,.45,.12,'metal',0x8f9495,{x:lerp(a[0],e[0],u),z:lerp(a[1],e[1],u),y:lerp(y[0],y[1],u)+.88,h})}
      first=i
    }
  };
  const built=d.roads.flatMap(r=>{
    const h=hs.get(r.id)??hs.get(r.id+'|'+r.pts[0]);
    return h?[{r,...h,joint:false as const}]:[]
  });
  const walks:RoadDeck[]=built.filter(h=>FOOT.test(h.r.cls)&&!joins?.has(h.r.id))
    .map(({r,line,ys})=>({r,line,ys,W:((r.width||3)+.6)/2}));
  // The neighbouring tile draws its own decks. Both need the complete
  // junction to place the rail ends and keep vegetation off the landing.
  for(const r of adjoining??[])if(r.y&&r.pts.length>1){
    const walk={r,line:r.pts,ys:r.y,W:((r.width||3)+.6)/2};
    walks.push(walk)
  }
  const joints=footbridgeJoints(walks,b,w,adjoining,openings);
  if(adjoining?.length)for(const {r,line,ys,W} of walks)
    if(adjoining.includes(r))footways.push({line,ys,W});
  for(const deck of built)for(const h of joints.get(deck.r)??[deck]){
    const {r,line,ys}=h,{foot,W,fitBends}=bridgeTop(b,r,line,ys,h.joint),col=foot?0xa3a19b:0x969590,long=lineLength(line);
    const D=h.joint?h.depth:clamp(long/26,.28,.9);
    // Footbridges are flat slabs. Road decks are box girders: thin wings that slope in to a deeper middle.
    const q=foot?W:W>3?.56*W:W*.8;
    if(foot)b.add(soffit(line,ys,-W,-D,W,-D),'concrete',col);else{for(const s of[-1,1])b.add(soffit(line,ys,s*W,-.5,s*q,-1.3),'concrete',col);b.add(soffit(line,ys,-q,-1.3,q,-1.3),'concrete',0x8a8a87)}
    for(const i of [0,line.length-1])if(ends.has(String(line[i])))
      b.add(endFace(line[i],line[i?i-1:1],ys[i],W,foot?D:.5,q),'concrete',col);
    const others=joins?.has(r.id)?joined.filter(o=>o.r!==r&&o.r.pts.some(([x,z],i)=>
      line.some((p,j)=>p[0]===x&&p[1]===z&&ys[j]===o.ys[i]))).map(o=>o.poly):openings?.get(r)??[];
    if(h.joint)jointRails(h,others,b,w);
    for(const s of[-1,1]){
      b.add(side(offsetLine(line,s*W),ys,foot?-D:-.5,.02,s>0),'concrete',col);
      if(h.joint)continue;
      // Most short links are flush thresholds. A short span over a drain
      // can still drop several metres. Test each side just outside the slab.
      if(long<=5){
        if(!foot||!footHeight)continue;
        const edge=offsetLine(line,s*(W+.1));
        if(!edge.some(([x,z],i)=>{
          if(!i)return false;
          const [a,c]=edge[i-1];
          const samples=Math.ceil(Math.hypot(a-x,c-z)/.5);
          for(let n=0;n<samples;n++){
            const t=(n+.5)/samples;
            if(lerp(ys[i-1],ys[i],t)-footHeight(lerp(a,x,t),lerp(c,z,t))>.55)return true;
          }
          return false
        }))continue
      }
      const runs=others.length?railRuns(line,ys,s*(W-.12),others):[h];
      for(const {line,ys} of runs){
        const inner=offsetLine(line,s*(W-.12));
        if(foot){for(let i=1;i<line.length;i++)for(const[h,q]of[[1.1,.03],[.78,.012],[.46,.012],[.14,.012]])b.bar([inner[i-1][0],ys[i-1]+h,inner[i-1][1]],[inner[i][0],ys[i]+h,inner[i][1]],q,'steel',0xa9adaf,q>.02?5:3);for(const p of along(inner,2)){let y=nearY(line,ys,p.x,p.z);b.bar([p.x,y,p.z],[p.x,y+1.1,p.z],.025,'steel',0xb9bdc0,5)}}
        else parapet(r,line,ys,W,s);
        for(let i=1;i<inner.length;i++)if(foot||!covered(r,(inner[i-1][0]+inner[i][0])/2,(inner[i-1][1]+inner[i][1])/2,(ys[i-1]+ys[i])/2))w.addWall(inner[i-1],inner[i],Math.min(ys[i-1],ys[i])-.2,Math.max(ys[i-1],ys[i])+1.1,false)
      }
    }
    const bends=line.length>2&&(foot||r.pavedBends)?(fitBends?'split':'corners'):undefined;
    w.addStrip(line,2*W,ys,r.solidDeck?D:undefined,bends);
    if(foot)footways.push({line,ys,W});
    if(!foot&&plan)for(const pier of plan(r,line,W,(x,z)=>nearY(line,ys,x,z)))support(pier,W,b,w,site??g)
  }
  return {paved:all,footways}
}
function support({at:p,y,radius:c,legs}:Pier,W:number,b:Batcher,w:World,g:PierSite){
  const h=p.h,cos=Math.cos(h),sin=Math.sin(h);
  const left=Math.min(-W*.525,...legs.map(l=>l.offset-1.4*c));
  const right=Math.max(W*.525,...legs.map(l=>l.offset+1.4*c));
  const mid=(left+right)/2;
  // Integrate a crossbeam over a live carriageway into the girder to preserve headroom.
  const shifted=legs.some(l=>l.offset!==0),cap=y-(shifted?1.31:2.15);
  b.box(right-left,shifted ? .76 : .85,c*1.9,'concrete',0x9b978e,{x:p.x+cos*mid,z:p.z+sin*mid,y:cap,h});
  if(!shifted)for(const e of [-.36,.36])b.box(.7,.14,.6,'metal',0x3a3c3d,{x:p.x+cos*e*W,z:p.z+sin*e*W,y:y-1.38,h});
  for(const {x,z,foot} of legs){
    // Check the full base only after choosing the shaft. On a bank the downhill
    // edge can hang in the air even with the centre sunk below grade.
    let base=foot;
    const outline:Pt[]=[];
    for(let i=0;i<18;i++){
      const t=i*Math.PI/9,a=Math.sin(t)*1.35*c*1.04,v=Math.cos(t)*.85*c*1.04;
      const u=x+cos*a-sin*v,r=z+sin*a+cos*v;
      outline.push([u,r]);
      base=Math.min(base,g.shore(u,r)<0?-3:g.height(u,r))
    }
    const bottom=base-.45,H=cap+.06-bottom;
    b.add(new T.CylinderGeometry(1,1.04,H,18),'concrete',0x938f86,{x,z,y:bottom+H/2,h,s:[c*1.35,1,c*.85]});
    b.add(new T.CylinderGeometry(1.3,.98,.55,18),'concrete',0x98948b,{x,z,y:cap-.15,h,s:[c*1.5,1,c*.95]});
    w.addPoly(outline,bottom,cap)
  }
}
export function nearY(line:Pt[],ys:number[],x:number,z:number){let best=1e9,y=ys[0];for(let i=1;i<line.length;i++){const D=segDist(x,z,line[i-1],line[i]);if(D<best){best=D;const l=dist(line[i-1],line[i])||1;y=lerp(ys[i-1],ys[i],clamp(((x-line[i-1][0])*(line[i][0]-line[i-1][0])+(z-line[i-1][1])*(line[i][1]-line[i-1][1]))/l/l,0,1))}}return y}
/** Kerbs, double yellow lines, lane dashes and zebra crossings, the way they are painted in Singapore. */
function markings(d:RegionData,g:Ground,b:Batcher){
  const paint=new T.MeshStandardMaterial({vertexColors:true,roughness:.75,polygonOffset:true,polygonOffsetFactor:-2,polygonOffsetUnits:-4});paint.name='roadpaint';
  const cars=d.roads.filter(r=>!FOOT.test(r.cls)&&!r.tunnel&&!r.bridge&&r.pts.length>1&&(r.layer??0)>=0&&r.width>=5&&r.cls!=='service'&&r.cls!=='raceway');
  const cell=40,grid=new Map<string,Road[]>();for(const r of cars){const x=box(r.pts);for(let i=Math.floor((x.x0-9)/cell);i<=Math.floor((x.x1+9)/cell);i++)for(let j=Math.floor((x.z0-9)/cell);j<=Math.floor((x.z1+9)/cell);j++){const k=i+','+j;(grid.get(k)??grid.set(k,[]).get(k)!).push(r)}}
  const inOther=(x:number,z:number,me:Road,pad:number)=>(grid.get(Math.floor(x/cell)+','+Math.floor(z/cell))??[]).some(r=>r!==me&&r.pts.some((p,i)=>i>0&&segDist(x,z,r.pts[i-1],p)<r.width/2+pad));
  const y=(x:number,z:number)=>g.height(x,z)+.025;
  const quad=(x:number,z:number,h:number,wd:number,l:number,c:number)=>{const q=new T.PlaneGeometry(wd,l).rotateX(-Math.PI/2);b.add(q,paint,c,{x,y:y(x,z),z,h},{cast:false})};
  for(const r of cars){const L=lineLength(r.pts),W=r.width/2;if(L<8)continue;
    for(const s of[-1,1]){for(const p of along(offsetLine(r.pts,s*(W+.12)),3,1.5)){if(inOther(p.x,p.z,r,.2)||g.shore(p.x,p.z)<1)continue;b.box(.24,.17,3.06,'granite',0xa8a59d,{x:p.x,y:g.height(p.x,p.z)-.03,z:p.z,h:p.h},)}
      for(const o of[.45,.65])for(const p of along(offsetLine(r.pts,s*(W-o)),3,1.5))if(!inOther(p.x,p.z,r,.1))quad(p.x,p.z,p.h,.1,3.02,0xd9a520)}
    const n=r.lanes??Math.max(1,Math.round(r.width/3.4));for(let i=1;i<n;i++){const mid=!r.oneway&&i===Math.floor(n/2)&&n>1;for(const p of along(offsetLine(r.pts,-W+i*2*W/n),mid?3:8,3))if(!inOther(p.x,p.z,r,0))quad(p.x,p.z,p.h,.12,mid?3:2.8,0xe8e6de)}}
  for(const p of d.points)if(p.kind==='crossing'&&/zebra|uncontrolled|marked/.test(JSON.stringify(p.tags)+'')){const r=(grid.get(Math.floor(p.x/cell)+','+Math.floor(p.z/cell))??[]).find(q=>q.pts.some((v,i)=>i>0&&segDist(p.x,p.z,q.pts[i-1],v)<1.5));if(!r)continue;const i=r.pts.findIndex((v,j)=>j>0&&segDist(p.x,p.z,r.pts[j-1],v)<1.5),a=r.pts[i-1],c=r.pts[i],h=Math.atan2(c[0]-a[0],-(c[1]-a[1]));const nx=Math.cos(h),nz=Math.sin(h);for(let o=-r.width/2+.4;o<r.width/2;o+=1)quad(p.x+nx*o,p.z+nz*o,h,.5,3,0xecebe4)}
}
