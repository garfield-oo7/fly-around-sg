import type {Ground} from '../core/ground';
import type {RoadDeck} from '../core/roads';
import {deckPaint,type Stroke} from './deckpaint';
import type {V} from './pen';

type Y=(x:number,z:number)=>number;
// Position followed by the three interpolants used by the wear shader.
type Mark=[number,number,number,number,number,number];
const cm=(v:number)=>Math.round(v*100)/100;
const length2=(a:Mark,b:Mark)=>(b[0]-a[0])**2+(b[2]-a[2])**2;
const up=(a:Mark,b:Mark,c:Mark)=>(b[2]-a[2])*(c[0]-a[0])-(b[0]-a[0])*(c[2]-a[2]);

export class Grade {
  private byRoad=new Map<string,RoadDeck[]>();
  private strokes=new Map<string,Stroke>();
  private paint?:(a:V,b:V,c:V)=>void;
  constructor(private p:number[],private col:number[],private y:Y,private g:Ground,decks:RoadDeck[]){
    for(const d of decks){
      if(!this.byRoad.has(d.r.id))this.byRoad.set(d.r.id,[]);
      this.byRoad.get(d.r.id)!.push(d)
    }
  }
  private tri(a:Mark,b:Mark,c:Mark){
    const s=up(a,b,c);
    if(Math.abs(s)<.00005)return;
    if(s<0)[b,c]=[c,b];
    for(const v of [a,b,c]){
      this.p.push(v[0],v[1],v[2]);
      this.col.push(v[3],v[4],v[5])
    }
  }
  // Reuse the deck's own diagonal and offset lines. Each lane belongs to one
  // bridge even when several bridges cross at different levels.
  private deck(q:Mark[],id:string){
    const roads=this.byRoad.get(id);
    if(!roads)return;
    let stroke=this.strokes.get(id);
    if(!stroke){
      stroke=deckPaint({tri:(a,b,c)=>this.paint!(a,b,c)},roads);
      this.strokes.set(id,stroke)
    }
    for(const [a,b,c] of [[q[0],q[1],q[2]],[q[0],q[2],q[3]]]){
      const area=up(a,b,c);
      if(Math.abs(area)<.00005)continue;
      const mark=([x,y,z]:V):Mark=>{
        const p:Mark=[x,y,z,0,0,0],u=up(a,p,c)/area,v=up(a,b,p)/area;
        for(let i=3;i<6;i++)p[i]=a[i]+u*(b[i]-a[i])+v*(c[i]-a[i]);
        p[0]=cm(x);p[2]=cm(z);
        return p
      };
      this.paint=(a,b,c)=>this.tri(mark(a),mark(b),mark(c));
      stroke([a[0],a[2]],[b[0],b[2]],[c[0],c[2]])
    }
  }
  // A lane, a post or a parking bay can just cross the ownership cut.
  // Continue the 4 m grid there instead of switching to a different function.
  private height(x:number,z:number){
    if(x>=0&&z>=0&&x<=512&&z<=512)return this.y(x,z);
    const X=Math.floor(x/4)*4,Z=Math.floor(z/4)*4,u=(x-X)/4,v=(z-Z)/4;
    return (1-v)*((1-u)*this.y(X,Z)+u*this.y(X+4,Z))+v*((1-u)*this.y(X,Z+4)+u*this.y(X+4,Z+4))
  }
  private at(x:number,z:number,k:number,u:number,s:number):Mark{
    x=cm(x);z=cm(z);
    return [x,this.height(x,z),z,k,u,s]
  }
  private mid(a:Mark,b:Mark,t=.5){
    return this.at(a[0]+t*(b[0]-a[0]),a[2]+t*(b[2]-a[2]),a[3],a[4]+t*(b[4]-a[4]),a[5]+t*(b[5]-a[5]))
  }
  // Inside a 4 m cell the height along a line is quadratic. Its deviation
  // from a chord peaks at the midpoint. Test every cell the edge crosses.
  private fits(a:Mark,b:Mark){
    const dx=b[0]-a[0],dy=b[1]-a[1],dz=b[2]-a[2];
    const error=(t:number)=>this.height(a[0]+t*dx,a[2]+t*dz)-a[1]-t*dy;
    let tx=dx?((dx>0?Math.floor(a[0]/4)+1:Math.ceil(a[0]/4)-1)*4-a[0])/dx:Infinity;
    let tz=dz?((dz>0?Math.floor(a[2]/4)+1:Math.ceil(a[2]/4)-1)*4-a[2])/dz:Infinity;
    let t=0,e=0;
    while(t<1){
      const u=Math.min(1,tx,tz),f=u===1?0:error(u);
      if(Math.max(Math.abs(e),Math.abs(f))+Math.abs(error((t+u)/2)-(e+f)/2)>.01)return false;
      if(u===tx)tx+=4/Math.abs(dx);
      if(u===tz)tz+=4/Math.abs(dz);
      t=u;e=f
    }
    return true
  }
  // A cell edge is linear, so only its ends inside a triangle can add
  // extrema missed by the perimeter tests.
  private interior(a:Mark,b:Mark,c:Mark){
    const x0=Math.min(a[0],b[0],c[0]),z0=Math.min(a[2],b[2],c[2]);
    const x1=Math.max(a[0],b[0],c[0]),z1=Math.max(a[2],b[2],c[2]);
    const area=up(a,b,c);
    if(Math.abs(area)<.00005)return true;
    for(let x=4*Math.ceil(x0/4);x<x1;x+=4)for(let z=4*Math.ceil(z0/4);z<z1;z+=4){
      const p:Mark=[x,0,z,0,0,0],u=up(a,p,c)/area,v=up(a,b,p)/area;
      if(u>0&&v>0&&u+v<1&&Math.abs(this.height(x,z)-a[1]-u*(b[1]-a[1])-v*(c[1]-a[1]))>.01)return false
    }
    return true
  }
  private dry(a:Mark){return this.g.shore(a[0],a[2])-.38}
  private cut(q:Mark[],side:(p:Mark)=>number){
    const out:Mark[]=[];
    if(!q.length)return out;
    let a=q[q.length-1],s=side(a);
    for(const b of q){
      const t=side(b);
      if((s<0)!==(t<0))out.push(this.mid(a,b,s/(s-t)));
      if(t>=0)out.push(b);
      a=b;s=t
    }
    return out
  }
  private split(a:Mark,b:Mark,c:Mark,d:Mark,depth=0){
    const x=Math.max(length2(a,b),length2(c,d)),z=Math.max(length2(b,c),length2(d,a));
    const shore=this.dry(a),reach=Math.sqrt(Math.max(x,z,length2(a,c)));
    if(shore< -reach-1)return;
    if(depth<24&&Math.max(x,z)>.00021){
      const across=!this.fits(a,b)||!this.fits(c,d),along=!this.fits(a,d)||!this.fits(b,c);
      if(across||along||!this.fits(a,c)||!this.interior(a,b,c)||!this.interior(a,c,d)||Math.abs(shore)<reach+1&&reach>.5){
        // At a sharp crest, repeated bisection can straddle a grid line
        // down to packing precision. Put the cut on the crest instead.
        if(reach<.6){
          const q=[a,b,c,d];
          for(const axis of [0,2]){
            const lo=Math.min(a[axis],b[axis],c[axis],d[axis]),hi=Math.max(a[axis],b[axis],c[axis],d[axis]);
            const at=4*(Math.floor(lo/4)+1);
            if(at>=hi)continue;
            for(const s of [-1,1]){
              const part=this.cut(q,v=>s*(v[axis]-at));
              if(part.length===4)this.split(part[0],part[1],part[2],part[3],depth+1);
              else for(let i=2;i<part.length;i++)this.split(part[0],part[i-1],part[i],part[0],depth+1)
            }
            return
          }
        }
        if(across&&!along||across===along&&x>z){
          const e=this.mid(a,b),f=this.mid(d,c);
          this.split(a,e,f,d,depth+1);this.split(e,b,c,f,depth+1)
        }else{
          const e=this.mid(a,d),f=this.mid(b,c);
          this.split(a,b,f,e,depth+1);this.split(e,f,c,d,depth+1)
        }
        return
      }
    }
    const q=shore>reach+1?[a,b,c,d]:this.cut([a,b,c,d],v=>this.dry(v));
    // The near mesh can miss the bilinear patch by 15 mm, plus 10 mm
    // interpolation error and 5 mm when packing to centimetres.
    const start=this.p.length;
    for(let i=2;i<q.length;i++)this.tri(q[0],q[i-1],q[i]);
    for(let j=start+1;j<this.p.length;j+=3)this.p[j]+=.032
  }
  quad(p:number[][],colour:number[][],wall:boolean,id?:string){
    let q=p.map(([x,,z],i)=>this.at(x,z,colour[i][0],colour[i][1],colour[i][2]));
    if(id){this.deck(q,id);return}
    if(wall&&q.some(v=>v[0]<0||v[2]<0||v[0]>512||v[2]>512)){
      for(const axis of [0,2]){
        q=this.cut(q,v=>v[axis]);q=this.cut(q,v=>512-v[axis])
      }
    }
    if(q.length===4)this.split(q[0],q[1],q[2],q[3]);
    else for(let i=2;i<q.length;i++)this.split(q[0],q[i-1],q[i],q[0])
  }
}
