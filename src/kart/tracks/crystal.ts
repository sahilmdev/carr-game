import * as THREE from 'three'
import { canvasTexture, fbm2, ridged2, smooth, softDot, trs } from '../../game/biomes/kit'
import { Mesher, place, surface } from '../art/arch'
import type { BuildKit, FrameInfo, TrackDef, TrackPoint } from '../types'
import type { Racer } from '../Racer'
import type { Solid } from '../World'
import type { Circuit } from '../Circuit'
import { arrows, gantry, glow, glowStreak, movingDeck, railTrack } from './parts'

/*
 * Crystal Cavern: a world under the ground that plays like an instrument.
 * From a ledge in daylight at the mouth of a sinkhole, down the sunlit shaft
 * on wings, half a turn down a ledge over the drop, through the Great Hall
 * under crystals as tall as towers, round the lake on its low causeway (or
 * straight over it on a bridge of light), past the mushroom grove's springing
 * caps, round the inside of a purple geode, and up a beam of warm air home.
 *
 * Resonance: note crystals stand along the lines in three colours: amber wide
 * and safe, teal by the edges, violet where it's risky. Touch one and it
 * rings; the next of the same colour within two seconds keeps the chain.
 * Three: a boost. Five: the bridge of light grows over the lake, for anyone.
 * Each link adds a layer to the music; a crash cuts it.
 *
 * Lap 2: the cave goes dark; only rung crystals stay lit. Last lap: every
 * note is on, and the Heart Crystal cracks, opening a straight run.
 */
const R = { raised: true } as const
const G = { raised: true, gap: true, glide: true } as const
const T = { raised: true, rail: '', w: 14, tube: 9, deck: 'glass' } as const
const POINTS: TrackPoint[] = [
  // 0: the ledge in the daylight
  [230, 112, -452, { ...R, rail: 'LR' }],
  [130, 112, -454, { ...R, rail: 'LR', pad: 0 }],
  [62, 112.6, -452, { ...R }],
  // 3: down the shaft on wings
  [10, 106, -446, G],
  [-60, 86, -428, G],
  [-124, 68, -396, G],
  [-182, 55, -350, { ...R, w: 30 }],
  // 7: the ledge spiral: wall on the right, open drop on the left
  [-226, 49, -262, { ...R, rail: 'R', items: true }],
  [-230, 41, -152, { ...R, rail: 'R' }],
  [-222, 33, -66, { ...R, rail: 'LR', pad: 0 }],
  [-160, 26, -6, { ...R, rail: 'LR' }],
  // 11: the Great Hall
  [-50, 20, 14, { ...R, rail: 'LR', w: 24, items: true }],
  [72, 15, 56, { ...R, rail: 'LR', w: 26 }],
  [190, 11, 36, { ...R, rail: 'LR', w: 24, pad: 0 }],
  [268, 8, 92, { ...R, rail: 'LR', w: 22 }],
  // 15: the lake (the bridge of light leaves)
  [270, 5, 180, { ...R, rail: 'LR', w: 20 }],
  [206, 3, 248, { ...R, rail: 'LR', items: true }],
  [140, 3, 256, { ...R, rail: 'LR' }],
  [116, 3, 316, { ...R, rail: 'LR' }],
  [128, 3, 376, { ...R, rail: 'LR', pad: 0 }],
  [162, 4, 440, { ...R, rail: 'LR' }],
  [222, 5, 504, { ...R, rail: 'R' }],
  // 22: the bridge rejoins; the mushroom grove (the cap road leaves)
  [330, 6, 514, { ...R, rail: 'R', w: 24 }],
  [428, 7, 470, { ...R, rail: 'LR', w: 24, items: true }],
  [508, 8, 412, { ...R, rail: 'LR', w: 24, pad: 0 }],
  // 25: the cap road rejoins; the geode (the Heart leaves on the last lap)
  [560, 9, 330, { ...R, rail: 'LR', w: 22 }],
  [632, 10, 262, T],
  [692, 12, 150, { ...T, pad: 0 }],
  [684, 16, 22, T],
  [620, 20, -86, { ...T, pad: 0 }],
  // 30: out of the geode, and up the warm air
  [556, 24, -176, { ...R, rail: 'LR', w: 20 }],
  // an ordinary road up the warm air (no rails to ride): the updraught's boost strips carry you
  [508, 36, -236, { ...R, rail: 'LR', w: 16, deck: 'glass', pad: 0 }],
  [452, 68, -306, { ...R, rail: 'LR', w: 16, deck: 'glass', pad: 0 }],
  [396, 98, -376, { ...R, rail: 'LR', w: 16, deck: 'glass' }],
  [330, 112, -446, { ...R, rail: 'LR', items: true }],
]
/** The cave: its middle and how far to the walls. */
const CAVE = { x: 205, z: 30, r: 640 }
const COLORS = [0xffb030, 0x28e0d0, 0xb050ff]

export const crystal: TrackDef = {
  id: 'crystal',
  biome: 'indoor',
  roadside: { skip: true },
  name: 'Crystal Cavern',
  news: ['THE CAVE GOES DARK - RING IT ALIGHT', 'THE HEART CRYSTAL CRACKS'],
  ambience: 'underwater',
  width: 18,
  bank: 2.4,
  accent: 0xb06aff,
  booms: false,
  far: 0x0a0c14,
  farY: -60,
  rails: 'steel',
  piers: 'none',
  deck: 'steel',
  road: { lines: 'plain', kerb: false, grime: 0x1c2030, edgeLine: 0x9a7aff, steel: 0x7c86a8, steelMetal: 0.15, lift: 0.12, hideInTube: true },
  terrain: { layers: ['volcanic_rock_tiles', 'rock_pitted_mossy', 'moon_01', 'volcanic_rock_tiles'], tile: [26, 20, 24, 18], tints: [0x8a88b0, 0x6a8a98, 0x7a78a0, 0x9080b8] },
  look: {
    tod: 'midday', generatedSky: true, noSky: true, fog: [0.07, 0.06, 0.2], fogDensity: 0.0013, fogBase: 0, fogFall: 0.002, sunGlow: 0,
    exposure: 1.05, sun: 0.4, hemi: 0.75, env: 0.3, bloom: 0.42, headlights: 0.28, grade: [1.2, 1.1, 0.004, 0.002, 0.012, 1.0, 1.0, 1.06, 0.4],
  },
  intro: [
    { a: [120, 150, -560], b: [20, 128, -520], la: [60, 100, -440], lb: [-120, 60, -380] },
    { a: [-30, 60, 120], b: [130, 34, 130], la: [100, 30, 40], lb: [260, 14, 70] },
    { a: [60, 30, 180], b: [190, 20, 400], la: [160, 4, 320], lb: [330, 10, 500] },
  ],
  points: POINTS,
  branches: [
    {
      name: 'Light bridge', from: 15, to: 22, odds: 0.5,
      points: [
        [282, 7, 224, { ...R, w: 12 }],
        [280, 9, 252, { ...R, w: 12, deck: 'glass' }],
        [278, 9, 282, { gap: true, raised: true, w: 12 }],
        [270, 9, 396, { gap: true, raised: true, w: 12 }],
        [268, 9, 426, { ...R, w: 14, deck: 'glass' }],
        [276, 8, 474, { ...R, w: 14 }],
      ],
    },
    {
      name: 'Cap road', from: 22, to: 25, odds: 0.45,
      points: [
        [420, 13, 540, { ...R, rail: 'LR', w: 13 }],
        [520, 19, 520, { ...R, rail: 'LR', w: 13, pad: 0 }],
        [598, 17, 452, { ...R, rail: 'LR', w: 13 }],
        [600, 12, 380, { ...R, rail: 'LR', w: 14 }],
      ],
    },
    {
      // straight through the split geode: last lap only
      name: 'Heart', from: 25, to: 30, odds: 0,
      points: [
        [574, 9, 262, { ...R, rail: 'LR', w: 14, deck: 'glass' }],
        [572, 12, 130, { ...R, rail: 'LR', w: 14, deck: 'glass', pad: 0 }],
        [566, 17, -10, { ...R, rail: 'LR', w: 14, deck: 'glass', pad: 0 }],
        [558, 21, -110, { ...R, rail: 'LR', w: 14, deck: 'glass' }],
      ],
    },
  ],
  ground(x, z) {
    const r = Math.hypot(x - CAVE.x, z - CAVE.z)
    const floor = -10 + fbm2(x * 0.01, z * 0.01) * 10 + ridged2(x * 0.02, z * 0.02, 3) * 4
    const lake = smooth(190, 120, Math.hypot(x - 160, (z - 360) * 1.05)) * 8
    let h = floor - lake
    // the ledge in the daylight stands on a great stump of rock
    const le = Math.hypot((x - 250) / 1.7, z + 462)
    h = Math.max(h, 106 * Math.pow(smooth(86, 34, le + fbm2(x * 0.03, z * 0.03) * 16), 0.7) - 12)
    return Math.max(h, smooth(CAVE.r - 20, CAVE.r + 120, r + fbm2(x * 0.012, z * 0.012) * 60) * 280 - 12)
  },
  splat(_x, _z, h, slope, _r, mix, tint) {
    const rock = smooth(0.4, 0.9, slope)
    mix[0] = rock
    mix[1] = (1 - rock) * 0.5
    mix[2] = (1 - rock) * 0.5
    mix[3] = 0
    const g = smooth(60, 112, h)
    tint.setRGB(0.8 + g * 0.3, 0.85 + g * 0.5, 1 - g * 0.1)
  },
  surfaceAt: () => 'concrete',
  async build(k) {
    const { circuit: c, d, root } = k
    gantry(k, 'Crystal Cavern', '#b06aff')
    arrows(k, 0xb06aff)
    cave(k)
    edges(k)
    const forests = crystals(k)
    const lake = mirrorLake(k)
    const caps = grove(k)
    geode(k)
    const beam = warmAir(k)
    const heart = heartCrystal(k, c.branches[2]!)
    const bridge = lightBridge(k, c.branches[0]!)
    // (no note crystals on the road any more: the bridge of light simply stands open)
    void resonance; void forests
    const notes = (_f: FrameInfo, _dark: number, _last: boolean): void => { bridge.open() }
    let dark = 0
    k.onFrame((f) => {
      const last = f.totalLaps > 1 && f.lap >= f.totalLaps
      const want = f.lap === 2 && !last ? 1 : 0
      dark += (want - dark) * Math.min(1, f.dt * 0.5)
      // the daylight under the sinkhole
      const p = f.camera.position, day = smooth(60, 106, p.y) * smooth(420, 120, Math.hypot(p.x - 160, p.z + 450))
      const b = (last ? 1.25 : 1) * (1 - dark * 0.45)
      k.light(b * (1 + day * 0.5), b * (1 + day * 0.9), b)
      notes(f, dark, last)
      bridge.frame(f)
      caps(f)
      lake(f)
      beam(f)
      heart(f, last)
    })
    void d; void root
  },
}

/** The roof with its stalactites, the hole in it and the sunlight falling through. */
function cave(k: BuildKit): void {
  const { root, d } = k
  const g = new THREE.SphereGeometry(1, 48, 20, 0, Math.PI * 2, 0, Math.PI / 2)
  const pos = g.getAttribute('position')
  for (let q = 0; q < pos.count; q++) {
    const n = 1 + (fbm2(pos.getX(q) * 7 + 3, pos.getZ(q) * 7) - 0.5) * 0.12
    pos.setXYZ(q, pos.getX(q) * 840 * n, pos.getY(q) * 250 * n - 30, pos.getZ(q) * 840 * n)
  }
  g.computeVertexNormals()
  const roof = new THREE.Mesh(g, new THREE.ShaderMaterial({ side: THREE.BackSide, fog: false, vertexShader: 'varying vec3 vP; void main(){ vP = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }', fragmentShader: 'varying vec3 vP; void main(){ vec3 n = normalize(cross(dFdx(vP), dFdy(vP))); float f = 0.6 + 0.4 * abs(n.x * 0.6 + n.z * 0.8); float h = clamp(vP.y / 230.0, 0.0, 1.0); gl_FragColor = vec4(mix(vec3(0.07, 0.06, 0.2), vec3(0.02, 0.018, 0.06), h) * f, 1.0); }' }))
  roof.position.set(CAVE.x, 0, CAVE.z)
  roof.frustumCulled = false
  roof.userData['keep'] = true
  root.add(roof)
  const st: THREE.Matrix4[] = []
  for (let q = 0; q < 220; q++) {
    const a = d.rand() * 6.28, rr = Math.sqrt(d.rand()) * 560, x = CAVE.x + Math.cos(a) * rr, z = CAVE.z + Math.sin(a) * rr
    if (Math.hypot(x - 60, z + 440) < 190) continue
    const y = 218 * Math.sqrt(Math.max(0, 1 - (rr / 840) ** 2)) - 24, len = 14 + d.rand() * 44
    // never down near a road: its tip stays well above any road under it
    const tip = y - len + 6
    if (k.circuit.all.some((o) => o.samples.some((s, j) => Math.hypot(s.x - x, s.z - z) < o.widths[j]! / 2 + len * 0.16 + 6 && tip < s.y + 14))) continue
    st.push(trs(x, y - len / 2 + 6, z, d.rand() * 6, new THREE.Vector3(len * 0.16, len, len * 0.16)))
  }
  d.instanced(new THREE.ConeGeometry(1, 1, 7).rotateX(Math.PI), new THREE.MeshStandardMaterial({ color: 0x26283c, roughness: 1, flatShading: true }), st, false)
  // the mouth of the sinkhole: a disc of sky, ragged round its edge
  const sky = new THREE.Mesh(new THREE.CircleGeometry(150, 40).rotateX(Math.PI / 2), new THREE.MeshBasicMaterial({ map: canvasTexture(256, 256, (c2, W, H) => {
    const gr = c2.createRadialGradient(W / 2, H / 2, 10, W / 2, H / 2, W / 2)
    gr.addColorStop(0, '#f4fbff'); gr.addColorStop(0.7, '#8fd0ff'); gr.addColorStop(1, '#2a5a90')
    c2.fillStyle = gr; c2.fillRect(0, 0, W, H)
  }), color: new THREE.Color(1.8, 1.8, 1.7), toneMapped: false, fog: false }))
  sky.position.set(90, 196, -420)
  sky.userData['keep'] = true
  root.add(sky)
  const rim: THREE.Matrix4[] = []
  for (let q = 0; q < 44; q++) { const a = (q / 44) * 6.283; rim.push(trs(90 + Math.cos(a) * 150, 192, -420 + Math.sin(a) * 150, d.rand() * 6, new THREE.Vector3(20, 16 + d.rand() * 20, 20))) }
  d.instanced(new THREE.IcosahedronGeometry(1, 1), new THREE.MeshStandardMaterial({ color: 0x3c4a38, roughness: 1, flatShading: true }), rim, false)
  // the shaft of light
  for (const [x, z, r0, r1, o] of [[60, -420, 120, 190, 0.1], [0, -430, 60, 120, 0.12], [-60, -400, 40, 90, 0.1]] as const) {
    const m = new THREE.Mesh(new THREE.CylinderGeometry(r0, r1, 240, 32, 1, true), new THREE.ShaderMaterial({ uniforms: { uO: { value: o * 0.8 } }, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, fog: false,
      vertexShader: 'varying vec3 vN, vV; varying float vH; void main(){ vec4 q = modelMatrix * vec4(position, 1.0); vN = normalize(mat3(modelMatrix) * normal); vV = normalize(cameraPosition - q.xyz); vH = uv.y; gl_Position = projectionMatrix * viewMatrix * q; }',
      fragmentShader: 'uniform float uO; varying vec3 vN, vV; varying float vH; void main(){ float e = pow(abs(dot(normalize(vN), normalize(vV))), 3.0); gl_FragColor = vec4(vec3(1.0, 0.95, 0.8) * uO * e * vH * vH * smoothstep(1.0, 0.8, vH), 1.0); }' }))
    m.position.set(x, 80, z)
    m.userData['keep'] = true
    root.add(m)
  }
}

/** A lit line down each edge of every road, and rock columns under the high ones. */
function edges(k: BuildKit): void {
  const { circuit: c, root, world: w, d } = k
  const line = new Mesher(), col = new Mesher()
  for (const cc of c.all) for (let i = 0; i < cc.count - 1; i += 2) {
    if (cc.gap[i] || cc.tube[i]) continue
    const p = cc.samples[i]!, r = cc.rights[i]!, t = cc.tangents[i]!, h = cc.widths[i]! / 2 + 0.15, yaw = Math.atan2(-t.x, -t.z)
    const pr = { i: -1, lat: 0, y: 0 }
    for (const s of [-1, 1]) {
      const x = p.x + r.x * s * h, z = p.z + r.z * s * h
      if (c.all.some((o) => o !== cc && o.roadAt(x, z, p.y + 1, pr))) continue
      line.box(0.22, 0.16, 4.1, x, p.y + s * Math.tan(cc.banks[i]!) * h + 0.06, z, 0xffffff, yaw)
    }
    if (i % 26 === 0) {
      const y = w.terrainAt(p.x, p.z), hgt = p.y - y - 1.6
      if (hgt > 3 && !c.all.some((o) => (o.near(p.x, p.z) ?? []).some((j) => o.samples[j]!.y < p.y - 5 && Math.hypot(o.samples[j]!.x - p.x, o.samples[j]!.z - p.z) < o.widths[j]! / 2 + 8))) {
        col.post(3.4, 5.5, hgt, p.x, y, p.z, 0x34364e, 8)
        w.addPost(p.x, p.z, 4, p.y - 3)
      }
    }
  }
  const m = new THREE.Mesh(line.build(), glow(0.7, 0.35, 1.7))
  m.userData['keep'] = true
  root.add(m)
  if (!col.empty) place(k, col, surface('rock'))
  void d
}

type Cluster = { im: THREE.InstancedMesh; at: { x: number; y: number; z: number; q: number; hue: number; lit: number }[] }

/** Crystals by the thousand: small ones everywhere, towers in the Great Hall. */
function crystals(k: BuildKit): Cluster {
  const { circuit: c, d, root, world: w } = k
  const shape = new THREE.CylinderGeometry(0.62, 0.8, 1, 6).translate(0, 0.5, 0)
  const tip = new THREE.ConeGeometry(0.62, 0.4, 6).translate(0, 1.2, 0)
  const mg = new Mesher()
  mg.add(shape, new THREE.Matrix4(), 0xffffff).add(tip, new THREE.Matrix4(), 0xffffff)
  const mats: THREE.Matrix4[] = [], at: Cluster['at'] = []
  const put = (x: number, z: number, s: number, tall: number, hue: number): void => {
    const y = w.terrainAt(x, z)
    for (let q = 0; q < 3; q++) {
      const t = q === 0 ? 0.06 : 0.3 + d.rand() * 0.35, a = d.rand() * 6.28, f = q === 0 ? 1 : 0.35 + d.rand() * 0.3
      // a leaning crystal can reach a long way: its whole length stays clear of every road
      // (see-through, so the road clean-up never looks at it)
      const bx = x + Math.cos(a) * s * 0.4 * q, bz = z + Math.sin(a) * s * 0.4 * q
      const ax = new THREE.Vector3(0, 1, 0).applyEuler(new THREE.Euler(Math.cos(a) * t, a, Math.sin(a) * t))
      let leans = false
      for (let u = 0.25; u <= 1.001 && !leans; u += 0.25) { const L = tall * f * u; if (d.roadGap(bx + ax.x * L, bz + ax.z * L) < s * f + 3) leans = true }
      if (leans) continue
      mats.push(new THREE.Matrix4().compose(new THREE.Vector3(x + Math.cos(a) * s * 0.4 * q, y - 1, z + Math.sin(a) * s * 0.4 * q), new THREE.Quaternion().setFromEuler(new THREE.Euler(Math.cos(a) * t, a, Math.sin(a) * t)), new THREE.Vector3(s * f, tall * f, s * f)))
      at.push({ x, y, z, q: mats.length - 1, hue, lit: 0 })
    }
  }
  for (let q = 0; q < 2600 && mats.length < 1500; q++) {
    const i = Math.floor(d.rand() * c.count), p = c.samples[i]!, r = c.rights[i]!, side = d.rand() < 0.5 ? -1 : 1
    const lat = side * (c.widths[i]! / 2 + 9 + d.rand() * d.rand() * 110), x = p.x + r.x * lat, z = p.z + r.z * lat
    const hall = Math.hypot(x - 70, z - 40) < 190
    const s = hall ? 2 + d.rand() * 4.4 : 1 + d.rand() * 2.2
    // leaning ones need room: never over a road
    if (d.roadGap(x, z) < s * 1.4 + 6) continue
    if (hall && w.terrainAt(x, z) > 30) continue
    put(x, z, s, hall ? 18 + d.rand() * 44 : 4 + d.rand() * 11, Math.floor(d.rand() * 3))
  }
  const mat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.12, metalness: 0.1, transparent: true, opacity: 0.9, flatShading: true, envMapIntensity: 1.6 })
  mat.onBeforeCompile = (s) => {
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying float vUp;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvUp = position.y;')
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vUp;').replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n totalEmissiveRadiance += vColor * (0.06 + 0.5 * vUp * vUp + pow(1.0 - abs(dot(normalize(vViewPosition), normal)), 2.0) * 1.1);')
  }
  mat.customProgramCacheKey = () => 'cave-crystal'
  const im = new THREE.InstancedMesh(mg.build(), mat, mats.length)
  mats.forEach((m, q) => im.setMatrixAt(q, m))
  const col = new THREE.Color()
  at.forEach((a) => im.setColorAt(a.q, col.set(COLORS[a.hue]!).multiplyScalar(0.5)))
  im.frustumCulled = false
  root.add(im)
  return { im, at }
}

/** The lake: still, dark water that takes the light of the crystals. */
function mirrorLake(k: BuildKit): (f: FrameInfo) => void {
  const mat = new THREE.MeshStandardMaterial({ color: 0x06202a, roughness: 0.06, metalness: 0.7, emissive: 0x04363c, envMapIntensity: 1.2 })
  const m = new THREE.Mesh(new THREE.CircleGeometry(230, 64).rotateX(-Math.PI / 2), mat)
  m.position.set(160, -3, 350)
  m.userData['keep'] = true
  k.root.add(m)
  return (f) => { mat.emissiveIntensity = 0.8 + Math.sin(f.time * 0.7) * 0.15 }
}

/** The grove: mushrooms as tall as trees beside the road, and low caps in it that spring you up. */
function grove(k: BuildKit): (f: FrameInfo) => void {
  const { circuit: c, d, root, world: w } = k
  // giant mushrooms: a stem that bends and tapers, a ring part way up, a domed
  // cap with a rolled lip, glowing gills under it and pale spots on top
  const stem = new Mesher(), dots = new Mesher()
  const capAt: THREE.Matrix4[][] = [[], [], []], gills: THREE.Matrix4[] = []
  for (let q = 0; q < 300 && gills.length < 90; q++) {
    const x = 300 + d.rand() * 340, z = 360 + d.rand() * 230, g = d.roadGap(x, z), s = 2.4 + d.rand() * 5
    if (g < s * 1.2 + 6) continue
    const y = w.terrainAt(x, z), h = 6 + d.rand() * 16
    if (y > 14) continue
    // the stem: three bending pieces, thick at the foot
    const lean = d.rand() * 6.28, bend = s * (0.12 + d.rand() * 0.2)
    let prev = new THREE.Vector3(x, y - 1, z)
    for (let p = 1; p <= 3; p++) {
      const u = p / 3, off = Math.sin(u * Math.PI * 0.9) * bend
      const next = new THREE.Vector3(x + Math.cos(lean) * off, y - 1 + h * u, z + Math.sin(lean) * off)
      stem.bar(prev, next, s * (0.26 - u * 0.09), 0xe8e2f2, 10)
      prev = next
    }
    // the ring (skirt) under the cap, and the foot swelling into the ground
    stem.add(new THREE.CylinderGeometry(s * 0.3, s * 0.42, s * 0.16, 14, 1, true), trs(prev.x, prev.y - h * 0.22, prev.z), 0xd8d0e8)
    stem.add(new THREE.SphereGeometry(s * 0.34, 12, 8), trs(x, y - 0.6, z, 0, new THREE.Vector3(1, 0.55, 1)), 0xd4cce4)
    const top = prev, yaw = d.rand() * 6.28
    capAt[q % 3]!.push(trs(top.x, top.y - s * 0.1, top.z, yaw, s))
    gills.push(trs(top.x, top.y - s * 0.12, top.z, yaw, s))
    // spots scattered over the dome
    for (let n = 0; n < 7; n++) {
      const a = d.rand() * 6.28, rr = 0.25 + d.rand() * 0.55, hy = Math.sqrt(Math.max(0, 1 - rr * rr)) * 0.62
      dots.add(new THREE.SphereGeometry(s * (0.06 + d.rand() * 0.05), 8, 5), trs(top.x + Math.cos(a) * rr * s, top.y - s * 0.1 + hy * s + 0.05, top.z + Math.sin(a) * rr * s, 0, new THREE.Vector3(1, 0.35, 1)), 0xf6f0ff)
    }
  }
  place(k, stem, surface('plaster'))
  place(k, dots, surface('plaster'))
  // the cap: a dome rolling over into a lip (lathed round)
  const prof = [[0, 0.64], [0.3, 0.6], [0.58, 0.5], [0.8, 0.33], [0.95, 0.14], [1.02, 0.02], [0.96, -0.04], [0.82, 0]].map(([a, b]) => new THREE.Vector2(a!, b!))
  const capGeo = new THREE.LatheGeometry(prof, 28)
  const tones: [number, number][] = [[0x24a8c8, 0x0a8ab0], [0x8a4ae0, 0x6a28c8], [0xd04aa0, 0xb02a80]]
  const capMats = tones.map(([c0, e]) => new THREE.MeshStandardMaterial({ color: c0, roughness: 0.42, emissive: e, emissiveIntensity: 0.75 }))
  capAt.forEach((list, n) => { if (list.length) d.instanced(capGeo, capMats[n]!, list, false) })
  const gillGeo = new THREE.CircleGeometry(0.84, 28).rotateX(Math.PI / 2)
  const gillMat = new THREE.MeshBasicMaterial({ color: new THREE.Color(1.6, 1.3, 2.2), toneMapped: false, side: THREE.DoubleSide })
  if (gills.length) d.instanced(gillGeo, gillMat, gills, false)

  // the springs: three pairs across the grove's main road, with the middle left clear
  const caps: { m: THREE.Mesh; x: number; z: number; sq: number }[] = []
  const springMat = new THREE.MeshStandardMaterial({ color: 0xff5ab0, roughness: 0.45, emissive: 0xff2a90, emissiveIntensity: 0.8 })
  for (const [px, pz, side] of [[385, 503, -1], [400, 499, 1], [470, 462, 1], [484, 450, -1], [535, 384, -1], [546, 362, 1]] as const) {
    const i = c.track(px, pz, 0, c.count, 7), p = c.samples[i]!, r = c.rights[i]!, lat = side * (c.widths[i]! / 2 - 4), x = p.x + r.x * lat, z = p.z + r.z * lat
    const m = new THREE.Mesh(new THREE.SphereGeometry(2.8, 24, 8, 0, 6.3, 0, 1.57), springMat)
    m.scale.y = 0.16
    m.position.set(x, p.y + 0.02, z)
    m.userData['keep'] = true
    root.add(m)
    w.zones.push({ x, z, r: 2.6, y0: p.y - 2, y1: p.y + 3, lift: 13, on: true })
    caps.push({ m, x, z, sq: 0 })
  }
  return (f) => {
    for (const m of capMats) m.emissiveIntensity = 0.65 + Math.sin(f.time * 1.3) * 0.2
    for (const cp of caps) {
      for (const o of f.racers) { const p = o.racer.car.position; if (Math.hypot(p.x - cp.x, p.z - cp.z) < 3 && cp.sq <= 0) { cp.sq = 1; if (o.isPlayer) k.note(67, 0.6) } }
      cp.sq = Math.max(0, cp.sq - f.dt * 2)
      cp.m.scale.y = 0.16 + Math.sin(cp.sq * 18) * 0.1 * cp.sq
    }
  }
}

/** The geode: a faceted purple bore, lit along six seams, driven all the way round. */
function geode(k: BuildKit): void {
  const { circuit: c, root, d } = k
  const pos: number[] = [], col: number[] = [], spikes: THREE.Matrix4[] = [], seams = new Mesher()
  const SEG = 22, cc = new THREE.Color()
  const at = (i: number, a: number, rr: number): THREE.Vector3 => { const p = c.samples[i]!, r = c.rights[i]!, R0 = c.tube[i]! || 9; return new THREE.Vector3(p.x + r.x * Math.sin(a) * rr, p.y + R0 - Math.cos(a) * rr, p.z + r.z * Math.sin(a) * rr) }
  for (let i = 0; i < c.count - 2; i += 2) {
    if (!c.tube[i] || !c.tube[i + 2]) continue
    for (let s = 0; s < SEG; s++) {
      const a0 = (s / SEG) * 6.2832, a1 = ((s + 1) / SEG) * 6.2832
      const n = 0.35 + 0.65 * Math.abs(Math.sin(i * 12.9 + s * 78.2) * 43758.5 % 1)
      const A = at(i, a0, 9.5), B = at(i + 2, a0, 9.5), C = at(i, a1, 9.5), D = at(i + 2, a1, 9.5)
      for (const [v1, v2, v3] of [[A, B, C], [C, B, D]] as const) {
        cc.setRGB(0.24, 0.07, 0.42).multiplyScalar(n)
        for (const v of [v1!, v2!, v3!]) { pos.push(v.x, v.y, v.z); col.push(cc.r, cc.g, cc.b) }
      }
    }
    for (let L = 0; L < 6; L++) { const a = L * 1.0472 + 0.5236; seams.bar(at(i, a, 9.2), at(i + 2, a, 9.2), 0.13, 0xffffff, 4) }
    // points of crystal outside the bore, so it looks like a geode from the cave
    for (let q = 0; q < 3; q++) { const a = d.rand() * 6.28, v = at(i, a, 10), o = at(i, a, 11); spikes.push(new THREE.Matrix4().compose(v, new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), o.sub(v).normalize()), new THREE.Vector3(1 + d.rand(), 2 + d.rand() * 5, 1 + d.rand()))) }
  }
  const g = new THREE.BufferGeometry()
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3))
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3))
  g.computeVertexNormals()
  const bore = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.25, metalness: 0.2, side: THREE.DoubleSide, emissive: 0x180a30, flatShading: true }))
  bore.userData['keep'] = true
  bore.frustumCulled = false
  root.add(bore)
  const sm = new THREE.Mesh(seams.build(), glow(2, 0.8, 3.2))
  sm.userData['keep'] = true
  root.add(sm)
  const sp = d.instanced(new THREE.ConeGeometry(1, 1, 5).translate(0, 0.5, 0), new THREE.MeshStandardMaterial({ color: 0x9a50e0, roughness: 0.2, emissive: 0x3a1470, flatShading: true }), spikes, false)
  sp.userData['keep'] = true
  // a collar of light at each mouth
  for (let i = 1; i < c.count; i++) if (!!c.tube[i] !== !!c.tube[i - 1]) {
    const j = c.tube[i] ? i : i - 1, p = c.samples[j]!, t = c.tangents[j]!
    const ring = new THREE.Mesh(new THREE.TorusGeometry(9.7, 0.4, 8, 48), glow(2.6, 1, 3.6))
    ring.position.set(p.x, p.y + c.tube[j]!, p.z)
    ring.rotation.y = Math.atan2(t.x, t.z)
    ring.userData['keep'] = true
    root.add(ring)
  }
}

/** The warm air: a beam up the ramp, with rings of light rising in it. */
function warmAir(k: BuildKit): (f: FrameInfo) => void {
  const { circuit: c, root } = k
  let a = -1, b = -1
  // the climb up the updraught, from the geode's mouth to the ledge
  a = c.track(POINTS[30]![0], POINTS[30]![2], 0, c.count, POINTS[30]![1]); b = c.track(POINTS[33]![0], POINTS[33]![2], 0, c.count, POINTS[33]![1])
  const mat = glow(3, 2, 0.8)
  mat.transparent = true
  mat.opacity = 0.75
  const rings = Array.from({ length: 9 }, () => { const m = new THREE.Mesh(new THREE.TorusGeometry(10.5, 0.16, 6, 40), mat); m.userData['keep'] = true; root.add(m); return m })
  return (f) => {
    rings.forEach((m, q) => {
      const u = (f.time * 0.16 + q / rings.length) % 1, i = Math.min(c.count - 1, a + Math.floor(u * (b - a))), p = c.samples[i]!, t = c.tangents[i]!
      m.position.set(p.x, p.y + 4, p.z)
      m.lookAt(p.x + t.x, p.y + 4 + t.y, p.z + t.z)
    })
  }
}

/** A wall across a side road until it opens (clear of the main road, so it never blocks that). */
function barrier(k: BuildKit, br: Circuit): { at: number; set: (shut: boolean) => void } {
  const main = k.circuit
  let bi = 3
  for (; bi < Math.min(br.count - 1, 60); bi++) {
    const q = br.samples[bi]!
    if (main.samples.every((m, j) => Math.abs(m.y - q.y) > 8 || Math.hypot(m.x - q.x, m.z - q.z) > main.widths[j]! / 2 + br.widths[bi]! / 2 + 2)) break
  }
  const p = br.samples[bi]!, t = br.tangents[bi]!, yaw = Math.atan2(-t.x, -t.z), half = br.widths[bi]! / 2 + 1
  const solid: Solid = { x: p.x, z: p.z, r: half + 1, hx: half, hz: 0.7, cos: Math.cos(yaw), sin: Math.sin(yaw), top: p.y + 9, floor: p.y - 4 }
  k.world.movers.push(solid)
  return { at: bi, set: (shut) => { solid.top = shut ? p.y + 9 : -1e6 } }
}

/** The bridge of light over the lake: grows when a chain of five rings, for whoever gets there. */
function lightBridge(k: BuildKit, br: Circuit): { open: () => void; frame: (f: FrameInfo) => void } {
  const { root } = k
  br.bridged = true
  let i0 = br.gap.findIndex((g) => g)
  let i1 = i0
  while (br.gap[i1 + 1]) i1++
  i0--; i1++
  const a = br.samples[i0]!, b = br.samples[i1]!, len = Math.hypot(b.x - a.x, b.z - a.z) + 3, yaw = Math.atan2(b.x - a.x, b.z - a.z)
  const deck = movingDeck(k, 12, len, 0x103a5a, 0x7affff, 0.6)
  deck.set((a.x + b.x) / 2, (a.z + b.z) / 2, yaw, a.y, b.y, 0, 0)
  const top = new THREE.Mesh(new THREE.PlaneGeometry(11.6, len).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: new THREE.Color(0.4, 2.2, 2.8), transparent: true, opacity: 0.55, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false }))
  top.position.y = 0.12
  deck.mesh.add(top)
  const bar = barrier(k, br)
  // the shut gate: crossed beams of light
  const p = br.samples[bar.at]!, t = br.tangents[bar.at]!, half = br.widths[bar.at]! / 2
  const gate = new THREE.Group()
  gate.position.set(p.x, p.y, p.z)
  gate.rotation.y = Math.atan2(-t.x, -t.z)
  const gm = glow(0.5, 2, 2.6)
  for (const y of [0.8, 1.8, 2.8]) { const m = new THREE.Mesh(new THREE.BoxGeometry(half * 2 + 1, 0.16, 0.16), gm); m.position.y = y; gate.add(m) }
  gate.traverse((o) => { o.userData['keep'] = true })
  root.add(gate)
  let left = 0, grow = 0
  return {
    open: () => { left = 9 },
    frame: (f) => {
      left = Math.max(0, left - f.dt)
      // never taken away under anyone already on it
      const riding = f.racers.some((o) => o.racer.path === br && o.racer.pi > bar.at - 4)
      const on = left > 0 || riding
      grow = Math.max(0, Math.min(1, grow + (on ? f.dt * 1.1 : -f.dt * 0.8)))
      deck.mesh.visible = grow > 0.01
      deck.mesh.scale.set(1, 1, Math.max(0.01, grow))
      deck.pl.live = grow > 0.98
      br.shut = !on
      br.join!.odds = left > 4 ? 0.5 : 0
      bar.set(!on || grow < 0.6)
      gate.visible = !on
    },
  }
}

/** The Heart: a huge crystal shutting the straight way, which cracks on the last lap. */
function heartCrystal(k: BuildKit, br: Circuit): (f: FrameInfo, last: boolean) => void {
  const { root } = k
  const bar = barrier(k, br), p = br.samples[bar.at]!, t = br.tangents[bar.at]!
  const mat = new THREE.MeshStandardMaterial({ color: 0xff4ad0, roughness: 0.1, transparent: true, opacity: 0.85, emissive: 0xc0208a, flatShading: true })
  const halves = [-1, 1].map((s) => {
    const m = new THREE.Mesh(new THREE.OctahedronGeometry(8, 0), mat)
    m.scale.set(0.62, 1.2, 0.6)
    m.userData['keep'] = true
    root.add(m)
    return { m, s }
  })
  const r = br.rights[bar.at]!
  // crystals standing guard down the run, clear of it
  const g = new Mesher()
  for (let i = bar.at + 8; i < br.count - 12; i += 7) for (const s of [-1, 1]) {
    const q = br.samples[i]!, rr = br.rights[i]!, l = s * (br.widths[i]! / 2 + 5), y = q.y - 6
    // (clear of every road, not just this one: one stood on the edge of the main road beside it)
    if (k.d.roadGap(q.x + rr.x * l, q.z + rr.z * l) < 4.5) continue
    g.add(new THREE.ConeGeometry(1.6, 13 + (i % 5) * 2, 6), trs(q.x + rr.x * l, y + 5, q.z + rr.z * l, i, 1, 0, s * 0.16), 0xb050ff)
  }
  const gm = surface('paint', { rough: 0.2 })
  gm.emissive.set(0x4a1480)
  place(k, g, gm)
  let u = 0, rang = false
  return (f, last) => {
    u = last ? Math.min(1, u + f.dt * 0.5) : 0
    br.shut = !last
    br.join!.odds = last ? 0.7 : 0
    bar.set(!last)
    if (last && !rang) { rang = true; k.sfx('rockfall', 0.7); k.flash(1, 0.4, 0.9, 0.4); for (const n of [52, 59, 64, 71, 76]) k.note(n, 0.8) }
    if (!last) rang = false
    const e = u * u * (3 - 2 * u)
    for (const h of halves) {
      const off = h.s * (2.4 + e * (br.widths[bar.at]! / 2 + 7))
      h.m.position.set(p.x + r.x * off, p.y + 6 - e * 2, p.z + r.z * off)
      h.m.rotation.set(0, Math.atan2(-t.x, -t.z), -h.s * e * 0.5)
    }
    mat.emissiveIntensity = 0.8 + Math.sin(f.time * 2) * 0.3
  }
}

/** The notes: three colours of ringing crystal, the chains they make, and what those open. */
function resonance(k: BuildKit, openBridge: () => void, big: Cluster): (f: FrameInfo, dark: number, last: boolean) => void {
  const { circuit: c, root } = k
  interface Note { c: Circuit; i: number; lat: number; hue: number; p: THREE.Vector3; lit: boolean; ring: number; n: number }
  const notes: Note[] = []
  const row = (cc: Circuit, i0: number, hue: number, lat: (u: number, half: number) => number, n: number, gap = 12, up = 0): void => {
    for (let q = 0; q < n; q++) {
      const i = cc.closed ? (i0 + q * gap) % cc.count : i0 + q * gap
      if (i >= cc.count || cc.gap[i] || cc.tube[i] || cc.items.some((j) => Math.abs(j - i) < 5)) continue
      const p = cc.samples[i]!, r = cc.rights[i]!, half = cc.widths[i]! / 2, l = lat(q / Math.max(1, n - 1), half)
      notes.push({ c: cc, i, lat: l, hue, p: new THREE.Vector3(p.x + r.x * l, p.y + l * Math.tan(cc.banks[i]!) + 1.3 + up, p.z + r.z * l), lit: false, ring: 0, n: q })
    }
  }
  const at = (n: number) => { const q = POINTS[n]!; return c.track(q[0], q[2], 0, c.count, q[1]) }
  // the spiral: teal tucked against the wall, violet along the open edge
  row(c, at(7) + 8, 1, (_u, h) => h - 2.6, 8)
  row(c, at(7) + 14, 2, (_u, h) => -(h - 2.2), 8)
  // the Great Hall: all three, weaving across each other
  row(c, at(11) + 6, 0, (u) => Math.sin(u * 5) * 3, 11)
  row(c, at(11) + 8, 1, (u, h) => Math.cos(u * 6.3) * (h - 3), 11)
  row(c, at(11) + 10, 2, (u, h) => -Math.cos(u * 6.3) * (h - 2.6), 11)
  // the causeway, the grove, the way home
  row(c, at(16) + 10, 0, () => 0, 8, 14)
  row(c, at(18) + 4, 1, (_u, h) => h - 2.6, 6)
  row(c, at(22) + 14, 0, () => 0, 9)
  row(c, at(23) + 2, 2, (u, h) => (u < 0.5 ? 1 : -1) * (h - 4), 5, 14, 2.4)
  row(c, at(0) + 2, 0, () => 0, 4, 14)
  row(c.branches[1]!, 30, 2, (u, h) => Math.sin(u * 9) * (h - 2.4), 9)
  row(c.branches[2]!, 24, 0, () => 0, 10)

  const geo = new THREE.OctahedronGeometry(0.95, 0).scale(0.75, 1.5, 0.75)
  const mat = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.92, toneMapped: false })
  const im = new THREE.InstancedMesh(geo, mat, Math.max(1, notes.length))
  im.count = notes.length
  im.frustumCulled = false
  im.userData['keep'] = true
  root.add(im)
  const dot = softDot()
  const halos = Array.from({ length: 14 }, () => { const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: dot, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false })); s.userData = { t: 0 }; root.add(s); return s })
  for (const n of notes) if (n.n % 3 === 0) glowStreak(k, n.p.x, n.p.y - 1.2, n.p.z, 0, new THREE.Color(COLORS[n.hue]!).multiplyScalar(0.3), 5, 5)
  const chain = new Map<Racer, { hue: number; n: number; t: number; crashes: number; hits: number; want: number; cool: Map<Note, number> }>()
  // which big crystals each note wakes
  const wakes = notes.map((n) => big.at.filter((b) => Math.hypot(b.x - n.p.x, b.z - n.p.z) < 46))
  const SCALE = [0, 2, 3, 5, 7, 9, 10, 12, 14, 15, 17]
  const m4 = new THREE.Matrix4(), q4 = new THREE.Quaternion(), e = new THREE.Euler(), s3 = new THREE.Vector3(), col = new THREE.Color()
  let lead: Racer | null = null, lap = 0, clock = 0, halo = 0, tick = 0
  return (f, dark, last) => {
    clock += f.dt
    if (f.racers.length && f.racers[0]!.racer !== lead) { lead = f.racers[0]!.racer; chain.clear(); lap = 0; k.layers(0) }
    if (f.lap !== lap) { lap = f.lap; for (const n of notes) n.lit = last; for (const b of big.at) b.lit = last ? 1 : 0 }
    for (const o of f.racers) {
      const r = o.racer, p = r.car.position
      let ch = chain.get(r)
      if (!ch) { ch = { hue: -1, n: 0, t: 0, crashes: r.crashes, hits: r.hits, want: Math.floor(Math.random() * 2), cool: new Map() }; chain.set(r, ch) }
      ch.t -= f.dt
      const broke = r.crashes > ch.crashes || r.hits > ch.hits || r.rescue > 0
      ch.crashes = r.crashes
      ch.hits = r.hits
      if (ch.n > 0 && (ch.t <= 0 || broke)) { ch.n = 0; ch.hue = -1; ch.want = Math.floor(Math.random() * 2) }
      let hint: number | null = null, hd = 1e9
      notes.forEach((n, qi) => {
        const dx = n.p.x - p.x, dz = n.p.z - p.z
        if (!o.isPlayer && n.c === r.path && n.hue === ch!.want) { const ah = n.i - r.pi; if (ah > 4 && ah < 34 && ah < hd) { hd = ah; const lim = n.c.widths[n.i]! / 2 - 3; hint = Math.max(-lim, Math.min(lim, n.lat)) } }
        if (dx * dx + dz * dz > 6.2 || Math.abs(p.y + 0.9 - n.p.y) > 2.6 || (ch!.cool.get(n) ?? 0) > clock) return
        ch!.cool.set(n, clock + 4)
        n.ring = 1
        n.lit = true
        for (const b of wakes[qi]!) b.lit = 1
        if (n.hue === ch!.hue) ch!.n++
        else { ch!.hue = n.hue; ch!.n = 1 }
        ch!.t = 2
        const h = halos[halo++ % halos.length]!
        h.position.copy(n.p)
        ;(h.material as THREE.SpriteMaterial).color.set(COLORS[n.hue]!).multiplyScalar(1.6)
        h.userData['t'] = 0.7
        if (o.isPlayer) {
          k.note(52 + n.hue * 5 + SCALE[Math.min(10, ch!.n - 1)]!, 0.9)
          k.layers(Math.min(5, ch!.n))
          if (ch!.n === 3) k.announce('RESONANCE x3')
        } else if (Math.hypot(dx, dz) < 60 && lead && lead.car.position.distanceTo(p) < 60) k.note(52 + n.hue * 5, 0.2)
        if (ch!.n === 3) { r.car.kick(1.1); r.car.nitro = Math.min(1, r.car.nitro + 0.15) }
        if (ch!.n >= 5 && ch!.n % 5 === 0) {
          r.car.kick(1.3)
          openBridge()
          if (o.isPlayer) k.announce('BRIDGE OF LIGHT'); else k.announce(`${r.name.split(' ')[0]!.toUpperCase()} OPENED THE BRIDGE`)
        }
      })
      r.lineHint = hint
      r.pace = 1.12
      if (o.isPlayer) { if (ch.n === 0) k.layers(last ? 3 : 0) }
    }
    notes.forEach((n, q) => {
      n.ring = Math.max(0, n.ring - f.dt * 0.8)
      e.set(0, clock * (n.ring > 0 ? 9 : 1.4) + q, 0)
      m4.compose(n.p, q4.setFromEuler(e), s3.setScalar(1 - n.ring * 0.85))
      im.setMatrixAt(q, m4)
      const v = n.lit ? 1.5 + n.ring : (1.1 + Math.sin(clock * 3 + q) * 0.15) * (1 - dark * 0.45)
      im.setColorAt(q, col.set(COLORS[n.hue]!).multiplyScalar(v))
    })
    im.instanceMatrix.needsUpdate = true
    if (im.instanceColor) im.instanceColor.needsUpdate = true
    for (const h of halos) {
      const t = Math.max(0, (h.userData['t'] as number) - f.dt)
      h.userData['t'] = t
      h.scale.setScalar(2 + (0.7 - t) * 6)
      ;(h.material as THREE.SpriteMaterial).opacity = t * 0.5
    }
    // the great crystals: their own low light, full when a note near them has rung
    if (++tick % 4 === 0) {
      for (const b of big.at) {
        const base = last ? 1.25 : 0.5 * (1 - dark * 0.8)
        big.im.setColorAt(b.q, col.set(COLORS[b.hue]!).multiplyScalar(Math.max(base, b.lit * 1.3)))
      }
      if (big.im.instanceColor) big.im.instanceColor.needsUpdate = true
    }
  }
}
