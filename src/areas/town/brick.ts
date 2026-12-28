import * as T from 'three';
import {off,type Sample,type Site,type V3} from './kit';import {uniforms} from '../../core/env';
/* Red-brown clay pavers in herringbone, as Pagoda Street, Trengganu Street and Campbell Lane are laid: bricks of 21 by 10 cm at 45 degrees to the
   street, each its own shade, joints dark with dirt, a trodden middle and damp patches. Read off photos of 06:55, 19:19 and 20:13. Placed by world
   position, so two strips that meet share one pattern. Pane: the direction of the bricks (cosine, sine), how worn, and nothing. */
export const herring=new T.MeshStandardMaterial({vertexColors:true,roughness:.86,/* Over the lane lines the road map would paint here: these streets are for walking. */polygonOffset:true,polygonOffsetFactor:-3,polygonOffsetUnits:-6});herring.name='herring';herring.userData.pane=true;
herring.onBeforeCompile=s=>{s.uniforms.uWet=uniforms.uWet;s.vertexShader=s.vertexShader.replace('#include <common>','#include <common>\nattribute vec4 pane;varying vec4 vP;varying vec3 vW;').replace('#include <project_vertex>','#include <project_vertex>\nvW=(modelMatrix*vec4(transformed,1.)).xyz;vP=pane;');
  s.fragmentShader=s.fragmentShader.replace('#include <common>',`#include <common>
varying vec4 vP;varying vec3 vW;uniform float uWet;float hb_=1.;
float bh(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
float bn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(bh(i),bh(i+vec2(1,0)),f.x),mix(bh(i+vec2(0,1)),bh(i+vec2(1,1)),f.x),f.y);}`)
  .replace('#include <color_fragment>',`#include <color_fragment>
{vec2 a=normalize(vP.xy),p=vec2(dot(vW.xz,a),dot(vW.xz,vec2(-a.y,a.x)))/.105;float w=max(fwidth(p.x),fwidth(p.y));vec2 c=floor(p),f=fract(p);float k=mod(c.x-c.y,4.);
// Two cells make a brick: 0 and 1 lie across, 2 and 3 stand up.
bool lie=k<1.5;vec2 id=lie?vec2(c.x-k,c.y):vec2(c.x,c.y-(k<2.5?1.:0.));vec2 b=lie?vec2(k+f.x,f.y):vec2(f.x,(k<2.5?1.:0.)+f.y),z=lie?vec2(2.,1.):vec2(1.,2.);vec2 e=min(b,z-b);float d=min(e.x,e.y),near=1.-smoothstep(.25,1.1,w);
float t=bh(id+.5),big=bn(vW.xz*.45),mid=bn(vW.xz*1.9+7.);vec3 col=mix(vec3(1.),t<.30?vec3(.70,.66,.68):t<.62?vec3(1.06,.95,.90):t<.88?vec3(1.18,1.10,1.05):vec3(.88,.92,.98),near*.8+.1);
col*=mix(1.,.45,near*(1.-smoothstep(.05,.10+w,d)));col*=.74+.34*big+.16*(mid-.5);col=mix(col,vec3(dot(col,vec3(.33))),.22*smoothstep(.5,.9,mid));// Chewing gum and drips.
float g=step(.985,bh(floor(vW.xz*5.)))*(1.-smoothstep(.05,.09,length(fract(vW.xz*5.)-.5)*.2))*near;col*=1.-.4*g;hb_=big*.6+mid*.4;diffuseColor.rgb*=col;}`)
  .replace('#include <roughnessmap_fragment>','#include <roughnessmap_fragment>\nroughnessFactor=mix(roughnessFactor-.22*smoothstep(.52,.8,hb_),.28,uWet*.8);')};herring.customProgramCacheKey=()=>'sg-herring';
/** Lays bricks from wall to wall along a street, with a granite channel down each side, `edge` in from the wall. */
export function bricks(s:Site,L:Sample[],from:number,to:number,o:{edge?:number;col?:number;lift?:number;max?:number}={}){const E=o.edge??2.1,B=o.col??0x6e564b,up=o.lift??.04,M=o.max??9,G=0x85827c;
  for(let i=Math.max(0,from);i<Math.min(L.length-1,to);i++){/* Where the street opens at a crossing, only its own width is laid. */const a=L[i],b=L[i+1],W=(k:5|6)=>{const m=Math.min(a[k],b[k]);return m>M?M*.55:m},l=W(5),r=W(6);if(l<1.6||r<1.6)continue;const h=a[2]+Math.PI/4,pane:[number,number,number,number]=[Math.cos(h),Math.sin(h),0,0],P=(q:Sample,u:number,y=up):V3=>{const p=off(q,u);return[p[0]-s.x,s.c.ground(p[0],p[1])+y,p[1]-s.z]};
    const lay=(u:number,v:number,col:number,y=up)=>s.all.quad(P(a,u,y),P(a,v,y),P(b,v,y),P(b,u,y),herring,col,pane),x0=-l+.05,x1=r-.05,n=Math.max(2,Math.round((x1-x0)/2.2));for(let k=0;k<n;k++)lay(x0+(x1-x0)*k/n,x0+(x1-x0)*(k+1)/n,B);
    for(const e of[-1,1]){const w=Math.max(a[e<0?5:6],b[e<0?5:6]);if(w<E+1.4||w>6.6||Math.abs(a[e<0?5:6]-b[e<0?5:6])>.6)continue;const u=e<0?-l+E:r-E;s.all.quad(P(a,u-.15,up+.006),P(a,u+.15,up+.006),P(b,u+.15,up+.006),P(b,u-.15,up+.006),'granite',G)}}}
