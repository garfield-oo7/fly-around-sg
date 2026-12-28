/* On a first visit everything shares one line, and on a phone that line is thin. Whatever only makes the picture finer waits here until the ground and the houses
   round the first view have come down. */
let open_=()=>{};
/** Done once the first view has its ground and houses. */
export const calm=new Promise<void>(ok=>{open_=ok});
export const calmed=()=>open_();
