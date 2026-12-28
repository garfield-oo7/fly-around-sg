import * as T from 'three';
import {KINDS,plantGeometry} from '../kit/plantgeo';import {BAND,KIT_LOD,material} from '../kit/vegetation';
/* Planting of road dividers and bridge troughs. The tile draws a plain dark core for every shrub. Close by, the plant kit's real
   leaves go over it, moved from place to place as you walk, in one draw call. */
interface S{k:number;x:number;y:number;z:number;s:number;q:number}
const NAMES=['shrub','bougainvillea'],R=60,CELL=32,CAP=420,[NEAR,MID]=KIT_LOD;
const M=new T.Matrix4(),Q=new T.Quaternion(),E=new T.Euler(),P=new T.Vector3(),V=new T.Vector3(),C=new T.Color();
export class Shrubs{
  private grid=new Map<string,Map<string,S[]>>();private mesh?:T.BatchedMesh;private ids=new Map<string,number>();private live:(S|undefined)[]=Array(CAP);private state=new Int16Array(CAP).fill(-2);private at='';private stale=false;private last=new T.Vector3(1e9,0,0);group=new T.Group();
  constructor(){this.group.name='shrubs'}
  private build(){const gs:[string,T.BufferGeometry][]=[];let nv=0,ni=0;for(const k of NAMES)for(let v=0;v<KINDS[k].n;v++)for(let l=0;l<3;l++){const g=plantGeometry(k,v,l);nv+=g.attributes.position.count;ni+=g.index!.count;gs.push([k+v+l,g])}
    const{m,d}=material(),B=this.mesh=new T.BatchedMesh(CAP*2,nv,ni,m);B.customDepthMaterial=d;B.receiveShadow=B.castShadow=true;B.frustumCulled=false;B.name='shrubs';for(const[k,g]of gs)this.ids.set(k,B.addGeometry(g));const first=this.ids.values().next().value!;for(let i=0;i<CAP*2;i++){const id=B.addInstance(first);B.setVisibleAt(id,false);B.setColorAt(id,C.set(0xffffff))}this.group.add(B)}
  /** `list` is x, y, z, size, kind (0 green, 1 flowering), random for each shrub, from the tile's corner. */
  add(key:string,list:number[],ox:number,oz:number){this.remove(key);if(!list.length)return;const g=new Map<string,S[]>();for(let n=0;n<list.length;n+=6){const w:S={x:list[n]+ox,y:list[n+1],z:list[n+2]+oz,s:list[n+3],k:list[n+4],q:list[n+5]},c=Math.floor(w.x/CELL)+','+Math.floor(w.z/CELL);(g.get(c)??g.set(c,[]).get(c)!).push(w)}this.grid.set(key,g);this.stale=true}
  remove(key:string){if(this.grid.delete(key))this.stale=true}
  update(cam:T.Vector3){if(!this.stale&&this.last.distanceToSquared(cam)<.25)return;this.last.copy(cam);const k=Math.floor(cam.x/8)+','+Math.floor(cam.z/8);
    if(this.stale||k!==this.at){this.at=k;this.stale=false;const l:S[]=[],a0=Math.floor((cam.x-R)/CELL),a1=Math.floor((cam.x+R)/CELL),b0=Math.floor((cam.z-R)/CELL),b1=Math.floor((cam.z+R)/CELL),d=(w:S)=>Math.hypot(w.x-cam.x,w.y-cam.y,w.z-cam.z);
      for(const g of this.grid.values())for(let a=a0;a<=a1;a++)for(let b=b0;b<=b1;b++)for(const w of g.get(a+','+b)??[])if(d(w)<R)l.push(w);if(l.length>CAP){l.sort((a,b)=>d(a)-d(b));l.length=CAP}if(!l.length&&!this.mesh)return;if(!this.mesh)this.build();const B=this.mesh!;
      // Shrubs that stay keep their slot, so nothing flickers.
      const now=new Set(l),slot:(S|undefined)[]=Array(CAP);for(let i=0;i<CAP;i++){const w=this.live[i];if(w&&now.delete(w))slot[i]=w}let f=0;for(const w of now){while(slot[f])f++;slot[f]=w;M.compose(P.set(w.x,w.y,w.z),Q.setFromEuler(E.set(0,(w.x*3.7+w.z*5.3)%6.283,0)),V.setScalar(w.s));C.setScalar(.85+.3*w.q);for(const j of[0,1]){B.setMatrixAt(f*2+j,M);B.setColorAt(f*2+j,C)}this.state[f]=-1}
      for(let i=0;i<CAP;i++)if(!slot[i]&&this.state[i]!==-2){B.setVisibleAt(i*2,false);B.setVisibleAt(i*2+1,false);this.state[i]=-2}this.live=slot;B.visible=l.length>0}
    const B=this.mesh;if(!B)return;for(let i=0;i<CAP;i++){const w=this.live[i];if(!w)continue;const d=Math.hypot(w.x-cam.x,w.y-cam.y,w.z-cam.z);let a=0,b=-1;if(d>MID+.7)a=2;else if(d>MID*(1-BAND)-.7){a=1;b=2}else if(d>NEAR+.7)a=1;else if(d>NEAR*(1-BAND)-.7){a=0;b=1}const s=a*8+b+1;if(this.state[i]===s)continue;this.state[i]=s;const K=NAMES[w.k],id=K+(w.q*997|0)%KINDS[K].n;B.setVisibleAt(i*2,true);B.setGeometryIdAt(i*2,this.ids.get(id+a)!);B.setVisibleAt(i*2+1,b>=0);if(b>=0)B.setGeometryIdAt(i*2+1,this.ids.get(id+b)!)}}}
