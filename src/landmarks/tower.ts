import {Site,curtain,panel,type Ctx,type V3} from './util';
// Changi control tower, 81 m. A white tiled shaft with one dark strip, a two-tier cab that widens upwards behind concrete ribs,
// a small blue glass cab on top and the pale radar ball.
export function build(c:Ctx){const s=new Site(c,14839,-8201,0,1200),Y=s.y,A=s.all,N=s.near,n=16,W=0xe3e2dc;
  A.cyl(3.0,3.0,59,panel,W,{y:Y,pane:[1.6,.8,.12,0]},24);A.box(1.5,58,.5,curtain,0x18222b,{x:.4,y:Y,z:3.0,pane:[1.5,3.6,.3,2]});A.box(1.5,58,.5,curtain,0x18222b,{x:-.4,y:Y,z:-3.0,pane:[1.5,3.6,.3,2]});
  const ring=(r0:number,y0:number,r1:number,y1:number,m:any,col:number,pane?:any,seg=n)=>A.surf(seg,1,(u,v)=>{const a=(u*seg+.5)/seg*Math.PI*2,r=r0+(r1-r0)*v;return[Math.cos(a)*r,Y+y0+(y1-y0)*v,Math.sin(a)*r]},m,col,{uv:(u,v)=>[u*6.283*r1,v*Math.hypot(r1-r0,y1-y0)],pane,flat:true,flip:true});
  ring(3,57,8.6,57.6,'plaster',0x9c9a93);ring(8.6,57.6,9.7,59.2,panel,W,[3,1.6,.2,0]);ring(9.0,59.2,10.2,62.4,curtain,0x14202a,[1.7,3.4,.4,3]);ring(11,62.2,11.5,63.5,panel,W,[4,1.4,.25,0]);ring(9.7,62.2,11,62.2,'plaster',0xbdbab2);ring(10.6,63.5,12,67,curtain,0x14202a,[1.9,3.7,.4,4]);ring(12.4,66.8,13,69.6,panel,W,[4.6,1.4,.25,0]);ring(11.6,66.8,12.4,66.8,'plaster',0xbdbab2);ring(13,69.6,6,70,'concrete',0x8d8b85);
  for(let i=0;i<n;i++){const a=(i+.5)/n*Math.PI*2,k=(r:number,y:number):V3=>[Math.cos(a)*r,Y+y,Math.sin(a)*r];A.beam(k(9.2,58.6),k(11.3,63),.55,.8,panel,W,[9,9,.2,0]);A.beam(k(10.9,63),k(12.9,68),.6,.9,panel,W,[9,9,.2,0])}
  ring(6.6,70,6.9,71.6,panel,0xb9bdbf,[3,1.6,.2,0]);ring(6.7,71.6,7.7,74.6,curtain,0x2b6a94,[1.4,3.1,.5,5]);ring(8.1,74.6,8.1,75.4,panel,0xd5d6d2,[4,1,.3,0]);ring(8.1,75.4,3,76,'metal',0x9ba0a2);A.cyl(2.2,1.7,1.8,'metal',0xa9adad,{y:Y+75.6});
  A.surf(20,12,(u,v)=>{const a=u*6.2832,b=(v-.5)*Math.PI*.94;return[Math.cos(a)*Math.cos(b)*3.9,Y+79.6+Math.sin(b)*3.9,Math.sin(a)*Math.cos(b)*3.9]},panel,0xcdbd97,{uv:(u,v)=>[u*18,v*9],pane:[1.5,1.5,.15,0],flip:true});
  const rail=(r:number,y:number)=>{for(let i=0;i<24;i++){const a=i/24*6.283,b=(i+1)/24*6.283;N.bar([Math.cos(a)*r,Y+y+1.1,Math.sin(a)*r],[Math.cos(b)*r,Y+y+1.1,Math.sin(b)*r],.04,'metal',0xc9cccc,4);N.bar([Math.cos(a)*r,Y+y,Math.sin(a)*r],[Math.cos(a)*r,Y+y+1.1,Math.sin(a)*r],.03,'metal',0xc9cccc,4)}};rail(12.6,69.7);rail(7.6,75.5);
  for(const[a,h]of[[.4,5],[1.9,4],[3.4,6],[5,4.4]])N.bar([Math.cos(a)*7.2,Y+75.4,Math.sin(a)*7.2],[Math.cos(a)*7.2,Y+75.4+h,Math.sin(a)*7.2],.06,'metal',0x555a5c,5);
  A.bar([3.2,Y+76,0],[3.2,Y+84,0],.05,'metal',0x777b7c,4);A.box(.5,.4,.5,'emissive',0xff3018,{x:0,y:Y+83.5});
  A.cyl(8,8,3,'concrete',0xa9a69d,{y:Y-.4},20);A.cyl(8.4,8.4,.4,'plaster',0xd6d3ca,{y:Y+2.6},20);s.post(0,0,8.2,90);s.glow(0,0,18,0xfff0d8,.3);s.done()}
