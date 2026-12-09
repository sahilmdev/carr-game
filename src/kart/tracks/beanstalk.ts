import * as THREE from 'three'
import { canvasTexture, fbm2, smooth, trs } from '../../game/biomes/kit'
import { Mesher, place, surface } from '../art/arch'
import { forest, grass } from '../art/foliage'
import { mountainRing } from '../art/terrain'
import type { BuildKit, PointOpts, TrackDef, TrackPoint } from '../types'
import { arrows, crates, drift, findGap, gantry, mist, movingDeck } from './parts'

/*
 * Beanstalk: out of a cottage garden and up a beanstalk as tall as a
 * mountain. The road winds twice round the stalk, up through the cloud layer,
 * along a road of cloud to a castle standing on the sky, and then all the way
 * back down on one long, fast descent to the garden.
 *
 * The leaves are the race. Two of the gaps in the cloud road are bridged by
 * giant leaves that bob on their stems like springs. Hit one as it rises and
 * it throws you off its tip; hit it as it drops and you sink with it and
 * climb out onto the far side. The road round the castle walls is the slow,
 * safe way past the courtyard.
 *
 * Lap 2: the wind gets up above the clouds and the leaves bob harder.
 * Last lap: the giant is home. Every few seconds a footstep shakes the sky,
 * and the leaves jolt.
 */

const R: PointOpts = { raised: true, rail: 'LR' }
/** The stalk, the spiral round it, and how far each turn climbs. */
const STALK = { x: 0, z: 0, r: 26 }
/** The stalk's height: its crown stands far above the castle. */
const STALK_H = 330
const SPIRAL = { r: 72, y0: 5, rise: 10 }
/** How far above the garden the cloud road runs (the top of the spiral). */
const TOP = SPIRAL.y0 + SPIRAL.rise * 16
/** The cloud layer the spiral breaks through. */
const CLOUDS = 130

function spiral(): TrackPoint[] {
  const out: TrackPoint[] = []
  for (let q = 0; q <= 16; q++) {
    const a = ((90 + 45 * q) * Math.PI) / 180
    const o: PointOpts = { ...R, w: 16 }
    if (q === 4 || q === 12) o.items = true
    if (q === 8) o.pad = 0
    out.push([STALK.x + Math.cos(a) * SPIRAL.r, SPIRAL.y0 + SPIRAL.rise * q, STALK.z + Math.sin(a) * SPIRAL.r, o])
  }
  return out
}

const POINTS: TrackPoint[] = [
  // 0: the cottage garden
  [380, 2, 330, { w: 20 }],
  [250, 2, 250, { pad: 0 }],
  [140, 3, 140, { items: true }],
  // 3: twice round the stalk, up through the clouds (3 to 19)
  ...spiral(),
  // 20: the cloud road, with two leaves for bridges
  [-90, TOP + 2, 104, { ...R }],
  [-170, TOP + 3, 104, { ...R, w: 15 }],
  [-215, TOP + 3, 104, { gap: true, w: 15 }],
  [-260, TOP + 3, 104, { ...R, w: 15 }],
  [-372, TOP + 5, 50, { ...R, items: true }],
  [-424, TOP + 7, -58, { ...R, w: 15 }],
  [-424, TOP + 7, -103, { gap: true, w: 15 }],
  [-424, TOP + 7, -148, { ...R, w: 15 }],
  // 28: the castle on the clouds: in at the gate, across the courtyard
  [-404, TOP + 10, -226, { ...R, pad: 0 }], // the battlements road leaves here
  [-330, TOP + 12, -300, { ...R, w: 22, items: true }],
  [-236, TOP + 11, -332, { ...R }], // 30: the battlements road rejoins
  // 31: the long way down, a steady plunge all the way to the garden
  [-100, 150, -362, { ...R }],
  [80, 116, -372, { ...R, pad: 0 }],
  [250, 84, -350, { ...R }],
  [380, 57, -282, { ...R, items: true }],
  [450, 29, -150, { ...R }],
  [462, 2, 0],
  [470, 2, 220, { items: true }],
]

export const beanstalk: TrackDef = {
  id: 'beanstalk',
  biome: 'fantasy',
  name: 'Beanstalk',
  news: ['WIND ABOVE THE CLOUDS', 'THE GIANT IS HOME'],
  ambience: 'sky',
  width: 17,
  bank: 2.2,
  shoulder: 16,
  accent: 0x6ad84a,
  far: 0x6a9a4a,
  // (below the lowest the road goes: at 0 it covered the road where it dips after the descent)
  farY: -4,
  rails: 'wood',
  piers: 'none',
  maxBank: 0.16,
  road: { lines: 'circuit', kerbColors: [0x5ab83a, 0xf4f0d8], grime: 0x4a5a2a, tone: 0xe0e8c8, edgeLine: 0xf4f0d8, lift: 0.04 },
  terrain: { layers: ['grass', 'forest_floor', 'rock_pitted_mossy', 'brown_mud_leaves_01'], tile: [22, 12, 20, 10], tints: [0xa8d870, 0xc8d090, 0xb8c0a8, 0xb0a080] },
  look: {
    tod: 'morning', generatedSky: true, top: [0.16, 0.4, 0.88], horizon: [0.76, 0.86, 1.0], mix: 1,
    fog: [0.78, 0.86, 0.96], fogDensity: 0.0006, fogBase: CLOUDS - 20, fogFall: 0.02, sunGlow: 0.8,
    exposure: 0.98, sun: 1.5, hemi: 1.05, bloom: 0.2, shafts: 0.45, env: 0.95,
    grade: [1.14, 1.06, 0.004, 0.004, 0.008, 1.04, 1.02, 0.98, 0.24],
  },
  points: POINTS,
  branches: [
    {
      // round the castle walls instead of through the courtyard: longer, and narrow
      name: 'Battlements', from: 28, to: 30, odds: 0.3,
      points: [
        [-470, TOP + 14, -300, { ...R, w: 12 }],
        [-420, TOP + 16, -390, { ...R, w: 12, items: true }],
        [-310, TOP + 14, -400, { ...R, w: 12 }],
      ],
    },
  ],
  ground(x, z) {
    const n = fbm2(x * 0.005, z * 0.005)
    let h = 1 + n * 3
    // rolling hills away from the garden, mountains far out
    h += smooth(500, 900, Math.hypot(x, z)) * (14 + n * 30)
    h += smooth(1100, 1500, Math.hypot(x, z)) * (60 + n * 80)
    return h
  },
  splat(_x, _z, h, slope, roadDist, mix, tint) {
    mix[0] = 1 - smooth(0.4, 0.8, slope)
    mix[1] = smooth(14, 4, roadDist) * 0.35
    mix[2] = smooth(0.45, 0.85, slope)
    mix[3] = smooth(4, 1, roadDist) * 0.3
    const lush = 1 - smooth(10, 60, h) * 0.2
    tint.setRGB(lush, 1, lush * 0.92)
  },
  surfaceAt: () => 'grass',
  async build(k) {
    const { circuit: c, world: w, d, root } = k
    gantry(k, 'Beanstalk', '#6ad84a')
    arrows(k, 0x6ad84a)
    mountainRing(root, 0, 0, { inner: 1500, outer: 3200, height: 320, rock: 0x7a8a9a, snow: 0xf4f8ff, snowLine: 220, seed: 81 })
    const sway = stalk(k)
    spiralArms(k)
    cloudLayer(k)
    castle(k)
    descentVines(k)
    // (the start is open ground: no cottage, no pods)
    const leaves = [leafBridge(k, -215, 104), leafBridge(k, -424, -103)]

    grass(k, { density: 2, reach: 24, height: [0.5, 1.0], colors: [0x8ac850, 0x7ab848, 0x9ad860], test: (_x, _z, y) => y < 20 })
    forest(k, 'oak', d.spots(60, 30, 200, { clear: 22, test: (_x, _z, y) => y < 30 }), { scale: [1, 1.6], tints: [0x5a9a3a, 0x6aa840] })
    const pollen = drift(k, 260, 0xfff6c0, 0.3, -0.1)
    ;(pollen.material as THREE.PointsMaterial).opacity = 0.45

    let stepT = 4, jolt = 0
    k.onFrame((f) => {
      const last = f.totalLaps > 1 && f.lap >= f.totalLaps
      const windy = f.lap >= 2
      // the giant's footsteps on the last lap
      if (last) {
        stepT -= f.dt
        if (stepT <= 0) {
          stepT = 5.5
          jolt = 1
          k.sfx('whumpf', 0.9)
          k.flash(0.9, 0.85, 0.7, 0.15)
        }
      } else stepT = 4
      jolt = Math.max(0, jolt - f.dt * 1.4)
      for (const l of leaves) l(f.time, windy ? 2.2 : 1.4, jolt)
      // the wind above the clouds, across the cloud road
      const high = f.player.y > CLOUDS + 10
      w.wind.x = windy && high ? Math.sin(f.time * 0.35) * 4.5 : 0
      w.wind.z = windy && high ? Math.cos(f.time * 0.27) * 2.5 : 0
      sway(f.time, windy ? 1 : 0.5)
    })
    void c
  },
}

const green = (rough = 0.7): THREE.MeshStandardMaterial => new THREE.MeshStandardMaterial({ vertexColors: true, roughness: rough, metalness: 0 })

/** The stalk: a tapering green trunk, ribbed, with leaves between the turns of the road and a crown far above the clouds. */
function stalk(k: BuildKit): (time: number, amt: number) => void {
  const { root, world: w } = k
  const tex = canvasTexture(256, 512, (g, W, H) => {
    g.fillStyle = '#4a9a3a'
    g.fillRect(0, 0, W, H)
    for (let x = 0; x < W; x += 32) {
      const gr = g.createLinearGradient(x, 0, x + 32, 0)
      gr.addColorStop(0, 'rgba(20,60,20,0.55)'); gr.addColorStop(0.5, 'rgba(140,210,90,0.35)'); gr.addColorStop(1, 'rgba(20,60,20,0.55)')
      g.fillStyle = gr
      g.fillRect(x, 0, 32, H)
    }
    for (let q = 0; q < 300; q++) { g.fillStyle = `rgba(180,230,120,${0.1 + Math.random() * 0.2})`; g.fillRect(Math.random() * W, Math.random() * H, 2, 6 + Math.random() * 14) }
  })
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping
  tex.repeat.set(6, 11)
  const trunk = new THREE.Mesh(new THREE.CylinderGeometry(STALK.r * 0.55, STALK.r, STALK_H, 32, 16), new THREE.MeshStandardMaterial({ map: tex, roughness: 0.6 }))
  trunk.position.set(STALK.x, STALK_H / 2 - 2, STALK.z)
  root.add(trunk)
  w.addPost(STALK.x, STALK.z, STALK.r + 1)
  // a leaf: a long pointed blade with a midrib, curling down at the tip
  const blade = new THREE.Shape()
  blade.moveTo(0, 0)
  blade.bezierCurveTo(10, 9, 40, 12, 64, 0)
  blade.bezierCurveTo(40, -12, 10, -9, 0, 0)
  const bladeGeo = new THREE.ShapeGeometry(blade, 12)
  bladeGeo.rotateX(-Math.PI / 2)
  const pos = bladeGeo.getAttribute('position') as THREE.BufferAttribute
  for (let i = 0; i < pos.count; i++) pos.setY(i, -Math.pow(pos.getX(i) / 64, 2) * 10 + Math.abs(pos.getZ(i)) * 0.18)
  bladeGeo.computeVertexNormals()
  const leafMat = new THREE.MeshStandardMaterial({ color: 0x5ab83a, roughness: 0.55, side: THREE.DoubleSide })
  const leaves: { m: THREE.Mesh; base: number }[] = []
  // between the turns of the spiral (each turn climbs SPIRAL.rise * 8), and up above the clouds
  for (let q = 0; q < 18; q++) {
    const y = SPIRAL.y0 + 30 + q * 17 + (q > 8 ? 26 : 0)
    const a = q * 2.4
    const m = new THREE.Mesh(bladeGeo, leafMat)
    const r0 = STALK.r * (1 - (y / STALK_H) * 0.45)
    m.position.set(STALK.x + Math.cos(a) * r0, y, STALK.z + Math.sin(a) * r0)
    m.rotation.y = -a
    m.scale.setScalar(0.8 + (q % 3) * 0.2)
    root.add(m)
    leaves.push({ m, base: m.rotation.z })
  }
  // curling tendrils round the trunk
  const tm = new Mesher()
  for (let t = 0; t < 3; t++) {
    let prev: THREE.Vector3 | null = null
    for (let q = 0; q <= 130; q++) {
      const y = 4 + q * 2.4, a = q * 0.22 + t * 2.1, r = STALK.r * (1 - (y / STALK_H) * 0.45) + 1.2
      const p = new THREE.Vector3(STALK.x + Math.cos(a) * r, y, STALK.z + Math.sin(a) * r)
      if (prev) tm.bar(prev, p, 1.1, 0x3a8a2a, 6)
      prev = p
    }
  }
  place(k, tm, green(0.6))
  // the crown: a burst of leaves high above the clouds
  for (let q = 0; q < 9; q++) {
    const m = new THREE.Mesh(bladeGeo, leafMat)
    m.position.set(STALK.x, STALK_H - 4, STALK.z)
    m.rotation.set(0, (q / 9) * Math.PI * 2, 0.5)
    m.scale.setScalar(1.3)
    root.add(m)
  }
  return (time, amt) => {
    leaves.forEach((l, i) => { l.m.rotation.z = l.base + Math.sin(time * 0.9 + i) * 0.06 * amt })
  }
}

/** Woody arms from the stalk out under the spiral road, holding it up. */
function spiralArms(k: BuildKit): void {
  const { circuit: c } = k
  const m = new Mesher()
  for (let i = 0; i < c.count; i += 9) {
    const p = c.samples[i]!
    const dx = p.x - STALK.x, dz = p.z - STALK.z, d = Math.hypot(dx, dz)
    if (d > SPIRAL.r + 14 || d < SPIRAL.r - 14 || p.y < 8) continue
    const ux = dx / d, uz = dz / d
    const inner = new THREE.Vector3(STALK.x + ux * STALK.r * 0.7, p.y - 9, STALK.z + uz * STALK.r * 0.7)
    // well under the deck all the way across, following its bank: an arm just
    // under the surface came up through the road on the banked turns
    const rt = c.rights[i]!, out = Math.sign(rt.x * ux + rt.z * uz) || 1
    const under = c.at(i, -out * 2, -2.2, new THREE.Vector3())
    const tip = c.at(i, out * Math.min(7.5, c.widths[i]! / 2 - 0.5), -2.0, new THREE.Vector3())
    m.bar(inner, under, 1.3, 0x4a7a2a, 7)
    m.bar(under, tip, 0.7, 0x4a7a2a, 6)
  }
  place(k, m, green(0.65))
}

/** The cloud layer: a floor of soft cloud round the stalk at the height the road breaks through, and heaps under the cloud road. */
function cloudLayer(k: BuildKit): void {
  const { circuit: c, d } = k
  const spots: THREE.Vector3[] = []
  for (let q = 0; q < 80; q++) {
    const a = d.rand() * Math.PI * 2, r = 120 + d.rand() * 700
    spots.push(new THREE.Vector3(Math.cos(a) * r, CLOUDS - 4 + d.rand() * 14, Math.sin(a) * r - 80))
  }
  mist(k, spots, [140, 46], 0xffffff, 0.75)
  // solid-looking heaps of cloud under every raised stretch high up
  const m = new Mesher()
  for (const road of c.all) for (let i = 0; i < road.count; i += 7) {
    const p = road.samples[i]!
    if (p.y < TOP - 8 || road.gap[i]) continue
    // (not round the stalk: the spiral has its arms)
    if (Math.hypot(p.x - STALK.x, p.z - STALK.z) < SPIRAL.r + 20) continue
    const r = road.rights[i]!
    for (const s of [-0.6, 0, 0.6]) {
      const sz = 7 + d.rand() * 6
      m.add(new THREE.SphereGeometry(sz, 12, 8), trs(p.x + r.x * s * 12, p.y - sz * 0.7 - 1.2, p.z + r.z * s * 12, 0, new THREE.Vector3(1.3, 0.7, 1.3)), [0xffffff, 0xf4f6ff, 0xeef2fa][Math.floor(d.rand() * 3)]!)
    }
  }
  if (!m.empty) place(k, m, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1, metalness: 0 }), false)
}

/** The castle on the clouds: walls, round towers with blue cones and banners, and a gatehouse over the road. */
function castle(k: BuildKit): void {
  const { circuit: c, world: w } = k
  const m = new Mesher(), roof = new Mesher()
  const cx = -360, cz = -300, y0 = TOP + 6
  // a great cloud the castle stands on
  const base = new Mesher()
  for (let q = 0; q < 26; q++) {
    const a = (q / 26) * Math.PI * 2, r = 90 + (q % 3) * 14
    base.add(new THREE.SphereGeometry(30, 12, 8), trs(cx + Math.cos(a) * r * 0.9, y0 - 14, cz + Math.sin(a) * r * 0.8, 0, new THREE.Vector3(1.4, 0.55, 1.4)), 0xffffff)
  }
  base.add(new THREE.CylinderGeometry(130, 90, 14, 32), trs(cx, y0 - 10, cz), 0xf4f6fc)
  place(k, base, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1 }), false)
  // the towers, round the courtyard and clear of every road
  const tower = (x: number, z: number, h: number, r: number) => {
    for (const road of c.all) for (let i = 0; i < road.count; i += 3) if (Math.hypot(road.samples[i]!.x - x, road.samples[i]!.z - z) < r + road.widths[i]! / 2 + 3) return
    m.post(r, r, h, x, y0 - 4, z, 0xe8e0d0, 18)
    for (let q = 0; q < 10; q++) { const a = (q / 10) * Math.PI * 2; m.box(2.4, 2.2, 1.4, x + Math.cos(a) * r, y0 - 4 + h + 1, z + Math.sin(a) * r, 0xe8e0d0, -a) }
    roof.add(new THREE.ConeGeometry(r * 1.15, r * 2.3, 18), trs(x, y0 - 4 + h + r * 1.15 + 1.6, z), 0x3a6ad8)
    m.post(0.2, 0.2, 7, x, y0 - 4 + h + r * 2.3, z, 0x6a6a6a, 4)
    m.box(4, 2.2, 0.1, x + 2.1, y0 - 4 + h + r * 2.3 + 5.6, z, 0xf0c030)
    for (let fl = 1; fl < h / 8; fl++) m.box(1.6, 3, 0.4, x + r * 0.98, y0 - 4 + fl * 8, z, 0x3a3a5a, 0)
    w.addPost(x, z, r + 0.5)
  }
  for (const [x, z, h, r] of [[-300, -230, 34, 8], [-250, -270, 26, 6], [-260, -390, 40, 9], [-360, -420, 30, 7], [-470, -230, 28, 7], [-350, -360, 52, 11], [-430, -330, 22, 6]] as const) tower(x, z, h, r)
  // the gatehouse: two towers either side of the road, an arch across it high above the cars
  let best = 0, bd = 1e9
  for (let i = 0; i < c.count; i++) { const p = c.samples[i]!, dd = Math.hypot(p.x + 412, p.z + 190); if (dd < bd) { bd = dd; best = i } }
  const g = c.samples[best]!, r = c.rights[best]!, half = c.widths[best]! / 2 + 3
  for (const s of [-1, 1]) {
    const x = g.x + r.x * s * (half + 4), z = g.z + r.z * s * (half + 4)
    m.post(5, 5, 26, x, g.y - 6, z, 0xe8e0d0, 14)
    roof.add(new THREE.ConeGeometry(6, 13, 14), trs(x, g.y + 26.5, z), 0x3a6ad8)
    w.addPost(x, z, 5.4)
  }
  m.box(half * 2 + 14, 6, 6, g.x, g.y + 16, g.z, 0xe0d8c8, Math.atan2(-r.z, r.x))
  place(k, m, surface('stone', { rough: 0.8 }))
  place(k, roof, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.5, metalness: 0.2 }))
}

/** Twisted vine pillars under the long way down, from the road to the garden. */
function descentVines(k: BuildKit): void {
  const { circuit: c, world: w } = k
  const m = new Mesher()
  for (let i = 0; i < c.count; i += 16) {
    const p = c.samples[i]!
    if (!c.raised[i] || c.gap[i] || p.y > TOP - 10) continue
    if (Math.hypot(p.x - STALK.x, p.z - STALK.z) < SPIRAL.r + 20) continue
    const g = w.terrainAt(p.x, p.z)
    if (p.y - g < 5) continue
    const r = c.rights[i]!
    for (const s of [-1, 1]) {
      let prev: THREE.Vector3 | null = null
      for (let y = g - 1; y < p.y - 0.6; y += 3) {
        const t = (y - g) * 0.18 + s * 1.6
        const q = new THREE.Vector3(p.x + r.x * s * 5 + Math.cos(t) * 1.3, y, p.z + r.z * s * 5 + Math.sin(t) * 1.3)
        if (prev) m.bar(prev, q, 0.9, 0x4a8a2a, 6)
        prev = q
      }
      w.addPost(p.x + r.x * s * 5, p.z + r.z * s * 5, 1.6)
    }
  }
  if (!m.empty) place(k, m, green(0.6))
}

/** The garden: a thatched cottage, a picket fence, vegetable rows. */
function garden(k: BuildKit): void {
  const { world: w, d } = k
  const m = new Mesher()
  // the cottage, back from the start
  const hs = d.spots(1, 26, 34, { from: 0.0, to: 0.01, clear: 20 })[0]
  if (hs) {
    m.box(14, 6, 9, hs.x, hs.y + 3, hs.z, 0xf0e4c8, 0.4)
    m.add(new THREE.ConeGeometry(10.5, 6, 4), trs(hs.x, hs.y + 9, hs.z, 0.4 + Math.PI / 4, new THREE.Vector3(1.05, 1, 0.72)), 0xc8a050)
    m.post(0.7, 0.7, 4, hs.x + 4, hs.y + 8, hs.z - 1, 0x8a6a5a, 6)
    w.addBox(hs.x, hs.z, 7.4, 4.9, 0.4)
  }
  // a giant bean pod or two lying in the grass
  for (const s of d.spots(5, 18, 50, { clear: 14, test: (_x, _z, y) => y < 12 })) {
    m.add(new THREE.CapsuleGeometry(2.2, 12, 6, 12), trs(s.x, s.y + 1.6, s.z, d.rand() * 6, 1, 0, Math.PI / 2), 0x6ac83a)
    w.addPost(s.x, s.z, 4)
  }
  place(k, m, green(0.75))
}

/**
 * A giant leaf for a bridge over a gap in the cloud road: a deck the width of
 * the road on the leaf's back, bobbing on its stem. `amp` is how far it bobs
 * (m); `jolt` (0–1) kicks it down when the giant takes a step.
 */
function leafBridge(k: BuildKit, x: number, z: number): (time: number, amp: number, jolt: number) => void {
  const { circuit: c, root } = k
  const g = findGap(c, x, z)
  const lip = c.samples[g.i0 - 1]!, land = c.samples[g.i1 + 1]!
  const yaw = Math.atan2(land.x - lip.x, land.z - lip.z)
  const L = Math.hypot(land.x - lip.x, land.z - lip.z) + 12
  const mid = lip.clone().lerp(land, 0.5)
  const deck = movingDeck(k, c.widths[g.i0 - 1]! + 1, L, 0x4aa832, 0xd8f080, 0.6)
  // the leaf under the deck: a broad blade wider than the road, with a midrib, and the stem down to the cloud
  const leaf = new Mesher()
  const blade = new THREE.Shape()
  blade.moveTo(0, -L * 0.7)
  blade.bezierCurveTo(16, -L * 0.3, 16, L * 0.3, 0, L * 0.72)
  blade.bezierCurveTo(-16, L * 0.3, -16, -L * 0.3, 0, -L * 0.7)
  leaf.add(new THREE.ShapeGeometry(blade, 14), trs(0, -0.8, 0, 0, 1, -Math.PI / 2), 0x3a9a2a)
  leaf.box(1, 0.5, L * 1.3, 0, -0.5, 0, 0x8ad860)
  leaf.bar(new THREE.Vector3(0, -1, -L * 0.6), new THREE.Vector3(-14, -24, -L * 0.9), 1.4, 0x3a8a2a, 6)
  const mesh = new THREE.Mesh(leaf.build(), new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.55, side: THREE.DoubleSide }))
  mesh.frustumCulled = false
  root.add(mesh)
  const ph = x * 0.01
  return (time, amp, jolt) => {
    const y = mid.y + Math.sin(time * 1.6 + ph) * amp - jolt * 1.4
    deck.set(mid.x, mid.z, yaw, y, y, 0, 0)
    mesh.position.set(mid.x, y, mid.z)
    mesh.rotation.y = yaw
  }
}
