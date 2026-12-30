import {inPoly,inRing,box,clamp,segDist,offsetLine} from './geo';
import {bridgeCorners} from './bridgeCorners';
import type {Pt,V3} from './types';
// Collision. Walls are vertical polygons or circles with a bottom and a top. Surfaces are flat or sloped shapes you can stand
// on (bridges, decks, steps, roofs). The terrain is the surface of last resort. Water has no surface, so nobody walks into it.
interface Wall{x0:number;z0:number;x1:number;z1:number;y0:number;y1:number;owner:string;cam:boolean}
interface Post{x:number;z:number;r:number;y0:number;y1:number;owner:string}
export interface Surface{poly:Pt[];holes?:Pt[][];thickness?:number;y:number|((x:number,z:number)=>number);owner:string}
interface Landing{poly:Pt[];holes:Pt[][];low:number;high:number;bounds:ReturnType<typeof box>;owner:string;roof:boolean}
const C=8,key=(i:number,j:number)=>i*100003+j;
class Grid<S>{m=new Map<number,S[]>();
  put(s:S,x0:number,z0:number,x1:number,z1:number){for(let i=Math.floor(x0/C);i<=Math.floor(x1/C);i++)for(let j=Math.floor(z0/C);j<=Math.floor(z1/C);j++){const k=key(i,j);const l=this.m.get(k);if(l)l.push(s);else this.m.set(k,[s])}}
  at(x:number,z:number){return this.m.get(key(Math.floor(x/C),Math.floor(z/C)))}
  drop(f:(s:S)=>boolean){for(const[k,l]of this.m){const n=l.filter(s=>!f(s));if(n.length)this.m.set(k,n);else this.m.delete(k)}}}
export class World{
  private walls=new Grid<Wall>();private posts=new Grid<Post>();private surfaces=new Grid<Surface>();
  private landings=new Set<Landing>();
  owner='base';
  /** Terrain height, or null over water and off the map. */
  terrain:(x:number,z:number)=>number|null=()=>0;
  addWall(a:Pt,b:Pt,y0=-10,y1=1000,cam=true){const w={x0:a[0],z0:a[1],x1:b[0],z1:b[1],y0,y1,owner:this.owner,cam};this.walls.put(w,Math.min(a[0],b[0])-.5,Math.min(a[1],b[1])-.5,Math.max(a[0],b[0])+.5,Math.max(a[1],b[1])+.5)}
  /** Closed ring of walls. */
  addPoly(p:Pt[],y0=-10,y1=1000,cam=true){for(let i=0,j=p.length-1;i<p.length;j=i++)this.addWall(p[j],p[i],y0,y1,cam)}
  /** Open line of walls: railings, hedges, fences. They stop feet but not the camera. */
  addRail(p:Pt[],y0:number,y1:number){for(let i=1;i<p.length;i++)this.addWall(p[i-1],p[i],y0,y1,false)}
  addPost(x:number,z:number,r:number,y0=-10,y1=1000){this.posts.put({x,z,r,y0,y1,owner:this.owner},x-r-.5,z-r-.5,x+r+.5,z+r+.5)}
  addSurface(poly:Pt[],y:Surface['y'],holes?:Pt[][],thickness?:number){const b=box(poly);this.surfaces.put({poly,holes,thickness,y,owner:this.owner},b.x0,b.z0,b.x1,b.z1)}
  /** Sloped strip along a line: ramps, bridges, stairs. `ys` gives the height at each point of `line`. */
  addStrip(line:Pt[],width:number,ys:number[],thickness?:number,bends?:'split'|'corners'){
    if(bends==='split'){
      // At a tight stair return, extending every step by 30 cm brings
      // the next tread through the one below. Match the two half strips
      // drawn by bridgeTop, including the diagonal on each side.
      const triangle=(a:Pt,b:Pt,c:Pt,y:number,h:number)=>{
        const dx=b[0]-a[0],dz=b[1]-a[1],area=dx*(c[1]-a[1])-dz*(c[0]-a[0]);
        if(Math.abs(area)<1e-8)return;
        this.addSurface([a,b,c],(x,z)=>y+(h-y)*(dx*(z-a[1])-dz*(x-a[0]))/area,undefined,thickness)
      };
      for(const [a,b] of [[offsetLine(line,-width/2),line],[line,offsetLine(line,width/2)]]){
        for(let i=1;i<line.length;i++){
          triangle(a[i-1],b[i-1],b[i],ys[i-1],ys[i]);
          triangle(b[i],a[i],a[i-1],ys[i],ys[i-1])
        }
      }
      return
    }
    const e=.3,w=width/2,strips:Pt[][]|undefined=bends==='corners'&&line.length>2?[]:undefined;
    for(let i=1;i<line.length;i++){const a=line[i-1],b=line[i],l=Math.hypot(b[0]-a[0],b[1]-a[1]);if(!l)continue;const ux=(b[0]-a[0])/l,uz=(b[1]-a[1])/l;
    const q:Pt[]=[[a[0]-uz*w-ux*e,a[1]+ux*w-uz*e],[b[0]-uz*w+ux*e,b[1]+ux*w+uz*e],[b[0]+uz*w+ux*e,b[1]-ux*w+uz*e],[a[0]+uz*w-ux*e,a[1]-ux*w-uz*e]];
    if(strips)strips[i]=q;
    const y0=ys[i-1],y1=ys[i];this.addSurface(q,(x,z)=>y0+(y1-y0)*clamp(((x-a[0])*ux+(z-a[1])*uz)/l,0,1),undefined,thickness)}
    if(strips)bridgeCorners(this,line,ys,w,e,strips,thickness)
  }
  /** The same store under another name, for whoever adds to it bit by bit while others do too. */
  as(owner:string):World{return Object.create(this,{owner:{value:owner,writable:true}})}
  dropOwner(o:string){
    this.walls.drop(w=>w.owner===o);this.posts.drop(w=>w.owner===o);this.surfaces.drop(w=>w.owner===o);
    for(const l of this.landings)if(l.owner===o)this.landings.delete(l)
  }
  /** A flight may end on these floors. The surfaces still supply the actual height.
   * Holes exclude enclosed rooms and plant enclosures from airborne arrivals. */
  addLanding(poly:Pt[],low:number,high:number,holes:Pt[][]=[],roof=true){
    this.landings.add({poly,low,high,holes,roof,bounds:box(poly),owner:this.owner})
  }
  landingAt(x:number,z:number){
    for(const l of this.landings){
      const b=l.bounds;
      if(x>=b.x0&&x<=b.x1&&z>=b.z0&&z<=b.z1&&inPoly(x,z,l.poly))return l
    }
  }
  /** Keep the near plane short while looking over or approaching a railing,
   * even just outside the landing polygon. Six metres is its maximum length. */
  cameraFloor(x:number,y:number,z:number,terrain:number){
    for(const l of this.landings){
      const b=l.bounds;
      if(y>l.low-6&&x>=b.x0-6&&x<=b.x1+6&&z>=b.z0-6&&z<=b.z1+6)return Math.max(l.high,terrain)
    }
    return terrain
  }
  streetAt(x:number,z:number){
    const l=this.landingAt(x,z);
    return l?.roof?this.groundAt(x,z,l.low-1,0):this.groundAt(x,z)
  }
  landBelow(x:number,z:number,altitude:number,clearance=.36):V3|null{
    const l=this.landingAt(x,z);
    if(!l||altitude<l.low)return null;
    // Search only on the intended deck. Test distance directly, since the
    // walking solver cannot push away from the exact centre of a post.
    for(let ring=0;ring<=24;ring++){
      const n=Math.max(1,ring*6);
      for(let i=0;i<n;i++){
        const a=i*Math.PI*2/n,u=x+ring*.6*Math.cos(a),v=z+ring*.6*Math.sin(a);
        if(!inRing(u,v,l))continue;
        const y=this.groundAt(u,v,Math.min(l.high,altitude),0,1.7);
        if(y===null||y<l.low||y>l.high||y>altitude)continue;
        if(this.clear(u,v,y,clearance))return [u,y,v]
      }
    }
    return null
  }
  /** Is a standing player this far from every wall and post? Unlike `resolve`, this also holds at the exact centre of a post. */
  clear(x:number,z:number,y:number,r:number){
    return !this.posts.at(x,z)?.some(p=>y+1.7>=p.y0&&y+.4<=p.y1&&Math.hypot(x-p.x,z-p.z)<p.r+r)&&
      !this.walls.at(x,z)?.some(w=>y+1.7>=w.y0&&y+.4<=w.y1&&segDist(x,z,[w.x0,w.z0],[w.x1,w.z1])<r)
  }
  /** Every level with room to stand at a point, lowest first. A level with
   * another between its feet and head is left out, even if that one has no
   * thickness: the ground under a low boardwalk is no place to arrive. So is
   * a thin slab a storey above another floor, the roof of a covered walk. */
  floors(x:number,z:number,tall=1.7){
    const land=this.terrain(x,z),all=land===null?[]:[{h:land,thin:false}];
    for(const s of this.surfaces.at(x,z)??[])if(inRing(x,z,s)){
      const h=typeof s.y==='number'?s.y:s.y(x,z);
      if(land===null||h>land)all.push({h,thin:!!s.thickness&&s.thickness<=.2})
    }
    all.sort((a,b)=>a.h-b.h);
    return all.filter(({h,thin},i)=>!all.some((q,j)=>j>i&&(q.h===h||q.h>h+.01&&q.h<h+tall)||
      thin&&h-q.h>2.5&&h-q.h<3.5)&&this.groundAt(x,z,h,.01,tall)!==null).map(q=>q.h)
  }
  /** Highest thing to stand on at or below y + step. With a player height, also require headroom under solid decks. */
  groundAt(x:number,z:number,y=1e4,step=.55,tall=0):number|null{
    let best=this.terrain(x,z),ceiling=Infinity;
    for(const s of this.surfaces.at(x,z)??[]){
      const h=typeof s.y==='number'?s.y:s.y(x,z);
      if(h<=y+step){
        if((best===null||h>best)&&inRing(x,z,s))best=h
      }else if(tall&&s.thickness&&inRing(x,z,s)){
        // Compare the underside with the new footing, including an uphill step.
        ceiling=Math.min(ceiling,h-s.thickness)
      }
    }
    return best!==null&&best+tall>ceiling?null:best
  }
  /** Push a standing circle out of walls and posts. */
  resolve(x:number,z:number,y:number,r:number,tall=1.7):Pt{for(let it=0;it<4;it++){let moved=false;
      for(const w of this.walls.at(x,z)??[]){if(y+tall<w.y0||y+.4>w.y1)continue;const dx=w.x1-w.x0,dz=w.z1-w.z0,l=dx*dx+dz*dz,t=l?clamp(((x-w.x0)*dx+(z-w.z0)*dz)/l,0,1):0;const px=x-w.x0-dx*t,pz=z-w.z0-dz*t,d=Math.hypot(px,pz);if(d<r&&d>1e-6){x+=px/d*(r-d+.001);z+=pz/d*(r-d+.001);moved=true}}
      for(const p of this.posts.at(x,z)??[]){if(y+tall<p.y0||y+.4>p.y1)continue;const px=x-p.x,pz=z-p.z,d=Math.hypot(px,pz),R=r+p.r;if(d<R&&d>1e-6){x+=px/d*(R-d+.001);z+=pz/d*(R-d+.001);moved=true}}
      if(!moved)break}return[x,z]}
  /** Move a circle by a step, sliding along walls and the water's edge. Small sub-steps stop it passing through thin walls. */
  move(x:number,z:number,y:number,dx:number,dz:number,r=.32):{x:number;z:number;y:number|null}{const n=Math.max(1,Math.ceil(Math.hypot(dx,dz)/.2));dx/=n;dz/=n;let g:number|null=y;
    const ok=(nx:number,nz:number)=>{const h=this.groundAt(nx,nz,y,.55,1.7);return h!==null&&h<=y+.75?h:null};
    for(let i=0;i<n;i++){let done=false;for(const[ax,az]of[[dx,dz],[dx,0],[0,dz]]){if(!ax&&!az)continue;const[nx,nz]=this.resolve(x+ax,z+az,y,r);if(this.crosses(x,z,nx,nz,y))continue;const h=ok(nx,nz);if(h===null)continue;x=nx;z=nz;g=h;if(h>y)y=h;else if(y-h<.6)y=h;done=true;break}if(!done)break}return{x,z,y:g}}
  /** Does a short step cross a wall line? */
  private crosses(x:number,z:number,nx:number,nz:number,y:number){for(const w of this.walls.at(x,z)??[]){if(y+1.7<w.y0||y+.4>w.y1)continue;if(cut(x,z,nx,nz,w)!==null)return true}return false}
  /** Distance to the first wall or surface along a ray, up to `max`. Used by the camera. */
  ray(ox:number,oy:number,oz:number,dx:number,dy:number,dz:number,max:number){let best=max;const seen=new Set<Wall>();const n=Math.ceil(max/2);
    for(let i=0;i<=n;i++){const t=max*i/n,x=ox+dx*t,z=oz+dz*t;for(const w of this.walls.at(x,z)??[]){if(!w.cam||seen.has(w))continue;seen.add(w);const c=cut(ox,oz,ox+dx*max,oz+dz*max,w);if(c!==null&&c*max<best){const y=oy+dy*c*max;if(y>w.y0&&y<w.y1)best=c*max}}}
    for(let t=.25;t<best;t+=.25){const x=ox+dx*t,y=oy+dy*t,z=oz+dz*t,g=this.terrain(x,z);if(g!==null&&y<g+.15)return t;for(const s of this.surfaces.at(x,z)??[]){const h=typeof s.y==='number'?s.y:s.y(x,z);if(Math.abs(y-h)<.2&&oy>h!==y>h+.05&&inRing(x,z,s))return t}}return best}
  blocked(x:number,z:number,y:number,r=.3){const[a,b]=this.resolve(x,z,y,r);return Math.hypot(a-x,b-z)>.02}
}
function cut(ax:number,az:number,bx:number,bz:number,w:Wall){const rx=bx-ax,rz=bz-az,sx=w.x1-w.x0,sz=w.z1-w.z0,d=rx*sz-rz*sx;if(Math.abs(d)<1e-9)return null;const t=((w.x0-ax)*sz-(w.z0-az)*sx)/d,u=((w.x0-ax)*rz-(w.z0-az)*rx)/d;return t>=0&&t<=1&&u>=0&&u<=1?t:null}
