import {graded,level,type Line,type Stop} from './graded';

/* Bukit Batok East Avenue 6 over the Ulu Pandan canal, tiles -22_-13 and -22_-14. scripts/island/terrain.py holds the land beside this canal down
   to 1.8 m plus 0.75 m for each metre inland. So both carriageways, the Coast-to-Coast Trail beside them and their four bridges fell to 6 to 9 m,
   and climbed at up to 46% to East Avenue 3 at 20 to 22 m.
   Three things put the crossing higher. LTA records 5.4 m of headroom under the overhead bridge, whose slab is at 18.06 m: the road below is at
   12.66 m, not 6.8. The covered walk along the road is at 12.6 to 13.4 m. GEDTM30, the source of the survey, reads 14 to 18 m at the bridges.
   Kept: East Avenue 3, the covered walk, the overhead bridge and the ground where each line ends. Judged: the even grades between.
   World metres. */
const TRAIL=1.9,SLIP=2.4;
const lines:Line[]=[
  // The trail, and the footway that runs along with it.
  {half:TRAIL,reach:12,from:10,to:0,p:[[-11141.9,-6516.2,13.4],[-11125.6,-6521.5,12.7],[-11113.8,-6525.8,12.5],[-11101,-6532.4,12.4],[-11054.5,-6560.4,12.5],
    [-11025.9,-6585.1,13.4],[-11004.3,-6606.4,14.3],[-10983.7,-6630.4,15.15],[-10981.8,-6632.1,15.2]]},
  // Avenue 6 towards East Avenue 3, then away from it.
  {half:4.6,reach:9,from:10,to:0,p:[[-11129.2,-6548.1,16.55],[-11112.9,-6553.5,13.3],[-11103,-6557.4,12.55],[-11095.7,-6560.3,12.5],[-11080.3,-6568.1,12.6],[-11064.3,-6580.5,12.6],[-11049.9,-6593.4,12.8]]},
  {half:6.6,reach:9,from:0,to:0,p:[[-11049.9,-6593.4,12.8],[-11022.5,-6620.6,13.9],[-11003.4,-6639.4,14.8],[-10986.9,-6655.8,15.5]]},
  {half:4.6,reach:12,from:10,to:0,p:[[-11133,-6531,14.9],[-11120,-6534.4,13.4],[-11104,-6539.8,12.6],[-11087,-6549,12.5],[-11069,-6559.8,12.5],[-11052.5,-6573.7,12.7],
    [-11030.9,-6593.6,13.4],[-10993.3,-6632.2,15.1],[-10981.8,-6643.1,15.5]]},
  // The pavement at the far stair of the overhead bridge, as it is: the length of the flight follows from it.
  {half:1.6,reach:3,from:4,to:6,p:[[-11126,-6554.4,16.45],[-11120,-6556.9,15.4],[-11111,-6560.7,14.4],[-11104,-6563.7,13.4],[-11093.5,-6568.2,13.2]]},
  // From the road bridges up to East Avenue 3.
  {half:7,reach:9,from:0,to:7,p:[[-10978.3,-6664.3,16.8],[-10976.5,-6666.1,17.1],[-10954.7,-6687.5,21.9]]},
  {half:5.6,reach:9,from:0,to:7,p:[[-10972.9,-6651.5,16.8],[-10954.5,-6670.4,19.6],[-10947.8,-6677,20.7]]},
  {half:1.8,reach:9,from:0,to:10,p:[[-10976.5,-6666.1,17.1],[-10971.6,-6678.6,18.4],[-10970.2,-6689.2,19.2],[-10971.2,-6706,20.4],[-10974.4,-6719.2,21.1]]},
  {half:SLIP,reach:9,from:0,to:10,p:[[-10971.9,-6652.4,16.9],[-10965.2,-6653.1,17.3],[-10951.4,-6652,18.2],[-10943.8,-6650.2,18.7],[-10932.4,-6644.3,19.9]]},
  // The trail from the first footbridge to the corner, over the junction and down to the second.
  {half:TRAIL,reach:9,from:0,to:0,p:[[-10966.7,-6641.7,16.3],[-10957.5,-6643.1,17],[-10946.1,-6641.6,17.9],[-10943.9,-6645.9,18.35],[-10943.8,-6650.2,18.7]]},
  {half:TRAIL,reach:7,from:0,to:0,p:[[-10943.8,-6650.2,18.7],[-10945.2,-6656.2,18.9],[-10950.4,-6664.9,19.4],[-10954.5,-6670.4,19.7],[-10961.5,-6681,20.3],[-10966.6,-6687.7,19.9],[-10970.2,-6689.2,19.2],[-10981.9,-6691,17.6],[-10984.8,-6679.3,15.4]]},
  // Two footways off it, the way down to the bridge from the north bank, and the landing of the second footbridge.
  {half:TRAIL,reach:7,from:0,to:8,p:[[-10946.1,-6641.6,17.9],[-10938.4,-6635,19.4],[-10930,-6624.8,21.4]]},
  {half:TRAIL,reach:7,from:0,to:6,p:[[-10981.9,-6691,17.6],[-10982.4,-6694.4,17.75],[-10984.5,-6706.2,18]]},
  {half:1.6,reach:6,from:4,to:0,p:[[-11105.7,-6493.6,16.7],[-11103.5,-6502.9,13.9],[-11104.4,-6506.1,13]]},
  {half:1.6,reach:5,from:0,to:5,p:[[-10991.8,-6670.2,13.2],[-10993.7,-6668.1,13.05],[-10998.4,-6677.4,12.6]]}
];
export const pandanBed=graded(lines);

/** The bridges, from their west to their east end, and the one from the north bank to the foot of the overhead bridge. */
const decks:Record<string,[Stop,Stop]>={
  w135956866:[[-10981.8,-6632.1,15.2],[-10966.7,-6641.7,16.3]],
  w465466228:[[-10981.8,-6643.1,15.5],[-10972.9,-6651.5,16.8]],
  w135956856:[[-10986.9,-6655.8,15.5],[-10978.3,-6664.3,16.8]],
  w899774744:[[-10991.8,-6670.2,13.2],[-10984.8,-6679.3,15.4]],
  w190163165:[[-11112.9,-6527.7,12.6],[-11104.4,-6506.1,13]]
};
export const pandanDecks=level(decks);
