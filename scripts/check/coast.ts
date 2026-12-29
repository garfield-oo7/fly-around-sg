// npx rolldown scripts/check/coast.ts --platform node --file tmp/coast.mjs && node tmp/coast.mjs
import assert from 'node:assert/strict';
import {coastChamfer,isFullRect} from '../../src/core/coast';
import {TileGround} from '../../src/island/rim';
import {heights} from '../../src/island/terrain';
import type {Pt,RegionData} from '../../src/core/types';

// Simple reference. Measure each side separately, stepping from the four
// neighbours already visited on each sweep. Partial cover seeds both sides.
function field(pixels:Uint8ClampedArray,w:number,h:number,land:boolean){
  const a=Float32Array.from({length:w*h},(_,i)=>{
    const f=pixels[4*i]/255,coverage=land?f:1-f;
    return coverage===1?1e4:coverage*.5
  });
  for(const step of [1,-1]){
    for(let i=step>0?0:a.length-1;i>=0&&i<a.length;i+=step){
      const x=i%w;
      let best=a[i];
      if(x-step>=0&&x-step<w)best=Math.min(best,a[i-step]+1);
      const prev=i-step*w;
      if(prev>=0&&prev<a.length){
        best=Math.min(best,a[prev]+1);
        if(x)best=Math.min(best,a[prev-1]+Math.SQRT2);
        if(x+1<w)best=Math.min(best,a[prev+1]+Math.SQRT2)
      }
      a[i]=best
    }
  }
  return a
}
function check(w:number,h:number,byte:(x:number,y:number)=>number,r=1){
  const px=new Uint8ClampedArray(4*w*h);
  for(let i=0;i<w*h;i++)px[4*i]=byte(i%w,Math.floor(i/w));
  const land=field(px,w,h,true),water=field(px,w,h,false);
  const out=coastChamfer(px,w,h,r);
  for(let i=0;i<land.length;i++){
    const expected=Math.fround((land[i]>0?land[i]-.25:.25-water[i])*r);
    assert.equal(typeof out==='number'?out:out[i],expected,'shore cell '+i+' of '+w+'×'+h)
  }
}
for(let mask=0;mask<512;mask++)check(3,3,(x,y)=>(mask>>(y*3+x)&1)*255);
for(let p=0;p<=255;p++)check(13,9,(x,y)=>x===6||y===5?p:x<6?0:255,2);
for(const w of [1,2,3,31,64])for(const h of [1,2,3,19,35]){
  check(w,h,(x,y)=>(x+2*y)%13<6?255:0);
  check(w,h,(x,y)=>y<h/2?0:x%4===0?127:255)
}

// Only a complete land rectangle can avoid the canvas for these tiles.
const [a,b,c,d]:Pt[]=[[-1,-1],[6,-1],[6,6],[-1,6]];
for(const poly of [[a,b,c,d],[b,c,d,a],[d,c,b,a]])assert(isFullRect(poly,0,0,6,6));
for(const poly of [[a,b,c,a],[a,b,d,c],[a,c,b,d],[a,b,c],[a,b,c,[NaN,6]] as Pt[]])
  assert(!isFullRect(poly,0,0,6,6));
assert(!isFullRect([a,b,c,d],0,0,6.1,6));

const data:RegionData={
  id:'downtown',origin:{lat:0,lon:0},source:{osm_base:'',fetched:'',licence:''},
  bounds:{x0:-8,z0:-8,x1:520,z1:520},areas:[],buildings:[],roads:[],lines:[],trees:[],points:[],
  land:[{poly:[[-8,-8],[520,-8],[520,520],[-8,520]]}]
};
const terrain={x0:0,z0:0,cell:512,nx:2,nz:2,heights:[6,6,6,6]};
const ground=new TileGround(data,terrain,[]);
assert.equal(ground.shore(0,0),9999.75);
assert.equal(ground.shore(-8,0),-500);
assert.equal(new TileGround({...data,land:[]},terrain,[]).shore(0,0),-9999.75);
ground.coast[0]=10;
assert.equal(ground.shore(-7.5,-7.5),10);

// One correction at each edge, with mirrored falloff in the padding.
const entry=(p:number,value:number,sand?:number)=>{
  const size=sand===undefined?5:6,offset=size===5?16:0;
  const buf=Buffer.alloc(offset+size);
  buf[offset]=p;buf.writeFloatLE(value,offset+1);
  if(sand!==undefined)buf[offset+5]=sand;
  return buf.toString('base64')
};
const edge=entry(64,10),sea=entry(64,-.25,0);
ground.join(0,0,{x0_0:edge,x1_0:edge,z0_0:edge,z0_1:edge,sx0_0:sea,sx1_0:sea,sz0_0:sea,sz0_1:sea,
  sc0_0:entry(0,2,255),sc1_1:entry(0,2,255)});
for(const t of [-5,-4,-2,0,2,4,5]){
  const k=Math.max(0,1-Math.abs(t)/4);
  for(const [x,z]of [[t,256],[512-t,256],[256,t],[256,512-t]]){
    assert.equal(ground.height(x,z),6+4*k);
    assert.equal(ground.shore(x,z),9999.75-10000*k)
  }
}
assert.equal(heights(ground)[64*129],10);
assert.equal(ground.isBeach(2,2),.25);
assert.equal(ground.isBeach(514,514),.25);
assert.equal(ground.isBeach(508,512),0);
console.log('Coast distances, uniform samples, joined grid and perimeter checks passed.');
