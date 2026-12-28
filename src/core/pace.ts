/* Building a hand-made place takes the page up to two seconds of work. Done in one go, the picture stands still for as long. */
// Yield between expensive parts without paying the nested timer delay.
const turns=typeof Window!=='undefined'&&typeof MessageChannel!=='undefined'?new MessageChannel():null;
const waiting:(()=>void)[]=[];
if(turns)turns.port1.onmessage=()=>waiting.shift()?.();
export const breath=()=>new Promise<void>(resume=>{
  if(!turns){setTimeout(resume,0);return}
  waiting.push(resume);
  turns.port2.postMessage(0)
});
/** Runs the parts one after another, and lets a picture through whenever they have taken more than a few milliseconds. */
export async function paced(name:string,parts:(()=>unknown)[],ms=10){let from=performance.now();for(let i=0;i<parts.length;i++){const t=performance.now(),w=parts[i]();if(w instanceof Promise)await w;const e=performance.now();if(e-t>40)performance.measure(`part ${name} ${i}`,{start:t,end:e});if(e-from>ms){await breath();from=performance.now()}}}
let last=0;
/** For inside one long part: goes on at once, unless the last pause was more than a few milliseconds ago. */
export async function breathe(ms=10){const t=performance.now();if(t-last<ms)return;if(t-last<400)await breath();last=performance.now()}
