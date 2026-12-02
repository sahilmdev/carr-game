import * as THREE from 'three'
import { canvasTexture, fbm2, softDot, trs } from '../../game/biomes/kit'
import { Mesher, place, surface } from '../art/arch'
import type { Zone } from '../World'
import type { BuildKit, TrackDef, TrackPoint } from '../types'
import { arrows, gantry, loopTracks, edgeLights } from './parts'

/*
 * Midnight Carnival: the whole show is on the move. Two circus trains run
 * side by side across the desert at night, and the race is on them: forward
 * along the first train over the carriage roofs (or inside, through the
 * carriages), through the big top and round the loop inside the Ferris wheel
 * car, over the gangway between the engines, then back down the second train
 * through its wagons, a leap between cars, and across to the first again.
 *
 * The trains stand still and the desert streams past them. Lap 2: low
 * bridges sweep down the first train and shove anyone on its roofs back.
 * Last lap: the trains cross the canyon, the ground falls away below.
 */

/** How fast the desert streams by (the trains' speed), m/s. */
const SPEED = 34
/** The two trains: their centre lines, deck heights and length. */
const A = 0, B = 72
const FLAT = 3.2, ROOF = 7.6
const FRONT = -760, REAR = 760
/** The first train's boxcar runs: roofs you can drive (z from, z to). */
const ROOFS = [[546, 262], [86, -212]] as const
/** The second train's boxcars you drive through. */
const INSIDE_B: [number, number] = [-420, 10]
const CAR = 43

const P = (x: number, y: number, z: number, o?: TrackPoint[3]): TrackPoint => [x, y, z, o]
const FL = { raised: true, deck: 'wood' as const, rail: 'LR', w: 13 }
const RF = { raised: true, deck: 'steel' as const, rail: '', w: 13 }
const IN = { raised: true, tunnel: true, deck: 'wood' as const, rail: 'LR', w: 12 }

/** A run of boxcar roofs on train A, a short gap between each car. */
function roofRun(z0: number, z1: number, railLast = false): TrackPoint[] {
  const out: TrackPoint[] = []
  for (let z = z0; z > z1 + 4; z -= CAR) {
    const e = Math.max(z1, z - CAR + 3)
    // (the last car before a drop can carry rails: cars landing the gap askew went off its side)
    const o = railLast && e <= z1 ? { ...RF, rail: 'LR' } : RF
    out.push(P(A, ROOF, z - 2, o), P(A, ROOF, e + 2, o))
    if (e > z1 + 2) out.push(P(A, ROOF - 0.4, e - 1.5, { gap: true }))
  }
  return out
}

/**
 * The crossing between the trains: a true half circle (constant radius) from
 * one train's line to the other's. `dir` -1 at the front (round by -z), +1 at
 * the back. The front one starts on train A, the back one on train B.
 */
function uTurn(cx: number, cz: number, dir: number): TrackPoint[] {
  const R = (B - A) / 2, out: TrackPoint[] = []
  const n = 8
  // the back one stops short of its last point: that's the start line
  for (let q = 0; q <= (dir < 0 ? n : n - 1); q++) {
    const th = (q / n) * Math.PI
    // front: from A (x = cx - R) round to B; back: from B round to A
    const x = dir < 0 ? cx - R * Math.cos(th) : cx + R * Math.cos(th)
    const z = cz + dir * R * Math.sin(th)
    out.push(P(x, FLAT, z, { ...FL, w: 14, ...(q === n / 2 && dir < 0 ? { items: true } : {}) }))
  }
  return out
}

const POINTS: TrackPoint[] = [
  // 0: the first train's last flatcar, heading for the engine
  P(A, FLAT, 700, { ...FL, pad: 0 }),
  P(A, FLAT, 640, { ...FL, items: true }),
  P(A - 3, FLAT, 590, { ...FL, w: 8, rail: 'LR' }), // 2: inside the boxcars, the other way, leaves here
  // up the ramp car onto the roofs, and car to car along the top
  P(A - 3, ROOF, 558, { ...RF, w: 9, rail: 'LR' }),
  ...roofRun(ROOFS[0][0], ROOFS[0][1]),
  P(A - 3, FLAT, 232, { ...FL, w: 8, rail: 'LR' }),
  P(A, FLAT, 206, FL), // the inside way rejoins here
  // the big top on its long flatcar
  P(A, FLAT, 170, { ...FL, items: true }),
  P(A, FLAT, 110, FL),
  // up again over the menagerie cars
  P(A, ROOF, 92, { ...RF, w: 12 }),
  ...roofRun(ROOFS[1][0], ROOFS[1][1]),
  // (a long, wide ramp down: the old short car and steep drop threw cars landing the last gap off the side)
  P(A, FLAT, -268, { ...FL, w: 16 }),
  // the Ferris wheel car: round the loop inside the wheel
  P(A, FLAT, -290, { ...FL, pad: 0 }),
  P(A, FLAT, -350, FL),
  P(A, FLAT, -420, { ...FL, items: true }),
  P(A, FLAT, -560, FL),
  P(A, FLAT, -640, FL),
  // over the gangway between the two engines: a true half circle
  ...uTurn((A + B) / 2, -690, -1),
  // back down the second train: the wagons, then in through the boxcars
  P(B, FLAT, -620, { ...FL, pad: 0 }),
  P(B, FLAT, -500, FL),
  P(B, FLAT, INSIDE_B[0] - 6, IN),
  P(B, FLAT, -200, { ...IN, items: true }),
  P(B, FLAT, INSIDE_B[1] + 4, IN),
  // the leap: up a ramp car and over two flatcars to the next
  P(B, FLAT + 1.2, 40, { ...FL, pad: 0 }),
  P(B, FLAT + 3.4, 62, FL),
  P(B, FLAT + 3.2, 76, { gap: true }),
  P(B, FLAT + 1.6, 90, { gap: true }),
  P(B, FLAT, 106, { ...FL, w: 15 }),
  P(B, FLAT, 150, FL),
  P(B, FLAT, 300, { ...FL, pad: 0 }),
  P(B, FLAT, 470, { ...FL, items: true }),
  P(B, FLAT, 640, FL),
  // over the rear gangway and back onto the first train: a true half circle
  ...uTurn((A + B) / 2, 700, 1),
]
const FORK = 2, JOIN = POINTS.findIndex((p) => p[2] === 206)

export const carnival: TrackDef = {
  id: 'carnival',
  biome: 'arid',
  name: 'Midnight Carnival',
  news: ['LOW BRIDGES - OFF THE ROOFS', 'THE CANYON BRIDGE'],
  ambience: 'desert',
  width: 13,
  bank: 0,
  shoulder: 4,
  accent: 0xffd24a,
  // off the train is off the race: the drone picks you up
  sea: 1.2,
  far: 0x1a1612,
  farY: -2,
  rails: 'steel',
  piers: 'none',
  maxBank: 0.05,
  deck: 'wood',
  road: { lines: 'plain', grime: 0x2a2018, tone: 0.95, kerb: false, edgeLine: 0xffd24a, lift: 0.2 },
  look: {
    tod: 'night', generatedSky: true, top: [0.03, 0.03, 0.08], horizon: [0.2, 0.14, 0.2], mix: 0.85, stars: 0.9,
    fog: [0.12, 0.1, 0.14], fogDensity: 0.0011, fogBase: 20, fogFall: 0.01, sunGlow: 0.25,
    exposure: 1.6, sun: 1.25, hemi: 1.9, bloom: 0.55, headlights: 1, env: 0.8,
    grade: [1.08, 1.08, 0.008, 0.008, 0.02, 1.04, 0.98, 1.02, 0.36],
  },
  points: POINTS,
  loops: [{ x: A, z: -320, r: 12, side: 0 }],
  branches: [
    {
      // through the boxcars instead of over them: out of the wind and under
      // the low bridges, but slower
      name: 'Inside the cars', from: FORK, to: JOIN, odds: 0.45,
      points: [
        P(A + 3, FLAT, 568, { ...FL, w: 8, rail: 'LR' }),
        P(A, FLAT, ROOFS[0][0] - 8, IN),
        P(A, FLAT, 400, { ...IN, items: true }),
        P(A, FLAT, ROOFS[0][1] + 6, IN),
        P(A + 3, FLAT, 230, { ...FL, w: 8, rail: 'LR' }),
      ],
    },
  ],
  ground: () => -2,
  groundBelow: -1,
  surfaceAt: () => 'sand',
  async build(k) {
    const { circuit: c, root } = k
    gantry(k, 'Midnight Carnival', '#ffd24a')
    arrows(k, 0xffd24a)
    edgeLights(k, new THREE.Color(1, 0.78, 0.35), { spacing: 9, pool: 0.3 })
    loopTracks(k, 0xd83a6a, 0xffd24a)
    const desert = movingDesert(k)
    trains(k)
    const top = bigTop(k)
    const wheel = ferrisWheel(k, c.loops[0] ? c.samples[c.loops[0].i]! : new THREE.Vector3(A, FLAT, -320))
    const bridges = lowBridges(k)
    void root
    k.onFrame((f) => {
      const last = f.totalLaps > 1 && f.lap >= f.totalLaps
      desert(f.time, f.dt, last)
      top(f.time)
      wheel(f.dt)
      bridges(f.lap >= 2, last, f.dt, f.player)
      // the trains never stop: their rumble under everything, louder up on them
      k.loop('train', f.player.y > 3 ? 0.85 : 0.55)
    })
  },
}

/** Night sand for the streaming desert floor. */
function sandTexture(): THREE.CanvasTexture {
  const t = canvasTexture(256, 256, (g, W, H) => {
    g.fillStyle = '#4a3c30'; g.fillRect(0, 0, W, H)
    for (let q = 0; q < 2600; q++) {
      const x = Math.random() * W, y = Math.random() * H, v = Math.random()
      g.fillStyle = v > 0.5 ? 'rgba(120,100,80,0.35)' : 'rgba(30,24,20,0.35)'
      g.fillRect(x, y, 1 + Math.random() * 2, 1)
    }
    // wind ripples across the direction of travel
    g.strokeStyle = 'rgba(20,16,12,0.25)'
    for (let y = 0; y < H; y += 9) { g.beginPath(); g.moveTo(0, y); for (let x = 0; x < W; x += 16) g.lineTo(x, y + Math.sin(x * 0.08 + y) * 2); g.stroke() }
  })
  t.wrapS = t.wrapT = THREE.RepeatWrapping
  t.repeat.set(60, 60)
  return t
}

/**
 * The desert going by: the floor, cacti, rocks, telegraph poles and the far
 * mesas stream past the trains (the near things fast, the mesas slowly). On
 * the last lap the floor drops away into the canyon and its walls and the
 * bridge's trestle go by instead.
 */
function movingDesert(k: BuildKit): (t: number, dt: number, last: boolean) => void {
  const { root } = k
  const tex = sandTexture()
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(4000, 4000), new THREE.MeshStandardMaterial({ map: tex, roughness: 1, color: 0x9a8a7a }))
  floor.rotation.x = -Math.PI / 2
  floor.position.set((A + B) / 2, -2, 0)
  floor.receiveShadow = true
  root.add(floor)
  const SPAN = 3000
  type Prop = { mesh: THREE.InstancedMesh; pos: THREE.Vector3[]; rot: number[]; scale: number[]; speed: number; canyon: boolean }
  const props: Prop[] = []
  const dmy = new THREE.Object3D()
  const scatter = (geo: THREE.BufferGeometry, mat: THREE.Material, n: number, xs: () => number, sc: () => number, speed = SPEED, canyon = false) => {
    const mesh = new THREE.InstancedMesh(geo, mat, n)
    mesh.frustumCulled = false
    const pos: THREE.Vector3[] = [], rot: number[] = [], scale: number[] = []
    for (let q = 0; q < n; q++) { pos.push(new THREE.Vector3(xs(), 0, -SPAN / 2 + Math.random() * SPAN)); rot.push(Math.random() * 6.3); scale.push(sc()) }
    root.add(mesh)
    props.push({ mesh, pos, rot, scale, speed, canyon })
    return mesh
  }
  const side = (inner: number, outer: number) => () => (Math.random() < 0.5 ? A - inner - Math.random() * (outer - inner) : B + inner + Math.random() * (outer - inner))
  // cacti: a trunk and two arms
  const cm = new Mesher()
  cm.post(0.45, 0.55, 5, 0, 0, 0, 0x3a5a3a, 8)
  cm.post(0.3, 0.3, 1.6, 1.1, 2.2, 0, 0x3a5a3a, 6)
  cm.box(1.2, 0.5, 0.5, 0.6, 2.2, 0, 0x3a5a3a)
  cm.post(0.3, 0.3, 1.3, -1.0, 2.8, 0, 0x3a5a3a, 6)
  cm.box(1.0, 0.5, 0.5, -0.5, 2.8, 0, 0x3a5a3a)
  scatter(cm.build(), surface('paint', { rough: 0.9 }), 90, side(20, 500), () => 0.8 + Math.random() * 0.8)
  scatter(new THREE.DodecahedronGeometry(1.6, 0), new THREE.MeshStandardMaterial({ color: 0x5a4a3c, roughness: 1, flatShading: true }), 120, side(16, 700), () => 0.6 + Math.random() * 2.4)
  // telegraph poles beside the line, and their wires
  const pm = new Mesher()
  pm.post(0.18, 0.22, 9, 0, 0, 0, 0x3a2a20, 6)
  pm.box(3, 0.25, 0.25, 0, 8.4, 0, 0x3a2a20)
  scatter(pm.build(), surface('wood'), 40, () => A - 24, () => 1, SPEED, false)
  // far mesas, slow
  scatter(new THREE.CylinderGeometry(60, 90, 70, 7, 1), new THREE.MeshStandardMaterial({ color: 0x3a2a28, roughness: 1, flatShading: true }), 14, side(700, 1400), () => 0.6 + Math.random() * 1.2, SPEED * 0.25)
  // the poles stand evenly spaced
  const poles = props[2]!
  poles.pos.forEach((p, q) => { p.z = -SPAN / 2 + (q / poles.pos.length) * SPAN })
  const wire = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.06, SPAN), new THREE.MeshBasicMaterial({ color: 0x1a1410 }))
  wire.position.set(A - 24, 8.2, 0)
  root.add(wire)
  // the canyon: two walls of rock far below, and the trestle under the trains
  const canyon = new THREE.Group()
  const rock = new THREE.MeshStandardMaterial({ color: 0x5a3a2c, roughness: 1, flatShading: true })
  for (const s of [-1, 1]) {
    const wall = new THREE.Mesh(new THREE.BoxGeometry(60, 260, SPAN), rock)
    wall.position.set((A + B) / 2 + s * 260, -140, 0)
    canyon.add(wall)
  }
  canyon.visible = false
  root.add(canyon)
  const tm = new Mesher()
  for (const x of [A, B]) {
    tm.bar(new THREE.Vector3(x - 5, -200, 0), new THREE.Vector3(x - 4, 0.6, 0), 0.5, 0x3a2a20, 5)
    tm.bar(new THREE.Vector3(x + 5, -200, 0), new THREE.Vector3(x + 4, 0.6, 0), 0.5, 0x3a2a20, 5)
    for (let y = -190; y < 0; y += 18) tm.bar(new THREE.Vector3(x - 4.5, y, 0), new THREE.Vector3(x + 4.5, y + 16, 0), 0.25, 0x4a3628, 4)
  }
  const trestle = scatter(tm.build(), surface('wood'), 50, () => 0, () => 1, SPEED, true)
  const trestles = props[props.length - 1]!
  trestles.pos.forEach((p, q) => { p.x = 0; p.z = -SPAN / 2 + (q / trestles.pos.length) * SPAN })
  trestle.visible = false
  let drop = 0
  return (_t, dt, last) => {
    // the floor and the canyon
    drop += ((last ? 1 : 0) - drop) * Math.min(1, dt * 0.25)
    floor.position.y = -2 - drop * 220
    canyon.visible = drop > 0.05
    canyon.position.y = (1 - drop) * -300
    trestle.visible = drop > 0.3
    tex.offset.y += (SPEED * dt) / (4000 / 60)
    for (const pr of props) {
      if (!pr.canyon && pr !== poles && drop > 0.5 && pr.speed === SPEED) { pr.mesh.visible = false; continue }
      pr.mesh.visible = !pr.canyon || drop > 0.3
      for (let q = 0; q < pr.pos.length; q++) {
        const p = pr.pos[q]!
        p.z += pr.speed * dt
        if (p.z > SPAN / 2) p.z -= SPAN
        dmy.position.set(p.x, pr.canyon ? 0 : floor.position.y + (pr.speed < SPEED ? 30 : 0), p.z)
        dmy.rotation.set(0, pr.canyon ? 0 : pr.rot[q]!, 0)
        dmy.scale.setScalar(pr.scale[q]!)
        dmy.updateMatrix()
        pr.mesh.setMatrixAt(q, dmy.matrix)
      }
      pr.mesh.instanceMatrix.needsUpdate = true
    }
    wire.visible = drop < 0.5
  }
}

/** Circus livery for the carriage sides. */
function livery(text: string, a: string, b: string): THREE.CanvasTexture {
  return canvasTexture(512, 128, (g, W, H) => {
    g.fillStyle = a; g.fillRect(0, 0, W, H)
    g.fillStyle = b
    g.fillRect(0, 10, W, 8); g.fillRect(0, H - 18, W, 8)
    for (let x = 0; x < W; x += 64) { g.beginPath(); g.arc(x + 32, 14, 6, 0, 6.3); g.fill(); g.beginPath(); g.arc(x + 32, H - 14, 6, 0, 6.3); g.fill() }
    g.fillStyle = '#fff2c8'
    g.font = 'italic 900 54px Georgia, serif'
    g.textAlign = 'center'
    g.fillText(text, W / 2, H / 2 + 18)
  })
}

/**
 * The two trains: boxcars (hollow, so the roads inside them are rooms),
 * flatcars under the open decks, bogies under everything, an engine at the
 * front of each, and strings of bulbs along the roofs.
 */
function trains(k: BuildKit): void {
  const { root } = k
  const metal = surface('paint', { rough: 0.6, metal: 0.3 })
  const under = new Mesher()
  const decks = new Mesher()
  const bulbs: THREE.Vector3[] = []
  const sideMats = [livery('MIDNIGHT CARNIVAL', '#8a1a22', '#ffd24a'), livery('THE GREATEST SHOW', '#1a3a6a', '#ffd24a'), livery('WONDERS & MARVELS', '#5a1a6a', '#ffb04a')]
    .map((t) => new THREE.MeshStandardMaterial({ map: t, roughness: 0.6, side: THREE.DoubleSide }))
  // warm wood panelling, lit by the lamps (glowing a little so it reads at night)
  const inner = new THREE.MeshStandardMaterial({ color: 0x8a5a3a, emissive: 0x22140a, roughness: 0.85, side: THREE.DoubleSide })
  let n = 0
  const boxcar = (x: number, z0: number, z1: number, open: boolean) => {
    // side walls with the livery outside, a roof underside, end walls with a doorway
    const len = Math.abs(z1 - z0) - 2, zc = (z0 + z1) / 2
    for (const s of [-1, 1]) {
      const wall = new THREE.Mesh(new THREE.PlaneGeometry(len, ROOF - FLAT + 1.2), sideMats[n % sideMats.length]!)
      wall.position.set(x + s * 7, (ROOF + FLAT) / 2 - 0.5, zc)
      wall.rotation.y = s * Math.PI / 2
      root.add(wall)
    }
    if (open) {
      // plain panelling inside (the livery is only painted on the outside)
      for (const s of [-1, 1]) {
        const iw = new THREE.Mesh(new THREE.PlaneGeometry(len + 3, ROOF - FLAT + 0.4), inner)
        iw.position.set(x + s * 6.8, (ROOF + FLAT) / 2 - 0.2, zc)
        iw.rotation.y = s * Math.PI / 2
        iw.userData['keep'] = true
        root.add(iw)
      }
      const ceil = new THREE.Mesh(new THREE.PlaneGeometry(14, len + 3), inner)
      ceil.rotation.x = Math.PI / 2
      ceil.position.set(x, ROOF - 0.25, zc)
      root.add(ceil)
      // lamps inside
      for (let z = Math.min(z0, z1) + 5; z < Math.max(z0, z1) - 3; z += 14) {
        const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: softDot(), color: 0xffc070, transparent: true, opacity: 0.35, blending: THREE.AdditiveBlending, depthWrite: false }))
        sp.position.set(x, ROOF - 0.6, z)
        sp.scale.setScalar(2.5)
        root.add(sp)
      }
    } else {
      decks.box(14, 0.3, len, x, ROOF - 0.35, zc, 0x2a2420)
    }
    for (const s of [-1, 1]) for (let z = Math.min(z0, z1) + 2; z < Math.max(z0, z1); z += 5) bulbs.push(new THREE.Vector3(x + s * 7.1, ROOF + 0.3, z))
    n++
  }
  // train A: boxcars under the two roof runs, flatcars elsewhere
  const carsAlong = (x: number, from: number, to: number, fn: (z0: number, z1: number) => void) => {
    for (let z = from; z > to + 4; z -= CAR) fn(z, Math.max(to, z - CAR + 3))
  }
  for (const [z0, z1] of ROOFS) carsAlong(A, z0, z1, (a, b) => boxcar(A, a, b, true))
  carsAlong(B, INSIDE_B[1], INSIDE_B[0], (a, b) => boxcar(B, a, b, true))
  // a few closed boxcars on train B beyond the inside run, for the look
  carsAlong(B, 720, 650, (a, b) => boxcar(B, a, b, false))
  // the chassis, bogies and couplings under every car, the whole length of both trains
  for (const x of [A, B]) for (let z = REAR - 2; z > FRONT + 60; z -= CAR) {
    under.box(14, 0.8, CAR - 4, x, FLAT - 0.7, z - CAR / 2, 0x2a2622)
    for (const bz of [z - 6, z - CAR + 8]) {
      under.box(10, 1.2, 4, x, 1.2, bz, 0x1a1816)
      for (const s of [-1, 1]) for (const wz of [-1.2, 1.2]) under.add(new THREE.CylinderGeometry(0.9, 0.9, 0.4, 12), trs(x + s * 4.6, 0.9, bz + wz, 0, 1, 0, Math.PI / 2), 0x3a3a3c)
    }
    under.box(1, 0.6, 4, x, FLAT - 1, z - CAR + 1, 0x4a4a4a)
    // the rails under the train, gleaming
    for (const s of [-1, 1]) under.box(0.3, 0.3, REAR - FRONT + 400, x + s * 4.6, -1.7, 0, 0x8a8a90)
  }
  // the engines, at the front: boiler, cab, funnel, cowcatcher and a headlamp
  const eng = new Mesher()
  const lamps: THREE.Vector3[] = []
  for (const x of [A, B]) {
    const z = FRONT - 30
    eng.box(14, 3, 46, x, 2.2, z, 0x1a1a1c)
    eng.add(new THREE.CylinderGeometry(4.6, 4.6, 34, 20), trs(x, 7.2, z - 4, 0, 1, Math.PI / 2), 0x8a1a22)
    eng.box(12, 9, 10, x, 8.5, z + 16, 0x6a1418)
    eng.box(13, 0.8, 11, x, 13.3, z + 16, 0x1a1a1c)
    eng.post(1.4, 1.8, 6, x, 11, z - 16, 0x1a1a1c, 12)
    eng.add(new THREE.ConeGeometry(6.5, 4, 4), trs(x, 1.8, z - 25, Math.PI / 4, 1, Math.PI / 2), 0xb8a040)
    for (let q = 0; q < 4; q++) eng.add(new THREE.TorusGeometry(4.7, 0.25, 6, 24), trs(x, 7.2, z - 18 + q * 9, 0, 1), 0xd8b040)
    lamps.push(new THREE.Vector3(x, 9, z - 21.5))
  }
  place(k, eng, metal)
  place(k, under, metal)
  place(k, decks, metal)
  // the headlamps' glow, and the smoke trailing back
  for (const l of lamps) {
    const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: softDot(), color: 0xfff0c0, transparent: true, opacity: 0.9, blending: THREE.AdditiveBlending, depthWrite: false }))
    sp.position.copy(l)
    sp.scale.setScalar(10)
    root.add(sp)
  }
  // bulbs along the roofs: a string of colours down each car
  const cols = [0xffd24a, 0xff4a8a, 0x4ad8ff, 0xff8a2a, 0xb06aff, 0x6aff9a]
  const bm = new THREE.InstancedMesh(new THREE.SphereGeometry(0.22, 8, 6), new THREE.MeshBasicMaterial({ toneMapped: false }), bulbs.length)
  bulbs.forEach((b, q) => { bm.setMatrixAt(q, trs(b.x, b.y, b.z)); bm.setColorAt(q, new THREE.Color(cols[q % cols.length]!).multiplyScalar(3)) })
  root.add(bm)
  // the gangways between the engines and at the back: girders under the crossings
  const gw = new Mesher()
  for (const [zf, dir] of [[-712, -1], [728, 1]] as const) {
    for (let x = A; x <= B; x += 6) {
      gw.box(1.2, 1.8, 30, x, FLAT - 1.6, zf + dir * 4, 0x4a3a2a)
      // under the deck only: these used to stand up through the road
      gw.post(0.4, 0.5, FLAT - 0.6, x, -2, zf + dir * 4, 0x4a3a2a, 6)
    }
    gw.box(B - A + 10, 0.6, 2, (A + B) / 2, FLAT - 0.5, zf - dir * 10, 0x6a4a2a)
  }
  place(k, gw, surface('wood'))
}

/** The big top on its flatcar: a striped tent over the road, the ring beside it. */
function bigTop(k: BuildKit): (t: number) => void {
  const { root } = k
  const z = 140, x = A
  const tex = canvasTexture(256, 64, (g, W, H) => {
    for (let q = 0; q < 16; q++) { g.fillStyle = q % 2 ? '#c8242c' : '#f2e8d8'; g.fillRect((q * W) / 16, 0, W / 16 + 1, H) }
  })
  tex.wrapS = THREE.RepeatWrapping
  tex.repeat.set(2, 1)
  const mat = new THREE.MeshStandardMaterial({ map: tex, roughness: 0.8, side: THREE.DoubleSide })
  const roof = new THREE.Mesh(new THREE.ConeGeometry(30, 16, 32, 1, true), mat)
  roof.position.set(x, FLAT + 22, z)
  root.add(roof)
  const wall = new THREE.Mesh(new THREE.CylinderGeometry(30, 30, 14, 32, 1, true, 0, Math.PI * 2), mat)
  wall.position.set(x, FLAT + 7, z)
  // two doorways where the road goes in and out: cut by hiding a slice of wall
  ;(wall.geometry as THREE.CylinderGeometry).dispose()
  const arcs = [[0.2, Math.PI - 0.4], [Math.PI + 0.2, Math.PI - 0.4]] as const
  for (const [a0, len] of arcs) {
    const seg = new THREE.Mesh(new THREE.CylinderGeometry(30, 30, 14, 20, 1, true, a0, len), mat)
    seg.position.set(x, FLAT + 7, z)
    root.add(seg)
  }
  const m = new Mesher()
  m.post(0.6, 0.8, 34, x - 18, FLAT, z, 0xd8b040, 8)
  m.post(0.6, 0.8, 34, x + 18, FLAT, z, 0xd8b040, 8)
  // the ring to one side: a low red wall round sawdust, and pedestals
  m.add(new THREE.TorusGeometry(9, 0.6, 6, 32), trs(x - 26, FLAT + 0.4, z + 50, 0, 1, Math.PI / 2), 0xc8242c)
  place(k, m, surface('paint'))
  const spots: THREE.Sprite[] = []
  for (let q = 0; q < 4; q++) {
    const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: softDot(), color: [0xffe0a0, 0xff80c0, 0x80d0ff, 0xffd24a][q]!, transparent: true, opacity: 0.4, blending: THREE.AdditiveBlending, depthWrite: false }))
    sp.position.set(x, FLAT + 1, z)
    sp.scale.setScalar(10)
    root.add(sp)
    spots.push(sp)
  }
  return (t) => spots.forEach((s, q) => {
    const a = t * 0.7 + q * 1.6
    s.position.set(x + Math.cos(a) * 5, FLAT + 0.6, z + Math.sin(a) * 18)
  })
}

/** The Ferris wheel round the loop: the loop is the wheel's inner track. */
function ferrisWheel(k: BuildKit, at: THREE.Vector3): (dt: number) => void {
  const { root } = k
  const R = 19, cx = at.x, cy = at.y + 12, cz = at.z
  const wheel = new THREE.Group()
  const m = new Mesher()
  for (const s of [-1, 1]) {
    m.add(new THREE.TorusGeometry(R, 0.45, 6, 48), trs(s * 8.5, 0, 0, Math.PI / 2), 0xe8e2d0)
    for (let q = 0; q < 16; q++) {
      const a = (q / 16) * Math.PI * 2
      m.bar(new THREE.Vector3(s * 8.5, 0, 0), new THREE.Vector3(s * 8.5, Math.sin(a) * R, Math.cos(a) * R), 0.18, 0xd8d0c0, 4)
    }
  }
  const gond: THREE.Vector3[] = []
  for (let q = 0; q < 12; q++) {
    const a = (q / 12) * Math.PI * 2
    gond.push(new THREE.Vector3(0, Math.sin(a) * (R + 1.5), Math.cos(a) * (R + 1.5)))
  }
  wheel.add(new THREE.Mesh(m.build(), surface('paint', { rough: 0.4, metal: 0.5 })))
  const bulbs = new THREE.InstancedMesh(new THREE.SphereGeometry(0.3, 8, 6), new THREE.MeshBasicMaterial({ toneMapped: false }), 96)
  for (let q = 0; q < 96; q++) {
    const a = (q / 48) * Math.PI * 2, s = q < 48 ? -1 : 1
    bulbs.setMatrixAt(q, trs(s * 8.5, Math.sin(a) * R, Math.cos(a) * R))
    bulbs.setColorAt(q, new THREE.Color([0xffd24a, 0xff4a8a, 0x4ad8ff][q % 3]!).multiplyScalar(3))
  }
  wheel.add(bulbs)
  wheel.position.set(cx, cy, cz)
  root.add(wheel)
  // the cars hang level as the wheel turns
  const cars = gond.map(() => {
    const g = new THREE.Mesh(new THREE.BoxGeometry(3, 2.4, 2.4), new THREE.MeshStandardMaterial({ color: 0xd83a6a, roughness: 0.5 }))
    root.add(g)
    return g
  })
  // the A-frame legs
  const legs = new Mesher()
  for (const s of [-1, 1]) for (const f of [-1, 1]) legs.bar(new THREE.Vector3(cx + s * 9.5, FLAT, cz + f * 14), new THREE.Vector3(cx + s * 9, cy, cz), 0.6, 0xd8b040, 6)
  place(k, legs, surface('paint', { rough: 0.5, metal: 0.4 }), false).userData['keep'] = true
  let a = 0
  return (dt) => {
    a += dt * 0.12
    wheel.rotation.x = a
    gond.forEach((g, q) => {
      const p = g.clone().applyAxisAngle(new THREE.Vector3(1, 0, 0), a)
      cars[q]!.position.set(cx + 10.5 * (q % 2 ? 1 : -1), cy + p.y - 1.5, cz + p.z)
    })
  }
}

/**
 * Low bridges: from lap 2 a bridge sweeps down the first train every so often,
 * low enough to clear the flatcars and the carriages' insides but not the
 * roofs. Anyone up top when it passes is shoved back down the train. A horn
 * and a warning banner before each one.
 */
function lowBridges(k: BuildKit): (on: boolean, last: boolean, dt: number, player: THREE.Vector3) => void {
  const { root, world: w } = k
  const span = new Mesher()
  span.box(B - A + 140, 4, 10, 0, 12, 0, 0x5a4a3c)
  for (const s of [-1, 1]) span.box(14, 14, 12, (A + B) / 2 - A + s * ((B - A) / 2 + 60), 3, 0, 0x4a3c30)
  for (let x = -60; x < B - A + 60; x += 8) span.box(1, 1.2, 10.4, x, 9.6, 0, 0x2a2420)
  const mesh = new THREE.Mesh(span.build(), surface('stone', { rough: 0.9 }))
  mesh.visible = false
  root.add(mesh)
  // the shove: a slab over train A's roofs, moving back with the bridge
  const zone: Zone = { x: A, z: 0, r: 0, hx: 8, hz: 6, cos: 1, sin: 0, y0: ROOF - 0.8, y1: ROOF + 6, vz: 46, on: false }
  w.zones.push(zone)
  let z = FRONT - 400, wait = 6, warned = false
  return (on, last, dt, player) => {
    if (!on) { mesh.visible = false; zone.on = false; return }
    if (wait > 0) {
      wait -= dt
      if (wait <= 0) { z = FRONT - 300; warned = false }
      mesh.visible = false
      zone.on = false
      return
    }
    z += SPEED * dt
    mesh.visible = true
    mesh.position.set(A, 0, z)
    zone.z = z
    // not over the Ferris wheel's loop: the wheel stands in the way, so the line has a gap here
    zone.on = Math.abs(z + 320) > 40
    // warn the player a few seconds before it reaches them, if they're on train A
    if (!warned && Math.abs(player.x - A) < 10 && z < player.z && player.z - z < SPEED * 3.5) {
      warned = true
      k.announce('LOW BRIDGE - GET DOWN')
      k.sfx('gust', 0.7)
    }
    if (z > REAR + 200) { wait = last ? 5 : 9; mesh.visible = false; zone.on = false }
  }
}

void fbm2
