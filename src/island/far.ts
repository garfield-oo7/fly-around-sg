import {tengahHeight} from './tengah';
import {letGo} from '../core/card';import * as T from 'three';
import type {TerrainData} from '../core/types';import type {Index} from './format';import {unzip,ring} from './format';import {TILE} from './windows';import {clamp} from '../core/geo';import {pic} from '../core/level';import {calm} from '../core/calm';import {spent} from '../core/boot';import type {FarChunk} from './blocks';import {uniforms} from '../core/env';import {baseUniforms} from '../core/ground';import {NIGHT_GLSL} from '../kit/night';
/* Beyond the streamed tiles: the island's true relief, painted with its land cover. Where a full tile is loaded this steps aside,
   told by a small picture with one dot per tile. Far buildings come from far.bin through far-buildings.ts. */
const MW=160,MH=96;
export class Far{group=new T.Group();private data=new Uint8Array(MW*MH);private tex=new T.DataTexture(this.data,MW,MH,T.RedFormat);private i0=0;private j0=0;uni!:{uMask:{value:T.Texture};uMaskB:{value:T.Vector4}};
  /** Filled in by `load`; the surfaces are there from the start, so their shaders can be built while the map loads. */ readonly ground:T.MeshStandardMaterial;readonly walls:T.MeshStandardMaterial;
  constructor(){this.tex.magFilter=this.tex.minFilter=T.NearestFilter;this.tex.needsUpdate=true;this.uni={uMask:{value:this.tex},uMaskB:{value:new T.Vector4()}};this.ground=this.groundMat();this.walls=this.wallsMat()}
  async load(root:string,ix:Index,t:TerrainData,skip:Set<string>){await this.init(root,ix,t,skip);return this}
  private async init(root:string,ix:Index,t:TerrainData,skip:Set<string>){this.i0=Math.floor(t.x0/TILE);this.j0=Math.floor(t.z0/TILE);this.uni.uMaskB.value.set(this.i0*TILE,this.j0*TILE,1/(MW*TILE),1/(MH*TILE));
    const img=await calm.then(()=>fetch(pic('/island/base.webp'))).then(r=>r.ok&&/image/.test(r.headers.get('content-type')??'')?r.blob():null).then(b=>b?createImageBitmap(b,{premultiplyAlpha:'none',colorSpaceConversion:'none'}):null).catch(()=>null);const map=img?new T.Texture(img):null;if(map){map.flipY=false;map.colorSpace=T.SRGBColorSpace;map.anisotropy=8;map.needsUpdate=true;map.generateMipmaps=true;map.minFilter=T.LinearMipmapLinearFilter;spent(map);baseUniforms.uBase.value=map;baseUniforms.uBaseB.value.set(t.x0,t.z0,1/((t.nx-1)*t.cell),1/((t.nz-1)*t.cell))}
    const S=4,nx=Math.floor((t.nx-1)/S)+1,nz=Math.floor((t.nz-1)/S)+1,P=new Float32Array(nx*nz*3),U=new Float32Array(nx*nz*2),I:number[]=[];const land=(k:number)=>t.heights[k]>.4;for(let j=0;j<nz;j++)for(let i=0;i<nx;i++){const o=j*nx+i,a=Math.min(t.nx-1,i*S),b=Math.min(t.nz-1,j*S);P[o*3]=t.x0+a*t.cell;P[o*3+2]=t.z0+b*t.cell;P[o*3+1]=tengahHeight(P[o*3],P[o*3+2],t.heights[b*t.nx+a])-1.2;U[o*2]=a/(t.nx-1);U[o*2+1]=b/(t.nz-1);
      if(i<nx-1&&j<nz-1){let any=false;for(let y=0;y<=S&&!any;y++)for(let x=0;x<=S&&!any;x++)if(land(Math.min(t.nz-1,b+y)*t.nx+Math.min(t.nx-1,a+x)))any=true;if(any)I.push(o,o+nx,o+1,o+1,o+nx,o+nx+1)}}
    const g=new T.BufferGeometry();g.setAttribute('position',new T.BufferAttribute(P,3));g.setAttribute('uv',new T.BufferAttribute(U,2));g.setIndex(I);g.computeVertexNormals();
    const m=this.ground;if(map)m.map=map;else{m.map=null;m.color.set(0x59714a);m.alphaTest=0;m.needsUpdate=true}
    const o=new T.Mesh(g,m);o.name='far-ground';o.frustumCulled=false;this.group.add(o);void ix;void skip;void ring;void unzip;void clamp}
  private groundMat(){const blank=new T.DataTexture(new Uint8Array([128,128,128,255]),1,1);blank.colorSpace=T.SRGBColorSpace;blank.needsUpdate=true;
    const m=new T.MeshStandardMaterial({color:0xffffff,map:blank,roughness:.95,alphaTest:.4});m.name='far-ground';m.defines={...m.defines,SG_FAR:''};m.onBeforeCompile=s=>{Object.assign(s.uniforms,uniforms,this.uni);s.vertexShader=s.vertexShader.replace('#include <common>','#include <common>\nvarying vec2 wq;').replace('#include <project_vertex>','#include <project_vertex>\nwq=(modelMatrix*vec4(transformed,1.)).xz;');s.fragmentShader=s.fragmentShader.replace('#include <common>','#include <common>\nvarying vec2 wq;uniform sampler2D uMask;uniform vec4 uMaskB;uniform float uNight;').replace('#include <color_fragment>','#include <color_fragment>\nif(texture2D(uMask,(wq-uMaskB.xy)*uMaskB.zw).r>.5)discard;\ndiffuseColor.rgb*=1.-.6*uNight;')};m.customProgramCacheKey=()=>'sg-far';
    return m}
  /** Tall buildings beyond the tiles, one mesh per 4 km square. */
  private wallsMat(){const m=new T.MeshStandardMaterial({roughness:.8,vertexColors:true});m.name='far-blocks';m.defines={...m.defines,SG_FAR:''};m.customProgramCacheKey=()=>'sg-far-blocks20';m.onBeforeCompile=s=>{Object.assign(s.uniforms,uniforms,this.uni,baseUniforms);
      s.vertexShader=s.vertexShader.replace('#include <common>','#include <common>\nattribute vec4 aT;attribute float aH;varying vec3 bw,bn;varying vec4 bf;varying vec2 bc;uniform sampler2D uMask;').replace('#include <project_vertex>',`#include <project_vertex>
        bw=(modelMatrix*vec4(transformed,1.)).xyz;bn=normal;bf=vec4(floor(aT.w*255.+.5)*.5,aH*254.,floor(color.a*255.+.5),aT.z);int q=gl_VertexID&3;bc=vec2(q==1||q==2?1.:0.,q>1?1.:0.);if(texture2D(uMask,(floor(aT.xy*255.+.5)+.5)/vec2(${MW}.,${MH}.)).r>.5)gl_Position=vec4(2.,2.,2.,1.);`);
      s.fragmentShader=s.fragmentShader.replace('#include <common>',`#include <common>
        varying vec3 bw,bn;varying vec4 bf;varying vec2 bc;uniform sampler2D uBase;uniform vec4 uBaseB;uniform vec3 uSun;uniform float uNight;${NIGHT_GLSL}
        float fh(vec3 p){p=fract(p*.1031);p+=dot(p,p.zyx+31.32);return fract((p.x+p.y)*p.z);}
        // How much of a pixel falls between a and b of each unit cell. Exact, so stripes fade to their average and never shimmer.
        float cvr(float x,float a,float b,float w){w=max(w,1e-3);float p=x-.5*w,q=x+.5*w,d=b-a;return clamp((floor(q)*d+clamp(fract(q)-a,0.,d)-floor(p)*d-clamp(fract(p)-a,0.,d))/w,0.,1.);}`)
        .replace('#include <color_fragment>',`vec3 fe=vec3(0.);float st=floor(bf.z+.5)-8.,bs=bf.w;
          if(st<-7.5){vec4 b=texture2D(uBase,(bw.xz-uBaseB.xy)*uBaseB.zw);vec3 rc=pow(vColor.rgb,vec3(2.2));diffuseColor.rgb=rc.r+rc.g+rc.b>.004?mix(max(rc,vec3(.075))/* the blackest real roof is weathered grey */*(.88+.24*bs),b.rgb*1.15,b.a*.1):mix(vec3(.3,.29,.27)*(.7+.6*bs),b.rgb*1.15,b.a*.7);
            vec2 rf=fwidth(bw.xz);diffuseColor.rgb*=1.+(fh(floor(vec3(bw.x/5.,bs*9.,bw.z/5.)))-.5)*.5*(1.-smoothstep(1.5,5.,max(rf.x,rf.y)));}
          else{float L=bf.x,H=bf.y,u=bc.x*L,y=bc.y*H,h1=fract(bs*17.3),h2_=fract(bs*41.7),h3=fract(bs*73.1);vec2 fw=vec2(fwidth(u),fwidth(y))+1e-3;vec3 W=max(pow(vColor.rgb,vec3(2.2)),vec3(.075)),G=vec3(.035,.045,.052);/* As bleached as the near walls: see aged() in kit/buildings.ts. */{float m=max(W.r,max(W.g,W.b)),k=smoothstep(.45,.97,(m-min(W.r,min(W.g,W.b)))/max(m,.004));W=mix(W,vec3(m*.5+dot(W,vec3(.3,.6,.1))*.5),k*.17)*(1.-.12*k);}float bay=3.,fl=4.;vec4 o=vec4(.26,.74,.26,.80);bool home=st>8.5&&st<12.5;if(home){G=vec3(.13,.14,.14);W=min(W*1.25,vec3(.92));}
            if(st<.5){bay=1.5;o=vec4(.03,.97,.0,.78);G=h1<.35?vec3(.075,.125,.165):h1<.55?vec3(.07,.115,.105):h1<.8?vec3(.16,.20,.22):vec3(.04,.05,.06);W*=h2_<.5?.8:.35;}else if(st<1.5)o=vec4(.13,.87,.20,.86);else if(st<2.5)o=vec4(-.01,1.01,.34,.86);else if(st<3.5&&H>30.)o=vec4(.17,.83,.22,.82);
            else if(st>6.5&&st<7.5){bay=1.8;o=vec4(.18,.84,.05,.94);G=vec3(.05,.075,.09);}else if(st>8.5&&st<10.5){bay=3.25;fl=2.8;o=vec4(.13,.87,.32,.84);}else if(st>10.5&&st<11.5){fl=2.8;o=vec4(.18,.82,.34,.84);}else if(st>11.5&&st<12.5){bay=3.8;fl=3.1;o=vec4(.06,.94,.14,.88);}
            float w=st>12.5?0.:L<3.5?.0:cvr(u/bay,o.x,o.y,fw.x/bay)*cvr(y/fl,o.z,o.w,fw.y/fl);vec3 c=mix(W,G,w);
            if(home){float side=step(st,9.5);c=mix(c,mix(W,G*1.4,cvr(y/fl,.38,.94,fw.y/fl)),side*.85);
              // Stair and service slots, and the balconies of a condominium, as upright shadows.
              float P=st>11.5?7.6:10.+4.*h1,wd=st>11.5?.42:2.3/P;c*=1.-(st>11.5?.46:.62)*cvr(u/P+h2_,0.,wd,fw.x/P)*step(9.,L);c*=mix(.42,1.,smoothstep(2.,5.5+fw.y,y-3.));}
            else if(st<7.5&&H>40.){float per=11.+floor(h1*11.),g=8.4;c*=1.-.72*cvr(y/(fl*per)+h2_,0.,1./per,fw.y/(fl*per));if(h3<.5)c=mix(c,W,cvr(u/g,0.,st<.5?.05:.2,fw.x/g));if(st>.5&&st<3.5&&L>18.)c=mix(c,W,step(min(u,L-u),3.)*step(h1,.5));c*=mix(.55,1.,smoothstep(3.,8.+fw.y,y));}
            else if(st>19.5)c=W*(st>27.5?.55:.9);
            // Whole floors and stretches of a block differ a little, as tenants and repainting make them.
            float tz=fh(floor(vec3(u/14.,y/9.,bs*31.)));c*=1.+(tz-.5)*.30*(1.-smoothstep(3.,9.,max(fw.x,fw.y)));diffuseColor.rgb=c;
            // Night, by the rules of the near walls (kit/night.ts), as the mean of what a pixel holds. .45 is what frames, curtains and grilles let through.
            if(uNight>.001&&st<19.5){float pt=nPatch(vec2(L-u,y-7.),bs,fw.x);bool hm=home||st>.5&&st<1.5||st>2.5&&st<5.5&&(st>3.5||H<30.);
              if(hm){float warm=st>11.5||st<7.5?.80:.28,hp=st<7.5?1.:st<9.5?2.:st<10.5?4.:3.;fe=nHomeMean(warm)*uLife.x*(st<7.5?.62:1.)*(1./hp+(1.-1./hp)*N_ROOMS)*.67*.90*N_HOME*(st>7.5?.45:1.)*pt*w*uNight;
                if(st>8.5&&st<9.5)fe+=W*nLamp(bs)*uNight*nOn(bs)*(N_LOW+N_TUBE*.36)*1.08*cvr(y/fl,.38,.94,fw.y/fl)*(1.-.35*w);
                else if(st>9.5&&st<12.5&&L>(st<10.5?8.:20.))fe+=(st<11.5?nLamp(bs)*1.7:vec3(1.,.84,.60))*uNight*nOn(bs)*.50*cvr(u/L,.48,.48+2.2/L,fw.x/L)*cvr(y/fl,.36,.86,fw.y/fl);}
              else if(st<7.5)fe=nOffice(bs)*(min(1.,uLife.y*nBusy(bs))*.9*.63*pt+(st>.5&&st<3.5&&L>20.?.012:0.))*.56*N_OFFICE*w*uNight;
              else if(st<17.5)fe=nOffice(bs)*min(1.,(st>16.5?uLife.z:uLife.y)*.45*nBusy(bs))*.9*.63*.56*N_OFFICE*pt*cvr(u/3.6,.18,.82,fw.x/3.6)*cvr(y/4.,.36,.80,fw.y/4.)*uNight;
              if(st<7.5||st>11.5&&st<12.5)fe+=nCrown(bs,H,H-y,u,fw.y,W,st>7.5);
              if(bw.y>105.&&H-y<max(1.2,fw.y*1.2)&&u<max(1.2,fw.x*1.2)&&L>12.&&bn.x>.1&&bn.z>0.)fe+=vec3(1.,.045,.03)*uNight*nOn(bs)*2.2*min(1.,3.5/max(fw.x,fw.y));
              fe+=diffuseColor.rgb*nGlow(y)*(home&&st<11.5?N_NEAR:vec3(1.));diffuseColor.rgb*=nWall(y);}}
          // Far off, windows melt into walls and haze flattens the rest. Past the ring where tiles swap (2,600 m), tones spread apart again: pale walls paler, glass darker and bluer, the side away from the sun deeper.
          {float hi_=smoothstep(500.,2600.,cameraPosition.y);/* that is a view across; looking down from high up, sunlit roofs keep their true tone */float far=smoothstep(2750.,4300.,length(bw.xz-cameraPosition.xz))*(1.-uNight)*(1.-.85*hi_);vec3 c=diffuseColor.rgb;float l=max(dot(c,vec3(.3,.6,.1)),.01);c*=mix(1.,clamp(pow(l/.17,.55),.45,1.5),far);if(st>-7.5&&st<.5)c*=mix(vec3(1.),vec3(.72,.95,1.22),far);
            c=mix(vec3(dot(c,vec3(.3,.6,.1))),c,1.+.3*far);if(st>-7.5)c*=1.-.3*far*(1.-smoothstep(-.15,.35,dot(normalize(bn),uSun)));diffuseColor.rgb=min(c,mix(.95,.50,hi_));}`)
        .replace('#include <emissivemap_fragment>',`#include <emissivemap_fragment>\ntotalEmissiveRadiance+=fe;`)};
    return m}
  blocks(chunks:FarChunk[]){const m=this.walls;
    for(const c of chunks){const g=new T.BufferGeometry();g.setAttribute('position',new T.BufferAttribute(c.pos,3));const nb=new T.InterleavedBuffer(c.nor,4);g.setAttribute('normal',new T.InterleavedBufferAttribute(nb,3,0,true));g.setAttribute('aH',new T.InterleavedBufferAttribute(nb,1,3,true));g.setAttribute('color',new T.BufferAttribute(c.col,4,true));g.setAttribute('aT',new T.BufferAttribute(c.tile,4,true));g.setIndex(new T.BufferAttribute(c.idx,1));g.boundingSphere=new T.Sphere(new T.Vector3(0,c.top/2,0),Math.hypot(2500,2500,c.top));letGo(g);const o=new T.Mesh(g,m);o.position.set(c.cx,0,c.cz);o.name='far-blocks';o.userData.noMirror=true;o.matrixAutoUpdate=false;o.updateMatrix();this.group.add(o)}}
  mask(i:number,j:number,on:boolean){const a=i-this.i0,b=j-this.j0;if(a<0||b<0||a>=MW||b>=MH)return;this.data[b*MW+a]=on?255:0;this.tex.needsUpdate=true}
  update(_cam:T.Vector3){}
}
