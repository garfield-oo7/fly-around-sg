import {along,dist,offsetLine} from '../core/geo';
import {nearY} from '../core/roads';
import type {Pt} from '../core/types';
import type {World} from '../core/world';
import {frame,type Pen,type V} from './pen';

// Continue the soffit round the same mitres as the deck. Keep the
// entrance to a side link clear of the roof supports.
export function linkCover(pen:Pen,w:World,line:Pt[],ys:number[],junction?:Pt){
  const at=(p:Pt,i:number,h:number):V=>[p[0],ys[i]+h,p[1]];
  const left=offsetLine(line,-1.66),right=offsetLine(line,1.66);
  const end=line.length-1;
  for(let i=1;i<=end;i++){
    const a=i-1;
    pen.use('metal',0xd3d5cf)
      .flat(at(left[a],a,3),at(right[a],a,3),at(right[i],i,3),at(left[i],i,3))
      .quad(at(left[a],a,2.8),at(left[i],i,2.8),at(right[i],i,2.8),at(right[a],a,2.8));
    for(const edge of [left,right])
      pen.use('metal',0x859498).beam(at(edge[a],a,3.04),at(edge[i],i,3.04),.08,.29)
  }
  for(const i of [0,end])
    pen.use('metal',0x859498).beam(at(left[i],i,3.04),at(right[i],i,3.04),.08,.29);
  for(const side of [-1,1]){
    for(const {x,z,h} of along(offsetLine(line,side*1.43),4.8,3.5)){
      if(junction&&dist([x,z],junction)<2.7)continue;
      const y=nearY(line,ys,x,z);
      pen.use('metal',0xc6ccc9).box(x,y,z,.115,2.85,.115,h);
      w.addPost(x,z,.065,y,y+2.82)
    }
  }
  for(const {x,z,h} of along(line,6,3)){
    const y=nearY(line,ys,x,z);
    pen.use('metal',0x697575).box(x,y+2.72,z,.22,.10,1.38,h,true);
    pen.use('emissive',0xffefcd,false).box(x,y+2.71,z,.16,.03,1.24,h,true)
  }
  w.addStrip(line,3.32,ys.map(y=>y+3),.2,'split')
}

// Across Jalan Tan Tock Seng the public walk runs under a second,
// enclosed storey. The lower screens start beyond the NCID turning.
export function hospitalScreens(pen:Pen,w:World,line:Pt[],ys:number[]){
  const point=(p:Pt[],i:number,h:number):V=>[p[i][0],ys[i]+h,p[i][1]];
  const a=offsetLine(line,-1.58),b=offsetLine(line,1.58);
  for(let i=1;i<line.length;i++){
    pen.use('glass',0x425762)
      .quad(point(a,i-1,3),point(a,i-1,7),point(a,i,7),point(a,i,3))
      .quad(point(b,i-1,3),point(b,i,3),point(b,i,7),point(b,i-1,7));
    pen.use('metal',0xaeb6b2)
      .beam(point(line,i-1,3.55),point(line,i,3.55),3.5,.6)
      .beam(point(line,i-1,7.3),point(line,i,7.3),3.5,.63)
  }
  for(const i of [0,line.length-1])
    pen.beam(point(a,i,7.02),point(b,i,7.02),.1,4.04);
  w.addStrip(line,3.5,ys.map(y=>y+7.3),4.3,'split');
  for(const s of [-1,1]){
    const edge=offsetLine(line,1.64*s);
    for(let i=1;i<line.length;i++){
      const span=(h:number,width:number,depth:number)=>pen.beam(point(edge,i-1,h),point(edge,i,h),width,depth);
      pen.use('metal',0xd5d9d4);
      for(let j=0;j<10;j++)span(3.8+j*.30,.115,.13);
      if(i>1){
        span(.67,.2,1.21);
        for(let j=0;j<7;j++)span(.88+j*.30,.115,.12);
        w.addWall(edge[i-1],edge[i],Math.min(ys[i-1],ys[i])+.4,Math.max(ys[i-1],ys[i])+3)
      }
      pen.use('metal',0x84948b);span(7.53,.42,.31);
      pen.use('turf',0x577637);span(7.77,.38,.27)
    }
    for(const {x,z,h,d} of along(edge,1.5,.15)){
      const y=nearY(line,ys,x,z),low=d<2.1?3.45:.02;
      pen.use('metal',0xc6ccc8).box(x,y+low,z,.24,6.78-low,.105,h);
      pen.use('turf',d%5<2?0x68933c:0x457333).box(x,y+7.59,z,.39,.21+.16*Math.sin(d)**2,1.15,h)
    }
  }
}

// The upper storey turns into the projecting corner of NCID above
// the public entrance. Leave the lower turning space unobstructed.
export function hospitalReturn(pen:Pen,w:World,[x,z]:Pt,y:number,h:number){
  const at=frame(x,y,z,h);
  const wall:Pt[]=[[-1.62,3.12],[1.62,3.12],[1.62,-2.88],[-1.62,-2.88]].map(([a,b])=>{
    const [X,,Z]=at(a,0,b);return [X,Z]
  });
  pen.use('metal',0xb6bfbe).box(...at(0,2.96,.12),3.24,4.27,6,h,true);
  for(const u of [-1.62,1.62]){
    pen.use('glass',0x425762).box(...at(u,3.5,.12),.055,3.16,5.95,h);
    pen.use('metal',0xd5d9d4);
    for(let i=0;i<10;i++)pen.box(...at(u,3.64+i*.30,.12),.16,.13,5.98,h,true)
  }
  w.addPoly(wall,y+2.96,y+7.23);
  w.addSurface(wall,y+7.23,undefined,4.27)
}

// A closed threshold on an occupied building. The backing goes into
// the facade, deep enough to enclose both sides at an angled corner.
export function bridgeDoor(pen:Pen,w:World,at:Pt,y:number,h:number,width:number,depth:number,kind:'service'|'lobby'|'lift',height=2.38){
  const p=frame(at[0],y,at[1],h),a=width/2;
  const footprint:Pt[]=[[-a,.06],[a,.06],[a,-depth],[-a,-depth]].map(([u,v])=>{
    const [x,,z]=p(u,0,v);return [x,z]
  });
  const service=kind==='service',lift=kind==='lift',b=lift?a-.24:Math.min(.9,a-.1);
  pen.use('metal',service?0xd1d3c9:0xc5c9c9).box(...p(0,-.25,-depth/2),width,height+.25,depth,h,true);
  pen.use('metal',0x364245).box(...p(0,0,.02),2*b+.1,height-.13,.06,h);
  for(const s of [-1,1]){
    const u=s*b/2;
    pen.use('metal',service?0x587e73:0xa8b1b3).box(...p(u,.045,.06),b-.04,height-.24,.042,h);
    if(lift)continue;
    const low=service?1.26:.22;
    pen.use('glass',service?0x31464a:0x406572).box(...p(u,low,.09),b-.18,2.055-low,.03,h);
    pen.use('steel',0xd0d4d2);
    if(!service)pen.box(...p(u,.95,.12),b-.15,.075,.025,h);
    for(const t of [.83,1.24])pen.box(...p(.14*s,t,.13),.034,.035,.10,h);
    pen.box(...p(.14*s,.79,.18),.035,.52,.04,h);
    pen.box(...p(u,.06,.092),b-.08,.125,.035,h)
  }
  if(lift){
    pen.use('metal',0x384345).box(...p(a-.115,.96,.02),.13,.36,.055,h);
    for(const t of [1.05,1.22])pen.use('emissive',0xffcd7b,false).box(...p(a-.115,t,.055),.061,.057,.02,h)
  }
  pen.use('metal',0x475355).box(...p(0,height-.07,.09),.47,.10,.24,h,true);
  pen.use('emissive',0xffedc3,false).box(...p(0,height-.117,.12),.38,.023,.137,h,true);
  w.addPoly(footprint,y-.25,y+height);
  w.addSurface(footprint,y+height,undefined,height+.25)
}

// The lift doors stay shut. Their thresholds are reached from both the pavement
// and the bridge. The shaft and cap also have to stop a landing from above.
export function liftTower(pen:Pen,w:World,y:(x:number,z:number)=>number,Y:number,x:number,z:number,h:number,depth:number,width:number,through=false){
  const p=frame(x,0,z,h),a=depth/2,b=width/2;
  const footprint:Pt[]=[[-a,-b],[a,-b],[a,b],[-a,b]].map(([u,v])=>{
    const [X,,Z]=p(u,0,v);return [X,Z]
  });
  const low=Math.min(...footprint.map(q=>y(...q)))-.3,top=Y+4.1;
  pen.use('metal',0xe7e7de).box(x,low,z,depth,top-low-.14,width,h);
  pen.use('metal',0xb9bdb8).box(x,top-.14,z,depth+.08,.14,width+.08,h,true);
  w.addPoly(footprint,low,top);w.addSurface(footprint,top,undefined,top-low);
  // The vent band wraps the motor room above the canopy.
  for(const k of [-1,1]){
    pen.use('metal',0x596167);
    pen.box(...p(k*a,Y+3.05,0),.04,.58,width-.36,h);
    pen.box(...p(0,Y+3.05,k*b),depth-.36,.58,.04,h);
    pen.use('metal',0xd7d8d3);
    for(let i=0;i<5;i++){
      pen.box(...p(k*(a+.035),Y+3.07+i*.12,0),.07,.055,width-.35,h);
      pen.box(...p(0,Y+3.07+i*.12,k*(b+.035)),depth-.35,.055,.07,h)
    }
  }
  for(const ground of [true,false]){
    const door=ground&&through?frame(x,0,z,h+Math.PI):p;
    const [u,,v]=door(a,0,0),level=ground?y(u,v):Y;
    pen.use('metal',0x485056).box(...door(a+.014,level,0),.045,2.28,1.74,h);
    for(const k of [-1,1])pen.use('metal',0x969fa1).box(...door(a+.05,level,k*.39),.04,2.17,.76,h);
    pen.use('metal',0x41474b).box(...door(a+.018,level+1,.99),.04,.32,.12,h);
    pen.use('emissive',0xe7b358,false).box(...door(a+.047,level+1.17,.99),.025,.06,.06,h)
  }
}

export function canopyEdge(pen:Pen,roof:Pt[],Y:number){
  pen.use('metal',0x974636);
  let a=roof[roof.length-1];
  for(const e of roof){
    pen.beam([a[0],Y+2.79,a[1]],[e[0],Y+2.79,e[1]],.09,.14);
    a=e
  }
}

// The red disc faces approaching traffic. Its bracket clears the flowers.
export function crossingSide(pen:Pen,faces:number[],a:Pt,e:Pt,side:number,Y:number){
  const d=dist(a,e),nx=(e[1]-a[1])*side/d,nz=(a[0]-e[0])*side/d;
  const x=(a[0]+e[0])/2,z=(a[1]+e[1])/2;
  pen.use('metal',0x9ba1a0);
  pen.bar([x,Y-.26,z],[x+nx*.94,Y-.26,z+nz*.94],.04);
  pen.bar([x+nx*.94,Y-.26,z+nz*.94],[x+nx*.94,Y+.22,z+nz*.94],.035);
  faces.push(x+nx*.99,Y+.25,z+nz*.99,Math.atan2(-nx,nz),10,0);
  for(const q of along([a,e],5.5,2.7)){
    const dx=q.x-nx*.46,dz=q.z-nz*.46;
    pen.use('emissive',0xfff2d2,false).box(dx,Y+2.57,dz,.13,.085,1.22,q.h,true)
  }
}
