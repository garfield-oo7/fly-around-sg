import {westWalk,eastWalk} from './bukitBatok';
import type {Pt, Road} from '../core/types';
import type {World} from '../core/world';
import {isRoadDeck,nearY} from '../core/roads';
import {along,inPoly,lineLength,offsetLine} from '../core/geo';
import type {Pen,V} from './pen';
import {depotNorth,depotSouth} from './buildingLinks';
import {dewCover} from './dewCrossing';
import {bridgeDoor,hospitalReturn,hospitalScreens,linkCover} from './coveredBridge';
import {grandLanding,grandProfile} from './thomsonGrand';
import {punggolSolid} from './punggolConnector';
import {chantekSolid} from './chantekUnderpass';

// A few walks turn back inside the 16 m margin. A majority vote along
// the line would choose a clipped copy, or draw both copies. Use the tile
// containing the complete walk, including the end beyond the seam.
const wholeSpans:Record<string,string>={
  w1272842497:'-8_6',w1272842499:'-8_6',w1162545229:'-9_7',w1162545230:'-9_6',
  w1553921067:'-33_-15',w461441405:'20_-18',
  w661298851:'8_-24',w1167399450:'8_-24'
};
export function wholeSpan(id:string,i:number,j:number){
  const owner=wholeSpans[id];
  return owner===undefined?undefined:owner===i+'_'+j
}

// The packed margin also contains unused outlines and replaced bridges.
// Only these connecting arms actually have a generated deck next door.
const adjoining:Record<string,string[]>={
  '-8_5':['w689975819'],
  '-8_6':['w1162545217','w1162545225','w1272842500','w689988553'],
  '-9_6':['w1162545207','w1272842498','w1272842499','w1162545229'],
  '-9_7':['w1162545230'],
  '2_-2':['w618575245'],'2_-3':['w1314036591'],
  '5_-25':['w1436429852'],'5_-26':['w1436429850'],
  // Garden Link and the loop deck at Tampines Eco Green.
  '20_-18':['w736677885'],'21_-18':['w461441405']
};
export function adjoiningWalks(i:number,j:number,roads:Road[],skip:Set<string>){
  const ids=adjoining[i+'_'+j];
  return ids?roads.filter(r=>r.bridge&&r.y&&skip.has(r.id)&&ids.includes(r.id)).map(r=>lookout(r,i,j)):[]
}

// Sentosa. The upper turn (layer 2) crosses the lower return without
// a shared node. Separate the two windings, keeping each spur at the
// height of its landing. Both owners need the same grade to cut rails.
const lookoutGrades:Record<string,number[]>={
  w1272842499:[24.5,24.6,24.7,24.8,24.9,25.0,25.1,25.2,25.3,25.4,25.5,25.7,25.75],
  w1272842497:[24.5,24.65,24.8,25.0,25.25,25.7,26.3,26.95,27.65,28.35,28.9,29.15,29.3,29.4,29.5],
  w1162545207:[28.4,28.65,28.9,29.0,29.1,29.2,29.3,29.4,29.45,29.5,29.5],
  w1272842498:[25.75,26.37,27.28,28.05,28.4],
  w1272842500:[27.65,27.65,27.75,27.85,27.95,28.05,28.15,28.3,28.4],
  // Both 5225 and 5230 stay level at 28.4 m until their slabs separate.
  w1162545225:[25.75,25.87,26.18,26.72,27.25,27.55,27.65,27.85,28.55,29.05,29.5,29.98,30.6,31.1,31.3,30.95,30.28,29.45,28.4,28.4,28.4,28.4,28.4,28.4,29.01,29.7,30.25,30.58,30.55,29.88,28.92,27.94,26.98,26.15,25.36,25,24.4],
  w1162545229:[21.42,21.48,21.58,21.98,23.05,24.19,25.42,26.54,27.04,26.87,25.97,24.98,24.15,24.0],
  w1162545230:[21.42,22.5,23.0,23.4,23.9,24.0,24.2,24.4,24.9,25.4,26.0,26.5,27.45,28.4,28.4,28.4,28.4,28.4,28.4,28.4,28.3,28.1,27.75,27.65,27.55],
  w1162545217:[26.18,26.7,27.1,27.35,27.15,26.6,26.35,25.95,25.65,25.5],
  w1162545222:[25,25.12],
  w1162545233:[21.58,21.52],
};
function lookout(r:Road,i:number,j:number):Road{
  const grade=lookoutGrades[r.id];
  if(!grade||!r.y)return r;
  const n=r.pts.length;
  // The first point in the north tile is a clip. Restore the actual
  // southern junction from -9_7 so only one tile draws the through span.
  if(r.id==='w1162545230'&&j===6&&n===grade.length)
    return {...r,pts:[[412.8,531.4],...r.pts.slice(1)],y:grade};
  // Turn onto the Sensoryscape path at the south fork. Keep the
  // landing level until the two sets of rails have diverged.
  if(r.id==='w1162545229'&&j===7&&n===grade.length){
    // Short rail sections leave the passage under the high end open.
    const pts:Pt[]=[],y:number[]=[];
    for(let k=0;k<=8;k++){
      pts.push([397.6+13.1*k/8,44.1-21.3*k/8]);
      y.push(15.05+6.43*k/8)
    }
    return {...r,pts:[...pts,...r.pts],y:[...y,...grade]}
  }
  if(r.id==='w1162545222'&&n===2)
    return {...r,pts:[...r.pts,[433.9,482.9]],y:[...grade,24.7]};
  if(n===grade.length)return {...r,y:grade};
  if(n>grade.length)return r;
  // Match partial copies by their uncut end.
  const tail=r.id==='w1272842499'||r.id==='w1272842500'||r.id==='w1162545229'||
    r.id==='w1162545217'&&r.pts[0][0]===-16||r.id==='w1162545207'&&i===-9&&r.pts[0][0]===528;
  return {...r,y:tail?grade.slice(-n):grade.slice(0,n)}
}

// At Portsdown the footways and slip roads share surveyed deck vertices.
// Keep the surface paths at that level and cut rails only where the decks meet.
export const portsdownDecks=new Set([
  'w44584671','w44584673','w763480553','w763480554','w763480555','w1070259026',
  'w749728940','w699029505','w699029506','w1570280744','w1570280745','w1570280746',
  'w1570280747','w726592133','w369890170','w726592131','w1307763116','w730921055'
]);

// Approaches sharing a mapped node with a deck, but cut short by the shoreline grid.
// The same world tip can occur in two clipped copies. Never extend a tile cut.
type Landing = [approach:string, end:0|-1, x:number, z:number, y:number, run:number, rise:number, width:number];
const banks:Record<string,Landing[]> = {
  w722269892: [["w1511005430",-1,-14578.2,-6249.8,1.8,2.3,-.08,2.5]],
  w545516298: [["w465771535",0,-23887.4,235,4.7,0.55,-0.025,4.5],["w545516297",-1,-23915.2,232.7,4.1,0.7,-0.077,4.5]],
  w691575064: [["w691575063",-1,-15862.8,977,3.4,0.65,0.01,6.8]],
  w539747706: [["w503661768",0,-13443,-15986.8,1.8,2.65,0.397,1.8]],
  w203976196: [["w45158057",0,-11294.4,-13516.7,4.3,2.15,0.002,3],["w203976195",-1,-11298.4,-13504.2,4.5,1.4,0.002,3]],
  w260585703: [["w1023819609",0,-11265.2,-13490.1,5.8,0.6,-0.039,2.5],["w700626453",-1,-11268.4,-13480.1,5.7,0.6,0.026,2.5]],
  w804545416: [["w804545415",0,-11484,-12550.5,5.1,0.7,-0.098,1.8]],
  w135956856: [["w719082878",-1,-10978.3,-6664.3,16.8,3.4,0.44,17],["w162780471",0,-10986.9,-6655.8,15.5,5,-0.15,17]],
  w899774744: [["w1306710314",0,-10984.8,-6679.3,15.4,1.15,0.2,2.5]],
  w465466228: [["w719082877",0,-10972.9,-6651.5,16.8,2.35,0.29,10.2],["w465466226",-1,-10981.8,-6643.1,15.5,4,-0.1,10.2]],
  w314354009: [["w104956826",-1,-9450.4,-3756.2,5.8,4.7,0.019,7.8]],
  w262885943: [["w1006761163",-1,-7100,-12951.4,26.2,1.8,0.27,2.5]],
  w188600762: [["w188600758",0,-4556,2278.2,2.1,0.9,0.135,2.5]],
  w1391341783: [["w496170275",0,-4437,2341.3,1.8,3.45,-0.0,2.5]],
  w689988555: [["w1329663765",-1,-3603.1,2426.6,2.2,0.65,0.098,2.5]],
  w1329666809: [["w121883095",-1,-3564.1,3165,2.3,3.45,-0.009,6.8]],
  w1329666810: [["w46705555",-1,-3568.9,3162.7,2.4,2.45,-0.077,6.8]],
  w880712596: [["w1535166325",-1,-885.6,-502.3,2.2,1.6,0.24,2.5]],
  w527984606: [["w528254426",-1,461.1,742.4,5.6,2.5,-0.152,4.5]],
  w876401732: [["w876401733",0,1011,-15226.6,3.7,0.6,-0.046,2.5],["w838097044",-1,1016.6,-15221.7,3.9,0.85,-0.06,2.5]],
  w541929051: [["w541929049",-1,1256.8,-9997,5.0,2.35,0.144,4.5]],
  w699209341: [["w200171708",0,1251.6,-3970.8,2.5,0.7,0.0,2.5],["w699209340",-1,1291.7,-3971.2,1.9,0.55,0.027,2.5]],
  w245015483: [["w245015484",-1,1970.1,305.6,2.4,0.85,0.128,2.5]],
  w452360045: [["w896449707",0,7659.3,-6990.9,5.1,0.55,0.003,2.5]],
  w166853587: [["w131891591",0,8114.2,-2477.9,2.8,3.3,-0.007,10.2]],
  w533482278: [["w511515685",0,8440.5,-6429,2.2,4.15,-0.134,2.5]],
  w533482285: [["w511515684",0,8267.3,-6597.2,2.4,0.6,-0.006,2.5]],
  w472847810: [["w641079242",0,8846.1,-5735.4,4.9,0.75,0.008,6.8],["w472847811",-1,8847.3,-5724.6,5.1,0.7,0.066,3.4]],
  w166741187: [["w649636777",-1,13293.4,-4960.5,1.8,8.65,0.47,10.2]],
  w166741191: [["w200159286",0,13291.3,-4991.7,1.9,8.4,0.47,10.2]],
};

// Guillemard. Follow the inside of LTA rail 18816, then its projecting
// return. A narrow slab all the way to the OSM node would fence off 27477.
const curve:Pt[]=[[453,371.5],[454.8,376.5],[458.65,381.2],[462.75,384.4],[465.38,385.93]];
const grade=[4.02,4.4,4.5,4.54,4.54];
const end=(side:number)=>offsetLine(curve,side).at(-1)!;
const tip:Pt=[478.1,380.9],bank:Pt=[480.7,386.1],lip:Pt=[478.4,388.8],bend:Pt=[470.5,388.8];
const rim=[end(-1.55),tip,bank,lip,bend,end(1.55)];
const slab=[...offsetLine(curve,-1.55),...offsetLine(curve,1.55).reverse()];

export function guillemardHeight(x:number,z:number){
  if(inPoly(x,z,rim))return grade.at(-1);
  if(inPoly(x,z,slab))return nearY(curve,grade,x,z)
}

// Support the raised walks at mapped bends clear of the lower paths.
// Where the two walks run parallel, set the column under the outer edge.
const lookoutPiers:Record<string,number[]>={
  w1272842497:[2,5,8,11,13],w1272842499:[2,5,8,11],w1272842498:[2],
  w1162545207:[2,4,8],w1272842500:[2,5],w1162545217:[2,6],
  w1162545225:[2,7,10,13,16,19,22,25,28,31,34],
  w1162545229:[10,13,16,19],w1162545230:[2,4,6,8,10,12,14,16,18,20,22]
};
export function landings(roads:Road[], skip:Set<string>, ox:number, oz:number, pen:Pen, world:World, foot:(x:number,z:number)=>number){
  for(const r of roads){
    if(ox===-3072&&oz===-9216&&r.y&&!skip.has(r.id))grandLanding(pen,world,foot,r);
    if(ox===-10752&&oz===-4608&&r.id==='w1138341763'&&r.y&&r.pts.length===4&&!skip.has(r.id)){
      // Nine 27 cm treads between the two landings. The sloping
      // supporting slab already carries continuous rails on both sides.
      const [x,z]=r.pts[1],n=9,run=(r.pts[2][1]-z)/n,rise=(r.y[1]-r.y[2])/n;
      for(let k=0;k<n;k++){
        const a=z+k*run,b=a+run,y=r.y[1]-k*rise;
        pen.use('granite',k%2?0xb2aa9d:0xaaa294).box(x,y-rise,z+(k+.5)*run,3.06,rise+.036,run);
        pen.use('tile',0xd7c692).box(x,y+.03,b-.039,2.77,.013,.06);
        // An exact hit on a riser belongs to its upper tread.
        const lip=b+1e-6;
        world.addSurface([[x-1.53,a],[x+1.53,a],[x+1.53,lip],[x-1.53,lip]],y)
      }
      bridgeDoor(pen,world,[x,505.23],r.y[2],0,3.1,.68,'lobby')
    }
    if(ox===-8704&&oz===-16384&&r.id==='w1424797643'&&r.y&&!skip.has(r.id)){
      // The upper floor at 376A projects past the footprint on the
      // inside bend. Keep its corner solid up to the handrail.
      const corner:Pt=[452.7,108.64],y=r.y[0];
      world.addWall([452.2,108.08],corner,y-.2,y+3);
      world.addWall(corner,[453.37,108.04],y-.2,y+3);
      linkCover(pen,world,r.pts,r.y);
      bridgeDoor(pen,world,[450.984,106.74],y,Math.atan2(-.741,-.672),1.6,.23,'lobby');
      bridgeDoor(pen,world,[461.067,120.27],26.59,Math.atan2(-.446,.895),1.6,.23,'lobby')
    }
    if(ox===-11264&&oz===-12800&&r.y&&!skip.has(r.id)){
      if(r.id==='w1119405978'&&r.pts.length===4){
        const [x,z]=r.pts[1],dx=r.pts[2][0]-x,dz=r.pts[2][1]-z;
        const h=Math.atan2(dx,-dz),step=Math.hypot(dx,dz)/9,rise=(r.y[1]-r.y[2])/9;
        const point=(i:number,u:number):Pt=>[x+dx*i/9+u*Math.cos(h),z+dz*i/9+u*Math.sin(h)];
        for(let i=0;i<9;i++){
          const [a,b]=point(i+.5,0),top=r.y[1]-i*rise;
          pen.use('granite',i%2?0xada89d:0xa8a193).box(a,top-rise,b,3.06,rise+.036,step,h);
          world.addSurface([point(i,-1.53),point(i,1.53),point(i+1,1.53),point(i+1,-1.53)],top)
        }
      }
      const north=r.id==='w1119405977'||depotNorth.includes(r.id);
      if(north||r.id==='w1119405987'||depotSouth.includes(r.id)){
        // Node order varies. Face away from the wall on each bank.
        const k=(r.pts[0][1]>r.pts[1][1])===north?0:1,[x,z]=r.pts[k];
        const h=north?Math.atan2(27.1,75.1):Math.atan2(-26.9,-74.5);
        bridgeDoor(pen,world,[x+.42*Math.sin(h),z-.42*Math.cos(h)],r.y[k],h,2.32,.52,'service')
      }
    }
    if(ox===-7168&&oz===-2560&&r.id==='w305516253'&&r.y&&!skip.has(r.id)){
      // The concrete fins on the Nanos facade stand 36 cm proud of its footprint.
      const [x,z]=r.pts[1],h=Math.atan2(-24,-42.6);
      bridgeDoor(pen,world,[x+.4*Math.sin(h),z-.4*Math.cos(h)],r.y[1],h,2.92,.53,'lobby')
    }
    if(ox===-1024&&oz===-4096&&r.id==='w1566878928'&&r.y&&!skip.has(r.id)){
      const [x,z]=r.pts[1],h=Math.atan2(-2.6,1.4);
      linkCover(pen,world,r.pts,r.y.map(y=>y-.06));
      hospitalReturn(pen,world,r.pts[1],r.y[1],h);
      bridgeDoor(pen,world,[x+.14*Math.sin(h),z-.14*Math.cos(h)],r.y[1],h,3.16,2.85,'lobby')
    }
    if(ox===-1024&&oz===-4096&&r.id==='w551433065'&&r.y&&!skip.has(r.id)){
      const k=r.pts.findIndex(([x,z])=>x===45.5&&z===31.5);
      const end=r.pts.findIndex(([x,z])=>x===18.7&&z===86.9);
      if(k>0&&end>k){
        const line=r.pts.slice(0,end+1),ys=r.y.slice(0,end+1);
        // The southern walk continues indoors. End the exterior at
        // the first hospital wall, with the far corner tucked into it.
        line[end]=[18.22,88.02];
        linkCover(pen,world,line,ys,line[k]);
        hospitalScreens(pen,world,line.slice(k),ys.slice(k));
        bridgeDoor(pen,world,[99.13,15.84],ys[0],Math.atan2(-.23,-.97),2.32,.63,'lobby');
        bridgeDoor(pen,world,[18.96,86.6],ys[end],Math.atan2(.668,.745),2.42,.65,'lobby')
      }
    }
    const piers=lookoutPiers[r.id];
    if(piers&&r.y&&!skip.has(r.id)&&r.pts.length>piers[piers.length-1]){
      const line=r.id==='w1162545230'||r.id==='w1162545207'?offsetLine(r.pts,1.17):r.pts;
      for(const k of piers){
        const [x,z]=line[k],base=Math.max(foot(x,z)-.4,r.y[k]-14),top=r.y[k]-.64;
        pen.use('concrete',0xa3a19b).pole(x,base,z,top-base,.23,.23,10);
        world.addPost(x,z,.23,base,top)
      }
    }
    // Close the low end of the ramp where the soffit drops below
    // standing height. The ground path can pass on either side.
    if(r.id==='w1162545229'&&!skip.has(r.id)&&r.y&&r.pts.length===23){
      const a=r.pts[0],b=r.pts[5],h=r.y[5]-.86;
      const [u,v]=offsetLine([a,b],1.54),[q,t]=offsetLine([a,b],-1.54);
      const at=([x,z]:Pt,y:number):V=>[x,y,z];
      pen.use('concrete',0xa3a19b);
      const low=r.y[0]-.86;
      for(const [p,c,start,end] of [[u,v,low,h],[v,t,h,h],[t,q,h,low]] as [Pt,Pt,number,number][]){
        pen.quad(at(p,14),at(c,14),at(c,end),at(p,start));
        world.addWall(p,c,14,Math.max(start,end),false)
      }
    }
    // Join the two edges of the generic 3.1 m slab. Only the side
    // between the bank fence and the path is open to the pavement.
    if(r.pts===curve&&!skip.has(r.id)){
      const y=grade.at(-1)!,depth=lineLength(curve)/26,a=rim[0];
      const at=([x,z]:Pt,h=0):V=>[x,y+h,z];
      world.addSurface(rim,y,undefined,depth);
      pen.use('granite',0xaaa294);
      for(let i=2;i<rim.length;i++)pen.tri(at(a,.02),at(rim[i-1],.02),at(rim[i],.02));
      pen.use('concrete',0xa3a19b);
      for(let i=1;i<rim.length;i++){
        const p=rim[i-1],q=rim[i];
        pen.quad(at(p,.02),at(q,.02),at(q,-depth),at(p,-depth));
        if(i>1)pen.tri(at(a,-depth),at(p,-depth),at(q,-depth),true)
      }
      pen.use('steel',0xa9adaf);
      for(const rail of [[end(-1.43),tip,bank],[end(1.43),bend,lip]]){
        for(let i=1;i<rail.length;i++){
          const p=rail[i-1],q=rail[i];
          for(const h of [.14,.46,.78,1.1])pen.bar(at(p,h),at(q,h),h===1.1?.03:.012);
          world.addWall(p,q,y-.2,y+1.1,false)
        }
        for(const {x,z} of along(rail,2))pen.pole(x,y,z,1.1,.025);
        const [x,z]=rail[2];
        pen.pole(x,y,z,1.1,.025)
      }
      continue
    }
    const ends=banks[r.id];
    if(!ends||!r.bridge||!r.y||skip.has(r.id))continue;
    for(const [approach,end,x,z,h,run,rise,width] of ends){
      const a=r.pts.at(end)!, b=r.pts.at(end===0?1:-2);
      if(!b||Math.abs(a[0]+ox-x)>.001||Math.abs(a[1]+oz-z)>.001||r.y.at(end)!==h)continue;
      if(!roads.some(q=>q.id===approach&&q.width===width&&!q.bridge&&!q.tunnel&&
        (q.layer??0)>=0&&q.cls!=='steps'&&q.pts.some(p=>p[0]===a[0]&&p[1]===a[1])))continue;
      const dx=a[0]-b[0], dz=a[1]-b[1], scale=run/Math.hypot(dx,dz);
      if(!Number.isFinite(scale))continue;
      const c:Pt=[a[0]+dx*scale,a[1]+dz*scale];
      const motor=isRoadDeck(r), w=Math.min(width,r.width)+(motor?1.6:.6);
      pen.use(motor?'concrete':'granite',motor?0x73716b:0xaaa294)
        .beam([a[0],h+.02,a[1]],[c[0],h+rise+.02,c[1]],w,motor?.5:.28);
      world.addStrip([a,c],w,[h,h+rise]);
    }
  }
}


// These packed bridges end over the water mask. Regrade their original vertices,
// then carry the slab, side rails and collision together to the sampled bank.
// ABC Waters has a side exit, so it uses the open landing above.
type Extension = [run:number, bank:number];
type Profile = [start:Pt, heights:number[], front?:Extension, back?:Extension, offset?:number];
const profiles:Record<string,Profile>={
  // The last slab at Tanjong Pagar Plaza dipped under the forecourt.
  w679611877:[[-1442.2,952.5],[11.65,11.8,12.2]],
  w679611879:[[-1442.2,952.5],[11.65,11.65]],
  // The Choa Chu Kang loops have short spurs. Ease both ends to the
  // shared vertices so the path meets the ring without a step.
  w1047325562:[[-12474.3,-9841.6],[14.2,14.3,14.4,14.5,14.4,14.3,14,13.7,13.4]],
  w1047741648:[[-12475.8,-9842.5],[14.3,14.2]],
  w1047741649:[[-12480.4,-9846.5],[14.1,14.3,14.4,14.4,14.4,14.3,14.4,14.5,14.5,14.4,14.3,14.3,14.1]],
  w1491462575:[[-12440.5,-9836.4],[14.2,14.15,14.1,14.1,14.2,14.2,14.2,14.2,14.2,14.2,14.1,14.1,14.05,14.1,14.15]],
  // Four arms over the West Coast pond, above the high side of the bank.
  w157966746:[[-8264.5,68.8],[21.7,22.37]],
  w157966767:[[-8264.5,68.8],[21.7,21.73]],
  // The two ends of the riverside loop share nodes with the cycleway.
  w961210324:[[5096.4,-13600.8],[7.3,7.23,7.02,6.8,6.6,6.7,6.7,6.8,6.7,6.6,6.5,6.4,6.4,6.5]],
  // The station stairs meet the upper path at node 6191064956.
  w1167399449:[[4198.7,-12287.1],[17.3,17.45,17.6]],
  // Bring the two northern approaches up to the Mandai loop.
  w310724060:[[-4164.2,-12851.6],[4.15,3.7,3.6,3]],
  w310724067:[[-4164.2,-12851.6],[4.15,4.9]],
  w310724065:[[-4191.4,-12851.3],[4.55,4.72,4.9],undefined,undefined,7],
  w864907817:[[-1708.9,-15804.3],[2.65,2.72,2.87,3.08,3.4]],
  w865274881:[[-2611.7,-14424.3],[13.7,14.5,14.65]],
  // Match the Whampoa banks so the south return does not sink into the path.
  w866502719:[[785.9,-4014.9],[5.09,4.97,4.7,4.24,4.13]],
  w641798950:[[-1619.2,722.7],[14.58,14.9,14.4]],
  w1417487141:[[-2508.7,-789.4],[6.4,6.9,6.8,6.5,6.1,5.5,4.8,4]],
  w504131930:[[-11645,-8041],[27.26,27.1,26.79,26.78]],
  w146653646:[[-16770.1,-5702.9],[3.1,3.85,3.95],undefined,[2.2,3.65]],
  w722269892:[[-14742,-6252.3],[4,3.4,2.8,2.3,1.8],undefined,undefined,24],
  w866689617:[[-11795.9,-4875.2],[7.35,7,6.5,6,5.65,5.4,5.2,5.1],undefined,[2.7,5.1]],
  w480459779:[[-9725.2,-17121.4],[5.3,4.9,4.6,4.6],[9.5,5.95]],
  w532083449:[[-230.8,-13829.1],[1.95,2.65,3.35,4,4.6],undefined,[1.35,4.63]],
  w546939880:[[3645.5,-2951],[3.7,3.85,4,4.05,4.1],undefined,[4.25,4.1]],
  w539715027:[[13279.2,-5203.1],[5.15,5.2,5.25,5.25,5.25,5.2],[1.45,5.15]],
  w952757553:[[13268.6,-5331.5],[4.2,4.25,4.3,4.4,4.5,4.55],undefined,[1.1,4.62]],
  w896423143:[[13317.4,-4496.6],[4.45,4.55,4.65,4.8,5,5.2,5.4,5.5,5.5],[3,4.45]],
  w42064036:[[14726.7,-11696.4],[4.6,4.15,3.45,2.7,1.95,1.2],[1.65,4.65],[3.5,1]],
  // Footbridges between the old fish ponds on Pulau Ubin. Their packed ends
  // hang up to 4 m above banks that the shoreline grid sets at 0.6 to 1.5 m.
  w188067613:[[13004.2,-14354.8],[1.15,1.5,1.45,.95]],
  w188069292:[[13032.9,-14237.4],[1,1.25,.95]],
  w188067615:[[13044,-14212],[1.3,1.5,1.5,1.35]],
  w188591269:[[13060.8,-14219.6],[1.35,1.5,1.5,1.25]],
  w188067618:[[12923.8,-14394.3],[.95,.95]],
  w188073799:[[13004.8,-13987.8],[1.35,1.65,1.55]],
  w188071058:[[12482.5,-14120.1],[1.25,1.65,1.55,1.05]],
  w188291287:[[11829.1,-12745],[.95,1.15,.95]],
  w188236002:[[12030.8,-13007],[1.1,1.5,1.55,1.2]],
  w189037809:[[11770.3,-13315.8],[.98,.98]],
  w236943699:[[11523.2,-13060.3],[1.05,1.25,1.05]],
  w477059132:[[13620.6,-13595.8],[1.15,1.5,1.5,1.3]],
  w477059130:[[13646.7,-13609.4],[1.05,1.3,1.05]],
};
// The mapped pedestrian line sits on Kallang Road's edge marking. Follow
// the covered walk between the canal fence and the parapet instead.
const victoriaWalk:{pts:Pt[];y:number[]}={
  pts:[[98.1,197.1],[102.8,192.7],[107.4,188.4],[112.1,184.1],[116.55,179.77],[121.5,175]],
  y:[3.73,4.3,4.9,5.3,5.6,5.48]
};
// The covered footpath and the cycleway share the slab west of Yuan Ching Road.
const jurongWest:{pts:Pt[];y:number[]}={
  pts:[[367.45,301.4],[367.8,294.9],[368.15,288.3],[368.5,281.8],[368.85,275.3]],
  y:[4.03,4.32,4.6,4.85,5.05]
};
export function canopyDeck(i:number,j:number,q:number[]){
  if(i===-25&&j===-17&&q[0]===3552&&q[1]===2347)
    return (x:number,z:number)=>nearY(westWalk.pts,westWalk.y,x,z);
  if(i===-24&&j===-17&&q[0]===1365&&q[1]===950)
    return (x:number,z:number)=>x>=138.6&&x<=148.6&&z>=96&&z<=103.5?nearY(eastWalk.pts,eastWalk.y,x,z):-Infinity;
  if(i===-30&&j===-13&&q[0]===3682&&q[1]===2999)
    return (x:number,z:number)=>nearY(jurongWest.pts,jurongWest.y,x,z);
  if(i===1&&j===-5&&q[0]===1522&&q[1]===1433)
    return (x:number,z:number)=>x>=97&&x<=123?nearY(victoriaWalk.pts,victoriaWalk.y,x,z):-Infinity;
  return dewCover(i,j,q)
}
export function bankProfile(r:Road,ox:number,oz:number):Road{
  if(!r.bridge||!r.y||r.walk)return r;
  if(punggolSolid.has(r.id)||chantekSolid.has(r.id)||r.id==='w135856653'||r.id==='w135856654')return {...r,solidDeck:true};
  // Keep the common traffic node, but start each CTE slip in its own
  // half of the approach so both outer parapets follow the deck edge.
  if(ox===512&&oz===-5632&&(r.id==='w34123955'||r.id==='w696951579')){
    const lead=offsetLine([r.pts[0],[158.05,486]],r.id==='w34123955'?-1.7:1.7);
    return {...r,pavedBends:true,pts:[...lead,...r.pts.slice(1)],y:[r.y[0],...r.y]}
  }
  if(ox===512&&oz===-2560){
    if(r.id==='w866540897')return {...r,width:2.1,pickets:0x2d5a45,...victoriaWalk};
    if(r.id==='w1319212874')return {...r,width:1.8,pickets:0x2d5a45,pts:[[114.3,177.65],victoriaWalk.pts[4]],y:[5.6,5.6]}
  }
  // The two ramp returns are 2.6 m and 2.0 m apart. Keep each
  // pair of slabs distinct instead of bridging the gap between grades.
  if(ox===8192&&oz===-10240){
    if(r.id==='w170872173'||r.id==='w170872174')return {...r,width:1.7};
    if(r.id==='w1449323082'&&r.y.length===2)return {...r,width:1.7,y:[13.5,12.7]};
    if(r.id==='w1449323083')return {...r,width:1.3}
  }
  // Turn clear of the air-con ledge at Woodgrove Ascent. Carry both
  // sides of the slab into the angled facade of car park 375.
  if(r.id==='w1424797643'&&ox===-8704&&oz===-16384&&r.pts.length===5)
    return {...r,pts:[[452.72,106.62],[450.16,107.52],r.pts[2],r.pts[3],[461.56,120.48]]};
  if(ox===-3072&&oz===-9216)return grandProfile(r);
  if(ox===-10752&&oz===-4608){
    // NorthArc 209A. Keep the full gallery width level before
    // descending the 1.5 m to the block entrance.
    if(r.id==='w1138341789')return {...r,solidDeck:true};
    if(r.id==='w1138341763'&&r.y.length===2)
      return {...r,solidDeck:true,pts:[r.pts[0],[471,502.16],[471,504.59],[471,505.56]],y:[18.3,18.3,16.8,16.8]}
  }
  // The two short crossings on Ubin have banks at 0.64–0.79 m on
  // the shoreline grid. Clear the channel with a 28 cm slab and keep
  // both ends within a walking step of the path.
  if(ox===11264&&oz===-13312&&(r.id==='w189037805'||r.id==='w189037807')&&r.y.length===2)
    return {...r,y:[.98,.98]};
  if(lookoutGrades[r.id])return lookout(r,ox/512,oz/512);
  // Carry the Afro Asia link across McCallum Street to the opposite facade.
  if(r.id==='w1567018851'&&ox===-1024&&oz===512&&r.pts[0][0]===257.5&&r.pts[0][1]===183.9)
    return {...r,pts:[[250,202.7],[249.4,197.1],[253.5,190.5],...r.pts],y:[7.9,8,8.1,...r.y]};
  if(r.id==='w157966756'&&ox===-8704&&oz===0&&r.pts.length===3)
    return {...r,pts:[r.pts[0],[443.24,66.42],r.pts[1],r.pts[2]],y:[22.1,22.19,21.7,20.45]};
  // Upper Boon Keng Road. The footpath is outside the lamp and crash rail.
  // Follow the surveyed walk between the rails to the far bank.
  if(r.id==='w883644256'&&ox===1024&&oz===-3584&&r.pts.length===19){
    const pts:Pt[]=r.pts.map(([x],k)=>k===18?r.pts[k]:[x,x>409.7?
      445.5+(512-x)*22.9/102.3:468.4+(409.7-x)*9.3/45.4]);
    return {...r,pts}
  }
  // Meet the side path at the bank as well as the two ends.
  if(r.id==='w1466144247'&&r.y.length===3)
    return {...r,pts:[r.pts[0],[436.8,355.5],r.pts[1],r.pts[2]],y:[4.1,4.26,4.17,4.1]};
  // Stop before the turn onto the Siglap connector.
  if(r.id==='w1559857632'&&ox===6656&&oz===-2560&&r.pts.length===5)
    return {...r,pts:[[289.55,61.96],...r.pts.slice(1)],y:[2.75,3.4,3.6,3.35,2.6]};
  // Continue round the Siglap bend until the path meets the lower bank.
  if(r.id==='w1531148677'&&ox===7680&&oz===-3072&&r.pts.length===2)
    return {...r,pts:[[327,352.6],[327.9,356.5],[328.7,359.7],[333,359.05]],y:[5.95,5.62,5.3,5.05]};
  // Follow the LTA north walk outside the Upper Boon Keng carriageway.
  if(r.id==='w1213275077'&&ox===1024&&oz===-3584&&r.pts.length===16)
    return {...r,pts:r.pts.map(([x],k):Pt=>[x,k===0?450.93:448.7+(369.7-x)*26.7/118])};
  // Ophir Road crosses two seams. Use the same survey line in all three copies.
  if(r.id==='w872132476'&&(ox===0&&(oz===-2048||oz===-1536)||ox===512&&oz===-1536))
    return {...r,pts:r.pts.map(([x,z]):Pt=>{
      const v=z+oz+1536;
      if(v<=-20.7)return [453.3+(v+20.7)*51/67.4-ox,z];
      if(v<0)return [469.3+v*16/20.7-ox,z];
      if(v<49.4)return [469.3+v*38.2/49.4-ox,z];
      if(v<78.4)return [507.5+(v-49.4)*21.9/29-ox,z];
      return [x,z]
    })};
  if(r.id==='w395801753'&&ox===3584&&oz===-3584&&r.pts.length===7&&r.pts[0][0]===453&&r.pts[0][1]===371.5)
    return {...r,pts:curve,y:grade};
  // Both Jurong Park Connectors cross the tips of Jurong River Bridge.
  // End the rails on the river side of each diagonal path.
  if(ox===-15360&&oz===-6656){
    if(r.id==='w1391533148'&&r.pts.length===6)
      return {...r,pts:[[177.96,329.1],...r.pts.slice(1,-1),[180.15,360.35]],y:[4.05,4.75,5.25,5.85,6,5.92]};
    if(r.id==='w992399015'&&r.pts.length===5)return {...r,width:4.8,...jurongWest};
    // Continue the parapets along w1534766894 to the bollards.
    if(r.id==='w440918811'&&r.pts.length===5)
      return {...r,pts:[...r.pts,[390.6,306.3]],y:[4.9,4.85,4.65,4.4,4.03,4]};
  }
  // Leave the square landing free for the turn onto the stairs.
  if(r.id==='w1570280747'&&ox===-7168&&oz===-512&&r.pts.length===2)
    return {...r,pts:[[189.25,37.35],r.pts[1]]};
  // Sentosa. Follow w528657908 to the cycleway, inside the east edge of
  // bridge polygon w765804127 and clear of the vehicle parapet at the bend.
  if(r.id==='w765801309'&&ox===-3584&&oz===3072&&r.pts.length===9&&r.pts[0][0]===25.3&&r.pts[0][1]===42.4){
    const approach:Pt[]=[[26.8,98.5],[24.8,89.5],[24.3,81.4],[24.7,69.1]];
    return {...r,pts:[...approach,...r.pts],y:[2.23,2.35,2.3,2.1,...r.y]};
  }
  // Telok Paku. Fit a narrower sidewalk between the guard and road bridge.
  if(r.id==='w892144943'&&ox===14848&&oz===-11776&&r.pts.length===4&&r.pts[0][0]===84.4&&r.pts[0][1]===131.3){
    const pts:Pt[]=[[87.7,117.2],[85.5,127.8],[84.65,131.3],r.pts[1],[81.7,144.6],...r.pts.slice(2)];
    return {...r,width:1.5,pts,y:[1.95,2.45,2.5,3.95,5.45,5.5,5.5]};
  }
  // Keep the inner edge of the sidewalk behind the vehicle parapet.
  if(r.id==='w899817350'&&ox===-11264&&oz===-7168&&r.pts.length===4)
    return {...r,width:1.55,pts:[[255.16,115.6],[259.67,119.7],[264.18,123.81],[268.71,127.88]],y:[20.36,20.55,20.29,19.72]};
  // The Mandai spiral crosses its own approach. A 3.1 m slab filled
  // the 2.4 m turn and left less than a metre below the upper flight.
  // Keep the covered path clear at the crossing, easing both upper arms
  // back to the raised walk in the west and the bank in the east.
  if(ox===-8704&&oz===-13824){
    if(r.id==='w1166189220'&&r.y.length===12)
      return {...r,y:[...r.y.slice(0,5),44.95,45.32,45.55,45.83,46.1,46.32,46.5]};
    if(r.id==='w1170054365'&&r.y.length===5)return {...r,y:[46.5,46.2,46,45.8,45.32]};
    if(r.id==='w1170054366'&&r.y.length===7)return {...r,width:1,y:[44.8,45.21,45.65,45.98,46.28,46.46,46.5]};
    if(r.id==='w1170054367'&&r.y.length===5)return {...r,width:1,y:[43.24,43.54,43.97,44.41,44.8]}
  }
  // Geylang Park Connector. The two flights are only 2.1 m apart.
  // Set the return above the bank and keep the landing level across it.
  if(ox===3072&&oz===-2560){
    if(r.id==='w533020562'&&r.pts.length===4)return {...r,width:1.25,y:[4.5,4.5,4.28,3.88]};
    if(r.id==='w546715563'&&r.pts.length===3)return {...r,width:1.25,y:[5,4.75,4.5]};
  }
  // The short bridge ends on the waterline. Follow both footpaths
  // onto dry ground before stopping the deck and its rails.
  if(r.id==='w722269776'&&ox===-14848&&oz===-5120&&r.pts.length===3)
    return {...r,pts:[[478.86,217.32],...r.pts,[475.55,206.35]],y:[3.08,3.15,3.45,3.15,3.12]};
  // The north approach turns west. Stop the rails on the
  // dry side of the waterline and leave room for the turn in both clips.
  if(r.id==='w975334419'&&r.pts.length===4&&oz===-5120&&Math.abs(r.pts[0][0]+ox+14326.8)<.001)
    return {...r,pts:[...r.pts.slice(0,3),[r.pts[3][0],206.2]],y:[3.76,4.05,3.78,3.21]};
  const profile=profiles[r.id];
  if(!profile)return r;
  const [[x,z],heights,front,back,n=0]=profile;
  if(r.pts.length!==n+heights.length||Math.abs(r.pts[0][0]+ox-x)>.001||Math.abs(r.pts[0][1]+oz-z)>.001)return r;
  const y=[...r.y.slice(0,n),...heights],pts=r.pts.slice();
  function extend(a:Pt,b:Pt,run:number):Pt{
    const dx=a[0]-b[0],dz=a[1]-b[1],k=run/Math.hypot(dx,dz);
    return [a[0]+k*dx,a[1]+k*dz]
  }
  if(front){pts.unshift(extend(pts[0],pts[1],front[0]));y.unshift(front[1])}
  if(back){pts.push(extend(pts.at(-1)!,pts.at(-2)!,back[0]));y.push(back[1])}
  return {...r,pts,y}
}
