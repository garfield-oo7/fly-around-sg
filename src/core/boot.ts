/* What a phone was doing when its browser closed the page. Each step of the start is written down, so the next start knows that the last one died, and asks for less
   (the inline script of index.html reads the record and decides, level.ts obeys). `?diag=1` shows it all in a corner, on any device. On a laptop nothing here runs. */
import type {Texture} from 'three';import type {Game} from './game';import {PHONE,SAFE} from './level';
export type Stage='boot'|'map'|'ground'|'landmark'|'green'|'far'|'live'|'ok'|'lost'|'offline';
interface Entry{v:1;t:number;stage:Stage|'away';note:string;/** Crashes in a row before this start. */ n:number;safe:number;href:string;/** Milliseconds since the page opened, the step, a note. */ log:[number,string,string][]}
const DIAG=typeof location!=='undefined'&&new URLSearchParams(location.search).get('diag')==='1',ON=typeof document!=='undefined'&&(PHONE||DIAG);
const device=(globalThis as any).__sgDevice as {n:number;prev:Entry|null;webview:boolean;app:string}|undefined;
let n=device?.n??0,stage:Stage='boot',note='',away=false,begun=false,timer=0;const log:Entry['log']=[],counts=new Map<string,number>();
const entry=():Entry=>({v:1,t:Date.now(),stage:away?'away':stage,note,n,safe:SAFE,href:location.href,log});
const write=(what:string,why='')=>{log.push([Math.round(performance.now()),what,why]);if(log.length>30)log.shift();try{localStorage.setItem('sg-boot',JSON.stringify(entry()))}catch{}};
/** A page that is out of sight may be closed at any time, which says nothing about its size. */
const hide=(v:boolean)=>{if(v===away)return;away=v;write(v?'away':'back')};
function begin(){if(begun)return;begun=true;away=document.hidden;addEventListener('pagehide',()=>hide(true));addEventListener('pageshow',()=>hide(document.hidden));document.addEventListener('visibilitychange',()=>hide(document.hidden))}
/** The start has come this far. Twenty seconds after `live` it counts as a success. */
export const mark=(s:Stage,why='')=>{if(!ON)return;begin();
  /* What loads late must not turn a success, or a lost view, back into a start that is still going on. */if(stage!=='lost'&&stage!=='offline'&&(stage!=='ok'||s==='lost')){stage=s;note=why}
  if(s==='ok')n=0;if(s==='live'&&!timer)timer=window.setTimeout(()=>{if(stage!=='lost')mark('ok')},20000);write(s,why)};
/** Megabytes held by one kind of thing, for `?diag=1`. */
export const count=(name:string,mb:number)=>{if(ON)counts.set(name,mb)};
let freed=0;
/** Phones: once the card has this picture, the page gives back its own copy, whether bitmap, canvas or array. For pictures that are uploaded once. */
export function spent(t:Texture){if(!PHONE)return;t.onUpdate=()=>{t.onUpdate=null as any;const i=t.image as any,{width,height}=i;t.image={width,height};if(typeof i.close==='function')i.close();else if(i.getContext)i.width=i.height=0;count('given back',freed+=width*height*4/1e6)}}
/** Listens for the page going out of sight, and shows the numbers when they are asked for. */
export function initBoot(g:Game){if(!ON)return;begin();if(!DIAG)return;
  const box=document.createElement('div'),text=document.createElement('pre'),copy=document.createElement('button'),prev=device?.prev;box.className='diag';copy.type='button';copy.textContent='Copy report';box.append(text,copy);document.body.append(box);
  const lines=()=>{const s=g.api.stats();return[`${away?'away':stage}${note?' '+note:''}  n ${n}  safe ${SAFE}`,`dpr ${s.dpr}  tiles ${s.tiles??0}`,`shapes ${s.geometries}  textures ${s.textures}`,...[...counts].map(([k,v])=>`${k} ${v.toFixed(1)} MB`),
    prev?`before: ${prev.stage==='ok'||prev.stage==='away'?'':'DIED AT '}${prev.stage}${prev.note?' '+prev.note:''}  n ${prev.n}  safe ${prev.safe}`:'before: nothing',...(device?.webview?['inside '+(device.app||'an app')]:[])].join('\n')};
  const show=()=>{text.textContent=lines()};show();setInterval(show,1000);
  copy.onclick=async()=>{const s=JSON.stringify({now:entry(),before:prev??null,agent:navigator.userAgent,app:device?.app??'',webview:!!device?.webview,screen:[innerWidth,innerHeight,devicePixelRatio],counts:Object.fromEntries(counts),stats:g.api.stats()},null,1);
    try{await navigator.clipboard.writeText(s);copy.textContent='Copied'}catch{/* Some apps refuse. Then it can be copied by hand. */const a=document.createElement('textarea');a.readOnly=true;a.value=s;box.querySelector('textarea')?.remove();box.append(a);a.focus();a.select()}}}
