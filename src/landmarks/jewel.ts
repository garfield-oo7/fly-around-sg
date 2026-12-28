import {Site,reach,lin,cl,shell,fall,curtain,type Ctx,type Pt,type V3} from './util';
// Jewel Changi Airport. A glass ring that swells out from the ground, rises to 37 m and dips in the middle to a round opening,
// off centre, where the rain falls seven storeys. Four arched glass walls cut into the ring at the gardens.
export const ID='w744520551',EYE:Pt=[14893,-8314];const HT=37,DIP=24.5,RO=6.2;
export function build(c:Ctx){const s=new Site(c,EYE[0],EYE[1],0,1000),Y=s.y,A=s.all,N=s.near,F=s.far;
  // The outline without its link bridges, as a smooth oval round the eye.
  const ring=s.poly(ID).filter(([x,z])=>{const r=Math.hypot(x,z);return r<118&&!(x>52&&z>62&&x+z>117)}),n=96,raw=Array.from({length:n},(_,i)=>reach([0,0],i/n*Math.PI*2,ring)),R0=raw.map((_,i)=>{let t=0,w=0;for(let k=-5;k<=5;k++){const g=Math.exp(-k*k/9);t+=raw[(i+k+n)%n]*g;w+=g}return t/w});
  const R=(a:number)=>{const f=((a/(Math.PI*2))%1+1)%1*n,i=f|0;return lin(R0[i%n],R0[(i+1)%n],f-i)};
  // Section: t runs from the ground, over the ridge, to the eye.
  const sec=(a:number,t:number):[number,number]=>{const r=R(a),ridge=lin(r,RO,.46);if(t<.5){const q=t/.5*Math.PI*.56-.19;return[ridge+(r-ridge)*Math.cos(q)/Math.cos(.0),Math.max(0,(Math.sin(q)+.19)/1.185*HT)]}const q=(t-.5)/.5;return[lin(ridge+(r-ridge)*Math.cos(Math.PI*.56-.19),RO,q),HT-(HT-DIP)*Math.pow(q,2.1)]};
  const P=(a:number,t:number,o=0):V3=>{const[r,y]=sec(a,t);return[Math.cos(a)*(r+o),Y+y,Math.sin(a)*(r+o)]};
  // Arched garden entrances, by bearing: half width in radians, height as a share of the outer wall.
  const gates:[number,number][]=[[2.62,.23],[.98,.2],[4.28,.23],[5.72,.2]],inGate=(a:number,t:number,g=0)=>gates.some(([b,w])=>{let d=Math.abs(a-b)%(Math.PI*2);d=Math.min(d,Math.PI*2-d);const q=1-Math.pow(t/.27,2);return q>0&&d<(w+g)*Math.sqrt(q)});
  const NU=132,NV=30,cell=(u:number,v:number):[number,number]=>[u*NU+v*NV*.5,v*NV];
  const skin=(m:typeof A,nu:number,nv:number,x:number)=>{for(const[op,col,sel]of[[.5,0x3f5a60,0],[.86,0x74848c,1]] as [number,number,number][])m.surf(nu,nv,(u,v)=>P(u*Math.PI*2+v*.62,v),shell,col,{uv:cell,pane:[x,op,.15,0],flat:false,keep:(u,v)=>{const a=u*Math.PI*2+v*.62;if(inGate(a,v))return false;const k=Math.abs(Math.sin(Math.floor(u*nu)*12.9898+Math.floor(v*nv)*78.233)*43758.5)%1,shade=v<.3?.5:v<.62?.34:.1;return(k<shade)===(sel===1)}})};
  skin(N,NU,NV,.05);skin(F,66,16,.07);
  // Steel: long ribs that lean round the ring, the ridge band, the eye, and the ground ring.
  for(let i=0;i<44;i++){const a=i/44*Math.PI*2,pts:V3[]=[];for(let k=0;k<=15;k++){const t=k/15,b=a+t*.62;if(!inGate(b,t))pts.push(P(b,t,.25));else if(pts.length){pts.length=0}}if(pts.length>2)N.tube(pts,.2,'plaster',0xb9bebf,5,pts.length*2)}
  A.surf(48,1,(u,v)=>{const a=u*Math.PI*2;return[Math.cos(a)*(RO+v*.9),Y+DIP+v*.35,Math.sin(a)*(RO+v*.9)]},'plaster',0xe4e6e4);A.surf(48,1,(u,v)=>{const a=u*Math.PI*2;return[Math.cos(a)*RO,Y+DIP-1.6*v,Math.sin(a)*RO]},'plaster',0xdfe2e0,{flip:true});
  for(const[b,w]of gates){// The arch stands plumb and set back, so it reads as a cut.
    const pts:V3[]=[];for(let k=0;k<=24;k++){const q=lin(-1,1,k/24),t=.27*Math.sqrt(Math.max(0,1-q*q));pts.push(P(b+q*w,t,.3))}A.tube(pts,.55,'plaster',0xe6e8e7,6,40);
    const top=sec(b,.27)[1],rr=R(b)-9;const e0:V3=P(b-w,0),e1:V3=P(b+w,0);A.surf(22,8,(u,v)=>{const q=lin(-1,1,u),t=.27*Math.sqrt(Math.max(0,1-q*q)),p=P(b+q*w,t),bx=Math.cos(b)*rr,bz=Math.sin(b)*rr;const k=.16;return[lin(p[0],lin(lin(e0[0],e1[0],u),bx,.5),k),Y+v*sec(b,t)[1],lin(p[2],lin(lin(e0[2],e1[2],u),bz,.5),k)]},shell,0x6d8f90,{uv:(u,v)=>[u*13,v*7],pane:[.05,.36,.16,0]});void top;
    s.glow(Math.cos(b)*(R(b)+6),Math.sin(b)*(R(b)+6),16,0xffe2b8,.6)}
  // Base wall and drop-off canopy round the foot.
  const foot=Array.from({length:72},(_,i)=>{const a=i/72*Math.PI*2;return[Math.cos(a)*(R(a)+.4),Math.sin(a)*(R(a)+.4)] as Pt});A.wall(foot,Y-1.5,Y+1.3,'granite',0x5b5d5c);
  s.solid(foot,Y-4,Y+20);
  // Inside: five shopping floors in a ring, the forest valley stepping down from them, and the falls.
  for(let k=0;k<5;k++){const y=Y+2+k*4.7,ri=31+k*5.2,rim=(a:number)=>Math.min(ri+3*Math.sin(a*3+k),R(a)-14);A.surf(56,1,(u,v)=>{const a=u*Math.PI*2;return[Math.cos(a)*lin(rim(a),R(a)-5-k*k*1.05,v),y,Math.sin(a)*lin(rim(a),R(a)-5-k*k*1.05,v)]},'plaster',0xa9a498);
    A.surf(56,1,(u,v)=>{const a=u*Math.PI*2,r=rim(a);return[Math.cos(a)*r,y-v*1.2,Math.sin(a)*r]},'plaster',0xd8d3c6);
    const w=(a:number)=>R(a)-9-k*k*1.05;A.surf(56,1,(u,v)=>{const a=u*Math.PI*2,r=Math.max(rim(a)+4,w(a)-4);return[Math.cos(a)*r,y+v*4.4,Math.sin(a)*r]},curtain,0x6b6458,{uv:(u,v)=>[u*430,v*4.4],pane:[3,4.4,.9,k]})}
  // The atrium stands above the outdoor paths. Each terrace shares its
  // inner edge with a vertical retaining wall reaching the previous level.
  const floor=Y+.45,pool=floor+.16;
  const point=(a:number,r:number,y:number):V3=>[Math.cos(a)*r,y,Math.sin(a)*r];
  const band=(r:number,w:number,y:number,mat:'granite'|'plaster'|'emissive',color:number)=>
    A.surf(72,1,(u,v)=>point(u*Math.PI*2,r+v*w,y),mat,color);
  A.cyl(21,21,1.8,'granite',0xbab5aa,{y:floor-1.8},72);
  const edge=(a:number,k:number)=>18+5.6*k+1.2*Math.sin(a*7)+.65*Math.sin(a*13);
  const bed=(k:number)=>floor+1.25+k*3.1;
  for(let k=0;k<7;k++){
    const y=bed(k),color=[0x33502a,0x3c5a2e,0x2d4726,0x466233][k%4];
    const face=(u:number,v:number):V3=>{
      const a=u*Math.PI*2;
      return point(a,edge(a,k),lin(bed(k-1),y,v))
    };
    // The light is inset between the two courses of stone. No coplanar overlay.
    A.surf(84,1,(u,v)=>face(u,.94*v),'rock',k?0x465337:0x69655a);
    A.surf(84,1,(u,v)=>face(u,.94+v*.018),'emissive',0x796541);
    A.surf(84,1,(u,v)=>face(u,.958+v*.042),'granite',0x857c6f);
    A.surf(84,1,(u,v)=>{
      const a=u*Math.PI*2;
      return point(a,lin(edge(a,k),edge(a,k+1),v),y)
    },'rock',color)
  }
  // Rain vortex: a sheet that narrows as it drops, breaking into mist, over a dark basin and an acrylic funnel.
  A.surf(36,10,(u,v)=>{const a=u*Math.PI*2,r=lin(RO-.7,3.1,Math.pow(v,.45));return[Math.cos(a)*r,Y+lin(DIP-.4,pool-Y-.1,v),Math.sin(a)*r]},fall,0xe6eef0,{uv:(u,v)=>[u*32,v*30],pane:[.85,5.5,0,0]});
  A.surf(24,6,(u,v)=>{const a=u*Math.PI*2,r=lin(RO-1.8,1.5,Math.pow(v,.5));return[Math.cos(a)*r,Y+lin(DIP-1,pool-Y-.1,v),Math.sin(a)*r]},fall,0xffffff,{uv:(u,v)=>[u*24+5,v*30],pane:[.7,7,0,0]});
  A.cyl(9,9,.3,'glass',0x245158,{y:pool-.3},72);
  A.surf(72,1,(u,v)=>point(u*Math.PI*2,9.63,lin(floor,pool+.04,v)),'granite',0x575653,{flip:true});
  A.surf(72,1,(u,v)=>point(u*Math.PI*2,9,pool+.04*v),'granite',0x575653);
  band(3.1,.16,pool+.03,'plaster',0xc5ded9);
  band(9,.55,pool+.04,'granite',0x8f8982);
  band(9.55,.08,pool+.04,'emissive',0xc2a06e);
  band(12,.24,floor+.01,'granite',0x857f73);
  band(15,.24,floor+.01,'granite',0x857f73);
  s.glow(0,0,21,0x91cbeb,.95);
  // Tree-like columns that hold the ring up.
  for(let i=0;i<14;i++){const a=i/14*Math.PI*2+.2,r=lin(R(a),RO,.52),b:V3=[Math.cos(a)*r*.93,Y+1,Math.sin(a)*r*.93],m:V3=[Math.cos(a)*r*.96,Y+23,Math.sin(a)*r*.96];A.bar(b,m,.62,'plaster',0xdcdedb,8);for(let q=0;q<5;q++){const e=a+(q-2)*.085,t=P(e,[.42,.6,.5,.6,.42][q],-.4);N.bar(m,t,.3,'plaster',0xdcdedb,5)}}
  const rnd=c.rand(5),kinds=['fanpalm','coconut','seaalmond','heliconia','fern','tembusu'] as const,HGT=[7,11,8,2,1.6,11];for(let i=0;i<120;i++){const a=rnd()*6.283,r=21+rnd()*36;if(r>R(a)-20)continue;const k=rnd()*6|0;const tier=cl(Math.floor((r-edge(a,0))/5.6),0,6);
    s.tree(kinds[k],Math.cos(a)*r,Math.sin(a)*r,{y:bed(tier)-.12,h:HGT[k]*(.75+rnd()*.4)})}
  s.done()}
