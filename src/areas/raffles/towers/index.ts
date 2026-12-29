import * as T from 'three';
import type {Ctx,FacadeSpec,Pt,V3} from '../../../core/types';
import {facadeGeo,facadeMaterial,specFor,type Facade} from '../../../kit/buildings';import {styleId} from '../../../kit/facepen';import {centroid,area as ringArea,lerp,clamp} from '../../../core/geo';import {crane} from '../../marinabay/west/north';import {floodMat,lit} from '../../marinabay/west/util';import {mastAnchor} from './masts';
/* The skyline across the bay. The map already has the true plan and height of every tower, often part by part, so the shared
   generator draws the masses. This file gives each one its real colour, window rhythm and night signature, and models the few crowns the map can't describe. Marina Bay and Raffles Place share it. */
type F=Partial<FacadeSpec>;
const glass=(g:number,wall:number,o:F={}):F=>({style:'glass',glass:g,wall,floorH:4,bay:1.5,ground:8,...o});
export const TOWER_FACADES:Record<string,F>={
  w116905045:glass(0x3d5260,0x59666e,{crown:1,lit:.3,floorH:3.2}),w116905040:glass(0x3f5868,0x5c6a72,{crown:6,lit:.42}),w116905042:glass(0x43596a,0x5c6a72,{crown:6,lit:.45}),w116905041:glass(0x3c5363,0x5c6a72,{crown:6,lit:.42}),
  w325793747:{style:'grid',wall:0x59646d,glass:0x3f505c,floorH:3.3,bay:2.9,ground:8,lit:.2},w325793771:{style:'grid',wall:0x59646d,glass:0x3f505c,floorH:3.3,bay:2.9,ground:8,lit:.2},w47345007:{style:'grid',wall:0xb9b4a8,glass:0x33444d,ground:6},
  w172915345:glass(0x4d666b,0x66767a,{lit:.58,bay:2}),w172915350:glass(0x465a60,0x4d585c,{crown:7}),w463857957:glass(0x465a60,0x4d585c,{crown:7}),
  w393100853:{style:'grid',wall:0x8fa39a,glass:0x2f4a4a,floorH:4.4,bay:4.4,ground:8,lit:.3},w1566865514:{style:'grid',wall:0x8fa39a,glass:0x2f4a4a,floorH:4.4,bay:4.4,ground:0,lit:.3},
  w679032154:{style:'bands',wall:0x262b31,glass:0x141b21,floorH:4.4,bay:1.6,ground:9,crown:5,lit:.3},
  w46595387:{style:'bands',wall:0x93a8a8,glass:0x2b4144,floorH:4.1,bay:1.5,ground:9,lit:.62},w1566589608:{style:'bands',wall:0x93a8a8,glass:0x2b4144,floorH:4.1,bay:1.5,ground:9,lit:.4},
  w407705571:glass(0x1c3357,0x22324d,{floorH:4,bay:2,ground:9,lit:.3}),w407705516:{style:'grid',wall:0x67503f,glass:0x1c2a40,bay:5,floorH:4,lit:.25},w407705532:{style:'grid',wall:0x67503f,glass:0x1c2a40,bay:5,floorH:4,lit:.25},w407705537:{style:'grid',wall:0x67503f,glass:0x1c2a40,bay:5,floorH:4,lit:.25},w463857992:{style:'blank',wall:0xd8dad8,crown:3},w463857991:{style:'blank',wall:0xd8dad8,crown:3},w463857990:{style:'blank',wall:0xd8dad8,crown:3},
  w694047464:{style:'fins',wall:0x47525f,glass:0x111b28,bay:1.8,floorH:4.2,ground:14,lit:.5},w1157548672:{style:'fins',wall:0x47525f,glass:0x111b28,bay:1.8,floorH:4.2,ground:0,lit:.5},
  w172915353:{style:'bands',wall:0xe4e6e4,glass:0x33506a,floorH:4,bay:2,ground:0,lit:.3},w172915363:{style:'bands',wall:0xe4e6e4,glass:0x33506a,bay:2,ground:0},w407926397:{style:'bands',wall:0xe4e6e4,glass:0x33506a,bay:2,ground:0},
  w325793773:{style:'punched',wall:0xd6d4cf,glass:0x3b4650,floorH:4.2,bay:9,ground:9,lit:.14},w325793737:glass(0x6b7d86,0xc9ccca,{lit:.4}),
  w46595418:{style:'grid',wall:0x8596a3,glass:0x40566a,bay:4.2,floorH:3.9,ground:9,lit:.6},
  w335167827:{style:'grid',wall:0xc4c7c9,glass:0x42525e,floorH:4,bay:2.2,ground:14,lit:.26},
  w106193384:{style:'bands',wall:0x332e2c,glass:0x171718,bay:2.4,ground:8,lit:.34},
  w172916312:{style:'punched',wall:0xdadad4,glass:0x2c363c,bay:2.2,floorH:3.8,ground:6,lit:.12,crown:1},w1075238476:{style:'punched',wall:0xdadad4,glass:0x2c363c,bay:2.2,ground:6},
  w106193386:{style:'bands',wall:0xdfe3e4,glass:0x34588a,floorH:3.9,bay:2,ground:7,lit:.28}};
for(const id of['w407705520','w407705543','w407705560','w407705561','w407705562'])TOWER_FACADES[id]=TOWER_FACADES.w407705516;
for(const id of['w1566728325','w1566728326','w1566728327','w1566728328','w1566728335','w1566728324'])TOWER_FACADES[id]={style:'grid',wall:0xc9ccce,glass:0x55646e,bay:2.2,ground:0,crown:2,lit:.2};
/** Drawn here, not by the generator: The Sail's two blades and the bullet top of Ocean Financial Centre. Tung Centre is 95 m, not the
    map's 55, and The Arcade has been pulled down: The Clifford is going up on its plot. */
export const TOWER_REPLACES:string[]=['w325793747','w325793771','w46595387','w46595385','w171999284'];
/** The facade for The Sail's flats. The shared one takes a gridded tower of homes for a hotel, every pane a room of its own, which from over the bay is a
    scatter of single dots. Here three panes make a flat, whose living room has one to three of them and burns as one, lit rooms stand in columns between dark
    recesses, thicker low down, and the slab edges show ("Singapore (2026) - 249" and "- 251", 23 Nov 2026). */
let flats:T.MeshStandardMaterial|undefined;
function flatsMaterial(){if(flats)return flats;const base=facadeMaterial(),m=flats=base.clone();
  // How many of the three panes are the living room, and how often its people are in, belong to the column, so lit rooms stand above one another.
  // One column in seven is a dark recess from the ground to the roof, and half way up two storeys of terrace are lit from side to side. The code is in the shared shader.
  m.onBeforeCompile=(sh,r)=>{base.onBeforeCompile.call(m,sh,r);sh.uniforms.uFlats={value:1}};m.customProgramCacheKey=base.customProgramCacheKey;return m}
/** Facade walls between rings that change from level to level, for towers that lean, curve or taper. Every ring has the same points. */
function loft(rings:V3[][],s:Facade,seed:number,H:number){const pos:number[]=[],uv:number[]=[],A:number[]=[],B:number[]=[],col:number[]=[],gl:number[]=[],w=new T.Color(s.wall),g=new T.Color(s.glass),st=styleId[s.style],n=rings[0].length,y0=rings[0][0][1],cw=ringArea(rings[0].map(p=>[p[0],p[2]] as Pt))>0;
  const v=(p:V3,u:number,L:number)=>{pos.push(...p);uv.push(u,Math.min(p[1]-y0,H-.01));A.push(st+s.crown*.05,s.floorH,s.bay,seed);B.push(L,H,s.ground,s.lit);col.push(w.r,w.g,w.b);gl.push(g.r,g.g,g.b)};
  for(let i=0;i<n;i++){const j=(i+1)%n,L=Math.hypot(rings[0][j][0]-rings[0][i][0],rings[0][j][2]-rings[0][i][2]);if(L<.02)continue;for(let k=1;k<rings.length;k++){const a=rings[k-1][i],b=rings[k-1][j],c=rings[k][j],d=rings[k][i];cw?(v(a,0,L),v(d,0,L),v(c,L,L),v(a,0,L),v(c,L,L),v(b,L,L)):(v(a,0,L),v(c,L,L),v(d,0,L),v(a,0,L),v(b,L,L),v(c,L,L))}}
  const top=rings[rings.length-1];for(const t of T.ShapeUtils.triangulateShape(top.map(p=>new T.Vector2(p[0],p[2])),[])){let[a,b,c]=t.map(i=>top[i]);if((b[0]-a[0])*(c[2]-a[2])-(b[2]-a[2])*(c[0]-a[0])>0)[b,c]=[c,b];for(const p of[a,b,c])v(p,0,1)}
  const G=new T.BufferGeometry();for(const[k,a,m]of[['position',pos,3],['uv',uv,2],['fa',A,4],['fb',B,4],['color',col,3],['gl',gl,3]] as const)G.setAttribute(k,new T.Float32BufferAttribute(a,m));G.computeVertexNormals();return G}
export function buildTowers(c:Ctx){const B=c.batch,m=facadeMaterial(),S=floodMat(),by=new Map(c.data.buildings.map(b=>[b.id,b]));
  const put=(g:T.BufferGeometry,o:{x?:number;y?:number;z?:number;h?:number},amt:number,hue:number,col:number)=>B.add(lit(g,amt,hue),S,col,o,{cast:false});
  // The Sail: homes in two curved blades. The top falls away from a sharp tip on the bay side; a white line of light climbs that bowed edge to a lit panel.
  for(const[id,tip,fall]of[['w325793747',[-322,457],.15],['w325793771',[-313,430],.17]] as [string,Pt,number][]){const b=by.get(id);if(!b)continue;const s=specFor(b,TOWER_FACADES[id]),y=c.ground(...b.poly[0])-.6,H=b.h+.6,cz=centroid(b.poly);let e=b.poly[0],D=0;for(const p of b.poly){if(Math.hypot(p[0]-tip[0],p[1]-tip[1])<Math.hypot(e[0]-tip[0],e[1]-tip[1]))e=p}for(const p of b.poly)D=Math.max(D,Math.hypot(p[0]-e[0],p[1]-e[1]));
    const u:Pt=[(cz[0]-e[0])/Math.hypot(cz[0]-e[0],cz[1]-e[1]),(cz[1]-e[1])/Math.hypot(cz[0]-e[0],cz[1]-e[1])],lean=(t:number)=>-3.6*Math.sin(Math.PI*Math.min(1,t*1.15))+9*Math.pow(clamp((t-.45)/.55,0,1),2);
    const at=(p:Pt,t:number):V3=>{const d=Math.hypot(p[0]-e[0],p[1]-e[1])/D,l=lean(t)*Math.pow(1-d,2);return[p[0]+u[0]*l,y+H*t*(1-fall*Math.pow(d,1.25)),p[1]+u[1]*l]};const N=14,R=Array.from({length:N+1},(_,i)=>b.poly.map(p=>at(p,i/N)));B.add(loft(R,s,.37,H),flatsMaterial());
    const edge=R.map(r=>r[b.poly.indexOf(e)]).map(p=>[p[0]-u[0]*.5,p[1],p[2]-u[1]*.5] as V3);B.tube(edge.slice(1),.34,'emissive',0xf2f6ff,6,30);const q=edge[N];B.add(new T.SphereGeometry(.6,8,6),'emissive',0xff2a1a,{x:q[0],y:q[1]+1,z:q[2]},{cast:false});
    // The panel: a fine white mesh on the bay side of the tip.
    const i=b.poly.indexOf(e),n=b.poly.length;for(const k of[(i+1)%n,(i+n-1)%n]){const o=b.poly[k],l=Math.hypot(o[0]-e[0],o[1]-e[1])||1,w=11,dx=(o[0]-e[0])/l,dz=(o[1]-e[1])/l,sg=(-dz*u[0]+dx*u[1])>0?-1:1,ox=-dz*sg*1.1,oz=dx*sg*1.1;put(new T.BoxGeometry(w,15,.5),{x:q[0]+dx*w/2+ox,y:q[1]-9.5,z:q[2]+dz*w/2+oz,h:Math.atan2(dz,dx)},1.1,.62,0xc3cfca)}
    c.world.addPoly(b.poly,y-3,y+b.h)}
  // Ocean Financial Centre: pale aqua bands, straight for three quarters, then closing in like the nose of a bullet.
  {const b=by.get('w46595387');if(b){const s=specFor(b,TOWER_FACADES[b.id]),y=c.ground(...b.poly[0])-.6,H=b.h+.6,ax=-432,az=202,N=16,R:V3[][]=[b.poly.map(p=>[p[0],y,p[1]] as V3)];for(let i=0;i<=N;i++){const t=i/N,k=lerp(.34,1,Math.sqrt(Math.max(0,1-Math.pow(t,2.1)))),Y=y+H*(.74+.26*Math.sin(t*Math.PI/2));R.push(b.poly.map(p=>[ax+(p[0]-ax)*k,Y,az+(p[1]-az)*k] as V3))}B.add(loft(R,s,.61,H),m);const q=R[R.length-1];B.tube([...q,q[0]].map(p=>[p[0],p[1]+.3,p[2]] as V3),.22,'emissive',0xfff2d8,5,60);c.world.addPoly(b.poly,y-3,y+b.h)}}
  // Tung Centre, dark teal glass, 95 m.
  {const b=by.get('w46595385');if(b){const y=c.ground(...b.poly[0]);B.add(facadeGeo(b.poly,y-.6,y+95,specFor(b,{style:'glass',glass:0x1c3a42,wall:0x1f3238,floorH:3.9,bay:1.5,ground:7,lit:.2}),.27,b.holes),m);B.cyl(6,6,2.6,'plaster',0xd5d8d6,{x:centroid(b.poly)[0],y:y+95,z:centroid(b.poly)[1]},24);c.world.addPoly(b.poly,y-3,y+95)}}
  // The Clifford, half built: raw slabs and columns round a finished core, glass creeping up from below, one tower crane.
  {const b=by.get('w171999284');if(b){const[x,z]=[-428,133],y=c.ground(x,z),h=.31,F=9,lv=4.3,rot=(a:number,d:number):Pt=>[x+a*Math.cos(h)-d*Math.sin(h),z+a*Math.sin(h)+d*Math.cos(h)],box=(a:number,d:number,w:number,l:number,y0:number,hh:number,col:number,amt=.05,hue=.6)=>{const q=rot(a,d);put(new T.BoxGeometry(w,hh,l),{x:q[0],y:y+y0+hh/2,z:q[1],h},amt,hue,col)};
    B.add(facadeGeo([rot(-17,-13),rot(17,-13),rot(17,13),rot(-17,13)],y-.5,y+48,specFor(b,{style:'fins',wall:0x7d858a,glass:0x26333c,floorH:4.3,bay:1.6,ground:10,lit:.12}),.8),m);for(let i=0;i<F;i++){box(0,0,36,28,48+i*lv,.35,0x8f8a80,.22);if(i<F-1)for(let a=-2;a<=2;a++)for(const d of[-12.5,-4,4,12.5])box(a*8,d,.8,.8,48+i*lv+.35,lv-.35,0x8a857b,.18)}
    box(-3,0,11,10,48,62,0xa7a298,.12);box(-3,0,11.4,10.4,104,6.05,0xc9c9c4,.5);for(let i=0;i<3;i++)box(0,-14.2+i*0,36,.12,48+i*lv,3.2,0x3f7f58,.1);const p=rot(12,-8);crane(c,p[0],y,p[1],2.2,118,46,1.02);c.world.addPoly([rot(-18,-14),rot(18,-14),rot(18,14),rot(-18,14)],y-3,y+90)}}
  // CapitaGreen's scoop: petals that open outwards like a funnel, red and white in turn, red-lit at night.
  {const x=-660,z=352,y=c.ground(x,z)+238;for(let i=0;i<6;i++){const a0=i/6*6.283+.2,R:V3[][]=[],red=i%2===0;for(let k=0;k<=7;k++){const t=k/7,r=5.2+9.5*Math.pow(t,2),Y=y+(red?24:21)*t,hw=.42+.2*t;R.push(Array.from({length:9},(_,j)=>{const v=j/4-1,a=a0+v*hw,dip=red?3.2*t*v*v:-1.6*t*v*v;return[x+Math.cos(a)*r,Y-dip,z+Math.sin(a)*r] as V3}))}const g=new T.BufferGeometry(),q:number[]=[];for(let k=0;k<7;k++)for(let j=0;j<8;j++)q.push(...R[k][j],...R[k+1][j],...R[k+1][j+1],...R[k][j],...R[k+1][j+1],...R[k][j+1]);g.setAttribute('position',new T.Float32BufferAttribute(q,3));g.computeVertexNormals();B.add(lit(g,red?3.4:.5,red?.2:.5),S,red?0xb01f22:0xd9d5d2)}}
  // Names on the skyline, in plain lettering, where the photo of November 2026 shows them.
  const name=(id:string,s:string,y:number,size:number,color:number,face:number,glow=1)=>{const b=by.get(id);if(!b)return;const P=b.poly,sg=ringArea(P)>0?1:-1;let best=-9,o:[number,number,number]|undefined;for(let i=0;i<P.length;i++){const p=P[i],q=P[(i+1)%P.length],l=Math.hypot(q[0]-p[0],q[1]-p[1]);if(l<size*s.length*.45)continue;const nx=(q[1]-p[1])/l*sg,nz=-(q[0]-p[0])/l*sg,k=nx*Math.sin(face)-nz*Math.cos(face)+Math.min(l,30)*.004;if(k>best){best=k;o=[(p[0]+q[0])/2+nx*.5,(p[1]+q[1])/2+nz*.5,Math.atan2(nx,-nz)]}}if(o)c.kit.signs.text(s,{x:o[0],y:c.ground(o[0],o[1])+y,z:o[1],h:o[2],size,color,font:'bold',glow})};
  const E=Math.PI/2;name('w679032154','OUE',94,4.6,0xf4f7ff,E);name('w172915350','NTUC',154,6,0xff2a1e,E);name('w1075553558','Maybank',164,3.4,0xffd21a,E);name('w172915353','Revolut',171,5,0xf4f7ff,E);name('w46595418','SINGAPORE LAND',184,3,0xdfe8ff,E);name('w406900505','MYP',141,4.6,0xf4f7ff,E);name('w106193384','CapitaLand',167,4,0xf4f7ff,E);name('w694047464','J.P. Morgan',262,3.6,0xf4f7ff,E);name('w46595385','GuocoLand',89,3.2,0xf2f2f2,E);name('w46595384','wework',88,3.2,0xf4f7ff,E);name('w1566728325','UOB',274,4.5,0xff3a2a,E);
  // Singapore Land Tower's round drum.
  {const b=by.get('w46595418');if(b){const[x,z]=centroid(b.poly),y=c.ground(x,z)+b.h;B.cyl(12.5,12.5,13,'glass',0x6f8a9b,{x,y,z},40);for(let i=0;i<4;i++)B.cyl(12.9,12.9,.5,'plaster',0xdfe2e2,{x,y:y+i*4.1,z},40);B.add(new T.TorusGeometry(13,.35,6,48).rotateX(Math.PI/2),'emissive',0x9fc8ff,{x,y:y+13,z})}}
  // CapitaSpring's planted gaps: four floors of trees behind the fins, a third of the way up.
  {const b=by.get('w1157548672');if(b){const[x,z]=centroid(b.poly);for(let l=0;l<4;l++)for(const p of b.poly.flatMap((p,i)=>{const q=b.poly[(i+1)%b.poly.length],n=Math.hypot(q[0]-p[0],q[1]-p[1])/5|0;return Array.from({length:n},(_,k)=>[p[0]+(q[0]-p[0])*(k+.5)/n,p[1]+(q[1]-p[1])*(k+.5)/n] as Pt)})){const y=c.ground(x,z)+100+l*9;B.add(new T.IcosahedronGeometry(2.5,1),'rock',[0x35531f,0x456a2a,0x2c4720][l%3],{x:p[0]*.99+x*.01,y:y+Math.sin(p[0])*1.2,z:p[1]*.99+z*.01,s:[1,.9,1]})}}}
  // Masts and red aviation lights on everything tall.
  // Some of the skyline is beyond the tiles needed to build this area.
  // Use its final grade even when the adjacent street is still on its way.
  for(const b of c.data.buildings){
    const p=mastAnchor(b);if(!p)continue;
    const[x,z]=p,y=(b.mastBase??c.ground(x,z))+b.h;
    B.cyl(.22,.08,9,'metal',0x8d9294,{x,y,z},6);
    B.add(new T.SphereGeometry(.55,8,6),'emissive',0xff2a1a,{x,y:y+9,z},{cast:false})
  }
}
