/** Abort the body as well as the initial request. Cached promises must settle
    so a lost connection cannot hold this and every subsequent visit open. */
export async function request<T>(url:string|URL,read:(response:Response)=>Promise<T>,
  ms:number,priority:RequestPriority='auto'):Promise<T>{
  const stop=new AbortController();
  const timer=setTimeout(()=>stop.abort(),ms);
  try{return await read(await fetch(url,{priority,signal:stop.signal}))}
  finally{clearTimeout(timer)}
}
