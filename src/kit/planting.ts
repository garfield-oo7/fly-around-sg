import * as T from 'three';
import {inPoly,mulberry} from '../core/geo';import {LEVEL} from '../core/level';
import {KINDS,plantGeometry} from './plantgeo';import {BAND,Blades,LOW_LOD,UNDER,material} from './vegetation';import {SOIL,type Soil} from './soil';
/* Everything below the crowns that no map records: forest floor, beds along roads and walls, tree pits, reeds, fallen leaves, grass
   blades. It grows out of what the ground is made of (soil.ts) and the trees above, by fixed rules, so a place always looks the
   same. Only what is within `UNDER` metres exists. */
export interface Tree{k:string;x:number;y:number;z:number;w:number;sx:number;q:number}
interface P{k:string;v:number;x:number;y:number;z:number;h:number;s:number;t:number;c:[number,number,number];m?:T.Matrix4;/** One of those that close a bed. */bed?:boolean}
export interface Lookup{fits?:(p:P)=>boolean;soil:(x:number,z:number)=>number;/** Share of turf right at a point, 0 to 1. */ lawn:(x:number,z:number)=>number;height:(x:number,z:number)=>number;dense:(x:number,z:number)=>number;trees:(x:number,z:number)=>Tree[]}
/** How far the leaves of a full-sized plant reach from its foot, metres. */
const REACH:Record<string,number>={bracken:1.15,fern:1.3,heliconia:.75,shrub:.8,bougainvillea:.85,litter:1.2};
const CELL=16,CAP=LEVEL.plantCap,LOW=['bracken','shrub','fern','heliconia','bougainvillea','hedge','reed','sapling','litter','mulch','pit','tuft','clover'],D=[...LOW_LOD,UNDER];
const h2=(x:number,z:number)=>{let h=Math.imul(x|0,374761393)+Math.imul(z|0,668265263)|0;h=Math.imul(h^h>>>13,1274126177);return((h^h>>>16)>>>0)/4294967296};
/** Beds of one kind run on for a stretch, then change. */
const patch=(x:number,z:number,s:number,o=0)=>h2(Math.floor(x/s+.35*Math.sin(z/s*2.1))+o,Math.floor(z/s+.35*Math.sin(x/s*1.7))-o);
export class Planting{
  /** Leave a little overhang at the edge. The trail index includes a metre on each side. */
  static trailReach(p:P){
    if(p.k==='litter'||p.k==='tuft'||p.k==='clover')return 0;
    return Math.min(1,(REACH[p.k]??.5)*p.s*.72)
  }
  group=new T.Group();private mesh:T.BatchedMesh;private ids=new Map<string,number>();private cells=new Map<string,P[]>();private live:(P|undefined)[]=[];private state=new Int16Array(CAP).fill(-2);private at='';private queue:[number,number][]=[];private blades:Blades;private last=new T.Vector3(1e9,0,0);private dirty=false;private due=false;private grown=0;
  constructor(private L:Lookup){let nv=0,ni=0;const gs:[string,T.BufferGeometry][]=[];for(const k of LOW)for(let v=0;v<KINDS[k].n;v++)for(let l=0;l<3;l++){const g=plantGeometry(k,v,l);nv+=g.attributes.position.count;ni+=g.index!.count;gs.push([k+v+l,g])}
    const{m}=material(true),B=this.mesh=new T.BatchedMesh(CAP*2,nv,ni,m);B.receiveShadow=true;B.frustumCulled=false;B.name='undergrowth';B.renderOrder=-2;B.userData.noMirror=true;for(const[k,g]of gs)this.ids.set(k,B.addGeometry(g));const f=this.ids.values().next().value!;for(let i=0;i<CAP*2;i++){const id=B.addInstance(f);B.setVisibleAt(id,false);B.setColorAt(id,new T.Vector4(1,1,1,0) as any)}
    const all:[number,number][]=[[-1e6,-1e6],[1e6,-1e6],[1e6,1e6],[-1e6,1e6]];this.blades=new Blades([{poly:all,density:1,h:.075,b:{x0:-1e6,z0:-1e6,x1:1e6,z1:1e6}}],(x,z)=>L.soil(x,z)===SOIL.grass&&L.lawn(x,z)>.66&&L.dense(x,z)<.35,L.height);this.group.add(B,this.blades.mesh);void inPoly}
  /** A tile's ground or trees came or went. */
  changed(ox:number,oz:number){for(const k of[...this.cells.keys()]){const[a,b]=k.split(',').map(Number);if(a*CELL>=ox-CELL*2&&a*CELL<ox+512+CELL&&b*CELL>=oz-CELL*2&&b*CELL<oz+512+CELL)this.cells.delete(k)}this.blades.clearBox(ox,oz,512);this.at=''}
  private grow(ci:number,cj:number):P[]{const o:P[]=[],{soil,height,dense,trees}=this.L,x0=ci*CELL,z0=cj*CELL,r=mulberry(ci*7919^cj*104729^0x5f3);
    const put=(k:string,x:number,z:number,s:number,l=1,h=r()*6.283,t=1,v=r()*97|0)=>{const y=r()-.5;
      // Whatever spreads is cut back from the road: it stands further in, and smaller where there is no room.
      const w=REACH[k];if(w&&soil(x,z)!==SOIL.asphalt){const by=()=>{let a=0,b=0;for(let i=0;i<8;i++){const c=Math.cos(i*.785),e=Math.sin(i*.785);if(soil(x+c*w*s,z+e*w*s)===SOIL.asphalt){a-=c;b-=e}}return[a,b,Math.hypot(a,b)]},q=by();if(q[2]>0){const X=x+q[0]/q[2]*w*s*.7,Z=z+q[1]/q[2]*w*s*.7;if(soil(X,Z)===SOIL.grass){x=X;z=Z}const e=by();if(e[2]>0||e[0]||e[1])s*=.55}}o.push({k,v:v%KINDS[k].n,x,y:height(x,z)-.01,z,h,s,t,c:[l*(1+y*.16),l,l*(1-y*.12)]})};
    const mid=dense(x0+8,z0+8),n=mid>.3?9:8,st=CELL/n;
    for(let a=0;a<n;a++)for(let b=0;b<n;b++){const x=x0+(a+r())*st,z=z0+(b+r())*st,q=r(),q2=r(),s=soil(x,z);if(s===SOIL.marsh){/* Banks of a stream and marshes are grown over from edge to edge: waist-high leafy mounds or rank grass that touch one another, in beds, with broad leaves standing out. The first plant of each spot is wide enough to close the bed from afar. */
        // By the river in Bishan-Ang Mo Kio Park it is mostly yam: dark leaves as big as plates, shoulder to shoulder.
        const bed=patch(x,z,11,3);if(bed<.76&&x>-2950&&x<-580&&z>-9200&&z<-7900){for(let i=0;i<5;i++){const X=i?x+r()*2-1:x,Z=i?z+r()*2-1:z;if(soil(X,Z)!==SOIL.marsh)continue;put(i?'heliconia':'shrub',X,Z,i?.46+.24*r():.85+.25*q2,i?.7:.78,undefined,i?1.6:1.6,i?undefined:0);if(i<2)o[o.length-1].bed=true}continue}
        const leafy=bed<.5;put(leafy?'shrub':'reed',x,z,leafy?.95+.35*q2:.85+.35*q2,leafy?1:1.04,undefined,leafy?1.35:1.8,leafy?(bed*40|0)%2:undefined);o[o.length-1].bed=true;
        for(let i=0;i<2;i++){const X=x+r()*2-1,Z=z+r()*2-1,big=r();if(soil(X,Z)===SOIL.marsh)put(leafy?big<.3?'heliconia':'reed':big<.1?'heliconia':big<.2?'bracken':'reed',X,Z,big<.3?.55+.2*q:.75+.35*q,1)}continue}
      /* Out of shallow water grow sedges in loose tufts, or broad leaves so close that the water only glints between them. Their feet stand on the bed. */
      if(s===SOIL.sedge){if(patch(x,z,6,17)<.62)for(let i=0;i<2;i++){const X=x+r()*1.4-.7,Z=z+r()*1.4-.7;if(soil(X,Z)===SOIL.sedge)put('reed',X,Z,.5+.4*r(),.86,undefined,.8+.5*r())}continue}
      if(s===SOIL.lilies){const open=patch(x,z,7,23)<.16;for(let i=0;i<(open?1:4);i++){const X=x+r()*2-1,Z=z+r()*2-1;if(soil(X,Z)!==SOIL.lilies)continue;put(i?'heliconia':'shrub',X,Z,i?.42+.16*r():.62+.2*q2,.88,undefined,i?1.15:1.5,i?undefined:0);if(i<2)o[o.length-1].bed=true}continue}
      if(s!==SOIL.grass&&s!==SOIL.water)continue;
      const e=1.5,near=[soil(x+e,z),soil(x-e,z),soil(x,z+e),soil(x,z-e)],has=(k:number)=>near.includes(k);
      if(s===SOIL.water){if((has(SOIL.grass)||has(SOIL.marsh))&&q<.5&&patch(x,z,26,3)<.6)put('reed',x,z,.8+.5*q2);continue}
      if(has(SOIL.water)){if(patch(x,z,26,3)<.6)put('reed',x,z,.75+.6*q2);continue}
      if(dense(x,z)>.3){ // Forest floor: ferns, young trees, gingers, and the leaves of years.
        if(q<.36)put('bracken',x,z,.8+.9*q2,.8);else if(q<.60)put('sapling',x,z,.45+.85*q2,.85);else if(q<.63)put('fern',x,z,.6+.5*q2,.75);else if(q<.80)put('shrub',x,z,.7+.9*q2,.8,undefined,1,q2>.5?0:1);else if(q<.90)put('mulch',x,z,1.2+.7*q2,.9,undefined,1,q2>.5?1:0);if(r()<.6)put('litter',x+r()-.5,z+r()-.5,1.2+.6*r(),.85);continue}
      const road=has(SOIL.asphalt),wall=has(SOIL.built),bed=patch(x,z,17,road?11:5);
      if((road?bed<.38:wall?bed<.62:false)&&q<.93){const kind=patch(x,z,17,29);if(kind<.5)put('shrub',x,z,.55+.3*q2,.95,undefined,1,kind*30|0);else if(kind<.80)put('bracken',x,z,.7+.3*q2,.95);else if(kind<.90)put('heliconia',x,z,.62+.25*q2);else put('bougainvillea',x,z,.5+.25*q2);continue}
      if(q<.004){put('shrub',x,z,.5+.5*q2);continue}
      // No lawn is even: rank tufts, clover, and bare earth where feet cut the corner.
      const rough=patch(x,z,7,41),edge=has(SOIL.path)||has(SOIL.paving);if(edge&&patch(x,z,5,53)<.3&&q<.8)put('mulch',x,z,.35+.45*q2,.9+.2*r(),undefined,1,2);else if(rough<.32&&q<.75)put('clover',x,z,.8+.7*q2,.52+.22*r());else if(rough<.55&&q<.42||q<.06)put('tuft',x,z,.6+.9*q2,.9+.2*r());else if(q>.965)put('litter',x,z,.8+.5*q2)}
    for(const t of trees(x0,z0)){if(t.x<x0||t.z<z0||t.x>=x0+CELL||t.z>=z0+CELL)continue;const s=soil(t.x,t.z),R=Math.max(.8,KINDS[t.k].post*t.sx*2.6);
      if(s===SOIL.grass){put('mulch',t.x,t.z,Math.min(2.2,R*1.25),1,undefined,1,(t.q*7|0)&1);if(dense(t.x,t.z)<.3){if(t.q<.42){const kind=t.q*53%1<.6?'bracken':'shrub',m=8+(t.q*31|0);for(let i=0;i<m;i++){const a=i/m*6.283+r()*.4,q=R*(.95+.55*r());if(soil(t.x+Math.cos(a)*q,t.z+Math.sin(a)*q)===SOIL.grass)put(kind,t.x+Math.cos(a)*q,t.z+Math.sin(a)*q,.45+.25*r(),.95)}}}}
      else if(s===SOIL.paving||s===SOIL.path||s===SOIL.asphalt)put('pit',t.x,t.z,Math.min(1.9,Math.max(1,R/.8)),1,Math.round(patch(t.x,t.z,60)*8)*.2);
      if(s!==SOIL.water&&s!==SOIL.built)for(let i=0;i<3;i++){const a=r()*6.283,q=R+r()*t.sx*3.4,X=t.x+Math.cos(a)*q,Z=t.z+Math.sin(a)*q,w=soil(X,Z);if(w!==SOIL.water&&w!==SOIL.built&&(w!==SOIL.asphalt||r()<.12)&&(w===SOIL.grass||r()<.6))put('litter',X,Z,w===SOIL.asphalt?.4+.3*r():.9+.6*r(),w===SOIL.grass?1:1.35)}}
    for(const p of o)this.place(p);const rank=new Map(o.map(p=>[p,p.bed?-1:r()*(p.k==='litter'?3:p.k==='sapling'||p.k==='shrub'?.6:p.k==='mulch'||p.k==='pit'?.4:1)]));
    // Test clearance after ranking. Skipping random draws would move other plants in this cell.
    const kept=this.L.fits?o.filter(this.L.fits):o;
    return kept.sort((a,b)=>rank.get(a)!-rank.get(b)!)}
  hedges(list:Float32Array,ox:number,oz:number){for(let n=0;n<list.length;n+=4){const x=ox+list[n],z=oz+list[n+1],k=Math.floor(x/CELL)+','+Math.floor(z/CELL);(this.rows.get(k)??this.rows.set(k,[]).get(k)!).push({k:'hedge',v:n>>2&1,x,y:this.L.height(x,z),z,h:list[n+2],s:list[n+3],t:.75/list[n+3],c:[1,1,1]})}}
  /** Hedges by cell. Cleared with `dropRows`. */ private rows=new Map<string,P[]>();
  dropRows(ox:number,oz:number){for(let a=0;a<32;a++)for(let b=0;b<32;b++)this.rows.delete((ox/CELL+a)+','+(oz/CELL+b))}
  /** Everything in reach has grown. */ get idle(){return !this.group.visible||!this.queue.length&&!this.dirty}
  /** True when this frame's time went on handing out slots. */
  update(cam:T.Vector3):boolean{const up=cam.y-this.L.height(cam.x,cam.z);this.group.visible=up<UNDER;if(up>=UNDER)return false;this.blades.update(cam);
    const ci=Math.floor(cam.x/CELL),cj=Math.floor(cam.z/CELL),at=ci+','+cj,n=Math.ceil(UNDER/CELL);
    if(at!==this.at){this.at=at;this.queue=[];for(let a=-n;a<=n;a++)for(let b=-n;b<=n;b++)if(!this.cells.has((ci+a)+','+(cj+b)))this.queue.push([ci+a,cj+b]);this.queue.sort((p,q)=>Math.hypot(p[0]-ci,p[1]-cj)-Math.hypot(q[0]-ci,q[1]-cj));this.dirty=true;if(this.cells.size>500)for(const k of[...this.cells.keys()].slice(0,250))this.cells.delete(k)}
    if(this.dirty&&(this.queue.length===0||this.due)){this.dirty=this.due=false;this.fill(ci,cj,n,cam);this.last.set(1e9,0,0);return true}
    const t0=performance.now(),many=this.queue.length,slice=many>40?1.5:.9;while(this.queue.length&&performance.now()-t0<slice){const[a,b]=this.queue.shift()!;this.cells.set(a+','+b,this.grow(a,b));this.dirty=true}
    // The slots are handed out on a later frame than the growing, now and then while the queue is long.
    if(many){this.due=(this.grown+=many-this.queue.length)>=12;if(this.due)this.grown=0}
    if(this.last.distanceToSquared(cam)<.2)return many>0;this.last.copy(cam);const B=this.mesh;
    for(let i=0;i<CAP;i++){const p=this.live[i];if(!p)continue;const d=Math.hypot(p.x-cam.x,p.y-cam.y,p.z-cam.z),g=.4;let a=2,b=-1;if(d>D[2]+g)a=-1;else if(d>D[1]+g)a=2;else if(d>D[1]*(1-BAND)-g){a=1;b=2}else if(d>D[0]+g)a=1;else if(d>D[0]*(1-BAND)-g){a=0;b=1}else a=0;const s=(a+1)*8+b+1;if(this.state[i]===s)continue;this.state[i]=s;B.setVisibleAt(i*2,a>=0);if(a>=0)B.setGeometryIdAt(i*2,this.ids.get(p.k+p.v+a)!);B.setVisibleAt(i*2+1,b>=0);if(b>=0)B.setGeometryIdAt(i*2+1,this.ids.get(p.k+p.v+b)!)}return many>0}
  private place(p:P){if(p.m)return p.m;const wide=p.s*p.t;Q.setFromEuler(E.set(0,-p.h,0));
      // What lies on the ground lies along its slope.
      if(p.k==='litter'||p.k==='mulch'||p.k==='pit'){const H=this.L.height;N.set(H(p.x-1,p.z)-H(p.x+1,p.z),2,H(p.x,p.z-1)-H(p.x,p.z+1)).normalize();Q.premultiply(Q2.setFromUnitVectors(UP,N))}
      return p.m=new T.Matrix4().compose(V.set(p.x,p.y,p.z),Q,W.set(wide,p.k==='mulch'?Math.min(1,p.s):p.s,p.k==='hedge'?1.02:p.s))}
  /** Hand the slots to the plants now in reach. Those that stay keep theirs. */
  private fill(ci:number,cj:number,n:number,cam:T.Vector3){const l:P[]=[],near:[number,number,number][]=[];for(let a=-n;a<=n;a++)for(let b=-n;b<=n;b++){const d=Math.hypot(Math.max((ci+a)*CELL-cam.x,0,cam.x-(ci+a+1)*CELL),Math.max((cj+b)*CELL-cam.z,0,cam.z-(cj+b+1)*CELL));if(d<=UNDER)near.push([d,ci+a,cj+b])}
    /* Nearest first: when there are more plants than slots, the far ones go without. */for(const[d,a,b]of near.sort((p,q)=>p[0]-q[0])){const k=a+','+b;const R=this.rows.get(k),S=this.cells.get(k);if(R)l.push(...R);
      // Thick undergrowth thins out with distance, the small things first.
      if(S){let whole=0;while(S[whole]?.bed)whole++;const m=Math.min(S.length,Math.max(34,whole,S.length*(d<4?1:d<14?whole?.85:.62:d<30?whole?.6:.3:.16)|0));for(let i=0;i<m;i++)l.push(S[i])}}if(l.length>CAP)l.length=CAP
    const B=this.mesh,now=new Set(l),slot:(P|undefined)[]=Array(CAP);for(let i=0;i<CAP;i++){const p=this.live[i];if(p&&now.has(p)){slot[i]=p;now.delete(p)}}let f=0,left=350;for(const p of now){if(!left--){this.dirty=true;break}while(slot[f])f++;slot[f]=p;M.copy(this.place(p));C.set(p.c[0],p.c[1],p.c[2],0);for(const j of[0,1]){B.setMatrixAt(f*2+j,M);B.setColorAt(f*2+j,C as any)}this.state[f]=-1}
    for(let i=0;i<CAP;i++)if(!slot[i]&&this.state[i]!==-2){B.setVisibleAt(i*2,false);B.setVisibleAt(i*2+1,false);this.state[i]=-2}this.live=slot}
}
const N=new T.Vector3(),UP=new T.Vector3(0,1,0),Q2=new T.Quaternion(),M=new T.Matrix4(),Q=new T.Quaternion(),E=new T.Euler(),V=new T.Vector3(),W=new T.Vector3(),C=new T.Vector4();
void SOIL;export type {Soil};
