import type {Pt,Road} from '../core/types';
import {segDist} from '../core/geo';
/* Coney Island Park's main track between the paths to Area 2 and to the southern bank. NParks closed it for upgrading on
   14 December 2026 and expects to finish by 31 March 2027 (notice of 9 December 2026). The map marks the closure as
   highway=construction, which the tile generator leaves out. The track still exists, so it is drawn, and nothing here bars the way. */
const TRACK='w1593598715',WEST='w375638851',EAST='w180909711';
/** The mapped line (OpenStreetMap, 12 December 2026) in island metres, west to east. */
const LINE:Pt[]=[[7154.2,-13941.7],[7160.1,-13935.9],[7168.1,-13926.9],[7175.4,-13914.5],[7182.7,-13899.6],[7196.3,-13857.4],[7205.7,-13831.4],
  [7214.3,-13811.7],[7227.3,-13786.9],[7238.6,-13772],[7254.3,-13756.8],[7273.6,-13737.5],[7302.7,-13713],[7327.2,-13694.3],[7334.5,-13690.3],
  [7343.6,-13685.1],[7362.6,-13677.1],[7374.1,-13673.2],[7388,-13668.5],[7399.9,-13665.1],[7411,-13662.2],[7427.3,-13658.6],[7451.8,-13654.9],
  [7469.5,-13653.9],[7484.8,-13652.6],[7503.9,-13649],[7516.5,-13643.5],[7532.4,-13635.2],[7582.4,-13605.2],[7609.2,-13593.1],[7623.4,-13586.6],
  [7659,-13569.7]];
/** The corners each tile holds, with one beyond its edge so that the pieces overlap at the seams. */
const PIECES:Record<string,[from:number,to:number]>={'13_-28':[0,4],'14_-28':[0,8],'14_-27':[5,31]};

/** Lays the closed part of the main track, as wide as the open track beside it. A tile that brings it keeps its own.
    Its surface during the works is not known: the map said gravel to 2025, then asphalt, then concrete. Gravel is chosen because trees
    keep clear of natural surfaces only (trees.ts), and three trunks stood on this line. */
export function coneyWalks(i:number,j:number,roads:Road[]){
  const piece=PIECES[`${i}_${j}`];
  if(!piece||roads.some(r=>r.id===TRACK))return;
  const beside=roads.find(r=>r.id===WEST)??roads.find(r=>r.id===EAST);
  if(beside)roads.push({...beside,id:TRACK,surface:'gravel',
    pts:LINE.slice(piece[0],piece[1]+1).map(([x,z]):Pt=>[x-i*512,z-j*512])})
}

/* The southern bank. strand.ts lays a beach at about 2.5 m within 9 m of the water, but not where the height survey reads 9 to 15 m or more, so that
   cliffs stay. Here the survey carries a hill inland right to the water: 14 m of bank stood across the park connector, and the path to the main
   track went up 4 m in 4 m where the beach ends. Neither walk has steps or a bridge on the map, and NParks sends people along both while the main
   track is closed. How high the hill really is, is not known, so it stays. */
const CONNECTOR:Pt[]=[[7471.1,-13282],[7485.9,-13266.7],[7521.8,-13232.2],[7548.3,-13211.1],[7582.1,-13189.5],[7606,-13177.4]];
/** The path to the main track leaves this end of it, straight up the bank. */
const CLIMB=CONNECTOR.slice(0,2);
const BEACH=2.6,BANK=.8,RISE=.3,VERGE=5;
/** A ceiling over both walks that climbs away from them to the survey. It only ever lowers, in island metres, so neighbouring tiles agree. Call
 * after the shores. */
export function coneyBank(H:Float32Array,ox:number,oz:number,N:number,CELL:number,PAD:number){
  if(ox+512+PAD<7440||ox-PAD>7640||oz+512+PAD<-13330||oz-PAD>-13140)return;
  for(let b=0;b<N;b++)for(let a=0;a<N;a++){
    const x=ox+a*CELL-PAD,z=oz+b*CELL-PAD,o=b*N+a;
    if(x<7440||x>7640||z<-13330||z>-13140||H[o]<=BEACH)continue;
    const under=(line:Pt[],slope:number)=>{
      for(let n=1;n<line.length;n++)H[o]=Math.min(H[o],BEACH+slope*Math.max(0,segDist(x,z,line[n-1],line[n])-VERGE))
    };
    under(CONNECTOR,BANK);under(CLIMB,RISE)
  }
}
