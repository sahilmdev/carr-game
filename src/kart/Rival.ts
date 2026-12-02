import * as THREE from 'three'
import type { InputState } from '../engine/Input'
import type { Racer } from './Racer'
import type { Circuit } from './Circuit'
import type { Hit } from './World'

/** How a driver races, beyond raw pace: see Rival.drive and Items.think. */
export type Style = 'aggressive' | 'drifter' | 'defender' | 'shortcut' | 'topspeed' | 'precise' | 'bully' | 'erratic' | 'saver' | 'jumper' | 'rookie' | 'veteran'

export interface Driver {
  name: string
  /** Fraction of a perfect run they can manage (0.85-1). */
  pace: number
  /** Chance per bend of getting it wrong. */
  mistakes: number
  /** How close to the road edge they dare go (0-1); also how keen on shortcuts. */
  bold: number
  color: number
  car: string
  /** A second colour and where it goes. */
  trim?: { color: number; pattern: 'stripes' | 'lower' | 'trim'; matte?: boolean }
  style?: Style
  /** Tracks that suit them: a little quicker there. */
  home?: string[]
}

/**
 * The twelve drivers on the circuit. Each race five of them line up (the
 * same five all through a cup), so you don't meet the same cars every time.
 */
export const ROSTER: Driver[] = [
  { name: 'Vex Calloway', pace: 0.975, mistakes: 0.1, bold: 0.7, color: 0x1a1a1e, trim: { color: 0xd8101c, pattern: 'stripes', matte: true }, car: 'stiletto', style: 'aggressive', home: ['neon', 'dam', 'cranes'] },
  { name: 'Juno Blaze', pace: 0.97, mistakes: 0.12, bold: 0.75, color: 0xff7a1f, car: 'cheetah', style: 'drifter', home: ['blossom', 'bobsleigh', 'volcano'] },
  { name: 'Rook Hartmann', pace: 0.965, mistakes: 0.05, bold: 0.3, color: 0x5a6068, car: 'patriot', style: 'defender', home: ['storm', 'galleon', 'deep'] },
  { name: 'Kiko Nova', pace: 0.955, mistakes: 0.15, bold: 0.95, color: 0xff6ec7, car: 'rotor', style: 'shortcut', home: ['mars', 'bay'] },
  { name: 'Talon Reyes', pace: 0.965, mistakes: 0.08, bold: 0.45, color: 0x0f6b3a, car: 'goblin', style: 'topspeed', home: ['desert', 'solar', 'dam'] },
  { name: 'Mira Volt', pace: 0.98, mistakes: 0.02, bold: 0.5, color: 0x1e8bff, car: 'aurora', style: 'precise', home: ['clock', 'cranes', 'neon'] },
  { name: 'Brakk Stone', pace: 0.955, mistakes: 0.12, bold: 0.6, color: 0x8a4a22, car: 'mohawk', style: 'bully', home: ['volcano', 'manor', 'mars'] },
  { name: 'Pixel Park', pace: 0.96, mistakes: 0.18, bold: 0.6, color: 0xc8f02a, car: 'rotor', style: 'erratic', home: ['jungle', 'beanstalk'] },
  { name: 'Sable Noir', pace: 0.97, mistakes: 0.06, bold: 0.45, color: 0x5a1f9a, car: 'stiletto', style: 'saver', home: ['manor', 'galleon', 'deep'] },
  { name: 'Orbit Jones', pace: 0.96, mistakes: 0.1, bold: 0.6, color: 0xb4bcc4, trim: { color: 0x10a8a0, pattern: 'lower' }, car: 'cheetah', style: 'jumper', home: ['sky', 'beanstalk', 'bay'] },
  { name: 'Fizz Malone', pace: 0.93, mistakes: 0.25, bold: 0.55, color: 0xe0182e, car: 'mohawk', style: 'rookie', home: ['jungle', 'bobsleigh'] },
  { name: 'Captain Drift', pace: 0.96, mistakes: 0.04, bold: 0.4, color: 0xf2f0ea, trim: { color: 0xc8921a, pattern: 'trim' }, car: 'patriot', style: 'veteran', home: ['storm', 'blossom', 'desert'] },
]

const RECENT_KEY = 'nc-recent-rivals'
/**
 * Five drivers for a race or a cup: drivers you did not just race are picked
 * first, so the field changes from one race to the next.
 */
export function pickLineup(n = 5, rand: () => number = Math.random): string[] {
  let recent: string[] = []
  try { recent = JSON.parse(localStorage.getItem(RECENT_KEY) ?? '[]') as string[] } catch { /* storage blocked */ }
  const shuffled = ROSTER.map((d) => d.name).sort(() => rand() - 0.5)
  const fresh = shuffled.filter((x) => !recent.includes(x)), stale = shuffled.filter((x) => recent.includes(x))
  // five different car models (one may match yours)
  const out: string[] = [], used = new Set<string>()
  for (const name of [...fresh, ...stale]) {
    const car = ROSTER.find((d) => d.name === name)!.car
    if (out.length < n && !used.has(car)) { used.add(car); out.push(name) }
  }
  try { localStorage.setItem(RECENT_KEY, JSON.stringify(out)) } catch { /* storage blocked */ }
  return out
}

/** The drivers for these names (a fresh pick when there are none). */
export function lineupDrivers(names: string[] | null): Driver[] {
  const list = (names ?? pickLineup()).map((n) => ROSTER.find((d) => d.name === n)).filter((d): d is Driver => !!d)
  return list.length ? list : ROSTER.slice(0, 5)
}

const probe: Hit = { nx: 0, nz: 0, depth: 0 }
const LANES = [0, 3.5, -3.5, 6, -6]

export type Difficulty = 'easy' | 'medium' | 'hard'
// how much of the road's safe speed a driver uses: the player found medium far too slow
const LEVEL: Record<Difficulty, number> = { easy: 0.88, medium: 0.97, hard: 1.06 }
// how hard a rival behind you pushes to catch up: cornering (band) and extra top speed (boost)
const CATCH: Record<Difficulty, { band: number; boost: number }> = {
  easy: { band: 0.05, boost: 0.05 },
  medium: { band: 0.1, boost: 0.11 },
  hard: { band: 0.15, boost: 0.18 },
}

/** A simulated driver: presses the same pedals the player does. */
export class Rival {
  private lane: number
  private laneTo: number
  private laneTimer = 0
  /** Running wide: seconds left, and which way. */
  private error = 0
  private errorDir = 0
  private nextBend = 0
  private inBend = false
  private reversing = 0
  private scanT = 0
  /** Something across the whole road ahead: wait for it. */
  private hold = 0
  /** Share of the road's safe speed this driver uses (set by difficulty). */
  level: number
  private readonly catch_: { band: number; boost: number }
  input: InputState = { accelerate: true, brake: false, left: false, right: false, nitro: false }
  /** Driving off the road on purpose (a bold cut across a corner). */
  mistakesMade = 0
  /** The branch this driver means to take at the next fork, if any. */
  private route: Circuit | null = null
  private routeFor: Circuit | null = null
  /** A shortcut it just fell off: skipped once. */
  private burnt: Circuit | null = null
  private fallsSeen = 0
  /** Wants an item: lines up on a crystal ahead. */
  wantItem = true
  /** The player, for the drivers who race you personally (block, bump). */
  player: Racer | null = null
  /** Form on the day: an erratic driver's pace changes lap to lap. */
  private form = 1
  private formLap = -1
  /** A rookie who has just been hit fights back: seconds left. */
  private fight = 0
  private hitsSeen = 0
  /** This track suits them. */
  private home = false

  constructor(readonly racer: Racer, readonly d: Driver, difficulty: Difficulty, private readonly rand: () => number) {
    this.level = LEVEL[difficulty]
    this.catch_ = CATCH[difficulty]
    this.lane = (rand() - 0.5) * 8
    this.laneTo = this.lane
    racer.itemStyle = d.style === 'aggressive' ? 'quick' : d.style === 'saver' ? 'save' : null
  }

  /** Set the track: home-track pace, and the track's own rival pace. */
  onTrack(id: string, pace = 1): void { this.home = !!this.d.home?.includes(id); this.trackPace = pace }
  private trackPace = 1

  /** Where the player is from here, if on the same road: (across, metres ahead). */
  private playerNear(): [number, number] | null {
    const pl = this.player, r = this.racer
    if (!pl || pl.rescue > 0 || pl.path !== r.path) return null
    const p = r.path.samples[r.pi]!, rt = r.path.rights[r.pi]!, t = r.path.tangents[r.pi]!
    const q = pl.car.position, dx = q.x - p.x, dz = q.z - p.z
    return [dx * rt.x + dz * rt.z, dx * t.x + dz * t.z]
  }

  /** Look down the road for anything solid, and pick a lane round it. */
  private scan(dt: number): void {
    this.scanT -= dt
    if (this.scanT > 0) return
    this.scanT = 0.12
    const r = this.racer, w = r.world, y = r.car.position.y + 0.6
    const speed = Math.abs(r.car.getSpeed())
    // riding a moving deck (a train): stay on it, straight down the middle
    if (r.platform) { this.laneTo = 0; return }
    const clear = (lane: number): boolean => {
      for (const ahead of [8, 15, 24, 34 + speed * 0.3]) {
        const [c, i] = r.ahead(Math.round(ahead / 2), this.route), p = c.samples[i]!, rt = c.rights[i]!
        if (c.gap[i]) continue
        const x = p.x + rt.x * lane, z = p.z + rt.z * lane
        // a deck you can drive onto (the ramp at the back of a train) isn't in the way
        if (w.platforms.length && w.platformAt(x, z, y, 8)) return true
        if (w.collide(x, z, y, 2.3, probe)) return false
      }
      return true
    }
    // a rideable deck dead ahead: line up on it
    if (w.platforms.length) {
      for (const at of [6, 14, 24, 36, 50]) {
        const [c, i] = r.ahead(Math.round(at / 2), this.route), p = c.samples[i]!
        if (!w.platformAt(p.x, p.z, y, 8)) continue
        this.laneTo = 0
        this.lane += (0 - this.lane) * (at < 25 ? 0.7 : 0.35)
        this.laneTimer = 2
        break
      }
    }
    const blockedNear = (): boolean => {
      const [c, i] = r.ahead(Math.round((8 + speed * 0.25) / 2), this.route), p = c.samples[i]!, rt = c.rights[i]!
      return w.collide(p.x + rt.x * this.lane, p.z + rt.z * this.lane, y, 2.3, probe)
    }
    if (clear(this.lane)) return
    const half = r.path.widths[r.pi]! / 2 - 2.2
    for (const off of LANES) {
      const lane = Math.max(-half, Math.min(half, this.lane + off))
      if (clear(lane)) {
        this.laneTo = lane
        this.lane += (lane - this.lane) * 0.5
        this.laneTimer = 1.4
        return
      }
    }
    // nothing clear: only stop and wait if the blocker is close (a far one,
    // a rolling snowball, has usually moved on by the time you get there)
    if (!blockedNear()) return
    this.hold = 0.3
    r.waiting = 1
  }

  drive(dt: number, leaderGap: number): void {
    const r = this.racer, car = r.car, main = r.circuit, N = main.count
    r.auto = true
    const speed = car.getSpeed(), p = car.position

    // fell off a shortcut: take the long way round next time
    if (r.falls > this.fallsSeen) {
      this.fallsSeen = r.falls
      if (this.route) { this.routeFor = this.route; this.route = null }
    }
    // the way it meant to take has shut while it was driving up: stay on the main road
    if (this.route?.shut && r.path === main) this.route = null
    // a fork coming: decide once which way to go
    for (const b of main.branches) {
      const d = (b.join!.from - r.s + N) % N
      if (r.path === main && d > 4 && d < 110 && this.routeFor !== b) {
        this.routeFor = b
        // two ways leaving the same fork: the way already picked there stands
        if (this.route && this.route !== b && this.route.join?.from === b.join!.from) continue
        // a shut branch (odds 0) stays shut whoever is driving
        const odds = b.join!.odds <= 0 || this.burnt === b ? 0 : Math.min(0.95, Math.max(0.05, b.join!.odds + (this.d.bold - 0.5) * 0.3))
        if (this.burnt === b) this.burnt = null
        // a branch with a jump only a boost clears: only with nitro in hand
        const needsBoost = !b.bridged && b.gap.some((g) => g) && !r.world.vines.some((v) => b.near(v.x, v.z)) && !r.world.zones.some((z) => !!z.lift && !!b.near(z.x, z.z))
        this.route = this.rand() < odds && (!needsBoost || car.nitro > 0.4) ? b : null
      }
      // well past this fork (or not yet near it): decide afresh next time round
      if (d >= 160 && d <= N - 120 && this.routeFor === b && r.path === main) {
        this.routeFor = null
        if (this.route === b) this.route = null
      }
    }

    // (inside a tube the line is round the wall: none of the road's edge rules apply)
    const tubed = !!r.path.tube[r.pi]
    // wander across the road, so no two laps or two drivers match
    this.laneTimer -= dt
    if (this.laneTimer <= 0) {
      this.laneTimer = 1.5 + this.rand() * 3
      const half = r.path.widths[r.pi]! / 2 - 2.2
      this.laneTo = (this.rand() - 0.5) * 2 * half * (0.45 + this.d.bold * 0.55)
    }
    if (r.lineHint !== null) {
      const half = r.path.widths[r.pi]! / 2 - 2.2
      this.laneTo = Math.max(-half, Math.min(half, r.lineHint))
      this.laneTimer = 0.6
    }
    // a row of item crystals ahead: aim for the nearest one
    if (this.wantItem) {
      const [ic, ii] = r.ahead(18, this.route)
      for (const at of ic.items) {
        const d = ii - at
        if (d >= 0 && d < 12) {
          const step = 5, half = ic.widths[at]! / 2 - 2.5
          this.laneTo = Math.max(-half, Math.min(half, Math.round(this.lane / step) * step))
        }
      }
    }
    this.lane += (this.laneTo - this.lane) * Math.min(1, dt * (r.lineHint !== null && !tubed ? 3.2 : 1.3))
    // line up square for a jump
    // at a fork, keep to the middle of the chosen road until it's clear of the other
    for (const b of main.branches) {
      const d = (b.join!.from - r.s + N) % N
      if (r.path === main && (d < 70 || d > N - 40)) this.laneTo = 0
    }
    if (r.path !== main && r.pi < 40) this.laneTo = 0
    let jump = false
    for (let k = 8; k <= 70 && !jump; k += 6) { const [gc, gi] = r.ahead(k, this.route); jump = gc.gap[gi]! }
    if (jump) this.laneTo = 0

    // a wall panel coming up: the bold ones line up along it to ride it
    for (const wr of r.world.wallRides) {
      const ahead = wr.i0 - r.pi
      if (r.path !== wr.c || ahead < 2 || ahead > 40 || this.d.bold < 0.45) continue
      const half = r.path.widths[r.pi]! / 2
      this.laneTo = wr.side * (half - 1.6)
      this.lane += (this.laneTo - this.lane) * Math.min(1, dt * 2)
      this.laneTimer = 2
    }
    // racing you personally: the defender sits in your lane when you are right
    // behind; the bully and the aggressive one go for you when you are alongside
    const st = this.d.style
    const near = st === 'defender' || st === 'bully' || st === 'aggressive' ? this.playerNear() : null
    if (near && !jump) {
      const [lat, ahead] = near, half = r.path.widths[r.pi]! / 2 - 2.4
      const target = Math.max(-half, Math.min(half, lat))
      if (st === 'defender' && ahead < -3 && ahead > -26) { this.laneTo = target; this.laneTimer = 0.6 }
      else if (st !== 'defender' && Math.abs(ahead) < (st === 'bully' ? 9 : 6)) { this.laneTo = target; this.laneTimer = 0.5 }
    }
    this.scan(dt)

    // a bend coming: maybe get it wrong
    const look = Math.round(8 + Math.abs(speed) * 0.3)
    const [c, ai] = r.ahead(look, this.route)
    const bend = c.safe[ai]! < 58
    // an open edge over a drop is where nerves show: a mistake there can mean a fall
    // (checked where the car is as well as where it's looking: on an open roof
    // with a railed deck ahead, a mistake used to run it wide off the roof)
    const here = r.path, hi = r.pi
    const openL = (c.raised[ai] && !c.gap[ai] && !c.railL[ai]) || (here.raised[hi] && !here.gap[hi] && !here.railL[hi])
    const openR = (c.raised[ai] && !c.gap[ai] && !c.railR[ai]) || (here.raised[hi] && !here.gap[hi] && !here.railR[hi])
    const openW = Math.min(c.widths[ai]!, here.widths[hi]!)
    const exposed = openL || openR
    const risky = bend || !!exposed
    if (risky && !jump && !this.inBend && this.rand() < this.d.mistakes * (1.6 - this.level) * (exposed ? 2.2 : 1)) {
      this.error = 1.1 + this.rand() * 1.4
      // run wide: towards the outside of the bend, or off the open side
      const t0 = r.path.tangents[r.pi]!, t1 = c.tangents[ai]!
      this.errorDir = exposed ? (openR ? 1 : -1) : t0.x * t1.z - t0.z * t1.x > 0 ? -1 : 1
      this.mistakesMade++
    }
    this.inBend = risky
    this.error = Math.max(0, this.error - dt)

    // a mistake over an open drop is a wobble out to the edge, not a dive off it;
    // in an ordinary bend it's running wide onto the verge
    const wide = exposed ? openW / 2 - 1.6 : c.widths[ai]! / 2 + 7
    let lane = this.lane + (this.error > 0 ? this.errorDir * wide : 0)
    if (exposed) lane = Math.max(-(openW / 2 - 1.2), Math.min(openW / 2 - 1.2, lane))
    // on a narrow deck with an open side, hold the middle
    if (exposed && !this.error) {
      const room = Math.max(0, openW / 2 - 3.2)
      lane = Math.max(openL ? -room : -1e3, Math.min(openR ? room : 1e3, lane))
    }
    // a proper line through a bend: a little to the inside, not wherever the
    // wander happened to leave it (and never scraping along an edge or rail)
    const half = c.widths[ai]! / 2
    if (!this.error) {
      if (bend && !jump && (r.lineHint === null || tubed)) {
        const t0 = r.path.tangents[r.pi]!, t1 = c.tangents[ai]!
        const inside = t0.x * t1.z - t0.z * t1.x > 0 ? 1 : -1
        lane = lane * 0.4 + inside * half * 0.3 * 0.6
      }
      lane = THREE.MathUtils.clamp(lane, -(half - 2.4), half - 2.4)
    }
    // the road where it is and where it is heading may be narrower than the one it is reading
    const mid = r.ahead(Math.round(5 + Math.abs(speed) * 0.13), this.route)
    const tight = Math.min(here.widths[hi]! + 4, mid[0].widths[mid[1]]!) / 2 - 2.4
    if (!tubed && (!this.error || exposed)) lane = THREE.MathUtils.clamp(lane, -Math.max(0, tight), Math.max(0, tight))
    // sliding out over an open edge, or along a rail: come back to the middle, and ease off
    let save = false
    if (!tubed && !r.air && !jump && here === mid[0] && here.widths[hi]! < 40) {
      const s0 = here.samples[hi]!, r0 = here.rights[hi]!, off = (p.x - s0.x) * r0.x + (p.z - s0.z) * r0.z
      const out = off + (-Math.sin(car.heading) * r0.x - Math.cos(car.heading) * r0.z) * speed * 0.4
      const lim = here.widths[hi]! / 2 - 1.2, side = Math.sign(out)
      const open = here.raised[hi] && !here.gap[hi] && !(side > 0 ? here.railR[hi] : here.railL[hi])
      if (open && Math.abs(out) > lim && Math.abs(off) > lim - 2.2 && side === Math.sign(off)) { lane = -side * Math.max(0, tight) * 0.5; save = true }
    }
    // steer for a point close ahead (the bend-reading look is far ahead): aiming
    // that far cut every tight bend and dragged the car along the inside rail
    // (over a jump and in the air it still aims far down the road, at the landing)
    const [sc, si] = r.air || jump ? [c, ai] as const : r.ahead(Math.round(5 + Math.abs(speed) * 0.13), this.route)
    const t = sc.samples[si]!, rt = sc.rights[si]!
    const tx = t.x + rt.x * lane - p.x, tz = t.z + rt.z * lane - p.z
    let turn = Math.atan2(-tx, -tz) - car.heading
    while (turn > Math.PI) turn -= Math.PI * 2
    while (turn < -Math.PI) turn += Math.PI * 2

    // stuck against something: back out, then carry on
    if (Math.abs(speed) < 2 && !r.air && r.rescue <= 0) this.reversing += dt
    else if (this.reversing < 1) this.reversing = 0
    if (this.reversing > 1) {
      this.reversing += dt
      if (this.reversing > 2.3) this.reversing = 0
      this.input = { accelerate: false, brake: true, left: turn < 0, right: turn > 0, nitro: false }
      return
    }

    // how fast this driver dares go, with a little help or hindrance so the
    // pack stays close to the player
    // leaderGap > 0: the player is ahead by that many metres. Behind, a rival
    // pushes harder in the bends and gets a little extra top speed (how much
    // depends on the difficulty); far ahead of the player it eases off a touch.
    const band = THREE.MathUtils.clamp(leaderGap / 180, -0.05, this.catch_.band)
    // form: an erratic driver has good laps and bad; a rookie fights back hard
    // for a few seconds after being hit; everyone is a touch quicker at home
    if (st === 'erratic' && r.lap !== this.formLap) { this.formLap = r.lap; this.form = 0.95 + this.rand() * 0.09 }
    if (r.hits > this.hitsSeen) { this.hitsSeen = r.hits; if (st === 'rookie') this.fight = 6 }
    this.fight = Math.max(0, this.fight - dt)
    const style = this.trackPace * this.form * (this.home ? 1.025 : 1) * (this.fight > 0 ? 1.06 : 1) * (st === 'topspeed' && bend ? 0.975 : 1)
    const pace = this.d.pace * this.level * (1 + band) * style
    // (the veteran neither runs away nor drops back much: less of the rubber band)
    const vet = st === 'veteran' ? 0.5 : 1
    car.catchUp = (1 + THREE.MathUtils.clamp(leaderGap / 500, -0.03, this.catch_.boost) * vet)
      // top-speed hunters pull on the straights; jump specialists carry more into the air
      * (st === 'topspeed' && !bend ? 1.04 : 1) * (st === 'jumper' && (jump || r.air) ? 1.06 : 1)
    // a jump coming: everything it's got, or it falls short
    // (but a real bend on the way to it still needs braking for)
    const bendLimit = Math.min(90, Math.sqrt(25 / Math.max(Math.abs(c.bends[ai]!), 0.0015)))
    const sharp = bendLimit < 62
    // in a closed tube the walls carry you round the bend: no need to brake for it
    const inTube = !!r.path.tube[r.pi] && !!c.tube[ai]
    const target = (jump && !sharp) || inTube ? (inTube ? car.topSpeed * 1.1 * pace : 1e9) : Math.min(car.topSpeed * 1.1, (jump ? bendLimit : c.safe[ai]!) * (0.9 + 0.12 * this.d.bold) * pace)
    const over = speed - target
    this.hold = Math.max(0, this.hold - dt)
    // rivals rarely drift long enough to earn much: a slow trickle so they boost
    // a few times a lap, like the player does
    car.nitro = Math.min(1, car.nitro + dt / (st === 'drifter' ? 17 : 26))
    // a long clear straight ahead (no tight bend for a good way): burn it
    let clear = !bend && Math.abs(turn) < 0.15
    for (let k = 20; k <= 60 && clear; k += 20) { const [sc, si] = r.ahead(k, this.route); clear = sc.safe[si]! > 70 }
    this.input = {
      accelerate: over < 0 && !save && this.hold <= 0,
      brake: over > 6 || (save && speed > 58) || (this.hold > 0 && speed > 6),
      left: turn > 0.035,
      right: turn < -0.035,
      nitro: (car.nitro > 0.3 && over < -2 && clear) || (jump && car.nitro > 0.1),
    }
  }
}
