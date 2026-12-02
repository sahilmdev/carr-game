import * as THREE from 'three'
import { canvasTexture, fbm2, smooth, softDot, trs } from '../../game/biomes/kit'
import { GLSL_NOISE } from '../art/atmos'
import { Mesher, place, surface } from '../art/arch'
import { forest } from '../art/foliage'
import { mountainRing } from '../art/terrain'
import type { BuildKit, FrameInfo, TrackDef, TrackPoint } from '../types'
import type { Racer } from '../Racer'
import { arrows, edgeLights, gantry, glow, loopTracks } from './parts'

/*
 * Meteor Plateau: a high desert table under a violet night, in the middle of
 * a meteor shower. Out across the open plateau (or the safe, long way round
 * its rim), down through the canyon cut, up the observatory hill and over its
 * notch, across the old crater field and home.
 *
 * Impact: meteors come down on the open plateau. A red ring on the road and a
 * burning streak in the sky give three seconds' warning; under it when it
 * lands, you spin. Where it lands it leaves a crater for the rest of the race:
 * drive into the middle and it throws you up in a jump, clip its edge and it
 * shoves you off your line, drift round its rim and it pays out boost. By the
 * last lap the plateau is pocked all over, and no two races are the same.
 *
 * Lap 2: the shower thickens. Last lap: a meteor storm.
 */
/** The plateau, shattered by old impacts: a chicane, slabs to jump between, a crater bowl to ride round, a loop and a corkscrew. */
const S = 1.08
const R = { raised: true, rail: 'LR' } as const
const RAW: TrackPoint[] = [
  // 0: the line, then a fast chicane
  [0, 20, 0, { w: 22 }],
  [180, 20, -20, { pad: 0 }],
  [300, 20, 40, { w: 20 }],
  [400, 20, -30, { w: 20 }],
  // 4: the first impact field
  [500, 20, 40, { w: 24 }],
  [620, 20, 120, { w: 26, items: true }],
  [740, 21, 60, { w: 24 }],
  // 7: up onto the shattered slabs (the bypass stays on the ground)
  [820, 26, -30, { w: 20 }],
  [880, 34, -100, { ...R, w: 18, pad: 0 }],
  [920, 38.5, -150, { raised: true, w: 18 }],
  [945, 38.5, -180, { raised: true, gap: true, w: 18 }],
  [975, 32.5, -215, { ...R, w: 18 }],
  [1030, 34, -275, { raised: true, w: 18, pad: 0 }],
  [1055, 34, -305, { raised: true, gap: true, w: 18 }],
  [1085, 28, -345, { ...R, w: 18 }],
  // 15: down into the great crater, and round the inside of its bowl
  [1140, 22, -420, { w: 20 }],
  [1120, 16, -540, { w: 20, pipe: 6 }],
  [1030, 12, -640, { w: 22, pipe: 7, items: true }],
  [880, 12, -680, { w: 22, pipe: 7 }],
  [760, 15, -610, { w: 20, pipe: 6 }],
  // 20: the second impact field
  [700, 20, -480, { w: 22 }],
  [560, 20, -470, { w: 24 }],
  [420, 20, -520, { w: 24, items: true }],
  [280, 20, -440, { w: 22, pad: 0 }],
  // 24: the corkscrew, once right over
  [200, 22, -340, { ...R, w: 18 }],
  [176, 23, -306, { ...R, w: 18, roll: 2.094 }],
  [152, 23, -272, { ...R, w: 18, roll: 4.189 }],
  [128, 23, -238, { ...R, w: 18, roll: 6.283 }],
  // 28: home, through the loop
  [60, 21, -150, { w: 20 }],
  [-60, 20, -110, { w: 22, items: true }],
  [-110, 20, -30, { w: 22 }],
]
const sc = (q: TrackPoint): TrackPoint => [q[0] * S, q[1], q[2] * S, q[3]]
const POINTS = RAW.map(sc)
/** Where the impact fields are, by control point. */
const FIELDS: [number, number][] = [[4, 6], [20, 23]]
const OBS = { x: -220, z: 260 }
const CRATER = { x: 940, z: -600 }
const CHASM = { x: 985, z: -250 }

const SKY = /* glsl */ `
  ${GLSL_NOISE}
  uniform float uT, uStorm;
  vec3 skyAt(vec3 d) {
    float h = max(d.y, 0.0);
    // violet night: a magenta glow low down, deep indigo overhead
    vec3 c = mix(vec3(0.36, 0.08, 0.3), vec3(0.04, 0.025, 0.13), pow(h, 0.3));
    c = mix(c, vec3(0.006, 0.006, 0.03), smoothstep(0.2, 0.85, h));
    // a nebula: two drifting veils of colour
    vec2 p = d.xz / (h + 0.25) * 0.9;
    float n1 = aFbm(p * 1.3 + 4.0), n2 = aFbm(p * 2.6 - 7.0 + uT * 0.004);
    c += vec3(0.55, 0.12, 0.6) * smoothstep(0.45, 0.85, n1) * 0.22 * smoothstep(0.08, 0.45, h);
    c += vec3(0.1, 0.35, 0.6) * smoothstep(0.55, 0.9, n2) * 0.28 * smoothstep(0.1, 0.6, h);
    // stars, twinkling
    for (int k = 0; k < 2; k++) {
      vec3 sp = d * (k == 0 ? 160.0 : 300.0);
      vec3 cell = floor(sp), f = fract(sp) - 0.5;
      float r = fract(sin(dot(cell, vec3(12.99, 78.23, 37.72))) * 43758.5);
      float on = step(0.92, r) * smoothstep(0.02, 0.15, h);
      c += vec3(0.9, 0.9, 1.0) * on * smoothstep(0.24, 0.0, length(f)) * (0.6 + 1.6 * fract(r * 77.0)) * (0.7 + 0.3 * sin(uT * 3.0 + r * 50.0));
    }
    // the storm reddens the low sky
    c += vec3(0.4, 0.08, 0.02) * uStorm * (1.0 - smoothstep(0.0, 0.3, h));
    return c;
  }`

export const meteor: TrackDef = {
  id: 'meteor',
  biome: 'arid',
  roadside: { skip: true },
  name: 'Meteor Plateau',
  news: ['THE SHOWER THICKENS', 'METEOR STORM'],
  ambience: 'desert',
  width: 20,
  bank: 2.4,
  shoulder: 30,
  accent: 0xc070ff,
  booms: false,
  rails: 'steel',
  far: 0x1a1024,
  farY: -40,
  road: { lines: 'circuit', kerbColors: [0x9a4ae0, 0xf0e8ff], grime: 0x5a4060, edgeLine: 0xe8d8ff, tone: 0.9, lift: 0.04, sheen: 0.4 },
  terrain: { layers: ['aerial_sand', 'mud_cracked_dry_03', 'rock_pitted_mossy', 'coast_sand_01'], tile: [30, 14, 22, 18], tints: [0x8a7aa0, 0x6e5e86, 0x5a5068, 0x9a88b0] },
  look: {
    tod: 'night', generatedSky: true, noSky: true, top: [0.03, 0.02, 0.1], horizon: [0.3, 0.1, 0.3], mix: 1, stars: 0,
    fog: [0.09, 0.045, 0.14], fogDensity: 0.0009, fogBase: 30, fogFall: 0.012, sunGlow: 0.1,
    exposure: 1.35, sun: 3, hemi: 2.6, bloom: 0.6, headlights: 1, env: 0.7,
    grade: [1.12, 1.08, 0.01, 0.004, 0.02, 1.04, 0.96, 1.06, 0.36],
  },
  intro: [
    { a: [400, 60, 220], b: [600, 50, 260], la: [700, 20, 60], lb: [820, 26, -30] },
    { a: [1200, 70, -150], b: [1150, 60, -250], la: [950, 38, -180], lb: [1030, 34, -275] },
    { a: [1100, 60, -800], b: [800, 50, -820], la: [940, 12, -620], lb: [760, 15, -610] },
  ],
  points: POINTS,
  loops: [{ x: 0, z: -130 * S, r: 12, side: 6 }],
  branches: [{
    // the bypass: on the ground round the shattered slabs. Longer, no jumps
    name: 'Bypass', from: 7, to: 15, odds: 0.35,
    points: ([[900, 20, -30, { w: 16 }], [1070, 20, -140, { w: 16, pad: 0 }], [1180, 20, -290, { w: 16 }]] as TrackPoint[]).map(sc),
  }],
  ground(gx, gz) {
    const x = gx / S, z = gz / S
    const n = fbm2(x * 0.006, z * 0.006)
    // the table top: flat, with a little roll, ending at a broken cliff
    const edge = Math.hypot((x - 550) / 1.2, z + 300) + (fbm2(x * 0.004 + 3, z * 0.004) - 0.5) * 220
    let h = 19.6 + (n - 0.5) * 1.2
    h = THREE.MathUtils.lerp(h, -60, smooth(780, 920, edge))
    // the chasm the slabs hang over
    h = THREE.MathUtils.lerp(h, -30, smooth(120, 70, Math.hypot(x - CHASM.x, (z - CHASM.z) * 0.8)))
    // the great crater: a bowl with a raised rim
    const cd = Math.hypot(x - CRATER.x, (z - CRATER.z) * 1.3)
    h += 9 * Math.exp(-(((cd - 170) / 30) ** 2)) - 12 * smooth(170, 60, cd)
    // the observatory hill
    h += 26 * Math.pow(smooth(200, 40, Math.hypot(x - OBS.x, z - OBS.z)), 1.4)
    // old craters pocking the land off the road
    h -= smooth(0.66, 0.8, fbm2(x * 0.02 + 11, z * 0.02 - 5)) * 3
    // mesas standing out beyond the drop
    h += smooth(1100, 1500, Math.hypot(x - 550, z + 300)) * (80 + n * 120)
    return h
  },
  splat(_x, _z, h, slope, roadDist, mix, tint) {
    const rock = smooth(0.45, 0.95, slope)
    mix[0] = (1 - rock) * 0.8
    mix[1] = (1 - rock) * 0.2 + smooth(10, 3, roadDist) * 0.3
    mix[2] = rock
    mix[3] = smooth(0, -30, h) * (1 - rock)
    tint.setRGB(1, 1, 1)
  },
  surfaceAt: () => 'sand',
  async build(k) {
    const { circuit: c, world: w, d, root } = k
    gantry(k, 'Meteor Plateau', '#c070ff')
    // the loop's hoop, drawn (it was driven but never shown)
    loopTracks(k, 0xd8c8f0, 0xc070ff)
    arrows(k, 0xc070ff)
    edgeLights(k, new THREE.Color(1.6, 0.7, 2.6), { spacing: 22 })
    mountainRing(root, 550 * S, -300 * S, { inner: 1500, outer: 3400, height: 260, rock: 0x2a1c30, seed: 23 })

    // ── the sky, and the far meteor trails that never stop
    const U = { uT: { value: 0 }, uStorm: { value: 0 } }
    const dome = new THREE.Mesh(new THREE.SphereGeometry(5000, 48, 24), new THREE.ShaderMaterial({
      side: THREE.BackSide, depthWrite: false, fog: false, uniforms: U,
      vertexShader: 'varying vec3 vD; void main(){ vD = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
      fragmentShader: `varying vec3 vD; ${SKY} void main(){ gl_FragColor = vec4(skyAt(normalize(vD)), 1.0); }`,
    }))
    dome.renderOrder = -10
    dome.frustumCulled = false
    dome.userData['keep'] = true
    root.add(dome)
    // a huge ringed world low over the mesas
    const planet = new THREE.Mesh(new THREE.SphereGeometry(420, 48, 32), new THREE.MeshBasicMaterial({ map: planetTexture(), fog: false, color: new THREE.Color(0.9, 0.8, 1.1) }))
    planet.position.set(-2600, 700, -2900)
    planet.rotation.z = 0.35
    planet.userData['keep'] = true
    root.add(planet)
    const ring = new THREE.Mesh(new THREE.RingGeometry(520, 820, 96), new THREE.MeshBasicMaterial({ map: ringTexture(), transparent: true, side: THREE.DoubleSide, fog: false, depthWrite: false }))
    ring.position.copy(planet.position)
    ring.rotation.set(-1.25, 0.2, 0.35)
    ring.userData['keep'] = true
    root.add(ring)
    const trailTex = streakTexture()
    const farTrails = Array.from({ length: 10 }, () => {
      const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: trailTex, color: new THREE.Color(1.6, 0.9, 2.2), transparent: true, depthWrite: false, fog: false, blending: THREE.AdditiveBlending }))
      s.userData['keep'] = true
      root.add(s)
      return { s, t: Math.random() * 3, x: 0, y: 0, z: 0, ang: 0 }
    })

    // ── the land: fallen meteorites with crystal growths, dead trees, the observatory
    const rocks = new Mesher(), shards = new Mesher()
    for (let q = 0; q < 900; q++) {
      const x = -350 + d.rand() * 1700, z = -900 + d.rand() * 1250
      const g = d.roadGap(x, z), s = 1.5 + d.rand() * d.rand() * 7
      if (g < 12 + s * 2) continue
      const y = w.terrainAt(x, z)
      if (y < 12 || w.blocked(x, z, s)) continue
      if (d.rand() < 0.6) continue
      rocks.add(new THREE.IcosahedronGeometry(s, 1), trs(x, y + s * 0.25, z, d.rand() * 6, new THREE.Vector3(1, 0.7 + d.rand() * 0.3, 1), d.rand(), d.rand()), [0x2a2030, 0x342838, 0x221a28][q % 3]!)
      // a cluster of crystal grown out of the old impact
      const n = 3 + Math.floor(d.rand() * 4)
      for (let e = 0; e < n; e++) {
        const a = d.rand() * 6.28, rr = s * (0.7 + d.rand() * 0.6), hgt = s * (0.8 + d.rand() * 1.6)
        shards.add(new THREE.ConeGeometry(s * 0.22, hgt, 5), trs(x + Math.cos(a) * rr, y + hgt * 0.4, z + Math.sin(a) * rr, d.rand() * 6, 1, (d.rand() - 0.5) * 0.7, (d.rand() - 0.5) * 0.7), [0xc060ff, 0x50d0ff, 0xff60c0][(q + e) % 3]!)
      }
      w.addPost(x, z, s * 0.9)
    }
    place(k, rocks, surface('rock'))
    const shardMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.2, metalness: 0.1, emissive: 0xffffff, emissiveIntensity: 0.0 })
    shardMat.onBeforeCompile = (s) => { s.fragmentShader = s.fragmentShader.replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance = vColor.rgb * 1.6;') }
    shardMat.customProgramCacheKey = () => 'meteor-shard'
    const sm = place(k, shards, shardMat, false)
    sm.userData['keep'] = true
    forest(k, 'dead', d.spots(60, 14, 160, { clear: 14, test: (_x, _z, y) => y > 14 }), { scale: [0.8, 1.3], tints: [0x4a3a50] })
    observatory(k)
    // the slabs: broken plates of the plateau hanging over the chasm, with glowing cracks, under the jumping road
    {
      const slabs = new Mesher(), cracks = new Mesher()
      for (let i = 0; i < c.count; i += 5) {
        if (!c.raised[i] || c.gap[i]) continue
        const p = c.samples[i]!
        if (Math.hypot(p.x - CHASM.x * S, p.z - CHASM.z * S) > 170) continue
        const yaw = Math.atan2(-c.tangents[i]!.x, -c.tangents[i]!.z), wd = c.widths[i]! + 8
        slabs.box(wd, 6 + Math.random() * 3, 12, p.x, p.y - 4.2, p.z, [0x3a2c44, 0x30243a][i % 2]!, yaw + (Math.random() - 0.5) * 0.15)
        slabs.add(new THREE.ConeGeometry(wd * 0.4, 18 + Math.random() * 14, 6), trs(p.x, p.y - 16, p.z, Math.random(), 1, Math.PI), 0x2a2034)
        cracks.box(0.5, 0.3, 12, p.x + c.rights[i]!.x * (wd / 2 - 0.3), p.y - 1.5, p.z + c.rights[i]!.z * (wd / 2 - 0.3), 0xffffff, yaw)
      }
      if (!slabs.empty) place(k, slabs, surface('rock'), false).userData['keep'] = true
      if (!cracks.empty) place(k, cracks, glow(2.4, 0.8, 3), false).userData['keep'] = true
    }

    // ── the impact fields
    const field: { i0: number; i1: number }[] = FIELDS.map(([a, b]) => {
      const pa = POINTS[a]!, pb = POINTS[b]!
      return { i0: c.track(pa[0], pa[2], 0, c.count, pa[1]), i1: c.track(pb[0], pb[2], 0, c.count, pb[1]) }
    })
    const inField = (i: number) => field.some((f) => (f.i0 <= f.i1 ? i >= f.i0 && i <= f.i1 : i >= f.i0 || i <= f.i1))
    const fieldIdx: number[] = []
    for (let i = 0; i < c.count; i++) if (inField(i) && !c.gap[i] && !c.pad[i]) fieldIdx.push(i)

    // the warning: a red ring on the road, tightening, and the meteor coming down
    const warnMat = new THREE.MeshBasicMaterial({ color: new THREE.Color(3, 0.4, 0.2), transparent: true, opacity: 0.9, depthWrite: false, toneMapped: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending })
    const rockMat = new THREE.MeshBasicMaterial({ color: new THREE.Color(4, 1.8, 0.6), toneMapped: false })
    const headTex = softDot()
    const craterTex = craterTexture()
    const craterMat = new THREE.MeshStandardMaterial({ map: craterTex, transparent: true, depthWrite: false, roughness: 0.95, polygonOffset: true, polygonOffsetFactor: -2 })
    const emberMat = new THREE.MeshBasicMaterial({ color: new THREE.Color(3, 1, 0.25), transparent: true, opacity: 0.9, toneMapped: false, depthWrite: false, blending: THREE.AdditiveBlending })
    interface Fall { x: number; y: number; z: number; t: number; ring: THREE.Mesh; rock: THREE.Mesh; tail: THREE.Sprite; dx: number; dz: number }
    interface Crater { x: number; y: number; z: number; age: number; disc: THREE.Mesh; rim: THREE.Mesh; emb: THREE.MeshBasicMaterial; cool: Map<Racer, number> }
    const falls: Fall[] = [], craters: Crater[] = []
    const bursts: { s: THREE.Sprite; t: number; v: THREE.Vector3 }[] = []
    const burstTex = softDot()
    let next = 3
    const pickSpot = (f: FrameInfo): THREE.Vector3 | null => {
      // mostly just ahead of a car in a field, so it's a real threat; sometimes anywhere in a field
      const inside = f.racers.filter((o) => o.path === c && inField(o.racer.pi))
      let i: number
      if (inside.length && Math.random() < 0.75) {
        const o = Math.random() < 0.45 ? inside.find((x) => x.isPlayer) ?? inside[0]! : inside[Math.floor(Math.random() * inside.length)]!
        const ahead = Math.round(Math.max(18, o.racer.car.getSpeed() * 3 / (c.length / c.count)) * (0.85 + Math.random() * 0.3))
        i = (o.racer.pi + ahead) % c.count
        if (!inField(i) || c.gap[i] || c.pad[i]) return null
      } else {
        if (!fieldIdx.length) return null
        i = fieldIdx[Math.floor(Math.random() * fieldIdx.length)]!
      }
      // never on top of a crater already there, nor an item row
      if (c.items.some((j) => Math.abs(j - i) < 6)) return null
      const p = c.samples[i]!, r = c.rights[i]!, half = c.widths[i]! / 2 - 3
      const lat = (Math.random() * 2 - 1) * half
      const v = new THREE.Vector3(p.x + r.x * lat, p.y, p.z + r.z * lat)
      if (craters.some((q) => Math.hypot(q.x - v.x, q.z - v.z) < 11)) return null
      return v
    }
    const launchFall = (v: THREE.Vector3): void => {
      const ringM = new THREE.Mesh(new THREE.RingGeometry(4.6, 5.4, 40).rotateX(-Math.PI / 2), warnMat.clone())
      ringM.position.set(v.x, v.y + 0.12, v.z)
      ringM.renderOrder = 4
      ringM.userData['keep'] = true
      root.add(ringM)
      const rk = new THREE.Mesh(new THREE.IcosahedronGeometry(1.6, 1), rockMat)
      rk.userData['keep'] = true
      root.add(rk)
      const tail = new THREE.Sprite(new THREE.SpriteMaterial({ map: headTex, color: new THREE.Color(3, 1.2, 0.5), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }))
      tail.userData['keep'] = true
      root.add(tail)
      const a = Math.random() * 6.28
      falls.push({ x: v.x, y: v.y, z: v.z, t: 0, ring: ringM, rock: rk, tail, dx: Math.cos(a), dz: Math.sin(a) })
    }
    const impact = (fl: Fall, f: FrameInfo): void => {
      const pl = f.racers.find((o) => o.isPlayer)
      const dist = pl ? Math.hypot(pl.racer.car.position.x - fl.x, pl.racer.car.position.z - fl.z) : 400
      const near = smooth(260, 20, dist)
      k.flash(1, 0.55, 0.25, 0.25 + near * 0.55)
      k.sfx(near > 0.5 ? 'boom' : 'rockImpact', 0.25 + near * 0.75)
      for (const o of f.racers) {
        const p = o.racer.car.position
        if (Math.hypot(p.x - fl.x, p.z - fl.z) < 6.5 && Math.abs(p.y - fl.y) < 4) o.racer.struck()
      }
      // sparks and dust thrown up
      for (let q = 0; q < 26; q++) {
        const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: burstTex, color: q % 3 ? new THREE.Color(3, 1.4, 0.4) : new THREE.Color(0.8, 0.6, 0.9), transparent: true, depthWrite: false, blending: q % 3 ? THREE.AdditiveBlending : THREE.NormalBlending }))
        s.position.set(fl.x, fl.y + 1, fl.z)
        s.userData['keep'] = true
        root.add(s)
        const a = Math.random() * 6.28, sp = 6 + Math.random() * 16
        bursts.push({ s, t: 1 + Math.random() * 0.8, v: new THREE.Vector3(Math.cos(a) * sp, 8 + Math.random() * 18, Math.sin(a) * sp) })
      }
      // the crater
      const disc = new THREE.Mesh(new THREE.CircleGeometry(7.2, 40).rotateX(-Math.PI / 2), craterMat)
      disc.position.set(fl.x, fl.y + 0.08, fl.z)
      disc.rotation.y = Math.random() * 6.28
      disc.renderOrder = 2
      disc.userData['keep'] = true
      root.add(disc)
      const emb = emberMat.clone()
      const rim = new THREE.Mesh(new THREE.TorusGeometry(5.6, 0.34, 6, 40).rotateX(Math.PI / 2), emb)
      rim.scale.y = 0.35
      rim.position.set(fl.x, fl.y + 0.12, fl.z)
      rim.userData['keep'] = true
      root.add(rim)
      craters.push({ x: fl.x, y: fl.y, z: fl.z, age: 0, disc, rim, emb, cool: new Map() })
      // a full field: the oldest crater fills in
      if (craters.length > 22) { const o = craters.shift()!; root.remove(o.disc, o.rim) }
    }
    const v3 = new THREE.Vector3()
    k.onFrame((f) => {
      const last = f.totalLaps > 1 && f.lap >= f.totalLaps
      U.uT.value = f.time
      U.uStorm.value += ((last ? 1 : 0) - U.uStorm.value) * Math.min(1, f.dt * 0.3)
      dome.position.copy(f.camera.position)
      // far trails across the sky, always
      for (const tr of farTrails) {
        tr.t -= f.dt
        if (tr.t <= 0) { tr.t = 1.2 + Math.random() * (last ? 1 : 3); tr.ang = Math.random() * 6.28; const r = 1200 + Math.random() * 1600; tr.x = Math.cos(tr.ang) * r; tr.z = Math.sin(tr.ang) * r; tr.y = 600 + Math.random() * 500 }
        const u = 1 - tr.t / 1.2
        tr.s.position.set(f.camera.position.x + tr.x - Math.cos(tr.ang + 1) * u * 300, tr.y - u * 260, f.camera.position.z + tr.z - Math.sin(tr.ang + 1) * u * 300)
        tr.s.scale.set(260, 26, 1)
        tr.s.material.rotation = -0.6
        tr.s.material.opacity = Math.max(0, Math.sin(Math.min(1, u) * Math.PI))
      }
      // new meteors: more every lap
      next -= f.dt
      if (next <= 0 && f.racers.length) {
        next = last ? 1.6 + Math.random() * 1.2 : f.lap >= 2 ? 2.8 + Math.random() * 1.6 : 4.2 + Math.random() * 2.4
        const at = pickSpot(f)
        if (at) launchFall(at)
        else next = 0.4
      }
      for (let q = falls.length - 1; q >= 0; q--) {
        const fl = falls[q]!
        fl.t += f.dt
        const u = Math.min(1, fl.t / 3)
        // the ring tightens and flashes faster as it comes
        fl.ring.scale.setScalar(1.5 - u * 0.5)
        ;(fl.ring.material as THREE.MeshBasicMaterial).opacity = 0.45 + 0.45 * Math.abs(Math.sin(fl.t * (4 + u * 14)))
        // the rock comes down on a long slant out of the sky, burning
        const h = (1 - u) * (1 - u) * 420
        fl.rock.position.set(fl.x + fl.dx * h * 0.6, fl.y + h + 1, fl.z + fl.dz * h * 0.6)
        fl.rock.rotation.set(fl.t * 3, fl.t * 2, 0)
        fl.tail.position.copy(fl.rock.position).add(v3.set(fl.dx * 9, 14, fl.dz * 9))
        fl.tail.scale.set(9 + u * 6, 40, 1)
        fl.tail.material.rotation = Math.atan2(fl.dx, 1) * 0.4
        if (fl.t >= 3) {
          impact(fl, f)
          root.remove(fl.ring, fl.rock, fl.tail)
          falls.splice(q, 1)
        }
      }
      for (let q = bursts.length - 1; q >= 0; q--) {
        const b = bursts[q]!
        b.t -= f.dt
        b.v.y -= 30 * f.dt
        b.s.position.addScaledVector(b.v, f.dt)
        b.s.scale.setScalar(1.2 + (1.8 - b.t) * 3)
        b.s.material.opacity = Math.max(0, Math.min(1, b.t))
        if (b.t <= 0) { root.remove(b.s); b.s.material.dispose(); bursts.splice(q, 1) }
      }
      // the craters: a jump through the middle, a shove off the edge, boost round the rim
      for (const cr of craters) {
        cr.age += f.dt
        cr.emb.opacity = 0.25 + 0.65 * Math.exp(-cr.age * 0.12) + 0.08 * Math.sin(f.time * 3 + cr.x)
        for (const o of f.racers) {
          const r = o.racer, car = r.car, p = car.position
          if (r.air) continue
          const dx = p.x - cr.x, dz = p.z - cr.z, dist = Math.hypot(dx, dz)
          if (dist > 7.5 || Math.abs(p.y - cr.y) > 3) continue
          const cool = cr.cool.get(r) ?? 0
          if (f.time < cool) continue
          const sp = car.getSpeed(), fx = -Math.sin(car.heading), fz = -Math.cos(car.heading)
          // heading into the middle (the bowl's far lip throws you)
          const toward = -(dx * fx + dz * fz) / Math.max(0.1, dist)
          if (dist < 2.6 && sp > 18) {
            r.launch(7 + Math.min(10, sp * 0.12), false)
            cr.cool.set(r, f.time + 1.5)
          } else if (dist > 3.4 && dist < 6.6) {
            if (car.drifting) { car.kick(0.35); cr.cool.set(r, f.time + 1.2) }
            else if (toward < 0.6) { r.shove(dx / dist * 7, dz / dist * 7); cr.cool.set(r, f.time + 0.9) }
          }
        }
      }
    })
  },
}

/** The observatory: a white drum and dome on the hill, its slit lit, turning slowly. */
function observatory(k: BuildKit): void {
  const { world: w, root, d } = k
  // off the road, on the hill's shoulder
  let best = { x: OBS.x * S + 60, z: OBS.z * S + 70 }
  for (let q = 0; q < 40; q++) {
    const a = q * 0.5, r = 50 + q * 2, x = OBS.x * S + Math.cos(a) * r, z = OBS.z * S + Math.sin(a) * r
    if (d.roadGap(x, z) > 26) { best = { x, z }; break }
  }
  const y = w.terrainAt(best.x, best.z)
  const m = new Mesher()
  m.post(13, 13.5, 12, best.x, y - 2, best.z, 0xe8e4f0, 28)
  m.box(6, 5, 4, best.x + 14, y + 2.5, best.z, 0xd8d4e0)
  place(k, m, surface('plaster'))
  const dome = new THREE.Group()
  const dm = new Mesher()
  dm.add(new THREE.SphereGeometry(13.2, 32, 16, 0, Math.PI * 2, 0, Math.PI / 2), new THREE.Matrix4(), 0xf2f0f8)
  dm.box(3.2, 14, 26, 0, 6, 0, 0x1a1028)
  const slit = new THREE.Mesh(new THREE.BoxGeometry(2.4, 12.5, 26.4), glow(1.2, 0.6, 2.4))
  slit.position.set(0, 6.4, 0)
  dome.add(new THREE.Mesh(dm.build(), surface('metal', { rough: 0.35 })), slit)
  dome.position.set(best.x, y + 10, best.z)
  dome.userData['keep'] = true
  dome.traverse((o) => { o.userData['keep'] = true })
  root.add(dome)
  w.addPost(best.x, best.z, 14.5)
  k.onFrame((f) => { dome.rotation.y = f.time * 0.08 })
}

/** A banded gas giant. */
function planetTexture(): THREE.CanvasTexture {
  return canvasTexture(512, 256, (g, W, H) => {
    for (let y = 0; y < H; y++) {
      const v = y / H, b = Math.sin(v * 38 + Math.sin(v * 9) * 2) * 0.5 + 0.5
      const r = 120 + b * 80 + v * 30, gg = 70 + b * 50, bl = 150 + b * 70
      g.fillStyle = `rgb(${r | 0},${gg | 0},${bl | 0})`
      g.fillRect(0, y, W, 1)
    }
    g.globalAlpha = 0.25
    for (let q = 0; q < 60; q++) { g.fillStyle = q % 2 ? '#f0d0ff' : '#401850'; g.beginPath(); g.ellipse(Math.random() * W, Math.random() * H, 20 + Math.random() * 60, 2 + Math.random() * 4, 0, 0, 6.3); g.fill() }
  })
}

function ringTexture(): THREE.CanvasTexture {
  return canvasTexture(512, 8, (g, W) => {
    for (let x = 0; x < W; x++) {
      const u = x / W, a = (0.25 + 0.5 * Math.abs(Math.sin(u * 40) * Math.sin(u * 7 + 1))) * Math.sin(u * Math.PI)
      g.fillStyle = `rgba(230,200,255,${a.toFixed(3)})`
      g.fillRect(x, 0, 1, 8)
    }
  })
}

function streakTexture(): THREE.CanvasTexture {
  return canvasTexture(256, 32, (g, W, H) => {
    const gr = g.createLinearGradient(0, 0, W, 0)
    gr.addColorStop(0, 'rgba(255,255,255,0)'); gr.addColorStop(0.85, 'rgba(255,230,255,0.7)'); gr.addColorStop(1, 'rgba(255,255,255,1)')
    g.fillStyle = gr
    g.beginPath(); g.moveTo(0, H / 2); g.lineTo(W, H * 0.2); g.lineTo(W, H * 0.8); g.closePath(); g.fill()
  })
}

/** A scorched crater: black in the middle, cracks glowing out to a ragged edge. */
function craterTexture(): THREE.CanvasTexture {
  return canvasTexture(256, 256, (g, W, H) => {
    const cx = W / 2, cy = H / 2
    const gr = g.createRadialGradient(cx, cy, 4, cx, cy, W / 2)
    gr.addColorStop(0, 'rgba(8,4,10,0.98)'); gr.addColorStop(0.55, 'rgba(30,14,30,0.95)'); gr.addColorStop(0.78, 'rgba(70,40,60,0.75)'); gr.addColorStop(1, 'rgba(70,40,60,0)')
    g.fillStyle = gr
    g.fillRect(0, 0, W, H)
    g.strokeStyle = 'rgba(255,120,40,0.85)'
    g.lineWidth = 2
    for (let q = 0; q < 14; q++) {
      let a = (q / 14) * 6.28 + Math.random() * 0.3, r = 18
      g.beginPath(); g.moveTo(cx + Math.cos(a) * r, cy + Math.sin(a) * r)
      while (r < W * 0.42) { r += 6 + Math.random() * 8; a += (Math.random() - 0.5) * 0.4; g.lineTo(cx + Math.cos(a) * r, cy + Math.sin(a) * r) }
      g.stroke()
    }
  })
}
