import {searchPlaces,type Destination} from '../../core/destinations'
import {plain,walkArea} from '../../core/destinations/search'
import {createFinder,LIMIT} from '../finder'
import {button,icon} from './shared'

interface Host{
  here():{x:number;z:number}
  visit(to:Destination,signal:AbortSignal):Promise<boolean>
  arrived(to:Destination):void
  /** The rows, the highlighted one or the trip changed: draw the map again. */
  changed(reason:'rows'|'active'|'trip'):void
  /** The field was entered: show the whole island and its list. */
  entered():void
  /** Down from an empty field, to the listed shortcuts. */
  leave():void
}

const kinds:[RegExp,string][]=[
  [/station|mrt|lrt|monorail/i,'train'],[/trail|walk|hik|track/i,'walk'],[/park|garden|reserve|nature|forest|wetland/i,'tree'],
  [/hill|peak|mount/i,'peak'],[/neighbo|town|estate|district|island/i,'map']
]
const glyph=(kind:string)=>kinds.find(([r])=>r.test(kind))?.[1]??'pin'
const flight=(d:Destination)=>(d.up??0)>3
function distance(metres:number){
  if(metres<5)return 'Here'
  if(metres<1000)return Math.round(metres/10)*10+' m'
  return (metres<9950?(metres/1000).toFixed(1):String(Math.round(metres/1000)))+' km'
}
function node<K extends keyof HTMLElementTagNameMap>(to:HTMLElement,tag:K,cls='',text=''){
  const el=document.createElement(tag)
  el.className=cls
  el.textContent=text
  to.append(el)
  return el
}

/** The field at the top of the map, and the rows under it. */
export function createSearch(host:Host){
  const form=document.createElement('div')
  form.className='map-search'
  form.setAttribute('role','search')
  form.innerHTML=icon('search')
  const input=node(form,'input')
  // 16 px type, in the style sheet, keeps iOS from zooming the page when the field is entered.
  Object.assign(input,{type:'text',placeholder:'Search Singapore',autocomplete:'off',spellcheck:false,inputMode:'search',enterKeyHint:'go',maxLength:120})
  for(const [k,v] of Object.entries({role:'combobox','aria-label':'Search Singapore','aria-autocomplete':'list','aria-expanded':'false',
    'aria-controls':'map-found',autocorrect:'off',autocapitalize:'off'}))input.setAttribute(k,v)
  const wipe=button('close','Clear search',()=>{clear();input.focus({preventScroll:true})})
  wipe.className='map-wipe'
  wipe.hidden=true
  form.append(wipe)

  const panel=document.createElement('div')
  panel.className='map-found'
  panel.hidden=true
  const bar=node(panel,'div','found-bar'),report=node(bar,'p')
  report.setAttribute('role','status')
  const act=node(bar,'button')
  act.type='button'
  const list=node(panel,'div','found-list')
  list.id='map-found'
  list.setAttribute('role','listbox')
  list.setAttribute('aria-label','Places found')

  let shown:Destination[]=[],rows:HTMLButtonElement[]=[],drawn='',previewed=-1
  let selected=-1,travelling=-1,locked=false
  const browse=(query:string)=>walkArea(query)!==undefined
  const finder=createFinder({
    browse,
    search:(query,limit)=>searchPlaces(query,browse(query)?Infinity:limit),visit:host.visit,
    arrived:host.arrived,
    changed:paint
  })

  /** One line above the rows, and the one thing to do about it. */
  function message():{text:string;name?:string;run?:()=>void;bad?:boolean}{
    const {results:r,trip:t}=finder.state
    if(t.at==='going')return {text:'Going to '+t.to.name+'…',name:'Cancel',run:finder.cancel}
    if(t.at==='failed')return {text:'Could not reach '+t.to.name+'. You are still where you were.',name:'Try again',run:finder.retry,bad:true}
    if(r.at==='failed')return {text:'Places could not load. Check your connection.',name:'Try again',run:finder.retry,bad:true}
    const n=r.list.length
    if(r.at==='loading'&&!n)return {text:'Loading places…'}
    if(!n)return {text:'No place matches “'+r.query+'”. Try a park, trail, station or neighbourhood.',name:'Clear',run:()=>wipe.click()}
    if(finder.narrowed)return {text:n+' walks here',name:'All results',run:()=>finder.narrow()}
    if(r.list[0].suggested)return {text:'Similar names · choose a place'}
    const walk=r.list[finder.state.active]?.trail
    if(n===1&&walk)return {text:walk.from===walk.to?'Loop from '+walk.from:walk.from+' → '+walk.to}
    if(browse(r.query))return {text:n+' walks · choose a start'}
    return {text:n===LIMIT?'Best '+n+' matches':n===1?'1 place':n+' places'}
  }
  function build(){
    const {x,z}=host.here()
    const area=walkArea(finder.state.results.query)
    list.replaceChildren()
    previewed=-1
    rows=shown.map((d,i)=>{
      const row=node(list,'button','found')
      row.type='button'
      row.id='map-found-'+i
      row.tabIndex=-1
      row.setAttribute('role','option')
      node(row,'span','found-kind').innerHTML=icon(glyph(d.kind))
      const text=node(row,'span','found-text')
      node(text,'b','',d.name)
      // When a cross-park walk matches at one end, show why it's listed here.
      const where=d.trail&&area&&!plain(d.name+' '+d.locality).includes(area)
        ? [d.trail.from,d.trail.to].find(end=>plain(end).includes(area))??d.locality:d.locality
      const info=d.trail
        ? [distance(d.trail.metres)+' walk',d.trail.oneWay?'One way':d.trail.from===d.trail.to?'Loop':'',where]
        : [d.kind,d.locality!==d.name&&d.locality]
      node(text,'small','',info.filter(Boolean).join(' · '))
      if(d.trail?.notice)node(text,'small','walk-notice',d.trail.notice)
      const end=node(row,'span','found-end')
      if(d.trail)node(end,'span','found-route','Start')
      if(flight(d))node(end,'span','found-flight','Flight')
      const away=distance(Math.hypot(d.x-x,d.z-z))
      const far=node(end,'small','',away)
      if(d.trail&&away!=='Here')node(far,'span','found-away',' away')
      if(d.trail){
        const {from,to}=d.trail
        const ends=from===to?'Loop from '+from:from+' to '+to
        row.setAttribute('aria-label',[d.name,...info,ends,d.trail.notice,'Start '+away].filter(Boolean).join(', '))
        row.title=ends
      }
      row.onclick=()=>{
        finder.highlight(i)
        // On a phone this folds the keyboard, so the map and the way to cancel come into view.
        if(matchMedia('(pointer:coarse)').matches)input.blur()
        void finder.pick(d)
      }
      // Rows that scroll under a resting pointer also report a move, of no distance.
      row.onpointermove=e=>{if(e.pointerType==='mouse'&&(e.movementX||e.movementY)&&i!==previewed)preview(i)}
      return row
    })
  }
  function preview(i:number){
    if(finder.state.results.at!=='found'||!shown[i])return
    previewed=i
    // The first row already has keyboard focus, even on the island-wide map.
    if(i===finder.state.active)host.changed('active')
    else finder.highlight(i)
  }
  function paint(){
    const {results:r,trip:t,active}=finder.state,typed=r.at!=='idle'
    const fresh=r.list!==shown
    if(fresh){shown=r.list;build()}
    panel.hidden=!typed
    panel.setAttribute('aria-busy',String(r.at==='loading'))
    input.setAttribute('aria-expanded',String(typed&&shown.length>0))
    if(typed&&shown[active])input.setAttribute('aria-activedescendant','map-found-'+active)
    else input.removeAttribute('aria-activedescendant')
    if(!fresh&&previewed!==active)previewed=-1
    const loading=r.at==='loading',target=t.at==='going'?shown.findIndex(d=>d.id===t.to.id):-1
    function update(row:HTMLButtonElement,i:number){
      row.disabled=loading
      row.setAttribute('aria-selected',String(i===active))
      row.classList.toggle('going',i===target)
      row.setAttribute('aria-busy',String(i===target))
    }
    // Arrow keys and hovering over one walk shouldn't rewrite the entire list.
    if(fresh||locked!==loading)rows.forEach(update)
    else for(const i of new Set([selected,active,travelling,target]))if(rows[i])update(rows[i],i)
    selected=active;travelling=target;locked=loading
    const m=typed?message():{text:''}
    if(report.textContent!==m.text)report.textContent=m.text
    bar.classList.toggle('bad',!!m.bad)
    act.hidden=!m.run
    act.textContent=m.name??''
    act.onclick=m.run?()=>{
      m.run!()
      // A hidden button drops the focus on the page, where the arrow keys do nothing.
      if(act.hidden)refocus()
    }:null
    const now=t.at+(t.at==='none'?'':t.to.id)
    if(fresh)host.changed('rows')
    else host.changed(now!==drawn?'trip':'active')
    drawn=now
  }
  function reveal(focus=false){
    const row=rows[finder.state.active]
    if(!row)return
    row.scrollIntoView({block:'nearest'})
    if(focus)row.focus({preventScroll:true})
  }
  /** Back to the field on a laptop. On a phone that would raise the keyboard over the map. */
  function refocus(){
    if(!matchMedia('(pointer:coarse)').matches)input.focus({preventScroll:true})
  }
  function clear(){
    input.value=''
    wipe.hidden=true
    finder.type('')
  }

  input.oninput=()=>{
    wipe.hidden=!input.value
    finder.type(input.value)
  }
  input.onfocus=()=>{
    host.entered()
    // Fetch the place list while the first letters are typed. A failure shows once there is a query to answer.
    void searchPlaces('',1).catch(()=>{})
  }
  input.onkeydown=e=>{
    if(e.isComposing||e.altKey||e.ctrlKey||e.metaKey)return
    if(!e.shiftKey&&(e.key==='Home'||e.key==='End')){
      // Safari and Chromium on macOS may scroll the document for these keys.
      e.preventDefault()
      const at=e.key==='Home'?0:input.value.length
      input.setSelectionRange(at,at)
    }else if(e.key==='ArrowDown'||e.key==='ArrowUp'){
      e.preventDefault()
      if(finder.state.results.at==='idle'){if(e.key==='ArrowDown')host.leave();return}
      finder.move(e.key==='ArrowDown'?1:-1)
      reveal()
    }else if(e.key==='Enter'){
      e.preventDefault()
      if(e.repeat)return
      // For a category, Go folds the keyboard to reveal the map. A
      // highlighted choice (or a single matching walk) still travels.
      const {results,active}=finder.state
      if(matchMedia('(pointer:coarse)').matches&&browse(results.query)&&
        (results.at==='loading'||active<0&&results.at==='found'&&results.list.length>1)){
        input.blur()
        if(results.at==='found')return
      }
      finder.enter()
    }
  }
  // Focus stays in the field through a tap, so the keyboard cannot fold and shift the rows before the click lands.
  list.onmousedown=e=>{if(document.activeElement===input)e.preventDefault()}
  list.onkeydown=e=>{
    if(e.key!=='ArrowDown'&&e.key!=='ArrowUp')return
    e.preventDefault()
    finder.move(e.key==='ArrowDown'?1:-1)
    reveal(true)
  }
  return {
    form,panel,input,clear,
    restore(query:string,submit:boolean){
      input.value=query
      wipe.hidden=!query
      finder.type(query)
      if(submit)finder.enter()
    },
    get rows(){return shown},
    get area(){return walkArea(finder.state.results.query)},
    get narrowed(){return finder.narrowed},
    narrow:finder.narrow,
    deselect(){finder.highlight(-1)},
    get active(){return finder.state.active},
    get typed(){return finder.state.results.at!=='idle'},
    /** A dot was tapped on the map: show its row, ready for Enter or a tap. */
    choose(i:number){preview(i);reveal(true)},
    /** Escape undoes one thing at a time. False when there is nothing left but the map itself. */
    escape(){
      if(finder.state.trip.at==='going'){finder.cancel();return true}
      if(finder.narrowed){finder.narrow();refocus();return true}
      if(!input.value)return false
      clear()
      input.focus({preventScroll:true})
      return true
    },
    dispose:finder.dispose
  }
}
export type Search=ReturnType<typeof createSearch>
