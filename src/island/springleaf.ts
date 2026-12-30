import type {RawTile} from './format';
import {smooth} from '../core/geo';

/* Upper Thomson Road over Sungei Seletar at Springleaf Nature Park, tiles -9_-25 and -9_-26. The height survey dips to the river beside the road.
   The northbound bridge, w539472413, therefore stood a metre above the road and the pavement at both ends, and people walked through its deck. */

/** Brings the bank up to each end of the deck. In island metres, since the south end lies 9 m from the edge between the tiles and both must agree.
 * Call after the shores, which would take the bank down again. */
export function springleafBank(H:Float32Array,ox:number,oz:number,N:number,CELL:number,PAD:number){
  if(ox+512+PAD<-4330||ox-PAD>-4260||oz+512+PAD<-12826||oz-PAD>-12740)return;
  for(let b=0;b<N;b++)for(let a=0;a<N;a++){
    const x=ox+a*CELL-PAD,z=oz+b*CELL-PAD,o=b*N+a;
    if(x<-4330||x>-4260||z<-12826||z>-12740)continue;
    const raise=(y:number,share:number)=>{H[o]+=Math.max(0,y-H[o])*share};
    /** Metres north along the deck from one of its ends, and east across it. */
    const from=(u:number,v:number)=>[.188*(x-u)+.982*(z-v),.982*(x-u)-.188*(z-v)];
    // The south end is at 4.9 m. The road falls gently to the survey 28 m away, and the verge is level as far as the other carriageway.
    const [s,t]=from(-4307.2,-12790.9);
    raise(4.87+.013*Math.min(0,s),smooth(-32,-22,s)*(1-smooth(5,12,s))*smooth(-19,-12,t)*(1-smooth(7,17,t)));
    // The north end is at 6.2 m. Below the deck the bank keeps under its slope.
    const [n,e]=from(-4302.5,-12766.4);
    raise(6.17+.05*Math.min(0,n),smooth(-12,-5,n)*(1-smooth(12,20,n))*smooth(-13,-6.5,e)*(1-smooth(7,17,e)));
    // The Springleaf Park Connector leaves from there. It goes down at 1 in 13 until it meets the survey.
    const c=.951*(x+4296.9)-.31*(z+12765.2),d=.31*(x+4296.9)+.951*(z+12765.2);
    raise(6.1-.075*c,smooth(-4,0,c)*(1-smooth(24,32,c))*(1-smooth(3,8,Math.abs(d))))
  }
}

/** LTA's point for bus stop 57019 is on the bridge. Its shelter stood on the river bank and came up through the deck, across the road and the
 * pavement. OpenStreetMap has the stop 34 m further south, where a shelter would leave under 50 cm beside the bollards. Safe to repeat. */
export function springleafStop(t:RawTile){
  if(t.i===-9&&t.j===-25)for(let n=0;n<(t.bus?.length??0);n+=2)if(t.bus![n]===3060&&t.bus![n+1]===217){t.bus!.splice(n,2);return}
}
