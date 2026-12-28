import * as T from 'three';
import type {World} from './world';
import type {Input} from './input';
import {clamp,lerp,dir} from './geo';
const TAU=Math.PI*2,turn=(a:number,b:number)=>((b-a+Math.PI)%TAU+TAU)%TAU-Math.PI;
/** The player's body and the camera that follows it. Headings: 0 = north, clockwise. */
export class Player{
  pos=new T.Vector3();heading=0;speed=0;vy=0;air=false;/** Set by the robot or a tap: walk towards this point. */ goal:[number,number]|null=null;
  yaw=0;pitch=.16;zoom=4.6;private dist=4.6;private eye=new T.Vector3();private look=new T.Vector3();private quiet=9;frozen=false;autoRun=false;talk:T.Vector3|null=null;private last=new T.Vector3();
  constructor(public world:World,public cam:T.PerspectiveCamera,private input:Input){}
  teleport(x:number,z:number,h=this.heading,pitch=.13,y=this.world.groundAt(x,z)??2){this.pos.set(x,y,z);this.heading=this.yaw=h;this.pitch=pitch;this.vy=0;this.air=false;this.goal=null;this.speed=0;this.place(1,true)}
  update(dt:number){const {dx,dy,wheel}=this.input.drain();if(dx||dy){this.yaw=(this.yaw+dx*.0042+TAU*4)%TAU;this.pitch=clamp(this.pitch+dy*.0034,this.first?-1.35:-.62,1.25);this.quiet=0}else this.quiet+=dt;
    if(this.input.dragging)this.quiet=0;if(wheel)this.zoom=clamp(this.zoom*Math.exp(wheel*.0011),1.6,14);
    let {f,r}=this.input.axes();if(this.frozen){f=r=0}if(f||r)this.goal=null;let want=0,h=this.heading;const run=this.input.touchFast||this.input.keys.has('ShiftLeft')||this.input.keys.has('ShiftRight')||this.autoRun;
    if(f||r){h=this.yaw+Math.atan2(r,f);want=(run?5.6:2.35)*Math.min(1,Math.hypot(f,r))}else if(this.goal&&!this.frozen){const x=this.goal[0]-this.pos.x,z=this.goal[1]-this.pos.z,d=Math.hypot(x,z);if(d<.35)this.goal=null;else{h=Math.atan2(x,-z);want=Math.min(run?5.6:2.35,d*4+.6)}}
    this.speed=lerp(this.speed,want,1-Math.exp(-dt*(want>this.speed?9:12)));if(this.speed<.03&&!want)this.speed=0;
    if(want)this.heading+=turn(this.heading,h)*(1-Math.exp(-dt*11));
    if(this.input.hit('Space')&&!this.air&&!this.frozen){this.vy=4.3;this.air=true}
    this.last.copy(this.pos);if(this.speed>0){const[ux,uz]=dir(this.heading),m=this.world.move(this.pos.x,this.pos.z,this.pos.y,ux*this.speed*dt,uz*this.speed*dt);this.pos.x=m.x;this.pos.z=m.z}else{const[x,z]=this.world.resolve(this.pos.x,this.pos.z,this.pos.y,.32);if(this.world.groundAt(x,z,this.pos.y)!==null){this.pos.x=x;this.pos.z=z}}
    const g=this.world.groundAt(this.pos.x,this.pos.z,this.pos.y)??this.pos.y;if(this.air||g<this.pos.y-.6){this.air=true;this.vy-=13*dt;this.pos.y+=this.vy*dt;if(this.pos.y<=g){this.pos.y=g;this.air=false;this.vy=0}}else this.pos.y=lerp(this.pos.y,g,1-Math.exp(-dt*18));
    // Swing gently behind while walking, never while the player is looking around.
    if(!this.first&&this.speed>.5&&this.quiet>1.4&&!this.talk){const t=turn(this.yaw,this.heading);if(Math.abs(t)<2.3)this.yaw+=t*(1-Math.exp(-dt*.9))}
    this.place(dt)}
  /** Eye height. With nobody else about, you see the island through your own eyes. */ first=true;private step=0;
  private place(dt:number,snap=false){if(this.first){this.step+=this.speed*dt;const[fx,fz]=dir(this.yaw),cp=Math.cos(this.pitch),sp=Math.sin(this.pitch),y=this.pos.y+1.64+Math.sin(this.step*4.4)*.012*Math.min(1,this.speed/2);this.cam.position.set(this.pos.x,y,this.pos.z);this.look.copy(this.cam.position);this.cam.lookAt(this.pos.x+fx*cp,y-sp,this.pos.z+fz*cp);return}
    const k=snap?1:1-Math.exp(-dt*13);const p=this.pos;let tx=p.x,ty=p.y+1.52,tz=p.z,want=this.zoom,yaw=this.yaw,pitch=this.pitch;
    if(this.talk){tx=(p.x+this.talk.x)/2;tz=(p.z+this.talk.z)/2;ty=(p.y+this.talk.y)/2+1.45;want=2.9;const a=Math.atan2(this.talk.x-p.x,-(this.talk.z-p.z));yaw=a-1.0;pitch=.06}
    this.look.lerp(new T.Vector3(tx,ty,tz),k);const[fx,fz]=dir(yaw),cp=Math.cos(pitch),sp=Math.sin(pitch),[rx,rz]=dir(yaw+Math.PI/2),sh=this.talk?0:.38*clamp(want/4,0,1);
    const ox=this.look.x+rx*sh,oz=this.look.z+rz*sh,oy=this.look.y,d=this.world.ray(ox,oy,oz,-fx*cp,sp,-fz*cp,want+.3)-.3;const D=clamp(d,.5,want);this.dist=snap||D<this.dist?lerp(this.dist,D,snap?1:1-Math.exp(-dt*22)):lerp(this.dist,D,1-Math.exp(-dt*3.5));
    this.eye.set(ox-fx*cp*this.dist,oy+sp*this.dist,oz-fz*cp*this.dist);const gy=this.world.groundAt(this.eye.x,this.eye.z,this.eye.y,0);if(gy!==null&&this.eye.y<gy+.25)this.eye.y=gy+.25;if(this.eye.y<.35)this.eye.y=.35;
    if(this.talk&&!snap)this.cam.position.lerp(this.eye,1-Math.exp(-dt*5));else this.cam.position.copy(this.eye);this.cam.lookAt(ox+fx*cp*6,oy-sp*6,oz+fz*cp*6)}
  get tooClose(){return this.cam.position.distanceTo(this.look)<1.05}
}
