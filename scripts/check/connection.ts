// npx rolldown scripts/check/connection.ts --platform node --file tmp/connection.mjs && node tmp/connection.mjs
import assert from 'node:assert/strict';
import {TilePort} from '../../src/island/connection';

const workers:PortWorker[]=[];
class PortWorker{
  sent:unknown[]=[];
  terminated=false;
  onmessage?:(msg:{data:unknown})=>void;
  onerror?:(e:unknown)=>void;
  static blocked=false;
  static throwPost=false;
  onmessageerror?:(e:unknown)=>void;
  addEventListener(event:string,receive:(e:unknown)=>void){
    assert.equal(event,'messageerror');this.onmessageerror=receive
  }
  constructor(){if(PortWorker.blocked)throw Error('module unavailable');workers.push(this)}
  postMessage(m:unknown){assert(!this.terminated);if(PortWorker.throwPost)throw Error('post failed');this.sent.push(m)}
  terminate(){this.terminated=true}
  fail(){
    let caught=false;
    this.onerror?.({message:'test',preventDefault:()=>{caught=true}});
    assert(caught);assert(this.terminated)
  }
}
const timers=new Set<()=>void>();
Object.assign(globalThis,{Worker:PortWorker,window:{setTimeout(fn:()=>void){timers.add(fn);return fn}},clearTimeout:(fn:()=>void)=>timers.delete(fn)});
const tick=()=>{for(const fn of [...timers]){timers.delete(fn);fn()}};
const init={id:1,what:'init'},base={id:2,what:'base'};
const replies:unknown[]=[];
let losses=0;
const port=()=>new TilePort(e=>replies.push(e.data),()=>losses++);
const current=()=>workers.at(-1)!;

// No worker reply yet. A replacement can still take the queued messages.
const a=port();
a.postMessage(init);
current().fail();
a.postMessage(base);
tick();
assert.equal(workers.length,2);
assert.deepEqual(current().sent,[init,base]);
assert.equal(losses,0);

// A partial reply may have already transferred buffers. Release the job
// to the island's retry queue. Never replay it on a second worker.
current().onmessage!({data:'part'});
const failed=current();
failed.fail();
failed.onmessage!({data:'late'});
failed.onmessageerror!({preventDefault(){}});
tick();
assert.equal(losses,1);
assert.equal(workers.length,2);
assert.deepEqual(replies,['part']);

// Two retries on startup, then exactly one terminal failure.
const b=port();
b.postMessage(init);
for(let i=0;i<3;i++){current().fail();tick()}
assert.equal(workers.length,5);
assert.equal(losses,2);

// A cancelled session must not come back after a network retry.
const c=port();
current().fail();c.terminate();tick();
assert.equal(workers.length,6);
assert.equal(losses,2);
const d=port();
d.postMessage(init);
current().onmessage!({data:'init'});
current().onmessageerror!({preventDefault(){}});
tick();
assert.equal(workers.length,7);
assert.equal(losses,3);
assert(current().terminated);

PortWorker.blocked=true;
port().postMessage(init);
tick();tick();tick();
assert.equal(timers.size,0);
assert.equal(losses,4);

// A synchronous postMessage failure terminates and reports asynchronously.
PortWorker.blocked=false;
const e=port();
e.postMessage(init);
current().onmessage!({data:'init'});
PortWorker.throwPost=true;
e.postMessage(base);
assert(current().terminated);
assert.equal(losses,4);
await Promise.resolve();
assert.equal(losses,5);
PortWorker.throwPost=false;
// The first reply can reject setup even though the script downloaded.
// Only the setup exchange is replayable. A later error belongs to its job.
const f=port();
f.postMessage(init);f.postMessage(base);
const first=current();
first.onmessage!({data:{ok:false}});
assert(first.terminated);
tick();
assert.notEqual(current(),first);
assert.deepEqual(current().sent,[init,base]);
current().onmessage!({data:{ok:true}});
current().onmessage!({data:{ok:false}});
assert.deepEqual(replies.slice(-2),[{ok:true},{ok:false}]);
assert(!current().terminated);
assert.equal(timers.size,0);
f.terminate();
console.log('Worker loss, stale messages, cancellation, failed creation and retry limits passed.');
