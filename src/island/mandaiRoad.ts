import type {Pt} from '../core/types';
import type {EstateFile} from '../kit/estate';
import type {RawTile} from './format';
import {seletarDecks} from './seletarCut';

/* The west pavement of Mandai Road, from Upper Thomson Road over the Seletar Expressway to the dam of Upper Seletar Reservoir. Tiles -9_-26 to
   -11_-26, in island metres. OpenStreetMap draws it along LTA's railings, or behind them, and 5 m too far from the road on the bridge, where it
   passed for a footbridge of its own and was lifted 4 m above the road. LTA has the pavement on the road side of its railings. Beside a railing
   the middle keeps 1.2 to 1.3 m off it, half the width of the pavement. Over the expressway it is LTA's own line. */
const ACROSS:Pt[]=[[-5152.5,-13275.2],[-5146.3,-13274.1],[-5135.8,-13272.2],[-5076,-13259.7],[-5071.1,-13259]];
const PATHS:Record<string,Pt[]>={
  // The dam to the bridge.
  w1152828163:[[-5246.5,-13297.3],[-5237.6,-13294.2],[-5232.1,-13294],[-5210,-13287.6],[-5193.4,-13283.3],[-5180.5,-13280.3],ACROSS[0]],
  // The bridge to Mandai Road Track 7.
  w1152828162:[ACROSS[4],[-5055,-13256],[-5048.3,-13253.6],[-5042.8,-13250.9],[-5037.6,-13247.7],[-5032.7,-13244.1],[-5028.2,-13240],[-5020.1,-13231.1],[-5007.4,-13211.7],[-5005.1,-13208.4],[-4937.2,-13114.5]]
};
const BRIDGE='w1152828164';
/** The corner with Upper Thomson Road: the slip road crossing, and the pavement round the outside of the railing. */
const CORNER:Pt=[-4332.4,-12937];
const CROSSING='w858060216',ROUND='w858060217';
const OUTSIDE:Pt[]=[[-4346.9,-12974.6],[-4341.4,-12960],[-4340.5,-12958.9],[-4336.3,-12945.8],CORNER,[-4331.5,-12935.1],[-4324.3,-12921.2],[-4325,-12916.8],[-4328,-12913.6],[-4330.1,-12904.9],[-4331.5,-12898.6]];
/** What the survey has below the east end of the bridge, in tenths of a metre of the tile: a fence stood across the pavement. It stops beside it. The
 * rest of what was there goes in seletarCut.ts. */
const FENCE='468,508,585,646';

/** Call before anything is built from the tile. Safe to repeat. */
export function mandaiRoadPaths(t:RawTile){
  if(t.j!==-26||t.i<-11||t.i>-9)return;
  const X=t.i*512,Z=t.j*512,flat=(l:Pt[])=>l.flatMap(([x,z])=>[Math.round((x-X)*10),Math.round((z-Z)*10)]);
  for(const r of t.r??[]){
    if(PATHS[r.id])r.p=flat(PATHS[r.id]);
    // Each tile has its own piece of the bridge. Its points keep their heights and move across to the road.
    if(r.id===BRIDGE)for(let k=0;k<r.p.length;k+=2){
      const x=r.p[k]/10+X,n=Math.max(1,ACROSS.findIndex(q=>q[0]>=x-.1)),[a,b]=[ACROSS[n-1],ACROSS[n]];
      r.p[k+1]=Math.round((a[1]+(b[1]-a[1])*(x-a[0])/(b[0]-a[0])-Z)*10)
    }
    if(r.id===CROSSING)r.p.splice(-2,2,...flat([CORNER]));
    if(r.id===ROUND){
      const [from,to]=[flat([OUTSIDE[0]]),flat([[-4331.4,-12907.4]])],at=(q:number[])=>r.p.findIndex((v:number,k:number)=>k%2===0&&Math.abs(v-q[0])<2&&Math.abs(r.p[k+1]-q[1])<2);
      const [a,b]=[at(from),at(to)];
      if(a>=0&&b>a)r.p.splice(a,b-a+2,...flat(OUTSIDE))
    }
  }
  seletarDecks(t);
  if(t.i!==-10)return;
  for(const p of t.rail??[])if(p.join()===FENCE)p.splice(0,2,502,549)
}

/** The mapped litter bin at the lookout tower by the dam stood on what is now paving, level with the road and 40 cm up its side. It moves to the grass
 * at the edge. Four numbers for each prop: kind, place and heading. */
export function lookoutBin(e:EstateFile,i:number,j:number){
  if(i===-11&&j===-26)for(let k=0;k<(e.p?.length??0);k+=4)if(e.p![k+1]===1359&&e.p![k+2]===5115){e.p![k+1]=1365;e.p![k+2]=5086}
}
