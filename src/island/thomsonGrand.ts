import type {Pt,Road} from '../core/types';
import type {World} from '../core/world';
import type {Pen} from './pen';
import {bridgeDoor} from './coveredBridge';

// The second-floor footway crosses the drop-off, then climbs past
// blocks 21 and 19. Each link needs a level turn onto the main walk.
// Extend the diagonal slabs beyond the lift nodes into the tower walls.
export function grandProfile(r:Road):Road{
  if(!r.y)return r;
  if(r.id==='w585584644'&&r.y.length===28)
    return {...r,width:1.6,solidDeck:true,y:[...r.y.slice(0,5),12.1,12.95,13.8,14.5,14.65,14.7,14.65,14.48,13.95,...r.y.slice(14)]};
  if(r.id==='w585584645'&&r.y.length===3)
    return {...r,solidDeck:true,pts:[[98.6,321.42],...r.pts.slice(1)],y:[11.7,11.7,11.7]};
  if(r.id==='w585584646'&&r.y.length===4)
    return {...r,solidDeck:true,pts:[[118.7,336.35],...r.pts.slice(1)],y:[14.78,14.67,14.65,14.65]};
  if(r.id==='w585584647'&&r.y.length===3)
    return {...r,solidDeck:true,pts:[[152.9,347.19],...r.pts.slice(1)],y:[13.4,13.4,13.4]};
  // Finish the climb before the inside rail turns toward the block 19 lift.
  if(r.id==='w585584648'&&r.y.length===4)
    return {...r,solidDeck:true,pts:[[173.27,362.28],r.pts[1],[177,357.8],r.pts[3]],y:[16.36,16.36,16.3,15.3]};
  if(r.id==='w586854343'||r.id==='w599997560'||r.id==='w586854389')
    return {...r,solidDeck:true};
  // At the fork the two arms are already 60 cm apart in height
  // 3.5 m from the split. Fit the inside rails between their grades.
  if(r.id==='w586912261'||r.id==='w585584644')return {...r,width:1.6};
  return r
}

export function grandLanding(pen:Pen,world:World,foot:(x:number,z:number)=>number,r:Road){
  // The lift faces follow the tower walls. Block 25 has only 1.98 m
  // beneath the projecting balcony, including the head of the door.
  if(r.id==='w585584645')
    bridgeDoor(pen,world,[99.94,318.7],11.7,Math.atan2(20.2,2.3),1.88,.28,'lift',1.96);
  if(r.id==='w585584646'){
    bridgeDoor(pen,world,[120.04,334.72],14.75,Math.atan2(18.7,2.4),1.88,.28,'lift');
    // Keep the supports off the service loop and lower crossings.
    for(const [x,z,y] of [[117.9,316.4,13],[133.1,325.1,13.9],[124.2,330.3,14.1],[129.3,334.8,13.94],[141,329.55,13.78]]){
      const base=foot(x,z)-.2;
      pen.use('concrete',0xa3a19b).pole(x,base,z,y-base,.23,.23,10);
      world.addPost(x,z,.23,base,y)
    }
  }
  if(r.id==='w585584647')
    bridgeDoor(pen,world,[154.19,345.3],13.4,Math.atan2(17.7,1.8),1.88,.28,'lift');
  if(r.id==='w585584648')
    bridgeDoor(pen,world,[174.97,361.185],16.36,Math.atan2(17.9,1.6),1.88,.28,'lift');
  if(r.id==='w586854389'){
    // The small garden lift stands on the inside of the kerb.
    const h=Math.atan2(1.4,.8),c=Math.cos(h),s=Math.sin(h);
    const at=(u:number,v:number):Pt=>[137.4+c*u-s*v,331+s*u+c*v];
    const [x,z]=at(.45,0),base=foot(x,z)-.5;
    pen.use('concrete',0xbcb7ae).box(x,base,z,2.4,17.65-base,2.6,h);
    pen.use('metal',0x787d7e).box(x,17.65,z,2.58,.16,2.78,h,true);
    const shaft=[at(-.75,-1.3),at(1.65,-1.3),at(1.65,1.3),at(-.75,1.3)];
    world.addPoly(shaft,base,17.81);
    world.addSurface(shaft,17.81,undefined,17.81-base);
    const door=at(-.8,0);
    for(const y of [foot(...door),14.7])
      bridgeDoor(pen,world,door,y,h-Math.PI/2,1.82,.23,'lift')
  }
}
