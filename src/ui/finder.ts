import type {Destination,Match} from '../core/destinations'

/** What the list shows. While a new query loads, `list` still holds the rows on screen. */
export type Results=
  |{at:'idle';query:'';list:Match[]}
  |{at:'loading'|'found'|'failed';query:string;list:Match[]}
export type Trip={at:'none'}|{at:'going'|'failed';to:Destination}
export interface Finding{results:Results;trip:Trip;/** The highlighted row, or -1. */active:number}

interface Host{
  search(query:string,limit:number):Promise<Match[]>
  /** A category search has no default destination when there is a choice. */
  browse(query:string):boolean
  visit(to:Destination,signal:AbortSignal):Promise<boolean>
  arrived(to:Destination):void
  changed():void
}
export const LIMIT=12

/** Search and travel without any page: one query and one trip at a time, and a late answer to an old one is dropped. */
export function createFinder(host:Host){
  const state:Finding={results:{at:'idle',query:'',list:[]},trip:{at:'none'},active:-1}
  let asked=0,submitted=0,ride:AbortController|undefined,over=false
  let unfiltered:Match[]|undefined

  function stop(){
    const old=ride
    ride=undefined
    state.trip={at:'none'}
    old?.abort()
  }
  async function look(query:string){
    const id=++asked
    state.results={at:'loading',query,list:state.results.list}
    host.changed()
    let list:Match[]|undefined
    try{list=await host.search(query,LIMIT)}
    catch(error){console.warn('Places could not load',error)}
    if(over||id!==asked)return
    state.results=list?{at:'found',query,list}:{at:'failed',query,list:[]}
    state.active=list?.length&&!(list.length>1&&host.browse(query))?0:-1
    host.changed()
    // Let the player see a correction before Enter can accept it.
    if(submitted===id&&list?.length&&!list[0].suggested)accept()
  }
  function type(text:string){
    const query=text.trim()
    if(over||query===state.results.query)return
    unfiltered=undefined
    stop()
    // Every query uses the same file. While it is unavailable, keep the
    // latest text for Retry instead of requesting it on every keystroke.
    if(query&&state.results.at==='failed'){
      state.results={at:'failed',query,list:[]}
      host.changed()
      return
    }
    if(query){void look(query);return}
    asked++
    state.results={at:'idle',query:'',list:[]}
    state.active=-1
    host.changed()
  }
  async function pick(to:Destination){
    if(over||(state.trip.at==='going'&&state.trip.to.id===to.id))return
    stop()
    const mine=ride=new AbortController()
    state.trip={at:'going',to}
    host.changed()
    let there=false
    try{there=await host.visit(to,mine.signal)}
    catch(error){console.warn('Travel failed',error)}
    // Cancelling, dismissing the map and choosing another place all replace `ride`.
    if(ride!==mine)return
    ride=undefined
    state.trip=there?{at:'none'}:{at:'failed',to}
    if(there)host.arrived(to)
    else host.changed()
  }
  function highlight(i:number){
    if(i===state.active||i!==-1&&!state.results.list[i])return
    state.active=i
    host.changed()
  }
  function accept(){
    const {results,active}=state
    if(active<0)highlight(0)
    else if(results.list[active])void pick(results.list[active])
  }
  return {
    state,type,pick,highlight,
    get narrowed(){return !!unfiltered},
    /** A group of pins on the map. Keep the query and the original order for Back. */
    narrow(indices?:number[]){
      const r=state.results
      if(over||r.at!=='found'||state.trip.at==='going')return
      const list=indices?r.list.filter((_,i)=>indices.includes(i)):unfiltered
      if(!list?.length||list.length===r.list.length)return
      stop()
      unfiltered=indices?unfiltered??r.list:undefined
      state.results={...r,list}
      state.active=list.length===1?0:-1
      host.changed()
    },
    move(step:number){
      const n=state.results.list.length
      if(n)highlight(state.active<0?(step<0?n-1:0):(state.active+step+n)%n)
    },
    /** A fast Enter belongs to this query, even if the list is still downloading. */
    enter(){
      const {results}=state
      if(results.at==='failed'){void look(results.query);return}
      if(results.at==='loading')submitted=asked
      if(results.at==='found')accept()
    },
    retry(){
      if(state.trip.at==='failed')void pick(state.trip.to)
      else if(state.results.at==='failed')void look(state.results.query)
    },
    cancel(){
      if(state.trip.at==='none')return
      stop()
      host.changed()
    },
    dispose(){over=true;stop()}
  }
}
export type Finder=ReturnType<typeof createFinder>
