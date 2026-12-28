import type {RawTile} from './format';
import type {Road} from '../core/types';
import {clamp} from '../core/geo';

// The two T junctions meet on one platform. Its 1.3 m girders clear the
// 10.5 m PIE by 5.5 m. Grade both approaches in the same coordinates on
// either side of the tile boundary, down to the surveyed southern bank.
export function tohGuan(t:RawTile,roads:Road[]){
  const top=17.3;
  if(t.j===-12){
    // Move the tree rooted in the northbound lanes onto the west verge.
    const trees=t.t??[];
    for(let i=0;i<trees.length;i+=5)if(trees[i]===2684&&trees[i+1]===116){
      trees[i]=2554;trees[i+1]=101
    }
  }
  for(const r of roads){
    if(!r.bridge||!r.y)continue;
    if(r.id==='w135956121'||r.id==='w22752658'){
      const west=r.id==='w135956121',end=west?532:540.1,h=west?12.3:11.1;
      r.y=r.pts.map(([,z])=>top-(top-h)*clamp((z+(t.j+13)*512-420)/(end-420),0,1));
    }
    if(t.j!==-13)continue;
    if(r.id==='w649163318')r.y=r.pts.map(([x])=>15.9+(top-15.9)*clamp((x-269.4)/79,0,1));
    if(r.id==='w136809241'||r.id==='w1385261339')r.y.fill(top);
    // Carry the eastbound slip across the cycle ramp and canal, easing
    // back to the original run before the neighbouring tile takes over.
    if(r.id==='w1385261340'||r.id==='w136809242'){
      for(const [i,[x]] of r.pts.entries()){
        if(x<=483)r.y[i]=top-(top-10.58)*clamp((x-394)/89,0,1);
        else if(x===489.8)r.y[i]=10.36
      }
    }
    // The lower return of the Ulu Pandan Park Connector circles under
    // its own upper run before landing on the towpath.
    if(r.id==='w121157368'&&r.y.length===13)
      r.y=[11.7,11.5,11.16,10.82,10.48,10.14,9.8,9.48,9.16,8.8,8.44,8.08,7.72];
  }
  if(t.j===-13&&t.lane){
    // These short curves continue the two lines already on the deck.
    t.lane=t.lane.filter(p=>{
      if(String(p[0])!=='J'||!(p[1]===3815&&p[2]===3788||p[1]===3544&&p[2]===3840))return true;
      (t.lane2??=[]).push(p);
      return false
    })
  }
}

// Jurong East Central crosses the service road, PIE and canal. Both halves
// of each clipped span use distance along the southbound carriageway.
export function jurongEastFlyover(t:RawTile,roads:Road[]){
  const station=(x:number,z:number)=>.8078*(z-77.8)-.5894*(x+(t.i+24)*512-47.4);
  for(const r of roads){
    const cycle=r.id==='w540249263';
    if(cycle||r.id==='w1374829844'||r.id==='w540249262'||r.id==='w911788415'){
      // Leave room for the road parapet and carry the joined path ends with it.
      for(const p of r.pts)if(cycle||p[0]===51.9&&p[1]===81.3||p[0]===433.5&&p[1]===255.4){
        const d=5.9-(.8078*(p[0]+(t.i+24)*512-47.4)+.5894*(p[1]-77.8));
        p[0]+=.8078*d;p[1]+=.5894*d
      }
    }
    const span=r.id==='w22752253'?[0,14.62,227.6,14.85]:
      r.id==='w22904180'?[-1.84,14.75,225.5,14.7]:
      cycle?[.18,14.6,217.65,14.8]:r.id==='w907642900'?[1.37,14.6,223.65,14.55]:null;
    if(!span)continue;
    const [a,h,b,k]=span;
    r.y=r.pts.map(([x,z])=>{
      const s=station(x,z);
      const ramp=Math.min(h+.075*Math.max(0,s-a-6),k+.07*Math.max(0,b-s-6));
      // Round the crest so the seam connector follows the slab.
      return ramp<18.6?ramp:19.35-Math.max(0,20.1-ramp)**2/3
    })
  }
  // The MRT girder overlaps the path. Round its summit over 80 m,
  // easing back to the original tracks on a 2.4% grade (heights in dm).
  for(const v of t.via??[])if(v.k==='mrt')v.y=v.y.map((h,i)=>{
    const s=station(v.p[2*i]/10,v.p[2*i+1]/10);
    const d=Math.abs(s-120);
    return Math.max(h,256-.24*(d<40?20+d*d/80:d))
  });
  // The PIE lamps must stay outside the girders. The upper row follows
  // the parapets, away from the bus lanes and the overhanging MRT deck.
  const move=(row:number[]|undefined,x:number,z:number,u:number,v:number)=>{
    if(!row)return;
    for(let i=0;i<row.length;i+=2)if(row[i]===x&&row[i+1]===z){
      row[i]=u;row[i+1]=v
    }
  };
  if(t.i===-25){
    // Keep the trunks on the verge beside the path and prune
    // the three median trees below the girders.
    const trees=t.t??[];
    for(let i=0;i<trees.length;i+=5){
      const x=trees[i],z=trees[i+1];
      if(x===4076&&z===2587){trees[i]=4066;trees[i+1]=2580}
      if(x===4154&&z===2495){trees[i]=4060;trees[i+1]=2395}
      if(x===4335&&z===2175){trees[i]=4280;trees[i+1]=2135}
      if(x===4214&&z===2294){trees[i]=4190;trees[i+1]=2277}
      if(x===4694&&z===1712||x===4785&&z===1775||x===4995&&z===1498){
        if(x===4785){trees[i]=4790;trees[i+1]=1779}
        trees[i+2]=30;trees[i+3]=12;trees[i+4]=10
      }
    }
    // Keep the approach light in the median, clear of the train.
    if(t.lamp&&!t.lamp.some((x,i)=>i%2===0&&x===4133&&t.lamp![i+1]===2683))t.lamp.push(4133,2683);
    move(t.lamp,4834,1998,4909,2073);
    move(t.lamp,4575,1830,4528,1832);
    move(t.lamp,4686,1886,4669,1947);
    move(t.lamp,4797,1565,4758,1517);
    move(t.lamp,4944,1646,4916,1608);
    move(t.lamp2,5071,1542,5028,1492);
    move(t.lamp2,4823,1865,4804,1799);
    move(t.lamp2,4492,2304,4433,2307);
    move(t.lamp2,4260,2679,4268,2534);
    move(t.lamp2,4868,1438,4914,1458);
    move(t.lamp2,4613,1770,4667,1797);
    move(t.lamp2,4429,2014,4485,2048);
    move(t.lamp2,4240,2235,4303,2299);
    move(t.lamp2,4043,2508,4186,2462);
    // Keep the separator between the slip road and the main lanes.
    const posts=t.bollard??[];
    for(let i=0;i<posts.length;i+=2)if(posts[i]>=4787&&posts[i]<=4955&&posts[i+1]>=1577&&posts[i+1]<=1671&&Math.abs(posts[i+1]-1577-.56*(posts[i]-4787))<3){
      posts[i]+=19;posts[i+1]-=26
    }
    // The canal fence meets the footway outside the raised slab.
    t.rail=t.rail?.filter(line=>line[0]!==4372||line[1]!==2536);
    for(const line of t.rail??[])if(line.join()==='4134,2364,4161,2381,4179,2356')
      line.splice(2,4,4152,2375,4170,2350);
    // Three lengths of guard cut through the mouths of the spans.
    for(const line of t.guard??[]){
      if(line[0]===4304&&line[1]===2544)line.splice(0,4,4224,2539,4083,2733);
      if(line[0]===4269&&line[1]===2393)line.splice(0,4,4202,2423,4137,2512);
      if(line[0]===4158&&line[1]===2399)line.splice(0,4,4152,2375,3945,2657)
    }
  }else{
    // Join the barrier at the parapet end, outside the northbound lanes.
    for(const line of t.guard??[])if(line.join()==='385,757,459,663')line.splice(0,2,423,718);
    const trees=t.t??[];
    for(let i=0;i<trees.length;i+=5)if(trees[i]===426&&trees[i+1]===754){
      trees[i+2]=60;trees[i+3]=20
    }
    move(t.lamp,424,896,356,841);
    move(t.lamp,221,858,204,853);
    move(t.lamp,65,1615,107,1637);
    move(t.lamp2,128,1306,73,1265);
    for(const line of t.rail??[])if(line[0]===501&&line[1]===770)line.splice(0,4)
  }
}
