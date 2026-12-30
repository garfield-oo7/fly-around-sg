import type {Pt} from '../core/types';
import type {bukitTimahBridges} from './bukitTimahStairs';
import type {RawTile} from './format';
import {raiseFlyover} from './angMoKioFlyover';

/* Ang Mo Kio Avenue 5 Park Connector east of the Central Expressway, part of the Coast-to-Coast Trail. Island metres. */

/** Cut or bent stretches of the mapped cycleway. Each replaces the points of the shipped line from the first of `was` to the last. A line is
 * cut 16 m outside its tile, so the same stretch can end in a different point on each side. */
interface Bend{i:number;j:number;id:string;was:[Pt,Pt];now:Pt[]}
/** West of Nim Road and up to the side road at x 1000 the mapped line weaves through a pair of surveyed railings, 1.2 m apart. LTA's footpath and
 * OneMap both have the path on the road side of them there. Between x 531 and 773 they disagree, and the line stays as mapped. */
const WEST:Pt[]=[[364.46,-10177.5],[367.5,-10179],[371,-10178.35],[382.3,-10177.2],[391.9,-10177.7],[403.8,-10179.1],[411.8,-10180.8],[427.9,-10183.9],
  [437.6,-10187.6],[439.4,-10188.7],[443.6,-10193.1],[464.6,-10200.1],[470.5,-10200.2],[476.8,-10199.1],[483.4,-10200],[512.1,-10207.95]];
const NIM:Pt[]=[[1002.2,-10338.7],[996.6,-10334.9],[986.7,-10333.6],[970.6,-10330.7],[948.5,-10325.7],[893.3,-10311.6],[865.5,-10306.1],[846.5,-10300.1],[838.6,-10297.9],[800.9,-10288.1],[797,-10289.2],[794.6,-10294]];
/** From the railing at the bus stop to the canal the mapped line runs outside the railing, down on the bank. LTA's footpath and OneMap have it between
 * the two railings. */
const MOUTH:Pt[]=[[2058.5,-10396.9],[2068,-10394.7],[2074.6,-10392.5],[2078,-10392],[2107,-10393.4],[2128.8,-10394.4]];
/** The bridge over the canal, from bank to bank, with the height of the walking level. The source terrain dips 5 m here and the avenue dips with it. The
 * deck starts on the slope before the lowest point and ends level with the east bank. */
const DECK:[number,number,number][]=[[2144,-10394.9,3.98],[2151,-10395,4.5],[2158,-10395.05,5],[2165,-10395.05,5.5],[2172,-10395,5.95],[2179.5,-10394.9,6.45],[2187.3,-10394.75,6.98]];
const EAST:Pt[]=[[2187.3,-10394.75],[2196,-10394.75],[2202.6,-10395.4],[2205.6,-10396.9],[2213,-10399],[2225,-10400.8],[2243,-10402.2],[2255,-10403.4],[2262,-10405.1],[2267.4,-10407.3]];
const flat=(p:[number,number,number]):Pt=>[p[0],p[1]];
const BENDS:Bend[]=[
  {i:0,j:-20,id:'w872910133',was:[[528,-10215.9],[364.5,-10177.5]],now:[...WEST,[528.7,-10212.2]].reverse() as Pt[]},
  {i:1,j:-20,id:'w872910133',was:[[537.7,-10218.7],[496,-10206.7]],now:[[537.7,-10218.7],[531.4,-10216.9],[528.7,-10212.2],[496,-10203.5]]},
  {i:1,j:-21,id:'w194785068',was:[[1002.2,-10338.7],[794.6,-10294]],now:NIM},
  {i:3,j:-21,id:'w194785068',was:[[2064,-10396.3],[2058.5,-10396.9]],now:[[2064,-10395.63],[2058.5,-10396.9]]},
  {i:4,j:-21,id:'w194785068',was:[[2155.3,-10396.9],[2058.5,-10396.9]],now:[...MOUTH,flat(DECK[0])].reverse()},
  {i:4,j:-21,id:'w464206330',was:[[2200.1,-10398.9],[2155.3,-10396.9]],now:DECK.map(flat).reverse()},
  {i:4,j:-21,id:'w464206331',was:[[2267.4,-10407.3],[2200.1,-10398.9]],now:[...EAST].reverse()}
];
/** Railings by their ends. A surveyed railing is one straight bar between its ends, so where the ground sags it hung as high as a head. These follow the
 * ground, and stop where the deck has its own. The ones by the footbridge at x 2017 ran through the foot of its stair. */
const RAILS:{i:number;j:number;was:[Pt,Pt];now:Pt[][]}[]=[
  {i:4,j:-21,was:[[2076,-10393.3],[2189.3,-10399.1]],now:[[[2076,-10393.3],[2090,-10394],[2104,-10394.7],[2114,-10395.25],[2124,-10395.75],[2134,-10396.25],[2142,-10396.65],[2144.4,-10396.5]],[[2184.5,-10398.9],[2189.3,-10399.1]]]},
  {i:4,j:-21,was:[[2076.2,-10388.5],[2174.1,-10393.1]],now:[[[2076.2,-10388.5],[2090,-10389.15],[2104,-10389.8],[2114,-10390.25],[2124,-10390.75],[2134,-10391.2],[2142,-10391.6],[2149,-10391.95]]]},
  {i:4,j:-21,was:[[2128.8,-10392.9],[2076.3,-10390.5]],now:[[[2144.2,-10393.4],[2136,-10393.2],[2128.8,-10392.9],[2120,-10392.5],[2110,-10392.05],[2095,-10391.4],[2076.3,-10390.5]]]},
  {i:4,j:-21,was:[[2176.3,-10393.2],[2195,-10393.8]],now:[[[2187.4,-10393.25],[2195,-10393.65]]]},
  {i:4,j:-21,was:[[2183.6,-10395.3],[2206.9,-10403.1]],now:[[[2187.4,-10396.25],[2198.1,-10396.35],[2204.1,-10397.4],[2204.7,-10398.3],[2204.4,-10400.9],[2204.5,-10401.7],[2204.9,-10402.3],[2205.5,-10402.8],[2206.2,-10403.1],[2206.9,-10403.1]]]},
  {i:3,j:-21,was:[[2048,-10395.3],[1975.4,-10387.6]],now:[[[2048,-10395.3],[2044.5,-10395.7],[2029.2,-10394.9],[2024.9,-10394.1]],[[2008.7,-10390.7],[1999.5,-10388.8],[1991.5,-10388.4],[1991.4,-10388.7],[1990,-10388.7],[1990,-10388.3],[1975.4,-10387.6]]]}
];
/** Two street lights that came up through the deck of the same footbridge. */
const LAMPS:[Pt,Pt][]=[[[2016.8,-10389],[2020.7,-10389]],[[2017.1,-10355.6],[2020.7,-10356]]];

/** Corrects the survey of a tile before anything is built from it. */
export function angMoKioConnector(t:RawTile){
  if(t.i<0||t.i>4||t.j<-21||t.j>-20)return;
  const X=t.i*512,Z=t.j*512,pack=(l:Pt[])=>l.flatMap(([x,z])=>[(x-X)*10,(z-Z)*10]);
  const find=(p:number[],[x,z]:Pt)=>{
    for(let k=0;k<p.length;k+=2)if(Math.hypot(p[k]/10+X-x,p[k+1]/10+Z-z)<.2)return k;
    return -1
  };
  for(const b of BENDS)if(b.i===t.i&&b.j===t.j){
    const r=t.r?.find(q=>q.id===b.id),from=r?find(r.p,b.was[0]):-1,to=r?find(r.p,b.was[1]):-1;
    if(!r||from<0||to<from)continue;
    r.p.splice(from,to-from+2,...pack(b.now));
    if(b.id==='w464206330')r.y=DECK.map(p=>p[2]*10).reverse()
  }
  for(const q of RAILS)if(q.i===t.i&&q.j===t.j&&t.rail){
    const k=t.rail.findIndex(p=>find(p.slice(0,2),q.was[0])===0&&find(p.slice(-2),q.was[1])===0);
    if(k>=0)t.rail.splice(k,1,...q.now.map(pack))
  }
  if(t.lamp)for(const [was,now] of LAMPS){
    const k=find(t.lamp,was);
    if(k>=0)t.lamp.splice(k,2,...pack([now]))
  }
  raiseFlyover(t)
}

/** Two footbridges over the avenue, for the table in bukitTimahStairs.ts: LTA 52916 by Ang Mo Kio Linear Park and 54052 by the bus stop at x 2030. LTA's
 * outlines include the stairs, which became level deck, and made-up stairs hung across the path. These follow the outlines and OpenStreetMap's steps. */
export const angMoKioBridges:typeof bukitTimahBridges=[
  {i:2,j:-21,corner:[1073.9,-10345.7],
    deck:[[1090.1,-10347],[1090.1,-10344.4],[1090.1,-10312.3],[1093.85,-10312.3],[1093.85,-10314.9],[1093.85,-10347]],
    piers:[[1092,-10346],[1092,-10328.8],[1092,-10313.4]],
    stairs:[{head:[1090.1,-10345.7],foot:[1074.6,-10344.55]},{head:[1093.85,-10313.6],foot:[1110.1,-10314.6]}]},
  {i:3,j:-21,corner:[2009.3,-10388.1],
    deck:[[2016,-10388.6],[2015.1,-10388.6],[2015.1,-10352.6],[2016,-10352.6],[2016,-10350.4],[2018.3,-10350.4],[2018.3,-10352.6],[2019.1,-10352.6],[2019.1,-10388.6],[2018.2,-10388.6],[2018.2,-10391],[2016,-10391]],
    piers:[[2017.1,-10388.2],[2017.1,-10371.2],[2017.1,-10357]],
    stairs:[
      {head:[2016,-10389.8],foot:[2022.8,-10392.6],turn:{share:.6,from:[2010.9,-10389.3],to:[2010.7,-10391.4],
        slab:[[2011,-10388.25],[2010.6,-10392.45],[2008.7,-10392.25],[2009.1,-10388.05]],pier:[2009.8,-10390.3]}},
      {head:[2018.3,-10351.5],foot:[2017,-10353.75],turn:{from:[2023.9,-10350.6],to:[2024.2,-10352.65],
        slab:[[2023.7,-10349.55],[2024.4,-10353.65],[2026.3,-10353.3],[2025.6,-10349.25]],pier:[2025.1,-10351.4]}}]}
];
