import * as T from 'three';
import {Build} from './vehicles';import {cabin,letters,plate} from './carshape';
import {GRILLE,HEAD,TAIL,archAt,hull,patch,seam,skin,wheel,type Arch,type P3,type Row,type Sf} from './panels';
/* Lorries as they are on every road here, without any maker's face: a box lorry, a tipper and the small open lorry with drop sides. A flat
   faced cab with a big screen stands over the front axle, and behind it lies an open frame with tanks, guards and mud flaps to see. */
export type LorryKind='box'|'tipper'|'flat'|'canopy'|'light';
export const KINDS:LorryKind[]=['box','tipper','flat','canopy','light'];
interface Form{L:number;/** Half widths of cab and body. */ W:number;B:number;/** Cab: foot, belt, roof, length. */ y:number;belt:number;roof:number;cab:number;r:number;ax:number[];deck:number}
const FORM:Record<'box'|'tipper'|'flat',Form>={
  box:{L:7.4,W:1.0,B:1.1,y:.42,belt:1.36,roof:2.36,cab:1.72,r:.42,ax:[1.12,5.75],deck:.98},
  tipper:{L:8.6,W:1.22,B:1.25,y:.5,belt:1.62,roof:2.86,cab:2.0,r:.5,ax:[1.32,5.75,7.1],deck:1.12},
  flat:{L:5.3,W:.85,B:.92,y:.36,belt:1.2,roof:2.02,cab:1.52,r:.34,ax:[.98,3.95],deck:.8}};
/** Where the lamps are, as in carshape.ts. */
export const lorryLamps=(k:LorryKind):[number,number,number,number,number]=>{const f=FORM[k==='box'||k==='tipper'?k:'flat'];return[f.L/2,f.y+(k==='tipper'?.24:.54),f.W*.8,f.deck-.28,f.B-.3]};
const PAINT:Sf={r:.27,m:.18,paint:1},BLACK:Sf={r:.8},GLASS:Sf={r:.05,m:0,g:5},STEEL:Sf={r:.5,m:.5},ALU:Sf={r:.38,m:.6};
export function lorry(kind:LorryKind,fine:boolean){const f=FORM[kind==='box'||kind==='tipper'?kind:'flat'],b=new Build(),{L,W,B}=f,N=-L/2,E=L/2,Z=(z:number)=>N+z,cb=Z(f.cab),r=f.r,tip=kind==='tipper',flat=kind!=='box'&&!tip;
  // ---- cab ----
  const top=f.roof,lean=(y:number)=>Math.max(0,y-f.belt)*.17,row=(y:number,i=0,back=0):Row=>[y,W-i,N+lean(y)+back,cb-i*.4],w1=top-.36,H:Row[]=[row(f.y,.05,.05),row(f.y+.07),row(f.y+.38),row(f.belt-.33),row(f.belt-.04),row(f.belt+.02),row(f.belt+.14,.004),row(w1,.035),row(top-.2,.055),row(top-.1,.085,.03),row(top-.035,.15,.1),row(top,.3,.26)];
  const A:Arch={z:Z(f.ax[0]),y:r,r:r+.075},h=hull(H,.17,.06,.04),dz=[Z(.36),Z(.42),cb-.42,cb-.34],side=(z:number)=>h.side(z);
  const cols=[0,.12,.45,.8,1,1.33,1.66,2,...dz.map(side),...(fine?archAt([A],true):[]).map(side),2.9,3,3.5,4,4.5,5],in_=(q:number,a:number,c:number)=>q>a&&q<c;
  skin(b,h,fine?H:H.filter((_,i)=>[0,1,3,5,7,9,11].includes(i)),fine?cols:[0,.9,1.5,2,side(dz[0]),side(dz[3]),3,4,5],(c,y,z)=>{const a=Math.abs(c),wy=in_(y,f.belt,w1);if(a<1.05&&in_(y,f.belt-.01,w1+.02))return'glass';if(in_(a,2,3)&&wy&&z>dz[0]&&z<dz[3])return z<dz[1]&&y<f.belt+.13?'black':'glass';if(a>4.6&&wy)return'glass';if(a<=2&&y<f.y+.1)return'black';return'paint'},{paint:[0xffffff,PAINT],glass:[0x11161b,GLASS],black:[0x15171a,{r:.5}]},fine?[A]:[]);
  const on=h.on,lay=(e:number,x0:number,x1:number,y0:number,y1:number,out:number,c:number,sf:Sf,round=8,n=10)=>patch(b,on(e,x0,x1,y0,y1),fine?n:3,fine&&y1-y0>.03?4:2,out,c,sf,round,(x1-x0)/(y1-y0));
  const gy=f.belt-.2,ly=f.y+(tip?.24:.54);lay(-1,-W*.62,W*.62,f.belt-.37,f.belt-.1,.008,0x121416,{r:.45,g:GRILLE},8);lay(-1,-W*.5,W*.5,f.y+.13,f.y+.3,.008,0x0c0d0e,{r:.45,m:1,g:GRILLE},6);
  if(fine){seam(b,Array.from({length:15},(_,i)=>on(-1,-W-.08,W+.08,f.y+.385,f.y+.385)(i/7-1,0)),.012,0x0c0d0e,BLACK)}
  for(const s of[-1,1]){const x0=W*.6,x1=W+.05;patch(b,on(-1,s*x0,s*x1,ly-.1,ly+.1),fine?12:3,fine?5:2,.014,0xffffff,{r:.06,g:HEAD},6,(x1-x0)/.2);lay(-1,s*(W+.0),s*(W+.13),ly+.13,ly+.22,.014,0xc2701c,{r:.15},4,6);
    if(fine){const V=(z:number,y0:number,y1:number)=>Array.from({length:9},(_,i)=>h.at(s*side(z),y0+(y1-y0)*i/8)),za=Z(.3),zb=cb-.27,yl=A.y+A.r+.04;seam(b,V(zb,f.y+.12,w1+.05),.009,0x0c0d0e,BLACK);seam(b,V(za,yl,w1-.35),.009,0x0c0d0e,BLACK);seam(b,Array.from({length:6},(_,i)=>h.at(s*side(za+(zb-za)*i/5),w1+.05)),.009,0x0c0d0e,BLACK);
      const hz=zb-.16;b.box(.012,.06,.17,s*(W+.001),f.belt-.17,hz,0x101113,BLACK);b.round(.022,.026,.2,.01,s*(W+.02),f.belt-.17,hz,tip?0x202224:0xffffff,tip?BLACK:PAINT,1);
      // Rubber lip over the wheel.
      seam(b,Array.from({length:15},(_,i)=>{const t=.12+(Math.PI-.24)*i/14;return[s*(W+.004),A.y+Math.sin(t)*(A.r+.02),A.z+Math.cos(t)*(A.r+.02)] as P3}),.05,0x15171a,BLACK,.012);
      // Mirrors on long arms, the big one over a wide one.
      const mx=s*(W+.2),mz=N+.08,my=f.belt+.42;b.bar([s*(W-.03),top-.42,N+.3],[mx,my+.32,mz],.013,0x141618,BLACK,5);b.bar([s*(W-.0),f.belt-.02,N+.24],[mx,my-.34,mz],.013,0x141618,BLACK,5);b.bar([mx,my+.32,mz],[mx,my-.34,mz],.012,0x141618,BLACK,5);b.round(.2,.36,.07,.03,mx,my+.09,mz,0x17191b,{r:.45},2);b.box(.165,.31,.008,mx,my+.09,mz+.036,0x9aa4ac,{r:.03,m:.95});b.round(.18,.17,.07,.03,mx,my-.22,mz,0x17191b,{r:.45},2);b.box(.15,.13,.008,mx,my-.22,mz+.036,0x9aa4ac,{r:.03,m:.95});
      b.box(.2,.035,.32,s*(W-.12),f.y+.02,A.z-A.r-.14>N?N+.3:A.z,0x1b1d1f,BLACK);
      const x=s*W*.45;b.bar([x,f.belt+.02,h.at(.4,f.belt)[2]-.03],[x-.42,f.belt+.33,h.at(.4,f.belt+.33)[2]-.022],.008,0x0c0d0e,BLACK,4)}
    else b.box(.12,.4,.08,s*(W+.17),f.belt+.42,N+.1,0x141618,BLACK)}
  // ---- frame ----
  const dk=f.deck,fz=cb-.5,zr=E-.12;for(const s of[-1,1])b.box(.07,.2,zr-fz,s*.38,dk-.24,(zr+fz)/2,0x1c1e20,{r:.75});const back=f.ax[f.ax.length-1],mid=(cb+Z(f.ax[1])-r-.1)/2;
  if(fine){for(let z=cb+.5;z<zr;z+=1.1)b.box(.74,.1,.06,0,dk-.24,z,0x1c1e20,{r:.75});b.box(.14,.14,Z(f.ax[1])-cb,0,dk-.38,(Z(f.ax[1])+cb)/2,0x24272a,STEEL);
    // Tank, battery box and spare wheel hang between the axles.
    b.round(.42,.38,flat?.6:.95,.06,-(B-.36),dk-.36,mid,0x9a9fa2,ALU,2);for(const o of[-.24,.24])b.box(.43,.4,.035,-(B-.36),dk-.36,mid+o*(flat?.7:1),0x2a2d2f,STEEL);b.round(.4,.34,.5,.03,B-.36,dk-.36,mid-.1,0x1a1c1e,BLACK,1);
    if(!flat)for(const s of[-1,1])for(const y of[dk-.2,dk-.46])b.box(.025,.09,Z(f.ax[1])-r-.18-(cb+.12),s*(B-.05),y,(Z(f.ax[1])-r-.18+cb+.12)/2,0xb4b8ba,ALU)}
  // Axles: single wheels in front, pairs behind, a flap after each.
  f.ax.forEach((a,i)=>{const z=Z(a),w=flat?.19:.25;for(const s of[-1,1]){const x=(i?B:W)-w/2-.03;if(fine){wheel(b,s*x,r,z,r,w,i?4:3);if(i)b.add(new T.CylinderGeometry(r,r,w,18),0x17171a,{r:.93,wheel:[r,z]},new T.Matrix4().makeTranslation(s*(x-w-.03),r,z).multiply(new T.Matrix4().makeRotationZ(Math.PI/2)));
        if(!i||i===f.ax.length-1){const q=z+r+(i?.16:.13);b.box(w*(i?1.9:1.1),r*1.05,.012,s*(x-(i?w*.5:0)),r*.98+.02,q,0x111214,{r:.9})}if(i)b.add(new T.CylinderGeometry(r+.07,r+.07,w*2,12,1,true,-Math.PI*.38,Math.PI*.76),0x15171a,{r:.85},new T.Matrix4().makeTranslation(s*(x-w*.5),r,z).multiply(new T.Matrix4().makeRotationZ(Math.PI/2)).multiply(new T.Matrix4().makeRotationY(-Math.PI/2)));if(!i){b.add(new T.CylinderGeometry(A.r,A.r,.3,14,1,true,-Math.PI*.42,Math.PI*.84),0x0b0c0d,{r:.95},new T.Matrix4().makeTranslation(s*(W-.17),r,z).multiply(new T.Matrix4().makeRotationZ(Math.PI/2)).multiply(new T.Matrix4().makeRotationY(-Math.PI/2)));b.box(.02,.7,A.r*2,s*(W-.33),r+.3,z,0x0b0c0d,{r:.95})}}
      else{b.add(new T.CylinderGeometry(r,r,i?w*2:w,10),0x18181a,{r:.92,wheel:[r,z]},new T.Matrix4().makeTranslation(s*(x-(i?w/2:0)),r,z).multiply(new T.Matrix4().makeRotationZ(Math.PI/2)));b.add(new T.CircleGeometry(r*.6,8).rotateX(-Math.PI/2),0x9b9fa1,{r:.4,m:.5,wheel:[r,z]},new T.Matrix4().makeTranslation(s*(x+w/2+.01),r,z).multiply(new T.Matrix4().makeRotationZ(-s*Math.PI/2)))}}
    b.bar([-W+.2,r,z],[W-.2,r,z],.06,0x1c1e20,BLACK,6)});void back;
  // ---- body ----
  const b0=cb+(flat?.1:.14),b1=E-.03,bl=b1-b0,bm=(b0+b1)/2;
  if(kind==='box'||kind==='light'){const y0=dk,y1=flat?2.5:3.08,R=(y:number,i=0):Row=>[y,B-i,b0+i,b1-i],bh=[R(y0),R(y0+.12),R(y1-.1),R(y1-.02,.01),R(y1,.04)],q=hull(bh,.03,.03,0);skin(b,q,bh,fine?[0,.99,1.5,2,2.25,2.5,2.75,3,3.5,4,5]:[0,1,2,3,4,5],()=>'paint',{paint:[0xffffff,{r:.5,m:.08,paint:.9}],roof:[0xc4c7c8,{r:.5,m:.2}]});
    // Rails and corner posts of bare aluminium round the panels.
    b.box(B*2+.025,.12,bl+.025,0,y0+.03,bm,0xa9adaf,ALU);b.box(B*2+.02,.075,bl+.02,0,y1-.06,bm,0xa9adaf,ALU);for(const s of[-1,1]){b.box(.075,y1-y0-.05,.075,s*(B-.03),(y0+y1)/2,b1-.03,0xa9adaf,ALU);b.box(.07,y1-y0-.05,.07,s*(B-.03),(y0+y1)/2,b0+.03,0xa9adaf,ALU);if(fine){const n=8;for(let i=1;i<n;i++)b.box(.008,y1-y0-.22,.028,s*(B+.004),(y0+y1)/2,b0+bl*i/n,0xffffff,{r:.45,m:.1,paint:1});b.box(.012,.035,.09,s*(B+.013),y0+.03,b0+.3,0xc2701c,{r:.2});b.box(.012,.035,.09,s*(B+.013),y0+.03,bm,0xc2701c,{r:.2});b.box(.012,.035,.09,s*(B+.013),y0+.03,b1-.35,0x9d1a1c,{r:.2})}}
    if(fine){const z=b1+.012;b.box(.014,y1-y0-.2,.012,0,(y0+y1)/2,z-.002,0x1a1c1e,BLACK);for(const s of[-1,1]){for(const x of[.14,.72]){b.bar([s*x,y0+.02,z+.03],[s*x,y1-.08,z+.03],.014,0xc4c8ca,{r:.3,m:.8},6);for(const y of[y0+.2,y0+1.0,y1-.2])b.box(.07,.05,.045,s*x,y,z+.012,0x8d9294,ALU);b.box(.16,.035,.02,s*(x-.06),y0+.56,z+.05,0xc4c8ca,{r:.3,m:.8})}for(let k=0;k<4;k++)b.box(.12,.05,.02,s*(B-.1),y0+.3+k*(y1-y0-.6)/3,z+.004,0x8d9294,ALU);b.box(.05,.07,.03,s*(B-.1),y1-.13,z,0x8c1016,{r:.25,g:2})}}}
  else if(tip){// Steel tub with ribs, sides leaning out a little, a hinged tailgate and earth in it.
    const y0=dk+.02,y1=dk+1.22,c=0xffffff,P:Sf={r:.55,m:.1,paint:.9};for(const s of[-1,1]){b.box(.07,y1-y0,bl,s*(B-.05),(y0+y1)/2,bm,c,P,0,0,-s*.02);b.round(.12,.12,bl+.04,.03,s*(B-.035),y1,bm,c,P,1);if(fine)for(let i=0;i<=6;i++)b.round(.085,y1-y0-.02,.11,.02,s*(B-.005),(y0+y1)/2,b0+.1+(bl-.2)*i/6,c,P,1);else for(let i=0;i<=4;i++)b.box(.07,y1-y0,.12,s*B,(y0+y1)/2,b0+.1+(bl-.2)*i/4,c,P)}
    b.box(B*2-.06,y1-y0+.12,.07,0,(y0+y1)/2+.06,b0+.03,c,P);b.box(B*1.7,.06,.75,0,y1+.1,b0-.28,c,P);b.box(B*2-.1,y1-y0-.08,.06,0,(y0+y1)/2,b1-.05,c,P,.05);b.box(B*2-.1,.1,bl,0,y0+.02,bm,0x33373a,BLACK);
    const n=10,g=new T.PlaneGeometry(B*2-.2,bl-.2,5,n).rotateX(-Math.PI/2),v=g.attributes.position;for(let i=0;i<v.count;i++){const x=v.getX(i)/B,z=v.getZ(i)/bl*2;v.setY(i,(1-x*x)*(1-z*z*.8)*.42+Math.sin(x*7+z*11)*.035)}g.computeVertexNormals();b.add(g,0x76583c,{r:.97},new T.Matrix4().makeTranslation(0,y1-.34,bm));
    if(fine){for(const s of[-1,0,1])b.box(.11,y1-y0-.1,.05,s*(B-.28),(y0+y1)/2,b1-.005,c,P,.05);for(const s of[-1,1]){b.box(.09,.16,.13,s*(B-.12),y1+.02,b1-.02,0x55595b,STEEL);b.box(.08,.12,.1,s*(B-.14),y0,b1-.0,0x55595b,STEEL)}b.bar([0,dk-.2,cb+.35],[0,dk+.05,cb+.5],.09,0x9da1a3,STEEL,10)}}
  else{// Open deck: boards that fold down, posts and a rack behind the cab.
    const y0=dk,y1=dk+.4;b.box(B*2,.09,bl,0,y0-.02,bm,0x3a3d3f,{r:.7});b.box(B*2-.1,.02,bl-.08,0,y0+.035,bm,0x6f6a60,{r:.85});for(const s of[-1,1]){b.box(.04,y1-y0,bl-.02,s*(B-.02),(y0+y1)/2+.03,bm,0xffffff,{r:.4,m:.2,paint:1});if(fine){for(const o of[-.11,.02,.14])b.box(.012,.02,bl-.1,s*(B+.004),(y0+y1)/2+.03+o,bm,0xffffff,{r:.45,m:.2,paint:1});for(const z of[b0+.04,bm,b1-.04]){b.box(.05,y1-y0+.04,.06,s*(B-.01),(y0+y1)/2+.03,z,0x77797a,STEEL);b.box(.03,.1,.05,s*(B+.02),y1-.05,z+.07,0x9b9fa1,ALU)}}}
    b.box(B*2-.05,y1-y0,.04,0,(y0+y1)/2+.03,b1-.02,0xffffff,{r:.4,m:.2,paint:1});b.box(B*2-.05,y1-y0,.04,0,(y0+y1)/2+.03,b0+.02,0xffffff,{r:.4,m:.2,paint:1});for(const y of[y0+.72,y0+1.05,f.roof+.06])b.bar([-B+.06,y,b0+.03],[B-.06,y,b0+.03],.022,0x3c4042,STEEL,5);for(const x of[-B+.06,-B*.33,B*.33,B-.06])b.bar([x,y0,b0+.03],[x,f.roof+.06,b0+.03],.022,0x3c4042,STEEL,5);
    // The frame men ride under: posts and hoops along the deck, rails at the back they lean on, and a sheet over it, sagging a little between the hoops.
    if(kind==='canopy'){const X=B-.06,ye=dk+1.42,yt=dk+1.62,n=4,at=(i:number)=>b0+.05+(bl-.1)*i/n,c=0x5a6063;for(let i=0;i<=n;i++){const z=at(i);for(const s of[-1,1]){b.bar([s*X,y0,z],[s*X,ye,z],.019,c,STEEL,fine?6:4);b.bar([s*X,ye,z],[s*X*.62,yt,z],.017,c,STEEL,fine?6:4)}b.bar([-X*.62,yt,z],[X*.62,yt,z],.017,c,STEEL,fine?6:4)}
      for(const s of[-1,1])for(const y of fine?[y1+.26,y1+.52,ye]:[y1+.4,ye])b.bar([s*X,y,at(0)],[s*X,y,at(n)],.016,c,STEEL,fine?6:4);
      const k=fine?16:n,q:number[]=[],O=[[-X-.05,ye-.09],[-X-.03,ye+.02],[-X*.6,yt+.025],[0,yt+.045],[X*.6,yt+.025],[X+.03,ye+.02],[X+.05,ye-.09]],P=(i:number,j:number):number[]=>{const t=i/k*n,sag=Math.sin((t%1)*Math.PI)*.028;return[O[j][0],O[j][1]-sag*(j>1&&j<5?1:.4),at(0)-.06+(at(n)-at(0)+.12)*i/k]};
      for(let i=0;i<k;i++)for(let j=0;j<6;j++){const[a,d,e,g]=[P(i,j),P(i,j+1),P(i+1,j+1),P(i+1,j)];q.push(...a,...e,...d,...a,...g,...e);q.push(...a,...d,...e,...a,...e,...g)}
      const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(q,3));g.computeVertexNormals();b.add(g,0x4a5a5c,{r:.8})}}
  // ---- tail: bar, lamps, plate, the round speed label ----
  const ty=dk-.3,z=E-.02;b.box(B*2-.12,.12,.06,0,ty-.14,z-.06,0xb9bcbd,ALU);for(const s of[-1,1]){const x=s*(B-.3);if(fine){b.round(.46,.17,.07,.02,x,ty+.02,z-.04,0x111315,BLACK,1);patch(b,(q,t)=>[x+s*q*.21,ty+.02+t*.07,z-.004],10,4,.012,0xffffff,{r:.08,g:TAIL},8,3)}else b.box(.42,.14,.05,x,ty+.02,z-.02,0xa31218,{r:.25,g:2});b.box(.05,.3,.05,x,ty+.0,z-.1,0x1c1e20,BLACK);if(fine&&!flat)for(let k=0;k<4;k++)b.box(.12,.1,.006,s*(B-.16-k*.12),ty-.14,z-.027,k%2?0xe8e8e4:0xb3161b,{r:.35})}
  if(fine){b.round(.62,.16,.03,.01,0,ty+.02,z-.03,0x111315,BLACK,1);plate(b,ty+.02,z-.006,1,.2);const fy=f.y+.215;plate(b,fy,h.at(0,fy)[2]-.026,-1,.2);
    const sy=dk+(flat?.24:.4),q=new T.Matrix4().makeTranslation((flat?B-.3:tip?B-.42:.43),sy,E+(flat?-.025:tip?.0:.004)).multiply(new T.Matrix4().makeRotationX(Math.PI/2)),d=(R:number,o:number,c:number)=>b.add(new T.CylinderGeometry(R,R,.006,18),c,{r:.5},new T.Matrix4().makeTranslation(0,0,o).multiply(q));d(.11,.004,0x111111);d(.1,.009,0xf0f0ec);letters(b,'60',.09,(flat?B-.3:tip?B-.42:.43),sy,E+(flat?-.025:tip?0:.004)+.0145,1,0x111111,{r:.6})}
  return cabin(b.done(),f.belt-.02,Z(tip?1.25:flat?.98:1.1))}
