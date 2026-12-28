import * as T from 'three';
import type {World} from '../core/world';import type {Env} from '../core/env';import type {Batcher} from '../core/batch';import type {Ground} from '../core/ground';import type {Glow} from '../core/glow';
import {Vegetation} from './vegetation';import {Props} from './props';import {Signs} from './signs';
/** Shared parts every area builds with. One set per area, so an area can be shown, hidden and thrown away whole. */
export class Kit{veg:Vegetation;props:Props;signs:Signs;
  constructor(root:T.Group,batch:Batcher,world:World,env:Env,ground:Ground,rand:(s:number)=>()=>number,glow?:Glow){const c={root,batch,world,env,ground,rand,glow};this.veg=new Vegetation(c);this.props=new Props(c);this.signs=new Signs(c)}
  flush(){this.veg.flush();this.props.flush();this.signs.flush()}
  update(dt:number,t:number,cam:T.Vector3){this.veg.update(dt,t,cam);this.props.update(dt,t,cam);this.signs.update(dt,t,cam)}}
export interface KitCtx{root:T.Group;batch:Batcher;world:World;env:Env;ground:Ground;rand:(s:number)=>()=>number;/** Night light. `glow?.add(x,z,radius,colour,k)` lights the ground and everything standing on it. */glow?:Glow}
