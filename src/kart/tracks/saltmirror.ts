import * as THREE from 'three'
import { canvasTexture, fbm2, smooth, trs } from '../../game/biomes/kit'
import { GLSL_NOISE } from '../art/atmos'
import { Mesher, place, surface } from '../art/arch'
import type { BuildKit, FrameInfo, TrackDef, TrackPoint } from '../types'
import type { Racer } from '../Racer'
import type { Circuit } from '../Circuit'
import { arrows, gantry, glow } from './parts'

/*
 * Salt Mirror: a salt lake under a finger of water, so still that it holds
 * the whole sky. Off the brick village's ramp onto the Mirror, flat out with
 * no road but the water; up Cactus Island and off its crest; through the cut
 * blocks of the salt quarry (or the cutters' trench); over the pink lagoon's
 * causeway, where the flamingos go up; across the cracking shelf, and home
 * over the Mirror.
 *
 * The Wake: every car cuts a dry line through the water. Dry salt is quick
 * and grips, so run in a rival's line and you catch them; cut across one and
 * it throws you. Drift right round a salt pillar and the line closes into a
 * ring that kicks everyone who drives through it.
 *
 * Lap 2: sunset, deeper water, and lines that last four seconds, not six.
 * Last lap: night. Stars above and below, and the lines light the flat.
 */
const MIR = { w: 50, deck: 'mirror', rail: '' } as const
/** The whole lake, drawn in a little for a 55-60 s lap. */
const K = 0.94
const sc = (q: TrackPoint): TrackPoint => [q[0] * K, q[1], q[2] * K, q[3]]
const RAW: TrackPoint[] = [
  // 0: a short salt causeway for the grid, then straight out onto the water
  [0, 0.6, 0],
  [120, 0.12, -2, { ...MIR, w: 36 }],
  [225, 0.12, 8, MIR],
  // 3: the Mirror
  [320, 0.12, 30, MIR],
  [500, 0.12, 76, { ...MIR, items: true }],
  [700, 0.12, 44, MIR],
  [870, 0.12, -70, { ...MIR, items: true }],
  [985, 0.12, -220, { ...MIR, w: 40 }],
  // 8: Cactus Island: up, round and off its crest
  [1030, 3, -320, { w: 20 }],
  [1016, 13, -420, { items: true }],
  [944, 23, -492],
  [862, 27, -514, { pad: 0 }],
  [830, 29.2, -516],
  [806, 29, -516, { gap: true }],
  [776, 22, -514, { gap: true }],
  [738, 13, -510, { w: 26 }],
  [650, 4, -500, { w: 20 }],
  // 17: the quarry (the cutters' trench leaves)
  [560, 2.4, -520],
  [468, 2.4, -592, { bank: 3.6 }],
  [362, 2.4, -622, { items: true }],
  [262, 2.4, -580, { bank: 3.6 }],
  // 21: the trench rejoins
  [172, 2, -514],
  // the pink lagoon's causeway
  [70, 1, -478, { w: 16 }],
  [-24, 1, -534, { w: 16 }],
  [-122, 1, -474, { w: 16, items: true }],
  [-220, 1, -528, { w: 16 }],
  [-318, 1, -470, { w: 18 }],
  // the crystal shelf
  [-404, 0.6, -386, { w: 28 }],
  [-448, 0.5, -290, { w: 30 }],
  [-436, 0.5, -190, { w: 30, items: true }],
  // home over the Mirror
  [-380, 0.12, -106, { ...MIR, w: 42 }],
  [-280, 0.12, -40, { ...MIR, w: 42, pad: 0 }],
  [-170, 0.12, -8, { ...MIR, w: 36 }],
  [-96, 0.12, 0, { ...MIR, w: 30 }],
]
const POINTS = RAW.map(sc)
const ISLE = { x: 930 * K, z: -455 * K, r: 142 }
const QUARRY = { x: 366 * K, z: -566 * K, rx: 222, rz: 112 }

/** The sky, worked out rather than photographed, so the water can hold exactly the same one. */
const SKY = /* glsl */ `
  ${GLSL_NOISE}
  uniform float uDusk, uNight, uT;
  vec3 skyAt(vec3 d) {
    float h = max(d.y, 0.0);
    vec3 day = mix(vec3(0.46, 0.64, 0.86), vec3(0.05, 0.2, 0.58), pow(h, 0.5));
    vec3 dusk = mix(vec3(1.25, 0.5, 0.2), vec3(0.75, 0.22, 0.36), smoothstep(0.0, 0.22, h));
    dusk = mix(dusk, vec3(0.13, 0.11, 0.36), smoothstep(0.14, 0.75, h));
    vec3 night = mix(vec3(0.03, 0.06, 0.15), vec3(0.004, 0.008, 0.03), pow(h, 0.5));
    vec3 c = mix(mix(day, dusk, uDusk), night, uNight);
    // the sun, sinking
    vec3 sd = normalize(vec3(-0.75, mix(0.5, 0.045, uDusk), -0.2));
    float s = max(dot(d, sd), 0.0);
    vec3 sc = mix(vec3(1.0, 0.96, 0.88), vec3(1.6, 0.6, 0.2), uDusk);
    c += sc * (pow(s, 900.0) * 3.0 + pow(s, 24.0) * 0.3) * (1.0 - uNight);
    // clouds
    vec2 cp = d.xz / (h + 0.14) * 1.5 + uT * 0.006;
    float cl = smoothstep(0.5, 0.86, aFbm(cp) * 0.75 + aFbm(cp * 2.7 + 3.0) * 0.3) * smoothstep(0.02, 0.2, h) * (1.0 - uNight * 0.92);
    c = mix(c, mix(vec3(0.82, 0.86, 0.92), vec3(1.1, 0.46, 0.4), uDusk), cl * 0.7);
    if (uNight > 0.01) {
      // the Milky Way leans up over the finish
      vec3 ax = normalize(vec3(-0.2, 0.45, 0.87));
      float band = exp(-pow(dot(d, ax) * 3.2, 2.0));
      // (from the direction itself, not its angle round the sky: the angle jumps
      // where it wraps, which drew a hard seam down the night sky)
      vec2 mp = vec2(dot(d, vec3(3.0, 0.4, 1.9)), dot(d, vec3(-1.3, 5.0, 2.2)));
      float dust = aFbm(mp * 2.0) * 0.7 + aFbm(mp * 6.0) * 0.4;
      c += vec3(0.3, 0.3, 0.55) * band * dust * dust * 1.1 * uNight;
      c += vec3(0.4, 0.16, 0.4) * band * smoothstep(0.55, 0.9, aFbm(mp * 3.1 + 9.0)) * 0.4 * uNight;
      for (int k = 0; k < 2; k++) {
        vec3 sp = d * (k == 0 ? 130.0 : 240.0);
        vec3 cell = floor(sp), f = fract(sp) - 0.5;
        float r = fract(sin(dot(cell, vec3(12.99, 78.23, 37.72))) * 43758.5);
        float on = step(0.93 - band * 0.12, r);
        c += vec3(0.85, 0.92, 1.0) * on * smoothstep(0.22, 0.0, length(f)) * (0.5 + 1.8 * fract(r * 91.0)) * uNight * (0.75 + 0.25 * sin(uT * 2.0 + r * 60.0));
      }
    }
    return c;
  }`

export const saltmirror: TrackDef = {
  id: 'saltmirror',
  biome: 'arid',
  roadside: { skip: true },
  name: 'Salt Mirror',
  news: ['SUNSET - THE WATER DEEPENS', 'NIGHT - FOLLOW THE LIGHT'],
  ambience: 'desert',
  width: 18,
  bank: 2.6,
  shoulder: 14,
  accent: 0x8ae0ff,
  booms: false,
  rails: 'none',
  road: { lines: 'circuit', kerbColors: [0x3aa8c8, 0xf4f6f6], grime: 0xd8dcdc, edgeLine: 0xffffff, tone: 1.9, lift: 0.1 },
  terrain: { layers: ['snow_02', 'snow_02', 'rock_pitted_mossy', 'snow_02'], tile: [18, 34, 24, 9], tints: [0xe4e8ea, 0xd8dee2, 0xb0b4b8, 0xe8eaec] },
  groundBelow: 0.35,
  look: {
    tod: 'midday', generatedSky: true, noSky: true, fog: [0.46, 0.64, 0.86], fogDensity: 0.00016, fogBase: 0, fogFall: 0.01, sunGlow: 0.2,
    exposure: 0.95, sun: 1.1, hemi: 1.1, bloom: 0.34, env: 0.8, headlights: 0.35, grade: [1.1, 1.08, 0, 0.002, 0.008, 1.02, 1.0, 1.0, 0.3],
  },
  intro: [
    { a: [420, 2.2, -10], b: [640, 2.6, 10], la: [600, 6, 70], lb: [900, 10, -80] },
    { a: [1130, 40, -300], b: [1000, 34, -330], la: [960, 18, -470], lb: [860, 24, -510] },
    { a: [40, 10, -590], b: [-150, 5, -560], la: [-60, 2, -500], lb: [-260, 2, -490] },
  ],
  points: POINTS,
  branches: [{
    // the cutters' trench: straight through, one block wide
    name: "Cutters' trench", from: 17, to: 21, odds: 0.45,
    points: [[488, 1.6, -540, { w: 12 }], [400, 0.8, -546, { w: 11 }], [300, 0.8, -540, { w: 11 }], [232, 1.6, -530, { w: 12 }]].map((q) => sc(q as TrackPoint)),
  }],
  ground(x, z) {
    let h = -0.1
    // the village stands on a low bank of salt
    h = Math.max(h, 2.7 * smooth(250, 120, Math.abs(x - 20) + Math.max(0, Math.abs(z) - 60) * 2))
    const di = Math.hypot(x - ISLE.x, (z - ISLE.z) * 1.1) / ISLE.r
    if (di < 1.25) h = Math.max(h, 25 * Math.pow(smooth(1.1, 0.1, di), 0.8) + (fbm2(x * 0.03, z * 0.03) - 0.4) * 5 * smooth(1.1, 0.8, di))
    // the quarry: white terraces, cut square
    const q = Math.max(Math.abs(x - QUARRY.x) / QUARRY.rx, Math.abs(z - QUARRY.z) / QUARRY.rz)
    if (q < 1.15) { const t = smooth(1.12, 0.7, q + (fbm2(Math.floor(x / 24) * 0.7, Math.floor(z / 24) * 0.7) - 0.5) * 0.3); h = Math.max(h, Math.floor(t * 5) * 4.4) }
    return h
  },
  splat(_x, _z, _h, slope, _r, mix, tint) {
    const rock = smooth(0.5, 1.1, slope)
    mix[0] = 1 - rock
    mix[1] = 0
    mix[2] = rock * 0.1
    mix[3] = rock * 0.4
    tint.setRGB(1, 1, 1)
  },
  surfaceAt: () => 'concrete',
  async build(k) {
    const { circuit: c, world: w, d, root } = k
    gantry(k, 'Salt Mirror', '#8ae0ff')
    arrows(k, 0x8ae0ff, { out: 4 })
    const U = { uDusk: { value: 0 }, uNight: { value: 0 }, uT: { value: 0 } }
    const dome = new THREE.Mesh(new THREE.SphereGeometry(5000, 48, 24), new THREE.ShaderMaterial({
      side: THREE.BackSide, depthWrite: false, fog: false, uniforms: U,
      vertexShader: 'varying vec3 vD; void main(){ vD = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
      fragmentShader: `varying vec3 vD; ${SKY} void main(){ vec3 d = normalize(vD); d.y = abs(d.y); gl_FragColor = vec4(skyAt(d), 1.0); }`,
    }))
    dome.renderOrder = -10
    dome.frustumCulled = false
    dome.userData['keep'] = true
    root.add(dome)
    // the water: drawn first, so what hangs upside down under it shows over it
    const sheet = new THREE.Mesh(new THREE.CircleGeometry(4600, 64).rotateX(-Math.PI / 2), new THREE.ShaderMaterial({
      depthWrite: false, fog: false, uniforms: U,
      vertexShader: 'varying vec3 vW; void main(){ vec4 q = modelMatrix * vec4(position, 1.0); vW = q.xyz; gl_Position = projectionMatrix * viewMatrix * q; }',
      fragmentShader: `varying vec3 vW; ${SKY}
        float hexEdge(vec2 p){ vec2 s = vec2(1.0, 1.7320508); vec4 hc = floor(vec4(p, p - vec2(0.5, 1.0)) / s.xyxy) + 0.5; vec4 h = vec4(p - hc.xy * s, p - (hc.zw + 0.5) * s); vec2 g = dot(h.xy, h.xy) < dot(h.zw, h.zw) ? h.xy : h.zw; g = abs(g); return 0.5 - max(dot(g, s * 0.5), g.x); }
        void main(){
          vec3 v = vW - cameraPosition; float dist = length(v); v /= dist;
          float rip = 0.012 / (1.0 + dist * 0.012);
          vec2 q = vW.xz * 0.35;
          vec3 n = normalize(vec3((aNoise(q + uT * 0.3) - 0.5) * rip, 1.0, (aNoise(q.yx - uT * 0.27) - 0.5) * rip));
          vec3 r = reflect(v, n); r.y = abs(r.y);
          float fr = 0.6 + 0.4 * pow(1.0 - abs(v.y), 3.0);
          vec3 sky = skyAt(normalize(r));
          float wob = aNoise(vW.xz * 0.12) * 1.6;
          float crack = smoothstep(0.05, 0.0, hexEdge(vW.xz / 7.0 + wob * 0.12)) * smoothstep(120.0, 10.0, dist);
          vec3 salt = mix(mix(vec3(0.34, 0.46, 0.56), vec3(0.4, 0.2, 0.24), uDusk), vec3(0.012, 0.02, 0.05), uNight);
          salt += crack * mix(vec3(0.16), vec3(0.04, 0.07, 0.12), uNight);
          gl_FragColor = vec4(mix(salt, sky, fr), 1.0);
        }`,
    }))
    sheet.renderOrder = -9
    sheet.frustumCulled = false
    sheet.userData['keep'] = true
    root.add(sheet)

    // ── what stands in the water, and its image upside down in it
    const upright = new Mesher()
    /** Salt pillars on the Mirror: drift round them. Clear of the middle lane. */
    const pillars: { x: number; z: number; r: number }[] = []
    for (let i = 0; i < c.count; i++) {
      // (none any more: they stood on the lane, half sunk in the Mirror, and read as see-through)
      if (c.deck[i] !== 6 || c.widths[i]! < 39 || c.count > 0) continue
      if (pillars.some((q) => Math.hypot(q.x - c.samples[i]!.x, q.z - c.samples[i]!.z) < 74)) continue
      if (c.items.some((j) => Math.abs(j - i) < 16)) continue
      const side = pillars.length % 2 ? 1 : -1, lat = side * (12 + (pillars.length % 3) * 2), p = c.samples[i]!, r = c.rights[i]!
      const x = p.x + r.x * lat, z = p.z + r.z * lat
      pillars.push({ x, z, r: 2.2 })
      let y = 0
      for (let q = 0; q < 5; q++) { const rad = 2.4 - q * 0.36 + (q % 2) * 0.3; upright.post(rad * 0.86, rad, 2.1, x, y, z, [0xf4f6f6, 0xe6ecee, 0xfafcfc][q % 3]!, 7); y += 2 }
      w.addPost(x, z, 2.3)
    }
    // far stacks of salt, and rows of drying cones beside the Mirror
    for (let q = 0; q < 170; q++) {
      const i = Math.floor(d.rand() * c.count), p = c.samples[i]!, r = c.rights[i]!, side = d.rand() < 0.5 ? -1 : 1
      const lat = side * (c.widths[i]! / 2 + 16 + d.rand() * d.rand() * 240), x = p.x + r.x * lat, z = p.z + r.z * lat
      if (d.roadGap(x, z) < 13 || w.terrainAt(x, z) > 0.2) continue
      const s = 0.8 + d.rand() * 2.4
      upright.add(new THREE.ConeGeometry(s * 1.5, s * 1.7, 9), trs(x, s * 0.82, z), 0xf6f8f8)
      // (solid: drive into one and it stops you)
      w.addPost(x, z, s * 1.2)
    }
    place(k, upright, surface('stone', { rough: 0.75 }))
    const inWater = (m: Mesher, tone: number): void => {
      if (m.empty) return
      const mesh = new THREE.Mesh(m.build(), new THREE.MeshStandardMaterial({ color: tone, vertexColors: true, roughness: 0.8, side: THREE.DoubleSide }))
      mesh.scale.y = -1
      mesh.position.y = -0.02
      mesh.userData['keep'] = true
      root.add(mesh)
    }
    inWater(upright, 0xa8bcc8)
    // (no village: the little domed huts by the start are gone)
    island(k, inWater)
    quarry(k)
    const birds = lagoon(k)
    const shelf = crystalShelf(k)
    const wake = wakes(k, pillars)
    const twins = reflections(k)
    const L = saltmirror.look, dayFog = new THREE.Color(...L.fog), duskFog = new THREE.Color(0.8, 0.36, 0.22), nightFog = new THREE.Color(0.012, 0.022, 0.06)
    k.onFrame((f) => {
      const last = f.totalLaps > 1 && f.lap >= f.totalLaps
      const ease = Math.min(1, f.dt * 0.22)
      U.uDusk.value += ((f.lap >= 2 ? 1 : 0) - U.uDusk.value) * (f.lap < 2 ? 1 : ease)
      U.uNight.value += ((last ? 1 : 0) - U.uNight.value) * (f.lap < 2 ? 1 : ease)
      U.uT.value = f.time
      dome.position.copy(f.camera.position)
      sheet.position.set(f.camera.position.x, 0, f.camera.position.z)
      U_DUSK.v = U.uDusk.value
      const du = U.uDusk.value, n = U.uNight.value
      k.light(1 - du * 0.25 - n * 0.6, 1 - du * 0.15 - n * 0.45, 1 - du * 0.2 - n * 0.55)
      const fog = (root.parent as THREE.Scene | null)?.fog as THREE.FogExp2 | undefined
      if (fog) fog.color.copy(dayFog).lerp(duskFog, du).lerp(nightFog, n)
      wake(f, n)
      twins(f)
      birds(f)
      shelf(f)
    })
  },
}

/** How far into sunset (the wakes are tinted by it). */
const U_DUSK = { v: 0 }

/** Every car's line through the water: what it does to the others, and how it's drawn. */
function wakes(k: BuildKit, pillars: { x: number; z: number; r: number }[]): (f: FrameInfo, night: number) => void {
  const { root } = k
  const N = 150, STEP = 3
  interface Line { x: Float32Array; z: Float32Array; t: Float32Array; cut: Uint8Array; head: number; n: number; lx: number; lz: number; mesh: THREE.Mesh; pos: Float32Array; col: Float32Array; tint: THREE.Color; cool: number; turn: number; about: number; was: number }
  const tints = [0x40e0ff, 0xff5ab0, 0xffc23a, 0x7aff6a, 0xb07aff, 0xff7a3a]
  const lines = new Map<Racer, Line>()
  const mat = new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false, fog: false, side: THREE.DoubleSide })
  const make = (q: number): Line => {
    const pos = new Float32Array(N * 6), col = new Float32Array(N * 6), idx: number[] = []
    for (let i = 0; i < N - 1; i++) { const o = i * 2; idx.push(o, o + 1, o + 2, o + 1, o + 3, o + 2) }
    const g = new THREE.BufferGeometry()
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3))
    g.setAttribute('color', new THREE.BufferAttribute(col, 3))
    g.setIndex(idx)
    const mesh = new THREE.Mesh(g, mat)
    mesh.frustumCulled = false
    mesh.renderOrder = 1
    mesh.userData['keep'] = true
    root.add(mesh)
    return { x: new Float32Array(N), z: new Float32Array(N), t: new Float32Array(N).fill(-99), cut: new Uint8Array(N), head: 0, n: 0, lx: 1e9, lz: 1e9, mesh, pos, col, tint: new THREE.Color(tints[q % tints.length]!), cool: 0, turn: 0, about: -1, was: 0 }
  }
  const rings: { mesh: THREE.Mesh; x: number; z: number; r: number; until: number; hit: Map<Racer, number> }[] = []
  const ringMat = new THREE.MeshBasicMaterial({ color: new THREE.Color(0.8, 2.8, 3.2), transparent: true, opacity: 0.9, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false, fog: false })
  let clock = 0, told = 0, lead: Racer | null = null
  const fwd = new THREE.Vector3()
  return (f, night) => {
    clock += f.dt
    if (f.racers.length && f.racers[0]!.racer !== lead) {
      lead = f.racers[0]!.racer
      for (const l of lines.values()) { root.remove(l.mesh); l.mesh.geometry.dispose() }
      lines.clear()
      for (const r of rings) root.remove(r.mesh)
      rings.length = 0
      told = 0
    }
    const life = f.lap === 2 && f.totalLaps > 2 ? 4 : 6
    f.racers.forEach((o, q) => {
      const r = o.racer, p = r.car.position
      let l = lines.get(r)
      if (!l) { l = make(q); lines.set(r, l) }
      const wet = !r.air && r.rescue <= 0 && r.path.deck[r.pi] === 6
      l.cool -= f.dt
      // lay the line
      if (wet && Math.hypot(p.x - l.lx, p.z - l.lz) > STEP) {
        l.head = (l.head + 1) % N
        l.x[l.head] = p.x; l.z[l.head] = p.z; l.t[l.head] = clock
        l.cut[l.head] = Math.hypot(p.x - l.lx, p.z - l.lz) > 14 ? 1 : 0
        l.lx = p.x; l.lz = p.z
      }
      // what is it driving on?
      let dry = false
      if (wet) {
        r.car.getForwardDir(fwd)
        let best = 1e9, hint: number | null = null
        const s = r.path.samples[r.pi]!, rt = r.path.rights[r.pi]!
        for (const [other, m] of lines) {
          const own = other === r
          for (let j = 0; j < N; j++) {
            const a = (m.head - j + N) % N, age = clock - m.t[a]!
            if (age > life) break
            if (own && age < 2) continue
            const dx = m.x[a]! - p.x, dz = m.z[a]! - p.z, dd = dx * dx + dz * dz
            if (dd < 5.3) {
              const b = (a - 1 + N) % N, ex = m.x[a]! - m.x[b]!, ez = m.z[a]! - m.z[b]!, el = Math.hypot(ex, ez)
              if (m.cut[a] || el < 0.1 || clock - m.t[b]! > life + 1) continue
              const par = Math.abs(ex * fwd.x + ez * fwd.z) / el
              if (par > 0.9) dry = true
              else if (!own && par < 0.82 && l.cool <= 0 && Math.abs(r.car.getSpeed()) > 22) {
                // across a ridge of dry salt: thrown the way that line runs
                l.cool = 0.9
                const sg = Math.sign(ex * fwd.x + ez * fwd.z) || 1
                r.shove((ex / el) * sg * 7, (ez / el) * sg * 7)
                if (o.isPlayer) k.sfx('gust', 0.35)
              }
            }
            // the nearest line ahead, for a rival to aim at
            const ahead = dx * fwd.x + dz * fwd.z
            if (!own && ahead > 10 && ahead < 45 && dd < best) { best = dd; hint = (m.x[a]! - s.x) * rt.x + (m.z[a]! - s.z) * rt.z }
          }
        }
        r.lineHint = o.isPlayer || best > 2000 ? null : hint
      } else r.lineHint = null
      r.pace = wet ? (dry ? 1.24 : 1.12) : 1.05
      r.slick = wet && !dry ? 0.24 : 0
      if (o.isPlayer && dry && told === 0) { told = 1; k.announce('DRY LINE - FOLLOW IT') }
      // a drift held right round a pillar closes into a ring
      if (wet && r.car.drifting) {
        let near = -1, nd = 24
        pillars.forEach((pl, j) => { const dd = Math.hypot(pl.x - p.x, pl.z - p.z); if (dd < nd) { nd = dd; near = j } })
        if (near >= 0) {
          const pl = pillars[near]!, a = Math.atan2(p.z - pl.z, p.x - pl.x)
          if (near === l.about) { let da = a - l.was; if (da > Math.PI) da -= Math.PI * 2; if (da < -Math.PI) da += Math.PI * 2; l.turn += da } else { l.about = near; l.turn = 0 }
          l.was = a
          if (Math.abs(l.turn) > 4.4) {
            l.turn = 0
            const R = Math.max(6, nd)
            const mesh = new THREE.Mesh(new THREE.TorusGeometry(R, 0.45, 6, 64).rotateX(Math.PI / 2), ringMat)
            mesh.position.set(pl.x, 0.35, pl.z)
            mesh.userData['keep'] = true
            root.add(mesh)
            rings.push({ mesh, x: pl.x, z: pl.z, r: R, until: clock + 9, hit: new Map([[r, clock + 1]]) })
            r.car.kick(2)
            r.car.nitro = Math.min(1, r.car.nitro + 0.3)
            if (o.isPlayer) { k.announce('SALT RING'); k.note(76, 1) }
          }
        } else l.about = -1
      } else l.about = -1
      for (const g of rings) {
        if (!wet || Math.abs(Math.hypot(g.x - p.x, g.z - p.z) - g.r) > 2 || (g.hit.get(r) ?? 0) > clock) continue
        g.hit.set(r, clock + 1.5)
        r.car.kick(1.2)
      }
      // draw it
      const bright = 0.34 + night * 0.62
      for (let j = 0; j < N; j++) {
        const a = (l.head - j + N) % N, b = (a - 1 + N) % N, age = clock - l.t[a]!, o2 = j * 6
        const on = age < life && l.t[a]! > 0
        const ex = l.x[a]! - l.x[b]!, ez = l.z[a]! - l.z[b]!, el = Math.hypot(ex, ez) || 1
        const wd = on ? 1.05 : 0, nx = (-ez / el) * wd, nz = (ex / el) * wd
        l.pos.set([l.x[a]! + nx, 0.2, l.z[a]! + nz, l.x[a]! - nx, 0.2, l.z[a]! - nz], o2)
        const v = j > 1 && on && !l.cut[a] && !(j > 0 && l.cut[(a + 1) % N]) ? bright * Math.pow(1 - age / life, 0.7) : 0
        // pale dry salt by day, the car's own light at night
        const R = (l.tint.r * night + (1 - night) * (0.35 + U_DUSK.v * 0.6)) * v, G = (l.tint.g * night + (1 - night) * 0.85) * v, B = (l.tint.b * night + (1 - night)) * v
        l.col.set([R, G, B, R, G, B], o2)
      }
      l.mesh.geometry.getAttribute('position').needsUpdate = true
      l.mesh.geometry.getAttribute('color').needsUpdate = true
    })
    for (let q = rings.length - 1; q >= 0; q--) {
      const g = rings[q]!
      g.mesh.position.y = 0.35 + Math.sin(clock * 5) * 0.06
      if (clock > g.until) { root.remove(g.mesh); g.mesh.geometry.dispose(); rings.splice(q, 1) }
    }
  }
}

/** Each car upside down in the water under it. */
function reflections(k: BuildKit): (f: FrameInfo) => void {
  const { root } = k
  const flip = new THREE.Matrix4().makeScale(1, -1, 1)
  let lead: Racer | null = null, twins: { r: Racer; o: THREE.Object3D }[] = [], n = 0
  return (f) => {
    if (f.racers.length && (f.racers[0]!.racer !== lead || f.racers.length !== n)) {
      for (const t of twins) root.remove(t.o)
      twins = []
      lead = f.racers[0]!.racer
      n = f.racers.length
      for (const { racer } of f.racers) {
        const o = racer.car.mesh.clone(true), gone: THREE.Object3D[] = []
        o.traverse((x) => {
          if ((x as THREE.Light).isLight || (x as THREE.Sprite).isSprite || x.name === 'beam') gone.push(x)
          x.userData = { shared: true, keep: true }
          x.castShadow = false
          // faint, like anything seen in water
          const mesh = x as THREE.Mesh
          if (mesh.isMesh) {
            const pale = (m: THREE.Material): THREE.Material => { const q = m.clone(); q.onBeforeCompile = m.onBeforeCompile; q.customProgramCacheKey = m.customProgramCacheKey; q.transparent = true; q.opacity = Math.min(m.opacity, 0.42); return q }
            mesh.material = Array.isArray(mesh.material) ? mesh.material.map(pale) : pale(mesh.material)
          }
        })
        for (const x of gone) x.parent?.remove(x)
        o.matrixAutoUpdate = false
        root.add(o)
        twins.push({ r: racer, o })
      }
    }
    for (const t of twins) {
      const m = t.r.car.mesh
      t.o.visible = m.visible && m.position.y < 12 && m.position.distanceToSquared(f.camera.position) < 160 * 160 && (t.r.path.deck[t.r.pi] === 6 || t.r.air)
      if (!t.o.visible) continue
      m.updateMatrix()
      t.o.matrix.multiplyMatrices(flip, m.matrix)
      t.o.matrixWorldNeedsUpdate = true
    }
  }
}

/** White brick huts with domes either side of the start. */
function village(k: BuildKit, image: (m: Mesher, tone: number) => void): void {
  const { circuit: c, world: w, d } = k
  const m = new Mesher(), lit: THREE.Matrix4[] = []
  for (const i0 of [c.count - 46, c.count - 30, c.count - 14, 6, 22, 38, 54, 70, 86]) for (const side of [-1, 1]) {
    const i = (i0 + c.count) % c.count, p = c.samples[i]!, r = c.rights[i]!
    const lat = side * (c.widths[i]! / 2 + 12 + d.rand() * 5), x = p.x + r.x * lat, z = p.z + r.z * lat, y = w.terrainAt(x, z)
    if (d.roadGap(x, z) < 9 || w.blocked(x, z, 6)) continue
    const R = 4 + d.rand() * 1.8, yaw = Math.atan2(r.x, r.z)
    if (d.rand() < 0.55) {
      for (let q = 0; q < 6; q++) m.post(R - q * 0.06, R - (q - 1) * 0.06, 0.72, x, y + q * 0.75 - 0.4, z, q % 2 ? 0xf0f4f4 : 0xe2e8ea, 12)
      m.add(new THREE.SphereGeometry(R * 0.98, 14, 7, 0, 6.3, 0, 1.57), trs(x, y + 4, z), 0xf6f8f8)
    } else {
      for (let q = 0; q < 5; q++) m.box(R * 2, 0.86, R * 1.7, x, y + q * 0.9 + 0.1, z, q % 2 ? 0xeef2f2 : 0xe0e6e8, yaw)
      m.box(R * 2.15, 0.4, R * 1.85, x, y + 4.6, z, 0x2a98b8, yaw)
    }
    m.box(1.4, 2.4, 0.4, x - r.x * side * (R + 0.02), y + 1.2, z - r.z * side * (R + 0.02), 0x2a98b8, Math.atan2(r.x, r.z))
    lit.push(trs(x - r.x * side * (R + 0.1), y + 2.9, z - r.z * side * (R + 0.1), yaw, new THREE.Vector3(0.8, 0.5, 0.2)))
    w.addPost(x, z, R + 0.6)
  }
  place(k, m, surface('plaster'))
  d.instanced(new THREE.BoxGeometry(1, 1, 1), glow(2.6, 1.7, 0.8), lit, false)
  void image
}

/** Cactus Island: tall ribbed cacti and boulders up the slopes. */
function island(k: BuildKit, image: (m: Mesher, tone: number) => void): void {
  const { world: w, d } = k
  const m = new Mesher(), rock = new Mesher()
  for (let q = 0; q < 190; q++) {
    const a = d.rand() * 6.28, rr = Math.sqrt(d.rand()) * ISLE.r, x = ISLE.x + Math.cos(a) * rr, z = ISLE.z + Math.sin(a) * rr, y = w.terrainAt(x, z)
    if (y < 1 || d.roadGap(x, z) < 6 || w.blocked(x, z, 1.5)) continue
    if (q % 4 === 0) { const s = 0.8 + d.rand() * 1.6; rock.add(new THREE.IcosahedronGeometry(s, 1), trs(x, y + s * 0.2, z, d.rand() * 6), 0x9a8a78); w.addPost(x, z, s * 0.8); continue }
    // salt-flat plants, not cacti: silvery saltbush mounds, and tall pale
    // plumes of grass that catch the light
    if (q % 2) {
      const s = 0.9 + d.rand() * 1.3, col = [0x9aaa9c, 0xa8b4a4, 0x8c9c94][q % 3]!
      for (let n = 0; n < 4; n++) {
        const ox = (d.rand() - 0.5) * s * 1.4, oz = (d.rand() - 0.5) * s * 1.4, rr = s * (0.55 + d.rand() * 0.35)
        m.add(new THREE.IcosahedronGeometry(rr, 1), trs(x + ox, y + rr * 0.45, z + oz, d.rand() * 6, new THREE.Vector3(1, 0.7, 1)), col)
      }
      w.addPost(x, z, s * 0.9)
    } else {
      const h = 2.4 + d.rand() * 2.2
      for (let n = 0; n < 9; n++) {
        const ang = d.rand() * 6.28, lean = 0.35 + d.rand() * 0.5
        const top = new THREE.Vector3(x + Math.cos(ang) * lean * h * 0.4, y + h * (0.8 + d.rand() * 0.25), z + Math.sin(ang) * lean * h * 0.4)
        m.bar(new THREE.Vector3(x, y - 0.1, z), top, 0.05, 0xc8b890, 4)
        m.add(new THREE.SphereGeometry(0.28, 7, 5), trs(top.x, top.y + 0.4, top.z, ang, new THREE.Vector3(0.6, 2.2, 0.6)), 0xf2ead8)
      }
      m.add(new THREE.IcosahedronGeometry(0.9, 1), trs(x, y + 0.2, z, 0, new THREE.Vector3(1, 0.5, 1)), 0xb8ac84)
      w.addPost(x, z, 0.9)
    }
    void a
  }
  place(k, m, surface('paint', { rough: 0.85 }))
  place(k, rock, surface('rock'))
  // the crest seen hanging in the water as you fly off it
  const img = new Mesher()
  img.add(new THREE.SphereGeometry(1, 28, 10, 0, 6.3, 0, 1.57), trs(ISLE.x, 0, ISLE.z, 0, new THREE.Vector3(ISLE.r, 24, ISLE.r * 0.9)), 0xb0a89c)
  image(img, 0x9aa4ac)
}

/** The quarry: stacks of cut blocks, hoists, and lamps down the trench. */
function quarry(k: BuildKit): void {
  const { circuit: c, world: w, d } = k
  const m = new Mesher(), wood = new Mesher(), lamps: THREE.Matrix4[] = []
  // (no stacks of cut blocks or hoist huts: only the lamps down the trench)
  const tr = c.branches[0]!
  for (const [cc, step] of [[tr, 10], [c, 18]] as const) for (let i = 6; i < cc.count - 6; i += step) {
    const p = cc.samples[i]!
    if (Math.abs(p.x - QUARRY.x) > QUARRY.rx || Math.abs(p.z - QUARRY.z) > QUARRY.rz + 10) continue
    const r = cc.rights[i]!, s = (i / step) % 2 ? 1 : -1, lat = s * (cc.widths[i]! / 2 + 2.2), x = p.x + r.x * lat, z = p.z + r.z * lat
    if (d.roadGap(x, z) < 1.4) continue
    wood.post(0.12, 0.14, 3.4, x, p.y - 0.4, z, 0x6a5038, 6)
    lamps.push(trs(x, p.y + 3.2, z, 0, 0.34))
    w.addPost(x, z, 0.3)
  }
  if (!m.empty) place(k, m, surface('stone', { rough: 0.6 }))
  place(k, wood, surface('wood'))
  d.instanced(new THREE.SphereGeometry(1, 8, 6), glow(3, 2.2, 1.1), lamps, false)
}

/** The pink lagoon: rose water either side of the causeway, and flamingos that go up as you come. */
function lagoon(k: BuildKit): (f: FrameInfo) => void {
  const { d, root, circuit: c } = k
  const pink = new THREE.Mesh(new THREE.CircleGeometry(1, 64).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ map: canvasTexture(128, 128, (g, W, H) => {
    const gr = g.createRadialGradient(W / 2, H / 2, W * 0.1, W / 2, H / 2, W / 2)
    gr.addColorStop(0, 'rgba(255,110,160,0.75)'); gr.addColorStop(0.7, 'rgba(255,130,170,0.6)'); gr.addColorStop(1, 'rgba(255,150,180,0)')
    g.fillStyle = gr; g.fillRect(0, 0, W, H)
  }), transparent: true, opacity: 0.36, depthWrite: false, fog: false }))
  pink.scale.set(330, 1, 170)
  pink.position.set(-125 * K, 0.03, -500 * K)
  pink.userData['keep'] = true
  root.add(pink)
  // a flamingo: a smooth teardrop body, a long S of a neck tapering to a small
  // head, the bent black-tipped beak, thin legs with a knee, and soft wings
  // that darken to black at the tips
  const body = new Mesher()
  body.add(new THREE.SphereGeometry(0.5, 20, 14), trs(0, 1.55, 0.05, 0, new THREE.Vector3(0.78, 0.74, 1.35)), 0xff86a8)
  body.add(new THREE.ConeGeometry(0.28, 0.6, 14), trs(0, 1.62, 0.72, 0, 1, Math.PI / 2 + 0.25), 0xff98b4)
  const neck = [[0, 1.75, -0.5], [0, 2.15, -0.62], [0, 2.5, -0.5], [0, 2.78, -0.34], [0, 3.02, -0.42], [0, 3.16, -0.62]].map(([a, b, cc]) => new THREE.Vector3(a, b, cc))
  for (let n = 0; n < neck.length - 1; n++) body.bar(neck[n]!, neck[n + 1]!, 0.11 - n * 0.012, 0xff90b0, 8)
  for (let n = 1; n < neck.length - 1; n++) body.add(new THREE.SphereGeometry(0.105 - n * 0.012, 8, 6), trs(neck[n]!.x, neck[n]!.y, neck[n]!.z), 0xff90b0)
  body.add(new THREE.SphereGeometry(0.13, 12, 9), trs(0, 3.18, -0.66, 0, new THREE.Vector3(0.9, 0.95, 1.2)), 0xffa0bc)
  body.bar(new THREE.Vector3(0, 3.17, -0.78), new THREE.Vector3(0, 3.06, -0.96), 0.05, 0xf4e0d0, 6).bar(new THREE.Vector3(0, 3.06, -0.96), new THREE.Vector3(0, 2.94, -0.98), 0.035, 0x1a1a1a, 5)
  for (const s of [-0.13, 0.13]) {
    body.bar(new THREE.Vector3(s, 1.3, 0.05), new THREE.Vector3(s, 0.72, 0.12), 0.035, 0xe07890, 5)
    body.add(new THREE.SphereGeometry(0.05, 6, 5), trs(s, 0.72, 0.12), 0xd86a84)
    body.bar(new THREE.Vector3(s, 0.72, 0.12), new THREE.Vector3(s, 0.02, 0.02), 0.03, 0xe07890, 5)
    body.add(new THREE.ConeGeometry(0.09, 0.2, 6), trs(s, 0.02, -0.06, 0, 1, Math.PI / 2), 0xd86a84)
  }
  // a wing: a curved feathered blade, pink at the root and black at the tip
  const wing = new Mesher()
  const blade = new THREE.Shape()
  blade.moveTo(0, -0.32)
  blade.bezierCurveTo(0.6, -0.42, 1.2, -0.3, 1.62, 0.02)
  for (let n = 0; n < 5; n++) blade.lineTo(1.5 - n * 0.22, 0.22 + (n % 2) * 0.08)
  blade.bezierCurveTo(0.6, 0.36, 0.2, 0.3, 0, 0.28)
  blade.closePath()
  const bg = new THREE.ShapeGeometry(blade, 10).rotateX(-Math.PI / 2)
  wing.add(bg, new THREE.Matrix4(), 0xff6a96)
  wing.add(new THREE.ShapeGeometry(blade, 10).rotateX(-Math.PI / 2), trs(1.12, 0.012, 0, 0, new THREE.Vector3(0.32, 1, 0.9)), 0x1e1418)
  const N = 70
  const geoB = body.build(), geoW = wing.build()
  const mat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.8, side: THREE.DoubleSide, emissive: 0x3a0c18 })
  const im = new THREE.InstancedMesh(geoB, mat, N), wl = new THREE.InstancedMesh(geoW, mat, N), wr = new THREE.InstancedMesh(geoW, mat, N)
  for (const q of [im, wl, wr]) { q.frustumCulled = false; q.userData['keep'] = true; root.add(q) }
  const birds: { x: number; z: number; yaw: number; fly: number; ph: number; s: number }[] = []
  for (let q = 0; q < 900 && birds.length < N; q++) {
    const a = d.rand() * 6.28, rr = Math.sqrt(d.rand()), x = -125 * K + Math.cos(a) * rr * 290, z = -500 * K + Math.sin(a) * rr * 130
    if (d.roadGap(x, z) < 5) continue
    birds.push({ x, z, yaw: d.rand() * 6.28, fly: 0, ph: d.rand() * 6, s: 0.9 + d.rand() * 0.5 })
  }
  for (const q of [im, wl, wr]) q.count = birds.length
  void c
  const m4 = new THREE.Matrix4(), b4 = new THREE.Matrix4(), w4 = new THREE.Matrix4()
  return (f) => {
    birds.forEach((b, q) => {
      let near = 1e9
      for (const o of f.racers) { const p = o.racer.car.position; near = Math.min(near, Math.hypot(p.x - b.x, p.z - b.z)) }
      if (b.fly === 0 && near < 34) b.fly = 0.001
      if (b.fly > 0) { b.fly += f.dt; if (b.fly > 13) b.fly = 0 }
      // up, a wide circle, and back down to where it stood
      const u = b.fly / 13, up = Math.sin(Math.min(1, u) * Math.PI), ang = u * Math.PI * 2 + b.yaw
      const x = b.x + (Math.cos(ang) - Math.cos(b.yaw)) * 34 * up, z = b.z + (Math.sin(ang) - Math.sin(b.yaw)) * 34 * up, y = up * 24
      const yaw = b.fly > 0 ? -ang : b.yaw
      b4.copy(trs(x, y, z, yaw, b.s))
      im.setMatrixAt(q, b4)
      const flap = b.fly > 0 ? Math.sin(f.time * 11 + b.ph) * 0.8 : -1.25
      for (const [w, sd] of [[wr, 1], [wl, -1]] as const) {
        w4.makeRotationZ(flap * sd)
        if (sd < 0) w4.multiply(m4.makeRotationY(Math.PI))
        m4.makeTranslation(sd * 0.25, 1.7, 0).multiply(w4)
        w.setMatrixAt(q, m4.premultiply(b4))
      }
    })
    for (const q of [im, wl, wr]) q.instanceMatrix.needsUpdate = true
  }
}

/** The shelf: hexagons of salt that sink a little under every car, until the water takes them. */
function crystalShelf(k: BuildKit): (f: FrameInfo) => void {
  const { circuit: c, world: w, root } = k
  const tiles: { x: number; z: number; y: number; n: number; on: Set<Racer>; sink: number; patch: { x: number; z: number; r: number; surface: 'mud'; on: boolean } }[] = []
  for (let i = 0; i < c.count; i += 4) {
    const p = c.samples[i]!, r = c.rights[i]!, half = c.widths[i]! / 2
    if (half < 13.5 || c.deck[i] === 6 || p.x > -385 * K || p.z > -150 * K) continue
    for (let lat = -half + 4; lat <= half - 4; lat += 8) {
      const o = (i / 4) % 2 ? 4 : 0, l = lat + o - 2
      if (Math.abs(l) > half - 3.4) continue
      const patch = { x: p.x + r.x * l, z: p.z + r.z * l, r: 4, surface: 'mud' as const, on: false }
      w.patches.push(patch)
      tiles.push({ x: patch.x, z: patch.z, y: p.y, n: 0, on: new Set(), sink: 0, patch })
    }
  }
  const im = new THREE.InstancedMesh(new THREE.CylinderGeometry(4.3, 4.3, 0.12, 6), new THREE.MeshStandardMaterial({ color: 0xa8c4d0, roughness: 0.5, metalness: 0, emissive: 0x04141a }), Math.max(1, tiles.length))
  im.count = tiles.length
  im.frustumCulled = false
  im.receiveShadow = true
  im.userData['keep'] = true
  root.add(im)
  const m = new THREE.Matrix4(), col = new THREE.Color()
  let lead: Racer | null = null
  return (f) => {
    if (f.racers.length && f.racers[0]!.racer !== lead) { lead = f.racers[0]!.racer; for (const t of tiles) { t.n = 0; t.sink = 0; t.on.clear(); t.patch.on = false } }
    tiles.forEach((t, q) => {
      for (const o of f.racers) {
        const r = o.racer, p = r.car.position, inside = !r.air && Math.hypot(p.x - t.x, p.z - t.z) < 4
        if (inside && !t.on.has(r)) { t.on.add(r); t.n++; if (o.isPlayer) k.note(60 + (t.n % 5) * 3, 0.12) }
        else if (!inside) t.on.delete(r)
      }
      t.sink += (Math.min(1, t.n / 5) - t.sink) * Math.min(1, f.dt * 4)
      t.patch.on = t.n >= 5
      m.makeTranslation(t.x, t.y + 0.1 - t.sink * 0.14, t.z)
      im.setMatrixAt(q, m)
      im.setColorAt(q, col.setRGB(1 - t.sink * 0.55, 1 - t.sink * 0.35, 1 - t.sink * 0.2))
    })
    im.instanceMatrix.needsUpdate = true
    if (im.instanceColor) im.instanceColor.needsUpdate = true
  }
}

export type SaltPath = Circuit
