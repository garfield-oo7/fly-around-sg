import * as T from 'three';
import {uniforms} from '../../core/env';
/* What years of work leave on a yard: lane paint worn by tyres, rubber in the wheel tracks, oil, repaired slabs and the concrete beams the
   gantries run on. Flat pieces of one mesh per port, each given by place, heading, width and length. Edges are worked out in the shader, so
   a line 15 cm wide stays a clean line from the ground and thins out from the air instead of flickering. */
export const enum Mark{Patch,Beam,Track,Oil,Slots,Hatch,Line,Dash,Arrow}
const PAINT:Record<string,number>={white:0,yellow:1};
interface Group{mesh:T.Mesh;x:number;z:number;r:number;cur:number}
export class Decals{
  group=new T.Group();private list:number[][][]=[];private at:[number,number][]=[];private groups:Group[]=[];private mat:T.MeshStandardMaterial;
  constructor(private height:(x:number,z:number)=>number){this.group.name='yard-marks';
    const m=this.mat=new T.MeshStandardMaterial({color:0xffffff,transparent:true,depthWrite:false,roughness:.85});m.name='yard-marks';m.customProgramCacheKey=()=>'sg-yard-marks';m.onBeforeCompile=s=>{Object.assign(s.uniforms,uniforms);
      s.vertexShader=s.vertexShader.replace('#include <common>',`#include <common>
        attribute vec4 iA,iB;attribute vec2 iC;varying vec2 vQ;varying vec4 vK;varying vec3 vP;`).replace('#include <begin_vertex>',`vec3 transformed;{float t=position.z+.5,d0=length(cameraPosition-iA.xyz),fat=iB.z>=6.?d0*.0016:0.;vQ=vec2(position.x*(iB.x+2.*fat),position.z*iB.y);vK=iB;float s=sin(iA.w),c=cos(iA.w);
          vec3 w=vec3(iA.x+c*vQ.x-s*vQ.y,mix(iC.x,iC.y,t),iA.z+s*vQ.x+c*vQ.y),v=cameraPosition-w;float d=length(v);transformed=w+v/d*min(d*.0032+.05+.012*iB.z,d*.3);vP=w;}`);
      s.fragmentShader=s.fragmentShader.replace('#include <common>',`#include <common>
        varying vec2 vQ;varying vec4 vK;varying vec3 vP;
        float dh(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
        float dn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(dh(i),dh(i+vec2(1,0)),f.x),mix(dh(i+vec2(0,1)),dh(i+vec2(1,1)),f.x),f.y);}
        /* share of the pixel a band |x|<h covers */float band(float x,float h,float p){return clamp((h-abs(x))/p+.5,0.,1.)*min(1.,2.*h/p);}`)
      .replace('#include <color_fragment>',`{float k=floor(vK.z+.5),sd=vK.w;vec2 q=vQ,px=max(fwidth(q),vec2(1e-4));vec2 p=vP.xz;float dst=length(vP-cameraPosition),wear=dn(p*.9)*.55+dn(p*4.3)*.3+dn(p*.13)*.35;vec3 c=vec3(.5);float a=0.;
        float yel=step(.5,mod(sd,2.));vec3 paint=mix(vec3(.62,.61,.57),vec3(.58,.40,.075),yel);float chip=smoothstep(.98,.52,wear);
        if(k==0.){/* slab cut out and poured again */float e=min(vK.x*.5-abs(q.x),vK.y*.5-abs(q.y));c=mix(vec3(.15,.148,.142),vec3(.34,.33,.305),fract(sd*.37))*(.82+.36*dn(p*.5+sd));a=.62*smoothstep(0.,max(px.x,.05),e);c*=mix(.55,1.,smoothstep(.04,.04+max(px.x,.10),e));}
        else if(k==1.){float e=vK.x*.5-abs(q.x);c=vec3(.40,.39,.36)*(.78+.4*dn(p*vec2(.7,.7)));float j=abs(fract(q.y/6.)-.5)*6.;c*=1.-.5*smoothstep(2.93,2.97,j)*(1.-smoothstep(.1,.5,px.y));/* two rubbed bands where the tyres stand */c=mix(c,vec3(.055,.054,.052),(.70*exp(-pow((abs(q.x)-.42)/.24,2.)))*smoothstep(.2,.65,dn(vec2(q.x*2.,q.y*.11)+sd)));a=.95*smoothstep(0.,max(px.x,.03),e);}
        else if(k==2.){float u=q.x/(vK.x*.5);float t=exp(-pow((abs(q.x)-.95)/.42,2.))+.55*exp(-pow((abs(q.x+.5*sin(q.y*.05+sd))-1.05)/.30,2.));c=vec3(.038,.037,.036);a=min(.62,t*.62)*smoothstep(.12,.72,dn(vec2(q.x*.7+sd,q.y*.06)))*(.7+.6*dn(p*1.3))*smoothstep(1.,.75,abs(u))*smoothstep(.5,.40,abs(q.y/vK.y));}
        else if(k==3.){vec2 u=q/vec2(vK.x,vK.y)*2.;float r=length(u)+(dn(p*.7+sd)-.5)*1.1+(dn(p*2.6)-.5)*.35;c=mix(vec3(.030,.028,.026),vec3(.075,.068,.06),smoothstep(.1,.8,r));a=.72*smoothstep(.92,.25,r);}
        else if(k==4.){/* ground slots, seen where nothing stands */vec2 g=vec2(q.x/2.6,q.y/6.3);vec2 e=abs(fract(g+.5)-.5)*vec2(2.6,6.3);float l=max(band(e.x,.05,px.x),band(e.y,.05,px.y));c=paint;a=.55*l*chip;}
        else if(k==5.){float e=min(vK.x*.5-abs(q.x),vK.y*.5-abs(q.y));float st=abs(fract((q.x+q.y)/2.4)-.5)*2.4;float l=max(band(st-1.2,.32,px.x+px.y),band(e-.1,.1,max(px.x,px.y)));c=paint;a=.8*l*chip*step(0.,e);}
        else if(k<=7.){float l=band(q.x,vK.x*.5,px.x);if(k==7.)l*=mix(smoothstep(.25-px.y/6.,.25+px.y/6.,abs(fract(q.y/6.)-.5)),.5,smoothstep(1.5,5.,px.y));c=paint;a=.92*l*chip;}
        else{/* arrow, head to -z */vec2 u=q/vec2(vK.x,vK.y);float sh=max(band(u.x,.11,px.x/vK.x)*step(-.12,u.y)*step(u.y,.5),step(u.y,-.10)*clamp(((u.y+.5)*1.25-abs(u.x))/(px.x/vK.x)+.5,0.,1.)*step(-.5,u.y));c=paint;a=.9*sh*chip;}
        a*=1.-smoothstep(2200.,3400.,dst);if(a<.004)discard;diffuseColor=vec4(c,a);}`).replace('#include <roughnessmap_fragment>','float roughnessFactor=mix(.85,.45,step(2.5,vK.z)*step(vK.z,3.5));')}}
  /** Starts a port. What is added after belongs to it. */
  begin(x:number,z:number){this.at.push([x,z]);this.list.push([])}
  /** One flat piece `w` across and `l` along its heading. Long ones are cut so they follow the ground. */
  add(kind:Mark,x:number,z:number,h:number,w:number,l:number,seed=0){const n=Math.max(1,Math.ceil(l/28)),s=Math.sin(h),c=Math.cos(h);for(let k=0;k<n;k++){const v=(k+.5)/n*l-l/2;this.list[this.list.length-1].push([kind,x-s*v,z+c*v,h,w,l/n+(kind===Mark.Dash||kind===Mark.Slots?0:.02),seed])}}
  line(x:number,z:number,h:number,w:number,l:number,colour:'white'|'yellow'='white',dash=false){this.add(dash?Mark.Dash:Mark.Line,x,z,h,w,l,PAINT[colour])}
  *bake(){for(let g=0;g<this.list.length;g++){const L=this.list[g].sort((a,b)=>a[0]-b[0]),n=L.length;if(!n)continue;const A=new Float32Array(n*4),B=new Float32Array(n*4),C=new Float32Array(n*2);let r=0;const[cx,cz]=this.at[g];
      for(let i=0;i<n;i++){const[k,x,z,h,w,l,sd]=L[i],s=Math.sin(h),c=Math.cos(h),y0=this.height(x+s*l/2,z-c*l/2)+.03,y1=this.height(x-s*l/2,z+c*l/2)+.03;A.set([x,(y0+y1)/2,z,h],i*4);B.set([w,l,k,sd],i*4);C.set([y0,y1],i*2);r=Math.max(r,Math.hypot(x-cx,z-cz)+l);if(i%4000===3999)yield}
      const q=new T.InstancedBufferGeometry();q.setAttribute('position',new T.Float32BufferAttribute([-.5,0,-.5,-.5,0,.5,.5,0,.5,.5,0,-.5],3));q.setAttribute('normal',new T.Float32BufferAttribute([0,1,0,0,1,0,0,1,0,0,1,0],3));q.setIndex([0,1,2,0,2,3]);q.setAttribute('iA',new T.InstancedBufferAttribute(A,4));q.setAttribute('iB',new T.InstancedBufferAttribute(B,4));q.setAttribute('iC',new T.InstancedBufferAttribute(C,2).setUsage(T.DynamicDrawUsage));q.instanceCount=n;q.boundingSphere=new T.Sphere(new T.Vector3(cx,5,cz),r);
      const m=new T.Mesh(q,this.mat);m.name='yard-marks';m.receiveShadow=true;m.renderOrder=1;m.matrixAutoUpdate=false;m.visible=false;this.group.add(m);this.groups.push({mesh:m,x:cx,z:cz,r,cur:0});yield}this.list=[]}
  /** Shows the ports near the eye, and lets their marks settle on the finer ground of tiles as it arrives. */
  update(cam:T.Vector3){for(const g of this.groups){const d=Math.max(0,Math.hypot(g.x-cam.x,g.z-cam.z)-g.r),on=g.mesh.visible=Math.hypot(d,cam.y)<3300;if(!on||Math.hypot(d,cam.y)>1500)continue;const q=g.mesh.geometry as T.InstancedBufferGeometry,A=q.attributes.iA.array as Float32Array,B=q.attributes.iB.array as Float32Array,at=q.attributes.iC as T.InstancedBufferAttribute,C=at.array as Float32Array,n=q.instanceCount;let ch=false;const e=Math.min(n,g.cur+260);
      for(let i=g.cur;i<e;i++){const x=A[i*4],z=A[i*4+2],s=Math.sin(A[i*4+3])*B[i*4+1]/2,c=Math.cos(A[i*4+3])*B[i*4+1]/2,y0=this.height(x+s,z-c)+.03,y1=this.height(x-s,z+c)+.03;if(Math.abs(y0-C[i*2])+Math.abs(y1-C[i*2+1])>.02){C[i*2]=y0;C[i*2+1]=y1;ch=true}}
      if(ch){at.addUpdateRange(g.cur*2,(e-g.cur)*2);at.needsUpdate=true}g.cur=e>=n?0:e}}
}
