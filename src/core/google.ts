import * as T from 'three';
import {TilesRenderer} from '3d-tiles-renderer/three';
import {GLTFExtensionsPlugin} from '3d-tiles-renderer/three/plugins';import {GoogleCloudAuthPlugin} from '3d-tiles-renderer/core/plugins';
import {DRACOLoader} from 'three/addons/loaders/DRACOLoader.js';
import type {Fly} from './fly';
/** Google's Photorealistic 3D Tiles in place of our own island, with a developer-provided key. Off unless VITE_GOOGLE_3D_KEY is set (see README.md).
    Google's terms: stream from Google every time, keep nothing, build nothing from it, and always show their name and the data credits. */
export const GOOGLE_KEY:string=import.meta.env.VITE_GOOGLE_3D_KEY??'';
/** Sea level above the ellipsoid Google measures from, near Singapore, in metres. */
const SEA=8;
export class Google{
  on=false;error='';private scene=new T.Scene();private tiles:TilesRenderer;private auth:GoogleCloudAuthPlugin;private bar=document.createElement('p');private tick=0;
  constructor(private r:T.WebGLRenderer,private cam:T.PerspectiveCamera){
    const t=this.tiles=new TilesRenderer();this.auth=new GoogleCloudAuthPlugin({apiToken:GOOGLE_KEY,autoRefreshToken:true});t.registerPlugin(this.auth);t.registerPlugin(new GLTFExtensionsPlugin({dracoLoader:new DRACOLoader()}));
    // Their frame is the whole Earth. Ours is metres east, up and south of 1.285 N, 103.856 E.
    const rad=Math.PI/180,m=t.ellipsoid.getEastNorthUpFrame(1.285*rad,103.856*rad,SEA,new T.Matrix4()).invert();
    t.group.matrix.copy(new T.Matrix4().makeRotationX(-Math.PI/2).multiply(m));t.group.matrix.decompose(t.group.position,t.group.quaternion,t.group.scale);t.group.updateMatrixWorld(true);
    t.setCamera(cam);this.scene.add(t.group);this.scene.background=new T.Color(0xa9c8e8);this.scene.fog=new T.FogExp2(0xc4d6e6,.000035);
    t.addEventListener('load-error',(e:any)=>{this.error=String(e.error?.message??e.error??'could not load').replaceAll(GOOGLE_KEY,'…')});
    this.bar.className='credit google';this.bar.hidden=true;document.getElementById('ui')!.append(this.bar)}
  show(v:boolean,fly:Fly){this.on=v;this.bar.hidden=!v;document.body.classList.toggle('google-on',v);void fly}
  render(){const{r,cam,tiles:t}=this;cam.updateMatrixWorld();t.setResolutionFromRenderer(cam,r);t.update();r.setRenderTarget(null);r.info.reset();r.render(this.scene,cam);
    if(++this.tick%30===0){const who=t.getAttributions([]).filter(a=>a.type==='string').map(a=>a.value).join('; ');this.bar.textContent='Google'+(who?' · '+who:'')}}
}
