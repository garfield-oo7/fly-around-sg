import {graded,level,type Line,type Stop} from './graded';

/* Pang Sua Park Connector on the west bank of the canal, from the bend below Choa Chu Kang Link to Yew Tee Flyover, tiles -23_-24 and -23_-23.
   pangSuaBank.ts goes on from its south end and tells of the fault: the path rose and fell between 1.8 and 12.5 m four times in 500 m. The walk
   along the edge of Villa Verde, 10 to 15 m further in, did the same between 2 and 14 m.
   Kept: the ground at both ends, the steps between the two walks, and the upper walk where it is not in a pit. Judged: the grades between. GEDTM30
   reads 6 to 8 m on the path as far south as z -11740 and 9 to 13 m from there. The path stays below it, since it cannot leave the water it follows. */
const path:Stop[]=[[-11515.6,-12028,1.8],[-11508.6,-11988.7,4.5],[-11505,-11960,6],[-11493,-11894,6.6],[-11483.2,-11835.8,6.8],[-11480.4,-11806.4,6.9],[-11475.6,-11779.8,7.1],
    [-11476.5,-11760,7.4],[-11462.3,-11672,8.8],[-11455.5,-11605,9.2],[-11452.1,-11572,9.1],[-11448,-11514.6,8.9],[-11445.5,-11476.6,8.6],[-11443.3,-11460.2,8.15]];
const lines:Line[]=[
  {half:3.5,reach:9,from:8,to:12,p:path},
  // The top of the quay, so that the land does not rise again between the path and the water 4 to 6 m east of it.
  {half:2,reach:5,from:8,to:12,p:path.map(([x,z,y]):Stop=>[x+6,z,y-.2])},
  // The upper walk, and its way on to the crossing at Choa Chu Kang Link.
  {half:2,reach:6,from:0,to:0,p:[[-11460.4,-11573.4,9.2],[-11463.4,-11607,10.7],[-11467,-11648,11.3],[-11472.6,-11685,11.2],[-11478,-11716,10.6],[-11484.1,-11752,9.2],[-11490.8,-11791.3,8.7],
    [-11495.2,-11820,9.6],[-11501.4,-11860,10.9],[-11506.8,-11895,10.9],[-11512.9,-11934,9.7],[-11517.5,-11964,8.5],[-11521.2,-11987.9,6.1]]},
  {half:2,reach:5,from:0,to:0,p:[[-11521.2,-11987.9,6.1],[-11524.3,-12007.9,4.8],[-11527.8,-12025.9,3.6],[-11515.6,-12028,1.9]]},
  {half:2,reach:5,from:0,to:8,p:[[-11521.2,-11987.9,6.1],[-11531,-11983.3,5.6],[-11543.2,-11981.4,5.6]]},
  // Up to Villa Verde Bridge.
  {half:2,reach:5,from:0,to:4,p:[[-11452.1,-11572,9.1],[-11460.4,-11573.4,9.2],[-11460.1,-11567.5,9.6],[-11462.4,-11560.4,10.5],[-11466,-11550.5,11.5]]}
];
export const pangSuaNorth=graded(lines);
/** The footbridge from the park connector to the east bank further south. The survey reads the water below it, so its middle hung 1.7 m low. */
export const pangSuaDecks=level({w45158059:[[-11114.7,-10896,9.7],[-11088.8,-10915.9,9.5]]});
