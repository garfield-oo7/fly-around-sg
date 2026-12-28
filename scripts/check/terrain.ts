// node scripts/check/geometry.mjs
import assert from 'node:assert/strict';
import {groundMesh} from '../../src/island/terrain';

const H=new Float32Array(129*129);
for(let j=0;j<=128;j++)for(let i=0;i<=128;i++){
  H[j*129+i]=2+.08*i+.01*j+Math.sin(i*.35)*Math.cos(j*.27);
}
for(const i of [0,63,64,65,128])H[129*13+i]+=4;
H[54*129+27]-=12;

function stand(x:number,z:number){
  const i=Math.min(127,Math.floor(x/4)),j=Math.min(127,Math.floor(z/4));
  const f=x/4-i,g=z/4-j,k=j*129+i;
  return (H[k]*(1-f)+H[k+1]*f)*(1-g)+(H[k+129]*(1-f)+H[k+130]*f)*g
}
function check(a:number,b:number,size:64|128){
  const m=groundMesh(H,a,b,size),P=m.getAttribute('position'),I=m.getIndex()!;
  const edges=new Map<number,number>(),border=new Set<string>();
  let area=0,gap=0;
  for(let i=0;i<I.count;i+=3){
    const p=I.getX(i),q=I.getX(i+1),r=I.getX(i+2);
    const dy=(P.getZ(q)-P.getZ(p))*(P.getX(r)-P.getX(p))-(P.getX(q)-P.getX(p))*(P.getZ(r)-P.getZ(p));
    if(dy===0)continue; // vertical skirts
    assert(dy>0,'inverted triangle');
    area+=dy/2;
    for(const [u,v] of [[p,q],[q,r],[r,p]]){
      const key=Math.min(u,v)*P.count+Math.max(u,v);
      edges.set(key,(edges.get(key)??0)+1);
      const x=P.getX(u),z=P.getZ(u);
      if(x%256===0||z%256===0)border.add(x+','+z);
      for(const f of [0,.5]){
        const y=P.getY(u)*(1-f)+P.getY(v)*f;
        gap=Math.max(gap,Math.abs(y-stand(x*(1-f)+P.getX(v)*f,z*(1-f)+P.getZ(v)*f)))
      }
    }
  }
  assert.equal(area,(4*size)**2,'ground has a hole or overlap');
  assert(gap<=(size===128?.51:.021),'surface mismatch in metres '+gap);
  for(const [key,n] of edges)if(n!==2){
    const p=Math.floor(key/P.count),q=key%P.count;
    assert(n===1&&([a,a+size].some(x=>P.getX(p)===x*4&&P.getX(q)===x*4)
      ||[b,b+size].some(z=>P.getZ(p)===z*4&&P.getZ(q)===z*4)),'open interior edge')
  }
  for(let i=0;i<=size;i++)for(let k=0;k<=size;k+=64){
    assert(border.has((a+i)*4+','+(b+k)*4),'missing horizontal join sample');
    assert(border.has((a+k)*4+','+(b+i)*4),'missing vertical join sample')
  }
  console.log({a,b,size,triangles:I.count/3,gap});
  m.dispose()
}
for(const a of [0,64])for(const b of [0,64])check(a,b,64);
check(0,0,128);
