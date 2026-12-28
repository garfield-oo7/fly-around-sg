import {hash} from '../../core/geo';
import {breathe} from '../../core/pace';
import {hourly,spill} from './hourly';import {Site,lin,off,swag,wall,type Sample,type V3} from './kit';
import {BALL,CONE,DISC,Lit,PLATE,RIM,TOP,TUB,copyLit,dice,keepLit,lampMat} from './lit';
/* Tables that bars and cafes put out in a lane, from photos of Haji Lane at 21:22 and 23:41: small high tables against the pillars, stools and
   chairs left as people left them, half-drunk glasses, plates, a lamp in a jar. Nobody sits there. */
const WOOD=[0x6b4a30,0x4a3424,0x7d5a3a,0x5e4030,0x2c2e30],PAINT=[0x8a423a,0x46657a,0xa8854a,0x55705f,0xc9c4b6,0x2c2e30],STEEL=0x3a3d3f;
const BEER=[0xd08c1c,0xe0a62e,0x8a4418,0xe0d8b8];
/** Beer, gin, coffee or water: glass is drawn as what is in it, a paler band above and a bright rim. */
function glass(m:Lit,x:number,y:number,z:number,r:()=>number){const k=r()*4|0,q=.033+.008*r(),h=k===0?.15:k===1?.11:k===2?.19:.085,full=r()*r(),c=k===3?0x3a2316:BEER[r()*4|0];
  if(k===2){/* A wine glass or a bottle. */if(r()<.5){m.add(TUB,[0x2f4a2c,0x4a2c18,0x24313a][r()*3|0],{x,y,z,s:[.032,.17,.032]});m.add(CONE,[0x2f4a2c,0x4a2c18][r()*2|0],{x,y:y+.17,z,s:[.03,.04,.03]});m.add(TUB,0x2c2620,{x,y:y+.2,z,s:[.013,.075,.013]});m.add(TUB,0xd8cfb4,{x,y:y+.05,z,s:[.0335,.07,.0335]});return}
    m.add(DISC,0xb9bdbb,{x,y:y+.004,z,s:.034});m.rod([x,y,z],[x,y+.09,z],.004,0xc9cccb);m.add(TUB,0x7a1c2a,{x,y:y+.09,z,s:[.03,.05,.03]});m.add(TUB,0xbcc4c2,{x,y:y+.14,z,s:[.03,.045,.03]});return}
  const lv=h*(.2+.7*(1-full));m.add(TUB,c,{x,y,z,s:[q*.93,lv,q*.93]});m.add(DISC,k===0?0xf0e6cc:c,{x,y:y+lv+.001,z,s:q*.93});if(k===0)m.add(TUB,0xf0e6cc,{x,y:y+lv,z,s:[q*.94,.018,q*.94]});m.add(TUB,0xc4ccca,{x,y:y+lv,z,s:[q,h-lv,q]},(_,v)=>.55+.6*v)}
/** A plate with what is left on it, a fork across the rim. */
function plate(m:Lit,x:number,y:number,z:number,r:()=>number){const q=.095+.035*r();m.add(PLATE,r()<.75?0xe6e3da:0x34383b,{x,y,z,s:[q,.12,q]});const c=[0xb5702a,0x9a3a22,0x5f7a34,0xcaa35a,0x6a4226][r()*5|0],n=2+(r()*6|0);for(let i=0;i<n;i++){const a=r()*6.283,d=q*.5*r();m.add(BALL,r()<.7?c:[0x5f7a34,0xb0342a,0xd9c48a][r()*3|0],{x:x+Math.cos(a)*d,y:y+.014,z:z+Math.sin(a)*d,ry:a,s:[.012+.022*r(),.009+.01*r(),.012+.014*r()]})}
  const a=r()*6.283;m.box(.012,.004,.17,0xb4b8b8,{x:x+Math.cos(a)*q*.8,y:y+.016,z:z+Math.sin(a)*q*.8,ry:a+.6})}
/** What stands in the middle: a jar with a flame in it, sauces, a menu on end, paper napkins. */
function middle(m:Lit,y:number,r:()=>number,x=0,z=0){m.add(TUB,0xffb45a,{x,y,z,s:[.034,.07,.034]},undefined,2.6);m.add(DISC,0xffd79a,{x,y:y+.07,z,s:.034},undefined,3.4);
  if(r()<.6){const a=r()*3;for(const e of[-.045,.045])m.box(.105,.16,.004,[0xe8e2d0,0x2a2c2d,0x8c2a22][r()*3|0],{x:x+.11*Math.cos(a)+e*.3,y,z:z+.11*Math.sin(a)+e*.45,ry:a,rx:e*5})}
  if(r()<.6){m.box(.1,.07,.075,0x9a9d9b,{x:x-.1,y,z:z+.06,ry:r()*2});m.box(.075,.03,.05,0xf2efe6,{x:x-.1,y:y+.07,z:z+.06,ry:r()*2})}if(r()<.5)for(const e of[0,.055])m.add(CONE,e?0x9c2a1e:0x3a2016,{x:x+.02+e,y,z:z-.12,s:[.02,.13,.02]})}
/** A backless bar stool, a bent-metal chair, or a bentwood one. `h` is the seat. */
function stool(m:Lit,x:number,z:number,h:number,c:number,ry:number){const q=.155;m.add(DISC,c,{x,y:h,z,s:q});m.add(TUB,c,{x,y:h-.035,z,s:[q,.035,q]},()=>.7);for(let i=0;i<4;i++){const a=ry+i*1.5708+.78;m.rod([x+Math.cos(a)*q*.75,h-.03,z+Math.sin(a)*q*.75],[x+Math.cos(a)*q*1.3,0,z+Math.sin(a)*q*1.3],.011,STEEL)}for(let i=0;i<4;i++){const a=ry+i*1.5708+.78,b=a+1.5708,k=q*1.12;m.rod([x+Math.cos(a)*k,h*.36,z+Math.sin(a)*k],[x+Math.cos(b)*k,h*.36,z+Math.sin(b)*k],.008,STEEL)}}
function chair(m:Lit,x:number,z:number,c:number,ry:number){const k=Math.cos(ry),s=Math.sin(ry),P=(u:number,y:number,w:number):V3=>[x+u*k+w*s,y,z-u*s+w*k];m.box(.38,.025,.38,c,{x,y:.44,z,ry});for(const u of[-.17,.17]){m.rod(P(u,.45,-.17),P(u*1.15,0,-.2),.013,c);m.rod(P(u*.92,.86,.22),P(u,.44,.18),.013,c);m.rod(P(u,.44,.18),P(u*1.15,0,.22),.013,c)}for(let i=0;i<3;i++)m.box(.33,i===2?.07:.035,.014,c,{x:P(0,0,.2+.012*i)[0],y:.57+i*.11,z:P(0,0,.2+.012*i)[2],ry,rx:.1})}
/** Four kinds of table and what stands round it. Local x runs along the lane, +z is the wall. */
function set(v:number){const r=dice(v*7717+91),kind=v%4,hi=kind!==1,y=kind===0?1.04:kind===1?.73:kind===2?.98:1.02,m=new Lit([[-.75,2.75,.35],[.75,2.7,.35]],.8,.13);for(let i=0;i<7;i++)r();const w=WOOD[(v*3)%5],top=(x:number,z:number,a:number,b:number)=>{m.box(a,.035,b,w,{x,y:y-.035,z});for(let i=1;i<4;i++)m.box(a*.995,.002,.006,0x241a12,{x,y,z:z-b/2+b*i/4})};
  let spots:[number,number][]=[];
  if(kind===0){top(0,.1,.62,.6);m.add(TUB,STEEL,{x:0,y:0,z:.1,s:[.035,y,.035]});m.add(TUB,STEEL,{x:0,y:0,z:.1,s:[.23,.03,.23]});m.add(DISC,STEEL,{x:0,y:.03,z:.1,s:.23});spots=[[-.62,.12],[.64,.05],[.18,-.55]]}
  else if(kind===1){m.add(RIM,w,{x:0,y:y-.03,z:.05,s:[.34,.03,.34]});m.add(TOP,w,{x:0,y,z:.05,s:.34});m.add(TUB,STEEL,{x:0,y:0,z:.05,s:[.03,y,.03]});for(let i=0;i<3;i++){const a=i*2.09+.5;m.rod([0,.1,.05],[Math.cos(a)*.27,0,.05+Math.sin(a)*.27],.014,STEEL)}spots=[[-.7,.05],[.72,.1]]}
  else if(kind===2){/* An oil drum or a cask. */m.add(RIM,[0x7d5030,0x2d5c78,0x8a3026][v%3],{x:0,y:0,z:.08,s:[.29,y,.29]},(_,h)=>Math.abs(h*3-1)<.09||Math.abs(h*3-2)<.09?.5:1);for(const h of[.33,.66])m.add(TUB,STEEL,{x:0,y:y*h-.02,z:.08,s:[.296,.045,.296]});m.add(TOP,w,{x:0,y:y+.001,z:.08,s:.36});m.add(RIM,w,{x:0,y:y-.03,z:.08,s:[.36,.031,.36]});spots=[[-.66,.1],[.62,-.02],[-.1,-.6]]}
  else{/* A long board on two trestles. */top(0,.12,1.5,.46);for(const e of[-.6,.6])for(const f of[-.16,.16])m.rod([e+f*.3,y-.03,.12+f*.5],[e-f*.6,0,.12+f*1.2],.018,STEEL);m.rod([-.6,.22,.12],[.6,.22,.12],.014,STEEL);spots=[[-.55,-.42],[.02,-.5],[.52,-.38],[.95,.12]]}
  const seat=PAINT[(v*5+kind)%6];spots.forEach(([a,b],i)=>{if(r()<.12)return;const X=a*(1+.35*r())+(r()-.5)*.14,Z=Math.min(.3,b+(r()-.6)*.22);if(hi)stool(m,X,Z,.7+.03*(i%2),i&&r()<.25?PAINT[r()*6|0]:seat,r()*1.5);else chair(m,X,Z,seat,(X>0?1.57:-1.57)+(r()-.5)*1.1)});
  // Glasses and plates before each place, some pushed together.
  const W=kind===3?.62:.17,cz=kind===1?.05:.1;middle(m,y+.001,r,kind===3?.05:0,cz+.02);const n=kind===3?6:4;for(let i=0;i<n;i++){const u=kind===3?lin(-W,W,i/(n-1))+(r()-.5)*.08:Math.cos(i*1.6+v)*W*1.15,z=kind===3?cz+(i%2?.1:-.12):cz+Math.sin(i*1.6+v)*W;if(Math.abs(u)<.06&&Math.abs(z-cz)<.06)continue;if(r()<.36)plate(m,u,y+.002,z,r);else{glass(m,u,y+.002,z,r);if(r()<.45)glass(m,u+.09,y+.002,z+.05*(r()-.5),r)}}
  if(r()<.4)for(let i=0;i<3;i++)m.add(BALL,0xf0ede4,{x:.2*(r()-.5),y:y+.012,z:cz+.3*(r()-.5),ry:r()*3,s:[.03,.012,.022]});return m}
const HEAD=['TODAY','HAPPY HOUR','SPECIALS','OPEN LATE','DRINKS'],LIST=['ICED LATTE','LONG BLACK','COLD BREW','DRAUGHT','HOUSE WINE','SPRITZ','TRUFFLE FRIES','TACOS','WAFFLES','GELATO','LIME SODA','MEZZE','WINGS','CHAI'];
/** A board on the ground with the day's list in chalk, both faces, a small lamp clipped over it. */
function slate(v:number){const m=new Lit([[0,1.42,-.42],[0,1.42,.42]],.42,.1),r=dice(v*331+17),frame=[0x6b4a30,0x2a2c2d,0x8a3a2c][v%3],ink=[0xf0ead8,0xe8c46a,0x9fd0c0,0xe59a8a];for(const e of[-1,1]){const B=(w:number,h:number,x:number,y:number,o:number,c:number)=>m.box(w,h,.012,c,{x,y:y*Math.cos(.16),z:e*(.21-y*Math.sin(.16)+o),rx:-e*.16});B(.6,1.08,0,0,0,frame);B(.52,.96,0,.07,.008,0x20262a);
    const W=(t:string,h:number,w:number,x:number,y:number,c:number,face=1)=>m.text(t,h,w,c,{x:x*e,y:y*Math.cos(.16),z:e*(.21-y*Math.sin(.16)+.0155),ry:e>0?0:Math.PI,rx:-.16},face);
    W(HEAD[v%HEAD.length],.075,.44,-.22,.9,ink[1+v%3],v%2?4:2);for(let i=0;i<8;i++){const y=.79-i*.075,q=(v*3+i*(1+v%3))%LIST.length;if(i===3||r()<.12)continue;W(LIST[q],.038,.32,-.22,y,ink[0]);W(String(6+(r()*17|0)),.038,.07,.16,y,ink[i%5===4?1:0])}W(['OPEN TILL 12','COME IN','WALK-INS OK'][v%3],.05,.4,-.17,.13,ink[v%4],4)}
  m.rod([0,1.05,0],[0,1.4,0],.008,STEEL);for(const e of[-1,1]){m.rod([0,1.4,0],[0,1.42,e*.2],.007,STEEL);m.add(CONE,0x26282a,{x:0,y:1.38,z:e*.22,rx:e*2.6,s:[.05,.07,.05]});m.add(BALL,0xffe2b0,{x:0,y:1.37,z:e*.235,s:.028},undefined,6)}return m}
/** Clean stools in a pile, a folded table against the wall, a crate of empties. */
function spare(v:number){const m=new Lit([[.3,2.7,-.2]],.7,.12),r=dice(v*97+5),c=PAINT[v%6];if(v%2){for(let i=0;i<4;i++){const y=.45+i*.09;m.add(DISC,c,{x:0,y,z:.12,s:.155});m.add(TUB,c,{x:0,y:y-.03,z:.12,s:[.155,.03,.155]},()=>.7)}for(let i=0;i<4;i++){const a=i*1.57+.4;m.rod([Math.cos(a)*.13,.42,.12+Math.sin(a)*.13],[Math.cos(a)*.2,0,.12+Math.sin(a)*.2],.011,STEEL)}}
  else{m.box(.44,.27,.32,[0x8a2f28,0x2d4c6a,0x3b6b52][v%3],{x:0,y:0,z:.1});for(let i=0;i<4;i++)for(let j=0;j<3;j++)if(r()<.85){m.add(TUB,[0x3a2414,0x2c4a2c][r()*2|0],{x:-.15+i*.1,y:.12,z:j*.09,s:[.03,.18,.03]});m.add(CONE,0x3a2414,{x:-.15+i*.1,y:.3,z:j*.09,s:[.03,.07,.018]})}}
  return m}
const HUE=[0xff4632,0x35c060,0x4a78ff,0xffc24a,0xffe6bc];
/** Coloured bulbs looped along a front between two samples, a hand apart, from photos of Haji Lane at 21:22 and 21:27. */
export function festoon(s:Site,a:Sample,b:Sample,e:number,y:number,no:number){const P=(q:Sample):V3=>{const p=off(q,e*(wall(q,e)-.16));return[p[0]-s.x,s.c.ground(p[0],p[1])+y,p[1]-s.z]};bulbs(s,P(a),P(b),.16,15,no,i=>HUE[(i*3+Math.round(no*40))%5],.027,10)}
/** Bulbs on a sagging wire, dark once their number has shut. */
export function bulbs(s:Site,a:V3,b:V3,sag:number,n:number,no:number,col:(i:number)=>number,r:number,glow:number){swag(s.near,a,b,sag,n,(p,i)=>s.near.add(copyLit(BALL),lampMat,col(i),{x:p[0],y:p[1]-r*1.4,z:p[2],s:[r,r*1.25,r],pane:[no,1,.12,glow]}),0x1c1d1e)}
const SETS=12;
/** Tables along one side of a lane from sample `a` to `b`: a run of three or so for each house, each house by its own hours. `clear` metres stay free for walking. */
export async function tables(s:Site,L:Sample[],a:number,b:number,o:{side:(i:number)=>number;clear?:number;seed?:number;skip?:(i:number)=>boolean}){const c=s.c;let k=o.seed??0;
  for(let i=a;i<b;i++){await breathe();const run=i/4|0,e=o.side(run*4),q=L[i],w=wall(q,e),other=wall(q,-e),place=i%4;if(o.skip?.(i)||w>4||w+other<2.7||place===3)continue;
    const no=.34+.5*((hash('bar'+run+(o.seed??0))%997)/997),r=dice(run*911+i*77+5),t=(k*5+5+run)%SETS%4===3?.62:.46,x0=off(q,e*(w-t)),fx=Math.sin(q[2]),fz=-Math.cos(q[2]),u=(r()-.5)*.5,x=x0[0]+fx*u,z=x0[1]+fz*u,G=hourly(s,no,{eats:true,cast:false}),y=c.ground(x,z),at={x:x-s.x,y,z:z-s.z,ry:-(q[2]-e*Math.PI/2)};
    if(w+other-t-.75<(o.clear??1.7)&&place===1)continue;k++;const v=(k*5+run)%SETS;G.add(keepLit('set'+v,()=>set(v)),lampMat,0xffffff,at);c.world.addPost(x,z,.36,y-.3,y+1);
    if(place===0){const p=off(q,e*(w-.28)),dx=-fx*1.25,dz=-fz*1.25,V=run%5;G.add(keepLit('slate'+V,()=>slate(V)),lampMat,0xffffff,{x:p[0]+dx-s.x,y,z:p[1]+dz-s.z,ry:-q[2]+(r()-.5)*.5})}
    if(place===2&&r()<.6){const p=off(q,e*(w-.2)),V=run%6;G.add(keepLit('spare'+V,()=>spare(V)),lampMat,0xffffff,{x:p[0]+fx*1.15-s.x,y,z:p[1]+fz*1.15-s.z,ry:-(q[2]-e*Math.PI/2)})}
    if(place===1){const g=off(q,e*(w-.8));spill(s,g[0],g[1],3.2,[0xffb878,0xffc98a,0xffa66a][run%3],.40,true)}}return k}
export const KINDS={set,slate,spare};
