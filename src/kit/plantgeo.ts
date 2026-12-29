import {shared} from '../core/card';import * as T from 'three';
import {CELL,cellUV} from './leaves';
import {clamp,lerp,mulberry,smooth} from '../core/geo';
/* Shapes for every plant, built from a skeleton. The three distance versions of a tree share the skeleton and the leaf clumps,
   so the outline stays put when one fades into the next. Units are metres at the plant's nominal height. */
type V=[number,number,number];
const up=new T.Vector3(0,1,0),A=new T.Vector3(),B=new T.Vector3(),D=new T.Vector3(),n0=new T.Vector3(),vN=new T.Vector3(),vX=new T.Vector3(),vY=new T.Vector3();
const rgb=(h:number):V=>{const c=new T.Color(h);return[c.r,c.g,c.b]};
const mix=(a:V,b:V,t:number):V=>[lerp(a[0],b[0],t),lerp(a[1],b[1],t),lerp(a[2],b[2],t)];
const sc=(a:V,k:number):V=>[a[0]*k,a[1]*k,a[2]*k];
interface Tip{sway:number;flut:number;ph:number}
function copy<A extends Float32Array|Int8Array|Uint16Array|Uint8Array|Uint32Array>(input:A,output:A){
  output.set(input);return output
}
const CORNERS:readonly [number,number][]=[[-1,-1],[1,-1],[1,1],[-1,1]];
export class PlantGeo{
  // Views cover the written prefix only. As the plant grows its storage
  // can move. Take a new view after adding vertices or indices.
  private positions:Float32Array;
  private normals:Int8Array;
  private uvs:Uint16Array;
  private colors:Uint8Array;
  private motion:Uint8Array;
  private indices:Uint32Array;
  vc=0;private ic=0;
  get p(){return this.positions.subarray(0,this.vc*3)}
  get n(){return this.normals.subarray(0,this.vc*4)}
  get u(){return this.uvs.subarray(0,this.vc*2)}
  get c(){return this.colors.subarray(0,this.vc*4)}
  get w(){return this.motion.subarray(0,this.vc*4)}
  get ix(){return this.indices.subarray(0,this.ic)}
  /** Later cards repeat their picture, once more for each step away. */ tile=0;
  /** `bark` is which scan the wood wears (uBark in leaves.ts). It rides in the phase of a tube, one more than the scan, which never flutters;
      kerbs, soil and stones keep phase 0 and no bark. */
  constructor(public lod:number,public cls:number,public bark=0){
    const cap=cls?512:lod===0?16384:lod===1?4096:1024;
    this.positions=new Float32Array(cap*3);this.normals=new Int8Array(cap*4);this.uvs=new Uint16Array(cap*2);this.colors=new Uint8Array(cap*4);this.motion=new Uint8Array(cap*4);this.indices=new Uint32Array(cap*3)
  }
  private fitV(add:number){if(this.vc+add<=this.positions.length/3)return;let cap=this.positions.length/3;while(cap<this.vc+add)cap*=2;this.positions=copy(this.positions,new Float32Array(cap*3));this.normals=copy(this.normals,new Int8Array(cap*4));this.uvs=copy(this.uvs,new Uint16Array(cap*2));this.colors=copy(this.colors,new Uint8Array(cap*4));this.motion=copy(this.motion,new Uint8Array(cap*4))}
  private fitI(add:number){if(this.ic+add<=this.indices.length)return;let cap=this.indices.length;while(cap<this.ic+add)cap*=2;this.indices=copy(this.indices,new Uint32Array(cap*1))}
  addV(px:number,py:number,pz:number,nx:number,ny:number,nz:number,u0:number,u1:number,cr:number,cg:number,cb:number,leaf:number,sway:number,flut:number,ph:number){
    this.fitV(1);const i=this.vc++,i2=i*2,i3=i*3,i4=i*4;
    this.positions[i3]=px;this.positions[i3+1]=py;this.positions[i3+2]=pz;
    const l=Math.hypot(nx,ny,nz)||1;
    this.normals[i4]=nx/l*127;this.normals[i4+1]=ny/l*127;this.normals[i4+2]=nz/l*127;this.normals[i4+3]=0;
    this.uvs[i2]=u0*65535;this.uvs[i2+1]=u1*65535;
    this.colors[i4]=Math.sqrt(cr<0?0:cr>1?1:cr)*255;this.colors[i4+1]=Math.sqrt(cg<0?0:cg>1?1:cg)*255;this.colors[i4+2]=Math.sqrt(cb<0?0:cb>1?1:cb)*255;this.colors[i4+3]=leaf*255;
    this.motion[i4]=clamp(sway/.8,0,1)*255;this.motion[i4+1]=clamp(flut/.12,0,1)*255;this.motion[i4+2]=ph*255;this.motion[i4+3]=this.lod+4*this.cls+8*this.tile;
    return i
  }
  /** `leaf` 0 is bark, 1 lets the sun through. Sway is in metres at the vertex. */
  vert(p:V,n:V,uv:[number,number],c:V,leaf:number,t:Tip){return this.addV(p[0],p[1],p[2],n[0],n[1],n[2],uv[0],uv[1],c[0],c[1],c[2],leaf,t.sway,t.flut,t.ph)}
  tri(a:number,b:number,c:number){this.fitI(3);const o=this.ic;this.indices[o]=a;this.indices[o+1]=b;this.indices[o+2]=c;this.ic=o+3}
  quad(a:number,b:number,c:number,d:number){this.fitI(6);const o=this.ic;this.indices[o]=a;this.indices[o+1]=b;this.indices[o+2]=c;this.indices[o+3]=a;this.indices[o+4]=c;this.indices[o+5]=d;this.ic=o+6}
  /** Leaf card centred at `o` with half axes x and y. `nf` gives the bent normal. */
  card(o:V,x:V,y:V,cell:number,col:V,nf:(p:V)=>V,t:Tip,leaf=1,ao=.8){
    const base=this.vc,a=t.ph*6.283,ca=Math.cos(a)*.35,sa=Math.sin(a)*.35,tile=this.tile;
    for(let i=0;i<4;i++){const[s,q]=CORNERS[i];const p:V=[o[0]+x[0]*s+y[0]*q,o[1]+x[1]*s+y[1]*q,o[2]+x[2]*s+y[2]*q];const nn=nf(p),uv=tile?cellUV(cell,.5+s*ca-q*sa,.5+s*sa+q*ca):cellUV(cell,(s+1)/2,(q+1)/2),k=q<0?ao:1;
      this.addV(p[0],p[1],p[2],nn[0],nn[1],nn[2],uv[0],uv[1],col[0]*k,col[1]*k,col[2]*k,leaf,t.sway,t.flut*(q>0?1:.5),t.ph)}
    this.quad(base,base+1,base+2,base+3)
  }
  tube(pts:V[],rad:number[],seg:number,col:(p:V,n:V,k:number)=>V,sway:(p:V)=>number,warp?:(p:V)=>void){const base=this.vc,s=cellUV(CELL.solid,.5,.5),sx=new T.Vector3(),sy=new T.Vector3(),ph=(this.bark+1)*.2;for(let i=0;i<pts.length;i++){A.set(...pts[Math.max(0,i-1)]);B.set(...pts[Math.min(pts.length-1,i+1)]);D.copy(B).sub(A).normalize();
      // The ring is carried along the curve, so it never twists at a bend.
      if(i===0)sx.crossVectors(D,Math.abs(D.y)>.95?n0.set(1,0,0):up).normalize();else sx.addScaledVector(D,-sx.dot(D)).normalize();sy.crossVectors(sx,D);
      const frac=i/(pts.length-1);
      for(let k=0;k<seg;k++){const a=k/seg*Math.PI*2,c=Math.cos(a),q=Math.sin(a),n:V=[sx.x*c+sy.x*q,sx.y*c+sy.y*q,sx.z*c+sy.z*q],p:V=[pts[i][0]+n[0]*rad[i],pts[i][1]+n[1]*rad[i],pts[i][2]+n[2]*rad[i]],cc=col(p,n,frac),sw=sway(p);if(warp)warp(p);this.addV(p[0],p[1],p[2],n[0],n[1],n[2],s[0],s[1],cc[0],cc[1],cc[2],0,sw,0,ph)}}
    this.fitI((pts.length-1)*seg*6);let oi=this.ic;for(let i=0;i<pts.length-1;i++)for(let k=0;k<seg;k++){const a=base+i*seg+k,b=base+i*seg+(k+1)%seg;this.indices[oi++]=a;this.indices[oi++]=b+seg;this.indices[oi++]=b;this.indices[oi++]=a;this.indices[oi++]=a+seg;this.indices[oi++]=b+seg}this.ic=oi}
  /** Strip of leaf along a curve: palm fronds, straps, blades. `side` is the across direction at each point. */
  strip(mid:V[],side:V[],cell:number,wide:number,col:(k:number)=>V,nf:(p:V)=>V,t:(k:number)=>Tip,leaf=1){let last=-1;mid.forEach((m,i)=>{const k=i/(mid.length-1),s=side[i],c=col(k),q=t(k),e:V=[m[0]+s[0],m[1]+s[1],m[2]+s[2]];const a=this.vert(m,nf(m),cellUV(cell,k,0,wide),c,leaf,q);this.vert(e,nf(e),cellUV(cell,k,1,wide),c,leaf,{sway:q.sway,flut:q.flut*2,ph:q.ph});if(last>=0)this.quad(last,a,a+1,last+1);last=a})}
  geometry(){const v=this.vc,g=new T.BufferGeometry();g.setAttribute('position',new T.BufferAttribute(this.positions.slice(0,v*3),3));g.setAttribute('normal',new T.BufferAttribute(this.normals.slice(0,v*4),4,true));g.setAttribute('uv',new T.BufferAttribute(this.uvs.slice(0,v*2),2,true));g.setAttribute('aC',new T.BufferAttribute(this.colors.slice(0,v*4),4,true));g.setAttribute('aW',new T.BufferAttribute(this.motion.slice(0,v*4),4,true));g.setIndex(new T.BufferAttribute(this.indices.slice(0,this.ic),1));return g}
}
const bez=(a:V,b:V,c:V,t:number):V=>{const u=1-t,u2=u*u,ut=2*u*t,t2=t*t;return[u2*a[0]+ut*b[0]+t2*c[0],u2*a[1]+ut*b[1]+t2*c[1],u2*a[2]+ut*b[2]+t2*c[2]]};
const rnd3=(r:()=>number):V=>{const y=r()*2-1,a=r()*6.283,q=Math.sqrt(1-y*y);return[Math.cos(a)*q,y,Math.sin(a)*q]};

interface Leafy{H:number;R:number;fork:number;trunk:number;limbs:number;clumps:number;cr:number;flat:number;/** crown top and thickness at radius q (0 to 1), as fractions of H */ top:(q:number)=>number;thick:(q:number)=>number;
  cell:number;lay:number;droop?:number;dark:number;light:number;bark:number;moss?:number;ferns?:number;flowers?:{cell:number;col:number;share:number};tiers?:number;reach?:number;ragged?:number;lean?:number;cards?:number;roots?:number;wind?:number;size?:number;/** Share of leaf clumps missing. */ gaps?:number;
  /** Leaves sit in this many bunches at the ends of the limbs, with sky between them. `br` is the size of a bunch against R, `bf` how tall it is against its width. */ bunch?:number;br?:number;bf?:number;/** No bunch hangs below this share of the height. */ low?:number}
/** Broadleaf tree: trunk, limbs, twigs that reach every leaf clump, and cards over each clump. */
function leafy(d:Leafy,seed:number,lod:number){
  const r=mulberry(seed*131+7),g=new PlantGeo(lod,0,(d.bark>>16&255)*.3+(d.bark>>8&255)*.59+(d.bark&255)*.11>130?1:seed%3?0:3),{H,R}=d,f1=r()*6.28,f2=r()*6.28,rag=d.ragged??1,bark=rgb(d.bark),moss=rgb(0x5d6b34),dk=rgb(d.dark),lt=rgb(d.light),wind=d.wind??1,flCol=d.flowers?rgb(d.flowers.col):null;
  const edge=(a:number)=>R*(1+rag*(.08*Math.sin(a*2+f1)+.1*Math.sin(a*5+f2)));const sway=(p:V)=>wind*.3*Math.pow(clamp(p[1]/H,0,1),2);const lean=(d.lean??.05)*H,la=r()*6.28;
  const F:V=[Math.cos(la)*lean*.5,H*d.fork,Math.sin(la)*lean*.5];
  // Leaf clumps, spread by golden angle so gaps stay even, then roughened.
  const cl:{p:V;cr:number;out:V;hue:number;warm:number;full:number;b?:V;br:number}[]=[],bun:{p:V;r:number;a:number;q:number;hue:number;warm:number}[]=[],bf=d.bf??.7;
  if(d.bunch){for(let i=0;i<d.bunch;i++){const q=Math.sqrt((i+.35)/d.bunch),a=i*2.39996+f1+(r()-.5)*.7,e=edge(a),br=R*(d.br??.3)*(.68+.62*r())*(1-.12*q),low=r(),y=H*(d.top(q)-d.thick(q)*(i%3===1?.35+.65*low:.4*low*low));bun.push({p:[F[0]*.8+Math.cos(a)*(e*q-br*.45*q),Math.max(y-br*bf*.9,H*(d.low??0)+br*bf*1.25),F[2]*.8+Math.sin(a)*(e*q-br*.45*q)],r:br,a,q,hue:r(),warm:r()})}
    const tot=bun.reduce((u,b)=>u+b.r*b.r,0);for(const b of bun){const n=Math.max(3,Math.round(d.clumps*b.r*b.r/tot));for(let i=0;i<n;i++){const v=rnd3(r),k=.42+.6*Math.sqrt(r());v[1]=v[1]*.8+.16;const cr=d.cr*(.7+.5*r()),C={p:[b.p[0]+v[0]*b.r*k,b.p[1]+v[1]*b.r*bf*k-Math.pow(k*Math.hypot(v[0],v[2]),2)*b.r*.22,b.p[2]+v[2]*b.r*k] as V,cr,out:[v[0]+Math.cos(b.a)*b.q*.5,v[1]+.5,v[2]+Math.sin(b.a)*b.q*.5] as V,hue:clamp(b.hue*.6+r()*.4,0,1),warm:b.warm*.55+r()*.45,full:.6+.7*r(),b:b.p,br:b.r};if(r()>(d.gaps??.07))cl.push(C)}}}
  else for(let i=0;i<d.clumps;i++){const q=Math.sqrt((i+.6)/d.clumps),a=i*2.39996+(r()-.5)*.5*rag,e=edge(a);let y=H*(d.top(q)-d.thick(q)*Math.pow(r(),1.4));if(d.tiers){const t=H*(1-d.fork)/d.tiers;y=H*d.fork+Math.max(0,Math.round((y-H*d.fork)/t))*t+(r()-.5)*.25}
    const cr=d.cr*(.75+.5*r())*(1-.2*q),p:V=[Math.cos(a)*e*q*.93,y-cr*d.flat*.8,Math.sin(a)*e*q*.93];const C={p,cr,out:[Math.cos(a)*q,.55+.7*(1-q),Math.sin(a)*q] as V,hue:r(),warm:r(),full:.55+.8*r(),br:0};if(r()>(d.gaps??.07))cl.push(C)}
  let ymin=1e9,ymax=-1e9;for(const c of cl){if(c.p[1]<ymin)ymin=c.p[1];if(c.p[1]>ymax)ymax=c.p[1]}ymax+=d.cr*d.flat;
  // Wood.
  const nodes:{p:V;r:number;d:V}[]=[],dirTo=(a:V,b:V):V=>{const dx=b[0]-a[0],dy=b[1]-a[1],dz=b[2]-a[2],l=Math.hypot(dx,dy,dz)||1;return[dx/l,dy/l,dz/l]};const wood=(p:V,n:V):V=>{const m=d.moss?d.moss*smooth(.15,.8,n[1])*.8+d.moss*.35*smooth(.3,.9,Math.sin(p[0]*3+p[1]*2.1)*.5+.5):0;return mix(sc(bark,.8+.3*Math.abs(Math.sin(p[1]*5.3+p[0]*7))),moss,clamp(m,0,.85))};
  const seg=lod===0?20:lod===1?10:4,tr=d.trunk;const tp:V[]=[[0,-.35,0],[0,.12,0],[F[0]*.12,H*.05,F[2]*.12],[F[0]*.5,F[1]*.55,F[2]*.5],F];const TR=[tr*1.75,tr*1.5,tr*1.08,tr*.95,tr*.74];tp.push([F[0]*1.02,F[1]+tr*.6,F[2]*1.02],[F[0]*1.04,F[1]+tr*1.1,F[2]*1.04]);TR.push(tr*.4,tr*.02);
  if(d.roots)for(let i=0;i<d.roots*(lod===2?.4:1);i++){const a=i/d.roots*6.283*(lod===2?2.5:1)+r()*.5,l=R*(.3+.35*r()),y0=F[1]*(.7+.5*r());const s:V=[Math.cos(a)*tr*.5,y0,Math.sin(a)*tr*.5],e:V=[Math.cos(a)*l,-.4,Math.sin(a)*l],c:V=[Math.cos(a)*l*.85,y0*.95,Math.sin(a)*l*.85],m=lod===0?6:3;g.tube(Array.from({length:m},(_,k)=>bez(s,c,e,k/(m-1))),Array(m).fill(tr*.2),lod===0?5:3,wood,()=>0)}
  if(!d.roots||lod<2){const warp=lod===0?(p:V)=>{const a=Math.atan2(p[2],p[0]),k=1+smooth(H*.085,0,p[1])*(.2*Math.sin(a*4+f1)+.11*Math.sin(a*7+f2))+.045*Math.sin(a*3+p[1]*1.7+f2);p[0]*=k;p[2]*=k}:undefined;
    g.tube(lod===2?[tp[0],tp[2],F,[F[0]*1.05,F[1]+tr*1.6,F[2]*1.05]]:tp,lod===2?[TR[0]*.9,TR[2],TR[4],tr*.05]:TR,seg,wood,sway,warp)}
  // Buttress roots flare a little and go under within the pit or bed, as they do in a street, not across the paving.
  if(!d.roots&&lod<2&&H>9)for(let i=0;i<7;i++){const a=i*.9+r()*.5,q=1+.5*r(),P=(k:number,y:number,b=0):V=>[Math.cos(a+b)*tr*k,y,Math.sin(a+b)*tr*k];g.tube([P(.7,tr*1.5),P(1.3,tr*.5),P(1.85*q,tr*.08,.1),P(2.4*q,-.08,.05),P(2.9*q,-.35,.15)],[.30,.30,.2,.12,.05].map(k=>k*tr),lod===0?7:4,wood,()=>0)}
  // Big limbs go to the bunches furthest apart round the tree, and the rest are reached by forks of the nearest limb.
  const far=bun.slice().sort((a,b)=>b.q-a.q),lead:typeof bun=[];for(const b of far)if(lead.length<d.limbs&&lead.every(o=>Math.cos(o.a-b.a)<Math.cos(4.4/d.limbs)))lead.push(b);for(const b of far)if(lead.length<d.limbs&&!lead.includes(b))lead.push(b);const rest=bun.filter(b=>!lead.includes(b)),took=new Set<object>();
  for(let i=0;i<d.limbs;i++){const L=lead[i],a=L?L.a:i/d.limbs*6.283+(r()-.5)*.7+f1,q=L?.9:(d.reach??.7)*(.8+.35*r()),e=L?Math.hypot(L.p[0],L.p[2]):edge(a)*q,ye=L?L.p[1]-L.r*bf*.1:H*(d.top(q)-d.thick(q)*.62),end:V=L?[L.p[0],ye,L.p[2]]:[Math.cos(a)*e,ye,Math.sin(a)*e],c:V=[F[0]+Math.cos(a)*e*.42,lerp(F[1],ye,.72),F[2]+Math.sin(a)*e*.42];const n=lod===0?14:lod===1?7:3,b1=r()*6.28,b2=r()*6.28,bow=.018*Math.hypot(e,ye-F[1])+.05,bend=(p:V,t:number,k:number)=>{const w=k*Math.sin(Math.min(1,t)*Math.PI);p[0]+=w*Math.sin(t*7+b1);p[1]+=w*.7*Math.sin(t*5.5+b2);p[2]+=w*Math.cos(t*6.2+b1);return p};const S0:V=[F[0]*.8+Math.cos(a)*tr*.22,F[1]-tr*2.3,F[2]*.8+Math.sin(a)*tr*.22];const pts=Array.from({length:n},(_,k)=>{const t=Math.pow(k/(n-1),1.25);return bend(bez(S0,c,end,t),t,bow*2.2)}),r0=tr*(.66-.02*d.limbs);
    const rad=pts.map((_,k)=>k===n-1&&n>3?.006:lerp(r0,r0*.16,Math.pow(k/(n-1),.8))*(1+.75*Math.exp(-k/(n-1)*7))*(k?1:.35));g.tube(pts,rad,lod===0?9:lod===1?6:3,wood,sway);for(let k=1;k<12;k++){const t=k/11;nodes.push({p:bend(bez(S0,c,end,t),t,bow*2.2),r:lerp(r0,r0*.16,t),d:dirTo(bez(S0,c,end,Math.max(0,t-.06)),bez(S0,c,end,Math.min(1,t+.06)))})}
    // Limbs fork again on their way out.
    const mine=L?rest.filter(b=>!took.has(b)&&lead.every(o=>o===L||Math.hypot(o.p[0]-b.p[0],o.p[2]-b.p[2])>=Math.hypot(L.p[0]-b.p[0],L.p[2]-b.p[2]))):[];mine.forEach(b=>took.add(b));
    if(lod<2)for(const b of mine){const dd=Math.hypot(b.p[0],b.p[2])/Math.max(.1,e),t0=clamp(.22+.42*dd*r()+.12*r(),.2,.72),s0=bend(bez(S0,c,end,t0),t0,bow*2.2),D0=dirTo(bez(S0,c,end,t0-.05),bez(S0,c,end,t0+.05)),en:V=[b.p[0],b.p[1]-b.r*bf*.1,b.p[2]],L0=Math.hypot(en[0]-s0[0],en[1]-s0[1],en[2]-s0[2])*.42,cc:V=[s0[0]+D0[0]*L0,s0[1]+D0[1]*L0,s0[2]+D0[2]*L0],m=lod===0?10:5,ra=lerp(r0,r0*.28,t0)*.78,at=(k:number)=>bend(bez(s0,cc,en,k),k,bow*1.5),P1=Array.from({length:m},(_,k)=>at(k/(m-1)));g.tube(P1,P1.map((_,k)=>k===m-1?.005:lerp(ra,ra*.22,k/(m-1))),lod===0?6:4,wood,sway);for(let k=1;k<9;k++)nodes.push({p:at(k/8),r:lerp(ra,ra*.22,k/8),d:dirTo(bez(s0,cc,en,(k-1)/8),bez(s0,cc,en,k/8))})}
    if(!L&&lod<2&&H>9&&!d.tiers)for(let j=0;j<(lod===0?3:2);j++){const t0=.34+.2*j+.08*r(),s0=bend(bez(S0,c,end,t0),t0,bow*2.2),b=a+(j%2?-1:1)*(.32+.3*r()),q1=Math.min(1,q*(1.02+.2*r())),e1=edge(b)*q1,y1=H*(d.top(q1)-d.thick(q1)*(.35+.3*r())),en:V=[Math.cos(b)*e1,Math.max(y1,s0[1]+.4),Math.sin(b)*e1],D0=dirTo(bez(S0,c,end,t0-.05),bez(S0,c,end,t0+.05)),L0=Math.hypot(en[0]-s0[0],en[1]-s0[1],en[2]-s0[2])*.45,cc:V=[s0[0]+D0[0]*L0,s0[1]+D0[1]*L0,s0[2]+D0[2]*L0],m=lod===0?10:5,ra=lerp(r0,r0*.28,t0)*.72,P1=Array.from({length:m},(_,k)=>{return bend(bez(s0,cc,en,k/(m-1)),k/(m-1),bow*1.6)});g.tube(P1,P1.map((_,k)=>k===m-1?.005:lerp(ra,ra*.2,k/(m-1))),lod===0?6:4,wood,sway);for(let k=1;k<9;k++)nodes.push({p:bend(bez(s0,cc,en,k/8),k/8,bow*1.6),r:lerp(ra,ra*.2,k/8),d:dirTo(bez(s0,cc,en,(k-1)/8),bez(s0,cc,en,k/8))})}
    if(d.ferns&&lod<2)for(let k=0;k<d.ferns;k++){const t=.06+.5*r()*r()+.04,p=bez(S0,c,end,t),s=.28+.4*r();for(let j=0;j<(lod?1:3);j++){const b=r()*3.14;g.card([p[0],p[1]+s*.8,p[2]],[Math.cos(b)*s,0,Math.sin(b)*s],[0,s,0],CELL.fern,sc(rgb(0x55702f),.55+.5*r()),()=>[0,1,0],{sway:sway(p),flut:.02,ph:r()},.8,.45)}}}
  // Far away a bunch keeps one bare twig to the nearest limb, or its leaves hang in the air beside the branches.
  if(lod===2)for(const e of bun.length?bun.map(b=>[b.p[0],b.p[1]-b.r*bf*.2,b.p[2]] as V):cl.map(c=>c.p)){let best=nodes[0],bd2=1e18;for(const n of nodes){const dx=n.p[0]-e[0],dy=n.p[1]-e[1],dz=n.p[2]-e[2],k2=dx*dx+dy*dy+dz*dz;if(k2<bd2){bd2=k2;best=n}}if(best&&bd2>(R*.12)*(R*.12))g.tube([best.p,e],[Math.min(best.r*.7,tr*.2),.03],3,wood,sway)}
  if(lod<2)for(const c of cl.slice().sort((a,b)=>Math.hypot(a.p[0],a.p[1],a.p[2])-Math.hypot(b.p[0],b.p[1],b.p[2]))){let best=nodes[0],bd=1e9;const cx=c.p[0],cy=c.p[1],cz=c.p[2];for(const n of nodes){const pen=(n.p[1]>cy+.3?3:0)+(n.r<.03?1:0),lim=bd-pen;if(lim<=0)continue;const dx=n.p[0]-cx,dy=(n.p[1]-cy)*1.6,dz=n.p[2]-cz,d2=dx*dx+dy*dy+dz*dz;const score=Math.sqrt(d2)+pen;if(score<bd){bd=score;best=n}}
    const s=best.p,bow=bd*.16,m:V=[lerp(s[0],cx,.3)+best.d[0]*bd*.32+(r()-.5)*bow,lerp(s[1],cy,.3)+best.d[1]*bd*.32,lerp(s[2],cz,.3)+best.d[2]*bd*.32+(r()-.5)*bow],n=lod===0?7:3,r0=Math.min(best.r*.7,tr*.2),pts=Array.from({length:n},(_,k)=>bez(s,m,c.p,k/(n-1)));g.tube(pts,pts.map((_,k)=>lerp(r0,.018,k/(n-1))),lod===0?4:3,wood,sway);if(lod===0)for(const k of[.45,.8])nodes.push({p:bez(s,m,c.p,k),r:r0*(1-k*.6),d:dirTo(s,c.p)})}
  // Leaves.
  const ros=d.cell===CELL.rosette?1.9:1,per=(d.cards??24)*(lod===0?1.0:lod===1?.21:.085)*ros,midY=(ymin+ymax)/2,dr=d.droop??0,isNeedle=d.cell===CELL.needle,yScale=isNeedle?1.5:1,defTile=isNeedle||d.cell===CELL.rosette?0:d.cell===CELL.rain?3:4,flutBase=.045*wind;
  for(const c of cl){const nc=lod===2?Math.max(1,Math.round(per*(.6+.5*c.full))):Math.max(2,Math.round(per*c.full*(.85+.3*r())));const size=(d.size??1)*(lod===0?c.cr*.42:lod===1?c.cr*.86:c.cr*1.28)/Math.sqrt(ros),cb=c.b;
    for(let i=0;i<nc;i++){const vy0=r()*2-1,va=r()*6.283,vq=Math.sqrt(1-vy0*vy0),vx=Math.cos(va)*vq,vz=Math.sin(va)*vq;let vy=vy0;
      const k=lod===0?.45+.6*r():lod===1?.3+.35*r():0;if(vy<-.25&&!c.br)vy*=-.6;
      const ox=c.p[0]+vx*c.cr*k,oz=c.p[2]+vz*c.cr*k;let oy=c.p[1]+vy*c.cr*d.flat*k*1.1;// Leaves live on the outside of a bunch, where the light is.
      if(cb){const bx=(ox-cb[0]),by=(oy-cb[1])/bf,bz=(oz-cb[2]);if(Math.hypot(bx,by,bz)<c.br*(lod===2?.35:.62))continue}oy-=dr*c.cr*k*k*.5;
      // Card plane: `lay` 1 lies flat like a rain tree spray, 0 faces any way.
      if(c.br)vN.set(vx*.5+c.out[0]*.3+(r()-.5)*1.5,(vy*.5+c.out[1]*.3+(r()-.5)*1.3)*(1-d.lay)+d.lay*1.2,vz*.5+c.out[2]*.3+(r()-.5)*1.5).normalize();
      else vN.set(vx*(1-d.lay)+(r()-.5)*.7,(vy+.25)*(1-d.lay)+d.lay*1.3,vz*(1-d.lay)+(r()-.5)*.7).normalize();
      if(lod===2)vN.set(c.out[0]+(r()-.5)*.8,c.out[1]*(.5+d.lay),c.out[2]+(r()-.5)*.8).normalize();
      vX.crossVectors(vN,n0.set(r()-.5,r()*.3,r()-.5)).normalize();vY.crossVectors(vN,vX);if(dr>.4||isNeedle){vY.set(vx*.35,1,vz*.35).normalize();vX.crossVectors(vY,vN).normalize()}
      // Flowers are scattered through the upper crown, not heaped on the few clumps that would otherwise draw most of them.
      const fl=!!d.flowers&&vy>-.1&&r()<d.flowers.share*(.75+.5*c.hue)&&c.p[1]>midY-H*.06,s=size*(.8+.45*r())*(fl?.6:1);
      const hgt=smooth(ymin,ymax,oy);
      let ao:number;if(cb){const dx=(ox-cb[0])/c.br,dy=(oy-cb[1])/(c.br*bf),dz=(oz-cb[2])/c.br;ao=(.74+.28*hgt)*(.46+.62*smooth(.3,1.12,Math.hypot(dx,dy,dz)))*(.62+.46*smooth(-.75,.75,dy))}else ao=(.48+.52*hgt)*(.62+.38*smooth(-.7,.6,vy*k));
      let cr:number,cg:number,cb0:number;
      if(fl){const fk=.75+.35*r();cr=flCol![0]*fk;cg=flCol![1]*fk;cb0=flCol![2]*fk}
      else{const t=clamp(.55*c.hue+.45*r()+.15*(hgt-.5),0,1),ak=ao*(lod===0?.84+.32*r():.68+.62*r());cr=lerp(dk[0],lt[0],t)*ak;cg=lerp(dk[1],lt[1],t)*ak;cb0=lerp(dk[2],lt[2],t)*ak;const w=(c.warm-.45)*.42+(r()-.5)*.16;cr*=1+w;cb0*=1-w*.8;if(r()<(lod===0?.006:.002)){const e=r();cr=.10+.05*e;cg=.085+.05*e;cb0=.045}}
      const ph=r(),sw=wind*.3*Math.pow(clamp(oy/H,0,1),2),tile=fl?0:defTile,cell=fl?d.flowers!.cell:d.cell,a=ph*6.283,ca=Math.cos(a)*.35,sa=Math.sin(a)*.35;
      const xx=vX.x*s,xy=vX.y*s,xz=vX.z*s,yx=vY.x*s*yScale,yy=vY.y*s*yScale,yz=vY.z*s*yScale,base=g.vc;g.tile=tile;
      for(let ci=0;ci<4;ci++){const[cs,cq]=CORNERS[ci],px=ox+xx*cs+yx*cq,py=oy+xy*cs+yy*cq,pz=oz+xz*cs+yz*cq;
        const ax=px/R,ay=(py-midY+H*.08)/(H*.32),az=pz/R,la0=Math.hypot(ax,ay,az)||1;
        const bx=px-c.p[0],by=(py-c.p[1])/d.flat+c.cr*.35,bz=pz-c.p[2],lb=Math.hypot(bx,by,bz)||1;
        let nx:number,ny:number,nz:number;
        if(cb){const hx=px-cb[0],hy=(py-cb[1])/bf+c.br*.2,hz=pz-cb[2],lh=Math.hypot(hx,hy,hz)||1;nx=ax/la0*.3+bx/lb*.4+hx/lh*.75;ny=ay/la0*.3+by/lb*.4+hy/lh*.75+.1;nz=az/la0*.3+bz/lb*.4+hz/lh*.75}
        else{nx=ax/la0*.6+bx/lb*.75;ny=ay/la0*.6+by/lb*.75+.15;nz=az/la0*.6+bz/lb*.75}
        const uv=tile?cellUV(cell,.5+cs*ca-cq*sa,.5+cs*sa+cq*ca):cellUV(cell,(cs+1)/2,(cq+1)/2);
        const shade=cq<0?.82:1;
        g.addV(px,py,pz,nx,ny,nz,uv[0],uv[1],cr*shade,cg*shade,cb0*shade,1,sw,flutBase*(cq>0?1:.5),ph)
      }
      g.quad(base,base+1,base+2,base+3);g.tile=0}}
  return g}

interface Palm{H:number;trunk:number;base:number;bark:number;ring:number;bend:number;fronds:number;len:number;width:number;vee:number;plume?:number;hang:number;dark:number;light:number;shaft?:number;nuts?:boolean;fan?:boolean;skirt?:number}
function palm(d:Palm,seed:number,lod:number){
  const r=mulberry(seed*733+3),g=new PlantGeo(lod,0,2),{H}=d,bark=rgb(d.bark),dk=rgb(d.dark),lt=rgb(d.light),a0=r()*6.28,bend=d.bend*(.6+.7*r())*H,n=lod===0?18:lod===1?7:3;
  const at=(t:number):V=>{const b=bend*Math.pow(t,1.7);return[Math.cos(a0)*b,t*H,Math.sin(a0)*b]};const sw=(p:V)=>.42*Math.pow(clamp(p[1]/H,0,1.2),2);
  const rad=(t:number)=>d.trunk*(1+d.base*Math.exp(-t*H/.55))*(d.shaft?1+.12*Math.sin(t*3.1):1-.35*t);
  // Leaf scars ring the trunk.
  if(lod===0){const pts:V[]=[],R:number[]=[];const k=Math.round(H*3.2);for(let i=0;i<=k;i++){const t=i/k;pts.push(at(t));R.push(rad(t)*(i%2?1:1+d.ring*.09))}pts[0][1]=-.4;g.tube(pts,R,9,(p,_n,q)=>sc(bark,(Math.round(q*k)%2?1:1-d.ring*.45)*(.9+.2*Math.sin(p[1]*1.7+p[0]*9))),sw)}
  else{const pts=Array.from({length:n},(_,i)=>at(i/(n-1)));pts[0][1]=-.4;g.tube(pts,pts.map((_,i)=>rad(i/(n-1))),lod===1?6:3,()=>sc(bark,.86),sw)}
  let top=at(1);if(d.shaft){const h=d.shaft,q=[0,.15,.6,1],w=[1,1.12,.8,.42];const pts=q.map(k=>[top[0],top[1]+k*h,top[2]] as V);g.tube(pts,w.map(k=>k*d.trunk*1.02),lod===0?10:lod===1?6:3,(_p,_n,k)=>mix(rgb(0x6f8d45),rgb(0x8ea34f),k),sw);top=[top[0],top[1]+h*.93,top[2]]}
  const F=Math.round(d.fronds*(lod===0?1:lod===1?.95:.72)),S=lod===0?9:lod===1?5:3;
  for(let i=0;i<F;i++){// The oldest fronds droop below the level, and the last few are dead: brown, hanging against the trunk.
    const q=(i+.5)/F,dead=!d.fan&&!d.skirt&&q>.9,a=i*2.39996+r()*.3+a0,el=dead?-1.2-.25*r():lerp(1.35,d.skirt?-1.1:-.62,Math.pow(q,.9))+(r()-.5)*.42,L=d.len*(q<.12?.72:.74+.4*r())*(r()<.08?.55:1),old=smooth(.72,1,q),hg=d.hang*(.65+.7*r())*(dead?.25:1+.5*old);const col=mix(mix(lt,dk,clamp(q*.8+r()*.3,0,1)),rgb(d.fan?0x8f7d55:dead?0x6e5a40:0x8d8a45),d.skirt&&q>.8||dead?.92:old*.4);
    if(d.fan){const pl=L*.62,e:V=[top[0]+Math.cos(a)*Math.cos(el)*pl,top[1]+Math.sin(el)*pl-pl*.12,top[2]+Math.sin(a)*Math.cos(el)*pl];if(lod<2)g.tube([top,bez(top,[lerp(top[0],e[0],.5),lerp(top[1],e[1],.5)+.12,lerp(top[2],e[2],.5)],e,.5),e],[.03,.024,.016],3,()=>sc(lt,.9),sw);
      const s=L*.5,dir=new T.Vector3(Math.cos(a)*Math.cos(el-.35),Math.sin(el-.35),Math.sin(a)*Math.cos(el-.35)),X=new T.Vector3(-Math.sin(a),0,Math.cos(a)),nn=new T.Vector3().crossVectors(X,dir);if(nn.y<0)nn.negate();const id:number[]=[],K=lod===0?4:2;const t={sway:sw(e),flut:.05,ph:r()};
      for(let y=0;y<=K;y++)for(let x=0;x<=K;x++){const u=x/K,v=y/K,cu=(u-.5)*2,cv=(v-.42)*2,rr=Math.hypot(cu,cv),fold=Math.abs(cu)*.32-rr*rr*.34,p:V=[e[0]+X.x*cu*s+dir.x*cv*s+nn.x*fold*s,e[1]+dir.y*cv*s+nn.y*fold*s-rr*rr*s*.16,e[2]+X.z*cu*s+dir.z*cv*s+nn.z*fold*s];id.push(g.vert(p,[nn.x+Math.cos(a)*.3,nn.y+.4,nn.z+Math.sin(a)*.3],cellUV(CELL.fan,u,v),sc(col,.75+.35*rr),.9,{...t,flut:.05*rr}))}
      for(let y=0;y<K;y++)for(let x=0;x<K;x++){const j=y*(K+1)+x;g.quad(id[j],id[j+1],id[j+K+2],id[j+K+1])}continue}
    const mids:V[]=[],dirs:V[]=[];let p:V=[top[0],top[1],top[2]],e=el;for(let k=0;k<=S;k++){mids.push([...p]);const c=Math.cos(e),dv:V=[Math.cos(a)*c,Math.sin(e),Math.sin(a)*c];dirs.push(dv);p=[p[0]+dv[0]*L/S,p[1]+dv[1]*L/S,p[2]+dv[2]*L/S];e-=hg*(1+.5*Math.cos(el))/S*(.55+k/S)}
    const X:V=[-Math.sin(a),0,Math.cos(a)],ph=r(),tw=(r()-.5)*.5,roll=(r()-.5)*.9;const lay=d.plume&&lod<2?[d.vee,-d.plume]:lod===0?[d.vee,d.vee+.5]:[d.vee];
    for(const[j,v0]of lay.entries())for(const s of[-1,1]){const side=mids.map((_,k)=>{const D=dirs[k],nn:V=[-D[1]*Math.cos(a),Math.cos(Math.asin(clamp(D[1],-1,1))),-D[1]*Math.sin(a)],v=v0+(k/S)*.35+s*tw*.6+s*roll*k/S,w=d.width*(j&&!d.plume?.8:1)*(.55+.62*Math.sin(Math.PI*Math.min(1,.10+k/S*.80)))/* short leaflets at the stalk and the tip, the longest at mid frond */*(.86+.28*ph);return[(X[0]*s*Math.cos(v)-nn[0]*Math.sin(v))*w,(X[1]*s*Math.cos(v)-nn[1]*Math.sin(v))*w,(X[2]*s*Math.cos(v)-nn[2]*Math.sin(v))*w] as V});
      g.strip(mids,side,CELL.frond,2,k=>sc(col,(.62+.5*k)*(j?.78:1)),q=>[(q[0]-top[0])*.5+dirs[0][0]*.2,1.1+(q[1]-top[1])*.35,(q[2]-top[2])*.5],k=>({sway:sw(top)+k*k*.22,flut:.03+.05*k,ph}),.85)}
    if(lod===0)g.tube(mids.filter((_,k)=>k%2===0),mids.filter((_,k)=>k%2===0).map((_,k,m)=>lerp(.045,.008,k/(m.length-1))),3,()=>mix(col,rgb(0xa8a860),.6),()=>sw(top))}
  if(d.nuts&&lod<2)for(let i=0;i<9;i++){const a=i*.9+r(),k=d.trunk*1.1+.16*r(),y=top[1]-.35-.35*r(),o:V=[top[0]+Math.cos(a)*(k+.1),y,top[2]+Math.sin(a)*(k+.1)];g.tube([[o[0],o[1]+.13,o[2]],[o[0],o[1]+.06,o[2]],[o[0],o[1]-.06,o[2]],[o[0],o[1]-.14,o[2]]],[.02,.1,.115,.03],lod?4:6,()=>i%3?rgb(0x7d8f3c):rgb(0x9a7b3a),()=>sw(o))}
  return g}

/** Low plants. Height is nominal; callers scale. */
function low(kind:string,seed:number,lod:number){
  const r=mulberry(seed*911+19),g=new PlantGeo(lod,1),K=lod===0?1:lod===1?.4:.14;
  const dome=(H:number,R:number,n:number,s:number,cell:number,dk:number,lt:number,fl?:{cell:number;col:number[];share:number},arch=0)=>{const a=rgb(dk),b=rgb(lt),m=Math.max(4,Math.round(n*K)),k=s*(lod===0?1:lod===1?1.5:2.3);for(let i=0;i<m;i++){const v=rnd3(r);v[1]=Math.abs(v[1]);const q=.7+.35*r(),o:V=[v[0]*R*q,H*(.12+v[1]*.8*q),v[2]*R*q];if(arch)o[1]+=arch*(r()-.6)*H*.5;vN.set(v[0]+(r()-.5)*.8,v[1]+.35,v[2]+(r()-.5)*.8).normalize();vX.crossVectors(vN,n0.set(r()-.5,.1,r()-.5)).normalize();vY.crossVectors(vN,vX);if(vY.y<0)vY.negate();const f=!!fl&&r()<fl.share&&v[1]>.05,z=k*(.8+.4*r())*(f&&fl!.cell===CELL.flower?.5:1);const c=f?sc(rgb(fl!.col[i%fl!.col.length]),.8+.3*r()):sc(mix(a,b,r()),.45+.6*v[1]);
      g.card(o,[vX.x*z,vX.y*z,vX.z*z],[vY.x*z,vY.y*z,vY.z*z],f?fl!.cell:cell,c,p=>[p[0]/R,.35+p[1]/H*.9,p[2]/R],{sway:.05*v[1],flut:.02,ph:r()},1,.7)}};
  const rosette=(n:number,L:number,w:number,e0:number,e1:number,hang:number,col:[number,number],cell:number)=>{const m=Math.max(5,Math.round(n*(lod===0?1:lod===1?.6:.4))),S=lod===0?5:lod===1?3:2;for(let i=0;i<m;i++){const a=i*2.39996+r()*.2,q=i/m;let e=lerp(e0,e1,q)+(r()-.5)*.15;const l=L*(.8+.3*r()),mids:V[]=[],side:V[]=[];let p:V=[Math.cos(a)*.04,.05,Math.sin(a)*.04];const c=mix(rgb(col[0]),rgb(col[1]),r());for(let k=0;k<=S;k++){const t=k/S,ww=w*(.35+1.3*Math.sin(Math.min(1,t*1.1+.12)*2.8))*(t>.98?.15:1);mids.push([p[0]+Math.sin(a)*ww/2,p[1],p[2]-Math.cos(a)*ww/2]);side.push([-Math.sin(a)*ww,.0,Math.cos(a)*ww]);p=[p[0]+Math.cos(a)*Math.cos(e)*l/S,p[1]+Math.sin(e)*l/S,p[2]+Math.sin(a)*Math.cos(e)*l/S];e-=hang/S*(.5+t)}
      g.strip(mids,side,cell,1,k=>sc(c,.5+.6*k),q=>[q[0],.9,q[2]],k=>({sway:.05*k*k,flut:.02*k,ph:r()}),.9)}};
  if(kind==='shrub')[()=>dome(1.1,.75,120,.24,CELL.oval,0x3c5a22,0x7f9a3e),()=>dome(.95,.8,120,.24,CELL.pinnate,0x34552a,0x6d9040),()=>dome(1.05,.7,120,.23,CELL.oval,0x3a5a24,0x86a044,{cell:CELL.flower,col:[0x93463a,0x9c5a48],share:.12})][seed%3]();
  else if(kind==='bougainvillea')dome(1.3,.95,150,.27,CELL.oval,0x35552a,0x688a3a,{cell:CELL.bract,col:seed%3===1?[0xb4688a,0xc99aac]:seed%3===2?[0xb06a48,0xa85560]:[0x9a3f72,0xae5c86],share:.40},.45);
  else if(kind==='fern'){rosette(22,1.15,.17,1.35,.25,1.5,[0x476f26,0x7d9a3e],CELL.solid)}
  else if(kind==='hedge'){ // One metre along z, one high, one wide. Scaled to fit.
    const dk=rgb(0x2c4a1c),lt=rgb(0x6d8c38);const s=cellUV(CELL.hedge,0,0);void s;for(const[x,nx]of[[-.5,-1],[.5,1]]as const){const id=[[x,-.05,-.5,0,0],[x,-.05,.5,1,0],[x,.97,.5,1,1],[x,.97,-.5,0,1]].map(q=>g.vert([q[0]*.94,q[1],q[2]],[nx,.25,0],cellUV(CELL.hedge,q[3],q[4]),q[4]?mix(dk,lt,.35):sc(dk,.5),.3,{sway:0,flut:0,ph:0}));g.quad(id[0],id[1],id[2],id[3])}
    {const id=[[-.47,.95,-.5,0,0],[.47,.95,-.5,1,0],[.47,.95,.5,1,1],[-.47,.95,.5,0,1]].map(q=>g.vert([q[0],q[1],q[2]],[0,1,0],cellUV(CELL.hedge,q[3],q[4]),mix(dk,lt,.6),.3,{sway:0,flut:0,ph:0}));g.quad(id[0],id[1],id[2],id[3])}
    // Ends, and a dark green core behind the leaves, so no gap looks into a hollow box.
    for(const e of[-.49,.49]){const id=[[-.47,-.05,0,0],[.47,-.05,1,0],[.47,.95,1,1],[-.47,.95,0,1]].map(q=>g.vert([q[0],q[1],e],[0,.25,Math.sign(e)],cellUV(CELL.hedge,q[2],q[3]),q[3]?mix(dk,lt,.35):sc(dk,.5),.3,{sway:0,flut:0,ph:0}));g.quad(id[0],id[1],id[2],id[3])}
    {const C=mix(dk,lt,.12),w=.40,t=.89,l=.45,F:[V,V[]][]=[[[-1,.2,0],[[-w,-.05,-l],[-w,-.05,l],[-w,t,l],[-w,t,-l]]],[[1,.2,0],[[w,-.05,-l],[w,-.05,l],[w,t,l],[w,t,-l]]],[[0,1,0],[[-w,t,-l],[w,t,-l],[w,t,l],[-w,t,l]]],[[0,.2,-1],[[-w,-.05,-l],[w,-.05,-l],[w,t,-l],[-w,t,-l]]],[[0,.2,1],[[-w,-.05,l],[w,-.05,l],[w,t,l],[-w,t,l]]]];
      for(const[n,q]of F){const id=q.map(v=>g.vert(v,n,cellUV(CELL.solid,.5,.5),sc(C,v[1]>.5?.8:.45),.3,{sway:0,flut:0,ph:0}));g.quad(id[0],id[1],id[2],id[3])}}
    const m=lod===0?96:lod===1?26:0,z=lod===0?.15:.26;for(let i=0;i<m;i++){const f=r(),t=r(),y=r(),o:V=f<.36?[(t-.5),1,(y-.5)]:f>.92?[t-.5,y*.95,f>.96?.5:-.5]:[f<.64?-.5:.5,y*.95,t-.5],nx:V=f<.36?[0,1,0]:f>.92?[0,.3,f>.96?1:-1]:[f<.64?-1:1,.3,0];vN.set(nx[0]+(r()-.5),nx[1]+(r()-.5)*.8,(r()-.5)).normalize();vX.crossVectors(vN,n0.set(.3,.9,r())).normalize();vY.crossVectors(vN,vX);g.card(o,[vX.x*z,vX.y*z,vX.z*z],[vY.x*z,vY.y*z,vY.z*z],CELL.oval,sc(mix(dk,lt,r()),.55+.55*o[1]),()=>nx,{sway:.01,flut:.012,ph:r()},1,.85)}}
  else if(kind==='heliconia'){for(let i=0;i<(lod===0?13:lod===1?9:5);i++){const a=i*2.39996,b=.12+.3*r(),h=1.0+.7*r(),e=1.25-.35*r(),o:V=[Math.cos(a)*b,0,Math.sin(a)*b],t:V=[o[0]+Math.cos(a)*.16,h*.40,o[2]+Math.sin(a)*.16];if(lod<2)g.tube([o,[lerp(o[0],t[0],.25),h*.2,lerp(o[2],t[2],.25)],t],[.013,.012,.008],lod?3:5,()=>rgb(0x93a65c),()=>0);const S=lod===0?4:2,mids:V[]=[],side:V[]=[];let p=t,q=e;for(let k=0;k<=S;k++){const w=.32;mids.push([p[0]+Math.sin(a)*w/2,p[1],p[2]-Math.cos(a)*w/2]);side.push([-Math.sin(a)*w,0,Math.cos(a)*w]);p=[p[0]+Math.cos(a)*Math.cos(q)*h*.6/S,p[1]+Math.sin(q)*h*.6/S,p[2]+Math.sin(a)*Math.cos(q)*h*.6/S];q-=1.3/S}
      const c=mix(rgb(0x4a7a2a),rgb(0x86a840),r()),base=g.vc;mids.forEach((m,k)=>{const v=k/S,sd=side[k];for(const u of[0,1])g.vert([m[0]+sd[0]*u,m[1]+(u?0:0),m[2]+sd[2]*u],[Math.cos(a)*.3,1,Math.sin(a)*.3],cellUV(CELL.paddle,u,v),sc(c,.6+.5*v),1,{sway:.08*v,flut:.02*v,ph:i/13});if(k)g.quad(base+k*2-2,base+k*2-1,base+k*2+1,base+k*2)})}
    for(let i=0;i<(lod===0?5:2);i++){const a=i*1.9+.5,b=.25+.15*r(),h=.75+.5*r(),x=Math.cos(a)*b,z=Math.sin(a)*b;for(let k=0;k<(lod===0?6:2);k++){const s=k%2?1:-1,y=h+k*.075,l=.13-.012*k,q=a+1.57;g.tube([[x,y,z],[x+Math.cos(q)*s*l*.6,y+.035,z+Math.sin(q)*s*l*.6],[x+Math.cos(q)*s*l,y+.09,z+Math.sin(q)*s*l]],[.022,.02,.002],lod===0?4:3,(_p,_n,t)=>mix(rgb(0xa8402a),rgb(0xc79a45),t),()=>.04)}if(lod===0)g.tube([[x*.6,0,z*.6],[x*.85,h*.5,z*.85],[x,h+.4,z]],[.010,.009,.007],4,(_p,_n,t)=>mix(rgb(0x8f9a58),rgb(0xa85a34),t),()=>.03)}}
  else if(kind==='bracken'){ // Ferns of the forest floor: arching fronds, two rows of leaflets each.
    const m=lod===0?13:lod===1?9:6,S=lod===0?12:lod===1?6:2,dk=rgb(0x3f6424),lt=rgb(0x86a044);for(let i=0;i<m;i++){const a=i*2.39996+r()*.4,L=.75+.5*r(),e0=1.25-.75*(i/m)+(r()-.5)*.2,col=mix(dk,lt,r()),ph=r(),mids:V[]=[],l:V[]=[],q:V[]=[];let p:V=[Math.cos(a)*.04,-.02,Math.sin(a)*.04],e=e0;for(let k=0;k<=S;k++){mids.push([...p]);const w=.21*(lod===2?1.2:1),dn=w*(.22+.38*k/S),tw=w*(ph-.5)*(.4+.9*k/S);/* Folded along the rib and twisted a little, each its own way, or a frond is a flat strip. */l.push([-Math.sin(a)*w,-dn+tw,Math.cos(a)*w]);q.push([Math.sin(a)*w,-dn-tw,-Math.cos(a)*w]);p=[p[0]+Math.cos(a)*Math.cos(e)*L/S,p[1]+Math.sin(e)*L/S,p[2]+Math.sin(a)*Math.cos(e)*L/S];e-=1.75/S*(.5+k/S)}
      for(const s of[l,q])g.strip(mids,s,CELL.frond,2,k=>sc(col,.45+.6*k),v=>[v[0]*.5,1,v[2]*.5],k=>({sway:.05*k,flut:.03*k,ph}),.95)}}
  else if(kind==='reed'){const m=lod===0?30:lod===1?12:5;for(let i=0;i<m;i++){const a=r()*6.283,q=.55*Math.sqrt(r()),h=1.5*(.6+.5*r()),w=.34*(lod===2?1.7:lod===1?1.25:1),f=r()*6.283,ln=.18*r(),o:V=[Math.cos(a)*q+Math.cos(f)*ln*.5,h/2-.05,Math.sin(a)*q+Math.sin(f)*ln*.5];g.card(o,[Math.cos(f+1.57)*w,0,Math.sin(f+1.57)*w],[Math.cos(f)*ln,h/2,Math.sin(f)*ln],CELL.blade,mix(rgb(0x4f6a2c),rgb(0x98a052),r()),()=>[Math.cos(a)*.3,1,Math.sin(a)*.3],{sway:.12,flut:.03,ph:r()},1,.5)}}
  else if(kind==='sapling'){ // A young tree of the forest floor: thin stem, few big sprays.
    // Whippy and never straight; some fork low, so no two read as the same pole.
    const h=2.6,b=r()*6.28,top:V=[Math.cos(b)*(.3+.35*r()),h,Math.sin(b)*(.3+.35*r())],b2=b+1.5+r()*2,kx=(.10+.16*r()),st=(t:number):V=>[top[0]*t*t+Math.cos(b2)*kx*Math.sin(t*3.1)+.03*Math.sin(t*9+b),h*t,top[2]*t*t+Math.sin(b2)*kx*Math.sin(t*3.1)],bk=mix(rgb(0x857a66),rgb(0xa89d86),r());if(lod<2){const N=lod?4:8,P1=Array.from({length:N},(_,k)=>st(k/(N-1)));P1[0][1]=-.1;g.tube(P1,P1.map((_,k)=>lerp(.015,.004,k/(N-1))),lod?3:5,()=>bk,p=>.03*p[1]);if(seed%2){const s0=st(.3),e:V=[s0[0]+Math.cos(b2+2)*.55,h*.78,s0[2]+Math.sin(b2+2)*.55];g.tube([s0,bez(s0,[s0[0]*.6+e[0]*.4,h*.6,s0[2]*.6+e[2]*.4],e,.5),e],[.010,.007,.003],lod?3:4,()=>bk,p=>.03*p[1])}}const m=lod===0?34:lod===1?15:7;for(let i=0;i<m;i++){const q=(i+.5)/m,a=i*2.39996,y=h*(.38+.66*q),l=(.25+.65*Math.sin(Math.min(1,q*1.15)*2.6))*(.7+.5*r()),o:V=[top[0]*q+Math.cos(a)*l,y-.12*l,top[2]*q+Math.sin(a)*l],z=(lod===0?.26:lod===1?.38:.6)*(.8+.4*r());g.tile=seed%2?0:1;g.card(o,[Math.cos(a)*z,-.25*z,Math.sin(a)*z],[-Math.sin(a)*z,(r()-.5)*.4*z,Math.cos(a)*z],seed%2?CELL.pinnate:CELL.oval,sc(mix(rgb(0x38561f),rgb(0x7e9a40),r()),.5+.5*q),()=>[Math.cos(a)*.4,1,Math.sin(a)*.4],{sway:.06,flut:.03,ph:r()},1,.8)}g.tile=0}
  else if(kind==='litter'){ // Dull brown to tan, now and then a leaf still yellow or red.
    const m=lod===0?4:lod===1?3:2;for(let i=0;i<m;i++){const a=r()*6.283,q=.7*Math.sqrt(r())*(i?1:.2),odd=i===m-1&&lod<2&&seed%3===0,z=(odd?.24:.5+.3*r()),f=r()*6.283,o:V=[Math.cos(a)*q,.025+.012*i,Math.sin(a)*q];g.card(o,[Math.cos(f)*z,0,Math.sin(f)*z],[-Math.sin(f)*z,0,Math.cos(f)*z],CELL.litter,odd?rgb([0xa08a3e,0x8a4a30][seed/3&1]):mix(rgb(0x4f473e),rgb(0x91846f),r()),()=>[0,1,0],{sway:0,flut:0,ph:0},.12,1)}}
  else if(kind==='tuft'){const m=lod===0?16:lod===1?7:3;for(let i=0;i<m;i++){const a=r()*6.283,q=.26*Math.sqrt(r()),h=.2*(.5+.8*r()),f=r()*6.283,w=.13*(lod===2?1.8:1),ln=.09*r();g.card([Math.cos(a)*q+Math.cos(f)*ln*.5,h/2-.01,Math.sin(a)*q+Math.sin(f)*ln*.5],[Math.cos(f+1.57)*w,0,Math.sin(f+1.57)*w],[Math.cos(f)*ln,h/2,Math.sin(f)*ln],CELL.blade,mix(rgb(seed%2?0x6f7a38:0x4d6c26),rgb(seed%2?0xa89e62:0x86983f),r()),()=>[Math.cos(a)*.3,1,Math.sin(a)*.3],{sway:.03,flut:.01,ph:r()},1,.6)}}
  else if(kind==='clover'){const m=lod===0?7:lod===1?4:2;for(let i=0;i<m;i++){const a=r()*6.283,q=.42*Math.sqrt(r()),f=r()*6.283,z=(.2+.14*r())*(lod===2?1.5:1),o:V=[Math.cos(a)*q,.028+.02*r(),Math.sin(a)*q];g.tile=2;g.card(o,[Math.cos(f)*z,.02,Math.sin(f)*z],[-Math.sin(f)*z,.0,Math.cos(f)*z],seed%2?CELL.pinnate:CELL.oval,mix(rgb(0x3c5e22),rgb(0x6d8c3a),r()),()=>[0,1,0],{sway:0,flut:0,ph:0},.6,1)}g.tile=0}
  else if(kind==='mulch'){const n=lod===0?18:9,c=rgb([0x57554a,0x5e5b4e,0x767264][seed%3]),s=cellUV(CELL.solid,.5,.5),no={sway:0,flut:0,ph:0};const o=g.vert([0,.07,0],[0,1,0],s,c,0,no);const id:number[]=[];for(const[k,y]of[[.6,.05],[1.12,.012]]as const)for(let i=0;i<n;i++){const a=i/n*6.283,q=k*(.92+.12*Math.sin(a*3+seed)+.07*Math.sin(a*7+seed*2));id.push(g.vert([Math.cos(a)*q,y,Math.sin(a)*q],[Math.cos(a)*.2,1,Math.sin(a)*.2],s,sc(c,.85+.3*r()),k>1?.043:.012,no))}for(let i=0;i<n;i++){const j=(i+1)%n;g.tri(o,id[j],id[i]);g.quad(id[i],id[j],id[n+j],id[n+i])}}
  else if(kind==='pit'){ // Tree pit in paving, 1.5 m: soil, a concrete kerb, and bars on one kind.
    const s=cellUV(CELL.solid,.5,.5),no={sway:0,flut:0,ph:0},box=(x0:number,z0:number,x1:number,z1:number,y:number,c:V)=>{const top=[[x0,y,z0],[x0,y,z1],[x1,y,z1],[x1,y,z0]].map(p=>g.vert(p as V,[0,1,0],s,c,0,no));g.quad(top[0],top[1],top[2],top[3]);const e:[V,V,V][]=[[[x0,0,z0],[x1,0,z0],[0,0,-1]],[[x1,0,z0],[x1,0,z1],[1,0,0]],[[x1,0,z1],[x0,0,z1],[0,0,1]],[[x0,0,z1],[x0,0,z0],[-1,0,0]]];if(lod<2)for(const[a,b,n]of e){const q=[[a[0],-.02,a[2]],[a[0],y,a[2]],[b[0],y,b[2]],[b[0],-.02,b[2]]].map(p=>g.vert(p as V,n,s,sc(c,.8),0,no));g.quad(q[0],q[1],q[2],q[3])}};
    const k=.75,w=.09,cc=rgb(0x9a958a),st=rgb(0x3c3a37);box(-k,-k,k,k,.018,rgb(0x43352a));box(-k-w,-k-w,k+w,-k,.05,cc);box(-k-w,k,k+w,k+w,.05,cc);box(-k-w,-k,-k,k,.05,cc);box(k,-k,k+w,k,.05,cc);if(seed%2===0&&lod<2)for(let i=0;i<13;i++){const x=-k+(i+.5)*2*k/13;for(const q of Math.abs(x)<.4?[[-k,-.42],[.42,k]]:[[-k,k]])box(x-.026,q[0],x+.026,q[1],.042,st)}}
  return g}

const dome=(top:number,drop:number,p=2.2)=>(q:number)=>top-drop*Math.pow(q,p);
/** Nominal height, trunk radius for collision, and how many shapes each kind has. */
export const KINDS:Record<string,{H:number;post:number;cls:0|1;n:number;/** The first so many shapes are for streets and parks, with crowns pruned up. The rest are for forest. */ street?:number;make:(seed:number,lod:number)=>PlantGeo}>={
  raintree:{H:14,post:.62,cls:0,n:3,make:(s,l)=>leafy({H:14,R:[11.5,10.2,11][s%3],fork:[.2,.27,.17][s%3],trunk:.55,limbs:[7,6,5][s%3],clumps:138,cr:1.45,flat:.6,bunch:[22,17,15][s%3],br:[.25,.28,.3][s%3],bf:[.46,.56,.44][s%3],top:dome([.96,1,.98][s%3],[.34,.4,.22][s%3],2.4),thick:q=>[.2,.3,.36][s%3]-.05*q,cell:CELL.rain,lay:.32,dark:0x415529,light:0x87964f,bark:0x5c5a53,moss:.55,ferns:7,lean:.07,cards:17,ragged:1.1,low:.32},s,l)},
  angsana:{H:15,post:.5,cls:0,n:4,street:2,make:(s,l)=>s<2?leafy({H:15,R:7.2,fork:.33,trunk:.44,limbs:6,clumps:104,cr:1.35,flat:.85,bunch:s?13:16,br:s?.35:.31,bf:.74,top:dome(1,.27,2.2),thick:q=>.34-.06*q,ragged:1.7,low:.32,gaps:.17,lean:.05,cell:CELL.pinnate,lay:.08,droop:.4,dark:0x3a5326,light:0x7a9442,bark:0x746b5e,moss:.25,cards:20},s,l)
    :leafy({H:15,R:6.4,fork:.46,trunk:.40,limbs:6,clumps:96,cr:1.4,flat:.9,bunch:s===2?14:10,br:s===2?.36:.44,bf:s===2?1.18:.98,top:dome(1,s===2?.42:.24,1.6),thick:q=>.5-.05*q,ragged:2.4,gaps:.1,lean:.12,cell:CELL.pinnate,lay:.05,droop:.7,dark:0x38502a,light:0x76903f,bark:0x958f80,moss:.25,cards:21},s,l)},
  tembusu:{H:17,post:.48,cls:0,n:4,street:2,make:(s,l)=>s<2?leafy({H:17,R:5.6,fork:.34,trunk:.42,limbs:7,clumps:104,cr:1.15,flat:.8,bunch:s?17:20,br:.31,bf:.7,top:dome(1,.42,1.5),thick:q=>.5-.26*q,gaps:.16,cell:CELL.oval,lay:.12,dark:0x3c5828,light:0x9aa84e,bark:0x4a453e,moss:.15,ragged:1.7,low:.29,cards:21},s,l)
    :leafy({H:17,R:s===3?4.8:5.4,fork:s===3?.58:.46,trunk:.36,limbs:s===3?5:7,clumps:s===3?74:92,cr:1.25,flat:.8,bunch:s===3?8:15,br:s===3?.46:.36,bf:s===3?1.2:1.02,top:s===3?dome(1,.2,2):dome(1,.46,1.4),thick:s===3?q=>.28-.06*q:q=>.55-.1*q,gaps:.12,lean:.1,cell:CELL.oval,lay:.08,dark:0x3d5a2a,light:0x94a24c,bark:0xa8a192,moss:.15,ragged:2.4,cards:22},s,l)},
  yellowflame:{H:13,post:.36,cls:0,n:3,make:(s,l)=>leafy({H:13,R:s===2?5.6:6.6,fork:s===2?.38:.3,trunk:.32,limbs:s===2?5:6,clumps:s===2?86:104,cr:1.2,flat:.7,bunch:s===2?10:17,br:s===2?.4:.3,bf:s===2?.72:.6,top:dome(1,s===2?.42:.32,s===2?1.5:2),thick:q=>(s===2?.44:.36)-.1*q,cell:CELL.rain,lay:.2,dark:0x3a5727,light:0x789244,bark:0x857a6b,flowers:{cell:CELL.flower,col:0xb8952f,share:s%2?.13:0},ragged:1.5,low:.32,cards:21},s,l)},
  // Giants that stand out of the roof of the forest: a bare pale trunk, then heads of leaves with sky between them.
  emergent:{H:30,post:.6,cls:0,n:2,make:(s,l)=>leafy({H:30,R:s?6.4:7.8,fork:s?.66:.58,trunk:.5,limbs:s?5:7,clumps:s?78:104,cr:1.35,flat:.8,bunch:s?8:13,br:s?.42:.33,bf:.72,top:dome(1,s?.16:.2,2),thick:q=>s?.17:.22,gaps:.1,lean:.04,cell:CELL.oval,lay:.1,dark:0x3b5529,light:0x8a9a4a,bark:0xb3ac9d,ragged:2,cards:21},s+2,l)},
  // Albizia: pale limbs in a wide V, thin feathery leaves in layers.
  albizia:{H:26,post:.5,cls:0,n:1,make:(s,l)=>leafy({H:26,R:10.5,fork:.38,trunk:.44,limbs:6,clumps:96,cr:1.6,flat:.42,bunch:17,br:.24,bf:.36,top:dome(1,.2,1.8),thick:q=>.34-.1*q,gaps:.16,lean:.07,cell:CELL.rain,lay:.5,dark:0x516a33,light:0xa0ae5c,bark:0xbfb9aa,ragged:2,cards:15},s+4,l)},
  // A tree lost under climbers: leaves from top to bottom, in curtains.
  creeper:{H:12,post:.4,cls:0,n:2,make:(s,l)=>leafy({H:12,R:s?3.2:4.2,fork:.3,trunk:.3,limbs:4,clumps:128,cr:1.15,flat:1.25,top:dome(1,s?.62:.42,s?1.3:2.2),thick:q=>.98-(s?.5:.36)*Math.pow(q,1.5),gaps:.08,lean:.1,cell:s?CELL.oval:CELL.pinnate,lay:0,droop:1.1,dark:0x36502a,light:0x86984a,bark:0x958f80,reach:.6,ragged:2.6,cards:15},s+3,l)},
  // Bushes and young growth in one heap, down to the ground.
  thicket:{H:4,post:0,cls:0,n:2,make:(s,l)=>leafy({H:4,R:3.6,fork:.12,trunk:.07,limbs:5,clumps:92,cr:.7,flat:.8,bunch:s?9:13,br:s?.42:.34,bf:.8,top:dome(1,.52,1.6),thick:q=>.62-.1*q,gaps:.08,cell:s?CELL.pinnate:CELL.oval,lay:.08,dark:0x3a5427,light:0x8a9b48,bark:0x6d6557,ragged:2.6,cards:13},s+6,l)},
  seaalmond:{H:11,post:.3,cls:0,n:3,make:(s,l)=>leafy({H:11,R:5.4,fork:.4,trunk:.26,limbs:7,clumps:78,cr:1.2,flat:.3,top:q=>1.02-.6*Math.pow(q,1.15),thick:q=>.42*(1-q),cell:CELL.rosette,lay:.9,tiers:4,dark:0x40662a,light:0x93a83f,bark:0x73675a,flowers:{cell:CELL.rosette,col:0xa8482c,share:.05},reach:.75,cards:20,size:1.05},s,l)},
  casuarina:{H:17,post:.3,cls:0,n:3,make:(s,l)=>leafy({H:17,R:3.9,fork:.16,trunk:.26,limbs:9,clumps:88,cr:1.05,flat:1,top:q=>1.02-.66*Math.pow(q,1.2),thick:q=>.75*(1-q)+.12,cell:CELL.needle,lay:0,dark:0x4a5c3c,light:0x87966a,bark:0x6b5c4d,reach:.62,ragged:1.7,cards:11,wind:1.8,size:.95},s,l)},
  // Dead or dying, a few leaves left. Forest edges have one here and there.
  snag:{H:16,post:.3,cls:0,n:1,make:(s,l)=>leafy({H:16,R:4.4,fork:.5,trunk:.30,limbs:6,clumps:46,bunch:7,br:.26,bf:.6,cr:.8,flat:.7,top:dome(1,.35,1.6),thick:q=>.45-.1*q,gaps:.62,cell:CELL.pinnate,lay:.3,dark:0x55592e,light:0x98904e,bark:0x857d6d,reach:.8,ragged:2.6,lean:.1,cards:12},s+5,l)},
  mangrove:{H:6,post:.5,cls:0,n:3,make:(s,l)=>leafy({H:6,R:2.9,fork:.36,trunk:.13,limbs:6,clumps:58,cr:.82,flat:.7,top:dome(1,.3,2),thick:q=>.4-.1*q,cell:CELL.oval,lay:.3,dark:0x35552a,light:0x7f9a45,bark:0x6a5545,roots:13,cards:22,wind:.5},s,l)},
  frangipani:{H:5,post:.2,cls:0,n:3,make:(s,l)=>leafy({H:5,R:2.7,fork:.2,trunk:.15,limbs:6,clumps:40,cr:.72,flat:.5,top:dome(1,.32,2),thick:q=>.25-.08*q,cell:CELL.rosette,lay:.6,dark:0x46682c,light:0x89a848,bark:0x9a9184,flowers:{cell:CELL.flower,col:0xf2ead0,share:.2},cards:16,wind:.4,size:1.1},s,l)},
  coconut:{H:13,post:.24,cls:0,n:4,make:(s,l)=>palm({H:11.5,trunk:.17,base:.9,bark:0x8b8172,ring:1,bend:.2,fronds:27,len:5.0,width:.86,vee:.5,hang:1.35,dark:0x47682a,light:0x94a746,nuts:true},s,l)},
  royalpalm:{H:16,post:.34,cls:0,n:3,make:(s,l)=>palm({H:12.6,trunk:.27,base:.5,bark:0xb5b0a4,ring:.3,bend:.006,fronds:21,len:4.2,width:.66,vee:.35,plume:.45,hang:1.75,dark:0x3e6328,light:0x7c9c40,shaft:1.7},s,l)},
  fanpalm:{H:9,post:.24,cls:0,n:3,make:(s,l)=>palm({H:7.4,trunk:.18,base:.5,bark:0x857662,ring:.7,bend:.03,fronds:34,len:2.5,width:1,vee:0,hang:1,dark:0x3f6a2c,light:0x86a548,fan:true,skirt:1},s,l)},
  shrub:{H:1.1,post:.45,cls:1,n:3,make:(s,l)=>low('shrub',s,l)},fern:{H:.95,post:.3,cls:1,n:2,make:(s,l)=>low('fern',s,l)},
  bougainvillea:{H:1.4,post:.6,cls:1,n:3,make:(s,l)=>low('bougainvillea',s,l)},heliconia:{H:1.6,post:.35,cls:1,n:2,make:(s,l)=>low('heliconia',s,l)},hedge:{H:1,post:0,cls:1,n:2,make:(s,l)=>low('hedge',s,l)},
  bracken:{H:.8,post:0,cls:1,n:3,make:(s,l)=>low('bracken',s,l)},reed:{H:1.6,post:0,cls:1,n:2,make:(s,l)=>low('reed',s,l)},sapling:{H:2.7,post:0,cls:1,n:4,make:(s,l)=>low('sapling',s,l)},litter:{H:1,post:0,cls:1,n:4,make:(s,l)=>low('litter',s,l)},tuft:{H:.25,post:0,cls:1,n:2,make:(s,l)=>low('tuft',s,l)},clover:{H:1,post:0,cls:1,n:2,make:(s,l)=>low('clover',s,l)},mulch:{H:1,post:0,cls:1,n:3,make:(s,l)=>low('mulch',s,l)},pit:{H:1,post:0,cls:1,n:2,make:(s,l)=>low('pit',s,l)}};
const made=new Map<string,T.BufferGeometry>();
/** Height of the lower crown and reach of its outermost leaves, measured once per shape.
 * Ignore the lowest 1.2% of leaf cards when estimating the base of the canopy. */
const crowns=new Map<string,{base:number;radius:number}>();
export function crown(kind:string,variant:number){
  const key=kind+variant,known=crowns.get(key);if(known)return known;
  const g=plantGeometry(kind,variant,0),c=g.attributes.aC,p=g.attributes.position,y:number[]=[];
  let r2=0;
  for(let i=0;i<p.count;i+=4)if(c.getW(i)>.8){
    y.push(p.getY(i));r2=Math.max(r2,p.getX(i)**2+p.getZ(i)**2)
  }
  y.sort((a,b)=>a-b);
  const shape={base:y[y.length*.012|0]??0,radius:Math.sqrt(r2)};
  crowns.set(key,shape);return shape
}
export function plantGeometry(kind:string,variant:number,lod:number){const k=kind+variant+lod;let g=made.get(k);if(!g)made.set(k,g=shared(KINDS[kind].make(variant,lod).geometry()));return g}
