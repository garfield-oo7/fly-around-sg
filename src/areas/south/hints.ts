import type {GroundKind} from '../../core/types';import type {Pt} from '../../core/types';import {box,dist,inPoly,segDist} from '../../core/geo';
import raw from './hints.json';
/* What the ground painter and the tree planter ask before a place is built. Everything else in this folder loads when you come near. */
const H=raw as unknown as {parkPads:Pt[];ecpTracks:Pt[][];ecpBeach:Pt[][];sentosaBeach:Pt[][];boardwalk:Pt[]};
/** Rings for the ground paint: a band `w` wide along a line. */
export const band=(p:Pt[],w:number):Pt[][]=>p.slice(1).map((b,i)=>{const a=p[i],l=dist(a,b)||1,x=(b[0]-a[0])/l,z=(b[1]-a[1])/l,h=w/2,e=w*.3;return[[a[0]+z*h-x*e,a[1]-x*h-z*e],[b[0]+z*h+x*e,b[1]-x*h+z*e],[b[0]-z*h+x*e,b[1]+x*h+z*e],[a[0]-z*h-x*e,a[1]+x*h-z*e]] as Pt[]});
const at=(kind:GroundKind)=>(poly:Pt[])=>({kind,poly});
/** Stalls and tables of the Food Village, by map id. */ export const STALLS=['r14084327','w1055571756','w1055571757','w1055571758','w1055571759','w1055571760','w1055571761','w1055571762','w1055571763','w174717974','w174717975'];
export const ecpPaint=[...H.ecpTracks.flatMap(p=>band(p,3.5)).map(at('asphalt')),at('concrete')([[8747.4,-2412.3],[8780.6,-2368.7],[8823.1,-2373.2],[8856.5,-2388.6],[8804.3,-2450.5],[8793.7,-2441.7],[8779.1,-2459.4],[8747.1,-2457.3]])];
/** The strip of `w` metres behind a set of beaches, where the planting is by hand. */
const strip=(ps:Pt[][],w:number)=>{const L=ps.map(p=>({p,b:box(p)}));return(x:number,z:number)=>L.some(({p,b})=>x>b.x0-w&&x<b.x1+w&&z>b.z0-w&&z<b.z1+w&&(inPoly(x,z,p)||p.some((q,i)=>segDist(x,z,q,p[(i+1)%p.length])<w)))};
const sand=strip(H.ecpBeach,34),tracks=H.ecpTracks.map(p=>({p,b:box(p)})),byTrack=(x:number,z:number)=>tracks.some(({p,b})=>x>b.x0-13&&x<b.x1+13&&z>b.z0-13&&z<b.z1+13&&p.some((q,i)=>i>0&&segDist(x,z,p[i-1],q)<13));
export const offPads=(x:number,z:number)=>!H.parkPads.some(([a,b])=>(x-a)**2+(z-b)**2<4.2**2);
export const ecpWild=(x:number,z:number)=>!sand(x,z)&&!byTrack(x,z)&&!(x>8740&&x<8862&&z>-2470&&z<-2366)&&dist([x,z],[9471,-2590])>14&&offPads(x,z);
export const SENTOSA_SAND=H.sentosaBeach;
const white=strip(H.sentosaBeach,17);
export const sentosaWild=(x:number,z:number)=>!white(x,z);
export const ring=(ps:[number,number,number][])=>(x:number,z:number)=>!ps.some(p=>Math.hypot(x-p[0],z-p[1])<p[2]);
/** Gun pits, tunnel mouth, obelisk and beacon at Labrador stand on open ground. */
export const clearings=ring([[-5801,2187,14],[-5848,2140,13],[-5899,2018,12],[-5890,2028,8]]);
/** Berlayer Creek's boardwalk. It starts at the plaza by Labrador Park MRT and keeps to NParks' track as far as z 1605. The rest follows the landward edge of the mapped mangrove, where dated photographs with positions put it. */
export const CREEK:Pt[]=[[-5896.5,1434.8],[-5896.5,1463.4],[-5913.2,1483.9],[-5923.3,1484.1],[-5932.3,1489.1],[-5931.7,1534.4],[-5932.8,1545],[-5930.7,1557.9],[-5932.5,1571],[-5931.6,1604.9],[-5929,1639],[-5916,1662],[-5900,1676],[-5881,1709],[-5845,1746],[-5818,1778],[-5782,1812],[-5745,1851],[-5724,1868],[-5699,1899],[-5667,1927],[-5634,1964],[-5603,1994],[-5571,2032],[-5537,2071],[-5512,2093],[-5489,2112],[-5481,2124]];
/** The two look-outs over the creek, from the boardwalk out, on NParks' track. */
export const LOOKOUTS:Pt[][]=[[[-5738.9,1855.9],[-5735.7,1852.4],[-5736,1845.9]],[[-5566,2039.5],[-5561.2,2035.3],[-5559.6,2032.6]]];
const MUD:Pt[]=[[-5933,1525],[-5928,1607],[-5916,1651],[-5886,1712],[-5748,1856],[-5639,1968],[-5540,2075],[-5491,2116],[-5475,2130],[-5492,2081],[-5461,2100],[-5436,2107],[-5526,2016],[-5799,1747],[-5843,1703],[-5877,1657],[-5898,1628],[-5892,1583],[-5893,1443],[-5929,1443]];
export const creekWild=(x:number,z:number)=>!inPoly(x,z,MUD)&&!CREEK.some((q,i)=>i>0&&segDist(x,z,CREEK[i-1],q)<3.4);
/** The Sentosa Boardwalk's two edges, from the mapped plaza over the water. */
export const DECK_W:Pt[]=[[-3641.5,2426.7],[-3635.3,2453.5],[-3626.8,2530],[-3627.2,2577.7],[-3633.2,2620],[-3633.5,2634.4],[-3629.7,2656.2],[-3630,2670.7],[-3636.1,2678.3],[-3637,2687.3],[-3634.7,2697.4],[-3640.7,2713.7],[-3647.7,2725.5],[-3653.9,2736.6],[-3657.5,2751.8],[-3655.1,2770.6],[-3647.2,2786.8],[-3649.5,2798.3],[-3646.6,2811],[-3641.2,2818.1],[-3635,2821.8],[-3637.7,2856.5],[-3645.2,2887.2]];
export const DECK_E:Pt[]=[[-3622.2,2887.7],[-3620.9,2868.5],[-3608.9,2785.6],[-3608.7,2757.9],[-3600.3,2757.7],[-3598,2660.9],[-3604.8,2635.6],[-3605.6,2536],[-3606.5,2426.6]];
// Overlap the inland standing cutoff at both banks. Keep the original endpoints for the rails and piles.
export const BOARDWALK:Pt[]=[[-3641.5,2425.7],...DECK_W,[-3645.2,2888.2],[-3622.2,2888.7],...DECK_E,[-3606.5,2425.6]];
export const harbourPaint=[at('granite')([[-3950,2380],[-3607,2380],[-3607,2426],[-3924,2425.8],[-3950,2421]]),at('timber')(BOARDWALK)];
/** Paved terraces on the sea side of the Seafood Centre's two buildings. */
export const seafoodPaint=[[[8180.1,-2195.7],[8246.1,-2206.9],[8247.9,-2196.3],[8181.9,-2185.1]],[[8293,-2213.5],[8332.5,-2220.4],[8334.3,-2209.8],[8294.8,-2202.9]]].map(p=>at('concrete')(p as Pt[]));
