import {WebSocketServer} from 'ws';
// Live presence and text chat between browsers on this server. Nothing is stored.
// Client -> {t:'hi',name,look} {t:'pos',region,x,y,z,h,a} {t:'say',text}
// Server -> {t:'you',id} {t:'peers',list} {t:'pos',id,...} {t:'say',id,name,text} {t:'bye',id}
const clean=(s,n)=>String(s??'').replace(/[\u0000-\u001f\u007f<>]/g,'').trim().slice(0,n);
const num=v=>Number.isFinite(+v)?Math.max(-1e5,Math.min(1e5,+v)):0;
export function attachChat(http){
  const wss=new WebSocketServer({noServer:true,maxPayload:4096}); const peers=new Map(); let next=1;
  http.on('upgrade',(req,sock,head)=>{ if(new URL(req.url,'http://x').pathname!=='/ws') return; wss.handleUpgrade(req,sock,head,ws=>wss.emit('connection',ws)); });
  const send=(ws,m)=>ws.readyState===1&&ws.send(JSON.stringify(m));
  const all=(m,not)=>{for(const [ws] of peers) if(ws!==not) send(ws,m)};
  wss.on('connection',ws=>{
    const p={id:next++,name:'Visitor',look:0,region:'',x:0,y:0,z:0,h:0,a:0,alive:true,said:[]}; peers.set(ws,p);
    send(ws,{t:'you',id:p.id}); send(ws,{t:'peers',list:[...peers.values()].filter(q=>q!==p&&q.region).map(({said,alive,...q})=>q)});
    ws.on('pong',()=>p.alive=true); ws.on('error',()=>{});
    ws.on('message',raw=>{ let m; try{m=JSON.parse(raw)}catch{return}
      if(m.t==='hi'){p.name=clean(m.name,24)||'Visitor';p.look=num(m.look)|0;}
      else if(m.t==='pos'){p.region=clean(m.region,16);p.x=num(m.x);p.y=num(m.y);p.z=num(m.z);p.h=num(m.h);p.a=num(m.a)|0;all({t:'pos',id:p.id,name:p.name,look:p.look,region:p.region,x:p.x,y:p.y,z:p.z,h:p.h,a:p.a},ws);}
      else if(m.t==='say'){const now=Date.now();p.said=p.said.filter(t=>now-t<10000);if(p.said.length>=8)return;p.said.push(now);const text=clean(m.text,280);if(text)all({t:'say',id:p.id,name:p.name,text,region:p.region});}
    });
    ws.on('close',()=>{peers.delete(ws);all({t:'bye',id:p.id});});
  });
  const beat=setInterval(()=>{for(const [ws,p] of peers){if(!p.alive){ws.terminate();continue}p.alive=false;ws.ping();}},15000); beat.unref?.();
  return wss;
}
