import * as T from 'three';import {PHONE} from './level';
/* Which things can throw a shadow into the picture? three.js draws the sun's view as a square round each slice of the picture and lets in whatever touches the square. Most of
   that is shadow nobody can see: at the bay, seven million triangles for a picture of two. Seen from the sun, the slice is a narrow outline inside the square, and only what
   overlaps the outline can throw a shadow on something in the picture. So this asks for the outline as well. Nothing in the picture changes. */
class Outline extends T.Frustum{edges:T.Plane[]=[];
  intersectsSphere(s:T.Sphere){if(!super.intersectsSphere(s))return false;for(const p of this.edges)if(p.distanceToPoint(s.center)<-s.radius)return false;return true}}
/** The lowest anything stands, metres. */const FLOOR=-8;
/** Shadows are fitted from here, metres, wherever the camera's own near plane is. */const NEAR=.2,proj=new T.Matrix4(),projInv=new T.Matrix4();
const near=[0,1,2,3].map(()=>new T.Vector3()),far=near.map(()=>new T.Vector3()),box=Array.from({length:8},()=>new T.Vector3()),inv=new T.Matrix4(),x=new T.Vector3(),y=new T.Vector3(),n=new T.Vector3(),q=new T.Vector3();
const EDGE=[[0,1],[1,2],[2,3],[3,0],[4,5],[5,6],[6,7],[7,4],[0,4],[1,5],[2,6],[3,7]];
/** Corners of the outline of these points, in order. */
function hull(p:number[][]){p.sort((a,b)=>a[0]-b[0]||a[1]-b[1]);const run=(l:number[][])=>{const h:number[][]=[];for(const c of l){while(h.length>1){const a=h[h.length-2],b=h[h.length-1];if((b[0]-a[0])*(c[1]-a[1])-(b[1]-a[1])*(c[0]-a[0])>1e-9)break;h.pop()}h.push(c)}h.pop();return h};return[...run(p),...run(p.slice().reverse())]}
export function tight(shadow:any){const cascades=shadow._frustums.length,F=shadow._frustums=shadow._frustums.map(()=>new Outline()) as Outline[],was=shadow.updateMatrices.bind(shadow);
  shadow.updateMatrices=(light:T.Light,cam?:T.PerspectiveCamera)=>{if(!cam?.isPerspectiveCamera)return was(light,cam);
    // The picture is shifted by part of a pixel each frame and its near plane moves with height. Either would slide the shadow map's grid and make edges crawl.
    const own=cam.near;proj.copy(cam.projectionMatrix);projInv.copy(cam.projectionMatrixInverse);cam.near=NEAR;cam.updateProjectionMatrix();was(light,cam);const end=Math.max(cam.near+1e-6,Math.min(shadow.camera.far,cam.far));inv.multiplyMatrices(cam.matrixWorld,cam.projectionMatrixInverse);
    for(let j=0;j<4;j++){near[j].set(j<2?1:-1,j===0||j===3?1:-1,cam.reversedDepth?1:-1).applyMatrix4(cam.projectionMatrixInverse);far[j].copy(near[j]).multiplyScalar(end/cam.near).applyMatrix4(cam.matrixWorld);near[j].applyMatrix4(cam.matrixWorld)}
    for(let i=0;i<cascades;i++){const c=shadow._cameras[i] as T.OrthographicCamera,a=i?shadow._cascadeData[i-1].z:cam.near,b=shadow._cascadeData[i].y;for(let j=0;j<4;j++){box[j].lerpVectors(near[j],far[j],(a-cam.near)/(end-cam.near));box[j+4].lerpVectors(near[j],far[j],(b-cam.near)/(end-cam.near))}
      x.setFromMatrixColumn(c.matrixWorld,0);y.setFromMatrixColumn(c.matrixWorld,1);const P:number[][]=[],put=(v:T.Vector3)=>P.push([v.dot(x),v.dot(y)]);
      // Nothing stands under the ground. What the picture shows below the water is the world upside down, so that part counts mirrored.
      const see=(v:T.Vector3)=>{if(v.y>=FLOOR)put(v);if(v.y<=0)put(q.set(v.x,-v.y,v.z))};box.forEach(see);for(const[k,l]of EDGE){const A=box[k],B=box[l];for(const h of[FLOOR,0])if((A.y-h)*(B.y-h)<0)see(n.lerpVectors(A,B,(h-A.y)/(B.y-A.y)).setY(h))}
      const H=P.length>2?hull(P):[],pad=/* A phone keeps a shadow map for two or three pictures, and the view turns meanwhile. */(PHONE?3:.5)+4*(c.right-c.left)/shadow.mapSize.x,E=F[i].edges;E.length=H.length>2?H.length:0;
      for(let k=0;k<E.length;k++){const s=H[k],t=H[(k+1)%H.length],dx=t[0]-s[0],dy=t[1]-s[1],d=Math.hypot(dx,dy)||1,p=E[k]??=new T.Plane();/* Inside is to the left of each edge. */const nx=-dy/d,ny=dx/d;p.normal.copy(x).multiplyScalar(nx).addScaledVector(y,ny);p.constant=pad-(nx*s[0]+ny*s[1])}}
    cam.near=own;cam.projectionMatrix.copy(proj);cam.projectionMatrixInverse.copy(projInv)}}
