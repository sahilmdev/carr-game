import * as THREE from 'three'
import { canvasTexture, fbm2, smooth, softDot, trs } from '../../game/biomes/kit'
import { Mesher, place, surface } from '../art/arch'
import { forest, grass } from '../art/foliage'
import type { Zone } from '../World'
import type { BuildKit, FrameInfo, PointOpts, TrackDef, TrackPoint } from '../types'
import { arrows, gantry, mist, roadZones } from './parts'
import { sampleAt } from './ribbon'

/*
 * Waterfall Ladder: a jungle gorge where a river comes down in a chain of four
 * waterfalls, one pool above the next.
 *
 * Up: the road climbs the gorge on wet rock shelves that run across the foot
 * of each fall, behind the falling water, from one pool to the next, and at
 * the top end of every shelf it pushes out through the edge of the fall.
 * Across: a stone ford over the river above the falls, the current shoving you
 * towards the lip. Down: straight down the middle of the river, off the lip of
 * each fall and into the pool below, four times. The falling water pushes you
 * down and slows you as you go off each lip.
 *
 * The shortcut: along the east rim from the top and off the cliff on wings,
 * a huge glide straight down into the lowest pool.
 *
 * Lap 2: the falls run heavier and push harder. Last lap: the river is in
 * flood, the falls at their heaviest and the ford running fast.
 */

/** Each fall's face, from the bottom up: the pool below it lies to the south (higher z). */
const FACE = [300, 40, -220, -480]
const TIER = 20
const POOL_HALF = 70
const GORGE_HALF = 120
const Y = (k: number): number => k * TIER
/** Banks beside the pools, a step above the water. */
const BANK = (k: number): number => Y(k) + 1.5
/** The road down the middle of each pool: a stone causeway just above the water. */
const WAY = (k: number): number => Y(k) + 0.45
const POOL0_END = FACE[0]! + 260
const SEA = -6

const R: PointOpts = { raised: true }
const LEDGE: PointOpts = { raised: true, w: 14, deck: 'dirt', rail: 'LR' }
/** Where a shelf meets a bank: wider, open, a wide turn in. */
const CORNER: PointOpts = { raised: true, w: 17, deck: 'dirt', rail: '' }
const pts: TrackPoint[] = []
const P = (x: number, y: number, z: number, o?: PointOpts): number => { pts.push([x, y, z, o]); return pts.length - 1 }

// ── up the ladder: a bank, then a shelf across the foot of each fall
const mark: Record<string, number> = {}
P(100, BANK(0), FACE[0]! + 160, { w: 20 })
P(102, BANK(0), FACE[0]! + 80, { pad: 0 })
for (let k = 0; k < 4; k++) {
  const s = k % 2 === 0 ? 1 : -1, f = FACE[k]!
  if (k > 0) {
    P(s * 102, BANK(k), f + 200, { w: 18 })
    P(s * 104, BANK(k), f + 78, { w: 18, ...(k === 1 ? { items: true } : k === 2 ? { pad: 0 } : {}) })
  }
  mark[`ledge${k}`] = P(s * 92, BANK(k) + 0.5, f + 18, CORNER)
  P(s * 30, BANK(k) + 6.8, f + 8.5, LEDGE)
  P(-s * 30, BANK(k) + 13.6, f + 8.5, LEDGE)
  mark[`ledgeEnd${k}`] = P(-s * 92, BANK(k + 1) - 0.3, f + 18, CORNER)
  // round onto the bank above, still on the shelf until it's over the top of the face
  P(-s * 100, BANK(k + 1), f - 16, { raised: true, w: 18 })
}
// ── the top: up the east bank above the falls, across the ford, back down the west bank to the lip
P(102, BANK(4), FACE[3]! - 60, { w: 18 })
P(100, BANK(4), FACE[3]! - 140, { w: 18, pad: 0 })
mark['ford0'] = P(54, Y(4) + 0.55, FACE[3]! - 196, { raised: true, w: 16, deck: 'dirt' })
P(-54, Y(4) + 0.55, FACE[3]! - 196, { raised: true, w: 16, deck: 'dirt', items: true })
mark['ford1'] = P(-100, BANK(4), FACE[3]! - 140, { w: 18 })
P(-56, BANK(4), FACE[3]! - 80, { w: 18 })
mark['top'] = P(0, WAY(4), FACE[3]! - 40, { ...R, w: 18, deck: 'dirt', pad: 0 })
// ── down the falls: off each lip and into the pool below
for (let k = 3; k >= 0; k--) {
  const f = FACE[k]!
  // (level right up to the lip, and level again after the landing: no dip under the water)
  if (k < 3) P(0, WAY(k + 1), f - 36, { ...R, w: 18, deck: 'dirt', pad: 0 })
  mark[`lip${k}`] = P(0, WAY(k + 1), f - 3, { ...R, w: 18, deck: 'dirt' })
  // off the lip level (a ramp that dips first throws you down into the pool), and the
  // road picks up again only near the water: fall short and you splash down in the pool
  P(0, Y(k) + 19.6, f + 30, { ...R, gap: true })
  P(0, Y(k) + 8, f + 64, { ...R, gap: true })
  mark[`land${k}`] = P(0, WAY(k), f + 90, { ...R, w: 22, deck: 'dirt' })
  P(0, WAY(k), f + 126, { ...R, w: 20, deck: 'dirt' })
  if (k > 0) P(0, WAY(k), f + 190, { ...R, w: 18, deck: 'dirt', ...(k === 2 ? { items: true } : { pad: 0 }) })
}
mark['pool0'] = P(0, WAY(0), FACE[0]! + 200, { ...R, w: 18, deck: 'dirt', items: true })
// ── out of the gorge, round through the jungle below it and back to the bottom pool
P(-30, 1.2, POOL0_END + 50)
P(-130, 2.5, POOL0_END + 130, { pad: 0 })
P(30, 3, POOL0_END + 220, { items: true })
P(200, 2.5, POOL0_END + 120)
P(130, 1.6, POOL0_END - 10)

const POINTS = pts

export const waterfall: TrackDef = {
  id: 'waterfall',
  biome: 'tropical',
  name: 'Waterfall Ladder',
  news: ['THE FALLS RUN HEAVIER', 'THE RIVER IS IN FLOOD'],
  ambience: 'jungle',
  width: 18,
  bank: 2,
  shoulder: 14,
  accent: 0x5ad8c0,
  booms: false,
  rails: 'wood',
  piers: 'none',
  sea: SEA,
  far: 0x2a4a2a,
  farY: -30,
  road: { lines: 'plain', kerb: false, grime: 0x4a4030, tone: 0.95, dirt: 'brown_mud_leaves_01', wood: 0.8, lift: 0.02 },
  terrain: { layers: ['forest_floor', 'brown_mud_leaves_01', 'rock_pitted_mossy', 'grass'], tile: [12, 9, 16, 24], tints: [0xb8c898, 0xb0a888, 0x7e8c7a, 0x9ab470] },
  look: {
    tod: 'morning', top: [0.3, 0.52, 0.8], horizon: [0.82, 0.9, 0.86], mix: 0.5,
    fog: [0.5, 0.66, 0.6], fogDensity: 0.0007, fogBase: 20, fogFall: 0.02, sunGlow: 0.35,
    exposure: 0.98, sun: 1.3, hemi: 0.95, bloom: 0.24, shafts: 0.4, wet: 0.35,
    grade: [1.22, 1.12, 0, 0.004, 0.004, 0.97, 1.03, 0.94, 0.32],
  },
  intro: [
    { a: [260, 150, 520], b: [160, 130, 200], la: [0, 20, 300], lb: [0, 30, 60] },
    { a: [-260, 170, -240], b: [-120, 150, -560], la: [0, 60, -220], lb: [0, 80, -480] },
  ],
  points: POINTS,
  branches: [{
    // the east rim: off the cliff on wings and down into the lowest pool
    name: 'Cliff glide', from: mark['ledgeEnd3']!, to: mark['pool0']!, odds: 0.3,
    points: [
      [174, 86, FACE[3]! + 40, { w: 12 }],
      [182, 86, FACE[2]! + 60, { w: 11 }],
      [178, 86, FACE[1]! - 70, { w: 11, pad: 0 }],
      [168, 86, FACE[1]!, { w: 12 }],
      [140, 78, FACE[1]! + 50, { raised: true, gap: true, glide: true }],
      [100, 58, FACE[1]! + 130, { raised: true, gap: true, glide: true }],
      [64, 34, FACE[1]! + 210, { raised: true, gap: true, glide: true }],
      [32, 12, FACE[0]! + 50, { raised: true, gap: true, glide: true }],
      [16, WAY(0), FACE[0]! + 140, { raised: true, w: 22, deck: 'dirt' }],
    ],
  }],
  ground(x, z) {
    // the steps of the ladder, one per fall
    let tier = 0
    for (const f of FACE) tier += smooth(f + 2.5, f - 2.5, z)
    const base = tier * TIER
    const n = fbm2(x * 0.01, z * 0.01)
    const ax = Math.abs(x)
    const inGorge = z < POOL0_END + 30
    // the pools and the river: a shallow basin, its floor under the water
    const pool = smooth(POOL_HALF + 6, POOL_HALF - 4, ax) * (inGorge ? 1 : smooth(POOL0_END + 90, POOL0_END + 30, z))
    let h = base + 1.5 - pool * 2.3
    // the gorge walls: tall to the west, a lower shelf to the east the rim road runs along
    const eastTop = z < FACE[1]! + 20 ? 86 : THREE.MathUtils.lerp(86, 24, smooth(FACE[1]! + 20, FACE[1]! + 110, z))
    const top = x < 0 ? 118 + n * 16 : eastTop + n * 3
    const wall = smooth(GORGE_HALF, GORGE_HALF + 42, ax) * (inGorge ? 1 : smooth(POOL0_END + 140, POOL0_END + 30, z))
    h = THREE.MathUtils.lerp(h, Math.max(h, top), wall)
    // out past the walls: rolling jungle
    if (ax > GORGE_HALF + 42) h = Math.max(h, top + fbm2(x * 0.004, z * 0.004) * 18)
    // below the gorge: low jungle round the river
    if (!inGorge) h = Math.max(h - 0.2, THREE.MathUtils.lerp(h, 2 + n * 4, smooth(POOL0_END + 30, POOL0_END + 110, z)) * (1 - pool * 0.4))
    // far hills all round
    h += smooth(900, 1500, Math.hypot(x, z + 100)) * (90 + n * 80)
    return h
  },
  splat(_x, _z, h, slope, roadDist, mix, tint) {
    const rock = smooth(0.28, 0.55, slope)
    mix[0] = (1 - rock) * 0.7
    mix[1] = smooth(10, 3, roadDist) * 0.8 * (1 - rock)
    mix[2] = rock
    mix[3] = (1 - rock) * 0.5 * smooth(4, 20, h)
    tint.setRGB(1, 1, 1)
  },
  surfaceAt(x, z) {
    // wading in a pool off the causeway: slow
    return Math.abs(x) < POOL_HALF - 2 && z < POOL0_END ? 'mud' : 'grass'
  },
  async build(k) {
    const { circuit: c, d } = k
    gantry(k, 'Waterfall Ladder', '#5ad8c0')
    arrows(k, 0x5ad8c0)
    const at = (n: number): number => sampleAt(c, POINTS[n]![0], POINTS[n]![1], POINTS[n]![2])

    const pools = poolWater(k)
    const falls = curtains(k)
    shelves(k, [0, 1, 2, 3].map((q) => [at(mark[`ledge${q}`]!) - 2, at(mark[`ledgeEnd${q}`]!) + 2] as [number, number]))
    causeway(k)
    const ford = fordStones(k, at(mark['ford0']!) - 3, at(mark['ford1']!) + 3)

    // ── the falls push you down and back as you go off each lip
    const lipZones: Zone[] = []
    for (let q = 0; q < 4; q++) {
      const f = FACE[q]!
      const z: Zone = { x: 0, z: f + 10, r: 0, hx: POOL_HALF, hz: 14, cos: 1, sin: 0, y0: Y(q) - 2, y1: Y(q + 1) + 8, air: true, vz: 0, rise: 0, on: true }
      k.world.zones.push(z)
      lipZones.push(z)
    }
    // ── and where each shelf comes out through the edge of its fall: a hard shove of water
    const shelfZones = [0, 1, 2, 3].map((q) => {
      const s = q % 2 === 0 ? 1 : -1, f = FACE[q]!
      const z: Zone = { x: -s * 52, z: f + 11, r: 0, hx: 22, hz: 9, cos: 1, sin: 0, y0: Y(q) + 8, y1: Y(q + 1) + 8, vx: 0, vz: 0, on: true }
      k.world.zones.push(z)
      return { z, s }
    })
    // ── the river runs over the ford and along the approach to the top lip
    const current = [...roadZones(k, c, at(mark['ford0']!), at(mark['ford1']!), 8), ...roadZones(k, c, at(mark['top']!) - 6, at(mark['lip3']!) - 2, 8)]

    // ── jungle
    const dry = (x: number, z: number, y: number): boolean => !(Math.abs(x) < POOL_HALF + 4 && z < POOL0_END + 20) && y > 1
    const steep = (x: number, z: number): boolean => { const e = 3; return Math.abs(k.world.terrainAt(x + e, z) - k.world.terrainAt(x - e, z)) + Math.abs(k.world.terrainAt(x, z + e) - k.world.terrainAt(x, z - e)) > 3.2 }
    forest(k, 'rainforest', d.spots(420, 10, 80, { clear: 9, test: (x, z, y) => dry(x, z, y) && !steep(x, z) }), { scale: [0.8, 1.3], tints: [0xe8f0d0, 0xc8e0b0, 0xf0f4c8] })
    forest(k, 'rainforest', d.spots(520, 80, 340, { clear: 40, test: (x, z, y) => dry(x, z, y) && !steep(x, z) }), { scale: [0.9, 1.5], solid: 0, tints: [0xe0ecc8, 0xc4dcac] })
    grass(k, { density: 2.4, reach: 16, height: [0.7, 1.4], colors: [0x5f9a48, 0x4f8a3e, 0x74aa50, 0x3f7a38], test: (x, z, y) => dry(x, z, y) && !steep(x, z) })
    d.prop('fern_02', d.spots(140, 2, 18, { clear: 1.5, test: (x, z, y) => dry(x, z, y) && !steep(x, z) }).map((s) => trs(s.x, s.y, s.z, d.rand() * 6, 1.8 + d.rand() * 2.2)))
    // mossy boulders round the pools (proper sandstone boulders, tinted with moss)
    const moss = new THREE.Color(0.62, 0.7, 0.56)
    d.prop('bk:namaqualand_boulder_03', d.spots(26, 4, 26, { clear: 5, test: (x, z, y) => dry(x, z, y) && !steep(x, z) }).map((s) => trs(s.x, s.y - 0.6, s.z, d.rand() * 6, 1.4 + d.rand() * 2)), 1, moss)

    k.onFrame((f: FrameInfo) => {
      const last = f.totalLaps > 1 && f.lap >= f.totalLaps
      const heavy = last ? 1 : f.lap >= 2 ? 0.6 : 0.25
      falls(f, heavy)
      pools(f)
      ford(f, heavy)
      for (const z of lipZones) { z.rise = -(4 + heavy * 10); z.vz = -(2 + heavy * 4) }
      for (const { z, s } of shelfZones) { z.vx = s * (5 + heavy * 8); z.vz = 2 + heavy * 3 }
      // towards the lip: downstream is +z
      for (const q of current) { q.z.on = true; q.z.vx = 0; q.z.vz = 3 + heavy * 4 }
      // the roar of water: louder near any fall
      const p = f.player
      let near = 0
      for (const fz of FACE) near = Math.max(near, 1 - Math.hypot(p.x, (p.z - fz) * 1.4) / 160)
      k.loop('water', 0.25 + Math.max(0, near) * 0.6)
    })
  },
}

// ───────────────────────────── water

/** Water that ripples: a teal tint, a scrolling ripple normal map, and a bright sky sheen. */
function waterMaterial(color: number, opacity: number): { mat: THREE.MeshStandardMaterial; nor: THREE.Texture } {
  const nor = canvasTexture(256, 256, (g, W, H) => {
    g.fillStyle = 'rgb(128,128,255)'; g.fillRect(0, 0, W, H)
    for (let q = 0; q < 220; q++) {
      const x = Math.random() * W, y = Math.random() * H, r = 6 + Math.random() * 22
      const gr = g.createRadialGradient(x, y, 0, x, y, r)
      gr.addColorStop(0, 'rgba(150,150,255,0.5)'); gr.addColorStop(0.6, 'rgba(110,110,255,0.35)'); gr.addColorStop(1, 'rgba(128,128,255,0)')
      g.fillStyle = gr; g.beginPath(); g.arc(x, y, r, 0, 6.3); g.fill()
    }
  }, false)
  nor.wrapS = nor.wrapT = THREE.RepeatWrapping
  nor.repeat.set(10, 10)
  const mat = new THREE.MeshStandardMaterial({ color, roughness: 0.32, metalness: 0, normalMap: nor, normalScale: new THREE.Vector2(0.6, 0.6), transparent: true, opacity, envMapIntensity: 0.3, depthWrite: false })
  return { mat, nor }
}

/** A sheet of water on each pool and on the river above the falls; ripples drifting downstream. */
function poolWater(k: BuildKit): (f: FrameInfo) => void {
  const { root } = k
  const { mat, nor } = waterMaterial(0x0f5a5a, 0.93)
  // pool k lies between face k and the face below it (or the gorge mouth)
  const edges = [POOL0_END + 70, ...FACE]
  for (let q = 0; q <= 4; q++) {
    const z1 = edges[q]!, z0 = q < 4 ? edges[q + 1]! : -1100
    const len = z1 - z0
    const m = new THREE.Mesh(new THREE.PlaneGeometry(POOL_HALF * 2 + 12, len).rotateX(-Math.PI / 2), mat)
    m.position.set(0, Y(q) + 0.12, (z0 + z1) / 2)
    m.renderOrder = 1
    m.userData['keep'] = true
    root.add(m)
  }
  // the river below the gorge, winding off south through the jungle
  const low = new THREE.Mesh(new THREE.CircleGeometry(220, 40).rotateX(-Math.PI / 2), mat)
  low.position.set(0, 0.12, POOL0_END + 160)
  low.userData['keep'] = true
  root.add(low)
  return (f) => { nor.offset.y = f.time * 0.06; nor.offset.x = Math.sin(f.time * 0.2) * 0.02 }
}

/** Falling water: long streaks running down, two layers at different speeds. */
function streakTexture(): THREE.CanvasTexture {
  const t = canvasTexture(256, 512, (g, W, H) => {
    g.clearRect(0, 0, W, H)
    g.fillStyle = 'rgba(220,245,245,0.35)'; g.fillRect(0, 0, W, H)
    for (let q = 0; q < 260; q++) {
      const x = Math.random() * W, w = 1 + Math.random() * 5, y = Math.random() * H, h = 40 + Math.random() * 200
      const gr = g.createLinearGradient(0, y, 0, y + h)
      gr.addColorStop(0, 'rgba(255,255,255,0)'); gr.addColorStop(0.5, `rgba(255,255,255,${0.4 + Math.random() * 0.6})`); gr.addColorStop(1, 'rgba(255,255,255,0)')
      g.fillStyle = gr; g.fillRect(x, y, w, h); g.fillRect(x, y - H, w, h)
    }
  })
  t.wrapS = t.wrapT = THREE.RepeatWrapping
  return t
}

/**
 * The four falls. Each is a curtain that pours off the lip and arcs out as it
 * drops (so the shelf at its foot runs behind it), in two layers of streaks
 * running down at different speeds, a white lip where it goes over, churning
 * foam where it lands, mist rising off the pool and a faint rainbow in it.
 */
function curtains(k: BuildKit): (f: FrameInfo, heavy: number) => void {
  const { root, d } = k
  const tex = [streakTexture(), streakTexture()]
  const mats = tex.map((t, q) => new THREE.MeshStandardMaterial({ map: t, alphaMap: t, color: q ? 0xdaf4f0 : 0xb8e4e0, transparent: true, opacity: q ? 0.55 : 0.75, depthWrite: false, side: THREE.DoubleSide, roughness: 0.2, emissive: new THREE.Color(0.12, 0.2, 0.2) }))
  const foamPts: THREE.Points[] = []
  for (let q = 0; q < 4; q++) {
    const f = FACE[q]!, top = Y(q + 1) + 0.12, drop = TIER
    for (const [layer, out] of [[0, 34], [1, 37]] as const) {
      const g = new THREE.PlaneGeometry(POOL_HALF * 2, 1, 30, 24)
      const p = g.getAttribute('position'), uv = g.getAttribute('uv')
      for (let i = 0; i < p.count; i++) {
        const u = uv.getX(i), v = 1 - uv.getY(i)
        const x = (u - 0.5) * POOL_HALF * 2
        const wob = Math.sin(x * 0.21 + q) * 1.2 + Math.sin(x * 0.07 + q * 3) * 1.6
        p.setXYZ(i, x, top - v * drop, f - 1 + out * Math.sqrt(v) + wob * v)
        uv.setXY(i, u * 3, v * 1.6)
      }
      g.computeVertexNormals()
      const m = new THREE.Mesh(g, mats[layer]!)
      m.renderOrder = 3
      m.userData['keep'] = true
      root.add(m)
    }
    // the white lip
    const lip = new THREE.Mesh(new THREE.BoxGeometry(POOL_HALF * 2, 0.9, 3.5), new THREE.MeshStandardMaterial({ color: 0xf0fbfa, roughness: 0.3, transparent: true, opacity: 0.85 }))
    lip.position.set(0, top + 0.1, f - 1.6)
    lip.userData['keep'] = true
    root.add(lip)
    // churning foam where it lands
    const N = 260, pos = new Float32Array(N * 3)
    const g = new THREE.BufferGeometry()
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3))
    const foam = new THREE.Points(g, new THREE.PointsMaterial({ map: softDot(), size: 9, color: 0xf4fffc, transparent: true, opacity: 0.55, depthWrite: false }))
    foam.userData = { keep: true, base: Y(q), f, seed: Array.from({ length: N }, () => Math.random()) }
    foam.frustumCulled = false
    root.add(foam)
    foamPts.push(foam)
    // mist rising off the pool
    const spots: THREE.Vector3[] = []
    for (let s = 0; s < 7; s++) spots.push(new THREE.Vector3((d.rand() - 0.5) * POOL_HALF * 1.8, Y(q) + 6 + d.rand() * 10, f + 38 + d.rand() * 30))
    mist(k, spots, [40, 70], 0xf0fbfa, 0.32)
    // a faint rainbow in the spray of the two biggest
    if (q === 0 || q === 2) {
      const rb = canvasTexture(256, 16, (g2, W, H) => {
        const gr = g2.createLinearGradient(0, 0, W, 0)
        ;['#ff4040', '#ff9a30', '#ffe840', '#50e050', '#40a0ff', '#8050ff'].forEach((col, i) => gr.addColorStop(i / 5, col))
        g2.fillStyle = gr; g2.fillRect(0, 0, W, H)
      })
      const arc = new THREE.Mesh(new THREE.TorusGeometry(34, 2.6, 4, 48, Math.PI), new THREE.MeshBasicMaterial({ map: rb, transparent: true, opacity: 0.16, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide }))
      arc.position.set(20, Y(q) + 2, f + 46)
      arc.userData['keep'] = true
      root.add(arc)
    }
  }
  return (f, heavy) => {
    tex[0]!.offset.y = f.time * (1.4 + heavy * 0.8)
    tex[1]!.offset.y = f.time * (2.1 + heavy * 1.1)
    mats[0]!.opacity = 0.5 + heavy * 0.3
    mats[1]!.opacity = 0.4 + heavy * 0.35
    for (const foam of foamPts) {
      const u = foam.userData as { base: number; f: number; seed: number[] }
      const pos = foam.geometry.getAttribute('position') as THREE.BufferAttribute
      for (let i = 0; i < u.seed.length; i++) {
        const s = u.seed[i]!, a = (f.time * (0.5 + s * 0.6) + s * 7) % 1
        const x = (((s * 977) % 1) - 0.5) * POOL_HALF * 2
        pos.setXYZ(i, x, u.base + 0.4 + Math.sin(a * Math.PI) * (2 + heavy * 4), u.f + 30 + a * (12 + heavy * 8) + Math.sin(s * 40) * 3)
      }
      pos.needsUpdate = true
    }
  }
}

/** The rock shelves the road climbs across the foot of each fall: wet stone from the road down into the pool. */
function shelves(k: BuildKit, runs: [number, number][]): void {
  const { circuit: c } = k
  const m = new Mesher()
  for (const [a, b] of runs) for (let i = a; i <= b; i += 2) {
    const p = c.samples[i]!, t = c.tangents[i]!, r = c.rights[i]!
    const yaw = Math.atan2(t.x, t.z)
    const base = Math.floor(p.y / TIER) * TIER - 1
    // (its top well under the road: a flat top pokes up through a cambered, climbing road)
    const h = p.y - base - 1.3
    if (h < 0.5) continue
    const wd = c.widths[i]! + 3
    // a rough shelf: a little wider at the bottom, its outer edge jagged
    const jag = 1 + Math.sin(i * 1.7) * 0.6
    m.box(wd + jag, h, (c.length / c.count) * 2.4, p.x + r.x * 0.5, base + h / 2, p.z + r.z * 0.5, 0x5a6458, yaw)
    if (i % 6 === 0) m.box(2 + jag, 1.2, 2.5, p.x + r.x * (wd / 2 + 0.6), p.y - 0.2, p.z + r.z * (wd / 2 + 0.6), 0x4a5448, yaw + 0.4)
  }
  place(k, m, surface('rock', { rough: 0.6 }))
}

/** Stepping stones under the causeway down the middle of each pool, poking out of the water either side. */
function causeway(k: BuildKit): void {
  const { circuit: c } = k
  const m = new Mesher()
  for (let i = 0; i < c.count; i += 3) {
    const p = c.samples[i]!
    if (!c.raised[i] || c.gap[i] || Math.abs(p.x) > 6) continue
    const lvl = Math.round((p.y - 0.45) / TIER) * TIER
    if (Math.abs(p.y - (lvl + 0.45)) > 0.3) continue
    const r = c.rights[i]!, half = c.widths[i]! / 2
    for (const s of [-1, 1]) {
      const sz = 2.4 + Math.abs(Math.sin(i * 3.1 + s)) * 2
      const sx = p.x + r.x * (half + sz * 1.3 + 0.4) * s, sz2 = p.z + r.z * (half + sz * 1.3 + 0.4) * s
      // (and off every other road too: the cliff glide lands beside this one)
      if (k.d.roadGap(sx, sz2) < sz * 1.2 + 0.3) continue
      // (wholly off the road: its near side clears the edge)
      m.add(new THREE.SphereGeometry(sz, 12, 8), trs(p.x + r.x * (half + sz * 1.3 + 0.4) * s, lvl - 0.2, p.z + r.z * (half + sz * 1.3 + 0.4) * s, i, new THREE.Vector3(1.2, 0.32, 1)), 0x6a7064)
    }
    m.box(half * 2 + 1, 1.2, (c.length / c.count) * 3.2, p.x, p.y - 0.75, p.z, 0x5a6050, Math.atan2(c.tangents[i]!.x, c.tangents[i]!.z))
  }
  place(k, m, surface('rock', { rough: 0.55 }))
}

/** The ford: big flat stones across the river, water running over them and white where it breaks. */
function fordStones(k: BuildKit, i0: number, i1: number): (f: FrameInfo, heavy: number) => void {
  const { circuit: c, root } = k
  const m = new Mesher()
  for (let i = i0; i <= i1; i += 2) {
    const p = c.samples[i]!, t = c.tangents[i]!
    m.box(c.widths[i]! + 2, 2.2, (c.length / c.count) * 2.4, p.x, p.y - 1.2, p.z, 0x606858, Math.atan2(t.x, t.z))
  }
  place(k, m, surface('rock', { rough: 0.5 }))
  // the water running over it
  const st = streakTexture()
  st.repeat.set(4, 1)
  const sheet = new THREE.Mesh(new THREE.PlaneGeometry(120, 22).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ map: st, alphaMap: st, color: 0xd8f4f0, transparent: true, opacity: 0.35, depthWrite: false, roughness: 0.1 }))
  const p = c.samples[Math.floor((i0 + i1) / 2)]!
  sheet.position.set(0, p.y + 0.12, p.z)
  sheet.rotation.y = Math.PI / 2
  sheet.userData['keep'] = true
  root.add(sheet)
  return (f, heavy) => {
    st.offset.y = -f.time * (0.6 + heavy * 1.2)
    ;(sheet.material as THREE.MeshStandardMaterial).opacity = 0.25 + heavy * 0.35
    sheet.position.y = p.y + 0.12 + heavy * 0.25
  }
}
