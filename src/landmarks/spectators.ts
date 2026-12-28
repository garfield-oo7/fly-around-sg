import * as T from 'three';
import {uniforms} from '../core/env';
import {lin,type Site,type V3} from './util';

// One small, seated figure. Every row has its own tangent and faces the
// pitch, including on the tight bends behind the goals.
function supporter(distant=false){
  const p:number[]=[],parts:number[]=[],ix:number[]=[];
  function vertex(x:number,y:number,z:number,part:number,light:number){
    p.push(x,y,z);parts.push(part,light);
    return parts.length/2-1
  }
  function strip(a:number,b:number,c:number,d:number){
    ix.push(a,b,c,c,b,d)
  }
  function geometry(){
    const g=new T.InstancedBufferGeometry();
    g.setAttribute('position',new T.Float32BufferAttribute(p,3));
    g.setAttribute('part',new T.Float32BufferAttribute(parts,2));
    g.setIndex(ix);g.computeVertexNormals();
    return g
  }
  if(distant){
    // A folded shirt silhouette with depth, even looking straight down.
    const left=vertex(-.23,.85,-.2,0,.93),right=vertex(.23,.93,.075,0,.93);
    const foot=vertex(0,0,.29,4,.72),head=vertex(0,1.23,-.16,2,.96);
    ix.push(left,right,head,left,foot,right);
    return geometry()
  }
  // Shirt, with a narrow waist and sloping shoulders.
  function torso(y:number,w:number,z:number,h:number){
    return [vertex(-w,y,z,0,h),vertex(w,y,z,0,h),vertex(w,y,-z,0,h*.73),vertex(-w,y,-z,0,h*.73)]
  }
  const waist=torso(.43,.151,.12,.7),shoulders=torso(.97,.193,.084,.98);
  for(let j=0;j<4;j++){
    const k=(j+1)%4;strip(waist[j],waist[k],shoulders[j],shoulders[k])
  }
  strip(shoulders[0],shoulders[1],shoulders[3],shoulders[2]);
  // Face, temples and hair. The two colours meet at the brow.
  const chin=vertex(0,.94,.036,1,.6),hair=vertex(0,1.265,0,2,1);
  const brow=[vertex(-.112,1.155,-.057,1,.82),vertex(0,1.17,.142,1,1.12),
    vertex(.112,1.155,-.057,2,.84)];
  for(let j=0;j<3;j++)ix.push(chin,brow[j],brow[(j+1)%3],hair,brow[(j+1)%3],brow[j]);
  // The seat support stays on the tread while the shoulders rise.
  strip(vertex(-.072,0,0,5,.61),vertex(.072,0,0,5,.61),
    vertex(-.135,.43,.12,5,.81),vertex(.135,.43,.12,5,.81));
  for(const d of [-1,1]){
    // Forearms lift in little waves while the fans stay seated.
    strip(vertex(d*.121,.88,0,0,.76),vertex(d*.198,.94,0,0,.99),
      vertex(d*.16,1.29,.32,3,.86),vertex(d*.22,1.32,.28,3,1));
    const knee=vertex(d*.094,.49,.36,4,.8);
    ix.push(vertex(d*.154,.52,0,4,.76),vertex(d*.019,.48,0,4,.55),knee);
    ix.push(knee,vertex(d*.105,0,.25,4,.7),vertex(d*.035,0,.29,4,.4))
  }
  return geometry()
}

const clothes=new T.MeshStandardMaterial({side:T.DoubleSide,roughness:.94});
clothes.name='stadium-supporters';
clothes.onBeforeCompile=sh=>{
  Object.assign(sh.uniforms,uniforms);
  sh.vertexShader=sh.vertexShader.replace('#include <common>',`#include <common>
    attribute vec2 part;
    attribute vec4 place,outfit;
    attribute vec2 rowDir;
    varying vec3 vShirt;
    uniform float uTime,uNight;`)
    .replace('#include <begin_vertex>',`
    float phase=place.w*41.;
    float wave=sin(place.x*.31+place.z*.18-uTime*2.);
    float cheer=smoothstep(.64,.92,wave+.23*sin(phase));
    vec3 body=position;
    if(part.x==3.)body.y-=.59*(1.-cheer);
    if(part.x<4.){
      float lift=max(0.,body.y-.43);
      body.y+=lift*(-.08+.16*fract(phase)+cheer*.31);
      body.x+=.024*sin(uTime*2.5+phase)*lift;
    }
    vec2 offset=rowDir*body.x+vec2(-rowDir.y,rowDir.x)*body.z;
    vec3 transformed=place.xyz+vec3(offset.x,body.y,offset.y);
    vec3 skin=mix(vec3(.22,.082,.034),vec3(.93,.6,.41),outfit.w);
    vec3 colour=part.x<.5?outfit.rgb:part.x==2.?vec3(.038,.023,.017):part.x>=4.?vec3(.035,.049,.082):skin;
    vShirt=colour*part.y*mix(.4,.64,uNight)*(.81+.37*fract(phase*2.7));`);
  sh.fragmentShader=sh.fragmentShader.replace('#include <common>','#include <common>\nvarying vec3 vShirt;')
    .replace('#include <color_fragment>','diffuseColor.rgb=vShirt;')
    .replace('#include <emissivemap_fragment>','totalEmissiveRadiance+=vShirt*.82;')
};
clothes.customProgramCacheKey=()=>'stadium-supporters-2';

const shirts=[0xc42330,0xda1527,0xd41b2c,0xee4249,0xa41725,0xf6eada,0xfdf8f4,0x174477,0x16344b,0x56666c,0xfcc643,0x079784].map(c=>new T.Color(c));
export class Spectators{
  private place:number[]=[];
  private tangent:number[]=[];
  private outfit:number[]=[];
  private rand:()=>number;
  constructor(private site:Site){this.rand=site.c.rand(55000)}
  fill(a:V3,b:V3,c:V3,d:V3,tier:number){
    const dx=b[0]-a[0],dz=b[2]-a[2],len=Math.hypot(dx,dz),n=Math.round(len/.57);
    const r=this.rand,block=r();
    for(let j=0;j<n;j++){
      if(r()<.24+tier*.09+block*.24)continue;
      const u=(j+.4+r()*.2)/n;
      const x=lin(lin(a[0],b[0],u),lin(c[0],d[0],u),.6),z=lin(lin(a[2],b[2],u),lin(c[2],d[2],u),.6);
      this.place.push(x,a[1],z,r());
      this.tangent.push(dx/len,dz/len);
      const k=r()<.48?Math.floor(r()*5):Math.floor(r()*shirts.length);
      const shirt=shirts[k];
      this.outfit.push(shirt.r,shirt.g,shirt.b,r())
    }
  }
  finish(){
    const count=this.place.length/4,order=Uint32Array.from({length:count},(_,i)=>i);
    // Change scattered seats, never a whole row at once.
    for(let i=count-1;i>0;i--){
      const j=Math.floor(this.rand()*(i+1)),a=order[i];
      order[i]=order[j];order[j]=a
    }
    const crowd=(g:T.InstancedBufferGeometry)=>{
      function attribute(values:number[],size:number){
        const data=new Float32Array(values.length);
        for(let i=0;i<count;i++)for(let k=0;k<size;k++)data[i*size+k]=values[order[i]*size+k];
        return new T.InstancedBufferAttribute(data,size)
      }
      g.instanceCount=count;
      g.setAttribute('place',attribute(this.place,4));
      g.setAttribute('rowDir',attribute(this.tangent,2));
      g.setAttribute('outfit',attribute(this.outfit,4));
      g.boundingSphere=new T.Sphere(new T.Vector3(0,22,0),123);
      const mesh=new T.Mesh(g,clothes);
      mesh.name='National Stadium crowd';
      mesh.matrixAutoUpdate=false;
      // The source geometry is at the pitch origin. Only the shader places fans.
      mesh.raycast=()=>{};
      return mesh
    };
    const close=crowd(supporter());
    order.reverse();
    const far=crowd(supporter(true));
    this.site.all.root.add(crowdLevels(close,far,count))
  }
}

type Crowd=T.Mesh<T.InstancedBufferGeometry,T.MeshStandardMaterial>;
function crowdLevels(close:Crowd,far:Crowd,count:number){
  // The two draws read opposite ends of one seat order. Only the counts
  // change per frame. The stands switch to smooth terraces at 680 m.
  const lod=new T.LOD();
  lod.userData.noMirror=true;
  lod.transition=true;
  lod.addLevel(close,0).addLevel(far,320,140/320).addLevel(new T.Group(),1350,1/3);
  lod.update=camera=>{
    T.LOD.prototype.update.call(lod,camera);
    const level=lod.getCurrentLevel(),changed=Math.round(lod.getTransitionProgress()*count);
    close.geometry.instanceCount=level===0?count-changed:0;
    far.geometry.instanceCount=level===0?changed:level===1?count-changed:0
  };
  return lod
}
