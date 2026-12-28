import {segDist,smooth} from '../core/geo';
import type {GlowList} from '../core/glow';
import type {Pt,RegionData} from '../core/types';
import type {World} from '../core/world';
import type {Pen,V} from './pen';

// Along the surveyed centreline from the south promenade to Clarke Quay.
// The two mapped spans share a sample in the river, well below the steelwork.
const x=194.9,z=387.1,length=Math.hypot(23.1,39.8),u=23.1/length,v=-39.8/length;
const deck=6.4,south=5.35,north=4.9,start=2.7,end=length-4.25;
const at=(d:number,h:number,n=0):V=>[x+d*u-n*v,h,z+d*v+n*u];
const xy=(d:number,n:number):Pt=>[x+d*u-n*v,z+d*v+n*u];
const along=(a:number,b:number)=>(a-x)*u+(b-z)*v;
const across=(a:number,b:number)=>(b-z)*u-(a-x)*v;
export const ordWays=['w39430859','w688756545'];
// The crossing is streamed with the banks. The street pass needs the same
// paving outline when it places hedges, even if another worker drew the bridge.
export const ordPaving:[Pt[],number,number[]]=[
  [xy(-7.8,0),xy(start-2.1,0)],6.5,[south+.016,south+.016]
];
export function hasOrd(i:number,j:number,d:RegionData,skip:Set<string>){
  return i===-3&&j===-2&&ordWays.every(id=>!skip.has(id)&&d.roads.some(r=>r.id===id&&r.bridge))
}

// A coarse sample of the buildings north of the river put the two quays
// six metres apart in height. Fit the two stair feet and ease out to the streets.
export function ordBanks(H:Float32Array,stride:number,cell:number,pad:number){
  const bend:Pt=[143,329],wharf:Pt=[117,337],turn:Pt=[186.8,327.5];
  for(let j=0;j<stride;j++)for(let i=0;i<stride;i++){
    const X=i*cell-pad,Z=j*cell-pad,d=along(X,Z),n=Math.abs(across(X,Z));
    const cross=smooth(14,31,d);
    const away=Math.hypot(Math.max(0,n-9),Math.max(0,-5-d,d-length-5));
    const weight=1-smooth(0,50+45*cross,away);
    // The north promenade follows the river around the bend. The survey
    // loses its outer edge to the water and picks up the mall farther inland.
    const dist=Math.min(segDist(X,Z,wharf,bend),segDist(X,Z,bend,turn));
    const west=(1-smooth(7,120,dist))*smooth(67,119,X)*(1-smooth(341,376,Z));
    const k=j*stride+i;
    if(H[k]<=.5){if(dist<=6)H[k]=north;continue}
    const y=west>weight?north:south+(north-south)*cross;
    H[k]+=(y-H[k])*Math.max(weight,west)
  }
}

export function ordApron(a:number,b:number){
  return Math.abs(across(a,b))<4.8&&Math.abs(along(a,b)-length)<3
}
export function ordCoping(X:number,Z:number){
  if(X<-1362||X>-1295||Z<-692||Z>-617)return false;
  const d=along(X+1536,Z+1024),n=across(X+1536,Z+1024);
  return Math.abs(n)<15&&(Math.abs(d-5.8)<4||Math.abs(d-39.6+.27*n)<4)
}

export function ordLights(lights:GlowList){
  for(let d=2;d<length;d+=6)for(const n of [-3.3,3.3]){
    const [x,z]=xy(d,n);
    lights.add(x,z,8.4,0xe6cfff,.83)
  }
}

export function ordBridge(p:Pen,w:World,height:(x:number,z:number)=>number){
  const white=0xe6e4da,grey=0x8d9396;
  const floor=(a:number,b:number,width:number,y:number,thickness:number)=>{
    const r=width/2;
    w.addSurface([xy(a,-r),xy(b,-r),xy(b,r),xy(a,r)],y,undefined,thickness)
  };
  const wall=(a:number,n:number,b:number,m:number,y:number,h:number)=>
    w.addWall(xy(a,n),xy(b,m),y-.08,h,false);
  const depth=.57;
  // Bring the paved walk to the foot of the southern flight. Its outline
  // also keeps the clipped hedge on either side of the entrance.
  const [[[ax,az],[bx,bz]],width,[y]]=ordPaving;
  p.use('granite',0xabaaa1).beam([ax,y,az],[bx,y,bz],width,.15);
  w.addStrip(...ordPaving);
  p.use('concrete',0x808283).beam(at(start,deck-.025),at(end,deck-.025),9.9,depth);
  floor(start,end,9.9,deck,depth);
  // The main girders sit on bearings above the granite river walls.
  for(const d of [5.1,40.2]){
    p.use('quay',0x92958f).beam(at(d-.48,deck-.67),at(d+.48,deck-.67),9.64,deck+.25);
    for(const n of [-3.42,0,3.42]){
      p.use('steel',0x636863).beam(at(d-.38,deck-.48,n),at(d+.38,deck-.48,n),.68,.21)
    }
  }
  for(const n of [-3.42,0,3.42])
    p.use('steel',0xb6baba).beam(at(5,deck-.5,n),at(40.3,deck-.5,n),.46,.38);
  for(let i=0;i<=13;i++){
    const d=5.2+i*2.68;
    p.beam(at(d,deck-.51,-4.89),at(d,deck-.51,4.89),.22,.22)
  }
  // Return each bank railing to the side of the stair. The north pair
  // picks up the two surveyed open ends of the Clarke Quay railing.
  bank([220.8,353.5],xy(42.25,4.93));
  bank([210.3,346.3],xy(43,-4.93));
  const lip:Pt=[211.94,391.47];
  bank(xy(5.02,4.9),lip);
  bank(lip,[212.83,392.01]);
  bank(xy(5.34,-4.9),[187.29,376.13]);
  bank([187.29,376.13],[176.07,375.22]);
  function bank(a:Pt,b:Pt){
    const l=Math.hypot(b[0]-a[0],b[1]-a[1]),m=Math.ceil(l/1.8);
    const y=height(...a),h=height(...b);
    p.use('metal',0x454e50);
    for(const t of [.22,.55,.86,1.09])
      p.bar([a[0],y+t,a[1]],[b[0],h+t,b[1]],t===1.09?.036:.02);
    for(let i=0;i<=m;i++){
      const f=i/m;
      p.pole(a[0]+f*(b[0]-a[0]),y+(h-y)*f-.09,a[1]+f*(b[1]-a[1]),1.22,.033)
    }
    w.addWall(a,b,Math.min(y,h)-.2,Math.max(y,h)+1.09,false)
  }
  // Square paving inside the trusses and two separate outside galleries.
  const bays=46;
  for(let j=0;j<bays;j++){
    const a=start+(end-start)*j/bays,b=start+(end-start)*(j+1)/bays;
    for(let i=0;i<10;i++){
      const h=(i-4.5)*.98,c=[0x8e9192,0x939697,0x909395,0x898e91][(j*13+i*7+i*j)%4];
      p.use('granite',c).flat(at(a,deck,h-.49),at(b,deck,h-.49),at(b,deck,h+.49),at(a,deck,h+.49))
    }
  }
  for(const s of [-1,1]){
    truss(s);
    const n=s*4.86;
    p.use('steel',white).beam(at(start,deck+.07,n),at(end,deck+.07,n),.16,.29);
    for(const h of [.25,1.07])p.bar(at(start,deck+h,n),at(end,deck+h,n),.035);
    for(let i=0;i<=144;i++){
      const d=start+(end-start)*i/144;
      p.bar(at(d,deck+.06,n),at(d,deck+1.07,n),i%8?.014:.036)
    }
    wall(start,n,end,n,deck,deck+1.07);
    for(const d of [start,end]){
      for(const h of [.45,1.07])p.bar(at(d,deck+h,n),at(d,deck+h,s*3.24),.035);
      for(let i=0;i<=6;i++){
        const q=s*(3.24+i*.27);
        p.bar(at(d,deck,q),at(d,deck+1.07,q),.022)
      }
      wall(d,n,d,s*3.24,deck,deck+1.07)
    }
  }
  function truss(s:number){
    const a=start+2.1,b=end-2.1,n=s*3.42,bays=13;
    const P=(d:number,h:number,k=0)=>at(d,deck+h,n+s*k);
    p.use('steel',white);
    p.beam(P(a,.17),P(b,.17),.43,.31);
    p.beam(P(a,2.88),P(b,2.88),.39,.29);
    p.beam(P(a,2.93),P(b,2.93),.45,.055);
    for(const d of [a,b]){
      p.beam(P(d-.28,2.94),P(d+.28,2.94),.68,3);
      p.beam(P(d-.31,2.98),P(d+.31,2.98),.74,.065)
    }
    for(let i=0;i<bays;i++){
      const l=a+(b-a)*i/bays,r=a+(b-a)*(i+1)/bays;
      p.use('steel',white);
      p.beam(P(l,.33,-.09),P(r,2.77,-.09),.15,.29);
      p.beam(P(l,2.77,.09),P(r,.33,.09),.15,.29);
      for(const y of [.19,2.62]){
        const d=(l+r)/2;
        p.use('metal',0xb5b5ae,false).bar(P(d,y,-.24),P(d,y,.24),.033,.033,5,true)
      }
      p.use('emissive',0xb097c8,false).beam(P(l+.23,.19,-.16),P(r-.23,.19,-.16),.055,.026)
    }
    p.use('steel',white);
    for(const h of [.35,.6,.87])p.bar(P(a,h,-.29),P(b,h,-.29),.029);
    for(let i=1;i<bays;i++){
      const d=a+(b-a)*i/bays;
      p.bar(P(d,0,-.29),P(d,.87,-.29),.028)
    }
    wall(a-.28,n,b+.28,n,deck,deck+2.93)
  }
  stairs(start,-1,south,7);
  stairs(end,1,north,10);
  function stairs(top:number,sign:number,base:number,count:number){
    const step=(deck-base)/count,bottom=top+sign*count*.3;
    for(let i=0;i<count;i++){
      const a=top+i*sign*.3,b=top+(i+1)*sign*.3,h=deck-step*i;
      p.use('granite',i%2?0xa4a19b:0xa9a6a1).beam(at(a,h),at(b,h),6.48,h-base+.17);
      floor(a,b,6.48,h,h-base+.17)
    }
    for(const s of [-1,1]){
      const n=3.22*s;
      p.use('concrete',0x9e9b90).beam(at(top,deck+.02,s*4.09),at(bottom,deck+.02,s*4.09),1.7,deck-base+.18);
      if(sign>0){
        p.use('granite',0xbbb6a8).beam(at(top,deck+.09,s*4.09),at(bottom,deck+.09,s*4.09),1.72,.08);
        p.use('rock',0x584737).beam(at(top+.13,deck+.1,s*4.09),at(bottom-.13,deck+.1,s*4.09),1.4,.04);
        for(let i=0;i<6;i++)for(let j=-1;j<=1;j++){
          const d=top+.36+i*.453,q=4.09+.436*j,h=.32+.07*Math.sin(i*3+j*5);
          p.use('turf',[0x657b35,0x537637,0x789344,0x476333][(i+j+1)%4]);
          p.bar(at(d,deck+.09,s*q),at(d,deck+h,s*q),.31,.24,7);
          p.bar(at(d,deck+h,s*q),at(d,deck+h+.12,s*q),.24,.07,7,true)
        }
      }
      p.use('steel',grey).bar(at(top,deck+1.07,n),at(bottom,base+1.07,n),.043);
      for(let k=0;k<=count;k++){
        const d=top+k*sign*.3,h=deck-k*step;
        p.bar(at(d,h,n),at(d,h+1.07,n),.027)
      }
      wall(top,n,bottom,n,base,deck+1.07);
      wall(top,s*4.94,bottom,s*4.94,base,deck+.08);
      wall(bottom,n,bottom,s*4.94,base,deck+.08)
    }
  }
}
