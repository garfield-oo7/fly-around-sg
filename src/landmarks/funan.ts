import {Site,curtain,panel,shell,clip,lin,type Ctx,type Mat,type Model,type Pane,type Pt,type V3} from './util';import {livingWall} from '../kit/livingwall';import {area,box,centroid,inPoly} from '../core/geo';
// Funan (107 North Bridge Road; Woods Bagot and RSP, 2019), in its own frame: +x faces North Bridge Road, -z Coleman Street, -x Hill Street.
// Every ring here runs as the map gives it, so that the street lies on the right of each side.
const H=.5317,CU=[0x9e7453,0xb38964,0x8a6247,0xa97e5a],DK=0x34383c,BR=0x3b322b,CH=0xc3a780,LC=0xcbc5ba,TC=[0xa95a3d,0xc07a4b,0x8f6a45],WOOD=0x9a7350,GREEN=[0x55722f,0x6d8a3a,0x3f5f2a,0x7f9447];
/** Moves a ring, or an open line, `d` metres towards the street with mitred corners. */
const off=(l:Pt[],d:number,open=false):Pt[]=>l.map((q,i)=>{const n=l.length,N=(a:Pt,b:Pt):Pt=>{const w=Math.hypot(b[0]-a[0],b[1]-a[1])||1;return[-(b[1]-a[1])/w,(b[0]-a[0])/w]},u=open&&!i?null:N(l[(i+n-1)%n],q),v=open&&i===n-1?null:N(q,l[(i+1)%n]),a=u??v!,b=v??u!,k=d/Math.max(.35,1+a[0]*b[0]+a[1]*b[1]);return[q[0]+(a[0]+b[0])*k,q[1]+(a[1]+b[1])*k]});
/** One straight side of the building: `u` along it, `o` out towards the street. */
function side(a:Pt,b:Pt){const L=Math.hypot(b[0]-a[0],b[1]-a[1]),t:Pt=[(b[0]-a[0])/L,(b[1]-a[1])/L],n:Pt=[-t[1],t[0]],at=(u:number,o=0):Pt=>[a[0]+t[0]*u+n[0]*o,a[1]+t[1]*u+n[1]*o];
  return{L,at,/** Heading for lettering. */h:Math.atan2(n[0],-n[1]),
    box(M:Model,u0:number,u1:number,y0:number,y1:number,o0:number,o1:number,m:Mat,c:number,pane?:Pane,skip?:'x'|'y'){const p=at((u0+u1)/2,(o0+o1)/2);M.box(u1-u0,y1-y0,o1-o0,m,c,{x:p[0],y:y0,z:p[1],ry:Math.atan2(-t[1],t[0]),pane,skip})},
    sheet(M:Model,u0:number,u1:number,y0:number,y1:number,o:number,m:Mat,c:number,pane?:Pane){M.wall([at(u0,o),at(u1,o)],y0,y1,m,c,pane,{open:true})}}}
type Side=ReturnType<typeof side>;
const sides=(l:Pt[])=>l.map((p,i)=>side(p,l[(i+1)%l.length]));
/** Flat strip between two offsets of a line: the top or the underside of a ledge. */
const ledge=(M:Model,l:Pt[],o0:number,o1:number,y:number,c:number,open=false)=>M.wall(off(l,o0,open),y,y,panel,c,[60,60,0,0],{open,top:off(l,o1,open)});
/** A band that stands off the wall behind it, closed above and below. */
const band=(M:Model,l:Pt[],y0:number,y1:number,o0:number,o1:number,c:number,pane:Pane,open=false,lips:Model=M)=>{M.wall(off(l,o1,open),y0,y1,panel,c,pane,{open});ledge(lips,l,o0,o1,y0,c,open);ledge(lips,l,o0,o1,y1,c,open)};

export function funan(c:Ctx){const s=new Site(c,-668,-706,H,900,2.5),Y=s.y,A=s.all,N=s.near,F=s.far,rnd=c.rand(107);
  const up=s.poly('w699175602'),base=s.poly('w699175605');// the hanging shopping floors, and the ground they stand on
  // The street side of the shopping floors, from Hill Street's end of the south passage round to the service lane; the last side leans on lyf.
  const line=[...up.slice(12),...up.slice(0,4),...up.slice(5,12)],[,,S,,N0,NG,N1,E1,END,LANE]=line.slice(0,-1).map((p,i)=>side(p,line[i+1]));
  ground(s,base);corner(s,up);

  // ---- Shopping floors, 10.5 to 22.5 m: folded copper between ribbons of glass, dark at the foot and the brow.
  {const g=off(up,-.35),y=(v:number)=>Y+v;A.prism(g,y(10.25),y(10.45),'timber',WOOD);
    band(A,line,y(10.4),y(11.5),-.75,0,DK,[3,1.1,.12,0],true);
    for(const[a,b]of[[13.9,15.1],[17.7,18.9]]){A.wall(off(line,-.7,true),y(a),y(b),curtain,0x3a3a36,[1.6,1.2,.65,a],{open:true});ledge(A,line,-.75,-.05,y(a),BR,true);ledge(A,line,-.75,-.05,y(b),BR,true)}
    for(const[a,b]of[[11.5,13.9],[15.1,17.7],[18.9,21.5]]){F.wall(off(line,-.25,true),y(a),y(b),panel,CU[0],[3.2,b-a,.2,0],{open:true});
      // Folds of 1.6 m, each fold in one of four tones, so the wall changes as you walk past.
      const inn=off(line,-.45,true);let k=0;for(let i=0;i+1<line.length;i++){const e=side(line[i],line[i+1]),n=Math.max(1,Math.round(e.L/1.6))*2;for(let q=0;q<n;q++){const P=(j:number):Pt=>j===0?inn[i]:j===n?inn[i+1]:e.at(e.L*j/n,j%2?-.1:-.45);N.wall([P(q),P(q+1)],y(a),y(b),panel,CU[(k*7+(k>>2)*3+Math.floor(a))%4],[60,60,.13,0],{open:true});if(q%2)k++}}}
    band(A,line,y(21.5),y(23.6),-.75,0,DK,[3,2.1,.1,0],true);A.wall(off(line,-.76,true),y(22.4),y(23.6),panel,DK,[3,1.2,.05,0],{open:true})}

  // ---- Features on those walls.
  const frame=(e:Side,u0:number,u1:number,y0:number,y1:number,o1:number,w=.4)=>{e.box(A,u0,u1,Y+y0,Y+y0+w,-.3,o1,panel,DK,[4,4,.05,0]);e.box(A,u0,u1,Y+y1-w,Y+y1,-.3,o1,panel,DK,[4,4,.05,0]);for(const u of[u0,u1-w])e.box(A,u,u+w,Y+y0+w,Y+y1-w,-.3,o1-.02,panel,DK,[4,4,.05,0],'y')};
  const bay=(e:Side,u0:number,u1:number,y0:number,y1:number,seed:number)=>{frame(e,u0,u1,y0,y1,.4);e.sheet(A,u0+.3,u1-.3,Y+y0+.3,Y+y1-.3,.12,curtain,0x4a4238,[1.7,(y1-y0-.6)/3,.94,seed]);for(let k=1,n=Math.round((u1-u0)/1.7);k<n;k++){const u=lin(u0,u1,k/n);e.box(N,u-.05,u+.05,Y+y0+.4,Y+y1-.4,.14,.34,panel,CH,[4,4,.08,0],'y')}};
  // Living walls: a sheet of plants, two more standing off it, and a dark trough at every storey.
  const lw=livingWall(),plants=(e:Side,u0:number,u1:number,y0:number,y1:number)=>{e.box(A,u0-.12,u1+.12,Y+y0-.12,Y+y1+.12,-.3,.1,panel,BR,[4,4,0,0]);
    ([[A,.16,0],[N,.26,.34],[N,.36,.56]] as [Model,number,number][]).forEach(([M,o,cut],k)=>M.surf(1,1,(u,v)=>{const p=e.at(lin(u0,u1,u),o);return[p[0],Y+lin(y0,y1,v),p[1]]},lw,[0x9aa888,0xb4bf9e,0xc8d0ae][k],{pane:[cut,0,0,0],uv:(u,v)=>[(u*(u1-u0)+u0)/3+k*.37,v*(y1-y0)/3+k*.21]}));
    for(let y=y0;y<y1-.8;y+=3)e.box(N,u0-.06,u1+.06,Y+y-.05,Y+y+.3,.05,.46,panel,BR,[4,4,.05,0])};
  plants(END,12.2,17.3,11.8,23.3);plants(E1,E1.L-20.4,E1.L-15.6,11.8,23.3);plants(N0,2.2,15.8,11.9,21.2);plants(N1,2,15,11.9,21.2);
  bay(NG,.5,NG.L-.5,11.2,22.1,31);bay(E1,24,38.5,11.2,22.1,17);bay(S,26,38,11.2,22.1,23);
  kinetic(s,END,.7,11.5);
  const sign=(e:Side,u0:number,u1:number,y0:number,y1:number,size:number,w:number)=>{e.box(A,u0,u1,Y+y0,Y+y1,-.3,.3,panel,DK,[4,4,.08,0]);const p=e.at((u0+u1)/2,.5);s.text('FUNAN',{x:p[0],y:Y+(y0+y1)/2,z:p[1],h:e.h,size,color:0xf6ead6,font:'bold',glow:.6,maxW:w})};
  sign(E1,E1.L-14.9,E1.L-.6,18.7,23.9,2.9,12.6);sign(E1,3,12.5,18.95,21.4,1.4,8);{const p=END.at(6.1,.2);s.text('FUNAN',{x:p[0],y:Y+10.95,z:p[1],h:END.h,size:.62,color:0xf6ead6,font:'bold',glow:.6})}
  for(const[u,y]of[[LANE.L*.3,12.6],[LANE.L*.6,16.3]])LANE.box(N,u,u+4,Y+y-.7,Y+y+.7,-.3,.06,panel,0x6f716e,[4,.16,0,0]);

  roof(s,up);offices(s);lyf(s,rnd);
  // What stops you, and the camera. The plaza under the corner stays open.
  const w=(p:Pt[],a:number,b:number)=>c.world.addPoly(p.map(s.out),Y+a,Y+b);w(up,10.3,23.6);w(s.poly('w699175606'),10.3,44.6);for(const id of['w699175600','w699175601'])w(off(s.poly(id),-.9),23.6,44.8);for(const id of['w699175599','w699175603'])w(off(s.poly(id),-1.4),23.6,30);
  s.done()}

/** Street level: lit shops behind dark mullions under one long canopy, plain walls and shutters along the service lane. */
function ground(s:Site,base:Pt[]){const Y=s.y,A=s.all,N=s.near,g=clip(base,1,0,-35.1),i0=g.reduce((b,p,i)=>p[0]<-35&&p[1]>30?i:b,0),l=[...g.slice(i0),...g.slice(0,i0)],k=l.findIndex(p=>p[0]<36.6&&p[1]<-50),shop=l.slice(0,k+1),lane=l.slice(k),q=(d:number)=>off(l,d,true),sh=q(-1.2).slice(0,k+1),la=q(-1.2).slice(k);
  A.wall(sh,Y-1,Y+4.75,curtain,0x3b3129,[3,5.75,.68,2],{open:true});A.wall(sh,Y+5.4,Y+10.35,curtain,0x3a342d,[1.5,2.48,.62,7],{open:true});
  {const out=q(-.2).slice(0,k+1),inn=q(-1.3).slice(0,k+1),o={open:true},P:Pane=[60,60,.05,0];A.wall(out,Y+4.7,Y+5.45,panel,DK,[6,.75,.1,0],o);for(const y of[4.7,5.45])A.wall(inn,Y+y,Y+y,panel,y<5?WOOD:DK,P,{open:true,top:out});A.wall([out[k],inn[k]],Y+4.7,Y+5.45,panel,DK,P,o)}
  A.wall(la,Y-1,Y+10.35,panel,0x4a4643,[2.4,1.13,.03,0],{open:true});
  shop.slice(0,-1).forEach((_,i)=>{const e=side(sh[i],sh[i+1]),n=Math.max(1,Math.round(e.L/3));e.box(A,.3,e.L-.3,Y+4.62,Y+4.72,.55,.63,'emissive',0x5a3d20);for(let j=0;j<=n;j++){const u=lin(.1,e.L-.1,j/n);e.box(N,u-.07,u+.07,Y-.4,Y+10.3,-.05,.22,panel,j%3?DK:BR,[4,4,.06,0],'y')}for(let j=0,m=Math.round(e.L/13);j<m;j++){const p=e.at(e.L*(j+.5)/m,2.4);s.glow(p[0],p[1],10,0xffdcb0,.7)}});
  lane.slice(0,-1).forEach((_,i)=>{const e=side(la[i],la[i+1]);if(e.L<15)return;for(const f of[.25,.6]){const u=e.L*f;e.box(A,u,u+5,Y-.4,Y+4.7,-.1,.12,panel,0x7d7f7c,[5,.12,0,0]);e.box(N,u-.25,u+5.25,Y+4.6,Y+4.95,-.15,.5,panel,DK,[6,1,0,0])}});
  // The way in from the bay on North Bridge Road: a timber portal at the back of the notch.
  {const j=shop.findIndex(p=>p[0]<36.5&&p[1]>10&&p[1]<20),e=side(sh[j],sh[j+1]),m=e.L/2;for(const u of[-3.4,3])e.box(A,m+u,m+u+.4,Y-.4,Y+4.62,-.1,1,'timber',WOOD);e.box(A,m-3.5,m+3.5,Y+4,Y+4.66,-.16,1.05,'timber',WOOD);e.box(A,m-2.9,m+2.9,Y+3.84,Y+3.92,.2,.8,'emissive',0x7a5630);const p=e.at(m,3.4);s.glow(p[0],p[1],9,0xffd9a8,1)}
  s.solid([...sh,...la.slice(1)],Y-4,Y+10.3)}

/** The corner hangs 25 m out over a public plaza: a timber ceiling on raked columns, wide steps, and seats that climb to the glass. */
function corner(s:Site,up:Pt[]){const Y=s.y,A=s.all,N=s.near,[e,b,a]=[up[4],up[5],up[6]],T:Pt[]=[[e[0],-45],b,a,[a[0],-49.7]],zEnd=(x:number)=>lin(a[1],b[1],(x-a[0])/(b[0]-a[0]));
  [[-.3,.15,-.6,0x9d8b76],[-.85,.3,.02,0xa8957f],[-1.4,.45,.1,0xb7a48c]].forEach(([d,y,lo,col])=>{const p=off(T,d);A.prism(p,Y+lo,Y+y,'granite',col);s.floor(p,Y+y);if(y>.4)for(let i=0;i<2;i++){const q=side(off(T,d-.06)[i],off(T,d-.06)[i+1]);q.box(N,.3,q.L-.3,Y+y-.05,Y+y+.03,-.32,0,'timber',WOOD);q.box(A,.4,q.L-.4,Y+y-.13,Y+y-.09,0,.1,'emissive',0x5c4022)}});
  const F=Y+.45,TOP=Y+10.32,foot=(x:number,z:number,r:number)=>{A.cyl(r+.28,r+.2,.4,'granite',0x5b5650,{x,y:F-.06,z},16);s.post(x,z,r+.2,9)};
  for(const[x,z,p,q]of[[50.6,-67.4,[50.9,-71.6],[50.9,-62.4]],[50.6,-55.4,[50.9,-59.9],[50.9,-50.6]],[44.9,-72.6,[40.9,-74.1],[48.7,-71.6]]] as [number,number,Pt,Pt][]){foot(x,z,.62);for(const t of[p,q])A.bar([lin(x,t[0],.05),F+.2,lin(z,t[1],.05)],[t[0],TOP,t[1]],.44,panel,BR,14,.3)}
  for(const z of[-71.4,-60.2]){foot(40,z,.5);A.cyl(.5,.5,TOP-F-.15,panel,DK,{x:40,y:F+.2,z,pane:[1.6,3.2,.12,0]},18,true)}
  // Ceiling fins, with thin lines of light between them.
  const diag=(x:number)=>-48-(e[0]-x)*.28;for(let i=0;i<29;i++){const x=37+i*.55,z0=zEnd(x)+.75,z1=diag(x)+.9;N.box(.1,.3,z1-z0,'timber',i%3?WOOD:0x84603f,{x,y:Y+10,z:(z0+z1)/2});if(i%7===3)A.box(.07,.06,z1-z0-1,'emissive',0x6b4a26,{x:x+.275,y:Y+10.15,z:(z0+z1)/2})}
  // Seats of timber on stone, four tiers, along the half of the wall by the lane. The way in is beside them.
  const d=side(s.poly('w699175605')[0],s.poly('w699175605')[1]);for(let k=0;k<4;k++){const u0=8.2+k*.04,u1=15.2-k*.04,o1=2.5-k*.9,y=F+.42*(k+1);d.box(A,u0,u1,y-(k?.5:.48),y,-1.15+k*.06,o1,'granite',0x8f7f6c);d.box(A,u0+.1,u1-.1,y-.04,y+.05,o1-.62,o1-.06,'timber',WOOD);s.floor([d.at(u0,-1.15),d.at(u1,-1.15),d.at(u1,o1),d.at(u0,o1)],y);if(k<3)d.box(A,11.1,12.3,y-.1,y+.21,o1-.45,o1-.9+.42,'granite',0xa8957f)}
  d.box(A,2,2.4,F-.2,Y+4.62,-1.3,-.15,'timber',WOOD);d.box(A,6.6,7,F-.2,Y+4.62,-1.3,-.15,'timber',WOOD);d.box(A,1.9,7.1,Y+4,Y+4.66,-1.36,-.1,'timber',WOOD);d.box(A,2.5,6.5,Y+3.84,Y+3.92,-.95,-.3,'emissive',0x7a5630);
  // Planting that keeps the plaza off the service lane.
  A.box(1.5,.6,15,'granite',0x6a6258,{x:39,y:F-.05,z:-65.8});A.box(1.26,.16,14.76,'turf',GREEN[2],{x:39,y:F+.5,z:-65.8});for(let i=0;i<9;i++){const z=-72.6+i*1.7;if(Math.abs(z+71.4)>.9&&Math.abs(z+60.2)>.9)s.tree(i%2?'fern':'shrub',39+(i%3-1)*.25,z,{y:F+.6,h:.8+.12*(i%4)})}
  for(const[x,z,r]of[[49,-69,9],[44,-63,9],[49,-57,9],[44,-72,8],[47,-52,8]])s.glow(x,z,r,0xffcf94,.85)}

/** The kinetic wall on the corner of Coleman Street: rows of blades, each turned a little further than the last, over a slow wave of light. */
function kinetic(s:Site,e:Side,u0:number,u1:number){const Y=s.y,A=s.all,N=s.near,y0=11.7,y1=24.7,w=.45;e.box(A,u0+.1,u1-.1,Y+y0+.1,Y+y1-.1,-.35,.1,panel,0x1d1c1b,[60,60,0,0]);
  e.box(A,u0,u1,Y+y0,Y+y0+w,-.4,.95,panel,DK,[4,4,.06,0]);e.box(A,u0,u1,Y+y1-w,Y+y1,-.4,.95,panel,DK,[4,4,.06,0]);for(const u of[u0,u1-w])e.box(A,u,u+w,Y+y0+w,Y+y1-w,-.4,.93,panel,DK,[4,4,.06,0],'y');
  const nu=15,nv=12,a=u0+w+.1,b=u1-w-.1,lo=y0+w+.12,hi=y1-w-.12,du=(b-a)/nu,dv=(hi-lo)/nv,wave=(i:number,j:number)=>.5+.5*Math.sin(i*.52+j*.38+1.1*Math.sin(j*.45));
  for(let j=0;j<nv;j++)for(let i=0;i<nu;i++){const u=a+(i+.5)*du,y=Y+lo+j*dv,t=wave(i,j),g=.32+.95*t,r=du*.45,p=e.at(u-Math.cos(g)*r,.56-Math.sin(g)*r),q=e.at(u+Math.cos(g)*r,.56+Math.sin(g)*r);N.wall([p,q],y+.05,y+dv-.05,panel,t>.66?CH:t>.33?0xb38964:0x8f6a4c,[60,60,.1,0],{open:true});
    // A line of light runs down the free edge of each blade, longer where it stands further out.
    const h=(dv-.16)*(.25+.75*t),U=u+Math.cos(g)*r,Q=.56+Math.sin(g)*r;if(t>.25)e.box(A,U-.025,U+.03,y+dv/2-h/2,y+dv/2+h/2,Q-.03,Q+.03,'emissive',j%4===1?0x4a5154:t>.6?0x7a5226:0x4a3016,undefined,'y')}}

/** Roof of the shopping floors at 22.5 m: the farm, a court, gardens, and the glass over the atrium. */
function roof(s:Site,up:Pt[]){const Y=s.y,A=s.all,N=s.near,R=Y+22.5,ax=[-30,27],az=[-3.4,10.2],rect=(x0:number,z0:number,x1:number,z1:number):Pt[]=>[[x0,z0],[x1,z0],[x1,z1],[x0,z1]];
  A.cap(off(up,-.6),R,'concrete',0x9b968b,undefined,[rect(ax[0],az[0],ax[1],az[1])]);
  // Atrium: a lit well, the timber frame known as the Tree of Life, and a vault of glass on steel ribs.
  {const well=rect(ax[0],az[0],ax[1],az[1]),fy=Y+14.5,arch=(v:number)=>R+.9+4.6*Math.pow(Math.sin(Math.PI*v),.75),P=(u:number,v:number):V3=>[lin(ax[0],ax[1],u),arch(v),lin(az[0],az[1],v)];
    A.wall(well,fy,R,curtain,0x5a4a38,[2.4,4,.95,41]);A.cap(well,fy,'granite',0xb39a7c);A.wall(off(well,-.25),R-.05,R+.92,panel,DK,[3,1,.05,0]);A.wall(well,R,R+.92,panel,DK,[3,1,.05,0]);ledge(A,well,-.25,0,R+.92,DK);
    A.surf(30,10,P,shell,0x9dbbbd,{uv:(u,v)=>[u*30,v*10],pane:[.08,.26,.42,1]});for(const u of[0,1])A.surf(10,1,(v,q)=>{const p=P(u,v);return[p[0],lin(R+.9,p[1],q),p[2]]},shell,0x9dbbbd,{uv:(v,q)=>[v*7,q*3],pane:[.08,.26,.42,1]});
    for(let i=0;i<=10;i++)for(let k=0;k<8;k++){const a=P(i/10,k/8),b=P(i/10,(k+1)/8);N.beam([a[0],a[1]-.16,a[2]],[b[0],b[1]-.16,b[2]],.12,.26,panel,0xc9ccca,[4,4,.1,0])}
    const m:Pt=[-1.5,3.4];for(let i=0;i<10;i++){const a=i/10*6.283,q=(r:number,y:number):V3=>[m[0]+Math.cos(a)*r*1.5,y,m[1]+Math.sin(a)*r];A.tube([q(.8,fy),q(1,fy+4),q(2.2,fy+8.4),q(4.6,R+2.4)],.13,'timber',0xb58a5a,5,8)}for(const[r,y]of[[1.05,4],[2.1,8]] as Pt[])A.tube(Array.from({length:14},(_,i)=>{const a=i/14*6.283;return[m[0]+Math.cos(a)*r*1.5,fy+y,m[1]+Math.sin(a)*r] as V3}),.1,'timber',0xb58a5a,5,28,true)}
  // Walks of timber boards. Each lies on its own height where two would cross.
  const deck=(x0:number,z0:number,x1:number,z1:number,h=.1)=>A.box(x1-x0,h+.05,z1-z0,'timber',WOOD,{x:(x0+x1)/2,y:R-.05,z:(z0+z1)/2});deck(43.6,-40.4,45.4,-1.6);deck(30.4,-27.6,43.55,-25.8);deck(30.4,-25.75,32.2,34.4);deck(32.25,23.2,51.4,25);deck(38,-66.6,51.8,-64.9);
  // The farm: raised beds in rows on either side of the walk.
  const bed=(x:number,z:number,w:number,d:number,i:number)=>{A.box(w,.62,d,'timber',i%3?0x5f4a38:0x6d5641,{x,y:R-.04,z});A.box(w-.2,.2,d-.2,'turf',GREEN[i%4],{x,y:R+.48,z});for(let k=0;k<3;k++){const u=x+(k-1)*w*.3;N.box(w*.2,.22+.1*((i+k)%3),d*.55,'turf',GREEN[(i+k+1)%4],{x:u,y:R+.62,z,ry:.05*((i+k)%3-1)})}};
  let n=0;for(let z=-39.2;z<-2.4;z+=2.5){bed(48.6,z,5.2,1.3,n);bed(z>-24?39.8:40.6,z,z>-24?6:4.6,1.3,n+2);if(n%3===1)s.tree('shrub',46.6+.8*(n%4),z,{y:R+.6,h:.8});n++}
  // Two net houses over the beds, and a pergola on the south deck.
  for(const z0 of[-20.4,-10.4])for(let i=0;i<4;i++){const z=z0+i*2.5+1.2,x0=45.7,x1=51.5,h:V3[]=[[x0,R,z],[x0,R+2,z],[lin(x0,x1,.5),R+2.9,z],[x1,R+2,z],[x1,R,z]];for(let k=0;k<4;k++)N.bar(h[k],h[k+1],.04,'metal',0xb9bdb9,5);if(i<3)for(const k of[1,2,3])N.bar(h[k],[h[k][0],h[k][1],z+2.5],.03,'metal',0xb9bdb9,5)}
  for(const x of[36,40,44,48])for(const z of[27.4,32.4])A.box(.22,2.9,.22,'timber',0x7a5b3f,{x,y:R-.04,z});for(const z of[27.4,32.4])A.box(12.8,.26,.16,'timber',0x7a5b3f,{x:42,y:R+2.8,z});for(let i=0;i<17;i++)N.box(.09,.2,6.2,'timber',WOOD,{x:36+i*.75,y:R+3.02,z:29.9});
  // A court on the deck over the corner, with its fence.
  {const x0=38.6,x1=51.4,z0=-63.6,z1=-42.4,L=(a:number,b:number,c:number,d:number)=>A.box(c-a,.05,d-b,'concrete',0xe6e2d6,{x:(a+c)/2,y:R+.14,z:(b+d)/2});A.box(x1-x0,.13,z1-z0,'concrete',0x9a4f38,{x:(x0+x1)/2,y:R-.05,z:(z0+z1)/2});A.box(x1-x0-2,.13,z1-z0-2,'concrete',0x3d6a68,{x:(x0+x1)/2,y:R+.02,z:(z0+z1)/2});
    const a=x0+1.2,b=x1-1.2,p=z0+1.2,q=z1-1.2,m=(p+q)/2;L(a,p,b,p+.08);L(a,q-.08,b,q);L(a,p+.08,a+.08,q-.08);L(b-.08,p+.08,b,q-.08);L(a+.08,m-.04,b-.08,m+.04);for(let i=0;i<16;i++){const u=i/16*6.283,v=(i+1)/16*6.283,X=(x0+x1)/2;A.beam([X+Math.cos(u)*2.4,R+.17,m+Math.sin(u)*2.4],[X+Math.cos(v)*2.4,R+.17,m+Math.sin(v)*2.4],.08,.04,'concrete',0xe6e2d6)}
    for(const z of[p,q]){const g=z===p?-.5:.5,X=(x0+x1)/2;for(const e of[-1.5,1.5])N.bar([X+e,R+.1,z+g*.2],[X+e,R+2.1,z+g*.2],.05,'metal',0xe8e8e4,6);N.bar([X-1.5,R+2.1,z+g*.2],[X+1.5,R+2.1,z+g*.2],.05,'metal',0xe8e8e4,6)}
    const f=rect(x0-.25,z0-.25,x1+.25,z1+.25);for(const e of sides(f)){const k=Math.round(e.L/3.4);for(let i=0;i<k;i++){const v=e.at(e.L*i/k);N.bar([v[0],R,v[1]],[v[0],R+3.6,v[1]],.045,'metal',0x3f4446,5)}for(const y of[.15,1.8,3.6]){const u=e.at(0),v=e.at(e.L);N.bar([u[0],R+y,u[1]],[v[0],R+y,v[1]],.03,'metal',0x3f4446,5)}}}
  // Gardens at the tip over the corner and round the south deck.
  const lawn=(p:Pt[])=>{A.prism(p,R-.04,R+.4,'timber',0x5f4a38);A.cap(off(p,-.15),R+.46,'turf',GREEN[1]);A.wall(off(p,-.15),R+.38,R+.46,panel,0x3f5f2a,[60,60,0,0])},inside=off(up,-1.5),tree=(k:'frangipani'|'fanpalm'|'raintree'|'shrub',x:number,z:number,h:number)=>{if(inPoly(x,z,inside))s.tree(k,x,z,{y:R+.42,h})};
  lawn([[38,-67.4],[51.6,-67.4],[51.6,-71.2],[38,-75.6]].reverse() as Pt[]);lawn(rect(34,27,35,34.6).reverse());lawn(rect(49.6,26.2,51.6,34.6).reverse());
  tree('frangipani',49.4,-69.4,4.2);tree('frangipani',44.6,-70.4,4.8);tree('fanpalm',40.2,-72.2,5);tree('fanpalm',47,-69,4.2);tree('frangipani',50.6,29,4);tree('frangipani',50.6,33,3.6);for(let i=0;i<9;i++)tree('shrub',39+i*1.45,lin(-74,-70.6,i/8)+.3,1+.15*(i%3));for(let i=0;i<4;i++)tree('shrub',34.5,28+i*1.9,1.1)}

/** The two office blocks, 43.5 m, and the terraces that step down from them to North Bridge Road. */
function offices(s:Site){const Y=s.y,A=s.all,N=s.near,Y0=Y+22.4,TOP=Y+43.5;
  for(const[id,seed,lean]of[['w699175601',12,5],['w699175600',27,0]] as [string,number,number][]){const p=off(s.poly(id),-.9),b=box(p);A.wall(p,Y0,TOP,curtain,0x40515f,[1.5,3.5,.7,seed]);
    for(let k=1;k<6;k++)band(A,p,Y+22.5+k*3.5-.3,Y+22.5+k*3.5+.25,-.02,.14,0x4a4f53,[3,.55,.08,0],false,N);
    sides(p).forEach((e,i)=>{if(i===lean||e.L<2)return;const n=Math.round(e.L/1.5);for(let k=0;k<=n;k++){const u=lin(.12,e.L-.12,k/n);e.box(N,u-.045,u+.045,Y+22.9,TOP-.5,-.05,.36,panel,k%4?0x8d7a60:CH,[4,4,.1,0],'y')}});
    band(A,p,TOP-.6,TOP+1.3,-.6,.42,DK,[3,1.9,.1,0]);A.wall(off(p,-.61),TOP-.1,TOP+1.3,panel,DK,[3,1.4,0,0]);A.cap(off(p,-.4),TOP,'concrete',0x8f8b82);
    // Plant behind louvres, open to the sky, with the fans of the cooling towers.
    const m=centroid(p),X=[b.x0+7,b.x1-7],W=(b.z1-b.z0)*.24,q:Pt[]=[[X[0],m[1]+W],[X[1],m[1]+W],[X[1],m[1]-W],[X[0],m[1]-W]];A.wall(q,TOP-.05,TOP+3.4,panel,0x5a5e60,[4,.22,0,0]);ledge(A,q,0,-.3,TOP+3.4,DK);A.wall(off(q,-.3),TOP-.05,TOP+3.4,panel,0x44484a,[4,.22,0,0]);A.box(6,4.4,W*1.4,panel,0x6d6c68,{x:X[0]+4.5,y:TOP-.05,z:m[1],pane:[3,2.2,.04,0]});
    for(let i=0;i<4;i++){const x=lin(X[0]+12,X[1]-3.5,i/3);A.box(4,2.4,W*1.1,panel,0x8b8d8a,{x,y:TOP-.05,z:m[1],pane:[2,.4,0,0]});N.cyl(1.35,1.5,.5,'metal',0x6a6e70,{x,y:TOP+2.3,z:m[1]},14)}
    // A dark joint where the block leans on lyf.
    A.box(2.6,20.6,(b.z1-b.z0)-3.2,panel,0x26282a,{x:-35.2,y:Y0,z:lean?(-25.5-5.2)/2:(13.2+41)/2,pane:[2.6,3.5,0,0]})}
  for(const[id,seed]of[['w699175603',51],['w699175599',63]] as [string,number][]){const p=off(s.poly(id),-1.4),b=box(p);let y=Y0;
    [[b.x1,29.5],[24.5,33],[20.9,36.5]].forEach(([x1,h],k)=>{const q=clip(p,-1,0,-x1).map(([x,z])=>[x<21&&x<x1-1?16.4:x,z] as Pt),t=Y+h,face=side([x1-.12,b.z1-.4],[x1-.12,b.z0+.4]);A.wall(q,y,t,curtain,0x4b5450,[1.6,3.5,.8,seed+k]);band(A,q,t-.5,t+.22,-.02,.16,DK,[3,.72,.08,0]);A.cap(off(q,-.02),t,'timber',WOOD);
      if(k<1)band(N,q,Y+25.8,Y+26.2,-.02,.14,DK,[3,.4,.05,0]);y=t;
      // Trough, balustrade and shrubs on each edge, and a green flight hanging down the middle.
      face.box(A,.5,face.L-.5,t-.05,t+.6,-1,-.3,panel,BR,[4,4,.05,0]);face.box(A,.6,face.L-.6,t+.5,t+.78,-.92,-.38,'turf',GREEN[k]);face.sheet(A,.1,face.L-.1,t+.2,t+1.25,.08,shell,0xa9c0c0,[.02,.25,.02,1]);for(let i=0;i<5;i++){const r=face.at(lin(1.6,face.L-1.6,i/4),-.65);s.tree(i%2?'fern':'shrub',r[0],r[1],{y:t+.6,h:.9+.1*(i%3)})}
      const w0=face.L*.36,w1=face.L*.62,y0=k?Y+[0,29.5,33][k]+.1:Y+22.6;([[A,.34,0],[N,.46,.4]] as [Model,number,number][]).forEach(([M,o,cut],j)=>M.surf(1,1,(u,v)=>{const r=face.at(lin(w0,w1,u),o);return[r[0],lin(y0,t+.3,v),r[1]]},livingWall(),j?0xc0caa8:0x9aa888,{pane:[cut,0,0,0],uv:(u,v)=>[u*(w1-w0)/3+j*.4,v*(t-y0)/3]}))})}}

/** lyf Funan, the co-living block on Hill Street: a pale frame with rooms set back in it, bright panels here and there, and a pool deck in the arms of its U. */
function lyf(s:Site,rnd:()=>number){const Y=s.y,A=s.all,N=s.near,u=s.poly('w699175606'),FL=3.3,B=Y+10.4,TOP=Y+43.5;
  // Street level stands back from Hill Street, where the drive for cars runs in under the rooms.
  {const g:Pt[]=[[-35.1,-24.3],[-73.6,-23.7],[-73.6,-7.8],[-67.6,-7.8],[-67.6,40.1],[-35.1,39.5]],e=g.slice(0,-1).map((p,i)=>side(p,g[i+1]));A.wall(g.slice(0,2),Y-1,B-.1,panel,0x4a4643,[2.4,1.13,.03,0],{open:true});A.wall(g.slice(4),Y-1,B-.1,panel,0x4a4643,[2.4,1.13,.03,0],{open:true});A.wall(g.slice(1,5),Y-1,Y+5.9,curtain,0x40362c,[2.6,6.9,.58,3],{open:true});A.wall(g.slice(1,5),Y+5.9,B-.1,curtain,0x38342e,[2.6,4.4,.5,8],{open:true});
    for(const q of[e[1],e[3]]){const n=Math.round(q.L/2.6);for(let i=0;i<=n;i++){const v=lin(.1,q.L-.1,i/n);q.box(N,v-.06,v+.06,Y-.5,B-.15,-.05,.2,panel,DK,[4,4,.05,0],'y')}q.box(A,0,q.L,Y+5.7,Y+6.15,-.1,.32,panel,DK,[4,4,.1,0])}
    // Over the drive the ceiling is higher, under the pool deck.
    e[3].sheet(A,2,28.6,B-.15,Y+11.75,-.03,panel,LC,[4,2,.1,0]);
    // The ramp down to the car park.
    e[3].box(A,41.8,47.2,Y-.5,Y+5.2,-.1,.26,panel,0x121414,[60,60,0,0]);for(const v of[41.5,47.1])e[3].box(A,v,v+.4,Y-.5,Y+5.5,-.16,.5,panel,TC[1],[4,4,.1,0]);
    // The first column takes in a street lamp the survey puts there, so its arm reaches out from the wall.
    for(const[x,z,h]of[[-73.4,25.5,B-.1],[-72.6,32.6,B-.1],[-73,6.6,Y+11.8],[-73,12.4,Y+11.8]]){A.cyl(.5,.5,h-Y+1,panel,LC,{x,y:Y-1,z,pane:[1.6,3.2,.15,0]},18,true);s.post(x,z,.52,9)}
    const p=e[1].at(11.5,.55);e[1].box(A,9.1,13.9,Y+6.4,Y+8.6,-.1,.35,panel,TC[1],[4,4,.2,0]);s.text('lyf',{x:p[0],y:Y+7.5,z:p[1],h:e[1].h,size:1.3,color:0xffffff,font:'bold',glow:1});for(const[x,z]of[[-70.5,-1],[-70.5,14],[-70.5,30],[-76,-15]])s.glow(x,z,9,0xffdcb0,.85);s.solid(g,Y-4,B-.1)}
  A.prism(off(u,-.35),B-.12,B+.06,'timber',WOOD);
  // Pool deck over the drive. The pool itself comes with the map, its rim at 12.9 m.
  {const D=Y+12.86,w=s.poly('w980453136'),p=area(w)>0?w.reverse():w,d:Pt[]=[[-51.4,-6.2],[-74.1,-6.2],[-74.1,21.4],[-51.4,21.4]];A.prism(d,Y+11.7,Y+12.45,'concrete',0xb3ada1);A.cap(off(d,-.1),D,'timber',0xa98660,undefined,[off(p,.36)]);const f=side([-74.1,-4.7],[-74.1,20.2]);f.box(A,0,f.L,Y+11.6,D+.12,-.15,.12,panel,LC,[4,4,.15,0]);f.sheet(A,.1,f.L-.1,D+.1,D+1.25,0,shell,0xa9c0c0,[.02,.25,.02,1]);
    for(let i=0;i<4;i++){const z=-2.6+i*6.9;A.box(1.2,.7,3,'timber',0x5f4a38,{x:-54.6,y:D-.05,z});s.tree(i%2?'fanpalm':'frangipani',-54.6,z,{y:D+.6,h:3.6})}}
  // Rooms behind, floors and piers in front.
  A.wall(off(u,-.9),B,TOP,curtain,0x2b3237,[1.6,FL,.45,21]);for(let k=0;k<10;k++)band(A,u,B+k*FL-.1,B+k*FL+.4,-.92,0,LC,[4,.5,.12,0],false,N);band(A,u,TOP-.35,TOP+1.1,-.92,0,LC,[4,1.45,.14,0]);A.wall(off(u,-.93),TOP,TOP+1.1,panel,LC,[4,1.2,.05,0]);A.cap(off(u,-.7),TOP,'concrete',0x9b968b);
  sides(u).forEach((e,i)=>{const n=Math.round(e.L/3.3);if(n<2)return;const w=e.L/n;for(let k=0;k<=n;k++){const v=lin(.38,e.L-.38,k/n);e.box(k%2&&k<n?N:A,v-.23,v+.23,B+.1,TOP-.1,-.95,-.07,panel,LC,[4,FL,.1,0],'y')}
    if(!i)return;// This side leans on the offices.
    for(let f=0;f<10;f++)for(let k=0;k<n;k++){const y=B+f*FL+.4,r=rnd(),a=k*w+.3,b=(k+1)*w-.3,M=f%2?N:A;
      if(i===2&&f===7&&k>0&&k<3||i===6&&f===4&&k>1&&k<4||i===4&&f===5&&k>2&&k<6){// Sky terraces: a timber back, a trough and plants.
        e.sheet(A,a,b,y,y+2.75,-.82,panel,TC[2],[.3,2.75,.35,0]);e.box(A,a,b,y-.03,y+.55,-.5,-.12,panel,BR,[4,4,.05,0]);for(const q of[.3,.7]){const p=e.at(lin(a,b,q),-.3);s.tree(q<.5?'shrub':'fern',p[0],p[1],{y:y+.5,h:1})}continue}
      if(r<.34)e.sheet(M,a,b,y-.02,y+.98,-.3,panel,TC[Math.floor(r*30)%3],[1.5,1,.16,0]);else if(r<.5){const v=r<.42?a+.1:b-1;e.sheet(M,v,v+.9,y-.02,y+2.8,-.3,panel,TC[Math.floor(r*50)%3],[.45,2.82,.16,0])}else if(r>.86)e.sheet(A,a,b,y-.02,y+.98,-.18,shell,0xa9c0c0,[.02,.25,.02,1])}});
  // Hill Street front. The footbridge from Fort Canning comes in through a glass porch.
  const W=side([-74.35,20.4],[-74.35,41.5]);W.box(A,.9,8,Y+14.9,Y+15.35,-.4,.6,panel,DK,[4,4,.08,0]);W.box(A,.9,8,Y+19.7,Y+20.3,-.4,.62,panel,DK,[4,4,.08,0]);for(const v of[.9,7.6])W.box(A,v,v+.4,Y+15.35,Y+19.7,-.4,.58,panel,DK,[4,4,.08,0],'y');W.sheet(A,1.2,7.7,Y+15.3,Y+19.75,.3,curtain,0x4a4238,[1.6,4.45,.95,5]);
  {const e=side([-74.75,-24.9],[-74.75,-4.8]),p=e.at(e.L/2,.62);e.box(A,e.L/2-4.6,e.L/2+4.6,Y+36.9,Y+42.4,-.4,.42,panel,TC[0],[4,4,.16,0]);s.text('lyf',{x:p[0],y:Y+39.75,z:p[1],h:e.h,size:3.6,color:0xffffff,font:'bold',glow:1})}
  // Roof garden.
  for(const[x,z,w,d,t]of[[-64,-15,14,6,3],[-64,31,14,7,3],[-43.5,8,6,20,4]]){A.box(w,.6,d,'timber',0x5f4a38,{x,y:TOP-.05,z});A.box(w-.3,.2,d-.3,'turf',GREEN[t&1],{x,y:TOP+.42,z});for(let i=0;i<t;i++)s.tree(i%2?'fanpalm':'frangipani',w>d?lin(x-w*.36,x+w*.36,i/(t-1)):x,w>d?z:lin(z-d*.38,z+d*.38,i/(t-1)),{y:TOP+.5,h:3.4+.3*i})}
  for(const z of[-14,30])A.box(7,3.4,9,panel,0xb4aea2,{x:-46,y:TOP-.05,z,pane:[3,1.7,.05,0]})}
