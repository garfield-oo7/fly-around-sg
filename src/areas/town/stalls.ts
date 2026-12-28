import {shared} from '../../core/card';import {lineShape,wide} from '../../kit/letters';import * as T from 'three';import {breathe} from '../../core/pace';
import {Model,Spot,clearOf,lin,off,sheet,wall,type Sample,type Site} from './kit';import {hourly,lampMat,spill,standing} from './hourly';import {shareLit} from './lit';import {veg} from './veg';import {hash} from '../../core/geo';
/* Market stalls: a steel frame under sagging canvas, stepped tables heaped with small goods, shirts, bags and lanterns hung from the front
   bar, baskets and cases on the ground. A stall is some thousands of triangles, so each kind is built once and stamped down the street. */
const C=new T.Color(),hex=(h:number,k:number)=>{C.set(h).multiplyScalar(k);return C.getHex()};
const rnd=(n:number)=>()=>{n=(n*1664525+1013904223)>>>0;return((n^n>>>15)>>>0)/4294967296};
const TOY=[0x9c3a34,0xc08a3e,0xb9ae95,0x35557c,0x3f6e58,0x9a4f6c,0xcfc4a6,0x5d8a94,0x7a4a3a,0xd6cfc0,0x2e3136,0x8a9a5a],CLOTH=[0x9a3b38,0x2f4c74,0xd4ccba,0x33393d,0x4d7a68,0xc29a4a,0x8b5a78,0x6d8fa3,0xc3785a];
/** A canvas lean-to: strips between ribs that belly down, a scalloped edge that lifts in the wind, grime along the ribs. */
function canopy(m:Model,w:number,d:number,H:number,a:number,b:number,r:()=>number){const n=Math.round(w/.56),z0=d/2+.12,z1=-d/2-.78,W=w+.36,ph=r()*9;
  const y=(u:number,v:number)=>H+.66-.62*Math.pow(v,1.12)-.055*Math.sin(Math.PI*u)*(.35+Math.sin(Math.PI*v))+.02*Math.sin(v*8+ph)*v;
  for(let i=0;i<n;i++){const x0=-W/2+W*i/n,x1=x0+W/n,c=i%2?b:a,k=.88+.14*r();
    m.surf(3,5,(u,v)=>[lin(x0,x1,u),y(u,v),lin(z0,z1,v)],'fabric',(u,v)=>hex(c,k*(.80+.2*Math.sin(Math.PI*u))*(1-.16*Math.pow(1-v,3))*(1-.10*Math.max(0,Math.sin(v*17+i*3.1+ph)))));
    m.surf(4,1,(u,v)=>{const l=.2+.07*Math.sin(Math.PI*u),s=v*l;return[lin(x0,x1,u),y(u,1)-s,z1-.02-.05*v*Math.sin(i*.9+ph+u)]},'fabric',(_,v)=>hex(c,k*(.95-.18*v)))}
  // Closed ends, the trim along the eaves and the ribs under it.
  for(const e of[-1,1])m.surf(6,1,(u,v)=>[e*W/2,lin(y(0,u),H-.02,v*(1-u)),lin(z0,z1,u)],'fabric',hex(a,.7));
  for(let i=0;i<=n;i+=2){const x=-W/2+W*i/n;for(let j=0;j<3;j++)m.beam([x*.99,y(0,j/3)-.03,lin(z0,z1,j/3)],[x*.99,y(0,(j+1)/3)-.03,lin(z0,z1,(j+1)/3)],.028,.028,'metal',0x9a9d9c)}}
/** A T-shirt on a hanger, `f` 0 facing the street or 1 seen edge on, with a print. */
function shirt(m:Model,x:number,y:number,z:number,ry:number,k:number,col:number,print:number){const s=new T.Shape([[-.17,-.62],[.17,-.62],[.18,-.2],[.27,-.3],[.34,-.2],[.17,0],[.06,.02],[0,-.03],[-.06,.02],[-.17,0],[-.34,-.2],[-.27,-.3],[-.18,-.2]].map(p=>new T.Vector2(p[0]*k,p[1]*k)));
  const g=new T.ShapeGeometry(s),p=g.attributes.position as T.BufferAttribute;for(let i=0;i<p.count;i++)p.setZ(i,.035*Math.sin(p.getX(i)*14+x*7));g.computeVertexNormals();m.add(g,'fabric',col,{x,y,z,ry});
  // The words face the street: on the back of a shirt hung along the front of the stall, on the front of one hung at its side.
  const q=Math.abs(Math.round(x*131+z*57+print)),t=SAY[q%SAY.length],face=[0,2,3,4,1][q%5],dark=((col>>16&255)*.3+(col>>8&255)*.6+(col&255)*.1)<118;words(m,t,face,.12*k,.29*k,q%4===0?print:dark?0xe9e4d8:0x2b2a2c,{x,y,z,ry},Math.abs(ry)<.6?-1:1,-.24*k,.045)}
/** Words printed on a flat thing, centred, `e` 1 on its +z side and -1 on its back. */
function words(m:Model,t:string,face:number,h:number,most:number,col:number,at:{x:number;y:number;z:number;ry?:number},e:number,y0:number,z0:number){const W=wide(t,face),k=Math.min(h,most/W),P=lineShape(t,face);for(let i=0;i<P.length;i+=3){P[i]=(P[i]-W/2)*k*e;P[i+1]=P[i+1]*k+y0;P[i+2]=z0*e}
  const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(P,3));g.computeVertexNormals();m.add(g,'fabric',col,at)}
/** A picture postcard on a rack: white border, sky, water or trees, a skyline or a sun. Drawn from a few rectangles, facing -z. */
const SKY=[0x7fa9c4,0xc98a5a,0x2a3350,0xb9c8cc,0xd0a47a,0x5f8fb0],LAND=[0x2f5a4a,0x3a5f7a,0x4a5a3a,0x7a5a3e,0x2b3a4c];
function postcard(m:Model,x:number,y:number,z:number,r:()=>number){const k=r()*6|0,P=(x0:number,y0:number,x1:number,y1:number,d:number,c:number)=>{const g=new T.PlaneGeometry(x1-x0,y1-y0).translate((x0+x1)/2,(y0+y1)/2,d);m.add(g,'plastic',c,{x,y,z,ry:Math.PI,rx:-.12})},h=.028+.03*r();
  P(-.045,0,.045,.13,0,0xe6e2d6);P(-.038,.008,.038,.122,.003,SKY[k]);P(-.038,.008,.038,.008+h,.006,LAND[r()*5|0]);const n=1+(r()*3|0),c=k===2?0xe0c070:hex(SKY[k],r()<.5?.55:1.45);for(let i=0;i<n;i++){const a=-.030+.05*r();P(a,.008+h*.8,a+.006+.014*r(),.05+.055*r(),.005,c)}}
const SAY=['SINGAPORE','SG','LAH','KOPI','1965','SHIOK','SG','CAN LAH','TEH','65'];
function lamp(m:Model,x:number,y:number,z:number,q:number,col:number){m.add(new T.LatheGeometry([[.25,-.72],[.8,-.45],[1,0],[.8,.45],[.25,.72]].map(p=>new T.Vector2(p[0]*q,p[1]*q)),8),'fabric',col,{x,y,z});m.cyl(.3*q,.3*q,.12*q,'plastic',0xb58d3c,{x,y:y+.7*q,z},7);m.cyl(.3*q,.3*q,.12*q,'plastic',0xb58d3c,{x,y:y-.82*q,z},7);m.cyl(.05*q,.09*q,.8*q,'fabric',0xa0302a,{x,y:y-1.62*q,z},4)}
function parasol(m:Model,x:number,y:number,z:number,q:number,rx:number,ry:number,col:number){const n=14,g=new T.BufferGeometry(),p:number[]=[],c:number[]=[];for(let i=0;i<n;i++){const a=i/n*6.2832,b=(i+1)/n*6.2832,k=i%2?.86:1;for(const v of[[0,.3*q,0],[Math.cos(b)*q,0,Math.sin(b)*q],[Math.cos(a)*q,0,Math.sin(a)*q]]){p.push(...v);C.set(col).multiplyScalar(k*(v[0]||v[2]?1:.7));c.push(C.r,C.g,C.b)}}g.setAttribute('position',new T.Float32BufferAttribute(p,3));g.setAttribute('color',new T.Float32BufferAttribute(c,3));g.computeVertexNormals();m.add(g,'fabric',0xffffff,{x,y,z,rx,ry})}
/** A box without the faces nobody sees: its foot and its back. */
function bx(m:Model,w:number,h:number,d:number,mat:'plastic'|'fabric'|'timber'|'metal',col:number,at:{x:number;y:number;z:number;ry?:number;rx?:number}){const g=new T.BoxGeometry(w,h,d).translate(0,h/2,0),x=[...g.index!.array];g.setIndex([...x.slice(0,18),...x.slice(30,36)]);m.add(g,mat,col,at)}
function tin(m:Model,q:number,h:number,col:number,x:number,y:number,z:number){m.add(new T.CylinderGeometry(q,q,h,6,1,true).translate(0,h/2,0),'plastic',col,{x,y,z});m.add(new T.CircleGeometry(q,6).rotateX(-Math.PI/2),'plastic',0xb9a26a,{x,y:y+h,z})}
/** One run of like things on a table or a step: boxes, tins, fans, cats, folded cloth, soft toys, frames. Fills x0..x1 at height y, depth d. */
function run(m:Model,x0:number,x1:number,y:number,z:number,d:number,r:()=>number){const kind=r()*9|0,a=TOY[r()*TOY.length|0],b=TOY[r()*TOY.length|0];let x=x0;
  const w=[.11,.1,.17,.12,.26,.17,.15,.09,.2][kind],n=Math.max(1,Math.floor((x1-x0)/w)),row=Math.max(1,Math.min(2,Math.round(d/(w*1.3))));
  for(let i=0;i<n;i++,x+=(x1-x0)/n)for(let j=0;j<row;j++){if(r()<.06)continue;const X=x+w/2+(r()-.5)*.015,Z=z-d/2+(j+.5)*d/row,c=hex(r()<.75?a:b,.8+.35*r()),ry=(r()-.5)*.22;
    if(kind===0){const h=.07+.1*r();bx(m,w*.86,h,w*.8,'plastic',c,{x:X,y,z:Z,ry});if(i%2&&!j)m.add(new T.PlaneGeometry(w*.5,h*.5).rotateY(Math.PI),'plastic',hex(b,1.1),{x:X,y:y+h*.55,z:Z-w*.41,ry:0})}
    else if(kind===1){const h=.1+.05*r();tin(m,w*.42,h,c,X,y,Z)}
    else if(kind===2){if(j)continue;m.add(new T.CircleGeometry(w*.62,9,.25,2.64),'fabric',c,{x:X,y:y+.01,z:Z,rx:-.35,ry:Math.PI+ry})}
    else if(kind===3){const k=hex(r()<.6?0xd8cfb4:0xb98a35,.85+.2*r());m.add(new T.SphereGeometry(.05,6,4).scale(1,1.15,.9),'plastic',k,{x:X,y:y+.055,z:Z});m.add(new T.SphereGeometry(.037,6,3),'plastic',k,{x:X,y:y+.13,z:Z});for(const e of[-1,1])m.add(new T.ConeGeometry(.013,.03,4),'plastic',0x9c3a34,{x:X+e*.022,y:y+.17,z:Z});m.cyl(.012,.01,.09,'plastic',k,{x:X+.045,y:y+.08,z:Z},4)}
    else if(kind===4){const q=2+(r()*4|0);for(let v=0;v<q;v++)bx(m,w*.88-v*.004,.028,Math.min(d*.9,.26),'fabric',hex(CLOTH[(r()*3|0)+(i%3)*3],.8+.3*r()),{x:X,y:y+v*.03,z:z,ry:ry*.4});if(row>1)break}
    else if(kind===5){const k=hex(j?a:b,.9+.3*r());m.add(new T.SphereGeometry(.075,6,4),'fabric',k,{x:X,y:y+.06,z:Z});m.add(new T.SphereGeometry(.055,6,4),'fabric',k,{x:X,y:y+.15,z:Z-.02});for(const e of[-1,1])m.add(new T.OctahedronGeometry(.024,0),'fabric',k,{x:X+e*.04,y:y+.2,z:Z-.02})}
    else if(kind===6){if(j)continue;bx(m,w*.86,.19,.02,'timber',0x4c3526,{x:X,y,z:Z,rx:.3,ry});bx(m,w*.66,.14,.006,'plastic',c,{x:X,y:y+.025,z:Z-.008,rx:.3,ry})}
    else if(kind===7){m.add(new T.OctahedronGeometry(.034+.012*r(),0),'plastic',c,{x:X,y:y+.03+.02*r(),z:Z,ry:r()*3})}
    else{bx(m,w*.9,.05,d*.42,'timber',0x8a6a48,{x:X,y,z:Z,ry:ry*.3});for(let v=0;v<5;v++)m.add(new T.OctahedronGeometry(.04,0),'plastic',hex(a,.7+.5*r()),{x:X+(r()-.5)*w*.6,y:y+.065+.02*r(),z:Z+(r()-.5)*d*.25})}}}
type Part={m:T.Material;g:T.BufferGeometry};const made=new Map<string,Part[]>();
const H=2.42;
/** Builds one stall at the origin, front towards -z, without its canvas. Kind: 0 souvenirs, 1 cloth and clothes, 2 flowers and garlands. */
const keep=(key:string,f:(m:Model)=>void):Part[]=>{let o=made.get(key);if(!o){const root=new T.Group(),m=new Model(root,'stall');f(m);m.flush();made.set(key,o=(root.children as T.Mesh[]).map(q=>({m:q.material as T.Material,g:shared(q.geometry)})))}return o};
function build(m:Model,w:number,d:number,K:number,v:number){
  const r=rnd(v*7919+K*131+(w*10|0)*17+3),F=0x4c5154,S=new Spot({c:{ground:()=>0},x:0,z:0} as unknown as Site,0,0,0,0),q=v*3.7+K,cell:[number,number]=K===1?[.34,1]:K===2?[.045,.045]:[.12,.27];for(let i=0;i<9;i++)r();
  for(const a of[-1,1]){for(const b of[-1,1]){m.box(.14,.03,.14,'metal',F,{x:a*(w/2-.05),y:0,z:b*(d/2-.05)})}m.beam([a*(w/2-.05),H-.05,-d/2+.05],[a*(w/2-.05),H-.05,d/2-.05],.045,.045,'metal',F)}
  m.beam([-w/2,H-.05,-d/2+.05],[w/2,H-.05,-d/2+.05],.045,.045,'metal',F);m.beam([-w/2,H-.1,-d/2-.42],[w/2,H-.1,-d/2-.42],.03,.03,'metal',0x8f9392);for(const a of[-1,0,1])m.beam([a*(w/2-.06),H-.06,-d/2+.05],[a*(w/2-.06),H-.1,-d/2-.42],.025,.025,'metal',0x8f9392);
  // Shelves at the back, a tarpaulin behind them, and one side hung with cloth.
  sheet(S,m,w-.2,H-.3,0,.12,d/2-.12,[...cell,q,K]);m.box(w-.08,H+.2,.03,'fabric',hex(0x5b6a70,.8+.3*r()),{x:0,y:.08,z:d/2-.04});
  for(const y of K===2?[]:[1.35,1.78,2.12]){m.box(w-.2,.025,.26,'timber',0x6b5138,{x:0,y,z:d/2-.27});for(let x=-w/2+.15;x<w/2-.3;){const l=.4+r()*.7,e=Math.min(w/2-.12,x+l);run(m,x,e-.03,y+.025,d/2-.3,.1,r);x=e}}
  // The table: a cloth to the ground and three steps up from the front.
  const steps=K===2?2:3,sd=K===2?.42:.3;for(let i=0;i<steps;i++){const z=-d/2+.12+sd*(i+.5),y=.66+i*.15;m.box(w-.24,y,sd,'fabric',hex([0x6d2a28,0x2f3f52,0x4a5a48,0x7a6a50][v%4],.75+.1*i),{x:0,y:0,z});m.box(w-.22,.02,sd+.01,'timber',0x5f4630,{x:0,y,z});
    for(let x=-w/2+.16;x<w/2-.25;){const l=K===2?.5:.38+r()*.75,e=Math.min(w/2-.14,x+l);
      if(K===2){const col=[0xc9802a,0xd9cfa8,0xb04a5a,0xc9a23a,0x8e2f3c][r()*5|0];for(let k=0;k<20;k++)m.add(new T.OctahedronGeometry(.035+.012*r(),0),'fabric',hex(col,.7+.5*r()),{x:lin(x+.05,e-.06,r()),y:y+.03+.1*r()*r(),z:z+(r()-.5)*sd*.8,ry:r()*3})}
      else run(m,x,e-.04,y+.02,z,sd*.86,r);x=e}}
  // Hung from the bar in front: in bunches, never the whole width.
  if(K<2){const a0=-w/2+.35,n=3+(r()*3|0),side=r()<.5?1:-1,what=K===1?0:v%4;for(let i=0;i<n+3;i++){const x=side*(a0+i*.37),z=-d/2-.42,y=H-.16;if(what===0)shirt(m,x,y,z,(r()-.5)*.5,.95,CLOTH[r()*9|0],TOY[r()*12|0]);
      else if(what===1){const c=hex(CLOTH[r()*9|0],.9+.2*r());const ry=(r()-.5)*.6;m.box(.26,.24,.09,'fabric',c,{x,y:y-.52,z,ry});m.add(new T.TorusGeometry(.09,.012,4,10,Math.PI),'fabric',c,{x,y:y-.28,z,s:[1,2.2,1]});words(m,SAY[(i*3+v)%SAY.length],[0,2,4][i%3],.085,.2,hex(c,((c>>8&255)>120)?.35:2.4),{x,y:y-.52,z,ry},-1,.085,.047)}
      else if(what===2)lamp(m,x,y-.26,z,.12+.03*(i%2),i%3?0xa8322a:0xc08a34);
      else parasol(m,x*1.25,y-.2,z-.05,.33,1.35+(r()-.5)*.3,0,[0xa8433a,0xc49a52,0x4f7a72,0xb5688a,0xcabf9e][i%5])}}
  for(const a of[-1,1])if((v+a+3)%2||K===1){for(let i=0;i<4;i++)shirt(m,a*(w/2+.03),H-.2,-d/2+.3+i*(d-.4)/4,Math.PI/2*a+(r()-.5)*.2,.9,CLOTH[r()*9|0],TOY[r()*12|0])}else sheet(S,m,d-.2,H-.5,a*(w/2-.07),.25,0,[...cell,q+a,K],0xffffff,true);
  // On the ground in front: baskets, cases, a rack of cards.
  for(let i=0;i<3;i++){const x=-w/2+.5+r()*(w-1),z=-d/2-.22,k=r();if(k<.4){m.cyl(.17,.21,.26,'timber',0x9a7648,{x,y:0,z},10);for(let j=0;j<9;j++)m.cyl(.018,.018,.42+.14*r(),'fabric',TOY[r()*12|0],{x:x+(r()-.5)*.2,y:.12,z:z+(r()-.5)*.2,rx:(r()-.5)*.4,rz:(r()-.5)*.4},5)}
    else if(k<.75){const h=.5+.16*r(),c=[0x2f3337,0x7c2f35,0x32506e,0x6a7478][r()*4|0];m.box(.36,h,.22,'plastic',c,{x,y:.04,z,ry:.2});m.box(.18,.2,.02,'metal',0x9a9d9c,{x,y:.04+h,z:z+.05,ry:.2});for(let j=0;j<4;j++)m.box(.02,h*.86,.23,'plastic',hex(c,1.25),{x:x-.12+j*.08,y:.07,z,ry:.2})}
    else{m.box(.42,1.05,.05,'metal',0x9a9d9c,{x,y:0,z,rx:.12});for(let a=0;a<4;a++)for(let b=0;b<6;b++)if(r()>.08)postcard(m,x-.15+a*.1,.12+b*.15,z-.098+b*.018,r)}}
  m.box(w*.6,.04,.07,'emissive',0xf1f4fb,{x:0,y:H-.14,z:0})}
/** Shut for the night: tarpaulins let down all round and lashed, in heavy folds, with a gap at the foot where trolleys and boxes show. */
function tarp(m:Model,w:number,d:number,v:number){const c=[0x44606f,0x3f6148,0x6f7374,0x6b4c44,0x566571][v],r=rnd(v*331+7),up=[(_:number)=>H+.05,(u:number)=>lin(H+.05,H+.54,u),(_:number)=>H+.54,(u:number)=>lin(H+.54,H+.05,u)],X=w/2+.02,Z=d/2+.02,P:[number,number][]=[[-X,-Z-.02],[X,-Z-.02],[X,Z],[-X,Z]];
  for(let s=0;s<4;s++){const a=P[s],b=P[(s+1)%4],l=Math.hypot(b[0]-a[0],b[1]-a[1]),nx=(b[1]-a[1])/l,nz=-(b[0]-a[0])/l,n=Math.round(l/.16),ph=r()*6,foot=s===2?.05:.10+.08*r();
    m.surf(n,4,(u,q)=>{const y=lin(foot+.03*Math.sin(u*l*2.1+ph),up[s](u),q),f=(.028*Math.sin(u*l*9.5+ph)+.018*Math.sin(u*l*23+ph*2))*(1.25-q)+.045*Math.sin(Math.PI*q)*Math.sin(u*l*1.6+ph);return[lin(a[0],b[0],u)+nx*f,y,lin(a[1],b[1],u)+nz*f]},'fabric',(u,q)=>hex(c,(.72+.2*Math.sin(u*l*9.5+ph)+.10*Math.sin(u*l*23+ph*2))*(.66+.38*q)));
    // The rope that holds it, once round at half height.
    m.beam([a[0]+nx*.05,1.12,a[1]+nz*.05],[b[0]+nx*.05,1.12,b[1]+nz*.05],.018,.018,'fabric',0xb9ae94)}
  for(let i=0;i<3;i++){const x=-w/2+.5+r()*(w-1);bx(m,.42,.3+.12*r(),.34,'plastic',hex([0x48627a,0x8a7a4a,0x7d8080][i],.8),{x,y:0,z:-d/2-.24,ry:(r()-.5)*.4})}}
/** A street stall that faces `h`, `w` along the street and `d` deep. */
export function stall(s:Site,x:number,z:number,h:number,w:number,d:number,o:{name?:string;roof?:number;board?:number;ink?:number;kind?:number;seed?:number;frame?:number;cloth?:boolean}={}){const S=new Spot(s,x,z,h),N=s.near,p0=S.p(0,0,0);
  const K=o.kind??0,v=Math.abs(Math.round((o.seed??0)/3.7)),R=o.roof??0x8e3a34;
  // What lies on the tables casts no shadow of its own: it stands in the shade of the canvas, and drawing it again for every shadow map costs more than it shows.
  const fresh=(o.kind??0)===3,no=(fresh?.42:.92)*((hash(x.toFixed(1)+z.toFixed(1))%997)/997)+(fresh?.03:.08),at={x:p0[0],y:p0[1],z:p0[2],ry:-h},G=hourly(s,no,{cast:false});for(const q of keep(['shut',w,d,v%5].join(),m=>tarp(m,w,d,v%5)))hourly(s,no,{shut:true,eats:fresh}).place(q.g,q.m,at);if(K===3)standing(s,no,shareLit(['veg',w,d,v%4].join(),()=>veg(v%4,w,d,2)),lampMat,at.x,at.y,at.z,at.ry,true);else for(const q of keep([w,d,K,v%(K?3:6)].join(),m=>build(m,w,d,K,v%(K?3:6))))G.place(q.g,q.m,at);
  for(const q of keep(['top',w,d,R,v%2,!!o.cloth].join(),m=>canopy(m,w,d,H,R,o.cloth||v%2?hex(R,.88):0xcfc6b0,rnd(R+v%2))))N.place(q.g,q.m,at);
  for(const a of[-1,1])for(const b of[-1,1])S.box(N,.055,H+(b>0?.4:0),.055,'metal',0x4c5154,a*(w/2-.05),0,b*(d/2-.05));if(K!==3)S.box(N,w-.3,.8,d-.7,'fabric',0x4a3a30,0,0,-.1);
  // A name board under the scallops, on every other stall.
  if(o.name&&(o.seed??0)%2<1){const p=S.at(0,-d/2-.1);S.box(N,Math.min(w-.4,2.6),.3,.05,'plastic',o.board??0x7d1f1a,0,2.02,-d/2-.05);s.c.kit.signs.text(o.name,{x:p[0],y:S.y+2.17,z:p[1],h,size:.17,maxW:2.3,color:o.ink??0xf4e6bd,font:'bold',glow:1,shop:2,no})}
  S.solid(w,d,2.5);const p=S.at(0,-d/2-.5);spill(s,p[0],p[1],K===3?5.4:4.2,K===3?0xf4f4fa:0xf6ead6,K===3?.95:.5,fresh)}
const BOARD:[number,number][]=[[0x7d1f1a,0xf4e6bd],[0x9c2b22,0xffffff],[0x2a2b2c,0xe9d9a4],[0x5a3420,0xf0dcb0],[0x1f4a3c,0xf4f1e6]];
/** Canvas as sun and rain leave it: mostly the reds, some green, blue and sand. */
const CANVAS=[0x93362f,0x7d3a34,0xa89a7c,0x8f4a3a,0x44604f,0x93362f,0x41586e];
export interface Row{every:number;w:number;d:number;gap:number;from?:number;to?:number;kind?:(n:number)=>number;words:string[];cloth?:boolean;roofs?:number[];seed?:number}
/** Stalls down a street, `gap` clear of the walls on each side in `sides`, facing the middle, which stays at least 4 m open. Returns the next seed. */
export async function row(s:Site,L:Sample[],sides:number[],o:Row){let k=o.seed??0;const n=o.words.length;for(const e of sides){let run=0;for(let i=o.from??2;i<(o.to??L.length-2);i+=o.every){const q=L[i],w=wall(q,e);run++;if(w>8.6||w<4.4||run%5===0)continue;const at=w-o.gap-o.d/2;if(at-o.d/2<2.1)continue;const p=off(q,e*at);if(!clearOf(p[0],p[1],4))continue;const b=BOARD[k%5],R=o.roofs??CANVAS;
  stall(s,p[0],p[1],q[2]-e*Math.PI/2,o.w,o.d,{name:o.words[(k*5)%n],board:b[0],ink:b[1],seed:k*3.7,kind:o.kind?.(k)??(k%4===2?1:0),roof:R[(k*3)%R.length],cloth:o.cloth});k++;await breathe()}}return k}
