import * as T from 'three';
import {MAP,Shore,shape,tide,way,type Ctx,type Pt,type V3} from './bits';import {inset,lin,outline} from './shapes';import {along,centroid,dist,inPoly,offsetLine,segDist} from '../../core/geo';import {SENTOSA_SAND,sentosaWild} from './hints';
// Sentosa's south shore: imported white sand behind rock islets, coconut palms leaning over it, the rope bridge and the twin timber towers at
// the southern tip, the steel walk up to Fort Siloso.
const M=MAP.sentosa;
const free=(x:number,z:number,d=2)=>!M.ways.some(w=>!w.b&&w.p.some((q,i)=>i>0&&Math.abs(q[0]-x)<90&&segDist(x,z,w.p[i-1],q)<d));
/** Palms on the sand and just behind it, denser away from the water, and a tide line of twigs. */
function grove(S:Shore,ring:Pt[],n:number,o:{keep?:(x:number,z:number)=>boolean;drift?:number}={}){const r=S.r,c=S.c,xs=ring.map(p=>p[0]),zs=ring.map(p=>p[1]),x0=Math.min(...xs)-16,x1=Math.max(...xs)+16,z0=Math.min(...zs)-16,z1=Math.max(...zs)+16,put:Pt[]=[];let k=0,dr=0;
  for(let i=0;i<n*40&&(k<n||dr<(o.drift??0));i++){
    const x=lin(x0,x1,r()),z=lin(z0,z1,r());
    const drift=dr<(o.drift??0)&&inPoly(x,z,ring),plant=k<n&&sentosaHand(x,z)&&(!o.keep||o.keep(x,z));
    if(!drift&&!plant)continue;
    const d=S.shore(x,z);
    if(drift&&d>2.5&&d<4.5){dr++;S.drift(x,z,.5+r()*2.2,r()*6.3);continue}
    if(!plant||d<9||r()>.12+d*d/900||!free(x,z)||put.some(q=>dist(q,[x,z])<2.6)||c.world.blocked(x,z,c.ground(x,z),1.4))continue;
    put.push([x,z]);k++;const u=r();c.kit.veg.add(u<.9?'coconut':'seaalmond',x,z,{h:u<.9?8+r()*7.5:6+r()*3})
  }}
const sentosaHand=(x:number,z:number)=>!sentosaWild(x,z);
/** Two sunbeds under a parasol, in rows facing the sea. */
function beds(S:Shore,at:Pt,h:number,n:number,rows:number,col:number){for(let j=0;j<rows;j++)for(let i=0;i<n;i++){const u=(i-(n-1)/2)*3.6,v=-j*3.8,x=at[0]+Math.cos(h)*u+Math.sin(h)*v,z=at[1]+Math.sin(h)*u-Math.cos(h)*v;if(S.shore(x,z)<4)continue;const y=S.g(x,z),q=(a:number,t:number,b:number):V3=>S.P(x+Math.cos(h)*a+Math.sin(h)*b,y+t,z+Math.sin(h)*a-Math.cos(h)*b);
    const p=q(0,0,0);S.n.bar(p,q(0,2.35,0),.03,'timber',0xb99a70,6);S.a.cyl(1.35,.05,.5,'fabric',col,{x:p[0],y:y+2,z:p[2]},8,true);for(const s of[-.95,.95]){const e=q(s,0,-.1),b=q(s,0,-.95);S.n.box(.62,.1,1.35,'fabric',0xe9e6de,{x:e[0],y:y+.3,z:e[2],ry:-h});S.n.box(.62,.09,.75,'fabric',0xe9e6de,{x:b[0],y:y+.46,z:b[2],ry:-h,rx:.62});S.n.box(.5,.28,1.5,'timber',0x9a7a55,{x:e[0],y,z:e[2],ry:-h})}S.c.world.addPost(x,z,.3,y-1,y+.6)}}
function islets(S:Shore,b:[number,number,number,number],step=1.9){/* Rock edges: wherever built land meets the sea with no sand on the plan. */const ps=SENTOSA_SAND;let n=0;for(let x=b[0];x<b[2]&&n<620;x+=step)for(let z=b[1];z<b[3]&&n<620;z+=step){const d=S.shore(x,z);if(d<-1.6||d>.9||ps.some(p=>inPoly(x,z,p)||p.some((q,i)=>segDist(x,z,q,p[(i+1)%p.length])<5)))continue;n++;S.rock(x+S.r()-.5,lin(.1,1.5,(d+1.6)/2.5),z+S.r()-.5,1.0+.6*S.r(),0x9a9080)}}
export function palawan(c:Ctx){const S=new Shore(c,-3830,4060,61,900),A:Pt=[-3799,4036],B:Pt=[-3845,4081],L=dist(A,B),ux=(B[0]-A[0])/L,uz=(B[1]-A[1])/L,h=Math.atan2(ux,-uz),gA=Math.max(1.2,c.ground(-3786,4024)),gB=Math.max(1.2,c.ground(-3850,4087)),top=3.3;
  const at=(t:number,o=0):Pt=>[A[0]+ux*L*t-uz*o,A[1]+uz*L*t+ux*o],Y=(t:number)=>top-1.15*4*t*(1-t),W=1.7;
  // The deck: planks on two ropes, swaying low in the middle, with net sides hung from the main ropes.
  const N=34,line=Array.from({length:N+1},(_,i)=>at(i/N)),yf=(x:number,z:number)=>Y(Math.min(1,Math.max(0,((x-A[0])*ux+(z-A[1])*uz)/L)));S.deck(line,W,yf,{color:0x83684c,thick:.05});for(let i=0;i<L/.34;i++){const t=(i+.5)*.34/L;if(t>1)break;const p=at(t);const e=S.P(p[0],Y(t)+.005,p[1]);S.n.box(W-.06,.05,.27,'timber',i%5===2?0x9b8260:i%3?0x86694a:0x735a41,{x:e[0],y:e[1],z:e[2],ry:-h})}
  const rope=0x4b4136,HT=7.4,post=1.55,main=(t:number)=>lin(Y(t)+1.05,HT,Math.pow(Math.abs(2*t-1),2.1));
  for(const s of[-1,1]){
    const o=s*(W/2+.06),cable=(t:number)=>at(t,lin(o,s*post,Math.abs(2*t-1)));
    const pts:V3[]=[];for(let i=0;i<=26;i++){const p=cable(i/26);pts.push(S.P(p[0],main(i/26),p[1]))}S.a.tube(pts,.05,'rope',rope,6,52);
    for(const y of[.05,.55,1.05]){const q:V3[]=[];for(let i=0;i<=22;i++){const p=at(i/22,o);q.push(S.P(p[0],Y(i/22)+y,p[1]))}S.a.tube(q,y>1?.035:.02,'rope',y>1?rope:0xb9b1a0,5,44)}
    for(let i=1;i<L/1.15;i++){const t=i*1.15/L;if(t>=1)break;const p=at(t,o),q=cable(t);S.a.bar(S.P(p[0],Y(t),p[1]),S.P(q[0],main(t),q[1]),.014,'rope',0xd8d3c4,4);const p2=at(Math.min(1,t+1.15/L),o);S.n.bar(S.P(p[0],Y(t)+.05,p[1]),S.P(p2[0],Y(t)+1.05,p2[1]),.009,'rope',0xc2bba9,3);S.n.bar(S.P(p[0],Y(t)+1.05,p[1]),S.P(p2[0],Y(t)+.05,p2[1]),.009,'rope',0xc2bba9,3)}
    c.world.addRail([at(0,o),at(1,o)],0,top+1.1)}
  // The concrete forks bend at each joint. Both sides of a bend share a ring,
  // including on the smaller branches, so the sky cannot show through the joint.
  const fork=(rings:[V3,number][])=>S.a.surf(8,rings.length,(u,v)=>{
    const i=Math.round(v*rings.length),[p,r]=rings[Math.min(i,rings.length-1)];
    if(i===rings.length)return p;
    return [p[0]+r*Math.sin(u*2*Math.PI),p[1],p[2]+r*Math.cos(u*2*Math.PI)]
  },'concrete',0xb3aa9a);
  for(const [t,g] of [[0,gA],[1,gB]])for(const s of[-1,1]){
    const b=at(t,s*post),r=S.r,k=S.P(b[0],0,b[1]);
    const bend=(y:number,width=.44):V3=>[k[0]+(r()-.5)*width,y,k[2]+(r()-.5)*width];
    const p1=bend(3),p2=bend(5.6),p3=bend(HT+.2,.16);
    fork([[[k[0],-2,k[2]],.5],[p1,.42],[p2,.35],[p3,.24]]);
    for(let i=0;i<4;i++){
      const a=r()*6.3,m=i<2?p3:p2,e:V3=[m[0]+Math.cos(a)*(.8+r()*.6),m[1]+.5+r(),m[2]+Math.sin(a)*(.8+r()*.6)];
      const tip:V3=[e[0]+(r()-.5)*.8,e[1]+.5,e[2]+(r()-.5)*.8];
      fork([[m,.2],[e,.09],[tip,.03]])
    }
    const edge=at(t,s*(W/2+.06));
    for(const dy of [.05,.55,1.05]){
      const y=top+dy;
      S.a.bar(S.P(edge[0],y,edge[1]),S.P(b[0],y,b[1]),dy>1?.035:.02,'rope',dy>1?rope:0xb9b1a0,5)
    }
    c.world.addPost(b[0],b[1],.5,g-3,HT);
    S.a.lathe([[.95,0],[.8,.5],[.5,1.1]],'rock',0x9b9282,{x:k[0],y:Math.max(-.2,g-1.2),z:k[2]},9)
  }
  for(const t of[0,1]){const p=at(t,-post),q=at(t,post);S.a.bar(S.P(p[0],6.3,p[1]),S.P(q[0],6.3,q[1]),.2,'concrete',0xb3aa9a,7)}
  // Ramps off both ends.
  const a2:Pt=[A[0]-ux*17,A[1]-uz*17],b2:Pt=[B[0]+ux*9,B[1]+uz*9];for(const[p,q]of[[A,a2],[B,b2]] as [Pt,Pt][]){const g=Math.max(1.0,c.ground(q[0],q[1])),l:Pt[]=[p,[lin(p[0],q[0],.25),lin(p[1],q[1],.25)],q];S.deck(l,2.6,(x,z)=>{const d=dist([x,z],p)/dist(q,p);return d<.25?top:lin(top,g+.05,(d-.25)/.75)},{color:0x8f7454,thick:.12,piles:3.5,foot:()=>-2});for(const s of[-1,1])S.rail(offsetLine(l,s*1.22),(x,z)=>{const d=dist([x,z],p)/dist(q,p);return d<.25?top:lin(top,g+.05,(d-.25)/.75)},{mat:'timber',color:0x7b6146,gap:0,top:.09,post:2.2})}
  // Twin lookout towers with a bridge between their top floors.
  const ring=outline(M,'w163201852'),mc=centroid(ring),far=ring.reduce((a,p)=>dist(p,mc)>dist(a,mc)?p:a,ring[0]),dl=dist(far,mc)||1,ax:Pt=[(far[0]-mc[0])/dl,(far[1]-mc[1])/dl],th=Math.atan2(ax[0],-ax[1]),G=Math.max(1.6,c.ground(mc[0],mc[1])),q=(u:number,t:number,v:number):V3=>S.P(mc[0]+Math.cos(th)*u+Math.sin(th)*v,G+t,mc[1]+Math.sin(th)*u-Math.cos(th)*v),w=(u:number,v:number):Pt=>[mc[0]+Math.cos(th)*u+Math.sin(th)*v,mc[1]+Math.sin(th)*u-Math.cos(th)*v],TM=0x4a3222,LV=[4.1,8.2],R=3.3,D=8.6;
  const slab=(u0:number,v0:number,u1:number,v1:number,y:number)=>{S.a.beam(q((u0+u1)/2,y-.09,v0),q((u0+u1)/2,y-.09,v1),Math.abs(u1-u0),.16,'timber',0x6b4d34);c.world.addSurface([w(u0,v0),w(u1,v0),w(u1,v1),w(u0,v1)],G+y)};
  for(const s of[-1,1]){const V=s*D;for(const[i,j]of[[-1,-1],[1,-1],[1,1],[-1,1]]){S.a.bar(q(i*R,-1,V+j*R),q(i*R,LV[1]+2.7,V+j*R),.2,'timber',TM,8);const p=w(i*R,V+j*R);c.world.addPost(p[0],p[1],.24,G-1,G+11)}
    for(const y of[0,LV[0]])for(const i of[-1,1]){S.n.bar(q(i*R,y+.4,V-R),q(i*R,y+3.7,V+R),.07,'timber',TM,5);S.n.bar(q(i*R,y+.4,V+R),q(i*R,y+3.7,V-R),.07,'timber',TM,5)}
    // Floors leave the flight open along one side.
    slab(-R+1.5,V-R,R,V+R,LV[0]);slab(-R,V-R,-R+1.5,V-R+.9,LV[0]);slab(-R,V-R,R-1.5,V+R,LV[1]);slab(R-1.5,V+R-.9,R,V+R,LV[1]);
    const fl=(u:number,v0:number,v1:number,y0:number,y1:number)=>{for(let i=0;i<15;i++){const t=(i+.5)/15,e=q(u,lin(y0,y1,t+.5/15)-.05,lin(v0,v1,t));S.n.box(1.3,.06,.36,'timber',0x6f5138,{x:e[0],y:e[1],z:e[2],ry:-th})}for(const e of[-.68,.68])S.a.beam(q(u+e,y0,v0),q(u+e,y1,v1),.07,.26,'timber',TM);for(const e of[-.68,.68]){S.n.bar(q(u+e,y0+1,v0),q(u+e,y1+1,v1),.035,'timber',TM,5)}c.world.addStrip([w(u,v0),w(u,v1)],1.4,[G+y0,G+y1])};
    fl(-R+.75,V+R+1.6,V-R+.9,.02,LV[0]);fl(R-.75,V-R+.4,V+R-.9,LV[0],LV[1]);
    for(const y of LV){const open=y>5?-s:0,sides:[Pt,Pt,number][]=[[[-R,-R],[R,-R],-1],[[R,-R],[R,R],0],[[R,R],[-R,R],1],[[-R,R],[-R,-R],0]];for(const[a,b,side]of sides){if(side&&side===open){for(const e of[-1,1])S.rail([w(e*R,V+side*R),w(e*1.1,V+side*R)],G+y,{mat:'timber',color:TM,gap:.16,bar:.045,top:.08,post:1.6})}else if(!(y<5&&side===0&&a[0]<0))S.rail([w(a[0],V+a[1]),w(b[0],V+b[1])],G+y,{mat:'timber',color:TM,gap:.16,bar:.045,top:.08,post:1.6})}}
    // Two shingled roofs, one above the other, with a lit band of louvres between them.
    const yy=LV[1]+2.6,roof=(e:number,y:number,rise:number,cut:number)=>{const k=e*cut,t=y+rise*(1-cut);for(const[a,b]of[[[-1,-1],[1,-1]],[[1,-1],[1,1]],[[1,1],[-1,1]],[[-1,1],[-1,-1]]] as [Pt,Pt][]){const A=q(a[0]*e,y,V+a[1]*e),B=q(b[0]*e,y,V+b[1]*e),C=q(b[0]*k,t,V+b[1]*k),E=q(a[0]*k,t,V+a[1]*k);S.a.tri(A,C,B,'timber',0x57442f);if(cut)S.a.tri(A,E,C,'timber',0x57442f);S.n.tri(A,B,C,'timber',0x3a2818);if(cut)S.n.tri(A,C,E,'timber',0x3a2818);S.a.beam(A,B,.12,.2,'timber',0x3f2a1b)}};
    roof(R+1.25,yy,2.9,.46);{const o=q(0,yy+1.5,V);S.a.box(3.7,.75,3.7,'timber',0x3f2a1b,{x:o[0],y:G+yy+1.5,z:o[2],ry:-th});S.a.box(3.74,.34,3.74,'emissive',0xffcf8a,{x:o[0],y:G+yy+1.72,z:o[2],ry:-th})}roof(2.75,yy+2.2,1.9,0);S.a.lathe([[.22,0],[.12,.4],[.02,.9]],'timber',0x3f2a1b,{x:q(0,0,V)[0],y:G+yy+4.0,z:q(0,0,V)[2]},8);
    for(const y of[LV[0]-.35,yy-.15])for(const i of[-1.6,1.6]){const o=q(i,y,V);S.n.box(.16,.1,.7,'emissive',0xffcf8a,{x:o[0],y:o[1],z:o[2],ry:-th})}c.kit.props.pool(w(0,V)[0],w(0,V)[1],9,0xffc98a,1)}
  slab(-1.1,-D+R,1.1,D-R,LV[1]);for(const s of[-1,1]){S.rail([w(s*1.1,-D+R),w(s*1.1,D-R)],G+LV[1],{mat:'timber',color:TM,gap:.16,bar:.045,top:.08,post:1.8});S.a.beam(q(s*.9,LV[1]-.35,-D+R),q(s*.9,LV[1]-.35,D-R),.16,.34,'timber',TM)}
  S.board(-3845.5,4092,Math.atan2(A[0]-B[0],-(A[1]-B[1])),'The Southernmost Point of Continental Asia',{w:3.2,H:.9,back:0x6b4e33,size:.17});
  for(const a of M.areas)if(a.k==='beach'&&/Palawan/.test(a.n??''))grove(S,a.p,a.p.length>40?95:0,{drift:14});for(const id of['w482119905'])grove(S,shape(M,id),10,{drift:4});islets(S,[-3910,4040,-3780,4170]);
  // The islet itself: tall palms round the towers, scrub on the rocks.
  for(let i=0,k=0;i<600&&k<34;i++){const x=-3905+S.r()*120,z=4045+S.r()*110,d=S.shore(x,z);if(d<2||inPoly(x,z,inset(ring,-1.5))||dist([x,z],b2)<4||segDist(x,z,A,B)<4||!free(x,z,1.8))continue;k++;c.kit.veg.add(S.r()<.6?'coconut':'seaalmond',x,z,{h:6+S.r()*6})}
  S.done()}
export function siloso(c:Ctx){const S=new Shore(c,-4760,3420,71,1000),main=shape(M,'w42067604');
  grove(S,main,270,{drift:26});for(const id of['w159636075','w684974366','r9577029','r9577028'])grove(S,shape(M,id),id==='r9577028'?14:24,{drift:4});islets(S,[-5010,3320,-4400,3740],2.3);
  // Loungers in front of the beach clubs, facing the lagoon.
  for(const[x,z,n,r,col]of[[-4618,3470,7,2,0xe8e2d2],[-4562,3530,7,2,0x3f7f8e],[-4478,3592,5,2,0xd9d2c0],[-4735,3408,5,1,0xc9573a]] as number[][]){let bx=x,bz=z;for(let k=0;k<60&&S.shore(bx,bz)>9;k++){const g=[S.shore(bx+2,bz)-S.shore(bx-2,bz),S.shore(bx,bz+2)-S.shore(bx,bz-2)],l=Math.hypot(...g)||1;bx-=g[0]/l;bz-=g[1]/l}const g=[S.shore(bx+3,bz)-S.shore(bx-3,bz),S.shore(bx,bz+3)-S.shore(bx,bz-3)];beds(S,[bx,bz],Math.atan2(-g[0],g[1]),n,r,col)}
  // Six coloured letters, taller than a person, leaning on each other, on the sand and facing the land.
  {const at:Pt=[-4503.8,3552.1],grad=():Pt=>{const g:Pt=[S.shore(at[0]+3,at[1])-S.shore(at[0]-3,at[1]),S.shore(at[0],at[1]+3)-S.shore(at[0],at[1]-3)],l=Math.hypot(...g)||1;return[g[0]/l,g[1]/l]};for(let k=0;k<60&&S.shore(...at)>15;k++){const g=grad();at[0]-=g[0];at[1]-=g[1]}
    // Block letters cut from thick slab: a tall red S, a yellow cube for the I, and the rest tumbling to the right.
    const g=grad(),y=c.ground(...at)-.06,R:Pt=[g[1],-g[0]],ribbon=(pts:Pt[],w:number,o:{x:number;y:number;k:number;kx?:number;tilt?:number;z?:number;d:number;col:number})=>{const ct=Math.cos(o.tilt??0),st=Math.sin(o.tilt??0),f=(p:Pt,v:number):V3=>{const a=p[0]*(o.kx??o.k),b=p[1]*o.k,X=o.x+a*ct+b*st-4.2,Z=(o.z??0)+v;return S.P(at[0]+R[0]*X+g[0]*Z,y+o.y-a*st+b*ct,at[1]+R[1]*X+g[1]*Z)},l=offsetLine(pts,-w/2),r=offsetLine(pts,w/2),D=o.d/2,Q=(a:V3,b:V3,c:V3,d:V3)=>{S.a.quad(a,b,c,d,'plastic',o.col);S.a.quad(d,c,b,a,'plastic',o.col)};for(let i=1;i<pts.length;i++){Q(f(l[i-1],D),f(r[i-1],D),f(r[i],D),f(l[i],D));Q(f(l[i-1],-D),f(r[i-1],-D),f(r[i],-D),f(l[i],-D));Q(f(l[i-1],-D),f(l[i-1],D),f(l[i],D),f(l[i],-D));Q(f(r[i-1],-D),f(r[i-1],D),f(r[i],D),f(r[i],-D))}for(const i of[0,pts.length-1])Q(f(l[i],-D),f(l[i],D),f(r[i],D),f(r[i],-D))},
      SS:Pt[]=[[.87,.72],[.8,.83],[.66,.88],[.48,.89],[.28,.86],[.15,.76],[.14,.65],[.26,.56],[.5,.5],[.74,.43],[.86,.33],[.85,.22],[.7,.13],[.5,.11],[.3,.13],[.17,.2],[.12,.31]],OO:Pt[]=Array.from({length:21},(_,i)=>[.5+.36*Math.sin(i/20*6.283),.5+.36*Math.cos(i/20*6.283)]);
    ribbon(SS,.24,{x:0,y:0,k:3.1,kx:2.75,d:1.15,col:0xc8371c});ribbon([[0,.5],[1,.5]],1,{x:2.62,y:0,k:.85,kx:1.05,d:1.0,col:0xe0b417});ribbon([[.18,1],[.18,.16],[1,.16]],.32,{x:3.5,y:.5,k:1.85,kx:1.6,tilt:.0-.26,d:.8,col:0xe6c81c});ribbon(OO,.28,{x:4.75,y:0,k:1.75,kx:1.65,d:1.1,z:-.25,col:0x1f4a2a});ribbon(SS,.25,{x:5.95,y:1.05,k:1.7,kx:1.9,tilt:.2,d:.85,col:0x3a8fd6});ribbon(OO,.28,{x:7.15,y:0,k:1.6,kx:1.4,d:1.0,z:-.1,tilt:.1,col:0x474a63});
    for(const[u,v]of[[-6.5,-4],[5.6,-3.5],[7.4,-1],[-7.5,1.5],[6.6,3.5]])c.kit.veg.add('coconut',at[0]+R[0]*u+g[0]*v,at[1]+R[1]*u+g[1]*v,{h:8+S.r()*4});
    c.world.addWall([at[0]-R[0]*4.4,at[1]-R[1]*4.4],[at[0]+R[0]*4.5,at[1]+R[1]*4.5],y-1,y+3)}
  {const p=shape(M,'w159636081'),top=1.95;
    S.a.prism(p.map(S.L),top-.2,top,'timber',0x8a6f50);
    c.world.addSurface(p,top);
    const [end,foot]=along(way(M,'w201585697'),12),base=c.ground(foot.x,foot.z);
    const overlap=.4,toe:Pt=[foot.x,foot.z],lip:Pt=[end.x-overlap*Math.sin(end.h),end.z+overlap*Math.cos(end.h)];
    S.deck([toe,lip],2.4,(x,z)=>lin(base,top,dist(toe,[x,z])/dist(toe,lip)),{color:0x8a6f50,thick:.2,piles:3.5});
    const e=inset(p,.45);for(const q of along([...e,e[0]],6)){const b=S.P(q.x,0,q.z);S.a.bar([b[0],-3,b[2]],[b[0],1.85,b[2]],.2,'plastic',0x7f7a6f,8)}}
  for(const w of M.points.filter(p=>/^(waste_basket|information|toilets)$/.test(p.k)&&p.x<-4400))if(w.k==='waste_basket')S.bin(w.x,w.z);S.done()}
export function tanjong(c:Ctx){const S=new Shore(c,-3350,4330,81,900);for(const id of['w35402864','w684974300'])grove(S,shape(M,id),id==='w35402864'?110:12,{drift:id==='w35402864'?18:2});islets(S,[-3560,4250,-3080,4560],2.3);
  const at=tide(S,[[-3430,4260],[-3330,4330]],40,11)[1];if(at)beds(S,[at.x,at.z],at.h,8,2,0xe9e4d6);S.done()}
/** Fort Siloso Skywalk: a white steel walk on slim columns through the tree tops, reached by a lift tower with stairs wound round it. */
export function skywalk(c:Ctx){const S=new Shore(c,-5120,2950,91,1200),line=[...way(M,'w689102103'),...way(M,'w689102105').slice(1)],E=line[line.length-1],yE=c.ground(...E)+.15,yT=Math.max(yE+2.5,c.ground(...line[0])+22),Ltot=line.reduce((s,p,i)=>i?s+dist(p,line[i-1]):0,0),D=(x:number,z:number)=>{let s=0,b=1e9,o=0;for(let i=1;i<line.length;i++){const a=line[i-1],e=line[i],l=dist(a,e),t=Math.min(1,Math.max(0,((x-a[0])*(e[0]-a[0])+(z-a[1])*(e[1]-a[1]))/(l*l))),q=Math.hypot(x-lin(a[0],e[0],t),z-lin(a[1],e[1],t));if(q<b){b=q;o=s+l*t}s+=l}return o/Ltot},Y=(x:number,z:number)=>lin(yT,yE,D(x,z)),dense=along(line,6).map(q=>[q.x,q.z] as Pt);dense.push(E);const W=2.8,white=0xdfe3e2;
  S.deck(dense,W,Y,{mat:'concrete',color:0xa9a59b,thick:.14});for(const s of[-1,1]){const e=offsetLine(dense,s*(W/2-.05));S.rail(e,Y,{color:white,gap:.13,bar:.02,h:1.35,post:3,top:.07});for(let i=1;i<e.length;i++){const f=(p:Pt,d:number)=>S.P(p[0],Y(...p)+d,p[1]);S.a.beam(f(e[i-1],-1.15),f(e[i],-1.15),.18,.18,'plaster',white);S.a.bar(f(e[i-1],-.1),f(e[i],-1.15),.05,'plaster',white,5);S.a.bar(f(e[i],-1.15),f(e[i],-.1),.05,'plaster',white,5)}}
  for(const q of along(line,30,22)){const y=Y(q.x,q.z)-1.2,g=c.ground(q.x,q.z);if(y-g<3)continue;for(const s of[-1,1]){const b=S.P(q.x,0,q.z),cx=Math.cos(q.h)*s,cz=Math.sin(q.h)*s;S.a.bar([b[0]+cx*.25,g-1,b[2]+cz*.25],[b[0]+cx*.25,lin(g,y,.62),b[2]+cz*.25],.2,'plaster',white,8);S.a.bar([b[0]+cx*.25,lin(g,y,.62),b[2]+cz*.25],[b[0]+cx*1.3,y,b[2]+cz*1.3],.15,'plaster',white,7)}c.world.addPost(q.x,q.z,.5,g-1,y)}
  const a=line[0],b=line[1],l=dist(a,b),ox=-(b[0]-a[0])/l,oz=-(b[1]-a[1])/l,tc:Pt=[a[0]+ox*4,a[1]+oz*4],p=S.P(tc[0],0,tc[1]);
  const R=3.1,a0=Math.atan2(-oz,-ox);
  const cn=(k:number,r=R):Pt=>{
    const angle=a0+Math.PI/4+(k%4)*Math.PI/2;
    return [tc[0]+Math.cos(angle)*r*Math.SQRT2,tc[1]+Math.sin(angle)*r*Math.SQRT2]
  };
  // The ground drops across the tower. Embed the lift down to the low side
  // and start the stairs at that corner, clear of the central shaft.
  const grades=[0,1,2,3].map(k=>c.ground(...cn(k)));
  const entry=grades.indexOf(Math.min(...grades)),base=grades[entry]-1;
  S.a.box(3,yT-base+4,3,'concrete',0xb9b7ae,{x:p[0],y:base,z:p[2],ry:-Math.atan2(ox,-oz)});
  c.world.addPoly([0,1,2,3].map(k=>cn(k,1.5)),base,yT+4);
  {
    const first=grades[entry]+.03;
    // The last flight ends at corner 3 where the top landing begins.
    const tot=4*Math.max(1,Math.round((yT-first)/3.1))-1;
    const level=(k:number)=>k===entry?first:Math.max(grades[k%4]+.35,lin(first,yT,(k-entry)/(tot-entry)));
    for(let k=entry;k<tot;k++){
      const y=level(k),y1=level(k+1),p0=cn(k),p1=cn(k+1);
      const slope=(a:Pt,b:Pt)=>(x:number,z:number)=>lin(y,y1,Math.min(1,dist([x,z],a)/dist(a,b)));
      S.deck([p0,p1],1.5,slope(p0,p1),{mat:'concrete',color:0xb0ada4,thick:k===entry?.55:.16});
      const u=cn(k,R+.59),v=cn(k+1,R+.59);
      S.rail([u,v],slope(u,v),{color:white,gap:.16,bar:.02,post:3})
    }
    // Top landing between the last flight and the walk.
    {const o=(u:number,v:number):Pt=>[tc[0]+Math.cos(a0)*u-Math.sin(a0)*v,tc[1]+Math.sin(a0)*u+Math.cos(a0)*v];S.deck([o(1.7,0),o(4.3,0)],2.7,yT,{mat:'concrete',color:0xb0ada4,thick:.16});S.deck([cn(3),cn(4)],1.5,yT,{mat:'concrete',color:0xb0ada4,thick:.16});for(const s of[-1,1])S.rail([o(3.72,s*3.7),o(3.72,s*1.4)],yT,{color:white,gap:.16,bar:.02,post:3})}
    for(let k=0;k<4;k++){
      const foot=cn(k,R+.59),q=S.P(foot[0],0,foot[1]),bottom=c.ground(...foot)-1.5;
      S.a.bar([q[0],bottom,q[2]],[q[0],yT+3.2,q[2]],.14,'plaster',white,7);
      c.world.addPost(...foot,.14,bottom,yT+3.2)
    }
    S.a.box(9.4,.25,9.4,'plaster',white,{x:p[0],y:yT+3.2,z:p[2],ry:-Math.atan2(ox,-oz)})}
  S.done()}
void T;
