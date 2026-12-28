/* Which lights are on in a building at night, in one place: the near walls (kit/buildings.ts) and the far blocks (island/far.ts) both read
   it, so a block looks the same before and after it swaps. The share that is lit comes from uLife, set by core/day.ts for the hour.
   Every flat, tenant and block has a fixed number of its own and is lit while the share stands above it. So lights go one by one, and
   what is lit at 23:00 was also lit at 22:00.

   Read off photos whose clocks agree with their skies (files and counts beside the curves in core/day.ts):
   - Offices, 19:32 to 19:41 on weekdays: nearly every floor has some light, in broken runs of two to eight windows, brightest at the
     ceiling. A quarter of the floors go as one. Whole floors in one flat white are rare. Dark glass is black.
   - HDB flats: half the lit windows are cool white, a quarter neutral, a quarter warm. Condominiums: four in five are warm.
   - A flat with somebody home lights one main room, and each other room about one time in five.
   - HDB corridors, stairs and lift lobbies: a lamp every second bay on every storey, all night. From afar the corridor side of a slab is the
     brightest thing in an estate, white bands from end to end, and its window side is dark (Toa Payoh from above, 2017, 20:59 and 21:00). The lamps
     were orange in 2009 and white by 2017. No photo shows them dimmed late at night, so they are not. */
export const NIGHT_GLSL=/* glsl */`/* Needs uNight and uSun in scope. */uniform vec4 uLife;
  float nh(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
  // The common lamps of a block come on together at dusk, each block at its own moment.
  float nOn(float s){return step(.08+.50*nh(vec2(s*19.,2.)),uNight);}
  // Crowns and floodlit fronts go off late, one tower after another, with the last places to close. They stay off before dawn (a photo at 06:33 shows
  // every one dark), when the sun is well round to the east.
  float nLate(float s){return nOn(s)*step(.10+.30*nh(vec2(s*23.,5.)),uLife.w)*step(uSun.x,.35);}
  vec3 nLamp(float s){return nh(vec2(s*31.,4.))<.92?vec3(.88,.95,1.):vec3(1.,.96,.88);}
  /* A wall nobody lights. Low down it takes a little from the lamps of the blocks and streets around it; high up only the sky reaches it. Toa Payoh from
     above at 21:00: window sides and dark towers .013 to .015 of white, walls that face a lit slab .07 to .09, corridors .10 on average with their tubes
     clipped. City towers over the bay are all but black above their podiums. h: metres above the ground. */
  float nWall(float h){return 1.-.55*uNight*smoothstep(12.,110.,h);}
  float nGlow(float h){return .016*uNight*exp(-max(h,0.)/50.);}
  // Blocks of flats stand close, so their ends and backs also catch the white of the corridors across the way: a dim cream in the photos, never black.
  const vec3 N_NEAR=vec3(2.3,2.15,1.9);
  vec3 nHome(float k,float warm){return k<warm?mix(vec3(1.,.66,.34),vec3(1.,.80,.54),fract(k*37.)):k<warm+.20?vec3(1.,.94,.84):vec3(.82,.92,1.);}
  vec3 nHomeMean(float warm){return vec3(1.,.73,.44)*warm+vec3(1.,.94,.84)*.20+vec3(.82,.92,1.)*(.80-warm);}
  vec3 nOffice(float s){float k=nh(vec2(s*59.,8.));return k<.50?vec3(1.,.95,.82):k<.76?vec3(1.,.85,.58):vec3(.86,1.,.93);}
  // How much of an office tower is still at work. At 21:02 one tower shows a fifth of its windows and its neighbour nearly all. The mean is 1.
  float nBusy(float s){float h=nh(vec2(s*43.,6.));return .50+1.50*h*h;}
  // A stretch of wall too far off to show single windows is still uneven. The mean over many stretches is 1. m: metres along and up; px: metres a pixel.
  float nPatch(vec2 m,float s,float px){float n=max(0.,ceil(log2(max(px,.01)/2.6)));float h=nh(floor(m/(vec2(6.,5.6)*exp2(n)))+s*37.+n*7.);return .15+2.55*h*h;}
  // Floodlight on a wall from lamps in a row on a ledge: brightest where they stand, gone some way up. y: metres above the ledge; h: metres it takes to fade; x along the wall.
  float nWash(float y,float h,float x,float px){return clamp(y/max(px,.05)+.5,0.,1.)*(.06+exp(-max(y,0.)/h)*(.70+.40*cos(x*1.4)*(1.-smoothstep(.8,2.2,px))));}
  // Of the tall towers a fifth carry a lit cap and one in fourteen a floodlit top; one tall condominium in five has a warm roof line. d: metres below the roof.
  vec3 nCrown(float s,float H,float d,float x,float px,vec3 wall,bool condo){float la=uNight*nLate(s);if(la<=0.)return vec3(0.);float ck=nh(vec2(s*83.,1.)),e=max(px,.05);
    if(condo)return H>60.&&ck<.20?vec3(1.,.78,.46)*la*(.75*min(1.,.4/e)*(1.-smoothstep(max(.4,e),max(.4,e)+e*.5,d))+.16*wall*(1.-smoothstep(0.,6.,d))):vec3(0.);
    if(H<90.)return vec3(0.);return ck<.20?mix(vec3(.93,.97,1.),vec3(1.,.90,.72),step(.5,nh(vec2(s*53.,7.))))*la*.8*(1.-smoothstep(3.0,3.0+e,d)):ck<.27?vec3(1.,.90,.70)*wall*la*.85*nWash(clamp(H*.09,9.,15.)-d,clamp(H*.022,2.2,3.4),x,e):vec3(0.);}
  // Lamps under the ceiling of a corridor, one every lsp metres. x along it, y below the ceiling.
  float nPool(float x,float y,float lsp,float px){float d=(fract(x/lsp)-.5)*lsp;return mix(1./(1.+(d*d+y*y)/1.6),.37,smoothstep(.35,1.,px/lsp));}
  // Office light comes from the ceiling. From the street one sees the lit ceiling through the top of the glass and a dim room below. my: 0 sill, 1 head. Its mean is .56.
  // From above one sees the lit floor instead, evenly. up: how steeply one looks up.
  float nStrip(float my,float px,float up){float e=max(.24,px);return mix(.56,.10+1.02*smoothstep(.55-e,.55+e,my),smoothstep(-.35,.02,up));}
  // The lamps of the common parts, on a painted wall: what spreads everywhere, and what falls under each tube.
  const float N_LOW=.48,N_TUBE=1.65;
  const float N_HOME=1.6,N_OFFICE=1.70,N_ROOMS=.20;`;
