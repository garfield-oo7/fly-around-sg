import type {Pt,RegionData,Road} from '../core/types';
import type {World} from '../core/world';
import {flight} from './street';
import {Pen,type V} from './pen';
import {tampinesOpenings} from './tampinesGreen';
import {hikeOpenings} from './bukitTimahHikes';
import {CANOPY} from './kentRidgeWalks';
import {IMBIAH} from './imbiahWalks';
import {BOTANIC} from './botanicWalks';
import {STEEL as LABRADOR,STEPS as LABRADOR_STEPS} from './labradorPaths';
import {along,box,clamp,dist,lerp,offsetLine,segDist} from '../core/geo';import {NET} from '../kit/estate';
/* Boardwalks: boards across bearers on slim posts, steel grating in the newer nature parks, and floating ones on the lakes.
   Which is which and how high they lie comes with the tile (`bk` and `y`, scripts/island/walks.py). Construction details come from reference photos. Only the tile that holds a piece draws it. */
export const WALK={boards:1,grating:2,floating:3,planks:4} as const;
/** Two mapped paths above Lower Peirce have no bridge tag. Their heights are metres
 * above sea level. The reservoir is at 15.5 m and the river below the weir at 0 m. */
export function lowerPeirce(d:RegionData,j:number,pen:Pen,foot:(x:number,z:number)=>number,w:World){
  const dam=j===-18,path=d.roads.find(r=>r.id===(dam?'w172505450':'w117041968'));
  if(!path)return;
  const r:Road={...path,bridge:true,pts:path.pts.slice()},roads=[r];
  if(dam){
    // Only the first paved segment follows the weir. Keep the end rail a step
    // beyond the mapped tip and leave the rest of the path on the bank.
    const [a,b]=path.pts,t=.45/dist(a,b),tip:Pt=[lerp(a[0],b[0],-t),lerp(a[1],b[1],-t)];
    r.pts=[tip,b];r.walk=WALK.planks;r.y=[15.9,15.9];
    roads.push({...path,pts:path.pts.slice(1)});
    // The solid downstream face reaches the river below the deck.
    pen.use('concrete',0x948a7c).beam([tip[0],15.85,tip[1]],[b[0],15.85,b[1]],r.width,16.5)
  }else{
    // Oncospermum bends 10 cm south of the seam. Use the next mapped point
    // for the joint angle but keep both ends within the tile's graded margin.
    r.walk=WALK.boards;r.y=r.pts.map(()=>16.2);
    const n=r.pts.length-1;
    const k=j===-20?n:0,p=r.pts[k],q=r.pts[k?n-1:1],next:Pt=k?[30.5,536.4]:[47.6,-43.4];
    r.pts[k]=[lerp(q[0],next[0],(p[1]-q[1])/(next[1]-q[1])),p[1]];
    if(j===-20)r.y[0]=17.3;
    else{
      // A crest a third of the way up the last leg clears both terrain grids.
      const a=r.pts[n-1],b=r.pts[n];
      r.pts.splice(n,0,[lerp(a[0],b[0],1/3),lerp(a[1],b[1],1/3)]);
      r.y.splice(n-1,2,16.95,18.4,18.2)
    }
  }
  const area={...d,roads};
  walks(area,pen,foot,w,laid(area,foot))
}
const FOOT=/^(footway|path|steps|pedestrian|cycleway|track|bridleway)$/;
const PLANK=.15,BAY=2.4,RAIL=1.1;
/** Rails, in metres: how finely an edge is read, the drops at which one starts and stops, how level a joining deck must be, how far down a joining path on land may lie, and below what there is only water. */const CELL=.2,HIGH=.75,LOW=.5,LEVEL=.75,STEP=1,WET=-.5;
/** Metres the boards keep above the ground as it is drawn, how finely the ground is read for that, how much of its shape may be smoothed away, how steeply a lifted stretch comes back down, and how far past its end a deck clears the kerb it leads over. */const CLEAR=.08,READ=.25,SLACK=.004,EASE=1/12,PAST=1;
const inside=(x:number,z:number)=>x>=0&&z>=0&&x<512&&z<512,hash=(x:number,z:number)=>Math.abs(Math.sin(x*12.9898+z*78.233)*43758.5453)%1;
const BOARD=[0x8d8271,0x85796a,0x958a79,0x7c7265,0x8a7d69],CAST=[0x9d988c,0x958f83,0xa5a094,0x8d887d,0x999386],STEEL=0x868b8c,POST=0x6c5f4f;
/** Walks people know by their look. `rail`: `mesh` is netting under a steel tube, `tubes` two thin steel tubes under a stout one, `bars` upright steel under a timber top, `slats` timber posts with two boards. `lean`: how far the rail stands out. */
interface Look{tones?:number[];rail?:'none'|'mesh'|'bars'|'slats'|'tubes';/** A rail even where it is no height to fall. */always?:boolean;/** A broad raised edge of steel left to rust. */rust?:number[];/** Metres across, where the map says less. */wide?:number;steel?:number;top?:number;lean?:number;/** Round concrete posts under a crosshead, this far apart. */piers?:number;pier?:number;/** Its end runs on into something built by hand. */on?:boolean;/** Boards fill the outside of a sharp turn. */corners?:boolean;/** Mapped ways whose steps are built by hand: the rail opens for them even over water. */gates?:string[]}
const RED=[0xc58378,0xbf7c71,0xcb8a7e,0xb9776c,0xc7867a],RUST=[0x75503d,0x6b4736,0x7d5640,0x633f30,0x775038,0x855a3c],DARK=[0x4d494a,0x464344,0x544f50,0x403d3e,0x4a4748],SAND=[0xaa9a80,0xa29278,0xb2a289,0x9b8b72,0xa7977d];
const RIFLE:Look={rail:'mesh',steel:0x8e938f,top:0xa27f58},JAWA:Look={tones:SAND,rail:'mesh',steel:0xb4b9bd,piers:4.4,pier:0x4a4742},LAKE:Look={tones:DARK,rail:'mesh',steel:0x9aa0a1,lean:.28,wide:2.6,piers:5.5,pier:0xa9a59a},RIS:Look={rail:'slats'};
const LOOK:Record<string,Look>={w722269765:{tones:RED,rail:'none',rust:RUST,wide:2.9},w266999623:{tones:[0x7d6a5f,0x755f56,0x867268,0x6d5a51,0x7a675d],rail:'tubes',steel:0xb4b8b6,lean:.2,always:true},w1052026594:LAKE,w1052026595:LAKE,w54725341:JAWA,w54725349:JAWA,w54725342:JAWA,w1113290847:RIFLE,w1113121896:RIFLE,w157967311:{rail:'bars',steel:0x47312d,top:0x9a8060},
  w121881927:CANOPY,
  ...BOTANIC,
  w117041968:{rail:'none'},w214331440:{on:true},
  w428880136:IMBIAH,w461380736:IMBIAH,
  /* Labrador: the Keppel Coastal Trail's boardwalk, and the shore walk to the jetty, which is built by hand (labradorPaths.ts). */w1481665362:{always:true},labradorturn:{rail:'none'},w499503921:{on:true,always:true},
  /* Hindhede Quarry's lookout: dark timber uprights below a broad top rail. */w692745817:{rail:'bars',steel:0x4a3529,top:0x6b5343,always:true},
  w149944557:RIS,w149944536:RIS,w149944542:RIS,w149944543:RIS,w149944630:RIS,w149944716:RIS,w375638845:{rail:'none'},w184304759:{rail:'bars',steel:0x9ea2a1,top:0x8d7a62,lean:.18},
  /* The Fullerton Pavilion's steps (areas/marinabay/west/quay.ts). */w184297026:{gates:['w251796136']},w414750004:{on:true},w547120308:{on:true},w1138039126:{on:true}};
const lookOf=(r:Road):Look=>LOOK[r.id.split('-')[0]]??{};
export const isWalk=(r:Road)=>!!r.walk&&!!r.bridge&&r.y?.length===r.pts.length&&r.pts.length>1&&FOOT.test(r.cls);
export const isPath=(r:Road)=>FOOT.test(r.cls)&&!r.tunnel&&r.pts.length>1;
/** `decks` come from `laid`, over the same `foot`. `made` are mapped decks someone built by hand: nothing is drawn for them, and rails still open where a walk meets one. */
export function walks(d:RegionData,pen:Pen,foot:(x:number,z:number)=>number,w:World,decks:Decks,made:Road[]=[]){
  const L=[...decks.keys()];if(!L.length)return;const roads=d.roads.filter(isPath);
  const paths=[...roads,...made].map(r=>{const q=decks.get(r),line=q?.line??r.pts;return{r,line,ys:q?.ys??(r.bridge?r.y:undefined),W:(q?.W??(r.width||2)/2)-.1,k:box(line)}});
  /** Another path really leads off here: a deck at this height, or a path on land that is a step down at most a metre out (`nx`, `nz`). A path drawn over water, or one that passes above or below, does not. */
  const joins=(self:Road,x:number,z:number,y:number,nx:number,nz:number)=>paths.some(({r,line,ys,W,k})=>r!==self&&!(self.id==='w1113121892'&&r.id==='w1113121897')&&x>k.x0-W&&x<k.x1+W&&z>k.z0-W&&z<k.z1+W&&covers(line,W,x,z)&&(ys?Math.abs(near(line,ys,x,z)-y)<LEVEL:!!lookOf(self).gates?.includes(r.id)||Math.abs(foot(x+nx,z+nz)-y)<STEP));
  /** A deck, or a path on land, goes on from this end. `ux`, `uz` point away from the walk. */
  const goesOn=(self:Road,[x,z]:Pt,y:number,ux:number,uz:number)=>paths.some(({r,line,ys,W})=>r!==self&&line.some((p,i)=>i>0&&segDist(x,z,line[i-1],p)<W+.4)&&(ys?Math.abs(near(line,ys,x,z)-y)<LEVEL:Math.max(foot(x,z),foot(x+ux*1.5,z+uz*1.5))>WET));
  for(const r of L){const K=lookOf(r),{line,ys,W,A,B}=decks.get(r)!,grate=r.walk===WALK.grating,afloat=r.walk===WALK.floating,cast=r.walk===WALK.planks,tones=K.tones??(cast?CAST:BOARD),lean=K.lean??0;
    if(r.id===LABRADOR_STEPS){const n=line.length-1;flight(pen,w,foot,line[n],line[0],foot(...line[n]),ys[0],W*2,false,LABRADOR);continue}
    /* For feet a walk slopes on to the ground where it ends right at the water, which they cannot stand within 35 cm of, and where it was lifted higher than a step. */
    const shore=(i:number,j:number):Pt[]=>{if(landingAt(r,roads,!!i)||(i?r.id==='w214331440':r.id==='w1113290848'))return [];const p=line[i],l=dist(line[j],p)||1,at=(m:number):Pt=>[p[0]+(p[0]-line[j][0])/l*m,p[1]+(p[1]-line[j][1])/l*m];return(foot(...at(-PAST/2))<WET||ys[i]-r.y![i&&r.y!.length-1]>.3)&&foot(...at(PAST))>WET?[at(PAST)]:[]},n=line.length-1,a=shore(0,1),b=shore(n,n-1);
    const steps=r.id==='w1144796282'&&dist(line[n],[319.5,150.99])<.01;
    // Stop the level landing at the top tread. A strip projects another
    // 30 cm past its end and would carry feet above the first two steps.
    if(steps){
      w.addStrip([...a,...line.slice(0,n)],W*2,[...a.map(p=>foot(...p)),...ys.slice(0,n)]);
      w.addSurface([A[n-1],A[n],B[n],B[n-1]],ys[n]);
      const bottom:Pt=[316,150.9];
      flight(pen,w,foot,bottom,line[n],foot(...bottom)+.14,ys[n],W*2,false)
    }else if(r.id==='w214331440')w.addStrip([...a,...line],W*2,[...a.map(p=>foot(...p)),...ys],.2);
    else w.addStrip([...a,...line,...b],W*2,[...a.map(p=>foot(...p)),...ys,...b.map(p=>foot(...p))],undefined,K.corners?'corners':undefined);
    for(let i=1;i<line.length;i++){const l=dist(line[i-1],line[i]);if(l<1e-7)continue;const P=(E:Pt[],t:number,h=0):V=>[lerp(E[i-1][0],E[i][0],t),lerp(ys[i-1],ys[i],t)+h,lerp(E[i-1][1],E[i][1],t)];
      const m=Math.max(1,Math.ceil(l/8));
      for(let c=0;c<m;c++){const t0=c/m,t1=(c+1)/m,q=P(line,(t0+t1)/2);if(!inside(q[0],q[2]))continue;const s=l/m;
        if(grate){pen.use('metal',0x6f7473,false);const n=Math.max(1,Math.round(s/1.2));for(let k=0;k<n;k++){const a=lerp(t0,t1,k/n),b=lerp(t0,t1,(k+.985)/n);pen.tint(k&1?0x6f7473:0x787d7b);pen.flat(P(A,a),P(B,a),P(B,b),P(A,b))}}
        else{pen.use('timber',BOARD[0],false);const n=Math.max(1,Math.round(s/PLANK));for(let k=0;k<n;k++){const a=lerp(t0,t1,k/n),b=lerp(t0,t1,(k+.93)/n),u=P(A,a);pen.tint(tones[(hash(u[0],u[2])*5)|0]);pen.flat(u,P(B,a),P(B,b),P(A,b))}}
        // The dark below shows between the boards, and closes the deck from underneath.
        pen.use(grate?'metal':'timber',grate?0x3d4140:0x2e2822);pen.flat(P(A,t0,-.045),P(B,t0,-.045),P(B,t1,-.045),P(A,t1,-.045));pen.quad(P(B,t0,-.05),P(A,t0,-.05),P(A,t1,-.05),P(B,t1,-.05));
        pen.tint(grate?STEEL:cast?0x8f897d:0x74695a);for(const[E,o]of[[A,-W],[B,W]] as [Pt[],number][]){const a=P(E,t0,-.01),b=P(E,t1,-.01);void o;pen.beam(a,b,.07,afloat?.16:.2)}
        if(K.rust){pen.use('concrete',K.rust[0],false);const n=Math.max(1,Math.round(s/.8));for(const[E,o]of[[A,-1],[B,1]] as [Pt[],number][])for(let k=0;k<n;k++){const a=P(E,lerp(t0,t1,k/n),.09),b=P(E,lerp(t0,t1,(k+1)/n),.09);pen.tint(K.rust[(hash(a[0]*o,a[2])*K.rust.length)|0]);pen.beam(a,b,.2,.36)}}
        if(afloat){pen.use('plastic',0x2b2f30,false);const n=Math.max(1,Math.round(s/3));for(let k=0;k<n;k++)for(const E of[A,B]){const a=P(E,lerp(t0,t1,(k+.12)/n),-.17),b=P(E,lerp(t0,t1,(k+.88)/n),-.17),c=P(line,lerp(t0,t1,(k+.5)/n));const e=(p:V):V=>[lerp(p[0],c[0],.12),p[1],lerp(p[2],c[2],.12)];pen.beam(e(a),e(b),.55,.42)}}}}
    // A board on edge closes each end: it lies proud of the ground it leads onto.
    pen.use(grate?'metal':'timber',grate?STEEL:cast?0x8f897d:0x74695a);for(const i of[0,line.length-1])if(inside(...line[i]))pen.beam([A[i][0],ys[i]-.01,A[i][1]],[B[i][0],ys[i]-.01,B[i][1]],.07,afloat?.16:.2);
    // Posts, and a rail wherever a fall would hurt: over water, or high above the ground.
    const edge=(E:Pt[],ey:number[],sd:number,always:boolean,open:Open)=>{const at=walker(E,ey),S:{s:number;rail:boolean}[]=[];for(const q of stretches(E,ey,sd,K.rail==='none'?'never':always?'always':'falls',foot,open)){const n=Math.max(1,Math.ceil((q.b-q.a)/BAY-.25));for(let k=0;k<n;k++)S.push({s:lerp(q.a,q.b,k/n),rail:q.rail});if(q.last)S.push({s:q.b,rail:false})}
      let last:{p:V;o:Pt}|null=null;S.forEach(({s,rail},i)=>{const e=at(s),{x,y,z}=e,q=last,tall=rail||!!S[i-1]?.rail,p:V=[x,y,z],o=out(E,e,lean*sd);last={p,o};
        if(inside(x,z)){const g=foot(x,z);if(K.piers){if(tall){pen.use('metal',K.steel??STEEL,false);pen.bar([x,y-.1,z],[o[0],y+RAIL,o[1]],.03,.03,4)}}
          else if(tall||!afloat){pen.use(grate||K.steel?'metal':'timber',K.steel??(grate?STEEL:POST));const f=afloat?y-.2:Math.min(g-.4,y-.3);pen.box(x,f,z,.09,y-f+(tall?RAIL:0),.09,e.h)}}
        if(!q||!S[i-1].rail||!inside((x+q.p[0])/2,(z+q.p[2])/2))return;const up=(v:V,h:number):V=>[v[0],v[1]+h,v[2]];
        if(K.rail)fence(pen,K,q.p,p,q.o,o,up);else{pen.use(grate?'metal':'timber',grate?STEEL:0x7d6f5c);pen.beam(up(q.p,RAIL+.02),up(p,RAIL+.02),.1,.05);pen.use('metal',0x9a9e9d,false);for(const h of[.25,.52,.8])pen.bar(up(q.p,h),up(p,h),.012,.012,3)}
        w.addWall([q.p[0],q.p[2]],[x,z],Math.min(q.p[1],y)-.2,Math.max(q.p[1],y)+RAIL,false)})};
    for(const[E,sd]of[[A,-1],[B,1]] as [Pt[],number][])edge(E,ys,sd,afloat||!!K.always,(...p)=>joins(r,...p));
    // At the covered steps both decks terminate at the bend. Close the
    // outside corner between their two rail tips with a metal landing.
    if(r.id==='w1303749521'){
      const host=landingAt(r,roads);
      if(host&&dist(host.pts[host.pts.length-1],line[0])<.01){
        const end=offsetLine(host.pts,(host.width+.6)/2-.12),p=end[end.length-1],y=ys[0];
        const corner=[line[0],B[0],p],top=([x,z]:Pt):V=>[x,y,z];
        pen.use('metal',STEEL).tri(top(line[0]),top(B[0]),top(p));
        const under=([x,z]:Pt):V=>[x,y-.05,z];
        pen.tri(under(line[0]),under(B[0]),under(p),true);
        pen.beam(under(B[0]),under(p),.07,.16);
        w.addSurface(corner,y);
        edge([B[0],p],[y,y],1,true,()=>false)
      }
    }
    // And one across an end that leads nowhere.
    if(K.rail!=='none'&&!afloat&&!K.on)for(const[i,j,sd]of[[0,1,1],[line.length-1,line.length-2,-1]]){const p=line[i],y=ys[i],l=dist(line[j],p)||1,ux=(p[0]-line[j][0])/l,uz=(p[1]-line[j][1])/l;if(inside(...p)&&y-foot(...p)>HIGH&&!goesOn(r,p,y,ux,uz))edge([A[i],B[i]],[y,y],sd,true,()=>false)}
    if(K.piers)for(const s of along(line,K.piers,K.piers/2)){if(!inside(s.x,s.z))continue;const y=near(line,ys,s.x,s.z),g=foot(s.x,s.z),ux=Math.cos(s.h),uz=Math.sin(s.h);if(y-g<.5)continue;pen.use('concrete',K.pier??0x8f897d);pen.box(s.x,y-.42,s.z,W*2-.1,.22,.3,s.h);for(const e of[-1,1])pen.pole(s.x+ux*e*W*.62,g-1.2,s.z+uz*e*W*.62,y-.4-g+1.2,.14,.14,8)}}}
type Open=(x:number,z:number,y:number,nx:number,nz:number)=>boolean;
/** Does a path of half width W, cut off square at both ends, cover this point? One that only carries straight on from a walk's end does not reach back over its sides. */
const covers=(line:Pt[],W:number,x:number,z:number)=>line.some((b,i)=>{if(!i)return false;const a=line[i-1],l=dist(a,b);if(l<.01||segDist(x,z,a,b)>=W)return false;const u=((x-a[0])*(b[0]-a[0])+(z-a[1])*(b[1]-a[1]))/l;return(i>1||u>-.35)&&(i<line.length-1||u<l+.35)});
/** The point `s` metres along an edge, with its height and heading. On a tile's border to the last digit, so that exactly one tile owns the post there. */
function walker(E:Pt[],ys:number[]){const D=[0];for(let i=1;i<E.length;i++)D.push(D[i-1]+dist(E[i-1],E[i]));const r=(v:number)=>Math.round(v*1e4)/1e4;return(s:number)=>{let i=1;while(i<E.length-1&&(D[i]<s||D[i]===D[i-1]))i++;const a=E[i-1],b=E[i],t=clamp((s-D[i-1])/(D[i]-D[i-1]||1),0,1);return{x:r(lerp(a[0],b[0],t)),z:r(lerp(a[1],b[1],t)),y:lerp(ys[i-1],ys[i],t),h:Math.atan2(b[0]-a[0],a[1]-b[1])}}}
/** Cuts the edge of a deck into stretches with a rail and without. They end exactly at an opening, at a sharp corner or hump, and at the tile's border, where the next tile takes over from the same point.
    A rail runs while the drop is over 50 cm, if it gets over 75 somewhere on the way: read from either end this gives the same rail, so neighbours agree and none flickers on uneven ground. */
function stretches(E:Pt[],ys:number[],sd:number,mode:'never'|'falls'|'always',foot:(x:number,z:number)=>number,open:Open){
  interface Cell{a:number;b:number;at:Parameters<Open>;drop:number;rail:boolean}const C:Cell[]=[],cuts:number[]=[];let d=0;
  for(let i=1;i<E.length;i++){const p=E[i-1],q=E[i],l=dist(p,q);if(l<1e-6)continue;const ux=(q[0]-p[0])/l,uz=(q[1]-p[1])/l,n=Math.ceil(l/CELL),c=E[i+1];
    for(const k of[0,1])for(const e of[0,512])if(p[k]<e!==q[k]<e)cuts.push(d+l*(e-p[k])/(q[k]-p[k]));if(c){const m=dist(q,c)||1;if(((c[0]-q[0])*ux+(c[1]-q[1])*uz)/m<.8||Math.abs((ys[i+1]-ys[i])/m-(ys[i]-ys[i-1])/l)>.2)cuts.push(d+l)}
    for(let k=0;k<n;k++){const t=(k+.5)/n,x=lerp(p[0],q[0],t),z=lerp(p[1],q[1],t),y=lerp(ys[i-1],ys[i],t);C.push({a:d+l*k/n,b:d+l*(k+1)/n,at:[x,z,y,-uz*sd,ux*sd],drop:y-foot(x,z),rail:mode==='always'})}d+=l}
  /** Neighbouring cells that answer alike. */const runs=(f:(c:Cell)=>boolean)=>{const o:{v:boolean;c:Cell[];mid:boolean;l:number}[]=[];C.forEach((c,i)=>{const v=f(c),q=o[o.length-1];if(q?.v===v)q.c.push(c);else o.push({v,c:[c],mid:i>0,l:0})});if(o.length)o[o.length-1].mid=false;for(const q of o)q.l=q.c[q.c.length-1].b-q.c[0].a;return o};
  const set=(c:Cell[],v:boolean)=>c.forEach(q=>{q.rail=v}),most=(c:Cell[])=>Math.max(...c.map(q=>q.drop));
  if(mode==='falls'){for(const q of runs(c=>c.drop>LOW))if(q.v&&most(q.c)>HIGH)set(q.c,true);
    // No short gap over a dip that is nearly deep enough, and no lone post or two where it is only just.
    for(const q of runs(c=>c.rail))if(!q.v&&q.mid&&q.l<4&&q.c.every(c=>c.drop>LOW/2))set(q.c,true);for(const q of runs(c=>c.rail))if(q.v&&q.mid&&q.l<BAY&&most(q.c)<=1)set(q.c,false)}
  for(const c of C)if(c.rail&&open(...c.at))c.rail=false;
  const o:{a:number;b:number;rail:boolean;last:boolean}[]=[];cuts.sort((a,b)=>a-b);for(const q of runs(c=>c.rail)){let a=q.c[0].a;const b=q.c[q.c.length-1].b;for(const e of[...cuts.filter(e=>e>a+.01&&e<b-.01),b]){o.push({a,b:e,rail:q.v,last:false});a=e}}if(o.length)o[o.length-1].last=true;return o}
/** A point beside a rail's foot, `o` metres to the right of the way. */
function out(E:Pt[],s:{x:number;z:number},o:number):Pt{if(!o)return[s.x,s.z];let D=1e9,n:Pt=[0,0];for(let i=1;i<E.length;i++){const a=E[i-1],b=E[i],q=segDist(s.x,s.z,a,b);if(q<D){const l=dist(a,b);if(l<.01)continue;D=q;n=[-(b[1]-a[1])/l,(b[0]-a[0])/l]}}return[s.x+n[0]*o,s.z+n[1]*o]}
/** One bay of a rail of its own kind, from q to p. `a` and `b` are where its top stands. */
function fence(pen:Pen,K:Look,q:V,p:V,a:Pt,b:Pt,up:(v:V,h:number)=>V){const T0:V=[a[0],q[1]+RAIL,a[1]],T1:V=[b[0],p[1]+RAIL,b[1]],at=(t:number,h:number):V=>[lerp(lerp(q[0],T0[0],h),lerp(p[0],T1[0],h),t),lerp(q[1],p[1],t)+RAIL*h,lerp(lerp(q[2],T0[2],h),lerp(p[2],T1[2],h),t)],S=K.steel??STEEL;
  if(K.rail==='slats'){pen.use('timber',0x7a6753,false);pen.beam(up(q,RAIL-.05),up(p,RAIL-.05),.04,.16);pen.beam(up(q,.55),up(p,.55),.04,.16);pen.use('metal',0x8d9190,false);for(const h of[.25,.8])pen.bar(up(q,h),up(p,h),.01,.01,3);return}
  if(K.top!==undefined){pen.use('timber',K.top,false);pen.beam(T0,T1,.14,.05)}else{pen.use('metal',S,false);pen.bar(T0,T1,.035,.035,6)}
  pen.use('metal',S,false);const L=Math.hypot(p[0]-q[0],p[2]-q[2]);pen.bar(at(0,.08),at(1,.08),.014,.014,3);if(K.rail==='bars'){const n=Math.max(1,Math.round(L/.16));for(let i=1;i<n;i++)pen.bar(at(i/n,.08),at(i/n,1),.009,.009,3);return}
  if(K.rail==='tubes'){for(const h of[.36,.66])pen.bar(at(0,h),at(1,h),.018,.018,4);return}
  // Netting, in the same wire as a court's fence.
  pen.bar(at(0,.9),at(1,.9),.012,.012,3);pen.use(NET,S,false);pen.quad(at(0,.08),at(1,.08),at(1,.9),at(0,.9))}
/** A deck ready to build: its line, the heights along it, half its width and its two edges. */
export interface Deck{line:Pt[];ys:number[];W:number;A:Pt[];B:Pt[]}
export type Decks=Map<Road,Deck>;
/** Every boardwalk where it lies in the game. The map's heights rest on the raw survey, in steps of 10 cm; the ground here is graded and drawn in triangles of 8 m, so on land
    the two met or crossed. Lifts the boards clear of the ground under their whole width, and eases them back down beside it. `foot` is the ground as drawn, under `WET` over any water. */
export function laid(d:RegionData,foot:(x:number,z:number)=>number):Decks{
  const roads=d.roads.filter(isPath);
  const decks:Decks=new Map(d.roads.filter(isWalk).map(r=>[r,clear(drawn(r,roads),foot)]));
  grade(decks,roads);return decks
}
function grade(decks:Decks,roads:Road[]){
  for(const [r,q] of decks){
    if(!landings[r.id])continue;
    // Both ends of the floating pontoon meet higher walks. Follow the
    // surveyed node on each host and taper the lift along the spur.
    for(const end of [0,q.line.length-1]){
      const host=landingAt(r,roads,!!end);if(!host)continue;
      const p=q.line[end],h=decks.get(host);
      const rise=near(h?.line??host.pts,h?.ys??host.y!,...p)-q.ys[end];
      if(rise<=0)continue;
      let lift=rise;
      const step=end?-1:1;
      for(let k=end;k>=0&&k<q.line.length&&lift>0;k+=step){
        q.ys[k]+=lift;
        if(q.line[k+step])lift-=dist(q.line[k],q.line[k+step])*EASE
      }
    }
  }
}
// Public pedestrian connections in the source map. Match the actual node too,
// since a tile can hold multiple clipped pieces of a single bridge.
const landings:Record<string,[string,string?]>={
  w98754556:['w546894347'],w414750004:['w98746427'],w1364036126:['w1364036127'],
  w1303749521:['w1303749523'],w54725342:['w168301766','w54725341']
};
function landingAt(r:Road,roads:Road[],last=false){
  const id=landings[r.id]?.[last?1:0],tip=r.pts[last?r.pts.length-1:0];
  return id?roads.find(h=>h.id===id&&h.bridge&&h.y&&h.pts.some(p=>dist(p,tip)<.01)):undefined
}
// Paths that turn across the end posts of low bridges.
const landingPaths:Record<string,string[]>={
  // The grating from the Rifle Range visitor pavilion joins both arms at grade.
  // Two paths also join this bridge between its ends, on the way from Hindhede Link.
  w1113121890:['w1113290848','w1113122371','w1113121893'],
  // The short boardwalk starts on Senapang Trail, which goes on past it.
  w1113290849:['w1113290848','w38773504'],
  w883092126:['w882649590','w883091217'],
  w883092129:['w883091215','w882649590'],
  w1392109611:['w1454188442'],
  // The Punggol Waterway path runs past the end of this footbridge, and a footpath leaves from the same corner.
  w534644338:['w163788986','w1098244805'],
  // Paths that leave the end of a bridge at a sharp angle, across the last metres of its rail: Punggol Park Connector at its first bridge and
  // at Sengkang Riverside, Seletar West Park Connector, and the bridge of East Coast Park at both ends.
  w164025104:['w597147706'],w599247598:['w847928499'],w1098213739:['w882204623'],w1477357741:['w881970261','w881970260'],
  w865274881:['w435011683','w1464567163']
};
// Only the mouth of the spur cuts the footbridge rail. Walk-to-walk
// openings already follow the laid deck heights in walks().
export function walkOpenings(decks:Decks,roads:Road[]){
  const openings=new Map<Road,Pt[][]>();
  for(const r of roads){
    // At Lower Seletar the jetty starts on the centreline of the shared
    // promenade. Stop both handrails at the edge of its paving.
    if(r.id==='w228920970'){
      const path=roads.find(p=>p.id==='w278106243');
      if(path&&path.pts.some(p=>dist(p,r.pts[0])<.15)){
        const half=path.width/2;
        openings.set(r,[[...offsetLine(path.pts,half),...offsetLine(path.pts,-half).reverse()]])
      }
    }
    // Open just the inside rail at the Ulu Pandan cycleway hairpin.
    if(r.id==='w161021657'&&r.pts[0][1]===16.8)
      openings.set(r,[[[294.4,17.8],[295.5,15.7],[297.4,16.7],[296.3,18.8]]]);
    if(r.id==='w734036084')openings.set(r,[[[167,153],[169,153],[169,155],[167,155]]]);
    if(r.id==='w1329870601')openings.set(r,[[[87.9,237.4],[94,234.3],[94,236.4],[98,238.8],[88,241.3]]]);
    // Liane Road's boardwalk is mapped to the middle of Maranta Avenue. Its rails stop at the kerb.
    if(r.id==='w47248784')openings.set(r,roads.filter(p=>p.id==='w47248794'||p.id==='w47248802'||p.id==='w646477951')
      .map(p=>[...offsetLine(p.pts,p.width/2+.1),...offsetLine(p.pts,-p.width/2-.1).reverse()]));
    // Leave the path junctions open at the ends of the Bukit Batok bridges.
    // Along Avenue 5 the road parapet also protects the sidewalk.
    const paths=r.id==='w741470796'?['w543743982','w812929139','w812929138','w902917093']:
      r.id==='w504131930'?['w504131929','w901035865']:
      r.id==='w543315303'?['w387148264']:r.id==='w899817350'?['w543315303']:null;
    if(!paths)continue;
    const gaps:Pt[][]=[],half=r.id==='w899817350'?4.4:1.15;
    for(const p of roads)if(paths.includes(p.id))
      gaps.push([...offsetLine(p.pts,half),...offsetLine(p.pts,-half).reverse()]);
    openings.set(r,gaps)
  }
  // Signalised crossing w1436429852 meets the slip road at (390.4,392.8).
  // Open both parapets across the crossing and keep its rails out of traffic.
  const crossing=roads.find(r=>r.id==='w1436429852');
  if(crossing){
    const ramp=roads.find(r=>r.id==='w1225837286');
    if(ramp&&ramp.pts[8]?.[0]===390.4&&ramp.pts[8][1]===392.8){
      const strip=(line:Pt[],w:number)=>[...offsetLine(line,w),...offsetLine(line,-w).reverse()];
      // Trimming the bent centreline shifts the offset ends towards the
      // inside of the bend. Fit each mouth to the adjoining guard ends.
      openings.set(ramp,[strip(crossing.pts.slice(0,2),1.85),strip(crossing.pts.slice(1,3),1)]);
      openings.set(crossing,[strip(ramp.pts.slice(7,10),4.15)]);
    }
  }
  // On International Road the concrete parapets separate traffic from the
  // walks. Omit only the inner sidewalk rails that would run in the lanes.
  for(const r of roads)if(r.id==='w905298949'||r.id==='w766639833')
    openings.set(r,[[[86,384.7],[114,384.7],[114,400.5],[86,400.5]]]);
  for(const [r,{line,A,B}] of decks){
    const host=landingAt(r,roads);if(!host||isWalk(host))continue;
    let i=1;while(i<line.length-1&&dist(line[0],line[i])<4)i++;
    openings.set(host,[[...A.slice(0,i+1),...B.slice(0,i+1).reverse()]])
  }
  // Cut only the width of the path at the shared node.
  for(const r of roads){
    const paths=landingPaths[r.id];if(!paths||!r.bridge)continue;
    const cuts=openings.get(r)??[];
    for(const path of roads){
      if(!paths.includes(path.id)||path.pts.length<2)continue;
      for(const tip of r.pts){
        const i=path.pts.findIndex(p=>dist(p,tip)<.01);
        if(i<0)continue;
        const line=path.pts.slice(Math.max(0,i-1),i+2),w=path.width/2;
        cuts.push([...offsetLine(line,w),...offsetLine(line,-w).reverse()])
      }
    }
    if(cuts.length)openings.set(r,cuts)
  }
  // Jalan Kayu over the Tampines Expressway. The road is mapped so wide that
  // its parapet runs down the footbridge, which has a rail on each side.
  {
    const walk=roads.find(r=>r.id==='w882203399'&&r.bridge),road=roads.find(r=>r.id==='w828010023'&&r.bridge);
    if(walk&&road)openings.set(road,[...(openings.get(road)??[]),[...offsetLine(walk.pts,1.85),...offsetLine(walk.pts,-1.85).reverse()]])
  }
  tampinesOpenings(roads,openings);
  hikeOpenings(roads,openings);
  // Open only the side where the cycleway turns or the stairs meet the path.
  for(const r of roads){
    if(r.id==='w1319212874')openings.set(r,[[[114.4,177.45],[115.35,176.46],[117.25,178.25],[116.3,179.24]]]);
    if(r.id==='w866502719')openings.set(r,[[[253,103.8],[255,102.9],[257,105.5],[254,107]]]);
    if(r.id==='w641798950')openings.set(r,[[[428,210],[431,211],[431,214],[428.7,213]],[[417,219],[421,219],[420,222],[417,222]]]);
    // The northern return meets the Balestier footpath before the tile line.
    if(r.id==='w1039624263'&&r.pts[0]?.[1]===8.2)
      openings.set(r,[...(openings.get(r)??[]),[[61.35,1.15],[63.6,-.5],[66.2,3.7],[64.3,4.8]]]);
    // The bank footpath ends at the side of the deck, just inside its rail.
    if(r.id==='w1466144247')
      openings.set(r,[[[441,348.1],[442.9,346.6],[444.4,348.8],[442.6,350.4]]])
  }
  return openings
}
function clear({line,ys,W}:ReturnType<typeof drawn>,foot:(x:number,z:number)=>number):Deck{
  const A=offsetLine(line,-W),B=offsetLine(line,W),n=Math.ceil(2*W/READ),mix=(a:Pt,b:Pt,t:number):Pt=>[lerp(a[0],b[0],t),lerp(a[1],b[1],t)],high=(a:Pt,b:Pt)=>{let g=-1e9;for(let k=0;k<=n;k++)g=Math.max(g,foot(...mix(a,b,k/n)));return g};
  /** The ground just past an end. */const past=(i:number,j:number)=>{const k=READ/(dist(line[i],line[j])||1),ux=(line[i][0]-line[j][0])*k,uz=(line[i][1]-line[j][1])*k;return high([A[i][0]+ux,A[i][1]+uz],[B[i][0]+ux,B[i][1]+uz])};
  const S=[{i:0,t:1,y:ys[0],g:high(A[0],B[0]),d:0}],ends=[0];for(let i=1;i<line.length;i++){const a=line[i-1],b=line[i],l=dist(a,b),/* A point on the tile's border too: the next tile takes over there, whatever else either of them adds. */cuts=[0,1];
    // A vertex exactly on the boundary is already sampled. At a tile
    // corner the two axes can also produce the same intersection.
    for(const e of [0,1])for(const v of [0,512]){
      if(a[e]===b[e])continue;
      const t=(v-a[e])/(b[e]-a[e]);
      if(t>0&&t<1&&!cuts.some(q=>Math.abs(q-t)*l<1e-6))cuts.push(t)
    }
    cuts.sort((p,q)=>p-q);
    for(let c=1;c<cuts.length;c++){const u=cuts[c-1],v=cuts[c],m=Math.max(1,Math.ceil(l*(v-u)/READ));for(let k=1;k<=m;k++){const t=lerp(u,v,k/m);S.push({i,t,d:l*(v-u)/m,y:lerp(ys[i-1],ys[i],t),g:high(mix(A[i-1],A[i],t),mix(B[i-1],B[i],t))})}ends.push(S.length-1)}}
  /* The bank has a kerb and a wall, so the last boards before it are as high as those on it. */
  const g=[past(0,1),...S.map(s=>s.g),past(line.length-1,line.length-2)],h=S.map((s,k)=>Math.max(s.y,(s.g<WET?Math.max(g[k],g[k+2]):s.g)+CLEAR));
  /* Down again beside a lifted stretch: with the walk where it falls, level at most where it climbs. */const ease=(k:number,o:number,d:number)=>{h[k]=Math.max(h[k],h[o]-d*EASE+Math.min(0,S[k].y-S[o].y))};for(let k=1;k<S.length;k++)ease(k,k-1,S[k].d);for(let k=S.length-2;k>=0;k--)ease(k,k+1,S[k+1].d);
  const o:Deck={line:[],ys:[],W,A:[],B:[]},put=(k:number)=>{const{i,t}=S[k],a=Math.max(0,i-1);o.line.push(mix(line[a],line[i],t));o.A.push(mix(A[a],A[i],t));o.B.push(mix(B[a],B[i],t));o.ys.push(h[k])};
  /** The fewest points between two that keep the shape of the heights. */const fit=(a:number,b:number)=>{let far=SLACK,at=0;for(let k=a+1;k<b;k++){const e=Math.abs(h[k]-lerp(h[a],h[b],(k-a)/(b-a)));if(e>far){far=e;at=k}}if(!at)return;fit(a,at);put(at);fit(at,b)};
  put(0);for(let i=1;i<ends.length;i++){fit(ends[i-1],ends[i]);put(ends[i])}return o}
/** How high a deck lies here, or just before here where one ends, if that is between `lo` and `hi`. For the quays, which open their kerb for it. */
export function over(decks:Decks,approaches:Pick<Deck,'line'|'ys'|'W'>[]=[]):(x:number,z:number,lo:number,hi:number)=>number|undefined{const S=[...decks.values(),...approaches].flatMap(({line,ys,W})=>line.slice(1).map((b,i)=>{const a=line[i],l=dist(a,b)||1,n=line.length-2;return{a,l,ux:(b[0]-a[0])/l,uz:(b[1]-a[1])/l,y0:ys[i],y1:ys[i+1],W:W+.15,from:i?0:-PAST,to:i<n?l:l+PAST}}))/* The map repeats a point here and there. */.filter(s=>s.ux||s.uz);
  return(x,z,lo,hi)=>{let low:number|undefined;for(const s of S){const dx=x-s.a[0],dz=z-s.a[1],u=dx*s.ux+dz*s.uz;if(u<s.from||u>s.to||Math.abs(dx*s.uz-dz*s.ux)>s.W)continue;const y=lerp(s.y0,s.y1,clamp(u/s.l,0,1));if(y>lo&&y<hi&&!(low!<=y))low=y}return low}}
/** The deck as the map has it: its line, the heights along it and half its width. */
export function drawn(r:Road,paths:Road[]){
  const self=r,p=r.pts,y=r.y!,last=p.length-1;
  // Hold the grating just above the wood until it clears the junction.
  if(r.id==='w1113290848'&&dist(p[0],[114.1,189.6])<.01)
    r={...r,pts:[p[0],[114.72,187.91],...p.slice(1)],y:[33.02,33.02,32.42,31.62,30.7,...y.slice(4)]};
  // Both copies include the short link to the foot of the mapped steps.
  if(r.id==='w993261929')return{line:[[421.3,p[0][1]-.1] as Pt,...p],ys:[32.7,...y],W:r.width/2};
  // Turn on a level landing before descending the concrete footway.
  if(r.id==='w1144796282'&&dist(p[last],[320,151])<.01)
    return{line:[...p,[319.5,150.99] as Pt],ys:[...y.slice(0,last),20.45,20.45],W:r.width/2};
  // Continue Chemperai along Lornie until the bank is dry.
  if(r.id==='w1137817429'&&dist(p[0],[144.5,362.4])<.01)
    r={...r,pts:[[144.62,366.4],...p],y:[14.69,14.7,15.5,16.3,17.1,...y.slice(4)]};
  // Jalan Kolam Ayer. Meet the surveyed slab inside its parapet,
  // above the carriageway and below the roof. Keep the last metre level.
  if(r.id==='w214331440'&&dist(p[last],[432.7,393.2])<.01){
    const line:Pt[]=[...p.slice(0,last),[433.98,394.32],[433.05,393.5]];
    const ys=[0];
    for(let i=1;i<line.length-1;i++)ys.push(ys[i-1]+dist(line[i-1],line[i]));
    const run=ys[last],top=11.24;
    for(let i=0;i<=last;i++)ys[i]=lerp(y[0],top,ys[i]/run);
    ys.push(top);
    return{...rounded({...r,pts:line,y:ys},q=>q===line[last]),W:r.width/2}
  }
  // Rounding would move the deck off the mapped corners of this metre-wide trail.
  if(r.id==='w117041968')return{line:r.pts,ys:r.y!,W:r.width/2};
  return{...rounded(r,p=>paths.some(q=>q!==self&&q.pts.some(o=>dist(o,p)<.4))),W:clamp(lookOf(r).wide??(r.width||1.8),1.5,4)/2}}
/** The map gives a curve as a few straight pieces. Rounds each gentle corner on both sides of its point, so that the deck and its rails run in one sweep. Sharp turns are built that way and stay, and so do
    points where another path joins. Looks no further than the next point, so neighbouring tiles agree. */
function rounded(r:Road,joined:(p:Pt)=>boolean){
  const p=r.pts,y=r.y!,line:Pt[]=[p[0]],ys=[y[0]];
  // Two bends can each take half of the same straight. Keep their common
  // midpoint once, so offsetLine always has two nonzero tangents at a join.
  const add=(q:Pt,h:number)=>{
    if(dist(q,line[line.length-1])<1e-6&&Math.abs(h-ys[ys.length-1])<1e-6)return;
    line.push(q);ys.push(h)
  };
  for(let i=1;i<p.length-1;i++){
    const a=p[i-1],b=p[i],c=p[i+1],l=dist(a,b),m=dist(b,c);
    const t=Math.acos(clamp(((b[0]-a[0])*(c[0]-b[0])+(b[1]-a[1])*(c[1]-b[1]))/(l*m||1),-1,1));
    const d=Math.min(5,l/2,m/2);
    if(t<.08||t>1.3||d<.3||joined(b)){add(b,y[i]);continue}
    const e=d/l,f=d/m,n=Math.min(6,Math.ceil(t/.14));
    for(let k=0;k<=n;k++){
      const q=k/n,A=(1-q)*(1-q)*e,C=q*q*f;
      const mix=(a:number,b:number,c:number)=>b+(a-b)*A+(c-b)*C;
      add([mix(a[0],b[0],c[0]),mix(a[1],b[1],c[1])],mix(y[i-1],y[i],y[i+1]))
    }
  }
  add(p[p.length-1],y[y.length-1]);
  return{line,ys}
}
function near(line:Pt[],ys:number[],x:number,z:number){let D=1e9,y=ys[0];for(let i=1;i<line.length;i++){const a=line[i-1],b=line[i],q=segDist(x,z,a,b);if(q<D){D=q;const l=dist(a,b)||1;y=lerp(ys[i-1],ys[i],clamp(((x-a[0])*(b[0]-a[0])+(z-a[1])*(b[1]-a[1]))/l/l,0,1))}}return y}
