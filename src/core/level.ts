/* What this device may spend. A laptop gets everything. A phone gets the same world with less of it at a time: its browser closes a page that takes more than about a
   gigabyte, and nobody can see a kilometre of street furniture on a hand-sized screen. `?level=phone` and `?level=full` choose by hand, for checks. */
import {at} from './at';
const q=typeof location==='undefined'?null:new URLSearchParams(location.search),asked=q?.get('level')??null;
/** Set by the inline script of index.html before any module runs. Absent in workers and the lab. */
export const DEVICE:{phone:boolean;webview:boolean;safe:0|1|2}|undefined=(globalThis as any).__sgDevice;
export const PHONE=asked?asked==='phone':!!DEVICE?.phone||typeof matchMedia!=='undefined'&&matchMedia('(hover:none) and (pointer:coarse)').matches;
/** After a crash the next start asks for less. */
export const SAFE=PHONE?+(q?.get('safe')??DEVICE?.safe??0):0;
/** `?p_name=number`, phones only. */
const p=(k:string,d:number,s1=d,s2=s1)=>{const v=q?.get('p_'+k);return v!=null&&v!==''&&Number.isFinite(+v)?+v:SAFE>1?s2:SAFE?s1:d};
export interface Level{radius:number;dropKeep:number;rise:number;climb:number;near:number;nearKeep:number;sharp:number;quarter:number;keep:number;reach:number;leave:number;reach2:number;leave2:number;
  shadow:number;shadowEvery:number;depth16:boolean;hands:number;hot:number;spill:number;rest:number;stages:boolean;squeeze:number;small:boolean;far:number;
  dpr:number;samples:number;px:number;win:number;glow:number;lazyGlow:boolean;sky:number;leaf:number;surf:number;signPx:number;air:number;
  ao:boolean;rays:boolean;bloomMips:number;clarity:boolean;waterK:number;floraCap:number;plantCap:number;deferWorking:boolean}
export const LEVEL:Level=PHONE?{
  radius:p('radius',950,800,650),dropKeep:p('dropkeep',350,250),rise:p('rise',200,0),climb:p('climb',300,150),near:p('near',150,120,100),nearKeep:p('nearkeep',80,60),sharp:p('sharp',120,80),quarter:p('q',512),keep:p('keep',60),
  reach:p('reach',3000),leave:p('leave',3800),reach2:p('reach2',700,450),leave2:p('leave2',950,650),
  shadow:p('sh',1536,1536,1024),shadowEvery:p('shevery',2,3),depth16:!!p('d16',1),hands:p('hands',1),hot:p('hot',2),spill:p('spill',12e6),rest:p('rest',5),stages:!!p('stages',1),squeeze:p('sq',2),small:!!p('small',0),far:p('far',5500,4000),
  dpr:p('dpr',1.15,1,0.9),samples:p('samp',0),px:p('px',64,48),win:p('win',1024),glow:p('glow',1024),lazyGlow:!!p('lazy',1),sky:p('sky',2048),leaf:p('leaf',1024),surf:p('surf',256),signPx:p('signpx',1024),air:p('air',.5),
  ao:!!p('ao',0),rays:!!p('rays',0),bloomMips:p('bloom',4,3),clarity:!!p('clar',0),waterK:p('waterk',.35,.25),floraCap:p('floracap',600,400),plantCap:p('plantcap',1000,600),deferWorking:!!p('deferwork',1)
}:{radius:2600,dropKeep:600,rise:0,climb:900,near:420,nearKeep:260,sharp:230,quarter:1024,keep:190,reach:3000,leave:1/0,reach2:3000,leave2:1/0,
  shadow:3072,shadowEvery:1,depth16:false,hands:6,hot:10,spill:1/0,rest:0,stages:false,squeeze:0,small:true,far:1/0,
  dpr:1.5,samples:2,px:128,win:2048,glow:2048,lazyGlow:false,sky:0,leaf:2048,surf:1024,signPx:2048,air:1,
  ao:true,rays:true,bloomMips:6,clarity:true,waterK:.5,floraCap:1500,plantCap:2600,deferWorking:false};
/** The one place that decides it: Forge, Post and Water must agree or every shader is built twice. */
export const SAMPLES=q?.has('notaa')?4:LEVEL.samples;
/** The phone's own, smaller copy of a picture (scripts/assets/small.py). */
export const pic=(url:string)=>at(PHONE?url.replace(/([^/]+)$/,'s/$1'):url);
