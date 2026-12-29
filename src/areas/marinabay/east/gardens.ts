import {skywayId} from '../survey';
import * as T from 'three';
import type {Pt,V3} from '../../../core/types';
import {uniforms} from '../../../core/env';
import {inPoly} from '../../../core/geo';
import {Model,building,curve,curtain,panel,roadPts,lin,cl,type EastCtx} from './util';
import {footway} from './apple';
import {LAMP_GLSL,TREE_GLSL,lampNo} from '../lamps';import {livingWall} from '../../../kit/livingwall';
import {TREES} from './grove';
// Gardens by the Bay: the Supertrees with their planted trunks and branching crowns, the skyway slung between two of them,
// the two glass domes under white arches, and the Dragonfly Bridge.
export const GARDEN_WAYS=['w171142596','w741171247','w687861971','w687861972','w687912612',skywayId];
let bm:T.MeshStandardMaterial|undefined;
/** Crown steel. Lamps at the foot of the funnel colour the branches and fade towards their tips. The ribs on the trunk only catch the light that washes the plants. */
export function branch(){if(bm)return bm;const m=bm=new T.MeshStandardMaterial({vertexColors:true,roughness:.5,metalness:.35});m.name='branch';m.onBeforeCompile=sh=>{Object.assign(sh.uniforms,uniforms);
    sh.vertexShader=sh.vertexShader.replace('#include <common>','#include <common>\nvarying vec2 vT;').replace('#include <project_vertex>','#include <project_vertex>\nvT=vec2(length(transformed.xz)*2.,transformed.y);');
    sh.fragmentShader=sh.fragmentShader.replace('#include <common>','#include <common>\nuniform float uTime;varying vec2 vT;\n'+LAMP_GLSL+TREE_GLSL).replace('#include <emissivemap_fragment>',`{float cr=smoothstep(.56,.62,vT.y);vec3 q=treeHue(vFogW,uTime);totalEmissiveRadiance+=lampOn(${lampNo('trees')}.,vFogW)*mix(vec3(.95,1.,.70)*.10*exp(-vT.y*5.),q*mix(vec3(.80,.17,.29),vec3(.8),step(.4,vColor.g))*(.95*exp(-max(vT.x-.30,0.)*2.6)+.05),cr);}`)};m.customProgramCacheKey=()=>'sg-branch3';return m}
let wallLit=false;
/** The planted trunks, washed at night from lamps in the beds round their feet. */
export function litWall(){const m=livingWall();if(wallLit)return m;wallLit=true;const f=m.onBeforeCompile;m.onBeforeCompile=(sh,r)=>{f.call(m,sh,r);Object.assign(sh.uniforms,uniforms);sh.fragmentShader=sh.fragmentShader.replace('#include <common>','#include <common>\nuniform float uTime;\n'+LAMP_GLSL+TREE_GLSL).replace('#include <emissivemap_fragment>',`totalEmissiveRadiance+=diffuseColor.rgb*mix(vec3(1.,.96,.66),treeHue(vFogW,uTime),.45)*(2.6*exp(-max(vFogW.y-4.,0.)*.13)+.35)*lampOn(${lampNo('trees')}.,vFogW);`)};m.customProgramCacheKey=()=>'sg-livingwall-lit2';return m}
function supertrees(c:EastCtx,near:boolean){
  // One tree, one unit tall and one unit across the crown; copies are stretched to size.
  const g=new T.Group(),m=new Model(g,'supertree'),r=c.rand(5),B=branch(),STEEL=0x64404e,rt=(y:number)=>lin(.185,.074,Math.pow(cl(y/.6),.62))*(1+.35*Math.pow(1-cl(y/.05),2)),deep=near?3:2,fat=near?.95:1.6,pick=[0xffffff,0xe8f0d8,0xd0dcc0,0xf4ead0,0xffe0d8,0xdcecc8,0xc8d8bc];
  const nz=(a:number,y:number)=>Math.sin(a*5+y*31)*.5+Math.sin(a*11-y*57)*.3+Math.sin(a*23+y*91)*.2;
  // The planted trunk: ferns, bromeliads and flowers off real scans, in sheets a hand apart near by. Each planter panel leans to its own green.
  const wall=litWall(),tint=(u:number,v:number)=>pick[Math.abs(Math.floor(nz(u*6.283,v*.62)*3+u*9+v*7))%pick.length];
  for(const[cut,off]of near?[[0,0],[.42,.007],[.60,.014],[.76,.021]]:[[0,.006]])m.surf(near?34:12,near?44:9,(u,v)=>{const a=u*Math.PI*2,y=v*.62,k=rt(y)*(1+.045*nz(a,y))+off;return[Math.cos(a)*k,y,Math.sin(a)*k]},wall,tint,{flip:true,uv:(u,v)=>[u*8,v*9],pane:[cut,0,0,0]});
  // The plants cast nothing, or each sheet would black out the one behind. A core just inside them throws the trunk's shadow.
  if(near)m.surf(12,8,(u,v)=>{const y=v*.62,k=rt(y)*.93;return[Math.cos(u*6.283)*k,y,Math.sin(u*6.283)*k]},'rock',0x2a3018,{flip:true});
  // Pale funnel inside the crown.
  const fr=(v:number)=>lin(.074,.205,Math.pow(v,1.5)),fy=(v:number)=>lin(.6,.815,v);m.surf(near?36:14,near?10:4,(u,v)=>[Math.cos(u*6.283)*fr(v),fy(v),Math.sin(u*6.283)*fr(v)],panel,0xcfc7b4,{uv:(u,v)=>[u*30,v*8],pane:[1.25,8,.55,0]});m.cyl(.205,.205,.008,panel,0xb9b2a2,{y:.812,pane:[1,1,.3,0]},30);
  // Ribs run up the trunk and leave it at the neck. They bend outwards, clear of the funnel, and fork twice on the way to a rim that lies almost flat,
  // held by thin rings of cable ("Singapore (2026) - 072", 22 Nov 2026; Gardens from the SkyPark by day).
  const R=24,cp=(t:number,a:number):V3=>{const k=lin(.080,.5,Math.pow(t,1.06)),y=.6+.335*(1-Math.pow(1-Math.min(1,t),1.85))-.012*Math.max(0,t-1)+.006*Math.sin(a*3)*t;return[Math.cos(a)*k,y,Math.sin(a)*k]},seg=(p:V3,q:V3,a:number,b:number)=>m.bar(p,q,a*fat,B,STEEL,near?4:3,b*fat);
  for(let i=0;i<R;i++){const a=i/R*6.283;let q:V3=[Math.cos(a)*rt(.02)*1.03,.02,Math.sin(a)*rt(.02)*1.03];for(let k=1;k<=5;k++){const y=k/5*.6,p:V3=[Math.cos(a)*(rt(y)+.006),y,Math.sin(a)*(rt(y)+.006)];seg(q,p,.0024,.0024);q=p}
    // Rods are straight between knots and turn a little at each one; they fork at every other knot, and near by a few stop short.
    const T_=[.17,.31,.45,.60,.76,.92],grow=(q:V3,l:number,t:number,a:number,side:number)=>{const wd=.0040*Math.pow(.86,l),fork=l===1||l===3||l===5&&r()<.5,n=fork?2:1;for(let j=0;j<n;j++){const s=fork?(j?1:-1):-side,t2=Math.min(1.04,T_[l]+(r()-.5)*.07+(l===5?.06:0)),k=lin(.075,.5,t2),da=s*(l===0?.0:fork?.030:.021)*(.75+r()*.5)/k,p=cp(t2,a+da);if(l===0){let u=q;for(let i=1;i<=3;i++){const h=cp(lin(t,t2,i/3),a);seg(u,h,wd,wd*.97);u=h}}else seg(q,p,wd,wd*.88);if(near&&l>1&&l<5&&r()<.32){const e=cp(t2+.07,a+da+s*.028/k);seg(p,e,wd*.8,wd*.7)}if(l<5)grow(p,l+1,t2,a+da,s)}};grow(q,0,0,a,i%2?1:-1)}
  for(const[t,w]of near?[[.12,.0006],[.2,.0006],[.29,.0006],[.39,.0006],[.5,.0006],[.62,.0006],[.75,.0006],[.88,.0006]]:[[.3,.0008],[.62,.0008]]){const p:V3[]=[];for(let i=0;i<48;i++)p.push(cp(t,i/48*6.283));m.tube(p,w*(near?1.4:2.2),B,0xb9b4b0,3,near?72:30,true)}
  m.flush();for(const q of g.children as T.Mesh[]){const i=new T.InstancedMesh(q.geometry,q.material,TREES.length);TREES.forEach((_,k)=>i.setMatrixAt(k,stand(c,k)));i.computeBoundingSphere();i.receiveShadow=true;i.castShadow=near&&!/livingwall/.test(q.name);i.name='supertrees-'+q.name;i.userData.noMirror=true;i.visible=!near;c.root.add(i);sets[near?0:1].push(i)}
  if(!near)return;
  for(const t of TREES)c.world.addPost(t[0],t[1],t[3]*.2,-5,60);
  const lakes=c.data.areas.filter(a=>a.kind==='water');for(let i=0;i<95;i++){const t=TREES[r()*12|0],a=r()*6.283,k=t[3]*.24+1+r()*5,x=t[0]+Math.cos(a)*k,z=t[1]+Math.sin(a)*k,kind=r()*5|0,h=1.2+r()*3.4;if(!lakes.some(l=>inPoly(x,z,l.poly)))c.kit.veg.add((['fanpalm','fern','heliconia','shrub','fern'] as const)[kind],x,z,{h,solid:false})}}
const sets:T.InstancedMesh[][]=[[],[]],NEAR=[95,105];
const stand=(c:EastCtx,k:number)=>{const t=TREES[k];return new T.Matrix4().compose(new T.Vector3(t[0],c.ground(t[0],t[1])-.2,t[1]),new T.Quaternion().setFromAxisAngle(new T.Vector3(0,1,0),k*1.7),new T.Vector3(t[3]*lin(1,.9,k%3/2),t[2]*1.02,t[3]))};
/** Each tree takes the detailed version when the viewer is close to it, and the light one otherwise. */
function sortTrees(c:EastCtx){const at=TREES.map((_,k)=>stand(c,k)),near=TREES.map(()=>false);return(p:T.Vector3)=>{let changed=false;TREES.forEach((t,k)=>{const n=Math.hypot(p.x-t[0],p.z-t[1])<NEAR[near[k]?1:0];if(n!==near[k]){near[k]=n;changed=true}});if(!changed)return;
  sets.forEach((set,far)=>{const on=at.filter((_,k)=>near[k]===!far);for(const i of set){on.forEach((m,n)=>i.setMatrixAt(n,m));i.count=on.length;i.visible=on.length>0;i.instanceMatrix.needsUpdate=true}})}}
function skyway(c:EastCtx,m:Model,f:Model){const all=roadPts(c,skywayId);if(all.length<30)return;const y=c.ground(883,338)+21.5;
  // The mapped way loops round both trees; the walk itself runs between the loops.
  const near=(x:number,z:number,from=0)=>{let b=from,d=1e9;for(let i=from;i<all.length;i++){const e=Math.hypot(all[i][0]-x,all[i][1]-z);if(e<d-.01){d=e;b=i}}return b},i0=near(850.2,366.9),i1=near(897.7,291.9,i0),rim=(q:Pt,x:number,z:number):Pt=>{const l=Math.hypot(q[0]-x,q[1]-z);return[x+(q[0]-x)/l*6.4,z+(q[1]-z)/l*6.4]};
  const run=curve([rim(all[i0],860,378),...all.slice(i0,i1+1),rim(all[i1],908,296)],50).at.map(p=>[p.x,p.z] as Pt),ys=run.map(()=>y);footway(c,m,f,run,ys,1.7,{deck:0xb99a35});
  for(let i=1;i<run.length;i++)f.beam([run[i-1][0],y-.7,run[i-1][1]],[run[i][0],y-.7,run[i][1]],1.9,.14,panel,0xe0b93a,[9,9,.35,0]);
  for(const[tx,tz]of[[908,296],[860,378]]){const n=28;for(let i=0;i<n;i++){const a=i/n*6.283,b=(i+1)/n*6.283,k=6.6;f.beam([tx+Math.cos(a)*k,y-.2,tz+Math.sin(a)*k],[tx+Math.cos(b)*k,y-.2,tz+Math.sin(b)*k],1.9,.35,'metal',0xc0a040);f.bar([tx+Math.cos(a)*(k+.9),y+1.1,tz+Math.sin(a)*(k+.9)],[tx+Math.cos(b)*(k+.9),y+1.1,tz+Math.sin(b)*(k+.9)],.04,'metal',0xd0ab42,5)}}
  // Rods up to the crowns of the trees along the way.
  for(let i=2;i<run.length-2;i+=2){const p=run[i],t=TREES.slice(0,12).map(t=>[Math.hypot(t[0]-p[0],t[1]-p[1]),t] as const).sort((a,b)=>a[0]-b[0])[0][1];const d=Math.hypot(t[0]-p[0],t[1]-p[1]),k=Math.min(1,t[3]*.3/d);f.bar([p[0],y,p[1]],[lin(t[0],p[0],k),c.ground(t[0],t[1])+t[2]*.85,lin(t[1],p[1],k)],.025,'steel',0xb9bfc3,4)}}
/** Glass shell between two edge lines, with white steel arches standing outside the glass. */
function dome(c:EastCtx,m:Model,N:Pt[],S:Pt[],H:(u:number)=>number,ribs:number,skew:number,seed:number){const nc=curve(N,60).at,sc=curve(S,60).at,at=(l:typeof nc,u:number):Pt=>{const k=cl(u)*60,i=Math.min(59,Math.floor(k)),t=k-i;return[lin(l[i].x,l[i+1].x,t),lin(l[i].z,l[i+1].z,t)]};const y0=Math.min(...N.map(p=>c.ground(...p)))-.4;
  const P=(u:number,v:number,o:number):V3=>{const a=at(nc,u),b=at(sc,Math.pow(u,.86)),w=Math.pow(v,skew),k=Math.pow(Math.sin(Math.PI*w),.62),h=H(u)+o,x=lin(a[0],b[0],v),z=lin(a[1],b[1],v),q=(v-.5)*2*o;return[x+(b[0]-a[0])/90*q,y0+Math.max(0,h*k),z+(b[1]-a[1])/90*q]};
  m.surf(72,40,(u,v)=>P(lin(.004,.996,u),v,0),curtain,0x8ba0a8,{uv:(u,v)=>[u*165,v*112],pane:[3,2.8,.86,seed]});
  for(let i=1;i<ribs;i++){const u=i/ribs;let q=P(u,0,1.3);for(let k=1;k<=34;k++){const p=P(u,k/34,1.3);m.beam(q,p,.42,1.05,panel,0xeef0ef,[9,9,.5,0]);if(k%3===0&&k<34){const g=P(u,k/34,0);m.bar(p,g,.09,'plaster',0xe6e9e9,4)}q=p}}
  for(const[l,s]of[[nc,1],[sc,1]] as const){void s;for(let i=1;i<=60;i++)m.beam([l[i-1].x,y0+.9,l[i-1].z],[l[i].x,y0+.9,l[i].z],1.1,2.4,'concrete',0xb4b1a8)}}
export function buildGardens(c:EastCtx){const m=new Model(c.root,'gardens'),f=new Model(c.root,'gardens-fine');sets[0].length=sets[1].length=0;supertrees(c,true);supertrees(c,false);const sort=sortTrees(c);c.onUpdate((_d,_t,p)=>sort(p));skyway(c,m,f);
  dome(c,m,[[886,18.7],[887.5,9.7],[902.4,4.3],[925.3,1.1],[947.7,1.8],[970.8,6.6],[1002.6,20.3],[1018,31.8],[1031.5,44.6],[1047.7,66.6],[1044.9,76]],[[886,18.7],[888.6,30.7],[903,57],[918.7,83.5],[938.7,99.4],[957.6,103.8],[984.9,102.6],[1010.6,95.8],[1026.5,87.9],[1040.8,84.9],[1044.9,76]],u=>37*Math.pow(Math.sin(Math.PI*Math.pow(cl(u,.001,.999),.66)),.72),16,.86,71);
  dome(c,m,[[1065.8,102.8],[1066.8,95.5],[1073.7,84.6],[1087.5,79.3],[1110.6,81.1],[1127.6,86],[1151.9,103.1],[1164,120.6],[1168.5,147.6]],[[1065.8,102.8],[1066.4,115],[1070.3,134],[1078.6,150.9],[1096.5,165.7],[1127.6,169.5],[1158,166.9],[1168.5,147.6]],u=>58*Math.pow(Math.sin(Math.PI*Math.pow(cl(u,.001,.999),.8)),.66),11,1.18,73);
  for(const id of['w171142595','w171142597'])c.world.addPoly(building(c,id).poly,-5,45);
  // Dragonfly Bridge: boards, pink tube handrails leaning out, a shallow hump over the lake.
  {const pts=curve([[660.6,268.5],[668.8,270.3],[701.6,276.7],[731.6,282.6],[752.4,286.8],[757.3,287.7]],40).at,line=pts.map(p=>[p.x,p.z] as Pt),e0=c.ground(...line[0]),e1=c.ground(...line[40]),ys=line.map((_,i)=>lin(e0,e1,i/40)+.03+1.5*Math.sin(Math.PI*i/40));footway(c,m,f,line,ys,5,{deck:0x7d6a58});
    for(const s of[-1,1]){m.tube(pts.map((p,i)=>[p.x-p.tz*s*2.95,ys[i]+1.28,p.z+p.tx*s*2.95] as V3),.12,'metal',0xb87aa0,8,80);for(let i=0;i<=40;i+=2){const p=pts[i],q=(o:number,y:number):V3=>[p.x-p.tz*s*o,ys[i]+y,p.z+p.tx*s*o];m.beam(q(1.6,-.95),q(2.75,-.1),.16,.32,'metal',0x8f949a);m.beam(q(2.75,-.1),q(2.95,1.2),.12,.24,'metal',0x8f949a)}}
    for(const t of[.3,.7]){const p=pts[Math.round(t*40)];m.cyl(.6,.6,6,'concrete',0xa09c92,{x:p.x,y:ys[Math.round(t*40)]-7,z:p.z},14)}}
  m.flush({noMirror:true});f.flush({noMirror:true,cast:false})}
