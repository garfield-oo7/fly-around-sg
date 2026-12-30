// node scripts/check/geometry.mjs
import assert from 'node:assert/strict';
import {DoubleSide, Group, Mesh, Raycaster, Vector3} from 'three';
import {Batcher} from '../../src/core/batch';
import {buildRoads} from '../../src/core/roads';
import {World} from '../../src/core/world';
import {buildBuildings} from '../../src/kit/buildings';
import type {Ground} from '../../src/core/ground';
import type {Pt, RegionData, Road} from '../../src/core/types';

function deck(id:string,pts:Pt[],y=5):Road{
  return {id,pts,width:2.5,bridge:true,cls:'footway',y:pts.map(()=>y)}
}
function fixture(roads:Road[],skip=new Set<string>(),adjoining?:Road[],footHeight?:(x:number,z:number)=>number,openings?:Map<Road,Pt[][]>){
  const w=new World(),meshes:Mesh[]=[];
  w.terrain=()=>null;
  const b=new Batcher(new Group(),true,1,(_m,_c,geos)=>{
    for(const g of geos)meshes.push(new Mesh(g))
  });
  buildRoads({roads} as RegionData,{} as Ground,w,b,skip,{marks:false,adjoining,footHeight,openings,pierTile:adjoining?512:undefined});
  b.spill(true);
  function hits(from:[number,number,number],dir:[number,number,number],length:number){
    const ray=new Raycaster(new Vector3(...from),new Vector3(...dir).normalize(),0,length);
    return ray.intersectObjects(meshes,false).length>0
  }
  function walk(...pts:Pt[]){
    for(const path of [pts,[...pts].reverse()]){
      let [x,z]=path[0];
      for(const [a,c] of path.slice(1)){
        const m=w.move(x,z,5,a-x,c-z);
        assert(m.y===5&&Math.hypot(m.x-a,m.z-c)<.01,'Blocked path '+JSON.stringify(path));
        assert(!hits([x,6.1,z],[a-x,0,c-z],Math.hypot(a-x,c-z)),'Visible rail across an open path');
        x=m.x;z=m.z
      }
    }
  }
  function guard(x:number,z:number,dx:number,dz:number){
    const m=w.move(x,z,5,dx,dz);
    assert(m.y===5&&Math.hypot(m.x-x,m.z-z)<1.55,'Unguarded edge at '+[x,z]);
    assert(hits([x,6.1,z],[dx,0,dz],1.6),'Invisible guard at '+[x,z])
  }
  function paving(x:number,z:number,y:number){
    const ray=new Raycaster(new Vector3(x,y+1,z),new Vector3(0,-1,0),0,2);
    const top=ray.intersectObjects(meshes,false)[0],floor=w.groundAt(x,z,y);
    assert(top&&floor!==null&&Math.abs(top.point.y-.02-floor)<.001,'Unsupported paving at '+[x,z])
  }
  return {w,hits,walk,guard,paving}
}
const through=deck('main',[[-8,0],[0,0],[8,0]]);
// A short crossing with a path flush on one side and a drain on the other.
const drain=fixture([deck('drain',[[-2,0],[2,0]])],new Set(),undefined,(_,z)=>z>0?3:5);
drain.walk([-2,0],[2,0]);
drain.guard(0,0,0,3);
assert(!drain.hits([0,6.1,0],[0,0,-1],2),'A rail blocks the level path');
const branch=deck('branch',[[0,0],[0,8]]);
const tee=fixture([through,branch]);
tee.walk([-5,0],[0,0],[0,5]);
tee.walk([5,0],[0,0],[0,5]);
tee.walk([-5,0],[5,0]);
tee.guard(.07,0,0,-3);
tee.guard(0,3,3,0);
const bend=fixture([deck('short',[[-4,0],[0,0]]),branch]);
bend.walk([-3,0],[0,0],[0,5]);
bend.guard(-2,0,0,-3);
bend.guard(0,0,2,-2);
assert(bend.hits([.55,5.5,-.55],[0,-1,0],.6),'Missing corner surface');
// A separately built grating joins at the corner of two slabs at Rifle Range.
// Clear only its mouth. The control above has the same bend without a grating.
const arm=deck('arm',[[-6,0],[0,0]]);
const entry=fixture([arm,branch],new Set(),undefined,undefined,
  new Map([[arm,[[[-.6,-.6],[.6,.6],[3.6,-2.4],[2.4,-3.6]]]]]));
entry.walk([0,0],[.72,-.72]);
assert(!entry.hits([0,6.1,0],[1,0,-1],2),'Cross rail blocks the grating');
entry.guard(-.6,0,0,-3);
entry.guard(0,.6,3,0);
assert(bend.hits([.55,3,-.55],[0,1,0],2),'Missing corner underside');
assert(bend.hits([1,4.85,-1],[-1,0,1],.8),'Missing corner fascia');
assert.equal(bend.w.groundAt(.55,-.55),5);
const deeper=fixture([deck('short',[[-4,0],[0,0]]),deck('deep',[[0,0],[0,26]])]);
assert(deeper.hits([.4,4.35,-.1],[0,0,1],.2),'Open triangle under the deeper slab');
// A return shorter than the half-width has paving beyond both rectangular strips.
const tight=fixture([deck('approach',[[-9,0],[-5,0]]),deck('return',[[-5,0],[0,0],[0,1],[4,1]])]);
assert(tight.hits([.72,6,-.72],[0,-1,0],1.1),'Missing outside of the return');
assert.equal(tight.w.groundAt(.72,-.72),5);
const loop=fixture([deck('loop',[[-6,0],[0,0],[5,5],[10,0],[5,-5],[0,0]])]);
loop.walk([-5,0],[0,0],[3,3]);
loop.walk([3,-3],[0,0],[3,3]);
loop.guard(3,3,2,-2);
// Never punch a hole for a different storey, a skipped span or a nearby endpoint.
fixture([through,deck('high',branch.pts,10)]).guard(.07,0,0,3);
fixture([through,branch],new Set(['branch'])).guard(.07,0,0,3);
fixture([through,deck('near',[[0,.2],[0,8]])]).guard(.07,0,0,3);
// The return is in the margin of the one tile that builds both flights.
// Guard its outside corner even when the other tile draws neither flight.
const first=deck('first',[[2,-3],[9,-3]]),second=deck('second',[[9,-3],[9,4]]);
const margin=fixture([first,second],new Set(),[]);
margin.walk([4,-3],[9,-3],[9,1]);
margin.guard(9,-3,2,-2);
assert.equal(margin.w.groundAt(9.55,-3.55),5);
// A margin copy provides the cuts, but cannot duplicate a neighbour's deck.
const cross=fixture([first,second],new Set(['second']),[second]);
assert.equal(cross.w.groundAt(9,2),null);
assert(!cross.hits([9,6.1,-3],[0,0,1],2));
const opposite=fixture([first,second],new Set(['first']),[first]);
const corners=[cross,opposite].filter(t=>t.hits([9.55,5.5,-3.55],[0,-1,0],.6));
assert.equal(corners.length,1);
assert.equal(corners[0].w.groundAt(9.55,-3.55),5);
// A sampled single step on the same layer follows the host walk.
const spur=deck('spur',branch.pts,5.3);
const adjusted=fixture([through,spur]);
assert.equal(adjusted.w.groundAt(0,.25),5.009375);
assert.deepEqual(spur.y,[5.3,5.3]);
assert(adjusted.w.groundAt(0,7.99)!>5.29);
const otherLayer=fixture([through,{...spur,layer:2}]);
assert.equal(otherLayer.w.groundAt(0,.25),5.3);
assert(otherLayer.hits([.07,6.1,0],[0,0,1],1.6));
assert(otherLayer.w.move(.07,0,5,0,3).z<1.2);
// Short, steep flights must not borrow the next tread at a bend.
const curved=fixture([{...deck('spiral',[[0,0],[.6,0],[1.1,.7],[1.1,1.6]]),
  cls:'steps',width:1,y:[5,5.3,5.73,6.17]}]);
for(const [x,z,y] of [[.45,0,5.225],[.85,.35,5.515],[1.1,.96,5.73+.26*.44/.9]]){
  assert(Math.abs(curved.w.groundAt(x,z)!-y)<.001);
  assert(curved.hits([x,y+.025,z],[0,-1,0],.01),'Stair mesh differs from its footing')
}
// On the outside of a turn the paving reaches beyond both rectangular strips.
const outside=fixture([deck('long bend',[[420.4,37.5],[420.6,32.7],[413.6,32.1]],14.4)]);
outside.paving(421.35,32,14.4);
assert.equal(outside.w.groundAt(422.5,30.8),null);
assert.equal(outside.w.groundAt(413.45,32.1),14.4);
const slope=fixture([{...deck('sloping bend',[[197,469.9],[201.4,473.2],[202.7,471.5]]),y:[17.8,19.3,19.2]}]);
slope.paving(201.4,474.1,19.3);
// Keep the overlap at a clipped tile end and the lower return of a folded path.
const tileEnd=fixture([{...deck('tile end',[[517.1,399.8],[522.3,395.8],[527.5,391.7],[528,391.4]]),y:[16.6,16.1,15.6,15.7]}]);
assert.equal(tileEnd.w.groundAt(528.1,391.34),15.7);
const fold=fixture([{...deck('fold',[[412.6,154.1],[413.7,159.9],[412.2,164.1],[410.7,168.3],[408.5,168.4],
  [410.2,164.1],[411.8,159.9],[410.4,159.3],[408.6,163.6]]),y:[15.3,15.5,15.7,15.8,15.9,15.9,15.9,15.9,16]}]);
assert(Math.abs(fold.w.groundAt(413.52125,158.9575,15.4675)!-15.4675)<.001);
// The two clipped sides of a join can round a shared point in opposite
// directions after translation to world space. Test the edge itself.
function edge(i:number,j:number,line:Pt[],ys:number[],x:number,z:number,y:number){
  const w=new World();
  w.terrain=()=>null;
  w.addStrip(line.map(([u,v])=>[i*512+u,j*512+v]),3.1,ys,undefined,'corners');
  const m=w.move(x-.01,z,y,.01,0);
  assert(m.y!==null&&Math.abs(m.y-y)<1e-6&&Math.abs(m.x-x)<1e-6,'Gap along the bend at '+[x,z])
}
edge(-20,-8,[[14.1,142.5],[14.6,139.4],[9.3,137.5],[3.9,135.5]],[16.8,17.1,17.4,17.3],
  -10224.330240369902,-3957.231588232559,17.1);
edge(-6,-34,[[252.9,83.8],[249.7,79],[247.4,80.8],[243.5,74.8],[239.5,68.9],[235.5,62.9],[231.5,57],[234,55.4]],
  [7.1,7.3,7.4,7.4,7.2,6.9,6.3,6],-2841.3516386216797,-17351.175163441916,6.3);
// At Thomson Grand the bridge meets the first residential floor. Collision
// alone cannot detect a canopy or a balcony drawn across the landing.
function liftFace(id:string,poly:Pt[],height:number){
  const meshes:Mesh[]=[];
  const batch=new Batcher(new Group(),true,1,(_m,_c,geos)=>{
    for(const g of geos){
      const m=new Mesh(g);
      m.material.side=DoubleSide;
      meshes.push(m)
    }
  });
  const tower={id,poly,h:67.5,levels:22,minH:0,hSource:'l',f:'condo',kind:'residential'};
  buildBuildings([tower],{batch,ground:{height:()=>height} as Ground,world:new World(),
    detail:()=>1,facades:{},skip:new Set(),origin:[-3072,-9216]});
  batch.spill(true);
  return (x:number,z:number,y:number)=>{
    const ray=new Raycaster(new Vector3(x,y,z),new Vector3(0,1,0),0,5);
    return ray.intersectObjects(meshes,false)[0]?.distance??Infinity
  }
}
const block19=liftFace('w585584614',[[156,354.8],[157.7,372.3],[175.7,370.6],[174.1,352.7]],12.7);
const block23=liftFace('w466388602',[[101.3,327],[103.1,345.7],[121.1,344.1],[118.7,325.4]],11.14);
assert(block19(176.83,356.5,16.1)>1.7,'Canopy through the ramp');
for(const headroom of [block19(175.52,359.3,16.48),block23(120.7,332.58,14.84)])
  assert(headroom>1.7&&headroom<4,'Keep the balcony above the path and the lift landing clear');
console.log('Footbridge bends, junctions, grades, loops, railings and tile margins passed');
