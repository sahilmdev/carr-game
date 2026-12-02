import * as THREE from 'three'
import { canvasTexture, softDot, trs } from '../../game/biomes/kit'
import { GLSL_NOISE } from '../art/atmos'
import { Mesher, place, surface } from '../art/arch'
import type { BuildKit, FrameInfo, TrackDef, TrackPoint } from '../types'
import type { Racer } from '../Racer'
import type { Solid } from '../World'
import { edgeLights, gantry, glow } from './parts'

/*
 * Event Horizon: a ring of road floating round a black hole, above the
 * blazing disc of matter falling into it. The outer ring is long and fast;
 * twice a lap the inner lane drops in close to the horizon, where it is
 * half the length, but time runs slow there: your car crawls (and stretches)
 * while the world outside races on. Dip in at the right moments and you come
 * out ahead; stay too long and you lose.
 *
 * Lap 2: the disc flares. Last lap: wreckage from a broken station falls in
 * across the road, glowing as it comes.
 */
const HR = 120
const RAW: TrackPoint[] = []
for (let n = 0; n < 24; n++) {
  const a = (n / 24) * Math.PI * 2
  const r = 700 + Math.sin(a * 3) * 80 + Math.cos(a * 5) * 30
  const y = 40 + Math.sin(a * 2 + 0.6) * 26
  RAW.push([Math.cos(a) * r, y, Math.sin(a) * r, n === 0 ? { w: 22 } : n % 6 === 3 ? { items: true } : n % 6 === 5 ? { pad: 0 } : undefined])
}
const POINTS: TrackPoint[] = RAW.map(([x, y, z, o]) => [x, y, z, { raised: true, rail: 'LR', deck: 'steel', ...o }])
/** An inner lane from control point `from` to `to`, sweeping in close to the horizon. */
const inner = (from: number, to: number): TrackPoint[] => {
  const a0 = (from / 24) * Math.PI * 2, a1 = (to / 24) * Math.PI * 2, out: TrackPoint[] = []
  const n = 6
  for (let q = 1; q < n; q++) {
    const u = q / n, a = a0 + (a1 - a0) * u
    const r = 700 - Math.sin(u * Math.PI) * 360
    out.push([Math.cos(a) * r, 34 - Math.sin(u * Math.PI) * 12, Math.sin(a) * r, { raised: true, rail: 'LR', deck: 'glass', w: 16 }])
  }
  return out
}

export const horizon: TrackDef = {
  id: 'horizon',
  biome: 'space',
  roadside: { skip: true },
  name: 'Event Horizon',
  news: ['THE DISC FLARES', 'WRECKAGE FALLING IN'],
  ambience: 'space',
  width: 20,
  bank: 3.2,
  shoulder: 2,
  accent: 0xff8a3a,
  booms: false,
  rails: 'steel',
  piers: 'none',
  sea: -80,
  groundBelow: 1e6,
  farY: -1e6,
  gravity: 21,
  road: { lines: 'circuit', kerbColors: [0xff7a2a, 0x2a2a34], grime: 0x2a2a34, edgeLine: 0xffd0a0, tone: 0.85, lift: 0.05, steel: 0x3a3e48, steelMetal: 0.85 },
  terrain: { layers: ['snow_02', 'snow_02', 'snow_02', 'snow_02'], tile: [20, 20, 20, 20], tints: [0x202020, 0x202020, 0x202020, 0x202020] },
  look: {
    tod: 'night', generatedSky: true, noSky: true, top: [0.01, 0.01, 0.02], horizon: [0.05, 0.03, 0.02], mix: 1, stars: 0,
    fog: [0.03, 0.02, 0.02], fogDensity: 0.0001, fogBase: 0, fogFall: 0.001, sunGlow: 0,
    exposure: 1.2, sun: 3, hemi: 1.6, bloom: 0.7, headlights: 1, env: 0.7,
    grade: [1.16, 1.12, 0.004, 0.002, 0.0, 1.06, 0.98, 0.92, 0.38],
  },
  intro: [
    { a: [900, 200, 300], b: [700, 160, 600], la: [0, 0, 0], lb: [0, 20, 0] },
    { a: [0, 60, -620], b: [-300, 50, -560], la: [0, 0, 0], lb: [-500, 30, 0] },
    { a: [-200, 300, 200], b: [200, 320, -100], la: [0, 0, 0], lb: [0, -40, 0] },
  ],
  points: POINTS,
  branches: [
    { name: 'Inner lane', from: 2, to: 8, odds: 0.5, points: inner(2, 8) },
    { name: 'Deep lane', from: 14, to: 20, odds: 0.5, points: inner(14, 20) },
  ],
  ground: () => -400,
  surfaceAt: () => 'concrete',
  async build(k) {
    const { circuit: c, world: w, root } = k
    gantry(k, 'Event Horizon', '#ff8a3a')
    edgeLights(k, new THREE.Color(2.8, 1.3, 0.5), { spacing: 18 })
    const U = { uT: { value: 0 }, uFlare: { value: 0 } }
    starfield(root, U)
    const disc = accretion(k, U)
    girders(k)
    // ── slow time on the inner lanes
    const lanes = [c.branches[0]!, c.branches[1]!]
    const dil = new Map<Racer, number>()
    const streakTex = softDot()
    void streakTex
    // ── wreckage on the last lap
    const wreck: { m: THREE.Mesh; s: Solid; a: number; r: number; y: number; v: number; warn: THREE.Mesh; live: boolean }[] = []
    const rockMat = new THREE.MeshStandardMaterial({ color: 0x5a5a62, roughness: 0.7, metalness: 0.6, emissive: 0xff5a20, emissiveIntensity: 0.6 })
    const warnMat = new THREE.MeshBasicMaterial({ color: new THREE.Color(3, 0.8, 0.2), transparent: true, opacity: 0.6, depthWrite: false, toneMapped: false, side: THREE.DoubleSide })
    let nextWreck = 2
    k.onFrame((f: FrameInfo) => {
      const last = f.totalLaps > 1 && f.lap >= f.totalLaps
      U.uT.value = f.time
      U.uFlare.value += ((f.lap >= 2 ? 1 : 0) - U.uFlare.value) * Math.min(1, f.dt * 0.4)
      disc(f)
      for (const o of f.racers) {
        const r = o.racer, car = r.car
        const deep = lanes.includes(r.path) ? Math.sin(Math.min(1, Math.max(0, r.pi / Math.max(1, r.path.count - 1))) * Math.PI) : 0
        const now = dil.get(r) ?? 0, s = now + (deep - now) * Math.min(1, f.dt * 3)
        dil.set(r, s)
        // time slows: the car crawls, and it stretches towards the hole
        if (s > 0.05) {
          const cap = 62 * (1 - s * 0.42)
          if (car.getSpeed() > cap) car.setSpeed(car.getSpeed() + (cap - car.getSpeed()) * Math.min(1, f.dt * 4))
        }
        car.mesh.scale.set(1 - s * 0.18, 1 - s * 0.1, 1 + s * 0.55)
      }
      // the player's view of slowed time: the world outside races (the disc spins faster)
      const me = f.racers.find((o) => o.isPlayer)
      const myDil = me ? dil.get(me.racer) ?? 0 : 0
      U.uT.value = f.time * (1 + myDil * 3)
      k.light(1 + myDil * 0.4, 1 - myDil * 0.2, 1)
      // the last lap's falling wreckage: across the road, glowing, with a ring to warn you
      if (last) {
        nextWreck -= f.dt
        if (nextWreck <= 0 && f.racers.length) {
          nextWreck = 2.2 + Math.random() * 1.6
          const lead = f.racers[Math.floor(Math.random() * f.racers.length)]!
          const i = (lead.racer.pi + 50) % lead.path.count, p = lead.path.samples[i]!
          const a = Math.atan2(p.z, p.x), r = Math.hypot(p.x, p.z) + 90
          const m = new THREE.Mesh(new THREE.IcosahedronGeometry(4 + Math.random() * 3, 0), rockMat)
          m.userData['keep'] = true
          root.add(m)
          const s: Solid = { x: 0, z: 0, r: 5, top: -1e6 }
          w.movers.push(s)
          const warn = new THREE.Mesh(new THREE.RingGeometry(5, 6.5, 32).rotateX(-Math.PI / 2), warnMat)
          warn.position.set(p.x, p.y + 0.2, p.z)
          warn.userData['keep'] = true
          root.add(warn)
          wreck.push({ m, s, a, r, y: p.y + 2, v: 30, warn, live: true })
        }
      }
      for (let q = wreck.length - 1; q >= 0; q--) {
        const wr = wreck[q]!
        wr.r -= wr.v * f.dt
        wr.a += f.dt * 0.15
        const x = Math.cos(wr.a) * wr.r, z = Math.sin(wr.a) * wr.r
        wr.m.position.set(x, wr.y, z)
        wr.m.rotation.x += f.dt * 2
        wr.s.x = x; wr.s.z = z; wr.s.top = wr.y + 4; wr.s.floor = wr.y - 4
        for (const o of f.racers) if (Math.hypot(o.racer.car.position.x - x, o.racer.car.position.z - z) < 6 && Math.abs(o.racer.car.position.y - wr.y) < 5) o.racer.struck()
        if (wr.r < HR) { root.remove(wr.m, wr.warn); wr.s.top = -1e6; w.movers.splice(w.movers.indexOf(wr.s), 1); wreck.splice(q, 1) }
      }
    })
  },
}

/** Space: dense stars, a galaxy band, and the light bent round the hole. */
function starfield(root: THREE.Group, U: { uT: { value: number } }): void {
  const dome = new THREE.Mesh(new THREE.SphereGeometry(6000, 48, 24), new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, fog: false, uniforms: U,
    vertexShader: 'varying vec3 vD; void main(){ vD = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: `varying vec3 vD; uniform float uT; ${GLSL_NOISE}
      void main(){
        vec3 d = normalize(vD);
        vec3 c = vec3(0.004, 0.004, 0.012);
        vec3 ax = normalize(vec3(0.3, 0.8, 0.5));
        float band = exp(-pow(dot(d, ax) * 3.5, 2.0));
        c += vec3(0.3, 0.22, 0.4) * band * (0.4 + aFbm(d.xz * 6.0) * 0.8) * 0.5;
        for (int k = 0; k < 2; k++) {
          vec3 sp = d * (k == 0 ? 220.0 : 420.0); vec3 cell = floor(sp), f = fract(sp) - 0.5;
          float r = fract(sin(dot(cell, vec3(12.99, 78.23, 37.72))) * 43758.5);
          c += mix(vec3(1.0, 0.85, 0.7), vec3(0.7, 0.85, 1.0), fract(r * 7.0)) * step(0.9 - band * 0.06, r) * smoothstep(0.22, 0.0, length(f)) * (0.4 + 1.6 * fract(r * 31.0));
        }
        gl_FragColor = vec4(c, 1.0);
      }`,
  }))
  dome.renderOrder = -10
  dome.frustumCulled = false
  dome.userData['keep'] = true
  root.add(dome)
}

/** The black hole and its disc: a swirling ring of fire, the photon ring, the disc's far side bent up over the top. */
function accretion(k: BuildKit, U: { uT: { value: number }; uFlare: { value: number } }): (f: FrameInfo) => void {
  const { root } = k
  const hole = new THREE.Mesh(new THREE.SphereGeometry(HR, 48, 32), new THREE.MeshBasicMaterial({ color: 0x000000, fog: false }))
  hole.userData['keep'] = true
  root.add(hole)
  const discFrag = `uniform float uT, uFlare; varying vec2 vUv; varying vec3 vW; ${GLSL_NOISE}
    void main(){
      float r = length(vW.xz), a = atan(vW.z, vW.x);
      float u = (r - ${HR + 20}.0) / 820.0;
      if (u < 0.0 || u > 1.0) discard;
      // matter streaming round: faster near the middle
      float spin = uT * (2.2 / (0.15 + u));
      float n = aFbm(vec2(a * 3.0 + spin * 0.4, u * 14.0)) * 0.7 + aFbm(vec2(a * 9.0 + spin, u * 40.0)) * 0.3;
      float heat = pow(1.0 - u, 2.2);
      // deep orange to amber, never white-hot: a white glow round the middle read as a sun
      vec3 c = mix(vec3(0.7, 0.16, 0.03), vec3(1.25, 0.6, 0.22), heat) * (0.25 + n * 1.2) * (0.35 + heat * 1.1) * (1.0 + uFlare * 0.6);
      // the innermost matter fades into the dark before it reaches the shadow
      c *= smoothstep(0.0, 0.1, u);
      // the side coming towards you is brighter
      c *= 0.65 + 0.55 * (0.5 + 0.5 * sin(a + 1.2));
      float alpha = smoothstep(0.0, 0.04, u) * smoothstep(1.0, 0.7, u) * (0.55 + n * 0.45);
      gl_FragColor = vec4(c, alpha);
    }`
  const discMat = new THREE.ShaderMaterial({
    uniforms: U, transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending,
    vertexShader: 'varying vec2 vUv; varying vec3 vW; void main(){ vUv = uv; vec4 w = modelMatrix * vec4(position, 1.0); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }',
    fragmentShader: discFrag,
  })
  const disc = new THREE.Mesh(new THREE.RingGeometry(HR + 20, HR + 860, 160, 8).rotateX(-Math.PI / 2), discMat)
  disc.position.y = -18
  disc.userData['keep'] = true
  root.add(disc)
  // the far side of the disc, bent up and over the hole by its gravity: a ring always facing you
  // the shadow: a black disc facing you, wider than the hole itself (light that comes
  // closer than this falls in), so the middle reads as nothing at all
  const shadow = new THREE.Mesh(new THREE.CircleGeometry(HR * 1.32, 96), new THREE.MeshBasicMaterial({ color: 0x000000, fog: false, side: THREE.DoubleSide }))
  shadow.userData['keep'] = true
  shadow.renderOrder = 3
  root.add(shadow)
  const lens = new THREE.Mesh(new THREE.RingGeometry(HR * 1.3, HR * 2.1, 128, 2), new THREE.ShaderMaterial({
    uniforms: U, transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending,
    vertexShader: 'varying vec2 vP; void main(){ vP = position.xy; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: `uniform float uT, uFlare; varying vec2 vP; ${GLSL_NOISE}
      void main(){
        float r = length(vP) / ${HR}.0, a = atan(vP.y, vP.x);
        float n = aFbm(vec2(a * 4.0 + uT * 1.4, r * 6.0));
        // the far side of the disc, bent up over the top and under the bottom: a thin
        // arc of orange light hugging the shadow, not a glowing ball
        float ring = smoothstep(1.36, 1.42, r) * smoothstep(2.05, 1.55, r);
        float arc = pow(abs(sin(a)), 1.6);
        vec3 c = mix(vec3(0.7, 0.18, 0.04), vec3(1.2, 0.62, 0.25), smoothstep(1.8, 1.4, r)) * (0.4 + n) * arc * (1.0 + uFlare * 0.5);
        // the photon ring: one hair-thin bright circle right at the shadow's edge
        float photon = smoothstep(0.012, 0.0, abs(r - 1.335)) * 1.6;
        gl_FragColor = vec4(c * ring * 0.8 + vec3(1.4, 1.1, 0.8) * photon, (ring * 0.6 + photon) * 0.9);
      }`,
  }))
  lens.userData['keep'] = true
  root.add(lens)
  return (f) => {
    lens.position.set(0, 0, 0)
    lens.lookAt(f.camera.position)
    shadow.position.set(0, 0, 0)
    shadow.lookAt(f.camera.position)
  }
}

/** Girders reaching in from the road towards the hole, and drifting wreckage far out. */
function girders(k: BuildKit): void {
  const { circuit: c, root } = k
  // (no anchor posts or cables under the road: it simply floats)
  void c; void Mesher
  const rocks: THREE.Matrix4[] = []
  for (let q = 0; q < 220; q++) {
    const a = Math.random() * 6.28, r = 900 + Math.random() * 1600, y = (Math.random() - 0.5) * 500
    rocks.push(trs(Math.cos(a) * r, y, Math.sin(a) * r, Math.random() * 6, 4 + Math.random() * 20, Math.random(), Math.random()))
  }
  k.d.instanced(new THREE.IcosahedronGeometry(1, 0), new THREE.MeshStandardMaterial({ color: 0x4a4a52, roughness: 0.8, metalness: 0.4 }), rocks, false)
  const beacons = new THREE.Mesh(new THREE.SphereGeometry(1, 8, 6), glow(3, 1.2, 0.4))
  beacons.visible = false
  root.add(beacons)
  void canvasTexture
}
