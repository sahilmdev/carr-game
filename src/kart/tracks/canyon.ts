import * as THREE from 'three'
import { fbm2, smooth, trs } from '../../game/biomes/kit'
import { Mesher, place, surface } from '../art/arch'
import { forest } from '../art/foliage'
import { mountainRing } from '../art/terrain'
import type { Zone } from '../World'
import type { BuildKit, TrackDef, TrackPoint } from '../types'
import { arrows, crates, drift, findGap, gantry, glow, movingDeck, type Deck } from './parts'

/*
 * Canyon Cable: red rock country under a deep blue sky. Along the west rim,
 * down a ledge road cut into the canyon wall to the river, across the ford,
 * back up the east wall, and along the east rim. Then the only way home is
 * across the canyon itself, and there is no bridge: a cableway runs flat-deck
 * gondolas across in a steady stream, and you drive from one to the next
 * while they carry you over 50 metres of air.
 *
 * The gondolas never stop, so there is always one to drive onto. They are
 * narrow and have no rails. The careful way round is the old timber trestle
 * further south: wide, railed, and three or four seconds longer.
 *
 * Lap 2: the wind gets up and the gondolas swing from side to side.
 * Last lap: a flash flood comes down the canyon and drags at you in the ford,
 * and the gondolas swing harder.
 */

/** The canyon: its centre line wanders, the floor is flat, the walls climb to the plateau. */
const FLOOR = 38, RIM = 105, TOP = 52
/** The whole layout is stretched along the canyon by this much (for a 50–60 s lap). */
const ZS = 1.2
const axis = (z: number): number => 30 * Math.sin((z / ZS) * 0.004)
const stretch = (pts: TrackPoint[]): TrackPoint[] => pts.map(([x, y, z, o]) => [x, y, z * ZS, o])

const POINTS: TrackPoint[] = stretch([
  // 0: the rim village, heading north along the west rim
  [-190, 52, 440, { w: 20 }],
  [-185, 52, 300, { pad: 0 }],
  [-175, 52, 160, { items: true }],
  [-160, 51, 40],
  // 4: over the edge, and down the ledge road cut into the west wall
  [-103, 44, -110, { rail: 'R' }],
  [-105, 32, -290, { rail: 'R' }],
  [-94, 18, -470, { rail: 'R', items: true }],
  [-66, 6, -640],
  // 8: the ford on the canyon floor
  [-6, 1, -735, { w: 20 }],
  [34, 6, -640, { pad: 0 }],
  // 10: back up the east wall
  [36, 18, -470, { rail: 'R' }],
  [50, 32, -290, { rail: 'R', items: true }],
  [77, 44, -110, { rail: 'R' }],
  [150, 51, 40],
  // 14: the east rim, heading south
  [180, 52, 180, { pad: 0 }],
  [185, 52, 320, { items: true }], // 15: the trestle road leaves here
  [172, 52, 440],
  // 17: the cableway: station, 230 m of air, station
  [142, 52, 515, { raised: true, rail: 'LR', deck: 'steel', w: 13 }],
  [60, 52, 524, { gap: true, w: 12 }],
  [-20, 52, 536, { gap: true, w: 12 }],
  [-92, 52, 545, { raised: true, rail: 'LR', deck: 'steel', w: 13 }],
  [-160, 52, 530], // 21: the trestle road rejoins
])

export const canyon: TrackDef = {
  id: 'canyon',
  biome: 'arid',
  name: 'Canyon Cable',
  news: ['WIND ON THE CABLEWAY', 'FLASH FLOOD IN THE CANYON'],
  ambience: 'desert',
  width: 18,
  bank: 2.4,
  shoulder: 16,
  accent: 0xff7a3a,
  far: 0xb8663e,
  farY: 30,
  rails: 'wood',
  road: { lines: 'highway', grime: 0x8a4a2a, tone: 0.92, edgeLine: 0xf4e4c8, lift: 0.03, steel: 0x6a5a52, steelMetal: 0.45 },
  terrain: { layers: ['aerial_sand', 'rock_pitted_mossy', 'mud_cracked_dry_03', 'coast_sand_01'], tile: [28, 20, 14, 16], tints: [0xe89a62, 0xd0704a, 0xd88a5a, 0xf0b888], roughness: 0.92 },
  look: {
    tod: 'morning', generatedSky: true, top: [0.06, 0.24, 0.78], horizon: [0.62, 0.78, 0.98], mix: 1,
    fog: [0.86, 0.62, 0.5], fogDensity: 0.00045, fogBase: 10, fogFall: 0.012, sunGlow: 0.7,
    exposure: 1.02, sun: 1.5, hemi: 1.05, bloom: 0.22, shafts: 0.3, env: 0.95,
    grade: [1.16, 1.08, 0.008, 0.004, 0, 1.05, 1.0, 0.95, 0.26],
  },
  points: POINTS,
  branches: [
    {
      // the old timber trestle: wide, railed and a few seconds longer
      name: 'Trestle', from: 15, to: 21, odds: 0.3,
      points: stretch([
        [192, 52, 440, { w: 15 }],
        [168, 53, 590, { w: 15 }],
        [125, 54, 650, { raised: true, deck: 'wood', rail: 'LR', w: 13 }],
        [15, 55, 664, { raised: true, deck: 'wood', rail: 'LR', w: 13, items: true }],
        [-95, 54, 650, { raised: true, deck: 'wood', rail: 'LR', w: 13 }],
        [-150, 53, 602, { w: 15 }],
      ]),
    },
  ],
  ground(x, z) {
    const rel = Math.abs(x - axis(z))
    const n = fbm2(x * 0.006, z * 0.006)
    // the walls: steeper near the top, with a bench half way
    const u = smooth(FLOOR, RIM, rel)
    let h = 0.8 + (TOP - 0.8) * u
    // the river's channel down the middle of the floor
    h = THREE.MathUtils.lerp(-1.6, h, smooth(8, 17, rel))
    // the plateau rolls a little away from the rim, and stands up in buttes far out
    h += smooth(150, 260, rel) * n * 9
    const butte = fbm2(x * 0.0022 + 9, z * 0.0022 + 4)
    h += smooth(290, 380, rel) * smooth(0.52, 0.6, butte) * (46 + n * 22)
    h += smooth(1000, 1400, Math.hypot(x, z)) * (40 + n * 60)
    return h
  },
  splat(x, z, h, slope, roadDist, mix, tint) {
    const rel = Math.abs(x - axis(z))
    const wall = smooth(0.32, 0.7, slope)
    const floor = smooth(FLOOR + 14, FLOOR - 6, rel)
    mix[0] = (1 - wall) * (1 - floor)
    mix[1] = wall
    mix[2] = floor * (1 - wall)
    mix[3] = smooth(11, 3, roadDist) * 0.5
    // the rock is laid down in bands: paler and redder by height
    const band = 0.5 + 0.5 * Math.sin(h * 0.62 + fbm2(x * 0.01, z * 0.01) * 2.4)
    const b = band * wall
    tint.setRGB(1 - b * 0.16, 1 - b * 0.34, 1 - b * 0.4)
  },
  surfaceAt: () => 'sand',
  async build(k) {
    const { circuit: c, world: w, d, root } = k
    gantry(k, 'Canyon Cable', '#ff7a3a')
    arrows(k, 0xff7a3a)
    mountainRing(root, 0, 0, { inner: 1500, outer: 3200, height: 280, rock: 0xb8623c, seed: 71 })
    const river = canyonRiver(k)
    const cable = cableway(k)
    village(k)
    trestleTimber(k)

    // rock and scrub: boulders on the floor and the rim, juniper on the plateau, cactus everywhere dry
    const red = new THREE.Color(1, 0.62, 0.44)
    d.prop('bk:namaqualand_boulder_03', d.spots(34, 9, 80, { clear: 10 }).map((s) => trs(s.x, s.y - 0.6, s.z, d.rand() * 6, 1.6 + d.rand() * 3)), 1, red)
    d.prop('moon_rock_03', d.spots(46, 7, 110, { clear: 8 }).map((s) => trs(s.x, s.y - 0.3, s.z, d.rand() * 6, 1.4 + d.rand() * 2.2)), 0.9, red)
    d.prop('wild_rooibos_bush', d.spots(170, 5, 90, { clear: 4 }).map((s) => trs(s.x, s.y - 0.2, s.z, d.rand() * 6, 1.1 + d.rand() * 1.5)), 0, new THREE.Color(0.95, 0.78, 0.52))
    // the rim: bleached snags and dry scrub, nothing green in a desert canyon
    forest(k, 'dead', d.spots(30, 20, 150, { clear: 16, test: (_x, _z, y) => y > 46 }), { scale: [0.6, 1.0] })
    forest(k, 'dead', d.spots(16, 14, 90, { clear: 12, test: (_x, _z, y) => y < 12 }), { scale: [0.8, 1.2] })
    cacti(k)
    spires(k)
    crates(d, d.spots(8, 2.5, 7, { from: 0.0, to: 0.06, clear: 1.5 }), 0xb8784a)

    // the flood drags you downstream across the ford
    const ford: Zone[] = []
    for (let i = 0; i < c.count; i += 8) {
      const p = c.samples[i]!
      if (p.y > 2.6) continue
      const z: Zone = { x: p.x, z: p.z, r: 13, y0: p.y - 3, y1: p.y + 4, vx: 0, vz: 0, on: false }
      w.zones.push(z)
      ford.push(z)
    }
    const dust = drift(k, 260, 0xe8b890, 0.32, -0.25)
    const dm = dust.material as THREE.PointsMaterial
    let flood = 0
    k.onFrame((f) => {
      const last = f.totalLaps > 1 && f.lap >= f.totalLaps
      const u = (f.lap - 1) / Math.max(1, f.totalLaps - 1)
      flood += ((last ? 1 : 0) - flood) * Math.min(1, f.dt * 0.5)
      river(flood, f.time)
      for (const z of ford) { z.on = flood > 0.3; z.vz = 11 * flood; z.vx = 0 }
      cable(f.time, f.dt, f.lap >= 2 ? (last ? 1 : 0.6) : 0)
      dm.opacity = 0.06 + u * 0.22
      w.wind.x = u * 2.5
      // the river is loud once it's in flood, and the cableway hums as you come up to it
      const pr = f.player
      const nearRiver = Math.max(0, 1 - Math.abs(pr.x - axis(pr.z)) / 70) * (pr.y < 20 ? 1 : 0)
      k.loop('water', nearRiver * (0.25 + flood * 0.75))
    })
  },
}

/** The river down the canyon floor: a green ribbon, and the brown flood that covers it on the last lap. */
function canyonRiver(k: BuildKit): (flood: number, time: number) => void {
  const { root } = k
  const strip = (half: number): THREE.BufferGeometry => {
    const pts: number[] = [], uv: number[] = [], idx: number[] = []
    for (let q = 0; q <= 150; q++) {
      const z = -1500 + q * 20
      const x = axis(z)
      pts.push(x - half, 0, z, x + half, 0, z)
      uv.push(0, q * 0.5, 1, q * 0.5)
      if (q > 0) { const a = (q - 1) * 2; idx.push(a, a + 2, a + 1, a + 1, a + 2, a + 3) }
    }
    const g = new THREE.BufferGeometry()
    g.setAttribute('position', new THREE.Float32BufferAttribute(pts, 3))
    g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2))
    g.setIndex(idx)
    g.computeVertexNormals()
    return g
  }
  const calm = new THREE.Mesh(strip(15), new THREE.MeshStandardMaterial({ color: 0x1f9c8c, roughness: 0.08, metalness: 0.25, side: THREE.DoubleSide }))
  calm.position.y = -0.25
  root.add(calm)
  const mud = new THREE.MeshStandardMaterial({ color: 0x9a5a34, roughness: 0.25, metalness: 0.1, transparent: true, opacity: 0, side: THREE.DoubleSide })
  const high = new THREE.Mesh(strip(FLOOR + 6), mud)
  high.visible = false
  root.add(high)
  return (flood, time) => {
    high.visible = flood > 0.02
    mud.opacity = Math.min(0.92, flood * 1.4)
    high.position.y = -1 + flood * 2.25 + Math.sin(time * 1.7) * 0.06 * flood
  }
}

/**
 * The cableway across the canyon: a tower at each station, two cables, and a
 * stream of flat-deck gondolas you drive along. They slide out across the
 * station floor, so there is always a deck under you at the lip, and they
 * carry you with them. `sway` 0–1 swings them from side to side out over the gap.
 */
function cableway(k: BuildKit): (time: number, dt: number, sway: number) => void {
  const { circuit: c, world: w, root } = k
  const g = findGap(c, 20, 530 * ZS)
  const lip = c.samples[g.i0 - 1]!, land = c.samples[(g.i1 + 1) % c.count]!
  const L = Math.hypot(land.x - lip.x, land.z - lip.z)
  const fx = (land.x - lip.x) / L, fz = (land.z - lip.z) / L
  const rx = -fz, rz = fx
  const yaw = Math.atan2(fx, fz)
  const LEN = 28, WIDE = 12.5, PITCH = 34, SPEED = 20
  const N = Math.ceil((L + LEN * 2 + 12) / PITCH) + 1
  const steel = surface('paint', { rough: 0.45, metal: 0.5 })

  // the towers: a lattice portal straddling the road at each lip
  const tw = new Mesher()
  const H = 17
  for (const e of [lip, land]) {
    for (const s of [-1, 1]) {
      const bx = e.x + rx * s * 12.5, bz = e.z + rz * s * 12.5
      for (const q of [-1, 1]) {
        const lx = bx + fx * q * 2.2, lz = bz + fz * q * 2.2
        tw.bar(new THREE.Vector3(lx, e.y - 14, lz), new THREE.Vector3(bx + fx * q * 0.8, e.y + H, bz + fz * q * 0.8), 0.34, 0xc8552a, 6)
      }
      for (let y = 0; y < H; y += 4.2) {
        const a = new THREE.Vector3(bx - fx * 2, e.y + y, bz - fz * 2), b = new THREE.Vector3(bx + fx * 2, e.y + y + 4.2, bz + fz * 2)
        tw.bar(a, b, 0.14, 0xb04a24, 4)
      }
      w.addPost(bx, bz, 1.2)
    }
    // the head: a beam across with the cable wheels on it
    tw.box(28, 1.2, 3.4, e.x, e.y + H + 0.4, e.z, 0xd86030, yaw)
    for (const s of [-1, 1]) tw.add(new THREE.CylinderGeometry(1.5, 1.5, 0.5, 18), trs(e.x + rx * s * 6.4, e.y + H + 1.9, e.z + rz * s * 6.4, yaw, 1, 0, Math.PI / 2), 0x2a2c30)
  }
  place(k, tw, steel)
  // the two cables, tower head to tower head
  const cm = new Mesher()
  for (const s of [-1, 1]) cm.bar(new THREE.Vector3(lip.x + rx * s * 6.4, lip.y + H + 0.9, lip.z + rz * s * 6.4), new THREE.Vector3(land.x + rx * s * 6.4, land.y + H + 0.9, land.z + rz * s * 6.4), 0.12, 0x1c1c20, 5)
  place(k, cm, new THREE.MeshStandardMaterial({ color: 0x1c1c20, roughness: 0.5, metalness: 0.7 }), false)
  // a lamp on each tower, always green: the gondolas never stop
  for (const e of [lip, land]) {
    const lamp = new THREE.Mesh(new THREE.SphereGeometry(0.7, 10, 8), glow(0.4, 3.2, 0.6))
    lamp.position.set(e.x, e.y + H + 2.6, e.z)
    root.add(lamp)
  }

  // the gondolas: a deck, and a hanger arching over it up to the cables
  const hang = new Mesher()
  for (const s of [-1, 1]) {
    hang.bar(new THREE.Vector3(s * (WIDE / 2 + 0.3), -0.6, 0), new THREE.Vector3(s * 6.4, H + 0.6, 0), 0.2, 0xe8b020, 6)
    hang.box(0.9, 0.5, 2.6, s * 6.4, H + 0.9, 0, 0x2a2c30)
  }
  hang.box(13.4, 0.36, 0.36, 0, H * 0.72, 0, 0xe8b020)
  const hangGeo = hang.build()
  const cars: { deck: Deck; arch: THREE.Mesh; n: number }[] = []
  for (let n = 0; n < N; n++) {
    const deck = movingDeck(k, WIDE, LEN, 0xb8442a, 0xf0c040, 1.5)
    const arch = new THREE.Mesh(hangGeo, steel)
    arch.frustumCulled = false
    root.add(arch)
    cars.push({ deck, arch, n })
  }
  const span = N * PITCH
  return (time, _dt, sway) => {
    for (const cr of cars) {
      // metres past the lip, measured to the gondola's middle
      const s = ((time * SPEED + cr.n * PITCH) % span) - (LEN / 2 + 6)
      const inSpan = s > -LEN / 2 - 5 && s < L + LEN / 2 + 5
      // out over the air it swings; at the stations it runs true
      const out = smooth(4, 40, s) * smooth(L - 4, L - 40, s)
      const ph = time * 1.15 + cr.n * 1.9
      const amp = sway * 3.2 * out
      const off = Math.sin(ph) * amp, vOff = Math.cos(ph) * 1.15 * amp
      const y = lip.y + (land.y - lip.y) * THREE.MathUtils.clamp(s / L, 0, 1) + (inSpan ? 0.06 : -2.2)
      const x = lip.x + fx * s + rx * off, z = lip.z + fz * s + rz * off
      cr.deck.set(x, z, yaw, y, y, fx * SPEED + rx * vOff, fz * SPEED + rz * vOff)
      cr.deck.pl.live = inSpan
      cr.deck.mesh.visible = inSpan
      // the hanger shows once the gondola is clear of the tower, so it never sweeps through the portal
      const clear = s > LEN / 2 + 1 && s < L - LEN / 2 - 1
      cr.arch.visible = clear
      if (clear) { cr.arch.position.set(x, y, z); cr.arch.rotation.y = yaw }
    }
  }
}

/** The rim village at the start: flat-roofed adobe houses, a water tower, a windpump. */
function village(k: BuildKit): void {
  const { world: w, d } = k
  const m = new Mesher(), dark = new Mesher()
  const walls = [0xd8a070, 0xe0b080, 0xc88a5a, 0xe8c090]
  for (const s of d.spots(16, 12, 46, { from: 0.94, to: 1, clear: 13 }).concat(d.spots(14, 12, 46, { from: 0, to: 0.12, clear: 13 }))) {
    if (w.blocked(s.x, s.z, 9)) continue
    const wd = 8 + d.rand() * 6, dp = 7 + d.rand() * 5, h = 4 + d.rand() * 3, yaw = Math.floor(d.rand() * 4) * (Math.PI / 2) + (d.rand() - 0.5) * 0.2
    const col = walls[Math.floor(d.rand() * walls.length)]!
    m.box(wd, h, dp, s.x, s.y + h / 2 - 0.3, s.z, col, yaw)
    // a parapet, roof beams poking out of the wall, a dark door and a window
    m.box(wd + 0.3, 0.5, dp + 0.3, s.x, s.y + h, s.z, col, yaw)
    const cs = Math.cos(yaw), sn = Math.sin(yaw)
    for (let q = -2; q <= 2; q++) dark.box(0.3, 0.3, dp + 1.4, s.x + cs * q * (wd / 5.5), s.y + h - 0.9, s.z - sn * q * (wd / 5.5), 0x5a3a22, yaw)
    dark.box(1.4, 2.4, 0.2, s.x + sn * (dp / 2 + 0.06), s.y + 1, s.z + cs * (dp / 2 + 0.06), 0x3a2414, yaw)
    dark.box(1.3, 1.1, 0.2, s.x + sn * (dp / 2 + 0.06) + cs * 2.6, s.y + 2.1, s.z + cs * (dp / 2 + 0.06) - sn * 2.6, 0x2a3a4a, yaw)
    if (d.rand() < 0.45) m.box(wd * 0.5, h * 0.7, dp * 0.6, s.x + cs * wd * 0.2, s.y + h + h * 0.35, s.z - sn * wd * 0.2, walls[Math.floor(d.rand() * walls.length)]!, yaw)
    w.addBox(s.x, s.z, wd / 2 + 0.3, dp / 2 + 0.3, yaw)
  }
  // the water tower and the windpump, back from the road
  for (const [i, kind] of [[0.04, 0], [0.09, 1]] as const) {
    const s = d.spots(1, 22, 34, { from: i, to: i + 0.01, clear: 16 })[0]
    if (!s) continue
    if (kind === 0) {
      for (const [ax, az] of [[-2.4, -2.4], [2.4, -2.4], [-2.4, 2.4], [2.4, 2.4]]) dark.post(0.22, 0.22, 11, s.x + ax!, s.y, s.z + az!, 0x5a3a22, 6)
      m.post(3.6, 3.6, 5, s.x, s.y + 11, s.z, 0x9a6a44, 14)
      m.add(new THREE.ConeGeometry(4, 2, 14), trs(s.x, s.y + 17, s.z), 0x6a4a34)
      w.addPost(s.x, s.z, 3.6)
    } else {
      for (const [ax, az] of [[-1.5, -1.5], [1.5, -1.5], [-1.5, 1.5], [1.5, 1.5]]) dark.bar(new THREE.Vector3(s.x + ax!, s.y, s.z + az!), new THREE.Vector3(s.x + ax! * 0.2, s.y + 13, s.z + az! * 0.2), 0.14, 0x6a6a6e, 5)
      for (let q = 0; q < 12; q++) { const a = (q / 12) * Math.PI * 2; dark.box(0.7, 2.6, 0.08, s.x + Math.cos(a) * 1.7, s.y + 13.4 + Math.sin(a) * 1.7, s.z + 0.5, 0xc8ccd0, 0, a + Math.PI / 2) }
      w.addPost(s.x, s.z, 1.8)
    }
  }
  place(k, m, surface('plaster', { rough: 0.95 }))
  place(k, dark, surface('wood'))
}

/** Timber bents under the trestle road, all the way down to the canyon floor. */
function trestleTimber(k: BuildKit): void {
  const { world: w, circuit: c } = k
  const br = c.branches[0]!
  const m = new Mesher()
  for (let i = 4; i < br.count - 2; i += 9) {
    if (!br.raised[i]) continue
    const p = br.samples[i]!, r = br.rights[i]!, g = w.terrainAt(p.x, p.z)
    if (p.y - g < 4) continue
    const half = br.widths[i]! / 2
    for (const s of [-1, 1]) {
      // each leg leans out as it goes down
      const top = new THREE.Vector3(p.x + r.x * s * half, p.y - 0.8, p.z + r.z * s * half)
      const foot = new THREE.Vector3(p.x + r.x * s * (half + (p.y - g) * 0.16), g - 1, p.z + r.z * s * (half + (p.y - g) * 0.16))
      m.bar(top, foot, 0.36, 0x6a4a2c, 6)
    }
    // cross ties every few metres down the bent
    for (let y = p.y - 5; y > g + 2; y -= 7) {
      const sp = half + (p.y - y) * 0.16
      m.bar(new THREE.Vector3(p.x - r.x * sp, y, p.z - r.z * sp), new THREE.Vector3(p.x + r.x * sp, y, p.z + r.z * sp), 0.2, 0x5a3e24, 5)
      m.bar(new THREE.Vector3(p.x - r.x * sp, y, p.z - r.z * sp), new THREE.Vector3(p.x + r.x * (sp - 1.1), y - 6.6, p.z + r.z * (sp - 1.1)), 0.14, 0x5a3e24, 4)
    }
  }
  if (!m.empty) place(k, m, surface('wood'))
}

/** Saguaro cactus across the dry ground: a trunk and one or two bent arms. */
function cacti(k: BuildKit): void {
  const { d } = k
  const m = new Mesher()
  for (const s of d.spots(90, 6, 120, { clear: 5 })) {
    const h = 3.2 + d.rand() * 3.4, r = 0.34 + d.rand() * 0.14, col = [0x4a7a48, 0x558650, 0x42704a][Math.floor(d.rand() * 3)]!
    m.post(r, r * 0.86, h, s.x, s.y - 0.2, s.z, col, 8)
    m.add(new THREE.SphereGeometry(r * 0.86, 8, 5), trs(s.x, s.y - 0.2 + h, s.z), col)
    const arms = Math.floor(d.rand() * 3)
    for (let q = 0; q < arms; q++) {
      const a = d.rand() * Math.PI * 2, ay = s.y + h * (0.35 + d.rand() * 0.25), out = 0.9 + d.rand() * 0.5, up = 1 + d.rand() * 1.6
      const ex = s.x + Math.cos(a) * out, ez = s.z + Math.sin(a) * out
      m.bar(new THREE.Vector3(s.x, ay, s.z), new THREE.Vector3(ex, ay + 0.2, ez), r * 0.6, col, 6)
      m.post(r * 0.6, r * 0.52, up, ex, ay + 0.1, ez, col, 6)
      m.add(new THREE.SphereGeometry(r * 0.52, 6, 4), trs(ex, ay + 0.1 + up, ez), col)
    }
  }
  if (!m.empty) place(k, m, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.85 }))
}

/** Rock spires standing on the canyon floor and along the rims: stacked, leaning drums of banded stone. */
function spires(k: BuildKit): void {
  const { world: w, d } = k
  const m = new Mesher()
  const cols = [0xc8643c, 0xd87a4c, 0xb85a36, 0xe08a58]
  for (const s of d.spots(26, 16, 120, { clear: 14 })) {
    const tall = 9 + d.rand() * 16, base = 2.2 + d.rand() * 2.2
    let y = s.y - 1, r = base, ox = 0, oz = 0
    const n = 4 + Math.floor(d.rand() * 4)
    for (let q = 0; q < n; q++) {
      const hh = tall / n * (0.7 + d.rand() * 0.6)
      const r1 = r * (0.74 + d.rand() * 0.22)
      m.post(r, r1, hh, s.x + ox, y, s.z + oz, cols[(q + Math.floor(d.rand() * 2)) % cols.length]!, 9)
      y += hh
      r = r1 * (q === n - 2 ? 1.5 : 1.04) // a cap rock, wider than the neck under it
      ox += (d.rand() - 0.5) * 0.6
      oz += (d.rand() - 0.5) * 0.6
    }
    w.addPost(s.x, s.z, base)
  }
  if (!m.empty) place(k, m, surface('rock', { rough: 0.95 }))
}
