import * as T from 'three';
import {coastChamfer,isFullRect} from './coast';
import type {RegionData,Road,TerrainData,Pt,GroundKind,Zone} from './types';
import {PolyIndex,area,box,clamp,lerp,smooth,inPoly,segDist} from './geo';
import {uniforms} from './env';
import {surfUniforms,SURF_GLSL} from './surf';
import type {World} from './world';
import type {Batcher} from './batch';
/* The ground of a whole region. What covers it (asphalt, granite, grass, sand...) is painted into small textures, one pair per
   256 m tile, 25 cm a pixel near the player. The shader turns the paint into surfaces with real-size paving, boards and grain,
   so any number of layers drapes over hills with no flicker, in one draw per tile. Water is painted too, and cut out. */
const TILE=256,WHITE='#fff';
const fullArea=(a:Zone)=>a.sourceArea??Math.abs(area(a.poly));
/** A tile receives a padded copy of each shoreline. Trim before dividing
 * it into panels, since the two copies can have different lengths. A bank
 * lying exactly on a tile edge belongs to its east or south neighbour. */
export function bankSpan(a:Pt,b:Pt,size:number):[Pt,Pt]|null{
  let lo=0,hi=1;
  for(const k of [0,1]){
    const d=b[k]-a[k];
    if(!d){
      if(a[k]<0||a[k]>=size)return null;
      continue
    }
    const x=-a[k]/d,y=(size-a[k])/d;
    lo=Math.max(lo,Math.min(x,y));
    hi=Math.min(hi,Math.max(x,y));
    if(lo>=hi)return null
  }
  // Both source clips are already rounded to decimetres.
  const snap=(n:number)=>Math.round(clamp(n,0,size)*10)/10;
  const at=(t:number):Pt=>[snap(lerp(a[0],b[0],t)),snap(lerp(a[1],b[1],t))];
  return [lo===0?a:at(lo),hi===1?b:at(hi)]
}
/** A drawing surface that also works inside a worker. */
export const sheet2d=(w:number,h:number,read=false)=>{const c:any=typeof document==='undefined'?new OffscreenCanvas(w,h):Object.assign(document.createElement('canvas'),{width:w,height:h});return c.getContext('2d',{willReadFrequently:read}) as CanvasRenderingContext2D};
// Two textures, three channels each. No paint at all means 'paving'.
const INK:Record<GroundKind,[string,string]>={asphalt:['#f00','#000'],granite:['#0f0','#000'],grass:['#00f','#000'],soil:['#00f','#000'],sand:['#000','#f00'],timber:['#000','#0f0'],concrete:['#000','#00f'],path:['#000','#00f'],paving:['#000','#000'],open:['#000','#ff0'],none:['#000','#000']};
/** A worn dirt trail: grass, with a mark of .4 on the second sheet. Never plain
 * 'soil', which also covers farms, building sites and mangrove. Stays under the 110 that kit/soil.ts tests for. */
const TREAD:[string,string]=['#00f','#006'];
export const ROAD_WIDTH:Record<string,number>={footway:2.4,path:1.8,cycleway:2.6,steps:2.6,pedestrian:6,corridor:0,service:4,track:3};
const ZONE:Record<string,GroundKind>={grass:'grass',park:'grass',garden:'grass',wood:'grass',forest:'grass',scrub:'grass',grassland:'grass',meadow:'grass',golf_course:'grass',heath:'grass',wetland:'grass',cemetery:'grass',recreation_ground:'grass',village_green:'grass',nature_reserve:'grass',
  beach:'sand',sand:'sand',shingle:'sand',parking:'asphalt',plaza:'granite',pedestrian:'granite',pitch:'concrete',playground:'concrete',pier:'timber',construction:'soil',bare_rock:'concrete',track:'asphalt',runway:'asphalt',taxiway:'asphalt',apron:'concrete',helipad:'concrete',mangrove:'soil',reef:'none',scrubland:'grass',farmland:'soil',landfill:'soil',quarry:'soil',brownfield:'soil',greenfield:'grass',platform:'concrete',stadium:'concrete',railway:'concrete',breakwater:'concrete',groyne:'concrete',dock:'concrete',flowerbed:'grass',dog_park:'grass',military:'grass',aerodrome:'grass',golf:'grass',fitness_station:'concrete',sports_centre:'open',school:'open',industrial:'open',commercial:'open',retail:'open',hospital:'open',garages:'concrete'};
/** Still inland water with a level of its own above the sea, and land that runs down to it. */
export const lakeside=(a:{kind:string;y?:number;cliff?:boolean})=>!a.cliff&&(a.y??0)>.3&&/^(water|basin|lake|reservoir)$/.test(a.kind);
export interface Paint{kind:GroundKind;poly:Pt[]}
export const beachZone=(a:Zone)=>(a.kind==='beach'||a.kind==='sand'||a.kind==='shingle')&&!a.inlandSand&&fullArea(a)>400;
const WATER_KIND=new Set(['water','river','canal','basin','pool','lake','reservoir','swimming_pool']);

/** Bilinear height with sea cells omitted, before cutting the beaches. */
export function landHeight(t:TerrainData,x:number,z:number){
  const u=clamp((x-t.x0)/t.cell,0,t.nx-1.001),v=clamp((z-t.z0)/t.cell,0,t.nz-1.001);
  const i=Math.floor(u),j=Math.floor(v),f=u-i,g=v-j,k=j*t.nx+i,H=t.heights;
  let s=0,w=0,a=H[k],q=(1-f)*(1-g);
  if(a>.5){s+=a*q;w+=q}
  a=H[k+1];q=f*(1-g);if(a>.5){s+=a*q;w+=q}
  a=H[k+t.nx];q=(1-f)*g;if(a>.5){s+=a*q;w+=q}
  a=H[k+t.nx+1];q=f*g;if(a>.5){s+=a*q;w+=q}
  const low=t.low&&(t.low[k]|t.low[k+1]|t.low[k+t.nx]|t.low[k+t.nx+1]);
  return w>.001?Math.max(low?.5:1.6,s/w):1.8
}
/** Metres over which the land behind a beach climbs from the sand to the survey. */
const BACK=12;
export class Ground{
  group=new T.Group();
  // Uniform tiles need only one value. Materialize a grid if the caller
  // reads or changes the underlying samples.
  private coastGrid?:Float32Array;
  /** Signed distance to the water's edge in metres, positive on land. */
  get coast(){
    if(!this.coastGrid)this.coastGrid=new Float32Array(this.cw*this.ch).fill(this.coastFill);
    return this.coastGrid
  }
  set coast(grid:Float32Array){this.coastGrid=grid}
  private cw=0;private ch=0;private cr=1;private invCr=1;private coastFill=0;
  private bx0=0;private bz0=0;private cw1=0;private ch1=0;
  private beach?:Float32Array;/** Sea floor within 22 m of a beach, 0 to 255. */private shelf?:Uint8Array;/** How far behind the sand, 0 on it to 255 at BACK metres. */private back?:Uint8Array;/** Bridges and jetties that land on a beach. */private landings:[Pt,Pt][]=[];
  private tiles=new Map<string,{far:T.Mesh;near?:T.Mesh}>();private queue:string[]=[];
  main:Zone[]=[];ponds:Zone[]=[];/** Grass verges along every road: set for Jurong Island's tiles. */ verges=false;/** Paints surveyed asphalt over the sheets, in place of centrelines. */ asphalt?:(gs:CanvasRenderingContext2D[],x0:number,z0:number,size:number)=>void;
  /** Where a way passes below decks. The road shapes in the map show the road on top there, so they stay off this ground. With `all`, so do `asphalt` and the pavement along a road. No two may overlap. */ under:{poly:Pt[];all?:boolean}[]=[];
  constructor(public d:RegionData,private t:TerrainData,private paint:Paint[],private aniso=8,private base:GroundKind='paving'){
    const bs:Zone[]=[];
    for(let i=0;i<d.areas.length;i++){
      const a=d.areas[i],k=a.kind;
      if(WATER_KIND.has(k)){const s=fullArea(a);if(k==='river'||k==='reservoir'||s>60000||s>9000&&/Reservoir|River|Strait|Lagoon/i.test(a.name??''))this.main.push(a);else if(s>25)this.ponds.push(a)}
      else if(beachZone(a))bs.push(a)
    }
    this.raster(bs)}
  private ctx(w:number,h:number){return sheet2d(w,h)}
  private path(g:CanvasRenderingContext2D,rings:Pt[][]){
    g.beginPath();
    for(let ri=0;ri<rings.length;ri++){const r=rings[ri];if(!r.length)continue;g.moveTo(r[0][0],r[0][1]);for(let i=1;i<r.length;i++)g.lineTo(r[i][0],r[i][1]);g.closePath()}
  }
  private raster(bs:Zone[]){const b=this.d.bounds,W=b.x1-b.x0,H=b.z1-b.z0;const r=this.cr=W*H>7e6?2:1,w=this.cw=Math.ceil(W/r),h=this.ch=Math.ceil(H/r);
    this.invCr=1/r;this.bx0=b.x0;this.bz0=b.z0;this.cw1=w-1;this.ch1=h-1;
    let g:CanvasRenderingContext2D|null=null;
    if(!this.d.land.length){this.coastFill=-(1e4-.25)*r}
    else if(!this.main.length&&this.d.land.length===1&&!this.d.land[0].holes?.length&&isFullRect(this.d.land[0].poly,b.x0,b.z0,b.x0+w*r,b.z0+h*r)){this.coastFill=(1e4-.25)*r}
    else{
      g=sheet2d(w,h,true);g.fillStyle='#000';g.fillRect(0,0,w,h);g.setTransform(1/r,0,0,1/r,-b.x0/r,-b.z0/r);
      g.fillStyle='#fff';for(const l of this.d.land){this.path(g,l.holes?.length?[l.poly,...l.holes]:[l.poly]);g.fill('evenodd')}
      g.fillStyle='#000';for(const m of this.main){this.path(g,m.holes?.length?[m.poly,...m.holes]:[m.poly]);g.fill('evenodd')}
      const out=coastChamfer(g.getImageData(0,0,w,h).data,w,h,r);
      if(typeof out==='number')this.coastFill=out;else this.coast=out
    }
    // Where the edge is a beach rather than a quay.
    // Most tiles have no sand. A seam may still add it in TileGround.
    if(!bs.length)return;
    this.beach=new Float32Array(w*h);this.shelf=new Uint8Array(w*h);this.back=new Uint8Array(w*h);
    g??=sheet2d(w,h,true);g.setTransform(1,0,0,1,0,0);g.fillStyle='#000';g.fillRect(0,0,w,h);g.setTransform(1/r,0,0,1/r,-b.x0/r,-b.z0/r);g.lineJoin='round';for(const[c,lw]of[['#00f',44],['#fff',24]] as [string,number][]){g.fillStyle=g.strokeStyle=c;g.lineWidth=lw;for(const a of bs){this.path(g,[a.poly]);g.fill();g.stroke()}}
    // Green counts down to the sand, a metre a ring.
    for(let m=BACK-1;m>=0;m--){g.fillStyle=g.strokeStyle='#ff'+Math.round(255*m/BACK).toString(16).padStart(2,'0')+'ff';g.lineWidth=2*m;for(const a of bs){this.path(g,[a.poly]);g.fill();if(m)g.stroke()}}
    const q=g.getImageData(0,0,w,h).data;for(let i=0;i<w*h;i++){this.beach[i]=q[i*4]/255;this.back[i]=q[i*4+1];this.shelf[i]=q[i*4+2]}
    for(const r of this.d.roads)if(r.bridge)for(let i=1;i<r.pts.length;i++){const p=r.pts[i-1],q=r.pts[i];if(this.samp(this.beach,...p,0)>0||this.samp(this.beach,...q,0)>0)this.landings.push([p,q])}}
  private samp(A:Float32Array|Uint8Array,x:number,z:number,out:number){const u=(x-this.bx0)*this.invCr-.5,v=(z-this.bz0)*this.invCr-.5;if(u<0||v<0||u>=this.cw1||v>=this.ch1)return out;const i=u|0,j=v|0,f=u-i,g=v-j,cw=this.cw,k=j*cw+i,a=A[k]+(A[k+1]-A[k])*f,b=A[k+cw]+(A[k+cw+1]-A[k+cw])*f;return a+(b-a)*g}
  shore(x:number,z:number){
    if(this.coastGrid)return this.samp(this.coastGrid,x,z,-500);
    const u=(x-this.bx0)*this.invCr-.5,v=(z-this.bz0)*this.invCr-.5;
    if(u<0||v<0||u>=this.cw1||v>=this.ch1)return -500;
    return Number.isNaN(u+v)?NaN:this.coastFill
  }
  isBeach(x:number,z:number){return this.beach?this.samp(this.beach,x,z,0):0}
  /** 0 on a beach and at the water, 1 where the land behind stands as surveyed. Without the climb the cut ended in a cliff, right where the paths run. */
  private behind(x:number,z:number,shore:number){
    let k=this.back?this.samp(this.back,x,z,0)/255*smooth(3,BACK,shore):0;
    // A deck was levelled to the cut, so the ground stays low where it lands.
    if(k>0)for(const [p,q] of this.landings)k=Math.min(k,smooth(4,14,segDist(x,z,p,q)));
    return k
  }
  /** Terrain height everywhere, continuing under water at quays (the shader cuts it away there). */
  height(x:number,z:number){let y=landHeight(this.t,x,z);const bh=this.isBeach(x,z);if(bh>.01){const d=this.shore(x,z);y=lerp(y,Math.min(y,clamp(d*.06,-5,.9)+clamp((d-15)*.04,0,1.4)),smooth(0,.8,bh)*(1-this.behind(x,z,d)))}
    // Past the beach's own band the floor would jump back to quay height, and the 8 m mesh would draw that as dry sand in the sea.
    if(this.shelf&&this.samp(this.shelf,x,z,0)>127){const d=this.shore(x,z);if(d<-5)y=Math.min(y,lerp(y,-1.2,smooth(-5,-9,d)))}return y}
  /** What feet stand on. Null over water. Beaches let you paddle. */
  stand(x:number,z:number):number|null{const b=this.d.bounds;if(x<b.x0+4||x>b.x1-4||z<b.z0+4||z>b.z1-4)return null;const s=this.shore(x,z);if(s<.35){if(s<-9||this.isBeach(x,z)<.5)return null}return this.height(x,z)}
  /** Paint one tile. */
  splat(x0:number,z0:number,n:number){return this.paintTile(x0,z0,n,TILE).map(g=>{const t=new T.CanvasTexture(g.canvas);t.flipY=false;t.anisotropy=this.aniso;t.colorSpace=T.NoColorSpace;t.wrapS=t.wrapT=T.ClampToEdgeWrapping;t.onUpdate=()=>{(t as any).image={width:n,height:n};t.onUpdate=null as any};return t})}
  /** Centre lines of surveyed footpaths. */ paths:Pt[][]|null=null;
  pathStrokes?:Pt[][];
  /** Two sheets of `n` pixels for the square of `TILE` metres at x0, z0. */
  paintTile(x0:number,z0:number,n:number,TILE:number){const res=n/TILE,gs=[this.ctx(n,n),this.ctx(n,n)];const near=(b:{x0:number;z0:number;x1:number;z1:number},m=0)=>b.x1+m>x0&&b.x0-m<x0+TILE&&b.z1+m>z0&&b.z0-m<z0+TILE;
    const ink=(f:(g:CanvasRenderingContext2D)=>void,c:[string,string])=>gs.forEach((g,i)=>{g.fillStyle=g.strokeStyle=c[i];f(g)});
    for(const g of gs){g.fillStyle=g===gs[0]?WHITE:'#000';g.fillRect(0,0,n,n);g.setTransform(res,0,0,res,-x0*res,-z0*res);g.lineJoin='round';g.lineCap='butt'}
    const poly=(z:{poly:Pt[];holes?:Pt[][]},c:[string,string])=>{if(near(box(z.poly)))ink(g=>{this.path(g,[z.poly,...z.holes??[]]);g.fill('evenodd')},c)};
    for(const a of this.d.areas)if(/^(beach|sand)$/.test(a.kind)&&near(box(a.poly),70))ink(g=>{/* Stay inside the 12 m where the beach raster lowers the sea floor. Further out the ground stands at quay height, a dry sandbank in the sea. */g.lineWidth=14;this.path(g,[a.poly]);g.stroke();g.fill()},INK.sand);
    for(const l of this.d.land)poly(l,INK[this.base]);
    const z=this.d.areas.filter(a=>ZONE[a.kind]&&a.kind!=='pier'&&near(box(a.poly))).sort((a,b)=>Math.abs(area(b.poly))-Math.abs(area(a.poly)));const stands=this.d.areas.filter(a=>a.kind==='apron'&&near(box(a.poly),36));
    // The gaps between surveyed stands at an airport are concrete too. Grass there is mapped, and goes on after.
    let field=stands.length>0;for(const a of z){if(field&&a.kind!=='aerodrome'&&a.kind!=='military'&&Math.abs(area(a.poly))<2e5){field=false;ink(g=>{g.lineWidth=66;for(const s of stands){this.path(g,[s.poly]);g.stroke();g.fill()}},INK.concrete)}
      // Keep reef paving and intertidal vegetation inside the coast. These two
      // parks include open sea at Sisters' Islands and Sembawang.
      if(/^(wetland|mangrove|mud|reef)$/.test(a.kind)||a.id==='w48958599'||a.id.startsWith('r16031452-')){
        for(const g of gs){g.save();this.path(g,this.d.land.flatMap(l=>[l.poly,...l.holes??[]]));g.clip('evenodd')}
        poly(a,INK[ZONE[a.kind]]);
        for(const g of gs)g.restore()
      }else poly(a,INK[ZONE[a.kind]])
    }
    const roads=this.d.roads.filter(r=>!r.bridge&&!r.tunnel&&r.cls!=='corridor'&&r.pts.length>1&&!((r.layer??0)<0)&&near(box(r.pts),14));
    const foot=(c:string)=>/^(footway|path|steps|pedestrian|cycleway|track|bridleway)$/.test(c);
    const w=(r:any)=>r.width||ROAD_WIDTH[r.cls]||6;
    // Real footpaths where they were surveyed: grass up to the kerb, a concrete path along it, a paved apron round each building.
    if(this.paths){const bs=this.d.buildings.filter(b=>b.minH<4&&b.h>4&&near(box(b.poly),4));ink(g=>{g.lineWidth=4.4;for(const b of bs){this.path(g,[b.poly]);g.stroke();g.fill()}},INK.paving);/* Under big open roofs (bus interchanges, depots, sheds) the floor is concrete. */ink(g=>{for(const b of bs)if(/roof|carport|shed|train_station|industrial|warehouse/.test(b.kind)&&Math.abs(area(b.poly))>500){this.path(g,[b.poly]);g.fill()}},INK.concrete);const fs=(this.pathStrokes??this.paths).filter(p=>near(box(p),3));ink(g=>{g.lineWidth=1.9;for(const p of fs){this.path2(g,p);g.stroke()}},INK.concrete)}
    /* Jurong Island's roads run between grass verges some 8 m wide, with the plot fences behind them. TYPICAL: the map does not draw verges. */
    if(this.verges)for(const r of roads){if(!foot(r.cls))ink(g=>{g.lineWidth=w(r)+(r.cls==='service'?12:22);g.lineCap='butt';this.path2(g,r.pts);g.stroke()},INK.grass)}
    const outside=(u:Ground['under'],draw:()=>void)=>{
      if(!u.length)return draw();
      const p=u.map(q=>q.poly).filter(q=>near(box(q)));if(!p.length)return draw();
      const a=x0-1,b=z0-1,c=x0+TILE+1,d=z0+TILE+1;for(const g of gs){g.save();this.path(g,[[[a,b],[c,b],[c,d],[a,d]],...p]);g.clip('evenodd')}
      draw();for(const g of gs)g.restore()
    },below=this.under.length?this.under.filter(q=>q.all):this.under;
    outside(below,()=>{for(const r of roads)if(!foot(r.cls)&&r.cls!=='service'&&!this.paths)ink(g=>{g.lineWidth=w(r)+6;g.lineCap='round';this.path2(g,r.pts);g.stroke()},INK.paving)});
    /* Park connectors are dark asphalt between two pale concrete edgings. */const tarred=(r:any)=>/asphalt/.test(r.surface??'')||r.cls==='cycleway'&&!r.surface;for(const r of roads)if(foot(r.cls)&&tarred(r))ink(g=>{g.lineWidth=w(r)+.7;g.lineCap='round';this.path2(g,r.pts);g.stroke()},INK.concrete);
    const trod=(r:Road)=>/^(ground|dirt|earth|gravel|fine_gravel|unpaved)$/.test(r.surface??'');
    for(const r of roads)if(foot(r.cls))ink(g=>{g.lineWidth=w(r);g.lineCap='round';this.path2(g,r.pts);g.stroke()},trod(r)?TREAD:INK[r.surface==='wood'?'timber':tarred(r)?'asphalt':r.cls==='cycleway'||/concrete/.test(r.surface??'')?'concrete':r.cls==='pedestrian'?'granite':'paving']);
    // The true asphalt from the kerb survey where there is one. Elsewhere, the centreline at its usual width.
    const real=this.d.asphalt?.length?this.d.asphalt:null;if(real)outside(this.under,()=>{for(const q of real)poly(q,INK.asphalt)});outside(below,()=>this.asphalt?.(gs,x0,z0,TILE));
    for(const r of roads)if(!foot(r.cls)&&(!real&&!this.asphalt||r.cls==='service'))ink(g=>{g.lineWidth=w(r);g.lineCap='round';this.path2(g,r.pts);g.stroke()},INK.asphalt);
    for(const p of this.paint)poly(p,INK[p.kind]);
    /* A lake or pond above the sea is white on both sheets: the shader then lets lawn run to the water. Beside other water the blend leaves a pale lip, which quays and canals have. */for(const a of[...this.main,...this.ponds])poly(a,[WHITE,lakeside(a)?WHITE:'#000']);
    return gs}
  private path2(g:CanvasRenderingContext2D,p:Pt[]){g.beginPath();p.forEach((q,i)=>i?g.lineTo(q[0],q[1]):g.moveTo(q[0],q[1]))}
  private make(i:number,j:number,near:boolean){const x0=this.d.bounds.x0+i*TILE,z0=this.d.bounds.z0+j*TILE,n=near?64:16,g=new T.PlaneGeometry(TILE,TILE,n,n).rotateX(-Math.PI/2).translate(x0+TILE/2,0,z0+TILE/2),p=g.attributes.position;for(let k=0;k<p.count;k++)p.setY(k,this.height(p.getX(k),p.getZ(k)));g.computeVertexNormals();g.computeBoundingSphere();
    const mt=groundMaterial();const m=new T.Mesh(g,mt);m.receiveShadow=true;m.matrixAutoUpdate=false;const[a,b]=this.splat(x0,z0,near?1024:192);Object.assign(mt.userData.u,{tA:{value:a},tB:{value:b},tO:{value:new T.Vector3(x0,z0,1/TILE)}});m.userData.tex=[a,b];return m}
  init(){const b=this.d.bounds,ni=Math.ceil((b.x1-b.x0)/TILE),nj=Math.ceil((b.z1-b.z0)/TILE);for(let i=0;i<ni;i++)for(let j=0;j<nj;j++){let any=false;for(let a=0;a<=8&&!any;a++)for(let c=0;c<=8&&!any;c++)if(this.shore(b.x0+(i+a/8)*TILE,b.z0+(j+c/8)*TILE)>-40)any=true;if(!any)continue;const far=this.make(i,j,false);this.group.add(far);this.tiles.set(i+','+j,{far})}}
  /** Swap in sharp tiles around the player, one a frame. */
  update(x:number,z:number,budget=1){const b=this.d.bounds;const want:[number,string][]=[];for(const[k,t]of this.tiles){const[i,j]=k.split(',').map(Number),dx=Math.max(b.x0+i*TILE-x,0,x-b.x0-(i+1)*TILE),dz=Math.max(b.z0+j*TILE-z,0,z-b.z0-(j+1)*TILE),d=Math.hypot(dx,dz);if(d<230&&!t.near)want.push([d,k]);else if(d>420&&t.near){this.group.remove(t.near);t.near.geometry.dispose();(t.near.material as T.Material).dispose();t.near.userData.tex.forEach((q:T.Texture)=>q.dispose());t.near=undefined;t.far.visible=true}}
    want.sort((a,c)=>a[0]-c[0]);for(const[,k]of want.slice(0,budget)){const t=this.tiles.get(k)!,[i,j]=k.split(',').map(Number);t.near=this.make(i,j,true);this.group.add(t.near);t.far.visible=false}return want.length}
  /** Quay walls and their coping stones, everywhere the land meets water and there is no beach. */
  /** Bare bank between water at `y` and the ground above it, for one stretch of shore. `u`,`v` point inland. Low banks are earth, high ones the rock of an old quarry. */
  bank(b:Batcher,p:Pt,q:Pt,u:number,v:number,y:number,grade?:(x:number,z:number)=>number,/** Metres it laps under the ground behind it. */lap=.7){const w=Math.max(.05,(grade?.(...p)??this.height(...p))-y),e=Math.max(.05,(grade?.(...q)??this.height(...q))-y),L=Math.hypot(q[0]-p[0],q[1]-p[1]);
    // Blend steep rock into the earthen slope continuously. Switching
    // profiles at the first high segment would leave a gap at the joint.
    if(L>.4&&Math.max(w,e)>.7&&(grade||Math.max(w,e)<=6)){
      const n=Math.ceil(L/(grade?2:6)),T0=[-.12,0,.22,.5,.78,1];
      const C=[0x4d5a2f,0x46512b,0x57492f,0x4c4130,0x37321f,0x23251a].map(c=>new T.Color(c));
      const stone=new T.Color(0x8f867a),pos:number[]=[],col:number[]=[],ix:number[]=[];
      for(let i=0;i<=n;i++){
        const f=i/n,X=lerp(p[0],q[0],f),Z=lerp(p[1],q[1],f);
        const h=grade?Math.max(.05,grade(X,Z)-y):lerp(w,e,f),rock=grade?smooth(4,6,h):0;
        const o=lerp(Math.min(3.4,.5+h*.8),1.45,rock);
        T0.forEach((t,k)=>{
          const j=(m:number)=>grade&&(i===0||i===n)?0:Math.abs(Math.sin(X*7.13+Z*3.77+k*2.3+m)*43758.55)%1-.5;
          const d=t<0?-lap:o*t+(k>1&&k<5?j(1)*.5:0);
          const Y=t<0?(grade?grade(X+lap*u,Z+lap*v)-y-.02:h+.02):h*(1-Math.pow(t,1.2))-.7*t+(k>1&&k<5?j(2)*.22*Math.min(1,h):0);
          const g=.9+.3*(j(3)+.5);
          pos.push(X-u*d,y+Y,Z-v*d);
          col.push(lerp(C[k].r,stone.r,rock)*g,lerp(C[k].g,stone.g,rock)*g,lerp(C[k].b,stone.b,rock)*g)
        })
      }
      const m=T0.length;
      for(let i=0;i<n;i++)for(let k=0;k<m-1;k++){
        const a=i*m+k,b=a+1,d=a+m,e=d+1;
        ix.push(a,b,d,b,e,d)
      }
      // Where a slope meets a vertical quay, its open end is visible
      // from the water. Fold the cut face down to the bed on both ends.
      if(grade)for(const side of [0,n]){
        const first=side*m,base=pos.length/3;
        const t=(side===0?1:-1)*.008/L,dx=t*(q[0]-p[0]),dz=t*(q[1]-p[1]);
        pos.push(pos[first*3]+dx,y-.7,pos[first*3+2]+dz);
        col.push(C[m-1].r,C[m-1].g,C[m-1].b);
        for(let k=0;k<m;k++){
          const j=3*(first+k);
          pos.push(pos[j]+dx,pos[j+1],pos[j+2]+dz);
          col.push(col[j],col[j+1],col[j+2]);
          if(k)ix.push(base,base+k,base+k+1)
        }
      }
      const g=new T.BufferGeometry();
      g.setAttribute('position',new T.Float32BufferAttribute(pos,3));
      g.setAttribute('color',new T.Float32BufferAttribute(col,3));
      g.setIndex(ix);g.computeVertexNormals();
      const o=g.clone();o.setIndex(ix.slice().reverse());o.computeVertexNormals();
      for(const G of[g,o])b.add(G,'rock',0xffffff,{},{cast:false});
      return
    }
    /* Where lawn runs down to the water only a hand of wet mud shows. */const flat=Math.max(w,e)<=.7,at=(o:Pt,h:number,k:number)=>[o[0]+u*(k?flat?.3:.7:-.35-Math.min(1.1,h*.35)),k?y+h:y-.7,o[1]+v*(k?flat?.3:.7:-.35-Math.min(1.1,h*.35))];const A=at(p,w,0),B=at(p,w,1),C=at(q,e,1),D=at(q,e,0);
    const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute([A,B,C,A,C,D,A,C,B,A,D,C].flat(),3));g.computeVertexNormals();if(L>.05)b.add(g,'rock',Math.max(w,e)>6?0x8f867a:flat?0x565139:0x444a2e,{},{cast:false})}
  /** Where still water meets low grass: turf that runs down at an easy slope, a hand of wet mud, and the bed under the water. No step and no ruled line. (X, Z) points to the water; u and v are the heights of the ground at p and q. */
  lip(b:Batcher,p:Pt,q:Pt,u:number,v:number,X:number,Z:number,/** The water's level. */sea=0){const L=Math.hypot(q[0]-p[0],q[1]-p[1]);if(L<.05)return;const m=Math.ceil(L/1.7),ex=(q[0]-p[0])/L,ez=(q[1]-p[1])/L,P:number[]=[],K:number[]=[],N:number[]=[],I:number[]=[],c=new T.Color();
    /* The same spot gives the same number in the next stretch, and across the edge of a tile. */const w5=(v:number)=>Math.round((v%512+512)%512*10)%5120/10,r=(x:number,z:number,k:number)=>{const s=Math.sin(w5(x)*12.99+w5(z)*78.23+k*37.7)*43758.55;return s-Math.floor(s)};
    for(let i=0;i<=m;i++){const t=i/m,x=lerp(p[0],q[0],t),z=lerp(p[1],q[1],t),h=Math.max(.02,lerp(u,v,t)-sea),n1=r(x,z,1),n2=r(x,z,2),n3=r(x,z,3),run=.22+1.5*h;/* Ends spread a little, so that no gap opens where the shore turns. */const e=i?i<m?0:.35:-.35;
      /* The first strip lies under the lawn: paint seen from afar is coarse, and the hole it leaves for the water reaches past the edge. */const row=[[-3.4,h-.6],[-.5,h-.05],[.02,h-.05*Math.min(1,h*4)],[run*(.42+.2*n1),h*(.5+.12*n2)],[run*(.95+.5*n2)+.12*n1,.015],[run*(1.3+.5*n2)+.4,-.3]];
      row.forEach(([d,y],k)=>{const w=d>0?d*e:0;const px=x+X*d+ex*w,pz=z+Z*d+ez*w;/* Where the land falls away behind the shore the hidden strip goes down with it, or it lies on the lawn as a pale sheet. */P.push(px,k<2?Math.min(sea+y,this.height(clamp(px,0,512),clamp(pz,0,512))-(k?.05:.6)):sea+y,pz);c.set(LIP[k]).multiplyScalar(.86+.28*(k===3?n2:n3));K.push(c.r,c.g,c.b);/* Lit like the lawn it belongs to. */N.push(X*.2,.97,Z*.2)})}
    const back=ex*Z-ez*X>0;for(let i=0;i<m;i++)for(let k=0;k<5;k++){const A=i*6+k,B=A+1,D=A+6,E=D+1;back?I.push(A,B,D,B,E,D):I.push(A,D,B,B,D,E)}
    const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(P,3));g.setAttribute('color',new T.Float32BufferAttribute(K,3));g.setIndex(I);g.setAttribute('normal',new T.Float32BufferAttribute(N,3));b.add(g,'turf',0xffffff,{},{cast:false})}
  /** `wild` shores have earth banks and no walls. `deck` gives the height of a boardwalk at a point, if it lies between two others: there the wall and its coping stay under the boards, and no ladder stands. */
  quays(b:Batcher,size:number,grade:(x:number,z:number)=>number,wild:(x:number,z:number)=>boolean|number=()=>false,origin:Pt=[0,0],deck?:(x:number,z:number,lo:number,hi:number)=>number|undefined){const coast=this.d.land.flatMap(l=>[l.poly,...l.holes??[]]),dry=(x:number,z:number)=>this.d.land.some(l=>inPoly(x,z,l.poly)&&!l.holes?.some(h=>inPoly(x,z,h)));const rings:Pt[][]=[...coast,...this.main.flatMap(m=>/* `ponds` gives a reservoir its bank: no quay runs round one. */lakeside(m)?[]:[m.poly,...m.holes??[]])],B=this.d.bounds;
    const inside=(p:Pt)=>p[0]>B.x0+2&&p[0]<B.x1-2&&p[1]>B.z0+2&&p[1]<B.z1-2;
    // Both Bayfront banks have the same quay in the coast and reservoir
    // rings, with opposite winding and different cuts at the tile edge.
    const promenade=origin[1]===-512&&(origin[0]===0||origin[0]===512)?new Set<string>():undefined;
    for(const[ri,r]of rings.entries())for(let i=0;i<r.length;i++){const start=r[i],end=r[(i+1)%r.length];
      if(!inside(start)&&!inside(end))continue;
      const span=bankSpan(start,end,size);
      if(!span)continue;
      const [a,c]=span,l=Math.hypot(c[0]-a[0],c[1]-a[1]);
      if(l<.01)continue;
      if(promenade){
        if(ri<coast.length)promenade.add(c+'|'+a);
        else if(promenade.has(a+'|'+c))continue
      }
      /* A river's outline that runs through open water is no shore. */if(ri>=coast.length){const x=(a[0]+c[0])/2,z=(a[1]+c[1])/2,u=(c[0]-a[0])/l*2,v=(c[1]-a[1])/l*2;if(!dry(x-v,z+u)&&!dry(x+v,z-u))continue}let n=Math.ceil(l/24);if(l>8){const H=(t:number)=>grade(lerp(a[0],c[0],t),lerp(a[1],c[1],t)),A=H(0),C=H(1);if([.25,.5,.75].some(t=>Math.abs(H(t)-lerp(A,C,t))>.3))n=Math.ceil(l/8)}for(let k=0;k<n;k++){const p:Pt=[lerp(a[0],c[0],k/n),lerp(a[1],c[1],k/n)],q:Pt=[lerp(a[0],c[0],(k+1)/n),lerp(a[1],c[1],(k+1)/n)],mx=(p[0]+q[0])/2,mz=(p[1]+q[1])/2;if(this.isBeach(mx,mz)>.4)continue;const dx=(q[0]-p[0])/l*n,dz=(q[1]-p[1])/l*n;const s=this.shore(mx-dz*2,mz+dx*2)>this.shore(mx+dz*2,mz-dx*2)?1:-1,o=.3*s;const L=l/n;let ya=grade(p[0],p[1]),yb=grade(q[0],q[1]);if(Math.abs(yb-ya)>L*.6)ya=yb=grade(mx,mz);/* the coping runs with the ground */const y=(ya+yb)/2,tilt=Math.atan2(yb-ya,L),Yt=(t:number)=>lerp(ya,yb,t);
        if(Math.abs(this.shore(mx-dz*3,mz+dx*3)-this.shore(mx+dz*3,mz-dx*3))<1.5)continue;
        const soft=wild(mx-dz*8*s,mz+dx*8*s);if(soft){if(Math.max(ya,yb)<.8)this.lip(b,p,q,ya,yb,dz*s,-dx*s);else this.bank(b,p,q,-dz*s,dx*s,0,grade,soft===true?.7:soft);continue}
        const h=Math.atan2(dx,-dz),wx=dz*s,wz=-dx*s,X=mx+origin[0],Z=mz+origin[1],r=(k:number)=>Math.abs(Math.sin(X*12.99+Z*78.23+k*37.7)*43758.55)%1;
        // The Singapore River is walled in granite; the bay, the canals and the port in concrete. Each run is a little lighter or darker than the next.
        const river=X>-2500&&X<-200&&Z>-1100&&Z<-95,tone=.93+.14*r(0),grey=(c:number)=>new T.Color(c).multiplyScalar(tone).getHex();const at=(t:number,out:number):Pt=>[lerp(p[0],q[0],t)+wx*out,lerp(p[1],q[1],t)+wz*out];
        /* From where to where, and how far the coping sinks: its top lies 14 cm over the ground, and 6 cm under the boards of a walk that crosses here. */const runs:[number,number,number][]=[];if(deck){const m=Math.ceil(L/.25),F=Array.from({length:m+1},(_,k)=>{const Y=Yt(k/m);return Math.max(0,...[.1,-.3,-.7].map(e=>{const h=deck(...at(k/m,e),Y-.36,Y+.36);return h===undefined?0:Math.max(.01,Y+.2-h)}))});for(let k=0;k<m;k++){const low=Math.max(F[k],F[k+1]),r=runs[runs.length-1];if(r&&(low?low<=r[2]&&low>r[2]-.04:!r[2]))r[1]=(k+1)/m;else runs.push([k/m,(k+1)/m,low&&low+.02])}}else runs.push([0,1,0]);
        for(const[t0,t1,low]of runs){const t=(t0+t1)/2,l=L*(t1-t0),H=Yt(t)+3.2-(low&&low+.1),[x,z]=at(t,-.3),g=new T.BoxGeometry(.6,H,l+.05),P=g.attributes.position;for(let i=0;i<P.count;i++)if(P.getY(i)>0)P.setY(i,P.getY(i)-P.getZ(i)/L*(yb-ya));b.add(g,'quay',grey(river?0x8f9288:0x99948a),{x,z,y:-3+H/2,h})}
        if(y<4.5&&y>1&&L>5){
          // A drain with a short pipe, and now and then a steel ladder whose rails bend over the coping.
          if(r(11)<.4){const y=Yt(.15+.7*r(12)),[a,c]=at(.15+.7*r(12),.05);b.cyl(.21,.21,.34,'quay',0x8a857a,{x:a,z:c,y:y-1.02,h,rz:Math.PI/2},14);b.cyl(.165,.165,.345,'plastic',0x0c0e0c,{x:a,z:c,y:y-1.02,h,rz:Math.PI/2},12)}
          if(r(13)<.13){const t=.2+.6*r(14),y=Yt(t);if(![-.4,0,.4].some(e=>[.13,-.42].some(o=>deck?.(...at(t+e/L,o),-1,y+1)!==undefined))){for(const e of[-.23,.23]){const f=t+e/L,[a,c]=at(f,.13),g=at(f,-.42);b.bar([a,-.7,c],[a,y+.72,c],.022,'metal',0x5a5f5e,6);b.bar([a,y+.72,c],[g[0],y+.72,g[1]],.022,'metal',0x5a5f5e,6);b.bar([g[0],y+.72,g[1]],[g[0],y,g[1]],.022,'metal',0x5a5f5e,6);for(const v of[.45,y-.35]){const w=at(f,0);b.bar([a,v,c],[w[0],v,w[1]],.014,'metal',0x5a5f5e,4)}}for(let v=-.4;v<y+.1;v+=.3){const a=at(t-.23/L,.13),c=at(t+.23/L,.13);b.bar([a[0],v,a[1]],[c[0],v,c[1]],.014,'metal',v<.35?0x2c332a:0x666b69,5)}}}}
        // The river walk's iron railing: turned posts, a handrail and four slim rails.
        if(river&&y<4.5&&(X<-375||Z<-275)){const Y=y+.14,G=0x2b3532,m=Math.max(1,Math.round(L/1.9));for(const[v,w]of[[1.04,.055],[.84,.022],[.62,.022],[.4,.022],[.18,.022]]){const a=at(.5,-.28);b.box(w,w,L+.03,'metal',G,{x:a[0],z:a[1],y:Y+v-w/2,h,rx:tilt})}
          for(let i=0;i<m;i++){const a=at((i+.5)/m,-.28),Y=Yt((i+.5)/m)+.14;b.box(.11,.05,.11,'metal',G,{x:a[0],z:a[1],y:Y,h});b.box(.05,1.02,.07,'metal',G,{x:a[0],z:a[1],y:Y,h});b.box(.075,.06,.075,'metal',G,{x:a[0],z:a[1],y:Y+1.04,h})}}
        // Along the Marina Channel the walls stand behind armour stone, tipped in a slope from the coping down into the water.
        if(!river&&y<5&&X>560&&X<2300&&Z>-1150&&Z<420){const n=Math.round(L*2.6);for(let i=0;i<n;i++){const u=r(200+i),v=r(300+i),k=r(400+i),out=.2+3.3*u*(.6+.4*v),e=at(r(100+i),out),R=.34+.5*k*k;b.add(STONE[i%3],'rock',grey([0x8b867a,0x79756b,0x97917f,0x6c695f][i%4]),{x:e[0],z:e[1],y:Math.max(-.35,Yt(r(100+i))-.45-out*.86)+(v-.5)*.3,ry:u*6.3,rx:v*3,s:[R*1.25,R*.85,R]},{cast:false})}}
        for(const[t0,t1,low]of runs){const t=(t0+t1)/2,[x,z]=at(t,-.3);b.box(.75,.16,Math.hypot(L,yb-ya)*(t1-t0)+.05,'granite',0xb3ada1,{x,z,y:Yt(t)-.02-low,h,rx:tilt})}}}}
}
/** From the lawn down into the water: turf, damp turf, mud, the bed. */
const LIP=[0x566a2c,0x566a2c,0x4e632d,0x435329,0x353c28,0x24281e];
/** Three broken stones for revetments. */
const STONE=[1,2,3].map(k=>{const g=new T.IcosahedronGeometry(1,0),p=g.attributes.position as T.BufferAttribute;for(let i=0;i<p.count;i++){const x=p.getX(i),y=p.getY(i),z=p.getZ(i),q=.78+.4*Math.abs(Math.sin(x*3.1*k+y*5.3+z*2.7));p.setXYZ(i,x*q,y*q,z*q)}g.computeVertexNormals();return g});
/** True ground colour from satellite pictures, one for the whole island. Set by src/island/far.ts. */
export const baseUniforms={uBase:{value:new T.DataTexture(new Uint8Array([128,128,128,0]),1,1) as T.Texture},uBaseB:{value:new T.Vector4(0,0,0,0)}};baseUniforms.uBase.value.needsUpdate=true;
export function groundMaterial(){const m=new T.MeshStandardMaterial({roughness:.9,metalness:0,color:0xffffff});m.userData.u={hide:{value:new T.Vector4(0,0,0,0)}};m.customProgramCacheKey=()=>'sg-ground';
  m.onBeforeCompile=sh=>{Object.assign(sh.uniforms,m.userData.u,uniforms,surfUniforms,baseUniforms);
    sh.vertexShader=sh.vertexShader.replace('#include <common>','#include <common>\nvarying vec3 wp;').replace('#include <project_vertex>','#include <project_vertex>\nwp=(modelMatrix*vec4(transformed,1.)).xyz;');
    sh.fragmentShader=sh.fragmentShader.replace('#include <common>',`#include <common>
      varying vec3 wp;uniform sampler2D tA,tB;uniform vec3 tO;uniform vec4 hide;uniform sampler2D uBase;uniform vec4 uBaseB;uniform float uWet,uTime;float gR;float gRd=0.,gGr=0.;vec3 gN;vec2 gS=vec2(0.);
      ${SURF_GLSL}
      float h21(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
      float vn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h21(i),h21(i+vec2(1,0)),f.x),mix(h21(i+vec2(0,1)),h21(i+vec2(1,1)),f.x),f.y);}
      // How much of a spot is painted as a worn trail (TREAD). Nought for every other ink and for any blend of them.
      float trod(vec3 a,vec3 b){float w=min(a.r,min(a.g,a.b)),l=min(w,min(b.r,min(b.g,b.b)));a-=w;b-=l;float t=(dot(a,vec3(1.))+dot(b,vec3(1.))-min(b.r,b.g)-1.+l)*2.5;return t<.06?0.:min(t,1.);}
      // Joint lines that fade out before they alias.
      float joint(vec2 q,vec2 size,float w){vec2 e=abs(fract(q/size)-.5)*size;vec2 fw=fwidth(q)+1e-4;vec2 l=smoothstep(size*.5-w-fw,size*.5-w+fw*.2,e)*clamp(w*2./fw,0.,1.);return max(l.x,l.y)*(1.-smoothstep(size.y*.35,size.y*1.4,max(fw.x,fw.y)));}`)
    .replace('#include <color_fragment>',`
      vec2 su=(wp.xz-tO.xy)*tO.z;vec3 A=texture2D(tA,su).rgb,B=texture2D(tB,su).rgb;float tr=trod(A,B),wood=0.,wat=min(A.r,min(A.g,A.b));if(wat>.5)discard;{vec2 hq=step(.5,su);float hk=hq.y<.5?(hq.x<.5?hide.x:hide.y):(hq.x<.5?hide.z:hide.w);if(hk>.5)discard;}A=max(A-wat,0.);{float lk=min(wat,min(B.r,min(B.g,B.b)));A/=max(1.-lk,.4);B=(B-lk)/max(1.-lk,.4);B.b=max(B.b-.4*tr,0.);}
      vec2 p=wp.xz;float dst=length(vFogW-cameraPosition);float n1=vn(p*.21),n2=vn(p*1.7),n3=vn(p*9.),n4=vn(p*110.)*.6+vn(p*47.)*.4;float nr=1.-smoothstep(8.,45.,dst);float grit=(n4-.5)*nr;
      /* Stones, mortar and sand have grain at every size, so near or far a photo of asphalt is never smooth. Two octaves of noise about two pixels wide, one fading into the next. */
      {float ax=length(dFdx(p)),ay=length(dFdy(p)),fp=pow(max(min(ax,ay),1e-5),.84)*pow(max(max(ax,ay),1e-5),.16),lo=log2(max(fp,.0028)*1.2),o0=floor(lo),fr=lo-o0,s0=exp2(-o0);gGr=(mix(vn(p*s0+3.7),vn(p*s0*.5+3.7),fr)-.5)*(1.+1.1*fr*(1.-fr))*(1.-smoothstep(30.,130.,dst));}
      /* The paint a metre and half a metre blurred: how near a spot lies to the edge of its lawn or pavement. */float mpp=1./(tO.z*float(textureSize(tA,0).x));vec3 LA=textureLod(tA,su,max(0.,log2(1.1/mpp))).rgb,LB=textureLod(tB,su,max(0.,log2(.8/mpp))).rgb;float worn=trod(LA,LB);{float lk=min(min(LA.r,min(LA.g,LA.b)),min(LB.r,min(LB.g,LB.b)));LA=max(LA-lk,0.)/max(1.-lk,.4);LB=(LB-lk)/max(1.-lk,.4);LB.b=max(LB.b-.4*worn,0.);}/* The concrete edging of an asphalt path: cast straight, and kept clear of turf. */float edg=smoothstep(.10,.28,LA.r)*smoothstep(.06,.22,LA.b)*smoothstep(.04,.14,LB.b);float un=min(B.r,B.g);B.rg-=un;float w[8];w[0]=A.r;w[1]=A.g;w[2]=A.b;w[3]=B.r;w[4]=B.g;w[5]=B.b;w[6]=max(0.,1.-A.r-A.g-A.b-B.r-B.g-B.b-un);w[7]=un;
      // Sharpen the painted edges.
      w[2]+=(n3-.5)*.30*nr*(1.-edg)*min(w[2]*3.,1.)*min((1.-w[2])*3.,1.);float tot=0.;for(int i=0;i<8;i++){w[i]=smoothstep(.5-min(.45,fwidth(w[i])*1.+.12),.5+min(.45,fwidth(w[i])*1.+.12),w[i]);tot+=w[i];}if(tot<.01){w[6]=1.;tot=1.;}
      float gw=A.b,lawn=smoothstep(.5,.9,A.b);if(w[7]>.003){vec3 s=texture2D(uBase,(p+(vec2(n1,vn(p*.21+9.))-.5)*9.-uBaseB.xy)*uBaseB.zw).rgb;float gr=(2.*s.g-s.r-s.b)/(s.r+s.g+s.b+.001),k=smoothstep(.115,.150,gr+(vn(p*.06+4.)-.5)*.05+(n2-.5)*.012);w[2]+=w[7]*k;gw=max(gw,un*k);float a=w[7]*(1.-k),q=step(.5,h21(floor(mat2(.92,.39,-.39,.92)*p/vec2(38.,27.))+70.));w[0]+=a*(1.-q);w[5]+=a*q;}
      vec3 c=vec3(0.);float ro=0.,sk=0.;gN=vec3(0.);vec4 sf;vec3 sn;float cj=1.-uScan;
      if(w[0]>.003){/* Old asphalt in the tropical sun is mid grey, a little darker than the kerb. Stains at 100, 20 and 5 m, never in rectangles. */
        float st=vn(p*.0097+vec2(31.,7.))*.62+vn(p*.043+3.)*.38;float g1=1.-smoothstep(2.5,13.,dst);vec3 k=mix(vec3(.168,.169,.171),vec3(.232,.229,.222),smoothstep(.30,.72,st))*(.95+.10*vn(p*.31+17.));k*=1.+.07*(vn(p*1.9+5.)-.5)+.06*(vn(p*6.1)-.5)*nr;/* Old drips and spills, and pale dust that rain leaves in the hollows. */k*=1.-.13*smoothstep(.62,.90,vn(p*1.37+44.)*.45+vn(p*4.9+9.)*.35+vn(p*13.)*.2)*smoothstep(.52,.74,vn(p*.071+15.));k=mix(k,k*vec3(1.09,1.08,1.05),smoothstep(.56,.80,vn(p*.17+61.)*.7+vn(p*.9+2.)*.3));
        {// Cracks run along and across the road and break off. Closed loops only happen in noise.
        vec2 cq=mat2(.94,.34,-.34,.94)*p;float c1=abs(cq.x-floor(cq.x/3.7+.5)*3.7+(vn(vec2(cq.y*.9,floor(cq.x/3.7+.5)))-.5)*.9+(vn(cq*5.)-.5)*.09),c2=abs(cq.y-floor(cq.y/5.3+.5)*5.3+(vn(vec2(cq.x*1.1,floor(cq.y/5.3+.5)+40.))-.5)*.8+(vn(cq*6.)-.5)*.08);
        float ck=min(c1+step(.45,vn(vec2(cq.y*.23,floor(cq.x/3.7+.5)*7.))),c2+step(.40,vn(vec2(cq.x*.21,floor(cq.y/5.3+.5)*9.+3.))));float seal=smoothstep(.50,.70,vn(p*.06+9.))*nr;k*=1.-.34*(1.-smoothstep(.002,.014,ck))*seal;/* Some are sealed with a band of tar a few centimetres wide, darker and glossier. */float tar=(1.-smoothstep(.014,.024,ck))*step(.6,vn(p*.11+23.))*seal*(1.-smoothstep(.012,.04,length(fwidth(p))));k*=1.-.5*tar;sk=tar;}k*=1.+grit*.22*cj;surf2(0.,p,2.,n2,sf,sn);
        /* Stone by stone from the scan, without its own soft blotches: divided by a blurred copy of itself. */
        {vec3 u0=vec3(p/2.,0.);vec3 a=texture(uSC,u0).rgb,b=textureLod(uSC,u0,6.).rgb;vec3 hp=(a*a)/max(b*b,vec3(.02));hp=mix(vec3(dot(hp,vec3(.3,.59,.11))),hp,.3);vec3 sg=mix(vec3(dot(sf.rgb,vec3(.3,.59,.11))),sf.rgb,.3);k*=mix(vec3(1.),mix(pow(sg,vec3(.4)),pow(clamp(hp,vec3(.35),vec3(2.2)),vec3(.52)),uScan),.12+.88*g1);}
        k*=1.+gGr*mix(.30,.15,smoothstep(3.,45.,dst));gS=w[0]*sn.xy;c+=w[0]*k;ro+=w[0]*(.86-.1*n1+sf.a*(.3+.7*g1)-.3*sk);gN+=w[0]*sn*(.10+.55*g1);}
      if(w[1]>.003){vec2 q=p;q.x+=step(1.,mod(floor(q.y/.6),2.))*.6;vec2 id=floor(q/vec2(1.2,.6));float v=h21(id);vec3 k=mix(vec3(.43,.405,.37),vec3(.52,.49,.445),v);k*=.93+.14*n1+(grit*.22+(n3-.5)*.05*nr)*cj;k*=1.-.42*joint(q,vec2(1.2,.6),.004)*cj;surf1(1.,p,2.4,sf,sn);k*=sf.rgb;c+=w[1]*k;ro+=w[1]*(.55+.12*v*cj+.12*n2+sf.a);gN+=w[1]*sn*.8;}
      if(w[2]>.003){float bl=vn(p*vec2(31.,37.))*.5+vn(p*83.)*.5;vec3 k=mix(vec3(.066,.104,.028),vec3(.135,.172,.052),n2*.45+n1*.3+vn(p*.021)*.25);k=mix(k,vec3(.172,.172,.088),max(smoothstep(.72,.95,vn(p*.55+7.))*.35,smoothstep(.55,.9,vn(p*.033+3.))*.45));// Dry and thin where it drains or people cut across, darker and rank where it stays wet, bare along the edges.
        float m1=vn(p*.085+20.),m2=vn(p*.31+5.);k=mix(k,vec3(.176,.176,.092)*(.85+.3*n2),smoothstep(.52,.86,m1*.6+m2*.4)*.62);k*=mix(1.,.70,smoothstep(.55,.85,vn(p*.047+60.)));float edge=1.-smoothstep(.52,.80,gw);/* Longer, ranker grass along the edges the mower misses. */k=mix(k,vec3(.085,.11,.032)*(.7+.6*vn(p*1.7+3.)),smoothstep(.95,.6,gw)*.55);k=mix(k,vec3(.20,.155,.105)*(.8+.4*n2),edge*smoothstep(.30,.62,m2+.25*n2)*.75);/* Along kerbs and paths the mower scalps it and feet and run-off bare the soil, in stretches and with a ragged line. Between them it grows long and dark. */{float bd=1.-smoothstep(.50,.98,LA.b+min(LB.r,LB.g)),rg=(vn(p*1.45+13.)-.5)*.62+(vn(p*5.3+3.)-.5)*.42+(vn(p*17.)-.5)*.20*nr,wn_=smoothstep(.34,.60,vn(p*.075+27.)*.7+vn(p*.29+8.)*.3),sl=smoothstep(.50,.78,bd+rg*(.9-.3*bd)-.30*(1.-wn_)-.06);k=mix(k,vec3(.060,.085,.024)*(.75+.5*n2),bd*(1.-wn_)*.55);vec3 so=mix(vec3(.118,.098,.076),vec3(.188,.162,.128),vn(p*2.3+6.))*(.82+.36*vn(p*23.)*nr+.18*(1.-nr));k=mix(k,so,sl*.88);/* Dead leaves and mown grass blown against the edge. */if(nr>.02){vec2 lg=p*vec2(13.,11.),li=floor(lg);float lh=h21(li+3.);vec2 lc=fract(lg)-.5-(vec2(h21(li+1.),h21(li+2.))-.5)*.5;float la=lh*40.;lc=mat2(cos(la),sin(la),-sin(la),cos(la))*lc;float lf=(1.-smoothstep(.16,.22,length(lc*vec2(1.,2.2))))*step(h21(li+7.),.10+.40*bd*smoothstep(.35,.7,m1+.2));k=mix(k,mix(vec3(.150,.098,.056),vec3(.215,.178,.112),h21(li+9.))*(.7+.5*lh),lf*nr*.85);}}k=mix(k,vec3(.10,.145,.035),smoothstep(.80,.88,vn(p*1.15+33.))*.6*nr);
        k*=mix(1.,.55+.95*bl,nr*cj);surf2(2.,p,2.,n2,sf,sn);k*=pow(sf.rgb,vec3(1.35));c+=w[2]*k;ro+=w[2]*.95;gN+=w[2]*sn*1.2;}
      if(w[3]>.003){float wetS=1.-smoothstep(.12,.62,wp.y+.1*n1);vec3 k=mix(vec3(.60,.475,.31),vec3(.68,.555,.385),n2);/* Sentosa's sand is imported and nearly white. */k=mix(k,mix(vec3(.70,.63,.51),vec3(.78,.71,.585),n2),step(-5300.,p.x)*step(p.x,-2700.)*step(2950.,p.y)*step(p.y,5200.));k*=.93+.12*n1+(grit*.3+(n3-.5)*.12*nr)*cj;k*=mix(1.,.58,wetS);// Weed and twigs left in two broken lines by the last tides.
        {float tl=wp.y+.10*(vn(p*.16+31.)-.5)+.05*(n2-.5);float wr=max(1.-smoothstep(.0,.055,abs(tl-.66)),.7*(1.-smoothstep(.0,.035,abs(tl-.84))));float bits=vn(p*vec2(5.1,4.3))*.55+vn(p*17.)*.45;k=mix(k,vec3(.105,.075,.045)*(.7+.7*n3),wr*smoothstep(.50,.62,bits)*.85);}
        surf2(3.,p,1.8,n2,sf,sn);k*=pow(sf.rgb,vec3(1.2));c+=w[3]*k;ro+=w[3]*mix(.95,.28,wetS);gN+=w[3]*sn*mix(1.4,.3,wetS);}
      if(w[4]>.003){vec2 q=p.yx;float id=floor(q.x/.14);vec3 k=mix(vec3(.215,.170,.128),vec3(.330,.275,.220),h21(vec2(id,floor((q.y+id*1.7)/2.4))));k*=mix(1.,.86+.28*vn(vec2(q.x*30.,q.y*2.)),cj);k*=1.-.65*joint(vec2(q.x,q.y+id*1.7),vec2(.14,2.4),.004)*cj;surf1(4.,p,1.8,sf,sn);k*=sf.rgb;c+=w[4]*k;ro+=w[4]*(.72+sf.a);gN+=w[4]*sn;}
      if(w[5]>.003){vec3 k=vec3(.350,.342,.322)*(.86+.2*n1+.06*(n3-.5));k*=1.+grit*.25*cj;k*=1.-.3*joint(p,vec2(3.,3.),.006);surf2(5.,p,2.5,n2,sf,sn);k*=mix(vec3(1.),sf.rgb,.5);c+=w[5]*k;ro+=w[5]*(.85+sf.a);gN+=w[5]*sn*.3;}
      if(w[6]>.003){vec2 id=floor(p/.3);float v=h21(id);vec3 k=mix(vec3(.40,.375,.345),vec3(.465,.44,.41),v);k=mix(mix(vec3(.40,.375,.345),vec3(.465,.44,.41),.5),k,max(cj,.0));k*=.9+.18*n1+grit*.2*cj;k*=1.-.35*joint(p,vec2(.3,.3),.0035)*cj;surf1(6.,p,2.,sf,sn);k*=sf.rgb;c+=w[6]*k;ro+=w[6]*(.72+.1*v*cj+sf.a);gN+=w[6]*sn*.8;}
      // Paving here is never clean: black mould in the damp, drips, tyre and foot tracks, gum.
      {float pv=clamp(w[1]*.8+w[5]+w[6],0.,1.);if(pv>.01){{/* Open ground counts as paved here, or a band of grime would run where the two meet. */float pw=clamp(1.-LA.r-LA.b-abs(LB.r-LB.g),0.,1.),pe=(1.-smoothstep(.50,.97,pw))*(1.-.8*edg),ml=vn(p*1.1+40.)*.55+vn(p*4.7+3.)*.30+vn(p*13.)*.15;c*=mix(vec3(1.),vec3(.50,.49,.41),pv*pe*smoothstep(.26,.60,ml)*.9);/* Algae in long dark tongues where water runs across. */float al=vn(vec2(dot(p,vec2(.8,.6))*1.9,dot(p,vec2(-.6,.8))*.35)+70.);c*=mix(vec3(1.),vec3(.66,.67,.62),pv*smoothstep(.56,.86,al*.55+ml*.45)*.50);}float mo=vn(p*.10+2.)*.5+vn(p*.43+8.)*.3+vn(p*1.9)*.2;vec2 gp=p*4.3,gi=floor(gp);float gum=smoothstep(.955,.97,h21(gi))*(1.-smoothstep(.008,.013+.012*h21(gi+5.),length(fract(gp)-.25-.5*vec2(h21(gi+1.),h21(gi+2.)))/4.3))*nr;c*=mix(vec3(1.),vec3(.66,.66,.62),pv*smoothstep(.44,.84,mo)*.60);c*=1.-pv*.10*smoothstep(.4,.7,vn(p*vec2(.9,.12)+15.));c*=1.-.55*pv*gum;}}
      // From the air, open ground in town is a patchwork of car parks, repairs and stains, darker than clean paving.
      {float fr=smoothstep(60.,400.,dst)*(w[6]+w[5]*.6)/tot;vec4 sat=texture2D(uBase,(p-uBaseB.xy)*uBaseB.zw);float pa=vn(p*.035)*.6+vn(p*.11+9.)*.4;c*=mix(1.,.42+.62*pa,fr*(1.-sat.a));c/=tot;vec3 sc=sat.rgb*(.86+.28*vn(p*.12));
        // Bare ground at work, seen from the air: slabs poured at different times, repairs, wheel tracks and gravel. The satellite gives the tone only.
        if(un>.5&&gw<.5){vec2 r=mat2(.92,.39,-.39,.92)*p;float sl=h21(floor(r/vec2(38.,27.))+3.),s2=h21(floor(r/vec2(12.5,9.))+17.),s3=h21(floor(r/vec2(4.,4.))+31.),ds=smoothstep(900.,250.,dst);
          float y=dot(sc,vec3(.3,.59,.11));sc=mix(vec3(y)*vec3(1.,1.,.97),sc,.24)*1.16;sc*=.86+.26*sl+ds*(.16*(s2-.5)+.10*(s3-.5)*step(.45,sl));sc*=1.-.20*ds*step(.86,s2)-.22*ds*joint(r,vec2(38.,27.),.35);
          float tr=abs(fract(r.y/19.+.35*vn(r*.013))-.5);sc*=1.-.16*ds*smoothstep(.07,.02,abs(tr-.2))*smoothstep(.35,.6,vn(r*.02+4.));sc*=.93+.14*vn(p*.9)*ds;sc=mix(sc,vec3(.10,.125,.05),.55*smoothstep(.66,.80,vn(p*.045+51.)*.6+vn(p*.23+7.)*.4));}
        // Old earthworks show orange in the satellite's picture. Under turf they are dusty tan, and sunlit grass is lighter than it has it.
        if(gw>.4){float y=dot(sc,vec3(.3,.59,.11));sc=mix(sc,y*vec3(1.13,1.,.66),smoothstep(1.04,1.40,sc.r/max(sc.g,.004))*.85)*mix(1.14,1.,smoothstep(1500.,4000.,dst));}
        c=mix(c,sc,sat.a*mix(smoothstep(45.,420.,dst),smoothstep(30.,260.,dst),un)*(un>.5?.95:w[0]>.5?.35:.8));c*=tot;}
      // Grass seen from a distance: mown in passes, dry on the rises, rank in the hollows, and crossed by the short cuts people wear into it.
      if(w[2]>.02){float gk=w[2]/tot,fk=smoothstep(25.,140.,dst),px=max(length(dFdx(p)),length(dFdy(p)));float ga=.29;vec2 gr=vec2(cos(ga)*p.x+sin(ga)*p.y,-sin(ga)*p.x+cos(ga)*p.y);
        // Nobody mows Pulau Ubin or Tekong: rank grass, fern and bush in clumps.
        // Mown turf in the sun is a bright yellow-green that changes from place to place: deeper where it stays damp, straw on the dry
        // stretches, worn to earth where people stand. Multiplied in, so the satellite's tone far off and the turf near by change alike.
        {float m100=vn(p*.0105+17.),m20=vn(p*.05+3.)*.65+vn(p*.13+11.)*.35,m5=vn(p*.23+29.)*.6+vn(p*.61+2.)*.4;vec3 tone=mix(vec3(.84,.97,.92),vec3(1.12,1.16,.86),smoothstep(.22,.78,m100))*(.86+.28*m5)*(1.-.30*(vn(p*1.3+5.)*.6+vn(p*3.1+8.)*.4-.5)*(1.-smoothstep(.25,1.4,px)));
          tone=mix(tone,vec3(1.50,1.34,1.02),smoothstep(.50,.78,m20+.14*(m100-.5)+.20*(m5-.5)+.10*(vn(p*1.9+8.)-.5))*.55);tone*=mix(.80,1.,smoothstep(.25,.42,m20));c*=mix(vec3(1.),tone*1.04,gk);
          /* Worn through in tufts, never as a cut-out patch. */float bare=smoothstep(.66,.90,vn(p*.085+71.+(vec2(m5,vn(p*.4+3.))-.5)*1.6)*.66+m5*.22+(vn(p*1.7+13.)*.6+vn(p*4.3)*.4)*.18)*smoothstep(.40,.62,m20);c=mix(c,vec3(.265,.215,.158)*(.78+.44*m5)*tot,gk*bare*.72);}
        float wl=gk*max(step(7700.,p.x)*step(p.y,-12150.),step(17000.,p.x)*step(p.y,-10400.));if(wl>.01){float cl=vn(p*.055+3.)*.42+vn(p*.19+8.)*.33+vn(p*.62+2.)*.25;vec3 k=mix(vec3(.045,.068,.022),vec3(.135,.150,.058),smoothstep(.30,.72,cl));k=mix(k,vec3(.168,.162,.088),smoothstep(.62,.8,vn(p*.028+50.))*.6);k*=.8+.45*vn(p*1.6);c=mix(c,k*tot,wl);}
        // Grass is cut plot by plot, by different crews in different weeks: a fresh cut is pale and shows the mower's passes, one left for a month is deep and dull.
        {vec2 q=mat2(.96,.28,-.28,.96)*p+(vec2(vn(p*.017+6.),vn(p*.017+44.))-.5)*22.,cz=vec2(124.,78.);vec2 pc=q/cz;pc.x+=.37*floor(pc.y);vec2 pi=floor(pc),pf=(.5-abs(fract(pc)-.5))*cz;float ph=h21(pi+31.),in_=smoothstep(0.,1.2+px,min(pf.x,pf.y));vec3 cut=ph<.34?vec3(1.20,1.15,.98):ph<.68?vec3(1.):vec3(.76,.85,.76);c*=mix(vec3(1.),cut,in_*(gk-wl)*(.45+.55*lawn));
          float st=smoothstep(.38,.62,abs(fract(gr.x/4.6+.10*vn(gr*.05))-.5)*2.);c*=1.+(st-.5)*.09*step(ph,.34)*in_*lawn*(gk-wl)*(1.-smoothstep(1.3,3.6,px));}
        float dr=vn(p*.024+3.)*.55+vn(p*.085+12.)*.3+vn(p*.31+7.)*.15;c=mix(c,c*vec3(1.26,1.22,1.20),gk*fk*smoothstep(.50,.74,dr)*.8);c*=1.-.30*gk*fk*smoothstep(.56,.78,vn(p*.031+77.)*.6+vn(p*.12+41.)*.4);c*=1.+(vn(p*.7)-.5)*.30*gk*fk*(1.-smoothstep(.7,2.,px));
        // From the air sunlit turf is a bright yellow-green, mottled at the size of a car and of a house.
        c*=mix(vec3(1.),vec3(1.24,1.20,1.04)*(.80+.40*(vn(p*.17+51.)*.55+vn(p*.052+23.)*.45)),gk*fk*(1.-wl)*(1.-smoothstep(2.5,8.,px)));
        /* Short cuts: a line a foot or two wide wherever a slow noise crosses its middle. Divided by its own slope, or the line would swell into mud where the noise runs flat. */
        float pk=smoothstep(.10,.5,gk);if(pk>0.){vec2 e=vec2(3.,0.);float bend=(vn(p*.06)-.5)*.10,tn=vn(p*.0105+bend),sl=length(vec2(vn((p+e)*.0105+bend),vn((p+e.yx)*.0105+bend))-tn)/3.,d1=abs(tn-.5)/max(sl,.0022)+smoothstep(.0046,.0026,sl)*9.;
          mat2 R2=mat2(.6,.8,-.8,.6);float b2=(vn(p*.05+9.)-.5)*.12+17.,t2=vn(R2*p*.0125+b2),s2=length(vec2(vn(R2*(p+e)*.0125+b2),vn(R2*(p+e.yx)*.0125+b2))-t2)/3.,d2=abs(t2-.5)/max(s2,.0026)+smoothstep(.0054,.0030,s2)*9.;
          float fray=(vn(p*1.3+21.)-.5)*.7,w1=smoothstep(.34,.50,vn(p*.017+5.)),w2=smoothstep(.48,.62,vn(p*.013+31.)),a=(1.-smoothstep(.30,.75+px,d1+fray))*w1*min(1.,.95/max(px,.6)),b=(1.-smoothstep(.22,.6+px,d2+fray))*w2*min(1.,.8/max(px,.6));
          c=mix(c,c*vec3(1.16,1.08,.92),pk*max(w1*(1.-smoothstep(.8,3.2,d1)),w2*(1.-smoothstep(.7,2.6,d2)))*.55);c=mix(c,vec3(.24,.195,.142)*(.8+.4*vn(p*.4))*tot,pk*max(a,b)*.72);}
        // Sun-bleached grass is dusty straw, never gold: whatever the layers above add up to, yellow is held back and nothing outshines dry hay.
        {vec3 g=c/tot;float y=dot(g,vec3(.3,.59,.11));g=mix(g,y*vec3(1.09,1.02,.64),smoothstep(.84,1.06,g.r/max(g.g,.004))*.8);g*=mix(1.,(.15+.30*(y-.15))/max(y,.01),step(.15,y));c=mix(c,g*tot,gk*fk);}}
      // Under a closed forest nothing is lawn: the leaves of years, tan, red-brown and grey, over dark soil, with seedlings where light falls (photographs of the Central Catchment floor). The map of sky knows where the crowns meet.
      if(gw>.02){vec4 sv=texture2D(uSky,(p+(vec2(n1,n2)-.5)*6.-uSkyB.xy)*uSkyB.zw);float in2=1.-smoothstep(3300.,3850.,max(abs(p.x-uWinC.x),abs(p.y-uWinC.y))),gq=clamp(w[2]/tot,0.,1.),wd=gq*smoothstep(.27,.44,sv.a+(vn(p*.45+60.)-.5)*.10)*in2;
        /* Open turf: darker and thin close in under a crown, rank clumps a pace or two wide where the mower does not reach, straw between them. */
        float op=gq*(1.-wd)*in2;if(op>.01){float px=max(length(dFdx(p)),length(dFdy(p))),q=vn(p*.075+91.)*.6+vn(p*.29+37.)*.4,cl=smoothstep(.56,.74,vn(p*.62+14.)*.6+vn(p*1.7+45.)*.4)*(1.-smoothstep(.5,1.6,px));c=mix(c,c*vec3(1.42,1.26,1.10),op*smoothstep(.50,.66,q)*.75);c*=1.-.42*op*cl*smoothstep(.62,.42,q);c*=1.-.38*op*smoothstep(.10,.27,sv.a);}
        if(wd>.01){wood=wd;float px=max(length(dFdx(p)),length(dFdy(p))),lt=smoothstep(.30,.74,vn(p*.33+15.)*.5+vn(p*1.1+4.)*.5),nf=1.-smoothstep(.018,.05,px),so=smoothstep(.56,.76,vn(p*.41+83.)*.65+vn(p*1.6+6.)*.35);
          vec3 mn=mix(vec3(.128,.088,.057),vec3(.098,.073,.049),lt),fl=mn;vec2 tl=vec2(0.);
          if(nf>0.){vec3 k=vec3(.040,.029,.020)*(.7+.7*n3);k=mix(k,vec3(.105,.078,.052)*(.75+.5*n3),so*.8);float up=0.;for(int i=0;i<4;i++){float f=float(i),an=f*1.13+.4;vec2 g=mat2(cos(an),sin(an),-sin(an),cos(an))*p*(10.5-1.5*f)+f*17.3,id=floor(g);float h=h21(id+f*31.),h2=h21(id+f*31.+9.);if(h2>.90-.62*so)continue;float t=h*6.283;vec2 q=fract(g)-.5-(vec2(h21(id+3.),h21(id+7.))-.5)*.24;q=mat2(cos(t),sin(t),-sin(t),cos(t))*q;q.y+=q.x*q.x*(h2-.45)*1.1;
              float wd2=(.13+.08*fract(h*7.))*max(0.,1.-q.x*q.x*7.4),e=abs(q.y)/max(wd2,.001),m=(1.-smoothstep(.80,1.10,e))*step(abs(q.x),.36);k*=1.-.45*(1.-smoothstep(1.,1.9,e))*step(abs(q.x),.38)*(1.-m);/* The leaf's shadow on those below. */
              vec3 lc=mix(vec3(.225,.150,.092),vec3(.130,.066,.040),fract(h*13.));lc=mix(lc,vec3(.215,.188,.158),step(.72,fract(h*29.)));lc=mix(lc,vec3(.30,.215,.095),step(.95,fract(h*47.)));/* Curled: one side of the rib faces the light. */float cu=q.y/max(wd2,.02);lc*=(.62+.55*h2)*(1.+.38*cu*step(.3,h2))*(1.-.35*(1.-smoothstep(.0,.10,e)));k=mix(k,lc,m);tl=mix(tl,vec2(cos(t),-sin(t))*cu*.45,m);}
            /* Twigs. */vec2 tq=mat2(.80,.60,-.60,.80)*p;float ty=tq.y*2.3,ti=floor(ty),tw=abs(fract(ty)-.5+(vn(vec2(tq.x*1.7,ti*5.))-.5)*.7);k=mix(k,vec3(.105,.085,.065)*(.6+.8*n3),(1.-smoothstep(.010,.020,tw))*step(.66,vn(vec2(tq.x*.9+ti*13.,ti*3.))));
            fl=mix(mn,k*1.12,nf);}
          fl=mix(fl,vec3(.050,.078,.026)*(.7+.6*n3),smoothstep(.66,.84,vn(p*.23+48.)*.7+vn(p*2.1)*.3)*.55);/* Moss and seedlings too small to draw. */fl*=mix(1.,.62,smoothstep(18.,70.,dst));
          /* From the air what shows between crowns is the next layer of leaves, not the floor. */fl=mix(fl,vec3(.066,.096,.034)*(.75+.5*lt),smoothstep(14.,80.,cameraPosition.y-wp.y));c=mix(c,fl*tot,wd*.97);gN=mix(gN,vec3(tl*nf*tot,0.),wd);}}
      // A trail worn into lawn or fallen leaves: trodden earth, palest in the middle, ragged at the sides, with leaves left lying in places.
      if(tr>0.&&w[2]>.02){float in_=mix(tr,worn,.6);
        float k=smoothstep(.36,.84,in_+((vn(p*1.3+19.)-.5)*.55+(vn(p*5.1+2.)-.5)*.30)*nr),mid=smoothstep(.55,.95,in_);
        vec3 so=mix(vec3(.128,.094,.063),vec3(.218,.166,.115),vn(p*.37+4.)*.35+vn(p*1.9+11.)*.30+mid*.35)*(.88+.24*vn(p*23.)*nr+.12*(1.-nr))*(1.+.35*grit);
        k*=1.-mix(.85,.45,mid)*smoothstep(.54,.68,vn(p*1.7+41.)*.6+vn(p*6.3+8.)*.4)*nr;k*=mix(.88,.40,smoothstep(60.,400.,dst))*w[2]/tot;
        /* Between the trees it darkens with distance and closes over from the air, as the forest floor does. */so*=1.-.38*wood*smoothstep(18.,70.,dst);k*=1.-wood*smoothstep(14.,80.,cameraPosition.y-wp.y);
        c=mix(c,so*tot,k);gN*=1.-.7*k;}
      // Nothing painted flat belongs on a cliff. Old quarry walls are bare granite: benches, upright cracks, rust and lime streaks, and green wherever a ledge holds soil.
      {float up=inverseTransformDirection(normalize(vNormal),viewMatrix).y,cl=smoothstep(.76,.60,up+(vn(p*.13)-.5)*.10)*step(1.,wp.y);if(cl>.01){float al=p.x*.8+p.y*.6;float lay=vn(vec2(al*.05,wp.y*.42)),jt=vn(vec2(al*.55,wp.y*.09+3.)),fine=vn(vec2(al*2.3,wp.y*1.9)),st=vn(vec2(al*.33+20.,wp.y*.03));
        vec3 k=mix(vec3(.20,.185,.165),vec3(.40,.375,.34),lay*.55+fine*.45);k=mix(k,vec3(.30,.20,.12),smoothstep(.55,.8,st)*.55);k*=1.-.45*smoothstep(.42,.28,jt);k*=1.-.35*smoothstep(.35,.15,abs(fract(wp.y/9.+.2*vn(p*.05))-.5)*2.-.55);
        float gn=smoothstep(.46,.64,vn(vec2(al*.12+7.,wp.y*.16))*.6+fine*.25+up*.25);k=mix(k,vec3(.075,.115,.035)*(.7+.7*fine),gn*.9);c=mix(c,k*tot,cl);ro=mix(ro,.93*tot,cl);gN*=1.-cl;}}
      gRd=w[0]/tot;c/=tot;ro=clamp(ro/tot,.2,1.);gN/=tot;gS=mix(gN.xy,gS/tot,gRd);c=pow(c,vec3(1.12));gR=mix(ro,ro*.3,uWet*(1.-w[2]));diffuseColor.rgb=c*mix(1.,.72,uWet*(1.-w[2]));`)
    .replace('#include <emissivemap_fragment>',`#include <emissivemap_fragment>
      /* Worn asphalt has a sheen at a flat angle. After dark each lamp draws out towards whoever looks along the road, as in the standard road tables (CIE R3). */
      if(uNightK>.01&&gRd>.02){vec3 v=normalize(vFogW-cameraPosition);float F=smoothstep(.40,.02,-v.y);if(F>0.){vec2 h=normalize(v.xz+1e-5),q=(vFogW.xz-uGlowB.xy)*uGlowB.zw,k=h*uGlowB.zw;vec3 s=texture(uGlow,vec3(q+k*8.,0.)).rgb*.45+texture(uGlow,vec3(q+k*20.,0.)).rgb*.35+texture(uGlow,vec3(q+k*42.,0.)).rgb*.20;totalEmissiveRadiance+=s*s*(F*F*gRd*uNightK*.15*(1.+1.5*gGr));}}`).replace('#include <aomap_fragment>',`#include <aomap_fragment>
/* A street lamp stands to one side of nearly every spot, so stones and cracks throw little shadows: none right under it, more the further out. What follows colours only the lamplight. */
if(uNightK>.01){float nk=1.-smoothstep(25.,110.,length(vFogW-cameraPosition));if(nk>0.){vec2 q=(vFogW.xz-uGlowB.xy)*uGlowB.zw;const vec3 Y=vec3(.33);float g0=dot(texture(uGlow,vec3(q,0.)).rgb,Y);vec2 gd=vec2(dot(texture(uGlow,vec3(q+vec2(4.*uGlowB.z,0.),0.)).rgb,Y),dot(texture(uGlow,vec3(q+vec2(0.,4.*uGlowB.w),0.)).rgb,Y))-g0;float l=length(gd),t=clamp(l/(g0+.02)*4.,0.,1.);gd/=l+1e-5;diffuseColor.rgb*=mix(1.,clamp(1.+dot(gS,gd)*1.9*t+gGr*(.14+.34*t),.35,1.9),nk*uNightK);}}`).replace('#include <roughnessmap_fragment>','float roughnessFactor=gR;').replace('#include <normal_fragment_maps>','#include <normal_fragment_maps>\nnormal=normalize(normal+(viewMatrix*vec4(gN.x,0.,gN.y,0.)).xyz);')};
  return m}
export {PolyIndex};
export type {World};
