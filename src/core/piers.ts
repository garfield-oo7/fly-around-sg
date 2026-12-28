import type {RegionData,Road,Pt} from './types';
import {along,box,clamp,inRing,lerp,lineLength,segDist} from './geo';
type Station=ReturnType<typeof along>[number];
export type PierSite={
  traffic?:(x:number,z:number,low:number,top:number,r:number)=>boolean;
  occupied?:(x:number,z:number,r:number)=>boolean;
  onRoad?:(x:number,z:number)=>boolean;
  height:(x:number,z:number)=>number;
  shore:(x:number,z:number)=>number
};
type Leg={x:number;z:number;foot:number;offset:number};
export type Pier={at:Station;y:number;radius:number;legs:Leg[]};
const transverse=(p:Station,d:number):Pt=>[p.x+Math.cos(p.h)*d,p.z+Math.sin(p.h)*d];

/** Clipped ways have a margin for paving. Only the tile containing a station owns its pier. */
export function planPiers(d:Pick<RegionData,'roads'|'buildings'>,g:PierSite,tile=Infinity){
  const inTile=(x:number,z:number)=>tile===Infinity||x>=0&&z>=0&&x<tile&&z<tile;
  const roads=d.roads.filter(r=>!r.tunnel&&(r.layer??0)>=0).flatMap(r=>r.pts.slice(1).map((b,i)=>{
    const a=r.pts[i],width=(r.width||3)/2;
    return {a,b,r,i,width,...box([a,b])}
  }));
  const buildings=d.buildings.filter(b=>b.minH<3).map(b=>({b,...box(b.poly)}));
  const base=(x:number,z:number)=>g.shore(x,z)<0?-3:g.height(x,z);
  return (road:Road,line:Pt[],W:number,height:(x:number,z:number)=>number)=>{
    const length=lineLength(line),radius=clamp(W*.17,.55,1.05),piers:Pier[]=[];
    let stations:Station[]|undefined;
    const nominal=along(line,28,14);
    for(const p of nominal){
      // A 16 m clip margin can swallow the first 14 m station in both neighbours.
      // Search ahead for a position wholly inside the incoming tile.
      const edge=!inTile(p.x,p.z);
      if(edge){
        const next=nominal[1];
        if(p.d!==14||inTile(...line[0]))continue;
        if(next&&inTile(next.x,next.z)&&height(next.x,next.z)-base(next.x,next.z)>3.4)continue
      }
      if(!edge&&height(p.x,p.z)-base(p.x,p.z)<=3.4)continue;
      const nearby=(o:ReturnType<typeof box>,margin:number)=>p.x>=o.x0-margin&&p.x<=o.x1+margin&&p.z>=o.z0-margin&&p.z<=o.z1+margin;
      const routes=roads.filter(s=>s.r!==road&&nearby(s,s.width+28));
      const walls=buildings.filter(b=>nearby(b,28));
      const leg=(q:Station,y:number,offset:number,c:number,pad:number,median=false):Leg|undefined=>{
        const [x,z]=transverse(q,offset);
        if(!inTile(x,z)||edge&&Math.min(x,z,tile-x,tile-z)<5)return;
        const foot=base(x,z),size=c*1.42;
        if(y-foot<3.2)return;
        for(const {a,b,r,i,width} of routes){
          if(segDist(x,z,a,b)>width+size+pad)continue;
          if(r.bridge&&r.y){
            const dx=b[0]-a[0],dz=b[1]-a[1];
            const t=clamp(((x-a[0])*dx+(z-a[1])*dz)/(dx*dx+dz*dz||1),0,1);
            const h=lerp(r.y[i],r.y[i+1],t);
            if(h>=y-.75||h+1.7<foot)continue
          }else if(foot<0)continue;
          return
        }
        if(g.traffic?.(x,z,foot,y,size)||g.occupied?.(x,z,size))return;
        if(g.onRoad&&foot>=0&&!median){
          if(g.onRoad(x,z))return;
          const cos=Math.cos(q.h),sin=Math.sin(q.h);
          for(let n=0;n<20;n++){
            const a=Math.sin(n*Math.PI/10)*(1.404*c+.08),b=Math.cos(n*Math.PI/10)*(.884*c+.08);
            if(g.onRoad(x+cos*a-sin*b,z+sin*a+cos*b))return
          }
        }
        if(q!==p)for(const {b} of walls)if(inRing(x,z,b)||b.poly.some((v,i,a)=>segDist(x,z,v,a[(i+1)%a.length])<size))return;
        return {x,z,offset,foot}
      };
      const y=height(p.x,p.z),centre=leg(p,y,0,radius,.32);
      if(centre){piers.push({at:p,y,radius,legs:[centre]});continue}
      // Try moving the bearing along the girder, then cantilever it or span the road on two legs.
      stations??=along(line,.5);
      let best:Pier|undefined,cost=Infinity;
      // A narrow verge may take a slimmer shaft. Last choice is a paved median clear of moving traffic.
      for(const pass of ['normal','slim','median']){
        if(pass==='median'&&(!g.onRoad||!g.traffic))break;
        const narrow=pass!=='normal';
        const c=narrow?Math.min(.6,radius):radius,pad=pass==='slim' ? .05 : .32;
        for(let n=0;n<=24;n+=narrow?1:2)for(const delta of n?[n,-n]:[0]){
          const q=stations[p.d*2+delta];
          if(!q||!inTile(q.x,q.z)||q.d<2||q.d>length-2||q.d-(piers.at(-1)?.at.d??-28)<15||n*.5>=cost)continue;
          const h=height(q.x,q.z),limit=Math.min(W+.5,narrow?7:5);
          const consider=(legs:Leg[],span:number)=>{
            if(n*.5+span<cost){cost=n*.5+span;best={at:q,y:h,radius:c,legs}}
          };
          const legs:Leg[]=[];
          for(const sign of [-1,1]){
            for(let v=sign===1 ? .5 : 0;v<=(narrow?21:16)&&n*.5+v<cost;v+=.5){
              const side=leg(q,h,v*sign,c,pad,pass==='median');
              if(!side)continue;
              if(v<=limit)consider([side],v*2);
              else legs.push(side);
              break
            }
          }
          if(legs.length===2){
            const span=legs[1].offset-legs[0].offset;
            if(span<=(narrow?36:28))consider(legs,span)
          }
        }
        if(best)break
      }
      // At wide junctions, let the girder span the carriageways between the two verges.
      if(best)piers.push(best)
    }
    return piers
  }
}
