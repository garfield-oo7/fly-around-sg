import {startOpening,cancelOpening} from './island/opening';
import './core/quick';
import {MapConnectionError} from './island/connection';
import {initBoot,mark} from './core/boot';import {Game} from './core/game';import {hint,prepareControls} from './ui/hint';
const load=document.getElementById('load')!;
async function start(){mark('boot');const g=new Game(document.getElementById('view') as HTMLCanvasElement);initBoot(g);(window as any).__sg=g.api;
  let progress=0;
  const paint=()=>{
    if(g.env.forge.has('base'))load.classList.add('smooth');
    load.style.setProperty('--f',String(progress))
  };
  g.onStep=f=>{progress=f;if(!g.env.forge.deferBaseDraw(paint))paint()};
  // The still picture steps aside when the view is finished, or as soon as someone moves.
  g.onLive=()=>{mark('live');load.remove();g.onStep=()=>{};const s=document.getElementById('still');s?.classList.add('gone');setTimeout(()=>s?.remove(),600);if(!new URLSearchParams(location.search).has('clean'))hint(g)};
  const started=g.start();
  if(!new URLSearchParams(location.search).has('clean')){
    void g.region?.after('ground').then(()=>prepareControls()).catch(()=>{});
  }
  await started}
startOpening();
start().catch(e=>{
  cancelOpening();
  if(e instanceof MapConnectionError)mark('offline');
  console.error(e);
  load.textContent=e instanceof MapConnectionError
    ?'The map download was interrupted. Check your connection and reload to try again.'
    :'This browser could not start the 3D view. Please try another browser or a newer phone.'
});
