import {beforePixels} from '../core/forge';
import * as T from 'three';import {DEVICE,LEVEL,PHONE,pic} from '../core/level';import {spent} from '../core/boot';
import {mulberry} from '../core/geo';
/* One 2048 px atlas for every leaf in the game. Alpha is coverage and colour is premultiplied by it, so mip levels never pick up a
   dark fringe. Colour is a leaf's own against the plant's colour, which comes from its vertices: grey 0.6 is the plant's colour.
   Photographed leaves and sprays (public/tex/leaves.webp, scripts/assets/leaves.py) fill the cells they cover; the rest are drawn here. */
export const CELL={rain:0,pinnate:1,oval:2,rosette:3,frond:4,fan:6,needle:7,flower:8,fern:9,litter:10,solid:11,paddle:12,hedge:13,blade:14,bract:15} as const;
/** Drawn in cells of 512 whatever their real size. */const N=4,S=LEVEL.leaf/4;
export function cellUV(c:number,u:number,v:number,wide=1):[number,number]{const x=c%N,y=c/N|0,i=.012;return[(x+(i+(1-2*i)*u)*wide)/N,(y+i+(1-2*i)*(1-v))/N]}
/** Reads the atlas with the picture repeated `m` times across a card, each turned another way, so leaves stay the size of leaves.
    Only the full middle of the picture repeats, or its empty corners would show as a lattice, and `PlantGeo.card`
    turns the picture its own way on each card, or many cards together look woven. The card gets one ragged round edge. */
export const LEAF_GLSL=/* glsl */`vec4 leafAt(sampler2D t,vec2 uv,float m){if(m<1.5)return texture2D(t,uv);/* A little sharper than the filter would have it. */vec2 gx=dFdx(uv)*m*.83,gy=dFdy(uv)*m*.83,cl=floor(uv*4.),cd=fract(uv*4.),lc=cd*m/.70;lc.x+=.37*floor(lc.y);vec2 q=fract(lc);float h=fract(dot(floor(lc),vec2(.37,.61)));if(h>.5)q.x=1.-q.x;if(fract(h*3.7)>.5)q=q.yx;vec4 k=textureGrad(t,(cl+.15+.70*q)/4.,gx,gy);k.a*=1.-smoothstep(.66,.98,length(cd-.5)*2.86-1.1*(dot(k.rgb,vec3(.3,.6,.1))/max(k.a,.05)-.6)+.3*(h-.5));return k;}`;
let tex:T.DataTexture|null=null,photo:Promise<void>|null=null;
export function leafAtlas(){
  if(tex)return tex;
  const cv=document.createElement('canvas');cv.width=cv.height=N*S;const g=cv.getContext('2d')!;g.fillStyle='#000';g.fillRect(0,0,N*S,N*S);
  const r=mulberry(77),R=(a:number,b:number)=>a+(b-a)*r(),ink=(t:number)=>`rgb(${Math.max(20,Math.min(255,t|0))},255,0)`;
  /** Pointed leaf from (x,y) along angle a. `fat` moves the widest point towards the tip. */
  const leaf=(x:number,y:number,l:number,w:number,a:number,t:number,fat=.42,rib=true)=>{g.save();g.translate(x,y);g.rotate(a);g.fillStyle=ink(t);g.beginPath();g.moveTo(0,0);g.bezierCurveTo(l*fat*.5,-w*.62,l*(fat+.28),-w*.62,l,0);g.bezierCurveTo(l*(fat+.28),w*.62,l*fat*.5,w*.62,0,0);g.fill();
    if(rib&&w>9){g.fillStyle=ink(t*.78);g.beginPath();g.moveTo(0,0);g.bezierCurveTo(l*fat*.5,w*.62,l*(fat+.28),w*.62,l,0);g.fill();g.strokeStyle=ink(t*1.25);g.lineWidth=Math.max(1,w*.05);g.beginPath();g.moveTo(0,0);g.lineTo(l*.95,0);g.stroke()}g.restore()};
  const stem=(x:number,y:number,l:number,a:number,w:number,t:number)=>{g.strokeStyle=ink(t);g.lineWidth=w;g.beginPath();g.moveTo(x,y);g.lineTo(x+Math.cos(a)*l,y+Math.sin(a)*l);g.stroke()};
  const pinna=(x:number,y:number,l:number,a:number,n:number,lw:number,ll:number,t:number)=>{stem(x,y,l,a,1.6,t*.7);for(let i=1;i<=n;i++){const q=i/n,px=x+Math.cos(a)*l*q,py=y+Math.sin(a)*l*q,k=.65+.35*Math.sin(q*3.1);for(const s of[-1,1])leaf(px,py,ll*k,lw,a+s*1.15,t*R(.85,1.15),.5,false)}};
  const at=(c:number,f:()=>void,wide=1)=>{g.save();g.beginPath();g.rect(c%N*S,(c/N|0)*S,S*wide,S);g.clip();g.translate(c%N*S,(c/N|0)*S);if(S!==512)g.scale(S/512,S/512);f();g.restore()};
  // Sprays sit in a rough disc, darker ones first, so the cards read as depth.
  const disc=(n:number,rad:number,f:(x:number,y:number,a:number,t:number)=>void)=>{for(let i=0;i<n;i++){const b=i*2.39996+R(-.5,.5),k=rad*Math.sqrt(1-i/n)*R(.8,1.08);const t=80+150*i/n+R(-25,25);f(256+Math.cos(b)*k,256+Math.sin(b)*k,b+R(-.8,.8),t)}};
  // Rain tree: many small feathery leaves, so the edge of a card is a fringe and not a lobed outline.
  at(CELL.rain,()=>disc(84,214,(x,y,a,t)=>{const l=R(30,46);stem(x,y,l,a,1.4,t*.6);for(let i=0;i<4;i++){const q=.25+i*.25;for(const s of[-1,1])pinna(x+Math.cos(a)*l*q,y+Math.sin(a)*l*q,l*(.5-.12*Math.abs(q-.6)),a+s*R(.8,1.1),5,3.3,6.8,t)}}));
  // Leaflets stand apart along their stalk, or a spray closes up into one lobed blob.
  at(CELL.pinnate,()=>disc(54,206,(x,y,a,t)=>{const l=R(66,92),b=R(-.25,.25);stem(x,y,l,a,1.8,t*.6);for(let i=0;i<5;i++){const q=.18+i*.19;for(const s of[-1,1])leaf(x+Math.cos(a+b*q)*l*q,y+Math.sin(a+b*q)*l*q,R(22,31),R(8,11.5),a+s*R(.85,1.35),t*R(.72,1.25),.4)}leaf(x+Math.cos(a+b)*l,y+Math.sin(a+b)*l,30,11,a+b,t,.4)}));
  at(CELL.oval,()=>disc(176,218,(x,y,a,t)=>leaf(x,y,R(30,46),R(10,14.5),a+R(-.5,.5),t*R(.8,1.2))));
  at(CELL.hedge,()=>{for(let i=0;i<620;i++)leaf(R(-20,532),R(-20,532),R(38,56),R(20,28),R(0,6.28),50+190*i/620+R(-20,20));});
  at(CELL.rosette,()=>{for(let k=0;k<9;k++){const cx=[104,256,404,96,410,250,108,262,400][k],cy=[110,92,116,262,250,262,398,416,392][k],n=8;for(let i=0;i<n*2;i++){const a=i*2.39996+k;leaf(cx,cy,R(66,92)*(i<n?1:.7),R(27,34),a,90+110*i/(n*2)+R(-15,25),.62)}}});
  at(CELL.frond,()=>{const L=1000;for(let i=0;i<70;i++){const q=i/69,torn=R(0,1);if(q>.22&&torn<.10)continue;/* wind tears leaflets out and breaks others short, so the edge is a ragged comb, not a strap *//* leaflets lean together in bunches of five or so, and the sky shows between the bunches even from far off */const x=8+q*L*.985+(q>.12?10.5*Math.sin(i*1.19+1.3*Math.sin(i*.31)):0),len=470*Math.min(1,.42+q*3.2)*Math.pow(Math.max(0,1-Math.pow(q,2.4)*.95),.8),a=-(1.28-q*.72)+R(-.05,.05);const l=Math.min(len,486/Math.max(.3,Math.sin(-a)));leaf(x,511,l*(torn>.86?R(.5,.8):R(.86,1.04)),R(6.5,10),a,110+R(-45,95),.3,false)}g.fillStyle=ink(235);g.fillRect(0,503,L,9)},2);
  at(CELL.fan,()=>{const n=44;for(let i=0;i<n;i++){const a=-Math.PI/2+(i/(n-1)-.5)*5.0,l=248*(.8+.2*Math.cos((a+Math.PI/2)*.8));g.save();g.translate(256,268);g.rotate(a);g.fillStyle=ink(i%2?210:125);g.beginPath();g.moveTo(0,0);g.lineTo(l*.5,-12.5);g.lineTo(l*R(.93,1),-1.5);g.lineTo(l*R(.93,1),1.5);g.lineTo(l*.5,12.5);g.fill();g.restore()}});
  at(CELL.needle,()=>{for(let k=0;k<20;k++){const x0=R(60,450),y0=R(6,190);for(let i=0;i<9;i++){const a=Math.PI/2+R(-.8,.8),l=R(110,300);g.strokeStyle=ink(80+R(0,150));g.lineWidth=R(2,3.2);g.beginPath();g.moveTo(x0,y0);g.quadraticCurveTo(x0+Math.cos(a)*l*.6,y0+Math.sin(a)*l*.45,x0+Math.cos(a)*l*.72,y0+l);g.stroke()}}});
  const bloom=(x:number,y:number,s:number,t:number,n=5)=>{for(let i=0;i<n;i++)leaf(x,y,s,s*.8,i/n*6.283+t,t*R(.85,1.1),.6,false);g.fillStyle=ink(90);g.beginPath();g.arc(x,y,s*.16,0,7);g.fill()};
  at(CELL.flower,()=>{for(let i=0;i<150;i++){const a=i*2.39996,k=222*Math.sqrt(i/150)*R(.8,1.1);bloom(256+Math.cos(a)*k,256+Math.sin(a)*k,R(13,20),150+R(-50,100))}});
  at(CELL.bract,()=>{for(let i=0;i<230;i++){const a=R(0,6.28),k=222*Math.sqrt(r());bloom(256+Math.cos(a)*k,256+Math.sin(a)*k,R(14,23),110+R(-40,140),3)}});
  at(CELL.fern,()=>{for(let k=0;k<11;k++){const a=-Math.PI/2+(k/10-.5)*2.7,L=R(215,250);for(let i=0;i<26;i++){const q=i/25,b=a+Math.sign(k-5)*q*q*.55,x=256+Math.cos((a+b)/2)*L*q*1.0,y=470+Math.sin((a+b)/2)*L*q*1.7;for(const s of[-1,1])leaf(x,y,40*(1-q*.75),9,b+s*1.2,100+R(-20,110),.4,false)}}});
  // Fallen leaves lying apart, some curled dark, thinning out to nothing at the rim.
  at(CELL.litter,()=>{for(let i=0;i<78;i++){const k=246*Math.pow(r(),.8),b=R(0,6.28),l=R(18,34)*(k>170?.8:1);leaf(256+Math.cos(b)*k,256+Math.sin(b)*k,l,l*R(.36,.55),R(0,6.28),R(60,235),.45)}});
  at(CELL.solid,()=>{g.fillStyle='rgb(200,255,0)';g.fillRect(0,0,512,512)});
  at(CELL.paddle,()=>{leaf(256,508,492,300,-Math.PI/2,185,.36);g.strokeStyle=ink(120);g.lineWidth=2;for(let i=1;i<26;i++)for(const s of[-1,1]){const y=490-i*17;g.beginPath();g.moveTo(256,y);g.quadraticCurveTo(256+s*70,y-20,256+s*140,y-60);g.stroke()}g.fillStyle='#000';for(const[y,s]of[[330,1],[250,-1],[180,1]]){g.beginPath();g.moveTo(256+s*20,y);g.lineTo(256+s*190,y-76);g.lineTo(256+s*190,y-62);g.fill()}});
  at(CELL.blade,()=>{for(let i=0;i<26;i++)leaf(R(60,450),511,R(240,500),R(11,17),-Math.PI/2+R(-.32,.32),90+R(0,150),.25,false)});
  // Red is tone and green coverage in the drawing; the texture holds tone as grey, premultiplied, and coverage as alpha.
  const d=g.getImageData(0,0,N*S,N*S).data;for(let i=0;i<d.length;i+=4){d[i+3]=d[i+1];d[i+1]=d[i+2]=d[i]}if(PHONE)cv.width=cv.height=0;
  tex=new T.DataTexture(new Uint8Array(d.buffer),N*S,N*S);tex.flipY=false;tex.colorSpace=T.NoColorSpace;tex.anisotropy=4;tex.generateMipmaps=true;tex.minFilter=T.LinearMipmapLinearFilter;tex.magFilter=T.LinearFilter;tex.needsUpdate=true;/* On a phone the game asks for them once the landmarks stand (Game.start). The lab, which has no DEVICE, has nobody else to ask. */if(!PHONE||!DEVICE)loadLeaves();return tex}
/** Scanned bark, four in a 2x2 sheet (scripts/assets/leaves.py): 0 rough with lichen and moss, 1 ridged grey, 2 palm rings, 3 smooth with moss.
    Colour is the scan's own over its mean, stored as sqrt(c/4); until it loads, a flat grey that changes nothing. */
export const uBark={value:Object.assign(new T.DataTexture(new Uint8Array([128,128,128,255]),1,1),{needsUpdate:true}) as T.Texture};
const blobs=new Map<string,Promise<Blob>>();
const grab=(url:string)=>{const p=blobs.get(url);blobs.delete(url);return p??fetch(url).then(r=>r.blob())};
/** Phones: download the compressed leaf and bark bytes while the line is quiet, before decoding them at `landmark`. */
export function warmLeaves(){for(const u of[pic('/tex/leaves.webp'),pic('/tex/bark.webp')])if(!blobs.has(u)){const p=fetch(u).then(r=>r.blob());p.catch(()=>{blobs.delete(u)});blobs.set(u,p)}return Promise.allSettled(blobs.values())}
async function loadBark(){const b=await createImageBitmap(await grab(pic('/tex/bark.webp')),{colorSpaceConversion:'none'}),t=new T.Texture(b);t.flipY=false;t.colorSpace=T.NoColorSpace;t.wrapS=t.wrapT=T.ClampToEdgeWrapping;t.anisotropy=4;t.minFilter=T.LinearMipmapLinearFilter;t.needsUpdate=true;spent(t);uBark.value=t}
/** Lays the photographed cells over the drawn ones, and loads the bark. Await it before pictures of trees are baked; without it the drawn leaves stay. */
export function loadLeaves(){return photo??=lay()}
async function lay(){const bark=loadBark().catch(e=>console.warn('scanned bark did not load',e));try{if(!tex)await beforePixels();const t=leafAtlas(),b=await createImageBitmap(await grab(pic('/tex/leaves.webp')),{premultiplyAlpha:'none',colorSpaceConversion:'none',...PHONE?{resizeWidth:LEVEL.leaf,resizeHeight:LEVEL.leaf}:{}}),cv=document.createElement('canvas');cv.width=PHONE?LEVEL.leaf:b.width;cv.height=PHONE?LEVEL.leaf:b.height;
  await beforePixels();const g=cv.getContext('2d',{willReadFrequently:true})!;if(PHONE){/* Whatever size it came in. */g.drawImage(b,0,0,cv.width,cv.height);b.close()}else g.drawImage(b,0,0);const p=g.getImageData(0,0,cv.width,cv.height).data,o=t.image.data as Uint8Array,L=N*S;if(PHONE)cv.width=cv.height=0;
  for(let c=0;c<N*N;c++){const x0=c%N*S,y0=(c/N|0)*S;let any=false;for(let y=y0;y<y0+S&&!any;y+=8)for(let x=x0;x<x0+S;x+=8)if(p[(y*L+x)*4+3]){any=true;break}if(!any)continue;
    for(let y=y0;y<y0+S;y++)for(let x=x0;x<x0+S;x++){const i=(y*L+x)*4,a=p[i+3]/255;o[i]=p[i]*a+.5;o[i+1]=p[i+1]*a+.5;o[i+2]=p[i+2]*a+.5;o[i+3]=p[i+3]}}
  t.needsUpdate=true}catch(e){console.warn('photographed leaves did not load',e)}
  /* Photographed or drawn, this is the last word. The array has to live until now, because the drawn sheet may have gone to the card already. */if(PHONE&&tex){spent(tex);tex.needsUpdate=true}await bark}
