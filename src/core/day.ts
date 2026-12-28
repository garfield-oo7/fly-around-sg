/* Singapore's clock, its true sun and moon, and what the city does at each hour. Everything that lights up or goes quiet reads this one file.
   Singapore keeps UTC+8 all year, so the visitor's own time zone never matters. */
export type V3=[number,number,number];
const D=Math.PI/180,sin=(d:number)=>Math.sin(d*D),cos=(d:number)=>Math.cos(d*D);
export const LAT=1.290,LON=103.852;
/** Hours since midnight in Singapore. */
export const sgHour=(ms=Date.now())=>((ms/3.6e6+8)%24+24)%24;
/** Whole days since 1 January 1970, by Singapore's calendar. */
export const sgDay=(ms=Date.now())=>Math.floor((ms/3.6e6+8)/24);
/** 0 Sunday to 6 Saturday. */
export const weekday=(day:number)=>(((day+4)%7)+7)%7;
// From right ascension and declination (degrees) to a direction: x east, y up, z south.
const horizon=(jd:number,ra:number,dec:number):V3=>{const H=280.46061837+360.98564736629*(jd-2451545)+LON-ra;return[-cos(dec)*sin(H),sin(LAT)*sin(dec)+cos(LAT)*cos(dec)*cos(H),-(cos(LAT)*sin(dec)-sin(LAT)*cos(dec)*cos(H))]};
const jdOf=(day:number,h:number)=>2440587.5+day+(h-8)/24;
const sunLon=(T:number)=>{const M=357.52911+35999.05029*T;return 280.46646+36000.76983*T+(1.914602-.004817*T)*sin(M)+.019993*sin(2*M)+.000289*sin(3*M)-.00569};
/** Where the sun stands. Meeus, Astronomical Algorithms, chapter 25: good to a hundredth of a degree. */
export const sunAt=(day:number,h:number):V3=>{const jd=jdOf(day,h),T=(jd-2451545)/36525,L=sunLon(T),e=23.43929-.0130042*T;return horizon(jd,Math.atan2(cos(e)*sin(L),cos(L))/D,Math.asin(sin(e)*sin(L))/D)};
/** Where the moon stands, and how much of its face is lit, 0 to 1. The largest terms of Meeus, chapter 47: good to about a third of a degree. */
export const moonAt=(day:number,h:number):{dir:V3;lit:number}=>{const jd=jdOf(day,h),T=(jd-2451545)/36525,e=23.43929-.0130042*T,d=297.8501921+445267.1114034*T,M=357.5291092+35999.0502909*T,m=134.9633964+477198.8675055*T,F=93.272095+483202.0175233*T;
  const l=218.3164477+481267.88123421*T+6.288774*sin(m)+1.274027*sin(2*d-m)+.658314*sin(2*d)+.213618*sin(2*m)-.185116*sin(M)-.114332*sin(2*F)+.058793*sin(2*d-2*m)+.057066*sin(2*d-M-m)+.053322*sin(2*d+m)+.045758*sin(2*d-M);
  const b=5.128122*sin(F)+.280602*sin(m+F)+.277693*sin(m-F)+.173237*sin(2*d-F)+.055413*sin(2*d-m+F)+.046271*sin(2*d-m-F);
  const x=cos(b)*cos(l),y=cos(e)*cos(b)*sin(l)-sin(e)*sin(b),z=sin(e)*cos(b)*sin(l)+cos(e)*sin(b),v=horizon(jd,Math.atan2(y,x)/D,Math.asin(z)/D);
  // Seen from the ground, not from the middle of the earth, the moon stands up to a degree lower.
  const c=Math.hypot(v[0],v[2]),el=Math.atan2(v[1],c)-.9507*D*c,k=Math.cos(el)/Math.max(c,1e-6);return{dir:[v[0]*k,Math.sin(el),v[2]*k],lit:(1-cos(b)*Math.cos((l-sunLon(T))*D))/2}};
/** The hour the sun is highest. */
export const noon=(day:number)=>{let a=12,b=14;for(let i=0;i<24;i++){const m=(a+b)/2;sunAt(day,m)[0]>0?a=m:b=m}return(a+b)/2};
const curve=(p:[number,number][])=>(h:number)=>{h=((h%24)+24)%24;let i=0;while(i<p.length-1&&p[i+1][0]<=h)i++;const a=p[i],b=p[i+1]??[p[0][0]+24,p[0][1]],u=(h-a[0])/(b[0]-a[0]);return a[1]+(b[1]-a[1])*u*u*(3-2*u)};
/* How much of each kind is awake, 0 to 1, through a weekday. First estimates: each line is to be replaced by what dated photos and counts show,
   with the source beside it. */
/** Flats with a light on. A flat with somebody home shows one main room and few others, so the windows lit are under half of this: see kit/night.ts.
    Counted off photos whose clocks agree with their skies. Lit / counted, then the value it gives:
      06:47 Fri 27 Mar 2015, HDB maisonettes (Commons, Evening Twilight Over Maisonette HDB flats): 7 / 33 flats, .21
      19:32 Mon 23 Nov 2026, The Sail (Commons, Singapore (2026) 251): about a quarter of the windows, .55
      19:44 Sat 1 Mar 2014, Pinnacle@Duxton (Commons, Blue Hour at Chinatown Singapore): about a third of the windows, .60
      21:02 Tue 24 Nov 2026, The Sail (Commons, Singapore (2026) 366): a little over a quarter of the windows, .59
      21:19 Thu 2 Jul 2026, Ang Mo Kio (Commons, Ang Mo Kio Central at night, July 2026): 24 / 42 flats, .57; far tower 22% of the windows
      22:40 Wed 24 Oct 2012, Clementi (Commons, 8122248114): about a third of the windows, .55. The camera says 02:55 the next day, but the same
        photographer's dusk picture twelve days before says 23:30, so his clock ran some 4 h 15 min fast.
    No photo with a sure clock was found for 23:30, 03:00 or 05:30: those points are estimates. */
export const homes=curve([[0,.30],[1,.16],[2,.08],[3,.05],[4.5,.05],[5.5,.13],[6.2,.26],[6.8,.21],[7.5,.13],[9,.05],[17,.06],[18.5,.26],[19.5,.55],[20.5,.60],[21.5,.58],[22.7,.54],[23.3,.42]]);
/** Office windows with a light behind them, on a weekday. Read off photos on Commons; "2026" is the numbered phone series Singapore (2026):
      06:33 Mon 23 Nov 2026, Marina Bay from above (100): about one in seven, .14
      about 19:20 Tue 23 Nov 2010, Raffles Place from the Esplanade (5380854597): two in three. The camera says 20:46, but the sky is at dusk.
      19:32 Mon 23 Nov and 19:41 Thu 26 Nov 2026, Marina Bay (251, 263 and 637): a third to a half, .42
      21:02 Tue 24 Nov 2026, Marina Bay from above (366): from a fifth to nearly all by tower, about a third over the lot, .32
      21:26 Mon 23 Nov 2026, Millenia and Suntec (321): 95 / 400 on one, about 15% on the other, .22
    No photo with a sure clock was found between 21:32 and 06:28. The points from 22:30 to 5:30 are estimates, kept low: a cleaner's floor here and
    there. The stairs and lobbies that stay lit all night are not counted here; they are in kit/night.ts and kit/buildings.ts. */
export const offices=curve([[0,.05],[2,.03],[3,.025],[5.5,.05],[6.5,.14],[7.2,.30],[8.5,.88],[18,.88],[18.8,.70],[19.5,.44],[20.3,.36],[21,.32],[21.5,.22],[22.5,.13],[23.3,.07]]);
/** Shops trading. */
export const shops=curve([[0,.04],[2,.03],[7,.05],[9,.30],[11,.96],[20.5,.96],[21.5,.72],[22.3,.30],[23,.10]]);
/** Places to eat and drink. */
export const food=curve([[0,.32],[1.5,.14],[3,.06],[5.5,.08],[7,.50],[11,.92],[21.5,.95],[22.7,.70],[23.5,.42]]);
/** Vehicles on the road, against the evening peak. */
export const traffic=curve([[0,.26],[1.5,.13],[3.5,.07],[5,.12],[6.3,.50],[8.2,1],[10,.78],[14,.74],[17,.88],[18.5,1],[20,.72],[22,.46],[23.2,.34]]);
