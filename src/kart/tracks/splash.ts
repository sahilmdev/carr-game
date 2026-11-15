import * as THREE from 'three'
import { canvasTexture, fbm2, smooth, softDot, trs } from '../../game/biomes/kit'
import { Mesher, place, surface } from '../art/arch'
import { mountainRing } from '../art/terrain'
import type { Circuit } from '../Circuit'
import type { Zone } from '../World'
import type { BuildKit, TrackDef, TrackPoint } from '../types'
import { arrows, gantry, roadZones } from './parts'

/*
 * Splash Falls: a real water park round a rounded rocky mountain, three
 * waterfalls pouring down its sides into blue lagoons, and a temple slide
 * tower on its summit you can see from everywhere.
 *
 * Up the mountain road past the falls to the tower, then pick a slide: the
 * Plunge (a closed tube straight down the mountain face, steep and very fast)
 * or the Corkscrew (a long closed tube spiralling round the mountain). Both
 * are tubes you can ride all the way round, up the walls as on a real slide.
 * They empty into the splash pool, then the Bowl (round its banked wall, out
 * the long way or the short chute), the lazy river past the lagoon, and home;
 * or jump the boomerang wall over the river bend if you have the speed.
 *
 * Each lap more water: lap 2 the slides and currents run faster, the last
 * lap the bowl spins harder and the splashes are bigger.
 */

const M = { x: 0, z: 0, R: 240, H: 50 }
/** The mountain's height at a point: a rounded dome, rocky, never a spike. */
const dome = (x: number, z: number): number => {
  const r = Math.hypot(x - M.x, z - M.z) / M.R
  return r >= 1 ? 0 : M.H * Math.pow(1 - r * r, 1.5)
}
const BOWL = { x: 250, z: 330, r: 46 }

const P = (x: number, y: number, z: number, o?: TrackPoint[3]): TrackPoint => [x, y, z, o]
/** A slide: a closed tube you can drive round, painted fibreglass with water running in it. */
const SLIDE = (r: number): TrackPoint[3] => ({ raised: true, tube: r, w: 12, rail: 'LR', deck: 'glass' })

/** The road up the mountain: round it clockwise, closing in and climbing to the summit. */
function climb(): TrackPoint[] {
  const out: TrackPoint[] = []
  const steps: [number, number][] = [[172, 254], [122, 230], [70, 196], [25, 160], [-20, 126], [-65, 94], [-110, 64], [-150, 36]]
  steps.forEach(([deg, r], q) => {
    const a = (deg * Math.PI) / 180, x = M.x + Math.cos(a) * r, z = M.z + Math.sin(a) * r
    out.push(P(x, dome(x, z) + 1.6, z, { w: 16, ...(q === 4 ? { items: true } : {}), ...(q === 7 ? { pad: 0 } : {}) }))
  })
  return out
}

/** The summit platform at the tower's foot. */
const TOP = { x: -20, z: 30, y: dome(-20, 30) + 1.8 }
/** The corkscrew's centre, radius, and the heights it drops between. */
const CORK = { x: 190, z: 80, r: 34, y0: TOP.y - 6, y1: 16 }

const POINTS: TrackPoint[] = [
  // 0: the park gates, heading for the mountain
  P(-262, 2, 300, { w: 20, items: true }),
  P(-334, 2, 200, { w: 18 }),
  // 2: up the mountain road, round past the waterfalls
  ...climb(),
  // 10: onto the summit platform at the tower; the Corkscrew leaves here
  P(TOP.x, TOP.y, TOP.z, { w: 18 }),
  // 11: the Plunge: a closed tube straight down the mountain's south-east face
  P(30, TOP.y - 4, 70, { ...SLIDE(6), pad: 0 }),
  P(90, TOP.y - 22, 120, SLIDE(6)),
  P(150, 16, 165, SLIDE(6)),
  P(195, 6, 200, SLIDE(6)),
  // 15: the splash pool (the Corkscrew lands here too): shallow water, it slows you
  P(220, 2.5, 245, { w: 24 }),
  // 16: round the Bowl's banked wall; the short chute leaves at 18
  P(BOWL.x - 40, 1, BOWL.z - 20, { w: 18, pipe: 5 }),
  P(BOWL.x - 30, 0.5, BOWL.z + 36, { w: 18, pipe: 6, bank: 10 }),
  P(BOWL.x + 30, 0.5, BOWL.z + 40, { w: 18, pipe: 6, bank: 10 }), // 18
  P(BOWL.x + 50, 0.5, BOWL.z - 10, { w: 18, pipe: 6, bank: 10, items: true }),
  P(BOWL.x + 10, 1, BOWL.z - 52, { w: 18, pipe: 5 }),
  // 21: out of the bowl and down the lazy river: an open channel, the current carries you
  P(130, 1.2, 300, { w: 20, pipe: 4, deck: 'glass' }), // the short chute rejoins
  P(40, 1.2, 380, { w: 20, pipe: 4, deck: 'glass' }), // 22: the boomerang leaves
  P(-80, 1.2, 420, { w: 20, pipe: 4, deck: 'glass', items: true }),
  P(-205, 1.2, 432, { w: 20, pipe: 4, deck: 'glass' }),
  P(-285, 2, 392, { w: 20 }), // 25: the boomerang rejoins
]

export const splash: TrackDef = {
  id: 'splash',
  name: 'Splash Falls',
  news: ['THE WATER IS RISING', 'FULL FLOOD'],
  ambience: 'coast',
  width: 18,
  bank: 2.4,
  shoulder: 14,
  accent: 0x2ad0ff,
  far: 0x6aa850,
  farY: -2,
  rails: 'steel',
  piers: 'none',
  maxBank: 0.34,
  road: { lines: 'circuit', kerbColors: [0x2ad0ff, 0xffffff], grime: 0x8a8a7a, tone: 1.05, edgeLine: 0xffffff, lift: 0.1 },
  terrain: { layers: ['grass', 'coast_sand_01', 'rock_pitted_mossy', 'brown_mud_leaves_01'], tile: [18, 14, 20, 12], tints: [0x8ac860, 0xf0dcb0, 0xb4a890, 0x8a7a5a] },
  look: {
    tod: 'midday', generatedSky: true, top: [0.18, 0.46, 0.92], horizon: [0.72, 0.86, 1.0], mix: 0.7,
    fog: [0.74, 0.86, 0.98], fogDensity: 0.00035, fogBase: 30, fogFall: 0.01, sunGlow: 0.5,
    exposure: 1.04, sun: 1.65, hemi: 1.15, bloom: 0.28, env: 1.1,
    grade: [1.16, 1.06, 0.01, 0.006, 0, 1.04, 1.02, 1.0, 0.25],
  },
  points: POINTS,
  branches: [
    {
      // the Corkscrew: a long closed tube spiralling down round the mountain,
      // wall to wall through every bend. Longer, but it never lets go of your speed
      name: 'Corkscrew', from: 10, to: 16, odds: 0.45,
      points: corkscrew(),
    },
    {
      // the short chute out of the bowl, straight down its middle
      name: 'Bowl chute', from: 18, to: 21, odds: 0.4,
      points: [
        P(BOWL.x + 8, -1, BOWL.z + 10, { ...SLIDE(5), w: 8 }),
        P(BOWL.x - 40, -2, BOWL.z + 6, SLIDE(5)),
        P(170, 0, 300, { ...SLIDE(5), w: 8 }),
      ],
    },
    {
      // the boomerang: up the curved wall and over the inside of the river's
      // bend onto the ledge. Fast enough (a boost) and you're over; not and you
      // drop into the ditch and climb out the far side
      name: 'Boomerang', from: 22, to: 25, odds: 0.3,
      points: [
        P(10, 4, 340, { w: 14, pipe: 5, pad: 0 }),
        P(-40, 7, 322, { w: 14, raised: true, rail: 'LR' }),
        // the kicker, then a ditch across the lagoon's edge: fast enough and you
        // fly it; not, and you drop down into it and climb out the far side
        P(-62, 7.5, 318, { w: 16, raised: true, rail: 'LR' }),
        P(-92, 2.2, 316, { w: 18, raised: true, rail: 'LR' }),
        P(-122, 2.6, 318, { w: 18, raised: true, rail: 'LR' }),
        P(-146, 5, 324, { w: 16, raised: true, rail: 'LR' }),
        P(-170, 3, 332, { w: 16 }),
        P(-225, 4, 362, { w: 16 }),
      ],
    },
  ],
  ground(x, z) {
    let h = 0.8 + fbm2(x * 0.01, z * 0.01) * 1.4
    // the mountain: a rounded dome with rocky ledges
    const d = dome(x, z)
    h += d + (d > 2 ? fbm2(x * 0.03 + 4, z * 0.03) * 3 * smooth(2, 20, d) : 0)
    // the bowl and the lagoon are hollows
    h -= 5 * smooth(1.2, 0.7, Math.hypot(x - BOWL.x, z - BOWL.z) / BOWL.r)
    h -= 3 * smooth(1, 0.6, Math.hypot((x + 120) / 90, (z - 260) / 50))
    // palm-covered hills round the park
    h += smooth(650, 950, Math.hypot(x, z - 100)) * (20 + fbm2(x * 0.005, z * 0.005) * 40)
    return h
  },
  splat(x, z, h, slope, roadDist, mix, tint) {
    const rock = smooth(0.4, 0.75, slope) + smooth(26, 44, h) * 0.5
    const path = smooth(14, 4, roadDist)
    mix[0] = (1 - rock) * (1 - path)
    mix[1] = path * 0.9
    mix[2] = rock
    mix[3] = 0
    tint.setRGB(1, 1, 1)
  },
  surfaceAt: () => 'grass',
  async build(k) {
    const { circuit: c, world: w, d, root } = k
    gantry(k, 'Splash Falls', '#2ad0ff')
    arrows(k, 0x2ad0ff)
    mountainRing(root, 0, 100, { inner: 1300, outer: 3000, height: 200, rock: 0x6a8a5a, seed: 53 })
    const water = waterMaterial()
    // the open channels get solid, deeper water: see-through over the pale deck it washed out white
    const river = new THREE.MeshStandardMaterial({ map: water.tex, color: 0x2ab4e8, emissive: 0x08405e, roughness: 0.22, metalness: 0, envMapIntensity: 0.4, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4 })
    slides(k, water)
    tower(k)
    const falls = waterfalls(k)
    const lagoon = lagoons(k)
    // water in the open channels (the lazy river, the bowl) running over the deck
    for (const p of c.all) {
      let i0 = -1
      for (let i = 0; i <= p.count; i++) {
        const on = i < p.count && p.deck[i] === 5 && !p.tube[i]
        if (on && i0 < 0) i0 = i
        if (!on && i0 >= 0) { waterSheet(k, p, i0, i - 1, river); i0 = -1 }
      }
    }
    // the currents: down the lazy river (and through the slides' flow)
    const currents: { z: Zone; fx: number; fz: number }[] = []
    let r0 = -1
    for (let i = 0; i <= c.count; i++) {
      const on = i < c.count && c.deck[i] === 5 && !c.tube[i]
      if (on && r0 < 0) r0 = i
      if (!on && r0 >= 0) { for (const q of roadZones(k, c, r0, i - 1, 10)) { q.z.on = true; currents.push(q) }; r0 = -1 }
    }
    // the splash pool: shallow water across the landing, slow going
    const pool = c.samples[Math.floor(c.count * 0)]!
    void pool
    for (let i = 0; i < c.count; i += 6) {
      const s = c.samples[i]!
      if (Math.hypot(s.x - 220, s.z - 245) < 40) w.patches.push({ x: s.x, z: s.z, r: 12, surface: 'mud', on: true })
    }
    // the bowl's swirl, harder every lap
    // (only over the bowl itself: wider, it pushed cars landing off the Corkscrew into the rails)
    const swirl: Zone = { x: BOWL.x, z: BOWL.z, r: BOWL.r + 4, y0: -10, y1: 8, swirl: 5, on: true }
    w.zones.push(swirl)
    d.trees('palm', d.spots(110, 12, 90, { clear: 9, test: (x, z) => dome(x, z) < 8 }), [0.9, 1.5], 0.7)
    parkDress(k)
    // where the water sounds from: the slides, the river and the bowl, and the waterfalls' pools
    const wet: THREE.Vector3[] = []
    for (const p of c.all) for (let i = 0; i < p.count; i += 10) if (p.deck[i] === 5 || p.tube[i]) wet.push(p.samples[i]!)
    for (const deg of [200, 300, 60]) { const a = (deg * Math.PI) / 180; wet.push(new THREE.Vector3(Math.cos(a) * M.R * 0.92, 0, Math.sin(a) * M.R * 0.92)) }
    k.onFrame((f) => {
      const last = f.totalLaps > 1 && f.lap >= f.totalLaps
      let dw = 1e9
      for (const v of wet) dw = Math.min(dw, Math.hypot(v.x - f.player.x, v.z - f.player.z))
      k.loop('water', (0.2 + 0.8 * Math.max(0, Math.min(1, 1 - (dw - 6) / 110)) ** 1.5) * (f.lap >= 2 ? 1 : 0.85))
      // one change at a time: lap 2 the water runs faster, the last lap the bowl spins harder
      const flow = f.lap >= 2 ? 1 : 0
      water.tex.offset.y = -f.time * (1.4 + flow * 0.8)
      for (const q of currents) { const sp = 7 + flow * 6; q.z.vx = q.fx * sp; q.z.vz = q.fz * sp }
      swirl.swirl = last ? 11 : 6
      falls(f.time, flow)
      lagoon(f.time, last)
    })
  },
}

/** The Corkscrew: a closed tube winding down round the mountain from the summit to the splash pool. */
function corkscrew(): TrackPoint[] {
  const out: TrackPoint[] = []
  // out along the east ridge, held high on legs as the mountain falls away
  out.push(P(50, TOP.y - 1, 22, { ...SLIDE(5.5), pad: 0 }))
  out.push(P(118, TOP.y - 3, 34, SLIDE(5.5)))
  // one full turn of the corkscrew round its tower, dropping hard
  const C = CORK, n = 8
  for (let q = 0; q <= n; q++) {
    const u = q / n, a = -Math.PI / 2 + u * Math.PI * 2
    out.push(P(C.x + Math.cos(a) * C.r, C.y0 + (C.y1 - C.y0) * u, C.z + Math.sin(a) * C.r, { ...SLIDE(5.5), ...(q === 4 ? { items: true } : {}) }))
  }
  // out of the bottom and down to the bowl, heading in the same way as the main road
  out.push(P(232, 9, 120, SLIDE(5.5)))
  out.push(P(226, 5, 196, SLIDE(5.5)))
  out.push(P(200, 3, 272, { w: 18 }))
  return out
}
/** Running water: bright blue with white streaks, scrolling down the slide. */
function waterMaterial(): { mat: THREE.MeshStandardMaterial; tex: THREE.CanvasTexture } {
  const tex = canvasTexture(128, 256, (g, W, H) => {
    g.fillStyle = '#2aa8e0'; g.fillRect(0, 0, W, H)
    for (let q = 0; q < 70; q++) {
      g.strokeStyle = `rgba(255,255,255,${0.15 + Math.random() * 0.35})`
      g.lineWidth = 1 + Math.random() * 2
      const x = Math.random() * W, y = Math.random() * H
      g.beginPath(); g.moveTo(x, y); g.quadraticCurveTo(x + 6, y + 20, x + Math.random() * 8 - 4, y + 40 + Math.random() * 40); g.stroke()
    }
  })
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping
  const mat = new THREE.MeshStandardMaterial({ map: tex, color: 0x2a8ccc, emissive: 0x021a30, envMapIntensity: 0.55, side: THREE.DoubleSide, transparent: true, opacity: 0.9, roughness: 0.2, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4 })
  return { mat, tex }
}

/** A ribbon of water laid over a stretch of open road, following its curve and banks. */
function waterSheet(k: BuildKit, c: Circuit, i0: number, i1: number, mat: THREE.Material): void {
  // a sheet lying in the bottom of the channel, following its curve up the
  // sides a little (spanning wall top to wall top it was a lid over your head)
  const pos: number[] = [], uv: number[] = [], idx: number[] = []
  const v = new THREE.Vector3()
  const COLS = 8
  let along = 0
  for (let i = i0; i <= i1; i++) {
    const half = (c.widths[i]! / 2) * 0.82
    if (i > i0) along += c.samples[i]!.distanceTo(c.samples[i - 1]!)
    for (let q = 0; q <= COLS; q++) {
      const lat = (q / COLS * 2 - 1) * half
      c.at(i, lat, 0.25, v)
      pos.push(v.x, v.y + c.lift(i, lat), v.z)
      uv.push(q / COLS, along / 18)
    }
    if (i > i0) {
      const a = (i - i0 - 1) * (COLS + 1), b = a + COLS + 1
      for (let q = 0; q < COLS; q++) idx.push(a + q, b + q, a + q + 1, a + q + 1, b + q, b + q + 1)
    }
  }
  const g = new THREE.BufferGeometry()
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3))
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2))
  g.setIndex(idx)
  g.computeVertexNormals()
  const m = new THREE.Mesh(g, mat)
  m.renderOrder = 1
  m.userData['keep'] = true
  k.root.add(m)
}

/**
 * The slides: every tube section drawn as a real fibreglass slide, a round
 * shell in bright bands with a sheet of water running round its bottom, on
 * steel legs down to the ground.
 */
function slides(k: BuildKit, water: { mat: THREE.MeshStandardMaterial }): void {
  const { root, world: w } = k
  const cols = [0xff4a6a, 0xffd23a, 0x2ad0ff, 0x6ae06a, 0xff8a2a]
  const legs = new Mesher(), rims = new Mesher()
  let band = 0
  for (const c of k.circuit.all) {
    const n = c.count, SEG = 28
    const runs: [number, number][] = []
    for (let i = 0; i < n; i++) {
      if (!c.tube[i] || (i > 0 && c.tube[i - 1])) continue
      let j = i
      while (j + 1 < n && c.tube[j + 1]) j++
      runs.push([i, j])
    }
    for (const [i0, i1] of runs) {
      const pos: number[] = [], col: number[] = [], idx: number[] = []
      const wpos: number[] = [], wuv: number[] = [], widx: number[] = []
      let rows = 0, along = 0
      for (let i = i0; i <= i1; i += 2) {
        const p = c.samples[i]!, r = c.rights[i]!, R = c.tube[i]! + 0.35
        if (i > i0) along += 2 * (c.length / c.count)
        const cc = new THREE.Color(cols[(band + Math.floor((i - i0) / 18)) % cols.length]!)
        for (let s = 0; s <= SEG; s++) {
          const a = (s / SEG) * Math.PI * 2, ca = Math.cos(a), sa = Math.sin(a)
          pos.push(p.x + r.x * sa * R, p.y + R - 0.35 - ca * R, p.z + r.z * sa * R)
          // the inside a touch lighter than the outside band colour
          col.push(cc.r, cc.g, cc.b)
        }
        // the water: a sheet round the bottom third of the tube
        for (let s = 0; s <= 8; s++) {
          const a = -0.9 + (s / 8) * 1.8, Rw = R - 0.45
          wpos.push(p.x + r.x * Math.sin(a) * Rw, p.y + R - 0.35 - Math.cos(a) * Rw, p.z + r.z * Math.sin(a) * Rw)
          wuv.push(s / 8, along / 14)
        }
        if (rows > 0) {
          const b = (rows - 1) * (SEG + 1), e = rows * (SEG + 1)
          for (let s = 0; s < SEG; s++) idx.push(b + s, e + s, b + s + 1, b + s + 1, e + s, e + s + 1)
          const wb = (rows - 1) * 9, we = rows * 9
          for (let s = 0; s < 8; s++) widx.push(wb + s, we + s, wb + s + 1, wb + s + 1, we + s, we + s + 1)
        }
        rows++
        if ((i - i0) % 14 === 0) {
          const yaw = Math.atan2(-c.tangents[i]!.x, -c.tangents[i]!.z)
          rims.add(new THREE.TorusGeometry(R + 0.15, 0.22, 6, 28), trs(p.x, p.y + R - 0.35, p.z, yaw, 1), 0xf2f2f2)
          const g = w.terrainAt(p.x, p.z)
          if (p.y - g > 2) legs.post(0.35, 0.45, p.y - g, p.x, g, p.z, 0xd8dce4, 8)
        }
      }
      band++
      const g = new THREE.BufferGeometry()
      g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3))
      g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3))
      g.setIndex(idx)
      g.computeVertexNormals()
      const shell = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.35, metalness: 0.05, side: THREE.DoubleSide, transparent: true, opacity: 0.9 }))
      shell.userData['keep'] = true
      shell.frustumCulled = false
      root.add(shell)
      const wg = new THREE.BufferGeometry()
      wg.setAttribute('position', new THREE.Float32BufferAttribute(wpos, 3))
      wg.setAttribute('uv', new THREE.Float32BufferAttribute(wuv, 2))
      wg.setIndex(widx)
      wg.computeVertexNormals()
      const wm = new THREE.Mesh(wg, water.mat)
      wm.userData['keep'] = true
      wm.frustumCulled = false
      wm.renderOrder = 2
      root.add(wm)
    }
  }
  place(k, rims, surface('paint', { rough: 0.3 }), false).userData['keep'] = true
  place(k, legs, surface('metal', { rough: 0.4, metal: 0.6 }))
}

/** The temple slide tower on the summit: stepped stone, columns, a bright roof, flags. */
function tower(k: BuildKit): void {
  const { world: w } = k
  const m = new Mesher()
  const x = TOP.x - 40, z = TOP.z - 22, y = w.terrainAt(x, z)
  for (let q = 0; q < 4; q++) m.box(24 - q * 4.5, 5, 24 - q * 4.5, x, y + 2.5 + q * 5, z, [0xd8c8a0, 0xc8b890, 0xd8c8a0, 0xc8b890][q]!)
  for (const [ox, oz] of [[-4, -4], [4, -4], [-4, 4], [4, 4]]) m.post(0.7, 0.7, 10, x + ox!, y + 20, z + oz!, 0xf2ead8, 10)
  m.add(new THREE.ConeGeometry(9, 9, 4), trs(x, y + 34.5, z, Math.PI / 4), 0xd8442a)
  m.post(0.15, 0.15, 10, x, y + 39, z, 0xf2f2f2, 6)
  m.box(3.5, 2, 0.1, x + 1.8, y + 47, z, 0x2ad0ff)
  place(k, m, surface('stone', { rough: 0.7 }))
  w.addBox(x, z, 12, 12)
}

/** Three waterfalls down the mountain's sides, a curtain of moving water into a pool. */
function waterfalls(k: BuildKit): (t: number, flow: number) => void {
  const { root, world: w } = k
  const tex = canvasTexture(64, 256, (g, W, H) => {
    g.fillStyle = 'rgba(220,240,255,0.55)'; g.fillRect(0, 0, W, H)
    for (let q = 0; q < 90; q++) {
      g.fillStyle = `rgba(255,255,255,${0.2 + Math.random() * 0.6})`
      g.fillRect(Math.random() * W, Math.random() * H, 1 + Math.random() * 2, 8 + Math.random() * 30)
    }
  })
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping
  const mat = new THREE.MeshBasicMaterial({ map: tex, transparent: true, opacity: 0.85, side: THREE.DoubleSide, depthWrite: false })
  const spray: THREE.Sprite[] = []
  for (const deg of [200, 300, 60]) {
    const a = (deg * Math.PI) / 180
    const top = 0.25, bot = 0.92
    const x0 = M.x + Math.cos(a) * M.R * top, z0 = M.z + Math.sin(a) * M.R * top
    const x1 = M.x + Math.cos(a) * M.R * bot, z1 = M.z + Math.sin(a) * M.R * bot
    // a ribbon down the slope, hugging the ground just above it
    const pos: number[] = [], uv: number[] = [], idx: number[] = []
    const N = 24, wdt = 9
    const rx = -Math.sin(a), rz = Math.cos(a)
    for (let q = 0; q <= N; q++) {
      const u = q / N, x = x0 + (x1 - x0) * u, z = z0 + (z1 - z0) * u, y = w.terrainAt(x, z) + 0.6
      for (const s of [-1, 1]) { pos.push(x + rx * s * wdt / 2, y, z + rz * s * wdt / 2); uv.push(s < 0 ? 0 : 1, u * 6) }
      if (q > 0) { const b = (q - 1) * 2; idx.push(b, b + 2, b + 1, b + 1, b + 2, b + 3) }
    }
    const g = new THREE.BufferGeometry()
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3))
    g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2))
    g.setIndex(idx)
    const fm = new THREE.Mesh(g, mat)
    fm.renderOrder = 2
    root.add(fm)
    for (let q = 0; q < 6; q++) {
      const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: softDot(), color: 0xffffff, transparent: true, opacity: 0.4, depthWrite: false }))
      sp.position.set(x1 + (Math.random() - 0.5) * 10, w.terrainAt(x1, z1) + 2 + q, z1 + (Math.random() - 0.5) * 10)
      sp.scale.setScalar(8 + q * 2)
      root.add(sp)
      spray.push(sp)
    }
  }
  return (t, flow) => {
    tex.offset.y = t * (1.2 + flow * 0.6)
    spray.forEach((s, q) => { s.material.opacity = 0.3 + Math.sin(t * 3 + q) * 0.1 })
  }
}

/** The lagoons at the mountain's foot: clear blue water, the splash pool and the bowl's water. */
function lagoons(k: BuildKit): (t: number, last: boolean) => void {
  const { root } = k
  const mat = new THREE.MeshStandardMaterial({ color: 0x3ad0f0, roughness: 0.05, metalness: 0.1, transparent: true, opacity: 0.72, depthWrite: false })
  const add = (x: number, z: number, rx: number, rz: number, y: number) => {
    const m = new THREE.Mesh(new THREE.CircleGeometry(1, 48), mat)
    m.rotation.x = -Math.PI / 2
    m.scale.set(rx, rz, 1)
    m.position.set(x, y, z)
    root.add(m)
    return m
  }
  add(-120, 260, 85, 46, -1.6)
  add(220, 245, 34, 26, 1.9)
  for (const deg of [200, 300, 60]) {
    const a = (deg * Math.PI) / 180
    add(M.x + Math.cos(a) * M.R * 1.02, M.z + Math.sin(a) * M.R * 1.02, 24, 18, 0.4)
  }
  const splashes: THREE.Sprite[] = []
  for (let q = 0; q < 10; q++) {
    const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: softDot(), color: 0xffffff, transparent: true, opacity: 0, depthWrite: false }))
    sp.position.set(205 + (q % 5) * 6, 3, 225 + Math.floor(q / 5) * 8)
    root.add(sp)
    splashes.push(sp)
  }
  return (t, last) => splashes.forEach((s, q) => {
    const u = (t * 0.8 + q * 0.37) % 1
    s.scale.setScalar((3 + u * 6) * (last ? 1.7 : 1))
    s.material.opacity = (1 - u) * (last ? 0.6 : 0.35)
  })
}

/** Umbrellas and loungers round the lagoons, and a big entrance arch. */
function parkDress(k: BuildKit): void {
  const { d } = k
  const m = new Mesher()
  const cols = [0xff4a6a, 0xffd23a, 0x2ad0ff, 0xff8a2a, 0x6ae06a]
  for (const s of d.spots(70, 8, 40, { clear: 5, test: (x, z) => dome(x, z) < 4 })) {
    const col = cols[Math.floor(d.rand() * cols.length)]!
    m.post(0.08, 0.08, 2.6, s.x, s.y, s.z, 0xe8e8e8, 6)
    m.add(new THREE.ConeGeometry(1.8, 0.7, 10), trs(s.x, s.y + 2.8, s.z), col)
    m.box(1.8, 0.25, 0.7, s.x + 1.4, s.y + 0.35, s.z, 0xf2f2f2, d.rand() * 6)
  }
  place(k, m, surface('paint', { rough: 0.6 }))
}
