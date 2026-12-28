import * as T from 'three';import type {LabCtx} from './index';
/* Bumboats on flat water, in each of their colours. */
export function build(c:LabCtx){[0x6a2418,0x1d4a34,0x5a3a22,0x8c3526].forEach((k,i)=>c.kit.props.bumboat(i*9,0,-.5+i*.25,{color:k}));const sea=new T.Mesh(new T.PlaneGeometry(90,60).rotateX(-Math.PI/2),new T.MeshStandardMaterial({color:0x24382f,roughness:.15}));sea.position.set(10,.02,0);c.scene.add(sea)}
