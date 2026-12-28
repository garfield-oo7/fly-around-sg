// A change of network can interrupt both a map response and the module
// that builds the tiles. Let the new connection settle before retrying.
const waits=[200,800];
export class MapConnectionError extends Error{}

export async function readMap<T>(url:string,decode:(r:Response)=>Promise<T>):Promise<T>{
  for(let attempt=0;;attempt++){
    try{
      const r=await fetch(url);
      if(r.status===408||r.status>=500)throw new MapConnectionError('Map temporarily unavailable: '+url);
      if(!r.ok)throw new Error(`${r.status} for ${url}`);
      return await decode(r)
    }catch(e){
      if(!(e instanceof TypeError||e instanceof MapConnectionError))throw e;
      if(attempt>=waits.length)throw new MapConnectionError('Map download interrupted: '+url);
      await new Promise(r=>setTimeout(r,waits[attempt]))
    }
  }
}

/** Replay only work queued before the first reply. After a reply there
    can be live textures and partial tiles, so never replay those jobs. */
export class TilePort{
  private worker?:Worker;
  private pending?:unknown[]=[];
  private retry?:number;
  private attempts=0;
  private failed=false;
  constructor(private receive:(message:MessageEvent)=>void,private stopped:()=>void){
    this.connect()
  }
  private connect(){
    const w=this.worker=new Worker(new URL('./tile.worker.ts',import.meta.url),{type:'module'});
    w.onmessage=e=>{
      this.pending=undefined;
      this.receive(e)
    };
    w.onerror=e=>{
      if(!this.pending){console.error('tile worker: '+e.message);return}
      e.preventDefault();
      w.terminate();this.worker=undefined;
      if(this.attempts<waits.length){
        this.retry=window.setTimeout(()=>this.connect(),waits[this.attempts++])
      }else{
        this.pending=undefined;this.failed=true;this.stopped()
      }
    };
    for(const m of this.pending!)w.postMessage(m)
  }
  postMessage(m:unknown){
    if(this.failed){queueMicrotask(this.stopped);return}
    this.pending?.push(m);
    this.worker?.postMessage(m)
  }
  terminate(){
    clearTimeout(this.retry);
    this.worker?.terminate();
    this.pending=undefined
  }
}
