import * as THREE from 'three'
import { canvasTexture, fbm2, smooth, softDot, trs } from '../../game/biomes/kit'
import { atmos } from '../art/atmos'
import { Mesher, place, surface } from '../art/arch'
import { mountainRing } from '../art/terrain'
import type { Zone } from '../World'
import type { BuildKit, TrackDef, TrackPoint } from '../types'
import { arrows, crates, drift, gantry, mist, puddleMaterial, roadWater } from './parts'

/*
 * Desert Run: the desert is taking the road back. Off the old fuel stop and
 * down the expressway between the dunes, straight over the big dune (a blind
 * crest and a leap), then the old highway half buried in sand or the paved
 * bypass round it. Through the oasis on its wooden bridges, then the ridge
 * road in the crosswind, or down the dry riverbed.
 *
 * Every lap the sand drifts further over the corners (follow a rival's tyre
 * tracks: they've cleared it for a moment). The dust storm you can see on the
 * horizon on lap 1 is close on lap 2; on the last lap you drive into it, and a
 * flash flood comes down the riverbed.
 */

const OASIS = { x: 40, z: -250, r: 150 }
const RIVER = { x: -300, z0: -160, z1: 420 }
const DUNE = { z: 262, h: 26 }

const P = (x: number, y: number, z: number, o?: TrackPoint[3]): TrackPoint => [x, y, z, o]

const POINTS: TrackPoint[] = [
  // 0: the old fuel stop, and out along the expressway
  P(0, 2, 600, { w: 20 }),
  P(240, 2, 610, { pad: 0 }),
  P(455, 2, 565, { items: true }),
  P(615, 3, 470),
  // 4: straight up the big dune, over its crest and down the far face
  P(668, 12, 360, { w: 20 }),
  P(690, DUNE.h - 1, DUNE.z + 10, { w: 20, pad: 0 }),
  P(698, DUNE.h - 2, DUNE.z - 26, { gap: true }),
  P(708, 13, DUNE.z - 72, { w: 22 }),
  P(722, 3, 130),
  // 9: the old highway leaves through the dunes; the bypass goes round
  P(718, 2, 10),
  P(650, 1, -130, { deck: 'asphalt' }),
  P(540, 1, -215, { items: true }),
  P(420, 1, -250),
  // 13: the bypass rejoins; into the oasis
  P(300, 2, -255),
  P(190, 2, -200),
  P(90, 2.2, -262, { raised: true, deck: 'wood', rail: 'LR', w: 15 }),
  P(-5, 2, -205, { pad: 0 }),
  P(-100, 2.2, -268, { raised: true, deck: 'wood', rail: 'LR', w: 15, items: true }),
  // 18: the ridge road leaves; the dry riverbed goes straight down the valley
  P(-200, 3, -180),
  P(-325, 12, -70),
  P(-395, 20, 70, { items: true }),
  P(-372, 14, 245),
  // 22: the riverbed rejoins
  P(-290, 4, 400),
  P(-150, 2, 530, { pad: 0 }),
]

export const desert: TrackDef = {
  id: 'desert',
  name: 'Desert Run',
  news: ['THE SAND IS DRIFTING IN', 'THE STORM HITS - FLASH FLOOD'],
  ambience: 'desert',
  width: 18,
  bank: 2.4,
  shoulder: 26,
  accent: 0xf0a040,
  far: 0xd8a870,
  farY: 0,
  rails: 'steel',
  road: { lines: 'highway', grime: 0xc8a070, tone: 1.02, edgeLine: 0xf2e6c8, lift: 0.12 },
  terrain: { layers: ['aerial_sand', 'coast_sand_01', 'mud_cracked_dry_03', 'grass'], tile: [30, 16, 14, 14], tints: [0xf0c890, 0xe8c08a, 0xc89a6a, 0x8aa858] },
  look: {
    tod: 'midday', generatedSky: true, top: [0.32, 0.52, 0.86], horizon: [0.98, 0.84, 0.64], mix: 0.75,
    fog: [0.92, 0.78, 0.6], fogDensity: 0.0005, fogBase: 30, fogFall: 0.008, sunGlow: 0.8,
    exposure: 1.08, sun: 1.6, hemi: 1.1, bloom: 0.3, shafts: 0.3, env: 1,
    grade: [1.06, 1.06, 0.01, 0.004, 0, 1.06, 1.0, 0.92, 0.28],
  },
  points: POINTS,
  branches: [
    {
      // the paved bypass: round the buried highway, longer but always clear
      name: 'Bypass', from: 9, to: 13, odds: 0.4,
      points: [
        P(830, 4, -120),
        P(810, 6, -300),
        P(640, 5, -390, { items: true }),
        P(440, 3, -360),
      ],
    },
    {
      // the dry riverbed: straight down the valley floor. Quick until the
      // last lap, when the flood comes down it
      name: 'Dry riverbed', from: 18, to: 22, odds: 0.45,
      points: [
        P(RIVER.x + 20, -3, -60, { deck: 'dirt' }),
        P(RIVER.x - 6, -4, 110, { deck: 'dirt', pad: 0 }),
        P(RIVER.x + 4, -3, 290, { deck: 'dirt' }),
      ],
    },
  ],
  ground(x, z) {
    // rolling dunes, their crests running across the wind
    const n = fbm2(x * 0.004, z * 0.004)
    const crest = Math.sin(x * 0.011 + z * 0.004 + n * 3)
    let h = 4 + Math.max(0, crest) ** 2 * 18 + n * 6
    // the big dune the road climbs straight over
    h += DUNE.h * Math.exp(-(((z - DUNE.z) / 60) ** 2)) * smooth(1400, 400, Math.abs(x - 690) * 3)
    // the oasis lies low, round its pools
    const ro = Math.hypot(x - OASIS.x, z - OASIS.z) / OASIS.r
    h = THREE.MathUtils.lerp(-1.5, h, smooth(0.55, 1.1, ro))
    // the dry river valley
    if (z > RIVER.z0 - 80 && z < RIVER.z1 + 80) {
      const d = Math.abs(x - RIVER.x - Math.sin(z * 0.01) * 12)
      h = THREE.MathUtils.lerp(-5, h, smooth(14, 60, d))
    }
    // high mesas out past the edge
    h += smooth(900, 1300, Math.hypot(x - 150, z - 150)) * (40 + n * 60)
    return h
  },
  splat(x, z, h, slope, roadDist, mix, tint) {
    const ro = Math.hypot(x - OASIS.x, z - OASIS.z) / OASIS.r
    const green = smooth(0.85, 0.5, ro) * smooth(-1.5, 1.5, h)
    const crack = smooth(-2, -4, h) * (1 - green)
    mix[0] = (1 - green) * (1 - crack) * (1 - smooth(0.5, 0.9, slope) * 0.5)
    mix[1] = smooth(12, 3, roadDist) * 0.6 * (1 - green)
    mix[2] = crack + smooth(0.55, 0.9, slope) * 0.5
    mix[3] = green
    tint.setRGB(1, 1, 1)
  },
  surfaceAt: (x, z) => (Math.hypot(x - OASIS.x, z - OASIS.z) < OASIS.r * 0.6 ? 'grass' : 'sand'),
  async build(k) {
    const { circuit: c, world: w, d, root } = k
    gantry(k, 'Desert Run', '#f0a040')
    arrows(k, 0xf0a040)
    mountainRing(root, 150, 150, { inner: 1500, outer: 3200, height: 300, rock: 0xb87a50, seed: 41 })
    fuelStop(k)
    oasis(k)
    const sand = sandDrifts(k)
    const flood = flashFlood(k, c.branches[1]!)
    const storm = dustStorm(k)
    // the crosswind on the ridge road: it pushes you towards the drop
    const wind: Zone[] = []
    for (let i = 0; i < c.count; i += 10) {
      const p = c.samples[i]!
      if (p.x > -310 || p.z < -90 || p.z > 300) continue
      const z: Zone = { x: p.x, z: p.z, r: 14, y0: p.y - 3, y1: p.y + 12, vx: 4, vz: 0, air: true, on: true }
      w.zones.push(z)
      wind.push(z)
    }
    // rocks and scrub
    const tan = new THREE.Color(0.95, 0.75, 0.55)
    d.prop('bk:namaqualand_boulder_03', d.spots(26, 10, 90, { clear: 10 }).map((s) => trs(s.x, s.y - 0.5, s.z, d.rand() * 6, 1.5 + d.rand() * 2.5)), 1, tan)
    d.prop('moon_rock_03', d.spots(40, 8, 120, { clear: 8 }).map((s) => trs(s.x, s.y - 0.3, s.z, d.rand() * 6, 1.5 + d.rand() * 2)), 0.9, tan)
    // desert scrub, low and round (dead trunks standing up read as grave markers)
    d.prop('wild_rooibos_bush', d.spots(140, 6, 90, { clear: 4, test: (_x, _z, y) => y > 1 }).map((s) => trs(s.x, s.y - 0.2, s.z, d.rand() * 6, 1.2 + d.rand() * 1.4)), 0, new THREE.Color(0.95, 0.85, 0.6))
    crates(d, d.spots(8, 2.5, 7, { from: 0.0, to: 0.08, clear: 1.5 }), 0xb8885a)
    // fine sand blowing low across the ground, not long white streaks
    const blow = drift(k, 320, 0xe8c898, 0.3, -0.3)
    const bm = blow.material as THREE.PointsMaterial
    k.onFrame((f) => {
      const u = (f.lap - 1) / Math.max(1, f.totalLaps - 1)
      const last = f.totalLaps > 1 && f.lap >= f.totalLaps
      sand(f, u)
      flood(last, f.dt, f.time)
      storm(f, u, last)
      for (const z of wind) z.vx = 3 + u * 7 + Math.sin(f.time * 0.6 + z.z * 0.01) * 2
      bm.opacity = 0.08 + u * 0.3
      w.wind.x = 1 + u * 4
    })
  },
}

/** The fuel stop at the start: a canopy over two pumps, a shop and a sign. */
function fuelStop(k: BuildKit): void {
  const { circuit: c, world: w } = k
  const i = Math.floor(c.count * 0.985), p = c.samples[i]!, r = c.rights[i]!, t = c.tangents[i]!
  const x = p.x + r.x * 26, z = p.z + r.z * 26, y = w.terrainAt(x, z), yaw = Math.atan2(t.x, t.z)
  const m = new Mesher()
  m.box(18, 0.8, 10, x, y + 6.2, z, 0xe8e2d0, yaw)
  m.box(18.4, 0.9, 10.4, x, y + 6.9, z, 0xd84a2a, yaw)
  for (const [ox, oz] of [[-7, -3], [7, -3], [-7, 3], [7, 3]]) m.post(0.25, 0.25, 6, x + ox! * Math.cos(yaw) + oz! * Math.sin(yaw), y, z - ox! * Math.sin(yaw) + oz! * Math.cos(yaw), 0xd8d4c8, 8)
  for (const ox of [-3, 3]) m.box(1, 1.8, 0.8, x + ox * Math.cos(yaw), y + 0.9, z - ox * Math.sin(yaw), 0xd84a2a, yaw)
  const sx = x + r.x * 14, sz = z + r.z * 14
  m.box(12, 4.5, 8, sx, y + 2.25, sz, 0xe8dcc0, yaw)
  m.box(12.6, 0.4, 8.6, sx, y + 4.6, sz, 0x8a6a4a, yaw)
  m.post(0.3, 0.3, 12, sx + 8, y, sz, 0x6a6a6a, 6)
  m.box(5, 2.4, 0.4, sx + 8, y + 12.5, sz, 0xd84a2a, yaw)
  place(k, m, surface('paint', { rough: 0.6 }))
  w.addBox(sx, sz, 6.2, 4.2, -yaw)
}

/** The oasis: pools of green water, palms round them, reeds and a well. */
function oasis(k: BuildKit): void {
  const { world: w, d, root } = k
  const water = new THREE.MeshStandardMaterial({ color: 0x2a8a8a, roughness: 0.08, metalness: 0.1, transparent: true, opacity: 0.85 })
  for (const [px, pz, rx, rz] of [[OASIS.x + 50, OASIS.z - 20, 40, 26], [OASIS.x - 60, OASIS.z + 6, 30, 22], [OASIS.x - 10, OASIS.z - 70, 26, 18]] as const) {
    const m = new THREE.Mesh(new THREE.CircleGeometry(1, 40), water)
    m.rotation.x = -Math.PI / 2
    m.scale.set(rx, rz, 1)
    m.position.set(px, -0.9, pz)
    root.add(m)
  }
  const near = (x: number, z: number) => Math.hypot(x - OASIS.x, z - OASIS.z) < OASIS.r * 0.85
  d.trees('palm', d.spots(70, 8, 70, { clear: 7, test: (x, z) => near(x, z) }), [0.9, 1.5], 0.7)
  d.trees('palm', d.spots(14, 10, 40, { clear: 8, from: 0.0, to: 0.06 }), [1.0, 1.4], 0.7)
  const reeds = new Mesher()
  for (let q = 0; q < 140; q++) {
    const a = Math.random() * 6.3, rr = OASIS.r * (0.35 + Math.random() * 0.25), x = OASIS.x + Math.cos(a) * rr, z = OASIS.z + Math.sin(a) * rr
    if (d.roadGap(x, z) < 6) continue
    reeds.post(0.04, 0.02, 1.6 + Math.random(), x, w.terrainAt(x, z), z, 0x6a8a3a, 3)
  }
  place(k, reeds, surface('paint', { rough: 0.9 }), false)
}

/**
 * Sand drifting over the road: drifts on the corners and along the old
 * highway, slow and loose, growing every lap. A racer that has just been
 * through one leaves a cleared rut for a moment: follow close and it's quick.
 */
function sandDrifts(k: BuildKit): (f: { lap: number; dt: number; racers: { s: number }[] }, u: number) => void {
  const { circuit: c, world: w } = k
  const drifts: { patch: { x: number; z: number; r: number; surface: 'snow'; on: boolean }; mesh: THREE.Mesh; mat: THREE.MeshStandardMaterial; base: number; clear: number; from: number; i: number }[] = []
  // the sharpest corners, and every so often along the old highway
  const spots: { i: number; from: number }[] = []
  for (let i = 0; i < c.count; i += 6) {
    const bend = Math.abs(c.bends[i] ?? 0)
    const old = c.samples[i]!.x > 400 && c.samples[i]!.z < -50 && c.samples[i]!.z > -270
    if ((bend > 0.012 && !c.raised[i] && !c.gap[i]) || (old && i % 30 === 0)) if (spots.every((s) => Math.abs(s.i - i) > 25)) spots.push({ i, from: old ? 2 : bend > 0.02 ? 2 : 3 })
  }
  for (const s of spots.slice(0, 18)) {
    const p = c.samples[s.i]!, r = c.rights[s.i]!
    const off = ((s.i * 7) % 3 - 1) * c.widths[s.i]! * 0.2
    const patch = { x: p.x + r.x * off, z: p.z + r.z * off, r: 0, surface: 'snow' as const, on: false }
    w.patches.push(patch)
    // sand blown flat across the road, ragged at the edges: you drive over it, not into it
    const mat = puddleMaterial(0xe8c490, 0)
    mat.roughness = 1
    mat.metalness = 0
    const base = 6 + (s.i % 5)
    const m = roadWater(k, c, s.i, Math.round(base * 2.2), off, base * 0.9, mat)
    m.visible = false
    drifts.push({ patch, mesh: m, mat, base, clear: 0, from: s.from, i: s.i })
  }
  return (f) => {
    for (const dr of drifts) {
      const grow = f.lap >= dr.from ? Math.min(1, (f.lap - dr.from + 1) / 2) : 0
      const R = dr.base * grow
      // a racer through it just now: a rut cleared, for a moment
      dr.clear = Math.max(0, dr.clear - f.dt)
      for (const rc of f.racers) if (Math.abs(Math.round(rc.s) - dr.i) <= 2) dr.clear = 1.4
      dr.patch.r = R
      dr.patch.on = R > 0.5 && dr.clear <= 0
      dr.mesh.visible = R > 0.5
      dr.mat.opacity = Math.min(0.95, grow * 1.2)
    }
  }
}

/**
 * The flash flood on the last lap: brown water comes down the dry riverbed
 * against you. Shallow enough to drive, but slow and it shoves you back.
 */
function flashFlood(k: BuildKit, bed: { samples: THREE.Vector3[]; count: number; join: { odds: number } | null }): (on: boolean, dt: number, t: number) => void {
  const { world: w, root } = k
  const tex = canvasTexture(128, 128, (g, W, H) => {
    g.fillStyle = '#6a4a2a'; g.fillRect(0, 0, W, H)
    g.strokeStyle = 'rgba(220,200,170,0.45)'
    for (let y = 0; y < H; y += 6) { g.beginPath(); g.moveTo(0, y); for (let x = 0; x < W; x += 8) g.lineTo(x, y + Math.sin(x * 0.2 + y) * 2); g.stroke() }
  })
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping
  tex.repeat.set(3, 30)
  const mat = new THREE.MeshStandardMaterial({ map: tex, roughness: 0.3, transparent: true, opacity: 0 })
  const len = RIVER.z1 - RIVER.z0 + 160
  const water = new THREE.Mesh(new THREE.PlaneGeometry(60, len), mat)
  water.rotation.x = -Math.PI / 2
  water.position.set(RIVER.x, -6, (RIVER.z0 + RIVER.z1) / 2)
  root.add(water)
  const zones: Zone[] = []
  const patches: { x: number; z: number; r: number; surface: 'mud'; on: boolean }[] = []
  for (let i = 0; i < bed.count; i += 12) {
    const p = bed.samples[i]!, q = bed.samples[Math.min(bed.count - 1, i + 1)]!
    const dx = q.x - p.x, dz = q.z - p.z, L = Math.hypot(dx, dz) || 1
    const z: Zone = { x: p.x, z: p.z, r: 16, y0: p.y - 3, y1: p.y + 4, vx: -(dx / L) * 9, vz: -(dz / L) * 9, on: false }
    w.zones.push(z)
    zones.push(z)
    const pa = { x: p.x, z: p.z, r: 14, surface: 'mud' as const, on: false }
    w.patches.push(pa)
    patches.push(pa)
  }
  let level = 0
  return (on, dt, t) => {
    level += ((on ? 1 : 0) - level) * Math.min(1, dt * 0.35)
    mat.opacity = level * 0.88
    water.position.y = -6 + level * 2.6
    tex.offset.y = -t * 0.35
    for (const z of zones) z.on = level > 0.4
    for (const p of patches) p.on = level > 0.4
    if (bed.join) bed.join.odds = on ? 0.15 : 0.45
  }
}

/**
 * The dust storm: a wall of orange dust on the northern horizon on lap 1,
 * much closer on lap 2, and on the last lap you're inside it: the air goes
 * thick and orange and you steer by the road's lights and the cars ahead.
 */
function dustStorm(k: BuildKit): (f: { dt: number; time: number; player: THREE.Vector3 }, u: number, last: boolean) => void {
  const { root, circuit: c } = k
  const tex = canvasTexture(256, 256, (g, W, H) => {
    const gr = g.createLinearGradient(0, 0, 0, H)
    gr.addColorStop(0, 'rgba(200,120,60,0)')
    gr.addColorStop(0.25, 'rgba(210,130,70,0.85)')
    gr.addColorStop(1, 'rgba(190,110,60,1)')
    g.fillStyle = gr
    g.fillRect(0, 0, W, H)
    for (let q = 0; q < 60; q++) {
      const x = Math.random() * W, y = H * 0.2 + Math.random() * H * 0.3, r = 20 + Math.random() * 40
      const rg = g.createRadialGradient(x, y, 0, x, y, r)
      rg.addColorStop(0, 'rgba(230,160,90,0.6)'); rg.addColorStop(1, 'rgba(230,160,90,0)')
      g.fillStyle = rg; g.fillRect(x - r, y - r, r * 2, r * 2)
    }
  })
  tex.wrapS = THREE.RepeatWrapping
  tex.repeat.set(4, 1)
  const wall = new THREE.Mesh(new THREE.CylinderGeometry(1, 1, 1, 64, 1, true, Math.PI * 0.6, Math.PI * 0.8), new THREE.MeshBasicMaterial({ map: tex, transparent: true, side: THREE.DoubleSide, depthWrite: false, fog: false }))
  wall.renderOrder = 3
  root.add(wall)
  // the road's edges glow in the storm so you can find it
  const lights = new THREE.InstancedMesh(new THREE.SphereGeometry(0.35, 8, 6), new THREE.MeshBasicMaterial({ color: new THREE.Color(4, 2.2, 0.8), toneMapped: false, transparent: true, opacity: 0 }), Math.ceil(c.count / 8) * 2)
  let n = 0
  for (let i = 0; i < c.count; i += 8) for (const s of [-1, 1]) {
    const p = c.samples[i]!, r = c.rights[i]!, h = c.widths[i]! / 2 + 0.6
    lights.setMatrixAt(n++, trs(p.x + r.x * s * h, p.y + 0.7, p.z + r.z * s * h))
  }
  lights.count = n
  root.add(lights)
  const base = desert.look.fogDensity
  const clear = new THREE.Color(...desert.look.fog), dusty = new THREE.Color(0.78, 0.48, 0.26)
  let dist = 2600, thick = 0
  const glowMat = lights.material as THREE.MeshBasicMaterial
  void softDot; void mist
  return (f, u, last) => {
    // the wall closes in lap by lap, then swallows the track
    const want = last ? 300 : 2600 - u * 1500
    dist += (want - dist) * Math.min(1, f.dt * 0.2)
    wall.scale.set(dist, 520, dist)
    wall.position.set(f.player.x, -20, f.player.z + dist * 0.15)
    wall.visible = dist > 340
    thick += ((last ? 1 : 0) - thick) * Math.min(1, f.dt * 0.25)
    // thick enough to feel, never so thick you lose your own car or the road ahead
    atmos.params.x = base * (1 + u * 0.6 + thick * 3.2)
    const sceneFog = (root.parent as THREE.Scene | null)?.fog as THREE.FogExp2 | undefined
    if (sceneFog) {
      sceneFog.density = atmos.params.x
      sceneFog.color.copy(clear).lerp(dusty, Math.min(0.8, u * 0.3 + thick * 0.75))
    }
    glowMat.opacity = thick
    lights.visible = thick > 0.02
  }
}
