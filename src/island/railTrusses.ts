import {lerp} from '../core/geo';
import type {Pt,RegionData} from '../core/types';
import type {World} from '../core/world';
import type {Pen,V} from './pen';

/* The two conserved railway bridges of 1932 on the Rail Corridor, restored in 2021. Drawn from the photographs in URA's Annex D
   of 22 March 2021 and others of 2020 to 2023: a Pratt truss over Upper Bukit Timah Road and a Baltimore truss, with a short post
   and strut inside every panel, over Dunearn Road and Bukit Timah Road. Twelve panels each. The roads cross at a slant, so one
   truss starts farther along than the other. The end walls keep clear of the footways below, which moves the trusses up to 5 m
   along the mapped deck.
   Metres along the deck (s), above it (h), and to the left of someone walking south (n). */
interface Site{
  tile:string;ids:string[];a:Pt;b:Pt;
  /** Panel length, where the left and the right truss start, and the height between the middles of the chords. */
  p:number;left:number;right:number;H:number;
  /** Depth of the cross beams. Upper Bukit Timah Road has only 4.8 m below the walking surface. */
  beam:number;baltimore:boolean;sleepers:number;
  /** Height limit signs: along the deck, and the side they face. */
  signs:[number,number][]
}
const SITES:Site[]=[
  {tile:'-20_-16',ids:['w169382414'],a:[-9879.627,-8098.469],b:[-9825.5,-8035.4],
    p:4.976,left:9.2,right:19.152,H:6.8,beam:.26,baltimore:false,/* Counted by the restorers. */sleepers:172,signs:[[50.4,1],[38.8,-1]]},
  {tile:'-17_-12',ids:['w22946508','w692643000','w692642999','w692642998'],a:[-8339.73,-5771.5],b:[-8335.55,-5683.4],
    p:4.544,left:14.172,right:11.9,H:6.7,beam:.6,baltimore:true,sleepers:147,signs:[]}
];
const PANELS=12,/** Middle of each truss, and the clear half width of the walk. */SIDE=2.4,HALF=1.86,WALL=1.72,/** Half width of the end walls. */STONE=2.78,LOW=-.11;
const PAINT=0x363a40,EDGE=0x454a51,RUST=0x5d4031;

const sub=(a:V,b:V):V=>[a[0]-b[0],a[1]-b[1],a[2]-b[2]],add=(a:V,b:V):V=>[a[0]+b[0],a[1]+b[1],a[2]+b[2]];
const mul=(a:V,k:number):V=>[a[0]*k,a[1]*k,a[2]*k],unit=(a:V)=>mul(a,1/(Math.hypot(...a)||1));
const cross=(a:V,b:V):V=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];

export type RailTruss=ReturnType<typeof frame>;
function frame(t:Site,y:number){
  const [i,j]=t.tile.split('_').map(Number),x0=t.a[0]-i*512,z0=t.a[1]-j*512;
  const length=Math.hypot(t.b[0]-t.a[0],t.b[1]-t.a[1]),u=(t.b[0]-t.a[0])/length,v=(t.b[1]-t.a[1])/length;
  const xz=(s:number,n:number):Pt=>[x0+s*u+n*v,z0+s*v-n*u];
  const at=(s:number,h:number,n:number):V=>{const [x,z]=xz(s,n);return [x,y+h,z]};
  /** Where the truss of a side starts, and the slanted line between the two starts. */
  const start=(e:number)=>e>0?t.left:t.right,skew=(n:number)=>lerp(t.right,t.left,(n/SIDE+1)/2);
  return {...t,y,length,xz,at,start,skew,span:t.p*PANELS,line:[xz(0,0),xz(length,0)] as Pt[],ys:[y,y],width:2*HALF}
}

/** The bridge of this tile, unless a hand-made place has taken over one of its decks. */
export function railTrussOf(i:number,j:number,d:RegionData,skip:Set<string>):RailTruss|undefined{
  const t=SITES.find(t=>t.tile===i+'_'+j);
  if(!t||t.ids.some(id=>skip.has(id)))return;
  const decks=t.ids.map(id=>d.roads.find(r=>r.id===id&&r.bridge&&r.y));
  if(decks.every(r=>r))return frame(t,decks[0]!.y![0])
}

/** Does a crown stand in the steelwork, over the walk between it, or in front of either entrance? Heights are those of the ground and of the tree. */
export function inRailTruss(b:RailTruss,x:number,z:number,ground:number,h:number,r:number){
  const X=x-b.line[0][0],Z=z-b.line[0][1],[ex,ez]=b.line[1],u=(ex-b.line[0][0])/b.length,v=(ez-b.line[0][1])/b.length;
  const s=X*u+Z*v,n=Math.abs(X*v-Z*u);
  return s>-5&&s<b.length+5&&ground+h>b.y-.6&&n<SIDE+.3+r*.8
}

/** A straight piece of steel: `w` across the bridge, `d` in the plane it stands in. Its ends are left open, inside the plates. */
function strut(pen:Pen,b:RailTruss,A:V,B:V,w:number,d:number){
  const l=unit(sub(B,A)),flat=Math.hypot(l[0],l[2]);
  const q=b.at(0,0,1),o=b.at(0,0,0),U=flat>.05?unit([-l[2],0,l[0]]):sub(q,o),D=mul(cross(l,U),d/2),W=mul(U,w/2);
  const c=(P:V,m:number,k:number)=>add(P,add(mul(W,m),mul(D,k)));
  pen.quad(c(A,1,-1),c(A,1,1),c(B,1,1),c(B,1,-1)).quad(c(A,-1,1),c(A,-1,-1),c(B,-1,-1),c(B,-1,1))
    .quad(c(A,1,1),c(A,-1,1),c(B,-1,1),c(B,1,1)).quad(c(A,-1,-1),c(A,1,-1),c(B,1,-1),c(B,-1,-1))
}
/** Masonry on a convex footprint of [s, n]. */
function block(pen:Pen,b:RailTruss,poly:Pt[],y0:number,y1:number){
  const [cs,cn]=poly.reduce((c,p)=>[c[0]+p[0]/poly.length,c[1]+p[1]/poly.length],[0,0]);
  poly.forEach((p,k)=>{
    let q=poly[(k+1)%poly.length];
    if((q[0]-p[0])*(cn-p[1])-(q[1]-p[1])*(cs-p[0])<0)[p,q]=[q,p];
    pen.quad(b.at(p[0],y0,p[1]),b.at(q[0],y0,q[1]),b.at(q[0],y1,q[1]),b.at(p[0],y1,p[1]))
  });
  for(let k=2;k<poly.length;k++)pen.tri(b.at(poly[0][0],y1,poly[0][1]),b.at(poly[k-1][0],y1,poly[k-1][1]),b.at(poly[k][0],y1,poly[k][1]))
}

/** The members of one truss as [s, h] ends. `open` ones are two plates laced together. */
function members(b:RailTruss,e:number){
  const top=LOW+b.H,s=(i:number)=>b.start(e)+i*b.p,out:{a:Pt;b:Pt;w:number;d:number;open?:true}[]=[];
  for(let i=1;i<PANELS;i++)out.push({a:[s(i),LOW],b:[s(i),top],w:.36,d:.24});
  for(const [hip,foot] of [[1,0],[PANELS-1,PANELS]])out.push({a:[s(foot),LOW],b:[s(hip),top],w:.46,d:.4});
  for(let i=1;i<PANELS/2;i++)for(const [from,to] of [[i,i+1],[PANELS-i,PANELS-i-1]])out.push({a:[s(from),top],b:[s(to),LOW],w:.36,d:.24,open:true});
  if(b.baltimore)for(let i=0;i<PANELS;i++){
    const m=s(i+.5),h=LOW+b.H/2,end=i===0||i===PANELS-1,first=i<PANELS/2;
    out.push({a:[m,LOW],b:[m,h],w:.28,d:.2},{a:[m,h],b:[s(first!==end?i:i+1),LOW],w:.26,d:.2})
  }
  return out
}

/** Everything seen from the road and from afar, the two end walls, and all there is to stand on or walk into. */
export function railTruss(b:RailTruss,pen:Pen,w:World,height:(x:number,z:number)=>number){
  const {at,length,p}=b,top=LOW+b.H,ends=[0,1] as const;
  const steel=()=>pen.use('plastic',PAINT);
  // Ballast laid level with the sleepers, on a steel floor.
  pen.use('rock',0xa99f8b).flat(at(0,.01,-HALF),at(length,.01,-HALF),at(length,.01,HALF),at(0,.01,HALF));
  steel().quad(at(b.left,-.12,SIDE),at(b.left+b.span,-.12,SIDE),at(b.right+b.span,-.12,-SIDE),at(b.right,-.12,-SIDE));
  for(const e of [-1,1]){
    const s0=b.start(e),n=e*SIDE;
    steel();
    const chord=(a:number,c:number,h:number,wide:number,deep:number,lip:number)=>{
      pen.beam(at(a,h+deep/2,n),at(c,h+deep/2,n),wide,deep);
      for(const k of [h+deep/2+.03,h-deep/2])pen.beam(at(a,k,n),at(c,k,n),lip,.03)
    };
    chord(s0-.2,s0+b.span+.2,LOW,.34,.4,.46);
    chord(s0+p-.22,s0+b.span-p+.22,top,.44,.42,.56);
    for(const m of members(b,e)){
      const A=(k:number)=>at(m.a[0],m.a[1],n+k),B=(k:number)=>at(m.b[0],m.b[1],n+k);
      if(m.open)for(const k of [-1,1])strut(pen,b,A(k*(m.w/2-.035)),B(k*(m.w/2-.035)),.07,m.d);
      else strut(pen,b,A(0),B(0),m.w,m.d)
    }
    // Gusset plates over the joints, on both faces.
    const plate=(s:number,lo:number,hi:number,long:number,thick:number)=>pen.beam(at(s-long/2,hi,n),at(s+long/2,hi,n),thick,hi-lo);
    for(let i=1;i<PANELS;i++){
      plate(s0+i*p,LOW+.15,LOW+.62,.95,.4);plate(s0+i*p,top-.6,top-.18,.8,.48);
    }
    if(b.baltimore)for(let i=0;i<PANELS;i++)plate(s0+(i+.5)*p,LOW+b.H/2-.27,LOW+b.H/2+.27,.44,i%(PANELS-1)?.4:.5);
    // The walk is fenced from one bank to the other.
    w.addWall(b.xz(0,e*WALL),b.xz(length,e*WALL),b.y-.2,b.y+1.1,false)
  }
  // Cross beams stop at the slanted ends.
  const step=b.baltimore?p/2:p,first=Math.min(b.left,b.right),count=Math.round((Math.max(b.left,b.right)+b.span-first)/step);
  for(let k=0;k<=count;k++){
    const s=first+k*step,cut=(from:number)=>(s-from-b.right)/(b.left-b.right)*2*SIDE-SIDE,slope=b.left<b.right?1:-1;
    let lo=-SIDE,hi=SIDE;
    // Left of the near line and right of the far one, or the other way round.
    if(s<Math.max(b.left,b.right))slope>0?lo=Math.max(lo,cut(0)):hi=Math.min(hi,cut(0));
    if(s>Math.min(b.left,b.right)+b.span)slope>0?hi=Math.min(hi,cut(b.span)):lo=Math.max(lo,cut(b.span));
    if(hi-lo>.4)pen.beam(at(s,-.12,lo),at(s,-.12,hi),.2,b.beam)
  }
  for(const s of [b.start(1),b.start(1)+b.span])pen.beam(at(s-b.left+b.right,-.12,-SIDE),at(s,-.12,SIDE),.24,b.beam);
  // Frames between the trusses, clear of the walk by five metres. `cells` counts the slopes of the lattice.
  const brace=(l:number,r:number,deep:number,cells:number,heavy:number)=>{
    const P=(k:number,h:number)=>at(lerp(r,l,k),h,lerp(-SIDE+.18,SIDE-.18,k)),hi=top-.05,lo=top-deep;
    strut(pen,b,P(0,hi),P(1,hi),heavy,heavy);strut(pen,b,P(0,lo),P(1,lo),heavy,heavy);
    for(let k=0;k<cells;k++)strut(pen,b,P(k/cells,k%2?lo:hi),P((k+1)/cells,k%2?hi:lo),.07,.07)
  };
  if(b.baltimore)for(let i=1;i<PANELS;i++){
    // Seen from above, the frames run to and fro between the posts of the two sides.
    const l=b.left+i*p,r=b.right+i*p,portal=i===1||i===PANELS-1;
    brace(l,r,1.45,6,portal?.17:.12);
    if(i<PANELS-1)brace(l,r+p,1.45,6,.1)
  }else{
    const shift=Math.round((b.right-b.left)/p);
    brace(b.left+p,b.right+p,1.35,8,.17);brace(b.left+b.span-p,b.right+b.span-p,1.35,8,.17);
    for(let i=1;i<PANELS-shift;i++){
      const s=b.right+i*p;
      brace(s,s,1.15,4,.13);
      // Brackets at the posts, and the crossed ties of the roof.
      for(const e of [-1,1])strut(pen,b,at(s,top-1.75,e*(SIDE-.15)),at(s,top-1.15,e*(SIDE-.75)),.05,.2);
      if(i<PANELS-shift-1)for(const e of [-1,1])strut(pen,b,at(s,top-.05,-e*SIDE),at(s+p,top-.05,e*SIDE),.1,.08)
    }
    for(const [s,k] of [[b.left+2*p,0],[b.right+b.span-2*p,1]])strut(pen,b,at(s,top-.05,k?-SIDE:SIDE),at(s,top-.05,0),.13,.13)
  }
  // Stone end walls, each with a seat for the steel, a coping, and parapets that lead to the fence.
  for(const far of ends){
    const end=far?length:0,dir=far?-1:1,face=(n:number)=>b.skew(n)+(far?b.span:0);
    const foot=(set:number,half:number):Pt[]=>[[end,half],[end,-half],[face(-half)+dir*set,-half],[face(half)+dir*set,half]];
    const seat=foot(.4,STONE),low=Math.min(...seat.map(q=>height(...b.xz(...q))))-b.y-.8;
    pen.use('stone',0x858075);
    block(pen,b,seat,low,-.36);block(pen,b,foot(-.35,STONE),-.36,-.02);
    pen.use('concrete',0x928d82);block(pen,b,foot(.48,STONE+.08),-.72,-.44);
    w.addPoly(seat.map(q=>b.xz(...q)),b.y+low,b.y-.36);
    for(const e of [-1,1]){
      const stop=face(e*SIDE)-dir*.45,long=(from:number,to:number,h:number,wide:number,d:number,n=e*(HALF+.19))=>pen.beam(at(from,h,n),at(to,h,n),wide,d);
      pen.use('stone',0x77736a);long(end,stop,1.02,.34,1.1);
      pen.use('concrete',0x8b877d);long(end,stop,1.1,.42,.09);
      // The square stone at the corner stands outside the walk.
      pen.use('stone',0x7d786d);long(stop-dir*.72,stop,1.62,.62,1.7,e*(STONE-.33));
      pen.use('concrete',0x8b877d);long(stop-dir*.78,stop+dir*.06,1.72,.74,.1,e*(STONE-.33))
    }
  }
  w.addStrip(b.line,b.width,b.ys,.4)
}

/** What can only be made out from the bridge itself: track, fence, lacing and rivets. */
export function railTrussDetail(b:RailTruss,pen:Pen){
  const {at,length,p}=b,top=LOW+b.H;
  // Timber sleepers with a few of concrete between them, level with the ballast.
  for(let k=0;k<b.sleepers;k++){
    const s=(k+.5)*length/b.sleepers,q=Math.abs(Math.sin(k*12.9898+b.p)*43758.5453)%1,x=.98+.04*q;
    pen.use(q>.84?'concrete':'timber',q>.84?0x99948a:[0x6f6252,0x64584a,0x786a58][k%3],false)
      .flat(at(s-.11,.035,-x),at(s+.11,.035,-x),at(s+.11,.035,x),at(s-.11,.035,x))
  }
  // Metre gauge. The check rails inside it close to a point at each end.
  pen.use('metal',RUST);
  for(const e of [-1,1]){
    const rail=(a:number,n:number,c:number,m:number)=>pen.beam(at(a,.055,n),at(c,.055,m),.12,.03).beam(at(a,.15,n),at(c,.15,m),.065,.1);
    rail(0,e*.53,length,e*.53);
    rail(5.2,e*.2,length-5.2,e*.2);rail(1.3,e*.035,5.2,e*.2);rail(length-5.2,e*.2,length-1.3,e*.035)
  }
  for(const e of [-1,1]){
    const s0=b.start(e),s1=s0+b.span,n=e*1.93;
    // Upright flat bars on a sloped steel kerb, with a round handrail inside.
    const K=(s:number,m:number,h:number)=>at(s,h,e*m);
    pen.use('plastic',0x6b7075,false).flat(K(s0,1.7,.02),K(s1,1.7,.02),K(s1,1.9,.16),K(s0,1.9,.16));
    pen.use('plastic',0x26292d).beam(at(s0,.2,n),at(s1,.2,n),.07,.18).beam(at(s0,1.02,n),at(s1,1.02,n),.03,.05);
    pen.bar(K(s0-.3,1.78,.93),K(s1+.3,1.78,.93),.024);
    const bars=Math.round(b.span/.14);
    pen.use('plastic',0x2a2d31,false);
    for(let k=0;k<=bars;k++)pen.bar(at(s0+k*b.span/bars,.16,n),at(s0+k*b.span/bars,1.36,n),.02,.02,3);
    for(let k=0;k<=PANELS*2;k++){
      const s=s0+k*p/2;
      strut(pen,b,at(s,.02,n+e*.05),at(s,1.3,n+e*.05),.06,.06);
      strut(pen,b,K(s,1.78,.92),K(s,1.93,.86),.02,.02)
    }
    // Lacing between the two plates of each diagonal, on its upper and lower face.
    pen.use('plastic',PAINT,false);
    for(const m of members(b,e)){
      if(!m.open)continue;
      const ds=m.b[0]-m.a[0],dh=m.b[1]-m.a[1],l=Math.hypot(ds,dh),cells=Math.round((l-1.2)/.4),on=(k:number,c:number)=>{
        const q=(.6+k*(l-1.2)/cells)/l;return at(m.a[0]+ds*q,m.a[1]+dh*q,e*SIDE+c)
      };
      for(let k=0;k<cells;k++){const c=k%2?.15:-.15;strut(pen,b,on(k,c),on(k+1,-c),.05,.05)}
    }
    // Rivets, each tipped a little to the sky so that it catches the light.
    pen.use('plastic',EDGE,false);
    const rivet=(s:number,h:number,m:number,f:number)=>{
      const r=.02,g=m+f*.03,A=at(s-r,h-r,g),B=at(s+r,h-r,g),C=at(s+r,h+r,m+f*.006),D=at(s-r,h+r,m+f*.006);
      // Left of the walk is the front of a face that looks left.
      f>0?pen.quad(B,A,D,C):pen.quad(A,B,C,D)
    };
    for(const f of [-1,1]){
      const m=e*SIDE;
      for(let s=s0;s<s1;s+=.36)for(const h of [LOW-.12,LOW+.12])rivet(s,h,m+f*.17,f);
      for(let i=1;i<PANELS;i++)for(let k=0;k<4;k++)for(const h of [.3,.44]){
        rivet(s0+i*p-.36+k*.24,LOW+h,m+f*.2,f);rivet(s0+i*p-.3+k*.2,top-h-.02,m+f*.24,f)
      }
    }
    // Two rows up the sloping end posts, on the side that faces the trail.
    for(const far of [0,1]){
      const dir=far?-1:1,s=far?s1:s0,l=Math.hypot(p,b.H),ws=-dir*b.H/l,wh=p/l;
      for(let d=.7;d<l-.5;d+=.17)for(const c of [-.17,.17]){
        const P=(a:number,k:number,lift:number)=>at(s+dir*p*a/l+ws*(.2+lift),LOW+b.H*a/l+wh*(.2+lift),e*SIDE+c+k);
        const A=P(d-.02,-.02,.02),B=P(d-.02,.02,.02),C=P(d+.02,.02,.008),D=P(d+.02,-.02,.008);
        far?pen.quad(A,B,C,D):pen.quad(B,A,D,C)
      }
    }
  }
  for(const [s,f] of b.signs)limit(pen,b,s,f)
}

/** The 4.5 m height limit on the bottom chord, read from the road. */
function limit(pen:Pen,b:RailTruss,s:number,f:number){
  const P=(x:number,h:number,out:number)=>b.at(s-f*x,h,f*(SIDE+.24+out));
  const face=(x0:number,h0:number,x1:number,h1:number,out:number)=>pen.quad(P(x0,h0,out),P(x1,h0,out),P(x1,h1,out),P(x0,h1,out));
  const Y=.06;
  pen.use('metal',0xb9bdbd).beam(b.at(s-.46,Y+.46,f*(SIDE+.225)),b.at(s+.46,Y+.46,f*(SIDE+.225)),.03,.92);
  pen.use('plastic',0xe9eae6,false);face(-.45,Y-.45,.45,Y+.45,.003);
  pen.tint(0xb3201f);
  for(let k=0;k<24;k++){
    const c=(q:number,r:number)=>P(Math.cos(q/24*2*Math.PI)*r,Y+Math.sin(q/24*2*Math.PI)*r,.008);
    pen.quad(c(k,.33),c(k,.42),c(k+1,.42),c(k+1,.33))
  }
  pen.tint(0x17181a);
  // Strokes of "4.5m" on a grid of three by five.
  const bar=(x:number,h:number,wide:number,high:number)=>face(x,Y+h,x+wide,Y+h+high,.008);
  bar(-.27,.02,.035,.11);bar(-.27,-.02,.14,.035);bar(-.17,-.11,.035,.24);
  bar(-.1,-.11,.035,.035);
  bar(-.03,.095,.12,.035);bar(-.03,0,.035,.12);bar(-.03,0,.12,.035);bar(.055,-.11,.035,.13);bar(-.03,-.11,.12,.035);
  bar(.13,-.11,.025,.13);bar(.19,-.11,.025,.13);bar(.25,-.11,.025,.13);bar(.13,.0,.145,.025)
}
