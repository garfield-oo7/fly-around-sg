import {FACES,HAN,HANS,LATIN,SIGNS} from './letterforms';import {setBase,small,triangulate,vert,type Face,type Tris} from './facepen';import type {Pt} from '../core/types';
/* Real letters for shop boards: the outlines of five sign faces and of the Chinese for common trades, thinned to a few points each and
   drawn as flat shapes. No canvas, so the tile worker can do it. A letter costs about what the old strokes did. */
interface Glyph{w:number;t:Tris}
const S=64,at=new Map([...SIGNS].map((c,i)=>[c,i])),latin=new Map([...LATIN].map((c,i)=>[c,i])),han=new Map([...HAN].map((c,i)=>[c,i])),rows=new Map<string,string[]>(),done=new Map<string,Glyph|null>();
const row=(k:string,s:string)=>{let r=rows.get(k);if(!r)rows.set(k,r=s.split('\n'));return r};
const shape=(s:string):Tris=>s.split('  ').flatMap(g=>{const r=g.split(' ').map(c=>{const p:Pt[]=[];for(let i=0;i+1<c.length;i+=2)p.push([(at.get(c[i])!-4)/S,(at.get(c[i+1])!-10)/S]);return p});return triangulate(r[0],r.slice(1))});
/** `face` 0 to 4 for letters; Chinese comes in a plain hand (0) or a brush hand (1), and falls back to the plain one. */
function glyph(c:string,face:number,hand:number):Glyph|null{const k=c+face+hand;let g=done.get(k);if(g!==undefined)return g;const i=latin.get(c),j=han.get(c);
  if(i!==undefined){const l=row('f'+face,FACES[face])[i];g={w:at.get(l[0])!/S,t:l.length>1?shape(l.slice(1)):[]}}
  else if(j!==undefined){const l=row('h'+hand,HANS[hand])[j]||row('h0',HANS[0])[j];g={w:1.16,t:shape(l)}}else g=c===' '?{w:.3,t:[]}:null;
  done.set(k,g);return g}
/** Width for a letter height of one. */
export const wide=(s:string,face=0,hand=0,gap=.03)=>{let w=-gap;for(const c of s){const g=glyph(c,face,hand);if(g)w+=g.w+gap}return w};
/** Writes a line centred at `u`, its foot at `y`, readable from outside. Along a wall `u` runs right to left for the reader. */
export function letters(f:Face,s:string,u:number,y:number,h:number,d:number,face=0,hand=0,gap=.03){const b=setBase(0);setBase(b);let x=u+wide(s,face,hand,gap)*h/2;
  small(()=>{for(const c of s){const g=glyph(c,face,hand);if(!g)continue;for(const[p,q,r]of g.t)for(const v of[p,r,q]){const e=x-v[0]*h,z=y+v[1]*h;vert(f.x+f.tx*e+f.nx*d,z,f.z+f.tz*e+f.nz*d,f.nx,0,f.nz,e<0?0:e,z-b)}x-=(g.w+gap)*h}})}
/** The same line as loose corners in the plane z = 0, one high, from x = 0 to the right, seen from +z. */
export function lineShape(s:string,face=0,hand=0,gap=.03):number[]{const o:number[]=[];let x=0;for(const c of s){const g=glyph(c,face,hand);if(!g)continue;for(const[p,q,r]of g.t)for(const v of[p,r,q])o.push(x+v[0],v[1],0);x+=g.w+gap}return o}
