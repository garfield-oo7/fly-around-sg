import {baySurvey} from './src/areas/marinabay/survey';
import {packets} from './scripts/island/packets';
import {defineConfig,type Plugin} from 'vite';
import fs from 'node:fs';import path from 'node:path';import {createHash} from 'node:crypto';
import {attachChat} from './server/chat.mjs';
import {constants as zlibConstants,gunzipSync,gzipSync} from 'node:zlib';
import {surveys} from './scripts/island/survey';
import {foundations} from './scripts/island/foundations';
import {asphalt} from './scripts/island/asphalt';
import {skyline} from './scripts/island/skyline';
import {encodeHeights} from './src/island/elevations';
// The dev server carries the same chat socket as the production server, so `npm run dev` and `npm start` behave alike.
const chat=():Plugin=>({name:'sg-chat',configureServer(s){ if(s.httpServer) attachChat(s.httpServer as any); }});
/** Hash both the source files and the additional files made by this build.
 * Every immutable URL in src/core/at.ts belongs to one of these trees. */
const markOf=(dir:string,extra?:Map<string,Uint8Array>)=>{
  const h=createHash('sha256');
  function walk(d:string){
    for(const f of fs.readdirSync(d,{withFileTypes:true}).sort((a,b)=>a.name<b.name?-1:1)){
      const p=path.join(d,f.name);
      if(f.isDirectory())walk(p);
      else h.update(p.slice(dir.length)).update(fs.readFileSync(p))
    }
  }
  walk(dir);
  extra?.forEach((bytes,name)=>h.update(name).update(bytes));
  return h.digest('hex').slice(0,12)
};
let marks:Record<string,string>={};
const marked=():Plugin=>{
  const extra=new Map<string,Uint8Array>();
  return {name:'sg-marks',config(_c,e){
    const squares:[string,number][]=[],supports:string[]=[];
    let farAll=0;
    if(e.command==='build'){
      const {tiles,terrain}=JSON.parse(fs.readFileSync('public/island/index.json','utf8'));
      const {nx,nz}=terrain;
      const grid=gunzipSync(fs.readFileSync('public/island/terrain.bin'));
      if(grid.length!==2*nx*nz)throw new Error('Wrong terrain grid size');
      const heights=new Int16Array(grid.buffer,grid.byteOffset,nx*nz);
      extra.set('relief.gz',gzipSync(encodeHeights(heights,nx,terrain.sea??-30),{level:9,memLevel:9,strategy:zlibConstants.Z_FILTERED}));
      extra.set('asphalt.gz',asphalt(tiles));
      const base={...terrain,heights:Float32Array.from(heights,x=>x/10)};
      // Hand-built areas read mapped buildings, roads, land, spaces and trees.
      // Keep the full source for the lab and data tools.
      const {points,lines,...city}=JSON.parse(fs.readFileSync('data/areas/downtown.json','utf8'));
      for(const [key,data] of foundations(tiles,base,city.buildings)){
        extra.set('support/'+key+'.gz',data);
        supports.push(key)
      }
      extra.set('downtown.json',Buffer.from(JSON.stringify(baySurvey(city))));
      for(const {key,data} of surveys(tiles))extra.set('survey/'+key+'.gz',data);
      for(const {key,size,data} of skyline()){
        extra.set('far/'+key.replace(',','_')+'.gz',data);
        if(key==='all')farAll=size;
        else squares.push([key,size])
      }
      for(const {key,data} of packets(tiles))extra.set('t2/'+key+'.gz',data);
      marks={island:markOf('public/island',extra),tex:markOf('public/tex')}
    }else marks={};
    return {define:{__MARKS__:JSON.stringify(marks),__FAR_SQUARES__:JSON.stringify(squares),__FAR_ALL__:JSON.stringify(farAll),__SUPPORT__:JSON.stringify(supports)}}
  },generateBundle(){
    for(const [name,source] of extra)this.emitFile({type:'asset',fileName:'island/'+name,source})
  }}
};
/** Start fetching the engine on laptops immediately. The app starts the map requests once and passes them to the game. */
const ahead=():Plugin=>({name:'sg-ahead',transformIndexHtml:{order:'post',handler(_h,c){
  const files=Object.keys(c.bundle??{});
  if(!marks.island)return;
  // A template keeps the browser's preload scanner from fetching the world on phones.
  const modules=files.filter(f=>/^assets\/main-[^/]*\.js$/.test(f));
  return [{tag:'template',attrs:{id:'game-assets'},children:[
    ...modules.map(f=>({tag:'link',attrs:{rel:'modulepreload',href:'/'+f}}))
  ]}];
}}});
/** Only the marks of this very build may be kept for good. Another mark comes from a page of an older or newer version, and would keep the wrong file under its name for a year. */
const keep=():Plugin=>({name:'sg-keep',apply:'build',writeBundle(o){const f=path.join(o.dir!,'vercel.json'),v=JSON.parse(fs.readFileSync(path.resolve('public/vercel.json'),'utf8')),m=Object.values(marks).join('|');v.headers=v.headers.flatMap((h:any)=>h.source==='/v/(.*)'?[{...h,source:`/v/(${m})/(.*)`},{source:`/v/((?!(?:${m})/).*)`,headers:[{key:'Cache-Control',value:'no-store'}]}]:[h]);fs.writeFileSync(f,JSON.stringify(v))}});
export default defineConfig({plugins:[marked(),chat(),ahead(),keep()],build:{target:'es2022',chunkSizeWarningLimit:2000,sourcemap:false},server:process.env.SG_LOOK?{hmr:false,watch:null}:{watch:{ignored:['**/data/raw/**','**/tmp/**','**/shots/**']}}});
