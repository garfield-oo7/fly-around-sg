import {promisify} from 'node:util';
import http from 'node:http'; import fs from 'node:fs'; import path from 'node:path'; import zlib from 'node:zlib';
import {networkInterfaces} from 'node:os';import {attachChat} from './chat.mjs';
// One process, one port: the built game and the chat socket.
const root=path.resolve(import.meta.dirname,'../dist'), port=+(process.env.PORT||4180);
const types={'.html':'text/html; charset=utf-8','.js':'text/javascript','.css':'text/css','.json':'application/json','.png':'image/png','.jpg':'image/jpeg','.webp':'image/webp','.avif':'image/avif','.svg':'image/svg+xml','.glb':'model/gltf-binary','.ktx2':'image/ktx2','.bin':'application/octet-stream','.mp3':'audio/mpeg','.ogg':'audio/ogg','.m4a':'audio/mp4','.woff2':'font/woff2','.wasm':'application/wasm'};
const zipped=new Map();
/** The marks of the build in dist/ (vite.config.ts writes them there). A page of another version may ask with its own: it gets the file, but may not keep it. */
const marks=(file=manifest)=>{try{return fs.readFileSync(file,'utf8').match(/\b[0-9a-f]{12}\b/g)??[]}catch{return[]}};
const compress=promisify(zlib.gzip);
const bins=new Map(), manifest=path.join(root,'vercel.json');
const version=st=>[st.dev,st.ino,st.size,st.mtimeNs,st.ctimeNs].map(n=>n.toString(36)).join('-');
function current(f){
  try{return version(fs.statSync(f,{bigint:true}))}catch{return null}
}
async function readBin(f,id){
  for(let attempt=0;attempt<2;attempt++){
    const file=await fs.promises.open(f,'r');
    try{
      if(version(await file.stat({bigint:true}))===id)return await file.readFile();
    }finally{await file.close()}
  }
  throw Error('Build changed');
}
function markedBuild(mark){
  try{
    const fd=fs.openSync(manifest,'r');
    try{
      const id=version(fs.fstatSync(fd,{bigint:true}));
      return marks(fd).includes(mark)&&id;
    }finally{fs.closeSync(fd)}
  }catch{return null}
}
function serveBin(req,res,f,p,mark){
  const build=mark&&markedBuild(mark);
  fs.stat(f,{bigint:true},async (err,st)=>{
    if(res.destroyed)return;
    if(err||!st.isFile())return res.writeHead(404,{'content-type':'text/plain'}).end('Not found');
    const id=version(st), etag=`W/"${id}"`, match=req.headers['if-none-match']===etag;
    const gzip=/\bgzip\b/.test(req.headers['accept-encoding']||'');
    let entry=bins.get(f);
    if(!match&&(entry?.id!==id||entry.encoded&&!gzip)){
      try{
        let body=await readBin(f,id);
        const encoded=gzip&&!(body[0]===0x1f&&body[1]===0x8b);
        if(encoded)body=await compress(body,{level:6});
        entry={id,body,encoded};
      }catch{
        if(!res.destroyed)res.writeHead(500,{'cache-control':'no-store'}).end();
        return;
      }
    }
    if(res.destroyed)return;
    const stable=current(f)===id;
    const keep=mark?build&&current(manifest)===build:p.startsWith('/assets/');
    const policy=!stable?'no-store':keep?'public, max-age=31536000, immutable':mark?'no-store':'no-cache';
    if(match)return res.writeHead(304,{'cache-control':policy,etag}).end();
    if(stable&&gzip)bins.set(f,entry);
    const h={'content-type':types['.bin'],'cache-control':policy,'content-length':entry.body.length};
    if(stable)h.etag=etag;
    if(entry.encoded)h['content-encoding']='gzip';
    res.writeHead(200,h).end(entry.body);
  });
}
const server=http.createServer((req,res)=>{
  let p; try{p=decodeURIComponent(new URL(req.url,'http://x').pathname)}catch{res.writeHead(400).end();return}
  if(p==='/')p='/index.html'; /* Files marked with their contents, see src/core/at.ts. */const mark=/^\/v\/(\w+)\//.exec(p)?.[1];if(mark)p=p.replace(/^\/v\/\w+/,''); const f=path.join(root,p);
  if(!f.startsWith(root+path.sep)){res.writeHead(403).end();return}
  if(path.extname(f)==='.bin')return serveBin(req,res,f,p,mark);
  const kept=mark&&marks().includes(mark);
  fs.stat(f,(e,st)=>{ if(e||!st.isFile()){res.writeHead(404,{'content-type':'text/plain'}).end('Not found');return}
    const ext=path.extname(f), h={'content-type':types[ext]||'application/octet-stream','cache-control':kept||p.startsWith('/assets/')?'public, max-age=31536000, immutable':mark?'no-store':'no-cache','etag':`W/"${st.size.toString(36)}-${Math.round(st.mtimeMs).toString(36)}"`};
    // The browser asks again for a file it has: tell it so, or it fetches all 15 MB again on every visit.
    if(req.headers['if-none-match']===h.etag){res.writeHead(304,{'cache-control':h['cache-control'],etag:h.etag}).end();return}
    if(/\.(html|js|css|json|svg|glb)$/.test(ext)&&/\bgzip\b/.test(req.headers['accept-encoding']||'')){
      const key=f+st.mtimeMs; const out=b=>{res.writeHead(200,{...h,'content-encoding':'gzip','content-length':b.length});res.end(b)};
      if(zipped.has(key))return out(zipped.get(key));
      fs.readFile(f,(e2,b)=>{if(e2){res.writeHead(500).end();return}zlib.gzip(b,{level:6},(_,z)=>{zipped.set(key,z);out(z)})});
    } else {res.writeHead(200,{...h,'content-length':st.size});fs.createReadStream(f).pipe(res);} });
});
attachChat(server);
server.on('error',e=>{console.error(e.code==='EADDRINUSE'?`Port ${port} is already in use. Fly Around SG may already be running: http://localhost:${port}`:e.message);process.exit(1)});
// Only this computer can reach it, unless LAN=1 asks for every device on the same Wi-Fi, to try it on a phone.
const lan=process.env.LAN==='1',here=lan?Object.values(networkInterfaces()).flat().filter(i=>i.family==='IPv4'&&!i.internal).map(i=>`http://${i.address}:${port}`):[];
server.listen(port,lan?'0.0.0.0':'localhost',()=>console.log(`Fly Around SG is running at http://localhost:${port}`+(here.length?`\nOn a phone on the same Wi-Fi: ${here.join(' or ')}`:'')));
