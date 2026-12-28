import * as T from 'three';
import {Build} from './vehicles';import {GRILLE,HEAD,PLATE,RIM,SUNROOF,TAIL,patch,wheel,type P3,type Sf} from './panels';import {INK} from './strokes';
import {PAINT,flat,quad,shell,trace,type Form,type Level,type Skin} from './carbody';
/* Everyday cars seen on Singapore roads, without any maker's features. The shell comes from carbody.ts; everything on it (glass, lamps, shut
   lines, grille) is laid on the same curves, so it follows them. All lengths are metres from the nose, as measured on common cars. */
export type CarKind='sedan'|'saloon'|'limo'|'hatch'|'tall'|'suv'|'wagon'|'mpv'|'compact'|'grand'|'taxi'|'taximpv'|'van'|'vanlet'|'minibus';
export const KINDS:CarKind[]=['sedan','saloon','limo','hatch','tall','suv','wagon','mpv','compact','grand','taxi','taximpv','van','vanlet','minibus'];
/** A pane of side glass: foot front and back, head back and front, then foot and head as shares of the cabin's height. */
type Pane=[f0:number,f1:number,h1:number,h0:number,t0?:number,t1?:number];
interface Look extends Form{panes:Pane[];/** Shut lines: front of the front door, between the doors, back of the back door at the belt and lower down. */ doors:[number,number,number,number];
  /** Headlamp in height at its inner and outer end; tail lamp the same, then how far in it starts. */ head:[number,number,number,number];rear:[number,number,number,number,number];grille:[y0:number,y1:number,x:number];/** One deep grille that holds the plate, instead of a slim one over a wide intake. */ deep?:boolean;seat:number;clad:number;wheel:number;rack?:boolean;/** Black lips over the wheels. */ lips?:boolean;/** Height of the rear plate, when it is not between the lamps. */ tag?:number;/** How far the tail lamps run round the corner, as a share of it. */ wrap?:number}
// Shoulder crease at .76, a waist under it, and a rocker that catches light again.
const FLANK=[[0,.1],[.05,.05],[.12,.018],[.17,.014],[.21,.03],[.34,.022],[.5,.01],[.62,.006],[.71,0],[.755,.002],[.775,.018],[.88,.03],[.955,.046],[1,.085]],level=(nose:number[],tail:number[]):Level[]=>FLANK.map(([v,s],i)=>[v,s,nose[i],tail[i]]);
const SOFT=level([.1,.045,.018,.008,.004,0,.004,.018,.042,.06,.072,.115,.15,.19],[.1,.05,.022,.01,.004,0,0,.01,.034,.04,.046,.05,.056,.085]),TALL=level([.1,.045,.018,.008,.004,0,.004,.014,.03,.044,.054,.085,.12,.17],[.11,.05,.015,.005,0,0,.012,.03,.045,.05,.052,.058,.07,.1]);
/** A van's side runs on into its body almost without a step. */
const BOX=TALL.map(([v,s,n,t]):Level=>[v,v>.77?s*.33:s,n,t]);
const FORM={
  sedan:{L:4.63,W:.89,r:.325,ax:[.93,3.63],low:[[0,.2],[.55,.17],[1.4,.19],[3.1,.195],[4.2,.24],[4.63,.3]],belt:[[0,.74],[.35,.8],[.9,.88],[1.45,.925],[2.6,.955],[3.6,.99],[4.2,1.01],[4.63,1]],mid:[[.2,.775],[.4,.85],[.7,.91],[1.1,.965],[1.4,.98],[3.8,1.06],[4.1,1.07],[4.4,1.065],[4.52,1.03]],levels:SOFT,nose:[.66,3],tail:[.56,3.3],
    cab:{f:[1.1,1.99],r:[4.08,3.26],w:[.8,.59],rail:[[1.85,1.335],[2.4,1.375],[2.9,1.37],[3.3,1.335]],roof:[[1.99,1.345],[2.2,1.405],[2.5,1.44],[2.95,1.43],[3.26,1.365]],nose:[.3,3.2],tail:[.2,4]},
    panes:[[1.62,2.4,2.4,2.1],[2.49,3.27,3.11,2.49],[3.32,3.56,3.21,3.16]],doors:[1.33,2.44,3.42,3.14],head:[.615,.695,.685,.795],rear:[.755,.93,.79,.93,.40],grille:[.35,.675,.54],deep:true,seat:2.42,clad:0,wheel:1},
  taxi:{L:4.6,W:.89,r:.325,ax:[.92,3.6],low:[[0,.2],[.55,.17],[1.4,.19],[3.1,.195],[4.2,.24],[4.6,.3]],belt:[[0,.77],[.35,.83],[.9,.905],[1.45,.945],[2.6,.97],[3.6,1],[4.2,1.03],[4.6,1.03]],mid:[[.2,.8],[.4,.875],[.7,.935],[1.1,.985],[1.4,1],[3.9,1.08],[4.2,1.1],[4.4,1.1],[4.5,1.06]],levels:SOFT,nose:[.62,3.1],tail:[.5,3.4],
    cab:{f:[1.06,1.93],r:[4.24,3.32],w:[.8,.605],rail:[[1.8,1.37],[2.4,1.42],[2.95,1.415],[3.4,1.37]],roof:[[1.93,1.385],[2.15,1.45],[2.5,1.49],[2.95,1.475],[3.32,1.405]],nose:[.28,3.2],tail:[.2,4]},
    panes:[[1.6,2.38,2.38,2.04],[2.47,3.26,3.14,2.47],[3.31,3.64,3.27,3.19]],doors:[1.31,2.42,3.42,3.12],head:[.635,.73,.70,.83],rear:[.775,.955,.81,.96,.42],grille:[.36,.70,.55],deep:true,seat:2.4,clad:0,wheel:2},
  hatch:{L:4.05,W:.87,r:.31,ax:[.82,3.37],low:[[0,.2],[.5,.17],[1.3,.19],[2.9,.195],[3.7,.24],[4.05,.29]],belt:[[0,.79],[.35,.86],[.85,.93],[1.35,.96],[2.4,.985],[3.3,1.02],[4.05,1.04]],mid:[[.18,.82],[.36,.895],[.65,.96],[1,1.005],[1.3,1.02],[3.7,1.07],[4.05,1.06]],levels:TALL,nose:[.62,2.8],tail:[.42,3.6],
    cab:{f:[.96,1.8],r:[3.99,3.74],w:[.785,.61],rail:[[1.7,1.4],[2.2,1.445],[2.9,1.44],[3.74,1.4]],roof:[[1.8,1.41],[2.05,1.47],[2.4,1.505],[2.95,1.5],[3.74,1.44]],nose:[.27,3.2],tail:[.18,4.2]},
    panes:[[1.47,2.2,2.2,1.88],[2.29,3.06,3.0,2.29],[3.11,3.52,3.36,3.05]],doors:[1.22,2.24,3.2,2.9],head:[.665,.765,.72,.865],rear:[.8,1.0,.79,1.02,.5],grille:[.665,.735,.44],seat:2.2,clad:0,wheel:2},
  suv:{L:4.33,W:.9,r:.338,ax:[.85,3.46],low:[[0,.24],[.5,.21],[1.4,.22],[3,.225],[3.9,.27],[4.33,.33]],belt:[[0,.86],[.35,.92],[.9,.985],[1.4,1.015],[2.6,1.045],[3.6,1.09],[4.33,1.11]],mid:[[.17,.89],[.35,.965],[.65,1.02],[1,1.055],[1.3,1.07],[3.95,1.15],[4.33,1.13]],levels:TALL,nose:[.6,3.1],tail:[.46,3.5],
    cab:{f:[1,1.76],r:[4.25,3.96],w:[.815,.645],rail:[[1.65,1.47],[2.1,1.525],[3,1.525],[3.96,1.475]],roof:[[1.76,1.48],[2,1.545],[2.45,1.59],[3.15,1.585],[3.96,1.515]],nose:[.27,3.3],tail:[.18,4.2]},
    panes:[[1.48,2.26,2.26,1.86],[2.35,3.16,3.1,2.35],[3.21,3.74,3.56,3.15]],doors:[1.25,2.3,3.3,3.0],head:[.75,.835,.79,.91],rear:[.88,1.05,.9,1.06,.42],grille:[.60,.80,.56],seat:2.26,clad:.2,wheel:0,rack:true,lips:true},
  mpv:{L:4.69,W:.9,r:.325,ax:[.9,3.73],low:[[0,.21],[.5,.18],[1.4,.195],[3.2,.2],[4.3,.25],[4.69,.3]],belt:[[0,.84],[.35,.91],[.85,.98],[1.3,1.005],[2.6,1.02],[3.8,1.05],[4.69,1.07]],mid:[[.18,.87],[.35,.95],[.6,1.01],[.95,1.05],[1.2,1.06],[4.5,1.1],[4.69,1.09]],levels:TALL,nose:[.58,3],tail:[.34,4.2],
    cab:{f:[.82,1.72],r:[4.6,4.36],w:[.828,.69],rail:[[1.6,1.62],[2.1,1.69],[3.2,1.7],[4.35,1.65]],roof:[[1.72,1.635],[2,1.73],[2.5,1.79],[3.4,1.785],[4.36,1.69]],nose:[.27,3.3],tail:[.22,4.2]},
    panes:[[1.34,2.2,2.2,1.76],[2.29,3.22,3.2,2.29],[3.29,4.24,4.14,3.27]],doors:[1.18,2.245,3.25,3.2],head:[.72,.83,.77,.93],rear:[.8,1.04,.8,1.05,.6],grille:[.40,.80,.54],deep:true,seat:2.15,clad:0,wheel:1,wrap:.5},
  van:{L:4.84,W:.86,r:.325,ax:[.95,3.52],low:[[0,.24],[.5,.21],[1.4,.23],[3.2,.24],[4.3,.28],[4.84,.32]],belt:[[0,1],[.3,1.06],[.75,1.13],[1.2,1.15],[2.6,1.15],[4,1.15],[4.84,1.15]],mid:[[.12,1.03],[.3,1.1],[.5,1.15],[.8,1.18],[4.7,1.17],[4.84,1.16]],levels:BOX,nose:[.5,3.4],tail:[.2,5],
    cab:{f:[.42,1.24],r:[4.8,4.68],w:[.836,.735],rail:[[1.1,1.86],[1.6,1.94],[3.4,1.96],[4.7,1.93]],roof:[[1.24,1.875],[1.6,2],[2.2,2.07],[3.8,2.07],[4.68,1.98]],nose:[.27,3.6],tail:[.14,5]},
    panes:[[.98,1.9,1.9,1.42]],doors:[.86,1.95,3.0,2.95],head:[.78,.94,.83,1.06],rear:[.84,1.12,.84,1.12,.72],grille:[.74,.86,.5],seat:1.72,clad:.1,wheel:0,wrap:.5},
  // Small saloon with a short, high boot.
  saloon:{L:4.43,W:.865,r:.312,ax:[.86,3.42],low:[[0,.2],[.55,.17],[1.4,.19],[3,.195],[4.05,.25],[4.43,.31]],belt:[[0,.77],[.35,.84],[.85,.92],[1.35,.955],[2.5,.99],[3.4,1.035],[4,1.065],[4.43,1.055]],mid:[[.2,.80],[.4,.88],[.7,.95],[1.05,1.005],[1.3,1.02],[3.75,1.105],[4,1.12],[4.22,1.115],[4.34,1.075]],levels:SOFT,nose:[.6,3],tail:[.48,3.4],
    cab:{f:[1,1.86],r:[3.96,3.2],w:[.785,.59],rail:[[1.75,1.385],[2.3,1.43],[2.8,1.425],[3.2,1.385]],roof:[[1.86,1.40],[2.1,1.465],[2.4,1.495],[2.85,1.485],[3.2,1.415]],nose:[.29,3.2],tail:[.2,4]},
    panes:[[1.52,2.29,2.29,1.97],[2.38,3.15,3,2.38],[3.2,3.42,3.08,3.04]],doors:[1.25,2.33,3.3,3],head:[.655,.75,.74,.875],rear:[.83,.96,.86,1.055,.60],grille:[.62,.71,.46],seat:2.3,clad:0,wheel:0},
  // Long, low saloon, its tail lamps nearly meeting and the plate in the bumper.
  limo:{L:4.88,W:.915,r:.34,ax:[.92,3.78],low:[[0,.2],[.55,.16],[1.4,.18],[3.3,.185],[4.4,.24],[4.88,.3]],belt:[[0,.73],[.35,.79],[.95,.87],[1.55,.915],[2.8,.945],[3.9,.98],[4.5,.99],[4.88,.975]],mid:[[.2,.765],[.4,.835],[.75,.9],[1.2,.955],[1.55,.97],[4.1,1.045],[4.4,1.05],[4.68,1.04],[4.79,1]],levels:SOFT,nose:[.7,2.9],tail:[.6,3.2],
    cab:{f:[1.24,2.16],r:[4.42,3.42],w:[.82,.6],rail:[[2,1.32],[2.6,1.365],[3.1,1.355],[3.5,1.315]],roof:[[2.16,1.33],[2.4,1.4],[2.7,1.435],[3.1,1.425],[3.42,1.36]],nose:[.32,3.1],tail:[.22,3.8]},
    panes:[[1.78,2.58,2.58,2.28],[2.67,3.5,3.3,2.67],[3.55,3.84,3.42,3.35]],doors:[1.46,2.62,3.62,3.3],head:[.625,.69,.70,.785],rear:[.80,.87,.79,.91,.09],grille:[.34,.66,.44],deep:true,seat:2.58,clad:0,wheel:1,tag:.655},
  // Tall little hatchback with upright lamps at its corners.
  tall:{L:3.94,W:.85,r:.3,ax:[.76,3.27],low:[[0,.2],[.5,.17],[1.3,.19],[2.8,.195],[3.6,.24],[3.94,.29]],belt:[[0,.83],[.3,.9],[.75,.97],[1.2,1],[2.3,1.02],[3.2,1.05],[3.94,1.07]],mid:[[.17,.86],[.34,.935],[.6,1],[.9,1.045],[1.15,1.06],[3.6,1.1],[3.94,1.09]],levels:TALL,nose:[.58,2.8],tail:[.38,3.8],
    cab:{f:[.8,1.68],r:[3.9,3.72],w:[.775,.63],rail:[[1.55,1.465],[2.05,1.515],[2.8,1.51],[3.72,1.465]],roof:[[1.68,1.475],[1.95,1.54],[2.35,1.575],[2.9,1.57],[3.72,1.505]],nose:[.26,3.2],tail:[.17,4.4]},
    panes:[[1.3,2.07,2.07,1.72],[2.16,2.95,2.92,2.16],[3,3.46,3.36,2.96]],doors:[1.1,2.11,3.06,2.82],head:[.70,.80,.78,.96],rear:[.74,1.03,.74,1.04,.76],grille:[.70,.76,.42],seat:2.05,clad:0,wheel:0,wrap:.5},
  // Square-shouldered SUV.
  wagon:{L:4.6,W:.925,r:.355,ax:[.9,3.58],low:[[0,.27],[.5,.23],[1.4,.24],[3.1,.245],[4.1,.29],[4.6,.35]],belt:[[0,.95],[.35,1],[.9,1.05],[1.4,1.075],[2.7,1.095],[3.8,1.12],[4.6,1.13]],mid:[[.15,.98],[.32,1.04],[.65,1.085],[1.05,1.115],[1.4,1.125],[4.2,1.18],[4.6,1.16]],levels:TALL,nose:[.5,3.6],tail:[.38,4],
    cab:{f:[1.12,1.86],r:[4.54,4.3],w:[.84,.695],rail:[[1.75,1.555],[2.25,1.605],[3.3,1.61],[4.3,1.575]],roof:[[1.86,1.565],[2.15,1.635],[2.65,1.685],[3.5,1.685],[4.3,1.615]],nose:[.26,3.5],tail:[.17,4.6]},
    panes:[[1.6,2.4,2.4,1.98],[2.49,3.34,3.32,2.49],[3.41,4.12,4.02,3.38]],doors:[1.38,2.445,3.5,3.2],head:[.83,.92,.84,.95],rear:[.86,1.10,.86,1.10,.78],grille:[.70,.93,.50],seat:2.4,clad:.12,wheel:1,rack:true,lips:true,wrap:.5},
  // Small people carrier with a short nose.
  compact:{L:4.26,W:.85,r:.305,ax:[.78,3.5],low:[[0,.2],[.5,.17],[1.3,.18],[3,.185],[3.9,.24],[4.26,.29]],belt:[[0,.86],[.3,.93],[.75,1],[1.15,1.02],[2.4,1.03],[3.5,1.05],[4.26,1.07]],mid:[[.16,.89],[.32,.97],[.55,1.03],[.85,1.07],[1.05,1.08],[4.1,1.1],[4.26,1.09]],levels:TALL,nose:[.55,2.9],tail:[.32,4.2],
    cab:{f:[.7,1.55],r:[4.2,4.02],w:[.785,.665],rail:[[1.45,1.575],[1.95,1.64],[3,1.645],[4.02,1.605]],roof:[[1.55,1.59],[1.85,1.675],[2.3,1.72],[3.2,1.715],[4.02,1.645]],nose:[.26,3.2],tail:[.2,4.3]},
    panes:[[1.2,2,2,1.6],[2.09,3,2.98,2.09],[3.07,3.86,3.8,3.05]],doors:[1.04,2.045,3.04,3],head:[.74,.84,.80,.97],rear:[.76,1.05,.76,1.06,.78],grille:[.70,.77,.42],seat:1.98,clad:0,wheel:2,wrap:.5},
  // Large upright people carrier: a deep grille, sliding doors, a nearly flat side.
  grand:{L:4.86,W:.92,r:.34,ax:[.95,3.92],low:[[0,.2],[.5,.17],[1.4,.18],[3.4,.185],[4.4,.24],[4.86,.3]],belt:[[0,.97],[.3,1.03],[.8,1.08],[1.25,1.1],[2.7,1.11],[4,1.12],[4.86,1.13]],mid:[[.12,1],[.28,1.07],[.55,1.12],[.9,1.15],[1.15,1.16],[4.7,1.15],[4.86,1.14]],levels:TALL,nose:[.46,3.8],tail:[.28,4.6],
    cab:{f:[.72,1.5],r:[4.8,4.62],w:[.86,.74],rail:[[1.4,1.745],[1.9,1.805],[3.3,1.815],[4.62,1.775]],roof:[[1.5,1.76],[1.85,1.855],[2.4,1.905],[3.6,1.905],[4.62,1.805]],nose:[.26,3.6],tail:[.18,4.8]},
    panes:[[1.28,2.2,2.2,1.6],[2.3,3.35,3.33,2.3],[3.43,4.45,4.38,3.42]],doors:[1.1,2.25,3.4,3.35],head:[.82,.93,.82,.95],rear:[.90,1.10,.90,1.10,.42],grille:[.42,.90,.58],deep:true,seat:2.15,clad:0,wheel:0,wrap:.5,tag:.74},
  // Small panel van with a short bonnet.
  vanlet:{L:4.42,W:.85,r:.31,ax:[.83,3.56],low:[[0,.23],[.5,.2],[1.4,.21],[3.1,.22],[4,.27],[4.42,.31]],belt:[[0,.92],[.3,.99],[.75,1.07],[1.2,1.1],[2.4,1.11],[3.6,1.12],[4.42,1.12]],mid:[[.14,.95],[.32,1.03],[.6,1.1],[.9,1.13],[4.3,1.14],[4.42,1.13]],levels:BOX,nose:[.5,3],tail:[.2,5],
    cab:{f:[.66,1.5],r:[4.38,4.28],w:[.826,.725],rail:[[1.4,1.715],[1.85,1.785],[3.1,1.805],[4.28,1.775]],roof:[[1.5,1.73],[1.85,1.835],[2.4,1.885],[3.4,1.885],[4.28,1.815]],nose:[.26,3.4],tail:[.14,5]},
    panes:[[1.2,2.04,2.04,1.62]],doors:[1,2.1,3.05,3],head:[.74,.87,.80,1],rear:[.78,1.08,.78,1.08,.80],grille:[.70,.79,.45],seat:1.9,clad:.1,wheel:0,wrap:.5}} satisfies Record<string,Look>;
/** The taxi firms' people carrier, and the big van with windows and seats all the way back. */
const LOOKS:Record<CarKind,Look>={...FORM,taximpv:{...FORM.mpv,wheel:2,head:[.73,.83,.78,.94]},minibus:{...FORM.van,panes:[[.98,1.9,1.9,1.42],[2.02,3.18,3.18,2.02],[3.28,4.5,4.47,3.28]],clad:0}};
/** Where a body's lamps are: half its length, height and half spacing of the head lamps, then of the tail lamps. */
export const lampsOf=(k:CarKind):Lamps=>{const f=LOOKS[k],a=(q:number[])=>(q[0]+q[1]+q[2]+q[3])/4;return[f.L/2,a(f.head),f.W*(f.grille[2]+1)/2,a(f.rear),f.W*(f.rear[4]+1)/2]};
export type Lamps=[number,number,number,number,number];
const BLACK:Sf={r:.75},GLASS:Sf={r:.05,m:0,g:5},SEALED:Sf={r:.3},SEAL=0x0b0c0d,GAP=0x08090a,CHROME:Sf={r:.18,m:.9};
const mix=(a:number,b:number,t:number)=>a+(b-a)*t,steps=(n:number,f:(t:number)=>[number,number]):[number,number][]=>Array.from({length:n+1},(_,i)=>f(i/n));
export function car(kind:CarKind,fine:boolean){const f=LOOKS[kind],b=new Build(),S=shell(f),{L,W,r}=f,Z=(d:number)=>d-L/2,van=f.levels===BOX,cab=kind==='taxi'||kind==='taximpv';S.draw(b,fine,f.clad);
  const lay=(F:Skin,q:[number,number][],ns:number,nt:number,out:number,c:number,sf:Sf,round=10,asp=2)=>fine?patch(b,quad(F,q),ns,nt,out,c,sf,round,asp,sf===SEALED||sf.g===5||sf.g===SUNROOF?out-.002:.001):flat(b,quad(F,q),ns>12?4:ns>10?2:1,out+.028,c,sf,(sf.g??0)>6?Math.min(4.9,asp)*.1:undefined),wide=(x0:number,x1:number,y0:number,y1:number,tail=false):[number,number][]=>{const a=S.at(x0,tail),c=S.at(x1,tail),A=tail&&a<0?a+6:a;return[[A,y0],[c,y0],[c,y1],[A,y1]]};
  const C=f.cab,grow=(q:[number,number][],a:number,t:number):[number,number][]=>[[q[0][0]-a,q[0][1]-t],[q[1][0]+a,q[1][1]-t],[q[2][0]+a,q[2][1]+t],[q[3][0]-a,q[3][1]+t]];
  // Screens: a black printed edge, and the glass a finger's breadth inside it.
  const screen=(c0:number,c1:number,t0:number,t1:number,top0:number,top1:number)=>{const q:[number,number][]=[[c0,t0],[c1,t0],[top1,t1],[top0,t1]];if(fine)lay(S.cab,q,16,6,.008,SEAL,SEALED,26);lay(S.cab,fine?grow(q,-.035,-.045):q,16,6,fine?.012:.009,0x11161b,{...GLASS,paint:c0<0?1:.5},26)};
  screen(-.93,.93,.02,.93,-.93,.93);const rw=L-C.r[1]>.8?.72:.84;screen(3-rw,3+rw,.12,.92,3-rw,3+rw);
  for(const s of[-1,1]){const F=S.pane(s),B=S.side(s);
    for(const p of f.panes){const t0=p[4]??.14,t1=p[5]??.87,q:[number,number][]=[[p[0],t0],[p[1],t0],[p[2],t1],[p[3],t1]];if(fine)lay(F,grow(q,.022,.045),8,4,.006,SEAL,SEALED,16);lay(F,q,8,fine?4:6,.009,0x11161b,GLASS,16)}
    // Pillar between the doors in black, and a bright strip along the foot of the glass.
    if(fine&&f.panes.length>1){const a=f.panes[0],c=f.panes[1];lay(F,[[a[1]-.01,.12],[c[0]+.01,.12],[c[3]+.01,.9],[a[2]-.01,.9]],4,4,.0085,0x0c0d0f,SEALED,40);const z=f.panes[2]??c;trace(b,F,steps(12,t=>[mix(a[0]-.1,z[1]+.03,t),.085]),.014,0xb4b8bb,CHROME,.011)}
    // Lamps.
    const h=f.head,w0=f.grille[2]*W+.012,c0=S.at(w0),c1=S.way(f.nose[0]*(van?.7:.86));lay((c,y)=>S.body(s*c,y),[[c0,h[0]],[c1,h[2]],[c1,h[3]],[c0,h[1]]],16,6,.012,0xffffff,{r:.06,g:HEAD},9,.62/(h[3]-h[2]+h[1]-h[0])*2);
    const t=f.rear,e0=S.at(t[4]*W,true),e1=S.way(L-f.tail[0]*(f.wrap??.62));lay((c,y)=>S.body(s*c,y),[[e0,t[0]],[e1,t[2]],[e1,t[3]],[e0,t[1]]],14,6,.012,0xffffff,{r:.06,g:TAIL},9,Math.min(4,.62/(t[1]-t[0])));
    for(const a of f.ax)if(fine)wheel(b,s*(W-.1),r,Z(a),r,.215,f.wheel);else{const M=new T.Matrix4().makeRotationZ(-s*Math.PI/2);b.add(new T.CylinderGeometry(r,r,.2,11),0x2a2a29,{r:.92,m:r,g:12,wheel:[r,Z(a)]},new T.Matrix4().makeTranslation(s*(W-.11),r,Z(a)).multiply(M));b.add(new T.CircleGeometry(r*.70,12).rotateX(-Math.PI/2),0x8a8e92,{r:.35,m:r*.70,g:RIM,wheel:[r,Z(a)]},new T.Matrix4().makeTranslation(s*(W-.008),r,Z(a)).multiply(M))}
    if(!fine)continue;
    if(f.lips)for(const a of f.ax)trace(b,B,steps(18,t=>{const h=mix(-.12,Math.PI+.12,t),R=r+.078;return[a-Math.cos(h)*R,r+Math.sin(h)*R]}),.062,0x191b1d,{r:.75},.008);
    // Shut lines of the doors: down from the belt, round the wheel, and along the sill.
    const[d0,d1,d2,d3]=f.doors,foot=(d:number)=>mix(f.low[2][1],S.belt(d),.13),V=(a:number,c:number)=>[.985,.955,.88,.79,.775,.755,.71,.62,.5,.34,.21,.13].map((v,i)=>[mix(a,c,(i/11)**1.5),mix(f.low[2][1],S.belt(a),v)] as [number,number]);
    for(const[a,c]of[[d0,d0+.03],[d1,d1],[d2,d3]])trace(b,B,V(a,c),.010,GAP,{r:.9},.007);trace(b,B,steps(12,t=>{const d=mix(d0+.03,d3,t);return[d,foot(d)]}),.007,GAP,{r:.9});
    for(const d of van?[d1-.13]:[d1-.16,d2-.17]){const y=S.belt(d)-.105;lay(B,[[d-.1,y-.03],[d+.1,y-.03],[d+.1,y+.026],[d-.1,y+.026]],8,2,.002,0x0c0d0e,{r:.6},3);const p=B(d,y);b.round(.022,.026,.2,.011,p[0]+s*.022,y+.004,p[2],0xffffff,PAINT,2)}
    // Mirror on a short arm, its glass towards the driver.
    const m=f.panes[0][0]+.05,y=S.belt(m)+.062,x=W+.055;b.round(.205,.125,.1,.045,s*x,y+.008,Z(m)-.004,0xffffff,PAINT,3);b.round(.18,.05,.08,.02,s*x,y-.042,Z(m)+.004,0x101113,BLACK,1);b.round(.155,.088,.01,.004,s*x,y+.002,Z(m)+.041,0x9aa4ac,{r:.03,m:.95},1);b.box(.14,.03,.05,s*(W-.04),y-.05,Z(m)+.005,0x0f1012,BLACK);b.box(.085,.008,.01,s*(x+.03),y-.012,Z(m)-.041,0xa8743a,{r:.2})}
  b.box(W*1.15,.12,L*.8,0,f.low[2][1]+.09,0,0x0e0f10,BLACK);
  // Nose: grille between the lamps, the wide intake below it, plate, then the same for the tail.
  const by=van?.68:.58,g=f.grille,gw=2*g[2]*W,y0=f.low[0][1],hole=(m:number):Sf=>({r:.4,m,g:GRILLE});const low=y0+(f.deep?.045:.215),top=wide(-g[2]*W,g[2]*W,g[0],g[1]);if(f.deep){top[0][0]*=.82;top[1][0]*=.82}lay(S.body,top,14,fine?6:3,.006,0x08090a,hole(f.lips?.5:0),9,gw/(g[1]-g[0]));lay(S.body,wide(-W*(f.deep?.7:.66),W*(f.deep?.7:.66),low-(f.deep?.03:.14),low),14,3,.006,0x08090a,hole(1),7,W*1.3/(f.deep?.045:.14));const lo=(f.low[5]??f.low[4])[1];lay(S.body,wide(-W*.66,W*.66,lo+.035,lo+.13,true),12,3,.006,0x121416,BLACK,6);
  if(fine){
    // Shut lines of bonnet and boot.
    for(const s of[-1,1])trace(b,(k,d)=>S.lid(k,d),steps(12,t=>[s*mix(.86,.955,Math.sqrt(t)),mix(.215,C.f[0]+.3,t)]),.005,GAP,{r:.9});
    trace(b,S.body,steps(20,t=>[mix(2.02,3.98,t),by]),.007,GAP,{r:.9})}
  // The rail a van's side door slides on.
  if(van&&fine)for(const s of[-1,1])trace(b,S.side(s),steps(8,t=>[mix(2.1,4.45,t),f.belt[3][1]-.06]),.022,0x1a1c1e,{r:.7});
  if(fine)for(const c of[.02,.62])trace(b,S.cab,steps(5,t=>[c-.58*t,.045+.07*t]),.016,0x0a0b0c,BLACK,.022);
  if(fine){// Pockets at the ends of the bumper, reflectors at the back, the boot's edge, high brake lamp and aerial.
    const T1=S.at(W*.80,true);for(const s of[-1,1]){const Q=(c:number,y:number)=>S.body(s*c,y);lay(Q,[[S.at(W*.70),y0+.13],[S.at(W*.93),y0+.13],[S.at(W*.95),y0+.27],[S.at(W*.78),y0+.23]],6,3,.006,0x08090a,hole(1),5,1.3);lay(Q,[[S.at(W*.8,true),lo+.17],[S.at(W*.62,true),lo+.17],[S.at(W*.62,true),lo+.205],[S.at(W*.8,true),lo+.205]],6,2,.006,0x6a0c10,{r:.15},8);
      trace(b,Q,steps(8,t=>[T1,mix(by,f.rear[0]-.005,t)]),.010,GAP,{r:.9});trace(b,Q,steps(6,t=>[T1,mix(f.rear[1]+.005,S.belt(L-.05),t)]),.006,GAP,{r:.9})}
    lay(S.cab,[[2.84,.935],[3.16,.935],[3.16,.965],[2.84,.965]],8,2,.013,0x5c0a0e,{r:.2,g:2},10);const fin=C.r[1]-.2,fy=S.top(fin);b.box(.022,.05,.11,0,fy+.012,Z(fin),0xffffff,PAINT,.38);
    if(!van&&!cab&&kind!=='saloon'&&kind!=='tall'&&kind!=='compact'){const a=C.f[1]+.42;lay((k,d)=>S.roof(k,d),[[-.62,a],[.62,a],[.62,a+.95],[-.62,a+.95]],8,4,.013,0xffffff,{...PAINT,g:SUNROOF},14)}
    if(f.rack)for(const s of[-1,1]){const k=(d:number)=>{const p=S.roof(s*.93,d);return[p[0],p[1]+.035,p[2]] as P3},a=C.f[1]+.3,c=C.r[1]-.25;for(let i=0;i<5;i++)b.bar(k(mix(a,c,i/5)),k(mix(a,c,(i+1)/5)),.014,0x1a1c1e,{r:.4},5);for(const d of[a,c])b.box(.03,.05,.08,k(d)[0],k(d)[1]-.02,k(d)[2],0x1a1c1e,{r:.4})}}
  const cls=van?.2:cab?.1:0,y=f.deep?g[0]+.1:(g[0]+low)/2+.01,v=f.tag??(f.rear[4]>.7?f.rear[0]+.02:(f.rear[0]+f.rear[1])/2-.04);for(const[e,h,z]of[[-1,y,S.body(0,y)[2]-.02],[1,v,S.body(3,v)[2]+.014]])plate(b,h,z,e,cls);
  if(cab){const d=C.f[1]+.32,y=S.top(d);b.round(.44,.13,.16,.035,0,y+.07,Z(d),0xffffff,PAINT,fine?3:1);for(const e of[-1,1]){b.box(.36,.085,.01,0,y+.075,Z(d)+e*.08,0x08090a,{r:.2});if(fine)b.text('TAXI',.055,(u,v)=>[e*u,y+.048+v,Z(d)+e*.0865],0x35d06a,LIT(3),.0045)}}
  return cabin(b.done(),S.belt(f.seat),Z(f.seat),S.rail(f.seat)-S.belt(f.seat))}
const LIT=(g:number):Sf=>({r:.25,g});
/** Tells the glass shader about the room behind it: waist height and front seats of a car, or the two floors of a bus. */
export function cabin(g:T.BufferGeometry,a:number,c:number,h=0){const M=g.attributes.aM,X=g.attributes.aX;for(let i=0;i<M.count;i++)if(M.getZ(i)>4.5&&M.getZ(i)<6.5)X.setXYZ(i,a,c,h/2);return g}
/** Flat letters facing along z, `e` -1 forward or 1 back. `h` tall, centred on x, y. */
export function letters(b:Build,t:string,h:number,x:number,y:number,z:number,e:number,c:number,sf:any,th=h*.15){const v:number[]=[],w=h*.5,a=w+h*.28,X0=-(t.length*a-h*.28)/2;[...t].forEach((k,i)=>{for(const l of(INK[k]??'').split('|')){const P=l.split(' ').filter(Boolean).map(q=>[X0+i*a+ +q[0]/2*w,(+q[1]/4-.5)*h]);for(let j=1;j<P.length;j++){const[A,B]=[P[j-1],P[j]],L=Math.hypot(B[0]-A[0],B[1]-A[1]),dx=(B[0]-A[0])/L*th/2,dy=(B[1]-A[1])/L*th/2,q=[[A[0]-dx+dy,A[1]-dy-dx],[B[0]+dx+dy,B[1]+dy-dx],[B[0]+dx-dy,B[1]+dy+dx],[A[0]-dx-dy,A[1]-dy+dx]].map(p=>[x+p[0]*e,y+p[1],z]);v.push(...q[0],...q[1],...q[2],...q[0],...q[2],...q[3])}}});
  const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(v,3));b.add(g,c,sf)}
/** A flat card facing forward (e -1) or back, printed with a line from the marks in carpaint.ts: `cls` a tenth per kind, car, taxi, goods and
    bus plates, then .4 a bus's route sign. Which line comes from the vehicle's own seed. */
export function card(b:Build,w:number,h:number,y:number,z:number,e:number,cls:number){const o=b.x.length;b.add(new T.PlaneGeometry(w,h),0xffffff,{r:.35,g:PLATE},new T.Matrix4().makeRotationY(e<0?Math.PI:0).setPosition(0,y,z));for(let k=o;k<b.x.length;k+=3){b.x[k+1]=(b.p[k+1]-y)/h*2;b.x[k]=b.p[k]*e/w*2;b.x[k+2]=cls}}
export function plate(b:Build,y:number,z:number,e:number,cls:number){b.box(.535,.125,.012,0,y,z,0x0b0c0d,{r:.5});card(b,.52,.11,y,z+e*.0075,e,cls)}
