import {chromium,webkit} from 'playwright';
import {chromiumOptions} from './browser.mjs';
export const URL_=process.env.SG_URL||'http://localhost:4180';
export async function open(engine='chromium',{path='/',w=1440,h=900,dsf=+(process.env.DSF||1),tz}={}){
  // The site follows Singapore's clock. Checks need the same light every time, so they get 2:24 pm unless they ask for an hour, or for LIVE=1.
  if(!/[?&]tod=/.test(path)&&!process.env.LIVE)path+=(path.includes('?')?'&':'?')+'tod='+(process.env.TOD||14.4);
  const b=engine==='webkit'?await webkit.launch():await chromium.launch({...chromiumOptions});
  const c=await b.newContext({viewport:{width:w,height:h},deviceScaleFactor:dsf,...(tz?{timezoneId:tz}:{})});const p=await c.newPage();const errors=[];
  p.on('console',m=>{if(m.type()==='error'||(m.type()==='warning'&&/THREE|WebGL|GL_/.test(m.text())))errors.push(m.type()+': '+m.text().slice(0,1500))});p.on('pageerror',e=>errors.push('pageerror: '+e.message));
  await p.goto(URL_+path);return{b,c,p,errors};}
export const ready=(p,ms=60000)=>p.waitForFunction(()=>window.__sg?.ready(),null,{timeout:ms,polling:200});
