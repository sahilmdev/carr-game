import * as THREE from 'three'
import { canvasTexture, softDot, trs } from '../../game/biomes/kit'
import { Mesher, place, surface } from '../art/arch'
import type { Solid, Zone } from '../World'
import type { BuildKit, PointOpts, TrackDef, TrackPoint } from '../types'
import { arrows, drift, findGap, gantry, glow, movingDeck } from './parts'

/*
 * Clockwork Tower: a race through the works of a clock the size of a cathedral.
 * Brass galleries hang in warm lamplight between gears taller than houses, the
 * great dial glows on the far wall, and everything turns.
 *
 * The gears are the race. Three of them lie flat in the road, meshed, each
 * turning the other way from the last. The side of a gear that is turning
 * your way carries you forward; the other side holds you back. So you weave:
 * one side, then the other, then back. The galleries never sit still: they
 * sweep up through the works to a fourth gear, a turntable in the hairpin at
 * the top, and drop away in S-bends on the far side.
 *
 * Then the pendulum: a narrow bridge, and the pendulum's great bob sweeping
 * across it from side to side: time your way past. Over the
 * escapement, down a long spiral round the mainspring almost to the floor,
 * and a long climb back up through the frame to the start.
 *
 * Lap 2: the gears speed up and the pendulum swings faster.
 * Last lap: the clock strikes, and with every stroke the gears reverse.
 */

const R: PointOpts = { raised: true }
const FLOOR = -30
/**
 * The gears in the road: centre, height, and which way each turns (+1 carries
 * you on its north side). Three meshed in a row on the low gallery, and a
 * fourth as a turntable in the hairpin at the top of the east climb.
 */
const GEARS = [{ x: -40, z: 255, y: 40, dir: 1 }, { x: 12, z: 255, y: 40, dir: -1 }, { x: 64, z: 255, y: 40, dir: 1 }, { x: 352, z: 178, y: 70, dir: -1 }]
const GEAR_R = 24
/** The mainspring the road spirals down round. */
const SPRING = { x: -205, z: -300, r: 79 }

/** Down round the mainspring: a turn and a quarter, dropping from the top of the works almost to the floor. */
function helix(): TrackPoint[] {
  const out: TrackPoint[] = []
  for (let q = 0; q <= 10; q++) {
    const a = (-90 - 45 * q) * (Math.PI / 180)
    out.push([SPRING.x + Math.cos(a) * SPRING.r, 64 - 4.8 * q, SPRING.z + Math.sin(a) * SPRING.r, { ...R, w: 17, ...(q === 5 ? { items: true } : {}), ...(q === 9 ? { pad: 0 } : {}) }])
  }
  return out
}

const POINTS: TrackPoint[] = [
  // 0: the low gallery, heading for the gear train
  [-256, 40, 275, { ...R, w: 20 }],
  [-150, 40, 257, { ...R, pad: 0, bank: 0 }],
  // 2: across the three gears
  [GEARS[0]!.x, 40, GEARS[0]!.z, { ...R, w: 46, bank: 0 }],
  [GEARS[1]!.x, 40, GEARS[1]!.z, { ...R, w: 46, items: true, bank: 0 }],
  [GEARS[2]!.x, 40, GEARS[2]!.z, { ...R, w: 46, bank: 0 }],
  // 5: the east climb, sweeping up through the works
  [140, 41, 257, { ...R, bank: 0 }],
  [220, 56, 300, { ...R, pad: 0 }],
  [292, 70, 280, { ...R, items: true, bank: 0 }],
  // 8: the turntable gear in the hairpin at the top
  [GEARS[3]!.x, 70, GEARS[3]!.z, { ...R, w: 40, bank: 0 }],
  // 9: down the far side in an S, to the east gallery
  [334, 68, 84, { ...R, bank: 0, w: 20 }],
  [392, 56, 4, { ...R, pad: 0 }],
  [352, 48, -96, { ...R, w: 21 }], // 11: the long gallery leaves here
  // 12: the pendulum
  [300, 50, -218, { ...R, w: 18 }],
  [243, 50, -300, { gap: true, w: 12 }],
  [190, 50, -372, { ...R, w: 14 }],
  [110, 60, -436, { ...R, w: 20, items: true }], // 15: the long gallery rejoins
  // 16: up over the escapement and down to the top of the spring
  [-30, 72, -462, { ...R, pad: 0 }],
  // 17: down round the mainspring
  ...helix(),
  // 28: the low road home: an S through the frame, and a long climb back to the gallery
  [-305, 16, -150, { ...R, pad: 0 }],
  [-296, 24, -66, { ...R, pad: 0 }],
  [-318, 34, 40, R],
  [-324, 44, 150, { ...R, items: true }],
  [-288, 44, 228, { ...R, w: 20 }],
]

export const clock: TrackDef = {
  id: 'clock',
  biome: 'indoor',
  roadside: { skip: true },
  name: 'Clockwork Tower',
  news: ['THE GEARS SPEED UP', 'THE CLOCK STRIKES'],
  ambience: 'city',
  width: 17,
  rail: 'LR',
  bank: 2,
  accent: 0xf0b040,
  far: 0x1a1008,
  // well below the floor: at the floor's own height the two fought for the same pixels,
  // and the streaks crawled about as you moved
  farY: FLOOR - 12,
  rails: 'steel',
  piers: 'none',
  deck: 'steel',
  booms: false,
  road: { lines: 'plain', kerb: false, grime: 0x3a2810, tone: 1, steel: 0xb07a2c, steelMetal: 0.7, edgeLine: 0xffe0a0 },
  terrain: { layers: ['volcanic_rock_tiles', 'volcanic_rock_tiles', 'volcanic_rock_tiles', 'volcanic_rock_tiles'], tile: [26, 26, 26, 26], tints: [0x6a4c26, 0x6a4c26, 0x6a4c26, 0x6a4c26], roughness: 1 },
  // (the real floor is laid over it: see shell)
  groundBelow: 1e6,
  look: {
    tod: 'sunset', generatedSky: true, noSky: true, top: [0.1, 0.06, 0.03], horizon: [0.9, 0.55, 0.2], mix: 1,
    fog: [0.16, 0.095, 0.04], fogDensity: 0.0011, fogBase: -30, fogFall: 0.004, sunGlow: 0.2,
    exposure: 1.3, sun: 1.15, hemi: 1.5, bloom: 0.5, env: 1.2, headlights: 0.4,
    grade: [1.12, 1.1, 0.012, 0.007, 0, 1.08, 1.0, 0.86, 0.4],
  },
  points: POINTS,
  branches: [
    {
      // round by the long gallery: no pendulum, and a couple of seconds longer
      name: 'Long gallery', from: 11, to: 15, odds: 0.3,
      points: [
        [396, 50, -160, { ...R, w: 13 }],
        [372, 53, -300, { ...R, w: 13, items: true }],
        [262, 57, -426, { ...R, w: 13 }],
      ],
    },
  ],
  ground: () => FLOOR,
  surfaceAt: () => 'concrete',
  async build(k) {
    const { circuit: c, world: w, root } = k
    gantry(k, 'Clockwork Tower', '#f0b040')
    arrows(k, 0xf0b040)
    shell(k)
    columns(k)
    const dial = greatDial(k)
    const works = gearWalls(k)
    const floor = floorWorks(k)
    const spring = mainspring(k)
    const lamps = lampGlow(k)
    void lamps

    // the three gears in the road: a turning plate, and a push round its centre
    const plates: THREE.Mesh[] = [], zones: Zone[] = []
    for (const g of GEARS) {
      const plate = gearPlate(GEAR_R)
      plate.position.set(g.x, g.y + 0.07, g.z)
      root.add(plate)
      plates.push(plate)
      const z: Zone = { x: g.x, z: g.z, r: GEAR_R, y0: g.y - 2, y1: g.y + 6, swirl: 0, on: true }
      w.zones.push(z)
      zones.push(z)
    }
    const swing = pendulum(k)
    const motes = drift(k, 220, 0xffd890, 0.22, -0.05)
    ;(motes.material as THREE.PointsMaterial).opacity = 0.5

    let flip = 1, strikeT = 0, turn = 0
    k.onFrame((f) => {
      const last = f.totalLaps > 1 && f.lap >= f.totalLaps
      const fast = f.lap >= 2
      // the clock strikes on the last lap: a stroke every seven seconds, and the gears reverse
      if (last) {
        strikeT -= f.dt
        if (strikeT <= 0) {
          strikeT = 7
          flip = -flip
          k.sfx('boom', 0.8)
          k.flash(1, 0.8, 0.45, 0.22)
        }
      } else { flip = 1; strikeT = 2.5 }
      const push = (fast ? 17 : 12) * flip
      turn += (push / GEAR_R) * f.dt
      GEARS.forEach((g, i) => {
        zones[i]!.swirl = push * g.dir
        // (a swirl of +s pushes +x on the gear's north side: the plate turns to match)
        plates[i]!.rotation.y = -turn * g.dir + (i % 2 ? Math.PI / 16 : 0)
      })
      swing(f.time, fast ? 9 : 6)
      dial(f.time)
      works(f.dt, flip * (fast ? 1.4 : 1))
      floor(f.dt, flip * (fast ? 1.4 : 1))
      spring(f.time)
      // the works rumble under everything, louder on the gears
      const p = f.player
      let near = 0
      for (const g of GEARS) near = Math.max(near, 1 - Math.hypot(p.x - g.x, p.z - g.z) / 90)
      k.loop('rumble', 0.14 + Math.max(0, near) * 0.3)
    })
    void c
  },
}

/** A gear outline as a shape: `teeth` square teeth round a disc, a hub hole in the middle. */
function gearShape(r: number, teeth: number, depth: number, hub: number): THREE.Shape {
  const s = new THREE.Shape()
  const n = teeth * 4
  for (let q = 0; q <= n; q++) {
    const a = (q / n) * Math.PI * 2
    const out = q % 4 < 2 ? r : r - depth
    const x = Math.cos(a) * out, y = Math.sin(a) * out
    if (q === 0) s.moveTo(x, y); else s.lineTo(x, y)
  }
  if (hub > 0) { const h = new THREE.Path(); h.absarc(0, 0, hub, 0, Math.PI * 2, true); s.holes.push(h) }
  return s
}

/** One gear standing on edge: a toothed rim, spokes cut through it, a boss in the middle. */
function gearGeometry(r: number, teeth: number, thick: number): THREE.BufferGeometry {
  const s = gearShape(r, teeth, r * 0.09, r * 0.12)
  // windows between the spokes
  const spokes = 6
  for (let q = 0; q < spokes; q++) {
    const a0 = (q / spokes) * Math.PI * 2 + 0.16, a1 = ((q + 1) / spokes) * Math.PI * 2 - 0.16
    const h = new THREE.Path()
    h.absarc(0, 0, r * 0.74, a0, a1, false)
    h.absarc(0, 0, r * 0.3, a1, a0, true)
    h.closePath()
    s.holes.push(h)
  }
  const g = new THREE.ExtrudeGeometry(s, { depth: thick, bevelEnabled: false, curveSegments: 10 })
  g.translate(0, 0, -thick / 2)
  return g
}

const brass = (color: number, rough = 0.34): THREE.MeshStandardMaterial => new THREE.MeshStandardMaterial({ color, roughness: rough, metalness: 0.85 })
/** Brass that takes its colour from the mesh (for anything built with a Mesher). */
const vbrass = (rough = 0.34): THREE.MeshStandardMaterial => new THREE.MeshStandardMaterial({ vertexColors: true, roughness: rough, metalness: 0.85 })

/** The plate of a gear lying in the road: thin, dark, so you can see it turn under you. */
function gearPlate(r: number): THREE.Mesh {
  const m = new Mesher()
  // spokes, a rim of studs and a hub, all a hand's width high
  for (let q = 0; q < 8; q++) { const a = (q / 8) * Math.PI; m.box(r * 2 - 2, 0.1, 1.5, 0, 0, 0, 0x6a4418, a) }
  for (let q = 0; q < 32; q++) { const a = (q / 32) * Math.PI * 2; m.box(2.6, 0.12, 1.3, Math.cos(a) * (r - 1.6), 0, Math.sin(a) * (r - 1.6), q % 2 ? 0x7a5220 : 0xe0b050, -a + Math.PI / 2) }
  m.add(new THREE.CylinderGeometry(3.4, 3.4, 0.14, 20), trs(0, 0, 0), 0xe0b050)
  // arrows round the rim: which way it's turning
  for (let q = 0; q < 8; q++) {
    const a = (q / 8) * Math.PI * 2 + 0.2
    for (const s of [-1, 1]) m.box(3, 0.13, 0.5, Math.cos(a) * (r - 7), 0, Math.sin(a) * (r - 7), 0xffe090, -a + Math.PI / 2 + s * 0.6)
  }
  const mesh = new THREE.Mesh(m.build(), new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.4, metalness: 0.7 }))
  mesh.frustumCulled = false
  return mesh
}

/** The tower round it all: a dark brick drum with tall lit windows, and the brass back-plate for a floor. */
function shell(k: BuildKit): void {
  const { root } = k
  const tex = canvasTexture(1024, 512, (g, W, H) => {
    g.fillStyle = '#2a1a10'
    g.fillRect(0, 0, W, H)
    // courses of brick
    for (let y = 0; y < H; y += 16) for (let x = (y / 16) % 2 ? -20 : 0; x < W; x += 40) {
      const v = 34 + Math.random() * 22
      g.fillStyle = `rgb(${v + 22},${v * 0.62},${v * 0.36})`
      g.fillRect(x + 1, y + 1, 38, 14)
    }
    // tall arched windows, warm light behind them
    for (let q = 0; q < 8; q++) {
      const x = q * 128 + 40, gr = g.createLinearGradient(0, 90, 0, 420)
      gr.addColorStop(0, '#ffe2a0'); gr.addColorStop(1, '#c86a20')
      g.fillStyle = gr
      g.beginPath(); g.moveTo(x, 420); g.lineTo(x, 160); g.arc(x + 24, 160, 24, Math.PI, 0); g.lineTo(x + 48, 420); g.closePath(); g.fill()
      g.fillStyle = '#2a1a10'
      g.fillRect(x + 22, 136, 4, 284)
      for (let y = 200; y < 420; y += 60) g.fillRect(x, y, 48, 4)
    }
  })
  tex.wrapS = THREE.RepeatWrapping
  tex.repeat.set(3, 1)
  const wall = new THREE.Mesh(new THREE.CylinderGeometry(640, 640, 420, 64, 1, true), new THREE.MeshBasicMaterial({ map: tex, side: THREE.BackSide, fog: true }))
  wall.position.y = FLOOR + 190
  root.add(wall)
  // a dark roof of beams
  const roof = new THREE.Mesh(new THREE.CircleGeometry(640, 48), new THREE.MeshBasicMaterial({ color: 0x120a06, side: THREE.DoubleSide }))
  roof.rotation.x = Math.PI / 2
  roof.position.y = FLOOR + 400
  root.add(roof)
  // the floor: big calm slabs of stone in rings, with a brass inlay, all of it
  // large enough to stay still from any height (no fine pattern to shimmer)
  const ft = canvasTexture(2048, 2048, (g, W) => {
    const c0 = W / 2
    g.fillStyle = '#3a2816'; g.fillRect(0, 0, W, W)
    const tones = ['#46301a', '#3e2a17', '#4c351e', '#422d18']
    for (let ring = 9; ring >= 0; ring--) {
      const r1 = ((ring + 1) / 10) * c0, r0 = (ring / 10) * c0, n = 6 + ring * 4
      for (let q = 0; q < n; q++) {
        const a0 = ((q + (ring % 2) * 0.5) / n) * Math.PI * 2, a1 = a0 + (Math.PI * 2) / n
        g.fillStyle = tones[(q * 7 + ring * 3) % 4]!
        g.beginPath(); g.arc(c0, c0, r1, a0, a1); g.arc(c0, c0, r0, a1, a0, true); g.closePath(); g.fill()
        g.strokeStyle = 'rgba(20,12,6,0.7)'; g.lineWidth = 5; g.stroke()
      }
    }
  })
  ft.anisotropy = 16
  const floor = new THREE.Mesh(new THREE.CircleGeometry(640, 96), new THREE.MeshStandardMaterial({ map: ft, roughness: 1, metalness: 0, envMapIntensity: 0.25 }))
  floor.rotation.x = -Math.PI / 2
  floor.position.y = FLOOR + 0.05
  floor.receiveShadow = true
  floor.userData['keep'] = true
  root.add(floor)
  // rings engraved in the back-plate
  const m = new Mesher()
  for (const r of [120, 260, 400, 540]) m.add(new THREE.TorusGeometry(r, 1.2, 6, 80), trs(0, FLOOR + 0.4, 0, 0, 1, Math.PI / 2), 0xe0b050)
  place(k, m, brass(0xe0b050, 0.3), false)
}

/** Brass columns from the back-plate up to every gallery, and a truss along the underside. */
function columns(k: BuildKit): void {
  const { circuit: c, world: w } = k
  const m = new Mesher()
  for (const road of c.all) {
    for (let i = 6; i < road.count; i += 22) {
      if (road.gap[i] || !road.raised[i]) continue
      // just outside the road's edge (they stood a metre inside it, in the outer lane)
      const p = road.samples[i]!, r = road.rights[i]!, half = road.widths[i]! / 2 + 1.1
      // not through a lower turn of the spiral
      let blocked = false
      for (const other of c.all) for (let j = 0; j < other.count && !blocked; j += 4) {
        const q = other.samples[j]!
        if (q.y < p.y - 6 && Math.hypot(q.x - p.x, q.z - p.z) < other.widths[j]! / 2 + half + 3) blocked = true
      }
      if (blocked) continue
      for (const s of [-1, 1]) {
        const x = p.x + r.x * s * half, z = p.z + r.z * s * half
        // not where another road runs alongside (a fork or a join)
        if (k.d.roadGap(x, z) < 1) continue
        m.post(0.7, 0.9, p.y - 1 - FLOOR, x, FLOOR, z, 0xb88a34, 10)
        m.post(1.3, 1.3, 0.8, x, FLOOR, z, 0xe0b050, 10)
        m.post(1.1, 0.8, 1.2, x, p.y - 2.2, z, 0xe0b050, 10)
        w.addPost(x, z, 0.9)
      }
      m.box(half * 2 + 2, 0.7, 0.9, p.x, p.y - 1.4, p.z, 0x8a6424, Math.atan2(-r.z, r.x))
    }
  }
  place(k, m, vbrass(0.36))
}

/** The great dial on the north wall: a lit face with numerals, and two hands that really move. */
function greatDial(k: BuildKit): (time: number) => void {
  const { root } = k
  const Rd = 190
  const face = canvasTexture(1024, 1024, (g, W) => {
    const c = W / 2
    const gr = g.createRadialGradient(c, c, 40, c, c, c)
    gr.addColorStop(0, '#fff4d0'); gr.addColorStop(0.8, '#f0c870'); gr.addColorStop(1, '#a86a20')
    g.fillStyle = gr
    g.beginPath(); g.arc(c, c, c - 4, 0, Math.PI * 2); g.fill()
    g.strokeStyle = '#3a2410'; g.lineWidth = 14
    g.beginPath(); g.arc(c, c, c - 20, 0, Math.PI * 2); g.stroke()
    g.lineWidth = 6
    g.beginPath(); g.arc(c, c, c - 120, 0, Math.PI * 2); g.stroke()
    g.fillStyle = '#3a2410'
    g.font = 'bold 86px Georgia, serif'
    g.textAlign = 'center'; g.textBaseline = 'middle'
    const num = ['XII', 'I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X', 'XI']
    for (let q = 0; q < 12; q++) {
      const a = (q / 12) * Math.PI * 2 - Math.PI / 2
      g.fillText(num[q]!, c + Math.cos(a) * (c - 72), c + Math.sin(a) * (c - 72))
    }
    for (let q = 0; q < 60; q++) {
      const a = (q / 60) * Math.PI * 2
      g.fillRect(c + Math.cos(a) * (c - 132) - 3, c + Math.sin(a) * (c - 132) - 3, q % 5 ? 6 : 12, q % 5 ? 6 : 12)
    }
  })
  const g = new THREE.Group()
  g.position.set(0, FLOOR + 215, -618)
  const disc = new THREE.Mesh(new THREE.CircleGeometry(Rd, 64), new THREE.MeshBasicMaterial({ map: face, color: new THREE.Color(1.5, 1.35, 1.1), toneMapped: false, fog: false }))
  g.add(disc)
  const halo = new THREE.Sprite(new THREE.SpriteMaterial({ map: softDot(), color: new THREE.Color(1.6, 1.0, 0.4), transparent: true, opacity: 0.2, blending: THREE.AdditiveBlending, depthWrite: false, fog: false }))
  halo.scale.setScalar(Rd * 3.6)
  halo.position.z = 4
  g.add(halo)
  const hand = (len: number, wd: number): THREE.Mesh => {
    const m = new THREE.Mesh(new Mesher().box(wd, len, 2, 0, len / 2 - 14, 0, 0x2a1a0c).box(wd * 2.4, wd * 2.4, 2.4, 0, len - 20, 0, 0x2a1a0c, 0, Math.PI / 4).build(), new THREE.MeshBasicMaterial({ vertexColors: true, fog: false }))
    m.position.z = 3
    g.add(m)
    return m
  }
  const minute = hand(Rd * 0.86, 9), hour = hand(Rd * 0.58, 13)
  g.add(new THREE.Mesh(new THREE.CylinderGeometry(12, 12, 6, 20).rotateX(Math.PI / 2), brass(0xe0b050)))
  root.add(g)
  return (time) => {
    // the minute hand creeps and ticks; a lap is about five minutes of clock
    const tick = Math.floor(time) + Math.min(1, (time % 1) * 6)
    minute.rotation.z = -tick * 0.03
    hour.rotation.z = -tick * 0.0025 - 1.2
  }
}

/**
 * The floor of the clock, far under the galleries: great gears lying flat and
 * turning, meshed in pairs, with axles rising out of them, drive shafts
 * running between them along the floor, and pools of warm lamplight, so the
 * drop under the road is full of moving machinery instead of an empty plate.
 */
function floorWorks(k: BuildKit): (dt: number, rate: number) => void {
  const { root, d } = k
  const mats = [brass(0xc8923a, 0.38), brass(0xa8743a, 0.45), brass(0x8a6430, 0.5)]
  const geos = [gearGeometry(1, 18, 0.06), gearGeometry(1, 28, 0.045)]
  const gears: { m: THREE.Object3D; w: number }[] = []
  const shafts = new Mesher()
  const spots: { x: number; z: number; r: number }[] = []
  for (let t = 0; t < 60 && spots.length < 16; t++) {
    const a = d.rand() * Math.PI * 2, dist = 60 + d.rand() * 360
    const x = Math.cos(a) * dist, z = Math.sin(a) * dist, r = 22 + d.rand() * 34
    if (spots.some((s) => Math.hypot(s.x - x, s.z - z) < s.r + r + 6)) continue
    // clear of the mainspring's foot
    if (Math.hypot(x - SPRING.x, z - SPRING.z) < r + 30) continue
    spots.push({ x, z, r })
  }
  spots.forEach((s, q) => {
    const g = new THREE.Group()
    g.position.set(s.x, FLOOR + 1.5 + (q % 3) * 1.2, s.z)
    const mesh = new THREE.Mesh(geos[q % 2]!, mats[q % 3]!)
    mesh.rotation.x = -Math.PI / 2
    mesh.scale.set(s.r, s.r, s.r * 0.9)
    g.add(mesh)
    root.add(g)
    // big wheels turn slowly, small ones fast, and neighbours turn opposite ways
    gears.push({ m: g, w: ((q % 2 ? 1 : -1) * 9) / s.r })
    // the axle, up into the dark
    // (never up through a gallery: only where no road passes overhead, and well below the lowest)
    if (d.roadGap(s.x, s.z) > 6) shafts.post(1.4, 1.4, 18 + (q % 4) * 4, s.x, FLOOR, s.z, 0xb88a34, 12)
    shafts.post(3.2, 3.2, 2.4, s.x, FLOOR + 2.4 + (q % 3) * 1.2, s.z, 0xe0b050, 16)
    // a drive shaft along the floor to the next wheel
    const n = spots[(q + 1) % spots.length]!
    if (Math.hypot(n.x - s.x, n.z - s.z) < 260) shafts.bar(new THREE.Vector3(s.x, FLOOR + 1.2, s.z), new THREE.Vector3(n.x, FLOOR + 1.2, n.z), 0.9, 0x8a6424, 10)
    // a pool of lamplight on the plate round it
    const pool = new THREE.Mesh(new THREE.CircleGeometry(s.r * 1.4, 32), new THREE.MeshBasicMaterial({ map: softDot(), color: new THREE.Color(0.9, 0.55, 0.22), transparent: true, opacity: 0.35, blending: THREE.AdditiveBlending, depthWrite: false }))
    pool.rotation.x = -Math.PI / 2
    pool.position.set(s.x, FLOOR + 1.3, s.z)
    root.add(pool)
  })
  place(k, shafts, vbrass(0.4))
  return (dt, rate) => { for (const g of gears) g.m.rotation.y += g.w * rate * dt }
}

/** The works round the track: gears of every size standing on edge, meshed in trains, all turning. */
function gearWalls(k: BuildKit): (dt: number, rate: number) => void {
  const { root, d } = k
  const mats = [brass(0xd8a23a), brass(0xb86a34, 0.42), brass(0xc8ccd4, 0.3), brass(0x9a7428, 0.5)]
  const geos = [gearGeometry(1, 14, 0.07), gearGeometry(1, 22, 0.05), gearGeometry(1, 30, 0.04)]
  const gears: { m: THREE.Mesh; w: number }[] = []
  const trains = 13
  for (let t = 0; t < trains; t++) {
    // each train: a big wheel and smaller ones meshed along one line, standing well clear of the road
    const a = (t / trains) * Math.PI * 2 + 0.3
    const dist = 455 + (t % 3) * 55
    const cx = Math.cos(a) * dist, cz = Math.sin(a) * dist
    if (Math.abs(a - Math.PI * 1.5) < 0.42) continue // leave the dial clear
    const yaw = -a + Math.PI / 2
    let r = 46 + d.rand() * 34, y = FLOOR + r + 8 + d.rand() * 40, off = 0, spin = (t % 2 ? 1 : -1) * 14
    for (let q = 0; q < 4; q++) {
      const gi = r > 50 ? 2 : r > 24 ? 1 : 0
      const mesh = new THREE.Mesh(geos[gi]!, mats[(t + q) % mats.length]!)
      mesh.scale.set(r, r, r * 1.4)
      const g = new THREE.Group()
      g.position.set(cx + Math.cos(yaw) * off, y, cz - Math.sin(yaw) * off)
      g.rotation.y = yaw
      g.add(mesh)
      root.add(g)
      // meshed wheels turn opposite ways, the smaller the faster
      gears.push({ m: mesh, w: spin / r })
      const r2 = r * (0.42 + d.rand() * 0.3)
      off += (r + r2) * 0.94 * (q % 2 ? -1 : 1) * (q < 2 ? 1 : 0.4)
      y += (r + r2) * (q % 2 ? 0.75 : 0.5)
      spin = -spin
      r = r2
    }
  }
  return (dt, rate) => { for (const g of gears) g.m.rotation.z += g.w * rate * dt }
}

/**
 * The pendulum: where the road stops, its bob is a broad deck that swings from
 * side to side across the line of the road. It is wide enough that there is
 * always deck under the middle; you are carried sideways with it, so you
 * steer against the swing. `amp` is how far it swings each way (m).
 */
function pendulum(k: BuildKit): (time: number, amp: number) => void {
  const { circuit: c, root } = k
  const g = findGap(c, 243, -300)
  const lip = c.samples[g.i0 - 1]!, land = c.samples[g.i1 + 1]!
  const L = Math.hypot(land.x - lip.x, land.z - lip.z)
  const fx = (land.x - lip.x) / L, fz = (land.z - lip.z) / L, rx = -fz, rz = fx
  const yaw = Math.atan2(fx, fz)
  const mid = lip.clone().lerp(land, 0.5)
  const WIDE = 26, ROD = 150, BOB = 6.5
  const deck = movingDeck(k, WIDE, L + 3, 0x8a5a20, 0xffd870, 2.4)
  // the rod and the pivot, and a great brass disc under the deck for the bob
  const rig = new THREE.Group()
  const m = new Mesher()
  // the rod stops well above the deck and splits into an arch down to the
  // deck's outer rims: the road runs under it, nothing stands in the lanes
  // the bob hangs just over the deck, its broad face to the cars coming, and
  // sweeps from one side of the road to the other
  const CY = BOB + 0.5
  m.box(1.6, ROD - CY - BOB, 1.2, 0, CY + BOB + (ROD - CY - BOB) / 2, 0, 0xc8983c)
  m.add(new THREE.CylinderGeometry(BOB, BOB, 1.6, 40), trs(0, CY, 0, 0, 1, Math.PI / 2), 0xe0b050)
  m.add(new THREE.CylinderGeometry(BOB * 0.78, BOB * 0.78, 2, 40), trs(0, CY, 0, 0, 1, Math.PI / 2), 0xa87428)
  m.add(new THREE.CylinderGeometry(BOB * 0.3, BOB * 0.3, 2.4, 24), trs(0, CY, 0, 0, 1, Math.PI / 2), 0xf2cc70)
  const rod = new THREE.Mesh(m.build(), vbrass(0.3))
  rod.frustumCulled = false
  rig.add(rod)
  rig.position.set(mid.x, mid.y + ROD, mid.z)
  // local z along the road (the bob's face to the cars), local x across it
  rig.rotation.y = yaw
  // which way local x points against the road's right
  const turnSign = Math.sign(Math.cos(yaw) * rx - Math.sin(yaw) * rz) || 1
  rod.position.y = -ROD
  root.add(rig)
  const pivot = new THREE.Mesh(new THREE.CylinderGeometry(5, 5, 9, 16).rotateX(Math.PI / 2), brass(0xe0b050))
  pivot.position.copy(rig.position)
  pivot.rotation.y = yaw
  root.add(pivot)
  // lamps at each lip
  for (const e of [lip, land]) for (const s of [-1, 1]) {
    const lamp = new THREE.Mesh(new THREE.SphereGeometry(0.7, 10, 8), glow(3.2, 2.2, 0.7))
    lamp.position.set(e.x + rx * s * 8.5, e.y + 3.4, e.z + rz * s * 8.5)
    root.add(lamp)
  }
  // the bob is solid: it knocks a car aside. However far it has swung there is
  // always a clear side to go by
  const solid: Solid = { x: mid.x, z: mid.z, r: BOB + 1, hx: BOB * 0.8, hz: 1, cos: Math.cos(yaw), sin: Math.sin(yaw), top: mid.y + 14, floor: mid.y - 3, bounce: 8 }
  k.world.movers.push(solid)
  // the bridge itself stands still now
  deck.set(mid.x, mid.z, yaw, mid.y + 0.05, mid.y + 0.05, 0, 0)
  const SWING = WIDE / 2 - 1
  let ph = 0, was = -1
  return (time, amp) => {
    const dt = was < 0 ? 0 : Math.min(0.1, Math.max(0, time - was))
    was = time
    // faster from lap 2
    ph += dt * (amp > 7 ? 1.5 : 1.1)
    const off = Math.sin(ph) * SWING
    solid.x = mid.x + rx * off
    solid.z = mid.z + rz * off
    rig.rotation.z = Math.asin(off / ROD) * turnSign
  }
}

/** The mainspring: a blued steel ribbon coiled inside the spiral road, round a brass barrel. */
function mainspring(k: BuildKit): (time: number) => void {
  const { root, world: w } = k
  const pts: number[] = [], idx: number[] = []
  const turns = 5, steps = turns * 48, H = 16
  for (let q = 0; q <= steps; q++) {
    const u = q / steps, a = u * turns * Math.PI * 2
    const r = 14 + u * (SPRING.r - 30)
    const x = Math.cos(a) * r, z = Math.sin(a) * r
    pts.push(x, 0, z, x, H, z)
    if (q > 0) { const b = (q - 1) * 2; idx.push(b, b + 1, b + 2, b + 1, b + 3, b + 2) }
  }
  const g = new THREE.BufferGeometry()
  g.setAttribute('position', new THREE.Float32BufferAttribute(pts, 3))
  g.setIndex(idx)
  g.computeVertexNormals()
  const coil = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ color: 0x2c3c5c, roughness: 0.3, metalness: 0.9, side: THREE.DoubleSide }))
  coil.position.set(SPRING.x, 30, SPRING.z)
  root.add(coil)
  const m = new Mesher()
  m.post(12, 12, 100, SPRING.x, FLOOR, SPRING.z, 0xc8983c, 28)
  m.post(SPRING.r - 14, SPRING.r - 14, 1.6, SPRING.x, 28.4, SPRING.z, 0x8a6424, 48)
  m.post(SPRING.r - 14, SPRING.r - 14, 1.6, SPRING.x, 46, SPRING.z, 0x8a6424, 48)
  place(k, m, vbrass(0.34))
  w.addPost(SPRING.x, SPRING.z, 12.5)
  return (time) => { coil.rotation.y = Math.sin(time * 0.5) * 0.05; coil.scale.y = 1 + Math.sin(time * 2) * 0.01 }
}

/** Lamps along the galleries: a warm globe on a brass stem every so often, with a soft halo. */
function lampGlow(k: BuildKit): void {
  const { circuit: c, root } = k
  const stems = new Mesher()
  const globe = new THREE.SphereGeometry(0.55, 10, 8)
  const at: THREE.Matrix4[] = []
  const halo = softDot()
  const pr = { i: -1, lat: 0, y: 0 }
  for (const road of c.all) for (let i = 4; i < road.count; i += 14) {
    if (road.gap[i]) continue
    const p = road.samples[i]!, r = road.rights[i]!
    const s = (i / 14) % 2 ? 1 : -1
    const x = p.x + r.x * s * (road.widths[i]! / 2 + 0.7), z = p.z + r.z * s * (road.widths[i]! / 2 + 0.7)
    // never standing on another road (where a shortcut leaves or joins)
    if (c.all.some((o) => o !== road && o.roadAt(x, z, p.y + 2, pr) && pr.i >= 0 && Math.abs(pr.lat) < o.widths[pr.i]! / 2 + 1.2 && Math.abs(pr.y - p.y) < 3)) continue
    stems.post(0.1, 0.14, 3.4, x, p.y, z, 0xc8983c, 6)
    at.push(trs(x, p.y + 3.7, z))
    if ((i / 14) % 3 === 0) {
      const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: halo, color: new THREE.Color(1.4, 0.9, 0.4), transparent: true, opacity: 0.5, blending: THREE.AdditiveBlending, depthWrite: false }))
      sp.position.set(x, p.y + 3.7, z)
      sp.scale.setScalar(7)
      root.add(sp)
    }
  }
  place(k, stems, vbrass(0.4), false)
  const im = new THREE.InstancedMesh(globe, glow(3.4, 2.4, 1.0), at.length)
  at.forEach((m4, i) => im.setMatrixAt(i, m4))
  im.frustumCulled = false
  root.add(im)
}
