/* What stands behind shop glass, worked out along the line of sight, so it has depth when you walk past: boards on uprights, two rows of things
   one behind the other, clothes on a rail, single things in niches, price cards along the edges, and darkness between them. Shapes and colours
   only, no brands. Needs h2, vn and cloth from the facade shader. */
export const GOODS_GLSL=/* glsl */`
      // The colour a thing is sold in: mostly pale card, clear glass, brown and grey, one in three a strong colour gone a little dull.
      vec3 ware(float k){return k<.16?vec3(.52,.49,.42):k<.27?vec3(.34,.22,.12):k<.36?vec3(.20,.21,.22):k<.44?vec3(.44,.10,.07):k<.51?vec3(.50,.36,.09):k<.58?vec3(.10,.22,.13):k<.65?vec3(.10,.17,.32):k<.72?vec3(.46,.40,.30):k<.79?vec3(.16,.08,.06):k<.86?vec3(.38,.46,.46):k<.93?vec3(.55,.53,.50):vec3(.40,.24,.28);}
      // a: where the eye's line meets the front of the shelves, along and up. e: how far it goes along and up for each metre further in.
      // k: 0 small goods, 1 groceries, 2 books and boxes. fine: 1 near enough to see print, 0 not.
      vec3 shelf(vec2 a,vec2 e,vec2 id,float k,float fine){float H=k<.5?.33:k<1.5?.30:.29,D=.32,r=floor(a.y/H),y=a.y-r*H,tn=h2(id+2.3);vec3 bd=tn<.4?vec3(.30,.20,.12):tn<.75?vec3(.46,.46,.44):vec3(.15,.12,.10);
        float B=.95,ub=fract(a.x/B)*B;if(ub<.028)return bd*.75;
        if(y<.026){vec3 w=bd*.95;float c=floor(a.x/.15),f=fract(a.x/.15),q=h2(vec2(c,r)+id);if(q>.42&&f>.18&&f<.60)w=(q>.88?vec3(.62,.48,.08):vec3(.62,.61,.57))*(1.-.55*step(abs(y-.015),.0045)*step(.26,f)*step(f,.26+.28*q));return w;}
        float dz=abs(e.y)<1e-3?9.:e.y>0.?(H-y)/e.y:(y-.026)/-e.y,dx=abs(e.x)<1e-3?9.:e.x>0.?(B-ub)/e.x:(ub-.028)/-e.x,dm=min(dz,dx);
        for(int i=0;i<2;i++){float n=float(i),d=.02+.13*n;if(d>dm)break;vec2 q=a+e*d;float v=q.y-r*H,bay_=floor(q.x/B);
          // Things of one kind stand together, three to eight of them, then another kind. A few places have sold out.
          float gw=.26+.34*h2(vec2(bay_,r*1.7)+id),g=floor(fract(q.x/B)*B/gw)+bay_*7.,gk=h2(vec2(g,r)+id*3.1+k),w=k>1.5?mix(.018,.05,fract(gk*7.)):mix(.052,.125,fract(gk*7.)),c=floor(q.x/w),f=fract(q.x/w)-.5,ck=h2(vec2(c+n*31.,r*3.)+id);
          if(ck<(k>1.5?.03:.09)+.16*n||gk<.05)continue;float form=fract(gk*29.),h=H*(k>1.5?.52+.30*fract(gk*13.)+.10*ck:(.40+.44*fract(gk*13.))*(.96+.04*ck)),t=v/h;f+=(ck-.5)*.10;
          float hw=k>1.5?.47:form<.36?(t<.62?.43:mix(.43,.15,clamp((t-.62)/.12,0.,1.))):form<.55?.45:form<.8?.47:.46-.16*t*t*t*t;
          if(t<1.&&abs(f)<hw){vec3 u=ware(fract(gk*31.)),z=ware(fract(gk*53.));if(k>1.5){u=mix(ware(fract(ck*17.)),u,.35);}
            float lb=step(.20,t)*step(t,.58);vec3 s=u;if(k<1.5){s=mix(u,z,lb*step(.3,fract(gk*11.)));s=mix(s,vec3(.60,.58,.52),lb*step(abs(f),hw*.72)*step(fract(gk*17.),.45));s*=1.-.45*fine*lb*step(.5,fract(t*13.))*step(abs(f+.05),hw*.5)*step(.35,t);if(form<.36&&t>.86)s=z*.8;}else s*=1.-.35*fine*step(.72,t)*step(t,.80);
            float rd=f/hw;s*=form<.55&&k<1.5?.38+.72*sqrt(max(0.,1.-rd*rd)):.92-.30*step(.80,abs(rd));s*=form<.36&&k<1.5?1.+.8*smoothstep(.10,.0,abs(rd+.42)):1.;
            return s*(1.-.55*smoothstep(H*.45,H,v))*(.80+.35*ck)*(i==0?1.12:.36);}}
        if(dm<D)return dz<dx?(e.y>0.?bd*.07:bd*(.62-1.5*dm)):bd*.20;return bd*.06;}
      // Clothes on a rail: each hangs a little further in or out than the next, shoulders to the light, dark in between.
      vec3 rail(vec2 a,vec2 e,vec2 id){float r=floor(a.y/1.12),y=a.y-r*1.12;if(abs(y-1.03)<.012)return vec3(.42);vec3 w=vec3(.022,.020,.018);float cz=1e9;
        for(int i=0;i<2;i++){float n=float(i),q=a.x+e.x*.13*n,yy=y+e.y*.13*n,c=floor(q/.074),g=floor(c/(3.+5.*h2(vec2(floor(c/9.),r)+id))),ck=h2(vec2(c,r+n*3.)+id);float f=fract(q/.074)-.5,len=.34+.42*h2(vec2(g,r+3.)+id)+.05*ck,sh=.985-.09*abs(f)-.03*ck;
          if(yy<sh&&yy>.955-.03*ck-len&&abs(f)<.40+.08*ck){vec3 s=mix(cloth(h2(vec2(g,r)+id*7.)),ware(ck),.30);return s*(.30+.75*(.5+.5*sin((f+ck)*6.)))*(.55+.5*smoothstep(sh-len,sh,yy))*(i==0?1.05:.40);}}
        return w;}
      // One thing to a niche: a bag, a jar, a pair of shoes, a frame, on a lit board.
      vec3 niche(vec2 a,vec2 e,vec2 id){vec2 S=vec2(.56,.46),i=floor(a/S),p=a-i*S;float tn=h2(id+5.);vec3 bd=tn<.5?vec3(.40,.31,.20):vec3(.50,.49,.46);if(p.x<.022||p.y<.024)return bd*(p.y<.024?1.:.8);
        float dz=e.y>0.?(S.y-p.y)/max(e.y,1e-3):(p.y-.024)/max(-e.y,1e-3),dx=e.x>0.?(S.x-p.x)/max(e.x,1e-3):(p.x-.022)/max(-e.x,1e-3),dm=min(dz,dx),k=h2(i+id*3.);vec2 q=p+e*.12;
        if(k>.12&&dm>.12){float kn=fract(k*7.),h=.13+.17*fract(k*13.),w=.07+.10*fract(k*23.),x=q.x-S.x*(.36+.28*fract(k*5.)),y=q.y-.024,t=y/h;vec3 u=ware(fract(k*31.));
          if(kn<.34){/* a bag with a handle */if(y<h*.72&&y>0.&&abs(x)<w*(1.-.18*t))return u*(.75+.35*smoothstep(-w,w,x))*(1.-.4*step(abs(t-.42),.02));vec2 o=vec2(x/(w*.5),(y-h*.72)/(h*.36));float l=length(o);if(o.y>0.&&l<1.&&l>.80)return u*.7;}
          else if(kn<.62){/* a jar or a vase */float hw=w*.62*(.62+.38*sin(1.1+t*2.6));if(t<1.&&y>0.&&abs(x)<hw)return u*(.32+.85*sqrt(max(0.,1.-x*x/hw/hw)));}
          else if(kn<.82){/* a pair of shoes */for(int j=0;j<2;j++){float X=x+(j==0?-.055:.055);if(y>0.&&y<.05+.055*smoothstep(-.02,-.06,X)&&abs(X)<.05)return u*(y<.012?.25:.9-.3*float(j));}}
          else if(abs(x)<w&&y<h&&y>0.){float ed=max(abs(x)/w,abs(t*2.-1.));return ed>.86?vec3(.09,.06,.04):mix(vec3(.50,.48,.42),u,step(.45,vn(vec2(x,y)*18.+k*9.)));}
          if(q.y<.055&&q.y>.024&&abs(q.x-S.x*.80)<.028)return vec3(.62,.61,.57);}
        if(dm<.30)return dz<dx?(e.y>0.?bd*.12:bd*(.80-1.4*dm)):bd*.34;return bd*.34*(.6+.6*p.y/S.y);}
      // The wall of a shop. a: the point on the wall, along and up. e: along and up for each metre in. kd: 0 goods, 1 food, 2 convenience, 3 service, 4 beauty, 5 a hawker's kitchen.
      vec3 trade(vec2 a,vec2 e,float kd,vec2 rid,float q0,float px){vec3 w=mix(vec3(.30,.27,.23),vec3(.19,.21,.23),q0);float al=a.x,y=a.y,fine=1.-smoothstep(.005,.014,px),far=smoothstep(.035,.09,px);vec2 f0=a-e*.32;
        if(far>.99&&(kd<.5||kd>1.5&&kd<2.5))return y>2.2?w:vec3(.17,.15,.125)*(kd>1.5?1.35:1.)*(.8+.5*h2(vec2(floor(al/.5),floor(y/.6))+rid));
        if(kd<.5){float s=fract(q0*7.3);if(s<.36){vec2 f1=a-e*.26;if(f1.y<2.24&&f1.y>0.)w=rail(f1,e,rid);}else if(s<.76){if(f0.y<2.32&&f0.y>0.)w=shelf(f0,e,rid,s<.60?0.:2.,fine);}else if(f0.y<2.30&&f0.y>0.)w=niche(f0,e,rid);
          // Cartons kept on top of the shelves.
          if(y>2.34&&y<2.72&&s>.36){float c=floor(al/.46),k=h2(vec2(c,3.)+rid);if(k>.4&&y<2.36+.32*k&&abs(fract(al/.46)-.5)<.44)w=vec3(.34,.25,.16)*(.6+.4*k)*(1.-.4*step(abs(fract(al/.46)-.5),.03));}}
        else if(kd<1.5){w=mix(vec3(.40,.37,.31),vec3(.10,.17,.15),step(.45,q0));vec2 t=abs(fract(vec2(al,y)/.15)-.5);w*=1.-.22*step(.46,max(t.x,t.y));
          // Bottles, tins and cups on two boards behind the counter, menus in lit frames above, the counter itself standing out from the wall.
          vec2 fs=a-e*.32,fc=a-e*.62;if(fs.y>1.2&&fs.y<1.86)w=shelf(fs,e,rid+4.,fract(q0*5.)<.5?1.:0.,fine)*1.15;
          if(y>1.95&&y<2.62){vec2 c=vec2(al/.82,(y-1.95)/.67),i=floor(c),f=fract(c);float k=h2(i+rid*5.);vec3 pc=k<.4?vec3(.42,.07,.04):k<.7?vec3(.60,.52,.36):vec3(.07,.06,.06);vec3 tx=k<.4?vec3(.75,.62,.30):k<.7?vec3(.25,.08,.05):vec3(.65);float d=length((f-vec2(.30,.5))*vec2(.82,.67));pc=mix(pc,mix(vec3(.50,.27,.08),vec3(.24,.30,.09),fract(k*9.))*(.7+.6*h2(floor(f*11.)+i)),step(d,.17));pc=mix(pc,tx,step(.58,f.x)*step(f.x,.62+.30*h2(vec2(floor(f.y*6.),k)))*step(.45,fract(f.y*6.))*step(.12,f.y)*step(f.y,.88));w=mix(vec3(.05),pc*1.05,step(.03,f.x)*step(f.x,.97));}
          if(fc.y<1.02)w=(fract(q0*5.)>.6?vec3(.24,.11,.05):vec3(.36,.37,.37))*(.5+.5*fc.y)*(.6+.4*step(.04,fract(fc.x/.9)))*(fc.y>.97?1.5:1.);else if(a.y<1.02)w=vec3(.42,.41,.39)*(.9-.5*step(.5,h2(floor(a*vec2(6.,9.)))));}
        else if(kd<2.5){float fr_=step(.45,q0);if(f0.y<2.10&&f0.y>0.){w=shelf(f0,e,rid,1.,fine)*(1.+.5*fr_);if(fr_>.5){float dr=fract(f0.x/.72);if(dr<.045||f0.y<.12)w=vec3(.05);else if(abs(dr-.09)<.012&&f0.y>.8&&f0.y<1.3)w=vec3(.55);}}}
        else if(kd<3.5){w=mix(vec3(.46,.46,.43),vec3(.30,.38,.40),step(.6,q0));vec2 fc=a-e*.55;vec2 c=vec2(al/.95,(y-1.25)/.8),i=floor(c),f=fract(c);float k=h2(i+rid*3.);if(y>1.25&&y<2.05&&k>.45&&abs(f.x-.5)<.28&&abs(f.y-.5)<.42)w=mix(cloth(fract(k*23.)),vec3(.62),step(.35,f.y)*.8)*(1.-.5*step(.36,abs(f.y-.5)));
          if(fc.y<1.05)w=mix(vec3(.32,.22,.13),vec3(.40),step(.5,fract(q0*7.)))*(.55+.4*fc.y)*(1.-.4*step(fract(fc.x/.75),.03));else if(y<1.05)w=vec3(.50,.49,.46)*(h2(floor(a*vec2(5.,8.))+rid)>.7?.4:1.);}
        else if(kd>4.5){ // A hawker's kitchen over the counter: tiles, a shelf of stacked bowls, ladles on a rail, pots on the stove, the steel hood over all of it.
          float g=fract(q0*5.);w=g<.55?vec3(.56,.55,.50):g<.8?vec3(.52,.46,.35):vec3(.30,.38,.40);vec2 t=abs(fract(vec2(al,y)/.20)-.5);w*=1.-.28*(1.-far)*step(.472,max(t.x,t.y));w*=1.-.42*smoothstep(.35,.9,vn(vec2(al*1.7+q0*40.,y*1.1)))*smoothstep(2.1,1.,y);
          vec2 fs=a-e*.24,fr=a-e*.32,fc=a-e*.52,fd=a-e*.62;float sec=h2(vec2(floor(fs.x/1.05),7.)+rid);
          if(sec>.35){if(abs(fs.y-1.42)<.012)w=vec3(.50);else if(fs.y>1.432&&fs.y<1.80){float c=floor(fs.x/.175),k=h2(vec2(c,2.)+rid),x=fract(fs.x/.175)-.5,Y=fs.y-1.432,h=.06+.28*fract(k*7.);if(k>.16&&Y<h&&abs(x)<.44-.05*step(.5,fract(Y/.024))){vec3 u=k<.36?vec3(.62,.61,.57):k<.5?vec3(.40,.17,.11):k<.62?vec3(.14,.25,.20):k<.74?vec3(.46,.40,.26):k<.86?vec3(.40,.41,.41):vec3(.19,.23,.31);w=u*(.45+.65*sqrt(1.-3.6*x*x))*(1.-.35*step(.6,fract(Y/.024))*(1.-far));}}}
          else{vec2 c=vec2(fs.x/.42,(y-1.30)/.52);float k=h2(floor(c)+rid*3.);if(c.y>0.&&c.y<1.&&k>.3&&abs(fract(c.x)-.5)<.36)w=mix(vec3(.60,.58,.52),k<.6?vec3(.48,.08,.05):vec3(.09,.20,.36),step(.72,c.y))*(1.-.4*step(.55,fract(c.y*9.))*step(c.y,.66)*step(.2,fract(c.x))*step(fract(c.x),.2+.5*h2(vec2(floor(c.y*9.),k))));}
          if(abs(fr.y-1.90)<.008)w=vec3(.50);{float c=floor(fr.x/.105),k=h2(vec2(c,5.)+rid),x=(fract(fr.x/.105)-.5)*.105,L=.20+.18*fract(k*9.),Y=1.90-fr.y;if(k>.42&&Y>0.&&Y<L+.05){float d=length(vec2(x,Y-L));if(abs(x)<.0055&&Y<L||d<(k>.8?.05:.034))w=(k>.8?vec3(.10):vec3(.52,.53,.53))*(.7+.5*step(x,0.));}}
          if(fc.y<1.42&&fc.y>.90){float c=floor(fc.x/.47),k=h2(vec2(c,9.)+rid),x=(fract(fc.x/.47)-.5)*.47,r=.13+.09*fract(k*7.),h=.14+.30*fract(k*13.),Y=fc.y-.90;if(k>.14&&abs(x)<r&&Y<h){float n=x/r;vec3 u=k<.30?vec3(.40,.29,.15):k<.42?vec3(.09,.09,.09):vec3(.50,.51,.51);w=u*(.28+.75*sqrt(1.-n*n)+.5*smoothstep(.10,.0,abs(n+.45)))*(k<.30?1.-.4*step(.8,fract(Y/.09)):1.-.35*step(abs(Y-h+.03),.008));}}
          if(fd.y<.92){w=vec3(.36,.37,.37)*(.45+.6*fd.y)*(1.-.6*step(fract(fd.x/.8),.02));if(fd.y>.885)w=vec3(.62);if(h2(vec2(floor(fd.x/.8),4.)+rid)>.6&&fd.y<.6)w=vec3(.05);}
          w*=.72+.55*exp(-6.*(y-1.55)*(y-1.55));if(fd.y>1.98&&fd.y<2.26)w=vec3(.50,.51,.51)*(.70+.5*(fd.y-1.98)/.28)*(.88+.2*vn(vec2(fd.x*14.,2.)))*(1.-.5*step(fd.y,2.0));else if(fd.y>=2.26)w=vec3(.16,.16,.155);return w*.52;}
        else{w=vec3(.34,.30,.29);float f=fract(al/1.25);if(y>.85&&y<2.05&&abs(f-.5)<.30){float e_=max(abs(f-.5)/.30,abs(y-1.45)/.60);w=e_>.93?vec3(1.05,.98,.85):vec3(.20,.22,.24)+.12*vn(vec2(al*3.,y*2.));}vec2 fs=a-e*.30;if(fs.y>.62&&fs.y<.86)w=shelf(vec2(fs.x,fs.y-.6),e,rid,0.,fine);else if(fs.y<.62)w=vec3(.10,.09,.085);
          if(fs.y>0.&&fs.y<1.05&&abs(fract(fs.x/1.25)-.5)<.17)w=vec3(.03)+.05*step(.9,fs.y);}
        if(far>0.&&y<2.2&&(kd<.5||kd>1.5&&kd<2.5))w=mix(w,vec3(.17,.15,.125)*(kd>1.5?1.35:1.)*(.8+.5*h2(vec2(floor(al/.5),floor(y/.6))+rid)),far);
        return w*(.66+.42*smoothstep(0.,2.5,y));}
      // A free-standing row of shelves, seen from its long side.
      vec3 gondola(vec2 a,vec2 e,vec2 id,float kd,float fine){return shelf(a,e,id,kd>1.5&&kd<2.5?1.:kd<0.?2.:0.,fine);}
`;
