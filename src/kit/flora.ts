import type {TrailSpan} from '../island/trees';
import {paced} from '../core/pace';
import {beforePixels} from '../core/forge';
import {ordCoping} from '../island/ord';
import {onCityQuay} from '../island/cityPlaza';
import {WalkSpace} from './walkspace';
import {Slabs,type Slab} from './slabs';
import * as T from 'three';
import {PolyIndex,clamp,segDist,smooth} from '../core/geo';import {LEVEL} from '../core/level';
import {KINDS,crown,plantGeometry} from './plantgeo';import {BAND,WILD_LOD,material,uVeg} from './vegetation';import {Planting} from './planting';import {SOIL,type Soil} from './soil';import {SHOTS,SOON,SWAP,bake,crownMaterial,crownQuad,plan,shadeMaterial,pose,shapeOf,uFrame,uScreen} from './impostor';
/* Every tree nobody placed by hand, tile by tile as the island streams in. Near the eye they are the kit's real plants, moved from
   place to place as you go. Beyond that each is a picture of the same tree (impostor.ts), one draw call per tile. */
interface W{k:string;v:number;x:number;y:number;z:number;h:number;w:number;sx:number;q:number;c:[number,number,number];/** How closed the leaves around it are, and how high, in one number for the shader. */ r:number;/** Which instance shows it from afar. */ id?:number;bush?:boolean;/** Metres sideways for each metre up, along the heading. */ k2?:number}
const NEAR=SWAP[1]+4,CELL=64,TILE=512,D=WILD_LOD;
/** Crown radius of each kind as a share of its height. */
const WIDE:Record<string,number>={raintree:.62,angsana:.42,tembusu:.34,yellowflame:.44,seaalmond:.44,casuarina:.22,frangipani:.44,coconut:.26,royalpalm:.20,mangrove:.55,snag:.28,emergent:.26,albizia:.42,creeper:.33,thicket:.95};
/** Kinds whose leaves start well up the trunk, so that people and lorries pass below. */
const TALL=new Set(['raintree','angsana','tembusu','yellowflame','seaalmond','casuarina','frangipani','snag','emergent','albizia']);
const directions=Array.from({length:8},(_,i)=>[Math.cos(i*Math.PI/4),Math.sin(i*Math.PI/4)]);
const KIND=['raintree','angsana','yellowflame','tembusu','seaalmond','casuarina','coconut','tembusu','mangrove','royalpalm','frangipani'],ALL=[...new Set(KIND),'snag','emergent','albizia','creeper','thicket'];
interface Lot{pruned?:boolean;trails?:PolyIndex<TrailSpan>;walks?:WalkSpace;slabs?:Slabs;work?:Generator<void>;cov?:Float32Array;soil?:Uint8Array;lawn?:Uint8Array;ox:number;oz:number;list:Float32Array;cells:W[][];all:W[];mesh?:T.Mesh;shade?:T.Mesh;/** Place, size and tint of every picture as planted, and where the eye was when they were last put in order. */ raw?:[Float32Array,Float32Array,Uint8Array];from?:[number,number];height:(x:number,z:number)=>number;ok:(x:number,z:number)=>boolean;shore?:(x:number,z:number)=>number}
export class Flora{
  private lots=new Map<string,Lot>();private todo:string[]=[];private live:W[]=[];private state:Int16Array;private cap=LEVEL.floraCap;private at='';private held=0;private stale=true;private last=new T.Vector3(1e9,0,0);private under:Planting;group=new T.Group();
  static async create(){
    const gs:[string,T.BufferGeometry][]=[],parts:(()=>void)[]=[];
    let nv=0,ni=0;
    for(const k of ALL)for(let v=0;v<SHOTS[k];v++)for(let l=0;l<3;l++)parts.push(()=>{
      const g=plantGeometry(k,v,l);
      nv+=g.attributes.position.count;ni+=g.index!.count;gs.push([k+v+l,g])
    });
    parts.push(()=>plan(ALL));
    await paced('flora',parts);
    await beforePixels();
    const {m,d}=material(true),B=new T.BatchedMesh(LEVEL.floraCap*2,nv,ni,m),ids=new Map<string,number>();
    await paced('flora batch',gs.map(([k,g])=>()=>ids.set(k,B.addGeometry(g))));
    B.customDepthMaterial=d;
    return new Flora(B,ids)
  }
  private constructor(private near:T.BatchedMesh,private ids:Map<string,number>){
    this.group.name='flora';this.state=new Int16Array(this.cap).fill(-2);
    const B=this.near;B.castShadow=B.receiveShadow=true;B.frustumCulled=false;B.name='flora-near';B.renderOrder=-3;const sort=B.onBeforeRender as any;B.onBeforeRender=function(r:any,...a:any[]){bake(r);/* Sorts near to far and drops what is out of sight. */sort.call(B,r,...a)} as any;const first=this.ids.values().next().value!;for(let i=0;i<this.cap*2;i++){const id=B.addInstance(first);B.setVisibleAt(id,false);B.setColorAt(id,new T.Vector4(1,1,1,0) as any)}this.group.add(B);
    const lot=(x:number,z:number)=>this.lots.get(Math.floor(x/TILE)+'_'+Math.floor(z/TILE));
    this.under=new Planting({
      fits:p=>{
        if(p.k==='reed'&&(ordCoping(p.x,p.z)||onCityQuay(p.x,p.z)))return false;
        const L=lot(p.x,p.z);
        // Nothing grows in the middle of a worn trail (soil.ts takes its turf away).
        if(L?.soil&&L.lawn){const o=Math.min(511,p.z-L.oz|0)*512+Math.min(511,p.x-L.ox|0);if(L.soil[o]===SOIL.grass&&L.lawn[o]<60)return false}
        // The metre-wide ground samples miss narrow paths and leaves leaning in from the verge.
        if(L?.trails){
          const x=p.x-L.ox,z=p.z-L.oz;
          for(const t of L.trails.near(x,z))if(segDist(x,z,t.a,t.b)<t.w+Planting.trailReach(p))return false
        }
        if(L?.slabs?.pierced({...p,wide:p.s*Math.max(1,p.t),tall:p.s}))return false;
        return L?.walks?.undergrowth(p)??true
      },
      soil:(x,z)=>{const L=lot(x,z);return L?.soil&&L.ok(x,z)?L.soil[Math.min(511,z-L.oz|0)*512+Math.min(511,x-L.ox|0)]:9},lawn:(x,z)=>{const L=lot(x,z),A=L?.lawn;if(!A||L.slabs?.covers(x,z,L.height(x,z)))return 0;const u=Math.min(510.99,Math.max(0,x-L.ox-.5)),v=Math.min(510.99,Math.max(0,z-L.oz-.5)),i=u|0,j=v|0,f=u-i,g=v-j,o=j*512+i;return((A[o]*(1-f)+A[o+1]*f)*(1-g)+(A[o+512]*(1-f)+A[o+513]*f)*g)/255},height:(x,z)=>lot(x,z)?.height(x,z)??0,dense:(x,z)=>{const L=lot(x,z);return L?.cov&&L.ok(x,z)?smooth(.30,.52,smear(L.cov,x-L.ox,z-L.oz)):0},trees:(x,z)=>this.lots.get(Math.floor(x/TILE)+'_'+Math.floor(z/TILE))?.cells[(Math.floor(z/CELL)&7)*8+(Math.floor(x/CELL)&7)]??[]});this.group.add(this.under.group)}
  /** What the ground of a near tile is made of: grass, paving, road. Undergrowth and grass blades follow it. */
  ground(key:string,s:Soil|null){
    const L=this.lots.get(key);if(!L)return;
    this.under.dropRows(L.ox,L.oz);L.soil=s?.code;L.lawn=s?.lawn;
    if(s){
      // The same trees survive a near-tile unload. Do not stretch them again on return.
      if(!L.pruned){
        this.plant(L);
        if(s.walks?.length)L.walks=new WalkSpace(s.walks,L.ox,L.oz);
        this.prune(L,s);L.pruned=true
      }
      this.under.hedges(s.hedge,L.ox,L.oz)
    }
    this.under.changed(L.ox,L.oz)
  }
  /** Over a carriageway a lorry must pass, so leaves start at about 4.3 m; over lawns and paths people walk, so 2.5 m. */
  private prune(L:Lot,{code,trails}:Soil){const at=(x:number,z:number)=>x<0||z<0||x>=TILE||z>=TILE?9:code[(z|0)*TILE+(x|0)],raw=L.raw;let any=false;
    // Nobody lets climbers down over a path.
    const swap=(i:number,w:W,n:W)=>{L.all[i]=n;const c=L.cells[clamp((w.z-L.oz)/CELL|0,0,7)*8+clamp((w.x-L.ox)/CELL|0,0,7)];c[c.indexOf(w)]=n;if(raw&&w.id!==undefined){const [A,B]=raw,j=w.id*4;A[j+1]=n.y;A[j+3]=pose(n.h,n.k2??0);B[j]=n.sx;B[j+1]=n.w;B[j+2]=shapeOf(n.k,n.v);any=true}};
    for(let i=0;i<L.all.length;i++){const w=L.all[i];if(w.k!=='creeper'||w.bush)continue;let near=w.r<6;for(let a=0;a<6.2&&!near;a+=.785){const c=at(w.x-L.ox+Math.cos(a)*4.5,w.z-L.oz+Math.sin(a)*4.5);near=c===0||c===2||c===3}if(near){const s=w.w*12/17;swap(i,w,{...w,k:'tembusu',v:0,w:Math.max(s,2.6/crown('tembusu',0).base),sx:s*1.1})}}
    const remove=(w:W,x:number,z:number)=>{
      const c=L.cells[Math.min(7,Math.max(0,z)/CELL|0)*8+Math.min(7,Math.max(0,x)/CELL|0)];c.splice(c.indexOf(w),1);if(raw&&w.id!==undefined){raw[1][w.id*4]=raw[1][w.id*4+1]=.001;any=true}
    };
    // Bushes keep off roads and paving.
    L.all=L.all.filter(w=>{if(!w.bush)return true;const x=w.x-L.ox,z=w.z-L.oz,R=WIDE[w.k]*KINDS[w.k].H*w.sx*.7;let ok=at(x,z)===1||at(x,z)===4;if(ok&&w.k==='thicket'&&w.r<6&&(L.shore?.(w.x,w.z)??99)>6)ok=false;for(let a=0;a<6.2&&ok;a+=.785){const c=at(x+Math.cos(a)*R,z+Math.sin(a)*R);if(c!==1&&c!==4&&c!==9)ok=false}if(ok)return true;remove(w,x,z);return false});
    // A dirt trail is painted like a lawn. Keep the trunks of young and shoreline trees off it too.
    if(trails?.length){
      const spans=L.trails=new PolyIndex(trails,16);
      L.all=L.all.filter(w=>{
        // A thicket has no solid post, but its lowest branches can hide the whole path.
        const post=w.k==='thicket'?Math.min(1,w.sx*2.1):KINDS[w.k].post*w.sx,x=w.x-L.ox,z=w.z-L.oz;
        if(!w.bush||!post||!spans.near(x,z).some(s=>segDist(x,z,s.a,s.b)<s.w+post))return true;
        remove(w,x,z);return false
      })
    }
    // Dense rows along a boulevard can have the same canopy cover as forest.
    // Road clearance still applies there, including at the tips of the branches.
    const roads=code.includes(SOIL.asphalt),paths=code.includes(SOIL.path);
    for(let i=0;i<L.all.length;i++){
      const w=L.all[i],palm=w.k==='coconut'||w.k==='royalpalm',dense=w.r>=6;
      if(w.bush||(!palm&&!TALL.has(w.k))||(!roads&&!paths&&(dense||palm)))continue;
      const K=KINDS[w.k],shape=crown(w.k,w.v),x=w.x-L.ox,z=w.z-L.oz;
      const inner=WIDE[w.k]*K.H*w.sx*.8,reach=shape.radius*w.sx;
      let need=0;
      for(const [dx,dz] of directions){
        const c=at(x+dx*inner,z+dz*inner),edge=at(x+dx*reach,z+dz*reach);
        if(c===SOIL.asphalt||edge===SOIL.asphalt){need=4.3;break}
        if(c===SOIL.path||edge===SOIL.path||(!dense&&!palm&&(c===SOIL.grass||c===SOIL.paving||c===SOIL.sand)))need=2.5
      }
      if(!need)continue;
      let v=w.v,y=w.y,f=shape.base;
      if(f<=0)continue;
      // Young palms have part of the trunk underground. Expose it before scaling the crown.
      if(palm){
        const ground=L.height(w.x,w.z);
        y=clamp(ground+need-w.w*f,w.y,ground-.05)
      }
      if(w.w*f>=need-.05&&y===w.y)continue;
      // Use the same species' high-branched street form instead of stretching a forest crown.
      if(K.street&&v>=K.street&&w.w*f<need){
        const street=(w.q*997|0)%K.street;
        const base=crown(w.k,street).base;
        if(base>f){v=street;f=base}
      }
      swap(i,w,{...w,v,y,w:Math.max(w.w,Math.min(need/f,w.w*1.7))})
    }
    // Apply the same choice to near plants, distant crowns and the list used for trunk collision.
    if(L.walks){
      const kept:W[]=[];
      for(let i=0;i<L.all.length;i++){
        const w=L.all[i],p=L.walks.fit(w);
        if(!p){remove(w,w.x-L.ox,w.z-L.oz);continue}
        if(w!==p)swap(i,w,p);
        kept.push(p)
      }
      L.all=kept
    }
    // The decks that these trees made way for are drawn from the next frame on, so the plants change then too and do not wait their turn.
    if(any){this.order(L,uVeg.value);this.held=8}this.stale=true}
  /** Nearest first, so that a crown hides the ones behind it before they are lit. */
  private order(L:Lot,cam:T.Vector3){const g=L.mesh?.geometry,R=L.raw;if(!g||!R)return;L.from=[cam.x,cam.z];const n=R[0].length/4,cx=cam.x-L.ox-256,cz=cam.z-L.oz-256,K=1024,far=Math.hypot(Math.abs(cx)+270,Math.abs(cz)+270),low=Math.hypot(Math.max(0,Math.abs(cx)-270),Math.max(0,Math.abs(cz)-270)),f=(K-1)/(far-low),at=new Uint32Array(K+1),b=new Uint16Array(n);
    for(let i=0;i<n;i++)at[(b[i]=clamp((Math.hypot(R[0][i*4]-cx,R[0][i*4+2]-cz)-low)*f,0,K-1)|0)+1]++;for(let i=0;i<K;i++)at[i+1]+=at[i];
    const A=['iA','iB','iC'].map(k=>g.getAttribute(k) as T.InstancedBufferAttribute),[x,y,z]=A.map(a=>a.array);for(let i=0;i<n;i++){const o=at[b[i]]++*4,q=i*4;for(let j=0;j<4;j++){x[o+j]=R[0][q+j];y[o+j]=R[1][q+j];z[o+j]=R[2][q+j]}}for(const a of A)a.needsUpdate=true}
  /** One tile a frame, the one whose order has aged most. */
  private tidy(cam:T.Vector3){let best:Lot|undefined,most=1;for(const L of this.lots.values()){if(!L.raw)continue;const d=Math.hypot(Math.max(0,Math.abs(cam.x-L.ox-256)-256),Math.max(0,Math.abs(cam.z-L.oz-256)-256));if(d>1400)continue;const q=L.from?Math.hypot(cam.x-L.from[0],cam.z-L.from[1])/(14+d*.35):1e6-d;if(q>most){most=q;best=L}}if(best)this.order(best,cam)}
  /** `list` is x, z, height, crown radius, species, random for each tree, from the tile's corner at ox, oz. Planted over the next frames. */
  add(key:string,ox:number,oz:number,list:Float32Array,height:(x:number,z:number)=>number,ok:(x:number,z:number)=>boolean,/** Metres to the water, less than nought in it. */ shore?:(x:number,z:number)=>number,/** Road decks no plant may come up through. */ slabs?:Slab[]){this.remove(key);this.lots.set(key,{ox,oz,list,cells:[],all:[],height,ok,shore,slabs:slabs?.length?new Slabs(slabs,ox,oz):undefined});this.todo.push(key)}
  /** Plants a whole tile now. */
  private plant(L:Lot){L.work??=this.planting(L);while(!L.work.next().done);}
  /** The same in slices, so no frame waits for a new tile. */
  private*planting(L:Lot):Generator<void>{const{ox,oz,list,height,ok,shore}=L,cov=new Float32Array(N*N),top=new Float32Array(N*N),num=new Float32Array(N*N);for(let i=0;i<64;i++)L.cells.push([]);
    for(let n=0;n<list.length;n+=6){const c=Math.min(N-1,Math.max(0,list[n+1]/G|0))*N+Math.min(N-1,Math.max(0,list[n]/G|0));cov[c]+=Math.PI*list[n+3]**2/G/G;top[c]+=list[n+2];num[c]++}
    // How closed the roof of leaves is, and how high, smoothed over the neighbouring squares.
    const near=smear;L.cov=cov;
    /** Forest within a stone's throw, so this is its edge and not a street. */ const wild=(x:number,z:number,k=.5)=>{for(let a=0;a<6.2;a+=.785)if(smear(cov,x+Math.cos(a)*34,z+Math.sin(a)*34)>k)return true;return false};
    let cap=list.length/6*3+600,a=new Float32Array(cap*4),b=new Float32Array(cap*4),c=new Uint8Array(cap*4),k=0,y0=1e9,y1=-1e9;
    /** One tree: near the eye a plant, far off a picture. `far` ones are only pictures: they stand for undergrowth too far off to be drawn as plants. */
    const put=(w:W,roof:number,dense:number,far=false)=>{if(L.slabs){/* A surveyed tree beside a deck may hang over it. */const p={...w,wide:w.sx,tall:w.w,lean:w.k2};if(w.bush?L.slabs.pierced(p):L.slabs.stem(p))return}if(k>=cap){cap+=600;const g=<A extends Float32Array|Uint8Array>(q:A)=>{const n=new (q.constructor as any)(cap*4) as A;n.set(q as any);return n};a=g(a);b=g(b);c=g(c)}w.id=k;if(!far){L.all.push(w);L.cells[clamp((w.z-oz)/CELL|0,0,7)*8+clamp((w.x-ox)/CELL|0,0,7)].push(w)}y0=Math.min(y0,w.y);y1=Math.max(y1,w.y+KINDS[w.k].H*w.w);
      const o=k++*4,t=w.c;a[o]=w.x-ox-256;a[o+1]=w.y;a[o+2]=w.z-oz-256;a[o+3]=pose(w.h,w.k2??0);b[o]=w.sx;b[o+1]=w.w;b[o+2]=shapeOf(w.k,w.v);b[o+3]=far?-roof:roof;c[o]=clamp(t[0]*127,0,255);c[o+1]=clamp(t[1]*127,0,255);c[o+2]=clamp(t[2]*127,0,255);c[o+3]=Math.floor(dense*15)*17};
    const full=(dense:number,roof:number)=>Math.floor(dense*15)+Math.min(.99,roof/64);
    for(let n=0;n<list.length;n+=6){if(n%1800===1794)yield;const lx=list[n],lz=list[n+1],x=ox+lx,z=oz+lz;if(!ok(x,z))continue;const q=list[n+5],cv=near(cov,lx,lz),dense=smooth(.30,.52,cv),kd0=KIND[list[n+4]]??'raintree',edge=cv>.12&&dense<.75,roof=near(top,lx,lz)/Math.max(.5,near(num,lx,lz)),wood=smooth(.14,.4,cv),u=q*331%1,sh=shore?.(x,z)??99;
      // What grows here. Forest is a mixture: giants above the roof, trees lost under climbers, dead ones, palms, and few of any one kind together.
      let kd=kd0;if(dense>.5){const old=roof>9;kd=u<.012?'snag':old&&u<.078?'emergent':old&&u<.104?'albizia':u<.25?'creeper':u<.268?'coconut':old&&u<.288?'casuarina':kd0==='seaalmond'||kd0==='frangipani'||kd0==='raintree'&&q*77%1<.9||kd0==='yellowflame'&&q*77%1<.5?(q*59%1<.5?'angsana':'tembusu'):kd0}else if(cv>.2&&u<(edge?.05:.02))kd='snag';else if(edge&&cv>.2&&u<.16&&wild(lx,lz))kd='creeper';
      const K=KINDS[kd],giant=kd==='emergent'||kd==='albizia';
      // A closed roof is uneven: some push through, some lag behind, and here and there one has fallen.
      const up=q*173%1;const heap=(X:number,Z:number,s:number)=>{if(ok(X,Z))put({k:'thicket',v:q*53%1>.5?1:0,x:X,z:Z,y:height(X,Z)-.1,h:q*29%6.283,w:s,sx:s*1.25,q,c:[.7,.78,.7],r:full(dense,roof),bush:true},roof,dense,true)};
      // The floor of the forest, seen through its gaps.
      if(dense>.4){heap(x+3.4*Math.sin(q*700),z+3.4*Math.cos(q*700),.8+.6*(q*83%1));if(q*887%1<.35)heap(x-4*Math.sin(q*500),z-4*Math.cos(q*500),1+.6*(q*89%1))}
      // Heights swell and sink every sixty metres or so, and gaps come in clusters where they sink.
      const swell=Math.sin(x*.045+Math.sin(z*.031)*2)*Math.sin(z*.052+Math.sin(x*.027)*2);if(dense>.8&&!giant&&q*887%1<(swell<-.45?.3:.05))continue;let sy=clamp(list[n+2]/K.H,.3,1.9)*(1+wood*(up>.88?.42:(up-.5)*.6)+wood*.2*swell);if(kd==='coconut'&&wood>.4)sy*=.8;if(giant)sy=clamp(roof*(1.4+.62*up)/K.H,.45,1.35);
      const sx=giant?sy*(.8+.35*(q*53%1)):Math.min(1.9*sy,clamp(list[n+3]/(WIDE[kd]*K.H),.62*sy,1.45*sy)*(1+dense*clamp(Math.sqrt(1.25/Math.max(.2,cv))-1,0,.7))*(1-wood*.16+wood*.3*(q*149%1))*(1+(1-wood)*(.34*(q*149%1)-.17)));
      const e=q*7919%1,f=q*613%1,l=(.74+.5*e*(.6+.4*f))*(giant?1.08:kd==='coconut'&&wood>.4?.72:1),wet=wood>.2&&sh<11&&sh>-2;let h=q*47%6.283,k2=(q*271%1-.5)*(.12+.14*wood);
      // Beside water they lean out for the light.
      if(wet){const gx=shore!(x+2,z)-shore!(x-2,z),gz=shore!(x,z+2)-shore!(x,z-2);if(gx||gz){h=Math.atan2(-gz,-gx)+(f-.5);k2=(giant?.08:.16)+.26*e}}
      // A real slope is a patchwork: near black beside olive, a few pale or in bronze new leaf. Streets keep to milder greens.
      const pal=q*3571%1,hue=PAL[pal<.32?0:pal<.60?1:pal<.82?2:pal<.96?3:4];
      let v=kd==='yellowflame'?(q*997%1>.95?1:q*997%1>.5?2:0):K.street?(wood>.4?K.street+(q*997%1<.26?1:0):(q*997|0)%K.street):(q*997|0)%SHOTS[kd],W1=sy,S1=sx,k1=kd,drop=.05;
      // A young tree in the open is a small head on a clean stem, and a young palm a full crown on a short one, not a grown tree shrunk.
      if(dense<.4&&TALL.has(kd)&&crown(kd,v).base*sy<2.4){const h1=list[n+2];k1=h1>8&&q*97%1<.5?'angsana':'tembusu';v=3;W1=Math.max(h1/KINDS[k1].H,2.5/crown(k1,3).base);S1=clamp(list[n+3]/(WIDE[k1]*KINDS[k1].H),W1*.6,W1*1.25)}
      if((kd==='coconut'||kd==='royalpalm')&&sy<.6){drop=K.H*(.6-sy);W1=S1=.6}
      // A giant, or any tree over 18 m, stands above the roof in open sun and is too big for its picture close by: it changes as late as a street tree.
      const w:W={k:k1,v,x,z,y:height(x,z)-drop,h,k2,w:W1,sx:S1,q,c:[l*(.86+.26*f+(e>.96?.22:0))*(1+wood*(hue[0]-1)),l*(1+wood*(hue[1]-1)),l*(1.16-.3*f)*(1+wood*(hue[2]-1))],r:full(giant||list[n+2]>18?0:dense,roof)};put(w,roof,dense);
      // Where forest ends, bushes and creepers hang down to the ground.
      if(edge&&cv>.2&&wild(lx,lz)){const g=q*41%6.283,rr=2.2+3*f,X=x+Math.cos(g)*rr,Z=z+Math.sin(g)*rr;if(ok(X,Z)){const s=.55+.7*e;put({...w,k:'thicket',v:q*53%1>.5?1:0,x:X,z:Z,y:height(X,Z)-.15,h:g,k2:0,w:s,sx:s*(.8+.5*f),c:[l*.95,l*.9,l*.8],bush:true},roof,dense)}}
      // Younger trees fill the layer below the roof.
      if(dense>.45&&list[n+2]>7&&q*61%1<.4){const g=q*29%6.283,r=3+3.5*f,X=x+Math.cos(g)*r,Z=z+Math.sin(g)*r;if(ok(X,Z)){const s=clamp(list[n+2]/17,.3,1.9)*(.5+.2*e);put({...w,k:kd==='tembusu'?'angsana':'tembusu',v:3,x:X,z:Z,h:w.h+2,w:s,sx:s*1.2,c:[l*.9,l*.92,l*.8],bush:true},roof,dense)}}}
    // The water's edge below a forest: a ragged belt of bushes and small trees hanging out over it, with no lawn showing.
    if(shore&&cov.some(v=>v>.25)){const S=2.7,B=16,by=new Uint8Array(1024);for(let i=0;i<32;i++)for(let j=0;j<32;j++){const s=shore(ox+(i+.5)*B,oz+(j+.5)*B);by[i*32+j]=s>-14&&s<31?1:0}
      for(let i=0;i<TILE/S;i++){if(i%24===23)yield;for(let j=0;j<TILE/S;j++){if(!by[(i*S/B|0)*32+(j*S/B|0)])continue;const q0=Math.sin(i*127.1+j*311.7+ox*.13+oz*.071)*43758.5453,q=q0-Math.floor(q0),lx=(i+.5+(q-.5)*.9)*S,lz=(j+.5+(q*17%1-.5)*.9)*S,x=ox+lx,z=oz+lz,s=shore(x,z);if(s<.1||s>17)continue;const thin=s<4.5?.9:s<9?.62:.36;if(q*37%1>thin||!ok(x,z)||!wild(lx,lz))continue;
      const cv=near(cov,lx,lz);if(cv<.05)continue;const gx=shore(x+2,z)-shore(x-2,z),gz=shore(x,z+2)-shore(x,z-2),e=q*91%1,f=q*53%1,l=.7+.45*e,roof=Math.max(6,near(top,lx,lz)/Math.max(.5,near(num,lx,lz))),tall=q*71%1<(s<4?.13:.3),k0=tall?(f<.45?'creeper':f<.8?'tembusu':'angsana'):'thicket',sc=tall?(k0==='creeper'?.35+.5*e:.26+.3*e):.62+.85*e*e;
      // Right at the water, low herbs in the shade of the forest above them.
      if(s<3.2&&q*43%1<.62){const m=.22+.26*e;put({k:'thicket',v:q*997&1,x,z,y:height(x,z)-.15,h:f*6.283,k2:0,w:m,sx:m*(1.3+.9*f),q,c:[.66+.2*f,.72+.12*e,.62],r:full(.3,roof),bush:true},roof,.3);if(q*29%1<.6)continue}
      put({k:k0,v:k0==='creeper'||k0==='thicket'?(q*997|0)%2:2+(q*997|0)%2,x,z,y:height(x,z)-.2,h:Math.atan2(-gz,-gx)+(f-.5)*1.2,k2:tall?.12+.36*f:.1,w:sc,sx:sc*(tall?.9+.4*f:.85+.6*f),q,c:[l*(.86+.24*f),l,l*(1.1-.3*f)],r:full(.5,roof),bush:true},roof,.5)}}}
    yield;L.list=new Float32Array(0);this.stale=true;if(!k)return;const g=crownQuad();g.instanceCount=k;
    g.setAttribute('iA',new T.InstancedBufferAttribute(a.slice(0,k*4),4));g.setAttribute('iB',new T.InstancedBufferAttribute(b.slice(0,k*4),4));g.setAttribute('iC',new T.InstancedBufferAttribute(c.slice(0,k*4),4,true));g.boundingSphere=new T.Sphere(new T.Vector3(0,(y0+y1)/2,0),Math.hypot(375,(y1-y0)/2+12));
    L.raw=[a.slice(0,k*4),b.slice(0,k*4),c.slice(0,k*4)];const M=L.mesh=new T.Mesh(g,crownMaterial()),H=L.shade=new T.Mesh(g,shadeMaterial());M.name='crowns';H.name='crown-shade';H.userData.noMirror=true;H.renderOrder=1;M.onBeforeRender=r=>{bake(r as T.WebGLRenderer);uScreen.value=r.getRenderTarget()?.height??uScreen.value};for(const o of[M,H]){o.position.set(ox+256,0,oz+256);o.updateMatrix();o.matrixAutoUpdate=false;this.group.add(o)}}
  /** What a reflection can do without. In it every tree is a picture. */ small(){const o:T.Object3D[]=[this.under.group,this.near];for(const L of this.lots.values())if(L.shade)o.push(L.shade);return o}
  /** Nothing left to plant for this view. */ get idle(){return !this.todo.length&&this.under.idle}
  inTile(key:string){const L=this.lots.get(key);if(!L)return[];this.plant(L);return L.all.filter(w=>w.k!=='thicket')}
  remove(key:string){const L=this.lots.get(key);if(!L)return;L.mesh?.geometry.dispose();L.mesh?.removeFromParent();L.shade?.removeFromParent();this.lots.delete(key);this.stale=true;if(L.soil)this.under.changed(L.ox,L.oz)}
  update(cam:T.Vector3){uVeg.value.copy(cam);uFrame.value=(uFrame.value+1)%64;/* New tiles and undergrowth take turns. */const t0=performance.now(),turn=uFrame.value%2===1&&!this.under.idle,slice=this.todo.length>6?1.7:.8;while(!turn&&this.todo.length&&performance.now()-t0<slice){const L=this.lots.get(this.todo[0]);if(!L||(L.work??=this.planting(L)).next().done)this.todo.shift()}
    const busy=(turn||performance.now()-t0<.8||!this.todo.length)&&this.under.update(cam);if(!this.todo.length&&uFrame.value%3===0&&performance.now()-t0<.5)this.tidy(cam);const B=this.near;if(!this.stale&&this.last.distanceToSquared(cam)<.25)return;this.last.copy(cam);
    const i0=Math.floor(cam.x/20),j0=Math.floor(cam.z/20),k=i0+','+j0+','+Math.floor(cam.y/20);
    // Never on the same frame as the undergrowth's work, for up to eight frames.
    if((k!==this.at||this.stale)&&!(busy&&this.held++<8)){this.held=0;this.at=k;this.stale=false;const l:W[]=[],R=NEAR+39,n=Math.ceil(R/CELL),ci=Math.floor(cam.x/CELL),cj=Math.floor(cam.z/CELL);for(let a=ci-n;a<=ci+n;a++)for(let b=cj-n;b<=cj+n;b++)for(const w of this.lots.get((a>>3)+'_'+(b>>3))?.cells[(b&7)*8+(a&7)]??[])if(Math.hypot(w.x-cam.x,w.y-cam.y,w.z-cam.z)<NEAR/(1+SOON*Math.floor(w.r)/15)+39)l.push(w);if(l.length>this.cap){l.sort((a,b)=>Math.hypot(a.x-cam.x,a.z-cam.z)-Math.hypot(b.x-cam.x,b.z-cam.z));l.length=this.cap}
      // The margin is the longest way across a 20 m cube, so a tree is always here before its picture starts to go.
      // Trees that stay keep their slot, so nothing flickers.
      const now=new Set(l),slot:(W|undefined)[]=Array(this.cap);this.live.forEach((w,i)=>{if(w&&now.has(w)){slot[i]=w;now.delete(w)}});let f=0;for(const w of now){while(slot[f])f++;slot[f]=w;M.compose(P.set(w.x,w.y,w.z),Q.setFromEuler(E.set(0,-w.h,0)),S.set(w.sx,w.w,w.sx));if(w.k2){M.elements[4]+=w.k2*w.w*Math.cos(w.h);M.elements[6]+=w.k2*w.w*Math.sin(w.h)}C.set(w.c[0],w.c[1],w.c[2],w.r);for(const j of[0,1]){B.setMatrixAt(f*2+j,M);B.setColorAt(f*2+j,C as any)}this.state[f]=-1}
      for(let i=0;i<this.cap;i++)if(!slot[i]&&this.state[i]!==-2){B.setVisibleAt(i*2,false);B.setVisibleAt(i*2+1,false);this.state[i]=-2}this.live=slot as W[]}
    for(let i=0;i<this.cap;i++){const w=this.live[i];if(!w)continue;const d=Math.hypot(w.x-cam.x,w.y-cam.y,w.z-cam.z);let a=0,b=-1;if(d*(1+SOON*Math.floor(w.r)/15)>NEAR)a=-1;else if(d>D[1]+.7)a=2;else if(d>D[1]*(1-BAND)-.7){a=1;b=2}else if(d>D[0]+.7)a=1;else if(d>D[0]*(1-BAND)-.7){a=0;b=1}const s=(a+1)*8+b+1;if(this.state[i]===s)continue;this.state[i]=s;B.setVisibleAt(i*2,a>=0);if(a>=0)B.setGeometryIdAt(i*2,this.ids.get(w.k+w.v+a)!);B.setVisibleAt(i*2+1,b>=0);if(b>=0)B.setGeometryIdAt(i*2+1,this.ids.get(w.k+w.v+b)!)}}
}
/** Greens of forest trees, as shares of red, green and blue. */ const PAL=[[.70,.68,.66],[.94,.89,.88],[1.06,1.02,.90],[1.16,1.16,.96],[1.22,1.00,.86]];
const N=16,G=TILE/N;/** Smooth value of a tile's 16 by 16 grid. */ const smear=(A:Float32Array,x:number,z:number)=>{const u=clamp(x/G-.5,0,N-1.001),v=clamp(z/G-.5,0,N-1.001),i=u|0,j=v|0,f=u-i,g=v-j,o=j*N+i;return(A[o]*(1-f)+A[o+1]*f)*(1-g)+(A[o+N]*(1-f)+A[o+N+1]*f)*g};
const M=new T.Matrix4(),Q=new T.Quaternion(),E=new T.Euler(),P=new T.Vector3(),S=new T.Vector3(),C=new T.Vector4();
