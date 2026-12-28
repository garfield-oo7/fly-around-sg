import * as T from 'three';
import {leafAtlas} from '../kit/leaves';import type {LabCtx} from './index';import type {PlantKind} from '../kit/vegetation';import type {Pt} from '../core/types';
/* Rows, all facing +z. z 0: the tree species. z 60: low plants. x 200: a 600 tree park to measure. */
export const TREES:PlantKind[]=['raintree','angsana','tembusu','yellowflame','seaalmond','casuarina','mangrove','frangipani','coconut','royalpalm','fanpalm'];
export function build(c:LabCtx){const v=c.kit.veg;{const m=new T.Mesh(new T.PlaneGeometry(10,10),new T.MeshBasicMaterial({map:leafAtlas(),fog:false}));m.position.set(0,5,-900);c.scene.add(m)}
  const xs=[-78,-50,-31,-14,2,14,23,31,41,52,62];TREES.forEach((k,i)=>v.add(k,xs[i],0,{variant:0}));TREES.forEach((k,i)=>v.add(k,xs[i],-400,{variant:1}));
  (['shrub','fern','bougainvillea','heliconia'] as PlantKind[]).forEach((k,i)=>{for(let j=0;j<3;j++)v.add(k,-8+i*4+(j-1)*1.1,60+(j%2)*.8,{variant:j})});v.hedge([[-14,58],[-14,64]],1.1,.8);v.hedge([[10,58],[16,58]],.7,.6);
  const lawn:Pt[]=[[-30,50],[30,50],[30,80],[-30,80]];v.grass(lawn);const g=new T.Mesh(new T.PlaneGeometry(60,30).rotateX(-Math.PI/2).translate(0,.004,65),new T.MeshStandardMaterial({color:new T.Color(.12,.18,.045),roughness:.95}));g.receiveShadow=true;c.scene.add(g);
  const r=c.rand(4),mixK:PlantKind[]=['raintree','raintree','angsana','royalpalm','coconut','tembusu','yellowflame','fanpalm','seaalmond','frangipani'];for(let i=0;i<600;i++)v.add(mixK[r()*10|0],220+r()*300,(r()-.5)*300);for(let i=0;i<300;i++)v.add((['shrub','heliconia','bougainvillea','fern'] as PlantKind[])[r()*4|0],220+r()*300,(r()-.5)*300);
  for(let i=0;i<5;i++)c.batch.box(.45,1.72,.3,'plaster',0xb04030,{x:xs[i]+4,z:4});}
