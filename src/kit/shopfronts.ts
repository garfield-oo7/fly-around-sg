import {tileLayer} from '../island/tileFiles';
import {hash,mulberry} from '../core/geo';
import {back as rear,block,front,look,pen,quad,setBase,side,small,top,type Face} from './facepen';import {EATS as EAT_BAY,LAMP,SELLS,shopNo} from './hours';import {letters,wide} from './letters';import {spill,wares} from './spill';import {PLATE,TRADES,ZH,small as line,sortOf,goodsOf,type Goods} from './signwords';
/* What fills the street side of a shop: signs with real names, awnings, plants, tables, crates, pipes, condensers and plaster relief.
   All of it is drawn with facepen into the building's own geometry. Names come from the map in plain letters, never a logo. */
export interface ShopSign{x:number;z:number;name:string;/** 0 shop, 1 food, 2 convenience, 3 service, 4 health, 5 beauty. */kind:number;/** The trade in Chinese, only where the name itself is just the trade. */zh?:string;/** Its wares, for a made-up shop: see `wares` in spill.ts. */ware?:number}
/** The file scripts/island/names.mjs writes for one tile: [building id, x, z, name, kind], in decimetres from the tile's corner. */
export interface NameFile{v:number;n:[string,number,number,string,number][]}
export const loadNames=tileLayer<NameFile|null>('names',()=>null);
/** Hangs a tile's names on its buildings, before buildBuildings runs. */
export function attachNames(list:{id:string}[],f:NameFile|null|undefined){if(!f?.n)return;const by=new Map(list.map(b=>[b.id,b as{id:string;signs?:ShopSign[]}]));for(const[id,x,z,name,kind]of f.n){const b=by.get(id);if(b)(b.signs??=[]).push({x:x/10,z:z/10,name,kind})}}
/** Where the light of each named shop under flats or a tower falls: three numbers each, x and z two metres out from the wall it is on, and 1 for a place to eat. */
export function doors(list:{poly:[number,number][];h:number;f?:string|null;signs?:ShopSign[]}[]){const o:number[]=[];for(const b of list){/* Low shop houses have theirs from their walls. */if(!b.signs||b.h<18&&!/^hdb/.test(b.f??''))continue;let A=0;b.poly.forEach((a,i)=>{const c=b.poly[(i+1)%b.poly.length];A+=a[0]*c[1]-c[0]*a[1]});const k=A>0?1:-1;for(const s of b.signs){let w=9,x=0,z=0;b.poly.forEach((a,i)=>{const c=b.poly[(i+1)%b.poly.length],u=c[0]-a[0],v=c[1]-a[1],l=Math.hypot(u,v)||1,t=Math.max(0,Math.min(1,((s.x-a[0])*u+(s.z-a[1])*v)/l/l)),d=Math.hypot(a[0]+u*t-s.x,a[1]+v*t-s.z);if(d<w){w=d;x=a[0]+u*t+v/l*k*2;z=a[1]+v*t-u/l*k*2}});if(w<9)o.push(x,z,s.kind===1?1:0)}}return o}
/** Which bay of a wall each name belongs to. Two names on one spot move along to the next free bay. */
export function signsOn(f:Face,n:number,signs?:ShopSign[]){const got=new Map<number,ShopSign>();if(signs)for(const s of signs){const dx=s.x-f.x,dz=s.z-f.z,u=dx*f.tx+dz*f.tz,d=dx*f.nx+dz*f.nz;if(Math.abs(d)>1.6||u<-.6||u>f.L+.6)continue;let i=Math.max(0,Math.min(n-1,Math.floor(u/f.L*n)));for(let k=0;k<n&&got.has(i);k++)i=(i+1)%n;if(!got.has(i))got.set(i,s)}return got}
const BOARD:[number,number][]=[[0xf1eee6,0xa3271f],[0xa8261f,0xf6efdc],[0x1f3f6e,0xf3f1ea],[0x23352b,0xe9d9a4],[0x20201f,0xeae6da],[0xe2b33a,0x2a211a],[0xf0ede4,0x20446b],[0x2f6b4a,0xf4f1e6],[0x5a3420,0xf0dcb0],[0xf4f2ec,0x26282a]];
const FOOD=[0xb0332b,0xd9d6cc,0x2f5f8a,0xc9a23c],LEAF=[0x3f6a2c,0x557f35,0x2f5526,0x6b8f45],POT=[0x9a5236,0x7d7a72,0xb9b2a2,0x3a4a55];
/** A coffee shop, by its name: open to the street from wall to wall, with tables put out in front. */
export const isKopi=(s?:ShopSign)=>!!s&&s.kind===1&&/COFFEE|KOPI|EATING HOUSE|FOOD ?COURT|FOOD CENT|HAWKER|CANTEEN/.test(s.name);
export const inChinese=(name:string):string|undefined=>ZH[name];
/** The trades already written along the streets of this tile, and where. */
const taken=new Map<string,[number,number][]>();export const newStreets=()=>taken.clear();
/** A made-up trade for a shop without a name. The same word does not come back within 150 m, on either side of the road. */
export const plainShop=(q:number,quarter=0,f?:Face,u=0,/* What stands behind its glass if it sells wares. */ware?:number):ShopSign=>{const L=TRADES[quarter]??TRADES[0],x=f?f.x+f.tx*u:0,z=f?f.z+f.tz*u:0;let i=Math.floor(q*L.length)%L.length;if(f){let far=-1,best=i;for(let n=0;n<L.length;n++){const k=(i+n*7)%L.length;if(ware!==undefined&&L[k][1]===0&&sortOf(L[k][0])!==ware)continue;let d=1e9;for(const[a,b]of taken.get(L[k][0])??[])d=Math.min(d,Math.hypot(a-x,b-z));if(d>far){far=d;best=k}if(d>150)break}i=best;const t=taken.get(L[i][0]);t?t.push([x,z]):taken.set(L[i][0],[[x,z]])}
  const[name,kind]=L[i],zh=quarter===0||quarter>3?ZH[name]:undefined;return{x:0,z:0,name,kind,...(kind===0&&ware!==undefined?{ware}:{}),...(zh&&(q*977)%1<.72?{zh}:{})}};
/** What a stand by the door says, for food and for goods. */
const CARD=[['MENU','TODAY','OPEN','LUNCH','KOPI','SET MEAL'],['SALE','OPEN','NEW IN','COME IN','GIFTS']];
/** Which face a board is painted in: heavy, condensed, high serif, slab, round. */
const FACE=[0,1,0,3,2,1,0,4,3,1],faceOf=(q:number)=>FACE[(q>>>16)%10];
/** A sign along the wall with the name set to fit: a board, a framed board, loose letters on the wall, or a board with a small second line.
   A plain trade may carry its Chinese beside it, or over it where the board is short. */
export function board(f:Face,u0:number,u1:number,y0:number,y1:number,d:number,s:ShopSign){const q=hash(s.name+(s.x||s.z?'':Math.round(f.x+f.z+u0*7))),[bg,ink]=BOARD[q%BOARD.length],W=u1-u0,H=y1-y0,way=(q>>>8)%6,loose=way===0&&!s.zh,framed=way===1||way===2,two=way>3&&!s.x&&!s.z&&!s.zh,room=W-.3,most=Math.min(H*(two?.44:loose?.62:.56),.62);
  if(!loose){look('paint',bg,1,4);block(f,u0,u1,d,d+.14,y0,y1,'fstu')}
  if(framed){look('paint',ink,.9,4);const t=.045;front(f,u0+.05,u1-.05,y0+.05,y0+.05+t,d+.155);front(f,u0+.05,u1-.05,y1-.05-t,y1-.05,d+.155);front(f,u0+.05,u0+.05+t,y0+.05,y1-.05,d+.155);front(f,u1-.05-t,u1-.05,y0+.05,y1-.05,d+.155)}
  let t=s.name,face=faceOf(q);const gap=loose?.1:[.03,.05,.12,.03][(q>>>20)%4],mid=(y0+y1)/2,out=loose?d+.06:d+.18;if(wide(t,face,0,gap)*most*.7>room)face=1;
  if(s.zh){const han=s.kind===1||(q>>>9)%3?1:0,c=H*.6,zw=wide(s.zh,0,han)*c,h=Math.min(H*.4,(room-zw-.22)/wide(t,face,0,gap));look('paint',ink,1,4);
    if(h>=.13){const w=wide(t,face,0,gap)*h,x=(u0+u1)/2+(zw+.22+w)/2;letters(f,s.zh,x-zw/2,mid-c*.56,c,out,0,han);const l=!s.x&&!s.z&&(q>>>5)%4?line(q,s.kind):'',e=Math.max(w,1.1),k=l?Math.min(H*.19,(room-zw-.22)/wide(l,1,0,.1),e/wide(l,1,0,.1)):0,up=k>.07?H*.13:0,v=x-zw-.22-w/2;letters(f,t,v,mid+up-h/2,h,out,face,0,gap);if(up)letters(f,l,v,mid-H*.34,k,out,1,0,.1)}
    else{const a=Math.min(H*.5,room/wide(s.zh,0,han)),b=Math.min(H*.24,room/wide(t,1,0,gap));letters(f,s.zh,(u0+u1)/2,y1-H*.08-a,a,out,0,han);if(b>.08)letters(f,t,(u0+u1)/2,y0+H*.1,b,out,1,0,gap)}
    return}
  if(wide(t,1,0,gap)*.15>room)t=t.split(' ').reduce((a,w)=>wide(a+' '+w,1,0,gap)*.15>room?a:a?a+' '+w:w,'');const h=Math.min(most,room/wide(t,face,0,gap));if(!t||h<.08)return;
  const w=wide(t,face,0,gap)*h,y=mid+(two?H*.17:0)-h/2,left=!two&&(q>>>12)%4===0&&w<W*.7,u=left?u1-.18-w/2:(u0+u1)/2;
  // Loose letters stand off the wall and leave their shadow on it.
  if(loose){look('paint',0x4c443b,.8,1);letters(f,t,u-.02,y-.025,h,d+.012,face,0,gap)}
  look('paint',loose?0x2a2622:ink,1,4);letters(f,t,u,y,h,out,face,0,gap);
  if(two){const l=line(q,s.kind),k=Math.min(H*.22,room/wide(l,1,0,.12));if(k>.08)letters(f,l,(u0+u1)/2,y0+H*.12,k,out,1,0,.12)}
  // A name set to the side leaves room for the small print.
  if(left&&!loose&&W-w>1.5&&!s.x&&!s.z){const A=line(q,s.kind),B=line(q*7+3,s.kind),X=W-w-.62,k=Math.min(H*.2,X/wide(A,1,0,.1),X/wide(B,1,0,.1));if(k>.06){const c=u0+.2+X/2;letters(f,A,c,mid+.03,k,out,1,0,.1);if(B!==A)letters(f,B,c,mid-.03-k,k,out,1,0,.1)}}}
/** The first whole word of a name that fits on a board: a painter never cuts a word short. */
const whole=(n:string,max:number)=>{const w=n.split(/\s+/);return w.find(x=>x.length>2&&x.length<=max)??w.find(x=>x.length<=max)??'SHOP'};
/** The word for a hanging sign: a plain trade whole or not at all, of a name the longest word that fits. */
const upright=(s:ShopSign)=>s.x||s.z?s.name.split(/\s+/).filter(w=>w.length>3&&w.length<10&&!/^(SHOP|STORE|TRADING|SINGAPORE|LTD|PTE|THE|AND|WITH|FROM|RESTAURANT)$/.test(w)).sort((a,b)=>b.length-a.length)[0]:/^\S{3,9}$/.test(s.name)?s.name:undefined;
/** A sign that hangs out over the pavement, lettered downwards on both sides. */
export function blade(f:Face,u:number,y:number,d:number,s:ShopSign){const q=hash(s.name),[bg,ink]=BOARD[(q+3)%BOARD.length],t=[...(s.zh??upright(s)??whole(s.name,9))],h=s.zh?.42:t.length>7?.2:.24,step=s.zh?1.14:1.24,face=faceOf(q)===1?0:faceOf(q),H=t.length*h*step+.2;look('paint',bg,1,4);block(f,u-.06,u+.06,d,d+.62,y,y+H,'fstu');look('metal',0x4a4d4f);block(f,u-.02,u+.02,0,d+.6,y+H,y+H+.04,'fst');look('paint',ink,1,4);
  for(const k of[1,-1]){const g:Face={x:f.x+f.tx*(u+k*.06)+f.nx*(d+.31),z:f.z+f.tz*(u+k*.06)+f.nz*(d+.31),tx:-f.nx*k,tz:-f.nz*k,nx:f.tx*k,nz:f.tz*k,L:1};t.forEach((c,i)=>letters(g,c,0,y+H-.1-(i+1)*h*step+h*(step-1)*.5,h,.012,face,1))}}
/** A leafy pot: a tapered tub and a handful of blades and bushes. */
export function plant(f:Face,u:number,d:number,y:number,k:number,r:()=>number){look('paint',POT[r()*4|0],.9,5);const w=.16+.08*k;drum(f,u,d,y,'y',w*.75,.3+.1*k,10,w);const n=9+(k*5|0),W=[.3,1,.8,.06],T_=[0,.4,.75,1];for(let i=0;i<n;i++){look('cloth',LEAF[r()*4|0],.8+.3*r(),1);const a=i*2.4+r()*.7,up=r(),h=.3+(.25+.65*up)*k,l=.40+.25*k-.28*up,w_=.045+.04*k+.02*r(),y0=y+.3,c=Math.cos(a),s=Math.sin(a),P=(t:number,e:number)=>{const q=l*(.25*t+.9*t*t);return[f.x+f.tx*(u+c*q-s*e)+f.nx*(d+s*q+c*e),y0+h*(1.95*t-1.02*t*t),f.z+f.tz*(u+c*q-s*e)+f.nz*(d+s*q+c*e)]};
    // A long leaf that rises, widens and bends over at the tip.
    for(let j=0;j<3;j++){const A=P(T_[j],-w_*W[j]),B=P(T_[j+1],-w_*W[j+1]),C=P(T_[j+1],w_*W[j+1]),D=P(T_[j],w_*W[j]);quad(A,B,C,D,[0,0],[0,1],[1,1],[1,0]);quad(D,C,B,A,[1,0],[1,1],[0,1],[0,0])}}}
/** A quad turned to face away from its centre along `o`. */
export function q4(a:number[],b:number[],c:number[],d:number[],o:number[]){const n=[(b[1]-a[1])*(c[2]-a[2])-(b[2]-a[2])*(c[1]-a[1]),(b[2]-a[2])*(c[0]-a[0])-(b[0]-a[0])*(c[2]-a[2]),(b[0]-a[0])*(c[1]-a[1])-(b[1]-a[1])*(c[0]-a[0])];if(n[0]*o[0]+n[1]*o[1]+n[2]*o[2]<0)quad(d,c,b,a,[0,0],[1,0],[1,1],[0,1]);else quad(a,b,c,d,[0,0],[1,0],[1,1],[0,1])}
/** A drum of `n` sides from (u,d,y) along `ax`: y upright, u along the wall, d out from it. Radius r at the start, r2 at the end. */
export function drum(f:Face,u:number,d:number,y:number,ax:'y'|'u'|'d',r:number,l:number,n=6,r2=r,caps:0|1|2=1){const U=[f.tx,0,f.tz],N=[f.nx,0,f.nz],Y=[0,1,0],[A,B,C]=ax==='y'?[Y,U,N]:ax==='u'?[U,Y,N]:[N,U,Y],o=[f.x+f.tx*u+f.nx*d,y,f.z+f.tz*u+f.nz*d];
  const at=(t:number,k:number,rr:number)=>[0,1,2].map(i=>o[i]+A[i]*k+(B[i]*Math.cos(t)+C[i]*Math.sin(t))*rr),T=(i:number)=>i/n*6.2832;
  for(let i=0;i<n;i++){const tm=T(i+.5);q4(at(T(i),0,r),at(T(i+1),0,r),at(T(i+1),l,r2),at(T(i),l,r2),[0,1,2].map(k=>B[k]*Math.cos(tm)+C[k]*Math.sin(tm)))}
  // Caps: two segments to a quad. 1 the far end only, 2 both.
  if(caps)for(let i=0;i<n;i+=2){/* The odd segment at the end is a triangle: its spare corner sits on the middle, or the face would have no normal. */const j=i+2>n?0:i+2,m=j?1:0,c=(k:number,rr:number)=>[at(T(i),k,rr),at(T(i+1),k,rr),at(T(j),k,rr*m),at(0,k,0)];const[a,b,e,o]=c(l,r2);q4(a,b,e,o,A);if(caps>1){const[a,b,e,o]=c(0,r);q4(a,b,e,o,A.map(v=>-v))}}}
/** 5 for what stays out all night, 7 for what is taken in when the shop shuts. */
let mv=5;
// Plastic as the sun leaves it, a third of the way to grey.
const PLASTIC=[0x9e4e47,0x4a6184,0x55745a,0xbab7ae,0xa88648,0x8a4951];
/** Plastic stools stacked by the wall, or one standing alone. */
function stools(f:Face,u:number,d:number,y:number,k:number,r:()=>number){look('paint',PLASTIC[r()*6|0],.9,mv);for(let i=0;i<k;i++)drum(f,u,d,y+i*.075,'y',.19,.45,12,.15,i===k-1?1:0)}
/** Crates of plastic, a column of a few, the slots in their sides dark. */
function crate(f:Face,u:number,d:number,y:number,k:number,r:()=>number){const c=PLASTIC[r()*6|0];for(let i=0;i<k;i++){const v=y+i*.29,o=(r()-.5)*.06;look('paint',c,.85-.06*i*r(),mv);block(f,u+o,u+o+.52,d,d+.36,v,v+.28,'fstb');look('paint',c,.45,mv);for(const h of[.06,.15])front(f,u+o+.06,u+o+.46,v+h,v+h+.04,d+.362)}}
/** A gas cylinder for the kitchen, red going pink in the sun, grey valve on top. */
function gas(f:Face,u:number,d:number,y:number){look('paint',0xa9473a,.9,5);drum(f,u,d,y,'y',.16,.62,10,.16);look('metal',0x77797a);drum(f,u,d,y+.62,'y',.05,.1,6)}
/** A hand trolley leant against a column. */
function trolley(f:Face,u:number,d:number,y:number){look('metal',0x3e4243,1,5);for(const e of[-.17,.17])block(f,u+e-.015,u+e+.015,d,d+.03,y+.05,y+1.25,'fstu');block(f,u-.2,u+.2,d,d+.22,y,y+.02,'fstu');block(f,u-.17,u+.17,d,d+.03,y+.6,y+.63,'f');look('paint',0x222324,1,5);for(const e of[-.21,.17])drum(f,u+e,d+.12,y+.1,'u',.1,.05,6,.1,2)}
/** A wheelie bin, green or grey, its lid a little wider. */
function bin(f:Face,u:number,d:number,y:number,r:()=>number){const c=r()<.6?0x2f5640:0x5e6366;look('paint',c,.9,5);block(f,u,u+.58,d,d+.55,y,y+.92,'fstb');look('paint',c,.75,5);block(f,u-.02,u+.6,d-.03,d+.6,y+.92,y+.97,'fstbu');look('paint',0x1d1e1e,1,5);drum(f,u+.06,d+.48,y+.1,'u',.1,.06,6,.1,2);drum(f,u+.46,d+.48,y+.1,'u',.1,.06,6,.1,2)}
/** A folded umbrella or a closed parasol leant in a corner. */
function brolly(f:Face,u:number,d:number,y:number,r:()=>number){look('cloth',[0x2c3e5a,0x7a2a26,0x3d5a3a,0xb8b2a2][r()*4|0],.85,1);drum(f,u,d,y+.25,'y',.035,.65,5,.075);look('metal',0x5a5c5c);drum(f,u,d,y,'y',.012,1.15,3,.012,0)}
/** A meter box on the wall with its conduit up to the ceiling, and cables strung along under it. */
function meters(f:Face,u:number,d:number,y:number,top:number,r:()=>number){look('paint',0x8b8d88,.85,5);block(f,u,u+.32,d,d+.14,y+1.45,y+1.95,'fstu');look('paint',0x5c5e5c,1,5);block(f,u+.13,u+.19,d,d+.06,y+1.95,top,'fs');const k=1+(r()*3|0);look('paint',0x1d1e1e,1,5);for(let i=0;i<k;i++){const v=top-.08-i*.05;block(f,u-1.5-r()*2,u+.6+r()*1.5,d,d+.025,v,v+.02,'fu')}}
/** Table with stools, as a kopitiam sets them out under the arcade. */
function table(f:Face,u:number,d:number,y:number,r:()=>number){look('paint',0xd6d2c8,1,mv);drum(f,u,d,y+.72,'y',.38,.035,16,.38,2);look('metal',0x4d5050,1,mv);drum(f,u,d,y,'y',.2,.025,6,.2);drum(f,u,d,y+.025,'y',.035,.7,4,.035,0);const c=PLASTIC[r()*6|0];for(const[a,b]of[[-.6,0],[.6,.05],[.05,-.6],[0,.6]]){if(r()<.25)continue;look('paint',c,.9,mv);drum(f,u+a+(r()-.5)*.12,d+b+(r()-.5)*.12,y,'y',.19,.45,12,.15)}}
/** The same table, taken in while the shop is shut. */
export function tableOut(f:Face,u:number,d:number,y:number,r:()=>number){const was=mv;mv=7;table(f,u,d,y,r);mv=was}
/** Coffee shops open before seven and shut late, so their numbers all lie low. The shader does the same sum. */
export const kopiNo=(no:number)=>no*.45;
/** Goods put out in front of a shop: stepped crates, boxes, a rack. */
function crates(f:Face,u:number,d:number,y:number,w:number,r:()=>number){for(let i=0;i<w/.56;i++)crate(f,u+i*.56,d+(r()-.5)*.08,y,1+(r()*3|0),r)}
export function awning(f:Face,a:number,b:number,y:number,out:number,colour:number,stripe=false){look('cloth',colour,1,stripe?2:0);const w=b-a,P=(u:number,d:number,v:number)=>[f.x+f.tx*u+f.nx*d,v,f.z+f.tz*u+f.nz*d],lo=y-out*.34;quad(P(a,out,lo),P(a,.03,y),P(b,.03,y),P(b,out,lo),[0,0],[0,out],[w,out],[w,0]);quad(P(a,out,lo-.02),P(b,out,lo-.02),P(b,.03,y-.02),P(a,.03,y-.02),[0,0],[w,0],[w,out],[0,out]);front(f,a,b,lo-.24,lo,out,a);for(const u of[a,b])side(f,u,.03,out,lo-.02,lo,u===a?-1:1)}
/** An outdoor air-con unit, 76 cm wide, yellowed by the sun, on two steel brackets. */
export function condenser(f:Face,u:number,y:number,d:number,rest='stu'){const c=hash(u.toFixed(2)+y.toFixed(1))%3,body=[0xcdc6ae,0xc4bfae,0xd2cbb6][c];look('ac',body);const L=pen.L,was=setBase(y);pen.L=1;block(f,u,u+.76,d,d+.28,y,y+.52,'f');setBase(was);if(rest){look('paint',body,.94);block(f,u,u+.76,d,d+.28,y,y+.52,rest)}
  if(d>.05){look('metal',0x5d605e);for(const a of[u+.08,u+.64])block(f,a,a+.04,0,d+.28,y-.05,y-.01,'fstu')}pen.L=L}
const AWN=[0x8c2f2a,0x2f5a48,0x2f4a70,0xc9c3b2,0xa8762f,0x6b6f70];
/** The floor a shopper stands on, above the lowest ground the building touches. */
export const FLOOR=.72;
/** A trestle of open cartons and trays at the edge of the covered way: every one a different size, half empty or heaped, with a price on a stick. */
/** What lies in one box on a trestle, from (a,g0) to (b,g1), its rim at height `y`: by trade, as the stalls of Sago Street, Buffalo Road and Bras Basah Complex lay theirs out. */
const CLOTH=[0x8e4038,0x35506e,0xc9b48a,0x5d7352,0xd8d0c0,0x7a5470,0xb5703a,0x2f3f4a],SPINE=[0x7e2f2a,0x2c4660,0xd8cfb8,0x3f5a44,0xc79a3c,0x4a3a4c,0xe4e0d4,0x9c5a34,0x22282e],FRUIT=[0xc96f1e,0xa8322a,0xc9a43a,0x6f8a3a,0xb8862e,0x7d2c33],HEAP=[0xa5642a,0x8c4a26,0xc4a468,0x6d4a30,0xb98a34,0x74302a,0x9a8a62,0xd2c29a],PACK=[0xb8b2a2,0x9e4e3e,0x4c6b7e,0xc4a24e,0x5f7a58,0xd6d2c6,0x7a5a72,0x8a6a48];
function fill(f:Face,goods:Goods,a:number,b:number,g0:number,g1:number,y:number,r:()=>number){const w=b-a,l=g1-g0,any=(L:number[])=>L[r()*L.length|0];
  if(goods==='cloth'){for(let j=0;j<2;j++){const z=g0+l*(j*.5+.02),n=3+(r()*4|0);for(let i=0;i<n;i++){const o=.012*r();look('cloth',any(CLOTH),.8+.3*r(),7);block(f,a+o,b-.012*r(),z+o,z+l*.46,y-.06+i*.026,y-.06+i*.026+.024,i===n-1?'fst':'fs')}}return}
  if(goods==='book'){for(let j=0;j<2;j++){const z=g0+l*(j*.5+.01);let x=a;while(x<b-.02){const k=Math.min(.016+.026*r(),b-x),h=.15+.09*r();look('paint',any(SPINE),.75+.35*r(),7);block(f,x,x+k-.002,z,z+l*(.40+.06*r()),y-.08,y-.08+h,j?'fst':'ft');x+=k}}return}
  if(goods==='fruit'){const c=any(FRUIT),q=.036+.012*r(),n=Math.max(2,Math.floor(w/q/2)),m=Math.max(2,Math.floor(l/q/2));look('paint',c,.6,7);top(f,a,b,g0,g1,y-.03);for(let j=0;j<m;j++)for(let i=0;i<n;i++){const u=a+w*(i+.5)/n,d=g0+l*(j+.5)/m,v=y-.03+.05*(1-j/m)+.012*r();look('paint',c,.8+.35*r(),7);drum(f,u,d,v,'y',q,q*.8,6,q*.55)}return}
  if(goods==='heap'){const c=any(HEAP),u=(a+b)/2,d=(g0+g1)/2,h=.05+.05*r();look('paint',c,.8,7);top(f,a,b,g0,g1,y-.02);look('paint',c,1,7);const f2:Face={...f,x:f.x+f.tx*u+f.nx*d,z:f.z+f.tz*u+f.nz*d},k=Math.min(w,l)*.48;drum(f2,0,0,y-.02,'y',k,h*.7,10,k*.52,0);look('paint',c,1.12,7);drum(f2,0,0,y-.02+h*.7,'y',k*.52,h*.3,10,k*.12);if(r()<.5){look('metal',0xa8acae,1,7);drum(f,u+k*.3,d+k*.3,y+h*.4,'u',.022,.12,6,.03)}return}
  if(goods==='bowl'||goods==='jar'){const c=any(goods==='bowl'?[0xdedbd2,0x6d8aa6,0xcfd3d4,0xb5b9bb]:[0x7c4630,0x2f5a5c,0xd9d2c0,0x35506e,0x9a7a3c]),q=goods==='bowl'?.07:.045,n=Math.max(1,Math.floor(w/q/2.1)),m=Math.max(1,Math.floor(l/q/2.1));for(let j=0;j<m;j++)for(let i=0;i<n;i++){const u=a+w*(i+.5)/n,d=g0+l*(j+.5)/m;if(r()<.1)continue;look('paint',c,.8+.3*r(),7);if(goods==='bowl')for(let e=0,k=1+(r()*4|0);e<k;e++)drum(f,u,d,y-.05+e*.03,'y',q*.5,.05,8,q,e===k-1?1:0);else{const h=.07+.07*r();drum(f,u,d,y-.04,'y',q*.6,h*.55,8,q,0);drum(f,u,d,y-.04+h*.55,'y',q,h*.45,8,q*.35)}}return}
  // Packs of one make stand in rows, a pale label on each.
  const c=any(PACK),n=Math.max(2,Math.round(w/(.07+.05*r()))),h=.09+.07*r(),L=c===0xd6d2c6||c===0xb8b2a2?any([0x9e4e3e,0x3d5a72,0x55703f]):0xe8e2d2;for(let j=0;j<3;j++)for(let i=0;i<n;i++){if(j===2&&r()<.12)continue;const u=a+w*i/n,k=w/n*.9,d=g0+l*j/3,z=d+l*.28,v=y-.06+.012*r();look('paint',c,.82+.25*r(),7);block(f,u,u+k,d,z,v,v+h,j===2?'fst':'ft');look('paint',L,1,7);front(f,u+k*.14,u+k*.86,v+h*.42,v+h*.78,z+.002)}}
function outside(f:Face,u:number,w:number,d:number,y:number,r:()=>number,goods:Goods){const h=.52+.2*r(),D=.55;look('metal',0x73787a,1,7);for(const e of[u+.05,u+w-.09])for(const g of[d+.04,d+D-.08])block(f,e,e+.035,g,g+.035,y,y+h-.03,'fs');look('paint',[0x6d5a40,0x9a958a,0x3f5a78][r()*3|0],.9,7);block(f,u,u+w,d,d+D,y+h-.03,y+h,'fst');
  const B=goods==='fruit'||goods==='heap'?[0x3d6a5a,0xb08a5c,0x8f949a,0x3f6284]:[0xb08a5c,0xa07c50,0xe0dccf,0x8c7a5e];for(let x=u+.03;x<u+w-.24;){const c=Math.min(.28+.2*r(),u+w-.03-x),t=.10+.06*r(),q=r(),lean=.02*r();look('paint',B[r()*B.length|0],.9,7);const a=x,b=x+c-.03,g0=d+.03+lean,g1=d+D-.04+lean,Y=y+h;block(f,a,a+.012,g0,g1,Y,Y+t,'fs');block(f,b-.012,b,g0,g1,Y,Y+t,'fs');block(f,a,b,g1-.012,g1,Y,Y+t,'ft');block(f,a,b,g0,g0+.012,Y,Y+t+.02,'ft');
    fill(f,goods,a+.014,b-.014,g0+.014,g1-.014,Y+t,r);
    if(q>.45){const v=Y+t-.09,e=a+(b-a)*.3;look('paint',q>.7?0xf4f1e8:0xf2d23a,1,7);front(f,e,e+.13,v,v+.10,g1+.003);look('paint',0x8e2a20,1,7);front(f,e+.03,e+.10,v+.03,v+.07,g1+.006)}x+=c}
  if(r()<.7)crate(f,u+w*r()*.6,d+.1,y,1,r)}
/** One bay of covered way: tiled floor, ceiling lamp, sign, goods or tables or plants. `way` is how deep it runs. */
export function arcadeBay(f:Face,u0:number,u1:number,y0:number,yg:number,way:number,seed:number,s:ShopSign|undefined,busy:boolean,nth=0,/* Under flats: no sign hung over the pavement, and a coffee shop keeps its own hours and one board over all its bays. */flats=false,quarter=0){const own=pen.seed,bay=pen.bay;
  bayOf(f,u0,u1,y0,yg,way,seed,s,busy,(k:number)=>{pen.bay=k},()=>{const no=shopNo(own,nth);pen.seed=Math.round((flats&&isKopi(s)?kopiNo(no):no)*255)/255},flats,quarter,own,nth);pen.seed=own;pen.bay=bay;mv=5}
function bayOf(f:Face,u0:number,u1:number,y0:number,yg:number,way:number,seed:number,s:ShopSign|undefined,busy:boolean,kin:(k:number)=>void,number:()=>void,flats=false,quarter=0,home=0,nth=0){const r=mulberry(seed*1e9+u0*977|0),w=u1-u0,y=y0+FLOOR,kind=s?.kind??(r()<.3?1:r()<.6?0:-1);
  const own=pen.bay,kinB=kind===1?EAT_BAY:SELLS;number();/* The floor takes the light of its own shop, and loses it at closing. */if(kind>=0){kin(kinB);spill(f,u0,u1,-way,way,home,nth,pen.seed,kind===1)}look('paint',[0x8a6656,0x8c8a83,0x6f7c77,0x93806a][r()*4|0],.62,2);top(f,u0,u1,-way,.12,y);kin(own);look('paint',0x8d8a82);front(f,u0,u1,y0,y,.12);kin(LAMP);
  look('paint',0xf4f0e2,1,4);block(f,(u0+u1)/2-.6,(u0+u1)/2+.6,-way*.55,-way*.55+.14,yg-.12,yg-.04,'fsu');kin(kinB);
  if(s&&!(flats&&isKopi(s)))board(f,u0+.24,u1-.24,yg-.70,yg-.10,.04,s);if(s&&!flats&&(hash(s.name)>>>5)%3&&(s.zh||upright(s)))blade(f,u1-.5,yg+.45,.16,s);
  small(()=>{if(s&&r()<.3){const[bg,ink]=BOARD[(hash(s.name)+5)%BOARD.length],u=u0+.9+r()*(w-1.8),h=.5,l=1.15;look('paint',bg,1,4);block(f,u-.03,u+.03,-l-.25,-.25,yg-.95-h,yg-.95,'fbst');look('paint',ink,1,4);const own_=s.x||s.z,P=PLATE[s.kind]??PLATE[0],word=own_?whole(s.name,11):P[Math.abs(Math.round((f.x+f.tx*u+(f.z+f.tz*u)*1.7)/4.6))%P.length]/* neighbours differ */,fc=faceOf(hash(s.name)+(own_?0:nth*65536)),k=Math.min(.26,(l-.14)/wide(word,fc));for(const e of[1,-1]){const g:Face={x:f.x+f.tx*(u+e*.03)-f.nx*(.25+l/2),z:f.z+f.tz*(u+e*.03)-f.nz*(.25+l/2),tx:-f.nx*e,tz:-f.nz*e,nx:f.tx*e,nz:f.tz*e,L:1};letters(g,word,0,yg-.95-h/2-k/2,k,.012,fc)}}});
  if(!busy&&!s)return;const q=r();if(q<.42)awning(f,u0+.22,u1-.22,yg-.78,1.15+r()*.5,AWN[r()*6|0],r()<.35);
  // The floor of the bay: along the wall from, to, and out from it from, to. What finds its place taken is left out, so nothing stands inside something else.
  const kept:number[][]=[],free=(a:number,b:number,c:number,d:number)=>{if(kept.some(k=>a<k[1]&&b>k[0]&&c<k[3]&&d>k[2]))return false;kept.push([a,b,c,d]);return true},goods=goodsOf(s?.name??'',kind,s?.ware??wares(home,nth));
  // Goods brought out to the front between the pillars, on trestles by day and evening, taken in when the shop shuts.
  small(()=>{const q=mulberry(seed*7e8+u0*131|0);if((kind===0||kind===2)&&w>2.6&&q()<.62){mv=7;const W=Math.min(w-1.5,1.1+q()*1.3);free(u0+.45,u0+.6+W,-.9,-.15);outside(f,u0+.5,W,-.82,y,q,goods);mv=5}});
  small(()=>{mv=7;const set=(u:number,d:number)=>{if(free(u-.72,u+.72,d-.6,d+.6))table(f,u,d,y,r)};if(kind===1&&w>3){set(u0+w*.3,-way*.45);if(w>4.4)set(u0+w*.72,-way*.5)}else if(kind===0||kind===2){free(u0+.55,u0+1.2+Math.min(1.7,w*.34),-way,-way+.55);crates(f,u0+.6,-way+.12,y,Math.min(1.7,w*.34),r)}mv=5;});
  // Paper lanterns in Chinatown and where its shops went, lit while the shop trades. Little India and Kampong Glam hang none.
  small(()=>{if(busy&&r()<.34){const c=[0xa83224,0xc08a34,0xa83224][r()*3|0];for(let i=0,n=2+(r()*3|0);i<n&&(quarter<2||quarter===5);i++){const u=u0+(i+.7)*w/(n+.4),d=-.28,v=yg-1.22;look('paint',c,1,4);drum(f,u,d,v,'y',.085,.085,12,.155,0);drum(f,u,d,v+.085,'y',.155,.10,12,.155,0);drum(f,u,d,v+.185,'y',.155,.085,12,.085,0);look('paint',0xb98a34,1,1);drum(f,u,d,v-.035,'y',.08,.035,8,.085,1);drum(f,u,d,v+.27,'y',.085,.035,8,.08,1);look('cloth',0xb23024,1,1);drum(f,u,d,v-.30,'y',.022,.27,5,.012,0);look('paint',0x1d1e1e,1,1);block(f,u-.006,u+.006,d-.006,d+.006,v+.3,yg-.75,'fs')}}});
  small(()=>{if((kind===0||kind===2)&&goods==='cloth'&&r()<.6){const C=[0x9c3b32,0x2f5a86,0xd8cfb8,0x3f7a5a,0xd19a3a,0x5a3a6a,0xe6e2d8];look('metal',0x7d8182);block(f,u0+.6,u0+w*.6,-way+.5,-way+.53,yg-1.05,yg-1.02,'fu');for(let u=u0+.68;u<u0+w*.6-.2;u+=.3){look('cloth',C[r()*7|0],1,7);const l=.45+r()*.45;front(f,u,u+.26,yg-1.05-l,yg-1.05,-way+.52+r()*.06)}}});
  if(kind<0&&r()<.8||kind>=0&&r()<.16){look('shutter',[0x8a8f90,0x5f6f78,0x9a927f,0x47604f][r()*4|0]);front(f,u0+.42,u1-.42,y+(kind<0?0:1.7),yg-.75,-way+.05)}
  // What a shop tapes up and puts out: posters by the door, a menu on a stand, price cards on the goods. Shapes only, no brands.
  small(()=>{if(kind>=0){const card=(u:number,d:number,v:number,cw:number,ch:number,k:number)=>{const c=[0x8e4038,0xcfc9b8,0xb08c4a,0x3a5566,0x46664d,0x2a2b2c][k*6|0],i=[0xd8d0bc,0x7e3a32,0x5e3a2c,0xd6d4cc,0xd6d0bc,0xb89c5a][k*6|0];look('paint',c,.85,mv);front(f,u,u+cw,v,v+ch,d);look('paint',i,1,mv);const L=CARD[kind===1?0:1],t=L[(k*97|0)%L.length],h=Math.min(ch*.17,cw*.8/wide(t,1));letters(f,t,u+cw/2,v+ch*.76,h,d+.014,1);for(let j=0,e=r();j<2;j++)front(f,u+cw*(.14+.2*e*j),u+cw*(.86-.25*e*(1-j)),v+ch*(.64-j*.07),v+ch*(.64-j*.07)+.02,d+.014);
      // A plate of something, or whatever is on offer: a ring with a heap in it, and the price.
      const q=Math.min(ch*.36,cw*.62);const disc=(r:number,e:number)=>{const c=u+cw*.5,y0=v+ch*.14+q*.5,P=(i:number)=>{const a=i/14*6.2832,x=c+r*Math.cos(a);return[f.x+f.tx*x+f.nx*(d+e),y0+r*Math.sin(a),f.z+f.tz*x+f.nz*(d+e)]},O=[f.x+f.tx*c+f.nx*(d+e),y0,f.z+f.tz*c+f.nz*(d+e)];for(let i=0;i<14;i+=2)q4(P(i),P(i+1),P(i+2),O,[f.nx,0,f.nz])};
      disc(q*.5,.014);look('paint',c,.8,mv);disc(q*.42,.022);look('paint',[0xb5702a,0x9a3a22,0x5f7a34,0xcaa35a][k*23%4|0],.9,mv);disc(q*.27,.03)};
    for(let i=0,n=r()*2.4|0;i<n;i++){free(u0+.5+i*.52,u0+.9+i*.52,-9.1,-9)/* on the wall */;card(u0+.5+i*.52,-way+.03,y+1.15+r()*.3,.38,.54,r())}if(r()<.6)card(u1-.40,.06,y+1.3,.34,.5,r());
    if(kind===0||kind===2)for(let i=0;i<3;i++){look('paint',i%2?0xf2d23a:0xf4f1e8,1,7);front(f,u0+.7+i*.5,u0+.86+i*.5,y+.42,y+.53,-way+.56)}
    if((kind===1||r()<.3)&&free(u1-1.3,u1-.68,-.45,-.05)){const u=u1-1.25,d=-.35;mv=7;look('paint',0x3b2a1e,1,7);block(f,u-.03,u+.55,d-.05,d,y,y+1.15,'fbst');card(u+.02,d+.01,y+.25,.48,.82,r());mv=5}
    if(r()<.45){const want=u0+.9+r()*(w-2),u=[want,u1-1.02,u0+.42].find(q=>free(q-.05,q+.61,-.6,.06))??-1,k=r();if(u<0)return;const c=[0x23302b,0xe9e2cd,0x7c2a22][r()*3|0],i=c===0xe9e2cd?0x33302b:0xf0ead8;look('paint',c,1,7);block(f,u,u+.56,-.08,.02,y,y+.92,'fbst');look('paint',i,1,7);const say=(t:string,left:number,v:number,h:number,most:number,fc:number)=>{const q=Math.min(h,most/wide(t,fc)),W_=wide(t,fc)*q;letters(f,t,u+.56-left-W_/2,v,q,.034,fc)},L=kind===1?CARD[0]:CARD[1],o=r()*9|0;say(L[o%L.length],.07,y+.74,.12,.42,o%2?4:0);
      for(let j=1;j<6;j++){const v=y+.74-j*.105;let e=u+.49;for(let n=1+(r()*2.4|0);n>0&&e>u+.24;n--){const c=.05+.09*r();front(f,Math.max(u+.2,e-c),e,v,v+.03,.034);e-=c+.025}front(f,u+.07,u+.10+.03*r(),v,v+.03,.034)}if(k<.4){look('cloth',[0xb0472b,0x5f7f35,0xc9922e][k*7.5|0],1,7);front(f,u+.12,u+.44,y+.06,y+.2,.034)}}
    }});
  // Split-bamboo blinds or faded canvas let down between the pillars against the low sun, rolled at the foot.
  {const h=hash(u0.toFixed(1)+y0.toFixed(1)+f.tx.toFixed(2)),k=(h%89)/89;if(k<.2){const c=[0x9a7f52,0x8c7446,0xa8935f,0x4c6656,0x8d5a48][(h>>>7)%5],d=-.10,lo=yg-.78-.55-1.1*((h>>>10)%64)/64;look(k<.13?'shutter':'cloth',c,.95);front(f,u0+.3,u1-.3,lo,yg-.74,d);rear(f,u0+.3,u1-.3,lo,yg-.74,d);look('cloth',c,.8);block(f,u0+.27,u1-.27,d-.05,d+.05,lo-.09,lo,'fbs')}}
  small(()=>{for(let i=0,n=kind<0?3:r()*2.6|0;i<n;i++){const u=r()<.5?u0+.55+r()*.5:u1-.55-r()*.5,d=-.35-r()*.8;if(free(u-.28,u+.28,d-.28,d+.28))plant(f,u,d,y,.5+r()*.8,r)}});
  // What people leave in the covered way and at the kerb, a different handful in each bay.
  small(()=>{const back=-way+.05;const su=u0+.35+r()*(w-1);if(r()<.55&&free(su-.2,su+.2,back,back+.45))stools(f,su,back+.25,y,2+(r()*6|0),r);if(r()<.35&&free(u1-.98,u1-.4,back,back+.4))crate(f,u1-.95,back,y,1+(r()*4|0),r);const gu=u0+.3+r()*.4;if(kind===1&&r()<.6&&free(gu-.17,gu+.17,back,back+.38))gas(f,gu,back+.2,y);
  if(r()<.22&&free(u0+.04,u0+.46,-.62,-.36))trolley(f,u0+.25,-.6,y);if(r()<.2&&free(u1-.84,u1-.18,-.8,-.05))bin(f,u1-.8,-.75,y,r);if(r()<.25&&free(u0+.15,u0+.35,back,back+.25))brolly(f,u0+.25,back+.15,y,r);const mu=u0+.15+r()*(w-.8);if(r()<.6&&free(mu-.05,mu+.6,-9.1,-9))meters(f,mu,back,y,yg-.02,r);})}
/** The upper floors of a shophouse: sills, dentils, capitals, pipes and condensers. `n` bays of three windows. Hoods, arches and fanlights are in the rendered windows (shopwindow.ts). */
export function relief(f:Face,n:number,w:number,yg:number,y1:number,fh:number,nF:number,y0:number,trim:number,seed:number,busy:boolean){const r=mulberry(seed*7e8|0),b3=w/3,ornate=seed>.35;look('paint',trim,.96);
  for(let j=0;j<nF;j++){const y=yg+j*fh;for(let i=0;i<n*3;i++){const a=i*b3+b3*.10,b=(i+1)*b3-b3*.10;block(f,a,b,0,.13,y+fh*.16-.12,y+fh*.16-.02,busy?'fu':'f')}
    if(j)block(f,0,f.L,0,.12,y-.1,y+.05,'fu')}
  if(ornate&&busy){const k=Math.min(24,Math.floor(f.L/.95));for(let i=0;i<k;i++){const u=(i+.3)*f.L/k;block(f,u,u+.2,.0,.24,y1-.62,y1-.44,'fu')}}
  if(busy)for(let i=0;i<=n;i++){const u=i===0?0:i===n?f.L-.46:i*w-.23;block(f,u,u+.46,0,.18,y1-.86,y1-.66,'fu');block(f,u,u+.46,0,.18,yg+.1,yg+.34,'fs')}
  // Rainwater pipe in the corner, and the machines everyone adds.
  look('paint',r()<.5?0xb9b6aa:0x8fa39c);block(f,.16,.27,.06,.17,y0+.4,y1-.2,'fs');block(f,.12,.31,.04,.21,y1-.75,y1-.5,'fs');
  if(busy)for(let i=0;i<n;i++)if(r()<.7){const u=i*w+(.12+.6*r())*w,y=yg+(r()*nF|0)*fh+.02;condenser(f,Math.min(u,f.L-1),y+.06,.14);look('paint',0xd9d6cc);block(f,Math.min(u,f.L-1)+.9,Math.min(u,f.L-1)+.95,0,.06,yg-.6,y+.4,'fs')}
  if(busy&&r()<.4){look('paint',0x77797a);block(f,f.L-.42,f.L-.14,0,.12,y0+1.9,y0+2.5,'fst')}}
