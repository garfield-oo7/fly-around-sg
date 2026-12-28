// `npm start`: install and build when needed, then serve and open the browser.
import {execSync,spawn} from 'node:child_process'; import fs from 'node:fs'; import path from 'node:path';
const root=path.resolve(import.meta.dirname,'..'); process.chdir(root);
const newest=d=>fs.readdirSync(d,{recursive:true,withFileTypes:true}).reduce((m,f)=>f.isFile()?Math.max(m,fs.statSync(path.join(f.parentPath,f.name)).mtimeMs):m,0);
if(!fs.existsSync('node_modules/vite')) execSync('npm ci --no-audit --no-fund',{stdio:'inherit'});
const built=fs.existsSync('dist/index.html')?fs.statSync('dist/index.html').mtimeMs:0;
if(!built||Math.max(newest('src'),newest('public'),newest('scripts/island'),newest('data/areas'),fs.statSync('vite.config.ts').mtimeMs,fs.statSync('index.html').mtimeMs,fs.existsSync('.env.local')?fs.statSync('.env.local').mtimeMs:0)>built) execSync('npm run build',{stdio:'inherit'});
const url=`http://localhost:${process.env.PORT||4180}`;
const s=spawn(process.execPath,['server/index.mjs'],{stdio:['inherit','pipe','inherit']});
s.stdout.on('data',b=>{process.stdout.write(b);if(process.platform==='darwin'&&!process.env.NO_OPEN&&String(b).includes('running at'))spawn('open',[url]).on('error',()=>{})});
s.on('exit',c=>process.exit(c??0));
