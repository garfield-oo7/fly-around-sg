import type {Batcher} from '../core/batch';
import {prism} from '../core/batch';
import type {Pt,RegionData} from '../core/types';
import type {World} from '../core/world';
import {Pen,type V} from './pen';
/* Pulau Ubin's Main Jetty, tile 24_-26, where every visitor lands. The map gives its outline as a paved area (OpenStreetMap way
   54675466), so it was painted on the drawn ground over the sea, with nothing to stand on. NParks' map of 17 January 2025 and its tracks data
   (OBJECTID 12241, on foot) both have it. Heights are fitted, not surveyed. */
const JETTY='w54675466';
/** The floor that the columns and benches of the mapped shelter already stand on. */
const DECK=1.8;
/** The spine starts to fall this far short of the mapped landward end, clear of a rise in the bank, and lands this far beyond it. */
const FALL=11,TAIL=3;
/** Corners of the outline: the spine's two sides, each from the shelter to the bank. */
const EAST=[5,6],WEST=[9,8];

const outline=(i:number,j:number,d:RegionData)=>{
  const a=i===24&&j===-26?d.areas.find(a=>a.id===JETTY):undefined;
  return a?.poly.length===11?a:undefined
};
/** The mapped footways along the jetty. The deck replaces them. */
const ONBOARD=new Set(['w163410415','w693988304','w693988297']);
/** Call before the ground is painted. A pier and its footways leave no paint, so the sea stays open below the deck. */
export function ubinPier(i:number,j:number,d:RegionData){
  const a=outline(i,j,d);
  if(!a)return;
  a.kind='pier';
  d.roads=d.roads.filter(r=>!ONBOARD.has(r.id))
}

export function ubinJetty(i:number,j:number,d:RegionData,b:Batcher,w:Pick<World,'addSurface'|'addStrip'|'addWall'>,ground:(x:number,z:number)=>number){
  const p=outline(i,j,d)?.poly;
  if(!p)return;
  const [a,e]=EAST.map(k=>p[k]),L=Math.hypot(e[0]-a[0],e[1]-a[1]),ux=(e[0]-a[0])/L,uz=(e[1]-a[1])/L;
  const across=(q:Pt)=>(q[0]-a[0])*uz-(q[1]-a[1])*ux,W=across(p[WEST[0]]);
  /** A point on the jetty: s along the spine from the shelter, t across it from the east side. */
  const at=(s:number,t:number):Pt=>[a[0]+ux*s+uz*t,a[1]+uz*s-ux*t];
  const top=L-FALL,foot=L+TAIL,low=ground(...at(foot,W/2)),y=(s:number)=>DECK+(low-DECK)*Math.max(0,s-top)/(foot-top);
  const v=(s:number,t:number,h:number):V=>{const [x,z]=at(s,t);return[x,h,z]},pen=new Pen();

  const deck=[...p.slice(0,6),at(top,0),at(top,W),...p.slice(9)];
  b.add(prism(deck,DECK-.45,DECK),'concrete',0xaaa294);
  w.addSurface(deck,DECK,undefined,.45);
  pen.use('concrete',0xaaa294).beam(v(top,W/2,DECK),v(foot,W/2,low),W,.45);
  w.addStrip([at(top,W/2),at(foot,W/2)],W,[DECK,low],.45);
  // Piles under the shelter and in pairs along the spine.
  pen.use('concrete',0x8f897d);
  for(const [x,z] of p.slice(0,5))pen.box(x,-1,z,.4,DECK+.6,.4);
  for(let s=4;s<L-6;s+=6)for(const t of [.3,W-.3]){const [x,z]=at(s,t);pen.box(x,-1,z,.35,y(s)+.6,.35)}

  // Red-brown timber posts on concrete feet with crossed panels, as in the National Heritage Board's photo of the entrance.
  // The boats tie up around the shelter, so its edges stay open.
  for(const [t,from] of [[.15,0],[W-.15,(p[WEST[0]][0]-a[0])*ux+(p[WEST[0]][1]-a[1])*uz]]){
    const n=Math.round((L-from)/2),step=(L-from)/n;
    for(let k=0;k<=n;k++){
      const s=from+k*step,h=y(s),[x,z]=at(s,t),r=s+step,g=y(r),turn=Math.atan2(ux,-uz);
      pen.use('concrete',0x8f897d).box(x,h,z,.28,.22,.28,turn);
      pen.use('timber',0x71341f).box(x,h+.22,z,.19,.93,.19,turn);
      if(k===n)break;
      for(const u of [1.02,.34])pen.beam(v(s,t,h+u),v(r,t,g+u),.07,.1);
      pen.beam(v(s,t,h+.94),v(r,t,g+.36),.04,.07).beam(v(s,t,h+.36),v(r,t,g+.94),.04,.07)
    }
    for(const [s,r] of [[from,top],[top,L]])w.addWall(at(s,t),at(r,t),Math.min(y(s),y(r))-.1,Math.max(y(s),y(r))+1.1,false)
  }
  pen.flush(b)
}
