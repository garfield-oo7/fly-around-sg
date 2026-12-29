import {readMap} from '../connection';
import {clearCell,type Clearings} from '../clearings';
import {at} from '../../core/at';import * as T from 'three';
import type {Env} from '../../core/env';import type {Pt,GroundKind} from '../../core/types';import {inPoly} from '../../core/geo';import {unzip} from '../format';import {Pool} from './pool';import {Lamps,Wakes} from './marks';import {Fleet} from './fleet';import {Land} from './land';import {Fields} from './fields';import {Light} from './light';import type {Data} from './data';
/** Ships, ports, tanks and airfields. Everything solid is one draw call (pool.ts), lamps and marks on the water one each. */
export class Working{
  group=new T.Group();/** True once loaded, or once loading has failed, so nothing waits for it for ever. */ready=false;private ok=false;pool=new Pool(14000);lamps=new Lamps();wakes=new Wakes();/** Pools of light, for the picture of lamps. */light=new Light(this.lamps);fleet=new Fleet(this.pool,this.lamps,this.wakes);land:Land;fields:Fields;
  private view:T.PerspectiveCamera|null=null;private at=new T.Vector3(1e9,0,0);private dir=new T.Vector3();private f=new T.Vector3();private wait=0;private fov=0;private seen=0;
  constructor(private env:Env,private height:(x:number,z:number)=>number,private fast=()=>false){this.group.name='working';this.land=new Land(this.pool,this.lamps,this.light,height);this.fields=new Fields(this.pool,this.lamps,this.light,height);this.group.add(this.land.decals.group,this.pool.mesh,this.wakes.mesh,this.lamps.points);
    // The mirror pass looks from under the water. Only the real camera chooses what is drawn.
    this.pool.mesh.onBeforeRender=(_r,_s,c)=>{if(!this.pool.pass(c)&&(c as T.PerspectiveCamera).isPerspectiveCamera)this.view=c as T.PerspectiveCamera}}
  private data:Promise<Data>|null=null;
  private read(){return this.data??=readMap(at('/island/working.bin'),unzip).then(b=>JSON.parse(new TextDecoder().decode(b)) as Data)}
  /** Concrete under the container yards, for the ground painter. */ paint:{kind:GroundKind;poly:Pt[];holes?:Pt[][]}[]=[];/** 16 m squares where no tree stands: yards, runways, tanks, stands. */ bare:Clearings=new Map();
  /** Map buildings that stand here as tanks and chimneys. The tile workers must know before they build anything. Also works out where no tree can stand. */
  async replaces(){try{const d=await this.read(),B=this.bare,disc=(x:number,z:number,r:number)=>{for(let a=-r;a<=r;a+=16)for(let b=-r;b<=r;b+=16)if(a*a+b*b<=r*r+200)clearCell(B,x+a,z+b)},along=(a:number,b:number,c:number,e:number,r:number)=>{const n=Math.max(1,Math.ceil(Math.hypot(c-a,e-b)/(r*.8)));for(let k=0;k<=n;k++)disc(a+(c-a)*k/n,b+(e-b)*k/n,r)};
    for(const t of d.turf??[]){const R=t.map(r=>{const o:Pt[]=[];for(let i=0;i<r.length;i+=2)o.push([r[i],r[i+1]]);return o});this.paint.push({kind:'grass',poly:R[0],holes:R.slice(1)})}
    for(const y of d.yards){const poly:Pt[]=[];let x0=1e9,z0=1e9,x1=-1e9,z1=-1e9;for(let i=0;i<y.length;i+=2){poly.push([y[i],y[i+1]]);x0=Math.min(x0,y[i]);x1=Math.max(x1,y[i]);z0=Math.min(z0,y[i+1]);z1=Math.max(z1,y[i+1])}/* the city terminals are paved in grey, oil-stained asphalt; the satellite's brown there is the boxes themselves */this.paint.push({kind:x0>-4500?'asphalt':'concrete',poly});for(let x=Math.floor(x0/16)*16+8;x<x1+8;x+=16)for(let z=Math.floor(z0/16)*16+8;z<z1+8;z+=16)if(inPoly(x,z,poly))clearCell(B,x,z)}
    /* plot ground first, so the pads of plant go over it: all verges, then all plot roads, then the floors */{const GK:GroundKind[]=['grass','asphalt','concrete','soil'],P=d.plots??[],rect=(x:number,z:number,h:number,w:number,l:number):Pt[]=>{const c=Math.cos(h),s=Math.sin(h);return([[-w,-l],[-w,l],[w,l],[w,-l]] as Pt[]).map(([u,v])=>[x+c*u-s*v,z+s*u+c*v] as Pt)};
      const at=(p:number[],m:number)=>rect(p[0]/10,p[1]/10,p[2]*Math.PI/1800,p[3]/20+m,p[4]/20+m);for(const p of P)if(p[6])this.paint.push({kind:'grass',poly:at(p,p[6])});for(const p of P)if(p[7])this.paint.push({kind:'asphalt',poly:at(p,p[7]),holes:[at(p,p[7]-7)]});for(const p of P)this.paint.push({kind:GK[p[5]&3],poly:at(p,0)})}
    for(const[,a,b,c,e]of d.runways)along(a/10,b/10,c/10,e/10,140);for(const t of d.taxi){let x=t[0]/10,z=t[1]/10;for(let i=2;i<t.length;i+=2){const X=x+t[i]/10,Z=z+t[i+1]/10;along(x,z,X,Z,46);x=X;z=Z}}/* gates and stands along the terminals, 34 m either side of their floodlights, and the foot of every mast */for(let i=0;i<(d.piers?.length??0);i+=2)disc(d.piers![i],d.piers![i+1],38);for(let i=0;i<(d.aprons?.length??0);i+=4)disc(d.aprons![i],d.aprons![i+1],14);for(const[x,z]of[...d.boxes??[],...d.lorries??[]])disc(x/10,z/10,9);for(const[,x,z,r]of d.tanks)disc(x/10,z/10,r/10+14);const slab=(x:number,z:number,w:number,l:number,a:number)=>{const c=Math.cos(a),s=Math.sin(a);this.paint.push({kind:'concrete',poly:([[-w,-l],[-w,l],[w,l],[w,-l]] as Pt[]).map(([u,v])=>[x+c*u-s*v,z+s*u+c*v] as Pt)})};for(const[x,z,h]of d.plant){disc(x/10,z/10,48);slab(x/10,z/10,25,37,h*Math.PI/1800)}for(const u of d.units){const[x,z,h,w,l]=u.map(v=>v/10);disc(x,z,Math.hypot(w,l)/2+8);slab(x,z,w/2+4,l/2+4,h*Math.PI/180)}for(const[x,z,h,k]of d.infill??[]){const[w,l]=[[12,16],[12,16],[13.5,44],[11,15],[10,16],[12,18],[10,34],[9,30]][k];disc(x/10,z/10,l/2+6);slab(x/10,z/10,w/2+2,l/2+2,h*Math.PI/1800)}for(const[k,x,z,h]of d.planes){disc(x/10,z/10,[44,30,20,28,14,14][k]);/* the map leaves many stands without their concrete */const l=[42,29,17,25,14,14][k],w=[38,23,14,25,12,10][k],a=h*Math.PI/1800,c=Math.cos(a),s=Math.sin(a);this.paint.push({kind:'concrete',poly:([[-w,-l],[-w,l],[w,l],[w,-l]] as Pt[]).map(([u,v])=>[x/10+c*u-s*v,z/10+s*u+c*v] as Pt)})}
    return[...d.skip.map(i=>'w'+i),...d.gone??[]]}catch{return[]}}
  /** For whoever loads this only when it can be seen (`LEVEL.deferWorking`): tells whether a spot is near enough to anything solid. Ships, cranes and chimneys count from 1000 m, ships off the
      open east coast from 1500 m, tanks, yards, plant and airfields from 500 m, small goods from 300 m. From Merlion Park the nearest crane is 1.4 km off, from Chinatown the nearest tank 1.2 km, so neither wakes it. Buoys never do: one lies in Marina Bay. */
  async sites(){const d=await this.read(),S:number[]=[],put=(r:number,x:number,z:number)=>{S.push(x,z,r*r)},dm=(r:number,x:number,z:number)=>put(r,x/10,z/10);
    for(const[,x,z]of d.ships)dm(x>25000?1500:1000,x,z);for(const[,x,z]of d.cranes)dm(1000,x,z);for(const[x,z]of d.chimneys)dm(1000,x,z);
    for(const l of[d.tanks,d.stacks,d.planes])for(const[,x,z]of l)dm(500,x,z);for(const l of[d.units,d.plant,d.rows??[]])for(const[x,z]of l)dm(500,x,z);for(const[a,b,c,e]of d.pipes){dm(500,a,b);dm(500,c,e)}
    for(const[,a,b,c,e]of d.runways)for(let i=0;i<=8;i++)dm(500,a+(c-a)*i/8,b+(e-b)*i/8);for(const[x,z]of d.masts)put(500,x,z);for(const y of d.yards)for(let i=0;i<y.length;i+=2)put(500,y[i],y[i+1]);
    for(let i=0;i<(d.piers?.length??0);i+=2)put(500,d.piers![i],d.piers![i+1]);for(const l of[d.lorries,d.boxes,d.goods,d.infill])for(const[x,z]of l??[])dm(300,x,z);
    const A=Float32Array.from(S);return(x:number,z:number)=>{for(let i=0;i<A.length;i+=3){const a=A[i]-x,b=A[i+1]-z;if(a*a+b*b<A[i+2])return true}return false}}
  // Preparing the templates only needs their dimensions. Actual placement,
  // decals and lights still wait for the normal ground and plant phases.
  private shaping?:Promise<void>;
  // Batch tiny generator slices into short turns and yield with a timer so
  // shader warming, animation frames and input never starve behind MessageChannel.
  private pace(){
    let since=-Infinity;
    return async(force=false)=>{
      const now=performance.now();
      if(!force&&now-since<(this.fast()?12:4))return;
      await new Promise<void>(r=>setTimeout(r,0));
      since=performance.now()
    }
  }
  prepare(){return this.shaping??=this.shapes()}
  private async shapes(){
    const rest=this.pace();
    await rest(true);
    for(const _ of this.fleet.shapes())await rest();
    this.fields.shapes();await rest();
    for(const _ of this.land.shapes())await rest()
  }
  /** Call once the land's heights are in. Works in short steps so no frame waits for it. */
  async load(){const rest=this.pace(),d=await this.read();await this.prepare();
    this.fleet.loadMovers(d);this.fields.loadMovers(d);this.pool.movers=this.pool.count;this.fleet.load(d);await rest();for(const _ of this.land.load(d))await rest();for(const _ of this.land.decals.bake())await rest();this.fields.mast=this.land.flood;for(const _ of this.fields.load(d))await rest();this.group.add(this.fields.mesh);await rest();this.lamps.bake();await rest();this.wakes.bake();await rest(true);/* last: `update` starts once the pool is ready */this.pool.bake();this.ok=this.ready=true}
  update(cam:T.Vector3,dt:number,night:number){if(!this.ok&&!this.pool.ready)return;const c=this.view;this.fleet.update(dt,night);if(this.ok){this.fields.update(cam,dt);this.land.decals.update(cam)}const dens=(this.env.scene.fog as T.FogExp2).density;this.wakes.update(dens);const h=c?this.env.r.domElement.height/(2*Math.tan(c.fov*Math.PI/360)):900;this.lamps.update(night,dens,h);
    if(c)c.getWorldDirection(this.f);else this.f.set(0,0,-1);const fov=c?c.fov*(1+c.aspect*.01):58;this.wait-=dt;
    if(this.wait<0||this.at.distanceToSquared(cam)>Math.max(4,cam.y*cam.y*.0004)||this.f.dot(this.dir)<.9985||fov!==this.fov){this.wait=1;this.at.copy(cam);this.dir.copy(this.f);this.fov=fov;
      const v=c?Math.tan(c.fov*Math.PI/360):.55;this.pool.select(cam,this.f,Math.tan(Math.min(1.35,Math.atan(v*Math.hypot(1,c?.aspect??1.6))+.12)),this.height)}else this.pool.step()}
  /** Ships inside the picture and nearer than `far`, for the check that the horizon is never empty. */
  shipsIn(c:T.PerspectiveCamera,far=15000){const f=new T.Frustum().setFromProjectionMatrix(new T.Matrix4().multiplyMatrices(c.projectionMatrix,c.matrixWorldInverse),c.coordinateSystem,(c as any).reversedDepth),p=new T.Vector3();let n=0;const S=this.fleet.spots;for(let i=0;i<S.length;i+=2)if(p.set(S[i],6,S[i+1]).distanceTo(c.position)<far&&f.containsPoint(p))n++;return n}
}
