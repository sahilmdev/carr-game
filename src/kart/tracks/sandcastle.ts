import * as THREE from 'three'
import { fbm2, smooth, trs } from '../../game/biomes/kit'
import { Mesher, place, surface } from '../art/arch'
import { forest, grass } from '../art/foliage'
import type { Solid, Zone } from '../World'
import type { BuildKit, FrameInfo, PointOpts, TrackDef, TrackPoint } from '../types'
import { arrows, gantry } from './parts'
import { sampleAt } from './ribbon'

/*
 * Sandcastle: a race over a giant sandcastle on a sunny beach, the car the
 * size of a toy. Along the shore, up a sand ramp onto the outer wall and
 * round the top of it, down into the courtyard, up the spiral round the keep,
 * down the long corkscrew slide round the outside of it, out through the gate
 * and over the moat bridge, and back along the beach.
 *
 * The sea is coming in. Waves wash up the beach every few seconds, further
 * each lap, shoving anyone in them, and every wave melts a little more of the
 * castle: battlements slump, and after the second wave a stretch of the south
 * wall collapses into a ramp, opening a shortcut straight into the courtyard.
 * On the last lap the keep itself starts to slump, and sand slides off the
 * spiral as you climb.
 */

const KEEP = { x: 0, z: -100 }
const WALL = { x0: -150, x1: 150, z0: -250, z1: 50, top: 16, thick: 22 }
const FLOOR = 7
const SPIRAL_R = 58
const SLIDE_R = 100
const BREACH = { x0: 46, x1: 104 }
const SEA = 0

const R: PointOpts = { raised: true }
const pts: TrackPoint[] = []
const P = (x: number, y: number, z: number, o?: PointOpts): number => { pts.push([x, y, z, o]); return pts.length - 1 }
const mark: Record<string, number> = {}
// 0: along the shore, heading east
P(100, 2.6, 230, { w: 22 })
mark['shore'] = P(300, 2.8, 222, { pad: 0 })
P(430, 3.6, 150)
P(440, 4.8, 40, { items: true })
P(350, 5.2, 10)
// 5: up the sand ramp over the moat, onto the east wall and along the top of it
P(240, 11, -4, { ...R, w: 18 })
mark['wall0'] = P(160, WALL.top, -40, { ...R, w: 18 })
P(150, WALL.top, -130, { ...R, w: 16, items: true })
P(150, WALL.top, -190, { ...R, w: 16 })
mark['wall1'] = P(114, WALL.top - 1, -222, { ...R, w: 16 })
// 10: down the ramp into the courtyard
P(60, 11, -206, { ...R, w: 16 })
mark['yard'] = P(14, 8.4, -165, { ...R, w: 16 })
// 12: up the spiral round the keep (a turn and a quarter)
mark['spiral0'] = pts.length
for (let i = 0; i <= 10; i++) {
  const a = (-90 - 45 * i) * (Math.PI / 180)
  P(KEEP.x + Math.cos(a) * SPIRAL_R, 8 + 5.4 * i, KEEP.z + Math.sin(a) * SPIRAL_R, { ...R, w: 16, rail: 'LR', ...(i === 5 ? { items: true } : {}) })
}
mark['spiral1'] = pts.length - 1
// 23: the corkscrew slide down round the outside of the keep
for (let j = 1; j <= 8; j++) {
  const a = (-540 - 45 * j) * (Math.PI / 180), r = Math.min(SLIDE_R, SPIRAL_R + 21 * j)
  P(KEEP.x + Math.cos(a) * r, 62 - 6.5 * j, KEEP.z + Math.sin(a) * r, { ...R, w: 15, pipe: 5, ...(j === 4 ? { pad: 0 } : {}) })
}
mark['slide1'] = pts.length - 1
// 31: out through the gate and over the moat bridge
P(-92, 8.6, -40, { ...R, w: 16 })
P(-36, FLOOR + 0.8, 4, { w: 18 })
P(0, FLOOR + 0.5, 26, { w: 18 })
mark['gate'] = P(0, FLOOR + 0.3, 50, { w: 18 })
P(0, 6, 86, { raised: true, deck: 'wood', rail: 'LR', w: 18 })
P(0, 5, 122, { w: 20 })
// 36: round the west beach and back along the shore
P(-120, 4.4, 152)
P(-360, 4, 122, { items: true })
P(-560, 4, 92)
P(-612, 3, 190)
P(-470, 2.6, 240, { pad: 0 })
P(-180, 2.6, 240)

const POINTS = pts

export const sandcastle: TrackDef = {
  id: 'sandcastle',
  biome: 'coastal',
  // (a beach: no pines and oaks along the road, only the palms behind it)
  roadside: { skip: true },
  name: 'Sandcastle',
  news: ['THE TIDE IS COMING IN', 'HIGH TIDE - THE CASTLE IS MELTING'],
  ambience: 'coast',
  width: 18,
  bank: 2,
  shoulder: 10,
  accent: 0xffc860,
  booms: false,
  rails: 'wood',
  piers: 'none',
  deck: 'dirt',
  sea: SEA,
  water: { deep: 0x0a5a8a, shallow: 0x3ad0c8, foam: 0xf0fbff, waves: 1.0 },
  far: 0x1a6a9a,
  farY: -6,
  road: { lines: 'plain', kerb: false, grime: 0xb89060, tone: 0xf2cc94, under: 0xd8b47c, dirt: 'coast_sand_01', wood: 0.55, lift: 0.04 },
  terrain: { layers: ['coast_sand_01', 'aerial_sand', 'coast_sand_01', 'grass'], tile: [10, 26, 7, 20], tints: [0xf4dcb0, 0xf0d4a4, 0xb89a74, 0x9ab470] },
  look: {
    tod: 'midday', generatedSky: true, top: [0.22, 0.48, 0.92], horizon: [0.8, 0.9, 0.98], mix: 0.6,
    fog: [0.62, 0.78, 0.94], fogDensity: 0.00016, fogBase: 10, fogFall: 0.012, sunGlow: 0.35,
    exposure: 0.9, sun: 1.55, hemi: 0.95, bloom: 0.18, shafts: 0.15, env: 0.95,
    grade: [1.2, 1.1, 0.002, 0.002, 0.004, 1.0, 0.99, 0.95, 0.26],
  },
  intro: [
    { a: [520, 160, 420], b: [300, 120, 260], la: [0, 30, -80], lb: [0, 40, -100] },
    { a: [-260, 140, -360], b: [-160, 110, -260], la: [0, 50, -100], lb: [0, 30, -60] },
  ],
  points: POINTS,
  branches: [{
    // through the collapsed stretch of the south wall: shut until the second wave brings it down
    // (it joins at the foot of the ramp: right by the spiral's start, the spiral's upper turn passes overhead too)
    name: 'Collapsed wall', from: mark['shore']!, to: mark['yard']!, odds: 0,
    points: [
      [228, 4, 160, { w: 16 }],
      [124, 5.4, 112, { w: 16 }],
      [(BREACH.x0 + BREACH.x1) / 2, 7, 72, { raised: true, w: 16 }],
      [(BREACH.x0 + BREACH.x1) / 2, 7.4, 44, { raised: true, w: 16 }],
      [86, 7.8, -16, { w: 16 }],
      [88, 8, -96, { w: 16, pad: 0 }],
      [62, 8.2, -150, { w: 16 }],
    ],
  }],
  ground(x, z) {
    const n = fbm2(x * 0.008, z * 0.008)
    // distance outside the wall square
    const out = Math.max(WALL.x0 - x, x - WALL.x1, WALL.z0 - z, z - WALL.z1)
    if (out < 0) return FLOOR
    // the beach: a raised plateau round the castle, sloping down to the sea in the south
    let h = 5 + n * 0.6 - Math.max(0, z - 100) * (6.2 / 270)
    // the open sea past the shore
    h -= smooth(330, 520, z) * 9
    // dunes behind the beach, north and at either end
    h += smooth(-380, -620, z) * (14 + n * 10) + smooth(520, 760, Math.abs(x)) * (12 + n * 10)
    // the moat: a ring channel round the walls, full of sea water
    const moat = smooth(8, 14, out) * smooth(44, 36, out)
    h = THREE.MathUtils.lerp(h, -3, moat)
    return h
  },
  splat(_x, _z, h, slope, roadDist, mix, tint) {
    const wet = smooth(2.2, 0.4, h)
    const dune = smooth(9, 16, h)
    mix[0] = (1 - wet) * (1 - dune * 0.6)
    mix[1] = smooth(12, 3, roadDist) * 0.5
    mix[2] = wet + smooth(0.6, 0.9, slope) * 0.3
    mix[3] = dune * 0.7
    tint.setRGB(1, 1, 1)
  },
  surfaceAt: () => 'sand',
  async build(k) {
    const { circuit: c, world: w, d } = k
    gantry(k, 'Sandcastle', '#ffc860')
    // (boards only at the sharp bends: one on the gentle shore bend stood in the shortcut's way)
    arrows(k, 0xffc860, { bend: 0.42 })
    const at = (n: number): number => sampleAt(c, POINTS[n]![0], POINTS[n]![1], POINTS[n]![2])
    const sand = sandMaterial()

    // ── the castle
    const walls = outerWalls(k, sand)
    const breach = breachWall(k, sand)
    const keep = keepTower(k, sand)
    sandUnder(k, sand, [[at(5) - 4, at(11) + 4], [at(mark['spiral0']!), at(mark['spiral1']!) + 2]], c)
    slidePillars(k, sand, at(mark['spiral1']!) + 2, at(mark['slide1']!) + 4)
    sandUnder(k, sand, [[1, c.branches[0]!.count - 2]], c.branches[0]!, true)
    moatBridge(k, at(mark['gate']!) + 2, at(mark['gate']!) + 40)
    beachThings(k)

    // a ring of sand round the foot of the spiral: you drive round it, not through it
    w.addPost(KEEP.x, KEEP.z, SPIRAL_R + 7, FLOOR + 0.3)
    // (the keep's drums narrow as they rise: at road height on the spiral it is well inside 42)
    w.addPost(KEEP.x, KEEP.z, 40, 70)

    // ── the sea: the tide comes in each lap, and waves wash up the beach
    const surf = waves(k)
    // sand sliding off the spiral on the last lap: a shove outwards round it
    const slides: Zone[] = []
    for (let i = at(mark['spiral0']!) + 10; i < at(mark['spiral1']!) - 4; i += 14) {
      const p = c.samples[i]!
      const z: Zone = { x: p.x, z: p.z, r: 9, y0: p.y - 2, y1: p.y + 6, vx: 0, vz: 0, on: false }
      w.zones.push(z)
      slides.push(z)
    }
    // palms behind the beach and grass on the dunes
    const flat = (x: number, z: number): boolean => { const e = 3; return Math.abs(w.terrainAt(x + e, z) - w.terrainAt(x - e, z)) + Math.abs(w.terrainAt(x, z + e) - w.terrainAt(x, z - e)) < 2.5 }
    const outside = (x: number, z: number): boolean => Math.max(WALL.x0 - x, x - WALL.x1, WALL.z0 - z, z - WALL.z1) > 60
    d.trees('palm', d.spots(40, 14, 140, { clear: 12, test: (x, z, y) => y > 6 && outside(x, z) && flat(x, z) }), [1.4, 2.2])
    grass(k, { density: 1.2, reach: 30, height: [0.8, 1.6], colors: [0x9aa860, 0xb0b470, 0x8a9a58], test: (x, z, y) => y > 9 && outside(x, z) })
    void forest

    let waveCount = 0, opened = false
    k.onFrame((f: FrameInfo) => {
      const last = f.totalLaps > 1 && f.lap >= f.totalLaps
      const lap2 = f.lap >= 2
      const crest = surf(f, last ? 2 : lap2 ? 1 : 0)
      if (crest) {
        waveCount++
        walls.slump(waveCount)
        k.sfx('whumpf', 0.4)
        if (waveCount === 2) k.announce('THE SOUTH WALL HAS FALLEN')
      }
      // a new race: the castle stands again
      if (f.lap === 1 && f.time < 1) { waveCount = 0; walls.slump(0) }
      const open = waveCount >= 2
      if (open !== opened) { opened = open; breach.set(open); c.branches[0]!.join!.odds = open ? 0.5 : 0 }
      breach.update(f.dt)
      keep(f.dt, last)
      for (const z of slides) {
        z.on = last
        const dx = z.x - KEEP.x, dz = z.z - KEEP.z, l = Math.hypot(dx, dz) || 1
        const push = 2.5 + Math.sin(f.time * 0.8 + z.x) * 1.5
        z.vx = (dx / l) * push; z.vz = (dz / l) * push
      }
    })
  },
}

// ───────────────────────────── sand

let sandTex: THREE.Texture | null = null
/**
 * Packed wet-ish sand, textured by where it is in the world (so a huge wall
 * and a small battlement share the same grain), tinted by vertex colour.
 */
function sandMaterial(): THREE.MeshStandardMaterial {
  if (!sandTex) {
    sandTex = new THREE.TextureLoader().load(`${import.meta.env.BASE_URL}textures/biomes/coast_sand_01_diff.jpg`)
    sandTex.wrapS = sandTex.wrapT = THREE.RepeatWrapping
    sandTex.colorSpace = THREE.SRGBColorSpace
    sandTex.anisotropy = 8
  }
  const mat = new THREE.MeshStandardMaterial({ map: sandTex, vertexColors: true, roughness: 0.95, metalness: 0 })
  mat.onBeforeCompile = (s) => {
    s.vertexShader = s.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vSandP;\nvarying vec3 vSandN;')
      .replace('#include <worldpos_vertex>', '#include <worldpos_vertex>\nvSandP = (modelMatrix * vec4(transformed, 1.0)).xyz;\nvSandN = normalize(mat3(modelMatrix) * objectNormal);')
    s.fragmentShader = s.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vSandP;\nvarying vec3 vSandN;')
      .replace('#include <map_fragment>', `
        vec3 bw = abs(vSandN); bw = pow(bw, vec3(4.0)); bw /= (bw.x + bw.y + bw.z);
        float sc = 1.0 / 9.0;
        vec4 sx = texture2D(map, vSandP.zy * sc), sy = texture2D(map, vSandP.xz * sc), sz = texture2D(map, vSandP.xy * sc);
        vec4 sandC = sx * bw.x + sy * bw.y + sz * bw.z;
        // a darker damp band at the bottom of everything
        float damp = 1.0 - smoothstep(0.0, 4.0, vSandP.y);
        diffuseColor.rgb *= sandC.rgb * mix(1.0, 0.72, damp);`)
  }
  return mat
}

const SAND = 0xf6e2bc, SAND_DK = 0xe4c898, SAND_LT = 0xfff0d4

/** Crenellations along a straight run: square merlons with gaps. */
function merlons(m: Mesher, x0: number, z0: number, x1: number, z1: number, y: number, out: number, color = SAND_LT): void {
  const len = Math.hypot(x1 - x0, z1 - z0), n = Math.floor(len / 9)
  const yaw = Math.atan2(x1 - x0, z1 - z0)
  for (let q = 0; q < n; q++) {
    const u = (q + 0.5) / n
    m.box(4.5, 4, 4.5, x0 + (x1 - x0) * u + Math.cos(yaw) * out, y + 2, z0 + (z1 - z0) * u - Math.sin(yaw) * out, color, yaw)
  }
}

/** A bucket tower: a tapered drum, the ridges of the bucket round it, battlements on top, a paper flag on a stick. */
function bucketTower(m: Mesher, x: number, z: number, y: number, r: number, h: number, flag: Mesher | null): void {
  m.add(new THREE.CylinderGeometry(r * 0.84, r, h, 36), trs(x, y + h / 2, z), SAND)
  for (const v of [0.22, 0.5, 0.78]) m.add(new THREE.TorusGeometry(r * (1 - v * 0.16) + 0.2, 0.8, 6, 36), trs(x, y + h * v, z, 0, 1, Math.PI / 2), SAND_DK)
  const top = r * 0.84
  for (let q = 0; q < 12; q++) { const a = (q / 12) * Math.PI * 2; m.box(4, 4, 3, x + Math.cos(a) * (top - 1.5), y + h + 2, z + Math.sin(a) * (top - 1.5), SAND_LT, -a) }
  if (flag) {
    flag.post(0.35, 0.35, 16, x, y + h, z, 0xe8d0a0, 6)
    flag.add(new THREE.PlaneGeometry(8, 5), trs(x + 4, y + h + 13.5, z), 0xe83a3a)
  }
}

/**
 * The outer wall: four long sides with a gate in the south one (and a gap
 * where the breach section stands), battlements along the outside, a bucket
 * tower at each corner and a scallop shell pressed into the face here and
 * there. Each wave slumps a few more battlements.
 */
function outerWalls(k: BuildKit, sand: THREE.Material): { slump(n: number): void } {
  const { world: w, root } = k
  const m = new Mesher(), flags = new Mesher(), shells = new Mesher()
  const { x0, x1, z0, z1, top, thick } = WALL
  const h = top - 0.4
  const side = (ax: number, az: number, bx: number, bz: number): void => {
    const len = Math.hypot(bx - ax, bz - az), yaw = Math.atan2(bx - ax, bz - az)
    const cx = (ax + bx) / 2, cz = (az + bz) / 2
    m.box(thick, h, len, cx, h / 2, cz, SAND, yaw)
    // a slightly wider foot, as if patted down
    m.box(thick + 4, 3, len, cx, 1.5, cz, SAND_DK, yaw)
    // (low enough that a car on the road along the top, or coming down off it, rides over)
    w.addBox(cx, cz, thick / 2, len / 2, yaw, top - 1.6)
  }
  side(x0, z0, x1, z0) // north
  side(x1, z0, x1, z1) // east
  side(x0, z0, x0, z1) // west
  // south: either side of the gate, and between the gate and the breach
  side(x0, z1, -18, z1)
  side(18, z1, BREACH.x0, z1)
  side(BREACH.x1, z1, x1, z1)
  // the gatehouse: two short drums and an arch of sand over the road
  for (const s of [-1, 1]) bucketTower(m, s * 30, z1, 0, 14, 28, flags)
  m.add(new THREE.TorusGeometry(18, 4, 10, 24, Math.PI), trs(0, 16, z1), SAND_LT)
  m.box(40, 6, thick, 0, 25, z1, SAND)
  // corner towers
  for (const [x, z] of [[x0, z0], [x1, z0], [x0, z1], [x1, z1]] as const) { bucketTower(m, x + Math.sign(x) * 8, z + Math.sign(z + 100) * 8, 0, 26, 34, flags); w.addPost(x + Math.sign(x) * 8, z + Math.sign(z + 100) * 8, 26, 36) }
  // shells pressed into the outer faces
  const shell = new THREE.CircleGeometry(3.2, 12, 0, Math.PI)
  for (let q = 0; q < 26; q++) {
    const u = Math.random()
    const sideN = q % 4
    const [x, z, ry] = sideN === 0 ? [x0 + u * (x1 - x0), z0 - thick / 2 - 0.1, Math.PI] : sideN === 1 ? [x1 + thick / 2 + 0.1, z0 + u * (z1 - z0), Math.PI / 2] : sideN === 2 ? [x0 - thick / 2 - 0.1, z0 + u * (z1 - z0), -Math.PI / 2] : [x0 + u * (x1 - x0), z1 + thick / 2 + 0.1, 0]
    if (sideN === 3 && (Math.abs(x) < 40 || (x > BREACH.x0 - 6 && x < BREACH.x1 + 6))) continue
    shells.add(shell, trs(x, 5 + Math.random() * 6, z, ry), [0xf8d8d0, 0xf0c8b0, 0xfff0e8][q % 3]!)
  }
  place(k, m, sand)
  place(k, flags, surface('paint', { rough: 0.6, double: true }))
  place(k, shells, surface('plaster', { rough: 0.4, double: true }))
  // battlements: their own pieces, so the waves can slump them
  const bm = new Mesher()
  merlons(bm, x0, z0, x1, z0, top, -thick / 2 + 0.5)
  merlons(bm, x1, z0, x1, z1, top, thick / 2 - 0.5)
  merlons(bm, x0, z0, x0, z1, top, -thick / 2 + 0.5)
  merlons(bm, x0, z1, -18, z1, top, thick / 2 - 0.5)
  merlons(bm, BREACH.x1, z1, x1, z1, top, thick / 2 - 0.5)
  const geo = bm.build()
  const battlements = new THREE.Mesh(geo, sand)
  battlements.castShadow = true
  root.add(battlements)
  // per vertex: which merlon it belongs to (each is 36 vertices), and a melt order
  const pos = geo.getAttribute('position') as THREE.BufferAttribute
  const base = Float32Array.from(pos.array as Float32Array)
  const count = pos.count / 36
  const order = Array.from({ length: count }, () => Math.random())
  return {
    slump(n) {
      const melted = Math.min(1, n * 0.14)
      for (let q = 0; q < count; q++) {
        const sink = order[q]! < melted ? 3.4 : 0
        for (let v = 0; v < 36; v++) {
          const i = (q * 36 + v) * 3
          const y = base[i + 1]!
          // squashed down into a lump, not just dropped
          pos.array[i + 1] = y - sink * Math.min(1, (y - top) / 4)
        }
      }
      pos.needsUpdate = true
      geo.computeVertexNormals()
    },
  }
}

/** The stretch of south wall that falls: solid and standing until the second wave, then it slumps into a ramp of sand. */
function breachWall(k: BuildKit, sand: THREE.Material): { set(open: boolean): void; update(dt: number): void } {
  const { world: w, root } = k
  const len = BREACH.x1 - BREACH.x0, cx = (BREACH.x0 + BREACH.x1) / 2
  const m = new Mesher()
  m.box(len, WALL.top - 0.4, WALL.thick, 0, (WALL.top - 0.4) / 2, 0, SAND)
  merlons(m, -len / 2, 0, len / 2, 0, WALL.top - 0.4, WALL.thick / 2 - 0.5)
  const standing = new THREE.Mesh(m.build(), sand)
  standing.position.set(cx, 0, WALL.z1)
  standing.castShadow = true
  root.add(standing)
  // the slumped heap: a low mound, rough, that the shortcut runs over
  const heap = new THREE.Mesh(new THREE.SphereGeometry(1, 24, 12, 0, Math.PI * 2, 0, Math.PI / 2), sand)
  heap.scale.set(len * 0.56, 2.2, WALL.thick * 1.3)
  heap.position.set(cx, 3.6, WALL.z1)
  heap.visible = false
  root.add(heap)
  const solid: Solid = { x: cx, z: WALL.z1, r: Math.hypot(len / 2, WALL.thick / 2), hx: len / 2, hz: WALL.thick / 2, cos: 1, sin: 0, top: WALL.top - 0.5 }
  w.movers.push(solid)
  let want = 0, u = 0
  return {
    set(open) {
      want = open ? 1 : 0
      solid.top = open ? -100 : WALL.top - 0.5
      if (!open) { u = 0; standing.scale.y = 1; standing.visible = true; heap.visible = false }
      if (open) k.sfx('rockfall', 0.6)
    },
    update(dt) {
      if (want && u < 1) {
        u = Math.min(1, u + dt * 0.8)
        standing.scale.y = Math.max(0.02, 1 - u)
        standing.scale.x = 1 + u * 0.15
        heap.visible = u > 0.3
        heap.scale.y = 2.2 * THREE.MathUtils.smoothstep(u, 0.3, 1)
        if (u >= 1) standing.visible = false
      }
    },
  }
}

/** The keep: three bucket drums stacked, getting narrower, battlements and a tall flag on top. On the last lap the top slumps. */
function keepTower(k: BuildKit, sand: THREE.Material): (dt: number, melting: boolean) => void {
  const { root } = k
  const low = new Mesher(), up = new Mesher(), flag = new Mesher()
  bucketTower(low, 0, 0, 0, 46, 26, null)
  bucketTower(low, 0, 0, 26, 38, 22, null)
  bucketTower(up, 0, 0, 48, 30, 22, flag)
  // windows: dark arches pressed in
  for (let q = 0; q < 8; q++) { const a = (q / 8) * Math.PI * 2 + 0.2; low.add(new THREE.CircleGeometry(3, 10, 0, Math.PI), trs(Math.cos(a) * 37.5, 36 + (q % 2) * 4, Math.sin(a) * 37.5, Math.PI / 2 - a), 0x8a6a44) }
  const lm = place(k, low, sand)
  const um = place(k, up, sand)
  const fm = place(k, flag, surface('paint', { rough: 0.6, double: true }))
  for (const o of [lm, um, fm]) o.position.set(KEEP.x, 0, KEEP.z)
  let melt = 0
  void root
  return (dt, melting) => {
    melt = melting ? Math.min(1, melt + dt * 0.02) : 0
    // the top drum sinks and spreads, leaning a little
    um.scale.set(1 + melt * 0.25, 1 - melt * 0.35, 1 + melt * 0.25)
    um.position.y = -melt * 8
    um.rotation.z = melt * 0.06
    fm.position.y = -melt * 22
    fm.rotation.z = melt * 0.3
  }
}

/**
 * Sand under raised road: the ramps up onto the wall, down into the courtyard
 * and the skirt under the spiral. Patted columns from the road down to the
 * ground, so every stretch stands on something.
 */
function sandUnder(k: BuildKit, sand: THREE.Material, runs: [number, number][], road: import('../Circuit').Circuit, skipWall = false): void {
  const { world: w } = k
  const m = new Mesher()
  for (const [a, b] of runs) for (let i = Math.max(0, a); i <= Math.min(road.count - 1, b); i += 2) {
    if (!road.raised[i] || road.gap[i]) continue
    const p = road.samples[i]!, t = road.tangents[i]!
    // (on top of the wall, the wall itself is under it)
    const onWall = Math.abs(p.x - WALL.x1) < 14 && p.z < WALL.z1 && p.z > WALL.z0
    if (onWall && !skipWall) continue
    const g = Math.min(w.terrainAt(p.x, p.z), p.y - 0.4) - 3
    const h = p.y - 0.25 - g
    if (h < 0.5) continue
    m.box(road.widths[i]! + 3, h, (road.length / road.count) * 2.6, p.x, g + h / 2, p.z, SAND_DK, Math.atan2(t.x, t.z))
  }
  if (!m.empty) place(k, m, sand)
}

/** Sand pillars holding up the slide, and a lip along its outside. */
function slidePillars(k: BuildKit, sand: THREE.Material, i0: number, i1: number): void {
  const { circuit: c, world: w } = k
  const m = new Mesher()
  // (none where another road runs underneath: the ramp from the wall passes below the slide)
  const under = (x: number, z: number, y: number): boolean => c.all.some((road) => road.samples.some((q, j) => (road !== c || j < i0 - 6 || j > i1 + 6) && q.y < y - 4 && Math.hypot(q.x - x, q.z - z) < road.widths[j]! / 2 + 9))
  for (let i = i0; i <= i1; i += 14) {
    const p = c.samples[i]!
    const g = w.terrainAt(p.x, p.z), h = p.y - 1.2 - g
    if (h < 1 || under(p.x, p.z, p.y)) continue
    m.add(new THREE.CylinderGeometry(4, 6, h, 14), trs(p.x, g + h / 2, p.z), SAND_DK)
    w.addPost(p.x, p.z, 6, p.y - 3)
  }
  place(k, m, sand)
}

/** The moat bridge: planks on two beams, rope rails. */
function moatBridge(k: BuildKit, i0: number, i1: number): void {
  const { circuit: c } = k
  const m = new Mesher()
  for (let i = i0; i <= i1; i += 4) {
    const p = c.samples[i]!, t = c.tangents[i]!, r = c.rights[i]!, half = c.widths[i]! / 2
    for (const s of [-1, 1]) m.box(1.2, 1.2, (c.length / c.count) * 4.2, p.x + r.x * (half - 1) * s, p.y - 0.9, p.z + r.z * (half - 1) * s, 0x5a3a20, Math.atan2(t.x, t.z))
  }
  place(k, m, surface('wood'))
}

/** Beach things at toy scale: a giant bucket and spade, starfish, shells and a beach ball, all well off the road. */
function beachThings(k: BuildKit): void {
  const { world: w, d, root } = k
  const free = (x: number, z: number, r: number): boolean => d.roadGap(x, z) > r
  // the bucket the towers were made with, lying on its side
  if (free(-330, 10, 70)) {
    const b = new Mesher()
    b.add(new THREE.CylinderGeometry(34, 26, 60, 32, 1, true), trs(0, 0, 0), 0x2a7ae8)
    b.add(new THREE.CircleGeometry(26, 32), trs(0, -30, 0, 0, 1, Math.PI / 2), 0x2a7ae8)
    b.add(new THREE.TorusGeometry(34, 1.6, 8, 32), trs(0, 30, 0, 0, 1, Math.PI / 2), 0x1a5ac8)
    b.add(new THREE.TorusGeometry(40, 1.2, 8, 32, Math.PI), trs(0, 20, 0, 0, 1, 0, 0), 0xe8e8e8)
    const bm = place(k, b, surface('paint', { rough: 0.35, double: true }))
    bm.position.set(-330, 28, 10)
    bm.rotation.set(0, 0.6, Math.PI / 2)
    w.addPost(-330, 10, 36, 60)
  }
  // the spade, stuck in the sand
  if (free(330, -160, 40)) {
    const s = new Mesher()
    s.box(26, 34, 2.4, 0, 17, 0, 0xe8c020)
    s.add(new THREE.CylinderGeometry(2.2, 2.2, 60, 10), trs(0, 64, 0), 0xe84a2a)
    s.box(16, 4, 4, 0, 96, 0, 0xe84a2a)
    const sm = place(k, s, surface('paint', { rough: 0.4 }))
    sm.position.set(330, -6, -160)
    sm.rotation.set(0.25, 0.8, 0.1)
    w.addPost(330, -160, 14, 60)
  }
  // a beach ball
  if (free(-470, -120, 40)) {
    const g = new THREE.SphereGeometry(18, 32, 20)
    const col: number[] = []
    const p = g.getAttribute('position')
    const pal = [[0.95, 0.2, 0.2], [1, 1, 1], [0.2, 0.45, 0.95], [1, 0.85, 0.2], [1, 1, 1], [0.2, 0.75, 0.35]]
    for (let q = 0; q < p.count; q++) { const a = Math.atan2(p.getZ(q), p.getX(q)); const seg = Math.floor(((a + Math.PI) / (Math.PI * 2)) * 6) % 6; col.push(...pal[seg]!) }
    g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3))
    const ball = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.3 }))
    ball.position.set(-470, w.terrainAt(-470, -120) + 17, -120)
    ball.castShadow = true
    root.add(ball)
    w.addPost(-470, -120, 18, 34)
  }
  // starfish and shells scattered on the sand
  const star = new THREE.Shape()
  for (let q = 0; q <= 10; q++) { const a = (q / 10) * Math.PI * 2, r = q % 2 ? 1.4 : 4; q ? star.lineTo(Math.cos(a) * r, Math.sin(a) * r) : star.moveTo(r, 0) }
  const starGeo = new THREE.ExtrudeGeometry(star, { depth: 0.1, bevelEnabled: true, bevelSize: 0.7, bevelThickness: 0.5, bevelSegments: 4, curveSegments: 4 }).rotateX(-Math.PI / 2)
  const stars: THREE.Matrix4[] = [], scols: THREE.Color[] = []
  for (const s of d.spots(40, 6, 60, { clear: 6 })) { const q = 0.35 + d.rand() * 0.3; stars.push(trs(s.x, s.y + 0.1, s.z, d.rand() * 6, new THREE.Vector3(q, q * 0.55, q))); scols.push(new THREE.Color([0xe86a3a, 0xf08a5a, 0xd8503a][stars.length % 3]!)) }
  if (stars.length) d.instanced(starGeo, new THREE.MeshStandardMaterial({ roughness: 0.6 }), stars, true, scols)
  // a scallop: a shallow ribbed fan, lying flat
  const shell = new THREE.CylinderGeometry(0.2, 2.2, 0.5, 14, 1, false, -Math.PI * 0.55, Math.PI * 1.1)
  const sh: THREE.Matrix4[] = []
  for (const s of d.spots(60, 4, 70, { clear: 4 })) sh.push(trs(s.x, s.y + 0.1, s.z, d.rand() * 6, 0.35 + d.rand() * 0.3))
  if (sh.length) d.instanced(shell, new THREE.MeshStandardMaterial({ color: 0xf2ddd0, roughness: 0.45, flatShading: true }), sh)
}

/**
 * The tide and the waves. The sea's surface rises a little each lap. Every
 * few seconds a wave runs up the beach (a sheet of water with a foam edge,
 * following the sand), shoving inland anything it catches, then draws back
 * out. Returns true at the moment each wave reaches its highest.
 */
function waves(k: BuildKit): (f: FrameInfo, stage: number) => boolean {
  const { world: w, root } = k
  const X0 = -760, X1 = 760, Z0 = 120, Z1 = 420, NX = 120, NZ = 40
  const g = new THREE.PlaneGeometry(X1 - X0, Z1 - Z0, NX, NZ).rotateX(-Math.PI / 2)
  const p = g.getAttribute('position') as THREE.BufferAttribute
  for (let q = 0; q < p.count; q++) {
    const x = p.getX(q) + (X0 + X1) / 2, z = p.getZ(q) + (Z0 + Z1) / 2
    p.setXYZ(q, x, Math.max(w.terrainAt(x, z), -0.5) + 0.1, z)
  }
  g.computeVertexNormals()
  const uniforms = { uFront: { value: 400 }, uTime: { value: 0 } }
  const mat = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, uniforms,
    vertexShader: 'varying vec3 vP; void main(){ vP = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: `uniform float uFront; uniform float uTime; varying vec3 vP;
      void main(){
        float edge = uFront + sin(vP.x * 0.045 + uTime * 0.7) * 6.0 + sin(vP.x * 0.13 - uTime) * 2.5;
        float d = vP.z - edge;
        if (d < 0.0) discard;
        float foam = 1.0 - smoothstep(0.0, 6.0, d);
        float lace = smoothstep(0.55, 0.95, (sin(vP.x * 0.31 + uTime * 1.1) * sin(vP.z * 0.47 - uTime * 0.8 + vP.x * 0.05)) * 0.5 + 0.5) * (1.0 - smoothstep(6.0, 22.0, d));
        vec3 sheet = vec3(0.45, 0.82, 0.86);
        vec3 col = mix(sheet, vec3(1.0), max(foam, lace * 0.6));
        float a = mix(0.35, 0.9, foam) * smoothstep(0.0, 1.5, d + 1.5);
        gl_FragColor = vec4(col, a);
      }`,
  })
  const sheet = new THREE.Mesh(g, mat)
  sheet.renderOrder = 2
  sheet.frustumCulled = false
  sheet.userData['keep'] = true
  root.add(sheet)
  // the shove: a long box just behind the foam edge
  const zone: Zone = { x: 0, z: 400, r: 0, hx: (X1 - X0) / 2, hz: 14, cos: 1, sin: 0, y0: -5, y1: 12, vx: 0, vz: 0, on: false }
  w.zones.push(zone)
  const SHORE = 330
  let t = 0, crested = false, tide = 0
  return (f, stage) => {
    // the tide: a little higher each lap
    tide += ((stage * 0.45) - tide) * Math.min(1, f.dt * 0.1)
    if (k.water) k.water.mesh.position.y = tide
    ;(w as { sea: number }).sea = SEA + tide
    const period = stage === 2 ? 9 : stage === 1 ? 12 : 15
    const reach = stage === 2 ? 196 : stage === 1 ? 232 : 262
    t += f.dt
    if (t > period) { t = 0; crested = false }
    // in fast over three seconds, a moment at the top, back out slowly
    const u = t < 3 ? THREE.MathUtils.smootherstep(t, 0, 3) : t < 3.8 ? 1 : 1 - THREE.MathUtils.smoothstep(t, 3.8, 8.5)
    const front = SHORE + (reach - SHORE) * u
    uniforms.uFront.value = front
    uniforms.uTime.value = f.time
    zone.z = front + 12
    zone.on = u > 0.05
    const inRush = t < 3
    zone.vz = inRush ? -9 - stage * 3 : 3
    zone.vx = 0
    let hit = false
    if (!crested && t >= 3) { crested = true; hit = true }
    return hit
  }
}
