import * as T from 'three';
import type {LabCtx} from './index';
import {KINDS,car,type CarKind} from '../kit/carshape';import {carPaint} from '../kit/carpaint';
/* Cars alone on asphalt, noses to the west, side on to the camera's south: near shapes at z 0, the ones used from afar at z 14.
   ?only=sedan,suv picks some. ?seed=n shifts the per-car choices. */
const COL=Object.fromEntries(KINDS.map((k,i)=>[k,k.startsWith('taxi')?0x27508a:[0xa9afb5,0xe3e8ee,0x24272a,0x5e2023][i%4]])) as Record<CarKind,number>;
export function build(c:LabCtx){const deck=new T.Mesh(new T.PlaneGeometry(90,70).rotateX(-Math.PI/2).translate(12,.004,5),new T.MeshStandardMaterial({color:0x4a4a49,roughness:.92}));deck.receiveShadow=true;c.root.add(deck);const q=new URLSearchParams(location.search),kinds=(q.get('only')?.split(',')??Object.keys(COL)) as CarKind[],n:Record<string,number[]>={};
  kinds.forEach((k,i)=>[true,false].forEach(f=>{const g=car(k,f),o=new T.InstancedMesh(g,carPaint('instance'),1),p=new T.Color(COL[k]);o.setMatrixAt(0,new T.Matrix4().makeRotationY(Math.PI/2).setPosition(i*6,.004,f?0:14));g.setAttribute('iC',new T.InstancedBufferAttribute(Float32Array.of(p.r,p.g,p.b,.4+6.2831853*(i+ +(q.get('seed')??0))),4));o.castShadow=o.receiveShadow=true;o.frustumCulled=false;c.root.add(o);(n[k]??=[]).push(g.attributes.position.count/3)}));(window as any).__tris=n}
