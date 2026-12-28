import {breathe} from '../../core/pace';import {Site,Spot,lin,ring,type Ctx,type Pt} from './kit';import {area} from '../../core/geo';
/* South Bridge Road from Boat Quay to the temple. The slab blocks, offices and corner houses along it stand on bare walls in the map's
   own buildings, but their ground floors are shops: bays with a fascia and a lit room, some shuttered, under a concrete ledge that carries
   the condensers and the pipes. Shops here have invented names. */
const ROUTE:Pt[]=[[-767,-392],[-842,-290],[-917,-156],[-1011,-3],[-1101,151],[-1149,234],[-1161,254],[-1287,182]];
const L:Pt[]=ROUTE.slice(1).flatMap((b,i)=>{const a=ROUTE[i],n=Math.ceil(Math.hypot(b[0]-a[0],b[1]-a[1])/4);return Array.from({length:n},(_,k):Pt=>[lin(a[0],b[0],k/n),lin(a[1],b[1],k/n)])});
/** Building, height of its ground floor, colour of the piers and the ledge. */
const BLOCKS:[string,number,number][]=[['w47300930',4.6,0x8f8c86],['w325793736',4.6,0x8f8c86],['w699176990',4.4,0x938f88],['w47300926',4.4,0x8f8c86],['w47300929',4.4,0x9a968c],['w326926556',4.4,0x9a968c],['w47299042',3.5,0xa39b8c],
  ['w326926548',3.5,0xa39b8c],['w326926571',3.6,0xa59e90],['w326926573',3.6,0xa59e90],['w172271707',4.4,0x9a968c],['w393410564',4.4,0x9a968c],['w1228460447',4.4,0x9a968c],['w126520585',3.8,0xa09a8d],['w172021057',3.8,0xa09a8d],['w172779689',3.7,0xaaa392],
  ['w1075244648',4,0xa09a8d],['w126015056',3.6,0xaaa392],  ['w172768839',3.4,0xb0a894]];
const SHOPS:[string,string][]=[['WAH LEONG OPTICAL','shop'],['KIM HIN RATTAN','shop'],['CLAYPOT HOUSE','restaurant'],['\u5e7f\u6cf0\u8336\u5e84  TEA','cafe'],['SOON LEE FRAMES','shop'],['HERBAL HALL \u53c2\u8338','pharmacy'],['EASTERN CARPETS','shop'],['MINI MART 24H','convenience'],['\u987a\u5174\u7ca5\u54c1 PORRIDGE','restaurant'],['BATIK & SILK','shop'],['LUCKY TAILOR','shop'],['BAK KWA \u8089\u5e72','bakery'],
  ['HAIR STUDIO','shop'],['\u548c\u8bb0\u70e7\u814a ROAST','restaurant'],['WATCH REPAIR','shop'],['PRINT & COPY','service'],['KOPI TOAST','cafe'],['\u6c38\u6cf0\u91d1\u884c GOLD','shop'],['CLINIC','clinic'],['LAMPS & LIGHTING','shop']];
export async function southBridge(c:Ctx){const s=new Site(c,-995,-28,0,420),N=s.near,r=c.rand(61),done:[Pt,Pt,Pt][]=[];let k=0;
  await breathe();for(const[id,H,skin]of BLOCKS){const P=ring(id),cw=area(P)>0?1:-1;P.forEach((a0,i)=>{let a=a0,b=P[(i+1)%P.length];const l=Math.hypot(b[0]-a[0],b[1]-a[1]);if(l<2.6)return;const u:Pt=[(b[0]-a[0])/l,(b[1]-a[1])/l],n:Pt=[u[1]*cw,-u[0]*cw],m:Pt=[(a[0]+b[0])/2,(a[1]+b[1])/2];
    // Every face the road can see, side streets' corners included, unless another building stands against it.
    if(!L.some(q=>{const x=q[0]-m[0],z=q[1]-m[1],d=Math.hypot(x,z);return d<34&&(x*n[0]+z*n[1])/d>.42}))return;const g0=c.ground(m[0]+n[0],m[1]+n[1]);if(c.world.blocked(m[0]+n[0]*1.3,m[1]+n[1]*1.3,g0,.3))return;
    // A podium and the tower on it share a wall in the survey: it gets one row of shops.
    if(done.some(([p,v,q])=>v[0]*n[0]+v[1]*n[1]>.97&&Math.abs((m[0]-p[0])*n[0]+(m[1]-p[1])*n[1])<1.5&&Math.abs((m[0]-p[0])*n[1]-(m[1]-p[1])*n[0])<(l+q[0])/2-2))return;done.push([m,n,[l,0]]);
    if(-u[1]*n[0]+u[0]*n[1]<0){[a,b]=[b,a];u[0]*=-1;u[1]*=-1}const hd=Math.atan2(n[0],-n[1]),at=(t:number,w:number):Pt=>[a[0]+u[0]*t+n[0]*w,a[1]+u[1]*t+n[1]*w],bays=Math.max(1,Math.round(l/4.6)),W=l/bays;
    for(let j=0;j<bays;j++){k++;const O=.28,p0=at(j*W+.16,O),p1=at((j+1)*W-.16,O),y=Math.min(c.ground(...at(j*W,.4)),c.ground(...at((j+1)*W,.4))),S=(t:number,w:number)=>{const p=at(j*W+t,w+O);return new Spot(s,p[0],p[1],hd,y)},[name,type]=SHOPS[(k*7)%SHOPS.length],shut=r()<.16;
      // A dark reveal behind, piers with a tiled foot, and the shop between them.
      S(W/2,-.1).box(N,W,H+.5,.3,'plaster',0x4b4742,0,-.5);S(0,.05).box(N,.34,H+.4,.72,'plaster',skin,0,-.4);S(0,.06).box(N,.36,.9,.74,'tile',[0x5c3a30,0x3f5148,0x6b6459][k%3],0,0);
      if(j===bays-1){S(W,.05).box(N,.34,H+.4,.72,'plaster',skin,0,-.4)}
      c.kit.signs.shopfront({a:p0,b:p1,y,height:H-.12,name:W>2.4?name:undefined,type,depth:.2,awning:r()<.34});
      if(shut){const q=S(W/2,.3);q.box(N,W-.5,H-.95,.03,'metal',0x74777a,0,.12,.03);for(let v=0;v<(H-.95)/.11;v++)q.box(N,W-.5,.09,.03,'metal',v%2?0x9a9d9b:0x8b8e8c,0,.12+v*.11,0,{rx:.18})}
      else if(r()<.3){const q=S(W*(.25+.5*r()),.62),w=.7+r()*.5;q.box(N,w,.75+r()*.5,.4,'timber',[0x6f5a42,0x7a4c38,0x55606a][k%3],0,0)}
      // The ledge with a drip line, tubes under it, condensers and a pipe or two on top.
      const e=S(W/2,.62);e.box(N,W+.02,.16,1.24,'concrete',skin,0,H);e.box(N,W+.02,.26,.07,'concrete',skin,0,H-.06,-.62);e.box(N,1.2,.05,.1,'emissive',0xfff0d6,0,H-.05,.1);
      if(r()<.5){const q=S(W*(.2+.6*r()),.55),y0=H+.16;q.box(N,.78,.54,.28,'metal',[0xcfccc0,0xc4c0b2,0xd6d3c8][k%3],0,y0+.05);const f=q.p(-.13,y0+.32,-.15);N.cyl(.2,.2,.02,'metal',0x3a3d3e,{x:f[0],y:f[1]-.01,z:f[2],rx:Math.PI/2,ry:-hd},14);q.box(N,.06,1.7,.06,'plastic',0xb9b5a8,.46,y0,.3)}
      if(j%3===1){const q=S(.02,.46);q.box(N,.1,H+2.6,.1,'metal',0x8f9290,0,0)}}
    c.world.addWall(at(0,.7),at(l,.7),g0-1,g0+H)})}
  await breathe();await breathe();await s.donePaced()}
