import * as T from 'three';
/* Shaders without the wait. The driver builds a shader in two steps. The first (linking) can run beside everything else. The second happens at the first draw, one
   shader at a time, and holds up every picture meanwhile: 0.07 s for a plain surface, over 1 s for the facades. Drawing a scene full of new shaders froze the page for
   ten seconds on a first visit. So nothing is shown before its shader is linked and has been drawn once, out of sight, and those first draws are spread out.
   While the driver is busy with one, any other word to it (even handing over the text of the next shader) stops the page until it is done. So everything waits for a
   fence behind the last first draw. */
/** 0 the houses and the ground, 1 what else the first step needs, 2 the rest. They are handed to the driver in this order, and
    drawn as they get ready: holding back a drawing until its turn left the card idle and cost a second. */type Rank=0|1|2;
interface Held{o:T.Object3D;mask:number;rank:Rank;ok?:()=>void}
interface Job{at?:number;rank:Rank;who:Held[];links:any[];key:string;/** Instead of one triangle of `who`. */run?:()=>void}
type Mat=T.Material&{isShaderMaterial?:boolean};
/** What else makes the driver build again: how the result is blended and written. */
const state=(m:T.Material)=>`${m.transparent?1:0}${m.blending}${m.alphaToCoverage?1:0}${m.colorWrite?1:0}${m.premultipliedAlpha?1:0}`;
/** What makes three write another shader for the same material. */
const shape=(o:any)=>`${o.isInstancedMesh?1:0}${o.instanceColor?1:0}${o.isBatchedMesh?1:0}${o.isPoints?1:0}${o.isSkinnedMesh?1:0}${o.geometry?.attributes?.color?.itemSize??0}`;
const NONE={traverse:()=>{},traverseVisible:()=>{}};
/** three asks the driver about a program once more after it was thrown away, gets no answer, and says "not ready" for good. So a program that is gone counts as finished. */
const gone=(p:any)=>!p.program,linked=(p:any)=>gone(p)||p.isReady();
const matsOf=(o:any):Mat[]=>o.material?[o.material].flat():[];
let guarded:Forge|undefined;
/** Canvas copies and readbacks can wait on the same driver as WebGL, even on other canvases. */
export function beforePixels(){
  return new Promise<void>(ok=>{if(!guarded?.deferBaseDraw(ok))ok()})
}
export class Forge{
  private deferred=new Set<()=>void>();
  private get drawingBase(){return this.fence&&this.base}
  /** Coalesce repeat requests, such as a resize. Later scenery must never delay the first step. */
  deferBaseDraw(work:()=>void){
    if(this.drawingBase)this.deferred.add(work);
    return this.deferred.has(work)
  }
  private stage=new T.Scene();private cam=new T.PerspectiveCamera();private rt:T.WebGLRenderTarget;
  /** Built, by shader and way of blending; and the same by material and shape, which is quicker to ask. */ private done=new WeakMap<object,Set<string>>();private known=new WeakMap<T.Material,Set<string>>();
  private fresh:T.Object3D[]=[];private held:Held[]=[];private tasks:[T.Material[],()=>void,()=>void][]=[];private jobs:Job[]=[];private fence:WebGLSync|null=null;
  /** First draws so far. */ made=0;
  constructor(private r:T.WebGLRenderer,private scene:T.Scene,private lights:T.Object3D[],samples:number){this.stage.matrixWorldAutoUpdate=false;this.cam.matrixWorldAutoUpdate=false;
    // The same kind of target as the picture and the mirror. Another number of samples or another depth format would build every shader twice.
    this.rt=new T.WebGLRenderTarget(4,4,{type:T.HalfFloatType,samples,depthTexture:new T.DepthTexture(4,4,r.capabilities.reversedDepthBuffer?T.FloatType:T.UnsignedIntType)})}
  /** From now on, whatever joins the scene, from anywhere, goes through here first. Called once, for the game's own forge. */
  guard(){
    guarded=this;
    this.r.domElement.addEventListener('webglcontextlost',()=>{
      this.fence=null;
      const pending=[...this.deferred];this.deferred.clear();
      for(const work of pending)work()
    });
    const me=this,add=T.Object3D.prototype.add;T.Object3D.prototype.add=function(this:T.Object3D,...o:T.Object3D[]){add.apply(this,o);me.fresh.push(...o);return this} as any}
  private inScene(o:T.Object3D){let q:T.Object3D|null=o;while(q.parent)q=q.parent;return q===this.scene}
  /** Before each picture: hides what joined since the last one, unless the card has drawn its like. */
  sift(){if(!this.fresh.length)return;const l=this.fresh;this.fresh=[];const seen=new Set(l);for(const o of l){if(!this.inScene(o))continue;let q=o.parent,under=false;while(q&&!under){under=seen.has(q);q=q.parent}/* Its parent brings it. */if(!under)this.hold(o)}}
  /** `base`: the stand-ins, that is the ground, the houses and the shadows, are all built. */
  has(_what:'base'){return!this.drawingBase&&!this.deferred.size&&!this.shade&&!this.tasks.length&&!this.jobs.some(j=>j.rank<2)&&!this.held.some(e=>e.rank<2)}
  private hold(root:T.Object3D,rank?:Rank){const l:Held[]=[];root.traverse(o=>{const m=matsOf(o);if(!m.length||!o.layers.mask)return;const k=shape(o);if(m.every(q=>this.known.get(q)?.has(k+state(q))))return;l.push({o,mask:o.layers.mask,rank:rank??(o.name==='water'?1:2)});o.layers.mask=0});this.held.push(...l);return l}
  /** The same for something not in the scene yet. Resolves when all of it can be drawn at once. */
  admit(root:T.Object3D,rank?:Rank):Promise<void>{return new Promise(ok=>this.enter(root,ok,rank))}
  /** Calls `ok` in the same breath as all of it is let in: at once if nothing is held, else from `pump`, before the picture. A promise would answer one picture late. */
  enter(root:T.Object3D,ok:()=>void,rank?:Rank){const l=this.hold(root,rank);let n=l.length;if(!n)return ok();for(const e of l)e.ok=()=>{if(!--n)ok()}}
  /** Builds the shaders of surfaces that are still on their way, by stand-ins, in this order. `inst` for things drawn many at a time. */
  early(list:[T.Material,{inst?:boolean;plain?:boolean;later?:boolean}?][]){for(const[m,q]of list){const g=new T.BufferGeometry(),n=q?.plain?0:4;g.setAttribute('position',new T.BufferAttribute(new Float32Array(9),3));g.setAttribute('normal',new T.BufferAttribute(new Float32Array(9),3));g.setAttribute('uv',new T.BufferAttribute(new Float32Array(6),2));if(n)g.setAttribute('color',new T.BufferAttribute(new Uint16Array(12),4,true));
    const o=q?.inst?new T.InstancedMesh(g,m,1):new T.Mesh(g,m);this.hold(o,q?.later?2:0)}}
  /** Anything else whose first time is slow: `run` once these materials are linked. `link` hands them over. */
  task(materials:T.Material[],run:()=>void,link:()=>void){this.tasks.push([materials,run,link])}
  /** Shadows have shaders of their own, inside three. Same materials, same shaders, so these stand-ins build them. */
  shadows(){/* Until the scene's lights are counted once, three would build them for a scene without any, and again for the next picture. */this.r.compile(NONE as any,this.cam,this.scene);
    const g=new T.BufferGeometry();g.setAttribute('position',new T.BufferAttribute(new Float32Array(9),3));g.setAttribute('normal',new T.BufferAttribute(new Float32Array(9),3));g.setIndex([0,1,2]);const l:T.Mesh[]=[],mk=(side:T.Side,kind:0|1|2)=>{const as=(m:T.Material)=>{if(kind<2)return kind?new T.InstancedMesh(g,m,1):new T.Mesh(g,m);const b=new T.BatchedMesh(1,3,3,m);b.setColorAt(b.addInstance(b.addGeometry(g)),new T.Color());return b},m=new T.MeshBasicMaterial({side,fog:false}),o=as(m);o.castShadow=true;o.frustumCulled=false;l.push(o);const d=new T.MeshDepthMaterial({side:side===T.DoubleSide?side:T.BackSide}),q=as(d);return[d,q] as const};
    const P=[mk(T.FrontSide,0),mk(T.DoubleSide,0),mk(T.FrontSide,1),mk(T.FrontSide,2)],lk=()=>this.compile(P.map(p=>p[1]),true);
    this.shade={lk,ms:P.map(p=>p[0]),run:()=>{const r=this.r,s=this.dress(),was=r.getRenderTarget();s.children=[...this.lights,...l];for(const o of l)o.material=new T.MeshBasicMaterial({side:(o.material as T.Material).side,fog:false});try{r.setRenderTarget(this.rt);r.shadowMap.needsUpdate=true;r.render(s,this.cam)}finally{s.children=[];r.setRenderTarget(was)}}}}
  private shade:{lk:()=>void;ms:T.Material[];run:()=>void}|null=null;
  /** Nothing waiting. */ get idle(){return!this.fence&&!this.deferred.size&&!this.jobs.length&&!this.held.length&&!this.fresh.length&&!this.tasks.length&&!this.shade}
  private links(m:T.Material):any[]{const p=(this.r.properties as any).get(m).programs as Map<string,any>|undefined;return p?[...p.values()]:[]}
  private dress(){const s=this.stage;s.fog=this.scene.fog;s.environment=this.scene.environment;s.environmentIntensity=this.scene.environmentIntensity;return s}
  private compile(l:T.Object3D[],shadow=false){const r=this.r,was=r.getRenderTarget(),s=this.dress();if(shadow)s.fog=null;s.children=this.lights.slice();r.setRenderTarget(this.rt);try{r.compile({traverse:(f:(o:T.Object3D)=>void)=>l.forEach(f),traverseVisible:()=>{}} as any,this.cam,s)}finally{r.setRenderTarget(was);s.children=[]}}
  /** Hands the shaders of everything held to the driver. */
  private link(){const r:Rank=this.unlinked(1)?1:2,l=this.held.filter(e=>e.rank<=r).sort((a,b)=>a.rank-b.rank);if(!l.length)return;this.held=this.held.filter(e=>e.rank>r);this.compile(l.map(e=>e.o));
    // Things with a shadow material of their own bring that one too.
    const own=l.filter(e=>e.o.castShadow&&(e.o as any).customDepthMaterial).map(e=>{const o=e.o as any,m=o.material,d=o.customDepthMaterial;/* As three's WebGLShadowMap does it. */d.side=m.shadowSide??[T.BackSide,T.FrontSide,T.DoubleSide][m.side as number];d.alphaMap=m.alphaMap;d.alphaTest=m.alphaToCoverage?.5:m.alphaTest;d.map=m.map;o.material=d;return()=>{o.material=m}});if(own.length){this.compile(l.filter(e=>e.o.castShadow&&(e.o as any).customDepthMaterial).map(e=>e.o),true);own.forEach(f=>f())}
    const by=new Map<string,Job>();for(const e of l){const m=matsOf(e.o),links=[...new Set(m.flatMap(q=>this.links(q)))],key=state(m[0]),id=links.map(p=>p.id).join()+key,have=by.get(id);if(have)have.who.push(e);else by.set(id,{rank:e.rank,who:[e],links,key})}this.jobs.push(...by.values());this.jobs.sort((a,b)=>a.rank-b.rank)}
  private linkTasks(){const t=this.tasks;this.tasks=[];for(const[m,run,lk]of t){lk();this.jobs.push({rank:1,who:[],links:[...new Set(m.flatMap(q=>this.links(q)))],key:'run',run})}const d=this.shade;if(d){this.shade=null;d.lk();this.jobs.push({rank:1,who:[],links:d.ms.flatMap(q=>this.links(q)),key:'run',run:d.run})}}
  /** Is the driver still at the last one? */
  busy(){if(!this.fence)return false;const g=this.r.getContext() as WebGL2RenderingContext;if(g.getSyncParameter(this.fence,g.SYNC_STATUS)!==g.SIGNALED)return true;g.deleteSync(this.fence);this.fence=null;const d=performance.now()-this.at;/* What the driver knows from an earlier visit goes quickly: then take more at a time. */this.many=d<14?Math.min(12,this.many*2):d<30?this.many:1;performance.measure('first draw '+this.what,{start:this.at});return false}
  private many=1;private base=false;
  /** Is anything below this rank still being linked, or not handed over yet? */
  private unlinked(r:Rank){return this.held.some(e=>e.rank<r)||this.jobs.some(j=>j.rank<r&&!j.links.every(linked))}
  /** Lets in what is ready. */
  pump(limit=Infinity,yieldAfterLink=false){
    if(this.idle||this.busy())return;
    // A resumed image loader copies pixels in a microtask. Leave it a turn before submitting another draw.
    for(const work of this.deferred){this.deferred.delete(work);work();return}
    const linking=this.held.length||this.tasks.length||this.shade;
    if(this.held.length)this.link();if(this.tasks.length||this.shade){this.linkTasks();this.jobs.sort((a,b)=>a.rank-b.rank)}
    if(yieldAfterLink&&linking)return;
    let n=Math.min(limit,this.many);for(let i=0;i<this.jobs.length;i++){const j=this.jobs[i];if(!j.links.every(linked)){j.at??=performance.now();continue}if(j.at)performance.measure('link '+(j.run?'pass':matsOf(j.who[0].o)[0].name||matsOf(j.who[0].o)[0].type),{start:j.at});this.jobs.splice(i--,1);/* Its street went while it waited: nothing to draw. */if(!j.run&&j.links.length&&j.links.every(gone)){for(const{o,mask,ok}of j.who){o.layers.mask=mask;ok?.()}continue}const isNew=!!j.run||j.links.some(p=>!this.done.get(p)?.has(j.key));if(j.run){j.run();this.mark('pass')}else if(isNew)this.draw(j.who[0]);
      for(const p of j.links){let s=this.done.get(p);if(!s)this.done.set(p,s=new Set());s.add(j.key)}
      for(const{o,mask,ok}of j.who){o.layers.mask=mask;ok?.();for(const m of matsOf(o)){let s=this.known.get(m);if(!s)this.known.set(m,s=new Set());s.add(shape(o)+state(m))}}
      if(isNew){
        this.base=j.rank===0;
        if(this.base||!--n)return
      }
    }
  }
  private at=0;private what='';
  private mark(what:string){this.made++;const q=this.r.getContext() as WebGL2RenderingContext;if(this.fence){q.deleteSync(this.fence);this.what+=', '+what}else{this.at=performance.now();this.what=what}this.fence=q.fenceSync(q.SYNC_GPU_COMMANDS_COMPLETE,0);q.flush()}
  /** One triangle of it, where nobody looks. */
  private draw({o,mask}:Held){const r=this.r,s=this.dress(),was=r.getRenderTarget(),au=r.shadowMap.autoUpdate,g=(o as T.Mesh).geometry,R={...g.drawRange},c=o.frustumCulled,v=o.visible,kids=o.children,n=(o as any).isInstancedMesh?(o as any).count:0;
    r.shadowMap.autoUpdate=false;s.children=[...this.lights,o];o.children=[];o.layers.mask=mask|1;o.visible=true;o.frustumCulled=false;if(!(o as any).isBatchedMesh)g.setDrawRange(0,3);if((o as any).isInstancedMesh)(o as any).count=1;
    const had=matsOf(o).reduce((a,q)=>a+this.links(q).length,0);try{r.setRenderTarget(this.rt);r.render(s,this.cam);if(matsOf(o).reduce((a,q)=>a+this.links(q).length,0)>had)console.debug('forge: '+(matsOf(o)[0].name||o.name||matsOf(o)[0].type+' of '+(o.parent?.name||o.type))+' was built twice, so something in the scene changed since it was linked');this.mark(matsOf(o)[0].name||o.name||matsOf(o)[0].customProgramCacheKey().slice(0,40)||matsOf(o)[0].type)}finally{o.children=kids;o.layers.mask=0;o.visible=v;o.frustumCulled=c;g.setDrawRange(R.start,R.count);if((o as any).isInstancedMesh)(o as any).count=n;r.shadowMap.autoUpdate=au;s.children=[];r.setRenderTarget(was)}}
  /** Lets everything in, as fast as it gets ready, for as long as a loading screen covers the picture. */
  async all(ms=20000){const t0=performance.now();while(!this.idle&&!(this.fresh.length&&!this.jobs.length&&!this.held.length)&&performance.now()-t0<ms){this.pump();await new Promise(r=>setTimeout(r,3))}}
}
