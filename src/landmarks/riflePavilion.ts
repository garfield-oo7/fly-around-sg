import {Site,panel,veil,lin,type Ctx,type Pt,type V3} from './util';
import {PLAIN,dist,rail} from './reservekit';
/* Rifle Range Nature Park: the visitor pavilion, and the boardwalk that crosses its roof from Rambai Boardwalk to Gliders Boardwalk.
   Plan from the map: outline w1117605097, deck w1113121897, steps w1113121895, ground paths w1421091466 and w1293324330.
   Look from visitors' photos of 2023 and 2024. Heights are worked out, not surveyed: a storey of 4.5 m by the people in the photos, and the
   surveyed height of the bridge over Rifle Range Road. The map lets the deck dip to the ground here. The photos show it on the roof. */

/** Ground floor, roof plaza and the deck over the road, above the sea. */
const G=26.62,Y=31.1,OVER=34.93;
/** Half the outline, and the half width of the deck. Local x points at the car park, local -z along the bridge. */
const X=14.85,Z=21.7,HALF=1.25;
/** West of this line the ground is higher than the floor. */
const BACK=-8.6;

/** From Rambai Boardwalk to the south edge of the plaza: x, z and height. */
const WEST:V3[]=[[-8647.7,38.3,-6469.7],[-8644.2,37.9,-6465.4],[-8640.6,37.4,-6461],[-8636.2,37,-6460.4],[-8631.9,36.7,-6459.7],[-8627.3,36.3,-6462],[-8622.7,35.8,-6464.4],[-8616.8,35.4,-6469],[-8610.8,34.9,-6473.7],[-8604.8,34.4,-6472.4],[-8598.9,33.9,-6471],[-8592.9,33.5,-6469.7],[-8589.9,33,-6466.4],[-8587.1,32.7,-6463.4],[-8584.3,32.3,-6460.3],[-8577.8,31.9,-6457.6],[-8571.4,31.4,-6455],[-8564.9,Y,-6452.4],[-8558.4,Y,-6449.7],[-8551.9,Y,-6447.1],[-8545.5,Y,-6448.9],[-8539,Y,-6450.7],[-8535,Y,-6454.5],[-8531,Y,-6458.3],[-8527,Y,-6462]];
/** From the north edge, over the road at 1 in 12 and level until the mapped deck is as high, to Gliders Boardwalk. */
const EAST:V3[]=[[-8516.3,Y,-6498.7],[-8510.5,31.5,-6503.2],[-8503.6,32.1,-6500.5],[-8496.7,32.7,-6497.8],[-8489.7,33.3,-6495.2],[-8484.9,33.95,-6488.9],[-8480.1,34.6,-6482.6],[-8475.2,OVER,-6476.3],[-8470.4,OVER,-6470],[-8463.8,OVER,-6467.1],[-8457.3,OVER,-6464.2],[-8450.7,35.1,-6461.3],[-8444.2,35.7,-6458.5],[-8438.1,36.2,-6455.7],[-8432,36.7,-6452.9],[-8425.9,37.2,-6450.1],[-8419.7,37.6,-6447.3],[-8412.9,37.9,-6448.8],[-8406.1,38.1,-6450.3],[-8399.2,38.1,-6451.9]];
/** The grating walk w1113290848 leaves the deck here. */
const GRATING:[Pt,Pt]=[[-8589.9,-6466.4],[-8587.5,-6472.9]];
/** Roads under the deck, with half their width: no post stands in them. */
const ROADS:{w:number;p:Pt[]}[]=[{w:3.4,p:[[-8476.6,-6496.2],[-8480.3,-6485.2],[-8482.2,-6477.6],[-8483.7,-6467.5]]},{w:2.25,p:[[-8507.2,-6473.7],[-8496.1,-6506.5],[-8491.2,-6503],[-8476.6,-6496.2]]},{w:1.25,p:[[-8480.1,-6497.8],[-8488.6,-6477],[-8489.7,-6442.5]]},{w:1.25,p:[[-8512.2,-6457.1],[-8515.2,-6460],[-8545.6,-6468.4]]}];

const CONCRETE=0x9a968c,STUCCO=0xd2cabb,STEEL=0x8e938f,TIMBER=0xa27f58,DARK=0x33363a,DECK=0x6d6558,BRICK=0xb79684,SLAT=0x4a3026,COPPER=0x6a3f33,PATINA=0x6f8579,PAVE=0xa3a19b;
const FENCE={h:1.1,col:STEEL,top:TIMBER,r:.055,post:2,w:.055};
const BARS={h:1.15,col:DARK,r:.025,post:1.8,bars:.14,bar:.02};

const off=(p:Pt,a:Pt,b:Pt)=>{const u=b[0]-a[0],v=b[1]-a[1],t=Math.max(0,Math.min(1,((p[0]-a[0])*u+(p[1]-a[1])*v)/(u*u+v*v||1)));return Math.hypot(p[0]-a[0]-u*t,p[1]-a[1]-v*t)};
const offLine=(p:Pt,l:Pt[])=>Math.min(...l.slice(1).map((b,i)=>off(p,l[i],b)));
/** The line moved sideways, to the right of the way it runs when `d` is positive. Corners keep the full width. */
function beside(l:V3[],d:number):V3[]{
  const n=l.slice(1).map((b,i)=>{const a=l[i],k=Math.hypot(b[0]-a[0],b[2]-a[2]);return[-(b[2]-a[2])/k,(b[0]-a[0])/k] as Pt});
  return l.map((p,i)=>{const a=n[Math.max(0,i-1)],b=n[Math.min(n.length-1,i)],k=d/(1+a[0]*b[0]+a[1]*b[1]);return[p[0]+(a[0]+b[0])*k,p[1],p[2]+(a[1]+b[1])*k]})}
/** Lets an end of the line stop on the plaza's edge z = `z`. */
function meet(l:V3[],z:number,last:boolean):V3[]{const i=last?l.length-1:0,p=l[i],q=l[last?i-1:1],t=(z-q[2])/(p[2]-q[2]),r=l.slice();r[i]=[lin(q[0],p[0],t),p[1],z];return r}

export function pavilion(c:Ctx){
  const s=new Site(c,-8534,-6483,16.05*Math.PI/180,220,0),{all:A,near:N}=s,w=c.world;
  const wall=(a:Pt,b:Pt,y0:number,y1:number,cam=false)=>w.addWall(s.out(a),s.out(b),y0,y1,cam);
  /** A rail one sees and one that stops feet. The foot of the second lies under the floor, clear of whoever walks below. */
  const guard=(l:V3[],o:Parameters<typeof rail>[3]=FENCE)=>{rail(A,N,l,o);for(let i=1;i<l.length;i++){const a=l[i-1],b=l[i];wall([a[0],a[2]],[b[0],b[2]],Math.min(a[1],b[1])-.25,Math.max(a[1],b[1])+1.15)}};
  const fence=(l:V3[])=>{guard(l);for(let i=1;i<l.length;i++){const a=l[i-1],b=l[i];N.quad([a[0],a[1]+.1,a[2]],[b[0],b[1]+.1,b[2]],[b[0],b[1]+1.02,b[2]],[a[0],a[1]+1.02,a[2]],veil,0x9aa09c)}};
  const level=(l:Pt[],y:number):V3[]=>l.map(p=>[p[0],y,p[1]]);
  const local=(l:V3[]):V3[]=>l.map(p=>{const q=s.loc([p[0],p[2]]);return[q[0],p[1],q[1]]});

  // The boardwalk: ribbed boards between two steel edge beams, on pairs of posts.
  const gp=GRATING.map(s.loc),west=local(WEST),east=local(EAST);
  const walk=(l:V3[],edge:number,last:boolean,stop=l.length)=>{
    const L=meet(beside(l,-HALF),edge,last),R=meet(beside(l,HALF),edge,last),n=l.length-1,run=[0];
    for(let i=1;i<=n;i++)run.push(run[i-1]+Math.hypot(l[i][0]-l[i-1][0],l[i][2]-l[i-1][2]));
    const sheet=(y:number,col:number,flip:boolean)=>A.surf(n,1,(u,v)=>{const i=Math.round(u*n),p=(v?R:L)[i];return[p[0],p[1]+y,p[2]]},panel,col,{uv:(u,v)=>[v*HALF*2,run[Math.round(u*n)]],pane:[3,.15,0,0],flip});
    sheet(0,DECK,true);sheet(-.12,0x3a3732,false);
    for(const E of[L,R])for(let i=1;i<=n;i++){const a=E[i-1],b=E[i],h=run[i]-run[i-1]>7.7?.5:.32;A.beam([a[0],a[1]-h/2+.03,a[2]],[b[0],b[1]-h/2+.03,b[2]],.09,h,'metal',0x6b706d)}
    w.addStrip(l.map(p=>s.out([p[0],p[2]])),HALF*2,l.map(p=>p[1]),.3,'corners');
    // Rails on both sides, open where the grating walk leaves.
    for(const E of[beside(l,-HALF+.06),beside(l,HALF-.06)]){let on:V3[]=[];const e=meet(E,edge,last),end=()=>{if(on.length>1)fence(on);on=[]};
      for(let i=1;i<Math.min(e.length,stop);i++){const a=e[i-1],b=e[i],near=off([a[0],a[2]],gp[0],gp[1])<9||off([b[0],b[2]],gp[0],gp[1])<9,m=near?Math.ceil(dist([a[0],a[2]],[b[0],b[2]])/.2):1;
        for(let k=0;k<m;k++){const P=(t:number):V3=>[lin(a[0],b[0],t),lin(a[1],b[1],t),lin(a[2],b[2],t)],p=P(k/m),q=P((k+1)/m),mid:Pt=[(p[0]+q[0])/2,(p[2]+q[2])/2];
          if(near&&off(mid,gp[0],gp[1])<HALF-.02){end();continue}
          if(!on.length)on.push(p);
          if(k===m-1||near&&off([lin(a[0],b[0],(k+1.5)/m),lin(a[2],b[2],(k+1.5)/m)],gp[0],gp[1])<HALF-.02)on.push(q)}}
      end()}
    for(let i=1;i<n;i++){const p=l[i],at=s.out([p[0],p[2]]),g=c.ground(at[0],at[1]);if(p[1]-g<.7||Math.abs(p[2])<Z+1&&Math.abs(p[0])<X+2||ROADS.some(r=>offLine(at,r.p)<r.w+1.5))continue;
      const a=L[i],b=R[i],x=(t:number)=>lin(a[0],b[0],t),z=(t:number)=>lin(a[2],b[2],t);A.beam([x(0),p[1]-.42,z(0)],[x(1),p[1]-.42,z(1)],.12,.2,'metal',0x6b706d);
      for(const t of[.14,.86]){const o=s.out([x(t),z(t)]),f=c.ground(o[0],o[1])-.4;A.cyl(.075,.075,p[1]-.4-f,'metal',0x7d827f,{x:x(t),y:f,z:z(t)},7,true);w.addPost(o[0],o[1],.08,f,p[1]-.5)}}
    return{L,R}};
  const south=walk(west,Z,true),north=walk(east,-Z,false,east.length-1);
  // Orange planks lie across both ends of the plaza.
  for(const[e,z,d]of[[south,Z,-1],[north,-Z,1]] as const){const i=d<0?e.L.length-1:0,x0=Math.min(e.L[i][0],e.R[i][0]),x1=Math.max(e.L[i][0],e.R[i][0]);for(const k of[0,1,2])N.box(x1-x0-.1,.02,.3,'timber',[0xa8683c,0xb27547,0x9c5f38][k],{x:(x0+x1)/2,y:Y+.002,z:z+d*(.2+k*.32),skip:'y'})}
  const sx=[south.L,south.R].map(e=>e[e.length-1][0]).sort((a,b)=>a-b),nx=[north.L,north.R].map(e=>e[0][0]).sort((a,b)=>a-b);

  // The roof plaza: open to the floor below by the south edge and over the steps, and wider where the boardwalk leaves.
  const NOTCH={x0:-4,x1:8.4,z:18.8},EAR=16.2,EARZ=-16.6,ST={x0:3.8,x1:6.3,z0:-3.4,z1:7.2};
  const plaza:Pt[]=[[-X,-Z],[EAR,-Z],[EAR,EARZ],[X,EARZ],[X,Z],[NOTCH.x1,Z],[NOTCH.x1,NOTCH.z],[NOTCH.x0,NOTCH.z],[NOTCH.x0,Z],[-X,Z]];
  const hole:Pt[]=[[ST.x0,ST.z0-.2],[ST.x1,ST.z0-.2],[ST.x1,ST.z1],[ST.x0,ST.z1]];
  w.addSurface(plaza.map(s.out),Y,[hole.map(s.out)],.4);
  A.prism(plaza,Y-.4,Y-.02,'concrete',STUCCO,undefined,[hole]);A.cap(plaza,Y,panel,PAVE,[1.8,.3,0,0],[hole]);
  A.wall(plaza,Y-.75,Y-.01,'plaster',STUCCO);

  // Ground floor. The west side stands in the slope, with rooms no visitor's photo shows.
  const floor:Pt[]=[[BACK,-Z],[X,-Z],[X,Z],[BACK,Z]];
  s.floor(floor,G);A.prism(floor,G-2.6,G-.02,'concrete',0x8e8b84);A.cap(floor,G,panel,0x96938c,[1.2,1.2,0,0]);
  const back:Pt[]=[[-X,-Z],[BACK,-Z],[BACK,Z],[-X,Z]];
  w.addPoly(back.map(s.out),22,Y-.1);A.wall(back,23.5,Y-.4,'plaster',STUCCO);
  const core:Pt[]=[[-5.4,-2.6],[ST.x0-.05,-2.6],[ST.x0-.05,8.4],[7,8.4],[7,15.2],[-5.4,15.2]];
  w.addPoly(core.map(s.out),G-3,Y-.1);
  A.wall(core,G,Y-.4,panel,BRICK,[.29,.075,0,0]);
  for(const z of[.6,3.4,8.8,11.6])N.box(.06,2.2,1,'metal',DARK,{x:-5.43,y:G,z});

  // Columns, square and slender. Those by the car park carry the troughs. Further south they rise past the roof as open frames.
  const rows=[21.35,14.6,9.4,4.2,-1,-6.2,-11.4,-16.6,-21.35],TOP=Y+3.6;
  const column=(x:number,z:number,y1:number,y0=G)=>{A.box(.45,y1-y0,.45,'concrete',CONCRETE,{x,y:y0,z,skip:'y'});s.block([[x-.225,z-.225],[x+.225,z-.225],[x+.225,z+.225],[x-.225,z+.225]],y0-2.5,y1)};
  rows.forEach((z,i)=>{column(14.55,z,i<4?TOP:Y-.4,G-1);if(z<21)column(9.5,z,i<4?TOP:Y-.4);if(z<-6.3)column(-1.5,z,Y-.4)});
  for(const[a,b]of[[21.35,14.6],[14.6,9.4],[9.4,4.2]])A.box(.4,.75,a-b+.45,'concrete',CONCRETE,{x:14.55,y:TOP-.75,z:(a+b)/2});
  for(const z of[14.6,9.4,4.2])A.box(5.05,.75,.4,'concrete',CONCRETE,{x:12.03,y:TOP-.75,z});
  A.box(.4,.75,5.2,'concrete',CONCRETE,{x:9.5,y:TOP-.75,z:12});
  // Deep troughs step up and down along the car park side, full of green.
  for(let i=0;i<rows.length-2;i++){const a=rows[i],b=rows[i+1],up=i&1?.55:.12,z=(a+b)/2,l=a-b;
    A.box(.24,.8,l,'concrete',CONCRETE,{x:14.73,y:Y+up,z});if(i>2)A.box(.6,1.25,.24,'concrete',CONCRETE,{x:14.55,y:Y+.1,z:b+.12});
    A.box(.12,.55,l,'concrete',0xa7a399,{x:14.25,y:Y,z});
    for(let k=0;k<3;k++)s.tree(k===1?'fern':'shrub',14.5,lin(a,b,(k+.5)/3),{y:Y+.45,h:.75+.2*((i+k)%2),spread:1.1})}
  wall([14.19,Z],[14.19,EARZ],Y-.3,Y+1.4);

  // Copper-brown sheets shade the edge of the car park, with a pale green seam between them.
  const C0=9.4,C1=-16.6;for(let i=0;i<5;i++){const a=lin(C0,C1,i/5),b=lin(C0,C1,(i+1)/5),e=i<4?.55:0,P=(x:number,z:number):V3=>[x,x<16?Y-.5:Y-1.05,z];
    A.quad(P(14.9,a),P(14.9,b+e),P(18.3,b+e),P(18.3,a),panel,COPPER,[1.15,90,0,0]);if(e)A.quad(P(14.9,b+e),P(14.9,b),P(18.3,b),P(18.3,b+e),panel,PATINA,PLAIN)}
  A.beam([18.3,Y-1.1,C0],[18.3,Y-1.1,C1],.08,.14,'metal',COPPER);
  for(const z of rows.slice(2,8))N.beam([14.7,Y-.62,z],[18.25,Y-1.17,z],.08,.14,'metal',DARK);

  // Dark timber slats carry the name towards the entrance road.
  for(let z=8.45;z<15.2;z+=.16)N.box(.05,3.9,.08,'timber',SLAT,{x:7.08,y:G+.05,z,skip:'y'});
  s.far.quad([7.08,G,8.4],[7.08,G,15.2],[7.08,Y-.5,15.2],[7.08,Y-.5,8.4],panel,SLAT,PLAIN);
  s.text('RIFLE RANGE',{x:7.16,y:G+2.75,z:11.8,h:Math.PI/2,size:.42,color:0xf4f1ea,font:'bold'});
  s.text('NATURE PARK',{x:7.16,y:G+2.15,z:11.8,h:Math.PI/2,size:.42,color:0xf4f1ea,font:'bold'});
  // Signs at the foot of the steps, as they read in October 2023.
  ['QUARRY WETLAND (430m)','COLUGO DECK (870m)','MACRITCHIE (3km)','RAIL CORRIDOR (330m)','BEAUTY WORLD (400m)','BUKIT TIMAH NATURE RESERVE (1km)'].forEach((t,i)=>s.text(t,{x:3.79,y:G+2.7-i*.17,z:-1.5,h:Math.PI/2,size:.085,maxW:1.8,color:0xffffff,font:'bold',back:{color:DARK,pad:.025,depth:.02}}));

  // The steps: three, a landing, twelve, a landing, eleven. They are solid below, and climb south along the brick wall.
  const R=(Y-G)/26,sm=(ST.x0+ST.x1)/2,sw=ST.x1-ST.x0,line:Pt[]=[[sm,ST.z0],[sm,-2.5],[sm,-.9],[sm,2.7],[sm,3.9],[sm,ST.z1]],ys=[0,3,3,15,15,26].map(k=>G+k*R);
  w.addStrip(line.map(s.out),sw,ys);s.under(line,sw-.1,ys);
  for(let i=1;i<line.length;i++){const a=line[i-1][1],b=line[i][1],n=Math.round((ys[i]-ys[i-1])/R),m=n||1;
    for(let k=0;k<m;k++){const z0=lin(a,b,k/m),z1=lin(a,b,(k+1)/m),y=ys[i-1]+(n?k+1:0)*R;A.box(sw,y-G,z1-z0,'concrete',0x8d8b86,{x:sm,y:G,z:(z0+z1)/2});if(n)N.box(sw-.05,.012,.06,'metal',0x55585a,{x:sm,y,z:z0+.04})}
    wall([ST.x1,a],[ST.x1,b],G-1,Math.max(ys[i-1],ys[i])+1.1)}
  rail(A,N,line.map((p,i)=>[ST.x1-.06,ys[i],p[1]] as V3),{...FENCE,post:1.5,wires:[.6]});
  A.tube(line.map((p,i)=>[ST.x0+.06,ys[i]+.95,p[1]] as V3),.03,'timber',TIMBER,5,20);
  // Round the well above.
  guard(level([[ST.x0-.05,ST.z1],[ST.x0-.05,ST.z0-.2],[ST.x1+.05,ST.z0-.2],[ST.x1+.05,ST.z1]],Y),{...FENCE,wires:[.3,.65]});

  // Edges of the plaza: a pale parapet round the west, rails over the drop, dark bars by the boardwalk.
  const parapet=(a:Pt,b:Pt)=>{A.box(Math.abs(b[0]-a[0])+.2,1.05,Math.abs(b[1]-a[1])+.2,'plaster',STUCCO,{x:(a[0]+b[0])/2,y:Y,z:(a[1]+b[1])/2});wall(a,b,Y-.3,Y+1.15)};
  parapet([-14.7,-21.55],[-14.7,21.55]);parapet([-14.7,-21.55],[-1.5,-21.55]);parapet([-14.7,21.55],[NOTCH.x0-.15,21.55]);
  guard(level([[-1.5,-21.6],[nx[0]+.05,-21.6]],Y),BARS);guard(level([[nx[1]-.05,-21.6],[EAR-.1,-21.6],[EAR-.1,EARZ+.1],[14.19,EARZ+.1]],Y),BARS);
  guard(level([[NOTCH.x0-.1,21.6],[NOTCH.x0-.1,NOTCH.z-.1],[NOTCH.x1+.1,NOTCH.z-.1],[NOTCH.x1+.1,21.6],[sx[0]+.05,21.6]],Y),{...FENCE,wires:[.3,.65]});
  guard(level([[sx[1]-.05,21.6],[14.25,21.6]],Y),BARS);

  // Planters, a dark pergola and a map board on the plaza. The way across stays clear.
  const planter=(x0:number,z0:number,x1:number,z1:number,trees:number)=>{const p:Pt[]=[[x0,z0],[x1,z0],[x1,z1],[x0,z1]];A.wall(p,Y,Y+.5,'plaster',STUCCO);A.cap(p,Y+.42,'turf',0x54462f);s.block(p,Y-.2,Y+.6);
    const n=Math.max(2,Math.round((x1-x0)/1.4));for(let i=0;i<n;i++){const x=lin(x0,x1,(i+.5)/n);s.tree(i&1?'fern':'shrub',x,(z0+z1)/2+(i&1?.35:-.35),{y:Y+.42,h:.9});if(i%2===0&&i/2<trees)s.tree('tembusu',x,(z0+z1)/2,{y:Y+.42,h:3.4,spread:1.8})}};
  planter(-3.5,13.4,2.6,16.2,2);planter(-6,-10.4,3,-7.8,3);planter(-13.6,-19.8,-7,-18,0);
  for(const x of[-13,-10.2,-7.4]){for(const z of[4,9]){A.box(.16,2.7,.16,'metal',DARK,{x,y:Y,z});const p=s.out([x,z]);w.addPost(p[0],p[1],.12,Y-.2,Y+2.7)}A.box(.12,.22,5.6,'metal',DARK,{x,y:Y+2.6,z:6.5})}
  for(let z=4;z<9.2;z+=.5)N.box(6.2,.1,.06,'metal',DARK,{x:-10.2,y:Y+2.82,z});
  A.box(.1,1.5,1.3,'metal',0x2f5a40,{x:9.5,y:Y+.6,z:7});N.box(.02,1.15,1.1,'plastic',0xeeeade,{x:9.56,y:Y+.7,z:7});for(const z of[6.45,7.55])N.box(.08,.7,.08,'metal',DARK,{x:9.5,y:Y,z,skip:'y'});wall([9.5,6.35],[9.5,7.65],Y-.2,Y+2);
  // A leaning lamp by the boardwalk, with a colugo at its tip.
  A.bar([8.65,Y-1.2,22],[7.75,Y+4.2,22.2],.07,'metal',0x5b6468,8,.05);A.bar([7.75,Y+4.2,22.2],[8.9,Y+4.35,22],.035,'metal',0x5b6468);N.quad([8.2,Y+4.2,22],[8.6,Y+3.95,22.3],[9,Y+4.25,22],[8.6,Y+4.4,21.7],'metal',0x3a4144);

  // Below: palms in the open strip, timber bollards by the car park, green on the bank where the floor stands clear of the ground.
  for(const[x,h]of[[-2.6,3.4],[.4,4.2],[3.6,3]])s.tree('fanpalm',x,20.6,{y:G,h});for(let x=-3.4;x<6;x+=1.1)s.tree('fern',x,20.9,{y:G,h:.8});
  for(let z=13;z>-4;z-=1.45){N.box(.16,.95,.34,'timber',0x9a6a42,{x:15.1,y:G-.5,z});const p=s.out([15.1,z]);w.addPost(p[0],p[1],.12,G-1,G+.5)}
  for(let z=-5.2;z>-17;z-=1.15)for(const x of[15.7,16.9]){const p=s.out([x,z]);s.tree((z*20|0)%3?'shrub':'heliconia',x+.3*Math.sin(z*7),z,{y:c.ground(p[0],p[1]),h:1.1})}
  guard(level([[14.75,-4.6],[14.75,-21.6],[5.6,-21.6]],G),{...FENCE,wires:[.3,.65]});guard(level([[3,-21.6],[BACK,-21.6]],G),{...FENCE,wires:[.3,.65]});
  for(let x=7.4;x<12;x+=.17)N.box(.09,2.9,.04,'timber',SLAT,{x,y:G,z:-21.45,skip:'y'});

  // North, the ground path goes down to the car park road by steps.
  const foot=s.out([4.3,-25.5]),low=c.ground(foot[0],foot[1])+.03,k=Math.max(2,Math.round((G-low)/.17)),D:Pt[]=[[4.3,-Z],[4.3,-25.5]];
  w.addStrip(D.map(s.out),2.4,[G,low]);s.under(D,2.5,[G,low]);
  for(let i=0;i<k;i++){const y=G-(G-low)*i/k,z=lin(-Z,-25.5,(i+.5)/k);A.box(2.4,y-low+.6,3.8/k,'concrete',0x8d8b86,{x:4.3,y:low-.6,z})}
  for(const x of[3.05,5.55])guard([[x,G,-21.6],[x,low,-25.5]],{...FENCE,wires:[.6]});

  // Lamps in the ceiling.
  for(const z of[17.4,12,6.8,1.6,-3.6,-8.8,-14,-19])for(const x of[8.3,12.1])N.box(.22,.03,.22,'emissive',0xffe2b8,{x,y:Y-.44,z});
  s.done()
}
