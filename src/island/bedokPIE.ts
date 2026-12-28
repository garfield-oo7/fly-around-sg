import {offsetLine,smooth} from '../core/geo';
import type {Pt,Road} from '../core/types';
import type {RawTile} from './format';

export const bedokCanal=(i:number,j:number)=>i===18&&(j===-12||j===-11);
export const bedokPIE=(i:number,j:number)=>bedokCanal(i,j)||i===19&&j===-12;

function atCanal(q:number[],j:number){
  if(!/^(B1|B2|J)$/.test(String(q[0])))return false;
  for(let i=1;i+1<q.length;i+=2){
    const x=q[i]/10,z=q[i+1]/10+(j+12)*512;
    if(x>119&&x<240&&Math.abs(.644*(x-224.77)+.765*(z-467.72))<17)return true
  }
  return false
}

// At Bedok the PIE centre lines run along a kerb and the median. Use
// the surveyed lane dividers and share the canal profiles across the cut.
export function canalDecks(t:RawTile,roads:Road[]){
  const local=([x,z]:Pt):Pt=>[x,z-(t.j+12)*512];
  for(const r of roads){
    if(r.id==='w160613151'){
      r.pts=([[138.4,529.71],[147.01,522.86],[160.01,511.91],[173.78,500.32],[189.11,487.48],[204.51,474.71],[215.32,465.81]] as Pt[]).map(local);
      r.y=[8.55,7.95,7.36,6.68,6.18,6.08,6.2];
      if(t.j===-11){r.pts=r.pts.slice(0,4);r.y=r.y.slice(0,4)}
    }
    if(r.id==='w160613154'){
      r.pts=([[224.34,478.08],[212.02,488.29],[198.97,499.18],[187.52,508.88],[175.95,518.42],[168.3,524.86],[162.18,530.02]] as Pt[]).map(local);
      r.y=[5.93,6.42,7.56,8.18,8.22,8.22,8.22];
      if(t.j===-11){r.pts=r.pts.slice(2);r.y=r.y.slice(2)}
    }
  }
  // Stop the median crash barriers at the two parapets. The rest of
  // these survey lines would put ground-level guardrails in the canal.
  t.guard=t.guard?.flatMap(p=>{
    const line=p.join();
    if(t.j===-11)return line==='1700,0,1660,33,1597,85'||line==='1593,116,1624,92,1735,0'?[]:[p];
    if(line==='2241,4700,1902,4981')return [[2241,4700,2206.5,4736.3]];
    if(line==='2345,4583,2166,4732')return [[2345,4583,2225,4683,2190,4702.7]];
    if(line==='1827,5014,1700,5120'||line==='1735,5120,1902,4981'||line==='2166,4732,1827,5014')return [];
    return [p]
  });
  // These two verge lights cross the canal with the road. Let the deck
  // lamp fitter mount them on the parapets before it fills empty spans.
  if(t.j===-12&&t.lamp)for(let n=t.lamp.length-2;n>=0;n-=2){
    const x=t.lamp[n],z=t.lamp[n+1];
    if(x===1754&&z===4876||x===2140&&z===4986)(t.lamp2??=[]).push(...t.lamp.splice(n,2))
  }
  // The survey keeps the PIE stripes with the ground markings over the canal.
  const stripes=new Map((t.lane2??[]).map(q=>[q.join(),q]));
  for(const q of t.lane??[])if(atCanal(q,t.j))stripes.set(q.join(),q);
  t.lane2=[...stripes.values()];
}

// Fit the marked lanes after the bank elevations and ramp landings
// are set. Both tile copies must meet the same bridge and traffic nodes.
export function pieApproaches(i:number,j:number,roads:Road[]){
  const local=([x,z]:Pt):Pt=>[x-(i-18)*512,z-(j+12)*512];
  for(const r of roads){
    if(r.id==='w160613143')r.pts=([[215.32,465.81],[296.41,397.54],[335.93,363.75],[390.43,316.69],[452.17,264.26],[532.5,196.64],[573.08,162.54]] as Pt[]).map(local);
    if(r.id==='w383384443')r.pts=([[646.38,123.84],[600.66,161.15],[551.09,201.64],[492.92,250.55],[431.65,301.99],[386.23,341.21],[333.23,386.94],[272.0,438.42],[224.34,478.08]] as Pt[]).map(local);
    if(r.id==='w44957851')r.pts.splice(-2,2,...([[85.81,563.52],[103.69,553.7],[120.5,542.62],[130.43,535.77],[138.4,529.71]] as Pt[]).map(local));
    if(r.id==='w160613160')r.pts.splice(0,2,...([[162.18,530.02],[149.08,540.85],[133.33,553.19],[121.08,561.94],[108.29,570.03],[94.4,576.82]] as Pt[]).map(local));
    if(r.id==='w649605317')r.pts.splice(0,1,local([573.08,162.54]),local([599.89,140.04]));
    if(r.id==='w767761525')r.pts.splice(-1,1,local([668.57,106.73]),local([656.59,117.34]),local([646.38,123.84]));
  }
}

// Bedok canal. Meet each PIE deck on a consistent grade across the three
// lanes. Blend back into the existing verge before the switchback ramps.
export function canalBanks(A:Float32Array,oz:number,N:number,CELL:number,EDGE:number){
  for(let b=0;b<N;b++)for(let a=0;a<N;a++){
    const x=a*CELL-EDGE-224.77,z=b*CELL-EDGE+oz+6144-467.72;
    // Metres along the PIE and across it from the crossing median.
    const s=.765*x-.644*z,t=.644*x+.765*z,o=b*N+a;
    const across=Math.abs(t);
    if(across>=20)continue;
    const east=t<1-smooth(-100,-90,s);
    const end=east?-106:-88;
    if(s<end+12){
      const h=east?8.55-.065*(s+106):8.22-.071*(s+88);
      const centre=east?-8.2+.115*Math.min(0,s+110):7.35+.1*Math.min(0,s+115);
      const w=(1-smooth(6,12,s-end))*smooth(-164,-140,s);
      A[o]+=(h-A[o])*w*(1-smooth(7.5,9.5,Math.abs(t-centre)))
    }else if(s>=-16&&s<60){
      const h=east?6.55+.058*Math.min(16,s)+.016*Math.max(0,s-16):6.26+.047*s;
      const w=(1-smooth(east?48:8,east?60:21,s))*smooth(-16,-10,s);
      A[o]+=(h-A[o])*w*(1-smooth(12.5,15.5,across))
    }
  }
}

// Use the same chord on both sides of the tile cut so the traffic nodes meet.
const westSlipCut:Pt[]=[[16,386.6],[-4.7,398.6]];

// Simei Avenue passes over the PIE. The bridge already has parapets.
// Keep its railings and the transverse kerbs out of the lower road mask.
export function simeiCrossing(t:RawTile,roads:Road[]){
  for(const r of roads){
    if(r.id==='w34407638'&&r.pts[0][0]>512)r.pts.splice(0,6,
      ...westSlipCut.map(([x,z]):Pt=>[x+512,z]),[491,405.3],[449.4,419.9],[428,429],[404,442.8],[390,450.8],[361.8,473.2]);
    // Seed the loop between the kerbs. The coarse chord runs along the
    // inner kerb, so the mask skips its seeds and leaves bare patches.
    if(r.id==='w34407487')r.pts.splice(12,10,
      [446.6,231.1],[438.1,222.6],[429.4,216.1],[420.1,211.1],[410.1,207.2],[399,204.8],
      [388,205.1],[377.3,206.8],[367.8,209.9],[359.8,214.1],[352.5,218],[345.9,223.9],
      [340.2,230],[335.4,236.9],[331.4,244.6],[327.2,256.2],[325.3,267.4],[325.6,278.6]);
  }
  // Centre each 3.1 m walk 1.5 m beyond the parapet, with 5 cm of
  // overlap just below the road. The west side widens at the fourth lane.
  const east=roads.find(r=>r.id==='w74481739');
  const north=roads.find(r=>r.id==='w670378738');
  const south=roads.find(r=>r.id==='w74481751');
  if(east?.y&&north?.y&&south?.y){
    const right=offsetLine(east.pts,-7.4).reverse();
    const left=[...offsetLine(south.pts,-9.1),...offsetLine(north.pts,-7.4).slice(1)].reverse();
    for(const r of roads){
      // Include the four paved approaches when fitting the surveyed trees.
      if(r.id==='w896383793'||r.id==='w896383333'||r.id==='w896383794'||r.id==='w896383795')r.surface??='paved';
      if(r.id==='w896383335'){
        r.pts=right;
        r.y=east.y.map(y=>y-.04).reverse()
      }
      if(r.id==='w896383794')r.pts[r.pts.length-1]=right[0];
      if(r.id==='w896383795')r.pts=[right[right.length-1],[348.4,323],[344.1,314],r.pts[2]];
      if(r.id==='w896383792'){
        r.pts=left;
        r.y=[...south.y,...north.y.slice(1)].map(y=>y-.04).reverse()
      }
      if(r.id==='w896383793')r.pts=[r.pts[0],[282.4,293.3],left[0]];
      if(r.id==='w896383333')r.pts[0]=left[left.length-1];
    }
  }
  // Stop the ground barriers at the parapets and keep the returns
  // on the carriageway side of the two approach paths.
  t.guard=t.guard?.flatMap(p=>{
    const key=p.join();
    if(key==='4701,4804,4424,4475')return [[4701,4804,4498,4563]];
    if(key==='3450,3226,3825,3705')return [[3450,3226,3524,3352]];
    if(key==='4401,4902,4338,4811'||key==='4338,4811,4284,4740')return [];
    if(key==='4398,4900,4421,4933,4499,5066')return [[4398,4870,4475,5000,4499,5066]];
    return [p]
  });
  t.rail=t.rail?.filter(p=>p.join()!=='3825,3705,4094,4075,4424,4475'&&
    p.join()!=='3565,3805,3976,4329,4284,4740'&&p.join()!=='4479,4454,4474,4463,4513,4509');
  const crossing=new Set([
    '4048,4406,4212,4628','4140,4313,4177,4357','4152,4308,4189,4352','4243,4273,4280,4318',
    '3870,4183,3872,4182','3817,4113,3872,4182','3802,3913,3890,4014','3814,3909,3899,4006',
    '3995,3960,4055,4039','3907,4034,3968,4107','3916,4026,3977,4100','3928,4254,3961,4296','4032,4184,4068,4226',
    '4042,4177,4078,4220','4119,4125,4129,4138,4155,4169'
  ]);
  t.kerb=t.kerb?.flatMap(p=>{
    const key=p.join();
    // End the transverse kerbs at the verges of the outer slip.
    if(key==='4012,4361,4048,4406')return [[4012,4361,4028,4381]];
    if(key==='4177,4357,4350,4565')return [[4192,4375,4350,4565]];
    if(key==='4361,4555,4189,4352')return [[4361,4555,4205,4372]];
    if(crossing.has(key))return [];
    // The western kerb runs down the centre of the northbound approach.
    // Meet the bridge edge, leaving the footway outside the carriageway.
    if(key==='3232,3350,3593,3821')return [[3180,3385,3251,3476,3449,3729,3593,3821]];
    if(key.endsWith(',2808,2894,3232,3351'))return [[...p.slice(0,-2),3180,3385]];
    // Join the lower verges with a shoulder through the crossing.
    if(key==='3870,4183,2810,5120')return [[3874,4185,3665,4364,2810,5120]];
    if(key==='3872,4182,3968,4107')return [[3874,4185,3968,4107]];
    if(key==='2605,5120,3817,4113')return [[2605,5120,3603,4291,3814,4110]];
    if(key==='3817,4113,3907,4034')return [[3814,4110,3907,4034]];
    if(key==='3801,4092,3817,4113')return [[3801,4092,3814,4110]];
    if(key==='3780,3672,3977,3936')return [[3780,3672,3891,3821]];
    if(key==='3593,3821,3801,4092')return [[3593,3821,3710,3989]];
    return [p];
  });
  if(t.lamp)for(let n=t.lamp.length-2;n>=0;n-=2){
    const x=t.lamp[n],z=t.lamp[n+1];
    if(x===3947&&z===4073||x===4030&&z===4166)(t.lamp2??=[]).push(...t.lamp.splice(n,2));
  }
}

// The coarse terrain climbs into the underside of Simei Avenue.
// Ease the lower roads down under both 1.3 m box girders.
export function simeiGrade(A:Float32Array,N:number,CELL:number,EDGE:number){
  for(let b=0;b<N;b++)for(let a=0;a<N;a++){
    const x=a*CELL-EDGE-393.3,z=b*CELL-EDGE-407.2;
    const s=.765*x-.644*z,t=.644*x+.765*z,o=b*N+a;
    // The outer slip takes the flat section 17 m farther south.
    const w=(1-smooth(16,85,Math.abs(s)))*(1-smooth(24,49,Math.max(-t,t-17)));
    A[o]+=Math.min(0,10.05-A[o])*w;
  }
}

// Traffic nodes in tile 19_-12. Both copies of the westbound road
// use the same tangent at the tile cut. Keep the lamp survey unchanged.
const slips:Pt=[244.94,39.33],feed:Pt=[172.35,92.86],through:Pt=[134.38,123.84];
const widen:Pt=[180.57,60.39],fork:Pt=[221.13,20.68];
const taper:Pt=[488.56,371.80];
export const bedokNodes={slips,feed,through,widen,fork,taper};
export function bedokTraffic(t:RawTile,roads:Road[]){
  const local=([x,z]:Pt):Pt=>[x,z-(t.j+12)*512];
  for(let i=0;i<roads.length;i++){
    const r=roads[i];
    if(r.id==='w174049695'){
      const line=([[363.44,-79.20],[326.06,-45.97],[292.29,-16.21],[277.32,-2.94],[258.54,13.57],[236.07,33.46],[213.86,53.66],[191.30,73.44],[179.95,83.26],feed] as Pt[]).map(local);
      roads[i]={...r,pts:t.j===-12?line.slice(3):[r.pts[0],[479.14,337.31],[447.96,362.39],[420.92,384.62],[401.67,400.57],[387.76,412.00],[383.15,415.83],[375.50,422.28],...line.slice(0,5)]};
    }
    if(t.j===-13&&r.id==='w44957809'){
      // The two feeder lanes no longer fit between the kerbs after this point.
      roads.push({...r,id:'w44957809-entry',pts:[r.pts[0],r.pts[1],[498.41,366.42],taper]});
      roads[i]={...r,lanes:1,pts:[taper,[435.51,401.95],[413.62,414.76],[394.35,427.58],[367.74,445.67],[355.11,453.95],[339.89,465.38],[331.72,472.75],[316.98,486.30],r.pts[r.pts.length-1]]};
    }
    if(r.id==='w699378962')roads[i]={...r,pts:[r.pts[0],...([[276.10,11.14],[253.05,30.34],slips] as Pt[]).map(local)]};
    if(t.j!==-12)continue;
    // The extra eastbound lane opens on the left before the fork.
    if(r.id==='w649605317')roads[i]={...r,pts:[...r.pts.slice(0,2),[131.40,103.22],[161.74,77.15],widen]};
    if(r.id==='w649605322')roads[i]={...r,pts:[widen,[195.07,46.87],[209.34,32.76],fork]};
    if(r.id==='w649605327')roads[i]={...r,pts:[fork,r.pts[1]]};
    if(r.id==='w34407459')roads[i]={...r,pts:[fork,[227.86,6.78],...r.pts.slice(2)]};
    if(r.id==='w34407705')roads[i]={...r,pts:[...r.pts.slice(0,-4),...[[278.29,42.63],[273.06,36.57],[266.95,32.57],[261.51,31.07],[256.36,32.72],[252.47,35.87],slips] as Pt[]]};
    if(r.id==='w383384449')roads[i]={...r,pts:[slips,[219.85,60.78],[201.30,76.01],[185.91,88.79],feed]};
    if(r.id==='w767761525')roads[i]={...r,pts:[feed,[151.15,111.16],[144.24,116.92],through]};
  }
}

// The feeder from Tampines crosses both carriageways before joining
// the westbound PIE. Its transverse kerbs belong on the flyover.
export function tampinesCrossing(t:RawTile,roads:Road[]){
  // The loop runs between the kerbs. The mapped line cuts across
  // the guardrail at the gore and leaves the asphalt near the tile edge.
  const loop=roads.find(r=>r.id==='w34407638');
  if(loop)loop.pts=[
    [168.6,177.1],[161.6,186.6],[148,199.7],[142.1,206.5],[131,220.6],[122.6,233],[111.7,251.2],
    [97.5,277.5],[85.9,300.7],[81.5,312],[77.7,320.2],[68.8,335],[57.4,350.3],[50,358.7],
    [42.1,366.5],[32.2,375],[23.3,381.8],...westSlipCut,[-16,403.1],
  ];
  const bridge=roads.find(r=>r.id==='w44957840');
  if(!bridge)return;
  bridge.pavedBends=true;
  bridge.y=[16.7,17.1,17.6,18.1,18.6,19,19,18.9,18.6,18.1,17.6];
  // Set the two end lamps back from the open joints onto the parapet.
  const lamps=t.lamp2;
  if(lamps)for(let i=0;i<lamps.length;i+=2){
    if(lamps[i]===292&&lamps[i+1]===2304)lamps.splice(i,2,341,2370);
    if(lamps[i]===461&&lamps[i+1]===3008)lamps.splice(i,2,461,2870);
  }
  const upper=new Set(['323,2553,335,2588,359,2664','385,2504,408,2574,419,2611','359,2664,376,2743','440,2690,419,2611','389,2843,389,2823,382,2776,376,2743','459,2785,458,2773,440,2690']);
  t.kerb=t.kerb?.filter(p=>!upper.has(p.join()));
}

// Keep the western tile edge fixed. Rise back to the southern ramp landing
// beyond the westbound shoulder, then descend along the curved feeder.
export function tampinesGrade(A:Float32Array,N:number,CELL:number,EDGE:number){
  for(let b=0;b<N;b++)for(let a=0;a<N;a++){
    const x=a*CELL-EDGE,z=b*CELL-EDGE,o=b*N+a;
    const s=.765*(x-36)-.644*(z-260),t=.644*(x-36)+.765*(z-260);
    const w=smooth(0,32,x)*(1-smooth(16,92,Math.abs(s)))*smooth(-30,-9,t)*(1-smooth(22,29,t));
    A[o]+=Math.min(0,12.35-A[o])*w;
    const ramp=smooth(0,12,x)*smooth(22,29,t)*(1-smooth(7,18,Math.abs(x-40+Math.max(0,z-307)*.48)))*(1-smooth(318,354,z));
    if(ramp>0)A[o]+=(17.6-.088*(z-297)-.035*(40-x)-A[o])*ramp;
  }
}
