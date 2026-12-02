import * as THREE from 'three'
import { canvasTexture, fbm2, lumpy, smooth, softDot, trs } from '../../game/biomes/kit'
import { Mesher, place, surface } from '../art/arch'
import { forest } from '../art/foliage'
import { mountainRing } from '../art/terrain'
import type { BuildKit, TrackDef } from '../types'
import type { Circuit } from '../Circuit'
import type { Zone } from '../World'
import { arrows, crates, drift, gantry, glow, glowStreak, mist, roadZones, stands, edgeLights } from './parts'

/** The two wrecks the road runs along: stern and bow ends, as x ranges at a rough z. */
const SHIPS = [
  { x0: 36, x1: 198, z: -220, deck: 8, stern: 198 },
  { x0: -116, x1: -34, z: -196, deck: 6, stern: -34 },
]
const ISLET = { x: -196, z: -56, r: 58 }
const GHOST = 0x6affc8
/** The rope bridge's line off the headland. */
const ROPE: [number, number, number][] = [[445, 27, 0], [412, 24, -40], [352, 14, -112], [312, 8, -168]]

/** Tattered sailcloth, holed and frayed at the bottom. */
function sailTexture(): THREE.CanvasTexture {
  return canvasTexture(128, 128, (g, W, H) => {
    g.clearRect(0, 0, W, H)
    g.fillStyle = 'rgba(210,235,225,0.85)'
    g.beginPath()
    g.moveTo(0, 0); g.lineTo(W, 0)
    for (let x = W; x >= 0; x -= 8) g.lineTo(x, H * (0.7 + Math.random() * 0.3))
    g.closePath()
    g.fill()
    g.globalCompositeOperation = 'destination-out'
    for (let q = 0; q < 14; q++) { g.beginPath(); g.ellipse(Math.random() * W, Math.random() * H * 0.8, 3 + Math.random() * 9, 3 + Math.random() * 7, 0, 0, 6.3); g.fill() }
    g.globalCompositeOperation = 'source-over'
  })
}

/*
 * Ghost Galleon Bay: along the harbour quay and up through the town to the
 * lighthouse on the headland, then off the cliff on wings down to the piers
 * (or straight across the cove on the rope bridge). Up the gangway into the
 * great wreck's stern castle and along its deck under the masts, a leap from
 * the bow to the next wreck, and a boosted leap off the broken pier onto the
 * islet. Through the sea cave, over the causeway and up round the west
 * hills (or through the smugglers' tunnel under them) back to the harbour.
 *
 * Lap 2: the tide comes in over the causeway. Last lap: a phantom galleon
 * sails the bay, firing.
 */
/** The road off the islet's cave to the west shore: shallow water either side of it. */
const SHOAL: [number, number][] = [[-205, -60], [-200, -6], [-250, 50], [-330, 112]]
function shoalDist(x: number, z: number): number {
  let best = 1e9
  for (let q = 0; q < SHOAL.length - 1; q++) {
    const a = SHOAL[q]!, b = SHOAL[q + 1]!, ux = b[0] - a[0], uz = b[1] - a[1]
    const t = Math.max(0, Math.min(1, ((x - a[0]) * ux + (z - a[1]) * uz) / (ux * ux + uz * uz)))
    best = Math.min(best, Math.hypot(x - a[0] - ux * t, z - a[1] - uz * t))
  }
  return best
}

export const galleon: TrackDef = {
  id: 'galleon',
  biome: 'haunted',
  name: 'Ghost Galleon Bay',
  news: ['THE TIDE IS IN', 'THE PHANTOM GALLEON'],
  ambience: 'coast',
  width: 15,
  bank: 2.2,
  shoulder: 9,
  accent: 0x4ad0b0,
  // no swinging barriers on the side ways
  booms: false,
  sea: 0,
  wade: (x, z) => shoalDist(x, z) < 52,
  water: { deep: 0x03141a, shallow: 0x0e3a3a, foam: 0x2c6a66, waves: 1.1 },
  rails: 'wood',
  piers: 'none',
  road: { lines: 'plain', grime: 0x2a3a34, tone: 0.75, sheen: 0.5, kerb: false, wood: 0.38 },
  terrain: { layers: ['coast_sand_01', 'rock_pitted_mossy', 'brown_mud_leaves_01', 'grass'], tile: [16, 18, 10, 22], tints: [0xd4e6dc, 0xbcd0c8, 0xa4b4a4, 0x90a884] },
  look: {
    tod: 'night', generatedSky: true, top: [0.012, 0.03, 0.075], horizon: [0.06, 0.2, 0.19], mix: 0.9, stars: 0.8,
    fog: [0.06, 0.16, 0.15], fogDensity: 0.0024, fogBase: 2, fogFall: 0.035, sunGlow: 0.3,
    exposure: 1.6, sun: 8, hemi: 2.9, bloom: 0.6, wet: 0.6, headlights: 1, env: 0.8,
    grade: [0.95, 1.12, 0.004, 0.012, 0.012, 0.96, 1.04, 1.02, 0.4],
  },
  points: [
    [0, 2.5, 0, { w: 18, rail: 'LR' }],
    [120, 2.5, -4, { pad: 0 }],
    [215, 2.4, 22],
    [275, 2.2, 75],
    [335, 9, 118, { items: true }],
    [345, 13, 200],
    [430, 19, 190],
    [470, 23, 100],
    [445, 27, 0],
    [436, 28, -76, { pad: 0, rail: '' }],
    [432, 29, -88, { gap: true, glide: true }],
    [410, 21, -126, { gap: true, glide: true }],
    [388, 14, -164, { gap: true, glide: true }],
    [374, 10, -190, { gap: true, glide: true }],
    [360, 7, -214, { raised: true, deck: 'wood', w: 26, rail: 'LR' }],
    [292, 6, -212, { raised: true, deck: 'wood', rail: 'LR' }],
    [206, 8, -214, { raised: true, deck: 'wood', rail: 'LR' }],
    [150, 8, -222, { raised: true, deck: 'wood', rail: '' }],
    [92, 8, -224, { raised: true, deck: 'wood', rail: '', pad: 0 }],
    [40, 10, -220, { raised: true, deck: 'wood', rail: '' }],
    [-4, 13, -210, { gap: true }],
    [-44, 5, -198, { raised: true, deck: 'wood', rail: 'LR', w: 18 }],
    [-90, 6, -182, { raised: true, w: 18, deck: 'wood', rail: 'LR', pad: 0 }],
    [-118, 6, -158, { raised: true, w: 18, deck: 'wood', rail: 'LR', pad: 0 }],
    [-142, 9.3, -134, { gap: true }],
    [-161, 7.3, -115, { gap: true }],
    [-190, 5.3, -86, { raised: true, w: 22, rail: 'LR' }],
    [-205, 4, -60],
    [-200, 3.6, -6, { items: true }],
    [-250, 1.8, 50],
    [-330, 3.5, 112],
    [-420, 10.6, 190],
    [-520, 18.7, 300],
    [-480, 20.4, 450],
    [-320, 20.4, 510, { items: true }],
    [-160, 20.4, 470],
    [-50, 20.3, 350],
    [-100, 11.4, 200],
    [-90, 2.2, 80],
    [-40, 2.5, 22, { rail: 'LR' }],
  ],
  branches: [
    {
      // the rope bridge: down off the headland and across the cove instead of the glide, narrow and swaying
      name: 'Rope bridge', from: 8, to: 15, odds: 0.4,
      points: [
        [412, 24, -40, { raised: true, deck: 'wood', w: 10, rail: 'LR' }],
        [352, 14, -112, { raised: true, deck: 'wood', w: 10, rail: 'LR' }],
        [312, 8, -168, { raised: true, deck: 'wood', w: 11, rail: 'LR' }],
      ],
    },
    {
      // the smugglers' tunnel, under the far corner of the west hills
      // (in and out on easy curves: it used to turn off and back on at right angles)
      name: "Smugglers' tunnel", from: 31, to: 37, odds: 0.4,
      points: [
        [-458, 13, 244, { w: 14 }],
        [-470, 12.5, 304, { tunnel: true, rail: 'LR', w: 14 }],
        [-438, 10, 372, { tunnel: true, rail: 'LR', w: 14 }],
        [-360, 8.5, 408, { tunnel: true, rail: 'LR', w: 14, items: true }],
        [-288, 8, 384, { tunnel: true, rail: 'LR', w: 14 }],
        [-254, 8, 322, { tunnel: true, rail: 'LR', w: 14 }],
        [-212, 9, 296, { tunnel: true, rail: 'LR', w: 14 }],
        [-164, 11, 300, { tunnel: true, rail: 'LR', w: 14 }],
        [-128, 12.5, 258, { w: 14 }],
      ],
    },
  ],

  ground(x, z) {
    const n = fbm2(x * 0.01, z * 0.01)
    // the harbour shore and the town hills behind it, the west shore round the bay
    const east = smooth(-34, -8, z) * smooth(-130, -70, x) * smooth(330, 260, x)
    const west = smooth(70, 120, z) * smooth(-560, -500, x)
    const land = Math.max(east, west)
    const hills = smooth(40, 360, z) * 18 * land
    // the headland the lighthouse stands on
    const dh = Math.hypot(x - 440, z + 10)
    const head = 28 * smooth(150, 70, dh) + 16 * smooth(150, 110, dh)
    const islet = Math.max(0, 1 - Math.hypot((x - ISLET.x) / ISLET.r, (z - ISLET.z) / (ISLET.r * 1.3)))
    const far = smooth(820, 1100, Math.hypot(x + 20, z - 100)) * (30 + n * 80)
    const h = Math.max(-14 + land * 16 + hills, -14 + head) + Math.pow(islet, 0.6) * 30 + far + n * 3
    // the rope bridge leaves the headland through a wide cutting: its rock used to lean into the lane
    let low = 1e9
    for (let q = 0; q < ROPE.length - 1; q++) {
      const a = ROPE[q]!, b = ROPE[q + 1]!
      const ux = b[0] - a[0], uz = b[2] - a[2], t = Math.max(0, Math.min(1, ((x - a[0]) * ux + (z - a[2]) * uz) / (ux * ux + uz * uz)))
      const d = Math.hypot(x - a[0] - ux * t, z - a[2] - uz * t)
      low = Math.min(low, a[1] + (b[1] - a[1]) * t - 2 + Math.max(0, d - 15) * 0.7)
    }
    // a shelf of shallow water along the road after the cave
    const sh = shoalDist(x, z)
    return Math.max(Math.min(h, low), sh < 70 ? -0.55 + n * 0.25 - smooth(42, 70, sh) * 14 : -1e9)
  },
  splat(_x, _z, h, slope, roadDist, mix, tint) {
    const rock = smooth(0.5, 0.9, slope)
    const beach = smooth(5, 1.5, h)
    mix[0] = beach
    mix[1] = rock
    mix[2] = (1 - beach) * (1 - rock) * 0.6
    mix[3] = (1 - beach) * (1 - rock) * smooth(4, 10, h)
    tint.setRGB(1, 1, 1)
    void roadDist
  },
  surfaceAt: (_x, _z) => 'sand',
  async build(k) {
    const { circuit: c, world: w, d, root, water } = k
    gantry(k, 'Ghost Galleon Bay', '#4ad0b0')
    stands(k, 8, 40, 1, [0x2a4a48, 0x4ad0b0, 0xc8c0b0, 0x2a2e38, 0x6a5a48], 0x4ad0b0, 'Ghost Galleon Bay')
    arrows(k, GHOST)
    // the deck's lantern line, carried on round the whole lap
    edgeLights(k, new THREE.Color(0.35, 1, 0.75), { spacing: 12, pool: 0.28 })
    mountainRing(root, -20, 100, { inner: 1250, outer: 3000, height: 260, rock: 0x1a2426, seed: 51 })

    const plank = new Mesher()
    const lanterns: THREE.Matrix4[] = []
    // ── piers: pilings and cross-bracing under every raised wooden stretch off the ships
    const onShip = (x: number, z: number) => SHIPS.some((s) => x > s.x0 - 4 && x < s.x1 + 4 && Math.abs(z - s.z) < 26)
    for (const c of k.circuit.all) for (let i = 0; i < c.count; i += 3) {
      if (!c.raised[i] || c.gap[i] || c.tunnel[i]) continue
      const p = c.samples[i]!, r = c.rights[i]!, t = c.tangents[i]!, half = c.widths[i]! / 2, yaw = Math.atan2(-t.x, -t.z)
      if (onShip(p.x, p.z)) continue
      plank.box(c.widths[i]! + 1.6, 0.5, 6.4, p.x, p.y - 0.5, p.z, 0x4a3a2a, yaw)
      if (i % 6 === 0) for (const s of [-1, 1]) {
        const x = p.x + r.x * s * (half + 0.4), z = p.z + r.z * s * (half + 0.4)
        plank.post(0.32, 0.36, p.y + 6, x, -6, z, 0x3a2e22, 7)
        w.addPost(x, z, 0.5, p.y - 1.5)
        if (i % 12 === 0) lanterns.push(trs(x, p.y + 2.6, z, 0, 0.3))
      }
      if (i % 12 === 0) plank.bar(new THREE.Vector3(p.x + r.x * half, -1, p.z + r.z * half), new THREE.Vector3(p.x - r.x * half, p.y - 1, p.z - r.z * half), 0.14, 0x3a2e22, 5)
    }

    const sailMat = new THREE.MeshStandardMaterial({ map: sailTexture(), transparent: true, side: THREE.DoubleSide, depthWrite: false, color: 0xb8d8cc, emissive: new THREE.Color(0x0a3a2a), roughness: 0.9, opacity: 0.5 })
    const rollers: { pivot: THREE.Group; sgn: number; ph: number }[] = []
    // ── the wrecks: hull sides under the deck road, masts, yards and rags of sail
    for (const s of SHIPS) {
      const len = s.x1 - s.x0
      const sh = new Mesher(), si = new Mesher(), ss: THREE.Matrix4[] = []
      for (let i = 0; i < c.count; i += 2) {
        const p = c.samples[i]!
        if (c.gap[i] || p.x < s.x0 || p.x > s.x1 || Math.abs(p.z - s.z) > 26) continue
        const u = (p.x - s.x0) / len // 0 at the bow, 1 at the stern
        const r = c.rights[i]!, t = c.tangents[i]!, half = c.widths[i]! / 2, yaw = Math.atan2(-t.x, -t.z)
        const beam = Math.max(half + 1.4, (half + 2.6) * (0.62 + 0.38 * Math.sin(Math.min(1, u * 1.6 + 0.1) * Math.PI / 2)))
        plank.box(beam * 2, 0.5, 4.4, p.x, p.y - 0.45, p.z, 0x3a2c20, yaw)
        for (const sd of [-1, 1]) {
          const x = p.x + r.x * sd * beam, z = p.z + r.z * sd * beam
          // the hull: planked sides that tuck in towards the keel
          sh.box(0.6, p.y + 6, 4.5, x - r.x * sd * 1.2, (p.y + 1.4 - 6) / 2 - 0.4, z - r.z * sd * 1.2, (i / 2) % 2 ? 0x3a2a1e : 0x32261a, yaw, sd * 0.18)
          sh.box(0.5, 1.6, 4.5, x, p.y + 0.6, z, 0x4a3828, yaw)
          w.addBox(x, z, 0.5, 2.3, yaw, p.y + 1.6)
        }
        if (i % 8 === 0) for (const sd of [-1, 1]) lanterns.push(trs(p.x + r.x * sd * beam, p.y + 2, p.z + r.z * sd * beam, 0, 0.26))
      }
      // three masts, set against the rails so the deck stays clear
      for (const [mu, side, tall] of [[0.2, 1, 30], [0.5, -1, 40], [0.8, 1, 34]] as const) {
        const x = s.x0 + len * mu
        let i = c.track(x, s.z, 0, c.count, s.deck)
        i = Math.max(0, i)
        const p = c.samples[i]!, r = c.rights[i]!, t = c.tangents[i]!, half = c.widths[i]! / 2
        const mx = p.x + r.x * side * (half + 0.9), mz = p.z + r.z * side * (half + 0.9)
        si.post(0.55, 0.42, tall, mx, p.y - 0.5, mz, 0x2e241a, 10)
        w.addPost(mx, mz, 0.5)
        // yards over the road, with torn sails hanging below them
        for (const yh of [tall * 0.5, tall * 0.8]) {
          const yaw = Math.atan2(-t.x, -t.z)
          si.box(c.widths[i]! + 10, 0.4, 0.4, p.x, p.y + yh, p.z, 0x2e241a, yaw)
          ss.push(new THREE.Matrix4().compose(new THREE.Vector3(p.x, p.y + yh - 4.6, p.z), new THREE.Quaternion().setFromEuler(new THREE.Euler(0, yaw, 0)), new THREE.Vector3(c.widths[i]! + 6, 8.6, 1)))
        }
        lanterns.push(trs(mx, p.y + tall + 0.6, mz, 0, 0.4))
      }
      // the stern castle: the road drives in under its gallery
      {
        const i = c.track(s.stern - 6, s.z, 0, c.count, s.deck)
        const p = c.samples[i]!, r = c.rights[i]!, t = c.tangents[i]!, half = c.widths[i]! / 2, yaw = Math.atan2(-t.x, -t.z)
        for (const sd of [-1, 1]) {
          const x = p.x + r.x * sd * (half + 1.6), z = p.z + r.z * sd * (half + 1.6)
          sh.box(2.4, 10, 14, x, p.y + 4.6, z, 0x3a2a1e, yaw)
          w.addBox(x, z, 1.2, 7, yaw)
        }
        sh.box(c.widths[i]! + 6, 1.4, 14, p.x, p.y + 9.4, p.z, 0x2e2218, yaw)
        sh.box(c.widths[i]! + 7, 5, 6, p.x, p.y + 12.6, p.z, 0x3a2a1e, yaw)
        for (let q = -2; q <= 2; q++) lanterns.push(trs(p.x + r.x * q * 3 + t.x * 3.2, p.y + 12.6, p.z + r.z * q * 3 + t.z * 3.2, 0, new THREE.Vector3(0.9, 1.4, 0.2)))
      }
      // everything above the deck rocks about the keel line, as one
      const pivot = new THREE.Group()
      const mid = c.track((s.x0 + s.x1) / 2, s.z, 0, c.count, s.deck)
      const pv = c.samples[Math.max(0, mid)]!
      pivot.position.set(pv.x, pv.y - 1, pv.z)
      root.add(pivot)
      for (const m of [place(k, sh, surface('wood', { rough: 0.9 })), place(k, si, surface('wood', { rough: 0.7 }))]) { pivot.add(m); m.position.set(-pv.x, -(pv.y - 1), -pv.z) }
      const sm = d.instanced(new THREE.PlaneGeometry(1, 1, 6, 4), sailMat, ss, false)
      sm.frustumCulled = false
      pivot.add(sm)
      sm.position.set(-pv.x, -(pv.y - 1), -pv.z)
      rollers.push({ pivot, sgn: Math.sign(c.rights[Math.max(0, mid)]!.z) || 1, ph: s.x0 * 0.01 })
    }
    place(k, plank, surface('wood'))
    // the jump lip off the bow
    const lip = new Mesher()
    for (let i = 0; i < c.count; i++) {
      const j = (i + 1) % c.count
      if (!(!c.gap[i] && c.gap[j])) continue
      const p = c.samples[i]!, t = c.tangents[i]!
      lip.box(c.widths[i]! + 1, 2, 1.2, p.x, p.y - 1.2, p.z, 0x5a4430, Math.atan2(-t.x, -t.z))
      lip.box(c.widths[i]! + 1, 0.3, 1.3, p.x, p.y - 0.1, p.z, 0x2a8a6a, Math.atan2(-t.x, -t.z))
    }
    place(k, lip, surface('paint'))

    // ghost lanterns: cold green light
    const lantMat = glow(0.8, 4, 2.6)
    d.instanced(new THREE.SphereGeometry(1, 8, 6), lantMat, lanterns, false)
    for (let q = 0; q < lanterns.length; q += 3) {
      const e = lanterns[q]!.elements
      glowStreak(k, e[12]!, Math.max(0.1, e[13]! - 2.2), e[14]!, 0, new THREE.Color(0.2, 1, 0.7).multiplyScalar(0.16), 10, 10)
    }

    // ── the sea cave: a rock arch over the road on the islet
    const rock = lumpy(new THREE.IcosahedronGeometry(1, 3), 0.25, 1.4, 7)
    const cave = new Mesher()
    for (let i = 0; i < c.count; i += 3) {
      const p = c.samples[i]!
      if (Math.hypot(p.x - ISLET.x, p.z - ISLET.z) > ISLET.r * 0.55) continue
      const r = c.rights[i]!, half = c.widths[i]! / 2
      for (const sd of [-1, 1]) {
        const x = p.x + r.x * sd * (half + 7), z = p.z + r.z * sd * (half + 7)
        cave.add(rock, trs(x, p.y + 4, z, d.rand() * 6, new THREE.Vector3(5.6, 10, 7)), 0x3a403c)
        w.addPost(x, z, 5)
      }
      cave.add(rock, trs(p.x, p.y + 13, p.z, d.rand() * 6, new THREE.Vector3(half + 12, 5, 8)), 0x343a36)
    }
    place(k, cave, surface('rock'))
    // drips of glowing moss in the cave and on the islet
    const moss: THREE.Matrix4[] = []
    for (let q = 0; q < 160; q++) {
      const a = d.rand() * 6.28, rr = d.rand() * ISLET.r * 0.8, x = ISLET.x + Math.cos(a) * rr, z = ISLET.z + Math.sin(a) * rr
      moss.push(trs(x, w.terrainAt(x, z) + 0.2, z, 0, 0.12 + d.rand() * 0.2))
    }
    d.instanced(new THREE.SphereGeometry(1, 5, 4), glow(0.3, 2.4, 1.6), moss, false)

    // ── the harbour: quay wall, warehouses, the town above, wrecks out in the bay
    const quay = new Mesher()
    for (let x = -60; x < 260; x += 6) quay.box(6.2, 6, 3, x, -1, -14 + Math.sin(x * 0.02) * 2, 0x4a4e4a)
    place(k, quay, surface('stone'))
    // woods all over the hills, down to the harbour
    const wood = (_x: number, _z: number, y: number) => y > 1.6
    forest(k, 'pine', d.spots(340, 8, 110, { clear: 9, test: wood }), { scale: [0.8, 1.4], tints: [0x5a6e60, 0x4a5e54, 0x66786a] })
    forest(k, 'pine', d.spots(260, 60, 260, { clear: 24, test: wood }), { scale: [1, 1.6], solid: 0, tints: [0x4a5e54, 0x40524a] })
    forest(k, 'dead', d.spots(70, 8, 80, { clear: 9, test: wood }), { scale: [0.8, 1.3] })
    // a sign at each side way's fork
    for (const [br, text] of [[k.circuit.branches[0]!, 'ROPE BRIDGE'], [k.circuit.branches[1]!, 'TUNNEL']] as const) {
      // right at the split, not a long way before it
      const j = br.join!.from, at = (j - 8 + c.count) % c.count, p = c.samples[at]!, r = c.rights[at]!, t = c.tangents[at]!
      const q = br.samples[Math.min(br.count - 1, 40)]!, m = c.samples[(j + 40) % c.count]!, mr = c.rights[(j + 40) % c.count]!
      const side = Math.sign((q.x - m.x) * mr.x + (q.z - m.z) * mr.z) || 1
      const tex = canvasTexture(512, 160, (g, W, H) => {
        g.fillStyle = '#0c1a18'; g.fillRect(0, 0, W, H)
        g.strokeStyle = '#6affc8'; g.lineWidth = 8; g.strokeRect(6, 6, W - 12, H - 12)
        g.fillStyle = '#d8fff0'; g.font = '800 60px sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'
        g.fillText(side < 0 ? `◀ ${text}` : `${text} ▶`, W / 2, H / 2 + 4)
      })
      const board = new THREE.Mesh(new THREE.PlaneGeometry(9, 2.8), new THREE.MeshBasicMaterial({ map: tex, toneMapped: false, side: THREE.DoubleSide }))
      const lat = side * (c.widths[at]! / 2 + 6.5)
      board.position.set(p.x + r.x * lat, p.y + 4.2, p.z + r.z * lat)
      board.rotation.y = Math.atan2(-t.x, -t.z)
      board.userData['keep'] = true
      root.add(board)
      const legs = new Mesher()
      for (const s of [-3, 3]) legs.post(0.16, 0.2, 4, p.x + r.x * (lat + s), p.y - 1, p.z + r.z * (lat + s), 0x2a2e30, 6)
      place(k, legs, surface('metal'))
    }
    const tint = new THREE.Color(0.55, 0.8, 0.7)
    d.prop('bk:dutch_ship_large_01', [trs(260, -1.5, -360, 1.2, 1.4, 0.08), trs(-320, -1.5, -250, 2.4, 1.2, -0.12)], 0, tint, 0)
    d.prop('dutch_ship_medium', [trs(120, -2.5, -330, 0.4, 2.2, 0.3), trs(-380, -2, -60, 1.9, 1.8, -0.22)], 0, tint, 0)
    d.prop('bk:coast_rocks_01', d.spots(14, 8, 60, { clear: 10 }).map((s) => trs(s.x, Math.min(s.y, 0.4) - 1, s.z, d.rand() * 6, 0.24)), 0, undefined, 420)
    d.prop('wooden_barrels_01', d.spots(16, 2, 7, { from: 0, to: 0.14, clear: 2 }).map((s) => trs(s.x, s.y, s.z, d.rand() * 6, 1.3)), 0.8)
    d.prop('lateral_sea_marker', [trs(60, 0, -120, 0, 2), trs(-80, 0, -110, 1, 2)])
    // (no crates here: taken out on request)
    mist(k, Array.from({ length: 60 }, () => new THREE.Vector3(-300 + d.rand() * 600, 2 + d.rand() * 3, -380 + d.rand() * 460)), [30, 60], 0x6aa898, 0.14)
    tunnelShell(k, k.circuit.branches[1]!)
    // the wrecks roll on the swell: on their decks you slide with the roll,
    // one way then the other, harder once the tide is in
    {
      const decks: { z: Zone; rx: number; rz: number; ph: number }[] = []
      for (const s of SHIPS) {
        let a = -1
        for (let i = 0; i <= c.count; i++) {
          const p = c.samples[i % c.count]!
          const on = i < c.count && p.x > s.x0 && p.x < s.x1 && Math.abs(p.z - s.z) < 26 && !c.gap[i]
          if (on && a < 0) a = i
          if (!on && a >= 0) { for (const q of roadZones(k, c, a, i, 8)) decks.push({ ...q, ph: s.x0 * 0.01 }); a = -1 }
        }
      }
      let t = 0
      k.onFrame((f) => {
        t += f.dt
        const amp = f.lap >= 2 ? 4.2 : 3
        // the hulls lean the way the deck pushes you
        for (const r of rollers) r.pivot.rotation.x = Math.sin(t * 0.55 + r.ph) * (f.lap >= 2 ? 0.075 : 0.055) * r.sgn
        for (const d of decks) {
          const roll = Math.sin(t * 0.55 + d.ph) * amp
          d.z.on = true
          d.z.vx = d.rx * roll
          d.z.vz = d.rz * roll
        }
      })
    }
    // waves breaking over the low causeway: every few seconds a sea comes
    // across and shoves you towards the far side. Bigger and more often with
    // the tide in.
    {
      const P = galleon.points
      const at = (n: number) => c.track(P[n]![0], P[n]![2], 0, c.count, P[n]![1])
      const sea = roadZones(k, c, at(26), at(28), 10)
      const foamMat = new THREE.MeshBasicMaterial({ color: 0xd8f4ec, transparent: true, opacity: 0, depthWrite: false })
      const foams = sea.map((q) => {
        const m = new THREE.Mesh(new THREE.BoxGeometry(3, 1.6, q.z.hz! * 2.2), foamMat)
        m.rotation.y = Math.atan2(q.fx, q.fz)
        root.add(m)
        return m
      })
      let t = 0
      k.onFrame((f) => {
        t += f.dt
        const tide = f.lap >= 2
        const every = tide ? 4 : 5.5, u = (t % every) / 1.4
        const live = u < 1
        for (let n = 0; n < sea.length; n++) {
          const q = sea[n]!, m = foams[n]!
          const lat = (u - 0.5) * (q.z.hx! * 2 + 16)
          const y = c.samples[c.track(q.z.x, q.z.z, 0, c.count)]!.y
          m.position.set(q.z.x + q.rx * lat, y + 0.6, q.z.z + q.rz * lat)
          q.z.on = live && Math.abs(lat) < q.z.hx! + 2
          const push = tide ? 7 : 5
          q.z.vx = q.rx * push
          q.z.vz = q.rz * push
        }
        foamMat.opacity = live ? 0.85 * Math.sin(Math.min(1, u) * Math.PI) : 0
      })
    }
    // the lighthouse on the headland, its beam sweeping the bay
    const LX = 478, LZ = -20, LY = w.terrainAt(LX, LZ)
    const tower = new Mesher()
    tower.add(new THREE.CylinderGeometry(4, 5.5, 30, 16), trs(LX, LY + 15, LZ), 0xd8d4cc)
    for (let q = 0; q < 3; q++) tower.add(new THREE.CylinderGeometry(4.6 - q * 0.4, 4.9 - q * 0.4, 3, 16), trs(LX, LY + 5 + q * 9, LZ), 0xa83a2a)
    tower.add(new THREE.CylinderGeometry(4.6, 4.6, 1, 16), trs(LX, LY + 30.5, LZ), 0x2a2e34)
    tower.add(new THREE.ConeGeometry(4, 4, 16), trs(LX, LY + 37, LZ), 0x2a2e34)
    place(k, tower, surface('plaster'))
    w.addPost(LX, LZ, 6)
    const lamp = new THREE.Mesh(new THREE.SphereGeometry(2.4, 12, 8), glow(5, 4.6, 3))
    lamp.position.set(LX, LY + 33, LZ)
    root.add(lamp)
    const beam = new THREE.Mesh(new THREE.ConeGeometry(14, 260, 20, 1, true), new THREE.MeshBasicMaterial({ color: new THREE.Color(1, 1, 0.8), transparent: true, opacity: 0.08, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, toneMapped: false }))
    beam.geometry.translate(0, -130, 0)
    beam.geometry.rotateZ(Math.PI / 2)
    const beamPivot = new THREE.Group()
    beamPivot.position.copy(lamp.position)
    beamPivot.add(beam)
    root.add(beamPivot)
    k.onFrame((f) => { beamPivot.rotation.y = f.time * 0.6 })

    // the moon, low over the water
    const moon = new THREE.Mesh(new THREE.SphereGeometry(70, 24, 16), new THREE.MeshBasicMaterial({ color: new THREE.Color(1.4, 1.6, 1.5), fog: false, toneMapped: false }))
    moon.position.set(600, 380, -1500)
    root.add(moon)

    // ── the phantom galleon and its cannon fire; the tide
    const phantom = new THREE.Group()
    root.add(phantom)
    const ghostHull = new THREE.Mesh(new Mesher().box(10, 7, 40, 0, 1, 0, 0xffffff).box(4, 6, 10, 0, 6, -14, 0xffffff).build(), new THREE.MeshBasicMaterial({ color: GHOST, transparent: true, opacity: 0.0, depthWrite: false, toneMapped: false }))
    phantom.add(ghostHull)
    const ghostSails = new THREE.Mesh(new THREE.PlaneGeometry(22, 18), new THREE.MeshBasicMaterial({ map: sailMat.map, color: GHOST, transparent: true, opacity: 0, side: THREE.DoubleSide, depthWrite: false, toneMapped: false }))
    ghostSails.position.y = 18
    ghostSails.rotation.y = Math.PI / 2
    phantom.add(ghostSails)
    const splashes = Array.from({ length: 6 }, () => {
      const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: softDot(), color: 0xc8f0e8, transparent: true, opacity: 0, depthWrite: false }))
      root.add(s)
      return { s, t: 9 }
    })
    // spray thrown up by cars driving through the shallows
    const sprayTex = canvasTexture(128, 128, (g, W, H) => {
      g.clearRect(0, 0, W, H)
      g.lineCap = 'round'
      for (let q = 0; q < 240; q++) {
        const a = -Math.PI / 2 + (Math.random() - 0.5) * 1.9, r0 = 8 + Math.random() * 78, r1 = r0 + 3 + Math.random() * 16
        g.strokeStyle = `rgba(225,250,245,${(0.1 + Math.random() * 0.45) * (1 - r0 / 110)})`
        g.lineWidth = 0.8 + Math.random() * 1.6
        g.beginPath(); g.moveTo(W / 2 + Math.cos(a) * r0, H + Math.sin(a) * r0); g.lineTo(W / 2 + Math.cos(a) * r1, H + Math.sin(a) * r1); g.stroke()
      }
    })
    const wash = Array.from({ length: 36 }, () => {
      const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: sprayTex, transparent: true, opacity: 0, depthWrite: false }))
      sp.center.set(0.5, 0.05)
      sp.visible = false
      root.add(sp)
      return { sp, t: 9, size: 1 }
    })
    let washAt = 0
    const washT = new Map<unknown, number>()
    k.onFrame((f) => {
      for (const o of f.racers) {
        const r = o.racer, p = r.car.position, sp = r.car.getSpeed()
        if (r.air || sp < 4 || !w.wading(p.x, p.z, p.y)) continue
        const due = (washT.get(r) ?? 0) - f.dt
        washT.set(r, due <= 0 ? 0.07 : due)
        if (due > 0) continue
        const h = r.car.heading, rx = Math.cos(h), rz = -Math.sin(h)
        for (const sd of [-1, 1]) {
          const s = wash[washAt++ % wash.length]!
          s.sp.position.set(p.x + rx * sd * 1.2 + Math.sin(h) * 1.2, Math.max(p.y, 0), p.z + rz * sd * 1.2 + Math.cos(h) * 1.2)
          s.t = 0
          s.size = 1.2 + Math.min(1.6, sp / 22)
        }
      }
      for (const s of wash) {
        s.t += f.dt
        s.sp.visible = s.t < 0.5
        if (!s.sp.visible) continue
        const u = s.t / 0.5
        s.sp.material.opacity = 0.7 * (1 - u)
        s.sp.scale.set(s.size * (1.2 + u * 1.4), s.size * (0.7 + Math.sin(u * Math.PI) * 0.8), 1)
      }
    })
    let nextShot = 0
    const spray = drift(k, 140, 0xa8d8d0, 1.2, 4)
    const sprayMat = spray.material as THREE.PointsMaterial
    const sea0 = water?.mesh.position.y ?? 0
    k.onFrame((f) => {
      lantMat.color.setRGB(0.6 + Math.sin(f.time * 3) * 0.2, 3.6 + Math.sin(f.time * 2.3) * 0.5, 2.4)
      // the tide: in on lap two, a little higher on the last
      const tide = f.lap >= 2 ? (f.totalLaps > 2 && f.lap >= f.totalLaps ? 0.45 : 0.3) : 0
      if (water) water.mesh.position.y += (sea0 + tide - water.mesh.position.y) * Math.min(1, f.dt * 0.3)
      k.road.wet.value = 0.6 + tide * 0.35
      sprayMat.opacity = 0.2 + tide * 0.4
      const late = f.totalLaps > 1 && f.lap >= f.totalLaps
      const a = f.time * 0.04
      phantom.position.set(-20 + Math.cos(a) * 260, 0, -120 + Math.sin(a) * 160)
      phantom.rotation.y = -a
      const show = late ? 0.4 : 0
      const hm = ghostHull.material as THREE.MeshBasicMaterial, sm = ghostSails.material as THREE.MeshBasicMaterial
      hm.opacity += (show * 0.6 - hm.opacity) * Math.min(1, f.dt)
      sm.opacity += (show - sm.opacity) * Math.min(1, f.dt)
      if (late && f.time > nextShot) {
        nextShot = f.time + 1.2 + Math.random() * 2
        const sp = splashes.find((q) => q.t > 1.4)
        if (sp) {
          const i = Math.floor(Math.random() * c.count), p = c.samples[i]!, r = c.rights[i]!, side = Math.random() < 0.5 ? -1 : 1
          sp.s.position.set(p.x + r.x * side * (c.widths[i]! / 2 + 10 + Math.random() * 20), 2, p.z + r.z * side * (c.widths[i]! / 2 + 10 + Math.random() * 20))
          sp.t = 0
        }
      }
      for (const sp of splashes) {
        sp.t += f.dt
        const m = sp.s.material as THREE.SpriteMaterial
        m.opacity = sp.t < 1.4 ? (1 - sp.t / 1.4) * 0.8 : 0
        sp.s.scale.set(6 + sp.t * 6, 4 + Math.min(1, sp.t * 3) * 14, 1)
        sp.s.position.y = 1 + sp.s.scale.y / 2
      }
    })
  },
}

/** The smugglers' tunnel: a rough rock bore, shored with timber, lit by a few lanterns. */
function tunnelShell(k: BuildKit, tunnel: Circuit): void {
  const { d, root } = k
  const shell = new Mesher(), props = new Mesher(), lamps: THREE.Matrix4[] = []
  for (let i = 0; i < tunnel.count; i += 2) {
    if (!tunnel.tunnel[i]) continue
    const p = tunnel.samples[i]!, r = tunnel.rights[i]!, t = tunnel.tangents[i]!
    const R = tunnel.widths[i]! / 2 + 2.4, yaw = Math.atan2(-t.x, -t.z)
    for (let q = 0; q <= 9; q++) {
      const a = (q / 9) * Math.PI, ca = Math.cos(a), sa = Math.sin(a)
      const x = p.x + r.x * ca * R, z = p.z + r.z * ca * R, y = p.y - 0.6 + sa * R * 0.8
      shell.add(new THREE.BoxGeometry(3.6, 1.4, 4.4), trs(x, y, z, 0, 1).multiply(new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(0, yaw, a - Math.PI / 2, 'YXZ'))), [0x3a3e3a, 0x343834, 0x40443e][(i + q) % 3]!)
    }
    if (i % 10 === 0) {
      for (const s of [-1, 1]) props.box(0.6, R * 0.8 + 1, 0.6, p.x + r.x * s * (R - 1.4), p.y + R * 0.4, p.z + r.z * s * (R - 1.4), 0x4a3422, yaw)
      props.box(R * 2 - 2, 0.6, 0.7, p.x, p.y + R * 0.8 - 0.4, p.z, 0x4a3422, yaw)
    }
    if (i % 20 === 0) lamps.push(trs(p.x + r.x * (R - 2), p.y + 4, p.z + r.z * (R - 2), 0, 0.35))
  }
  place(k, shell, surface('rock'))
  place(k, props, surface('wood'))
  d.instanced(new THREE.SphereGeometry(1, 8, 6), glow(0.8, 4, 2.6), lamps, false)
  const pool = softDot()
  for (const m of lamps) {
    const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: pool, color: 0x6affc8, transparent: true, opacity: 0.35, blending: THREE.AdditiveBlending, depthWrite: false }))
    sp.position.setFromMatrixPosition(m)
    sp.scale.setScalar(10)
    root.add(sp)
  }
}
