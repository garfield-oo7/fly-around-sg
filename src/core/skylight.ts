import * as T from 'three';
import {glowUniforms} from './glow';
/* How much sky each spot sees: dark between towers and under rain trees, open on the bay. The picture comes from
   src/island/windows.ts: share of sky at the ground, how high the things that block it reach, and the ground's height.
   Every standard material multiplies its sky light by it, so streets get depth without any baking step. */
const blank=new T.DataTexture(new Uint8Array([255,0,0,0]),1,1);blank.needsUpdate=true;
const zero=new T.DataTexture(new Uint8Array(4),1,1);zero.needsUpdate=true;
export const skyUniforms={uSky:{value:blank as T.Texture},uSkyB:{value:new T.Vector4(0,0,0,0)},uWinC:{value:new T.Vector2()},uSunT:{value:zero as T.Texture}};
Object.assign(glowUniforms,skyUniforms);
export function installSkylight(){
T.ShaderChunk.aomap_fragment+=`\n#ifdef USE_FOG\n{vec3 nw=inverseTransformDirection(normal,viewMatrix);float sv=max(sgSky(vFogW,nw),.36);/* Undersides are lit by the ground, not the sky. */sv=mix(sv,max(sv,.85),clamp(-nw.y,0.,1.));/* Shade on Singapore's roads is nearly neutral in photos: haze and cloud whiten the sky's light. */reflectedLight.indirectDiffuse*=sv*mix(vec3(1.09,1.,.83),vec3(1.),uNightK);reflectedLight.indirectSpecular*=mix(.35,1.,sv);
#if defined(STANDARD) && NUM_SUN_LIGHTS > 0
  // Sunlit ground throws warm light back up: what keeps the shaded side of a building from going grey.
  {float el=max((vec4(sunLights[0].direction,0.)*viewMatrix).y,0.);reflectedLight.indirectDiffuse+=RECIPROCAL_PI*material.diffuseColor*sunLights[0].color*el*vec3(.143,.137,.128)*(.5-.5*nw.y)*mix(.3,1.,smoothstep(.1,.8,sv));}
#endif
}\n#endif`;

/* Beyond the reach of the sharp shadow map, shadows come from the same map of heights: see mSun in windows.ts. */
{const c=T.ShaderChunk as any,a='getSunLightInfo( sunLight, directLight );';if(!c.lights_fragment_begin.includes(a))throw new Error('three changed: sun shadow hook');c.lights_fragment_begin=c.lights_fragment_begin.replace(a,a+`
  #ifdef USE_FOG
  directLight.color*=sgCloud(vFogW.xz)*sgSun(vFogW,inverseTransformDirection(normal,viewMatrix),max(smoothstep(250.,390.,distance(vFogW,cameraPosition)),step(480.,cameraPosition.y)));
  #endif`)}
}
