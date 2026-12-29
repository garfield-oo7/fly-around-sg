import {shared} from '../../../core/card';import * as T from 'three';
import type {V3} from '../../../core/types';
import {uniforms} from '../../../core/env';import {clamp,lerp,mulberry,smooth} from '../../../core/geo';
import {Frame,curve,ell,floodMat,lit,sculpt,skin,smin,type Out} from './util';
/* The Merlion, sculpted from photographs. Units are the statue's own metres: u forward (towards the bay), v up from the foot of
   the scales, w sideways. The head and body are one distance field. Hair folds and scales are separate crisp pieces laid on it,
   because that is how the real cement skin reads: smooth face, sharp hanging folds with cut ends, thick overlapping fans. */
type Row=[number,number,number,number];
const BODY:Row[]=[[-.1,-.1,1.35,.9],[.5,-.25,1.3,1.02],[1.3,-.62,1.02,1.03],[2.2,-.62,1.06,1.02],[3.2,-.45,1.24,1.02],[4.2,-.35,1.32,1.04],[5.2,-.3,1.3,1.08],[6.2,-.45,1.12,1.08],[7,-.5,1.02,1.02]];
const TAIL:Row[]=[[.45,.35,.6,.8],[.62,.95,.5,.72],[1.1,1.17,.42,.62],[1.7,1.13,.36,.56],[2.25,1.1,.27,.5],[3,1.13,.2,.44],[3.7,1.22,.17,.44],[4.3,1.42,.16,.42],[4.65,1.68,.15,.36],[4.82,1.86,.13,.26]];
const row=(t:Row[],v:number)=>{let i=1;while(i<t.length-1&&t[i][0]<v)i++;const a=t[i-1],b=t[i],k=clamp((v-a[0])/(b[0]-a[0]),0,1),s=k*k*(3-2*k);return[lerp(a[1],b[1],s),lerp(a[2],b[2],s),lerp(a[3],b[3],s)]};
// The surface sampler visits a row of the same cross-section at a time.
function loft(t:Row[]){
  let height=NaN,c=0,a=0,b=0;
  return (u:number,v:number,w:number)=>{
    if(v!==height){[c,a,b]=row(t,v);height=v}
    return Math.max((Math.hypot((u-c)/a,w/b)-1)*Math.min(a,b),t[0][0]-v,v-t[t.length-1][0])
  }
}
const body=loft(BODY),tail=loft(TAIL);
function field(u:number,v:number,w0:number){const w=Math.abs(w0);let d=body(u,v,w);
  if(v<5.4){let t=tail(u,v,w);t=smin(t,ell(u,v,w,1.32,4.42,.27,.17,.42,.2),.12);d=smin(d,t,.16);
    // The web of fins between body and tail, set back from both, with the round hole through it.
    d=smin(d,ell(u,v,w,.5,2.75,0,.95,1.2,.62),.14);
    if(v<3){const ring=Math.hypot(Math.hypot((u-.56)/1,(v-1.5)/1.25)-.4,(w-.42)*.9)-.2;d=smin(d,ring,.1);d=Math.max(d,-(Math.hypot((u-.56)/.26,(v-1.5)/.42)-1)*.26)}
    d=Math.max(d,-.12-v)}
  if(v>4.4){// face
    let h=ell(u,v,w,-.3,7.1,0,1.18,1.12,1);h=smin(h,ell(u,v,w,.42,7.02,0,.9,.86,.88),.25);
    h=smin(h,ell(u,v,w,1.12,7.06,0,.72,.5,.6),.22);h=smin(h,ell(u,v,w,1.42,7.12,0,.46,.42,.44),.14);// muzzle
    h=smin(h,ell(u,v,w,1.05,7.44,0,.78,.17,.27),.16);// bridge of the nose
    h=smin(h,ell(u,v,w,1.28,6.84,.25,.55,.29,.32),.12);// jowls
    h=smin(h,ell(u,v,w,.76,7.71,.4,.4,.14,.34),.14);// brow
    h=smin(h,ell(u,v,w,.6,7.08,.64,.44,.4,.3),.2);// cheekbone
    h=smin(h,ell(u,v,w,1.72,7.36,0,.17,.16,.25),.09);// nose leather
    h=Math.max(h,-(Math.hypot(u-1.88,v-7.27,(w-.13)*1.1)-.075));
    h=Math.max(h,-(Math.hypot((u-1.9)*.9,w*2.4,(v-7.0)*.5)-.075));// lip cleft
    let j=ell(u,v,w,.86,5.96,0,.68,.27,.52);j=smin(j,ell(u,v,w,1.34,5.95,0,.22,.27,.34),.14);j=smin(j,ell(u,v,w,.3,6.25,0,.62,.62,.86),.2);
    h=smin(h,j,.12);
    h=Math.max(h,-ell(u,v,w,1.3,6.38,0,.76,.235,.74));
    h=Math.max(h,-(Math.hypot((u-.82)*.85,(v-7.5)*1.3,(w-.74)*.8)-.17));// eye socket
    // throat into chest
    let c=ell(u,v,w,.35,5.2,0,.82,1,.8);h=smin(h,c,.22);d=smin(d,h,.2)}
  return d}
/** Hair: guide lines from the parting to the hem, front to back. Everything between is interpolated. */
const GUIDE:[number,V3[]][]=[
  [0,[[.5,7.98,0],[.22,7.96,.45],[-.02,7.55,.86],[-.02,6.9,1.02],[.12,6.3,1.0],[.6,5.78,.82],[1.02,5.3,.52],[1.17,4.6,.3],[1.2,3.45,.2]]],
  [.2,[[.28,8.18,0],[.02,8.05,.6],[-.2,7.5,1.05],[-.24,6.8,1.18],[-.12,6.1,1.19],[.26,5.5,1.06],[.66,4.95,.86],[.88,4.3,.76],[.9,3.55,.74]]],
  [.42,[[-.05,8.3,0],[-.3,8.12,.62],[-.52,7.5,1.1],[-.58,6.8,1.24],[-.52,6.1,1.28],[-.3,5.4,1.24],[-.06,4.8,1.16],[.04,4.3,1.12],[.02,3.75,1.12]]],
  [.68,[[-.5,8.36,0],[-.76,8.14,.55],[-.98,7.5,1.0],[-1.06,6.8,1.16],[-1.06,6.1,1.22],[-1,5.4,1.24],[-.95,4.8,1.24],[-.95,4.2,1.24],[-.98,3.66,1.26]]],
  [.86,[[-.88,8.3,0],[-1.14,8.05,.34],[-1.36,7.45,.6],[-1.47,6.8,.72],[-1.53,6.1,.78],[-1.56,5.4,.82],[-1.6,4.7,.86],[-1.67,4.05,.9],[-1.76,3.45,.95]]],
  [1,[[-1.12,8.16,0],[-1.38,7.86,.0],[-1.58,7.3,0],[-1.7,6.7,0],[-1.77,6.05,0],[-1.82,5.4,0],[-1.88,4.7,0],[-1.97,4,0],[-2.08,3.32,0]]]];
const GC=GUIDE.map(([a,p])=>[a,new T.CatmullRomCurve3(p.map(v=>new T.Vector3(...v)))] as const),A0=new T.Vector3(),A1=new T.Vector3();
function hair(a:number,b:number):V3{let i=1;while(i<GC.length-1&&GC[i][0]<a)i++;const k=clamp((a-GC[i-1][0])/(GC[i][0]-GC[i-1][0]),0,1);
  // Round the interpolation where the back turns, so the mane is full and not boxy.
  GC[i-1][1].getPoint(clamp(b,0,1),A0);GC[i][1].getPoint(clamp(b,0,1),A1);const e=i===GC.length-1?Math.sin(k*Math.PI/2):k,f=i===GC.length-1?1-Math.cos(k*Math.PI/2):k;return[lerp(A0.x,A1.x,e),lerp(A0.y,A1.y,k),lerp(A0.z,A1.z,f)]}
function hairN(a:number,b:number){const e=.01,p=hair(clamp(a-e,0,1),b),q=hair(clamp(a+e,0,1),b),r=hair(a,clamp(b-e,0,1)),s=hair(a,clamp(b+e,0,1));const n=new T.Vector3(q[0]-p[0],q[1]-p[1],q[2]-p[2]).cross(new T.Vector3(s[0]-r[0],s[1]-r[1],s[2]-r[2])).normalize();const c=hair(a,b);if(n.x*(c[0]+.4)+n.z*c[2]+n.y*(c[1]-5.5)*.3<0)n.negate();return n}
/** One hanging fold with a raised rounded back, sharp edges and a cut, flared end. */
function lock(a0:number,a1:number,b0:number,b1:number,rise:number,lift:number,side:number,flare=.1,soft=1){const nb=LOD?11:24,na=LOD?5:8,rows:V3[][]=[];
  for(let i=0;i<=nb;i++){const t=i/nb,b=lerp(b0,b1,t),r:V3[]=[],grow=smooth(0,.14,t),fl=flare*Math.pow(smooth(.72,1,t),1.6);
    for(let j=0;j<=na;j++){const s=j/na,a=lerp(a0,a1,s),p=hair(a,b+(s-.5)*.016),n=hairN(clamp(a,.012,.988),clamp(b,.02,.98));const edge=s===0||s===1?-.14:0;const h=(lift+rise*lerp(1,soft,smooth(.45,.9,t))*(Math.pow(Math.sin(Math.PI*clamp(s*.86+.07,0,1)),.55)*.75+.4*s))*grow+fl+edge*(.6+.4*grow);r.push([p[0]+n.x*h,p[1]+n.y*h-(i===nb?.05*Math.sin(Math.PI*s):0),(p[2]+n.z*h)*side])}
    rows.push(r)}
  // The cut end folds back under.
  const last=rows[nb],mid=(a0+a1)/2,n=hairN(clamp(mid,.012,.988),clamp(b1,.02,.98));rows.push(last.map(p=>[p[0]-n.x*.02,p[1]-.035,p[2]-n.z*.02*side] as V3));rows.push(last.map(p=>[p[0]-n.x*(.26+lift),p[1]+.05,p[2]-n.z*(.26+lift)*side] as V3));
  return skin(rows)}
const crisp=(g:T.BufferGeometry,angle=.7)=>{
  const q=g.toNonIndexed();
  q.computeVertexNormals();
  const p=q.attributes.position,n=q.attributes.normal,m=new Map<number,number[]>();
  // Each local coordinate fits a signed 16-bit field at 0.5 mm precision.
  // Keep faces in insertion order so normal sums round the same way.
  const key=(v:number)=>Math.round(v*2000)+32768;
  for(let i=0;i<p.count;i++){
    const k=(key(p.getX(i))*65536+key(p.getY(i)))*65536+key(p.getZ(i));
    const group=m.get(k);
    if(group)group.push(i);else m.set(k,[i])
  }
  const out=new Float32Array(p.count*3),c=Math.cos(angle);
  for(const group of m.values())for(const i of group){
    let x=0,y=0,z=0;
    for(const j of group)if(n.getX(i)*n.getX(j)+n.getY(i)*n.getY(j)+n.getZ(i)*n.getZ(j)>c){
      x+=n.getX(j);y+=n.getY(j);z+=n.getZ(j)
    }
    const w=Math.hypot(x,y,z)||1;
    out[3*i]=x/w;out[3*i+1]=y/w;out[3*i+2]=z/w
  }
  q.setAttribute('normal',new T.BufferAttribute(out,3));return q
};
/** A thick fan scale, hinge at the origin, opening along -y, standing out along +z. */
function fan(w:number,h:number){const N=LOD?8:14,g:V3[][]=[[],[],[],[]];for(let i=0;i<=N;i++){const t=i/N*2-1,c=Math.cos(t*1.38),x=Math.sin(t*1.38)*w/2,y=-h*(.28+.72*c),rib=i%2?.0:.024,sc=1+(i%2?0:.035);g[0].push([x*.2,.04,-.05]);g[1].push([x*.62,y*.5,.05+rib*.5]);g[2].push([x*sc,y*sc,.085+rib]);g[3].push([x*.96,y*.94,-.08])}return crisp(skin(g),.5)}
const PAL={skin:0xf3f0e7,shade:0xc6c3b8};
let LOD=0;
const baked=new Map<number,T.BufferGeometry>();
/** The figure as merged geometry in local metres (x = w, y = v, z = -u). Built once, used for the statue and the cub. */
export function figure(res=.07){const had=baked.get(res);if(had)return had;LOD=res>.08?1:0;const parts:T.BufferGeometry[]=[],put=(g:T.BufferGeometry)=>{const q=g.index?g.toNonIndexed():g;for(const k of Object.keys(q.attributes))if(k!=='position'&&k!=='normal')q.deleteAttribute(k);parts.push(q)};
  put(sculpt((x,y,z)=>field(-z,y,x),[-1.45,-.2,-2.3],[1.45,8.5,2.1],res));
  const flip=(g:T.BufferGeometry)=>g.applyMatrix4(new T.Matrix4().set(0,0,1,0,0,1,0,0,-1,0,0,0,0,0,0,1));// (u,v,w) to (w,v,-u)
  // [from, to, hem 0..1, relief]
  // Few and broad: the front cloth is one hem whose folds fade out, then a short pair, then the long back in three tiers.
  const N=[[0,.1,1,.3],[.1,.2,.995,.25],[.2,.31,.99,.25],[.31,.43,1,.35],[.43,.535,.79,.8],[.535,.645,.8,.8],[.645,.76,.985,1],[.76,.88,1,1],[.88,1,.985,1]];
  for(const side of[1,-1]){for(const[a,b,e,q]of N)put(flip(crisp(lock(a-.004,b+.004,.015,e,.15,.02,side,.1,q))));
    for(const[a,b,e]of[[.71,.85,.735],[.85,1,.76]])put(flip(crisp(lock(a,b,.03,e,.12,.17,side,.2))));
    put(flip(crisp(lock(.87,1,.04,.55,.1,.32,side,.2))))}
  // Crest at the back of the crown.
  put(flip(crisp(skin([[-.25,8.3],[-.55,8.46],[-.95,8.5],[-1.35,8.42],[-1.58,8.28]].map(([u,v],i)=>[[u,v-.3,.3-.03*i],[u,v,.17],[u,v+.03,0],[u,v,-.17],[u,v-.3,-.3+.03*i]] as V3[])))));
  // Ears: small cupped leaves lying back into the hair.
  for(const s of[1,-1]){const M=new T.Matrix4().compose(new T.Vector3(.86*s,7.72,-.2),new T.Quaternion().setFromEuler(new T.Euler(.1,-.8*s,-.42*s)),new T.Vector3(.95,.95,.95)),leaf=(r:number,z:number,d:number)=>new T.LatheGeometry([[0,-.08],[.15,0],[.215,.16],[.2,.32],[.12,.48],[0,.64]].map(([x,y])=>new T.Vector2(x*r,y*r+(1-r)*.2)),16).scale(1,1,d).translate(0,0,z);put(leaf(1,.03,.55).applyMatrix4(M));put(leaf(.72,-.07,.16).applyMatrix4(M))}
  // Whisker ridges, teeth, eyelids.
  for(const s of[1,-1]){for(let i=0;i<4;i++){const q=curve([[1.6-.03*i,7.13-.105*i,.36],[1.42,7.14-.11*i,.5],[1.12-.03*i,7.12-.115*i,.585]],8);put(flip(skin(q.map(([u,v,w0],k)=>{let w=1.2;for(let n=0;n<30;n++){const d=field(u,v,w);if(d<.003)break;w-=d*.85}void w0;const r=.036*Math.pow(Math.sin(Math.PI*(k+.5)/9),.5);return Array.from({length:7},(_,j)=>{const f=j/7*6.283;return[u,v+Math.sin(f)*r,(w+Math.cos(f)*r*1.3)*s] as V3})}),true)))}
    const lid=new T.TorusGeometry(.118,.05,8,18,3.5);put(lid.applyMatrix4(new T.Matrix4().compose(new T.Vector3(.672*s,7.47,-.83),new T.Quaternion().setFromEuler(new T.Euler(-.05,-1.0*s+Math.PI,.1*s)),new T.Vector3(1.35,.62,1.25))))
    put(new T.SphereGeometry(.1,12,10).translate(.60*s,7.475,-.8));
    for(const[u,v,w,l,r]of[[1.52,6.67,.27,-.17,.075],[1.63,6.67,.09,-.07,.075],[1.34,6.63,.36,-.06,.09],[1.4,6.11,.24,.17,.07],[1.46,6.1,.09,.06,.07],[1.2,6.1,.34,.06,.09]]){const c=new T.ConeGeometry(r,Math.abs(l),7);if(l<0)c.rotateX(Math.PI);put(c.translate(w*s,v+l/2,-u))}}
  // Scales. Each row hangs over the one below it on the body; on the curled tail they climb.
  const P=new T.Vector3(),nrm=(u:number,v:number,w:number)=>{const e=u>.5?.16:.05;return new T.Vector3(field(u+e,v,w)-field(u-e,v,w),field(u,v+e,w)-field(u,v-e,w),field(u,v,w+e)-field(u,v,w-e)).normalize()};
  const bodyScale=fan(.55,.4),tailScale=fan(.46,.3);
  const lay=(cu:number,v:number,a:number,scale:T.BufferGeometry,up:boolean,keep:(u:number,v:number,w:number)=>boolean)=>{const du=Math.cos(a),dw=Math.sin(a);let r=2.6;for(let i=0;i<40;i++){const d=field(cu+du*r,v,dw*r);if(d<.004)break;r-=d*.85;if(r<.05)return}const u=cu+du*r,w=dw*r;if(!keep(u,v,w))return;const n=nrm(u,v,w),t=new T.Vector3(0,up?-1:1,0).addScaledVector(n,-(up?-1:1)*n.y).normalize(),s=new T.Vector3().crossVectors(t,n);P.set(u,v,w);const m=new T.Matrix4().makeBasis(s,t,n);m.setPosition(P);put(flip(scale.clone().applyMatrix4(m)))};
  for(let j=0;j<20;j++){const v=.34+j*.238,n=16;for(let i=0;i<n;i++){const a=(i+(j%2)*.5)/n*6.283;lay(-.5,v,a,bodyScale,false,(u,y,w)=>u<(y<.75?.62:y<1.1?.1:y<2.4?-.36+.1*(y-1.1):-.36+.5*smooth(2.4,3.3,y))&&y<4.75&&(y<3.9||u<.1&&u>-1.1||false))}}
  for(let j=0;j<10;j++){const v=.0+j*.2,n=11;for(let i=0;i<n;i++){const a=(i+(j%2)*.5)/n*6.283;lay(1.0,v,a,tailScale,true,(u,y)=>u>(y<.6?.55:.84)&&y<2.15)}}
  // Fins that sweep round the hole and up under the mane.
  for(const s of[1,-1])for(const[p,r]of[[[[.62,1.98],[.34,2.42],[-.02,2.52],[-.32,2.28],[-.4,1.85],[-.28,1.42]],.15],[[[.6,1.92],[.34,2.12],[.06,2.08],[-.12,1.82],[-.16,1.42],[-.02,1.05]],.12],[[[.72,2.05],[.5,2.7],[.2,3.1],[-.1,3.3],[-.2,3.6]],.13],[[[.8,2.05],[.68,2.8],[.5,3.4],[.38,3.75]],.12],[[[.9,2.05],[.9,2.9],[.86,3.7]],.1]] as [number[][],number][]){
    const q=curve(p.map(([u,v])=>[u,v,0] as V3),16);const rows=q.map(([u,v],k)=>{let w=1.6;for(let i=0;i<30;i++){const d=field(u,v,w);if(d<.004)break;w-=d*.85}const f=q[Math.min(16,k+1)],g=q[Math.max(0,k-1)],l=Math.hypot(f[0]-g[0],f[1]-g[1])||1,nu=-(f[1]-g[1])/l,nv=(f[0]-g[0])/l,R=r*(.35+.65*Math.sin(Math.PI*clamp(k/16*.9+.1,0,1)));return[[-1,-.1],[-.85,.05],[0,.12],[.8,.17],[1,-.1]].map(([a,h])=>[u+nu*a*R,v+nv*a*R,(w+h*(R/r+.2))*s] as V3)});put(flip(crisp(skin(rows))))}
  let n=0;for(const p of parts)n+=p.attributes.position.count;const pos=new Float32Array(n*3),nor=new Float32Array(n*3),big=new T.BufferGeometry();let o=0;for(const p of parts){pos.set(p.attributes.position.array as Float32Array,o);nor.set(p.attributes.normal.array as Float32Array,o);o+=p.attributes.position.array.length}
  big.setAttribute('position',new T.BufferAttribute(pos,3));big.setAttribute('normal',new T.BufferAttribute(nor,3));
  // Rain-washed cement: hollows and undersides are darker, water stains run down from the mouth.
  const col=new Float32Array(n*3),a=new T.Color(PAL.skin),b=new T.Color(PAL.shade),c=new T.Color();for(let i=0;i<n;i++){const x=pos[i*3],y=pos[i*3+1],u=-pos[i*3+2],e=.16;const oc=clamp((field(u+nor[i*3+2]*-e,y+nor[i*3+1]*e,x+nor[i*3]*e))/e,0,1);c.copy(b).lerp(a,.25+.75*oc);const mouth=ell(u,y,x,1.05,6.4,0,.82,.3,.62);if(mouth<.02)c.multiplyScalar(lerp(.16,.6,smooth(-.25,.02,mouth)));if(u>1.55&&y>4.55&&y<5)c.lerp(new T.Color(0x4a3f33),.75*smooth(4.55,4.8,y));const hq=Math.hypot((u-.56)/.3,(y-1.5)/.46);if(hq<1.1&&Math.abs(x)<.62)c.multiplyScalar(lerp(.25,1,smooth(.75,1.1,hq)));if(y<.35)c.multiplyScalar(lerp(.78,1,y/.35));c.toArray(col,i*3)}
  big.setAttribute('color',new T.BufferAttribute(col,3));lit(big,.40,.22,3,'merlion');baked.set(res,shared(big));return big}
/** A coarse copy, pulled in under the skin, throws the statue's shadow. It draws nothing itself. */
function shade(o:Out,F:Frame){const g=figure(.13).clone(),p=g.attributes.position,n=g.attributes.normal;for(let i=0;i<p.count;i++)p.setXYZ(i,p.getX(i)-n.getX(i)*.07,p.getY(i)-n.getY(i)*.07,p.getZ(i)-n.getZ(i)*.07);const m=new T.Mesh(g,new T.MeshBasicMaterial({colorWrite:false,depthWrite:false,fog:false}));m.castShadow=true;m.matrixAutoUpdate=false;m.matrix.copy(F.m);m.userData.noMirror=true;m.name='merlion-shadow';o.root.add(m)}
function face(F:Frame){for(const s of[1,-1]){F.add(new T.SphereGeometry(.062,12,10),'plastic',0x2a1712,{x:.642*s,y:7.462,z:-.85},false)}F.add(new T.CylinderGeometry(.1,.1,.55,12).rotateX(Math.PI/2),'metal',0x6b6252,{y:6.4,z:-1.3},false)}
const MOSAIC=[0x2c2f6b,0x1f5585,0x8d8d84,0x1e6d8c,0x96917f,0x32285f,0x23788f,0x85877f,0x1b3f70,0x8b887b];
/** Rolling bands of glazed tile. Each course is a wavy step a little wider than the one above. */
function waves(F:Frame,L:number,W:number,H:number,seed:number,courses=13,plain?:number,ahead=0){const r=mulberry(seed),N=150,at=(j:number,i:number):V3=>{const f=i/N*6.2832,c=Math.cos(f),s=Math.sin(f),k=j/courses,ps=k*Math.PI/2,g=.4+.6*Math.pow(Math.sin(ps),.9),up=Math.pow(Math.max(0,Math.cos(ps)),.75),q=1/Math.pow(Math.pow(Math.abs(c),2.6)+Math.pow(Math.abs(s),2.6),1/2.6);const roll=.2*Math.sin(f*3+1.1-k*1.9)*Math.sin(Math.PI*Math.min(1,k*1.15))+.1*Math.sin(f*2-.6);const nose=c>0?.1*Math.pow(c,6)*(1-k):0;return[s*q*W*g,Math.max(0,H*up+H*roll*(1-k*.8)-nose*H),-c*q*L*g*(1+.02*Math.sin(f*5+k*6))-ahead*k]};
  const pos:number[]=[],col:number[]=[],c=new T.Color();const quad=(a:V3,b:V3,d:V3,e:V3,k:T.Color)=>{pos.push(...a,...b,...d,...a,...d,...e);for(let i=0;i<6;i++)col.push(k.r,k.g,k.b)};
  for(let j=0;j<courses;j++)for(let i=0;i<N;i++){c.set(plain??MOSAIC[j%MOSAIC.length]);c.multiplyScalar(.72+.5*r());if(r()<.05)c.lerp(new T.Color(0x8fb7c4),.35);const a=at(j,i),b=at(j,i+1),d=at(j+1,i+1),e=at(j+1,i),lip=.045;const a2:V3=[a[0]*1.012,a[1]-lip,a[2]*1.012],b2:V3=[b[0]*1.012,b[1]-lip,b[2]*1.012];const d1:V3=[d[0],Math.max(d[1],0),d[2]],e1:V3=[e[0],Math.max(e[1],0),e[2]];quad(a,b,b2,a2,c);
      // riser, then the tread down to the next course
      const m=.62,mx=(p:V3,q:V3):V3=>[lerp(p[0],q[0],.42),lerp(p[1],q[1],m),lerp(p[2],q[2],.42)];const p=mx(a2,e1),q=mx(b2,d1);quad(a2,b2,q,p,c);quad(p,q,d1,e1,c)}
  c.set(0x55584f);for(let i=0;i<N;i++)quad(at(0,i),at(0,i+1),[0,H*1.02,0],[0,H*1.02,0],c);
  const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(pos,3));g.setAttribute('color',new T.Float32BufferAttribute(col,3));g.computeVertexNormals();/* After dark two small spotlights at the foot of each side pick out a few courses; the rest of the wave is nearly black. */F.add(lit(g,i=>.03+.26*Math.exp(-Math.pow((pos[i*3+2]+.3)/(L*.36),2)),.05),floodMat(),0xffffff)}
/** Water from the mouth: strands that start as a solid rope, fray, and break into drops. All motion is in the shader. */
export function jet(o:Out,from:V3,h:number,reach:number,waterY:number,size=1,splash=true){const S=[6,26],pos:number[]=[],a:number[]=[],r=mulberry(9);const drop=from[1]-waterY;
  for(let s=0;s<22;s++){const R=[r(),r(),r()];for(let i=0;i<S[1];i++)for(const[x,y]of[[-1,0],[1,0],[1,1],[-1,0],[1,1],[-1,1]]){pos.push(x,(i+y)/S[1],s/22);a.push(R[0],R[1],R[2],0)}}
  for(let s=0;s<900;s++){const R=[r(),r(),r()];for(const[x,y]of[[-1,-1],[1,-1],[1,1],[-1,-1],[1,1],[-1,1]]){pos.push(x,y,0);a.push(R[0],R[1],R[2],1)}}
  if(splash)for(let s=0;s<190;s++){const R=[r(),r(),r()];for(const[x,y]of[[-1,-1],[1,-1],[1,1],[-1,-1],[1,1],[-1,1]]){pos.push(x,y,0);a.push(R[0],R[1],R[2],s<30?3:2)}}
  const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(pos,3));g.setAttribute('a',new T.Float32BufferAttribute(a,4));g.boundingSphere=new T.Sphere(new T.Vector3(from[0]+Math.sin(h)*reach/2,from[1]-drop/2,from[2]-Math.cos(h)*reach/2),reach+3);
  const m=new T.ShaderMaterial({transparent:true,depthWrite:false,side:T.DoubleSide,uniforms:{uTime:uniforms.uTime,uNight:uniforms.uNight,uSunCol:uniforms.uSunCol,O:{value:new T.Vector3(...from)},D:{value:new T.Vector3(Math.sin(h),0,-Math.cos(h))},K:{value:new T.Vector4(reach,drop,size,waterY)}},
    vertexShader:`attribute vec4 a;uniform float uTime;uniform vec3 O,D;uniform vec4 K;varying vec4 v;varying float k;
      vec3 path(float t){return O+D*K.x*t+vec3(0.,K.y*(.13*t-1.13*t*t),0.);}
      void main(){vec3 P;k=a.w;vec3 X=vec3(-D.z,0.,D.x);
      if(a.w<.5){float t=position.y*1.0;float sp=(.05+.95*pow(t,1.2))*K.z;vec3 c=path(t);float w1=sin(t*9.+a.x*40.-uTime*7.)*.10*t,w2=sin(t*7.+a.y*40.-uTime*6.)*.10*t;vec3 off=X*((a.x-.5)*sp+w1*K.z)+vec3(0.,((a.y-.5)*sp-.35*t*t*a.z*K.z+w2*K.z),0.);c+=off;vec3 T1=normalize(path(t+.02)-path(t-.0));vec3 side=normalize(cross(T1,cameraPosition-c));P=c+side*position.x*(.05+.12*t)*K.z*(.5+.9*a.z);v=vec4(position.x,t,a.x,a.z);}
      else if(a.w<1.5){float t=fract(a.x+uTime*(.62+.1*a.y));float q=.12+.88*t;float sp=(.1+1.05*q*q)*K.z;vec3 c=path(q)+X*(a.y-.5)*sp+vec3(0.,(a.z-.65)*sp*1.1,0.);vec3 T1=normalize(path(q+.02)-path(q));vec3 side=normalize(cross(T1,cameraPosition-c));float s=(.014+.026*a.z)*K.z;P=c+side*position.x*s+T1*position.y*s*3.2;v=vec4(position.xy,q,a.z);}
      else if(a.w<2.5){float t=fract(a.x+uTime*(.9+.5*a.y));vec3 c=O+D*K.x;c.y=K.w;float an=a.z*6.283;float rr=(.2+1.5*t)*(.4+a.y)*K.z;c+=vec3(cos(an)*rr,(2.6*a.y+.6)*K.z*(t-t*t)*2.,sin(an)*rr);vec3 r=vec3(viewMatrix[0][0],viewMatrix[1][0],viewMatrix[2][0]);float s=.05+.13*t;P=c+r*position.x*s+vec3(0.,1.,0.)*position.y*s;v=vec4(position.xy,t,a.z);}
      else{float t=fract(a.x+uTime*.22);vec3 c=O+D*K.x;c.y=K.w+.04+.002*a.x;float s=(.6+4.2*t)*K.z;P=c+vec3(position.x*s,0.,position.y*s*.9)+vec3((a.y-.5)*1.6,0.,(a.z-.5)*1.6)*t;v=vec4(position.xy,t,a.z);}
      gl_Position=projectionMatrix*viewMatrix*vec4(P,1.);}`,
    fragmentShader:`uniform float uTime,uNight;uniform vec3 uSunCol;varying vec4 v;varying float k;float h(vec2 p){vec3 a=fract(vec3(p.xyx)*.1031);a+=dot(a,a.yzx+33.33);return fract((a.x+a.y)*a.z);}float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y);}
      void main(){vec3 c=mix(vec3(1.25,1.35,1.42)+uSunCol*.75,vec3(.62,.51,.38),uNight);float al;
      if(k<.5){float t=v.y;float e=1.-abs(v.x);float q=n(vec2(v.x*2.+v.z*50.,t*34.-uTime*22.+v.w*30.))*.6+n(vec2(v.x*5.+v.z*90.,t*80.-uTime*46.))*.4;al=smoothstep(0.,.5,e)*smoothstep(.30+.34*t,.55+.36*t,q+.30*(1.-t)*(1.-t))*mix(.85,.5,t);c*=.72+.5*q;}
      else if(k<1.5){al=(1.-smoothstep(.5,1.,length(v.xy)))*.75*(1.-.4*v.z);}
      else if(k<2.5){al=(1.-smoothstep(.2,1.,length(v.xy)))*.38*(1.-v.z);}
      else{float d=length(v.xy);float q=n(v.xy*5.+v.w*30.);al=(1.-smoothstep(.55,1.,d))*smoothstep(.3+.35*v.z,.75,q+.25*(1.-d))*.7*(1.-v.z);}
      if(al<.01)discard;gl_FragColor=vec4(c,al);}`});
  const mesh=new T.Mesh(g,m);mesh.renderOrder=6;mesh.matrixAutoUpdate=false;o.root.add(mesh);return mesh}
/** The statue on its mosaic waves. y is the top of the plinth. */
export function merlion(o:Out,x:number,y:number,z:number,h:number,s=1,waterY=0){const W=new Frame(o,x,y,z,h,s);waves(W,4.0,2.7,1.5,3,13,undefined,.9);
  // Glass balls where the wave breaks.
  for(let i=0;i<17;i++){const t=(i-8)/8,f=t*1.3,q=1/Math.pow(Math.pow(Math.cos(f),2.6)+Math.pow(Math.abs(Math.sin(f)),2.6),1/2.6);W.add(new T.SphereGeometry(.27-.07*Math.abs(t),14,10),'plastic',[0x8fc3c4,0xb9d6c8,0x6fb0bb,0xa5cfd2][i%4],{x:Math.sin(f)*2.82*q,y:.2,z:-Math.cos(f)*4.1*q-.92},false)}
  const F=new Frame(o,x,y+1.36*s,z,h,s),big=figure();o.batch.add(big,floodMat(),0xffffff,{m:F.m},{cast:false});shade(o,F);face(F);jet(o,F.at(0,6.42,-1.5),h,13.2,waterY,1);return F}
/** The 2 metre cub: the same family face, squat, in broken white porcelain with blue eyes. */
export function cub(o:Out,x:number,y:number,z:number,h:number){const s=.235,F=new Frame(o,x,y+.3,z,h,1),W=new Frame(o,x,y,z,h,1);waves(W,1.15,.85,.36,8,5,0x2f4a66);const g=figure(.13).clone(),p=g.attributes.position as T.BufferAttribute,c=g.attributes.color as T.BufferAttribute;const r=mulberry(4);
  // Shorter body, bigger head.
  for(let i=0;i<p.count;i++){const v=p.getY(i),k=smooth(3,5.2,v);p.setXYZ(i,p.getX(i)*lerp(1.12,1.12,k)*s,(v<4.2?v*.72:v-4.2*.28)*s*1.1,p.getZ(i)*s*1.1)}for(let i=0;i<c.count;i+=3){const q=.94+.1*r();for(let k=0;k<3;k++)c.setXYZ(i+k,c.getX(i+k)*q,c.getY(i+k)*q,c.getZ(i+k)*q*1.02)}
  g.computeVertexNormals();F.add(g,floodMat(),0xffffff);for(const e of[1,-1])F.add(new T.SphereGeometry(.034,10,8),'plastic',0x1a2f8c,{x:.70*e*s,y:(7.44-1.176)*s*1.1,z:-.88*s*1.1},false);
  jet(o,F.at(0,(6.42-1.176)*s*1.1,-1.55*s*1.1),h,1.7,y+.04,.2,false);return F}
