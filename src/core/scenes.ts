/** Famous places and hours, for the keys, the menu and links such as /?place=chinatown&time=night. */
export const MERLION_PARK:[number,number]=[-241.5,88];
export interface Place{id:string;name:string;lat:number;lon:number;/** Degrees, 0 = north. */heading:number;/** Metres above the ground, 0 = on foot. */up:number}
const place=(id:string,name:string,lat:number,lon:number,heading:number,up:number):Place=>({id,name,lat,lon,heading,up});
/** Keys 1 to 9, in this order. */
export const PLACES=[place('marina-bay','Marina Bay',1.28410,103.85830,295,0),place('raffles-place','Raffles Place',1.28405,103.85135,25,0),place('orchard-road','Orchard Road',1.30348,103.83487,118,0),place('chinatown','Chinatown',1.28345,103.84420,330,0),place('sentosa','VivoCity and Sentosa',1.26650,103.82050,200,140),
  place('east-coast','East Coast Park',1.30750,103.93983,245,0),place('toa-payoh','Toa Payoh',1.33330,103.84950,320,60),place('changi','Changi Airport',1.34900,103.98300,30,220),place('macritchie','MacRitchie Reservoir',1.34200,103.83400,0,40)];
/** Shift with 1 to 8, in this order. */
export const TIMES=[{id:'dawn',name:'Dawn',hour:7},{id:'morning',name:'Morning',hour:9},{id:'midday',name:'Midday',hour:12.5},{id:'afternoon',name:'Afternoon',hour:17},{id:'sunset',name:'Sunset',hour:18.8},{id:'dusk',name:'Dusk',hour:19.3},{id:'night',name:'Night',hour:21},{id:'late',name:'Deep night',hour:3}];
/** Where and when a link asks to start. A name nobody knows is ignored, and so is an hour that is not one. */
export function asked(q:URLSearchParams){const p=PLACES.find(p=>p.id===q.get('place')?.toLowerCase()),t=q.get('time')?.toLowerCase(),n=TIMES.find(x=>x.id===t)?.hour??(t?.trim()?+t:NaN),fly=q.get('fly'),up=fly===null?undefined:Math.min(9000,Math.max(5,+fly||150));return{place:p,hour:n>=0&&n<=24?n:undefined,up}}
