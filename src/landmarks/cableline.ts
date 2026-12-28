/** Metres east, south and above ground. Keep the cleared strip and the actual ropes
 * on the same route without loading the cable car model at boot. */
export type Stop=[number,number,number,'mast'|'pass']|[number,number,number,'station',string];
export const SENTOSA:Stop[]=[
  [-4143.2,3414.2,10,'station','w684974291'],[-4230.5,3374,22,'mast'],[-4290,3346.5,20,'mast'],
  [-4365.3,3311.9,10,'station','w480159876'],[-4480,3265.7,20,'mast'],
  // The 369 m span would sag below the ridge. Carry it over the crest on a hill mast.
  [-4621,3208.8,24,'mast'],[-4822,3127.6,24,'mast'],[-4960.4,3073,9,'station','w482481315']
];

/** Tower 2 uses the same ground sample as the rest of the HarbourFront complex.
 * Its boarding platform spans 50 m between the two glass towers. */
export const HARBOUR={x:-4090,z:2240,deck:45.5,length:50};

export const FABER:Stop[]=[
  [-4066.7,1531.3,9,'station','w184389542'],[-4101,1826.8,36,'mast'],
  [-4152.8,2268.4,HARBOUR.deck,'pass'],[-4223.1,2788,88,'mast'],
  [-4264.5,3252.3,11,'station','w159637725']
];
export const STATIONS=[...FABER,...SENTOSA].flatMap(s=>s[3]==='station'?[s[4]]:[]);
