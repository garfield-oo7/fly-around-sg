import * as T from 'three';
import {lerp} from '../core/geo';
import type {Pt} from '../core/types';
import type {World} from '../core/world';

/** Where a path runs under a junction, keep the road surface at the old ground height.
    Each corner has xyz in tile metres and its normal. The same triangles are drawn and walked. */
export interface CutDeck{top:Float32Array;depth:number;/** For each triangle, where they differ. */depths?:Float32Array}
export interface Cut{
  cover?:CutDeck;
  /** Test the tree crown as well as its foot against the road above the path. */
  clear(u:number,v:number,radius:number):boolean
}
type Height=(u:number,v:number)=>number;

/** Clip the junction outline against each changed cell of the four-metre terrain grid.
    Splitting it in half on each axis keeps the roof close to the surveyed gradient. */
export function deckFaces(rings:Pt[][],changed:(u:number,v:number)=>boolean,y:Height,depth:number){
  const top:number[]=[],soffit:number[]=[];
  const corner=([u,v]:Pt)=>{
    const nx=(y(u-2,v)-y(u+2,v))/4,nz=(y(u,v-2)-y(u,v+2))/4,n=Math.hypot(nx,1,nz);
    top.push(u,y(u,v),v,nx/n,1/n,nz/n)
  };
  const patch=(p:Pt[])=>{
    for(const f of T.ShapeUtils.triangulateShape(p.map(q=>new T.Vector2(...q)),[])){
      let [a,c,e]=f.map(k=>p[k]);
      if((c[1]-a[1])*(e[0]-a[0])-(c[0]-a[0])*(e[1]-a[1])<0)[c,e]=[e,c];
      for(const q of [a,c,e])corner(q);
      for(const q of [a,e,c])soffit.push(q[0],y(...q)-depth,q[1])
    }
  };
  for(const edge of rings)for(let v=0;v<512;v+=4)for(let u=0;u<512;u+=4){
    if(!changed(u,v))continue;
    for(const a of [0,2])for(const c of [0,2]){
      const p=square(edge,u+a,v+c,2);
      if(p.length>2)patch(p)
    }
  }
  return{cover:top.length?{top:Float32Array.from(top),depth}:undefined,soffit}
}

/** A normal bridge strip overlaps its neighbours. At an exposed, oblique edge that leaves
    a ledge with no mesh. Interpolate the height on the exact triangle that was drawn. */
export function walkDeck(w:World,lid:CutDeck,ox:number,oz:number){
  const {top,depth,depths}=lid;
  for(let k=0;k<top.length;k+=18){
    const x=top[k]+ox,z=top[k+2]+oz,y=top[k+1];
    const bx=top[k+6]+ox,bz=top[k+8]+oz,cx=top[k+12]+ox,cz=top[k+14]+oz;
    const det=(bx-x)*(cz-z)-(cx-x)*(bz-z);
    if(Math.abs(det)<1e-9)continue;
    const b=top[k+7]-y,c=top[k+13]-y;
    const dx=(b*(cz-z)-c*(bz-z))/det,dz=(c*(bx-x)-b*(cx-x))/det;
    w.addSurface([[x,z],[bx,bz],[cx,cz]],(u,v)=>y+dx*(u-x)+dz*(v-z),undefined,depths?.[k/18]??depth)
  }
}

function square(p:Pt[],u:number,v:number,size:number){
  for(const [axis,at,keep] of [[0,u,1],[0,u+size,-1],[1,v,1],[1,v+size,-1]] as const){
    const out:Pt[]=[];
    for(let i=0;i<p.length;i++){
      const a=p[i],b=p[(i+1)%p.length],s=(a[axis]-at)*keep,t=(b[axis]-at)*keep;
      if(s>=0)out.push(a);
      if(s>=0!==t>=0)out.push([lerp(a[0],b[0],s/(s-t)),lerp(a[1],b[1],s/(s-t))])
    }
    p=out
  }
  return p.filter((a,i)=>Math.hypot(a[0]-p[(i+1)%p.length][0],a[1]-p[(i+1)%p.length][1])>.001)
}

/** Adds the lid to a tile's ground mesh, or to one quarter of it, so that it wears the same paint. `a`, `b` and `n` count 4 m squares. */
export function coverGround(g:T.BufferGeometry,lid:CutDeck|undefined,a:number,b:number,n:number){
  if(!lid)return g;
  const {top}=lid;
  const pos=Array.from(g.attributes.position.array),nor=Array.from(g.attributes.normal.array),index=Array.from(g.index!.array);
  const inside=(v:number,from:number)=>v>=from*4&&v<(from+n)*4;
  for(let k=0;k<top.length;k+=18){
    if(!inside((top[k]+top[k+6]+top[k+12])/3,a)||!inside((top[k+2]+top[k+8]+top[k+14])/3,b))continue;
    for(let c=k;c<k+18;c+=6){
      index.push(pos.length/3);
      pos.push(top[c],top[c+1],top[c+2]);nor.push(top[c+3],top[c+4],top[c+5])
    }
  }
  g.setAttribute('position',new T.Float32BufferAttribute(pos,3));
  g.setAttribute('normal',new T.Float32BufferAttribute(nor,3));
  g.setIndex(index);g.computeBoundingSphere();
  return g
}
