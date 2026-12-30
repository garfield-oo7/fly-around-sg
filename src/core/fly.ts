import * as T from 'three';
import type {Input} from './input';import {clamp,dir} from './geo';
/** A free camera over the island. Drag to look, WASD to move, E or Space up, C or Q down, Shift faster. Speed grows with height. */
export class Fly{
  on=false;followGaze=false;pos=new T.Vector3();yaw=0;pitch=0;speed=0;private vel=new T.Vector3();
  constructor(private cam:T.PerspectiveCamera,private input:Input,private height:(x:number,z:number)=>number,private box:{x0:number;z0:number;x1:number;z1:number}){}
  stop(){this.vel.set(0,0,0);this.speed=0}
  start(p:T.Vector3,yaw:number,pitch=.12){this.on=true;this.pos.copy(p);this.yaw=yaw;this.pitch=pitch;this.stop()}
  /** Metres above the ground. */ get up(){return this.pos.y-Math.max(0,this.height(this.pos.x,this.pos.z))}
  update(dt:number){
    const input=this.input,{dx,dy,wheel}=input.drain(),k=input.keys;
    this.yaw+=dx*.0034;this.pitch=clamp(this.pitch+dy*.0028,-1.2,1.5);
    const a=input.axes(),vertical=(k.has('KeyE')||k.has('Space')?1:0)-(k.has('KeyQ')||k.has('KeyC')?1:0);
    const lift=input.enabled?clamp(vertical+input.touchLift,-1,1):0;
    const fast=input.touchFast||k.has('ShiftLeft')||k.has('ShiftRight'),v=clamp(9+this.up*.55,9,900)*(fast?3:1);
    const [fx,fz]=dir(this.yaw),[rx,rz]=dir(this.yaw+Math.PI/2),cp=Math.cos(this.pitch),sp=Math.sin(this.pitch);
    const level=input.touchPad&&!this.followGaze;
    const forward=level?a.f:cp*a.f,up=level?0:-sp*a.f;
    const want=new T.Vector3((fx*forward+rx*a.r)*v,(up+lift*.7)*v,(fz*forward+rz*a.r)*v);
    this.vel.lerp(want,1-Math.exp(-dt*4));this.pos.addScaledVector(this.vel,dt);
    if(wheel)this.pos.y+=wheel*.0012*(8+this.up);
    if(input.enabled)this.pos.y+=input.touchStep;
    input.touchStep=0;this.speed=this.vel.length();
    this.pos.x=clamp(this.pos.x,this.box.x0,this.box.x1);this.pos.z=clamp(this.pos.z,this.box.z0,this.box.z1);const g=Math.max(0,this.height(this.pos.x,this.pos.z))+1.7;this.pos.y=clamp(this.pos.y,g,9000);
    this.cam.position.copy(this.pos);this.cam.lookAt(this.pos.x+fx*cp,this.pos.y-sp,this.pos.z+fz*cp)}
}
