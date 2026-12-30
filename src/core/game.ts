import {figure as merlion} from '../areas/marinabay/west/merlion';
import {loadSurfaces,warmSurfaces} from './surf';import {asked,MERLION_PARK} from './scenes';import {loadLeaves,warmLeaves} from '../kit/leaves';import {loadWindows} from '../kit/buildings';import {loadShopWindows} from '../kit/shopwindow';
import * as T from 'three';import {LEVEL,PHONE,SAFE} from './level';import {mark} from './boot';import {calm} from './calm';
import {Env,loadClouds,TOD,uniforms,type TodName} from './env';import {Post} from './post';import {Air} from './air';import {Island,rest} from '../island/island';import {Fly} from './fly';import {Input} from './input';import {Player} from './player';import {AREAS} from '../areas';import {LANDMARKS} from '../landmarks';import {townS} from '../areas/town';import {southS} from '../areas/south';import type {AreaId,AreaModule,Pt,Shot} from './types';import {MARGIN,patience,seek} from './arrival';import type {Destination} from './destinations';import {Signs} from '../kit/signs';
/** Owns the frame loop and joins the parts together. */
export class Game{
  r:T.WebGLRenderer;scene=new T.Scene();private air=new Air();cam=new T.PerspectiveCamera(58,1,.2,60000);env:Env;post:Post;input:Input;player!:Player;region?:Island;fly!:Fly;
  private last=0;private looked=0;private shot:Shot|null=null;private frames:number[]=[];private cpu:number[]=[];private info={calls:0,tris:0};private dpr=1.5;ready=false;private body:T.Mesh;private v=new T.Vector3();loadMs=0;onStep=(f:number,w:string)=>{};
  constructor(public canvas:HTMLCanvasElement){
    this.r=new T.WebGLRenderer({canvas,antialias:false,powerPreference:'high-performance',stencil:false,depth:false,reversedDepthBuffer:!new URLSearchParams(location.search).has('nordb')});this.r.shadowMap.enabled=true;this.r.shadowMap.type=T.PCFShadowMap;this.r.toneMapping=T.NoToneMapping;this.r.info.autoReset=false;
    const q=new URLSearchParams(location.search);this.fixed=q.has('dpr');/* A phone has no choice: `cinematic` would ask for shadows of 4096. */if(!PHONE)try{this.quality=(q.get('quality')??localStorage.getItem('sg-quality'))==='cinematic'?'cinematic':'smooth'}catch{}this.dpr=this.fixed?+q.get('dpr')!:this.topDpr();
    const tod=q.get('tod'),date=q.get('date');
    const hour=asked(q).hour??(tod?TOD[tod as TodName]??Number(tod):undefined);
    const day=date?Math.floor(Date.parse(date+'T00:00:00Z')/864e5):undefined;
    this.env=new Env(this.r,this.scene,{hour,day});this.post=new Post(this.r);this.input=new Input(canvas);
    this.body=new T.Mesh(new T.CapsuleGeometry(.24,1.15,6,12).translate(0,.82,0),new T.MeshStandardMaterial({color:0xd8433b}));this.body.castShadow=true;this.scene.add(this.body);
    this.env.shadows(this.shadowSize());
    let late=0;
    addEventListener('resize',PHONE?()=>{
      if(this.lost||!innerWidth||!innerHeight)return;
      this.lens(innerWidth,innerHeight);
      clearTimeout(late);
      late=window.setTimeout(()=>this.resizeTargets(),250)
    }:()=>this.size());
    /* A phone may take the graphics card away while the page is out of sight. Shapes are only kept there (card.ts), so start again on the same spot. */if(PHONE)canvas.addEventListener('webglcontextlost',e=>{e.preventDefault();this.lose()});else canvas.addEventListener('webglcontextrestored',()=>{if(this.region&&this.going)location.replace(this.link());else location.reload()});this.size();this.env.forge.guard();this.post.passes(this.env.forge)}
  /** What the picture's targets were last made for. */ private built={w:0,h:0,dpr:0};
  private lens(w:number,h:number){this.cam.aspect=w/h;this.cam.fov=w<h?72:58;this.cam.updateProjectionMatrix()}
  /** Keep the projection current while rotating. Reallocate targets once the viewport settles, skipping small address bar changes. */
  private resizeTargets(){
    const w=innerWidth,h=innerHeight,b=this.built;
    if(w&&h&&(w!==b.w||Math.abs(h-b.h)>=.12*Math.max(1,b.h)))this.size()
  }
  private resizeView=()=>this.size();
  size(){if(this.lost||this.env.forge.deferBaseDraw(this.resizeView))return;const w=innerWidth,h=innerHeight,b=this.built,same=PHONE&&w===b.w&&h===b.h&&this.dpr===b.dpr;if(!same){this.r.setPixelRatio(this.dpr);this.r.setSize(w,h,false)}this.lens(w,h);if(!same)this.post.resize();this.built={w,h,dpr:this.dpr};/* The water comes later than the first size. */const s=this.r.getDrawingBufferSize(new T.Vector2());this.region?.water?.resize(s.x,s.y)}
  /** `smooth` aims at 60 frames a second and lowers the resolution if the machine can't hold it. `cinematic` keeps every pixel and may run at 30. */
  quality:'smooth'|'cinematic'='smooth';private fixed=false;private slow=0;
  private shadowSize(){return this.quality==='cinematic'?LEVEL.shadow*4/3:LEVEL.shadow}
  private topDpr(){return PHONE?Math.min(devicePixelRatio||1,LEVEL.dpr):this.quality==='cinematic'?2:Math.min(devicePixelRatio||1,1.5)}
  setQuality(q:'smooth'|'cinematic'){if(PHONE)return;this.quality=q;try{localStorage.setItem('sg-quality',q)}catch{}this.dpr=this.topDpr();this.env.shadows(this.shadowSize());this.undo=null;this.env.every=LEVEL.shadowEvery;if(this.region)this.plan();this.frames=[];this.size()}
  /** What to give up when the picture stutters, least missed first. The laptop only ever gives up pixels. */
  private steps:{px?:number;run?:()=>void}[]=[];/** Their number before anything was given up. */ private fullSteps=0;private again=0;private undo:(()=>void)|null=null;private was=0;
  private plan(){const R=this.region!,E=this.env;/* Only ever less than LEVEL asks for, and no step that would change nothing: the first one is the only try at 60 a second. */const less=(every:number,near=1/0,sharp=1/0,radius=1/0)=>every>E.every||near<R.nearR||sharp<R.sharpR||radius<R.radius?[{run:()=>{E.every=Math.max(E.every,every);R.nearR=Math.min(R.nearR,near);R.sharpR=Math.min(R.sharpR,sharp);R.radius=Math.min(R.radius,radius)}}]:[];
    this.steps=PHONE?([{px:1.25},...less(2),{px:1},...less(0,200,90),...less(3,1/0,1/0,1000),{px:.8}] as typeof this.steps).filter(q=>!(q.px!>=this.topDpr()-.01)):[{px:1.3},{px:1.1},{px:.9},{px:.8}];this.fullSteps=this.steps.length}
  private adapt(){if(this.fixed||this.shot||this.quality!=='smooth'||this.frames.length<30||document.hidden)return;if(!this.region!.idle){/* It is still building, which says nothing about the device. */this.frames=[];return}const l=this.frames.slice(-120).sort((a,b)=>a-b),f=l[l.length*.6|0];
    // Fewer pixels, and no quicker? Then pixels are not what holds it back, or the phone saves its battery by showing 30 pictures a second. Take them back.
    if(this.undo){if(f>this.was*.94){this.undo();this.steps=this.steps.filter(q=>!q.px);this.again=performance.now()+6e4}this.undo=null;this.frames=[];return}
    /* A steady 30 a second is fine on a phone, and once it is reached nothing more goes. */if(f<=(PHONE?34.5:18.8)&&!(PHONE&&this.steps.length===this.fullSteps&&f>19)){this.slow=0;return}if(++this.slow<2)return;this.slow=0;if(!this.steps.length&&this.again&&performance.now()>this.again){this.again=0;this.plan()}
    const q=this.steps.shift();if(!q)return;this.was=f;if(q.run)q.run();else if(q.px!<this.dpr-.01){const w=this.dpr;this.undo=()=>{this.dpr=w;this.size()};this.dpr=q.px!;this.size()}this.frames=[]}
  private async prepareSurroundings(region:Island,until:number){
    const camera=this.cam.position;
    while(!this.lost&&performance.now()<until&&region.buildingAround(camera.x,camera.z)){
      region.update(.05,camera,camera);await rest(8)
    }
  }
  async start(){const t0=performance.now(),q=new URLSearchParams(location.search);const link=asked(q);
    const mods=q.has('noareas')?[]:[...AREAS.filter(a=>a.region==='downtown'),...LANDMARKS,...townS,...southS];const R=this.region=new Island(mods,this.env,this.r,{deep:0x182624,shallow:0x36524a,chop:.8,murk:.5}),F=this.env.forge;this.scene.add(R.root,this.air.group);/* What was there before the forge: sky, stars, your own body. */void F.admit(R.root,2);void F.admit(this.air.group,2);void F.admit(this.scene,1);
    // When input arrives, hand over between first draws. A new draw could otherwise block the first playable frame.
    const soft=q.get('open')==='soft',wantsView=()=>this.able&&(soft||this.input.used);
    const home=!q.has('at')&&!link.place&&!link.up&&!q.has('area')&&!q.has('noareas');
    const phoneBayOpening=PHONE&&SAFE===0&&LEVEL.stages&&LEVEL.hands===1&&home;
    R.panorama=!PHONE&&home;
    let stopped=false;
    const warmShaders=async()=>{
      if(phoneBayOpening)await rest(4);
      while(!stopped&&!this.going&&!this.lost){
        F.sift();if(!wantsView())F.pump(1,phoneBayOpening&&!F.has('base'));await rest(4)
      }
    };
    const at=q.get('at')?.split(',').map(Number),a=AREAS.find(x=>x.id===q.get('area')&&x.region==='downtown')??AREAS[0],spot:Pt=at&&at.length>1&&at.every(Number.isFinite)?R.fromLatLon(at[0],at[1]):link.place?R.fromLatLon(link.place.lat,link.place.lon):q.has('area')?[a.spawn.x,a.spawn.z]:MERLION_PARK,/* Which way the first view looks says which tiles it needs, so it has to be known before the map loads. */face=R.facing=at&&at.length>1&&at.every(Number.isFinite)?(at[3]??0)*Math.PI/180:link.place?link.place.heading*Math.PI/180:q.has('area')?a.spawn.heading:92*Math.PI/180,map=R.load(this.onStep,spot,loadLeaves,phoneBayOpening||R.panorama?'marinabay':undefined);
    R.onUnavailable=()=>this.lose(true);
    void warmShaders();
    // Both copies are independent of the terrain. Prepare the statue and
    // its shadow while the first map files are in flight.
    const statue=phoneBayOpening?rest().then(()=>{merlion();return rest()}).then(()=>merlion(.13)):null;
    // Let streets and workers use the phone connection first. Prepare the
    // same full-resolution textures before the opening view is revealed.
    const facades=()=>Promise.all([loadWindows(),loadShopWindows()]);
    if(PHONE&&(!phoneBayOpening||soft))void facades();
    let reading=false;
    const surf=PHONE?R.after('landmark').then(()=>{
      reading=true;
      return Promise.all([loadLeaves(),loadSurfaces(8),facades()])
    }):calm.then(()=>loadLeaves()).then(()=>loadSurfaces(8));
    if(PHONE)void R.after('ground').then(async()=>{
      if(this.lost)return;
      await rest(350);
      if(this.lost||reading)return;
      await Promise.allSettled([warmLeaves(),warmSurfaces()]);
      if(!this.lost&&!reading)void facades()
    });
    await Promise.all([loadClouds(this.env.skyHour()).catch(e=>console.warn('clouds: '+e.message)),map,statue]).catch(e=>{
      stopped=true;R.stopLoading();throw e
    });const t=R.terrain;
    this.player=new Player(R.world,this.cam,this.input);this.fly=new Fly(this.cam,this.input,(x,z)=>R.height(x,z),{x0:t.x0,z0:t.z0,x1:t.x0+t.nx*t.cell,z1:t.z0+t.nz*t.cell});this.size();
    if(at&&at.length>1&&at.every(Number.isFinite)){const p=R.fromLatLon(at[0],at[1]);await this.go(p[0],p[1],face,at[2]||0,at[4]===undefined||!Number.isFinite(at[4])?undefined:at[4]*Math.PI/180,q.has('deck')?'deck':undefined)}else if(link.place){const p=link.place,[x,z]=R.fromLatLon(p.lat,p.lon);await this.go(x,z,face,link.up??p.up)}else if(q.has('area'))await this.go(a.spawn.x,a.spawn.z,face,0,a.spawn.pitch);
    // The picture everyone knows: Merlion Park, looking over the bay to Marina Bay Sands with the sun behind you.
    else await this.go(...MERLION_PARK,face,link.up??0,link.up?undefined:.02);
    if(this.lost)return;
    const openingDeadline=performance.now()+25000;
    if(phoneBayOpening&&R.has(...MERLION_PARK))await this.prepareSurroundings(R,openingDeadline);
    if(this.lost)return;
    // Open on the finished view, not on a skyline with holes where the famous buildings go. A still picture stands in for it (index.html). Whoever wants to move earlier can, once there is ground and there are houses round them.
    {R.opening=true;
      // A laptop can build the surrounding districts while the screen is
      // covered. Count their outstanding work in the opening progress.
      R.panorama&&=R.has(...MERLION_PARK);
      const c=(this.fly.on?this.fly.pos:this.cam.position).clone();
      // On a waterfront the first solid floor can arrive with the street, after the base tile.
      const p=this.player,{x,y,z}=p.pos,trip=this.travelId;
      // The coarse terrain can report land over water until this tile is in.
      let needsFloor=!this.fly.on&&(!R.has(x,z)||R.world.groundAt(x,z,y,.55,1.7)===null);
      const left=()=>(R.panorama&&R.covered?R.remainingAround(c.x,c.z):R.missing(c.x,c.z,1300).length)*4+R.coming(this.fly.on?700:250)+Number(needsFloor);
      R.update(.3,c,c);const all=left()||1;let sharp=false;void surf.then(()=>{sharp=true});
      // A held key must not reveal the bay before the far shore and skyline.
      const allowInput=()=>{
        if(!this.able&&!needsFloor&&!R.coming(250)&&F.has('base')){this.able=true;performance.mark('able')}
      };
      for(let n=all;(n||!F.idle||!sharp||!R.green||/* On a phone they come last, behind the open view. */!PHONE&&!R.farIn)&&!this.lost;n=left()){
        const expired=performance.now()>=openingDeadline;
        this.onStep(.45+.5*Math.max(0,1-n/all),'Building the view');
        if(needsFloor&&(trip!==this.travelId||this.fly.on||p.pos.x!==x||p.pos.z!==z))needsFloor=false;
        const street=needsFloor?R.openingStreet(x,z):null;
        if(street&&(expired||street!=='waiting')){
          // Use a dry landing only for missing data. A complete map can have an intentional view over water.
          const floor=R.world.groundAt(x,z,y,.55,1.7)??R.world.streetAt(x,z);
          if(floor!==null)p.teleport(x,z,p.heading,p.pitch,floor);
          else if(street!=='done'){
            const [u,v]=this.open(x,z),dry=R.world.streetAt(u,v);
            if(dry!==null)p.teleport(u,v,p.heading,p.pitch,dry)
          }
          needsFloor=false
        }
        if(!R.panorama||!n&&R.green&&R.farIn&&sharp)allowInput();
        if(expired)break;
        if(wantsView()&&!F.busy())this.live();if(!this.going)R.update(.05,c,c);/* Whoever has gone elsewhere waits for nothing here. */else if(Math.hypot(this.cam.position.x-c.x,this.cam.position.z-c.z)>500)break;await rest(R.covered?4:8)}
      if(this.lost)return;
      allowInput();
      R.opening=false;R.panorama=false
    }
    this.plan();this.ready=true;this.loadMs=performance.now()-t0;this.onStep(1,'');performance.mark('ready');this.live()}
  /** Ground and houses near by stand, so walking makes sense. */ able=false;/** The picture is running. */ going=false;onLive=()=>{};
  private live(){if(this.going||this.lost)return;this.going=true;this.region!.covered=false;performance.mark('live');this.onLive();requestAnimationFrame(t=>{this.last=t;this.loop(t)})}
  /** Ask before restarting. Repeated worker or graphics failures must not reload in a loop. */
  private lost=false;
  private lose(offline=false){
    if(this.lost)return;
    this.lost=true;this.going=false;
    mark(offline?'offline':'lost');
    const box=document.createElement('div'),p=document.createElement('p'),b=document.createElement('button');
    box.className='lost';box.setAttribute('role','alertdialog');
    p.id='lost-why';box.setAttribute('aria-labelledby',p.id);
    p.textContent=offline?'The map stopped loading. Check your connection and try again.':'The view was paused to save memory';
    b.type='button';b.textContent=offline?'Try again':'Continue';
    b.onclick=()=>{
      const url=this.retryLink(offline?SAFE:Math.min(2,SAFE+1));
      if(url===location.href)location.reload();else location.replace(url)
    };
    box.append(p,b);document.body.append(box);b.focus()
  }
  // A worker failure is unrelated to graphics quality. Keep the active
  // profile and view, and lower the memory budget only after a context loss.
  private retryLink(safe:number){
    const here=new URL(location.href),url=this.able||this.ready?new URL(this.link()):here;
    if(url!==here)for(const key of ['level','diag','clean']){
      const value=here.searchParams.get(key);
      if(value!==null)url.searchParams.set(key,value)
    }
    if(safe||here.searchParams.has('safe'))url.searchParams.set('safe',String(safe));
    return url.href
  }
  private travelId=0;
  /** The walk shown on Nearby. An interrupted transfer leaves the current walk in place. */
  activeWalk?:Destination;
  /** Jump anywhere, in metres. A flight landing or a deck link also needs its hand-built area. */
  async go(x:number,z:number,h=0,up=0,pitch?:number,from?:number|'deck'){
    if(this.lost)return false;
    const R=this.region!,id=++this.travelId;
    R.facing=h;this.onStep(.4,'Building the streets around you');
    const at=new T.Vector3(x,Math.max(2,R.height(x,z)+Math.max(up,2)),z);
    // Opening has its own street and landmark stages. Once playing, keep
    // the current view until the requested street or aerial tile is ready.
    const landing=typeof from==='number',opening=!this.going&&!landing;
    if(!opening)R.revive(x,z,0);
    if(!await this.stream(at,()=>id===this.travelId,i=>{
      const state=opening?(R.has(x,z)?'ready':'waiting'):
        up>3?R.piece(x,z,'base'):R.surroundings(x,z,0);
      if(state==='failed'||state==='none')return false;
      if(state==='ready'&&(up>3||!R.missing(x,z,1).length))return true;
      if(i>=900)return opening
    })||id!==this.travelId||this.lost)return false;
    // Reset to the start of the walk keeps it on the map, and so does landing from a flight.
    const walk=this.activeWalk;
    if(walk&&!landing&&(up>3||Math.hypot(x-walk.x,z-walk.z)>10))this.activeWalk=undefined;
    if(up>3){
      at.y=R.height(x,z)+up;this.fly.start(at,h,pitch??Math.min(.5,up/500))
    }else this.arrive(x,z,h,pitch??-.02,from);
    this.post.cut();
    return true
  }
  /** Load a place while the current view stays playable, until `step` has an
   * answer or the trip is off. `current` tells if anybody still wants it. */
  private async stream<A>(at:T.Vector3,current:()=>boolean,step:(i:number)=>A|undefined):Promise<A|undefined>{
    const R=this.region!;
    R.destination=at;
    try{
      for(let i=0;;i++){
        const answer=step(i);
        if(answer!==undefined)return answer;
        // Once live, the frame loop owns the clock and the picture. This
        // loop only feeds workers between frames while we wait for a floor.
        if(this.going)R.approach(at,i===0,this.fly.on?this.fly.pos:this.player.pos);
        else R.update(.3,at,at);
        await rest(i%4?0:12);
        if(this.lost||!current())return
      }
    }finally{
      if(R.destination===at)R.destination=undefined
    }
  }
  /** Travel to a place from the map. Nothing about the player or the camera
   * changes until there is a floor to walk on, or for `up` a view to fly in.
   * True once there. False if it could not be reached, was called off or gave
   * way to another trip, a landing or a take-off. Asking again tries afresh. */
  async visit(to:Destination,signal?:AbortSignal):Promise<boolean>{
    if(this.lost||signal?.aborted||!this.able&&!this.ready)return false;
    const R=this.region!,id=++this.travelId,flight=(to.up??0)>3;
    const [x,z]=!flight&&to.arrival||[to.x,to.z],t=R.terrain;
    if(!(x>=t.x0&&z>=t.z0&&x<=t.x0+t.nx*t.cell&&z<=t.z0+t.nz*t.cell))return false;
    // Google's view has no ground of ours to land on.
    const current=()=>id===this.travelId&&!signal?.aborted&&(flight||!this.google?.on);
    if(!current())return false;
    // Streets come only within `nearR` of the point asked for.
    const reach=R.nearR>0?Math.min(160,R.nearR-MARGIN-1):160;
    R.revive(x,z,flight?0:reach+MARGIN);
    const turn=to.heading===undefined?undefined:to.heading*Math.PI/180;
    const look=turn??(this.fly.on?this.fly.yaw:this.player.yaw);
    R.facing=look;
    const at=new T.Vector3(x,Math.max(2,R.height(x,z)+Math.max(flight?to.up!:0,2)),z);
    const search=seek({world:R.world,piece:(a,b)=>R.piece(a,b),surroundings:(a,b,r)=>R.surroundings(a,b,r),built:(a,b)=>R.built(a,b)},
      {x,z,deck:to.deck,exact:!!to.arrival,reach,heading:turn,marker:[to.x,to.z]}),waiting=patience(30000);
    // Some places are best seen from the opposite pavement. While the streets
    // load, give the building at the pin a chance to appear too. The safety
    // checks at our feet still run in full, even if that view is slow.
    const view=to.arrival&&Math.hypot(x-to.x,z-to.z)>MARGIN?patience(2800):undefined;
    const spot=await this.stream(at,current,()=>{
      if(!waiting())return null;
      if(flight){
        const sky=R.piece(x,z,'base');
        return sky==='waiting'?undefined:sky==='ready'?{x,y:R.height(x,z)+to.up!,z,way:look}:null
      }
      if(view?.()&&R.awaitingView(to.x,to.z))return undefined;
      for(const until=performance.now()+4;performance.now()<until;){
        const next=search.next();
        if(next.done)return next.value;
        if(next.value==='wait')break
      }
    });
    if(!spot||this.lost||!current())return false;
    this.activeWalk=to.trail?to:undefined;
    if(flight)this.fly.start(at.set(spot.x,spot.y,spot.z),look,Math.min(.5,to.up!/500));
    else{
      this.fly.on=false;
      this.player.teleport(spot.x,spot.z,spot.way,-.02,spot.y)
    }
    this.post.cut();
    return true
  }
  private arrive(x:number,z:number,h:number,pitch:number,from?:number|'deck'){
    const R=this.region!,W=R.world;
    // Saved positions may be right against a rail. For a new landing leave a little more room.
    const venue=W.landingAt(x,z)?.roof===false;
    const altitude=from==='deck'?Infinity:from??(venue?Infinity:undefined);
    const spot=altitude===undefined?null:W.landBelow(x,z,altitude,from==='deck'?.32:.36);
    this.fly.on=false;
    if(spot){
      this.player.teleport(spot[0],spot[2],h,pitch,spot[1]);return
    }
    const floor=W.streetAt(x,z);
    const bridge=R.stand(x,z)===null&&floor!==null&&!W.blocked(x,z,floor,.32);
    if(venue||R.built(x,z)||(from!==undefined&&!bridge))[x,z]=this.open(x,z);
    this.player.teleport(x,z,h,pitch,W.streetAt(x,z)??2)
  }
  /** A link that opens on exactly this view, at this hour unless the clock is running. */
  link(){const R=this.region!,f=this.fly,p=this.player,s=f.on?f:p,[lat,lon]=R.toLatLon(s.pos.x,s.pos.z),deg=(a:number)=>Math.round(a*180/Math.PI),u=new URL(location.origin+location.pathname);
    const l=!f.on&&R.world.landingAt(p.pos.x,p.pos.z),deck=l&&p.pos.y>=l.low-.1&&p.pos.y<=l.high+1;
    const digits=deck?10:5;
    u.search=`at=${lat.toFixed(digits)},${lon.toFixed(digits)},${f.on?Math.max(4,Math.round(f.pos.y-R.height(f.pos.x,f.pos.z))):0},${(deg(s.yaw)%360+360)%360},${deg(s.pitch)}`+(deck?'&deck=1':'')+(this.env.live?'':`&time=${+this.env.hour.toFixed(2)}`);return u.href}
  /** Walk or fly. A marked deck under the flight takes priority over the ground. */
  toggleFly(){
    ++this.travelId;
    const f=this.fly,p=this.player;
    if(!f.on){f.start(this.cam.position.clone().setY(this.cam.position.y+2),p.yaw,p.pitch);return}
    const R=this.region!,{x,y,z}=f.pos;
    if(R.surroundings(x,z,0)!=='ready'||R.missing(x,z,1).length)return this.go(x,z,f.yaw,0,.13,y);
    this.arrive(x,z,f.yaw,.13,y)
  }
  /** The nearest spot out of doors with room to stand, looking outwards in a spiral. */
  private open(x:number,z:number):[number,number]{const R=this.region!;for(let r=0,a=0;r<160;a+=.7,r=a*2.2){const X=x+Math.cos(a)*r,Z=z+Math.sin(a)*r,y=R.stand(X,Z);if(y===null||R.built(X,Z)||R.world.landingAt(X,Z)?.roof===false)continue;const q=R.world.resolve(X,Z,y,.32);if(Math.hypot(q[0]-X,q[1]-Z)<.02)return[X,Z]}return[x,z]}
  /** Opening a map drops the current stride or flight momentum, even while the map module loads. */
  stopMotion(){
    this.player.speed=0
    this.player.goal=null
    this.fly.stop()
  }
  // The phone atlas is opaque. Continue streaming and advancing time, but
  // leave the water and final picture alone until they can be seen again.
  private atlasOpen=false;
  setAtlasOpen(open:boolean){
    if(this.atlasOpen&&!open)this.post.cut();
    this.atlasOpen=open
  }
  private loop=(t:number)=>{requestAnimationFrame(this.loop);const raw=t-this.last;this.last=t;if(!this.going||!this.region)return;/* Before the picture: a new size wipes the canvas. */if(!this.atlasOpen&&t-this.looked>2500){this.looked=t;this.adapt()}const c0=performance.now();this.frame(Math.min(.05,Math.max(.001,raw/1000)));if(this.atlasOpen)return;this.cpu.push(performance.now()-c0);this.frames.push(raw);if(this.frames.length>600){this.frames.shift();this.cpu.shift()}};
  /** Swap our island for Google's, or back. Says why when it can't. */
  google:any=null;async toggleGoogle():Promise<string>{const G=await import('./google');if(!G.GOOGLE_KEY)return'Google view needs your own key. See README.md';this.google??=new G.Google(this.r,this.cam);const v=!this.google.on;if(v&&!this.fly.on)this.toggleFly();this.google.show(v,this.fly);if(!v){this.post.cut();return'Our Singapore'}
    for(let i=0;i<40&&!this.google.error;i++)await new Promise(r=>setTimeout(r,100));if(this.google.error){const e=this.google.error;this.google.show(false,this.fly);this.google=null;this.post.cut();return'Google said no: '+e}return'Google 3D Tiles'}
  private frame(dt:number){const R=this.region!,p=this.player,f=this.fly;if(this.input.hit('KeyF')&&!this.google?.on)this.toggleFly();if(f.on)f.update(dt);else p.update(dt);
    if(this.shot){this.cam.position.set(...this.shot.pos);this.cam.lookAt(...this.shot.look)}this.cam.updateMatrixWorld();if(!R.destination)R.facing=f.on?f.yaw:p.yaw;const c=this.cam.position;
    // A terrace 200 m above the road still has handrails within arm's reach.
    const floor=R.world.cameraFloor(c.x,c.y,c.z,Math.max(0,R.height(c.x,c.z)));
    const near=T.MathUtils.clamp((c.y-floor)*.02,.2,6);if(Math.abs(near-this.cam.near)>this.cam.near*.1){this.cam.near=near;this.cam.updateProjectionMatrix()}
    this.body.position.copy(p.pos);this.body.rotation.y=-p.heading;this.body.visible=!this.shot&&!f.on&&!p.tooClose;uniforms.uPlayer.value.copy(f.on||this.shot?c:p.pos);
    if(this.google?.on){this.google.render();this.input.endFrame();return}this.env.update(dt,this.cam);this.air.update(this.cam,(this.scene.fog as T.FogExp2).density);const look=f.on?this.cam.getWorldDirection(this.v):undefined;R.update(dt,this.shot||f.on?c:p.pos,c,look,R.destination);
    this.env.forge.sift();this.env.forge.pump();if(this.atlasOpen){this.input.endFrame();return}this.r.info.reset();
    // Update the world once for both cameras. Only visibility changes
    // between the water reflection and the main view.
    const scene=this.scene,auto=scene.matrixWorldAutoUpdate;
    if(auto)scene.updateMatrixWorld();
    scene.matrixWorldAutoUpdate=false;
    try{
      const shore=R.ground.shore(this.cam.position.x,this.cam.position.z);
      R.water.render(this.r,scene,this.cam,shore,this.env.night);
      const sun=this.post.sun,u=uniforms.uSun.value as T.Vector3;
      sun.dir.copy(u);sun.color.copy(uniforms.uSunCol.value as T.Color);
      sun.k=u.y>.01?.22*(1-T.MathUtils.smoothstep(u.y,.12,.5)):0;
      this.post.render(scene,this.cam,this.env.exposure,uniforms.uTime.value,this.env.night);
    }finally{scene.matrixWorldAutoUpdate=auto}
    this.info={calls:this.r.info.render.calls,tris:this.r.info.render.triangles};this.input.endFrame()}
  /** Hooks for the checks in scripts/check. */
  api={game:this,three:async()=>T,ready:()=>this.ready,able:()=>this.able,areas:()=>AREAS.map(a=>({id:a.id,name:a.name,routes:a.routes,shots:a.shots,landmarks:a.landmarks})),travel:async(a:AreaId)=>{const m=AREAS.find(x=>x.id===a)!;await this.go(m.spawn.x,m.spawn.z,m.spawn.heading,0,m.spawn.pitch)},go:(x:number,z:number,h?:number,up?:number)=>this.go(x,z,h,up),visit:(to:Destination,signal?:AbortSignal)=>this.visit(to,signal),latlon:(a:number,b:number)=>this.region!.fromLatLon(a,b),fly:(v:boolean)=>{if(v!==this.fly.on)this.toggleFly()},pos:()=>({...this.player.pos,area:this.region!.areaAt(this.player.pos.x,this.player.pos.z)?.id,flying:this.fly.on,heading:this.player.heading,speed:this.player.speed}),teleport:(x:number,z:number,h?:number)=>this.player.teleport(x,z,h),goal:(x:number,z:number,run=false)=>{this.player.autoRun=run;this.player.goal=[x,z]},atGoal:()=>!this.player.goal,
    shot:(s:Shot|null)=>{this.shot=s;this.post.cut();if(s?.fov){this.cam.fov=s.fov}else this.cam.fov=58;this.cam.updateProjectionMatrix();if(s?.tod!==undefined)this.env.set(s.tod)},time:(h:number|TodName)=>this.env.set(typeof h==='number'?h:TOD[h]),hideSigns:(v:boolean)=>{Signs.hidden=v},quality:(q:'smooth'|'cinematic')=>this.setQuality(q),
    /** Wait until everything the view asks for is built. */
    settle:async(ms=25000)=>{const t0=performance.now();let calm=0;while(performance.now()-t0<ms){await new Promise(r=>requestAnimationFrame(r));calm=this.region!.idle?calm+1:0;if(calm>25)break}return Math.round(performance.now()-t0)},
    stats:()=>{const f=this.frames.slice(-300).sort((a,b)=>a-b),c=this.cpu.slice(-300).sort((a,b)=>a-b),q=(a:number[],p:number)=>+(a[Math.min(a.length-1,a.length*p|0)]??0).toFixed(2);const gl=this.r.getContext(),d=gl.getExtension('WEBGL_debug_renderer_info');return{frame50:q(f,.5),frame95:q(f,.95),cpu50:q(c,.5),cpu95:q(c,.95),...this.info,loadMs:Math.round(this.loadMs),dpr:this.dpr,quality:this.quality,gpu:d?gl.getParameter(d.UNMASKED_RENDERER_WEBGL):'?',tiles:this.region?.tiles.size,textures:this.r.info.memory.textures,geometries:this.r.info.memory.geometries}},resetStats:()=>{this.frames=[];this.cpu=[]},
    /** GPU-synced cost of one frame in ms, with no display cap. */
    cost:(n=40)=>{const gl=this.r.getContext(),px=new Uint8Array(4),sync=()=>gl.readPixels(0,0,1,1,gl.RGBA,gl.UNSIGNED_BYTE,px);this.frame(.016);sync();const t:number[]=[];for(let i=0;i<n;i++){const a=performance.now();this.frame(.016);sync();t.push(performance.now()-a)}t.sort((a,b)=>a-b);return{p50:+t[n>>1].toFixed(2),p95:+t[n*.95|0].toFixed(2)}}}
}
