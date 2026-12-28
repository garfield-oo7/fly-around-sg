import * as T from 'three';
import {Model,type Site} from './kit';
import {HOURS_GLSL,hoursUniforms,trading} from '../../kit/hours';import {uniforms} from '../../core/env';
/* The old streets by the hour. A stall, a run of tables or a string of lanterns has a fixed number and goes by the same two curves as the shops
   (src/kit/hours.ts). Numbers are rounded to a few steps, so a street costs a handful of draws however many stalls it has. */
const STEPS=[.14,.30,.46,.62,.80],THREE=[.22,.50,.78];
/** Above .86: open late in the morning and shut before nine, as the cloth shops of Arab Street are. */
export const step=(no:number,S=STEPS)=>no>.86?.90:S[Math.max(0,Math.min(S.length-1,Math.floor(no*S.length)))];
/** Streets seen together with others, as the three of Kampong Glam are, take three steps each: the draws of all of them add up. */
const three=new WeakSet<Site>();export const threeSteps=(s:Site)=>{three.add(s);return s};
interface Bin{m:Model;g:T.Group;no:number;eats:boolean;shut:boolean}
const all=new WeakMap<Site,Map<string,Bin>>();
/** A model that shows only while its number trades, or with `shut` only while it does not. `cast` false for small things that stand in the shade of a canvas. */
export const hourly=(s:Site,no:number,o:{eats?:boolean;shut?:boolean;cast?:boolean}={}):Model=>bin(s,no,o).m;
/** One big thing that many places share: the same shape drawn at each, rather than copied into the street. */
export function standing(s:Site,no:number,g:T.BufferGeometry,m:T.Material,x:number,y:number,z:number,ry:number,eats=false){const q=new T.Mesh(g,m);q.position.set(x,y,z);q.rotation.y=ry;q.updateMatrix();q.matrixAutoUpdate=false;q.receiveShadow=true;q.userData.noMirror=true;bin(s,no,{cast:false,eats}).g.add(q)}
function bin(s:Site,no:number,o:{eats?:boolean;shut?:boolean;cast?:boolean}):Bin{let L=all.get(s);if(!L){const list=L=new Map<string,Bin>();all.set(s,list);const show=()=>list.forEach(b=>{b.g.visible=trading(b.no,b.eats)!==b.shut});
    s.first=()=>[...[...list].map(([k,b])=>()=>b.m.flush({noMirror:true,...(k.endsWith('-')?{cast:false}:{})})),show];s.c.onUpdate(show)}
  const n=step(no,three.has(s)?THREE:STEPS),k=n+(o.eats?'e':'s')+(o.shut?'x':'o')+(o.cast===false?'-':'+');let b=L.get(k);if(!b){const g=new T.Group();s.near.root.add(g);L.set(k,b={g,m:new Model(g,'hours-'+k),no:n,eats:!!o.eats,shut:!!o.shut})}return b}
/** Paper, bulbs and tubes that go out when their number does. Pane: number, 1 for places to eat, glow by day, glow by night. */
export const lampMat=new T.MeshStandardMaterial({vertexColors:true,roughness:.7});lampMat.name='emissive';lampMat.userData.pane=true;
lampMat.onBeforeCompile=sh=>{Object.assign(sh.uniforms,hoursUniforms,{uNight:uniforms.uNight});sh.vertexShader=sh.vertexShader.replace('#include <common>',`#include <common>\nattribute vec4 pane;varying float vOn;uniform float uNight;${HOURS_GLSL}`).replace('#include <begin_vertex>','#include <begin_vertex>\nvOn=mix(pane.z,pane.w,uNight)*(pane.x<0.?1.:shopOpen(pane.x,pane.y));');
  sh.fragmentShader=sh.fragmentShader.replace('#include <common>','#include <common>\nvarying float vOn;').replace('#include <emissivemap_fragment>','totalEmissiveRadiance+=vColor.rgb*vOn;')};lampMat.customProgramCacheKey=()=>'sg-town-lamp';
/** Festival lights and lantern strings are switched off in the small hours. */
export const STRING:[number,number,number,number]=[.2,1,.12,3.2];
/** Light that a stall or a shop throws on the ground: it goes when they do. Written as strength + 2, or + 4 for places to eat (see src/island/windows.ts). */
export const spill=(s:Site,x:number,z:number,r:number,col:number,k:number,eats=false)=>{s.c.kit.props.pool(x,z,r,col,(eats?4:2)/.85+k);/* And the crisp part near by, off by the same number. */const f=(v:number)=>v-Math.floor(v);s.c.kit.props.spot(x,z,r*1.15,col,k*1.1,2.3,f((x-Math.floor(x/512)*512)*.1373+(z-Math.floor(z/512)*512)*.2719),eats?1:0)};
