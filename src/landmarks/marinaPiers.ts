import {along,area,dist} from '../core/geo';
import {inset} from './util';
import {southPiers as piers} from '../island/marinaSouth';
import type {Ctx,Pt} from '../core/types';

function deck(c:Ctx,p:Pt[],y:number){
  c.batch.prism(p,y-.55,y,'concrete',0xb5b1a9);
  c.world.addSurface(p,y,undefined,.55);
  const piles=inset(p,.48);
  for(const {x,z} of along([...piles,piles[0]],9,2)){
    c.batch.cyl(.33,.33,y+1.5,'concrete',0x878883,{x,y:-2,z},8);
  }
  return y
}

function guard(c:Ctx,p:Pt[],y:number){
  c.world.addRail(p,y,y+1.1);
  for(let i=1;i<p.length;i++){
    const a=p[i-1],b=p[i],n=Math.ceil(dist(a,b)/2.5);
    for(let j=i===1?0:1;j<=n;j++){
      const x=a[0]+(b[0]-a[0])*j/n,z=a[1]+(b[1]-a[1])*j/n;
      c.batch.cyl(.045,.045,1.1,'steel',0xbac1c3,{x,y,z},6)
    }
    for(const h of [.3,.7,1.1])c.batch.bar([a[0],y+h,a[1]],[b[0],y+h,b[1]],h===1.1?.05:.024,'steel',0xd7d9d8,6)
  }
}

// Shallow canopies on paired posts. Leave the boarding bays and the end of the mapped footway open.
function berth(c:Ctx,p:Pt[],y:number){
  const a=p[0],b=p[1],l=dist(a,b),dx=(b[0]-a[0])/l,dz=(b[1]-a[1])/l;
  const at=(s:number,u:number):Pt=>[a[0]+dx*s+dz*(2+u),a[1]+dz*s-dx*(2+u)];
  const roof=[at(3,-2.1),at(57,-2.1),at(57,2.1),at(3,2.1)];
  c.batch.prism(roof,y+3.15,y+3.3,'metal',0x93a5ab);
  c.world.addSurface(roof,y+3.3,undefined,.15);
  for(let s=4;s<=56;s+=6.5){
    for(const side of [-1,1]){
      const [x,z]=at(s,side*1.68);
      c.batch.cyl(.09,.09,3.16,'steel',0x728189,{x,y,z},8);
      c.world.addPost(x,z,.09,y,y+3.16);
      const [u,v]=at(s,side*.94);
      c.batch.bar([x,y+2.52,z],[u,y+3.15,v],.048,'steel',0x92a0a3,6)
    }
    const [x,z]=at(s,-.55),[u,v]=at(s,.55);
    c.batch.bar([x,y+3.1,z],[u,y+3.1,v],.045,'emissive',0xffefc9,6)
  }
  for(const side of [-1,1])for(const s of [3,16,29,42]){
    guard(c,[at(s,side*1.87),at(s+10.5,side*1.87)],y);
    const [x,z]=at(s+11.75,side*2.45);
    c.batch.cyl(.26,.26,y+2.85,'metal',0x475256,{x,y:-2,z},10);
    c.batch.cyl(.27,.27,.1,'metal',0xe4cc80,{x,y:y+.85,z},10);
    c.world.addPost(x,z,.27,-2,y+.95)
  }
}

export function lookout(c:Ctx){
  // w166553475
  const p:Pt[]=[
    [1731.9,555.2],[1730,551.5],[1752.888,536.321],[1753.389,533.38],
    [1754.836,531.577],[1757.073,530.538],[1759.877,530.726],[1762.003,532.108],
    [1763.316,534.718],[1763.127,537.383],[1761.658,539.572],[1759.532,540.733],
    [1757.495,540.877],[1755.592,540.28]
  ];
  const y=deck(c,p,c.ground(1732.4,552.6)+.25),edge=inset(p,.12);
  if(area(p)<0)edge.reverse();
  guard(c,[...edge.slice(1),edge[0]],y);
}

export function eastJetty(c:Ctx){
  // w741171242
  deck(c,[
    [2839.273,282.629],[3000.99,170.805],[3046.665,235.558],[3060.743,225.141],
    [3013.9,160.101],[3024.885,153.611],[3026.154,146.921],[3012.743,125.569],
    [3004.151,120.217],[2987.58,129.317],[2899.003,5.728],[2887.3,8.71],
    [2883.5,2.9],[2875.3,5],[2879.1,10.8],[2863.701,14.729],
    [2951.265,149.165],[2948.416,161.351],[2815.579,246.737],[2812.44,252.929],
    [2812.229,259.818],[2825.294,277.576],[2832.05,282.043]
  ],c.ground(2886.4,16)+.15);
}

export function southPiers(c:Ctx){
  for(const {poly,shore,covered} of piers){
    const y=deck(c,poly,c.ground(...shore)+.25);
    if(covered)berth(c,poly,y)
  }
}
