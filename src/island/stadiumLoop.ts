import * as T from 'three';
import type {Pt} from '../core/types';

// OSM w1229467318. One closed lap in world metres, before tile clipping and simplification.
const lap:Pt[]=[
  [2187.27,-2188.38],[2182.86,-2198.71],[2180.58,-2204.07],[2167.16,-2235.53],[2154.46,-2249.61],
  [2132.75,-2273.66],[2121.85,-2279.71],[2087.76,-2298.66],[2076.53,-2300.68],[2058.52,-2301.72],
  [2037.05,-2302.95],[2021.7,-2300.95],[1990.16,-2296.84],[1978.43,-2290.65],[1942.57,-2271.74],
  [1938.9,-2269.13],[1936.02,-2265.61],[1911.7,-2235.87],[1908.11,-2228.55],[1898.87,-2209.76],
  [1888.86,-2189.39],[1887.33,-2171.49],[1886.85,-2165.92],[1884.78,-2141.72],[1886.96,-2118.71],
  [1893.76,-2093.06],[1913.93,-2062.84],[1923.3,-2048.78],[1945.62,-2027.56],[1957.64,-2016.14],
  [1983.85,-2006.72],[1993.96,-2003.09],[2006.41,-1998.61],[2043.06,-1998.07],[2058.26,-1997.84],
  [2069.37,-2001.46],[2102.24,-2012.16],[2107.54,-2013.88],[2129.09,-2030.12],[2148.86,-2045.01],
  [2163.75,-2067.09],[2175.65,-2084.75],[2177.71,-2087.81],[2179.08,-2092.94],[2189.64,-2132.52],
  [2190.92,-2137.31],[2189.83,-2152.6],[2189.43,-2158.22],[2188.34,-2173.49],[2187.27,-2188.38],
];
// The loop crosses each ray from the stadium once. Store the radius relative to
// 150 m for half-float precision. Adjacent texels span about 24 cm along the lap.
function makeLoop(n=4096){
  const data=new Uint16Array(n),step=2*Math.PI/n;
  for(let i=1;i<lap.length;i++){
    const x=lap[i-1][0]-2036,z=lap[i-1][1]+2148,dx=lap[i][0]-lap[i-1][0],dz=lap[i][1]-lap[i-1][1];
    const start=Math.atan2(z,x),end=Math.atan2(z+dz,x+dx);
    for(let k=Math.floor(start/step-.5);(k+.5)*step>(end>start?end-2*Math.PI:end);k--){
      const a=(k+.5)*step,r=(x*dz-z*dx)/(Math.cos(a)*dz-Math.sin(a)*dx);
      data[(k+n)%n]=T.DataUtils.toHalfFloat(r-150)
    }
  }
  const tex=new T.DataTexture(data,n,1,T.RedFormat,T.HalfFloatType);
  tex.wrapS=T.RepeatWrapping;tex.magFilter=tex.minFilter=T.LinearFilter;tex.needsUpdate=true;
  return tex
}
let track:T.DataTexture|undefined;
export function hasLoop(x:number,z:number,size:number){
  return x<=2194&&x+size>=1881&&z<=-1994&&z+size>=-2306
}
export function markLoop(m:T.MeshStandardMaterial){
  const compile=m.onBeforeCompile;
  m.customProgramCacheKey=()=>'sg-ground-loop';
  m.onBeforeCompile=(sh,renderer)=>{
    sh.uniforms.uLap={value:track??=makeLoop()};
    sh.fragmentShader=sh.fragmentShader.replace('#include <common>','#include <common>\nuniform sampler2D uLap;')
      .replace('#include <color_fragment>',`#include <color_fragment>
        {
          vec2 q=wp.xz-vec2(2036.,-2148.);
          float r=length(q),d=20.;
          if(abs(r-154.)<10.){
            float a=atan(q.y,q.x==0. ? .00001 : q.x)/6.28318530718;
            d=r-150.-textureLod(uLap,vec2(a,.5),0.).r;
          }
          float aa=clamp(.5*fwidth(d),.006,1.2);
          float stripe=smoothstep(-aa,aa,d+.045)-smoothstep(-aa,aa,d-.045);
          float band=1.-smoothstep(1.25-aa,1.25+aa,abs(d));
          // Let the asphalt show through where the Gate 18 driveway ends on the lap.
          vec3 blue=mix(diffuseColor.rgb,vec3(.026,.205,.41),.94-.55*gRd);
          diffuseColor.rgb=mix(diffuseColor.rgb,mix(blue,vec3(.82),stripe),band);
        }`);
    compile.call(m,sh,renderer)
  }
}
