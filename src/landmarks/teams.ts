import * as T from 'three';
import type {Site,V3} from './util';

// Warm-up formations leave the halfway line, both goal mouths and the two
// entry routes clear. Feet stay planted while the players bend and stretch.
const formation=[
  [49.6,2.8],[35,-24],[38,-9],[36,8],[33,23],
  [21.7,-27],[25,-7],[23,10],[22.4,26],[8,-8],[6.8,7]
];
const skin=[0x884f31,0xa86640,0xc88d61,0x74462f,0xe0ad83,0xb8784b];
const numerals=['abcefg','cfg','acdeg','acdfg','bcdf','abdfg','abdefg','acf','abcdefg','abcdfg'];
// Stroke centres, left to right as seen from behind the player.
const strokes=[[0,.394],[-.028,.349],[.028,.349],[0,.304],[-.028,.259],[.028,.259],[0,.214]];
const Y=new T.Vector3(0,1,0);
function pieces(shape:T.BufferGeometry,material:T.Material,count:number){
  shape.setAttribute('color',new T.Float32BufferAttribute(new Float32Array(shape.attributes.position.count*3).fill(1),3));
  const m=new T.InstancedMesh(shape,material,count);
  m.boundingSphere=new T.Sphere(new T.Vector3(0,9,0),64);
  m.instanceMatrix.setUsage(T.DynamicDrawUsage);
  m.matrixAutoUpdate=false;
  m.userData.noMirror=true;
  m.castShadow=true;
  m.receiveShadow=true;
  return m
}

export function warmUp(s:Site,y:number,axis:number,material:T.Material){
  const count=formation.length*2;
  const joints=pieces(new T.SphereGeometry(1,8,4),material,count*16+4);
  const limbs=pieces(new T.CylinderGeometry(.85,1,1,8).rotateY(Math.PI/8),material,count*19);
  const details=pieces(new T.BoxGeometry(),material,count*10);
  details.name='National Stadium player details';
  joints.name='National Stadium players';
  limbs.name='National Stadium kits';
  const people:{x:number;z:number;h:number;kit:number;shorts:number;socks:number;skin:number;keeper:boolean;number:number;size:number;phase:number}[]=[];
  const r=s.c.rand(2026),white=0xf3ede3;
  for(const side of [-1,1])for(const [i,[q,o]] of formation.entries()){
    const x=side*(q*Math.cos(axis)-o*Math.sin(axis)),z=side*(q*Math.sin(axis)+o*Math.cos(axis));
    const keeper=i===0;
    const kit=keeper?(side<0?0xf5b728:0x1fba88):side<0?0xd8172d:0x2865ce;
    const shorts=keeper?0x22262f:side<0?white:0x172849;
    const h=axis+(side>0?Math.PI:0)+Math.atan2(o,q)*.56;
    people.push({x,z,h,number:i+1,kit,shorts,socks:side<0?0xcd1932:white,skin:skin[Math.floor(r()*skin.length)],keeper,size:.965+.074*r(),phase:r()*7});
    const [u,v]=s.out([x,z]);
    s.c.world.addPost(u,v,.226,y,y+1.8)
  }
  const m=new T.Matrix4(),rot=new T.Quaternion(),pos=new T.Vector3(),scale=new T.Vector3(),colour=new T.Color();
  const frame=new T.Matrix4(),tilt=new T.Matrix4();
  let ji=0,li=0,di=0,first=true;
  function block(f:number,v:number,u:number,w:number,h:number,d:number,c:number){
    m.makeScale(w,h,d).setPosition(f,v,u).premultiply(frame);
    details.setMatrixAt(di,m);
    if(first)details.setColorAt(di,colour.setHex(c));
    di++
  }
  function oval(p:V3,w:number,h:number,d:number,a:number,c:number){
    pos.fromArray(p);scale.set(w,h,d);rot.setFromAxisAngle(Y,-a);
    joints.setMatrixAt(ji,m.compose(pos,rot,scale));
    if(first)joints.setColorAt(ji,colour.setHex(c));
    ji++
  }
  function garment(c:number){
    limbs.setMatrixAt(li,m);
    if(first)limbs.setColorAt(li,colour.setHex(c));
    li++
  }
  function bone(a:V3,b:V3,r:number,c:number){
    pos.set((b[0]+a[0])/2,(b[1]+a[1])/2,(b[2]+a[2])/2);
    scale.set(b[0]-a[0],b[1]-a[1],b[2]-a[2]);
    const length=scale.length();
    rot.setFromUnitVectors(Y,scale.multiplyScalar(1/length));
    scale.set(r,length,r);
    m.compose(pos,rot,scale);
    garment(c)
  }
  function animate(t:number){
    ji=li=di=0;
    for(const p of people){
      const {x,z,h,phase,kit,shorts,skin,socks,size}=p;
      const dir=Math.cos(h),side=Math.sin(h);
      const at=(f:number,u:number,v:number):V3=>[x+size*(dir*f-side*u),y+size*v,z+size*(side*f+dir*u)];
      const bend=.5+.5*Math.sin(t*1.8+phase),lift=.5+.5*Math.sin(t*2.5+phase*2);
      const hip=.91-.105*bend,upper=hip+.5,lean=.03+.082*bend,shift=.072*Math.sin(t*1.6+phase);
      const trim=p.keeper?shorts:white;
      oval(at(0,shift,hip-.046),.112*size,.109*size,.168*size,h,shorts);
      // The wide end of the octagon is at the shoulders. Print each
      // digit on the flat rear facet in the same tilted shirt frame.
      frame.makeRotationY(-h).multiply(tilt.makeRotationZ(-Math.atan2(lean,.5)))
        .setPosition(pos.fromArray(at(0,shift,hip))).scale(scale.setScalar(size));
      const length=Math.hypot(lean,.5);
      m.makeScale(-.15,-length,.22).setPosition(0,length/2,0).premultiply(frame);
      garment(kit);
      const digits=String(p.number);
      for(let k=0;k<digits.length;k++){
        const digit=Number(digits[k]),u=(k-(digits.length-1)/2)*.072;
        for(const bar of numerals[digit]){
          const [offset,up]=strokes['abcdefg'.indexOf(bar)];
          const across=digit===1?u:u+offset;
          const back=.15*Math.cos(Math.PI/8)*(.85+.15*up/length);
          block(-back,up,across,.012,offset ? .09 : .021,offset ? .02 : digit===1 ? .052 : .076,trim)
        }
      }
      bone(at(lean,shift,upper-.02),at(lean+.024,shift,upper+.15),.074,skin);
      bone(at(lean,shift,upper-.01),at(lean+.005,shift,upper+.025),.099,trim);
      const face=lean+.042;
      oval(at(face,shift,upper+.165),.112*size,.134*size,.105*size,h,skin);
      oval(at(face-.019,shift,upper+.24),.119,p.number%3===0 ? .071 : .084,.111,h,p.number%2?0x241c1b:0x422c20);
      oval(at(face+.103,shift,upper+.149),.024*size,.026*size,.018*size,h,skin);
      frame.makeRotationY(-h).setPosition(x,y,z).scale(scale.setScalar(size));
      block(face+.091,upper+.108,shift,.016,.006,.032,0x582d23);
      for(const d of [-1,1]){
        oval(at(face+.092,shift+.036*d,upper+.178),.012*size,.013*size,.011*size,h,0x231b19);
        const boot=at(.012,.195*d,.078),knee=at(.044+.177*bend,.164*d+shift*.4,.485-.048*bend);
        m.makeScale(.135,.027,.064).setPosition(.039,.0135,.195*d).premultiply(frame);
        garment(0x191a22);
        oval(at(.039,.195*d,.063),.133*size,.061*size,.065*size,h,p.keeper?0xf5ae31:p.number%3===0?white:0x222127);
        bone(boot,knee,.068,socks);
        bone(at(.036+.14*bend,.17*d+shift*.32,.396-.041*bend),at(.041+.156*bend,.168*d+shift*.355,.432-.045*bend),.072,kit);
        oval(knee,.077,.076,.077,h,skin);
        const edge=at(.017+.086*bend,.131*d+shift*.79,hip-.205);
        bone(knee,edge,.077,skin);
        bone(edge,at(0,.08*d+shift,hip-.027),.104,shorts);
        const reach=lift+d*.12*(1-lift);
        const shoulder=at(lean,.175*d+shift,upper-.044);
        const f=lean+.064+.086*reach,v=upper-.287+.094*reach;
        const elbow=at(f,.256*d+shift,v);
        const angle=1.5*reach-.24;
        const palm=f+.2*Math.cos(angle),wrist=v+.2*Math.sin(angle);
        const hand=at(palm,.188*d+shift,wrist);
        oval(shoulder,.088,.076,.088,h,kit);
        bone(shoulder,elbow,.086,kit);
        bone(at(lean+.055+.073*reach,.244*d+shift,upper-.25+.08*reach),elbow,.09,trim);
        oval(elbow,.061,.061,.061,h,skin);
        bone(elbow,hand,.057,skin);
        if(p.keeper){
          oval(hand,.068,.092,.048,h,white);
          oval(at(palm+.021,.144*d+shift,wrist+.016),.034,.046,.025,h,white)
        }else oval(hand,.05,.066,.048,h,skin)
      }
    }
    first=false;
    joints.count=ji;limbs.count=li;details.count=di;
    joints.instanceMatrix.needsUpdate=limbs.instanceMatrix.needsUpdate=details.instanceMatrix.needsUpdate=true
  }
  animate(0);
  s.near.root.add(joints,limbs,details);
  let last=0;
  s.c.onUpdate((_dt,t,viewer)=>{
    if(t-last<.04||Math.hypot(viewer.x-s.x,viewer.z-s.z)>260)return;
    animate(t);last=t
  })
}
