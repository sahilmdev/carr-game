import * as THREE from 'three'
import { canvasTexture, fbm2, smooth, softDot, trs } from '../../game/biomes/kit'
import { GLSL_NOISE } from '../art/atmos'
import { Mesher, place, surface } from '../art/arch'
import { forest } from '../art/foliage'
import type { BuildKit, FrameInfo, TrackDef, TrackPoint } from '../types'
import type { Zone } from '../World'
import { arrows, edgeLights, gantry, glow, findGap } from './parts'

/*
 * Pocket Planet: a race on top of a planet so small you can see it curve away
 * under you in every direction, with two moons swinging round it close enough
 * to touch. The road winds in five loops round the planet's crown, over its
 * little seas and forests, and the horizon is never more than a few hundred
 * metres off: crest a rise and the whole world falls away round you.
 *
 * Moon pass: the big moon comes round every twenty seconds, low overhead, and
 * its pull lifts everything under it. The moon jump only works then: launch
 * off the ramp while it's overhead and you float right across the canyon on
 * its pull; launch without it and you drop into the canyon. Day and night go
 * round every fifteen seconds as the planet spins.
 */
const R = 1400
/** The planet's surface height at a point (the crown is at y = 0). */
// (the crown stands 60 m up: the far loops dip well down the curve, and the game rescues anything below -80)
const LIFT = 60
const sph = (x: number, z: number): number => Math.sqrt(Math.max(0, R * R - x * x - z * z)) - R + LIFT
const RAW: [number, number, TrackPoint[3]?][] = []
for (let n = 0; n < 40; n++) {
  const a = (n / 40) * Math.PI * 2
  let r = 362 + 146 * Math.cos(a * 5)
  // the ridge: a narrow road with no rails, snaking along a knife-edge between two drops
  const ridge = n >= 26 && n <= 30
  if (ridge) r += n % 2 ? 30 : -30
  RAW.push([Math.cos(a) * r, Math.sin(a) * r, n === 0 ? { w: 22 } : ridge ? { w: 12, rail: '' } : n % 8 === 4 ? { items: true } : n % 8 === 6 ? { pad: 0 } : undefined])
}
const POINTS: TrackPoint[] = RAW.map(([x, z, o]) => [x, sph(x, z) + 0.4, z, o])
/** The moon jump: from one loop's tip straight across to the next one's, over the canyon. */
const JA = 16, JB = 24
const jumpPts = (): TrackPoint[] => {
  const a = POINTS[JA]!, b = POINTS[JB]!, out: TrackPoint[] = []
  const n = 6
  for (let q = 1; q < n; q++) {
    const u = q / n, x = a[0] + (b[0] - a[0]) * u, z = a[2] + (b[2] - a[2]) * u
    // a bridge arching over the canyon (a long glide over level ground could never land: the drone took everyone back)
    const lip = q === 1, land = q === n - 1
    out.push([x, sph(x, z) + 0.4 + Math.sin(u * Math.PI) * 26, z, lip ? { w: 16, pad: 0, raised: true, rail: 'LR' } : land ? { w: 18, raised: true, rail: 'LR' } : { raised: true, rail: 'LR', w: 16 }])
  }
  return out
}

export const planet: TrackDef = {
  id: 'planet',
  biome: 'temperate',
  roadside: { skip: true },
  name: 'Pocket Planet',
  news: ['THE UPDRAUGHT STRENGTHENS', 'NIGHT AND DAY, FASTER'],
  ambience: 'space',
  width: 20,
  bank: 3,
  shoulder: 24,
  accent: 0x7ae0a0,
  booms: false,
  rails: 'steel',
  sea: -200,
  far: 0x2a6a3a,
  farY: -1e6,
  road: { lines: 'circuit', kerbColors: [0x3ac06a, 0xf4f8f4], grime: 0x5a5a50, edgeLine: 0xf4f8f4, tone: 1, lift: 0.04 },
  terrain: { layers: ['grass', 'forest_floor', 'rock_pitted_mossy', 'coast_sand_01'], tile: [22, 11, 20, 16], tints: [0xa8d070, 0xb8c080, 0xb0a898, 0xf0e0b0] },
  look: {
    tod: 'midday', generatedSky: true, noSky: true, fog: [0.5, 0.62, 0.8], fogDensity: 0.00012, fogBase: 0, fogFall: 0.002, sunGlow: 0.5,
    exposure: 1.05, sun: 1.8, hemi: 1.0, bloom: 0.42, env: 0.9, headlights: 0.6,
    grade: [1.14, 1.08, 0.004, 0.006, 0.014, 1.04, 1.0, 0.98, 0.3],
  },
  intro: [
    { a: [500, 60, 300], b: [300, 40, 480], la: [0, -40, 0], lb: [0, -20, 0] },
    { a: [-200, 30, -200], b: [-100, 26, -300], la: [200, -30, -300], lb: [300, -40, -100] },
    { a: [0, 200, 0], b: [100, 260, 100], la: [0, -60, 0], lb: [0, -80, 0] },
  ],
  points: POINTS,
  branches: [{ name: 'Canyon bridge', from: JA, to: JB, odds: 0, points: jumpPts() }],
  ground(x, z) {
    let h = sph(x, z)
    // a little rolling country on the crown
    h += (fbm2(x * 0.008, z * 0.008) - 0.5) * 12
    // the ridge: the land falls away steeply both sides of it
    const ra = Math.atan2(z, x), rn = (((ra / (Math.PI * 2)) * 40) % 40 + 40) % 40
    if (rn > 25.3 && rn < 30.7) {
      const near = POINTS.slice(26, 31).reduce((m, p) => Math.min(m, Math.hypot(p[0] - x, p[2] - z)), 1e9)
      h -= 45 * smooth(14, 60, near) * smooth(25.3, 26.2, rn) * smooth(30.7, 29.8, rn)
    }
    // the canyon the moon jump crosses
    const a = POINTS[JA]!, b = POINTS[JB]!, abx = b[0] - a[0], abz = b[2] - a[2], L2 = abx * abx + abz * abz
    const t = Math.max(0, Math.min(1, ((x - a[0]) * abx + (z - a[2]) * abz) / L2))
    const d = Math.hypot(x - (a[0] + abx * t), z - (a[2] + abz * t))
    h -= 70 * smooth(0.12, 0.25, t) * smooth(0.88, 0.75, t) * smooth(60, 20, d)
    return h
  },
  splat(_x, _z, h, slope, roadDist, mix, tint) {
    const rock = smooth(0.55, 1, slope)
    mix[0] = (1 - rock) * 0.75
    mix[1] = (1 - rock) * 0.25
    mix[2] = rock
    mix[3] = smooth(8, 2, roadDist) * 0.25 * (1 - rock)
    tint.setRGB(1, 1, 1)
    void h
  },
  surfaceAt: () => 'grass',
  async build(k) {
    const { circuit: c, world: w, root, d } = k
    gantry(k, 'Pocket Planet', '#7ae0a0')
    arrows(k, 0x7ae0a0)
    edgeLights(k, new THREE.Color(0.8, 2.4, 1.4), { spacing: 26 })
    const U = { uT: { value: 0 }, uDay: { value: 1 }, uSun: { value: new THREE.Vector3(0.5, 0.6, 0.3) } }
    const sky = spaceDome(root, U)
    const globe = planetBody(k)
    const moons = moonsFx(k)
    // the little world on the crown: forests, a lake, standing stones, a toy volcano on the skyline
    forest(k, 'pine', d.spots(220, 14, 160, { clear: 11 }), { scale: [0.45, 0.8], tints: [0xb8d8a0, 0xa8c890] })
    forest(k, 'oak', d.spots(90, 20, 200, { clear: 16 }), { scale: [0.5, 0.8], tints: [0xc8e0a0] })
    const stones = new Mesher()
    for (const s of d.spots(40, 18, 120, { clear: 14 })) { stones.box(3, 7 + Math.random() * 5, 2, s.x, s.y + 3, s.z, 0x9a9a92, Math.random() * 6); w.addPost(s.x, s.z, 2) }
    place(k, stones, surface('stone'))

    // ── the canyon bridge: a shortcut arching over the canyon
    const br = c.branches[0]!

    const probe = { i: -1, lat: 0, y: 0 }
    k.onFrame((f: FrameInfo) => {
      const last = f.totalLaps > 1 && f.lap >= f.totalLaps
      // day and night: once round every 15 s (faster on the last lap)
      const spin = f.time * (Math.PI * 2) / (last ? 11 : 15)
      U.uSun.value.set(Math.cos(spin), Math.sin(spin) * 0.8 + 0.2, Math.sin(spin) * 0.4).normalize()
      const day = smooth(-0.15, 0.25, U.uSun.value.y)
      U.uDay.value = day
      U.uT.value = f.time
      k.light(0.25 + day * 0.85, 0.45 + day * 0.6, 0.5 + day * 0.5)
      sky(f)
      globe(f, day)
      // the moons, and how hard the big one pulls on what's under it
      const pull = moons(f, f.lap >= 2 ? 0.8 : 1)
      // always open: the canyon's own updraught carries you, the moon overhead carries you further
      void pull
      br.join!.odds = 0.5
      // never under the road: a car that ends up below the road surface is put back on top of it
      for (const o of f.racers) {
        const rc = o.racer, q = rc.car.position
        if (rc.air || rc.rescue > 0) continue
        for (const cc of c.all) {
          if (!cc.roadAt(q.x, q.z, q.y + 4, probe) || probe.i < 0) continue
          if (Math.abs(probe.lat) > cc.widths[probe.i]! / 2 + 0.5) continue
          if (q.y < probe.y - 0.35 && q.y > probe.y - 8) { q.y = probe.y + 0.05; rc.car.mesh.position.y = q.y }
          break
        }
      }
    })
  },
}

/** Space round the planet: stars, a nebula, the sun going round. */
function spaceDome(root: THREE.Group, U: { uT: { value: number }; uDay: { value: number }; uSun: { value: THREE.Vector3 } }): (f: FrameInfo) => void {
  const dome = new THREE.Mesh(new THREE.SphereGeometry(6000, 48, 24), new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, fog: false, uniforms: U,
    vertexShader: 'varying vec3 vD; void main(){ vD = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: `varying vec3 vD; uniform float uT, uDay; uniform vec3 uSun; ${GLSL_NOISE}
      void main(){
        vec3 d = normalize(vD);
        vec3 c = vec3(0.01, 0.012, 0.03);
        float neb = aFbm(d.xz * 2.0 + d.y * 1.4);
        c += vec3(0.25, 0.08, 0.35) * smoothstep(0.5, 0.85, neb) * 0.6 + vec3(0.05, 0.2, 0.35) * smoothstep(0.55, 0.9, aFbm(d.yz * 3.0 + 4.0)) * 0.5;
        vec3 sp = d * 200.0; vec3 cell = floor(sp), f = fract(sp) - 0.5;
        float r = fract(sin(dot(cell, vec3(12.99, 78.23, 37.72))) * 43758.5);
        c += vec3(1.0) * step(0.93, r) * smoothstep(0.2, 0.0, length(f)) * (0.5 + 1.5 * fract(r * 37.0));
        // the thin blue air over the planet's rim, brighter by day
        float rim = smoothstep(-0.25, 0.0, d.y) * smoothstep(0.35, 0.0, d.y);
        c += vec3(0.25, 0.5, 1.0) * rim * (0.25 + uDay * 0.9);
        c = mix(c, vec3(0.32, 0.55, 0.95), uDay * smoothstep(-0.05, 0.6, d.y) * 0.55);
        float s = max(dot(d, uSun), 0.0);
        c += vec3(1.6, 1.4, 1.0) * (pow(s, 900.0) * 6.0 + pow(s, 30.0) * 0.4);
        gl_FragColor = vec4(c, 1.0);
      }`,
  }))
  dome.renderOrder = -10
  dome.frustumCulled = false
  dome.userData['keep'] = true
  root.add(dome)
  return (f) => { dome.position.copy(f.camera.position) }
}

/** The whole planet beyond the crown: a sphere of continents, seas and ice caps under a shell of cloud. */
function planetBody(k: BuildKit): (f: FrameInfo, day: number) => void {
  const { root } = k
  const tex = canvasTexture(1024, 512, (g, W, H) => {
    for (let y = 0; y < H; y += 2) for (let x = 0; x < W; x += 2) {
      const n = Math.sin(x * 0.012) * Math.cos(y * 0.02) * 0.4 + Math.sin(x * 0.031 + y * 0.017) * 0.3 + Math.sin(x * 0.07 - y * 0.05) * 0.15
      const lat = Math.abs(y / H - 0.5) * 2
      let col = n > 0.05 ? (n > 0.35 ? '#7a8a5a' : '#4a9a4a') : n > -0.02 ? '#e8d8a0' : '#2a6ab0'
      if (lat > 0.82) col = '#f4f8ff'
      g.fillStyle = col
      g.fillRect(x, y, 2, 2)
    }
  })
  const globe = new THREE.Mesh(new THREE.SphereGeometry(R - 3, 128, 64, 0, Math.PI * 2, 0.62, Math.PI - 0.62), new THREE.MeshStandardMaterial({ map: tex, roughness: 0.9 }))
  globe.position.set(0, -R + LIFT, 0)
  // open over the crown, where the real ground is: a shell there covered the canyon and swallowed cars that fell in
  globe.userData['keep'] = true
  root.add(globe)
  const clouds = new THREE.Mesh(new THREE.SphereGeometry(R + 40, 64, 48), new THREE.MeshStandardMaterial({ map: canvasTexture(1024, 512, (g, W, H) => {
    g.clearRect(0, 0, W, H)
    for (let q = 0; q < 500; q++) { const x = Math.random() * W, y = H * 0.15 + Math.random() * H * 0.7; const gr = g.createRadialGradient(x, y, 0, x, y, 10 + Math.random() * 40); gr.addColorStop(0, 'rgba(255,255,255,0.5)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = gr; g.fillRect(x - 50, y - 50, 100, 100) }
  }), transparent: true, depthWrite: false, opacity: 0.85 }))
  clouds.position.set(0, -R + LIFT, 0)
  clouds.rotation.x = Math.PI / 2
  clouds.userData['keep'] = true
  // (not added: a shell of cloud round the whole planet sat over the track itself)
  void clouds
  // a toy volcano on the skyline, smoking
  const v = new Mesher()
  const vx = 640, vz = -420, vy = sph(vx, vz)
  v.add(new THREE.ConeGeometry(120, 110, 18, 1, true), trs(vx, vy + 40, vz, 0, 1), 0x5a4a44)
  v.add(new THREE.CircleGeometry(30, 18).rotateX(-Math.PI / 2), trs(vx, vy + 94, vz), 0xff6a20)
  place(k, v, surface('rock'), false).userData['keep'] = true
  const smoke = softDot()
  const puffs = Array.from({ length: 16 }, (_, q) => { const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: smoke, color: 0x8a8080, transparent: true, depthWrite: false, opacity: 0.4 })); s.userData['keep'] = true; root.add(s); return { s, t: q / 16 } })
  return (f) => {
    clouds.rotation.z = f.time * 0.004
    for (const p of puffs) { p.t = (p.t + f.dt * 0.05) % 1; p.s.position.set(vx + p.t * 30, vy + 100 + p.t * 120, vz + p.t * 10); p.s.scale.setScalar(20 + p.t * 60); p.s.material.opacity = 0.45 * (1 - p.t) }
  }
}

/** Two moons swinging round close overhead. Returns how hard the big one pulls on the moon jump (0-1). */
function moonsFx(k: BuildKit): (f: FrameInfo, speed: number) => number {
  const { root } = k
  const crater = canvasTexture(512, 256, (g, W, H) => {
    g.fillStyle = '#b8b4c0'; g.fillRect(0, 0, W, H)
    for (let q = 0; q < 160; q++) {
      const x = Math.random() * W, y = Math.random() * H, r = 3 + Math.random() * Math.random() * 30
      const gr = g.createRadialGradient(x, y, r * 0.2, x, y, r)
      gr.addColorStop(0, 'rgba(80,76,90,0.6)'); gr.addColorStop(0.8, 'rgba(120,116,130,0.5)'); gr.addColorStop(1, 'rgba(240,238,250,0.6)')
      g.fillStyle = gr; g.beginPath(); g.arc(x, y, r, 0, 6.3); g.fill()
    }
  })
  const big = new THREE.Mesh(new THREE.SphereGeometry(170, 64, 40), new THREE.MeshStandardMaterial({ map: crater, roughness: 0.9, emissive: 0x9a98b0, emissiveMap: crater, emissiveIntensity: 0.55 }))
  const small = new THREE.Mesh(new THREE.SphereGeometry(85, 48, 32), new THREE.MeshStandardMaterial({ map: crater, roughness: 0.9, color: 0xd8b8a0, emissive: 0xb08868, emissiveMap: crater, emissiveIntensity: 0.5 }))
  const halo = new THREE.Mesh(new THREE.SphereGeometry(205, 32, 24), new THREE.MeshBasicMaterial({ color: new THREE.Color(0.5, 0.8, 1.4), transparent: true, opacity: 0.22, side: THREE.BackSide, depthWrite: false, blending: THREE.AdditiveBlending }))
  // (no moons in the sky: taken out on request. The pull still comes round on its cycle, shown by the ring at the ramp)
  for (const m of [big, small, halo]) { m.userData['keep'] = true; m.visible = false }
  const a = POINTS[JA]!, b = POINTS[JB]!, mid = new THREE.Vector3((a[0] + b[0]) / 2, 0, (a[2] + b[2]) / 2)
  const axis = new THREE.Vector3(mid.x, 0, mid.z).normalize()
  let ph = 0
  return (f, speed) => {
    ph += f.dt * (Math.PI * 2) / (20 / speed)
    // the big moon's orbit passes straight over the moon jump's canyon
    const orbitR = 600, h = Math.cos(ph)
    const side = new THREE.Vector3(-axis.z, 0, axis.x)
    big.position.set(mid.x * (0.5 + 0.5 * h), 320 + Math.sin(ph) * orbitR * 0.5, mid.z * (0.5 + 0.5 * h)).addScaledVector(side, Math.sin(ph) * orbitR)
    halo.position.copy(big.position)
    big.rotation.y = ph * 0.5
    const ph2 = ph * 1.7 + 2
    small.position.set(Math.cos(ph2) * 700, 380 + Math.sin(ph2 * 0.5) * 120, Math.sin(ph2) * 700)
    // the pull: strongest straight overhead of the canyon
    const over = Math.hypot(big.position.x - mid.x, big.position.z - mid.z)
    return smooth(320, 80, over) * smooth(600, 250, big.position.y)
  }
}

void glow
