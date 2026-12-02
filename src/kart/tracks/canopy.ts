import * as THREE from 'three'
import { canvasTexture, fbm2, smooth, softDot, trs } from '../../game/biomes/kit'
import { Mesher, place, surface } from '../art/arch'
import { forest } from '../art/foliage'
import { mountainRing } from '../art/terrain'
import type { BuildKit, FrameInfo, TrackDef, TrackPoint } from '../types'
import type { Racer } from '../Racer'
import type { Circuit } from '../Circuit'
import type { Solid } from '../World'
import { arrows, gantry, glow, mist, puddleMaterial, roadWater } from './parts'

/*
 * Canopy Swing: a city of stone temples standing out of the clouds at gold
 * sunset, and it moves. From the sunken court, over the turning bridge's two
 * roads, up round the great pyramid (or up its steps in three leaps), along
 * the broken aqueduct, over the gorge on the long rope bridge (or the swing),
 * through the halls of sliding walls, under the great bell and out through
 * the waterfall home.
 *
 * Temple Turns: glowing plates on the hard lines. Drive over one and the
 * temple moves three seconds later: A turns the bridge to the high road or
 * away, B slides the hall's walls across to the other lanes, C drops the
 * rope over the gorge or draws it up. Hit it again and it goes back.
 * Let go of the rope at the top of its drive and you're thrown.
 *
 * Lap 2: stone balls roll down the pyramid's road. Last lap: the temple sinks
 * into the cloud, and the sun stair opens over the top with a last swing.
 */
const R = { raised: true, rail: 'LR' } as const
const POINTS: TrackPoint[] = [
  // 0: the sunken court
  [0, 20, 0, { ...R, w: 22 }],
  [108, 20, 0, { ...R, w: 20, pad: 0 }],
  [200, 20, -8, { ...R, items: true }],
  // 3: the turning bridge: the high road leaves
  [296, 18, -18, { ...R, w: 20 }],
  [392, 12, 26, R],
  [480, 11, 104, { ...R, pad: 0 }],
  // 6: the high road rejoins
  [548, 16, 188, R],
  // 7: the great pyramid: round by the ramp (its steps leave)
  [600, 20, 268, { ...R, w: 22, items: true }],
  [692, 27, 318, R],
  [716, 34, 406, R],
  [684, 41, 488, R],
  // 11: the steps rejoin; the aqueduct
  [606, 46, 534, { ...R, w: 20 }],
  [508, 46, 556, { ...R, w: 14, items: true }],
  [400, 46, 562, { raised: true, rail: 'L', w: 14 }],
  [292, 46, 552, { raised: true, rail: 'R', w: 14, pad: 0 }],
  // 15: the gorge (the swing leaves)
  [200, 45, 540, { ...R, w: 20 }],
  [112, 43, 566, { ...R, deck: 'wood', w: 13 }],
  [16, 40, 558, { ...R, deck: 'wood', w: 13, items: true }],
  [-72, 39, 490, { ...R, deck: 'wood', w: 13 }],
  [-118, 40, 396, { ...R, deck: 'wood', w: 13 }],
  // 20: the swing rejoins; the halls
  [-146, 42, 300, { ...R, w: 22 }],
  [-182, 42, 210, { ...R, w: 34, items: true }],
  [-204, 42, 120, { ...R, w: 34 }],
  [-212, 42, 30, { ...R, w: 30 }],
  // 24: the bell tower
  [-238, 41, -62, { ...R, w: 20 }],
  // 25: the sun stair leaves on the last lap
  [-302, 39, -136, { ...R, w: 20, pad: 0 }],
  [-380, 37, -164, R],
  [-452, 34, -116, R],
  // 28: out through the waterfall, and down
  [-452, 30, -30, { ...R, items: true }],
  [-380, 26, 14, R],
  [-276, 22, 6, { ...R, pad: 0 }],
  [-130, 20, 0, R],
]
const PYR = { x: 634, z: 396 }

export const canopy: TrackDef = {
  id: 'canopy',
  biome: 'tropical',
  roadside: { skip: true },
  name: 'Canopy Swing',
  news: ['THE TRAPS WAKE', 'THE TEMPLE SINKS - THE SUN STAIR IS OPEN'],
  ambience: 'coast',
  width: 18,
  bank: 2.4,
  accent: 0xf0b050,
  booms: false,
  sea: -30,
  rails: 'none',
  piers: 'none',
  groundBelow: -20,
  road: { lines: 'plain', kerb: false, grime: 0x8a7a50, tone: 0xffe2b8, lift: 0.75, edgeLine: 0xf0d8a0 },
  terrain: { layers: ['grass', 'forest_floor', 'rock_pitted_mossy', 'aerial_sand'], tile: [24, 12, 20, 20], tints: [0x5a8a3a, 0x6a8040, 0xa89c78, 0xa0a860] },
  look: {
    tod: 'sunset', fog: [0.96, 0.74, 0.56], fogDensity: 0.00042, fogBase: 0, fogFall: 0.012, sunGlow: 1,
    exposure: 1.08, sun: 1.5, hemi: 1.15, bloom: 0.34, shafts: 0.5, grade: [1.14, 1.08, 0.01, 0.004, 0, 1.07, 1.0, 0.92, 0.3],
  },
  intro: [
    { a: [470, 90, 250], b: [560, 60, 260], la: [634, 50, 396], lb: [634, 60, 420] },
    { a: [60, 70, 620], b: [-40, 56, 580], la: [100, 40, 480], lb: [20, 40, 420] },
    { a: [-120, 70, -20], b: [-170, 54, -60], la: [-230, 46, -40], lb: [-300, 42, -120] },
  ],
  points: POINTS,
  branches: [
    {
      name: 'High road', from: 3, to: 6, odds: 0,
      points: [
        [344, 21, -46, { ...R, w: 14 }],
        [388, 25, -56, { ...R, w: 14 }],
        [418, 26, -40, { raised: true, gap: true, w: 14 }],
        [446, 26, -14, { raised: true, gap: true, w: 14 }],
        [472, 26, 14, { ...R, w: 14, pad: 0 }],
        [528, 24, 92, { ...R, w: 14 }],
      ],
    },
    {
      name: 'Pyramid steps', from: 7, to: 11, odds: 0.4,
      points: [
        [622, 25, 300, { raised: true, rail: 'LR', w: 15, pad: 0 }],
        [627, 33.4, 326, { raised: true, rail: 'LR', w: 15 }],
        [628, 32, 340, { raised: true, gap: true, w: 15 }],
        [629, 31, 354, { raised: true, rail: 'LR', w: 18 }],
        [630, 40.6, 380, { raised: true, rail: 'LR', w: 15 }],
        [630, 39.4, 393, { raised: true, gap: true, w: 15 }],
        [630, 38.4, 407, { raised: true, rail: 'LR', w: 18 }],
        [628, 47.6, 434, { raised: true, rail: 'LR', w: 15, pad: 0 }],
        [626, 46.6, 448, { raised: true, gap: true, w: 15 }],
        [624, 45.4, 462, { raised: true, rail: 'LR', w: 20 }],
        [618, 46, 500, { raised: true, rail: 'LR', w: 18 }],
      ],
    },
    {
      name: 'The swing', from: 15, to: 20, odds: 0.45,
      points: [
        [166, 45, 500, { raised: true, w: 15, pad: 0 }],
        [143, 46, 470, { raised: true, w: 15 }],
        [124, 43, 444, { raised: true, gap: true, w: 15 }],
        [103, 41, 415, { raised: true, gap: true, w: 15 }],
        [90, 40, 397, { raised: true, w: 24 }],
        [52, 40, 350, { raised: true, w: 20 }],
        [-20, 41, 312, { ...R, w: 16, pad: 0 }],
        [-90, 42, 300, { ...R, w: 16 }],
      ],
    },
    {
      name: 'Sun stair', from: 25, to: 31, odds: 0,
      points: [
        [-334, 40.5, -122, { raised: true, w: 15 }],
        [-346, 45, -84, { ...R, w: 14 }],
        [-328, 51, -48, { ...R, w: 14 }],
        [-290, 54, -30, { ...R, w: 14, pad: 0 }],
        [-249, 54, -4, { raised: true, w: 15 }],
        [-230, 50, 11, { raised: true, gap: true, w: 15 }],
        [-199, 48, 34, { raised: true, gap: true, w: 15 }],
        [-182, 47, 47, { raised: true, w: 30, rail: 'LR' }],
        [-150, 40, 52, { raised: true, w: 20, rail: 'LR' }],
        [-112, 27, 30, { ...R, w: 16 }],
        [-104, 21, 8, { ...R, w: 16 }],
      ],
    },
  ],
  ground(x, z) {
    // stumps of jungle hill standing out of the cloud
    const n = fbm2(x * 0.007 + 3, z * 0.007)
    const far = smooth(720, 1000, Math.hypot(x - 110, z - 180))
    return -62 + smooth(0.4, 0.66, n) * 56 + far * (30 + n * 60)
  },
  splat(_x, _z, _h, slope, _r, mix, tint) {
    const rock = smooth(0.6, 1.1, slope)
    mix[0] = (1 - rock) * 0.5
    mix[1] = (1 - rock) * 0.5
    mix[2] = rock
    mix[3] = 0
    tint.setRGB(1, 1, 1)
  },
  surfaceAt: () => 'grass',
  async build(k) {
    const { circuit: c, d, root } = k
    gantry(k, 'Canopy Swing', '#f0b050')
    arrows(k, 0xf0b050)
    mountainRing(root, 110, 180, { inner: 1300, outer: 3200, height: 380, base: -60, rock: 0x46583c, seed: 33 })
    masonry(k)
    const cloud = clouds(k)
    city(k)
    const bridge = turningBridge(k, c.branches[0]!)
    const walls = halls(k)
    const ropeC = rope(k, c.branches[2]!, true), ropeS = rope(k, c.branches[3]!, false)
    const balls = stoneBalls(k)
    const bell = greatBell(k)
    const fall = waterfall(k)
    const stair = sunStair(k, c.branches[3]!)
    const plates = templePlates(k, [
      { n: 2, u: 0.35, lat: -5, name: 'A', go: () => bridge.toggle() },
      { n: 12, u: 0.5, lat: 4.6, name: 'C', go: () => ropeC.toggle() },
      { n: 20, u: 0.4, lat: 7, name: 'B', go: () => walls.toggle() },
    ], () => { bridge.reset(); ropeC.reset(); walls.reset() })
    const green = (_x: number, _z: number, y: number) => y > -19
    forest(k, 'rainforest', d.spots(520, 22, 360, { clear: 18, test: green }), { scale: [0.8, 1.3], tints: [0xc8d890, 0xb8c880] })
    forest(k, 'oak', d.spots(260, 20, 300, { clear: 18, test: green }), { scale: [0.8, 1.2], tints: [0xd0d488] })
    k.onFrame((f) => {
      const last = f.totalLaps > 1 && f.lap >= f.totalLaps
      plates(f); bridge.frame(f); walls.frame(f); ropeC.frame(f); ropeS.frame(f); balls(f); bell(f); fall(f); stair(f, last); cloud(f, last)
      swings(f, k)
    })
  },
}

const tally = new Map<Racer, number>()
/** What a well-timed let-go of a rope is worth. */
function swings(f: FrameInfo, k: BuildKit): void {
  for (const o of f.racers) {
    const r = o.racer, was = tally.get(r) ?? 0
    if (r.swings < was) tally.set(r, r.swings)
    if (r.swings <= was) continue
    tally.set(r, r.swings)
    const q = r.swingQ
    if (q > 0.72) { r.car.kick(2.2); r.vy += 3; r.car.nitro = Math.min(1, r.car.nitro + 0.25); if (o.isPlayer) { k.announce('PERFECT SWING'); k.note(76, 1) } }
    else if (q > 0.35) { r.car.kick(1); if (o.isPlayer) k.announce('GOOD SWING') }
    else if (o.isPlayer) k.announce('TOO EARLY, OR TOO LATE')
  }
}

/** Parapets, and the piers the whole city stands on. */
function masonry(k: BuildKit): void {
  const { circuit: c } = k
  const m = new Mesher(), pier = new Mesher()
  const pr = { i: -1, lat: 0, y: 0 }
  for (const cc of c.all) for (let i = 0; i < cc.count - 1; i += 2) {
    if (cc.gap[i] || cc.gap[i + 1]) continue
    const p = cc.samples[i]!, r = cc.rights[i]!, t = cc.tangents[i]!, yaw = Math.atan2(-t.x, -t.z), wood = cc.deck[i] === 2
    for (const s of [-1, 1]) {
      if (!(s < 0 ? cc.railL[i] : cc.railR[i])) continue
      const h = cc.widths[i]! / 2 + 0.5, x = p.x + r.x * s * h, z = p.z + r.z * s * h
      if (c.all.some((o) => o !== cc && o.roadAt(x, z, p.y + 1.5, pr) && Math.abs(pr.lat) < o.widths[pr.i]! / 2 + 0.3)) continue
      const y = p.y + s * Math.tan(cc.banks[i]!) * h, pitch = Math.asin(THREE.MathUtils.clamp(t.y, -1, 1))
      if (wood) { m.box(0.2, 0.16, 4.2, x, y + 1.1, z, 0x8a6a44, yaw, 0, pitch); if (i % 4 === 0) m.box(0.24, 1.3, 0.24, x, y + 0.6, z, 0x6a5034, yaw) }
      else m.box(1, i % 8 < 4 ? 1.2 : 0.9, 4.2, x, y + 0.45, z, [0xd8c098, 0xc8b088, 0xe0cca4][(i / 2) % 3]!, yaw, 0, pitch)
    }
    if (i % 22 === 0 && !wood) {
      const h = p.y + 60
      if (!c.all.some((o) => (o.near(p.x, p.z) ?? []).some((j) => o.samples[j]!.y < p.y - 5 && Math.hypot(o.samples[j]!.x - p.x, o.samples[j]!.z - p.z) < o.widths[j]! / 2 + 8))) {
        pier.box(cc.widths[i]! * 0.5, h, 5, p.x, p.y - 1.6 - h / 2, p.z, 0xb89c74, yaw)
        pier.box(cc.widths[i]! * 0.8, 3, 7, p.x, p.y - 3, p.z, 0xcab084, yaw)
      }
    }
  }
  place(k, m, surface('stone', { rough: 0.9 }))
  place(k, pier, surface('stone', { rough: 0.9 }))
  // water running along the aqueduct's deck, and its arches
  const at = (n: number): number => c.track(POINTS[n]![0], POINTS[n]![2], 0, c.count, POINTS[n]![1])
  const a = at(12), b = at(14)
  roadWater(k, c, Math.round((a + b) / 2), Math.round(b - a), 0, 5, puddleMaterial(0x8ac8d8, 0.45))
  const arch = new Mesher()
  for (let i = a; i < b; i += 9) { const p = c.samples[i]!, t = c.tangents[i]!; arch.add(new THREE.TorusGeometry(8, 1.6, 6, 14, Math.PI), trs(p.x, p.y - 11, p.z, Math.atan2(t.x, t.z) + Math.PI / 2), 0xc0a67c) }
  place(k, arch, surface('stone'))
}

/** The sea of cloud the city stands in: it rises to the court on the last lap. */
function clouds(k: BuildKit): (f: FrameInfo, last: boolean) => void {
  const tex = canvasTexture(512, 512, (g, W, H) => {
    g.fillStyle = '#f4dcd4'; g.fillRect(0, 0, W, H)
    for (let q = 0; q < 260; q++) {
      const x = Math.random() * W, y = Math.random() * H, r = 18 + Math.random() * 60
      const gr = g.createRadialGradient(x, y, 0, x, y, r), c = q % 3 ? '255,250,246' : '206,150,160'
      gr.addColorStop(0, `rgba(${c},0.4)`); gr.addColorStop(1, `rgba(${c},0)`)
      g.fillStyle = gr
      for (const [ox, oy] of [[0, 0], [W, 0], [-W, 0], [0, H], [0, -H]]) { g.setTransform(1, 0, 0, 1, ox!, oy!); g.fillRect(x - r, y - r, r * 2, r * 2) }
    }
    g.setTransform(1, 0, 0, 1, 0, 0)
  })
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping
  tex.repeat.set(26, 26)
  const m = new THREE.Mesh(new THREE.CircleGeometry(5200, 48).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ map: tex }))
  m.position.set(110, -22, 180)
  m.userData['keep'] = true
  k.root.add(m)
  const puffs = Array.from({ length: 46 }, () => new THREE.Vector3(-560 + k.d.rand() * 1360, -18 + k.d.rand() * 8, -300 + k.d.rand() * 960))
  const before = k.root.children.length
  mist(k, puffs, [80, 170], 0xfff0ec, 0.6)
  const sprites = k.root.children.slice(before), base = sprites.map((s) => s.position.y)
  return (f, last) => {
    tex.offset.set(f.time * 0.002, f.time * 0.001)
    const want = last ? 8 : -22
    m.position.y += (want - m.position.y) * Math.min(1, f.dt * 0.25)
    if (f.lap < 2) m.position.y = -22
    sprites.forEach((s, q) => { s.position.y = base[q]! + (m.position.y + 22) * 0.8 })
  }
}

/** Pyramids, towers and hanging gardens rising out of the cloud. */
function city(k: BuildKit): void {
  const { d, root } = k
  const m = new Mesher(), gold = new Mesher(), green: THREE.Matrix4[] = []
  const pyramid = (x: number, z: number, base: number, top: number, w: number): void => {
    const N = Math.max(5, Math.round((top - base) / 6))
    for (let q = 0; q < N; q++) {
      const s = w * (1 - (q / N) * 0.82), h = (top - base) / N
      m.box(s, h, s, x, base + h * (q + 0.5), z, [0xd2b88c, 0xc4aa7e, 0xdcc498][q % 3]!)
      if (d.rand() < 0.75) for (let v = 0; v < 4; v++) { const a = d.rand() * 6.28; green.push(trs(x + Math.sign(Math.cos(a)) * s * 0.48, base + h * (q + 1) - 1, z + (d.rand() - 0.5) * s * 0.9, d.rand() * 6, new THREE.Vector3(2 + d.rand() * 2, 1.4 + d.rand() * 2, 2 + d.rand() * 2))) }
    }
    m.box(w * 0.16, 7, w * 0.16, x, top + 3.5, z, 0xe0cca4)
    gold.add(new THREE.ConeGeometry(w * 0.13, 5, 4), trs(x, top + 9.5, z, Math.PI / 4), 0xffffff)
  }
  // the great one, whose steps and ramp you climb (kept below the road over it)
  {
    const N = 9
    for (let q = 0; q < N; q++) {
      const s = 128 - q * 12, h = 7, y = -30 + q * h
      // never up into the steps or the ramp
      if (y + h > 22) break
      m.box(s, h, s, PYR.x, y + h / 2, PYR.z, [0xd2b88c, 0xc4aa7e][q % 2]!)
    }
  }
  for (let q = 0; q < 900 && q < 900; q++) {
    const x = -700 + d.rand() * 1640, z = -520 + d.rand() * 1400, g = d.roadGap(x, z)
    if (g < 60 || q % 22) continue
    const w = Math.min(g * 0.9, 40 + d.rand() * 80)
    pyramid(x, z, -40, 10 + d.rand() * 90, w)
  }
  // towers with tiers, nearer the road
  for (let q = 0; q < 260; q++) {
    const x = -560 + d.rand() * 1340, z = -260 + d.rand() * 920, g = d.roadGap(x, z)
    if (g < 14 || g > 46 || q % 4) continue
    const h = 40 + d.rand() * 70, r = 3.5 + d.rand() * 3
    for (let t = 0; t < 4; t++) { m.box(r * 2 - t * 0.9, h / 4, r * 2 - t * 0.9, x, -40 + (h / 4) * (t + 0.5), z, [0xd2b88c, 0xbfa478][t % 2]!, 0.2); m.box(r * 2.4 - t * 0.9, 1, r * 2.4 - t * 0.9, x, -40 + (h / 4) * (t + 1), z, 0xe4d0a8, 0.2) }
    gold.add(new THREE.SphereGeometry(r * 0.6, 12, 7, 0, 6.3, 0, 1.57), trs(x, -40 + h, z), 0xffffff)
    green.push(trs(x, -40 + h * 0.75, z + r, 0, new THREE.Vector3(r, 1.6, 1.6)))
  }
  // statues down both sides of the court
  const c = k.circuit
  for (const i0 of [c.count - 34, c.count - 18, 10, 26, 42]) for (const s of [-1, 1]) {
    const i = i0 % c.count, p = c.samples[i]!, r = c.rights[i]!, l = s * (c.widths[i]! / 2 + 6), x = p.x + r.x * l, z = p.z + r.z * l
    m.box(5, 50, 5, x, p.y - 26, z, 0xb89c74)
    m.box(3.4, 4, 3, x, p.y + 1, z, 0xd8c098).box(2.6, 4.4, 2.4, x, p.y + 5, z, 0xc8b088).box(3.4, 2.6, 2.8, x, p.y + 8.2, z, 0xe0cca4)
    gold.box(0.6, 0.5, 0.3, x - r.x * s * 1.5 - 0.6, p.y + 8.6, z - r.z * s * 1.5, 0xffffff).box(0.6, 0.5, 0.3, x - r.x * s * 1.5 + 0.6, p.y + 8.6, z - r.z * s * 1.5, 0xffffff)
  }
  place(k, m, surface('stone', { rough: 0.9 }))
  place(k, gold, new THREE.MeshStandardMaterial({ color: 0xf0b040, metalness: 0.9, roughness: 0.3, emissive: 0x6a3a08 }))
  d.instanced(new THREE.IcosahedronGeometry(1, 1), new THREE.MeshStandardMaterial({ color: 0x5a7a34, roughness: 1, flatShading: true }), green, false)
  void root
}

/** The plates: three seconds after a car crosses one, that part of the temple moves. */
function templePlates(k: BuildKit, list: { n: number; u: number; lat: number; name: string; go: () => void }[], reset: () => void): (f: FrameInfo) => void {
  const { circuit: c, root } = k
  const plates = list.map((l) => {
    const a = c.track(POINTS[l.n]![0], POINTS[l.n]![2], 0, c.count, POINTS[l.n]![1]), q = POINTS[l.n + 1]!
    const b = c.track(q[0], q[2], 0, c.count, q[1]), i = Math.round(a + (b - a) * l.u), p = c.samples[i]!, r = c.rights[i]!
    const tex = canvasTexture(128, 128, (g, W, H) => {
      g.fillStyle = '#4a3a20'; g.fillRect(0, 0, W, H)
      g.strokeStyle = '#ffd880'; g.lineWidth = 7; g.strokeRect(9, 9, W - 18, H - 18)
      g.beginPath(); g.arc(W / 2, H / 2, 36, 0, 6.3); g.stroke()
      g.fillStyle = '#ffe6a8'; g.font = '800 58px serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(l.name, W / 2, H / 2 + 4)
    })
    const mat = new THREE.MeshBasicMaterial({ map: tex, toneMapped: false })
    const m = new THREE.Mesh(new THREE.PlaneGeometry(4.6, 4.6).rotateX(-Math.PI / 2), mat)
    m.position.set(p.x + r.x * l.lat, p.y + l.lat * Math.tan(c.banks[i]!) + 0.1, p.z + r.z * l.lat)
    m.rotation.y = Math.atan2(-c.tangents[i]!.x, -c.tangents[i]!.z)
    m.userData['keep'] = true
    root.add(m)
    return { ...l, i, x: m.position.x, y: m.position.y, z: m.position.z, mat, t: 0, cool: new Map<Racer, number>() }
  })
  const beam = plates.map((p) => { const m = new THREE.Mesh(new THREE.CylinderGeometry(2, 2.4, 26, 20, 1, true).translate(0, 13, 0), new THREE.MeshBasicMaterial({ color: new THREE.Color(1.6, 1.1, 0.4), transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, toneMapped: false })); m.position.set(p.x, p.y, p.z); m.userData['keep'] = true; root.add(m); return m })
  let lead: Racer | null = null
  return (f) => {
    if (f.racers.length && f.racers[0]!.racer !== lead) { lead = f.racers[0]!.racer; tally.clear(); for (const p of plates) { p.t = 0; p.cool.clear() } reset() }
    for (const o of f.racers) {
      const r = o.racer
      let hint: number | null = null
      // some rivals go for the plates
      for (const p of plates) if (r.path === c && p.i - r.pi > 4 && p.i - r.pi < 40 && !o.isPlayer && (r.name.length + r.lap) % 3 === 0) hint = p.lat
      r.lineHint = hint
    }
    plates.forEach((p, q) => {
      for (const o of f.racers) {
        const r = o.racer, a = r.car.position
        if (r.air || Math.abs(a.y - p.y) > 3 || Math.hypot(a.x - p.x, a.z - p.z) > 3.1 || (p.cool.get(r) ?? 0) > f.time || p.t > 0) continue
        p.cool.set(r, f.time + 6)
        p.t = 3
        k.sfx('rockfall', o.isPlayer ? 0.6 : 0.2)
        if (o.isPlayer) k.announce(`PLATE ${p.name} - THE TEMPLE TURNS`)
      }
      if (p.t > 0) { p.t -= f.dt; if (p.t <= 0) { p.t = 0; p.go() } }
      const v = p.t > 0 ? 1.4 + Math.sin(f.time * 16) * 0.7 : 0.75 + Math.sin(f.time * 2.4) * 0.15
      p.mat.color.setRGB(v, v, v)
      ;(beam[q]!.material as THREE.MeshBasicMaterial).opacity = p.t > 0 ? 0.35 : 0.06
    })
  }
}

/** A bar across a side road, clear of the main one. */
function barrier(k: BuildKit, br: Circuit): { at: number; set: (shut: boolean) => void } {
  const main = k.circuit
  let bi = 3
  for (; bi < Math.min(br.count - 1, 60); bi++) {
    const q = br.samples[bi]!
    if (main.samples.every((m, j) => Math.abs(m.y - q.y) > 8 || Math.hypot(m.x - q.x, m.z - q.z) > main.widths[j]! / 2 + br.widths[bi]! / 2 + 2)) break
  }
  const p = br.samples[bi]!, t = br.tangents[bi]!, yaw = Math.atan2(-t.x, -t.z), half = br.widths[bi]! / 2 + 0.6
  const solid: Solid = { x: p.x, z: p.z, r: half + 1, hx: half, hz: 0.8, cos: Math.cos(yaw), sin: Math.sin(yaw), top: p.y + 9, floor: p.y - 4 }
  k.world.movers.push(solid)
  // the stone door that stands there, and sinks
  const m = new Mesher()
  for (let y = 0; y < 3; y++) m.box(half * 2, 1.1, 1.2, 0, 0.6 + y * 1.1, 0, [0xd8c098, 0xc0a67c, 0xd0b88e][y]!)
  const door = new THREE.Mesh(m.build(), surface('stone'))
  door.position.set(p.x, p.y, p.z)
  door.rotation.y = yaw
  door.userData['keep'] = true
  k.root.add(door)
  return { at: bi, set: (shut) => { solid.top = shut ? p.y + 9 : -1e6; door.position.y += ((shut ? p.y : p.y - 4.4) - door.position.y) * 0.08; door.visible = door.position.y > p.y - 4 } }
}

/** The turning bridge: a round of stone that lies across the gap to the high road, or along it. */
function turningBridge(k: BuildKit, br: Circuit): { toggle: () => void; reset: () => void; frame: (f: FrameInfo) => void } {
  const { root, world: w } = k
  br.bridged = true
  let i0 = br.gap.findIndex((g) => g), i1 = i0
  while (br.gap[i1 + 1]) i1++
  i0--; i1++
  const a = br.samples[i0]!, b = br.samples[i1]!, len = Math.hypot(b.x - a.x, b.z - a.z) + 3, yaw = Math.atan2(b.x - a.x, b.z - a.z)
  const pl = { x: (a.x + b.x) / 2, z: (a.z + b.z) / 2, hx: 7.2, hz: len / 2, cos: Math.cos(yaw), sin: Math.sin(yaw), y0: a.y, y1: b.y, vx: 0, vz: 0, live: false }
  w.platforms.push(pl)
  const m = new Mesher()
  m.box(14.4, 1.6, len, 0, -0.8, 0, 0xd0b88e)
  for (const s of [-1, 1]) m.box(1, 1.1, len, s * 7, 0.5, 0, 0xe0cca4)
  m.post(5, 6, 70, 0, -72, 0, 0xb89c74, 14)
  const piv = new THREE.Group(), mesh = new THREE.Mesh(m.build(), surface('stone'))
  mesh.castShadow = true
  mesh.frustumCulled = false
  mesh.userData['keep'] = true
  piv.add(mesh)
  piv.userData['keep'] = true
  piv.position.set(pl.x, (a.y + b.y) / 2, pl.z)
  root.add(piv)
  const bar = barrier(k, br)
  let want = false, u = 0
  return {
    toggle: () => { want = !want; k.announce(want ? 'THE HIGH ROAD IS OPEN' : 'THE HIGH ROAD IS SHUT') },
    reset: () => { want = false; u = 0 },
    frame: (f) => {
      // it never turns away under a car that has started over it
      const riding = f.racers.some((o) => o.racer.path === br && o.racer.pi < i1 + 2)
      const on = want || (riding && u > 0.5)
      u = Math.max(0, Math.min(1, u + (on ? f.dt * 0.8 : -f.dt * 0.6)))
      const e = u * u * (3 - 2 * u)
      piv.rotation.y = yaw + (1 - e) * 1.45
      pl.live = u > 0.98
      // shut to everyone else the moment it's turned away (the bridge itself
      // waits for anyone already on it); the door never rises into a car passing it
      br.shut = !want
      br.join!.odds = want && u > 0.98 ? 0.8 : 0
      const passing = f.racers.some((o) => o.racer.path === br && Math.abs(o.racer.pi - bar.at) < 10)
      bar.set(passing ? false : !(want && u > 0.9))
    },
  }
}

/** The halls: four lanes between stone walls; two are always shut, and plate B changes which. */
function halls(k: BuildKit): { toggle: () => void; reset: () => void; frame: (f: FrameInfo) => void } {
  const { circuit: c, root, world: w } = k
  const a = c.track(POINTS[21]![0], POINTS[21]![2], 0, c.count, 42), b = c.track(POINTS[23]![0], POINTS[23]![2], 0, c.count, 42)
  const mat = surface('stone', { rough: 0.85 })
  const doors: { solid: Solid; m: THREE.Mesh; set: number; y: number; u: number }[] = []
  const fix = new Mesher(), rows: { i: number; first: number; lanes: number[] }[] = []
  ;[0.3, 0.66].forEach((u, row) => {
    const i = Math.round(a + (b - a) * u), p = c.samples[i]!, r = c.rights[i]!, t = c.tangents[i]!, yaw = Math.atan2(-t.x, -t.z), wd = c.widths[i]!, lane = wd / 4
    rows.push({ i, first: doors.length, lanes: [0, 1, 2, 3].map((q) => -wd / 2 + (q + 0.5) * lane) })
    // pillars between the lanes
    for (let q = 1; q < 4; q++) {
      const l = -wd / 2 + q * lane, x = p.x + r.x * l, z = p.z + r.z * l
      fix.box(1.1, 7, 2, x, p.y + 3.4, z, 0xd8c098, yaw)
      w.addBox(x, z, 0.6, 1, yaw, p.y + 8, p.y - 3)
    }
    fix.box(wd + 3, 1.4, 2.4, p.x, p.y + 7.6, p.z, 0xe0cca4, yaw)
    for (let q = 0; q < 4; q++) {
      const l = -wd / 2 + (q + 0.5) * lane, x = p.x + r.x * l, z = p.z + r.z * l
      const solid: Solid = { x, z, r: lane, hx: lane / 2 - 0.2, hz: 0.7, cos: Math.cos(yaw), sin: Math.sin(yaw), top: -1e6, floor: p.y - 3 }
      w.movers.push(solid)
      // (built with its colour: a plain box under this vertex-coloured stone came out black)
      const dm = new Mesher()
      dm.box(lane - 1.1, 6, 1.2, 0, 0, 0, [0xd0b88e, 0xc8ae84][q % 2]!)
      for (const sy of [-1.6, 0, 1.6]) dm.box(lane - 0.9, 0.18, 1.3, 0, sy, 0, 0xa8906a)
      const m = new THREE.Mesh(dm.build(), mat)
      m.position.set(x, p.y + 3, z)
      m.rotation.y = yaw
      m.userData['keep'] = true
      m.castShadow = true
      root.add(m)
      doors.push({ solid, m, set: (q + row) % 2, y: p.y, u: 0 })
    }
  })
  const fm = place(k, fix, mat)
  fm.userData['keep'] = true
  let state = 0
  return {
    toggle: () => { state = 1 - state; k.announce('THE WALLS SLIDE') },
    reset: () => { state = 0 },
    frame: (f) => {
      // a wall never comes up in the face of a car already committed to its lane
      const busy = new Set<number>()
      // the rivals make for the nearest lane that is open
      for (const o of f.racers) {
        const r = o.racer
        if (r.path !== c) continue
        for (const g of rows) {
          const ahead = g.i - r.pi
          if (ahead > 0 && ahead < 34) busy.add(g.first)
          if (ahead < -1 || ahead > 85) continue
          const s = c.samples[r.pi]!, rt = c.rights[r.pi]!, q = r.car.position, lat = (q.x - s.x) * rt.x + (q.z - s.z) * rt.z
          let best = 0, bd = 1e9
          g.lanes.forEach((l, n) => { if (doors[g.first + n]!.set === state) return; const dd = Math.abs(l - lat); if (dd < bd) { bd = dd; best = l } })
          r.lineHint = best
          break
        }
      }
      for (const [n, d] of doors.entries()) {
        const shut = d.set === state && !(d.u < 0.1 && busy.has(n - (n % 4)))
        d.u = Math.max(0, Math.min(1, d.u + (shut ? 1 : -1) * f.dt * 0.9))
        d.m.position.y = d.y + 3 + (1 - d.u) * -6.4
        d.m.visible = d.u > 0.02
        // solid as soon as it stands above a car's bumper: a wall you can see is a wall
        d.solid.top = d.u > 0.3 ? d.y + 7 : -1e6
      }
    },
  }
}

/** A rope hung over a gap: caught off the lip, let go on the way up. Plate C draws the gorge's up. */
function rope(k: BuildKit, br: Circuit, plate: boolean): { toggle: () => void; reset: () => void; frame: (f: FrameInfo) => void } {
  const { world: w, root } = k
  let lip = 0
  while (lip < br.count - 1 && !br.gap[lip + 1]) lip++
  const a = br.samples[lip]!, t = br.tangents[lip]!, f2 = new THREE.Vector2(t.x, t.z).normalize()
  const L = 28, reach = 22
  const vine = { x: a.x + f2.x * reach, z: a.z + f2.y * reach, y: a.y + L * Math.cos(Math.asin(reach / L)) + 0.6, L, fx: f2.x, fz: f2.y, holds: [] as number[] }
  w.vines.push(vine)
  const home = vine.x
  // a stone gibbet either side of the gap carries the beam
  const m = new Mesher()
  for (const s of [-1, 1]) { const x = vine.x - f2.y * s * 18, z = vine.z + f2.x * s * 18; m.box(4, vine.y + 66, 4, x, (vine.y + 6 - 60) / 2, z, 0xc0a67c); m.box(5.4, 2, 5.4, x, vine.y + 5, z, 0xe0cca4) }
  m.bar(new THREE.Vector3(vine.x - f2.y * 18, vine.y + 3, vine.z + f2.x * 18), new THREE.Vector3(vine.x + f2.y * 18, vine.y + 3, vine.z - f2.x * 18), 1, 0x7a5a3a, 8)
  place(k, m, surface('stone'))
  const mat = new THREE.MeshStandardMaterial({ color: 0xc89a58, roughness: 0.9 })
  const ropes = Array.from({ length: 7 }, () => { const r = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.18, 1, 6), mat); r.frustumCulled = false; r.userData['keep'] = true; root.add(r); return r })
  const seat = new THREE.Mesh(new THREE.TorusGeometry(1.5, 0.3, 8, 20), glow(2.6, 1.7, 0.5))
  seat.userData['keep'] = true
  root.add(seat)
  const top = new THREE.Vector3(vine.x, vine.y, vine.z), end = new THREE.Vector3(), up = new THREE.Vector3(0, 1, 0)
  const set = (r: THREE.Mesh, to: THREE.Vector3): void => { const d = to.clone().sub(top), len = d.length(); r.visible = true; r.position.copy(top).addScaledVector(d, 0.5); r.scale.set(1, len, 1); r.quaternion.setFromUnitVectors(up, d.divideScalar(len || 1)) }
  const bar = plate ? barrier(k, br) : null
  let down = true, u = 1
  return {
    toggle: () => { down = !down; k.announce(down ? 'THE ROPE DROPS' : 'THE ROPE IS DRAWN UP') },
    reset: () => { down = true; u = 1 },
    frame: (fr) => {
      const riding = plate && fr.racers.some((o) => o.racer.path === br && o.racer.pi < lip + 60)
      const on = !plate || down || riding
      u = Math.max(0, Math.min(1, u + (on ? 1 : -1) * fr.dt * 0.8))
      vine.x = u > 0.8 ? home : home + 1e5
      if (bar) {
        br.shut = !down
        br.join!.odds = down ? 0.45 : 0
        const passing = fr.racers.some((o) => o.racer.path === br && Math.abs(o.racer.pi - bar.at) < 10)
        bar.set(passing ? false : !down)
      }
      const th = -Math.asin(reach / L) * (0.82 + Math.sin(fr.time * 1.3) * 0.08), ll = L * (0.2 + 0.8 * u)
      end.set(home + vine.fx * ll * Math.sin(th), vine.y - ll * Math.cos(th) + 1.4, vine.z + vine.fz * ll * Math.sin(th))
      set(ropes[0]!, end)
      seat.position.copy(end)
      seat.rotation.y = fr.time
      for (let q = 1; q < ropes.length; q++) { const h = vine.holds, j = (q - 1) * 3; if (j + 2 < h.length) set(ropes[q]!, end.set(h[j]!, h[j + 1]!, h[j + 2]!)); else ropes[q]!.visible = false }
      vine.holds.length = 0
    },
  }
}

/** Stone balls, from lap 2: rolling down the pyramid's ramp against you, one side then the other. */
function stoneBalls(k: BuildKit): (f: FrameInfo) => void {
  const { circuit: c, root, world: w } = k
  const a = c.track(POINTS[8]![0], POINTS[8]![2], 0, c.count, 27), b = c.track(POINTS[10]![0], POINTS[10]![2], 0, c.count, 41)
  const mat = new THREE.MeshStandardMaterial({ color: 0xb89c74, roughness: 0.95, flatShading: true })
  const balls = [0, 0.34, 0.67].map((ph, q) => {
    const m = new THREE.Mesh(new THREE.IcosahedronGeometry(2, 2), mat)
    m.castShadow = true
    m.userData['keep'] = true
    root.add(m)
    const solid: Solid = { x: 0, z: 0, r: 2, top: -1e6, bounce: 9 }
    w.movers.push(solid)
    return { m, solid, ph, lat: q === 1 ? 4.6 : -4.6 }
  })
  return (f) => {
    const on = f.lap >= 2
    for (const o of balls) {
      o.m.visible = on
      if (!on) { o.solid.top = -1e6; continue }
      const u = 1 - ((f.time * 0.075 + o.ph) % 1), i = Math.round(a + (b - a) * u), p = c.samples[i]!, r = c.rights[i]!
      const grow = Math.min(1, u * 14, (1 - u) * 14)
      o.m.position.set(p.x + r.x * o.lat, p.y + 2 * grow, p.z + r.z * o.lat)
      o.m.scale.setScalar(Math.max(0.01, grow))
      o.m.rotation.x = f.time * 6
      o.solid.x = o.m.position.x
      o.solid.z = o.m.position.z
      o.solid.top = grow > 0.6 ? p.y + 4 : -1e6
      o.solid.floor = p.y - 2
    }
  }
}

/** The great bell: it swings across the road. Touch it and it rings, and the shock slows everyone close behind. */
function greatBell(k: BuildKit): (f: FrameInfo) => void {
  const { circuit: c, root, world: w } = k
  const i = c.track(POINTS[24]![0], POINTS[24]![2], 0, c.count, 41), p = c.samples[i]!, r = c.rights[i]!, t = c.tangents[i]!, yaw = Math.atan2(-t.x, -t.z), half = c.widths[i]! / 2
  const m = new Mesher()
  for (const s of [-1, 1]) { const x = p.x + r.x * s * (half + 6), z = p.z + r.z * s * (half + 6); m.box(5, 92, 5, x, p.y - 20, z, 0xc8b088, yaw); m.box(6.6, 2, 6.6, x, p.y + 26, z, 0xe0cca4, yaw) }
  m.box(half * 2 + 18, 3.4, 5.4, p.x, p.y + 28, p.z, 0xd8c098, yaw)
  place(k, m, surface('stone'))
  const bell = new THREE.Group()
  const bronze = new THREE.MeshStandardMaterial({ color: 0xb07a30, metalness: 0.9, roughness: 0.32, emissive: 0x2a1404 })
  const pts = [[0, 0], [1.4, -0.2], [2, -1.4], [2.4, -3.2], [3.4, -4.6]].map((q) => new THREE.Vector2(q[0]!, q[1]!))
  const body = new THREE.Mesh(new THREE.LatheGeometry(pts, 26), bronze)
  bronze.side = THREE.DoubleSide
  body.position.y = -18
  const rod = new THREE.Mesh(new THREE.CylinderGeometry(0.3, 0.3, 18, 8), bronze)
  rod.position.y = -9
  bell.add(body, rod)
  bell.position.set(p.x, p.y + 26, p.z)
  bell.rotation.order = 'YXZ'
  bell.rotation.y = yaw
  bell.traverse((o) => { o.userData['keep'] = true })
  root.add(bell)
  const solid: Solid = { x: p.x, z: p.z, r: 1.9, top: p.y + 10, floor: p.y - 3, bounce: 6 }
  w.movers.push(solid)
  const wave = new THREE.Mesh(new THREE.RingGeometry(0.9, 1, 64).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: new THREE.Color(2.4, 1.6, 0.6), transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, toneMapped: false }))
  wave.position.set(p.x, p.y + 1, p.z)
  wave.userData['keep'] = true
  root.add(wave)
  let cool = 0, ring = 1
  const lx = Math.cos(yaw), lz = -Math.sin(yaw)
  return (f) => {
    for (const o of f.racers) { const a = i - o.racer.pi; if (o.racer.path === c && a > 0 && a < 34) o.racer.lineHint = -Math.sign(Math.sin(f.time * 1.05 + a * 0.028)) * 6 }
    const th = Math.sin(f.time * 1.05) * 0.5
    bell.rotation.z = th
    const off = Math.sin(th) * 20
    solid.x = p.x + lx * off
    solid.z = p.z + lz * off
    cool -= f.dt
    if (cool <= 0) for (const o of f.racers) {
      const q = o.racer.car.position
      if (Math.abs(q.y - p.y) > 5 || Math.hypot(q.x - solid.x, q.z - solid.z) > 6.2) continue
      cool = 3
      ring = 0
      k.sfx('boom', o.isPlayer ? 0.5 : 0.2)
      for (const n of [40, 52, 59]) k.note(n, 0.7)
      for (const v of f.racers) {
        const e = v.racer.car.position
        if (v === o || v.racer.shield > 0) continue
        const back = (e.x - p.x) * t.x + (e.z - p.z) * t.z
        if (back < 2 && Math.hypot(e.x - p.x, e.z - p.z) < 62 && Math.abs(e.y - p.y) < 8) v.racer.car.scrubSpeed(0.7)
      }
      if (o.isPlayer) k.announce('THE BELL RINGS')
      break
    }
    ring = Math.min(1, ring + f.dt * 1.1)
    wave.scale.setScalar(2 + ring * 60)
    ;(wave.material as THREE.MeshBasicMaterial).opacity = (1 - ring) * 0.9
  }
}

/** The waterfall you burst out through. */
function waterfall(k: BuildKit): (f: FrameInfo) => void {
  const { circuit: c, root } = k
  const i = c.track(POINTS[28]![0], POINTS[28]![2], 0, c.count, 30) - 14, p = c.samples[i]!, t = c.tangents[i]!, r = c.rights[i]!, yaw = Math.atan2(t.x, t.z), wd = c.widths[i]!
  const tex = canvasTexture(256, 512, (g, W, H) => {
    g.fillStyle = 'rgba(255,236,210,0.3)'; g.fillRect(0, 0, W, H)
    for (let q = 0; q < 620; q++) { g.fillStyle = `rgba(255,250,240,${0.15 + Math.random() * 0.5})`; g.fillRect(Math.random() * W, Math.random() * H, 1 + Math.random() * 3, 20 + Math.random() * 110) }
  })
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping
  const sheet = new THREE.Mesh(new THREE.PlaneGeometry(wd + 6, 30), new THREE.MeshBasicMaterial({ map: tex, transparent: true, opacity: 0.6, side: THREE.DoubleSide, depthWrite: false }))
  sheet.position.set(p.x, p.y + 13, p.z)
  sheet.rotation.y = yaw
  sheet.userData['keep'] = true
  root.add(sheet)
  const m = new Mesher()
  for (const s of [-1, 1]) m.box(6, 100, 9, p.x + r.x * s * (wd / 2 + 6), p.y - 20, p.z + r.z * s * (wd / 2 + 6), 0xc0a67c, yaw)
  m.box(wd + 20, 5, 10, p.x, p.y + 30, p.z, 0xd8c098, yaw)
  place(k, m, surface('stone'))
  const spray = Array.from({ length: 8 }, (_, q) => { const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: softDot(), color: 0xfff4e4, transparent: true, opacity: 0.2, depthWrite: false })); s.position.set(p.x + r.x * (q - 3.5) * 2.8, p.y + 1, p.z + r.z * (q - 3.5) * 2.8); s.scale.setScalar(5); root.add(s); return s })
  return (f) => { tex.offset.y = f.time * 1.3; spray.forEach((s, q) => { s.material.opacity = 0.14 + Math.sin(f.time * 3 + q) * 0.06 }) }
}

/** The sun stair over the top: shut until the last lap. */
function sunStair(k: BuildKit, br: Circuit): (f: FrameInfo, last: boolean) => void {
  const bar = barrier(k, br)
  // gold lamps up its sides
  const at: THREE.Matrix4[] = []
  for (let i = 10; i < br.count; i += 8) { if (br.gap[i]) continue; const p = br.samples[i]!, r = br.rights[i]!; for (const s of [-1, 1]) { const l = s * (br.widths[i]! / 2 + 1.3); at.push(trs(p.x + r.x * l, p.y + 1.6, p.z + r.z * l, 0, 0.45)) } }
  const mat = glow(3, 2, 0.6)
  const im = k.d.instanced(new THREE.OctahedronGeometry(1, 0), mat, at, false)
  im.userData['keep'] = true
  let was = false
  return (f, last) => {
    br.shut = !last
    br.join!.odds = last ? 0.5 : 0
    bar.set(!last)
    mat.color.setRGB(last ? 3 : 0.5, last ? 2 : 0.35, last ? 0.6 : 0.15)
    if (last && !was) { k.sfx('rockfall', 0.8); k.flash(1, 0.8, 0.4, 0.3) }
    was = last
    void f
  }
}
