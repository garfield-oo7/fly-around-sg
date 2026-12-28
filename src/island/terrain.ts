import * as T from 'three';
import type {Ground} from '../core/ground';

/** The same four-metre grid underlies the player, street paint and the ground mesh. */
export function gridHeight(H:ArrayLike<number>,x:number,z:number){
  const u=x/4,v=z/4,i=Math.min(127,u|0),j=Math.min(127,v|0),f=u-i,g=v-j,p=j*129+i;
  const a=H[p]+(H[p+1]-H[p])*f,b=H[p+129]+(H[p+130]-H[p+129])*f;
  return a+(b-a)*g
}

const grids=new WeakMap<Ground,Float32Array>();
export function heights(g:Ground){
  let grid=grids.get(g);
  if(!grid){
    grid=new Float32Array(129*129);
    for(let j=0;j<=128;j++)for(let i=0;i<=128;i++)grid[j*129+i]=g.height(i*4,j*4);
    grids.set(g,grid)
  }
  return grid
}
export function surface(g:Ground){
  const grid=heights(g);
  return (x:number,z:number)=>x<0||z<0||x>512||z>512?g.height(x,z):gridHeight(grid,x,z)
}

type Point=[number,number];
type Split={points:Point[];faces:number[]};
const patterns=new Map<number,Split>();
/** On a bilinear patch the worst error of a triangle lies on an edge. At the
 * midpoint it is |(a-b-c+d) * dx * dz| / 4. Bisect only edges that need it.
 * Cell borders are straight, so they never gain an unmatched vertex. */
function pattern(level:number){
  let p=patterns.get(level);
  if(p)return p;
  const points:Point[]=[[0,0],[0,1],[1,0],[1,1]],faces:number[]=[],mid=new Map<string,number>();
  const error=(a:number,b:number)=>Math.abs((points[a][0]-points[b][0])*(points[a][1]-points[b][1]));
  function split(a:number,b:number,c:number){
    const ab=error(a,b),bc=error(b,c),ca=error(c,a),max=Math.max(ab,bc,ca);
    if(max<=2**-level){faces.push(a,b,c);return}
    const [u,v,w]=ab===max?[a,b,c]:bc===max?[b,c,a]:[c,a,b];
    const key=Math.min(u,v)+','+Math.max(u,v);
    let k=mid.get(key);
    if(k===undefined){
      k=points.length;
      points.push([(points[u][0]+points[v][0])/2,(points[u][1]+points[v][1])/2]);
      mid.set(key,k)
    }
    split(u,k,w);split(k,v,w)
  }
  split(0,1,2);split(2,1,3);
  p={points,faces};patterns.set(level,p);
  return p
}

/** Keep all relief close by. Further out, use 16 m squares only where they fit.
 * The borders of tiles and of independently streamed quarters always sample every 4 m. */
export function groundMesh(H:Float32Array,x0:number,z0:number,size:64|128){
  const near=size===64,points:number[]=[],normals:number[]=[],faces:number[]=[];
  const ids=new Uint32Array(129*129),index:number[]=[];
  const height=(x:number,z:number)=>H[z*129+x];
  function vertex(x:number,z:number){
    const key=z*129+x;
    if(ids[key])return ids[key]-1;
    const i=points.length/3;
    points.push(4*x,height(x,z),4*z);
    const l=Math.max(0,x-1),r=Math.min(128,x+1),t=Math.max(0,z-1),b=Math.min(128,z+1);
    const dx=(height(l,z)-height(r,z))/(4*(r-l)),dz=(height(x,t)-height(x,b))/(4*(b-t)),n=Math.hypot(dx,1,dz);
    normals.push(dx/n,1/n,dz/n);
    ids[key]=i+1;
    return i
  }
  function fine(x:number,z:number){
    const a=vertex(x,z),b=vertex(x,z+1),c=vertex(x+1,z),d=vertex(x+1,z+1);
    const bend=Math.abs(height(x,z)-height(x+1,z)-height(x,z+1)+height(x+1,z+1));
    // Stay within 15 mm under the road lines. Distant faces can miss by 30 cm.
    const limit=near?.015:.3;
    if(bend<=4*limit){faces.push(a,b,c,c,b,d);return}
    const patch=pattern(Math.ceil(Math.log2(bend/(4*limit))));
    index[0]=a;index[1]=b;index[2]=c;index[3]=d;
    for(let k=4;k<patch.points.length;k++){
      const [u,v]=patch.points[k],X=4*(x+u),Z=4*(z+v);
      index[k]=points.length/3;
      points.push(X,gridHeight(H,X,Z),Z);
      for(let i=0;i<3;i++){
        const n=normals[a*3+i]*(1-v)+normals[b*3+i]*v,m=normals[c*3+i]*(1-v)+normals[d*3+i]*v;
        normals.push(n*(1-u)+m*u)
      }
    }
    for(const i of patch.faces)faces.push(index[i])
  }
  const endX=x0+size,endZ=z0+size;
  if(near){
    for(let z=z0;z<endZ;z++)for(let x=x0;x<endX;x++)fine(x,z)
  }else{
    const dense=new Uint8Array(32*32);
    for(let z=0;z<128;z+=4)for(let x=0;x<128;x+=4){
      const a=height(x,z),b=height(x,z+4),c=height(x+4,z),d=height(x+4,z+4);
      scan:for(let j=0;j<=4;j++)for(let i=0;i<=4;i++){
        const y=i+j<=4?a+((b-a)*j+(c-a)*i)/4:d+((b-d)*(4-i)+(c-d)*(4-j))/4;
        if(Math.abs(height(x+i,z+j)-y)>.25){dense[z*8+x/4]=1;break scan}
      }
    }
    for(let z=0;z<128;z+=4)for(let x=0;x<128;x+=4){
      const k=z*8+x/4;
      if(dense[k]){
        for(let j=0;j<4;j++)for(let i=0;i<4;i++)fine(x+i,z+j);
        continue
      }
      const left=x%64===0||dense[k-1],right=(x+4)%64===0||dense[k+1];
      const top=z%64===0||dense[k-32],bottom=(z+4)%64===0||dense[k+32];
      if(!left&&!right&&!top&&!bottom){
        const a=vertex(x,z),b=vertex(x,z+4),c=vertex(x+4,z),d=vertex(x+4,z+4);
        faces.push(a,b,c,c,b,d);
        continue
      }
      const middle=vertex(x+2,z+2);
      let last=vertex(x,z);
      const to=(i:number,j:number)=>{const next=vertex(i,j);faces.push(last,next,middle);last=next};
      for(let i=left?1:4;i<=4;i++)to(x,z+i);
      for(let i=bottom?1:4;i<=4;i++)to(x+i,z+4);
      for(let i=right?1:4;i<=4;i++)to(x+4,z+4-i);
      for(let i=top?1:4;i<=4;i++)to(x+4-i,z)
    }
  }
  function skirt(x:number,z:number,dx:number,dz:number){
    let prev=0;
    for(let i=0;i<=size;i++){
      const rim=vertex(x+dx*i,z+dz*i),base=points.length/3;
      points.push(points[3*rim],points[3*rim+1]-4,points[3*rim+2]);
      normals.push(normals[3*rim],normals[3*rim+1],normals[3*rim+2]);
      if(i)faces.push(prev,base-1,rim,rim,base-1,base);
      prev=rim
    }
  }
  skirt(x0,z0,0,1);skirt(x0,endZ,1,0);skirt(endX,endZ,0,-1);skirt(endX,z0,-1,0);
  const g=new T.BufferGeometry();
  g.setAttribute('position',new T.Float32BufferAttribute(points,3));
  g.setAttribute('normal',new T.Float32BufferAttribute(normals,3));
  g.setIndex(faces);g.computeBoundingSphere();
  return g
}
