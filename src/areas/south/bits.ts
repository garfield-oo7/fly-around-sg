import {shared} from '../../core/card';import * as T from 'three';
import {mat} from '../../core/materials';import {along,box,clamp,dist,inPoly,lerp,mulberry,offsetLine,segDist} from '../../core/geo';import {roadPaint} from '../../island/streetmat';
import {Site,type Ctx,type Model,type Pt,type V3} from '../../landmarks/util';
import raw from './data.json';
/* Parts the four southern shores share. A `Shore` works in island metres and writes into one model per place, so a whole beach costs a
   dozen draws however long it is. Headings: 0 = north, clockwise. */
interface Way{id:string;c:string;n?:string;s?:string;b?:number;l?:number;p:Pt[]}
export interface Place4{points:{k:string;n?:string;x:number;z:number}[];areas:{id:string;k:string;n?:string;p:Pt[]}[];ways:Way[];lines:{id:string;k:string;n?:string;b?:number;l?:number;p:Pt[]}[]}
export const MAP=raw as unknown as Record<'ecp'|'sentosa'|'harbour'|'labrador',Place4>;
export const shape=(m:Place4,id:string)=>{const a=m.areas.find(q=>q.id===id);if(!a)throw new Error('no shape '+id);return a.p};
export const way=(m:Place4,id:string)=>{const a=[...m.ways,...m.lines].find(q=>q.id===id);if(!a)throw new Error('no way '+id);return a.p};

/** Railing infill drawn in the shader: uv in metres, pane = spacing, bar width, 0 upright bars or 1 level wires. Far off the bars thin into a screen of the same density. */
export const bars=new T.MeshStandardMaterial({vertexColors:true,roughness:.6,metalness:0,side:T.DoubleSide});bars.name='bars';bars.userData.pane=true;
bars.onBeforeCompile=s=>{s.vertexShader=s.vertexShader.replace('#include <common>','#include <common>\nattribute vec4 pane;varying vec2 vQ;varying vec4 vP;').replace('#include <begin_vertex>','#include <begin_vertex>\nvQ=uv;vP=pane;');
  s.fragmentShader=s.fragmentShader.replace('#include <common>','#include <common>\nvarying vec2 vQ;varying vec4 vP;').replace('#include <color_fragment>',`#include <color_fragment>
{float q=mix(vQ.x,vQ.y,step(.5,vP.z))/vP.x,fw=max(fwidth(q),1e-5),h=vP.y/vP.x*.5,d=abs(fract(q)-.5),on=mix(clamp((h-d)/fw+.5,0.,1.),h*2.,smoothstep(.35,.9,fw));if(on<fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))))+.02)discard;}`)};bars.customProgramCacheKey=()=>'sg-bars';
/** A canvas texture of rope net and planks would alias; rope sides use the same shader with wide spacing. */
const paint=roadPaint();
/** Quarried stone: a block cut by a dozen planes, its edges worn round and its faces chipped. Three blocks, no two alike once turned and stretched.
    Normals come from the shape itself and not the mesh, so 320 triangles carry the chips. */
const stones:T.BufferGeometry[]=[],GRANITE=new T.Color(0xc3c4c2);
const boulders=()=>{if(stones.length)return stones;for(let v=0;v<3;v++){const r=mulberry(77+v*31),N:[T.Vector3,number][]=[];
    for(let i=0;i<13;i++){const y=1-(i+.5)/6.5,a=i*2.39996+r()*.7,q=Math.sqrt(1-y*y);N.push([new T.Vector3(Math.cos(a)*q,y,Math.sin(a)*q).normalize(),.68+.26*r()])}
    const W=Array.from({length:9},(_,i)=>{const k=2.2*Math.pow(1.42,i);return[(r()-.5)*2*k,(r()-.5)*2*k,(r()-.5)*2*k,r()*6.3,.045/Math.pow(1.25,i)]});
    const R=(d:T.Vector3)=>{let t=0;for(const[n,h]of N){const c=n.dot(d);if(c>0)t+=Math.pow(c/h,16)}let q=Math.pow(t,-1/16);for(const w of W)q+=Math.sin(d.x*w[0]+d.y*w[1]+d.z*w[2]+w[3])*w[4];return q};
    const g=new T.IcosahedronGeometry(1,3),p=g.attributes.position,n=g.attributes.normal,col=new Float32Array(p.count*3),d=new T.Vector3(),u=new T.Vector3(),w=new T.Vector3(),A=new T.Vector3(),B=new T.Vector3();
    for(let i=0;i<p.count;i++){d.fromBufferAttribute(p,i).normalize();const q=R(d);u.set(Math.abs(d.y)<.9?0:1,Math.abs(d.y)<.9?1:0,0).cross(d).normalize();w.crossVectors(d,u);const e=.05,at=(o:T.Vector3,k:T.Vector3)=>{o.copy(d).addScaledVector(k,e).normalize();return o.multiplyScalar(R(o))};const c=d.clone().multiplyScalar(q);at(A,u).sub(c);at(B,w).sub(c);A.cross(B).normalize();p.setXYZ(i,c.x,c.y,c.z);n.setXYZ(i,A.x,A.y,A.z);
      const k=.94+.5*(q-.82)+.08*Math.sin(d.x*5+d.y*7+v);col.set([k,k*.995,k*.98],i*3)}
    g.deleteAttribute('uv');g.setAttribute('color',new T.BufferAttribute(col,3));stones.push(shared(g))}return stones};
export interface Rail{h?:number;color?:number;gap?:number;bar?:number;post?:number;level?:boolean;top?:number;solid?:boolean;mat?:'metal'|'plastic'|'timber'}
type Yf=number|((x:number,z:number)=>number);
/** Draws near-alike materials as one, since each one kept is another draw call. */
const fold=(m:Model,to:Record<string,'plastic'|'concrete'|'timber'>)=>{const add=m.add.bind(m);m.add=(g,k,c,at)=>add(g,typeof k==='string'?to[k]??k:k,c,at)};
export class Shore{
  s:Site;a:Model;n:Model;private rocks:{m:T.Matrix4;c:T.Color}[]=[];r:()=>number;
  constructor(public c:Ctx,public x:number,public z:number,seed:number,cut=700){this.s=new Site(c,x,z,0,cut,0);this.a=this.s.all;this.n=this.s.near;this.r=c.rand(seed);fold(this.a,{metal:'plastic',plaster:'concrete',tile:'concrete'});fold(this.n,{metal:'plastic',plaster:'plastic',tile:'concrete',rock:'concrete',rope:'timber',granite:'concrete'})}
  L=(p:Pt):Pt=>[p[0]-this.x,p[1]-this.z];P=(x:number,y:number,z:number):V3=>[x-this.x,y,z-this.z];
  g(x:number,z:number){return this.c.ground(x,z)}
  shore(x:number,z:number){return (this.c.kit.veg as any).c.ground.shore(x,z) as number}
  private y(f:Yf|undefined,x:number,z:number){return f===undefined?this.g(x,z):typeof f==='number'?f:f(x,z)}
  // ---- stone ----
  rock(x:number,y:number,z:number,size:number,tint=0x8f8a80,flat=.75){const r=this.r,q=new T.Quaternion().setFromEuler(new T.Euler(r()*6.3,r()*6.3,r()*6.3)),k=.8+.4*r();this.rocks.push({m:new T.Matrix4().compose(new T.Vector3(...this.P(x,y,z)),q,new T.Vector3(size*(.8+.45*r()),size*flat*(.8+.4*r()),size*(.8+.45*r()))),c:new T.Color(tint).lerp(GRANITE,.6).multiplyScalar(k)})}
  /** A heap of armour stone filling a ring, highest along its middle. */
  heap(p:Pt[],o:{top?:number;size?:number;tint?:number;foot?:number}={}){const b=box(p),S=o.size??1.5,st=S*.98,top=o.top??2,foot=o.foot??-.5,edge=(x:number,z:number)=>{let d=1e9;for(let i=0;i<p.length;i++)d=Math.min(d,segDist(x,z,p[i],p[(i+1)%p.length]));return d};let W=0;const at:[number,number,number][]=[];
    for(let z=b.z0,k=0;z<=b.z1;z+=st*.87,k++)for(let x=b.x0+(k&1?st/2:0);x<=b.x1;x+=st){const X=x+(this.r()-.5)*st*.7,Z=z+(this.r()-.5)*st*.7;if(!inPoly(X,Z,p))continue;const d=edge(X,Z);W=Math.max(W,d);at.push([X,Z,d])}
    for(const[x,z,d]of at)this.rock(x,lerp(foot,top-S*.45,Math.pow(clamp(d/(W*.72),0,1),.7))+(this.r()-.5)*.35,z,S*(.52+.28*this.r()),this.r()<.12?0x77695a:o.tint);return this}
  /** Stones along a line, `w` wide, from `y1` at its left edge down to `y0` at its right. */
  riprap(line:Pt[],w:number,y1:number,y0:number,size=1.1,tint=0x8a867c){for(const q of along(line,size*.95))for(let u=size*.3;u<w;u+=size*.95){const o=u+(this.r()-.5)*size*.5,a=q.h+Math.PI/2+(this.r()-.5)*.1;this.rock(q.x+Math.sin(a)*o,lerp(y1,y0,o/w)-size*.12+(this.r()-.5)*.25,q.z-Math.cos(a)*o,size*(.5+.3*this.r()),tint)}}
  // ---- decks and rails ----
  /** Boards or slab along a line, on beams and piles, and a floor to walk on. */
  deck(line:Pt[],w:number,y:Yf,o:{mat?:'timber'|'concrete';color?:number;thick?:number;piles?:number;pile?:number;pileColor?:number;beam?:number;walk?:boolean;foot?:(x:number,z:number)=>number}={}){const m=o.mat??'timber',t=o.thick??.16,c=o.color??0x8a7355,lf=offsetLine(line,-w/2),rt=offsetLine(line,w/2),ys=line.map(p=>this.y(y,p[0],p[1]));
    const g=new T.BufferGeometry(),p:number[]=[],Q=(a:V3,b:V3,c:V3,d:V3)=>p.push(...a,...b,...c,...a,...c,...d);for(let i=1;i<line.length;i++){const A=this.P(lf[i-1][0],ys[i-1],lf[i-1][1]),B=this.P(rt[i-1][0],ys[i-1],rt[i-1][1]),C=this.P(rt[i][0],ys[i],rt[i][1]),D=this.P(lf[i][0],ys[i],lf[i][1]),dn=(v:V3):V3=>[v[0],v[1]-t,v[2]];Q(A,B,C,D);Q(dn(D),dn(C),dn(B),dn(A));Q(dn(A),A,D,dn(D));Q(B,dn(B),dn(C),C);if(i===1)Q(dn(B),B,A,dn(A));if(i===line.length-1)Q(dn(D),D,C,dn(C))}
    g.setAttribute('position',new T.Float32BufferAttribute(p,3));this.a.add(g,m,c);if(o.walk!==false)this.c.world.addStrip(line,w,ys);
    if(o.beam){for(const e of[lf,rt]){const q=e===lf?offsetLine(line,-w/2+.35):offsetLine(line,w/2-.35);for(let i=1;i<line.length;i++)this.a.beam(this.P(q[i-1][0],ys[i-1]-t-o.beam/2,q[i-1][1]),this.P(q[i][0],ys[i]-t-o.beam/2,q[i][1]),.3,o.beam,m==='timber'?'timber':'concrete',o.pileColor??0x77736a)}}
    if(o.piles)for(const q of along(line,o.piles,o.piles/2)){const yy=this.at(line,ys,q.d),n=w>5?3:2,cx=Math.cos(q.h),cz=Math.sin(q.h),r=o.pile??.18;this.a.beam(this.P(q.x-cx*w*.47,yy-t-(o.beam??0)-.12,q.z-cz*w*.47),this.P(q.x+cx*w*.47,yy-t-(o.beam??0)-.12,q.z+cz*w*.47),r*2.2,.3,m==='timber'?'timber':'concrete',o.pileColor??0x77736a);for(let i=0;i<n;i++){const u=(i/(n-1)-.5)*w*.78,x=q.x+cx*u,z=q.z+cz*u,f=o.foot?o.foot(x,z):Math.min(-2.2,this.shore(x,z)<0?-2.2:this.g(x,z)-.5),top=yy-t-(o.beam??0)-.2;if(f>top-.1)continue;this.a.bar(this.P(x,f,z),this.P(x,top,z),r,m==='timber'?'timber':'concrete',o.pileColor??0x77736a,7)}}return ys}
  private at(line:Pt[],ys:number[],d:number){let s=0;for(let i=1;i<line.length;i++){const l=dist(line[i-1],line[i]);if(d<=s+l)return lerp(ys[i-1],ys[i],(d-s)/l);s+=l}return ys[ys.length-1]}
  /** Railing along a line. Stops feet unless `solid` is false. */
  rail(line:Pt[],y:Yf|undefined,o:Rail={}){const h=o.h??1.1,c=o.color??0xc9ccca,ps=o.post??2,M=o.mat??'plastic',tp=o.top??.05;for(let i=1;i<line.length;i++){const a=line[i-1],b=line[i],l=dist(a,b);if(l<.05)continue;const n=Math.max(1,Math.round(l/(typeof y==='number'?1e4:8)));for(let k=0;k<n;k++){const p:Pt=[lerp(a[0],b[0],k/n),lerp(a[1],b[1],k/n)],q:Pt=[lerp(a[0],b[0],(k+1)/n),lerp(a[1],b[1],(k+1)/n)],y0=this.y(y,...p),y1=this.y(y,...q),A=this.P(p[0],y0,p[1]),B=this.P(q[0],y1,q[1]),up=(v:V3,d:number):V3=>[v[0],v[1]+d,v[2]];
        this.a.beam(up(A,h),up(B,h),tp*1.5,tp,M,c);this.a.beam(up(A,.12),up(B,.12),tp*.8,tp*.8,M,c);const L=l/n,g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute([...up(A,.12),...up(B,.12),...up(B,h),...up(A,.12),...up(B,h),...up(A,h)],3));g.setAttribute('uv',new T.Float32BufferAttribute([0,0,L,0,L,h-.12,0,0,L,h-.12,0,h-.12],2));if(o.gap!==0)this.a.add(g,bars,c,{pane:[o.gap??.12,o.bar??.022,o.level?1:0,0]})}
      const m=Math.max(1,Math.round(l/ps));for(let k=i===1?0:1;k<=m;k++){const x=lerp(a[0],b[0],k/m),z=lerp(a[1],b[1],k/m),yy=this.y(y,x,z);const e=this.P(x,yy,z);this.a.box(tp*1.3,h,tp*1.3,M,c,{x:e[0],y:yy,z:e[2],skip:'y',ry:-Math.atan2(b[0]-a[0],-(b[1]-a[1]))})}
      if(o.solid!==false){const y0=Math.min(this.y(y,...a),this.y(y,...b)),y1=Math.max(this.y(y,...a),this.y(y,...b));this.c.world.addRail([a,b],y0-.3,y1+h)}}}
  /** Board joints across a deck: thin dark strips, one flat face each. */
  boards(line:Pt[],w:number,step:number,b:number,y:Yf,color:number){const p:number[]=[];for(const q of along(line,step)){const cs=Math.cos(q.h),sn=Math.sin(q.h),yy=this.y(y,q.x,q.z)+.012,f=(u:number,v:number)=>this.P(q.x+cs*u+sn*v,yy,q.z+sn*u-cs*v),A=f(-w/2,-b/2),B=f(w/2,-b/2),C=f(w/2,b/2),D=f(-w/2,b/2);p.push(...A,...B,...C,...A,...C,...D)}const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(p,3));this.n.add(g,'timber',color)}
  // ---- furniture ----
  private f(x:number,z:number,h:number,y:number){const s=Math.sin(h),k=Math.cos(h);return(u:number,t:number,v:number):V3=>this.P(x+k*u+s*v,y+t,z+s*u-k*v)}
  /** Tall road-style lamp with one arm along its heading. */
  lamp(x:number,z:number,h:number,o:{y?:number;H?:number;arm?:number;color?:number;glow?:number;head?:'arm'|'ball'}={}){const y=o.y??this.g(x,z),H=o.H??7.5,q=this.f(x,z,h,y),c=o.color??0x9b9fa1,arm=o.arm??1.3;this.a.bar(q(0,0,0),q(0,H,0),.075,'plaster',c,7,.045);this.n.bar(q(0,0,0),q(0,.5,0),.11,'plaster',c,8);
    if(o.head==='ball'){const e=q(0,H,0);this.a.cyl(.16,.2,.34,'emissive',0xffdfae,{x:e[0],y:e[1],z:e[2]},10);this.a.cyl(.3,.05,.12,'metal',c,{x:e[0],y:e[1]+.34,z:e[2]},12)}else{this.n.bar(q(0,H-.05,0),q(0,H+.22,arm),.03,'plaster',c,5);const e=q(0,H+.18,arm);this.a.box(.24,.1,.62,'metal',0x7c8183,{x:e[0],y:e[1],z:e[2],ry:-h});this.a.box(.18,.03,.5,'emissive',0xffd9a0,{x:e[0],y:e[1]-.03,z:e[2],ry:-h})}
    this.c.world.addPost(x,z,.1,y-1,y+H);const p=q(0,0,o.head==='ball'?0:arm);this.c.kit.props.pool(p[0]+this.x,p[2]+this.z,o.glow??9,0xffd6a0,1)}
  /** Slab bench, no back. */
  bench(x:number,z:number,h:number,o:{y?:number;back?:boolean;stone?:boolean}={}){const y=o.y??this.g(x,z),q=this.f(x,z,h,y),B=(u:number,t:number,v:number,w:number,H:number,d:number,m:any,c:number,rx=0)=>{const e=q(u,t,v);this.n.box(w,H,d,m,c,{x:e[0],y:e[1],z:e[2],ry:-h,rx})};if(o.stone){B(0,.36,0,1.9,.11,.5,'concrete',0xbab4a6);for(const s of[-.62,.62])B(s,0,0,.2,.36,.42,'concrete',0xa29c90)}else{for(let i=0;i<4;i++)B(0,.42,-.17+i*.115,1.8,.04,.095,'timber',0x8d6b48);for(const s of[-.7,.7])B(s,0,0,.07,.42,.4,'plastic',0x747b7c);if(o.back)for(let i=0;i<3;i++)B(0,.56+i*.12,-.24-i*.03,1.8,.09,.03,'timber',0x8d6b48)}
    const a=q(-.9,0,0),b=q(.9,0,0);this.c.world.addWall([a[0]+this.x,a[2]+this.z],[b[0]+this.x,b[2]+this.z],y-.5,y+.5,false)}
  bin(x:number,z:number,h=0){const y=this.g(x,z),e=this.P(x,y,z);this.n.cyl(.24,.24,.82,'plastic',0x2f6b3c,{x:e[0],y,z:e[2]},12);this.n.cyl(.27,.2,.16,'plastic',0x255730,{x:e[0],y:y+.82,z:e[2]},12);void h;this.c.world.addPost(x,z,.27,y-1,y+1)}
  /** The slab, furniture and walking surface share the high edge of the site.
   * On a steep hillside carry the slab on piers instead of a storey of concrete. */
  private pad(x:number,z:number,h:number,w:number,d:number,col:number,offset=0){
    const q=this.f(x,z,h,0),corners=[[-1,-1],[1,-1],[1,1],[-1,1]];
    const at=(u:number,v:number):Pt=>{const p=q(offset+u,0,v);return[p[0]+this.x,p[2]+this.z]};
    const outline=corners.map(([i,j])=>at(i*w/2,j*d/2));
    const ground=outline.map(p=>this.g(...p)),top=Math.max(...ground,this.g(x,z))+.08;
    const base=Math.min(...ground)-.15,piers=top-base>1.6,bottom=piers?top-.25:base;
    const [u,,v]=q(offset,0,0);
    this.a.box(w,top-bottom,d,'concrete',col,{x:u,y:bottom,z:v,ry:-h});
    if(piers)for(const [i,j] of corners){
      const [X,Z]=at(i*(w/2-.55),j*(d/2-.55)),foot=this.g(X,Z)-.4;
      this.a.box(.36,top-foot,.36,'concrete',col,{x:X-this.x,y:foot,z:Z-this.z,ry:-h});
      this.c.world.addPost(X,Z,.22,foot,bottom)
    }
    this.c.world.addSurface(outline,top);
    return top
  }
  /** Park hut: four posts, a deep hipped roof on beams, benches round a slab. */
  hut(x:number,z:number,h:number,o:{w?:number;d?:number;roof?:number;post?:number;H?:number}={}){
    const W=o.w??4.6,D=o.d??4.6,y=this.pad(x,z,h,W+.5,D+.5,0xaaa59a),q=this.f(x,z,h,y),H=o.H??2.6,c=o.roof??0x7d4a35;
    for(const[a,b]of[[-1,-1],[1,-1],[1,1],[-1,1]]){const p=q(a*(W/2-.3),0,b*(D/2-.3));this.a.box(.2,H,.2,'timber',o.post??0x6b4d35,{x:p[0],y,z:p[2],ry:-h});this.c.world.addPost(p[0]+this.x,p[2]+this.z,.16,y-1,y+H);this.n.bar(q(a*(W/2-.3),H-.7,b*(D/2-.3)),q(a*(W/2-1),H,b*(D/2-.3)),.05,'timber',0x6b4d35,4)}
    for(const s of[-1,1]){this.a.beam(q(-W/2,H,s*(D/2-.3)),q(W/2,H,s*(D/2-.3)),.14,.22,'timber',0x5f4430);this.n.beam(q(s*(W/2-.3),H,-D/2),q(s*(W/2-.3),H,D/2),.14,.22,'timber',0x5f4430)}
    const e=.75,a=W/2+e,b=D/2+e,r=Math.max(0,(W-D)/2),R=1.55,lo=H-.05,T4:[V3,V3,V3,V3][]=[[q(-a,lo,b),q(-r,lo+R,0),q(r,lo+R,0),q(a,lo,b)],[q(a,lo,-b),q(r,lo+R,0),q(-r,lo+R,0),q(-a,lo,-b)],[q(a,lo,b),q(r,lo+R,0),q(r,lo+R,0),q(a,lo,-b)],[q(-a,lo,-b),q(-r,lo+R,0),q(-r,lo+R,0),q(-a,lo,b)]];
    for(const[A,B,C,Dd]of T4){this.a.tri(A,C,B,'tile',c);this.a.tri(A,Dd,C,'tile',c);this.n.tri(A,B,C,'timber',0x4c3726);this.n.tri(A,C,Dd,'timber',0x4c3726);this.n.beam(A,Dd,.06,.16,'timber',0x4c3626)}
    for(const s of[-1,1]){const p=q(s*(W/2-.75),.4,0);this.n.box(.42,.07,D-1.6,'timber',0x8a6a49,{x:p[0],y:p[1],z:p[2],ry:-h});for(const t of[-1,1]){const u=q(s*(W/2-.75),0,t*(D/2-1.1));this.n.box(.36,.4,.12,'concrete',0x9c978b,{x:u[0],y:u[1],z:u[2],ry:-h})}}
    if(W>4){const p=q(0,.68,0);this.n.box(.8,.07,1.7,'concrete',0xb4aea2,{x:p[0],y:p[1],z:p[2],ry:-h});const u=q(0,0,0);this.n.box(.3,.68,.7,'concrete',0x9c978b,{x:u[0],y:u[1],z:u[2],ry:-h})}
  }
  /** Barbecue pit: U of concrete, black grill, a slab table with two benches beside it. */
  pit(x:number,z:number,h:number){
    const y=this.pad(x,z,h,5.4,3.2,0xa39e92,.9),q=this.f(x,z,h,y);
    const B=(u:number,t:number,v:number,w:number,H:number,d:number,m:any,c:number)=>{const e=q(u,t,v);this.n.box(w,H,d,m,c,{x:e[0],y:e[1],z:e[2],ry:-h})};
    for(const s of[-.62,.62])B(s-1,0,0,.16,.8,.95,'concrete',0xb2ab9d);B(-1,0,.4,1.24,.8,.14,'concrete',0xb2ab9d);B(-1,.62,-.05,1.08,.05,.76,'rock',0x181614);B(-1,.76,-.05,1.0,.02,.7,'metal',0x2a2725);B(-1,0,-.95,.9,.075,.6,'rock',0x1d1a17);
    B(1.7,.7,0,1.9,.08,.85,'concrete',0xbab4a6);B(1.7,0,0,.3,.7,.5,'concrete',0x9f998d);for(const s of[-1,1]){B(1.7,.4,s*.8,1.8,.07,.34,'concrete',0xb2ac9f);B(1.7,0,s*.8,1.2,.4,.16,'concrete',0x9f998d)}
    for(const[u,v,w,d]of[[-1,.05,1.4,1],[1.7,0,1.9,1.9]] as number[][]){const p=[[-1,-1],[1,-1],[1,1],[-1,1]].map(([i,j])=>{const e=q(u+i*w/2,0,v+j*d/2);return[e[0]+this.x,e[2]+this.z] as Pt});this.c.world.addPoly(p,y-1,y+.8,false)}}
  /** Bleached trunk or branch washed up on the sand. */
  drift(x:number,z:number,len:number,h:number){const y=this.g(x,z),q=this.f(x,z,h,y),r=.05+len*.028,b=(this.r()-.5)*.5;this.n.bar(q(-len/2,r*.6,0),q(0,r*.8,b),r*.75,'timber',0xa89a86,7,r);this.n.bar(q(0,r*.8,b),q(len/2,r*1.6,b*.2),r,'timber',0xa09280,7,r*.35);for(let i=0;i<3;i++){const u=(this.r()-.2)*len*.4;this.n.bar(q(u,r,b*.6),q(u+len*.12,r+len*(.1+.12*this.r()),b+(this.r()-.5)*len*.3),r*.35,'timber',0x9a8c79,5,r*.1)}}
  /** Paint on the ground, following it. */
  stripe(line:Pt[],w:number,color:number,o:{dash?:number;gap?:number;off?:number;y?:Yf;lift?:number}={}){const l=o.off?offsetLine(line,o.off):line,st=o.dash?o.dash+(o.gap??o.dash):3,p:number[]=[],lift=o.lift??.035;for(const q of along(l,st)){const L=o.dash??st,k=Math.max(1,Math.ceil(L/2.5));for(let i=0;i<k;i++){const cs=Math.cos(q.h)*w/2,sn=Math.sin(q.h)*w/2,u=i*L/k,v=(i+1)*L/k,A=[q.x+Math.sin(q.h)*u,q.z-Math.cos(q.h)*u],B=[q.x+Math.sin(q.h)*v,q.z-Math.cos(q.h)*v],pt=(a:number[],s:number)=>this.P(a[0]+cs*s,this.y(o.y,a[0]+cs*s,a[1]+sn*s)+lift,a[1]+sn*s);const a=pt(A,-1),b=pt(A,1),c=pt(B,1),d=pt(B,-1);p.push(...a,...b,...c,...a,...c,...d)}}if(!p.length)return;const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(p,3));this.n.add(g,paint,color)}
  /** Upright notice board on two posts. Plain words only. */
  board(x:number,z:number,h:number,title:string,o:{w?:number;H?:number;back?:number;color?:number;size?:number}={}){const y=this.g(x,z),q=this.f(x,z,h,y),W=o.w??1.5,H=o.H??1.0;for(const s of[-1,1])this.n.bar(q(s*W*.42,0,0),q(s*W*.42,1.0+H,0),.04,'metal',0x565b5d,6);const e=q(0,.95,0);this.n.box(W,H,.07,'metal',o.back??0x3d5a45,{x:e[0],y:e[1],z:e[2],ry:-h});const p=q(0,.95+H*.68,.06);if(title)this.c.kit.signs.text(title,{x:p[0]+this.x,y:p[1],z:p[2]+this.z,h,size:o.size??.14,maxW:W-.2,color:o.color??0xf1efe6,font:'sans'});this.c.world.addWall([q(-W/2,0,0)[0]+this.x,q(-W/2,0,0)[2]+this.z],[q(W/2,0,0)[0]+this.x,q(W/2,0,0)[2]+this.z],y-1,y+2,false)}
  palm(x:number,z:number,h:number,o:{lean?:number;to?:number;y?:number;kind?:'coconut'|'royalpalm'|'fanpalm'}={}){this.c.kit.veg.add(o.kind??'coconut',x,z,{h,y:o.y,heading:o.to})}
  done(){boulders().forEach((g,v)=>{const own=this.rocks.filter((_,i)=>i%3===v);if(!own.length)return;const m=new T.InstancedMesh(g,mat('rock'),own.length);own.forEach((r,i)=>{m.setMatrixAt(i,r.m);m.setColorAt(i,r.c)});m.castShadow=m.receiveShadow=true;m.name='boulders';m.computeBoundingSphere();this.s.group.add(m)});this.s.done()}
}
/** Points where the land meets the tide along a line of probes: walks from `inland` towards the sea and stops at `d` metres from the water. */
export function tide(S:Shore,line:Pt[],step:number,d:number,reach=90):{x:number;z:number;h:number}[]{const out:{x:number;z:number;h:number}[]=[];for(const q of along(line,step)){const a=q.h+Math.PI/2;for(let u=-reach;u<reach;u+=1){const x=q.x+Math.sin(a)*u,z=q.z-Math.cos(a)*u;if(S.shore(x,z)<=d&&S.shore(x-Math.sin(a)*2,z+Math.cos(a)*2)>d){out.push({x,z,h:a});break}}}return out}
export type {Ctx,Pt,V3};
