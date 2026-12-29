import * as T from 'three';
import type {Pt,V3} from '../../../core/types';
import {Signs} from '../../../kit/signs';
import {Model,lamp,building,curtain,panel,curve,lin,cl,G,type EastCtx} from './util';import {Dots,bulb,spot} from '../lamps';import {towerGlass} from './towerglass';
import {box,inPoly} from '../../../core/geo';
// The Shoppes, casino, Expo and theatres. From the water: shopfronts, a curved glass wall, a barrel canopy of white louvres hung
// from leaning masts, a terrace of clipped trees, then roofs cut into steps like a fanned deck of cards, falling to the street.
interface Shell{front:Pt[];bay:Pt[];street:Pt[];h:number[];foot:Pt[]}
// Strip boundaries and heights are the map's own roof parts, listed south to north.
const EXPO:Shell={h:[30,31,32,33,34,35,36,35,34,33,32,31,30,29,28,27,26],
  bay:[[187,370],[198,364],[208,356],[218,349],[227,340],[235,332],[243,323],[250,313],[257,302],[263,291],[269,279],[274,267],[279,253],[283,239],[288,224],[291,207],[293,188],[304,180]],
  street:[[249,406],[256,396],[262,388],[270,381],[278,373],[285,366],[293,358],[302,350],[308,342],[314,333],[320,324],[325,316],[331,307],[337,298],[343,290],[349,281],[354,273],[361,264]],
  front:[[157,351],[177,332],[197,312],[217,291],[236,268],[256,244],[274,219],[291,194],[308,169]],
  foot:[[157,351],[163,357],[186,374],[206,389],[224,399],[251,411],[302,353],[345,296],[369,262],[356,241],[308,169],[274,219],[236,268],[197,312]]};
const CASINO:Shell={h:[30,31,32,33,34,35,34,32,31,30,29,28,27,26],
  bay:[[351,160],[358,154],[363,148],[368,142],[372,135],[376,128],[379,118],[383,108],[385,97],[386,85],[387,72],[385,59],[383,45],[380,31],[384,22]],
  street:[[374,188],[383,184],[391,181],[400,177],[409,173],[418,168],[425,161],[430,151],[436,143],[442,133],[448,124],[454,115],[459,106],[464,97],[469,87]],
  front:[[327,124],[337,104],[347,84],[357,64],[366,45],[379,16]],
  foot:[[327,124],[382,214],[388,222],[403,207],[442,153],[470,102],[475,93],[379,16],[366,45]]};
const THEATRE:Shell={h:[30,31,32,33,34,33,32,31,30,29,28,27,26],
  bay:[[414,17],[418,11],[421,6],[424,-1],[427,-7],[429,-14],[430,-22],[431,-30],[433,-38],[433,-46],[432,-54],[432,-63],[431,-70],[431,-79]],
  street:[[455,45],[461,38],[468,31],[474,24],[480,17],[486,7],[489,-3],[491,-13],[492,-24],[493,-33],[494,-44],[495,-54],[495,-65],[494,-76]],
  front:[[385,-4],[389,-22],[396,-37],[403,-51],[413,-66],[424,-76],[437,-84],[448.5,-88.4]],
  foot:[[385,-4],[482,76],[504,21],[513,-42],[513,-65],[499,-82],[481,-88],[461,-90],[448.5,-88.4],[437,-84],[424,-76],[413,-66],[403,-51],[389,-22]]};
/** Ground-floor shop bays on the promenade in walking order from the Helix end. a to b runs left to right as seen from outside. */
export const SHOPFRONTS:{a:Pt;b:Pt;y:number;h:number}[]=[];
const TER=17,WHITE=0xe6eaec;
const S_IDS=new Set(['w172014438','w172014440','w172014442']);
function shell(c:EastCtx,m:Model,f:Model,S:Shell,seed:number){
  const n=Math.round(new T.CatmullRomCurve3(S.front.map(p=>new T.Vector3(p[0],0,p[1]))).getLength()/3),cv=curve(S.front,n),q=cv.at;
  // Outward is towards the bay: left of travel, as fronts run south to north.
  const o=q.map(p=>[p.tz,-p.tx] as Pt),F=(i:number,w:number,y:number):V3=>{const k=Math.max(0,Math.min(n,i)),a=Math.floor(k),b=Math.min(n,a+1),t=k-a,ox=lin(o[a][0],o[b][0],t),oz=lin(o[a][1],o[b][1],t);return[lin(q[a].x,q[b].x,t)+ox*w,G+y,lin(q[a].z,q[b].z,t)+oz*w]};
  // Podium body, set back behind the glass, with the terrace on top.
  const cx=S.foot.reduce((s,p)=>s+p[0],0)/S.foot.length,cz=S.foot.reduce((s,p)=>s+p[1],0)/S.foot.length;
  m.prism(S.foot.map(p=>{const l=Math.hypot(cx-p[0],cz-p[1]);return[p[0]+(cx-p[0])/l*2.2,p[1]+(cz-p[1])/l*2.2]}),G-.5,G+TER-.2,panel,0xb9b7af,[6,4.2,.14,0]);
  m.prism(S.foot,G+TER-.5,G+TER,'concrete',0xb3aea2);c.world.addPoly(S.foot,-5,G+30);
  // Curved glass wall above the shops, then the louvred barrel canopy over it.
  m.surf(n,8,(u,v)=>F(u*n,-.4+2.4*Math.sin(v*2.4),5.4+v*7),towerGlass,0xc4d2d2,{uv:(u,v)=>[u*cv.L,v*8],pane:[2.2,2,4,seed]});
  const arc=(t:number):[number,number]=>[lin(-7.6,6.4,1-Math.pow(1-t,1.25)),TER+.6-5.6*Math.pow(t,2.1)];
  m.surf(n,14,(u,v)=>{const[w,y]=arc(v);return F(u*n,w,y)},panel,0xc4ced8,{uv:(u,v)=>[u*cv.L,v*16],pane:[9,.62,.07,0]});
  m.surf(n,1,(u,v)=>{const[w,y]=arc(1);return F(u*n,w+.05,y-v*.55)},panel,WHITE,{uv:(u,v)=>[u*cv.L,v],pane:[9,2,.6,0]});
  for(let i=0;i<=n;i+=3){const p:V3[]=[];for(let k=0;k<=7;k++){const[w,y]=arc(k/7);p.push(F(i,w,y-.28))}for(let k=1;k<p.length;k++)f.beam(p[k-1],p[k],.26,.34,'plaster',0xdfe1e2);f.beam(F(i,1.2,5.6),F(i,arc(1)[0]-.4,arc(1)[1]-.3),.2,.26,'plaster',0xdfe1e2);
    const col=F(i,1.0,0);m.cyl(.34,.34,5.6,'plaster',0xd8d6cf,{x:col[0],y:col[1],z:col[2]},12);c.world.addPost(col[0],col[2],.4,0,G+6)}
  m.surf(n,1,(u,v)=>F(u*n,lin(1.8,-.6,v),5.5),panel,0xd6d3ca,{uv:(u,v)=>[u*cv.L,v*2.4],pane:[60,2.4,1.5,0]});m.surf(n,1,(u,v)=>F(u*n,1.8,5.05+v*.5),panel,0x9aa0a4,{uv:(u,v)=>[u*cv.L,v],pane:[9,1,.1,0]});
  // Shop bays: 9 m between piers, north to south.
  const bays:typeof SHOPFRONTS=[],per=3;for(let i=n;i>=per;i-=per){const A=F(i,-.05,0),B=F(i-per,-.05,0),dx=B[0]-A[0],dz=B[2]-A[2],l=Math.hypot(dx,dz),e=.35/l;bays.push({a:[A[0]+dx*e,A[2]+dz*e],b:[B[0]-dx*e,B[2]-dz*e],y:G,h:4.9});const p=F(i,-.3,0);m.box(.8,5.4,.8,'stone',0xbdb8ac,{x:p[0],y:p[1],z:p[2],ry:Math.atan2(q[i].tx,q[i].tz)})}
  // Leaning masts and their cables.
  for(let i=4;i<n;i+=9){const a=F(i,-9.5,TER),b=F(i,-4.2,TER+17.5),mid:V3=[lin(a[0],b[0],.45),lin(a[1],b[1],.45),lin(a[2],b[2],.45)];m.bar(a,mid,.42,panel,0xf2f4f4,10,.62);m.bar(mid,b,.62,panel,0xf2f4f4,10,.24);const tip=b;for(const[k,w,y]of[[-6,5.6,12.2],[-3,5.6,12.2],[0,5.8,12.2],[3,5.6,12.2],[6,5.6,12.2],[-4,-19,TER+7],[4,-19,TER+7]])f.bar(tip,F(i+k,w,y),.07,'plaster',0xdfe3e4,4)}
  // Roof strips. Each is level at the bay edge and falls to the street as an arc.
  // The survey's strip heights are flatter than the photos: from the west bank and from the jetty the crest stands 11 to 13 m over the ends.
  const top_=Math.max(...S.h),hs=S.h.map(h=>Math.max(TER+3.6,top_+1-(top_-h)*1.8)),N=S.h.length,low=15.5,rise=(h:number,v:number)=>low+(h-low)*Math.sqrt(cl(1-Math.pow(Math.max(0,v),2.15)));
  const B=(j:number,v:number):Pt=>{const a=S.bay[j],b=S.street[j];return[lin(a[0],b[0],v),lin(a[1],b[1],v)]};
  for(let i=0;i<N;i++){const h=hs[i],over=(j:number)=>-5.5/Math.hypot(S.street[j][0]-S.bay[j][0],S.street[j][1]-S.bay[j][1]),V=(j:number,v:number)=>lin(over(j),1,v),R=(u:number,v:number,d=0):V3=>{const a=B(i,V(i,v)),b=B(i+1,V(i+1,v));return[lin(a[0],b[0],u),G+rise(h,V(i,v))-d,lin(a[1],b[1],u)]};
    m.surf(2,16,(u,v)=>R(u,v),panel,0xdadcd8,{uv:(u,v)=>[u*13,v*66],pane:[13,1.65,.1,0]});
    m.quad(R(0,0,1.0),R(1,0,1.0),R(1,0,-.05),R(0,0,-.05),panel,0xf2f4f4,[20,3,1.2,.4]);
    m.surf(2,4,(u,v)=>R(u,v*.2,1.0),panel,0x7d8285,{uv:(u,v)=>[u*13,v*12],pane:[2.2,12,.7,.4]});
    // Step faces between neighbours.
    for(const[j,hn]of[[i,hs[i-1]??TER-1],[i+1,hs[i+1]??TER-1]] as const)if(hn<h)m.surf(14,1,(u,v)=>{const p=B(j,V(j,u));return[p[0],G+lin(rise(h,V(j,u)),rise(hn,V(j,u)),v),p[1]]},panel,hn<TER?0xdadcd8:0x4d5358,{uv:(u,v)=>[u*66,v*(h-hn)],pane:hn<TER?[4.4,2.2,.22,0]:[4.4,3,.7,0]});
    // Below the overhang: a smooth pale wall that leans in, then a dark glass band where white trusses carry the step.
    const w0=.075,yb=Math.max(TER+2.2,h-lin(7,4.4,(top_+1-h)/12)),a=R(0,w0),b=R(1,w0),a0=R(0,.028),b0=R(1,.028),nx=(j:number)=>Math.max(TER+2.2,(hs[j]??h)-lin(7,4.4,(top_+1-(hs[j]??h))/12)),ya=(yb+nx(i-1))/2,yc=(yb+nx(i+1))/2,wall=(u:number,v:number):V3=>{const y=lin(TER,lin(ya,yc,u),v),k=Math.sin(v*1.57);return[lin(lin(a0[0],b0[0],u),lin(a[0],b[0],u),k),G+y,lin(lin(a0[2],b0[2],u),lin(a[2],b[2],u),k)]};
    m.surf(2,6,wall,panel,0xb4bac0,{uv:(u,v)=>[(i+u)*13,v*12],pane:[13,60,.62,.4]});
    m.quad([a[0],G+ya,a[2]],[b[0],G+yc,b[2]],[b[0],b[1]-.5,b[2]],[a[0],a[1]-.5,a[2]],panel,0x23292d,[1.6,3.1,.5,.4]);
    {const e=.05,p=wall(0,1),q=wall(1,1);m.beam([p[0],p[1]+e,p[2]],[q[0],q[1]+e,q[2]],.3,.3,panel,0xe8ebec,[9,9,.9,.4])}
    {const p=R(0,0,1.06),q=R(1,0,1.06);m.beam(p,q,.22,.2,bulb('sands'),0xffbe62)}
    {const p=wall(.5,1);for(const q of[-1,1]){const e=R(.5+q*.36,.004,.9);m.beam([p[0],p[1],p[2]],e,.42,.42,panel,0xf2f4f4,[9,9,1.5,.4])}}}
  // Street wall under the low edge.
  for(let i=0;i<N;i++){const a=S.street[i],b=S.street[i+1];m.quad([a[0],G-.5,a[1]],[b[0],G-.5,b[1]],[b[0],G+low,b[1]],[a[0],G+low,a[1]],panel,0xc9c6bc,[4.4,2.6,.16,0]);}
  // The podium's back to the street: louvred plant rooms, shutters and doors at the kerb, a long canopy, joints, downpipes and a coping.
  {const inn=S.foot.map(p=>{const l=Math.hypot(cx-p[0],cz-p[1]);return[p[0]+(cx-p[0])/l*2.2,p[1]+(cz-p[1])/l*2.2] as Pt}),isF=(p:Pt)=>S.front.some(q=>Math.hypot(q[0]-p[0],q[1]-p[1])<1);let k=seed;
    S.foot.forEach((p0,e)=>{const p1=S.foot[(e+1)%S.foot.length];if(isF(p0)&&isF(p1))return;const A=inn[e],B=inn[(e+1)%inn.length],L=Math.hypot(B[0]-A[0],B[1]-A[1]),u:Pt=[(B[0]-A[0])/L,(B[1]-A[1])/L],s=(A[0]-cx)*u[1]-(A[1]-cz)*u[0]>0?1:-1,nx=u[1]*s,nz=-u[0]*s,P=(t:number,w:number,y:number):V3=>[A[0]+u[0]*t+nx*w,G+y,A[1]+u[1]*t+nz*w],ry=Math.atan2(nx,nz),n=Math.max(1,Math.round(L/7.6)),l=L/n;
      m.beam(P(-.3,.15,TER+.35),P(L+.3,.15,TER+.35),.6,.9,panel,0xd3d1c8,[9,9,.2,0]);m.beam(P(0,1,4.7),P(L,1,4.7),2.1,.28,panel,0xcfcdc4,[4,2,.3,0]);m.beam(P(0,.12,6.2),P(L,.12,6.2),.3,.22,'plaster',0xa9a79d);m.beam(P(0,.1,13.6),P(L,.1,13.6),.26,.18,'plaster',0xa9a79d);
      for(let i=0;i<n;i++){k=(k*7+3)%11;const a=i*l,b=a+l,lv=(t0:number,t1:number,y0:number,y1:number,col:number,bar:number)=>{m.quad(P(t0,.06,y0),P(t1,.06,y0),P(t1,.06,y1),P(t0,.06,y1),'metal',col);for(let y=y0+.14;y<y1;y+=.28)f.beam(P(t0,.13,y),P(t1,.13,y),.14,.06,'metal',bar);for(const t of[t0,t1])f.beam(P(t,.14,y0),P(t,.14,y1),.12,.16,'metal',0x9a9e9b)};
        const q=P(a+.12,.16,0);f.cyl(.12,.12,TER-.4,'metal',0x9ea19c,{x:q[0],y:q[1],z:q[2]},8);m.box(.34,TER-1,.22,'plaster',0xc4c2b8,{x:P(a,.1,0)[0],y:G,z:P(a,.1,0)[2],ry});
        if(k%3===0)lv(a+.9,b-.9,7.2,12.8,0x33393b,0x8f9593);else if(k%3===1)lv(a+1.6,b-1.6,10.2,12.8,0x33393b,0x8f9593);else m.quad(P(a+.9,.06,7.4),P(b-.9,.06,7.4),P(b-.9,.06,9.6),P(a+.9,.06,9.6),curtain,0x20282c,[1.8,2.2,.3,k+seed]);
        if(k%4===0)lv(a+1,b-1.4,.1,4,0x6d7373,0x858b89);else if(k%4===1)lv(a+1.2,a+4,.1,3.4,0x33393b,0x777d7c);else if(k%4===2){const d=P(a+l/2,.06,0);f.box(1.9,2.3,.08,'metal',0x565e60,{x:d[0],y:d[1],z:d[2],ry});f.box(.04,2.3,.1,'metal',0x2d3233,{x:d[0],y:d[1],z:d[2],ry})}}})}
  // Clipped trees along the terrace.
  for(let i=2;i<n-1;i+=3){const p=F(i,-12.2,TER);if(inPoly(p[0],p[2],S.foot)){m.box(2,.7,2,'concrete',0x8f8a80,{x:p[0],y:p[1],z:p[2]});c.kit.veg.add('frangipani',p[0],p[2],{y:p[1]+.6,h:5.6,solid:false})}}
  // Groves on the forecourt: palms two and three deep whose crowns touch, with a broad tree at each break, as the photos show.
  {const r=c.rand(seed*7),bounds=box(q.map(p=>[p.x,p.z]));
    // The planting strip is less than 17 m from the curve. wet() only
    // considers buildings with a first vertex within another 40 m.
    const nearby=c.data.buildings.filter(b=>{
      if(S_IDS.has(b.id))return false;
      const [x,z]=b.poly[0];
      return x>=bounds.x0-60&&x<=bounds.x1+60&&z>=bounds.z0-60&&z<=bounds.z1+60
    });
    const wet=(x:number,z:number)=>c.world.terrain(x,z)===null||nearby.some(b=>Math.hypot(b.poly[0][0]-x,b.poly[0][1]-z)<40&&inPoly(x,z,b.poly));
    for(let i=3;i<n-3;){const len=8+Math.floor(r()*7);for(let k=0;k<len&&i+k<n-3;k+=1.55)for(const w of[9.2,12.6,16]){if(r()<.18)continue;const p=F(i+k+(r()-.5)*.8,w+(r()-.5)*1.1,0);if(!wet(p[0],p[2])){c.kit.veg.add('coconut',p[0],p[2],{h:7.4+r()*2.6,spread:1.15,solid:r()<.5});if(w<12||(p[0]*7.3+p[2])%1>.4)spot(c,p[0]-.5,p[2],3.6,.95)}}
      const p=F(i+len+1.6,12.5,0);if(!wet(p[0],p[2]))c.kit.veg.add(r()<.5?'angsana':'raintree',p[0],p[2],{h:11+r()*3.5,spread:.72});i+=len+4}}
  return bays}
/** Arched glass front between two feet with a glazed vault running inland to two more. */
function vault(c:EastCtx,m:Model,f:Model,a:Pt,b:Pt,a2:Pt,b2:Pt,h:number,h2:number,seed:number,front=true){const W=Math.hypot(b[0]-a[0],b[1]-a[1]),L=Math.hypot(a2[0]-a[0],a2[1]-a[1]),arc=(u:number)=>Math.pow(Math.sin(Math.PI*cl(u,.0,1)),.62);
  const P=(u:number,v:number,y:number):V3=>[lin(lin(a[0],a2[0],v),lin(b[0],b2[0],v),u),G+y,lin(lin(a[1],a2[1],v),lin(b[1],b2[1],v),u)],H=(u:number,v:number)=>arc(u)*lin(h,h2,v);
  m.surf(28,12,(u,v)=>P(u,v,H(u,v)),towerGlass,0xb9c9cc,{uv:(u,v)=>[u*W*1.25,v*L],pane:[2.4,3,4,seed]});
  if(front){const back=.05;m.surf(28,1,(u,v)=>P(u,back,v*H(u,back)),towerGlass,0xc3cccc,{uv:(u,v)=>[u*W,v*H(u,back)],pane:[2.4,2.7,4,seed+1]})}
  for(let k=0;k<=8;k++){const v=k/8,p:V3[]=[];for(let i=0;i<=28;i++)p.push(P(i/28,v,H(i/28,v)+.1));for(let i=1;i<p.length;i++)(k?f:m).beam(p[i-1],p[i],k?.3:1.1,k?.45:1.0,k?'plaster':panel,0xeeede8,[9,3,.8,0])}
  // Pale metal band over the doors.
  if(front){const p=P(.16,.03,4.6),q=P(.84,.03,4.6);m.beam(p,q,.7,1.5,panel,0xd4d3cd,[3,3,.4,0]);const e=P(.16,.12,6),g=P(.84,.12,6);m.beam([lin(p[0],e[0],.5),G+3.9,lin(p[2],e[2],.5)],[lin(q[0],g[0],.5),G+3.9,lin(q[2],g[2],.5)],L*.09,.2,'emissive',0x8a7352)}}
/** The great louvred shell over the main entrance: a shallow arch along the front that dips towards the bay, hung from an A-shaped mast at each end. */
function canopy(m:Model,f:Model,a:Pt,b:Pt,[in_,out]:[number,number],y0:number,rise:number){const L=Math.hypot(b[0]-a[0],b[1]-a[1]),tx=(b[0]-a[0])/L,tz=(b[1]-a[1])/L,ox=tz,oz=-tx;
  const P=(u:number,v:number,d=0):V3=>{const e=Math.pow(Math.sin(Math.PI*cl(u*.96+.02)),.55),w=lin(in_,lin(2,out,e),v);return[a[0]+tx*u*L+ox*w,G+y0-3.5+rise*e+1.6*Math.sin(v*2.2)-3.4*v*v-d,a[1]+tz*u*L+oz*w]};
  m.surf(36,10,(u,v)=>P(u,v),panel,0xc4ced8,{uv:(u,v)=>[u*L,v*26],pane:[9,.62,.05,0]});m.surf(36,3,(u,v)=>P(u,v,.45),panel,0x8d9499,{uv:(u,v)=>[u*L,v*26],pane:[2.2,.62,.30,0]});m.surf(36,1,(u,v)=>P(u,1,v*.6),panel,WHITE,{uv:(u,v)=>[u*L,v],pane:[9,2,.7,0]});
  for(let i=1;i<12;i++)for(let k=1;k<=7;k++)f.beam(P(i/12,(k-1)/7,-.12),P(i/12,k/7,-.12),.3,.3,'plaster',0xe6eaec);
  for(const u of[.07,.9]){const top=P(u,.18);top[1]=G+38;for(const s of[-1,1]){const q:V3=[top[0]+tx*s*4.2-ox*2,G+16,top[2]+tz*s*4.2-oz*2];m.bar(q,top,.6,panel,0xf2f4f4,10,.34)}for(const e of u<.5?[.12,.24,.36,.48]:[.52,.64,.76,.86])f.bar(top,P(e,.82),.07,'plaster',0xdfe3e4,4)}}
export function buildShoppes(c:EastCtx){const m=new Model(c.root,'shoppes'),f=new Model(c.root,'shoppes-fine');SHOPFRONTS.length=0;
  SHOPFRONTS.push(...shell(c,m,f,THEATRE,31),...shell(c,m,f,CASINO,37),...shell(c,m,f,EXPO,43));
  vault(c,m,f,[308,169],[327,124],[356,241],[382,214],17.5,13,51);c.world.addWall([309,168],[326.5,125],-5,20);
  canopy(m,f,[299,190],[338,98],[-9,17],19,5.5);
  vault(c,m,f,[379,16],[385,-4],[475,93],[482,76],15,14,53);c.world.addWall([379,16],[385,-4],-5,20);
  // South face of the Expo: concrete frame with open bays, and the arched end of the canopy.
  {const s:Pt[]=[[163,357],[186,374],[206,389],[224,399],[251,411]],k=curve(s,20);for(let i=0;i<20;i++){const a=k.at[i],b=k.at[i+1],ox=-a.tz,oz=a.tx;for(const y of[5.2,9.3,13.4,16.6])m.beam([a.x+ox*.6,G+y,a.z+oz*.6],[b.x+ox*.6,G+y,b.z+oz*.6],1.4,1.15,'plaster',0xdedbd2);m.box(.9,16.5,1.1,'plaster',0xdedbd2,{x:a.x+ox*.7,y:G,z:a.z+oz*.7,ry:Math.atan2(a.tx,a.tz)});m.quad([a.x+ox*.15,G,a.z+oz*.15],[b.x+ox*.15,G,b.z+oz*.15],[b.x+ox*.15,G+16,b.z+oz*.15],[a.x+ox*.15,G+16,a.z+oz*.15],curtain,0x20282c,[2.4,4.1,.6,60+i])}}
  vault(c,m,f,[148,348],[172,372],[163,335],[190,356],14.5,15.5,57);
  // Rain Oculus: a clear dish in the deck.
  {const x=300,z=119;m.add(new T.TorusGeometry(11,.28,8,72).rotateX(Math.PI/2),'plaster',0xe9e8e4,{x,y:G+1.05,z});/* The wall is granite slabs, washed from a slot at its foot, and the light runs out over the paving. */m.surf(72,4,(u,v)=>{const a=u*Math.PI*2,r=lin(11.2,11.1,v);return[x+Math.cos(a)*r,G+v,z+Math.sin(a)*r]},panel,0xb9b5ab,{uv:(u,v)=>[u*70.4,v],pane:[1.28,1.02,.2,0],glow:(_u,v)=>.16+.62*(1-v)**2.2});for(let i=0;i<14;i++)lamp(c,x+Math.cos(i*.4488)*13,z+Math.sin(i*.4488)*13,5.5,0xffe0b8,.5);m.surf(60,8,(u,v)=>{const a=u*Math.PI*2,r=lin(10.9,1,v);return[x+Math.cos(a)*r,G+1.1-.0*v+.12*Math.cos(v*3),z+Math.sin(a)*r]},curtain,0x6fa3ad,{uv:(u,v)=>[u*60,v*10],pane:[3.33,2.5,.7,2]});const ring:Pt[]=[];for(let i=0;i<20;i++)ring.push([x+Math.cos(i*.3142)*11.3,z+Math.sin(i*.3142)*11.3]);c.world.addPoly(ring,-5,G+1.3,false)}
  // Names: only the eight waterfront tenants whose place on the promenade is confirmed. Every other bay stays blank.
  // Across the water the shops and terraces are a row of white points, dark once they shut ("Singapore (2026) - 299").
  const D=new Dots(),r=c.rand(99);for(const s of SHOPFRONTS)for(let k=0;k<4;k++){if(r()<.2)continue;const t=r(),o=1+7*r()*r(),l=Math.hypot(s.b[0]-s.a[0],s.b[1]-s.a[1]);D.add(lin(s.a[0],s.b[0],t)-(s.b[1]-s.a[1])/l*o,G+1.4+2.6*r(),lin(s.a[1],s.b[1],t)+(s.b[0]-s.a[0])/l*o,r()<.6?0xfff6ea:0xffe0b4,.35+.65*r()*r(),k?99:'apple')}c.root.add(D.bake(()=>(c.env.scene.fog as T.FogExp2).density));
  for(const s of SHOPFRONTS){const x=(s.a[0]+s.b[0])/2,z=(s.a[1]+s.b[1])/2,l=Math.hypot(s.b[0]-s.a[0],s.b[1]-s.a[1]),dx=(s.b[0]-s.a[0])/l,dz=(s.b[1]-s.a[1])/l;lamp(c,x-dz*5,z+dx*5,15,0xffd6a4,.3);/* the rest goes dark shop by shop */lamp(c,x-dz*7,z+dx*7,17,0xffdcb0,10.45)}
  const KIOSK:[string,string][]=[['w679034072','#01-87'],['w679034073','#01-84'],['w679034074','#01-85']];
  const pl='places' in c?Signs.along((c as any).places,/^Waterfront Promenade \(Marina Bay Sands\)$/).filter(p=>p.unit?.startsWith('#01-')):[],used=new Map<number,typeof pl[0]>();
  for(const[id,unit]of KIOSK)kiosk(c,m,f,id,pl.find(p=>p.unit===unit));
  for(const p of pl){if(KIOSK.some(k=>k[1]===p.unit))continue;let best=-1,d=60;SHOPFRONTS.forEach((s,i)=>{if(used.has(i))return;const e=Math.hypot((s.a[0]+s.b[0])/2-p.x,(s.a[1]+s.b[1])/2-p.z);if(e<d){d=e;best=i}});if(best>=0)used.set(best,p)}
  SHOPFRONTS.forEach((s,i)=>{const p=used.get(i);c.kit.signs.shopfront({a:s.a,b:s.b,y:s.y,height:s.h,name:p?.name,type:p?.type??'shop',unit:p?.unit})});
  m.flush();f.flush({noMirror:true,cast:false})}
/** Free-standing glass restaurant on the promenade: a deep flat roof on slim posts, glazed all round, terrace umbrellas. */
function kiosk(c:EastCtx,m:Model,f:Model,id:string,p?:{name:string;type:string;unit?:string}){let q=building(c,id).poly;if(Math.hypot(q[0][0]-q[q.length-1][0],q[0][1]-q[q.length-1][1])<.1)q=q.slice(0,-1);const cx=q.reduce((s,v)=>s+v[0],0)/q.length,cz=q.reduce((s,v)=>s+v[1],0)/q.length,H=3.7,grow=(k:number)=>q.map(v=>{const l=Math.hypot(v[0]-cx,v[1]-cz);return[cx+(v[0]-cx)*(l+k)/l,cz+(v[1]-cz)*(l+k)/l] as Pt});
  m.prism(grow(1.9),G+H,G+H+.18,'timber',0x9a7450);m.prism(grow(2.0),G+H+.18,G+H+.52,panel,0xe6e4dc,[3,3,.35,0]);m.prism(grow(-.5),G+H+.52,G+H+1.1,'metal',0x7d8385);m.prism(grow(.12),G-.1,G+.1,'granite',0x5b5a57);
  let s2=0;for(let i=0;i<q.length;i++){const a=q[i],b=q[(i+1)%q.length];s2+=a[0]*b[1]-b[0]*a[1]}const ring=s2>0?q:q.slice().reverse();let best=0,bs=-1e9;ring.forEach((a,i)=>{const b=ring[(i+1)%ring.length],l=Math.hypot(b[0]-a[0],b[1]-a[1]),nx=(b[1]-a[1])/l,s=l*(1-nx);if(s>bs){bs=s;best=i}});
  ring.forEach((a,i)=>{const b=ring[(i+1)%ring.length],l=Math.hypot(b[0]-a[0],b[1]-a[1]);/* seen from outside, left to right */c.kit.signs.shopfront({a:b,b:a,y:G+.08,height:H-.1,name:i===best?p?.name:undefined,type:p?.type??'cafe',unit:i===best?p?.unit:undefined,awning:false});lamp(c,(a[0]+b[0])/2,(a[1]+b[1])/2,8,0xffcf98,.3);m.box(.16,H,.16,'metal',0x33393c,{x:grow(1.5)[0][0]*0+a[0]+(a[0]-cx)*.14,y:G,z:a[1]+(a[1]-cz)*.14})});
  c.world.addPoly(q,-5,G+H+1)}
