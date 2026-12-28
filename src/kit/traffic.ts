import type * as T from 'three';
import type {Pt} from '../core/types';
import {uniforms} from '../core/env';
import {along,clamp,lineLength,mulberry,offsetLine} from '../core/geo';
import {LENGTH,type Fleet,type VehicleKind} from './vehicles';
/* Cars follow lanes. In a lane each car keeps its gap to the one ahead. Where roads cross, one road at a time holds the junction
   and the others wait before it, taking turns. A car enters only when there is room to leave again, so nothing locks up. Any
   car also stops for whatever is right in front of it, the player included. */
/** A road centre line, or one with its map facts. One-way roads carry cars in line order only. */
export type TrafficPath=Pt[]|{pts:Pt[];width?:number;oneway?:boolean;lanes?:number};
export interface TrafficOpt{/** Vehicles in all. */count?:number;/** Metres a second. */speed?:number;/** Lane centre to road centre, metres. */lane?:number;/** Treat bare lines as one-way. */oneway?:boolean;/** Follow bridge decks instead of the ground. */deck?:boolean;/** Share of buses and taxis, 0 to 1. */buses?:number;taxis?:number;y?:number;seed?:number}
interface Lane{x:Float32Array;y:Float32Array;z:Float32Array;h:Float32Array;n:number;len:number;loop:boolean;cars:Car[];path:number;cross:{a:number;b:number;j:Junction}[]}
interface Junction{x:number;z:number;holder:number;count:number;turn:number;ask:{path:number;since:number;seen:number}[]}
export interface Car{o:T.Object3D;lane:Lane;d:number;v:number;L:number;top:number;x:number;y:number;z:number;h:number;id:number;holds:Junction[]}
const STEP=1;
export class Traffic{
  cars:Car[]=[];private lanes:Lane[]=[];private t=0;private path=0;
  constructor(paths:TrafficPath[],o:TrafficOpt,fleet:Fleet,ground:(x:number,z:number)=>number){
    const r=mulberry(o.seed??11),speed=o.speed??9;
    for(const p of paths){const q=Array.isArray(p)?{pts:p}:p,line=q.pts;if(line.length<2||lineLength(line)<14)continue;const one=(q as any).oneway??o.oneway??false,w=(q as any).width??7,off=o.lane??clamp(w/4,1.5,5);this.path++;const a=line[0],b=line[line.length-1],loop=Math.hypot(a[0]-b[0],a[1]-b[1])<1;
      // Keep left: a lane sits to the left of its own direction of travel.
      if(one)for(let k=0,m=clamp(Math.round(w/3.4),1,3);k<m;k++)this.lane(offsetLine(line,(k-(m-1)/2)*w/m),loop,ground,o.y);else{this.lane(offsetLine(line,-off),loop,ground,o.y);this.lane(offsetLine(line.slice().reverse(),-off),loop,ground,o.y)}}
    this.crossings();const total=this.lanes.reduce((s,l)=>s+l.len,0),want=o.count??Math.round(total/45);let left=want;this.lanes.forEach((l,i)=>{let n=i===this.lanes.length-1?left:Math.round(want*l.len/total);const slots:number[]=[];for(let d=8.5;d<l.len-8;d+=17)if(!l.cross.some(q=>d>q.a-11&&d<q.b+11))slots.push(d);n=Math.max(0,Math.min(n,slots.length,left));left-=n;for(let k=0;k<n;k++){const u=r(),bus=u<(o.buses??.08),taxi=!bus&&u<(o.buses??.08)+(o.taxis??.2);const kind:VehicleKind=bus?(r()<.6?'busred':'busgreen'):taxi?'taxi':(['sedan','suv','van','sedan','suv'] as VehicleKind[])[r()*5|0];
        const c:Car={o:fleet.add(kind,taxi?(r()<.75?0x1c63b8:0xe8c61d):COL[r()*COL.length|0]),lane:l,d:slots[Math.floor((k+.5)/n*slots.length)],v:0,L:LENGTH[kind],top:speed*(.85+.3*r())*(bus?.8:1),x:0,y:0,z:0,h:0,id:this.cars.length,holds:[]};l.cars.push(c);this.cars.push(c);this.place(c)}})}
  private lane(line:Pt[],loop:boolean,ground:(x:number,z:number)=>number,y?:number){const len=lineLength(line),pts=along(line,STEP),n=pts.length;if(n<8)return;const l:Lane={x:new Float32Array(n),y:new Float32Array(n),z:new Float32Array(n),h:new Float32Array(n),n,len:n*STEP,loop,cars:[],path:this.path,cross:[]};void len;
    // Ease corners so cars steer instead of snapping round.
    for(let i=0;i<n;i++){let X=0,Z=0,W=0;for(let k=-4;k<=4;k++){const j=loop?(i+k+n)%n:i+k;if(j<0||j>=n)continue;const m=loop?1:Math.min(1,(Math.min(i,n-1-i)+1)/5),w=k===0?1:(1-Math.abs(k)/5)*m;X+=pts[j].x*w;Z+=pts[j].z*w;W+=w}l.x[i]=X/W;l.z[i]=Z/W;l.y[i]=y??ground(l.x[i],l.z[i])}
    for(let i=0;i<n;i++){const a=loop?(i-1+n)%n:Math.max(0,i-1),b=loop?(i+1)%n:Math.min(n-1,i+1);l.h[i]=Math.atan2(l.x[b]-l.x[a],-(l.z[b]-l.z[a]))}this.lanes.push(l)}
  private crossings(){const L=this.lanes,J:Junction[]=[];for(let a=0;a<L.length;a++)for(let b=a+1;b<L.length;b++){if(L[a].path===L[b].path)continue;for(let i=0;i<L[a].n;i+=2)for(let j=0;j<L[b].n;j+=2){const dx=L[a].x[i]-L[b].x[j],dz=L[a].z[i]-L[b].z[j];if(dx*dx+dz*dz>5.5||Math.abs(L[a].y[i]-L[b].y[j])>3)continue;const x=L[a].x[i],z=L[a].z[i];let k=J.find(q=>Math.hypot(q.x-x,q.z-z)<15);if(!k)J.push(k={x,z,holder:-1,count:0,turn:0,ask:[]});
      for(const[l,d]of[[L[a],i*STEP],[L[b],j*STEP]] as const){const c=l.cross.find(q=>q.j===k&&d>q.a-20&&d<q.b+20);if(c){c.a=Math.min(c.a,d);c.b=Math.max(c.b,d)}else l.cross.push({a:d,b:d,j:k})}}}}
  /** May this road have the junction now? */
  private grant(j:Junction,path:number){let me=j.ask.find(q=>q.path===path);if(!me)j.ask.push(me={path,since:this.t,seen:-9});if(this.t-me.seen>.5)me.since=this.t;me.seen=this.t;let first=me;for(const q of j.ask)if(this.t-q.seen<.5&&q.since<first.since)first=q;if(j.holder===-1?first!==me:j.holder!==path||first!==me&&this.t-j.turn>5)return false;if(j.holder===-1){j.holder=path;j.turn=this.t}j.count++;return true}
  private place(c:Car){const l=c.lane;c.d=((c.d%l.len)+l.len)%l.len;const f=c.d/STEP,i=Math.min(l.n-1,Math.floor(f)),j=l.loop?(i+1)%l.n:Math.min(l.n-1,i+1),t=f-i;c.x=l.x[i]+(l.x[j]-l.x[i])*t;c.y=l.y[i]+(l.y[j]-l.y[i])*t;c.z=l.z[i]+(l.z[j]-l.z[i])*t;let dh=l.h[j]-l.h[i];dh=Math.atan2(Math.sin(dh),Math.cos(dh));c.h=l.h[i]+dh*t;c.o.position.set(c.x,c.y,c.z);c.o.rotation.order='YXZ';c.o.rotation.y=-c.h;c.o.rotation.x=Math.atan2(l.y[j]-l.y[i],STEP)*(i===j?0:1)}
  /** Gap between two cars' outlines in metres, negative when they overlap. Separating axes on their rectangles. */
  clearance(a:Car,b:Car){const wide=(c:Car)=>c.L>6?1.28:.92,dx=b.x-a.x,dz=b.z-a.z;if(Math.abs(b.y-a.y)>3)return 99;let best=-1e9;for(const q of[a,b])for(const[x,z]of[[Math.sin(q.h),-Math.cos(q.h)],[Math.cos(q.h),Math.sin(q.h)]]){const ext=(c:Car)=>Math.abs(Math.sin(c.h)*x-Math.cos(c.h)*z)*c.L/2+Math.abs(Math.cos(c.h)*x+Math.sin(c.h)*z)*wide(c);best=Math.max(best,Math.abs(dx*x+dz*z)-ext(a)-ext(b))}return best}
  update(dt:number){this.t+=dt;const P=uniforms.uPlayer.value;for(const l of this.lanes)for(let k=0;k<l.cars.length;k++){const c=l.cars[k];let room=60;
      if(l.cars.length>1){const a=l.cars[(k+1)%l.cars.length];let g=a.d-c.d;if(g<=0)g+=l.len;room=Math.min(room,g-(a.L+c.L)/2-1.8)}
      const free=room;for(const q of l.cross){let g=q.a-c.d;if(l.loop&&g<-l.len/2)g+=l.len;const i=c.holds.indexOf(q.j);if(i>=0){if(g+q.b-q.a<-(c.L/2+2.5)){c.holds.splice(i,1);if(!--q.j.count)q.j.holder=-1}}else if(g>0&&g<c.L/2+16){const inside=g<c.L/2+2;if(!inside&&free>Math.min(58,g+q.b-q.a+c.L+4)&&this.grant(q.j,l.path))c.holds.push(q.j);else room=Math.min(room,g-c.L/2-3.6)}}
      const s=Math.sin(c.h),z=-Math.cos(c.h),look=(x:number,y:number,w:number,r:number,wide:number)=>{const dx=x-c.x,dz=w-c.z;if(Math.abs(y-c.y)>3)return;const f=dx*s+dz*z,a=Math.abs(dx*-z+dz*s);if(f>0&&f<24&&a<wide)room=Math.min(room,f-c.L/2-r)};look(P.x,P.y,P.z,2.2,1.75);
      for(const o of this.cars){if(o.lane===l||o===c)continue;const dx=o.x-c.x,dz=o.z-c.z;if(dx*dx+dz*dz>260)continue;const f=dx*s+dz*z,a=Math.abs(dx*-z+dz*s),cd=Math.cos(o.h-c.h);if(f>0&&a<1.25+(1-Math.abs(cd))*o.L*.4){const back=(o.x-c.x)*0+Math.sin(o.h)*-dx+-Math.cos(o.h)*-dz>0;if(!(back&&o.id>c.id))room=Math.min(room,f-c.L/2-(Math.abs(cd)*o.L/2+1)-1.2)}}
      const want=Math.min(c.top,Math.sqrt(Math.max(0,2*3.2*room)));c.v+=clamp(want-c.v,-9*dt,1.9*dt);if(room<.05)c.v=0;c.v=Math.max(0,c.v);const step=Math.min(c.v*dt,Math.max(0,room));c.d+=step;if(c.d>=l.len){c.d-=l.len;if(!l.loop){for(const j of c.holds)if(!--j.count)j.holder=-1;c.holds.length=0}l.cars.unshift(l.cars.pop()!);if(l.cars[0]!==c)l.cars.sort((a,b)=>a.d-b.d)}this.place(c)}}
}
const COL=[0xf0f1f1,0xf0f1f1,0x1b1d20,0x8f959a,0xb9bec2,0x53595f,0x9c1c22,0x1f3c66,0x2e3438,0xd8d4c8];
