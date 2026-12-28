import * as T from 'three';
import {uniforms} from '../core/env';import {glowUniforms,headShare} from '../core/glow';import {clamp,mulberry} from '../core/geo';
import {Build} from '../kit/vehicles';import {car,lampsOf,type CarKind,type Lamps} from '../kit/carshape';import {LIVERIES,bus} from '../kit/busshape';import {lorry,lorryLamps,type LorryKind} from '../kit/lorryshape';import {bicycle,motorbike} from '../kit/bikeshape';import {carPaint} from '../kit/carpaint';import {carDepth,fold,pick} from '../kit/carpick';import {laneExit,F,HEAD,SPLIT_SIGNAL,type Drive} from './lanes';import type {Glints} from './glints';
/* Traffic for the streamed island. Tiles bring lanes and take them away again. Lanes that share a map point join up, so a car crosses
   tile seams without noticing. Cars keep their gap, take turns at junctions (or wait for the lamp) and keep left. Everything per car
   lives in flat arrays, and everything on screen is a handful of instanced meshes. */
type Kind=0|1|2|3|4|5|6|7|8|9|10|11|12|13|14;/** saloon, crossover, people carrier, taxi, single and double decker, box lorry, tipper, MRT car, LRT car, hatchback, open lorry, van, and motorbike and bicycle, which are only ever parked */
const KINDS=15,LEN=[4.65,4.5,4.7,4.65,12,12,7.4,8.6,22.8,11.8,4.05,5.3,4.9,1.9,1.75],WIDE=[.9,.92,.9,.9,1.27,1.27,1.1,1.25,1.55,1.4,.88,.92,.86,.2,.12];
/** Car bodies by kind, two or three to each: see carpick.ts. Trains are kinds 8 and 9. */
const BODY=[['sedan','saloon','limo'],['suv','wagon'],['mpv','compact','grand'],['taxi','taximpv'],,,,,,,['hatch','tall'],,['van','vanlet','minibus']] as (CarKind[]|undefined)[],LOAD=[,,,,,,['box'],['tipper'],,,,['canopy','light','flat']] as (LorryKind[]|undefined)[],rails=(k:number)=>k===8||k===9,bike=(k:number)=>k>12;
/** Where each body carries its lamps, for the glare: see lampsOf. */
const LAMPS=Array.from({length:KINDS},(_,k)=>(BODY[k]?.map(lampsOf)??LOAD[k]?.map(lorryLamps)??[[6,.80,1.01,1.39,1.03]]) as Lamps[]),bodyLamps=(k:number,seed:number)=>{const l=LAMPS[k];return l.length>1?l[pick(seed,l.length)]:l[0]};
const PATCH=700,/** Half the distance between the axles. */ AXLE=[1.35,1.31,1.42,1.34,3.05,3.05,2.3,2.55,8,4,1.28,1.49,1.29,.63,.52];
const MAX=1150,QUOTA=165,NEAR=[64,56,32,32,10,10,14,8,14,8,48,14,28,24,20],FAR=1500,SHARP=60;
interface Link{to:Lane;via:Lane;turn:number;merge:boolean}
interface Node_{x:number;y:number;z:number;ins:Lane[];outs:Lane[];j:Junction|null}
interface Junction{x:number;z:number;axis:number;sig:boolean;n:number;occupied:number;split?:boolean;last:number;turn:number}
class Lane{/** The car that left last, and for a way between lanes, the lane it leaves. */ last=-1;from:Lane|null=null;tail=-1;count=0;links:Link[]|null=null;a!:Node_;b!:Node_;way=0;j:Junction|null=null;constructor(public p:Float32Array,public n:number,public len:number,public key:string,public h:Float32Array){}}
/** Whole turns added to a wheel's angle tell cars of one kind apart: see `seed` in carpaint.ts. From 64 on they are parked. */
const TAU=6.2831853;
const wrap=(a:number)=>Math.atan2(Math.sin(a),Math.cos(a));
/** By share on the road: whites, greys and silvers, blacks, then the odd blue, red and brown. People carriers and vans take the first three. */
const PAINT=[0xd6dbe1,0xd2d7dd,0x9aa0a6,0xd6dbe1,0xcfd4d8,0x7c8288,0xa9afb5,0x5a6066,0x8f959b,0x6b7176,0x1c1e21,0x212428,0x191b1d,0x292c30,0x2f3f54,0x1f2b3d,0x56191c,0x50463c].map(h=>new T.Color(h));
const TAXI=[0x34506f,0x384f69,0x335172,0xa88a3c,0xb4b9be,0x9ba1a7].map(h=>new T.Color(h)),TRUCK=[0xe6e6e2,0xd8d8d2,0xdcdcd6,0x48627c,0xae8a58,0x6c7a64,0x9da2a3].map(h=>new T.Color(h)),BUS=LIVERIES.map(h=>new T.Color(h)),ONE=new T.Color(1,1,1);
export class Traffic{
  /** For the overlap check. */ sizes={LEN,WIDE};
  group=new T.Group();private nodes=new Map<number,Node_[]>();private tiles=new Map<string,{lanes:Lane[];park:Float32Array}>();private all:Lane[]=[];private js:Junction[]=[];private r=mulberry(77);
  // One slot per car.
  private lane:(Lane|null)[]=Array(MAX).fill(null);private link:(Link|null)[]=Array(MAX).fill(null);private on=new Uint8Array(MAX);private ahead=new Int32Array(MAX).fill(-1);private kind=new Uint8Array(MAX);private col=new Float32Array(MAX*3);private d=new Float32Array(MAX);private v=new Float32Array(MAX);private top=new Float32Array(MAX);private spin=new Float32Array(MAX);private x=new Float64Array(MAX);private y=new Float32Array(MAX);private z=new Float64Array(MAX);private h=new Float32Array(MAX);private pitch=new Float32Array(MAX);/** Tilt to the right, and height with the wheels on the ground, for cars close by. */ private roll=new Float32Array(MAX);private gy=new Float32Array(MAX);private under:((x:number,z:number)=>number)|null=null;private pose=[0,0,0];private patches!:T.InstancedMesh;private fixedP=0;private was=new T.Vector3(1e9,0,0);/** Seconds left to clear the spot after the camera jumped or a tile brought its cars. */ private fresh=0;/** Seconds stood still inside a junction. */ private stuck=new Float32Array(MAX);/** Seconds stood still anywhere. */ private idle=new Float32Array(MAX);/** Foot on the brake: slowing down, or standing. */ private brake=new Uint8Array(MAX);/** Share of cars standing still, smoothed. */ private jam=0;
  /** Cars in use, and those in or just leaving a junction, gathered each frame. */ private act=new Int32Array(MAX);private hot=new Int32Array(MAX);cars=0;private free:number[]=[];private t=0;private near:T.InstancedMesh[]=[];private far:T.InstancedMesh[]=[];private fixedN=new Int32Array(KINDS);private fixedF=new Int32Array(KINDS);private nn=new Int32Array(KINDS);private nf=new Int32Array(KINDS);private px=1e9;private pz=1e9;private dirty=true;/** Where the camera looked last frame, level. */ private fx=0;private fz=0;private ox=0;private oz=0;private beams!:T.InstancedMesh;private pick=0;private todo:(()=>void)[]=[];/** Draws the dazzle of head and tail lamps after dark. */ glints?:Glints;
  constructor(){this.group.name='traffic';for(let i=MAX-1;i>=0;i--)this.free.push(i);const m=carPaint('instance');
    for(let k=0;k<KINDS;k++){const mk=(g:T.BufferGeometry,n:number,s:boolean)=>{const G=g.clone();const o=new T.InstancedMesh(G,m,n);o.geometry.setAttribute('iC',new T.InstancedBufferAttribute(new Float32Array(n*4),4));o.count=0;o.frustumCulled=false;o.castShadow=s;o.customDepthMaterial=carDepth();o.receiveShadow=true;o.instanceMatrix.setUsage(T.DynamicDrawUsage);o.visible=false;o.name='traffic-'+k;o.userData.noMirror=true;this.group.add(o);return o};const c=BODY[k],w=LOAD[k],make=(q:boolean)=>k===13?motorbike(q):k===14?bicycle(q):c?fold(c.map(b=>car(b,q))):w?fold(w.map(b=>lorry(b,q))):k<6?bus(k===5,q):train(k===8),f=make(false),n=mk(f,NEAR[k],true);this.near.push(n);this.far.push(mk(f,c?FAR:bike(k)?500:200,!bike(k)));if(rails(k))continue;
      // The fine shapes take most of a second. Made one body at a time while the streets load, the far shape standing in until then.
      const own:T.BufferGeometry[]=[],swap=(g:T.BufferGeometry)=>{const G=g.clone();G.setAttribute('iC',n.geometry.getAttribute('iC'));n.geometry.dispose();n.geometry=G};
      if(c||w){for(const b of c??w!)this.todo.push(()=>{own.push(c?car(b as CarKind,true):lorry(b as LorryKind,true))});this.todo.push(()=>swap(fold(own)))}else this.todo.push(()=>swap(make(true)))}
    const next=()=>{this.todo.shift()?.();if(this.todo.length)setTimeout(next)};setTimeout(next);
    const look=(_r:any,_s:any,c:T.Camera)=>{const e=c.matrixWorld.elements,l=Math.hypot(e[8],e[10]);if((c as any).isPerspectiveCamera&&l>.25){this.fx=-e[8]/l;this.fz=-e[10]/l}else this.fx=this.fz=0};for(const m of[...this.near,...this.far])m.onBeforeRender=look as any;const b=this.beams=new T.InstancedMesh(new T.PlaneGeometry(2,2).rotateX(-Math.PI/2),beamMaterial(),260);b.count=0;b.frustumCulled=false;b.renderOrder=2;b.userData.noMirror=true;this.group.add(b);
    const q=this.patches=new T.InstancedMesh(new T.PlaneGeometry(2,2).rotateX(-Math.PI/2),patchMaterial(),PATCH);q.geometry.setAttribute('iC',new T.InstancedBufferAttribute(new Float32Array(PATCH*4),4));q.count=0;q.frustumCulled=false;q.renderOrder=1;q.name='traffic-contact';q.userData.noMirror=true;this.group.add(q)}
  // ---- the road network ----
  private node(x:number,y:number,z:number){const i=Math.floor(x/4),j=Math.floor(z/4);for(let a=-1;a<=1;a++)for(let b=-1;b<=1;b++)for(const n of this.nodes.get((i+a)*200003+j+b)??[])if((n.x-x)**2+(n.z-z)**2<2.6&&Math.abs(n.y-y)<4)return n;const n:Node_={x,y,z,ins:[],outs:[],j:null},k=i*200003+j;(this.nodes.get(k)??this.nodes.set(k,[]).get(k)!).push(n);return n}
  /** A tile's roads, `d` as made by lanes.ts, its corner at ox, oz. */
  add(key:string,d:Drive,ox:number,oz:number){
    if(this.tiles.has(key))this.remove(key);
    const A=d.lanes,lanes:Lane[]=[],approaches=new Set<Lane>();
    for(let o=0;o<A.length;){const n=A[o],p=new Float32Array(n*3),q=o+HEAD;for(let i=0;i<n;i++){p[i*3]=A[q+i*3]+ox;p[i*3+1]=A[q+i*3+1];p[i*3+2]=A[q+i*3+2]+oz}
      const l=this.make(p,n,key),H=A.subarray(o,o+HEAD);Object.assign(l,{f:H.slice()});l.a=this.node(H[F.ax]+ox,p[1],H[F.az]+oz);l.b=this.node(H[F.bx]+ox,p[n*3-2],H[F.bz]+oz);l.a.outs.push(l);l.b.ins.push(l);l.way=l.h[n-1];
      for(const q of l.a.ins){
        q.links=null;
        if(q.count)approaches.add(q)
      }
      if(H[F.endDeg]>2&&!H[F.sort])l.j=l.b.j??=this.junction(l.b.x,l.b.z,l.way);if(l.j&&H[F.stop]){
        l.j.sig=true;
        if(H[F.stop]===SPLIT_SIGNAL){l.j.split=true;l.j.axis=l.way}
      }
      if(H[F.startDeg]>2&&!H[F.sort])l.a.j??=this.junction(l.a.x,l.a.z,l.h[0]);lanes.push(l);this.all.push(l);o=q+n*3}
    // A car can reach an unloaded neighbour with no onward link. Wait until
    // all its lanes are present so the choice includes every legal exit.
    for(const q of approaches)for(let i=q.tail,n=q.count;i>=0&&n>0&&this.lane[i]===q;i=this.ahead[i],n--)
      this.link[i]??=this.choose(i,q);
    const park=new Float32Array(d.parked.length);for(let i=0;i<park.length;i+=5){park[i]=d.parked[i]+ox;park[i+1]=d.parked[i+1];park[i+2]=d.parked[i+2]+oz;park[i+3]=d.parked[i+3];park[i+4]=d.parked[i+4]}
    this.tiles.set(key,{lanes,park});this.dirty=true;this.fresh=1.5;let want=0;for(const l of lanes){const f=(l as any).f as Float32Array;if(!f[F.sort])want+=l.len/f[F.gap]}const thin=Math.max(1,want/QUOTA);for(const l of lanes)(l as any).f[F.gap]*=thin;for(const l of lanes){const f=(l as any).f as Float32Array;if(f[F.sort]){if(this.rides&&l.len>150&&this.r()<.35)for(let c=0;c<(f[F.sort]===1?6:2);c++)this.spawn(l,l.len-2-c*(LEN[f[F.sort]===1?8:9]+.6),f[F.sort]===1?8:9);continue}const gap=f[F.gap]/this.share;for(let q=this.r()*gap;q<l.len-3;q+=gap*(.45+1.1*this.r()))this.spawn(l,q)}this.count()}
  // ---- the hour ----
  private share=1;private rides=true;private full=0;private hour=-9;
  /** Vehicles the loaded roads carry at the evening peak. */
  private count(){let n=0;for(const l of this.all){const f=(l as any).f as Float32Array;if(!f[F.sort])n+=l.len/f[F.gap]}this.full=n}
  /** How busy the roads are, 0 to 1 against the evening peak, and the hour. As it grows late cars go home out of sight and fewer come back. The last buses
      and trains run until about half past midnight, the first from half past five: the usual hours, not read off a timetable. Jump to another hour and the roads are filled anew. */
  about(share:number,hour:number){share=clamp(share,.03,1);const jump=this.hour>-1&&Math.abs(((hour-this.hour+36)%24)-12)>.4,was=this.share;this.rides=hour<.55||hour>5.5;this.hour=hour;this.share=share;
    if(jump){for(let i=0;i<MAX;i++){const k=this.kind[i];if(this.lane[i]&&(share<was&&!rails(k)&&this.r()>share/was||!this.rides&&(k===4||k===5||rails(k))))this.kill(i)}
      for(const l of this.all){const f=(l as any).f as Float32Array;if(f[F.sort]){if(this.rides&&!l.count&&l.len>150&&this.r()<.25)this.convoy(l,f[F.sort]===1?6:2,f[F.sort]===1?8:9);continue}if(share<=was)continue;const gap=f[F.gap]/(share-was);for(let q=this.r()*gap;q<l.len-3;q+=gap*(.45+1.1*this.r()))this.spawn(l,q)}this.fresh=1.5;this.dirty=true}}
  /** Now and then a car too many for the hour turns off, where nobody is looking. */
  private thin(cam:T.Vector3){const over=this.cars-this.full*this.share*1.06-3;for(let n=0;n<3;n++){const i=this.r()*MAX|0,k=this.kind[i];if(!this.lane[i])continue;const late=!this.rides&&(k===4||k===5||rails(k));if(over<=0&&!late)continue;const dx=this.x[i]-cam.x,dz=this.z[i]-cam.z,D=dx*dx+dz*dz;if(D>420*420||this.behind(dx,dz,D))this.kill(i)}}
  remove(key:string){const t=this.tiles.get(key);if(!t)return;const gone=new Set(t.lanes);for(let i=0;i<MAX;i++){const l=this.lane[i];if(!l)continue;const k=this.link[i];if(gone.has(l)||k&&(gone.has(k.to)||this.on[i]&&gone.has(k.to))){if(gone.has(l)||this.on[i])this.kill(i);else this.link[i]=null}}
    for(const l of t.lanes){l.a.outs.splice(l.a.outs.indexOf(l),1);l.b.ins.splice(l.b.ins.indexOf(l),1);for(const q of l.a.ins)q.links=null;for(const n of[l.a,l.b])if(!n.ins.length&&!n.outs.length){const k=Math.floor(n.x/4)*200003+Math.floor(n.z/4),q=this.nodes.get(k);if(q){const i=q.indexOf(n);if(i>=0){q.splice(i,1);if(n.j&&!--n.j.n)this.js.splice(this.js.indexOf(n.j),1)}if(!q.length)this.nodes.delete(k)}}}
    this.all=this.all.filter(l=>!gone.has(l));this.tiles.delete(key);this.count();this.dirty=true}
  private make(p:Float32Array,n:number,key:string){let len=0;for(let i=1;i<n;i++)len+=Math.hypot(p[i*3]-p[i*3-3],p[i*3+2]-p[i*3-1]);const h=new Float32Array(n);for(let i=0;i<n;i++){const a=Math.max(0,i-1),b=Math.min(n-1,i+1);h[i]=Math.atan2(p[b*3]-p[a*3],-(p[b*3+2]-p[a*3+2]))}return new Lane(p,n,Math.max(len,.5),key,h)}
  /** Map points close together, like the two halves of a dual carriageway, are one junction. */
  private junction(x:number,z:number,h:number){let j=this.js.find(q=>(q.x-x)**2+(q.z-z)**2<28*28);if(!j)this.js.push(j={x,z,axis:h,sig:false,n:0,occupied:0,last:0,turn:0});j.n++;return j}
  private axisOf(j:Junction,h:number){return Math.abs(Math.cos(h-j.axis))>.72?0:j.split&&Math.sin(h-j.axis)>0?2:1}
  /** Ways on from a lane's end, made the first time a car asks. */
  private ways(l:Lane){if(l.links)return l.links;const o:Link[]=[],f=(l as any).f as Float32Array,H=l.h[l.n-1],e=l.n*3-3;
    // Second time round, for a lane no rule fits: any road that leaves will do, in the matching lane.
    for(let any=0;any<2&&!o.length;any++)for(const q of l.b.outs){if((q as any).f[F.sort]!==f[F.sort])continue;const a=wrap(q.h[0]-H);if(Math.abs(a)>2.35)continue;const g=(q as any).f as Float32Array;
      // Stay in lane where the roads allow it, turn left from the left lane and right from the right one.
      const n=f[F.of],k=f[F.index],m=g[F.of],i=g[F.index];
      const allow=laneExit(l.key,f,g);
      if(allow!==null){if(!allow)continue}else if(any){if(i!==Math.min(m-1,Math.round(k*(m-1)/Math.max(1,n-1))))continue}else if(Math.abs(a)<.5){if(m>=n?Math.abs(i-k-(m-n)*(k>=n/2?1:0))>(n===1?9:.5)&&Math.abs(i-k)>.5:i!==Math.min(m-1,Math.round(k*(m-1)/Math.max(1,n-1))))continue}else if(a<0?k!==0||i!==0:k!==n-1||i!==m-1)continue;
      const X=l.p[e],Y=l.p[e+1],Z=l.p[e+2],D=Math.hypot(q.p[0]-X,q.p[2]-Z);if(D>58)continue;const N=Math.max(2,Math.ceil(D/2)+1),p=new Float32Array(N*3),s=D*(.55+.35*Math.abs(a)/1.57),x0=Math.sin(H)*s,z0=-Math.cos(H)*s,x1=Math.sin(q.h[0])*s,z1=-Math.cos(q.h[0])*s;for(let v=0;v<N;v++){const t=v/(N-1),t2=t*t,t3=t2*t,A=2*t3-3*t2+1,B=t3-2*t2+t,C=-2*t3+3*t2,E=t3-t2;p[v*3]=A*X+B*x0+C*q.p[0]+E*x1;p[v*3+1]=Y+(q.p[1]-Y)*t;p[v*3+2]=A*Z+B*z0+C*q.p[2]+E*z1}
      const via=this.make(p,N,l.key);if(D<.6)via.h.fill(H);(via as any).f=f;via.j=l.b.j;via.way=H;via.from=l;o.push({to:q,via,turn:a,merge:allow==='merge'})}
    return l.links=o}
  /** Roads a bus may take, best those that lead on to more of them. */
  private ride(l:Lane){const w=this.ways(l).filter(q=>(q.to as any).f[F.bus]),on=w.filter(q=>this.ways(q.to).some(e=>(e.to as any).f[F.bus]));return on.length?on:w}
  private choose(i:number,l:Lane){let w=this.ways(l);if(!w.length)return null;if(rails(this.kind[i]))return w[0];if(this.kind[i]===4||this.kind[i]===5){w=this.ride(l);if(!w.length)return null}else if(w.some(q=>(q.to as any).f[F.bus]>1)&&!(w=w.filter(q=>(q.to as any).f[F.bus]<2)).length)return null;let s=0;for(const q of w)s+=Math.abs(q.turn)<.5?6:q.turn<0?1.5:.7;let u=this.r()*s;for(const q of w){u-=Math.abs(q.turn)<.5?6:q.turn<0?1.5:.7;if(u<=0)return q}return w[0]}
  // ---- cars ----
  private spawn(l:Lane,d:number,train=0){if(!this.free.length||d<0)return;const f=(l as any).f as Float32Array,big=f[F.speed]>12.5;const i=this.free.pop()!,u=this.r();let k:number=train;if(!k){const bus=!f[F.bus]?0:f[F.bus]>1?1:big||f[F.speed]>11.5?.07:.045;if(this.share<.3&&this.r()<.6-this.share){/* After midnight: taxis looking for a fare, and lorries with the morning's goods. */const o=this.r();k=o<.46?3:o<.66?6:o<.76?11:o<.9?12:0}else k=u<bus&&this.rides?(this.r()<.5?4:5):u<bus+.13?3:u<bus+.13+(big?.13:.07)?(o=>o<.36?6:o<.55?7:11)(this.r()):u<bus+.13+(big?.13:.07)+.07?12:u<bus+.13+(big?.13:.07)+.16?2:u*7%1<.42?0:u*7%1<.77?1:10}
    // Random traffic needs room for a whole vehicle on this piece of road.
    // Shorter pieces still carry through traffic. Convoys set their own spacing.
    if(!train&&l.len<LEN[k]){this.free.push(i);return}
    // Find a gap before assigning the recycled slot to this lane.
    let back=-1,front=l.tail;
    for(let a=l.tail,n=0;a>=0;a=this.ahead[a],n++){
      if(n>=l.count||this.lane[a]!==l||Math.abs(this.d[a]-d)<(LEN[this.kind[a]]+LEN[k])/2+(train?.3:3)){
        this.free.push(i);return
      }
      if(a===front&&this.d[a]<d){back=a;front=this.ahead[a]}
    }
    this.kind[i]=k;this.lane[i]=l;this.on[i]=0;this.d[i]=d;this.top[i]=f[F.speed]*(train?1:(k>3?.8:.9)+.22*this.r());this.v[i]=this.top[i]*.8;this.spin[i]=0;this.stuck[i]=0;const c=k===3?TAXI[this.r()*TAXI.length|0]:LOAD[k]?TRUCK[this.r()*TRUCK.length|0]:k===2||k===12?PAINT[this.r()*3|0]:k===4||k===5?BUS[this.r()*BUS.length|0]:!BODY[k]?ONE:PAINT[this.r()*PAINT.length|0];this.col.set([c.r,c.g,c.b],i*3);
    this.ahead[i]=front;
    if(back<0)l.tail=i;else this.ahead[back]=i;
    l.count++;this.link[i]=this.choose(i,l);this.cars++;this.place(i)}
  // Cars leave the list both at junctions and when the hour or tile changes.
  // Leaving a link behind can put a reused slot ahead of itself.
  private leave(i:number,l:Lane){
    if(l.tail===i)l.tail=this.ahead[i];
    else for(let a=l.tail,n=0;a>=0&&n<l.count;a=this.ahead[a],n++){
      if(this.ahead[a]===i){this.ahead[a]=this.ahead[i];break}
    }
    this.ahead[i]=-1;l.count--
  }
  private kill(i:number){const l=this.lane[i];if(!l)return;this.leave(i,l);this.lane[i]=null;this.link[i]=null;this.idle[i]=0;this.free.push(i);this.cars--}
  private place(i:number){const l=this.lane[i]!,u=clamp(this.d[i]/l.len,0,1)*(l.n-1),a=Math.min(l.n-2,u|0),t=u-a,p=l.p,k=a*3;this.x[i]=p[k]+(p[k+3]-p[k])*t;this.y[i]=p[k+1]+(p[k+4]-p[k+1])*t;this.z[i]=p[k+2]+(p[k+5]-p[k+2])*t;this.h[i]=l.h[a]+wrap(l.h[a+1]-l.h[a])*t;this.pitch[i]=Math.atan2(p[k+4]-p[k+1],l.len/(l.n-1))}
  /** Height, pitch and roll of a vehicle whose wheels stand on the ground, into `pose`. `y` is what its lane says: on a deck, where the
      ground is far below, that counts instead. */
  private seat(k:number,x:number,y:number,z:number,h:number,pitch:number){const o=this.pose,G=this.under;o[0]=y;o[1]=pitch;o[2]=0;if(!G||rails(k))return;const s=Math.sin(h),c=-Math.cos(h),a=AXLE[k],w=WIDE[k]*.85,fl=G(x+s*a+c*w,z+c*a-s*w),fr=G(x+s*a-c*w,z+c*a+s*w),bl=G(x-s*a+c*w,z-c*a-s*w),br=G(x-s*a-c*w,z-c*a+s*w),Y=(fl+fr+bl+br)/4,d=Math.abs(Y-y),t=d<.35?1:d>1?0:(1-d)/.65;
    o[0]=y+(Y-y)*t;o[1]=pitch+(Math.atan2(fl+fr-bl-br,4*a)-pitch)*t;o[2]=clamp((fr+br-fl-bl)/(4*w)*t,-.03,.03)}
  /** Would vehicle `i`, moved `e` metres on, touch vehicle `j`? Boxes on the ground, `i` a little slimmer than it is. */
  private touch(i:number,j:number,e:number){const L=LEN[this.kind[i]]/2-.1,W=WIDE[this.kind[i]]-.12,Lo=LEN[this.kind[j]]/2,Wo=WIDE[this.kind[j]],s=Math.sin(this.h[i]),c=-Math.cos(this.h[i]),S=Math.sin(this.h[j]),C=-Math.cos(this.h[j]),x=this.x[j]-this.x[i]-s*e/2,z=this.z[j]-this.z[i]-c*e/2,cs=Math.abs(s*S+c*C),sn=Math.abs(s*C-c*S),l=L+e/2;
    return Math.abs(x*s+z*c)<l+cs*Lo+sn*Wo&&Math.abs(x*c-z*s)<W+sn*Lo+cs*Wo&&Math.abs(x*S+z*C)<Lo+cs*l+sn*W&&Math.abs(x*C-z*S)<Wo+sn*l+cs*W}
  private grid=new Map<number,number[]>();private held=new Uint8Array(MAX);
  // A lane drop has no junction signal. Give the closer vehicle the gap
  // before the two paths overlap, then follow it into the shared lane.
  private mergeRoom(i:number,l:Lane,k:Link,active:number){
    const d=l.len-this.d[i]+(this.on[i]?0:k.via.len),half=LEN[this.kind[i]]/2;
    let room=200;
    for(let n=0;n<active;n++){
      const j=this.act[n],other=this.link[j],lane=this.lane[j];
      if(!lane||!other||other===k||other.to!==k.to)continue;
      const q=lane.len-this.d[j]+(this.on[j]?0:other.via.len);
      if(q<d||q===d&&j<i){
        const gap=d-q-half-LEN[this.kind[j]]/2;
        room=Math.min(room,Math.max(gap,d-k.via.len-half));
      }
    }
    return room
  }
  /** Distance to whatever is ahead on this car's own way. */
  private room(i:number,l:Lane){const L=LEN[this.kind[i]],a=this.ahead[i];if(a>=0&&this.lane[a]===l&&this.d[a]>this.d[i])return this.d[a]-this.d[i]-(L+LEN[this.kind[a]])/2;let r=l.len-this.d[i],far=200;
    // The car that just left the same lane for another turning is still in front.
    const o=this.on[i]?l.from!:l,q=o.last,Q=q>=0&&q!==i?this.lane[q]:null;if(Q&&Q!==l&&(Q.from===o||this.link[q]&&!this.on[q]&&Q.a===o.b&&this.d[q]<LEN[this.kind[q]])){const g=(Q.from===o?this.d[q]:this.d[q]+9)-(this.on[i]?this.d[i]:-r)-(L+LEN[this.kind[q]])/2;if(g>-3)far=g}
    return Math.min(far,this.beyond(i,r,L))}
  private beyond(i:number,r:number,L:number){const k=this.link[i];if(!k)return 200;if(!this.on[i]){const b=k.via.tail;if(b>=0)return r+this.d[b]-(L+LEN[this.kind[b]])/2;r+=k.via.len}const c=k.to.tail;return c>=0?r+this.d[c]-(L+LEN[this.kind[c]])/2:200}
  private go(j:Junction,l:Lane,gap:number){const ax=this.axisOf(j,l.way);if(j.sig&&this.lamp(j,ax)!==2)return false;if(j.occupied&~(1<<ax))return false;if(!j.sig&&gap<1&&ax!==j.last&&this.t-j.turn<1.2)return false;return true}
  /** Is there space to leave the junction again? */
  private clear(i:number){const k=this.link[i];if(!k||k.to.j===k.via.j&&k.to.len<9)return true;const c=k.to.tail;if(c<0)return true;return this.d[c]-LEN[this.kind[c]]/2-k.via.count*7>LEN[this.kind[i]]+2.5||this.v[c]>4&&this.d[c]>LEN[this.kind[c]]}
  /** 0 red, 1 amber, 2 green. */
  private lamp(j:Junction,ax:number){
    const slot=j.split?14:19,cycle=slot*(j.split?3:2);
    const g=(this.t+(j.x*7+j.z*3)%31+31)%cycle-ax*slot;
    return g<0||g>=slot-2.5?0:g>slot-5.5?1:2
  }
  update(dt:number,cam:T.Vector3,under?:(x:number,z:number)=>number){this.t+=dt;if(under&&!this.under)this.dirty=true;this.under=under??this.under;const P=uniforms.uPlayer.value;if(this.was.distanceToSquared(cam)>225)this.fresh=1.5;this.was.copy(cam);if(this.fresh>0){this.fresh-=dt;this.sweep(cam)}const act=this.act,hot=this.hot;let na=0,nh=0,slow=0;for(const j of this.js)j.occupied=0;for(let i=0;i<MAX;i++){const l=this.lane[i];if(!l)continue;act[na++]=i;if(this.on[i]){if(l.j){hot[nh++]=i;l.j.occupied|=1<<this.axisOf(l.j,l.way)}}else if(l.a.j&&this.d[i]<LEN[this.kind[i]]+3)hot[nh++]=i}
    if(this.grid.size>4000)this.grid.clear();for(const q of this.grid.values())q.length=0;for(let u=0;u<na;u++){const i=act[u];if(rails(this.kind[i]))continue;const q=Math.floor(this.x[i]/14)*8192+Math.floor(this.z[i]/14);let c=this.grid.get(q);if(!c)this.grid.set(q,c=[]);c.push(i)}
    for(let u=0;u<na;u++){const i=act[u],l=this.lane[i];if(!l)continue;const k=this.kind[i],L=LEN[k],rail=rails(k);let room=rail?200:this.room(i,l)-2;
      const link=this.link[i];
      if(link?.merge)room=Math.min(room,this.mergeRoom(i,l,link,na)-2);
      if(!rail){const rest=l.len-this.d[i]-L/2;if(!this.on[i]&&l.j&&rest<30&&l.len>9){if(!this.go(l.j,l,rest)||!this.clear(i))room=Math.min(room,rest-.4)}
        const s=Math.sin(this.h[i]),c=-Math.cos(this.h[i]);
        // Six metres round whoever stands on the road, and round the camera when it is low, stay clear. In the same lane a car stops short
        // of that. In the next lane it drives by, but only when it can get right past, so that no queue comes to rest there.
        for(let e=0;e<2;e++){const o=e?cam:P,dx=o.x-this.x[i],dz=o.z-this.z[i],dy=o.y-this.y[i];if(dx*dx+dz*dz>1600||dy>(e?4.5:3)||dy<-1.5)continue;const f=dx*s+dz*c,q=Math.abs(dz*s-dx*c)-WIDE[k],near=f-L/2-7.4;if(f>0&&q<.9||near>-1&&q<6&&Math.min(room,!this.on[i]&&l.j&&(!this.go(l.j,l,rest)||!this.clear(i))?rest:200)<f+L/2+7)room=Math.min(room,near)}
        // Inside a junction, mind the others that are inside it too.
        if(this.on[i]&&l.j&&this.stuck[i]>=0)for(let e=0;e<nh;e++){const o=hot[e],m=this.lane[o];if(o===i||!m||m===l||(this.on[o]?m.j:m.a.j)!==l.j)continue;const ex=this.x[o]-this.x[i],ez=this.z[o]-this.z[i];if(ex*ex+ez*ez>320||Math.abs(this.y[o]-this.y[i])>3)continue;const f=ex*s+ez*c,q=Math.abs(ez*s-ex*c),dh=this.h[o]-this.h[i],C=Math.abs(Math.cos(dh)),S=Math.abs(Math.sin(dh)),Lo=LEN[this.kind[o]]/2,Wo=WIDE[this.kind[o]],same=Math.cos(dh)>.6;
          // Two ways into one lane: whoever is nearer goes first.
          if(this.on[o]&&same&&this.link[o]!.to===this.link[i]!.to){const a=l.len-this.d[i],b=m.len-this.d[o];if(b<a||b===a&&o<i){room=Math.min(room,a-b-L/2-Lo-1.5);continue}}
          if(f>0&&q<WIDE[k]+C*Wo+S*Lo+.25&&(same||!this.on[o]||o<i))room=Math.min(room,f-L/2-C*Lo-S*Wo-1)}}
      // Whatever the rules above say, no nose goes into another body. Beside or behind, the other one looks out. Where two ways cross, the lower number
      // goes first, unless the other already stands in its way: then both wait until one of them is out of sight and leaves.
      this.held[i]=0;if(!rail){const v=this.v[i],e=Math.min(5.5,.9+v*v/15),s=Math.sin(this.h[i]),c=-Math.cos(this.h[i]),gx=Math.floor(this.x[i]/14),gz=Math.floor(this.z[i]/14);for(let a=-1;a<2;a++)for(let b=-1;b<2;b++)for(const o of this.grid.get((gx+a)*8192+gz+b)??[]){const m=this.lane[o];if(o===i||!m||m===l||Math.abs(this.y[o]-this.y[i])>2.6)continue;const f=(this.x[o]-this.x[i])*s+(this.z[o]-this.z[i])*c;if(f<=0||!this.touch(i,o,e))continue;
        const same=Math.cos(this.h[o]-this.h[i])>.6,now=this.touch(i,o,0);if(now&&i>o)this.held[i]=2;if(same?now&&f<1&&i<o:i<o&&(now||!this.touch(i,o,.8)))continue;room=Math.min(room,now?0:Math.max(0,e-1.2)*(this.touch(i,o,e*.5)?.35:.8));if(!same&&!this.held[i])this.held[i]=1}}
      const bend=this.on[i]?Math.max(4.5,this.top[i]*(1-.6*Math.min(1,Math.abs(this.link[i]?.turn??0)/1.2))):this.top[i],want=rail?this.top[i]:Math.min(bend,Math.sqrt(Math.max(0,5.2*room)));this.brake[i]=want<this.v[i]-.25||this.v[i]<.3&&room<3?1:0;this.v[i]+=clamp(want-this.v[i],-9*dt,1.8*dt);if(room<.05&&!rail)this.v[i]=0;// After a wait of four seconds a car has right of way over the others inside for five, enough to be gone.
      this.stuck[i]=!this.on[i]?0:this.stuck[i]<0?Math.min(0,this.stuck[i]+dt):this.v[i]>=.2?0:this.stuck[i]>4+i%5*.4?-5:this.stuck[i]+dt;this.idle[i]=this.v[i]<.2&&!rail?this.idle[i]+dt:0;
      // Out of sight, cars leave again when too many stand still, or streets fill up until rings of cars all wait for each other.
      if(this.idle[i]>0)slow++;if(this.idle[i]>(this.jam>.45?9:this.held[i]?6:40)){const ax=this.x[i]-cam.x,az=this.z[i]-cam.z,D=ax*ax+az*az;if(D>(this.held[i]?90*90:200*200)||this.behind(ax,az,D)){this.kill(i);continue}}
      // Already inside one another, as when two lanes run together: one of them goes, unless it would be seen to.
      if(this.held[i]===2){const ax=this.x[i]-cam.x,az=this.z[i]-cam.z,D=ax*ax+az*az+(this.y[i]-cam.y)**2;if(D>60*60||this.behind(ax,az,D)){this.kill(i);continue}}
      const st=Math.max(0,this.v[i]*dt);this.d[i]+=st;this.spin[i]=(this.spin[i]+st*(k===4||k===5?2:3))%6.2831;
      if(this.d[i]>=l.len)this.next(i,l);if(this.lane[i])this.place(i)}
    if(na)this.jam+=(slow/na-this.jam)*Math.min(1,dt*.5);this.refill(cam);this.thin(cam);this.draw(cam);this.lamps(cam)}
  /** Takes away cars that would stand on top of a camera that has just arrived. */
  private sweep(cam:T.Vector3){for(let i=0;i<MAX;i++){if(!this.lane[i])continue;const dx=cam.x-this.x[i],dz=cam.z-this.z[i],dy=cam.y-this.y[i];if(dx*dx+dz*dz>330||dy>4.5||dy<-1.5)continue;const s=Math.sin(this.h[i]),c=-Math.cos(this.h[i]),k=this.kind[i],a=Math.max(0,Math.abs(dx*s+dz*c)-LEN[k]/2),b=Math.max(0,Math.abs(dz*s-dx*c)-WIDE[k]);if(a*a+b*b<36||a<11&&b<1.2)this.kill(i)}}
  private next(i:number,l:Lane){const k=this.link[i];if(!k){this.kill(i);return}const n=this.on[i]?k.to:k.via,over=this.d[i]-l.len;if(!this.on[i])l.last=i;this.leave(i,l);if(!this.on[i]&&l.j){const ax=this.axisOf(l.j,l.way);if(l.j.last!==ax){l.j.last=ax;l.j.turn=this.t}l.j.occupied|=1<<ax}
    this.lane[i]=n;this.d[i]=over;this.ahead[i]=n.tail;n.tail=i;n.count++;if(this.on[i]){this.on[i]=0;this.link[i]=this.choose(i,n);const f=(n as any).f as Float32Array;if(!rails(this.kind[i]))this.top[i]=f[F.speed]*(.88+.2*this.r())}else this.on[i]=1}
  /** Cars that drove off the edge come back somewhere out of sight. */
  private refill(cam:T.Vector3){if(!this.all.length)return;for(let n=0;n<3;n++){const l=this.all[this.pick++%this.all.length],f=(l as any).f as Float32Array;const far=(l.p[0]-cam.x)**2+(l.p[2]-cam.z)**2>220*220;if(!far)continue;if(f[F.sort]){if(this.rides&&!l.a.ins.length&&l.count===0&&this.r()<.004)this.convoy(l,f[F.sort]===1?6:2,f[F.sort]===1?8:9);continue}if(this.jam<.36&&(this.share>.97||this.cars<this.full*this.share)&&l.count<Math.max(1,l.len/f[F.gap]*.7*this.share)&&(l.a.ins.length===0||this.r()<.2))this.spawn(l,l.a.ins.length?this.r()*l.len:1)}
    for(const q of this.due){if(q.n&&this.lane[q.last]!==q.l||q.n&&this.d[q.last]>LEN[q.k]+.6){const b=this.d[q.last]-LEN[q.k]-.6,on=this.lane[q.last]===q.l;if(on){this.spawn(q.l,Math.max(0,b),q.k);const i=q.l.tail;if(i>=0&&i!==q.last)q.last=i}q.n--}}if(this.due.length&&!this.due[0].n)this.due.shift()}
  private due:{l:Lane;n:number;k:number;last:number}[]=[];
  private convoy(l:Lane,n:number,k:number){this.spawn(l,0,k);if(l.tail>=0)this.due.push({l,n:n-1,k,last:l.tail})}
  // ---- the picture ----
  private put(m:T.InstancedMesh,n:number,x:number,y:number,z:number,h:number,pitch:number,roll:number,r:number,g:number,b:number,spin:number){if(n>=m.instanceMatrix.count)return false;const e=m.instanceMatrix.array as Float32Array,o=n*16,s=Math.sin(h),c=Math.cos(h),q=Math.sin(pitch),w=Math.cos(pitch);
    e[o]=c;e[o+1]=roll;e[o+2]=s;e[o+3]=0;e[o+4]=-s*q-c*roll;e[o+5]=w;e[o+6]=c*q-s*roll;e[o+7]=0;e[o+8]=-s*w;e[o+9]=-q;e[o+10]=c*w;e[o+11]=0;e[o+12]=x;e[o+13]=y;e[o+14]=z;e[o+15]=1;const C=m.geometry.attributes.iC.array as Float32Array;o;const i=n*4;C[i]=r;C[i+1]=g;C[i+2]=b;C[i+3]=spin;return true}
  /** Well behind the view, and too far for its shadow to show. */
  private behind(dx:number,dz:number,D:number){return D>40*40&&(this.fx!==0||this.fz!==0)&&dx*this.fx+dz*this.fz<-.3*Math.sqrt(D)}
  /** Soft dark patch where a vehicle shuts out the light. */
  private patch(n:number,k:number,x:number,y:number,z:number,h:number,pitch:number,roll:number){const m=this.patches;if(!this.put(m,n,x,y+.012,z,h,pitch,roll,WIDE[k],LEN[k]/2,AXLE[k],0))return false;const e=m.instanceMatrix.array as Float32Array,o=n*16,a=WIDE[k]+.42,b=LEN[k]/2+.42;for(let i=0;i<3;i++){e[o+i]*=a;e[o+8+i]*=b}return true}
  /** Parked cars fill the front of each mesh and are only looked at again when you have moved. */
  private parked(cam:T.Vector3){this.fixedN.fill(0);this.fixedF.fill(0);this.fixedP=0;const o=this.pose;for(const ring of[1,0])for(const t of this.tiles.values()){const p=t.park;for(let i=0;i<p.length;i+=5){const D=(p[i]-cam.x)**2+(p[i+2]-cam.z)**2;if(ring?D>45*45:D<=45*45)continue;if(D>330*330&&!(p[i+4]>=3&&D<700*700)||p[i+4]>=1&&p[i+4]<3&&D>120*120||this.behind(p[i]-cam.x,p[i+2]-cam.z,D))continue;const s=p[i+4]%1,seed=TAU*(64+(s*7919|0)%61),k=p[i+4]>=3?p[i+4]>=4?5:4:p[i+4]>=2?14:p[i+4]>=1?13:s<.33?0:s<.62?1:s<.80?10:s<.89?2:s<.96?12:3,c=k===4||k===5?BUS[(s*997|0)%BUS.length]:k===3?TAXI[(s*997|0)%6]:k===2||k===12?PAINT[(s*997|0)%3]:PAINT[(s*4999|0)%PAINT.length],bus=k===4||k===5;/* Drivers leave a bay empty here and there, and stop a little askew. */if(bus&&s*613%1<.2)continue;const lx=bus?(s*389%1-.5)*.4:0,lz=bus?(s*271%1-.5)*1.5:0,A=p[i+3]+(bus?(s*157%1-.5)*.09:0),X=p[i]+Math.cos(A)*lx+Math.sin(A)*lz,Z=p[i+2]+Math.sin(A)*lx-Math.cos(A)*lz;if(D<150*150)this.seat(k,X,p[i+1],Z,A,0);else{o[0]=p[i+1];o[1]=o[2]=0}if(ring&&this.fixedN[k]<NEAR[k]*(bike(k)?1:.75)&&this.put(this.near[k],this.fixedN[k],X,o[0],Z,A,o[1],o[2],c.r,c.g,c.b,seed))this.fixedN[k]++;else if(this.put(this.far[k],this.fixedF[k],X,o[0],Z,A,o[1],o[2],c.r,c.g,c.b,seed))this.fixedF[k]++;if(D<150*150&&this.fixedP<PATCH*.6&&this.patch(this.fixedP,k,X,o[0],Z,A,o[1],o[2]))this.fixedP++}}}
  private draw(cam:T.Vector3){if(this.dirty||(cam.x-this.px)**2+(cam.z-this.pz)**2>9||this.fx*this.ox+this.fz*this.oz<.94&&(this.fx!==this.ox||this.fz!==this.oz)){this.ox=this.fx;this.oz=this.fz;this.dirty=false;this.px=cam.x;this.pz=cam.z;this.parked(cam)}this.nn.set(this.fixedN);this.nf.set(this.fixedF);let b=0,pn=this.fixedP;const o3=this.pose;const heads=glowUniforms.uHeads.value=headShare(uniforms.uSun.value.y),night=heads>0,/** Once the sun is down the sky lights the road from all sides and no car throws a shadow with an edge, only the soft one under it. */ sun=uniforms.uNight.value<.41,B=this.beams.instanceMatrix.array as Float32Array,G=night?this.glints:undefined;this.glints?.begin();
    for(let i=0;i<MAX;i++){if(!this.lane[i])continue;const k=this.kind[i],x=this.x[i],z=this.z[i],D=(x-cam.x)**2+(z-cam.z)**2+(this.y[i]-cam.y)**2,j=i*3,C=this.col;if(this.behind(x-cam.x,z-cam.z,D))continue;let y=this.y[i],pt=this.pitch[i],rl=0;if(D<200*200){this.seat(k,x,y,z,this.h[i],pt);y=o3[0];pt=o3[1];rl=o3[2];if(D<150*150&&!rails(k)&&this.patch(pn,k,x,y,z,this.h[i],pt,rl))pn++}if(D<SHARP*SHARP&&this.put(this.near[k],this.nn[k],x,y,z,this.h[i],pt,rl,C[j],C[j+1],C[j+2],this.spin[i]+TAU*(i%61)))this.nn[k]++;else if(this.put(this.far[k],this.nf[k],x,y,z,this.h[i],pt,rl,C[j],C[j+1],C[j+2],this.spin[i]+TAU*(i%61)))this.nf[k]++;
      const lit=night&&!rails(k)&&(i%61*.618034)%1<=heads;if(G&&lit&&D<1500*1500){const s=Math.sin(this.h[i]),c=-Math.cos(this.h[i]),[L,hy,hx,ty,tx]=bodyLamps(k,i%61),sp=Math.sin(pt),one=D>260*260;/* Dipped lamps of older cars are dimmer. */const q=.7+(i*37%11)/22;
        // Far off the two lamps of a car run into one.
        for(const e of one?[0]:[-1,1]){/* The lamp's face lies a little behind the very nose, on the curve of the corner. */const X=x-c*hx*e,Z=z+s*hx*e,U=x-c*tx*e,V=z+s*tx*e,F=L-.14,B=L-.08;G.lamp(X+s*F,y+hy+sp*L,Z+c*F,s,c,one?q*1.3:q,0);G.lamp(U-s*B,y+ty-sp*L,V-c*B,s,c,(one?1.3:1)*(this.brake[i]?2.6:1),1);if(D<200*200){const f=((cam.x-x)*s+(cam.z-z)*c)/Math.sqrt(D);if(f>.5)G.streak(X+s*L,y,Z+c*L,hy,cam,.8*q*(f-.5)*2,false);else if(f<-.5)G.streak(U-s*L,y,V-c*L,ty,cam,(this.brake[i]?.55:.24)*(-f-.5)*2,true)}}}
      if(lit&&D<300*300&&b<260){const s=Math.sin(this.h[i]),c=-Math.cos(this.h[i]),a=LEN[k]/2+16.5,o=b++*16;B.fill(0,o,o+16);B[o]=-c*4.4;B[o+2]=s*4.4;B[o+5]=1;B[o+8]=-s*17;B[o+9]=-Math.sin(pt)*17;B[o+10]=-c*17;B[o+12]=x+s*a;B[o+13]=y+.05+Math.sin(pt)*a;B[o+14]=z+c*a;B[o+15]=1}}
    for(let k=0;k<KINDS;k++)for(let q=0;q<2;q++){const m=q?this.far[k]:this.near[k],n=q?this.nf[k]:this.nn[k];m.castShadow=sun&&!(q&&bike(k));m.count=n;m.visible=n>0;if(!n)continue;const a=m.instanceMatrix,c=m.geometry.attributes.iC as T.InstancedBufferAttribute;a.clearUpdateRanges();a.addUpdateRange(0,n*16);a.needsUpdate=true;c.clearUpdateRanges();c.addUpdateRange(0,n*4);c.needsUpdate=true}
    {const m=this.patches,a=m.instanceMatrix,c=m.geometry.attributes.iC as T.InstancedBufferAttribute;m.count=pn;m.visible=pn>0;if(pn){a.clearUpdateRanges();a.addUpdateRange(0,pn*16);a.needsUpdate=true;c.clearUpdateRanges();c.addUpdateRange(0,pn*4);c.needsUpdate=true}}
    if(G)for(let i=0,l=this.glow;i<l.length;i+=6)G.lamp(l[i],l[i+1],l[i+2],l[i+3],l[i+4],1,l[i+5] as 2);
    this.glints?.end();this.beams.count=b;this.beams.visible=b>0;if(b)this.beams.instanceMatrix.needsUpdate=true}
  // ---- signal lamps ----
  private heads=new Map<string,{p:Float32Array;j:(Junction|null)[];ax:Uint8Array}>();private lens?:T.InstancedMesh;private beat=0;/** Lit lenses in reach: x, y, z, the way they face, and 2 red, 3 amber, 4 green. */private glow:number[]=[];
  /** Signal heads of a tile: six numbers each, see StreetOut. */
  signals(key:string,s:number[]|null,ox=0,oz=0){if(!s?.length){this.heads.delete(key);return}const p=Float32Array.from(s);for(let i=0;i<p.length;i+=6){p[i]+=ox;p[i+2]+=oz}this.heads.set(key,{p,j:Array(p.length/6).fill(null),ax:new Uint8Array(p.length/6)});this.beat=0}
  private lamps(cam:T.Vector3){if(!this.lens){const m=new T.InstancedMesh(new T.CircleGeometry(.1,14),new T.MeshBasicMaterial({fog:false,toneMapped:false}),400);m.name='signal-lamps';m.frustumCulled=false;m.count=0;m.instanceColor=new T.InstancedBufferAttribute(new Float32Array(1200),3);m.userData.noMirror=true;this.lens=m;this.group.add(m)}
    if((this.beat-=1)>0)return;this.beat=12;this.glow.length=0;const m=this.lens,E=m.instanceMatrix.array as Float32Array,C=m.instanceColor!.array as Float32Array;let n=0;for(const h of this.heads.values())for(let i=0;i<h.j.length&&n<400;i++){const o=i*6,p=h.p;if((p[o]-cam.x)**2+(p[o+2]-cam.z)**2>380*380)continue;let j=h.j[i];if(!j){let best=45*45;for(const q of this.js){const D=(q.x-p[o])**2+(q.z-p[o+2])**2;if(D<best){best=D;j=q}}j??={x:Math.round(p[o]/70)*70,z:Math.round(p[o+2]/70)*70,axis:0,sig:true,n:0,occupied:0,last:0,turn:0};h.j[i]=j}
      const s=this.lamp(j,this.axisOf(j,p[o+4])),a=p[o+3],sn=Math.sin(a),cs=Math.cos(a),e=n*16;E.fill(0,e,e+16);E[e]=-cs;E[e+2]=-sn;E[e+5]=1;E[e+8]=sn;E[e+10]=-cs;const k=[.31,0,-.31][s],f=p[o+5];E[e+12]=p[o]+sn*.012-(f?cs*k:0);E[e+13]=p[o+1]+(f?0:k);E[e+14]=p[o+2]-cs*.012-(f?sn*k:0);E[e+15]=1;const c=LAMP[s];C[n*3]=c[0];C[n*3+1]=c[1];C[n*3+2]=c[2];n++;this.glow.push(E[e+12],E[e+13],E[e+14],sn,-cs,s+2)}
    m.count=n;m.visible=n>0;m.instanceMatrix.needsUpdate=true;m.instanceColor!.needsUpdate=true}
  /** Read by checks: closest two cars come, in metres of clearance, and how many stand still. */
  report(){let worst=99,still=0;const w=[0,0];for(let i=0;i<MAX;i++){if(!this.lane[i]||rails(this.kind[i]))continue;if(this.v[i]<.1)still++;for(let o=i+1;o<MAX;o++){if(!this.lane[o]||rails(this.kind[o])||Math.abs(this.y[i]-this.y[o])>3)continue;const dx=this.x[o]-this.x[i],dz=this.z[o]-this.z[i];if(dx*dx+dz*dz>200)continue;let c=-99;for(const q of[i,o])for(const[a,b]of[[Math.sin(this.h[q]),-Math.cos(this.h[q])],[Math.cos(this.h[q]),Math.sin(this.h[q])]]){let e=0;for(const r of[i,o])e+=Math.abs(Math.sin(this.h[r])*a-Math.cos(this.h[r])*b)*LEN[this.kind[r]]/2+Math.abs(Math.cos(this.h[r])*a+Math.sin(this.h[r])*b)*WIDE[this.kind[r]];c=Math.max(c,Math.abs(dx*a+dz*b)-e)}if(c<worst){worst=c;w[0]=i;w[1]=o}if(c<-.2)this.bad++}}const bad=this.bad;this.bad=0;return{cars:this.cars,still,worst:+worst.toFixed(2),overlaps:bad,at:[this.x[w[0]]|0,this.z[w[0]]|0],lanes:this.all.length,junctions:this.js.length}}
  private bad=0}
/** The city's buses wear one bright green. */
const LAMP=[[4.2,.16,.08],[4.2,1.7,.12],[.18,3.6,1.7]];
/** Darkness under a vehicle: deep below the floor and at the tyres, gone a hand's breadth outside. iC: half width, half length, axle. */
function patchMaterial(){const m=new T.MeshBasicMaterial({color:0,transparent:true,depthWrite:false,fog:false,polygonOffset:true,polygonOffsetFactor:-3,polygonOffsetUnits:-6});m.name='traffic-contact';m.onBeforeCompile=s=>{s.vertexShader=s.vertexShader.replace('#include <common>','#include <common>\nattribute vec4 iC;varying vec2 vP;varying vec3 vS;').replace('#include <begin_vertex>','#include <begin_vertex>\nvS=iC.rgb;vP=position.xz*(iC.rg+.42);');
    s.fragmentShader=s.fragmentShader.replace('#include <common>','#include <common>\nvarying vec2 vP;varying vec3 vS;').replace('#include <color_fragment>','{vec2 q=abs(vP),e=q-(vS.xy-.28);float d=length(max(e,0.))+min(max(e.x,e.y),0.);float body=1.-smoothstep(.06,.46,d);vec2 w=(q-vec2(vS.x-.13,vS.z))/vec2(.24,.40);float ty=1.-smoothstep(.45,1.25,length(w));diffuseColor.a=max(body*.95,ty*.985)*(1.-smoothstep(.36,.52,d));}')};m.customProgramCacheKey=()=>'sg-contact';return m}
function beamMaterial(){const m=new T.MeshBasicMaterial({transparent:true,depthWrite:false,blending:T.CustomBlending,blendSrc:T.DstColorFactor,blendDst:T.OneFactor,fog:false,polygonOffset:true,polygonOffsetFactor:-4,polygonOffsetUnits:-8});m.name='traffic-beams';m.onBeforeCompile=s=>{s.uniforms.uNight=uniforms.uNight;s.vertexShader=s.vertexShader.replace('#include <common>','#include <common>\nvarying vec2 vP;varying float vF,vUp;').replace('#include <begin_vertex>','#include <begin_vertex>\nvP=position.xz;vF=1.-smoothstep(200.,295.,distance(instanceMatrix[3].xyz,cameraPosition));vUp=normalize(cameraPosition-instanceMatrix[3].xyz).y;').replace('#include <project_vertex>',`#include <project_vertex>\n{/* The sheet is flat and the road is not. Its depth is taken from half a metre higher up the line of sight, so no dip or crest cuts it off. */vec3 e=normalize(mvPosition.xyz),up=(viewMatrix*vec4(0.,1.,0.,0.)).xyz;float l=length(mvPosition.xyz);vec4 q=projectionMatrix*vec4(mvPosition.xyz-e*min(l*.4,.5/max(.03,abs(dot(e,up)))),1.);gl_Position.z=q.z/q.w*gl_Position.w;}`);s.fragmentShader=s.fragmentShader.replace('#include <common>','#include <common>\nvarying vec2 vP;varying float vF,vUp;uniform float uNight;').replace('#include <color_fragment>','{/* Dipped beams: they meet the road a few metres ahead, are strongest at 12 to 20 m, widen as they go and die away by 33 m. Soft everywhere, some three times the lamp-lit road for an eye near the road. From above they hardly show between street lamps: the light goes on ahead, away from the eye. */vec2 q=abs(vP);if(max(q.x,q.y)>=1.)discard;float t=.5-.5*vP.y,w=mix(.34,.80,t),u=q.x/w,e=1.-q.x*q.x;float f=smoothstep(.02,.40,t)*(1.-smoothstep(.50,1.,t))*(exp(-u*u*2.2)*.75+exp(-pow((q.x-.20)/(.55*w),2.)*2.)*.35)*e*e*vF;/* While the sky still lights the road they hardly show on it. */diffuseColor.rgb=vec3(1.,.96,.89)*f*mix(2.8,.55,smoothstep(.04,.30,vUp))*uNight*uNight;}')};m.customProgramCacheKey=()=>'sg-beams';return m}
// ---- trains: white with a red and black belt, or the light rail's lone grey car ----
type Sec={z:number;p:[number,number][]};const GLS={r:.07,m:.5},BLK={r:.8},LIT=(g:number)=>({r:.3,g});
function train(M:boolean){const b=new Build();const k=M?8:9,L=LEN[k]/2,W=WIDE[k],H=M?3.7:3.4,s=(z:number,q=1):Sec=>({z,p:[[0,.95],[W*.9*q,.95],[W*q,1.3],[W*q,H-.5],[W*.8*q,H],[0,H+.08]]});b.loft([s(-L,.96),s(-L+.25),s(L-.25),s(L,.96)],M?0xe6e8e8:0xd4d8da,{r:.3,m:.35});for(const q of[-1,1]){b.box(.03,.85,L*2-1.2,q*W,2.35,0,0x14181b,{...GLS,g:4});b.box(.034,.22,L*2-.5,q*W,1.62,0,M?0xb5232b:0x7a2f6a,{r:.4});for(let z=-L+2.6;z<L-1;z+=M?4.6:4.8)b.box(.04,1.95,1.4,q*W,2.02,z,M?0xc9cdcf:0xb9bec1,{r:.3,m:.4})}b.box(W*1.7,.55,L*1.7,0,.72,0,0x2a2d2f,BLK);/* Roof dulled by sun and brake dust, two air-conditioning units with fan grilles, and the gear between the bogies. */b.box(W*1.62,.05,L*2-.45,0,H+.06,0,M?0x9ea3a5:0x969b9d,{r:.8});for(const z of[-L*.52,L*.52]){b.box(1.75,.34,M?3.4:2.3,0,H+.26,z,0xb0b4b6,{r:.55,m:.25});for(const u of[-.42,.42])b.add(new T.CylinderGeometry(.3,.3,.03,12),0x26292b,{r:.7},new T.Matrix4().makeTranslation(u,H+.44,z))}
    for(const z of[-L+3.2,L-3.2]){b.box(W*1.62,.55,2.7,0,.55,z,0x1c1e1f,{r:.8});for(const q of[-1,1])for(const e of[-.9,.9])b.add(new T.CylinderGeometry(.42,.42,.12,12).rotateZ(Math.PI/2),0x2b2d2e,{r:.5,m:.5},new T.Matrix4().makeTranslation(q*W*.78,.45,z+e))}for(let z=-L+6;z<L-6;z+=2.3)b.box(W*1.3,.5,1.7,0,.62,z,z%4.6<2.3?0x34383a:0x2a2c2e,{r:.7});
    for(const q of[-1,1])for(let z=-L+2.6;z<L-1;z+=M?4.6:4.8){for(const e of[-.36,.36])b.box(.05,.95,.5,q*W,2.3,z+e,0x14181b,{...GLS,g:4});b.box(.05,1.95,.02,q*W,2.02,z,0x2a2d2f,{r:.5})}
    for(const e of[-1,1]){b.box(W*1.5,.95,.04,0,2.4,e*(L-.0),0x14181b,{...GLS,g:4});for(const q of[-1,1])b.box(.25,.14,.04,q*W*.7,1.45,e*L,e<0?0xf4f7ff:0xb3141a,LIT(e<0?1:2))}return b.done()}
