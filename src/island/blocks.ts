import {tengahHeight} from './tengah';
import {Earcut} from 'three/src/extras/Earcut.js';
import type {TerrainData} from '../core/types';
import {farPaint,hx,spot} from '../kit/buildings';import {obb} from '../kit/roofs';import {styleId} from '../kit/facepen';import {worksKind,type Zones} from './format';
import {centreOf,indexFar,wantedSquare,type FarWindow} from './farFile';
import {mandaiSkyline} from './mandaiSupports';
import {coastalSkyline} from './coastalConnector';
export {indexFar,type FarWindow} from './farFile';
/* Every tall or large building of the island as a plain block, for the view beyond the streamed tiles. Runs in a worker.
   Format: docs/island-data.md, far.bin. Blocks are grouped in 4 km squares so whole squares can be skipped when out of sight. */
export interface FarChunk{cx:number;cz:number;top:number;pos:Float32Array;/** Normal, then the height of the wall in double metres. Walls come first, four corners each, so the shader knows which corner it has. */nor:Int8Array;/** Wall colour, then 0 for a roof or 8 + the facade style. */col:Uint8Array;/** Which 512 m tile it belongs to, counted from the terrain's corner, the building's seed, and the wall's length in half metres. */tile:Uint8Array;idx:Uint32Array}
/** The classes of building, in the order far.bin numbers them. */
export const CLASS='hdb-slab hdb-point hdb-new condo office glass shophouse landed-terrace landed-semi bungalow mall school hospital hotel factory warehouse carpark worship civic transport farm misc'.split(' ');
// Average look of each facade class from far off: colour and how much of it is glass.
const LOOK:[number,number][]=[[0xc9c2b4,.28],[0xd2ccc0,.28],[0xd8d6d0,.3],[0xbdb7ab,.42],[0x8f979b,.6],[0x66788a,.85],[0xcbb99c,.2],[0xb9a48c,.15],[0xb9a48c,.15],[0xb9a48c,.15],[0xb4b0a8,.3],[0xc6c0b2,.25],[0xc8c6c0,.35],[0xa8a296,.45],[0xaaa79f,.2],[0xa9adac,.08],[0xb3afa5,.3],[0xc4b8a2,.15],[0xb0aba0,.3],[0xa8a9a6,.3],[0xa09a88,.05],[0xb4aea2,.25]];
export function farBlocks(b:ArrayBuffer,T:TerrainData,_skip:Set<string>,zones:Zones={},only?:FarWindow):FarChunk[]{
  return buildFar(indexFar(b),T,zones,only)
}
export function buildFar(data:ReturnType<typeof indexFar>,T:TerrainData,zones:Zones,only?:FarWindow):FarChunk[]{
  const {X,Z,H,U,I,J,P,C,F,W,K,PW,PK,num,cor,bins,at}=data;
  const from=(ix:Uint8Array|null,pal:Uint8Array|null,k:number):[number,number,number]|null=>ix&&ix[k]?[pal![ix[k]*3],pal![ix[k]*3+1],pal![ix[k]*3+2]]:null;
  const i0=Math.floor(T.x0/512),j0=Math.floor(T.z0/512);
  const ground=(x:number,z:number)=>{const u=Math.max(0,Math.min(T.nx-1,Math.round((x-T.x0)/T.cell))),v=Math.max(0,Math.min(T.nz-1,Math.round((z-T.z0)/T.cell)));return Math.max(1.5,tengahHeight(x,z,T.heights[v*T.nx+u]))};
  type P2=[number,number];const out:FarChunk[]=[];for(const[q,l]of bins){if(only&&!wantedSquare(q,only))continue;
    const [cx,cz]=centreOf(q);
    // One pass gathers rings (a tower may have a stepped top and a plant box), the second writes walls first and roofs after.
    const R:{p:P2[];y0:number;y1:number;rgb:[number,number,number];roof:[number,number,number];ac:[number,number,number];st:number;ij:[number,number];h:number;tall:number;cor:number}[]=[];let nw=0,nr=0,top=0;
    for(const k of l){const N=C[k],x0=X[k]/10,z0=Z[k]/10,g=ground(x0,z0),H_=H[k]/10,y1=g+H_,y0=g+(U[k]?U[k]/10:-4),pts:P2[]=[];if(N<3||mandaiSkyline(X[k],Z[k],U[k])||coastalSkyline(X[k],Z[k]))continue;for(let i=0;i<N;i++){const e=(at[k]+i)*2;pts.push([x0+P[e]/10,z0+P[e+1]/10])}
      let ar=0;for(let i=0;i<N;i++){const p=pts[i],r=pts[(i+1)%N];ar+=p[0]*r[1]-r[0]*p[1]}if(ar>0)pts.reverse();// Now every wall faces out.
      const z=zones[I[k]+'_'+J[k]];
      const wk=z&&worksKind(z,CLASS[F[k]],P.subarray(at[k]*2,at[k+1]*2),H_,X[k]-I[k]*5120,Z[k]-J[k]*5120);
      const cl=wk==='farm'?'misc':wk??CLASS[F[k]]??'misc',sp=spot(x0,z0),fp=farPaint(cl,H_,x0,z0),c0=fp[0]||(LOOK[wk?CLASS.indexOf(cl):F[k]]??LOOK[21])[0],h=num?num[k]/255:(sp>>>7&255)/255,t=.90+.16*((sp>>>16&255)/255),sh=(v:number,m:number):[number,number,number]=>[Math.min(255,(v>>16)*m),Math.min(255,(v>>8&255)*m),Math.min(255,(v&255)*m)];
      const mine=wk?null:from(W,PW,k);const base={rgb:mine??sh(c0,t),roof:(wk?null:from(K,PK,k))??[0,0,0] as [number,number,number],ac:sh(fp[1]||c0,t),st:8+styleId[fp[3]],ij:[I[k]-i0,J[k]-j0] as [number,number],h,tall:U[k]/10,cor:cor?cor[k]:0};const add=(p:P2[],a_:number,b_:number,o={})=>{R.push({...base,p,y0:a_,y1:b_,...o});nw+=p.length*4;nr+=p.length;top=Math.max(top,b_)};
      if(H_>55&&H_-U[k]/10>40&&Math.abs(ar)>700){const o=obb(pts),kk=(i:number)=>hx(h*87+i*7.3,3+i*1.7),ring=(m:number):P2[]=>pts.map(p=>[o.cx+(p[0]-o.cx)*m,o.cz+(p[1]-o.cz)*m]),office=fp[3]!=='condo'&&!cl.startsWith('hdb')&&fp[0],box=(u:number,v:number):P2[]=>[[-u,-v],[-u,v],[u,v],[u,-v]].map(([i,j])=>[o.cx+i*o.c-j*o.s,o.cz+i*o.s+j*o.c] as P2);
        if(o.fill>.6&&office){const one=kk(3)<.62?.74+.17*kk(4):1,m=1-(3+.6*kk(5)*o.v*.3)/Math.max(8,o.v*1.6);add(pts,y0,g+H_*one);if(one<1)add(ring(Math.max(.6,m)),g+H_*one,y1);if(kk(10)<.7)add(box(o.u*.55,o.v*.5),y1,y1+4+3*kk(16),{st:8+styleId.shutter});continue}
        add(pts,y0,y1);if(o.fill>.5)add(box(Math.min(6,o.u*.4),Math.min(4,o.v*.5)),y1,y1+4.5,{st:8+styleId.paint})}
      else add(pts,y0,y1)}
    const nv=nw+nr,pos=new Float32Array(nv*3),nor=new Int8Array(nv*4),col=new Uint8Array(nv*4),tile=new Uint8Array(nv*4);
    // Two triangles per wall and at most N-2 per roof. Earcut can skip degenerate points.
    const idx=new Uint32Array(6*(nw/4)+3*(nr-2*R.length)),gableRGB=[0,0,0];let v=0,atIndex=0;
    // The four attribute bytes repeat across a wall or a roof. Copy each group as one word.
    const normals=new Uint32Array(nor.buffer),colours=new Uint32Array(col.buffer),tiles=new Uint32Array(tile.buffer);
    const attributes=(o:typeof R[0],rgb:number[],nx:number,ny:number,nz:number,al:number,L:number,count:number)=>{
      const a=v*4;
      nor[a]=nx*127;nor[a+1]=ny*127;nor[a+2]=nz*127;nor[a+3]=Math.min(127,(o.y1-o.y0)/2);
      col[a]=rgb[0];col[a+1]=rgb[1];col[a+2]=rgb[2];col[a+3]=al;
      tile[a]=o.ij[0];tile[a+1]=o.ij[1];tile[a+2]=Math.round(o.h*255);tile[a+3]=Math.min(255,L*2);
      for(let i=v+1;i<v+count;i++){normals[i]=normals[v];colours[i]=colours[v];tiles[i]=tiles[v]}
    };
    const put=(p:P2,y:number)=>{const a=v++*3;pos[a]=p[0]-cx;pos[a+1]=y;pos[a+2]=p[1]-cz};
    for(const o of R)for(let i=0,N=o.p.length,ax=o.cor?obb(o.p):null;i<N;i++){
      const p=o.p[i],r=o.p[(i+1)%N],L=Math.hypot(r[0]-p[0],r[1]-p[1])||1,nx=-(r[1]-p[1])/L,nz=(r[0]-p[0])/L;
      const gable=(o.st===8+styleId.hdbback||o.st===8+styleId.hdbnew)&&L<15&&L>6&&o.h<.62,w=gable?gableRGB:o.rgb;
      if(gable)for(let j=0;j<3;j++)w[j]=o.rgb[j]*.25+o.ac[j]*.75;
      // The corridor side of a slab.
      const st=ax&&L>6&&Math.abs(nz*ax.c-nx*ax.s)>.71&&(nx*.78+nz*.62>0?1:2)===o.cor?8+styleId.corrfar:o.st,s=v;
      attributes(o,w,nx,0,nz,st,L,4);
      put(p,o.y0);put(r,o.y0);put(r,o.y1);put(p,o.y1);
      idx[atIndex++]=s;idx[atIndex++]=s+1;idx[atIndex++]=s+2;
      idx[atIndex++]=s;idx[atIndex++]=s+2;idx[atIndex++]=s+3
    }
    // Roofs: from the air they show the map picture.
    const flat:number[]=[];
    for(const o of R){
      const pts=o.p,s=v;flat.length=0;
      attributes(o,o.roof,0,1,0,0,0,pts.length);
      for(const p of pts){put(p,o.y1);flat.push(p[0],p[1])}
      // ShapeUtils drops one repeated endpoint before calling Earcut. Keep the vertex in the mesh.
      const last=pts[pts.length-1];
      if(last[0]===pts[0][0]&&last[1]===pts[0][1])flat.length-=2;
      const faces=Earcut.triangulate(flat);
      for(let i=0;i<faces.length;i+=3){
        const a=faces[i],b=faces[i+1],c=faces[i+2],A=pts[a],E=pts[b],D=pts[c];
        const w=(E[0]-A[0])*(D[1]-A[1])-(E[1]-A[1])*(D[0]-A[0]);
        idx[atIndex++]=s+a;idx[atIndex++]=s+(w<0?b:c);idx[atIndex++]=s+(w<0?c:b)
      }
    }
    out.push({cx,cz,top,pos,nor,col,tile,idx:atIndex===idx.length?idx:idx.slice(0,atIndex)})
  }
  return out}
