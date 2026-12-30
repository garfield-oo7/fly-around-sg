import {lerp} from '../core/geo';
import type {Batcher} from '../core/batch';
import type {Pt,RegionData} from '../core/types';
import type {World} from '../core/world';
import type {Soil} from '../kit/soil';
import {Pen,type V} from './pen';
/* Where visitors land on Big Sister's Island, tile -5_15: the two tiled roofs on the jetty, the roped path up the lawn, the paved octagon and
   the arrival pavilion. Outlines are OpenStreetMap's. NParks' map (Oct 2024) places the octagon and the jetty roofs, to about 3 m. Forms and
   colours follow the landscape architect's two photographs. Heights are judged from them. */
export const ARRIVAL_ROOF='w1489429083';
const PIER='w693565054';
/** The pavilion's roof from its north end to its south: the edge on the octagon, and the edge behind it. */
const FRONT:Pt[]=[[200.2,44.6],[203.9,47.5],[204.4,51.6],[201.6,55.5]],BACK:Pt[]=[[202.1,37],[210.7,43.4],[212.1,53.9],[205.5,62.2]];
const HUB:Pt=[199.6,50.2],R=5.1;
/** The path from the jetty to the octagon, w535366897. */
const PATH:Pt[]=[[187.2,51.46],[194.5,50.7]];
type Ground=(x:number,z:number)=>number;

/** Keeps blades of grass and low leaves off the octagon. */
export function sisterPlaza(i:number,j:number,soil:Soil,y:Ground){
  if(i!==-5||j!==15)return;
  const line:Pt[]=[-1,0,1].map(k=>[HUB[0]+2*k,HUB[1]]);
  (soil.walks??=[]).push({line,ys:line.map(p=>y(...p)),W:4.2})
}

export function sisterArrival(i:number,j:number,d:RegionData,b:Batcher,w:Pick<World,'addWall'|'addPost'>,y:Ground){
  if(i!==-5||j!==15)return;
  const pen=new Pen(),mix=(a:Pt,c:Pt,t:number):Pt=>[lerp(a[0],c[0],t),lerp(a[1],c[1],t)];

  // The octagon lies on the slope of the path: pink and cream points round a pale floor with a grey rosette.
  pen.use('concrete',0xffffff,false);
  const at=(r:number,a:number):V=>{
    // Eight straight sides.
    const q=Math.PI/4,off=((a%q)+q)%q-q/2,l=r*Math.cos(q/2)/Math.cos(off),x=HUB[0]+l*Math.sin(a),z=HUB[1]-l*Math.cos(a);
    return [x,y(x,z)+.035,z]
  };
  const rings:[number,number,number,number][]=[[0,.75,0x8f918d,0x8f918d],[.75,1.6,0xe6d6ae,0xe6d6ae],[1.6,2.1,0x8f918d,0xb9b4a6],[2.1,3.4,0xe6d6ae,0xe6d6ae],[3.4,4.3,0xcf9d95,0xe6d6ae],[4.3,R,0xcf9d95,0xcf9d95]];
  for(const [r0,r1,odd,even] of rings)for(let k=0;k<32;k++){
    const a=k*Math.PI/16,c=a+Math.PI/16;
    pen.tint((k>>1)%2?odd:even).flat(at(r0,a),at(r0,c),at(r1,c),at(r1,a))
  }

  // Timber posts and rope on both sides of the path, open at the jetty and at the octagon.
  const [p,q]=PATH,L=Math.hypot(q[0]-p[0],q[1]-p[1]),ux=(q[0]-p[0])/L,uz=(q[1]-p[1])/L,n=5;
  for(const side of [-1.6,1.6]){
    const foot=(k:number):V=>{const s=L*k/n,x=p[0]+ux*s-uz*side,z=p[1]+uz*s+ux*side;return [x,y(x,z),z]};
    for(let k=0;k<=n;k++){
      const [x,h,z]=foot(k);
      pen.use('timber',0x9a8069).box(x,h-.2,z,.15,1.15,.15,Math.atan2(ux,-uz));
      if(k===n)break;
      const e=foot(k+1),rope=(t:number):V=>[lerp(x,e[0],t),lerp(h,e[1],t)+.8-.6*t*(1-t),lerp(z,e[2],t)];
      pen.use('rope',0xe4e0d4,false);
      for(let m=0;m<4;m++)pen.bar(rope(m/4),rope((m+1)/4),.022)
    }
    const a=foot(0),e=foot(n);
    w.addWall([a[0],a[2]],[e[0],e[2]],Math.min(a[1],e[1])-.2,Math.max(a[1],e[1])+.9,false)
  }

  // The pavilion. Three bays fan round the octagon. The roof tips back, away from it, and folds a little at each rib.
  const base=y(...mix(FRONT[1],FRONT[2],.5)),front=[3.75,3.5,3.5,3.75].map(h=>base+h),back=base+3.2;
  const top=(k:number,t:number,s=0):V=>{const f=mix(FRONT[k],FRONT[k+1]??FRONT[k],s),g=mix(BACK[k],BACK[k+1]??BACK[k],s),[x,z]=mix(f,g,t);return [x,lerp(lerp(front[k],front[k+1]??front[k],s),back,t),z]};
  const down=([x,h,z]:V,by:number):V=>[x,h-by,z];
  for(let k=0;k<3;k++){
    const a=top(k,0),c=top(k,0,1),e=top(k,1,1),f=top(k,1);
    pen.use('metal',0x4b403a).quad(a,c,e,f);
    // The same diagonal as above, or the ceiling would show through the fold.
    pen.use('plaster',0xd9cfbd,false).quad(down(a,.07),down(f,.07),down(e,.07),down(c,.07));
    pen.use('steel',0x5b2f2b).beam(a,c,.1,.24).beam(f,e,.1,.24);
    for(let m=k?1:0;m<=4;m++)pen.beam(down(top(k,0,m/4),.07),down(top(k,1,m/4),.07),m%4?.08:.14,m%4?.12:.2)
  }
  // Struts lean out in pairs from one foot at each end of every rib.
  for(let k=0;k<4;k++)for(const t of [.2,.84]){
    const [x,z]=mix(FRONT[k],BACK[k],t),h=y(x,z);
    pen.use('steel',0x5b2f2b);
    for(const side of [-1,1]){
      const bay=side<0?k-1:k;
      // The end ribs have one bay. Their second strut leans along the rib.
      const head=bay<0||bay>2?top(k,t+(t<.5?-.14:.12)):top(bay,t,side<0?.76:.24);
      pen.bar([x+.12*side*(k%3?1:0),h-.2,z],down(head,.2),.075,.06,6)
    }
    w.addPost(x,z,.2,h-.2,h+3.2)
  }
  // Low stone walls to sit on close the two outer bays at the back and at their ends. The middle bay stays open for the path.
  const seat=(a:Pt,c:Pt)=>{
    const ha=y(...a),hc=y(...c);
    pen.use('stone',0x8c8a84).beam([a[0],ha+.4,a[1]],[c[0],hc+.4,c[1]],.5,.75);
    pen.use('concrete',0xc3beb2).beam([a[0],ha+.48,a[1]],[c[0],hc+.48,c[1]],.58,.08);
    w.addWall(a,c,Math.min(ha,hc)-.3,Math.max(ha,hc)+.48,false)
  };
  for(const [k,m] of [[0,1],[3,2]]){
    seat(mix(FRONT[k],BACK[k],.3),mix(FRONT[k],BACK[k],.9));
    seat(mix(FRONT[k],BACK[k],.9),mix(FRONT[m],BACK[m],.9))
  }

  // Two hipped roofs of clay tiles on the jetty: the waiting deck, and the lower one between it and the shore.
  const pier=d.areas.find(a=>a.id===PIER)?.poly;
  if(pier){
    const DECK=1.8;
    hipped(pen,w,[[166.3,41.1],[174.4,44.2],[171.8,50.8],[164.1,48]],DECK,3.1,1.75);
    hipped(pen,w,[[174.6,45.8],[181.9,48.5],[180.4,52.5],[173.1,49.8]],DECK,2.65,1.05)
  }
  pen.flush(b)
}

/** A roof on four posts. `p` runs round the deck below it, long side first. */
function hipped(pen:Pen,w:Pick<World,'addPost'>,p:Pt[],deck:number,eave:number,rise:number){
  const c:Pt=[(p[0][0]+p[1][0]+p[2][0]+p[3][0])/4,(p[0][1]+p[1][1]+p[2][1]+p[3][1])/4];
  const long=Math.hypot(p[1][0]-p[0][0],p[1][1]-p[0][1]),wide=Math.hypot(p[2][0]-p[1][0],p[2][1]-p[1][1]);
  const ux=(p[1][0]-p[0][0])/long,uz=(p[1][1]-p[0][1])/long;
  const v=(s:number,t:number,h:number):V=>[c[0]+ux*s-uz*t,deck+h,c[1]+uz*s+ux*t];
  const a=long/2+.45,e=wide/2+.45,r=Math.max(.3,a-e),top=eave+rise;
  const A=v(-a,-e,eave),B=v(a,-e,eave),C=v(a,e,eave),D=v(-a,e,eave),M=v(-r,0,top),N=v(r,0,top);
  pen.use('tile',0xb8623c).quad(B,A,M,N).quad(D,C,N,M).quad(C,B,N,N).quad(A,D,M,M);
  pen.use('plaster',0xd8cdb9,false).quad(A,B,C,D);
  pen.use('tile',0x9c4f30).bar(M,N,.1);
  for(const [f,g] of [[A,M],[D,M],[B,N],[C,N]])pen.bar(f,g,.08);
  pen.use('timber',0x6b4331);
  for(const [f,g] of [[A,B],[B,C],[C,D],[D,A]])pen.beam(f,g,.12,.22);
  const s=long/2-.3,t=wide/2-.3,h=Math.atan2(ux,-uz);
  for(const [m,n] of [[-s,-t],[s,-t],[s,t],[-s,t]]){
    const [x,,z]=v(m,n,0);
    pen.use('concrete',0xe2ddd2).box(x,deck,z,.3,eave,.3,h);
    w.addPost(x,z,.2,deck-.2,deck+eave)
  }
}
