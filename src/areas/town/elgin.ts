import * as T from 'three';
import type {Ctx,V3} from '../../core/types';
import {clamp,lerp} from '../../core/geo';
import {Frame,floodMat,glow,lampsOf,skin} from '../marinabay/west/util';import {bulb} from '../marinabay/lamps';import {slim} from '../marinabay/west/slim';
/* Elgin Bridge, 1929, from photos of 2019 to 2024: three painted concrete bowstring ribs carry the road on slender hangers, footways run
   outside them behind a pierced concrete balustrade, and cast-iron lamps stand on the end posts over bronze roundels. */
/** Height of the map's own deck along the bridge, which stays for cars and feet. */
const H=[2.2,2.8,3.25,3.6,3.8,3.75,3.5,3.15,2.65,2.05],y=(v:number)=>{const t=clamp((v+33)/66,0,.9999)*(H.length-1),i=t|0;return lerp(H[i],H[i+1],t-i)};
const L=26,R=7.8,W=0xc9c6ba,W2=0xbdbaae,RIB=[-8.7,0,8.4],E:[number,number][]=[[-1,11.6],[1,9.9]];
export const elgin=(all:Ctx)=>{lampsOf('bridges');return slim(all,c=>{const C:[number,number]=[-745,-449.6],h=-2.572,F=new Frame(c,C[0],0,C[1],h),S=floodMat(),/* Violet on the hangers, the railings and the undersides, plain on the outer faces of the ribs (27 Nov 2026, 21:09). */o=(k=0,f=.5,hue=.95)=>({f,hue,k});
  const st=(w:number,t:number,d:number,x:number,Y:number,z:number,k=0,col=W,p:{rx?:number;rz?:number}={})=>F.box(w,t,d,S,col,{x,y:Y,z,...o(k),...p});
  /** A section swept along the bridge, each face with its own hard edge. */
  const run=(n:number,a:number,b:number,sec:(z:number)=>[number,number][],k=0,col=W,shut=true,lamp=(_:number)=>o(k))=>{const q=Array.from({length:n+1},(_,i)=>{const z=lerp(a,b,i/n);return sec(z).map(([x,Y])=>[x,Y,z] as V3)}),m=q[0].length;for(let j=0;j<(shut?m:m-1);j++)F.add(skin(q.map(r=>[r[j],r[(j+1)%m]])),S,col,lamp(j))};
  const top=(z:number)=>y(z)+.35+R*(1-(z/L)**2);
  for(const x of RIB){// The rib: deep at the springing, slim at the crown, its edges chamfered.
    const rib=(z:number):[number,number][]=>{const f=Math.abs(z/L),lean=Math.cos(Math.atan(2*R*z/L/L)),w=.44+.05*f,d=(.56+.32*f*f)/lean,e=.09,m=top(z);return[[x-w,m-d+e],[x-w,m+d-e],[x-w+e,m+d],[x+w-e,m+d],[x+w,m+d-e],[x+w,m-d+e],[x+w-e,m-d],[x-w+e,m-d]]};run(44,-L,L,rib,0,W,true,j=>j>0&&j<4?o(0,.13,.55):o(0,.95));
    // Hangers, spread where they meet the rib and the tie beam.
    for(let i=1;i<14;i++){const z=lerp(-L,L,i/14),b=y(z),t=top(z)-.5;if(t-b<1.3)continue;st(.34,t-b,.42,x,b,z);st(.52,.34,.66,x,b+.02,z);st(.46,.26,.58,x,b+.36,z);st(.5,.36,.7,x,t-.34,z)}
    // The kerb beam it ties into, with a drain every other bay.
    run(20,-L,L,z=>[[x-.52,y(z)-.6],[x-.52,y(z)+.26],[x-.44,y(z)+.34],[x+.44,y(z)+.34],[x+.52,y(z)+.26],[x+.52,y(z)-.6]],0,W2);
    // Springing blocks and the end posts over them.
    for(const e of[-1,1]){const z=e*(L+.35),b=y(z);st(1.75,.5,2.9,x,b-.1,z);st(1.5,1.75,2.5,x,b+.4,z);st(1.72,.16,2.74,x,b+2.15,z);st(1.3,.22,2.2,x,b+2.31,z);st(1.08,1.05,.05,x,b+.72,z+e*1.255,0,W2);
      // Bronze roundel: the lion before a royal palm, in low relief, as light finds it.
      for(const s of[-1,1]){const X=x+s*.76,q={rz:Math.PI/2};F.add(new T.CylinderGeometry(.56,.6,.07,28),S,W2,{x:X,y:b+1.3,z,...q,...o()});F.add(new T.CylinderGeometry(.46,.46,.09,28),'metal',0x3a3226,{x:X+s*.01,y:b+1.3,z,...q},false);F.bar([X+s*.06,b+.98,z+.12],[X+s*.06,b+1.52,z+.1],.028,'metal',0x54483a,6);for(let i=0;i<7;i++){const a=.35+i*.41;F.bar([X+s*.06,b+1.52,z+.1],[X+s*.05,b+1.5+.17*Math.sin(a),z+.1+.19*Math.cos(a)],.016,'metal',0x54483a,4)}F.add(new T.SphereGeometry(1,10,7),'metal',0x5c503f,{x:X+s*.05,y:b+1.17,z:z-.1,s:[.05,.1,.2]});F.add(new T.SphereGeometry(1,9,7),'metal',0x5c503f,{x:X+s*.06,y:b+1.3,z:z-.24,s:[.05,.1,.09]});for(const u of[-.24,-.12,.02])F.bar([X+s*.05,b+1.12,z+u],[X+s*.05,b+.98,z+u-.02],.02,'metal',0x5c503f,5)}}}
  // Portal struts between the ribs, haunched at both ends.
  for(const t of[-.46,-.23,0,.23,.46])for(let i=1;i<3;i++){const z=t*L,b=top(z),x0=RIB[i-1]+.44,x1=RIB[i]-.44,q=(d:number)=>[0,.12,.3,.5,.7,.88,1].map(u=>{const g=Math.abs(2*u-1),k=.17+.42*Math.max(0,(g-.6)/.4)**1.6;return[lerp(x0,x1,u),b-.02,z+d,k]}),f=(d:number)=>q(d).map(([X,Y,Z,k])=>[[X,Y+.2,Z],[X,Y-k,Z]] as V3[]);F.add(skin(f(.2)),S,W,o());F.add(skin(f(-.2)),S,W,o());for(const g of[(k:number)=>.2,(k:number)=>-k])F.add(skin(q(0).map(([X,Y,Z,k])=>[[X,Y+g(k),Z-.2],[X,Y+g(k),Z+.2]] as V3[])),S,W,o())}
  // Edge of the footway: fascia, a string course, brackets below and a pierced balustrade between panelled posts.
  for(const[e,X]of E){const x=e*X,n=16;run(24,-L-1,L+1,z=>[[x,y(z)-.95],[x+e*.2,y(z)-.95],[x+e*.2,y(z)-.12],[x+e*.36,y(z)-.05],[x+e*.36,y(z)+.1],[x,y(z)+.1]]);run(24,-L-1,L+1,z=>[[x+e*.02,y(z)+.96],[x-e*.06,y(z)+1.03],[x-e*.06,y(z)+1.12],[x+e*.34,y(z)+1.12],[x+e*.34,y(z)+1.03],[x+e*.26,y(z)+.96]]);run(24,-L-1,L+1,z=>[[x+e*.03,y(z)+.1],[x+e*.03,y(z)+.24],[x+e*.25,y(z)+.24],[x+e*.25,y(z)+.1]],0,W2);
    for(let i=0;i<=n;i++){const z=lerp(-L-1,L+1,i/n),b=y(z);st(.42,1.24,.46,x+e*.14,b,z);st(.5,.07,.54,x+e*.14,b+1.24,z);F.box(.05,.62,.24,S,W2,{x:x+e*.36,y:b+.34,z,...o()},false);if(i<n){st(.95,.34,.34,x-e*.35,b-1.22,z+1.6);st(.5,.3,.34,x-e*.55,b-1.5,z+1.6);const z1=lerp(-L-1,L+1,(i+1)/n);for(let j=1;j<11;j++){const q=lerp(z+.1,z1-.1,j/11);F.box(.11,.74,.13,S,W,{x:x+e*.14,y:y(q)+.23,z:q,...o()},false)}}}
    // Water main and cable tray on straps under the footway.
    const P=(z:number,d:number,s:number):V3=>[x-e*s,y(z)-d,z];for(let i=0;i<14;i++){const a=lerp(-L,L,i/14),b=lerp(-L,L,(i+1)/14);F.bar(P(a,1.32,1.7),P(b,1.32,1.7),.17,'metal',0x787f7b,10);F.box(.05,.34,.4,'metal',0x5c625f,{x:x-e*1.7,y:y(a)-1.3,z:a},false)}}
  // Soffit: cross beams under the road between the ties, cast in the forms and marked by damp.
  const x0=-E[0][1],x1=E[1][1];run(20,-L-1,L+1,z=>[[x0,y(z)-.34],[x1,y(z)-.34]],4,0x9b9a90,false);for(let i=0;i<=20;i++){const z=lerp(-L,L,i/20);st(x1-x0-1.4,.55,.34,(x0+x1)/2,y(z)-.9,z,4,0x8f8e84)}
  // The fittings themselves, and the violet they spill on the deck, the abutments, the quay and the leaves beside it.
  for(let i=1;i<14;i++){const z=lerp(-L,L,i/14);for(const x of RIB){for(const e of[-.42,.42])F.box(.16,.1,.2,bulb('bridges'),0x9a70ff,{x:x+e*.8,y:y(z)+.34,z:z+e},false);const p=F.pt(x,z);glow(c,p[0],p[1],2.6,0x8a4cff,.34)}}
  for(const s of[-1,1])for(const[e,X]of E){for(const[o,q,R,k]of[[0,L+1.5,7,.55],[4,L+3,8,.5],[9,L+4,8,.28]]){const p=F.pt(e*(X+o),s*q);glow(c,p[0],p[1],R,0x7a35ff,k)}const p=F.pt(e*(X+3.5),s*(L+3.5));glow(c,p[0],p[1],-7,0xffffff,.25)}
  for(const[e,X]of E)for(const q of[-L-1,L+1]){const p=F.pt(e*(X+.14),q);c.kit.props.lamp(p[0],p[1],h+(e<0?-1:1)*Math.PI/2,'heritage',y(q)+1.3)}
});};
