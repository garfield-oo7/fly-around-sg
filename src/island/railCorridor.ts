import {clamp,lerp,segDist} from '../core/geo';
import type {Pt,Road} from '../core/types';
import type {RawTile} from './format';

/* The Rail Corridor was a railway: level, in a cutting under the roads that cross it and on banks up to its own bridges.
   The 30 m height survey took each deck for the ground and missed the narrow banks, so roads and trail met at one level.
   World metres: x, z and the height of the trail bed. */
type Bed=[number,number,number][];
const cuts:Bed[]=[
  // Cashew footbridge, Dairy Farm footbridge.
  [[-10261.47,-9344.34,16.2],[-10246.75,-9320.94,14.99],[-10244.24,-9317.38,14.8],[-10237.31,-9307.59,14.8],[-10200.36,-9255.33,17.65]],
  [[-9659.54,-7820.71,28.3],[-9653.79,-7810.3,28.32],[-9625.46,-7750.58,28.4],[-9618.6,-7736.12,28.4],[-9606.74,-7711.02,29.24],[-9575.1,-7632.95,31.8]],
  // The Rambai footbridge and the three slip roads at Anak Bukit.
  [[-8812.34,-6502.92,30.35],[-8776.97,-6455.69,31],[-8759.49,-6433.71,30.83],[-8756.19,-6430.07,30.8],[-8723.66,-6394.24,30.84],[-8670.98,-6324.25,30.9],[-8657.75,-6306.67,30.6],[-8651.73,-6298.68,30.2],[-8643.31,-6287.49,30.2],[-8590.25,-6217.3,28.3]],
  // Holland Road, twice.
  [[-8210.96,-4164.13,26.6],[-8199.88,-4147.71,26.39],[-8181.51,-4127.31,26.1],[-8168.38,-4113.94,25.9],[-8158.72,-4103.81,25.9],[-8103.49,-4045.93,29.6]],
  [[-7998.05,-3863.63,31.1],[-7989.96,-3842.81,30.03],[-7980.39,-3810.67,28.43],[-7961.58,-3743.47,25.1],[-7944.42,-3701.84,22.95],[-7940.9,-3695.42,22.6],[-7935.18,-3684.87,22.1],[-7927.59,-3670.79,21.7],[-7918.58,-3654.06,21.7],[-7906.13,-3631.01,22.91],[-7884.98,-3596.12,24.8]],
  // North Buona Vista Link.
  [[-7114.66,-2368.4,11.15],[-7095.95,-2333.05,10.7],[-7068.47,-2284.38,9.1],[-7062.64,-2273.77,8.9],[-7060.72,-2270.26,8.6],[-7055.9,-2261.49,8.6],[-7045.35,-2242.27,9.59],[-7033.03,-2219.41,10.75],[-6979.13,-2123.41,15.7]],
  // Alexandra Road, Henderson Road.
  [[-6118.06,51,14.6],[-6083.25,58.37,14.87],[-6067.11,61.23,15],[-6045.18,63.05,14.9],[-6038.21,63.62,14.5],[-6017.28,65.35,14.5],[-6002.07,66.81,15.11],[-5983.16,68.68,15.86],[-5944.49,70.63,17.4]],
  [[-4347.38,406.5,15.5],[-4338.91,412.12,15.49],[-4250.17,466.03,15.4],[-4238.2,473.29,15.4],[-4226.23,480.56,16],[-4218.5,485.26,16]]
];
const banks:Bed[]=[
  // Sungei Kadut Avenue. The south pavement dips a metre beside the canal bridge, where the survey reached down the bank.
  [[-11287.2,-13559.95,6.8],[-11279,-13557.13,6.93]],
  // Hillview Road.
  [[-9945.77,-8684.75,27.1],[-9949.11,-8629.06,28.61],[-9950.9,-8616.92,28.95],[-9963.02,-8534.87,31.2]],
  [[-9968.35,-8502.3,31.2],[-9980,-8433.77,30.86],[-9980.94,-8359.38,30.5],[-9978.13,-8339.49,30.4]],
  // Upper Bukit Timah Road. The south bank is down again before the toilets beside the trail.
  [[-9941.24,-8197.03,31.4],[-9930.39,-8168.75,31.72],[-9915.1,-8148.06,31.98],[-9880.06,-8100.62,32.6]],
  [[-9824.25,-8033.92,32.6],[-9792.53,-7997.89,29.2]],
  // Dunearn Road and Bukit Timah Road.
  [[-8365.74,-5899.89,25.3],[-8359.88,-5880.79,24.9],[-8353.41,-5858.19,24.84],[-8348.12,-5833.96,24.77],[-8343.06,-5808.06,24.69],[-8339.94,-5773.9,24.6]],
  [[-8335.44,-5681.01,24.6],[-8331.12,-5602.22,23.34],[-8325.14,-5544.81,22.43],[-8318.33,-5528.86,22.15]]
];
/** The trail below each group of decks, where the survey's railings and crash barriers are those of the road above. */
const under:Pt[][]=[
  [[-10246.55,-9320.65],[-10235,-9304.32]],
  [[-9625.46,-7750.58],[-9618.6,-7736.12]],
  [[-8754.84,-6428.59],[-8745.43,-6418.23]],
  [[-8681.8,-6338.63],[-8642.11,-6285.9]],
  [[-8172.54,-4118.26],[-8154.57,-4099.47]],
  [[-7940.9,-3695.42],[-7915.26,-3647.9]],
  [[-7070.46,-2287.72],[-7052.05,-2254.48]],
  // The slip road from the AYE already stands four metres up here.
  [[-6209.2,11.4],[-6169.9,32.1]],
  [[-6073.06,60.53],[-6013.29,65.71]],
  [[-4255.29,462.91],[-4218.54,485.23]]
];
/** The flat of the bed reaches this far from the middle, wide enough for the ground's 4 m grid. The sides fall or rise at 45 degrees. */
const FLAT=4.5,CREST=4,REACH=16;
const beds=[...cuts.map(p=>({p,fill:false})),...banks.map(p=>({p,fill:true}))].map(({p,fill})=>({p,fill,
  x0:Math.min(...p.map(q=>q[0]))-REACH,x1:Math.max(...p.map(q=>q[0]))+REACH,
  z0:Math.min(...p.map(q=>q[1]))-REACH,z1:Math.max(...p.map(q=>q[1]))+REACH}));

/** The ground of one tile, given in its own metres, with the trail bed cut or banked into it. It only looks at the place and the
    height it is given, so two tiles that agree at their seam still do. */
export function railBed(i:number,j:number){
  const X=i*512,Z=j*512,near=beds.filter(b=>b.x1>X-16&&b.x0<X+528&&b.z1>Z-16&&b.z0<Z+528);
  if(!near.length)return;
  return (u:number,v:number,y:number)=>{
    const x=u+X,z=v+Z;
    for(const b of near){
      if(x<b.x0||x>b.x1||z<b.z0||z>b.z1)continue;
      let d=1e9,h=0;
      for(let k=1;k<b.p.length;k++){
        const [ax,az,ay]=b.p[k-1],[bx,bz,by]=b.p[k],dx=bx-ax,dz=bz-az;
        const t=clamp(((x-ax)*dx+(z-az)*dz)/(dx*dx+dz*dz),0,1),e=Math.hypot(x-ax-dx*t,z-az-dz*t);
        if(e<d){d=e;h=lerp(ay,by,t)}
      }
      if(d<REACH)y=b.fill?Math.max(y,h-Math.max(0,d-CREST)):Math.min(y,h+Math.max(0,d-FLAT))
    }
    return y
  }
}

/** The last metres of a road before a deck, where the cutting has taken the ground: they become part of the deck. `y` is the height
    at the far end, on the ground, and at the deck. */
function carry(roads:Road[],id:string,atEnd:boolean,length:number,y:[number,number]){
  const k=roads.findIndex(r=>r.id===id&&!r.bridge);
  if(k<0)return;
  const r=roads[k],line=atEnd?[...r.pts].reverse():r.pts.slice(),span:Pt[]=[line[0]],run=[0];
  while(line.length>1){
    const a=line[0],b=line[1],l=Math.hypot(b[0]-a[0],b[1]-a[1]),left=length-run[run.length-1];
    if(l>left+.5){
      const p:Pt=[lerp(a[0],b[0],left/l),lerp(a[1],b[1],left/l)];
      span.push(p);run.push(length);line[0]=p;break
    }
    line.shift();span.push(b);run.push(run[run.length-1]+l);
    if(run[run.length-1]>length-.5)break
  }
  const total=run[run.length-1],ys=run.map(s=>lerp(y[1],y[0],s/total));
  roads.push({...r,id:id+'-rail',bridge:true,layer:1,pts:atEnd?span.reverse():span,y:atEnd?ys.reverse():ys});
  if(line.length<2)roads.splice(k,1);else r.pts=atEnd?line.reverse():line
}

/** Beside the exit from the AYE to Alexandra Road. The mapped line runs inside a lane
    and three metres below it. Follow the surveyed pavement across the two seams at
    the height of the adjacent lane. The middle tile holds the whole deck. */
const slipWalk:Bed=[[-6266,-3.9,14.91],[-6258,0,15.56],[-6245.6,5.1,16.53],[-6230.8,9.4,17.73],
  [-6211,13.7,19.03],[-6198.1,15.2,19.1],[-6183.3,16,18.22],[-6165.2,15.3,16.98],
  [-6153.5,15,16.13],[-6144,14.6,15.42],[-6138,14.4,15.3]];
function slipPavement(t:RawTile,roads:Road[]){
  const r=roads.find(r=>r.id==='w850372580'&&r.bridge);
  if(!r)return;
  const x=t.i*512,z=t.j*512;
  r.pts=slipWalk.map(([a,b])=>[a-x,b-z]);
  r.y=slipWalk.map(p=>p[2]);
  // The four columns stand on the road's parapet, not on the parallel path.
  if(t.i===-13&&t.j===0&&t.lamp){
    const keep:number[]=[];
    for(let n=0;n<t.lamp.length;n+=2){
      const a=t.lamp[n],b=t.lamp[n+1];
      if(a===3995&&b===6||a===4328&&b===113||a===4673&&b===158||a===5017&&b===145)
        (t.lamp2??=[]).push(a,b);
      else keep.push(a,b)
    }
    t.lamp=keep
  }
  // The elevated rails replace a survey line drawn on the ground under the bridge.
  t.guard=t.guard?.flatMap(p=>{
    if(t.i===-13&&t.j===0&&p[0]===3970&&p[1]===0&&p.at(-2)===5120&&p.at(-1)===147)return [];
    if(t.i===-13&&t.j===-1&&p.length>=8&&p.at(-4)===3887&&p.at(-2)===3970&&p.at(-1)===5120)return [p.slice(0,-4)];
    if(t.i===-12&&t.j===0&&p.length>=10&&p[0]===0&&p[1]===147&&p[6]===108&&p[7]===131)return [p.slice(6)];
    return [p]
  })
}

/** A ramp drawn from the middle of the trail carries its railings across half of it. Start it at the trail's edge. */
function setBack(roads:Road[],id:string,end:Pt,by:number){
  const r=roads.find(r=>r.id===id&&r.bridge),p=r?.pts;
  if(!p||p.length<2)return;
  const k=Math.hypot(p[0][0]-end[0],p[0][1]-end[1])<.3?0:p.length-1,a=p[k],b=p[k?k-1:1],l=Math.hypot(b[0]-a[0],b[1]-a[1]);
  if(Math.hypot(a[0]-end[0],a[1]-end[1])<.3&&l>by+.5)p[k]=[lerp(a[0],b[0],by/l),lerp(a[1],b[1],by/l)]
}

/** Decks, railings and road ends at the crossings, before anything is built from them. */
export function railCrossings(t:RawTile,roads:Road[]){
  if((t.i===-13||t.i===-12)&&(t.j===0||t.j===-1))slipPavement(t,roads);
  const X=t.i*512,Z=t.j*512,level=(y:number,...ids:string[])=>{
    for(const r of roads)if(ids.includes(r.id)&&r.y)r.y=r.y.map(()=>y)
  };
  switch(t.i+'_'+t.j){
    case '-23_-27':{
      // Both pavements of Sungei Kadut Avenue are on the road's own bridge over Sungei Pang Sua. The survey set them up
      // to a metre above and below it. They keep 3 cm under the asphalt that they overlap.
      const y=roads.find(r=>r.id==='w22742589')?.y?.map(y=>y-.03);
      for(const r of roads)if(y&&r.y?.length===y.length){
        if(r.id==='w901007168')r.y=y;
        // The ground at the south-west end is lower than the road.
        if(r.id==='w901007169')r.y=[...y.slice(1).reverse(),4.6]
      }
      break
    }
    case '-20_-18':setBack(roads,'w1396119749',[140,103.4],2.7);break;
    case '-16_-7':setBack(roads,'w1508204650',[476.4,209.5],1.7);break;
    case '-13_-1':setBack(roads,'w1510263422',[353.2,411.2],1.7);break;
    // The corridor's own bridges stand clear of the roads.
    case '-20_-17':level(31.2,'w1144255491');break;
    case '-20_-16':{
      level(32.6,'w169382414');
      // Start behind the sidewalk of Upper Bukit Timah Road.
      const r=roads.find(r=>r.id==='w169382414');
      if(r?.y&&r.pts[0][0]===369.1){r.pts.unshift([361.1,92.9]);r.y.unshift(32.6)}
      break
    }
    case '-17_-12':level(24.6,'w22946508','w692643000','w692642999','w692642998');break;
    case '-19_-16':{
      // The footbridge reaches the top of the west bank.
      const deck=roads.find(r=>r.id==='w435008637'),path=roads.find(r=>r.id==='w435008640');
      if(deck?.y?.length===4&&path?.pts.length===3){
        const [,b,c]=path.pts,p:Pt=[lerp(c[0],b[0],.65),lerp(c[1],b[1],.65)];
        deck.pts.push(p);deck.y.push(30.5);path.pts[2]=p
      }
      break
    }
    case '-18_-13':
      // The boardwalk stairs come down to the bed.
      for(const r of roads)if(r.id==='w1113121896'&&r.y?.[0]===33)r.y[0]=31;
      break;
    case '-17_-13':
      carry(roads,'w22946499',true,11.6,[33.4,34.8]);
      carry(roads,'w75073951',true,12.4,[33,34.8]);
      break;
    case '-9_0':
      carry(roads,'w736812283',false,20,[18.9,19]);
      carry(roads,'w44584683',true,20,[19.4,19.4])
  }
  const lines=under.filter(p=>p.some(([x,z])=>x>X-30&&x<X+542&&z>Z-30&&z<Z+542)).map(p=>p.map(([x,z]):Pt=>[x-X,z-Z]));
  if(!lines.length)return;
  const open=(x:number,z:number)=>lines.some(p=>p.some((a,k)=>k>0&&segDist(x,z,p[k-1],a)<8.5));
  const clear=(p:number[])=>{
    const out:number[][]=[];let run:number[]=[];
    const put=(x:number,z:number)=>{const n=run.length;if(run[n-2]!==x||run[n-1]!==z)run.push(x,z)};
    const stop=()=>{if(run.length>3)out.push(run);run=[]};
    let whole=true;
    for(let k=2;k<p.length;k+=2){
      const [a,b,c,d]=p.slice(k-2,k+2),n=Math.max(1,Math.ceil(Math.hypot(c-a,d-b)/5));
      for(let q=0;q<n;q++){
        const u=(q+.5)/n;
        if(open(lerp(a,c,u)/10,lerp(b,d,u)/10)){whole=false;stop();continue}
        if(!run.length)put(Math.round(lerp(a,c,q/n)),Math.round(lerp(b,d,q/n)));
        if(q===n-1)put(c,d);
        else if(open(lerp(a,c,(q+1.5)/n)/10,lerp(b,d,(q+1.5)/n)/10))put(Math.round(lerp(a,c,(q+1)/n)),Math.round(lerp(b,d,(q+1)/n)))
      }
    }
    stop();
    return whole?[p]:out
  };
  t.rail=t.rail?.flatMap(clear);
  t.guard=t.guard?.flatMap(clear)
}
