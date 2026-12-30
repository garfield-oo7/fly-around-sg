import type {Game} from '../core/game'
import type {Destination} from '../core/destinations'
import './phone/controls.css'
import {geography} from './phone/geography'
import {createMap} from './phone/map'
import {keepFocus} from './phone/shared'
import './desk.css'

interface Host{
  place(index:number):void
  arrived(to:Destination):void
}

/** The phone's map and search on a laptop, as a card over the view. Loaded when it is first asked for. */
export function deskMap(game:Game,ui:HTMLElement,on:Host){
  const root=document.createElement('div'),scrim=document.createElement('div'),layer=document.createElement('div')
  root.className='phone-ui wide desk'
  root.hidden=true
  scrim.className='desk-scrim'
  layer.className='desk-layer'
  root.append(scrim,layer)
  ui.append(root)
  const {placeIndex,placeName}=geography(game)
  const map=createMap(game,{
    close,map:open,placeIndex,placeName,
    place(i){close();on.place(i)},
    arrived(to){close();on.arrived(to)},
    origin:()=>(game.fly.on?game.fly:game.player).pos
  })
  let dispose:(()=>void)|undefined,timer=0,previous:Element|null=null

  function open(search=false,query='',submit=false){
    if(dispose){
      if(search)map.find()
      return
    }
    previous=document.activeElement
    // Lets go of every held key and drag, and takes no more until the map closes.
    game.input.enabled=false
    map.resetTrip()
    root.hidden=false
    ui.classList.add('open')
    dispose=map.open(layer,search,true)
    if(query)map.restore(query,submit)
    if(!search)layer.querySelector('canvas')!.focus({preventScroll:true})
    timer=window.setInterval(map.update,125)
    addEventListener('keydown',keys,true)
  }
  function close(){
    if(!dispose)return
    dispose()
    dispose=undefined
    clearInterval(timer)
    removeEventListener('keydown',keys,true)
    root.hidden=true
    ui.classList.remove('open')
    game.input.enabled=true
    if(previous instanceof HTMLElement&&previous.isConnected)previous.focus({preventScroll:true})
    previous=null
  }
  /** Before anything else on the page hears them. */
  function keys(e:KeyboardEvent){
    if(e.metaKey||e.ctrlKey||e.altKey||e.isComposing)return
    if(e.key==='Tab'){keepFocus(e,layer);return}
    const typing=(e.target as Element)?.matches?.('input')
    if(e.code==='Escape'){if(!e.repeat&&!map.escape())close()}
    else if(typing)return
    else if(e.key==='/')map.find()
    else if(e.code==='KeyM'){if(!e.repeat)close()}
    else return
    e.preventDefault()
    e.stopPropagation()
  }
  scrim.onpointerdown=e=>{e.preventDefault();close()}
  return {open,close,get shown(){return !!dispose},remove(){close();root.remove()}}
}
export type DeskMap=ReturnType<typeof deskMap>
