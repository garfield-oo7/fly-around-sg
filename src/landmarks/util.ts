import {breathe} from '../core/pace';import {boxOf,cylinderTemplate,once,spend,spendAll,StreamBin} from '../core/join';
import * as T from 'three';
import {uniforms} from '../core/env';import {mat,type MatName} from '../core/materials';import {prism} from '../core/batch';import {area} from '../core/geo';
import {facadeGeo,facadeMaterial} from '../kit/buildings';
import {curtain,panel,veil,type Pane,lin,cl} from '../areas/marinabay/east/util';
import type {Ctx,FacadeSpec,Pt,V3} from '../core/types';
import outlines from './outlines.json';
export {curtain,panel,veil,lin,cl,type Pane};export type {Ctx,Pt,V3};
export type Mat=MatName|T.Material;
const O=outlines as unknown as Record<string,{p:Pt[];H?:Pt[][];h?:number;m?:number;/** Map parts under this building, lowest first. */parts?:{p:Pt[];h:number;m?:number}[]}>;
export const outline=(id:string)=>{const o=O[id];if(!o)throw new Error('no outline '+id+'. Run node src/landmarks/extract.mjs');return o};
const PANE_V=(sh:any)=>{Object.assign(sh.uniforms,uniforms);sh.vertexShader=sh.vertexShader.replace('#include <common>','#include <common>\nattribute vec4 pane;varying vec2 vQ;varying vec4 vP;varying vec3 wv;').replace('#include <begin_vertex>','#include <begin_vertex>\nvQ=uv;vP=pane;wv=(modelMatrix*vec4(position,1.)).xyz;')};
const HASH=`varying vec2 vQ;varying vec4 vP;varying vec3 wv;uniform float uNight,uTime;float h12(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}float vn2(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h12(i),h12(i+vec2(1,0)),f.x),mix(h12(i+vec2(0,1)),h12(i+vec2(1,1)),f.x),f.y);}`;
/** Ground height a quarter of the way up the range along a footprint's edge: a base that ignores bumps in the terrain under the building. */
export function foot(c:Ctx,id:string,q=.25){const a=outline(id).p.map(p=>c.ground(p[0],p[1])).sort((x,y)=>x-y);return a[Math.floor(q*(a.length-1))]}
/** Glass on a steel net, seen through. uv counts cells. Pane: bar width as a share of a cell, glass opacity, light from inside at night, 0 triangles or 1 squares. */
export const shell=new T.MeshStandardMaterial({vertexColors:true,roughness:.09,metalness:.55,transparent:true,side:T.DoubleSide,envMapIntensity:1.3});shell.name='shell';
shell.onBeforeCompile=sh=>{PANE_V(sh);sh.fragmentShader=sh.fragmentShader.replace('#include <common>','#include <common>\n'+HASH+`float ln(float x,float w){float f=fract(x),d=min(f,1.-f),fw=max(fwidth(x),1e-5);return mix(clamp((w*.5-d)/fw+.5,0.,1.),min(1.,w),smoothstep(.3,.9,fw));}`)
  .replace('#include <color_fragment>',`#include <color_fragment>
   float bar=max(ln(vQ.x,vP.x),ln(vQ.y,vP.x));bar=max(bar,ln(vQ.x+vQ.y,vP.x)*(1.-vP.w));vec2 sc=floor(vQ);float up=step(1.,fract(vQ.x)+fract(vQ.y))*(1.-vP.w),rr=h12(sc+up*17.),sfar=smoothstep(.25,.9,max(fwidth(vQ.x),fwidth(vQ.y)));
   vec3 vd=normalize(cameraPosition-wv);float fres=pow(1.-abs(dot(vd,normalize(cross(dFdx(wv),dFdy(wv))))),3.);diffuseColor.rgb*=mix(.8+.4*rr,1.,sfar);diffuseColor.a=mix(clamp(vP.y+fres*.5,0.,1.),1.,bar);diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.42,.45,.46),bar);`)
  .replace('#include <roughnessmap_fragment>','float roughnessFactor=mix(roughness+.1*rr*(1.-sfar),.5,bar);').replace('#include <metalnessmap_fragment>','float metalnessFactor=mix(metalness,.2,bar);')
  .replace('#include <normal_fragment_maps>','normal=normalize(normal+(vec3(rr,fract(rr*7.),fract(rr*31.))-.5)*.05*(1.-sfar));')
  .replace('#include <emissivemap_fragment>',`totalEmissiveRadiance+=vec3(1.,.80,.56)*vP.z*uNight*(1.-bar*.6)*(.7+.6*vn2(vQ*.31))*(.75+.5*rr*(1.-sfar));`)};shell.customProgramCacheKey=()=>'sg-lm-shell';
/** Falling water. uv in metres, v downwards. Pane: opacity, speed. */
export const fall=new T.MeshStandardMaterial({vertexColors:true,roughness:.35,metalness:0,transparent:true,side:T.DoubleSide,depthWrite:false});fall.name='fall';
fall.onBeforeCompile=sh=>{PANE_V(sh);sh.fragmentShader=sh.fragmentShader.replace('#include <common>','#include <common>\n'+HASH).replace('#include <color_fragment>',`#include <color_fragment>
   float fy=vQ.y-uTime*vP.y,s1=vn2(vec2(vQ.x*3.1,fy*.22)),s2=vn2(vec2(vQ.x*9.,fy*.5+7.));diffuseColor.a=vP.x*(.35+.9*s1*s2+.25*s2);`).replace('#include <emissivemap_fragment>','totalEmissiveRadiance+=diffuseColor.rgb*(.10+vec3(.35,.55,1.)*1.3*uNight);')};fall.customProgramCacheKey=()=>'sg-lm-fall';
for(const m of[curtain,panel,shell,fall])m.userData.pane=true;
const M=new T.Matrix4(),E=new T.Euler(),Q=new T.Quaternion(),C=new T.Color(),P=new T.Vector3(),S=new T.Vector3(),V0=new T.Vector3(),V1=new T.Vector3(),V2=new T.Vector3(),UP=new T.Vector3(0,1,0),ONE=new T.Vector3(1,1,1);
const COL:[number,number,number]=[1,1,1],NOPANE:Pane=[1,1,0,0],
  PLAIN:[string,number][]=[['position',3],['normal',3],['color',3]],
  PANED:[string,number][]=[['position',3],['normal',3],['color',3],['uv',2],['pane',4]],
  FACADE:[string,number][]=[['position',3],['normal',3],['color',3],['uv',2],['fa',4],['fb',4],['gl',3]];
let lastColour=NaN;
const setCol=(c:number)=>{if(typeof c==='number'&&c===lastColour)return;C.set(c);COL[0]=C.r;COL[1]=C.g;COL[2]=C.b;lastColour=typeof c==='number'?c:NaN};
const putMat=(at:Put,dy=0):T.Matrix4|null=>{
  if(at.m)return at.m;
  const y=(at.y??0)+dy;
  if(!at.x&&!y&&!at.z&&!at.rx&&!at.ry&&!at.rz&&!at.s)return null;
  return M.compose(P.set(at.x??0,y,at.z??0),Q.setFromEuler(E.set(at.rx??0,at.ry??0,at.rz??0,'YXZ')),at.s?S.set(...at.s):ONE)
};
const binNames=(m:T.Material)=>(m.userData.pane?PANED:m.name==='facade'?FACADE:PLAIN);
export interface Put{x?:number;y?:number;z?:number;ry?:number;rx?:number;rz?:number;s?:V3;m?:T.Matrix4;pane?:Pane;/** Box faces nobody sees: the ends across x, or top and bottom. */skip?:'x'|'y'}
export type Col=number|((u:number,v:number)=>number);
type Placement={x:number;y:number;z:number;ry:number;paint?:number[];color?:number};
type Chunk={g:T.BufferGeometry;cuts:number[]};
type Bin={names:[string,number][];cur:StreamBin;cuts:number[];done:Chunk[]};
function transferChunk(dst:Bin,src:StreamBin|T.BufferGeometry,cuts:number[],mat4:T.Matrix4){
  const np=cuts.length>>1;
  let p=0,sv0=0,sk0=0;
  while(p<np){
    const firstK=cuts[p*2+1]-sk0;
    if(dst.cuts.length>0&&dst.cur.indexCount+firstK>90000){
      dst.done.push({g:dst.cur.finish(),cuts:dst.cuts});
      dst.cur=new StreamBin(dst.names);
      dst.cuts=[]
    }
    const avail=90000-dst.cur.indexCount;
    let end=p+1;
    while(end<np&&cuts[end*2+1]-sk0<=avail)end++;
    const sv1=cuts[(end-1)*2],sk1=cuts[(end-1)*2+1],dv=dst.cur.vertexCount-sv0,dk=dst.cur.indexCount-sk0;
    dst.cur.appendSlice(src,sv0,sv1,sk0,sk1,mat4);
    for(let i=p;i<end;i++)dst.cuts.push(cuts[i*2]+dv,cuts[i*2+1]+dk);
    sv0=sv1;sk0=sk1;p=end
  }
}
/** Collects shapes in a landmark's own frame and merges them by material: one draw per material however many pieces. */
export class Model{
  private bins=new Map<T.Material,Bin>();
  constructor(public root:T.Object3D,public name:string){}
  private stage(m:T.Material,ni:number):StreamBin{
    const b=this.bins.get(m);
    if(!b)return new StreamBin(binNames(m));
    if(b.cuts.length>0&&b.cur.indexCount+ni>90000)return new StreamBin(b.names);
    return b.cur
  }
  private commit(m:T.Material,sb:StreamBin){
    let b=this.bins.get(m);
    if(!b)this.bins.set(m,b={names:binNames(m),cur:sb,cuts:[],done:[]});
    else if(sb!==b.cur){b.done.push({g:b.cur.finish(),cuts:b.cuts});b.cur=sb;b.cuts=[]}
    b.cuts.push(sb.vertexCount,sb.indexCount)
  }
  private abort(m:T.Material,sb:StreamBin){if(this.bins.get(m)?.cur!==sb)sb.dispose()}
  private direct(){return this.add===Model.prototype.add}
  /** The indexed template already has all its attributes. It stays read-only. */
  place(g:T.BufferGeometry,material:Mat,at:Placement){
    if(!g.index)throw new Error('An indexed template is required');
    if(!g.attributes.position)throw new Error('join: a piece without position');
    if(!g.attributes.normal)throw new Error('join: a piece without normal');
    const m=typeof material==='string'?mat(material):material,sb=this.stage(m,g.index.count),v0=sb.vertexCount;
    M.compose(P.set(at.x,at.y,at.z),Q.setFromEuler(E.set(0,at.ry,0,'YXZ')),ONE);
    try{sb.addGeo(g,M,undefined,undefined,0,{consume:false})}catch(e){this.abort(m,sb);throw e}
    if(at.paint&&at.color!==undefined){setCol(at.color);sb.paintColor(v0,at.paint,COL)}
    this.commit(m,sb)
  }
  add(geo:T.BufferGeometry,material:Mat,color:number=0xffffff,at:Put={}){
    const m=typeof material==='string'?mat(material):material,ni=geo.index?.count??geo.attributes.position?.count??0,sb=this.stage(m,ni);
    setCol(color);
    try{sb.addGeo(geo,putMat(at),COL,m.userData.pane?(at.pane??NOPANE):undefined,0,{zeroUv:!!m.userData.pane&&!geo.attributes.pane,consume:true})}
    catch(e){this.abort(m,sb);throw e}
    this.commit(m,sb);return this
  }
  /** Box with its foot at y. */
  box(w:number,h:number,d:number,material:Mat,color:number,at:Put={}){
    if(!this.direct()){const g=boxOf(w,h,d);if(at.pane)metres(g,w,h,d);if(at.skip){const x=[...g.index!.array];x.splice(at.skip==='x'?0:12,12);g.setIndex(x)}return this.add(g,material,color,{...at,y:(at.y??0)+h/2})}
    const m=typeof material==='string'?mat(material):material,sb=this.stage(m,at.skip?24:36),pane=m.userData.pane?(at.pane??NOPANE):undefined,mat4=putMat(at,h/2);
    setCol(color);
    try{if(at.skip||(at.pane&&m.userData.pane))sb.addBoxMapped(w,h,d,mat4,COL,pane,!!at.pane,at.skip);else sb.addBox(w,h,d,mat4,COL,pane)}
    catch(e){this.abort(m,sb);throw e}
    this.commit(m,sb);return this
  }
  /** Box from a to b: `w` across, `h` tall. */
  beam(a:V3,b:V3,w:number,h:number,material:Mat,color:number,pane?:Pane){
    V2.set(b[0]-a[0],b[1]-a[1],b[2]-a[2]);const l=V2.length();if(l<1e-4)return this;
    V2.divideScalar(l);V0.crossVectors(UP,V2);if(V0.lengthSq()<1e-6)V0.set(1,0,0);V0.normalize();V1.crossVectors(V2,V0);
    M.makeBasis(V0,V1,V2).setPosition((a[0]+b[0])*.5,(a[1]+b[1])*.5,(a[2]+b[2])*.5);
    if(!this.direct())return this.add(boxOf(w,h,l),material,color,{pane,m:M.clone()});
    const m=typeof material==='string'?mat(material):material,sb=this.stage(m,36);setCol(color);
    try{sb.addBox(w,h,l,M,COL,m.userData.pane?(pane??NOPANE):undefined)}catch(e){this.abort(m,sb);throw e}
    this.commit(m,sb);return this
  }
  bar(a:V3,b:V3,r:number,material:Mat,color:number,seg=6,r2=r){
    V0.set(b[0]-a[0],b[1]-a[1],b[2]-a[2]);const l=V0.length();if(l<1e-4)return this;
    M.compose(P.set((a[0]+b[0])*.5,(a[1]+b[1])*.5,(a[2]+b[2])*.5),Q.setFromUnitVectors(UP,V0.normalize()),ONE);
    const s=Math.floor(seg),ni=this.direct()&&r>=0&&r2>=0&&Number.isFinite(r)&&Number.isFinite(r2)&&Number.isFinite(l)&&s>=3&&s<=64?cylinderTemplate(s,true,r2>0,r>0).ix.length:0;
    if(!ni)return this.add(once(new T.CylinderGeometry(r2,r,l,seg,1,true)),material,color,{m:M.clone()});
    const m=typeof material==='string'?mat(material):material,sb=this.stage(m,ni);setCol(color);
    try{sb.addCyl(r2,r,l,s,true,M,COL,m.userData.pane?NOPANE:undefined)}catch(e){this.abort(m,sb);throw e}
    this.commit(m,sb);return this
  }
  tube(pts:V3[],r:number,material:Mat,color:number,seg=6,steps=pts.length*2,closed=false){return this.add(once(new T.TubeGeometry(new T.CatmullRomCurve3(pts.map(p=>new T.Vector3(...p)),closed),steps,r,seg,closed)),material,color)}
  cyl(r0:number,r1:number,h:number,material:Mat,color:number,at:Put={},seg=12,open=false){
    const s=Math.floor(seg);
    if(!this.direct()||!(r0>=0&&r1>=0&&h>0&&Number.isFinite(r0)&&Number.isFinite(r1)&&Number.isFinite(h)&&s>=3&&s<=64)){
      const g=once(new T.CylinderGeometry(r1,r0,h,seg,1,open));if(at.pane){const u=g.attributes.uv as T.BufferAttribute;for(let i=0;i<u.count;i++)u.setXY(i,u.getX(i)*Math.max(r0,r1)*6.283,u.getY(i)*h)}return this.add(g,material,color,{...at,y:(at.y??0)+h/2})
    }
    const m=typeof material==='string'?mat(material):material,sb=this.stage(m,cylinderTemplate(s,open,r1>0,r0>0).ix.length),v0=sb.vertexCount;
    setCol(color);
    try{sb.addCyl(r1,r0,h,s,open,putMat(at,h/2),COL,m.userData.pane?(at.pane??NOPANE):undefined)}catch(e){this.abort(m,sb);throw e}
    if(at.pane&&m.userData.pane)sb.scaleCylUv(v0,Math.max(r0,r1),h);
    this.commit(m,sb);return this
  }
  /** Turned shape: [radius, height] pairs from the bottom up. */
  lathe(pr:[number,number][],material:Mat,color:number,at:Put={},seg=20){return this.add(once(new T.LatheGeometry(pr.map(p=>new T.Vector2(p[0],p[1])),seg)),material,color,at)}
  prism(poly:Pt[],y0:number,y1:number,material:Mat,color:number,pane?:Pane,holes?:Pt[][]){const g=once(prism(poly,y0,y1,holes));if(pane)flatUv(g);return this.add(g,material,color,{pane})}
  /** Flat sheet over a ring, facing up. uv in metres. */
  cap(poly:Pt[],y:number,material:Mat,color:number,pane?:Pane,holes:Pt[][]=[]){const v=(r:Pt[])=>r.map(p=>new T.Vector2(p[0],-p[1])),s=new T.Shape(v(poly));for(const h of holes)s.holes.push(new T.Path(v(h)));const g=once(new T.ShapeGeometry(s).rotateX(-Math.PI/2));flatUv(g);return this.add(g,material,color,{y,pane})}
  /** Walls only, along a closed ring or an open line, uv in metres. Leaning when `top` is given. */
  wall(line:Pt[],y0:number,y1:number,material:Mat,color:number,pane?:Pane,o:{open?:boolean;top?:Pt[]}={}){
    if(!this.direct()){const p:number[]=[],uv:number[]=[];let u=0;const n=line.length,t=o.top??line;for(let i=0;i<(o.open?n-1:n);i++){const j=(i+1)%n,a=line[i],b=line[j],c=t[i],d=t[j],l=Math.hypot(b[0]-a[0],b[1]-a[1]),h=y1-y0;p.push(a[0],y0,a[1],c[0],y1,c[1],d[0],y1,d[1],a[0],y0,a[1],d[0],y1,d[1],b[0],y0,b[1]);uv.push(u,0,u,h,u+l,h,u,0,u+l,h,u+l,0);u+=l}
      const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(p,3));g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));return this.add(once(g),material,color,{pane})}
    const segs=o.open?Math.max(0,line.length-1):line.length,m=typeof material==='string'?mat(material):material,sb=this.stage(m,segs*6);
    setCol(color);
    try{sb.addWall(line,y0,y1,COL,m.userData.pane?(pane??NOPANE):undefined,!!o.open,o.top)}catch(e){this.abort(m,sb);throw e}
    this.commit(m,sb);return this
  }
  /** One of the game's own facades, for plain masses. */
  facade(poly:Pt[],y0:number,y1:number,s:Partial<FacadeSpec>,seed=.5,holes:Pt[][]=[],parapet=1.1){return this.add(once(facadeGeo(poly,y0,y1,{style:'glass',wall:0xb8b3a8,glass:0x3a4b52,floorH:4,bay:3,ground:0,lit:.35,crown:0,rough:.8,...s},seed,holes,parapet)),facadeMaterial(),0xffffff)}
  /** Curved sheet from f(u,v), u and v in 0..1. `uv` returns metres (or cells) for the pattern. */
  surf(nu:number,nv:number,f:(u:number,v:number)=>V3,material:Mat,color:Col,o:{uv?:(u:number,v:number)=>[number,number];pane?:Pane;flat?:boolean;flip?:boolean;keep?:(u:number,v:number)=>boolean}={}){
    const pos=new Float32Array((nu+1)*(nv+1)*3),uv=new Float32Array((nu+1)*(nv+1)*2),ix:number[]=[],col=typeof color==='function'?new Float32Array((nu+1)*(nv+1)*3):null;let k=0;
    for(let j=0;j<=nv;j++)for(let i=0;i<=nu;i++){const u=i/nu,v=j/nv;pos.set(f(u,v),k*3);const q=o.uv?o.uv(u,v):[u,v];uv[k*2]=q[0];uv[k*2+1]=q[1];if(col){C.set((color as any)(u,v));col.set([C.r,C.g,C.b],k*3)}k++}
    for(let j=0;j<nv;j++)for(let i=0;i<nu;i++){if(o.keep&&!o.keep((i+.5)/nu,(j+.5)/nv))continue;const a=j*(nu+1)+i,b=a+1,c=a+nu+1,d=c+1;if(o.flip)ix.push(a,c,b,b,c,d);else ix.push(a,b,c,b,d,c)}
    let g=new T.BufferGeometry();g.setAttribute('position',new T.BufferAttribute(pos,3));g.setAttribute('uv',new T.BufferAttribute(uv,2));if(col)g.setAttribute('color',new T.BufferAttribute(col,3));g.setIndex(ix);if(o.flat){const u=g.toNonIndexed();spendAll(g);if(g.index)spend(g.index.array);g.dispose();g=u}g.computeVertexNormals();return this.add(once(g),material,typeof color==='number'?color:0xffffff,{pane:o.pane})}
  quad(a:V3,b:V3,c:V3,d:V3,material:Mat,color:number,pane?:Pane,uv0:[number,number]=[0,0]){const L=(p:V3,q:V3)=>Math.hypot(p[0]-q[0],p[1]-q[1],p[2]-q[2]),w=L(a,b),h=L(a,d);return this.surf(1,1,(u,v)=>[0,1,2].map(i=>lin(lin(a[i],b[i],u),lin(d[i],c[i],u),v)) as V3,material,color,{pane,uv:(u,v)=>[uv0[0]+u*w,uv0[1]+v*h],flat:true})}
  tri(a:V3,b:V3,c:V3,material:Mat,color:number,pane?:Pane){const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute([...a,...b,...c],3));return this.add(once(g),material,color,{pane})}
  /** Hands unfinished geometry to another Model under transform `mat4`, preserving 90k chunk packing without invoking `to.add`. */
  handTo(to:Model,mat4:T.Matrix4){
    if(to===this)return;
    for(const[m,src]of this.bins){
      if(!src.done.length&&!src.cuts.length){src.cur.dispose();continue}
      let dst=to.bins.get(m);
      if(!dst)to.bins.set(m,dst={names:src.names,cur:new StreamBin(src.names),cuts:[],done:[]});
      for(const d of src.done){transferChunk(dst,d.g,d.cuts,mat4);spendAll(d.g);if(d.g.index)spend(d.g.index.array);d.g.dispose()}
      if(src.cuts.length>0)transferChunk(dst,src.cur,src.cuts,mat4);
      src.cur.dispose();src.done.length=0;src.cuts.length=0
    }
    this.bins.clear()
  }
  /** One mesh per material, cut into pieces of at most 30,000 triangles, so that what is out of sight can be left out so the island can reveal them one by one. */
  flush(o:{cast?:boolean;noMirror?:boolean}={}){for(const[m,b]of this.bins){
      if(b.cuts.length>0)b.done.push({g:b.cur.finish(),cuts:b.cuts});else b.cur.dispose();
      for(const{g}of b.done){
        g.computeBoundingSphere();const q=new T.Mesh(g,m);if(m.transparent&&!m.polygonOffset)q.renderOrder=6.5;/* over the water, as in Batcher */q.name=this.name+':'+m.name;q.castShadow=o.cast??(m.name!=='emissive'&&!m.transparent);q.receiveShadow=true;q.matrixAutoUpdate=false;if(o.noMirror)q.userData.noMirror=true;this.root.add(q)}b.done.length=0;b.cuts.length=0}this.bins.clear()}
}
function flatUv(g:T.BufferGeometry){const u=g.attributes.uv as T.BufferAttribute,n=g.attributes.normal,p=g.attributes.position;for(let i=0;i<u.count;i++)if(Math.abs(n.getY(i))>.5)u.setXY(i,p.getX(i),p.getZ(i))}
/** Box uv in metres, so panes come out at their true size on every side. */
function metres(g:T.BufferGeometry,w:number,h:number,d:number){const u=g.attributes.uv as T.BufferAttribute,S=[[d,h],[d,h],[w,d],[w,d],[w,h],[w,h]];for(let i=0;i<24;i++){const s=S[i>>2];u.setXY(i,u.getX(i)*s[0],u.getY(i)*s[1])}}
/** A landmark's own frame: its origin at (x, z), local -z along heading `h`, y up from sea level.
    `all` is always drawn, `near` within `cut` metres, `far` beyond it. */
export class Site{group=new T.Group();lod=new T.LOD();all:Model;near:Model;far:Model;y:number;private s:number;private k:number;
  constructor(public c:Ctx,public x:number,public z:number,public h=0,cut=900,base?:number){this.s=Math.sin(h);this.k=Math.cos(h);this.group.position.set(x,0,z);this.group.rotation.y=-h;const a=new T.Group(),n=new T.Group(),f=new T.Group();this.lod.addLevel(n,0);this.lod.addLevel(f,cut,.04);this.group.add(a,this.lod);c.root.add(this.group);
    this.all=new Model(a,c.id);this.near=new Model(n,c.id+'-near');this.far=new Model(f,c.id+'-far');this.y=base??c.ground(x,z)}
  /** World to local, and back. */
  loc=(p:Pt):Pt=>{const x=p[0]-this.x,z=p[1]-this.z;return[x*this.k+z*this.s,-x*this.s+z*this.k]};
  out=(p:Pt):Pt=>[this.x+p[0]*this.k-p[1]*this.s,this.z+p[0]*this.s+p[1]*this.k];
  poly(id:string){return outline(id).p.map(this.loc)}
  holes(id:string){return(outline(id).H??[]).map(h=>h.map(this.loc))}
  parts(id:string){return(outline(id).parts??[]).map(q=>({p:q.p.map(this.loc),h:q.h,m:q.m??0}))}
  /** Blocks walking, and carries the walls down to the ground wherever it falls away along the edge. */
  solid(poly:Pt[],y0=this.y-4,y1=this.y+30){this.c.world.addPoly(poly.map(this.out),y0,y1);const top=Math.min(this.y,y0+4);if(y0>this.y)return;/* Just inside the outline, so it never shares a plane with the wall it closes. */const s=inset(poly,.06),line=s.length>2&&area(s)>0?s:poly;line.forEach((a,i)=>{const b=line[(i+1)%line.length],n=Math.max(1,Math.ceil(Math.hypot(b[0]-a[0],b[1]-a[1])/12)),at=(k:number):Pt=>[lin(a[0],b[0],k/n),lin(a[1],b[1],k/n)],low=(q:Pt)=>{const w=this.out(q);return Math.max(-3,this.c.ground(w[0],w[1]))};
    for(let k=0;k<n;k++){const p=at(k),q=at(k+1),l=Math.min(low(p),low(q));if(l<top-1.5)this.all.wall([p,q],l-1,top+.1,panel,0xa9a69c,[3,1.5,.1,0],{open:true})}})}
  post(x:number,z:number,r:number,h=6){const p=this.out([x,z]);this.c.world.addPost(p[0],p[1],r,this.y-2,this.y+h)}
  /** Blocks walking into a mass from below, and draws nothing: a plinth, a base, the foot of a rock. Whoever stands on top stays free. */
  block(poly:Pt[],y0:number,y1:number){this.c.world.addPoly(poly.map(this.out),y0,y1,false)}
  /** The same for a stair or a ramp that is solid underneath, `w` wide along `line`, with its height at each point: closed at the sides and across, up to just under the tread. */
  under(line:Pt[],w:number,ys:number[]){for(let i=1;i<line.length;i++){const a=line[i-1],b=line[i],l=Math.hypot(b[0]-a[0],b[1]-a[1])||1,n=Math.max(1,Math.ceil(Math.max(l/2,Math.abs(ys[i]-ys[i-1])/.3))),ox=-(b[1]-a[1])/l*w/2,oz=(b[0]-a[0])/l*w/2,at=(k:number,e:number):Pt=>this.out([lin(a[0],b[0],k/n)+ox*e,lin(a[1],b[1],k/n)+oz*e]),y=(k:number)=>lin(ys[i-1],ys[i],k/n)-.15;
    for(let k=0;k<=n;k++){if(k<n)for(const e of[-1,1])this.c.world.addWall(at(k,e),at(k+1,e),y(k)-9,Math.min(y(k),y(k+1)),false);this.c.world.addWall(at(k,-1),at(k,1),y(k)-9,y(k),false)}}}
  floor(poly:Pt[],y:number){this.c.world.addSurface(poly.map(this.out),y)}
  /** Warm light on the ground around a point. */
  glow(x:number,z:number,r:number,col=0xffd9a8,k=.8){const p=this.out([x,z]);this.c.kit.props.pool(p[0],p[1],r,col,k)}
  tree(k:Parameters<Ctx['kit']['veg']['add']>[0],x:number,z:number,o:Parameters<Ctx['kit']['veg']['add']>[3]={}){const p=this.out([x,z]);this.c.kit.veg.add(k,p[0],p[1],o)}
  text(s:string,o:Parameters<Ctx['kit']['signs']['text']>[1]){const p=this.out([o.x,o.z]);this.c.kit.signs.text(s,{...o,x:p[0],z:p[1],h:o.h+this.h})}
  /** What else belongs to this place and is finished before it, such as what a street puts out by the hour. */ first:()=>(()=>void)[]=()=>[];
  private steps(){return[...this.first(),()=>this.all.flush(),()=>this.near.flush({noMirror:true}),()=>this.far.flush()]}
  done(){for(const f of this.steps())f()}
  /** The same, with pictures in between. */
  async donePaced(){for(const f of this.steps()){f();await breathe()}}
}
/** Moves every side of a ring inwards by d metres (outwards when negative). */
export function inset(poly:Pt[],d:number):Pt[]{const p=area(poly)>0?poly:poly.slice().reverse(),n=p.length;return p.map((q,i)=>{const a=p[(i+n-1)%n],b=p[(i+1)%n],u=[q[0]-a[0],q[1]-a[1]],v=[b[0]-q[0],b[1]-q[1]],lu=Math.hypot(u[0],u[1])||1,lv=Math.hypot(v[0],v[1])||1,m=[-u[1]/lu-v[1]/lv,u[0]/lu+v[0]/lv],l=Math.hypot(m[0],m[1])||1,k=Math.min(2.2,2/l);return[q[0]+m[0]/l*d*k,q[1]+m[1]/l*d*k]})}
/** Even points round a ring, `n` of them, starting at its first corner. */
export function around(poly:Pt[],n:number):{p:Pt;t:Pt;d:number}[]{const L:number[]=[0];for(let i=0;i<poly.length;i++){const a=poly[i],b=poly[(i+1)%poly.length];L.push(L[i]+Math.hypot(b[0]-a[0],b[1]-a[1]))}const T0=L[poly.length],out:{p:Pt;t:Pt;d:number}[]=[];let i=0;for(let k=0;k<n;k++){const d=T0*k/n;while(L[i+1]<d)i++;const a=poly[i],b=poly[(i+1)%poly.length],l=L[i+1]-L[i]||1,f=(d-L[i])/l;out.push({p:[lin(a[0],b[0],f),lin(a[1],b[1],f)] as Pt,t:[(b[0]-a[0])/l,(b[1]-a[1])/l] as Pt,d})}return out}
/** Distance from a point to a ring along a direction: the ring's own radius there. */
export function reach(p:Pt,a:number,poly:Pt[]){const dx=Math.cos(a),dz=Math.sin(a);let best=0;for(let i=0,j=poly.length-1;i<poly.length;j=i++){const A=poly[j],B=poly[i],sx=B[0]-A[0],sz=B[1]-A[1],D=dx*sz-dz*sx;if(Math.abs(D)<1e-9)continue;const t=((A[0]-p[0])*sz-(A[1]-p[1])*sx)/D,u=((A[0]-p[0])*dz-(A[1]-p[1])*dx)/D;if(t>best&&u>=0&&u<=1)best=t}return best}
/** The part of a ring where a*x + b*z >= c. */
export function clip(poly:Pt[],a:number,b:number,c:number):Pt[]{const out:Pt[]=[],f=(p:Pt)=>a*p[0]+b*p[1]-c;for(let i=0;i<poly.length;i++){const p=poly[i],q=poly[(i+1)%poly.length],u=f(p),v=f(q);if(u>=0)out.push(p);if((u>=0)!==(v>=0)){const t=u/(u-v);out.push([lin(p[0],q[0],t),lin(p[1],q[1],t)])}}return out}
/** Drops corners that stand out less than `tol` metres. */
export function simple(poly:Pt[],tol:number):Pt[]{const dp=(l:Pt[]):Pt[]=>{const a=l[0],b=l[l.length-1],L=Math.hypot(b[0]-a[0],b[1]-a[1]);let k=0,m=tol;for(let i=1;i<l.length-1;i++){const d=L<1e-6?Math.hypot(l[i][0]-a[0],l[i][1]-a[1]):Math.abs((b[0]-a[0])*(l[i][1]-a[1])-(b[1]-a[1])*(l[i][0]-a[0]))/L;if(d>m){m=d;k=i}}return k?[...dp(l.slice(0,k+1)).slice(0,-1),...dp(l.slice(k))]:[a,b]};let f=0,d=0;poly.forEach((p,i)=>{const q=Math.hypot(p[0]-poly[0][0],p[1]-poly[0][1]);if(q>d){d=q;f=i}});return[...dp(poly.slice(0,f+1)).slice(0,-1),...dp([...poly.slice(f),poly[0]]).slice(0,-1)]}
