import * as THREE from 'three'
import { fbm2, smooth, softDot, trs } from '../../game/biomes/kit'
import { Mesher, curvedBeam, place, surface } from '../art/arch'
import { forest, grass } from '../art/foliage'
import type { Platform } from '../World'
import type { BuildKit, FrameInfo, PointOpts, TrackDef, TrackPoint } from '../types'
import { arrows, edgeLights, findGap, gantry, glow } from './parts'

/*
 * Lantern River: a wide, slow river through dark hills on a still night, its
 * whole surface covered in floating paper lanterns, more of them rising into
 * the sky.
 *
 * The river is crossed on a chain of wooden rafts tied end to end. The chain
 * is anchored at each bank and the current bows it downstream, so the rafts
 * swing and turn under you, gaps open and close between them, and each one
 * dips as a car lands on it. Then east along the bank into a narrow gorge
 * hung with strings of lanterns, up out of it and west along the cliff top
 * high over the river, and back across on a tall arched bridge.
 *
 * The shortcut: straight down the cliff and over a second raft chain, with a
 * raft missing in the middle: a ramp raft throws you across the gap.
 *
 * Lap 2: the current picks up and the chains swing wider. Last lap: the
 * river is running fast, the chains bow right out and the gaps open wide.
 */

const CHAIN_X = 300
const SHORT_X = -430
const GORGE = { x0: 680, x1: 1040 }
const R: PointOpts = { raised: true }
const BR: PointOpts = { raised: true, deck: 'wood', rail: 'LR', w: 16 }

const POINTS: TrackPoint[] = [
  // 0: the north bank, heading downstream
  [420, 2.5, -128, { w: 20 }],
  [560, 2.5, -122, { items: true }],
  [652, 2.2, -92],
  // 3: through the gorge on the rock shelf under the lantern strings
  [730, 3.2, -52, { w: 17 }],
  [860, 3.2, -48, { w: 17, pad: 0 }],
  [985, 3.2, -52, { w: 17 }],
  [1064, 3, -100],
  // 7: up out of the gorge
  [1104, 14, -205],
  [1036, 30, -292, { w: 19 }],
  [930, 43, -262],
  // 10: west along the cliff top, high over the river
  [790, 49, -206, { items: true }],
  [500, 50, -200, { pad: 0 }],
  [200, 50.5, -210],
  [-60, 50, -205, { items: true }],
  [-300, 48, -198],
  // 15: down to the bridge
  [-480, 42, -194],
  [-616, 34, -180],
  // 17: the arched bridge
  [-688, 31.5, -112, BR],
  [-704, 37, 0, BR],
  [-688, 31.5, 112, BR],
  // 20: down off the south hill onto the bank
  [-618, 26, 176, { ...R, w: 18 }],
  [-536, 13, 168, { ...R, w: 18 }],
  [-420, 2.5, 128, { pad: 0 }],
  [-150, 2.5, 134],
  [60, 2.5, 136, { items: true }],
  [210, 2.5, 128],
  // (a rail along the water's edge into the turn onto the rafts: running wide here put you in the river)
  [256, 2.5, 126, { w: 22, rail: 'L' }],
  [290, 2.3, 114, { w: 24, rail: 'L' }],
  // 28: the raft chain
  [CHAIN_X, 1.8, 100, { w: 18, rail: 'L' }],
  [CHAIN_X, 1.2, 72, { gap: true }],
  [CHAIN_X, 0.8, 0, { gap: true }],
  [CHAIN_X, 1.2, -72, { gap: true }],
  [CHAIN_X, 1.8, -100, { w: 18 }],
  [336, 2.5, -124],
]

export const lantern: TrackDef = {
  id: 'lantern',
  biome: 'temperate',
  name: 'Lantern River',
  news: ['THE CURRENT PICKS UP', 'THE RIVER IS RUNNING FAST'],
  ambience: 'coast',
  width: 18,
  bank: 2,
  shoulder: 12,
  accent: 0xffa040,
  booms: false,
  rails: 'wood',
  piers: 'none',
  sea: 0,
  water: { deep: 0x02060e, shallow: 0x0a2232, foam: 0x203a48, waves: 0.35 },
  far: 0x0a1018,
  farY: -8,
  road: { lines: 'plain', kerb: false, grime: 0x3a3228, tone: 0.8, dirt: 'forest_floor', wood: 0.7, sheen: 0.4, lift: 0.06 },
  terrain: { layers: ['forest_floor', 'brown_mud_leaves_01', 'rock_pitted_mossy', 'grass'], tile: [12, 10, 18, 24], tints: [0x8a9070, 0x8a8068, 0x7a8478, 0x6a8060] },
  look: {
    tod: 'night', generatedSky: true, top: [0.012, 0.02, 0.06], horizon: [0.06, 0.07, 0.14], mix: 1, stars: 1,
    fog: [0.05, 0.06, 0.1], fogDensity: 0.0009, fogBase: 10, fogFall: 0.01, sunGlow: 0,
    exposure: 1.25, sun: 0.6, hemi: 0.75, bloom: 0.42, env: 0.6, headlights: 1, wet: 0.2,
    grade: [1.12, 1.06, 0.008, 0.01, 0.02, 1.08, 1.0, 0.9, 0.42],
  },
  intro: [
    { a: [-200, 60, 320], b: [200, 40, 260], la: [0, 0, 0], lb: [CHAIN_X, 0, 0] },
    { a: [700, 90, 160], b: [900, 70, 120], la: [800, 10, -40], lb: [950, 5, -50] },
  ],
  points: POINTS,
  branches: [{
    // down the cliff and over the second raft chain, with the jump in the middle
    name: 'Raft jump', from: 14, to: 22, odds: 0.35,
    points: [
      [-340, 43, -188, { w: 15 }],
      [-418, 24, -166, { w: 15 }],
      [-462, 7, -142, { w: 15 }],
      [-446, 1.6, -114, { w: 16 }],
      [SHORT_X, 1.8, -100, { w: 16 }],
      [SHORT_X, 1.2, -72, { gap: true }],
      [SHORT_X, 0.8, 0, { gap: true }],
      [SHORT_X, 1.2, 72, { gap: true }],
      [SHORT_X, 1.8, 100, { w: 16 }],
    ],
  }],
  ground(x, z) {
    const n = fbm2(x * 0.006, z * 0.006)
    const zc = Math.sin(x * 0.004) * 8
    const gorge = smooth(GORGE.x0 - 60, GORGE.x0 + 20, x) * smooth(GORGE.x1 + 60, GORGE.x1 - 20, x)
    const half = THREE.MathUtils.lerp(90, 36, gorge)
    const d = Math.abs(z - zc)
    // the river bed, shelving up to the banks
    let h = d < half ? -5 + (d / half) ** 2 * 3 : THREE.MathUtils.lerp(-2, 2.5, smooth(half, half + 10, d))
    const north = z < zc
    // the plateau north of the river: high in the middle, lower at either end
    const plateau = 50 - 22 * smooth(-440, -720, x) - 40 * smooth(960, 1160, x) + n * 4
    if (north) {
      // outside the gorge: a flat bank, then the cliff up to the plateau
      const cliffAt = THREE.MathUtils.lerp(150, 58, gorge)
      const shelf = gorge > 0.5 ? 3 : 1.5
      if (d > half + 10) h = shelf + 1
      h = THREE.MathUtils.lerp(h, Math.max(h, plateau), smooth(cliffAt, cliffAt + 34, d))
      h += smooth(cliffAt + 60, cliffAt + 400, d) * (20 + n * 30)
    } else {
      // south: bank, then hills (sooner at the west end, where the bridge lands)
      const hillAt = THREE.MathUtils.lerp(THREE.MathUtils.lerp(170, 44, gorge), 120, smooth(-460, -620, x))
      if (d > half + 10) h = 2.5
      h = Math.max(h, THREE.MathUtils.lerp(h, 32 + n * 14 + gorge * 30, smooth(hillAt, hillAt + 90, d)))
    }
    // far hills all round
    h += smooth(1500, 2200, Math.hypot(x - 200, z)) * (120 + n * 90)
    return h
  },
  splat(_x, _z, h, slope, roadDist, mix, tint) {
    const rock = smooth(0.4, 0.8, slope)
    mix[0] = (1 - rock) * 0.6
    mix[1] = Math.max(smooth(10, 3, roadDist) * 0.8, smooth(3, 0.5, h)) * (1 - rock)
    mix[2] = rock
    mix[3] = (1 - rock) * 0.5 * smooth(3, 12, h)
    tint.setRGB(1, 1, 1)
  },
  async build(k) {
    const { circuit: c, d } = k
    gantry(k, 'Lantern River', '#ffa040')
    arrows(k, 0xffa040)
    edgeLights(k, new THREE.Color(2.2, 1.2, 0.45), { spacing: 30 })
    const main = rafts(k, c, CHAIN_X, false)
    const short = rafts(k, c.branches[0]!, SHORT_X, true)
    const floating = riverLanterns(k)
    const sky = skyLanterns(k)
    gorgeStrings(k)
    bridge(k)
    stilts(k)
    // trees: cherry along the banks, dark pines up on the hills
    const dry = (_x: number, _z: number, y: number): boolean => y > 1.2
    const flat = (x: number, z: number): boolean => { const e = 3; return Math.abs(k.world.terrainAt(x + e, z) - k.world.terrainAt(x - e, z)) + Math.abs(k.world.terrainAt(x, z + e) - k.world.terrainAt(x, z - e)) < 2.6 }
    forest(k, 'cherry', d.spots(90, 8, 40, { clear: 8, test: (x, z, y) => dry(x, z, y) && y < 6 && flat(x, z) }), { scale: [0.8, 1.2] })
    forest(k, 'pine', d.spots(320, 12, 300, { clear: 12, test: (x, z, y) => y > 8 && flat(x, z) }), { scale: [0.9, 1.4], tints: [0x8aa080, 0x7a9070] })
    grass(k, { density: 1.6, reach: 12, height: [0.5, 1.1], colors: [0x3a5a30, 0x2e4c28, 0x466a38], test: (x, z, y) => dry(x, z, y) && flat(x, z) })
    k.onFrame((f: FrameInfo) => {
      const last = f.totalLaps > 1 && f.lap >= f.totalLaps
      const flow = last ? 1 : f.lap >= 2 ? 0.55 : 0.2
      main(f, flow)
      short(f, flow)
      floating(f, flow)
      sky(f)
      k.loop('water', 0.2 + flow * 0.2)
    })
  },
}

// ───────────────────────────── the rafts

/** A raft: planks lashed across three logs, a lantern on a pole at two corners. */
function raftGeometry(W: number, L: number): { body: THREE.BufferGeometry; lamp: THREE.BufferGeometry } {
  const m = new Mesher(), lamp = new Mesher()
  for (const x of [-W / 2 + 1.2, 0, W / 2 - 1.2]) m.add(new THREE.CylinderGeometry(0.75, 0.75, L + 0.6, 10), trs(x, -0.75, 0, 0, 1, Math.PI / 2), 0x4a3422)
  const planks = Math.round(L / 1.05)
  for (let q = 0; q < planks; q++) {
    const z = -L / 2 + (q + 0.5) * (L / planks), shade = [0x8a6440, 0x7a5636, 0x94704a, 0x6e4e30][q % 4]!
    m.box(W, 0.3, L / planks - 0.12, (q % 3 - 1) * 0.15, 0.0, z, shade)
  }
  // lashings
  for (const x of [-W / 2 + 1.2, 0, W / 2 - 1.2]) for (const z of [-L / 2 + 0.8, L / 2 - 0.8]) m.box(0.9, 0.36, 0.25, x, 0.05, z, 0xc8b080)
  // two lantern poles at opposite corners (outside the driving line)
  for (const s of [-1, 1]) {
    m.box(0.22, 3.2, 0.22, s * (W / 2 - 0.3), 1.6, s * (L / 2 - 0.4), 0x2a1c10)
    lamp.add(new THREE.SphereGeometry(0.55, 12, 8), trs(s * (W / 2 - 0.3), 3.1, s * (L / 2 - 0.4), 0, new THREE.Vector3(1, 1.25, 1)), 0xffffff)
  }
  return { body: m.build(), lamp: lamp.build() }
}

/**
 * A chain of rafts across the river on a gap in the road, anchored at both
 * banks. The current bows the middle downstream (+x), breathing in and out;
 * each raft turns with the chain and dips when a car is on it. With `jump`,
 * the middle raft is missing and the one before it is a ramp that kicks.
 */
function rafts(k: BuildKit, road: import('../Circuit').Circuit, x: number, jump: boolean): (f: FrameInfo, flow: number) => void {
  const { world: w, root } = k
  const g = findGap(road, x, 0)
  const a = road.samples[g.i0 - 1]!, b = road.samples[g.i1 + 1]!
  const len = Math.hypot(b.x - a.x, b.z - a.z)
  const dir = new THREE.Vector3(b.x - a.x, 0, b.z - a.z).normalize()
  const yaw = Math.atan2(dir.x, dir.z)
  const W = 24, PITCH = 15.5, L = 13.8
  const n = Math.max(3, Math.round(len / PITCH))
  const { body, lamp } = raftGeometry(W, L)
  const bodyMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.85 })
  const lampMat = new THREE.MeshBasicMaterial({ color: new THREE.Color(3.2, 1.7, 0.6), toneMapped: false })
  const mid = Math.floor(n / 2)
  type Raft = { pl: Platform; m: THREE.Group; u: number; dip: number; ramp: boolean }
  const list: Raft[] = []
  for (let q = 0; q < n; q++) {
    if (jump && q === mid) continue
    const ramp = jump && q === mid - 1
    const pl: Platform = { x: 0, z: 0, hx: W / 2, hz: PITCH / 2 + 0.8, cos: 1, sin: 0, y0: 0.7, y1: 0.7, vx: 0, vz: 0, live: true, kick: ramp }
    w.platforms.push(pl)
    const grp = new THREE.Group()
    const mesh = new THREE.Mesh(body, bodyMat)
    mesh.castShadow = true
    mesh.receiveShadow = true
    grp.add(mesh, new THREE.Mesh(lamp, lampMat))
    if (ramp) {
      // a wedge of planks on top: the ramp up to the jump
      const wedge = new Mesher()
      for (let p = 0; p < 6; p++) wedge.box(W - 1, 0.25 + p * 0.38, L / 6, 0, (0.25 + p * 0.38) / 2 + 0.15, -L / 2 + (p + 0.5) * (L / 6), 0x9a7450)
      grp.add(new THREE.Mesh(wedge.build(), bodyMat))
    }
    grp.userData['keep'] = true
    root.add(grp)
    list.push({ pl, m: grp, u: (q + 0.5) / n, dip: 0, ramp })
  }
  const pos = new THREE.Vector3()
  return (f, flow) => {
    // (the bow never takes a raft out from under the road line)
    const amp = 1.2 + flow * 3.6
    for (const r of list) {
      // the chain's bow at this raft, and its slope there
      const bow = (u: number): number => amp * Math.sin(Math.PI * u) * (0.62 + 0.38 * Math.sin(f.time * (0.35 + flow * 0.3) + u * 2.2))
      const off = bow(r.u), slope = (bow(r.u + 0.02) - bow(r.u - 0.02)) / (0.04 * len)
      pos.set(a.x + dir.x * len * r.u + off, 0, a.z + dir.z * len * r.u)
      const ry = yaw + Math.atan(slope) * (dir.z > 0 ? -1 : 1)
      // down a little under a car
      const on = f.racers.some((q) => q.racer.platform === r.pl)
      r.dip += ((on ? 0.3 : 0) - r.dip) * Math.min(1, f.dt * 5)
      const bob = Math.sin(f.time * 1.3 + r.u * 9) * 0.08 - r.dip
      // (the deck rides a metre up on its logs: a car on it is always well clear of the water)
      const top = 1.45 + bob
      const vx = (pos.x - r.pl.x) / Math.max(1e-3, f.dt)
      r.pl.vx = Number.isFinite(vx) && Math.abs(vx) < 30 ? vx : 0
      r.pl.vz = 0
      r.pl.x = pos.x; r.pl.z = pos.z
      r.pl.cos = Math.cos(ry); r.pl.sin = Math.sin(ry)
      r.pl.y0 = top
      r.pl.y1 = r.ramp ? top + 2.3 : top
      r.m.position.set(pos.x, top, pos.z)
      r.m.rotation.set(0, ry, Math.sin(f.time * 0.9 + r.u * 5) * 0.015)
    }
  }
}

// ───────────────────────────── lanterns

/** A paper lantern: a soft round body on a little wooden tray. */
function lanternBody(): THREE.BufferGeometry {
  const m = new Mesher()
  m.add(new THREE.CylinderGeometry(0.42, 0.5, 0.75, 10), trs(0, 0.55, 0), 0xffffff)
  m.add(new THREE.CylinderGeometry(0.3, 0.42, 0.12, 10), trs(0, 0.98, 0), 0xffffff)
  m.box(1.05, 0.14, 1.05, 0, 0.1, 0, 0x553a20)
  return m.build()
}

/**
 * Hundreds of lanterns floating down the river, each glowing warm, bobbing
 * and turning, faster as the current picks up. None drift through a raft
 * crossing (they slip by underneath).
 */
function riverLanterns(k: BuildKit): (f: FrameInfo, flow: number) => void {
  const { root } = k
  const N = 900
  const geo = lanternBody()
  const cols = [new THREE.Color(3.0, 1.5, 0.5), new THREE.Color(3.2, 1.1, 0.4), new THREE.Color(2.8, 2.0, 0.8), new THREE.Color(3.0, 0.8, 0.5)]
  const mat = new THREE.MeshBasicMaterial({ vertexColors: true, toneMapped: false })
  const inst = new THREE.InstancedMesh(geo, mat, N)
  inst.frustumCulled = false
  const seeds: { x: number; z: number; v: number; ph: number }[] = []
  const X0 = -1300, X1 = 1500
  for (let q = 0; q < N; q++) {
    const x = X0 + Math.random() * (X1 - X0)
    seeds.push({ x, z: (Math.random() - 0.5) * 2, v: 0.5 + Math.random() * 0.6, ph: Math.random() * 6 })
    inst.setColorAt(q, cols[q % cols.length]!)
  }
  inst.userData['keep'] = true
  root.add(inst)
  // a soft glow round each, and its reflection on the water
  const gp = new Float32Array(N * 3), rp = new Float32Array(N * 3)
  const gg = new THREE.BufferGeometry(), rg = new THREE.BufferGeometry()
  gg.setAttribute('position', new THREE.BufferAttribute(gp, 3))
  rg.setAttribute('position', new THREE.BufferAttribute(rp, 3))
  const halo = new THREE.Points(gg, new THREE.PointsMaterial({ map: softDot(), size: 5, color: new THREE.Color(1.6, 0.8, 0.3), transparent: true, opacity: 0.55, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false }))
  const refl = new THREE.Points(rg, new THREE.PointsMaterial({ map: softDot(), size: 4, color: new THREE.Color(1.0, 0.5, 0.2), transparent: true, opacity: 0.35, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false }))
  for (const p of [halo, refl]) { p.frustumCulled = false; p.userData['keep'] = true; root.add(p) }
  const mx = new THREE.Matrix4(), hide = new THREE.Matrix4().makeScale(0, 0, 0)
  let drift = 0
  return (f, flow) => {
    drift += f.dt * (0.8 + flow * 3.5)
    for (let q = 0; q < N; q++) {
      const s = seeds[q]!
      const x = X0 + ((((s.x - X0) + drift * s.v * 1.6) % (X1 - X0)) + (X1 - X0)) % (X1 - X0)
      const zc = Math.sin(x * 0.004) * 8
      const gorge = smooth(GORGE.x0 - 60, GORGE.x0 + 20, x) * smooth(GORGE.x1 + 60, GORGE.x1 - 20, x)
      const half = THREE.MathUtils.lerp(80, 28, gorge)
      const z = zc + s.z * half + Math.sin(f.time * 0.2 + s.ph) * 2
      const y = 0.05 + Math.sin(f.time * 1.4 + s.ph) * 0.06
      // (nothing drifts through a raft crossing)
      if (Math.abs(x - CHAIN_X) < 14 || Math.abs(x - SHORT_X) < 14) { inst.setMatrixAt(q, hide); gp.set([0, -99, 0], q * 3); rp.set([0, -99, 0], q * 3); continue }
      mx.compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), s.ph + f.time * 0.1), new THREE.Vector3(1, 1, 1))
      inst.setMatrixAt(q, mx)
      gp.set([x, y + 0.6, z], q * 3)
      rp.set([x, y - 0.7, z], q * 3)
    }
    inst.instanceMatrix.needsUpdate = true
    gg.getAttribute('position').needsUpdate = true
    rg.getAttribute('position').needsUpdate = true
  }
}

/** Sky lanterns rising slowly off the river into the night, drifting on the air. */
function skyLanterns(k: BuildKit): (f: FrameInfo) => void {
  const { root } = k
  const N = 160, pos = new Float32Array(N * 3)
  const seeds = Array.from({ length: N }, () => ({ x: -1000 + Math.random() * 2300, z: (Math.random() - 0.5) * 140, t: Math.random(), v: 0.004 + Math.random() * 0.004 }))
  const g = new THREE.BufferGeometry()
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3))
  const pts = new THREE.Points(g, new THREE.PointsMaterial({ map: softDot(), size: 9, color: new THREE.Color(2.4, 1.2, 0.4), transparent: true, opacity: 0.85, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false, sizeAttenuation: true }))
  pts.frustumCulled = false
  pts.userData['keep'] = true
  root.add(pts)
  return (f) => {
    for (let q = 0; q < N; q++) {
      const s = seeds[q]!
      const u = (s.t + f.time * s.v) % 1
      pos.set([s.x + u * 220 + Math.sin(f.time * 0.3 + q) * 6, 4 + u * 420, s.z + Math.sin(u * 6 + q) * 30], q * 3)
    }
    g.getAttribute('position').needsUpdate = true
  }
}

/** Strings of round paper lanterns across the gorge, cliff to cliff, sagging. */
function gorgeStrings(k: BuildKit): void {
  const { root, world: w, circuit: c } = k
  // how high a point must be to hang clear over any road below it (lantern bottoms 8 m up)
  const need = (x: number, z: number): number => {
    let y = -1e9
    for (const p of c.all) for (let i = 0; i < p.count; i += 2) { const s = p.samples[i]!; if (Math.hypot(s.x - x, s.z - z) < p.widths[i]! / 2 + 8) y = Math.max(y, s.y + 10.5) }
    return y
  }
  const line: number[] = [], spots: THREE.Matrix4[] = [], colors: THREE.Color[] = []
  const pal = [new THREE.Color(3.2, 0.7, 0.35), new THREE.Color(3.2, 1.6, 0.5), new THREE.Color(2.6, 2.2, 0.9)]
  for (let s = 0; s < 9; s++) {
    const x = GORGE.x0 + 30 + s * ((GORGE.x1 - GORGE.x0 - 60) / 8)
    const zN = -70, zS = 62
    const yN = Math.min(w.terrainAt(x, zN), 60) + 2, yS = Math.min(w.terrainAt(x, zS), 60) + 2
    // sag as deep as it can go and still clear the road
    let sag = 16, lift = 0
    for (let q = 1; q < 24; q++) {
      const u = q / 24, x0 = x + Math.sin(u * 3 + s) * 2, z0 = THREE.MathUtils.lerp(zN, zS, u)
      const short = need(x0, z0) - (THREE.MathUtils.lerp(yN, yS, u) - Math.sin(Math.PI * u) * sag)
      if (short > 0) { const cut = Math.min(short / Math.sin(Math.PI * u), sag - 3); sag -= cut; lift = Math.max(lift, short - cut * Math.sin(Math.PI * u)) }
    }
    let prev: THREE.Vector3 | null = null
    for (let q = 0; q <= 24; q++) {
      const u = q / 24
      const p = new THREE.Vector3(x + Math.sin(u * 3 + s) * 2, THREE.MathUtils.lerp(yN, yS, u) + lift - Math.sin(Math.PI * u) * sag, THREE.MathUtils.lerp(zN, zS, u))
      if (prev) line.push(prev.x, prev.y, prev.z, p.x, p.y, p.z)
      prev = p
      if (q > 0 && q < 24 && q % 2 === 0) {
        spots.push(trs(p.x, p.y - 1.2, p.z, 0, new THREE.Vector3(1, 1.2, 1)))
        colors.push(pal[(q + s) % pal.length]!)
      }
    }
  }
  const lg = new THREE.BufferGeometry()
  lg.setAttribute('position', new THREE.Float32BufferAttribute(line, 3))
  const rope = new THREE.LineSegments(lg, new THREE.LineBasicMaterial({ color: 0x2a2018 }))
  rope.userData['keep'] = true
  root.add(rope)
  const ball = new THREE.SphereGeometry(1.1, 14, 10)
  const inst = new THREE.InstancedMesh(ball, new THREE.MeshBasicMaterial({ toneMapped: false }), spots.length)
  spots.forEach((m, q) => { inst.setMatrixAt(q, m); inst.setColorAt(q, colors[q]!) })
  inst.userData['keep'] = true
  root.add(inst)
  // their glow
  const gp = new Float32Array(spots.length * 3)
  const v = new THREE.Vector3()
  spots.forEach((m, q) => { v.setFromMatrixPosition(m); gp.set([v.x, v.y, v.z], q * 3) })
  const gg = new THREE.BufferGeometry()
  gg.setAttribute('position', new THREE.BufferAttribute(gp, 3))
  const halo = new THREE.Points(gg, new THREE.PointsMaterial({ map: softDot(), size: 9, color: new THREE.Color(1.6, 0.7, 0.3), transparent: true, opacity: 0.6, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false }))
  halo.userData['keep'] = true
  root.add(halo)
}

/** The arched bridge: two red-lacquered ribs under the deck, posts up to it, stone footings, lanterns along it. */
function bridge(k: BuildKit): void {
  const { circuit: c, world: w } = k
  // the deck runs between these samples
  const i0 = c.track(-688, -112, 0, c.count, 31.5) - 6, i1 = c.track(-688, 112, 0, c.count, 31.5) + 6
  const m = new Mesher(), stone = new Mesher(), lamps: THREE.Matrix4[] = []
  for (let i = i0; i <= i1; i += 3) {
    const p = c.samples[i]!, r = c.rights[i]!, t = c.tangents[i]!, half = c.widths[i]! / 2
    const ground = Math.max(w.terrainAt(p.x, p.z), -5)
    const u = (i - i0) / (i1 - i0)
    // the ribs: an arch from bank to bank, highest in the middle
    const rib = ground + (p.y - 4 - ground) * Math.sin(Math.PI * u) ** 0.6
    const yaw = Math.atan2(t.x, t.z)
    for (const s of [-1, 1]) {
      const x = p.x + r.x * (half - 1) * s, z = p.z + r.z * (half - 1) * s
      m.box(1.6, 2.4, (c.length / c.count) * 3.4, x, rib, z, 0xa82a1e, yaw)
      // posts from the rib up to the deck
      if ((i - i0) % 6 === 0) m.box(0.8, Math.max(0.5, p.y - rib - 1), 0.8, x, (p.y + rib) / 2 - 0.5, z, 0xa82a1e, yaw)
      // a lantern hanging from the rail every so often
      if ((i - i0) % 12 === 0) lamps.push(trs(p.x + r.x * (half + 0.9) * s, p.y + 1.3, p.z + r.z * (half + 0.9) * s, 0, new THREE.Vector3(1, 1.3, 1)))
    }
    // cross beams under the deck
    m.box(half * 2, 0.6, 0.7, p.x, p.y - 1.1, p.z, 0x6a1c14, yaw)
  }
  // stone footings at each end where the ribs come down
  for (const i of [i0, i1]) { const p = c.samples[i]!; stone.box(c.widths[i]! + 6, 10, 10, p.x, w.terrainAt(p.x, p.z) - 2, p.z, 0x6a6a64, Math.atan2(c.tangents[i]!.x, c.tangents[i]!.z)) }
  place(k, m, surface('paint', { rough: 0.55 }))
  place(k, stone, surface('stone'))
  const inst = new THREE.InstancedMesh(new THREE.SphereGeometry(0.6, 12, 8), glow(3.2, 1.2, 0.45), lamps.length)
  lamps.forEach((mm, q) => inst.setMatrixAt(q, mm))
  inst.userData['keep'] = true
  k.root.add(inst)
  void curvedBeam
}

/** Wooden stilts under every raised stretch that isn't the bridge or a raft crossing. */
function stilts(k: BuildKit): void {
  const { world: w } = k
  const m = new Mesher()
  for (const road of k.circuit.all) for (let i = 0; i < road.count; i += 6) {
    if (!road.raised[i] || road.gap[i] || road.deck[i] === 2) continue
    const p = road.samples[i]!, r = road.rights[i]!, half = road.widths[i]! / 2
    for (const s of [-1, 1]) {
      const x = p.x + r.x * (half - 0.8) * s, z = p.z + r.z * (half - 0.8) * s, g = w.terrainAt(x, z)
      const h = p.y - 0.6 - g
      if (h < 0.6) continue
      m.box(0.7, h, 0.7, x, g + h / 2, z, 0x3a2a1a)
    }
  }
  if (!m.empty) place(k, m, surface('wood'))
}
