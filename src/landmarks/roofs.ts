import type {Model,Pt,V3,Put} from './util';import {lin,panel} from './util';
import {area} from '../core/geo';
/** Glazed clay roof, hung in the Chinese way: concave slopes from an eave ring up to a ridge ring with as many corners, tips turned up.
    Round tile ribs, a lipped eave, painted soffit, fat hips. */
export function swoop(m:Model,fine:Model|null,eave:Pt[],top:Pt[],y:number,rise:number,o:{col:number;soffit?:number;lift?:number;hips?:number;rib?:number;seg?:number;curve?:number;glow?:number}){
  const n=eave.length,cw=area(eave)>0,lift=o.lift??.12*rise,seg=o.seg??10,cv=o.curve??1.45,f=(i:number,u:number,v:number):V3=>{const a=eave[i],b=eave[(i+1)%n],c=top[i],d=top[(i+1)%n],e=Math.pow(Math.abs(u*2-1),3.2);return[lin(lin(a[0],b[0],u),lin(c[0],d[0],u),v),y+rise*Math.pow(v,cv)+lift*e*Math.pow(1-v,2.2),lin(lin(a[1],b[1],u),lin(c[1],d[1],u),v)]};
  for(let i=0;i<n;i++){const a=eave[i],b=eave[(i+1)%n],L=Math.hypot(b[0]-a[0],b[1]-a[1]);if(L<.05)continue;const c=top[i],S=Math.hypot(Math.hypot(c[0]-a[0],c[1]-a[1]),rise);
    m.surf(seg,6,(u,v)=>f(i,u,v),panel,o.col,{uv:(u,v)=>[u*L,v*S],pane:[o.rib??.34,60,o.glow??.12,0],flip:cw});
    m.surf(seg,1,(u,v)=>{const p=f(i,u,0);return[p[0],p[1]-v*.38,p[2]]},'tile',o.col,{flip:cw});
    if(o.soffit!==undefined)m.surf(seg,1,(u,v)=>{const p=f(i,u,v*.42);return[p[0],lin(p[1]-.38,y-.5,v),p[2]]},panel,o.soffit,{uv:(u,v)=>[u*L,v*S*.42],pane:[.5,30,.35,0],flip:!cw});
    if(o.hips!==0){const p:V3[]=[];for(let k=0;k<=6;k++){const q=f(i,0,k/6);p.push([q[0],q[1]+.12,q[2]])}const q=p[0],w=p[1],d=Math.hypot(q[0]-w[0],q[2]-w[2])||1;p.unshift([q[0]+(q[0]-w[0])/d*.7,q[1]+.55,q[2]+(q[2]-w[2])/d*.7]);(fine??m).tube(p,o.hips??.2,'tile',o.col,5,12)}}}
/** Eave and ridge rings for a rectangular hipped roof, centred on (x, z). */
export const rect=(x:number,z:number,w:number,d:number):Pt[]=>[[x-w/2,z-d/2],[x+w/2,z-d/2],[x+w/2,z+d/2],[x-w/2,z+d/2]];
export function hipped(m:Model,fine:Model|null,x:number,z:number,w:number,d:number,y:number,rise:number,o:Parameters<typeof swoop>[6]&{ridge?:number}){const r=o.ridge??Math.abs(w-d),t=w>=d?rect(x,z,r,.02):rect(x,z,.02,r);swoop(m,fine,rect(x,z,w,d),t,y,rise,o);const a:V3=w>=d?[x-r/2,y+rise,z]:[x,y+rise,z-r/2],b:V3=w>=d?[x+r/2,y+rise,z]:[x,y+rise,z+r/2];if(r>.4)m.beam([a[0],a[1]+.1,a[2]],[b[0],b[1]+.1,b[2]],.4,.6,'tile',o.col)}
export type {Put};
