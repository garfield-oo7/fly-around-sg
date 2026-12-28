/** Towers and large roofs that replace the map skyline. The build needs
 * their centre and half extents to grade the ground under distant views. */
export const sites={
  'funan':[-669,-706.5,[98,64]],
  'ion':[-2673,-2095,[83,76]],
  'ngee-ann-city':[-2368,-1947,[119,101]],
  'tangs':[-2555,-2213,[73,64]],
  'wisma-atria':[-2536,-2065,[63,55]],
  'pinnacle':[-1640,905,[62,165]],
  'harbourfront':[-4100,2240,[165,150]],
  'reflections':[-5078,1998,[90,70]],
  'resorts-world':[-4020,3200,[160,250]],
  'interlace':[-5890,270,[165,125]],
  'sky-habitat':[-455,-7445,[52,60]],
  'd-leedon':[-5850,-3360,[165,125]],
  'stadium':[2041,-2149,[165,165]],
  'changi-tower':[14839,-8201,[15,15]],
  'town-peoples-park':[-1518,113,[48,42]],
} satisfies Record<string,[number,number,[number,number]]>;

export const TALL=new Set(Object.keys(sites).map(id=>'lm-'+id));
