import * as THREE from 'three'
import { canvasTexture, fbm2, lumpy, smooth, softDot, trs } from '../../game/biomes/kit'
import { atmos } from '../art/atmos'
import { Mesher, place, surface } from '../art/arch'
import { forest, grass } from '../art/foliage'
import { mountainRing } from '../art/terrain'
import type { BuildKit, FrameInfo, TrackDef, TrackPoint } from '../types'
import type { Circuit } from '../Circuit'
import type { Solid } from '../World'
import { arrows, crates, drift, edgeLights, gantry, glow, mist, railTrack } from './parts'

/*
 * Volcano Run. Off the black-sand beach along a shore of molten lava, then up the
 * volcano's east flank in long climbing sweeps to the crater rim, round the
 * rim with the lava lake glowing below, and back down the west side: across
 * the first lava river on a stone bridge, and over the second off a steam
 * vent that throws you clear. Or leave the rim through the old lava tube.
 *
 * Lap 2: the flow on the east flank has cooled, and opens as a short cut
 * across the black crust. Last lap: ash falls, the sky turns red and the
 * crater throws burning rock down the mountain.
 */

/** The whole island is laid out in these metres, then stretched by K for a 50–60 s lap. */
const K = 1.22
const V = { x: 0, z: -300 * K }
const BASE = 600 * K, PEAK = 150, CREST = 175 * K, LAKE = 58
/** The young cone in the crater: how far it rises over the lava, and its foot's radius. */
const SPIRE = { h: 150, r: 100 * K }
/** The two lava rivers down the west flank: direction from the crater (radians), and how far down they run. */
const RIVERS = [
  { a: 0, r0: 300 * K, r1: 480 * K },
  // stops short of the road home: it must only cross the road at the vent
  { a: 0, r0: 250 * K, r1: 415 * K },
]

/** The bare cone: how high the mountain stands here, before rivers and noise. */
function cone(x: number, z: number): number {
  const r = Math.hypot(x - V.x, z - V.z)
  const flank = (q: number) => (q < BASE ? PEAK * Math.pow(1 - q / BASE, 1.6) : 0)
  let h = flank(Math.max(r, CREST)) + 8 * Math.exp(-(((r - CREST) / 26) ** 2))
  // the crater: steep inner walls down to the lava lake, and the young cone
  // in its middle, smoking, standing high over everything
  if (r < CREST) {
    h = THREE.MathUtils.lerp(LAKE - 9, flank(CREST) + 8, smooth(120 * K, CREST - 4, r))
    // broad at the foot, steepening to a smoking crater at the top
    const u = Math.max(0, 1 - r / SPIRE.r)
    const spire = SPIRE.h * Math.pow(u, 1.6) - 26 * smooth(18 * K, 6 * K, r) + LAKE - 10
    h = Math.max(h, spire)
  }
  return h
}

/** Where on a river's line a point lies: its distance across and how far down the flank. */
function riverAt(rv: { a: number; r0: number; r1: number }, x: number, z: number): { d: number; r: number } {
  const dx = x - V.x, dz = z - V.z, r = Math.hypot(dx, dz)
  const ca = Math.cos(rv.a), sa = Math.sin(rv.a)
  const along = dx * ca + dz * sa, across = -dx * sa + dz * ca
  return { d: Math.abs(across - Math.sin(along * 0.03) * 6), r: along }
}

function profile(x: number, z: number): number {
  let h = cone(x, z)
  // the shore: land falls away into the lava sea to the south
  h = THREE.MathUtils.lerp(h + 2.5, -10, smooth(300 * K, 380 * K, z))
  // ridges and gullies running straight down the flanks, as old flows leave
  // them: strongest on the mid slopes, gone on the beach and in the crater
  const dx = x - V.x, dz = z - V.z, r = Math.hypot(dx, dz), a = Math.atan2(dz, dx)
  const band = smooth(CREST + 20, CREST + 90, r) * (1 - smooth(BASE * 0.75, BASE, r))
  const rib = Math.abs(Math.sin(a * 19 + fbm2(r * 0.01, a * 2) * 3))
  h += (rib * 2 - 1.1) * 8 * band
  for (const rv of RIVERS) {
    const { d, r } = riverAt(rv, x, z)
    if (r < rv.r0 - 30 || r > rv.r1 + 30) continue
    const run = smooth(rv.r0 - 30, rv.r0, r) * (1 - smooth(rv.r1, rv.r1 + 30, r))
    h -= 10 * smooth(14, 6, d) * run
  }
  return h
}

/** Road height at a point on the flank: just over the bare cone (no river dips). */
const onCone = (x: number, z: number, lift = 0.4): number => Math.max(3, cone(x, z) + 2.5 * (1 - smooth(300 * K, 380 * K, z))) + lift

const lerp2 = (a: [number, number], b: [number, number], t: number): [number, number] => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]

// ── the climb inside the mountain, and the eruption that throws you out ──
/** World point from a spot relative to the crater's centre. */
const rel = (rx: number, rz: number): [number, number] => [V.x + rx, V.z + rz]
/**
 * The lift shaft: a straight line through the cone's centre. It starts under
 * the crater lake on one side (s = SHAFT.s0 along the line), climbs on rails
 * up through the middle of the cone and comes out of its top; the line runs
 * on out the far side (negative s) over the crater and down the flank.
 */
const SHAFT = { a: -0.49, s0: 110, y0: 22, top: 150 }
const lineAt = (sAlong: number): [number, number] => rel(Math.cos(SHAFT.a) * sAlong, Math.sin(SHAFT.a) * sAlong)
/** The far side of the line, outward from the cone's centre. */
const outAt = (sOut: number): [number, number] => lineAt(-sOut)
/** How far out from the centre the vent's lip is, and where the line crosses the crater rim. */
const LIP = 30
const RIM_S = CREST

// the west descent, and where the two lava rivers cross it (D15: the foot of the landing ramp)
const D15: [number, number] = outAt(RIM_S + 170), D16: [number, number] = [-169 * K, 18 * K], D17: [number, number] = [-136 * K, 118 * K]
const MA = lerp2(D15, D16, 0.5), MB = lerp2(D16, D17, 0.5)
RIVERS[0]!.a = Math.atan2(MA[1] - V.z, MA[0] - V.x)
RIVERS[1]!.a = Math.atan2(MB[1] - V.z, MB[0] - V.x)
// the vent jump: a lip before river B, landing after it
const tB = 22 / Math.hypot(D17[0] - D16[0], D17[1] - D16[1])
const VB0 = lerp2(D16, D17, 0.5 - tB), VB1 = lerp2(D16, D17, 0.5 + tB)

/** A point in design metres (scaled by K here); ptW for one already in world metres. */
const ptW = (x: number, z: number, o?: TrackPoint[3], y?: number): TrackPoint => [x, y ?? onCone(x, z), z, o]
const pt = (x: number, z: number, o?: TrackPoint[3], y?: number): TrackPoint => ptW(x * K, z * K, o, y)

const POINTS: TrackPoint[] = [
  // 0: the black-sand beach, heading east along the shore
  pt(-150, 262, { w: 18 }, 3.4),
  pt(20, 268, { pad: 0, items: true }, 3.4),
  pt(170, 236, undefined, 3.8),
  // 3: into the cave at the mountain's foot, and on under the crater in the dark
  ptW(250, 130, { w: 16 }, 4.2),
  ptW(244, 30, { tunnel: true, w: 16, rail: 'LR' }, 7),
  // a winding run through the lava caves before the shaft
  ptW(320, -90, { tunnel: true, w: 16, rail: 'LR', items: true }, 9),
  ptW(262, -250, { tunnel: true, w: 16, rail: 'LR' }, 13),
  ptW(...lineAt(SHAFT.s0 + 40), { tunnel: true, w: 16, rail: 'LR', pad: 0 }, 16),
  ptW(...lineAt(SHAFT.s0), { tunnel: true, w: 16, rail: 'LR', haul: true }, SHAFT.y0),
  // the lift: on rails, hauled straight up through the middle of the cone,
  // the lava rising in the shaft below you
  ptW(...lineAt(SHAFT.s0 * 0.66), { tunnel: true, w: 14, rail: 'LR', haul: true }, SHAFT.y0 + (SHAFT.top - SHAFT.y0) * 0.36),
  ptW(...lineAt(SHAFT.s0 * 0.33), { tunnel: true, w: 14, rail: 'LR', haul: true }, SHAFT.y0 + (SHAFT.top - SHAFT.y0) * 0.7),
  ptW(...lineAt(SHAFT.s0 * 0.08), { tunnel: true, w: 14, rail: 'LR', haul: true }, SHAFT.top - 6),
  // out of the top, in the crater's mouth: the eruption fires you over the far side
  ptW(...outAt(10), { raised: true, w: 16, rail: 'LR' }, SHAFT.top),
  ptW(...outAt(LIP), { raised: true, w: 16, rail: 'LR' }, SHAFT.top + 3),
  ptW(...outAt(LIP + 60), { gap: true, glide: true }, SHAFT.top + 12),
  ptW(...outAt(LIP + 120), { gap: true, glide: true }, SHAFT.top + 2),
  ptW(...outAt(RIM_S - 8), { gap: true, glide: true }, onCone(...outAt(RIM_S - 8)) + 20),
  // the landing: a long straight ramp down the west flank
  ptW(...outAt(RIM_S + 24), { w: 36 }),
  ptW(...outAt(RIM_S + 90), { w: 32, items: true }),
  ptW(D15[0], D15[1], { w: 18 }),
  // the stone bridge over the first lava river
  ptW(MA[0], MA[1], { raised: true, rail: 'LR' }, onCone(MA[0], MA[1], 1.2)),
  ptW(D16[0], D16[1], { pad: 0 }),
  // the steam vent throws you over the second river
  ptW(VB0[0], VB0[1], undefined, onCone(VB0[0], VB0[1], 0.6)),
  ptW(MB[0], MB[1], { gap: true }, onCone(MB[0], MB[1], 1.5)),
  ptW(VB1[0], VB1[1], undefined, onCone(VB1[0], VB1[1], 0.6)),
  ptW(D17[0], D17[1], { items: true }),
  pt(-200, 200, { bank: 3.6 }),
  // round the western headlands, out over the causeway and back along the shore
  pt(-330, 228, { items: true }),
  pt(-470, 184, { bank: 3.2 }),
  pt(-646, 228, { pad: 0 }),
  pt(-618, 336, { raised: true, rail: 'LR', w: 16 }, 3.6),
  pt(-430, 340, { raised: true, rail: 'LR', w: 16 }, 3.6),
  pt(-300, 316, undefined, 3.6),
]

/** The road from the landing down to the vent, as points. */
const DOWN = [D15, MA, D16, VB0].map(([x, z]) => [x, onCone(x, z), z] as const)

export const volcano: TrackDef = {
  id: 'volcano',
  biome: 'volcanic',
  name: 'Volcano Run',
  news: ['THE VENT RUNS HOTTER', 'THE MOUNTAIN WAKES'],
  ambience: 'volcano',
  width: 17,
  bank: 2.4,
  shoulder: 30,
  // a shorter flight off the eruption
  glideSink: 21,
  accent: 0xff5a1f,
  sea: 0,
  // no water by a volcano: the sea round the island is molten
  water: { deep: 0x100804, shallow: 0x2a1006, waves: 0.2, lava: true },
  far: 0x1e1a18,
  farY: -12,
  rails: 'steel',
  road: { lines: 'circuit', kerbColors: [0xc8361a, 0x1e1e22], grime: 0x2a2624, edgeLine: 0xe8dcc8, tone: 1, lift: 0.34 },
  terrain: { portalDepth: 44, layers: ['volcanic_rock_tiles', 'coast_sand_01', 'moon_01', 'mud_cracked_dry_03'], tile: [20, 14, 22, 12], tints: [0xa49a92, 0x6e6866, 0xb0a8a0, 0x7a6a60] },
  look: {
    tod: 'sunset', generatedSky: true, top: [0.1, 0.06, 0.09], horizon: [0.95, 0.42, 0.2], mix: 0.7, stars: 0.1,
    fog: [0.46, 0.3, 0.26], fogDensity: 0.0011, fogBase: 40, fogFall: 0.01, sunGlow: 0.6,
    exposure: 1.6, sun: 1.6, hemi: 2.6, bloom: 0.42, shafts: 0.35, headlights: 0.25, env: 0.9,
    grade: [1.18, 1.1, 0.012, 0.004, 0, 1.06, 0.98, 0.9, 0.3],
  },
  points: POINTS,
  ground(x, z) {
    let g = profile(x, z)
    // the hillsides stand back from the road down to the vent (they spilled over its rails)
    for (let q = 0; q < DOWN.length - 1; q++) {
      const a = DOWN[q]!, b = DOWN[q + 1]!, ux = b[0] - a[0], uz = b[2] - a[2]
      const t = Math.max(0, Math.min(1, ((x - a[0]) * ux + (z - a[2]) * uz) / (ux * ux + uz * uz)))
      const d = Math.hypot(x - a[0] - ux * t, z - a[2] - uz * t)
      if (d < 110) g = Math.min(g, a[1] + (b[1] - a[1]) * t - 4 + Math.max(0, d - 22) * 0.42)
    }
    // rough everywhere but the crater floor, which stays under the lava
    const r = Math.hypot(x - V.x, z - V.z)
    const keep = r < CREST ? smooth(LAKE + 2, LAKE + 16, g) : 1
    return g + fbm2(x * 0.012, z * 0.012) * 6 * smooth(4, 20, g) * keep
  },
  splat(x, z, h, slope, roadDist, mix, tint) {
    const rock = smooth(0.32, 0.7, slope) + smooth(0.55, 0.7, fbm2(x * 0.05, z * 0.05)) * 0.4
    const sand = 1 - smooth(4, 9, h)
    const ash = smooth(60, 100, h)
    const crust = smooth(0.45, 0.6, fbm2(x * 0.015 + 4, z * 0.015)) * (1 - sand)
    mix[0] = rock + (1 - rock) * (1 - sand) * (1 - crust) * (1 - ash) * 0.6
    mix[1] = sand
    mix[2] = ash * (1 - rock)
    mix[3] = crust * (1 - rock) + smooth(8, 3, roadDist) * 0.3
    // scorched darker near the top, a little warmer low down
    const up = smooth(20, 110, h)
    tint.setRGB(1 - up * 0.25, 1 - up * 0.3, 1 - up * 0.32)
  },
  surfaceAt: (_x, z) => (z > 230 * K ? 'sand' : 'concrete'),
  async build(k) {
    const { circuit: c, world: w, d, root } = k
    gantry(k, 'Volcano Run', '#ff5a1f')
    arrows(k, 0xff8a3a)
    mountainRing(root, V.x, V.z, { inner: 1600, outer: 3200, height: 420, base: -30, rock: 0x3a3230, seed: 23 })
    // the road's edges glow faintly, like the cracks in the rock
    edgeLights(k, new THREE.Color(1, 0.42, 0.12), { spacing: 30, strip: 0.22, pool: 0 })

    const lava = lavaMaterial()
    const hot = lava.mat
    lavaLake(k, hot)
    for (const rv of RIVERS) lavaRiver(k, rv, hot)
    const tube = mountainBore(k, hot)
    const erupt = eruption(k, hot)
    // the lift's rails up the shaft
    // (no rails up the shaft: you drive the climb yourself)
    void railTrack
    ventJump(k)
    beach(k)
    rimHut(k)
    roadCracks(k, hot)

    // the mountain: dark rock and burnt trees all the way down to the sea
    const lowland = (_x: number, z: number, y: number) => y > 2 && y < 16 && z > 120 * K
    const flank = (_x: number, _z: number, y: number) => y > 14
    // burnt snags by the shore too: nothing green survives the ash
    forest(k, 'dead', d.spots(50, 8, 50, { clear: 8, test: lowland }), { scale: [0.7, 1.1], tints: [0x4a4440] })
    forest(k, 'dead', d.spots(60, 8, 80, { clear: 9, test: flank }), { scale: [0.8, 1.3], tints: [0x4a4440] })
    grass(k, { density: 1.6, reach: 22, height: [0.3, 0.7], colors: [0x6a7a48, 0x5a6a40, 0x7a8a50], test: lowland })
    const dark = new THREE.Color(0.45, 0.42, 0.4)
    d.prop('moon_rock_03', d.spots(60, 6, 40, { clear: 6, test: flank }).map((s) => trs(s.x, s.y - 0.4, s.z, d.rand() * 6, 2 + d.rand() * 3)), 0.9, dark)
    d.prop('moon_rock_06', d.spots(50, 8, 60, { clear: 7 }).map((s) => trs(s.x, s.y - 0.4, s.z, d.rand() * 6, 2.5 + d.rand() * 3)), 0.9, dark)
    d.prop('boulder_01', d.spots(30, 10, 70, { clear: 9, test: flank }).map((s) => trs(s.x, s.y - 0.6, s.z, d.rand() * 6, 2 + d.rand() * 2)), 0.9, dark)
    d.prop('dead_tree_trunk', d.spots(18, 6, 30, { clear: 5, test: flank }).map((s) => trs(s.x, s.y, s.z, d.rand() * 6, 1.4)), 0.4)
    crates(d, d.spots(6, 2.5, 7, { from: 0.03, to: 0.1, clear: 1.5 }), 0x8a6a4a)

    // steam rising off the flank, and a plume from the crater
    mist(k, d.spots(18, 20, 120, { clear: 18, test: flank }).map((s) => s.setY(s.y + 6)), [30, 60], 0xc8b8b0, 0.14)
    // the plume is the landmark: you drive on the mountain, so you see the
    // volcano by its smoke. Taller, darker, lit orange from below, and never
    // lost in the haze (no fog on it), so it stands over every part of the lap.
    const before = k.root.children.length
    mist(k, Array.from({ length: 40 }, (_, q) => new THREE.Vector3(V.x + Math.sin(q * 1.3) * (8 + q * 4), LAKE + SPIRE.h - 30 + q * 15, V.z + Math.cos(q * 1.3) * (8 + q * 4) + q * 9)), [120, 200], 0x4a4040, 0.3)
    k.root.children.slice(before).forEach((o, q) => {
      const m = (o as THREE.Sprite).material as THREE.SpriteMaterial
      m.fog = false
      // the lowest puffs glow with the lava under them
      if (q < 10) m.color.lerp(new THREE.Color(0xff6a2a), 0.55 - q * 0.05)
    })

    // the last lap: ash, a red sky, and the crater throwing rock
    const ash = drift(k, 700, 0x5a5452, 0.45, 2.6)
    ash.visible = false
    const bombs = lavaBombs(k)
    const fogBase = volcano.look.fogDensity
    const baseFog = new THREE.Color(...volcano.look.fog), redFog = new THREE.Color(0.55, 0.2, 0.12)
    k.onFrame((f) => {
      const last = f.totalLaps > 1 && f.lap >= f.totalLaps
      lava.tex.offset.y = (f.time * 0.05) % 1
      const pulse = 1 + Math.sin(f.time * 1.7) * 0.08 + (last ? 0.25 : 0)
      hot.color.setRGB(2.4 * pulse, 0.95 * pulse, 0.32 * pulse)
      // after the eruption: ash drifting over the descent from lap 2, thick on the last
      ash.visible = f.lap >= 2
      ;(ash.material as THREE.PointsMaterial).opacity = last ? 0.9 : 0.45
      bombs(last, f.dt, f.camera.position)
      tube(f.time)
      erupt(f)
      // the mountain growls as you're hauled up the shaft, louder the higher you get
      const [cx, cz] = lineAt(0)
      const inCone = Math.max(0, Math.min(1, 1 - (Math.hypot(f.player.x - cx, f.player.z - cz) - 20) / 140))
      const up = Math.max(0, Math.min(1, (f.player.y - SHAFT.y0) / (SHAFT.top - SHAFT.y0)))
      k.loop('rumble', inCone * (0.25 + 0.75 * up) * (last ? 1 : 0.85))
      const sceneFog = (root.parent as THREE.Scene | null)?.fog as THREE.FogExp2 | undefined
      const want = fogBase * (last ? 1.8 : 1)
      atmos.params.x += (want - atmos.params.x) * Math.min(1, f.dt * 0.3)
      if (sceneFog) {
        sceneFog.density = atmos.params.x
        sceneFog.color.lerp(last ? redFog : baseFog, Math.min(1, f.dt * 0.3))
      }
    })
  },
}

/** Molten rock: a dark crust with bright veins, glowing past white in the bloom. */
function lavaMaterial(): { mat: THREE.MeshBasicMaterial; tex: THREE.CanvasTexture } {
  const tex = canvasTexture(256, 256, (g, W, H) => {
    g.fillStyle = '#5a1402'
    g.fillRect(0, 0, W, H)
    for (let q = 0; q < 260; q++) {
      const x = Math.random() * W, y = Math.random() * H, r = 6 + Math.random() * 26
      const gr = g.createRadialGradient(x, y, 0, x, y, r)
      gr.addColorStop(0, 'rgba(255,214,120,0.95)')
      gr.addColorStop(0.4, 'rgba(255,120,30,0.6)')
      gr.addColorStop(1, 'rgba(255,60,0,0)')
      g.fillStyle = gr
      g.fillRect(x - r, y - r, r * 2, r * 2)
    }
    // dark crust plates floating on it
    for (let q = 0; q < 70; q++) {
      g.fillStyle = `rgba(30,10,6,${0.5 + Math.random() * 0.4})`
      g.beginPath()
      const x = Math.random() * W, y = Math.random() * H
      g.moveTo(x, y)
      for (let s = 0; s < 6; s++) g.lineTo(x + (Math.random() - 0.5) * 30, y + (Math.random() - 0.5) * 30)
      g.closePath()
      g.fill()
    }
  })
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping
  const mat = new THREE.MeshBasicMaterial({ map: tex, color: new THREE.Color(3.4, 1.3, 0.4), toneMapped: false, fog: false })
  return { mat, tex }
}

/** The lava lake in the crater, and a glow over it. */
function lavaLake(k: BuildKit, mat: THREE.Material): void {
  // a ring round the young cone, not a disc: the climb inside the cone passes
  // this height, and the disc stood across the tunnel as a wall of lava
  const lake = new THREE.Mesh(new THREE.RingGeometry(SPIRE.r * 0.82, 150 * K, 64, 2), mat)
  lake.rotation.x = -Math.PI / 2
  lake.position.set(V.x, LAKE - 1, V.z)
  const uv = lake.geometry.getAttribute('uv') as THREE.BufferAttribute
  for (let q = 0; q < uv.count; q++) uv.setXY(q, uv.getX(q) * 4, uv.getY(q) * 4)
  k.root.add(lake)
  // the lake's glow: a ring of glows over the lava round the cone, not one huge
  // one at the centre (that hung inside the cone and lit the climb a flat orange)
  for (let q = 0; q < 10; q++) {
    const a = (q / 10) * Math.PI * 2, rr = SPIRE.r + 45
    const halo = new THREE.Sprite(new THREE.SpriteMaterial({ map: softDot(), color: 0xff5a1a, transparent: true, opacity: 0.4, blending: THREE.AdditiveBlending, depthWrite: false, fog: false }))
    halo.position.set(V.x + Math.cos(a) * rr, LAKE + 22, V.z + Math.sin(a) * rr)
    halo.scale.setScalar(120)
    k.root.add(halo)
  }
  // lava running down the young cone in bright streaks, and a glow at its vent
  const pos: number[] = [], suv: number[] = [], idx: number[] = []
  for (let q = 0; q < 7; q++) {
    const a0 = (q / 7) * Math.PI * 2 + 0.3, base = pos.length / 3
    let n = 0
    for (let r = 16; r <= SPIRE.r * 0.92; r += 3) {
      const a = a0 + Math.sin(r * 0.08 + q) * 0.12, wd = 1.2 + r * 0.05
      const cx = V.x + Math.cos(a) * r, cz = V.z + Math.sin(a) * r
      for (const s of [-1, 1]) {
        const x = cx - Math.sin(a) * s * wd, z = cz + Math.cos(a) * s * wd
        pos.push(x, k.world.terrainAt(x, z) + 0.6, z)
        suv.push((s + 1) / 2, r / 14)
      }
      if (n > 0) { const o = base + (n - 1) * 2; idx.push(o, o + 1, o + 2, o + 1, o + 3, o + 2) }
      n++
    }
  }
  const g = new THREE.BufferGeometry()
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3))
  g.setAttribute('uv', new THREE.Float32BufferAttribute(suv, 2))
  g.setIndex(idx)
  const streaks = new THREE.Mesh(g, mat)
  streaks.userData['keep'] = true
  k.root.add(streaks)
  const top = new THREE.Sprite(new THREE.SpriteMaterial({ map: softDot(), color: 0xff7a2a, transparent: true, opacity: 0.95, blending: THREE.AdditiveBlending, depthWrite: false, fog: false }))
  top.position.set(V.x, LAKE - 10 + SPIRE.h - 10, V.z)
  top.scale.setScalar(160)
  k.root.add(top)
}

/** A river of lava down the channel, glowing in its bed. */
function lavaRiver(k: BuildKit, rv: { a: number; r0: number; r1: number }, mat: THREE.Material): void {
  const w = k.world
  const ca = Math.cos(rv.a), sa = Math.sin(rv.a)
  const pos: number[] = [], uv: number[] = [], idx: number[] = []
  let n = 0
  for (let r = rv.r0 - 20; r <= rv.r1 + 20; r += 4) {
    const off = Math.sin(r * 0.03) * 6
    const cx = V.x + ca * r - sa * off, cz = V.z + sa * r + ca * off
    for (const s of [-1, 1]) {
      const x = cx - sa * s * 7, z = cz + ca * s * 7
      pos.push(x, w.terrainAt(cx, cz) + 0.5, z)
      uv.push((s + 1) / 2, r / 22)
    }
    if (n > 0) { const o = (n - 1) * 2; idx.push(o, o + 1, o + 2, o + 1, o + 3, o + 2) }
    n++
  }
  const g = new THREE.BufferGeometry()
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3))
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2))
  g.setIndex(idx)
  const m = new THREE.Mesh(g, mat)
  m.userData['keep'] = true
  k.root.add(m)
}

/**
 * The way up inside the mountain: a real lava tube. An arch of piled rock
 * round the mouth, then a rough faceted bore with heavy rock ribs, glowing
 * seams of lava breaking through the walls and channels of it along the
 * floor, rocks hanging from the roof (always well over a car), warm pools of
 * light on the walls, and lamps up the shaft to a bright ring at the top.
 */
function mountainBore(k: BuildKit, hot: THREE.MeshBasicMaterial): (t: number) => void {
  const c = k.circuit
  const N = 30
  const lo = -0.1 * Math.PI, span = 1.2 * Math.PI
  // the bore's radius at sample i, step q round it: only ever wider than the
  // road needs (never narrower), so nothing reaches into the lane
  const radius = (i: number, q: number): number => {
    const R = c.widths[i]! / 2 + 2.4
    const big = fbm2(i * 0.045 + 3.1, q * 0.16 + 0.7) - 0.5, small = fbm2(i * 0.21 + q * 0.43, q * 0.31 - i * 0.05) - 0.5
    return R * (1.06 + big * 0.42 + small * 0.16)
  }
  const at = (i: number, q: number, inset = 0, out = new THREE.Vector3()): THREE.Vector3 => {
    const p = c.samples[i]!, r = c.rights[i]!
    const a = lo + (q / N) * span, ca = Math.cos(a), sa = Math.sin(a)
    const rr = radius(i, Math.round(q)) - inset
    return out.set(p.x + r.x * ca * rr, p.y - 0.4 + Math.max(-0.6, sa) * rr * 0.9, p.z + r.z * ca * rr)
  }
  const lowAt = (q: number) => 1 - Math.max(0, Math.sin(lo + (q / N) * span))
  // a seam of lava through the rock: thin wandering lines, mostly low on the walls
  const seam = (i: number, q: number): number => {
    const v = Math.abs(fbm2(i * 0.06 + 11, q * 0.36 + 5) - 0.5)
    return v < 0.05 && lowAt(q + 0.5) > 0.15 ? 1 - v / 0.05 : 0
  }
  const rand = (n: number) => { const x = Math.sin(n * 12.9898) * 43758.5453; return x - Math.floor(x) }

  // runs of tunnel samples
  const runs: [number, number][] = []
  for (let i = 0; i < c.count; i++) {
    if (!c.tunnel[i]) continue
    let j = i
    while (j + 1 < c.count && c.tunnel[j + 1]) j++
    runs.push([i, j])
    i = j
  }

  // basalt, faceted: each triangle gets its own shade from which way it faces,
  // dark up in the roof and warm low down where the lava lights it
  const dark = new THREE.Color(0x2c2522), warm = new THREE.Color(0x8a4226)
  const light = new THREE.Vector3(0.35, 0.8, 0.5).normalize()
  const A = new THREE.Vector3(), B = new THREE.Vector3(), C = new THREE.Vector3(), D = new THREE.Vector3()
  const e1 = new THREE.Vector3(), e2 = new THREE.Vector3(), nrm = new THREE.Vector3(), cc = new THREE.Color()
  const tri = (pos: number[], col: number[], a: THREE.Vector3, b: THREE.Vector3, d: THREE.Vector3, low: number, lit: number, base: number) => {
    nrm.crossVectors(e1.subVectors(b, a), e2.subVectors(d, a)).normalize()
    const facet = 0.45 + 0.75 * Math.abs(nrm.dot(light))
    cc.copy(dark).lerp(warm, Math.min(1, Math.pow(low, 3.5) * 0.55 + lit * 0.25)).multiplyScalar(facet * base)
    for (const v of [a, b, d]) { pos.push(v.x, v.y, v.z); col.push(cc.r, cc.g, cc.b) }
  }
  const quad = (pos: number[], col: number[], low: number, lit: number, base: number) => {
    tri(pos, col, A, B, C, low, lit, base)
    tri(pos, col, C, B, D, low, lit, base * 0.94)
  }

  const skinP: number[] = [], skinC: number[] = [], seamP: number[] = []
  const hang: THREE.Matrix4[] = [], archP: number[] = []
  const lamps: THREE.Vector3[] = [], pools: THREE.Vector3[] = []
  const channels = new Mesher()

  for (const [i0, i1] of runs) {
    for (let i = i0; i <= i1; i++) {
      const p = c.samples[i]!, r = c.rights[i]!, t = c.tangents[i]!, hw = c.widths[i]! / 2
      const steep = Math.abs(t.y) > 0.25
      // the skin, one quad per step round
      if (i < i1) for (let q = 0; q < N; q++) {
        at(i, q, 0, A); at(i + 1, q, 0, B); at(i, q + 1, 0, C); at(i + 1, q + 1, 0, D)
        const sm = seam(i, q)
        quad(skinP, skinC, lowAt(q + 0.5), sm, 0.88 + rand(i * 31 + q) * 0.24)
        // the glowing seam: a thin strip down the middle of the cell, just proud of the rock
        if (sm > 0) {
          const w = 0.1 + sm * 0.22
          at(i, q + 0.5 - w, 0.06, A); at(i + 1, q + 0.5 - w, 0.06, B); at(i, q + 0.5 + w, 0.06, C); at(i + 1, q + 0.5 + w, 0.06, D)
          seamP.push(A.x, A.y, A.z, B.x, B.y, B.z, C.x, C.y, C.z, C.x, C.y, C.z, B.x, B.y, B.z, D.x, D.y, D.z)
        }
      }
      // lava channels along the foot of both walls
      if ((i - i0) % 2 === 0) {
        const yaw = Math.atan2(-t.x, -t.z)
        for (const s of [-1, 1]) channels.box(0.7, 0.16, 2.8, p.x + r.x * s * (hw + 1.1), p.y + 0.05, p.z + r.z * s * (hw + 1.1), 0xffffff, yaw)
      }
      // heavy rock ribs every so often, standing 1.4 m out of the walls and over the roof
      if (!steep && (i - i0) % 16 === 8 && i + 2 <= i1) {
        for (let q = 0; q < N; q++) {
          const low = lowAt(q + 0.5), out = 1.2 + rand(i + q) * 0.5
          at(i, q, out, A); at(i + 2, q, out, B); at(i, q + 1, out, C); at(i + 2, q + 1, out, D)
          quad(skinP, skinC, low, 0, 0.7)
          at(i, q, 0, A); at(i, q, out, B); at(i, q + 1, 0, C); at(i, q + 1, out, D)
          quad(skinP, skinC, low, 0, 0.85)
          at(i + 2, q, 0, A); at(i + 2, q, out, B); at(i + 2, q + 1, 0, C); at(i + 2, q + 1, out, D)
          quad(skinP, skinC, low, 0, 0.85)
        }
      }
      // rocks hanging from the roof: their tips always 6 m or more over the road
      if (!steep && (i - i0) % 3 === 0 && i - i0 > 60 && i1 - i > 10) {
        for (let n = 0; n < 2; n++) {
          const q = Math.round(N * (0.36 + rand(i * 5 + n) * 0.28))
          at(i, q, 0.2, A)
          const room = A.y - (p.y + 6)
          if (room < 0.8) continue
          const len = Math.min(room, 1 + rand(i * 9 + n) * 3.2), fat = 0.35 + rand(i + n * 3) * 0.5
          hang.push(trs(A.x, A.y, A.z, rand(i * 3 + n) * 6, new THREE.Vector3(fat, len, fat)))
        }
      }
      // warm pools of light on the walls, and lamps up the shaft
      if (!steep && (i - i0) % 12 === 4) {
        const s = Math.floor(i / 12) % 2 ? -1 : 1
        pools.push(new THREE.Vector3(p.x + r.x * s * (hw + 1.4), p.y + 1.4, p.z + r.z * s * (hw + 1.4)))
      }
      if (steep && (i - i0) % 4 === 0) for (const q of [4, N - 4]) lamps.push(at(i, q, 0.25, new THREE.Vector3()))
    }
    // the mouth: an arch of piled rock round the opening, like the mountain
    // broke open there. Only at mouths on open ground (not the top of the shaft).
    for (const [e, dir] of [[i0, 1], [i1, -1]] as const) {
      if (Math.abs(c.tangents[e]!.y) > 0.25) continue
      // one solid arch of rock, carried round the opening and back into the hill:
      // [metres along into the tunnel, metres out from the bore's wall]
      const rows = [[7, 0.15], [1, 0.3], [-1, 1], [-1.8, 2.6], [-1, 4.4], [2, 6.4], [6, 8], [11, 9.4], [18, 10.4], [30, 10]] as const
      const M = 56
      const point = (u: number, row: number, out: THREE.Vector3): THREE.Vector3 => {
        const [al, ow] = rows[row]!
        const ei = Math.max(i0, Math.min(i1, e + dir * Math.max(0, Math.round(al / 2))))
        const pt = c.samples[ei]!, rt = c.rights[ei]!, tg = c.tangents[ei]!
        // down to well under the ground at both feet
        const a = -0.22 * Math.PI + u * 1.44 * Math.PI, ca = Math.cos(a), sa = Math.sin(a)
        const jag = rand(Math.round(u * M) * 17 + row * 131 + e) - 0.5
        const rough = row < 2 ? 0 : (fbm2(u * 9 + e, row * 0.55) - 0.42) * Math.min(9, ow * 1.5) + jag * Math.min(1.5, ow * 0.5)
        const rr = (c.widths[ei]! / 2 + 2.4) * 1.2 + ow + rough
        const back = (al < 0 ? al : 0) + (row < 2 ? 0 : (fbm2(u * 12 + 4, row * 0.9 + e) - 0.5) * 5 + jag)
        return out.set(pt.x + rt.x * ca * rr + tg.x * dir * back, pt.y - 0.4 + sa * rr * 0.92, pt.z + rt.z * ca * rr + tg.z * dir * back)
      }
      for (let q = 0; q < M; q++) for (let row = 0; row < rows.length - 1; row++) {
        point(q / M, row, A); point((q + 1) / M, row, B); point(q / M, row + 1, C); point((q + 1) / M, row + 1, D)
        for (const v of [A, B, C, C, B, D]) archP.push(v.x, v.y, v.z)
      }
      // a warm glow from inside, seen from the road outside
      const g = Math.max(i0, Math.min(i1, e + dir * 6))
      pools.push(at(g, 3, 0.5, new THREE.Vector3()), at(g, N - 3, 0.5, new THREE.Vector3()))
    }
    // the top of the shaft: a ring of lamps round the way out, bright against the dark
    if (Math.abs(c.tangents[i1]!.y) > 0.25 || c.lock[i1]) {
      for (let q = 0; q <= N; q += 2) lamps.push(at(i1, q, 0.3, new THREE.Vector3()))
      for (let q = 1; q <= N; q += 3) lamps.push(at(Math.max(i0, i1 - 6), q, 0.3, new THREE.Vector3()))
    }
  }

  const keep = (m: THREE.Mesh) => { m.userData['keep'] = true; m.frustumCulled = false; k.root.add(m); return m }
  const geom = (pos: number[], col?: number[]) => {
    const g = new THREE.BufferGeometry()
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3))
    if (col) g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3))
    return g
  }
  // rock deep in a mountain gets no sunlight: lit only by its own colour (no sunset haze)
  keep(new THREE.Mesh(geom(skinP, skinC), new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.DoubleSide, fog: false })))
  if (seamP.length) keep(new THREE.Mesh(geom(seamP), hot))
  keep(new THREE.Mesh(channels.build(), hot))
  if (hang.length) {
    const cone = lumpy(new THREE.ConeGeometry(1, 1, 7, 3).rotateX(Math.PI).translate(0, -0.5, 0), 0.18, 2.2, 3)
    const im = new THREE.InstancedMesh(cone, new THREE.MeshBasicMaterial({ color: 0x3a302a, fog: false }), hang.length)
    hang.forEach((m, n) => im.setMatrixAt(n, m))
    keep(im)
  }
  if (archP.length) {
    const g = geom(archP)
    g.computeVertexNormals()
    const m = keep(new THREE.Mesh(g, new THREE.MeshStandardMaterial({ color: 0x3a302a, roughness: 0.96, flatShading: true, side: THREE.DoubleSide })))
    m.castShadow = m.receiveShadow = true
  }
  if (lamps.length) {
    const lm = new Mesher()
    for (const v of lamps) lm.box(0.5, 0.5, 0.5, v.x, v.y, v.z, 0xffffff)
    keep(new THREE.Mesh(lm.build(), glow(3, 1.6, 0.6)))
  }
  // soft warm light: small glows on the walls (never over the lane)
  const lights: THREE.Sprite[] = []
  const lightMat = new THREE.SpriteMaterial({ map: softDot(), color: 0xff7a30, transparent: true, opacity: 0.12, blending: THREE.AdditiveBlending, depthWrite: false, fog: false })
  pools.forEach((v) => { const s = new THREE.Sprite(lightMat.clone()); s.position.copy(v); s.scale.setScalar(9); k.root.add(s); lights.push(s) })
  lamps.forEach((v, n) => { if (n % 2) return; const s = new THREE.Sprite(lightMat.clone()); s.position.copy(v); s.scale.setScalar(5); k.root.add(s); lights.push(s) })
  return (t) => lights.forEach((s, q) => { s.material.opacity = 0.12 + Math.sin(t * 2.3 + q * 1.7) * 0.04 })
}

/**
 * The eruption. Out of the cone's side the road runs onto the vent's lip;
 * as you reach it the vent blows and throws you up and out over the lava
 * lake and the crater rim, down onto the landing ramp. Hot air over the
 * lake holds you up on the way. It blows harder every lap; on the last lap
 * the whole cone erupts.
 */
function eruption(k: BuildKit, hot: THREE.MeshBasicMaterial): (f: FrameInfo) => void {
  const { circuit: c, world: w, root } = k
  // the lip: the last road sample before the gap over the crater
  let gap = -1
  for (let i = 1; i < c.count; i++) if (c.gap[i] && !c.gap[i - 1]) { gap = i; break }
  const lip = Math.max(0, gap - 1)
  const p = c.samples[lip]!, t = c.tangents[lip]!, yaw = Math.atan2(t.x, t.z)
  const vi = Math.max(0, lip - 4), vp = c.samples[vi]!
  const vent = { x: vp.x, z: vp.z, r: 0, hx: c.widths[vi]! / 2 + 1, hz: 3.2, cos: Math.cos(yaw), sin: Math.sin(yaw), y0: vp.y - 2, y1: vp.y + 3, lift: 30, grab: 4, yaw: Math.atan2(-t.x, -t.z), on: true }
  w.zones.push(vent)
  // the vent mouth in the road: glowing slots
  const slots = new Mesher()
  for (let q = -3; q <= 3; q++) slots.box(1.7, 0.1, 5, q * 2.3, 0.07, 0, 0xffffff)
  const sm = new THREE.Mesh(slots.build(), hot)
  sm.position.set(vp.x, vp.y, vp.z)
  sm.rotation.y = yaw
  sm.userData['keep'] = true
  root.add(sm)
  // a sign on the way out of the cone
  const sign = canvasTexture(512, 128, (g, W, H) => {
    g.fillStyle = '#16100e'; g.fillRect(0, 0, W, H)
    g.fillStyle = '#ff6a20'
    for (let x = -H; x < W; x += 48) { g.beginPath(); g.moveTo(x, H); g.lineTo(x + 24, H); g.lineTo(x + 24 + H * 0.4, H * 0.62); g.lineTo(x + H * 0.4, H * 0.62); g.fill() }
    g.fillStyle = '#fff'; g.font = 'italic 800 54px sans-serif'; g.textAlign = 'center'; g.fillText('ERUPTION', W / 2, 60)
  })
  const sj = Math.max(0, lip - 14), sq = c.samples[sj]!, st = c.tangents[sj]!
  const board = new THREE.Mesh(new THREE.PlaneGeometry(c.widths[sj]! + 2, 2.8), new THREE.MeshBasicMaterial({ map: sign, toneMapped: false, side: THREE.DoubleSide }))
  board.position.set(sq.x, sq.y + 7.5, sq.z)
  board.rotation.y = Math.atan2(st.x, st.z) + Math.PI
  root.add(board)
  // the blast: a fountain of glowing rock and a burst of smoke, fired as a racer reaches the vent
  const dot = softDot()
  const sparks = Array.from({ length: 70 }, () => {
    const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: dot, color: 0xffa040, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false }))
    s.userData = { v: new THREE.Vector3(), age: 9 }
    root.add(s)
    return s
  })
  const smoke = Array.from({ length: 16 }, () => {
    const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: dot, color: 0x3a3230, transparent: true, opacity: 0, depthWrite: false }))
    s.userData = { v: new THREE.Vector3(), age: 9 }
    root.add(s)
    return s
  })
  let next = 0, cool = 0, wasNear = false
  const blow = (power: number, big: boolean) => {
    for (let q = 0; q < (big ? 40 : 22); q++) {
      const s = sparks[next++ % sparks.length]!
      const a = Math.random() * Math.PI * 2, sp = 6 + Math.random() * 10
      s.position.set(vp.x, vp.y + 1, vp.z)
      ;(s.userData.v as THREE.Vector3).set(Math.cos(a) * sp + t.x * 14, 30 + Math.random() * 28 * power, Math.sin(a) * sp + t.z * 14)
      s.userData.age = 0
    }
    for (let q = 0; q < 6; q++) {
      const s = smoke[(next + q) % smoke.length]!
      s.position.set(vp.x + (Math.random() - 0.5) * 8, vp.y + 3, vp.z + (Math.random() - 0.5) * 8)
      ;(s.userData.v as THREE.Vector3).set((Math.random() - 0.5) * 4, 10 + Math.random() * 6, (Math.random() - 0.5) * 4)
      s.userData.age = 0
    }
  }
  return (f) => {
    const last = f.totalLaps > 1 && f.lap >= f.totalLaps
    // stronger every lap: a higher, longer throw
    // the throw is the same every lap (a fair landing); only the show grows
    vent.lift = 15
    cool -= f.dt
    // a racer at the vent sets it off; the player's blast is the big one
    let near = false, player = false
    for (const r of f.racers) {
      if (r.path !== c) continue
      const i = Math.round(r.s) % c.count
      if (i >= lip - 10 && i <= lip + 1) { near = true; if (r.isPlayer) player = true }
    }
    if (near && cool <= 0) {
      cool = 0.6
      blow(last ? 1.6 : f.lap >= 2 ? 1.25 : 1, player)
      if (player || !wasNear) k.sfx('eruption', player ? 1 : 0.4)
      if (player) k.flash(1, 0.45, 0.1, last ? 0.5 : 0.32)
    }
    wasNear = near
    // the last lap: the cone erupts by itself every few seconds
    if (last && Math.random() < f.dt * 0.4) { blow(1.8, true); k.sfx('eruption', 0.5) }
    for (const s of sparks) {
      const u = s.userData as { v: THREE.Vector3; age: number }
      if (u.age > 4) { s.material.opacity = 0; continue }
      u.age += f.dt
      u.v.y -= 22 * f.dt
      s.position.addScaledVector(u.v, f.dt)
      s.scale.setScalar(3 + u.age * 2)
      s.material.opacity = Math.max(0, 1 - u.age / 3.5)
    }
    for (const s of smoke) {
      const u = s.userData as { v: THREE.Vector3; age: number }
      if (u.age > 7) { s.material.opacity = 0; continue }
      u.age += f.dt
      s.position.addScaledVector(u.v, f.dt)
      s.scale.setScalar(10 + u.age * 9)
      s.material.opacity = Math.max(0, 0.55 * (1 - u.age / 7))
    }
  }
}

/** The steam vent before the second lava river: a crack that blows you up and over it. */
function ventJump(k: BuildKit): void {
  const { circuit: c, world: w, root } = k
  // the last gap on the lap (the first is the eruption over the crater)
  let lip = -1
  for (let i = 1; i < c.count; i++) if (c.gap[i] && !c.gap[i - 1]) lip = i - 1
  if (lip < 0) return
  // the vent sits a few metres before the lip, across the whole road
  const vi = Math.max(0, lip - 5), p = c.samples[vi]!, t = c.tangents[vi]!, yaw = Math.atan2(t.x, t.z)
  w.zones.push({ x: p.x, z: p.z, r: 0, hx: c.widths[vi]! / 2 + 1, hz: 3, cos: Math.cos(yaw), sin: Math.sin(yaw), y0: p.y - 2, y1: p.y + 3, lift: 15, on: true })
  // glowing slots in the road and steam pouring out
  const slots = new Mesher()
  for (let q = -3; q <= 3; q++) slots.box(1.6, 0.1, 4.2, q * 2.3, 0.06, 0, 0xffffff)
  const m = new THREE.Mesh(slots.build(), glow(3, 1.4, 0.4))
  m.position.copy(p)
  m.rotation.y = yaw
  m.userData['keep'] = true
  root.add(m)
  mist(k, Array.from({ length: 6 }, (_, q) => new THREE.Vector3(p.x + t.x * q * 2, p.y + 4 + q * 3, p.z + t.z * q * 2)), [10, 22], 0xe8e0d8, 0.32)
  // a sign before it
  const j = Math.max(0, lip - 40), q = c.samples[j]!, qt = c.tangents[j]!
  const sign = canvasTexture(512, 128, (g, W, H) => {
    g.fillStyle = '#16100e'; g.fillRect(0, 0, W, H)
    g.fillStyle = '#ff6a20'
    for (let x = -H; x < W; x += 48) { g.beginPath(); g.moveTo(x, H); g.lineTo(x + 24, H); g.lineTo(x + 24 + H * 0.4, H * 0.62); g.lineTo(x + H * 0.4, H * 0.62); g.fill() }
    g.fillStyle = '#fff'; g.font = 'italic 800 52px sans-serif'; g.textAlign = 'center'; g.fillText('RIDE THE VENT', W / 2, 58)
  })
  const board = new THREE.Mesh(new THREE.PlaneGeometry(c.widths[j]! + 3, 2.8), new THREE.MeshBasicMaterial({ map: sign, toneMapped: false, side: THREE.DoubleSide }))
  board.position.set(q.x, q.y + 8, q.z)
  board.rotation.y = Math.atan2(qt.x, qt.z) + Math.PI
  root.add(board)
  const posts = new Mesher(), qr = c.rights[j]!, off = c.widths[j]! / 2 + 1.6
  for (const s of [-1, 1]) {
    posts.post(0.15, 0.15, 8.5, q.x + qr.x * s * off, q.y, q.z + qr.z * s * off, 0x2a2624, 8)
    w.addPost(q.x + qr.x * s * off, q.z + qr.z * s * off, 0.3)
  }
  place(k, posts, surface('metal'))
}

/** The black-sand beach at the start: rock stacks standing in the lava. */
function beach(k: BuildKit): void {
  const { world: w, d } = k
  const stacks: THREE.Matrix4[] = []
  for (let q = 0; q < 40 && stacks.length < 14; q++) {
    const x = (-400 + d.rand() * 900) * K, z = (320 + d.rand() * 140) * K, y = w.terrainAt(x, z)
    if (y > -1 || d.roadGap(x, z) < 30) continue
    // boulders, not the coast-rocks model: that one is a flat 60 m spread of
    // shards, and scaled up it reached hundreds of metres, right across the road
    stacks.push(trs(x, y - 1, z, d.rand() * 6, new THREE.Vector3(5 + d.rand() * 4, 6 + d.rand() * 6, 5 + d.rand() * 4)))
  }
  d.prop('boulder_01', stacks, 0, new THREE.Color(0.3, 0.27, 0.26))
}

/** A small observatory hut on the rim, with its dish turned to the crater. */
function rimHut(k: BuildKit): void {
  const { world: w, d } = k
  const a = -2.6, x = V.x + Math.cos(a) * (CREST + 42), z = V.z + Math.sin(a) * (CREST + 42)
  if (d.roadGap(x, z) < 12) return
  const y = w.terrainAt(x, z)
  const m = new Mesher()
  m.box(9, 4, 7, x, y + 2, z, 0xd8d4cc, a)
  m.box(9.6, 0.5, 7.6, x, y + 4.2, z, 0x3a3e44, a)
  m.post(0.2, 0.2, 5, x + 2, y + 4, z, 0x8a8e94, 6)
  m.add(new THREE.SphereGeometry(2.2, 14, 8, 0, Math.PI * 2, 0, Math.PI / 2.6), trs(x + 2, y + 9, z, 0, 1, -1.1), 0xe8e8ea)
  place(k, m, surface('paint', { rough: 0.5 }))
  w.addBox(x, z, 4.8, 3.8, a)
}

/**
 * Burning rock thrown from the crater on the last lap: it arcs high, falls
 * beside the road (never on it) and bursts in a glow.
 */
function lavaBombs(k: BuildKit): (on: boolean, dt: number, cam: THREE.Vector3) => void {
  const { d, root } = k
  const targets = d.spots(30, 14, 40, { clear: 12 })
  const N = 8
  const geo = new THREE.DodecahedronGeometry(1.4, 1)
  const mat = glow(3, 1.1, 0.3)
  const bombs = Array.from({ length: N }, () => {
    const m = new THREE.Mesh(geo, mat)
    m.visible = false
    root.add(m)
    const burst = new THREE.Sprite(new THREE.SpriteMaterial({ map: softDot(), color: 0xff7a2a, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false }))
    root.add(burst)
    return { m, burst, t: -1 - Math.random() * 6, from: new THREE.Vector3(), to: new THREE.Vector3(), boom: 0 }
  })
  const DUR = 3.2
  return (on, dt, cam) => {
    for (const b of bombs) {
      if (b.boom > 0) {
        b.boom = Math.max(0, b.boom - dt * 1.4)
        b.burst.material.opacity = b.boom * 0.8
        b.burst.scale.setScalar(6 + (1 - b.boom) * 18)
      }
      if (!on) { b.m.visible = false; continue }
      b.t += dt
      if (b.t < 0) continue
      if (b.t === dt || !b.m.visible) {
        const s = targets[Math.floor(d.rand() * targets.length)]!
        b.from.set(V.x + (d.rand() - 0.5) * 60, LAKE + 10, V.z + (d.rand() - 0.5) * 60)
        b.to.copy(s)
        b.m.visible = true
        b.t = 0.0001
        // a dull thump from the crater as each one is thrown
        k.sfx('whumpf', 0.25)
      }
      const u = Math.min(1, b.t / DUR)
      b.m.position.lerpVectors(b.from, b.to, u)
      b.m.position.y += Math.sin(u * Math.PI) * 140
      b.m.rotation.x += dt * 3
      if (u >= 1) {
        b.m.visible = false
        b.boom = 1
        b.burst.position.copy(b.to).setY(b.to.y + 2)
        const near = 1 - Math.min(1, cam.distanceTo(b.to) / 220)
        if (near > 0.05) k.sfx('rockImpact', 0.3 + near * 0.7)
        b.t = -2 - d.rand() * 5
      }
    }
  }
}

/**
 * Hot cracks in the ground beside the road on the mountain: thin glowing
 * slits in the rock, so the lava is never far away. Never on the road, and
 * not down by the sea.
 */
function roadCracks(k: BuildKit, hot: THREE.Material): void {
  const { circuit: c, world: w, d } = k
  const slits: THREE.Matrix4[] = []
  for (const cc of c.all) for (let i = 0; i < cc.count; i += 3) {
    const p = cc.samples[i]!
    if (p.y < 10 || cc.raised[i] || d.rand() < 0.3) continue
    const r = cc.rights[i]!, side = d.rand() < 0.5 ? -1 : 1
    const off = side * (cc.widths[i]! / 2 + 3 + d.rand() * 12)
    const x = p.x + r.x * off, z = p.z + r.z * off
    if (d.roadGap(x, z) < 2) continue
    slits.push(trs(x, w.terrainAt(x, z) + 0.06, z, d.rand() * 6, new THREE.Vector3(0.6 + d.rand() * 0.7, 1, 5 + d.rand() * 9)))
  }
  if (!slits.length) return
  const m = d.instanced(new THREE.BoxGeometry(1, 0.12, 1), hot, slits, false)
  m.userData['keep'] = true
}
