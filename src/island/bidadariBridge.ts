import * as T from 'three';
import type {Batcher} from '../core/batch';
import {clamp,lerp} from '../core/geo';
import type {Pt,Road} from '../core/types';
import type {World} from '../core/world';
import type {RawTile} from './format';
import type {Pen,V} from './pen';

/* Eco-Link @ Bidadari, the planted land bridge from the Hillock to Bidadari Park (w1023095823), and the cutting that takes Bidadari Park
   Drive, the park connector and the estate's pavement below it. The height survey still has the ridge that stood here before the estate, so
   the road climbed 8 m over it and met the bridge at one level. World metres.
   From HDB and NParks, 3 September 2024: 19 m wide, almost 70 % of it planted, one pier in the median, and the section of the deck.
   From the map and the aerial photograph: the outline, the path across it, and every line of the road.
   Judged: all heights. The road runs level between the points where the survey meets it on both sides of the ridge, and the deck joins the
   ground at both ends. */
const I=3,J=-13,NORTH=-12,DECK='w1313435175';
/** Each carriageway is mapped in three pieces, with a tunnel for the middle one. Under the bridge it is the same road in an open cutting. */
const ROADS=[['w1150075053','w1363176189','w541947788'],['w1363176190','w1363176191','w1096171620']];

/** From the north-west corner of the deck: `s` metres along it to the Hillock, `d` across it to the east. */
const O:Pt=[1950.8,-6180.6],ALONG:Pt=[-.5808,-.814],ACROSS:Pt=[.814,-.5808],LONG=90,WIDE=19;
const world=(s:number,d:number):Pt=>[O[0]+s*ALONG[0]+d*ACROSS[0],O[1]+s*ALONG[1]+d*ACROSS[1]];
const place=(s:number,d:number):Pt=>{const [x,z]=world(s,d);return[x-I*512,z-J*512]};
const locate=(x:number,z:number):Pt=>[(x-O[0])*ALONG[0]+(z-O[1])*ALONG[1],(x-O[0])*ACROSS[0]+(z-O[1])*ACROSS[1]];
type Knots=[number,number][];
const along=(k:Knots,s:number)=>{let n=1;while(n<k.length-1&&s>k[n][0])n++;const [a,b]=[k[n-1],k[n]];return lerp(a[1],b[1],clamp((s-a[0])/(b[0]-a[0]),0,1))};
/** The path. It climbs 11 % at most, as the ground does before the bridge. */
const TOP:Knots=[[0,32.57],[4.8,33.1],[12.3,33.93],[20.9,34.83],[28.5,35.53],[36.2,36.13],[43.8,36.58],[51.7,36.9],[59.6,37.1],[70,37.2],[LONG,37.2]];
/** The middle of the path, as mapped. */
const PATH:Knots=[[0,6.05],[4.8,5.5],[12.3,4.97],[17,5.95],[20.9,7.29],[28.5,6.56],[36.2,5.78],[43.8,4.94],[51.7,5.55],[59.6,6.03],[67.6,6.57],[75.5,7.09],[LONG,7.62]];
export const bidadariDeck=(s:number)=>along(TOP,s);
const HALF=1.6,KERB=.45,DEEP=1.3;
/** The faces of the abutments, clear of the connector and of the pavement. */
const FACE:Pt=[22,68];
/** The pier stands south of the crash barrier in the median. */
const PIER:[number,number,number,number]=[45,46.4,7.2,11.8];

type Bed={p:[number,number,number][];/** Half the level part. The 4 m grid needs a margin beyond the kerb. */flat:number;/** Rise of the bank on either side, going along the line. The flats stand on the steep side. */left:number;right:number};
const beds:Bed[]=[
  // Bidadari Park Drive, eastbound and westbound, and Woodleigh Link.
  {flat:5.4,left:.6,right:.6,p:[[1869.7,-6139,29.1],[1872.3,-6150.5,29.4],[1882.5,-6171.6,29.7],[1895.3,-6193.9,29.9],[1904.2,-6205.4,30],[1921.5,-6221.6,29.9],
    [1936.6,-6232.5,29.9],[1953.7,-6242.2,29.85],[1972.3,-6248.5,29.75],[2004.1,-6255.3,29.4],[2026,-6260.5,28.8]]},
  {flat:6,left:.6,right:.6,p:[[1878,-6135,28.8],[1880.3,-6142.1,29.2],[1892.6,-6164.8,29.65],[1901,-6182,29.8],[1919.9,-6205.7,29.9],[1927.7,-6213,29.9],[1943.1,-6223.6,29.9],
    [1962.8,-6233.6,29.85],[1978.9,-6238.5,29.75],[2010,-6245.9,29.3],[2030,-6250.6,28.7]]},
  {flat:3,left:.6,right:.6,p:[[1856.2,-6157.8,29.5],[1863.8,-6159.4,29.6],[1872.1,-6162.9,29.65],[1882.5,-6171.6,29.7]]},
  // The park connector, and the pavement on the estate's side.
  {flat:4.6,left:.6,right:.6,p:[[1889.9,-6128,28.6],[1893.8,-6141.5,29.4],[1902.2,-6162.9,30],[1921.4,-6191.8,30.3],[1934.2,-6203.9,30.3],[1949.3,-6215.1,30.2],
    [1959.8,-6221,30.1],[1974.1,-6227.2,30],[1992,-6231.5,29.8],[2012,-6236.3,29.4],[2030,-6240.6,28.6]]},
  {flat:2.6,left:.6,right:.6,p:[[1853.4,-6162.8,29.6],[1862.1,-6163.6,30],[1869.4,-6167.6,30.2],[1876.2,-6176.7,30.5],[1884.6,-6191.4,30.9],[1892.5,-6206.2,31.5],[1899.3,-6213.9,32],
    [1916,-6229.4,31.8],[1931.1,-6240.3,31.3],[1948.5,-6250.1,30.8],[1961.7,-6255.4,30.5],[1975.2,-6260.1,30.3],[1988.5,-6263,30.1],[2004.4,-6269.5,29.6]]},
  // Out of the cutting again: the estate's drive, the path beside it, and the path up to the Hillock between the lawn and the flats.
  {flat:2.8,left:1,right:1,p:[[1904.2,-6205.4,30],[1892.5,-6206.2,31.5],[1877.2,-6206.9,33.2],[1874.6,-6193.5,33.3],[1868.1,-6181.8,32.6]]},
  {flat:2.6,left:1.3,right:1.3,p:[[1877.2,-6206.9,33.2],[1875.1,-6212.7,33.8],[1871,-6220,35.4]]},
  {flat:1.8,left:1.8,right:1.8,p:[[1895.6,-6209.9,31.7],[1886.9,-6210.2,32.6],[1882.9,-6211.2,33],[1879.6,-6213.6,33.4],[1875.1,-6212.7,33.8],[1865.6,-6210.6,34.8]]},
  {flat:1.8,left:1.4,right:.45,p:[[1899.3,-6213.9,32],[1873,-6257.5,37.9]]}
];
const boxes=beds.map(({p})=>[Math.min(...p.map(q=>q[0]))-26,Math.max(...p.map(q=>q[0]))+26,Math.min(...p.map(q=>q[1]))-26,Math.max(...p.map(q=>q[1]))+26]);
type Heights=(u:number,v:number,y:number)=>number;
/** The ground of a tile, in its own metres, with the cutting. The roads, kerbs, lamps and traffic stand on it. It looks only at the place
    and at the height it is given, so the two tiles agree at their seam. `then` is what else changes this tile. */
export function bidadariBed(i:number,j:number,then?:Heights):Heights|undefined{
  if(i!==I||j!==J&&j!==NORTH)return then;
  return (u,v,y)=>{
    if(then)y=then(u,v,y);
    const x=u+i*512,z=v+j*512;
    if(x<1830||z<-6300||z>-6102)return y;
    const [s,d]=locate(x,z),aside=Math.max(0,-d,d-WIDE);
    // Soil at both ends brings the lower side of the ground up to the deck.
    for(const [end,out] of [[0,-s],[LONG,s-LONG]] as const)
      if(out>-2&&out<9&&aside<9)y=Math.max(y,bidadariDeck(end)-.02-.35*Math.max(0,out)-.5*aside);
    beds.forEach((b,n)=>{
      const q=boxes[n];
      if(x<q[0]||x>q[1]||z<q[2]||z>q[3])return;
      let e=1e9,h=0,steep=0;
      for(let k=1;k<b.p.length;k++){
        const [ax,az,ay]=b.p[k-1],[bx,bz,by]=b.p[k],dx=bx-ax,dz=bz-az,t=clamp(((x-ax)*dx+(z-az)*dz)/(dx*dx+dz*dz),0,1);
        const o=Math.hypot(x-ax-dx*t,z-az-dz*t);
        if(o<e){e=o;h=lerp(ay,by,t);steep=dx*(z-az)-dz*(x-ax)>0?b.right:b.left}
      }
      y=Math.min(y,h+steep*Math.max(0,e-b.flat))
    });
    // The survey is up to 40 cm higher than the path where the bridge rests on the ground.
    if(!aside&&s>0&&s<LONG)y=Math.min(y,bidadariDeck(s)-Math.min(.35,.06*Math.min(s,LONG-s)));
    return y
  }
}

/** Call before anything is built from the tile. */
export function bidadariWays(t:RawTile,roads:Road[]){
  if(t.i!==I||t.j!==J&&t.j!==NORTH)return;
  // One line, so that lanes and wheel tracks run on under the deck without a joint.
  for(const ids of ROADS){
    const [a,b,c]=ids.map(id=>roads.find(r=>r.id===id));
    if(!a||!b||!c)continue;
    a.pts=[...a.pts,...b.pts.slice(1),...c.pts.slice(1)];
    for(const r of [b,c])roads.splice(roads.indexOf(r),1)
  }
  // The bridge is built below. On the ground at both ends the path goes on as any other.
  const k=roads.findIndex(r=>r.id===DECK);
  if(k>=0){
    const [r]=roads.splice(k,1),p=r.pts,tile=(s:number,d:number):Pt=>[world(s,d)[0]-t.i*512,world(s,d)[1]-t.j*512];
    const path={...r,bridge:false,layer:0,y:undefined};
    roads.push({...path,id:DECK+'-park',pts:[p[0],p[1],tile(-.2,along(PATH,0))]},{...path,id:DECK+'-hillock',pts:[tile(LONG+.2,along(PATH,LONG)),p[p.length-1]]})
  }
  // One lamp of the road stood where the deck is. Set it beside the bridge, on the same kerb.
  for(let n=0;n<(t.lamp?.length??0);n+=2)if(t.j===J&&t.lamp![n]===4019&&t.lamp![n+1]===4425){t.lamp![n]=3929;t.lamp![n+1]=4489}
}

/** No tree of the park stands under the deck or up through it. Tile metres. */
export function bidadariClear(i:number,j:number,u:number,v:number){
  if(i!==I||j!==J)return true;
  const [s,d]=locate(u+i*512,v+j*512);
  return s<-1||s>LONG+1||d<-1.5||d>WIDE+1.5
}

/** Bare earth in the dark under the deck. `code` has a square metre of the tile to each number: 1 is turf, 5 is paved. */
export function bidadariSoil(i:number,j:number,{code,lawn}:{code:Uint8Array;lawn:Uint8Array}){
  if(i!==I||j!==J)return;
  for(let v=390;v<480;v++)for(let u=355;u<435;u++){
    const [s,d]=locate(u+.5+i*512,v+.5+j*512),n=v*512+u;
    if(s>0&&s<LONG&&d>0&&d<WIDE&&code[n]===1){code[n]=5;lawn[n]=0}
  }
}

const hash=(a:number,b:number,c:number)=>{const s=Math.sin(a*12.9898+b*78.233+c*37.7)*43758.5453;return s-Math.floor(s)};
/** Draws the bridge and its collision. Returns the deck, for the planting to keep off. */
export function bidadariBridge(i:number,j:number,pen:Pen,b:Batcher,w:World,foot:(x:number,z:number)=>number,shrubs:number[]):{line:Pt[];ys:number[];W:number}[]{
  if(i!==I||j!==J)return [];
  const CONCRETE=0xc2beb3,STEEL=0x767c7c,at=(s:number,d:number,up=0):V=>{const [x,z]=place(s,d);return[x,bidadariDeck(s)+up,z]};
  // Every bend of the path and every change of grade, and no piece longer than 2 m.
  const knots=[...new Set([...TOP.map(k=>k[0]),...PATH.map(k=>k[0]),...FACE])].sort((a,c)=>a-c),S=[0];
  for(let k=1;k<knots.length;k++){const n=Math.ceil((knots[k]-knots[k-1])/2);for(let q=1;q<=n;q++)S.push(lerp(knots[k-1],knots[k],q/n))}
  const line=S.map(s=>place(s,WIDE/2)),ys=S.map(bidadariDeck),mid=(s:number)=>along(PATH,s);

  // One floor over the whole width, at the level of the path. The two beds stand on it, a step higher.
  w.addStrip(line,WIDE,ys,DEEP);
  /** The two beds between their kerbs, from the outside to the path. */
  const bedsAt=(s:number):[Pt,Pt]=>[[.35,mid(s)-HALF-.2],[WIDE-.35,mid(s)+HALF+.2]];
  // The section HDB shows: a flat box, and a wing that curves up to the lip on either side.
  const WING:Pt[]=[[4,-DEEP],[2.2,-DEEP+.12],[.9,-.75],[.2,-.2],[0,.3],[0,KERB+.12]];
  const pos:number[]=[],col:number[]=[],leaf=new T.Color(),light=new T.Color(0x66813a);
  for(let k=1;k<S.length;k++){
    const [a,c]=[S[k-1],S[k]];
    pen.use('concrete',CONCRETE);
    // Follow the span before crossing the section so the concrete faces the road.
    pen.quad(at(a,4,-DEEP),at(c,4,-DEEP),at(c,WIDE-4,-DEEP),at(a,WIDE-4,-DEEP));
    for(let n=1;n<WING.length;n++){
      const [p,q]=[WING[n-1],WING[n]];
      pen.quad(at(a,q[0],q[1]),at(c,q[0],q[1]),at(c,p[0],p[1]),at(a,p[0],p[1]));
      pen.quad(at(a,WIDE-p[0],p[1]),at(c,WIDE-p[0],p[1]),at(c,WIDE-q[0],q[1]),at(a,WIDE-q[0],q[1]))
    }
    for(const d of [.15,WIDE-.15])pen.beam(at(a,d,KERB+.12),at(c,d,KERB+.12),.3,.7);
    for(const o of [-1,1])pen.beam(at(a,mid(a)+o*(HALF+.1),KERB),at(c,mid(c)+o*(HALF+.1),KERB),.2,KERB+.1);
    pen.use('concrete',0x5d5e5b,false);
    pen.flat(at(a,mid(a)-HALF,.012),at(a,mid(a)+HALF,.012),at(c,mid(c)+HALF,.012),at(c,mid(c)-HALF,.012));
    const [A,B]=[bedsAt(a),bedsAt(c)];
    for(const e of [0,1]){
      const lo=Math.min(Math.max(A[e][0],A[e][1]),Math.max(B[e][0],B[e][1])),hi=Math.max(Math.min(A[e][0],A[e][1]),Math.min(B[e][0],B[e][1]));
      w.addStrip([place(a,(lo+hi)/2),place(c,(lo+hi)/2)],Math.abs(lo-hi)+.5,[ys[k-1]+KERB,ys[k]+KERB],KERB)
    }
  }
  // The beds as a low mass of leaves from kerb to kerb. Single shrubs stand out of it.
  const cover=(e:0|1,rows:number)=>{
    const point=(k:number,r:number):V=>{
      const [x,y]=bedsAt(S[k])[e],edge=!r||r===rows||!k||k===S.length-1,f=hash(k,r,e);
      return at(S[k],lerp(x,y,r/rows),KERB-.06+(edge?0:.1+.42*f*f))
    };
    const tint=(k:number,r:number)=>{leaf.set(0x2f4620).lerp(light,.25+.6*hash(k>>1,r>>1,7)*hash(k,r,e)).multiplyScalar(.75+.45*hash(k,r,e));return[leaf.r,leaf.g,leaf.b]};
    for(let k=1;k<S.length;k++)for(let r=1;r<=rows;r++){
      const q=[[k-1,r-1],[k-1,r],[k,r],[k,r-1]];
      for(let f of [[0,1,2],[0,2,3]]){
        const [A,B,C]=f.map(n=>point(q[n][0],q[n][1]));
        if((B[2]-A[2])*(C[0]-A[0])-(B[0]-A[0])*(C[2]-A[2])<0)f=[f[0],f[2],f[1]];
        for(const n of f){pos.push(...point(q[n][0],q[n][1]));col.push(...tint(q[n][0],q[n][1]))}
      }
    }
  };
  cover(0,4);cover(1,11);
  const g=new T.BufferGeometry();
  g.setAttribute('position',new T.Float32BufferAttribute(pos,3));g.setAttribute('color',new T.Float32BufferAttribute(col,3));g.computeVertexNormals();
  b.add(g,'turf',0xffffff,{},{cast:false});
  for(const [e,step,rows] of [[0,1.5,2],[1,1.9,5]] as const)for(let s=.9,n=0;s<LONG-.6;s+=step,n++)for(let r=0;r<rows;r++){
    const f=hash(n,r,e+3),h=hash(r,n,e+5),[x,y]=bedsAt(s)[e];
    // One in eight stands for the small trees, in the middle of the beds.
    const tall=f>.88&&r>0&&r<rows-1;
    shrubs.push(...at(s+(h-.5)*.8,lerp(x,y,(r+.5+.4*(f-.5))/rows),KERB-.03),tall?1.7+.6*h:.6+.4*h,h>.86&&!tall?1:0,f)
  }

  // A steel railing on both lips keeps people on the deck.
  for(const d of [.15,WIDE-.15]){
    const n=Math.round(LONG/1.8),p=(k:number,up:number)=>at(LONG*k/n,d,KERB+.12+up);
    pen.use('metal',STEEL);
    for(let k=0;k<=n;k++){
      pen.bar(p(k,0),p(k,1.05),.022,.022,4);
      if(!k)continue;
      const [q,r]=[p(k-1,0),p(k,0)];
      for(const h of [.2,.48,.76,1.05])pen.bar(p(k-1,h),p(k,h),h>1?.03:.013,h>1?.03:.013,h>1?6:4);
      w.addWall([q[0],q[2]],[r[0],r[2]],Math.min(q[1],r[1])-KERB-.3,Math.max(q[1],r[1])+1.1,false)
    }
  }

  // Both abutments: a face under the deck, and side walls where the lip is above the ground. Drawn from both sides.
  const wall=(a:Pt,c:Pt,ends:[number,number])=>{
    const v=([s,d]:Pt,y:number):V=>{const [x,z]=place(s,d);return[x,y,z]},low=(p:Pt)=>foot(...place(...p))-.6;
    const [A,B,C,D]=[v(a,low(a)),v(c,low(c)),v(c,bidadariDeck(c[0])+ends[1]),v(a,bidadariDeck(a[0])+ends[0])];
    if(C[1]<B[1]+.6&&D[1]<A[1]+.6)return;
    pen.use('concrete',0xa9a499);pen.quad(A,B,C,D);pen.quad(D,C,B,A);
    w.addWall(place(...a),place(...c),Math.min(A[1],B[1]),Math.min(C[1],D[1]),true)
  };
  for(const s of FACE)for(let d=0;d<WIDE;d++)wall([s,Math.max(d,.4)],[s,Math.min(d+1,WIDE-.4)],[-.3,-.3]);
  for(const d of [.3,WIDE-.3])for(let k=1;k<S.length;k++)if(S[k]<=FACE[0]||S[k-1]>=FACE[1])wall([S[k-1],d],[S[k],d],[-.1,-.1]);

  // The pier. Its head spreads under the box.
  {const [s0,s1,d0,d1]=PIER,sm=(s0+s1)/2,dm=(d0+d1)/2,h=Math.atan2(ACROSS[0],-ACROSS[1]),[x,z]=place(sm,dm),base=foot(x,z)-.5,head=bidadariDeck(sm)-DEEP;
    pen.use('concrete',CONCRETE);
    pen.box(x,base,z,s1-s0,head-1.1-base,d1-d0,h);
    const ring=(half:number,y:number):V[]=>[[s0,dm-half],[s0,dm+half],[s1,dm+half],[s1,dm-half]].map(([s,d])=>{const [u,v]=place(s,d);return[u,y,v]});
    let low=ring((d1-d0)/2,head-1.1);
    for(const [half,y] of [[2.7,head-.7],[3.6,head-.35],[5.2,head+.05]]){
      const up=ring(half,y);
      for(let k=0;k<4;k++){const n=(k+1)%4;pen.quad(low[k],low[n],up[n],up[k]);pen.quad(up[k],up[n],low[n],low[k])}
      low=up
    }
    w.addPoly([place(s0,d0),place(s1,d0),place(s1,d1),place(s0,d1)],base,head)}
  return [{line,ys,W:WIDE/2}]
}
