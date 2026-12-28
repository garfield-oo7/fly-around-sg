import {ayeLane} from './lancharAye';
import {bukitBox,bukitLane,bukitNode,westAvenue} from './bukitTraffic';
import {bedokPIE,bedokCanal,bedokNodes,bedokTraffic} from './bedokPIE';
import {surface} from './terrain';
import type {Pt,RegionData,Road} from '../core/types';import type {Ground} from '../core/ground';import type {RawTile} from './format';import type {RoadMask} from './roadmask';import type {Yard} from './yards';
import {ring} from './format';import {along,area,box,clamp,dir,dist,lineLength,offsetLine,segDist} from '../core/geo';
/* What traffic needs from a tile, as plain numbers. Lanes are cut at junctions and at the tile's edge, so the next tile's lanes begin
   where these end. Each lane sits between the real kerbs, not on the map's guess. */
/** One lane: HEAD numbers, then `n` points of x, y, z in tile metres, evenly spaced. */
export const HEAD=15;
export const SPLIT_SIGNAL=2;
/** Order of the numbers in a lane's head. `sort`: 0 road, 1 train, 2 light rail. `bus`: 1 where buses may drive, 2 where nobody else may. */
export const F={n:0,speed:1,ax:2,az:3,bx:4,bz:5,startDeg:6,endDeg:7,stop:8,index:9,of:10,sort:11,gap:12,width:13,bus:14} as const;
export interface Drive{lanes:Float32Array;/** x, y, z, heading, seed; 1 and up is a motorbike, 2 a bicycle, 3 a single-deck bus, 4 a double-decker */ parked:Float32Array}
const CAR=/^(motorway|trunk|primary|secondary|tertiary|residential|unclassified|living_street|busway|road|yard)(_link)?$/;
/** Metres a second and metres between cars in one lane, by class. */
const PACE:[RegExp,number,number][]=[[/motorway$/,23,34],[/motorway_link|trunk_link/,14,60],[/trunk/,18,36],[/primary/,14,38],[/secondary/,13,44],[/tertiary/,12,62],[/busway/,10,160],[/yard/,5,70],[/./,8.5,190]];
const k2=(p:Pt)=>Math.round(p[0]*10)*100003+Math.round(p[1]*10);
/** Null leaves the default turn rules in charge. */
export function laneExit(key:string,f:Float32Array,g:Float32Array){
  // Both Whampoa slips leave at a shallow angle. Keep the left lane
  // on the western arm and the right lane on the northern arm.
  if(key==='1_-11'&&k2([f[F.bx],f[F.bz]])===k2([158.5,487.9]))
    return k2([g[F.bx],g[F.bz]])===k2(f[F.index]===0?[36.7,455.4]:[131.8,437.8]);
  // The slip joins Jalan Toa Payoh as its own lane on the left.
  if(key==='1_-10'&&k2([f[F.bx],f[F.bz]])===k2([192.6,128.9]))
    return g[F.index]===(k2([f[F.ax],f[F.az]])===k2([227.8,136.8])?1:0);
  // At the AYE fork only the leftmost lane exits. On the other
  // carriageway the ramp becomes a fourth lane beside the three through lanes.
  if(key==='-33_-9'||key==='-33_-8'){
    const node=k2([f[F.bx],f[F.bz]]),k=f[F.index];
    if(key==='-33_-9'){
      if(node===k2([4.1,508.3]))return k===0?g[F.of]===1:g[F.of]===3&&g[F.index]===k-1;
      if(node===k2([146.8,508.6]))return g[F.index]===(f[F.ax]===0?0:1)
    }else{
      if(node===k2([10,18.6]))return g[F.index]===(f[F.of]===1?0:k+1);
      // Tractor Road joins the left lane of Jalan Ahmad Ibrahim.
      if(node===k2([193.8,1.9])&&k===0&&g[F.of]===2)return g[F.index]===0?'merge':false;
      if(node===k2([230.3,55.3]))return k===0?g[F.bx]!==10:g[F.bx]===10
    }
    return null
  }
  if(key!=='19_-12'&&key!=='19_-13'&&key!=='20_-13'&&key!=='-25_-17')return null;
  const node=k2([f[F.bx],f[F.bz]]),k=f[F.index];
  if(key==='-25_-17'){
    // The fourth lane is left-only. The three lanes beyond the fork all go straight.
    if(node===k2([198,37])&&f[F.of]===3)return k===0?g[F.index]<=1:g[F.index]===k+1;
    if(node===k2([166.5,77.4])&&f[F.of]===4)return k===0?g[F.of]===1:g[F.of]===3&&g[F.index]===k-1;
    if(node===k2([107.4,149.1]))return g[F.index]===k?(k===0?'merge':true):false;
    if(node===k2([95.1,143.5]))return g[F.of]===1?k===0:g[F.index]===k;
    if(node===k2([160.5,144.5]))return k===0?g[F.of]===1:g[F.of]===2&&g[F.index]===k-1;
    if(node===k2(westAvenue)){
      if(f[F.of]===2)return g[F.of]===3&&g[F.bz]===0&&g[F.index]===2*k;
      if(f[F.of]===4&&k===3)return g[F.of]===2;
      return g[F.of]===3&&g[F.index]===k
    }
    return null;
  }
  if(key==='20_-13'){
    if(node!==k2([168.6,177.1]))return null;
    // The left lane has the slip. The through lanes merge in pairs.
    if(g[F.of]===1)return k===0;
    return g[F.index]===Math.floor(k/2)?'merge':false
  }
  if(key==='19_-13'){
    if(node===k2(bedokNodes.taper))return g[F.index]===0?'merge':false;
    // The two middle lanes on Simei Avenue share one exit lane.
    if(node===k2([410.3,439.7])&&(k===1||k===2))return g[F.index]===1?'merge':false;
    if(node===k2([349.7,342.5]))return g[F.index]===k;
    // The left lane can take the new exit lane. The other three continue in order.
    if(node===k2([404.8,383.5]))return k===0?g[F.index]<=1:g[F.index]===k+1;
    if(node===k2([429.7,363.1]))return k===0?g[F.of]===1:g[F.of]===3&&g[F.index]===k-1;
    return null;
  }
  const {slips,feed,through,widen,fork}=bedokNodes;
  if(node===k2(slips))return g[F.index]===(f[F.ax]===512?0:1);
  if(node===k2(feed)){
    const to=f[F.of]===3?k+1:k;
    if(g[F.index]!==to)return false;
    return to===1?'merge':true
  }
  if(node===k2(through)){
    if(k<=1)return g[F.index]===0?'merge':false;
    return g[F.index]===k-1
  }
  if(node===k2(widen))return k===0?g[F.index]<=1:g[F.index]===k+1;
  if(node===k2(fork))return g[F.of]===2?k<2&&g[F.index]===k:k>0&&g[F.index]===k-1;
  return null;
}
type P3=[number,number,number];
/** Esplanade Bridge is modelled by hand 1.3 m higher in the middle than the map's road line, so that boats pass under it. Its cars go up with it. */
const HIGH=new Set(['w35037536','w35037538','w763010995']),lift=(id:string,y:number)=>HIGH.has(id)?2.5+(y-2.5)*4/2.7:y;
/** Parts of a line inside the tile, cut exactly on its edge. */
function cut(p:P3[]):P3[][]{const o:P3[][]=[];let c:P3[]|null=null;for(let i=1;i<p.length;i++){const a=p[i-1],b=p[i],d=[b[0]-a[0],b[1]-a[1],b[2]-a[2]];let t0=0,t1=1;for(const k of[0,2]){if(Math.abs(d[k])<1e-9){if(a[k]<0||a[k]>512){t1=-1}continue}let u=(0-a[k])/d[k],v=(512-a[k])/d[k];if(u>v)[u,v]=[v,u];t0=Math.max(t0,u);t1=Math.min(t1,v)}
    if(t1<=t0){c=null;continue}const at=(t:number):P3=>[a[0]+d[0]*t,a[1]+d[1]*t,a[2]+d[2]*t];if(!c||t0>0)o.push(c=[at(t0)]);c.push(at(t1));if(t1<1)c=null}return o}
export function lanes(t:RawTile,d:RegionData,G:Ground,m:RoadMask,yard?:Yard,deckIds?:Map<number,string>):Drive{const mine=new Set(yard?.ways);const g={height:surface(G)};
  const out:number[]=[],parked:number[]=[];const roads=d.roads.map(r=>mine.has(r.id)?{...r,cls:'yard',width:Math.max(r.oneway?3.8:7,Math.min(r.width,8)),lanes:r.oneway?1:2}:r).filter(r=>CAR.test(r.cls)&&!r.tunnel&&r.pts.length>1&&(r.layer??0)>=0);
  if(t.i===19&&(t.j===-12||t.j===-13))bedokTraffic(t,roads);
  const use=new Map<number,number>();for(const r of roads)r.pts.forEach((p,i)=>{const k=k2(p);use.set(k,(use.get(k)??0)+(i===0||i===r.pts.length-1?1:2))});
  const stops=(t.lane??[]).filter(l=>/^[JM]$/.test(l[0] as any)).map(l=>ring(l.slice(1))).filter(p=>p.length>1&&lineLength(p)>2&&lineLength(p)<26).map(p=>[p[0],p[p.length-1]] as [Pt,Pt]);
  // Buses keep to roads with a stop on them, bus lanes, and roads of two lanes each way or more.
  const served=new Set<string>();for(let n=0;n+1<(t.bus??[]).length;n+=2){const x=t.bus![n]/10,z=t.bus![n+1]/10;let D=16,o:Road|null=null;for(const q of roads)for(let i=1;i<q.pts.length;i++){const e=segDist(x,z,q.pts[i-1],q.pts[i]);if(e<D){D=e;o=q}}if(o)served.add(o.name??o.id).add(o.id)}
  const yellow=new Set<number>();for(const l of t.lane??[])if(/^(I|G|K|P|O|S)$/.test(l[0] as any))for(const a of along(ring(l.slice(1)),2))yellow.add(Math.floor(a.x/4)*4096+Math.floor(a.z/4));
  for(const r of roads){const deck=r.bridge&&r.y?.length===r.pts.length,L:P3[]=r.pts.map((p,i)=>[p[0],deck?lift(r.id,r.y![i]):0,p[1]]);
    // Split where another road joins.
    const parts:P3[][]=[];let c:P3[]=[L[0]];for(let i=1;i<L.length;i++){c.push(L[i]);if(i<L.length-1&&use.get(k2(r.pts[i]))!>2){parts.push(c);c=[L[i]]}}parts.push(c);for(const q of parts)for(const p of cut(q))piece(r,p,deck)}
  function piece(r:Road,p:P3[],deck:boolean|undefined){const line=p.map(q=>[q[0],q[2]] as Pt),len=lineLength(line);if(len<.4)return;
    const a=line[0],b=line[line.length-1],bukit=t.i===-25&&t.j===-17;
    const avenueTurn=bukit&&r.id==='w630386538';
    if(bukit&&bukitBox.has(r.id))return;
    if(avenueTurn)line.splice(0,line.length,[147.8,131.5],[132.22,119.2]);
    // The map lets cars cross where the survey has a closed divider, and has roads the survey has no asphalt for. Nobody drives there.
    if(m.any&&!deck){let on=0,off=0;for(const a of along(line,1,.5))if(a.x>1&&a.z>1&&a.x<511&&a.z<511)m.road(a.x,a.z)?on++:off++;if(off>(on+off)*(len<36?.17:.5)&&off>1)return}
    const w=Math.max(3,r.width),[,speed,gap]=PACE.find(q=>q[0].test(r.cls))!;
    // The real edges, measured in the asphalt: the middle value of many looks sideways.
    let left=w/2,right=w/2;if(m.any&&!deck){const A:number[]=[],B:number[]=[];for(const a of along(line,3,Math.min(len/2,10))){if(a.d>len-9&&len>20||!m.road(a.x,a.z))continue;const[c,s]=dir(a.h+Math.PI/2);const R=m.reach(a.x,a.z,c,s,w/2+5),L=m.reach(a.x,a.z,-c,-s,w/2+5);if(R<w/2+4.7&&L<w/2+4.7){A.push(L);B.push(R)}}if(A.length>1){A.sort((a,b)=>a-b);B.sort((a,b)=>a-b);const l=A[A.length>>1],q=B[B.length>>1];if(l+q>2.8&&l+q<w*2){left=l;right=q}}}
    // The PIE shoulders at Bedok are not part of the three marked lanes.
    const pie=bedokPIE(t.i,t.j);
    const bank=pie&&(r.id==='w160613143'||r.id==='w383384443'||r.id==='w44957851'||r.id==='w160613160');
    const canal=bedokCanal(t.i,t.j)&&(bank||r.id==='w160613151'||r.id==='w160613154');
    if(bank||pie&&(r.id==='w767761525'||r.id==='w649605317'))left=right=w/2;
    if(t.i===19&&(t.j===-12||t.j===-13)){
      // Three 3 m lanes under Simei Avenue, then a fourth on the left.
      if(t.j===-13){
        if(r.id==='w74481739'||r.id==='w670623107')left=right=4.2;
        if(r.id==='w754446327'){left=5.9;right=3.1}
        if(r.id==='w649605313'||r.id==='w754446326')left=right=4.5;
        if(r.id==='w649618757')left=right=6;
      }
      // Three 2.65 m lanes fit the narrowest section between the
      // measured median and the slip road. Preserve the southern entry.
      if(r.id==='w44957809')left=right=1.7;
      if(r.id==='w44957809-entry')left=right=2.65;
      if(r.id==='w649605322')left=right=6;
      if(r.id==='w649605327')left=right=4;
      if(r.id==='w174049695')left=right=3*2.65/2;
      if(r.id==='w34407705'){left=1.75;right=3.25}
      if(r.id==='w383384449'||r.id==='w699378962')left=right=w/2;
    }
    // The Tampines feeder fits two lanes on the deck and down the bend.
    // Keep the three PIE lanes inside the median under that same deck.
    if(t.i===20&&t.j===-13){
      if(r.id==='w44957809'){left=4.75;right=.45}
      if(r.id==='w754446325'){left=6.24;right=2.46}
      if(r.id==='w383384442'){left=5.44;right=2.66}
      if(r.id==='w44957840')left=right=2.75;
      if(r.id==='w174049695')left-=.12;
    }
    if(t.j===-13&&(t.i===20||t.i===19&&line[0][0]===512)&&r.id==='w34407638')left=right=w/2;
    if(avenueTurn)left=right=3.98;
    if(bukit&&r.id==='w479344336'&&b[0]===124.6){left=6;right=7}
    // Both service lanes continue across the tile edge on the bend.
    if(t.i===-33&&t.j===-8&&r.id==='w655527052'&&b[0]===193.8)left=right=3.65;
    // The westbound Raffles Avenue axis follows the northern edge by the
    // bus terminal. Fit three 3.4 m lanes between its kerbs under the ECP.
    if(t.i===1&&t.j===-1&&(r.id==='w465991197'||r.id==='w1062533111'||r.id==='w842986950')){
      left=9.2;right=1
    }
    let W=left+right,one=!!r.oneway;
    // Cars stand along the left kerb of quiet streets without yellow lines, and the lanes move over for them. Never on one half of a dual carriageway, nor
    // out where the road widens and the kerb is a lane away.
    if(/residential|living|unclassified/.test(r.cls)&&!deck&&!(one&&(r.lanes??1)>1)&&W>6.3&&len>26&&m.any){const side=offsetLine(line,-(left-1.05));let n=0;for(const a of along(side,5.9,11)){if(a.d>len-11)break;const s=(Math.abs(Math.sin(a.x*12.9898+a.z*78.233))*43758.5453)%1;if(s>.52||yellow.has(Math.floor(a.x/4)*4096+Math.floor(a.z/4))||!m.road(a.x,a.z))continue;const[c,q]=dir(a.h+Math.PI/2);if(m.reach(a.x,a.z,-c,-q,3)>1.8)continue;n++;parked.push(a.x,g.height(a.x,a.z),a.z,a.h,s/.52)}if(n){left-=2.1;W-=2.1}}
    const n=one?clamp(r.lanes??Math.round(W/3.4),1,Math.max(1,Math.floor(W/2.6))):Math.max(2,2*Math.floor(clamp(r.lanes??Math.round(W/3.4),2,Math.max(2,Math.floor(W/2.6)))/2));
    // Buses entering the two-lane Tampines feeder stay on it through the single-lane section.
    const feeder=t.i===19&&(t.j===-13||t.j===-12)&&(r.id==='w44957809'||r.id==='w699378962');
    const busSlip=bukit&&(r.id==='w465758359'||r.id==='w465758357');
    const ayeSlip=t.i===-33&&(t.j===-9&&(r.id==='w115826793'||r.id==='w634674196')||t.j===-8&&r.id==='w115826790');
    const rides=r.cls==='yard'?2:ayeSlip||busSlip||feeder||r.cls==='busway'||served.has(r.id)||!!r.name&&served.has(r.name)||/motorway|trunk|primary|secondary|tertiary/.test(r.cls)&&n>=(one?2:4)?1:0;
    const da=use.get(k2(a))??2,db=use.get(k2(b))??2;
    const from=bukit?bukitNode(a):a,to=bukit?bukitNode(b):b;
    // Separate the traffic node from the two approach centre lines.
    // Let the connector move each vehicle across only its own merge.
    if(t.i===19&&t.j===-12){
      if(r.id==='w174049695')line[line.length-1]=[170.90,91.14];
      if(r.id==='w383384449')line[line.length-1]=[175.79,96.95];
      if(r.id==='w34407705')line[line.length-1]=[246.42,41.09];
      if(r.id==='w699378962')line[line.length-1]=[243.87,38.07];
    }
    if(t.i===19&&t.j===-13){
      // Follow the painted taper. Retain the original junction coordinates for routing.
      if(r.id==='w649605313')line.splice(0,2,[356.98,419.37],[402.45,380.69]);
      if(r.id==='w649618757')line.splice(0,2,[401.52,379.58],[426.06,358.73]);
      if(r.id==='w754446326')line.splice(0,2,[427.02,359.88],[478.47,316.96]);
      // Only the western approach of this loop reaches the southern tile edge here.
      if(r.id==='w34407638'&&a[0]===512)line.splice(-2,2,[341.1,498.25],[333,512]);
      if(r.id==='w174049695')line[0]=[509.74,312.33];
      if(r.id==='w44957809-entry')line[0]=[513.57,358.03];
      if(r.id==='w44957809')line[line.length-1]=[305.88,496.24];
    }
    if(t.i===20&&t.j===-13&&r.id==='w44957809')line.splice(1,3,[34.9,315.1],[24.9,333.6],[7.12,351.82]);
    for(let k=0;k<n;k++){const back=!one&&k>=n/2,o=-left+W*(k+.5)/n;let q=offsetLine(line,o);
      // Match the two Toh Guan ramps past the ends of the parapets.
      if(t.i===-24&&t.j===-12){
        if(r.id==='w135956122')q[q.length-1]=offsetLine(line,3.4*(k-.5))[q.length-1];
        if(r.id==='w49427652')q[0]=offsetLine(line,3.4*(k-.5))[0]
      }
      // The three PIE lanes narrow alongside the centre guard before a
      // fourth lane opens under Toh Guan Road.
      if(t.i===-24&&t.j===-13&&r.id==='w479555652'){
        const p=q[q.length-1],a=q[q.length-2],d=40/dist(a,p);
        const end=offsetLine(line,3.48*(k-1)-.66);
        q.splice(-1,1,[p[0]+d*(a[0]-p[0]),p[1]+d*(a[1]-p[1])],end[end.length-1])
      }
      if(t.i===-26&&t.j===-17&&r.id==='w631469207')q=offsetLine([[510.4,283.56],[493,305.4]],3.19*(k-1));
      if(t.i===-25&&t.j===-18&&r.id==='w479344337'){
        const v=offsetLine([[209.94,511.57],[229.28,487.8],[263.30,445.93],[307.5,391.7]],3.21*(k-1));
        q.splice(0,3,v[0],v[1],v[2])
      }
      if(bukit)q=bukitLane(r.id,k,b,line,q);
      if(t.i===20&&t.j===-13){
        if(r.id==='w649564927'){
          if(k===0)q=offsetLine(line,o+.08);
          if(k===3)q[1]=offsetLine(line,o-.8)[1];
        }
        // Keep the westbound pair between the median and the exit gore.
        if(r.id==='w174049695'){
          q=k===0
            ?[[166.86,176.68],[154.06,186.31],[144.66,193.79],[103.79,227.53],[85.41,242.96],q[1]]
            :[[164.78,174.21],[142.96,191.76],[101.77,225.13],[83.06,240.17],q[1]];
        }
        // Follow the median as the eastbound carriageway opens out.
        if(r.id==='w754446324'&&k===2){
          const [a,b]=q;
          q=[offsetLine(line,1.15)[0],[a[0]+(b[0]-a[0])*.3,a[1]+(b[1]-a[1])*.3],b];
        }
      }
      if(t.i===19&&t.j===-13){
        // Keep the exit left of the gore until it curves clear of the guard.
        if(r.id==='w34407487')q.splice(0,12,
          [422.84,354.91],[428.49,348.58],[433.71,342.36],[438.54,335.67],[445.27,325.04],[449.90,316.56],
          [454.46,306.45],[458.38,295.57],[460.96,286.21],[462.05,274.31],[461.36,262.47],[458.26,251.49],[453.09,240.69]);
        // Leave room for the bus axles through the bend at the tile cut.
        if(r.id==='w754446325'&&k===0)q[1]=[q[1][0]+.16,q[1][1]+.19];
        if(r.id==='w754446325'&&k===2)q.splice(0,1,[480.60,319.50],[493.49,308.99]);
      }
      if(t.i===19&&t.j===-13&&r.id==='w74481734')q[0]=offsetLine(line,2.8*(k-1))[0];
      if(t.i===19&&t.j===-12&&r.id==='w34407638'&&a[1]===0)q[1]=[330.3,6.6];
      if(t.i===19&&t.j===-12&&r.id==='w174049695'){
        // Return to 3.4 m spacing as the road widens before the merge.
        const wide=offsetLine(line,3.4*(k-1));
        for(let i=0;i<q.length;i++){
          const w=clamp((line[i][1]-33)/38,0,1);
          q[i]=[q[i][0]*(1-w)+wide[i][0]*w,q[i][1]*(1-w)+wide[i][1]*w];
        }
      }
      if(back)q=q.slice().reverse();const ys=back?p.map(v=>v[1]).reverse():p.map(v=>v[1]);const A=back?to:from,B=back?from:to,dA=back?db:da,dB=back?da:db;
      // Give the junction room, and stop at the painted line where there is one. Where a road only changes width, or crosses into the
      // next tile, leave a few metres to move over in, or cars would turn sideways to change lane.
      // Keep the traffic connector short at the four abutments so
      // its linear height does not shortcut the change in grade.
      const room=(d:number,p:Pt)=>canal&&d===2&&p.every(v=>v>0&&v<512)?1:Math.min(len*.3,d>2?5+W*.25:d===2?6:0),first=room(dA,A);let trimA=first,trimB=room(dB,B),stop=0;const ql=lineLength(q);{let s=0;for(let i=1;i<q.length;i++){const l=dist(q[i-1],q[i]);for(const[u,v]of stops){const h=hit(q[i-1],q[i],u,v);if(h>=0&&square(q[i-1],q[i],u,v)){const rest=ql-(s+l*h);if(rest<38&&rest>trimB*.5){trimB=Math.min(rest+.8,ql*.8);stop=1}}}s+=l}}
      // Stay between the Jurong East parapets until the wider exit begins.
      if(t.j===-13&&t.i===-25&&r.id==='w22752251')trimA=12;
      if(t.j===-13&&t.i===-24&&r.id==='w325024315')trimB=8;
      // Start the taper two metres earlier so the outer buses clear the turn.
      if(t.i===19&&t.j===-13&&r.id==='w74481751')trimB=8;
      // Begin the four-to-two merge before the gore so buses finish turning side by side.
      if(t.i===20&&t.j===-13&&r.id==='w649564927')trimB=39;
      // Short stretches between two junction points stay too: without them the road would end there.
      // The lead-in to the new left lane only reaches bus width after the taper.
      if(bukit&&r.id==='w631500867'&&k===0)trimA=29;
      if(bukit&&r.id==='w465758357')trimB=16;
      if(bukit&&r.id==='w479344336'&&b[0]===95.1)trimA=k===3?24.45:16;
      // Let both Tractor Road turns follow the flared kerbs across the tile edge.
      if(t.i===-33&&t.j===-9&&r.id==='w646389533'&&b[1]===512){
        if(back)trimA=12;else trimB=12
      }
      if(t.i===-33&&t.j===-8&&r.id==='w655527052'){
        if(b[0]===193.8){trimA=3.8;trimB=9.35}else trimA=13
      }
      if(avenueTurn){trimA=.6;trimB=9.6;stop=SPLIT_SIGNAL}
      if(bukit&&r.id==='w631469208')trimB=13;
      let use_=ql-trimA-trimB;if(use_<3){trimA=ql*.3;trimB=ql*.3;use_=ql*.4;stop=0}if(use_<.1)continue;const N=Math.max(2,Math.ceil(use_/4)+1),st=use_/(N-1);if(deck)deckIds?.set(out.length,r.id);out.push(N,speed*(one||r.cls!=='residential'?1:.85),A[0],A[1],B[0],B[1],dA,dB,stop,back?n-1-k:k,one?n:n/2,0,gap,W/n,rides);
      const L_:[number,number,number][]=[];let i=1,s=0,l=dist(q[0],q[1]);for(let j=0;j<N;j++){const at=trimA+st*j;while(i<q.length-1&&s+l<at){s+=l;i++;l=dist(q[i-1],q[i])}const f=l?clamp((at-s)/l,0,1):0,x=q[i-1][0]+(q[i][0]-q[i-1][0])*f,z=q[i-1][1]+(q[i][1]-q[i-1][1])*f;L_.push([x,deck?ys[i-1]+(ys[i]-ys[i-1])*f+.02:0,z])}
      // Ease International Road's outer bus lane clear of the bridge parapet.
      if(t.i===-33&&t.j===-10&&r.id==='w452040416')for(const v of L_)v[2]+=clamp((v[0]-65)/16,0,1)*(k===0?.7:.2);
      if(m.any&&!deck)hold(L_,m);
      // Follow the separate deck mouths at Whampoa. Using the shared
      // map node here pinches long vehicles together around the bend.
      if(t.i===1&&t.j===-11&&(r.id==='w34123955'||r.id==='w696951579')){
        const side=r.id==='w34123955'?-1:1;
        L_[0][0]+=.45*side;
        L_[1][0]+=.15*side
      }
      // The two approaches share a map node under the CTE. Carry their
      // separation up to the start of the two-lane carriageway.
      if(t.i===1&&t.j===-10&&(r.id==='w479176309'||r.id==='w479176310')){
        const side=r.id==='w479176309'?-1:1;
        for(const v of L_)v[2]+=side*1.3*clamp((212-v[0])/14,0,1)
      }
      // The left and right PIE lanes merge beside the Ulu Pandan turn.
      // Ease out of the merge clear of the cycleway guard on the right.
      if(t.i===-24&&t.j===-12&&r.id==='w135956134')
        for(const v of L_)v[0]+=.86*clamp((36-v[2])/16,0,1);
      if(((t.i===-33||t.i===-34)&&(t.j===-9||t.j===-8))||
        (t.i===-32&&t.j===-8&&r.id==='w479772120'))ayeLane(t,r.id,k,L_);
      for(const v of L_)out.push(v[0],deck?v[1]:g.height(v[0],v[2]),v[2])}}
  for(const v of t.via??[]){const lrt=v.k==='lrt',P=ring(v.p);if(P.length<2)continue;for(const p of cut(P.map((q,i)=>[q[0],v.y[i]/10,q[1]]))){const line=p.map(q=>[q[0],q[2]] as Pt);if(lineLength(line)<6)continue;{/* The map draws each track by itself, in the direction its trains run. */const q=line,ys=p.map(a=>a[1]),A=line[0],B=line[line.length-1],l=lineLength(q),N=Math.max(2,Math.ceil(l/6)+1);out.push(N,lrt?11:17,A[0],A[1],B[0],B[1],2,2,0,0,1,lrt?2:1,0,4,0);
        let i=1,c=0,e=dist(q[0],q[1]);for(let j=0;j<N;j++){const at=l*j/(N-1);while(i<q.length-1&&c+e<at){c+=e;i++;e=dist(q[i-1],q[i])}const f=e?clamp((at-c)/e,0,1):0;out.push(q[i-1][0]+(q[i][0]-q[i-1][0])*f,ys[i-1]+(ys[i]-ys[i-1])*f+.22,q[i-1][1]+(q[i][1]-q[i-1][1])*f)}}}}
  for(const a of d.areas)if(a.kind==='parking')lots(a,d,g,parked);
  const Q=yard?.bus??[],kept:number[]=[];for(let n=0;n<Q.length;n+=4){const x=Q[n]/10,z=Q[n+1]/10;/* Two bays drawn across each other would park two buses through each other. */let clash=false;for(let k=0;k<kept.length;k+=2)if((kept[k]-x)**2+(kept[k+1]-z)**2<2.2*2.2){clash=true;break}if(clash)continue;kept.push(x,z);parked.push(x,g.height(x,z),z,Q[n+2]*Math.PI/180,3+Q[n+3]+(Math.abs(Math.sin(x*12.9898+z*78.233))*43758.5453)%1*.9)}
  return{lanes:Float32Array.from(out),parked:Float32Array.from(parked)}}
/** Where a road tapers or bends off the map's line, its lanes move over so a car's width stays on the asphalt. Ends on the tile's edge stay put. */
function hold(p:P3[],m:RoadMask){const n=p.length,o=new Float32Array(n),edge=(v:P3)=>v[0]<1||v[2]<1||v[0]>511||v[2]>511,side=p.map((_,i)=>{const a=p[Math.max(0,i-1)],b=p[Math.min(n-1,i+1)],l=Math.hypot(b[0]-a[0],b[2]-a[2])||1;return[-(b[2]-a[2])/l,(b[0]-a[0])/l]});let any=false;
  const ok=(i:number,q:number)=>{for(const e of[-1.1,0,1.1])if(!m.road(p[i][0]+side[i][0]*(q+e),p[i][2]+side[i][1]*(q+e)))return false;return true};
  for(let i=0;i<n;i++){if(edge(p[i])||ok(i,0))continue;for(let q=.25;q<=3.5;q+=.25){const s=ok(i,q)?q:ok(i,-q)?-q:0;if(s){o[i]=s;any=true;break}}}
  if(!any)return;for(let k=0;k<3;k++){const c=o.slice();for(let i=0;i<n;i++){const v=(c[Math.max(0,i-1)]+2*c[i]+c[Math.min(n-1,i+1)])/4;o[i]=edge(p[i])?0:Math.abs(v)>Math.abs(c[i])?v:c[i]*.6+v*.4}}
  for(let i=0;i<n;i++){p[i][0]+=side[i][0]*o[i];p[i][2]+=side[i][1]*o[i]}}
/** Painted across the road, not along it. */
const square=(a:Pt,b:Pt,c:Pt,d:Pt)=>Math.abs((b[0]-a[0])*(d[0]-c[0])+(b[1]-a[1])*(d[1]-c[1]))<.5*dist(a,b)*dist(c,d);
const hit=(a:Pt,b:Pt,c:Pt,d:Pt)=>{const x=b[0]-a[0],z=b[1]-a[1],u=d[0]-c[0],v=d[1]-c[1],D=x*v-z*u;if(Math.abs(D)<1e-9)return-1;const s=((c[0]-a[0])*v-(c[1]-a[1])*u)/D,t=((c[0]-a[0])*z-(c[1]-a[1])*x)/D;return s>=0&&s<=1&&t>=-.06&&t<=1.06?s:-1};
/** Bays of an open-air car park, as x, z, heading out into the aisle. Rows stand along the driving lanes the map has, then along the edges, and
    double rows fill what is left. Every bay needs open ground in front of it. */
const laid=new WeakMap<object,number[]>();
function layBays(a:{poly:Pt[];holes?:Pt[][]},d:RegionData):number[]{const p=a.poly,out:number[]=[],k=box(p);if(Math.abs(area(p))<90)return out;
  // Half-metre squares: 0 not ours, 1 free, 2 a bay, 3 driving lane.
  const R=.5,W=Math.ceil((k.x1-k.x0)/R)+2,H=Math.ceil((k.z1-k.z0)/R)+2;if(W*H>4e5)return out;const g=new Uint8Array(W*H),near=d.buildings.filter(b=>{const e=box(b.poly);return b.minH<3&&e.x1>k.x0&&e.x0<k.x1&&e.z1>k.z0&&e.z0<k.z1}),cell=(x:number,z:number)=>{const i=Math.floor((x-k.x0)/R)+1,j=Math.floor((z-k.z0)/R)+1;return i<0||j<0||i>=W||j>=H?-1:j*W+i};
  // Row by row between the crossings of the outlines, which is what `inRing` would say of each square.
  const row1=new Uint8Array(W),fill=(z:number,s:{poly:Pt[];holes?:Pt[][]},to:(i:number)=>void)=>{row1.fill(0);for(const p of[s.poly,...s.holes??[]]){const c:number[]=[];for(let i=0,j=p.length-1;i<p.length;j=i++){const a=p[i],b=p[j];if((a[1]>z)!==(b[1]>z))c.push((b[0]-a[0])*(z-a[1])/(b[1]-a[1])+a[0])}c.sort((a,b)=>a-b);for(let n=0;n+1<c.length;n+=2)for(let i=Math.max(0,Math.floor((c[n]-k.x0)/R)-1);i<W;i++){const x=k.x0+(i-.5)*R;if(x>=c[n+1])break;if(x>=c[n])row1[i]=p===s.poly?1:0}}for(let i=0;i<W;i++)if(row1[i])to(i)};
  for(let j=0;j<H;j++){const z=k.z0+(j-.5)*R;fill(z,a,i=>{g[j*W+i]=1});for(const b of near)fill(z,b,i=>{g[j*W+i]=0})}
  const ways=d.roads.filter(r=>!r.tunnel&&!r.bridge&&r.pts.length>1&&r.pts.some((q,i)=>i>0&&Math.max(q[0],r.pts[i-1][0])>k.x0&&Math.min(q[0],r.pts[i-1][0])<k.x1&&Math.max(q[1],r.pts[i-1][1])>k.z0&&Math.min(q[1],r.pts[i-1][1])<k.z1)),car=ways.filter(r=>!/^(footway|path|steps|corridor|cycleway|pedestrian)$/.test(r.cls));
  for(const r of ways){const w=car.includes(r)?2.7:1;for(const q of along(r.pts,.5))for(let u=-w;u<=w;u+=.45)for(let v=-w;v<=w;v+=.45){if(u*u+v*v>w*w)continue;const c=cell(q.x+u,q.z+v);if(c>=0&&g[c]===1)g[c]=3}}
  /** Bay with its middle at x, z that opens along heading h. */
  const put=(x:number,z:number,h:number)=>{const[fx,fz]=dir(h),sx=-fz,sz=fx,C:number[]=[],A:number[]=[];for(let u=-1.1;u<=1.11;u+=.44)for(let v=-2.3;v<=2.31;v+=.46){const c=cell(x+sx*u+fx*v,z+sz*u+fz*v);if(c<0||g[c]!==1)return false;C.push(c)}for(let v=2.7;v<7.8;v+=.5)for(const u of[-.9,0,.9]){const c=cell(x+sx*u+fx*v,z+sz*u+fz*v);if(c<0||g[c]===0||g[c]===2)return false;A.push(c)}for(const c of C)g[c]=2;for(const c of A)if(g[c]===1)g[c]=3;out.push(x,z,h);return true};
  const row=(q:Pt,e:Pt,o:number,h:number)=>{const l=dist(q,e),[c,s]=dir(h),n=Math.floor((l-.4)/2.5);for(let i=0;i<n;i++){const t=(l-n*2.5)/2+1.25+i*2.5;put(q[0]+(e[0]-q[0])*t/l+c*o,q[1]+(e[1]-q[1])*t/l+s*o,h)}};
  for(const r of car)for(let i=1;i<r.pts.length;i++){const q=r.pts[i-1],e=r.pts[i];if(dist(q,e)<5)continue;const h=Math.atan2(e[0]-q[0],-(e[1]-q[1]));for(const s of[1,-1])row(q,e,-5.4,h+s*Math.PI/2)}
  const E=p.map((q,i)=>[q,p[(i+1)%p.length]] as [Pt,Pt]).sort((u,v)=>dist(...v)-dist(...u)),turn=area(p)>0?1:-1;for(const[q,e]of E)if(dist(q,e)>5)row(q,e,2.7,Math.atan2(e[0]-q[0],-(e[1]-q[1]))+turn*Math.PI/2);
  const[q,e]=E[0],h=Math.atan2(e[0]-q[0],-(e[1]-q[1])),[s,c]=dir(h),rot=(v:Pt):Pt=>[v[0]*s+v[1]*c,-v[0]*c+v[1]*s],un=(u:number,v:number):Pt=>[u*s-v*c,u*c+v*s],B=box(p.map(rot));for(let v=B.z0+13.2;v+9.8<B.z1;v+=15.6){row(un(B.x0,v),un(B.x1,v),2.45,h-Math.PI/2);row(un(B.x0,v),un(B.x1,v),7.35,h+Math.PI/2)}
  return out}
export function bays(a:{poly:Pt[];holes?:Pt[][]},d:RegionData,f:(x:number,z:number,h:number,seed:number)=>void){let l=laid.get(a);if(!l)laid.set(a,l=layBays(a,d));for(let i=0;i<l.length;i+=3){const x=l[i],z=l[i+1];if(x>=0&&z>=0&&x<512&&z<512)f(x,z,l[i+2],(Math.abs(Math.sin(x*12.9898+z*78.233))*43758.5453)%1)}}
function lots(a:{poly:Pt[];holes?:Pt[][]},d:RegionData,g:Pick<Ground,'height'>,o:number[]){bays(a,d,(x,z,h,s)=>{if(s<.62)o.push(x,g.height(x,z),z,h,s/.62);
  // A few bays are for motorbikes, three or four side by side with their back wheels to the kerb.
  else if(s<.7)for(let k=0;k<4;k++){const q=s*977*(k+1)%1;if(q>.8)continue;const u=-.93+k*.62+(q-.4)*.12,v=.9+(q-.4)*.3,X=x+Math.cos(h)*u-Math.sin(h)*v,Z=z+Math.sin(h)*u+Math.cos(h)*v;o.push(X,g.height(X,Z),Z,h+(q-.4)*.22,1+q)}})}

/** Centre spans of lanes in the same tile. Some do not follow the raw OSM path, especially through a bus bay. */
export function sweptLanes(lanes:Float32Array){
  const index=new Map<number,number[]>();
  for(let n=0;n<lanes.length;){
    const count=lanes[n+F.n],width=lanes[n+F.sort]?1.55:1.27;
    for(let i=n+HEAD;i<n+HEAD+3*(count-1);i+=3){
      const x=lanes[i],z=lanes[i+2],u=lanes[i+3],v=lanes[i+5];
      for(let a=Math.floor((Math.min(x,u)-4)/16);a<=Math.floor((Math.max(x,u)+4)/16);a++){
        for(let b=Math.floor((Math.min(z,v)-4)/16);b<=Math.floor((Math.max(z,v)+4)/16);b++){
          const key=128*a+b;
          if(!index.has(key))index.set(key,[]);
          index.get(key)!.push(i,width)
        }
      }
    }
    n+=HEAD+3*count
  }
  return (x:number,z:number,low:number,top:number,r:number)=>{
    const near=index.get(Math.floor(x/16)*128+Math.floor(z/16));
    if(!near)return false;
    for(let j=0;j<near.length;j+=2){
      const i=near[j],a=x-lanes[i],b=z-lanes[i+2],dx=lanes[i+3]-lanes[i],dz=lanes[i+5]-lanes[i+2];
      const t=Math.min(1,Math.max(0,(a*dx+b*dz)/(dx*dx+dz*dz||1)));
      const h=lanes[i+1]+(lanes[i+4]-lanes[i+1])*t;
      if(h<top-.75&&h+4.5>low&&(a-t*dx)**2+(b-t*dz)**2<(near[j+1]+r+.33)**2)return true
    }
    return false
  }
}
