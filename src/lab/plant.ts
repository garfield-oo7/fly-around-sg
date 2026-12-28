import * as T from 'three';import type {LabCtx} from './index';import type {Ctx} from '../core/types';
import {excavator,mixer,stack} from '../areas/marinabay/west/site';import {coach,rig,rising,shade,tipper} from '../areas/marinasouth/plant';
/* Building-site plant on a plain floor. */
export function build(l:LabCtx){const c={...l,ground:()=>0} as unknown as Ctx;excavator(c,0,0,.4,0);excavator(c,8,2,-1.2,0,0x86604a,.2);mixer(c,16,0,.5,0);tipper(c,22,0,.5,0);coach(c,29,0,.5,0);rig(c,-10,0,.2,0);stack(c,4,8,.2,0,5,Math.random);stack(c,11,9,.6,0,5,Math.random);rising(c,-10,-45,0,0,48,22,4,5);shade(c,40,-20,0,0,24,17,1);
  const f=new T.Mesh(new T.PlaneGeometry(200,160).rotateX(-Math.PI/2),new T.MeshStandardMaterial({color:0x6b5a44,roughness:1}));f.receiveShadow=true;l.scene.add(f)}
