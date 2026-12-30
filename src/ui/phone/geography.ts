import type {Game} from '../../core/game'
import {MERLION_PARK,PLACES} from '../../core/scenes'
import {AWAY} from './shared'

export function geography(game:Game) {
  const region=game.region!
  const points=PLACES.map(p=>region.fromLatLon(p.lat,p.lon))
  const names=region.index.places?.filter(p=>p.k==='town'||p.k==='island'||p.k==='mrt')??[]
  function placeIndex() {
    const {x,z}=(game.fly.on?game.fly:game.player).pos
    const [mx,mz]=MERLION_PARK,parkRadius=200
    if(Math.hypot(x-mx,z-mz)<parkRadius)return 0
    let best=1100,index=AWAY
    points.forEach(([px,pz],i)=>{
      const d=Math.hypot(px-x,pz-z)
      if(d<best){best=d;index=i}
    })
    return index
  }
  function placeName() {
    const p=PLACES[placeIndex()]
    if(p)return p.name
    const {x,z}=(game.fly.on?game.fly:game.player).pos
    let best=1800,name='Singapore'
    for(const pt of names){
      const d=(pt.x-x)**2+(pt.z-z)**2
      if(d<best*best){best=Math.sqrt(d);name=pt.n}
    }
    return name
  }
  return {placeIndex,placeName,points}
}

export function startOfTrip(game:Game) {
  const {pos:{x,z},yaw,pitch}=game.fly.on?game.fly:game.player
  const deck=new URL(game.link()).searchParams.has('deck')
  return {x,z,yaw,pitch,up:game.fly.on?Math.max(4,game.fly.up):0,deck}
}
