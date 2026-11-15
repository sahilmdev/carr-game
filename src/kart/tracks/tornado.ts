import * as THREE from 'three'
import { canvasTexture, fbm2, smooth, softDot, trs } from '../../game/biomes/kit'
import { atmos } from '../art/atmos'
import { Mesher, place, surface } from '../art/arch'
import { forest, grass } from '../art/foliage'
import { mountainRing } from '../art/terrain'
import type { Zone } from '../World'
import type { BuildKit, FrameInfo, TrackDef, TrackPoint } from '../types'
import { arrows, crates, drift, gantry } from './parts'

/*
 * Tornado Plains: open farm country, gold light under a black sky. Out of the
 * little town, through the wheat, past the windmills and the silos, over the
 * river and home; or cut through the farmyard on the dirt track, in one side
 * of the big barn and out the other, and ford the river.
 *
 * The tornado is the race. It wanders across the map on a different path
 * every time. Near it you're dragged sideways and debris flies; caught in it,
 * you're lifted and thrown, and set down further along: sometimes a short cut,
 * sometimes not. Lap 1 it stays out in the fields; lap 2 it crosses the road;
 * on the last lap a second one forms.
 */

const S = 1.2
const RIVER = { x: 350 * S, w: 26 }
const P = (x: number, y: number, z: number, o?: TrackPoint[3]): TrackPoint => [x * S, y, z * S, o]

const POINTS: TrackPoint[] = [
  // 0: through the town
  P(-200, 2, 300, { w: 20 }),
  P(-60, 2, 310, { pad: 0 }),
  P(80, 2, 300),
  // out into the wheat
  P(160, 3, 180, { items: true }),
  P(200, 3, 20),
  P(300, 4, -120),
  // past the windmills
  P(460, 5, -160, { items: true }),
  P(580, 5, -40), // 7: the farm track leaves
  P(600, 4, 140, { pad: 0 }),
  P(520, 3, 300, { items: true }),
  // over the river
  P(420, 4, 400),
  P(RIVER.x / S, 5, 445, { raised: true, rail: 'LR', deck: 'wood' }),
  P(280, 2, 480), // 12: the farm track rejoins
  P(120, 2, 560),
  P(-60, 2, 580, { items: true }),
  P(-220, 3, 540, { pad: 0 }),
  P(-320, 3, 420),
]

export const tornado: TrackDef = {
  id: 'tornado',
  name: 'Tornado Plains',
  news: ['IT\'S HEADING FOR THE ROAD', 'A SECOND TWISTER'],
  ambience: 'desert',
  width: 18,
  bank: 2.2,
  shoulder: 20,
  accent: 0xf0c040,
  far: 0x6a6a3a,
  farY: -1,
  rails: 'wood',
  road: { lines: 'highway', grime: 0x6a5a3a, tone: 0.95, edgeLine: 0xf0e0b0, lift: 0.18 },
  terrain: { layers: ['grass', 'brown_mud_leaves_01', 'aerial_sand', 'rock_pitted_mossy'], tile: [16, 10, 22, 18], tints: [0xd8b860, 0x7a5a3a, 0xc8a868, 0x8a8a7a] },
  look: {
    tod: 'sunset', generatedSky: true, top: [0.1, 0.11, 0.14], horizon: [0.95, 0.68, 0.32], mix: 0.85,
    fog: [0.52, 0.46, 0.38], fogDensity: 0.0008, fogBase: 30, fogFall: 0.008, sunGlow: 0.9,
    exposure: 1.3, sun: 1.6, hemi: 1.2, bloom: 0.35, shafts: 0.5, env: 0.9,
    grade: [1.1, 1.1, 0.01, 0.006, 0, 1.06, 1.0, 0.9, 0.34],
  },
  points: POINTS,
  branches: [
    {
      // the farm track: through the farmyard, in one end of the big barn and
      // out the other, then splash across the ford
      name: 'Farm track', from: 7, to: 12, odds: 0.45,
      points: [
        P(520, 4, 40, { deck: 'dirt', w: 14 }),
        P(440, 3, 200, { deck: 'dirt', w: 14, items: true }),
        P(365, 1, 330, { deck: 'dirt', w: 14 }),
      ],
    },
  ],
  ground(x, z) {
    const n = fbm2(x * 0.004, z * 0.004)
    let h = 2 + n * 4
    const d = Math.abs(x - RIVER.x - Math.sin(z * 0.006) * 24)
    h = THREE.MathUtils.lerp(-4, h, smooth(RIVER.w * 0.5, RIVER.w * 1.6, d))
    h += smooth(1000, 1400, Math.hypot(x - 150, z - 200)) * (30 + n * 50)
    return h
  },
  splat(x, z, h, slope, roadDist, mix, tint) {
    // fields: wheat in long strips, ploughed earth between
    const strip = Math.sin(x * 0.012 + z * 0.004) > 0.15 ? 1 : 0
    const field = smooth(14, 26, roadDist)
    mix[0] = 1 - field * (1 - strip) * 0.8
    mix[1] = field * (1 - strip) * 0.8 + smooth(-1, -3, h)
    mix[2] = smooth(10, 3, roadDist) * 0.4
    mix[3] = smooth(0.5, 0.9, slope)
    tint.setRGB(1, 1, 1)
  },
  surfaceAt: (x) => (Math.abs(x - RIVER.x) < RIVER.w * 0.6 ? 'mud' : 'grass'),
  async build(k) {
    const { circuit: c, d, root } = k
    gantry(k, 'Tornado Plains', '#f0c040')
    arrows(k, 0xf0c040)
    mountainRing(root, 150, 200, { inner: 1500, outer: 3200, height: 220, rock: 0x5a5a48, seed: 61 })
    river(k)
    farm(k)
    grass(k, { density: 2.2, reach: 26, height: [0.6, 1.1], colors: [0xd8b860, 0xc8a850, 0xe0c070], test: (_x, _z, y) => y > 0 })
    forest(k, 'oak', d.spots(50, 26, 160, { clear: 18 }), { scale: [0.9, 1.4], tints: [0x5a7a3a, 0x6a8a40] })
    crates(d, d.spots(10, 2.5, 8, { from: 0.0, to: 0.06, clear: 1.5 }), 0x8a6a4a)
    const twisters = [twister(k, 0), twister(k, 1)]
    const dust = drift(k, 400, 0xb8a078, 0.6, -1, true)
    const dm = dust.material as THREE.PointsMaterial
    const base = tornado.look.fogDensity
    k.onFrame((f) => {
      const last = f.totalLaps > 1 && f.lap >= f.totalLaps
      const roar = Math.max(twisters[0]!(f, f.lap >= 2 ? 'cross' : 'far'), twisters[1]!(f, last ? 'cross' : 'off'))
      k.loop('tornado', roar)
      const u = (f.lap - 1) / Math.max(1, f.totalLaps - 1)
      dm.opacity = 0.2 + u * 0.5
      atmos.params.x = base * (1 + u * 0.8)
    })
    void c
  },
}

/** The river across the plain: brown water in its shallow valley. */
function river(k: BuildKit): void {
  const { root } = k
  const pts: number[] = [], idx: number[] = []
  for (let q = 0; q <= 80; q++) {
    const z = -900 + q * 25
    const x = RIVER.x + Math.sin(z * 0.006) * 24
    pts.push(x - RIVER.w * 0.75, -1.6, z, x + RIVER.w * 0.75, -1.6, z)
    if (q > 0) { const a = (q - 1) * 2; idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2) }
  }
  const g = new THREE.BufferGeometry()
  g.setAttribute('position', new THREE.Float32BufferAttribute(pts, 3))
  g.setIndex(idx)
  g.computeVertexNormals()
  const m = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ color: 0x5a6a5a, roughness: 0.1, metalness: 0.2, side: THREE.DoubleSide }))
  root.add(m)
}

/** The farms: red barns (the big one straddles the farm track), silos, windmills, a farmhouse, bales and fences. */
function farm(k: BuildKit): void {
  const { world: w, d, root, circuit: c } = k
  const m = new Mesher()
  const barn = (x: number, z: number, yaw: number, s = 1, open = false) => {
    const y = w.terrainAt(x, z), W = 16 * s, L = 26 * s, H = 9 * s
    const cs = Math.cos(yaw), sn = Math.sin(yaw)
    const at = (lx: number, lz: number): [number, number] => [x + lx * cs + lz * sn, z - lx * sn + lz * cs]
    if (open) {
      // walls down both long sides only: the track runs through the ends
      for (const sd of [-1, 1]) { const [bx, bz] = at(sd * W / 2, 0); m.box(0.6, H, L, bx, y + H / 2, bz, 0xa02a22, yaw); w.addBox(bx, bz, 0.4, L / 2, -yaw) }
    } else {
      m.box(W, H, L, x, y + H / 2, z, 0xa02a22, yaw)
      w.addBox(x, z, W / 2, L / 2, -yaw)
    }
    for (const sd of [-1, 1]) { const [rx, rz] = at(sd * W * 0.27, 0); m.box(W * 0.62, 0.5, L + 1, rx, y + H + W * 0.17, rz, 0x3a3a3c, yaw, sd * 0.6) }
    m.box(W * 0.05, W * 0.5, L * 0.02, x, y + H + 1, z, 0xe8e2d0, yaw)
  }
  const silo = (x: number, z: number, h = 22) => {
    const y = w.terrainAt(x, z)
    m.post(4, 4, h, x, y, z, 0xb8bcc0, 18)
    m.add(new THREE.SphereGeometry(4, 16, 8, 0, Math.PI * 2, 0, Math.PI / 2), trs(x, y + h, z), 0x9a9ea4)
    w.addPost(x, z, 4.2)
  }
  // the big barn over the farm track
  const br = c.branches[0]!
  const bi = Math.floor(br.count * 0.45), bp = br.samples[bi]!, bt = br.tangents[bi]!
  barn(bp.x, bp.z, Math.atan2(bt.x, bt.z), 1.25, true)
  // farmyards
  for (const s of d.spots(5, 40, 120, { clear: 30 })) {
    barn(s.x, s.z, d.rand() * 6)
    silo(s.x + 22, s.z + 8)
    silo(s.x + 22, s.z - 4, 18)
  }
  // windmills out by the road, sails turning
  const sails: THREE.Group[] = []
  for (const s of d.spots(5, 30, 90, { from: 0.25, to: 0.45, clear: 22 })) {
    const y = w.terrainAt(s.x, s.z)
    m.post(2.6, 1.6, 20, s.x, y, s.z, 0xe8e0d0, 8)
    m.add(new THREE.ConeGeometry(2.4, 3, 8), trs(s.x, y + 21.5, s.z), 0x6a3a2a)
    w.addPost(s.x, s.z, 2.6)
    const g = new THREE.Group()
    const sm = new Mesher()
    for (let q = 0; q < 4; q++) sm.box(1.8, 11, 0.2, 0, 5.5, 0, 0xe8e2d0, 0, (q * Math.PI) / 2)
    g.add(new THREE.Mesh(sm.build(), surface('wood')))
    g.position.set(s.x, y + 19, s.z + 2.6)
    root.add(g)
    sails.push(g)
  }
  // round bales in the fields
  for (const s of d.spots(60, 14, 90, { clear: 10 })) m.add(new THREE.CylinderGeometry(1.2, 1.2, 1.6, 12), trs(s.x, s.y + 1.2, s.z, d.rand() * 6, 1, 0, Math.PI / 2), 0xd8b860)
  // the town at the start: a row of shopfronts each side
  for (let i = 0; i < Math.floor(c.count * 0.06); i += 14) {
    const p = c.samples[i]!, r = c.rights[i]!, t = c.tangents[i]!, yaw = Math.atan2(t.x, t.z)
    for (const sd of [-1, 1]) {
      const x = p.x + r.x * sd * 22, z = p.z + r.z * sd * 22, y = w.terrainAt(x, z)
      const h = 6 + ((i * 7) % 4)
      m.box(12, h, 10, x, y + h / 2, z, [0xc8a888, 0x9a6a5a, 0xd8c8a8, 0x8a8a7a][(i / 14 + sd + 2) % 4 | 0]!, yaw)
      m.box(12.6, 0.4, 3, x - r.x * sd * 6, y + 3.4, z - r.z * sd * 6, 0x3a2a2a, yaw)
      w.addBox(x, z, 6, 5, -yaw)
    }
  }
  // fences along the roads
  for (let i = 0; i < c.count; i += 6) {
    if (c.raised[i]) continue
    const p = c.samples[i]!, r = c.rights[i]!, h = c.widths[i]! / 2 + 7
    for (const sd of [-1, 1]) m.post(0.1, 0.1, 1.3, p.x + r.x * sd * h, w.terrainAt(p.x + r.x * sd * h, p.z + r.z * sd * h), p.z + r.z * sd * h, 0x6a5038, 4)
  }
  place(k, m, surface('paint', { rough: 0.8 }))
  k.onFrame((f) => sails.forEach((g, q) => { g.rotation.z = f.time * (0.8 + q * 0.1) }))
}

/**
 * A tornado: a dark funnel to the clouds, dust boiling round its foot and
 * debris flying round it. It wanders on a path picked fresh every race:
 * 'far' keeps it out in the fields, 'cross' takes it back and forth over the
 * road. Its pull drags you sideways from a long way off; its core lifts you.
 */
function twister(k: BuildKit, seedN: number): (f: FrameInfo, mode: 'far' | 'cross' | 'off') => number {
  const { root, world: w } = k
  const tex = canvasTexture(256, 256, (g, W, H) => {
    g.fillStyle = 'rgba(40,38,36,0.9)'; g.fillRect(0, 0, W, H)
    for (let q = 0; q < 220; q++) {
      const x = Math.random() * W, y = Math.random() * H
      const v = 70 + Math.random() * 60
      g.strokeStyle = `rgba(${v},${v - 4},${v - 10},${0.3 + Math.random() * 0.4})`
      g.lineWidth = 2 + Math.random() * 5
      g.beginPath(); g.moveTo(x, y); g.lineTo(x + 40 + Math.random() * 60, y + 8 + Math.random() * 10); g.stroke()
    }
  })
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping
  // fades out as it climbs into the cloud: no hard top edge
  const fade = canvasTexture(8, 128, (g, W, H) => {
    const gr = g.createLinearGradient(0, 0, 0, H)
    gr.addColorStop(0, '#000'); gr.addColorStop(0.45, '#888'); gr.addColorStop(1, '#fff')
    g.fillStyle = gr; g.fillRect(0, 0, W, H)
  })
  const mat = new THREE.MeshStandardMaterial({ map: tex, alphaMap: fade, color: 0x9a948a, transparent: true, opacity: 0.92, side: THREE.DoubleSide, depthWrite: false, roughness: 1 })
  const funnel = new THREE.Mesh(new THREE.CylinderGeometry(110, 8, 420, 28, 8, true), mat)
  funnel.position.y = 210
  const outer = new THREE.Mesh(new THREE.CylinderGeometry(150, 24, 380, 24, 4, true), new THREE.MeshStandardMaterial({ map: tex, alphaMap: fade, color: 0x8a847a, transparent: true, opacity: 0.4, side: THREE.DoubleSide, depthWrite: false }))
  outer.position.y = 190
  const g = new THREE.Group()
  g.add(funnel, outer)
  root.add(g)
  // dust at the foot
  const dot = softDot()
  const puffs = Array.from({ length: 18 }, (_, q) => {
    const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: dot, color: 0x8a7a60, transparent: true, opacity: 0.5, depthWrite: false }))
    s.scale.setScalar(26 + (q % 4) * 8)
    g.add(s)
    return s
  })
  // debris: planks, bales and bits of roof going round
  const debris = new THREE.InstancedMesh(new THREE.BoxGeometry(2.4, 0.4, 0.8), new THREE.MeshStandardMaterial({ color: 0x6a5038, roughness: 0.9 }), 90)
  debris.frustumCulled = false
  root.add(debris)
  const dmy = new THREE.Object3D()
  const zoneOuter: Zone = { x: 0, z: 0, r: 70, y0: -20, y1: 200, swirl: 7, pull: 4, air: true, on: false }
  // the core throws a car up off the road (lift), then holds it up and spins it (rise, swirl)
  const zoneCore: Zone = { x: 0, z: 0, r: 14, y0: -20, y1: 60, swirl: 18, pull: 6, lift: 18, rise: 30, air: true, on: false }
  w.zones.push(zoneOuter, zoneCore)
  // the path: two points either side of the map, a fresh pair every race
  const c = k.circuit
  let ax = 0, az = 0, bx = 0, bz = 0, fx = 0, fz = 0, raceT = -1, gone = 0
  const pick = () => {
    const a = Math.random() * Math.PI * 2
    // crossing: from one side of the track to the other, through its middle
    let cx = 0, cz = 0
    for (const p of c.samples) { cx += p.x; cz += p.z }
    cx /= c.count; cz /= c.count
    ax = cx + Math.cos(a) * 520; az = cz + Math.sin(a) * 520
    bx = cx - Math.cos(a + 0.4) * 520; bz = cz - Math.sin(a + 0.4) * 520
    // far: round the outside of the map
    const b = a + Math.PI / 2 + seedN * 1.3
    fx = cx + Math.cos(b) * 1150; fz = cz + Math.sin(b) * 1150
  }
  pick()
  return (f, mode) => {
    if (f.time < raceT) pick()
    raceT = f.time
    gone += ((mode === 'off' ? 1 : 0) - gone) * Math.min(1, f.dt * 0.5)
    g.visible = gone < 0.95
    debris.visible = g.visible
    let x: number, z: number
    if (mode === 'cross') {
      // back and forth along its line, slowly
      const u = 0.5 - 0.5 * Math.cos(f.time * 0.045 + seedN * 2)
      x = ax + (bx - ax) * u; z = az + (bz - az) * u
    } else {
      const a = f.time * 0.02 + seedN
      x = fx + Math.cos(a) * 120; z = fz + Math.sin(a) * 120
    }
    const y = w.terrainAt(x, z)
    g.position.set(x, y, z)
    g.scale.setScalar(1 - gone * 0.9)
    funnel.rotation.y = -f.time * 2.2
    outer.rotation.y = -f.time * 1.3
    tex.offset.y = f.time * 0.15
    zoneOuter.x = zoneCore.x = x
    zoneOuter.z = zoneCore.z = z
    zoneOuter.y0 = zoneCore.y0 = y - 10
    zoneOuter.on = zoneCore.on = mode !== 'off' && gone < 0.5
    puffs.forEach((p, q) => {
      const a = f.time * 1.5 + q * 0.7, r = 18 + (q % 3) * 10
      p.position.set(Math.cos(a) * r, 6 + (q % 4) * 4, Math.sin(a) * r)
    })
    for (let q = 0; q < 90; q++) {
      const a = f.time * (1.2 + (q % 5) * 0.2) + q, r = 16 + (q % 7) * 7, h = 8 + ((q * 37) % 140)
      dmy.position.set(x + Math.cos(a) * r * (1 + h / 200), y + h, z + Math.sin(a) * r * (1 + h / 200))
      dmy.rotation.set(a * 2, a * 3, q)
      dmy.scale.setScalar(g.visible ? 1 : 0)
      dmy.updateMatrix()
      debris.setMatrixAt(q, dmy.matrix)
    }
    debris.instanceMatrix.needsUpdate = true
    // how loud it is where you are: a roar that fills everything up close,
    // a far-off rumble across the plain
    if (!g.visible) return 0
    const dist = Math.hypot(f.camera.position.x - x, f.camera.position.z - z)
    return (1 - gone) * Math.max(0, Math.min(1, 1 - (dist - 50) / 750)) ** 1.6
  }
}
