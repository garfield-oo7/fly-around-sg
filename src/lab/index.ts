import * as T from 'three';
import {Env,TOD,uniforms,type TodName} from '../core/env';import {Post} from '../core/post';import {World} from '../core/world';import {Batcher} from '../core/batch';import {Kit} from '../kit';import {GlowList} from '../core/glow';import {Windows} from '../island/windows';import {mulberry} from '../core/geo';
/* A flat, empty stage under the game's own sun, sky and post. Open /lab.html?lab=<name>. A lab file exports
   build(c: LabCtx), places parts around the origin, and never ships in the game. */
export interface LabCtx{scene:T.Scene;root:T.Group;batch:Batcher;kit:Kit;world:World;env:Env;rand:(s:number)=>()=>number;onUpdate:(f:(dt:number,t:number)=>void)=>void}
const labs=import.meta.glob('./*.ts') as Record<string,()=>Promise<{build:(c:LabCtx)=>void|Promise<void>}>>;
const q=new URLSearchParams(location.search),canvas=document.getElementById('view') as HTMLCanvasElement;
const r=new T.WebGLRenderer({canvas,antialias:false,depth:false});r.shadowMap.enabled=true;r.shadowMap.type=T.PCFShadowMap;r.setPixelRatio(1);r.setSize(innerWidth,innerHeight,false);r.info.autoReset=false;
const scene=new T.Scene(),cam=new T.PerspectiveCamera(50,innerWidth/innerHeight,.1,6000),env=new Env(r,scene),post=new Post(r);post.resize();env.set(TOD.golden);
const floor=new T.Mesh(new T.PlaneGeometry(600,600).rotateX(-Math.PI/2),new T.MeshStandardMaterial({color:0x8d897f,roughness:.9}));floor.receiveShadow=true;scene.add(floor);
const root=new T.Group();scene.add(root);const world=new World(),batch=new Batcher(root),ground={height:()=>0,shore:()=>999,isBeach:()=>0,stand:()=>0} as any,rand=(s:number)=>mulberry(s*7919+1),glow=new GlowList(),kit=new Kit(root,batch,world,env,ground,rand,glow),ups:((dt:number,t:number)=>void)[]=[];
let t=0;const frame=(dt:number)=>{t+=dt;env.update(dt,cam);for(const u of ups)u(dt,t);kit.update(dt,t,cam.position);cam.updateMatrixWorld();r.info.reset();post.render(scene,cam,env.exposure,uniforms.uTime.value)};
let ok=false;(window as any).__lab={scene,ready:()=>ok,shot:(s:any)=>{cam.position.set(...(s.pos as [number,number,number]));cam.fov=s.fov??50;cam.updateProjectionMatrix();cam.lookAt(...(s.look as [number,number,number]));if(s.tod!==undefined)env.set(typeof s.tod==='string'?TOD[s.tod as TodName]:s.tod);for(let i=0;i<(s.frames??30);i++)frame(1/60);return{calls:r.info.render.calls,tris:r.info.render.triangles}},floor};
await (await labs[`./${q.get('lab')}.ts`]()).build({scene,root,batch,kit,world,env,rand,onUpdate:f=>ups.push(f)});kit.flush();batch.flush();const win=new Windows(r);win.extra.set('lab',glow.list);win.touch();for(let i=0;i<40;i++)win.update(0,0,.4,()=>null);frame(.016);ok=true;
