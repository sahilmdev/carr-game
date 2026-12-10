import '../style.css'
import '../cinema.css'
import { KartApp, fmt, type KartUI, type RaceResultRow } from './KartApp'
import { Lobby } from '../ui/Lobby'
import { CUPS, TRACKS, saveTrophy, savedCar, trackById, type CupInfo, type CupTrophy, type TrackInfo } from '../game/Catalog'
import { PAINTS, paintUnlocked, savePaint, savedPaint, scoreKart, KART_GOALS, type Paint } from '../game/Progress'
import { DEFAULT_SETTINGS, loadSettings, saveSettings, type Settings } from '../ui/Settings'
import { pickLineup, type Difficulty } from './Rival'

function $(id: string): HTMLElement {
  const el = document.getElementById(id)
  if (!el) throw new Error(`Missing element #${id}`)
  return el
}

const POINTS = [15, 12, 10, 8, 6, 4]
const hud = $('hud'), splash = $('splash'), countdown = $('countdown'), countdownNum = $('countdown-num')
const hudLap = $('hud-lap'), eventToast = $('event-toast'), nitroFill = $('nitro-fill')
const nitroBox = nitroFill.closest('.nitro') as HTMLElement
const speedArc = $('speed-arc'), hudMph = $('hud-mph')
const GAUGE_MAX_MPH = 220
{
  let svg = ''
  for (let v = 0; v <= GAUGE_MAX_MPH; v += 20) {
    const a = (135 + (v / GAUGE_MAX_MPH) * 270) * Math.PI / 180, c = Math.cos(a), s = Math.sin(a)
    svg += `<line class="${v >= 180 ? 'tick hot' : 'tick'}" x1="${110 + c * 99}" y1="${110 + s * 99}" x2="${110 + c * 104}" y2="${110 + s * 104}" />`
  }
  $('gauge-ticks').innerHTML = svg
}
$('hud-photo-btn').classList.add('hidden')
$('loading').remove()

let toastTimer = 0

/**
 * Item icons, drawn as SVG so they stay sharp: a dark glass disc with a thin
 * ring in the item's colour and a clean white line symbol, in the style of a
 * racing game's HUD rather than a toy's.
 */
function badge(id: string, accent: string, glyph: string): string {
  return `<svg viewBox="0 0 64 64"><defs>`
    + `<radialGradient id="bg${id}" cx="0.5" cy="0.35" r="0.75"><stop offset="0" stop-color="#2a313a"/><stop offset="1" stop-color="#090c10"/></radialGradient>`
    + `<filter id="gw${id}" x="-30%" y="-30%" width="160%" height="160%"><feGaussianBlur stdDeviation="1.4" result="b"/><feMerge><feMergeNode in="b"/><feMergeNode in="SourceGraphic"/></feMerge></filter>`
    + `</defs><circle cx="32" cy="32" r="28" fill="url(#bg${id})" fill-opacity="0.92"/>`
    + `<circle cx="32" cy="32" r="27" fill="none" stroke="${accent}" stroke-width="2" filter="url(#gw${id})"/>`
    + `<circle cx="32" cy="32" r="23" fill="none" stroke="#fff" stroke-opacity="0.08" stroke-width="1"/>`
    + `<g fill="none" stroke="#fff" stroke-width="3" stroke-linejoin="round" stroke-linecap="round">${glyph}</g></svg>`
}
const ITEM_ICONS: Record<string, string> = {
  // one burst of speed: a single big arrow with speed lines behind it
  turbo: badge('t', '#ff9a2a', '<path d="M27 20 L41 32 L27 44 Z" fill="#ff9a2a" stroke="#fff"/><path d="M14 26 H22 M12 32 H22 M14 38 H22"/>'),
  // three bursts: three arrows and a ×3
  triple: badge('r', '#ffc23a', '<path d="M14 22 L22 30 L14 38"/><path d="M24 22 L32 30 L24 38"/><path d="M34 22 L42 30 L34 38" stroke="#ffc23a"/><text x="44" y="50" font-size="13" font-weight="900" fill="#ffc23a" stroke="none" font-family="system-ui,sans-serif">×3</text>'),
  // a dart fired straight ahead: arrowhead, shaft and flights
  dart: badge('d', '#3ac8ff', '<g transform="rotate(45 32 32)" stroke-width="1.6"><path d="M32 8 L34.6 22 H29.4 Z" fill="#fff" stroke="none"/><path d="M28.6 22 H35.4 L36.6 30 L35 39 H29 L27.4 30 Z" fill="#dfe8f2"/><path d="M28 27 H36 M27.6 31 H36.4" stroke="#1b6fa0"/><path d="M29.4 39 L21.5 48 V56 L30 49 Z" fill="#3ac8ff"/><path d="M34.6 39 L42.5 48 V56 L34 49 Z" fill="#3ac8ff"/><path d="M30.6 39 H33.4 V54 L32 56 L30.6 54 Z" fill="#8fe2ff"/></g>'),
  // a homing rocket: a rocket inside a target ring
  seeker: badge('s', '#ff4a4a', '<circle cx="32" cy="32" r="17" stroke="#ff4a4a" stroke-dasharray="6 4"/><path d="M24 40 L36 28 C39 25 43 23 44 20 C41 21 39 25 36 28" fill="#fff"/><path d="M26 34 L22 34 L26 30 M30 38 L30 42 L34 38" stroke="#ff4a4a"/>'),
  // a bomb: round, with a lit fuse and a 5-second count
  mine: badge('m', '#a57aff', '<circle cx="29" cy="36" r="12" fill="#1a1530"/><path d="M36 26 L40 22"/><path d="M40 22 C42 19 45 19 46 17" stroke="#ffd04a"/><circle cx="46.5" cy="16" r="2.5" fill="#ffd04a" stroke="none"/><text x="29" y="41" font-size="13" font-weight="900" fill="#a57aff" stroke="none" text-anchor="middle" font-family="system-ui,sans-serif">5</text>'),
  shield: badge('h', '#3ae0c0', '<path d="M32 16 L45 21 V31 C45 40 39 45 32 48 C25 45 19 40 19 31 V21 Z"/><path d="M26 32 L30.5 36.5 L38 28" stroke="#3ae0c0"/>'),
  comet: badge('c', '#e26aff', '<circle cx="38" cy="26" r="7" fill="#e26aff"/><path d="M33 31 L17 47 M28 25 L16 37 M39 36 L27 48" stroke="#e26aff"/>'),
  storm: badge('o', '#ffe04a', '<path d="M35 15 L23 34 H32 L28 49 L41 29 H32 Z" fill="#ffe04a" stroke="#fff"/>'),
}
/** What each item is called and what it does, beside the item box. */
const ITEM_INFO: Record<string, [string, string]> = {
  turbo: ['Turbo', 'A burst of speed'],
  triple: ['Triple Turbo', 'Three bursts of speed'],
  dart: ['Dart', 'Fires straight ahead'],
  seeker: ['Homing Rocket', 'Chases the car in front'],
  mine: ['Time Bomb', 'Blows after 5 s, or when a car hits it'],
  shield: ['Shield', 'Blocks the next hit (lasts 10 s)'],
  comet: ['Comet', 'Rocket ahead, untouchable'],
  storm: ['Lightning', 'Spins out everyone ahead'],
}
const MYSTERY = badge('q', '#ffffff', '<text x="32" y="43" font-size="32" font-weight="900" fill="#fff" stroke="none" text-anchor="middle" font-family="system-ui,sans-serif">?</text>')
const ITEM_LIST = Object.keys(ITEM_ICONS)
let itemRoll = 0
function setItem(kind: string | null, rolling: boolean, count: number): void {
  const box = $('hud-item'), icon = $('hud-item-icon'), label = $('hud-item-label')
  clearInterval(itemRoll)
  box.classList.toggle('empty', !kind)
  box.classList.toggle('rolling', rolling)
  box.classList.remove('ready')
  $('touch-item').classList.toggle('ready', !!kind && !rolling)
  $('hud-item-count').textContent = kind && count > 1 ? `×${count}` : ''
  if (!kind) { icon.innerHTML = ''; label.classList.add('hidden'); return }
  label.classList.remove('hidden')
  if (rolling) {
    // a random item: the "?" and the roulette say so
    label.innerHTML = '<b>Random item</b><span>Picking…</span>'
    let k = 0
    itemRoll = window.setInterval(() => { icon.innerHTML = k % 3 === 0 ? MYSTERY : ITEM_ICONS[ITEM_LIST[k % ITEM_LIST.length]!]!; k++ }, 70)
    return
  }
  const [name, what] = ITEM_INFO[kind] ?? [kind, '']
  label.innerHTML = `<b>${name}</b><span>${what}</span>`
  icon.innerHTML = ITEM_ICONS[kind] ?? ''
  void box.offsetWidth
  box.classList.add('ready')
}
const TIPS = [
  'Hold Space and steer to drift. Let go for a boost: longer drifts boost harder.',
  'Tap the brake just after a jump for a trick boost on landing.',
  'Side roads have their own items. Taking one never means missing out.',
  'The track changes on lap 2 and again on the last lap. Watch for the banner.',
  'Fall off and the recovery drone sets you back on the road.',
  'In last place, item crystals give stronger catch-up items.',
  'Nitro fills up as you drift: hold Space and steer through a bend. Save it for the jumps that need it.',
]
// the track pictures (menu tiles, loading cards): fetched up front so they're there when needed
for (const t of TRACKS) new Image().src = `${import.meta.env.BASE_URL}previews/${t.id}.jpg`

const ordinal = (n: number) => `${n}${['th', 'st', 'nd', 'rd'][n % 10 > 3 || Math.floor(n / 10) === 1 ? 0 : n % 10]}`

const ui: KartUI = {
  setTime: (t) => { $('hud-time').textContent = t },
  setMph: (mph) => {
    hudMph.textContent = String(mph)
    speedArc.setAttribute('stroke-dasharray', `${(Math.min(mph, GAUGE_MAX_MPH) / GAUGE_MAX_MPH * 100).toFixed(1)} 100`)
  },
  setLap: (c, t) => { hudLap.textContent = `LAP ${c}/${t}`; hudLap.classList.remove('hidden') },
  // (alone in a time trial there's no place to show)
  setPlace: (p, of) => { const el = $('hud-place'); el.classList.toggle('hidden', of <= 1); el.innerHTML = `${ordinal(p)}<small>/${of}</small>` },
  setNitro: (l, a) => { nitroFill.setAttribute('stroke-dasharray', `${(l * 100).toFixed(1)} 100`); nitroBox.classList.toggle('active', a) },
  setItem: (kind, rolling, count) => setItem(kind, rolling, count),
  warn: (t) => { const w = $('hud-warn'); w.textContent = t ?? ''; w.classList.toggle('hidden', !t) },
  countdown: (l) => {
    countdown.classList.toggle('hidden', l === null)
    if (!l) return
    countdownNum.textContent = l
    countdownNum.classList.toggle('go', l === 'GO')
    countdownNum.style.animation = 'none'
    void countdownNum.offsetHeight
    countdownNum.style.animation = ''
  },
  toast: (t, best) => {
    eventToast.textContent = t
    eventToast.classList.toggle('best', !!best)
    eventToast.classList.remove('hidden')
    eventToast.style.animation = 'none'
    void eventToast.offsetHeight
    eventToast.style.animation = ''
    clearTimeout(toastTimer)
    toastTimer = window.setTimeout(() => eventToast.classList.add('hidden'), 2400)
  },
  raceStarted: () => {
    splash.classList.add('hidden')
    hud.classList.remove('hidden')
    $('race-end').classList.add('hidden')
  },
  raceEnded: (rows) => showResults(rows),
  raceUpdate: (rows) => drawResults(rows),
  replay: (on) => {
    $('replay-bar').classList.toggle('hidden', !on)
    $('race-end').classList.toggle('hidden', on)
  },
  loading: (on, text) => {
    const box = $('track-loading')
    box.classList.toggle('hidden', !on)
    if (!text) return
    $('track-loading-name').textContent = text
    // the track's colours, its picture and its blurb, and a tip while you wait
    const t = TRACKS.find((x) => x.name === text)
    $('track-loading-blurb').textContent = t?.blurb ?? ''
    $('track-loading-tip').textContent = TIPS[Math.floor(Math.random() * TIPS.length)]!
    box.style.setProperty('--tl-a', t?.tint[0] ?? '#1a1030')
    box.style.setProperty('--tl-b', t?.tint[1] ?? '#05060c')
    box.classList.toggle('has-pic', !!t)
    if (t) box.style.setProperty('--tl-pic', `url("${import.meta.env.BASE_URL}previews/${t.id}.jpg")`)
  },
}

const app = new KartApp($('game') as HTMLCanvasElement, $('minimap') as HTMLCanvasElement, ui)

// ── touch: steer, brake, accelerate, nitro and use the item, on phones and tablets
const isTouch = 'ontouchstart' in window || navigator.maxTouchPoints > 0
const touch = $('touch-controls'), itemBtn = $('touch-item')
itemBtn.classList.remove('hidden')
function bindTouch(id: string, set: (active: boolean) => void): void {
  const el = $(id)
  const on = (e: Event) => { e.preventDefault(); set(true) }
  const off = (e: Event) => { e.preventDefault(); set(false) }
  el.addEventListener('touchstart', on, { passive: false })
  el.addEventListener('touchend', off, { passive: false })
  el.addEventListener('touchcancel', off, { passive: false })
  el.addEventListener('mousedown', () => set(true))
  el.addEventListener('mouseup', () => set(false))
  el.addEventListener('mouseleave', () => set(false))
}
bindTouch('touch-accel', (a) => app.input.setTouchAccelerate(a))
bindTouch('touch-brake', (a) => app.input.setTouchBrake(a))
bindTouch('touch-left', (a) => app.input.setTouchLeft(a))
bindTouch('touch-right', (a) => app.input.setTouchRight(a))
bindTouch('touch-nitro', (a) => app.input.setTouchNitro(a))
bindTouch('touch-item', (a) => app.input.setTouchItem(a))
// show the pad while racing on a touch screen; the item button glows when there's something to use
new MutationObserver(() => touch.classList.toggle('hidden', !isTouch || hud.classList.contains('hidden'))).observe(hud, { attributes: true, attributeFilter: ['class'] })

// ── the current run ──
interface Run { cup: CupInfo | null; round: number; track: string; laps: number; difficulty: Difficulty; totals: Map<string, number>; trial?: boolean; lineup?: string[] }
let run: Run | null = null

async function beginRace(): Promise<void> {
  if (!run) return
  await app.settled()
  if (app.def?.id !== run.track) await app.loadTrack(run.track)
  // your best-lap ghost only rides along in a time trial, never in a race against rivals
  app.ghostOn = !!run.trial
  app.solo = !!run.trial
  // five of the twelve drivers: the same five for every race of a cup
  app.lineup = run.lineup ?? null
  await app.startRace(run.laps, run.difficulty)
}

/** The results table; in a cup, the points this place is worth and where that leaves the standings. */
function drawResults(rows: RaceResultRow[]): void {
  if (!run) return
  const cup = run.cup, table = $('end-table')
  table.innerHTML = ''
  rows.forEach((row, k) => {
    const tr = document.createElement('div')
    tr.className = `end-row${row.isPlayer ? ' me' : ''}`
    const time = row.finished ? fmt(row.timeMs) : 'Racing'
    tr.innerHTML = `<span>${k + 1}</span><span>${row.name}</span><span>${time}</span>${cup ? `<span>+${POINTS[k] ?? 0}</span><span>${(run!.totals.get(row.name) ?? 0) + (POINTS[k] ?? 0)}</span>` : ''}`
    table.append(tr)
  })
}

/** The race is decided for good (leaving the results): points go on the board from the final order. */
function settleRace(): [string, number][] {
  const r = run!
  app.finalRows().forEach((row, k) => r.totals.set(row.name, (r.totals.get(row.name) ?? 0) + (POINTS[k] ?? 0)))
  return [...r.totals.entries()].sort((a, b) => b[1] - a[1])
}

/** New colours earned: say so and show them in the picker. */
function unlocked(list: Paint[]): void {
  if (!list.length) return
  drawPaints()
  ui.toast(`NEW COLOUR UNLOCKED: ${list.map((p) => p.name.toUpperCase()).join(', ')}`, true)
}

function showResults(rows: RaceResultRow[]): void {
  hud.classList.add('hidden')
  if (!run) return
  const r = run, cup = r.cup
  // a win against rivals can earn a colour
  if (!r.trial && rows.length > 1 && rows[0]!.isPlayer) unlocked(scoreKart({ race: true, hard: r.difficulty === 'hard' }))
  drawResults(rows)
  $('end-race-name').textContent = trackById(r.track).name
  const lastRound = !!cup && r.round >= cup.races.length - 1
  $('end-round').textContent = cup ? `${cup.name}  ·  Race ${r.round + 1} of ${cup.races.length}` : r.trial ? 'Time trial' : `${r.laps} ${r.laps === 1 ? 'lap' : 'laps'}`
  $('end-main').classList.remove('hidden')
  $('end-again').classList.add('hidden')
  const next = $('end-next') as HTMLButtonElement
  // a cup goes on to the next race (no restarts); a single race offers another go
  next.textContent = cup ? (lastRound ? 'See results' : 'Continue') : 'Play again'
  $('end-replay').classList.toggle('hidden', !app.hasReplay)
  $('race-end').classList.remove('hidden')
  next.focus()
  next.onclick = () => {
    if (!cup) {
      $('end-main').classList.add('hidden')
      $('end-again').classList.remove('hidden')
      $('end-restart').focus()
      return
    }
    const standings = settleRace()
    if (lastRound) { cupFinished(cup, standings); return }
    r.round++; r.track = cup.races[r.round]!
    if (r.track === 'tour') { toTour(r); return }
    $('race-end').classList.add('hidden')
    void beginRace()
  }
}
$('end-restart').addEventListener('click', () => {
  if (!run) return
  // another go at a single race: a new set of rivals
  if (!run.cup) run.lineup = pickLineup()
  $('race-end').classList.add('hidden')
  void beginRace()
})
$('end-again-back').addEventListener('click', () => {
  $('end-again').classList.add('hidden')
  $('end-main').classList.remove('hidden')
  ;($('end-next') as HTMLButtonElement).focus()
})

/** The Grand Tour runs in its own page: keep the cup's state, go, and come back with a medal. */
const CUP_RUN_KEY = 'nc-cup-run', TOUR_MEDAL_KEY = 'nc-cup-tour-medal'
function toTour(r: Run): void {
  try {
    sessionStorage.removeItem(TOUR_MEDAL_KEY)
    sessionStorage.setItem(CUP_RUN_KEY, JSON.stringify({ cup: r.cup!.id, round: r.round, difficulty: r.difficulty, totals: [...r.totals] }))
  } catch { /* storage blocked: the tour still runs, the cup ends without it */ }
  location.href = `${location.pathname}?tour&cup=1`
}
/** Back from the Grand Tour: its medal is your place, the rivals fill the rest by standing. */
function resumeCupAfterTour(): void {
  let saved: { cup: string; round: number; difficulty: Difficulty; totals: [string, number][] } | null = null
  let medal: string | null = null
  try {
    saved = JSON.parse(sessionStorage.getItem(CUP_RUN_KEY) ?? 'null')
    medal = sessionStorage.getItem(TOUR_MEDAL_KEY)
    sessionStorage.removeItem(CUP_RUN_KEY)
    sessionStorage.removeItem(TOUR_MEDAL_KEY)
  } catch { return }
  const cup = saved && CUPS.find((c) => c.id === saved!.cup)
  if (!saved || !cup || !medal) return
  const totals = new Map(saved.totals)
  const place = medal === 'GOLD' ? 0 : medal === 'SILVER' ? 1 : medal === 'BRONZE' ? 2 : 5
  const rivals = [...totals.keys()].filter((n) => n !== 'You').sort((a, b) => (totals.get(b) ?? 0) - (totals.get(a) ?? 0))
  const order: string[] = []
  for (let k = 0, q = 0; k < 6; k++) order.push(k === place ? 'You' : rivals[q++] ?? '')
  order.forEach((n, k) => { if (n) totals.set(n, (totals.get(n) ?? 0) + (POINTS[k] ?? 0)) })
  splash.classList.add('hidden')
  cupFinished(cup, [...totals.entries()].sort((a, b) => b[1] - a[1]))
}

function cupFinished(cup: CupInfo, standings: [string, number][]): void {
  $('race-end').classList.add('hidden')
  const place = standings.findIndex(([n]) => n === 'You') + 1
  const trophy: CupTrophy | null = place === 1 ? 'gold' : place === 2 ? 'silver' : place === 3 ? 'bronze' : null
  if (trophy) saveTrophy(cup.id, trophy)
  if (trophy === 'gold') unlocked(scoreKart({ cup: true }))
  // the top three on the podium behind the standings
  app.showPodium(standings.slice(0, 3).map(([n]) => n))
  $('cup-end-title').textContent = trophy ? `${trophy} trophy` : 'No trophy this time'
  $('cup-end-title').className = `cup-end-title ${trophy ?? ''}`
  $('cup-end-sub').textContent = `${cup.name}: you finished ${ordinal(place)}.`
  const box = $('cup-end-table')
  box.innerHTML = ''
  standings.forEach(([n, p], k) => {
    const row = document.createElement('div')
    row.className = `end-row${n === 'You' ? ' me' : ''}`
    row.innerHTML = `<span>${k + 1}</span><span>${n}</span><span>${p} pts</span>`
    box.append(row)
  })
  $('cup-end').classList.remove('hidden')
}

function backToLobby(tracks = false): void {
  run = null
  ui.countdown(null)
  ui.warn(null)
  $('race-end').classList.add('hidden')
  $('cup-end').classList.add('hidden')
  hud.classList.add('hidden')
  splash.classList.remove('hidden')
  app.exitRace()
  lobby.reset(tracks)
}
$('end-exit').addEventListener('click', () => backToLobby())
$('end-other').addEventListener('click', () => backToLobby(true))
$('end-replay').addEventListener('click', () => { app.startReplay() })
$('replay-skip').addEventListener('click', () => app.stopReplay())
$('cup-end-done').addEventListener('click', () => backToLobby())
// the X asks first: quitting by accident throws a race away
const quitEl = $('quit')
let quitWasPaused = false
function askQuit(): void {
  if (!run) { backToLobby(); return }
  quitWasPaused = !pauseEl.classList.contains('hidden')
  app.setPaused(true)
  quitEl.classList.remove('hidden')
  ;($('quit-no') as HTMLButtonElement).focus()
}
function closeQuit(): void {
  quitEl.classList.add('hidden')
  if (!quitWasPaused) app.setPaused(false)
}
$('exit-btn').addEventListener('click', openPause)
$('quit-no').addEventListener('click', closeQuit)
$('quit-yes').addEventListener('click', () => { quitEl.classList.add('hidden'); closePause(); backToLobby() })
quitEl.addEventListener('keydown', (e) => { if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); closeQuit() } })

const DEFAULT_TRACK = 'bay'
const lobby = new Lobby({
  unlockAudio: () => app.audio.unlock(),
  setCar: (c) => app.setCar(c),
  async preview(t: TrackInfo) {
    if (!t.built || t.id === 'tour') return
    // (the track still loading counts, not the one on screen: after a race the title's
    // own random track was already on its way and replaced the one picked here)
    if (app.wantId !== t.id) await app.loadTrack(t.id, true)
    await app.settled()
    if (app.def?.id === t.id) app.startPreview()
  },
  async stopPreview() {
    // keep whatever track is behind the menu; only load one if there is none
    if (!app.def) await app.loadTrack(DEFAULT_TRACK, true)
    await app.settled()
    app.showGrid()
  },
  carView(on) { app.turntable = on },
  startCup(cup, difficulty) {
    run = { cup, round: 0, track: cup.races[0]!, laps: 3, difficulty, totals: new Map(), lineup: pickLineup() }
    void beginRace()
  },
  startTrack(t, laps, difficulty, trial) {
    run = { cup: null, round: 0, track: t.id, laps, difficulty, totals: new Map(), trial, lineup: pickLineup() }
    void beginRace()
  },
  startTour() { location.href = `${location.pathname}?tour` },
})

// ── Paint ──
function drawPaints(): void {
  const box = $('paint-picker'), current = savedPaint()
  box.innerHTML = ''
  for (const p of PAINTS) {
    const open = paintUnlocked(p)
    const b = document.createElement('button')
    b.className = 'paint-btn'
    b.style.setProperty('--paint', `#${p.hex.toString(16).padStart(6, '0')}`)
    b.setAttribute('role', 'radio')
    b.setAttribute('aria-checked', String(p.id === current.id))
    const need = KART_GOALS.find((c) => c.id === p.unlock)
    b.setAttribute('aria-label', open ? p.name : `${p.name}, locked`)
    b.title = open ? p.name : `Locked: ${need?.label ?? ''}`
    b.disabled = !open
    b.addEventListener('click', () => { savePaint(p.id); app.setPaint(p.hex); drawPaints() })
    box.append(b)
  }
}
drawPaints()

// ── Settings ──
const QUALITY_NOTES = {
  low: 'Lower resolution, less grass, no glow. Smoothest on weak laptops.',
  medium: 'Full lighting with sharp shadows. Best for most laptops.',
  high: 'Adds soft corner shading, sharper shadows, hills shading the road and more grass. Needs a graphics card.',
  ultra: 'Everything on, drawn further off and kept sharp. For strong graphics cards.',
}
let settings: Settings = loadSettings()
const settingsEl = $('settings')
const volumeSlider = $('volume-slider') as HTMLInputElement
const volumeValue = $('volume-value')
const groups = Array.from(settingsEl.querySelectorAll('.seg-group')) as HTMLElement[]
function renderSettings(): void {
  for (const g of groups) {
    const key = g.dataset['setting'] as keyof Settings
    for (const b of Array.from(g.querySelectorAll('button'))) b.setAttribute('aria-pressed', String(b.dataset['value'] === String(settings[key])))
  }
  volumeSlider.value = String(Math.round(settings.volume * 100))
  volumeValue.textContent = `${Math.round(settings.volume * 100)}%`
  const tier = app.qualityTier(settings)
  $('quality-note').textContent = (settings.quality === 'auto' ? `Auto picked ${tier.toUpperCase()} for this device. ` : '') + QUALITY_NOTES[tier]
}
function update(patch: Partial<Settings>): void {
  settings = { ...settings, ...patch }
  saveSettings(settings)
  app.applySettings(settings)
  renderSettings()
}
for (const g of groups) {
  const key = g.dataset['setting'] as keyof Settings
  g.addEventListener('click', (e) => {
    const b = (e.target as HTMLElement).closest('button')
    if (!b) return
    const raw = b.dataset['value']!
    update({ [key]: key === 'motionBlur' ? raw === 'true' : raw } as Partial<Settings>)
  })
}
volumeSlider.addEventListener('input', () => update({ volume: Number(volumeSlider.value) / 100 }))
$('settings-reset').addEventListener('click', () => update({ ...DEFAULT_SETTINGS }))
let pausedForSettings = false
function openSettings(): void {
  renderSettings()
  settingsEl.classList.remove('hidden')
  pausedForSettings = app.phase === 'racing' || app.phase === 'countdown'
  if (pausedForSettings) app.setPaused(true)
}
function closeSettings(): void {
  settingsEl.classList.add('hidden')
  // opened from the pause menu: back to it, still paused
  if (!pauseEl.classList.contains('hidden')) { ($('pause-settings') as HTMLButtonElement).focus(); return }
  if (pausedForSettings) app.setPaused(false)
  pausedForSettings = false
}

// ── the pause menu: Esc in a race ──
const pauseEl = $('pause')
function openPause(): void {
  if (!run || !(app.phase === 'racing' || app.phase === 'countdown')) return
  app.setPaused(true)
  pausedForSettings = true
  const cup = run.cup
  $('pause-kicker').textContent = cup ? `${cup.name}  ·  Race ${run.round + 1} of ${cup.races.length}` : run.trial ? 'Time trial' : 'Single race'
  $('pause-title').textContent = trackById(run.track).name
  // a cup is raced through: no restarts there
  $('pause-restart').classList.toggle('hidden', !!cup)
  pauseEl.classList.remove('hidden')
  ;($('pause-resume') as HTMLButtonElement).focus()
}
function closePause(): void {
  pauseEl.classList.add('hidden')
  settingsEl.classList.add('hidden')
  app.setPaused(false)
  pausedForSettings = false
}
$('pause-resume').addEventListener('click', closePause)
// leaving the tab pauses the race, the same as the pause button
document.addEventListener('visibilitychange', () => { if (document.hidden && pauseEl.classList.contains('hidden')) openPause() })
$('pause-settings').addEventListener('click', openSettings)
$('pause-restart').addEventListener('click', () => { closePause(); void beginRace() })
$('pause-exit').addEventListener('click', askQuit)
pauseEl.addEventListener('keydown', (e) => {
  if (e.key !== 'ArrowDown' && e.key !== 'ArrowUp') return
  e.preventDefault()
  const list = Array.from(pauseEl.querySelectorAll<HTMLButtonElement>('.menu-item')).filter((b) => !b.classList.contains('hidden'))
  const at = list.indexOf(document.activeElement as HTMLButtonElement)
  list[(at + (e.key === 'ArrowDown' ? 1 : -1) + list.length) % list.length]!.focus()
})

$('settings-open').addEventListener('click', openSettings)
$('hud-settings-btn').addEventListener('click', openPause)
$('settings-close').addEventListener('click', closeSettings)
settingsEl.addEventListener('click', (e) => { if (e.target === settingsEl) closeSettings() })
window.addEventListener('keydown', (e) => {
  if (e.key !== 'Escape') return
  if (!settingsEl.classList.contains('hidden')) closeSettings()
  else if (!pauseEl.classList.contains('hidden')) closePause()
  else if (app.phase === 'racing' || app.phase === 'countdown') openPause()
})
const muteBtn = $('mute-btn')
muteBtn.addEventListener('click', () => {
  const m = !app.audio.isMuted()
  app.audio.setMuted(m)
  muteBtn.classList.toggle('muted', m)
})
app.applySettings(settings)

// ── FPS (press F) ──
{
  const el = document.createElement('div')
  el.style.cssText = 'position:fixed;left:20px;top:64px;z-index:50;padding:4px 10px;border-radius:6px;background:rgba(6,8,18,.6);color:#fff;font:700 15px Rajdhani,sans-serif;display:none'
  document.body.append(el)
  let frames = 0, last = performance.now()
  const tick = (now: number) => {
    frames++
    if (now - last >= 500) { el.textContent = `${Math.round(frames * 1000 / (now - last))} FPS`; frames = 0; last = now }
    requestAnimationFrame(tick)
  }
  requestAnimationFrame(tick)
  window.addEventListener('keydown', (e) => { if (e.code === 'KeyF') el.style.display = el.style.display === 'none' ? 'block' : 'none' })
}

// first screen: the title's live track (the lobby has already started loading it); Cosmos Bay only as a fallback
void app.setCar(savedCar()).then(() => app.settled()).then(() => (app.def ? undefined : app.loadTrack(DEFAULT_TRACK)))
resumeCupAfterTour()
void CUPS


// ── dev only: test helpers on window (__look, __race, __clear) ──
if (import.meta.env.DEV) void import('./devtools').then((m) => m.install(app))
