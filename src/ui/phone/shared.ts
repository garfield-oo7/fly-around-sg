import type {Destination} from '../../core/destinations'
export {credits} from '../credits';

export const AWAY=-1,LIVE=-1,CUSTOM_HOUR=-2

export type MenuTab='places'|'time'|'controls'|'share'|'help'
/** What the big map asks of whoever shows it, on a phone or a laptop. */
export interface MapActions {
  close():void
  /** Open the map, with the search field ready to type in. */
  map(search?:boolean):void
  place(index:number):void
  /** A trip from the search has ended at this place. */
  arrived(to:Destination):void
  /** Back to where the trip began. A laptop has no such thing. */
  reset?():void
  origin():{x:number;z:number}
  placeName():string
  placeIndex():number
}
export interface PhoneActions extends MapActions {
  menu(tab:MenuTab):void
  time(index:number):void
  nextTime():void
  reset():void
  timeIndex():number
  timeName():string
  clock():string
  guide(follow:boolean):void
  follows():boolean
}

const symbols:Record<string,string>={
 help:'M22 12a10 10 0 1 1-20 0 10 10 0 0 1 20 0M8.8 9a3.2 3.2 0 1 1 5.4 2.3C13 12.4 12 12 12 14.3M12 17.3h.01',
 map:'M3 5.8 9 3l6 3 6-2.8v15L15 21l-6-3-6 2.8z M9 3v15m6-12v15',
 pin:'M20 10c0 5.3-8 12-8 12S4 15.3 4 10a8 8 0 1 1 16 0z M15 10a3 3 0 1 1-6 0 3 3 0 1 1 6 0',
 clock:'M21.5 12a9.5 9.5 0 1 1-19 0 9.5 9.5 0 1 1 19 0M12 6.2V12l4 2.2',
 sun:'M17 12a5 5 0 1 1-10 0 5 5 0 1 1 10 0M12 1v2.2m0 17.6V23M1 12h2.2m17.6 0H23M4.2 4.2l1.6 1.6m12.4 12.4 1.6 1.6m0-15.6-1.6 1.6M5.8 18.2l-1.6 1.6',
 sunset:'M2 16h20M5 20h14M6.6 16a5.4 5.4 0 0 1 10.8 0M12 2v4m-8 1.8L6 10m14-2.2L18 10M2 12.5l1 .4m19-.4-1 .4',
 moon:'M21 14A9.3 9.3 0 0 1 10 3a9.2 9.2 0 1 0 11 11M17.5 2.8V8m-2.6-2.6h5.2',
 live:'M6 5a10 10 0 0 0 0 14M18 5a10 10 0 0 1 0 14M9 8a5 5 0 0 0 0 8m6-8a5 5 0 0 1 0 8m-1.5-4a1.5 1.5 0 1 1-3 0 1.5 1.5 0 1 1 3 0',
 menu:'M3 5.7h18M3 12h18M3 18.3h18',
 controls:'M7.3 6h9.4c2.1 0 3.3 1.7 3.8 4.1l1.36 6.2c.8 3.5-2.05 4.6-4 2.6L15 16H9l-2.86 2.9c-1.95 2-4.8.9-4-2.6l1.36-6.2C4 7.7 5.2 6 7.3 6z M7.5 9v4m-2-2h4m5 .8h.1m2.8-2h.1',
 share:'M5 10H3.8v10a1.4 1.4 0 0 0 1.4 1.4h13.6a1.4 1.4 0 0 0 1.4-1.4V10H19M12 15V2m-4.7 4.7L12 2l4.7 4.7',
 run:'M16.6 4.3a1.8 1.8 0 1 1-3.6 0 1.8 1.8 0 1 1 3.6 0M4 11l3-4 5 1-2.8 5.4 5.8 2.5V22M12 8l4.3 4 4-1m-11.8 5-2.4 3.2H2',
 jump:'M13.4 5a2 2 0 1 1-4 0 2 2 0 1 1 4 0M3 7l4.7 3 5-1 4.2-2 2-5M11 10l-.5 5 5 1 1 5m-6-6L6 18l-3-2',
 walk:'M15 4a1.9 1.9 0 1 1-3.8 0A1.9 1.9 0 1 1 15 4M5 13l1.5-3.8 5-1.7 3.5 4 4 .5M11.5 7.5 10 14l4.5 2 2 6m-7-6-1 2L5 22',
 fly:'M3.3 11.3 20.8 3a.36.36 0 0 1 .47.49L13.5 21.2a.43.43 0 0 1-.79-.02l-2.5-7.29-6.88-1.79a.43.43 0 0 1-.03-.8z M10.2 13.9l6.2-6.2',
 boost:'m5 19 7-7 7 7M5 11l7-7 7 7',
 eye:'M1.7 12s3.7-7 10.3-7 10.3 7 10.3 7-3.7 7-10.3 7S1.7 12 1.7 12zM15.3 12a3.3 3.3 0 1 1-6.6 0 3.3 3.3 0 1 1 6.6 0',
 move:'M12 2v20M2 12h20M8 6l4-4 4 4M8 18l4 4 4-4M6 8l-4 4 4 4m12-8 4 4-4 4',
 minus:'M5 12h14',plus:'M5 12h14M12 5v14',up:'M5 12l7-7 7 7M12 5v15',down:'M5 12l7 7 7-7M12 19V4',close:'m5 5 14 14M19 5 5 19',check:'m4 12 5 5L20 6',
 copy:'M9 8h10q2 0 2 2v10q0 2-2 2H9q-2 0-2-2V10q0-2 2-2zm7-4q0-2-2-2H5Q3 2 3 4v11',
 roller:'M7 6V5a3 3 0 0 1 3-3h4a3 3 0 0 1 3 3v14a3 3 0 0 1-3 3h-4a3 3 0 0 1-3-3zM10 9h4m-4 3h4m-4 3h4',
 reset:'M3 9A9 9 0 1 1 5 18M3 3v6h6',
 next:'M3 12h18m-7-7 7 7-7 7',
 search:'M17.5 10.5a7 7 0 1 1-14 0 7 7 0 1 1 14 0M15.6 15.6 21 21',
 train:'M8 3h8a3 3 0 0 1 3 3v9a3 3 0 0 1-3 3H8a3 3 0 0 1-3-3V6a3 3 0 0 1 3-3zM5 11h14M8.6 14.6h.1m6.6 0h.1M8.5 18 6 21.5m9.5-3.5 2.5 3.5',
 tree:'M12 2.5 6.5 9.5H9l-4 6h14l-4-6h2.5zM12 15.5v6',
 peak:'M2 20 9 7l4.5 8M11 20l5.5-9L22 20z',
};

export function icon(name:string){
  if(!Object.hasOwn(symbols,name))return '';
  return `<svg viewBox="0 0 24 24" class="g icon-${name}" aria-hidden="true"><path d="${symbols[name]}"/></svg>`;
}

export function button(symbol:string,label:string,run:()=>void,text=''){
  const b=document.createElement('button')
  b.type='button'
  b.setAttribute('aria-label',label)
  b.innerHTML=icon(symbol)
  if(text)b.append(text)
  b.onclick=run
  return b
}

/** Tab goes round inside an open dialog. */
export function keepFocus(e:KeyboardEvent,layer:HTMLElement){
  const list=[...layer.querySelectorAll<HTMLElement>('a[href],button,input,[tabindex]')]
    .filter(el=>el.tabIndex>=0&&!el.matches(':disabled')&&el.getClientRects().length)
  if(!list.length)return
  const first=list[0],last=list[list.length-1]
  if(!layer.contains(document.activeElement)||(e.shiftKey?document.activeElement===first:document.activeElement===last)){
    e.preventDefault()
    ;(e.shiftKey?last:first).focus()
  }
}
