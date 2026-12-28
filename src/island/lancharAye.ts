import {clamp,lerp} from '../core/geo';
import type {RawTile} from './format';

// The AYE and Jalan Ahmad Ibrahim share asphalt beside Sungei Lanchar.
// The shoulder and the painted triangle at the exit distort the width
// estimate. Follow the surveyed dividers across the four-tile corner.
export function ayeLane(t:RawTile,road:string,k:number,points:[number,number,number][]){
  const dx=(t.i+33)*512,dz=(t.j+8)*512;
  for(const v of points){
    const x=v[0]+dx,z=v[2]+dz;
    let centre:number;
    switch(road){
      // Eastbound. The first three dividers cross the tile at a slope of
      // .093 and the through lanes are 3.77 m apart in the z direction.
      case 'w479772122':
        centre=k===0?.096*x-6.91-2.27*clamp((x+68)/64,0,1):
          lerp(z,.093*x-4.78+3.77*(k-1),clamp((x+104)/96,0,1));
        break;
      case 'w226204636':centre=lerp(z,.093*x-4.78+3.77*k,clamp((270-x)/120,0,1));break;
      case 'w115826793':centre=-9.26+.039*x;break;
      // Westbound, including the lane that joins from the service road.
      case 'w44638530':centre=lerp(z,.093*x+19.92-3.7*k,clamp((270-x)/120,0,1));break;
      case 'w632343903':
        centre=k===0?.096*x+23.08+1.18*clamp((x+93)/67,0,1):
          lerp(z,.093*x+19.92-3.7*(k-1),clamp((x+98)/90,0,1));
        break;
      case 'w115826790':centre=Math.min(24.78+.135*x,30.95+.096*x);break;
      // The 1.9 m stub falls past the junction once the lanes follow the
      // paint. Set it back along Tractor Road and follow the eastern kerb.
      case 'w646389533':
        if(t.j===-8){v[0]+=.94;v[2]-=11}
        if(k===0)v[0]+=1.76*clamp((z+54)/39,0,1);
        continue;
      // Clear the two narrow traffic islands on Jalan Ahmad Ibrahim.
      case 'w655524206':centre=Math.max(34.44+.096*x,Math.min(33.57+.11025*x,38.94+.069*x));break;
      case 'w634674196':centre=Math.max(-21.46+.096*x,-18.84+.021*x);break;
      case 'w655527052':{
        // The two lanes narrow from 4.16 m to 3.77 m at the side street.
        const offset=lerp(-21.48+4.16*k,-19.93+3.77*k,clamp((x-150)/56,0,1));
        centre=.096*x+offset-.0026*Math.max(0,x-206);
        break
      }
      // Stay either side of the painted divider until the bend flattens
      // into the next tile. The mapped centre drifts into the inner lane.
      case 'w655527051':
      case 'w479772120':{
        const bend=.094*x-19.62+3.82*k-.00185*Math.max(0,x-493)**2;
        centre=lerp(z,bend,clamp((548-x)/28,0,1));
        break
      }
      case 'w175878986':centre=lerp(z,.096*x+34.52-3.53*k,clamp((309-x)/70,0,1));break;
      default:return
    }
    v[2]=centre-dz
  }
}
