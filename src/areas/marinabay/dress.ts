import {segDist} from '../../core/geo';import {HELIX_LINE,HELIX_RADIUS} from './east/helix';
import type {Ctx} from '../../core/types';
import {Signs} from '../../kit/signs';import {mountPlaces} from '../../kit/mount';
/** Names, planting and furniture around the bay. */
export function dress(c:Ctx){const P=c.places,s=c.kit.signs;
  const shops=P.filter(p=>p.visible==='route'&&/Waterboat|Esplanade Annexe/.test(p.faces??'')&&!/building|pier|hotel|landmark/.test(p.type));
  mountPlaces(c,shops,{height:4,maxW:7});
  const mall=P.filter(p=>/Shoppes at Marina Bay Sands|Casino|SkyPark|Hotel Tower/.test(p.faces??''));s.directory(300,72,-2.2,{title:'The Shoppes at Marina Bay Sands',note:'Tenants as listed by the mall on 23 December 2026',groups:Signs.byFloor(mall)});
  const esp=P.filter(p=>/Esplanade Mall/.test(p.faces??''));if(esp.length)s.directory(-60,-448,Math.PI,{title:'Esplanade Mall',groups:Signs.byFloor(esp)});
  for(const p of P)if(p.type==='mrt_exit'){const m=/^(.*?) MRT Station Exit (\w+)/.exec(p.name);if(m)s.station(p.x,p.z,0,m[1],'',m[2])}
  // In front of the Esplanade the real trees are small and open, so the domes and Y columns show between them.
  let k=0;for(const {x,z,species,h=11} of c.data.trees){
    if(x<=-330||x>=1250||z<=-700||z>=520)continue;
    if(x>-150&&x<140&&z>-475&&z<-415){if(k++%2===0)c.kit.veg.add('angsana',x,z,{h:9,variant:k%2});continue}
    if(/palm/i.test(species??'')){c.kit.veg.add('royalpalm',x,z,{h});continue}
    // Rain trees spread almost as far as they are tall. Keep the rows clear of the outer steel tubes.
    let height=h;
    for(let i=1;i<HELIX_LINE.length;i++)height=Math.min(height,segDist(x,z,HELIX_LINE[i-1],HELIX_LINE[i])-HELIX_RADIUS);
    if(height>=3)c.kit.veg.add('raintree',x,z,{h:height})
  }
}
