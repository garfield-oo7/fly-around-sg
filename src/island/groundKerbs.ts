import {inRing,offsetLine,polygonCuts,segDist} from '../core/geo';
import type {Pt,Road} from '../core/types';
import {ring,type RawTile} from './format';

// The kerb survey has no heights. At these crossings the upper edges are
// already on the deck, but also split the asphalt and raise concrete across
// the road below. Clip only the transverse runs between its surveyed edges.
export function groundKerbs(t:RawTile){
  const k=t.kerb;
  if(!k)return;
  if(t.i===-25&&t.j===-13){
    // Jurong East Central over the PIE and its slip road. Allow for the
    // headings of short stones rounded to the survey's 10 cm grid.
    cut(k,(x,z,l)=>Math.abs(.8078*x+.5894*z)<.35*l,
      [[474.7,138.3],[496.2,150.1],[512,159],[479.4,198.2],[473,197.7],[463.4,192.3],[455,187.6]]);
  }
  if(t.i===-24&&t.j===-13){
    // Toh Guan Road. Include the two returns and the short island cap.
    const pie:Pt[]=[[345.5,369.3],[351.6,370.9],[358.3,374.6],[370.8,381.5],[375.4,386.2],
      [352.5,415.8],[333.3,404.9],[322.5,396.4]];
    cut(k,(x,z,l,a)=>Math.abs(.88*x+.48*z)<.12*l||Math.abs(z)<.12*l||
      Math.abs(x-.515*z)<.08*l||a[0]===344&&a[1]===409.7,pie);
    // Retaining walls end at the abutments, clear of both carriageways.
    if(t.wall)cut(t.wall,()=>true,[...pie.slice(0,5),[362.8,418.3],[358.6,417.3],...pie.slice(5)]);
    // The connector has its own railings on both sides of the switchback.
    // Ground copies of its returns close the turns and cross the ramp.
    const ramp:Pt[]=[[385,389],[398,375],[413,383],[429,394],[420,409],[396,400]];
    if(t.rail)cut(t.rail,()=>true,ramp);
    if(t.wall)cut(t.wall,()=>true,ramp);
  }
  if(t.i===1&&t.j===-11){
    // Whampoa Flyover across the CTE. Short arcs form the nose of the
    // actual divider between the two slip roads.
    cut(k,(x,z,l)=>l>1&&Math.abs(x)>.30*l,
      [[164.5,310.9],[221.2,324.2],[222.7,340],[223.9,352.3],[224.8,362.6],
        [228.6,372.4],[229.4,381.6],[167.5,351.1],[166.4,337],[165.7,327.4]]);
  }
  if(t.i===1&&t.j===-10){
    // CTE over Jalan Toa Payoh and the PIE. Keep all four planted strips
    // separating the five carriageways, including their transverse ends.
    cut(k,(x,z,l,a,line)=>line.length===4&&Math.abs(x)<=.21*Math.abs(z),
      [[160,57.38],[167.5,58.4],[177.9,60.1],[186.6,61.7],[197,60.7],[206.9,62.8],[215.9,68],[222,69.5],
        [222,144.75],[216.8,142.6],[210.1,139.7],[199.3,135.7],[191.6,133.1],[186.4,131.5],
        [181.4,130.2],[169.8,130.9],[168.6,130.8],[160,129.1]],[
        [[152.2,67.4],[165.5,69.2],[175.1,70.6],[178.3,71],[191.7,73.1],[196.1,73.8],[210.7,76.1],[213.6,76.5],[224.5,78.5],
          [232.8,88],[212.8,82.2],[211.1,81.8],[202.1,80.1],[196.2,78.7],[193.3,78],[191.8,77.7],[178.4,75.2],[175.4,74.7],[165.9,73.4],[161.1,72.7],[151,71]],
        [[149.3,85.8],[167,88.2],[174.2,89.1],[177.6,89.8],[178.9,90.1],[192.3,93.1],[196.6,94.1],[212.2,97.1],[223.2,100],
          [230.9,106.3],[221.9,103.7],[212.5,101.4],[196.7,97.6],[193.5,96.9],[192.4,96.7],[186.4,95.6],[179,94],[167.3,92.1],[160.1,90.9],[152.1,89.7]],
        [[153.5,105.4],[168.6,108],[177.8,109.3],[188,111],[192.8,112.1],[197.1,113],[210.3,116],[213.4,116.9],[220.7,119],[238.5,124.6],
          [235,126.7],[221.6,122.5],[213.5,120.1],[209.4,118.9],[197.2,115.9],[192.8,114.8],[183,112.5],[171.2,110.1],[160.9,108.3],[149.1,106.9]],
        [[152.5,115.2],[160.1,116.2],[167.8,117.4],[183.1,120.1],[193,122.2],[197.3,123.2],[200.4,123.9],[213.7,128.2],[222.7,130.9],
          [222.2,133.4],[213.8,130.8],[203.6,127.7],[197.4,126],[193,124.8],[183.9,122.7],[174.3,120.8],[169.5,120],[163.4,118.9],[152.8,117.4]]
      ]);
  }
  if(t.i===1&&t.j===-1){
    // ECP over Raffles Avenue, between the bus terminal and the promenade.
    cut(k,(x,z)=>Math.abs(x)<.16*Math.abs(z),
      [[78.3,6.4],[99.9,9.4],[137.4,11.6],[143.8,11.9],[149,12.23],[149,28.18],[142.2,27.8],
        [136.9,27.5],[132.4,26.7],[127.9,25.8],[127.6,25.7],[105.9,20.9],[97.5,20.5],
        [94.8,20.4],[85,19.9],[78.3,19.389]]);
  }
}

export function groundWalls(t:RawTile,roads:Road[]){
  if(!t.wall?.length)return;
  if(t.i===1&&t.j===2||t.i===2&&(t.j===1||t.j===2)||t.i===3&&t.j===1){
    // The wall survey includes the buried sides of the MCE. Only remove
    // whole traces that follow its two bores under Marina South.
    const bores=roads.filter(r=>r.tunnel&&(r.cls==='motorway'||r.cls==='motorway_link'));
    t.wall=t.wall.filter(line=>!ring(line).every(([x,z])=>
      bores.some(r=>r.pts.some((b,i)=>i>0&&segDist(x,z,r.pts[i-1],b)<20))));
  }
  // Leave the surveyed banks intact beyond the path and the wall's half-width.
  // Thomson Road, tile -6_-13: the wall is older than the Lornie Park Connector, which passes the foot of the footbridge here.
  const paths=t.i===-6&&t.j===-13?['w660615484']:t.i===-24&&(t.j===-13||t.j===-12)?['w229878268','w1391514624','w1587215636']:
    t.i===-33&&t.j===-8?['w905692473']:
    // Anak Bukit Flyover. The survey draws its edge walls straight across the
    // path to Rifle Range Nature Park and the Rail Corridor under the slip
    // roads. One more ends in the mouth of Kampong Chantek Trail.
    t.i===-17&&t.j===-13?['w1293324482','w135864010','w103268053']:
    // Wollerton Gate of the Botanic Gardens, and the crossing that joins
    // the Bukit Timah Park Connector at Hindhede Drive.
    t.i===-11&&t.j===-7?['w918147746']:
    t.i===-18&&t.j===-14?['w1535471633']:
    // One 57 m piece in the Bukit Timah Road survey slants through the path.
    t.i===-17&&t.j===-12?['w1306716923']:null;
  // The edge of one slip road passes 2.6 m over the Rail Corridor.
  const over=(line:number[])=>t.i===-17&&t.j===-13&&line[0]===445&&line[1]===3315;
  if(paths)for(const r of roads)if(paths.includes(r.id)){
    const half=r.width/2+.25,line=r.pts.slice();
    // Carry the opening beyond the end post so the whole turn is clear.
    for(const i of [0,line.length-1]){
      const [x,z]=line[i],[u,v]=line[i?i-1:1],s=half/(Math.hypot(x-u,z-v)||1);
      line[i]=[x+s*(x-u),z+s*(z-v)]
    }
    cut(t.wall,(x,z,l,a,wall)=>!over(wall),[...offsetLine(line,half),...offsetLine(line,-half).reverse()]);
  }
}

type Across=(dx:number,dz:number,length:number,start:Pt,line:number[])=>boolean;

function cut(lines:number[][],across:Across,poly:Pt[],holes:Pt[][]=[]){
  const road={poly,holes},kept:number[][]=[];
  for(const line of lines){
    let piece:number[]=[];
    for(let i=2;i<line.length;i+=2){
      const a:Pt=[line[i-2]/10,line[i-1]/10],b:Pt=[line[i]/10,line[i+1]/10];
      const dx=b[0]-a[0],dz=b[1]-a[1],cross=across(dx,dz,Math.hypot(dx,dz),a,line);
      const ts=[0,1];
      if(cross){
        polygonCuts(a,b,poly,ts);
        for(const hole of holes)polygonCuts(a,b,hole,ts);
        ts.sort((p,q)=>p-q)
      }
      for(let j=1;j<ts.length;j++){
        const lo=ts[j-1],hi=ts[j],mid=(lo+hi)*.5;
        if(hi-lo<1e-8)continue;
        if(cross&&inRing(a[0]+mid*dx,a[1]+mid*dz,road)){
          piece=[];
          continue
        }
        // Keep the original decimetre endpoints and exact intersections.
        if(!piece.length){
          if(lo<1e-8)piece.push(line[i-2],line[i-1]);
          else piece.push((a[0]+lo*dx)*10,(a[1]+lo*dz)*10);
          kept.push(piece)
        }
        if(hi>1-1e-8)piece.push(line[i],line[i+1]);
        else piece.push((a[0]+hi*dx)*10,(a[1]+hi*dz)*10)
      }
    }
  }
  lines.splice(0,lines.length,...kept)
}
