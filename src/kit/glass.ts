import * as T from 'three';
/* The picture in a window, for every glass material in the game. It needs `h2`, `vn`, `wp` (world position) and the uniforms uNight,
   uHaze and uSunCol in scope. MIRROR_D says how far off the reflected buildings stand: 1 is across a street, 3 or more across water.
   Define SG_SKYPIC, with SKYPIC_GLSL from core/env above it, for the photographed sky in place of the made-up one. */
const fr=(x:number)=>x-Math.floor(x),h2=(x:number,y:number)=>{let a=fr(x*.1031),b=fr(y*.1031),c=fr(x*.1031);const d=a*(b+33.33)+b*(c+33.33)+c*(a+33.33);a+=d;b+=d;c+=d;return fr((a+b)*c)};
/** Outlines round the horizon by direction, one turn across: red the far towers, flat-topped with gaps between, over 128 m; green the
    round tree crowns near by, shoulder to shoulder, over 16 m; blue a slow noise that shades the leaves. They never change, so they are
    drawn once here: worked out per pixel they cost 8 to 12 ms a frame. `n` cells go round exactly, so there is no seam. */
function outline():T.DataTexture{const W=2048,a=new Uint8Array(W*4),wrap=(i:number,n:number)=>((i%n)+n)%n;
  const crown=(t:number,n:number,k:number)=>{const x=t*n,i=Math.floor(x);let m=0;for(let j=-1;j<2;j++){const c=wrap(i+j,n),q=h2(c,k),w=.55+.45*h2(c,k+9),u=(x-i-j-.5-(q-.5)*.5)/w;m=Math.max(m,(.5+.5*q)*Math.sqrt(Math.max(0,1-u*u)))}return m};
  const blocks=(t:number,n:number,k:number)=>{const x=t*n,i=Math.floor(x),f=Math.abs(x-i-.5),q=h2(i,k),w=.30+.20*h2(i,k+5);return(f<w?q*q:0)+(f<w*.5?.05:0)};
  const vn=(t:number,n:number,k:number)=>{const x=t*n,i=Math.floor(x),f=x-i,e=f*f*(3-2*f);return h2(wrap(i,n),k)*(1-e)+h2(wrap(i+1,n),k)*e};
  for(let i=0;i<W;i++){const t=(i+.5)/W,far=9+3*vn(t,57,1)+Math.max(95*blocks(t,44,3),60*blocks(fr(t+.005),75,11)),near=2.5+8.5*Math.max(crown(t,44,1),.8*crown(t,69,5))+crown(t,302,7)+.5*vn(t,600,5);
    a[i*4]=Math.min(255,far/128*255);a[i*4+1]=Math.min(255,near/16*255);a[i*4+2]=vn(t,163,14)*255;a[i*4+3]=255}
  const x=new T.DataTexture(a,W,1);x.wrapS=T.RepeatWrapping;x.magFilter=T.LinearFilter;x.minFilter=T.LinearFilter;x.needsUpdate=true;return x}
/** What `mirror()` reads under SG_SKYPIC. Merge it into the material's uniforms. */
export const mirrorUniforms={uOutl:{value:null as T.DataTexture|null}};if(typeof document!=='undefined')mirrorUniforms.uOutl.value=outline();
export const MIRROR_GLSL=/* glsl */`
      #ifndef MIRROR_D
      #define MIRROR_D 1.
      #endif
      #ifdef SG_SKYPIC
      uniform sampler2D uOutl;
      #endif
      // What a pane of glass sees: sky with clouds, towers across the street at two distances, and the ground. Works for any building
      // because the picture is made from the reflected ray, so it slides as you walk.
      vec3 mirror(vec3 r,float s,float fine){float day=1.-uNight,off_=smoothstep(180.,900.,length(wp-cameraPosition));float e=max(r.y,0.);
        #ifdef SG_SKYPIC
        // The photographed sky, a little soft, as old float glass gives it back.
        vec3 c=sgSkyPic(normalize(vec3(r.x,e,r.z)),2.5-1.5*fine);
        // Below the horizon a pane sees the city and the ground, darker than the haze: glass seen from above reads dark between its floors.
        c=mix(c,vec3(.15,.16,.15)*(uHaze*.55+uSunCol*.22),smoothstep(0.,.28,-r.y)*day);
        #else
        vec3 zen=uHaze*mix(vec3(.5),vec3(.20,.34,.56),day);vec3 c=mix(uHaze*.92,zen,1.-exp(-e*3.2));
        if(r.y>.0){vec2 q=r.xz/(e+.16)*1.7+7.;float n=vn(q)*.52+vn(q*2.1+3.)*.29+vn(q*4.3+9.)*.19;c=mix(c,mix(uHaze*.62,uSunCol*.95+uHaze*.2,smoothstep(.50,.78,n)),smoothstep(.47,.64,n)*day*.92);}
        #endif
        float lh=max(length(r.xz),.05);
        #ifdef SG_SKYPIC
        /* What stands round a building, seen in its glass: a skyline of soft grey masses far off and a ragged line of trees near by,
           both taken from the direction of the reflected ray and the pane's own height, so one wall shows one continuous outline,
           upper floors see over it into the sky, and every pane's slight tilt only nudges it. No windows: bent through each pane
           they read as a warped photo of flats. */
        if(off_<.99){float el=r.y/lh,sw=.012+.05*(1.-fine);vec3 ol=textureLod(uOutl,vec2(atan(r.x,r.z)*.159155,.5),0.).rgb;
          float tf=(ol.r*128.-wp.y)/(190.*MIRROR_D),mF=smoothstep(tf+sw,tf-sw,el)*(1.-off_*.6);
          vec3 fc=mix(vec3(.36,.38,.40)*(uHaze*.55+uSunCol*.22),uHaze*.85,.42);/* The lit windows of the city, given back as a few faint points. */if(uNight>.01){vec2 lq=vec2(atan(r.x,r.z)*190.,el*120.),lc_=abs(fract(lq)-.5);fc+=vec3(1.,.86,.64)*uNight*.15*smoothstep(.93,1.,h2(floor(lq)))*step(lc_.x,.26)*step(lc_.y,.20);}c=mix(c,fc,mF*.85);
          float tn=(ol.g*16.-wp.y)/(32.*MIRROR_D),mT=smoothstep(tn+sw*1.5,tn-sw*.5,el)*(1.-off_);
          vec3 tc=vec3(.10,.14,.08)*(uHaze*.45+uSunCol*.25)*(.55+.75*smoothstep(tn*.2,tn,el)+.18*ol.b);c=mix(c,mix(tc,uHaze*.6,.25),mT*.9);
          // The street at the foot, brighter than the ground beyond it.
          float st_=-wp.y/(14.*MIRROR_D);c=mix(c,vec3(.34,.34,.32)*(uHaze*.5+uSunCol*.35),smoothstep(st_+.02,st_-.05,el)*(1.-off_)*day*.8);}
        #else
        for(int i=1;i>=0;i--){if(off_>.99)break;float D=(i==1?230.:62.)*MIRROR_D;vec3 P=wp+r*(D/lh);vec2 cl=floor(P.xz/((i==1?44.:23.)*MIRROR_D)+.5);float h0=h2(cl+17.),top_=i==1?18.+h0*h0*150.:13.+h0*h0*58.;if(P.y<top_&&P.y>0.&&off_<.99){vec3 bc=mix(vec3(.50,.48,.44),mix(vec3(.30,.36,.42),vec3(.52,.42,.34),step(.6,fract(h0*7.))),step(.35,fract(h0*13.)));vec2 wq=vec2((P.x+P.z)/3.1,P.y/3.4);vec2 f=fract(wq);float win=step(.2,f.x)*step(f.x,.82)*step(.3,f.y)*step(f.y,.8);bc*=.62;/* No painted window grid by day: bent through each pane it read as a warped photo of flats. */if(i==0){float al=P.x-P.z;bc=mix(bc*.45,bc,smoothstep(3.6,4.,P.y));float tr=smoothstep(.0,.12,vn(vec2(al*.11,s*7.))*13.-3.-P.y+3.*vn(vec2(al*.6,P.y*.7)))*fine;bc=mix(bc,vec3(.13,.19,.07)*(.45+1.1*vn(vec2(al*1.4,P.y*1.6))),tr);}
          c=mix(c,bc*(uHaze*.30+uSunCol*.16*step(.4,fract(h0*31.)))+vec3(1.,.82,.55)*uNight*win*step(.62,h2(floor(wq)))*.35,(i==1?.62:.90)*(1.-off_)*mix(1.,smoothstep(top_,top_*.55,P.y),off_));}
          else if(P.y<=0.&&i==0)c=mix(vec3(.17,.17,.155)*(uHaze*.5+uSunCol*.18),uHaze*.8,1.-exp(-wp.y/max(-r.y,.02)*.0011));}
        #endif
        if(off_>0.){float t_=wp.y+r.y/lh*160.*MIRROR_D;c=mix(c,vec3(.34,.35,.35)*(uHaze*.42+uSunCol*.10),off_*.62*smoothstep(75.,8.,t_+22.*vn(wp.xz*.03)));}
        return c;}`;
