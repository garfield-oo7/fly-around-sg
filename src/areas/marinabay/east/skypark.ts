import * as T from 'three';
import {uniforms,SKYPIC_GLSL} from '../../../core/env';
import {mat,type MatName} from '../../../core/materials';
import type {Pt,V3} from '../../../core/types';
import {bulb,Dots,LAMP_GLSL,lampNo} from '../lamps';
import {Model,panel,veil,lin,type EastCtx} from './util';

type Section={x:number;z:number;n:Pt;a:number;b:number};
type Finish=MatName|T.Material;
const chalk=0xeeeadd,stripLight=0x976c49,brass=0xb18a4b,frame=0x353435,teak=0x875132,cream=0xffdfaa;

// The city's street lighting lives at ground level. Light these tables from
// their own overhead fixtures without casting any glow on the roads below.
const lamps=[new T.Vector4(),new T.Vector4(),new T.Vector4()];
const finishes=new Map<MatName,T.MeshStandardMaterial>();
function terraceFinish(name:MatName){
  const got=finishes.get(name);
  if(got)return got;
  const base=mat(name),lit=base.clone();
  lit.name='skypark-'+name;
  lit.onBeforeCompile=(sh,r)=>{
    base.onBeforeCompile(sh,r);
    sh.uniforms.uCounters={value:lamps};
    sh.fragmentShader=sh.fragmentShader.replace('#include <common>',`#include <common>
      ${LAMP_GLSL}
      uniform vec4 uCounters[3];
      float poolOfLight(vec2 p,vec4 counter,float halfSpan){
        vec2 d=p-counter.xy;
        vec2 q=vec2(dot(d,counter.zw),dot(d,vec2(-counter.w,counter.z)));
        float end=1.-smoothstep(halfSpan-3.,halfSpan+4.,abs(q.x));
        float tables=1.-smoothstep(3.2,8.4,abs(q.y));
        vec2 lamp=vec2(mod(q.x+3.,6.)-3.,abs(q.y)-2.2);
        float wash=.18+.46/(1.+.52*dot(lamp,lamp));
        float bar=(1.-smoothstep(5.,6.,abs(q.x)))*(1.-smoothstep(1.,3.4,abs(q.y-1.5)));
        return end*tables*wash+.58*bar;
      }`)
      .replace('#include <opaque_fragment>',`
        float reach=poolOfLight(wp.xz,uCounters[0],19.5)+poolOfLight(wp.xz,uCounters[1],28.)+poolOfLight(wp.xz,uCounters[2],26.);
        float lit=lampOn(${lampNo('tower').toFixed(1)},wp);
        outgoingLight+=lit*diffuseColor.rgb*(vec3(.048,.054,.069)+reach*vec3(1.,.63,.34));
        #include <opaque_fragment>`);
  };
  lit.customProgramCacheKey=()=>base.customProgramCacheKey()+'-skypark-2';
  finishes.set(name,lit);
  return lit
}

// Reflections use the same sky and sun as the bay. The steps and bathers are
// below the water, so the reflected fraction also sets the sheet's opacity.
const water=new T.MeshStandardMaterial({vertexColors:true,transparent:true,depthWrite:false,roughness:.23});
water.name='skypark-water';
water.onBeforeCompile=sh=>{
  Object.assign(sh.uniforms,uniforms);
  sh.vertexShader=sh.vertexShader.replace('#include <common>','#include <common>\nvarying vec3 vPool;')
    .replace('#include <begin_vertex>','#include <begin_vertex>\nvPool=(modelMatrix*vec4(position,1.)).xyz;');
  sh.fragmentShader=sh.fragmentShader.replace('#include <common>',`#include <common>
    varying vec3 vPool;
    uniform vec3 uSun,uSunCol,uHaze;
    uniform float uNight,uTime;
    ${SKYPIC_GLSL}`)
    .replace('#include <opaque_fragment>',`
    vec3 view=normalize(cameraPosition-vPool);
    vec2 q=vPool.xz;
    float t=uTime;
    vec2 ripples=sin(q*vec2(4.7,3.1)+t*vec2(.8,-.5)+1.5*sin(q.yx*2.2+t*.6));
    ripples+=.52*sin(q.yx*vec2(9.,7.)-t+sin(q*5.2-t));
    vec3 n=normalize(vec3(ripples.x*.037,1.,ripples.y*.037));
    vec3 reflected=reflect(-view,n);
    float grazing=pow(1.-clamp(dot(view,n),0.,1.),3.);
    float light=max(0.,dot(reflected,uSun));
    vec3 sky=sgSkyPic(reflected,1.2)+uSunCol*uSkM.z*(pow(light,620.)*4.+pow(light,54.)*.18);
    vec3 glow=vec3(.004,.29,.36)*(.55+.45*cos(dot(q,vec2(.72,.31))+.18*ripples.x));
    outgoingLight=mix(outgoingLight*.72+glow*(.12+.84*uNight),sky,.08+.86*grazing);
    diffuseColor.a=.64+.35*grazing;
    #include <opaque_fragment>`);
};
water.customProgramCacheKey=()=>'skypark-water-1';

export function buildSkyPark(c:EastCtx,m:Model,fine:Model,sections:Section[],deck:number,lip:number){
  const N=sections.length-1,Y=deck+.7,W=c.world,dots=new Dots(),light=bulb('tower'),rand=c.rand(5507);
  // Index along the hull from the south. Transverse distances are metres
  // towards the Gardens. Interpolate on the hull itself, including its prow.
  function point(i:number,v:number,y=0):V3{
    const j=Math.min(Math.floor(i),N-1),a=sections[j],b=sections[j+1];
    return [lin(a.x+a.n[0]*v,b.x+b.n[0]*v,i-j),Y+y,lin(a.z+a.n[1]*v,b.z+b.n[1]*v,i-j)]
  }
  function foot(i:number,v:number):Pt{const [x,,z]=point(i,v);return [x,z]}
  const rim=(i:number,s:number)=>s<0?-sections[i].a:sections[i].b;
  function strip(first:number,last:number,west:(i:number)=>number,east:(i:number)=>number){
    const edge:Pt[]=[];
    for(let i=first;i<=last;i++)edge.push(foot(i,west(i)));
    for(let i=last;i>=first;i--)edge.push(foot(i,east(i)));
    return edge
  }
  const floor=strip(0,N,i=>rim(i,-1),i=>rim(i,1)),closed:Pt[][]=[];
  const start=22,end=70,inside=-6.85,overflow=(i:number)=>rim(i,-1)+.52;
  const pool=strip(start,end,overflow,()=>inside);
  W.addSurface(floor,Y,[pool],1.8);
  // If a wader attempts to climb straight onto the lip or an end wall,
  // the next reachable surface below deck must never be the street.
  W.addSurface(floor,Y-1.08);
  const lipLine=Array.from({length:end-start+1},(_,k)=>foot(start+k,overflow(start+k)));
  W.addRail(lipLine,Y-1.2,Y+1.16);
  // Split the deck at the basin. Its upper edge is flush with the stone coping.
  function paving(first:number,last:number,left:(i:number)=>number,right:(i:number)=>number,material:Finish,col:number){
    m.surf(last-first,1,(u,v)=>{
      const i=first+Math.round(u*(last-first));
      return point(i,lin(left(i),right(i),v))
    },material,col,{flip:true,uv:(u,v)=>[u*(last-first)*3.07,38*v],pane:[1.2,.9,.05,1]})
  }
  const west=(i:number)=>rim(i,-1),east=(i:number)=>rim(i,1);
  paving(0,start,west,east,terraceFinish('timber'),0xad815d);
  paving(start,end,()=>inside,east,terraceFinish('stone'),0xd9cdb6);
  paving(start,end,west,overflow,'stone',0x637375);
  paving(end,94,west,east,terraceFinish('timber'),0xad815d);
  paving(94,N,west,east,terraceFinish('timber'),0xb38d64);
  W.addPoly(floor,Y-1.2,Y+1.55,false);
  for(const s of [-1,1]){
    for(let i=1;i<=N;i++){
      const a=rim(i-1,s),b=rim(i,s);
      const A=(h:number,o=0)=>point(i-1,a+s*o,h),B=(h:number,o=0)=>point(i,b+s*o,h);
      m.quad(A(-lip-.7),B(-lip-.7),B(0),A(0),panel,0xc4c6c5,[3,3,.5,0]);
      fine.beam(A(-1.6,.09),B(-1.6,.09),.13,.16,light,cream);
      if(s<0&&i>start&&i<=end)continue;
      fine.quad(A(.05),B(.05),B(1.21),A(1.21),veil,0x9dcccd);
      fine.beam(A(.05),B(.05),.13,.1,'metal',frame);
      fine.beam(A(1.22),B(1.22),.068,.067,'metal',0xd8d7ca);
      fine.beam(B(0),B(1.22),.056,.062,'metal',0xbfc4c4)
    }
  }
  // The hotel pool (w251802411) reaches nearly to the bay edge between
  // towers 1 and 3. A shallow shelf and two lower treads run the full length.
  const levels=[[0,-.23],[1.65,-.49],[2.04,-.77],[2.43,-1.08]];
  levels.forEach(([offset,h],j)=>{
    const outer=levels[j+1];
    const band=strip(start,end,outer?()=>inside-outer[0]:overflow,()=>inside-offset);
    W.addSurface(band,Y+h);
    m.prism(band,Y-1.29,Y+h,'tile',j===0?0xbadeda:0x55a8b4)
  });
  for(let i=start;i<end;i++){
    const a=overflow(i),b=overflow(i+1);
    fine.beam(point(i,a,-.035),point(i+1,b,-.035),.09,.09,'granite',0x446a72);
    fine.beam(point(i,inside+.11,-.02),point(i+1,inside+.11,-.02),.24,.07,'stone',chalk);
    fine.beam(point(i,a-.28,.015),point(i+1,b-.28,.015),.28,.03,'metal',frame)
  }
  m.surf(end-start,4,(u,v)=>{
    const i=start+Math.round(u*(end-start));
    return point(i,lin(overflow(i),inside,v),-.058)
  },water,0x28bace,{flip:true});
  for(const i of [start,end]){
    const a=overflow(i);
    W.addWall(foot(i,a),foot(i,inside),Y-1.2,Y+1.1,false);
    fine.quad(point(i,a,-1.1),point(i,inside,-1.1),point(i,inside,.76),point(i,a,.76),veil,0x9dc3c4);
    fine.beam(point(i,a,.77),point(i,inside,.77),.07,.07,'metal',0xcdc8be)
  }
  for(const i of [28,44,60])for(const k of [-.23,.23]){
    const rail=[point(i+k,inside+.12),point(i+k,inside+.12,.9),point(i+k,inside-1.5,.85),
      point(i+k,inside-2.55,.04),point(i+k,inside-2.55,-1.08)];
    for(let j=1;j<rail.length;j++)fine.bar(rail[j-1],rail[j],.032,'metal',0xd9d4c8);
    W.addWall(foot(i+k,inside+.12),foot(i+k,inside-2.55),Y-1.1,Y+.9,false)
  }

  // Rigid furniture uses a local tangent frame. Its barriers and landing
  // exclusions use the same corners as its visible footprint.
  function local(i:number,v:number){
    const [x,z]=foot(i,v),j=Math.round(i),[nx,nz]=sections[j].n;
    const ry=Math.atan2(nz,-nx);
    function p(u:number,d:number,h:number):V3{return [x+nz*u+nx*d,Y+h,z-nx*u+nz*d]}
    function at(u:number,d:number,h:number){
      const [x,y,z]=p(u,d,h);return {x,y,z,ry}
    }
    function box(u:number,d:number,y:number,l:number,w:number,h:number,mt:Finish,col:number,model=fine){
      model.box(w,h,l,typeof mt==='string'?terraceFinish(mt):mt,col,at(u,d,y))
    }
    function solid(u:number,d:number,l:number,w:number,h:number){
      const r:Pt[]=[];
      for(const [a,b] of [[-1,-1],[1,-1],[1,1],[-1,1]]){
        const [x,,z]=p(u+a*l/2,d+b*w/2,0);r.push([x,z])
      }
      closed.push(r);
      W.addPoly(r,Y-.12,Y+h,h>1.5)
    }
    function post(u:number,d:number,r:number,h:number){
      const [x,,z]=p(u,d,0);
      W.addPost(x,z,r,Y-.1,Y+h)
    }
    function sign(text:string,u:number,d:number,y:number,size:number,side=-1){
      const [x,,z]=p(u,d,y);
      c.kit.signs.text(text,{x,y:Y+y,z,h:Math.atan2(nx*side,-nz*side),size,color:cream,font:'light',glow:.9})
    }
    return {p,at,box,solid,post,sign}
  }

  for(const [i,v] of [[17,3],[81,2]]){
    const {at,box,solid,sign}=local(i,v);
    m.box(12,14.3,25,panel,0xd9dadb,{...at(0,0,0),pane:[2.4,1.9,.25,0]});
    solid(0,0,25.57,12.47,14.3);
    box(0,0,14.3,25.5,12.5,.4,'metal',0xb9bcbd,m);
    for(const u of [-6,2,4])box(u,1,14.7,1.3,1.1,1.3,'metal',0x6d7071);
    for(const u of [-1,1]){
      box(u*12.57,0,0,.15,11.97,4.6,'granite',0x514a41);
      for(let j=-7;j<=7;j++)box(u*12.68,j*.78,.15,.21,.12,4.3,'timber',teak);
      box(u*12.61,0,10.45,.22,10.9,2.33,'metal',0x474c49);
      for(let j=0;j<7;j++)box(u*12.78,0,10.53+.34*j,.19,11.12,.074,'metal',0x939691)
    }
    for(const side of [-1,1]){
      box(0,side*6.01,10.45,23.4,.15,2.33,'metal',0x464844);
      for(let j=0;j<7;j++)box(0,side*6.15,10.53+.34*j,23.6,.18,.074,'metal',0xadaca5);
      box(0,side*6.22,9.81,24.32,.62,.28,'plaster',0xd6d6cd);
      box(0,side*6.21,5.36,24.32,.54,.26,'plaster',0xd6d6cd);
      box(0,side*6.03,0,24.9,.12,3.86,'granite',0x393a37);
      box(0,side*6.12,3.78,24.9,.14,.055,light,stripLight);
      for(const u of [-6,0,6]){
        box(u,side*6.13,0,2.4,.14,2.6,'metal',brass);
        for(const s of [-1,1])box(u+s*.5,side*6.21,0,.97,.05,2.4,'metal',0x79746b);
        box(u,side*6.24,2.77,.52,.04,.11,light,cream)
      }
      sign('57',3,side*6.13,1.85,.68,side)
    }
  }

  function lamp(p:V3,size=.26){
    dots.add(...p,cream,size,'tower')
  }
  function umbrella(i:number,v:number,r:number,red=false){
    const {at,box,post,p}=local(i,v);
    const h=2.53;
    fine.cyl(.045,.04,h+.5,'metal',0x5f5347,at(0,0,0),6);post(0,0,.27,h);
    fine.cyl(.27,.25,.065,'granite',0x675f54,at(0,0,0),8);
    box(0,0,h+.52,.075,.075,.12,'metal',brass);
    const edge=(k:number,y=0):V3=>p(Math.cos(k*Math.PI/4)*r,Math.sin(k*Math.PI/4)*r,h+y);
    for(let k=0;k<8;k++){
      const col=red?(k%2?0xa6211c:0xbd3029):(k%2?0xdac6a1:0xe9dabc);
      const canopy=new T.BufferGeometry();
      canopy.setAttribute('position',new T.Float32BufferAttribute([...edge(k+1),...edge(k),...p(0,0,h+.56)],3));
      fine.add(canopy,terraceFinish('fabric'),col);
      fine.quad(edge(k,-.11),edge(k+1,-.11),edge(k+1),edge(k),'fabric',col);
      fine.bar(edge(k),p(0,0,h+.51),.016,'metal',0x624e3a,4)
    }
  }
  function planter(i:number,v:number,l:number,w:number,palm:boolean){
    const {p,box,post,solid}=local(i,v);
    box(0,0,0,l,w,.66,'stone',0xbdb4a3);
    box(0,0,.65,l+.08,w+.08,.085,'stone',chalk);
    box(0,0,.734,l-.1,w-.1,.09,'timber',0x544634);
    solid(0,0,l,w,1.08);
    for(let k=0;k<5;k++){
      const [x,y,z]=p((k-2)*l*.17,(rand()-.5)*w*.24,.96+rand()*.11);
      fine.add(new T.IcosahedronGeometry(1,1),terraceFinish('plaster'),k%2?0x58743b:0x415f30,{x,y,z,ry:rand()*6,s:[Math.min(l*.29,.67),.31+.25*rand(),w*.42]})
    }
    if(!palm)return;
    const [x,y,z]=p(0,0,.76);
    c.kit.veg.add('coconut',x,z,{y,h:6.7+rand()*2.8,solid:false});
    post(0,0,.2,6);
    box(0,-w/2-.01,.14,l-.1,.025,.037,light,cream);
    lamp(p(0,-w*.51,.2),.19)
  }

  // Keep a full length poolside walk between the stone coping and the foot
  // of each chaise. The paired loungers leave clear breaks at the handrails.
  for(let i=24;i<=68;i+=2){
    if(i===28||i===44||i===60)continue;
    const {p,box,solid,at}=local(i,-3.48);
    for(const u of [-1.65,-.6,.6,1.65]){
      for(const d of [-.72,.72])box(u,d,0,.65,.1,.09,'timber',0x493831);
      box(u,0,.09,.77,1.96,.19,'timber',0x453229);
      box(u,-.33,.28,.73,1.35,.11,'fabric',0x63564a);
      fine.beam(p(u,.32,.34),p(u,.92,.84),.76,.14,'fabric',0x60544b);
      box(u,.77,.11,.65,.1,.51,'timber',0x493831);
      if(rand()>.18){
        fine.add(new T.CylinderGeometry(.081,.081,.56,7).rotateX(Math.PI/2),'fabric',chalk,at(u,.7,.82));
        box(u,-.56,.39,.72,.32,.033,'fabric',0xeeeadd)
      }
      solid(u,0,.78,1.95,.72)
    }
    if(i%4===0)umbrella(i,-1.7,1.8);
    else planter(i,-.69,2,1.35,true)
  }
  for(let i=5;i<=99;i+=3){
    planter(i,sections[i].b-1.5,6.6,1.48,i%2===1&&i<97);
  }

  // Open-sided dining terraces. Their positions use the mapped venue nodes.
  // The arrangements of tables, counters and service rooms are illustrative.
  function dining(i:number,v:number,shade=0){
    const {box,post,at}=local(i,v);
    fine.cyl(.29,.26,.055,'metal',frame,at(0,0,0),8);
    fine.cyl(.067,.067,.72,'metal',brass,at(0,0,0),6);
    fine.cyl(.56,.56,.065,'stone',chalk,at(0,0,.72),12);
    post(0,0,.53,.81);
    for(const d of [-1,1]){
      const y=.42;
      box(0,d*.82,y,.53,.49,.098,'fabric',shade?0xb64534:0x997448);
      box(0,d*1.04,y,.52,.066,.45,'timber',teak);
      for(const s of [-1,1])box(s*.21,d*.83,0,.048,.4,y,'timber',0x503a2f);
      post(0,d*.85,.26,.87);
      fine.cyl(.138,.15,.018,'plaster',0xf6f4ea,at(0,d*.36,.785),8)
    }
    if(shade)umbrella(i,v,1.78,true);
    else{
      fine.cyl(.065,.058,.13,light,cream,at(0,0,.785),6);
      lamp([at(0,0,0).x,Y+.92,at(0,0,0).z],.12)
    }
  }
  function pavilion(index:number,name:string,i:number,v:number,length:number,width:number,top:number){
    const {box,post,p,at,sign,solid}=local(i,v);
    const a=length/2,b=width/2,rise=name==='SPAGO'?.56:1.5;
    const [x,z]=foot(i,v),[nx,nz]=sections[Math.round(i)].n;
    lamps[index].set(x,z,nz,-nx);
    // Two skins and the rolled fascia meet along both long sides.
    const edge=(u:number,k:number,h:number):V3=>{
      const d=2*k-1;
      return p((u*2-1)*(a-1.5*d*d),b*d,top+rise*(1-d*d)+h)
    };
    m.surf(2,14,(u,k)=>edge(u,k,.43),panel,0xe3e2d9,{uv:(u,k)=>[u*length,k*width],pane:[2.4,1.4,.08,0],flip:true});
    m.surf(2,14,(u,k)=>edge(u,k,0),'timber',0xb17d52);
    for(const t of [0,1]){
      m.surf(14,1,(k,h)=>edge(t,k,h*.43),'metal',0xe4e1d7);
      m.surf(2,1,(u,h)=>edge(u,t,h*.43),'metal',0xe4e1d7);
      fine.beam(edge(0,t,.08),edge(1,t,.08),.085,.088,light,cream)
    }
    const n=Math.ceil((length-6)/6);
    for(let j=0;j<=n;j++){
      const u=lin(3-a,a-3,j/n);
      for(const d of [1.2-b,b-1.2]){
        const y=top+rise*(1-(d/b)**2);
        fine.cyl(.15,.105,y+.04,'plaster',chalk,at(u,d,0),8);
        post(u,d,.15,y);
        fine.cyl(.23,.31,.12,light,cream,at(u,d,y-.14),8);
        lamp(p(u,d,y-.13),.34)
      }
      for(const d of [-2.2,2.2]){
        const h=top+rise*(1-(d/b)**2);
        if(j===n/2||(d>0&&Math.abs(u)<5.2))continue;
        box(u,d,3.01,.03,.03,h-3+.04,'metal',frame);
        fine.cyl(.29,.13,.28,'metal',brass,at(u,d,2.81),8);
        fine.cyl(.246,.246,.04,light,cream,at(u,d,2.78),8);
        lamp(p(u,d,2.77),.32)
      }
    }
    // Back bar behind a staff aisle. The openings at both ends stay clear.
    const d=b-2.2;
    for(const side of [-1,1]){
      const u=side*(a-6.8);
      const l=5.2;
      box(u,d,.0,l,.48,.72,'timber',teak);
      box(u,d,.66,l,.56,.12,'stone',chalk);
      fine.quad(p(u-l/2,d,.78),p(u+l/2,d,.78),p(u+l/2,d,top),p(u-l/2,d,top),veil,0x82baba);
      for(const q of [-1,0,1])box(u+q*l/2,d,.73,.088,.09,top-.62,'metal',frame);
      box(u,d,top-.08,l,.15,.15,'metal',frame);
      solid(u,d,l,.52,top)
    }
    box(0,d,0,10.4,1,3.45,'timber',0x473328);
    solid(0,d-.19,10.4,1.38,3.45);
    box(0,d-.52,2.62,10.24,.07,.76,'metal',0x292524);
    sign(name,0,d-.594,3.00,.48);
    for(let j=0;j<3;j++){
      const y=.93+.52*j;
      box(0,d-.67,y,9.92,.4,.055,'timber',teak);
      box(0,d-.86,y+.02,9.88,.032,.024,light,stripLight);
      for(let n=-13;n<=13;n++){
        const u=n*.36,glass=[0x366555,0x9b5227,0x6c241a,0xa8986b][Math.floor(rand()*4)];
        const h=.18+rand()*.11;
        box(u,d-.67,y+.055,.115,.105,h,'glass',glass);
        box(u,d-.67,y+.055+h,.054,.056,.088,'metal',brass)
      }
    }
    box(0,d-2.46,0,10.9,.82,1.05,'timber',teak);
    box(0,d-2.46,1.05,11.22,1.03,.103,'granite',0xd6c6ac);
    box(0,d-2.9,.99,10.88,.055,.038,light,stripLight);
    solid(0,d-2.46,11.22,1.03,1.16);
    for(let j=-4;j<=4;j++){
      const u=j*1.12;
      fine.cyl(.215,.205,.07,'metal',frame,at(u,d-3.54,0),7);
      fine.cyl(.05,.05,.72,'metal',brass,at(u,d-3.54,0),6);
      fine.cyl(.254,.26,.105,'fabric',0x61352c,at(u,d-3.54,.72),9);
      post(u,d-3.54,.25,.86);
      fine.cyl(.038,.047,.125,'plaster',0xdfe3d7,at(u,d-2.81,1.155),6)
    }
  }
  pavilion(0,'LAVO',10.4,-9.2,39,11.1,4.36);
  pavilion(1,'SPAGO',47,8.1,56,10,3.98);
  pavilion(2,'CÉ LA VI',82.5,-10.2,52,10.45,4.54);
  for(const i of [6,7.5,13,14.5,16])dining(i,-9.9);
  for(const i of [37,39,41,43,51,53,55,57])dining(i,7.35);
  for(const i of [76,78,86,88])dining(i,-10.9);
  for(const i of [5,6.6,8.2,9.8,11.4,13,14.6,16.2,17.8])dining(i,-16.62);
  for(const i of [90,91.65,93.3,94.95,96.6]){
    dining(i,-10.6,1);dining(i,-5.1,1)
  }
  for(const i of [4,9,20,73,98])planter(i,i===4||i===9?1:-5,2.5,1.6,true);

  for(const i of [40,42,52,54])dining(i,4.2);
  for(const [i,v] of [[7,4],[12,4],[74,7],[88,6],[94,6],[100,4],[103,4]]){
    const {box,solid}=local(i,v);
    box(0,0,.38,2.8,.62,.11,'timber',teak);
    for(const u of [-1,1]){
      box(u,0,0,.14,.5,.38,'metal',frame);
      box(u,.24,.48,.09,.1,.44,'metal',frame)
    }
    for(let j=0;j<3;j++)box(0,.32,.51+j*.15,2.8,.08,.115,'timber',teak);
    solid(0,0,2.8,.64,.93)
  }
  for(const i of [97,100,103,106]){
    const {at,box,post}=local(i,-sections[i].a+1.1);
    fine.cyl(.19,.19,.065,'metal',frame,at(0,0,0),8);
    fine.cyl(.068,.054,1.34,'metal',0x9ca3a3,at(0,0,0),8);
    box(0,0,1.29,.35,.37,.21,'metal',0xa9aaa8);
    for(const u of [-.091,.091])box(u,.216,1.34,.095,.11,.095,'metal',frame);
    post(0,0,.18,1.52)
  }
  const mast=local(105,-1);
  m.bar(mast.p(0,0,0),mast.p(0,0,10),.16,'metal',chalk,8,.06);
  mast.post(0,0,.16,10);
  m.add(new T.TorusGeometry(2.4,.2,6,28).rotateX(Math.PI/2),'plaster',chalk,mast.at(0,0,6.6));
  for(const [u,d] of [[2.4,0],[0,2.4]])fine.bar(mast.p(-u,-d,6.6),mast.p(u,d,6.6),.07,'metal',chalk,4);
  W.addLanding(floor,Y-1.11,Y+.05,closed);
  c.root.add(dots.bake(()=>(c.env.scene.fog as T.FogExp2).density))
}
