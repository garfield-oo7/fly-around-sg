// node scripts/check/geometry.mjs
import assert from 'node:assert/strict';
import {Group,Mesh,Raycaster,Vector3} from 'three';
import {Batcher} from '../../src/core/batch';
import type {Ground} from '../../src/core/ground';
import {buildRoads} from '../../src/core/roads';
import type {RegionData,Road} from '../../src/core/types';
import {World} from '../../src/core/world';

function span(id:string,start:number,end:number,cls='footway'):Road{
  return {id,bridge:true,cls,pts:[[start,10],[end,10]],width:cls==='footway'?2.5:7,y:[5,5]}
}

function section(roads:Road[],skip=new Set<string>()){
  const meshes:Mesh[]=[],world=new World();
  world.terrain=()=>5;
  const pieces=new Batcher(new Group(),true,1,(_mat,_cast,geometries)=>{
    for(const g of geometries)meshes.push(new Mesh(g))
  });
  const data:Pick<RegionData,'roads'|'buildings'>={roads,buildings:[]};
  const ground:Pick<Ground,'height'|'shore'>={height:()=>5,shore:()=>1};
  buildRoads(data as RegionData,ground as Ground,world,pieces,skip,{pierTile:512,marks:false});
  function faces(x:number,side:number,z=10,y=4.9){
    const ray=new Raycaster(new Vector3(x-.2*side,y,z),new Vector3(side,0,0),0,.4);
    return ray.intersectObjects(meshes,false).length>0
  }
  function cap(x:number,z:number){
    const ray=new Raycaster(new Vector3(x,6,z),new Vector3(0,-1,0),0,.12);
    return ray.intersectObjects(meshes,false).some(hit=>Math.abs(hit.point.y-5.9)<.001)
  }
  return {faces,cap,world}
}

const a=span('first',30,40),b=span('second',40,50);
const {faces,world}=section([a,b]);
for(const side of [-1,1]){
  const x=side>0?30:50;
  assert(faces(x,side));
  assert(!faces(x,side,10,5.04));
  assert(!faces(40,side));
  const step=world.move(x-.1*side,10,5,.2*side,0);
  assert(Math.abs(step.x-(x+.1*side))<1e-8&&step.y===5)
}
assert(!section([a,b],new Set(['second'])).faces(40,-1));
assert(!section([span('clip',-16,4)]).faces(-16,1));
assert(!section([span('tile',502,512)]).faces(512,-1));
const road=section([span('road',30,40,'primary')]);
assert(road.faces(30,1,10,3.75));
assert(road.faces(40,-1,14,4.65));
assert(!road.faces(30,1,14,3.75));

// A turn like the Whampoa fork. The rail, panels and deck meet outside
// the end of each straight section, with no gap below the steelwork.
const bend=section([{
  ...span('bend',20,32,'primary'),pts:[[20,20],[20,32],[32,32]],y:[5,5,5],pavedBends:true
}]);
bend.world.terrain=()=>null;
for(const z of [32.5,34,35.8]){
  assert(bend.faces(15.7,1,z,5.5));
  assert(bend.cap(15.93,z));
  assert(bend.world.blocked(15.88,z,5));
  assert.equal(bend.world.groundAt(16.5,z),5);
}
assert(bend.cap(24.08,27.2));
assert(bend.cap(24.8,27.92));
assert.equal(bend.world.groundAt(15.5,35),null);
