import * as T from 'three';
import {uniforms,SKYPIC_GLSL} from '../../../core/env';import {LAMP_GLSL} from '../lamps';import {NIGHT_GLSL} from '../../../kit/night';
/* The bay face of Marina Bay Sands. The shared curtain wall gives each pane its own tint and tilt, which from a kilometre away reads as
   blue tiles. Dated photos show slate glass, broad upright streaks of sky with ragged edges, and thin even floor lines.
   uv in metres. Pane: pane width, floor height, kind (0 rooms, 1 the recessed strip, 2 glass parapet, 3 atrium, 4 mall front with
   louvre lines, tinted by the vertex colour; seeds from 70 are the pavilion's crystal with finer bars and a deep, uneven glow, 5 a fin, 6 the garden side behind its balconies), seed. */
const HEAD=/* glsl */`varying vec2 vQ;varying vec4 vP;uniform float uNight,uTime;uniform vec3 uHaze,uSunCol,uSun;
${SKYPIC_GLSL}
${LAMP_GLSL}
${NIGHT_GLSL}
float h12(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
float vn2(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h12(i),h12(i+vec2(1,0)),f.x),mix(h12(i+vec2(0,1)),h12(i+vec2(1,1)),f.x),f.y);}
// A line of width w (share of a cell) at the cell edge. Fades to its own average once it is thinner than a pixel.
float ln_(float f,float w,float fw){return mix(clamp((w*.5-min(f,1.-f))/max(fw,1e-4)+.5,0.,1.),min(1.,w),smoothstep(.10,.42,fw));}
float bx(float x,float a,float b,float fw){return smoothstep(a-fw,a+fw,x)*(1.-smoothstep(b-fw,b+fw,x));}`;
export const towerGlass=new T.MeshStandardMaterial({vertexColors:true,roughness:.16,metalness:0,side:T.DoubleSide,envMapIntensity:.10});
towerGlass.name='towerglass';towerGlass.userData.pane=true;
towerGlass.onBeforeCompile=sh=>{Object.assign(sh.uniforms,uniforms);
  sh.vertexShader=sh.vertexShader.replace('#include <common>','#include <common>\nattribute vec4 pane;varying vec2 vQ;varying vec4 vP;').replace('#include <begin_vertex>','#include <begin_vertex>\nvQ=uv;vP=pane;');
  sh.fragmentShader=sh.fragmentShader.replace('#include <common>','#include <common>\n'+HEAD)
    .replace('#include <color_fragment>',`#include <color_fragment>
      float kd=floor(vP.z+.5),sd=vP.w,strip=step(.5,kd)*step(kd,1.5),para=step(1.5,kd)*step(kd,2.5),atr=step(2.5,kd)*step(kd,3.5),mall=step(3.5,kd)*step(kd,4.5),finn=step(4.5,kd)*step(kd,5.5),gard=step(5.5,kd);
      vec2 cq=vQ/vP.xy,ci=floor(cq),cf=fract(cq),cw=fwidth(cq);float far=smoothstep(.15,.55,max(cw.x,cw.y)),rfar=smoothstep(.12,.55,max(cw.x/3.,cw.y));
      vec2 room=vec2(floor(ci.x/3.),ci.y);float r0=h12(room+sd*17.),r1=h12(room*1.7+sd*5.+3.),p0=h12(ci+sd*11.),rx=fract(cq.x/3.);
      float mull=ln_(cf.x,.15/vP.x,cw.x);float fin=ln_(fract(cq.x/4.),.32/(vP.x*4.),cw.x/4.)*(1.-para);float slab=ln_(cf.y,.34/vP.y,cw.y);
      float span=mix(bx(cf.y,.05,.24,cw.y*.7),.19,smoothstep(.15,.6,cw.y));
      float mainRoom=1.-max(max(max(strip,para),atr),mall);fin*=1.-max(mall,gard);
      // The service floor shows as short dark louvres.
      float lv=bx(vQ.y,71.6,73.2,fwidth(vQ.y)*.6)*max(max(bx(vQ.x,2.5,13.,.3),bx(vQ.x,24.,27.5,.3)),bx(vQ.x,41.,54.,.3))*mainRoom*(1.-gard);mainRoom*=1.-finn;
      diffuseColor.rgb=mix(vec3(.030,.040,.046),vec3(.24,.26,.27),max(max(mull,fin),slab*.8));vec3 lit_=vec3(0.);`)
    .replace('#include <roughnessmap_fragment>','float roughnessFactor=mix(roughness,.5,max(mull,slab));')
    .replace('#include <emissivemap_fragment>',`{vec3 nw=normalize((vec4(normal,0.)*viewMatrix).xyz),vv=normalize(vFogW-cameraPosition),rr=reflect(vv,nw);
      float F=.72+.9*pow(1.-clamp(abs(dot(vv,nw)),0.,1.),3.);float slide=(rr.x*.72-rr.z*.69)*1.1;
      // What the glass sees: open sky or the towers of Raffles Place, drawn out into upright streaks because no two panes hang quite plumb.
      float jag=(h12(vec2(floor(cq.x*.5),ci.y)+sd)-.5)*(1.-rfar*.35);
      float sx=vQ.x*.092+slide+.26*vn2(vec2(vQ.y*.030,sd*3.7))+.12*vn2(vec2(vQ.y*.19,sd*9.1))+jag*.26;
      float n=vn2(vec2(sx,vQ.y*.0065+sd*4.3))*.62+vn2(vec2(sx*2.7+5.,vQ.y*.013+sd))*.38;float w=.022+.03*rfar;
      float st=smoothstep(.47-w,.47+w,n)*(1.-.45*smoothstep(.55,.8,vn2(vec2(sx*6.1,vQ.y*.03+sd*2.))));st*=1.-.72*gard;
      // The sky it mirrors is the photographed one. A pane hangs a hair off plumb, so its neighbour shows another bit of cloud.
      /* With the sun low behind the viewer the panes show the burning strip just over the skyline, in its own colour: orange and yellow patches between the dark towers nine minutes after sunset (24 Apr 2019, 19:14). */
      float du=smoothstep(-.14,-.03,uSun.y)*(1.-smoothstep(.10,.34,uSun.y))*smoothstep(-.1,.7,dot(normalize(rr.xz+1e-5),normalize(uSun.xz+1e-5)));
      vec3 rs=normalize(rr+vec3((p0-.5)*.05,mix(.16,.03,du)+(h12(ci+sd*3.)-.5)*.05,(p0-.5)*.04));vec3 pic_=sgSkyPic(rs,3.2);float L=dot(pic_,vec3(.3,.6,.1));vec3 sky=mix(uHaze,vec3(dot(uHaze,vec3(.3,.6,.1))),.4)*vec3(.92,1.,1.06)*1.75;
      vec3 hi=mix(pic_,vec3(L),.25*(1.-du))*mix(vec3(.28,.36,.40),vec3(.92,.86,.80),du)+uSunCol*step(0.,uSun.y)*du*.5*pow(max(dot(rs,uSun),0.),260.),lo=mix(pic_,vec3(L),.3)*vec3(.55,.80,1.)*.115;vec3 rf=mix(lo,hi,st*mainRoom+atr*.10+para*.45);
      rf*=mix(.66,1.06,smoothstep(0.,150.,vQ.y));rf*=1.-strip*.45;
      // The grid you count floors by: a dark joint at every slab and every third pane.
      rf*=1.-mainRoom*(.42*ln_(cf.y,.42/vP.y,cw.y*.8)+.38*ln_(rx,.34/(vP.x*3.),cw.x/3.));
      // Rooms: drapes shut behind the glass are pale, an open one is a dark square.
      float win=bx(cf.y,.26,.92,cw.y)*mainRoom,open_=step(.70,r0)*bx(rx,.08+.3*r1,.92,cw.x/3.);
      rf*=1.-win*open_*mix(.40,.12,rfar);rf+=sky*vec3(1.,1.,.96)*.040*win*step(r0,.45)*bx(rx,.05,.35+.6*r1,cw.x/3.)*mix(1.,.5,rfar);
      rf*=1.+(r1-.5)*.13*(1.-rfar)+(p0-.5)*.10*(1.-far);
      // The recessed strip is a stack of small windows.
      rf=mix(rf,rf*mix(.55,1.9,step(.5,r0)),strip*bx(cf.x,.2,.8,cw.x)*bx(cf.y,.25,.85,cw.y)*(1.-far*.5));
      rf=mix(rf,sky*vec3(.60,.78,.74)*mix(.17,.27,step(.5,cf.y)),para);
      rf*=1.-.15*span*(1.-para);rf=mix(rf,mix(rf*.42,sky*.085,.4),mull);rf=mix(rf,sky*vec3(.86,.95,1.)*.16,fin*.45);rf=mix(rf,sky*.060,slab*.75*(1.-para)+0.);rf*=1.-.72*lv;rf=mix(rf,sky*vec3(.84,.94,1.)*.115,finn);rf*=1.-.45*atr;
      if(mall>.5){float cry=step(69.5,sd),bar=mix(1.,.62,cry),ml=ln_(fract(cq.y*2.),.16,cw.y*2.);vec3 tint=vColor.rgb*1.3;rf=mix(lo*1.05,hi*.72,smoothstep(.45,.62,n)*.75);rf=mix(rf,vec3(dot(rf,vec3(.3,.6,.1))),.5)*tint*(1.+(p0-.5)*.18*(1.-far));rf=mix(rf,sky*vec3(.95,.98,1.)*.17*bar,mull);rf=mix(rf,sky*vec3(.95,.98,1.)*.20*bar,ml*step(vP.y,2.6));rf=mix(rf,sky*.15*bar,slab*.6);}
      // The garden side sits back behind its balconies: grey shade and drapes, little of the sky's blue.
      if(gard>.5){float l=dot(rf,vec3(.3,.6,.1));rf=mix(rf,l*vec3(1.02,1.,.95),.78)*mix(.62,1.15,step(r0,.45)*win);}
      totalEmissiveRadiance+=rf*F*mix(1.,.16,uNight)+vec3(.0065,.0105,.0115)*uNight*(1.-mall)*(.5+vn2(vec2(vQ.x*.09,vQ.y*.02)+sd))*(1.-.75*max(mull,slab));/* the lit city in black glass */
      // Night. Most of a tower is black glass; lit rooms gather in patches, and a stack of landings burns all evening.
      float hv=vQ.y/184.,pat=vn2(vec2(room.x*.62+sd*5.3,room.y*.105)),dn=mix(.05,.80,smoothstep(.40,.70,pat))*mix(.50,1.12,smoothstep(.25,.85,hv))*(1.-.92*bx(vQ.x,13.,27.+4.*sd,1.5)*(1.-smoothstep(.50,.58,hv+.08*sd)))/* rooms by the lifts are the last to be let */*uBay[0];/* Guests come and go one room at a time. */
      float on=step(1.-dn,h12(room*1.37+sd*3.1))*mainRoom,wd=r1<.35?.66:1.;float shape=bx(cf.y,.24,.90,cw.y)*bx(rx,.05,.05+.9*wd,cw.x/3.)*(1.-.55*bx(cf.y,.24,.46,cw.y)*step(.5,r0)*(1.-bx(rx,.3,.7,cw.x/3.)));
      float ls=strip*bx(cf.y,.22,.88,cw.y)*bx(cf.x,.14,.86,cw.x)*max(step(.62,hv)*step(h12(ci+3.),.88),step(abs(ci.x-floor((28.+4.*sd)/vP.x)),.5)*step(.30,vn2(vec2(sd*7.,ci.y*.13))))*nOn(sd);
      vec3 lc=mix(nHome(h12(room+9.),.80),vec3(1.,.93,.82),.35);/* Sheer curtains glow almost white in photos. A third of the rooms burn one lamp. */float br=h12(room*2.3+sd*7.);br=br<.38?.13+.95*br:.55+1.45*br*br;
      totalEmissiveRadiance+=lc*(on*shape*br+ls*.8)*uNight*(1.-mull*.7);
      {float bay=h12(vec2(floor(ci.x/3.),ci.y)+sd),dp=vn2(vec2(vQ.x*.09+sd,vQ.y*.06)),cry=step(69.5,sd);
      // Lamps on two floors behind the crystal: bright under each ceiling, dim between, near dark up in the roof.
      float fl=fract(vQ.y/4.8),deep=mix(1.,(.10+.75*fl*fl*step(vQ.y,9.6))*(.35+1.1*dp),cry);if(cry>.5&&sd<79.5)deep=.10;bay=mix(bay,.4,cry);
      totalEmissiveRadiance+=deep*mix(vec3(1.,.70,.40),vec3(1.,.88,.68),bay)*mall*uNight*mix(.22,1.,step(h12(vec2(floor(ci.x/3.)+5.,sd)),uLife.z))*(.30+.55*dp)*(.8+.4*p0*(1.-far))*(1.-mull*.85)*(1.-.6*slab);}
      totalEmissiveRadiance+=vec3(.75,.95,1.)*para*.22*uNight*bx(cf.y,.0,.5,.2);totalEmissiveRadiance+=vec3(1.,.82,.58)*atr*uNight*.16*(1.-.6*slab);}`)};
towerGlass.customProgramCacheKey=()=>'sg-towerglass4';
