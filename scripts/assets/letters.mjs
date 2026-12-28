// Letter shapes for shop boards: node scripts/assets/letters.mjs <folder with the fonts> <han.json from letters_han.py>  writes src/kit/letterforms.ts
import fs from 'node:fs';
function font(file){const b=fs.readFileSync(file),n=b.readUInt16BE(4),t={};for(let i=0;i<n;i++){const o=12+i*16;t[b.toString('latin1',o,o+4)]=[b.readUInt32BE(o+8),b.readUInt32BE(o+12)]}
  const loca32=b.readInt16BE(t.head[0]+50),upm=b.readUInt16BE(t.head[0]+18),L=i=>t.glyf[0]+(loca32?b.readUInt32BE(t.loca[0]+i*4):b.readUInt16BE(t.loca[0]+i*2)*2),nh=b.readUInt16BE(t.hhea[0]+34);
  const c=t.cmap[0];let best=0;for(let i=0,m=b.readUInt16BE(c+2);i<m;i++){const o=c+b.readUInt32BE(c+4+i*8+4),f=b.readUInt16BE(o);if(f===4&&!best||f===12)best=o}
  const gid=u=>{const f=b.readUInt16BE(best);if(f===12){const k=b.readUInt32BE(best+12);for(let i=0;i<k;i++){const o=best+16+i*12,s=b.readUInt32BE(o),e=b.readUInt32BE(o+4);if(u>=s&&u<=e)return b.readUInt32BE(o+8)+u-s}return 0}
    const sc=b.readUInt16BE(best+6)/2;for(let i=0;i<sc;i++){const e=b.readUInt16BE(best+14+i*2);if(u<=e){const s=b.readUInt16BE(best+16+sc*2+i*2);if(u<s)return 0;const d=b.readInt16BE(best+16+sc*4+i*2),ro=best+16+sc*6+i*2,r=b.readUInt16BE(ro);if(!r)return(u+d)&65535;const g=b.readUInt16BE(ro+r+(u-s)*2);return g?(g+d)&65535:0}}return 0};
  const outline=g=>{const o=L(g);if(L(g+1)===o)return[];const nc=b.readInt16BE(o);let p=o+10;if(nc<0){const out=[];for(;;){const fl=b.readUInt16BE(p),gi=b.readUInt16BE(p+2);p+=4;let dx,dy;if(fl&1){dx=b.readInt16BE(p);dy=b.readInt16BE(p+2);p+=4}else{dx=b.readInt8(p);dy=b.readInt8(p+1);p+=2}let sx=1,sy=1;if(fl&8){sx=sy=b.readInt16BE(p)/16384;p+=2}else if(fl&64){sx=b.readInt16BE(p)/16384;sy=b.readInt16BE(p+2)/16384;p+=4}else if(fl&128)p+=8;
      for(const q of outline(gi))out.push(q.map(([x,y,on])=>[x*sx+dx,y*sy+dy,on]));if(!(fl&32))break}return out}
    const ends=[];for(let i=0;i<nc;i++){ends.push(b.readUInt16BE(p));p+=2}p+=2+b.readUInt16BE(p);const N=ends[nc-1]+1,F=[];while(F.length<N){const f=b[p++];F.push(f);if(f&8){let r=b[p++];while(r--)F.push(f)}}
    const X=[],Y=[];let v=0;for(const f of F){if(f&2){v+=f&16?b[p]:-b[p];p++}else if(!(f&16)){v+=b.readInt16BE(p);p+=2}X.push(v)}v=0;for(const f of F){if(f&4){v+=f&32?b[p]:-b[p];p++}else if(!(f&32)){v+=b.readInt16BE(p);p+=2}Y.push(v)}
    const out=[];let s=0;for(const e of ends){const c=[];for(let i=s;i<=e;i++)c.push([X[i],Y[i],F[i]&1]);s=e+1;if(c.length>2)out.push(c)}return out};
  const adv=g=>b.readUInt16BE(t.hmtx[0]+Math.min(g,nh-1)*4);
  /** Flat contours: curves cut where they stray more than tol. */
  const flat=(ch,tol)=>{const g=gid(ch.codePointAt(0));if(!g)throw Error('no glyph '+ch);return{adv:adv(g),c:outline(g).map(c=>{const q=[];for(let i=0;i<c.length;i++){const a=c[i],n=c[(i+1)%c.length];q.push(a);if(!a[2]&&!n[2])q.push([(a[0]+n[0])/2,(a[1]+n[1])/2,1])}
    while(!q[0][2])q.push(q.shift());const r=[];for(let i=0;i<q.length;){const a=q[i],m=q[i+1]??q[0];r.push([a[0],a[1]]);if(m[2]||i+1>=q.length){i++;continue}const e=q[(i+2)%q.length],dev=Math.hypot(a[0]-2*m[0]+e[0],a[1]-2*m[1]+e[1])/4,k=Math.max(1,Math.ceil(Math.sqrt(dev/tol)));for(let j=1;j<k;j++){const t=j/k,s=1-t;r.push([s*s*a[0]+2*s*t*m[0]+t*t*e[0],s*s*a[1]+2*s*t*m[1]+t*t*e[1]])}i+=2}return r})}};
  return{upm,gid,flat}}
const area=p=>{let a=0;for(let i=0;i<p.length;i++){const[x,y]=p[i],[u,v]=p[(i+1)%p.length];a+=x*v-u*y}return a/2};
/** Drops the point that moves the outline least until every point matters. */
function thin(p,tol,min=3){p=p.slice();const L=(a,b)=>Math.hypot(b[0]-a[0],b[1]-a[1]),straight=(a,b)=>L(a,b)>tol*9&&(Math.abs(a[0]-b[0])<tol*.05||Math.abs(a[1]-b[1])<tol*.05);
  for(;p.length>min;){let bi=-1,bd=tol;for(let i=0;i<p.length;i++){const a=p[(i+p.length-1)%p.length],b=p[i],c=p[(i+1)%p.length],l=L(a,c)||1;let d=Math.abs((c[0]-a[0])*(a[1]-b[1])-(a[0]-b[0])*(c[1]-a[1]))/l;/* The ends of a level or upright edge stay: a slanted bar shows at once. */if(d>tol*.02&&(straight(a,b)||straight(b,c)))d*=9;if(d<bd){bd=d;bi=i}}if(bi<0)break;p.splice(bi,1)}return p}
const D=process.argv[2]+'/',A="ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789&'-./";
const C='0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz!#%()*+,-.:;<=>?@[]^_{|}~&/"';if(new Set(C).size!==90)throw Error('signs '+new Set(C).size);
const S=64,inside=(p,c)=>{let r=false;for(let i=0,j=c.length-1;i<c.length;j=i++){const[a,b]=c[i],[d,e]=c[j];if((b>p[1])!==(e>p[1])&&p[0]<(d-a)*(p[1]-b)/(e-b)+a)r=!r}return r};
let pts=0,tri=0;const cl=v=>Math.max(0,Math.min(89,Math.round(v)));
// cs in cap heights, outer rings clockwise. Letters sit 8 steps up so tails fit under the line, and 4 steps in.
const enc=(cs,tol)=>{const r=cs.map(c=>thin(c,tol).map(p=>[cl(p[0]*S+4),cl(p[1]*S+10)])).map(q=>q.filter((p,i)=>{const n=q[(i+1)%q.length];return p[0]!==n[0]||p[1]!==n[1]})).filter(q=>q.length>2&&Math.abs(area(q))>5);
  const out=r.filter(q=>area(q)<0),hole=r.filter(q=>area(q)>0),g=out.map(o=>[o]);for(const h of hole){let b=null;for(const x of g)if(inside(h[0],x[0])&&(!b||Math.abs(area(x[0]))<Math.abs(area(b[0]))))b=x;b?.push(h)}
  for(const x of g){const n=x.flat().length;pts+=n;tri+=n-2+2*(x.length-1)}return g.map(x=>x.map(c=>c.map(p=>C[p[0]]+C[p[1]]).join('')).join(' ')).join('  ')};
const faces=[['ArchivoBlack','ofl_archivoblack_ArchivoBlack-Regular.ttf'],['BebasNeue','ofl_bebasneue_BebasNeue-Regular.ttf'],['YesevaOne','ofl_yesevaone_YesevaOne-Regular.ttf'],['AlfaSlabOne','ofl_alfaslabone_AlfaSlabOne-Regular.ttf'],['Righteous','ofl_righteous_Righteous-Regular.ttf']].map(([n,f])=>{pts=tri=0;const F=font(D+f),cap=Math.max(...F.flat('H',20).c.flat().map(p=>p[1]));
  const s=[...A].map(ch=>{const g=F.flat(ch,cap*.006);return C[cl(g.adv/cap*S)]+enc(g.c.map(c=>c.map(p=>[p[0]/cap,p[1]/cap])),.017)}).join('\n');console.log(n,'pts',pts,'tris a letter',(tri/A.length).toFixed(1),'bytes',s.length);return s});
const H=JSON.parse(fs.readFileSync(process.argv[3])),han=Object.keys(H).join(''),M=font(D+'MaShanZheng.ttf');pts=tri=0;
const fit=(cs,k)=>cs.map(c=>c.map(p=>[(p[0]*k)*1.12,(p[1]*k+.13)*1.12]));
// Blender sets this font at a third of the size asked for. The middle character is made .93 high, as in the brush hand.
const tall=Object.values(H).map(l=>{const y=l.flat().map(p=>p[1]);return Math.max(...y)-Math.min(...y)}).sort((a,b)=>a-b),SC=.93/tall[tall.length>>1];
const sans=[...han].map(c=>enc(fit(H[c].map(l=>area(l)>0===true?[...l].reverse():[...l].reverse()),SC),.016)).join('\n');console.log('sans',pts,(tri/han.length).toFixed(1),sans.length);pts=tri=0;
const brush=[...han].map(c=>{let g;try{g=M.flat(c,M.upm*.004)}catch{return''}return enc(fit(g.c,1/M.upm*1.03),.018)}).join('\n');console.log('brush',pts,(tri/han.length).toFixed(1),brush.length);
for(const s of[C,...faces,sans,brush])if(/[`\\]|\$\{/.test(s))throw Error('unsafe');
fs.writeFileSync(new URL('../../src/kit/letterforms.ts',import.meta.url),`/* Made by scripts/assets/letters.mjs from open-licence fonts (DATA_LICENSES.md). Do not edit by hand.
   One line a character: its width, then its outlines, two signs a point. Two spaces part shapes, one space parts a shape from its holes. */
export const SIGNS='${C}',LATIN='${A.replace("'","\\'")}',HAN='${han}';
/** Heavy sans, condensed, high serif, slab, round. */
export const FACES=[${faces.map(f=>'`'+f+'`').join(',')}];
/** The same characters as HAN, in a plain hand and in a brush hand. The brush lacks a few: those lines are empty. */
export const HANS=[\`${sans}\`,\`${brush}\`];
`);
