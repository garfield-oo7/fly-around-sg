import type {Batcher} from '../core/batch';
import {clamp,dist,lerp,offsetLine,segDist} from '../core/geo';
import type {Pt,Road} from '../core/types';
import type {World} from '../core/world';
import {NET} from '../kit/estate';
import type {RawTile} from './format';
import type {Pen,V} from './pen';

/* The Spiral Tower of Yishun Pond Park with its ramp, and the footbridge from it over Yishun Central to Yishun Park (tile -4_-31).
   Lines are OpenStreetMap's. w303903982 with the hook at the end of w540524883 is the winding ramp, which the height survey left on the bank of
   the pond. The rest of w540524883 is the bridge, and it goes on along w540524884 to the slope of the park.
   Published: the tower is 14.5 m tall and shaped like a cocoon (NParks), the ramp winds for 94 m and the bridge is 84 m long (Yahoo, Wikipedia).
   Read off photographs: the platform round the cocoon, the balcony above it, the roofs like wings, the railings, the columns and the timber floor.
   Judged: every height, the widths, and the stair inside the cocoon. The ramp leaves the promenade at 7.9 m, and 1 in 12 brings it to the level
   at which the bridge meets the park. World metres. */
const I=-4,J=-31,RAMP='w303903982',SPAN='w540524883',PARK='w540524884';
export const TOP=15.6,VIEW=TOP+3.2;
/** The published height, from the promenade. The survey has the bank below the tower 4 m lower than that. */
const PEAK=7.93+14.5;
const UP=1.2,WIDE=1.5,SLAB=.38,GIRDER=.9,SLIM=.55,HIGH=1.12;

/** The landing where the ramp, the bridge and the platform meet: `a` metres along the bridge, `b` to its south side. */
const O:Pt=[-1752.51,-15562.09],E:Pt=[.9696,.2447];
const land=(a:number,b:number):Pt=>[O[0]+a*E[0]-b*E[1],O[1]+a*E[1]+b*E[0]];
/** The cocoon's axis, and from there the way to the water. */
export const HUB:Pt=[-1759,-15567.8];
const DISC=4.6,POND=Math.atan2(-.44,-.9);
const ring=(r:number,t:number):Pt=>[HUB[0]+r*Math.cos(t),HUB[1]+r*Math.sin(t)];

interface Knot{p:Pt;l:Pt;r:Pt;/** Metres from the start. */s:number}
/** A mapped line with its corners rounded off, cut across at least every 2 m. `l` is the side to the left in plan. */
function course(line:Pt[],half:number,round:number[]):Knot[]{
  const p:Pt[]=[line[0]];
  for(let k=1;k<line.length-1;k++){
    const [a,b,c]=[line[k-1],line[k],line[k+1]],m=dist(a,b),n=dist(b,c);
    const u:Pt=[(b[0]-a[0])/m,(b[1]-a[1])/m],v:Pt=[(c[0]-b[0])/n,(c[1]-b[1])/n];
    const turn=Math.atan2(u[0]*v[1]-u[1]*v[0],u[0]*v[0]+u[1]*v[1]),t=Math.min(round[k-1]*Math.tan(Math.abs(turn)/2),.48*m,.48*n);
    const r=t/Math.tan(Math.abs(turn)/2),side=Math.sign(turn),q:Pt=[b[0]-u[0]*t,b[1]-u[1]*t],steps=Math.max(1,Math.ceil(Math.abs(turn)/.3));
    const o:Pt=[q[0]-u[1]*r*side,q[1]+u[0]*r*side];
    for(let i=0;i<=steps;i++){
      const h=turn*i/steps,c0=Math.cos(h),s0=Math.sin(h),x=q[0]-o[0],z=q[1]-o[1];
      p.push([o[0]+x*c0-z*s0,o[1]+x*s0+z*c0])
    }
  }
  p.push(line[line.length-1]);
  const fine:Pt[]=[p[0]];
  for(let k=1;k<p.length;k++){
    const d=dist(p[k-1],p[k]),n=Math.ceil(d/2);
    if(d>1e-6)for(let i=1;i<=n;i++)fine.push([lerp(p[k-1][0],p[k][0],i/n),lerp(p[k-1][1],p[k][1],i/n)])
  }
  const l=offsetLine(fine,-half),r=offsetLine(fine,half);
  let s=0;
  return fine.map((q,k)=>({p:q,l:l[k],r:r[k],s:s+=k?dist(fine[k-1],q):0}))
}
const ramp=course([[-1754.59,-15524.65],[-1767.16,-15537.25],[-1768.87,-15541.47],[-1769.09,-15546.51],[-1759.83,-15579.35],[-1745.17,-15577.6],land(-1.59,-1.7)],
  UP,[8,8,8,1.7,1.7]);
const span=course([land(0,0),[-1719.26,-15553.7],[-1706.45,-15549.85],[-1690.99,-15538.44],[-1686.58,-15536.06],[-1683.74,-15536.06],[-1677.78,-15536.5]],
  WIDE,[8,8,8,4,8]);
/** Where the ramp opens on to the landing. */
const MOUTH=ramp[ramp.length-1],LONG=MOUTH.s,ACROSS=span[span.length-1].s;
/** The middle of the way, from the promenade over the landing to the park. */
export const yishunLine:Pt[]=[...ramp.map(k=>k.p),land(-1.4,-.7),...span.map(k=>k.p)];

const mine=(i:number,j:number)=>i===I&&j===J;
const here=([x,z]:Pt):Pt=>[x-I*512,z-J*512];

/** The surveyed rails between the pond's north footbridge (w864907817) and the bank run up to 60 cm into its deck, which has rails of its own.
    They end at its edge instead. Decimetres of the tile. */
const RAILS:Record<string,number[]>={
  '3344,728,3387,719':[3344,728,3380,720],'3382,721,3412,898':[3380,721,3404,900],'3418,898,3372,905':[3404,900,3372,905]
};

/** Call before anything is built from the tile. */
export function yishunWays(t:RawTile,roads:Road[]){
  if(!mine(t.i,t.j))return;
  const k=roads.findIndex(r=>r.id===SPAN);
  if(k<0)return;
  // On the survey's heights the generic footbridge hung 4 m too high here, on a stair nobody could climb.
  roads.splice(k,1);
  for(const r of roads){
    // A corridor is never painted, but keeps path lamps and benches away.
    if(r.id===RAMP){r.cls='corridor';r.pts=ramp.map(q=>here(q.p))}
    if(r.id===PARK)r.pts=r.pts.slice(0,2)
  }
  // The lamps along paths follow the raw list.
  for(const r of t.r??[])if(r.id===RAMP)r.br=1;
  t.rail=t.rail?.map(q=>RAILS[q.join()]??q);
  // A lamp in the north mouth of that footbridge stands in the corner beside it instead.
  for(let n=0;n<(t.lamp?.length??0);n+=2)if(t.lamp![n]===3385&&t.lamp![n+1]===673){t.lamp![n]=3369;t.lamp![n+1]=684}
  // The shelter opposite SAFRA stood across the foot of the ramp. Set it 5 m up the road, still behind the pavement.
  for(let n=0;n<(t.bus?.length??0);n+=2)if(t.bus![n]===2898&&t.bus![n+1]===3382){t.bus![n]=2910;t.bus![n+1]=3333}
}

/** May a tree stand here? In metres of the tile. */
export function yishunClear(i:number,j:number,u:number,v:number){
  if(!mine(i,j))return true;
  const x=u+I*512,z=v+J*512;
  if(x<-1775||x>-1672||z<-15585||z>-15518)return true;
  return Math.hypot(x-HUB[0],z-HUB[1])>DISC+1.6&&!yishunLine.some((q,k)=>k>0&&segDist(x,z,yishunLine[k-1],q)<2.6)
}

/** Draws the ramp, the tower and the bridge with their collision. Returns the floors for the planting to keep off. */
export function yishunTower(i:number,j:number,pen:Pen,b:Batcher,w:World,foot:(x:number,z:number)=>number):{line:Pt[];ys:number[];W:number}[]{
  if(!mine(i,j))return [];
  const CONCRETE=0xb9b7b0,STEEL=0x8b9093,PIPE=0xc9cccb,BOARDS=[0x6d5141,0x64493b,0x755848];
  const v=(p:Pt,y:number):V=>{const [x,z]=here(p);return[x,y,z]},ground=(p:Pt)=>foot(...here(p));
  const post=(p:Pt,r:number,y0:number,y1:number)=>w.addPost(...here(p),r,y0,y1);
  /** A railing of upright bars under a broad rail, as in the photographs. It holds people in. */
  const rail=(q:Pt[],ys:number[])=>{
    for(let k=1;k<q.length;k++){
      const [a,c,y,h]=[q[k-1],q[k],ys[k-1],ys[k]],l=dist(a,c),n=Math.max(1,Math.round(l/.28));
      if(l<.02)continue;
      w.addWall(here(a),here(c),Math.min(y,h)-.25,Math.max(y,h)+HIGH,false);
      const at=(t:number,o:number):V=>v([lerp(a[0],c[0],t),lerp(a[1],c[1],t)],lerp(y,h,t)+o);
      pen.use('metal',STEEL);
      pen.beam(at(0,HIGH),at(1,HIGH),.09,.05);pen.bar(at(0,.1),at(1,.1),.014,.014,3);pen.bar(at(0,.82),at(1,.82),.018,.018,4);
      for(let m=0;m<n;m++)pen.bar(at(m/n,.1),at(m/n,HIGH-.04),.011,.011,3);
      for(const t of k===q.length-1?[0,1]:[0])pen.bar(at(t,-.2),at(t,HIGH-.04),.028,.028,4)
    }
  };
  /** A floor between cross-sections, with its underside and edges. */
  const ribbon=(K:Knot[],ys:number[],wide:number,d:number)=>{
    w.addStrip(K.map(k=>here(k.p)),wide,ys,d,'split');
    for(let k=1;k<K.length;k++){
      const [m,n,y,h]=[K[k-1],K[k],ys[k-1],ys[k]];
      pen.use('concrete',CONCRETE);
      pen.quad(v(n.l,h-d),v(n.r,h-d),v(m.r,y-d),v(m.l,y-d));
      for(const [a,c,p,q] of [[n.l,m.l,h,y],[m.r,n.r,y,h]] as [Pt,Pt,number,number][]){
        // Close to the ground the sides go down into it.
        const low=(e:Pt,t:number)=>t-d-ground(e)<.9?Math.min(t-d,ground(e)-.3):t-d;
        pen.quad(v(a,low(a,p)),v(c,low(c,q)),v(c,q),v(a,p))
      }
    }
  };
  /** Boards across the way. */
  const boards=(K:Knot[],ys:number[])=>{
    pen.use('timber',BOARDS[0],false);
    for(let k=1;k<K.length;k++){
      const [m,n]=[K[k-1],K[k]],c=Math.max(1,Math.round((n.s-m.s)/.3)),mix=(a:Pt,e:Pt,t:number,y:number):V=>v([lerp(a[0],e[0],t),lerp(a[1],e[1],t)],y);
      for(let q=0;q<c;q++){
        const [t,u]=[q/c,(q+.95)/c],y=lerp(ys[k-1],ys[k],t)+.012,h=lerp(ys[k-1],ys[k],u)+.012;
        pen.tint(BOARDS[(k*5+q*7)%3]);pen.flat(mix(m.l,n.l,t,y),mix(m.r,n.r,t,y),mix(m.r,n.r,u,h),mix(m.l,n.l,u,h))
      }
    }
  };
  const within=(K:Knot[],side:'l'|'r'):Pt[]=>K.map(k=>{const f=.07/dist(k.p,k[side]);return[lerp(k[side][0],k.p[0],f),lerp(k[side][1],k.p[1],f)]});
  const column=(p:Pt,top:number,r:number)=>{
    const g=ground(p);
    pen.use('concrete',CONCRETE).pole(...v(p,g-.8),top-g+.8,r,r,12);post(p,r+.02,g-1.5,top)
  };
  /** The cross-section `s` metres along a course. */
  const cut=(K:Knot[],s:number):Knot=>{
    const n=Math.max(1,K.findIndex(k=>k.s>=s)),[a,c]=[K[n-1],K[n]],t=(s-a.s)/(c.s-a.s),mix=(e:Pt,f:Pt):Pt=>[lerp(e[0],f[0],t),lerp(e[1],f[1],t)];
    return {p:mix(a.p,c.p),l:mix(a.l,c.l),r:mix(a.r,c.r),s}
  };

  // The ramp, at one grade from the promenade to the landing.
  const base=ground(ramp[0].p)+.02,rise=ramp.map(k=>lerp(base,TOP,k.s/LONG));
  ribbon(ramp,rise,2*UP,SLAB);boards(ramp,rise);
  const held=ramp.findIndex(k=>k.s>1.5);
  for(const side of ['l','r'] as const){
    rail(within(ramp,side).slice(held),rise.slice(held))
  }
  for(const s of [13,22,31,40,51,60,67,76,85]){
    const k=cut(ramp,s),y=lerp(base,TOP,k.s/LONG)-SLAB;
    if(y-ground(k.p)>1)column(k.p,y-.2,.17);
    pen.use('concrete',CONCRETE).beam(v([lerp(k.p[0],k.l[0],.8),lerp(k.p[1],k.l[1],.8)],y+.01),v([lerp(k.p[0],k.r[0],.8),lerp(k.p[1],k.r[1],.8)],y+.01),.3,.3)
  }

  // The bridge. One deep girder over the road, slimmer where the ground rises to meet it.
  const end=span[span.length-1],thin=span.findIndex(k=>k.s>42),deep=(s:number)=>s<span[thin].s?GIRDER:SLIM;
  const level=span.map(k=>lerp(TOP,ground(end.p)+.02,clamp((k.s-ACROSS+3)/3,0,1)));
  ribbon(span.slice(0,thin+1),level.slice(0,thin+1),2*WIDE,GIRDER);ribbon(span.slice(thin),level.slice(thin),2*WIDE,SLIM);
  pen.use('concrete',0x8f8b83,false);
  for(let k=1;k<span.length;k++)pen.flat(v(span[k-1].l,level[k-1]+.01),v(span[k-1].r,level[k-1]+.01),v(span[k].r,level[k]+.01),v(span[k].l,level[k]+.01));
  // Beyond this the park is a step below the deck, and people may walk off its sides.
  const open=span.findIndex(k=>k.s>ACROSS-4);
  for(const side of ['l','r'] as const)rail(within(span,side).slice(0,open),level.slice(0,open));
  // The verge beside the promenade, the median (17.6 to 21.1 m by the kerbs), and the park side of the cycling path. Then two on the slope.
  for(const [s,r] of [[3.6,.42],[19.4,.42],[38,.42],[51,.3],[60.5,.3]]){
    const k=cut(span,s),y=TOP-deep(k.s);
    column(k.p,y-.5,r);
    pen.use('concrete',CONCRETE).beam(v([lerp(k.p[0],k.l[0],.75),lerp(k.p[1],k.l[1],.75)],y+.01),v([lerp(k.p[0],k.r[0],.75),lerp(k.p[1],k.r[1],.75)],y+.01),2.1*r,.52)
  }

  // The platform round the cocoon, one floor with the landing.
  const from=Math.atan2(land(-6.35,.45)[1]-HUB[1],land(-6.35,.45)[0]-HUB[0]),to=Math.atan2(land(-3.68,-1.7)[1]-HUB[1],land(-3.68,-1.7)[0]-HUB[0]);
  const sweep=(to-from+4*Math.PI)%(2*Math.PI),N=28;
  const edge=Array.from({length:N+1},(_,k)=>ring(DISC,from+sweep*k/N));
  const floor=[...edge,MOUTH.r,MOUTH.l,span[0].l,span[0].r].map(here);
  b.prism(floor,TOP-.45,TOP,'concrete',0x9b978e);w.addSurface(floor,TOP,undefined,.45);
  const inner=(r:number)=>edge.map((_,k)=>ring(r,from+sweep*k/N)),guard=inner(DISC-.07);
  rail([land(0,WIDE-.07),guard[0],...guard.slice(1),within(ramp,'r')[ramp.length-1]],Array(N+3).fill(TOP));
  rail([within(ramp,'l')[ramp.length-1],land(0,-WIDE+.07)],[TOP,TOP]);
  // Below it a round shaft and three columns, clear of the ramp that passes underneath on the pond side.
  {const g=ground(HUB);pen.use('concrete',0x77756f).pole(...v(HUB,g-.8),TOP-.44-g+.8,1.5,1.5,24);post(HUB,1.52,g-1.5,TOP-.45)}
  for(const t of [.24,1.85,-1.45])column(ring(3.5,t),TOP-.45,.24);
  column(land(-1.4,.3),TOP-.45,.3);

  /* The cocoon. A stair winds five sixths of the way round its mast, from the door on the pond side up to the balcony above that door.
     Angles run from the end of the lower landing. */
  const HOLE=Math.PI/3,START=POND+HOLE/2,TURN=2*Math.PI-HOLE,MAST=.16;
  const skin=(y:number)=>lerp(2.3,.75,clamp((y-TOP)/5.7,0,1)**1.7),SHELL=2.2,CROWN=TOP+5.7;
  const round=(r:number,t:number)=>ring(r,START+t),steps=20,tread=(k:number)=>TOP+(VIEW-TOP)*k/steps;
  for(let k=0;k<steps;k++){
    const [t,u]=[TURN*k/steps,TURN*(k+1)/steps],slab=(r:number)=>[round(.05,t),round(.05,u),round(r,u),round(r,t)].map(here);
    const y1=tread(k+1);
    w.addSurface(slab(SHELL),y1,undefined,.18);
    b.prism(slab(Math.min(SHELL,skin(y1))-.06),y1-.2,y1,'metal',k&1?0x70767a:0x666c70)
  }
  {const q=[round(.05,TURN),round(SHELL-.1,TURN),round(SHELL-.1,TURN+HOLE/2),round(SHELL-.1,2*Math.PI),round(.05,2*Math.PI)].map(here);
    b.prism(q,VIEW-.2,VIEW,'metal',0x70767a);w.addSurface(q,VIEW,undefined,.2)}
  pen.use('metal',PIPE).pole(...v(HUB,TOP),CROWN-TOP,MAST,MAST,10);post(HUB,MAST+.02,TOP-.2,CROWN);
  // The rail where the upper landing ends above the first steps.
  rail([round(.2,2*Math.PI),round(1.95,2*Math.PI)],[VIEW,VIEW]);
  // The shell stops feet in two rings, each open towards the pond: the door below, the balcony above.
  const M=36;
  for(let k=0;k<M;k++){
    const [t,u]=[2*Math.PI*k/M,2*Math.PI*(k+1)/M],doorway=t>=TURN+.08&&u<=2*Math.PI-.08;
    if(!doorway){
      w.addWall(here(round(SHELL,t)),here(round(SHELL,u)),TOP-.2,VIEW-.3,false);
      w.addWall(here(round(1.98,t)),here(round(1.98,u)),VIEW-.3,CROWN,false)
    }
    for(let q=0;q<8;q++){
      const y0=lerp(TOP+.02,CROWN,q/8),y1=lerp(TOP+.02,CROWN,(q+1)/8);
      if(!doorway||!(y0<TOP+2.1||y1>VIEW+.05&&y0<VIEW+2)){
        pen.use(NET,0xa9b59b,false);
        pen.quad(v(round(skin(y0),u),y0),v(round(skin(y0),t),y0),v(round(skin(y1),t),y1),v(round(skin(y1),u),y1))
      }
      if(!doorway||y0>VIEW+2||y0<TOP+.1){pen.use('metal',PIPE,false);pen.beam(v(round(skin(y0)+.03,t),y0+.12),v(round(skin(y0)+.03,u),y0+.12),.05,.14)}
    }
    if(k%4===0&&!doorway)for(let q=0;q<8;q++){const y0=lerp(TOP,CROWN,q/8),y1=lerp(TOP,CROWN,(q+1)/8);pen.use('metal',STEEL).bar(v(round(skin(y0)-.05,t),y0),v(round(skin(y1)-.05,t),y1),.03,.03,4)}
  }

  // The balcony over the water, round at its end.
  {const out=(f:number,o:number):Pt=>[HUB[0]+f*Math.cos(POND)-o*Math.sin(POND),HUB[1]+f*Math.sin(POND)+o*Math.cos(POND)];
    const far=3.9,R=2.1,near0=1.72,half=.98,arc=Array.from({length:17},(_,k)=>{const t=lerp(-2.45,2.45,k/16);return out(far+R*Math.cos(t),R*Math.sin(t))});
    const q=[out(near0,-half),...arc,out(near0,half)];
    b.prism(q.map(here),VIEW-.4,VIEW,'concrete',0xa7a49b);w.addSurface(q.map(here),VIEW,undefined,.4);
    pen.use('concrete',CONCRETE).beam(v(out(1.2,0),VIEW-.38),v(out(5.2,0),VIEW-.38),.7,.4);
    const g=[out(near0,-half+.05),...Array.from({length:17},(_,k)=>{const t=lerp(-2.45,2.45,k/16);return out(far+(R-.07)*Math.cos(t),(R-.07)*Math.sin(t))}),out(near0,half-.05)];
    rail(g,g.map(()=>VIEW))
  }

  // White roofs like a butterfly's wings, on bent pipes from the crown. The largest shades the balcony and carries the published height.
  for(const [turn,off,a,c,y0,y1] of [[0,4.3,4.5,3.5,PEAK-.95,PEAK],[1.35,3.1,3,2.1,PEAK-1.1,PEAK-.5],[-1.9,2.7,2.3,1.6,PEAK-1.2,PEAK-.8]]){
    const h=POND+turn,n=30,at=(f:number,t:number):V=>{
      // Fuller at the far end, and drawn in on one side.
      const x=a*Math.cos(t)*f,z=c*Math.sin(t)*f*(1+.22*Math.cos(t))*(Math.sin(t)>0?1:.86);
      const o=off+x;return v([HUB[0]+o*Math.cos(h)-z*Math.sin(h),HUB[1]+o*Math.sin(h)+z*Math.cos(h)],lerp(y0,y1,(x/a+1)/2)-.16*(1-f*f))
    };
    for(let k=0;k<n;k++){
      const [t,u]=[2*Math.PI*k/n,2*Math.PI*(k+1)/n];
      pen.use('fabric',0xecebe2);
      pen.flat(at(.45,t),at(.45,u),at(.93,u),at(.93,t));pen.flat(at(0,t),at(0,t),at(.45,u),at(.45,t));
      pen.use('metal',PIPE);pen.bar(at(1,t),at(1,u),.075,.075,6);pen.bar(at(.93,t),at(1,t),.018,.018,3)
    }
    const mid=at(-.55,0),arm=v(ring(.5,h),CROWN-.5),knee:V=[lerp(arm[0],mid[0],.35),Math.max(arm[1],mid[1])-.05,lerp(arm[2],mid[2],.35)];
    pen.use('metal',PIPE);pen.bar(arm,knee,.11,.1,8);pen.bar(knee,mid,.1,.09,8);pen.bar(at(-1,0),at(1,0),.09,.06,6);pen.bar(at(1,1.75),at(1,-1.75),.06,.06,6)
  }

  return [
    {line:ramp.map(k=>here(k.p)),ys:rise,W:UP},{line:span.map(k=>here(k.p)),ys:level,W:WIDE},
    {line:[here(land(0,0)),here(HUB),here(ring(.5,POND))],ys:[TOP,TOP,TOP],W:DISC}
  ]
}
