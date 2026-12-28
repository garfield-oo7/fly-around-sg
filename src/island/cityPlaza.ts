import {box,segDist} from '../core/geo';
import type {RawTile} from './format';
import type {Pt,RegionData} from '../core/types';
import type {World} from '../core/world';
import type {Pen,V} from './pen';

// Follow LTA railings 11760 and 18816 around the bend to the next
// bridge. The last point rejoins the original bank just past its mouth.
const shore:Pt[]=[[16,2619],[10,2807],[-2,3184],[-12,3478],[-21,3500],[-34,3549],[-51,3602],
    [-75,3652],[-104,3699],[-137,3743],[-161,3762],[-206,3802],[-244,3828],
    [-279,3842],[-313,3849],[-358,3888],[-408,3898]];

// The path and landing follow a concrete quay. The usual grass/water
// test reaches 1.5 m across it, plus half a soil pixel diagonal.
// Work in the same decimetres as the survey.
const bounds=box(shore),reach=15+5*Math.SQRT2;
export function onCityQuay(x:number,z:number){
  const u=(x-4096)*10,v=(z+3584)*10;
  if(u<bounds.x0-reach||u>bounds.x1+reach||v<bounds.z0-reach||v>bounds.z1+reach)return false;
  return shore.some((p,i)=>i>0&&segDist(u,v,shore[i-1],p)<=reach)
}

// The LTA east-bank path and fence sit in the canal on the coarser
// river outline. Fit both copies of the shore just outside the fence.
export function cityBank(t:RawTile){
  if(t.j!==-7||(t.i!==7&&t.i!==8))return;
  const x=(8-t.i)*5120;
  const land=Array.isArray(t.land)?t.land:[];
  const river=t.a?.filter(a=>a.id==='w46342764')??[];
  for(const {p} of [...land,...river]){
    for(let k=0;k+13<p.length;k+=2){
      const clipped=t.i===8&&p[k]===-240&&p[k+1]===3853;
      const forward=p[k]===x+39&&p[k+1]===2619&&p[k+12]===x-298&&p[k+13]===3876;
      const reverse=(clipped||p[k]===x-298&&p[k+1]===3876)&&p[k+12]===x+39&&p[k+13]===2619;
      if(forward||reverse){
        const points=(forward?shore:shore.slice().reverse()).flatMap(([u,z])=>[x+u,z]);
        // Carry the 8_-7 river padding past the bend so both shore grids
        // measure the same bank. Return to the clip inside the channel.
        if(clipped)points.unshift(-240,3680);
        p.splice(k,14,...points);
        break
      }
    }
  }
  // The cross-canal legs are the bridge rails, already on the slab.
  for(const p of t.rail??[]){
    if(t.i===7){
      if(p[0]===5120&&p[1]===3164)p.splice(0,4,4882,3223);
      if(p[0]===5120&&p[1]===3139)p.splice(0,6,4877,3200)
    }else{
      if(p[0]===0&&p[1]===3371&&p.at(-1)===3164)p.splice(-4,4,11,3161);
      if(p.at(-2)===0&&p.at(-1)===3139)p.splice(-4,4,5,3138)
    }
  }
  // Continue the west spur from the realigned canal path onto the slab.
  if(t.i===7)t.foot?.push([4848,3214,4881,3211]);
  // Fill the last few metres from the two Guillemard approaches to the slab.
  if(t.i===7&&t.r?.some(r=>r.id==='w395801753'&&r.p.length===14&&r.p[0]===4530&&r.p[1]===3715))
    t.foot?.push([4512,3672,4527,3700,4530,3715],[4784,3871,4820,3883,4835,3881]);
  if(t.i===8)for(const p of t.foot??[]){
    if(p[0]===0&&p[1]===3459&&p[7]===3134)p.splice(6,2,17,3180,19,3149,18,3120);
    if(p[0]===14&&p[1]===3150)p.splice(0,2,7,3150,19,3149)
  }
}

// Inferred from the surrounding banks, not a surveyed elevation.
export const cityLanding=5.75;
const westLanding=3.8;
// Midpoints of the returns on LTA railings 11760 and 30692.
const a:Pt=[487.95,321.15],b:Pt=[512.8,314.95],dx=b[0]-a[0],dz=b[1]-a[1],L=Math.hypot(dx,dz);

// The last two railing bays form the landing. Bringing the slope right
// up to the east path leaves a step or lets the bank show through.
const bays=Math.round(L),landing=(bays-2)/bays;
const deckHeight=(t:number)=>westLanding+(cityLanding-westLanding)*Math.min(1,t/landing);

// Lower the quay coping under the crossing on both copies of the shore.
export function cityDeck(x:number,z:number){
  x-=a[0];z-=a[1];
  const t=(x*dx+z*dz)/(L*L);
  if(t>=-.01&&t<=1.01&&Math.abs(x*dz-z*dx)<=1.4*L)return deckHeight(t)
}

// The west clip owns the full crossing. Terminate the rails at the
// east-bank fence so the pavement beyond stays open in both directions.
export function cityPlaza(d:RegionData,pen:Pen,w:World){
  const road=d.roads.find(r=>r.id==='w395801752');
  if(!road?.y)return;
  const at=(t:number,s=0,h=0):V=>[a[0]+dx*t-dz*s/L,deckHeight(t)+h,a[1]+dz*t+dx*s/L];
  const joint=at(landing);
  pen.use('concrete',0xaaa69c);
  pen.beam(at(0),joint,2.7,.55);
  pen.beam(joint,at(1),2.7,.55);
  w.addStrip([a,[joint[0],joint[2]],b],2.7,[westLanding,cityLanding,cityLanding],.55);
  for(const t of [1/3,2/3]){
    const [x,y,z]=at(t);
    pen.pole(x,-1,z,y+.5,.48,.48,12);
    w.addPost(x,z,.48,-1,y-.55)
  }
  for(const s of [-1.2,1.2]){
    for(const t of [0,1]){
      const [x,y,z]=at(t,s);
      pen.use('concrete',0xb4b1a8).pole(x,y-.04,z,1.19,.14,.14,12);
      w.addPost(x,z,.14,y-.1,y+1.15)
    }
    pen.use('metal',0x2d5a45);
    for(const h of [.14,1.08]){
      pen.bar(at(0,s,h),at(landing,s,h),.035);
      pen.bar(at(landing,s,h),at(1,s,h),.035)
    }
    for(let k=0;k<bays;k++){
      const t=k/bays,u=(k+1)/bays,[x,y,z]=at(t,s),[X,Y,Z]=at(u,s);
      if(k)pen.pole(x,y-.01,z,1.09,.026);
      pen.bar(at(t,s,.14),at(u,s,1.08),.016,.016,4);
      pen.bar(at(t,s,1.08),at(u,s,.14),.016,.016,4);
      w.addWall([x,z],[X,Z],y-.1,Y+1.1,false)
    }
  }
}
