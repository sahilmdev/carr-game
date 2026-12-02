import * as THREE from 'three'
import { canvasTexture, softDot, trs } from '../../game/biomes/kit'
import { GLSL_NOISE } from '../art/atmos'
import { Mesher, place, surface } from '../art/arch'
import type { BuildKit, FrameInfo, TrackDef, TrackPoint } from '../types'
import type { Circuit } from '../Circuit'
import type { Zone } from '../World'
import { gantry, glow } from './parts'

/*
 * The Gallery: paintings inside paintings.
 *
 * Lap 1, Gallery One: a classic museum at night. At the fork three gilt
 * frames stand open in the north wall; drive into the one you choose. Each
 * painting is a sealed world, and each drives its own way:
 *   easy (the long way round): the Blue Painting, a soft watercolour lake;
 *   moderate (the middle way): a pen drawing in black and white;
 *   hard (the short way): an ink wash, a black brush-stroke road under a red sun, no walls.
 * Out of the painting and back into the hall, and as you cross the line the
 * view pulls back: Gallery One was itself a painting, hanging on a wall.
 *
 * Lap 2, Gallery Two: the bigger, stranger gallery that painting hung in.
 * Tilted walls, giant frames, a chessboard floor, and three new paintings
 * through the same three frames:
 *   easy: a stained-glass cathedral, coloured glass underfoot and beams of light;
 *   moderate: a starry-night swirl, where the swirls in the paint push you;
 *   hard: pop art, bold colour, comic panels, tight turns.
 *
 * Lap 3: pull back again, into the giant pen's endless white canvas. The two
 * side paintings are painted over; everyone drives the one road while the pen
 * draws it just ahead of the leader, and the finish is the pen's signature.
 *
 * Built as one loop (the moderate way) and two branches (easy round the
 * outside, hard inside), so the three ways nest one inside the other; tall
 * painted walls between them keep each painting sealed from the others.
 */
const SC = 1.8
const P = (x: number, z: number, o?: TrackPoint[3]): TrackPoint => [x * SC, 0.3, z * SC, o]
/** The hall, and the three nested painting regions north of it (inner = hard, middle = moderate, outer = easy). */
const HALL = { x0: -490 * SC, x1: 490 * SC, z0: -130 * SC, z1: 130 * SC, h: 60 }
const INR = { a: 250 * SC, z: 420 * SC }
const MID = { a: 370 * SC, z: 610 * SC }
const OUT = { a: 530 * SC, z: 780 * SC }
type Region = 'hall' | 'inner' | 'middle' | 'outer'
const regionAt = (x: number, z: number): Region => (z <= HALL.z1 ? 'hall' : Math.abs(x) < INR.a && z < INR.z ? 'inner' : Math.abs(x) < MID.a && z < MID.z ? 'middle' : 'outer')
const HALLD = { deck: 'mirror', rail: '' } as const
const PAINT = { deck: 'mirror', rail: 'LR' } as const
const POINTS: TrackPoint[] = [
  // 0: the line, in the hall, heading west
  P(100, -85, { ...HALLD, w: 24 }),
  P(-150, -90, { ...HALLD, items: true }),
  P(-360, -70, { ...HALLD, pad: 0 }),
  P(-330, -10, { ...HALLD }),
  // 4: the fork, under the three open frames
  P(-300, 55, { ...HALLD, w: 22 }),
  // 5: the moderate way, the middle painting
  P(-300, 180, { ...PAINT, w: 20 }),
  P(-330, 330, { ...PAINT }),
  P(-250, 480, { ...PAINT, items: true }),
  P(0, 530, { ...PAINT, pad: 0 }),
  P(250, 480, { ...PAINT }),
  P(330, 330, { ...PAINT, items: true }),
  P(300, 180, { ...PAINT }),
  // 12: back into the hall, where all three ways meet again
  P(300, 55, { ...HALLD, w: 22 }),
  P(330, -20, { ...HALLD }),
  P(290, -80, { ...HALLD, pad: 0 }),
]
const FORK = 4, JOIN = 12
const HARD = { deck: 'mirror', rail: '', w: 14 } as const
const EASY = { deck: 'mirror', rail: 'LR', w: 24 } as const
const BRANCHES = [
  {
    // the short way: tight, narrow, no walls
    name: 'Hard painting', from: FORK, to: JOIN, odds: 0.35,
    points: [
      P(-220, 120, { ...HALLD, w: 14 }),
      P(-180, 200, HARD),
      P(-195, 290, HARD),
      P(-110, 345, { ...HARD, items: true }),
      P(-40, 285, HARD),
      P(40, 300, { ...HARD, pad: 0 }),
      P(110, 350, HARD),
      P(195, 290, HARD),
      P(180, 200, HARD),
      P(220, 120, { ...HALLD, w: 14 }),
    ],
  },
  {
    // the long way round: wide and easy
    name: 'Easy painting', from: FORK, to: JOIN, odds: 0.35,
    points: [
      P(-410, 120, { ...HALLD, w: 22 }),
      P(-430, 240, EASY),
      P(-440, 440, EASY),
      P(-415, 645, { ...EASY, pad: 0 }),
      P(-210, 665, { ...EASY, items: true }),
      P(0, 670, EASY),
      P(210, 665, EASY),
      P(415, 645, { ...EASY, items: true }),
      P(440, 440, EASY),
      P(430, 240, { ...EASY, pad: 0 }),
      P(410, 120, { ...HALLD, w: 22 }),
    ],
  },
]

export const gallery: TrackDef = {
  id: 'gallery',
  biome: 'indoor',
  roadside: { skip: true },
  name: 'The Gallery',
  news: ['YOU WERE IN A PAINTING', 'THE PEN TAKES OVER'],
  ambience: 'city',
  width: 20,
  bank: 1.2,
  shoulder: 4,
  accent: 0xf0c860,
  booms: false,
  rails: 'none',
  sea: -20,
  groundBelow: 1e6,
  farY: -1e6,
  road: { lines: 'plain', grime: 0x4a3a2a, edgeLine: 0xf0d890, wood: 0.85, lift: 0.04 },
  look: {
    tod: 'night', generatedSky: true, noSky: true, top: [0.02, 0.02, 0.05], horizon: [0.1, 0.08, 0.12], mix: 1, stars: 0,
    fog: [0.06, 0.05, 0.08], fogDensity: 0.00012, fogBase: 60, fogFall: 0.01, sunGlow: 0,
    exposure: 1.2, sun: 2.2, hemi: 1.8, bloom: 0.5, headlights: 0.6, env: 0.6,
    grade: [1.1, 1.08, 0.006, 0.006, 0.012, 1.04, 1.0, 0.98, 0.3],
  },
  intro: [
    { a: [-500 * SC, 40, -100 * SC], b: [-200 * SC, 30, -100 * SC], la: [0, 10, 0], lb: [-300 * SC, 10, 60 * SC] },
    { a: [-300 * SC, 60, 100 * SC], b: [-300 * SC, 40, 260 * SC], la: [0, 4, 400 * SC], lb: [0, 6, 530 * SC] },
    { a: [300 * SC, 50, 200 * SC], b: [200 * SC, 40, 60 * SC], la: [0, 1, -80 * SC], lb: [100 * SC, 1, -85 * SC] },
  ],
  points: POINTS,
  branches: BRANCHES,
  ground: () => 0,
  surfaceAt: () => 'concrete',
  async build(k) {
    const { circuit: c } = k
    gantry(k, 'The Gallery', '#f0c860')
    const roads = { hard: c.branches[0]!, easy: c.branches[1]! }
    // (shared with the painted walls between the paintings)
    const L = { lap: LAP }
    LAP.value = 1
    walls(k)
    const ground = groundPlane(k, L)
    const hall = halls(k, L)
    const ribbons = roadLooks(k, roads)
    const outer = outerWorlds(k, L)
    const middle = middleWorlds(k, L)
    const inner = innerWorlds(k, L)
    const canvas = canvasLap(k)
    const reveal = pullBack(k)
    let shown = 0
    k.onFrame((f: FrameInfo) => {
      // what you see follows your own lap; which ways are open follows the leader's
      const me = f.racers.find((o) => o.isPlayer)
      const lap = Math.max(1, me ? me.racer.lap + 1 : f.lap)
      // the last lap is always the pen's canvas (lap 1 Gallery One, then Gallery Two until then)
      const lastLap = (n: number) => f.totalLaps > 1 && n >= f.totalLaps
      const shut = lastLap(f.lap)
      for (const br of [roads.hard, roads.easy]) {
        br.shut = shut
        if (br.join) br.join.odds = shut ? 0 : 0.35
      }
      // crossing into a new lap: the view pulls back, and the next gallery takes over behind it
      // (dev tools can force a look, to check each gallery)
      const look = (globalThis as { __galLook?: number }).__galLook ?? (lastLap(lap) ? 3 : Math.min(2, lap))
      if (look !== shown) {
        if (shown > 0 && look > shown && (globalThis as { __galLook?: number }).__galLook === undefined) reveal.start(look)
        shown = look
      }
      const now = reveal.held() ?? shown
      L.lap.value = now
      ground(f, now)
      hall(f, now)
      ribbons(f, now)
      outer(f, now)
      middle(f, now)
      inner(f, now)
      canvas(f, now)
      reveal.frame(f)
      const reg = regionAt(f.camera.position.x, f.camera.position.z)
      if (now === 3) k.light(1.6, 1.8, 1.2)
      else if (reg === 'hall') k.light(now === 2 ? 1.2 : 1.5, now === 2 ? 1.3 : 1.6, 1.2)
      else k.light(1.2, 1.4, 1.1)
    })
  },
}

/** Every sample of a road that lies in a region (or anywhere, for null). */
function samplesIn(c: Circuit, reg: Region | null): number[] {
  const out: number[] = []
  for (let i = 0; i < c.count; i++) { const p = c.samples[i]!; if (!reg || regionAt(p.x, p.z) === reg) out.push(i) }
  return out
}

/**
 * A strip laid along a road over the given samples: uv.x across (0 to 1),
 * uv.y along in metres / 10, and `aAlong` the sample index (for a pen that
 * draws it as it goes). Breaks wherever the samples skip.
 */
function ribbon(c: Circuit, list: number[], pad = 0.4, lift = 0.05): THREE.BufferGeometry {
  const pos: number[] = [], uv: number[] = [], along: number[] = [], idx: number[] = []
  const v = new THREE.Vector3()
  let run = 0
  list.forEach((i, n) => {
    const half = c.widths[i]! / 2 + pad
    if (n > 0) run += c.samples[i]!.distanceTo(c.samples[list[n - 1]!]!)
    c.at(i, -half, lift, v); pos.push(v.x, v.y, v.z)
    c.at(i, half, lift, v); pos.push(v.x, v.y, v.z)
    uv.push(0, run / 10, 1, run / 10)
    along.push(i, i)
    const prev = list[n - 1]
    if (n > 0 && prev !== undefined && (prev === i - 1 || (c.closed && prev === c.count - 1 && i === 0))) { const o = (n - 1) * 2; idx.push(o, o + 2, o + 1, o + 1, o + 2, o + 3) }
  })
  const g = new THREE.BufferGeometry()
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3))
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2))
  g.setAttribute('aAlong', new THREE.Float32BufferAttribute(along, 1))
  g.setIndex(idx)
  return g
}

const keep = <T extends THREE.Object3D>(k: BuildKit, o: T): T => { o.userData['keep'] = true; k.root.add(o); return o }

/** Random spots in a region, at least `gap` metres from any road. */
function scatter(k: BuildKit, reg: Region, n: number, gap: number): THREE.Vector3[] {
  const out: THREE.Vector3[] = []
  for (let t = 0; t < n * 40 && out.length < n; t++) {
    const x = (Math.random() * 2 - 1) * OUT.a, z = HALL.z1 + Math.random() * (OUT.z - HALL.z1)
    if (regionAt(x, z) !== reg || k.d.roadGap(x, z) < gap) continue
    // not hard against the walls between the paintings
    if (reg !== 'outer' && Math.min(Math.abs(Math.abs(x) - (reg === 'inner' ? INR.a : MID.a)), Math.abs(z - (reg === 'inner' ? INR.z : MID.z))) < 12) continue
    out.push(new THREE.Vector3(x, 0, z))
  }
  return out
}

/** Show the one group that belongs to this lap's look. */
const pick = (groups: Record<number, THREE.Object3D>, look: number): void => { for (const [n, g] of Object.entries(groups)) g.visible = +n === look }

/**
 * The walls: the hall's own (solid, with an open gilt frame wherever a road
 * goes through), and the tall painted walls that keep the three paintings
 * sealed from each other. Each painted wall shows the world on its own side.
 */
function walls(k: BuildKit): void {
  const { circuit: c, world: w } = k
  const H = HALL
  // doorways: wherever any road crosses the hall's edge
  const doors: { x: number; z: number }[] = []
  for (const r of c.all) for (let i = 1; i < r.count; i++) {
    const a = r.samples[i - 1]!, b = r.samples[i]!
    if ((a.z <= H.z1) === (b.z <= H.z1)) continue
    if (doors.some((d) => Math.hypot(d.x - b.x, d.z - b.z) < 30)) continue
    doors.push({ x: (a.x + b.x) / 2, z: H.z1 })
  }
  ;(k as BuildKit & { doors?: typeof doors }).doors = doors
  const wall = new Mesher()
  const seg = (x0: number, z0: number, x1: number, z1: number, cuts: number[]): void => {
    const len = Math.hypot(x1 - x0, z1 - z0), dx = (x1 - x0) / len, dz = (z1 - z0) / len, yaw = Math.atan2(dx, dz)
    let at = 0
    for (const cut of [...cuts.sort((p, q) => p - q), len + 26]) {
      const a = at, b = Math.min(len, cut - 26)
      if (b > a) {
        const mid = (a + b) / 2, x = x0 + dx * mid, z = z0 + dz * mid
        wall.box(4, H.h, b - a, x, H.h / 2, z, 0xffffff, yaw)
        w.addBox(x, z, 2, (b - a) / 2, yaw)
      }
      at = cut + 26
    }
  }
  seg(H.x0, H.z1, H.x1, H.z1, doors.map((d) => d.x - H.x0))
  seg(H.x1, H.z1, H.x1, H.z0, [])
  seg(H.x1, H.z0, H.x0, H.z0, [])
  seg(H.x0, H.z0, H.x0, H.z1, [])
  const hallWall = new THREE.Mesh(wall.build(), new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.75 }))
  hallWall.name = 'hall-walls'
  keep(k, hallWall)
  // the painted walls between the paintings, and round the outside of the last
  for (const [a, top, front, back] of [[INR.a, INR.z, 'inner', 'middle'], [MID.a, MID.z, 'middle', 'outer'], [OUT.a, OUT.z, 'outer', 'outer']] as const) {
    const pts: [number, number][] = [[-a, H.z1], [-a, top], [a, top], [a, H.z1]]
    for (let q = 0; q < 3; q++) {
      const [x0, z0] = pts[q]!, [x1, z1] = pts[q + 1]!
      const len = Math.hypot(x1 - x0, z1 - z0), mx = (x0 + x1) / 2, mz = (z0 + z1) / 2
      const pl = new THREE.Mesh(new THREE.PlaneGeometry(len, 140), backdrop(front, back))
      pl.position.set(mx, 70 - 2, mz)
      // facing in, towards the painting it closes
      pl.lookAt(0, 68, (H.z1 + top) / 2)
      if (q === 1) pl.lookAt(mx, 68, H.z1)
      keep(k, pl)
      for (let s = 0; s < len; s += 20) {
        const u = (s + 10) / len
        w.addBox(x0 + (x1 - x0) * u, z0 + (z1 - z0) * u, 1.5, 10.5, Math.atan2(x1 - x0, z1 - z0))
      }
    }
  }
}

/** Each world's colours on a painted wall: [lap 1 low, lap 1 high, lap 2 low, lap 2 high]. */
const WALLCOL: Record<Exclude<Region, 'hall'>, number[][]> = {
  inner: [[0.86, 0.83, 0.75], [0.95, 0.93, 0.86], [1.0, 0.85, 0.1], [0.1, 0.75, 0.95]],
  middle: [[0.92, 0.91, 0.87], [0.97, 0.96, 0.93], [0.05, 0.12, 0.3], [0.12, 0.3, 0.7]],
  outer: [[0.4, 0.58, 0.82], [0.72, 0.84, 0.96], [0.05, 0.05, 0.12], [0.15, 0.1, 0.3]],
}
const LAP = { value: 1 }
function backdrop(front: Exclude<Region, 'hall'>, back: Exclude<Region, 'hall'>): THREE.ShaderMaterial {
  const v = (a: number[]) => new THREE.Vector3(a[0], a[1], a[2])
  const f = WALLCOL[front], b = WALLCOL[back]
  return new THREE.ShaderMaterial({
    side: THREE.DoubleSide, fog: false,
    uniforms: { uLap: LAP, uF: { value: f.map(v) }, uB: { value: b.map(v) }, uFi: { value: ['inner', 'middle', 'outer'].indexOf(front) }, uBi: { value: ['inner', 'middle', 'outer'].indexOf(back) } },
    vertexShader: 'varying vec2 vUv; varying vec3 vW; void main(){ vUv = uv; vec4 w = modelMatrix * vec4(position, 1.0); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }',
    fragmentShader: `uniform float uLap; uniform vec3 uF[4]; uniform vec3 uB[4]; uniform float uFi; uniform float uBi; varying vec2 vUv; varying vec3 vW; ${GLSL_NOISE}
      void main(){
        bool fr = gl_FrontFacing;
        float w = fr ? uFi : uBi;
        float l2 = step(1.5, uLap);
        vec3 lo = fr ? mix(uF[0], uF[2], l2) : mix(uB[0], uB[2], l2);
        vec3 hi = fr ? mix(uF[1], uF[3], l2) : mix(uB[1], uB[3], l2);
        float y = vUv.y;
        vec3 c = mix(lo, hi, smoothstep(0.0, 0.9, y));
        float along = (vW.x + vW.z) * 0.004;
        float n = aFbm(vec2(along * 3.0, y * 2.0));
        // a painted horizon along the bottom: hills, mountains or a skyline, by world
        float ridge = 0.12 + 0.18 * aFbm(vec2(along * 4.0, 1.7 + w));
        float land = step(y, ridge);
        if (uLap < 1.5) {
          // ink and watercolour: soft grey or green-blue washes
          vec3 wash = w < 0.5 ? vec3(0.3, 0.3, 0.32) : w < 1.5 ? vec3(0.15, 0.15, 0.18) : vec3(0.12, 0.28, 0.58);
          c = mix(c, wash, land * (0.55 + 0.3 * n));
          if (w > 1.5) c = mix(c, vec3(0.85, 0.9, 0.98), smoothstep(0.6, 0.8, n) * 0.4 * (1.0 - land));
        } else {
          vec3 band = w < 0.5 ? vec3(0.95, 0.15, 0.35) : w < 1.5 ? vec3(0.02, 0.15, 0.1) : vec3(0.1, 0.06, 0.16);
          c = mix(c, band, land);
          if (w < 0.5) { vec2 g = fract(vec2(along * 60.0, y * 30.0)) - 0.5; c = mix(c, vec3(0.05), step(length(g), 0.18) * 0.35 * (1.0 - land)); }
          if (w > 1.5) { vec2 cell = floor(vec2(along * 18.0, y * 10.0)); float h = aHash(cell); c += vec3(h, fract(h * 7.0), fract(h * 13.0)) * 0.35 * step(0.55, h) * (1.0 - land) * step(0.3, y); }
          if (w > 0.5 && w < 1.5) c += vec3(0.9, 0.8, 0.3) * pow(0.5 + 0.5 * sin(n * 20.0 + y * 8.0), 8.0) * 0.3 * (1.0 - land);
        }
        if (uLap > 2.5) c = vec3(0.97, 0.96, 0.93) - smoothstep(0.97, 1.0, sin(y * 300.0)) * 0.05;
        gl_FragColor = vec4(c, 1.0);
      }`,
  })
}

/** One floor under everything, painted per region and per lap. */
function groundPlane(k: BuildKit, L: { lap: { value: number } }): (f: FrameInfo, look: number) => void {
  const g = new THREE.PlaneGeometry(OUT.a * 2 + 400, OUT.z - HALL.z0 + 400).rotateX(-Math.PI / 2)
  const m = new THREE.Mesh(g, new THREE.ShaderMaterial({
    fog: false,
    uniforms: { uLap: L.lap, uT: { value: 0 } },
    vertexShader: 'varying vec3 vW; void main(){ vec4 w = modelMatrix * vec4(position, 1.0); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }',
    fragmentShader: `uniform float uLap; uniform float uT; varying vec3 vW; ${GLSL_NOISE}
      int region(vec2 p){
        if (p.y <= ${HALL.z1.toFixed(1)}) return 0;
        if (abs(p.x) < ${INR.a.toFixed(1)} && p.y < ${INR.z.toFixed(1)}) return 1;
        if (abs(p.x) < ${MID.a.toFixed(1)} && p.y < ${MID.z.toFixed(1)}) return 2;
        return 3;
      }
      void main(){
        vec2 p = vW.xz;
        int r = region(p);
        vec3 c;
        float n = aFbm(p * 0.02);
        if (uLap > 2.5) {
          // the pen's canvas: white, the faint weave of the cloth
          c = vec3(0.96, 0.95, 0.92) - (aNoise(p * 1.3) - 0.5) * 0.03 - smoothstep(0.92, 1.0, abs(sin(p.x * 0.8))) * 0.015;
        } else if (r == 0) {
          if (uLap < 1.5) {
            // dark marble, gold seams
            c = vec3(0.16, 0.14, 0.13) + smoothstep(0.62, 0.7, aFbm(p * 0.05 + aFbm(p * 0.02) * 2.0)) * vec3(0.35, 0.3, 0.25);
            vec2 g = abs(fract(p / 24.0) - 0.5);
            c = mix(c, vec3(0.55, 0.42, 0.18), smoothstep(0.485, 0.495, max(g.x, g.y)));
          } else {
            // a chessboard, three metres a square
            vec2 q = floor(p / 6.0);
            c = mod(q.x + q.y, 2.0) < 1.0 ? vec3(0.9, 0.88, 0.84) : vec3(0.05, 0.05, 0.07);
          }
        } else if (r == 1) {
          if (uLap < 1.5) c = vec3(0.9, 0.87, 0.78) - smoothstep(0.55, 0.8, n) * vec3(0.25, 0.25, 0.22);
          else { vec2 g = fract(p / 3.0) - 0.5; c = mix(vec3(1.0, 0.86, 0.1), vec3(0.95, 0.25, 0.3), step(length(g), 0.22)); }
        } else if (r == 2) {
          if (uLap < 1.5) c = vec3(0.95, 0.94, 0.9) - smoothstep(0.96, 1.0, abs(sin(p.y * 0.4))) * vec3(0.2, 0.12, 0.0) - (aNoise(p * 2.0) - 0.5) * 0.03;
          else { float s = sin(aFbm(p * 0.03 + vec2(uT * 0.02, 0.0)) * 18.0 + p.x * 0.02); c = mix(vec3(0.05, 0.18, 0.14), vec3(0.1, 0.3, 0.45), 0.5 + 0.5 * s); }
        } else {
          if (uLap < 1.5) { c = mix(vec3(0.16, 0.36, 0.66), vec3(0.3, 0.55, 0.78), smoothstep(0.35, 0.75, n)); c = mix(c, vec3(0.55, 0.72, 0.9), smoothstep(0.7, 0.85, aFbm(p * 0.05 + 4.0)) * 0.5); }
          else { c = vec3(0.12, 0.11, 0.13) + aNoise(p * 0.5) * 0.05; vec2 cell = floor(p / 14.0); float h = aHash(cell); c += vec3(h, fract(h * 5.0), fract(h * 9.0)) * 0.25 * step(0.6, aFbm(p * 0.01 + 3.0)); }
        }
        gl_FragColor = vec4(c, 1.0);
      }`,
  }))
  m.position.set(0, 0.02, (OUT.z + HALL.z0) / 2)
  keep(k, m)
  const U = (m.material as THREE.ShaderMaterial).uniforms
  return (f) => { U['uT']!.value = f.time }
}

/**
 * The hall, three ways. Gallery One: red damask walls, gilt frames, columns,
 * paintings, marble statues. Gallery Two: the same room grown strange, walls
 * leaning in and out, building-sized frames tilted on the wall. The canvas:
 * all of it white, only pencil lines left.
 */
function halls(k: BuildKit, L: { lap: { value: number } }): (f: FrameInfo, look: number) => void {
  const H = HALL
  const doors = (k as BuildKit & { doors?: { x: number; z: number }[] }).doors ?? []
  const one = keep(k, new THREE.Group()), two = keep(k, new THREE.Group()), three = keep(k, new THREE.Group())
  const add = (g: THREE.Group, o: THREE.Object3D) => { o.userData['keep'] = true; g.add(o) }
  const hallWall = k.root.getObjectByName('hall-walls') as THREE.Mesh
  const wallMat = hallWall.material as THREE.MeshStandardMaterial
  // ceilings
  const ceil = new THREE.Mesh(new THREE.BoxGeometry(H.x1 - H.x0, 3, H.z1 - H.z0), new THREE.MeshStandardMaterial({ color: 0x1a1418, roughness: 0.9 }))
  ceil.position.set((H.x0 + H.x1) / 2, H.h + 1.5, (H.z0 + H.z1) / 2)
  add(one, ceil)
  const ceil2 = ceil.clone(); ceil2.material = new THREE.MeshStandardMaterial({ color: 0x14202a, roughness: 0.9 }); add(two, ceil2)
  // ── Gallery One
  const gold = new Mesher(), cols = new Mesher()
  for (const d of doors) {
    for (const sd of [-1, 1]) gold.box(4, 40, 4, d.x + sd * 26, 20, d.z - 2, 0xd8a840)
    gold.box(56, 5, 4, d.x, 40, d.z - 2, 0xd8a840)
    gold.box(60, 3, 5, d.x, 43, d.z - 2, 0xf0c860)
  }
  for (let x = H.x0 + 40; x < H.x1 - 30; x += 64) for (const z of [H.z0 + 4, H.z1 - 4]) {
    if (z > 0 && doors.some((d) => Math.abs(d.x - x) < 40)) continue
    cols.post(2.6, 3, H.h - 4, x, 0, z, 0xe8e0d0, 16)
  }
  add(one, place(k, gold, surface('metal', { rough: 0.3, metal: 0.95 }), false))
  add(one, place(k, cols, surface('stone', { rough: 0.3 }), false))
  const pal = [['#1a3a8a', '#f0c040'], ['#8a2a3a', '#f0e0c0'], ['#2a6a4a', '#e8d070'], ['#3a2a6a', '#ff9a6a'], ['#c87a3a', '#2a3a6a'], ['#e8e0d0', '#1a1a1a']]
  const art = pal.map((p) => new THREE.MeshBasicMaterial({ map: canvasTexture(256, 192, (g2, W, Hh) => {
    g2.fillStyle = p[0]!; g2.fillRect(0, 0, W, Hh)
    for (let q = 0; q < 40; q++) { g2.strokeStyle = q % 2 ? p[1]! : 'rgba(255,255,255,0.3)'; g2.lineWidth = 2 + Math.random() * 6; g2.beginPath(); g2.arc(Math.random() * W, Math.random() * Hh, 8 + Math.random() * 50, Math.random() * 6, Math.random() * 6); g2.stroke() }
  }), color: new THREE.Color(0.95, 0.9, 0.85) }))
  const lampMat = glow(3, 2.2, 1.2)
  let n = 0
  for (let x = H.x0 + 70; x < H.x1 - 50; x += 90) {
    const pic = new THREE.Mesh(new THREE.PlaneGeometry(30, 22), art[n++ % art.length]!)
    pic.position.set(x, 22, H.z0 + 2.3)
    add(one, pic)
    const fr = new THREE.Mesh(new THREE.BoxGeometry(34, 26, 1), new THREE.MeshStandardMaterial({ color: 0xc89a3a, metalness: 0.9, roughness: 0.3 }))
    fr.position.set(x, 22, H.z0 + 1.6)
    add(one, fr)
    for (const sd of [-1, 1]) { const l = new THREE.Mesh(new THREE.SphereGeometry(0.9, 10, 8), lampMat); l.position.set(x + sd * 19, 30, H.z0 + 3); add(one, l) }
  }
  const stat = new Mesher()
  for (let q = 0; q < 60; q++) {
    const x = H.x0 + 30 + Math.random() * (H.x1 - H.x0 - 60), z = H.z0 + 20 + Math.random() * (H.z1 - H.z0 - 40)
    if (k.d.roadGap(x, z) < 16) continue
    stat.box(7, 3, 7, x, 1.5, z, 0xe8e2d8)
    stat.post(1.8, 2.6, 7, x, 3, z, 0xf4f0e8, 10)
    stat.add(new THREE.SphereGeometry(2, 14, 10), trs(x, 12, z), 0xf4f0e8)
  }
  add(one, place(k, stat, surface('stone', { rough: 0.25 }), false))
  // ── Gallery Two: frames the size of buildings, hung crooked; walls that lean
  const big = new Mesher()
  for (let x = H.x0 + 90; x < H.x1 - 60; x += 170) {
    const tilt = (Math.random() - 0.5) * 0.5
    for (const [w2, h2, yy] of [[120, 4, 50], [120, 4, 6]] as const) big.box(w2, h2, 3, x, yy, H.z0 + 4, 0xe8b040, 0, 0, tilt)
    for (const sd of [-1, 1]) big.box(4, 48, 3, x + sd * 58, 28, H.z0 + 4, 0xe8b040, 0, 0, tilt)
  }
  add(two, place(k, big, surface('metal', { rough: 0.25, metal: 0.95 }), false))
  const strange = [0, 1, 2, 3, 4].map((s) => new THREE.MeshBasicMaterial({ map: canvasTexture(256, 160, (g2, W, Hh) => {
    const bg = ['#14304a', '#4a1430', '#203a14', '#3a2a10', '#101030'][s]!
    g2.fillStyle = bg; g2.fillRect(0, 0, W, Hh)
    // a painting of a gallery, of a gallery: frames inside frames
    for (let q = 0; q < 6; q++) { const m2 = q * 14; g2.strokeStyle = q % 2 ? '#e8b040' : '#f4e8d0'; g2.lineWidth = 4; g2.strokeRect(m2 + 10, m2 * 0.6 + 8, W - 2 * m2 - 20, Hh - 1.2 * m2 - 16) }
  }) }))
  n = 0
  for (let x = H.x0 + 90; x < H.x1 - 60; x += 170) {
    const pic = new THREE.Mesh(new THREE.PlaneGeometry(112, 40), strange[n++ % strange.length]!)
    pic.position.set(x, 28, H.z0 + 2.4)
    pic.rotation.z = (Math.random() - 0.5) * 0.3
    add(two, pic)
  }
  // the leaning walls: panels standing inside the real ones, tipped in and out
  const lean = new Mesher()
  for (let x = H.x0 + 30; x < H.x1 - 20; x += 60) {
    const zz = H.z0 + 9, t = (Math.random() - 0.5) * 0.3
    lean.box(56, H.h * 0.9, 2, x, H.h * 0.45, zz, Math.random() < 0.5 ? 0x2a4a5a : 0x4a2a5a, 0, t, 0)
  }
  for (const xx of [H.x0 + 9, H.x1 - 9]) for (let z = H.z0 + 30; z < H.z1 - 20; z += 60) lean.box(2, H.h * 0.9, 56, xx, H.h * 0.45, z, 0x2a4a5a, 0, 0, (Math.random() - 0.5) * 0.3)
  add(two, place(k, lean, surface('plaster', { rough: 0.7 }), false))
  // floating frames up under the ceiling
  for (let q = 0; q < 14; q++) {
    const f2 = new THREE.LineSegments(new THREE.EdgesGeometry(new THREE.BoxGeometry(30, 20, 1)), new THREE.LineBasicMaterial({ color: new THREE.Color(2.2, 1.7, 0.6), toneMapped: false }))
    f2.position.set(H.x0 + 60 + Math.random() * (H.x1 - H.x0 - 120), 42 + Math.random() * 12, H.z0 + 40 + Math.random() * (H.z1 - H.z0 - 80))
    f2.rotation.set(Math.random(), Math.random() * 6, Math.random())
    add(two, f2)
  }
  // ── the canvas: pencil lines where the hall was
  const sketch = new THREE.LineSegments(new THREE.EdgesGeometry(hallWall.geometry, 30), new THREE.LineBasicMaterial({ color: 0x6a6a70 }))
  add(three, sketch)
  let prev = -1
  return (f, look) => {
    pick({ 1: one, 2: two, 3: three }, look)
    if (look !== prev) {
      prev = look
      wallMat.color.set(look === 1 ? 0x8a2a2a : look === 2 ? 0x2a5a6a : 0xf4f2ec)
      // lit from within, so the walls read in the dim hall (and from inside the paintings)
      wallMat.emissive.set(look === 1 ? 0x3a1010 : look === 2 ? 0x0e2a32 : 0xd8d6d0)
    }
    void f; void L
  }
}

const tiled = (t: THREE.Texture, y: number): THREE.Texture => { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(1, y); t.anisotropy = 8; return t }
const flat = (map: THREE.Texture, glowBy = 1): THREE.MeshBasicMaterial => new THREE.MeshBasicMaterial({ map, side: THREE.DoubleSide, fog: false, color: new THREE.Color(glowBy, glowBy, glowBy), toneMapped: glowBy <= 1 })

/**
 * The roads, painted per world and per lap. The track's own road isn't drawn
 * anywhere here (it's a 'mirror' deck): every stretch is a strip painted the
 * way its world is painted.
 */
function roadLooks(k: BuildKit, roads: { hard: Circuit; easy: Circuit }): (f: FrameInfo, look: number) => void {
  const c = k.circuit
  const groups: Record<number, THREE.Group> = { 1: keep(k, new THREE.Group()), 2: keep(k, new THREE.Group()) }
  const lay = (lap: 1 | 2, road: Circuit, reg: Region, mat: THREE.Material) => {
    const m = new THREE.Mesh(ribbon(road, samplesIn(road, reg)), mat)
    m.userData['keep'] = true
    m.frustumCulled = false
    groups[lap]!.add(m)
  }
  // the hall: a parquet runner with gilt edges; then a chessboard runner
  const parquet = tiled(canvasTexture(256, 512, (g, W, H) => {
    g.fillStyle = '#6a4424'; g.fillRect(0, 0, W, H)
    for (let y = 0; y < H; y += 32) for (let x = 12; x < W - 12; x += 58) { g.fillStyle = ['#7a5030', '#5e3c20', '#86603a'][(x + y) % 3]!; g.fillRect(x + ((y / 32) % 2) * 29, y + 1, 56, 30) }
    g.fillStyle = '#e0b048'; g.fillRect(0, 0, 10, H); g.fillRect(W - 10, 0, 10, H)
  }), 0.5)
  const chess = tiled(canvasTexture(256, 256, (g, W, H) => {
    for (let y = 0; y < 4; y++) for (let x = 0; x < 4; x++) { g.fillStyle = (x + y) % 2 ? '#101014' : '#ece8e0'; g.fillRect(x * W / 4, y * H / 4, W / 4, H / 4) }
    g.fillStyle = '#e8b040'; g.fillRect(0, 0, 8, H); g.fillRect(W - 8, 0, 8, H)
  }), 0.45)
  for (const r of c.all) { lay(1, r, 'hall', flat(parquet)); lay(2, r, 'hall', flat(chess)) }
  // hard, lap 1: a black brush stroke, dry at its ragged edges
  const brush = tiled(canvasTexture(256, 512, (g, W, H) => {
    g.fillStyle = '#ece6d6'; g.fillRect(0, 0, W, H)
    for (let q = 0; q < 220; q++) { const x = 18 + Math.random() * (W - 36); g.strokeStyle = `rgba(10,10,12,${0.5 + Math.random() * 0.5})`; g.lineWidth = 3 + Math.random() * 10; g.beginPath(); g.moveTo(x, 0); g.lineTo(x + (Math.random() - 0.5) * 6, H); g.stroke() }
    g.fillStyle = 'rgba(236,230,214,0.85)'
    for (let q = 0; q < 50; q++) { g.fillRect(Math.random() * 26, Math.random() * H, 4 + Math.random() * 10, 10 + Math.random() * 40); g.fillRect(W - 26 + Math.random() * 20, Math.random() * H, 4 + Math.random() * 10, 10 + Math.random() * 40) }
  }), 0.3)
  lay(1, roads.hard, 'inner', flat(brush))
  // hard, lap 2: pop art, red with black outlines and white dots
  const pop = tiled(canvasTexture(256, 256, (g, W, H) => {
    g.fillStyle = '#e8283c'; g.fillRect(0, 0, W, H)
    g.fillStyle = 'rgba(255,255,255,0.5)'
    for (let y = 8; y < H; y += 16) for (let x = 8 + ((y / 16) % 2) * 8; x < W; x += 16) { g.beginPath(); g.arc(x, y, 3.2, 0, 6.3); g.fill() }
    g.fillStyle = '#ffe020'; g.fillRect(W / 2 - 6, 30, 12, 70); g.fillRect(W / 2 - 6, 158, 12, 70)
    g.fillStyle = '#000'; g.fillRect(0, 0, 14, H); g.fillRect(W - 14, 0, 14, H)
  }), 0.5)
  lay(2, roads.hard, 'inner', flat(pop))
  // moderate, lap 1: paper with inked edges and a dashed centre line, as a pen draws it
  const pen = tiled(canvasTexture(256, 256, (g, W, H) => {
    g.fillStyle = '#f6f3ea'; g.fillRect(0, 0, W, H)
    g.strokeStyle = 'rgba(30,30,40,0.12)'; g.lineWidth = 2
    for (let q = -H; q < W + H; q += 14) { g.beginPath(); g.moveTo(q, 0); g.lineTo(q + H * 0.6, H); g.stroke() }
    g.fillStyle = '#121218'; g.fillRect(4, 0, 7, H); g.fillRect(W - 11, 0, 7, H); g.fillRect(W / 2 - 3, 20, 6, 90)
  }), 0.5)
  lay(1, c, 'middle', flat(pen))
  // moderate, lap 2: thick paint, blue and gold strokes running along it
  const strokes = tiled(canvasTexture(256, 512, (g, W, H) => {
    g.fillStyle = '#1a3a6a'; g.fillRect(0, 0, W, H)
    for (let q = 0; q < 260; q++) { const x = Math.random() * W, y = Math.random() * H; g.strokeStyle = ['#2a5aa0', '#0e2448', '#e8c040', '#3a74b8', '#f0d870'][q % 5]!; g.globalAlpha = q % 5 >= 2 && q % 5 !== 3 ? 0.55 : 0.8; g.lineWidth = 4 + Math.random() * 6; g.beginPath(); g.moveTo(x, y); g.quadraticCurveTo(x + 12, y + 20, x + 2, y + 44); g.stroke() }
    g.globalAlpha = 1
  }), 0.3)
  lay(2, c, 'middle', flat(strokes))
  // easy, lap 1: wet watercolour in soft blooms
  const wet = tiled(canvasTexture(256, 512, (g, W, H) => {
    g.fillStyle = '#5a8ac8'; g.fillRect(0, 0, W, H)
    for (let q = 0; q < 60; q++) {
      const col = ['150,190,240', '60,110,190', '200,225,250', '90,140,210', '170,200,235'][q % 5]!
      const gr = g.createRadialGradient(0, 0, 0, 0, 0, 40 + Math.random() * 60)
      gr.addColorStop(0, `rgba(${col},0.7)`); gr.addColorStop(1, `rgba(${col},0)`)
      g.save(); g.translate(Math.random() * W, Math.random() * H); g.fillStyle = gr; g.beginPath(); g.arc(0, 0, 100, 0, 6.3); g.fill(); g.restore()
    }
    g.fillStyle = 'rgba(255,255,255,0.8)'; g.fillRect(0, 0, 10, H); g.fillRect(W - 10, 0, 10, H)
  }), 0.25)
  lay(1, roads.easy, 'outer', flat(wet))
  // easy, lap 2: stained glass, lit from beneath
  const glass = tiled(canvasTexture(512, 512, (g, W, H) => {
    g.fillStyle = '#101014'; g.fillRect(0, 0, W, H)
    const cols = ['#e0283c', '#2a5ae8', '#f0c020', '#28b060', '#9a38d8', '#20c0d8']
    for (let y = 0; y < H; y += 64) for (let x = 0; x < W; x += 64) {
      const j = () => (Math.random() - 0.5) * 18
      g.fillStyle = cols[Math.floor(Math.random() * cols.length)]!
      g.beginPath(); g.moveTo(x + 5 + j(), y + 5 + j()); g.lineTo(x + 59 + j(), y + 5 + j()); g.lineTo(x + 59 + j(), y + 59 + j()); g.lineTo(x + 5 + j(), y + 59 + j()); g.closePath(); g.fill()
    }
    g.fillStyle = '#d8b050'; g.fillRect(0, 0, 10, H); g.fillRect(W - 10, 0, 10, H)
  }), 0.3)
  lay(2, roads.easy, 'outer', flat(glass, 1.5))
  return (_f, look) => { groups[1]!.visible = look === 1; groups[2]!.visible = look === 2 }
}

/** An inside-out sky over one region, painted per lap by its shader (uLap 1 or 2). */
function sky(k: BuildKit, frag: string, U: Record<string, { value: unknown }>): THREE.Mesh {
  const m = new THREE.Mesh(new THREE.SphereGeometry(2600, 48, 24), new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, fog: false, uniforms: U,
    vertexShader: 'varying vec3 vD; void main(){ vD = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: `varying vec3 vD; ${GLSL_NOISE} ${frag}`,
  }))
  m.position.set(0, 0, (HALL.z1 + OUT.z) / 2)
  m.renderOrder = -5
  m.frustumCulled = false
  return keep(k, m)
}

/** The easy way: the Blue Painting (a watercolour lake), then a stained-glass cathedral. */
function outerWorlds(k: BuildKit, L: { lap: { value: number } }): (f: FrameInfo, look: number) => void {
  const U = { uLap: L.lap, uT: { value: 0 } }
  const dome = sky(k, `uniform float uLap; uniform float uT;
    void main(){
      vec3 d = vD; vec3 c;
      if (uLap < 1.5) {
        float n = aFbm(d.xz / (abs(d.y) + 0.4) * 1.4 + uT * 0.01);
        // the Blue Painting: deep washes of blue, paler at the horizon, soft blooms of cloud
        c = mix(vec3(0.55, 0.7, 0.88), vec3(0.08, 0.22, 0.55), smoothstep(-0.05, 0.5, d.y));
        c = mix(c, vec3(0.78, 0.86, 0.96), smoothstep(0.55, 0.75, n) * 0.45);
        c += (aNoise(d.xz * 90.0) - 0.5) * 0.04;
      } else {
        // a vault in the dark, ribbed, with rose windows burning in it
        c = vec3(0.02, 0.02, 0.05) + vec3(0.04, 0.03, 0.08) * smoothstep(0.9, 1.0, abs(sin(atan(d.z, d.x) * 8.0)));
        vec2 w = d.xz / (d.y + 0.25);
        vec2 cell = floor(w * 3.0); float h = aHash(cell);
        float pane = step(0.35, h) * smoothstep(0.42, 0.38, length(fract(w * 3.0) - 0.5)) * smoothstep(0.1, 0.5, d.y);
        c += vec3(h, fract(h * 7.3), fract(h * 3.7)) * pane * 1.6;
      }
      gl_FragColor = vec4(c, 1.0);
    }`, U)
  const one = keep(k, new THREE.Group()), two = keep(k, new THREE.Group())
  // lap 1: soft blob trees and lily pads on the lake
  const blobs = new Mesher()
  for (const s of scatter(k, 'outer', 130, 16)) {
    if (Math.random() < 0.55) {
      const r = 6 + Math.random() * 10
      blobs.add(new THREE.SphereGeometry(r, 14, 10), trs(s.x, r * 0.9 + 4, s.z, 0, new THREE.Vector3(1, 0.8, 1)), [0x9ac0ec, 0x5a8ad0, 0xdce8f8, 0x3a6ab8][Math.floor(Math.random() * 4)]!)
      blobs.post(0.6, 0.9, 6, s.x, -0.3, s.z, 0x9a7a8a, 6)
    } else blobs.add(new THREE.CircleGeometry(3 + Math.random() * 3, 14, 0.4, 5.6).rotateX(-Math.PI / 2), trs(s.x, 0.1, s.z), 0x8ac89a)
  }
  const bm = place(k, blobs, new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, opacity: 0.92, fog: false }), false); bm.userData['keep'] = true; one.add(bm)
  // lap 2: pillars rising into the dark, and beams of coloured light falling through it
  const pil = new Mesher()
  const beams: THREE.Mesh[] = []
  const cols = [0xff4050, 0x4070ff, 0xffd030, 0x40e080, 0xb050ff]
  for (const s of scatter(k, 'outer', 40, 22)) {
    pil.post(3.2, 3.6, 90, s.x, 0, s.z, 0x5a5660, 12)
    pil.box(9, 3, 9, s.x, 1.5, s.z, 0x4a4650)
  }
  const pm = place(k, pil, surface('stone', { rough: 0.6 }), false); pm.userData['keep'] = true; two.add(pm)
  for (const s of scatter(k, 'outer', 26, 4)) {
    const col = new THREE.Color(cols[Math.floor(Math.random() * cols.length)]!).multiplyScalar(0.5)
    const m = new THREE.Mesh(new THREE.CylinderGeometry(2, 9, 110, 20, 1, true), new THREE.MeshBasicMaterial({ color: col, transparent: true, opacity: 0.22, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, fog: false }))
    m.position.set(s.x, 55, s.z)
    m.rotation.z = 0.15
    m.userData['keep'] = true
    two.add(m)
    beams.push(m)
    const pool = new THREE.Mesh(new THREE.CircleGeometry(9, 24).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: col.clone().multiplyScalar(1.6), transparent: true, opacity: 0.35, blending: THREE.AdditiveBlending, depthWrite: false, fog: false }))
    pool.position.set(s.x + 8, 0.2, s.z)
    pool.userData['keep'] = true
    two.add(pool)
  }
  return (f, look) => {
    U.uT.value = f.time
    const here = regionAt(f.camera.position.x, f.camera.position.z) === 'outer'
    dome.visible = here && look < 3
    pick({ 1: one, 2: two }, look)
    for (const [q, b] of beams.entries()) (b.material as THREE.MeshBasicMaterial).opacity = 0.16 + 0.08 * Math.sin(f.time * 0.7 + q)
  }
}

/** The moderate way: a pen drawing, then a starry-night swirl whose swirls push you. */
function middleWorlds(k: BuildKit, L: { lap: { value: number } }): (f: FrameInfo, look: number) => void {
  const { circuit: c, world: w } = k
  const U = { uLap: L.lap, uT: { value: 0 } }
  const dome = sky(k, `uniform float uLap; uniform float uT;
    void main(){
      vec3 d = vD; vec3 c;
      if (uLap < 1.5) {
        vec3 paper = vec3(0.95, 0.93, 0.88) - aNoise(d.xz * 40.0) * 0.04;
        float lines = smoothstep(0.96, 1.0, sin(d.y * 140.0)) * 0.08 * smoothstep(-0.1, 0.4, d.y);
        float cl = smoothstep(0.7, 0.72, aFbm(d.xz / (d.y + 0.3) * 2.0)) * smoothstep(0.1, 0.4, d.y);
        c = paper - lines - cl * 0.5;
      } else {
        float h = d.y;
        vec2 p = d.xz / (abs(h) + 0.35) * 2.0;
        vec2 q = vec2(aFbm(p + uT * 0.04), aFbm(p + 5.2 - uT * 0.03));
        float s = aFbm(p + 3.0 * q);
        float band = sin(s * 18.0 + length(p) * 2.0 + uT * 0.4) * 0.5 + 0.5;
        c = mix(vec3(0.03, 0.08, 0.32), vec3(0.12, 0.3, 0.7), s);
        c += vec3(0.9, 0.85, 0.4) * pow(band, 6.0) * 0.45 * smoothstep(0.0, 0.3, h);
        vec3 md = normalize(vec3(0.6, 0.55, -0.6)); float m = max(dot(d, md), 0.0);
        c += vec3(1.6, 1.3, 0.5) * (smoothstep(0.995, 0.997, m) + pow(m, 40.0) * 0.4);
        for (int i = 0; i < 9; i++) {
          vec3 sp = normalize(vec3(sin(float(i) * 2.3), 0.35 + 0.4 * fract(float(i) * 0.37), cos(float(i) * 1.7)));
          float st = max(dot(d, sp), 0.0);
          c += vec3(1.4, 1.3, 0.6) * (smoothstep(0.9985, 0.999, st) + pow(st, 300.0) * 0.6 + pow(st, 60.0) * 0.12);
        }
      }
      gl_FragColor = vec4(c, 1.0);
    }`, U)
  const one = keep(k, new THREE.Group()), two = keep(k, new THREE.Group())
  // lap 1: trees drawn in pen, scribbled crowns on drawn trunks, and pen hills
  const ink = new THREE.LineBasicMaterial({ color: 0x16161c })
  const crown = new THREE.EdgesGeometry(new THREE.IcosahedronGeometry(1, 1)), trunk = new THREE.EdgesGeometry(new THREE.CylinderGeometry(0.15, 0.25, 1, 5))
  const fillMat = new THREE.MeshBasicMaterial({ color: 0xf6f3ea, polygonOffset: true, polygonOffsetFactor: 1, fog: false })
  const fill = new THREE.IcosahedronGeometry(0.98, 1)
  for (const s of scatter(k, 'middle', 90, 15)) {
    const r = 4 + Math.random() * 6, h = 8 + Math.random() * 10
    const cr = new THREE.LineSegments(crown, ink); cr.position.set(s.x, h + r * 0.6, s.z); cr.scale.setScalar(r); one.add(cr)
    const fl = new THREE.Mesh(fill, fillMat); fl.position.copy(cr.position); fl.scale.setScalar(r); one.add(fl)
    const tr = new THREE.LineSegments(trunk, ink); tr.position.set(s.x, h / 2, s.z); tr.scale.set(r, h, r); one.add(tr)
  }
  // lap 2: cypress trees like dark flames
  const cyp = new Mesher()
  for (const s of scatter(k, 'middle', 70, 15)) {
    const h = 18 + Math.random() * 24
    for (let q = 0; q < 6; q++) cyp.add(new THREE.ConeGeometry(3.2 - q * 0.35, h * 0.28, 7), trs(s.x + Math.sin(q * 1.3) * 0.8, q * h * 0.14 + h * 0.12, s.z + Math.cos(q * 1.1) * 0.8, q * 0.7, 1, Math.sin(q) * 0.12), [0x0a2a1a, 0x123a24, 0x1a4a2a][q % 3]!)
  }
  const cm = place(k, cyp, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.85, emissive: 0x101820 }), false); cm.userData['keep'] = true; two.add(cm)
  // the swirls in the paint (lap 2): currents across the road that push you sideways; drift through one and it pays
  const zones: { z: Zone; ring: THREE.Mesh; ph: number }[] = []
  for (let i = 0; i < c.count; i += 60) {
    const p = c.samples[i]!
    if (regionAt(p.x, p.z) !== 'middle') continue
    const zn: Zone = { x: p.x, z: p.z, r: 14, y0: p.y - 2, y1: p.y + 6, swirl: 6, on: false }
    w.zones.push(zn)
    const ring = new THREE.Mesh(new THREE.RingGeometry(10.5, 12, 48, 1, 0, Math.PI * 1.5).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: new THREE.Color(1.6, 1.4, 0.5), transparent: true, opacity: 0.3, depthWrite: false, toneMapped: false, blending: THREE.AdditiveBlending, fog: false }))
    ring.position.set(p.x, p.y + 0.2, p.z)
    ring.userData['keep'] = true
    two.add(ring)
    zones.push({ z: zn, ring, ph: Math.random() * 6 })
  }
  return (f, look) => {
    U.uT.value = f.time
    const here = regionAt(f.camera.position.x, f.camera.position.z) === 'middle'
    dome.visible = here && look < 3
    pick({ 1: one, 2: two }, look)
    for (const zz of zones) {
      zz.z.on = look === 2
      zz.ring.rotation.y = f.time * 1.6 + zz.ph
      if (look !== 2) continue
      for (const o of f.racers) {
        const p = o.racer.car.position
        if (Math.hypot(p.x - zz.z.x, p.z - zz.z.z) < 12 && o.racer.car.drifting && Math.random() < f.dt * 3) o.racer.car.kick(0.3)
      }
    }
  }
}

/** The hard way: an ink wash under a red sun, then pop art. */
function innerWorlds(k: BuildKit, L: { lap: { value: number } }): (f: FrameInfo, look: number) => void {
  const U = { uLap: L.lap, uT: { value: 0 } }
  const dome = sky(k, `uniform float uLap; uniform float uT;
    void main(){
      vec3 d = vD; vec3 c;
      vec2 hz = normalize(d.xz + 1e-4);
      if (uLap < 1.5) {
        // rice paper, washes of grey mountains, and the red sun
        c = vec3(0.94, 0.91, 0.83) - (aNoise(d.xz * 60.0) - 0.5) * 0.03;
        float far = 0.08 + 0.12 * aFbm(hz * 2.0 + 1.0), near = 0.03 + 0.09 * aFbm(hz * 4.0 + 5.0);
        c = mix(c, vec3(0.62, 0.62, 0.62), smoothstep(far + 0.01, far - 0.01, d.y) * 0.7);
        c = mix(c, vec3(0.25, 0.25, 0.27), smoothstep(near + 0.01, near - 0.01, d.y) * 0.85);
        vec3 sd = normalize(vec3(-0.3, 0.35, 0.9));
        c = mix(c, vec3(0.86, 0.12, 0.08), smoothstep(0.9965, 0.997, dot(d, sd)));
      } else {
        // flat bold sky, a field of halftone dots, a starburst
        c = mix(vec3(0.15, 0.75, 0.95), vec3(0.3, 0.85, 1.0), d.y);
        vec2 g = fract(d.xz / (d.y + 0.3) * 14.0) - 0.5;
        c = mix(c, vec3(0.05, 0.4, 0.7), step(length(g), 0.18 + 0.15 * (1.0 - d.y)));
        vec3 bd = normalize(vec3(0.6, 0.4, 0.7)); float b = dot(d, bd);
        float ang = atan(dot(d, normalize(cross(bd, vec3(0.0, 1.0, 0.0)))), dot(d, vec3(0.0, 1.0, 0.0)));
        float star = step(0.93 + 0.03 * step(0.0, sin(ang * 10.0)), b);
        c = mix(c, vec3(1.0, 0.9, 0.1), star);
        c = mix(c, vec3(0.95, 0.2, 0.3), step(0.975, b));
      }
      gl_FragColor = vec4(c, 1.0);
    }`, U)
  const one = keep(k, new THREE.Group()), two = keep(k, new THREE.Group())
  // lap 1: ink bamboo and wash rocks
  const bam = new Mesher()
  for (const s of scatter(k, 'inner', 70, 12)) {
    const n = 3 + Math.floor(Math.random() * 4)
    for (let q = 0; q < n; q++) {
      const x = s.x + (Math.random() - 0.5) * 6, z = s.z + (Math.random() - 0.5) * 6, h = 12 + Math.random() * 14
      bam.post(0.25, 0.3, h, x, 0, z, 0x18181c, 6)
      for (let y = 3; y < h; y += 3.2) bam.box(0.7, 0.25, 0.7, x, y, z, 0x0a0a0c)
      for (let l = 0; l < 3; l++) bam.box(0.3, 0.08, 3.2, x + 1.2, h - l * 2, z, 0x222226, Math.random() * 6, 0, 0.5)
    }
  }
  for (const s of scatter(k, 'inner', 20, 14)) bam.add(new THREE.SphereGeometry(5 + Math.random() * 5, 9, 6), trs(s.x, 1, s.z, Math.random() * 6, new THREE.Vector3(1.4, 0.6, 1)), 0x55555a)
  const bm = place(k, bam, new THREE.MeshBasicMaterial({ vertexColors: true, fog: false }), false); bm.userData['keep'] = true; one.add(bm)
  // lap 2: comic panels on posts, bold words in them, and halftone balls
  const words = ['POW!', 'ZOOM!', 'WHAM!', 'VROOM!', 'BAM!', 'ZAP!']
  const panels = words.map((wd, q) => new THREE.MeshBasicMaterial({ fog: false, side: THREE.DoubleSide, map: canvasTexture(256, 192, (g, W, H) => {
    g.fillStyle = ['#ffe020', '#20c8f0', '#f03c78', '#ff8a20', '#7ae040', '#ffffff'][q]!; g.fillRect(0, 0, W, H)
    g.fillStyle = 'rgba(0,0,0,0.12)'; for (let y = 6; y < H; y += 12) for (let x = 6; x < W; x += 12) { g.beginPath(); g.arc(x, y, 3, 0, 6.3); g.fill() }
    g.fillStyle = '#e82a3c'; g.beginPath(); for (let a = 0; a < 24; a++) { const r = a % 2 ? 50 : 88; g.lineTo(W / 2 + Math.cos(a / 24 * 6.283) * r * 1.3, H / 2 + Math.sin(a / 24 * 6.283) * r * 0.9) } g.fill()
    g.fillStyle = '#fff'; g.strokeStyle = '#000'; g.lineWidth = 8; g.font = 'bold 64px Impact, Arial Black, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'
    g.strokeText(wd, W / 2, H / 2); g.fillText(wd, W / 2, H / 2)
    g.lineWidth = 12; g.strokeRect(0, 0, W, H)
  }) }))
  const posts = new Mesher()
  for (const s of scatter(k, 'inner', 22, 18)) {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(26, 19.5), panels[Math.floor(Math.random() * panels.length)]!)
    m.position.set(s.x, 15, s.z)
    m.lookAt(0, 15, (HALL.z1 + INR.z) / 2)
    m.rotation.z += (Math.random() - 0.5) * 0.3
    m.userData['keep'] = true
    two.add(m)
    posts.post(0.5, 0.5, 6, s.x, 0, s.z, 0x101010, 6)
  }
  for (const s of scatter(k, 'inner', 16, 16)) posts.add(new THREE.SphereGeometry(4 + Math.random() * 4, 18, 12), trs(s.x, 5, s.z), [0xffe020, 0x20c8f0, 0xf03c78][Math.floor(Math.random() * 3)]!)
  const pm = place(k, posts, new THREE.MeshBasicMaterial({ vertexColors: true, fog: false }), false); pm.userData['keep'] = true; two.add(pm)
  return (f, look) => {
    U.uT.value = f.time
    const here = regionAt(f.camera.position.x, f.camera.position.z) === 'inner'
    dome.visible = here && look < 3
    pick({ 1: one, 2: two }, look)
  }
}

/**
 * The last lap: the pen's endless white canvas. The side paintings are painted
 * over; the one road is drawn in pencil just ahead of the leader by a giant
 * pen, and the finish is the pen's signature across the road.
 */
function canvasLap(k: BuildKit): (f: FrameInfo, look: number) => void {
  const c = k.circuit
  const group = keep(k, new THREE.Group())
  const add = (o: THREE.Object3D) => { o.userData['keep'] = true; o.frustumCulled = false; group.add(o) }
  // the canvas all round
  const dome = new THREE.Mesh(new THREE.SphereGeometry(2800, 40, 20), new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, fog: false,
    vertexShader: 'varying vec3 vD; void main(){ vD = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: `varying vec3 vD; ${GLSL_NOISE} void main(){ vec3 d = vD; vec3 c = vec3(0.97, 0.96, 0.93) - (aNoise(d.xz * 80.0) - 0.5) * 0.02 - smoothstep(0.985, 1.0, abs(sin(d.y * 60.0))) * 0.03; gl_FragColor = vec4(c, 1.0); }`,
  }))
  dome.position.set(0, 0, (HALL.z1 + OUT.z) / 2)
  dome.renderOrder = -6
  add(dome)
  // the road, in pencil, drawn up to the pen
  const all: number[] = []
  for (let i = 0; i < c.count; i++) all.push(i)
  const U = { uReach: { value: 0 } }
  const road = new THREE.Mesh(ribbon(c, all, 0.4, 0.07), new THREE.ShaderMaterial({
    uniforms: U, side: THREE.DoubleSide, fog: false,
    vertexShader: 'attribute float aAlong; varying float vA; varying vec2 vUv; void main(){ vA = aAlong; vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: `uniform float uReach; varying float vA; varying vec2 vUv; ${GLSL_NOISE}
      void main(){
        if (vA > uReach) discard;
        float wob = (aNoise(vec2(vUv.y * 3.0, 1.0)) - 0.5) * 0.02;
        float edge = smoothstep(0.035, 0.01, abs(vUv.x - 0.03 - wob)) + smoothstep(0.035, 0.01, abs(vUv.x - 0.97 + wob));
        float shade = step(0.5, fract(vUv.x * 30.0 + vUv.y * 4.0)) * 0.05 * smoothstep(0.05, 0.25, vUv.x) * smoothstep(0.95, 0.75, vUv.x);
        float fresh = smoothstep(uReach - 6.0, uReach, vA);
        vec3 col = vec3(0.96, 0.95, 0.92) - shade;
        col = mix(col, vec3(0.22, 0.22, 0.26), clamp(edge, 0.0, 1.0));
        col = mix(col, vec3(0.05, 0.05, 0.08), fresh * 0.6);
        gl_FragColor = vec4(col, 1.0);
      }`,
  }))
  add(road)
  // the giant pen, drawing it
  const pen = new Mesher()
  pen.add(new THREE.ConeGeometry(2.4, 12, 4), trs(0, 6, 0, Math.PI / 4, 1, Math.PI), 0x15151c)
  pen.add(new THREE.CylinderGeometry(2.6, 2.6, 40, 16), trs(0, 32, 0), 0x22223a)
  pen.add(new THREE.CylinderGeometry(2.75, 2.75, 3, 16), trs(0, 13, 0), 0xd8a840)
  pen.add(new THREE.CylinderGeometry(2.75, 2.75, 2, 16), trs(0, 50, 0), 0xd8a840)
  const penM = new THREE.Mesh(pen.build(), new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.25, metalness: 0.6 }))
  add(penM)
  // the side paintings' frames, painted over in white
  const doors = (k as BuildKit & { doors?: { x: number; z: number }[] }).doors ?? []
  const coverMat = new THREE.MeshBasicMaterial({ fog: false, side: THREE.DoubleSide, map: canvasTexture(128, 128, (g, W, H) => {
    g.fillStyle = '#f6f4ee'; g.fillRect(0, 0, W, H)
    g.strokeStyle = 'rgba(80,80,90,0.35)'; g.lineWidth = 2
    for (let q = -H; q < W; q += 10) { g.beginPath(); g.moveTo(q, H); g.lineTo(q + H, 0); g.stroke() }
  }) })
  for (const d of doors) {
    // the moderate way stays open
    if (Math.abs(Math.abs(d.x) - 300 * SC) < 60) continue
    const m = new THREE.Mesh(new THREE.PlaneGeometry(56, 42), coverMat)
    m.position.set(d.x, 21, d.z + 1)
    add(m)
  }
  // the signature, across the road just before the line
  const sig = canvasTexture(1024, 256, (g, W, H) => {
    g.clearRect(0, 0, W, H)
    g.fillStyle = '#101018'; g.strokeStyle = '#101018'
    g.font = 'italic 700 150px "Brush Script MT", "Segoe Script", cursive'
    g.textAlign = 'center'; g.textBaseline = 'middle'
    g.fillText('Nitro Cosmos', W / 2, H / 2 - 10)
    g.lineWidth = 9; g.lineCap = 'round'
    g.beginPath(); g.moveTo(90, H - 40); g.bezierCurveTo(300, H - 10, 700, H - 70, 960, H - 30); g.stroke()
  })
  const end = c.count - 18, sp = c.samples[end]!, st = c.tangents[end]!
  const SU = { uSign: { value: 0 }, map: { value: sig } }
  const sign = new THREE.Mesh(new THREE.PlaneGeometry(c.widths[end]! + 4, (c.widths[end]! + 4) / 4).rotateX(-Math.PI / 2), new THREE.ShaderMaterial({
    uniforms: SU, transparent: true, depthWrite: false, fog: false, side: THREE.DoubleSide,
    vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: 'uniform float uSign; uniform sampler2D map; varying vec2 vUv; void main(){ if (vUv.x > uSign) discard; vec4 t = texture2D(map, vUv); if (t.a < 0.1) discard; gl_FragColor = vec4(t.rgb, t.a); }',
  }))
  sign.position.set(sp.x, sp.y + 0.12, sp.z)
  // read along the road as you come up to it
  sign.rotation.y = Math.atan2(st.x, st.z) + Math.PI / 2
  add(sign)
  let reach = 0, signT = 0
  return (f, look) => {
    group.visible = look === 3
    if (look !== 3) { reach = 0; signT = 0; return }
    // furthest along on the last lap, on the one road
    let lead = -1
    for (const o of f.racers) {
      const r = o.racer
      if (r.finished) { lead = c.count; break }
      if (r.lap >= Math.max(1, f.totalLaps - 1) && r.path === c) lead = Math.max(lead, r.pi)
    }
    const want = lead < 0 ? 40 : Math.min(c.count + 2, lead + 45)
    reach = Math.max(reach, Math.min(want, reach + f.dt * 120))
    U.uReach.value = reach
    const tipI = Math.min(c.count - 1, Math.max(0, Math.floor(reach)))
    const tip = c.samples[tipI]!
    if (reach < end - 2) {
      penM.position.set(tip.x, tip.y + 1 + Math.sin(f.time * 9) * 0.5, tip.z)
      penM.rotation.set(0.25 * Math.sin(f.time * 3), f.time * 0.5, 0.3)
    } else {
      // at the end, it signs: across the road in one stroke
      signT = Math.min(1, signT + f.dt * 0.7)
      const rt = c.rights[end]!, half = (c.widths[end]! + 4) / 2, lat = -half + signT * half * 2
      penM.position.set(sp.x + rt.x * lat, sp.y + 1 + Math.sin(f.time * 14) * 0.6, sp.z + rt.z * lat)
      penM.rotation.set(0.3, f.time * 0.5, 0.2)
    }
    SU.uSign.value = signT
  }
}

/**
 * Crossing into a new lap: the view pulls back. A frame closes in round the
 * picture and a wall appears all round it: where you were was a painting on
 * that wall (Gallery Two's, or the pen's canvas). Two seconds, while you drive.
 * Returns how to start it, the look to keep showing until it's done, and the per-frame step.
 */
function pullBack(k: BuildKit): { start: (look: number) => void; held: () => number | null; frame: (f: FrameInfo) => void } {
  const DUR = 2.1
  const U = { uHole: { value: new THREE.Vector2(0.5, 0.5) }, uStyle: { value: 2 }, uAlpha: { value: 0 }, uFlash: { value: 0 } }
  const fwd = new THREE.Vector3()
  const m = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.ShaderMaterial({
    uniforms: U, transparent: true, depthTest: false, depthWrite: false, fog: false,
    vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: `uniform vec2 uHole; uniform float uStyle; uniform float uAlpha; uniform float uFlash; varying vec2 vUv; ${GLSL_NOISE}
      void main(){
        vec2 r = abs(vUv - 0.5);
        vec2 q = r / uHole;
        float inside = step(q.x, 1.0) * step(q.y, 1.0);
        vec3 c;
        if (inside > 0.5) {
          if (uFlash <= 0.0) discard;
          gl_FragColor = vec4(vec3(1.0), uFlash);
          return;
        }
        float bw = 0.13;
        bool frame = q.x < 1.0 + bw * uHole.y / uHole.x && q.y < 1.0 + bw;
        if (uStyle < 2.5) {
          if (frame) {
            float k = max(q.x - 1.0, q.y - 1.0) / bw;
            c = mix(vec3(1.0, 0.82, 0.38), vec3(0.55, 0.36, 0.1), abs(sin(k * 9.0))) ;
          } else {
            // Gallery Two's wall: teal damask, a gilt rail, the chessboard floor below
            vec2 p = (vUv - 0.5) / uHole.y * 0.5;
            vec2 g = fract(p * 3.0) - 0.5;
            c = vec3(0.1, 0.24, 0.28) + vec3(0.06, 0.1, 0.1) * smoothstep(0.32, 0.28, length(g * vec2(1.0, 1.6)));
            float floorY = 0.5 - uHole.y * 1.9;
            if (vUv.y < floorY) { vec2 ch = floor(p * 4.0); c = mod(ch.x + ch.y, 2.0) < 1.0 ? vec3(0.9, 0.88, 0.84) : vec3(0.05, 0.05, 0.07); }
            else if (vUv.y < floorY + 0.01) c = vec3(0.85, 0.65, 0.25);
          }
        } else {
          if (frame) c = vec3(0.35, 0.35, 0.4) * (0.6 + 0.4 * step(0.5, fract(max(q.x, q.y) * 40.0)));
          else {
            vec2 p = (vUv - 0.5) / uHole.y;
            c = vec3(0.97, 0.96, 0.93) - (aNoise(p * 30.0) - 0.5) * 0.03 - smoothstep(0.97, 1.0, abs(sin(p.y * 12.0))) * 0.04;
          }
        }
        gl_FragColor = vec4(c, uAlpha);
      }`,
  }))
  m.renderOrder = 9999
  m.frustumCulled = false
  // placed on the very camera drawing the frame (the chase camera moves after the track's step: placed then, a fast car drove past it)
  m.onBeforeRender = (_r, _s, camera) => {
    const cam = camera as THREE.PerspectiveCamera
    const d = 1.2, vh = 2 * d * Math.tan(THREE.MathUtils.degToRad(cam.fov / 2)), vw = vh * cam.aspect
    cam.getWorldDirection(fwd)
    m.position.copy(cam.position).addScaledVector(fwd, d)
    m.quaternion.copy(cam.quaternion)
    m.scale.set(vw * 8, vh * 8, 1)
    m.updateMatrixWorld(true)
  }
  keep(k, m)
  m.visible = false
  let t = -1, from = 1
  return {
    start(look) { t = 0; from = look - 1; U.uStyle.value = look },
    held: () => (t >= 0 && t < DUR ? from : null),
    frame(f) {
      if (t < 0) { m.visible = false; return }
      t += f.dt
      if (t > DUR + 0.35) { t = -1; m.visible = false; return }
      m.visible = true
      // the frame closes in round the picture, holds, and the next gallery comes in behind a flash
      const u = THREE.MathUtils.smoothstep(t, 0, DUR * 0.75)
      const s = 1.1 + (0.38 - 1.1) * u
      U.uHole.value.set(s / 16, s / 16)
      U.uAlpha.value = t < DUR ? 1 : Math.max(0, 1 - (t - DUR) / 0.35)
      U.uFlash.value = t > DUR - 0.2 ? Math.min(1, (t - DUR + 0.2) / 0.2) * U.uAlpha.value : 0
    },
  }
}

void softDot
