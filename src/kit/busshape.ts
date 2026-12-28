import * as T from 'three';
import {Build} from './vehicles';import {cabin,card,plate} from './carshape';
import {HEAD,ROOF,archAt,hull,patch,seam,skin,well,wheel,type Arch,type P3,type Row,type Sf} from './panels';
/* City bus in the lush green all operators use, 12 m, one deck or two, without any operator's marks. One rounded shell: windows, doors and
   the black mask round the screen are parts of it, so their edges are flush and light runs across them. */
const L=6,W=1.27,GREEN=0xffffff,DARK=0xb9c0b0,PT:Sf={r:.4,m:0,paint:1},TOP:Sf={r:.65,m:0,paint:1,g:ROOF},BLK:Sf={r:.3},GLASS:Sf={r:.05,m:0,g:6},RUB:Sf={r:.8};
/** Fresh lime of new buses, and the same coat after some years. */
export const GREENS=[0x8dbf2e,0x7fae35,0x95c433,0x6d9a3a];
/** A depot or road in life: mostly the green at every age, from new to chalky, and one in eight in a plain advertising wrap. */
export const LIVERIES=[...GREENS,...GREENS,0x86b83a,0x77a43e,0x9cc246,0x83a64c,0x8fb83f,0x6f9640,0x91bb35,0x7aa936,0x87b140,0x99c14a,0x80ad44,0x8cb236,0x96bf3c,0x74a031,0xe4e3dc,0x8a3e3a,0x3d5a80];
/** Panes along the side, front to back. The first and fourth are doors on the left. */
const PANE=[[-5.36,-4.14],[-4.06,-2.52],[-2.46,-.98],[-.9,.56],[.64,2.14],[2.2,3.7],[3.76,5.3]],AX=[-3.35,2.75];
export function bus(two:boolean,fine:boolean){const b=new Build(),H=two?4.38:3.1,s0=1.0,s1=two?2.32:2.4,w0=1.16,w1=two?2.24:2.5,u0=2.86,u1=3.74,lean=(y:number)=>-L+Math.max(0,y-1)*(two?.03:.045);
  const at=(y:number,i=0,f=0):Row=>[y,W-i,lean(y)+f,L-f*.6],H0=H-.3,rows:Row[]=[at(.29,.05,.03),at(.35),at(.62),at(.82),at(s0),at(w0),at(1.7),...(two?[at(w1),at(s1),at(2.62),at(2.72),at(u0),at(3.3),at(u1),at(3.84)]:[at(s1),at(w1),at(2.72)]),at(H0,.004),at(H0+.12,.03,.03),at(H0+.2,.09,.09),at(H0+.26,.2,.2),at(H,.5,.52)];
  const r=.48,A:Arch[]=AX.map(z=>({z,y:r,r:r+.075})),h=hull(rows,.34,.2,.07),S=(z:number)=>h.side(z),far=!fine;
  const cols=[0,.35,.7,1,1.25,1.5,1.75,2,...PANE.flat().map(S),...(fine?[-4.79,-4.71,-.21,-.13].map(S):[]),...(fine?archAt(A,true).map(S):[]),3,3.33,3.66,4,4.25,5];
  const keep=far?rows.filter((_,i)=>![2,3,6].includes(i)):rows,colsF=[0,.7,1.33,2,...PANE.flat().map(S),3,4,4.25,5];
  const pane=(z:number)=>PANE.findIndex(p=>z>p[0]&&z<p[1]),door=(c:number,z:number)=>c<0&&(pane(z)===0||pane(z)===3);
  skin(b,h,keep,far?colsF:cols,(c,y,z)=>{if(y>H0+.2)return'roof';const a=Math.abs(c),low=y>w0&&y<w1,up=two&&y>u0&&y<u1;
    if(a<2){if(y>s0&&y<s1)return a<1.42&&y>w0?'glass':'black';if(two&&y>2.72&&y<3.84)return a<1.42?'glass':'black';if(y>s0&&y<2.72)return'black';return y<.62?'dark':'paint'}
    if(a<=3){if(door(c,z)&&y>.35&&y<w1){const m=pane(z)?-.17:-4.75;return Math.abs(z-m)<.05?'black':'glass'}if(low||up)return pane(z)<0||far&&false?'black':'glass';if(y>w0-.18&&y<w0||y>w1&&y<w1+.09&&!two)return'paint';return y<.62?'dark':'paint'}
    if(a>4.2&&(two?up:y>1.7&&y<w1))return'glass';return y<.62?'dark':'paint'},{paint:[GREEN,PT],roof:[GREEN,TOP],dark:[DARK,PT],black:[0x0c0e10,BLK],glass:[0x10161a,GLASS]},fine?A:[]);
  const lay=(e:number,x0:number,x1:number,y0:number,y1:number,out:number,c:number,sf:Sf,round=8,n=10)=>patch(b,h.on(e,x0,x1,y0,y1),fine?n:3,fine&&y1-y0>.03?4:2,out,c,sf,round,(x1-x0)/(y1-y0));
  // The lid, dulled by sun and dust.
  b.box(2*(W-.46),.03,L-lean(H)-.78,0,H-.035,(lean(H)+L)/2+.1,GREEN,TOP);
  const mid=(s1+(two?2.72:2.72))/2;
  for(const s of[-1,1]){patch(b,h.on(-1,s*.66,s*1.36,.67,.92),fine?14:4,fine?5:2,.014,0xffffff,{r:.06,g:HEAD},5,2.8);
    // Stacked round lamps up the back corners.
    const ls:[number,number,number][]=[[1.5,0xa31218,2],[1.28,0xa31218,2],[1.06,0xc9781c,0],[.84,0xd8d8d4,0]];lay(1,s*.93,s*1.13,.7,1.64,.012,0x111315,{r:.4},8,6);for(const[y,c,g]of ls){const p=h.on(1,s*1.03,s*1.031,y,y+.001)(0,0);b.add(new T.CylinderGeometry(.078,.082,.03,fine?18:6),c,{r:.12,g},new T.Matrix4().makeTranslation(p[0],y,p[2]+.018).multiply(new T.Matrix4().makeRotationX(Math.PI/2)));if(fine)b.add(new T.TorusGeometry(.082,.007,5,18),0x3a3d3f,{r:.4,m:.5},new T.Matrix4().makeTranslation(p[0],y,p[2]+.03))}
    if(two)lay(1,s*.98,s*1.1,3.2,3.5,.012,0xa31218,{r:.15,g:2},4,6);
    A.forEach((a,i)=>{if(fine){well(b,s,W-.02,a,.3,.42);wheel(b,s*(W-.17),r,a.z,r,.27,i?4:3);seam(b,Array.from({length:17},(_,k)=>{const t=.0+Math.PI*k/16;return[s*(W+.002),a.y+Math.sin(t)*(a.r+.02),a.z+Math.cos(t)*(a.r+.02)] as P3}),.04,0x1a1d1a,RUB,.01);b.box(.3,.34,.012,s*(W-.17),.32,a.z+a.r+.02,0x111214,{r:.9})}
      else b.add(new T.CylinderGeometry(r,r,.28,10),0x1a1a1c,{r:.92,wheel:[r,a.z]},new T.Matrix4().makeTranslation(s*(W-.12),r,a.z).multiply(new T.Matrix4().makeRotationZ(Math.PI/2)))});
    if(!fine)continue;
    // Skirt panels, the rubber strip above them, side markers, and the joint between the decks.
    const V=(z:number,y0:number,y1:number)=>[[s*W,y0,z],[s*W,y1,z]] as P3[],free=(z:number)=>AX.every(a=>Math.abs(a-z)>.68)&&!(s<0&&PANE.some((p,i)=>i%3===0&&i<4&&z>p[0]-.05&&z<p[1]+.05));for(let z=-5.2;z<5.6;z+=1.18)if(free(z))seam(b,V(z,.32,.98),.008,0x16240a,RUB,.003);
    for(const y of two?[.99,2.5]:[.99])for(let z=-5.5;z<5.5;z+=.5)if(y>1.5||free(z)&&free(z+.5))seam(b,[[s*W,y,z],[s*W,y,z+.5]],.02,0x2b4a10,RUB,.004);for(const z of[-5.5,-2.2,1.2,4.3])b.box(.014,.035,.1,s*(W+.006),.74,z,0xc2701c,{r:.2});
    for(const p of PANE)if(!(s<0&&(p===PANE[0]||p===PANE[3]))){const y=w1-.36;seam(b,[[s*W,y,p[0]+.05],[s*W,y,p[1]-.05]],.022,0x0c0e10,RUB,.006)}
    // Mirrors like antennae, hung from the top corners.
    const my=two?s1-.02:s1+.1;b.bar([s*1.14,my,-L+.24],[s*1.4,my+.06,-L-.1],.026,0x111315,BLK,6);b.bar([s*1.4,my+.06,-L-.1],[s*1.42,my-.16,-L-.17],.026,0x111315,BLK,6);b.round(.21,.44,.13,.06,s*1.42,my-.38,-L-.18,0x111315,{r:.4},3);b.box(.165,.36,.01,s*1.42,my-.38,-L-.112,0x9aa4ac,{r:.03,m:.95});
    const x=s*.52+.0;b.bar([x,s0+.02,h.at(.5,s0)[2]-.035],[x-.36,s0+.66,h.at(.3,s0+.66)[2]-.03],.012,0x0b0c0d,BLK,4);b.bar([x-.36,s0+.12,h.at(.5,s0+.1)[2]-.035],[x-.36,s0+.98,h.at(.3,s0+.98)[2]-.026],.009,0x0b0c0d,BLK,4)}
  // On the roof: fans in the air-conditioning pack, escape hatches, and a pale walkway worn into the paint.
  const kit=()=>{const z0=two?3.4:-2.3,l=two?2.4:4.4,n=two?2:4;for(let k=0;k<n;k++)for(const s of[-1,1])b.box(.62,.012,.62,s*.46,H+.196,z0-l/2+(k+.5)*l/n,0x24282a,{r:.7});for(const z of two?[-3.4,.4]:[1.7,4.1]){b.box(.86,.07,.68,0,H+.0,z,0xc9ccc8,TOP);b.box(.7,.012,.52,0,H+.04,z,0x8f9491,TOP)}b.box(.5,.05,.4,.3,H-.005,two?-5:-5.1,0x33383a,{r:.6})};
  if(!fine){card(b,1.9,.24,mid,lean(mid)-.03,-1,.4);b.box(1.9,.26,two?2.4:4.4,0,H+.06,two?3.4:-2.3,0xa9aeab,TOP);kit();return cabin(b.done(),.4,two?2.42:0)}
  // Amber route sign behind the black mask: number, then the place it goes to.
  card(b,1.9,.25,mid,lean(mid)-.016,-1,.4);
  lay(-1,-.34,.34,.4,.54,.012,0x0b0c0d,BLK,8,6);plate(b,.47,lean(.5)-.026,-1,.3);lay(-1,-.6,.6,.68,.9,.006,0xe9eee0,PT,8,8);seam(b,Array.from({length:15},(_,i)=>h.on(-1,-1.5,1.5,.63,.63)(i/7-1,0)),.012,0x16240a,RUB);seam(b,Array.from({length:11},(_,i)=>h.on(-1,-1.3,1.3,.955,.955)(i/5-1,0)),.01,0x16240a,RUB);
  // Back: engine door with slats, plate, shut lines, high brake lamp.
  lay(1,-.82,.82,.72,1.06,.01,0x15181a,{r:.6},10,6);for(let k=0;k<6;k++)b.box(1.5,.018,.03,0,.755+k*.055,L+.016,0x33383a,{r:.5,m:.2},.5);for(const y of[.66,1.42])seam(b,[[-.88,y,L],[.88,y,L]],.012,0x16240a,RUB);for(const x of[-.88,.88])seam(b,[[x,.66,L],[x,1.42,L]],.012,0x16240a,RUB);for(const x of[-.7,.7])b.box(.09,.05,.03,x,1.38,L+.012,0x1c2a10,BLK);b.box(2.3,.1,.05,0,.38,L+.005,0x1d2022,RUB);plate(b,1.24,L+.012,1,.3);b.box(.42,.035,.02,0,two?3.9:2.66,L+.006,0x8c1016,{r:.2,g:2});
  if(two)for(const y of[2.5])seam(b,[[-1.05,y,L],[1.05,y,L]],.014,0x16240a,RUB);
  // Air-conditioning on the roof, fans and slats drawn by the paint.
  for(const[z,l]of two?[[3.4,2.4]]:[[-2.3,4.4]])b.round(1.9,.26,l,.1,0,H+.06,z,0xa9aeab,TOP,2);kit();
  // Door edges, handles inside the glass, and a step.
  for(const i of[0,3]){const[a,c]=PANE[i];for(const z of[a,c])b.box(.018,w1-.38,.045,-W-.004,(w1+.38)/2,z,0x0c0e10,BLK);b.box(.02,.05,c-a+.04,-W-.004,w1+.01,(a+c)/2,0x0c0e10,BLK);b.box(.06,.05,c-a,-W+.02,.35,(a+c)/2,0xb8a21c,{r:.7});for(const k of[-1,1])b.bar([-W-.022,.75,(a+c)/2+k*.11],[-W-.022,1.85,(a+c)/2+k*.11],.013,0xc9a21c,{r:.4},5)}
  return cabin(b.done(),.4,two?2.42:0)}
