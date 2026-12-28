import {editsOf} from '../core/family';
import * as T from 'three';import {Site,curtain,panel,inset,around,lin,type Ctx,type Pt,type V3} from './util';import {centroid,inPoly} from '../core/geo';import {NIGHT_GLSL} from '../kit/night';
/* By night, from three photos whose clocks fit their skies (Commons, 2012 to 2024, 19:44, 21:07 and one from the roof): warm lines of light along the
   26th and 50th storeys and the edges of both gardens, the crown lit from its foot, one column of stair lamps in the slot of each end wall, and small
   windows of every colour. The same rooms are lit up and down a stack, because the same room is the living room on every floor. */
/** A landmark material with night lights of its own. `glsl` adds to `lit`, with vQ in metres and vP the pane. */
function relit(from:T.MeshStandardMaterial,name:string,keep:string,glsl:string){const m=from.clone();m.name=name;m.userData={pane:true};
  m.onBeforeCompile=(sh,r)=>{editsOf(from).call(from,sh,r);let f=sh.fragmentShader;const has=(q:RegExp)=>q.test(f);
    /* After every declaration of the shared glass, which it needs. */f=f.replace('void main() {',`${has(/uniform[^;]*\buSun\b/)?'':'uniform vec3 uSun;'}${has(/float nLate\(/)?'':NIGHT_GLSL}\nvoid main() {`)
      .replace('#include <lights_physical_fragment>',`{vec3 lit=vec3(0.);${glsl}totalEmissiveRadiance=${keep}+lit*uNight;}\n#include <lights_physical_fragment>`);sh.fragmentShader=f};
  m.customProgramCacheKey=()=>'sg-relit-'+name;return m}
/* Glass of the flats. Pane: width and height of a cell, .55 for the daytime look of the shared glass, the tower's number. Plus 20 on an end wall, whose sixth pane is the stair. */
const flats=relit(curtain,'flats','emissive+mir',`vec2 q=vQ/vP.xy,i=floor(q),f=fract(q),e=fwidth(q);float end=step(19.5,vP.w),s=fract((vP.w-20.*end)*.137+.31),nr=1.-smoothstep(.4,1.,max(e.x,e.y)),stair=end*step(abs(i.x-5.),.5);
  float room=floor(i.x/2.),k=mod(room+floor(s*9.),3.),flat_=floor((room+floor(s*9.))/3.),u=nh(vec2(flat_*1.7+vP.w*13.,i.y*1.3)),h=nh(vec2(room*2.3+vP.w*7.,i.y*1.9)+4.),sh=uLife.x;
  float on=step(u,sh)*max(step(k,.5),step(h,.30))*(.35+.95*h*h),avg=sh*(1.+2.*.30)/3.*.67,pane=smoothstep(.20-e.y,.20+e.y,f.y)*(1.-smoothstep(.93-e.y,.93+e.y,f.y));
  vec3 c=mix(nHomeMean(.45),nHome(fract(u*57.),.45),nr);lit=c*N_HOME*.8*mix(avg,on,nr)*mix(.73,pane,nr)*(.6+.5*f.y);
  lit=mix(lit,vec3(1.,.90,.74)*nOn(s)*1.1*mix(.36,(1.-smoothstep(.62-e.y,.62+e.y,f.y))*smoothstep(.2-e.y,.2+e.y,f.y)*(1.-smoothstep(.30-e.x,.30+e.x,abs(f.x-.5))),nr),stair);
  /* The garden floors stand open: their ceilings glow behind the columns. */float w=max(e.y*vP.y,.01),g=clamp((vQ.y-69.2)/w+.5,0.,1.)*clamp((72.2-vQ.y)/w+.5,0.,1.)*(1.-end);lit=mix(lit,vec3(1.,.80,.46)*.55*nOn(s)*(.7+.3*cos(vQ.x*2.1)),g);`);
/* The fins of the crown, washed from lamps at their foot. */
const fins=relit(panel,'fins','totalEmissiveRadiance',`lit=vColor.rgb*vec3(1.,.86,.58)*(.16+.95*exp(-max(vQ.y,0.)/1.5));`);
const LINE=0xc79a55;
// The Pinnacle@Duxton: seven 50-storey HDB towers in a hooked line, tied together by gardens in the air at the 26th and 50th storeys.
export const TOWERS=['w97585681','w97585687','w97585679','w97585684','w97585685','w97585682','w97585683'],LINKS=['r4714989-0','r4714989-1','r4714989-2','r4714989-3','r4714989-4','r4714989-5','r4714989-6','r4714989-7'];
/** Fifty floors of precast on seven towers take 90 ms to draw up, so each tower gets a frame of its own. */
const rest=()=>new Promise<void>(r=>setTimeout(r,8));
export async function build(c:Ctx){const s=new Site(c,-1636,900,0,1000),Y=s.y,A=s.all,N=s.near,F=s.far,FL=2.94,HT=150,W=0xe9eae7,GY=0x7f878c,DK=0x24303a;const r=c.rand(50);
  for(const[ti,id]of TOWERS.entries()){await rest();const p=s.poly(id),q=inset(p,.55);q.forEach((a,i)=>{const b=q[(i+1)%q.length],L=Math.hypot(b[0]-a[0],b[1]-a[1]),end=L<30;A.wall([a,b],Y+4,Y+HT,flats,DK,[end?L/11:1.35,FL,.55,end?ti+20:ti],{open:true})});A.wall(inset(p,1.6),Y-6,Y+4,curtain,0x4b4f4e,[3,4.4,.7,ti]);A.cap(p,Y+HT,'timber',0x8c6e50);A.cap(p,Y+4,'concrete',0xb4b2ac);s.solid(p);
    for(let i=0;i<4;i++){const a=p[i],b=p[(i+1)%4],L=Math.hypot(b[0]-a[0],b[1]-a[1]),t:Pt=[(b[0]-a[0])/L,(b[1]-a[1])/L],m=centroid(p),mid:Pt=[(a[0]+b[0])/2,(a[1]+b[1])/2];let n:Pt=[t[1],-t[0]];if((mid[0]-m[0])*n[0]+(mid[1]-m[1])*n[1]<0)n=[-n[0],-n[1]];const at=(u:number,d:number,y:number):V3=>[a[0]+t[0]*u+n[0]*d,Y+y,a[1]+t[1]*u+n[1]*d],ry=-Math.atan2(t[1],t[0]);
      if(L<30){// End walls: a plain grey plane with a deep slot of windows down the middle.
        for(const[u0,u1]of[[0,L*.38],[L*.62,L]])A.beam(at(lin(u0,u1,.5),-.2,3),at(lin(u0,u1,.5),-.2,HT+1),.1,.1,panel,GY);
        for(const[u0,u1]of[[0,L*.4],[L*.6,L]]){const g=[at(u0,.05,3.5),at(u1,.05,3.5),at(u1,.05,HT+1.2),at(u0,.05,HT+1.2)];const flip=(g[1][0]-g[0][0])*n[1]-(g[1][2]-g[0][2])*n[0]>0;A.quad(...(flip?[g[1],g[0],g[3],g[2]]:g) as [V3,V3,V3,V3],panel,GY,[30,FL,.12,0])}continue}
      // Long walls: white precast strips that jog from floor to floor, windows and planters in the gaps.
      const nb=Math.round(L/2.95),bw=L/nb;for(let k=0;k<nb;k++){let f=1,left=r()<.5;const solid=k===0||k===nb-1;while(f<51){const run=solid?6:1+(r()*4|0),g=Math.min(51,f+run),w=solid?1.5:.75+r()*.75,u=k*bw+(solid?(k?bw-w/2:w/2):left?w/2+.1:bw-w/2-.1),h=(g-f)*FL-.02,y=f*FL+1.1;
          if(y+h<HT+2){const e=at(u,.05,y);N.box(w,h,1.1,panel,W,{x:e[0],y:e[1],z:e[2],ry,pane:[9,FL,.2,0]});const o=at(u,.6,y+h/2);F.box(w,h,.1,panel,W,{x:o[0],y:Y+y,z:o[2],ry})}f=g;left=!left}
        // Crown: every strip runs on above the roof.
        const e=at((k+.5)*bw,.05,HT);A.box(1.35,5,1.1,fins,W,{x:e[0],y:e[1],z:e[2],ry,pane:[9,3,0,0]})}
      for(let f=1;f<50;f++){const e=at(L/2,.15,f*FL+3.9);N.box(L-1,.62,.5,panel,f%7===3?0x8d9aa2:0xb9bfc0,{x:e[0],y:e[1]-FL,z:e[2],ry,pane:[2.95,.62,.1,0]})}
      for(const y of[26*FL-2.6,50*FL-.5]){const e=at(L/2,.3,y);A.box(L+.4,1,1.2,panel,W,{x:e[0],y:e[1],z:e[2],ry,pane:[6,1,.3,0]});const l=at(L/2,.94,y+.92);A.box(L+.4,.24,.14,'emissive',LINE,{x:l[0],y:l[1],z:l[2],ry})}}
    const m=centroid(p);A.wall(inset(p,5),Y+HT,Y+HT+4.4,panel,0xc7c9c6,[3,2.2,.35,0]);A.prism(inset(p,4.4),Y+HT+4.4,Y+HT+5,'plaster',0xd8d9d5);A.wall(inset(p,.2),Y+HT+.1,Y+HT+1.5,panel,0xdfe1df,[.16,1.4,.12,0]);s.glow(m[0],m[1],26,0xfff0d0,.5)}
  await rest();
  // The two garden levels: thick dark decks on trusses, planted edge to edge.
  LINKS.forEach((id,k)=>{const p=s.poly(id),big=inset(p,-1.1);for(const y of[72.4,147.2]){A.prism(inset(big,1.7),Y+y-3.4,Y+y-1.2,'metal',0x3a4146);A.prism(big,Y+y-1.2,Y+y+.7,'metal',0x4b5459);A.cap(inset(big,.3),Y+y+.76,'rock',0x4f6f30);A.wall(big,Y+y+.7,Y+y+2.1,panel,0xb9c0c2,[.18,1.4,.25,0]);A.wall(inset(big,-.04),Y+y+.40,Y+y+.66,'emissive',LINE);
      const m=centroid(p);for(let i=0;i<4;i++){const q=p[i%p.length],f=.35+r()*.4;s.tree(i%2?'frangipani':'fanpalm',lin(m[0],q[0],f),lin(m[1],q[1],f),{y:Y+y+.7,h:3.2+r()*2.4})}for(let i=0;i<5;i++){const q=around(inset(big,1.1),5)[i].p;s.tree('shrub',q[0],q[1],{y:Y+y+.7,h:1.1+r()})}}
    void k});
  // Planted car park roof between the towers.
  await rest();
  const pod=s.poly('w325836609');A.wall(pod,Y-6,Y+5,panel,0xc2c0b8,[5,1.6,.12,0]);A.cap(pod,Y+5,'rock',0x4a5b34);A.wall(inset(pod,-.15),Y+4.6,Y+6,'plaster',0xd4d3cd);s.solid(pod,Y-8,Y+5);for(let i=0;i<14;i++){const q=around(inset(pod,9),14)[i].p;if(inPoly(q[0]+1.5,q[1]+1.5,inset(pod,2)))s.tree(['yellowflame','frangipani','seaalmond'][i%3] as any,q[0]+r()*3,q[1]+r()*3,{y:Y+5,h:5+r()*4})}s.done()}
