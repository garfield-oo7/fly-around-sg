import {along,dist,inPoly,segDist} from '../core/geo';
import {prism,type Batcher} from '../core/batch';
import type {GlowList} from '../core/glow';
import type {Pt,RegionData} from '../core/types';
import type {World} from '../core/world';
import type {Soil} from '../kit/soil';
import {Pen,type V} from './pen';

const entrances=[['w47286992',10.96],['w533635595',11.17],['w533635594',11.11]] as const;
export const floatingPlatform={id:'w721902735',y:11.35};
type DockWorld=Pick<World,'addSurface'|'addStrip'|'addWall'>;

/** Reservoir pier decks and their approach paths.
 * The tile with the complete pier owns both ends, including the overhang into its neighbour. */
export function reservoirDocks(i:number,j:number,d:RegionData,b:Batcher,w:DockWorld,lights?:GlowList){
  if((i===-5&&j===-39)||((i===-17||i===-22)&&j===16)||(i===-21&&j===15))return coastalPiers(i,j,d,b,w);
  if((i===-5&&j===15)||(i===-2&&(j===12||j===13))||((i===-1||i===0)&&j===13))return southernDocks(i,j,d,b,w);
  if(i===14&&j===-13)return bedok(b,w);
  if(i===-21&&j===-3)return lookoutJetty(d,b,w);
  if(i===14&&j===-12)return floatingWalk(d,b,w,lights);
  if(i===-5&&(j===-28||j===-27)){
    const p=d.areas.find(a=>a.id==='w1093320720'&&a.kind==='pier');
    if(p)yishun(j,p.poly,d,b,w);
    return
  }
  const seletar=(i===-14||i===-13)&&j===-26;
  if(!seletar&&!(i===-7&&j===-19))return;
  // Allow 45–50 cm of freeboard over the two mapped water levels.
  const y=seletar?27.75:16,pen=new Pen();
  const pile=(x:number,z:number,top:number)=>pen.use('concrete',0xa8a49a).box(x,y-2.5,z,.24,top-y+2.5,.24);
  // A ramp follows the mapped footway to the near edge of the deck.
  const ramp=(x:number,z:number,h:number,X:number,Z:number)=>{
    const p:Pt=[x-i*512,z-j*512],q:Pt=[X-i*512,Z-j*512];
    pen.use('timber',0x887966).beam([p[0],h,p[1]],[q[0],y,q[1]],2.2,.38);
    w.addStrip([p,q],2.2,[h,y]);
    const dx=X-x,dz=Z-z,L=Math.hypot(dx,dz);
    for(let s=2;s<L;s+=4)for(const side of [-.8,.8]){
      pile(p[0]+(s*dx-side*dz)/L,p[1]+(s*dz+side*dx)/L,h+(y-h)*s/L-.37)
    }
  };
  for(const a of d.areas){
    if(a.kind!=='pier')continue;
    switch(a.id){
      case 'w262200777':ramp(-7066.8,-13282.1,27.36,-7060.25,-13287.92);break;
      case 'w380599761':
        // Mandai Boardwalk crosses at the Boat Plaza entrance.
        ramp(-7082.76,-12822.98,26.66,-7082.21,-12814.66);
        ramp(-7081.58,-12805.02,27.25,-7082,-12811.55);break;
      case 'w246273900':
        ramp(-6612.8,-13002.5,26.9,-6613.41,-12997.2);
        ramp(-6614.4,-12988.3,27.04,-6613.57,-12995.8);break;
      case 'w585918879':ramp(-3342.61,-9437,16.45,-3364.3,-9408.1);break;
      case 'w585918881':ramp(-3357.36,-9443.8,16.32,-3366.55,-9434.65);break;
      default:continue
    }
    b.add(prism(a.poly,y-.6,y,a.holes),'timber',0x82715f);
    w.addSurface(a.poly,y,a.holes);
    // The shore falls away below the landward end of the jetty.
    for(const [x,z] of a.poly)pile(x,z,y-.59)
  }
  pen.flush(b)
}

/** West Coast Park's lookout jetty off the promenade, OpenStreetMap way 447794963. Photos in a guide of 2024 (littledayout.com) show a deck level with
    the top of the sea wall, with a rail, on one column near the far end. Sizes and height are judged. */
function lookoutPlan(d:RegionData){
  const p=d.areas.find(a=>a.id==='w447794963'&&a.kind==='pier')?.poly;
  if(p?.length!==4)return;
  // Corners run from the far end to the bank and back. The deck reaches 3 m into the bank, past the strip of shore where nobody can stand.
  const [farB,nearB,nearA,farA]=p,y=2.75,L=dist(farB,nearB),ux=(farB[0]-nearB[0])/L,uz=(farB[1]-nearB[1])/L;
  const back=([x,z]:Pt):Pt=>[x-ux*3,z-uz*3],deck=[farB,back(nearB),back(nearA),farA];
  const mid=(s:number):Pt=>[(farA[0]+farB[0])/2-ux*s,(farA[1]+farB[1])/2-uz*s];
  return {farB,nearB,nearA,farA,deck,y,L,ux,uz,mid}
}
function lookoutJetty(d:RegionData,b:Batcher,w:DockWorld){
  const plan=lookoutPlan(d);if(!plan)return;
  const {farB,nearB,nearA,farA,deck,y,L,ux,uz,mid}=plan,pen=new Pen();
  b.add(prism(deck,y-.4,y),'concrete',0xaaa294);
  w.addSurface(deck,y,undefined,.4);
  const [cx,cz]=mid(2.5);
  pen.use('concrete',0x8f897d).pole(cx,-3,cz,y+2.6,.45,.45,12);
  // Set in from the edge, along both sides and across the far end.
  const inset=([x,z]:Pt,end:number):Pt=>{const m=mid(end?0:L),t=.12/dist([x,z],m);return[x+(m[0]-x)*t-ux*end,z+(m[1]-z)*t-uz*end]};
  const rail=[inset(nearB,0),inset(farB,.12),inset(farA,.12),inset(nearA,0)];
  for(let k=1;k<4;k++){
    const a=rail[k-1],e=rail[k],n=Math.ceil(dist(a,e)/2),at=(t:number,h:number):V=>[a[0]+(e[0]-a[0])*t,y+h,a[1]+(e[1]-a[1])*t];
    pen.use('steel',0xa9adaf,false);
    for(const [h,r] of [[1.1,.03],[.78,.012],[.46,.012],[.14,.012]])pen.bar(at(0,h),at(1,h),r);
    for(let q=k>1?1:0;q<=n;q++)pen.bar(at(q/n,0),at(q/n,1.1),.025);
    w.addWall(a,e,y-.2,y+1.1,false)
  }
  pen.flush(b)
}

// Bedok's floating walk is mapped as a plaza. The water covers its ground paint.
function floatingWalk(d:RegionData,b:Batcher,w:DockWorld,lights?:GlowList){
  const deck=d.areas.find(a=>a.id===floatingPlatform.id);
  if(!deck)return;
  const {poly,holes}=deck,{y}=floatingPlatform,pen=new Pen();
  b.add(prism(poly,y-.55,y,holes),'timber',0x916e53);
  w.addSurface(poly,y,holes);
  // The shore mask cuts through all three entrances. Carry each ramp five metres
  // up the mapped footway to its bank height. Leave the connecting edge open.
  const mouths=new Set<number>();
  for(const [id,h] of entrances){
    const path=d.roads.find(r=>r.id===id);
    if(!path||path.pts.length<2)continue;
    const [p,q]=path.pts,l=dist(p,q);
    if(!l)continue;
    const at=(t:number):Pt=>[p[0]+(q[0]-p[0])*t/l,p[1]+(q[1]-p[1])*t/l];
    const a=at(5),e=at(-.25),width=path.width||2.5;
    pen.use('timber',0x95785e).beam([a[0],h,a[1]],[e[0],y-.01,e[1]],width,.32);
    w.addStrip([a,e],width,[h,y-.01]);
    mouths.add(poly.findIndex((v,k)=>segDist(...p,v,poly[(k+1)%poly.length])<.15))
  }
  // Timber cap and cables around the pontoon, aluminium trusses on the gangways.
  let nextLamp=5,lamp=0;
  for(let k=0;k<poly.length;k++){
    if(mouths.has(k))continue;
    const a=poly[k],e=poly[(k+1)%poly.length],l=dist(a,e);
    if(!l)continue;
    const truss=mouths.has((k+poly.length-1)%poly.length)||mouths.has((k+1)%poly.length);
    const at=(t:number,h:number):V=>[a[0]+(e[0]-a[0])*t,y+h,a[1]+(e[1]-a[1])*t];
    w.addWall(a,e,y-.1,y+1.08,false);
    pen.use('steel',0xadb4b4).beam(at(0,.13),at(1,.13),.11,.09);
    if(!truss){
      pen.use('steel',0xaeb3b0,false);
      for(let i=1;i<=6;i++)pen.bar(at(0,.14+i*.125),at(1,.14+i*.125),.012,.012,4);
      pen.use('timber',0x70513e)
    }
    pen.beam(at(0,1.08),at(1,1.08),.13,.09);
    const n=Math.ceil(l/1.65),h=Math.atan2(e[1]-a[1],e[0]-a[0]);
    for(let i=0;i<n;i++){
      const [x,,z]=at(i/n,0);
      pen.box(x,y,z,.1,1.01,.1,h);
      if(truss)pen.beam(at(i/n,i%2?.14:1.04),at((i+1)/n,i%2?1.04:.14),.065,.07)
    }
    if(mouths.has((k+1)%poly.length))pen.box(e[0],y,e[1],.1,1.01,.1,h);
    // Only the long, lake-facing edge has path lights.
    if(!truss&&a[0]-e[0]>Math.abs(a[1]-e[1])){
      for(;nextLamp<l;nextLamp+=17){
        const [x,,z]=at(nextLamp/l,0);
        pen.use('steel',0x899396).pole(x,y,z,3.22,.082,.054);
        pen.use('emissive',0xffe6bb,false).pole(x,y+3.22,z,.18,.08,.32,10);
        pen.use('steel',0x8c9295).pole(x,y+3.4,z,.09,.35,.26,10);
        lights?.add(x,z,8,0xffdeae,.85)
        if(lamp++%5===0){
          // Lifebuoy hung on the walkway side of the rail.
          const ring=(j:number):V=>{
            const u=.29*Math.cos(j*Math.PI/8);
            return [x+u*Math.cos(h)+.13*Math.sin(h),y+.65+.29*Math.sin(j*Math.PI/8),z+u*Math.sin(h)-.13*Math.cos(h)]
          };
          pen.bar([x,y+.97,z],ring(4),.025);
          for(let j=0;j<16;j++)pen.use('plastic',j%4?0xee5818:0xfff1d5).bar(ring(j),ring(j+1),.058)
        }
      }
      nextLamp-=l
    }
  }
  pen.flush(b)
}

export function clearDockApron(i:number,j:number,d:RegionData,soil:Soil,height:(x:number,z:number)=>number){
  // The bank planting follows the water's edge, even under the concrete landing.
  if(i===-21&&j===-3){
    const plan=lookoutPlan(d);if(!plan)return;
    const {mid,y,L,farA,farB}=plan;
    (soil.walks??=[]).push({line:[mid(0),mid(L+3)],ys:[y,y],W:dist(farA,farB)/2});
    return
  }
  // The next tile owns Bedok's west landing. This tile still needs its approach clear.
  const west=i===13&&j===-13;
  if(!west&&!(i===14&&j===-12))return;
  for(const r of d.roads){
    const entrance=entrances.find(([id])=>r.id===id);
    if(west?r.id!=='w1561710062':!entrance)continue;
    // Follow the bank closely so a high canopy can still shade the path.
    const pts=west?r.pts.slice(-2):r.pts,line:Pt[]=[],ys:number[]=[];
    for(let k=1;k<pts.length;k++){
      const a=pts[k-1],b=pts[k],l=dist(a,b),n=Math.ceil(l/2);
      for(let j=k===1?0:1;j<=n&&l;j++){
        const x=a[0]+(b[0]-a[0])*j/n,z=a[1]+(b[1]-a[1])*j/n,s=l*j/n;
        const deck=west?10.75+.75*Math.min(1,s/6.5):
          k===1&&s<=5?entrance![1]+(floatingPlatform.y-.01-entrance![1])*(5-s)/5.25:-Infinity;
        line.push([x,z]);ys.push(Math.max(height(x,z),deck))
      }
    }
    (soil.walks??=[]).push({line,ys,W:west?2:(r.width||2.5)/2})
  }
}

// Bedok Reservoir west bank, w1561710062. Only tile 14 has both the bend and the tip.
function bedok(b:Batcher,w:DockWorld){
  const pen=new Pen(),h=Math.atan2(34.4,12.9),dx=Math.sin(h),dz=-Math.cos(h);
  const at=(s:number,u=0):Pt=>[-15.8+dx*s-dz*u,386.2+dz*s+dx*u];
  const tip=Math.hypot(34.4,12.9),neck=tip-19,gate=6.5,y=11.5;
  const point=(s:number,u:number,t:number):V=>{const [x,z]=at(s,u);return[x,t,z]};
  // Paved apron climbs from the path to the closed gate. The public walk ends here.
  // Match the 30 cm end allowance of World.addStrip at the foot of the slope.
  pen.use('concrete',0xbebbb4).beam(point(-.3,0,10.75),point(0,0,10.75),4,1.25);
  pen.beam(point(0,0,10.75),point(gate,0,y),4,1.25);
  w.addStrip([at(0),at(gate)],4,[10.75,y]);
  const deck=[at(gate,-2),at(neck,-2),at(neck,-4),at(tip,-4),
    at(tip,4),at(neck,4),at(neck,2),at(gate,2)];
  b.add(prism(deck,y-.4,y),'timber',0x925844);
  w.addSurface(deck,y);
  for(const side of [-1,1]){
    for(const s of [gate,gate+5,neck-.5,neck+1,neck+7,neck+13,tip-1]){
      const [x,z]=at(s,side*(s<neck?1.6:3.5));
      pen.use('concrete',0x928e85).box(x,y-3,z,.28,2.6,.28,h)
    }
    const u=1.93*side;
    pen.use('steel',0xe3e4de);
    for(const r of [.38,.73,1.08])pen.bar(point(gate,u,y+r),point(neck,u,y+r),.035);
    for(let k=1;k<=5;k++){
      const [x,z]=at(gate+(neck-gate)*k/5,u);
      pen.box(x,y,z,.08,1.08,.08,h)
    }
    w.addWall(at(gate,u),at(neck,u),y,y+1.08,false);
    pen.use('steel',0x303637);
    for(const r of [.08,1.64])pen.beam(point(gate,side*.025,y+r),point(gate,u,y+r),.1,.08);
    const [x,z]=at(gate,u);
    pen.box(x,y,z,.13,1.68,.13,h);
    for(let k=0;k<12;k++){
      const [x,z]=at(gate,side*(.065+1.865*k/12));
      pen.box(x,y+.08,z,k===0?.08:.035,1.48,.07,h)
    }
  }
  w.addWall(at(gate,-2),at(gate,2),y-.2,y+1.64);
  pen.flush(b)
}

// Each pier crosses at most one grid line. Discard the 24 m survey margin at that line.
function cut(p:Pt[],k:number,edge:number){
  const q:Pt[]=[];
  for(let i=0;i<p.length;i++){
    const a=p[i],b=p[(i+1)%p.length],inA=edge?a[k]<=edge:a[k]>=edge,inB=edge?b[k]<=edge:b[k]>=edge;
    if(inA)q.push(a);
    if(inA!==inB){
      const t=(edge-a[k])/(b[k]-a[k]);
      // The source rounds each end of a clipped segment to decimetres independently.
      const hit:Pt=[a[0]+t*(b[0]-a[0]),a[1]+t*(b[1]-a[1])];
      hit[k]=edge;hit[1-k]=Math.round(hit[1-k]*4)/4;
      q.push(hit)
    }
  }
  return q
}

function yishun(j:number,outline:Pt[],d:RegionData,b:Batcher,w:Pick<World,'addSurface'|'addWall'>){
  const pen=new Pen(),y=2.02;
  const guard=([x,z]:Pt,[u,v]:Pt,y:number,h=y)=>{
    const steps=Math.ceil(Math.hypot(u-x,v-z)/2.3);
    if(!steps)return;
    w.addWall([x,z],[u,v],Math.min(y,h)-.1,Math.max(y,h)+1.05,false);
    pen.use('steel',0x899193);
    for(const r of [.4,.73,1.05])pen.bar([x,y+r,z],[u,h+r,v],r===1.05?.04:.022);
    for(let k=0;k<=steps;k++){
      const t=k/steps;
      pen.box(x+t*(u-x),y+t*(h-y),z+t*(v-z),.075,1.05,.075)
    }
  };
  let ring=cut(outline,1,j===-28?512:0);
  if(j===-28)ring=ring.map(([x,z])=>z<460?[x+.5,z-1.8]:[x,z]);
  b.prism(ring,y-.48,y,'timber',0x90816a);
  w.addSurface(ring,y);
  let nextLight=9;
  for(let k=0;k<ring.length;k++){
    const a=ring[k],c=ring[(k+1)%ring.length];
    if(a[1]===c[1]&&(a[1]===0||a[1]===512))continue;
    if(j===-28&&a[1]<460&&c[1]<460)continue;
    guard(a,c,y);
    const len=Math.hypot(c[0]-a[0],c[1]-a[1]);
    for(;nextLight<len;nextLight+=18){
      const t=nextLight/len;
      pen.use('emissive',0xffdfaa,false).box(a[0]+t*(c[0]-a[0]),y+1.04,a[1]+t*(c[1]-a[1]),.14,.09,.14)
    }
    nextLight-=len
  }
  for(const r of d.roads)if(r.id==='w183861990')for(const q of along(r.pts,8,4)){
    if(!inPoly(q.x,q.z,ring))continue;
    b.cyl(.34,.34,y+2,'concrete',0x898682,{x:q.x,z:q.z,y:-2},8);
    b.box(3,.42,.8,'concrete',0x99958d,{x:q.x,z:q.z,y:y-.83,h:q.h})
  }
  pen.flush(b)
}

// Packed pier outlines have no deck heights. Match the approaching walk to
// the bank and keep the stretches of sea between separate piers open.
function southernDocks(i:number,j:number,d:RegionData,b:Batcher,w:DockWorld){
  const pen=new Pen();
  const ramp=(a:Pt,h:number,c:Pt,y:number,width:number)=>{
    pen.use('concrete',0xaaa294).beam([a[0],h,a[1]],[c[0],y,c[1]],width,.35);
    w.addStrip([a,c],width,[h,y])
  };
  // The paved path shares both entrance nodes with the Kusu ferry shelter.
  if(i===0&&j===13){
    const hall=d.buildings.find(b=>b.id==='w166510791');
    if(hall){
      b.add(prism(hall.poly,5.2,5.53),'concrete',0xa59d93);
      for(const n of [0,2,4,5,8,9,10,12]){
        const [x,z]=hall.poly[n];
        pen.use('concrete',0xccc5b8).box(x,0,z,.22,5.2,.22);
        w.addWall([x-.11,z],[x+.11,z],0,5.2)
      }
    }
  }
  for(const a of d.areas){
    let y:number,poly=a.poly;
    if(i===-1&&j===13&&a.kind==='bridge_deck'&&a.id==='w1086115009'){
      y=2.52;
      ramp([60.9,315.6],y,[63,312.4],2.5,6);
      ramp([34,355],y,[27.5,365.6],1.81,6);
      for(const [u,v] of [[0,3],[1,2]]){
        const A=a.poly[u],B=a.poly[v];
        pen.use('concrete',0x969590).beam([A[0],y+1,A[1]],[B[0],y+1,B[1]],.26,1.1);
        w.addWall(A,B,y-.3,y+1,false);
        const arch=(f:number):V=>[A[0]+(B[0]-A[0])*f,2.01-12*(f-.5)**2,A[1]+(B[1]-A[1])*f];
        for(let n=0;n<16;n++)pen.beam(arch(n/16),arch((n+1)/16),.58,.6)
      }
    }else if(a.kind==='pier'){
      if(i===-2&&j===13&&a.id==='w166099184'){
        y=1.85;
        ramp([217.4,276.5],y,[203.5,307],.66,2.5);
        for(let n=1;n<=4;n++)pen.box(217.4-2.78*n,-1,276.5+6.1*n,.42,2.5-.238*n,.42)
      }else if(i===-2&&j===12&&a.id==='w160827417'){
        y=3.56;
        ramp([440.25,181.35],y,[440.5,177.8],3.54,2.5)
      }else if(i===0&&j===13&&a.id==='w166510794'){
        // The packed outline dropped the last node of the paved walk.
        // Restore its berth edge with 7 cm clearance for coordinate rounding.
        poly=[...poly.slice(0,7),[293.35,125.05],...poly.slice(7)];
        y=1.96;
        ramp([323.6,121.8],y,[326.5,119.45],2,2.5)
      }else if(i===-5&&j===15&&a.id==='w693565054'){
        y=1.8;
        ramp([180.95,50.25],y,[186.3,51.55],1.86,2.5)
      }else if(i===-5&&j===15&&a.id==='w693565044')y=1.85;
      else continue;
      for(const [x,z] of a.poly)pen.use('concrete',0x8f897d).box(x,-1,z,.25,y+.5,.25)
    }else continue;
    b.add(prism(poly,y-.55,y,a.holes),'concrete',0xaaa294);
    w.addSurface(poly,y,a.holes)
  }
  pen.flush(b)
}

// Only the tile containing the complete outline owns a pier. The western
// Semakau fingers start on a much lower bank than the two by the works.
function coastalPiers(i:number,j:number,d:RegionData,b:Batcher,w:DockWorld){
  const pen=new Pen();
  for(const a of d.areas){
    if(a.kind!=='pier')continue;
    const poly=a.poly.slice();
    const wood=a.id==='w174640339';
    let y:number;
    if(wood){
      y=1.85;
      // The concrete approach from the park meets the wooden walk here.
      const p:Pt=[443.95,193.1],q:Pt=[448.55,181.6],h=5.39;
      pen.use('concrete',0xaaa294).beam([p[0],h,p[1]],[q[0],y,q[1]],2.5,.36);
      w.addStrip([p,q],2.5,[h,y],.36);
      for(const {x,z,d} of along([p,q],4,4)){
        const top=h+(y-h)*d/dist(p,q)-.36;
        pen.box(x,-1,z,.4,top+1,.4);
        w.addWall([x-.2,z],[x+.2,z],-1,top)
      }
    }else{
      // Carry the landward edge through the shore grid's no-stand margin.
      let reverse=false;
      if(a.id==='w867319768')y=2;
      else if(a.id==='w867319769')y=2.55;
      else if(a.id==='w867322342'){reverse=true;y=1}
      else if(i===-21&&a.id==='w867322343')y=1;
      else continue;
      for(const [k,m] of reverse?[[1,0],[2,3]]:[[0,1],[3,2]]){
        const p=poly[k],q=poly[m],s=1.5/dist(p,q);
        poly[k]=[p[0]+(p[0]-q[0])*s,p[1]+(p[1]-q[1])*s]
      }
    }
    b.add(prism(poly,y-.36,y,a.holes),wood?'timber':'concrete',wood?0x917c65:0xaaa294);
    w.addSurface(poly,y,a.holes,.36);
    pen.use('concrete',0x8f897d);
    for(const {x,z} of along([...poly,poly[0]],6))pen.box(x,-1,z,.25,y+.65,.25)
  }
  pen.flush(b)
}
