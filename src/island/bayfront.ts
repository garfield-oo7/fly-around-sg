import type {Batcher} from '../core/batch';
import type {World} from '../core/world';
import type {Pt,Road} from '../core/types';
import {lerp,offsetLine} from '../core/geo';

// The promenade is a storey below Bayfront. Split the overlap at a common
// station on its straight run, where both offsets have the same tangent.
export function bayfront(i:number,roads:Road[],skip:Set<string>,b:Batcher,w:Pick<World,'addPost'>,openings:Map<Road,Pt[][]>){
  // Grade copies of the four footways. The worker caches the decoded
  // roads and can rebuild this tile many times as the player returns.
  function copy(id:string){
    const k=roads.findIndex(r=>r.id===id);
    const r=roads[k];
    if(!r?.y||r.y.length!==r.pts.length||r.pts.length<2)return;
    const pts=r.pts.map(([x,z]):Pt=>[x,z]);
    return roads[k]={...r,pts,y:r.y.slice()}
  }
  const low=copy('w160588656');
  if(!low)return;
  const seam=low.pts.findIndex(([x])=>x===(i?12.1:524.1));
  if(seam<1||seam>=low.pts.length-1)return;
  // The promenade crosses open water. Keep one pile at each selected
  // packed station, including just one in the shared margin.
  for(const [k,[x,z]] of low.pts.entries()){
    if(!(i?[26,46.9,68.6]:[499.6,517.1]).includes(x))continue;
    const top=low.y[k]-.8;
    b.cyl(.45,.45,top+1,'concrete',0xa3a19b,{x,y:-1,z},10);
    w.addPost(x,z,.45,-1,top)
  }
  skip.delete(low.id);
  if(!i){
    low.pts=low.pts.slice(0,seam+1);low.y=low.y.slice(0,seam+1);
    skip.add('w162525603');skip.add('w162525604');
    return
  }
  low.pts=low.pts.slice(seam);low.y=low.y.slice(seam);
  const link=copy('w162525603'),cycle=copy('w162525604'),walk=copy('w618575232');
  const carriageway=(id:string)=>roads.find(r=>r.id===id&&r.y&&r.pts.length>1);
  const north=carriageway('w160588637'),south=carriageway('w763513331');
  const west=carriageway('w160588639'),ramp=carriageway('w651874715');
  if(!cycle||!walk||!north||!south||!west||!ramp)return;

  cycle.deckTint=0xa3483e;
  // Set back the cycle rails on dry land for the two right-angle turns.
  cycle.pts[0][1]+=1.5;
  cycle.pts[cycle.pts.length-1][1]-=1.5;
  // The mapped east tip falls inside the parapet. Run to the abutment.
  walk.pts.unshift([...north.pts[0]]);
  walk.y.unshift(2.5);
  // Follow the respective carriageway sections, tapering to the mapped
  // landings. The east sidewalk must clear the wider southern parapet.
  for(const r of [cycle,walk]){
    skip.delete(r.id);
    const east=r===walk;
    const lanes=east?[north,south]:[west,ramp];
    for(const [k,p] of r.pts.entries()){
      const z=p[1];
      profile:for(const lane of lanes)for(let j=1;j<lane.pts.length;j++){
        const [x0,z0]=lane.pts[j-1],[x1,z1]=lane.pts[j];
        if(z1===z0)continue;
        const t=(z-z0)/(z1-z0);
        if(t<0||t>1)continue;
        const h=lerp(lane.y![j-1],lane.y![j],t);
        r.y[k]=Math.min(h,2.5+.075*Math.min(z-r.pts[0][1],r.pts[r.pts.length-1][1]-z));
        const x=lerp(x0,x1,t),edge=(lane.width+1.6)/2;
        if(east)p[0]=Math.max(p[0],x+edge+(r.width+.6)/2);
        // Carry each walk on the neighbouring box girder. Keep these
        // brackets above the lower walk and clear of both abutments.
        if(k%2===0&&r.y[k]>6.5)
          b.bar([x+(east?1:-1)*edge*.6,h-1,z],[p[0],r.y[k]-.75,z],.32,'concrete',0x969590,8);
        break profile
      }
    }
  }
  // Match the end of the widened road, then turn onto w474174803.
  walk.pts[walk.pts.length-1][0]=south.pts[south.pts.length-1][0]+(south.width+1.6+walk.width+.6)/2;
  // Only the east half of the transverse way leaves the handmade Helix.
  if(!link||link.pts.length<4)return;
  link.pts=link.pts.slice(1);
  // Start normal to the east Helix rail. The six metres include both
  // 30 cm margins added by bridgeTop.
  link.pts[0]=[.80,274.42];
  link.pts[1]=[2.8,274.84];
  link.width=5.4;
  link.deckTint=0x999b99;
  const [x,z]=link.pts[link.pts.length-1];
  const join=cycle.pts.findIndex(p=>p[0]===x&&p[1]===z);
  if(join<1||join>=cycle.pts.length-1)return;
  // Allow two centimetres for the bend and centimetre mesh rounding.
  const [u,v]=offsetLine(cycle.pts,(cycle.width+.6)/2-.02)[join];
  if(Math.abs(x-u)<.1)return;
  skip.delete(link.id);
  // Cut the west rail to the full surveyed junction, but stop the slab
  // at the deck edge. Turn the last metre perpendicular to the cycleway.
  const half=(link.width+.6)/2;
  openings.set(cycle,[[...offsetLine(link.pts,half),...offsetLine(link.pts,-half).reverse()]]);
  link.pts[link.pts.length-1]=[u,v];
  link.pts.splice(-1,0,[u-1,v-(z-v)/(x-u)]);
  link.y=link.pts.map((_,k)=>cycle.y[join]+(k===link.pts.length-1?0:.02));
}
