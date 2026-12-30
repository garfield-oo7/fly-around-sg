import {credits} from './credits';
import {PHONE} from '../core/level';
import type {Game} from '../core/game';import type {DeskMap} from './desk';import {PLACES,TIMES,type Place} from '../core/scenes';
/** What is on screen: one line that fades, a small ? button, and the menu behind it with the controls, the places, the hours and the map credits. */
const clock=()=>'Now in Singapore, '+new Intl.DateTimeFormat('en-SG',{timeZone:'Asia/Singapore',hour:'numeric',minute:'2-digit',hour12:true}).format(new Date());
const KEYS:[string,...string[]][]=[['Look around','Drag'],['Move','W','A','S','D'],['Faster','Shift'],['Fly or land','F'],['Up, down','E','Q'],['Jump','Space'],['Search the map','/','M'],['Go to a place','1–9'],['Change the hour','Shift','1–8'],['Copy link','L'],['This menu','H']];
type Add=(to:HTMLElement,name:string,tap?:()=>void)=>HTMLButtonElement;
const add:Add=(to,name,tap)=>{const b=document.createElement('button');b.type='button';b.textContent=name;if(tap)b.addEventListener('click',tap);to.append(b);return b};
const touch=PHONE||matchMedia('(pointer:coarse)').matches;
/** The same glyph as in phone/shared.ts, which a laptop only loads with its map. */
const LENS='<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M17.5 10.5a7 7 0 1 1-14 0 7 7 0 1 1 14 0M15.6 15.6 21 21"/></svg>';
export const prepareControls=()=>touch?import('./phone/index'):undefined;

export function hint(g:Game){
  const ui=document.getElementById('ui')!;
  if(touch){void showPhone();return}
  const {remove,searching}=desktop(g,ui);
  function firstTouch(e:PointerEvent){
    // A finger on the open map means that map. The touch controls can wait until it closes.
    if(e.pointerType!=='touch'||searching())return;
    removeEventListener('pointerdown',firstTouch);
    void showPhone().then(ok=>{if(ok)remove()});
  }
  addEventListener('pointerdown',firstTouch);
  async function showPhone(){
    try{
      const {phone}=await import('./phone/index');
      phone(g,ui);
      return true;
    }catch(error){
      console.warn('Touch controls could not load',error);
      if(touch)desktop(g,ui);
      return false;
    }
  }
}

function desktop(g:Game,ui:HTMLElement){
  const events=new AbortController(),{signal}=events;
  const h=document.createElement('p');h.className='hint';ui.append(h);
  let t=0;const say=(s:string,ms=2600)=>{h.textContent=s;h.style.opacity='1';clearTimeout(t);t=window.setTimeout(()=>h.style.opacity='0',ms)};let k=-1,busy=false;
  const time=(i:number)=>{k=i;if(i<0)g.env.now();else g.env.set(TIMES[i].hour);say(i<0?clock():TIMES[i].name);m.sync()},next=()=>time(k+1<TIMES.length?k+1:-1);
  const place=async(p:Place)=>{
    if(busy)return;
    busy=true;
    const [x,z]=g.region!.fromLatLon(p.lat,p.lon);
    try{
      say('Going to '+p.name+'…');
      if(await g.go(x,z,p.heading*Math.PI/180,p.up))say(p.name);
      else say('Could not reach '+p.name+'. Try again.',5000)
    }finally{busy=false}
  };
  const share=async()=>{const u=g.link();try{await navigator.clipboard.writeText(u);say('Link to this view copied')}catch{say(u,12000)}};
  let map:DeskMap|undefined,opening:AbortController|undefined;
  async function search(type=true){
    m.close();
    if(opening)return;
    g.stopMotion();
    if(map){map.open(type);return}
    // Let the browser handle typing, paste and editing as soon as / is pressed,
    // including the first time, while the island map is still on its way.
    const request=opening=new AbortController(),field=document.createElement('input');
    const before=document.activeElement;
    let submit=false;
    g.input.enabled=false;
    field.className='map-loading';
    field.placeholder='Opening the map…';
    field.ariaLabel='Search Singapore';
    field.readOnly=!type;
    field.autocomplete='off';
    field.oninput=()=>{submit=false};
    field.onkeydown=e=>{
      if(e.isComposing)return;
      if(e.key==='Enter'){e.preventDefault();submit=!!field.value.trim()}
      if(e.key==='Escape'||!type&&e.code==='KeyM'&&!e.repeat){e.preventDefault();request.abort()}
    };
    function finish(){
      if(request!==opening)return;
      field.remove();opening=undefined;g.input.enabled=true;
      if(before instanceof HTMLElement&&before.isConnected)before.focus({preventScroll:true})
    }
    request.signal.addEventListener('abort',finish,{once:true});
    ui.append(field);field.focus({preventScroll:true});
    try{
      const {deskMap}=await import('./desk');
      if(request.signal.aborted||signal.aborted)return;
      map=deskMap(g,ui,{place:i=>place(PLACES[i]),arrived:to=>say(to.name+(g.fly.on?' · Flying':''))})
    }catch(error){
      if(!request.signal.aborted){console.warn('The map could not load',error);say('The map could not load. Check your connection and try again.',6000)}
    }finally{finish()}
    map?.open(type,field.value,submit)
  }
  const m=menu(ui,g,{time,place,share,search});
  addEventListener('keydown',async e=>{if(e.metaKey||e.ctrlKey||e.altKey||e.repeat||!g.ready||opening||map?.shown||(e.target as Element)?.matches?.('input,textarea,select'))return;const n=/^Digit\d$/.test(e.code)?+e.code[5]:-1;
    if(e.key==='/'){e.preventDefault();search()}else if(e.code==='KeyM')search(false);else if(e.code==='KeyT')next();else if(e.code==='KeyH')m.toggle();else if(e.code==='Escape')m.close();else if(e.code==='KeyL')share();else if(n===0)time(-1);else if(n>0&&e.shiftKey){if(TIMES[n-1])time(n-1)}else if(n>0){m.close();place(PLACES[n-1])}
    else if(e.code==='KeyG'&&import.meta.env.VITE_GOOGLE_3D_KEY&&!busy){busy=true;try{say(await g.toggleGoogle(),4000)}finally{busy=false}}
    else if(e.code==='KeyF'&&g.input.hit('KeyF')){
      if(g.google?.on)return say('Leave Google view to land');
      const landing=g.toggleFly();
      if(landing){
        say('Loading the street…');
        if(!await landing&&g.fly.on)return say('Street still loading. Try landing again.',4000)
      }
      say(g.fly.on?'Flying: W forward, E up, Q down':'Walking',4000)
    }
  },{signal});
  g.canvas.addEventListener('pointerdown',m.close,{signal});
  say((g.env.live?clock()+' · ':'')+'Drag to look · W A S D to walk · F to fly · / to search · H for all shortcuts',12000);
  const b=add(ui,'?',m.toggle);b.className='ask';b.ariaLabel='Places, hours and controls';
  const find=add(ui,'',()=>{find.focus({preventScroll:true});void search()});find.className='find';find.innerHTML=LENS+'<span>Search</span><kbd aria-hidden="true">/</kbd>';find.ariaLabel='Search the map';
  return {searching:()=>!!opening||!!map?.shown,remove(){events.abort();opening?.abort();clearTimeout(t);map?.remove();m.close();m.element.remove();h.remove();b.remove();find.remove()}};
}
/** Everything a key can do, to read or to press: the hours and the places as pictures taken in here, over a view that stays in sight. */
function menu(ui:HTMLElement,g:Game,on:{time:(i:number)=>void;place:(p:Place)=>void;share:()=>void;search:()=>void}){
  const m=document.createElement('section');m.className='menu';m.hidden=true;m.ariaLabel='Places, hours and controls';
  const el=<K extends keyof HTMLElementTagNameMap>(to:HTMLElement,tag:K,cls='',text='')=>{const e=document.createElement(tag);e.className=cls;e.textContent=text;to.append(e);return e};
  const shots:[HTMLImageElement,string][]=[],card=(to:HTMLElement,id:string,name:string,tap:()=>void,key='')=>{const b=add(to,'',tap),i=el(b,'img');i.alt='';shots.push([i,`/menu/${id}.webp`]);if(key)el(b,'kbd','',key);el(b,'span','',name);return b};
  const a=el(m,'div','part hours'),h=el(a,'header');el(h,'h2','','Time of day');const now=add(h,'',()=>{on.time(-1);sync()});now.className='now';const x=add(h,'',close);x.className='shut';x.ariaLabel='Close';
  const row=el(a,'div','row'),hours=TIMES.map((s,i)=>card(row,s.id,s.name,()=>{on.time(i);sync()}));
  const b=el(m,'div','part spots');const s=el(b,'header');el(s,'h2','','Places');const more=add(s,'Search all of Singapore',()=>on.search());more.className='now';const grid=el(b,'div','grid');PLACES.forEach((p,i)=>card(grid,p.id,p.name,()=>{close();on.place(p)},String(i+1)));
  const c=el(m,'div','part keys');el(c,'h2','','Controls');const list=el(c,'dl');for(const[what,...keys]of KEYS){el(list,'dt','',what);const d=el(list,'dd');for(const k of keys)el(d,'kbd','',k)}
  const f=el(m,'footer'),l=add(f,'Copy link to this view',()=>{close();on.share()});l.className='link';el(f,'p','credit').innerHTML=credits;ui.append(m);
  function sync(){now.textContent=clock();now.ariaPressed=String(g.env.live);hours.forEach((e,i)=>e.ariaPressed=String(!g.env.live&&Math.abs(g.env.hour-TIMES[i].hour)<.01))}
  function close(){m.hidden=true;ui.classList.remove('open')}
  const toggle=()=>{if(!m.hidden)return close();for(const[i,u]of shots.splice(0))i.src=u;sync();m.hidden=false;ui.classList.add('open')};
  return{close,toggle,sync,element:m}}
