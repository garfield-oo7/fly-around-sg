import {startOpening,cancelOpening} from './island/opening';
import './ui/style.css';
import './ui/phone.css';

function startGame(){
  import('./main').catch(e=>{
    cancelOpening();
    console.error(e);
    document.getElementById('load')!.textContent='Could not load the 3D view. Reload the page to try again.';
  });
}

const phone=document.getElementById('phone');
if(phone){
  const button=document.getElementById('copy')!;
  const status=phone.querySelector('[role=status]')!;
  const link=phone.querySelector('input')!;
  button.onclick=async()=>{
    try{
      await navigator.clipboard.writeText(location.href);
      link.hidden=true;
      status.textContent='Link copied';
    }catch{
      status.textContent='Press and hold the link, then choose Copy.';
      link.value=location.href;
      link.hidden=false;
      link.focus();
      link.select();
    }
  };
  link.onclick=()=>link.select();
  const device=(window as any).__sgDevice,go=document.getElementById('continue')!,text=phone.querySelector('.message p')!;
  if(device?.blocked){
    text.textContent='This view needs more memory than your phone allows, and it has stopped several times. Open the link on a laptop, or try again with a lighter view.';
    go.textContent='Try again';
  }
  if(device?.webview){
    const tip=document.createElement('p');
    tip.className='tip';
    tip.textContent=`Open in ${/Android/.test(navigator.userAgent)?'Chrome':'Safari'} for the best chance.`;
    text.after(tip);
  }
  go.onclick=()=>{
    if(device?.blocked){
      // level.ts reads this when the game starts, and an address with its own `safe` would win over it.
      Object.assign(device,{blocked:false,n:0,safe:2});
      try{localStorage.removeItem('sg-boot')}catch{}
      history.replaceState(history.state,'',location.href.replace(/([?&]safe=)[^&#]*/,(_,k)=>k+2));
    }
    phone.remove();
    document.getElementById('game')!.hidden=false;
    (window as any).__sgStill?.();
    // Give the program the line first. If module preloads are unavailable,
    // main.ts starts these same requests when it runs.
    const list=document.querySelector<HTMLTemplateElement>('#game-assets')?.content;
    const main=list?.querySelector<HTMLLinkElement>('link[rel="modulepreload"]');
    if(main){
      main.onload=startOpening;
      document.head.append(main)
    }
    startGame();
  };
}else{
  startOpening();
  startGame()
}
