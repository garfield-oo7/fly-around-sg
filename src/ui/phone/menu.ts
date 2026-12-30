import type { Game } from '../../core/game'
import { PLACES, TIMES } from '../../core/scenes'
import { LIVE, credits, icon, type MenuTab, type PhoneActions } from './shared'
import './menu.css'

const tabs: [MenuTab, string, string][] = [
  ['places', 'Places', 'map'], ['time', 'Time', 'clock'], ['controls', 'Controls', 'controls'],
  ['share', 'Share', 'share'], ['help', 'Help', 'help']
]

function add<K extends keyof HTMLElementTagNameMap>(parent: HTMLElement, tag: K, cls = '', text = '') {
  const el = document.createElement(tag)
  el.className = cls
  el.textContent = text
  parent.append(el)
  return el
}

function button(parent: HTMLElement, glyph: string, label: string, tap: () => void, cls = '') {
  const b = add(parent, 'button', cls)
  b.type = 'button'
  if (glyph) b.innerHTML = icon(glyph)
  if (label) b.append(label)
  b.onclick = tap
  return b
}

export function openMenu(host: HTMLElement, game: Game, actions: PhoneActions, tab: MenuTab): () => void {
  const veil = add(host, 'div', 'menu-veil')
  add(veil, 'div', 'menu-scrim').onclick = () => actions.close()
  const panel = add(veil, 'section', 'panel menu03')
  panel.setAttribute('role', 'dialog')
  panel.setAttribute('aria-modal', 'true')
  panel.ariaLabel = 'Game menu'
  const head = add(panel, 'div', 'menuhead')
  const context = add(head, 'div', 'contextline')
  add(context, 'strong', '', 'Menu')
  const tagline = add(context, 'div', 'tagline')
  const next = button(head, 'next', 'Next', actions.nextTime, 'step-time')
  next.ariaLabel = 'Next time of day'
  const search = button(head, 'search', 'Search', () => actions.map(true), 'find-place')
  search.ariaLabel = 'Search the map'
  button(head, 'close', '', () => actions.close(), 'close').ariaLabel = 'Close menu'
  const body = add(panel, 'div', 'scroller')
  body.id = 'phone-menu-content'
  body.setAttribute('role', 'tabpanel')
  body.tabIndex = 0
  const bar = add(panel, 'div', 'tabs')
  bar.setAttribute('role', 'tablist')
  bar.ariaLabel = 'Menu sections'
  const buttons = tabs.map(([key, label, glyph], i) => {
    const b = button(bar, glyph, label, () => show(key))
    b.id = 'phone-tab-' + key
    b.setAttribute('role', 'tab')
    b.setAttribute('aria-controls', body.id)
    b.onkeydown = e => {
      const n = buttons.length
      const index = { ArrowRight: (i + 1) % n, ArrowLeft: (i + n - 1) % n, Home: 0, End: n - 1 }[e.key]
      if (index === undefined) return
      e.preventDefault()
      e.stopPropagation()
      show(tabs[index][0])
      buttons[index].focus()
    }
    return b
  })

  let guideAir = game.fly.on
  let cleanup: (() => void) | undefined
  function show(key: MenuTab) {
    cleanup?.()
    cleanup = undefined
    buttons.forEach((b, i) => {
      const active = tabs[i][0] === key
      b.tabIndex = active ? 0 : -1
      b.setAttribute('aria-selected', String(active))
      if (active) body.setAttribute('aria-labelledby', b.id)
    })
    next.hidden = key !== 'time'
    search.hidden = key !== 'places'
    tagline.replaceChildren()
    if (key !== 'time') {
      add(tagline, 'span', 'name', actions.placeName())
      add(tagline, 'i')
    }
    add(tagline, 'span', '', actions.timeName())
    add(tagline, 'i')
    const detail = add(tagline, 'span', '', game.fly.on ? 'Flying' : 'Walking')
    body.replaceChildren()
    body.scrollTop = 0
    body.dataset.tab = key
    switch (key) {
      case 'places': case 'time':
        cleanup = cards(body, actions, key, detail)
        break
      case 'controls': controls(body, game, actions); break
      case 'share': cleanup = share(body, game, actions); break
      case 'help': help(body, guideAir, actions.follows(), air => { guideAir = air }); break
    }
  }
  show(tab)
  return () => { cleanup?.(); veil.remove() }
}

function cards(body: HTMLElement, actions: PhoneActions, tab: 'places' | 'time', detail: HTMLElement) {
  const grid = add(body, 'div', 'photo-grid')
  const time = tab === 'time'
  const current = time ? actions.timeIndex() : actions.placeIndex()
  function card(id: string, name: string, i: number) {
    const b = button(grid, '', '', () => time ? actions.time(i) : actions.place(i), 'sceneoption')
    if (i === LIVE) {
      b.classList.add('live')
      add(b, 'span', 'here').innerHTML = icon('live')
    } else b.style.backgroundImage = 'url(/menu/' + id + '.webp)'
    b.setAttribute('aria-pressed', String(i === current))
    if (i === current) add(b, 'span', 'mark').innerHTML = icon('check')
    return add(b, 'span', '', name)
  }
  if (!time) {
    PLACES.forEach((p, i) => card(p.id, p.name, i))
    return
  }
  const live = add(card('', 'Live', LIVE), 'small')
  TIMES.forEach((t, i) => {
    const mins = Math.round(t.hour * 60)
    const two = (n: number) => String(n).padStart(2, '0')
    add(card(t.id, t.name, i), 'small', two(Math.floor(mins / 60)) + ':' + two(mins % 60))
  })
  const clock = new Intl.DateTimeFormat('en-GB', { timeZone: 'Asia/Singapore', hour: '2-digit', minute: '2-digit' })
  function update() {
    const now = clock.format(new Date()) + ' SGT'
    const simulated = actions.clock() + ' SGT'
    if (live.textContent !== now) live.textContent = now
    if (detail.textContent !== simulated) detail.textContent = simulated
  }
  update()
  const timer = window.setInterval(update, 10000)
  return () => window.clearInterval(timer)
}

function controls(body: HTMLElement, game: Game, actions: PhoneActions) {
  const air = game.fly.on
  const settings = add(body, 'section', 'flight-setting')
  add(settings, 'h3', '', air ? 'When I push forward' : 'Walking')
  if (air) {
    const group = add(settings, 'div', 'selection')
    group.setAttribute('role', 'group')
    group.ariaLabel = 'Flight controls'
    const level = button(group, 'fly', 'Stay level', () => { actions.guide(false); sync() })
    const gaze = button(group, 'eye', 'Follow gaze', () => { actions.guide(true); sync() })
    const note = add(settings, 'p')
    const example = add(settings, 'p', 'delta')
    function sync() {
      const follow = actions.follows()
      level.setAttribute('aria-pressed', String(!follow))
      gaze.setAttribute('aria-pressed', String(follow))
      note.textContent = follow ? 'Look down and push forward to descend. Look up to climb.'
        : 'Push up to fly forward at the same height. Use the wheel to climb or descend.'
      const pitch = game.fly.pitch
      const degrees = Math.round(Math.abs(pitch) * 180 / Math.PI)
      const direction = pitch > 0 ? 'down' : 'up'
      const metres = follow ? Math.round(100 * Math.abs(Math.sin(pitch))) : 0
      example.textContent = 'Looking ' + (degrees ? degrees + '° ' + direction : 'level') + ' · ' +
        (metres ? metres + ' m ' + direction : 'No height change') + ' over 100 m.'
    }
    sync()
  } else add(settings, 'p', '', 'Push up to walk forward. Drag the view to turn.')
  const tools = add(settings, 'div', 'tool-split')
  button(tools, 'map', 'Open map', () => actions.map())
  button(tools, 'reset', 'Reset view', () => actions.reset())

  function row(glyph: string, name: string, text: string, keys: string) {
    const line = add(body, 'div', 'guide-line')
    line.innerHTML = icon(glyph)
    const info = add(line, 'div')
    add(info, 'b', '', name)
    add(info, 'small', '', text)
    add(line, 'kbd', '', keys)
  }
  row('move', 'Move', 'Push up to go forward. Left and right move sideways. Pull back to reverse.', 'W A S D')
  row('eye', 'Look around', 'Drag the open view to turn the camera.', 'Drag')
  if (air) {
    row('walk', 'Land', 'Tap Walk to land.', 'F')
    row('boost', 'Boost', 'Hold Boost while moving to fly three times faster.', 'Shift')
    row('roller', 'Altitude wheel', 'Drag up to climb and down to descend.', 'Scroll')
    row('up', 'Ascend', 'Tap ↑ to step up or hold it to keep climbing.', 'E / Space')
    row('down', 'Descend', 'Tap ↓ to step down or hold it to keep descending.', 'Q / C')
  } else {
    row('fly', 'Take off', 'Tap Fly to lift off.', 'F')
    row('run', 'Run', 'Hold Run while moving. Release to walk.', 'Shift')
    row('jump', 'Jump', 'Tap Jump to hop.', 'Space')
  }
  row('search', 'Search', 'Tap the small map, then type a park, trail, station or neighbourhood. Tap a place to go there.', '/')
  row('map', 'Explore the map', 'Tap the small map for nearby streets and the whole island. Drag to pan and pinch to zoom.', 'M')
  row('map', 'Pick a place', 'Choose a view under Places.', '1–9')
  row('clock', 'Set the time', 'Choose a preset under Time.', 'Shift + 1–8')
  row('live', 'Singapore time', 'Choose Live for Singapore time or tap Next to cycle through presets.', '0 / T')
  row('share', 'Copy link', 'Tap Menu, Share, then Copy link.', 'L')
  row('menu', 'Open or close', 'Tap Menu, then × to go back.', 'H / Esc')
  mapCredits(body)
}

function mapCredits(body: HTMLElement) {
  add(body, 'h3', '', 'Map credits')
  add(body, 'p', 'maptext').innerHTML = credits
}

function help(body: HTMLElement, air: boolean, follow: boolean, remember: (air: boolean) => void) {
  const head = add(body, 'div', 'manual-head')
  add(head, 'h3', '', 'How to play')
  const group = add(head, 'div')
  group.setAttribute('role', 'group')
  group.ariaLabel = 'Choose instructions'
  const walk = button(group, 'walk', 'Walk', () => draw(false))
  const fly = button(group, 'fly', 'Fly', () => draw(true))
  walk.ariaLabel = 'Walk instructions'
  fly.ariaLabel = 'Fly instructions'
  const list = add(body, 'ol', 'manual')
  list.setAttribute('aria-live', 'polite')
  function tip(glyph: string, title: string, copy: string) {
    const li = add(list, 'li')
    const pic = add(li, 'div', 'pic pic-' + glyph)
    pic.setAttribute('aria-hidden', 'true')
    pic.innerHTML = icon(glyph)
    const info = add(li, 'div')
    add(info, 'b', '', title)
    add(info, 'p', '', copy)
  }
  function draw(flying: boolean) {
    remember(flying)
    walk.setAttribute('aria-pressed', String(!flying))
    fly.setAttribute('aria-pressed', String(flying))
    list.ariaLabel = flying ? 'Flight tips' : 'Walking tips'
    list.replaceChildren()
    if (flying) {
      tip('move', 'Fly forward', follow ? 'Push the stick up to follow your gaze. Look down to descend.'
        : 'Push the left stick up to fly forward. Your height stays the same.')
      tip('roller', 'Change height', 'Slide the right wheel up or down. Tap its arrows for small steps.')
    } else tip('move', 'Walk around', 'Push the left stick up to walk forward. Pull back or move sideways to change direction.')
    tip('eye', 'Look around', 'Drag the view with your other thumb, even while moving.')
    if (flying) tip('boost', 'Fly faster', 'Hold Boost to triple your speed. Release to slow down.')
    else tip('run', 'Run and jump', 'Hold Run as you move. Tap Jump to hop over a low obstacle.')
    tip('map', 'Find a place', 'Tap the minimap and type a place at the top, or choose Singapore for the whole island.')
    if (flying) tip('walk', 'Land', 'Tap Walk at the bottom of the screen to land.')
    else tip('fly', 'Take off', 'Tap Fly to take off. Use the wheel on the right to change height.')
  }
  draw(air)
  mapCredits(body)
}

function share(body: HTMLElement, game: Game, actions: PhoneActions) {
  const info = add(body, 'div', 'linkinfo')
  info.innerHTML = icon('pin')
  const location = add(info, 'div')
  const name = add(location, 'b')
  const detail = add(location, 'small')
  const field = add(body, 'input', 'url')
  field.readOnly = true
  field.ariaLabel = 'Game link'
  field.onclick = () => field.select()
  function sync() {
    const link = game.link()
    if (field.value !== link) field.value = link
    name.textContent = actions.placeName()
    const mode = game.fly.on ? 'Flight at ' + Math.round(game.fly.up) + ' m' : 'On foot'
    detail.textContent = actions.timeName() + ' · ' + actions.clock() + ' SGT · ' + mode
  }
  sync()
  button(body, 'copy', 'Copy link', async () => {
    sync()
    const value = field.value
    try {
      await navigator.clipboard.writeText(value)
    } catch {
      if (!field.isConnected) return
      field.focus({ preventScroll: true })
      field.select()
      field.setSelectionRange(0, value.length)
      let copied = false
      try { copied = document.execCommand('copy') } catch {}
      if (!copied) {
        field.scrollIntoView({ block: 'nearest' })
        report.textContent = 'Select the link and choose Copy.'
        return
      }
    }
    report.textContent = 'Link copied'
  }, 'copy')
  const report = add(body, 'div', 'copyreport')
  report.setAttribute('role', 'status')
  add(body, 'p', 'explain', 'This link opens your position, view and time in the game. Terrain can affect where you land.')

  // Game.loop queues its next draw before this callback. Read before WebGL discards the frame.
  const frame = requestAnimationFrame(() => {
    sync()
    const source = game.canvas
    if (!source.width || !source.height) return
    const preview = document.createElement('canvas')
    const scale = Math.min(1, 720 / Math.max(source.width, source.height))
    preview.width = Math.round(source.width * scale)
    preview.height = Math.round(source.height * scale)
    const ctx = preview.getContext('2d')
    if (!ctx) return
    try {
      ctx.drawImage(source, 0, 0, preview.width, preview.height)
      const strip = ctx.getImageData(0, Math.floor(preview.height / 2), preview.width, 1).data
      if (!strip.some((v, i) => v !== strip[i % 4])) return
    } catch { return }
    preview.className = 'shareframe'
    preview.setAttribute('role', 'img')
    preview.ariaLabel = 'Current game view'
    body.prepend(preview)
  })
  return () => cancelAnimationFrame(frame)
}
