import {fetchMap} from './opening';

// A change of network can interrupt both a map response and the module
// that builds the tiles. Let the new connection settle before retrying.
const waits=[200,800];
export class MapConnectionError extends Error{}

export async function readMap<T>(url:string,decode:(r:Response)=>Promise<T>):Promise<T>{
  for(let attempt=0;;attempt++){
    try{
      const r=await fetchMap(url);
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
  private closed=false;
  constructor(private receive:(message:MessageEvent)=>void,private stopped:()=>void){
    this.connect()
  }
  private connect(){
    if(this.closed)return;
    let w:Worker;
    try{
      w=this.worker=new Worker(new URL('./tile.worker.ts',import.meta.url),{type:'module'})
    }catch{
      this.disconnect();return
    }
    w.onmessage=e=>{
      if(w!==this.worker)return;
      // The worker acknowledges init synchronously, before it can process
      // a tile. Nothing has escaped yet if that first reply rejects setup.
      if(this.pending&&e.data?.ok===false&&this.attempts<waits.length){
        w.terminate();this.worker=undefined;this.disconnect();return
      }
      this.pending=undefined;
      this.receive(e)
    };
    const lost=(e:Event)=>{
      if(w!==this.worker)return;
      e.preventDefault();
      w.terminate();this.worker=undefined;
      this.disconnect()
    };
    w.onerror=lost;
    w.addEventListener('messageerror',lost);
    for(const m of this.pending!)if(w!==this.worker||!this.send(w,m))return
  }
  private send(w:Worker,m:unknown){
    try{
      w.postMessage(m);
      return true
    }catch{
      w.terminate();this.worker=undefined;
      this.disconnect(true);
      return false
    }
  }
  private disconnect(asyncStop=false){
    if(this.pending&&this.attempts<waits.length){
      this.retry=window.setTimeout(()=>this.connect(),waits[this.attempts++])
    }else{
      // A partial tile may already own transferred buffers. Reject the
      // interrupted job and let the island decide if it is still needed.
      this.pending=undefined;this.failed=true;
      if(asyncStop)queueMicrotask(()=>{if(!this.closed)this.stopped()});
      else this.stopped()
    }
  }
  postMessage(m:unknown){
    if(this.closed)return;
    if(this.failed){queueMicrotask(()=>{if(!this.closed)this.stopped()});return}
    this.pending?.push(m);
    if(this.worker)this.send(this.worker,m)
  }
  terminate(){
    this.closed=true;
    clearTimeout(this.retry);
    this.worker?.terminate();this.worker=undefined;
    this.pending=undefined
  }
}
