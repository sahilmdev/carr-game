import * as THREE from 'three'
import type { Circuit } from '../Circuit'
import type { Solid } from '../World'
import { canvasTexture, fbm2, lumpy, smooth, softDot, trs } from '../../game/biomes/kit'
import { Mesher, place, surface } from '../art/arch'
import { forest, grass } from '../art/foliage'
import { mountainRing } from '../art/terrain'
import type { BuildKit, FrameInfo, TrackDef, TrackPoint } from '../types'
import { arrows, crates, drift, gantry, glow, glowStreak, mist, stands, edgeLights } from './parts'

/** The house: main block, the hall the road climbs through, and the east wing. */
const HOUSE = { x0: -55, x1: 55, z0: -230, z1: -170, wall: 30 }
const WING = { x0: 55, x1: 98, z0: -216, z1: -184, top: 17.4 }
const HALL_Z = -200
const inHouse = (x: number, z: number, pad = 0) => x > HOUSE.x0 - pad && x < WING.x1 + pad && z > HOUSE.z0 - pad && z < HOUSE.z1 + pad
const LAKE = { x: 60, z: 270, rx: 230, rz: 85 }
const INLET = { x: 115, z0: 330, z1: 470, half: 30 }

/** The Long Gallery: a round hall on the drive, its axis this high, the deck this far from the axis. */
const GAL = { x: -421, z0: 190, z1: -126, axis: 13.8, tube: 10, shell: 11.6 }
/**
 * The road through it: from the floor round the wall to the ceiling and down
 * the other wall, the deck always R from the hall's axis. Held upside down
 * for a stretch over the middle.
 */
function gallery(): TrackPoint[] {
  // the road's floor line, a tube's radius below the hall's axis: from here
  // on you can drive anywhere round the inside while the hall rolls
  const out: TrackPoint[] = []
  for (let q = 0; q <= 17; q++) {
    const z = GAL.z0 - 6 - q * 17.53
    out.push([GAL.x, GAL.axis - GAL.tube, z, { raised: true, deck: 'wood', rail: '', w: 8, tube: GAL.tube, ...(q === 0 ? { pad: 0 } : {}), ...(q === 8 ? { items: true } : {}) }])
  }
  return out
}

/** A dim oil portrait in a gilt frame. */
function portraitTexture(seed: number): THREE.CanvasTexture {
  return canvasTexture(64, 80, (g, W, H) => {
    g.fillStyle = '#6a4a1a'
    g.fillRect(0, 0, W, H)
    g.fillStyle = ['#1a1410', '#141a14', '#1a1418'][seed % 3]!
    g.fillRect(6, 6, W - 12, H - 12)
    g.fillStyle = '#3a2a22'
    g.beginPath(); g.ellipse(W / 2, H * 0.42, 11, 14, 0, 0, 6.3); g.fill()
    g.fillStyle = '#c8a888'
    g.beginPath(); g.ellipse(W / 2, H * 0.4, 7, 9, 0, 0, 6.3); g.fill()
    g.fillStyle = '#20181a'
    g.fillRect(W / 2 - 14, H * 0.56, 28, H * 0.4)
  })
}

/*
 * Hollow Manor: up the long drive between the dead trees, in at the west door
 * and up the ramp that climbs the great hall under the chandeliers, out
 * across the wing's roof terrace and off its end into the graveyard. Out
 * past the chapel to the bluff (or straight through the hedge maze), down to
 * the lake, and a boosted leap over the boathouse inlet (or round by the
 * boardwalk), then the long shore road home.
 *
 * It rains from the start, a little harder every lap.
 */
/** House walls and towers are solid only from this height up: the cellar vault (floor at 0) runs under them. */
const CELLAR_CLEAR = 1.2

export const manor: TrackDef = {
  id: 'manor',
  biome: 'haunted',
  name: 'Hollow Manor',
  news: ['THE CELLAR IS OPEN', 'THE STORM IS OVERHEAD'],
  // no swinging barriers: the side ways are hard enough
  booms: false,
  // the cellar is its own stone passage, not a tunnel through a hill
  tunnelHill: false,
  ambience: 'snow',
  width: 15,
  bank: 2.2,
  shoulder: 8,
  accent: 0x8a7ad0,
  sea: -1.2,
  water: { deep: 0x060a10, shallow: 0x1a2428, foam: 0x8a9a9a, waves: 0.3 },
  rails: 'wood',
  piers: 'none',
  road: { lines: 'plain', grime: 0x3a3830, tone: 0.8, sheen: 0.3, kerb: false },
  terrain: { layers: ['grass', 'brown_mud_leaves_01', 'rock_pitted_mossy', 'forest_floor'], tile: [22, 9, 20, 12], tints: [0xaab890, 0xb8a488, 0xb4b4b0, 0xa49c80] },
  look: {
    tod: 'night', generatedSky: true, top: [0.02, 0.025, 0.05], horizon: [0.12, 0.14, 0.22], mix: 0.9, stars: 0.6,
    fog: [0.1, 0.11, 0.16], fogDensity: 0.0024, fogBase: 6, fogFall: 0.03, sunGlow: 0.2,
    exposure: 1.6, sun: 8, hemi: 2.9, bloom: 0.55, wet: 0.4, headlights: 1, env: 0.75,
    grade: [0.92, 1.12, 0.006, 0.008, 0.02, 0.98, 1.0, 1.08, 0.42],
  },
  points: [
    [-421, 2, 296],
    // 1: the Long Gallery. The house has turned over: the road rolls up the
    // wall, across the ceiling and down the far wall to the floor again
    ...gallery(),
    [-416, 3, -150, { items: true }],
    [-350, 4, -200],
    [-250, 4, -230],
    [-160, 5, -210],
    [-100, 6, -200, { deck: 'wood' }],
    [-58, 6, HALL_Z, { raised: true, deck: 'wood', rail: 'LR' }],
    [-18, 9.5, HALL_Z, { raised: true, deck: 'wood', rail: 'LR' }],
    [22, 13.6, HALL_Z, { raised: true, deck: 'wood', rail: '', pad: 0 }],
    [56, 17.6, HALL_Z, { raised: true, deck: 'wood', rail: '' }],
    [94, 18, HALL_Z, { raised: true, deck: 'steel', rail: '' }],
    [130, 16, -198, { gap: true }],
    [170, 3, -186, { w: 22 }],
    [230, 3, -150],
    [300, 4, -110], // 25: the hedge maze leaves
    [400, 6, -150],
    [528, 8, -88, { items: true }],
    [545, 6, 48],
    [430, 3, 140], // 29: the maze rejoins
    [428, 2, 300],
    [332, 2, 388],
    [240, 2, 394, { pad: 0 }], // 32: the boardwalk leaves
    [160, 2, 395, { pad: 0 }],
    [126, 5.3, 396, { gap: true }],
    [103, 3.3, 397, { gap: true }],
    [70, 1.3, 398, { w: 20 }],
    [-30, 2, 410], // 37: the boardwalk rejoins
    [-140, 2, 440, { items: true }],
    [-250, 2, 430],
    [-352, 2, 480],
    [-412, 2, 444],
    [-423, 2, 376],
  ],
  branches: [
    {
      // the long gallery on the ground floor, beside the hall: flat and quick,
      // but its doors slam shut every so often
      name: 'Gallery', from: 23, to: 30, odds: 0.45,
      points: [
        // away from the hall's ramp at once, so the two never share an edge
        [-74, 6, -180, { w: 9 }],
        [-40, 6, -177, { w: 8, deck: 'wood' }],
        [10, 6, -182, { w: 8, deck: 'wood', items: true }],
        [50, 6, -182, { w: 8, deck: 'wood' }],
        [110, 4, -176, { w: 12 }],
      ],
    },
    {
      // through the hedge maze: the short way, but tight between the hedges
      name: 'Hedge maze', from: 32, to: 36, odds: 0.5,
      points: [
        [330, 4, -60, { w: 13 }],
        [362, 3, -15, { w: 13 }],
        [372, 3, 35, { w: 13, items: true }],
        [395, 3, 75, { w: 13 }],
        [410, 3, 110, { w: 13 }],
      ],
    },
    {
      // round the head of the inlet on the boathouse boardwalk
      name: 'Boardwalk', from: 39, to: 44, odds: 0.4,
      points: [
        [215, 2, 452],
        [140, 2.4, 488, { raised: true, deck: 'wood', w: 13, rail: 'LR' }],
        [80, 2.4, 488, { raised: true, deck: 'wood', w: 13, rail: 'LR' }],
        [20, 2, 452],
      ],
    },
    {
      // the cellars under the hall: shut by the old floor until it gives way
      // on lap 2, then a straight, dark vault under the house to the graveyard
      name: 'Cellar', from: 22, to: 31, odds: 0.5,
      points: [
        [-132, 2, -224, { w: 13 }],
        [-104, 0, -228, { w: 13, tunnel: true, rail: 'LR' }],
        [-30, 0, -228, { w: 13, tunnel: true, rail: 'LR' }],
        [50, 0, -228, { w: 13, tunnel: true, rail: 'LR', items: true }],
        [126, 0, -226, { w: 13, tunnel: true, rail: 'LR', pad: 0 }],
        [170, 1, -218, { w: 13 }],
        [204, 2, -196, { w: 14 }],
      ],
    },
  ],

  ground(x, z) {
    const hill = 6 * smooth(260, 60, Math.hypot(x, z + 200))
    const lake = Math.max(0, 1 - Math.hypot((x - LAKE.x) / LAKE.rx, (z - LAKE.z) / LAKE.rz))
    const inlet = smooth(INLET.half, INLET.half - 12, Math.abs(x - INLET.x)) * smooth(INLET.z0, INLET.z0 + 30, z) * smooth(INLET.z1, INLET.z1 - 30, z)
    const far = smooth(720, 1000, Math.hypot(x - 40, z - 120)) * (20 + fbm2(x * 0.006, z * 0.006) * 70)
    const h = fbm2(x * 0.02, z * 0.02) * 1.4 + hill + far - Math.min(1, lake * 3) * 6 - inlet * 7
    // flat under the Long Gallery: its floor sits on the ground
    if (Math.abs(x - GAL.x) < GAL.shell + 4 && z < GAL.z0 + 4 && z > GAL.z1 - 4) return Math.min(h, GAL.axis - GAL.shell - 0.1)
    return h
  },
  splat(x, z, h, slope, roadDist, mix, tint) {
    const rock = smooth(0.6, 1, slope)
    mix[0] = (1 - rock) * 0.8
    mix[1] = smooth(0.45, 0.6, fbm2(x * 0.03, z * 0.03)) * 0.8 + smooth(1, -2, h)
    mix[2] = rock
    mix[3] = smooth(12, 3, roadDist) * 0.8
    tint.setRGB(1, 1, 1)
  },
  surfaceAt: (x, z) => (fbm2(x * 0.03, z * 0.03) > 0.55 ? 'mud' : 'grass'),
  async build(k) {
    const { circuit: c, world: w, d, root } = k
    gantry(k, 'Hollow Manor', '#8a7ad0')
    const hall = longGallery(k)
    k.onFrame((f) => hall(f))
    stands(k, 10, 40, 1, [0x3a3448, 0x5a4a6a, 0x8a7ad0, 0x2a2e38, 0xc8c0b0], 0x8a7ad0, 'Hollow Manor')
    arrows(k, 0xb0a0ff)
    // the road traced in warm lamplight the whole way round: you can always see where it goes
    edgeLights(k, new THREE.Color(1, 0.62, 0.3), { spacing: 12, pool: 0.3 })
    mountainRing(root, 40, 120, { inner: 1150, outer: 2800, height: 300, rock: 0x22262e, seed: 41 })

    const stone = new Mesher(), dark = new Mesher(), wood = new Mesher(), slate = new Mesher()
    const winLit: THREE.Matrix4[] = [], winCols: THREE.Color[] = []
    const roadThrough = (x: number, y0: number, y1: number, z: number) => {
      // is the road passing through this bit of wall?
      for (const cc of c.all) for (let i = 0; i < cc.count; i += 2) {
        const p = cc.samples[i]!
        if (Math.abs(p.x - x) < 5 && Math.abs(p.z - z) < cc.widths[i]! / 2 + 2.5 && p.y + 9 > y0 && p.y - 1 < y1) return true
      }
      return false
    }
    const wallRun = (ax: number, az: number, bx: number, bz: number, y0: number, y1: number, windows: boolean, ox = 0, oz = 0) => {
      const len = Math.hypot(bx - ax, bz - az), n = Math.ceil(len / 4), yaw = Math.atan2(bz - az, bx - ax)
      for (let q = 0; q < n; q++) {
        const u = (q + 0.5) / n, x = ax + (bx - ax) * u, z = az + (bz - az) * u
        for (let y = y0; y < y1; y += 5) {
          const top = Math.min(y + 5, y1)
          if (roadThrough(x, y, top, z)) continue
          stone.box(len / n + 0.05, top - y, 1.4, x, (y + top) / 2, z, (q + y) % 3 ? 0x6a6660 : 0x5e5a56, -yaw)
          if (windows && q % 2 === 1 && top - y > 4 && y > y0) {
            winLit.push(new THREE.Matrix4().compose(new THREE.Vector3(x + ox * 0.75, y + 2.6, z + oz * 0.75), new THREE.Quaternion().setFromEuler(new THREE.Euler(0, -yaw, 0)), new THREE.Vector3(1.6, 2.8, 1)))
            winCols.push(new THREE.Color(d.rand() < 0.4 ? 0x0a0a0c : d.rand() < 0.7 ? 0xffb05a : 0xffd890).multiplyScalar(d.rand() < 0.4 ? 0.2 : 2.2))
          }
        }
      }
    }
    // ── the main block's outer walls, with the road's doors left open
    const { x0, x1, z0, z1 } = HOUSE
    const base = 2
    wallRun(x0, z1, x1, z1, base, HOUSE.wall, true, 0, 1)
    wallRun(x0, z0, x1, z0, base, HOUSE.wall, true, 0, -1)
    wallRun(x0, z0, x0, z1, base, HOUSE.wall, true, -1, 0)
    wallRun(x1, z0, x1, z1, base, HOUSE.wall, true, 1, 0)
    // the plinth and the steps up to it
    // (not over the cellar, which runs along the north side)
    stone.box(x1 - x0 + 4, 4, z1 + 2 - (z0 + 12), 0, 0.5, (z0 + 12 + z1 + 2) / 2, 0x4a4844)
    // gabled roof, towers at the corners, chimneys
    const roofGeo = new THREE.CylinderGeometry(1, 1, 1, 3, 1)
    slate.add(roofGeo, trs(0, HOUSE.wall + 7, (z0 + z1) / 2, 0, new THREE.Vector3(14, x1 - x0 + 2, 32), 0, Math.PI / 2), 0x2a2c34)
    for (const [tx, tz] of [[x0, z0], [x1, z0], [x0, z1], [x1, z1]]) {
      // (the two over the cellar start above its vault)
      const foot = tz === z0 ? 6.5 : 0
      stone.add(new THREE.CylinderGeometry(6, 6.5, HOUSE.wall + 10 - foot, 14), trs(tx!, (HOUSE.wall + 10 + foot) / 2, tz!), 0x5e5a56)
      slate.add(new THREE.ConeGeometry(7.4, 16, 14), trs(tx!, HOUSE.wall + 18, tz!), 0x262830)
      // (from the ground up: the cellar runs under the house)
      w.addPost(tx!, tz!, 6.6, 1e6, CELLAR_CLEAR)
    }
    for (const cx of [-30, 0, 30]) stone.box(3, 12, 3, cx, HOUSE.wall + 12, (z0 + z1) / 2 + 8, 0x4e4a46)
    // the east wing: lower, with a flat terrace roof the road runs across
    wallRun(WING.x0, WING.z1, WING.x1, WING.z1, base, WING.top - 0.6, true, 0, 1)
    wallRun(WING.x0, WING.z0, WING.x1, WING.z0, base, WING.top - 0.6, true, 0, -1)
    wallRun(WING.x1, WING.z0, WING.x1, WING.z1, base, WING.top - 0.6, false)
    stone.box(WING.x1 - WING.x0, 1, WING.z1 - WING.z0, (WING.x0 + WING.x1) / 2, WING.top - 0.5, (WING.z0 + WING.z1) / 2, 0x4a4844)
    for (let x = WING.x0 + 2; x < WING.x1; x += 2.4) for (const z of [WING.z0 + 0.6, WING.z1 - 0.6]) stone.post(0.25, 0.3, 1.2, x, WING.top, z, 0x7a7670, 6)
    // solid walls for the outside of the house (the road's doors stay open)
    for (const [ax, az, bx, bz, top] of [[x0, z1, x1, z1, 1e6], [x0, z0, x1, z0, 1e6], [WING.x0, WING.z1, WING.x1, WING.z1, WING.top - 1.5], [WING.x0, WING.z0, WING.x1, WING.z0, WING.top - 1.5]] as const) {
      // in short pieces, none where a road goes through (a single long box left
      // an invisible wall across the gallery)
      for (let x = ax; x < bx; x += 3) {
        const mx = Math.min(x + 1.5, bx)
        const cut = [0, 4].some((b) => { const cc = b ? c.branches[0]! : c; return cc.samples.some((p, i) => p.y > 1 && Math.abs(p.x - mx) < 5 && Math.abs(p.z - az) < cc.widths[i]! / 2 + 3) })
        if (!cut) w.addBox(mx, (az + bz) / 2, 1.6, 1, 0, top, CELLAR_CLEAR)
      }
    }
    w.addBox(x0, (z0 + z1) / 2 - 22, 1, 8, 0, 30, CELLAR_CLEAR)
    // (the north side of the west wall is left open: the gallery comes through it)

    // ── the great hall: panelled walls each side of the ramp, a ceiling, chandeliers
    const chand: THREE.Vector3[] = [], sconces: THREE.Vector3[] = []
    for (let i = 0; i < c.count; i += 2) {
      const p = c.samples[i]!
      if (!(p.x > x0 - 1 && p.x < x1 + 1 && Math.abs(p.z - HALL_Z) < 20)) continue
      const t = c.tangents[i]!, r = c.rights[i]!, half = c.widths[i]! / 2, yaw = Math.atan2(-t.x, -t.z)
      for (const s of [-1, 1]) {
        const wx = p.x + r.x * s * (half + 2.2), wz = p.z + r.z * s * (half + 2.2)
        // no panel where a side way leaves or joins
        if ([c.branches[0]!, c.branches[3]!].some((b) => b.samples.some((q, j) => Math.abs(q.y - p.y) < 8 && Math.hypot(q.x - wx, q.z - wz) < b.widths[j]! / 2 + 2.2))) continue
        wood.box(0.8, p.y + 10 - base, 4.2, wx, (p.y + 10 + base) / 2, wz, 0x7a5236, yaw)
        dark.box(0.3, 1, 4.2, wx - r.x * s * 0.5, p.y + 3.2, wz - r.z * s * 0.5, 0x6a4a1a, yaw)
        w.addBox(wx, wz, 0.5, 2.2, yaw)
      }
      dark.box(c.widths[i]! + 6, 0.6, 4.2, p.x, p.y + 10.3, p.z, 0x24160e, yaw)
      // the floor under the ramp
      wood.box(c.widths[i]! + 5, Math.max(0.5, p.y - base), 4.2, p.x, (p.y + base) / 2 - 0.3, p.z, 0x2a1a10, yaw)
      if (i % 16 === 0) chand.push(new THREE.Vector3(p.x, p.y + 7.6, p.z))
      if (i % 8 === 4) for (const s of [-1, 1]) sconces.push(new THREE.Vector3(p.x + r.x * s * (half + 1.6), p.y + 4.2, p.z + r.z * s * (half + 1.6)))
    }
    place(k, stone, surface('stone', { rough: 0.85 }))
    place(k, slate, surface('stone', { rough: 0.6 }))
    place(k, wood, surface('wood'))
    place(k, dark, surface('wood', { rough: 0.5 }))
    // portraits down both walls
    const portraits: THREE.Mesh[] = []
    for (let q = 0; q < 3; q++) {
      const tex = portraitTexture(q)
      const mats: THREE.Matrix4[] = []
      for (let i = q * 6; i < c.count; i += 18) {
        const p = c.samples[i]!
        if (!(p.x > x0 + 4 && p.x < x1 - 4 && Math.abs(p.z - HALL_Z) < 20)) continue
        const t = c.tangents[i]!, r = c.rights[i]!, half = c.widths[i]! / 2, yaw = Math.atan2(-t.x, -t.z)
        for (const s of [-1, 1]) mats.push(new THREE.Matrix4().compose(new THREE.Vector3(p.x + r.x * s * (half + 1.7), p.y + 5.2, p.z + r.z * s * (half + 1.7)), new THREE.Quaternion().setFromEuler(new THREE.Euler(0, yaw + (s > 0 ? -Math.PI / 2 : Math.PI / 2), 0)), new THREE.Vector3(2.4, 3, 1)))
      }
      if (mats.length) portraits.push(d.instanced(new THREE.PlaneGeometry(1, 1), new THREE.MeshStandardMaterial({ map: tex, roughness: 0.6 }), mats, false))
    }
    // chandeliers: brass rings with candle flames
    const chandG = new Mesher()
    chandG.add(new THREE.TorusGeometry(2.4, 0.12, 6, 24), trs(0, 0, 0, 0, 1, Math.PI / 2), 0x8a6a2a).post(0.05, 0.05, 2.8, 0, 0, 0, 0x2a2a2a, 4)
    const chandMesh = d.instanced(chandG.build(), surface('metal', { metal: 0.9, rough: 0.3 }), chand.map((v) => trs(v.x, v.y, v.z)), false)
    const flames: THREE.Matrix4[] = []
    for (const v of chand) for (let q = 0; q < 10; q++) flames.push(trs(v.x + Math.cos(q * 0.628) * 2.4, v.y + 0.4, v.z + Math.sin(q * 0.628) * 2.4, 0, new THREE.Vector3(0.12, 0.3, 0.12)))
    const flameMat = glow(4, 2.2, 0.8)
    d.instanced(new THREE.SphereGeometry(1, 6, 4), flameMat, flames, false)
    for (const v of chand) glowStreak(k, v.x, v.y - 7.4, v.z, 0, new THREE.Color(1, 0.6, 0.3).multiplyScalar(0.35), 16, 16)
    void chandMesh
    // candle sconces down the walls, each throwing a warm wash on the panelling
    d.instanced(new THREE.SphereGeometry(1, 6, 4), flameMat, sconces.map((v) => trs(v.x, v.y, v.z, 0, new THREE.Vector3(0.14, 0.32, 0.14))), false)
    const wash = new THREE.MeshBasicMaterial({ map: softDot(), color: new THREE.Color(0.9, 0.5, 0.22), transparent: true, opacity: 0.55, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false })
    for (const v of sconces) {
      const m = new THREE.Mesh(new THREE.PlaneGeometry(6, 7), wash)
      m.position.copy(v)
      m.lookAt(v.x, v.y, HALL_Z)
      m.position.z += Math.sign(HALL_Z - v.z) * 0.3
      root.add(m)
    }

    // lit windows all over the house
    d.instanced(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ color: 0xffffff, toneMapped: false, side: THREE.DoubleSide }), winLit, false, winCols)

    // ── the grounds: graveyard, crypt, hedges, iron fence, dead trees, pumpkins
    const graves: THREE.Matrix4[] = [], stoneCols: THREE.Color[] = []
    for (let q = 0; q < 160; q++) {
      const x = 140 + d.rand() * 110, z = -260 + d.rand() * 150
      if (d.roadGap(x, z) < 6 || w.blocked(x, z, 1)) continue
      const y = w.terrainAt(x, z), tall = 1 + d.rand() * 1.4
      graves.push(trs(x, y + tall / 2 - 0.2, z, (d.rand() - 0.5) * 0.4 + 1.57, new THREE.Vector3(0.9, tall, 0.25), (d.rand() - 0.5) * 0.25))
      stoneCols.push(new THREE.Color(0x6a6a66).multiplyScalar(0.7 + d.rand() * 0.5))
      w.addPost(x, z, 0.5)
    }
    d.instanced(lumpy(new THREE.BoxGeometry(1, 1, 1, 2, 3, 1), 0.04, 3, 2), surface('stone'), graves, true, stoneCols)
    // (no crypt: its tall triangular roof stood out as an odd shape by the road)
    // the hedge maze: tall clipped walls tight either side
    const hedge = new Mesher()
    const maze = c.branches[1]!
    galleryDoors(k, c.branches[0]!)
    for (let i = 6; i < maze.count - 6; i += 3) {
      const p = maze.samples[i]!, r = maze.rights[i]!, t = maze.tangents[i]!, half = maze.widths[i]! / 2
      for (const s of [-1, 1]) {
        const x = p.x + r.x * s * (half + 2.4), z = p.z + r.z * s * (half + 2.4)
        if (k.circuit.roadAt(x, z, p.y + 1, { i: -1, lat: 0, y: 0 })) continue
        hedge.box(2, 3.4, 6.6, x, w.terrainAt(x, z) + 1.5, z, [0x2a3a22, 0x24341e][i % 2]!, Math.atan2(-t.x, -t.z))
        w.addBox(x, z, 1, 3.2, Math.atan2(-t.x, -t.z))
      }
    }
    // and the maze's own dead ends and walls, seen over the hedge tops
    for (let q = 0; q < 70; q++) {
      const x = 320 + d.rand() * 110, z = -80 + d.rand() * 200
      if (d.roadGap(x, z) < 5) continue
      const yaw = d.rand() < 0.5 ? 0 : Math.PI / 2
      hedge.box(2, 3.4, 8 + d.rand() * 10, x, w.terrainAt(x, z) + 1.5, z, 0x26361f, yaw)
    }
    place(k, hedge, surface('rock', { rough: 1 }))
    // iron fence and gate posts round the drive
    const fence = new Mesher()
    for (let i = 0; i < c.count; i += 2) {
      const p = c.samples[i]!
      if (c.raised[i] || p.x > -200 || p.z < -215) continue
      const r = c.rights[i]!
      for (const s of [-1, 1]) {
        const x = p.x + r.x * s * (c.widths[i]! / 2 + 6), z = p.z + r.z * s * (c.widths[i]! / 2 + 6)
        if (d.roadGap(x, z) < 4) continue
        fence.post(0.05, 0.05, 2.4, x, w.terrainAt(x, z), z, 0x18181c, 4)
        fence.add(new THREE.ConeGeometry(0.12, 0.4, 4), trs(x, w.terrainAt(x, z) + 2.5, z), 0x18181c)
      }
    }
    place(k, fence, surface('metal', { rough: 0.6 }), false)
    forest(k, 'spooky', d.spots(110, 6, 110, { clear: 7, test: (x, z) => !inHouse(x, z, 10) }), { scale: [0.9, 1.5] })
    forest(k, 'spooky', d.spots(120, 60, 300, { clear: 30, test: (x, z) => !inHouse(x, z, 30) }), { scale: [1.1, 1.7], solid: 0 })
    grass(k, { density: 2.2, reach: 20, height: [0.5, 1.1], colors: [0x4a5238, 0x3e4630, 0x56583e], test: (x, z, y) => y > 0 && !inHouse(x, z, 6) })
    d.prop('dead_tree_trunk_02', d.spots(18, 8, 50, { clear: 8, test: (x, z) => !inHouse(x, z, 10) }).map((s) => trs(s.x, s.y, s.z, d.rand() * 6, 1.4 + d.rand())), 1)
    d.prop('rock_moss_set_01', d.spots(24, 6, 40, { clear: 6, test: (x, z) => !inHouse(x, z, 10) }).map((s) => trs(s.x, s.y, s.z, d.rand() * 6, 1.5 + d.rand())), 1)
    crates(d, d.spots(12, 2, 7, { from: 0.02, to: 0.2, clear: 1.6 }), 0x6a5a48)
    // pumpkins glowing by the drive
    const pumpkins: THREE.Matrix4[] = []
    for (const s of d.spots(40, 2.5, 8, { clear: 2, test: (x, z) => !inHouse(x, z, 4) })) pumpkins.push(trs(s.x, s.y + 0.35, s.z, d.rand() * 6, new THREE.Vector3(0.7, 0.55, 0.7)))
    d.instanced(lumpy(new THREE.SphereGeometry(1, 12, 8), 0.08, 3, 5), glow(2.6, 0.9, 0.12), pumpkins, false)
    mist(k, d.spots(50, 4, 90, { clear: 2 }).map((s) => s.setY(s.y + 1.4)), [18, 34], 0x9aa4b8, 0.2)

    // (no boathouse on the inlet: its black triangular roof was taken out on request)

    // the moon
    const moon = new THREE.Mesh(new THREE.SphereGeometry(60, 24, 16), new THREE.MeshBasicMaterial({ color: new THREE.Color(1.6, 1.6, 1.5), fog: false, toneMapped: false }))
    moon.position.set(-900, 700, -1600)
    root.add(moon)

    // ── the storm
    const flash = new THREE.DirectionalLight(0xc8d4ff, 0)
    flash.position.set(-200, 400, -300)
    root.add(flash)
    const rain = drift(k, 420, 0xb8c4d8, 2.2, 32, true)
    let wetness = 0.3
    let nextBolt = 5, boltT = 0
    k.onFrame((f) => {
      flameMat.color.setRGB(3.6 + Math.sin(f.time * 17) * 0.5, 2 + Math.sin(f.time * 13) * 0.3, 0.8)
      const storm = f.lap >= 2
      // rain from the start: light, then steadily a little harder to lap 3
      const hard = f.lap >= 3 ? 0.85 : f.lap >= 2 ? 0.58 : 0.32
      wetness += (hard - wetness) * Math.min(1, f.dt * 0.15)
      ;(rain.material as THREE.PointsMaterial).opacity = wetness
      // no rain under a roof: in the turning gallery, in the house, down the cellar
      const cam = f.camera.position, pl = f.racers[0]?.racer
      const inGallery = Math.abs(cam.x - GAL.x) < GAL.shell + 1.5 && cam.z < GAL.z0 + 4 && cam.z > GAL.z1 - 4 && cam.y < GAL.axis + GAL.shell + 1
      const inside = inGallery || (inHouse(cam.x, cam.z, -1) && cam.y < HOUSE.wall) || (!!pl && !!pl.path.tunnel[pl.pi] && cam.y < pl.car.position.y + 6)
      rain.visible = !inside
      if (storm && f.time > nextBolt) { nextBolt = f.time + 3 + Math.random() * 6; boltT = 0.5 }
      boltT -= f.dt
      flash.intensity = boltT > 0 ? (Math.sin(boltT * 60) > 0 ? 6 : 1) * boltT * 2 : 0
      k.road.wet.value = 0.4 + wetness * 0.5
    })
    void portraits
    cellar(k, c.branches[3]!)
    mazeShift(k, c.branches[1]!)
  },
}

/**
 * The gallery's doors: a pair of tall doors across the corridor that swing
 * shut for a few seconds at a time, with a lamp that warns before they go.
 * Rivals only take the gallery when the doors will still be open when they
 * get there.
 */
function galleryDoors(k: BuildKit, gal: Circuit): void {
  const { world: w, root } = k
  const i = Math.floor(gal.count * 0.55), p = gal.samples[i]!, r = gal.rights[i]!, t = gal.tangents[i]!
  const half = gal.widths[i]! / 2 + 0.6, yaw = Math.atan2(-t.x, -t.z)
  const doorMat = surface('wood', { rough: 0.6 })
  const leaves = [-1, 1].map((sd) => {
    const hinge = new THREE.Group()
    hinge.position.set(p.x + r.x * sd * half, p.y, p.z + r.z * sd * half)
    hinge.rotation.y = yaw
    const leaf = new THREE.Mesh(new THREE.BoxGeometry(half, 7, 0.4), doorMat)
    leaf.position.set(-sd * half / 2, 3.5, 0)
    leaf.castShadow = true
    hinge.add(leaf)
    root.add(hinge)
    return { hinge, sd }
  })
  const lamp = new THREE.Mesh(new THREE.SphereGeometry(0.5, 8, 6), glow(4, 0.4, 0.2))
  lamp.position.set(p.x, p.y + 8, p.z)
  root.add(lamp)
  const lampMat = lamp.material as THREE.MeshBasicMaterial
  const solid: Solid = { x: p.x, z: p.z, r: half + 1, hx: half, hz: 0.5, cos: Math.cos(yaw), sin: Math.sin(yaw), top: -1e6 }
  w.movers.push(solid)
  let ph = 0
  k.onFrame((f) => {
    const cycle = f.lap >= 2 ? 14 : 17
    ph = (ph + f.dt) % cycle
    const shutAt = cycle - 3.5, warn = shutAt - 1.2
    const shut = ph > shutAt, u = shut ? Math.min(1, (ph - shutAt) / 0.4) : ph < 0.6 ? 1 - ph / 0.6 : 0
    for (const l of leaves) l.hinge.rotation.y = yaw + l.sd * (1 - u) * 1.45
    solid.top = u > 0.6 ? p.y + 8 : -1e6
    lampMat.color.setRGB(ph > warn ? (Math.sin(f.time * 12) > 0 ? 5 : 0.4) : 0.3, ph > warn ? 0.4 : 2.4, 0.3)
    // open long enough for a rival deciding now to get through?
    const openFor = ph < warn ? warn - ph : 0
    gal.join!.odds = openFor > 5.5 ? 0.75 : 0
  })
}

/**
 * The cellars: a stone vault under the hall, lit by candles in niches. Its
 * mouth is boarded over with the old floor until lap 2, when the boards give
 * way in a cloud of dust and the route opens.
 */
function cellar(k: BuildKit, cel: Circuit): void {
  const { world: w, root } = k
  const vault = new Mesher(), trim = new Mesher(), roofs = new Mesher(), lamps = new Mesher()
  let mouth = -1, tail = -1
  for (let i = 0; i < cel.count; i++) if (cel.tunnel[i]) { if (mouth < 0) mouth = i; tail = i }
  // the section: upright walls to head height, then a round arch. n steps from the left foot over to the right
  const SEC = 16
  const section = (n: number, hw: number, out: number): [number, number] => {
    const W = hw + 1.5 + out, spring = 3.2, top = 6.6 + out
    if (n === 0) return [-W, -1.4]
    if (n === SEC) return [W, -1.4]
    const a = Math.PI * (1 - (n - 1) / (SEC - 2))
    return [Math.cos(a) * W, spring + Math.sin(a) * (top - spring)]
  }
  const strip = (from: number, to: number, out: number, inward: boolean): THREE.BufferGeometry => {
    const pos: number[] = [], uv: number[] = [], idx: number[] = []
    const rows: number[] = []
    for (let i = from; i <= to; i += 1) rows.push(i)
    rows.forEach((i, row) => {
      const p = cel.samples[i]!, r = cel.rights[i]!, hw = cel.widths[i]! / 2
      for (let n = 0; n <= SEC; n++) {
        const [x, y] = section(n, hw, out)
        pos.push(p.x + r.x * x, p.y + y, p.z + r.z * x)
        uv.push(row * 0.5, n * 0.5)
      }
      if (row) for (let n = 0; n < SEC; n++) {
        const o = (row - 1) * (SEC + 1) + n, e = row * (SEC + 1) + n
        if (inward) idx.push(o, e, o + 1, o + 1, e, e + 1)
        else idx.push(o, o + 1, e, o + 1, e + 1, e)
      }
    })
    const g = new THREE.BufferGeometry()
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3))
    g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2))
    g.setIndex(idx)
    g.computeVertexNormals()
    return g
  }
  const ID = new THREE.Matrix4()
  const M = k.circuit
  const clearOfMain = (x: number, z: number, rad: number): boolean => M.samples.every((q, j) => q.y > 14 || Math.hypot(q.x - x, q.z - z) > M.widths[j]! / 2 + rad) && k.circuit.branches.every((o) => o === cel || o.samples.every((q, j) => Math.hypot(q.x - x, q.z - z) > o.widths[j]! / 2 + rad))
  vault.add(strip(mouth, tail, 0, true), ID, 0x6a625a)
  vault.add(strip(mouth, tail, 1.1, false), ID, 0x5a5650)
  // moulded ribs, and a lantern on a bracket between each pair
  for (let i = mouth + 8; i < tail - 4; i += 9) {
    trim.add(strip(i, i + 1, -0.45, true), ID, 0x8a8078)
    const p = cel.samples[i]!, r = cel.rights[i]!, t = cel.tangents[i]!, hw = cel.widths[i]! / 2, yaw = Math.atan2(-t.x, -t.z)
    for (const q of [i, i + 1]) {
      // the rib's two faces
      const pp = cel.samples[q]!, rr = cel.rights[q]!, fp: number[] = [], fi: number[] = []
      for (let n = 0; n <= SEC; n++) for (const o of [-0.45, 0.1]) { const [x, y] = section(n, hw, o); fp.push(pp.x + rr.x * x, pp.y + y, pp.z + rr.z * x) }
      for (let n = 0; n < SEC; n++) { const o = n * 2; fi.push(o, o + 1, o + 2, o + 1, o + 3, o + 2) }
      const g = new THREE.BufferGeometry()
      g.setAttribute('position', new THREE.Float32BufferAttribute(fp, 3))
      g.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array((fp.length / 3) * 2), 2))
      g.setIndex(fi)
      g.computeVertexNormals()
      trim.add(g, ID, 0x7a7068)
    }
    const li = Math.min(tail - 1, i + 5), lp = cel.samples[li]!, lr = cel.rights[li]!
    for (const sd of [-1, 1]) {
      const x = lp.x + lr.x * sd * (hw + 1.1), z = lp.z + lr.z * sd * (hw + 1.1)
      trim.box(0.5, 0.12, 0.12, x + lr.x * sd * 0.2, lp.y + 4, z + lr.z * sd * 0.2, 0x1c1a1a, yaw)
      trim.box(0.5, 0.1, 0.5, x, lp.y + 3.95, z, 0x1c1a1a, yaw)
      trim.box(0.5, 0.1, 0.5, x, lp.y + 3.2, z, 0x1c1a1a, yaw)
      lamps.box(0.34, 0.66, 0.34, x, lp.y + 3.57, z, 0xffffff, yaw)
    }
    void p
  }
  // a stone floor under the road, out past both mouths
  for (let i = Math.max(0, mouth - 5); i <= Math.min(cel.count - 1, tail + 5); i += 2) {
    const p = cel.samples[i]!, t = cel.tangents[i]!, yaw = Math.atan2(-t.x, -t.z)
    vault.box(cel.widths[i]! + 3.4, 0.8, 4.6, p.x, p.y - 0.85, p.z, 0x4a4640, yaw)
  }
  // a gatehouse at each end: a wall with the arch through it between two square towers
  for (const [e, dir, tall] of [[mouth, 1, 11], [tail, -1, 8.6]] as const) {
    const p = cel.samples[e]!, r = cel.rights[e]!, t = cel.tangents[e]!, hw = cel.widths[e]! / 2, yaw = Math.atan2(-t.x, -t.z)
    const ox = t.x * dir * 0.6, oz = t.z * dir * 0.6
    // the face: from the arch out to a straight-topped wall, front and back
    const W = hw + 3.4, H = tall - 2
    for (const face of [-1.2, 1.2]) {
      const fp: number[] = [], fu: number[] = [], fi: number[] = []
      for (let n = 0; n <= SEC; n++) {
        const [x, y] = section(n, hw, 0)
        // out to the outer edge: straight up the sides, along the top
        let ex: number, ey: number
        if (n === 0 || n === SEC) { ex = Math.sign(x) * W; ey = -1.4 } else {
          const a = Math.PI * (1 - (n - 1) / (SEC - 2)), s2 = Math.max(Math.abs(Math.cos(a)), Math.abs(Math.sin(a)))
          ex = (Math.cos(a) / s2) * W; ey = 3.2 + (Math.sin(a) / s2) * (H - 3.2)
        }
        for (const [qx, qy] of [[x, y], [ex, ey]] as const) {
          fp.push(p.x + ox + r.x * qx + t.x * face, p.y + qy, p.z + oz + r.z * qx + t.z * face)
          fu.push(qx * 0.2, qy * 0.2)
        }
      }
      for (let n = 0; n < SEC; n++) { const o = n * 2; fi.push(o, o + 1, o + 2, o + 1, o + 3, o + 2) }
      const g = new THREE.BufferGeometry()
      g.setAttribute('position', new THREE.Float32BufferAttribute(fp, 3))
      g.setAttribute('uv', new THREE.Float32BufferAttribute(fu, 2))
      g.setIndex(fi)
      g.computeVertexNormals()
      vault.add(g, ID, 0x6a645c)
    }
    // inside of the arch through the wall, its coping, battlements and keystone
    trim.box(W * 2, 0.6, 3.2, p.x + ox, p.y + H + 0.2, p.z + oz, 0x7a746a, yaw)
    for (let q = -W + 0.8; q <= W - 0.8; q += 2) trim.box(1.1, 1, 2.6, p.x + ox + r.x * q, p.y + H + 1, p.z + oz + r.z * q, 0x6e685e, yaw)
    trim.box(1.3, 1.8, 3, p.x + ox, p.y + 7.3, p.z + oz, 0x8a8278, yaw)
    for (const sd of [-1, 1]) {
      const x = p.x + ox + r.x * sd * (hw + 4.4), z = p.z + oz + r.z * sd * (hw + 4.4)
      if (!clearOfMain(x, z, 3)) continue
      vault.box(3.6, tall + 4, 4.4, x, p.y + tall / 2 - 2, z, 0x605a52, yaw)
      trim.box(4.2, 0.6, 5, x, p.y + tall + 0.2, z, 0x7a746a, yaw)
      roofs.add(new THREE.ConeGeometry(3.3, 4.6, 4), trs(x, p.y + tall + 2.7, z, yaw + Math.PI / 4), 0x2a2c34)
      // a lantern on its front
      const fx = x - t.x * dir * 2.5 - r.x * sd * 0.6, fz = z - t.z * dir * 2.5 - r.z * sd * 0.6
      trim.box(0.7, 0.14, 0.7, fx, p.y + 5.1, fz, 0x1c1a1a, yaw)
      lamps.box(0.46, 0.9, 0.46, fx, p.y + 4.55, fz, 0xffffff, yaw)
      w.addBox(x, z, 1.8, 2.2, yaw)
    }
  }
  // solid masonry between the vault and the house that stands on it
  vault.box(HOUSE.x1 - HOUSE.x0, 5, 19, 0, 10, -227, 0x57534e)
  const stoneMat = surface('stone', { rough: 0.9 })
  stoneMat.side = THREE.DoubleSide
  // (deep under the house no moonlight reaches it: the stone carries a little of its own, so the way reads)
  stoneMat.emissive.set(0x2c2016)
  for (const m of [place(k, vault, stoneMat), place(k, trim, stoneMat), place(k, roofs, surface('stone', { rough: 0.6 }))]) m.userData['keep'] = true
  const lm = new THREE.Mesh(lamps.build(), glow(3.4, 2, 0.8))
  lm.userData['keep'] = true
  root.add(lm)
  // the house's walls and towers stand on the ground over the vault: they
  // block cars up there, never a car driving through the cellar beneath
  for (let i = 0; i < cel.count; i += 3) {
    if (!cel.tunnel[i]) continue
    const p = cel.samples[i]!, half = cel.widths[i]! / 2
    for (const s of w.solidsNear(p.x, p.z, half + 8)) {
      if (s.floor !== undefined || s.top < p.y + 2) continue
      if (w.overlaps(s, p.x, p.z, half)) s.floor = p.y + 2
    }
  }
  const pool = softDot()
  // candlelight lying on the floor all the way through, and a lit line down each edge
  const edge = new Mesher()
  for (let i = 0; i < cel.count; i += 2) {
    if (!cel.tunnel[i]) continue
    const p = cel.samples[i]!, r = cel.rights[i]!, t = cel.tangents[i]!, h = cel.widths[i]! / 2 - 0.2, yaw = Math.atan2(-t.x, -t.z)
    for (const sd of [-1, 1]) edge.box(0.2, 0.12, 3.4, p.x + r.x * sd * h, p.y + 0.1, p.z + r.z * sd * h, 0xffffff, yaw)
    if (i % 6 === 0) glowStreak(k, p.x, p.y + 0.12, p.z, yaw, new THREE.Color(1, 0.62, 0.3).multiplyScalar(0.4), 22, 17)
  }
  const em = new THREE.Mesh(edge.build(), glow(2.6, 1.5, 0.6))
  em.userData['keep'] = true
  root.add(em)
  for (let i = 0; i < cel.count; i += 10) {
    if (!cel.tunnel[i]) continue
    const p = cel.samples[i]!, r = cel.rights[i]!, sd = (i / 10) % 2 ? 1 : -1, R = cel.widths[i]! / 2 + 1.2
    const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: pool, color: 0xffa040, transparent: true, opacity: 0.55, blending: THREE.AdditiveBlending, depthWrite: false }))
    sp.position.set(p.x + r.x * sd * R, p.y + 3, p.z + r.z * sd * R)
    sp.scale.setScalar(9)
    root.add(sp)
  }
  if (mouth < 0) return
  // the old floor boarded across the mouth
  const p = cel.samples[mouth]!, t = cel.tangents[mouth]!, yaw = Math.atan2(-t.x, -t.z), half = cel.widths[mouth]! / 2 + 1
  const boards = new Mesher()
  for (let q = 0; q < 7; q++) boards.box(half * 2, 0.9, 0.25, 0, 0.5 + q * 1.05, (q % 2) * 0.2, [0x5a4030, 0x4a3426, 0x6a4a34][q % 3]!, 0, 0, (q % 3 - 1) * 0.04)
  for (const sd of [-1, 1]) boards.box(0.5, 8, 0.5, sd * (half - 0.6), 4, -0.3, 0x3a2a1e)
  const lid = new THREE.Mesh(boards.build(), surface('wood', { rough: 0.8 }))
  const hinge = new THREE.Group()
  hinge.position.set(p.x, p.y, p.z)
  hinge.rotation.y = yaw
  hinge.add(lid)
  root.add(hinge)
  const solid: Solid = { x: p.x, z: p.z, r: half + 1, hx: half, hz: 0.6, cos: Math.cos(yaw), sin: Math.sin(yaw), top: p.y + 9 }
  w.movers.push(solid)
  const dust = Array.from({ length: 14 }, (_, q) => {
    const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: pool, color: 0xb8a890, transparent: true, opacity: 0, depthWrite: false }))
    sp.position.set(p.x + Math.sin(q * 2.4) * half, p.y + 1, p.z + Math.cos(q * 2.4) * 2)
    root.add(sp)
    return sp
  })
  let fall = 0
  k.onFrame((f) => {
    const open = f.lap >= 2
    cel.join!.odds = open && fall > 0.6 ? 0.5 : 0
    cel.shut = !open
    if (!open) { fall = 0; hinge.rotation.x = 0; lid.visible = true; solid.top = p.y + 9; return }
    solid.top = -1e6
    if (fall >= 2.5) { lid.visible = false; return }
    fall += f.dt
    // the boards topple forward into the dark and the dust billows out
    hinge.rotation.x = -Math.min(1.5, fall * fall * 1.6)
    hinge.position.y = p.y - Math.max(0, fall - 0.8) * 3
    dust.forEach((sp, q) => {
      const u = Math.min(1, fall / 2.5)
      sp.material.opacity = 0.5 * (1 - u)
      sp.scale.setScalar(3 + u * 12)
      sp.position.y = p.y + 1 + u * (3 + (q % 4))
    })
  })
}

/**
 * The maze shifts: at two places a hedge closes one half of the way
 * through, and which half changes every lap. As a lap turns, the hedges
 * sink into the ground and grow back up in their new places, so the line
 * through the maze is different each time round.
 */
function mazeShift(k: BuildKit, maze: Circuit): void {
  const { world: w, root } = k
  const hedgeMat = new THREE.MeshStandardMaterial({ color: 0x2e4a2a, roughness: 0.95 })
  // (not on the bend in the middle, where a rival can't see round to the open side)
  const blocks = [0.28, 0.8].map((u) => {
    const i = Math.floor(maze.count * u), p = maze.samples[i]!, r = maze.rights[i]!, t = maze.tangents[i]!
    const half = maze.widths[i]! / 2, yaw = Math.atan2(-t.x, -t.z), bw = half - 0.8
    const m = new THREE.Mesh(new THREE.BoxGeometry(bw, 3.6, 3), hedgeMat)
    m.castShadow = true
    m.userData['keep'] = true
    m.rotation.y = yaw
    root.add(m)
    const solid: Solid = { x: p.x, z: p.z, r: bw, hx: bw / 2, hz: 1.6, cos: Math.cos(yaw), sin: Math.sin(yaw), top: -1e6 }
    w.movers.push(solid)
    return { i, m, solid, p, r, bw, half, side: 1 }
  })
  let lap = -1, grow = 1, seed = 7
  k.onFrame((f) => {
    if (f.lap !== lap) {
      lap = f.lap
      grow = 0
      // a fresh layout: never the same side three times running, and the first one alternates
      blocks.forEach((b, q) => { seed = (seed * 1103515245 + 12345) & 0x7fffffff; b.side = q === 0 ? (lap % 2 ? 1 : -1) : seed % 2 ? 1 : -1 })
    }
    grow = Math.min(1, grow + f.dt * 0.6)
    for (const b of blocks) {
      for (const o of f.racers) { const a = b.i - o.racer.pi; if (o.racer.path === maze && a > -3 && a < 50) o.racer.lineHint = -b.side * b.half * 0.6 }
      // flush with the edge: the open half is a clear lane and a bit
      const lat = b.side * (b.half - b.bw / 2 + 0.6)
      const x = b.p.x + b.r.x * lat, z = b.p.z + b.r.z * lat
      // sink, then rise in the new place
      const h = grow < 0.5 ? 0 : (grow - 0.5) * 2
      b.m.position.set(x, b.p.y - 3.6 + h * 3.6 + 1.8, z)
      b.solid.x = x
      b.solid.z = z
      b.solid.top = h > 0.6 ? b.p.y + 3.6 : -1e6
    }
  })
}

/**
 * The Long Gallery, built round the road: a barrel-vaulted hall that stays
 * put while the road rolls round inside it. Its furniture keeps to the real
 * floor and ceiling: chandeliers hang from the vault, tables and clocks stand
 * on the carpet, portraits hang on the walls. Up on the ceiling, the dining
 * room hangs over your head.
 */
function longGallery(k: BuildKit): (f: FrameInfo) => void {
  const { root, world: w, circuit: c } = k
  const { x, z0, z1, axis: ay, shell: S } = GAL
  const len = z0 - z1, zc = (z0 + z1) / 2
  // everything that rolls hangs off this pivot on the hall's long axis
  const hall = new THREE.Group()
  hall.position.set(x, ay, zc)
  root.add(hall)
  root.updateMatrixWorld(true)
  const into = (o: THREE.Object3D) => { hall.attach(o); o.userData['keep'] = true }
  // the vault: a long cylinder, damask walls, seen from inside and out
  const wallTex = canvasTexture(256, 256, (g, W, H) => {
    g.fillStyle = '#3a2a30'; g.fillRect(0, 0, W, H)
    for (let q = 0; q < 8; q++) { g.fillStyle = q % 2 ? '#43303a' : '#38282e'; g.fillRect(q * W / 8, 0, W / 8, H) }
    g.fillStyle = '#6a5038'; g.fillRect(0, H * 0.48, W, 6)
    g.fillStyle = 'rgba(200,160,90,0.18)'
    for (let q = 0; q < 16; q++) { g.beginPath(); g.ellipse((q % 4) * W / 4 + W / 8, Math.floor(q / 4) * H / 4 + H / 8, 9, 14, 0, 0, 6.3); g.fill() }
  })
  wallTex.wrapS = wallTex.wrapT = THREE.RepeatWrapping
  wallTex.repeat.set(16, 10)
  const vault = new THREE.Mesh(new THREE.CylinderGeometry(S, S, len, 48, 1, true), new THREE.MeshStandardMaterial({ map: wallTex, roughness: 0.85, side: THREE.DoubleSide }))
  vault.rotation.x = Math.PI / 2
  vault.position.set(x, ay, zc)
  root.add(vault)
  into(vault)
  // gilt ribs round the vault
  const ribs = new Mesher()
  for (let z = z0 - 4; z > z1 + 2; z -= 12) ribs.add(new THREE.TorusGeometry(S - 0.2, 0.35, 6, 40), trs(x, ay, z, 0, 1), 0x8a6a30)
  into(place(k, ribs, surface('metal', { rough: 0.4, metal: 0.8 })))
  // the ends: stone walls with a round doorway on the axis, where the road goes in and out
  const ends = new Mesher()
  for (const ez of [z0, z1]) {
    for (let q = 0; q < 24; q++) {
      const a = (q / 24) * Math.PI * 2
      // (outside the bore all the way round: set inside it the stones stood as a
      // lip across the road going in, and a wall for anyone coming out high)
      ends.box(3.4, 2.2, 1.2, x + Math.cos(a) * (S + 1.3), ay + Math.sin(a) * (S + 1.3), ez, 0x5a5650, 0, a + Math.PI / 2)
    }
    ends.box(S * 2 + 4, 4, 2, x, ay + S + 1, ez, 0x4a4640)
    ends.add(new THREE.ConeGeometry(4, 5, 4), trs(x, ay + S + 5, ez, Math.PI / 4), 0x3a3a40)
  }
  place(k, ends, surface('stone', { rough: 0.8 }))
  // buttresses down the sides; the hall's sides are solid from outside
  const outside = new Mesher()
  for (let z = z0 - 8; z > z1 + 4; z -= 16) for (const s of [-1, 1]) {
    outside.box(1.6, ay + 2, 3, x + s * (S + 0.9), (ay + 2) / 2, z, 0x5a5650)
    w.addBox(x + s * (S + 0.9), z, 0.9, 1.6)
  }
  place(k, outside, surface('stone'))
  for (let z = z0 - 2; z > z1 + 2; z -= 3) for (const s of [-1, 1]) w.addPost(x + s * (S + 0.4), z, 0.6)
  // windows down both sides, moonlight behind the glass
  const glass = new THREE.MeshBasicMaterial({ color: new THREE.Color(0.35, 0.5, 0.9), transparent: true, opacity: 0.8, side: THREE.DoubleSide })
  for (let z = z0 - 10; z > z1 + 6; z -= 24) for (const s of [-1, 1]) {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(3.4, 5.5), glass)
    m.position.set(x + s * (S - 0.05), ay + 1.2, z)
    m.rotation.y = Math.PI / 2
    root.add(m); into(m)
  }
  // portraits between the windows
  for (let z = z0 - 22, n = 0; z > z1 + 6; z -= 24, n++) for (const s of [-1, 1]) {
    const pm = new THREE.Mesh(new THREE.PlaneGeometry(2.6, 3.4), new THREE.MeshStandardMaterial({ map: portraitTexture(n * 2 + (s > 0 ? 1 : 0)), roughness: 0.7 }))
    pm.position.set(x + s * (S - 0.12), ay + 0.8, z)
    pm.rotation.y = -s * Math.PI / 2
    root.add(pm); into(pm)
  }
  // the carpet down the hall's own floor
  const carpet = new THREE.Mesh(new THREE.PlaneGeometry(5, len - 6), new THREE.MeshStandardMaterial({ color: 0x6a1a22, roughness: 0.95 }))
  carpet.rotation.x = -Math.PI / 2
  carpet.position.set(x, ay - S + 0.05, zc)
  root.add(carpet); into(carpet)

  // the furniture: obstacles fixed to the hall, rolling round with it. A
  // different arrangement each lap: dining tables on the floor, clocks on the
  // walls (the hall has turned: they stand where the floor was), chandeliers
  // hanging from the vault
  const wood = surface('wood', { rough: 0.6 })
  const iAt = (z: number) => c.track(x, z, 0, c.count, ay - 10)
  type Piece = { obj: THREE.Object3D; gate: { i0: number; i1: number; a0: number; a1: number; spin: number }; at: number; laps: number[]; half: number }
  const pieces: Piece[] = []
  const flames: THREE.Sprite[] = []
  const add = (kind: 'table' | 'clock' | 'chandelier', z: number, at: number, laps: number[]) => {
    const m = new Mesher()
    const g = new THREE.Group()
    if (kind === 'table') {
      m.box(3, 0.25, 6, 0, 1.4, 0, 0x4a2a1a)
      for (const [ox, oz] of [[-1.2, -2.6], [1.2, -2.6], [-1.2, 2.6], [1.2, 2.6]]) m.box(0.2, 1.4, 0.2, ox!, 0.7, oz!, 0x3a2014)
      for (const oz of [-2, 0, 2]) for (const s of [-1, 1]) { m.box(0.9, 0.12, 0.9, s * 2.1, 0.7, oz, 0x5a3020); m.box(0.12, 1.3, 0.9, s * 2.55, 1.3, oz, 0x5a3020) }
      m.post(0.1, 0.1, 0.9, 0, 1.5, 0, 0xc8a050, 6)
      const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: softDot(), color: 0xffb060, transparent: true, opacity: 0.9, blending: THREE.AdditiveBlending, depthWrite: false }))
      sp.position.set(0, 2.6, 0); sp.scale.setScalar(1.3); g.add(sp); flames.push(sp)
    } else if (kind === 'clock') {
      m.box(1.6, 3.6, 1.2, 0, 1.8, 0, 0x3a2216)
      m.add(new THREE.CircleGeometry(0.55, 20), trs(0, 2.9, 0.62), 0xe8dcc0)
    } else {
      m.post(0.08, 0.08, 1.4, 0, 0, 0, 0x8a6a30, 4)
      m.add(new THREE.TorusGeometry(1.5, 0.12, 6, 18), trs(0, 1.6, 0, 0, 1, Math.PI / 2), 0xc8a050)
      for (let q = 0; q < 6; q++) {
        const a = (q / 6) * Math.PI * 2
        const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: softDot(), color: 0xffc070, transparent: true, opacity: 0.9, blending: THREE.AdditiveBlending, depthWrite: false }))
        sp.position.set(Math.cos(a) * 1.5, 1.95, Math.sin(a) * 1.5); sp.scale.setScalar(1.2); g.add(sp); flames.push(sp)
      }
    }
    const mesh = new THREE.Mesh(m.build(), wood)
    mesh.castShadow = true
    g.add(mesh)
    // stand it on the vault at angle `at` (0 = the hall's floor), facing the axis
    g.position.set(Math.sin(at) * (S - 0.05), -Math.cos(at) * (S - 0.05), z - zc)
    g.rotation.z = at
    hall.add(g)
    g.userData['keep'] = true
    const i = iAt(z), span = kind === 'table' ? 5 : 3
    const half = kind === 'table' ? 0.34 : kind === 'clock' ? 0.18 : 0.22
    const gate = { i0: i - span, i1: i + span, a0: -half, a1: half, spin: at }
    c.tubeGates.push(gate)
    pieces.push({ obj: g, gate, at, laps, half })
  }
  // lap 1: a dining table and a chandelier or two; lap 2 more; last lap the lot, shuffled round
  // (the first stretch, kept lighter so you can settle in)
  add('chandelier', 128, Math.PI, [1, 2, 3])
  add('clock', 104, Math.PI / 2, [2, 3])
  add('table', 78, Math.PI * 0.5, [1, 2])
  add('table', 78, 0, [3])
  add('chandelier', 46, Math.PI, [2, 3])
  add('clock', 24, -Math.PI / 2, [3])
  add('table', -24, 0, [1, 2, 3])
  add('chandelier', 160, Math.PI, [2, 3])
  add('table', -58, 0, [2, 3])
  add('clock', -40, Math.PI / 2, [2])
  add('clock', -40, -Math.PI / 2, [3])
  add('chandelier', -10, Math.PI, [2, 3])
  add('table', 6, Math.PI * 0.6, [3])
  add('clock', -76, -Math.PI * 0.4, [2, 3])
  add('chandelier', -92, Math.PI, [1, 3])
  add('table', -98, -Math.PI * 0.55, [3])
  // warm light inside so the hall reads
  for (const z of [z0 - 30, z0 - 115, z1 + 115, z1 + 30]) {
    const l = new THREE.PointLight(0xffb070, 80, 75, 1.6)
    l.position.set(x, ay, z)
    root.add(l)
  }
  // the sign on the drive before it
  const sign = canvasTexture(512, 128, (g, W, H) => {
    g.fillStyle = '#1a1420'; g.fillRect(0, 0, W, H)
    g.strokeStyle = '#c8a050'; g.lineWidth = 6; g.strokeRect(8, 8, W - 16, H - 16)
    g.fillStyle = '#e8dcc8'; g.font = 'italic 700 46px Georgia, serif'; g.textAlign = 'center'; g.fillText('The Long Gallery', W / 2, 60)
    g.font = '24px Georgia, serif'; g.fillText('the house is turning', W / 2, 100)
  })
  const board = new THREE.Mesh(new THREE.PlaneGeometry(9, 2.3), new THREE.MeshBasicMaterial({ map: sign, toneMapped: false, side: THREE.DoubleSide }))
  board.position.set(x, ay + S + 4.5, z0 + 1.4)
  root.add(board)
  let angle = 0
  return (f) => {
    // the hall rolls slowly, faster every lap
    const last = f.totalLaps > 1 && f.lap >= f.totalLaps
    const rate = last ? 0.55 : f.lap >= 2 ? 0.38 : 0.22
    angle += rate * f.dt
    hall.rotation.z = angle
    const lap = Math.min(3, last ? 3 : f.lap)
    for (const p of pieces) {
      const on = p.laps.includes(lap)
      p.obj.visible = on
      // the gate turns with the hall; an unused piece gets an empty gate
      p.gate.spin = p.at + angle
      p.gate.a0 = on ? -p.half : 0
      p.gate.a1 = on ? p.half : 0
    }
    flames.forEach((s, q) => { s.material.opacity = 0.75 + Math.sin(f.time * 9 + q * 1.7) * 0.15 })
    const flash = Math.sin(f.time * 0.37) > 0.995 || Math.sin(f.time * 1.13 + 2) > 0.997
    glass.color.setRGB(flash ? 2.5 : 0.35, flash ? 2.6 : 0.5, flash ? 3 : 0.9)
  }
}
