import {family} from '../../core/family';
import {curtain,panel} from './east/util';import {towerGlass} from './east/towerglass';import {branch,litWall} from './east/gardens';import {puffMat} from './east/beds';
import {floodMat,paneMat} from './west/util';import {ironMat} from './west/iron';import {dirtMat} from './west/site';import {bulbsAll} from './lamps';
/* The hand-made surfaces round the bay, joined into two shaders (src/core/family.ts): thin sheets seen from both sides, and solid things. A new one goes in here. */
let done=false;
export function joinSurfaces(){if(done)return;done=true;
  family('bay-sheets',[curtain,panel,towerGlass,floodMat(),paneMat(),litWall()]);
  family('bay-solids',[...bulbsAll(),branch(),puffMat(),ironMat(),dirtMat()])}
