import * as T from 'three';
import {uniforms} from '../core/env';
import {once} from '../core/join';
import {breathe} from '../core/pace';
import {Site,curtain,panel,lin,type Ctx,type Pt,type V3} from './util';
import {Spectators} from './spectators';
import {warmUp} from './teams';

export const DOME='w182827369';
const TAU=Math.PI*2,axis=Math.atan2(.71,-.70),dx=Math.cos(axis),dz=Math.sin(axis);
const white=0xe2e5e4,steel=0x949d9e,navy=0x182c42,red=0xca273c;
const PITCH=8.6,SIDES=120,step=TAU/SIDES;
const gates=[{n:18,k:32},{n:12,k:62}];
// The long axis of the opening points southwest, towards the skyline.
function xy(q:number,o:number):Pt{return [q*dx-o*dz,q*dz+o*dx]}
function field(q:number,o:number,y:number):V3{return [q*dx-o*dz,y,q*dz+o*dx]}
function polar(a:number,r:number,y:number):V3{return field(r*Math.cos(a),r*Math.sin(a),y)}
function plan([x,,z]:V3):Pt{return [x,z]}
const angle=(k:number)=>k*step;
const entrance=(k:number)=>gates.some(g=>k===g.k||k===g.k-1);
const front=(a:number)=>Math.pow((Math.abs(Math.cos(a))/73)**3+(Math.abs(Math.sin(a))/54)**3,-1/3);

// Radii and heights from the 21 mapped sections above the concourse.
const skin:Pt[]=[[149,11.5],[145.3,16.5],[141.2,20],[138,23.5],[134,27],[129.4,30.5],[125,34],[120.5,37.5],[116,41],[112,44.5],[108,48],[103.4,51.5],[99,55],[94,58.5],[89,62],[83,65.5],[76.5,69],[69.5,73],[62.5,76],[55,78.8],[43,81.2],[0,83]];
function height(r:number){
  for(let i=1;i<skin.length;i++){
    const [a,y]=skin[i-1],[b,z]=skin[i];
    if(r>=b)return lin(z,y,(r-b)/(a-b))
  }
  return 83
}
const opening=(r:number)=>41-9*(r/149)**2.6;
const spring=55,join=Math.asin(opening(spring)/spring),endQ=Math.cos(join)*spring;
// The ends of this crescent collapse to a single point. Each one has a fan
// of five triangles instead of five zero-width quadrilaterals.
function crown(side:number,point:(u:number,v:number)=>V3){
  const pos:number[]=[],uv:number[]=[],indices:number[]=[];
  const index=(i:number,j:number)=>i===0?0:i===48?283:1+(i-1)*6+j;
  function face(a:number,b:number,c:number){
    if(a!==b&&b!==c&&c!==a)indices.push(a,side>0?c:b,side>0?b:c)
  }
  for(let i=0;i<=48;i++){
    for(let j=0;j<=(i===0||i===48?0:5);j++){
      pos.push(...point(i/48,j/5));uv.push(i*80/48,j*16/5)
    }
    if(i===48)break;
    for(let j=0;j<5;j++){
      const a=index(i,j),b=index(i+1,j),c=index(i,j+1),d=index(i+1,j+1);
      face(a,b,c);face(b,d,c)
    }
  }
  const g=new T.BufferGeometry();
  g.setAttribute('position',new T.Float32BufferAttribute(pos,3));
  g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
  g.setIndex(indices);g.computeVertexNormals();
  return g
}
async function dome(s:Site){
  const {all:A,near:N,y:Y}=s;
  const lining=0x798793;
  function arc(r:number,u:number){
    const start=Math.asin(opening(r)/r);
    return u<.75?lin(start,Math.PI-join,u/.75):lin(Math.PI-join,Math.PI,(u-.75)*4)
  }
  for(const side of [-1,1]){
    // Keep each half on its own side all the way to the back seam. The two
    // returns meet the same vertices as the 55 m arc around the rounded end.
    for(let k=0;k<skin.length-3;k++){
      const [r0,h0]=skin[k],[r1,h1]=skin[k+1];
      const panels=(u:number,v:number)=>polar(side*arc(v?r1:r0,u),v?r1:r0,Y+(v?h1:h0));
      A.surf(64,1,panels,panel,k%2?0xc8cdce:0xdce0df,
        {uv:(u,v)=>[u*r0*2.85,v*(r0-r1)*1.32],pane:[7,3.6,.27,0],flip:side>0});
      N.surf(64,1,(u,v)=>{
        const p=panels(u,v);p[1]-=.44;return p
      },seating,lining,{flip:side<0});
      N.surf(64,1,(u,v)=>polar(side*arc(r0,u),r0+.08,Y+h0-.42*v),'metal',0x7b8589,{flip:side>0})
    }
    const top=(u:number,v:number)=>{
      const a=arc(spring,.75*u),q=spring*Math.cos(a);
      const o=side*lin(spring*Math.sin(a),opening(spring)+.57*Math.sin(Math.PI*u),v);
      return field(q,o,Y+height(Math.hypot(q,o)))
    };
    const plate=crown(side,top);
    N.add(once(plate.clone().translate(0,-.44,0)),seating,lining);
    A.add(once(plate),panel,0xdde0df,{pane:[7,3.6,.27,0]});
    // Retracted roof leaves run along the fixed shoulders. Keep the slot
    // entirely open, including the sight line from the pitch to the city.
    const guide=(q:number,d=0,h=0)=>{
      const w=q<endQ?opening(spring)+.57*(1-(q/endQ)**2):opening(Math.hypot(q,opening(q)));
      const o=side*(w+d);
      return field(q,o,Y+height(Math.hypot(q,o))+h)
    };
    const beam=Array.from({length:37},(_,j)=>guide(lin(-endQ,145,j/36),0,.38));
    A.tube(beam,.79,'plaster',white,7,54);
    for(let k=0;k<3;k++){
      const offset=3.2+k*4;
      A.surf(24,2,(u,v)=>guide(lin(-34,99,u),offset+4.7*v,2.1-.8*v),'plaster',k%2?0xd1d8d8:0xf3f4ed,{flip:side>0});
      N.surf(24,1,(u,v)=>guide(lin(-34,99,u),offset,2.11-1.83*v),'metal',steel,{flip:side<0})
    }
    // The two sets of diagonal trusses share nodes at each crossing. Their
    // ends follow the profile of the opening, leaving the sky above the pitch.
    const truss=(j:number,k:number,low:boolean)=>{
      const r=lin(spring,147,j/12),u=k/23;
      const depth=low?1.3+3.6*Math.sin(Math.PI*(.24+.76*j/12)):.84;
      return polar(side*arc(r,u),r,Y+height(r)-depth)
    };
    for(let j=0;j<12;j++){
      for(let k=0;k<=23;k++){
        if((j+k)%2)continue;
        const a=truss(j,k,false),c=truss(j,k,true);
        for(const n of [k-1,k+1]){
          if(n<0||n>23)continue;
          const b=truss(j+1,n,false),d=truss(j+1,n,true);
          N.beam(a,b,.32,.31,paint,white);
          N.beam(c,d,.39,.38,paint,white);
          N.beam(j%2?a:c,j%2?d:b,.19,.21,paint,0xd1d8d8)
        }
        if(k!==23||side>0)N.beam(a,c,.25,.25,paint,white)
      }
    }
    for(let i=0;i<24;i++){
      const q=lin(-endQ,144,i/24),p=lin(-endQ,144,(i+1)/24);
      const a=guide(q,0,-.57),c=guide(q,0,-3.2),d=guide(p,0,-3.2);
      N.beam(c,d,.47,.52,paint,white);
      N.beam(a,c,.19,.19,paint,white);
      N.beam(a,d,.23,.24,paint,white)
    }
    // End shoes of the trusses sit on a continuous collar round the crown.
    for(let j=0;j<23;j++){
      const a=truss(0,j,false),b=truss(0,j+1,false);
      const c=truss(0,j,true),d=truss(0,j+1,true);
      N.beam(a,b,.35,.35,paint,white);
      N.beam(c,d,.35,.35,paint,white);
      N.beam(j%2?a:c,j%2?d:b,.2,.2,paint,steel)
    }
    await breathe();
  }
  // The fixed white arches remain spanning the shoulders when the two
  // roof leaves have rolled away. No membrane spans the arches.
  for(const q of [-28,29,84,128]){
    const width=q<endQ?opening(spring)+.57*(1-(q/endQ)**2):opening(Math.hypot(q,opening(q)));
    const at=(v:number,h:number)=>field(q,width*v,Y+height(Math.hypot(q,width*v))+h);
    for(let j=0;j<16;j++){
      const u=j/8-1,v=(j+1)/8-1;
      const a=at(u,.45),b=at(v,.45),c=at(u,-2.95),d=at(v,-2.95);
      A.beam(a,b,.6,.52,'plaster',white);
      A.beam(c,d,.46,.46,'plaster',white);
      N.beam(j%2?a:c,j%2?d:b,.28,.25,paint,white);
      N.beam(a,c,.23,.2,paint,white)
    }
  }
  const cap=Array.from({length:21},(_,k)=>polar(lin(Math.PI-join,Math.PI+join,k/20),spring,Y+height(spring)+.38));
  A.tube(cap,.79,'plaster',white,7,30);
  // The city-facing arch spans the end of the concourse, below the
  // folded panels. Its spring points coincide with the two end shoes.
  const q=Math.sqrt(149*149-32*32);
  const arch=(u:number,h:number)=>field(q,32*u,Y+11.5+8.4*(1-u*u)+h);
  for(const h of [0,2.55]){
    const pts=Array.from({length:25},(_,j)=>arch(j/12-1,h));
    A.tube(pts,.57,'plaster',white,7,32)
  }
  for(let j=0;j<24;j++){
    const a=j/12-1,b=(j+1)/12-1;
    N.beam(arch(a,j%2?0:2.55),arch(b,j%2?2.55:0),.27,.27,'plaster',white)
  }
  for(const r of [67,92,117,138]){
    const a=Math.asin(opening(r)/r);
    const points=Array.from({length:65},(_,k)=>polar(lin(a,TAU-a,k/64),r,Y+height(r)-2.05));
    N.tube(points,.19,'plaster',white,5,90)
  }
}

// Warm stadium light reaches the lower seating and the players after dusk.
// It stays inside the venue and does not illuminate the car parks below.
function venue(name:string,brightness:number){
  const m=new T.MeshStandardMaterial({vertexColors:true,roughness:.84,side:T.DoubleSide});
  m.name=name;
  m.onBeforeCompile=sh=>{
    Object.assign(sh.uniforms,uniforms);
    sh.fragmentShader=sh.fragmentShader.replace('#include <common>','#include <common>\nuniform float uNight;')
      .replace('#include <emissivemap_fragment>',`totalEmissiveRadiance+=diffuseColor.rgb*(.055+${brightness.toFixed(2)}*uNight);`)
  };
  m.customProgramCacheKey=()=>name;
  return m
}
const seating=venue('stadium-terraces',.4),paint=venue('stadium-pitch',.63),lamps=venue('stadium-lights',3.15);

/** Five triangles meet at each original vertex of the subdivided
 * icosahedron. Together they make one dark pentagon on the ball. */
function football(){
  const ball=new T.IcosahedronGeometry(.11,2),p=ball.attributes.position;
  const corners=new T.IcosahedronGeometry(.11).attributes.position;
  const key=(a:typeof p,i:number)=>[a.getX(i),a.getY(i),a.getZ(i)].join(',');
  const tips=new Set(Array.from({length:corners.count},(_,i)=>key(corners,i)));
  const colours=new T.BufferAttribute(new Float32Array(3*p.count),3);
  const dark=new T.Color(navy),light=new T.Color(0xfffcf3);
  for(let i=0;i<p.count;i+=3){
    const c=[i,i+1,i+2].some(k=>tips.has(key(p,k)))?dark:light;
    for(let k=i;k<i+3;k++)colours.setXYZ(k,c.r,c.g,c.b)
  }
  ball.setAttribute('color',colours);
  ball.computeBoundingBox();
  return ball.translate(0,-ball.boundingBox!.min.y,0)
}

function fieldOfPlay(s:Site){
  const {all:A,near:N}=s,Y=PITCH;
  const pitch=Array.from({length:SIDES},(_,k)=>plan(polar(angle(k),front(angle(k)),0)));
  A.cap(pitch,Y-.03,paint,0x39724a);
  for(let k=0;k<SIDES;k++)if(!entrance(k)){
    A.wall([pitch[k],pitch[(k+1)%SIDES]],Y-7,Y-.03,'concrete',0x65725c,undefined,{open:true})
  }
  s.floor(pitch,Y);
  // Football configuration. The cut alternates across 18 strips with
  // a grass run-off behind the goals and outside both touchlines.
  for(let j=0;j<18;j++){
    const x=lin(-56,56,j/18),y=lin(-56,56,(j+1)/18);
    A.quad(field(x,-37,Y),field(x,37,Y),field(y,37,Y),field(y,-37,Y),paint,j%2?0x4b964e:0x559f52)
  }
  function line(a:number,b:number,c:number,d:number,w=.14){
    const n=Math.hypot(c-a,d-b),x=(d-b)*w*.5/n,z=(a-c)*w*.5/n;
    A.quad(field(a+x,b+z,Y+.018),field(a-x,b-z,Y+.018),field(c-x,d-z,Y+.018),field(c+x,d+z,Y+.018),paint,0xf2f3e7)
  }
  function circle(q:number,r:number,alpha=0,beta=TAU){
    const n=Math.ceil((beta-alpha)*r);
    for(let j=0;j<n;j++){
      const a=lin(alpha,beta,j/n),b=lin(alpha,beta,(j+1)/n);
      line(q+r*Math.cos(a),r*Math.sin(a),q+r*Math.cos(b),r*Math.sin(b))
    }
  }
  line(0,-34,0,34);circle(0,9.15);line(-.12,0,.12,0,.24);
  for(const side of [-1,1]){
    const x=side*52.5;
    line(-52.5,side*34,52.5,side*34);line(x,-34,x,34);
    for(const [l,w] of [[16.5,20.16],[5.5,9.16]]){
      line(x-side*l,-w,x-side*l,w);
      for(const sign of [-1,1])line(x,w*sign,x-side*l,w*sign)
    }
    const mark=x-11*side,arc=Math.acos(5.5/9.15),a=side>0?Math.PI:0;
    circle(mark,9.15,a-arc,a+arc);line(mark-.12,0,mark+.12,0,.23);
    const [bx,by,bz]=field(48.96*side,2.72*side,Y);
    N.add(football(),paint,0xffffff,{x:bx,y:by,z:bz,ry:axis*side});
    const goal=(o:number,h:number,back=0)=>field(x+back*side,o,Y+h);
    for(const sign of [-1,1]){
      const o=3.66*sign;
      N.bar(goal(o,0),goal(o,2.44),.066,paint,white,7);
      N.bar(goal(o,.02),goal(o,.02,2),.05,paint,white,5);
      N.bar(goal(o,2.44),goal(o,.02,2),.037,paint,white,4);
      const [u,v]=s.out(xy(x,o));s.c.world.addPost(u,v,.07,Y,Y+2.5);
      s.c.world.addWall([u,v],s.out(xy(x+side*2,o)),Y,Y+2.44,false);
      const f=34*sign;
      N.bar(goal(f,0),goal(f,1.55),.029,paint,white,5);
      N.tri(goal(f,1.52),goal(f,1.15),goal(f+.37*sign,1.43),paint,red);
      const [cx,cz]=s.out(xy(x,f));s.c.world.addPost(cx,cz,.035,Y,Y+1.54)
    }
    N.bar(goal(-3.66,2.44),goal(3.66,2.44),.067,paint,white,7);
    for(let j=0;j<=26;j++){
      const o=lin(-3.66,3.66,j/26);
      N.beam(goal(o,2.44),goal(o,.03,2),.016,.015,paint,0xd2e4dc)
    }
    for(let j=1;j<=10;j++){
      const t=j/10;
      N.beam(goal(-3.66,2.44*(1-t),2*t),goal(3.66,2.44*(1-t),2*t),.016,.015,paint,0xd2e4dc)
    }
    s.c.world.addWall(s.out(xy(x+side*2,-3.66)),s.out(xy(x+side*2,3.66)),Y,Y+2.44,false)
  }
}

async function stands(s:Site){
  const {near:N,all:A,far:F}=s;
  const fans=new Spectators(s);
  const W=s.c.world;
  const radius=(a:number,t:number)=>lin(front(a),114+4*Math.cos(a)**2,t);
  const row=(k:number,t:number,h:number)=>polar(angle(k),radius(angle(k),t),PITCH+h);
  const across=(a:V3,b:V3,f:number):V3=>[lin(a[0],b[0],f),a[1],lin(a[2],b[2],f)];
  const tiers=[
    {first:0,last:.36,y:1.44,rise:.43,rows:18,col:0xc32937},
    {first:.404,last:.594,y:10.94,rise:.47,rows:9,col:0xe14746},
    {first:.65,last:1,y:17.3,rise:.49,rows:19,col:0xf3e6de}
  ];
  for(let k=0;k<SIDES;k++){
    const a=angle(k),b=angle(k+1),r=front(a),t=front(b);
    const frontFace=(h:number)=>polar(a,r,PITCH+h),endFace=(h:number)=>polar(b,t,PITCH+h);
    if(!entrance(k)){
      A.quad(frontFace(-.2),endFace(-.2),endFace(1.49),frontFace(1.49),seating,navy);
      N.beam(frontFace(1.52),endFace(1.52),.11,.12,'metal',white);
      const col=[red,red,white,navy,navy][Math.floor(k/5)%5];
      N.quad(polar(a,r-.15,PITCH+.22),polar(b,t-.15,PITCH+.22),
        polar(b,t-.15,PITCH+1.19),polar(a,r-.15,PITCH+1.19),paint,col);
      W.addWall(s.out(plan(frontFace(0))),s.out(plan(endFace(0))),PITCH-.6,PITCH+2.05,false)
    }
  }
  const pos:number[]=[],colors:number[]=[],indices:number[]=[],rgb=new T.Color();
  function quad(a:V3,b:V3,c:V3,d:V3,col:number){
    const n=pos.length/3;
    pos.push(...a,...b,...c,...d);indices.push(n,n+1,n+2,n,n+2,n+3);
    rgb.setHex(col);
    for(let i=0;i<4;i++)colors.push(rgb.r,rgb.g,rgb.b)
  }
  for(const [deck,tier] of tiers.entries()){
    const {first,last,y,rise,rows,col}=tier;
    const cut=(k:number)=>deck===2&&(k<7||k>=SIDES-7);
    const gate=(k:number,j:number)=>deck===0&&entrance(k)&&j<14;
    for(let k=0;k<SIDES;k++){
      if(cut(k))continue;
      // Keep the entrance openings, aisles and landings in the aerial view.
      // Only the individual steps flatten into slopes.
      const aisle=k%5===0?.35:0;
      const farRow=(e:number,j:number)=>row(e,lin(first,last,j/rows),y+j*rise);
      for(let j=gate(k,0)?14:0;j<rows;){
        const end=deck===2&&j<5?5:aisle&&j<rows-5?rows-5:rows;
        const a=farRow(k,j),b=farRow(k+1,j),c=farRow(k+1,end),d=farRow(k,end);
        const exit=aisle&&j>=rows-5,q=exit?.86:aisle;
        const start=across(a,b,q),back=across(d,c,q);
        if(q)F.quad(a,start,back,d,seating,exit?0x262a2e:0xa7a09d);
        F.quad(start,b,c,back,seating,deck===2&&j<5?0xe6887c:col);
        j=end
      }
      if(deck){
        const prev=tiers[deck-1],h=prev.y+prev.rise*prev.rows;
        A.quad(row(k,prev.last,h),row(k+1,prev.last,h),row(k+1,first,h),row(k,first,h),seating,0x999990);
        A.quad(row(k,first,h),row(k+1,first,h),row(k+1,first,y),row(k,first,y),seating,deck===1?navy:0x42444b);
        const fascia=deck===1?0xda2435:0xc4cbd0;
        N.beam(row(k,first,y-.13),row(k+1,first,y-.13),.23,.23,paint,fascia);
        N.beam(row(k,first,h+.18),row(k+1,first,h+.18),.15,.12,lamps,0xffdeaf)
      }
      // The upper deck stops short of the open city end.
      if(deck===2&&(k===7||k===SIDES-8)){
        const e=k===7?k:k+1;
        A.quad(row(e,first,6.1),row(e,last,6.1),row(e,last,y+rows*rise),row(e,first,y),seating,0x90979b)
      }
      for(let j=0;j<rows;j++){
        if(gate(k,j))continue;
        const t=lin(first,last,j/rows),u=lin(first,last,(j+1)/rows),h=y+j*rise;
        const tread=deck===2&&j<5?0xe6887c:col;
        const exit=aisle&&j>=rows-5;
        const lower=row(k,t,h),upper=row(k,u,h),right=row(k+1,t,h),far=row(k+1,u,h);
        const q=exit?.86:aisle;
        const left=across(lower,right,q),back=across(upper,far,q);
        if(q){
          const shade=exit?0x262a2e:0xb0aaa5;
          quad(lower,left,back,upper,shade);
          quad(upper,back,[back[0],back[1]+rise,back[2]],row(k,u,h+rise),exit?0x1f2228:0x8d8b87)
        }
        quad(left,right,far,back,tread);
        quad(back,far,row(k+1,u,h+rise),[back[0],back[1]+rise,back[2]],deck===2?0xc7beba:0x9d2029);
        if(!exit)fans.fill(left,right,back,far,deck);
      }
    }
    await breathe();
  }
  // Close the backs of all three banks down to the surrounding concourse.
  // At the skyline end the concourse runs behind just the lower two tiers.
  const apron=s.y+10.48;
  for(let k=0;k<SIDES;k++){
    const city=k<7||k>=SIDES-7,tier=tiers[city?1:2];
    const rear=(j:number,h:number)=>polar(angle(j),radius(angle(j),tier.last),h);
    const edge=(j:number)=>polar(angle(j),143.8,apron);
    const top=PITCH+tier.y+tier.rows*tier.rise;
    A.quad(rear(k,apron),rear(k+1,apron),rear(k+1,top),rear(k,top),seating,0x626f7a);
    A.quad(rear(k,apron),rear(k+1,apron),edge(k+1),edge(k),seating,0xaab0af);
    N.beam(rear(k,top+.1),rear(k+1,top+.1),.36,.34,paint,white);
    if(city){
      const outer=(j:number,h:number)=>polar(angle(j),120,h);
      A.quad(rear(k,top-.25),rear(k+1,top-.25),outer(k+1,top-.25),outer(k,top-.25),seating,0xb9c1c1);
      A.quad(outer(k,apron),outer(k+1,apron),outer(k+1,top-.25),outer(k,top-.25),curtain,0x455865,[3.2,3.7,.7,0]);
      N.beam(outer(k,top+.85),outer(k+1,top+.85),.13,.12,paint,white);
      for(let i=0;i<3;i++)N.beam(outer(k+i/3,top-.32),outer(k+i/3,top+.86),.09,.09,'metal',steel)
    }
  }
  const seats=new T.BufferGeometry();
  seats.setAttribute('position',new T.Float32BufferAttribute(pos,3));
  seats.setAttribute('color',new T.Float32BufferAttribute(colors,3));
  seats.setIndex(indices);pos.length=colors.length=indices.length=0;N.add(once(seats),seating);
  fans.finish()
}

function exterior(s:Site){
  const {all:A,near:N,y:Y}=s,W=s.c.world;
  const ring:Pt[]=[],blocked:Pt[][]=[];
  for(let k=0;k<SIDES;k++){
    const a=angle(k),b=angle(k+1);
    const L=(r:number,h:number)=>polar(a,r,Y+h),R=(r:number,h:number)=>polar(b,r,Y+h);
    ring.push(s.out(plan(L(144,0))));
    const ceiling=10.48;
    if(!entrance(k)){
      A.quad(L(144,-2.4),R(144,-2.4),R(144,ceiling),L(144,ceiling),curtain,0x344755,[3.76,4.8,.72,2]);
      W.addWall(s.out(plan(L(144,0))),s.out(plan(R(144,0))),Y-4,Y+ceiling);
      N.beam(L(144.07,6.88),R(144.07,6.88),.24,.52,paint,navy);
      N.beam(L(144.24,7.2),R(144.24,7.2),.13,.12,lamps,0xffe7ca);
      N.beam(L(144.15,.28),R(144.15,ceiling),.34,.26,'plaster',white);
      if(!(k%2)){
        const foot=L(146.4,-1.7),head=R(148.7,11.38);
        N.beam(foot,head,.72,.62,'plaster',white);
        for(let i=0;i<20;i++){
          const t=(i+.5)/20,h=lin(foot[1],head[1],t);
          const [x,z]=s.out([lin(foot[0],head[0],t),lin(foot[2],head[2],t)]);
          const ground=s.c.ground(x,z);
          if(h>ground-.6&&h<ground+3.6)W.addPost(x,z,.37,h-.52,h+.52)
        }
      }
    }
    A.quad(L(143.8,ceiling),R(143.8,ceiling),R(149,ceiling),L(149,ceiling),seating,0x818889);
    A.quad(L(149,ceiling),R(149,ceiling),R(149,11.51),L(149,11.51),panel,0xecedea,[6,1.05,.2,0]);
    A.quad(L(149.08,11.5),R(149.08,11.5),R(148.9,11.5),L(148.9,11.5),seating,0x818889);
    if(k%6===0){
      const [x,z]=plan(L(151,0));
      s.glow(x,z,17,0xfff0d8,.84)
    }
  }
  // Both entrances are cut all the way through to the apron. The interior
  // floor follows the high bank at Gate 18, then returns to pitch level.
  for(const {n,k} of gates){
    const rads=n===18?[147.5,144,138,130,116,100,86,72,62]:[147.5,144,134,115,95,83];
    const elevations=n===18?[0,7.83,8.81,9.84,10.5,10.58,10.03,9.15,8.79]:[0,4.52,5.01,6.38,7.6,8.2];
    const ceiling=PITCH+5.55;
    const paths=[k-1,k,k+1].map(j=>{
      const a=angle(j),line=rads.map((r,i)=>{
        const p=polar(a,r,elevations[i]),[x,z]=s.out(plan(p));
        p[1]=Math.max(p[1],s.c.ground(x,z)+.058);
        return p
      });
      line.push(polar(a,front(a),PITCH));
      return line
    });
    const up=(p:V3,y:number):V3=>[p[0],y,p[2]];
    function pave(a:V3,b:V3,c:V3){
      A.tri(a,b,c,paint,0x858b8b);
      const U=new T.Vector3(...b).sub(new T.Vector3(...a)),V=new T.Vector3(...c).sub(new T.Vector3(...a));
      const normal=U.cross(V),[x0,z0]=s.out(plan(a));
      W.addSurface([a,b,c].map(p=>s.out(plan(p))),(x,z)=>a[1]-(normal.x*(x-x0)+normal.z*(z-z0))/normal.y)
    }
    for(let j=1;j<paths[0].length;j++){
      for(let i=0;i<2;i++){
        const a=paths[i][j-1],b=paths[i+1][j-1],c=paths[i+1][j],d=paths[i][j];
        pave(a,b,c);pave(c,d,a);
        if(j===1)A.quad(a,b,up(b,b[1]-1),up(a,a[1]-1),seating,0x53626e);
        if(j>1)A.quad(up(a,ceiling),up(b,ceiling),up(c,ceiling),up(d,ceiling),seating,0x777875)
      }
      for(const side of [0,2]){
        const a=paths[side][j-1],b=paths[side][j];
        if(j===1){
          A.quad(a,b,up(b,b[1]-1),up(a,a[1]-1),seating,0x53626e);
          continue
        }
        A.quad(a,b,up(b,ceiling),up(a,ceiling),seating,0x53626e);
        N.beam(up(a,a[1]+1.27),up(b,b[1]+1.27),.28,.61,paint,red);
        N.beam(up(a,ceiling-.13),up(b,ceiling-.13),.31,.14,lamps,white);
        W.addWall(s.out(plan(a)),s.out(plan(b)),Math.min(a[1],b[1])-.1,ceiling)
      }
    }
    // Keep the field-side portal open. Fill in the gap from its lintel
    // to the first row of spectator seating across the passage.
    const lip=paths.map(path=>up(path.at(-1)!,ceiling+.65));
    const firstRow=lip.map((_,i)=>{
      const a=angle(k+i-1);
      return polar(a,lin(front(a),114+4*Math.cos(a)**2,.28),PITCH+1.44+14*.43)
    });
    for(let i=0;i<2;i++){
      A.quad(up(lip[i],ceiling),up(lip[i+1],ceiling),lip[i+1],lip[i],seating,navy);
      A.quad(lip[i],lip[i+1],firstRow[i+1],firstRow[i],seating,0x53626e)
    }
  }
  // Gate numbers use the order and bearings of w358462402. The running
  // loop outside the entrances must stay clear of the building's columns.
  const bearings=[6,341,322,315,294,273,252,238,232,218,198,185,171,157,142,133,115,97,79,61,51,33,13];
  for(const [j,bearing] of bearings.entries()){
    const g=gates.find(g=>g.n===j+1);
    const a=g?angle(g.k):bearing*Math.PI/180,y=Y+8.92;
    const x=Math.cos(axis+a),z=Math.sin(axis+a);
    N.beam(polar(a,146,y+1.03),polar(a,146,Y+10.66),.38,.27,'metal',steel);
    if(g){
      for(const sign of [-1,1]){
        const edge=angle(g.k+sign);
        const base=polar(edge,144.72,Y-1),head=polar(edge,144.72,Y+10.45);
        N.beam(base,head,.38,.42,paint,navy);
        const [u,v]=s.out(plan(base));W.addPost(u,v,.26,Y-1,Y+10.46)
      }
      const lintel=(k:number,h:number)=>polar(angle(k),144.55,h);
      N.beam(lintel(g.k-1,Y+9.51),lintel(g.k+1,Y+9.51),.42,1.92,paint,navy);
      N.beam(lintel(g.k-1,Y+8.54),lintel(g.k+1,Y+8.54),.47,.12,lamps,white)
    }
    N.add(new T.CylinderGeometry(1.27,1.27,.24,20),paint,red,{x:x*146,y,z:z*146,rx:Math.PI*.5,ry:Math.atan2(x,z)});
    s.text(String(j+1),{x:x*146.28,z:z*146.28,y,h:Math.atan2(x,-z),size:1.15,color:white,font:'bold',glow:.78})
  }
  for(let i=0;i<gates.length;i++){
    const k=gates[i].k+1,last=gates[(i+1)%gates.length].k-1+(i===gates.length-1?SIDES:0),section:Pt[]=[];
    for(let j=k;j<=last;j++)section.push(ring[j%SIDES]);
    for(let j=last;j>=k;j--)section.push(s.out(plan(polar(angle(j),front(angle(j)),0))));
    blocked.push(section)
  }
  W.addLanding(ring,3.4,10.99,blocked,false)
}

function match(s:Site){
  const {near:N}=s;
  // Suspended scoreboards and the banks of lights under the side arches.
  for(const dir of [-1,1]){
    const at=(u:number,d:number,h:number)=>field(u,dir*d,h);
    const l=at(-9.5,98,38.5),r=at(9.5,98,38.5);
    N.beam(l,r,1,7.1,'metal',0x1a1a1b);
    N.quad(at(-9.2,97.43,35.22),at(9.2,97.43,35.22),at(9.2,97.43,41.78),at(-9.2,97.43,41.78),paint,navy);
    for(const u of [-8,8])N.beam(at(u,98,42),at(u,98,s.y+height(99)),.28,.35,'metal',steel);
    const [x,,z]=at(0,97.34,0),h=Math.atan2(dz*dir,dx*dir);
    s.text('SINGAPORE',{x,z,y:40.36,h,size:.97,font:'bold',color:white,glow:1});
    s.text('0   –   0',{x,z,y:37.4,h,size:2.74,font:'bold',color:white,glow:1});
    for(let j=-6;j<=6;j++){
      const q=j*12.1,o=66-.003*q*q;
      const h=s.y+height(Math.hypot(q,o))-7.3;
      const light=(u:number,y:number,v=0)=>at(q+u,o+v,h+y);
      N.beam(light(-4.9,0),light(4.9,0),.95,1.8,'metal',0x414c52);
      for(const d of [-1,1]){
        N.beam(light(4*d,.9),at(q+4*d,o,s.y+height(Math.hypot(q+4*d,o))-.23),.26,.26,'metal',steel);
        for(let i=-3;i<=3;i++){
          const u=i*1.36;
          N.beam(light(u-.55,d*.42,-.58),light(u+.55,d*.42,-.58),.19,.65,lamps,0xf5f5ed);
          if(d<0)N.beam(light(u-.55,-.93,-.24),light(u+.55,-.93,-.24),.44,.16,lamps,white)
        }
      }
    }
  }
}
export async function stadium(c:Ctx){
  const s=new Site(c,2036,-2148,0,680);
  await dome(s);
  await breathe();
  fieldOfPlay(s);
  await breathe();
  await stands(s);
  await breathe();
  exterior(s);
  await breathe();
  match(s);
  await breathe();
  warmUp(s,PITCH,axis,paint);
  // Keep the world-space lettering with the gate signs and scoreboards.
  s.near.root.attach(c.kit.signs.group);
  await breathe();
  await s.donePaced()
}
