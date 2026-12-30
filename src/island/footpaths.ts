import type {RawTile} from './format';
import type {Pt} from '../core/types';
import {sixthAvenuePaths} from './sixthAvenue';
import {mandaiRoadPaths} from './mandaiRoad';
import {springleafStop} from './springleaf';

/** Keep the paint and the clearance used by props on the same side of the
 * rail. The survey is in decimetres and some junctions run through a fence. */
export function alignFootpaths(tile:RawTile){
  sixthAvenuePaths(tile);
  mandaiRoadPaths(tile);
  springleafStop(tile);
  const {i,j,foot,lamp,t,link,r,b,rail}=tile;
  // Amber Road to East Coast Park. The mapped path runs through the Amber
  // Point railing. Follow the surveyed pavement between it and the kerb.
  if(i===9&&(j===-4||j===-3)){
    const p:number[]|undefined=r?.find(q=>q.id==='w464253182')?.p,z=j===-3?5120:0;
    const bend=[684,5257,666,5174,655,5120,648,5086,650,5040,655,4999,665,4959].map((v,k)=>k%2?v-z:v);
    if(z&&p?.at(-9)===207)p.splice(-10,10,742,295,...bend);
    if(!z&&p?.[3]===5221)p.splice(2,16,...bend,685,4917,711,4884,744,4851,791,4827,1019,4725);
    // The condominium's one-storey building is no house. Its garden wall
    // would close the pavement on Amber Road.
    for(const q of b??[])if(q.id==='w805199541')q.f='misc';
  }
  // Coast-to-Coast Trail beside Marymount Road. The mapped paths run along
  // or through three railings. Lead them down the surveyed pavement.
  if(i===-4&&j>=-16&&j<=-14){
    const Z=j*5120,bend=(id:string,x:number,z:number,...to:number[])=>{
      const p:number[]|undefined=r?.find(q=>q.id===id)?.p;
      for(let k=0;p&&k<p.length;k+=2)if(p[k]===x&&p[k+1]===z-Z){p.splice(k,2,...to.map((v,q)=>q%2?v-Z:v));return}
    };
    if(j!==-16)bend('w482695313',2065,-71824,...j===-15?[2041,-71910]:[],2028,-71824,2012,-71687);
    if(j===-14)bend('w482695313',2067,-71840,2030,-71840);
    if(j===-16){
      bend('w487118816',4055,-77825,4055,-77825,4086,-77880,4122,-78085);
      bend('w860980826',4188,-79144,4170,-79275,4209,-79142,4217,-79068)
    }
  }
  // Upper Thomson Road. The survey is older than the stairs of the underpass.
  // Lead both pavements round them. The two rails that ran down the bus stop
  // ramp make way for its own.
  if(i===-4&&j===-14){
    for(const p of foot??[]){
      if(p.join()==='787,4256,793,4166,766,4089')p.splice(2,2,800,4235,811,4170,810,4125);
      if(p.join()==='1355,3857,1370,4225,1396,4235')p.splice(2,2,1320,3905,1329,4040,1335,4160,1354,4205,1370,4225)
    }
    for(let k=(rail?.length??0)-1;k>=0;k--)
      if(['1372,3916,1377,4057','1372,3916,1392,4210'].includes(rail![k].join()))rail!.splice(k,1)
  }
  // Seletar West Park Connector, beside West Camp Road. The mapped line goes
  // through the drain railing, and back again 230 m on. Follow the surveyed
  // footpath, which stays between the railing and the road.
  if(i===1&&(j===-28||j===-29||j===-30)){
    const p:number[]|undefined=r?.find(q=>q.id==='w723548062')?.p;
    if(j===-28&&p?.[0]===1299&&p[9]===1457)
      p.splice(0,10,1271,-160,1305,0,1361,269,1466,778,1495,942,1530,1176,1564,1521);
    if(j===-29&&p?.length===28&&p[12]===1269&&p[26]===1354)
      p.splice(12,16,1269,2389,1217,2672,1168,3058,1151,3241,1138,3491,1138,3831,1145,4011,1159,4199,1198,4562,1262,4920,1305,5120,1338,5280);
    if(j===-30&&p?.[6]===3454&&p[7]===3231)
      p.splice(6,2,3713,2765,3482,3143,3361,3348,3025,3905,2896,4124)
  }
  // The east walk joins Bayfront outside the road parapet. End the
  // ground stroke at that landing and keep the palm on the verge.
  if(i===1&&j===-1){
    for(const line of foot??[])if(line.join()==='500,597,500,518,498,334')
      line.splice(0,4,517,487,517,450);
    if(t)for(let k=0;k<t.length;k+=5)if(t[k]===526&&t[k+1]===476)t[k]=542
  }
  // At 36 Andrew Road the light stands on the house side of the walk.
  // The crown overhangs it from farther along the fence (August 2024).
  if(i===-6&&j===-12){
    if(lamp)for(let k=0;k<lamp.length;k+=2)if(lamp[k]===3851&&lamp[k+1]===3368){lamp[k]=3839;lamp[k+1]=3374}
    if(t)for(let k=0;k<t.length;k+=5)if(t[k]===3853&&t[k+1]===3367){t[k]=3845;t[k+1]=3399}
  }
  // Shift the lamp off the cycleway approach to w880461550.
  if(i===10&&j===-21&&lamp)for(let k=0;k<lamp.length;k+=2)
    if(lamp[k]===4102&&lamp[k+1]===2183){lamp[k]=4137;lamp[k+1]=2178}
  // Keep surveyed strokes between the rails at each landing.
  if(i===-5&&j===-2&&foot)for(const line of foot)
    if(line.join()==='105,1585,556,2410')line.splice(2,0,268,1902,513,2346);
  if(i===1&&j===-8&&foot)for(const line of foot){
    if(line.join()==='2735,817,2369,1251')line.splice(2,0,2639,929,2539,1048);
    if(line.join()==='2696,1222,2662,1154,2541,1042')line.splice(4,2,2539,1048);
    if(line.join()==='2541,1042,2530,1031')line.splice(0,2,2539,1048)
  }
  if(i===15&&j===-6&&foot)for(const line of foot){
    if(line.at(-2)===3319&&line.at(-1)===3607)line.splice(-4,4,3270,3526,3279,3565,3287,3597,3330,3591);
    if(line[0]===3319&&line[1]===3607)line.splice(0,4,3330,3591,3363,3593)
  }
  if(i===-4&&j===1&&foot)for(const line of foot)
    if(line[0]===4533&&line[1]===1857)line.splice(8,4,4234,2152,4180,2197);
  if(i===13&&j===-5&&foot)for(const line of foot)
    if(line[0]===2554&&line[1]===637&&line.at(-2)===2856)line.splice(-2,2,2766,640,2856,626);
  if(i===15&&j===-6&&lamp)for(let k=0;k<lamp.length;k+=2)
    if(lamp[k]===3292&&lamp[k+1]===3592){lamp[k]=3300;lamp[k+1]=3576}
  if(i===-4&&j===1&&lamp)for(let k=0;k<lamp.length;k+=2)
    if(lamp[k]===4259&&lamp[k+1]===2119){lamp[k]=4251;lamp[k+1]=2112}
  // Centre the west crossing between its canopy posts. On the east
  // bank, turn before the bridge rail and keep the fork on dry ground.
  if(i===-25&&j===-17){
    if(lamp)for(let k=0;k<lamp.length;k+=2)if(lamp[k]===1500&&lamp[k+1]===1091)lamp[k+1]=1083;
    for(const p of foot??[])if(p.at(-4)===3568&&p.at(-2)===3647&&p.at(-1)===2169)
      p.splice(-4,4,3563,2356,3637,2181,3647,2169);
    for(const q of link??[])if(q.join()==='3556,2348,3574,2355,3646,2185,3628,2178')
      q.splice(0,8,3552,2347,3577,2358,3650,2186,3625,2175)
  }
  if(i===-24&&j===-18)for(const p of foot??[]){
    if(p.join()==='1593,4380,1551,3667,1490,3617')
      p.splice(2,2,1564,3680,1564,3640,1550,3635,1521,3635)
  }
  if(i===-24&&j===-17){
    for(const p of foot??[]){
      if(p[0]===1475&&p[1]===187&&p[2]===1537)p.splice(2,6,1506,189,1507,246,1610,250,1650,244);
      if(p[0]===1423&&p[1]===855)p.splice(0,4,1418,855,1379,970)
    }
    for(const q of link??[])if(q[0]===1474&&q[1]===195){
      q.splice(0,5,1474,201,1508,201,1508);
      q.splice(22,6,1535,233,1535,176,1473,175)
    }else if(q[0]===1392&&q[1]===965){
      q.splice(0,8,1365,950,1359,947,1348,971,1360,977);
      // Posts are inset 25 cm from this rim. Follow the slanted deck edge.
      q.splice(16,12,1377,984,1483,1033,1491,1010,1397,962,1432,863,1405,852)
    }
  }
  if(!foot)return;
  // Ang Mo Kio Avenue 3. Both through paths run beside the stair returns.
  // Keep the turn to each entrance on the ground below the upper flight.
  if(i===-5&&j===-19){
    // Bend the covered walk with its path, including the roof supports.
    for(const p of link??[])if(p[0]===4049&&p[1]===4838&&p.at(-4)===4233&&p.at(-3)===4649)
      p.splice(p.length-4,4,4120,4795,4153,4785,4200,4724,4203,4688,4233,4649,4210,4631,4178,4672,4184,4719,4145,4770,4106,4765);
    for(const p of foot){
      if(p[0]===4321&&p[1]===4079&&p[8]===3807&&p[9]===4622){
        p.splice(8,2,3896,4528,3885,4558,3881,4592,3839,4646,3798,4700,3786,4714,3763,4716);
        foot.push([3839,4646,3810,4624])
      }
      if(p[0]===4221&&p[1]===4640&&p[2]===4061&&p[3]===4847){
        p.splice(2,0,4191,4679,4192,4721,4150,4776,4139,4778,4121,4769);
        foot.push([4121,4769,4106,4752])
      }
    }
  }
  if(i===2&&j===-23)for(const p of foot){
    // Dedap Place. Meet inside the playground, then follow w882216608
    // around the east end of the rail to the kerb.
    if(p[0]===3720&&p[1]===4411)p.splice(0,2,3719,4377);
    const k=p.length-4;
    if(p[k]===3720&&p[k+1]===4411)p.splice(k,2,3719,4377,3765,4409,3780,4428)
  }
  if(i===7&&j===-7)for(const p of foot){
    // City Plaza. The bank path bends behind the two end posts of the
    // footbridge. Keep its side branch connected on the north side.
    const k=p.length-2;
    if(p[k]===4872&&p[k+1]===3233)p.splice(k-4,6,4861,3370,4865,3302,4851,3257,4849,3239);
    if(p[0]===4872&&p[1]===3233)p.splice(0,4,4849,3239,4848,3214,4867,3199);
    if(p[0]===4873&&p[1]===3216)p.splice(0,2,4848,3214)
  }
}

// Match each bend on both tiles after the stroke has its neighbour's end.
// Preserve the placement lines used by vegetation and street furniture.
export function followRails(i:number,j:number,lines:Pt[][]){
  // Follow the Balestier ramp between the bollards and the planted verge.
  // Both tiles take the same turn past the overpass pier on the seam.
  if(i===0&&(j===-7||j===-8)){
    const z=j===-7?0:512;
    for(const line of lines){
      const k=line.findIndex(([x,y])=>x===72.4&&y===z+9.3);
      if(k>=0&&line[k+1]?.[0]===62.6)
        line.splice(k,2,[79.4,z+13.9],[76.6,z+12.28],[74.1,z+10.72],[72.4,z+9.04],[66.4,z+5.2],[63.55,z])
    }
  }
  // On Crawford Bridge the painted route must round the south post and
  // stay on the river side of the fence to its north end.
  if(i===1&&j===-5)for(let k=0;k<lines.length;k++){
    const p=lines[k];
    if(p.length===4&&p[0][0]===442.4&&p[1][0]===425.6&&p[2][1]===88)
      lines[k]=[p[0],[444.4,128.3],[444.7,126.6],[441.1,119.7],[437.6,112.7],
        [434,105.7],[430.5,98.8],[427.7,93.6],[425.9,89.6],[421,80.1],[415.9,69.5],[416,65.5],p[3]]
  }
  if(i===5&&(j===-14||j===-13)){
    // Before How Sun Road. The apron runs in front of the seats.
    const z=j===-14?512:0;
    for(const line of lines){
      const k=line.findIndex(([x,y])=>x===296.9&&y===z);
      if(k>=2&&line[k-2][0]===291.4&&line[k-1][0]===296.8){
        line.splice(k-2,3,[286.9,z-17.5],[289.94,z-16.03],[290.84,z-14.95],[291.5,z-13.08],[293.06,z-10.87],[293.94,z-10.78],[294.49,z-10.32],[294.74,z-9.75],[294.86,z-8.09],[296.98,z-5.06],[302.86,z+2.78],[303.62,z+4.96],[304.22,z+8.26]);
        lines.push([[293,z-9],[295.8,z-4.5],[302.55,z+4.3],[303.6,z+5]],
                   [[295.7,z-8.5],[297.65,z-5.85],[304.85,z+3.55]])
      }
    }
  }
  if(i===-3&&(j===1||j===2)){
    // Follow the outside of Carlton City Hotel to Gopeng Street.
    const z=j===1?512:0;
    for(const line of lines){
      const k=line.findIndex(([x,y])=>x===186.2&&y===z);
      if(k>0&&line[k-1][0]===181.1&&line[k+1]?.[0]===188.2)
        line.splice(k,1,[184,z+3],[186.3,z+2.6],[187.2,z+1.9],[187.7,z+.4])
    }
  }
}
