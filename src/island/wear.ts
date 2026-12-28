import {Grade} from './grade';import type {Ground} from '../core/ground';import type {RoadDeck} from '../core/roads';
import * as T from 'three';
import type {Pt} from '../core/types';import type {Batcher} from '../core/batch';import type {RawTile} from './format';import type {RoadMask} from './roadmask';
import {F,HEAD} from './lanes';import {along,dir,offsetLine} from '../core/geo';
/* What traffic, rain and trees leave on a road: tracks polished by wheels with an oily line between them, rubber where cars brake and turn,
   repairs in the asphalt, and dirt with fallen leaves along the kerbs. One see-through layer per tile that only lightens or darkens what
   lies below it, so it needs no light of its own. Its pattern comes from the place in the world and never repeats. */
/** In the vertex colour: kind, then across the strip from 0 to 1, then strength. */
const LANE=.1,SKID=.3,KERB=.5,MEND=.7,WALL=.9,SPOT=.97,OIL=.83;
export const wearStub=new T.MeshBasicMaterial();wearStub.name='wear';
type Y=(x:number,z:number)=>number;
export class Wear{private p:number[]=[];private c:number[]=[];private grade:Grade;
  constructor(private m:RoadMask,private y:Y,g:Ground,decks:RoadDeck[],private ids?:Map<number,string>){
    this.grade=new Grade(this.p,this.c,y,g,decks)
  }
  private quad(q:number[][],c:number[][],id?:string){this.grade.quad(q,c,c[0][0]===WALL,id)}
  private at(x:number,z:number){return [x,0,z]}
  /** The wheel tracks along every lane of `lanes.ts`, stronger towards a stop line. */
  lanes(A:Float32Array){const ends:{x:number;z:number;h:number;id?:string}[]=[],starts:typeof ends=[];for(let o=0;o<A.length;){const n=A[o],q=o+HEAD,speed=A[o+F.speed],stop=A[o+F.stop]>0,rail=A[o+F.sort]>0;const P=(i:number)=>[A[q+i*3],A[q+i*3+1],A[q+i*3+2]];o=q+n*3;if(rail||n<2)continue;
      const a=P(0),b=P(n-1),id=this.ids?.get(q-HEAD);starts.push({id,x:a[0],z:a[2],h:Math.atan2(P(1)[0]-a[0],-(P(1)[2]-a[2]))});ends.push({id,x:b[0],z:b[2],h:Math.atan2(b[0]-P(n-2)[0],-(b[2]-P(n-2)[2]))});
      const base=speed>17?.5:speed>11.5?.46:speed>9?.36:.22,R:number[][][]=[],C:number[][][]=[];let L=0;const len:number[]=[0];for(let i=1;i<n;i++)len.push(L+=Math.hypot(P(i)[0]-P(i-1)[0],P(i)[2]-P(i-1)[2]));
      /* Fades in and out at both ends, so no edge shows where the lane line stops at a junction. */const cuts=[0,Math.min(3,L*.3)];for(let i=1;i<n-1;i++)if(len[i]-cuts[cuts.length-1]>=3.5&&L-len[i]>5)cuts.push(len[i]);cuts.push(Math.max(L-3,L*.7),L);let i=0;for(const d of cuts){while(i<n-2&&len[i+1]<=d)i++;const A_=P(i),B_=P(i+1),t=Math.max(0,Math.min(1,(d-len[i])/(len[i+1]-len[i]||1))),v=[A_[0]+(B_[0]-A_[0])*t,A_[1]+(B_[1]-A_[1])*t,A_[2]+(B_[2]-A_[2])*t],e=t<.5?B_:P(Math.min(n-1,i+2)),f=t<.5?P(Math.max(0,i-1)):A_,l=Math.hypot(e[0]-f[0],e[2]-f[2])||1,nx=-(e[2]-f[2])/l*1.3,nz=(e[0]-f[0])/l*1.3,near=stop?Math.max(0,1-(L-d)/26):0,fade=d===0||d===L?0:1,s=Math.min(1,(base+(1-base)*near)*fade);R.push([this.at(v[0]-nx,v[2]-nz),this.at(v[0]+nx,v[2]+nz)]);C.push([[LANE,0,s],[LANE,1,s]])}
      for(let i=1;i<R.length;i++)this.quad([R[i-1][0],R[i-1][1],R[i][1],R[i][0]],[C[i-1][0],C[i-1][1],C[i][1],C[i][0]],id)}
    // Faint curves of rubber where cars turn from one road into another.
    const used=new Map<number,number>();for(const e of ends){const[c,s]=dir(e.h);for(const b of starts){const dx=b.x-e.x,dz=b.z-e.z,d=Math.hypot(dx,dz);if(d<7||d>34||e.id!==b.id)continue;const t=Math.atan2(Math.sin(b.h-e.h),Math.cos(b.h-e.h));if(Math.abs(t)<.8||Math.abs(t)>2.1||(dx*c+dz*s)/d<.45)continue;const cell=Math.floor(e.x/40)*512+Math.floor(e.z/40),k=used.get(cell)??0;if(k>0||Math.abs(Math.sin(e.x*3.1+b.z*7.7))<.8)continue;used.set(cell,k+1);
        const[bc,bs]=dir(b.h),r=d*.42,K=[[e.x,e.z],[e.x+c*r,e.z+s*r],[b.x-bc*r,b.z-bs*r],[b.x,b.z]],N=9;let prev:number[][]|null=null,ps=0;for(let i=0;i<=N;i++){const u=i/N,w=1-u,B=[w*w*w,3*w*w*u,3*w*u*u,u*u*u],D=[-3*w*w,3*w*w-6*w*u,6*w*u-3*u*u,3*u*u],x=B.reduce((a,v,j)=>a+v*K[j][0],0),z=B.reduce((a,v,j)=>a+v*K[j][1],0),gx=D.reduce((a,v,j)=>a+v*K[j][0],0),gz=D.reduce((a,v,j)=>a+v*K[j][1],0),l=Math.hypot(gx,gz)||1,q=[this.at(x+gz/l*1.1,z-gx/l*1.1),this.at(x-gz/l*1.1,z+gx/l*1.1)],st=Math.sin(u*Math.PI)*.9+.1;if(prev)this.quad([prev[0],prev[1],q[1],q[0]],[[SKID,0,ps],[SKID,1,ps],[SKID,1,st],[SKID,0,st]],e.id);prev=q;ps=st}}}}
  /** Dirt along a kerb. `line` follows it, `s` is the side of the road. */
  kerb(line:Pt[],s:number,cutA=false,cutB=false){const A=offsetLine(line,.04*s),B=offsetLine(line,.95*s);for(let i=1;i<line.length;i++){const a=B[i-1],b=B[i],/** It thins out where the kerb is let down for a driveway. */ a0=cutA&&i===1?0:1,a1=cutB&&i===line.length-1?0:1;if(!this.m.road(a[0],a[1])||!this.m.road(b[0],b[1])||Math.hypot(a[0]-A[i-1][0],a[1]-A[i-1][1])>2||Math.hypot(b[0]-A[i][0],b[1]-A[i][1])>2)continue;this.quad([this.at(...A[i-1]),this.at(...a),this.at(...b),this.at(...A[i])],[[KERB,0,a0],[KERB,1,a0],[KERB,1,a1],[KERB,0,a1]])}}
  /** Trenches dug for pipes and filled in again: long ones along the lane, short ones across it. */
  mends(t:RawTile,A:Float32Array){void t;for(let o=0;o<A.length;){const n=A[o],q=o+HEAD,rail=A[o+F.sort]>0,fast=A[o+F.speed]>17;const p:Pt[]=[];for(let i=0;i<n;i++)p.push([A[q+i*3],A[q+i*3+2]]);const Y=A[q+1],id=this.ids?.get(o);o=q+n*3;if(rail||fast||n<2)continue;for(const a of along(p,31,9)){const h=Math.abs(Math.sin(a.x*12.9898+a.z*78.233))*43758.5453%1,k=h*97%1,j=h*389%1;if(h>.46)continue;if(Math.abs(this.y(a.x,a.z)-Y)>6)continue;
        const cross=k<.36,/** A stretch of lane laid new from side to side. */ lane=k>.86,W=cross?1.5+j*.9:lane?1.42:.45+j*.5,D=cross?.35+j*.35:lane?4+j*9:2.2+k*6,[c,s]=dir(a.h+(j-.5)*.05),off=cross||lane?0:(j-.5)*1.3,x=a.x-s*off,z=a.z+c*off,P=(u:number,v:number)=>[x+c*v-s*u,z+s*v+c*u] as Pt;const O=[P(-W,-D),P(W,-D),P(W,D),P(-W,D)];if(O.some(v=>!this.m.road(...v)))continue;this.mend(P,W,D,j,id)}}}
  /** One repair with straight edges, `W` and `D` half its width and length. `j` picks how old it is. */
  mend(P:(u:number,v:number)=>Pt,W:number,D:number,j:number,id?:string){const e=.16,O=[P(-W,-D),P(W,-D),P(W,D),P(-W,D)],I=[P(-W+e,-D+e),P(W-e,-D+e),P(W-e,D-e),P(-W+e,D-e)],T_=O.map(v=>this.at(...v)),N=I.map(v=>this.at(...v)),col=(v:number)=>[MEND,j,v];for(let i=0;i<4;i++){const g=(i+1)%4;this.quad([T_[i],T_[g],N[g],N[i]],[col(0),col(0),col(1),col(1)],id)}this.quad(N,[col(1),col(1),col(1),col(1)],id)}
  /** Shade and dirt where a wall stands on the ground, the width of a stride out from it. */
  wall(poly:Pt[]){let A=0;for(let i=0;i<poly.length;i++){const a=poly[i],e=poly[(i+1)%poly.length];A+=a[0]*e[1]-e[0]*a[1]}const o=A>0?1:-1;
    for(let i=0;i<poly.length;i++){const a=poly[i],e=poly[(i+1)%poly.length],dx=e[0]-a[0],dz=e[1]-a[1],l=Math.hypot(dx,dz);if(l<.3||Math.max(a[0],e[0])<-.8||Math.max(a[1],e[1])<-.8||Math.min(a[0],e[0])>512.8||Math.min(a[1],e[1])>512.8)continue;
      const nx=dz/l*o*.8,nz=-dx/l*o*.8;this.quad([this.at(a[0],a[1]),this.at(a[0]+nx,a[1]+nz),this.at(e[0]+nx,e[1]+nz),this.at(e[0],e[1])],[[WALL,0,1],[WALL,1,1],[WALL,1,1],[WALL,0,1]])}}
  /** A soft dark ring at the foot of a post. */
  spot(x:number,z:number,r:number){this.quad([this.at(x-r,z-r),this.at(x+r,z-r),this.at(x+r,z+r),this.at(x-r,z+r)],[[SPOT,0,0],[SPOT,1,0],[SPOT,1,1],[SPOT,0,1]])}
  /** Drops of oil under the engine of whoever parks here. */
  oil(x:number,z:number,r:number){this.quad([this.at(x-r,z-r),this.at(x+r,z-r),this.at(x+r,z+r),this.at(x-r,z+r)],[[OIL,0,0],[OIL,1,0],[OIL,1,1],[OIL,0,1]])}
  /** Two tyre tracks that swing out of a bay into the aisle, to the side `q`. `P` turns bay measures into places. */
  swing(P:(u:number,v:number)=>Pt,q:number,k:number){const K=[[0,-.8],[0,-5.2],[q*1.2,-6],[q*6.2,-6.1]],N=8;let prev:number[][]|null=null,ps=0;for(let i=0;i<=N;i++){const u=i/N,w=1-u,B=[w*w*w,3*w*w*u,3*w*u*u,u*u*u],D=[-3*w*w,3*w*w-6*w*u,6*w*u-3*u*u,3*u*u],x=B.reduce((a,v,j)=>a+v*K[j][0],0),z=B.reduce((a,v,j)=>a+v*K[j][1],0),gx=D.reduce((a,v,j)=>a+v*K[j][0],0),gz=D.reduce((a,v,j)=>a+v*K[j][1],0),l=Math.hypot(gx,gz)||1,e=[this.at(...P(x+gz/l*1.1,z-gx/l*1.1)),this.at(...P(x-gz/l*1.1,z+gx/l*1.1))],s=Math.sin(u*Math.PI)*k;if(prev)this.quad([prev[0],prev[1],e[1],e[0]],[[SKID,0,ps],[SKID,1,ps],[SKID,1,s],[SKID,0,s]]);prev=e;ps=s}}
  flush(b:Batcher){if(!this.p.length)return;const g=new T.BufferGeometry(),n=new Float32Array(this.p.length);for(let i=1;i<n.length;i+=3)n[i]=1;g.setAttribute('position',new T.Float32BufferAttribute(this.p,3));g.setAttribute('normal',new T.BufferAttribute(n,3));g.setAttribute('color',new T.Float32BufferAttribute(this.c,3));b.add(g,wearStub,0xffffff,{},{cast:false})}}
/** Multiplies what is there: below 1 darkens, above 1 lightens. */
export function wearMaterial(){const m=new T.MeshBasicMaterial({vertexColors:true,transparent:true,depthWrite:false,fog:false,toneMapped:false,blending:T.CustomBlending,blendSrc:T.DstColorFactor,blendDst:T.ZeroFactor,blendSrcAlpha:T.ZeroFactor,blendDstAlpha:T.OneFactor,polygonOffset:true,polygonOffsetFactor:-1,polygonOffsetUnits:-2});m.name='wear';m.customProgramCacheKey=()=>'sg-wear';
  m.onBeforeCompile=s=>{s.vertexShader=s.vertexShader.replace('#include <common>','#include <common>\nvarying vec3 wq;').replace('#include <project_vertex>','#include <project_vertex>\nwq=(modelMatrix*vec4(transformed,1.)).xyz;');
    s.fragmentShader=s.fragmentShader.replace('#include <common>',`#include <common>
varying vec3 wq;float wh(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}float wn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(wh(i),wh(i+vec2(1,0)),f.x),mix(wh(i+vec2(0,1)),wh(i+vec2(1,1)),f.x),f.y);}
// Fallen leaves of one size: at most one in each square, turned at random.
vec4 leaf(vec2 p,float size,float much){vec2 g=p/size,i=floor(g);float a=wh(i+7.);if(a>much)return vec4(1.,1.,1.,0.);vec2 c=fract(g)-.5-(vec2(wh(i+1.3),wh(i+5.1))-.5)*.5;float t=wh(i+9.7)*6.28;c=mat2(cos(t),sin(t),-sin(t),cos(t))*c;float d=length(c*vec2(1.,2.1+wh(i+3.)))-.24;float k=wh(i+2.2);return vec4(k<.45?vec3(1.9,1.25,.45):k<.75?vec3(1.15,.72,.36):vec3(1.5,1.55,.55),1.-smoothstep(-.03,.03,d));}`)
    .replace('#include <color_fragment>',`{float far=1.-smoothstep(90.,170.,length(wq-cameraPosition));if(far<.01)discard;vec2 p=wq.xz;float u=vColor.g,s=vColor.b,k=vColor.r;vec3 f=vec3(1.);float big=wn(p*.043+5.),mid=wn(p*.37+2.),fin=wn(p*3.1);float px=length(fwidth(p)),near=1.-smoothstep(.015,.09,px);
if(k<.2){float x=(u-.5)*2.6+(mid-.5)*.22,w=exp(-pow((abs(x)-.78)/.27,2.)),oil=exp(-pow(x/.30,2.)),q=smoothstep(.5,1.,s),go=smoothstep(1.3,1.05,abs((u-.5)*2.6));float even=.6+.8*big*(.6+.6*mid);
  float t=min(s,.5)*2.;/* Tyres polish the stone pale; oil and rubber darken the strip between them, and the wheel paths too where cars brake. */f*=1.+go*w*t*.13*even*(1.-q);f*=1.-go*w*q*.27*(.55+.7*mid);f*=1.-go*oil*(.27*t+.13*q)*even*(.7+.6*fin);f*=1.-go*t*.05*smoothstep(.40,.56,abs(x))*smoothstep(.72,.56,abs(x));
  // The joint between two runs of the paving machine, opened a little by water.
  float jx=(u-.5)*2.6+1.24+(wn(vec2(p.x+p.y,p.x-p.y)*1.7)-.5)*.05;f*=1.-.42*t*smoothstep(.026,.010,abs(jx))*smoothstep(.40,.55,wn(p*.06+19.))*(1.-smoothstep(.012,.05,px));
  // Drips where cars stand.
  float drip=smoothstep(.66,.78,wn(p*4.3+11.))*smoothstep(1.,.35,abs(x));f*=1.-go*drip*q*.45;}
else if(k<.4){float x=(u-.5)*2.2,w=smoothstep(.11,.075,abs(abs(x)-.76));f*=1.-w*s*.20*(.55+.45*mid)*(.75+.35*fin)*(x>0.?1.:.6);}
else if(k<.6){float t=1.-u,n=.5*wn(p*.23+8.)+.3*wn(p*1.3)+.2*fin;float dirt=t*smoothstep(.22,.6,n)*(.35+.65*t)*.80+smoothstep(.80,1.,t)*.36;f*=mix(vec3(1.),vec3(.52,.46,.37),dirt);f*=1.-.42*smoothstep(.84,.99,t)*(.75+.25*mid);
  float heap=smoothstep(.36,.66,wn(p*.055+31.)*.6+wn(p*.5+4.)*.4)*(.10+.90*t*t);float grain=near*.35;f*=1.-grain*t*(wh(floor(p*70.))-.35)*.6;for(int i=0;i<2;i++){float z=i==0?.075:.045;vec4 l=leaf(p+float(i)*3.7,z,heap*(i==0?.42:.55));f=mix(f,l.rgb,l.a*(1.-smoothstep(.02,.07,px)));}f*=mix(vec3(1.),vec3(1.12,.98,.72),heap*.35*smoothstep(.02,.07,px));f=mix(vec3(1.),f,s);}
else if(k>.93){float d=length(vec2(u,s)-.5)*2.;f*=1.-.55*(1.-smoothstep(.10,1.,d));}
else if(k>.8&&k<.86){float d=length(vec2(u,s)-.5)*2.,n=wn(p*4.7)*.45+wn(p*13.)*.35+wn(p*31.)*.20;f*=1.-.46*smoothstep(.52,.68,n+.34*(1.-d)-.10)*smoothstep(1.,.55,d);f*=1.-.13*smoothstep(1.,.15,d)*(.6+.8*mid);}
else if(k>.8){float t=1.-u;f*=1.-.46*t*t*(.8+.4*mid)*(.85+.3*big);f*=mix(vec3(1.),vec3(.94,.91,.86),t*smoothstep(.35,.7,mid));}
else{float e=s+(fin-.5)*.03,in_=smoothstep(.35,.45,e);float tone=(u<.34?.76:u<.66?.90:1.10)*(.93+.14*mid);f*=mix(1.,tone,in_);f*=1.-.22*smoothstep(.12,.3,e)*(1.-smoothstep(.42,.62,e));}
diffuseColor=vec4(mix(vec3(1.),f,far),1.);}`)};return m}
