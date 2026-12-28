import * as T from 'three';
import type {Ctx} from '../../core/types';
import {Wakes} from '../../island/working/marks';
/** River cruises: bumboats that go round the bay all day at walking pace, each with its wake. The loop keeps to open water. */
const LOOP=[[-95,-325],[40,-385],[132,-352],[222,-268],[288,-205],[284,-140],[232,-30],[150,90],[62,180],[-30,186],[-112,96],[-134,-70],[-112,-215]];
export function boats(c:Ctx){const path=new T.CatmullRomCurve3(LOOP.map(([x,z])=>new T.Vector3(x,0,z)),true),len=path.getLength(),w=new Wakes(),o=new T.Vector3(),d=new T.Vector3();
  // Speed in metres a second, and how far each keeps to one side of the line, so two that meet pass clear of each other.
  const list=[[2.5,.02,-9],[2.5,.31,-9],[2.4,.62,-9],[-2.6,.12,10],[-2.5,.55,10],[-2.5,.84,10]].map(([v,at,off])=>({v,at,off,b:c.kit.props.bumboat(0,0,0)}));
  for(const b of list)w.add(0,0,0,12.5,3.6,Math.abs(b.v),46);w.bake();c.root.add(w.mesh);w.mesh.userData.noMirror=true;const A=w.mesh.geometry.getAttribute('a') as T.InstancedBufferAttribute;
  const put=(t:number)=>{list.forEach((b,i)=>{const u=(((b.at+b.v*t/len)%1)+1)%1;path.getPointAt(u,o);path.getTangentAt(u,d);if(b.v<0)d.negate();const s=Math.sign(b.v)*b.off,h=Math.atan2(d.x,-d.z);b.b.position.x=o.x-d.z*s;b.b.position.z=o.z+d.x*s;b.b.rotation.y=-h;A.setXYZW(i,b.b.position.x,0,b.b.position.z,h)});A.needsUpdate=true};
  put(0);c.onUpdate((_dt,t)=>put(t))}
