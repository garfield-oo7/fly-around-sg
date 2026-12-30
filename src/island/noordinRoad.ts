import type {Pt,Road} from '../core/types';
import {dist} from '../core/geo';
/* Jalan Batu Ubin and Jalan Noordin on Pulau Ubin, tiles 23_-29 to 24_-26. LTA's kerbs show one road, 4 m wide, with its guard rail 40 cm
   outside the seaward kerb. OpenStreetMap's line wanders up to 5 m to either side of it. The asphalt was grown from that line, so near
   12355,-13874 it lay on both sides of the rail, and trees stood on the real road. The line below runs midway between the kerbs. */
const LINE:Pt[]=[
  [12166.85,-13191.58],[12173.7,-13201.9],[12184.9,-13212],[12212.1,-13234],[12221.1,-13241.9],[12277.7,-13295.6],[12283.9,-13302.2],
  [12291.7,-13311.3],[12297.3,-13319.6],[12316.3,-13351.4],[12321.8,-13359.7],[12326.7,-13366.1],[12341,-13382.8],[12342.3,-13385.5],
  [12342.9,-13388.4],[12344.5,-13407.4],[12345.6,-13416.3],[12352,-13458.8],[12355.8,-13486.6],[12357.7,-13497.4],[12359.7,-13506.2],
  [12362.1,-13514.8],[12371.7,-13538],[12377.7,-13549.5],[12382.2,-13556.1],[12384.7,-13559.2],[12389,-13563.4],[12395.3,-13568.3],
  [12401.3,-13571.9],[12440.1,-13592.8],[12453.3,-13599.9],[12465.1,-13605.4],[12495.2,-13615.5],[12498.4,-13618.8],[12498.1,-13623.2],
  [12492.2,-13634.7],[12490.1,-13640.3],[12479.2,-13687.1],[12475.9,-13697.6],[12473.6,-13703.1],[12470.5,-13709.4],[12465.6,-13717],
  [12459.7,-13725],[12444.4,-13743.6],[12439.2,-13750.9],[12432.1,-13761.8],[12430.4,-13765.4],[12425.5,-13781.7],[12422.7,-13789.2],
  [12417.2,-13800.9],[12413.3,-13808],[12408.4,-13815.5],[12400.6,-13825.9],[12387.6,-13841.1],[12375.6,-13853.2],[12350.6,-13874.7],
  [12347.1,-13878.3],[12344,-13882.2],[12341,-13887.4],[12338.8,-13893],[12337.1,-13899.8],[12335.8,-13907.7],[12333.1,-13934.5],
  [12331.2,-13942.3],[12329.4,-13947],[12322.5,-13961.4],[12312.2,-13979.7],[12306.7,-13988.1],[12288.6,-14013.3],[12279.1,-14027.3],
  [12274.8,-14034.1],[12270.49,-14043.19],[12272.9,-14055.46],[12265.1,-14073.6],[12263.5,-14079.3],[12263.3,-14082.3],[12263.9,-14086.3],
  [12265.7,-14092],[12278.3,-14120.4],[12283,-14128],[12291.7,-14137.6],[12294.7,-14142.9],[12296.3,-14146.5],[12301.6,-14161.6],[12304.7,-14169],
  [12308.4,-14175],[12317.3,-14185.8],[12319.5,-14189.1],[12322.2,-14194.4],[12326.6,-14206.7],[12330.9,-14223.1],[12333.2,-14230.8],
  [12334.4,-14233.5],[12337.3,-14237.6],[12346.8,-14247.8],[12353.6,-14256.5],[12366.1,-14274.6],[12377.3,-14292.4],[12401.2,-14323.2],
  [12407.1,-14330],[12418.5,-14341.2],[12422.4,-14345.8],[12428.8,-14355.9],[12429.2,-14359.9],[12428.9,-14362.9],[12411.1,-14405.3],
  [12406.1,-14416.3],[12397.7,-14432.2],[12390.4,-14447.5],[12386.3,-14455.5],[12384.2,-14458.9],[12373.4,-14474.5],[12367.8,-14485.2],
  [12365,-14492.7],[12363.5,-14500.5],[12363.7,-14524.5],[12362.6,-14527.2],[12359.3,-14532.3],[12357.8,-14533.6],[12353.2,-14535.6],
  [12273.6,-14565.2],[12268.2,-14568],[12266.6,-14569.2],[12261.6,-14575.4],[12260.8,-14577.2],[12260.4,-14579.2],[12262.6,-14581.5],
  [12263.6,-14586.2],[12266.6,-14590.6],[12274,-14600.1],[12274.2,-14601.1],[12273.8,-14607.1],[12272.7,-14609.9],[12270.7,-14613.3],
  [12254.5,-14629.6],[12244.2,-14639.1],[12233.6,-14648.3],[12225.9,-14654.6],[12222.6,-14656.9],[12218,-14659],[12212.2,-14660.1],
  [12206.2,-14660.4],[12193.2,-14660.1],[12191.2,-14659.8],[12188.2,-14660.3],[12177.6,-14665.8],[12166.3,-14672.2],[12150.9,-14683.4],
  [12124.5,-14706.3],[12117.9,-14712.5],[12114.8,-14716.4],[12112.6,-14720.9],[12111,-14726.7],[12110.6,-14732.6],[12111.1,-14741.6],
  [12110.9,-14746.6]];
const WIDTH=4;
/** Where each mapped way begins and ends on that line. Noordin Bridge, between 71 and 72, keeps its own way and deck. */
const WAYS:Record<string,[from:number,to:number]>={
  w647097415:[0,19],w647097416:[19,33],w646864300:[33,46],w54928134:[46,71],w54710643:[72,129],w656257997:[129,LINE.length-1]
};
/** Tiles hold their roads up to this far past their edge. */
const PAST=16;

/** The parts of a line inside a tile and its margin, cut at the edge. */
function clip(line:Pt[]){
  const runs:Pt[][]=[],lo=-PAST,hi=512+PAST;let run:Pt[]=[];
  for(let k=1;k<line.length;k++){
    const [ax,az]=line[k-1],[bx,bz]=line[k];let from=0,to=1;
    for(const [p,d] of [[ax,bx-ax],[az,bz-az]]){
      if(!d){if(p<lo||p>hi)to=-1;continue}
      const u=(lo-p)/d,v=(hi-p)/d;
      from=Math.max(from,Math.min(u,v));to=Math.min(to,Math.max(u,v))
    }
    if(from>=to){run=[];continue}
    const at=(t:number):Pt=>[ax+(bx-ax)*t,az+(bz-az)*t];
    if(!run.length||from>0)runs.push(run=[at(from)]);
    run.push(at(to));
    if(to<1)run=[]
  }
  return runs
}
function off(p:Pt,line:Pt[]){
  let best=Infinity,at=line[0];
  for(let k=1;k<line.length;k++){
    const [a,b]=[line[k-1],line[k]],dx=b[0]-a[0],dz=b[1]-a[1];
    const t=Math.max(0,Math.min(1,((p[0]-a[0])*dx+(p[1]-a[1])*dz)/(dx*dx+dz*dz||1))),q:Pt=[a[0]+dx*t,a[1]+dz*t],d=dist(p,q);
    if(d<best){best=d;at=q}
  }
  return {d:best,at}
}
const FOOT=/^(footway|path|steps|cycleway|track)$/;

/** Call before the asphalt and the trees are placed. */
export function noordinRoad(i:number,j:number,roads:Road[],asphalt?:{poly:Pt[]}[]){
  if(i!==23&&i!==24||j<-29||j>-26)return;
  const line=LINE.map(([x,z]):Pt=>[x-i*512,z-j*512]);
  const mine=roads.filter(r=>WAYS[r.id]);
  // Only the map this line was made for. A redrawn road keeps its own.
  if(!mine.length||mine.some(r=>r.pts.some(p=>off(p,line).d>7)))return;
  const old=mine.map(r=>r.pts),others=roads.filter(r=>!WAYS[r.id]&&!FOOT.test(r.cls)&&!r.bridge).map(r=>r.pts);
  // The shipped asphalt follows the old line. RoadMask fills the road between its kerbs from the new one. Where a shape goes on along
  // another road, that part stays.
  const reach=(p:Pt,lines:Pt[][])=>Math.min(...lines.map(l=>off(p,l).d));
  if(asphalt)for(let k=asphalt.length;k--;){
    const poly=asphalt[k].poly.filter(p=>reach(p,old)>reach(p,others));
    if(poly.length<3)asphalt.splice(k,1);
    else asphalt[k].poly=poly
  }
  // Paths and side roads that met the old line go on to the new one, at the same junction where there was one.
  const joints=Object.values(WAYS).flat().map(k=>line[k]);
  for(const r of roads)if(!WAYS[r.id]&&!r.y)for(const end of [0,r.pts.length-1]){
    const p=r.pts[end];
    if(!old.some(l=>l.some(q=>dist(p,q)<.05)))continue;
    const to=joints.find(q=>dist(p,q)<5)??off(p,line).at;
    if(dist(p,to)>.5)r.pts=end?[...r.pts,to]:[to,...r.pts]
  }
  for(const id in WAYS){
    const first=mine.find(r=>r.id===id);
    if(!first)continue;
    const [from,to]=WAYS[id],at=roads.indexOf(first);
    for(let k=roads.length;k--;)if(roads[k].id===id)roads.splice(k,1);
    roads.splice(at,0,...clip(line.slice(from,to+1)).map(pts=>({...first,pts,width:WIDTH})))
  }
}
